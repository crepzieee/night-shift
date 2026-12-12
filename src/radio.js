// Night Shift: the keeper's radio. A vintage AM set with five stations and one that isn't listed.

const F_MIN = 530, F_MAX = 1700, F_START = 595;
const WIDTH = 14, HIDDEN_WIDTH = 7;
const LOOKAHEAD = 0.6;

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- station timelines (pure data, used by both audio and captions) ----------

function buildMorse() {
  const msg = 'CQ CQ DE NIGHT SHIFT  THE LIGHT IS ON  IS ANYONE AWAKE  K';
  const u = 1.2 / 16; // 16 wpm
  const tones = [], chars = [];
  let t = 1.0;
  for (const ch of msg) {
    if (ch === ' ') { t += 4 * u; chars.push({ ch: ' ', start: t, end: t, els: [] }); continue; }
    const code = MORSE[ch] || '';
    const c = { ch, start: t, els: [] };
    for (const s of code) {
      const d = s === '.' ? u : 3 * u;
      tones.push({ t, d });
      c.els.push({ s, t });
      t += d + u;
    }
    c.end = t - u;
    chars.push(c);
    t += 2 * u; // inter-character gap (3u total)
  }
  return { tones, chars, L: t + 5 };
}

function buildNumbers() {
  const ev = [];
  let t = 0.8;
  const chime = [mtof(81), mtof(85), mtof(76)];
  chime.forEach((f, i) => ev.push({ kind: 'chime', t: t + i * 0.62, f }));
  t += 0.62 * 3 + 1.8;
  const digits = [1, 4, 7, 7];
  const marks = []; // {t, text}
  let shown = '';
  for (let g = 0; g < 3; g++) {
    digits.forEach((dg, di) => {
      if (dg === 0) { ev.push({ kind: 'pip', t, d: 0.8 }); t += 0.8; }
      else {
        for (let k = 0; k < dg; k++) { ev.push({ kind: 'pip', t, d: 0.075 }); t += 0.075 + (k < dg - 1 ? 0.11 : 0); }
      }
      shown += (di === 0 ? (g ? ' / ' : '') : ' ') + dg;
      marks.push({ t, text: shown });
      t += 0.95;
    });
    t += 2.1;
  }
  return { ev, marks, L: t + 3.5 };
}

const LULLABY = [
  // [midi, beats]  original melody, slow 3/4 feel. 0 = rest
  [79, 1], [76, 1], [74, 1], [76, 2], [78, 1], [74, 2], [71, 1], [72, 1], [74, 1], [76, 1], [79, 2], [78, 1], [74, 3],
  [76, 1], [74, 1], [71, 1], [69, 2], [71, 1], [74, 1], [78, 2], [76, 1], [74, 1], [72, 1], [71, 1], [74, 3], [0, 3],
];
function buildLullaby() {
  const beat = 0.5;
  const notes = [];
  let t = 0.4;
  let i = 0;
  for (const [m, b] of LULLABY) {
    if (m) notes.push({ t: t + (i % 3 === 0 ? 0.03 : 0), f: mtof(m) });
    t += b * beat * (1 + 0.04 * Math.sin(i * 1.7));
    i++;
  }
  return { notes, L: t };
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function buildWhale() {
  const r = seeded(7);
  const calls = [];
  let t = 0.6;
  for (let i = 0; i < 5; i++) {
    const d = 2.2 + r() * 2.2;
    const f0 = 380 + r() * 260;
    const pts = [f0, f0 * (1.25 + r() * 0.5), f0 * (0.8 + r() * 0.5), f0 * (0.6 + r() * 0.3)];
    calls.push({ t, d, pts, vib: 4 + r() * 3 });
    t += d + 2.5 + r() * 3.5;
  }
  return { calls, L: t + 2 };
}

function buildBuoy() {
  return {
    horns: [0.5, 12.5],
    bells: [{ t: 4.2, f: 520 }, { t: 9.1, f: 548 }, { t: 17.6, f: 520 }, { t: 19.3, f: 497 }],
    L: 24,
  };
}

const PADS = [
  [65, 69, 72, 76], // F maj7
  [64, 67, 71, 74], // E min7
  [62, 65, 69, 72], // D min7
  [58, 62, 65, 69], // Bb maj7
];
const HIDDEN_LINES = [
  'You counted the pips. Good.',
  'The last keeper left this for whoever kept listening.',
  'The light was never really the point.',
  'Somebody staying up was.',
  'Thanks for staying up.',
];

const MORSE_T = buildMorse();
const NUM_T = buildNumbers();
const LUL_T = buildLullaby();
const WHALE_T = buildWhale();
const BUOY_T = buildBuoy();

const STATIONS = [
  { id: 'morse', f: 610, name: 'Morse beacon', w: WIDTH, level: 0.5, L: MORSE_T.L },
  { id: 'lullaby', f: 880, name: "Nobody's lullaby", w: WIDTH, level: 0.9, L: LUL_T.L },
  { id: 'numbers', f: 1120, name: 'Numbers, tone coded', w: WIDTH, level: 0.6, L: NUM_T.L },
  { id: 'whale', f: 1390, name: 'Hydrophone relay', w: WIDTH, level: 0.9, L: WHALE_T.L },
  { id: 'hidden', f: 1477, name: 'Unlisted', w: HIDDEN_WIDTH, level: 0.8, L: 16, hidden: true },
  { id: 'buoy', f: 1540, name: 'Bell buoy 7', w: WIDTH, level: 0.75, L: BUOY_T.L },
];

// ---------- captions: pure functions of time since open ----------

function captionFor(st, e) {
  switch (st.id) {
    case 'morse': {
      const tl = e % MORSE_T.L;
      let done = '', cur = '';
      for (const c of MORSE_T.chars) {
        if (c.ch === ' ') { if (tl >= c.start) done += ' '; continue; }
        if (tl >= c.end + 0.02) done += c.ch;
        else if (tl >= c.start) { cur = c.els.filter((x) => x.t <= tl).map((x) => (x.s === '.' ? '·' : '–')).join(''); break; }
        else break;
      }
      done = done.replace(/\s+/g, ' ');
      if (done.length > 34) done = '…' + done.slice(-33);
      return (done + (cur ? '  ' + cur : '')) || '· · ·';
    }
    case 'lullaby': return "Same tune, every night since 1971. Nobody knows who's spinning it.";
    case 'numbers': {
      const tl = e % NUM_T.L;
      let text = '';
      for (const m of NUM_T.marks) { if (m.t <= tl) text = m.text; else break; }
      return text || (tl < 3 ? 'Three chimes.' : 'Listening…');
    }
    case 'whale': return 'Hydrophone relay, two kilometers down. Something big is singing back.';
    case 'buoy': return 'Wren Point. Visibility nil. Horn every twelve seconds.';
    case 'hidden': {
      const per = 5.5, L = HIDDEN_LINES.length * per + 4;
      const tl = e % L;
      const i = Math.min(HIDDEN_LINES.length - 1, Math.floor(tl / per));
      const line = HIDDEN_LINES[i];
      const n = Math.floor((tl - i * per) * 20);
      return line.slice(0, n) + (n < line.length ? '▏' : '');
    }
    default: return '';
  }
}

function garble(text, s, t) {
  if (s > 0.72) return text;
  const k = Math.max(0, (0.72 - s) / 0.57); // 0..1 portion lost
  const tick = Math.floor(t * 6);
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const h = Math.sin((i + 1) * 12.9898 + tick * 78.233) * 43758.5453;
    const r = h - Math.floor(h);
    out += ch !== ' ' && r < k ? (r < k * 0.5 ? '·' : ' ') : ch;
  }
  return out;
}

// ---------- dial SVG ----------

const X0 = 40, X1 = 960; // svg user units of the scale ends (viewBox width 1000)
const fx = (f) => X0 + ((f - F_MIN) / (F_MAX - F_MIN)) * (X1 - X0);
const pct = (f) => (fx(f) / 1000) * 100;

function dialSVG() {
  let ticks = '';
  for (let f = 530; f <= 1700; f += 10) {
    const x = fx(f).toFixed(1);
    const major = f % 100 === 0, mid = f % 50 === 0;
    const h = major ? 30 : mid ? 20 : 11;
    ticks += `<line x1="${x}" y1="${96 - h}" x2="${x}" y2="96" class="${major ? 'tk-M' : mid ? 'tk-m' : 'tk'}"/>`;
  }
  const nums = [600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700];
  let labels = '';
  nums.forEach((f, i) => {
    const alt = i % 2 === 1 ? ' n-alt' : ''; // 60, 80, ... 160 stay on small screens
    labels += `<span class="rd-num${alt}" style="left:${pct(f).toFixed(2)}%">${f / 10}</span>`;
  });
  let marks = '';
  STATIONS.filter((s) => !s.hidden).forEach((s) => {
    marks += `<span class="rd-mk" style="left:${pct(s.f).toFixed(2)}%"></span>`;
  });
  return `<svg class="rd-scale" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <line x1="${X0}" y1="96" x2="${X1}" y2="96" class="base"/>
    <line x1="${X0}" y1="100" x2="${X1}" y2="100" class="base2"/>
    ${ticks}
  </svg>
  <div class="rd-labels" aria-hidden="true">${marks}${labels}
    <span class="rd-unit l">kc</span><span class="rd-unit r">&times;10</span>
    <span class="rd-band">Standard broadcast</span>
    <span class="rd-logged" style="left:${pct(1477).toFixed(2)}%"><i></i>Logged</span>
  </div>`;
}

// ---------- css ----------

export const css = `
.panel-radio *,.panel-radio *::before,.panel-radio *::after{box-sizing:border-box}
.panel-radio{overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.panel-radio .rd-stage{width:min(940px,calc(100vw - 24px));margin:auto;padding:72px 0 28px;display:flex;flex-direction:column;align-items:center;gap:18px;
  transform:translateY(14px) scale(.985);transition:transform .6s cubic-bezier(.2,.8,.2,1)}
.panel-radio.open .rd-stage{transform:none}
.panel-radio .rd-cab{position:relative;width:100%;border-radius:34px 34px 18px 18px;padding:26px 28px 24px;
  background:
    radial-gradient(120% 70% at 50% -10%,rgba(255,210,150,.16),transparent 60%),
    radial-gradient(90% 60% at 50% 120%,rgba(0,0,0,.55),transparent 70%),
    repeating-linear-gradient(92deg,rgba(0,0,0,0) 0 3px,rgba(0,0,0,.09) 3px 4px,rgba(0,0,0,0) 4px 11px,rgba(255,220,170,.035) 11px 12px),
    repeating-radial-gradient(ellipse 380% 22% at 30% 160%,#5a2c15 0 7px,#4a2210 7px 13px,#62331a 13px 19px),
    #4b2412;
  box-shadow:0 40px 90px -20px rgba(0,0,0,.85),0 0 0 1px rgba(255,200,140,.08) inset,0 2px 0 rgba(255,220,180,.18) inset,0 -10px 26px rgba(0,0,0,.45) inset,0 0 120px -30px rgba(255,170,80,calc(.25 + var(--sig,0)*.25))}
.panel-radio .rd-cab::after{content:"";position:absolute;inset:10px;border-radius:26px 26px 12px 12px;border:1px solid rgba(255,214,160,.08);pointer-events:none;
  box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.panel-radio .rd-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 6px 14px;color:var(--brass);
  font-family:var(--f-display);text-transform:uppercase;letter-spacing:.22em;font-size:13px}
.panel-radio .rd-brand{font-weight:800;font-size:20px;letter-spacing:.26em;
  background:linear-gradient(180deg,#f1d79a,#b8914f 55%,#7d5c26);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 1px 0 rgba(0,0,0,.6))}
.panel-radio .rd-model{opacity:.75;font-weight:500}
.panel-radio .rd-freq{font-family:var(--f-mono);letter-spacing:.06em;font-size:13px;color:var(--lamp);text-transform:none;opacity:.9;white-space:nowrap}
.panel-radio .rd-freq b{font-weight:500;font-size:17px;color:#ffe2b0}

.panel-radio .rd-bezel{position:relative;padding:10px;border-radius:18px;
  background:linear-gradient(180deg,#d6b46e,#8a6a31 40%,#5d4320 60%,#b8914f);box-shadow:0 2px 0 rgba(255,235,190,.35) inset,0 -2px 0 rgba(0,0,0,.5) inset,0 8px 22px rgba(0,0,0,.5)}
.panel-radio .rd-dial{position:relative;height:188px;border-radius:10px;overflow:hidden;
  background:#1a0c04;box-shadow:0 0 0 2px #2b1606,0 0 30px rgba(0,0,0,.9) inset}
.panel-radio .rd-glow{position:absolute;inset:0;opacity:calc(.72 + var(--on,1)*.28);
  background:
    radial-gradient(60% 120% at var(--nx,10%) 55%,rgba(255,240,200,calc(.25 + var(--sig,0)*.35)),transparent 60%),
    radial-gradient(130% 150% at 50% 120%,#ffd58a 0%,#f2a64a 34%,#b0581b 64%,#3c1907 100%);
  transition:opacity .8s}
.panel-radio .rd-scale{position:absolute;inset:0;width:100%;height:100%}
.panel-radio .rd-scale .base{stroke:#3a1a06;stroke-width:2.2}
.panel-radio .rd-scale .base2{stroke:#3a1a06;stroke-width:.8;opacity:.6}
.panel-radio .rd-scale .tk{stroke:#3a1a06;stroke-width:1.2;opacity:.75}
.panel-radio .rd-scale .tk-m{stroke:#3a1a06;stroke-width:1.8}
.panel-radio .rd-scale .tk-M{stroke:#2a1104;stroke-width:3}
.panel-radio .rd-scale line{vector-effect:non-scaling-stroke}
.panel-radio .rd-labels{position:absolute;inset:0;pointer-events:none}
.panel-radio .rd-num{position:absolute;top:58%;transform:translateX(-50%);font-family:var(--f-display);font-weight:700;font-size:25px;line-height:1;color:#2a1104;letter-spacing:.02em;text-shadow:0 1px 0 rgba(255,230,180,.35)}
.panel-radio .rd-unit{position:absolute;top:13%;font-family:var(--f-display);font-weight:700;font-size:14px;letter-spacing:.14em;color:#3a1a06;opacity:.8;text-transform:uppercase}
.panel-radio .rd-unit.l{left:2.2%}.panel-radio .rd-unit.r{right:2.2%}
.panel-radio .rd-band{position:absolute;left:0;right:0;bottom:9%;text-align:center;font-family:var(--f-display);font-weight:600;font-size:12px;color:#4a2208;opacity:.55;letter-spacing:.6em;text-transform:uppercase}
.panel-radio .rd-mk{position:absolute;top:51.5%;width:0;height:0;margin-left:-4px;border:4px solid transparent;border-bottom:7px solid rgba(122,42,16,.55);border-top:0}
.panel-radio .rd-logged{position:absolute;top:78%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;font-family:var(--f-mono);font-size:10px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#14452a;opacity:0;transition:opacity .8s;
  padding:2px 6px;border:1px solid rgba(20,69,42,.5);border-radius:3px;transform:translateX(-50%) rotate(-4deg)}
.panel-radio .rd-logged i{width:6px;height:6px;border-radius:50%;background:#1d6b3a;box-shadow:0 0 6px rgba(40,200,100,.6)}
.panel-radio.logged .rd-logged{opacity:.9}
.panel-radio .rd-needle{position:absolute;top:8px;bottom:8px;left:var(--nx,10%);width:0;pointer-events:none;z-index:2}
.panel-radio .rd-needle::before{content:"";position:absolute;left:-1.5px;top:0;bottom:0;width:3px;border-radius:2px;
  background:linear-gradient(180deg,#ff8a6a,#d8553f 30%,#b83a26);box-shadow:0 0 8px rgba(255,80,50,.75),0 0 2px rgba(255,160,120,.9),3px 0 6px rgba(0,0,0,.35)}
.panel-radio .rd-needle::after{content:"";position:absolute;left:-6px;bottom:-4px;width:12px;height:12px;border-radius:50%;
  background:radial-gradient(circle at 35% 35%,#555,#111);box-shadow:0 1px 2px rgba(0,0,0,.6)}
.panel-radio .rd-glass{position:absolute;inset:0;pointer-events:none;z-index:3;border-radius:10px;
  background:linear-gradient(172deg,rgba(255,255,255,.22) 0%,rgba(255,255,255,.05) 18%,transparent 34%),
             linear-gradient(0deg,rgba(0,0,0,.35),transparent 22%,transparent 80%,rgba(0,0,0,.4));
  box-shadow:0 0 0 1px rgba(255,255,255,.06) inset}
.panel-radio .rd-tune{position:absolute;top:0;bottom:0;left:calc(4% - 22px);right:calc(4% - 22px);width:auto;height:100%;margin:0;z-index:4;
  -webkit-appearance:none;appearance:none;background:transparent;cursor:ew-resize;touch-action:pan-y;opacity:1}
.panel-radio .rd-tune::-webkit-slider-runnable-track{height:100%;background:transparent;border:0}
.panel-radio .rd-tune::-moz-range-track{height:100%;background:transparent;border:0}
.panel-radio .rd-tune::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:44px;height:188px;background:transparent;border:0}
.panel-radio .rd-tune::-moz-range-thumb{width:44px;height:188px;background:transparent;border:0}
.panel-radio .rd-tune:focus{outline:none}
.panel-radio .rd-bezel:has(.rd-tune:focus-visible){box-shadow:0 0 0 3px var(--lamp),0 2px 0 rgba(255,235,190,.35) inset,0 8px 22px rgba(0,0,0,.5)}

.panel-radio .rd-display{margin:14px 4px 0;min-height:62px;padding:10px 16px;border-radius:10px;display:flex;flex-direction:column;gap:4px;justify-content:center;
  background:linear-gradient(180deg,#0c0704,#160c06);box-shadow:0 1px 0 rgba(255,220,170,.12),0 2px 10px rgba(0,0,0,.7) inset;
  font-family:var(--f-mono);overflow:hidden}
.panel-radio .rd-st{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--brass);display:flex;gap:10px;align-items:center;min-height:16px}
.panel-radio .rd-st i{display:inline-block;width:6px;height:6px;border-radius:50%;background:#3a2a1a;box-shadow:none;transition:background .3s,box-shadow .3s}
.panel-radio .rd-st.live i{background:#ff6b4a;box-shadow:0 0 8px #ff6b4a}
.panel-radio .rd-cap{font-size:15px;line-height:1.45;color:var(--lamp);text-shadow:0 0 12px rgba(255,183,96,.45);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:22px}

.panel-radio .rd-low{display:grid;grid-template-columns:1fr auto auto auto;gap:24px;align-items:center;margin:18px 4px 0}
.panel-radio .rd-grille{position:relative;height:132px;border-radius:12px;overflow:hidden;
  background:
    repeating-linear-gradient(90deg,transparent 0 22px,rgba(0,0,0,.0) 22px),
    repeating-linear-gradient(45deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px),
    repeating-linear-gradient(-45deg,rgba(255,230,190,.06) 0 1px,transparent 1px 3px),
    linear-gradient(180deg,#5b4430,#3d2c1d);
  box-shadow:0 3px 12px rgba(0,0,0,.7) inset,0 1px 0 rgba(255,220,170,.12)}
.panel-radio .rd-grille::before{content:"";position:absolute;inset:0;
  background:repeating-linear-gradient(90deg,transparent 0 calc(20% - 9px),#4a2311 calc(20% - 9px) calc(20% - 1px),rgba(0,0,0,.35) calc(20% - 1px) 20%);
  box-shadow:0 0 30px rgba(0,0,0,.4) inset}
.panel-radio .rd-grille::after{content:"";position:absolute;inset:0;background:radial-gradient(80% 100% at 50% 50%,rgba(255,190,110,calc(var(--sig,0)*.10)),transparent 70%)}
.panel-radio .rd-eyewrap{display:flex;flex-direction:column;align-items:center;gap:8px}
.panel-radio .rd-lbl{font-family:var(--f-display);font-size:11px;letter-spacing:.3em;text-transform:uppercase;color:var(--brass);opacity:.85}
.panel-radio .rd-eye{position:relative;width:62px;height:62px;border-radius:50%;padding:6px;
  background:radial-gradient(circle at 35% 30%,#d9b878,#7c5a26 55%,#3d2a10);box-shadow:0 4px 10px rgba(0,0,0,.6),0 1px 0 rgba(255,240,200,.4) inset}
.panel-radio .rd-eye-in{position:relative;width:100%;height:100%;border-radius:50%;overflow:hidden;
  background:radial-gradient(circle,#0b1a0e 0 16%,#3cff7a 17%,#18c255 45%,#0d6d2c 80%,#06240f 100%);
  box-shadow:0 0 18px rgba(60,255,120,calc(.25 + var(--sig,0)*.5)),0 0 4px rgba(0,0,0,.8) inset;filter:saturate(calc(.8 + var(--sig,0)*.4)) brightness(calc(.85 + var(--sig,0)*.35))}
.panel-radio .rd-eye-in::before{content:"";position:absolute;inset:0;border-radius:50%;
  background:conic-gradient(from var(--ef,-50deg),rgba(4,14,7,.94) 0deg var(--ew,100deg),transparent var(--ew,100deg) 360deg)}
.panel-radio .rd-eye-in::after{content:"";position:absolute;inset:34%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#2a2a2a,#050505);box-shadow:0 0 0 1px rgba(0,0,0,.7)}
.panel-radio .rd-fine{display:flex;flex-direction:column;align-items:center;gap:8px}
.panel-radio .rd-fine-btns{display:flex;gap:8px}
.panel-radio .rd-fb{width:48px;height:48px;border-radius:50%;border:0;cursor:pointer;font-family:var(--f-mono);font-size:14px;font-weight:500;color:#2a1608;
  background:radial-gradient(circle at 35% 30%,#f3dca6,#c9a25d 50%,#8d6a30);box-shadow:0 4px 10px rgba(0,0,0,.55),0 1px 0 rgba(255,250,220,.6) inset,0 -2px 3px rgba(0,0,0,.25) inset;
  touch-action:manipulation;-webkit-user-select:none;user-select:none;transition:transform .08s}
.panel-radio .rd-fb:active,.panel-radio .rd-fb.held{transform:translateY(1px) scale(.97);box-shadow:0 2px 5px rgba(0,0,0,.55),0 1px 0 rgba(255,250,220,.5) inset}
.panel-radio .rd-fb:focus-visible{outline:2px solid var(--lamp);outline-offset:3px}
.panel-radio .rd-knobwrap{display:flex;flex-direction:column;align-items:center;gap:8px}
.panel-radio .rd-knob{position:relative;width:124px;height:124px;border-radius:50%;cursor:grab;touch-action:none;
  background:radial-gradient(circle at 50% 50%,#1c0f08 60%,#0a0502 62%,#2a170c 66%);
  box-shadow:0 14px 26px rgba(0,0,0,.7),0 0 0 3px rgba(0,0,0,.3)}
.panel-radio .rd-knob.drag{cursor:grabbing}
.panel-radio .rd-knob-r{position:absolute;inset:4px;border-radius:50%;transform:rotate(var(--kr,0deg));
  background:repeating-conic-gradient(from 0deg,#3b2315 0deg 4deg,#1f110a 4deg 8deg)}
.panel-radio .rd-knob-r::before{content:"";position:absolute;inset:12px;border-radius:50%;
  background:radial-gradient(circle at 38% 30%,#6a4329,#3a2113 45%,#1d0f08 80%);box-shadow:0 0 0 1px rgba(0,0,0,.6),0 2px 0 rgba(255,210,160,.18) inset}
.panel-radio .rd-knob-r::after{content:"";position:absolute;left:50%;top:16px;width:5px;height:24px;margin-left:-2.5px;border-radius:3px;background:linear-gradient(#f4e3c0,#c8aa75);box-shadow:0 0 4px rgba(255,220,160,.4)}
.panel-radio .rd-knob-hi{position:absolute;inset:4px;border-radius:50%;pointer-events:none;background:radial-gradient(70% 55% at 35% 25%,rgba(255,235,200,.22),transparent 60%)}

.panel-radio .rd-hint{margin:0;font-family:var(--f-hand);font-size:26px;color:var(--lamp);opacity:.85;text-align:center;transition:opacity .8s}
.panel-radio .rd-hint.gone{opacity:0}
.panel-radio .rd-foot{font-family:var(--f-body);font-size:13px;color:var(--dim);text-align:center;margin:-8px 0 0;opacity:.8}

@media (max-width:720px){
  .panel-radio .rd-stage{padding:68px 0 20px;gap:12px}
  .panel-radio .rd-cab{padding:16px 14px 16px;border-radius:24px 24px 14px 14px}
  .panel-radio .rd-cab::after{inset:6px;border-radius:19px 19px 10px 10px}
  .panel-radio .rd-head{margin:0 4px 10px;font-size:11px;letter-spacing:.16em}
  .panel-radio .rd-brand{font-size:16px;letter-spacing:.2em}
  .panel-radio .rd-model{display:none}
  .panel-radio .rd-bezel{padding:6px;border-radius:13px}
  .panel-radio .rd-dial{height:132px}
  .panel-radio .rd-tune::-webkit-slider-thumb{height:132px}
  .panel-radio .rd-tune::-moz-range-thumb{height:132px}
  .panel-radio .rd-num{font-size:19px}
  .panel-radio .rd-num.n-alt{display:none}
  .panel-radio .rd-unit,.panel-radio .rd-band{display:none}
  .panel-radio .rd-display{margin:10px 0 0;padding:8px 12px;min-height:58px}
  .panel-radio .rd-cap{font-size:14px;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:40px}
  .panel-radio .rd-low{grid-template-columns:auto 1fr auto;gap:12px;margin-top:14px}
  .panel-radio .rd-grille{display:none}
  .panel-radio .rd-eye{width:52px;height:52px;padding:5px}
  .panel-radio .rd-fb{width:46px;height:46px}
  .panel-radio .rd-knob{width:96px;height:96px}
  .panel-radio .rd-knob-r::before{inset:9px}
  .panel-radio .rd-knob-r::after{top:12px;height:18px}
  .panel-radio .rd-hint{font-size:22px}
}
@media (max-width:380px){
  .panel-radio .rd-low{gap:8px}
  .panel-radio .rd-knob{width:88px;height:88px}
}
@media (prefers-reduced-motion:reduce){.panel-radio .rd-stage{transition:none;transform:none}}
`;

// ---------- panel ----------

let everFound = false;

export function createRadioPanel({ sound, onClose }) {
  const el = document.createElement('div');
  el.className = 'panel panel-radio';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Radio');
  el.innerHTML = `
    <button class="panel-close" type="button">Back to the room</button>
    <div class="rd-stage">
      <div class="rd-cab">
        <div class="rd-head"><span class="rd-brand">Night Shift</span><span class="rd-model">Model 7 &middot; Long distance</span><span class="rd-freq"><b>595</b> kHz</span></div>
        <div class="rd-bezel">
          <div class="rd-dial">
            <div class="rd-glow"></div>
            ${dialSVG()}
            <div class="rd-needle"></div>
            <div class="rd-glass"></div>
            <input class="rd-tune" type="range" min="${F_MIN}" max="${F_MAX}" step="1" value="${F_START}" aria-label="Tuning, kilohertz">
          </div>
        </div>
        <div class="rd-display">
          <div class="rd-st" aria-live="polite"><i></i><span>No signal</span></div>
          <div class="rd-cap" aria-hidden="true">&nbsp;</div>
        </div>
        <div class="rd-low">
          <div class="rd-grille" aria-hidden="true"></div>
          <div class="rd-eyewrap" aria-hidden="true"><div class="rd-eye"><div class="rd-eye-in"></div></div><span class="rd-lbl">Signal</span></div>
          <div class="rd-fine"><div class="rd-fine-btns">
            <button class="rd-fb" type="button" data-d="-1" aria-label="Tune down 1 kilohertz">-1</button>
            <button class="rd-fb" type="button" data-d="1" aria-label="Tune up 1 kilohertz">+1</button>
          </div><span class="rd-lbl">Fine</span></div>
          <div class="rd-knobwrap" aria-hidden="true"><div class="rd-knob"><div class="rd-knob-r"></div><div class="rd-knob-hi"></div></div><span class="rd-lbl">Tuning</span></div>
        </div>
      </div>
      <p class="rd-hint">Turn the dial. Somebody's always broadcasting.</p>
    </div>`;

  const $ = (s) => el.querySelector(s);
  const closeBtn = $('.panel-close');
  const input = $('.rd-tune');
  const cab = $('.rd-cab');
  const freqB = $('.rd-freq b');
  const stEl = $('.rd-st');
  const stName = $('.rd-st span');
  const capEl = $('.rd-cap');
  const knob = $('.rd-knob');
  const hint = $('.rd-hint');

  let isOpen = false;
  let freq = F_START;
  let perfT0 = 0;
  let A = null; // audio graph for this open
  let strengths = STATIONS.map(() => 0);
  let lastCap = '', lastSt = '', lastF = -1;
  let foundHidden = false;
  try { foundHidden = localStorage.getItem('ns-1477') === '1'; } catch (e) { /* ignore */ }
  if (foundHidden) el.classList.add('logged');
  if (everFound) hint.classList.add('gone');

  const elapsed = () => {
    if (A && A.ctx) return A.ctx.currentTime - A.t0;
    return performance.now() / 1000 - perfT0;
  };

  // ----- tuning -----
  function setFreq(f, fromInput) {
    freq = Math.min(F_MAX, Math.max(F_MIN, f));
    const r = Math.round(freq);
    if (!fromInput && +input.value !== r) input.value = String(r);
    if (r !== lastF) {
      lastF = r;
      freqB.textContent = String(r);
      const st = dominant(r);
      input.setAttribute('aria-valuetext', `${r} kilohertz${st ? ', ' + st.name : ''}`);
    }
    el.style.setProperty('--nx', pct(freq).toFixed(3) + '%');
    el.style.setProperty('--kr', ((freq - F_MIN) * 3).toFixed(1) + 'deg');
  }
  function dominant(f) {
    let best = null, bs = 0.2;
    for (const s of STATIONS) {
      const v = Math.max(0, 1 - Math.abs(f - s.f) / s.w);
      if (v > bs) { bs = v; best = s; }
    }
    return best;
  }
  input.addEventListener('input', () => setFreq(+input.value, true));
  input.addEventListener('keydown', (e) => {
    // pageup/down: jump 10 kHz like a coarse dial
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      setFreq(Math.round(freq) + (e.key === 'PageUp' ? 10 : -10));
    }
  });
  $('.rd-dial').addEventListener('wheel', (e) => {
    e.preventDefault();
    setFreq(Math.round(freq) + (e.deltaY > 0 ? -1 : 1) * (Math.abs(e.deltaY) > 40 ? 2 : 1));
  }, { passive: false });

  // fine buttons: press, hold to repeat (accelerating)
  el.querySelectorAll('.rd-fb').forEach((b) => {
    const d = +b.dataset.d;
    let timer = 0, rate = 0;
    const stop = () => { clearTimeout(timer); timer = 0; b.classList.remove('held'); };
    const rep = () => { setFreq(Math.round(freq) + d); rate = Math.max(28, rate * 0.86); timer = setTimeout(rep, rate); };
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      b.classList.add('held');
      setFreq(Math.round(freq) + d);
      sound && sound.ui && sound.ui('hover');
      rate = 110;
      clearTimeout(timer);
      timer = setTimeout(rep, 380);
    });
    b.addEventListener('pointerup', stop);
    b.addEventListener('pointercancel', stop);
    b.addEventListener('lostpointercapture', stop);
    b.addEventListener('click', (e) => { if (e.detail === 0) { setFreq(Math.round(freq) + d); } }); // keyboard
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  // knob: relative rotation drag
  let drag = null;
  knob.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = knob.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    drag = { id: e.pointerId, cx, cy, a: Math.atan2(e.clientY - cy, e.clientX - cx), y: e.clientY };
    try { knob.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    knob.classList.add('drag');
  });
  knob.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
    let da = a - drag.a;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    drag.a = a;
    // near the center angles get noisy; fall back to vertical motion
    const dist = Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy);
    let df = dist > 12 ? (da * 180) / Math.PI / 3 : -(e.clientY - drag.y) / 3;
    drag.y = e.clientY;
    setFreq(freq + df);
  });
  const endDrag = () => { drag = null; knob.classList.remove('drag'); setFreq(Math.round(freq)); };
  knob.addEventListener('pointerup', endDrag);
  knob.addEventListener('pointercancel', endDrag);

  closeBtn.addEventListener('click', () => { onClose && onClose(); });

  // ----- audio -----
  function buildAudio() {
    if (A || !sound || !sound.ctx || !sound.bus) return;
    try {
      A = makeAudio(sound.ctx, sound.bus, sound.reverb);
      A.t0 = A.ctx.currentTime - (performance.now() / 1000 - perfT0);
      A.sched();
      A.iv = setInterval(() => { try { A && A.sched(); } catch (e) { /* ignore */ } }, 100);
    } catch (e) {
      A = null;
    }
  }
  function teardown() {
    if (!A) return;
    const a = A; A = null;
    clearInterval(a.iv);
    try {
      const t = a.ctx.currentTime;
      a.out.gain.cancelScheduledValues(t);
      a.out.gain.setValueAtTime(a.out.gain.value, t);
      a.out.gain.linearRampToValueAtTime(0, t + 0.25);
    } catch (e) { /* ignore */ }
    setTimeout(() => a.dispose(), 350);
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    perfT0 = performance.now() / 1000;
    el.classList.add('open');
    try { if (sound && sound.on) sound.ensure(); } catch (e) { /* ignore */ }
    buildAudio();
    lastCap = lastSt = ''; lastF = -1;
    setFreq(freq);
    update(0, 0);
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    el.classList.remove('open');
    drag = null;
    teardown();
  }

  function update(dt) {
    if (!isOpen) return;
    if (!A && sound && sound.on && sound.ctx) buildAudio();
    const e = elapsed();
    let max = 0, best = -1;
    for (let i = 0; i < STATIONS.length; i++) {
      const s = STATIONS[i];
      let v = Math.pow(Math.max(0, 1 - Math.abs(freq - s.f) / s.w), 1.5);
      v *= 1 - 0.08 * (0.5 + 0.5 * Math.sin(e * (0.5 + i * 0.13) + i * 2.1)); // slow fading
      strengths[i] = v;
      if (v > max) { max = v; best = i; }
    }
    if (A) A.setLevels(strengths, max);

    const flick = max > 0.05 ? 0.03 * Math.sin(e * 23.0) * (1 - max) : 0;
    const sig = Math.min(1, Math.max(0, max + flick));
    el.style.setProperty('--sig', sig.toFixed(3));
    const ew = 6 + (1 - sig) * 104;
    el.style.setProperty('--ew', ew.toFixed(1) + 'deg');
    el.style.setProperty('--ef', (-ew / 2).toFixed(1) + 'deg');

    let stTxt, cap, live = false;
    if (best >= 0 && max > 0.12) {
      const st = STATIONS[best];
      live = true;
      stTxt = `${st.f} kHz · ${st.name}`;
      cap = garble(captionFor(st, e), max, e);
      if (max > 0.55 && !everFound) { everFound = true; hint.classList.add('gone'); }
      if (st.hidden && max > 0.7 && !foundHidden) {
        foundHidden = true;
        try { localStorage.setItem('ns-1477', '1'); } catch (er) { /* ignore */ }
        el.classList.add('logged');
        sound && sound.ui && sound.ui('blip');
      }
    } else {
      stTxt = 'No signal';
      cap = max > 0.02 ? garble('Something out there…', max * 3, e) : 'Static. The sea, mostly.';
    }
    if (stTxt !== lastSt) { stName.textContent = stTxt; lastSt = stTxt; }
    if (cap !== lastCap) { capEl.textContent = cap; lastCap = cap; }
    stEl.classList.toggle('live', live);
  }

  return {
    el, open, close, update,
    get isOpen() { return isOpen; },
  };
}

// ---------- audio engine (per open) ----------

function makeAudio(ctx, bus, reverb) {
  const nodes = [];
  const srcs = [];
  const keep = (n) => { nodes.push(n); return n; };
  const G = (v = 0) => { const g = keep(ctx.createGain()); g.gain.value = v; return g; };
  const F = (type, f, q = 0.7) => { const b = keep(ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const t0now = ctx.currentTime;

  // noise buffer
  const len = Math.floor(ctx.sampleRate * 2);
  const nb = ctx.createBuffer(1, len, ctx.sampleRate);
  { const d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; }
  const bb = ctx.createBuffer(1, len, ctx.sampleRate);
  { const d = bb.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } }
  const loopSrc = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(t0now, Math.random()); srcs.push(s); nodes.push(s); return s; };

  // AM radio EQ chain
  const inp = G(1);
  const hp = F('highpass', 300, 0.8);
  const lp = F('lowpass', 3500, 0.9);
  const mid = F('peaking', 1400, 0.8); mid.gain.value = 3;
  const shaper = keep(ctx.createWaveShaper());
  { const n = 1024, c = new Float32Array(n); const k = 2.2; for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } shaper.curve = c; shaper.oversample = '2x'; }
  const out = G(0);
  inp.connect(hp).connect(mid).connect(lp).connect(shaper).connect(out).connect(bus);
  out.gain.setValueAtTime(0, t0now);
  out.gain.linearRampToValueAtTime(0.75, t0now + 0.5);
  // a touch of room on the speaker
  let verbSend = null;
  if (reverb) { verbSend = G(0.12); out.connect(verbSend).connect(reverb); }

  // static
  const stSrc = loopSrc(nb);
  const stBP = F('bandpass', 1700, 0.55);
  const stG = G(0.3);
  stSrc.connect(stBP).connect(stG).connect(inp);
  const crackG = G(0.3);
  crackG.connect(inp);

  // per-station gains
  const sg = {};
  STATIONS.forEach((s) => { sg[s.id] = G(0); sg[s.id].connect(inp); });

  // station-local fx
  // lullaby echo
  const lulIn = G(1); lulIn.connect(sg.lullaby);
  const lulDl = keep(ctx.createDelay(2)); lulDl.delayTime.value = 0.36;
  const lulFb = G(0.32); const lulWet = G(0.5);
  lulIn.connect(lulDl); lulDl.connect(lulFb).connect(lulDl); lulDl.connect(lulWet).connect(sg.lullaby);
  // whale: long echoes + rumble
  const whIn = G(1); whIn.connect(sg.whale);
  const whDl = keep(ctx.createDelay(3)); whDl.delayTime.value = 0.82;
  const whLP = F('lowpass', 1400);
  const whFb = G(0.52); const whWet = G(0.7);
  whIn.connect(whDl); whDl.connect(whLP).connect(whFb).connect(whDl); whLP.connect(whWet).connect(sg.whale);
  const rum = loopSrc(bb); const rumLP = F('lowpass', 500); const rumG = G(0.5);
  rum.connect(rumLP).connect(rumG).connect(sg.whale);
  // buoy: sea wash
  const wash = loopSrc(bb); const washBP = F('bandpass', 700, 0.5); const washG = G(0.35);
  wash.connect(washBP).connect(washG).connect(sg.buoy);
  // morse keyed oscillator
  const mOsc = keep(ctx.createOscillator()); mOsc.type = 'sine'; mOsc.frequency.value = 640;
  const mKey = G(0); mOsc.connect(mKey).connect(sg.morse); mOsc.start(t0now); srcs.push(mOsc);
  // hidden pad bus
  const padLP = F('lowpass', 1500, 0.5); const padG = G(1); padLP.connect(padG).connect(sg.hidden);

  // ----- one-shot voices -----
  const osc = (type, f, at, end, dest) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
    o.connect(dest); o.start(at); o.stop(end); return o;
  };
  const envG = (at, a, peak, d, dest) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + a);
    g.gain.exponentialRampToValueAtTime(0.0001, at + a + d);
    g.connect(dest);
    return g;
  };

  const play = {
    lullaby(at, n) {
      const g = envG(at, 0.004, 0.22, 1.6, lulIn);
      const g2 = envG(at, 0.002, 0.07, 0.5, lulIn);
      const det = (Math.random() - 0.5) * 14;
      osc('sine', n.f, at, at + 1.7, g).detune.value = det;
      osc('sine', n.f * 3.01, at, at + 0.6, g2).detune.value = det;
    },
    chime(at, f) {
      const g = envG(at, 0.005, 0.22, 1.4, sg.numbers);
      osc('triangle', f, at, at + 1.5, g);
      const g2 = envG(at, 0.003, 0.06, 0.7, sg.numbers);
      osc('sine', f * 2.76, at, at + 0.8, g2);
    },
    pip(at, d) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.25, at + 0.006);
      g.gain.setValueAtTime(0.25, at + d - 0.008);
      g.gain.linearRampToValueAtTime(0, at + d);
      g.connect(sg.numbers);
      osc('sine', 1000, at, at + d + 0.02, g);
    },
    whale(at, c) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.22, at + c.d * 0.3);
      g.gain.linearRampToValueAtTime(0.16, at + c.d * 0.75);
      g.gain.linearRampToValueAtTime(0.0001, at + c.d);
      g.connect(whIn);
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(c.pts[0], at);
      c.pts.forEach((p, i) => { if (i) o.frequency.exponentialRampToValueAtTime(p, at + (c.d * i) / (c.pts.length - 1)); });
      const lfo = ctx.createOscillator(); lfo.frequency.value = c.vib;
      const lg = ctx.createGain(); lg.gain.value = c.pts[0] * 0.018;
      lfo.connect(lg).connect(o.frequency);
      const h = ctx.createGain(); h.gain.value = 0.25;
      const o2 = ctx.createOscillator(); o2.type = 'triangle';
      o2.frequency.setValueAtTime(c.pts[0] * 2, at);
      c.pts.forEach((p, i) => { if (i) o2.frequency.exponentialRampToValueAtTime(p * 2, at + (c.d * i) / (c.pts.length - 1)); });
      lg.connect(o2.frequency);
      o.connect(g); o2.connect(h).connect(g);
      [o, o2, lfo].forEach((x) => { x.start(at); x.stop(at + c.d + 0.1); });
    },
    horn(at) {
      const d = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.32, at + 0.18);
      g.gain.setValueAtTime(0.32, at + d);
      g.gain.linearRampToValueAtTime(0.0001, at + d + 0.7);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(380, at);
      f.frequency.linearRampToValueAtTime(820, at + 0.3);
      f.frequency.linearRampToValueAtTime(600, at + d + 0.7);
      f.connect(g).connect(sg.buoy);
      [[98, -9], [98, 8], [196.5, 0], [147, 4]].forEach(([fr, dt]) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = dt;
        o.frequency.setValueAtTime(fr * 0.97, at); o.frequency.linearRampToValueAtTime(fr, at + 0.25);
        o.connect(f); o.start(at); o.stop(at + d + 0.8);
      });
    },
    bell(at, f0) {
      [1, 2.32, 3.17, 4.53, 5.92].forEach((r, i) => {
        const g = envG(at, 0.002, 0.12 / (1 + i * 0.6), 2.8 - i * 0.4, sg.buoy);
        osc('sine', f0 * r, at, at + 3, g);
      });
    },
    pad(at, chord, d) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.06, at + 1.6);
      g.gain.setValueAtTime(0.06, at + d - 0.4);
      g.gain.linearRampToValueAtTime(0.0001, at + d + 1.6);
      g.connect(padLP);
      chord.forEach((m) => {
        [-6, 7].forEach((det) => {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
          o.connect(g); o.start(at); o.stop(at + d + 1.7);
        });
      });
    },
    crackle(at) {
      const s = ctx.createBufferSource(); s.buffer = nb;
      const g = ctx.createGain();
      const d = 0.004 + Math.random() * 0.02;
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.4 + Math.random() * 0.6, at + 0.001);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      s.connect(g).connect(crackG);
      s.start(at, Math.random() * 1.5); s.stop(at + d + 0.01);
    },
  };

  // ----- lookahead scheduler -----
  // each track: { L, items:[{t, fn}] } ; cursor (k, i)
  const tracks = [
    { L: MORSE_T.L, items: MORSE_T.tones.map((x) => ({ t: x.t, fn: (at) => { mKey.gain.setValueAtTime(0, at); mKey.gain.linearRampToValueAtTime(0.3, at + 0.005); mKey.gain.setValueAtTime(0.3, at + x.d - 0.005); mKey.gain.linearRampToValueAtTime(0, at + x.d); } })) },
    { L: LUL_T.L, items: LUL_T.notes.map((n) => ({ t: n.t, fn: (at) => play.lullaby(at, n) })) },
    { L: NUM_T.L, items: NUM_T.ev.map((v) => ({ t: v.t, fn: v.kind === 'chime' ? (at) => play.chime(at, v.f) : (at) => play.pip(at, v.d) })) },
    { L: WHALE_T.L, items: WHALE_T.calls.map((c) => ({ t: c.t, fn: (at) => play.whale(at, c) })) },
    { L: BUOY_T.L, items: [...BUOY_T.horns.map((t) => ({ t, fn: (at) => play.horn(at) })), ...BUOY_T.bells.map((b) => ({ t: b.t, fn: (at) => play.bell(at, b.f) }))].sort((a, b) => a.t - b.t) },
    { L: 16, items: PADS.map((c, i) => ({ t: i * 4, fn: (at) => play.pad(at, c, 4) })) },
  ].map((tr) => ({ ...tr, k: 0, i: 0, started: false }));

  let crackT = 0;
  const A = {
    ctx, out, t0: 0, iv: 0,
    sched() {
      const now = ctx.currentTime;
      const horizon = now + LOOKAHEAD;
      for (const tr of tracks) {
        if (!tr.items.length) continue;
        if (!tr.started) {
          // jump cursor to current position (handles late audio start)
          const e = Math.max(0, now - A.t0);
          tr.k = Math.floor(e / tr.L);
          const tl = e - tr.k * tr.L;
          tr.i = tr.items.findIndex((x) => x.t >= tl);
          if (tr.i < 0) { tr.i = 0; tr.k++; }
          tr.started = true;
        }
        let guard = 0;
        while (guard++ < 400) {
          const it = tr.items[tr.i];
          const at = A.t0 + tr.k * tr.L + it.t;
          if (at >= horizon) break;
          if (at >= now - 0.05) it.fn(Math.max(at, now + 0.01));
          tr.i++;
          if (tr.i >= tr.items.length) { tr.i = 0; tr.k++; }
        }
      }
      // static crackle
      if (!crackT) crackT = now;
      while (crackT < horizon) {
        crackT += 0.03 + Math.random() * Math.random() * 0.6;
        if (crackT > now) play.crackle(crackT);
      }
    },
    setLevels(str, max) {
      const t = ctx.currentTime;
      STATIONS.forEach((s, i) => sg[s.id].gain.setTargetAtTime(str[i] * s.level, t, 0.05));
      const stat = 0.3 * Math.pow(1 - max, 1.3) + 0.02;
      stG.gain.setTargetAtTime(stat, t, 0.05);
      crackG.gain.setTargetAtTime(0.06 + 0.22 * Math.pow(1 - max, 2), t, 0.05);
    },
    dispose() {
      for (const s of srcs) { try { s.stop(); } catch (e) { /* ignore */ } }
      for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      try { verbSend && verbSend.disconnect(); } catch (e) { /* ignore */ }
    },
  };
  return A;
}
