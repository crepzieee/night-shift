// Procedural canvas textures for the keeper's cottage. Warm, lived-in, hand-made.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, { repeat = [1, 1], srgb = true, aniso = 4, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}
const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
function speckle(g, w, h, n, R, colorFn, s0 = 0.5, s1 = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = colorFn(); const s = s0 + R() * (s1 - s0); g.fillRect(R() * w, R() * h, s, s); }
}

// ---------------------------------------------------------------- lime-washed rubble stone (walls)
function stoneWall(aniso) {
  const W = 1024, H = 1024;
  const [c, g] = cv(W, H);
  const [bc, bg] = cv(512, 512);
  const R = rng(7);
  g.fillStyle = '#9a8c76'; g.fillRect(0, 0, W, H);
  // mortar grit
  speckle(g, W, H, 14000, R, () => (R() < 0.5 ? 'rgba(60,50,40,0.35)' : 'rgba(200,190,170,0.25)'), 0.8, 2.4);
  bg.fillStyle = '#202020'; bg.fillRect(0, 0, 512, 512);
  const tones = [[196, 184, 160], [184, 170, 146], [206, 196, 176], [170, 156, 134], [192, 172, 140], [178, 172, 162]];
  let y = 0;
  while (y < H) {
    const rh = 46 + R() * 40;
    let x = -R() * 60;
    while (x < W) {
      const bw = rh * (0.9 + R() * 1.3);
      const cx = x + bw / 2, cy = y + rh / 2;
      const tn = tones[Math.floor(R() * tones.length)], k = 0.9 + R() * 0.16;
      const nv = 7 + Math.floor(R() * 3);
      const pts = [];
      for (let i = 0; i < nv; i++) {
        const a = (i / nv) * Math.PI * 2 + R() * 0.3;
        const rx = bw / 2 - 1 - R() * 4, ry = rh / 2 - 1 - R() * 3;
        // squarish rounded stones
        const ca = Math.cos(a), sa = Math.sin(a);
        const sq = 1 / Math.pow(Math.pow(Math.abs(ca), 2.4) + Math.pow(Math.abs(sa), 2.4), 1 / 2.4);
        pts.push([cx + ca * rx * sq * (0.93 + R() * 0.1), cy + sa * ry * sq * (0.93 + R() * 0.1)]);
      }
      for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) {
        if (cx + ox < -bw || cx + ox > W + bw || cy + oy < -rh || cy + oy > H + rh) continue;
        const path = () => { g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy))); g.closePath(); };
        path();
        g.fillStyle = rgb(tn[0] * k, tn[1] * k, tn[2] * k); g.fill();
        g.save(); path(); g.clip();
        const gr = g.createLinearGradient(cx + ox - bw / 2, cy + oy - rh / 2, cx + ox + bw / 3, cy + oy + rh / 2);
        gr.addColorStop(0, 'rgba(255,248,232,0.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(40,30,20,0.3)');
        g.fillStyle = gr; g.fillRect(cx + ox - bw, cy + oy - rh, bw * 2, rh * 2);
        for (let q = 0; q < 40; q++) { g.fillStyle = R() < 0.5 ? 'rgba(90,75,60,0.12)' : 'rgba(255,250,240,0.12)'; const s2 = 1 + R() * 4; g.fillRect(cx + ox + (R() - 0.5) * bw, cy + oy + (R() - 0.5) * rh, s2, s2); }
        // remnants of lime wash
        if (R() < 0.5) { g.fillStyle = `rgba(240,234,220,${0.12 + R() * 0.2})`; g.beginPath(); g.ellipse(cx + ox + (R() - 0.5) * bw * 0.4, cy + oy + (R() - 0.5) * rh * 0.3, bw * (0.2 + R() * 0.3), rh * (0.2 + R() * 0.25), R(), 0, 7); g.fill(); }
        g.restore();
        path(); g.strokeStyle = 'rgba(60,48,36,0.3)'; g.lineWidth = 2.5; g.stroke();
        // bump: domed stone
        bg.save(); bg.beginPath(); pts.forEach(([px, py], i) => (i ? bg.lineTo((px + ox) / 2, (py + oy) / 2) : bg.moveTo((px + ox) / 2, (py + oy) / 2))); bg.closePath();
        const bgr = bg.createRadialGradient((cx + ox) / 2, (cy + oy) / 2, 2, (cx + ox) / 2, (cy + oy) / 2, bw / 3);
        bgr.addColorStop(0, '#e8e8e8'); bgr.addColorStop(0.7, '#b0b0b0'); bgr.addColorStop(1, '#707070');
        bg.fillStyle = bgr; bg.fill(); bg.restore();
      }
      x += bw + 1 + R() * 3;
    }
    y += rh + 1 + R() * 2;
  }
  speckle(bg, 512, 512, 6000, R, () => (R() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.2)'), 0.6, 1.6);
  // soft overall lime-wash mottling + soot near the top
  for (let i = 0; i < 26; i++) {
    const px = R() * W, py = R() * H, pr = 120 + R() * 260;
    for (const ox of [0, -W, W]) {
      const grd = g.createRadialGradient(px + ox, py, 0, px + ox, py, pr);
      grd.addColorStop(0, R() < 0.55 ? 'rgba(245,240,228,0.16)' : 'rgba(90,70,50,0.14)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(px + ox - pr, py - pr, pr * 2, pr * 2);
    }
  }
  return { map: tex(c, { aniso }), bump: tex(bc, { aniso, srgb: false }) };
}

// ---------------------------------------------------------------- rough hearth stone (chimney breast)
function hearthStone(aniso) {
  const W = 512, H = 512;
  const [c, g] = cv(W, H);
  const R = rng(17);
  g.fillStyle = '#3a332c'; g.fillRect(0, 0, W, H);
  const rows = 6, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * 40 - R() * 40;
    while (x < W) {
      const bw = 60 + R() * 70;
      const t = 120 + R() * 50;
      for (const ox of [0, -W, W]) {
        g.fillStyle = rgb(t + 10, t, t - 12);
        g.beginPath(); g.roundRect(x + ox + 3, r * rh + 3, bw - 6, rh - 6, 10); g.fill();
        const gr = g.createLinearGradient(0, r * rh, 0, r * rh + rh);
        gr.addColorStop(0, 'rgba(255,240,220,0.18)'); gr.addColorStop(1, 'rgba(30,20,10,0.28)');
        g.fillStyle = gr; g.fill();
      }
      x += bw;
    }
  }
  speckle(g, W, H, 5000, R, () => (R() < 0.5 ? 'rgba(20,15,10,0.3)' : 'rgba(255,250,240,0.18)'), 0.6, 2);
  // soot above the opening
  const gr = g.createLinearGradient(0, H, 0, 0);
  gr.addColorStop(0, 'rgba(10,6,4,0)'); gr.addColorStop(1, 'rgba(10,6,4,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return tex(c, { aniso });
}

// ---------------------------------------------------------------- wide floorboards
function planks(aniso, { seed, base, W = 1024, cols = 8 }) {
  const H = W;
  const [c, g] = cv(W, H);
  const [bc, bg] = cv(256, 256);
  const R = rng(seed);
  const cw = W / cols;
  bg.fillStyle = '#888'; bg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < cols; i++) {
    let y = -R() * H;
    while (y < H) {
      const len = H * (0.55 + R() * 0.7);
      const k = 0.78 + R() * 0.32;
      const col = base.map((v) => v * k);
      g.fillStyle = rgb(...col);
      g.fillRect(i * cw, y, cw, len);
      for (let s = 0; s < 26; s++) {
        const gx = i * cw + R() * cw;
        g.strokeStyle = R() < 0.5 ? 'rgba(40,20,8,0.16)' : 'rgba(255,220,170,0.07)';
        g.lineWidth = 0.6 + R() * 2;
        g.beginPath(); g.moveTo(gx, y);
        let xx = gx;
        for (let yy = y; yy < y + len; yy += 24) { xx += (R() - 0.5) * 2; g.lineTo(xx, yy); }
        g.stroke();
      }
      if (R() < 0.35) {
        const kx = i * cw + cw * (0.25 + R() * 0.5), ky = y + R() * len;
        const kr = 4 + R() * 7;
        const gr = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.5);
        gr.addColorStop(0, 'rgba(40,18,6,0.7)'); gr.addColorStop(0.4, 'rgba(60,30,10,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(kx, ky, kr * 1.4, kr * 2.6, 0, 0, 7); g.fill();
      }
      // nails
      g.fillStyle = 'rgba(20,14,10,0.8)';
      for (const ny of [y + 14, y + len - 14]) { g.fillRect(i * cw + 10, ny, 4, 4); g.fillRect(i * cw + cw - 14, ny, 4, 4); }
      g.fillStyle = 'rgba(15,8,4,0.9)'; g.fillRect(i * cw, y, cw, 3);
      bg.fillStyle = '#222'; bg.fillRect(i * cw / 4, y / 4, cw / 4, 1);
      y += len;
    }
    g.fillStyle = 'rgba(12,6,3,0.95)'; g.fillRect(i * cw, 0, 3, H);
    bg.fillStyle = '#1a1a1a'; bg.fillRect((i * cw) / 4, 0, 1.2, 256);
  }
  // wear: lighter path in the middle, darker edges
  for (let i = 0; i < 30; i++) {
    const px = R() * W, py = R() * H, pr = 60 + R() * 200;
    const grd = g.createRadialGradient(px, py, 0, px, py, pr);
    grd.addColorStop(0, R() < 0.5 ? 'rgba(255,220,170,0.06)' : 'rgba(20,10,5,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  return { map: tex(c, { aniso }), bump: tex(bc, { aniso, srgb: false }) };
}

function woodGrain(aniso, seed, base, size = 512) {
  const [c, g] = cv(size, size);
  const R = rng(seed);
  g.fillStyle = rgb(...base); g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const y0 = R() * size;
    g.strokeStyle = R() < 0.55 ? `rgba(30,15,5,${0.06 + R() * 0.12})` : `rgba(255,220,170,${0.04 + R() * 0.06})`;
    g.lineWidth = 0.7 + R() * 3;
    g.beginPath(); g.moveTo(0, y0);
    let y = y0;
    for (let x = 0; x <= size; x += 16) { y += (R() - 0.5) * 3 + Math.sin(x * 0.02 + i) * 0.6; g.lineTo(x, y); }
    g.stroke();
  }
  speckle(g, size, size, 1500, R, () => 'rgba(20,10,4,0.12)', 0.5, 1.5);
  return tex(c, { aniso });
}

// ---------------------------------------------------------------- patchwork quilt
function quilt(aniso) {
  const S = 1024, N = 8, cs = S / N;
  const [c, g] = cv(S, S);
  const R = rng(91);
  const pal = ['#9b3b2e', '#c9853f', '#d9c39a', '#3f5d6e', '#6b7d4a', '#b85c4a', '#e3d6b8', '#2f4a5a', '#a87a3a', '#7a3a3a'];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * cs, y = j * cs;
    const a = pal[Math.floor(R() * pal.length)], b = pal[Math.floor(R() * pal.length)];
    g.fillStyle = a; g.fillRect(x, y, cs, cs);
    const kind = Math.floor(R() * 5);
    g.fillStyle = b;
    if (kind === 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + cs, y); g.lineTo(x, y + cs); g.fill(); }
    else if (kind === 1) { g.fillRect(x + cs * 0.25, y + cs * 0.25, cs * 0.5, cs * 0.5); }
    else if (kind === 2) { for (let k = 0; k < 4; k++) if (k % 2) g.fillRect(x, y + (k * cs) / 4, cs, cs / 4); }
    else if (kind === 3) { g.beginPath(); g.moveTo(x + cs / 2, y); g.lineTo(x + cs, y + cs / 2); g.lineTo(x + cs / 2, y + cs); g.lineTo(x, y + cs / 2); g.fill(); }
    else {
      // small print: dots
      g.fillStyle = 'rgba(255,245,225,0.5)';
      for (let k = 0; k < 30; k++) { g.beginPath(); g.arc(x + R() * cs, y + R() * cs, 2 + R() * 2, 0, 7); g.fill(); }
    }
    // fabric weave + seams + stitches
    g.strokeStyle = 'rgba(30,20,15,0.45)'; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, cs - 3, cs - 3);
    g.setLineDash([6, 6]); g.strokeStyle = 'rgba(250,240,220,0.5)'; g.lineWidth = 1.6;
    g.strokeRect(x + 9, y + 9, cs - 18, cs - 18); g.setLineDash([]);
  }
  for (let y = 0; y < S; y += 3) { g.fillStyle = `rgba(0,0,0,${0.03 + R() * 0.04})`; g.fillRect(0, y, S, 1); }
  for (let x = 0; x < S; x += 3) { g.fillStyle = `rgba(255,255,255,${0.02 + R() * 0.03})`; g.fillRect(x, 0, 1, S); }
  return tex(c, { aniso });
}

// ---------------------------------------------------------------- braided oval rug + runner (alpha)
function braidRug(aniso) {
  const W = 1024, H = 640;
  const [c, g] = cv(W, H);
  const R = rng(33);
  const cols = ['#7b2e24', '#c08a4a', '#3b4f3a', '#d8c9a8', '#5a3a2a', '#9a5a38', '#2d3c4a', '#b8714a'];
  const rings = 22;
  for (let i = 0; i < rings; i++) {
    const k = 1 - i / rings;
    const rx = (W / 2 - 6) * k, ry = (H / 2 - 6) * k;
    g.fillStyle = cols[Math.floor(R() * cols.length)];
    g.beginPath(); g.ellipse(W / 2, H / 2, Math.max(rx, 1), Math.max(ry, 1), 0, 0, 7); g.fill();
    // braid twists
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 2;
    const n = Math.floor(60 + 220 * k);
    for (let s = 0; s < n; s++) {
      const a = (s / n) * Math.PI * 2;
      const r0 = 0.985, r1 = 1 - 0.8 / rings;
      g.beginPath();
      g.moveTo(W / 2 + Math.cos(a) * rx * r0, H / 2 + Math.sin(a) * ry * r0);
      g.lineTo(W / 2 + Math.cos(a + 0.03) * rx * r1, H / 2 + Math.sin(a + 0.03) * ry * r1);
      g.stroke();
    }
  }
  speckle(g, W, H, 9000, R, () => (R() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,240,220,0.12)'), 0.6, 1.8);
  return tex(c, { aniso, wrap: false });
}
function runner(aniso) {
  const W = 256, H = 768;
  const [c, g] = cv(W, H);
  const R = rng(44);
  g.fillStyle = '#6e2a22'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d8c39a'; g.fillRect(14, 14, W - 28, H - 28);
  g.fillStyle = '#2e4252'; g.fillRect(24, 24, W - 48, H - 48);
  for (let y = 60; y < H - 60; y += 70) {
    g.fillStyle = y % 140 < 70 ? '#c27a3a' : '#d8c39a';
    g.beginPath(); g.moveTo(W / 2, y); g.lineTo(W / 2 + 60, y + 35); g.lineTo(W / 2, y + 70); g.lineTo(W / 2 - 60, y + 35); g.fill();
    g.fillStyle = '#6e2a22'; g.beginPath(); g.moveTo(W / 2, y + 18); g.lineTo(W / 2 + 26, y + 35); g.lineTo(W / 2, y + 52); g.lineTo(W / 2 - 26, y + 35); g.fill();
  }
  for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(0,0,0,${R() * 0.08})`; g.fillRect(0, y, W, 1); }
  // fringe
  g.clearRect(0, 0, W, 10); g.clearRect(0, H - 10, W, 10);
  g.strokeStyle = '#d8c9a8'; g.lineWidth = 2;
  for (let x = 6; x < W; x += 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (R() - 0.5) * 3, 12); g.moveTo(x, H); g.lineTo(x + (R() - 0.5) * 3, H - 12); g.stroke(); }
  return tex(c, { aniso, wrap: false });
}

// ---------------------------------------------------------------- framed pictures
function pictures() {
  const W = 1024, H = 512;
  const [c, g] = cv(W, H);
  const R = rng(55);
  // 1: lighthouse on a headland (0..0.4)
  {
    const x = 0, w = 410, h = 512;
    let gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2b3a52'); gr.addColorStop(0.55, '#c48a5a'); gr.addColorStop(0.62, '#3b5266'); gr.addColorStop(1, '#1d2a36');
    g.fillStyle = gr; g.fillRect(x, 0, w, h);
    g.fillStyle = '#2a2420'; g.beginPath(); g.moveTo(x, h); g.lineTo(x, 330); g.quadraticCurveTo(x + 150, 280, x + 260, 340); g.lineTo(x + w, 420); g.lineTo(x + w, h); g.fill();
    g.fillStyle = '#e9e2d0'; g.fillRect(x + 140, 150, 34, 160);
    g.fillStyle = '#a83a2c'; for (let k = 0; k < 3; k++) g.fillRect(x + 140, 170 + k * 50, 34, 18);
    g.fillStyle = '#ffd9a0'; g.fillRect(x + 144, 128, 26, 22);
    g.fillStyle = '#222'; g.fillRect(x + 136, 120, 42, 8);
    gr = g.createRadialGradient(x + 157, 138, 2, x + 157, 138, 90);
    gr.addColorStop(0, 'rgba(255,220,160,0.7)'); gr.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = gr; g.fillRect(x, 40, w, 200);
    for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(255,255,255,${R() * 0.08})`; g.fillRect(x + R() * w, R() * h, 2 + R() * 6, 1 + R() * 2); }
  }
  // 2: portrait of a dog (0.4..0.7)
  {
    const x = 412, w = 306, h = 512;
    g.fillStyle = '#3b4a3a'; g.fillRect(x, 0, w, h);
    const gr = g.createRadialGradient(x + w / 2, 200, 10, x + w / 2, 220, 260);
    gr.addColorStop(0, 'rgba(230,200,140,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = gr; g.fillRect(x, 0, w, h);
    g.fillStyle = '#a8703a'; g.beginPath(); g.ellipse(x + w / 2, 260, 80, 95, 0, 0, 7); g.fill();
    g.fillStyle = '#6e4220';
    g.beginPath(); g.ellipse(x + w / 2 - 78, 270, 30, 70, 0.25, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + w / 2 + 78, 270, 30, 70, -0.25, 0, 7); g.fill();
    g.fillStyle = '#efe2c6'; g.beginPath(); g.ellipse(x + w / 2, 315, 46, 40, 0, 0, 7); g.fill();
    g.fillStyle = '#1b130e'; g.beginPath(); g.ellipse(x + w / 2, 292, 16, 11, 0, 0, 7); g.fill();
    g.beginPath(); g.arc(x + w / 2 - 32, 235, 9, 0, 7); g.arc(x + w / 2 + 32, 235, 9, 0, 7); g.fill();
    g.fillStyle = '#7a2a22'; g.fillRect(x + w / 2 - 70, 360, 140, 22);
    g.fillStyle = '#d9b25a'; g.beginPath(); g.arc(x + w / 2, 392, 10, 0, 7); g.fill();
    g.fillStyle = '#efe2c6'; g.beginPath(); g.moveTo(x + w / 2 - 90, h); g.quadraticCurveTo(x + w / 2, 380, x + w / 2 + 90, h); g.fill();
  }
  // 3: a schooner under sail (0.7..1)
  {
    const x = 720, w = 304, h = 512;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#d9cdb0'); gr.addColorStop(0.6, '#b9b29a'); gr.addColorStop(0.62, '#4a6270'); gr.addColorStop(1, '#2c3c46');
    g.fillStyle = gr; g.fillRect(x, 0, w, h);
    g.fillStyle = '#2a201a'; g.beginPath(); g.moveTo(x + 60, 330); g.lineTo(x + 250, 330); g.lineTo(x + 225, 360); g.lineTo(x + 85, 360); g.fill();
    g.fillRect(x + 120, 110, 5, 220); g.fillRect(x + 180, 140, 5, 190);
    g.fillStyle = '#f2ead6';
    g.beginPath(); g.moveTo(x + 127, 120); g.lineTo(x + 175, 320); g.lineTo(x + 127, 320); g.fill();
    g.beginPath(); g.moveTo(x + 187, 150); g.lineTo(x + 235, 320); g.lineTo(x + 187, 320); g.fill();
    g.beginPath(); g.moveTo(x + 118, 130); g.lineTo(x + 60, 325); g.lineTo(x + 118, 325); g.fill();
    for (let k = 0; k < 60; k++) { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; const yy = 340 + R() * 160, xx = x + R() * w; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + 10 + R() * 20, yy); g.stroke(); }
  }
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,240,210'},${R() * 0.06})`; g.fillRect(R() * W, R() * H, 2, 2); }
  return tex(c, { wrap: false });
}

// ---------------------------------------------------------------- record label + jar labels + clock face
function record() {
  const S = 512;
  const [c, g] = cv(S, S);
  g.fillStyle = '#0c0b0a'; g.fillRect(0, 0, S, S);
  for (let r = 60; r < S / 2; r += 2.2) {
    g.strokeStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.04})`; g.lineWidth = 1;
    g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.stroke();
  }
  g.fillStyle = '#8c2a22'; g.beginPath(); g.arc(S / 2, S / 2, 78, 0, 7); g.fill();
  g.strokeStyle = '#e0c27a'; g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, 70, 0, 7); g.stroke();
  g.fillStyle = '#e0c27a'; g.font = 'bold 20px Georgia, serif'; g.textAlign = 'center';
  g.fillText('HARBOUR', S / 2, S / 2 - 26); g.font = '14px Georgia, serif'; g.fillText('waltz no. 3', S / 2, S / 2 + 38);
  g.fillStyle = '#111'; g.beginPath(); g.arc(S / 2, S / 2, 6, 0, 7); g.fill();
  // a sheen wedge so the spin reads
  const gr = g.createConicGradient ? g.createConicGradient(0, S / 2, S / 2) : null;
  if (gr) {
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.08, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.16, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(0.58, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.66, 'rgba(255,255,255,0)');
    g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.arc(S / 2, S / 2, 80, 0, 7, true); g.fillStyle = gr; g.fill('evenodd'); g.restore();
  }
  return tex(c, { wrap: false });
}

function jars() {
  const W = 512, H = 64;
  const [c, g] = cv(W, H);
  const R = rng(66);
  const fills = ['#c2742e', '#7a2a2a', '#d9b45a', '#5a6a2e', '#e6d9b8', '#8a4a2a', '#b33a2a', '#3a2a1a'];
  fills.forEach((f, i) => {
    const x = i * 64;
    g.fillStyle = f; g.fillRect(x, 0, 64, H);
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,230'},${R() * 0.25})`; g.beginPath(); g.arc(x + R() * 64, R() * H, 1 + R() * 3, 0, 7); g.fill(); }
    g.fillStyle = '#efe4c8'; g.fillRect(x + 12, 24, 40, 18);
    g.strokeStyle = 'rgba(60,40,30,0.8)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x + 17, 31 + R() * 3); g.bezierCurveTo(x + 25, 28, x + 35, 36, x + 46, 31); g.stroke();
  });
  return tex(c, { wrap: false });
}

// ---------------------------------------------------------------- dog fur (golden with white blaze), swatch row at the bottom
function fur() {
  const W = 256, H = 256;
  const [c, g] = cv(W, H);
  const R = rng(77);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#9a5e2c'); gr.addColorStop(0.5, '#b97a3e'); gr.addColorStop(1, '#a86a34');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const x = R() * W, y = R() * H;
    g.strokeStyle = R() < 0.5 ? `rgba(70,35,12,${0.1 + R() * 0.15})` : `rgba(255,215,160,${0.08 + R() * 0.14})`;
    g.lineWidth = 0.8 + R();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y + 4 + R() * 6); g.stroke();
  }
  // swatches (v < 0.08): cream, dark nose, pink, darker ear brown
  const sw = [['#efe0c2', 0], ['#1a120d', 64], ['#c97a70', 128], ['#6b3a1a', 192]];
  for (const [col, x] of sw) { g.fillStyle = col; g.fillRect(x, H - 18, 64, 18); }
  const t = tex(c, { wrap: false });
  t.flipY = true;
  return t;
}

// ---------------------------------------------------------------- bark + glow + soft puff
function bark(aniso) {
  const W = 256, H = 256;
  const [c, g] = cv(W, H);
  const R = rng(88);
  g.fillStyle = '#3a2a1e'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = R() < 0.6 ? 'rgba(10,6,3,0.5)' : 'rgba(140,110,80,0.25)';
    g.lineWidth = 1 + R() * 3;
    const x = R() * W;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (R() - 0.5) * 20, H / 3, x + (R() - 0.5) * 20, (2 * H) / 3, x + (R() - 0.5) * 10, H); g.stroke();
  }
  return tex(c, { aniso });
}
function glow() {
  const S = 128;
  const [c, g] = cv(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function puff() {
  const S = 128;
  const [c, g] = cv(S, S);
  const R = rng(99);
  for (let i = 0; i < 14; i++) {
    const x = S / 2 + (R() - 0.5) * 50, y = S / 2 + (R() - 0.5) * 50, r = 18 + R() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flame() {
  const W = 64, H = 128;
  const [c, g] = cv(W, H);
  const gr = g.createRadialGradient(W / 2, H * 0.68, 1, W / 2, H * 0.62, H * 0.5);
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.18, 'rgba(255,230,160,1)');
  gr.addColorStop(0.45, 'rgba(255,150,50,0.75)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(W / 2, 2);
  g.bezierCurveTo(W * 0.62, H * 0.35, W * 0.95, H * 0.62, W / 2, H * 0.97);
  g.bezierCurveTo(W * 0.05, H * 0.62, W * 0.38, H * 0.35, W / 2, 2);
  g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// knitted throw
function knit(aniso) {
  const S = 256;
  const [c, g] = cv(S, S);
  g.fillStyle = '#c9b48a'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) {
    g.fillStyle = (Math.floor(y / 64) % 2) ? 'rgba(150,60,40,0.9)' : 'rgba(255,245,220,0.25)';
    g.beginPath(); g.ellipse(x + 2, y + 4, 2.2, 4, 0.5, 0, 7); g.ellipse(x + 6, y + 4, 2.2, 4, -0.5, 0, 7); g.fill();
  }
  return tex(c, { aniso, repeat: [2, 2] });
}
// clock / music box lid painting: a tiny compass rose
function compass() {
  const S = 256;
  const [c, g] = cv(S, S);
  g.fillStyle = '#efe4c6'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#2a2018'; g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, 110, 0, 7); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.arc(S / 2, S / 2, 98, 0, 7); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, l = i % 2 ? 60 : 96;
    g.fillStyle = i % 2 ? '#8a2a22' : '#2a2018';
    g.beginPath(); g.moveTo(S / 2, S / 2);
    g.lineTo(S / 2 + Math.cos(a - 0.2) * 22, S / 2 + Math.sin(a - 0.2) * 22);
    g.lineTo(S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l);
    g.lineTo(S / 2 + Math.cos(a + 0.2) * 22, S / 2 + Math.sin(a + 0.2) * 22); g.fill();
  }
  return tex(c, { wrap: false });
}

// glowing ember cracks (multiplied by a hot colour)
function ember() {
  const S = 256;
  const [c, g] = cv(S, S);
  const R = rng(123);
  g.fillStyle = '#2a0c04'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const x = R() * S, y = R() * S, r = 6 + R() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,200,120,0.9)'); gr.addColorStop(0.5, 'rgba(220,90,30,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = 'rgba(10,3,1,0.8)';
  for (let i = 0; i < 60; i++) { g.lineWidth = 1 + R() * 3; g.beginPath(); g.moveTo(R() * S, R() * S); g.lineTo(R() * S, R() * S); g.stroke(); }
  return tex(c, {});
}

export function makeCottageTextures(aniso = 4) {
  return {
    wall: stoneWall(aniso),
    hearth: hearthStone(aniso),
    floor: planks(aniso, { seed: 3, base: [120, 80, 50] }),
    ceil: planks(aniso, { seed: 5, base: [96, 64, 40], W: 512, cols: 6 }),
    wood: woodGrain(aniso, 41, [130, 82, 46]),
    woodDark: woodGrain(aniso, 42, [70, 42, 26]),
    pine: woodGrain(aniso, 43, [170, 120, 74], 256),
    quilt: quilt(aniso),
    braid: braidRug(aniso),
    runner: runner(aniso),
    pictures: pictures(),
    record: record(),
    jars: jars(),
    fur: fur(),
    bark: bark(aniso),
    glow: glow(),
    puff: puff(),
    flame: flame(),
    knit: knit(aniso),
    compass: compass(),
    ember: ember(),
  };
}
