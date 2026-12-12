import * as THREE from 'three';
import { fbm2, rng } from './util.js';

export function canvasTex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Soft round glow (white, used with additive sprites).
export function glowTex(size = 256, falloff = 2.2) {
  return canvasTex(size, size, (g, w) => {
    const img = g.createImageData(w, w);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const dx = (x + 0.5) / w * 2 - 1, dy = (y + 0.5) / w * 2 - 1;
      const r = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - r, falloff);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
  });
}

// Anamorphic lens flare: bright core + long horizontal streak.
export function flareTex() {
  return canvasTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const s = g.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(255,220,170,0)');
    s.addColorStop(0.5, 'rgba(255,236,210,0.9)');
    s.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = s;
    for (let i = 0; i < 3; i++) {
      const th = [2, 6, 14][i];
      g.globalAlpha = [0.9, 0.35, 0.12][i];
      g.fillRect(0, h / 2 - th / 2, w, th);
    }
    g.globalAlpha = 1;
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.15, 'rgba(255,236,200,0.8)');
    r.addColorStop(0.5, 'rgba(255,190,120,0.18)');
    r.addColorStop(1, 'rgba(255,170,100,0)');
    g.fillStyle = r;
    g.fillRect(w / 2 - h / 2, 0, h, h);
  });
}

// Soft cloudy fog puff.
export function fogTex(seed = 3) {
  return canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    const ox = seed * 13.1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (x / w) * 2 - 1, dy = (y / h) * 2 - 1;
      const r = Math.hypot(dx, dy * 1.3);
      const n = fbm2(x / 48 + ox, y / 48 + ox, 5);
      let a = Math.max(0, 1 - r) ** 1.6 * Math.max(0, n * 1.7 - 0.45);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.min(255, a * 255);
    }
    g.putImageData(img, 0, 0);
  });
}

// Lighthouse tower bands (v runs bottom->top along the lathe).
export function stripeTex() {
  return canvasTex(256, 1024, (g, w, h) => {
    const bands = 5;
    for (let i = 0; i < bands * 2; i++) {
      g.fillStyle = i % 2 ? '#b83a2b' : '#e8e2d6';
      g.fillRect(0, (i / (bands * 2)) * h, w, h / (bands * 2) + 1);
    }
    // weathering streaks
    const R = rng(7);
    for (let i = 0; i < 900; i++) {
      const x = R() * w, y = R() * h, l = 10 + R() * 120;
      g.fillStyle = `rgba(40,30,25,${0.03 + R() * 0.06})`;
      g.fillRect(x, y, 1 + R() * 2, l);
    }
    for (let i = 0; i < 2000; i++) {
      g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.05})`;
      g.fillRect(R() * w, R() * h, 3, 3);
    }
  });
}

// Whitewashed rough plaster.
export function plasterTex(base = [206, 202, 192]) {
  return canvasTex(512, 512, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm2(x / 40, y / 40, 5) - 0.5;
      const m = fbm2(x / 7 + 50, y / 7, 2) - 0.5;
      const v = 1 + n * 0.35 + m * 0.12;
      const i = (y * w + x) * 4;
      img.data[i] = base[0] * v; img.data[i + 1] = base[1] * v; img.data[i + 2] = base[2] * v; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, { repeat: [1, 1] });
}

// Big hero type, drawn on transparent canvas. Returns { tex, aspect }.
export function heroTextTex(lines, font) {
  const W = 2048;
  const H = lines.length === 1 ? 600 : 1250;
  const tex = canvasTex(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = lines.length === 1 ? 470 : 500;
    g.font = `900 ${size}px ${font}`;
    // fit width
    let maxW = 0;
    for (const l of lines) maxW = Math.max(maxW, g.measureText(l).width);
    const s = Math.min((W * 0.96) / maxW, (H * 0.98) / (lines.length * size * 0.92));
    g.font = `900 ${Math.floor(size * s)}px ${font}`;
    const lh = size * s * 0.92;
    const y0 = H / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => {
      const y = y0 + i * lh;
      const grd = g.createLinearGradient(0, y - lh / 2, 0, y + lh / 2);
      grd.addColorStop(0, '#f3f6f8');
      grd.addColorStop(0.55, '#c9d3da');
      grd.addColorStop(1, '#7d8d99');
      g.fillStyle = grd;
      g.fillText(l, W / 2, y);
    });
  });
  return { tex, aspect: W / H };
}
