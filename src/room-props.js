// Geometry builders for the watch room: architecture, furniture and the four interactive objects.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './room-textures.js';
import { worldBoxUV } from './room-merge.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

export function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
const rbox = (w, h, d, r = 0.01, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r);

function rod(a, b, r, mat, seg = 10, r2 = r) {
  const len = a.distanceTo(b);
  const m = mesh(new THREE.CylinderGeometry(r2, r, len, seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

function lathe(pts, seg = 32) {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

// ------------------------------------------------------------------ materials
export function makeMaterials(T, env) {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const brass = S({ color: 0xc89b55, metalness: 1, roughness: 0.32, envMap: env, envMapIntensity: 1.1 });
  return {
    wall: S({ map: T.stone.map, bumpMap: T.stone.bump, bumpScale: 1.1, roughness: 0.92, color: 0xffffff, side: THREE.BackSide, shadowSide: THREE.DoubleSide }),
    floor: S({ map: T.floor.map, bumpMap: T.floor.bump, bumpScale: 1.2, roughness: 0.72, color: 0xffffff }),
    ceiling: S({ map: T.ceiling.map, roughness: 0.85, color: 0xc8c0b8 }),
    beam: S({ map: T.woodDark, roughness: 0.8, color: 0xb0a090 }),
    wood: S({ map: T.wood, roughness: 0.58, color: 0xffffff }),
    woodDark: S({ map: T.woodDark, roughness: 0.62 }),
    walnut: S({ map: T.walnut, roughness: 0.42, envMap: env, envMapIntensity: 0.35 }),
    frame: S({ color: 0x2c3431, roughness: 0.7 }),
    brass,
    brassDark: S({ color: 0x8a6a3a, metalness: 1, roughness: 0.45, envMap: env, envMapIntensity: 0.9 }),
    iron: S({ color: 0x24262a, metalness: 0.8, roughness: 0.5, envMap: env, envMapIntensity: 0.6 }),
    bakelite: S({ color: 0x2a1810, roughness: 0.3, envMap: env, envMapIntensity: 0.6 }),
    leather: S({ map: T.leather, roughness: 0.6, color: 0xc08060 }),
    paperEdge: S({ color: 0xd9ccaa, roughness: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMap: env, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    darkGlass: S({ color: 0x0b1420, roughness: 0.05, metalness: 0.2, envMap: env, envMapIntensity: 1.2 }),
    cloth: S({ map: T.grille, roughness: 0.95 }),
    enamel: S({ color: 0xe8e0cf, roughness: 0.32, envMap: env, envMapIntensity: 0.4 }),
    crate: S({ map: T.crate, roughness: 0.8 }),
    rug: S({ map: T.rug, roughness: 0.98, transparent: false, alphaTest: 0.5 }),
    chart: S({ map: T.chart, roughness: 0.85 }),
  };
}

// ------------------------------------------------------------------ architecture
export const ROOM_R = 6, ROOM_H = 4.6, WIN_HALF = 0.33, WIN_Y0 = 0.9, WIN_Y1 = 3.1;

function wallPiece(h, y0, thetaStart, thetaLen, segs, mat) {
  const geo = new THREE.CylinderGeometry(ROOM_R, ROOM_R, h, segs, Math.max(1, Math.round(h * 2)), true, thetaStart, thetaLen);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const th = thetaStart + uv.getX(i) * thetaLen;
    uv.setXY(i, (th / (PI * 2)) * 8, (y0 + uv.getY(i) * h) / ROOM_H);
  }
  const m = mesh(geo, mat);
  m.position.y = y0 + h / 2;
  return m;
}

export function buildShell(M, lowPower, TT) {
  const g = new THREE.Group();
  const a0 = PI - WIN_HALF, a1 = PI + WIN_HALF;
  g.add(wallPiece(ROOM_H, 0, a1, PI * 2 - WIN_HALF * 2, 96, M.wall));
  g.add(wallPiece(WIN_Y0, 0, a0, a1 - a0, 12, M.wall));
  g.add(wallPiece(ROOM_H - WIN_Y1, WIN_Y1, a0, a1 - a0, 12, M.wall));

  // floor + ceiling
  const floor = mesh(new THREE.CircleGeometry(ROOM_R, 72), M.floor, false, true);
  floor.rotation.x = -PI / 2;
  M.floor.map.repeat.set(4, 4); M.floor.bumpMap.repeat.set(4, 4);
  g.add(floor);
  // ceiling with a real opening for the stair, so the stairwell can glow from the lantern room above
  const cs = new THREE.Shape(); cs.absarc(0, 0, ROOM_R + 0.05, 0, PI * 2, false);
  const ch = new THREE.Path(); ch.absarc(3.3, -2.0, 1.25, 0, PI * 2, true); cs.holes.push(ch);
  const cgeo = new THREE.ShapeGeometry(cs, 48);
  { const uv = cgeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * ROOM_R + 0.1) + 0.5, uv.getY(i) / (2 * ROOM_R + 0.1) + 0.5); }
  const ceil = mesh(cgeo, M.ceiling, true, true);
  ceil.rotation.x = PI / 2; ceil.position.y = ROOM_H;
  M.ceiling.map.repeat.set(5, 5);
  g.add(ceil);
  // beams
  const beamGeo = new THREE.BoxGeometry(0.16, 0.22, ROOM_R - 0.45);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + 0.2;
    const b = mesh(beamGeo, M.beam, true, true);
    const rr = 0.45 + (ROOM_R - 0.45) / 2;
    b.position.set(Math.sin(a) * rr, ROOM_H - 0.11, Math.cos(a) * rr);
    b.rotation.y = a;
    g.add(b);
  }
  const boss = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.26, 24), M.beam, false, true);
  boss.position.y = ROOM_H - 0.13; g.add(boss);
  const ringBeam = mesh(new THREE.TorusGeometry(ROOM_R - 0.1, 0.1, 6, 96), M.beam, false, true);
  ringBeam.rotation.x = PI / 2; ringBeam.position.y = ROOM_H - 0.1; g.add(ringBeam);
  // skirting
  const sk = mesh(new THREE.CylinderGeometry(ROOM_R - 0.02, ROOM_R - 0.02, 0.14, 96, 1, true, a1, PI * 2 - WIN_HALF * 2), M.woodDark.clone(), false, true);
  sk.material.side = THREE.BackSide; sk.position.y = 0.07; g.add(sk);

  // window: jambs, sill, lintel, frame + cross mullions, glass
  const zc = -ROOM_R * Math.cos(WIN_HALF);
  const xw = ROOM_R * Math.sin(WIN_HALF);
  // window reveal in dressed stone: same texture + scale as the wall, mapped in world space
  const stoneRev = M.wall.clone();
  stoneRev.side = THREE.FrontSide; stoneRev.shadowSide = null; stoneRev.color = new THREE.Color(0.86, 0.83, 0.79);
  const TILE_U = (2 * PI * ROOM_R) / 8, TILE_V = ROOM_H;
  const stoneBox = (w, h, d, x, y, z) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(x, y, z);
    worldBoxUV(geo, TILE_U, TILE_V);
    return mesh(geo, stoneRev);
  };
  const jh = WIN_Y1 - WIN_Y0;
  for (const s of [-1, 1]) g.add(stoneBox(0.3, jh + 0.1, 0.9, s * (xw + 0.15), (WIN_Y0 + WIN_Y1) / 2, zc - 0.32));
  g.add(stoneBox(xw * 2 + 0.6, 0.2, 0.9, 0, WIN_Y1 + 0.1, zc - 0.32));
  const sill = mesh(rbox(xw * 2 + 0.3, 0.07, 0.75, 0.015), M.wood);
  sill.position.set(0, WIN_Y0 - 0.02, zc - 0.22); g.add(sill);
  g.add(stoneBox(xw * 2 + 0.6, 0.2, 0.9, 0, WIN_Y0 - 0.16, zc - 0.4));

  const fz = -6.02;
  const fr = new THREE.Group();
  const fw = 0.09, fd = 0.1;
  const H = jh, cy = (WIN_Y0 + WIN_Y1) / 2;
  const bar = (w, h, x, y) => { const b = mesh(new THREE.BoxGeometry(w, h, fd), M.frame); b.position.set(x, y, fz); fr.add(b); };
  bar(fw, H, -xw + fw / 2, cy); bar(fw, H, xw - fw / 2, cy);
  bar(xw * 2, fw, 0, WIN_Y1 - fw / 2); bar(xw * 2, fw * 1.2, 0, WIN_Y0 + fw * 0.6 + 0.02);
  bar(0.07, H, 0, cy); bar(xw * 2, 0.07, 0, 2.12);
  // thin glazing bars
  for (const x of [-xw / 2, xw / 2]) bar(0.025, H, x, cy);
  g.add(fr);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(xw * 2, H), new THREE.MeshBasicMaterial(TT && TT.salt
    ? { map: TT.salt, color: new THREE.Color(0.36, 0.42, 0.52), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }
    : { color: 0x9fb8d8, transparent: true, opacity: 0.035, depthWrite: false }));
  glass.position.set(0, cy, fz + 0.01);
  glass.renderOrder = 1;
  g.add(glass);

  // stair shaft above the opening: dark at the bottom, warm toward the lantern room
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0x050302, map: TT && TT.shaft || null, side: THREE.BackSide });
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.9, 40, 1, true), shaftMat);
  hole.position.set(3.3, ROOM_H - 0.3 + 0.95, -2.0);
  g.add(hole);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(1.26, 40), shaftMat);
  cap.rotation.x = PI / 2; cap.position.set(3.3, ROOM_H - 0.3 + 1.9, -2.0);
  cap.userData.noMerge = true;
  g.add(cap);
  const holeRim = mesh(new THREE.TorusGeometry(1.25, 0.06, 8, 40), M.beam, false, false);
  holeRim.rotation.x = PI / 2; holeRim.position.set(3.3, ROOM_H - 0.235, -2.0); g.add(holeRim);

  return { group: g, frame: fr, hole };
}

// ------------------------------------------------------------------ stairs
export function buildStairs(M) {
  const g = new THREE.Group();
  g.position.set(3.3, 0, -2.0);
  const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, ROOM_H + 1.6, 16), M.iron);
  pole.position.y = (ROOM_H + 1.6) / 2; g.add(pole);
  const sh = new THREE.Shape();
  sh.moveTo(0.05, -0.06); sh.lineTo(1.08, -0.25); sh.quadraticCurveTo(1.12, 0, 1.08, 0.25); sh.lineTo(0.05, 0.06); sh.closePath();
  const stepGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
  stepGeo.rotateX(-PI / 2);
  const N = 25, rise = 0.235, ang = 0.42, start = 2.2;
  const steps = new THREE.InstancedMesh(stepGeo, M.wood, N);
  const balGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6);
  const bals = new THREE.InstancedMesh(balGeo, M.iron, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = start + i * ang, y = 0.2 + i * rise;
    q.setFromAxisAngle(V(0, 1, 0), a);
    m4.compose(V(0, y, 0), q, V(1, 1, 1)); steps.setMatrixAt(i, m4);
    const bx = Math.cos(a) * 1.0, bz = -Math.sin(a) * 1.0;
    m4.compose(V(bx, y + 0.5, bz), new THREE.Quaternion(), V(1, 1, 1)); bals.setMatrixAt(i, m4);
  }
  for (let i = 0; i <= 80; i++) {
    const t = i / 80, a = start + t * (N - 1) * ang;
    pts.push(V(Math.cos(a) * 1.0, 0.2 + t * (N - 1) * rise + 0.95, -Math.sin(a) * 1.0));
  }
  steps.castShadow = steps.receiveShadow = true; bals.castShadow = true;
  g.add(steps, bals);
  const rail = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.022, 6), M.brassDark);
  g.add(rail);
  return g;
}

// ------------------------------------------------------------------ desk + chair + rug
export function buildDesk(M) {
  const g = new THREE.Group();
  g.position.set(0, 0, -4.3);
  const top = mesh(rbox(2.4, 0.06, 1.0, 0.015), M.wood);
  top.position.y = 0.79; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const l = mesh(rbox(0.07, 0.76, 0.07, 0.01), M.woodDark);
    l.position.set(sx * 1.1, 0.38, sz * 0.42); g.add(l);
  }
  const apron = mesh(new THREE.BoxGeometry(2.24, 0.13, 0.86), M.woodDark);
  apron.position.y = 0.695; g.add(apron);
  for (const x of [-0.6, 0.6]) {
    const dr = mesh(rbox(0.7, 0.1, 0.02, 0.006), M.wood);
    dr.position.set(x, 0.695, 0.435); g.add(dr);
    const k = mesh(new THREE.SphereGeometry(0.018, 12, 8), M.brass);
    k.position.set(x, 0.695, 0.452); g.add(k);
  }
  return g;
}

export function buildChair(M) {
  const g = new THREE.Group();
  const seat = mesh(rbox(0.46, 0.045, 0.42, 0.015), M.wood);
  seat.position.y = 0.46; g.add(seat);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(rod(V(sx * 0.24, 0, sz * 0.22), V(sx * 0.17, 0.45, sz * 0.15), 0.018, M.woodDark, 8, 0.022));
  }
  g.add(rod(V(-0.21, 0.16, 0.18), V(0.21, 0.16, 0.18), 0.012, M.woodDark, 6));
  g.add(rod(V(-0.21, 0.16, -0.18), V(0.21, 0.16, -0.18), 0.012, M.woodDark, 6));
  const backPts = [];
  for (let i = 0; i < 5; i++) {
    const x = -0.16 + i * 0.08;
    const zb = -0.19 + Math.abs(x) * 0.15;
    g.add(rod(V(x, 0.47, zb), V(x * 1.15, 0.87, zb - 0.06), 0.009, M.woodDark, 6));
  }
  const rail = new THREE.TorusGeometry(0.26, 0.022, 8, 20, 1.5);
  rail.rotateZ(-0.75 - PI / 2); rail.rotateX(PI / 2);
  const r = mesh(rail, M.wood);
  r.position.set(0, 0.88, 0.01);
  g.add(r);
  return g;
}

export function buildRug(M) {
  const m = mesh(new THREE.CircleGeometry(1.45, 64), M.rug, false, true);
  m.rotation.x = -PI / 2;
  m.position.set(0.85, 0.006, -1.85);
  return m;
}

// ------------------------------------------------------------------ bookshelf, chart, bottle
export function buildBookshelf(M) {
  const g = new THREE.Group();
  const th = PI + 1.05, r = 5.62;
  g.position.set(Math.sin(th) * r, 0, Math.cos(th) * r);
  g.rotation.y = th - PI;
  const W = 1.2, H = 2.1, D = 0.34;
  const side = rbox(0.04, H, D, 0.008);
  for (const s of [-1, 1]) { const m = mesh(side, M.woodDark); m.position.set(s * W / 2, H / 2, 0); g.add(m); }
  const back = mesh(new THREE.BoxGeometry(W, H, 0.02), M.woodDark); back.position.set(0, H / 2, -D / 2); g.add(back);
  const shelfGeo = rbox(W, 0.035, D, 0.008);
  const levels = [0.08, 0.58, 1.08, 1.56, 2.08];
  levels.forEach((y) => { const m = mesh(shelfGeo, M.wood); m.position.y = y; g.add(m); });
  const R = rng(99);
  const cols = [0x5a2a20, 0x2b3550, 0x6e5a32, 0x3d4a35, 0x7a6a50, 0x4a2a35, 0x22282e, 0x8a7a5a];
  const book = new THREE.BoxGeometry(1, 1, 1);
  const bm = new THREE.MeshStandardMaterial({ roughness: 0.75, color: 0xffffff });
  const N = 60;
  const inst = new THREE.InstancedMesh(book, bm, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  let n = 0;
  for (let s = 0; s < 4 && n < N; s++) {
    let x = -W / 2 + 0.04;
    const y0 = levels[s] + 0.018;
    const stopAt = W / 2 - 0.05 - (s === 1 ? 0.35 : 0);
    while (n < N) {
      const w = 0.03 + R() * 0.035, h = 0.26 + R() * 0.16, d = 0.2 + R() * 0.08;
      if (x + w > stopAt) {
        if (s !== 1 && n < N) {
          // one leaning book
          q.setFromAxisAngle(V(0, 0, 1), -0.32);
          m4.compose(V(x + 0.08, y0 + h / 2 - 0.02, 0.0), q, V(w, h, d)); inst.setMatrixAt(n, m4);
          inst.setColorAt(n, c.setHex(cols[Math.floor(R() * cols.length)])); n++;
        }
        break;
      }
      q.identity();
      m4.compose(V(x + w / 2, y0 + h / 2, 0.02), q, V(w, h, d)); inst.setMatrixAt(n, m4);
      inst.setColorAt(n, c.setHex(cols[Math.floor(R() * cols.length)]).multiplyScalar(0.7 + R() * 0.5)); n++;
      x += w + 0.003;
    }
  }
  inst.count = n;
  inst.castShadow = inst.receiveShadow = true;
  g.add(inst);
  // a horizontal stack + small brass object on shelf 1
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.BoxGeometry(0.26, 0.04, 0.2), new THREE.MeshStandardMaterial({ color: cols[i + 3], roughness: 0.8 }));
    b.position.set(0.38, levels[1] + 0.04 + i * 0.042, 0.02); b.rotation.y = (i - 1) * 0.08; g.add(b);
  }
  const sx = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 20), M.brass);
  sx.position.set(0.38, levels[1] + 0.2, 0.02); g.add(sx);
  return g;
}

export function buildChart(M) {
  const g = new THREE.Group();
  const th = PI + 0.74, r = 5.93;
  g.position.set(Math.sin(th) * r, 2.05, Math.cos(th) * r);
  g.rotation.y = th - PI;
  const W = 0.92, H = 0.68;
  const fr = mesh(rbox(W + 0.08, H + 0.08, 0.03, 0.008), M.woodDark);
  g.add(fr);
  const p = mesh(new THREE.PlaneGeometry(W, H), M.chart, false, true);
  p.position.z = 0.017; g.add(p);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), M.glass);
  gl.position.z = 0.025; g.add(gl);
  g.rotation.z = 0.012;
  return g;
}

export function buildBottle(M) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.04, 0], [0.042, 0.01], [0.042, 0.12], [0.03, 0.15], [0.013, 0.17], [0.013, 0.22], [0.016, 0.225], [0.0, 0.225]];
  const mat = new THREE.MeshStandardMaterial({ color: 0x2f6a4a, roughness: 0.06, transparent: true, opacity: 0.55, envMap: M.glass.envMap, envMapIntensity: 1.4 });
  const b = mesh(lathe(prof, 24), mat, true, false);
  g.add(b);
  const cork = mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.03, 10), new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.9 }));
  cork.position.y = 0.235; g.add(cork);
  g.position.set(1.25, WIN_Y0 + 0.015, -5.6);
  return g;
}

// ------------------------------------------------------------------ desk objects
export function buildLogbook(M, T) {
  const g = new THREE.Group();
  g.position.set(-0.27, 0.82, -4.15);
  g.rotation.y = 0.1;
  // a writing slope tips the open book toward the room so it reads as a book, not a pale card
  const SL = 0.28;
  const ws = new THREE.Shape();
  ws.moveTo(0.285, 0); ws.lineTo(0.285, 0.006); ws.lineTo(-0.285, 0.006 + 0.57 * Math.tan(SL)); ws.lineTo(-0.285, 0); ws.closePath();
  const wg = new THREE.ExtrudeGeometry(ws, { depth: 0.8, bevelEnabled: false });
  wg.rotateY(-PI / 2); wg.translate(0.4, 0, 0);
  const slope = mesh(wg, M.woodDark);
  g.add(slope);
  const bk = new THREE.Group();
  bk.position.set(0, 0.006 + 0.285 * Math.tan(SL), 0);
  bk.rotation.x = SL;
  g.add(bk);
  const coverMat = new THREE.MeshStandardMaterial({ map: M.leather.map, color: 0x7a3e28, roughness: 0.55 });
  const cover = mesh(rbox(0.75, 0.014, 0.53, 0.005), coverMat);
  cover.position.y = 0.007; bk.add(cover);
  // spine bump + corner protectors read as a bound book even from the door
  const spine = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.53, 10).rotateX(PI / 2), coverMat);
  spine.position.set(0, 0.006, 0); spine.scale.set(1.4, 0.6, 1); bk.add(spine);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = mesh(new THREE.BoxGeometry(0.045, 0.016, 0.045), M.brassDark);
    c.position.set(sx * 0.355, 0.007, sz * 0.245); bk.add(c);
  }
  const PW = 0.325, PD = 0.45;
  const bend = (geo, side) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const s = Math.abs(x) / PW; // 0 spine .. 1 edge
      const y = 0.012 + 0.03 * Math.pow(Math.sin(PI * Math.min(1, s * 1.15) * 0.5), 0.7) * (1 - s * 0.45) + 0.004 * s;
      p.setY(i, y - (1 - Math.min(1, s * 6)) * 0.006);
    }
    geo.computeVertexNormals();
  };
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(PW, PD, 24, 1);
    geo.rotateX(-PI / 2);
    geo.translate(side * PW / 2, 0, 0);
    bend(geo, side);
    const mat = new THREE.MeshStandardMaterial({ map: side < 0 ? T.pageL : T.pageR, color: 0xc4b9a6, roughness: 0.85, side: THREE.DoubleSide });
    const pg = mesh(geo, mat, true, true);
    bk.add(pg);
    const block = mesh(new THREE.BoxGeometry(PW * 0.96, 0.018, PD * 0.98), M.paperEdge);
    block.position.set(side * PW * 0.5, 0.012 + 0.009, 0);
    bk.add(block);
  }
  // ribbon: lies across the right page, then drapes over the bottom edge
  const ribMat = new THREE.MeshStandardMaterial({ color: 0xa01e18, roughness: 0.55, side: THREE.DoubleSide });
  const ribPts = [V(0.03, 0.05, -0.2), V(0.045, 0.052, 0.0), V(0.06, 0.044, 0.2), V(0.068, 0.03, PD / 2 + 0.02), V(0.07, 0.005, PD / 2 + 0.045), V(0.08, -0.03, PD / 2 + 0.05)];
  const ribCurve = new THREE.CatmullRomCurve3(ribPts);
  const ribGeo = new THREE.TubeGeometry(ribCurve, 30, 0.009, 4, false);
  ribGeo.scale(1, 0.25, 1);
  ribGeo.translate(0, 0.0, 0);
  const rib = mesh(ribGeo, ribMat, false, true);
  bk.add(rib);
  // pen
  const pen = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.13, 12), M.bakelite);
  pen.add(body);
  const nib = mesh(new THREE.ConeGeometry(0.0065, 0.03, 12), M.brass);
  nib.position.y = -0.08; nib.rotation.x = PI; pen.add(nib);
  const capb = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 12), M.brass);
  capb.position.y = 0.04; pen.add(capb);
  pen.rotation.set(PI / 2, 0, 0.9 + PI / 2);
  pen.position.set(0.17, 0.048, 0.06);
  bk.add(pen);
  // ink pot
  const pot = mesh(rbox(0.07, 0.055, 0.07, 0.012), M.darkGlass);
  pot.position.set(0.47, 0.028, 0.05); g.add(pot);
  const neck = mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.02, 16), M.brass);
  neck.position.set(0.47, 0.064, 0.05); g.add(neck);
  return g;
}

export function buildRadio(M, T) {
  const g = new THREE.Group();
  g.position.set(0.74, 0.82, -4.48);
  g.rotation.y = -0.2;
  const plinth = mesh(rbox(0.52, 0.03, 0.28, 0.01), M.bakelite);
  plinth.position.y = 0.015; g.add(plinth);
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0.22, 0.24);
  s.absarc(0, 0.24, 0.22, 0, PI, false); s.lineTo(-0.22, 0);
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3, curveSegments: 36 });
  bodyGeo.translate(0, 0.042, -0.1);
  const body = mesh(bodyGeo, M.walnut);
  g.add(body);
  const front = 0.1 + 0.014;
  // grille arch
  const gs = new THREE.Shape();
  gs.moveTo(-0.14, 0.17); gs.lineTo(0.14, 0.17); gs.lineTo(0.14, 0.29);
  gs.absarc(0, 0.29, 0.14, 0, PI, false); gs.lineTo(-0.14, 0.17);
  const gGeo = new THREE.ShapeGeometry(gs, 32);
  gGeo.computeBoundingBox();
  const bb = gGeo.boundingBox;
  const uv = gGeo.attributes.uv, pos = gGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  const grille = mesh(gGeo, M.cloth, false, true);
  grille.position.set(0, 0.042, front + 0.001); g.add(grille);
  // rim as a brass outline following the arch
  const rimPts = [];
  rimPts.push(V(-0.14, 0.17, 0), V(-0.14, 0.29, 0));
  for (let i = 0; i <= 24; i++) { const a = PI - (i / 24) * PI; rimPts.push(V(Math.cos(a) * 0.14, 0.29 + Math.sin(a) * 0.14, 0)); }
  rimPts.push(V(0.14, 0.17, 0), V(-0.14, 0.17, 0));
  const rim = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true, 'catmullrom', 0.05), 100, 0.007, 6, true), M.brassDark);
  rim.position.set(0, 0.042, front + 0.002); g.add(rim);
  // dial
  const dialBezel = mesh(rbox(0.23, 0.066, 0.01, 0.004), M.brass);
  dialBezel.position.set(0, 0.145, front); g.add(dialBezel);
  const dialMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffa040, emissiveMap: T.dial, emissiveIntensity: 1.4, roughness: 0.3 });
  const dial = mesh(new THREE.PlaneGeometry(0.2, 0.048), dialMat, false, false);
  dial.position.set(0, 0.145, front + 0.0055); g.add(dial);
  // knobs
  const kGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.026, 14);
  kGeo.rotateX(PI / 2);
  for (const x of [-0.155, 0.155]) {
    const k = mesh(kGeo, M.bakelite);
    k.position.set(x, 0.145, front + 0.012); g.add(k);
    const cap = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.004, 12).rotateX(PI / 2), M.brass);
    cap.position.set(x, 0.145, front + 0.026); g.add(cap);
  }
  const light = new THREE.PointLight(0xffa040, 0.15, 1.5, 2);
  light.position.set(0, 0.15, front + 0.12); g.add(light);
  return { group: g, dialMat, light };
}

export function buildOilLamp(M, T) {
  const g = new THREE.Group();
  g.position.set(-1.03, 0.82, -4.58);
  const base = mesh(lathe([[0, 0], [0.075, 0], [0.08, 0.008], [0.072, 0.018], [0.04, 0.032], [0.028, 0.05], [0.024, 0.09], [0.03, 0.1], [0.062, 0.12], [0.076, 0.155], [0.072, 0.19], [0.048, 0.215], [0.032, 0.232], [0.034, 0.24], [0.034, 0.258], [0.047, 0.262], [0.047, 0.274], [0.03, 0.276]], 32), M.brass);
  g.add(base);
  const chimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.12, 0.06), envMap: M.glass.envMap, combine: THREE.AddOperation, reflectivity: 0.25, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const chim = new THREE.Mesh(lathe([[0.032, 0.274], [0.036, 0.29], [0.047, 0.33], [0.05, 0.36], [0.042, 0.4], [0.027, 0.44], [0.025, 0.52], [0.027, 0.53]], 28), chimMat);
  chim.renderOrder = 2;
  g.add(chim);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flame, color: new THREE.Color(3.2, 2.1, 1.0), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flame.position.set(0, 0.312, 0); flame.scale.set(0.024, 0.055, 1);
  flame.renderOrder = 3;
  g.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: new THREE.Color(1.0, 0.55, 0.22), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.22 }));
  halo.position.set(0, 0.32, 0); halo.scale.set(0.3, 0.3, 1); halo.renderOrder = 4;
  g.add(halo);
  const light = new THREE.PointLight(0xffa15a, 6, 0, 2);
  light.position.set(0.0, 0.42, 0.05);
  g.add(light);
  // wick knob: a little brass thumbwheel on the burner
  const knob = new THREE.Group();
  knob.position.set(0.05, 0.262, 0.02);
  const kw = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 14).rotateZ(PI / 2), M.brassDark);
  knob.add(kw);
  const ks = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 6).rotateZ(PI / 2), M.brassDark);
  ks.position.x = -0.014; knob.add(ks);
  for (let i = 0; i < 6; i++) {
    const n = mesh(new THREE.BoxGeometry(0.007, 0.004, 0.004), M.brassDark);
    const a = (i / 6) * PI * 2;
    n.position.set(0, Math.cos(a) * 0.0145, Math.sin(a) * 0.0145); n.rotation.x = a; knob.add(n);
  }
  g.add(knob);
  return { group: g, flame, halo, light, knob };
}

export function buildMug(M, T) {
  const g = new THREE.Group();
  g.position.set(0.36, 0.82, -4.52);
  const enamel = M.enamel.clone();
  const m = mesh(lathe([[0, 0], [0.038, 0], [0.041, 0.006], [0.041, 0.092], [0.044, 0.096], [0.038, 0.096], [0.036, 0.02], [0, 0.02]], 28), enamel);
  g.add(m);
  const rim = mesh(new THREE.TorusGeometry(0.042, 0.003, 6, 28), new THREE.MeshStandardMaterial({ color: 0x1b2a40, roughness: 0.4 }));
  rim.rotation.x = PI / 2; rim.position.y = 0.095; g.add(rim);
  const coffee = mesh(new THREE.CircleGeometry(0.037, 24), new THREE.MeshStandardMaterial({ color: 0x1a0d06, roughness: 0.15 }), false, false);
  coffee.rotation.x = -PI / 2; coffee.position.y = 0.078; g.add(coffee);
  const h = mesh(new THREE.TorusGeometry(0.026, 0.0065, 8, 18, PI * 1.3), enamel);
  h.position.set(0.045, 0.05, 0); h.rotation.z = -PI * 0.65; g.add(h);
  const steam = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xd8d4cc, transparent: true, opacity: 0, depthWrite: false }));
    s.userData.ph = i / 4;
    s.renderOrder = 5;
    g.add(s); steam.push(s);
  }
  return { group: g, steam, coffee, enamel, steamK: 1 };
}

// ------------------------------------------------------------------ telescope
export function buildTelescope(M) {
  const g = new THREE.Group();
  g.position.set(1.4, 0, -3.6);
  const apex = V(0, 1.02, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    const foot = V(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    g.add(rod(foot, apex, 0.02, M.wood, 8, 0.026));
    const cap = mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.05, 10), M.brass);
    cap.position.copy(foot).lerp(apex, 0.025); g.add(cap);
    // spreader
    const mid = foot.clone().lerp(apex, 0.38);
    g.add(rod(V(0, mid.y, 0), mid, 0.007, M.brassDark, 6));
  }
  const head = mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.06, 20), M.brassDark);
  head.position.y = 1.04; g.add(head);
  for (const s of [-1, 1]) {
    const f = mesh(rbox(0.02, 0.14, 0.05, 0.006), M.brassDark);
    f.position.set(s * 0.07, 1.12, 0); g.add(f);
  }
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.15, 0);
  pivot.rotation.order = 'YXZ';
  pivot.rotation.set(0.42, 0.32, 0);
  g.add(pivot);
  const prof = [[0.0, -0.64], [0.016, -0.64], [0.018, -0.62], [0.018, -0.52], [0.026, -0.51], [0.026, -0.42], [0.034, -0.41], [0.034, -0.31], [0.05, -0.3], [0.05, -0.28], [0.045, -0.27], [0.045, -0.02], [0.052, -0.015], [0.052, 0.025], [0.045, 0.03], [0.045, 0.36], [0.058, 0.37], [0.062, 0.42], [0.058, 0.43], [0.058, 0.73], [0.065, 0.74], [0.065, 0.78], [0.052, 0.78], [0.052, 0.72]];
  const tubeGeo = lathe(prof, 36);
  tubeGeo.rotateX(-PI / 2);
  const tube = mesh(tubeGeo, M.brass);
  pivot.add(tube);
  const lens = mesh(new THREE.CircleGeometry(0.052, 32), M.darkGlass, false, false);
  lens.position.z = -0.72; pivot.add(lens);
  const knobGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.12, 12);
  knobGeo.rotateZ(PI / 2);
  const knob = mesh(knobGeo, M.brassDark);
  knob.position.set(0, -0.02, 0.36); pivot.add(knob);
  const finder = mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.26, 12).rotateX(PI / 2), M.brassDark);
  finder.position.set(0, 0.085, -0.1); pivot.add(finder);
  for (const z of [-0.18, -0.02]) { const p = mesh(new THREE.BoxGeometry(0.01, 0.04, 0.012), M.brassDark); p.position.set(0, 0.06, z); pivot.add(p); }
  const clamp = mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 24), M.brassDark);
  clamp.position.z = 0.0; pivot.add(clamp);
  return g;
}

// ------------------------------------------------------------------ signal lamp
export function buildSignalLamp(M, T) {
  const g = new THREE.Group();
  g.position.set(-1.45, 0, -3.72);
  const crate = mesh(rbox(0.62, 0.5, 0.5, 0.012), M.crate);
  crate.position.y = 0.25; crate.rotation.y = 0.25; g.add(crate);
  const L = new THREE.Group();
  L.position.y = 0.5;
  L.rotation.y = -0.165;
  L.scale.setScalar(1.15);
  g.add(L);
  const plate = mesh(rbox(0.28, 0.025, 0.24, 0.006), M.iron);
  plate.position.y = 0.0125; L.add(plate);
  for (const s of [-1, 1]) {
    const y = mesh(rbox(0.016, 0.22, 0.08, 0.005), M.iron);
    y.position.set(s * 0.175, 0.12, 0); L.add(y);
    const k = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14).rotateZ(PI / 2), M.brass);
    k.position.set(s * 0.19, 0.2, 0); L.add(k);
  }
  const B = new THREE.Group();
  B.position.y = 0.2; B.rotation.x = 0.2;
  L.add(B);
  const bodyGeo = lathe([[0, -0.2], [0.1, -0.2], [0.115, -0.19], [0.12, -0.16], [0.148, -0.15], [0.153, -0.13], [0.15, -0.12], [0.15, 0.13], [0.16, 0.14], [0.166, 0.17], [0.16, 0.185], [0.146, 0.185], [0.146, 0.17]], 36);
  bodyGeo.rotateX(-PI / 2);
  const body = mesh(bodyGeo, M.brass);
  B.add(body);
  const band = mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.12, 36, 1, true).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d2a24, roughness: 0.55, metalness: 0.4, envMap: M.brass.envMap, envMapIntensity: 0.5 }));
  band.position.z = 0.02; B.add(band);
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x1a1208, emissive: 0xffc070, emissiveMap: T.lens, emissiveIntensity: 0.35, roughness: 0.1, envMap: M.brass.envMap, envMapIntensity: 1.2 });
  const lens = mesh(new THREE.CircleGeometry(0.146, 40), lensMat, false, false);
  lens.rotation.y = PI; lens.position.z = -0.172; B.add(lens);
  // shutter slats
  const slats = [];
  for (let i = 0; i < 5; i++) {
    const y = -0.104 + i * 0.052;
    const half = Math.sqrt(Math.max(0, 0.15 * 0.15 - Math.min(0.15, Math.abs(y) + 0.02) ** 2)) + 0.012;
    const piv = new THREE.Group();
    piv.position.set(0, y, -0.2);
    const sl = mesh(new THREE.BoxGeometry(half * 2, 0.054, 0.005), M.iron);
    piv.add(sl);
    B.add(piv); slats.push(piv);
  }
  // shutter frame + lever
  const ring = mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 40), M.brassDark);
  ring.position.z = -0.195; B.add(ring);
  const lever = mesh(rbox(0.02, 0.02, 0.16, 0.005), M.brassDark);
  lever.position.set(0.17, 0.08, -0.12); lever.rotation.x = -0.3; B.add(lever);
  const handle = mesh(new THREE.TorusGeometry(0.09, 0.011, 8, 24, PI), M.brassDark);
  handle.rotation.y = PI / 2; handle.position.set(0, 0.15, 0); B.add(handle);
  const vent = mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.06, 16), M.brassDark);
  vent.position.set(0, 0.17, 0.1); B.add(vent);
  const ventCap = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 16), M.brassDark);
  ventCap.position.set(0, 0.205, 0.1); B.add(ventCap);
  // light + volumetric shaft
  const light = new THREE.PointLight(0xffc888, 0, 0, 2);
  light.position.set(0, 0, -0.35); B.add(light);
  const coneLen = 2.4;
  const coneGeo = new THREE.CylinderGeometry(0.13, 0.42, coneLen, 32, 1, true);
  coneGeo.translate(0, -coneLen / 2, 0);
  coneGeo.rotateX(PI / 2);
  // cylinder top (y=0 after translate is the narrow end) now at z=0, wide end toward -z
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uI; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(abs(dot(vN, vV)), 2.0); float a = uI * pow(vUv.y, 1.5) * smoothstep(0.0, 0.25, vUv.y) * (0.3 + f) * 0.45;
        gl_FragColor = vec4(vec3(1.0,0.8,0.55)*a, 1.0); }`,
  });
  const shaft = new THREE.Mesh(coneGeo, shaftMat);
  shaft.position.z = -0.19; shaft.renderOrder = 6; shaft.visible = false;
  B.add(shaft);
  const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: new THREE.Color(1.0, 0.75, 0.45), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  glowS.position.z = -0.24; glowS.scale.set(0.9, 0.9, 1); glowS.renderOrder = 7;
  B.add(glowS);
  return { group: g, lensMat, slats, light, shaft, shaftMat, glowS, head: B };
}
