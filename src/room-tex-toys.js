// Canvas textures for the room's toys and set dressing (cat fur, photos, clock, barometer, cobweb, salt glass, rope).
import * as THREE from 'three';
import { rng } from './room-textures.js';

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, { srgb = true, wrap = false, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

// ---------------------------------------------------------------- ginger tabby fur (sphere UVs: u around, v pole to pole)
function tabby() {
  // layout: u = angle around the spine (0/1 = back, 0.5 = belly), v = along the spine. v < 0.1 holds flat swatches.
  const W = 256, H = 256;
  const [c, g] = cv(W, H);
  const R = rng(7);
  const grd = g.createLinearGradient(0, 0, W, 0);
  grd.addColorStop(0, '#b0682f'); grd.addColorStop(0.28, '#cf8d52'); grd.addColorStop(0.4, '#e6c39a'); grd.addColorStop(0.5, '#f4e6d0');
  grd.addColorStop(0.6, '#e6c39a'); grd.addColorStop(0.72, '#cf8d52'); grd.addColorStop(1, '#b0682f');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // stripes: rings around the body (constant v), strongest along the back, fading toward the belly
  for (let i = 0; i < 11; i++) {
    const y0 = (i / 11) * H * 0.86 + R() * 8;
    const w = 3 + R() * 6;
    for (let x = 0; x < W; x += 2) {
      const back = Math.abs(x / W - 0.5) * 2; // 1 = spine, 0 = belly
      const a = Math.max(0, back - 0.25) / 0.75;
      if (a <= 0) continue;
      const y = y0 + Math.sin(x * 0.07 + i * 1.7) * 5 + Math.sin(x * 0.19 + i) * 2 + (back - 1) * -8;
      if (Math.sin(x * 0.11 + i * 3.1) > 0.75) continue;
      g.fillStyle = `rgba(92,40,14,${0.6 * a})`;
      g.fillRect(x, y, 2, w * (0.5 + 0.5 * a));
    }
  }
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(90,35,10,0.16)' : 'rgba(255,225,180,0.16)';
    g.fillRect(R() * W, R() * H * 0.88, 2 + R() * 2, 1);
  }
  // flat swatches along the bottom edge (single-material cat: muzzle, nose, eyes)
  g.fillStyle = '#b0682f'; g.fillRect(0, H * 0.88, W, H * 0.12);
  const sw = (x, col) => { g.fillStyle = col; g.fillRect(x, H - 20, 20, 20); };
  sw(0, '#d98f8a'); sw(118, '#f6ead8'); sw(218, '#d6a628'); sw(236, '#1a0f08');
  return tex(c, { wrap: true });
}

// ---------------------------------------------------------------- three faded photographs in one atlas (512x256: 3 cells)
function photos() {
  const W = 512, H = 256;
  const [c, g] = cv(W, H);
  const R = rng(17);
  const cell = (i, draw) => {
    const x = 6 + i * 168, y = 8, w = 160, h = 240;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const bg = g.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, '#cdb894'); bg.addColorStop(1, '#8c7556');
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    draw(x, y, w, h);
    const vg = g.createRadialGradient(x + w / 2, y + h / 2, h * 0.2, x + w / 2, y + h / 2, h * 0.7);
    vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, 'rgba(50,30,14,0.75)');
    g.fillStyle = vg; g.fillRect(x, y, w, h);
    for (let k = 0; k < 500; k++) { g.fillStyle = R() < 0.5 ? 'rgba(40,25,10,0.18)' : 'rgba(255,240,210,0.16)'; g.fillRect(x + R() * w, y + R() * h, 1.2, 1.2); }
    g.restore();
    g.strokeStyle = '#efe4cc'; g.lineWidth = 7; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
  };
  g.fillStyle = '#efe4cc'; g.fillRect(0, 0, W, H);
  // 1: a lighthouse on rocks
  cell(0, (x, y, w, h) => {
    g.fillStyle = '#6d5a42'; g.fillRect(x, y + h * 0.66, w, h);
    g.fillStyle = '#3e3022';
    g.beginPath(); g.moveTo(x, y + h * 0.78); g.quadraticCurveTo(x + w * 0.4, y + h * 0.6, x + w, y + h * 0.75); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
    g.fillStyle = '#e8dcc2';
    g.beginPath(); g.moveTo(x + w * 0.42, y + h * 0.66); g.lineTo(x + w * 0.46, y + h * 0.28); g.lineTo(x + w * 0.56, y + h * 0.28); g.lineTo(x + w * 0.6, y + h * 0.66); g.fill();
    g.fillStyle = '#3e3022'; g.fillRect(x + w * 0.44, y + h * 0.22, w * 0.14, h * 0.07);
    g.beginPath(); g.moveTo(x + w * 0.43, y + h * 0.22); g.lineTo(x + w * 0.51, y + h * 0.16); g.lineTo(x + w * 0.59, y + h * 0.22); g.fill();
    g.fillStyle = 'rgba(62,48,34,0.6)'; g.fillRect(x + w * 0.42, y + h * 0.45, w * 0.18, 5);
  });
  // 2: a keeper with a beard and a cap
  cell(1, (x, y, w, h) => {
    const cx = x + w / 2;
    g.fillStyle = '#2f241a';
    g.beginPath(); g.ellipse(cx, y + h * 0.95, w * 0.45, h * 0.32, 0, 0, 7); g.fill();
    g.fillStyle = '#b49a76';
    g.beginPath(); g.ellipse(cx, y + h * 0.42, w * 0.17, h * 0.13, 0, 0, 7); g.fill();
    g.fillStyle = '#5a4630';
    g.beginPath(); g.ellipse(cx, y + h * 0.52, w * 0.16, h * 0.1, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#231a12';
    g.fillRect(cx - w * 0.2, y + h * 0.27, w * 0.4, h * 0.07);
    g.fillRect(cx - w * 0.24, y + h * 0.33, w * 0.48, h * 0.02);
    g.fillStyle = '#2a2016'; g.fillRect(cx - w * 0.09, y + h * 0.41, w * 0.05, 3); g.fillRect(cx + w * 0.04, y + h * 0.41, w * 0.05, 3);
  });
  // 3: a two-masted boat under sail
  cell(2, (x, y, w, h) => {
    g.fillStyle = '#7a6850'; g.fillRect(x, y + h * 0.62, w, h);
    g.fillStyle = '#2f241a';
    g.beginPath(); g.moveTo(x + w * 0.15, y + h * 0.62); g.lineTo(x + w * 0.85, y + h * 0.62); g.lineTo(x + w * 0.75, y + h * 0.7); g.lineTo(x + w * 0.25, y + h * 0.7); g.fill();
    g.fillStyle = '#ece0c6';
    g.beginPath(); g.moveTo(x + w * 0.38, y + h * 0.18); g.lineTo(x + w * 0.38, y + h * 0.58); g.lineTo(x + w * 0.16, y + h * 0.58); g.fill();
    g.beginPath(); g.moveTo(x + w * 0.62, y + h * 0.26); g.lineTo(x + w * 0.62, y + h * 0.58); g.lineTo(x + w * 0.42, y + h * 0.58); g.fill();
    g.beginPath(); g.moveTo(x + w * 0.64, y + h * 0.3); g.lineTo(x + w * 0.85, y + h * 0.58); g.lineTo(x + w * 0.64, y + h * 0.58); g.fill();
    g.fillStyle = 'rgba(40,30,20,0.4)';
    for (let k = 0; k < 8; k++) g.fillRect(x + R() * w, y + h * (0.66 + R() * 0.3), 10 + R() * 20, 1.5);
  });
  return tex(c);
}

// ---------------------------------------------------------------- dynamic clock face
function clockFace() {
  const S = 256;
  const [c, g] = cv(S, S);
  const t = tex(c);
  let lastKey = '';
  const draw = (h, m, s, jig = 0) => {
    const key = `${h}:${m}:${s}:${jig.toFixed(3)}`;
    if (key === lastKey) return;
    lastKey = key;
    const C = S / 2;
    const bg = g.createRadialGradient(C, C * 0.85, 10, C, C, C);
    bg.addColorStop(0, '#f4ead2'); bg.addColorStop(1, '#cbb991');
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#2a2218'; g.lineWidth = 3;
    g.beginPath(); g.arc(C, C, C * 0.9, 0, 7); g.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
      const r0 = C * (big ? 0.74 : 0.8), r1 = C * 0.86;
      g.lineWidth = big ? 4 : 1.5;
      g.beginPath(); g.moveTo(C + Math.sin(a) * r0, C - Math.cos(a) * r0); g.lineTo(C + Math.sin(a) * r1, C - Math.cos(a) * r1); g.stroke();
    }
    g.fillStyle = '#231c14'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillText(String(i), C + Math.sin(a) * C * 0.6, C - Math.cos(a) * C * 0.6 + 1);
    }
    g.font = 'italic 13px Georgia, serif'; g.fillStyle = '#5a4a36';
    g.fillText('Night shift', C, C + C * 0.34);
    const hand = (a, len, w, col, tail = 0.12) => {
      g.save(); g.translate(C, C); g.rotate(a);
      g.fillStyle = col; g.beginPath();
      g.moveTo(-w / 2, C * tail); g.lineTo(-w * 0.3, -C * len); g.lineTo(0, -C * (len + 0.04)); g.lineTo(w * 0.3, -C * len); g.lineTo(w / 2, C * tail);
      g.fill(); g.restore();
    };
    const sa = (s / 60) * Math.PI * 2 + jig;
    hand(((h % 12) + m / 60) / 12 * Math.PI * 2, 0.44, 13, '#17120c');
    hand((m + s / 60) / 60 * Math.PI * 2, 0.68, 9, '#17120c');
    hand(sa, 0.74, 3, '#a3281c', 0.2);
    g.fillStyle = '#7a5c2a'; g.beginPath(); g.arc(C, C, 6, 0, 7); g.fill();
    t.needsUpdate = true;
  };
  return { map: t, draw };
}

// ---------------------------------------------------------------- dynamic barometer face (needle angle in radians, 0 = up)
function baroFace() {
  const S = 256;
  const [c, g] = cv(S, S);
  const t = tex(c);
  const C = S / 2;
  const [bc, bgx] = cv(S, S);
  // static backdrop
  const bg = bgx.createRadialGradient(C, C * 0.8, 10, C, C, C);
  bg.addColorStop(0, '#f2e8d0'); bg.addColorStop(1, '#c4b089');
  bgx.fillStyle = bg; bgx.fillRect(0, 0, S, S);
  const words = ['Stormy', 'Rain', 'Change', 'Fair', 'Very dry'];
  const A0 = -2.3, A1 = 2.3;
  bgx.strokeStyle = '#2a2218';
  for (let i = 0; i <= 40; i++) {
    const a = A0 + (i / 40) * (A1 - A0), big = i % 5 === 0;
    bgx.lineWidth = big ? 3 : 1.3;
    const r0 = C * (big ? 0.7 : 0.76), r1 = C * 0.84;
    bgx.beginPath(); bgx.moveTo(C + Math.sin(a) * r0, C - Math.cos(a) * r0); bgx.lineTo(C + Math.sin(a) * r1, C - Math.cos(a) * r1); bgx.stroke();
  }
  bgx.lineWidth = 2; bgx.beginPath(); bgx.arc(C, C, C * 0.86, -Math.PI / 2 + A0, -Math.PI / 2 + A1); bgx.stroke();
  bgx.fillStyle = '#2a2016'; bgx.font = 'italic bold 19px Georgia, serif'; bgx.textAlign = 'center'; bgx.textBaseline = 'middle';
  words.forEach((w, i) => {
    const a = A0 + (i / 4) * (A1 - A0);
    bgx.save(); bgx.translate(C + Math.sin(a) * C * 0.54, C - Math.cos(a) * C * 0.54); bgx.rotate(a); bgx.fillText(w, 0, 0); bgx.restore();
  });
  bgx.fillStyle = '#8a2a1c'; bgx.fillRect(C - 30, C * 1.38, 60, 2);
  bgx.font = '11px Georgia, serif'; bgx.fillStyle = '#4a3c2a'; bgx.fillText('Aneroid', C, C * 1.5);
  let last = NaN;
  const draw = (a, setA) => {
    if (Math.abs(a - last) < 0.001) return;
    last = a;
    g.drawImage(bc, 0, 0);
    // brass set-hand
    g.save(); g.translate(C, C); g.rotate(setA);
    g.fillStyle = '#9a7434'; g.fillRect(-2, -C * 0.8, 4, C * 0.55); g.restore();
    g.save(); g.translate(C, C); g.rotate(a);
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(-3, C * 0.25); g.lineTo(-1.5, -C * 0.78); g.lineTo(0, -C * 0.84); g.lineTo(1.5, -C * 0.78); g.lineTo(3, C * 0.25); g.fill();
    g.restore();
    g.fillStyle = '#6a4c1e'; g.beginPath(); g.arc(C, C, 7, 0, 7); g.fill();
    t.needsUpdate = true;
  };
  return { map: t, draw };
}

// ---------------------------------------------------------------- cobweb (alpha)
function cobweb() {
  const S = 256;
  const [c, g] = cv(S, S);
  const R = rng(5);
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
  const spokes = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 0.5 + (R() - 0.5) * 0.08;
    const len = S * (0.85 + R() * 0.25);
    spokes.push([a, len]);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * len, Math.sin(a) * len); g.stroke();
  }
  for (let r = 14; r < S * 0.95; r += 9 + R() * 8) {
    g.strokeStyle = `rgba(255,255,255,${0.35 + R() * 0.35})`;
    g.beginPath();
    spokes.forEach(([a, len], i) => {
      const rr = Math.min(r, len);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y);
      else { const pa = spokes[i - 1][0], mid = (a + pa) / 2, sag = rr * 0.9; g.quadraticCurveTo(Math.cos(mid) * sag, Math.sin(mid) * sag, x, y); }
    });
    g.stroke();
  }
  // a broken trailing strand
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.beginPath(); g.moveTo(S * 0.6, S * 0.3); g.quadraticCurveTo(S * 0.75, S * 0.6, S * 0.7, S * 0.98); g.stroke();
  return tex(c);
}

// ---------------------------------------------------------------- salt streaks + droplets on the glass (additive)
function saltGlass() {
  const W = 256, H = 512;
  const [c, g] = cv(W, H);
  const R = rng(23);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  // salt haze, heavier at the bottom and corners
  let gr = g.createLinearGradient(0, H, 0, H * 0.55);
  gr.addColorStop(0, 'rgba(200,210,220,0.55)'); gr.addColorStop(1, 'rgba(200,210,220,0)');
  g.fillStyle = gr; g.fillRect(0, H * 0.55, W, H * 0.45);
  for (const cx of [0, W]) {
    gr = g.createRadialGradient(cx, H, 0, cx, H, W * 0.7);
    gr.addColorStop(0, 'rgba(210,215,220,0.35)'); gr.addColorStop(1, 'rgba(210,215,220,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // dried run streaks
  for (let i = 0; i < 46; i++) {
    const x = R() * W, y0 = R() * H * 0.7, len = 40 + R() * 200;
    gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, 'rgba(210,220,230,0)'); gr.addColorStop(0.5, `rgba(210,220,230,${0.12 + R() * 0.2})`); gr.addColorStop(1, 'rgba(210,220,230,0)');
    g.strokeStyle = gr; g.lineWidth = 0.8 + R() * 1.6;
    g.beginPath(); g.moveTo(x, y0);
    let xx = x;
    for (let y = y0; y < y0 + len; y += 8) { xx += (R() - 0.5) * 1.6; g.lineTo(xx, y); }
    g.stroke();
  }
  // droplets with a bright cap
  for (let i = 0; i < 160; i++) {
    const x = R() * W, y = R() * H, r = 0.8 + R() * R() * 3.2;
    g.fillStyle = `rgba(190,205,225,${0.25 + R() * 0.2})`;
    g.beginPath(); g.ellipse(x, y, r, r * 1.2, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(x - r * 0.35, y - r * 0.6, Math.max(1, r * 0.5), Math.max(1, r * 0.4));
  }
  return tex(c, { srgb: true });
}

// ---------------------------------------------------------------- rope twist (u along the rope)
function rope() {
  const W = 128, H = 32;
  const [c, g] = cv(W, H);
  g.fillStyle = '#b39a68'; g.fillRect(0, 0, W, H);
  for (let i = -4; i < 20; i++) {
    const x = i * 10;
    const gr = g.createLinearGradient(x, 0, x + 10, 0);
    gr.addColorStop(0, 'rgba(50,36,18,0.55)'); gr.addColorStop(0.5, 'rgba(230,205,150,0.25)'); gr.addColorStop(1, 'rgba(50,36,18,0.55)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 10, 0); g.lineTo(x + 22, H); g.lineTo(x + 12, H); g.fill();
  }
  const R = rng(3);
  for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(40,28,12,0.25)'; g.fillRect(R() * W, R() * H, 2, 1); }
  return tex(c, { wrap: true });
}

// ---------------------------------------------------------------- stairwell glow (v: 0 bottom .. 1 top)
function shaft() {
  const [c, g] = cv(4, 128);
  const gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, '#000000'); gr.addColorStop(0.35, '#1a120a'); gr.addColorStop(0.8, '#a87a40'); gr.addColorStop(1, '#ffe0a8');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  return tex(c);
}

// ---------------------------------------------------------------- fishing net (alpha-tested diamonds)
function net() {
  const S = 256;
  const [c, g] = cv(S, S);
  g.clearRect(0, 0, S, S);
  g.strokeStyle = 'rgba(200,180,140,1)'; g.lineWidth = 3.2;
  const n = 8, d = S / n;
  for (let i = -n; i <= 2 * n; i++) {
    g.beginPath(); g.moveTo(i * d, 0); g.lineTo(i * d + S, S); g.stroke();
    g.beginPath(); g.moveTo(i * d, 0); g.lineTo(i * d - S, S); g.stroke();
  }
  g.fillStyle = 'rgba(160,140,100,1)';
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { g.beginPath(); g.arc(i * d, j * d, 3.5, 0, 7); g.fill(); g.beginPath(); g.arc(i * d + d / 2, j * d + d / 2, 3.5, 0, 7); g.fill(); }
  return tex(c, { wrap: true });
}

export function makeToyTextures() {
  return { tabby: tabby(), photos: photos(), clock: clockFace(), baro: baroFace(), cobweb: cobweb(), salt: saltGlass(), rope: rope(), shaft: shaft(), net: net() };
}
