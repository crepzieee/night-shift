// Lantern gallery beam effects: glitter drifting inside the beam, and the odd shooting star overhead.
// Both are single Points draws. Cheap, additive, and they fade in and out instead of popping.
import * as THREE from 'three';

const STAR_VS = /* glsl */`
uniform vec3 uApex, uDir, uU, uV, uLampCol;
uniform float uLen, uBeamTan, uTime, uPR, uA, uFogD, uRainbow, uRainGain, uInt;
attribute vec4 aR; attribute float aS;
varying vec3 vC; varying float vA;
vec3 lampAt(float z, float t){
  if (uRainbow < .001) return uLampCol;
  float h = z / 95. - t * .12;
  vec3 k = clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.);
  return mix(uLampCol, (k * .82 + .18) * uRainGain, uRainbow);
}
void main(){
  float L = max(uLen - 6., 1.);
  // drift slowly outward along the shaft; denser near the lamp where it is big on screen
  float u = fract(aR.x + uTime * (.006 + aR.w * .01));
  float z = 6. + L * u * u;
  float Rz = z * uBeamTan + .3;
  float ang = aR.z * 6.2831853 + uTime * (aR.w - .5) * .3;
  float rr = aR.y * Rz * 1.05;
  vec3 p = uApex + uDir * z + (uU * cos(ang) + uV * sin(ang)) * rr;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float dist = max(-mv.z, .5);
  float tw = .5 + .5 * sin(uTime * (1.7 + aR.w * 4.3) + aR.w * 41.);
  tw = tw * tw * tw;
  float fade = smoothstep(6., 18., z) * (1. - smoothstep(uLen * .8, uLen, z)) * smoothstep(0., .08, u) * (1. - smoothstep(.9, 1., u));
  float ext = exp(-pow(uFogD * dist, 2.) * .45);
  vA = (.18 + .82 * tw) * fade * ext * uA * uInt * (1. - aR.y * .45);
  vC = lampAt(z, uTime) * .55 + vec3(.45);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPR * aS * 210. / dist, 1.2 * uPR, 15. * uPR) * (.55 + .7 * tw);
}`;
const STAR_FS = /* glsl */`
varying vec3 vC; varying float vA;
void main(){
  vec2 q = gl_PointCoord - .5; float r = length(q);
  float core = exp(-r * r * 60.);
  float spike = exp(-abs(q.x) * 40.) * exp(-abs(q.y) * 7.) + exp(-abs(q.y) * 40.) * exp(-abs(q.x) * 7.);
  float a = (core * 1.6 + spike * .55) * smoothstep(.5, .3, r);
  gl_FragColor = vec4(vC * a * vA * 2.6, 1.);
}`;

const SHOOT_VS = /* glsl */`
attribute float aA; attribute float aS; uniform float uPR; varying float vA;
void main(){ vA = aA; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; gl_PointSize = aS * uPR; }`;
const SHOOT_FS = /* glsl */`
uniform vec3 uCol; varying float vA;
void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, r); gl_FragColor = vec4(uCol * a * a * vA, 1.); }`;

export function createBeamFx(world, { low = false } = {}) {
  const { scene, U, beamU } = world;
  const R = Math.random;

  // ---------- glitter in the beam ----------
  const N = low ? 90 : 230;
  const aR = new Float32Array(N * 4), aS = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    aR.set([R(), Math.pow(R(), 0.8), R(), R()], i * 4);
    aS[i] = 0.7 + Math.pow(R(), 3) * 1.8;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  const starU = {
    uApex: beamU.uApex, uDir: beamU.uDir, uU: beamU.uU, uV: beamU.uV, uLen: beamU.uLen, uInt: beamU.uInt,
    uBeamTan: U.uBeamTan, uTime: U.uTime, uLampCol: U.uLampCol, uFogD: U.uFogD, uRainbow: U.uRainbow, uRainGain: U.uRainGain,
    uPR: { value: 1 }, uA: { value: 0 },
  };
  const starMat = new THREE.ShaderMaterial({
    uniforms: starU, vertexShader: STAR_VS, fragmentShader: STAR_FS,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
  });
  const glitter = new THREE.Points(g, starMat);
  glitter.frustumCulled = false;
  glitter.renderOrder = 6;
  glitter.visible = false;
  scene.add(glitter);

  // ---------- shooting stars ----------
  const K = 2, P = low ? 26 : 44, GAP = low ? 0.009 : 0.0055;
  const sPos = new Float32Array(K * P * 3), sA = new Float32Array(K * P), sS = new Float32Array(K * P);
  for (let k = 0; k < K; k++) for (let i = 0; i < P; i++) sS[k * P + i] = 3.6 * Math.pow(1 - i / P, 0.9) + 1.4;
  const sg = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(sPos, 3); posAttr.setUsage(THREE.DynamicDrawUsage);
  const aAttr = new THREE.BufferAttribute(sA, 1); aAttr.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('position', posAttr);
  sg.setAttribute('aA', aAttr);
  sg.setAttribute('aS', new THREE.BufferAttribute(sS, 1));
  const shootMat = new THREE.ShaderMaterial({
    uniforms: { uPR: { value: 1 }, uCol: { value: new THREE.Color(1.6, 1.7, 1.9) } },
    vertexShader: SHOOT_VS, fragmentShader: SHOOT_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const shooting = new THREE.Points(sg, shootMat);
  shooting.frustumCulled = false;
  shooting.renderOrder = -8;
  shooting.visible = false;
  scene.add(shooting);
  const meteors = Array.from({ length: K }, () => ({ live: false, t: 0, life: 1, o: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), sp: 0.3 }));
  let nextShoot = 2.5;
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function launch(camYaw = 0) {
    const m = meteors.find((q) => !q.live);
    if (!m) return false;
    const yaw = camYaw + (R() - 0.5) * 1.0, el = 0.12 + R() * 0.16;
    m.o.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), -Math.cos(yaw) * Math.cos(el));
    // tangent basis at o: a = "right" along the horizon, b = "up" on the sphere
    m.a.crossVectors(m.o, up).normalize();
    m.b.crossVectors(m.a, m.o).normalize();
    const side = R() < 0.5 ? -1 : 1, dip = -(0.35 + R() * 0.55);
    const dx = side, dy = dip, n = Math.hypot(dx, dy);
    m.dx = dx / n; m.dy = dy / n;
    m.sp = 0.28 + R() * 0.16;
    m.life = 0.8 + R() * 0.6;
    m.t = 0; m.live = true;
    return true;
  }

  let on = { stars: false, shoot: false }, starA = 0, shootA = 0;
  function set(opts) { on = { stars: !!opts.stars, shoot: !!opts.shoot }; }

  function update(dt, { camYaw = 0, dawn = 0, fogD = 0.004 } = {}) {
    starA += ((on.stars ? 1 : 0) - starA) * (1 - Math.exp(-dt * 4));
    starU.uA.value = starA;
    glitter.visible = starA > 0.01;

    shootA += ((on.shoot ? 1 : 0) - shootA) * (1 - Math.exp(-dt * 4));
    const skyA = shootA * (1 - dawn) * (1 - Math.min(1, fogD / 0.009) * 0.55);
    if (on.shoot && dt > 0) {
      nextShoot -= dt;
      if (nextShoot <= 0) { launch(camYaw); nextShoot = 5 + R() * 7; }
    }
    let any = false;
    for (let k = 0; k < K; k++) {
      const m = meteors[k];
      if (m.live) { m.t += dt; if (m.t > m.life + 0.4) m.live = false; }
      for (let i = 0; i < P; i++) {
        const j = k * P + i;
        if (!m.live) { sA[j] = 0; continue; }
        any = true;
        const tt = Math.max(0, m.t - i * GAP);
        const s = tt * m.sp;
        v.copy(m.o).addScaledVector(m.a, m.dx * s).addScaledVector(m.b, m.dy * s).normalize().multiplyScalar(2400);
        sPos[j * 3] = v.x; sPos[j * 3 + 1] = v.y; sPos[j * 3 + 2] = v.z;
        const life = Math.min(1, m.t / 0.12) * (1 - Math.max(0, Math.min(1, (m.t - m.life) / 0.4)));
        sA[j] = life * (i === 0 ? 1.6 : 1) * Math.pow(1 - i / P, 1.4) * 0.75 * skyA * (m.t - i * GAP > 0 ? 1 : 0);
      }
    }
    shooting.visible = any;
    if (any) { posAttr.needsUpdate = true; aAttr.needsUpdate = true; }
  }

  function setTint(col) {
    // a hint of the lamp colour in the meteors, mostly starlight white
    shootMat.uniforms.uCol.value.setRGB(1.25 + col.r * 0.45, 1.3 + col.g * 0.45, 1.45 + col.b * 0.45);
  }
  function resize(pr) { starU.uPR.value = pr; shootMat.uniforms.uPR.value = pr; }
  function dispose() {
    scene.remove(glitter); scene.remove(shooting);
    g.dispose(); sg.dispose(); starMat.dispose(); shootMat.dispose();
  }
  return { set, update, setTint, resize, dispose, launch, get count() { return N; } };
}
