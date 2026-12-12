// In-room toys: small, satisfying pokes (no panels). See CONTRACT2.md "Room keys".
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStatic } from './room-merge.js';
import { sfxBell, sfxPurr, sfxMeow, sfxSip, sfxTink, sfxTap, sfxTicks, sfxBottle, sfxWick } from './room-sfx.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
// random pick that never repeats the previous choice for the same list
const lastPick = new WeakMap();
const pick = (arr) => {
  let i = Math.floor(Math.random() * arr.length);
  if (arr.length > 1 && i === lastPick.get(arr)) i = (i + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
  lastPick.set(arr, i);
  return arr[i];
};
const CAT_LINES = ['Biscuit. Ship\'s cat.', 'Purring, technically on duty', 'Off watch. Do not disturb.', 'She allows it'];
const BOTTLE_LINES = ['Rough seas in there', 'She\'s holding up', 'Nobody knows how it got in', 'All hands, very small hands'];

function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
// place a group on the curved wall; a = angle offset from the window (positive = left)
export function onWall(o, a, y, r = 6) {
  o.position.set(-Math.sin(a) * r, y, -Math.cos(a) * r);
  o.rotation.y = a;
  return o;
}
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// geometry helpers for single-material parts that pick colour from a swatch of the texture
function uvFill(geo, u, v) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return geo;
}
function xf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s));
  return geo.applyMatrix4(m);
}
function colored(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return geo.index ? geo.toNonIndexed() : geo;
}
const merge = (geos) => mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);

// swatch UVs in the tabby texture
const SW = { cream: [0.5, 0.035], pink: [0.04, 0.035], dark: [0.96, 0.035], amber: [0.89, 0.035] };
// sphere with its poles on the x axis (the spine), UVs squeezed above the swatch row
function furSphere(ws = 20, hs = 14) {
  const geo = new THREE.SphereGeometry(1, ws, hs);
  geo.rotateZ(-PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 0.12 + uv.getY(i) * 0.86);
  return geo;
}

// ====================================================================== the cat
// A curled sleeping cat seen from above-front: one swept, tapering body arc (haunch at the back, spine on the
// outside of the curl), head tucked on its front paws facing the room, tail wrapped round to the nose.
function curlBody(R, th0, th1, prof, NS = 40, NR = 18, sy = 0.8) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, th = th0 + (th1 - th0) * s;
    const O = V(Math.cos(th), 0, Math.sin(th));
    const r = prof(s);
    const cx = O.x * R, cz = O.z * R, cy = r * sy * 0.96;
    for (let j = 0; j <= NR; j++) {
      const ph = PI + (j / NR) * PI * 2; // seam on the belly (inside of the curl)
      const c = Math.cos(ph), sn = Math.sin(ph);
      pos.push(cx + O.x * c * r, cy + sn * r * sy, cz + O.z * c * r);
      const n = V(O.x * c / 1, sn / sy, O.z * c / 1).normalize();
      nor.push(n.x, n.y, n.z);
      uv.push(ph / (PI * 2), 0.12 + s * 0.86);
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) {
    const a = i * (NR + 1) + j, b = a + NR + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function buildCat(TT) {
  const mat = new THREE.MeshStandardMaterial({ map: TT.tabby, roughness: 0.85, color: new THREE.Color(1.12, 1.08, 1.05), emissiveMap: TT.tabby, emissive: new THREE.Color(0.07, 0.06, 0.06) });
  const g = new THREE.Group();
  const sph = (r, ws = 18, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
  const cap = (s, a, b) => Math.sqrt(Math.max(0, 1 - Math.pow(1 - clamp01(s / a), 2))) * Math.sqrt(Math.max(0, 1 - Math.pow(1 - clamp01((1 - s) / b), 2)));
  // haunch (s=0) is the fattest, shoulders (s=1) slimmer; ends rounded off
  const prof = (s) => (0.094 - 0.026 * s + 0.01 * Math.sin(s * PI)) * Math.max(0.02, cap(s, 0.24, 0.16));
  const TH0 = PI * 1.12, TH1 = PI * 2.36;
  const body = merge([
    curlBody(0.1, TH0, TH1, prof),
    // front paws, tucked under the chin
    uvFill(xf(sph(1, 10, 8), { p: [0.005, 0.016, 0.175], s: [0.032, 0.017, 0.045], r: [0, -0.5, 0] }), ...SW.cream),
    uvFill(xf(sph(1, 10, 8), { p: [0.062, 0.016, 0.16], s: [0.032, 0.017, 0.045], r: [0, -0.2, 0] }), ...SW.cream),
    // white chest bib peeking out under the head
    uvFill(xf(sph(1, 12, 8), { p: [0.05, 0.05, 0.11], s: [0.05, 0.04, 0.04] }), ...SW.cream),
  ]);
  const bodyM = mesh(body, mat);
  g.add(bodyM);

  // head on a neck pivot (at the shoulders) so it can lift
  const neck = new THREE.Group();
  const NECK = { x: 0.05, y: 0.066, z: 0.1, rx: 0.02, ry: -0.5, rz: 0.1 };
  neck.position.set(NECK.x, NECK.y, NECK.z);
  neck.rotation.set(NECK.rx, NECK.ry, NECK.rz);
  g.add(neck);
  const HO = V(-0.005, 0.0, 0.055); // head centre relative to the neck pivot
  const hp = (x, y, z) => [HO.x + x, HO.y + y, HO.z + z];
  const headGeo = merge([
    xf(furSphere(18, 14), { p: hp(0, 0, 0), s: [0.072, 0.064, 0.068], r: [0, PI / 2, 0] }),
    // cheeks
    ...[-1, 1].map((s) => xf(furSphere(10, 8), { p: hp(s * 0.03, -0.018, 0.022), s: [0.036, 0.032, 0.036] })),
    uvFill(xf(sph(0.03, 12, 8), { p: hp(0, -0.022, 0.05), s: [1.2, 0.72, 0.8] }), ...SW.cream),
    uvFill(xf(sph(0.009, 8, 6), { p: hp(0, -0.008, 0.073), s: [1.25, 0.8, 0.8] }), ...SW.pink),
    // closed eyes: dark crescents
    ...[-1, 1].map((s) => uvFill(xf(new THREE.TorusGeometry(0.011, 0.0028, 4, 10, PI), { p: hp(s * 0.026, 0.012, 0.059), r: [0.25, s * 0.42, PI] }), ...SW.dark)),
  ]);
  const head = mesh(headGeo, mat);
  neck.add(head);
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(...hp(s * 0.036, 0.044, -0.006));
    e.rotation.set(-0.18, 0, -s * 0.34);
    const eg = merge([
      xf(new THREE.ConeGeometry(0.03, 0.058, 4), { p: [0, 0.026, 0], r: [0, PI / 4, 0], s: [1, 1, 0.5] }),
      uvFill(xf(new THREE.ConeGeometry(0.019, 0.04, 4), { p: [0, 0.02, 0.01], r: [0, PI / 4, 0], s: [1, 1, 0.28] }), ...SW.pink),
    ]);
    e.add(mesh(eg, mat));
    e.userData.base = e.rotation.z;
    e.userData.baseX = e.rotation.x;
    neck.add(e);
    return e;
  });
  const eyesOpen = new THREE.Group();
  eyesOpen.position.set(...hp(0, 0.012, 0.058));
  eyesOpen.add(mesh(merge([
    ...[-1, 1].map((s) => uvFill(xf(sph(0.0125, 10, 8), { p: [s * 0.026, 0, 0], s: [1, 1, 0.55] }), ...SW.amber)),
    ...[-1, 1].map((s) => uvFill(xf(new THREE.BoxGeometry(0.0035, 0.018, 0.003), { p: [s * 0.026, 0, 0.0065] }), ...SW.dark)),
  ]), mat, false, false));
  eyesOpen.visible = false;
  neck.add(eyesOpen);

  // tail: tapered tube from the haunch, wrapped round the outside of the curl to the nose; rebuilt while it flicks
  const TS = 30, RS = 8, TR = 0.03;
  const tailPts = (f) => [
    V(-0.1, 0.06, -0.05), V(-0.185, 0.045, -0.02), V(-0.205, 0.035, 0.07), V(-0.165, 0.03, 0.155),
    V(-0.09 - f * 0.01, 0.03 + f * 0.03, 0.205 + f * 0.02), V(-0.015 - f * 0.03, 0.032 + f * 0.085, 0.215 + f * 0.05),
  ];
  const taper = (geo, curve) => {
    const p = geo.attributes.position;
    for (let i = 0; i <= TS; i++) {
      const t = i / TS;
      const c = curve.getPointAt(t);
      const k = (1 - 0.4 * t) * (t > 0.86 ? Math.sqrt(Math.max(0.08, (1 - t) / 0.14)) : 1) * (t < 0.08 ? 0.8 + 2.5 * t : 1);
      for (let j = 0; j <= RS; j++) {
        const idx = i * (RS + 1) + j;
        p.setXYZ(idx, c.x + (p.getX(idx) - c.x) * k, c.y + (p.getY(idx) - c.y) * k, c.z + (p.getZ(idx) - c.z) * k);
      }
    }
    p.needsUpdate = true;
  };
  const curve0 = new THREE.CatmullRomCurve3(tailPts(0));
  const tailGeo = new THREE.TubeGeometry(curve0, TS, TR, RS, false);
  taper(tailGeo, curve0);
  const tailUV = tailGeo.attributes.uv;
  // u along the tail -> rings of stripes; keep it in the striped band of the texture
  for (let i = 0; i < tailUV.count; i++) tailUV.setXY(i, tailUV.getY(i), 0.2 + tailUV.getX(i) * 0.7);
  const tail = mesh(tailGeo, mat);
  g.add(tail);
  const setTail = (f) => {
    const curve = new THREE.CatmullRomCurve3(tailPts(f));
    const tmp = new THREE.TubeGeometry(curve, TS, TR, RS, false);
    tailGeo.attributes.position.array.set(tmp.attributes.position.array);
    tailGeo.attributes.normal.array.set(tmp.attributes.normal.array);
    tailGeo.attributes.normal.needsUpdate = true;
    tmp.dispose();
    taper(tailGeo, curve);
    tailGeo.computeBoundingSphere();
  };

  g.position.set(0.48, 0.0, -1.3);
  g.rotation.y = 0.2;
  g.scale.setScalar(1.12);
  return { group: g, body: bodyM, neck, neckBase: NECK, head, ears, eyesOpen, setTail };
}

// ====================================================================== ship's bell
function buildBell(M, TT) {
  const g = new THREE.Group();
  onWall(g, -0.42, 2.66, 5.99);
  const plate = mesh(new THREE.BoxGeometry(0.08, 0.2, 0.02), M.iron);
  plate.position.set(0, 0.0, 0.01); g.add(plate);
  const arm = mesh(new THREE.BoxGeometry(0.024, 0.03, 0.26), M.iron);
  arm.position.set(0, 0.05, 0.13); g.add(arm);
  const brace = mesh(new THREE.BoxGeometry(0.016, 0.016, 0.2), M.iron);
  brace.position.set(0, -0.02, 0.09); brace.rotation.x = -0.62; g.add(brace);
  const curl = mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16, PI * 1.5), M.iron);
  curl.position.set(0, 0.07, 0.235); curl.rotation.y = PI / 2; g.add(curl);
  // swinging assembly: pivot under the arm end
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.035, 0.24);
  g.add(pivot);
  const shackle = mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), M.brassDark);
  shackle.position.y = -0.01; pivot.add(shackle);
  const prof = [[0, -0.03], [0.028, -0.03], [0.042, -0.038], [0.058, -0.05], [0.07, -0.08], [0.075, -0.13], [0.084, -0.18], [0.1, -0.225], [0.122, -0.258], [0.13, -0.27], [0.124, -0.278], [0.112, -0.268], [0.09, -0.236], [0.072, -0.19], [0.064, -0.12], [0.056, -0.07], [0.04, -0.05], [0, -0.048]];
  const bell = mesh(lathe(prof, 36), M.brass);
  pivot.add(bell);
  const crown = mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.02, 14), M.brassDark);
  crown.position.y = -0.03; pivot.add(crown);
  // clapper + bell rope on their own pivot (they lag the bell)
  const cl = new THREE.Group();
  cl.position.y = -0.05; pivot.add(cl);
  const rodM = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 6), M.iron);
  rodM.position.y = -0.085; cl.add(rodM);
  const ball = mesh(new THREE.SphereGeometry(0.018, 12, 8), M.iron);
  ball.position.y = -0.17; cl.add(ball);
  const ropeMat = new THREE.MeshStandardMaterial({ map: TT.rope, roughness: 0.95, color: 0xe8dcc0 });
  const ropeGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.26, 8, 1, true);
  const uv = ropeGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 6, uv.getX(i));
  const rope = mesh(ropeGeo, ropeMat);
  rope.position.y = -0.31; cl.add(rope);
  const knot = mesh(new THREE.SphereGeometry(0.019, 10, 8), ropeMat);
  knot.scale.set(1, 1.3, 1); knot.position.y = -0.45; cl.add(knot);
  const tassel = mesh(new THREE.ConeGeometry(0.016, 0.05, 8, 1, true), ropeMat);
  tassel.position.y = -0.485; tassel.rotation.x = PI; cl.add(tassel);
  mergeStatic(g, [pivot]);
  mergeStatic(pivot, [cl]);
  mergeStatic(cl);
  return { group: g, pivot, clapper: cl };
}

// ====================================================================== barometer + clock (canvas faces)
function buildDial(M, faceTex, r, depth) {
  const g = new THREE.Group();
  const back = mesh(new THREE.CylinderGeometry(r + 0.025, r + 0.03, depth, 32).rotateX(PI / 2), M.woodDark);
  back.position.z = depth / 2; g.add(back);
  const bez = mesh(new THREE.TorusGeometry(r + 0.004, 0.012, 8, 40), M.brass);
  bez.position.z = depth + 0.004; g.add(bez);
  const face = mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.55, envMapIntensity: 0.3 }), false, true);
  face.position.z = depth + 0.002; g.add(face);
  return { group: g, face };
}

function buildBarometer(M, TT) {
  const g = new THREE.Group();
  onWall(g, 0.47, 1.98, 5.98);
  const d = buildDial(M, TT.baro.map, 0.11, 0.035);
  g.add(d.group);
  const ring = mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 14), M.brass);
  ring.position.set(0, 0.155, 0.02); g.add(ring);
  // little carved finial under the dial
  const fin = mesh(new THREE.ConeGeometry(0.03, 0.06, 12), M.woodDark);
  fin.position.set(0, -0.17, 0.02); fin.rotation.x = PI; g.add(fin);
  mergeStatic(g);
  return { group: g };
}

function buildClock(M, TT) {
  const g = new THREE.Group();
  g.position.set(0, 3.96, -5.94);
  const hang = new THREE.Group();
  hang.position.y = -0.2; // pivot at the nail; the clock hangs below
  g.add(hang);
  const d = buildDial(M, TT.clock.map, 0.175, 0.05);
  d.group.position.y = 0; hang.add(d.group);
  const nail = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6).rotateX(PI / 2), M.iron);
  nail.position.set(0, 0.0, 0.03); g.add(nail);
  mergeStatic(d.group);
  return { group: g, hang };
}

// ====================================================================== ship in a bottle
function buildBottleShip(M, TT, env) {
  const g = new THREE.Group();
  g.position.set(1.36, 0.913, -5.72);
  g.rotation.y = -0.22;
  g.scale.setScalar(1.3);
  const cr = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(0.27, 0.012, 0.075), M.woodDark);
  base.position.y = 0.006; cr.add(base);
  for (const x of [-0.085, 0.085]) {
    const s = mesh(new THREE.BoxGeometry(0.02, 0.035, 0.08), M.wood);
    s.position.set(x, 0.026, 0); cr.add(s);
  }
  g.add(cr);
  mergeStatic(cr);
  const roll = new THREE.Group();
  roll.position.y = 0.012 + 0.058;
  g.add(roll);
  const prof = [[0, 0], [0.052, 0], [0.058, 0.012], [0.058, 0.2], [0.048, 0.232], [0.022, 0.258], [0.017, 0.3], [0.021, 0.306], [0.018, 0.31]];
  const bg = lathe(prof, 28);
  bg.rotateZ(-PI / 2); bg.translate(-0.15, 0, 0);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe6cc, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.26, envMap: env, envMapIntensity: 1.8, depthWrite: false });
  const glass = mesh(bg, glassMat, false, false);
  glass.renderOrder = 2;
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  // painted sea + cork (static inside the rolling bottle)
  const inner = mesh(merge([
    colored(xf(new THREE.SphereGeometry(1, 16, 8), { p: [-0.01, -0.034, 0], s: [0.135, 0.022, 0.042] }), 0x2c5f6c),
    colored(xf(new THREE.SphereGeometry(1, 8, 6), { p: [-0.07, -0.018, 0.012], s: [0.02, 0.008, 0.012] }), 0xdfe8e4),
    colored(xf(new THREE.SphereGeometry(1, 8, 6), { p: [0.05, -0.02, -0.014], s: [0.025, 0.007, 0.01] }), 0xdfe8e4),
    colored(xf(new THREE.CylinderGeometry(0.019, 0.017, 0.03, 10), { p: [0.168, 0, 0], r: [0, 0, PI / 2] }), 0x9a7650),
  ]), vc, false, false);
  roll.add(inner);
  const ship = new THREE.Group();
  ship.position.set(-0.012, -0.016, 0);
  const hull = new THREE.BoxGeometry(0.11, 0.02, 0.028, 6, 1, 1);
  const hp = hull.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i);
    const bow = clamp01((x - 0.015) / 0.04);
    hp.setZ(i, hp.getZ(i) * (1 - bow * 0.9) * (y < 0 ? 0.7 : 1));
    hp.setY(i, y + bow * bow * 0.006);
  }
  hull.computeVertexNormals();
  const mast = (x, h) => colored(xf(new THREE.CylinderGeometry(0.0013, 0.0016, h, 5), { p: [x, 0.01 + h / 2, 0] }), 0x3a2414);
  const sail = (x, y, w, h) => colored(xf(new THREE.PlaneGeometry(w, h, 2, 2), { p: [x, y, 0.001] }), 0xf2ead6);
  const shipGeo = merge([
    colored(hull, 0x2a1a10),
    colored(xf(new THREE.BoxGeometry(0.108, 0.003, 0.03), { p: [0, 0.0105, 0] }), 0xb08a52),
    colored(xf(new THREE.BoxGeometry(0.11, 0.004, 0.029), { p: [0, 0.003, 0] }), 0xe8e0cc),
    mast(-0.025, 0.07), mast(0.018, 0.08),
    sail(-0.025, 0.045, 0.034, 0.022), sail(-0.025, 0.066, 0.026, 0.014),
    sail(0.018, 0.05, 0.036, 0.026), sail(0.018, 0.074, 0.028, 0.016),
    colored(xf(new THREE.CylinderGeometry(0.001, 0.001, 0.04, 4), { p: [0.068, 0.018, 0], r: [0, 0, -1.2] }), 0x3a2414),
    colored(xf(new THREE.PlaneGeometry(0.012, 0.006), { p: [0.024, 0.093, 0] }), 0xb02a1c),
  ]);
  const shipM = mesh(shipGeo, vc, false, false);
  ship.add(shipM);
  roll.add(ship);
  roll.add(glass);
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, color: new THREE.Color(2.2, 2.2, 2.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  glint.renderOrder = 9;
  roll.add(glint);
  return { group: g, roll, ship, glint, glassMat };
}

// ====================================================================== the toys manager
export function buildToys({ M, T, TT, env, sound, lowPower, oil, mug, fill, camera, dressing }) {
  const cat = buildCat(TT);
  const bell = buildBell(M, TT);
  const baro = buildBarometer(M, TT);
  const clock = buildClock(M, TT);
  const bottle = buildBottleShip(M, TT, env);
  bottle.glint.material.map = T.glow;
  const objects = { cat: cat.group, bell: bell.group, mug: mug.group, barometer: baro.group, clock: clock.group, bottle: bottle.group, oillamp: oil.group };
  if (lowPower) {
    for (const k of ['bell', 'barometer', 'clock', 'bottle']) objects[k].traverse((m) => { if (m.isMesh) m.castShadow = false; });
  }

  // ---------------------------------------------------------------- labels (main reads toys[key].label on hover)
  const fmtTime = () => {
    const d = new Date();
    let h = d.getHours(); const m = d.getMinutes();
    const ap = h < 12 ? 'am' : 'pm';
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')} ${ap}`;
  };
  const toys = {
    cat: { label: 'Pet the cat' },
    bell: { label: 'Ring the bell' },
    mug: { label: 'Coffee, still warm' },
    barometer: { label: 'Tap the barometer' },
    clock: { get label() { return `${fmtTime()}, your time`; } },
    bottle: { label: 'Ship in a bottle' },
    oillamp: { label: 'Turn the wick down' },
  };

  // ---------------------------------------------------------------- state
  const st = {
    cat: { n: 0, t: 99, lift: 0, meow: false, blinkAt: [] },
    bell: { n: 0, a: 0, v: 0, ca: 0, cv: 0, strikes: [], t: 99 },
    mug: { sips: 0, t: 99, active: false, empty: 0, wob: 0, wobV: 0, puff: 0, refillT: -1 },
    baro: { a: 0.35, v: 0, target: 0.35, set: 0.35, n: 0 },
    clock: { t: 99, wob: 0, wobV: 0, jig: 0, jigV: 0, n: 0 },
    bottle: { t: 99, roll: 0, rollV: 0, rock: 0, rockV: 0, pitch: 0, pitchV: 0, n: 0 },
    wick: { level: 0, k: 1, target: 1, knob: 0, flare: 0 },
  };
  const WICK = [1, 0.5, 0.17];
  const WICK_LABEL = ['Turn the wick down', 'Lower still', 'Turn the wick up'];

  // mug rest pose
  const mugRest = { pos: mug.group.position.clone(), quat: mug.group.quaternion.clone() };
  const tmpV = V(0, 0, 0), tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpQ3 = new THREE.Quaternion(), ax = V(1, 0, 0), axZ = V(0, 0, 1);

  // ---------------------------------------------------------------- poke
  function poke(key) {
    switch (key) {
      case 'cat': {
        const c = st.cat; c.n++; c.t = 0;
        c.meow = c.n % 4 === 0;
        c.lift = c.meow ? 1 : (Math.random() < 0.4 ? 0.6 : 0);
        c.earSide = Math.random() < 0.5 ? 0 : 1;
        c.tailAmt = 0.7 + Math.random() * 0.6;
        sfxPurr(sound, 2.2 + Math.random() * 1.2);
        if (c.meow) sfxMeow(sound, 0.9 + Math.random() * 0.25, 0.5);
        toys.cat.label = c.meow ? 'Mrrp.' : pick(CAT_LINES);
        break;
      }
      case 'bell': {
        const b = st.bell; b.n = (b.n % 8) + 1;
        // ship's bells: strikes in pairs, a short gap between pairs
        const strikes = []; let tt = 0;
        for (let i = 0; i < b.n; i++) { strikes.push(tt); tt += i % 2 === 0 ? 0.34 : 0.8; }
        b.strikes = strikes.slice(); b.t = 0;
        sfxBell(sound, strikes, 0.98 + Math.random() * 0.04);
        const words = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
        toys.bell.label = b.n === 8 ? 'Eight bells. Watch over.' : `${words[b.n - 1]} bell${b.n > 1 ? 's' : ''}. All\'s well.`;
        break;
      }
      case 'mug': {
        const m = st.mug;
        if (m.active) return;
        if (m.sips >= 5) {
          m.empty++; m.wobV += 3.5 * (Math.random() < 0.5 ? -1 : 1);
          sfxTink(sound, 1900 + Math.random() * 500);
          if (m.empty >= 3 && m.refillT < 0) {
            m.refillT = 0;
            if (dressing && dressing.kettlePuff) dressing.kettlePuff(sound);
            toys.mug.label = 'Fine. The emergency kettle.';
          } else if (m.refillT < 0) toys.mug.label = m.empty === 1 ? 'Still empty' : 'Very much empty';
          return;
        }
        m.active = true; m.t = 0; m.sips++;
        m.side = Math.random() < 0.5 ? -1 : 1;
        m.tilt = 0.85 + Math.random() * 0.3 + (m.sips === 5 ? 0.35 : 0);
        m.soundAt = 0.72;
        m.sounded = false;
        const left = 5 - m.sips;
        toys.mug.label = left === 0 ? 'Empty. Kettle\'s downstairs.' : left === 1 ? 'One sip left' : left === 4 ? 'Good coffee' : `${['', '', 'Two', 'Three'][left]} sips left`;
        break;
      }
      case 'barometer': {
        const b = st.baro; b.n++;
        b.set = b.target;
        let nt = b.target + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.7);
        if (nt > 1.9 || nt < -1.9) nt = b.target - Math.sign(nt) * (0.6 + Math.random() * 0.5);
        b.target = nt;
        b.v += (Math.random() < 0.5 ? -1 : 1) * 5;
        sfxTap(sound);
        const words = ['Stormy. Of course.', 'Rain. Much rain.', 'Change. It always says change.', 'Fair. Don\'t believe it.', 'Very dry. In a lighthouse?'];
        const idx = Math.round(((nt + 2.3) / 4.6) * 4);
        toys.barometer.label = words[Math.max(0, Math.min(4, idx))];
        break;
      }
      case 'clock': {
        const c = st.clock; c.n++; c.t = 0;
        c.wobV += (c.n % 2 ? 1 : -1) * 1.6;
        c.jigV += 14;
        sfxTicks(sound, 4, c.n % 3 === 0);
        break;
      }
      case 'bottle': {
        const b = st.bottle; b.n++; b.t = 0;
        const dir = Math.random() < 0.5 ? -1 : 1;
        b.rollV += dir * (2.2 + Math.random());
        b.rockV += -dir * (6 + Math.random() * 3);
        b.pitchV += (Math.random() - 0.5) * 6;
        sfxBottle(sound, b.n % 3 === 0 ? 2 : b.n % 3);
        toys.bottle.label = pick(BOTTLE_LINES);
        break;
      }
      case 'oillamp': {
        const w = st.wick;
        const prev = w.level;
        w.level = (w.level + 1) % 3;
        w.target = WICK[w.level];
        const up = w.level === 0;
        if (up) w.flare = 1;
        w.knobTarget = (w.knobTarget || 0) + (up ? -2.4 : 1.2);
        sfxWick(sound, up);
        toys.oillamp.label = WICK_LABEL[w.level];
        void prev;
        break;
      }
      default:
    }
  }

  // ---------------------------------------------------------------- update
  const spring = (s, kA, kV, target, k, c, dt) => {
    // semi-implicit damped spring on fields s[kA], s[kV]
    s[kV] += (-(s[kA] - target) * k - s[kV] * c) * dt;
    s[kA] += s[kV] * dt;
  };
  let lastSec = -1;
  const camFwd = V(0, 0, 0), camUp = V(0, 0, 0), camRight = V(0, 0, 0);

  function update(dt, t) {
    const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / sub;

    // ---- cat: always breathing
    const c = st.cat; c.t += dt;
    const br = Math.sin(t * (2 * PI / 3.4));
    const purr = c.t < 3 ? Math.sin(t * 2 * PI * 25) * 0.004 * (1 - c.t / 3) : 0;
    cat.body.scale.set(1 + br * 0.008, 1 + br * 0.035 + purr, 1 + br * 0.015);
    cat.body.position.y = -br * 0.001;
    // ears twitch
    cat.ears.forEach((e, i) => {
      const lt = c.t - (i === c.earSide ? 0 : 0.18);
      const tw = lt > 0 && lt < 0.6 ? Math.sin(lt * 42) * Math.exp(-lt * 7) : 0;
      e.rotation.z = e.userData.base + tw * 0.45 * (i ? -1 : 1);
      e.rotation.x = e.userData.baseX - Math.abs(tw) * 0.25;
    });
    // tail flick
    if (c.t < 2.2) {
      const lt = c.t - 0.12;
      const f = lt > 0 ? Math.sin(lt * 9) * Math.exp(-lt * 2.4) * (c.tailAmt || 1) : 0;
      cat.setTail(f);
    } else if (c.t < 2.3) cat.setTail(0);
    // head lift + eyes
    let lift = 0;
    if (c.lift > 0) {
      const hold = c.meow ? 2.2 : 1.6;
      lift = c.lift * (c.t < 0.45 ? ease(clamp01(c.t / 0.45)) : c.t < hold ? 1 : 1 - ease(clamp01((c.t - hold) / 0.6)));
    }
    const nb = cat.neckBase;
    cat.neck.rotation.x = nb.rx - lift * 0.75;
    cat.neck.rotation.y = nb.ry + lift * 0.3;
    cat.neck.rotation.z = nb.rz - lift * 0.14;
    cat.neck.position.y = nb.y + lift * 0.045 + br * 0.002;
    const eyesOpenNow = lift > 0.45;
    cat.eyesOpen.visible = eyesOpenNow;
    if (eyesOpenNow) {
      const bl = (c.t > 0.9 && c.t < 1.05) || (c.meow && c.t > 1.7 && c.t < 1.82);
      cat.eyesOpen.scale.set(1, bl ? 0.12 : 1, 1);
    }

    // ---- bell: damped pendulum + lagging clapper, kicked by strikes
    const b = st.bell; b.t += dt;
    while (b.strikes.length && b.t >= b.strikes[0]) { b.strikes.shift(); b.v += (b.n % 2 ? 1 : -1) * 2.4 * (b.a >= 0 ? -1 : 1) + 1.6; b.cv -= 6; }
    for (let i = 0; i < sub; i++) {
      spring(b, 'a', 'v', 0, 42, 1.3, h);
      // clapper responds to the bell's angle with its own pendulum
      b.cv += (-(b.ca - b.a * 0.6) * 60 - b.cv * 2.2) * h;
      b.ca += b.cv * h;
    }
    bell.pivot.rotation.z = b.a * 0.22;
    bell.clapper.rotation.z = (b.ca - b.a) * 0.3;

    // ---- barometer needle
    const bb = st.baro;
    for (let i = 0; i < sub; i++) spring(bb, 'a', 'v', bb.target, 70, 3.2, h);
    TT.baro.draw(bb.a, bb.set);

    // ---- clock: real time, slow tick; poke makes it rock on its nail
    const cl = st.clock; cl.t += dt;
    for (let i = 0; i < sub; i++) { spring(cl, 'wob', 'wobV', 0, 30, 1.6, h); spring(cl, 'jig', 'jigV', 0, 260, 9, h); }
    clock.hang.rotation.z = cl.wob * 0.06;
    const now = new Date();
    const sec = now.getSeconds();
    if (sec !== lastSec || Math.abs(cl.jig) > 0.002) {
      lastSec = sec;
      TT.clock.draw(now.getHours(), now.getMinutes(), sec, cl.jig * 0.08);
    }

    // ---- bottle
    const bo = st.bottle; bo.t += dt;
    for (let i = 0; i < sub; i++) {
      spring(bo, 'roll', 'rollV', 0, 22, 1.4, h);
      spring(bo, 'rock', 'rockV', 0, 28, 1.1, h);
      spring(bo, 'pitch', 'pitchV', 0, 40, 2.0, h);
    }
    bottle.roll.rotation.x = bo.roll * 0.12;
    bottle.ship.rotation.x = bo.rock * 0.06 + Math.sin(t * 0.9) * 0.015;
    bottle.ship.rotation.z = bo.pitch * 0.04 + Math.sin(t * 0.7 + 1) * 0.01;
    const gk = clamp01(bo.t / 0.7);
    bottle.glint.material.opacity = bo.t < 0.7 ? Math.sin(gk * PI) * 0.9 : 0;
    bottle.glint.position.set(-0.13 + gk * 0.26, 0.045, 0.03);
    bottle.glint.scale.set(0.07, 0.03, 1);
    bottle.glassMat.envMapIntensity = 1.8 + (bo.t < 0.7 ? Math.sin(gk * PI) * 2.5 : 0);

    // ---- oil lamp wick level (room reads wickK)
    const w = st.wick;
    w.k += (w.target - w.k) * (1 - Math.exp(-dt * 3.2));
    w.flare *= Math.exp(-dt * 3);
    w.knob += ((w.knobTarget || 0) - w.knob) * (1 - Math.exp(-dt * 10));
    if (oil.knob) oil.knob.rotation.x = w.knob;

    // ---- mug: sip toward the camera, or wobble on the desk when empty
    const m = st.mug;
    if (m.active) {
      m.t += dt;
      const T_UP = 0.75, T_HOLD = 0.85, T_DN = 0.8;
      camera.getWorldDirection(camFwd);
      camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      camRight.crossVectors(camFwd, camUp).normalize();
      const near = tmpV.copy(camera.position).addScaledVector(camFwd, 0.55).addScaledVector(camUp, -0.13 - 0.02 * m.side).addScaledVector(camRight, 0.13);
      let k;
      if (m.t < T_UP) k = ease(m.t / T_UP);
      else if (m.t < T_UP + T_HOLD) k = 1;
      else k = 1 - ease(clamp01((m.t - T_UP - T_HOLD) / T_DN));
      const arc = Math.sin(k * PI) * 0.35;
      mug.group.position.lerpVectors(mugRest.pos, near, k);
      mug.group.position.y += arc;
      // orientation: camera frame, then tip the rim toward the viewer
      // seen in profile, handle out to the right, the rim tips toward the middle of the screen (your mouth)
      const tilt = m.t < T_UP ? 0.15 * k : m.t < T_UP + T_HOLD ? 0.15 + (m.tilt - 0.15) * Math.sin(clamp01((m.t - T_UP) / T_HOLD) * PI) : 0.15 * k;
      tmpQ.copy(camera.quaternion).multiply(tmpQ2.setFromAxisAngle(axZ, tilt)).multiply(tmpQ3.setFromAxisAngle(ax, 0.18));
      mug.group.quaternion.slerpQuaternions(mugRest.quat, tmpQ, Math.min(1, k * 1.15));
      if (mug.enamel) mug.enamel.emissive.setRGB(0.16 * k, 0.09 * k, 0.04 * k);
      if (!m.sounded && m.t > m.soundAt) { m.sounded = true; sfxSip(sound, m.sips === 5); }
      if (m.t >= T_UP + T_HOLD + T_DN) {
        m.active = false; m.puff = 1;
        mug.group.position.copy(mugRest.pos); mug.group.quaternion.copy(mugRest.quat);
      }
    } else {
      for (let i = 0; i < sub; i++) spring(m, 'wob', 'wobV', 0, 90, 4, h);
      mug.group.rotation.z = m.wob * 0.05;
      mug.group.rotation.x = m.wob * 0.02;
    }
    if (m.refillT >= 0) {
      m.refillT += dt;
      if (m.refillT > 2.2) { m.refillT = -1; m.sips = 0; m.empty = 0; m.puff = 1.4; toys.mug.label = 'Fresh pot. Don\'t ask how.'; sfxTink(sound, 2600); }
    }
    // coffee level + steam
    const level = Math.max(0, 1 - m.sips / 5);
    if (mug.coffee) {
      mug.coffee.visible = level > 0.01;
      mug.coffee.position.y = 0.024 + 0.054 * level;
    }
    m.puff *= Math.exp(-dt * 1.6);
    mug.steamK = m.active ? 0 : (level > 0 ? 0.35 + 0.65 * level : 0) + m.puff * 2.5;
  }

  return { objects, toys, poke, update, state: st, get wickK() { return st.wick.k + st.wick.flare * 0.25 * st.wick.k; } };
}
