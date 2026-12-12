// Cottage toys: fire, kettle, gramophone, dog, music box, oil lamp, bed. Objects + behaviour + labels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, mesh, box, rod, lathe, add, FIRE, Z0 } from './cottage-props.js';
import {
  live, fireBed, kettleLoop, sfxStoke, sfxPop, sfxClank, sfxSnort, sfxThumps, sfxWoof, sfxLamp,
  sfxMusicBox, musicBoxTimes, Gramophone, sfxCreak,
} from './cottage-sfx.js';

const PI = Math.PI;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const lastPick = new WeakMap();
const pickOne = (arr) => {
  let i = Math.floor(Math.random() * arr.length);
  if (arr.length > 1 && i === lastPick.get(arr)) i = (i + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
  lastPick.set(arr, i);
  return arr[i];
};

// ---------------------------------------------------------------- particles with per-point size + alpha
export function makeParticles(n, map, { additive = true, color = new THREE.Color(1, 1, 1) } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uScale: { value: 400 }, uColor: { value: color } },
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aAlpha; varying float vA; uniform float uScale;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = aAlpha;
        gl_PointSize = aSize * uScale / max(0.05, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor; varying float vA;
      void main(){ vec4 t = texture2D(uMap, gl_PointCoord); if (vA < 0.003) discard; gl_FragColor = vec4(uColor * t.rgb, t.a * vA); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return { points: pts, pos, size, alpha, geo, mat, n };
}

// ---------------------------------------------------------------- flame sheets (animated fbm, additive)
function flameMaterial(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uI: { value: 1 }, uSeed: { value: seed } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `varying vec2 vUv; varying float vFace; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0);
      vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv; varying float vFace; uniform float uTime, uI, uSeed;
      float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.1; a*=.5; } return s; }
      void main(){
        vec2 uv = vUv;
        float t = uTime*1.7 + uSeed*10.0;
        float x = (uv.x - 0.5)*2.0;
        // several tongues: a ripple across x that rises
        float n = fbm(vec2(uv.x*4.0 + uSeed*3.0, uv.y*2.4 - t));
        float n2 = fbm(vec2(uv.x*9.0 - uSeed, uv.y*4.0 - t*1.6));
        float tongues = 0.18*sin(x*7.0 + uSeed*5.0 + sin(t*0.7)*1.5) * smoothstep(0.1, 0.6, uv.y);
        float body = (1.0 - abs(x)*abs(x)*1.2) * 1.0 - uv.y*(1.35 - 0.3*uI) + (n - 0.5)*1.1 + (n2 - 0.5)*0.4 + tongues;
        body *= smoothstep(0.0, 0.08, uv.y);
        float f = smoothstep(0.02, 0.45, body) * smoothstep(1.0, 0.7, uv.y) * smoothstep(0.08, 0.4, vFace);
        vec3 c = mix(vec3(0.7,0.08,0.01), vec3(1.5,0.42,0.05), smoothstep(0.05, 0.4, body));
        c = mix(c, vec3(2.0,1.05,0.25), smoothstep(0.4, 0.85, body));
        c = mix(c, vec3(2.6,1.9,0.9), smoothstep(0.95, 1.25, body));
        // a touch of blue at the root
        c = mix(c, vec3(0.3,0.4,1.2), smoothstep(0.12, 0.0, uv.y) * 0.5);
        gl_FragColor = vec4(c * f * (0.22 + 0.22*uI), 1.0);
      }`,
  });
}

// ================================================================= builders
function buildFire(M, T, lowPower) {
  const g = new THREE.Group();
  const cx = (FIRE.open[0] + FIRE.open[1]) / 2, cz = Z0 + 0.27;
  g.position.set(cx, 0.05, cz);
  // embers bed + logs
  const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.6, 0.12), map: T.ember });
  const emb = mesh(new THREE.SphereGeometry(0.28, 20, 8, 0, PI * 2, 0, PI / 2), emberMat, false, false);
  emb.scale.set(1, 0.16, 0.55); emb.position.y = 0.0;
  g.add(emb);
  const logs = new THREE.Group();
  const logGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.55, 10);
  [[0, 0.05, 0.04, 0.12, 0], [0.02, 0.05, -0.07, -0.15, 0.1], [-0.03, 0.13, 0.0, 0.4, 0.15], [0.05, 0.12, -0.01, -0.5, -0.12]].forEach(([x, y, z, ry, rx]) => {
    const l = mesh(logGeo, M.bark, true, false);
    l.rotation.set(rx, ry, PI / 2); l.position.set(x, y, z);
    logs.add(l);
  });
  // glowing log undersides
  const glowLog = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 0.15), map: T.ember });
  const gl1 = mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.5, 10, 1, false, PI * 0.7, PI * 0.6), glowLog, false, false);
  gl1.rotation.set(0, 0.12, PI / 2); gl1.position.set(0, 0.048, 0.04); logs.add(gl1);
  g.add(logs);
  // flame sheets
  const flames = [];
  const fg = new THREE.PlaneGeometry(0.6, 0.72);
  fg.translate(0, 0.36, 0);
  const NF = lowPower ? 2 : 4;
  for (let i = 0; i < NF; i++) {
    const f = new THREE.Mesh(fg, flameMaterial(i * 1.37));
    f.rotation.y = NF === 4 ? [-1.15, -0.45, 0.45, 1.15][i] : [-0.6, 0.6][i];
    f.position.x = (i - (NF - 1) / 2) * 0.05;
    f.position.y = 0.04;
    f.renderOrder = 5;
    g.add(f);
    flames.push(f);
  }
  // glow haze in the opening
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: new THREE.Color(1.0, 0.45, 0.12), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(1.0, 0.7, 1); halo.position.set(0, 0.28, 0.12); halo.renderOrder = 6;
  g.add(halo);
  // sparks
  const sp = makeParticles(lowPower ? 40 : 90, T.glow, { color: new THREE.Color(3.0, 1.4, 0.4) });
  sp.points.renderOrder = 7;
  g.add(sp.points);
  const sparks = [];
  for (let i = 0; i < sp.n; i++) sparks.push({ life: 0, max: 1, p: V(0, 0, 0), v: V(0, 0, 0), s: 0.01 });
  return { group: g, logs, emberMat, glowLog, flames, halo, sp, sparks, emb };
}

function buildKettle(M) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const prof = [[0, 0], [0.1, 0], [0.118, 0.015], [0.125, 0.05], [0.115, 0.1], [0.085, 0.14], [0.05, 0.155], [0.045, 0.16], [0, 0.16]];
  body.add(mesh(lathe(prof, 26), M.copper));
  // spout: tube along a curve
  const curve = new THREE.CatmullRomCurve3([V(0.09, 0.05, 0), V(0.15, 0.09, 0), V(0.19, 0.15, 0), V(0.215, 0.18, 0)]);
  const spout = mesh(new THREE.TubeGeometry(curve, 10, 0.017, 8, false), M.copper);
  body.add(spout);
  const tip = mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.035, 10), M.brass);
  tip.position.set(0.22, 0.188, 0); tip.rotation.z = -0.9; body.add(tip);
  // handle
  const hc = new THREE.CatmullRomCurve3([V(-0.06, 0.15, 0), V(-0.05, 0.27, 0), V(0.05, 0.27, 0), V(0.06, 0.15, 0)]);
  body.add(mesh(new THREE.TubeGeometry(hc, 14, 0.008, 6, false), M.iron));
  const grip = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.09, 10), M.woodDark);
  grip.rotation.z = PI / 2; grip.position.set(0, 0.27, 0); body.add(grip);
  const lid = new THREE.Group();
  lid.add(mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.015, 18), M.copper));
  const knob = mesh(new THREE.SphereGeometry(0.018, 10, 8), M.woodDark); knob.position.y = 0.018; lid.add(knob);
  lid.position.y = 0.165;
  body.add(lid);
  g.add(body);
  const tipLocal = V(0.235, 0.205, 0);
  return { group: g, body, lid, tipLocal };
}

function buildGramophone(M, T) {
  const g = new THREE.Group();
  const walnut = M.woodDark;
  g.add(box(0.36, 0.13, 0.34, walnut, 0, 0.065, 0));
  g.add(box(0.38, 0.02, 0.36, M.wood, 0, 0.005, 0));
  g.add(box(0.37, 0.015, 0.35, M.wood, 0, 0.135, 0));
  // crank on the side
  const crank = new THREE.Group();
  crank.add(rod(V(0, 0, 0), V(0, 0, 0.06), 0.006, M.brass));
  crank.add(rod(V(0, 0, 0.06), V(0, -0.07, 0.06), 0.005, M.brass));
  const kn = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 8), M.woodDark); kn.rotation.x = PI / 2; kn.position.set(0, -0.07, 0.08); crank.add(kn);
  crank.position.set(0.1, 0.07, 0.17);
  g.add(crank);
  // platter + record
  const plat = new THREE.Group();
  plat.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 32), M.iron));
  const rec = mesh(new THREE.CircleGeometry(0.145, 40), new THREE.MeshStandardMaterial({ map: T.record, roughness: 0.25, metalness: 0.1 }));
  rec.rotation.x = -PI / 2; rec.position.y = 0.0065;
  plat.add(rec);
  const sp = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 6), M.brass); sp.position.y = 0.015; plat.add(sp);
  plat.position.set(-0.02, 0.15, 0);
  g.add(plat);
  // tone arm: pivot at back right, swings over the record
  const arm = new THREE.Group();
  arm.add(mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.03, 12), M.brass));
  arm.add(rod(V(0, 0.02, 0), V(-0.05, 0.03, 0.17), 0.006, M.brass));
  const head = box(0.03, 0.02, 0.04, M.brass, -0.055, 0.025, 0.185);
  arm.add(head);
  arm.position.set(0.14, 0.155, -0.13);
  g.add(arm);
  // horn: neck from the back of the box, then a big flared bell toward the room
  const hornG = new THREE.Group();
  const neckCurve = new THREE.CatmullRomCurve3([V(0.12, 0.14, -0.13), V(0.14, 0.26, -0.16), V(0.1, 0.36, -0.12), V(0.04, 0.4, -0.04)]);
  hornG.add(mesh(new THREE.TubeGeometry(neckCurve, 12, 0.022, 8, false), M.brass));
  const bell = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 18; i++) { const k = i / 18; pts.push([0.024 + 0.27 * Math.pow(k, 3.0) + 0.004 * Math.sin(k * 30) * k, k * 0.5]); }
  const bg = lathe(pts, 12); // 12 petals read as a fluted horn
  const bm = new THREE.MeshStandardMaterial({ color: 0xc89b55, metalness: 1, roughness: 0.28, envMap: M.brass.envMap, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const bellMesh = mesh(bg, bm);
  bell.add(bellMesh);
  // dark throat
  const throat = mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0x0a0806 }), false, false);
  throat.rotation.x = -PI / 2; throat.position.y = 0.02; bell.add(throat);
  bell.position.set(0.04, 0.4, -0.04);
  // point the bell up and toward +x/+z (the room)
  bell.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.75, 0.62, 0.25).normalize());
  hornG.add(bell);
  g.add(hornG);
  return { group: g, plat, arm, bell, crank };
}

function furSphere(ws, hs, v0 = 0.1) {
  const geo = new THREE.SphereGeometry(1, ws, hs);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), v0 + uv.getY(i) * (0.98 - v0));
  return geo;
}
function xf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  return geo.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s)));
}
function uvFill(geo, u, v) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v); return geo; }
const SW = { cream: [0.125, 0.035], dark: [0.375, 0.035], pink: [0.625, 0.035], ear: [0.875, 0.035] };
const mergeG = (a) => mergeGeometries(a.map((q) => (q.index ? q.toNonIndexed() : q)));

function buildDog(T) {
  const mat = new THREE.MeshStandardMaterial({ map: T.fur, roughness: 0.9, color: new THREE.Color(0.86, 0.8, 0.76) });
  const g = new THREE.Group();
  const S = furSphere(20, 14), s = () => S.clone();
  // body lying down, facing +x
  const torso = new THREE.Group();
  // one smooth lathed body (haunch, waist, deep chest) lying on its belly
  const prof = [[0, -0.43], [0.07, -0.41], [0.13, -0.37], [0.165, -0.3], [0.172, -0.23], [0.158, -0.14], [0.14, -0.04], [0.142, 0.06], [0.155, 0.16], [0.16, 0.24], [0.145, 0.31], [0.1, 0.36], [0.04, 0.385], [0, 0.39]];
  const lg = lathe(prof, 22);
  lg.rotateZ(-PI / 2);
  { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) * 0.86; if (y < -0.12) y = -0.12 - (y + 0.12) * 0.25; p.setY(i, y + 0.155); } lg.computeVertexNormals(); }
  { const uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 0.12 + uv.getY(i) * 0.85); }
  const bodyGeo = mergeG([
    lg,
    // hind leg folded on the visible side + foot
    xf(s(), { p: [-0.22, 0.11, 0.135], s: [0.16, 0.105, 0.07], r: [0, 0, 0.25] }),
    xf(new THREE.CapsuleGeometry(0.034, 0.18, 4, 8), { p: [-0.2, 0.035, 0.175], r: [0, 0.1, PI / 2] }),
    uvFill(xf(s(), { p: [-0.07, 0.03, 0.18], s: [0.07, 0.033, 0.045] }), ...SW.cream),
    // chest bib
    uvFill(xf(new THREE.SphereGeometry(1, 12, 8), { p: [0.3, 0.13, 0.0], s: [0.075, 0.1, 0.1] }), ...SW.cream),
  ]);
  torso.add(mesh(bodyGeo, mat));
  g.add(torso);
  // front legs stretched forward, paws
  const legs = mergeG([
    ...[-0.08, 0.08].flatMap((z) => [
      xf(new THREE.CapsuleGeometry(0.04, 0.26, 4, 8), { p: [0.44, 0.042, z], r: [0, 0, PI / 2] }),
      uvFill(xf(new THREE.SphereGeometry(1, 10, 8), { p: [0.6, 0.032, z], s: [0.058, 0.034, 0.048] }), ...SW.cream),
    ]),
  ]);
  const legUV = legs.attributes.uv;
  for (let i = 0; i < legUV.count; i++) if (legUV.getY(i) > 0.08) legUV.setXY(i, legUV.getX(i), 0.15 + legUV.getY(i) * 0.8);
  g.add(mesh(legs, mat));
  // head on a neck pivot
  const neck = new THREE.Group();
  neck.position.set(0.35, 0.2, 0);
  const headGeo = mergeG([
    xf(s(), { p: [0.11, -0.05, 0], s: [0.125, 0.105, 0.11] }),
    uvFill(xf(new THREE.SphereGeometry(1, 14, 10), { p: [0.235, -0.088, 0], s: [0.105, 0.062, 0.07] }), ...SW.cream),
    uvFill(xf(new THREE.SphereGeometry(1, 10, 8), { p: [0.335, -0.072, 0], s: [0.024, 0.02, 0.028] }), ...SW.dark),
    // blaze up the forehead
    uvFill(xf(new THREE.SphereGeometry(1, 10, 8), { p: [0.19, -0.01, 0], s: [0.07, 0.03, 0.025] }), ...SW.cream),
    // closed eyes
    ...[-1, 1].map((k) => uvFill(xf(new THREE.TorusGeometry(0.014, 0.003, 4, 10, PI), { p: [0.19, -0.02, k * 0.068], r: [0, k * 1.1, PI] }), ...SW.dark)),
  ]);
  const head = mesh(headGeo, mat);
  neck.add(head);
  const ears = [-1, 1].map((k) => {
    const e = new THREE.Group();
    e.position.set(0.08, 0.01, k * 0.095);
    e.add(mesh(uvFill(xf(new THREE.SphereGeometry(1, 10, 8), { p: [0, -0.075, k * 0.014], s: [0.052, 0.105, 0.022] }), ...SW.ear), mat));
    e.rotation.x = k * 0.25;
    e.userData.base = e.rotation.x;
    neck.add(e);
    return e;
  });
  const eyes = mesh(mergeG([-1, 1].map((k) => uvFill(xf(new THREE.SphereGeometry(0.014, 8, 6), { p: [0.195, -0.015, k * 0.07] }), ...SW.dark))), mat, false, false);
  eyes.visible = false;
  neck.add(eyes);
  g.add(neck);
  // tail: pivot at the rump, lies along the floor curling round
  const tail = new THREE.Group();
  tail.position.set(-0.4, 0.11, 0.02);
  const tc = new THREE.CatmullRomCurve3([V(0, 0, 0), V(-0.12, -0.05, 0.04), V(-0.2, -0.07, 0.14), V(-0.18, -0.075, 0.27), V(-0.1, -0.075, 0.33)]);
  const tg = new THREE.TubeGeometry(tc, 20, 0.03, 7, false);
  const tp = tg.attributes.position;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, c = tc.getPointAt(t), k = 1 - 0.65 * t;
    for (let j = 0; j <= 7; j++) { const id = i * 8 + j; tp.setXYZ(id, c.x + (tp.getX(id) - c.x) * k, c.y + (tp.getY(id) - c.y) * k, c.z + (tp.getZ(id) - c.z) * k); }
  }
  tg.computeVertexNormals();
  const tuv = tg.attributes.uv; for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getY(i), 0.2 + tuv.getX(i) * 0.6);
  tail.add(mesh(tg, mat));
  g.add(tail);
  // floor contact shadow blob
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, map: T.glow }));
  sh.rotation.x = -PI / 2; sh.scale.set(1.4, 0.7, 1); sh.position.set(0.05, 0.004, 0.03); sh.renderOrder = 1;
  g.add(sh);
  return { group: g, torso, neck, head, ears, eyes, tail };
}

function buildMusicBox(M, T) {
  const g = new THREE.Group();
  const W = 0.17, D = 0.115, H = 0.075;
  g.add(box(W, H, D, M.wood, 0, H / 2, 0));
  g.add(box(W + 0.006, 0.008, D + 0.006, M.brass, 0, H - 0.004, 0));
  g.add(box(0.02, 0.02, 0.004, M.brass, 0, H * 0.55, D / 2 + 0.002));
  // key on the side
  const key = new THREE.Group();
  key.add(rod(V(0, 0, 0), V(0.02, 0, 0), 0.003, M.brass, 6));
  key.add(box(0.004, 0.022, 0.03, M.brass, 0.022, 0, 0));
  key.position.set(W / 2, H * 0.5, 0);
  g.add(key);
  // lid hinged at the back edge
  const lid = new THREE.Group();
  lid.position.set(0, H, -D / 2);
  const lm = box(W + 0.004, 0.014, D + 0.004, M.wood, 0, 0.007, D / 2);
  lid.add(lm);
  const paint = mesh(new THREE.PlaneGeometry(W * 0.75, D * 0.75), new THREE.MeshStandardMaterial({ map: T.compass, roughness: 0.6 }), false, false);
  paint.rotation.x = -PI / 2; paint.position.set(0, 0.0145, D / 2);
  lid.add(paint);
  // mirror inside the lid
  const mir = mesh(new THREE.PlaneGeometry(W * 0.8, D * 0.8), new THREE.MeshStandardMaterial({ color: 0x8890a0, metalness: 1, roughness: 0.1, envMap: M.brass.envMap }), false, false);
  mir.rotation.x = PI / 2; mir.position.set(0, -0.001, D / 2);
  lid.add(mir);
  g.add(lid);
  // the tiny lighthouse that rises and turns
  const fig = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.5 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb33a2c, roughness: 0.5 });
  fig.add(mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.01, 14), M.brass));
  add(fig, mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.07, 12), white)).position.y = 0.04;
  for (const y of [0.025, 0.055]) add(fig, mesh(new THREE.CylinderGeometry(0.0175 - y * 0.06, 0.0185 - y * 0.06, 0.012, 12), red)).position.y = y;
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.5) });
  const lamp = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10), lampMat, false, false); lamp.position.y = 0.082; fig.add(lamp);
  add(fig, mesh(new THREE.ConeGeometry(0.015, 0.016, 10), red)).position.y = 0.097;
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 0.7), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.rotation.z = PI / 2; beam.position.set(0.065, 0.082, 0); beam.renderOrder = 6;
  fig.add(beam);
  fig.position.y = H - 0.1; // hidden inside the closed box (kept visible so its shaders are ready)
  g.add(fig);
  return { group: g, lid, fig, lampMat, beam, key, H };
}

function buildOilLamp(M, T) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [0.07, 0], [0.072, 0.01], [0.05, 0.03], [0.065, 0.06], [0.07, 0.1], [0.05, 0.13], [0.025, 0.14], [0.03, 0.16], [0, 0.16]], 22), M.brass));
  const knob = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), M.brass);
  knob.rotation.x = PI / 2; knob.position.set(0, 0.15, 0.04); g.add(knob);
  const chim = mesh(lathe([[0.03, 0.16], [0.045, 0.2], [0.05, 0.25], [0.03, 0.31], [0.024, 0.37]], 18), M.glass, false, false);
  chim.renderOrder = 4; g.add(chim);
  // wire handle
  const hc = new THREE.CatmullRomCurve3([V(-0.07, 0.08, 0), V(-0.09, 0.3, 0), V(0, 0.42, 0), V(0.09, 0.3, 0), V(0.07, 0.08, 0)]);
  g.add(mesh(new THREE.TubeGeometry(hc, 20, 0.003, 4, false), M.iron));
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.flame, color: new THREE.Color(1.8, 1.25, 0.75), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flame.position.set(0, 0.215, 0); flame.scale.set(0.025, 0.06, 1); flame.renderOrder = 5;
  g.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: new THREE.Color(1.0, 0.6, 0.25), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.set(0, 0.22, 0); halo.scale.setScalar(0.22); halo.renderOrder = 5;
  g.add(halo);
  return { group: g, flame, halo, knob };
}

// ================================================================= the toy kit
export function buildToys({ M, T, sound, lowPower, stoveTop, bed, onNap, napping }) {
  const fire = buildFire(M, T, lowPower);
  const kettle = buildKettle(M);
  const gram = buildGramophone(M, T);
  const dog = buildDog(T);
  const mbox = buildMusicBox(M, T);
  const lamp = buildOilLamp(M, T);

  // placement
  const KET_OFF = stoveTop.clone().add(V(-0.25, 0, 0)), KET_ON = stoveTop.clone().add(V(0.22, 0, 0));
  kettle.group.position.copy(KET_OFF); kettle.group.rotation.y = -0.5; kettle.group.scale.setScalar(1.25);
  gram.group.position.set(-3.0, 0.5, -0.72); gram.group.rotation.y = 0.05;
  dog.group.position.set(-0.75, 0.007, -1.5); dog.group.rotation.y = -0.45; dog.group.scale.setScalar(1.1);
  mbox.group.position.set(-0.42, 1.285, FIRE.z + FIRE.depth + 0.02); mbox.group.rotation.y = 0.18;
  lamp.group.position.set(1.3, 0.76, -0.8);

  const objects = { fire: fire.group, kettle: kettle.group, gramophone: gram.group, dog: dog.group, musicbox: mbox.group, oillamp: lamp.group, bed };
  const toys = {
    fire: { label: 'Stoke the fire' },
    kettle: { label: 'Put the kettle on' },
    gramophone: { label: 'Play a record' },
    dog: { label: 'Pat the dog' },
    musicbox: { label: 'Wind the music box' },
    oillamp: { label: 'Turn the lamp down' },
    bed: { label: 'Take a nap' },
  };

  // ---------------------------------------------------------------- state
  const st = {
    fire: { heat: 1, kick: 0, jolt: 0, joltV: 0, n: 0, popT: 1 },
    kettle: { on: false, heat: 0, move: 0, moveDir: 0, whistle: 0, n: 0, rattle: 0 },
    gram: { playing: false, spin: 0, spinV: 0, arm: 0, last: -1, n: 0 },
    dog: { t: 99, wag: 0, lift: 0, n: 0, nextDream: 25 + Math.random() * 30, dreamT: 99, ear: 0 },
    mbox: { t: -1, times: [], tune: 0, n: 0, lastNote: -1 },
    lamp: { on: true, k: 1, n: 0, knob: 0 },
    nap: { n: 0 },
  };
  const gramo = new Gramophone(sound);
  const bedLoop = fireBed();
  const ketLoop = kettleLoop();
  const sparkEmit = (n, speed = 1) => {
    let made = 0;
    for (const s of fire.sparks) {
      if (made >= n) break;
      if (s.life > 0) continue;
      s.life = s.max = 0.6 + Math.random() * 1.4 * speed;
      s.p.set((Math.random() - 0.5) * 0.35, 0.1 + Math.random() * 0.15, (Math.random() - 0.5) * 0.15);
      s.v.set((Math.random() - 0.5) * 0.5 * speed, 0.5 + Math.random() * 1.1 * speed, 0.1 + Math.random() * 0.45 * speed);
      s.s = 0.008 + Math.random() * 0.016;
      made++;
    }
  };

  const FIRE_LINES = ['Give it a poke', 'Another log?', 'Warm your hands', 'Stoke the fire'];
  const DOG_LINES = ['Pat the dog', 'Good boy, Anchor', 'He was dreaming of gulls', 'Scratch behind the ears', 'Let sleeping dogs lie. Or don\'t.'];
  const NAP_LINES = ['Take a nap', 'Five more minutes', 'Just resting my eyes', 'Another nap?'];

  // ---------------------------------------------------------------- poke
  function poke(key) {
    switch (key) {
      case 'fire': {
        const f = st.fire; f.n++;
        const big = f.heat > 1.7 ? 0.6 : 1;
        f.kick = Math.min(2.3, f.heat + 0.75 * big) - f.heat;
        f.joltV += (Math.random() < 0.5 ? -1 : 1) * 3;
        sparkEmit(Math.round(28 * big + Math.random() * 14), 1.2);
        sfxStoke(sound, big);
        toys.fire.label = f.heat + f.kick > 2.1 ? 'That\'s plenty, thanks' : pickOne(FIRE_LINES);
        break;
      }
      case 'kettle': {
        const k = st.kettle; k.n++;
        if (k.moveDir !== 0 && k.move > 0.02 && k.move < 0.98) return; // still being moved
        k.on = !k.on;
        k.moveDir = k.on ? 1 : -1;
        sfxClank(sound, k.on);
        toys.kettle.label = k.on ? 'Heating up' : pickOne(['Put the kettle on', 'Another brew?', 'Kettle\'s off. Tea\'s made.']);
        break;
      }
      case 'gramophone': {
        const gs = st.gram;
        const now = performance.now();
        if (now - gs.last < 350) return; // no stacking from frantic clicking
        gs.last = now; gs.n++;
        gs.playing = !gs.playing;
        if (gs.playing) { gramo.start(); toys.gramophone.label = 'Lift the needle'; }
        else { gramo.stop(); toys.gramophone.label = gs.n > 2 ? pickOne(['Play it again', 'One more spin', 'Play a record']) : 'Play a record'; }
        break;
      }
      case 'dog': {
        const d = st.dog; d.n++; d.t = 0;
        d.wag = 1;
        d.lift = d.n % 3 === 0 ? 1 : Math.random() < 0.3 ? 0.7 : 0;
        d.ear = Math.random() < 0.5 ? 0 : 1;
        sfxThumps(sound, 4 + Math.floor(Math.random() * 3), 0.15);
        sfxSnort(sound, 1 + Math.floor(Math.random() * 2));
        if (d.lift > 0.9 && Math.random() < 0.7) sfxWoof(sound, true, 0.7);
        toys.dog.label = d.lift > 0.9 ? 'Oh, hello' : pickOne(DOG_LINES);
        break;
      }
      case 'musicbox': {
        const m = st.mbox;
        if (m.t >= 0) { toys.musicbox.label = 'Still playing'; return; }
        m.n++; m.t = 0; m.tune = m.n - 1; m.lastNote = -1;
        m.times = musicBoxTimes(14);
        sfxMusicBox(sound, m.tune);
        toys.musicbox.label = 'Ting, ting';
        break;
      }
      case 'oillamp': {
        const l = st.lamp; l.n++;
        l.on = !l.on;
        sfxLamp(sound, l.on);
        toys.oillamp.label = l.on ? 'Turn the lamp down' : 'Light the lamp';
        break;
      }
      case 'bed': {
        if (napping && napping()) return;
        st.nap.n++;
        sfxCreak(sound);
        if (onNap) onNap();
        toys.bed.label = NAP_LINES[st.nap.n % NAP_LINES.length];
        break;
      }
      default:
    }
  }

  // ---------------------------------------------------------------- update
  const spring = (s, kA, kV, target, k, c, dt) => { s[kV] += (-(s[kA] - target) * k - s[kV] * c) * dt; s[kA] += s[kV] * dt; };
  const tmp = V(0, 0, 0);
  const steam = makeParticles(lowPower ? 14 : 26, T.puff, { additive: false, color: new THREE.Color(0.95, 0.9, 0.85) });
  steam.points.renderOrder = 8;
  const steamP = [];
  for (let i = 0; i < steam.n; i++) steamP.push({ life: 0, max: 1, p: V(0, 0, 0), v: V(0, 0, 0) });
  let steamAcc = 0;

  function update(dt, t, scale) {
    // ---- fire
    const f = st.fire;
    if (f.kick > 0) { const k = Math.min(f.kick, dt * 2.5); f.heat += k; f.kick -= k; }
    f.heat += (1 - f.heat) * (1 - Math.exp(-dt * 0.28));
    for (let i = 0, sub = Math.max(1, Math.ceil(dt * 120)); i < sub; i++) spring(f, 'jolt', 'joltV', 0, 60, 5, dt / sub);
    fire.logs.rotation.z = f.jolt * 0.03; fire.logs.position.y = Math.abs(f.jolt) * 0.01;
    const flick = 0.9 + 0.06 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 17.3 + 1) + 0.03 * Math.sin(t * 31.7);
    const heatN = (f.heat - 1) / 1.3;
    fire.flames.forEach((fl, i) => {
      fl.material.uniforms.uTime.value = t;
      fl.material.uniforms.uI.value = Math.min(1.6, 0.85 + heatN * 0.8);
      fl.scale.set(1 + heatN * 0.3, (0.82 + heatN * 0.3) * (0.95 + 0.05 * Math.sin(t * 3 + i)), 1);
    });
    const eg = (0.85 + 0.15 * Math.sin(t * 1.3) * Math.sin(t * 2.9)) * (1 + heatN * 0.5);
    fire.emberMat.color.setRGB(2.2 * eg, 0.6 * eg, 0.12 * eg);
    fire.glowLog.color.setRGB(2.4 * eg, 0.7 * eg, 0.15 * eg);
    fire.halo.material.opacity = 0.14 * flick * (1 + heatN * 0.8);
    fire.halo.scale.set(1.0 + heatN * 0.4, 0.7 + heatN * 0.5, 1);
    // ambient sparks + pops
    if (Math.random() < dt * (1.6 + heatN * 10)) sparkEmit(1 + (Math.random() < 0.2 ? 2 : 0), 0.8);
    f.popT -= dt;
    if (f.popT < 0) { f.popT = 0.4 + Math.random() * (3.5 - heatN * 2); sfxPop(sound, 0.7 + heatN * 0.5); }
    const sp = fire.sp;
    fire.sparks.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y += dt * 0.4; s.v.x += Math.sin(t * 5 + i) * dt * 0.6; s.v.multiplyScalar(1 - dt * 0.6);
        s.p.addScaledVector(s.v, dt);
        // the opening funnels them up the chimney unless they escape forward
        if (s.p.y > 0.75 && s.p.z < 0.2) s.life -= dt * 4;
        const k = s.life / s.max;
        sp.pos[i * 3] = s.p.x; sp.pos[i * 3 + 1] = s.p.y; sp.pos[i * 3 + 2] = s.p.z;
        sp.size[i] = s.s * (0.6 + 0.4 * k); sp.alpha[i] = Math.min(1, k * 2) * (0.6 + 0.4 * Math.sin(t * 30 + i));
      } else sp.alpha[i] = 0;
    });
    sp.geo.attributes.position.needsUpdate = true; sp.geo.attributes.aSize.needsUpdate = true; sp.geo.attributes.aAlpha.needsUpdate = true;
    sp.mat.uniforms.uScale.value = scale;
    bedLoop.tick(sound, 0.14, { heat: Math.min(1.5, f.heat - 0.5) });

    // ---- kettle
    const k = st.kettle;
    if (k.moveDir) {
      k.move = clamp01(k.move + k.moveDir * dt / 0.7);
      if (k.move === 0 || k.move === 1) k.moveDir = 0;
    }
    const mv = ease(k.move);
    kettle.group.position.lerpVectors(KET_OFF, KET_ON, mv);
    kettle.group.position.y += Math.sin(mv * PI) * 0.1;
    kettle.group.rotation.y = -0.5 + mv * 0.3;
    kettle.body.rotation.z = Math.sin(mv * PI) * 0.08;
    const onPlate = k.on && k.move > 0.99;
    k.heat = clamp01(k.heat + (onPlate ? dt / 5.5 : -dt / 4));
    const wTarget = onPlate && k.heat > 0.88 ? clamp01((k.heat - 0.88) / 0.12) : 0;
    k.whistle += (wTarget - k.whistle) * (1 - Math.exp(-dt * (wTarget > k.whistle ? 2 : 3)));
    if (onPlate && k.heat > 0.3 && k.whistle < 0.1) toys.kettle.label = k.heat > 0.7 ? 'Nearly there' : 'Heating up';
    if (k.whistle > 0.3) toys.kettle.label = 'Take it off the heat';
    // jiggle + lid rattle when boiling
    const boil = Math.max(0, k.heat - 0.75) * 4;
    kettle.lid.position.y = 0.165 + (boil > 0 ? Math.abs(Math.sin(t * 37)) * 0.004 * Math.min(1, boil) : 0);
    kettle.lid.rotation.z = boil > 0 ? Math.sin(t * 23) * 0.04 * Math.min(1, boil) : 0;
    kettle.body.position.x = k.whistle > 0.05 ? Math.sin(t * 61) * 0.0015 * k.whistle : 0;
    ketLoop.tick(sound, k.heat > 0.02 || k.whistle > 0.02 ? 1 : 0, { heat: k.heat, whistle: k.whistle });
    // steam from the spout
    kettle.group.updateMatrixWorld();
    const tipW = tmp.copy(kettle.tipLocal).applyMatrix4(kettle.body.matrixWorld);
    const rate = (Math.max(0, k.heat - 0.35) * 14 + k.whistle * 30) * (lowPower ? 0.5 : 1);
    steamAcc += rate * dt;
    for (const s of steamP) {
      if (steamAcc < 1) break;
      if (s.life > 0) continue;
      steamAcc -= 1;
      s.life = s.max = 1.2 + Math.random() * 1.2;
      s.p.copy(tipW);
      const jet = 0.2 + k.whistle * 0.5;
      s.v.set(0.12 + Math.random() * 0.08 + jet * 0.4, 0.2 + Math.random() * 0.15 + jet * 0.3, (Math.random() - 0.5) * 0.08);
    }
    steamAcc = Math.min(steamAcc, 2);
    steamP.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y += dt * 0.25; s.v.x *= 1 - dt * 1.5; s.v.z += Math.sin(t * 2 + i) * dt * 0.05;
        s.p.addScaledVector(s.v, dt);
        const a = 1 - s.life / s.max;
        steam.pos[i * 3] = s.p.x; steam.pos[i * 3 + 1] = s.p.y; steam.pos[i * 3 + 2] = s.p.z;
        steam.size[i] = 0.05 + a * 0.32;
        steam.alpha[i] = Math.sin(Math.min(1, a * 1.3) * PI) * (0.22 + k.whistle * 0.15);
      } else steam.alpha[i] = 0;
    });
    steam.geo.attributes.position.needsUpdate = true; steam.geo.attributes.aSize.needsUpdate = true; steam.geo.attributes.aAlpha.needsUpdate = true;
    steam.mat.uniforms.uScale.value = scale;

    // ---- gramophone
    const gs = st.gram;
    let pulse = gramo.update();
    if (gs.playing && !live(sound)) { const b = (t / 0.62) % 1; pulse = Math.exp(-b * 6); } // keep the horn dancing silently
    gs.spinV += ((gs.playing ? 4.1 : 0) - gs.spinV) * (1 - Math.exp(-dt * (gs.playing ? 2.5 : 1.5)));
    gs.spin += gs.spinV * dt;
    gram.plat.rotation.y = -gs.spin;
    gs.arm += ((gs.playing ? 1 : 0) - gs.arm) * (1 - Math.exp(-dt * 4));
    gram.arm.rotation.y = 0.15 - gs.arm * 0.55 - (gs.playing ? ((t * 0.01) % 0.15) : 0);
    gram.arm.rotation.z = -Math.sin(gs.arm * PI) * 0.12;
    const wob = pulse * 0.06 * gs.arm;
    gram.bell.scale.set(1 + wob, 1 - wob * 0.4, 1 + wob);
    gram.crank.rotation.z = gs.playing ? -gs.spin * 0.1 : gram.crank.rotation.z;

    // ---- dog: breathing always; poke = wag + snort + maybe look up
    const d = st.dog; d.t += dt;
    const br = Math.sin(t * (2 * PI / 3.1));
    dog.torso.scale.set(1, 1 + br * 0.03, 1 + br * 0.02);
    dog.torso.position.y = br * 0.002;
    const wagK = d.t < 2.4 ? Math.exp(-d.t * 0.9) : 0;
    dog.tail.rotation.y = Math.sin(d.t * 15) * 0.5 * wagK;
    dog.tail.rotation.z = wagK * 0.25;
    let lift = 0;
    if (d.lift > 0) lift = d.lift * (d.t < 0.5 ? ease(clamp01(d.t / 0.5)) : d.t < 2.0 ? 1 : 1 - ease(clamp01((d.t - 2.0) / 0.8)));
    // dreaming: paws twitch and a muffled woof now and then
    d.nextDream -= dt;
    if (d.nextDream < 0) {
      d.nextDream = 35 + Math.random() * 45; d.dreamT = 0;
      if (Math.random() < 0.6) sfxWoof(sound, true); else sfxSnort(sound, 1);
    }
    d.dreamT += dt;
    const dream = d.dreamT < 1.2 ? Math.sin(d.dreamT * 30) * (1 - d.dreamT / 1.2) : 0;
    dog.neck.rotation.z = lift * 0.55 + dream * 0.03 + br * 0.01;
    dog.neck.rotation.y = lift * 0.4;
    dog.neck.position.y = 0.2 + lift * 0.03;
    dog.eyes.visible = lift > 0.5 && !(d.t > 1.2 && d.t < 1.32);
    dog.ears.forEach((e, i) => {
      const lt = d.t - (i === d.ear ? 0 : 0.2);
      const tw = lt > 0 && lt < 0.7 ? Math.sin(lt * 30) * Math.exp(-lt * 6) : 0;
      e.rotation.x = e.userData.base + tw * 0.4 * (i ? 1 : -1) + dream * 0.1;
    });

    // ---- music box
    const m = st.mbox;
    if (m.t >= 0) {
      m.t += dt;
      const end = m.times[m.times.length - 1] + 0.9;
      const open = m.t < 0.4 ? ease(m.t / 0.4) : m.t < end ? 1 : 1 - ease(clamp01((m.t - end) / 0.45));
      mbox.lid.rotation.x = -open * 1.85;
      const rise = m.t < 0.25 ? 0 : m.t < 0.7 ? ease((m.t - 0.25) / 0.45) : m.t < end - 0.3 ? 1 : 1 - ease(clamp01((m.t - end + 0.3) / 0.4));
      mbox.fig.position.y = mbox.H - 0.1 + rise * 0.1;
      // turn faster on each note, slower as it winds down
      let ni = -1; for (let i = 0; i < m.times.length; i++) if (m.t >= m.times[i]) ni = i;
      if (ni !== m.lastNote) { m.lastNote = ni; m.pulse = 1; }
      m.pulse = (m.pulse || 0) * Math.exp(-dt * 5);
      const speed = rise * (1 - clamp01((m.t - 0.4) / (end - 0.4)) * 0.7) * 2.4;
      mbox.fig.rotation.y += speed * dt;
      mbox.key.rotation.x -= speed * dt * 0.5;
      mbox.lampMat.color.setRGB(1 + m.pulse * 2.5 * rise, 0.8 + m.pulse * 1.8 * rise, 0.5 + m.pulse * rise);
      mbox.beam.material.opacity = rise * (0.08 + m.pulse * 0.22);
      if (m.t > end + 0.5) { m.t = -1; mbox.lid.rotation.x = 0; toys.musicbox.label = pickOne(['Wind it again', 'Wind the music box', 'One more turn']); }
    }

    // ---- oil lamp
    const l = st.lamp;
    l.k += ((l.on ? 1 : 0) - l.k) * (1 - Math.exp(-dt * (l.on ? 3 : 6)));
    const lf = 0.9 + 0.05 * Math.sin(t * 13.1 + Math.sin(t * 2.3) * 2) + 0.04 * Math.sin(t * 27.3);
    lamp.flame.visible = l.k > 0.02;
    lamp.flame.scale.set(0.022 * (0.4 + 0.6 * l.k), 0.058 * lf * (0.25 + 0.75 * l.k), 1);
    lamp.halo.material.opacity = 0.22 * l.k * lf;
    l.knob += ((l.on ? 0 : -1.4) - l.knob) * (1 - Math.exp(-dt * 10));
    lamp.knob.rotation.y = l.knob;

    return { fireHeat: f.heat, fireFlick: flick, lampK: l.k * lf, kettleHeat: k.heat };
  }

  return {
    objects, toys, poke, update, state: st,
    fire, kettle, gram, dog, mbox, lamp, steam,
    lampPos: () => lamp.group.position.clone().add(V(0, 0.24, 0)),
    dispose() { try { gramo.stop(); bedLoop.kill(); ketLoop.kill(); } catch (e) { /* */ } },
  };
}
