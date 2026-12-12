// Night Shift: all-procedural WebAudio sound engine.
// No files. Every method no-ops safely when AudioContext is unavailable.

const PREF_KEY = 'ns-sound';

function makeNoise(ctx, seconds, kind) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    // crossfade the loop seam
    const fade = Math.min(2048, len >> 3);
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      d[i] = d[i] * k + d[len - fade + i] * (1 - k);
    }
  }
  return buf;
}

function makeImpulse(ctx, seconds) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  const pre = Math.floor(rate * 0.012);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / (len - pre);
      // darker as it decays: one-pole lowpass with coefficient sliding down
      const a = 0.85 - 0.7 * t;
      lp = lp + a * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - t, 2.6) * (i - pre < rate * 0.004 ? (i - pre) / (rate * 0.004) : 1);
    }
  }
  return buf;
}

export class Sound {
  constructor() {
    this._ctx = null;
    this._on = false; // always start muted (autoplay policy); preference readable via .pref
    this._pref = false;
    try { this._pref = localStorage.getItem(PREF_KEY) === '1'; } catch (e) { /* ignore */ }
    this._failed = false;
    this._n = null; // nodes
    this._swellT = 2;
    this._hissT = 0;
    this._windT = 0;
    this._windF = 550;
    this._paramT = 0;
    this._last = {};
  }

  /** stored user preference (true if they had sound on last visit) */
  get pref() { return this._pref; }
  get ctx() { return this._ctx; }
  get bus() { return this._n ? this._n.bus : null; }
  get reverb() { return this._n ? this._n.verb : null; }
  get on() { return this._on; }

  ensure() {
    if (this._ctx) return true;
    if (this._failed) return false;
    try {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) { this._failed = true; return false; }
      this._ctx = new AC();
      this._build();
      return true;
    } catch (e) {
      this._failed = true;
      this._ctx = null;
      this._n = null;
      return false;
    }
  }

  _build() {
    const ctx = this._ctx;
    const t = ctx.currentTime;
    const n = {};
    n.white = makeNoise(ctx, 3, 'white');
    n.brown = makeNoise(ctx, 5, 'brown');

    n.master = ctx.createGain();
    n.master.gain.value = this._on ? 1 : 0;
    n.comp = ctx.createDynamicsCompressor();
    n.comp.threshold.value = -14;
    n.comp.knee.value = 12;
    n.comp.ratio.value = 3;
    n.comp.attack.value = 0.01;
    n.comp.release.value = 0.25;
    n.master.connect(n.comp).connect(ctx.destination);

    n.verb = ctx.createConvolver();
    n.verb.buffer = makeImpulse(ctx, 2.5);
    n.verbOut = ctx.createGain();
    n.verbOut.gain.value = 0.9;
    n.verb.connect(n.verbOut).connect(n.master);

    n.bus = ctx.createGain();
    n.bus.connect(n.master);
    n.fx = ctx.createGain(); // one-shots (boom, ui)
    n.fx.connect(n.master);

    // ambience group (ducked when a panel is open)
    n.amb = ctx.createGain();
    n.amb.gain.value = 0;
    n.amb.gain.setTargetAtTime(1, t, 1.2);
    n.amb.connect(n.master);

    const loop = (buf) => {
      const s = ctx.createBufferSource();
      s.buffer = buf; s.loop = true;
      s.start(t, Math.random() * buf.duration);
      return s;
    };

    // Sea
    n.seaSrc = loop(n.brown);
    n.seaLP = ctx.createBiquadFilter();
    n.seaLP.type = 'lowpass'; n.seaLP.frequency.value = 800; n.seaLP.Q.value = 0.4;
    n.seaSwell = ctx.createGain(); n.seaSwell.gain.value = 0.35;
    n.seaLvl = ctx.createGain(); n.seaLvl.gain.value = 0.5;
    n.seaSrc.connect(n.seaLP).connect(n.seaSwell).connect(n.seaLvl).connect(n.amb);
    // hiss on swell peaks
    n.hissSrc = loop(n.white);
    n.hissHP = ctx.createBiquadFilter();
    n.hissHP.type = 'highpass'; n.hissHP.frequency.value = 2800;
    n.hissLP = ctx.createBiquadFilter();
    n.hissLP.type = 'lowpass'; n.hissLP.frequency.value = 7000;
    n.hiss = ctx.createGain(); n.hiss.gain.value = 0;
    n.hissSrc.connect(n.hissHP).connect(n.hissLP).connect(n.hiss).connect(n.seaLvl);

    // Wind
    n.windSrc = loop(n.white);
    n.windBP = ctx.createBiquadFilter();
    n.windBP.type = 'bandpass'; n.windBP.frequency.value = 550; n.windBP.Q.value = 2.2;
    n.wind = ctx.createGain(); n.wind.gain.value = 0.05;
    n.windSrc.connect(n.windBP).connect(n.wind).connect(n.amb);

    // Drone pad: D sus chord, low register, detuned saws
    n.droneLP = ctx.createBiquadFilter();
    n.droneLP.type = 'lowpass'; n.droneLP.frequency.value = 220; n.droneLP.Q.value = 0.9;
    n.drone = ctx.createGain(); n.drone.gain.value = 0.0;
    n.droneSend = ctx.createGain(); n.droneSend.gain.value = 0.55;
    n.droneLP.connect(n.drone);
    n.drone.connect(n.amb);
    n.drone.connect(n.droneSend).connect(n.verb);
    n.droneOsc = [];
    const chord = [36.71, 55.0, 73.42, 98.0, 110.0, 164.81]; // D1 A1 D2 G2 A2 E3
    chord.forEach((f, i) => {
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det + (Math.random() * 4 - 2);
        const g = ctx.createGain();
        g.gain.value = (i < 2 ? 0.16 : 0.11) / (1 + i * 0.15);
        o.connect(g).connect(n.droneLP);
        o.start(t);
        n.droneOsc.push(o);
      }
    });
    // slow breathing of the pad filter
    n.lfo = ctx.createOscillator(); n.lfo.frequency.value = 0.07;
    n.lfoG = ctx.createGain(); n.lfoG.gain.value = 60;
    n.lfo.connect(n.lfoG).connect(n.droneLP.frequency);
    n.lfo.start(t);

    // Room tone: low, filtered rumble plus a faint mains-ish hum
    n.roomSrc = loop(n.brown);
    n.roomLP = ctx.createBiquadFilter();
    n.roomLP.type = 'lowpass'; n.roomLP.frequency.value = 160;
    n.room = ctx.createGain(); n.room.gain.value = 0;
    n.roomSrc.connect(n.roomLP).connect(n.room).connect(n.amb);
    n.hum = ctx.createOscillator(); n.hum.frequency.value = 100;
    n.humG = ctx.createGain(); n.humG.gain.value = 0.006;
    n.hum.connect(n.humG).connect(n.room);
    n.hum.start(t);

    this._n = n;
  }

  _persist() {
    try { localStorage.setItem(PREF_KEY, this._on ? '1' : '0'); } catch (e) { /* ignore */ }
    this._pref = this._on;
  }

  setOn(v) {
    v = !!v;
    if (v) {
      if (!this.ensure()) { this._on = false; this._persist(); return; }
      try { if (this._ctx.state !== 'running') this._ctx.resume(); } catch (e) { /* ignore */ }
    }
    this._on = v;
    this._persist();
    if (this._ctx && this._n) {
      const g = this._n.master.gain, t = this._ctx.currentTime;
      try {
        g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t);
        g.setTargetAtTime(v ? 1 : 0, t, v ? 0.35 : 0.12);
      } catch (e) { /* ignore */ }
    }
  }

  toggle() { this.setOn(!this._on); return this._on; }

  _ok() { return !!(this._ctx && this._n && this._on); }

  _set(param, key, value, tc) {
    const prev = this._last[key];
    if (prev !== undefined && Math.abs(prev - value) < Math.abs(value) * 0.01 + 1e-5) return;
    this._last[key] = value;
    try { param.setTargetAtTime(value, this._ctx.currentTime, tc); } catch (e) { /* ignore */ }
  }

  update(dt, state) {
    if (!this._ctx || !this._n) return;
    const n = this._n, ctx = this._ctx;
    const s = state || {};
    const p = Math.min(1, Math.max(0, s.p || 0));
    const beam = Math.min(1, Math.max(0, s.beam || 0));
    const inRoom = !!s.inRoom, panel = !!s.panelOpen;
    dt = Math.min(0.25, Math.max(0, dt || 0));

    // Swells: schedule gain automation on timers (also while muted so unmute feels alive)
    this._swellT -= dt;
    if (this._swellT <= 0) {
      const t = ctx.currentTime;
      const rise = 1.4 + Math.random() * 1.6, fall = 2 + Math.random() * 2.5;
      const peak = 0.55 + Math.random() * 0.45, base = 0.22 + Math.random() * 0.1;
      try {
        const g = n.seaSwell.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(g.value, t);
        g.linearRampToValueAtTime(peak, t + rise);
        g.linearRampToValueAtTime(base, t + rise + fall);
        const h = n.hiss.gain;
        h.cancelScheduledValues(t);
        h.setValueAtTime(h.value, t);
        h.setValueAtTime(0, t + rise * 0.55);
        h.linearRampToValueAtTime(0.05 * peak, t + rise + 0.25);
        h.linearRampToValueAtTime(0, t + rise + fall * 0.8);
      } catch (e) { /* ignore */ }
      this._swellT = 4 + Math.random() * 4;
    }

    // Wind center wander
    this._windT -= dt;
    if (this._windT <= 0) {
      this._windF += (Math.random() - 0.5) * 220;
      this._windF = Math.min(900, Math.max(300, this._windF));
      try { n.windBP.frequency.setTargetAtTime(this._windF, ctx.currentTime, 1.4); } catch (e) { /* ignore */ }
      this._windT = 0.7 + Math.random() * 0.8;
    }

    // Static targets, throttled
    this._paramT -= dt;
    if (this._paramT > 0) return;
    this._paramT = 0.1;

    const tc = 0.6;
    this._set(n.seaLP.frequency, 'seaLP', inRoom ? 300 : 800 - p * 150, tc);
    this._set(n.seaLvl.gain, 'seaLvl', inRoom ? 0.32 : 0.5, tc);
    this._set(n.wind.gain, 'wind', inRoom ? 0.012 : 0.045 + p * 0.02, tc);
    this._set(n.room.gain, 'room', inRoom ? 0.09 : 0, tc);
    const droneG = inRoom ? 0.035 : 0.012 + Math.pow(p, 1.3) * 0.09 + beam * 0.03;
    this._set(n.drone.gain, 'drone', droneG, 1.0);
    const droneF = inRoom ? 260 : 200 + Math.pow(p, 1.2) * 900 + beam * 1300;
    this._set(n.droneLP.frequency, 'droneF', droneF, 0.9);
    this._set(n.amb.gain, 'amb', panel ? 0.55 : 1, 0.4);
  }

  _noiseSrc(t, dur) {
    const s = this._ctx.createBufferSource();
    s.buffer = this._n.white;
    s.start(t, Math.random() * (this._n.white.duration - dur - 0.1));
    s.stop(t + dur + 0.05);
    return s;
  }

  _env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  boom() {
    if (!this._ok()) return;
    try {
      const ctx = this._ctx, n = this._n, t = ctx.currentTime + 0.02;
      // sub drop
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(62, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 1.8);
      const sg = ctx.createGain();
      this._env(sg, t, 0.012, 0.9, 2.8);
      sub.connect(sg).connect(n.fx);
      sub.start(t); sub.stop(t + 3);
      // body: filtered noise burst
      const nz = this._noiseSrc(t, 2.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(2600, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 1.6);
      const ng = ctx.createGain();
      this._env(ng, t, 0.006, 0.32, 1.8);
      nz.connect(lp).connect(ng);
      ng.connect(n.fx);
      const ns = ctx.createGain(); ns.gain.value = 0.5;
      ng.connect(ns).connect(n.verb);
      // shimmer: soft high partials blooming in the reverb
      const parts = [1174.66, 1760, 2349.3, 2637, 3520];
      parts.forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = i % 2 ? 'triangle' : 'sine';
        o.frequency.value = f;
        o.detune.value = (Math.random() - 0.5) * 14;
        const g = ctx.createGain();
        const st = t + 0.05 + i * 0.04;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.028 / (1 + i * 0.3), st + 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 3.6);
        o.connect(g);
        g.connect(n.verb);
        const dry = ctx.createGain(); dry.gain.value = 0.25;
        g.connect(dry).connect(n.fx);
        o.start(st); o.stop(st + 3.8);
      });
    } catch (e) { /* ignore */ }
  }

  ui(kind) {
    if (!this._ok()) return;
    try { this._ui(kind); } catch (e) { /* ignore */ }
  }

  _ui(kind) {
    const ctx = this._ctx, n = this._n, t = ctx.currentTime + 0.005;
    const out = n.fx;
    const tone = (type, f0, f1, a, peak, d, at = t, dest = out) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, at);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + a + d);
      const g = ctx.createGain();
      this._env(g, at, a, peak, d);
      o.connect(g).connect(dest);
      o.start(at); o.stop(at + a + d + 0.05);
      return g;
    };
    const noise = (ftype, f, q, a, peak, d, at = t, dest = out) => {
      const s = this._noiseSrc(at, a + d);
      const bp = ctx.createBiquadFilter();
      bp.type = ftype; bp.frequency.value = f; bp.Q.value = q;
      const g = ctx.createGain();
      this._env(g, at, a, peak, d);
      s.connect(bp).connect(g).connect(dest);
      return { g, bp };
    };
    switch (kind) {
      case 'hover':
        noise('highpass', 4500, 0.7, 0.001, 0.035, 0.018);
        tone('sine', 2600, 2400, 0.001, 0.012, 0.03);
        break;
      case 'click':
        tone('sine', 210, 120, 0.002, 0.28, 0.11);
        tone('triangle', 640, 420, 0.001, 0.05, 0.05);
        noise('bandpass', 1100, 1.4, 0.001, 0.12, 0.035);
        break;
      case 'open':
      case 'close':
      case 'whoosh': {
        const up = kind === 'open';
        const dur = kind === 'whoosh' ? 0.9 : 0.45;
        const s = this._noiseSrc(t, dur + 0.1);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.Q.value = 1.1;
        const f0 = kind === 'whoosh' ? 220 : up ? 350 : 1600;
        const f1 = kind === 'whoosh' ? 1500 : up ? 1700 : 300;
        bp.frequency.setValueAtTime(f0, t);
        bp.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
        if (kind === 'whoosh') bp.frequency.exponentialRampToValueAtTime(260, t + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(kind === 'whoosh' ? 0.22 : 0.13, t + dur * 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(bp).connect(g);
        g.connect(out);
        const sd = ctx.createGain(); sd.gain.value = 0.35;
        g.connect(sd).connect(n.verb);
        break;
      }
      case 'page': {
        // paper flip: a few fluttering crinkles then a soft settle
        for (let i = 0; i < 5; i++) {
          const at = t + i * 0.035 + Math.random() * 0.02;
          noise('bandpass', 2200 + Math.random() * 2200, 0.9, 0.004, 0.06 + Math.random() * 0.05, 0.05, at);
        }
        noise('lowpass', 900, 0.5, 0.02, 0.08, 0.18, t + 0.17);
        break;
      }
      case 'write': {
        let at = t;
        for (let i = 0; i < 6; i++) {
          const len = 0.04 + Math.random() * 0.07;
          const r = noise('bandpass', 3200 + Math.random() * 1600, 3.5, 0.01, 0.05 + Math.random() * 0.04, len, at);
          r.bp.frequency.linearRampToValueAtTime(2600 + Math.random() * 2000, at + len);
          at += len + 0.015 + Math.random() * 0.03;
        }
        break;
      }
      case 'shutter': {
        const hit = (at, v) => {
          [1730, 2810, 4170, 5630].forEach((f, i) => tone('square', f, f * 0.98, 0.0008, v * 0.025 / (1 + i), 0.05 + i * 0.01, at));
          noise('highpass', 2500, 0.7, 0.0008, v * 0.2, 0.03, at);
          tone('sine', 320, 180, 0.001, v * 0.12, 0.05, at);
        };
        hit(t, 1);
        hit(t + 0.075, 0.7);
        break;
      }
      case 'blip':
        tone('sine', 880, 1320, 0.004, 0.06, 0.12);
        tone('sine', 1760, 2640, 0.004, 0.012, 0.08);
        break;
      default:
        break;
    }
  }
}
