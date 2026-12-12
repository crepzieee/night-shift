// What you see through the cottage window: a wet night, the lighthouse on its point with its beam turning,
// rain on the sea. Plus the rain-streaked glass itself.
import * as THREE from 'three';

export const BEAM_PERIOD = 10; // seconds per revolution (two opposite beams)
// beam angle: 0 = pointing straight at the cottage window
export const beamAngle = (t) => ((t / BEAM_PERIOD) * Math.PI * 2) % (Math.PI * 2);
// how much the beam is washing over the cottage right now (0..1), either of the two beams
export function beamToward(t) {
  const a = beamAngle(t);
  const c = Math.max(0, Math.cos(a), Math.cos(a + Math.PI));
  return Math.pow(c, 18);
}

const NOISE = /* glsl */ `
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }
`;

export function buildBackdrop({ z = -20, light = [5.4, 2.75] } = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uAng: { value: 0 },
    uL: { value: new THREE.Vector2(light[0], light[1]) },
    uHz: { value: 0.35 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW;
      uniform float uTime, uAng, uHz;
      uniform vec2 uL;
      ${NOISE}
      // signed distance helpers for the tower silhouette
      float box(vec2 p, vec2 b){ vec2 d = abs(p)-b; return length(max(d,0.)) + min(max(d.x,d.y),0.); }
      void main(){
        vec2 p = vW.xy;
        float h = p.y - uHz;
        vec3 col;
        // ---- sky: low rain clouds, lit faintly from below by the town glow far off and the lamp
        float k = clamp(h/8.0, 0., 1.);
        col = mix(vec3(0.05,0.065,0.095), vec3(0.012,0.017,0.03), pow(k, 0.6));
        float cl = fbm(vec2(p.x*0.18 + uTime*0.02, p.y*0.45 + 3.1));
        col += vec3(0.05,0.06,0.075) * smoothstep(0.35, 0.8, cl) * smoothstep(0.0, 1.5, h);
        // ---- sea
        if (h < 0.0) {
          float d = -h;
          float zz = 1.0/(d + 0.04);
          vec2 sp = vec2(p.x*zz, zz);
          col = mix(vec3(0.03,0.045,0.065), vec3(0.006,0.01,0.016), smoothstep(0.0, 1.6, d));
          float wv = noise(vec2(sp.x*0.25, sp.y*1.5) + vec2(uTime*0.05, -uTime*0.25))*0.6 + noise(vec2(sp.x*0.6, sp.y*3.5) + vec2(-uTime*0.08, -uTime*0.4))*0.4;
          col *= 0.65 + 0.7*wv;
          // whitecaps
          float wc = smoothstep(0.78, 0.92, noise(vec2(sp.x*0.9, sp.y*2.2) + vec2(uTime*0.1, -uTime*0.5)));
          col += vec3(0.12,0.14,0.16) * wc * exp(-d*0.8);
        }
        // ---- the lighthouse beams: two opposite shafts turning around the lantern
        vec3 beamC = vec3(1.0, 0.88, 0.66);
        float sweep = 0.0;
        for (int i = 0; i < 2; i++) {
          float a = uAng + float(i)*3.14159265;
          float sa = sin(a), ca = cos(a);
          vec2 q = p - uL;
          float side = sign(sa);
          float s = q.x * side;               // distance along the projected beam
          float len = 0.4 + 14.0*abs(sa);       // foreshortened length
          float w = 0.05 + s*mix(0.1, 0.03, abs(sa));
          if (s > 0.0) {
            float b = exp(-q.y*q.y/(w*w)) * exp(-s/len) * (0.35 + 0.65*abs(sa));
            // shafts are only seen where there is air to light: rain haze
            b *= 0.55 + 0.45*fbm(vec2(p.x*0.6 - uTime*0.3*side, p.y*2.0 + uTime*0.5));
            sweep += b;
          }
          // glare when it swings toward us
          float tw = pow(max(0.0, ca), 10.0);
          float dl = length(p - uL);
          col += beamC * tw * (2.5*exp(-dl*dl*14.0) + 0.5*exp(-dl*1.4));
          // the sea lights up under the beam
          if (h < 0.0) {
            float bx = (p.x - (uL.x + side*len*0.4))/ (0.6 + len*0.5);
            col += beamC * 0.12 * abs(sa) * exp(-bx*bx) * exp(h*1.2) * (0.3 + 0.7*noise(vec2(p.x*3.0, p.y*18.0 - uTime*2.0)));
          }
        }
        col += beamC * sweep * 0.55;
        // ---- headland + tower silhouette (dark), lantern glow on top
        vec2 tp = p - vec2(uL.x, 0.0);
        float ground = uHz + 0.15 + 0.35*exp(-pow((p.x - uL.x)*0.35, 2.0)) + 0.08*fbm(vec2(p.x*1.4, 2.0)) - 0.3*smoothstep(uL.x - 1.5, uL.x - 5.0, p.x);
        float tw0 = mix(0.36, 0.26, clamp((p.y - ground)/(uL.y - ground), 0., 1.));
        bool tower = abs(tp.x) < tw0 && p.y < uL.y - 0.2;
        bool gallery = abs(tp.x) < 0.42 && abs(p.y - (uL.y - 0.22)) < 0.035;
        bool lantern = abs(tp.x) < 0.22 && p.y >= uL.y - 0.2 && p.y < uL.y + 0.18;
        bool roof = abs(tp.x) < 0.25 - (p.y - (uL.y + 0.18))*0.9 && p.y >= uL.y + 0.18 && p.y < uL.y + 0.42;
        if (p.y < ground) {
          col = vec3(0.012,0.014,0.016) + vec3(0.03,0.035,0.04)*fbm(p*3.0)*0.6;
          // grass edge picks up the beam
          col += beamC * sweep * 0.05;
        } else if (tower) {
          float sh = 0.5 + 0.5*(tp.x / tw0);
          // red and white bands, barely visible at night
          float band = step(0.5, fract((p.y - ground)*0.55));
          col = mix(vec3(0.05,0.05,0.055), vec3(0.06,0.025,0.022), band) * (0.6 + 0.6*sh);
          // a lit window halfway up
          if (abs(tp.x - 0.04) < 0.05 && abs(p.y - (ground + (uL.y - ground)*0.55)) < 0.08) col = vec3(1.4,0.9,0.45);
        } else if (gallery || roof) {
          col = vec3(0.02,0.02,0.022);
        } else if (lantern) {
          float bars = step(0.85, fract(tp.x*14.0 + 0.5));
          col = mix(vec3(3.6,2.9,1.9), vec3(0.4,0.3,0.2), bars);
        }
        float dl = length(p - uL);
        col += vec3(1.0,0.82,0.55) * 0.35 * exp(-dl*1.8);
        // ---- rain: fine slanted streaks
        vec2 rp = vec2(p.x*7.0 + p.y*1.4, p.y*0.6 + uTime*7.0);
        float rn = hash(floor(vec2(rp.x, 0.0)));
        float streak = smoothstep(0.92, 1.0, fract(rp.y + rn*20.0)) * step(0.55, rn) * smoothstep(0.06, 0.0, abs(fract(rp.x)-0.5)-0.02);
        col += vec3(0.25,0.3,0.36) * streak * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), mat);
  mesh.position.set(0, 4, z);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// Rain-streaked window pane. Drops lens a little light from the room and the beam.
export function buildRainGlass(w, h) {
  const uniforms = {
    uTime: { value: 0 },
    uWarm: { value: 1 },
    uBeam: { value: 0 },
    uAspect: { value: w / h },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime, uWarm, uBeam, uAspect;
      ${NOISE}
      // returns drop mask (x) and a fake normal-ish highlight term (y)
      vec2 drops(vec2 uv, float scale, float t, float moving){
        vec2 g = uv*vec2(scale*uAspect, scale);
        vec2 id = floor(g);
        float r = hash(id);
        vec2 f = fract(g);
        float fall = moving * (fract(t*(0.05 + r*0.12) + r) );
        vec2 c = vec2(0.25 + 0.5*hash(id+3.1), 0.25 + 0.5*hash(id+7.7) );
        c.y = mix(c.y, 1.2 - fall*1.4, moving*step(0.55, r));
        vec2 d = (f - c) * vec2(1.0, 0.8);
        float rad = 0.04 + 0.07*hash(id+1.3);
        float m = smoothstep(rad, rad*0.6, length(d)) * step(0.25, r);
        float hl = smoothstep(rad*0.7, 0.0, length(d - vec2(-0.3, 0.35)*rad)) * m;
        // trail of tiny beads above a sliding drop
        float trail = moving*step(0.55, r)*smoothstep(0.02, 0.0, abs(f.x - c.x)) * step(c.y, f.y) * step(f.y, c.y + 0.6) * step(0.6, hash(floor(vec2(id.x, g.y*8.0))));
        return vec2(max(m, trail*0.7), hl);
      }
      void main(){
        vec2 a = drops(vUv, 14.0, uTime, 0.0);
        vec2 b = drops(vUv + 0.37, 8.0, uTime, 1.0);
        vec2 c = drops(vUv + 0.71, 26.0, uTime*0.7, 0.0);
        float m = max(max(a.x, b.x), c.x*0.8);
        float hl = max(max(a.y, b.y), c.y*0.6);
        // condensation creeping in from the frame corners, cleared a little by the stove's heat
        vec2 e = min(vUv, 1.0 - vUv);
        float fog = smoothstep(0.22, 0.0, min(e.x, e.y)) * 0.25 + 0.06 * noise(vUv*14.0);
        vec3 warm = vec3(1.0, 0.62, 0.32) * uWarm;
        vec3 col = mix(vec3(0.5,0.58,0.68), warm, 0.4) * (0.1 + 0.25*m) + warm * hl * 0.7 + vec3(1.2,1.05,0.85)*uBeam*m*1.2;
        float alpha = 0.04 + fog + m*0.22 + hl*0.4;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}
