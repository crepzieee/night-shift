import { watch, add, remember } from './db.js';
import { timeAgo } from './util.js';

const LORE = [
  { text: "If you're reading this, you're the keeper now. Keep it lit. Write something for whoever comes next.", name: 'H. Marlow', date: '2 Feb 1987' },
  { text: 'Something sings under the water on clear nights. The radio picks it up near 1390. Nobody believes me.', name: 'H. Marlow', date: '11 Aug 1974' },
  { text: 'Tinned peaches for Christmas. Lit the lamp at 15:52. The ships went by blinking. I think that counts as company.', name: 'H. Marlow', date: '24 Dec 1966' },
  { text: 'Fog three days running. The bell buoy sounds like someone humming a song I almost know.', name: 'H. Marlow', date: '19 Oct 1961' },
  { text: "Took over the light from old Pell today. He says talk to the lamp if the nights get long. I said I'd rather talk to the gulls.", name: 'H. Marlow', date: '3 Mar 1958' },
];
const PER = 4;

export const css = `
.panel-log .book{position:relative;width:min(1060px,94vw);max-height:88vh;display:grid;grid-template-columns:1fr 1fr;
  background:#2a1a12;border-radius:10px;padding:14px;box-shadow:0 40px 120px rgba(0,0,0,.7),inset 0 0 0 2px #3d281c;}
.panel-log .page{position:relative;background:#efe5cf;color:#2b2118;padding:clamp(22px,3vw,40px);min-height:min(620px,78vh);
  background-image:linear-gradient(90deg,rgba(0,0,0,.08),rgba(0,0,0,0) 8%),repeating-linear-gradient(#0000 0 31px,rgba(70,90,120,.18) 31px 32px);
  background-position:0 0,0 18px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.panel-log .page.l{border-radius:6px 0 0 6px;box-shadow:inset -18px 0 30px -18px rgba(60,40,20,.55)}
.panel-log .page.r{border-radius:0 6px 6px 0;box-shadow:inset 18px 0 30px -18px rgba(60,40,20,.55);
  background-image:linear-gradient(270deg,rgba(0,0,0,.08),rgba(0,0,0,0) 8%),repeating-linear-gradient(#0000 0 31px,rgba(70,90,120,.18) 31px 32px)}
.panel-log h2{font:700 clamp(34px,4vw,46px)/1 var(--f-hand);margin:0;color:#3a2a1c}
.panel-log .sub{font:15px/1.5 var(--f-body);color:#5d4a38;margin:0}
.panel-log textarea,.panel-log input{font:24px/32px var(--f-hand);color:#1d2a4a;background:transparent;border:0;outline:0;width:100%;resize:none;padding:0}
.panel-log textarea{min-height:160px;flex:1}
.panel-log textarea::placeholder,.panel-log input::placeholder{color:#8a7a66}
.panel-log .sign{display:flex;align-items:baseline;gap:8px;border-top:1px dashed rgba(60,40,20,.3);padding-top:6px}
.panel-log .sign span{font:15px var(--f-body);color:#6b5847;white-space:nowrap}
.panel-log .row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.panel-log .ink{font:600 16px var(--f-body);background:#2b2118;color:#f3e9d2;border:0;border-radius:999px;padding:12px 22px;min-height:44px;cursor:pointer}
.panel-log .ink:disabled{opacity:.45;cursor:default}
.panel-log .ink:focus-visible,.panel-log .pg:focus-visible{outline:2px solid #b8532f;outline-offset:3px}
.panel-log .count{font:13px var(--f-mono);color:#7d6a57}
.panel-log .status{font:15px var(--f-body);color:#6b3d1f;min-height:1.4em;margin:0}
.panel-log .fine{font:13px/1.45 var(--f-body);color:#7d6a57;margin:0;margin-top:auto}
.panel-log .entries{display:flex;flex-direction:column;gap:18px;flex:1}
.panel-log .e p{font:24px/30px var(--f-hand);margin:0;color:#1d2a4a;overflow-wrap:anywhere}
.panel-log .e.old p{color:#5a3a22}
.panel-log .e small{display:block;font:14px var(--f-body);color:#7d6a57;margin-top:4px}
.panel-log .e.fresh p{animation:inkIn 1.2s ease both}
@keyframes inkIn{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}
.panel-log .empty{font:22px/1.4 var(--f-hand);color:#7d6a57}
.panel-log .pager{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid rgba(60,40,20,.2);padding-top:10px}
.panel-log .pg{font:600 15px var(--f-body);background:none;border:1px solid rgba(60,40,20,.35);color:#3a2a1c;border-radius:999px;padding:10px 16px;min-height:44px;cursor:pointer}
.panel-log .pg:disabled{opacity:.3;cursor:default}
.panel-log .pn{font:13px var(--f-mono);color:#7d6a57;white-space:nowrap}
.panel-log .spine{position:absolute;left:50%;top:14px;bottom:14px;width:2px;background:rgba(40,25,15,.5);transform:translateX(-1px)}
@media(max-width:760px){
  .panel-log .book{grid-template-columns:1fr;overflow:auto;padding:8px;max-height:84vh}
  .panel-log .page{min-height:0;border-radius:6px!important;box-shadow:none!important}
  .panel-log .page.l{margin-bottom:8px}
  .panel-log .spine{display:none}
  .panel-log textarea{min-height:120px}
}`;

export function createLogbookPanel({ sound, onClose }) {
  const el = document.createElement('div');
  el.className = 'panel panel-log';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', "The keeper's log");
  el.innerHTML = `
    <button class="panel-close" type="button">Back to the room</button>
    <div class="book">
      <div class="spine"></div>
      <form class="page l" autocomplete="off">
        <h2>The keeper's log</h2>
        <p class="sub">Leave a note for whoever keeps the light next. A thought, a warning, a weather report. Anything.</p>
        <textarea maxlength="240" placeholder="Dear next keeper," aria-label="Your note"></textarea>
        <label class="sign"><span>Signed,</span><input maxlength="40" placeholder="a keeper" aria-label="Sign it (optional)"></label>
        <div class="row"><button class="ink" type="submit" disabled>Write it in</button><span class="count">0 / 240</span></div>
        <p class="status" aria-live="polite"></p>
        <p class="fine">Notes are public to everyone who visits. Be kind to the next keeper.<span class="where"></span></p>
      </form>
      <div class="page r">
        <div class="entries" aria-live="polite"></div>
        <div class="pager"><button class="pg prev" type="button">Newer</button><span class="pn"></span><button class="pg next" type="button">Older pages</button></div>
      </div>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const ta = $('textarea'), nm = $('input'), btn = $('.ink'), count = $('.count'), status = $('.status'), where = $('.where');
  const list = $('.entries'), pn = $('.pn'), prev = $('.prev'), next = $('.next');
  let items = [], page = 0, isOpen = false, unsub = null, freshId = null, lastSent = 0, shared = null;

  $('.panel-close').addEventListener('click', () => onClose());
  ta.addEventListener('input', () => {
    count.textContent = `${ta.value.length} / 240`;
    btn.disabled = ta.value.trim().length < 2;
    if (Math.random() < 0.25) sound.ui('write');
  });
  prev.addEventListener('click', () => { if (page > 0) { page--; sound.ui('page'); render(); } });
  next.addEventListener('click', () => { page++; sound.ui('page'); render(); });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (text.length < 2) return;
    const wait = 20000 - (Date.now() - lastSent);
    if (wait > 0) { status.textContent = `The ink's still wet. Give it ${Math.ceil(wait / 1000)} seconds.`; return; }
    btn.disabled = true;
    status.textContent = 'Writing...';
    sound.ui('write');
    const res = await add('logbook', { text, name: nm.value.trim() });
    lastSent = Date.now();
    remember('logbook', res.id);
    freshId = res.id;
    if (!res.shared) {
      // local fallback: watch won't fire, so merge manually
      items = [{ id: res.id, text, name: nm.value.trim(), at: Date.now() }, ...items.filter((i) => i.id !== res.id)];
    }
    ta.value = ''; count.textContent = '0 / 240';
    status.textContent = res.shared ? 'Written in. The next keeper will see it.' : 'Written in, but only on this device for now.';
    page = 0;
    render();
  });

  function all() {
    return items.map((i) => ({ ...i, kind: 'v' })).concat(LORE.map((l) => ({ ...l, kind: 'lore' })));
  }

  function render() {
    const arr = all();
    const pages = Math.max(1, Math.ceil(arr.length / PER));
    page = Math.min(page, pages - 1);
    list.textContent = '';
    if (items.length === 0 && page === 0) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = shared === null ? 'Turning pages...' : 'No new keepers yet. Be the first to sign since Marlow.';
      list.append(p);
    }
    arr.slice(page * PER, page * PER + PER).forEach((it) => {
      const d = document.createElement('div');
      d.className = 'e' + (it.kind === 'lore' ? ' old' : '') + (it.id && it.id === freshId ? ' fresh' : '');
      const p = document.createElement('p');
      p.textContent = it.text;
      const s = document.createElement('small');
      s.textContent = it.kind === 'lore' ? `${it.name}, ${it.date}` : `${it.name || 'a keeper'}, ${timeAgo(it.at)}`;
      d.append(p, s);
      list.append(d);
    });
    pn.textContent = `Page ${page + 1} of ${pages}`;
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
  }

  function subscribe() {
    if (unsub) return;
    unsub = watch('logbook', (res) => {
      if (res.shared) items = res.items;
      else {
        // merge local with what we had
        const seen = new Set(items.map((i) => i.id));
        items = items.concat(res.items.filter((i) => !seen.has(i.id))).sort((a, b) => b.at - a.at);
      }
      shared = res.shared;
      where.textContent = res.shared ? '' : ' Right now the shared log is out of reach, so notes stay on this device.';
      render();
    });
  }

  render();
  return {
    el,
    open() {
      isOpen = true;
      el.classList.add('open');
      subscribe();
      render();
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch {} }, 450);
    },
    close() { isOpen = false; el.classList.remove('open'); status.textContent = ''; },
    update() {},
    get isOpen() { return isOpen; },
  };
}
