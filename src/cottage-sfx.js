// Synthesized sounds + music for the cottage. Everything goes into sound.bus (+ sound.reverb sends) and
// silently no-ops when audio is unavailable or muted. Long-running sounds (fire bed, kettle, gramophone) are
// kept alive by update(): if the cottage stops being updated, they fade out on their own.

const noiseCache = new WeakMap();
function noiseBuf(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = ctx.sampleRate * 2;
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}
const crackleCache = new WeakMap();
function crackleBuf(ctx) {
  let b = crackleCache.get(ctx);
  if (!b) {
    const len = ctx.sampleRate * 3;
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) { lp += 0.05 * ((Math.random() * 2 - 1) - lp); d[i] = lp * 0.25; }
    for (let k = 0; k < 90; k++) {
      const at = Math.floor(Math.random() * (len - 400)), amp = Math.random() < 0.1 ? 0.9 : 0.15 + Math.random() * 0.3;
      for (let j = 0; j < 60; j++) d[at + j] += amp * (Math.random() * 2 - 1) * Math.exp(-j / 12);
    }
    crackleCache.set(ctx, b);
  }
  return b;
}

export function live(sound) {
  try {
    if (!sound || !sound.on || !sound.ctx || !sound.bus) return null;
    if (sound.ctx.state === 'suspended' && sound.ctx.resume) sound.ctx.resume().catch(() => {});
    return sound.ctx;
  } catch (e) { return null; }
}
const rnd = (a, b) => a + Math.random() * (b - a);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function out(sound, ctx, level, wet = 0, stopAt = 3) {
  const g = ctx.createGain();
  g.gain.value = level;
  g.connect(sound.bus);
  let s = null;
  if (wet > 0 && sound.reverb) { s = ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(sound.reverb); }
  setTimeout(() => { try { g.disconnect(); if (s) s.disconnect(); } catch (e) { /* */ } }, stopAt * 1000 + 300);
  return g;
}
function noise(ctx, t, dur, buf) {
  const s = ctx.createBufferSource();
  s.buffer = buf || noiseBuf(ctx);
  s.loop = true;
  s.start(t, Math.random() * 1.5);
  s.stop(t + dur);
  return s;
}
function env(ctx, t, a, peak, d, shape = 'exp') {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (shape === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  else g.gain.linearRampToValueAtTime(0.0001, t + a + d);
  return g;
}
function osc(ctx, t, f, dur, type = 'sine') {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}
function filt(ctx, type, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function burst(ctx, dst, t, { f = 3000, q = 4, type = 'bandpass', a = 0.001, d = 0.03, peak = 1 } = {}) {
  const n = noise(ctx, t, a + d + 0.05);
  n.connect(filt(ctx, type, f, q)).connect(env(ctx, t, a, peak, d)).connect(dst);
}

// ------------------------------------------------------------------ keep-alive loops
// builder(ctx, outNode) -> { set(params, now), stop(t) }. update() calls loop.tick(sound, level, params) every frame.
export class Loop {
  constructor(builder, { wet = 0 } = {}) { this.builder = builder; this.wet = wet; this.v = null; this.last = 0; this.iv = null; }
  tick(sound, level, params) {
    const ctx = live(sound);
    if (!ctx) { if (this.v) this.kill(); return; }
    if (!this.v) {
      if (level < 0.002) return;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(sound.bus);
      let s = null;
      if (this.wet && sound.reverb) { s = ctx.createGain(); s.gain.value = this.wet; g.connect(s); s.connect(sound.reverb); }
      this.v = { ctx, g, s, inst: this.builder(ctx, g) };
      this.iv = setInterval(() => { if (performance.now() - this.last > 1500) this.kill(); }, 700);
    }
    this.last = performance.now();
    const now = ctx.currentTime, g = this.v.g.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(level, now + 0.08);
    g.linearRampToValueAtTime(0, now + 0.7); // dies away unless the next frame renews it
    if (params) this.v.inst.set(params, now);
  }
  kill() {
    if (this.iv) { clearInterval(this.iv); this.iv = null; }
    const v = this.v; this.v = null;
    if (!v) return;
    try {
      const now = v.ctx.currentTime;
      v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(v.g.gain.value, now); v.g.gain.linearRampToValueAtTime(0, now + 0.1);
      v.inst.stop(now + 0.15);
      setTimeout(() => { try { v.g.disconnect(); if (v.s) v.s.disconnect(); } catch (e) { /* */ } }, 400);
    } catch (e) { /* */ }
  }
}

// fire bed: soft roar + rain on the roof
export const fireBed = () => new Loop((ctx, o) => {
  const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx); n.loop = true;
  const lp = filt(ctx, 'lowpass', 380, 0.5);
  const roar = ctx.createGain(); roar.gain.value = 0.5;
  n.connect(lp).connect(roar).connect(o);
  const r = ctx.createBufferSource(); r.buffer = noiseBuf(ctx); r.loop = true; r.playbackRate.value = 0.93;
  const bp = filt(ctx, 'bandpass', 2600, 0.4);
  const rain = ctx.createGain(); rain.gain.value = 0.09;
  r.connect(bp).connect(rain).connect(o);
  const c = ctx.createBufferSource(); c.buffer = crackleBuf(ctx); c.loop = true;
  const hp = filt(ctx, 'highpass', 900, 0.7);
  const cg = ctx.createGain(); cg.gain.value = 0.35;
  c.connect(hp).connect(cg).connect(o);
  n.start(); r.start(); c.start(0, Math.random() * 2);
  return {
    set({ heat = 1 }, now) { roar.gain.setTargetAtTime(0.35 + heat * 0.4, now, 0.2); lp.frequency.setTargetAtTime(300 + heat * 300, now, 0.2); cg.gain.setTargetAtTime(0.25 + heat * 0.35, now, 0.2); },
    stop(t) { n.stop(t); r.stop(t); c.stop(t); },
  };
});

// kettle: rumble while heating, then a breathy whistle that climbs
export const kettleLoop = () => new Loop((ctx, o) => {
  const n = ctx.createBufferSource(); n.buffer = noiseBuf(ctx); n.loop = true;
  const lp = filt(ctx, 'lowpass', 200, 0.7);
  const rum = ctx.createGain(); rum.gain.value = 0;
  n.connect(lp).connect(rum).connect(o);
  const bub = filt(ctx, 'bandpass', 900, 3); const bg = ctx.createGain(); bg.gain.value = 0;
  n.connect(bub).connect(bg).connect(o);
  const w = ctx.createOscillator(); w.type = 'sine'; w.frequency.value = 1500;
  const w2 = ctx.createOscillator(); w2.type = 'sine'; w2.frequency.value = 1508;
  const vib = ctx.createOscillator(); vib.frequency.value = 7; const vg = ctx.createGain(); vg.gain.value = 18;
  vib.connect(vg); vg.connect(w.frequency); vg.connect(w2.frequency);
  const wg = ctx.createGain(); wg.gain.value = 0;
  w.connect(wg); w2.connect(wg); wg.connect(o);
  const br = filt(ctx, 'bandpass', 1600, 8); const brg = ctx.createGain(); brg.gain.value = 0;
  n.connect(br).connect(brg).connect(o);
  n.start(); w.start(); w2.start(); vib.start();
  return {
    set({ heat = 0, whistle = 0 }, now) {
      rum.gain.setTargetAtTime(heat * 0.5, now, 0.3);
      lp.frequency.setTargetAtTime(150 + heat * 250, now, 0.3);
      bg.gain.setTargetAtTime(Math.max(0, heat - 0.5) * 0.25 * (0.5 + 0.5 * Math.random()), now, 0.05);
      const f = 1450 + whistle * 650;
      w.frequency.setTargetAtTime(f, now, 0.25); w2.frequency.setTargetAtTime(f * 1.006, now, 0.25);
      br.frequency.setTargetAtTime(f, now, 0.25);
      wg.gain.setTargetAtTime(whistle * 0.085, now, 0.12);
      brg.gain.setTargetAtTime(whistle * 0.4 + heat * 0.03, now, 0.12);
    },
    stop(t) { n.stop(t); w.stop(t); w2.stop(t); vib.stop(t); },
  };
}, { wet: 0.1 });

// ------------------------------------------------------------------ fire
export function sfxStoke(sound, big = 1) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.5, 0.2, 3);
  // iron poker scrape + log thunk
  const sc = noise(ctx, t, 0.35);
  const sb = filt(ctx, 'bandpass', rnd(2200, 3200), 6);
  sb.frequency.linearRampToValueAtTime(rnd(1400, 1900), t + 0.3);
  sc.connect(sb).connect(env(ctx, t, 0.03, 0.25, 0.3, 'lin')).connect(o);
  const th = osc(ctx, t + 0.12, 95, 0.25);
  th.frequency.exponentialRampToValueAtTime(48, t + 0.32);
  th.connect(env(ctx, t + 0.12, 0.005, 0.6, 0.22)).connect(o);
  burst(ctx, o, t + 0.12, { f: 500, q: 1, d: 0.06, peak: 0.5 });
  // whoosh as the flames take
  const wn = noise(ctx, t + 0.15, 1.8);
  const wl = filt(ctx, 'lowpass', 250, 0.8);
  wl.frequency.setValueAtTime(250, t + 0.15);
  wl.frequency.linearRampToValueAtTime(1400 * big, t + 0.55);
  wl.frequency.exponentialRampToValueAtTime(300, t + 1.9);
  wn.connect(wl).connect(env(ctx, t + 0.15, 0.3, 0.7 * big, 1.4)).connect(o);
  // a shower of sparks
  const n = Math.round(14 * big + rnd(0, 8));
  for (let i = 0; i < n; i++) {
    const tt = t + 0.18 + Math.pow(Math.random(), 1.6) * 1.6;
    burst(ctx, o, tt, { f: rnd(1500, 6000), q: rnd(2, 7), d: rnd(0.005, 0.025), peak: rnd(0.15, 0.6) });
  }
}
export function sfxPop(sound, k = 1) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const o = out(sound, ctx, 0.22 * k, 0.15, 1);
  burst(ctx, o, t, { f: rnd(1200, 4000), q: rnd(1.5, 5), d: rnd(0.008, 0.03), peak: rnd(0.4, 1) });
  if (Math.random() < 0.4) burst(ctx, o, t + rnd(0.03, 0.09), { f: rnd(2000, 5000), q: 3, d: 0.01, peak: 0.4 });
}

// ------------------------------------------------------------------ metal clank (kettle on/off)
export function sfxClank(sound, on = true) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.22, 0.15, 2);
  const f0 = on ? rnd(420, 480) : rnd(520, 600);
  [[1, 0.6, 0.35], [2.76, 0.35, 0.2], [5.4, 0.2, 0.12], [8.9, 0.1, 0.06]].forEach(([r, a, d]) => {
    osc(ctx, t, f0 * r, d).connect(env(ctx, t, 0.001, a, d)).connect(o);
  });
  burst(ctx, o, t, { f: 2500, q: 1.5, d: 0.02, peak: 0.6 });
  if (!on) { // lid rattle settling
    for (let i = 1; i < 4; i++) burst(ctx, o, t + i * 0.07 + rnd(0, 0.02), { f: 3200, q: 3, d: 0.01, peak: 0.4 / i });
  }
}

// ------------------------------------------------------------------ dog
export function sfxSnort(sound, n = 2) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.6, 0.05, 2.5);
  for (let i = 0; i < n; i++) {
    const tt = t + i * rnd(0.13, 0.2);
    const s = noise(ctx, tt, 0.15);
    const b = filt(ctx, 'bandpass', rnd(500, 800), 2.5);
    b.frequency.exponentialRampToValueAtTime(rnd(300, 420), tt + 0.12);
    s.connect(b).connect(env(ctx, tt, 0.01, 0.6, 0.1)).connect(o);
    const r = osc(ctx, tt, rnd(70, 90), 0.12, 'sawtooth');
    r.connect(filt(ctx, 'lowpass', 300, 1)).connect(env(ctx, tt, 0.01, 0.15, 0.1)).connect(o);
  }
  // long contented exhale
  const tl = t + n * 0.18 + 0.1;
  const ex = noise(ctx, tl, 1.0);
  ex.connect(filt(ctx, 'lowpass', 700, 0.6)).connect(env(ctx, tl, 0.15, 0.16, 0.8, 'lin')).connect(o);
}
export function sfxThumps(sound, n = 4, rate = 0.16) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  const o = out(sound, ctx, 0.55, 0.05, n * rate + 1);
  for (let i = 0; i < n; i++) {
    const tt = t + i * rate * rnd(0.9, 1.1);
    const k = 1 - (i / n) * 0.6;
    const b = osc(ctx, tt, rnd(62, 78), 0.12);
    b.frequency.exponentialRampToValueAtTime(40, tt + 0.1);
    b.connect(env(ctx, tt, 0.003, 0.7 * k, 0.11)).connect(o);
    burst(ctx, o, tt, { f: 420, q: 0.8, d: 0.03, peak: 0.25 * k, type: 'lowpass' });
  }
}
export function sfxWoof(sound, soft = true, delay = 0) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02 + delay;
  const o = out(sound, ctx, soft ? 0.35 : 0.6, 0.12, delay + 1.5);
  const reps = soft ? 1 : 2;
  for (let i = 0; i < reps; i++) {
    const tt = t + i * 0.26;
    const D = soft ? 0.16 : 0.2;
    const s = osc(ctx, tt, 210, D, 'sawtooth');
    s.frequency.setValueAtTime(soft ? 170 : 230, tt);
    s.frequency.linearRampToValueAtTime(soft ? 230 : 300, tt + D * 0.3);
    s.frequency.exponentialRampToValueAtTime(soft ? 110 : 150, tt + D);
    const e = env(ctx, tt, 0.015, 1, D);
    const lp = filt(ctx, 'lowpass', soft ? 900 : 1500, 1);
    [[550, 0.9], [1100, 0.5]].forEach(([f, a]) => {
      const bp = filt(ctx, 'bandpass', f, 4); const g = ctx.createGain(); g.gain.value = a;
      s.connect(bp).connect(g).connect(lp);
    });
    lp.connect(e).connect(o);
    const nn = noise(ctx, tt, D);
    nn.connect(filt(ctx, 'bandpass', 900, 1)).connect(env(ctx, tt, 0.01, 0.25, D * 0.8)).connect(o);
  }
}

// ------------------------------------------------------------------ oil lamp
export function sfxLamp(sound, on) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.4, 0.1, 2);
  // knob ratchet
  for (let i = 0; i < 3; i++) burst(ctx, o, t + i * 0.045, { f: rnd(3000, 4200), q: 6, d: 0.008, peak: 0.5 });
  const n = noise(ctx, t + 0.12, 0.6);
  if (on) n.connect(filt(ctx, 'lowpass', 600, 0.8)).connect(env(ctx, t + 0.12, 0.08, 0.35, 0.4)).connect(o);
  else n.connect(filt(ctx, 'bandpass', 1200, 1.5)).connect(env(ctx, t + 0.12, 0.02, 0.22, 0.2)).connect(o);
}

// ------------------------------------------------------------------ music box: a plucked comb, winding down
const MB_TUNES = [
  [77, 81, 84, 81, 79, 77, 76, 77, 79, 72, 76, 79, 77, 77],
  [72, 77, 81, 79, 77, 76, 74, 76, 77, 81, 84, 82, 81, 77],
  [84, 81, 77, 81, 79, 76, 72, 74, 76, 79, 77, 76, 77, 77],
];
// timeline used by both the sound and the animation: returns note onsets (s from start), ends ~6s
export function musicBoxTimes(n = 14) {
  const ts = []; let tt = 0.35;
  for (let i = 0; i < n; i++) { ts.push(tt); tt += 0.3 * (1 + Math.pow(i / (n - 1), 2.2) * 1.4); }
  return ts;
}
export function sfxMusicBox(sound, tuneIdx = 0) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const tune = MB_TUNES[tuneIdx % MB_TUNES.length];
  const ts = musicBoxTimes(tune.length);
  const o = out(sound, ctx, 0.16, 0.45, ts[ts.length - 1] + 3);
  // winding clicks
  for (let i = 0; i < 5; i++) burst(ctx, o, t + i * 0.055, { f: 4500, q: 8, d: 0.006, peak: 0.6 });
  tune.forEach((m, i) => {
    const tt = t + ts[i];
    const f = mtof(m + 12) * (i === tune.length - 1 ? 0.997 : 1);
    const harm = i === tune.length - 1 ? [[1, 1, 2.2]] : [[1, 1, 1.6], [3.0, 0.22, 0.4], [5.4, 0.08, 0.15], [0.5, 0.15, 0.9]];
    harm.forEach(([r, a, d]) => osc(ctx, tt, f * r, d).connect(env(ctx, tt, 0.002, a, d)).connect(o));
    if (i % 3 === 0 && i < tune.length - 2) {
      // a low accompaniment tine
      const f2 = mtof(m - 12 + (i % 2 ? 4 : 0) + 12);
      osc(ctx, tt, f2, 1.1).connect(env(ctx, tt, 0.002, 0.35, 1.1)).connect(o);
    }
  });
}

// ------------------------------------------------------------------ nap lullaby
export function sfxLullaby(sound) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  const o = out(sound, ctx, 0.12, 0.6, 6);
  const notes = [[76, 0], [74, 0.55], [72, 1.1], [67, 1.65], [72, 2.5]];
  notes.forEach(([m, at]) => {
    const tt = t + at;
    const f = mtof(m);
    osc(ctx, tt, f, 1.8).connect(env(ctx, tt, 0.08, 0.6, 1.7)).connect(o);
    osc(ctx, tt, f * 2, 1.0).connect(env(ctx, tt, 0.05, 0.12, 0.9)).connect(o);
  });
  osc(ctx, t, mtof(48), 3.6, 'triangle').connect(filt(ctx, 'lowpass', 400, 0.7)).connect(env(ctx, t, 0.6, 0.3, 3, 'lin')).connect(o);
}
export function sfxWake(sound) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.1, 0.5, 3);
  [79, 84].forEach((m, i) => osc(ctx, t + i * 0.12, mtof(m), 1.2).connect(env(ctx, t + i * 0.12, 0.01, 0.5, 1.1)).connect(o));
}
// soft "creak" of the bed
export function sfxCreak(sound) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.25, 0.05, 2);
  const s = osc(ctx, t, rnd(140, 180), 0.45, 'sawtooth');
  s.frequency.linearRampToValueAtTime(rnd(90, 120), t + 0.4);
  const am = ctx.createGain(); am.gain.value = 0;
  const l = osc(ctx, t, 34, 0.45, 'square'); const lg = ctx.createGain(); lg.gain.value = 0.5; l.connect(lg).connect(am.gain);
  s.connect(filt(ctx, 'bandpass', 900, 3)).connect(am).connect(env(ctx, t, 0.05, 0.5, 0.35)).connect(o);
}

// ------------------------------------------------------------------ gramophone: an original slow waltz in D minor
// [melody notes as [midi, beats]] per bar, chord tones per bar
const BARS = [
  [[[69, 1], [74, 1], [76, 1]], [50, 57, 62, 65]],
  [[[77, 2], [76, 1]], [50, 57, 62, 65]],
  [[[74, 1], [70, 1], [74, 1]], [43, 55, 58, 62]],
  [[[69, 3]], [50, 57, 62, 65]],
  [[[65, 1], [70, 1], [74, 1]], [46, 58, 62, 65]],
  [[[72, 2], [69, 1]], [41, 57, 60, 65]],
  [[[67, 1], [70, 1], [74, 1]], [43, 55, 58, 62]],
  [[[73, 2], [76, 1]], [45, 57, 61, 67]],
  [[[77, 1], [76, 1], [74, 1]], [50, 57, 62, 65]],
  [[[81, 2], [77, 1]], [50, 57, 62, 65]],
  [[[79, 1.5], [77, 0.5], [76, 1]], [43, 55, 58, 62]],
  [[[76, 2], [72, 1]], [48, 55, 60, 64]],
  [[[77, 1], [76, 1], [72, 1]], [41, 57, 60, 65]],
  [[[74, 2], [70, 1]], [46, 58, 62, 65]],
  [[[70, 1], [69, 1], [73, 1]], [45, 57, 61, 67]],
  [[[74, 3]], [50, 57, 62, 65]],
];
export class Gramophone {
  constructor(sound) { this.sound = sound; this.playing = false; this.c = null; this.bar = 0; this.next = 0; this.pass = 0; this.beat = 0.62; this.onBeat = null; this.beats = []; }
  start() {
    this.playing = true; this.bar = 0; this.pass = Math.floor(Math.random() * 2); this.next = 0;
    this.beats.length = 0;
    const ctx = live(this.sound);
    if (ctx) this._needle(ctx, true);
  }
  stop() {
    this.playing = false;
    const ctx = live(this.sound);
    if (ctx) this._needle(ctx, false);
    this._teardown();
  }
  _needle(ctx, down) {
    const t = ctx.currentTime + 0.01;
    const o = out(this.sound, ctx, 0.3, 0, 1.5);
    if (down) { burst(ctx, o, t, { f: 1800, q: 1.2, d: 0.03, peak: 0.6 }); burst(ctx, o, t + 0.05, { f: 900, q: 1, d: 0.05, peak: 0.3 }); }
    else {
      const n = noise(ctx, t, 0.25);
      const b = filt(ctx, 'bandpass', 2400, 3); b.frequency.exponentialRampToValueAtTime(600, t + 0.22);
      n.connect(b).connect(env(ctx, t, 0.01, 0.5, 0.2)).connect(o);
    }
  }
  _chain(ctx) {
    const s = this.sound;
    const master = ctx.createGain(); master.gain.value = 0;
    master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.4);
    const hp = filt(ctx, 'highpass', 260, 0.7), lp = filt(ctx, 'lowpass', 3600, 0.7);
    const pk = filt(ctx, 'peaking', 1300, 1.2); pk.gain.value = 5;
    const inp = ctx.createGain();
    inp.connect(hp).connect(pk).connect(lp).connect(master);
    master.connect(s.bus);
    let send = null;
    if (s.reverb) { send = ctx.createGain(); send.gain.value = 0.25; master.connect(send); send.connect(s.reverb); }
    // wow: slow pitch wobble shared by every voice
    const wow = ctx.createOscillator(); wow.frequency.value = 0.55;
    const wowG = ctx.createGain(); wowG.gain.value = 9;
    wow.connect(wowG); wow.start();
    // surface crackle
    const cr = ctx.createBufferSource(); cr.buffer = crackleBuf(ctx); cr.loop = true;
    const crg = ctx.createGain(); crg.gain.value = 0.5;
    cr.connect(filt(ctx, 'highpass', 1200, 0.7)).connect(crg).connect(master);
    cr.start();
    return { ctx, master, inp, send, wow, wowG, cr, srcs: [] };
  }
  _teardown() {
    if (this.iv) { clearInterval(this.iv); this.iv = null; }
    const c = this.c; this.c = null;
    if (!c) return;
    try {
      const now = c.ctx.currentTime;
      c.master.gain.cancelScheduledValues(now);
      c.master.gain.setValueAtTime(c.master.gain.value, now);
      c.master.gain.linearRampToValueAtTime(0, now + 0.12);
      const st = now + 0.15;
      for (const o of c.srcs) { try { o.stop(st); } catch (e) { /* already stopped */ } }
      c.wow.stop(st); c.cr.stop(st);
      setTimeout(() => { try { c.master.disconnect(); c.inp.disconnect(); if (c.send) c.send.disconnect(); c.wowG.disconnect(); } catch (e) { /* */ } }, 400);
    } catch (e) { /* */ }
  }
  _voice(c, t, m, dur, kind, vel) {
    const ctx = c.ctx;
    const f = mtof(m);
    const e = ctx.createGain();
    const add = (type, mult, det, g = 1) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mult; o.detune.value = det;
      c.wowG.connect(o.detune);
      const gg = ctx.createGain(); gg.gain.value = g;
      o.connect(gg).connect(e); o.start(t); o.stop(t + dur + 0.4);
      c.srcs.push(o);
      o.onended = () => { try { c.wowG.disconnect(o.detune); gg.disconnect(); } catch (er) { /* */ } const i = c.srcs.indexOf(o); if (i >= 0) c.srcs.splice(i, 1); };
    };
    if (kind === 'lead') { // reedy concertina
      add('sawtooth', 1, -6, 0.5); add('square', 1, 7, 0.35);
      const lp = filt(ctx, 'lowpass', 1800, 1); e.connect(lp).connect(c.inp);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.16 * vel, t + 0.06);
      e.gain.setValueAtTime(0.13 * vel, t + dur * 0.7); e.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    } else if (kind === 'low') { // cello-ish second pass
      add('triangle', 1, 0, 1); add('sawtooth', 1, 4, 0.25);
      const lp = filt(ctx, 'lowpass', 1200, 0.7); e.connect(lp).connect(c.inp);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.28 * vel, t + 0.12);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    } else if (kind === 'bass') {
      add('triangle', 1, 0, 1); add('sine', 2, 0, 0.3);
      e.connect(c.inp);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.5 * vel, t + 0.01);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    } else { // chord: short bellows stab
      add('sawtooth', 1, -4, 0.4); add('sawtooth', 1, 5, 0.4);
      const bp = filt(ctx, 'lowpass', 1400, 0.8); e.connect(bp).connect(c.inp);
      e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.05 * vel, t + 0.03);
      e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
  }
  _scheduleBar(c, t) {
    const B = this.beat;
    const [mel, ch] = BARS[this.bar];
    const swing = (i) => (i === 1 ? 0.03 : 0); // lean on the second beat
    this._voice(c, t, ch[0] - 12 + 12, B * 0.9, 'bass', 1);
    for (let k = 1; k < 3; k++) for (let j = 1; j < 4; j++) this._voice(c, t + k * B + swing(k), ch[j], B * 0.55, 'chord', k === 1 ? 1 : 0.8);
    let bt = 0;
    const low = this.pass % 2 === 1;
    for (const [m, beats] of mel) {
      const dur = beats * B;
      this._voice(c, t + bt * B + (Math.random() - 0.5) * 0.015, low ? m - 12 : m, dur * 0.95, low ? 'low' : 'lead', 0.9 + Math.random() * 0.15);
      bt += beats;
    }
    for (let k = 0; k < 3; k++) this.beats.push(t + k * B + swing(k));
  }
  // call every frame; returns a 0..1 pulse on each beat (for the horn wobble)
  update() {
    if (!this.playing) return 0;
    const ctx = live(this.sound);
    if (!ctx) { if (this.c) this._teardown(); return 0; }
    this.lastTick = performance.now();
    if (!this.c || this.c.ctx !== ctx) {
      if (this.c) this._teardown();
      this.c = this._chain(ctx); this.next = ctx.currentTime + 0.25;
      // if the cottage stops being updated (scene switched away), go quiet; resumes on the next update
      this.iv = setInterval(() => { if (performance.now() - this.lastTick > 600) this._teardown(); }, 250);
    }
    const now = ctx.currentTime;
    if (this.next < now - 0.5) this.next = now + 0.05; // resumed after a pause in updates
    while (this.next < now + 0.35) {
      this._scheduleBar(this.c, this.next);
      this.next += this.beat * 3;
      this.bar = (this.bar + 1) % BARS.length;
      if (this.bar === 0) this.pass++;
    }
    while (this.beats.length && this.beats[0] < now - 0.6) this.beats.shift();
    let p = 0;
    for (const b of this.beats) if (b <= now) p = Math.max(p, Math.exp(-(now - b) * 6));
    return p;
  }
}
