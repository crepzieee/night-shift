// Night Shift: the keeper's computer. A small original desktop OS ("KeeperOS") inside a warm CRT.
import { ICONS, GLYPH } from './computer-icons.js';
import { createSfx, createTape } from './computer-sfx.js';
import { mountBrowser, webCss } from './computer-web.js';
import { mountNotepad, mountPaint, mountSweeper, mountTape, mountTrash, mountSettings, mountAbout, appsCss, store, WALLPAPERS } from './computer-apps.js';

const SETTINGS_KEY = 'ns-kos-settings';
const BOOT_KEY = 'ns-kos-booted';
let bootedThisSession = false;
try { bootedThisSession = sessionStorage.getItem(BOOT_KEY) === '1'; } catch (e) { /* ignore */ }

const APPS = {
  lookout: { title: 'Lookout', label: 'Lookout', w: 880, h: 650, mount: (b, c) => mountBrowser(b, c) },
  notepad: { title: 'Notepad', label: 'Notepad', w: 640, h: 460, mount: (b, c) => mountNotepad(b, c) },
  paint: { title: 'Paint', label: 'Paint', w: 700, h: 520, icon: 'paint', mount: (b, c) => mountPaint(b, c) },
  sweeper: { title: 'Reef Sweeper', label: 'Reef Sweeper', w: 410, h: 560, mount: (b, c) => mountSweeper(b, c) },
  tape: { title: 'Tape Deck', label: 'Tape Deck', w: 560, h: 540, mount: (b, c) => mountTape(b, c) },
  trash: { title: 'Trash', label: 'Trash', w: 460, h: 380, mount: (b, c) => mountTrash(b, c) },
  settings: { title: 'Settings', label: 'Settings', w: 480, h: 430, mount: (b, c) => mountSettings(b, c) },
  about: { title: 'About KeeperOS', label: 'About', w: 430, h: 420, mount: (b, c) => mountAbout(b, c), noIcon: true },
};
const DESK_ORDER = ['lookout', 'notepad', 'paint', 'sweeper', 'tape', 'settings', 'trash'];

const BOOT_LINES = [
  ['MARLOW WORKS KM-2   ROM BIOS 1.3', 0],
  ['Memory test ......... 640K OK', 260],
  ['Lamp interface ...... OK', 420],
  ['Fog sensor .......... damp', 560],
  ['Kettle .............. on', 700],
  ['Disk A: ............. whirr, whirr, OK', 880],
  ['Starting KeeperOS...', 1150],
];

export function createComputerPanel({ sound, onClose }) {
  const sfx = createSfx(sound);
  const tape = createTape(sound);
  const settings = Object.assign({ wp: 'harbor', keyclicks: true, scan: true }, store.get(SETTINGS_KEY, {}) || {});
  if (!WALLPAPERS.some((w) => w.id === settings.wp)) settings.wp = 'harbor';
  sfx.keyclicks = settings.keyclicks;

  const el = document.createElement('div');
  el.className = 'panel panel-computer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', "The keeper's computer");
  el.innerHTML = `
    <div class="kc-monitor">
      <div class="kc-bezel">
        <div class="kc-screen">
          <div class="kc-os">
            <div class="kc-desk">
              <div class="kc-icons">${DESK_ORDER.map((id) => `<button type="button" class="kc-icon" data-app="${id}"><span class="kc-ic">${ICONS[id]}</span><span class="kc-il">${APPS[id].label}</span></button>`).join('')}</div>
              <div class="kc-sticky" aria-label="Sticky note">Gone up to check the light.<br>Stew recipe is on the Seanet.<br>Do <u>not</u> beat my Reef Sweeper time.<span>H.</span></div>
              <div class="kc-wins"></div>
            </div>
            <div class="kc-start" hidden role="menu" aria-label="Harbor menu">
              <div class="kc-start-side"><span>KeeperOS</span></div>
              <div class="kc-start-items">
                ${DESK_ORDER.filter((id) => id !== 'trash').map((id) => `<button type="button" role="menuitem" data-app="${id}"><span class="kc-si">${ICONS[id]}</span>${APPS[id].title}</button>`).join('')}
                <hr>
                <button type="button" role="menuitem" data-app="about"><span class="kc-si">${ICONS.about}</span>About KeeperOS</button>
                <button type="button" role="menuitem" data-act="shutdown"><span class="kc-si kc-pwr"></span>Shut down</button>
              </div>
            </div>
            <div class="kc-bar">
              <button type="button" class="kc-harbor" aria-haspopup="menu" aria-expanded="false"><span class="kc-hi">${ICONS.lighthouse}</span>Harbor</button>
              <div class="kc-tasks"></div>
              <div class="kc-tray"><span class="kc-snd" title="Sound"></span><time class="kc-clock"></time></div>
            </div>
          </div>
          <div class="kc-boot" hidden>
            <pre class="kc-post"></pre>
            <div class="kc-splash">
              <div class="kc-splash-lh">${ICONS.lighthouse}<i class="kc-beam"></i></div>
              <div class="kc-splash-t">KeeperOS</div>
              <div class="kc-splash-s">for lighthouses and the people in them</div>
              <div class="kc-splash-bar"><i></i></div>
            </div>
            <div class="kc-skip">Click or press any key to skip</div>
          </div>
          <div class="kc-off" hidden><p>It is now safe to go back to the room.</p></div>
          <div class="kc-glass" aria-hidden="true"></div>
        </div>
      </div>
      <div class="kc-chin">
        <span class="kc-badge"><b>MARLOW WORKS</b> <span>KM-2</span></span>
        <span class="kc-led" aria-hidden="true"></span>
        <button type="button" class="panel-close">Back to the room</button>
      </div>
    </div>`;

  const $ = (s) => el.querySelector(s);
  const screen = $('.kc-screen'), os = $('.kc-os'), desk = $('.kc-desk'), winsEl = $('.kc-wins'), tasksEl = $('.kc-tasks');
  const startMenu = $('.kc-start'), harborBtn = $('.kc-harbor'), clockEl = $('.kc-clock'), boot = $('.kc-boot');
  let isOpen = false, compact = false, zTop = 10, cascade = 0;
  const wins = {}; // id -> { el, inst, min, max, rect }
  let focused = null;
  let bootTimers = [];
  let clockMin = -1;
  let ro = null;

  // ---------- settings ----------
  const osApi = {
    get settings() { return settings; },
    set(patch) {
      Object.assign(settings, patch);
      store.set(SETTINGS_KEY, settings);
      applySettings();
    },
  };
  function applySettings() {
    WALLPAPERS.forEach((w) => desk.classList.toggle('kc-wp-' + w.id, w.id === settings.wp));
    desk.classList.toggle('kc-light', settings.wp === 'chart');
    screen.classList.toggle('noscan', !settings.scan);
    sfx.keyclicks = settings.keyclicks;
  }
  applySettings();

  // ---------- layout mode ----------
  function measure() {
    const w = screen.clientWidth;
    const c = w > 0 && w < 640;
    if (c !== compact) {
      compact = c;
      el.classList.toggle('kc-compact', compact);
      if (compact) {
        // one maximized window at a time
        const top = focused && wins[focused] && !wins[focused].min ? focused : null;
        Object.keys(wins).forEach((id) => { if (id !== top) minimize(id, true); });
      }
    }
    Object.keys(wins).forEach((id) => { if (!compact) clampWin(id); });
    Object.values(wins).forEach((w) => { if (w.inst && w.inst.resize) try { w.inst.resize(); } catch (e) { /* ignore */ } });
  }

  // ---------- windows ----------
  function deskSize() { return { W: desk.clientWidth || 800, H: desk.clientHeight || 500 }; }
  function place(w) {
    const s = w.el.style;
    if (w.max || compact) { s.left = '0px'; s.top = '0px'; s.width = '100%'; s.height = '100%'; return; }
    s.left = w.rect.x + 'px'; s.top = w.rect.y + 'px'; s.width = w.rect.w + 'px'; s.height = w.rect.h + 'px';
  }
  function clampWin(id) {
    const w = wins[id];
    if (!w) return;
    const { W, H } = deskSize();
    w.rect.w = Math.min(w.rect.w, W - 8); w.rect.h = Math.min(w.rect.h, H - 8);
    w.rect.x = Math.max(-w.rect.w + 120, Math.min(W - 120, w.rect.x));
    w.rect.y = Math.max(0, Math.min(H - 40, w.rect.y));
    place(w);
  }
  function renderTasks() {
    tasksEl.innerHTML = Object.keys(wins).map((id) => {
      const w = wins[id];
      return `<button type="button" class="kc-task${focused === id && !w.min ? ' on' : ''}" data-task="${id}"><span class="kc-ti">${ICONS[id]}</span><span class="kc-tl">${APPS[id].label}</span></button>`;
    }).join('');
  }
  function focusWin(id) {
    const w = wins[id];
    if (!w) return;
    if (compact) Object.keys(wins).forEach((k) => { if (k !== id && !wins[k].min) minimize(k, true); });
    w.min = false;
    w.el.hidden = false;
    w.el.style.zIndex = ++zTop;
    focused = id;
    Object.keys(wins).forEach((k) => wins[k].el.classList.toggle('active', k === id));
    renderTasks();
    if (w.inst && w.inst.resize) requestAnimationFrame(() => { try { w.inst.resize(); } catch (e) { /* ignore */ } });
  }
  function minimize(id, quiet) {
    const w = wins[id];
    if (!w) return;
    w.min = true;
    w.el.hidden = true;
    if (focused === id) {
      focused = null;
      const rest = Object.keys(wins).filter((k) => !wins[k].min).sort((a, b) => (+wins[b].el.style.zIndex) - (+wins[a].el.style.zIndex));
      if (rest[0] && !compact) focusWin(rest[0]);
    }
    renderTasks();
    if (!quiet) sfx.beep('close');
  }
  function closeWin(id) {
    const w = wins[id];
    if (!w) return;
    try { w.inst && w.inst.destroy && w.inst.destroy(); } catch (e) { /* ignore */ }
    w.el.remove();
    delete wins[id];
    if (focused === id) {
      focused = null;
      const rest = Object.keys(wins).filter((k) => !wins[k].min).sort((a, b) => (+wins[b].el.style.zIndex) - (+wins[a].el.style.zIndex));
      if (rest[0]) focusWin(rest[0]);
    }
    renderTasks();
    sfx.beep('close');
  }
  function toggleMax(id) {
    const w = wins[id];
    if (!w || compact) return;
    w.max = !w.max;
    w.el.classList.toggle('max', w.max);
    place(w);
    if (w.inst && w.inst.resize) requestAnimationFrame(() => { try { w.inst.resize(); } catch (e) { /* ignore */ } });
  }
  function openApp(id) {
    const app = APPS[id];
    if (!app) return null;
    hideStart();
    if (wins[id]) { focusWin(id); sfx.beep('ok'); return wins[id]; }
    const { W, H } = deskSize();
    const ww = Math.min(app.w, W - 16), hh = Math.min(app.h, H - 16);
    const off = (cascade++ % 6) * 26;
    const rect = { w: ww, h: hh, x: Math.max(8, Math.min(W - ww - 8, Math.round((W - ww) / 2) - 70 + off + (id === 'lookout' ? 30 : 0))), y: Math.max(8, Math.min(H - hh - 8, 18 + off)) };
    const wEl = document.createElement('section');
    wEl.className = 'kw kw-' + id;
    wEl.setAttribute('aria-label', app.title);
    wEl.innerHTML = `
      <header class="kw-bar"><span class="kw-ic">${ICONS[id]}</span><span class="kw-title">${app.title}</span>
        <div class="kw-btns"><button type="button" class="kw-b kw-min" aria-label="Minimize">${GLYPH.min}</button><button type="button" class="kw-b kw-max" aria-label="Maximize">${GLYPH.max}</button><button type="button" class="kw-b kw-x" aria-label="Close">${GLYPH.x}</button></div></header>
      <div class="kw-body"></div>
      <div class="kw-grip" aria-hidden="true"></div>`;
    winsEl.appendChild(wEl);
    const w = { el: wEl, inst: null, min: false, max: false, rect };
    wins[id] = w;
    place(w);
    wEl.classList.add('opening');
    setTimeout(() => wEl.classList.remove('opening'), 260);
    const body = wEl.querySelector('.kw-body');
    try {
      w.inst = app.mount(body, { sfx, tape, sound, os: osApi, openApp, compact: () => compact }) || {};
    } catch (e) {
      body.innerHTML = '<p style="padding:16px;font:14px var(--f-mono)">This program fell overboard. Try again.</p>';
      w.inst = {};
      console.warn('KeeperOS app failed', id, e);
    }
    wireWindow(id, w);
    focusWin(id);
    sfx.beep('open');
    return w;
  }
  function wireWindow(id, w) {
    const bar = w.el.querySelector('.kw-bar');
    w.el.addEventListener('pointerdown', () => { if (focused !== id) focusWin(id); }, true);
    w.el.querySelector('.kw-x').addEventListener('click', () => closeWin(id));
    w.el.querySelector('.kw-min').addEventListener('click', () => minimize(id));
    w.el.querySelector('.kw-max').addEventListener('click', () => { toggleMax(id); sfx.beep('tick'); });
    bar.addEventListener('dblclick', (e) => { if (!e.target.closest('.kw-b')) toggleMax(id); });
    let drag = null;
    bar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.kw-b') || compact || w.max || e.button > 0) return;
      e.preventDefault();
      try { bar.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: w.rect.x, y: w.rect.y };
      w.el.classList.add('dragging');
    });
    bar.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      w.rect.x = drag.x + e.clientX - drag.sx;
      w.rect.y = drag.y + e.clientY - drag.sy;
      clampWin(id);
    });
    const endDrag = (e) => { if (drag && drag.id === e.pointerId) { drag = null; w.el.classList.remove('dragging'); } };
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);
    const grip = w.el.querySelector('.kw-grip');
    let rs = null;
    grip.addEventListener('pointerdown', (e) => {
      if (compact || w.max) return;
      e.preventDefault(); e.stopPropagation();
      try { grip.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      rs = { id: e.pointerId, sx: e.clientX, sy: e.clientY, w: w.rect.w, h: w.rect.h };
    });
    grip.addEventListener('pointermove', (e) => {
      if (!rs || rs.id !== e.pointerId) return;
      const { W, H } = deskSize();
      w.rect.w = Math.max(280, Math.min(W - w.rect.x, rs.w + e.clientX - rs.sx));
      w.rect.h = Math.max(220, Math.min(H - w.rect.y, rs.h + e.clientY - rs.sy));
      place(w);
      if (w.inst && w.inst.resize) try { w.inst.resize(); } catch (er) { /* ignore */ }
    });
    const endRs = (e) => { if (rs && rs.id === e.pointerId) rs = null; };
    grip.addEventListener('pointerup', endRs);
    grip.addEventListener('pointercancel', endRs);
  }

  // ---------- start menu ----------
  function showStart(v) {
    startMenu.hidden = !v;
    harborBtn.setAttribute('aria-expanded', String(v));
    harborBtn.classList.toggle('on', v);
  }
  function hideStart() { showStart(false); }

  // ---------- events ----------
  el.addEventListener('click', (e) => {
    if (e.target.closest('.panel-close')) { onClose && onClose(); return; }
    const appBtn = e.target.closest('[data-app]');
    if (appBtn && el.contains(appBtn) && !appBtn.closest('.kw-body')) {
      if (appBtn.classList.contains('kc-icon')) {
        el.querySelectorAll('.kc-icon').forEach((x) => x.classList.toggle('sel', x === appBtn));
      }
      openApp(appBtn.dataset.app);
      return;
    }
    const t = e.target.closest('[data-task]');
    if (t) {
      const id = t.dataset.task;
      if (focused === id && !wins[id].min) minimize(id); else { focusWin(id); sfx.beep('tick'); }
      return;
    }
    if (e.target.closest('.kc-harbor')) { showStart(startMenu.hidden); sfx.beep('tick'); return; }
    if (e.target.closest('[data-act=shutdown]')) { shutdown(); return; }
    if (!e.target.closest('.kc-start')) hideStart();
    if (e.target === desk || e.target.classList.contains('kc-icons') || e.target === winsEl) {
      el.querySelectorAll('.kc-icon.sel').forEach((x) => x.classList.remove('sel'));
    }
  });
  el.addEventListener('keydown', (e) => {
    const tg = e.target;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA') && (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter')) sfx.key();
  });
  $('.kc-snd').addEventListener('click', () => { /* indicator only */ });

  // ---------- boot ----------
  function clearBoot() { bootTimers.forEach(clearTimeout); bootTimers = []; }
  function endBoot() {
    if (boot.hidden) return;
    clearBoot();
    sfx.stopWhirr();
    boot.classList.add('done');
    bootTimers.push(setTimeout(() => { boot.hidden = true; boot.classList.remove('done', 'splash'); }, 380));
    bootedThisSession = true;
    try { sessionStorage.setItem(BOOT_KEY, '1'); } catch (e) { /* ignore */ }
    os.classList.add('arrive');
    setTimeout(() => os.classList.remove('arrive'), 700);
    sfx.beep('chime');
    measure();
  }
  function runBoot() {
    clearBoot();
    boot.hidden = false;
    boot.classList.remove('done', 'splash');
    const post = $('.kc-post');
    post.textContent = '';
    sfx.beep('ok');
    sfx.whirr(2.2);
    BOOT_LINES.forEach(([line, at]) => bootTimers.push(setTimeout(() => { post.textContent += line + '\n'; sfx.beep('tick'); }, 200 + at)));
    bootTimers.push(setTimeout(() => { boot.classList.add('splash'); }, 1700));
    bootTimers.push(setTimeout(endBoot, 3900));
  }
  boot.addEventListener('pointerdown', (e) => { e.preventDefault(); endBoot(); });
  window.addEventListener('keydown', (e) => { if (isOpen && !boot.hidden && !boot.classList.contains('done') && e.key !== 'Escape' && e.key !== 'Tab') endBoot(); }, true);

  // ---------- shutdown ----------
  function shutdown() {
    hideStart();
    tape.stop();
    sfx.beep('close');
    const off = $('.kc-off');
    off.hidden = false;
    os.classList.add('powering');
    bootedThisSession = false;
    try { sessionStorage.removeItem(BOOT_KEY); } catch (e) { /* ignore */ }
    Object.keys(wins).forEach((id) => { try { wins[id].inst.destroy && wins[id].inst.destroy(); } catch (e) { /* ignore */ } wins[id].el.remove(); delete wins[id]; });
    focused = null;
    renderTasks();
    bootTimers.push(setTimeout(() => { if (onClose) onClose(); }, 1500));
  }

  // ---------- clock ----------
  function tickClock(force) {
    const d = new Date();
    if (!force && d.getMinutes() === clockMin) return;
    clockMin = d.getMinutes();
    let txt;
    try { txt = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { txt = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); }
    clockEl.textContent = txt;
    clockEl.dateTime = d.toISOString();
    try { clockEl.title = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { /* ignore */ }
  }

  function syncSnd() { $('.kc-snd').classList.toggle('on', !!(sound && sound.on)); }

  return {
    el,
    fullscreen: true,
    get isOpen() { return isOpen; },
    open() {
      if (isOpen) return;
      isOpen = true;
      try { sound && sound.ensure && sound.ensure(); } catch (e) { /* ignore */ }
      el.classList.add('open');
      $('.kc-off').hidden = true;
      os.classList.remove('powering');
      screen.classList.remove('poweron'); void screen.offsetWidth; screen.classList.add('poweron');
      tickClock(true); syncSnd();
      if (!ro && typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => measure()); ro.observe(screen); }
      requestAnimationFrame(() => measure());
      if (!bootedThisSession) runBoot();
      else { boot.hidden = true; sfx.beep('ok'); }
    },
    close() {
      if (!isOpen) return;
      isOpen = false;
      el.classList.remove('open');
      hideStart();
      tape.stop();
      sfx.stopWhirr();
      if (!boot.hidden && !bootedThisSession) { clearBoot(); boot.hidden = true; }
      else clearBoot();
      $('.kc-off').hidden = true;
      os.classList.remove('powering');
    },
    update(dt) {
      if (!isOpen) return;
      tickClock(false);
      syncSnd();
      const tw = wins.tape;
      if (tw && !tw.min && tw.inst && tw.inst.update) tw.inst.update(Math.min(0.1, dt || 0.016));
      else if (tape.playing) tape.decayViz(dt || 0.016);
    },
    // test hooks
    _os: { openApp, closeWin, wins, tape, get compact() { return compact; }, endBoot },
  };
}

// ---------------- styles ----------------

const frameCss = `
.panel.panel-computer{background:radial-gradient(ellipse 90% 70% at 50% 42%,#2b1d12 0,#140e09 55%,#050507 100%);backdrop-filter:none;-webkit-backdrop-filter:none;
  display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;overflow:hidden}
.panel.panel-computer:not(.open){visibility:hidden;transition:opacity .45s,visibility 0s linear .45s}
.panel.panel-computer.open{visibility:visible;transition:opacity .45s}
.panel.panel-computer:not(.open) *{pointer-events:none!important}
.panel-computer *,.panel-computer *::before,.panel-computer *::after{box-sizing:border-box}
.panel-computer [hidden]{display:none!important}
.kc-monitor{position:relative;width:min(1280px,100%);height:min(870px,100%);display:flex;flex-direction:column;
  background:linear-gradient(180deg,#d8cbac 0%,#cbbd9b 60%,#b8a985 100%);border-radius:26px;padding:26px 28px 0;
  box-shadow:inset 0 2px 0 rgba(255,250,235,.7),inset 0 -3px 0 rgba(80,60,30,.35),inset 3px 0 0 rgba(255,250,235,.25),0 30px 80px rgba(0,0,0,.65),0 0 140px rgba(255,190,120,.10);
  transform:scale(.985);transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.panel-computer.open .kc-monitor{transform:none}
.kc-bezel{flex:1;min-height:0;border-radius:20px;padding:14px;background:linear-gradient(180deg,#3a342b,#26221c);
  box-shadow:inset 0 3px 10px rgba(0,0,0,.65),0 1px 0 rgba(255,250,235,.6)}
.kc-screen{position:relative;width:100%;height:100%;border-radius:14px;overflow:hidden;background:#06090b;
  box-shadow:0 0 0 2px #0b0d0e,0 0 30px rgba(140,200,220,.12);isolation:isolate}
.kc-chin{flex:none;height:58px;display:flex;align-items:center;gap:14px;padding:0 6px}
.kc-badge{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:500 12px var(--f-mono);letter-spacing:.2em;color:#6d5f45;text-shadow:0 1px 0 rgba(255,250,235,.6)}
.kc-badge b{font:800 15px var(--f-display);letter-spacing:.16em;color:#5a4c32}
.kc-led{flex:none;width:9px;height:9px;border-radius:50%;background:#7dff8a;box-shadow:0 0 8px #7dff8a,0 0 2px #fff inset;margin-right:auto}
.panel-computer .panel-close{position:static;min-height:44px;padding:0 18px;border-radius:999px;border:2px solid #5a4c32;background:linear-gradient(#efe4c9,#d9caa6);
  color:#2a2116;font:600 14px var(--f-body);white-space:nowrap;flex:none;cursor:pointer;box-shadow:0 2px 0 #8a7a58,inset 0 1px 0 #fffaf0;display:inline-flex;align-items:center;gap:8px;top:auto;right:auto}
.panel-computer .panel-close::before{content:"";width:8px;height:8px;border-left:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin-left:2px}
.panel-computer .panel-close:hover{background:linear-gradient(#fff6de,#e6d8b6)}
.panel-computer .panel-close:focus-visible{outline:3px solid var(--lampHot);outline-offset:2px}

/* glass: scanlines, vignette, glare. Never blurs content. */
.kc-glass{position:absolute;inset:0;pointer-events:none;z-index:50;border-radius:14px;
  background:radial-gradient(ellipse 120% 100% at 50% 50%,transparent 62%,rgba(0,0,0,.28) 100%),linear-gradient(160deg,rgba(255,255,255,.07) 0%,transparent 28%);
  box-shadow:inset 0 0 50px rgba(0,0,0,.35),inset 0 0 3px rgba(0,0,0,.8)}
.kc-glass::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(180deg,rgba(0,0,0,.075) 0 1px,transparent 1px 3px);mix-blend-mode:multiply;animation:kcroll 9s linear infinite;background-size:100% 3px}
.kc-screen.noscan .kc-glass::after{display:none}
@keyframes kcroll{to{background-position:0 30px}}
.kc-screen.poweron .kc-os,.kc-screen.poweron .kc-boot{animation:kcpow .55s cubic-bezier(.2,.8,.2,1)}
@keyframes kcpow{0%{transform:scale(1,.004);filter:brightness(3);opacity:.2}35%{transform:scale(1,.02);filter:brightness(2.5);opacity:1}70%{transform:none;filter:brightness(1.3)}100%{transform:none;filter:none}}

/* boot */
.kc-boot{position:absolute;inset:0;z-index:40;background:#050806;color:#ffc46a;cursor:pointer;transition:opacity .35s}
.kc-boot.done{opacity:0}
.kc-post{margin:0;padding:28px 30px;font:500 16px/1.55 var(--f-mono);white-space:pre-wrap;text-shadow:0 0 6px rgba(255,180,90,.55)}
.kc-post::after{content:"";display:inline-block;width:9px;height:16px;background:#ffc46a;vertical-align:-2px;animation:kcblink .8s steps(2) infinite}
@keyframes kcblink{50%{opacity:0}}
.kc-splash{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:radial-gradient(circle at 50% 42%,#173349,#0a1620 70%);color:#f3ead6}
.kc-boot.splash .kc-splash{display:flex;animation:kcfade .4s}
.kc-boot.splash .kc-post{display:none}
@keyframes kcfade{from{opacity:0}}
.kc-splash-lh{width:88px;height:88px;position:relative}
.kc-beam{position:absolute;left:50%;top:26%;width:260px;height:40px;margin-left:0;transform-origin:0 50%;background:linear-gradient(90deg,rgba(255,217,160,.6),transparent);clip-path:polygon(0 45%,100% 0,100% 100%,0 55%);animation:kcbeam 2.4s linear infinite;mix-blend-mode:screen}
@keyframes kcbeam{from{transform:translateY(-50%) rotate(-30deg) scaleX(1)}50%{transform:translateY(-50%) rotate(20deg) scaleX(.3)}to{transform:translateY(-50%) rotate(-30deg) scaleX(1)}}
.kc-splash-t{font:800 56px/1 var(--f-display);letter-spacing:.06em;color:#ffd9a0;text-shadow:0 0 24px rgba(255,190,110,.35)}
.kc-splash-s{font:500 13px var(--f-mono);letter-spacing:.12em;color:#93a4b0}
.kc-splash-bar{width:200px;height:12px;border:2px solid #93a4b0;border-radius:3px;margin-top:14px;padding:2px;overflow:hidden}
.kc-splash-bar i{display:block;height:100%;width:0;background:repeating-linear-gradient(90deg,#ffd9a0 0 10px,transparent 10px 13px);animation:kcbar 2.1s steps(16) forwards}
@keyframes kcbar{to{width:100%}}
.kc-skip{position:absolute;right:16px;bottom:12px;font:12px var(--f-mono);color:rgba(255,196,106,.55)}
.kc-off{position:absolute;inset:0;z-index:45;display:grid;place-items:center;background:#000;color:#ffc46a;font:500 16px var(--f-mono);text-align:center;padding:20px;animation:kcfade .6s}
.kc-os.powering{animation:kcdown .5s forwards}
@keyframes kcdown{to{transform:scale(1,.004);filter:brightness(3);opacity:0}}

/* OS */
.kc-os{position:absolute;inset:0;display:flex;flex-direction:column;font:14px var(--f-body);color:#0d1a24;-webkit-font-smoothing:antialiased}
.kc-os.arrive .kc-icon{animation:kcin .5s backwards}
.kc-os.arrive .kc-icon:nth-child(2){animation-delay:.05s}.kc-os.arrive .kc-icon:nth-child(3){animation-delay:.1s}.kc-os.arrive .kc-icon:nth-child(4){animation-delay:.15s}
.kc-os.arrive .kc-icon:nth-child(5){animation-delay:.2s}.kc-os.arrive .kc-icon:nth-child(6){animation-delay:.25s}.kc-os.arrive .kc-icon:nth-child(7){animation-delay:.3s}
@keyframes kcin{from{opacity:0;transform:translateY(8px)}}
.kc-desk{position:relative;flex:1;min-height:0;overflow:hidden}
.kc-icons{position:absolute;inset:0;padding:16px 14px;display:grid;grid-auto-flow:column;grid-template-rows:repeat(auto-fill,96px);grid-auto-columns:92px;gap:6px 8px;align-content:start}
.kc-icon{display:flex;flex-direction:column;align-items:center;gap:5px;width:92px;padding:6px 2px;border:1px solid transparent;border-radius:6px;background:none;cursor:pointer;color:#f6efdf}
.kc-ic{width:44px;height:44px;filter:drop-shadow(2px 2px 0 rgba(0,0,0,.35))}
.kc-il{font:600 12.5px/1.2 var(--f-mono);text-align:center;padding:1px 4px;border-radius:3px;text-shadow:0 1px 2px rgba(0,0,0,.85),0 0 4px rgba(0,0,0,.5)}
.kc-icon[data-app=trash]{position:absolute;right:14px;bottom:10px}
.kc-icon:hover .kc-il{background:rgba(13,26,36,.45)}
.kc-icon.sel .kc-il,.kc-icon:focus-visible .kc-il{background:#1d3b53;color:#fff;text-shadow:none}
.kc-icon:focus-visible{outline:2px dotted #ffd9a0;outline-offset:-2px}
.kc-light .kc-icon{color:#0d1a24}.kc-light .kc-il{text-shadow:0 1px 0 rgba(255,255,255,.6)}
.kc-sticky{position:absolute;right:40px;bottom:140px;width:200px;padding:14px 14px 10px;background:#fff1a8;color:#3a3020;font:600 19px/1.15 var(--f-hand);
  transform:rotate(2.5deg);box-shadow:2px 6px 14px rgba(0,0,0,.35);clip-path:polygon(0 0,100% 0,100% 88%,90% 100%,0 100%)}
.kc-sticky::before{content:"";position:absolute;left:50%;top:-6px;width:60px;height:16px;margin-left:-30px;background:rgba(255,255,255,.45);transform:rotate(-3deg)}
.kc-sticky span{display:block;text-align:right;font-size:22px}
.kc-light .kc-sticky{background:#ffe0d0}
.kc-wins{position:absolute;inset:0;pointer-events:none}
.kc-wins>*{pointer-events:auto}

/* wallpapers (also used as previews in Settings) */
.kc-wp-harbor{background:
  radial-gradient(circle at 80% var(--moon-y,20%),#ffe9c4 0 21px,rgba(255,217,160,.28) 23px,rgba(255,217,160,.08) 44px,transparent 90px),
  radial-gradient(1.2px 1.2px at 12% 18%,#fff8 50%,transparent),radial-gradient(1px 1px at 30% 8%,#fff7 50%,transparent),radial-gradient(1.4px 1.4px at 46% 26%,#fff6 50%,transparent),
  radial-gradient(1px 1px at 62% 12%,#fff8 50%,transparent),radial-gradient(1.2px 1.2px at 92% 34%,#fff6 50%,transparent),radial-gradient(1px 1px at 22% 38%,#fff5 50%,transparent),
  repeating-linear-gradient(180deg,transparent 0 14px,rgba(160,210,230,.07) 14px 16px) 0 100%/100% 34% no-repeat,
  linear-gradient(180deg,#0b1d2b 0%,#123247 52%,#1b4a5c 66%,#0f2f3e 66.2%,#0a2130 100%)}
.kc-wp-chart{background:
  radial-gradient(circle at 84% 20%,#8a5a2b 0 3px,transparent 4px 40px,#8a5a2b 41px 42px,transparent 43px 50px,rgba(138,90,43,.5) 51px 52px,transparent 53px),
  radial-gradient(ellipse 13% 9% at 30% 64%,#dccb9f 0 72%,#a88a55 73% 77%,transparent 78%),
  radial-gradient(ellipse 13% 9% at 30% 64%,transparent 0 120%,rgba(47,111,143,.35) 121% 124%,transparent 125% 165%,rgba(47,111,143,.28) 166% 169%,transparent 170% 220%,rgba(47,111,143,.2) 221% 224%,transparent 225% 290%,rgba(47,111,143,.14) 291% 294%,transparent 295%),
  radial-gradient(ellipse 5% 3.5% at 68% 40%,#dccb9f 0 70%,#a88a55 71% 78%,transparent 79%),
  radial-gradient(ellipse 5% 3.5% at 68% 40%,transparent 0 150%,rgba(47,111,143,.3) 151% 158%,transparent 159% 230%,rgba(47,111,143,.2) 231% 238%,transparent 239%),
  repeating-linear-gradient(90deg,transparent 0 59px,rgba(47,111,143,.16) 59px 60px),repeating-linear-gradient(0deg,transparent 0 59px,rgba(47,111,143,.16) 59px 60px),
  linear-gradient(180deg,#efe4c6,#e5d6b1)}
.kc-wp-teal{background:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1.5px) 0 0/4px 4px,radial-gradient(ellipse at 50% 40%,#2f8a86,#1f6463 80%)}
.kc-wp-dusk{background:
  repeating-linear-gradient(180deg,transparent 0 10px,#2a1838 10px 13px) 0 52%/100% 22% no-repeat,
  radial-gradient(circle at 50% 66%,#ffd9a0 0 13%,#ffb760 13.2% 18%,transparent 18.2%),
  linear-gradient(180deg,#2a1838 0%,#6a2f4f 38%,#d8553f 60%,#2a1838 66%,#1a1026 100%)}

/* taskbar */
.kc-bar{flex:none;height:42px;display:flex;align-items:center;gap:6px;padding:0 6px;background:#e8dcc0;border-top:2px solid #0d1a24;box-shadow:inset 0 2px 0 #fff8e8;position:relative;z-index:30}
.kc-harbor{display:flex;align-items:center;gap:6px;height:32px;padding:0 12px 0 6px;border:2px solid #0d1a24;border-radius:6px;background:#1d3b53;color:#ffd9a0;font:700 16px var(--f-display);letter-spacing:.08em;text-transform:uppercase;cursor:pointer;box-shadow:2px 2px 0 rgba(13,26,36,.4)}
.kc-harbor.on,.kc-harbor:active{background:#0d1a24;transform:translate(1px,1px);box-shadow:none}
.kc-hi{width:22px;height:22px;background:#f3ead6;border-radius:4px;padding:1px}
.kc-tasks{flex:1;min-width:0;display:flex;gap:4px;overflow:hidden}
.kc-task{display:flex;align-items:center;gap:6px;height:32px;min-width:0;max-width:170px;padding:0 10px 0 6px;border:2px solid #0d1a24;border-radius:6px;background:#f6efdf;font:600 12.5px var(--f-mono);color:#0d1a24;cursor:pointer}
.kc-task.on{background:#fff;box-shadow:inset 0 -3px 0 #d8553f}
.kc-ti{width:20px;height:20px;flex:none}.kc-tl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kc-tray{display:flex;align-items:center;gap:8px;height:32px;padding:0 10px;border:2px solid #0d1a24;border-radius:6px;background:#d9ccad;box-shadow:inset 2px 2px 0 rgba(13,26,36,.15)}
.kc-clock{font:600 13.5px var(--f-mono);color:#0d1a24;white-space:nowrap}
.kc-snd{width:14px;height:12px;background:#7a6b4c;clip-path:polygon(0 30%,35% 30%,75% 0,75% 100%,35% 70%,0 70%);opacity:.45}
.kc-snd.on{background:#2f6f3f;opacity:1}

/* start menu */
.kc-start{position:absolute;left:6px;bottom:46px;z-index:31;display:flex;width:250px;background:#f6efdf;border:2px solid #0d1a24;border-radius:8px;box-shadow:5px 5px 0 rgba(13,26,36,.45);overflow:hidden;animation:kcpop .14s ease-out}
@keyframes kcpop{from{transform:translateY(8px);opacity:0}}
.kc-start-side{width:32px;background:linear-gradient(0deg,#1d3b53,#2f6f8f);display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px}
.kc-start-side span{writing-mode:vertical-rl;transform:rotate(180deg);font:800 20px var(--f-display);letter-spacing:.12em;color:#ffd9a0}
.kc-start-items{flex:1;padding:4px}
.kc-start-items button{display:flex;align-items:center;gap:10px;width:100%;min-height:40px;border:0;border-radius:4px;background:none;padding:0 8px;font:600 13.5px var(--f-mono);color:#0d1a24;cursor:pointer;text-align:left}
.kc-start-items button:hover,.kc-start-items button:focus-visible{background:#1d3b53;color:#f6efdf;outline:none}
.kc-si{width:24px;height:24px;flex:none}
.kc-pwr{border:3px solid #d8553f;border-radius:50%;width:20px;height:20px;margin:0 2px;position:relative}
.kc-pwr::after{content:"";position:absolute;left:50%;top:-6px;width:3px;height:10px;margin-left:-1.5px;background:#d8553f;box-shadow:0 0 0 2px #f6efdf}
.kc-start-items button:hover .kc-pwr::after{box-shadow:0 0 0 2px #1d3b53}
.kc-start hr{border:0;border-top:2px dotted #b9ad92;margin:4px 6px}

/* windows */
.kw{position:absolute;display:flex;flex-direction:column;background:#efe6d2;border:2px solid #0d1a24;border-radius:8px;box-shadow:6px 6px 0 rgba(5,10,15,.45);overflow:hidden;min-width:0}
.kw.opening{animation:kwopen .22s cubic-bezier(.2,.8,.2,1)}
@keyframes kwopen{from{transform:scale(.94);opacity:0}}
.kw-bar{flex:none;height:34px;display:flex;align-items:center;gap:8px;padding:0 4px 0 8px;background:#8f99a0;color:#e9eef2;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;border-bottom:2px solid #0d1a24}
.kw.active .kw-bar{background:linear-gradient(180deg,#25496a,#1d3b53);box-shadow:inset 0 -2px 0 #b8914f}
.kw.dragging .kw-bar{cursor:grabbing}
.kw-ic{width:20px;height:20px;flex:none}
.kw-title{flex:1;min-width:0;font:600 13.5px var(--f-mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.02em}
.kw-btns{display:flex;gap:4px}
.kw-b{width:26px;height:24px;display:grid;place-items:center;border:2px solid #0d1a24;border-radius:5px;background:#f3ead6;color:#0d1a24;cursor:pointer;padding:0}
.kw-b:hover{background:#fff}.kw-x:hover{background:#d8553f;color:#fff}
.kw-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.kw-grip{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#0d1a24 50% 58%,transparent 58% 70%,#0d1a24 70% 78%,transparent 78%);touch-action:none}
.kw.max{border-radius:0;box-shadow:none;border-width:0}
.kw.max .kw-grip{display:none}

/* compact (phone) */
.kc-compact.panel-computer{padding:6px}
.kc-compact .kc-monitor{border-radius:18px;padding:8px 8px 0}
.kc-compact .kc-bezel{padding:6px;border-radius:14px}
.kc-compact .kc-screen,.kc-compact .kc-glass{border-radius:10px}
.kc-compact .kc-chin{height:60px;gap:10px}
.kc-compact .kc-badge{font-size:10px;letter-spacing:.14em}
.kc-compact .kc-badge b{font-size:13px}
@media (max-width:380px){.panel-computer .kc-badge span{display:none}.panel-computer .panel-close{padding:0 14px}}
.kc-compact .kc-icons{grid-auto-flow:row;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));grid-template-rows:none;grid-auto-rows:100px;grid-auto-columns:auto;padding:16px 8px}
.kc-compact .kc-desk{--moon-y:56%}
.kc-compact .kc-sticky{top:auto;bottom:22px;right:22px;width:190px;font-size:17px}
.kc-compact .kc-icon{width:auto}
.kc-compact .kc-icon[data-app=trash]{position:static}
.kc-compact .kc-ic{width:48px;height:48px}
.kc-compact .kc-bar{height:50px;padding:0 5px;gap:5px}
.kc-compact .kc-harbor{height:40px;padding:0 10px 0 6px}
.kc-compact .kc-task{height:40px;padding:0 8px}
.kc-compact .kc-tl{display:none}
.kc-compact .kc-ti{width:24px;height:24px}
.kc-compact .kc-tray{height:40px;padding:0 8px}
.kc-compact .kc-snd{display:none}
.kc-compact .kc-start{bottom:54px;width:min(270px,calc(100% - 12px))}
.kc-compact .kc-start-items button{min-height:46px}
.kc-compact .kw{border-radius:0;border-width:0;box-shadow:none}
.kc-compact .kw-bar{height:46px;cursor:default}
.kc-compact .kw-max,.kc-compact .kw-grip{display:none}
.kc-compact .kw-b{width:44px;height:38px}
.kc-compact .kc-post{font-size:13px;padding:18px 16px}
.kc-compact .kc-splash-t{font-size:44px}

@media (prefers-reduced-motion:reduce){
  .kc-glass::after,.kc-beam,.sn-hm-scroll span{animation:none!important}
  .kc-screen.poweron .kc-os,.kc-screen.poweron .kc-boot{animation:none}
}
`;

export const css = frameCss + webCss + appsCss;
