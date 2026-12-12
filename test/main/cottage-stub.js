// Build-time stand-in when src/cottage.js doesn't exist yet: a small warm room with a door back and two toys.
import * as THREE from 'three';
export function buildCottage({ renderer, lowPower = false, isTouch = false, sound = null } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120a06);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 60);
  const S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; scene.add(b); return b; };
  box(8, 0.1, 8, S(0x5a3a22), 0, -0.05, 0);
  box(8, 3, 0.1, S(0xb8a48a), 0, 1.5, -4);
  box(0.1, 3, 8, S(0xb09c80), -4, 1.5, 0);
  box(0.1, 3, 8, S(0xb09c80), 4, 1.5, 0);
  box(8, 0.1, 8, S(0x3a2618), 0, 3, 0);
  const door = new THREE.Group();
  door.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.08), S(0x7a4a26)));
  door.children[0].position.y = 1.0;
  door.position.set(-3.94, 0, -1.2); door.rotation.y = Math.PI / 2; scene.add(door);
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), S(0x9a9fa6, { metalness: 0.8, roughness: 0.3 }));
  kettle.position.set(1.2, 0.95, -3.2); scene.add(kettle);
  box(1.6, 0.8, 0.6, S(0x6b4528), 1.2, 0.4, -3.4);
  const books = box(0.5, 0.3, 0.3, S(0x7a2a20), -1.2, 0.15, -2.8);
  const objects = { door, kettle, books };
  scene.add(new THREE.HemisphereLight(0xffe0c0, 0x3a2416, 0.8));
  const lamp = new THREE.PointLight(0xffb070, 18, 0, 2); lamp.position.set(0, 2.4, -1.5); scene.add(lamp);
  const toys = { kettle: { label: 'Put the kettle on' }, books: { label: 'Straighten the books' } };
  const BASE = { pos: new THREE.Vector3(0, 1.6, 3.2), target: new THREE.Vector3(0, 1.1, -3) };
  const ENTER = { pos: new THREE.Vector3(-2.6, 1.6, -0.6), target: new THREE.Vector3(0.5, 1.2, -2) };
  const cur = { pos: BASE.pos.clone(), target: BASE.target.clone() };
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let wob = 0;
  return {
    scene, camera, objects, toys,
    update(dt, t, enter = 1, look = { x: 0, y: 0 }) {
      const e = enter < 0.5 ? 4 * enter ** 3 : 1 - (-2 * enter + 2) ** 3 / 2;
      cur.pos.lerpVectors(ENTER.pos, BASE.pos, e); cur.target.lerpVectors(ENTER.target, BASE.target, e);
      camera.position.copy(cur.pos);
      camera.lookAt(cur.target.x + (look.x || 0) * 1.2, cur.target.y + (look.y || 0) * 0.4, cur.target.z);
      wob *= Math.exp(-dt * 3); kettle.rotation.z = Math.sin(t * 20) * wob * 0.2;
      camera.updateMatrixWorld();
    },
    pick(x, y) { ndc.set(x, y); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(Object.values(objects), true); if (!h.length) return null; for (let o = h[0].object; o; o = o.parent) for (const k in objects) if (objects[k] === o) return k; return null; },
    anchor(k) { const o = objects[k]; if (!o) return null; const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3()); c.y = b.max.y + 0.1; return c; },
    focus: () => Promise.resolve(), unfocus: () => Promise.resolve(),
    poke(k) { if (k === 'kettle') wob = 1; if (k === 'books') books.rotation.y += 0.3; },
    resize(w, h) { camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); },
  };
}
