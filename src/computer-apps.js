// KeeperOS apps: Notepad, Paint, Reef Sweeper, Tape Deck, Trash, Settings, About.
import { ICONS, GLYPH } from './computer-icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};

// ---------------- Notepad ----------------

const KEEPER_FILES = {
  'readme.txt': `If you are reading this you are either the new keeper or you have broken in.

Either way:
- the kettle is on the left
- the light comes first, always
- the radio is older than both of us, be gentle with the dial
- do not feed the gull called Morris. He is not hungry. He is testing you.

H. Marlow`,
  'lamp_notes.txt': `LAMP NOTES, DECEMBER

Mon  Wick trimmed. Lens polished clockwise, 400 turns. Lens looks pleased.
Tue  Fog by four. Horn on. Morris on the rail again, staring.
Wed  The hum on the radio is back. Same place on the dial as last winter,
     right up near the top. Fourteen seventy something.
Thu  Wrote the number down this time: 1477. Will listen tonight.
Fri  Listened. Did not sleep. Will not write down what I heard.
     Will write down that the kettle needs descaling.`,
  'to_do.txt': `TO DO

[x] trim wick
[x] polish lens
[ ] fix third stair (it squeaks in B flat)
[ ] reply to Brenda about the light in her window (it is a lighthouse, Brenda)
[ ] finish home page (since 1991)
[ ] win at Reef Sweeper without cheating
[x] cheat at Reef Sweeper
[ ] learn the tape deck's B side by heart`,
  'letter_unsent.txt': `Dear Edie,

It is three in the morning and the sea is flat as a table. The beam goes round and round and touches nothing at all, which is the best kind of night.

I still set out two cups. Habit. The second one goes cold and I drink it anyway.

The ships keep missing the rocks. I like to think that is partly me.

Yours, always, H.`,
  'seanet_password.txt': `Password for the Seanet:

There is no password. It is the sea. You just get on.`,
};
const USER_KEY = 'ns-kos-files';

export function mountNotepad(body, { sfx }) {
  body.classList.add('np');
  let files = store.get(USER_KEY, null);
  if (!files || typeof files !== 'object') files = { 'my_notes.txt': 'Write anything here. It stays on this computer, even after you leave the room.\n\n' };
  let cur = 'readme.txt';
  body.innerHTML = `
    <aside class="np-side">
      <div class="np-h">Harold's files</div><div class="np-list" data-k="keeper"></div>
      <div class="np-h">Your files</div><div class="np-list" data-k="user"></div>
      <button class="np-new" type="button">+ New file</button>
    </aside>
    <div class="np-main">
      <div class="np-bar"><select class="np-pick" aria-label="Choose file"></select><span class="np-name"></span><span class="np-flag"></span>
        <button type="button" class="np-btn np-copy">Save a copy</button><button type="button" class="np-btn np-del">Delete</button></div>
      <textarea class="np-ta" spellcheck="false" aria-label="File contents"></textarea>
      <div class="np-st"><span class="np-count"></span><span class="np-saved"></span></div>
    </div>`;
  const $ = (s) => body.querySelector(s);
  const ta = $('.np-ta'), pickSel = $('.np-pick');
  let saveT = 0;
  const isKeeper = (n) => Object.prototype.hasOwnProperty.call(KEEPER_FILES, n);
  const text = (n) => (isKeeper(n) ? KEEPER_FILES[n] : files[n] || '');
  function persist() {
    const ok = store.set(USER_KEY, files);
    $('.np-saved').textContent = ok ? 'Saved' : 'Could not save (storage is full or blocked)';
  }
  function list() {
    const row = (n) => `<button type="button" class="np-f${n === cur ? ' on' : ''}" data-f="${esc(n)}"><span class="np-fi">${ICONS.file}</span>${esc(n)}</button>`;
    body.querySelector('[data-k=keeper]').innerHTML = Object.keys(KEEPER_FILES).map(row).join('');
    body.querySelector('[data-k=user]').innerHTML = Object.keys(files).map(row).join('') || '<div class="np-empty">No files yet</div>';
    pickSel.innerHTML = `<optgroup label="Harold's files">${Object.keys(KEEPER_FILES).map((n) => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>
      <optgroup label="Your files">${Object.keys(files).map((n) => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`;
  }
  function count() {
    const v = ta.value;
    $('.np-count').textContent = `${v.split(/\s+/).filter(Boolean).length} words, ${v.length} characters`;
  }
  function openFile(n) {
    cur = n;
    ta.value = text(n);
    const ro = isKeeper(n);
    ta.readOnly = ro;
    $('.np-name').textContent = n;
    $('.np-flag').textContent = ro ? 'read only' : '';
    $('.np-copy').hidden = !ro;
    $('.np-del').hidden = ro;
    $('.np-saved').textContent = ro ? "Harold's file. Save a copy to edit it." : 'Saved';
    body.classList.toggle('ro', ro);
    list(); count();
    ta.scrollTop = 0;
  }
  function uniqueName(base) {
    let i = 1, n = base;
    while (files[n] != null || isKeeper(n)) { i++; n = base.replace(/(\.txt)$/, `_${i}$1`); }
    return n;
  }
  body.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { sfx.beep('tick'); openFile(f.dataset.f); return; }
    if (e.target.closest('.np-new')) {
      const n = uniqueName('note.txt');
      files[n] = ''; persist(); openFile(n); ta.focus(); sfx.beep('ok');
    } else if (e.target.closest('.np-copy')) {
      const n = uniqueName(cur.replace(/\.txt$/, '_copy.txt'));
      files[n] = KEEPER_FILES[cur]; persist(); openFile(n); sfx.beep('ok');
    } else if (e.target.closest('.np-del')) {
      if (isKeeper(cur)) return;
      delete files[cur]; persist(); sfx.beep('clear');
      openFile(Object.keys(files)[0] || 'readme.txt');
    }
  });
  pickSel.addEventListener('change', () => openFile(pickSel.value));
  ta.addEventListener('input', () => {
    if (isKeeper(cur)) return;
    files[cur] = ta.value;
    count();
    $('.np-saved').textContent = 'Saving...';
    clearTimeout(saveT);
    saveT = setTimeout(persist, 350);
  });
  openFile(cur);
  return { destroy() { clearTimeout(saveT); if (!isKeeper(cur)) persist(); }, openFile };
}

// ---------------- Paint ----------------

const COLORS = ['#0d1a24', '#5f6b73', '#ffffff', '#d8553f', '#f08a3c', '#f2c14e', '#7fbf5a', '#2f8a5f', '#7fd0e6', '#2f6f8f', '#6a4c9c', '#8a5a2b'];
const SIZES = [3, 8, 18];

export function mountPaint(body, { sfx }) {
  body.classList.add('pt');
  body.innerHTML = `
    <div class="pt-tools">
      <div class="pt-grp pt-sizes" role="group" aria-label="Brush size">${SIZES.map((s, i) => `<button type="button" class="pt-size${i === 1 ? ' on' : ''}" data-size="${s}" aria-label="Brush ${['small', 'medium', 'large'][i]}"><i style="width:${Math.min(22, s + 3)}px;height:${Math.min(22, s + 3)}px"></i></button>`).join('')}</div>
      <div class="pt-grp pt-pal" role="group" aria-label="Colors">${COLORS.map((c, i) => `<button type="button" class="pt-c${i === 3 ? ' on' : ''}" data-color="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
      <div class="pt-grp"><button type="button" class="pt-t" data-tool="eraser">Eraser</button><button type="button" class="pt-t" data-tool="undo">Undo</button><button type="button" class="pt-t" data-tool="clear">Clear</button></div>
    </div>
    <div class="pt-wrap"><canvas class="pt-cv" aria-label="Drawing canvas"></canvas></div>`;
  const cv = body.querySelector('.pt-cv'), wrap = body.querySelector('.pt-wrap');
  const g = cv.getContext('2d', { willReadFrequently: true });
  let color = COLORS[3], size = 8, eraser = false, drawing = null, dpr = 1, inited = false;
  const undo = [];
  function fitCanvas() {
    if (!wrap.clientWidth || !wrap.clientHeight) return; // hidden or minimized: keep the drawing as is
    if (!inited) { dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = 0; cv.height = 0; }
    // the backing store only ever grows, so shrinking a window never crops the drawing
    const W = Math.max(cv.width, Math.round(wrap.clientWidth * dpr)), H = Math.max(cv.height, Math.round(wrap.clientHeight * dpr));
    if (cv.width === W && cv.height === H && cv.style.width) return;
    let old = null;
    if (inited && cv.width > 0 && cv.height > 0) { old = document.createElement('canvas'); old.width = cv.width; old.height = cv.height; old.getContext('2d').drawImage(cv, 0, 0); }
    cv.width = W; cv.height = H;
    cv.style.width = W / dpr + 'px'; cv.style.height = H / dpr + 'px';
    g.fillStyle = '#fffdf7'; g.fillRect(0, 0, W, H);
    if (old) g.drawImage(old, 0, 0);
    else greet();
    inited = true;
  }
  function greet() {
    g.save();
    g.scale(dpr, dpr);
    g.fillStyle = '#c9bfa9';
    g.font = `600 ${Math.max(17, Math.min(26, Math.round(cv.width / dpr / 13)))}px Caveat, "Segoe Print", cursive`;
    g.fillText('draw something nice for Harold', 18, 40);
    g.restore();
  }
  function snapshot() {
    try { undo.push(g.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 12) undo.shift(); } catch (e) { /* ignore */ }
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; };
  function stroke(a, b) {
    g.strokeStyle = eraser ? '#fffdf7' : color;
    g.lineWidth = (eraser ? size * 2.2 : size) * dpr;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  cv.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    snapshot();
    const p = pos(e);
    drawing = { id: e.pointerId, last: p };
    stroke(p, { x: p.x + 0.01, y: p.y });
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drawing || drawing.id !== e.pointerId) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) { const p = pos(ev); stroke(drawing.last, p); drawing.last = p; }
  });
  const end = (e) => { if (drawing && drawing.id === e.pointerId) drawing = null; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  body.querySelector('.pt-tools').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sfx.beep('tick');
    if (b.dataset.size) {
      size = +b.dataset.size;
      body.querySelectorAll('.pt-size').forEach((x) => x.classList.toggle('on', x === b));
    } else if (b.dataset.color) {
      color = b.dataset.color; eraser = false;
      body.querySelectorAll('.pt-c').forEach((x) => x.classList.toggle('on', x === b));
      body.querySelector('[data-tool=eraser]').classList.remove('on');
    } else if (b.dataset.tool === 'eraser') {
      eraser = !eraser; b.classList.toggle('on', eraser);
    } else if (b.dataset.tool === 'undo') {
      const im = undo.pop();
      if (im) { try { g.putImageData(im, 0, 0); } catch (er) { /* ignore */ } }
    } else if (b.dataset.tool === 'clear') {
      snapshot();
      g.fillStyle = '#fffdf7'; g.fillRect(0, 0, cv.width, cv.height);
      sfx.beep('clear');
    }
  });
  requestAnimationFrame(fitCanvas);
  return { resize: fitCanvas, canvas: cv };
}

// ---------------- Reef Sweeper ----------------

const FACE = {
  calm: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2l2.4 2.4V6H9.6V4.4z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.2"/><rect x="9.6" y="6" width="4.8" height="3" fill="#ffd9a0" stroke="#0d1a24" stroke-width="1.2"/><path d="M9.6 9h4.8l1.6 13H8z" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.2"/><path d="M9 14h6l.3 3H8.7z" fill="#d8553f"/></svg>',
  win: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M14 7l10-4v9z" fill="#ffd9a0" opacity=".8"/><path d="M10 7L0 3v9z" fill="#ffd9a0" opacity=".8"/><path d="M12 2l2.4 2.4V6H9.6V4.4z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.2"/><rect x="9.6" y="6" width="4.8" height="3" fill="#fff3c4" stroke="#0d1a24" stroke-width="1.2"/><path d="M9.6 9h4.8l1.6 13H8z" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.2"/><path d="M9 14h6l.3 3H8.7z" fill="#d8553f"/></svg>',
  lose: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><g transform="rotate(28 12 20)"><path d="M12 2l2.4 2.4V6H9.6V4.4z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.2"/><rect x="9.6" y="6" width="4.8" height="3" fill="#555" stroke="#0d1a24" stroke-width="1.2"/><path d="M9.6 9h4.8l1.6 13H8z" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.2"/><path d="M9 14h6l.3 3H8.7z" fill="#d8553f"/></g><path d="M1 21c3-2 5 2 8 0s5 2 8 0 4 1 6 0" fill="none" stroke="#2f6f8f" stroke-width="2"/></svg>',
  wow: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 2l2.4 2.4V6H9.6V4.4z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.2"/><rect x="9.6" y="6" width="4.8" height="3" fill="#ffb760" stroke="#0d1a24" stroke-width="1.2"/><path d="M9.6 9h4.8l1.6 13H8z" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.2"/><circle cx="12" cy="15.5" r="1.8" fill="#0d1a24"/></svg>',
};
const LEVELS = { easy: { w: 9, h: 9, n: 10 }, harder: { w: 12, h: 12, n: 24 } };

export function mountSweeper(body, { sfx, compact }) {
  body.classList.add('rs');
  let lvl = 'easy', W, H, N, grid, state, flags, revealed, timer = 0, t0 = 0, flagMode = false, press = null;
  body.innerHTML = `
    <div class="rs-top">
      <div class="rs-led" title="Rocks left"><span class="rs-left">010</span></div>
      <button type="button" class="rs-face" aria-label="New game">${FACE.calm}</button>
      <div class="rs-led" title="Time"><span class="rs-time">000</span></div>
    </div>
    <div class="rs-opts">
      <button type="button" class="rs-flagmode" aria-pressed="false"><span class="rs-fi">${GLYPH.flag}</span>Flag mode</button>
      <select class="rs-lvl" aria-label="Difficulty"><option value="easy">Calm seas</option><option value="harder">Rough seas</option></select>
    </div>
    <div class="rs-board-wrap"><div class="rs-board" role="grid" aria-label="Reef"></div></div>
    <div class="rs-msg" aria-live="polite">Chart the reef. Click to sound the water, flag the rocks.</div>`;
  const $ = (s) => body.querySelector(s);
  const board = $('.rs-board'), msg = $('.rs-msg');
  const led = (v) => String(Math.max(-99, Math.min(999, v))).padStart(3, '0');

  function newGame() {
    ({ w: W, h: H, n: N } = LEVELS[lvl]);
    grid = null; state = 'ready'; flags = 0; revealed = 0;
    clearInterval(timer); timer = 0;
    $('.rs-time').textContent = '000';
    $('.rs-left').textContent = led(N);
    $('.rs-face').innerHTML = FACE.calm;
    board.style.setProperty('--w', W);
    board.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < W * H; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'rs-c'; b.dataset.i = i;
      b.setAttribute('aria-label', `Row ${Math.floor(i / W) + 1}, column ${(i % W) + 1}`);
      frag.appendChild(b);
    }
    board.appendChild(frag);
    body.classList.remove('won', 'lost');
    msg.textContent = 'Chart the reef. Click to sound the water, flag the rocks.';
    fit();
  }
  const nb = (i) => {
    const x = i % W, y = Math.floor(i / W), out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H) out.push(ny * W + nx);
    }
    return out;
  };
  function layRocks(safe) {
    grid = Array.from({ length: W * H }, () => ({ rock: false, n: 0, open: false, flag: false }));
    const keep = new Set([safe, ...nb(safe)]);
    let placed = 0;
    while (placed < N) {
      const i = Math.floor(Math.random() * W * H);
      if (keep.has(i) || grid[i].rock) continue;
      grid[i].rock = true; placed++;
    }
    grid.forEach((c, i) => { c.n = nb(i).filter((j) => grid[j].rock).length; });
  }
  const cellEl = (i) => board.children[i];
  function open(i, cascade) {
    const c = grid[i];
    if (c.open || c.flag) return;
    c.open = true; revealed++;
    const el = cellEl(i);
    el.classList.add('open');
    if (c.rock) return;
    if (c.n) { el.textContent = c.n; el.dataset.n = c.n; }
    if (!cascade) el.style.animationDelay = '0s';
    if (c.n === 0) {
      const q = [i];
      while (q.length) {
        const k = q.shift();
        for (const j of nb(k)) {
          const d = grid[j];
          if (d.open || d.flag || d.rock) continue;
          d.open = true; revealed++;
          const e = cellEl(j);
          e.classList.add('open');
          const dist = Math.hypot((j % W) - (i % W), Math.floor(j / W) - Math.floor(i / W));
          e.style.animationDelay = (dist * 0.025).toFixed(3) + 's';
          if (d.n) { e.textContent = d.n; e.dataset.n = d.n; } else q.push(j);
        }
      }
    }
  }
  function startClock() {
    t0 = performance.now();
    timer = setInterval(() => { $('.rs-time').textContent = led(Math.floor((performance.now() - t0) / 1000)); }, 250);
  }
  function lose(i) {
    state = 'lost'; clearInterval(timer);
    grid.forEach((c, k) => {
      const el = cellEl(k);
      if (c.rock && !c.flag) { el.classList.add('open', 'rock'); el.innerHTML = GLYPH.rock; }
      if (!c.rock && c.flag) el.classList.add('wrong');
    });
    cellEl(i).classList.add('boom');
    $('.rs-face').innerHTML = FACE.lose;
    body.classList.add('lost');
    msg.textContent = 'Ran aground. Nobody hurt, but the boat is sulking. Click the lighthouse to try again.';
    sfx.beep('splash');
  }
  function checkWin() {
    if (revealed !== W * H - N) return;
    state = 'won'; clearInterval(timer);
    const secs = Math.floor((performance.now() - t0) / 1000);
    grid.forEach((c, k) => { if (c.rock && !c.flag) { c.flag = true; cellEl(k).classList.add('flag'); cellEl(k).innerHTML = GLYPH.flag; } });
    $('.rs-left').textContent = '000';
    $('.rs-face').innerHTML = FACE.win;
    body.classList.add('won');
    const key = 'ns-kos-reef-' + lvl;
    const best = store.get(key, null);
    const isBest = best == null || secs < best;
    if (isBest) store.set(key, secs);
    msg.textContent = `Reef charted in ${secs}s. The ships thank you.${isBest ? ' New best time.' : ` Best: ${best}s.`}`;
    sfx.beep('win');
  }
  function reveal(i) {
    if (state === 'won' || state === 'lost') return;
    if (!grid) { layRocks(i); state = 'play'; startClock(); }
    const c = grid[i];
    if (c.flag) return;
    if (c.open) { chord(i); return; }
    if (c.rock) { c.open = true; lose(i); return; }
    open(i, false);
    sfx.beep('reveal');
    checkWin();
  }
  function chord(i) {
    const c = grid[i];
    if (!c.n) return;
    const ns = nb(i);
    if (ns.filter((j) => grid[j].flag).length !== c.n) return;
    for (const j of ns) {
      const d = grid[j];
      if (d.open || d.flag) continue;
      if (d.rock) { d.open = true; lose(j); return; }
      open(j, true);
    }
    sfx.beep('reveal');
    checkWin();
  }
  function flag(i) {
    if (state === 'won' || state === 'lost' || !grid && state !== 'ready') return;
    if (grid && grid[i].open) return;
    if (!grid) { // allow flagging before first reveal: keep a pending set
      const el = cellEl(i);
      const on = !el.classList.contains('flag');
      el.classList.toggle('flag', on); el.innerHTML = on ? GLYPH.flag : '';
      flags += on ? 1 : -1;
    } else {
      const c = grid[i];
      c.flag = !c.flag; flags += c.flag ? 1 : -1;
      const el = cellEl(i);
      el.classList.toggle('flag', c.flag); el.innerHTML = c.flag ? GLYPH.flag : '';
    }
    $('.rs-left').textContent = led(N - flags);
    sfx.beep('flag');
  }
  // carry pre-game flags into the grid
  function syncPreFlags() {
    if (!grid) return;
    for (let i = 0; i < W * H; i++) if (cellEl(i).classList.contains('flag')) grid[i].flag = true;
  }

  board.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  board.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.rs-c');
    if (!b) return;
    const i = +b.dataset.i;
    if (e.button === 2) { flag(i); press = null; return; }
    if (e.button > 0) return;
    if (state === 'ready' || state === 'play') $('.rs-face').innerHTML = FACE.wow;
    press = { i, id: e.pointerId, long: false, t: setTimeout(() => { if (press && press.i === i) { press.long = true; flag(i); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) { /* ignore */ } } }, 420) };
  });
  const cancel = () => { if (press) clearTimeout(press.t); press = null; if (state === 'ready' || state === 'play') $('.rs-face').innerHTML = FACE.calm; };
  board.addEventListener('pointerup', (e) => {
    if (!press || press.id !== e.pointerId) return;
    const p = press; clearTimeout(p.t); press = null;
    if (state === 'ready' || state === 'play') $('.rs-face').innerHTML = FACE.calm;
    if (p.long) return;
    const b = e.target.closest('.rs-c');
    if (!b || +b.dataset.i !== p.i) return;
    if (flagMode) flag(p.i);
    else {
      const wasGrid = !!grid;
      if (!wasGrid && cellEl(p.i).classList.contains('flag')) return;
      reveal(p.i);
      if (!wasGrid) syncPreFlags();
    }
  });
  board.addEventListener('pointercancel', cancel);
  board.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') cancel(); });
  board.addEventListener('keydown', (e) => {
    const b = e.target.closest('.rs-c');
    if (!b) return;
    const i = +b.dataset.i;
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); flag(i); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const had = !!grid; reveal(i); if (!had) syncPreFlags(); }
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W }[e.key];
    if (mv) { e.preventDefault(); const j = i + mv; if (j >= 0 && j < W * H) cellEl(j).focus(); }
  });
  $('.rs-face').addEventListener('click', () => { sfx.beep('ok'); newGame(); });
  $('.rs-flagmode').addEventListener('click', (e) => {
    flagMode = !flagMode;
    e.currentTarget.classList.toggle('on', flagMode);
    e.currentTarget.setAttribute('aria-pressed', String(flagMode));
    sfx.beep('tick');
  });
  $('.rs-lvl').addEventListener('change', (e) => { lvl = e.target.value; newGame(); });

  function fit() {
    const wrap = $('.rs-board-wrap');
    const aw = wrap.clientWidth - 8, ah = wrap.clientHeight - 8;
    if (aw <= 0 || ah <= 0) return;
    const cell = Math.max(22, Math.min(compact() ? 40 : 34, Math.floor(Math.min((aw - 6 - (W - 1)) / W, (ah - 6 - (H - 1)) / H))));
    board.style.setProperty('--cell', cell + 'px');
  }
  newGame();
  requestAnimationFrame(fit);
  return {
    resize: fit,
    destroy() { clearInterval(timer); if (press) clearTimeout(press.t); },
    // test hooks
    _debug: () => ({ state, W, H, N, grid }),
  };
}

// ---------------- Tape Deck ----------------

export function mountTape(body, { sfx, tape, sound }) {
  body.classList.add('td');
  body.innerHTML = `
    <div class="td-deck">
      <div class="td-cass">
        <div class="td-label"><span class="td-side">A1</span><span class="td-title">Harbor lights</span><span class="td-by">mixtape for the night watch . H.M.</span></div>
        <div class="td-win"><div class="td-reel l"><i></i></div><div class="td-tape"></div><div class="td-reel r"><i></i></div></div>
        <div class="td-screws"><i></i><i></i><i></i><i></i></div>
      </div>
      <canvas class="td-viz" aria-hidden="true"></canvas>
    </div>
    <div class="td-ctl">
      <button type="button" class="td-b" data-t="prev" aria-label="Previous track">${GLYPH.prev}</button>
      <button type="button" class="td-b td-play" data-t="play" aria-label="Play">${GLYPH.play}</button>
      <button type="button" class="td-b" data-t="stop" aria-label="Stop">${GLYPH.stop}</button>
      <button type="button" class="td-b" data-t="next" aria-label="Next track">${GLYPH.next}</button>
      <label class="td-vol"><span>Vol</span><input type="range" min="0" max="100" value="${Math.round(tape.volume * 100)}" aria-label="Volume"></label>
    </div>
    <ol class="td-list">${tape.tracks.map((t, i) => `<li><button type="button" data-i="${i}"><span class="td-n">${t.side}</span><span class="td-tn">${esc(t.title)}</span><span class="td-bpm">${t.bpm} bpm</span></button></li>`).join('')}</ol>
    <div class="td-hint" hidden>Sound is off in the room, so the tape is playing silently. Switch sound on to hear it.</div>`;
  const $ = (s) => body.querySelector(s);
  const cv = $('.td-viz'), g = cv.getContext('2d');
  let freq = null;
  function sync() {
    const t = tape.tracks[tape.index];
    $('.td-side').textContent = t.side;
    $('.td-title').textContent = t.title;
    const pb = $('.td-play');
    pb.innerHTML = tape.playing ? GLYPH.pause : GLYPH.play;
    pb.setAttribute('aria-label', tape.playing ? 'Pause' : 'Play');
    body.classList.toggle('playing', tape.playing);
    body.querySelectorAll('.td-list button').forEach((b) => b.classList.toggle('on', +b.dataset.i === tape.index));
    $('.td-hint').hidden = !(tape.playing && !(sound && sound.on && sound.ctx));
  }
  const off = tape.onChange(sync);
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (b) {
      sfx.beep('tick');
      const a = b.dataset.t;
      if (a === 'play') tape.playing ? tape.pause() : tape.play();
      else if (a === 'stop') tape.stop();
      else if (a === 'next') tape.next();
      else if (a === 'prev') tape.prev();
      return;
    }
    const tr = e.target.closest('[data-i]');
    if (tr) { sfx.beep('tick'); tape.pause(); tape.play(+tr.dataset.i); }
  });
  $('.td-vol input').addEventListener('input', (e) => { tape.volume = e.target.value / 100; });
  sync();
  let spin = 0;
  return {
    destroy() { off(); tape.stop(); },
    update(dt) {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const bars = 24, gap = 3, bw = (w - gap * (bars - 1)) / bars;
      const an = tape.analyser;
      let vals;
      if (an && tape.playing) {
        if (!freq || freq.length !== an.frequencyBinCount) freq = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(freq);
        vals = Array.from({ length: bars }, (_, i) => freq[Math.min(freq.length - 1, 1 + Math.floor(i * 1.6))] / 255);
      } else {
        tape.decayViz(dt);
        vals = Array.from(tape.viz);
      }
      for (let i = 0; i < bars; i++) {
        const v = Math.max(0.04, vals[i] || 0);
        const segs = Math.round(v * 10);
        for (let s = 0; s < 10; s++) {
          const y = h - (s + 1) * (h / 10);
          g.fillStyle = s < segs ? (s > 7 ? '#ff7a5c' : s > 5 ? '#ffd9a0' : '#7fe08a') : 'rgba(255,255,255,.05)';
          g.fillRect(i * (bw + gap), y + 1, bw, h / 10 - 2);
        }
      }
      if (tape.playing) {
        spin += dt * 200;
        body.style.setProperty('--spin', (spin % 360).toFixed(1) + 'deg');
      }
    },
  };
}

// ---------------- Trash ----------------

const TRASH_TEXT = `To the Lighthouse Authority,

I resign.

The light can look after itself. It goes round. That is all it does. I have watched it do it for thirty one years and it has never once needed me to watch it, it just likes the company.

I am going to buy a small boat and sail somewhere with no fog at all.

H. Marlow

P.S. Please ignore this letter. I was hungry when I wrote it. I have had some stew and I feel much better. Do not send a new keeper. Morris would not allow it.`;

export function mountTrash(body, { sfx }) {
  body.classList.add('tr');
  let tries = 0;
  body.innerHTML = `
    <div class="tr-bar"><span>1 item</span><button type="button" class="np-btn tr-empty">Empty trash</button></div>
    <div class="tr-files"><button type="button" class="tr-file"><span class="tr-fi">${ICONS.file}</span><span>resignation_letter_FINAL_v3.txt</span></button></div>
    <div class="tr-view" hidden><button type="button" class="np-btn tr-backbtn">Back to trash</button><pre class="tr-pre"></pre></div>
    <div class="tr-msg" aria-live="polite"></div>`;
  const $ = (s) => body.querySelector(s);
  $('.tr-pre').textContent = TRASH_TEXT;
  const lines = ['The trash could not be emptied. The file says it has nowhere else to go.', 'Still no. The file has grown attached.', 'The file has locked itself in. It can hear you.', 'Fine. It stays. It is part of the furniture now.'];
  body.addEventListener('click', (e) => {
    if (e.target.closest('.tr-file')) { $('.tr-view').hidden = false; $('.tr-files').hidden = true; sfx.beep('open'); }
    else if (e.target.closest('.tr-backbtn')) { $('.tr-view').hidden = true; $('.tr-files').hidden = false; sfx.beep('close'); }
    else if (e.target.closest('.tr-empty')) {
      $('.tr-msg').textContent = lines[Math.min(tries, lines.length - 1)]; tries++;
      sfx.beep('err');
      const f = $('.tr-file'); f.classList.remove('wobble'); void f.offsetWidth; f.classList.add('wobble');
    }
  });
  return {};
}

// ---------------- Settings ----------------

export const WALLPAPERS = [
  { id: 'harbor', name: 'Night harbor' },
  { id: 'chart', name: 'Sea chart' },
  { id: 'teal', name: 'Still water' },
  { id: 'dusk', name: 'Last light' },
];

export function mountSettings(body, { sfx, os }) {
  body.classList.add('st');
  body.innerHTML = `
    <h3>Wallpaper</h3>
    <div class="st-wps">${WALLPAPERS.map((w) => `<button type="button" class="st-wp" data-wp="${w.id}"><span class="st-prev kc-wp-${w.id}"></span><span>${w.name}</span></button>`).join('')}</div>
    <h3>Feel</h3>
    <label class="st-row"><input type="checkbox" data-opt="keyclicks"> <span>Keyboard clicks</span></label>
    <label class="st-row"><input type="checkbox" data-opt="scan"> <span>Scanlines on the screen</span></label>
    <p class="st-note">KeeperOS remembers these on this computer.</p>`;
  const sync = () => {
    const s = os.settings;
    body.querySelectorAll('.st-wp').forEach((b) => b.classList.toggle('on', b.dataset.wp === s.wp));
    body.querySelector('[data-opt=keyclicks]').checked = s.keyclicks;
    body.querySelector('[data-opt=scan]').checked = s.scan;
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wp]');
    if (b) { os.set({ wp: b.dataset.wp }); sfx.beep('ok'); sync(); }
  });
  body.addEventListener('change', (e) => {
    const o = e.target.dataset.opt;
    if (o) { os.set({ [o]: e.target.checked }); sfx.beep('tick'); }
  });
  sync();
  return {};
}

export function mountAbout(body) {
  body.classList.add('ab');
  body.innerHTML = `
    <div class="ab-logo">${ICONS.lighthouse}</div>
    <div class="ab-name">KeeperOS<span>version 2.1</span></div>
    <dl>
      <dt>Machine</dt><dd>Marlow Works KM-2</dd>
      <dt>Memory</dt><dd>640 KB, of which 12 KB is recipes</dd>
      <dt>Disk</dt><dd>One floppy, labeled "do not"</dd>
      <dt>Network</dt><dd>Seanet, via a wire out the window</dd>
      <dt>Lighthouses</dt><dd>1</dd>
    </dl>
    <p>Built for lighthouses and the people in them.</p>`;
  return {};
}

// ---------------- styles ----------------

export const appsCss = `
.np-btn{min-height:32px;padding:0 10px;border:2px solid #0d1a24;border-radius:5px;background:#f6efdf;color:#0d1a24;font:600 12.5px var(--f-mono);cursor:pointer;box-shadow:2px 2px 0 rgba(13,26,36,.35)}
.np-btn:hover{background:#fff8e8}.np-btn:active{transform:translate(1px,1px);box-shadow:none}

/* notepad */
.np{display:flex;flex-direction:row!important;background:#efe6d2;min-height:0}
.np-side{width:200px;flex:none;overflow:auto;border-right:2px solid #0d1a24;background:#e6dbc2;padding:8px 6px}
.np-h{font:600 10.5px var(--f-mono);letter-spacing:.14em;text-transform:uppercase;color:#7a6b4c;padding:8px 6px 4px}
.np-f{display:flex;align-items:center;gap:6px;width:100%;border:0;background:none;padding:6px;border-radius:4px;font:13px var(--f-mono);color:#0d1a24;cursor:pointer;text-align:left;min-height:34px;word-break:break-all}
.np-f:hover{background:#d8cbae}.np-f.on{background:#1d3b53;color:#f6efdf}
.np-fi{width:18px;height:18px;flex:none}
.np-empty{font:12px var(--f-mono);color:#8a7c60;padding:4px 8px}
.np-new{margin:10px 4px 4px;width:calc(100% - 8px);min-height:36px;border:2px dashed #7a6b4c;border-radius:5px;background:none;font:600 12.5px var(--f-mono);color:#5a4c30;cursor:pointer}
.np-new:hover{background:#fff8e8}
.np-main{flex:1;min-width:0;display:flex;flex-direction:column}
.np-bar{display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:2px solid #0d1a24;background:#e2d5b8;min-height:44px}
.np-pick{display:none;flex:1;min-width:0;height:38px;font:16px var(--f-mono);border:2px solid #0d1a24;border-radius:5px;background:#fffdf6;color:#0d1a24}
.np-name{font:600 13.5px var(--f-mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.np-flag{font:600 10.5px var(--f-mono);text-transform:uppercase;letter-spacing:.1em;color:#a0442f;margin-right:auto}
.np-ta{flex:1;min-height:0;resize:none;border:0;outline:none;padding:14px 16px;font:16px/1.6 var(--f-mono);color:#1c262d;
  background:#fffdf6 repeating-linear-gradient(180deg,transparent 0 calc(1.6em - 1px),rgba(47,111,143,.13) calc(1.6em - 1px) 1.6em);background-attachment:local;background-position:0 14px}
.np.ro .np-ta{color:#2a3640;background-color:#fbf7ec}
.np-st{white-space:nowrap;overflow:hidden;display:flex;justify-content:space-between;gap:8px;padding:3px 10px;font:11.5px var(--f-mono);color:#5a666e;background:#e2d5b8;border-top:2px solid #0d1a24}
.kc-compact .np-side{display:none}
.kc-compact .np-pick{display:block}
.kc-compact .np-name{display:none}
.kc-compact .np-flag{display:none}
.kc-compact .np-btn{min-height:38px}

/* paint */
.pt{display:flex;flex-direction:column;background:#d9ccb0;min-height:0}
.pt-tools{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:6px 8px;border-bottom:2px solid #0d1a24;background:#e2d5b8}
.pt-grp{display:flex;gap:4px;align-items:center;flex-wrap:wrap}
.pt-size{width:36px;height:36px;display:grid;place-items:center;border:2px solid #0d1a24;border-radius:5px;background:#f6efdf;cursor:pointer;padding:0}
.pt-size i{display:block;border-radius:50%;background:#0d1a24}
.pt-size.on{background:#ffd9a0;box-shadow:inset 0 0 0 2px #fff}
.pt-pal{display:grid;grid-template-columns:repeat(12,22px);gap:3px}
.pt-c{width:22px;height:22px;border:2px solid #0d1a24;border-radius:4px;background:var(--c);cursor:pointer;padding:0}
.pt-c.on{outline:3px solid #d8553f;outline-offset:1px}
.pt-t{min-height:36px;padding:0 10px;border:2px solid #0d1a24;border-radius:5px;background:#f6efdf;font:600 12.5px var(--f-mono);cursor:pointer;color:#0d1a24}
.pt-t.on{background:#1d3b53;color:#fff}
.pt-wrap{flex:1;min-height:0;position:relative;margin:8px;border:2px solid #0d1a24;box-shadow:3px 3px 0 rgba(13,26,36,.4);background:#fffdf7;overflow:hidden}
.pt-cv{position:absolute;left:0;top:0;touch-action:none;cursor:crosshair;display:block}
.kc-compact .pt-pal{grid-template-columns:repeat(6,30px);gap:4px}
.kc-compact .pt-c{width:30px;height:30px}
.kc-compact .pt-size,.kc-compact .pt-t{height:40px;min-height:40px}
.kc-compact .pt-size{width:40px}

/* reef sweeper */
.rs{display:flex;flex-direction:column;align-items:center;background:#cdbf9f;min-height:0;padding:8px 8px 6px;gap:6px}
.rs-top{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;max-width:440px;background:#e2d5b8;border:2px solid #0d1a24;border-radius:6px;padding:6px 8px;box-shadow:inset 2px 2px 0 #fff8e8}
.rs-led{background:#140c08;border:2px solid #0d1a24;border-radius:3px;padding:2px 6px}
.rs-led span{font:700 22px/1 var(--f-mono);color:#ff5a3c;letter-spacing:.06em;text-shadow:0 0 6px rgba(255,90,60,.6)}
.rs-face{width:44px;height:44px;display:grid;place-items:center;border:2px solid #0d1a24;border-radius:6px;background:#f6efdf;cursor:pointer;box-shadow:2px 2px 0 rgba(13,26,36,.4);padding:0}
.rs-face:active{transform:translate(1px,1px);box-shadow:none}
.rs-opts{display:flex;gap:8px;width:100%;max-width:440px;justify-content:space-between}
.rs-flagmode{display:flex;align-items:center;gap:6px;min-height:38px;padding:0 10px;border:2px solid #0d1a24;border-radius:5px;background:#f6efdf;font:600 12.5px var(--f-mono);cursor:pointer;color:#0d1a24}
.rs-flagmode.on{background:#d8553f;color:#fff}
.rs-fi{width:18px;height:18px;display:inline-block}
.rs-lvl{min-height:38px;border:2px solid #0d1a24;border-radius:5px;background:#f6efdf;font:600 14px var(--f-mono);padding:0 6px;color:#0d1a24}
.rs-board-wrap{flex:1;min-height:0;width:100%;display:grid;place-items:center;overflow:auto}
.rs-board{--cell:30px;display:grid;grid-template-columns:repeat(var(--w),var(--cell));grid-auto-rows:var(--cell);border:3px solid #0d1a24;border-radius:4px;background:#0d1a24;gap:1px;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.rs-c{width:var(--cell);height:var(--cell);border:0;padding:3px;margin:0;cursor:pointer;font:700 calc(var(--cell)*.55)/1 var(--f-mono);color:transparent;
  background:#2f6f8f linear-gradient(180deg,rgba(255,255,255,.18),rgba(0,0,0,.12));position:relative;display:grid;place-items:center}
.rs-c::before{content:"";position:absolute;left:18%;right:18%;top:48%;height:3px;border-radius:3px;border-top:2px solid rgba(190,230,245,.45)}
.rs-c:hover{background-color:#3b82a3}
.rs-c:focus-visible{outline:2px solid #ffd9a0;outline-offset:-3px;z-index:1}
.rs-c.open{background:#ead9b0;cursor:default;animation:rsopen .25s backwards}
.rs-c.open::before,.rs-c.flag::before{display:none}
@keyframes rsopen{from{background:#8fc6d8;transform:scale(.7)}}
.rs-c.flag{background:#2f6f8f}
.rs-c[data-n="1"]{color:#1f5fbf}.rs-c[data-n="2"]{color:#2f7a3f}.rs-c[data-n="3"]{color:#c43c2c}.rs-c[data-n="4"]{color:#24307a}
.rs-c[data-n="5"]{color:#7a2a24}.rs-c[data-n="6"]{color:#1f7a7a}.rs-c[data-n="7"]{color:#0d1a24}.rs-c[data-n="8"]{color:#6b6b6b}
.rs-c.rock{background:#9fc0cc}.rs-c.boom{background:#d8553f;animation:rsboom .5s}
.rs-c.wrong{background:#f2b3a3}
@keyframes rsboom{30%{transform:scale(1.25)}}
.rs.won .rs-board{box-shadow:0 0 0 3px #ffd9a0,0 0 30px rgba(255,217,160,.6)}
.rs-msg{font:13px/1.35 var(--f-body);color:#2a3640;text-align:center;min-height:2.7em;max-width:440px}
.rs.won .rs-msg{color:#1f6a35;font-weight:600}.rs.lost .rs-msg{color:#a0442f;font-weight:600}

/* tape deck */
.td{display:flex;flex-direction:column;background:#2a2d31;color:#e9eef2;min-height:0;overflow:auto;padding:12px;gap:10px}
.td-deck{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:stretch}
.td-cass{position:relative;flex:none;width:240px;height:160px;background:linear-gradient(#4a4f56,#3a3e44);border:2px solid #0d1a24;border-radius:8px;box-shadow:inset 0 2px 0 rgba(255,255,255,.12),3px 3px 0 rgba(0,0,0,.4)}
.td-label{position:absolute;left:12px;right:12px;top:10px;height:106px;background:#f3e3b8;border-radius:4px;color:#2a1d10;padding:6px 10px;
  background-image:linear-gradient(180deg,transparent 22px,#d8553f 22px,#d8553f 24px,transparent 24px,transparent 30px,#2f6f8f 30px,#2f6f8f 31px,transparent 31px)}
.td-side{font:700 11px var(--f-mono);letter-spacing:.1em}
.td-title{position:absolute;left:10px;right:10px;top:22px;font:700 23px/26px var(--f-hand);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.td-by{position:absolute;left:0;right:0;text-align:center;bottom:1px;font:600 14px/16px var(--f-hand);color:#6b5434}
.td-win{position:absolute;left:50px;right:50px;top:60px;height:36px;background:#1a1c1f;border:2px solid #0d1a24;border-radius:18px;display:flex;align-items:center;justify-content:space-between;padding:0 6px}
.td-reel{width:28px;height:28px;border-radius:50%;background:#e9e3d2;display:grid;place-items:center;transform:rotate(var(--spin,0deg))}
.td-reel i{width:12px;height:12px;border-radius:50%;background:#1a1c1f;box-shadow:0 0 0 3px #e9e3d2,0 0 0 4px #1a1c1f;position:relative}
.td-reel::before{content:"";position:absolute;width:28px;height:4px;background:#1a1c1f;opacity:.0}
.td-reel.l{box-shadow:0 0 0 6px #4a3424}.td-reel.r{box-shadow:0 0 0 3px #4a3424}
.td-tape{flex:1;height:2px;background:#4a3424;margin:0 6px}
.td-screws{position:absolute;inset:0;pointer-events:none}
.td-screws i{position:absolute;width:6px;height:6px;border-radius:50%;background:#8a9097;border:1px solid #0d1a24}
.td-screws i:nth-child(1){left:4px;top:4px}.td-screws i:nth-child(2){right:4px;top:4px}.td-screws i:nth-child(3){left:4px;bottom:4px}.td-screws i:nth-child(4){right:4px;bottom:4px}
.td-cass::after{content:"";position:absolute;left:60px;right:60px;bottom:0;height:30px;background:#2f3338;border:2px solid #0d1a24;border-bottom:0;clip-path:polygon(10% 0,90% 0,100% 100%,0 100%)}
.td-viz{width:100%;height:160px;background:#101214;border:2px solid #0d1a24;border-radius:6px;display:block}
.td-ctl{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.td-b{width:48px;height:44px;display:grid;place-items:center;border:2px solid #0d1a24;border-radius:6px;background:linear-gradient(#d9dde1,#b7bdc3);color:#1a1c1f;cursor:pointer;box-shadow:0 3px 0 #0d1a24;padding:0}
.td-b:active{transform:translateY(2px);box-shadow:0 1px 0 #0d1a24}
.td-play{background:linear-gradient(#ffd9a0,#e0a95c)}
.td-vol{display:flex;align-items:center;gap:6px;margin-left:auto;font:600 11px var(--f-mono);color:#93a4b0;text-transform:uppercase;letter-spacing:.1em}
.td-vol input{width:110px;accent-color:#ffb760}
.td-list{list-style:none;margin:0;padding:0;border:2px solid #0d1a24;border-radius:6px;background:#1c1f22;overflow:hidden}
.td-list button{display:flex;align-items:center;gap:12px;width:100%;min-height:42px;border:0;border-bottom:1px solid #2f3338;background:none;color:#cfd8de;padding:0 12px;cursor:pointer;font:14px var(--f-body);text-align:left}
.td-list li:last-child button{border-bottom:0}
.td-list button:hover{background:#262a2e}
.td-list button.on{color:#ffd9a0;background:#2a2620}
.td-n{font:600 12px var(--f-mono);color:#93a4b0;width:24px}.td-tn{flex:1}.td-bpm{font:12px var(--f-mono);color:#6d7a83}
.td-list button.on .td-n::before{content:"";display:inline-block;width:0;height:0;border-left:7px solid #ffb760;border-top:5px solid transparent;border-bottom:5px solid transparent;margin-right:4px}
.td-hint{font:13px var(--f-body);color:#ffd9a0;background:#3a3020;border:1px solid #6b5434;border-radius:6px;padding:8px 10px}
.kc-compact .td-deck{grid-template-columns:1fr}
.kc-compact .td-cass{margin:0 auto}
.kc-compact .td-viz{height:70px}

/* trash */
.tr{display:flex;flex-direction:column;background:#efe6d2;min-height:0}
.tr-bar{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;background:#e2d5b8;border-bottom:2px solid #0d1a24;font:12.5px var(--f-mono)}
.tr-files{padding:16px}
.tr-file{display:flex;flex-direction:column;align-items:center;gap:6px;width:150px;border:2px solid transparent;border-radius:6px;background:none;padding:8px;cursor:pointer;font:12.5px var(--f-mono);color:#0d1a24;word-break:break-all}
.tr-file:hover,.tr-file:focus-visible{border-color:#1d3b53;background:#fff8e8;outline:none}
.tr-fi{width:44px;height:44px}
.tr-file.wobble{animation:trw .5s}
@keyframes trw{20%{transform:rotate(-6deg)}40%{transform:rotate(5deg)}60%{transform:rotate(-3deg)}80%{transform:rotate(2deg)}}
.tr-view{flex:1;min-height:0;display:flex;flex-direction:column;padding:10px;gap:8px}
.tr-view[hidden],.tr-files[hidden]{display:none}
.tr-backbtn{align-self:flex-start}
.tr-pre{flex:1;min-height:0;overflow:auto;margin:0;white-space:pre-wrap;font:14.5px/1.55 var(--f-mono);background:#fffdf6;border:2px solid #0d1a24;padding:12px 14px;color:#1c262d}
.tr-msg{font:13px var(--f-body);color:#a0442f;padding:0 14px 10px;min-height:1.5em}

/* settings */
.st{background:#efe6d2;padding:12px 16px;overflow:auto;color:#1c262d;min-height:0}
.st h3{font:700 18px var(--f-display);text-transform:uppercase;letter-spacing:.06em;margin:4px 0 8px;color:#1d3b53}
.st-wps{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;margin-bottom:14px}
.st-wp{display:flex;flex-direction:column;gap:4px;border:2px solid transparent;border-radius:6px;padding:4px;background:none;cursor:pointer;font:600 12.5px var(--f-mono);color:#0d1a24}
.st-wp.on{border-color:#d8553f;background:#fff8e8}
.st-prev{display:block;height:64px;border:2px solid #0d1a24;border-radius:4px}
.st-row{display:flex;align-items:center;gap:10px;min-height:40px;font:14px var(--f-body);cursor:pointer}
.st-row input{width:20px;height:20px;accent-color:#1d3b53}
.st-note{font:12.5px var(--f-mono);color:#6b767d}

/* about */
.ab{background:#efe6d2;padding:16px 20px;text-align:center;color:#1c262d;overflow:auto;min-height:0}
.ab-logo{width:64px;height:64px;margin:4px auto 6px}
.ab-name{font:800 34px/1 var(--f-display);letter-spacing:.04em;color:#1d3b53}
.ab-name span{display:block;font:500 12px var(--f-mono);letter-spacing:.1em;color:#7a6b4c;margin-top:4px}
.ab dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;text-align:left;font:13px var(--f-mono);margin:14px 0 10px}
.ab dt{color:#7a6b4c}.ab dd{margin:0}
.ab p{font:600 20px var(--f-hand);color:#8a4a2b;margin:6px 0 0}
`;
