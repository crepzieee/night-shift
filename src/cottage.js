// The keeper's cottage: a warm one-room stone cottage beside the lighthouse. Same interface as buildRoom
// (see CONTRACT3.md "Cottage scene"). pick() returns toy keys or 'door'.
import * as THREE from 'three';
import { makeCottageTextures } from './cottage-tex.js';
import { buildBackdrop, buildRainGlass, beamToward, beamAngle } from './cottage-sky.js';
import {
  V, X0, X1, Z0, WIN, FIRE, makeEnv, makeMaterials, mergeStatic, buildShell, buildFireplace, buildMantel, picture,
  buildWindowFrame, buildBed, buildArmchair, buildTable, buildChair, buildKitchen, buildRugs, buildDoor, buildChest,
  buildSideTable, box,
} from './cottage-props.js';
import { buildToys } from './cottage-toys.js';
import { sfxLullaby, sfxWake } from './cottage-sfx.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const BASE0 = { pos: V(0.15, 1.62, 3.3), target: V(-0.1, 1.02, -3.0) };
const ENTER0 = { pos: V(-2.5, 1.68, 1.75), target: V(-0.2, 1.3, -2.4) };
const FOCUS = {
  fire: { pos: V(-0.45, 0.95, -0.5), target: V(-0.6, 0.4, -2.7) },
  kettle: { pos: V(2.0, 1.45, -1.15), target: V(2.55, 0.85, -2.7) },
  gramophone: { pos: V(-1.25, 1.35, -1.0), target: V(-1.95, 0.95, -2.62) },
  dog: { pos: V(0.0, 0.95, 0.1), target: V(-0.6, 0.15, -1.45) },
  musicbox: { pos: V(-0.25, 1.52, -1.35), target: V(-0.42, 1.3, -2.42) },
  oillamp: { pos: V(0.75, 1.3, 0.5), target: V(1.3, 0.9, -0.8) },
  bed: { pos: V(-1.8, 1.45, 0.6), target: V(-3.0, 0.55, -1.9) },
  door: { pos: V(-1.4, 1.55, 1.75), target: V(-3.6, 1.15, 1.7) },
};
const NAP_POSE = { pos: V(-2.95, 0.98, -1.75), target: V(-2.7, 2.6, -0.4) };

export function buildCottage({ renderer, lowPower = false, isTouch = false, sound = null } = {}) {
  void isTouch;
  const BASE = { pos: BASE0.pos.clone(), target: BASE0.target.clone() };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030305);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 90);
  scene.add(camera);

  const aniso = Math.min(lowPower ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const T = makeCottageTextures(aniso);
  const env = makeEnv(renderer);
  const M = makeMaterials(T, env);

  // ---------------------------------------------------------------- build
  const backdrop = buildBackdrop({ z: -20, light: [4.55, 2.3] });
  scene.add(backdrop.mesh);
  const shell = buildShell(M, T);
  scene.add(shell.group);
  const fireplace = buildFireplace(M); scene.add(fireplace);
  const mantel = buildMantel(M, T); scene.add(mantel.group);
  const winFrame = buildWindowFrame(M); scene.add(winFrame);
  const glass = buildRainGlass(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
  glass.mesh.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, Z0 - WIN.depth + 0.12);
  scene.add(glass.mesh);
  const bed = buildBed(M);
  const arm = buildArmchair(M); arm.position.set(0.66, 0, -1.72); arm.rotation.y = -1.2; scene.add(arm);
  const side = buildSideTable(M); side.position.set(1.12, 0, -2.42); scene.add(side);
  const table = buildTable(M); table.position.set(1.5, 0, -0.6); scene.add(table);
  const ch1 = buildChair(M); ch1.position.set(0.72, 0, -0.55); ch1.rotation.y = Math.PI / 2 + 0.15; scene.add(ch1);
  const ch2 = buildChair(M); ch2.position.set(2.3, 0, -0.75); ch2.rotation.y = -Math.PI / 2 - 0.3; scene.add(ch2);
  const kitchen = buildKitchen(M, T); scene.add(kitchen.group);
  scene.add(buildRugs(M));
  const door = buildDoor(M);
  const doorObj = new THREE.Group(); doorObj.add(door.group); door.group.remove(door.hooks); scene.add(door.hooks);
  const chest = buildChest(M); chest.position.set(-3.3, 0, 0.1); chest.rotation.y = Math.PI / 2; scene.add(chest);
  // a low cabinet beside the chimney for the gramophone
  const cab = new THREE.Group();
  cab.add(box(0.56, 0.7, 0.44, M.woodDark, 0, 0.37, 0), box(0.6, 0.04, 0.48, M.wood, 0, 0.74, 0), box(0.52, 0.04, 0.4, M.wood, 0, 0.02, 0));
  cab.add(box(0.24, 0.5, 0.01, M.wood, -0.13, 0.38, 0.225), box(0.24, 0.5, 0.01, M.wood, 0.13, 0.38, 0.225));
  cab.position.set(-1.98, 0, -2.72); scene.add(cab);
  // pictures
  const p1 = picture(M, 0.56, 0.7, 0, 0.4, 0.06); p1.position.set(FIRE.x, 1.9, Z0 + FIRE.depth - 0.07); scene.add(p1);
  const p2 = picture(M, 0.3, 0.5, 0.402, 0.701, 0.04); p2.position.set(-3.0, 1.62, Z0 + 0.03); scene.add(p2);
  const p3 = picture(M, 0.36, 0.6, 0.703, 1.0, 0.045); p3.position.set(X1 - 0.03, 1.55, -0.2); p3.rotation.y = -Math.PI / 2; scene.add(p3);
  // candle flames on the mantel
  const candles = mantel.candles.map((p) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flame, color: new THREE.Color(2.4, 1.6, 0.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(p); s.scale.set(0.022, 0.05, 1); s.renderOrder = 5; scene.add(s);
    return s;
  });

  // ---------------------------------------------------------------- toys
  let napReq = false;
  let nap = null;
  const kit = buildToys({ M, T, sound, lowPower, stoveTop: kitchen.stoveTop, bed, onNap: () => { napReq = true; }, napping: () => !!nap || napReq });
  const objects = { ...kit.objects, door: doorObj };
  for (const [k, o] of Object.entries(objects)) { o.userData.key = k; o.name = k; if (!o.parent) scene.add(o); }
  kit.gram.group.position.set(-1.98, 0.76, -2.68); kit.gram.group.rotation.y = 0.35;
  scene.add(kit.steam.points);

  // ---------------------------------------------------------------- shadow casters: only the fire casts, so only the
  // furniture near it needs to be drawn into its shadow map
  scene.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  const casters = [fireplace, arm, table, ch1, ch2, cab, bed, kit.objects.dog, kit.gram.group];
  if (!lowPower) casters.push(side, mantel.group, kit.mbox.group);
  for (const o of casters) o.traverse((m) => { if (m.isMesh && !m.material.transparent && m.material.blending !== THREE.AdditiveBlending) m.castShadow = true; });

  // ---------------------------------------------------------------- draw-call diet: static props baked together per material
  const statics = new THREE.Group();
  scene.add(statics);
  for (const g of [shell.group, fireplace, mantel.group, winFrame, arm, side, table, ch1, ch2, kitchen.group, door.hooks, chest, cab, p1, p2, p3]) statics.attach(g);
  mergeStatic(statics, [kitchen.grille, shell.skin]);
  mergeStatic(bed);
  mergeStatic(door.group);
  mergeStatic(kit.gram.group, [kit.gram.plat, kit.gram.arm, kit.gram.bell, kit.gram.crank]);
  mergeStatic(kit.kettle.body, [kit.kettle.lid]);
  mergeStatic(kit.mbox.group, [kit.mbox.lid, kit.mbox.fig, kit.mbox.key]);
  mergeStatic(kit.lamp.group, [kit.lamp.knob]);
  mergeStatic(kit.fire.logs);
  for (const g of [kitchen.grille, kit.gram.arm, kit.gram.crank, kit.gram.plat, kit.mbox.fig, kit.mbox.key, kit.mbox.lid, kit.kettle.lid]) mergeStatic(g);

  // ---------------------------------------------------------------- lights
  const fireC = (FIRE.open[0] + FIRE.open[1]) / 2;
  const fireSpot = new THREE.SpotLight(0xff8a3c, 40, 0, 1.25, 1, 2);
  fireSpot.position.set(fireC, 0.42, Z0 + 0.45);
  fireSpot.target.position.set(fireC + 0.2, 0.1, 1.5);
  fireSpot.castShadow = true;
  const fsm = lowPower ? 512 : 1024;
  fireSpot.shadow.mapSize.set(fsm, fsm);
  fireSpot.shadow.camera.near = 0.1; fireSpot.shadow.camera.far = 12;
  fireSpot.shadow.bias = -0.0006; fireSpot.shadow.normalBias = 0.02; fireSpot.shadow.radius = 3;
  scene.add(fireSpot, fireSpot.target);
  const firePt = new THREE.PointLight(0xff9a50, 4, 0, 2);
  firePt.position.set(fireC, 0.55, Z0 + FIRE.depth + 0.7);
  scene.add(firePt);
  // the fire's glow reaching the rafters
  const ceilPt = new THREE.PointLight(0xff8a48, 1.2, 0, 2);
  ceilPt.position.set(fireC + 0.2, 2.1, Z0 + 1.4);
  scene.add(ceilPt);
  const lampPt = new THREE.PointLight(0xffb066, 3, 0, 2);
  lampPt.position.copy(kit.lampPos());
  scene.add(lampPt);
  const stovePt = new THREE.PointLight(0xff7a30, 0.5, 0, 2);
  stovePt.position.set(kitchen.stoveTop.x - 0.27, 0.45, kitchen.stoveTop.z + 0.6);
  scene.add(stovePt);
  const winFill = new THREE.PointLight(0x6f8cc8, 0.7, 0, 2);
  winFill.position.set((WIN.x0 + WIN.x1) / 2, 1.5, Z0 + 0.3);
  scene.add(winFill);
  const hemi = new THREE.HemisphereLight(0x8a6a58, 0x5a3a24, 0.5);
  scene.add(hemi);
  // the lighthouse beam brushing through the window
  const beam = new THREE.SpotLight(0xfff0d8, 0, 0, 0.075, 0.5, 1.0);
  const winC = V((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, Z0 - WIN.depth / 2);
  const beamOff = V(4.6, 7.0, -10.7);
  beam.position.copy(winC).add(beamOff);
  beam.target.position.copy(winC);
  // no shadow map for the beam (it would redraw the whole room): the cone is sized to the window instead
  beam.castShadow = false;
  scene.add(beam, beam.target);

  // ---------------------------------------------------------------- nap overlay (in front of the camera)
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0x050302, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
  dim.position.z = -0.2; dim.renderOrder = 9999; dim.frustumCulled = false; dim.visible = false;
  camera.add(dim);

  // ---------------------------------------------------------------- picking
  const hitboxes = [];
  const anchors = {};
  scene.updateMatrixWorld(true);
  for (const [k, o] of Object.entries(objects)) {
    const bx = new THREE.Box3();
    o.traverse((m) => {
      if (!m.isMesh || !m.visible || m.material.blending === THREE.AdditiveBlending || m.material.transparent) return;
      bx.expandByObject(m);
    });
    if (k === 'fire') { bx.min.y = 0; bx.max.y = 0.7; bx.min.x = FIRE.open[0]; bx.max.x = FIRE.open[1]; bx.max.z = Z0 + FIRE.depth + 0.05; }
    const pad = ['musicbox', 'oillamp', 'kettle'].includes(k) ? 0.06 : k === 'bed' || k === 'door' ? 0 : 0.05;
    bx.expandByScalar(pad);
    bx.max.y = Math.max(bx.max.y, bx.min.y + 0.3);
    const size = bx.getSize(V(0, 0, 0)), c = bx.getCenter(V(0, 0, 0));
    const hb = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.copy(c); hb.visible = false; hb.userData.key = k; hb.userData.vol = size.x * size.y * size.z;
    hb.updateMatrixWorld(true);
    hitboxes.push(hb);
    anchors[k] = V(c.x, bx.max.y - pad + 0.08, c.z);
  }
  anchors.kettle = () => kit.kettle.group.position.clone().add(V(0, 0.38, 0));
  anchors.bed.set(-3.0, 0.95, -1.6);
  anchors.door.set(X0 + 0.1, 2.15, 1.7);
  anchors.fire.set(fireC, 0.95, Z0 + FIRE.depth + 0.1);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // ---------------------------------------------------------------- camera state
  const home = { pos: BASE.pos.clone(), target: BASE.target.clone() };
  const cur = { pos: BASE.pos.clone(), target: BASE.target.clone() };
  let resting = 'home';
  let tween = null;
  let lookAmt = 1;
  let yawRange = 0.3;
  const lookS = { x: 0, y: 0 };
  const poseOf = (n) => (n === 'home' ? home : n === 'nap' ? NAP_POSE : FOCUS[n]);
  function go(name, dur) {
    return new Promise((resolve) => {
      if (tween) tween.resolve();
      tween = { from: { pos: cur.pos.clone(), target: cur.target.clone() }, name, t: 0, dur, resolve };
      resting = name;
    });
  }

  // ---------------------------------------------------------------- nap: ease down onto the pillow, dim, wake (~4s)
  function startNap() {
    if (nap) return;
    nap = { t: 0, back: resting === 'nap' ? 'home' : resting, woke: false, returned: false };
    go('nap', 1.4);
    sfxLullaby(sound);
  }
  function stepNap(dt) {
    if (!nap) { dim.visible = false; return; }
    nap.t += dt;
    const t = nap.t;
    const o = smooth(0.5, 1.7, t) * (1 - smooth(2.7, 3.5, t));
    dim.visible = o > 0.003;
    dim.material.opacity = o * 0.96;
    if (!nap.woke && t > 2.7) { nap.woke = true; sfxWake(sound); }
    if (!nap.returned && t > 2.9) { nap.returned = true; go(nap.back, 1.2); }
    if (t > 4.2) nap = null;
  }

  // ---------------------------------------------------------------- update
  const tmpDir = V(0, 0, 0), tmpAxis = V(0, 0, 0), up = V(0, 1, 0);
  let clock = 0;
  let pScale = 400;

  function update(dt, t, enter = 1, look = { x: 0, y: 0 }) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    clock += dt;
    const tt = t == null ? clock : t;

    if (napReq) { napReq = false; startNap(); }
    const k = kit.update(dt, tt, pScale);

    // firelight: a living flicker, brighter after a stoke
    const heat = k.fireHeat, fl = k.fireFlick;
    const fH = 0.75 + 0.25 * heat;
    fireSpot.intensity = 34 * fl * fH * (0.9 + 0.1 * Math.sin(tt * 5.3));
    firePt.intensity = 2.4 * fl * fH;
    fireSpot.position.x = fireC + Math.sin(tt * 3.7) * 0.03;
    firePt.position.y = 0.55 + Math.sin(tt * 4.3) * 0.03;
    hemi.intensity = 0.45 + 0.1 * (heat - 1);
    ceilPt.intensity = 1.3 * (0.85 + 0.15 * fl) * fH;
    lampPt.intensity = 1.3 * k.lampK;
    stovePt.intensity = 0.35 + 0.1 * Math.sin(tt * 7);
    kitchen.fireGlass.color.setRGB(3.2 * fl, 1.3 * fl, 0.4 * fl);
    candles.forEach((c, i) => {
      const f = 0.9 + 0.06 * Math.sin(tt * (11 + i * 2.3) + i) + 0.04 * Math.sin(tt * (23 + i));
      c.scale.set(0.02 * (0.95 + (f - 0.9)), 0.05 * f, 1);
      c.position.x = mantel.candles[i].x + Math.sin(tt * 6 + i) * 0.001;
    });

    // the lighthouse beam passes: window glare + a slab of light sliding across the room
    const toward = beamToward(tt);
    let a = beamAngle(tt);
    a = Math.atan2(Math.sin(a), Math.cos(a));
    if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
    backdrop.uniforms.uTime.value = tt;
    backdrop.uniforms.uAng.value = beamAngle(tt);
    beam.intensity = toward * 260;
    beam.position.copy(beamOff).applyAxisAngle(up, a * 1.4).add(winC);
    winFill.intensity = 0.6 + toward * 2.0;
    glass.uniforms.uTime.value = tt;
    glass.uniforms.uBeam.value = toward;
    glass.uniforms.uWarm.value = 0.6 + 0.25 * fl * fH;

    stepNap(dt);

    // camera
    const e = easeInOutCubic(clamp01(enter));
    home.pos.lerpVectors(ENTER0.pos, BASE.pos, e);
    home.target.lerpVectors(ENTER0.target, BASE.target, e);
    if (tween) {
      tween.t += dt / tween.dur;
      const kk = easeInOutCubic(clamp01(tween.t));
      const to = poseOf(tween.name);
      cur.pos.lerpVectors(tween.from.pos, to.pos, kk);
      cur.target.lerpVectors(tween.from.target, to.target, kk);
      if (tween.t >= 1) { const r = tween.resolve; tween = null; r(); }
    } else {
      const p = poseOf(resting);
      cur.pos.copy(p.pos); cur.target.copy(p.target);
    }
    const lk = 1 - Math.exp(-dt * 4);
    lookAmt += ((resting === 'home' && !nap ? 1 : 0.2) - lookAmt) * lk;
    const lx = Math.max(-1, Math.min(1, (look && look.x) || 0));
    const ly = Math.max(-1, Math.min(1, (look && look.y) || 0));
    lookS.x += (lx - lookS.x) * lk;
    lookS.y += (ly - lookS.y) * lk;
    tmpDir.copy(cur.target).sub(cur.pos);
    tmpDir.applyAxisAngle(up, -lookS.x * yawRange * lookAmt);
    tmpAxis.crossVectors(tmpDir, up).normalize();
    tmpDir.applyAxisAngle(tmpAxis, lookS.y * 0.1 * lookAmt);
    camera.position.copy(cur.pos);
    camera.position.y += Math.sin(tt * 0.5) * 0.006;
    camera.position.x += Math.sin(tt * 0.31) * 0.008;
    camera.lookAt(tmpDir.add(camera.position));
    camera.updateMatrixWorld();
    pScale = (renderer.domElement.height || 800) * camera.projectionMatrix.elements[5] * 0.5;
  }

  function resize(w, h) {
    const aspect = w / Math.max(1, h);
    // portrait: step back and widen the lens so the fire, dog, gramophone, table lamp and kettle stay in frame
    const pk = clamp01((1.0 - aspect) / 0.5);
    BASE.pos.set(0.15 + 0.25 * pk, 1.62 + 0.1 * pk, 3.3 + 0.8 * pk);
    BASE.target.set(-0.1 + 0.5 * pk, 1.02 - 0.08 * pk, -3.0);
    ENTER0.pos.set(-2.5 + 0.6 * pk, 1.68, 1.75 + 0.8 * pk);
    yawRange = 0.3 + 0.25 * pk;
    const dist = BASE.pos.z - Z0;
    const tanH = 3.0 / dist;
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(tanH / aspect)), 50, 75);
    camera.aspect = aspect;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  function pick(x, y) {
    ndc.set(x, y);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    if (!hits.length) return null;
    let best = hits[0];
    for (const hh of hits) if (hh.distance < hits[0].distance + 0.6 && hh.object.userData.vol < best.object.userData.vol) best = hh;
    return best.object.userData.key;
  }

  // labels for every pickable key (toy labels change as you play)
  const labels = {};
  for (const key of Object.keys(kit.toys)) Object.defineProperty(labels, key, { enumerable: true, get: () => kit.toys[key].label });
  Object.defineProperty(labels, 'door', { enumerable: true, get: () => 'Back to the lighthouse' });

  resize(16, 10);
  update(0, 0, 0, { x: 0, y: 0 });

  return {
    scene, camera, update, pick, objects, resize, labels,
    toys: kit.toys,
    poke: (key) => { try { kit.poke(key); } catch (e) { /* a toy must never break the cottage */ } },
    anchor: (key) => { const a = anchors[key]; return a ? (typeof a === 'function' ? a() : a.clone()) : null; },
    focus: (key) => (FOCUS[key] ? go(key, 0.9) : Promise.resolve()),
    unfocus: () => go('home', 0.9),
    // snap back to the home pose (used when re-entering the cottage)
    reset: () => { if (tween) { const r = tween.resolve; tween = null; r(); } resting = 'home'; },
    nap: () => kit.poke('bed'),
    get napping() { return !!nap; },
    stopAudio: () => kit.dispose(),
    _kit: kit,
  };
}
