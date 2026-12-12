// Lantern gallery: beam customizer. Colour presets, effects, persistence and the drawer UI.
// Settings live in localStorage 'ns-beam' (validated on load; anything odd falls back to defaults).
import * as THREE from 'three';
import { BEAM_TAN } from './lantern-scene.js';

export const BEAM_KEY = 'ns-beam';

export const PRESETS = [
  { id: 'classic', name: 'Classic warm white', col: [1.0, 0.76, 0.48], sw: 'radial-gradient(circle at 35% 30%,#fff6e6,#ffd9a0 55%,#e9a860)' },
  { id: 'sodium', name: 'Sodium amber', col: [1.0, 0.46, 0.08], sw: 'radial-gradient(circle at 35% 30%,#ffe0a8,#ffa22e 55%,#c96a0e)' },
  { id: 'harbor', name: 'Harbor red', col: [1.0, 0.11, 0.07], sw: 'radial-gradient(circle at 35% 30%,#ffb3a6,#ff4433 55%,#b3180f)' },
  { id: 'starboard', name: 'Starboard green', col: [0.14, 1.0, 0.34], sw: 'radial-gradient(circle at 35% 30%,#d2ffd9,#3fe86c 55%,#148a37)' },
  { id: 'arctic', name: 'Arctic blue', col: [0.36, 0.68, 1.0], sw: 'radial-gradient(circle at 35% 30%,#eef7ff,#8cc6ff 55%,#3a78c9)' },
  { id: 'aurora', name: 'Aurora', sw: 'conic-gradient(from 200deg,#3cf08f,#22d3d8,#8a5cff,#3cf08f)' },
  { id: 'uv', name: 'Ultraviolet', col: [0.48, 0.16, 1.0], sw: 'radial-gradient(circle at 35% 30%,#e3d1ff,#9550ff 55%,#4b1bb0)' },
  { id: 'rainbow', name: 'Rainbow', sw: 'conic-gradient(#ff4d4d,#ffb340,#f5f05a,#4de08a,#4dc3ff,#8a6bff,#ff5cc8,#ff4d4d)' },
];
const PRESET_IDS = PRESETS.map((p) => p.id).concat('custom');
export const WIDTHS = { narrow: BEAM_TAN * 0.74, normal: BEAM_TAN, wide: BEAM_TAN * 1.36 };

export const DEFAULTS = Object.freeze({ preset: 'classic', hue: 32, bright: 1, stars: false, shoot: false, width: 'normal', pulse: false });

export function validate(o) {
  const d = { ...DEFAULTS };
  if (!o || typeof o !== 'object') return d;
  if (PRESET_IDS.includes(o.preset)) d.preset = o.preset;
  if (Number.isFinite(o.hue)) d.hue = Math.min(360, Math.max(0, o.hue));
  if (Number.isFinite(o.bright)) d.bright = Math.min(1.5, Math.max(0.5, o.bright));
  for (const k of ['stars', 'shoot', 'pulse']) if (typeof o[k] === 'boolean') d[k] = o[k];
  if (o.width in WIDTHS) d.width = o.width;
  return d;
}
export function loadBeam() {
  try { const raw = localStorage.getItem(BEAM_KEY); return validate(raw ? JSON.parse(raw) : null); } catch (e) { return { ...DEFAULTS }; }
}
export function saveBeam(s) {
  try { localStorage.setItem(BEAM_KEY, JSON.stringify(validate(s))); } catch (e) { /* ignore */ }
}

// ---------- colour ----------
const AURORA = [[0.16, 1.0, 0.5], [0.08, 0.82, 0.95], [0.6, 0.26, 1.0], [0.08, 0.82, 0.95]];
function hueRGB(h, out) { // h 0..1 -> saturated rgb, same as the shader
  const f = (o) => Math.min(1, Math.max(0, Math.abs(((h + o) % 1 + 1) % 1 * 6 - 3) - 1));
  return out.set(f(0), f(2 / 3), f(1 / 3));
}
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
// dim, saturated colours (red, violet) get a lift so they still read as a lighthouse
function evenOut(c) { const g = Math.min(1.75, Math.max(1, Math.sqrt(0.62 / Math.max(lum(c), 0.05)))); return c.multiplyScalar(g); }

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
// returns { col, rainbow, gain } for time t (seconds)
export function beamColor(s, t, out = new THREE.Color()) {
  let rainbow = 0, gain = 1;
  const p = PRESETS.find((q) => q.id === s.preset);
  if (s.preset === 'aurora') {
    const x = (t / 6.5) % AURORA.length, i = Math.floor(x), f = x - i;
    const k = f * f * (3 - 2 * f);
    tmpA.fromArray(AURORA[i]); tmpB.fromArray(AURORA[(i + 1) % AURORA.length]);
    out.copy(tmpA).lerp(tmpB, k);
    evenOut(out);
  } else if (s.preset === 'rainbow') {
    rainbow = 1;
    hueRGB(-t * 0.12, out).multiplyScalar(0.82).addScalar(0.18);
    gain = 1.12;
    out.multiplyScalar(gain);
  } else if (s.preset === 'custom') {
    hueRGB(s.hue / 360, out).multiplyScalar(0.84).addScalar(0.16);
    evenOut(out);
  } else out.fromArray(p ? p.col : PRESETS[0].col);
  if (s.preset !== 'aurora' && s.preset !== 'rainbow' && s.preset !== 'custom') evenOut(out);
  out.multiplyScalar(s.bright);
  return { col: out, rainbow, gain: gain * s.bright };
}
// a light CSS colour for rings and chevrons: the beam colour, lifted toward white so it reads on dark water
export function cssTint(col, lift = 0.42) {
  const m = Math.max(col.r, col.g, col.b, 1e-3);
  const ch = (v) => { const l = v / m; const sr = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; return Math.round((sr * (1 - lift) + lift) * 255); };
  return `rgb(${ch(col.r)},${ch(col.g)},${ch(col.b)})`;
}

// ---------- UI ----------
export const BEAM_SVG = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7.5 2.5c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5z" fill="currentColor"/><path d="M13.5 10.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z" fill="currentColor" opacity=".75"/></svg>';
const X_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

export const beamCss = `
.panel-lantern .ln-czb{position:absolute;top:calc(max(14px,env(safe-area-inset-top)) + 54px);right:max(14px,3vw);z-index:5;min-height:44px;padding:0 16px 0 13px;
  display:flex;align-items:center;gap:8px;border-radius:999px;cursor:pointer;font:600 14px var(--f-body);color:var(--ink);
  border:1px solid rgba(233,238,242,.2);background:rgba(5,10,15,.42);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
  transition:opacity .4s,border-color .2s,background .2s}
.panel-lantern .ln-czb svg{color:var(--ln-beam,var(--lamp));filter:drop-shadow(0 0 5px var(--ln-beam,rgba(255,183,96,.6)))}
.panel-lantern .ln-czb:hover{border-color:rgba(233,238,242,.45);background:rgba(10,18,26,.6)}
.panel-lantern .ln-czb:focus-visible,.panel-lantern .ln-cz :focus-visible{outline:2px solid var(--lamp);outline-offset:3px}
.panel-lantern.ln-intro .ln-czb,.panel-lantern.ln-czo .ln-czb{opacity:0;pointer-events:none}
.panel-lantern.ln-czo .ln-card,.panel-lantern.ln-czo .ln-hint,.panel-lantern.ln-czo .ln-toast{opacity:0 !important;pointer-events:none !important}
.panel-lantern .ln-cz{position:absolute;z-index:8;box-sizing:border-box;color:var(--ink);display:flex;flex-direction:column;
  top:max(14px,env(safe-area-inset-top));right:max(14px,1.6vw);bottom:max(14px,env(safe-area-inset-bottom));width:348px;
  border-radius:20px;border:1px solid rgba(255,217,160,.14);
  background:linear-gradient(180deg,rgba(9,15,22,.8),rgba(5,9,14,.86));box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.05);
  -webkit-backdrop-filter:blur(14px) saturate(1.15);backdrop-filter:blur(14px) saturate(1.15);
  opacity:0;transform:translateX(24px);pointer-events:none;visibility:hidden;
  transition:opacity .35s,transform .5s cubic-bezier(.2,.8,.2,1),visibility 0s linear .5s}
.panel-lantern .ln-cz.on{opacity:1;transform:none;pointer-events:auto;visibility:visible;transition:opacity .35s,transform .5s cubic-bezier(.2,.8,.2,1),visibility 0s}
.panel-lantern .ln-cz-hd{display:flex;align-items:flex-start;gap:12px;padding:20px 14px 6px 22px}
.panel-lantern .ln-cz-hd h3{margin:6px 0 0;font:800 34px/.9 var(--f-display);letter-spacing:.005em}
.panel-lantern .ln-cz-hd .ln-k{color:var(--ln-beam,var(--lamp))}
.panel-lantern .ln-cz-hd p{margin:8px 0 0;font:400 13px/1.4 var(--f-body);color:var(--dim)}
.panel-lantern .ln-cz-x{margin-left:auto;flex:none;width:44px;height:44px;border-radius:50%;border:1px solid rgba(233,238,242,.18);background:transparent;color:var(--ink);
  display:grid;place-items:center;cursor:pointer}
.panel-lantern .ln-cz-x:hover{border-color:rgba(233,238,242,.45)}
.panel-lantern .ln-cz-body{flex:1;overflow:auto;padding:6px 22px 10px;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin}
.panel-lantern .ln-cz-sec{margin:16px 0 0}
.panel-lantern .ln-cz-lab{display:flex;justify-content:space-between;align-items:baseline;font:500 11px/1 var(--f-mono);letter-spacing:.08em;color:var(--dim);margin:0 0 10px;text-transform:uppercase}
.panel-lantern .ln-cz-lab b{font:600 13px/1 var(--f-body);letter-spacing:0;text-transform:none;color:var(--ink)}
.panel-lantern .ln-sw{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.panel-lantern .ln-sw button{height:52px;border:0;background:transparent;border-radius:14px;cursor:pointer;display:grid;place-items:center;position:relative;padding:0}
.panel-lantern .ln-sw button:hover{background:rgba(233,238,242,.05)}
.panel-lantern .ln-sw i{display:block;width:34px;height:34px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18),0 0 14px -2px var(--g,transparent);transition:transform .25s cubic-bezier(.2,1.6,.4,1)}
.panel-lantern .ln-sw button[aria-checked="true"] i{transform:scale(1.08);box-shadow:0 0 0 2px #050a0f,0 0 0 3.5px var(--ink),0 0 18px var(--g,transparent)}
.panel-lantern .ln-sw .anim i{animation:ln-spin 9s linear infinite}
@keyframes ln-spin{to{transform:rotate(360deg)}}
.panel-lantern .ln-sw .anim[aria-checked="true"] i{animation-duration:5s}
.panel-lantern .ln-rng{display:block;width:100%;height:44px;margin:0;background:transparent;-webkit-appearance:none;appearance:none;cursor:pointer;touch-action:pan-y}
.panel-lantern .ln-rng::-webkit-slider-runnable-track{height:8px;border-radius:8px;background:var(--trk)}
.panel-lantern .ln-rng::-moz-range-track{height:8px;border-radius:8px;background:var(--trk)}
.panel-lantern .ln-rng::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-8px;border-radius:50%;background:var(--thumb,#fff);border:3px solid #f4f7fa;box-shadow:0 2px 10px rgba(0,0,0,.6)}
.panel-lantern .ln-rng::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:var(--thumb,#fff);border:3px solid #f4f7fa;box-shadow:0 2px 10px rgba(0,0,0,.6)}
.panel-lantern .ln-hue{--trk:linear-gradient(90deg,#ff4d4d,#ffb340,#f5f05a,#4de08a,#4dc3ff,#8a6bff,#ff5cc8,#ff4d4d)}
.panel-lantern .ln-bri{--trk:linear-gradient(90deg,rgba(233,238,242,.12),var(--ln-beam,#ffd9a0))}
.panel-lantern .ln-tg{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 0;border:0;border-top:1px solid rgba(233,238,242,.07);background:transparent;color:var(--ink);cursor:pointer;text-align:left}
.panel-lantern .ln-tg:first-of-type{border-top:0}
.panel-lantern .ln-tg span{flex:1;font:600 15px/1.2 var(--f-body)}
.panel-lantern .ln-tg small{display:block;font:400 12.5px/1.3 var(--f-body);color:var(--dim);margin-top:3px}
.panel-lantern .ln-tg em{flex:none;position:relative;width:42px;height:24px;border-radius:24px;background:rgba(233,238,242,.14);transition:background .25s;font-style:normal}
.panel-lantern .ln-tg em::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#cfd7dd;transition:transform .3s cubic-bezier(.2,1.4,.4,1),background .25s}
.panel-lantern .ln-tg[aria-checked="true"] em{background:var(--ln-beam,var(--lamp))}
.panel-lantern .ln-tg[aria-checked="true"] em::after{transform:translateX(18px);background:#0b1118}
.panel-lantern .ln-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:14px;background:rgba(233,238,242,.06)}
.panel-lantern .ln-seg button{min-height:48px;border:0;border-radius:11px;background:transparent;color:var(--dim);cursor:pointer;font:600 14px/1.1 var(--f-body);padding:4px 2px}
.panel-lantern .ln-seg button small{display:block;font:500 10.5px/1.2 var(--f-mono);letter-spacing:.04em;margin-top:3px;opacity:.85}
.panel-lantern .ln-seg button[aria-checked="true"]{background:rgba(233,238,242,.13);color:var(--ink);box-shadow:inset 0 0 0 1px rgba(233,238,242,.14)}
.panel-lantern .ln-seg .hard small{color:#f0a58a}.panel-lantern .ln-seg .easy small{color:#9fe0b4}
.panel-lantern .ln-cz-ft{display:flex;gap:10px;align-items:center;padding:12px 22px 18px;border-top:1px solid rgba(233,238,242,.07)}
.panel-lantern .ln-cz-ft .ln-btn{flex:1}
.panel-lantern .ln-cz-ft .ln-ghost{min-height:48px}
@media (max-width:600px){
  .panel-lantern .ln-czb{top:calc(max(14px,env(safe-area-inset-top)) + 52px);padding:0 14px 0 11px;font-size:13.5px}
  .panel-lantern .ln-cz{left:0;right:0;top:auto;bottom:0;width:auto;max-height:min(58vh,520px);border-radius:22px 22px 0 0;border-bottom:0;
    transform:translateY(40px);padding-bottom:env(safe-area-inset-bottom)}
  .panel-lantern .ln-cz::before{content:"";position:absolute;left:50%;top:8px;width:40px;height:4px;margin-left:-20px;border-radius:4px;background:rgba(233,238,242,.22)}
  .panel-lantern .ln-cz-hd{padding:18px 12px 0 20px;align-items:center}
  .panel-lantern .ln-cz-hd h3{font-size:28px;margin-top:4px}
  .panel-lantern .ln-cz-hd p{display:none}
  .panel-lantern .ln-cz-body{padding:0 20px 8px}
  .panel-lantern .ln-cz-sec{margin-top:12px}
  .panel-lantern .ln-cz-lab{margin-bottom:6px}
  .panel-lantern .ln-sw button{height:48px}
  .panel-lantern .ln-cz-fx{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
  .panel-lantern .ln-tg,.panel-lantern .ln-tg:first-of-type{flex-direction:column;justify-content:center;gap:7px;min-height:66px;padding:8px 4px;border:0;border-radius:13px;
    background:rgba(233,238,242,.06);text-align:center}
  .panel-lantern .ln-tg[aria-checked="true"]{background:rgba(233,238,242,.11)}
  .panel-lantern .ln-tg span{flex:none;font-size:13.5px}
  .panel-lantern .ln-tg small{display:none}
  .panel-lantern .ln-tg em{width:34px;height:20px}
  .panel-lantern .ln-tg em::after{width:14px;height:14px}
  .panel-lantern .ln-tg[aria-checked="true"] em::after{transform:translateX(14px)}
  .panel-lantern .ln-cz-ft{padding:10px 20px 14px}
}
@media (prefers-reduced-motion:reduce){.panel-lantern .ln-sw .anim i{animation:none}}
`;

export function createCustomizer({ settings, onChange, onOpen, onClose, ui }) {
  const s = settings;
  const el = document.createElement('div');
  el.className = 'ln-cz';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Customize light');
  el.innerHTML = `
    <div class="ln-cz-hd"><div><span class="ln-k">The lamp</span><h3>Customize light</h3><p class="ln-cz-sub">Ships wait while you tinker.</p></div>
      <button class="ln-cz-x" type="button" aria-label="Close">${X_SVG}</button></div>
    <div class="ln-cz-body">
      <div class="ln-cz-sec"><div class="ln-cz-lab">Color <b class="ln-cz-name"></b></div>
        <div class="ln-sw" role="radiogroup" aria-label="Color">${PRESETS.map((p) => `<button type="button" role="radio" data-p="${p.id}" aria-label="${p.name}" title="${p.name}" class="${p.id === 'aurora' || p.id === 'rainbow' ? 'anim' : ''}"><i style="background:${p.sw};--g:${p.id === 'rainbow' || p.id === 'aurora' ? 'rgba(160,140,255,.5)' : 'transparent'}"></i></button>`).join('')}</div>
      </div>
      <div class="ln-cz-sec"><div class="ln-cz-lab">Custom hue</div><input class="ln-rng ln-hue" type="range" min="0" max="360" step="1" aria-label="Custom hue"></div>
      <div class="ln-cz-sec"><div class="ln-cz-lab">Brightness <b class="ln-bri-v"></b></div><input class="ln-rng ln-bri" type="range" min="50" max="150" step="1" aria-label="Brightness"></div>
      <div class="ln-cz-sec"><div class="ln-cz-lab">Beam width</div>
        <div class="ln-seg" role="radiogroup" aria-label="Beam width">
          <button type="button" role="radio" data-w="narrow" class="hard">Narrow<small>harder</small></button>
          <button type="button" role="radio" data-w="normal">Standard<small>as built</small></button>
          <button type="button" role="radio" data-w="wide" class="easy">Wide<small>easier</small></button>
        </div></div>
      <div class="ln-cz-sec"><div class="ln-cz-lab">Effects</div><div class="ln-cz-fx">
        <button type="button" class="ln-tg" role="switch" data-t="stars"><span>Stars<small>Glitter drifting in the beam</small></span><em></em></button>
        <button type="button" class="ln-tg" role="switch" data-t="shoot"><span>Shooting stars<small>Now and then, overhead</small></span><em></em></button>
        <button type="button" class="ln-tg" role="switch" data-t="pulse"><span>Pulse<small>The beam breathes, slowly</small></span><em></em></button>
      </div></div>
    </div>
    <div class="ln-cz-ft"><button type="button" class="ln-ghost ln-cz-reset">Reset</button><button type="button" class="ln-btn ln-cz-done">Done</button></div>`;
  const q = (x) => el.querySelector(x);
  const hue = q('.ln-hue'), bri = q('.ln-bri');
  let open = false, opener = null;

  function sync() {
    for (const b of el.querySelectorAll('.ln-sw button')) b.setAttribute('aria-checked', String(b.dataset.p === s.preset));
    const p = PRESETS.find((x) => x.id === s.preset);
    q('.ln-cz-name').textContent = p ? p.name : 'Custom';
    hue.value = String(Math.round(s.hue));
    hue.style.setProperty('--thumb', `hsl(${Math.round(s.hue)},90%,60%)`);
    bri.value = String(Math.round(s.bright * 100));
    q('.ln-bri-v').textContent = Math.round(s.bright * 100) + '%';
    for (const b of el.querySelectorAll('.ln-seg button')) b.setAttribute('aria-checked', String(b.dataset.w === s.width));
    for (const b of el.querySelectorAll('.ln-tg')) b.setAttribute('aria-checked', String(!!s[b.dataset.t]));
  }
  function change(what, sfx = true) {
    sync();
    saveBeam(s);
    onChange && onChange(s, what, sfx);
  }

  el.querySelector('.ln-sw').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    s.preset = b.dataset.p; change('color');
  });
  hue.addEventListener('input', () => { s.hue = +hue.value; s.preset = 'custom'; change('hue'); });
  bri.addEventListener('input', () => { s.bright = +bri.value / 100; change('bright'); });
  el.querySelector('.ln-seg').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    s.width = b.dataset.w; change('width');
  });
  for (const b of el.querySelectorAll('.ln-tg')) b.addEventListener('click', () => { s[b.dataset.t] = !s[b.dataset.t]; change(b.dataset.t); });
  q('.ln-cz-reset').addEventListener('click', () => { Object.assign(s, DEFAULTS); change('reset'); });
  q('.ln-cz-x').addEventListener('click', () => close());
  q('.ln-cz-done').addEventListener('click', () => close());
  // arrow keys move between radio options (and stay out of the game's steering)
  el.addEventListener('keydown', (e) => {
    const grp = e.target.closest && e.target.closest('[role="radiogroup"]');
    if (!grp || !/^Arrow/.test(e.key)) return;
    const bs = [...grp.querySelectorAll('button')], i = bs.indexOf(e.target);
    const n = bs[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length];
    n.focus(); n.click(); e.preventDefault();
  });

  function openIt(from) {
    if (open) return;
    open = true; opener = from || null;
    sync();
    el.classList.add('on');
    ui && ui('open');
    onOpen && onOpen();
    setTimeout(() => { if (!open) return; const b = el.querySelector('.ln-sw [aria-checked="true"]') || q('.ln-cz-x'); b.focus({ preventScroll: true }); }, 60);
  }
  function close(silent) {
    if (!open) return;
    open = false;
    el.classList.remove('on');
    if (!silent) ui && ui('close');
    onClose && onClose();
    if (opener && !silent) { try { opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  sync();
  return { el, open: openIt, close, sync, get isOpen() { return open; } };
}
