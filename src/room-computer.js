// The keeper's desk computer: a cream all-in-one with a small glowing CRT, a keyboard and a mouse.
// Original design: no real product is copied. Reuses the room's materials (enamel cream, paper edge, iron, brass).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
const rbox = (w, h, d, r = 0.01, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r);

// ------------------------------------------------------------------ the little desktop on the screen
const SW = 320, SH = 240;
function drawDesktop(g, cursorOn) {
  // soft slate-teal backdrop with a fine dither, like an old patterned desktop
  const bg = g.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#5f8796'); bg.addColorStop(1, '#3f6475');
  g.fillStyle = bg; g.fillRect(0, 0, SW, SH);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = 16; y < SH; y += 2) for (let x = (y >> 1) & 1 ? 0 : 1; x < SW; x += 2) g.fillRect(x, y, 1, 1);
  // a tiny lighthouse painted into the wallpaper, bottom left
  g.fillStyle = 'rgba(232,226,208,0.22)';
  g.beginPath(); g.moveTo(28, 226); g.lineTo(34, 170); g.lineTo(44, 170); g.lineTo(50, 226); g.fill();
  g.fillRect(31, 160, 16, 10);
  g.fillStyle = 'rgba(255,214,150,0.5)'; g.fillRect(34, 162, 10, 6);
  g.fillStyle = 'rgba(255,214,150,0.12)';
  g.beginPath(); g.moveTo(44, 165); g.lineTo(140, 140); g.lineTo(140, 186); g.fill();
  // menu bar
  g.fillStyle = '#ece6d3'; g.fillRect(0, 0, SW, 16);
  g.fillStyle = '#2c3a42'; g.fillRect(0, 16, SW, 1);
  // little lamp glyph + menu words
  g.fillStyle = '#c4703a'; g.beginPath(); g.arc(11, 8, 4, 0, PI * 2); g.fill();
  g.fillStyle = '#2c3a42';
  g.font = '600 10px "IBM Plex Mono", ui-monospace, monospace';
  g.textBaseline = 'middle';
  g.fillText('File   Edit   View   Special', 22, 8.5);
  g.fillText('11:47', SW - 38, 8.5);
  // icons down the right side
  const icon = (y, kind, label) => {
    const x = SW - 40;
    if (kind === 'disk') { g.fillStyle = '#d9d2bd'; g.fillRect(x, y, 22, 22); g.fillStyle = '#2c3a42'; g.fillRect(x + 5, y, 12, 8); g.fillStyle = '#7a8a90'; g.fillRect(x + 3, y + 12, 16, 9); }
    if (kind === 'folder') { g.fillStyle = '#e2c27a'; g.fillRect(x, y + 4, 22, 17); g.fillRect(x, y + 1, 9, 4); g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, y + 8, 22, 1); }
    if (kind === 'globe') { g.strokeStyle = '#e9eef2'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 11, y + 11, 10, 0, PI * 2); g.stroke(); g.beginPath(); g.ellipse(x + 11, y + 11, 4.5, 10, 0, 0, PI * 2); g.stroke(); g.beginPath(); g.moveTo(x + 1, y + 11); g.lineTo(x + 21, y + 11); g.stroke(); }
    if (kind === 'bin') { g.fillStyle = '#c9cfd2'; g.fillRect(x + 3, y + 5, 16, 17); g.fillRect(x + 1, y + 2, 20, 3); g.fillStyle = '#7a8a90'; for (let i = 0; i < 3; i++) g.fillRect(x + 6 + i * 4, y + 8, 1.5, 11); }
    g.fillStyle = '#ece6d3'; g.font = '500 8px "IBM Plex Mono", ui-monospace, monospace'; g.textAlign = 'center';
    g.fillText(label, x + 11, y + 30); g.textAlign = 'left';
  };
  icon(26, 'disk', 'Keeper');
  icon(66, 'folder', 'Notes');
  icon(106, 'globe', 'Web');
  icon(196, 'bin', 'Bin');
  // an open window with a note in it
  const wx = 62, wy = 44, ww = 196, wh = 126;
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(wx + 4, wy + 4, ww, wh);
  g.fillStyle = '#f3efe2'; g.fillRect(wx, wy, ww, wh);
  g.strokeStyle = '#2c3a42'; g.lineWidth = 1; g.strokeRect(wx + 0.5, wy + 0.5, ww - 1, wh - 1);
  g.fillStyle = '#2c3a42';
  for (let i = 0; i < 4; i++) g.fillRect(wx + 4, wy + 4 + i * 2.5, ww - 8, 1);
  g.fillStyle = '#f3efe2'; g.fillRect(wx + ww / 2 - 34, wy + 2, 68, 11);
  g.fillStyle = '#2c3a42'; g.font = '600 9px "IBM Plex Mono", ui-monospace, monospace'; g.textAlign = 'center';
  g.fillText('watch.txt', wx + ww / 2, wy + 8); g.textAlign = 'left';
  g.fillRect(wx, wy + 15, ww, 1);
  g.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
  const lines = ['Night shift notes', '', 'Lamp lit at dusk.', 'Wind NW, sea calm.', 'Kettle: on.'];
  lines.forEach((l, i) => g.fillText(l, wx + 9, wy + 28 + i * 14));
  if (cursorOn) g.fillRect(wx + 9 + g.measureText('Kettle: on.').width + 2, wy + 28 + 4 * 14 - 6, 6, 11);
  // phosphor scanlines + a soft vignette for the curved glass
  g.fillStyle = 'rgba(0,0,0,0.09)';
  for (let y = 0; y < SH; y += 3) g.fillRect(0, y, SW, 1);
  const vg = g.createRadialGradient(SW / 2, SH / 2, SH * 0.35, SW / 2, SH / 2, SW * 0.68);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,10,16,0.55)');
  g.fillStyle = vg; g.fillRect(0, 0, SW, SH);
}

// a gently bulged CRT face
function crtGeometry(w, h, bulge) {
  const geo = new THREE.PlaneGeometry(w, h, 16, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2);
    p.setZ(i, bulge * (1 - 0.5 * (x * x + y * y)));
  }
  geo.computeVertexNormals();
  return geo;
}

function cable(points, mat, coil = 0) {
  let curve = new THREE.CatmullRomCurve3(points);
  if (coil > 0) {
    // wrap a tight helix around the path for a curly keyboard cord
    const N = 260, pts = [], up = V(0, 1, 0), side = V(0, 0, 0), nrm = V(0, 0, 0);
    for (let i = 0; i <= N; i++) {
      const s = i / N, p = curve.getPointAt(s), t = curve.getTangentAt(s);
      side.crossVectors(t, up).normalize(); nrm.crossVectors(side, t).normalize();
      const a = s * coil * PI * 2, k = Math.min(1, s * 12, (1 - s) * 12);
      pts.push(p.clone().addScaledVector(side, Math.cos(a) * 0.0055 * k).addScaledVector(nrm, Math.sin(a) * 0.0055 * k));
    }
    curve = new THREE.CatmullRomCurve3(pts);
  }
  return mesh(new THREE.TubeGeometry(curve, coil ? 520 : 48, 0.0021, 5, false), mat, false, true);
}

export function buildComputer(M, T) {
  const g = new THREE.Group();
  const comp = new THREE.Group(); // the all-in-one itself
  g.add(comp);
  const cream = M.enamel, tan = M.paperEdge, dark = M.iron;

  // case: a squat box with a CRT hump at the back, on four little feet
  const body = mesh(rbox(0.34, 0.32, 0.30, 0.022, 3), cream);
  body.position.set(0, 0.172, 0); comp.add(body);
  const hump = mesh(rbox(0.27, 0.24, 0.16, 0.035, 3), cream);
  hump.position.set(0, 0.19, -0.2); comp.add(hump);
  const hump2 = mesh(rbox(0.19, 0.16, 0.08, 0.03, 2), cream);
  hump2.position.set(0, 0.19, -0.3); comp.add(hump2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 10), dark, false, true);
    f.position.set(sx * 0.13, 0.006, sz * 0.11); comp.add(f);
  }
  // front: a recessed tan bezel around the glass, and a chin with the disk slot
  const bezel = mesh(rbox(0.29, 0.215, 0.014, 0.012, 2), tan);
  bezel.position.set(0, 0.215, 0.146); comp.add(bezel);
  const surround = mesh(rbox(0.256, 0.19, 0.01, 0.02, 2), M.frame);
  surround.position.set(0, 0.215, 0.152); comp.add(surround);
  // the screen itself
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
  const cg = cv.getContext('2d');
  drawDesktop(cg, true);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.12, 1.12, 1.1) });
  const screen = mesh(crtGeometry(0.232, 0.172, 0.008), screenMat, false, false);
  screen.position.set(0, 0.215, 0.156); comp.add(screen);
  screen.userData.noMerge = true;
  const sheen = new THREE.Mesh(crtGeometry(0.232, 0.172, 0.009), M.glass);
  sheen.position.set(0, 0.215, 0.157); sheen.renderOrder = 3; comp.add(sheen);
  // chin details
  const slotPlate = mesh(rbox(0.12, 0.022, 0.006, 0.004, 2), tan);
  slotPlate.position.set(0.055, 0.068, 0.15); comp.add(slotPlate);
  const slot = mesh(new THREE.BoxGeometry(0.096, 0.005, 0.004), dark, false, false);
  slot.position.set(0.055, 0.068, 0.1535); comp.add(slot);
  const badge = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.003), M.brass, false, false);
  badge.position.set(-0.095, 0.068, 0.1515); comp.add(badge);
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 0.8) });
  const led = mesh(new THREE.SphereGeometry(0.004, 8, 6), ledMat, false, false);
  led.position.set(0.14, 0.068, 0.151); led.userData.noMerge = true; comp.add(led);
  // cooling grooves down both sides
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const v = mesh(new THREE.BoxGeometry(0.004, 0.005, 0.13), dark, false, false);
    v.position.set(s * 0.1705, 0.25 - i * 0.016, -0.04); comp.add(v);
  }

  // keyboard: cream wedge with tan keys
  const kb = new THREE.Group();
  kb.position.set(-0.01, 0, 0.33);
  kb.rotation.y = 0.03;
  g.add(kb);
  const kbase = mesh(rbox(0.37, 0.022, 0.135, 0.008, 2), cream);
  kbase.position.y = 0.012; kbase.rotation.x = 0.045; kb.add(kbase);
  const keyGeo = rbox(0.0215, 0.009, 0.0205, 0.003, 1);
  const P = 0.0262;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) {
    const k = mesh(keyGeo, (r === 0 && c === 0) || (r === 3 && c === 11) ? M.frame : tan, false, true);
    k.position.set((c - 5.5) * P + (r % 2) * 0.006, 0.026 + (1.5 - r) * 0.0012 * 2, -0.045 + r * P * 0.92);
    kb.add(k);
  }
  const space = mesh(rbox(0.15, 0.009, 0.02, 0.003, 1), tan, false, true);
  space.position.set(0, 0.0235, -0.045 + 4 * P * 0.92); kb.add(space);
  for (const x of [-0.12, 0.12]) {
    const m = mesh(rbox(0.05, 0.009, 0.02, 0.003, 1), tan, false, true);
    m.position.set(x, 0.0235, -0.045 + 4 * P * 0.92); kb.add(m);
  }

  // mouse, a little to the right
  const mouse = new THREE.Group();
  mouse.position.set(0.26, 0, 0.35); mouse.rotation.y = -0.18;
  g.add(mouse);
  const mb = mesh(rbox(0.056, 0.026, 0.092, 0.012, 3), cream);
  mb.position.y = 0.014; mouse.add(mb);
  const btn = mesh(rbox(0.05, 0.004, 0.03, 0.002, 1), tan, false, true);
  btn.position.set(0, 0.0275, -0.026); mouse.add(btn);

  // cords back to the case
  g.updateMatrixWorld(true);
  const kbBack = kb.localToWorld(V(-0.14, 0.012, -0.068)).sub(g.position);
  g.add(cable([kbBack, V(-0.17, 0.006, 0.24), V(-0.215, 0.006, 0.16), V(-0.2, 0.01, 0.06), V(-0.172, 0.03, 0.02)], tan, 26));
  const msBack = mouse.localToWorld(V(0, 0.01, -0.046)).sub(g.position);
  g.add(cable([msBack, msBack.clone().add(V(0.0, -0.006, -0.04)), V(0.22, 0.004, 0.2), V(0.2, 0.006, 0.08), V(0.172, 0.03, 0.0)], tan));

  // a cool spill of screen light on the desk in front
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({
    map: T.glow, color: new THREE.Color(0.1, 0.16, 0.19), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  spill.rotation.x = -PI / 2; spill.position.set(0, 0.003, 0.3); spill.renderOrder = 2;
  g.add(spill);

  // blinking text cursor + a faint phosphor shimmer
  let cur = true, acc = 0;
  function update(dt, t) {
    acc += dt;
    if (acc > 0.55) {
      acc = 0; cur = !cur;
      drawDesktop(cg, cur);
      tex.needsUpdate = true;
    }
    const f = 1.1 + 0.025 * Math.sin(t * 63) * Math.sin(t * 1.7);
    screenMat.color.setRGB(f, f, f * 0.98);
  }

  return { group: g, screen, update, screenCenter: V(0, 0.215, 0.165) };
}
