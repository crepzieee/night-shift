// Lantern gallery: procedural ships with running lights.
// Local frame: +x is the bow, +y up, +z starboard, waterline at y = 0.
// Rotating +x by angle a around Y gives (cos a, 0, -sin a): so heading vector (dx, dz) -> rotation.y = atan2(-dz, dx).
import * as THREE from 'three';

let _glow = null;
export function glowTexture() {
  if (_glow) return _glow;
  const s = 64, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (x + 0.5) / s * 2 - 1, dy = (y + 0.5) / s * 2 - 1;
    const r = Math.min(1, Math.hypot(dx, dy));
    const a = Math.exp(-r * r * 22) * 0.9 + Math.pow(1 - r, 3) * 0.32;
    const i = (y * s + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.min(255, a * 255);
  }
  g.putImageData(img, 0, 0);
  _glow = new THREE.CanvasTexture(c);
  return _glow;
}
export function disposeGlow() { if (_glow) { _glow.dispose(); _glow = null; } }

const C = (r, g, b) => new THREE.Color(r, g, b);
export const LIGHT = {
  port: C(5.5, 0.35, 0.22),
  stbd: C(0.3, 4.6, 1.2),
  white: C(4.2, 3.9, 3.3),
  warm: C(3.6, 2.2, 0.95),
  amber: C(4.5, 2.0, 0.3),
};

function hullGeo(L, W, H, bowK = 0.32, sternK = 0.85) {
  // plan shape: x along length (-L/2 stern .. +L/2 bow), y across (port +)
  const s = new THREE.Shape();
  const h = W / 2, xs = -L / 2, xb = L / 2, xm = xb - L * bowK;
  s.moveTo(xs, -h * sternK);
  s.lineTo(xm, -h);
  s.quadraticCurveTo(xb - L * bowK * 0.25, -h * 0.85, xb, 0);
  s.quadraticCurveTo(xb - L * bowK * 0.25, h * 0.85, xm, h);
  s.lineTo(xs, h * sternK);
  s.lineTo(xs, -h * sternK);
  const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); // extrusion -> +y, shape y -> -z
  // flare: pinch the bottom inward a touch so it reads as a hull, not a box
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 - 0.28 * (1 - y / H);
    p.setZ(i, p.getZ(i) * k);
    // sheer: bow rises a little
    const x = p.getX(i);
    if (y > H * 0.5) p.setY(i, y + Math.max(0, x / (L / 2)) * H * 0.35);
  }
  g.computeVertexNormals();
  return g;
}

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function sprite(color, size) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color: color.clone(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

/**
 * makeShip(type, R) -> ship descriptor
 * types: 'skiff' | 'sail' | 'trawler' | 'freighter'
 */
export function makeShip(type, R) {
  const g = new THREE.Group();
  const lights = [];
  const mats = [];
  const std = (hex, rough = 0.8, metal = 0.05) => { const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }); mats.push(m); return m; };
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.6) }); mats.push(winMat);
  const addLight = (kind, color, size, x, y, z, refl = false) => {
    // starboard (right of the bow) is +z, port is -z
    if (kind === 'port') z = -Math.abs(z); else if (kind === 'stbd' && color === LIGHT.stbd) z = Math.abs(z);
    const s = sprite(color, size);
    s.position.set(x, y, z);
    g.add(s);
    lights.push({ s, kind, base: color.clone(), size, refl, ph: R() * 6.28 });
  };
  let L, W, speed, hold, horn, label, mastH;

  if (type === 'skiff') {
    L = 10; W = 3.6; speed = 12.5; hold = 1.2; horn = 'skiff'; label = 'small boat';
    const hc = [0xd9d4c8, 0x8a2f25, 0x274a6b][Math.floor(R() * 3)];
    const hull = new THREE.Mesh(hullGeo(L, W, 1.8, 0.38), std(hc, 0.6));
    hull.position.y = -0.7; g.add(hull);
    g.add(box(3.2, 1.6, 2.6, std(0xcfc9bc, 0.7), -0.6, 1.8, 0));
    g.add(box(0.12, 0.5, 2.4, winMat, 1.0, 2.0, 0));
    g.add(box(0.1, 3.2, 0.1, std(0x222222, 0.5, 0.6), -1.2, 4.0, 0));
    mastH = 5.6;
    addLight('mast', LIGHT.white, 1.3, -1.2, 5.6, 0, true);
    addLight('port', LIGHT.port, 1.0, 2.0, 1.6, 1.5);
    addLight('stbd', LIGHT.stbd, 1.0, 2.0, 1.6, -1.5);
    addLight('win', LIGHT.warm, 0.9, 1.05, 2.0, 0);
  } else if (type === 'sail') {
    L = 13; W = 4; speed = 9.5; hold = 1.2; horn = 'sail'; label = 'sailboat';
    const hull = new THREE.Mesh(hullGeo(L, W, 1.6, 0.4, 0.7), std(0xe8e4da, 0.55)); hull.position.y = -0.6; g.add(hull);
    g.add(box(3.6, 0.9, 2.4, std(0xd8d2c4, 0.6), -0.8, 1.35, 0));
    g.add(box(0.1, 0.35, 2.0, winMat, 1.05, 1.45, 0));
    mastH = 17;
    g.add(box(0.18, mastH, 0.18, std(0x9a9a96, 0.4, 0.7), 1.0, mastH / 2 + 0.6, 0));
    // sails (main + jib), slightly bellied
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xe6dfcf, roughness: 0.9, side: THREE.DoubleSide }); mats.push(sailMat);
    const mk = (pts) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      geo.computeVertexNormals(); return new THREE.Mesh(geo, sailMat);
    };
    g.add(mk([0.9, 1.6, 0.1, -4.6, 1.8, 0.35, 0.9, mastH + 0.2, 0.1]));
    g.add(mk([1.15, mastH - 1.5, 0.05, 6.1, 1.2, 0.05, 1.3, 1.6, 0.5]));
    addLight('mast', LIGHT.white, 1.4, 1.0, mastH + 0.9, 0, true);
    addLight('port', LIGHT.port, 1.0, 5.4, 1.3, 1.1);
    addLight('stbd', LIGHT.stbd, 1.0, 5.4, 1.3, -1.1);
    addLight('stern', LIGHT.white, 0.8, -6.3, 1.2, 0);
  } else if (type === 'trawler') {
    L = 18; W = 5.6; speed = 8; hold = 1.3; horn = 'trawler'; label = 'trawler';
    const hc = [0x2f4a3a, 0x7a2a22, 0x1d2f4d][Math.floor(R() * 3)];
    const hull = new THREE.Mesh(hullGeo(L, W, 3.2, 0.3, 0.9), std(hc, 0.75)); hull.position.y = -1.2; g.add(hull);
    g.add(box(4.8, 3.0, 4.2, std(0xcac3b2, 0.7), 2.5, 3.3, 0));
    g.add(box(0.12, 0.8, 3.6, winMat, 4.95, 3.9, 0));
    g.add(box(4.0, 0.12, 0.1, winMat, 2.5, 3.9, 2.12));
    g.add(box(4.0, 0.12, 0.1, winMat, 2.5, 3.9, -2.12));
    mastH = 11;
    const mm = std(0x2a2a2a, 0.5, 0.6);
    g.add(box(0.25, mastH, 0.25, mm, 1.2, mastH / 2 + 2, 0));
    // gantry + outriggers
    g.add(box(0.2, 6, 0.2, mm, -6.5, 4.5, 1.8));
    g.add(box(0.2, 6, 0.2, mm, -6.5, 4.5, -1.8));
    g.add(box(0.2, 0.2, 3.8, mm, -6.5, 7.4, 0));
    const og = box(0.12, 0.12, 11, mm, 0.6, 6.5, 0); og.rotation.x = 0.0; g.add(og);
    addLight('trawl', LIGHT.stbd, 1.4, 1.2, mastH + 2.6, 0, true); // green over white: trawling
    addLight('mast', LIGHT.white, 1.4, 1.2, mastH + 1.2, 0);
    addLight('port', LIGHT.port, 1.0, 4.4, 4.6, 2.3);
    addLight('stbd', LIGHT.stbd, 1.0, 4.4, 4.6, -2.3);
    addLight('deck', LIGHT.warm, 2.2, -6.5, 7.2, 0, true);
  } else {
    L = 76; W = 12; speed = 5.6; hold = 1.6; horn = 'freighter'; label = 'freighter';
    const hc = [0x1c1f24, 0x3b1714, 0x14263a][Math.floor(R() * 3)];
    const hull = new THREE.Mesh(hullGeo(L, W, 8, 0.2, 0.98), std(hc, 0.7, 0.2)); hull.position.y = -3.2; g.add(hull);
    // containers
    const cc = [0x7a2e24, 0x2a4f6e, 0x6e6a3a, 0x3a5a3e, 0x80592c, 0x56606a];
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 2; j++) {
        if (R() < 0.12) continue;
        const h = 2.4 * (1 + Math.floor(R() * 3));
        g.add(box(5.6, h, 4.8, std(cc[Math.floor(R() * cc.length)], 0.8, 0.2), -12 + i * 6.1, 4.8 + h / 2, j ? 2.5 : -2.5));
      }
    }
    // bridge at the stern
    const bm = std(0xd9d6cf, 0.7);
    g.add(box(8, 12, 11, bm, -30, 10.8, 0));
    g.add(box(4.6, 0.5, 15, bm, -27, 16.6, 0));
    for (let k = 0; k < 4; k++) g.add(box(0.12, 0.55, 9.6, winMat, -25.95, 7.2 + k * 2.6, 0));
    g.add(box(0.12, 0.9, 13, winMat, -24.65, 15.6, 0));
    g.add(box(1.0, 3.6, 1.0, std(0x9b2e22, 0.6), -32, 18.4, 0));
    g.add(box(0.3, 10, 0.3, std(0x333333, 0.5, 0.6), 26, 9.5, 0));
    mastH = 24;
    addLight('mast', LIGHT.white, 3.2, 26, 14.8, 0, true);
    addLight('mast', LIGHT.white, 3.4, -31, 22.8, 0, true);
    addLight('port', LIGHT.port, 2.4, -27, 17.4, 7.4);
    addLight('stbd', LIGHT.stbd, 2.4, -27, 17.4, -7.4);
    addLight('deck', LIGHT.warm, 3.6, -26, 14, 0);
    addLight('deck', LIGHT.warm, 2.2, 0, 11, 0);
    addLight('stern', LIGHT.white, 1.8, -38, 6.5, 0);
  }
  return { group: g, lights, mats, type, L, W, speed, holdT: hold, horn, label, mastH };
}

export function disposeShip(ship) {
  ship.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) o.material.dispose(); });
  for (const m of ship.mats) m.dispose();
}
