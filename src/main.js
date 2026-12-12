import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { buildExterior } from './exterior.js';
import { buildRoom } from './room.js';
import { Sound } from './audio.js';
import { createRadioPanel, css as radioCss } from './radio.js';
import { createTelescopePanel, css as scopeCss } from './telescope.js';
import { createLogbookPanel, css as logCss } from './logbook.js';
import { createLampPanel, css as lampCss } from './lamp.js';
import { createLanternPanel, css as lanternCss } from './lantern.js';
// round 3 modules are delivered by other agents: namespace imports so a missing export is just undefined
import * as computerMod from './computer.js';
import * as cottageMod from './cottage.js';
import { seg, smooth, easeInOut, damp, clamp } from './util.js';

// Final pass: tone mapping + sRGB (what OutputPass does) merged with chromatic fringe, vignette, grain and
// the warm cross-fade, so the whole post chain ends in one full-screen draw instead of two.
class FinalPass extends Pass {
  constructor() {
    super();
    this.uniforms = {
      tDiffuse: { value: null }, toneMappingExposure: { value: 1 },
      uT: { value: 0 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color(1.0, 0.82, 0.6) }, uAsp: { value: 1 },
    };
    this.material = new THREE.RawShaderMaterial({
      uniforms: this.uniforms,
      defines: { ACES_FILMIC_TONE_MAPPING: '', SRGB_TRANSFER: '' },
      vertexShader: `precision highp float;
        uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
        attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float;
        uniform sampler2D tDiffuse; uniform float uT,uFade,uAsp; uniform vec3 uFadeCol; varying vec2 vUv;
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>
        void main(){
          vec2 d=vUv-.5; float r=length(d*vec2(uAsp,1.)/max(uAsp,1.));
          vec2 off=d*.0035*r;
          vec4 c=texture2D(tDiffuse,vUv);
          c.r=texture2D(tDiffuse,vUv+off).r; c.b=texture2D(tDiffuse,vUv-off).b;
          c.rgb=ACESFilmicToneMapping(c.rgb);
          c=sRGBTransferOETF(vec4(c.rgb,1.));
          float v=smoothstep(.95,.25,r); c.rgb*=mix(.5,1.,v);
          float n=fract(sin(dot(vUv*vec2(1123.1,987.7)+fract(uT*7.13),vec2(12.9898,78.233)))*43758.5453);
          c.rgb+=(n-.5)*.032;
          c.rgb=mix(c.rgb,uFadeCol,uFade);
          gl_FragColor=vec4(c.rgb,1.);
        }`,
    });
    this.fsQuad = new FullScreenQuad(this.material);
  }
  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
  dispose() { this.material.dispose(); this.fsQuad.dispose(); }
}

{
  const $ = (s) => document.querySelector(s);
  const html = document.documentElement;
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const lowPower = isTouch || cores <= 4 || /Android|iPhone|iPad/.test(navigator.userAgent);
  const strong = !lowPower && cores >= 8;
  if (isTouch) html.classList.add('touch');

  const style = document.createElement('style');
  style.textContent = [radioCss, scopeCss, logCss, lampCss, lanternCss || '', computerMod.css || ''].join('\n');
  document.head.append(style);

  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  document.body.prepend(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  } catch (e) {
    renderer = null;
  }
  if (!renderer) {
    $('#fallback').classList.add('on');
    $('#loader').classList.add('done');
  } else start();

  function start() {
    // ---------- adaptive resolution ----------
    const basePR = Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.5);
    const LEVELS = [1, 0.85, 0.7, 0.55];
    let level = 0;
    const curPR = () => basePR * LEVELS[level];

    renderer.setPixelRatio(curPR());
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const DISPLAY = '"Big Shoulders Display", Impact, "Arial Narrow", sans-serif';
    const sound = new Sound();
    const ext = buildExterior({ renderer, lowPower, displayFont: DISPLAY });
    const room = buildRoom({ renderer, lowPower, isTouch, sound });
    const EMPTY = {};
    // ---------- scenes: the watch room, and the keeper's cottage (built on the first visit) ----------
    let sceneName = 'room', cottage = null, cottageFailed = false;
    const act = () => (sceneName === 'cottage' && cottage ? cottage : room);
    const toyMap = () => act().toys || EMPTY;

    // fonts for the 3D type
    if (document.fonts && document.fonts.load) {
      document.fonts.load(`900 200px "Big Shoulders Display"`).then(() => ext.refreshText()).catch(() => {});
      document.fonts.ready.then(() => ext.refreshText()).catch(() => {});
    }

    // ---------- composer ----------
    const size = new THREE.Vector2(innerWidth, innerHeight);
    let msaa = strong ? 4 : 0;
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: msaa });
    const composer = new EffectComposer(renderer, rt);
    const renderPass = new RenderPass(ext.scene, ext.camera);
    const outline = new OutlinePass(size.clone(), room.scene, room.camera);
    outline.edgeStrength = 4;
    outline.edgeGlow = 0.9;
    outline.edgeThickness = 2.2;
    outline.pulsePeriod = 2.6;
    outline.visibleEdgeColor.set('#ffcf8a');
    outline.hiddenEdgeColor.set('#3a2610');
    outline.enabled = false;
    const bloom = new UnrealBloomPass(size.clone(), 0.85, 0.6, 0.82);
    // bloom is a soft blur anyway: run its whole mip chain at half the composer resolution
    const bloomSetSize = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => bloomSetSize(Math.max(2, Math.round(w * 0.5)), Math.max(2, Math.round(h * 0.5)));
    const finalPass = new FinalPass();
    composer.addPass(renderPass);
    composer.addPass(outline);
    composer.addPass(bloom);
    composer.addPass(finalPass);

    function setMsaa(n) {
      if (n === msaa) return;
      msaa = n;
      for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = n; t.dispose(); }
    }
    function applyLevel(l) {
      level = l;
      renderer.setPixelRatio(curPR());
      composer.setPixelRatio(curPR());
      renderer.setSize(innerWidth, innerHeight, false);
      composer.setSize(innerWidth, innerHeight);
      setMsaa(strong && level === 0 ? 4 : 0);
    }

    // frame-time governor. Rolling average of the real frame interval; step down fast when slow,
    // step up slowly when comfortably at refresh rate, and back off further each time an upgrade fails.
    const gov = { avg: 16.7, n: 0, lastChange: 0, goodFor: 0, upFails: 0, lastUp: -1e9, locked: false };
    function govReset() { gov.n = 0; gov.goodFor = 0; }
    function governor(ms, nowMs) {
      if (gov.locked) return;
      ms = Math.min(ms, 100); // a single hitch (GC, shader compile) shouldn't swing the average
      gov.avg = gov.n === 0 ? ms : gov.avg + (ms - gov.avg) * 0.06;
      gov.n++;
      if (gov.n < 30) return; // need a settled average
      const since = nowMs - gov.lastChange;
      if (gov.avg > 20 && since > 1200 && level < LEVELS.length - 1) {
        if (nowMs - gov.lastUp < 6000) gov.upFails++; // we just came up and it didn't hold
        gov.lastChange = nowMs;
        applyLevel(level + 1);
        govReset();
        return;
      }
      if (gov.avg < 17.6) gov.goodFor += ms; else gov.goodFor = 0;
      const need = 5000 * (1 + gov.upFails * 2);
      if (level > 0 && gov.goodFor > need && since > 4000) {
        gov.lastChange = gov.lastUp = nowMs;
        applyLevel(level - 1);
        govReset();
      }
    }

    // ---------- panels ----------
    const panelsEl = $('#panels');
    let activeKey = null;
    const closeActive = () => closePanel();
    const panels = {
      telescope: createTelescopePanel({ sound, onClose: closeActive }),
      radio: createRadioPanel({ sound, onClose: closeActive }),
      logbook: createLogbookPanel({ sound, onClose: closeActive }),
      lamp: createLampPanel({ sound, onClose: closeActive, room }),
    };
    try {
      const lp = typeof createLanternPanel === 'function' ? createLanternPanel({ sound, onClose: closeActive, renderer }) : null;
      if (lp && lp.el) panels.lantern = lp;
    } catch (e) { console.warn('lantern panel unavailable', e); }
    try {
      const f = computerMod.createComputerPanel;
      const cp = typeof f === 'function' ? f({ sound, onClose: closeActive }) : null;
      if (cp && cp.el) { if (!('fullscreen' in cp)) cp.fullscreen = true; panels.computer = cp; }
    } catch (e) { console.warn('computer panel unavailable', e); }
    // the telescope is an opaque full-screen sky: nothing behind it needs drawing
    try { if (!('fullscreen' in panels.telescope)) panels.telescope.fullscreen = true; } catch {}
    Object.values(panels).forEach((p) => panelsEl.append(p.el));
    const hasLantern = !!panels.lantern;
    const hasComputer = !!panels.computer;
    const PANEL_KEYS = ['telescope', 'radio', 'logbook', 'lamp'];
    if (hasComputer) PANEL_KEYS.push('computer');
    const focusKey = (k) => (k === 'lantern' ? 'stairs' : k);

    // ---------- sound UI ----------
    const sndBtn = $('#snd'), snd2 = $('#snd2');
    function syncSound() {
      sndBtn.setAttribute('aria-pressed', String(sound.on));
      sndBtn.querySelector('span').textContent = sound.on ? 'Sound on' : 'Sound off';
      snd2.style.display = sound.on ? 'none' : '';
    }
    function setSound(v) {
      if (v) sound.ensure();
      sound.setOn(v);
      syncSound();
    }
    sndBtn.addEventListener('click', () => setSound(!sound.on));
    snd2.addEventListener('click', () => setSound(true));
    // honour a remembered "on" preference at the first gesture
    const firstGesture = () => {
      window.removeEventListener('pointerdown', firstGesture, true);
      window.removeEventListener('keydown', firstGesture, true);
      if (sound.pref && !sound.on) setSound(true);
    };
    window.addEventListener('pointerdown', firstGesture, true);
    window.addEventListener('keydown', firstGesture, true);
    syncSound();

    // ---------- scroll ----------
    let target = 0, prog = 0, maxS = 1;
    const measureScroll = () => { maxS = Math.max(1, document.documentElement.scrollHeight - innerHeight); };
    const readScroll = () => { target = clamp(scrollY / maxS); };
    addEventListener('scroll', readScroll, { passive: true });
    measureScroll();
    readScroll();
    prog = target;

    $('#skip').addEventListener('click', () => {
      sound.ui('whoosh');
      prog = Math.max(prog, 0.835);
      measureScroll();
      scrollTo(0, maxS);
      readScroll();
    });
    $('#home').addEventListener('click', (e) => {
      e.preventDefault();
      if (activeKey) return;
      // from the cottage: straight back to the lighthouse (no fade), then up and out
      if (trans || sceneName !== 'room') {
        if (trans) { const r = trans.resolve; trans = null; sceneFade = 0; roomUI.classList.remove('dim'); r(false); }
        if (sceneName !== 'room') switchScene('room');
      }
      unlockRoom();
      scrollTo(0, 0);
      prog = Math.min(prog, 0.12);
      readScroll();
    });
    $('#leave').addEventListener('click', () => {
      if (activeKey || trans) return;
      if (sceneName === 'cottage') { goScene('room'); return; }
      sound.ui('whoosh');
      unlockRoom();
      measureScroll();
      scrollTo(0, maxS * 0.6);
      readScroll();
    });

    function lockScroll(on) { html.classList.toggle('lock', on); }
    let roomLocked = false;
    function unlockRoom() { roomLocked = false; if (!activeKey) lockScroll(false); }

    // ---------- captions ----------
    const caps = [...document.querySelectorAll('.cap')].map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b, last: -1 }));
    const hero = $('#hero');
    let heroLast = -1;
    function updateCaptions(p) {
      for (const c of caps) {
        const i = smooth(seg(p, c.a, c.a + 0.03)), o = smooth(seg(p, c.b - 0.03, c.b));
        const v = i * (1 - o);
        if (Math.abs(v - c.last) < 0.002) continue;
        c.last = v;
        c.el.style.opacity = v.toFixed(3);
        c.el.style.transform = `translateY(${((1 - i) * 24 - o * 24).toFixed(1)}px)`;
        c.el.style.filter = v < 0.99 ? `blur(${((1 - v) * 6).toFixed(1)}px)` : 'none';
      }
      const h = 1 - smooth(seg(p, 0.015, 0.06));
      if (h === heroLast || (Math.abs(h - heroLast) < 0.002 && h > 0 && h < 1)) return;
      heroLast = h;
      hero.style.opacity = h.toFixed(3);
      hero.style.visibility = h < 0.01 ? 'hidden' : 'visible';
    }

    // ---------- room UI ----------
    const roomUI = $('#roomui'), hint = $('#hint'), objbar = $('#objbar');
    const LABELS_ROOM = { telescope: 'Telescope', radio: 'Radio', logbook: 'Logbook', lamp: 'Signal lamp' };
    if (hasComputer) LABELS_ROOM.computer = 'Use the computer';
    LABELS_ROOM.door = 'Go to the cottage';
    if (hasLantern) LABELS_ROOM.stairs = 'Climb to the lamp';
    const LABELS_COT = { door: 'Back to the lighthouse' };
    const BAR_ROOM = { computer: 'Computer', door: 'Cottage' };
    const ARIA_ROOM = { stairs: 'Climb the stairs to the lamp room', computer: 'Use the keeper\'s computer', door: 'Go through the door to the cottage' };
    const LABELS = () => (sceneName === 'cottage' ? LABELS_COT : LABELS_ROOM);
    const labelOf = (k) => LABELS()[k] || (toyMap()[k] && toyMap()[k].label) || '';
    // each scene keeps its own markers and touch-bar buttons; only the active scene's are shown
    const markerSets = { room: {}, cottage: {} };
    const barSets = { room: [], cottage: [] };
    let markers = markerSets.room;
    function makeMarker(set, k, cls, aria, label) {
      const b = document.createElement('button');
      b.className = cls;
      b.type = 'button';
      b.innerHTML = '<span class="dot"></span><span class="lbl"></span>';
      b.querySelector('.lbl').textContent = label;
      b.setAttribute('aria-label', aria);
      b.addEventListener('click', () => activate(k));
      b.addEventListener('pointerenter', () => setHover(k));
      b.addEventListener('pointerleave', () => setHover(null));
      if (set !== sceneName) b.hidden = true;
      roomUI.append(b);
      markerSets[set][k] = { el: b, x: -1, y: -1, vis: null, label };
      return b;
    }
    function makeBarButton(set, k, text, wide) {
      const ob = document.createElement('button');
      ob.className = wide ? 'pill wide' : 'pill';
      ob.type = 'button';
      ob.textContent = text;
      ob.dataset.key = k;
      ob.addEventListener('click', () => activate(k));
      if (set !== sceneName) ob.hidden = true;
      objbar.append(ob);
      barSets[set].push(ob);
    }
    for (const k of Object.keys(LABELS_ROOM)) {
      makeMarker('room', k, 'marker', ARIA_ROOM[k] || `Open the ${LABELS_ROOM[k].toLowerCase()}`, LABELS_ROOM[k]);
      makeBarButton('room', k, BAR_ROOM[k] || LABELS_ROOM[k], k === 'stairs');
    }
    if (hasLantern) html.classList.add('has-lantern');
    // toys: on touch a faint dot you can tap; on desktop they are found with the cursor
    function makeToyMarkers(set, sc) {
      if (!isTouch || typeof sc.poke !== 'function') return;
      const toys = sc.toys || EMPTY;
      for (const k of Object.keys(toys)) {
        if (k === 'door') continue;
        const l = (toys[k] && toys[k].label) || '';
        makeMarker(set, k, 'marker toy', l || 'Something to poke', l);
      }
    }
    makeToyMarkers('room', room);
    function syncBarHeight() {
      // the hint floats just above the touch bar, whose height depends on the scene
      if (isTouch) roomUI.style.setProperty('--barh', `${objbar.offsetHeight + 16}px`);
    }
    syncBarHeight();
    // floating label for hovered toys (desktop) and briefly after a tap (touch)
    const tipEl = document.createElement('div');
    tipEl.className = 'tip';
    tipEl.setAttribute('aria-hidden', 'true');
    roomUI.append(tipEl);
    let tipKey = null, tipUntil = 0;

    let hovered = null, hintGone = false, roomReady = false;
    function setHover(k) {
      if (k === hovered) return;
      hovered = k;
      for (const [key, m] of Object.entries(markers)) m.el.classList.toggle('hot', key === k);
      const objs = act().objects;
      const obj = k && objs ? objs[k] : null;
      outline.selectedObjects = obj ? [obj] : [];
      canvas.style.cursor = k ? 'pointer' : '';
      if (k && !LABELS()[k] && toyMap()[k]) showTip(k, Infinity);
      else if (tipKey && tipUntil === Infinity) showTip(null);
      if (k) sound.ui('hover');
    }
    function showTip(k, until) {
      tipKey = k;
      tipUntil = until || 0;
      if (k) { tipEl.textContent = labelOf(k); tipEl.classList.add('on'); tipX = -1; tipW = 0; placeTip(); }
      else tipEl.classList.remove('on');
    }
    let hintTimer = 0;
    function dismissHint() { if (!hintGone) { hintGone = true; hint.classList.add('gone'); } }
    function flashHint(text, ms) {
      hint.textContent = text;
      hintGone = false;
      hint.classList.remove('gone');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(dismissHint, ms);
    }

    // anchors are static world points; refresh them only occasionally so we don't clone vectors every frame
    const anchorCache = {};
    function anchorOf(k) {
      let a = anchorCache[k];
      if (a === undefined) {
        try { a = act().anchor(k) || null; } catch { a = null; }
        anchorCache[k] = a;
      }
      return a;
    }
    const proj = new THREE.Vector3();
    function project(k) {
      const a = anchorOf(k);
      if (!a) return false;
      proj.copy(a).project(act().camera);
      return !(proj.z > 1 || Math.abs(proj.x) > 1.05 || Math.abs(proj.y) > 1.05);
    }
    function updateMarkers() {
      const w = innerWidth, h = innerHeight;
      for (const k in markers) {
        const m = markers[k];
        const on = project(k);
        if (on !== m.vis) { m.vis = on; m.el.classList.toggle('off', !on); }
        if (!on) continue;
        const x = Math.round(((proj.x + 1) / 2 * w - 22) * 2) / 2, y = Math.round(((1 - proj.y) / 2 * h - 22) * 2) / 2;
        if (x === m.x && y === m.y) continue;
        m.x = x; m.y = y;
        m.el.style.transform = `translate(${x}px, ${y}px)`;
      }
    }
    let tipX = -1, tipY = -1, tipW = 0;
    function placeTip() {
      if (!tipKey || !project(tipKey)) return;
      // keep the label on screen when its object sits near an edge
      const hw = (tipW || (tipW = tipEl.offsetWidth)) / 2 + 10;
      const x = Math.round(Math.min(innerWidth - hw, Math.max(hw, (proj.x + 1) / 2 * innerWidth))), y = Math.round((1 - proj.y) / 2 * innerHeight);
      if (x === tipX && y === tipY) return;
      tipX = x; tipY = y;
      tipEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -150%)`;
    }

    // ---------- routing ----------
    function activate(k) {
      if (!k || trans) return;
      if (sceneName === 'cottage') {
        if (k === 'door') return goScene('room');
        if (toyMap()[k] || (cottage.objects && cottage.objects[k])) poke(k);
        return;
      }
      if (PANEL_KEYS.includes(k)) return openPanel(k);
      if (k === 'stairs' || k === 'lantern') return hasLantern ? openPanel('lantern') : undefined;
      if (k === 'door') return goScene('cottage');
      if (toyMap()[k] || (room.objects && room.objects[k])) poke(k);
    }
    function poke(k) {
      const sc = act();
      if (activeKey || trans || !roomReady || typeof sc.poke !== 'function') return;
      sound.ensure();
      dismissHint();
      try { sc.poke(k); } catch (e) { console.warn('poke failed', e); }
      shadowBoost = 4;
      if (isTouch || hovered !== k) showTip(k, performance.now() + 1600);
    }

    async function openPanel(k) {
      if (k === 'stairs') k = 'lantern';
      if (activeKey || trans || sceneName !== 'room' || !roomReady || !panels[k]) return;
      activeKey = k;
      sound.ensure();
      sound.ui('open');
      dismissHint();
      setHover(null);
      showTip(null);
      lockScroll(true);
      roomUI.classList.add('dim');
      try { await room.focus(focusKey(k)); } catch {}
      if (activeKey !== k) return;
      if (k === 'radio') room.setRadioOn(true);
      panels[k].open();
      const btn = panels[k].el.querySelector('.panel-close');
      if (btn && !isTouch) setTimeout(() => btn.focus({ preventScroll: true }), 50);
    }
    async function closePanel() {
      if (!activeKey) return;
      const p = panels[activeKey];
      if (p.busy) return;
      const k = activeKey;
      p.close();
      sound.ui('close');
      if (k === 'radio') room.setRadioOn(false);
      activeKey = null;
      try { await room.unfocus(); } catch {}
      if (activeKey) return;
      roomUI.classList.remove('dim');
      if (!roomLocked) lockScroll(false);
      const mk = markers[k === 'lantern' ? 'stairs' : k];
      mk && !isTouch && mk.el.focus({ preventScroll: true });
    }

    // ---------- scene transitions: warm fade out (final pass), switch, fade back in ----------
    const FADE_OUT = 0.6, FADE_IN = 0.6, FADE_HOLD = 0.12;
    const FADE_INTRO = finalPass.uniforms.uFadeCol.value.clone(), FADE_DOOR = new THREE.Color(0.5, 0.3, 0.15);
    let trans = null, sceneFade = 0, cotEnter = 1;
    function ensureCottage() {
      if (cottage) return true;
      if (cottageFailed || typeof cottageMod.buildCottage !== 'function') return false;
      try {
        const c = cottageMod.buildCottage({ renderer, lowPower, isTouch, sound });
        if (!c || !c.scene || !c.camera || typeof c.update !== 'function') throw new Error('cottage: bad scene object');
        cottage = c;
        try { cottage.resize(innerWidth, innerHeight); } catch {}
        try { cottage.update(0, t, 0, { x: 0, y: 0 }); } catch {}
        try { renderer.compile(cottage.scene, cottage.camera); } catch {}
        const toys = cottage.toys || EMPTY;
        makeMarker('cottage', 'door', 'marker', 'Go back to the lighthouse', LABELS_COT.door);
        makeToyMarkers('cottage', cottage);
        // touch bar: the cottage's main toys, then the way back
        Object.keys(toys).filter((k) => k !== 'door').slice(0, 4)
          .forEach((k) => makeBarButton('cottage', k, (toys[k] && toys[k].label) || k, false));
        makeBarButton('cottage', 'door', LABELS_COT.door, true);
        return true;
      } catch (e) {
        console.warn('cottage unavailable', e);
        cottageFailed = true;
        cottage = null;
        return false;
      }
    }
    function switchScene(name) {
      if (name === 'cottage' && !ensureCottage()) name = 'room';
      if (hovered) setHover(null);
      showTip(null);
      sceneName = name;
      for (const k in anchorCache) delete anchorCache[k];
      markers = markerSets[name];
      for (const set of ['room', 'cottage']) {
        for (const k in markerSets[set]) { const m = markerSets[set][k]; m.el.hidden = set !== name; m.x = -1; m.vis = null; }
        for (const b of barSets[set]) b.hidden = set !== name;
      }
      objbar.classList.toggle('two', name === 'cottage');
      syncBarHeight();
      const sc = act();
      outline.renderScene = sc.scene;
      outline.renderCamera = sc.camera;
      outline.selectedObjects = [];
      html.classList.toggle('incottage', name === 'cottage');
      if (name === 'cottage') {
        cotEnter = 0;
        // we left last time while focused on the door: start fresh from the doorway
        try { if (typeof cottage.reset === 'function') cottage.reset(); else cottage.unfocus(); } catch {}
        lockScroll(true);
      } else {
        try { room.unfocus(); } catch {}
        if (!roomLocked && !activeKey) lockScroll(false);
      }
      shadowBoost = 4;
      renderer.shadowMap.needsUpdate = true;
      govReset();
      return name;
    }
    function goScene(name) {
      if (name !== 'room' && name !== 'cottage') return Promise.resolve(false);
      if (name === sceneName && !trans) return Promise.resolve(true);
      if (trans || activeKey || !roomReady) return Promise.resolve(false);
      if (name === 'cottage' && cottageFailed) { showTip('door', performance.now() + 1600); return Promise.resolve(false); }
      sound.ensure();
      sound.ui('whoosh');
      dismissHint();
      setHover(null);
      showTip(null);
      roomUI.classList.add('dim');
      // walk up to the door while the light comes up
      if (name === 'cottage') { try { room.focus('door'); } catch {} }
      else if (cottage && typeof cottage.focus === 'function') { try { cottage.focus('door'); } catch {} }
      return new Promise((resolve) => { trans = { to: name, t: 0, phase: 'out', resolve }; });
    }
    function stepTransition(sdt) {
      if (!trans) return;
      trans.t += sdt;
      if (trans.phase === 'out') {
        sceneFade = smooth(clamp(trans.t / FADE_OUT));
        if (trans.t >= FADE_OUT) { trans.phase = 'hold'; sceneFade = 1; }
      } else if (trans.phase === 'hold') {
        // one frame drawn fully faded, then switch (building the cottage may take a moment: hidden behind the fade)
        const got = switchScene(trans.to);
        trans.ok = got === trans.to;
        trans.phase = 'in';
        trans.t = 0;
        last = performance.now();
      } else {
        sceneFade = 1 - smooth(clamp((trans.t - FADE_HOLD) / FADE_IN));
        if (trans.t >= FADE_HOLD + FADE_IN) {
          sceneFade = 0;
          const r = trans.resolve, ok = trans.ok;
          trans = null;
          roomUI.classList.remove('dim');
          if (ok && sceneName === 'cottage') flashHint('The keeper\'s cottage. Make yourself at home.', 6000);
          r(ok);
        }
      }
    }
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (activeKey) closePanel();
      else if (sceneName === 'cottage' && !trans) goScene('room');
    });

    // ---------- pointer ----------
    const pointer = { x: 0, y: 0 }, sp = { x: 0, y: 0 }, look = { x: 0, y: 0 };
    let down = null, pickPending = false;
    addEventListener('pointermove', (e) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = -((e.clientY / innerHeight) * 2 - 1);
      if (down && e.pointerType !== 'mouse' && inRoom()) {
        const dx = (e.clientX - down.x) / innerWidth;
        look.x = clamp(down.lx - dx * 2.4, -1, 1);
        if (Math.abs(e.clientX - down.x) > 8) down.moved = true;
      }
      // hover raycast is deferred to the frame loop: at most one per frame however fast the mouse moves
      if (e.pointerType === 'mouse') {
        const tg = e.target;
        pickPending = tg === canvas ? 1 : tg && tg.closest && tg.closest('.marker') ? 0 : 2;
      }
    }, { passive: true });
    canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, lx: look.x, moved: false }; });
    addEventListener('pointerup', (e) => {
      const d = down; down = null;
      if (!d || d.moved || !inRoom() || !roomReady || activeKey || trans || e.target !== canvas) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
      const nx = (e.clientX / innerWidth) * 2 - 1, ny = -((e.clientY / innerHeight) * 2 - 1);
      let k = null;
      try { k = act().pick(nx, ny); } catch {}
      if (k) activate(k);
    });

    // ---------- resize ----------
    function resize() {
      const w = innerWidth, h = innerHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      ext.resize(w, h);
      room.resize(w, h);
      if (cottage) { try { cottage.resize(w, h); } catch {} }
      syncBarHeight();
      finalPass.uniforms.uAsp.value = w / h;
      for (const k in anchorCache) delete anchorCache[k];
      for (const k in markers) markers[k].x = -1;
      tipX = -1;
      measureScroll();
      readScroll();
    }
    addEventListener('resize', resize);
    resize();

    // ---------- loop ----------
    let last = performance.now(), t = 0, boomed = false, frames = 0, wasInRoom = false;
    let drawn = 0, mode = 'ext', odd = false, roomDt = 0, shadowBoost = 0, shadowTick = 0, lastRender = 0;
    const inRoom = () => mode === 'room';
    const loader = $('#loader');
    // the room's shadow casters are almost all static: refresh the shadow map at a lower rate unless something moves
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { last = performance.now(); govReset(); }
    });

    function frame(now) {
      requestAnimationFrame(frame);
      const raw = now - last;
      last = now;
      if (document.hidden) return;
      const dt = Math.min(0.05, raw / 1000);
      t += dt;
      // scroll smoothing is exponential in real time, so it glides the same at 30, 60 or 120 fps
      const sdt = Math.min(0.1, raw / 1000);
      prog = damp(prog, target, reduced ? 30 : 3.6, sdt);
      if (Math.abs(prog - target) < 0.00005) prog = target;
      const p = prog;
      sp.x = damp(sp.x, pointer.x, 3, dt);
      sp.y = damp(sp.y, pointer.y, 3, dt);

      const panel = activeKey ? panels[activeKey] : null;
      const panelUp = !!(panel && panel.isOpen);
      const covered = panelUp && !!panel.fullscreen; // opaque panel: draw no 3D at all
      // behind a blurred panel, the room only needs every other frame
      odd = !odd;
      const halfRate = panelUp && !covered;
      const draw = !covered && (!halfRate || odd);

      stepTransition(sdt);
      let fade = 0, beam = 0;
      const inCot = sceneName === 'cottage';
      const nowRoom = p >= 0.91 || inCot;
      mode = nowRoom ? 'room' : 'ext';
      if (!nowRoom) {
        const r = ext.update(p, t, dt, reduced ? { x: 0, y: 0 } : sp);
        beam = r.beam;
        renderPass.scene = ext.scene;
        renderPass.camera = ext.camera;
        outline.enabled = false;
        fade = easeInOut(seg(p, 0.855, 0.91));
        if (p > 0.47 && !boomed) { boomed = true; sound.boom(); }
        if (p < 0.43) boomed = false;
        roomDt = 0;
      } else {
        const enter = seg(p, 0.91, 0.995);
        if (!isTouch) { look.x = damp(look.x, sp.x, 2.5, dt); look.y = damp(look.y, sp.y, 2.5, dt); }
        roomDt += dt;
        const sc = act();
        if (inCot) cotEnter = Math.min(1, cotEnter + dt / 1.8);
        if (draw) {
          try { sc.update(Math.min(roomDt, 0.1), t, inCot ? cotEnter : enter, look); } catch (e) { if (!inCot) throw e; }
          roomDt = 0;
        }
        renderPass.scene = sc.scene;
        renderPass.camera = sc.camera;
        outline.enabled = !!hovered && !activeKey && !trans && outline.selectedObjects.length > 0;
        fade = inCot ? 0 : 1 - smooth(seg(p, 0.91, 0.955));
        beam = 1;
      }
      // room readiness
      const ready = nowRoom && p > 0.975;
      if (ready !== roomReady) {
        roomReady = ready;
        roomUI.classList.toggle('on', ready);
        html.classList.toggle('inroom', ready);
        if (ready) {
          if (isTouch && target > 0.97) { roomLocked = true; lockScroll(true); }
          if (!hintGone) setTimeout(dismissHint, 9000);
        } else { setHover(null); showTip(null); }
      }
      if (nowRoom !== wasInRoom) { wasInRoom = nowRoom; shadowBoost = 2; if (!nowRoom) setHover(null); }
      if (pickPending) {
        const onCanvas = pickPending === 1;
        pickPending = false;
        if (inRoom() && roomReady && !activeKey && !trans && onCanvas) {
          let k = null;
          try { k = act().pick(pointer.x, pointer.y); } catch {}
          setHover(k);
        } else if (hovered) setHover(null);
      }
      if (roomReady && !activeKey && !trans) {
        updateMarkers();
        if (tipKey) { if (now > tipUntil) showTip(null); else placeTip(); }
        if ((frames & 31) === 0) {
          for (const k in anchorCache) delete anchorCache[k];
          // toy labels can change over time (clock, wick): keep touch markers' names current
          const toys = toyMap();
          for (const k in markers) {
            if (LABELS()[k] || !toys[k]) continue;
            const m = markers[k], l = toys[k].label || '';
            if (l && l !== m.label) { m.label = l; m.el.setAttribute('aria-label', l); m.el.querySelector('.lbl').textContent = l; }
          }
          if (inCot) for (const b of barSets.cottage) { const k = b.dataset.key, l = toys[k] && toys[k].label; if (l && b.textContent !== l) b.textContent = l; }
        }
      }

      finalPass.uniforms.uFade.value = Math.max(fade, sceneFade);
      // doorways fade through a deep lamplit amber; the intro keeps its bright cream
      finalPass.uniforms.uFadeCol.value.copy(sceneFade > fade ? FADE_DOOR : FADE_INTRO);
      finalPass.uniforms.uT.value = t;
      bloom.strength = nowRoom ? 0.7 : 0.9;
      updateCaptions(p);
      sound.update(dt, { p, inRoom: nowRoom, beam, panelOpen: !!activeKey });
      if (panel) panel.update(dt, t);

      if (draw) {
        if (nowRoom) {
          // shadows: every frame while something is moving (entering, focus tweens, pokes, lamp), else ~20 Hz
          const busy = shadowBoost > 0 || (!inCot && p < 0.995) || !!activeKey || !!hovered || !!trans || (inCot && cotEnter < 1);
          if (busy || ++shadowTick >= 3) { renderer.shadowMap.needsUpdate = true; shadowTick = 0; }
        }
        composer.render(dt);
        drawn++;
        // only judge frame time when we drew on consecutive frames
        if (!halfRate && lastRender === frames - 1) governor(raw, now);
        lastRender = frames;
      }
      if (shadowBoost > 0 && (frames % 60) === 0) shadowBoost--;
      frames++;
      if (frames === 3) {
        setTimeout(() => loader.classList.add('done'), 250);
      }
    }
    // warm up shaders for both scenes behind the loader
    try { renderer.compile(ext.scene, ext.camera); renderer.compile(room.scene, room.camera); } catch {}
    requestAnimationFrame(frame);
    window.__ns = {
      ext, room, panels, sound, setProg: (v) => { prog = target = v; }, openPanel, closePanel, activate, goScene,
      get cottage() { return cottage; }, get scene() { return sceneName; }, get transitioning() { return !!trans; },
      perf: {
        get level() { return level; }, get pr() { return renderer.getPixelRatio(); }, get avg() { return gov.avg; }, get drawn() { return drawn; },
        lock(l) { gov.locked = l >= 0; if (l >= 0) applyLevel(Math.min(LEVELS.length - 1, l)); else govReset(); },
      },
    };
  }
}

// ---------------------------------------------------------------- installed desktop app: clean window chrome + icon
{
  const drawIcon = () => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#0b1724'); bg.addColorStop(1, '#03070b');
    g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, 240, 240, 56); g.fill();
    const glow = g.createRadialGradient(128, 92, 4, 128, 92, 110); glow.addColorStop(0, 'rgba(255,214,150,.9)'); glow.addColorStop(.25, 'rgba(255,190,110,.35)'); glow.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,220,160,.22)'; g.beginPath(); g.moveTo(128, 92); g.lineTo(250, 60); g.lineTo(250, 124); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(128, 92); g.lineTo(6, 60); g.lineTo(6, 124); g.closePath(); g.fill();
    // tower
    g.fillStyle = '#e9e4da'; g.beginPath(); g.moveTo(110, 112); g.lineTo(146, 112); g.lineTo(156, 214); g.lineTo(100, 214); g.closePath(); g.fill();
    g.fillStyle = '#c9473a'; for (const y of [130, 170]) { g.beginPath(); g.moveTo(110 - (y - 112) * .1, y); g.lineTo(146 + (y - 112) * .1, y); g.lineTo(146 + (y + 18 - 112) * .1, y + 18); g.lineTo(110 - (y + 18 - 112) * .1, y + 18); g.closePath(); g.fill(); }
    g.fillStyle = '#1b2330'; g.fillRect(104, 104, 48, 8); g.beginPath(); g.moveTo(112, 80); g.lineTo(144, 80); g.lineTo(128, 64); g.closePath(); g.fill();
    g.fillStyle = '#fff1d2'; g.fillRect(114, 82, 28, 22);
    g.fillStyle = '#0e1a26'; g.fillRect(70, 214, 116, 16);
    return c.toDataURL('image/png');
  };
  (async () => {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const d = await window.claude.use('desktop');
      if (!d || !d.window) return; // only inside the installed app's own window
      const root = document.documentElement;
      root.classList.add('desk-app');
      try { if ((await d.os.platform()) === 'darwin') root.classList.add('mac-app'); } catch {}
      try { d.app.dock.setIcon(drawIcon()).catch(() => {}); } catch {}
      // hide the title text, keep only the window's own close / minimize / zoom buttons.
      // always the same options, so the window never reload-loops
      const want = { titleBarStyle: 'hiddenInset', dragHeight: 30 };
      try {
        const cur = await d.window.getOptions();
        const a = (cur && cur.applied) || {};
        if (a.titleBarStyle === want.titleBarStyle && a.dragHeight === want.dragHeight) return;
      } catch {}
      d.window.setOptions(want).catch(() => {});
    } catch {}
  })();
}
