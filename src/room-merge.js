// Draw-call reduction for the watch room: bake static meshes that share a material into one geometry.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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

/**
 * Merge every static, opaque mesh under `root` that shares material + shadow flags into a single mesh.
 * `keep`: objects whose subtrees must stay untouched (animated parts). Returns the number of meshes removed.
 */
export function mergeStatic(root, keep = []) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const keepSet = new Set(keep);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o === root) return;
    for (let p = o; p && p !== root; p = p.parent) if (keepSet.has(p) || !p.visible) return;
    const m = o.material;
    if (Array.isArray(m) || m.transparent || o.renderOrder || o.userData.noMerge) return;
    if (o.matrixWorld.determinant() < 0) return;
    const key = `${m.uuid}|${o.castShadow}|${o.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  let removed = 0;
  const tmp = new THREE.Matrix4();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const mixed = list.some((o) => !o.geometry.index) && list.some((o) => o.geometry.index);
    const geos = list.map((o) => prep(o.geometry, tmp.multiplyMatrices(inv, o.matrixWorld), mixed));
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    root.add(m);
    for (const o of list) { o.parent.remove(o); removed++; }
    removed--;
  }
  return removed;
}

/** World-space box UVs so stone/plaster textures keep the same scale as the curved wall. */
export function worldBoxUV(geo, tileU, tileV) {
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
