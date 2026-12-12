// Night backdrop seen through the watch-room window: sky, stars, moon, sea,
// lighthouse beam sweep, and the signal-lamp exchange (outgoing light + distant reply).
import * as THREE from 'three';

export const HORIZON = 1.75;
export const SKY_Z = -16;

export function buildSky() {
  const uniforms = {
    uTime: { value: 0 },
    uHz: { value: HORIZON },
    uMoon: { value: new THREE.Vector2(-2.3, 3.75) },
    uOutP: { value: 0 },
    uOutI: { value: 0 },
    uReply: { value: 0 },
    uSigA: { value: new THREE.Vector2(-0.6, -0.4) },
    uSigB: { value: new THREE.Vector2(0.6, HORIZON + 0.015) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vW;
      uniform float uTime, uHz, uOutP, uOutI, uReply;
      uniform vec2 uMoon, uSigA, uSigB;
      float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
      float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }
      void main(){
        vec2 p = vW.xy;
        float h = p.y - uHz;
        vec3 moonC = vec3(1.0, 0.95, 0.86);
        float dm = length(p - uMoon);
        // lighthouse beam sweep, every 12s
        float ph = fract(uTime/12.0 + 0.55);
        float bp = ph/0.3;
        float bOn = step(ph, 0.3) * sin(clamp(bp,0.,1.)*3.14159);
        float bx = mix(-22.0, 22.0, bp);
        vec3 beamC = vec3(1.0, 0.9, 0.72);
        vec3 col;
        if (h > 0.0) {
          float k = clamp(h/9.0, 0., 1.);
          col = mix(vec3(0.05,0.075,0.115), vec3(0.008,0.013,0.03), pow(k, 0.55));
          float cl = fbm(vec2(p.x*0.16 + uTime*0.012, p.y*0.55 + 1.7));
          cl = smoothstep(0.48, 0.78, cl) * smoothstep(0.3, 1.6, h) * (1.0 - smoothstep(5.0, 9.0, h));
          vec2 g = p*2.4; vec2 id=floor(g); vec2 f=fract(g)-0.5;
          float r = hash(id);
          vec2 o = vec2(hash(id+11.7), hash(id+3.3)) - 0.5;
          float tw = 0.6 + 0.4*sin(uTime*(1.3+r*3.0) + r*40.0);
          float star = step(0.84, r) * smoothstep(0.075, 0.0, length(f - o*0.7)) * (0.5 + 2.6*pow(hash(id+5.1), 4.0)) * tw;
          vec2 g2 = p*6.5; vec2 id2=floor(g2);
          float star2 = step(0.9, hash(id2+2.0)) * smoothstep(0.09,0.0,length(fract(g2)-0.5-(vec2(hash(id2+1.),hash(id2+9.))-0.5)*0.6)) * 0.4;
          float sf = smoothstep(0.15, 1.4, h) * smoothstep(0.5, 2.2, dm) * (1.0 - cl);
          col += vec3(0.85,0.9,1.0)*(star+star2)*sf;
          col += vec3(0.42,0.52,0.68)*0.16*exp(-dm*0.42);
          col += vec3(0.75,0.8,0.9)*0.4*exp(-dm*2.0);
          vec3 cloudC = mix(vec3(0.025,0.032,0.05), vec3(0.3,0.31,0.33), exp(-dm*0.55));
          col = mix(col, cloudC, cl*0.6);
          float R = 0.33;
          float md = smoothstep(R, R-0.012, dm);
          float maria = fbm((p-uMoon)*6.0 + 3.0);
          vec3 mc = moonC * (3.2 - 1.1*smoothstep(0.42,0.68,maria));
          col = mix(col, mc, md);
          col += vec3(0.06,0.075,0.1)*exp(-h*1.6);
          // beam haze in the air, a ray converging to the horizon
          vec2 A = vec2(bx, 0.0), B = vec2(bx*0.1, 11.0);
          vec2 q = vec2(p.x, h); vec2 ab = B - A;
          float s = clamp(dot(q-A, ab)/dot(ab,ab), 0., 1.);
          float dist = length(q - (A + ab*s));
          float w = mix(0.2, 2.8, s);
          col += beamC * 0.12 * bOn * exp(-dist*dist/(w*w)) * (1.0 - s*0.5);
        } else {
          float d = -h;
          float z = 1.0/(d + 0.03);
          vec2 sp = vec2(p.x * z, z);
          col = mix(vec3(0.035,0.05,0.072), vec3(0.004,0.008,0.014), smoothstep(0.0, 1.4, d));
          float n1 = noise(vec2(sp.x*0.22, sp.y*1.6) + vec2(uTime*0.05, -uTime*0.22));
          float n2 = noise(vec2(sp.x*0.55, sp.y*3.6) + vec2(-uTime*0.09, -uTime*0.38));
          float wv = n1*0.55 + n2*0.45;
          col *= 0.7 + 0.6*wv;
          float pw = 0.16 + d*0.85;
          float px = (p.x - uMoon.x)/pw;
          float path = exp(-px*px*1.3);
          float glint = smoothstep(0.58, 0.86, wv + 0.07*sin(uTime*2.5 + sp.y*13.0 + sp.x*0.7));
          col += moonC * path * (0.06 + 1.7*glint) * (0.35 + 0.65*exp(-d*0.5));
          col += vec3(0.3,0.38,0.5)*0.06*exp(-abs(p.x-uMoon.x)*0.22)*exp(-d*1.6);
          float bw = 0.5 + d*2.2;
          float bxx = (p.x - bx)/bw;
          col += beamC*0.4*bOn*exp(-bxx*bxx)*exp(-d*1.1)*(0.3+glint*1.6);
          col += vec3(0.04,0.05,0.07)*exp(-d*14.0);
        }
        if (uOutI > 0.001) {
          vec2 sp = mix(uSigA, uSigB, uOutP);
          float rad = mix(0.2, 0.022, uOutP);
          float dd = length(p - sp);
          col += vec3(1.0,0.8,0.55) * uOutI * (3.5*smoothstep(rad, rad*0.2, dd) + 0.7*exp(-dd/(rad*2.2)));
          float rx = abs(p.x - sp.x); float ry = sp.y - p.y;
          if (ry > 0.0 && p.y < uHz) col += vec3(1.0,0.75,0.45)*uOutI*0.5*exp(-rx/(rad*0.7))*exp(-ry/(rad*3.0));
        }
        if (uReply > 0.001) {
          vec2 rp = uSigB + vec2(0.0, 0.012);
          float dd = length(p - rp);
          col += vec3(1.0,0.72,0.42)*uReply*(6.0*smoothstep(0.034,0.006,dd) + 1.0*exp(-dd*8.0) + 0.15*exp(-dd*1.5));
          float rx = abs(p.x - rp.x); float ry = rp.y - p.y;
          if (ry > 0.0) col += vec3(1.0,0.7,0.4)*uReply*0.7*exp(-rx*45.0)*exp(-ry*3.5);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), mat);
  mesh.position.set(0, 4, SKY_Z);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
