// Night ocean: Gerstner swell (vertex) + analytically filtered wave normals (fragment).
// Waves finer than a pixel are not drawn; their slope variance widens the moon / lamp highlights instead
// (Bruneton-style), so the water never sparkles or aliases, and the moon path stretches with distance.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const G = 9.81;
const f = (x) => {
  const s = (+x).toFixed(6);
  return s.includes('.') ? s : s + '.0';
};

// ---- wave spectrum ----
// Swell + wind waves, travelling roughly toward the viewer (+z) with spread. [angleDeg, wavelength, steepness, chop]
const SWELL = [
  [8, 52, 0.055, 0.6], [-22, 37, 0.065, 0.7], [27, 27, 0.07, 0.7], [-46, 19.5, 0.075, 0.8], [12, 14, 0.08, 0.8],
  [58, 10.2, 0.08, 0.8], [-33, 7.4, 0.08, 0.8], [76, 5.3, 0.075, 0.8], [-64, 3.8, 0.07, 0.8], [21, 2.7, 0.065, 0.8],
];
function detailWaves(n) {
  // fragment-only wind waves, wavelength 2m down to ~0.8m, golden-angle spread around the wind
  // (finer, short-crested ripples come from gradient noise octaves in the shader)
  const out = [];
  const r = rand(31);
  for (let i = 0; i < n; i++) {
    const t = (i + (r() - 0.5) * 0.8) / (n - 1);
    const lam = 2.0 * Math.pow(0.8 / 2.0, Math.max(0, Math.min(1, t)));
    const ang = ((i * 137.508) % 110) - 55; // spread +-55deg
    const s = 0.06;
    out.push([ang, lam, s]);
  }
  return out;
}

function waveCode(list, wind, rnd, chopOk) {
  // returns per-wave constants
  return list.map(([a, lam, s, q], i) => {
    const r = ((a + wind) * Math.PI) / 180;
    const k = TAU / lam;
    return { dx: Math.sin(r), dz: Math.cos(r), k, lam, s, q: chopOk ? q : 0, w: Math.sqrt(G * k), ph: rnd() * TAU, i };
  });
}

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- geometry: one grid, dense under the camera, coarse toward the fog ----
function makeGeo(N, R, c) {
  const n = N + 1;
  const pos = new Float32Array(n * n * 3);
  const cell = new Float32Array(n * n);
  const F = (u) => R * (c * u + (1 - c) * Math.sign(u) * Math.pow(Math.abs(u), 4));
  const D = (u) => R * (c + 4 * (1 - c) * Math.pow(Math.abs(u), 3)) * (2 / N);
  for (let j = 0; j < n; j++) {
    const v = -1 + (2 * j) / N;
    for (let i = 0; i < n; i++) {
      const u = -1 + (2 * i) / N;
      const k = j * n + i;
      pos[k * 3] = F(u); pos[k * 3 + 1] = 0; pos[k * 3 + 2] = F(v);
      cell[k] = Math.max(D(u), D(v));
    }
  }
  const idx = new Uint32Array(N * N * 6);
  let p = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
    idx[p++] = a; idx[p++] = d; idx[p++] = b;
    idx[p++] = b; idx[p++] = d; idx[p++] = e;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCell', new THREE.BufferAttribute(cell, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// ---- island waterline profile (radius per angle), so the foam hugs the real rocks ----
function islandProfile(obj, center, bins = 128) {
  const r = new Float32Array(bins).fill(0);
  if (obj) {
    obj.updateMatrixWorld(true);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const hit = (p, q) => {
      if ((p.y > 0) === (q.y > 0)) return;
      const t = p.y / (p.y - q.y);
      const x = p.x + (q.x - p.x) * t - center.x, z = p.z + (q.z - p.z) * t - center.z;
      const bi = Math.floor(((Math.atan2(z, x) / TAU + 1) % 1) * bins) % bins;
      r[bi] = Math.max(r[bi], Math.hypot(x, z));
    };
    obj.traverse((m) => {
      if (!m.isMesh) return;
      const P = m.geometry.attributes.position, I = m.geometry.index;
      const cnt = I ? I.count : P.count;
      for (let i = 0; i < cnt; i += 3) {
        const i0 = I ? I.getX(i) : i, i1 = I ? I.getX(i + 1) : i + 1, i2 = I ? I.getX(i + 2) : i + 2;
        a.fromBufferAttribute(P, i0).applyMatrix4(m.matrixWorld);
        b.fromBufferAttribute(P, i1).applyMatrix4(m.matrixWorld);
        c.fromBufferAttribute(P, i2).applyMatrix4(m.matrixWorld);
        hit(a, b); hit(b, c); hit(c, a);
      }
    });
  }
  // fill gaps, light smoothing
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < bins; i++) {
    if (r[i] > 0) continue;
    let s = 0, n = 0;
    for (let k = 1; k < 6; k++) { const L = r[(i - k + bins) % bins], R = r[(i + k) % bins]; if (L) { s += L; n++; } if (R) { s += R; n++; } }
    r[i] = n ? s / n : 21;
  }
  const out = new Float32Array(bins);
  for (let i = 0; i < bins; i++) out[i] = (r[(i - 1 + bins) % bins] + 2 * r[i] + r[(i + 1) % bins]) / 4;
  const data = new Uint8Array(bins * 4);
  for (let i = 0; i < bins; i++) { const v = Math.min(255, Math.round((out[i] / 48) * 255)); data[i * 4] = v; data[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(data, bins, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function makeOcean(lowPower, opts = {}) {
  const {
    moonDir = new THREE.Vector3(-0.55, 0.3, -1).normalize(),
    fogCol = new THREE.Color('#0b1620'), skyMid = new THREE.Color('#06111b'), skyZen = new THREE.Color('#010307'),
    lamp = new THREE.Vector3(0, 41.1, -120), win = new THREE.Vector3(-7.5, 8.1, -110),
    isl = new THREE.Vector3(0, 0, -120), islR = 21, island = null,
  } = opts;

  const R = 640;
  const N = lowPower ? 168 : 256;
  const geo = makeGeo(N, R, 0.1);

  const rnd = rand(7);
  const wind = 0;
  const swell = waveCode(SWELL, wind, rnd, true);
  const det = waveCode(detailWaves(lowPower ? 4 : 8), wind, rnd, false);
  const OCT = lowPower ? 3 : 4;
  det.forEach((w) => { const a = rnd() * TAU; w.c1 = Math.cos(a); w.c2 = Math.sin(a); });
  const NS = swell.length, ND = det.length;

  // ---- generated GLSL (constants unrolled) ----
  let vtx = '';
  swell.forEach((w) => {
    const A = w.s / w.k;
    vtx += `{ float f=${f(w.k)}*dot(vec2(${f(w.dx)},${f(w.dz)}),p.xz)-uPh[${w.i}]; float wv=smoothstep(3.,7.,${f(w.lam)}/aCell)*fade;
      float s=sin(f), c=cos(f); q.xz+=vec2(${f(w.dx)},${f(w.dz)})*(${f(w.q * A)}*c*wv); q.y+=${f(A)}*s*wv; }\n`;
  });

  let frg = '';
  swell.forEach((w) => {
    frg += `{ vec2 d=vec2(${f(w.dx)},${f(w.dz)}); float fp=abs(dot(d,dx))+abs(dot(d,dy)); float wt=smoothstep(3.,10.,${f(w.lam)}/fp);
      float f=${f(w.k)}*dot(d,x)-uPh[${w.i}]; float s=sin(f), c=cos(f);
      sl+=d*(${f(w.s)}*c*wt); ny+=${f(w.q * w.s)}*s*wt; hh+=${f(w.s / w.k)}*s;
      ${w.lam < 8 ? `cr+=s*wt*${f(w.s)}; crw+=${f(w.s)};` : ''}
      float lv=(1.-wt*wt)*${f(0.5 * w.s * w.s)}; vr+=d*d*lv; }\n`;
  });
  det.forEach((w) => {
    frg += `{ vec2 d=vec2(${f(w.dx)},${f(w.dz)}); float fp=abs(dot(d,dx))+abs(dot(d,dy)); float wt=smoothstep(3.,10.,${f(w.lam)}/fp);
      float f=${f(w.k)}*dot(d,x)-uPh[${NS + w.i}]+dot(vec2(${f(w.c1)},${f(w.c2)}),W); float a=${f(w.s)}*gust;
      sl+=d*(a*cos(f)*wt); float lv=(1.-wt*wt)*.5*a*a; vr+=d*d*lv; }\n`;
  });

  // short-crested ripples: gradient-noise octaves with analytic derivatives, rotated + scrolled per octave,
  // faded by the pixel footprint (their lost slope goes into the highlight roughness)
  let oct = '';
  for (let o = 0; o < OCT; o++) {
    const lam = 1.1 * Math.pow(0.48, o), a = rnd() * TAU, c = Math.sqrt((G * lam) / TAU);
    const ca = Math.cos(a), sa = Math.sin(a), wa = (rnd() - 0.5) * 1.6;
    const sv = 0.075 - o * 0.008;
    oct += `{ float wt=smoothstep(2.5,7.,${f(lam)}/fpI); vec2 q=mat2(${f(ca)},${f(sa)},${f(-sa)},${f(ca)})*x/${f(lam)};
      q+=vec2(${f(Math.sin(wa) * c / lam)},${f(Math.cos(wa) * c / lam)})*uTime*.6;
      vec2 g=gnd(q)*${f(sv)}*gust; g=mat2(${f(ca)},${f(-sa)},${f(sa)},${f(ca)})*g;
      sl+=g*wt; vr+=vec2(1.-wt*wt)*${f(0.5 * sv * sv)}; }\n`;
  }

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uPh: { value: new Float32Array(NS + ND) },
      uMoonDir: { value: moonDir.clone() }, uMoonCol: { value: new THREE.Color(0.78, 0.86, 1.0) },
      uFogCol: { value: fogCol }, uSkyMid: { value: skyMid }, uSkyZen: { value: skyZen }, uFogD: { value: 0.0075 },
      uDeep: { value: new THREE.Color(0.0012, 0.0045, 0.0062) }, uScat: { value: new THREE.Color(0.006, 0.028, 0.03) },
      uLamp: { value: lamp }, uLampCol: { value: new THREE.Color(1.0, 0.78, 0.5) },
      uBeam: { value: 0 }, uBeamDir: { value: new THREE.Vector3(1, 0, 0) },
      uWin: { value: win }, uIsl: { value: isl }, uIslR: { value: islR }, uIslTex: { value: islandProfile(island, isl) },
      uR: { value: R },
    },
    vertexShader: /* glsl */`
      attribute float aCell; uniform float uPh[${NS + ND}]; uniform float uR;
      varying vec3 vW; varying vec2 vX;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz; vec3 q=p;
        float fade=1.-smoothstep(.55,.95,length(position.xz)/uR);
        ${vtx}
        vW=q; vX=p.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform float uPh[${NS + ND}];
      uniform vec3 uMoonDir,uMoonCol,uFogCol,uSkyMid,uSkyZen,uDeep,uScat,uLamp,uLampCol,uBeamDir,uWin,uIsl;
      uniform float uFogD,uTime,uBeam,uIslR,uR; uniform sampler2D uIslTex;
      varying vec3 vW; varying vec2 vX;
      float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      // gradient noise derivative (Inigo Quilez), quintic: returns d/dp of a smooth noise in about [-1,1]
      vec2 gr(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy)*2.-1.; }
      vec2 gnd(vec2 p){
        vec2 i=floor(p), f=fract(p);
        vec2 u=f*f*f*(f*(f*6.-15.)+10.), du=30.*f*f*(f*(f-2.)+1.);
        vec2 ga=gr(i), gb=gr(i+vec2(1,0)), gc=gr(i+vec2(0,1)), gd=gr(i+vec2(1,1));
        float va=dot(ga,f), vb=dot(gb,f-vec2(1,0)), vc=dot(gc,f-vec2(0,1)), vd=dot(gd,f-vec2(1,1));
        return ga+u.x*(gb-ga)+u.y*(gc-ga)+u.x*u.y*(ga-gb-gc+gd)+du*(u.yx*(va-vb-vc+vd)+vec2(vb,vc)-va);
      }
      vec3 sky(vec3 d){
        float h=max(d.y,0.);
        vec3 c=mix(uFogCol*1.05,uSkyMid,smoothstep(0.,.18,h)); c=mix(c,uSkyZen,smoothstep(.15,.75,h));
        float m=max(dot(d,uMoonDir),0.);
        c+=vec3(.35,.45,.6)*(pow(m,40.)*.12+pow(m,8.)*.012);
        c+=vec3(.010,.014,.018)*exp(-h*9.);   // moonlit fog bank on the horizon
        return c;
      }
      // anisotropic Beckmann in slope space: mean slope m, variance v, light L, view V
      float spec(vec3 L, vec3 V, vec2 m, vec2 v, float tl){
        vec3 H=normalize(L+V); if(H.y<=0.) return 0.;
        vec2 z=-H.xz/H.y - m;
        float q=z.x*z.x/v.x+z.y*z.y/v.y;
        // narrow core + heavier tail: real slope statistics are not gaussian, and the tail softens the path edge
        float p=((1.-tl)*exp(-.5*q)+tl*exp(-.5*q/5.)/5.)/(6.2831853*sqrt(v.x*v.y));
        float c2=H.y*H.y;
        float F=.02+.98*pow(1.-max(dot(V,H),0.),5.);
        return F*p/(4.*c2*c2*max(V.y,.08));
      }
      void main(){
        vec3 toC=cameraPosition-vW; float dist=length(toC); vec3 V=toC/dist;
        vec2 x=vX; vec2 dx=dFdx(x), dy=dFdy(x);
        // gusts: slow patches of rougher / calmer water
        float gust=.55+.45*smoothstep(.25,.8,vn(x*.018+vec2(uTime*.012,-uTime*.02))*.7+vn(x*.05-uTime*.03)*.3);
        // warp the ripple domain so the short waves never form a lattice
        vec2 W=vec2(vn(x*.27+uTime*.05)-.5, vn(x.yx*.21-uTime*.04+7.)-.5)*2.5;
        vec2 sl=vec2(0.); float ny=0., hh=0., cr=0., crw=0.;
        vec2 vr=vec2(.0035,.003);
        ${frg}
        float fpI=max(length(dx),length(dy));
        ${oct}
        vec3 N=normalize(vec3(-sl.x,1.-ny,-sl.y));
        vec2 m=-N.xz/max(N.y,.2);          // mean surface slope; N ~ (-m.x,1,-m.y)
        float ndv=max(dot(N,V),0.);
        float fres=.02+.98*pow(1.-ndv,5.);
        vec3 Rv=reflect(-V,N); Rv.y=abs(Rv.y);
        // sky reflection; rough distant water reflects a blurred, slightly lower sky
        float rough=clamp((vr.x+vr.y)*6.,0.,1.);
        vec3 refl=sky(normalize(vec3(Rv.x,mix(Rv.y,.12,rough*.5),Rv.z)));

        // lighthouse beam seen in reflection: closest approach of reflected ray to beam axis
        if(uBeam>.001){
          vec3 B=normalize(uBeamDir); vec3 w0=vW-uLamp;
          float b=dot(Rv,B), d=dot(Rv,w0), e=dot(B,w0); float den=max(1.-b*b,1e-4);
          float sc=(b*e-d)/den, tc=(e-b*d)/den;
          float al=abs(tc); vec3 cp=w0+sc*Rv-tc*B; float rad=.9+al*.064+max(sc,0.)*.3;   // widened by the wave slope spread: a soft smear, not contour lines
          float g=exp(-dot(cp,cp)/(rad*rad)*1.6)*pow(clamp(1.-al/300.,0.,1.),1.8)*step(0.,sc)*smoothstep(0.,6.,al);
          refl+=uLampCol*g*.2*uBeam;
        }
        vec3 col=refl*fres;

        // water body: near-black deep colour + light through backlit crests
        float crest=crw>0.?cr/crw:0.;
        vec3 Lm=normalize(uMoonDir);
        float back=pow(max(dot(-V,vec3(Lm.x,0.,Lm.z))*.5+.5,0.),3.);
        float lift=clamp(hh*.45+.25,0.,1.)*(.35+.65*back)*(.4+.6*max(crest,0.));
        col+=(1.-fres)*(uDeep+uScat*lift);

        // moon glitter path
        col+=uMoonCol*spec(Lm,V,m,vr,.25)*.022;
        // lighthouse lamp reflection
        vec3 Ll=uLamp-vW; float dl=length(Ll); Ll/=dl;
        col+=uLampCol*spec(Ll,V,m,vr+.007,0.)*uBeam*(900./(dl*dl+900.))*.3;
        // cottage window
        vec3 Lw=uWin-vW; float dw=length(Lw); Lw/=dw;
        col+=vec3(1.,.55,.25)*spec(Lw,V,m,vr+.006,0.)*(60./(dw*dw+60.))*.25;

        // whitecaps: only the steepest crests, in gusty patches, faded with distance
        float fa=1.-smoothstep(40.,140.,dist);
        float lace=vn(x*1.7+vec2(uTime*.15,uTime*.3))*.6+vn(x*4.1-uTime*.2)*.4;
        float fine=1.-smoothstep(.06,.3,length(dx)+length(dy));
        lace=mix(.5,lace,fine);
        float wc=smoothstep(.62,.95,crest+gust*.25-.2+(lace-.5)*.35)*fa*smoothstep(.75,.95,gust);

        // foam around the island rocks
        vec2 ip=vW.xz-uIsl.xz; float id=length(ip);
        float rim=texture2D(uIslTex,vec2(atan(ip.y,ip.x)/6.2831853+.5/128.,.5)).r*48.;
        float dd=id-rim;
        float foam=0.;
        if(dd<24.){
          float ang=atan(ip.y,ip.x);
          float surge=.5+.5*sin(dd*.7-uTime*1.2+sin(ang*5.)*1.5+hh*2.);
          // lace: octaves fade to their mean once smaller than a few pixels
          float pf=max(length(dx),length(dy));
          float l2=.5+(vn(ip*.45+vec2(uTime*.05,-uTime*.04))-.5)*.55
                     +(vn(ip*1.3-uTime*.12)-.5)*.3*smoothstep(4.,1.,pf*1.3)
                     +(vn(ip*3.7+uTime*.1)-.5)*.2*smoothstep(4.,1.,pf*3.7);
          float band=exp(-max(dd,0.)/4.)*smoothstep(-1.2,.2,dd);
          float th=1.-band*(.45+.4*surge);
          float sharp=.05+.25*smoothstep(.2,1.5,pf*.6);   // soften the threshold where the lace is unresolved
          foam=smoothstep(th-sharp,th+sharp,l2)*(.55+.45*band);
          foam=max(foam,smoothstep(1.4,0.,dd)*smoothstep(-1.,.2,dd)*(.55+.35*surge));
          // shallow turbid water around the rocks
          col+=(1.-fres)*vec3(.004,.016,.016)*exp(-max(dd,0.)/7.);
        }
        float fm=clamp(max(foam,wc),0.,1.);
        float fLit=.35+.65*max(dot(N,Lm),0.);
        vec3 foamCol=vec3(.07,.085,.1)*fLit+uLampCol*.02*uBeam*exp(-max(dd,0.)/10.);
        col=mix(col,foamCol,fm*.85);

        // fog, and dissolve the far edge of the plane
        float fg=1.-exp(-uFogD*uFogD*dist*dist);
        fg=max(fg,smoothstep(uR*.45,uR*.8,dist));
        col=mix(col,uFogCol,fg);
        gl_FragColor=vec4(col,1.);
      }`,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  const tmp = new THREE.Vector3();
  const omegas = swell.map((w) => w.w).concat(det.map((w) => w.w));
  const phases = swell.map((w) => w.ph).concat(det.map((w) => w.ph));
  const U = mat.uniforms;

  function update(t, camera, state = {}) {
    U.uTime.value = t;
    const ph = U.uPh.value;
    for (let i = 0; i < ph.length; i++) ph[i] = (omegas[i] * t + phases[i]) % TAU;
    if (state.beam !== undefined) U.uBeam.value = state.beam;
    if (state.beamDir) U.uBeamDir.value.copy(state.beamDir);
    if (state.fog !== undefined) U.uFogD.value = state.fog;
    // keep the dense part of the grid just ahead of the camera
    tmp.set(0, 0, -1).applyQuaternion(camera.quaternion);
    tmp.y = 0;
    if (tmp.lengthSq() > 1e-6) tmp.normalize();
    const ax = camera.position.x + tmp.x * 12, az = camera.position.z + tmp.z * 12;
    mesh.position.set(Math.round(ax * 2) / 2, 0, Math.round(az * 2) / 2);
  }
  return { mesh, mat, update };
}
