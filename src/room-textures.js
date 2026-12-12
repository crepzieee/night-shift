// Procedural canvas textures for the keeper's watch room.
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
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  return t;
}

const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

function speckle(g, w, h, n, R, colorFn, sizeMin = 0.5, sizeMax = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colorFn();
    const s = sizeMin + R() * (sizeMax - sizeMin);
    g.fillRect(R() * w, R() * h, s, s);
  }
}

// ---------------------------------------------------------------- stone wall
function stone(aniso) {
  const W = 1024, H = 1024;
  const [c, g] = cv(W, H);
  const [bc, bg] = cv(512, 512);
  const R = rng(11);
  g.fillStyle = '#b3aa98'; g.fillRect(0, 0, W, H);
  bg.fillStyle = '#3a3a3a'; bg.fillRect(0, 0, 512, 512);
  const rows = 14, rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const n = 6 + Math.floor(R() * 3);
    const ws = []; let sum = 0;
    for (let i = 0; i < n; i++) { const v = 0.7 + R() * 0.6; ws.push(v); sum += v; }
    let x = R() * 200;
    for (let i = 0; i < n; i++) {
      const bw = (ws[i] / sum) * W;
      const y = r * rh;
      const tone = 200 + R() * 26;
      const warm = R() * 8;
      for (const ox of [0, -W]) {
        const bx = x + ox;
        g.fillStyle = rgb(tone + warm, tone + warm * 0.4, tone - 8 - warm * 0.5);
        g.beginPath();
        g.roundRect(bx + 2.5, y + 2.5, bw - 5, rh - 5, 7);
        g.fill();
        // whitewash brush strokes inside the block
        g.save(); g.beginPath(); g.rect(bx + 3, y + 3, bw - 6, rh - 6); g.clip();
        for (let k = 0; k < 10; k++) {
          const px = bx + R() * bw, py = y + R() * rh;
          g.strokeStyle = R() < 0.55 ? 'rgba(252,250,244,0.22)' : 'rgba(140,128,108,0.10)';
          g.lineWidth = 4 + R() * 10;
          g.beginPath(); g.moveTo(px - 30, py + (R() - 0.5) * 8); g.quadraticCurveTo(px, py + (R() - 0.5) * 12, px + 30 + R() * 40, py + (R() - 0.5) * 8); g.stroke();
        }
        g.restore();
        const s = 0.5;
        bg.fillStyle = rgb(190 + R() * 40, 190, 190);
        bg.beginPath(); bg.roundRect((bx + 3) * s, (y + 3) * s, (bw - 6) * s, (rh - 6) * s, 4); bg.fill();
      }
      x += bw;
      if (x > W) x -= W;
    }
  }
  for (let i = 0; i < 26; i++) {
    const px = R() * W, py = R() * H, pr = 80 + R() * 240;
    for (const ox of [0, -W, W]) {
      const grd = g.createRadialGradient(px + ox, py, 0, px + ox, py, pr);
      grd.addColorStop(0, R() < 0.5 ? 'rgba(120,105,80,0.14)' : 'rgba(255,252,240,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(px + ox - pr, py - pr, pr * 2, pr * 2);
    }
  }
  speckle(g, W, H, 9000, R, () => (R() < 0.5 ? 'rgba(90,80,65,0.18)' : 'rgba(255,255,250,0.25)'), 0.6, 2.2);
  speckle(bg, 512, 512, 5000, R, () => (R() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.2)'), 0.6, 1.6);
  // grime at the base, soot at the top, a few drips
  let grd = g.createLinearGradient(0, H, 0, H * 0.72);
  grd.addColorStop(0, 'rgba(70,55,38,0.55)'); grd.addColorStop(1, 'rgba(70,55,38,0)');
  g.fillStyle = grd; g.fillRect(0, H * 0.72, W, H * 0.28);
  grd = g.createLinearGradient(0, 0, 0, H * 0.18);
  grd.addColorStop(0, 'rgba(40,30,22,0.5)'); grd.addColorStop(1, 'rgba(40,30,22,0)');
  g.fillStyle = grd; g.fillRect(0, 0, W, H * 0.18);
  for (let i = 0; i < 40; i++) {
    const x0 = R() * W, y0 = R() * H * 0.7, len = 40 + R() * 220;
    const gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, 'rgba(110,95,70,0.13)'); gr.addColorStop(1, 'rgba(110,95,70,0)');
    g.fillStyle = gr; g.fillRect(x0, y0, 2 + R() * 5, len);
  }
  return { map: tex(c, { aniso }), bump: tex(bc, { aniso, srgb: false }) };
}

// ---------------------------------------------------------------- planks
function planks(aniso, { seed, base, dark = 1, W = 1024, cols = 16 }) {
  const H = W;
  const [c, g] = cv(W, H);
  const [bc, bg] = cv(W / 2, H / 2);
  const R = rng(seed);
  g.fillStyle = '#140d08'; g.fillRect(0, 0, W, H);
  bg.fillStyle = '#000'; bg.fillRect(0, 0, W / 2, H / 2);
  const pw = W / cols;
  for (let i = 0; i < cols; i++) {
    let y = -R() * H;
    while (y < H) {
      const len = 260 + R() * 600;
      const k = (0.75 + R() * 0.45) * dark;
      const [br, bgc, bb] = base;
      for (const oy of [0, H]) {
        const x0 = i * pw + 1.5, y0 = y + oy + 1.5, w = pw - 3, h = len - 3;
        if (y0 > H || y0 + h < 0) continue;
        g.fillStyle = rgb(br * k, bgc * k, bb * k);
        g.fillRect(x0, y0, w, h);
        // grain
        g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
        for (let j = 0; j < 22; j++) {
          const gx = x0 + R() * w;
          const amp = 1 + R() * 3, fr = 0.004 + R() * 0.01, ph = R() * 6;
          g.strokeStyle = R() < 0.6 ? rgb(br * k * 0.62, bgc * k * 0.6, bb * k * 0.58, 0.35 + R() * 0.3) : rgb(br * k * 1.25, bgc * k * 1.2, bb * k * 1.15, 0.25);
          g.lineWidth = 0.6 + R() * 1.6;
          g.beginPath();
          for (let s = 0; s <= h; s += 12) {
            const xx = gx + Math.sin((y0 + s) * fr + ph) * amp;
            s ? g.lineTo(xx, y0 + s) : g.moveTo(xx, y0 + s);
          }
          g.stroke();
        }
        if (R() < 0.35) {
          const kx = x0 + w * (0.25 + R() * 0.5), ky = y0 + R() * h;
          g.fillStyle = rgb(br * k * 0.45, bgc * k * 0.4, bb * k * 0.35, 0.8);
          g.beginPath(); g.ellipse(kx, ky, 3 + R() * 4, 6 + R() * 8, 0, 0, Math.PI * 2); g.fill();
        }
        // wear: lighter mid
        const wg = g.createLinearGradient(x0, 0, x0 + w, 0);
        wg.addColorStop(0, 'rgba(0,0,0,0.22)'); wg.addColorStop(0.5, 'rgba(255,230,200,0.05)'); wg.addColorStop(1, 'rgba(0,0,0,0.22)');
        g.fillStyle = wg; g.fillRect(x0, y0, w, h);
        // nails
        g.fillStyle = 'rgba(20,16,14,0.8)';
        g.fillRect(x0 + 6, y0 + 10, 3, 3); g.fillRect(x0 + w - 9, y0 + 10, 3, 3);
        g.restore();
        bg.fillStyle = rgb(200 + R() * 40, 0, 0);
        bg.fillStyle = `rgb(${(200 + R() * 40) | 0},${(200 + R() * 40) | 0},${(200 + R() * 40) | 0})`;
        bg.fillRect(x0 / 2, y0 / 2, w / 2, h / 2);
      }
      y += len;
    }
  }
  speckle(g, W, H, 6000, R, () => 'rgba(0,0,0,0.15)', 0.5, 1.8);
  return { map: tex(c, { aniso }), bump: tex(bc, { aniso, srgb: false }) };
}

// ---------------------------------------------------------------- generic wood
function woodGrain(aniso, seed, base, size = 512) {
  const [c, g] = cv(size, size);
  const R = rng(seed);
  const [r, gg, b] = base;
  g.fillStyle = rgb(r, gg, b); g.fillRect(0, 0, size, size);
  for (let j = 0; j < 90; j++) {
    const y = R() * size, amp = 2 + R() * 6, fr = 0.006 + R() * 0.02, ph = R() * 6;
    const d = R() < 0.65;
    g.strokeStyle = d ? rgb(r * 0.6, gg * 0.58, b * 0.55, 0.25 + R() * 0.35) : rgb(r * 1.3, gg * 1.25, b * 1.2, 0.18);
    g.lineWidth = 0.6 + R() * 2.4;
    g.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const yy = y + Math.sin(x * fr + ph) * amp + Math.sin(x * 0.002 + j) * 6;
      x ? g.lineTo(x, yy) : g.moveTo(x, yy);
    }
    g.stroke();
  }
  speckle(g, size, size, 2500, R, () => 'rgba(0,0,0,0.12)', 0.5, 1.5);
  return tex(c, { aniso });
}

// ---------------------------------------------------------------- handwriting
export function scribbleLine(g, x, y, width, R, size, color = '#1f2440') {
  g.strokeStyle = color; g.lineWidth = size * 0.16; g.lineCap = 'round'; g.lineJoin = 'round';
  let cx = x;
  while (cx < x + width) {
    const letters = 2 + Math.floor(R() * 7);
    g.beginPath();
    g.moveTo(cx, y);
    for (let l = 0; l < letters && cx < x + width; l++) {
      const lw = size * (0.38 + R() * 0.35);
      const tall = R() < 0.22 ? 1.9 : R() < 0.12 ? -1.2 : 1;
      const hgt = size * 0.5 * tall;
      g.bezierCurveTo(cx + lw * 0.1, y - hgt, cx + lw * 0.75, y - hgt * 1.05, cx + lw * 0.55, y - hgt * 0.2);
      g.bezierCurveTo(cx + lw * 0.45, y + size * 0.05, cx + lw * 0.8, y + size * 0.08, cx + lw, y);
      cx += lw;
    }
    g.stroke();
    if (R() < 0.15) { g.beginPath(); g.arc(cx - size * 0.6, y - size * 0.8, size * 0.05, 0, 7); g.fillStyle = color; g.fill(); }
    cx += size * (0.45 + R() * 0.4);
  }
}

function page(aniso, seed, fill, side = 1) {
  const W = 512, H = 704;
  const [c, g] = cv(W, H);
  const R = rng(seed);
  g.fillStyle = '#e6d6b2'; g.fillRect(0, 0, W, H);
  speckle(g, W, H, 3000, R, () => 'rgba(150,120,70,0.1)', 0.5, 2);
  for (let i = 0; i < 6; i++) {
    const x = R() * W, y = R() * H, r = 20 + R() * 70;
    const gr = g.createRadialGradient(x, y, r * 0.7, x, y, r);
    gr.addColorStop(0, 'rgba(160,120,60,0.0)'); gr.addColorStop(0.85, 'rgba(160,120,60,0.09)'); gr.addColorStop(1, 'rgba(160,120,60,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
  vg.addColorStop(0, 'rgba(120,90,40,0)'); vg.addColorStop(1, 'rgba(110,80,35,0.45)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(70,100,150,0.35)'; g.lineWidth = 1.6;
  for (let y = 96; y < H - 30; y += 30) { g.beginPath(); g.moveTo(24, y); g.lineTo(W - 24, y); g.stroke(); }
  g.strokeStyle = 'rgba(170,60,50,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(70, 20); g.lineTo(70, H - 20); g.stroke();
  const lines = Math.floor(((H - 140) / 30) * fill);
  const ink = '#121733';
  g.fillStyle = ink;
  g.font = 'italic bold 24px Georgia, serif';
  scribbleLine(g, 90, 70, 200, R, 26, ink);
  for (let i = 0; i < lines; i++) {
    const y = 96 + 30 * i - 5;
    if (R() < 0.3) { g.fillText(`${String(18 + (i % 6)).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`, 6, y + 2); }
    const w = i === lines - 1 ? 120 + R() * 150 : W - 120 - R() * 60;
    scribbleLine(g, 82, y, w, R, 20, ink);
  }
  // gutter shadow toward the spine, so the spread reads as a book from across the room
  const gx = side < 0 ? W : 0;
  const gg = g.createLinearGradient(gx, 0, side < 0 ? W - 110 : 110, 0);
  gg.addColorStop(0, 'rgba(60,38,18,0.6)'); gg.addColorStop(1, 'rgba(60,38,18,0)');
  g.fillStyle = gg; g.fillRect(side < 0 ? W - 110 : 0, 0, 110, H);
  return tex(c, { aniso, wrap: false });
}

// ---------------------------------------------------------------- nautical chart
function chart(aniso) {
  const W = 768, H = 560;
  const [c, g] = cv(W, H);
  const R = rng(77);
  g.fillStyle = '#e6d8b4'; g.fillRect(0, 0, W, H);
  speckle(g, W, H, 5000, R, () => 'rgba(120,90,50,0.08)', 0.5, 2.5);
  // sea tint
  g.fillStyle = 'rgba(120,160,160,0.18)'; g.fillRect(0, 0, W, H);
  // coastline
  g.beginPath();
  g.moveTo(0, 0);
  let pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = 120 + Math.sin(t * 9) * 40 + (R() - 0.5) * 30 + t * 200;
    const y = t * H;
    pts.push([x, y]);
  }
  g.lineTo(pts[0][0], 0);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.lineTo(0, H); g.closePath();
  g.fillStyle = '#d9c590'; g.fill();
  g.strokeStyle = '#6b4a2a'; g.lineWidth = 2.2; g.stroke();
  // depth contours following the coast
  for (let k = 1; k <= 4; k++) {
    g.beginPath();
    pts.forEach(([x, y], i) => { const xx = x + k * 26 + Math.sin(y * 0.03 + k) * 6; i ? g.lineTo(xx, y) : g.moveTo(xx, y); });
    g.strokeStyle = `rgba(70,110,120,${0.4 - k * 0.07})`; g.lineWidth = 1; g.setLineDash([4, 4]); g.stroke();
  }
  g.setLineDash([]);
  // island
  g.beginPath(); g.ellipse(560, 150, 40, 22, 0.4, 0, Math.PI * 2); g.fillStyle = '#d9c590'; g.fill(); g.strokeStyle = '#6b4a2a'; g.stroke();
  // rhumb lines + compass rose
  const cx = 540, cy = 370;
  g.strokeStyle = 'rgba(110,70,50,0.22)'; g.lineWidth = 0.8;
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 900, cy + Math.sin(a) * 900); g.stroke(); }
  g.beginPath(); g.arc(cx, cy, 78, 0, 7); g.strokeStyle = '#6b4a2a'; g.lineWidth = 1.5; g.stroke();
  g.beginPath(); g.arc(cx, cy, 70, 0, 7); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, L = i % 2 ? 46 : 76;
    g.beginPath(); g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a - 0.18) * 14, cy + Math.sin(a - 0.18) * 14);
    g.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
    g.lineTo(cx + Math.cos(a + 0.18) * 14, cy + Math.sin(a + 0.18) * 14);
    g.closePath();
    g.fillStyle = i === 0 ? '#a8402f' : i % 2 ? '#8a6a48' : '#3d2a1c'; g.fill();
  }
  // soundings
  g.fillStyle = 'rgba(50,50,60,0.7)'; g.font = 'italic 13px Georgia, serif';
  for (let i = 0; i < 40; i++) { const x = 300 + R() * 440, y = 20 + R() * 520; if (Math.hypot(x - cx, y - cy) < 90) continue; g.fillText(String(3 + Math.floor(R() * 40)), x, y); }
  // light symbol
  g.fillStyle = '#a8402f'; g.beginPath(); g.arc(250, 230, 6, 0, 7); g.fill();
  g.strokeStyle = 'rgba(168,64,47,0.6)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(250, 230); g.arc(250, 230, 60, -0.5, 0.5); g.closePath(); g.stroke();
  // title cartouche
  g.fillStyle = 'rgba(230,216,180,0.9)'; g.fillRect(420, 30, 300, 80);
  g.strokeStyle = '#3d2a1c'; g.lineWidth = 1.5; g.strokeRect(426, 36, 288, 68);
  g.fillStyle = '#3d2a1c'; g.font = 'italic 26px Georgia, serif'; g.textAlign = 'center';
  g.fillText('Approaches to', 570, 66); g.font = '24px Georgia, serif'; g.fillText('GULL POINT', 570, 94);
  g.textAlign = 'left';
  // age
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
  vg.addColorStop(0, 'rgba(110,70,30,0)'); vg.addColorStop(1, 'rgba(110,70,30,0.45)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return tex(c, { aniso, wrap: false });
}

// ---------------------------------------------------------------- radio
function grille(aniso) {
  const S = 256;
  const [c, g] = cv(S, S);
  g.fillStyle = '#6e5233'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 2) {
    g.fillStyle = i % 4 ? 'rgba(255,220,160,0.12)' : 'rgba(0,0,0,0.18)';
    g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1);
  }
  const gr = g.createRadialGradient(S / 2, S * 0.6, 10, S / 2, S * 0.6, S * 0.7);
  gr.addColorStop(0, 'rgba(255,200,120,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // fretwork bars
  for (let i = 1; i < 6; i++) {
    const x = (i / 6) * S;
    g.fillStyle = '#2a170c'; g.fillRect(x - 5, 0, 10, S);
    g.fillStyle = 'rgba(200,140,80,0.35)'; g.fillRect(x - 5, 0, 2, S);
  }
  g.fillStyle = '#2a170c'; g.fillRect(0, S * 0.55, S, 8);
  return tex(c, { aniso, wrap: false });
}

function dial(aniso) {
  const W = 512, H = 128;
  const [c, g] = cv(W, H);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#e9a24a'); gr.addColorStop(0.5, '#ffd08a'); gr.addColorStop(1, '#d98a35');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2a1608'; g.fillStyle = '#2a1608';
  for (let i = 0; i <= 60; i++) {
    const x = 30 + (i / 60) * (W - 60);
    g.lineWidth = i % 5 ? 1.5 : 3;
    g.beginPath(); g.moveTo(x, 18); g.lineTo(x, i % 5 ? 36 : 48); g.stroke();
  }
  g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center';
  [55, 60, 70, 80, 100, 120, 140, 160].forEach((v, i) => g.fillText(String(v), 30 + (i / 7) * (W - 60), 86));
  g.font = 'italic 16px Georgia, serif'; g.fillText('KILOCYCLES', W / 2, 114);
  g.fillStyle = '#b3261a'; g.fillRect(W * 0.62, 6, 4, H - 12);
  return tex(c, { aniso, wrap: false });
}

// ---------------------------------------------------------------- misc
function rug(aniso) {
  const S = 512;
  const [c, g] = cv(S, S);
  const R = rng(5);
  const pal = ['#6e2a1f', '#26324a', '#9c7840', '#cbbd9e', '#3f2b20', '#7a3a24', '#2f4a4a'];
  g.clearRect(0, 0, S, S);
  let r = S / 2;
  let i = 0;
  while (r > 6) {
    const bw = 10 + R() * 8;
    const col = pal[(i * 3 + Math.floor(R() * 2)) % pal.length];
    g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fillStyle = col; g.fill();
    // braid
    const n = Math.floor((2 * Math.PI * r) / 7);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = r - bw / 2;
      g.save(); g.translate(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr); g.rotate(a + (k % 2 ? 0.6 : -0.6));
      g.fillStyle = k % 2 ? 'rgba(255,240,210,0.12)' : 'rgba(0,0,0,0.2)';
      g.fillRect(-3, -bw / 2.4, 6, bw / 1.2);
      g.restore();
    }
    r -= bw; i++;
  }
  speckle(g, S, S, 4000, R, () => 'rgba(0,0,0,0.15)', 0.5, 1.5);
  return tex(c, { aniso, wrap: false });
}

function crate(aniso) {
  const S = 512;
  const [c, g] = cv(S, S);
  const R = rng(9);
  for (let i = 0; i < 5; i++) {
    const y = (i / 5) * S;
    const k = 0.8 + R() * 0.3;
    g.fillStyle = rgb(120 * k, 90 * k, 58 * k); g.fillRect(0, y, S, S / 5);
    for (let j = 0; j < 14; j++) {
      g.strokeStyle = rgb(70 * k, 50 * k, 30 * k, 0.4); g.lineWidth = 1 + R() * 1.5;
      const yy = y + R() * (S / 5);
      g.beginPath(); g.moveTo(0, yy); for (let x = 0; x <= S; x += 16) g.lineTo(x, yy + Math.sin(x * 0.02 + j) * 2); g.stroke();
    }
    g.fillStyle = '#1b120b'; g.fillRect(0, y, S, 3);
  }
  g.fillStyle = 'rgba(30,20,14,0.75)';
  g.font = 'bold 44px "Arial Narrow", Impact, sans-serif'; g.textAlign = 'center';
  g.fillText('LIGHT SERVICE', S / 2, S * 0.46);
  g.font = 'bold 36px "Arial Narrow", Impact, sans-serif'; g.fillText('No. 3  FRAGILE', S / 2, S * 0.62);
  g.strokeStyle = '#2a1c12'; g.lineWidth = 16; g.strokeRect(8, 8, S - 16, S - 16);
  speckle(g, S, S, 3000, R, () => 'rgba(0,0,0,0.18)', 0.5, 2);
  return tex(c, { aniso, wrap: false });
}

function leather(aniso) {
  const S = 256;
  const [c, g] = cv(S, S);
  const R = rng(3);
  g.fillStyle = '#4a2617'; g.fillRect(0, 0, S, S);
  speckle(g, S, S, 6000, R, () => (R() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(160,100,60,0.18)'), 0.5, 2);
  for (let i = 0; i < 30; i++) {
    g.strokeStyle = 'rgba(190,130,80,0.15)'; g.lineWidth = 0.8;
    g.beginPath(); const x = R() * S, y = R() * S; g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 40, y + (R() - 0.5) * 40); g.stroke();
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

function flame() {
  const W = 64, H = 128;
  const [c, g] = cv(W, H);
  const gr = g.createRadialGradient(W / 2, H * 0.68, 1, W / 2, H * 0.62, H * 0.5);
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.18, 'rgba(255,230,160,1)');
  gr.addColorStop(0.45, 'rgba(255,150,50,0.75)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(W / 2, 2);
  g.bezierCurveTo(W * 0.62, H * 0.35, W * 0.95, H * 0.62, W / 2, H * 0.97);
  g.bezierCurveTo(W * 0.05, H * 0.62, W * 0.38, H * 0.35, W / 2, 2);
  g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function lensRings() {
  const S = 256;
  const [c, g] = cv(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#ffe2b0'); gr.addColorStop(1, '#c88a40');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let r = 14; r < S / 2; r += 13) {
    g.strokeStyle = 'rgba(120,70,20,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function makeTextures(aniso = 4) {
  return {
    stone: stone(aniso),
    floor: planks(aniso, { seed: 21, base: [128, 92, 64] }),
    ceiling: planks(aniso, { seed: 31, base: [80, 52, 34], dark: 0.85, W: 512, cols: 8 }),
    wood: woodGrain(aniso, 41, [112, 70, 40]),
    woodDark: woodGrain(aniso, 42, [62, 38, 24]),
    walnut: woodGrain(aniso, 43, [92, 52, 28], 256),
    pageL: page(aniso, 51, 1, -1),
    pageR: page(aniso, 52, 0.55, 1),
    chart: chart(aniso),
    grille: grille(aniso),
    dial: dial(aniso),
    rug: rug(aniso),
    crate: crate(aniso),
    leather: leather(aniso),
    glow: glow(),
    flame: flame(),
    lens: lensRings(),
  };
}
