// The night-shift keeper's watch room. See CONTRACT.md "Room (src/room.js) interface".
import * as THREE from 'three';
import { makeTextures } from './room-textures.js';
import { makeToyTextures } from './room-tex-toys.js';
import { buildSky } from './room-sky.js';
import {
  makeMaterials, buildShell, buildStairs, buildDesk, buildChair, buildRug, buildBookshelf, buildChart,
  buildLogbook, buildRadio, buildOilLamp, buildMug, buildTelescope, buildSignalLamp,
} from './room-props.js';
import { buildToys } from './room-toys.js';
import { buildDressing } from './room-dressing.js';
import { mergeStatic } from './room-merge.js';
import { buildComputer } from './room-computer.js';
import { buildDoor } from './room-door.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const BASE0 = { pos: V(0, 1.65, 3.4), target: V(0, 1.25, -3.2) };
const ENTER0 = { pos: V(0, 1.75, 1.2), target: V(0, 1.55, -4.5) };
const FOCUS = {
  logbook: { pos: V(-0.5, 1.52, -3.1), target: V(-0.55, 0.84, -4.2) },
  radio: { pos: V(0.58, 1.28, -3.5), target: V(0.94, 1.03, -4.56) },
  // square on to the little CRT (computer at x 0.3, z -4.52, turned -0.12)
  computer: { pos: V(0.23, 1.07, -3.86), target: V(0.33, 1.035, -4.66) },
  door: { pos: V(1.67, 1.5, -2.92), target: V(2.96, 1.2, -5.18) },
  telescope: { pos: V(0.45, 1.55, -1.95), target: V(1.32, 1.2, -3.65) },
  lamp: { pos: V(-0.75, 1.35, -2.45), target: V(-1.5, 0.72, -3.8) },
  // at the foot of the spiral stair, looking up through the hatch toward the lantern room
  stairs: { pos: V(1.55, 1.25, -0.15), target: V(3.45, 4.7, -2.35) },
};

function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x0a0c10, side: THREE.BackSide })));
  const panel = (w, h, pos, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(7, 3.5, V(0, 1.5, -8), new THREE.Color(0.35, 0.48, 0.8));
  panel(2.2, 2.2, V(-5, 1, -3), new THREE.Color(6, 3.4, 1.4));
  panel(4, 1.5, V(4, 3, 4), new THREE.Color(1.4, 0.8, 0.45));
  panel(9, 9, V(0, -7, 0), new THREE.Color(0.14, 0.08, 0.045));
  panel(9, 3, V(0, 7, 2), new THREE.Color(0.25, 0.2, 0.17));
  const tex = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return tex;
}

export function buildRoom({ renderer, lowPower = false, isTouch = false, sound = null } = {}) {
  const BASE = { pos: BASE0.pos.clone(), target: BASE0.target.clone() };
  const FLASH_POSE = { pos: V(-0.7, 1.7, -1.9), target: V(0.6, -0.3, -16) };
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 90);

  const aniso = Math.min(lowPower ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const T = makeTextures(aniso);
  const env = makeEnv(renderer);
  const M = makeMaterials(T, env);
  const TT = makeToyTextures();

  // ---------------------------------------------------------------- build
  const sky = buildSky();
  scene.add(sky.mesh);
  const shell = buildShell(M, lowPower, TT);
  scene.add(shell.group);
  const stairs = buildStairs(M); scene.add(stairs);
  const desk = buildDesk(M); scene.add(desk);
  const chair = buildChair(M);
  chair.position.set(0.22, 0, -3.62); chair.rotation.y = Math.PI - 0.35;
  scene.add(chair);
  scene.add(buildRug(M));
  const shelf = buildBookshelf(M), chart = buildChart(M);
  scene.add(shelf, chart);
  const oil = buildOilLamp(M, T); scene.add(oil.group);
  const mug = buildMug(M, T); scene.add(mug.group);
  const dressing = buildDressing(M, T, TT, env, lowPower);
  scene.add(dressing.group);

  const logbook = buildLogbook(M, T);
  const radio = buildRadio(M, T);
  // desk layout with the computer: oil lamp far left, logbook left of centre, computer right of centre,
  // radio at the back right corner, the mug by the mouse where a keeper would actually leave it
  logbook.position.set(-0.55, 0.82, -4.13); logbook.rotation.y = 0.12;
  radio.group.position.set(0.92, 0.82, -4.53); radio.group.rotation.y = -0.34;
  mug.group.position.set(0.86, 0.82, -4.08);
  const computer = buildComputer(M, T);
  computer.group.position.set(0.3, 0.82, -4.52); computer.group.rotation.y = -0.12;
  const door = buildDoor(M, T, -0.52);
  const telescope = buildTelescope(M);
  const lamp = buildSignalLamp(M, T);
  const objects = { telescope, radio: radio.group, logbook, lamp: lamp.group, stairs, computer: computer.group, door: door.group };

  // lights referenced by the toys (oil lamp wick dims the warm fill too)
  const fill = new THREE.PointLight(0xffb27a, 5.5, 0, 2);
  const camera0 = camera;
  const toyKit = buildToys({ M, T, TT, env, sound, lowPower, oil, mug, fill, camera: camera0, dressing });
  for (const [k, o] of Object.entries(toyKit.objects)) objects[k] = o;
  for (const [k, o] of Object.entries(objects)) { o.userData.key = k; o.name = k; if (!o.parent) scene.add(o); }

  if (lowPower) {
    // small props stop casting; walls, ceiling, window frame, desk, chair, telescope and crate keep their shadows
    for (const o of [logbook, radio.group, computer.group, oil.group, mug.group, shelf, chart, stairs, lamp.head, toyKit.objects.cat]) {
      o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    }
  }

  // ---------------------------------------------------------------- draw-call diet: bake static furniture
  mergeStatic(shell.group);
  mergeStatic(desk); mergeStatic(chair); mergeStatic(shelf); mergeStatic(chart);
  mergeStatic(telescope); mergeStatic(logbook); mergeStatic(radio.group);
  mergeStatic(lamp.group, lamp.slats);
  mergeStatic(oil.group, [oil.knob]); mergeStatic(oil.knob);
  mergeStatic(mug.group, [mug.coffee]);
  mergeStatic(stairs);
  mergeStatic(computer.group); mergeStatic(door.group);

  // ---------------------------------------------------------------- lights
  const moon = new THREE.DirectionalLight(0x9db8ff, 4.2);
  moon.position.set(-3, 7, -14);
  moon.target.position.set(0.8, 0, -1);
  moon.castShadow = true;
  const sm = lowPower ? 1024 : 2048;
  moon.shadow.mapSize.set(sm, sm);
  Object.assign(moon.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 4, far: 32 });
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.025;
  moon.shadow.radius = 2;
  scene.add(moon, moon.target);

  fill.position.set(-0.5, 3.0, -2.2);
  scene.add(fill);
  const spill = new THREE.PointLight(0x86a6e8, 3.0, 0, 2);
  spill.position.set(0, 2.1, -5.2);
  scene.add(spill);
  const hemi = new THREE.HemisphereLight(0x56627a, 0x3a2416, 0.3);
  scene.add(hemi);

  // ---------------------------------------------------------------- dust motes in the moonbeam
  const L = moon.target.position.clone().sub(moon.position).normalize();
  const DN = lowPower ? 70 : 220;
  const dpos = new Float32Array(DN * 3);
  const dbase = [];
  for (let i = 0; i < DN; i++) {
    const w = V((Math.random() * 2 - 1) * 1.8, 0.95 + Math.random() * 2.1, -5.7);
    const sMax = w.y / -L.y;
    const p = w.clone().addScaledVector(L, Math.random() * sMax * 0.85);
    dbase.push({ p, ph: Math.random() * 100, sp: 0.2 + Math.random() * 0.5 });
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({
    map: T.glow, size: 0.025, sizeAttenuation: true, color: new THREE.Color(0.75, 0.85, 1.1),
    transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 8;
  scene.add(dust);

  // ---------------------------------------------------------------- picking
  const hitboxes = [];
  const anchors = {};
  scene.updateMatrixWorld(true);
  for (const [k, o] of Object.entries(objects)) {
    const box = new THREE.Box3();
    o.traverse((m) => { if (m.isMesh && m.visible && m.material.visible !== false && m.material.blending !== THREE.AdditiveBlending) box.expandByObject(m); });
    const pad = k === 'stairs' ? 0 : k === 'door' ? 0.04 : k === 'computer' ? 0.05 : ['cat', 'bell', 'barometer', 'clock', 'bottle', 'mug', 'oillamp'].includes(k) ? 0.06 : 0.1;
    box.expandByScalar(pad);
    box.max.y = Math.max(box.max.y, box.min.y + 0.45); // flat things (the logbook) get a taller target
    const size = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0));
    const hb = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.copy(c); hb.visible = false; hb.userData.key = k; hb.userData.vol = size.x * size.y * size.z;
    hb.updateMatrixWorld(true);
    hitboxes.push(hb);
    anchors[k] = V(c.x, box.max.y - pad + 0.08, c.z);
  }
  anchors.telescope.set(1.25, 1.62, -3.75);
  anchors.stairs = V(2.75, 2.3, -1.75);
  anchors.bell.y += 0.02;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // ---------------------------------------------------------------- camera state
  const home = { pos: BASE.pos.clone(), target: BASE.target.clone() };
  const cur = { pos: BASE.pos.clone(), target: BASE.target.clone() };
  let resting = 'home';
  let tween = null;
  let lookAmt = 1;
  const lookS = { x: 0, y: 0 };
  const poseOf = (n) => (n === 'home' ? home : n === 'flash' ? FLASH_POSE : FOCUS[n]);
  function go(name, dur) {
    return new Promise((resolve) => {
      if (tween) tween.resolve();
      tween = { from: { pos: cur.pos.clone(), target: cur.target.clone() }, name, t: 0, dur, resolve };
      resting = name;
    });
  }

  // ---------------------------------------------------------------- flash sequence (driven by update dt)
  const FL = {
    pattern: [[1.0, 0.2], [1.36, 0.2], [1.72, 0.55], [2.45, 0.2]],
    travel: [2.55, 4.15],
    replies: [[4.9, 0.28], [5.45, 0.28], [6.0, 0.42]],
    end: 6.55,
  };
  let flash = null;
  let slatOpen = 0;
  let radioOn = false, radioGlow = 0;

  function flashLamp(opts = {}) {
    if (flash) return flash.promise;
    const back = resting === 'flash' ? 'home' : resting;
    let resolve;
    const promise = new Promise((r) => (resolve = r));
    flash = { t: 0, back, resolve, promise, opts, fired: new Set() };
    go('flash', 0.95);
    lamp.shaft.visible = true;
    return promise;
  }

  function stepFlash(dt) {
    if (!flash) { sky.uniforms.uOutI.value = 0; sky.uniforms.uReply.value = 0; return 0; }
    const f = flash; f.t += dt; const t = f.t;
    let on = 0;
    FL.pattern.forEach(([s, d], i) => {
      if (t >= s && t < s + d) on = 1;
      if (t >= s && !f.fired.has('f' + i)) { f.fired.add('f' + i); f.opts.onFlash && f.opts.onFlash(i); }
    });
    const tp = clamp01((t - FL.travel[0]) / (FL.travel[1] - FL.travel[0]));
    sky.uniforms.uOutP.value = 1 - Math.pow(1 - tp, 2.2);
    sky.uniforms.uOutI.value = (t > FL.travel[0] && t < FL.travel[1]) ? smooth(0, 0.08, tp) * (1 - smooth(0.82, 1, tp)) : 0;
    let rep = 0;
    FL.replies.forEach(([s, d], i) => {
      if (t >= s && t < s + d) rep = Math.max(rep, Math.sin(((t - s) / d) * Math.PI) ** 0.6);
      if (t >= s && !f.fired.has('r' + i)) { f.fired.add('r' + i); f.opts.onReply && f.opts.onReply(i); }
    });
    sky.uniforms.uReply.value = rep;
    // faint lingering glow on the horizon before the reply, as if something is out there
    if (t >= FL.end) {
      flash = null;
      sky.uniforms.uOutI.value = 0; sky.uniforms.uReply.value = 0;
      go(f.back, 1.0);
      f.resolve();
    }
    return on;
  }

  // ---------------------------------------------------------------- update
  let fov = 50;
  const tmpDir = V(0, 0, 0), tmpAxis = V(0, 0, 0), up = V(0, 1, 0);
  let clock = 0;

  function update(dt, t, enter = 1, look = { x: 0, y: 0 }) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    clock += dt;
    const tt = t == null ? clock : t;

    // toys first (wick level feeds the lamp below)
    toyKit.update(dt, tt);
    const wk = toyKit.wickK;

    // oil lamp flicker, scaled by the wick
    const fl = 0.86 + 0.07 * Math.sin(tt * 11.3 + Math.sin(tt * 3.1) * 2) + 0.05 * Math.sin(tt * 23.7) + 0.03 * Math.sin(tt * 41.3 + 1.3);
    const fs = Math.sqrt(wk);
    oil.light.intensity = 2.8 * fl * wk;
    oil.flame.scale.set(0.024 * (0.95 + (fl - 0.86) * 0.6) * (0.55 + 0.45 * fs), 0.055 * fl * (0.35 + 0.65 * fs), 1);
    oil.flame.position.y = 0.312 - (1 - fs) * 0.012;
    oil.flame.position.x = Math.sin(tt * 7.3) * 0.0015;
    oil.halo.material.opacity = 0.3 * fl * (0.25 + 0.75 * wk);
    oil.halo.scale.setScalar(0.3 * (0.6 + 0.4 * fs));
    fill.intensity = 5.5 * (0.22 + 0.78 * wk);
    hemi.intensity = 0.3 * (0.6 + 0.4 * wk);

    // steam (mug.steamK: fuller mug = more steam, a sip makes it puff)
    const sk = mug.steamK == null ? 1 : mug.steamK;
    for (const s of mug.steam) {
      const k = (tt * 0.22 + s.userData.ph) % 1;
      s.position.set(Math.sin(tt * 1.3 + s.userData.ph * 9) * 0.012 * (1 + k * 2), 0.1 + k * 0.22, Math.cos(tt * 0.9 + s.userData.ph * 5) * 0.008);
      const sc = (0.04 + k * 0.09) * (1 + Math.max(0, sk - 1) * 0.4);
      s.scale.set(sc, sc * 1.3, 1);
      s.material.opacity = Math.min(0.4, 0.12 * sk) * Math.sin(k * Math.PI) * (1 - k * 0.4);
    }

    // stove + the stairwell: a slow sweep of the big lens somewhere above
    dressing.update(dt, tt, wk);
    computer.update(dt, tt);
    door.update(dt);
    const sweep = Math.pow(Math.max(0, Math.sin(tt * 0.55)), 6);
    shell.hole.material.color.setRGB(0.32 + 0.9 * sweep, 0.28 + 0.75 * sweep, 0.24 + 0.55 * sweep);

    // dust
    for (let i = 0; i < DN; i++) {
      const d = dbase[i];
      const a = tt * 0.15 * d.sp + d.ph;
      dpos[i * 3] = d.p.x + Math.sin(a) * 0.12 + Math.sin(a * 2.3) * 0.03;
      dpos[i * 3 + 1] = d.p.y + Math.sin(a * 0.7 + 1.3) * 0.1;
      dpos[i * 3 + 2] = d.p.z + Math.cos(a * 0.8) * 0.12;
    }
    dgeo.attributes.position.needsUpdate = true;

    // radio dial
    radioGlow += ((radioOn ? 1 : 0) - radioGlow) * (1 - Math.exp(-dt * 4));
    radio.dialMat.emissiveIntensity = (1.2 + radioGlow * 1.8) * (radioOn ? 0.97 + 0.03 * Math.sin(tt * 30) : 1);
    radio.light.intensity = 0.12 + radioGlow * 0.5;

    // sky + flash
    sky.uniforms.uTime.value = tt;
    const on = stepFlash(dt);
    slatOpen += ((flash ? (on ? 1 : 0.25) : 0) - slatOpen) * (1 - Math.exp(-dt * 38));
    const restAngle = 1.0;
    lamp.slats.forEach((s, i) => { s.rotation.x = restAngle + (Math.PI / 2 - 0.05 - restAngle) * slatOpen; });
    lamp.lensMat.emissiveIntensity = 0.35 + slatOpen * 16;
    lamp.light.intensity = slatOpen * 10;
    lamp.shaftMat.uniforms.uI.value = slatOpen;
    lamp.glowS.material.opacity = slatOpen * 0.9;
    if (!flash && slatOpen < 0.01) lamp.shaft.visible = false;

    // camera
    const e = easeInOutCubic(clamp01(enter));
    home.pos.lerpVectors(ENTER0.pos, BASE.pos, e);
    home.target.lerpVectors(ENTER0.target, BASE.target, e);
    if (tween) {
      tween.t += dt / tween.dur;
      const k = easeInOutCubic(clamp01(tween.t));
      const to = poseOf(tween.name);
      cur.pos.lerpVectors(tween.from.pos, to.pos, k);
      cur.target.lerpVectors(tween.from.target, to.target, k);
      if (tween.t >= 1) { const r = tween.resolve; tween = null; r(); }
    } else {
      const p = poseOf(resting);
      cur.pos.copy(p.pos); cur.target.copy(p.target);
    }
    const lk = 1 - Math.exp(-dt * 4);
    lookAmt += ((resting === 'home' ? 1 : 0.22) - lookAmt) * lk;
    const lx = Math.max(-1, Math.min(1, (look && look.x) || 0));
    const ly = Math.max(-1, Math.min(1, (look && look.y) || 0));
    lookS.x += (lx - lookS.x) * lk;
    lookS.y += (ly - lookS.y) * lk;

    tmpDir.copy(cur.target).sub(cur.pos);
    tmpDir.applyAxisAngle(up, -lookS.x * 0.3 * lookAmt);
    tmpAxis.crossVectors(tmpDir, up).normalize();
    tmpDir.applyAxisAngle(tmpAxis, lookS.y * 0.1 * lookAmt);
    camera.position.copy(cur.pos);
    camera.position.y += Math.sin(tt * 0.5) * 0.006;
    camera.position.x += Math.sin(tt * 0.31) * 0.008;
    camera.lookAt(tmpDir.add(camera.position));
    camera.updateMatrixWorld();
  }

  function resize(w, h) {
    const aspect = w / Math.max(1, h);
    // portrait: step a little closer and widen the lens so lamp (x -1.45) and telescope (x 1.4) stay on screen
    const pk = clamp01((1.0 - aspect) / 0.5);
    BASE.pos.set(0, 1.65, 3.4 - 0.5 * pk);
    BASE.target.set(0, 1.25 - 0.08 * pk, -3.2);
    FLASH_POSE.target.set(0.6 - 3.8 * pk, -0.3 - 0.6 * pk, -16);
    const tanH = 2.2 / (BASE.pos.z + 3.65);
    fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(tanH / aspect)), 46, 75);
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
    // overlapping boxes (mug inside the logbook's box, say): the smallest nearby box wins
    let best = hits[0];
    for (const h of hits) if (h.distance < hits[0].distance + 3.5 && h.object.userData.vol < best.object.userData.vol) best = h;
    return best.object.userData.key;
  }

  update(0, 0, 0, { x: 0, y: 0 });

  return {
    scene, camera, update, pick, objects, resize,
    toys: toyKit.toys,
    poke: (key) => { try { toyKit.poke(key); } catch (e) { /* a toy must never break the room */ } },
    anchor: (key) => (anchors[key] ? anchors[key].clone() : null),
    focus: (key) => (FOCUS[key] ? go(key, 0.9) : Promise.resolve()),
    unfocus: () => go('home', 0.9),
    flashLamp,
    setRadioOn: (v) => { radioOn = !!v; },
  };
}

