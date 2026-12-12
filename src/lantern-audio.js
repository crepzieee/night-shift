// Lantern gallery sound: wind, lamp hum, ship horns, chimes. All synthesized into sound.bus.
// Every call is a silent no-op when there is no AudioContext.

export function createLanternAudio(sound) {
  let n = null;
  const ok = () => !!(sound && sound.ctx && sound.bus);
  const live = () => ok() && sound.on && sound.ctx.state !== 'closed';

  function noiseBuf(ctx, sec) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const f = 2048;
      for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[len - f + i] * (1 - k); }
    }
    return b;
  }

  function start() {
    if (!ok() || n) return;
    try {
      const ctx = sound.ctx, t = ctx.currentTime;
      n = { ctx };
      n.out = ctx.createGain();
      n.out.gain.value = 0;
      n.out.gain.setTargetAtTime(1, t, 0.8);
      n.out.connect(sound.bus);
      n.noise = noiseBuf(ctx, 4);
      // wind: two band-passed noise layers with slow gusts
      n.wSrc = ctx.createBufferSource(); n.wSrc.buffer = n.noise; n.wSrc.loop = true;
      n.wBP = ctx.createBiquadFilter(); n.wBP.type = 'bandpass'; n.wBP.frequency.value = 420; n.wBP.Q.value = 0.9;
      n.wG = ctx.createGain(); n.wG.gain.value = 0.07;
      n.wSrc.connect(n.wBP).connect(n.wG).connect(n.out);
      n.whSrc = ctx.createBufferSource(); n.whSrc.buffer = n.noise; n.whSrc.loop = true; n.whSrc.playbackRate.value = 0.77;
      n.whBP = ctx.createBiquadFilter(); n.whBP.type = 'bandpass'; n.whBP.frequency.value = 1300; n.whBP.Q.value = 7;
      n.whG = ctx.createGain(); n.whG.gain.value = 0.012;
      n.whSrc.connect(n.whBP).connect(n.whG).connect(n.out);
      n.wSrc.start(t, Math.random() * 3); n.whSrc.start(t, Math.random() * 3);
      // lamp hum: mains hum + a soft overtone that beats
      n.hum = ctx.createGain(); n.hum.gain.value = 0.022;
      n.humLP = ctx.createBiquadFilter(); n.humLP.type = 'lowpass'; n.humLP.frequency.value = 520;
      n.hum.connect(n.humLP).connect(n.out);
      n.oscs = [[60, 0.6, 'sine'], [120, 0.45, 'sine'], [180.6, 0.16, 'triangle'], [240, 0.08, 'sine']].map(([f, g, type]) => {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
        const gg = ctx.createGain(); gg.gain.value = g;
        o.connect(gg).connect(n.hum); o.start(t); return o;
      });
      n.gust = 0;
    } catch (e) { n = null; }
  }

  function stop() {
    if (!n) return;
    const m = n; n = null;
    try {
      const t = m.ctx.currentTime;
      m.out.gain.cancelScheduledValues(t);
      m.out.gain.setTargetAtTime(0, t, 0.15);
      setTimeout(() => {
        try { m.wSrc.stop(); m.whSrc.stop(); m.oscs.forEach((o) => o.stop()); m.out.disconnect(); } catch (e) { /* ignore */ }
      }, 900);
    } catch (e) { /* ignore */ }
  }

  function update(dt, { beamSpeed = 0, fog = 0.004, dawn = 0 }) {
    if (!n) return;
    try {
      const t = n.ctx.currentTime;
      n.gust += dt;
      const g = 0.5 + 0.5 * Math.sin(n.gust * 0.37) * Math.sin(n.gust * 0.13 + 1.3);
      n.wBP.frequency.setTargetAtTime(300 + g * 380 + fog * 20000, t, 0.4);
      n.wG.gain.setTargetAtTime((0.045 + g * 0.06) * (1 - dawn * 0.4), t, 0.4);
      n.whG.gain.setTargetAtTime(0.004 + g * g * 0.016, t, 0.6);
      n.whBP.frequency.setTargetAtTime(1100 + g * 500, t, 0.6);
      // the lamp works harder as you swing it: hum lifts a touch
      n.hum.gain.setTargetAtTime(0.02 + Math.min(1, beamSpeed * 0.8) * 0.018, t, 0.15);
    } catch (e) { /* ignore */ }
  }

  function dest(pan, wet) {
    const ctx = sound.ctx;
    const g = ctx.createGain();
    let head = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); p.connect(sound.bus); if (sound.reverb && wet) { const s = ctx.createGain(); s.gain.value = wet; p.connect(s).connect(sound.reverb); } }
    else { g.connect(sound.bus); }
    return head;
  }

  const HORNS = {
    skiff: { f: [330, 392], n: 2, len: 0.22, gap: 0.12, vol: 0.13, cut: 2400 },
    sail: { f: [523, 659], n: 3, len: 0.12, gap: 0.09, vol: 0.09, cut: 3000 },
    trawler: { f: [174, 220], n: 2, len: 0.42, gap: 0.18, vol: 0.16, cut: 1500 },
    freighter: { f: [65.4, 98, 82.4], n: 1, len: 1.35, gap: 0, vol: 0.22, cut: 700 },
  };
  // ship horn, delayed by distance (sound is slow over water)
  function horn(kind, dist = 150, pan = 0) {
    if (!live()) return;
    try {
      const ctx = sound.ctx, h = HORNS[kind] || HORNS.skiff;
      const far = Math.min(1, dist / 420);
      const t0 = ctx.currentTime + 0.05 + dist / 340 * 0.6;
      const out = dest(pan, 0.5 + far * 0.4);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = h.cut * (1 - far * 0.5); lp.Q.value = 0.8;
      const vg = ctx.createGain(); vg.gain.value = h.vol * (1 - far * 0.55);
      lp.connect(vg).connect(out);
      for (let k = 0; k < h.n; k++) {
        const ts = t0 + k * (h.len + h.gap);
        const env = ctx.createGain(); env.gain.value = 0;
        env.gain.setValueAtTime(0, ts);
        env.gain.linearRampToValueAtTime(1, ts + 0.04);
        env.gain.setValueAtTime(1, ts + h.len);
        env.gain.linearRampToValueAtTime(0, ts + h.len + 0.12);
        env.connect(lp);
        for (const f of h.f) {
          for (const det of [-4, 4]) {
            const o = ctx.createOscillator(); o.type = 'sawtooth';
            o.frequency.setValueAtTime(f * 0.97, ts);
            o.frequency.exponentialRampToValueAtTime(f, ts + 0.08);
            o.detune.value = det;
            const og = ctx.createGain(); og.gain.value = 0.5 / h.f.length;
            o.connect(og).connect(env);
            o.start(ts); o.stop(ts + h.len + 0.2);
          }
        }
      }
    } catch (e) { /* ignore */ }
  }

  // soft bell chime when a ship turns for home
  function chime(pan = 0) {
    if (!live()) return;
    try {
      const ctx = sound.ctx, t = ctx.currentTime + 0.02;
      const out = dest(pan * 0.5, 0.9);
      const notes = [[1318.5, 0], [1975.5, 0.11]];
      for (const [f, d] of notes) {
        for (const [m, a, dec] of [[1, 0.06, 1.6], [2.76, 0.018, 0.6], [5.4, 0.008, 0.3]]) {
          const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t + d);
          g.gain.linearRampToValueAtTime(a, t + d + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0001, t + d + dec);
          o.connect(g).connect(out); o.start(t + d); o.stop(t + d + dec + 0.05);
        }
      }
    } catch (e) { /* ignore */ }
  }

  // a ship turned back at the rocks: two low, soft falling notes
  function sad(pan = 0) {
    if (!live()) return;
    try {
      const ctx = sound.ctx, t = ctx.currentTime + 0.02;
      const out = dest(pan * 0.6, 0.6);
      [[220, 0], [174.6, 0.32]].forEach(([f, d]) => {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.05, t + d + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.9);
        o.connect(g).connect(out); o.start(t + d); o.stop(t + d + 1);
      });
    } catch (e) { /* ignore */ }
  }

  // morning: a gentle rising triad
  function dawn() {
    if (!live()) return;
    try {
      const ctx = sound.ctx, t = ctx.currentTime + 0.05;
      const out = dest(0, 1);
      [392, 493.9, 587.3, 784].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = ctx.createGain();
        const s = t + i * 0.22;
        g.gain.setValueAtTime(0, s);
        g.gain.linearRampToValueAtTime(0.035, s + 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 3.2);
        o.connect(g).connect(out); o.start(s); o.stop(s + 3.3);
      });
    } catch (e) { /* ignore */ }
  }

  // customizer: a tiny glassy ping, pitched by hue (0..1) on a pentatonic so any change sounds kind
  let lastTint = 0;
  function tint(h = 0) {
    if (!live()) return;
    const now = performance.now();
    if (now - lastTint < 70) return;
    lastTint = now;
    try {
      const ctx = sound.ctx, t = ctx.currentTime + 0.01;
      const out = dest(0, 0.7);
      const scale = [0, 2, 4, 7, 9, 12, 14, 16];
      const f = 880 * Math.pow(2, scale[Math.max(0, Math.min(7, Math.floor(h * 8)))] / 12);
      for (const [m, a, dec] of [[1, 0.028, 0.7], [3.01, 0.006, 0.22]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(a, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
        o.connect(g).connect(out); o.start(t); o.stop(t + dec + 0.05);
      }
    } catch (e) { /* ignore */ }
  }

  return { start, stop, update, horn, chime, sad, dawn, tint, get running() { return !!n; } };
}
