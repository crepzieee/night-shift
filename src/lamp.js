import { add, fetchList, mine, remember } from './db.js';
import { timeAgo } from './util.js';

const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
const toMorse = (s) => s.toUpperCase().split('').map((c) => (c === ' ' ? '/' : MORSE[c] || '')).filter(Boolean).join(' ');

export const css = `
.panel-lamp .card{position:relative;width:min(560px,92vw);max-height:88vh;overflow:auto;border-radius:18px;padding:clamp(22px,4vw,38px);
  background:radial-gradient(120% 80% at 50% 0%,#1f2a33 0%,#0b1117 70%);color:var(--ink);
  box-shadow:0 40px 120px rgba(0,0,0,.7),inset 0 0 0 1px rgba(184,145,79,.45),inset 0 0 0 6px #0b1117,inset 0 0 0 7px rgba(184,145,79,.2)}
.panel-lamp h2{font:800 clamp(34px,6vw,48px)/1 var(--f-display);margin:0 0 10px;color:var(--lamp)}
.panel-lamp p{margin:0 0 14px;font:16px/1.55 var(--f-body);color:#c4ced6}
.panel-lamp textarea{width:100%;min-height:110px;font:18px/1.5 var(--f-body);color:var(--ink);background:rgba(255,255,255,.04);
  border:1px solid rgba(184,145,79,.35);border-radius:12px;padding:14px;resize:none;outline:0}
.panel-lamp textarea:focus-visible{border-color:var(--lamp);box-shadow:0 0 0 3px rgba(255,217,160,.18)}
.panel-lamp .morse{font:13px/1.5 var(--f-mono);color:var(--lampHot);min-height:2.6em;margin:10px 0 16px;overflow-wrap:anywhere;opacity:.85;letter-spacing:.06em}
.panel-lamp .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.panel-lamp .go{font:700 17px var(--f-body);background:var(--lamp);color:#1c1208;border:0;border-radius:999px;padding:13px 26px;min-height:46px;cursor:pointer;
  box-shadow:0 0 40px rgba(255,200,120,.35)}
.panel-lamp .go:disabled{opacity:.4;box-shadow:none;cursor:default}
.panel-lamp .ghost{font:600 16px var(--f-body);background:none;color:var(--ink);border:1px solid rgba(233,238,242,.3);border-radius:999px;padding:12px 20px;min-height:46px;cursor:pointer}
.panel-lamp button:focus-visible{outline:2px solid var(--lamp);outline-offset:3px}
.panel-lamp .count{font:13px var(--f-mono);color:var(--dim);margin-left:auto}
.panel-lamp .status{font:14px var(--f-body);color:var(--dim);min-height:1.3em;margin:12px 0 0}
.panel-lamp blockquote{margin:6px 0 10px;font:600 clamp(24px,4.4vw,32px)/1.25 var(--f-body);color:#fff4e2;overflow-wrap:anywhere;
  text-shadow:0 0 28px rgba(255,200,130,.35)}
.panel-lamp .from{font:14px var(--f-body);color:var(--dim);margin-bottom:22px}
.panel-lamp .reply{display:none}
.panel-lamp.replying .reply{display:block}
.panel-lamp.replying .write{display:none}
.panel-lamp .reply .eyebrow{font:15px var(--f-body);color:var(--lampHot);margin-bottom:6px}
.panel-lamp.flashing{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;pointer-events:none!important}
.panel-lamp.flashing .panel-close{opacity:0}
.panel-lamp{transition:opacity .45s,background .6s,backdrop-filter .6s}
.panel-lamp.flashing .card{opacity:0;transform:scale(.97);transition:opacity .4s,transform .4s}
.panel-lamp .card{transition:opacity .5s,transform .5s}
`;

export function createLampPanel({ sound, onClose, room }) {
  const el = document.createElement('div');
  el.className = 'panel panel-lamp';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Signal lamp');
  el.innerHTML = `
    <button class="panel-close" type="button">Back to the room</button>
    <div class="card">
      <form class="write" autocomplete="off">
        <h2>Signal lamp</h2>
        <p>Flash a message out to sea. Somewhere out there, another keeper flashed one back. You'll get theirs, someone else gets yours.</p>
        <textarea maxlength="140" placeholder="Say something to a stranger in the dark" aria-label="Your message"></textarea>
        <div class="morse" aria-hidden="true"></div>
        <div class="row"><button class="go" type="submit" disabled>Flash it</button><span class="count">0 / 140</span></div>
        <p class="status" aria-live="polite"></p>
      </form>
      <div class="reply" aria-live="polite">
        <div class="eyebrow"></div>
        <blockquote></blockquote>
        <div class="from"></div>
        <div class="row"><button class="go again" type="button">Send another</button><button class="ghost back" type="button">Back to the room</button></div>
      </div>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const ta = $('textarea'), go = $('.go'), morse = $('.morse'), count = $('.count'), status = $('.status');
  const eyebrow = $('.eyebrow'), quote = $('blockquote'), from = $('.from');
  let isOpen = false, busy = false, lastSent = 0;

  $('.panel-close').addEventListener('click', () => { if (!busy) onClose(); });
  $('.back').addEventListener('click', () => onClose());
  $('.again').addEventListener('click', () => { el.classList.remove('replying'); sound.ui('click'); });
  ta.addEventListener('input', () => {
    count.textContent = `${ta.value.length} / 140`;
    go.disabled = ta.value.trim().length < 1;
    morse.textContent = toMorse(ta.value).slice(0, 260);
  });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text || busy) return;
    const wait = 20000 - (Date.now() - lastSent);
    if (wait > 0) { status.textContent = `The lamp's still hot. Try again in ${Math.ceil(wait / 1000)} seconds.`; return; }
    busy = true;
    go.disabled = true;
    status.textContent = '';
    const saving = add('bottles', { text });
    const pool = fetchList('bottles', 120);
    el.classList.add('flashing');
    try { await (room && room.flashLamp ? room.flashLamp({ onFlash: () => sound.ui('shutter'), onReply: () => sound.ui('blip') }) : new Promise((r) => setTimeout(r, 2500))); } catch {}
    const res = await saving;
    remember('bottles', res.id);
    lastSent = Date.now();
    const { items } = await pool;
    const skip = mine('bottles');
    const others = items.filter((i) => !skip.has(i.id) && i.text);
    if (others.length) {
      const pick = others[Math.floor(Math.random() * others.length)];
      eyebrow.textContent = 'A light blinked back from the dark:';
      quote.textContent = `"${pick.text}"`;
      from.textContent = `From another keeper, ${timeAgo(pick.at)}.`;
    } else {
      eyebrow.textContent = 'Nothing blinked back.';
      quote.textContent = "The sea's quiet tonight. You're the first light out here.";
      from.textContent = res.shared ? "Yours is out there now, waiting for the next keeper to find it." : 'Yours is saved on this device for now. The shared sea is out of reach.';
    }
    ta.value = ''; morse.textContent = ''; count.textContent = '0 / 140';
    el.classList.remove('flashing');
    el.classList.add('replying');
    sound.ui('blip');
    busy = false;
  });

  return {
    el,
    open() {
      isOpen = true;
      el.classList.remove('replying', 'flashing');
      el.classList.add('open');
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch {} }, 450);
    },
    close() { if (busy) return; isOpen = false; el.classList.remove('open', 'flashing'); },
    update() {},
    get isOpen() { return isOpen; },
    get busy() { return busy; },
  };
}
