// Lantern gallery: the night scene seen from the lamp.
// World: the lamp sits at (0, LAMP_H, 0), the sea is y = 0, "forward" is -Z.
// A bearing (yaw) b points along (sin b, 0, -cos b).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { glowTexture } from './lantern-ships.js';

export const LAMP_H = 40;
export const LAMP = new THREE.Vector3(0, LAMP_H, 0);
const MOON_DIR = new THREE.Vector3(-0.36, 0.2, -1).normalize();
const DAWN_DIR = new THREE.Vector3(0.85, 0, -0.55).normalize();
export const BEAM_TAN = 0.06;
const MAX_REEFS = 5;
const MAX_LIGHTS = 12;

export function bearingDir(yaw, out = new THREE.Vector3()) { return out.set(Math.sin(yaw), 0, -Math.cos(yaw)); }

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- shared GLSL: sky + fog colour ----------
const SKY_GLSL = /* glsl */`
uniform vec3 uZen, uMid, uFogA, uMoonDir, uDawnDir, uBeamDir, uLampCol;
uniform float uDawn, uFogD, uBeamOn;
vec3 skyCol(vec3 d){
  float h = d.y;
  vec3 c = mix(uFogA * 1.08, uMid, smoothstep(0.0, 0.22, h));
  c = mix(c, uZen, smoothstep(0.18, 0.85, h));
  float m = max(dot(d, uMoonDir), 0.);
  c += vec3(.26, .34, .48) * (pow(m, 18.) * .07 + pow(m, 220.) * .32) * (1. - uDawn * .7);
  vec3 df = normalize(vec3(d.x, 0., d.z) + 1e-4);
  float dd = max(dot(df, uDawnDir), 0.);
  float band = exp(-max(h, 0.) * 7.) * (0.35 + 0.65 * pow(dd, 3.));
  c += vec3(1.0, .46, .26) * band * uDawn * .55 + vec3(.25, .3, .42) * uDawn * .25 * smoothstep(.0, .6, h);
  return c;
}
vec3 fogCol(vec3 d){
  vec3 c = uFogA;
  float m = max(dot(d, uMoonDir), 0.);
  c += vec3(.05, .07, .1) * pow(m, 6.);
  vec3 bd = normalize(vec3(uBeamDir.x, max(uBeamDir.y, -0.04) * .3, uBeamDir.z));
  float b = max(dot(normalize(vec3(d.x, d.y * .3, d.z)), bd), 0.);
  c += uLampCol * (pow(b, 40.) * .012 + pow(b, 10.) * .0015) * uBeamOn * (uFogD / .004);
  vec3 df = normalize(vec3(d.x, 0., d.z) + 1e-4);
  c += vec3(.9, .45, .28) * pow(max(dot(df, uDawnDir), 0.), 2.) * uDawn * .22;
  return c;
}
`;

const NOISE_GLSL = /* glsl */`
float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
`;

// lamp colour at distance z along the beam. Rainbow mode: bands of hue that travel outward.
const RAIN_GLSL = /* glsl */`
uniform float uRainbow, uRainGain;
vec3 lampAt(float z, float t){
  if (uRainbow < .001) return uLampCol;
  float h = z / 95. - t * .12;
  vec3 k = clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.);
  return mix(uLampCol, (k * .82 + .18) * uRainGain, uRainbow);
}
`;

// beam spot on a surface point p: 0..1 (+ wide halo)
const SPOT_GLSL = /* glsl */`
uniform vec3 uLamp; uniform float uBeamTan;
float beamSpot(vec3 p, out vec3 toLamp){
  vec3 L = p - uLamp; float ld = length(L); L /= ld; toLamp = -L;
  float c = dot(L, uBeamDir);
  float th2 = max(2. * (1. - c), 0.);
  float w2 = uBeamTan * uBeamTan;
  return (exp(-th2 / w2 * 1.6) + .07 * exp(-th2 / (w2 * 9.))) * step(0., c);
}
`;

function polarGrid(nr, na, r0, r1) {
  const k = Math.log(r1 / r0) / (nr - 1);
  const pos = [0, 0, 0];
  for (let i = 0; i < nr; i++) {
    const r = r0 * Math.exp(i * k);
    for (let j = 0; j < na; j++) {
      const a = (j / na) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
  }
  const idx = [];
  for (let j = 0; j < na; j++) idx.push(0, 1 + ((j + 1) % na), 1 + j);
  for (let i = 0; i < nr - 1; i++) {
    for (let j = 0; j < na; j++) {
      const a = 1 + i * na + j, b = 1 + i * na + ((j + 1) % na);
      const c = a + na, d = b + na;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return { geo: g, k: Math.exp(k) - 1 };
}

export function buildWorld({ renderer, low, seed = 7 }) {
  const R = rng(seed);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 6000);
  camera.position.set(0, LAMP_H + 1.4, 2.2);

  // shared uniforms
  const U = {
    uTime: { value: 0 },
    uZen: { value: new THREE.Color('#010309') },
    uMid: { value: new THREE.Color('#061220') },
    uFogA: { value: new THREE.Color('#0c1824') },
    uMoonDir: { value: MOON_DIR },
    uDawnDir: { value: DAWN_DIR },
    uBeamDir: { value: new THREE.Vector3(0, -0.2, -1).normalize() },
    uLampCol: { value: new THREE.Color(1.0, 0.76, 0.48) },
    uDawn: { value: 0 },
    uFogD: { value: 0.004 },
    uBeamOn: { value: 1 },
    uLamp: { value: LAMP },
    uBeamTan: { value: BEAM_TAN },
    uRainbow: { value: 0 },
    uRainGain: { value: 1 },
  };
  const dawnCols = {
    zen0: new THREE.Color('#010309'), zen1: new THREE.Color('#1a2742'),
    mid0: new THREE.Color('#061220'), mid1: new THREE.Color('#5d5066'),
    fog0: new THREE.Color('#0c1824'), fog1: new THREE.Color('#4f5662'),
    deep0: new THREE.Color('#010509'), deep1: new THREE.Color('#141c26'),
  };

  scene.fog = new THREE.FogExp2(U.uFogA.value.clone(), 0.004);
  // standard materials: same directional fog colour as the sea and sky
  const FOG_KEYS = ['uZen', 'uMid', 'uFogA', 'uMoonDir', 'uDawnDir', 'uBeamDir', 'uLampCol', 'uDawn', 'uFogD', 'uBeamOn'];
  function fogPatch(m) {
    if (!m || !m.isMeshStandardMaterial || m.userData.lnFog) return m;
    m.userData.lnFog = true;
    m.onBeforeCompile = (sh) => {
      for (const k of FOG_KEYS) sh.uniforms[k] = U[k];
      sh.fragmentShader = SKY_GLSL + sh.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
        vec3 lnDir = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz);
        float lnF = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogCol(lnDir), lnF);
      #endif`);
    };
    m.customProgramCacheKey = () => 'lnfog';
    return m;
  }

  // ---------- sky ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: SKY_GLSL + `varying vec3 vD;
        void main(){ vec3 d = normalize(vD); vec3 c = skyCol(d);
          float fa = clamp(uFogD / .006, 0., 1.);
          c = mix(c, fogCol(d), smoothstep(.06 + fa * .08, -0.01, d.y));
          gl_FragColor = vec4(c, 1.); }`,
    })
  );
  sky.renderOrder = -10;
  scene.add(sky);

  // stars
  const N = low ? 1500 : 2600;
  const pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = R(), v = R() * 0.97 + 0.03;
    const th = u * Math.PI * 2, y = v, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 2500, y * 2500, Math.sin(th) * r * 2500], i * 3);
    sz[i] = Math.pow(R(), 7) * 3.2 + 0.8;
    ph[i] = R() * 6.28;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
  sg.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: U.uTime, uPR: { value: 1 }, uA: { value: 1 } },
    vertexShader: `attribute float aS; attribute float aP; uniform float uT, uPR; varying float vA;
      void main(){ vec3 d = normalize(position); vA = smoothstep(0.05, 0.3, d.y) * (0.7 + 0.3 * sin(uT * 2.1 + aP * 7.));
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; gl_PointSize = aS * uPR; vA *= min(1., aS * .55); }`,
    fragmentShader: `uniform float uA; varying float vA; void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, r);
      gl_FragColor = vec4(vec3(.82, .88, 1.) * 1.3, a * vA * uA); }`,
  });
  const stars = new THREE.Points(sg, starMat);
  stars.renderOrder = -9; stars.frustumCulled = false;
  scene.add(stars);

  // moon
  const moonTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const halo = x.createRadialGradient(128, 128, 18, 128, 128, 128);
    halo.addColorStop(0, 'rgba(200,215,235,0.5)'); halo.addColorStop(0.3, 'rgba(150,170,200,0.12)'); halo.addColorStop(1, 'rgba(120,140,170,0)');
    x.fillStyle = halo; x.fillRect(0, 0, 256, 256);
    x.save(); x.beginPath(); x.arc(128, 128, 24, 0, Math.PI * 2); x.clip();
    const body = x.createRadialGradient(120, 120, 4, 128, 128, 26);
    body.addColorStop(0, '#f4f6fa'); body.addColorStop(1, '#c9d0da');
    x.fillStyle = body; x.fillRect(0, 0, 256, 256);
    const R2 = rng(9);
    for (let i = 0; i < 22; i++) { x.fillStyle = `rgba(110,122,145,${0.08 + R2() * 0.16})`; x.beginPath(); x.arc(106 + R2() * 44, 106 + R2() * 44, 1.5 + R2() * 6, 0, 6.3); x.fill(); }
    x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const moonMat = new THREE.SpriteMaterial({ map: moonTex, color: new THREE.Color(1.6, 1.65, 1.8), fog: false, depthWrite: false, transparent: true });
  const moon = new THREE.Sprite(moonMat);
  moon.position.copy(MOON_DIR).multiplyScalar(2400);
  moon.scale.setScalar(310);
  moon.renderOrder = -8;
  scene.add(moon);

  // ---------- reefs ----------
  const reefs = [];
  const reefU = { value: Array.from({ length: MAX_REEFS }, () => new THREE.Vector4(0, 0, 0, 0)) };
  const rockMat = fogPatch(new THREE.MeshStandardMaterial({ color: 0x3b4044, roughness: 0.7, metalness: 0, flatShading: true }));
  const reefGroup = new THREE.Group();
  scene.add(reefGroup);
  const sprayPts = [];
  function setReefs(list) {
    for (const o of [...reefGroup.children]) { reefGroup.remove(o); o.geometry.dispose(); }
    reefs.length = 0;
    sprayPts.length = 0;
    list.forEach((r, i) => {
      const d = bearingDir(r.yaw);
      const c = new THREE.Vector3(d.x * r.range, 0, d.z * r.range);
      const reef = { ...r, c, rad: r.rad };
      reefs.push(reef);
      reefU.value[i].set(c.x, c.z, r.rad, 1);
      const n = 3 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++) {
        const s = 1.6 + R() * 3.2;
        const geo = new THREE.IcosahedronGeometry(1, 1);
        const p = geo.attributes.position;
        for (let v = 0; v < p.count; v++) {
          const f = 0.75 + R() * 0.5;
          p.setXYZ(v, p.getX(v) * f, p.getY(v) * f, p.getZ(v) * f);
        }
        geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, rockMat);
        const a = R() * 6.28, rr = R() * r.rad * 0.55;
        m.position.set(c.x + Math.cos(a) * rr, -s * 0.35 + R() * 0.6, c.z + Math.sin(a) * rr);
        m.scale.set(s * (1 + R() * 0.6), s * (0.5 + R() * 0.5), s);
        m.rotation.set(R(), R() * 6, R());
        reefGroup.add(m);
        sprayPts.push([m.position.x, m.position.z, s]);
      }
    });
    for (let i = list.length; i < MAX_REEFS; i++) reefU.value[i].set(0, 0, 0, 0);
    buildSpray();
  }

  // surf spray: points that burst up and fall around each rock
  let spray = null;
  const sprayMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { ...U, uPR: { value: 1 } },
    vertexShader: SKY_GLSL + SPOT_GLSL + RAIN_GLSL + `attribute vec4 aD; uniform float uTime, uPR; varying float vA; varying vec3 vC;
      void main(){
        float per = 3.2 + aD.w * 2.5; float t = mod(uTime + aD.z * per, per) / per;
        float life = smoothstep(0., .05, t) * (1. - smoothstep(.25, .6, t));
        vec3 p = position; float ang = aD.x * 6.2831;
        float sp = aD.y;
        p.xz += vec2(cos(ang), sin(ang)) * (t * 9. * sp + 1.);
        p.y += max(0., 12. * sp * t - 30. * t * t) + .3;
        vec3 tl; float s = beamSpot(p, tl);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float dist = -mv.z;
        vA = life * exp(-pow(uFogD * dist, 2.) * .8);
        vC = vec3(.2, .23, .27) * (1. + uDawn * 2.) + lampAt(length(p - uLamp), uTime) * s * 2.5;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPR * (600. / dist) * (1.4 + aD.w * 1.6), 2., 48.);
      }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r); a *= a; gl_FragColor = vec4(vC * a * vA * .3, 1.); }`,
  });
  function buildSpray() {
    if (spray) { scene.remove(spray); spray.geometry.dispose(); }
    const per = low ? 26 : 46;
    const n = sprayPts.length * per;
    const p = new Float32Array(n * 3), d = new Float32Array(n * 4);
    let k = 0;
    for (const [x, z, s] of sprayPts) {
      for (let i = 0; i < per; i++, k++) {
        const a = R() * 6.28, rr = s * (0.5 + R() * 0.7);
        p.set([x + Math.cos(a) * rr, 0, z + Math.sin(a) * rr], k * 3);
        d.set([R(), 0.3 + R() * 0.9, Math.floor(R() * 3) / 3 + R() * 0.08, R()], k * 4);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aD', new THREE.BufferAttribute(d, 4));
    spray = new THREE.Points(g, sprayMat);
    spray.frustumCulled = false;
    spray.renderOrder = 2;
    scene.add(spray);
  }

  // ---------- ocean ----------
  const grid = polarGrid(low ? 120 : 190, low ? 180 : 288, 6, 4200);
  const lightsU = { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4(0, -100, 0, 0)) };
  const lightColU = { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Color(0, 0, 0)) };
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      ...U, uK: { value: grid.k }, uDeep: { value: dawnCols.deep0.clone() },
      uReef: reefU, uL: lightsU, uLC: lightColU, uLow: { value: low ? 1 : 0 },
    },
    vertexShader: `uniform float uTime, uK; varying vec3 vW; varying vec3 vN;
      vec3 gw(vec4 w, float fade, vec3 p, inout vec3 T, inout vec3 B){
        float k = 6.2831853 / w.w; float c = sqrt(9.8 / k); vec2 d = normalize(w.xy);
        float q = w.z * fade;
        float f = k * (dot(d, p.xz) - c * uTime); float a = q / k; float s = sin(f), co = cos(f);
        T += vec3(-d.x * d.x * q * s, d.x * q * co, -d.x * d.y * q * s);
        B += vec3(-d.x * d.y * q * s, d.y * q * co, -d.y * d.y * q * s);
        return vec3(d.x * a * co, a * s, d.y * a * co);
      }
      float fd(float L, float sp){ return clamp((L / sp - 4.) / 4., 0., 1.); }
      void main(){
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz;
        float sp = max(length(p.xz) * uK, 0.3);
        vec3 T = vec3(1., 0., 0.), B = vec3(0., 0., 1.); vec3 q = p;
        q += gw(vec4(0.8, 0.55, .09, 96.), fd(96., sp), p, T, B);
        q += gw(vec4(1., 0.12, .11, 57.), fd(57., sp), p, T, B);
        q += gw(vec4(0.35, 1., .10, 33.), fd(33., sp), p, T, B);
        q += gw(vec4(-0.6, 0.85, .09, 19.5), fd(19.5, sp), p, T, B);
        q += gw(vec4(0.2, -1., .07, 12.3), fd(12.3, sp), p, T, B);
        q += gw(vec4(1., 0.72, .06, 7.7), fd(7.7, sp), p, T, B);
        vN = normalize(cross(B, T)); vW = q;
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
      }`,
    fragmentShader: SKY_GLSL + SPOT_GLSL + NOISE_GLSL + RAIN_GLSL + `
      uniform float uTime, uLow; uniform vec3 uDeep; uniform vec4 uReef[${MAX_REEFS}]; uniform vec4 uL[${MAX_LIGHTS}]; uniform vec3 uLC[${MAX_LIGHTS}];
      varying vec3 vW; varying vec3 vN;
      // one directional ripple: adds slope to g, lost variance to v
      void rip(vec2 p, vec2 d, float L, float A, float fp, inout vec2 g, inout float v){
        float k = 6.2831853 / L; float slope = A * 6.2831853;
        float f = 1. - smoothstep(.22 * L, .65 * L, fp);
        float ph = k * dot(d, p) - sqrt(9.8 * k) * uTime;
        g += d * slope * cos(ph) * f;
        v += (1. - f) * slope * slope * .5;
      }
      void main(){
        vec3 toC = cameraPosition - vW; float dist = length(toC); vec3 V = toC / dist;
        float fp = length(fwidth(vW.xz));
        vec2 g = vec2(0.); float v = 0.;
        vec2 p = vW.xz;
        rip(p, normalize(vec2(.97, .24)), 6.1, .011, fp, g, v);
        rip(p, normalize(vec2(.31, .95)), 4.3, .012, fp, g, v);
        rip(p, normalize(vec2(-.68, .73)), 3.1, .012, fp, g, v);
        rip(p, normalize(vec2(.84, -.54)), 2.2, .012, fp, g, v);
        rip(p, normalize(vec2(.12, -.99)), 1.55, .011, fp, g, v);
        rip(p, normalize(vec2(-.93, -.36)), 1.1, .01, fp, g, v);
        if (uLow < .5) {
          rip(p, normalize(vec2(.6, .8)), .78, .008, fp, g, v);
          rip(p, normalize(vec2(-.2, .98)), 9.3, .011, fp, g, v);
        }
        // break up regularity with a noise layer (faded the same way)
        float nf = 1. - smoothstep(.5, 2.2, fp);
        vec3 np = vec3(p * .35, uTime * .25);
        float n0 = vnoise(np), nx = vnoise(np + vec3(.15, 0., 0.)), nz = vnoise(np + vec3(0., .15, 0.));
        g += vec2(n0 - nx, n0 - nz) * .7 * nf;
        v += (1. - nf) * .03;
        vec3 N = normalize(vec3(vN.x - g.x, vN.y, vN.z - g.y));
        float ndv = max(dot(N, V), 0.);
        float fres = .02 + .98 * pow(1. - ndv, 5.);
        vec3 Rr = reflect(-V, N); Rr.y = abs(Rr.y);
        // roughness grows with filtered-away slope + distance: keeps highlights from glittering
        float rough = clamp(.12 + sqrt(v) * .9 + dist * .00004, .12, .5);
        float shin = 2. / (rough * rough) - 2.;
        vec3 sky = skyCol(Rr);
        vec3 col = mix(uDeep, sky, fres);
        // subsurface hint on crests
        col += vec3(.0, .012, .016) * clamp(vW.y * .5 + .4, 0., 1.) * (1. - fres);
        // moon
        vec3 H = normalize(uMoonDir + V);
        float ms = min(pow(max(dot(N, H), 0.), shin) * (shin + 2.) / 110., 1.2);
        // a low moon's path fades toward the viewer: keeps the near water calm instead of glittery
        ms *= mix(1., .18, smoothstep(.25, .75, V.y));
        col += vec3(.8, .88, 1.) * ms * (.03 + fres) * (1. - uDawn * .6);
        // dawn sheen
        vec3 Hd = normalize(normalize(uDawnDir + vec3(0., .08, 0.)) + V);
        col += vec3(1., .55, .32) * pow(max(dot(N, Hd), 0.), shin * .5) * (shin + 2.) / 40. * uDawn * fres * 2.;
        // the beam
        vec3 tl; float spot = beamSpot(vW, tl);
        float inc = max(dot(N, tl), 0.);
        vec3 Hb = normalize(tl + V);
        float bs = min(pow(max(dot(N, Hb), 0.), shin * .5) * (shin + 2.) / 40., 3.);
        vec3 lc = lampAt(length(vW - uLamp), uTime);
        vec3 beamLit = lc * spot * uBeamOn * (vec3(.05, .085, .09) * inc * 3. + bs * fres * 2.2 + .015);
        // ship lights on the water: long shimmering streaks + a small pool
        for (int i = 0; i < ${MAX_LIGHTS}; i++){
          vec4 L = uL[i]; if (L.w <= 0.) continue;
          vec3 Ld = L.xyz - vW; float dl = length(Ld); Ld /= dl;
          vec3 Hl = normalize(Ld + V);
          float sl = pow(max(dot(N, Hl), 0.), min(shin, 700.) * .35);
          col += uLC[i] * L.w * (sl * (.12 + fres) * .5 + .25 / (1. + dl * dl * .02));
        }
        // surf on the reefs
        float foam = 0.;
        for (int i = 0; i < ${MAX_REEFS}; i++){
          vec4 r = uReef[i]; if (r.w <= 0.) continue;
          float d = length(vW.xz - r.xy) - r.z * .55;
          if (d > 40.) continue;
          float n = vnoise(vec3(vW.xz * .16, uTime * .3));
          float ph = d * .32 - uTime * 1.3 + n * 3.;
          float ring = pow(.5 + .5 * sin(ph), 6.);
          float f = smoothstep(30., 4., d + n * 12.) * ring * .8 + smoothstep(5., -3., d + n * 6.) * .7;
          foam = max(foam, f * r.w);
        }
        float fn2 = vnoise(vec3(vW.xz * .7, uTime * .5)); foam *= smoothstep(.25, .75, fn2 * .7 + vnoise(vec3(vW.xz * 2.1, uTime)) * .3 + foam * .3);
        vec3 foamCol = vec3(.15, .17, .19) * (1. + uDawn * 1.8) + lc * spot * uBeamOn * .9;
        col = mix(col, foamCol, clamp(foam, 0., 1.) * .7);
        col += beamLit * (1. + foam * 3.);
        // fog
        float fd = 1. - exp(-pow(uFogD * dist, 2.));
        col = mix(col, fogCol(-V), fd);
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  oceanMat.extensions = { derivatives: true };
  const ocean = new THREE.Mesh(grid.geo, oceanMat);
  ocean.frustumCulled = false;
  ocean.renderOrder = -5;
  scene.add(ocean);

  // ---------- beam (raymarched soft cone) ----------
  const beamU = {
    ...U,
    uApex: { value: LAMP.clone() }, uDir: { value: new THREE.Vector3(0, -0.2, -1).normalize() },
    uLen: { value: 300 }, uInt: { value: 1 }, uU: { value: new THREE.Vector3(1, 0, 0) }, uV: { value: new THREE.Vector3(0, 1, 0) },
  };
  const STEPS = low ? 16 : 28;
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
    vertexShader: `uniform vec3 uApex, uDir, uU, uV; uniform float uLen, uBeamTan; varying vec3 vW;
      void main(){
        float z = (position.y + .5) * (uLen + 4.) - 2.;
        float r = (max(z, 0.) * uBeamTan + .3) * 2.6 + .4;
        vec3 w = uApex + uDir * z + (uU * position.x + uV * position.z) * r;
        vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: SKY_GLSL + NOISE_GLSL + RAIN_GLSL + `uniform vec3 uApex, uDir; uniform float uLen, uInt, uTime, uBeamTan; varying vec3 vW;
      const float BK = 2.6;
      float coneF(vec3 p, vec3 A, float c2){ vec3 w = p - A; float z = dot(w, uDir); return z > 0. ? z * z - c2 * dot(w, w) : -1.; }
      void main(){
        vec3 ro = cameraPosition; vec3 rd = vW - ro; float tFar = length(rd); rd /= tFar;
        if (rd.y < 0.) tFar = min(tFar, (ro.y - .2) / -rd.y);
        // bounding cone: radius BK * (z * tan + .3) => apex pulled back by .3 / tan
        float tb = BK * uBeamTan;
        vec3 A = uApex - uDir * (.3 / uBeamTan);
        float c2 = 1. / (1. + tb * tb);
        vec3 co = ro - A;
        float dv = dot(rd, uDir), dc = dot(co, uDir);
        float qa = dv * dv - c2, qb = 2. * (dv * dc - dot(rd, co) * c2), qc = dc * dc - dot(co, co) * c2;
        float t0 = 0.;
        float disc = qb * qb - 4. * qa * qc;
        if (disc > 0. && abs(qa) > 1e-6) {
          float sq = sqrt(disc);
          float r1 = (-qb - sq) / (2. * qa), r2 = (-qb + sq) / (2. * qa);
          float lo = min(r1, r2), hi = max(r1, r2);
          if (hi < tFar * .999 && hi > 0. && coneF(ro + rd * (hi + tFar) * .5, A, c2) >= 0.) t0 = hi;
          else if (lo < tFar * .999 && lo > 0. && coneF(ro + rd * (lo + tFar) * .5, A, c2) >= 0.) t0 = lo;
        }
        tFar = min(tFar, 3.4 / max(uFogD, 1e-4));
        float span = max(tFar - t0, 0.);
        float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + fract(uTime * 7.31));
        float acc = 0.; vec3 accC = vec3(0.);
        float NS = float(${STEPS});
        for (int i = 0; i < ${STEPS}; i++){
          // denser samples close to the camera, where the shaft is big on screen
          float u0 = (float(i) + jit) / NS;
          float t = t0 + span * u0 * u0;
          float dt = span * 2. * u0 / NS + 1e-3;
          vec3 p = ro + rd * t; vec3 w = p - uApex; float z = dot(w, uDir);
          if (z <= 0.) continue;
          float r = length(w - uDir * z);
          float Rz = z * uBeamTan + .3;
          float q = r / Rz;
          float core = (exp(-q * q * 2.2) + .05 * exp(-q * q * .35)) * smoothstep(BK, BK * .6, q);
          vec3 np = p * vec3(.045, .08, .045) + vec3(uTime * .55, uTime * .05, uTime * .22);
          float n = vnoise(np) * .62 + vnoise(np * 3.1 - vec3(uTime * .7, 0., uTime * .2)) * .38;
          n = smoothstep(.22, .85, n);
          float dens = core * (.1 + 3.4 * n * n * n);
          float fall = (.25 + .75 * smoothstep(uLen + 2., uLen * .45, z)) * smoothstep(uLen + 2., uLen * .9, z) * smoothstep(1., 16., z);
          float ext = exp(-pow(uFogD * t, 2.) * .38);
          float fade = exp(-z / 140.) * .95 + .05; // back-scatter is weak: the far shaft dims
          float wgt = dens * fall * fade * ext * dt / (Rz * (Rz + 6.) + 2.);
          acc += wgt; accC += wgt * lampAt(z, uTime);
        }
        // phase: fog scatters little light straight back, so looking right down the beam is dimmer
        float vd = dot(rd, uDir);
        float k = 2.4 * (.3 + .7 * uFogD / .004);
        vec3 lcol = accC / max(acc, 1e-7);
        acc *= .2 + .8 * (1. - smoothstep(.96, .9993, vd));
        vec3 col = lcol * (1. - exp(-acc * k)) * uInt * 1.05;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 1, false), beamMat);
  beam.frustumCulled = false;
  beam.renderOrder = 5;
  scene.add(beam);

  // lens glow at the apex
  const lensGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(2.6, 1.8, 1.0), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false }));
  lensGlow.position.copy(LAMP);
  lensGlow.scale.setScalar(3.2);
  lensGlow.renderOrder = 6;
  scene.add(lensGlow);

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0x33465e, 0x05080b, 0.5);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0x8fa8cc, 0.55);
  moonLight.position.copy(MOON_DIR).multiplyScalar(100);
  scene.add(moonLight);
  const spot = new THREE.SpotLight(0xffd29a, 26, 0, BEAM_TAN * 1.9, 0.75, 0);
  spot.position.copy(LAMP);
  scene.add(spot, spot.target);
  const lampPt = new THREE.PointLight(0xffc98a, 40, 16, 1.6);
  lampPt.position.copy(LAMP).add(new THREE.Vector3(0, 0.3, 0));
  scene.add(lampPt);

  // ---------- gallery railing (foreground) ----------
  const rail = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.5, metalness: 0.35 });
  const RR = 8.5, top = LAMP_H + 0.5;
  const mkRing = (y, tube) => { const m = new THREE.Mesh(new THREE.TorusGeometry(RR, tube, 8, 160), iron); m.rotation.x = Math.PI / 2; m.position.y = y; return m; };
  rail.add(mkRing(top, 0.07), mkRing(top - 0.55, 0.035), mkRing(top - 1.1, 0.035));
  const postGeo = new THREE.CylinderGeometry(0.045, 0.05, 1.5, 8);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const m = new THREE.Mesh(postGeo, iron);
    m.position.set(Math.cos(a) * RR, top - 0.75, Math.sin(a) * RR);
    rail.add(m);
  }
  rail.traverse((o) => { if (o.isMesh) o.renderOrder = 8; });
  // force after the beam: mark transparent (opacity 1) so it sorts in the transparent pass
  iron.transparent = true;
  scene.add(rail);

  // ---------- post ----------
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.35, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- per-frame ----------
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const beamState = { dir: new THREE.Vector3(), hit: new THREE.Vector3(), len: 300 };
  function setBeam(yaw, pitch, intensity) {
    const cp = Math.cos(pitch);
    const d = beamState.dir.set(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp).normalize();
    U.uBeamDir.value.copy(d);
    beamU.uDir.value.copy(d);
    let len = 900;
    if (d.y < -1e-3) len = Math.min(900, (LAMP_H - 0.2) / -d.y);
    beamState.len = len;
    beamU.uLen.value = len;
    beamState.hit.copy(LAMP).addScaledVector(d, len);
    // basis
    const up = Math.abs(d.y) > 0.95 ? tmp.set(1, 0, 0) : tmp.set(0, 1, 0);
    beamU.uU.value.crossVectors(d, up).normalize();
    beamU.uV.value.crossVectors(beamU.uU.value, d).normalize();
    beamU.uInt.value = intensity;
    U.uBeamOn.value = intensity;
    spot.intensity = 9 * intensity;
    spot.target.position.copy(beamState.hit);
    lensGlow.material.opacity = intensity;
  }

  // beam colour / width: col is a linear THREE.Color (the lamp), rainbow 0..1, gain = rainbow brightness
  const lookCol = new THREE.Color();
  function setLook({ col, rainbow = 0, gain = 1, tan = BEAM_TAN, lens }) {
    U.uLampCol.value.copy(col);
    U.uRainbow.value = rainbow;
    U.uRainGain.value = gain;
    U.uBeamTan.value = tan;
    spot.angle = Math.min(0.5, tan * 1.9);
    lookCol.copy(lens || col);
    lensGlow.material.color.copy(lookCol).multiplyScalar(2.6);
    spot.color.copy(lookCol);
    lampPt.color.copy(lookCol);
  }

  function setLights(list) {
    // list: [{pos: Vector3, col: Color, w: number}]
    for (let i = 0; i < MAX_LIGHTS; i++) {
      const l = list[i];
      if (l) { lightsU.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.w); lightColU.value[i].copy(l.col); }
      else lightsU.value[i].w = 0;
    }
  }

  function setAtmos({ fogD, dawn }) {
    U.uFogD.value = fogD;
    U.uDawn.value = dawn;
    U.uZen.value.copy(dawnCols.zen0).lerp(dawnCols.zen1, dawn);
    U.uMid.value.copy(dawnCols.mid0).lerp(dawnCols.mid1, dawn);
    U.uFogA.value.copy(dawnCols.fog0).lerp(dawnCols.fog1, dawn);
    oceanMat.uniforms.uDeep.value.copy(dawnCols.deep0).lerp(dawnCols.deep1, dawn);
    scene.fog.color.copy(U.uFogA.value).multiplyScalar(1.05);
    scene.fog.density = fogD;
    starMat.uniforms.uA.value = (1 - dawn) * (1 - Math.min(1, fogD / 0.009) * 0.5);
    moonMat.opacity = 1 - dawn * 0.75;
    hemi.intensity = 0.5 + dawn * 2.2;
    moonLight.intensity = 0.55 + dawn * 0.6;
    bloom.strength = 0.75 - dawn * 0.25;
  }

  let W = 1, H = 1, PR = 1;
  function resize(w, h, pr) {
    W = w; H = h; PR = pr;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    // UnrealBloomPass already starts its mip chain at half res; going lower makes the deepest mips blocky
    const bs = low ? 0.75 : 1;
    bloom.resolution.set(w * pr * bs, h * pr * bs);
    bloom.setSize(w * pr * bs, h * pr * bs);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    starMat.uniforms.uPR.value = pr;
    sprayMat.uniforms.uPR.value = pr;
  }

  function render(t) {
    U.uTime.value = t;
    composer.render();
  }

  function dispose() {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } }
    });
    rockMat.dispose(); sprayMat.dispose(); moonTex.dispose();
    composer.dispose && composer.dispose();
    rt.dispose();
    bloom.dispose();
  }

  return {
    scene, camera, U, beamU, reefs, fogPatch, setReefs, setBeam, setLook, beamState, setLights, setAtmos, resize, render, dispose,
    get size() { return { W, H, PR }; },
  };
}
