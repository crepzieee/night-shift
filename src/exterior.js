import * as THREE from 'three';
import { fbm3, rng, seg, easeInOut, smooth, lerp, clamp } from './util.js';
import { makeOcean } from './ocean.js';
import { glowTex, flareTex, fogTex, stripeTex, plasterTex, heroTextTex, canvasTex } from './textures.js';

const PLAT = 5.5;
const ISL = new THREE.Vector3(0, 0, -120);
export const LAMP = new THREE.Vector3(0, 41.1, -120);
const WIN = new THREE.Vector3(-7.5, PLAT + 2.6, -110);
const FOG_COL = new THREE.Color('#0b1620');
const MOON_DIR = new THREE.Vector3(-0.55, 0.3, -1).normalize();

const lin = (hex) => new THREE.Color(hex);

function envFromScene(renderer, warm = 1) {
  const s = new THREE.Scene();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h=vP.y; vec3 c=mix(vec3(.012,.02,.03), vec3(.05,.07,.1), smoothstep(-.2,.6,h)); gl_FragColor=vec4(c,1.); }',
    })
  );
  s.add(sphere);
  const panel = (w, h, col, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(30, 6, new THREE.Color(2.2, 2.6, 3.4), new THREE.Vector3(-20, 25, -25)); // cold moon strip
  panel(12, 20, new THREE.Color(1.6 * warm, 0.95 * warm, 0.45 * warm), new THREE.Vector3(32, 2, 12)); // warm side
  panel(40, 3, new THREE.Color(0.6, 0.8, 1.1), new THREE.Vector3(0, -6, -40)); // horizon line
  panel(8, 8, new THREE.Color(1.5, 1.6, 1.9), new THREE.Vector3(-10, 30, 25));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02, 0.1, 200);
  pm.dispose();
  return rt.texture;
}

// ---------- sky ----------
function makeSky(lowPower) {
  const g = new THREE.Group();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uMoon: { value: MOON_DIR }, uFog: { value: FOG_COL }, uZen: { value: lin('#010307') }, uMid: { value: lin('#06111b') } },
      vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform vec3 uMoon,uFog,uZen,uMid; varying vec3 vD;
        void main(){ vec3 d=normalize(vD); float h=d.y;
          vec3 c=mix(uFog*1.05, uMid, smoothstep(0.0,0.18,h)); c=mix(c,uZen,smoothstep(0.15,0.75,h));
          float m=max(dot(d,uMoon),0.);
          c+=vec3(.35,.45,.6)*(pow(m,40.)*.12+pow(m,300.)*.35);
          c=mix(c,uFog,smoothstep(0.02,-0.05,h));
          gl_FragColor=vec4(c,1.); }`,
    })
  );
  sky.renderOrder = -10;
  g.add(sky);

  // stars
  const N = lowPower ? 1600 : 2600;
  const R = rng(42);
  const pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = R(), v = R() * 0.98 + 0.02;
    const th = u * Math.PI * 2, y = v, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 800, y * 800, Math.sin(th) * r * 800], i * 3);
    sz[i] = Math.pow(R(), 6) * 3.4 + 0.7;
    ph[i] = R() * 6.28;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
  sg.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: { value: 0 }, uPR: { value: 1 }, uA: { value: 1 } },
    vertexShader: `attribute float aS; attribute float aP; uniform float uT,uPR; varying float vA;
      void main(){ vec3 d=normalize(position); vA=smoothstep(0.03,0.2,d.y)*(0.65+0.35*sin(uT*2.3+aP*7.));
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; gl_PointSize=aS*uPR; vA*=min(1.,aS*.6); }`,
    fragmentShader: `uniform float uA; varying float vA; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q); float a=smoothstep(.5,0.,r); gl_FragColor=vec4(vec3(.85,.9,1.)*1.4, a*vA*uA); }`,
  });
  const stars = new THREE.Points(sg, starMat);
  stars.renderOrder = -9;
  g.add(stars);

  // moon
  const moonTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const halo = x.createRadialGradient(128, 128, 20, 128, 128, 128);
    halo.addColorStop(0, 'rgba(200,215,235,0.55)'); halo.addColorStop(0.35, 'rgba(150,170,200,0.12)'); halo.addColorStop(1, 'rgba(120,140,170,0)');
    x.fillStyle = halo; x.fillRect(0, 0, 256, 256);
    x.save(); x.beginPath(); x.arc(128, 128, 30, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#e9eef5'; x.fillRect(0, 0, 256, 256);
    const R2 = rng(9);
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(120,130,150,${0.08 + R2() * 0.18})`; x.beginPath(); x.arc(98 + R2() * 60, 98 + R2() * 60, 2 + R2() * 9, 0, 6.3); x.fill(); }
    x.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, color: new THREE.Color(1.5, 1.55, 1.7), fog: false, depthWrite: false, transparent: true }));
  moon.position.copy(MOON_DIR).multiplyScalar(700);
  moon.scale.setScalar(95);
  moon.renderOrder = -8;
  g.add(moon);
  return { group: g, starMat };
}

// ---------- island ----------
function makeIsland() {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 24);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const cWet = lin('#101416'), cRock = lin('#2c312f'), cTop = lin('#232d22'), cLight = lin('#3d423e');
  const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm3(v.x * 2.3 + 4, v.y * 2.3, v.z * 2.3, 5);
    const r = 25 * (1 + (n - 0.5) * 0.45);
    v.multiplyScalar(r);
    v.y *= 0.34;
    if (v.y > PLAT - 0.6) v.y = PLAT - 0.6 + (v.y - (PLAT - 0.6)) * 0.12;
    v.y -= 1.6;
    p.setXYZ(i, v.x, v.y, v.z);
    const h = v.y;
    if (h < 0.6) tmp.copy(cWet);
    else if (h < PLAT - 1.5) tmp.copy(cRock).lerp(cLight, fbm3(v.x * 0.3, v.y * 0.3, v.z * 0.3, 2));
    else tmp.copy(cTop);
    col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true });
  const isl = new THREE.Mesh(geo, mat);
  g.add(isl);
  const R = rng(5);
  for (let i = 0; i < 14; i++) {
    const bg = new THREE.IcosahedronGeometry(1, 2);
    const bp = bg.attributes.position;
    for (let j = 0; j < bp.count; j++) {
      v.fromBufferAttribute(bp, j);
      v.multiplyScalar(1 + (fbm3(v.x * 2 + i, v.y * 2, v.z * 2, 3) - 0.5) * 0.7);
      bp.setXYZ(j, v.x, v.y, v.z);
    }
    bg.computeVertexNormals();
    const b = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: '#1a1f1f', roughness: 0.9, flatShading: true }));
    const a = R() * Math.PI * 2, rr = 20 + R() * 8;
    b.position.set(Math.cos(a) * rr, -0.4 + R() * 0.6, Math.sin(a) * rr);
    b.scale.set(1.5 + R() * 3, 1 + R() * 2.2, 1.5 + R() * 3);
    b.rotation.set(R() * 3, R() * 3, R() * 3);
    g.add(b);
  }
  g.position.copy(ISL);
  return g;
}

// ---------- lighthouse ----------
function makeLighthouse() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#77746c', roughness: 0.9 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 5.2, 1.8, 48), stone);
  plinth.position.y = PLAT + 0.6;
  g.add(plinth);
  const pts = [];
  for (let i = 0; i <= 40; i++) { const y = (i / 40) * 31; pts.push(new THREE.Vector2(4.15 - (y / 31) * 1.15 + Math.sin((y / 31) * Math.PI) * 0.12, y)); }
  const tower = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.75 }));
  tower.position.y = PLAT + 1.5;
  g.add(tower);
  const top = PLAT + 1.5 + 31; // 38
  // windows on tower
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.55, 0.25) });
  [[10, 0.4], [18, 2.2], [25, 4.2]].forEach(([y, a]) => {
    const r = 4.15 - (y / 31) * 1.15 + Math.sin((y / 31) * Math.PI) * 0.12;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.9), winMat);
    w.position.set(Math.sin(a) * (r + 0.02), PLAT + 1.5 + y, Math.cos(a) * (r + 0.02));
    w.rotation.y = a;
    g.add(w);
  });
  const dark = new THREE.MeshStandardMaterial({ color: '#141619', roughness: 0.5, metalness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: '#5c1c16', roughness: 0.6, metalness: 0.3 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.3, 0.5, 48), dark);
  deck.position.y = top + 0.25;
  g.add(deck);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.8, 0.9), dark);
    c.position.set(Math.sin(a) * 3.35, top - 0.3, Math.cos(a) * 3.35);
    c.rotation.y = a;
    g.add(c);
  }
  const rail = new THREE.Group();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), dark);
    post.position.set(Math.sin(a) * 3.95, top + 1.05, Math.cos(a) * 3.95);
    rail.add(post);
  }
  [top + 1.6, top + 1.05].forEach((y) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.045, 6, 96), dark);
    t.rotation.x = Math.PI / 2; t.position.y = y; rail.add(t);
  });
  g.add(rail);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 1.0, 40), red);
  wall.position.y = top + 1.0;
  g.add(wall);
  const glassMat = new THREE.MeshStandardMaterial({ color: '#16242b', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.32, depthWrite: false, emissive: new THREE.Color('#ffcf8a'), emissiveIntensity: 0, side: THREE.DoubleSide });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.42, 3.0, 40, 1, true), glassMat);
  glass.position.y = top + 3.0;
  g.add(glass);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.0, 0.08), dark);
    m.position.set(Math.sin(a) * 2.45, top + 3.0, Math.cos(a) * 2.45);
    g.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.06, 6, 64), dark);
  ring.rotation.x = Math.PI / 2; ring.position.y = top + 3.0; g.add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.75, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), red);
  dome.scale.y = 0.75; dome.position.y = top + 4.5;
  g.add(dome);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), dark);
  ball.position.y = top + 6.8; g.add(ball);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.8, 6), dark);
  rod.position.y = top + 7.9; g.add(rod);
  g.position.set(ISL.x, 0, ISL.z);
  return { group: g, glassMat };
}

// ---------- cottage ----------
function makeCottage(glow) {
  const g = new THREE.Group();
  const wallTex = plasterTex([196, 196, 190]);
  wallTex.repeat.set(2, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 5.6, 6), wallMat);
  body.position.set(0, 1.6, 0);
  g.add(body);
  const shape = new THREE.Shape();
  shape.moveTo(-4.5, 0); shape.lineTo(4.5, 0); shape.lineTo(0, 2.6); shape.lineTo(-4.5, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 6.8, bevelEnabled: false });
  roofGeo.translate(0, 0, -3.4);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#2a3035'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { const o = r % 2 ? 21 : 0; x.fillStyle = `hsl(205,8%,${12 + Math.random() * 9}%)`; x.fillRect(c * 43 + o - 20, r * 32 + 2, 41, 29); } }, { repeat: [0.6, 0.6] }), roughness: 0.75, side: THREE.DoubleSide }));
  roof.position.y = 4.4;
  g.add(roof);
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.6, 0.8), new THREE.MeshStandardMaterial({ color: '#4a4844', roughness: 0.9 }));
  chim.position.set(-2.6, 5.6, -1);
  g.add(chim);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#2a2520', roughness: 0.8 });
  const addWindow = (x, y, w, h, c) => {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c }));
    gl.position.set(x, y, 3.02); g.add(gl);
    const bars = [[0, h / 2, w + 0.16, 0.1], [0, -h / 2, w + 0.2, 0.14], [0, 0, w, 0.05]];
    bars.forEach(([bx, by, bw, bh]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.1), frameMat); b.position.set(x + bx, y + by, 3.05); g.add(b); });
    [[-w / 2, 0.08], [w / 2, 0.08], [0, 0.05]].forEach(([bx, bw]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, h, 0.1), frameMat); b.position.set(x + bx, y, 3.05); g.add(b); });
    return gl;
  };
  addWindow(0, 2.6, 1.5, 1.3, new THREE.Color(3.2, 1.75, 0.75));
  addWindow(2.7, 2.6, 0.9, 1.1, new THREE.Color(1.4, 0.75, 0.32));
  const found = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.1, 6.4), new THREE.MeshStandardMaterial({ color: '#3b3d3c', roughness: 0.95 }));
  found.position.y = -0.7; g.add(found);
  const trim = new THREE.MeshStandardMaterial({ color: '#15191c', roughness: 0.7 });
  const sill = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.35), trim);
  sill.position.set(0, 1.85, 3.15); g.add(sill);
  const dframe = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.4, 0.08), trim);
  dframe.position.set(-2.6, 1.2, 3.01); g.add(dframe);
  const lantern = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(3, 1.8, 0.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  lantern.position.set(-1.65, 2.5, 3.25); lantern.scale.setScalar(1.1); g.add(lantern);
  const lbox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.6) }));
  lbox.position.copy(lantern.position); g.add(lbox);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.12), new THREE.MeshStandardMaterial({ color: '#2b1d14', roughness: 0.8 }));
  door.position.set(-2.6, 1.1, 3.03);
  g.add(door);
  const lamp = new THREE.PointLight('#ffae66', 9, 12, 2);
  lamp.position.set(0, 2.4, 6.5);
  g.add(lamp);
  // chimney smoke
  const smokeMat = new THREE.SpriteMaterial({ map: glow, color: '#8796a3', transparent: true, depthWrite: false, opacity: 0.25 });
  const puffs = [];
  for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(smokeMat.clone()); g.add(s); puffs.push({ s, o: i / 9 }); }
  g.position.set(WIN.x, PLAT, WIN.z - 3.02);
  return {
    group: g,
    update(t) {
      for (const p of puffs) {
        const k = (t * 0.06 + p.o) % 1;
        p.s.position.set(-2.6 + k * 4 + Math.sin(k * 5 + p.o * 9) * 0.5, 7 + k * 9, -1 - k * 2);
        p.s.scale.setScalar(1 + k * 6);
        p.s.material.opacity = 0.28 * Math.sin(k * Math.PI) * (1 - k * 0.4);
      }
    },
  };
}

// ---------- beam ----------
function makeBeam(lowPower) {
  const len = 300;
  const geo = new THREE.CylinderGeometry(0.9, 20, len, 48, 1, true);
  geo.translate(0, -len / 2, 0);
  geo.rotateZ(Math.PI / 2);
  // after rotateZ(+90): y -> -x?  apex (y=0) at origin, base (y=-len) -> x=+len
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uLen: { value: len }, uOn: { value: 0 }, uT: { value: 0 }, uCol: { value: new THREE.Color(1.0, 0.86, 0.62) } },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vV; void main(){ vL=position; vec4 mv=modelViewMatrix*vec4(position,1.); vV=mv.xyz; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*mv; }',
    fragmentShader: `uniform float uLen,uOn,uT; uniform vec3 uCol; varying vec3 vL; varying vec3 vN; varying vec3 vV;
      float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float along=clamp(abs(vL.x)/uLen,0.,1.);
        float edge=pow(abs(dot(normalize(vN),normalize(-vV))),2.2);
        float fall=pow(1.-along,1.8)*smoothstep(0.,.015,along);
        float n=n3(vL*.05+vec3(-uT*.6,uT*.1,0.))*.6+n3(vL*.13+vec3(uT*.3,0.,uT*.2))*.4;
        float a=edge*fall*(.45+.75*n)*uOn*.32;
        gl_FragColor=vec4(uCol,a);
      }`,
  });
  const g = new THREE.Group();
  const a = new THREE.Mesh(geo, mat);
  const b = new THREE.Mesh(geo, mat);
  b.rotation.y = Math.PI;
  a.frustumCulled = b.frustumCulled = false;
  g.add(a, b);
  g.position.copy(LAMP);
  return { group: g, mat };
}

// ---------- hero lens ----------
function makeLens(env, lowPower) {
  const g = new THREE.Group();
  const b = [[0.001, -1.02], [0.3, -1.02]];
  for (let i = 0; i < 4; i++) { const y0 = -1.0 + i * 0.11, r = 0.32 + i * 0.07; b.push([r, y0], [r + 0.1, y0 + 0.075], [r + 0.03, y0 + 0.11]); }
  for (let i = 0; i < 5; i++) { const y = -0.56 + i * 0.112, r = 0.6 + 0.08 * Math.cos((y / 0.56) * Math.PI / 2); b.push([r - 0.025, y], [r + 0.045, y + 0.09]); }
  b.push([0.68, 0]);
  const top = b.slice(0, -1).reverse().map(([r, y]) => [r, -y]);
  const pts = b.concat(top).map(([r, y]) => new THREE.Vector2(r, y));
  const glassGeo = new THREE.LatheGeometry(pts, 56);
  const glassMat = lowPower
    ? new THREE.MeshPhysicalMaterial({ color: '#cfe6ee', metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.38, envMap: env, envMapIntensity: 2.2, flatShading: true, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.03, transmission: 1, thickness: 0.7, ior: 1.52, envMap: env, envMapIntensity: 1.6, flatShading: true, specularIntensity: 1, attenuationColor: new THREE.Color('#ffe2b8'), attenuationDistance: 1.6, side: THREE.DoubleSide, iridescence: 0.25 });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  g.add(glass);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.6, 2.4) }));
  g.add(core);
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.5, 12), new THREE.MeshStandardMaterial({ color: '#6b5532', metalness: 1, roughness: 0.4, envMap: env }));
  mantle.position.y = -0.4; g.add(mantle);
  const brass = new THREE.MeshStandardMaterial({ color: '#c99a55', metalness: 1, roughness: 0.34, envMap: env, envMapIntensity: 1.0 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.32, 0.06), brass);
    bar.position.set(Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75); bar.rotation.y = a; g.add(bar);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.55, 0.04), brass);
    strut.position.set(Math.sin(a) * 0.56, 0.86, Math.cos(a) * 0.56); strut.rotation.y = a; strut.rotation.x = -0.52; g.add(strut);
    const s2 = strut.clone(); s2.position.y = -0.86; s2.rotation.x = 0.52; g.add(s2);
  }
  [0.64, -0.64, 0].forEach((y) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.75, y === 0 ? 0.015 : 0.032, 12, 72), brass);
    t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t);
  });
  const brassMatte = new THREE.MeshStandardMaterial({ color: '#a87f45', metalness: 1, roughness: 0.55, envMap: env, envMapIntensity: 0.55 });
  const add = (geo, y, mat = brass) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(new THREE.CylinderGeometry(0.44, 0.52, 0.1, 48), -1.08, brassMatte);
  add(new THREE.CylinderGeometry(0.3, 0.44, 0.12, 48), 1.08);
  add(new THREE.ConeGeometry(0.22, 0.34, 32), 1.31);
  add(new THREE.SphereGeometry(0.07, 16, 12), 1.52);
  add(new THREE.CylinderGeometry(0.08, 0.11, 0.5, 20), -1.38);
  add(new THREE.CylinderGeometry(0.5, 0.56, 0.08, 64), -1.68, brassMatte);
  const gear = add(new THREE.TorusGeometry(0.36, 0.045, 10, 64), -1.6, brassMatte); gear.rotation.x = Math.PI / 2;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.07), brass);
    tooth.position.set(Math.sin(a) * 0.42, -1.6, Math.cos(a) * 0.42); tooth.rotation.y = a; g.add(tooth);
  }
  const light = new THREE.PointLight('#ffc88a', 6, 6, 2);
  g.add(light);
  return { group: g, core, light, glassMat };
}

export function buildExterior({ renderer, lowPower, displayFont }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG_COL, 0.0075);
  scene.background = FOG_COL.clone();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);

  const env = envFromScene(renderer);
  const glow = glowTex(128, 1.8);

  const sky = makeSky(lowPower);
  scene.add(sky.group);
  const island = makeIsland();
  scene.add(island);
  const ocean = makeOcean(lowPower, {
    moonDir: MOON_DIR, fogCol: FOG_COL, skyMid: lin('#06111b'), skyZen: lin('#010307'),
    lamp: LAMP, win: WIN, isl: ISL, islR: 21, island,
  });
  scene.add(ocean.mesh);
  const lh = makeLighthouse();
  scene.add(lh.group);
  const cottage = makeCottage(glow);
  scene.add(cottage.group);
  const beam = makeBeam(lowPower);
  scene.add(beam.group);

  // lamp glow + flare
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(3, 2.2, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  lampGlow.position.copy(LAMP);
  scene.add(lampGlow);
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex(), color: new THREE.Color(2.2, 1.8, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false }));
  flare.position.copy(LAMP);
  flare.renderOrder = 10;
  scene.add(flare);
  const lampLight = new THREE.PointLight('#ffd9a0', 0, 60, 1.6);
  lampLight.position.copy(LAMP);
  scene.add(lampLight);

  // buoy
  const buoy = new THREE.Group();
  const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1.4, 16), new THREE.MeshStandardMaterial({ color: '#5a1a14', roughness: 0.6 }));
  bb.position.y = 0.5; buoy.add(bb);
  const cage = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 4, 1, true), new THREE.MeshStandardMaterial({ color: '#1a1a1a', wireframe: true }));
  cage.position.y = 2; buoy.add(cage);
  const blink = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(4, 0.6, 0.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  blink.position.y = 2.9; blink.scale.setScalar(3); buoy.add(blink);
  buoy.position.set(26, 0, -86);
  scene.add(buoy);

  // fog banks
  const fogs = [];
  const R = rng(11);
  const fTexes = [fogTex(1), fogTex(2), fogTex(3)];
  for (let i = 0; i < (lowPower ? 14 : 22); i++) {
    const m = new THREE.SpriteMaterial({ map: fTexes[i % 3], color: '#7f93a2', transparent: true, depthWrite: false, opacity: 0.07 + R() * 0.09, fog: true });
    const s = new THREE.Sprite(m);
    let x, z;
    do { x = -80 + R() * 160; z = -190 + R() * 200; } while (z > -20 && Math.abs(x) < 25);
    s.position.set(x, 2 + R() * 10, z);
    const sc = 40 + R() * 60;
    s.scale.set(sc * 1.8, sc * 0.6, 1);
    s.userData = { x, v: (R() - 0.5) * 0.8, o: m.opacity };
    scene.add(s);
    fogs.push(s);
  }

  // lights
  scene.add(new THREE.HemisphereLight('#1c2b3c', '#040608', 0.6));
  const moonLight = new THREE.DirectionalLight('#9bb6db', 0.9);
  moonLight.position.copy(MOON_DIR).multiplyScalar(200).add(ISL);
  moonLight.target.position.copy(ISL);
  scene.add(moonLight, moonLight.target);

  // hero rig
  const lens = makeLens(env, lowPower);
  scene.add(lens.group);
  const key = new THREE.SpotLight('#dbe6ff', 120, 40, 0.45, 0.7, 1.6);
  key.position.set(5, 10, 9);
  key.target = lens.group;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#8fbfff', 3.2);
  rim.position.set(-6, 5, -10);
  rim.target = lens.group;
  scene.add(rim);
  const warm = new THREE.PointLight('#ffa25a', 10, 14, 2);
  warm.position.set(4, 0.5, 4);
  scene.add(warm);

  // hero text
  const textMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, color: new THREE.Color(0.13, 0.145, 0.165) });
  const text = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), textMat);
  text.position.set(0, 3.4, -9);
  scene.add(text);
  let textLayout = '';
  function layoutText(aspect) {
    const portrait = aspect < 0.9;
    const want = portrait ? 'p' : 'l';
    if (want !== textLayout) {
      textLayout = want;
      const { tex, aspect: ta } = heroTextTex(portrait ? ['NIGHT', 'SHIFT'] : ['NIGHT SHIFT'], displayFont);
      if (textMat.map) textMat.map.dispose();
      textMat.map = tex; textMat.needsUpdate = true;
      text.userData.ta = ta;
    }
    const dist = 14.5 + 9;
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const visW = visH * aspect;
    const w = visW * (portrait ? 0.94 : 1.02);
    text.scale.set(w, w / text.userData.ta, 1);
    text.position.y = portrait ? 3.6 : 3.4;
  }
  const refreshText = () => { textLayout = ''; layoutText(camera.aspect); };

  // camera path
  const K = [
    [0.0, [0, 3.1, 14.5], [0, 3, 0]],
    [0.3, [0, 3.0, 11.2], [0, 3.05, 0]],
    [0.4, [0, 5, 17], [0, 10, -40]],
    [0.5, [0, 9, 30], [0, 24, -120]],
    [0.62, [17, 6.5, -26], [0, 22, -120]],
    [0.73, [15, 7.5, -74], [-4, 14, -117]],
    [0.82, [-2, 9.5, -97], [-7.5, 8.4, -112]],
    [0.88, [-7.5, 8.3, -104], [-7.5, 8.1, -112]],
    [0.92, [-7.5, 8.1, -108.0], [-7.5, 8.1, -115]],
  ];
  const posCurve = new THREE.CatmullRomCurve3(K.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(K.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal');
  function pathParam(p) {
    for (let i = 0; i < K.length - 1; i++) {
      if (p <= K[i + 1][0]) { const f = (p - K[i][0]) / (K[i + 1][0] - K[i][0]); return (i + clamp(f)) / (K.length - 1); }
    }
    return 1;
  }

  const look = new THREE.Vector3();
  const lensStart = new THREE.Vector3(0, 3, 0), lensCtrl = new THREE.Vector3(0, 32, -45);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const beamDir = new THREE.Vector3();

  function update(p, t, dt, pointer) {
    // camera
    const u = pathParam(p);
    posCurve.getPoint(u, camera.position);
    lookCurve.getPoint(u, look);
    const par = 1 - seg(p, 0.28, 0.45);
    camera.position.x += pointer.x * 0.5 * par;
    camera.position.y += pointer.y * 0.3 * par;
    // gentle handheld drift
    camera.position.y += Math.sin(t * 0.6) * 0.05;
    camera.position.x += Math.sin(t * 0.37) * 0.04;
    camera.lookAt(look);
    camera.rotation.z += Math.sin(t * 0.3) * 0.004 + (p > 0.5 && p < 0.8 ? Math.sin((p - 0.5) / 0.3 * Math.PI) * -0.04 : 0);

    // lens
    const fly = easeInOut(seg(p, 0.34, 0.47));
    if (fly <= 0) {
      lens.group.position.set(0, 3 + Math.sin(t * 0.9) * 0.07, 0);
    } else {
      const a = 1 - fly;
      tmp.copy(lensStart).multiplyScalar(a * a).addScaledVector(lensCtrl, 2 * a * fly).addScaledVector(LAMP, fly * fly);
      lens.group.position.copy(tmp);
      lens.group.position.y += Math.sin(t * 0.9) * 0.07 * (1 - fly);
    }
    const sc = lerp(camera.aspect < 0.9 ? 1.45 : 1, 1.25, fly);
    lens.group.scale.setScalar(sc);
    const beamAng = t * 0.42 + 1.2;
    const heroRot = p * 11 + t * 0.12;
    lens.group.rotation.y = lerp(heroRot, beamAng, smooth(seg(p, 0.45, 0.5)));
    lens.group.rotation.z = Math.sin(p * 8) * 0.14 * (1 - fly);
    lens.group.rotation.x = Math.sin(p * 5 + 1) * 0.08 * (1 - fly);

    const heroOn = 1 - seg(p, 0.34, 0.42);
    key.intensity = 120 * heroOn;
    rim.intensity = 3.2 * heroOn;
    warm.intensity = 10 * heroOn;

    // text
    const tA = 1 - smooth(seg(p, 0.27, 0.38));
    textMat.opacity = tA;
    text.visible = tA > 0.001;
    text.position.y = (camera.aspect < 0.9 ? 3.6 : 3.4) + p * 3;

    // beam
    const on = smooth(seg(p, 0.455, 0.5));
    beam.group.rotation.y = beamAng;
    beam.group.rotation.z = -0.025;
    beam.mat.uniforms.uOn.value = on;
    beam.mat.uniforms.uT.value = t;
    beamDir.set(Math.cos(beamAng), 0, -Math.sin(beamAng));
    lh.glassMat.emissiveIntensity = on * 0.9;
    lampLight.intensity = on * 260;
    lens.core.material.color.setRGB(7 * (0.4 + on * 0.6 + heroOn * 0.6), 4.6 * (0.4 + on * 0.6 + heroOn * 0.6), 2.4 * (0.4 + on * 0.6 + heroOn * 0.6));
    lens.light.intensity = heroOn * 6;
    lampGlow.material.opacity = on;
    lampGlow.scale.setScalar(9);
    tmp.copy(camera.position).sub(LAMP);
    const camDist = tmp.length();
    tmp.normalize();
    const facing = Math.max(Math.pow(Math.max(0, beamDir.dot(tmp)), 8), Math.pow(Math.max(0, -beamDir.dot(tmp)), 8));
    flare.material.opacity = on * (0.25 + facing * 1.1);
    const fs = camDist * 0.5 * (0.6 + facing * 0.8);
    flare.scale.set(fs, fs * 0.25, 1);

    // sky follows camera
    sky.group.position.copy(camera.position);
    sky.starMat.uniforms.uT.value = t;
    sky.starMat.uniforms.uPR.value = renderer.getPixelRatio();

    // thick fog hides the dark tower behind the hero; it thins as the lens flies out
    const fd = lerp(0.016, 0.0075, smooth(seg(p, 0.3, 0.46)));
    scene.fog.density = fd;
    // ocean follows camera; gets time, beam and fog
    ocean.update(t, camera, { beam: on, beamDir, fog: fd });

    cottage.update(t);
    buoy.position.y = Math.sin(t * 1.1) * 0.35 - 0.2;
    buoy.rotation.z = Math.sin(t * 0.9) * 0.08;
    blink.material.opacity = (t % 4) < 0.35 ? 1 : 0;
    for (const f of fogs) f.position.x = f.userData.x + Math.sin(t * 0.03 + f.userData.v * 10) * 12 + t * f.userData.v;

    return { beam: on };
  }

  function resize(w, h) {
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 58 : w / h < 1.3 ? 46 : 38;
    camera.updateProjectionMatrix();
    layoutText(camera.aspect);
  }

  return { scene, camera, update, resize, refreshText };
}
