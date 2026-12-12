// Static architecture and furniture for the keeper's cottage. Layout (metres, y up, camera looks toward -z):
// back wall z=-3 (fireplace centre x=-0.6, window x 0.85..1.85), kitchen in the back-right corner,
// bed back-left along the left wall, door in the left wall near the front.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const X0 = -3.6, X1 = 3.6, Z0 = -3.0, Z1 = 5.8, WALL_H = 2.45, RIDGE_Z = 0.7, RIDGE_H = 3.75;
export const WIN = { x0: 0.85, x1: 1.85, y0: 0.95, y1: 2.1, depth: 0.42 };
export const FIRE = { x: -0.6, z: Z0, open: [-1.05, -0.15], openH: 0.86, breast: [-1.48, 0.28], depth: 0.55 };
export const ceilY = (z) => (z < RIDGE_Z ? WALL_H + (RIDGE_H - WALL_H) * ((z - Z0) / (RIDGE_Z - Z0)) : RIDGE_H - (RIDGE_H - WALL_H) * ((z - RIDGE_Z) / (Z1 - RIDGE_Z)));

export const add = (g, m) => { g.add(m); return m; };
export function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  return m;
}
export function box(w, h, d, mat, x, y, z, { cast = true, recv = true, ry = 0, rx = 0, rz = 0, uv = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = mesh(g, mat, cast, recv);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  if (uv) { m.updateMatrix(); g.applyMatrix4(m.matrix); worldBoxUV(g, uv, uv); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); }
  return m;
}
export function rbox(w, h, d, r, mat, x, y, z, seg = 3) {
  const m = mesh(new RoundedBoxGeometry(w, h, d, seg, r), mat);
  m.position.set(x, y, z);
  return m;
}
export function rod(a, b, r, mat, seg = 8, r2 = r) {
  const d = b.clone().sub(a);
  const m = mesh(new THREE.CylinderGeometry(r2, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
export const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** World-space box UVs so stone/plank textures keep a constant scale. */
export function worldBoxUV(geo, tileU, tileV) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    let u, v;
    if (ay > 0.5) { u = x; v = z; } else if (ax > 0.5) { u = z; v = y; } else { u = x; v = y; }
    uv.setXY(i, u / tileU, v / tileV);
  }
  uv.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------- draw-call diet (copied from the room's merge helper)
const KEEP_ATTR = ['position', 'normal', 'uv'];
function prep(geo, mat4, forceNonIndexed) {
  let g = geo.clone();
  for (const name of Object.keys(g.attributes)) if (!KEEP_ATTR.includes(name)) g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.morphAttributes = {};
  g.clearGroups();
  if (forceNonIndexed && g.index) g = g.toNonIndexed();
  g.applyMatrix4(mat4);
  return g;
}
// Plain-coloured, non-metal materials can share one vertex-coloured material: fewer draw calls.
const bakeable = (m) => m.isMeshStandardMaterial && !m.map && !m.transparent && m.metalness < 0.05 && m.side === THREE.FrontSide
  && m.emissive.r + m.emissive.g + m.emissive.b === 0 && !m.vertexColors;
const bakedMats = new Map();
function bakedMaterial(rough, env) {
  const k = rough + '|' + (env ? env.uuid : '');
  if (!bakedMats.has(k)) bakedMats.set(k, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, envMap: env || null, envMapIntensity: 0.4 }));
  return bakedMats.get(k);
}
export function mergeStatic(root, keep = []) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const keepSet = new Set(keep);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o === root) return;
    for (let p = o; p && p !== root; p = p.parent) if (keepSet.has(p) || !p.visible) return;
    const m = o.material;
    if (Array.isArray(m) || m.transparent || o.renderOrder || o.userData.noMerge) return;
    if (o.matrixWorld.determinant() < 0) return;
    const flags = `${o.castShadow}|${o.receiveShadow}`;
    const key = bakeable(m) ? `bake|${Math.round(m.roughness * 3) / 3}|${m.envMap ? m.envMap.uuid : ''}|${flags}` : `${m.uuid}|${flags}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  const tmp = new THREE.Matrix4();
  for (const [key, list] of buckets) {
    const bake = key.startsWith('bake');
    if (list.length < 2 && !bake) continue;
    if (bake && list.length < 2) continue;
    const mixed = bake || (list.some((o) => !o.geometry.index) && list.some((o) => o.geometry.index));
    const geos = list.map((o) => {
      const g = prep(o.geometry, tmp.multiplyMatrices(inv, o.matrixWorld), mixed);
      if (bake) {
        const c = o.material.color, n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mat = bake ? bakedMaterial(Math.round(list[0].material.roughness * 3) / 3 || 0.05, list[0].material.envMap) : list[0].material;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    root.add(m);
    for (const o of list) o.parent.remove(o);
  }
}

// ---------------------------------------------------------------- environment map: warm firelit room
export function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x0c0806, side: THREE.BackSide })));
  const panel = (w, h, pos, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(3, 2, V(-1, 0, -8), new THREE.Color(7, 3.2, 1.1));
  panel(2, 2, V(3, 1, -7), new THREE.Color(0.25, 0.35, 0.6));
  panel(5, 2, V(0, 6, 3), new THREE.Color(0.5, 0.32, 0.2));
  panel(9, 9, V(0, -7, 0), new THREE.Color(0.18, 0.1, 0.06));
  panel(3, 3, V(6, 1, 2), new THREE.Color(1.2, 0.7, 0.35));
  const tex = pm.fromScene(s, 0.04).texture;
  pm.dispose();
  return tex;
}

export function makeMaterials(T, env) {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const rep = (t, x, y) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(x, y); return c; };
  return {
    wall: S({ map: T.wall.map, bumpMap: T.wall.bump, bumpScale: 1.6, roughness: 0.95, color: 0xf2e6d4, shadowSide: THREE.DoubleSide }),
    hearth: S({ map: T.wall.map, bumpMap: T.wall.bump, bumpScale: 1.4, roughness: 0.92, color: 0xb0a090 }),
    flag: S({ map: T.hearth, roughness: 0.85, color: 0xc8beb2 }),
    soot: S({ color: 0x0d0a08, roughness: 1 }),
    floor: S({ map: T.floor.map, bumpMap: T.floor.bump, bumpScale: 1.2, roughness: 0.68, color: 0xffffff, envMap: env, envMapIntensity: 0.25 }),
    ceil: S({ map: T.ceil.map, roughness: 0.9, color: 0xb0a090, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }),
    beam: S({ map: T.woodDark, roughness: 0.8, color: 0xa08876 }),
    wood: S({ map: T.wood, roughness: 0.6, envMap: env, envMapIntensity: 0.25 }),
    woodDark: S({ map: T.woodDark, roughness: 0.62, envMap: env, envMapIntensity: 0.2 }),
    pine: S({ map: T.pine, roughness: 0.7 }),
    paint: S({ color: 0x3d5560, roughness: 0.7 }),
    frame: S({ color: 0x2a221c, roughness: 0.6 }),
    brass: S({ color: 0xc89b55, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 1.2 }),
    copper: S({ color: 0xd07a4a, metalness: 1, roughness: 0.32, envMap: env, envMapIntensity: 1.2 }),
    iron: S({ color: 0x1d1d1f, metalness: 0.7, roughness: 0.55, envMap: env, envMapIntensity: 0.6 }),
    enamel: S({ color: 0xe9e1cf, roughness: 0.35, envMap: env, envMapIntensity: 0.5 }),
    enamelBlue: S({ color: 0x2c4a6a, roughness: 0.35, envMap: env, envMapIntensity: 0.5 }),
    linen: S({ color: 0xe9e0cc, roughness: 0.95 }),
    towel: S({ color: 0x9a4a3a, roughness: 0.95 }),
    quilt: S({ map: T.quilt, roughness: 0.95 }),
    fabric: S({ color: 0x6e2a24, roughness: 0.92 }),
    knit: S({ map: T.knit, roughness: 1 }),
    braid: S({ map: T.braid, roughness: 1, alphaTest: 0.5, transparent: false }),
    runner: S({ map: T.runner, roughness: 1, alphaTest: 0.5 }),
    pictures: S({ map: T.pictures, roughness: 0.75 }),
    jars: S({ map: T.jars, roughness: 0.25, envMap: env, envMapIntensity: 0.9 }),
    bark: S({ map: T.bark, roughness: 0.95 }),
    bread: S({ color: 0xb8783a, roughness: 0.85 }),
    green: S({ color: 0x3e5a2c, roughness: 0.85 }),
    terracotta: S({ color: 0xa4553a, roughness: 0.9 }),
    candle: S({ color: 0xf0e6d0, roughness: 0.6, emissive: new THREE.Color(0.15, 0.08, 0.03) }),
    book: S({ color: 0x5a2a20, roughness: 0.8 }),
    book2: S({ color: 0x2a3e4a, roughness: 0.8 }),
    book3: S({ color: 0x6a5a2a, roughness: 0.8 }),
    oilskin: S({ color: 0xc8901f, roughness: 0.5 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, envMap: env, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    rep,
  };
}

// ====================================================================== the shell
export function buildShell(M, T) {
  const g = new THREE.Group();
  const T_WALL = 2.6;
  const wallGeo = (shape) => worldUVs(new THREE.ShapeGeometry(shape), T_WALL);
  function worldUVs(geo, tile) { // planar UVs from local XY
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
    return geo;
  }
  // back wall with the window hole
  const bs = new THREE.Shape();
  bs.moveTo(X0 - 0.1, 0); bs.lineTo(X1 + 0.1, 0); bs.lineTo(X1 + 0.1, WALL_H + 0.3); bs.lineTo(X0 - 0.1, WALL_H + 0.3); bs.closePath();
  const hole = new THREE.Path();
  hole.moveTo(WIN.x0, WIN.y0); hole.lineTo(WIN.x0, WIN.y1); hole.lineTo(WIN.x1, WIN.y1); hole.lineTo(WIN.x1, WIN.y0); hole.closePath();
  bs.holes.push(hole);
  const back = mesh(wallGeo(bs), M.wall);
  back.position.z = Z0;
  g.add(back);
  // outer skin so the beam spotlight only gets in through the window
  const skin = mesh(new THREE.ShapeGeometry(bs), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide }), true, false);
  skin.position.z = Z0 - WIN.depth; skin.userData.noMerge = true;
  g.add(skin);
  // side walls (gable ends): shape in (along, y)
  const side = (sx) => {
    const s = new THREE.Shape();
    const pts = [[Z0, 0], [Z1, 0], [Z1, WALL_H], [RIDGE_Z, RIDGE_H], [Z0, WALL_H]];
    pts.forEach(([z, y], i) => (i ? s.lineTo(sx * z, y) : s.moveTo(sx * z, y)));
    s.closePath();
    return s;
  };
  const left = new THREE.Shape();
  // left wall has the door opening (z 1.25..2.15, h 1.98)
  [[-Z0, 0], [-1.25, 0], [-1.25, 1.98], [-2.15, 1.98], [-2.15, 0], [-Z1, 0], [-Z1, WALL_H], [-RIDGE_Z, RIDGE_H], [-Z0, WALL_H]]
    .forEach(([a, y], i) => (i ? left.lineTo(a, y) : left.moveTo(a, y)));
  left.closePath();
  const lw = mesh(wallGeo(left), M.wall);
  lw.rotation.y = Math.PI / 2; lw.position.x = X0;
  const rw = mesh(wallGeo(side(1)), M.wall);
  rw.rotation.y = -Math.PI / 2; rw.position.x = X1;
  g.add(lw, rw);
  // window reveal + sill
  const d = WIN.depth;
  g.add(box(WIN.x1 - WIN.x0 + 0.02, 0.02, d, M.wall, (WIN.x0 + WIN.x1) / 2, WIN.y1 + 0.01, Z0 - d / 2, { uv: T_WALL }));
  g.add(box(0.02, WIN.y1 - WIN.y0, d, M.wall, WIN.x0 - 0.01, (WIN.y0 + WIN.y1) / 2, Z0 - d / 2, { uv: T_WALL }));
  g.add(box(0.02, WIN.y1 - WIN.y0, d, M.wall, WIN.x1 + 0.01, (WIN.y0 + WIN.y1) / 2, Z0 - d / 2, { uv: T_WALL }));
  g.add(box(WIN.x1 - WIN.x0 + 0.16, 0.05, d + 0.12, M.pine, (WIN.x0 + WIN.x1) / 2, WIN.y0 - 0.02, Z0 - d / 2 + 0.06));
  // door reveal (left wall)
  g.add(box(0.36, 0.02, 0.9, M.wall, X0 - 0.15, 1.99, 1.7, { uv: T_WALL }));
  // floor
  const fg = new THREE.PlaneGeometry(X1 - X0 + 0.4, Z1 - Z0 + 0.4);
  fg.rotateX(-Math.PI / 2);
  const fl = mesh(fg, M.floor, false, true);
  fl.position.set(0, 0, (Z0 + Z1) / 2);
  const fuv = fg.attributes.uv; const fp = fg.attributes.position;
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fp.getX(i) / 2.6, fp.getZ(i) / 2.6);
  g.add(fl);
  // ceiling: two slopes, rafters, ridge beam, collar ties
  const W = X1 - X0 + 0.4;
  const slope = (za, zb) => {
    const ya = ceilY(za), yb = ceilY(zb);
    const len = Math.hypot(zb - za, yb - ya);
    const pg = new THREE.PlaneGeometry(W, len);
    const m = mesh(pg, M.ceil, true, true);
    m.position.set(0, (ya + yb) / 2, (za + zb) / 2);
    m.rotation.x = Math.PI / 2 - Math.atan2(yb - ya, zb - za);
    const uv = pg.attributes.uv; const pp = pg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / 2.4, pp.getY(i) / 2.4);
    return m;
  };
  g.add(slope(Z0 - 0.05, RIDGE_Z), slope(RIDGE_Z, Z1 + 0.1));
  for (let x = X0 + 0.45; x < X1; x += 0.8) {
    for (const [za, zb] of [[Z0, RIDGE_Z], [RIDGE_Z, Z1]]) {
      const a = V(x, ceilY(za) - 0.07, za), b = V(x, ceilY(zb) - 0.07, zb);
      const r = mesh(new THREE.BoxGeometry(0.09, 0.13, a.distanceTo(b)), M.beam);
      r.position.copy(a).add(b).multiplyScalar(0.5);
      r.lookAt(b.x, b.y, b.z);
      g.add(r);
    }
  }
  g.add(box(W, 0.2, 0.16, M.beam, 0, RIDGE_H - 0.12, RIDGE_Z));
  for (const x of [-2.5, 0.05, 2.55]) g.add(box(0.15, 0.17, Z1 - Z0 + 0.4, M.beam, x, 2.52, (Z0 + Z1) / 2));
  // wall plate along the back wall top, skirting
  g.add(box(W, 0.18, 0.2, M.beam, 0, WALL_H - 0.05, Z0 + 0.08));
  g.add(box(X1 - X0, 0.1, 0.03, M.woodDark, 0, 0.05, Z0 + 0.015));
  return { group: g, skin };
}

// ====================================================================== fireplace (stone breast, mantel, hearth)
export function buildFireplace(M) {
  const g = new THREE.Group();
  const [bx0, bx1] = FIRE.breast, [ox0, ox1] = FIRE.open, D = FIRE.depth, zf = Z0 + D;
  const H = 3.4, tile = 2.0;
  const st = (w, h, dz, x, y, z) => g.add(box(w, h, dz, M.hearth, x, y, z, { uv: tile }));
  st(ox0 - bx0, FIRE.openH + 0.02, D, (bx0 + ox0) / 2, (FIRE.openH) / 2, Z0 + D / 2);
  st(bx1 - ox1, FIRE.openH + 0.02, D, (ox1 + bx1) / 2, (FIRE.openH) / 2, Z0 + D / 2);
  st(bx1 - bx0, 0.32, D, (bx0 + bx1) / 2, FIRE.openH + 0.16, Z0 + D / 2);
  st(bx1 - bx0 - 0.16, H - 1.18, D - 0.08, (bx0 + bx1) / 2, 1.18 + (H - 1.18) / 2, Z0 + (D - 0.08) / 2);
  // firebox interior (sooty)
  g.add(box(ox1 - ox0, FIRE.openH, 0.04, M.soot, (ox0 + ox1) / 2, FIRE.openH / 2, Z0 + 0.06, { cast: false }));
  g.add(box(0.04, FIRE.openH, D - 0.06, M.soot, ox0 + 0.02, FIRE.openH / 2, Z0 + D / 2, { cast: false }));
  g.add(box(0.04, FIRE.openH, D - 0.06, M.soot, ox1 - 0.02, FIRE.openH / 2, Z0 + D / 2, { cast: false }));
  g.add(box(ox1 - ox0, 0.04, D - 0.06, M.soot, (ox0 + ox1) / 2, FIRE.openH - 0.02, Z0 + D / 2, { cast: false }));
  // hearth slab
  g.add(box(bx1 - bx0 + 0.3, 0.07, 0.5, M.flag, (bx0 + bx1) / 2, 0.035, zf + 0.22, { uv: 0.9 }));
  g.add(box(ox1 - ox0, 0.05, D, M.soot, (ox0 + ox1) / 2, 0.025, Z0 + D / 2, { cast: false }));
  // mantel beam (oak) with corbels
  g.add(box(bx1 - bx0 + 0.2, 0.11, 0.26, M.woodDark, (bx0 + bx1) / 2, 1.23, zf + 0.05));
  g.add(box(bx1 - bx0 + 0.06, 0.14, 0.12, M.woodDark, (bx0 + bx1) / 2, 1.11, zf + 0.0));
  // fire irons: andirons
  for (const x of [ox0 + 0.18, ox1 - 0.18]) {
    g.add(box(0.03, 0.03, 0.34, M.iron, x, 0.09, Z0 + 0.3));
    g.add(rod(V(x, 0.05, zf - 0.02), V(x, 0.24, zf - 0.02), 0.018, M.iron));
    const k = mesh(new THREE.SphereGeometry(0.03, 10, 8), M.brass); k.position.set(x, 0.26, zf - 0.02); g.add(k);
  }
  // poker + shovel stand to the right of the hearth
  const sx = bx1 + 0.12, sz = zf + 0.08;
  g.add(rod(V(sx, 0.08, sz), V(sx, 0.75, sz), 0.012, M.iron));
  add(g, mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16), M.iron)).position.set(sx, 0.08, sz);
  g.add(rod(V(sx - 0.03, 0.1, sz + 0.02), V(sx - 0.05, 0.8, sz + 0.02), 0.008, M.iron));
  g.add(rod(V(sx + 0.03, 0.1, sz - 0.01), V(sx + 0.04, 0.78, sz - 0.01), 0.008, M.brass));
  g.add(box(0.07, 0.09, 0.012, M.iron, sx - 0.03, 0.14, sz + 0.02));
  // log basket left of the hearth
  const lb = new THREE.Group();
  lb.add(mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.32, 18, 1, true), M.woodDark));
  for (let i = 0; i < 5; i++) {
    const l = mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.5, 9), M.bark);
    l.rotation.z = Math.PI / 2; l.rotation.y = (i - 2) * 0.25;
    l.position.set(0, 0.18 + (i % 2) * 0.08, (i - 2) * 0.07);
    lb.add(l);
  }
  lb.position.set(bx0 - 0.4, 0.16, zf + 0.15);
  g.add(lb);
  return g;
}

// ====================================================================== mantel dressing (static)
export function buildMantel(M, T) {
  const g = new THREE.Group();
  const y = 1.285, z = FIRE.z + FIRE.depth + 0.05;
  // candlesticks (flames are added by the cottage so they can flicker)
  const sticks = [];
  for (const x of [-1.3, 0.1]) {
    add(g, mesh(lathe([[0, 0], [0.045, 0], [0.045, 0.012], [0.015, 0.03], [0.012, 0.11], [0.03, 0.12], [0.03, 0.13], [0, 0.13]], 16), M.brass)).position.set(x, y, z);
    const c = mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.13, 10), M.candle);
    c.position.set(x, y + 0.195, z); g.add(c);
    sticks.push(V(x, y + 0.29, z));
  }
  // a stack of books + small jar of spills
  g.add(box(0.16, 0.035, 0.12, M.book, -1.05, y + 0.018, z - 0.02, { ry: 0.1 }));
  g.add(box(0.15, 0.03, 0.11, M.book2, -1.04, y + 0.05, z - 0.02, { ry: -0.08 }));
  add(g, mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.07, 10), M.terracotta)).position.set(-0.08, y + 0.035, z - 0.03);
  for (let i = 0; i < 4; i++) g.add(rod(V(-0.08 + (i - 1.5) * 0.007, y + 0.05, z - 0.03), V(-0.08 + (i - 1.5) * 0.02, y + 0.16, z - 0.03 + (i % 2) * 0.01), 0.002, M.pine, 4));
  // small framed photo
  const pf = new THREE.Group();
  pf.add(box(0.12, 0.15, 0.015, M.frame, 0, 0, 0));
  const ph = mesh(new THREE.PlaneGeometry(0.09, 0.12), M.pictures, false, false);
  const uv = ph.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.43 + uv.getX(i) * 0.26, 0.15 + uv.getY(i) * 0.75);
  ph.position.z = 0.009; pf.add(ph);
  pf.position.set(-0.85, y + 0.08, z - 0.06); pf.rotation.set(-0.12, 0.2, 0);
  g.add(pf);
  return { group: g, candles: sticks };
}

// framed picture from the pictures atlas: u0..u1 slice
export function picture(M, w, h, u0, u1, frameW = 0.05) {
  const g = new THREE.Group();
  const fw = frameW;
  g.add(box(w + fw * 2, fw, 0.04, M.frame, 0, h / 2 + fw / 2, 0));
  g.add(box(w + fw * 2, fw, 0.04, M.frame, 0, -h / 2 - fw / 2, 0));
  g.add(box(fw, h, 0.04, M.frame, -w / 2 - fw / 2, 0, 0));
  g.add(box(fw, h, 0.04, M.frame, w / 2 + fw / 2, 0, 0));
  const p = mesh(new THREE.PlaneGeometry(w, h), M.pictures, false, true);
  const uv = p.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
  p.position.z = 0.005;
  g.add(p);
  return g;
}

// ====================================================================== window frame (mullions) + sill pot
export function buildWindowFrame(M) {
  const g = new THREE.Group();
  const zc = Z0 - WIN.depth + 0.1, w = WIN.x1 - WIN.x0, h = WIN.y1 - WIN.y0, cx = (WIN.x0 + WIN.x1) / 2, cy = (WIN.y0 + WIN.y1) / 2;
  const f = 0.055;
  g.add(box(w, f, 0.07, M.paint, cx, WIN.y1 - f / 2, zc));
  g.add(box(w, f * 1.4, 0.08, M.paint, cx, WIN.y0 + f * 0.7, zc));
  g.add(box(f, h, 0.07, M.paint, WIN.x0 + f / 2, cy, zc));
  g.add(box(f, h, 0.07, M.paint, WIN.x1 - f / 2, cy, zc));
  g.add(box(0.035, h, 0.05, M.paint, cx, cy, zc));
  for (const yy of [WIN.y0 + h / 3, WIN.y0 + (2 * h) / 3]) g.add(box(w, 0.03, 0.05, M.paint, cx, yy, zc));
  // geranium on the sill
  const pot = new THREE.Group();
  pot.add(mesh(lathe([[0, 0], [0.06, 0], [0.075, 0.11], [0.082, 0.12], [0.082, 0.135], [0, 0.135]], 14), M.terracotta));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.03 + (i % 3) * 0.025;
    const lf = mesh(new THREE.SphereGeometry(0.045, 8, 6), M.green);
    lf.scale.set(1, 0.45, 1); lf.position.set(Math.cos(a) * r, 0.16 + (i % 4) * 0.03, Math.sin(a) * r);
    pot.add(lf);
  }
  const red = new THREE.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.7 });
  for (let i = 0; i < 3; i++) {
    const fl = mesh(new THREE.SphereGeometry(0.035, 8, 6), red);
    fl.position.set(Math.cos(i * 2.1) * 0.04, 0.27 + i * 0.02, Math.sin(i * 2.1) * 0.04); pot.add(fl);
  }
  pot.position.set(WIN.x0 + 0.22, WIN.y0 + 0.005, Z0 - 0.1);
  g.add(pot);
  return g;
}

// ====================================================================== bed with patchwork quilt
export function buildBed(M) {
  const g = new THREE.Group();
  // bed occupies x -3.55..-2.45, z -2.98..-0.98, headboard at the back wall
  const x0 = -3.55, x1 = -2.45, z0 = -2.98, z1 = -0.98, cx = (x0 + x1) / 2, w = x1 - x0, L = z1 - z0;
  const post = (x, z, h) => g.add(box(0.07, h, 0.07, M.wood, x, h / 2, z));
  post(x0 + 0.035, z0 + 0.035, 1.12); post(x1 - 0.035, z0 + 0.035, 1.12);
  post(x0 + 0.035, z1 - 0.035, 0.72); post(x1 - 0.035, z1 - 0.035, 0.72);
  for (let i = 0; i < 5; i++) g.add(box(0.035, 0.55, 0.03, M.wood, x0 + 0.17 + i * ((w - 0.34) / 4), 0.68, z0 + 0.035));
  g.add(box(w, 0.08, 0.05, M.wood, cx, 1.0, z0 + 0.035));
  g.add(box(w, 0.06, 0.05, M.wood, cx, 0.4, z0 + 0.035));
  g.add(box(w, 0.06, 0.05, M.wood, cx, 0.66, z1 - 0.035));
  for (let i = 0; i < 3; i++) g.add(box(0.035, 0.3, 0.03, M.wood, cx + (i - 1) * 0.3, 0.5, z1 - 0.035));
  g.add(box(0.05, 0.14, L, M.wood, x0 + 0.035, 0.3, (z0 + z1) / 2));
  g.add(box(0.05, 0.14, L, M.wood, x1 - 0.035, 0.3, (z0 + z1) / 2));
  // mattress, quilt, pillows, folded blanket
  g.add(rbox(w - 0.08, 0.2, L - 0.1, 0.06, M.linen, cx, 0.45, (z0 + z1) / 2));
  const qg = new THREE.BoxGeometry(w + 0.04, 0.08, L - 0.42, 14, 1, 14);
  // drape: push the edge vertices down
  const qp = qg.attributes.position;
  for (let i = 0; i < qp.count; i++) {
    const x = qp.getX(i), y = qp.getY(i);
    const e = Math.max(0, Math.abs(x) - (w / 2 - 0.06));
    qp.setY(i, y - e * 2.6);
    qp.setX(i, x + Math.sign(x) * Math.min(e, 0.04) * 0.4);
    // gentle lumps
    qp.setY(i, qp.getY(i) + Math.sin(qp.getZ(i) * 7) * 0.008 * (Math.abs(x) < w / 2 - 0.1 ? 1 : 0));
  }
  qg.computeVertexNormals();
  const quilt = mesh(qg, M.quilt);
  quilt.position.set(cx, 0.58, z0 + 0.42 + (L - 0.42) / 2 - 0.02);
  g.add(quilt);
  // drop panels hanging off both sides
  for (const s of [-1, 1]) g.add(box(0.02, 0.26, L - 0.44, M.quilt, cx + s * (w / 2 + 0.035), 0.42, quilt.position.z));
  g.add(box(w + 0.05, 0.26, 0.02, M.quilt, cx, 0.42, z1 - 0.01));
  for (const dx of [-0.24, 0.24]) {
    const p = rbox(0.42, 0.13, 0.28, 0.06, M.linen, cx + dx, 0.62, z0 + 0.24, 2);
    p.rotation.x = -0.35; g.add(p);
  }
  const fold = rbox(w - 0.1, 0.09, 0.3, 0.04, M.knit, cx, 0.66, z1 - 0.32, 2);
  g.add(fold);
  return g;
}

// ====================================================================== armchair by the fire
export function buildArmchair(M) {
  const g = new THREE.Group();
  const F = M.fabric;
  g.add(rbox(0.82, 0.28, 0.78, 0.07, F, 0, 0.3, 0));
  g.add(rbox(0.66, 0.14, 0.62, 0.06, F, 0, 0.5, 0.04));
  const back = rbox(0.82, 0.78, 0.2, 0.08, F, 0, 0.72, -0.32); back.rotation.x = -0.12; g.add(back);
  for (const s of [-1, 1]) {
    g.add(rbox(0.16, 0.36, 0.76, 0.07, F, s * 0.36, 0.55, 0.02));
    const roll = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.78, 14), F);
    roll.rotation.x = Math.PI / 2; roll.position.set(s * 0.38, 0.72, 0.02); g.add(roll);
  }
  for (const [x, z] of [[-0.34, -0.3], [0.34, -0.3], [-0.34, 0.32], [0.34, 0.32]]) add(g, mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.16, 8), M.woodDark)).position.set(x, 0.08, z);
  // knitted throw over one arm and the back
  const th2 = rbox(0.04, 0.42, 0.5, 0.015, M.knit, -0.47, 0.56, 0.12, 2); g.add(th2);
  // cushion
  const cu = rbox(0.38, 0.32, 0.12, 0.05, M.quilt, 0.1, 0.72, -0.18, 2); cu.rotation.set(-0.3, 0.2, 0.1); g.add(cu);
  return g;
}

// ====================================================================== kitchen table + chairs
export function buildTable(M) {
  const g = new THREE.Group();
  const W = 1.25, D = 0.82, H = 0.76;
  g.add(box(W, 0.05, D, M.pine, 0, H - 0.025, 0));
  g.add(box(W - 0.14, 0.09, D - 0.14, M.wood, 0, H - 0.095, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.06, H - 0.05, 0.06, M.wood, x * (W / 2 - 0.08), (H - 0.05) / 2, z * (D / 2 - 0.08)));
  // runner cloth across the middle
  g.add(box(0.36, 0.006, D + 0.14, M.linen, 0.25, H + 0.003, 0, { cast: false }));
  g.add(box(0.36, 0.08, 0.006, M.linen, 0.25, H - 0.04, D / 2 + 0.07, { cast: false }));
  g.add(box(0.36, 0.08, 0.006, M.linen, 0.25, H - 0.04, -D / 2 - 0.07, { cast: false }));
  // bread board + loaf, two mugs, plate
  g.add(box(0.3, 0.02, 0.2, M.pine, -0.3, H + 0.01, 0.12, { ry: 0.3 }));
  const loaf = mesh(new THREE.SphereGeometry(0.1, 14, 10), M.bread); loaf.scale.set(1.25, 0.6, 0.8); loaf.position.set(-0.32, H + 0.065, 0.12); loaf.rotation.y = 0.3; g.add(loaf);
  for (const [x, z, m] of [[0.42, 0.22, M.enamelBlue], [-0.05, -0.25, M.enamel]]) {
    add(g, mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 14), m)).position.set(x, H + 0.045, z);
    const hnd = mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 10, Math.PI), m); hnd.rotation.z = -Math.PI / 2; hnd.position.set(x + 0.04, H + 0.05, z); g.add(hnd);
  }
  add(g, mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.02, 20), M.enamel)).position.set(-0.4, H + 0.01, -0.2);
  return g;
}
export function buildChair(M) {
  const g = new THREE.Group();
  g.add(box(0.42, 0.04, 0.4, M.pine, 0, 0.45, 0));
  for (const [x, z] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) g.add(box(0.035, 0.45, 0.035, M.wood, x, 0.225, z));
  for (const x of [-0.18, 0.18]) g.add(box(0.035, 0.5, 0.035, M.wood, x, 0.72, -0.18));
  for (const y of [0.62, 0.78, 0.94]) g.add(box(0.36, 0.05, 0.02, M.wood, 0, y, -0.18));
  g.add(box(0.36, 0.02, 0.02, M.wood, 0, 0.15, 0.17));
  return g;
}

// ====================================================================== kitchen: range stove, counter, shelves with jars, pots
export function buildKitchen(M, T) {
  const g = new THREE.Group();
  // ---- range stove against the back wall
  const sx = 2.58, sz = Z0 + 0.32, SW = 1.0, SD = 0.6, SH = 0.78;
  g.add(box(SW, SH - 0.1, SD, M.iron, sx, 0.1 + (SH - 0.1) / 2, sz));
  g.add(box(SW + 0.06, 0.04, SD + 0.04, M.iron, sx, SH, sz));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), M.iron)).position.set(sx + x * (SW / 2 - 0.06), 0.05, sz + z * (SD / 2 - 0.06));
  // hot plates
  for (const x of [-0.25, 0.22]) {
    add(g, mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 22), M.iron)).position.set(sx + x, SH + 0.026, sz + 0.02);
    const ring = add(g, mesh(new THREE.TorusGeometry(0.1, 0.006, 4, 22), M.iron));
    ring.position.set(sx + x, SH + 0.034, sz + 0.02); ring.rotation.x = Math.PI / 2;
  }
  // oven door (right) + firebox door (left, glowing grille added separately)
  g.add(box(0.42, 0.42, 0.02, M.iron, sx - 0.22, 0.42, sz + SD / 2 + 0.01));
  g.add(rod(V(sx - 0.38, 0.6, sz + SD / 2 + 0.05), V(sx - 0.06, 0.6, sz + SD / 2 + 0.05), 0.012, M.brass));
  g.add(box(0.36, 0.3, 0.02, M.iron, sx + 0.27, 0.48, sz + SD / 2 + 0.01));
  g.add(rod(V(sx + 0.27, 0.58, sz + SD / 2 + 0.04), V(sx + 0.38, 0.58, sz + SD / 2 + 0.04), 0.01, M.brass));
  g.add(rod(V(sx - SW / 2 - 0.02, SH - 0.06, sz + SD / 2 + 0.04), V(sx + SW / 2 + 0.02, SH - 0.06, sz + SD / 2 + 0.04), 0.011, M.brass));
  // stovepipe into the wall
  g.add(rod(V(sx - 0.36, SH, sz - 0.16), V(sx - 0.36, 1.62, sz - 0.16), 0.07, M.iron, 14));
  g.add(rod(V(sx - 0.36, 1.62, sz - 0.16), V(sx - 0.36, 1.62, Z0), 0.07, M.iron, 14));
  add(g, mesh(new THREE.SphereGeometry(0.075, 12, 8), M.iron)).position.set(sx - 0.36, 1.62, sz - 0.16);
  // a dish towel on the rail
  g.add(box(0.2, 0.26, 0.012, M.towel, sx - 0.12, SH - 0.17, sz + SD / 2 + 0.055, { cast: false }));
  const fireGlass = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.3, 0.4) });
  const grille = new THREE.Group();
  for (let i = 0; i < 5; i++) grille.add(box(0.035, 0.12, 0.01, fireGlass, -0.08 + i * 0.04, 0, 0, { cast: false, recv: false }));
  grille.position.set(sx + 0.27, 0.47, sz + SD / 2 + 0.022);
  g.add(grille);

  // ---- counter along the right wall (z -2.3..-0.95)
  const cx = X1 - 0.3, cz0 = -2.28, cz1 = -0.95, CH = 0.88;
  g.add(box(0.6, CH - 0.1, cz1 - cz0, M.paint, cx, 0.05 + (CH - 0.1) / 2, (cz0 + cz1) / 2));
  g.add(box(0.64, 0.05, cz1 - cz0 + 0.04, M.pine, cx - 0.02, CH - 0.02, (cz0 + cz1) / 2));
  for (let i = 0; i < 2; i++) {
    const zz = cz0 + (cz1 - cz0) * (0.25 + i * 0.5);
    g.add(box(0.02, 0.6, (cz1 - cz0) / 2 - 0.08, M.paint, cx - 0.31, 0.43, zz));
    add(g, mesh(new THREE.SphereGeometry(0.018, 8, 6), M.brass)).position.set(cx - 0.33, 0.6, zz + (i ? -0.2 : 0.2));
  }
  // enamel basin + jug
  add(g, mesh(lathe([[0, 0], [0.14, 0], [0.2, 0.1], [0.21, 0.11], [0, 0.11]], 22), M.enamel)).position.set(cx - 0.05, CH, -1.9);
  add(g, mesh(lathe([[0, 0], [0.06, 0], [0.075, 0.08], [0.05, 0.17], [0.05, 0.2], [0.065, 0.22], [0, 0.22]], 16), M.enamelBlue)).position.set(cx - 0.02, CH, -1.25);
  // ---- shelves with jars on the right wall
  const jarGeos = [];
  const jarProfile = (r, h) => [[0, 0], [r, 0], [r, h * 0.8], [r * 0.75, h * 0.9], [r * 0.75, h], [0, h]];
  for (const [y, n] of [[1.42, 7], [1.82, 6]]) {
    g.add(box(0.26, 0.035, 1.5, M.pine, X1 - 0.13, y, -1.65));
    for (const zz of [-2.25, -1.05]) {
      const br = mesh(new THREE.BoxGeometry(0.03, 0.15, 0.03), M.woodDark); br.position.set(X1 - 0.03, y - 0.09, zz); g.add(br);
    }
    for (let i = 0; i < n; i++) {
      const r = 0.045 + ((i * 7 + y * 10) % 3) * 0.008, h = 0.14 + ((i * 5) % 4) * 0.03;
      const jg = lathe(jarProfile(r, h), 14);
      const idx = (i + Math.round(y * 3)) % 8;
      const uv = jg.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (idx + uv.getX(k)) / 8, uv.getY(k));
      jg.translate(X1 - 0.13, y + 0.018, -2.3 + (i + 0.5) * (1.3 / n));
      jarGeos.push(jg);
    }
  }
  const jars = mesh(mergeGeometries(jarGeos.map((q) => q.toNonIndexed())), M.jars);
  g.add(jars);
  // lids
  const lidGeos = jarGeos.map((q) => { q.computeBoundingBox(); const b = q.boundingBox; const l = new THREE.CylinderGeometry((b.max.x - b.min.x) * 0.4, (b.max.x - b.min.x) * 0.4, 0.02, 12); l.translate((b.min.x + b.max.x) / 2, b.max.y + 0.01, (b.min.z + b.max.z) / 2); return l.toNonIndexed(); });
  g.add(mesh(mergeGeometries(lidGeos), M.brass));
  // ---- hanging pots on a rail above the counter
  const ry = 2.18;
  g.add(rod(V(X1 - 0.35, ry, -2.4), V(X1 - 0.35, ry, -0.9), 0.012, M.iron));
  for (const zz of [-2.4, -0.9]) g.add(rod(V(X1 - 0.35, ry, zz), V(X1 - 0.35, 2.55, zz), 0.008, M.iron));
  const pots = [[-2.2, 0.13, 0.11], [-1.85, 0.1, 0.09], [-1.55, 0.16, 0.08], [-1.22, 0.09, 0.1]];
  pots.forEach(([zz, r, h], i) => {
    const p = new THREE.Group();
    p.add(mesh(lathe([[0, 0], [r * 0.9, 0], [r, h * 0.2], [r, h], [r * 1.05, h * 1.04], [r * 0.95, h], [r * 0.95, h * 0.25], [0, 0.005]], 20), M.copper));
    const hl = mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 8), M.copper);
    hl.rotation.z = Math.PI / 2 - 0.5; hl.position.set(r + 0.09, h * 0.6 + 0.05, 0); p.add(hl);
    p.rotation.set(0, Math.PI / 2, Math.PI / 2 - 0.15);
    p.position.set(X1 - 0.35 - 0.02, ry - 0.06 - (r + 0.12), zz);
    g.add(p);
    g.add(rod(V(X1 - 0.35, ry, zz), V(X1 - 0.35, ry - 0.08, zz), 0.004, M.iron, 4));
  });
  // herbs drying from the collar tie
  for (let i = 0; i < 4; i++) {
    const zz = -1.9 + i * 0.35;
    g.add(rod(V(2.55, 2.44, zz), V(2.55, 2.2, zz), 0.003, M.linen, 4));
    const b = mesh(new THREE.ConeGeometry(0.06, 0.3, 7), M.green);
    b.position.set(2.55, 2.05, zz); b.rotation.set((i - 1.5) * 0.08, i, 0.05); g.add(b);
  }
  return { group: g, grille, fireGlass, stoveTop: V(sx, SH + 0.034, sz + 0.02) };
}

// ====================================================================== rugs
export function buildRugs(M) {
  const g = new THREE.Group();
  const oval = mesh(new THREE.PlaneGeometry(2.3, 1.45), M.braid, false, true);
  oval.rotation.x = -Math.PI / 2; oval.position.set(-0.5, 0.006, -1.45);
  const run = mesh(new THREE.PlaneGeometry(0.62, 1.7), M.runner, false, true);
  run.rotation.x = -Math.PI / 2; run.position.set(-2.05, 0.005, -2.0);
  const kit = mesh(new THREE.PlaneGeometry(1.0, 1.6), M.runner, false, true);
  kit.rotation.x = -Math.PI / 2; kit.rotation.z = Math.PI / 2; kit.position.set(2.5, 0.005, -1.8);
  g.add(oval, run, kit);
  return g;
}

// ====================================================================== the door back to the lighthouse (pickable 'door')
export function buildDoor(M) {
  const g = new THREE.Group();
  // in the left wall (x = X0), opening z 1.25..2.15, height 1.98; door hangs slightly ajar
  const W = 0.9, H = 1.98;
  const leaf = new THREE.Group();
  for (let i = 0; i < 5; i++) leaf.add(box(0.035, H - 0.02, W / 5 - 0.006, M.wood, 0, H / 2, -W / 2 + (i + 0.5) * (W / 5)));
  for (const y of [0.3, 1.0, 1.7]) leaf.add(box(0.03, 0.12, W - 0.06, M.wood, 0.03, y, 0));
  leaf.add(box(0.03, 0.08, 1.05, M.wood, 0.033, 0.65, 0, { rx: 0.9 }));
  for (const y of [0.3, 1.7]) leaf.add(box(0.012, 0.04, W * 0.7, M.iron, 0.05, y, W / 2 - W * 0.35));
  leaf.add(box(0.03, 0.02, 0.14, M.iron, 0.06, 1.0, -W / 2 + 0.12));
  const ring = mesh(new THREE.TorusGeometry(0.04, 0.007, 6, 16), M.brass);
  ring.rotation.y = Math.PI / 2; ring.position.set(0.07, 0.96, -W / 2 + 0.12); leaf.add(ring);
  // little round window with the night beyond
  const port = mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.08, 0.13) }), false, false);
  port.rotation.y = Math.PI / 2; port.position.set(0.02, 1.55, 0); leaf.add(port);
  const pr = mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 20), M.brass); pr.rotation.y = Math.PI / 2; pr.position.set(0.03, 1.55, 0); leaf.add(pr);
  leaf.position.set(X0 + 0.05, 0, 2.15);
  leaf.children.forEach((c) => { c.position.z -= W / 2; });
  leaf.rotation.y = 0.0;
  g.add(leaf);
  // frame
  g.add(box(0.12, H + 0.1, 0.08, M.woodDark, X0 + 0.02, (H + 0.1) / 2, 1.21));
  g.add(box(0.12, H + 0.1, 0.08, M.woodDark, X0 + 0.02, (H + 0.1) / 2, 2.19));
  g.add(box(0.12, 0.1, 1.06, M.woodDark, X0 + 0.02, H + 0.05, 1.7));
  // hooks with an oilskin + scarf by the door
  const hooks = new THREE.Group();
  hooks.add(box(0.03, 0.08, 0.6, M.woodDark, X0 + 0.02, 1.68, 0.6));
  const coat = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.11, 0.22, 0.9, 12, 1, true), M.oilskin);
  body.material = M.oilskin; body.position.y = -0.48; body.scale.z = 0.55; coat.add(body);
  const sh = mesh(new THREE.SphereGeometry(0.12, 12, 8), M.oilskin); sh.scale.set(1, 0.6, 0.6); sh.position.y = -0.05; coat.add(sh);
  coat.position.set(X0 + 0.14, 1.66, 0.45); hooks.add(coat);
  const scarf = box(0.04, 0.6, 0.1, M.fabric, X0 + 0.08, 1.36, 0.78); hooks.add(scarf);
  g.add(hooks);
  return { group: g, leaf, hooks };
}

// ====================================================================== chest at the foot of the bed (gramophone sits on it)
export function buildChest(M) {
  const g = new THREE.Group();
  g.add(box(0.9, 0.44, 0.5, M.woodDark, 0, 0.22, 0));
  g.add(box(0.94, 0.06, 0.54, M.wood, 0, 0.47, 0));
  for (const x of [-0.3, 0.3]) g.add(box(0.05, 0.46, 0.52, M.iron, x, 0.23, 0));
  g.add(box(0.08, 0.1, 0.02, M.brass, 0, 0.36, 0.26));
  return g;
}

// side table by the armchair with a book and a pipe
export function buildSideTable(M) {
  const g = new THREE.Group();
  add(g, mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 20), M.wood)).position.y = 0.58;
  add(g, mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.56, 10), M.wood)).position.y = 0.29;
  add(g, mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 16), M.wood)).position.y = 0.015;
  g.add(box(0.2, 0.04, 0.14, M.book3, 0.02, 0.615, 0, { ry: 0.4 }));
  g.add(box(0.18, 0.03, 0.13, M.book, 0.0, 0.65, 0.01, { ry: 0.2 }));
  const mug = mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.08, 12), M.enamel); mug.position.set(-0.1, 0.635, 0.07); g.add(mug);
  return g;
}
