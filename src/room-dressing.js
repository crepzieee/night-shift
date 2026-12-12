// Set dressing for the watch room: stove corner, oilskin coat, rope coil, photos, hanging lantern, cobweb.
// Everything static is merged per material at the end to keep draw calls down.
import * as THREE from 'three';
import { mergeStatic } from './room-merge.js';
import { onWall } from './room-toys.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
function rod(a, b, r, mat, seg = 8) {
  const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}
function tubeUV(geo, len, per) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (len / per));
  return geo;
}

export function buildDressing(M, T, TT, env, lowPower) {
  const root = new THREE.Group();
  const copper = new THREE.MeshStandardMaterial({ color: 0xb4683a, metalness: 0.9, roughness: 0.38, envMap: env, envMapIntensity: 0.9 });
  const oilskin = new THREE.MeshStandardMaterial({ color: 0xd19a1c, roughness: 0.42, envMap: env, envMapIntensity: 0.5 });
  const ropeMat = new THREE.MeshStandardMaterial({ map: TT.rope, roughness: 0.95, color: 0xfff0d0 });

  // ------------------------------------------------------------ pot-bellied stove + kettle + pipe
  const stove = new THREE.Group();
  stove.position.set(-2.9, 0, -4.05);
  stove.rotation.y = 0.38;
  root.add(stove);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + PI / 4;
    const l = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.14, 8), M.iron);
    l.position.set(Math.cos(a) * 0.17, 0.07, Math.sin(a) * 0.17); stove.add(l);
  }
  const belly = mesh(lathe([[0, 0.12], [0.19, 0.12], [0.215, 0.15], [0.215, 0.19], [0.25, 0.27], [0.27, 0.4], [0.262, 0.55], [0.23, 0.66], [0.2, 0.7], [0.215, 0.72], [0.215, 0.76], [0.25, 0.77], [0.25, 0.8], [0, 0.8]], 28), M.iron);
  stove.add(belly);
  const band = mesh(new THREE.TorusGeometry(0.272, 0.012, 6, 32), M.brassDark);
  band.rotation.x = PI / 2; band.position.y = 0.42; stove.add(band);
  const door = mesh(new THREE.BoxGeometry(0.17, 0.13, 0.03), M.iron);
  door.position.set(0, 0.42, 0.26); stove.add(door);
  const knob = mesh(new THREE.SphereGeometry(0.014, 8, 6), M.brass);
  knob.position.set(0.07, 0.42, 0.28); stove.add(knob);
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x110804, emissive: 0xff6a1c, emissiveIntensity: 2.4, roughness: 0.9 });
  const gr = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.BoxGeometry(0.022, 0.07, 0.01);
    s.translate(-0.05 + i * 0.033, 0.42, 0.277);
    gr.push(s);
  }
  const grate = mesh(mergeG(gr), grateMat, false, false);
  stove.add(grate);
  // ash lip
  const lip = mesh(new THREE.BoxGeometry(0.22, 0.02, 0.08), M.iron);
  lip.position.set(0, 0.2, 0.25); stove.add(lip);
  // kettle on top
  const kettle = new THREE.Group();
  kettle.position.set(0.02, 0.8, 0.02);
  stove.add(kettle);
  kettle.add(mesh(lathe([[0, 0], [0.09, 0], [0.105, 0.03], [0.108, 0.07], [0.09, 0.11], [0.05, 0.13], [0.03, 0.135], [0.03, 0.145], [0, 0.15]], 24), copper));
  const spout = mesh(new THREE.CylinderGeometry(0.009, 0.018, 0.11, 10), copper);
  spout.position.set(0.12, 0.08, 0); spout.rotation.z = -0.9; kettle.add(spout);
  const handle = mesh(new THREE.TorusGeometry(0.06, 0.007, 6, 16, PI), M.iron);
  handle.position.y = 0.13; kettle.add(handle);
  // pipe: up, elbow, into the wall
  const pTop = V(-2.9, 3.05, -4.05);
  root.add(rod(V(-2.9, 0.8, -4.05), pTop, 0.065, M.iron, 14));
  const wallPt = V(-2.9, 0, -4.05).normalize().multiplyScalar(5.95).setY(3.05);
  root.add(rod(pTop, wallPt, 0.065, M.iron, 14));
  const elbow = mesh(new THREE.SphereGeometry(0.068, 14, 10), M.iron);
  elbow.position.copy(pTop); root.add(elbow);
  for (const y of [1.6, 2.4]) {
    const c = mesh(new THREE.TorusGeometry(0.068, 0.008, 6, 20), M.iron);
    c.rotation.x = PI / 2; c.position.set(-2.9, y, -4.05); root.add(c);
  }
  const collar = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 20).rotateX(PI / 2), M.iron);
  collar.position.copy(wallPt).multiplyScalar(0.995); collar.lookAt(0, 3.05, 0); collar.rotateX(PI / 2); root.add(collar);
  // coal scuttle
  const scut = mesh(lathe([[0, 0], [0.11, 0], [0.13, 0.2], [0.12, 0.21], [0.11, 0.02], [0, 0.02]], 20), M.iron);
  scut.position.set(-2.38, 0, -4.1); scut.rotation.z = 0.06; root.add(scut);
  const coal = mesh(new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.6, flatShading: true }));
  coal.scale.set(1.1, 0.5, 1.1); coal.position.set(-2.38, 0.19, -4.1); root.add(coal);
  // warm glow on the floor in front of the stove
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: T.glow, color: new THREE.Color(0.55, 0.22, 0.06), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  floorGlow.rotation.x = -PI / 2;
  floorGlow.position.set(-2.9 + Math.sin(0.38) * 0.42, 0.012, -4.05 + Math.cos(0.38) * 0.42);
  floorGlow.renderOrder = 1;
  root.add(floorGlow);
  // steam puff sprite for the kettle (used when the mug gets refilled)
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xe8e4dc, transparent: true, opacity: 0, depthWrite: false }));
  puff.renderOrder = 5;
  kettle.add(puff);

  // ------------------------------------------------------------ oilskin coat + sou'wester on a peg
  const coat = new THREE.Group();
  onWall(coat, 0.84, 1.98, 5.97);
  root.add(coat);
  const peg = mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.12, 8).rotateX(PI / 2), M.woodDark);
  peg.position.set(0, 0, 0.06); peg.rotation.x = -0.25; coat.add(peg);
  const pegBoard = mesh(new THREE.BoxGeometry(0.5, 0.07, 0.025), M.woodDark);
  pegBoard.position.set(0.1, 0, 0.012); coat.add(pegBoard);
  const peg2 = peg.clone(); peg2.position.x = 0.28; coat.add(peg2);
  const body = lathe([[0.03, 0.0], [0.1, -0.03], [0.17, -0.08], [0.2, -0.16], [0.2, -0.4], [0.215, -0.7], [0.245, -0.98], [0.24, -1.02]], 28);
  {
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const fold = 1 + 0.07 * Math.sin(a * 7 + y * 3) * Math.min(1, -y * 1.6);
      p.setXYZ(i, x * fold, y, z * fold * 0.42 + 0.11);
    }
    body.computeVertexNormals();
  }
  const cb = mesh(body, oilskin);
  cb.position.set(0, -0.02, 0); coat.add(cb);
  for (const s of [-1, 1]) {
    const sl = mesh(new THREE.CylinderGeometry(0.05, 0.068, 0.64, 12), oilskin);
    sl.position.set(s * 0.185, -0.45, 0.13); sl.rotation.z = s * 0.06; sl.rotation.x = 0.05; coat.add(sl);
    const cuff = mesh(new THREE.CylinderGeometry(0.069, 0.069, 0.04, 12), oilskin);
    cuff.position.set(s * 0.205, -0.76, 0.145); coat.add(cuff);
  }
  const hood = mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, PI * 2, 0, PI * 0.6), oilskin);
  hood.scale.set(1, 0.7, 0.55); hood.position.set(0, -0.06, 0.06); hood.rotation.x = 0.5; coat.add(hood);
  for (let i = 0; i < 4; i++) {
    const bt = mesh(new THREE.SphereGeometry(0.011, 8, 6), M.iron);
    bt.position.set(0.012, -0.22 - i * 0.17, 0.11 + 0.205 * 0.42 + 0.004 + i * 0.004); coat.add(bt);
  }
  // sou'wester on the second peg
  const hat = new THREE.Group();
  hat.position.set(0.28, 0.02, 0.1); hat.rotation.set(0.5, 0, 0.15);
  coat.add(hat);
  const crown = mesh(new THREE.SphereGeometry(0.1, 16, 10, 0, PI * 2, 0, PI * 0.5), oilskin);
  crown.scale.set(1, 0.85, 1.05); hat.add(crown);
  const brim = mesh(lathe([[0.09, 0.0], [0.15, -0.02], [0.17, -0.045], [0.165, -0.05], [0.145, -0.03], [0.09, -0.01]], 24), oilskin);
  brim.scale.set(1, 1, 1.25); brim.position.z = -0.03; hat.add(brim);

  // ------------------------------------------------------------ rope coil on the floor
  {
    const pts = [];
    const turns = 3.2, N = 220;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = t * turns * PI * 2;
      const layer = Math.floor(t * turns);
      const r = 0.21 - layer * 0.012 + Math.sin(a * 3) * 0.006;
      pts.push(V(Math.cos(a) * r, 0.024 + t * turns * 0.04, Math.sin(a) * r));
    }
    // the loose end slides off and away across the floor
    const last = pts[pts.length - 1];
    pts.push(V(last.x + 0.07, 0.1, last.z + 0.1), V(last.x + 0.16, 0.03, last.z + 0.2), V(last.x + 0.3, 0.022, last.z + 0.24));
    const curve = new THREE.CatmullRomCurve3(pts);
    const len = curve.getLength();
    const g = tubeUV(new THREE.TubeGeometry(curve, 360, 0.022, 7, false), len, 0.09);
    const rope = mesh(g, ropeMat);
    rope.position.set(-0.95, 0, -1.65);
    rope.rotation.y = 0.6;
    root.add(rope);
  }

  // ------------------------------------------------------------ sea boots kicked off near the rug (fills the bottom of a portrait frame)
  {
    const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, envMap: env, envMapIntensity: 0.8 });
    const col = (geo, hex) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    };
    const boot = (mat4) => {
      const parts = [
        col(xfG(new THREE.CylinderGeometry(0.06, 0.055, 0.3, 16), [0, 0.2, -0.01]), 0x2c3d30),
        col(xfG(new THREE.CylinderGeometry(0.067, 0.065, 0.06, 16), [0, 0.33, -0.01]), 0x9a7a4c),
        col(xfG(new THREE.CylinderGeometry(0.052, 0.052, 0.004, 16), [0, 0.361, -0.01]), 0x0c0d0b),
        col(xfG(new THREE.CapsuleGeometry(0.052, 0.12, 6, 14).rotateX(PI / 2).scale(1, 0.85, 1), [0, 0.052, 0.05]), 0x2c3d30),
        col(xfG(new THREE.BoxGeometry(0.112, 0.022, 0.25), [0, 0.011, 0.045]), 0x14110e),
      ];
      return parts.map((g) => g.applyMatrix4(mat4));
    };
    const m4 = (p, r) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), V(1, 1, 1));
    const bg = [...boot(m4([-0.5, 0, -0.95], [0, -PI / 2 + 0.35, 0])), ...boot(m4([-0.31, 0, -0.8], [0, -PI / 2 - 0.2, -0.05]))];
    root.add(mesh(mergeG(bg, true), rubber, !lowPower, true));
  }

  // ------------------------------------------------------------ lobster pot, close to the camera: only a portrait frame reaches it
  {
    const parts = [];
    const L = 0.52, Wd = 0.34, R = 0.16;
    parts.push(xfG(new THREE.BoxGeometry(L, 0.03, Wd), [0, 0.015, 0]));
    for (const x of [-L / 2 + 0.02, 0, L / 2 - 0.02]) {
      const hoop = new THREE.TorusGeometry(R, 0.009, 5, 14, PI);
      hoop.rotateY(PI / 2); hoop.translate(x, 0.03, 0);
      parts.push(hoop);
    }
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * PI;
      const sl = new THREE.BoxGeometry(L, 0.01, 0.022);
      sl.rotateX(-a + PI / 2);
      sl.translate(0, 0.03 + Math.sin(a) * R, Math.cos(a) * R);
      parts.push(sl);
    }
    const pot = mesh(mergeG(parts), M.wood);
    pot.position.set(-0.5, 0, -0.08); pot.rotation.y = 0.35;
    root.add(pot);
  }

  // ------------------------------------------------------------ framed photographs (right of the window)
  if (!lowPower) {
    const photoMat = new THREE.MeshStandardMaterial({ map: TT.photos, roughness: 0.6 });
    const frames = [];
    // right of the cottage door (a = -0.52), so the door has the wall to itself
    const pics = [[-0.79, 1.98, 0, 0.21, 0.29, 0.03], [-0.84, 1.62, 2, 0.24, 0.18, -0.02], [-0.9, 1.92, 1, 0.17, 0.23, 0.02]];
    const pg = [];
    for (const [a, y, cell, w, h, rz] of pics) {
      const f = new THREE.Group(); onWall(f, a, y, 5.975); f.rotation.z = rz; root.add(f);
      const fr = mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.02), M.woodDark, false, true);
      fr.position.z = 0.01; f.add(fr); frames.push(fr);
      const pl = new THREE.PlaneGeometry(w, h);
      // atlas cell: 160x240 at x 6 + cell*168, y 8 inside 512x256; crop to the frame's aspect
      const u0 = (6 + cell * 168) / 512, u1 = (166 + cell * 168) / 512;
      const asp = w / h, cellAsp = 160 / 240;
      let v0 = 1 - 248 / 256, v1 = 1 - 8 / 256;
      if (asp > cellAsp) { const keep = (cellAsp / asp) * (v1 - v0); const mid = (v0 + v1) / 2; v0 = mid - keep / 2; v1 = mid + keep / 2; }
      const uv = pl.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      f.updateMatrixWorld(true);
      pl.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0.0215));
      pl.applyMatrix4(f.matrixWorld);
      pg.push(pl);
    }
    const photos = mesh(mergeG(pg), photoMat, false, true);
    root.add(photos);
  }

  // ------------------------------------------------------------ hanging storm lantern (unlit) from a beam
  if (!lowPower) {
    const L = new THREE.Group();
    L.position.set(-1.62, 3.38, -2.55);
    root.add(L);
    L.add(rod(V(0, 0.24, 0), V(0, 1.0, 0), 0.006, M.iron, 5));
    L.add(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12), M.iron)).children.at(-1).position.set(0, 0.25, 0);
    L.add(mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.03, 16), M.brassDark)).children.at(-1).position.set(0, -0.01, 0);
    L.add(mesh(new THREE.ConeGeometry(0.075, 0.08, 16), M.brassDark)).children.at(-1).position.set(0, 0.2, 0);
    L.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 10), M.brassDark)).children.at(-1).position.set(0, 0.25, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      L.add(rod(V(Math.cos(a) * 0.07, 0.0, Math.sin(a) * 0.07), V(Math.cos(a) * 0.07, 0.17, Math.sin(a) * 0.07), 0.004, M.iron, 4));
    }
    const globe = mesh(lathe([[0.03, 0.005], [0.055, 0.04], [0.06, 0.09], [0.05, 0.14], [0.03, 0.165]], 16), M.glass, false, false);
    globe.userData.noMerge = true;
    L.add(globe);
  }

  // ------------------------------------------------------------ fishing net with glass floats, slung under the ceiling
  {
    const W = 2.6, Hh = 1.1, x0 = -0.25, z0 = -2.15;
    const geo = new THREE.PlaneGeometry(W, Hh, 26, 10);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    const sagAt = (u, v) => 0.5 * Math.sin(PI * u) * (0.55 + 0.45 * Math.sin(PI * v)) + 0.08 * Math.sin(u * 9 + v * 4) * Math.sin(PI * u);
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      p.setXYZ(i, x0 + (u - 0.5) * W, 4.38 - sagAt(u, v), z0 + (v - 0.5) * Hh);
      uv.setXY(i, u * 7, v * 3);
    }
    geo.computeVertexNormals();
    const netMat = new THREE.MeshStandardMaterial({ map: TT.net, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95, color: 0xcfc2a2 });
    const netM = mesh(geo, netMat, !lowPower, false);
    root.add(netM);
    const floatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1, envMap: env, envMapIntensity: 1.3 });
    const fl = [];
    for (const [u, v, r, col] of [[0.32, 0.4, 0.075, 0x2f8a5a], [0.5, 0.62, 0.09, 0x3a6aa8], [0.66, 0.35, 0.07, 0xc08a2a], [0.44, 0.22, 0.06, 0x5fae9e]]) {
      const sg = new THREE.SphereGeometry(r, 16, 12).toNonIndexed();
      sg.translate(x0 + (u - 0.5) * W, 4.38 - sagAt(u, v) - r * 0.85, z0 + (v - 0.5) * Hh);
      const cc = new THREE.Color(col), n = sg.attributes.position.count, ca = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { ca[i * 3] = cc.r; ca[i * 3 + 1] = cc.g; ca[i * 3 + 2] = cc.b; }
      sg.setAttribute('color', new THREE.BufferAttribute(ca, 3));
      fl.push(sg);
    }
    const floats = mesh(mergeG(fl, true), floatMat, !lowPower, false);
    root.add(floats);
  }

  // ------------------------------------------------------------ cobweb in the top-left corner of the window reveal
  if (!lowPower) {
    const web = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: TT.cobweb, color: new THREE.Color(0.5, 0.55, 0.62), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    web.position.set(-1.935 + 0.25, 3.1 - 0.25, -5.66);
    web.renderOrder = 3;
    root.add(web);
  }

  if (lowPower) root.traverse((m) => { if (m.isMesh && m !== root) m.castShadow = false; });
  mergeStatic(root, [kettle]);
  mergeStatic(kettle, [puff]);
  mergeStatic(stove, [kettle]);

  // ------------------------------------------------------------ animation
  let puffT = 99;
  function update(dt, t, lampK = 1) {
    const fl = 0.8 + 0.12 * Math.sin(t * 7.1) + 0.08 * Math.sin(t * 13.7 + 1) + 0.05 * Math.sin(t * 29.3);
    grateMat.emissiveIntensity = 2.2 * fl;
    floorGlow.material.opacity = (0.75 + 0.25 * fl) * (1.15 - lampK * 0.35);
    puffT += dt;
    if (puffT < 2.4) {
      const k = puffT / 2.4;
      puff.position.set(0.12 + k * 0.1, 0.15 + k * 0.35, 0);
      const s = 0.06 + k * 0.3;
      puff.scale.set(s, s * 1.2, 1);
      puff.material.opacity = 0.35 * Math.sin(Math.min(1, k * 1.3) * PI);
    } else puff.material.opacity = 0;
  }
  function kettlePuff(sound) {
    puffT = 0;
    kettleWhistle(sound);
  }
  return { group: root, update, kettlePuff };
}

function xfG(geo, p) { geo.translate(...p); return geo; }

function mergeG(geos, withColor = false) {
  // local tiny merge that tolerates mixed index state
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = list.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (withColor) {
    const col = new Float32Array(total * 3); let k = 0;
    for (const g of list) { col.set(g.attributes.color.array, k * 3); k += g.attributes.position.count; }
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  return out;
}

function kettleWhistle(sound) {
  try {
    if (!sound || !sound.on || !sound.ctx || !sound.bus) return;
    const ctx = sound.ctx, t = ctx.currentTime + 0.3;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1300, t);
    o.frequency.linearRampToValueAtTime(1850, t + 0.8);
    o.frequency.setValueAtTime(1850, t + 1.6);
    o.frequency.linearRampToValueAtTime(1500, t + 1.9);
    const vib = ctx.createOscillator(); vib.frequency.value = 7;
    const vg = ctx.createGain(); vg.gain.value = 18;
    vib.connect(vg).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.6);
    g.gain.setValueAtTime(0.05, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.95);
    o.connect(g).connect(sound.bus);
    if (sound.reverb) { const s = ctx.createGain(); s.gain.value = 0.2; g.connect(s).connect(sound.reverb); }
    o.start(t); vib.start(t); o.stop(t + 2); vib.stop(t + 2);
  } catch (e) { /* ignore */ }
}
