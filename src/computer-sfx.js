// KeeperOS sounds: keyclicks, beeps, disk whirr, and the Tape Deck chiptune sequencer.
// Everything routes into sound.bus and silently no-ops when there is no AudioContext or sound is off.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const noiseCache = new WeakMap();

function noiseBuf(ctx) {
  let b = noiseCache.get(ctx);
  if (b) return b;
  const len = Math.floor(ctx.sampleRate * 1.5);
  b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  noiseCache.set(ctx, b);
  return b;
}

export function createSfx(sound) {
  const live = () => !!(sound && sound.ctx && sound.bus && sound.on && sound.ctx.state !== 'closed');
  let keyclicks = true;
  let lastKey = 0;
  let whirrNodes = null;

  function tone(f, at, dur, { type = 'square', vol = 0.04, slideTo = 0, attack = 0.004 } = {}) {
    const ctx = sound.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(sound.bus);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  function noise(at, dur, { freq = 3000, q = 1, vol = 0.05, type = 'bandpass' } = {}) {
    const ctx = sound.ctx;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf(ctx);
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(sound.bus);
    s.start(at, Math.random() * 1.2);
    s.stop(at + dur + 0.02);
  }

  const api = {
    get keyclicks() { return keyclicks; },
    set keyclicks(v) { keyclicks = !!v; },
    key() {
      if (!keyclicks || !live()) return;
      const now = performance.now();
      if (now - lastKey < 28) return;
      lastKey = now;
      try {
        const t = sound.ctx.currentTime;
        noise(t, 0.035, { freq: 2400 + Math.random() * 1600, q: 2.5, vol: 0.09 });
        tone(140 + Math.random() * 30, t, 0.03, { type: 'triangle', vol: 0.05 });
      } catch (e) { /* ignore */ }
    },
    beep(kind = 'ok') {
      if (!live()) return;
      try {
        const t = sound.ctx.currentTime;
        switch (kind) {
          case 'ok': tone(880, t, 0.08, { vol: 0.035 }); break;
          case 'tick': tone(1320, t, 0.025, { vol: 0.025 }); break;
          case 'open': tone(523, t, 0.07, { vol: 0.03 }); tone(784, t + 0.06, 0.09, { vol: 0.03 }); break;
          case 'close': tone(784, t, 0.06, { vol: 0.028 }); tone(523, t + 0.05, 0.08, { vol: 0.028 }); break;
          case 'err': tone(196, t, 0.18, { vol: 0.05 }); tone(185, t + 0.16, 0.22, { vol: 0.05 }); break;
          case 'flag': tone(660, t, 0.05, { vol: 0.03, type: 'triangle' }); tone(990, t + 0.04, 0.06, { vol: 0.03, type: 'triangle' }); break;
          case 'reveal': tone(1500 + Math.random() * 300, t, 0.03, { vol: 0.02, type: 'triangle' }); break;
          case 'splash': noise(t, 0.5, { freq: 900, q: 0.6, vol: 0.18, type: 'lowpass' }); tone(220, t, 0.4, { type: 'sawtooth', vol: 0.05, slideTo: 55 }); break;
          case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.09, 0.16, { vol: 0.035 })); break;
          case 'chime': [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.12, 0.6, { vol: 0.03, type: 'triangle' })); break;
          case 'post': tone(1200, t, 0.05, { vol: 0.03 }); tone(1600, t + 0.07, 0.05, { vol: 0.03 }); break;
          case 'modem': {
            for (let i = 0; i < 6; i++) tone(900 + Math.random() * 1400, t + i * 0.045, 0.05, { vol: 0.018 });
            noise(t + 0.1, 0.25, { freq: 1800, q: 4, vol: 0.03 });
            break;
          }
          case 'clear': noise(t, 0.25, { freq: 4000, q: 0.5, vol: 0.06, type: 'highpass' }); break;
          default: tone(880, t, 0.06, { vol: 0.03 });
        }
      } catch (e) { /* ignore */ }
    },
    // disk drive whirr with head seeks; returns nothing, stops itself after sec
    whirr(sec = 2) {
      if (!live()) return;
      try {
        api.stopWhirr();
        const ctx = sound.ctx, t = ctx.currentTime;
        const s = ctx.createBufferSource();
        s.buffer = noiseBuf(ctx); s.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 3;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.07, t + 0.25);
        g.gain.setValueAtTime(0.07, t + sec - 0.3);
        g.gain.linearRampToValueAtTime(0.0001, t + sec);
        const motor = ctx.createOscillator(); motor.type = 'sawtooth'; motor.frequency.setValueAtTime(48, t);
        motor.frequency.linearRampToValueAtTime(62, t + 0.4);
        const mg = ctx.createGain(); mg.gain.value = 0.012;
        const mlp = ctx.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 300;
        s.connect(bp).connect(g).connect(sound.bus);
        motor.connect(mlp).connect(mg).connect(g);
        s.start(t); motor.start(t);
        s.stop(t + sec + 0.05); motor.stop(t + sec + 0.05);
        // head seeks
        let k = t + 0.3;
        while (k < t + sec - 0.3) {
          noise(k, 0.03, { freq: 1400, q: 3, vol: 0.12 });
          tone(90, k, 0.03, { type: 'square', vol: 0.03 });
          k += 0.08 + Math.random() * 0.35;
        }
        whirrNodes = { s, motor, g };
      } catch (e) { /* ignore */ }
    },
    stopWhirr() {
      if (!whirrNodes) return;
      try {
        const t = sound.ctx.currentTime;
        whirrNodes.g.gain.cancelScheduledValues(t);
        whirrNodes.g.gain.setTargetAtTime(0.0001, t, 0.05);
        whirrNodes.s.stop(t + 0.2); whirrNodes.motor.stop(t + 0.2);
      } catch (e) { /* ignore */ }
      whirrNodes = null;
    },
  };
  return api;
}

// ---------------- Tape Deck sequencer ----------------

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function parseNote(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) return null;
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
function chordNotes(name) {
  const m = /^([A-G])([#b]?)(m7|m|7|maj7)?$/.exec(name);
  const root = 48 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); // octave 3
  const q = m[3] || '';
  const third = q.startsWith('m') && q !== 'maj7' ? 3 : 4;
  const tones = [0, third, 7];
  if (q === '7' || q === 'm7') tones.push(10);
  if (q === 'maj7') tones.push(11);
  return { root, tones };
}
// lead written in eighth notes, bars separated by |. "-" holds, "." rests.
function parseLead(str, stepsPerTok = 2) {
  const toks = str.replace(/\|/g, ' ').trim().split(/\s+/);
  const ev = [];
  let cur = null;
  toks.forEach((tk, i) => {
    if (tk === '-') { if (cur) cur.len += stepsPerTok; return; }
    cur = null;
    if (tk === '.') return;
    const m = parseNote(tk);
    if (m == null) return;
    cur = { step: i * stepsPerTok, midi: m, len: stepsPerTok };
    ev.push(cur);
  });
  return { ev, steps: toks.length * stepsPerTok };
}

export const TRACKS = [
  {
    title: 'Harbor lights', side: 'A1', bpm: 92, bar: 16, swing: 0, wave: 'square', duty: 'soft',
    chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'],
    lead: 'E5 - G5 - C6 - B5 G5 | A5 - - E5 - - . . | F5 - A5 - C6 - A5 F5 | G5 - - - D5 - . . | E5 - G5 - C6 - D6 E6 | C6 - - A5 - - E5 - | F5 - A5 - G5 - F5 E5 | D5 - - - - - . .',
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x.....x.x.......', arp: 'x.x.x.x.x.x.x.x.',
  },
  {
    title: 'Gale warning', side: 'A2', bpm: 138, bar: 16, swing: 0, wave: 'square',
    chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'Dm', 'E'],
    lead: 'A4 . A4 C5 E5 . D5 C5 | B4 . A4 . E4 - - . | F4 . A4 C5 F5 . E5 C5 | D5 - B4 - G4 - . . | A4 . A4 C5 E5 . A5 G5 | E5 - C5 - A4 - . . | D5 . F5 . A5 . F5 D5 | E5 - G#4 - B4 - E5 .',
    kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxx.', bass: 'x.xxx.xxx.xxx.xx', arp: 'xxxxxxxxxxxxxxxx',
  },
  {
    title: "Keeper's waltz", side: 'B1', bpm: 108, bar: 12, swing: 0, wave: 'triangle',
    chords: ['G', 'Em', 'C', 'D', 'G', 'Em', 'D', 'G'],
    lead: 'B4 - D5 - G5 - | G5 - F#5 E5 - - | E5 - G5 - C5 - | D5 - - - A4 - | B4 - D5 - G5 - | B5 - A5 G5 - - | A5 - G5 - E5 F#5 | G5 - - - - -',
    kick: 'x...........', snare: '............', hat: '....x...x...', bass: 'x...........', arp: '....x.x.x.x.',
  },
  {
    title: 'Low tide shuffle', side: 'B2', bpm: 100, bar: 16, swing: 0.34, wave: 'square',
    chords: ['Dm7', 'G7', 'Dm7', 'G7', 'Bb', 'C', 'Dm', 'A7'],
    lead: 'D5 . F5 . A5 G5 F5 . | G5 - - F5 E5 . D5 . | F5 . A5 . C6 A5 G5 . | B5 - - A5 G5 - . . | F5 . D5 . F5 G5 A5 . | G5 - E5 - C5 - . . | D5 F5 A5 D6 C6 A5 F5 E5 | E5 - C#5 - A4 - . .',
    kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: 'x...x.x.x...x.x.', arp: '..x...x...x...x.',
  },
];
TRACKS.forEach((t) => { t._lead = parseLead(t.lead); });

export function createTape(sound) {
  let playing = false, idx = 0, step = 0, nextT = 0, timer = 0;
  let out = null, an = null, outCtx = null;
  let vol = 0.8;
  const listeners = new Set();
  const viz = new Float32Array(24); // fallback levels when silent
  const live = () => !!(sound && sound.ctx && sound.bus && sound.on);
  const clock = () => (sound.ctx ? sound.ctx.currentTime : performance.now() / 1000);

  function ensureOut() {
    const ctx = sound.ctx;
    if (!ctx || !sound.bus) return false;
    if (outCtx !== ctx) {
      out = ctx.createGain(); out.gain.value = vol * 0.55;
      an = ctx.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = 0.75;
      out.connect(an); an.connect(sound.bus);
      outCtx = ctx;
    }
    return true;
  }
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });

  function voice(f, at, dur, type, v, opts = {}) {
    const ctx = sound.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (opts.vib) {
      const l = ctx.createOscillator(); l.frequency.value = 5.5;
      const lg = ctx.createGain(); lg.gain.setValueAtTime(0, at); lg.gain.linearRampToValueAtTime(f * 0.012, at + Math.min(dur, 0.35));
      l.connect(lg).connect(o.frequency); l.start(at); l.stop(at + dur + 0.05);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(v, at + 0.008);
    g.gain.setTargetAtTime(v * (opts.sus ?? 0.6), at + 0.03, 0.08);
    g.gain.setTargetAtTime(0.0001, at + dur * 0.92, 0.03);
    let node = g;
    if (opts.lp) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = opts.lp;
      o.connect(lp).connect(g);
    } else o.connect(g);
    node.connect(out);
    o.start(at); o.stop(at + dur + 0.15);
  }
  function drum(kind, at) {
    const ctx = sound.ctx;
    if (kind === 'kick') {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.5, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
      o.connect(g).connect(out); o.start(at); o.stop(at + 0.25);
      return;
    }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx);
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8; g.gain.setValueAtTime(0.22, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14); }
    else { f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.07, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04); }
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random()); s.stop(at + 0.16);
  }

  function scheduleStep(tr, st, at) {
    const bar = tr.bar, sd = 60 / tr.bpm / 4;
    const inBar = st % bar;
    const chord = chordNotes(tr.chords[Math.floor(st / bar) % tr.chords.length]);
    if (tr.swing && inBar % 4 === 2) at += sd * tr.swing;
    const on = (p) => p[inBar % p.length] === 'x';
    // fallback viz bumps
    const bump = (i, v) => { for (let k = -2; k <= 2; k++) { const j = i + k; if (j >= 0 && j < viz.length) viz[j] = Math.max(viz[j], v * (1 - Math.abs(k) * 0.3)); } };
    if (on(tr.kick)) bump(1, 1);
    if (on(tr.snare)) bump(9, 0.8);
    if (on(tr.hat)) bump(20, 0.5);
    if (on(tr.bass)) bump(3, 0.8);
    const L = tr._lead;
    const le = L.ev.find((e) => e.step === st % L.steps);
    if (le) bump(10 + ((le.midi - 60) % 10 + 10) % 10, 1);
    if (!live() || !ensureOut()) return;
    if (on(tr.kick)) drum('kick', at);
    if (on(tr.snare)) drum('snare', at);
    if (on(tr.hat)) drum('hat', at);
    if (on(tr.bass)) {
      const fifth = inBar >= bar / 2 && inBar % 4 === 2;
      voice(mtof(chord.root - 12 + (fifth ? 7 : 0)), at, sd * 1.8, 'triangle', 0.32, { sus: 0.8 });
    }
    if (on(tr.arp)) {
      const n = chord.tones[(st >> 1) % chord.tones.length];
      voice(mtof(chord.root + 12 + n), at, sd * 0.9, 'square', 0.035, { lp: 2400, sus: 0.3 });
    }
    if (le) voice(mtof(le.midi), at, sd * le.len, tr.wave, tr.wave === 'triangle' ? 0.16 : 0.07, { vib: true, lp: 3200, sus: 0.7 });
  }

  function tick() {
    if (!playing) return;
    const tr = TRACKS[idx];
    const now = clock();
    if (nextT < now - 0.5 || nextT > now + 1) nextT = now + 0.05;
    const sd = 60 / tr.bpm / 4;
    while (nextT < now + 0.15) {
      scheduleStep(tr, step, nextT);
      step++;
      nextT += sd;
    }
  }

  const api = {
    tracks: TRACKS,
    get playing() { return playing; },
    get index() { return idx; },
    get step() { return step; },
    get analyser() { return live() && outCtx === sound.ctx ? an : null; },
    get volume() { return vol; },
    set volume(v) {
      vol = Math.max(0, Math.min(1, v));
      if (out && sound.ctx) try { out.gain.setTargetAtTime(vol * 0.55, sound.ctx.currentTime, 0.05); } catch (e) { /* ignore */ }
    },
    viz,
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    play(i) {
      if (typeof i === 'number') { idx = (i + TRACKS.length) % TRACKS.length; step = 0; }
      if (playing) { emit(); return; }
      playing = true;
      try { sound.ensure && sound.ensure(); } catch (e) { /* ignore */ }
      nextT = clock() + 0.06;
      clearInterval(timer);
      timer = setInterval(tick, 30);
      tick();
      emit();
    },
    pause() {
      if (!playing) return;
      playing = false;
      clearInterval(timer); timer = 0;
      if (out && sound.ctx) {
        try {
          // cut tails quickly by rebuilding the output gain
          const t = sound.ctx.currentTime;
          out.gain.setTargetAtTime(0, t, 0.02);
          const old = out;
          setTimeout(() => { try { old.disconnect(); } catch (e) { /* ignore */ } }, 300);
          outCtx = null; out = null; an = null;
        } catch (e) { /* ignore */ }
      }
      emit();
    },
    stop() { api.pause(); step = 0; emit(); },
    next() { const was = playing; api.pause(); idx = (idx + 1) % TRACKS.length; step = 0; if (was) api.play(); else emit(); },
    prev() { const was = playing; api.pause(); idx = (idx + TRACKS.length - 1) % TRACKS.length; step = 0; if (was) api.play(); else emit(); },
    decayViz(dt) { for (let i = 0; i < viz.length; i++) viz[i] = Math.max(0, viz[i] - dt * 2.2); },
  };
  return api;
}
