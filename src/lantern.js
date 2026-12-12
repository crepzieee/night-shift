// Lantern gallery panel: "Bring them home".
// Full-screen 3D scene from the lamp. Sweep the beam, hold it on ships to guide them past the rocks.
// Owns its own small WebGLRenderer, created at open() and disposed shortly after close().
import * as THREE from 'three';
import { buildWorld, LAMP, LAMP_H, BEAM_TAN, bearingDir } from './lantern-scene.js';
import { makeShip, disposeShip, LIGHT } from './lantern-ships.js';
import { createLanternAudio } from './lantern-audio.js';
import { createBeamFx } from './lantern-fx.js';
import { beamCss, createCustomizer, loadBeam, beamColor, cssTint, WIDTHS, BEAM_SVG } from './lantern-beam.js';

const NIGHT = 180;          // seconds of play before first light
const DAWN_FROM = 140;
const SPAWN_R = 450;
const GONE_R = 480;
const YAW_MAX = 1.25;
const R_MIN = 52, R_MAX = 2200;
const BEST_KEY = 'ns-best';

const baseCss = `
.panel.panel-lantern{padding:0;display:block;background:#02050a;backdrop-filter:none;-webkit-backdrop-filter:none;overflow:hidden;
  touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.panel-lantern .ln-stage{position:absolute;inset:0;cursor:crosshair}
.panel-lantern .ln-stage canvas{display:block;width:100%;height:100%;touch-action:none}
.panel-lantern .ln-vig{position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(120% 90% at 50% 42%,transparent 55%,rgba(1,3,6,.55) 100%),
  linear-gradient(to bottom,rgba(2,5,9,.35),transparent 18%,transparent 82%,rgba(2,5,9,.3))}
.panel-lantern .ln-hud{position:absolute;top:max(16px,env(safe-area-inset-top));left:max(18px,3vw);pointer-events:none;
  color:var(--ink);transition:opacity .6s;text-shadow:0 2px 18px rgba(0,0,0,.6)}
.panel-lantern .ln-k{display:block;font:500 12px/1 var(--f-mono);letter-spacing:.08em;color:var(--dim)}
.panel-lantern .ln-n{display:block;font:800 clamp(52px,6.2vw,72px)/.86 var(--f-display);color:var(--lamp);margin:6px 0 8px;
  font-variant-numeric:tabular-nums;text-shadow:0 0 28px rgba(255,183,96,.35),0 2px 18px rgba(0,0,0,.5);transition:transform .35s cubic-bezier(.2,1.6,.4,1)}
.panel-lantern .ln-n.pop{transform:scale(1.14)}
.panel-lantern .ln-sub{display:flex;gap:14px;font:500 12px/1 var(--f-mono);color:var(--dim);letter-spacing:.02em}
.panel-lantern .ln-sub b{color:var(--ink);font-weight:500}
.panel-lantern .ln-night{margin-top:10px;width:132px;height:2px;background:rgba(233,238,242,.14);border-radius:2px;overflow:hidden}
.panel-lantern .ln-night i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--lamp),#f0a58a);transition:width .5s linear}
.panel-lantern .ln-streak{margin-top:10px;font:600 15px/1 var(--f-hand,cursive);color:var(--lamp);opacity:0;transition:opacity .4s}
.panel-lantern .ln-streak.on{opacity:.9}
.panel-lantern.ln-intro .ln-hud,.panel-lantern.ln-ended .ln-hud{opacity:0}
.panel-lantern .panel-close{background:rgba(5,10,15,.42);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.panel-lantern .ln-marks{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.panel-lantern .ln-ring{position:absolute;left:0;top:0;width:54px;height:54px;margin:-27px 0 0 -27px;opacity:0;transition:opacity .25s;will-change:transform}
.panel-lantern .ln-ring.on{opacity:1}
.panel-lantern .ln-ring circle{fill:none;stroke-width:2}
.panel-lantern .ln-ring .bg{stroke:rgba(255,255,255,.16)}
.panel-lantern .ln-ring .fg{stroke:var(--ln-beam,var(--lamp));stroke-linecap:round;filter:drop-shadow(0 0 3px rgba(0,0,0,.7)) drop-shadow(0 0 5px var(--ln-beam,rgba(255,183,96,.8)))}
.panel-lantern .ln-chev{color:var(--ln-beam,var(--lamp));position:absolute;left:0;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;opacity:0;transition:opacity .3s;will-change:transform}
.panel-lantern .ln-chev.on{opacity:.85}
.panel-lantern .ln-chev.urgent{animation:ln-pulse .8s ease-in-out infinite}
@keyframes ln-pulse{50%{opacity:.35}}
.panel-lantern .ln-toast{position:absolute;left:0;right:0;top:max(19vh,96px);text-align:center;pointer-events:none;padding:0 6vw;
  font:700 clamp(24px,2.6vw,34px)/1.05 var(--f-display);letter-spacing:.01em;color:var(--ink);opacity:0;transform:translateY(8px);
  transition:opacity .45s,transform .6s cubic-bezier(.2,.8,.2,1);text-shadow:0 0 30px rgba(0,0,0,.8),0 2px 12px rgba(0,0,0,.6)}
.panel-lantern .ln-toast.on{opacity:1;transform:none}
.panel-lantern .ln-toast.sad{color:#c9d3db;font-weight:500}
.panel-lantern .ln-hint{position:absolute;left:0;right:0;bottom:max(26px,calc(env(safe-area-inset-bottom) + 18px));text-align:center;pointer-events:none;
  font:500 15px/1.4 var(--f-body);color:#cbd5dc;opacity:0;transition:opacity .8s;text-shadow:0 2px 14px #000;padding:0 8vw}
.panel-lantern .ln-hint.on{opacity:.9}
.panel-lantern .ln-card{position:absolute;left:50%;top:50%;width:min(440px,calc(100vw - 32px));transform:translate(-50%,-46%);
  padding:28px 30px 26px;border-radius:20px;box-sizing:border-box;
  background:linear-gradient(180deg,rgba(9,15,22,.72),rgba(5,9,14,.78));border:1px solid rgba(255,217,160,.16);
  box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.05);
  -webkit-backdrop-filter:blur(10px) saturate(1.1);backdrop-filter:blur(10px) saturate(1.1);
  opacity:0;pointer-events:none;transition:opacity .6s,transform .8s cubic-bezier(.2,.8,.2,1)}
.panel-lantern .ln-card.on{opacity:1;pointer-events:auto;transform:translate(-50%,-50%)}
.panel-lantern .ln-eye{display:flex;align-items:center;gap:10px;font:500 12px/1 var(--f-mono);letter-spacing:.08em;color:var(--lamp);margin:0 0 14px}
.panel-lantern .ln-eye svg{flex:none}
.panel-lantern .ln-card h2{font:800 clamp(46px,7vw,64px)/.9 var(--f-display);margin:0 0 14px;color:var(--ink);letter-spacing:.005em}
.panel-lantern .ln-card p{font:400 17px/1.5 var(--f-body);color:#c6d0d7;margin:0 0 10px}
.panel-lantern .ln-card p.ln-how{font-size:14px;color:var(--dim);margin:0 0 22px}
.panel-lantern .ln-card .ln-big{font:800 clamp(72px,11vw,104px)/.85 var(--f-display);color:var(--lamp);display:block;margin:2px 0 12px;
  text-shadow:0 0 30px rgba(255,183,96,.35)}
.panel-lantern .ln-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.panel-lantern .ln-btn{min-height:48px;padding:0 26px;border-radius:999px;border:0;cursor:pointer;font:700 16px var(--f-body);
  background:var(--lamp);color:#1b1309;box-shadow:0 0 0 0 rgba(255,183,96,.5),0 8px 30px rgba(255,183,96,.22);transition:transform .2s,box-shadow .3s,background .2s}
.panel-lantern .ln-btn:hover{background:#ffe3b6;box-shadow:0 0 0 6px rgba(255,183,96,.12),0 8px 34px rgba(255,183,96,.3)}
.panel-lantern .ln-btn:active{transform:scale(.97)}
.panel-lantern .ln-btn:focus-visible,.panel-lantern .ln-ghost:focus-visible{outline:2px solid var(--lamp);outline-offset:3px}
.panel-lantern .ln-ghost{min-height:48px;padding:0 18px;border-radius:999px;cursor:pointer;font:600 15px var(--f-body);color:var(--ink);
  background:transparent;border:1px solid rgba(233,238,242,.24)}
.panel-lantern .ln-ghost:hover{border-color:rgba(233,238,242,.5)}
.panel-lantern .ln-card p.ln-end-line{margin:12px 0 18px}
.panel-lantern .ln-card .ln-big{margin-bottom:6px}
.panel-lantern .ln-stats{display:flex;gap:22px;margin:0 0 22px;font:500 13px/1.3 var(--f-mono);color:var(--dim)}
.panel-lantern .ln-stats b{display:block;font:700 22px/1.1 var(--f-display);color:var(--ink);letter-spacing:.02em}
.panel-lantern .ln-fail{position:absolute;inset:0;display:none;place-items:center;text-align:center;padding:8vw;font:400 17px/1.5 var(--f-body);color:var(--dim)}
.panel-lantern .ln-fail.on{display:grid}
@media (max-width:600px){
  .panel-lantern .ln-card{top:auto;bottom:max(18px,env(safe-area-inset-bottom));transform:translate(-50%,12px);padding:24px 22px 22px}
  .panel-lantern .ln-card.on{transform:translate(-50%,0)}
  .panel-lantern .ln-card p{font-size:16px}
  .panel-lantern .ln-hud{left:16px}
  .panel-lantern .ln-toast{top:max(24vh,150px)}
}
@media (prefers-reduced-motion:reduce){.panel-lantern .ln-chev.urgent{animation:none}}
`;
export const css = baseCss + beamCss;

const LAMP_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l2 3H6z" fill="currentColor"/><rect x="5.5" y="5" width="5" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4.5 13h7M6 11v2M10 11v2" stroke="currentColor" stroke-width="1.2"/><path d="M11.5 7.5l3-1.5M11.5 8.5l3 1.5M4.5 7.5l-3-1.5M4.5 8.5l-3 1.5" stroke="currentColor" stroke-width="1" opacity=".7"/></svg>';
const CHEV_SVG = '<svg viewBox="0 0 30 30" width="30" height="30"><path d="M11 7l9 8-9 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const SAVED_LINES = {
  skiff: ['Home for supper.', 'The small boat says thanks.', 'Home safe.'],
  sail: ['The sailboat tacks for harbour.', 'Home safe.', 'Sails trimmed, rocks avoided.'],
  trawler: ['The trawler thanks you.', 'Fish for breakfast, then.', 'Home safe.'],
  freighter: ['The freighter honks, grandly.', 'Many tonnes of thanks.'],
};
const LOST_LINES = ['Turned back at the rocks. They’ll try again.', 'Too close to the rocks. They turn back, shaken.', 'A sad blink, and back out to sea.'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

export function createLanternPanel({ sound, onClose, renderer } = {}) {
  void renderer; // we make our own: a renderer owns exactly one canvas
  const mq = (q) => { try { return matchMedia(q).matches; } catch (e) { return false; } };
  const low = mq('(pointer: coarse)');
  const touchy = low || ('ontouchstart' in window);
  const reduced = mq('(prefers-reduced-motion: reduce)');
  const auto = typeof navigator !== 'undefined' && navigator.webdriver; // tests: no adaptive resolution

  const el = document.createElement('div');
  el.className = 'panel panel-lantern ln-intro';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'The lantern gallery');
  el.innerHTML = `
    <div class="ln-stage"></div>
    <div class="ln-vig"></div>
    <div class="ln-marks"></div>
    <div class="ln-hud">
      <span class="ln-k">Ships home</span>
      <span class="ln-n" aria-live="polite" aria-label="Ships home: 0">0</span>
      <div class="ln-sub"><span>Best <b class="ln-best">0</b></span><span class="ln-clock">1:00 am</span></div>
      <div class="ln-night"><i></i></div>
      <div class="ln-streak"></div>
    </div>
    <div class="ln-toast" aria-live="polite"></div>
    <div class="ln-hint"></div>
    <div class="ln-card ln-c-intro on">
      <div class="ln-eye">${LAMP_SVG}<span>The lantern gallery</span></div>
      <h2>Bring them home</h2>
      <p>You're up in the lamp. Sweep the beam. Hold it on a ship to guide it home.</p>
      <p class="ln-how">${touchy ? 'Drag anywhere to swing the beam. Up and down reaches near and far.' : 'Move the mouse to aim the beam. Arrow keys work too.'}</p>
      <div class="ln-row"><button class="ln-btn ln-start" type="button">Start</button><button class="ln-ghost ln-cz-open" type="button">Customize light</button></div>
    </div>
    <div class="ln-card ln-c-end" aria-live="polite">
      <div class="ln-eye">${LAMP_SVG}<span>First light</span></div>
      <h2>Night's over</h2>
      <span class="ln-big ln-end-n">0</span><span class="ln-k ln-end-k">ships home</span>
      <p class="ln-end-line">You brought them home.</p>
      <div class="ln-stats"><span><b class="ln-end-best">0</b>your best</span><span><b class="ln-end-back">0</b>turned back</span></div>
      <div class="ln-row"><button class="ln-btn ln-again" type="button">Another night</button><button class="ln-ghost ln-down" type="button">Back down the stairs</button></div>
    </div>
    <div class="ln-fail">The lamp won't light on this device. The ships will have to manage.</div>
    <button class="ln-czb" type="button" aria-label="Customize light">${BEAM_SVG}<span>Customize light</span></button>
    <button class="panel-close" type="button">Back down the stairs</button>`;
  const $ = (s) => el.querySelector(s);
  const stage = $('.ln-stage'), marks = $('.ln-marks');
  const nEl = $('.ln-n'), bestEl = $('.ln-best'), clockEl = $('.ln-clock'), nightBar = $('.ln-night i'), streakEl = $('.ln-streak');
  const toastEl = $('.ln-toast'), hintEl = $('.ln-hint');
  const introCard = $('.ln-c-intro'), endCard = $('.ln-c-end');
  const failEl = $('.ln-fail');
  const closeBtn = $('.panel-close');

  const audio = createLanternAudio(sound);
  const ui = (k) => { try { sound && sound.ui && sound.ui(k); } catch (e) { /* ignore */ } };

  // ---------- beam customizer ----------
  const beamSet = loadBeam();
  let paused = false, fx = null, cssTick = 0;
  const lampCol = new THREE.Color();
  const cz = createCustomizer({
    settings: beamSet, ui,
    onChange: (st, what) => {
      cssTick = 0;
      applyLook(tAcc, true);
      const h = st.preset === 'custom' ? st.hue / 360 : Math.max(0, ['classic', 'sodium', 'harbor', 'starboard', 'arctic', 'aurora', 'uv', 'rainbow'].indexOf(st.preset)) / 8;
      if (what === 'hue' || what === 'bright' || what === 'color') audio.tint(what === 'bright' ? (st.bright - 0.5) : h);
      else ui('click');
    },
    onOpen: () => { el.classList.add('ln-czo'); paused = mode === 'play'; drag = null; keys.clear(); },
    onClose: () => { el.classList.remove('ln-czo'); paused = false; },
  });
  el.appendChild(cz.el);
  const czBtn = $('.ln-czb');
  czBtn.addEventListener('click', () => cz.open(czBtn));
  $('.ln-cz-open').addEventListener('click', () => cz.open($('.ln-cz-open')));
  function applyLook(t, force) {
    if (!world) return;
    const { col, rainbow, gain } = beamColor(beamSet, t, lampCol);
    world.setLook({ col, rainbow, gain, tan: curTan(t) });
    if (fx) { fx.set(beamSet); fx.setTint(col); }
    // rings and chevrons follow the beam colour (throttled: it is a style write)
    if (force || --cssTick <= 0) { cssTick = 8; el.style.setProperty('--ln-beam', cssTint(col)); }
  }
  function curTan(t) {
    const base = WIDTHS[beamSet.width] || WIDTHS.normal;
    return beamSet.pulse && !reduced ? base * (1 + 0.07 * Math.sin(t * 2.4)) : base;
  }
  function beamPower(t) { return beamSet.pulse ? 0.8 + 0.22 * Math.sin(t * 2.4) : 1; }
  function onEscCapture(e) {
    if (e.key === 'Escape' && cz.isOpen) { e.stopImmediatePropagation(); e.preventDefault(); cz.close(); }
  }

  closeBtn.addEventListener('click', () => { if (onClose) onClose(); });
  $('.ln-down').addEventListener('click', () => { if (onClose) onClose(); });
  $('.ln-start').addEventListener('click', () => { ui('click'); startNight(); });
  $('.ln-again').addEventListener('click', () => { ui('click'); startNight(); });

  let best = 0;
  try { best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (e) { /* ignore */ }
  bestEl.textContent = best;

  // ---------- state ----------
  let isOpen = false, world = null, glr = null, canvas = null, killTimer = 0, failed = false;
  let mode = 'intro';
  let simT = 0, nightT = 0, score = 0, streak = 0, backCount = 0, spawnT = 0, nightDone = false, endShown = false;
  let dawn = 0, dawnTarget = 0, fogD = 0.0042;
  const ships = [];
  const aim = { yaw: 0, logR: Math.log(240), tYaw: 0, tLogR: Math.log(240), mode: 'auto', lastYaw: 0, speed: 0 };
  const cam = { yaw: 0, pitch: -0.1 };
  const ptr = { x: 0, y: 0, has: false };
  const keys = new Set();
  let drag = null;
  let pr = 1, frameAcc = 0, frameN = 0;
  let toastTimer = 0, hintTimer = 0, firstSave = false, introDecorT = 0, bestAtStart = 0;

  // ---------- marks (progress rings + off-screen chevrons) ----------
  const ringPool = [], chevPool = [];
  for (let i = 0; i < 6; i++) {
    const r = document.createElement('div');
    r.className = 'ln-ring';
    r.innerHTML = '<svg viewBox="0 0 54 54" width="54" height="54"><circle class="bg" cx="27" cy="27" r="20"/><circle class="fg" cx="27" cy="27" r="20" stroke-dasharray="125.66" stroke-dashoffset="125.66" transform="rotate(-90 27 27)"/></svg>';
    marks.appendChild(r); ringPool.push({ el: r, fg: r.querySelector('.fg') });
    const c = document.createElement('div');
    c.className = 'ln-chev'; c.innerHTML = CHEV_SVG;
    marks.appendChild(c); chevPool.push(c);
  }

  // ---------- helpers ----------
  function toast(text, sad = false) {
    toastEl.textContent = text;
    toastEl.classList.toggle('sad', sad);
    toastEl.classList.remove('on');
    void toastEl.offsetWidth;
    toastEl.classList.add('on');
    toastTimer = 2.2;
  }
  function hint(text, dur = 6) { hintEl.textContent = text; hintEl.classList.add('on'); hintTimer = dur; }
  function setScore(v, pop) {
    score = v;
    nEl.textContent = v;
    nEl.setAttribute('aria-label', 'Ships home: ' + v);
    if (pop) { nEl.classList.remove('pop'); void nEl.offsetWidth; nEl.classList.add('pop'); setTimeout(() => nEl.classList.remove('pop'), 360); }
    if (v > best) {
      best = v; bestEl.textContent = best;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* ignore */ }
    }
  }
  function clockText(tt) {
    const mins = Math.floor(60 + (tt / NIGHT) * 300); // 1:00 am .. 6:00 am
    const h = Math.floor(mins / 60), m = mins % 60;
    return `${h}:${String(m).padStart(2, '0')} am`;
  }

  // ---------- world lifecycle ----------
  function genReefs() {
    const base = [-0.86, -0.3, 0.3, 0.86];
    return base.map((y) => ({ yaw: y + (Math.random() - 0.5) * 0.18, range: 125 + Math.random() * 85, rad: 18 + Math.random() * 8 }));
  }
  function build() {
    try {
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      stage.appendChild(canvas);
      glr = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
      glr.toneMapping = THREE.ACESFilmicToneMapping;
      glr.toneMappingExposure = 1.0;
      glr.outputColorSpace = THREE.SRGBColorSpace;
      glr.setClearColor(0x02050a, 1);
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail(); });
      world = buildWorld({ renderer: glr, low, seed: (Math.random() * 1e9) | 0 });
      world.setReefs(genReefs());
      fx = createBeamFx(world, { low });
      pr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.5);
      resize();
      failed = false;
      failEl.classList.remove('on');
    } catch (e) {
      console.warn('[lantern] could not start WebGL', e);
      fail();
    }
  }
  function fail() {
    failed = true;
    failEl.classList.add('on');
    introCard.classList.remove('on');
    endCard.classList.remove('on');
  }
  function destroy() {
    killTimer = 0;
    for (const s of ships) { world && world.scene.remove(s.group); disposeShip(s); }
    ships.length = 0;
    try { fx && fx.dispose(); } catch (e) { /* ignore */ }
    fx = null;
    try { world && world.dispose(); } catch (e) { /* ignore */ }
    try { if (glr) { glr.dispose(); glr.forceContextLoss(); } } catch (e) { /* ignore */ }
    if (canvas) canvas.remove();
    world = null; glr = null; canvas = null;
  }
  function resize() {
    if (!world) return;
    const w = Math.max(1, el.clientWidth || innerWidth), h = Math.max(1, el.clientHeight || innerHeight);
    world.resize(w, h, pr);
    if (fx) fx.resize(pr);
    const asp = w / h;
    world.camera.fov = clamp(50 + (1.2 - asp) * 22, 48, 68);
    world.camera.updateProjectionMatrix();
  }

  // ---------- ships ----------
  function spawn(type, opts = {}) {
    if (!world) return null;
    const reefs = world.reefs;
    let reef = opts.reef;
    if (!reef) {
      // prefer a reef nobody is currently heading for
      const busy = new Map(reefs.map((r) => [r, 0]));
      for (const s of ships) if (s.state === 'in' && s.reef) busy.set(s.reef, busy.get(s.reef) + 1);
      const sorted = [...reefs].sort((a, b) => busy.get(a) - busy.get(b) + (Math.random() - 0.5) * 0.9);
      reef = sorted[0];
    }
    const yaw = opts.yaw != null ? opts.yaw : clamp(reef.yaw + (Math.random() - 0.5) * 0.55, -YAW_MAX - 0.1, YAW_MAX + 0.1);
    const range = opts.range || SPAWN_R;
    const d = bearingDir(yaw);
    const desc = makeShip(type, Math.random);
    const s = Object.assign(desc, {
      pos: new THREE.Vector3(d.x * range, 0, d.z * range), reef, state: opts.state || 'in', hold: 0, t: 0, st: 0,
      bob: Math.random() * 6.28, flash: 0, sadT: 0, vis: 0,
    });
    const tgt = new THREE.Vector3(reef.c.x + (Math.random() - 0.5) * reef.rad * 0.6, 0, reef.c.z + (Math.random() - 0.5) * reef.rad * 0.6);
    s.target = tgt;
    s.heading = Math.atan2(tgt.z - s.pos.z, tgt.x - s.pos.x);
    if (s.state === 'idle') {
      // decorative: drift across, never in trouble
      s.heading = Math.atan2(d.z, d.x) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      s.tHeading = s.heading;
    } else s.tHeading = s.heading;
    s.v = s.speed * (opts.speedMul || 1);
    s.v0 = s.v;
    for (const m of s.mats) world.fogPatch(m);
    s.group.position.copy(s.pos);
    s.group.rotation.y = -s.heading;
    world.scene.add(s.group);
    ships.push(s);
    return s;
  }
  function removeShip(s) {
    const i = ships.indexOf(s);
    if (i >= 0) ships.splice(i, 1);
    world && world.scene.remove(s.group);
    disposeShip(s);
  }
  function screenPan(p) {
    if (!world) return 0;
    const v = p.clone().project(world.camera);
    return clamp(v.x, -1, 1) * (v.z > 1 ? -1 : 1);
  }
  function saveShip(s) {
    s.state = 'home'; s.st = 0; s.flash = 1.4; s.hold = 0;
    // safe water: tangential, away from the reef, slightly outward
    const out = new THREE.Vector3(s.pos.x, 0, s.pos.z).normalize();
    const tan = new THREE.Vector3(-out.z, 0, out.x);
    const toReef = new THREE.Vector3().subVectors(s.reef.c, s.pos);
    const side = tan.dot(toReef) > 0 ? -1 : 1;
    const dir = tan.multiplyScalar(side).addScaledVector(out, 0.55).normalize();
    s.tHeading = Math.atan2(dir.z, dir.x);
    s.v0 = s.speed * 1.35;
    if (mode === 'play') {
      streak++;
      setScore(score + 1, true);
      streakEl.textContent = streak >= 3 ? `${streak} in a row` : '';
      streakEl.classList.toggle('on', streak >= 3);
      toast(streak >= 5 && Math.random() < 0.5 ? `${streak} in a row. Show-off.` : pick(SAVED_LINES[s.type]));
      if (!firstSave) { firstSave = true; hintEl.classList.remove('on'); }
    }
    const pan = screenPan(s.pos), dist = s.pos.length();
    audio.chime(pan);
    audio.horn(s.horn, dist, pan);
  }
  function loseShip(s) {
    s.state = 'back'; s.st = 0; s.sadT = 0; s.hold = 0;
    if (mode === 'play') {
      streak = 0; backCount++;
      streakEl.classList.remove('on');
      toast(pick(LOST_LINES), true);
    }
    audio.sad(screenPan(s.pos));
  }

  const tmpV = new THREE.Vector3(), tmpW = new THREE.Vector3(), lightList = [];
  function updateShips(dt) {
    const bd = world.beamState.dir;
    const camP = world.camera.position;
    lightList.length = 0;
    for (const s of [...ships]) {
      s.t += dt; s.st += dt;
      // steering
      if (s.state === 'in') {
        s.tHeading = Math.atan2(s.target.z - s.pos.z, s.target.x - s.pos.x) + Math.sin(s.t * 0.3 + s.bob) * 0.05;
        s.v = lerp(s.v, s.v0, dt * 0.5);
      } else if (s.state === 'home') {
        s.v = lerp(s.v, s.v0, dt * 0.6);
      } else if (s.state === 'back') {
        s.sadT += dt;
        if (s.sadT < 2.6) s.v = lerp(s.v, s.speed * 0.12, dt * 1.6);
        else {
          const out = Math.atan2(s.pos.z, s.pos.x);
          s.tHeading = out; s.v = lerp(s.v, s.speed * 0.9, dt * 0.5);
        }
      }
      const turn = (s.type === 'freighter' ? 0.22 : 0.55) * dt;
      s.heading += clamp(angDiff(s.heading, s.tHeading), -turn, turn);
      s.pos.x += Math.cos(s.heading) * s.v * dt;
      s.pos.z += Math.sin(s.heading) * s.v * dt;
      const bobA = s.type === 'freighter' ? 0.25 : 0.6;
      s.group.position.set(s.pos.x, Math.sin(s.t * 1.1 + s.bob) * bobA * 0.5, s.pos.z);
      s.group.rotation.set(Math.sin(s.t * 0.9 + s.bob) * 0.04 * bobA, -s.heading, Math.sin(s.t * 0.7 + s.bob * 2) * 0.03 * bobA, 'YXZ');
      const range = Math.hypot(s.pos.x, s.pos.z);

      // spotting
      if (s.state === 'in' && mode !== 'intro') {
        tmpV.set(s.pos.x, s.mastH * 0.3, s.pos.z).sub(LAMP);
        const dist = tmpV.length(); tmpV.divideScalar(dist);
        const ang = Math.acos(clamp(tmpV.dot(bd), -1, 1));
        const thr = (WIDTHS[beamSet.width] || BEAM_TAN) * 1.2 + Math.atan(s.L * 0.42 / dist) + (touchy ? 0.012 : 0);
        if (ang < thr && range < SPAWN_R - 30 && world.U.uBeamOn.value > 0.5) {
          s.hold += dt;
          if (s.hold >= s.holdT) saveShip(s);
        } else s.hold = Math.max(0, s.hold - dt * 1.6);
        if (s.state === 'in') {
          const dr = Math.hypot(s.pos.x - s.reef.c.x, s.pos.z - s.reef.c.z);
          s.danger = dr;
          if (dr < s.reef.rad * 0.55 + s.L * 0.4 + 5) loseShip(s);
        }
      }
      if ((s.state === 'home' || s.state === 'back' || s.state === 'idle') && (range > GONE_R || s.st > 90)) { removeShip(s); continue; }
      if (s.state === 'in' && mode === 'intro') s.state = 'idle';

      // lights
      const camDist = tmpW.copy(s.group.position).sub(camP).length();
      const fogVis = Math.exp(-Math.pow(fogD * camDist, 2) * 0.45);
      const hx = Math.cos(s.heading), hz = Math.sin(s.heading);
      const vx = camP.x - s.pos.x, vz = camP.z - s.pos.z;
      const rel = Math.atan2(vx * -hz + vz * hx, vx * hx + vz * hz); // + = starboard side
      s.flash = Math.max(0, s.flash - dt);
      const flashOn = s.flash > 0 && Math.sin(s.flash * 26) > -0.2;
      const sad = s.state === 'back' && s.sadT < 2.6;
      const sadBlink = sad ? (Math.sin(s.sadT * Math.PI * 2 / 0.85) > 0 ? 1 : 0.15) : 0;
      for (const l of s.lights) {
        let sec = 1;
        if (l.kind === 'port') sec = smooth(0.15, -0.05, rel) * smooth(-2.1, -1.85, rel);
        else if (l.kind === 'stbd') sec = smooth(-0.15, 0.05, rel) * smooth(2.1, 1.85, rel);
        else if (l.kind === 'stern') sec = smooth(1.85, 2.1, Math.abs(rel));
        else if (l.kind === 'mast') sec = smooth(2.1, 1.85, Math.abs(rel));
        const m = l.s.material;
        if (sad && (l.kind === 'mast' || l.kind === 'win' || l.kind === 'deck')) {
          m.color.copy(LIGHT.amber).multiplyScalar(sadBlink * fogVis * 1.2);
        } else {
          const flicker = 0.92 + 0.08 * Math.sin(s.t * 13 + l.ph) * Math.sin(s.t * 7.3 + l.ph * 2);
          m.color.copy(l.base).multiplyScalar(sec * fogVis * flicker);
          if (flashOn) m.color.setRGB(m.color.r * 0.4 + 5 * fogVis, m.color.g * 0.4 + 4.6 * fogVis, m.color.b * 0.4 + 3.6 * fogVis);
        }
        const sz = Math.max(l.size, camDist * (low ? 0.012 : 0.0105)) * (flashOn ? 1.6 : 1);
        l.s.scale.setScalar(sz);
        if (l.refl && sec > 0.05 && fogVis > 0.02) {
          l.s.getWorldPosition(tmpW);
          const c = m.color;
          lightList.push({ pos: tmpW.clone(), col: c.clone(), w: (s.type === 'freighter' ? 0.09 : 0.06) * (0.3 + 0.7 * sec), d: camDist });
        }
      }
      s.vis = fogVis;
    }
    lightList.sort((a, b) => a.d - b.d);
    world.setLights(lightList.slice(0, 12));
  }

  // ---------- marks ----------
  const proj = new THREE.Vector3();
  function updateMarks() {
    const W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight;
    let ri = 0, ci = 0;
    if (mode !== 'intro' && world) {
      for (const s of ships) {
        if (s.state !== 'in') continue;
        proj.set(s.pos.x, s.mastH * 0.55 + 2, s.pos.z).project(world.camera);
        const behind = proj.z > 1;
        const range = Math.hypot(s.pos.x, s.pos.z);
        const inView = !behind && Math.abs(proj.x) < 0.94 && Math.abs(proj.y) < 0.94;
        if (inView && s.hold > 0.02 && ri < ringPool.length) {
          const r = ringPool[ri++];
          r.el.classList.add('on');
          r.el.style.transform = `translate(${((proj.x + 1) / 2 * W).toFixed(1)}px,${((1 - proj.y) / 2 * H).toFixed(1)}px)`;
          r.fg.setAttribute('stroke-dashoffset', (125.66 * (1 - clamp(s.hold / s.holdT, 0, 1))).toFixed(1));
        } else if (!inView && range < SPAWN_R - 40 && ci < chevPool.length) {
          const c = chevPool[ci++];
          let x = proj.x, y = proj.y;
          if (behind) { x = -x; y = -y; }
          const left = x < 0;
          const px = left ? 22 : W - 22;
          const py = clamp((1 - clamp(y, -0.9, 0.9)) / 2 * H, 90, H - 60);
          c.classList.add('on');
          c.classList.toggle('urgent', (s.danger || 999) < s.reef.rad + 70);
          c.style.transform = `translate(${px}px,${py.toFixed(1)}px) rotate(${left ? 180 : 0}deg)`;
        }
      }
    }
    for (; ri < ringPool.length; ri++) ringPool[ri].el.classList.remove('on');
    for (; ci < chevPool.length; ci++) chevPool[ci].classList.remove('on', 'urgent');
  }

  // ---------- game flow ----------
  function pickType() {
    const r = Math.random();
    const hasFreighter = ships.some((s) => s.type === 'freighter' && s.state === 'in');
    if (nightT > 55 && !hasFreighter && r < 0.17) return 'freighter';
    if (nightT > 18 && r < 0.45) return 'trawler';
    return Math.random() < 0.55 ? 'skiff' : 'sail';
  }
  function startNight() {
    if (failed) return;
    if (cz.isOpen) cz.close(true);
    try { sound && sound.ensure && sound.ensure(); } catch (e) { /* ignore */ }
    audio.start();
    mode = 'play';
    el.classList.remove('ln-intro', 'ln-ended');
    introCard.classList.remove('on');
    endCard.classList.remove('on');
    nightT = 0; streak = 0; backCount = 0; nightDone = false; endShown = false; firstSave = false; bestAtStart = best;
    setScore(0, false);
    streakEl.classList.remove('on');
    dawnTarget = 0;
    for (const s of ships) if (s.state === 'in') s.state = 'idle';
    spawnT = 1.2;
    hint(touchy ? 'Drag to swing the beam. Hold it on a ship.' : 'Hold the beam on a ship until it signals back.', 9);
    if (!touchy) setTimeout(() => { if (isOpen) closeBtn.blur(); }, 0);
  }
  function endNight() {
    mode = 'end';
    endShown = true;
    el.classList.add('ln-ended');
    $('.ln-end-n').textContent = score;
    $('.ln-end-k').textContent = score === 1 ? 'ship home' : 'ships home';
    const newBest = score > 0 && score >= best && score > bestAtStart;
    let line;
    if (score === 0) line = backCount === 0 ? 'A quiet night. Not a ship in sight, apparently.' : 'Nobody came home tonight. They will try again tomorrow.';
    else if (score === 1) line = 'Just the one, but someone is very glad of it.';
    else if (score < 6) line = 'The harbour noticed.';
    else if (score < 12) line = 'The harbour master owes you a coffee.';
    else line = 'Half the fleet owes you breakfast.';
    if (newBest) line += ' A new best.';
    $('.ln-end-line').textContent = line;
    toastEl.classList.remove('on'); toastTimer = 0;
    streakEl.classList.remove('on');
    $('.ln-end-best').textContent = best;
    $('.ln-end-back').textContent = backCount;
    endCard.classList.add('on');
    audio.dawn();
    if (!touchy) setTimeout(() => { const b = $('.ln-again'); if (isOpen && b) b.focus({ preventScroll: true }); }, 400);
  }
  function stepGame(dt) {
    if (mode === 'intro') {
      introDecorT -= dt;
      const idle = ships.filter((s) => s.state === 'idle').length;
      if (introDecorT <= 0 && idle < 2) {
        introDecorT = 7 + Math.random() * 6;
        const r = world.reefs[Math.floor(Math.random() * world.reefs.length)];
        spawn(Math.random() < 0.5 ? 'sail' : 'trawler', { reef: r, yaw: (Math.random() - 0.5) * 1.6, range: 250 + Math.random() * 120, state: 'idle', speedMul: 0.7 });
      }
      return;
    }
    if (mode !== 'play') return;
    nightT += dt;
    const ramp = smooth(0, 150, nightT);
    if (!nightDone) {
      spawnT -= dt;
      const inbound = ships.filter((s) => s.state === 'in').length;
      const maxIn = Math.round(lerp(1.6, 5.4, ramp));
      if (spawnT <= 0 && inbound < maxIn) {
        spawn(pickType(), { speedMul: lerp(1, 1.45, ramp) * (0.9 + Math.random() * 0.2) });
        spawnT = lerp(8, 3.4, ramp) * (0.8 + Math.random() * 0.45);
      } else if (spawnT <= 0) spawnT = 0.8;
      if (nightT >= NIGHT) nightDone = true;
    }
    dawnTarget = smooth(DAWN_FROM, NIGHT + 8, nightT);
    if (nightDone && !endShown) {
      const left = ships.some((s) => s.state === 'in');
      if (!left || nightT > NIGHT + 14) {
        for (const s of ships) if (s.state === 'in') s.state = 'idle';
        endNight();
      }
    }
    clockEl.textContent = clockText(Math.min(nightT, NIGHT));
    nightBar.style.width = (clamp(nightT / NIGHT, 0, 1) * 100).toFixed(1) + '%';
  }

  // ---------- input ----------
  function onPointerMove(e) {
    if (cz.isOpen && e.target.closest && e.target.closest('.ln-cz')) return;
    if (e.pointerType === 'mouse' || e.pointerType === 'pen' && !drag) {
      if (e.pointerType === 'mouse') {
        ptr.x = (e.clientX / (el.clientWidth || innerWidth)) * 2 - 1;
        ptr.y = -((e.clientY / (el.clientHeight || innerHeight)) * 2 - 1);
        ptr.has = true;
        aim.mode = 'mouse';
        return;
      }
    }
    if (drag && e.pointerId === drag.id) {
      const W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      aim.mode = 'drag';
      aim.tYaw = clamp(aim.tYaw + dx / W * (W < H ? 1.7 : 2.2), -YAW_MAX, YAW_MAX);
      aim.tLogR = clamp(aim.tLogR - dy / H * 3.2, Math.log(R_MIN), Math.log(R_MAX));
    }
  }
  function onPointerDown(e) {
    if (e.pointerType === 'mouse') return;
    if (e.target.closest && e.target.closest('button,.ln-card,.ln-cz')) return;
    if (cz.isOpen) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (aim.mode === 'auto') { aim.tYaw = aim.yaw; aim.tLogR = aim.logR; }
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }
  function onPointerUp(e) { if (drag && e.pointerId === drag.id) drag = null; }
  function onKey(e) {
    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', 'A', 'D', 'W', 'S'].includes(k)) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (cz.isOpen) { keys.clear(); return; }
      if (e.type === 'keydown') { keys.add(k.toLowerCase()); if (aim.mode === 'auto' || aim.mode === 'mouse') { aim.tYaw = aim.yaw; aim.tLogR = aim.logR; } aim.mode = 'keys'; }
      else keys.delete(k.toLowerCase());
      e.preventDefault();
    }
  }
  function onResize() { resize(); }
  function onVis() { if (document.hidden) { keys.clear(); drag = null; } }
  function listen(on) {
    const f = on ? 'addEventListener' : 'removeEventListener';
    el[f]('pointermove', onPointerMove);
    stage[f]('pointerdown', onPointerDown);
    window[f]('pointerup', onPointerUp);
    window[f]('pointercancel', onPointerUp);
    window[f]('keydown', onEscCapture, true);
    window[f]('keydown', onKey);
    window[f]('keyup', onKey);
    window[f]('resize', onResize);
    document[f]('visibilitychange', onVis);
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function updateAim(dt, t) {
    if (paused) {
      const pitch0 = -Math.atan2(LAMP_H - 0.2, Math.exp(aim.logR));
      world.setBeam(aim.yaw, pitch0, beamPower(t));
      aim.speed = lerp(aim.speed, 0, 1 - Math.exp(-dt * 6));
      return pitch0;
    }
    if (aim.mode === 'auto') {
      aim.tYaw = Math.sin(t * 0.21) * 0.75 + Math.sin(t * 0.07) * 0.25;
      aim.tLogR = Math.log(230 + Math.sin(t * 0.13) * 90);
    } else if (aim.mode === 'mouse' && ptr.has) {
      ndc.set(ptr.x, ptr.y);
      ray.setFromCamera(ndc, world.camera);
      const o = ray.ray.origin, d = ray.ray.direction;
      if (d.y < -0.002) {
        const tt = -o.y / d.y;
        const x = o.x + d.x * tt, z = o.z + d.z * tt;
        aim.tYaw = clamp(Math.atan2(x, -z), -YAW_MAX, YAW_MAX);
        aim.tLogR = clamp(Math.log(Math.hypot(x, z)), Math.log(R_MIN), Math.log(R_MAX));
      } else {
        aim.tYaw = clamp(Math.atan2(d.x, -d.z), -YAW_MAX, YAW_MAX);
        aim.tLogR = Math.log(R_MAX);
      }
    } else if (aim.mode === 'keys') {
      const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      const ky = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
      aim.tYaw = clamp(aim.tYaw + kx * 1.0 * dt, -YAW_MAX, YAW_MAX);
      aim.tLogR = clamp(aim.tLogR + ky * 1.1 * dt, Math.log(R_MIN), Math.log(R_MAX));
    }
    // the lamp is heavy: ease toward the target
    const k = 1 - Math.exp(-dt * (aim.mode === 'auto' ? 2 : 8));
    const prevYaw = aim.yaw, prevR = aim.logR;
    aim.yaw += (aim.tYaw - aim.yaw) * k;
    aim.logR += (aim.tLogR - aim.logR) * k;
    const sp = (Math.abs(aim.yaw - prevYaw) + Math.abs(aim.logR - prevR) * 0.3) / Math.max(dt, 1e-3);
    aim.speed = lerp(aim.speed, sp, 1 - Math.exp(-dt * 6));
    const range = Math.exp(aim.logR);
    const pitch = -Math.atan2(LAMP_H - 0.2, range);
    world.setBeam(aim.yaw, pitch, beamPower(t));
    return pitch;
  }
  function updateCamera(dt, t, beamPitch) {
    const W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight;
    const portrait = W < H;
    const follow = aim.mode === 'mouse' ? 0.45 : portrait ? 0.84 : 0.55;
    const k = 1 - Math.exp(-dt * (aim.mode === 'mouse' ? 1.6 : 2.4));
    cam.yaw += (aim.yaw * follow - cam.yaw) * k;
    // a bottom sheet covers the lower screen on phones: look further down so the beam's pool sits above it
    const basePitch = (portrait ? -0.2 : -0.1) - (portrait && cz.isOpen ? 0.3 : 0);
    const tp = basePitch + (beamPitch + 0.2) * 0.35;
    cam.pitch += (tp - cam.pitch) * (1 - Math.exp(-dt * 1.5));
    const sw = reduced ? 0 : 1;
    const c = world.camera;
    const fx = Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    // stand just behind and beside the lens, so the shaft is seen in perspective
    const rx = -fz, rz = fx; // right of the view
    const side = portrait ? 2.4 : 3.6;
    c.position.set(LAMP.x - fx * 1.6 + rx * side + Math.sin(t * 0.31) * 0.05 * sw, LAMP_H + 3.4 + Math.sin(t * 0.43) * 0.04 * sw, LAMP.z - fz * 1.6 + rz * side);
    c.rotation.order = 'YXZ';
    c.rotation.y = -cam.yaw + Math.sin(t * 0.17) * 0.004 * sw;
    c.rotation.x = cam.pitch + Math.sin(t * 0.23 + 1) * 0.004 * sw;
    c.rotation.z = Math.sin(t * 0.19) * 0.006 * sw;
    c.updateMatrixWorld();
  }

  function simulate(dt, t) {
    simT = t;
    applyLook(t);
    if (paused) {
      // the night holds its breath: ships, clock and fog stay put; the beam still shows off
      const bp = updateAim(dt, t);
      updateCamera(dt, t, bp);
      updateShips(0);
      if (fx) fx.update(dt, { camYaw: cam.yaw, dawn, fogD });
      audio.update(dt, { beamSpeed: 0, fog: fogD, dawn });
      return;
    }
    stepGame(dt);
    const beamPitch = updateAim(dt, t);
    updateCamera(dt, t, beamPitch);
    // atmosphere: fog breathes in slow waves, dawn creeps in at the end
    const ramp = mode === 'play' ? smooth(0, 150, nightT) : 0;
    const wave = mode === 'play' ? (0.5 + 0.5 * Math.sin(nightT * 2 * Math.PI / 50 - 1.4)) * (0.65 + 0.35 * Math.sin(nightT * 2 * Math.PI / 21)) : 0.35;
    const tFog = (0.0033 + 0.0007 * ramp + 0.0022 * wave) * (1 - 0.4 * dawn);
    fogD += (tFog - fogD) * (1 - Math.exp(-dt * 0.8));
    dawn += (dawnTarget - dawn) * (1 - Math.exp(-dt * (dawnTarget < dawn ? 1.2 : 0.6)));
    world.setAtmos({ fogD, dawn });
    updateShips(dt);
    if (fx) fx.update(dt, { camYaw: cam.yaw, dawn, fogD });
    audio.update(dt, { beamSpeed: aim.speed, fog: fogD, dawn });
    // ui timers
    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) toastEl.classList.remove('on'); }
    if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) hintEl.classList.remove('on'); }
  }

  function adapt(dt) {
    if (auto || pr <= 0.75) return;
    frameAcc += dt; frameN++;
    if (frameN >= 90) {
      const avg = frameAcc / frameN;
      frameAcc = 0; frameN = 0;
      if (avg > 1 / 38) { pr = Math.max(0.75, pr - 0.25); resize(); }
    }
  }

  // ---------- panel API ----------
  function open() {
    if (isOpen) return;
    isOpen = true;
    if (killTimer) { clearTimeout(killTimer); killTimer = 0; }
    if (!world) build();
    el.classList.add('open');
    // every visit starts at the intro card
    mode = 'intro';
    el.classList.add('ln-intro');
    el.classList.remove('ln-ended');
    endCard.classList.remove('on');
    if (!failed) introCard.classList.add('on');
    aim.mode = 'auto';
    dawnTarget = 0; dawn = 0; nightT = 0;
    for (const s of ships) if (s.state === 'in') s.state = 'idle';
    introDecorT = 0.3;
    frameAcc = 0; frameN = 0;
    try { sound && sound.ensure && sound.ensure(); } catch (e) { /* ignore */ }
    audio.start();
    listen(true);
    if (world) { resize(); applyLook(tAcc, true); simulate(0.016, simT); }
    if (!touchy) setTimeout(() => { if (isOpen && mode === 'intro') { const b = $('.ln-start'); b && b.focus({ preventScroll: true }); } }, 480);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    cz.close(true);
    el.classList.remove('open');
    listen(false);
    keys.clear(); drag = null;
    audio.stop();
    toastEl.classList.remove('on'); hintEl.classList.remove('on');
    if (killTimer) clearTimeout(killTimer);
    killTimer = setTimeout(destroy, 650);
  }
  let tAcc = 0;
  function update(dt, t) {
    if (!isOpen || !world || failed) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    dt = Math.min(Math.max(dt || 0, 0), 0.05);
    tAcc += dt;
    simulate(dt, tAcc);
    updateMarks();
    adapt(dt);
    try { world.render(tAcc); } catch (e) { console.warn('[lantern] render failed', e); fail(); }
  }

  const api = {
    el, open, close, update, fullscreen: true,
    get isOpen() { return isOpen; },
    // test hooks (no effect on normal use)
    __test: {
      get state() { return { mode, score, streak, best, backCount, nightT, fogD, dawn, ships: ships.map((s) => ({ type: s.type, state: s.state, hold: s.hold, x: s.pos.x, z: s.pos.z, yaw: Math.atan2(s.pos.x, -s.pos.z), range: Math.hypot(s.pos.x, s.pos.z) })), aim: { yaw: aim.yaw, range: Math.exp(aim.logR), mode: aim.mode }, pr }; },
      start: startNight,
      spawn: (type, yaw, range, state, reefI) => { const s = spawn(type, { yaw, range, state, reef: reefI != null && world ? world.reefs[reefI] : undefined }); return !!s; },
      aimAt: (yaw, range) => { aim.mode = 'keys'; aim.tYaw = yaw; aim.tLogR = Math.log(range); },
      aimAtShip: (i) => { const s = ships.filter((q) => q.state === 'in')[i || 0]; if (!s) return false; aim.mode = 'keys'; aim.tYaw = Math.atan2(s.pos.x, -s.pos.z); aim.tLogR = Math.log(Math.hypot(s.pos.x, s.pos.z)); return true; },
      skip: (sec) => { nightT += sec; },
      clear: () => { for (const s of [...ships]) removeShip(s); },
      setFog: (f) => { fogD = f; },
      get beam() { return { ...beamSet }; },
      get paused() { return paused; },
      get czOpen() { return cz.isOpen; },
      openCz: () => cz.open(czBtn),
      closeCz: () => cz.close(),
      shoot: () => fx && fx.launch(cam.yaw),
      get world() { return world; },
    },
  };
  return api;
}
