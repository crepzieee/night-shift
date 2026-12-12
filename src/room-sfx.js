// Little synthesized sounds for the room toys. Everything routes into sound.bus (and sound.reverb as a send).
// Every function silently no-ops when audio is unavailable or muted.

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

function live(sound) {
  try {
    if (!sound || !sound.on || !sound.ctx || !sound.bus) return null;
    if (sound.ctx.state === 'suspended' && sound.ctx.resume) sound.ctx.resume().catch(() => {});
    return sound.ctx;
  } catch (e) { return null; }
}

const rnd = (a, b) => a + Math.random() * (b - a);

// output stage: gain -> bus (+ optional reverb send). Returns input node.
function out(sound, ctx, level, wet = 0, stopAt = 3) {
  const g = ctx.createGain();
  g.gain.value = level;
  g.connect(sound.bus);
  if (wet > 0 && sound.reverb) {
    const s = ctx.createGain(); s.gain.value = wet;
    g.connect(s); s.connect(sound.reverb);
    setTimeout(() => { try { s.disconnect(); } catch (e) { /* */ } }, stopAt * 1000 + 200);
  }
  setTimeout(() => { try { g.disconnect(); } catch (e) { /* */ } }, stopAt * 1000 + 200);
  return g;
}

function noise(ctx, t, dur) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf(ctx);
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

function sine(ctx, t, f, dur, type = 'sine') {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}

// noise burst through a filter
function click(ctx, dst, t, { f = 3000, q = 4, type = 'bandpass', a = 0.001, d = 0.03, peak = 1 } = {}) {
  const n = noise(ctx, t, a + d + 0.05);
  const bf = ctx.createBiquadFilter(); bf.type = type; bf.frequency.value = f; bf.Q.value = q;
  const e = env(ctx, t, a, peak, d);
  n.connect(bf).connect(e).connect(dst);
}

// ------------------------------------------------------------------ ship's bell
// Inharmonic partials with long, individually decaying tails.
export function sfxBell(sound, strikes = [0], pitch = 1) {
  const ctx = live(sound); if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  const last = strikes[strikes.length - 1] || 0;
  const o = out(sound, ctx, 0.2, 0.55, last + 6);
  const f0 = 612 * pitch;
  const P = [[0.5, 0.35, 3.8], [1, 0.75, 3.2], [1.183, 0.42, 2.4], [1.506, 0.34, 2.0], [2.0, 0.5, 1.7], [2.514, 0.22, 1.1], [2.662, 0.18, 0.95], [3.011, 0.14, 0.7], [4.166, 0.08, 0.4], [5.43, 0.05, 0.25]];
  strikes.forEach((st, k) => {
    const t = t0 + st;
    const vel = (k % 2 === 1 ? 0.82 : 1) * rnd(0.9, 1.05);
    P.forEach(([r, a, d], i) => {
      const os = sine(ctx, t, f0 * r * (1 + rnd(-0.0015, 0.0015)), d + 0.1);
      const e = env(ctx, t, 0.002, a * vel, d);
      os.connect(e).connect(o);
      if (i === 1) { // slow beating on the prime
        const b = sine(ctx, t, f0 * r + 1.7, d + 0.1);
        const e2 = env(ctx, t, 0.002, a * 0.35 * vel, d * 0.9);
        b.connect(e2).connect(o);
      }
    });
    click(ctx, o, t, { f: 3800, q: 2, d: 0.02, peak: 0.6 * vel });
  });
}

// ------------------------------------------------------------------ cat: purr (AM noise ~25 Hz) and a meow
export function sfxPurr(sound, dur = 2.6) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.9, 0, dur + 1);
  const n = noise(ctx, t, dur + 0.2);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.7;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 140; pk.gain.value = 8; pk.Q.value = 1.2;
  const am = ctx.createGain(); am.gain.value = 0.5;
  const lfo = ctx.createOscillator(); lfo.type = 'triangle';
  lfo.frequency.setValueAtTime(rnd(23, 26), t);
  const lfoG = ctx.createGain(); lfoG.gain.value = 0.5;
  lfo.connect(lfoG).connect(am.gain);
  lfo.start(t); lfo.stop(t + dur + 0.2);
  // breathing: inhale/exhale phases of ~0.8 s with slightly different rate + level
  const e = ctx.createGain();
  e.gain.setValueAtTime(0.0001, t);
  let tt = t; let inhale = false;
  while (tt < t + dur) {
    const ph = inhale ? rnd(0.55, 0.7) : rnd(0.75, 0.95);
    e.gain.linearRampToValueAtTime(inhale ? 0.35 : 0.6, tt + 0.12);
    e.gain.linearRampToValueAtTime(inhale ? 0.28 : 0.5, tt + ph - 0.1);
    e.gain.linearRampToValueAtTime(0.05, tt + ph);
    lfo.frequency.setValueAtTime(inhale ? rnd(26, 28) : rnd(22, 25), tt);
    tt += ph; inhale = !inhale;
  }
  e.gain.linearRampToValueAtTime(0.0001, tt + 0.1);
  n.connect(lp).connect(pk).connect(am).connect(e).connect(o);
}

export function sfxMeow(sound, pitch = 1, delay = 0) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02 + delay;
  const D = rnd(0.55, 0.8);
  const o = out(sound, ctx, 0.32, 0.12, D + delay + 1.5);
  const src = ctx.createOscillator(); src.type = 'sawtooth';
  const f = 520 * pitch;
  src.frequency.setValueAtTime(f * 0.85, t);
  src.frequency.linearRampToValueAtTime(f * 1.35, t + D * 0.3);
  src.frequency.linearRampToValueAtTime(f * 1.1, t + D * 0.65);
  src.frequency.linearRampToValueAtTime(f * 0.7, t + D);
  const vib = ctx.createOscillator(); vib.frequency.value = 6.5;
  const vg = ctx.createGain(); vg.gain.value = f * 0.015;
  vib.connect(vg).connect(src.frequency);
  src.start(t); src.stop(t + D + 0.1); vib.start(t); vib.stop(t + D + 0.1);
  // "mi-a-ow": formants sweep from i to a to u
  const F = [[[2300, 0], [1100, 0.35], [750, 1]], [[3000, 0], [1700, 0.35], [1000, 1]], [[400, 0], [800, 0.35], [450, 1]]];
  const amps = [0.9, 0.5, 1.0];
  const e = ctx.createGain();
  e.gain.setValueAtTime(0.0001, t);
  e.gain.linearRampToValueAtTime(1, t + 0.06);
  e.gain.setValueAtTime(1, t + D * 0.7);
  e.gain.exponentialRampToValueAtTime(0.0001, t + D);
  F.forEach((pts, i) => {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
    pts.forEach(([fq, k], j) => (j === 0 ? bp.frequency.setValueAtTime(fq, t) : bp.frequency.linearRampToValueAtTime(fq, t + D * k)));
    const g = ctx.createGain(); g.gain.value = amps[i];
    src.connect(bp).connect(g).connect(e);
  });
  e.connect(o);
}

// ------------------------------------------------------------------ mug: slurp, gulp, contented breath / empty tink
export function sfxSip(sound, last = false) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.5, 0.05, 2);
  const D = rnd(0.3, 0.45);
  const n = noise(ctx, t, D + 0.1);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3.5;
  bp.frequency.setValueAtTime(rnd(700, 1000), t);
  bp.frequency.linearRampToValueAtTime(rnd(2200, 3000), t + D);
  const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t);
  // gurgly turbulence: ragged amplitude
  for (let k = 0; k < 9; k++) e.gain.linearRampToValueAtTime(rnd(0.15, 0.5) * (last ? 0.6 : 1), t + (k / 9) * D);
  e.gain.linearRampToValueAtTime(0.0001, t + D + 0.04);
  n.connect(bp).connect(e).connect(o);
  // gulp
  const tg = t + D + rnd(0.12, 0.2);
  const g1 = sine(ctx, tg, 210, 0.12);
  g1.frequency.exponentialRampToValueAtTime(85, tg + 0.09);
  const ge = env(ctx, tg, 0.004, 0.55, 0.1);
  g1.connect(ge).connect(o);
  click(ctx, o, tg, { f: 900, q: 1.5, d: 0.025, peak: 0.25 });
  // aah
  const ta = tg + 0.25;
  const n2 = noise(ctx, ta, 0.6);
  const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1100; lp.Q.value = 0.8;
  const e2 = env(ctx, ta, 0.08, last ? 0.06 : 0.12, 0.45, 'lin');
  n2.connect(lp).connect(e2).connect(o);
}

export function sfxTink(sound, f = 2100) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.12, 0.25, 2);
  [[1, 1, 0.5], [2.7, 0.5, 0.25], [4.1, 0.25, 0.12]].forEach(([r, a, d]) => {
    const s = sine(ctx, t, f * r * rnd(0.98, 1.02), d);
    s.connect(env(ctx, t, 0.001, a, d)).connect(o);
  });
}

// ------------------------------------------------------------------ barometer: knuckle on glass, spring twang
export function sfxTap(sound) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.35, 0.15, 2);
  [0, rnd(0.16, 0.22)].forEach((dt, i) => {
    const f = rnd(1250, 1500) * (i ? 0.94 : 1);
    const s = sine(ctx, t + dt, f, 0.06);
    s.connect(env(ctx, t + dt, 0.001, 0.5, 0.05)).connect(o);
    click(ctx, o, t + dt, { f: 4200, q: 1, type: 'highpass', d: 0.012, peak: 0.35 });
    const th = sine(ctx, t + dt, 180, 0.05);
    th.connect(env(ctx, t + dt, 0.001, 0.4, 0.04)).connect(o);
  });
  // the needle's spring
  const ts = t + 0.3;
  const sp = sine(ctx, ts, rnd(3800, 4400), 0.5);
  const lfo = sine(ctx, ts, 11, 0.5);
  const lg = ctx.createGain(); lg.gain.value = 160;
  lfo.connect(lg).connect(sp.frequency);
  sp.connect(env(ctx, ts, 0.005, 0.04, 0.45)).connect(o);
}

// ------------------------------------------------------------------ clock: tick-tock (+ optional chime)
export function sfxTicks(sound, n = 4, chime = false) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.5, 0.18, n * 0.5 + 3);
  for (let i = 0; i < n; i++) {
    const tt = t + i * 0.5;
    const hi = i % 2 === 0;
    click(ctx, o, tt, { f: hi ? 3400 : 2300, q: 6, d: 0.018, peak: 0.9 * (1 - i * 0.08) });
    const s = sine(ctx, tt, hi ? 2600 : 1900, 0.04);
    s.connect(env(ctx, tt, 0.001, 0.18, 0.03)).connect(o);
  }
  if (chime) {
    const tc = t + n * 0.5;
    [[1, 0.35, 1.6], [2.76, 0.12, 0.7], [5.4, 0.05, 0.3]].forEach(([r, a, d]) => {
      const s = sine(ctx, tc, 1320 * r, d);
      s.connect(env(ctx, tc, 0.002, a, d)).connect(o);
    });
  }
}

// ------------------------------------------------------------------ ship in a bottle: glass ting + a tiny wooden creak
export function sfxBottle(sound, variant = 0) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.16, 0.4, 3);
  const f = rnd(1900, 2500);
  [[1, 1, 0.9], [2.32, 0.55, 0.5], [3.91, 0.3, 0.3], [5.6, 0.15, 0.15]].forEach(([r, a, d]) => {
    const s = sine(ctx, t, f * r, d);
    s.connect(env(ctx, t, 0.001, a, d)).connect(o);
  });
  // creak of a very small hull
  const tc = t + 0.25;
  const cr = ctx.createOscillator(); cr.type = 'sawtooth';
  cr.frequency.setValueAtTime(rnd(30, 45), tc);
  cr.frequency.linearRampToValueAtTime(rnd(55, 80), tc + 0.35);
  cr.start(tc); cr.stop(tc + 0.5);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = rnd(1100, 1600); bp.Q.value = 9;
  cr.connect(bp).connect(env(ctx, tc, 0.08, 1.6, 0.3, 'lin')).connect(o);
  if (variant === 2) { // the crew rings their own bell
    const tb = t + 0.75;
    [[1, 0.4, 0.5], [2.4, 0.15, 0.3]].forEach(([r, a, d]) => {
      const s = sine(ctx, tb, 3100 * r, d);
      s.connect(env(ctx, tb, 0.001, a, d)).connect(o);
    });
  }
  // a faint swish of the painted sea
  const n = noise(ctx, t, 0.9);
  const lp = ctx.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 600; lp.Q.value = 0.7;
  n.connect(lp).connect(env(ctx, t + 0.05, 0.3, 0.18, 0.5, 'lin')).connect(o);
}

// ------------------------------------------------------------------ oil lamp: wick ratchet + flame breath
export function sfxWick(sound, up) {
  const ctx = live(sound); if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  const o = out(sound, ctx, 0.9, 0.08, 2);
  const N = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < N; i++) click(ctx, o, t + i * rnd(0.045, 0.06), { f: rnd(2600, 3600), q: 5, d: 0.015, peak: 0.5 });
  const tf = t + N * 0.05;
  const n = noise(ctx, tf, 0.9);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
  lp.frequency.setValueAtTime(up ? 180 : 700, tf);
  lp.frequency.exponentialRampToValueAtTime(up ? 900 : 160, tf + 0.6);
  n.connect(lp).connect(env(ctx, tf, up ? 0.08 : 0.03, up ? 0.5 : 0.25, 0.6, 'lin')).connect(o);
}
