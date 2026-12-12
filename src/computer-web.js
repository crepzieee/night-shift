// Lookout: the KeeperOS web browser, and the Seanet, a small fictional network of in-world pages.
import { GLYPH } from './computer-icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const lk = (to, text, cls = '') => `<a class="sn-a ${cls}" data-go="${esc(to)}" tabindex="0" role="link">${text}</a>`;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

export const HOME = 'home.sea';

// ---------------- pages ----------------

const PAGES = {};
function page(addr, def) { PAGES[addr] = { addr, ...def }; }

page('home.sea', {
  title: 'Seanet home',
  desc: 'The front door of the Seanet. Search, ports of call, and today at sea.',
  keys: 'home start seanet portal index front door',
  render: ({ now }) => `
  <div class="sn-home">
    <header class="sn-home-hd">
      <div class="sn-logo">SEA<span>NET</span></div>
      <p class="sn-tag">The network for people at sea. Roughly eight pages, all of them slightly damp.</p>
      <form class="sn-search" data-search>
        <input type="text" name="q" placeholder="Search the Seanet: try fog, stew or radio" aria-label="Search the Seanet" autocomplete="off">
        <button type="submit">Find</button>
      </form>
    </header>
    <div class="sn-home-grid">
      <section class="sn-ports">
        <h2>Ports of call</h2>
        <ul>
          <li>${lk('forecast.sea', '<b>Coastal forecast</b><span>Wind, sea and visibility for today</span>')}</li>
          <li>${lk('port.sea/board', '<b>Ships in port</b><span>Arrivals, departures and excuses</span>')}</li>
          <li>${lk('lostfound.sea', '<b>Lost and found at sea</b><span>Oars, ducks, a sense of direction</span>')}</li>
          <li>${lk('keepers.sea/forum/odd-broadcast', '<b>The Lamp Room forum</b><span>Keepers talking after midnight</span>')}</li>
          <li>${lk('marlow.sea/~harold', '<b>H. Marlow\'s home page</b><span>Under construction since forever</span>')}</li>
          <li>${lk('galley.sea/fish-stew', '<b>Galley recipes</b><span>Fog-night fish stew</span>')}</li>
        </ul>
      </section>
      <aside class="sn-today">
        <h2>Today at sea</h2>
        <p class="sn-date">${esc(longDate(now))}</p>
        <dl>
          <dt>Pages on the Seanet</dt><dd>8</dd>
          <dt>Pages past the horizon</dt><dd>unknown</dd>
          <dt>Gulls on the antenna</dt><dd>${2 + (now.getDate() % 5)}</dd>
          <dt>Kettles on</dt><dd>most of them</dd>
        </dl>
        <p class="sn-note">The wider internet is out there somewhere past the horizon. Out here we have the Seanet, and honestly it is plenty.</p>
      </aside>
    </div>
    <footer class="sn-foot">Seanet is kept running by volunteers, mostly in fog. Best viewed with your eyes.</footer>
  </div>`,
});

const AREAS = ['North Halyard', 'Gullbank', 'Outer Tern', 'Mallow Deep', 'The Teeth', 'Pellow Approaches', 'Saltmarsh', 'Far Ruckle'];
const DIRS = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
page('forecast.sea', {
  title: 'Coastal forecast',
  desc: 'Today\'s wind, sea state, weather and visibility for every sea area, plus tides at Pellow Point.',
  keys: 'forecast weather wind gale fog tide tides sea shipping rain storm visibility met office',
  render: ({ now }) => {
    const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    const r = rng(seed * 2654435761);
    const winter = [11, 0, 1].includes(now.getMonth());
    const summer = [5, 6, 7].includes(now.getMonth());
    const wx = winter ? ['Rain', 'Squally showers', 'Sleet showers', 'Fog patches', 'Fair', 'Rain then showers', 'Wintry showers']
      : summer ? ['Fair', 'Showers', 'Fog patches', 'Thundery showers', 'Fine', 'Drizzle'] : ['Rain', 'Showers', 'Fair', 'Fog patches', 'Drizzle', 'Rain later'];
    const seaWord = (f) => (f <= 2 ? 'Smooth' : f <= 3 ? 'Slight' : f <= 5 ? 'Moderate' : f <= 6 ? 'Rough' : f <= 8 ? 'Very rough' : 'High');
    const rows = AREAS.map((a) => {
      const f = 2 + Math.floor(r() * (winter ? 7 : 5));
      const d1 = pick(r, DIRS), veer = r() < 0.5;
      const top = f + 1 + Math.floor(r() * 2);
      let wind = `${d1} ${f} to ${top}`;
      if (top >= 8) wind += ', occasionally gale 8 later';
      else if (veer) wind += `, veering ${DIRS[(DIRS.indexOf(d1) + 1) % 8].toLowerCase()} later`;
      const w = pick(r, wx);
      const vis = w.includes('Fog') ? 'Moderate, occasionally very poor' : w === 'Fair' || w === 'Fine' ? 'Good' : pick(r, ['Good', 'Moderate or good', 'Good, occasionally poor']);
      const gale = top >= 8;
      return `<tr class="${gale ? 'sn-gale' : ''}"><th>${a}</th><td>${wind}</td><td>${seaWord(f)}${top > f + 1 ? ' or ' + seaWord(top).toLowerCase() : ''}</td><td>${w}</td><td>${vis}</td></tr>`;
    }).join('');
    const p = 960 + Math.floor(r() * 50);
    const lowArea = pick(r, AREAS);
    const tide = (h) => { const m = Math.floor(r() * 60); return pad(h % 24) + ':' + pad(m); };
    const hw = 1 + Math.floor(r() * 5);
    const notes = ['Keepers are reminded the kettle is not a navigational aid.', 'A pod of something large was reported near the Teeth. Probably dolphins. Possibly a very confident log.',
      'Fog horns will be tested at noon. Please do not answer them.', 'A lost rubber duck has been seen heading northeast at a steady two knots.', 'Gulls expected to be loud, increasing very loud by dawn.'];
    return `
    <div class="sn-fc">
      <div class="sn-fc-band">GULLBANK MARINE OFFICE</div>
      <h1>Coastal forecast</h1>
      <p class="sn-fc-issued">Issued at 05:05 on <b>${esc(longDate(now))}</b>, for the next 24 hours.</p>
      <div class="sn-fc-syn"><b>General synopsis.</b> Low, ${lowArea}, ${p}, moving slowly ${pick(r, ['northeast', 'east', 'north'])}, ${r() < 0.5 ? 'filling' : 'deepening'} ${p + (r() < 0.5 ? 8 : -6)} by midnight tonight.</div>
      <div class="sn-fc-wrap"><table class="sn-fc-t">
        <thead><tr><th>Area</th><th>Wind</th><th>Sea</th><th>Weather</th><th>Visibility</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <div class="sn-fc-cols">
        <div class="sn-fc-box"><h3>Tides at Pellow Point</h3>
          <p>High water <b>${tide(hw)}</b> and <b>${tide(hw + 12)}</b><br>Low water <b>${tide(hw + 6)}</b> and <b>${tide(hw + 18)}</b></p></div>
        <div class="sn-fc-box"><h3>Notice to keepers</h3><p>${pick(r, notes)}</p></div>
      </div>
      <p class="sn-small">Rows in red mean gales are expected. Batten things. ${lk('home.sea', 'Back to Seanet home')}</p>
    </div>`;
  },
});

page('port.sea/board', {
  title: 'Ships in port',
  desc: 'The harbor board: which ships are docked, expected, delayed or refusing to leave.',
  keys: 'ships port harbor harbour board arrivals departures ferry boat vessel docked berth',
  render: ({ now }) => {
    const at = (min) => hhmm(new Date(now.getTime() + min * 60000 - (now.getMinutes() % 5) * 60000));
    const rows = [
      ['MV Persistent Drizzle', 'Gullbank', '2', 'Docked', 'ok'],
      ['Kittiwake II', 'Outer Tern', '4', `Expected ${at(25)}`, 'exp'],
      ['The Reasonable Doubt', 'Far Ruckle', '1', 'Delayed: fog', 'late'],
      ['SS Mildred', 'Saltmarsh', '3', 'Boarding', 'ok'],
      ['Grey Heron (ferry)', 'Pellow Point', '5', `Departs ${at(40)}`, 'exp'],
      ['Brine Shrimp', 'Mallow Deep', '-', 'Cancelled: captain\'s knee', 'late'],
      ['Ollie\'s boat', 'Unknown', '7', 'Circling. Again.', 'late'],
      ['Northern Biscuit', 'North Halyard', '6', `Expected ${at(95)}`, 'exp'],
      ['Little Alice', 'The Teeth', '-', 'Refusing to leave (cat aboard)', 'late'],
    ];
    return `
    <div class="sn-board">
      <div class="sn-board-hd"><span>PELLOW HARBOR</span><span class="sn-board-clock">${hhmm(now)}</span></div>
      <h1>Ships in port</h1>
      <div class="sn-board-wrap"><table>
        <thead><tr><th>Vessel</th><th>From</th><th>Berth</th><th>Status</th></tr></thead>
        <tbody>${rows.map(([v, f, b, s, c]) => `<tr><td>${esc(v)}</td><td>${esc(f)}</td><td class="sn-c">${b}</td><td class="sn-st sn-${c}">${esc(s)}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="sn-board-ft">Board updated ${hhmm(now)}. Times are a hopeful estimate. Ships do not read this board. ${lk('lostfound.sea', 'Lost something on the crossing?')}</p>
    </div>`;
  },
});

page('lostfound.sea', {
  title: 'Lost and found at sea',
  desc: 'Classifieds for things that went overboard, washed up, or wandered off. Oars, ducks, bottles.',
  keys: 'lost found classifieds ads oar duck bottle message hat cat glove umbrella overboard',
  render: () => {
    const ads = [
      ['Found', 'One oar', 'Good condition, slightly confused. Will trade for the other oar. Ask at berth 2.'],
      ['Lost', 'My sense of direction', 'Last seen near the Teeth. If found, please do not tell me where it is. Just point.'],
      ['Found', 'Message in a bottle', 'It says "help". I wrote back "with what?" and threw it back in. Awaiting reply.'],
      ['Lost', 'Rubber duck, yellow', 'Answers to Admiral. Last seen heading northeast at a steady two knots, looking pleased with himself.'],
      ['Found', 'Left glove', 'Navy wool. If you have the right glove we should probably meet.'],
      ['Wanted', 'Someone to talk to the gull called Morris', 'He will not listen to me. Payment in sardines.'],
      ['Lost', 'Umbrella', 'Went up, not down. Last seen over Outer Tern on Tuesday. Black, with ambitions.'],
      ['Found', 'Lighthouse keeper\'s cap', 'Brass badge, slightly singed. Smells of paraffin and peaches. Possibly H. Marlow\'s again.'],
    ];
    return `
    <div class="sn-lf">
      <h1><span>The Drifting Gazette</span>Lost and found at sea</h1>
      <p class="sn-lf-sub">Free listings for anything that went over the side. Please be honest about the duck.</p>
      <div class="sn-lf-grid">${ads.map(([k, h, b], i) => `
        <article class="sn-ad sn-ad-${k.toLowerCase()}" style="--tilt:${((i * 37) % 7) - 3}deg">
          <div class="sn-ad-k">${k}</div><h3>${esc(h)}</h3><p>${esc(b)}</p>
          <div class="sn-ad-ref">Ref ${(1400 + i * 13)}</div>
        </article>`).join('')}</div>
      <p class="sn-small">To place an ad, write it on something that floats. ${lk('port.sea/board', 'Check the harbor board')}</p>
    </div>`;
  },
});

page('keepers.sea/forum/odd-broadcast', {
  title: 'The Lamp Room forum: Odd broadcast around 2am?',
  desc: 'Keepers discuss a strange radio broadcast heard on the night watch. Also tea.',
  keys: 'forum keepers lighthouse radio broadcast frequency 1477 night watch tea lamp room thread posts am band',
  render: () => {
    const posts = [
      ['foghorn_phil', 'Keeper, Gullbank', 412, 'Odd broadcast around 2am?', 'Anyone else picking up something strange on the night watch? Low voice, reading out what sounded like ship names. Then a long silence. Then what I am fairly sure was a kettle.', 'Light on, kettle on.'],
      ['LensGrinder', 'Retired, Far Ruckle', 2201, '', 'Every keeper hears voices on the night watch eventually, Phil. Mine read me the football results for six years. Turned out it was my neighbour shouting.', 'Polish clockwise. Always clockwise.'],
      ['old_tom_pellow', 'Keeper, Pellow Point', 88, '', 'Not voices. A station. I logged it. Old AM set, dial right up near the top: <b>1477</b>. Comes in clearest after midnight when the sea goes quiet. I am not saying any more than that on a public forum.', 'Tom. Just Tom.'],
      ['foghorn_phil', 'Keeper, Gullbank', 413, '', 'Tom, you cannot say "I am not saying any more than that" and then not say any more than that.', 'Light on, kettle on.'],
      ['old_tom_pellow', 'Keeper, Pellow Point', 89, '', 'Watch me.', 'Tom. Just Tom.'],
      ['wickstrimmer', 'Moderator', 9050, '', 'Gentle reminder that this is the night watch board, not the ghost stories board. That board was closed after the incident with the foghorn. Also please stop posting photos of your lens, Derek.', 'Be kind. Trim wicks.'],
      ['Derek_Lens', 'Keeper, Outer Tern', 1337, '', '[photo of lens]', 'She is a beauty.'],
    ];
    return `
    <div class="sn-forum">
      <div class="sn-fm-top"><b>The Lamp Room</b><span>A forum for lighthouse keepers, retired keepers, and people who just like round buildings</span></div>
      <div class="sn-fm-crumb">${lk('home.sea', 'Seanet')} &rsaquo; Lamp Room &rsaquo; Night watch &rsaquo; <b>Odd broadcast around 2am?</b></div>
      ${posts.map(([u, role, n, subj, body, sig], i) => `
        <div class="sn-post${u === 'wickstrimmer' ? ' sn-mod' : ''}">
          <div class="sn-post-u"><div class="sn-av" style="--h:${(u.length * 47) % 360}">${esc(u[0].toUpperCase())}</div><b>${esc(u)}</b><span>${esc(role)}</span><span>Posts: ${n}</span></div>
          <div class="sn-post-b">
            <div class="sn-post-meta">#${i + 1} ${subj ? '<b>' + esc(subj) + '</b>' : 'Re: Odd broadcast around 2am?'}</div>
            <p>${body}</p>
            <div class="sn-sig">${esc(sig)}</div>
          </div>
        </div>`).join('')}
      <div class="sn-fm-locked">This thread has been locked by wickstrimmer. Reason: "Tom went to bed."</div>
    </div>`;
  },
});

page('marlow.sea/~harold', {
  title: 'H. Marlow\'s Home Page!!',
  desc: 'The personal home page of Harold Marlow, keeper at Pellow Point. Guestbook, cool links, cat.',
  keys: 'marlow harold keeper home page homepage guestbook personal cat bosun links peaches about',
  render: () => {
    const n = store.get('ns-kos-visits', 46) + 1;
    store.set('ns-kos-visits', n);
    const digits = String(n).padStart(6, '0').split('').map((d) => `<i>${d}</i>`).join('');
    const gb = store.get('ns-kos-guestbook', []);
    return `
    <div class="sn-hm">
      <div class="sn-hm-scroll"><span>*** Welcome to my corner of the Seanet *** Now with a guestbook *** Please wipe your feet ***</span></div>
      <h1 class="sn-hm-h">H. Marlow's Home Page</h1>
      <div class="sn-uc" role="img" aria-label="Under construction sign">
        <div class="sn-uc-sign"><span>UNDER<br>CONSTRUCTION</span></div>
        <div class="sn-uc-bar"></div>
        <div class="sn-uc-legs"><i></i><i></i></div>
      </div>
      <p class="sn-hm-c">This page is being built. It has been being built since the spring of 1991. Thank you for your patience.</p>
      <table class="sn-hm-t"><tr>
        <td><h2>About me</h2>
          <p>My name is Harold and I keep the light at Pellow Point. I have done this for 31 years and the ships have mostly not hit anything.</p>
          <p><b>I like:</b> fog (in moderation), tinned peaches, the late radio, my cat Bosun.<br><b>I dislike:</b> gulls. One gull in particular. He knows what he did.</p>
        </td>
        <td><h2>Cool links</h2><ul>
          <li>${lk('keepers.sea/forum/odd-broadcast', 'The Lamp Room forum')}</li>
          <li>${lk('galley.sea/fish-stew', 'My famous fish stew')}</li>
          <li>${lk('forecast.sea', 'Is it foggy (yes)')}</li>
          <li>${lk('marlow.sea/~harold/bosun', 'Bosun\'s page (new!)')}</li>
        </ul></td>
      </tr></table>
      <div class="sn-hm-count">You are visitor number <span class="sn-digits">${digits}</span></div>
      <div class="sn-gb">
        <h2>Sign my guestbook!</h2>
        <ul class="sn-gb-list">
          <li><b>A seagull</b> wrote: SQUAWK. Nice page. Have you got any chips.</li>
          <li><b>Your neighbour</b> wrote: Harold your light keeps coming in my bedroom window every 10 seconds.</li>
          <li><b>Harold</b> wrote: That is the point of it, Brenda.</li>
          ${gb.map((e) => `<li><b>${esc(e.n)}</b> wrote: ${esc(e.m)} <em>(awaiting approval. Harold checks every Christmas.)</em></li>`).join('')}
        </ul>
        <form class="sn-gb-f" data-guestbook>
          <input name="n" maxlength="24" placeholder="Your name" aria-label="Your name" autocomplete="off">
          <input name="m" maxlength="120" placeholder="Say something nice" aria-label="Message" autocomplete="off">
          <button type="submit">Sign it</button>
        </form>
      </div>
      <p class="sn-hm-ft">Made by hand in a lighthouse. Best viewed at night.</p>
    </div>`;
  },
  mount(root, env) {
    const f = root.querySelector('[data-guestbook]');
    if (!f) return;
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const n = f.n.value.trim().slice(0, 24) || 'A stranger', m = f.m.value.trim().slice(0, 120);
      if (!m) { f.m.focus(); env.sfx.beep('err'); return; }
      const gb = store.get('ns-kos-guestbook', []);
      gb.push({ n, m });
      store.set('ns-kos-guestbook', gb.slice(-8));
      env.sfx.beep('post');
      env.reload();
    });
  },
});

const STEW = [
  [1, 'medium potato', 'medium potatoes', 'diced'], [0.5, 'onion', 'onions', 'chopped, with feeling'], [1, 'clove of garlic', 'cloves of garlic', ''],
  [150, 'g white fish', 'g white fish', 'whatever the boat brought'], [50, 'g smoked fish', 'g smoked fish', 'for the fog flavor'],
  [250, 'ml fish stock', 'ml fish stock', ''], [100, 'ml milk', 'ml milk', ''], [1, 'bay leaf', 'bay leaves', ''],
  [1, 'knob of butter', 'knobs of butter', 'a generous knob'], [1, 'pinch of pepper', 'pinches of pepper', ''],
];
page('galley.sea/fish-stew', {
  title: 'Galley recipes: Fog-night fish stew',
  desc: 'Harold\'s fog-night fish stew. Potatoes, smoked fish, patience. Scales from one keeper to six.',
  keys: 'recipe galley fish stew food cooking soup chowder potato dinner kitchen eat',
  render: () => `
  <div class="sn-rc">
    <div class="sn-rc-hd"><span>GALLEY NOTES</span><h1>Fog-night fish stew</h1><p>Warms a keeper from the boots up. Takes about forty minutes, or one full rotation of the lamp watch.</p></div>
    <div class="sn-rc-grid">
      <section class="sn-rc-ing"><h2>You will need</h2>
        <div class="sn-rc-serve" role="group" aria-label="Servings">Serves
          ${[1, 2, 4, 6].map((n) => `<button type="button" data-serve="${n}" class="${n === 2 ? 'on' : ''}">${n}</button>`).join('')} keepers</div>
        <ul data-ing></ul>
      </section>
      <section class="sn-rc-steps"><h2>Method</h2><ol>
        <li>Melt the butter in your biggest pot. Soften the onion and garlic gently. Do not rush. Nothing good happens fast in a lighthouse.</li>
        <li>Add the potatoes and the stock. Simmer for 15 minutes, or until a potato gives up when poked.</li>
        <li>Lay the fish on top in big pieces. Lid on, 6 minutes. Go and check the light.</li>
        <li>Pour in the milk, add the bay leaf and pepper. Warm through but never boil, or it sulks.</li>
        <li>Serve in a deep bowl with bread. Eat while watching the fog roll in. Wash up tomorrow.</li>
      </ol></section>
    </div>
    <div class="sn-rc-com"><h2>Comments (3)</h2>
      <p><b>Brenda (neighbour):</b> Made this. Lovely. Harold please angle your light away from my window.</p>
      <p><b>old_tom_pellow:</b> Needs more pepper. Everything needs more pepper.</p>
      <p><b>Morris:</b> SQUAWK</p></div>
  </div>`,
  mount(root, env) {
    const ul = root.querySelector('[data-ing]');
    const fmt = (v) => (v % 1 === 0 ? String(v) : v.toFixed(1));
    const draw = (n) => {
      ul.innerHTML = STEW.map(([q, one, many, note]) => {
        const amount = q >= 10 ? Math.round(q * n / 10) * 10 : q * n;
        const word = amount <= 1 ? one : many;
        const txt = q >= 10 ? `${amount}${word}` : amount === 0.5 ? `half ${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}` : `${fmt(amount)} ${word}`;
        return `<li><b>${esc(txt)}</b>${note ? ' <span>' + esc(note) + '</span>' : ''}</li>`;
      }).join('');
    };
    draw(2);
    root.querySelectorAll('[data-serve]').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('[data-serve]').forEach((x) => x.classList.toggle('on', x === b));
      draw(+b.dataset.serve);
      env.sfx.beep('tick');
    }));
  },
});

page('find.sea', {
  title: 'Seanet search',
  desc: 'Find any page on the Seanet by keyword.',
  keys: 'search find look query',
  render: ({ q }) => {
    const query = (q || '').trim();
    let results = '';
    if (query) {
      const words = query.toLowerCase().split(/[^a-z0-9~]+/).filter(Boolean);
      const hits = Object.values(PAGES).filter((p) => p.addr !== 'find.sea').map((p) => {
        const hay = (p.title + ' ' + p.desc + ' ' + p.keys + ' ' + p.addr).toLowerCase();
        const score = words.reduce((s, w) => s + (hay.includes(w) ? (p.keys.includes(w) ? 3 : 1) : 0), 0);
        return { p, score };
      }).filter((h) => h.score > 0).sort((a, b) => b.score - a.score);
      results = hits.length
        ? `<p class="sn-fd-n">${hits.length} page${hits.length > 1 ? 's' : ''} found for <b>${esc(query)}</b>, which is ${Math.round(hits.length / 8 * 100)}% of the known Seanet.</p>
           <ol class="sn-fd-r">${hits.map(({ p }) => `<li>${lk(p.addr, esc(p.title))}<div class="sn-fd-u">${esc(p.addr)}</div><p>${esc(p.desc)}</p></li>`).join('')}</ol>`
        : `<div class="sn-fd-none"><p>Nothing on the Seanet matches <b>${esc(query)}</b>.</p><p>It may be out past the horizon, where Lookout cannot reach. Try ${['fog', 'stew', 'radio', 'duck', 'guestbook'].map((w) => lk('find.sea/?q=' + w, w)).join(', ')}.</p></div>`;
    }
    return `
    <div class="sn-fd">
      <div class="sn-fd-logo">find<span>.sea</span></div>
      <form class="sn-search" data-search>
        <input type="text" name="q" value="${esc(query)}" placeholder="What are you looking for?" aria-label="Search the Seanet" autocomplete="off">
        <button type="submit">Find</button>
      </form>
      ${results || '<p class="sn-fd-hint">Searching all eight pages of the Seanet in under a second. Probably.</p>'}
    </div>`;
  },
});

function noSignal(addr) {
  const far = /\.(com|org|net|io|co|uk|gov|edu|app|dev)\b/.test(addr);
  return `
  <div class="sn-ns">
    <div class="sn-ns-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <h1>No signal out here</h1>
    <p><b>${esc(addr || 'That address')}</b> did not answer.</p>
    <p>${far ? 'That sounds like a page from the wider internet. It is somewhere past the horizon, and this old machine only reaches the Seanet.' : 'Maybe it is past the horizon. Maybe the gulls are sitting on the antenna again. Either way, nothing came back.'}</p>
    <div class="sn-ns-acts">${lk('home.sea', 'Go to Seanet home', 'sn-btn')}${lk('find.sea/?q=' + encodeURIComponent(addr.split('/').pop() || ''), 'Search the Seanet', 'sn-btn')}</div>
  </div>`;
}

// ---------------- browser ----------------

function normalize(raw) {
  let a = String(raw || '').trim();
  if (!a) return HOME;
  a = a.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '');
  const [path, query] = a.split('?');
  let p = path.replace(/\/+$/, '').toLowerCase();
  if (p === 'home' || p === 'seanet' || p === 'seanet.home') p = HOME;
  return query != null ? `${p}/?${query}` : p;
}
function isAddress(s) { return /^\S+\.\S+$/.test(s.trim()) || /^[a-z]+:\/\//i.test(s.trim()); }

export function mountBrowser(body, { sfx, compact }) {
  body.classList.add('lk');
  body.innerHTML = `
    <div class="lk-bar">
      <button class="lk-b" data-act="back" aria-label="Back" title="Back">${GLYPH.back}</button>
      <button class="lk-b" data-act="fwd" aria-label="Forward" title="Forward">${GLYPH.fwd}</button>
      <button class="lk-b lk-hide-s" data-act="reload" aria-label="Reload" title="Reload">${GLYPH.reload}</button>
      <button class="lk-b" data-act="home" aria-label="Home" title="Home">${GLYPH.home}</button>
      <form class="lk-addr"><span class="lk-proto" aria-hidden="true">sea://</span><input type="text" aria-label="Address" spellcheck="false" autocomplete="off" autocapitalize="off"><button type="submit" class="lk-go">Go</button></form>
      <div class="lk-bm-wrap"><button class="lk-b" data-act="bm" aria-label="Bookmarks" aria-expanded="false" title="Bookmarks">${GLYPH.star}</button>
        <div class="lk-bm" role="menu" hidden>
          <div class="lk-bm-h">Harbor charts</div>
          ${['home.sea', 'forecast.sea', 'port.sea/board', 'lostfound.sea', 'keepers.sea/forum/odd-broadcast', 'marlow.sea/~harold', 'galley.sea/fish-stew', 'find.sea']
            .map((a) => `<button role="menuitem" data-bm="${a}"><b>${esc(PAGES[a].title.replace(/^.*: /, ''))}</b><span>${a}</span></button>`).join('')}
        </div></div>
    </div>
    <div class="lk-load"><i></i></div>
    <div class="lk-view" tabindex="-1"><div class="lk-page"></div></div>
    <div class="lk-status"><span class="lk-st-t">Done</span><span class="lk-sig" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="lk-st-net">Seanet</span></div>`;
  const $ = (s) => body.querySelector(s);
  const input = $('.lk-addr input'), view = $('.lk-view'), pg = $('.lk-page'), load = $('.lk-load'), st = $('.lk-st-t'), bm = $('.lk-bm');
  const hist = [], fwd = [];
  let cur = null, loadT = 0, dead = false;

  function render(addr, instant) {
    clearTimeout(loadT);
    cur = addr;
    let shown = addr; try { shown = decodeURIComponent(addr); } catch (e) { /* ignore */ }
    input.value = shown;
    $('[data-act=back]').disabled = !hist.length;
    $('[data-act=fwd]').disabled = !fwd.length;
    const [path, qs] = addr.split('/?');
    const params = new URLSearchParams(qs || '');
    const p = PAGES[path];
    body.classList.add('loading');
    st.textContent = `Hailing ${path}...`;
    if (!instant) sfx.beep('modem');
    const finish = () => {
      if (dead) return;
      body.classList.remove('loading');
      const env = { now: new Date(), q: params.get('q') || '', sfx, go, reload: () => render(cur, true) };
      try {
        pg.className = 'lk-page' + (p ? ' pg-' + path.replace(/[^a-z]+/g, '-') : ' pg-nosignal');
        pg.innerHTML = p ? p.render(env) : noSignal(path);
        if (p && p.mount) p.mount(pg, env);
      } catch (e) {
        pg.innerHTML = noSignal(path);
      }
      view.scrollTop = 0;
      st.textContent = p ? 'Done' : 'No reply';
      body.classList.toggle('nosig', !p);
      const t = body.closest('.kw') && body.closest('.kw').querySelector('.kw-title');
      if (t) t.textContent = 'Lookout: ' + (p ? p.title.replace(/^.*: /, '') : 'No signal');
    };
    if (instant) finish(); else loadT = setTimeout(finish, 260 + Math.random() * 320);
  }
  function go(raw, opts = {}) {
    let a;
    const s = String(raw || '').trim();
    if (s && !isAddress(s) && !PAGES[s.toLowerCase()]) a = 'find.sea/?q=' + encodeURIComponent(s);
    else a = normalize(s);
    if (cur && !opts.noHist) { hist.push(cur); fwd.length = 0; }
    render(a);
  }

  body.addEventListener('click', (e) => {
    const a = e.target.closest('[data-go]');
    if (a && body.contains(a)) { e.preventDefault(); sfx.beep('tick'); go(a.dataset.go); return; }
    const b = e.target.closest('[data-act]');
    if (b) {
      const act = b.dataset.act;
      if (act === 'back' && hist.length) { fwd.push(cur); render(hist.pop()); }
      else if (act === 'fwd' && fwd.length) { hist.push(cur); render(fwd.pop()); }
      else if (act === 'reload') render(cur);
      else if (act === 'home') go(HOME);
      else if (act === 'bm') {
        const show = bm.hidden;
        bm.hidden = !show; b.setAttribute('aria-expanded', String(show));
        sfx.beep('tick');
      }
      if (act !== 'bm') { bm.hidden = true; }
      return;
    }
    const m = e.target.closest('[data-bm]');
    if (m) { bm.hidden = true; go(m.dataset.bm); return; }
    if (!e.target.closest('.lk-bm')) bm.hidden = true;
  });
  body.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-go]')) { e.preventDefault(); go(e.target.dataset.go); }
  });
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.matches('.lk-addr')) { go(input.value); input.blur(); return; }
    if (e.target.matches('[data-search]')) {
      const q = e.target.q.value.trim();
      if (q) go('find.sea/?q=' + encodeURIComponent(q));
    }
  });
  input.addEventListener('focus', () => input.select());

  render(HOME, true);
  return {
    go,
    get address() { return cur; },
    destroy() { dead = true; clearTimeout(loadT); },
    compact,
  };
}

// ---------------- styles ----------------

export const webCss = `
.lk{display:flex;flex-direction:column;background:#efe6d2;min-height:0}
.lk-bar{display:flex;align-items:center;gap:4px;padding:6px;background:#e2d5b8;border-bottom:2px solid #0d1a24;position:relative;z-index:2}
.lk-b{flex:none;width:34px;height:34px;display:grid;place-items:center;border:2px solid #0d1a24;border-radius:6px;background:#f6efdf;color:#0d1a24;cursor:pointer;box-shadow:2px 2px 0 rgba(13,26,36,.35);padding:0}
.lk-b:hover{background:#fff8e8}.lk-b:active{transform:translate(1px,1px);box-shadow:1px 1px 0 rgba(13,26,36,.35)}
.lk-b:disabled{opacity:.38;cursor:default;transform:none}
.lk-addr{flex:1;min-width:0;display:flex;align-items:center;height:34px;border:2px solid #0d1a24;border-radius:6px;background:#fffdf6;overflow:hidden;margin:0 2px}
.lk-proto{font:500 13px var(--f-mono);color:#7d8a93;padding-left:8px}
.lk-addr input{flex:1;min-width:0;border:0;background:transparent;font:500 15px var(--f-mono);color:#0d1a24;padding:0 4px;height:100%;outline:none}
.lk-go{flex:none;height:100%;border:0;border-left:2px solid #0d1a24;background:#1d3b53;color:#f6efdf;font:600 13px var(--f-mono);padding:0 12px;cursor:pointer}
.lk-bm-wrap{position:relative}
.lk-bm{position:absolute;right:0;top:40px;width:270px;max-width:calc(100vw - 40px);background:#fbf5e6;border:2px solid #0d1a24;border-radius:6px;box-shadow:4px 4px 0 rgba(13,26,36,.4);padding:4px;z-index:5}
.lk-bm-h{font:600 11px var(--f-mono);letter-spacing:.12em;text-transform:uppercase;color:#7a6b4c;padding:6px 8px}
.lk-bm button{display:flex;flex-direction:column;align-items:flex-start;width:100%;border:0;background:none;padding:7px 8px;border-radius:4px;cursor:pointer;text-align:left;color:#0d1a24;min-height:40px;justify-content:center}
.lk-bm button:hover,.lk-bm button:focus-visible{background:#1d3b53;color:#f6efdf;outline:none}
.lk-bm b{font:600 13.5px var(--f-body)}.lk-bm span{font:12px var(--f-mono);opacity:.7}
.lk-load{height:3px;background:#cbbd9c;position:relative;overflow:hidden}
.lk-load i{position:absolute;inset:0;width:30%;background:#d8553f;transform:translateX(-100%);opacity:0}
.lk.loading .lk-load i{opacity:1;animation:lkload .7s linear infinite}
@keyframes lkload{to{transform:translateX(340%)}}
.lk-view{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;background:#fff;-webkit-overflow-scrolling:touch;outline:none;overscroll-behavior:contain}
.lk.loading .lk-page{opacity:.35;filter:grayscale(.6)}
.lk-page{transition:opacity .15s;flex:1 0 auto;display:flex;flex-direction:column}
.lk-page>*{flex:1 0 auto}
.lk-status{display:flex;align-items:center;gap:8px;padding:3px 10px;background:#e2d5b8;border-top:2px solid #0d1a24;font:12px var(--f-mono);color:#3c4a54}
.lk-st-t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lk-sig{display:flex;align-items:flex-end;gap:2px;height:12px}
.lk-sig i{width:3px;background:#2f6f3f}.lk-sig i:nth-child(1){height:4px}.lk-sig i:nth-child(2){height:6px}.lk-sig i:nth-child(3){height:9px}.lk-sig i:nth-child(4){height:12px}
.lk.nosig .lk-sig i{background:#b9ad92}.lk.loading .lk-sig i{animation:lksig .5s steps(2) infinite}
@keyframes lksig{50%{opacity:.25}}
.kc-compact .lk-hide-s{display:none}
.kc-compact .lk-proto{display:none}
.kc-compact .lk-b{width:38px;height:38px}
.kc-compact .lk-addr{height:38px}

/* shared page bits */
.lk-page{font:15px/1.5 var(--f-body);color:#1c262d}
.sn-a{color:#1a56a6;text-decoration:underline;cursor:pointer;text-underline-offset:2px}
.sn-a:hover{color:#d8553f}.sn-a:focus-visible{outline:2px dashed #d8553f;outline-offset:2px}
.sn-small{font-size:13px;color:#5a666e;margin-top:18px}
.sn-btn{display:inline-flex;align-items:center;min-height:42px;padding:0 16px;border:2px solid #0d1a24;border-radius:6px;background:#ffd9a0;color:#0d1a24;text-decoration:none;font-weight:600;box-shadow:3px 3px 0 #0d1a24}
.sn-search{display:flex;gap:6px;max-width:520px}
.sn-search input{flex:1;min-width:0;height:42px;border:2px solid #0d1a24;border-radius:6px;padding:0 12px;font:16px var(--f-body);background:#fff}
.sn-search button{height:42px;padding:0 18px;border:2px solid #0d1a24;border-radius:6px;background:#1d3b53;color:#fff;font:600 15px var(--f-body);cursor:pointer;box-shadow:3px 3px 0 #0d1a24}

/* home */
.sn-home{background:#f4efe3}
.sn-home-hd{padding:26px 24px 30px;color:#f4efe3;background:linear-gradient(180deg,#0f2a3d,#163a50);margin-bottom:18px;border-bottom:4px solid #b8914f}
.sn-logo{font:800 54px/0.9 var(--f-display);letter-spacing:.04em;color:#ffd9a0}
.sn-logo span{color:#f4efe3}
.sn-tag{margin:6px 0 16px;color:#b9cad4;max-width:520px}
.sn-home-grid{display:grid;grid-template-columns:1.6fr 1fr;gap:18px;padding:0 24px 10px}
.sn-home h2{font:700 22px var(--f-display);letter-spacing:.04em;text-transform:uppercase;margin:0 0 8px;color:#1d3b53}
.sn-ports ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sn-ports .sn-a{display:flex;flex-direction:column;gap:2px;padding:12px 14px;min-height:64px;background:#fff;border:2px solid #0d1a24;border-radius:8px;text-decoration:none;color:#0d1a24;box-shadow:3px 3px 0 rgba(13,26,36,.8);transition:transform .1s}
.sn-ports .sn-a:hover{transform:translate(-1px,-1px);box-shadow:4px 4px 0 #d8553f;color:#0d1a24}
.sn-ports b{font-size:15px}.sn-ports span{font-size:13px;color:#5a666e}
.sn-today{background:#fffaf0;border:2px dashed #b8914f;border-radius:8px;padding:14px 16px;align-self:start}
.sn-date{font:600 15px var(--f-mono);margin:0 0 8px}
.sn-today dl{display:grid;grid-template-columns:1fr auto;gap:4px 10px;margin:0 0 10px;font-size:14px}
.sn-today dd{margin:0;font:600 14px var(--f-mono);text-align:right}
.sn-note{font:600 19px/1.15 var(--f-hand);color:#8a4a2b;margin:0}
.sn-foot{padding:14px 24px 22px;font-size:13px;color:#6b767d}
.kc-compact .sn-home-grid,.lk-narrow .sn-home-grid{grid-template-columns:1fr}
.kc-compact .sn-ports ul,.lk-narrow .sn-ports ul{grid-template-columns:1fr}
.kc-compact .sn-logo{font-size:44px}

/* forecast */
.sn-fc{padding:22px 24px 28px;background:#f2f5f7;min-height:100%}
.sn-fc-band{display:inline-block;font:600 11px var(--f-mono);letter-spacing:.2em;background:#1d3b53;color:#fff;padding:4px 8px}
.sn-fc h1{font:800 40px/1 var(--f-display);margin:10px 0 4px;color:#0d1a24;text-transform:uppercase;letter-spacing:.02em}
.sn-fc-issued{margin:0 0 12px;color:#3c4a54}
.sn-fc-syn{background:#fff;border-left:5px solid #2f6f8f;padding:10px 14px;margin-bottom:14px}
.sn-fc-wrap{overflow-x:auto;border:2px solid #0d1a24;background:#fff}
.sn-fc-t{border-collapse:collapse;width:100%;font-size:14px;min-width:560px}
.sn-fc-t th,.sn-fc-t td{padding:8px 10px;text-align:left;border-bottom:1px solid #d5dde2;vertical-align:top}
.sn-fc-t thead th{background:#0d1a24;color:#e9eef2;font:600 12px var(--f-mono);letter-spacing:.08em;text-transform:uppercase}
.sn-fc-t tbody th{font-weight:700;white-space:nowrap}
.sn-fc-t tr.sn-gale td,.sn-fc-t tr.sn-gale th{background:#fbe5df}
.sn-fc-t tr.sn-gale th::after{content:"GALE";margin-left:6px;font:700 10px var(--f-mono);color:#fff;background:#d8553f;padding:1px 4px;vertical-align:2px}
.sn-fc-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}
.sn-fc-box{background:#fff;border:2px solid #0d1a24;padding:10px 14px}
.sn-fc-box h3{margin:0 0 6px;font:700 18px var(--f-display);text-transform:uppercase;letter-spacing:.04em}
.sn-fc-box p{margin:0}
.kc-compact .sn-fc-cols{grid-template-columns:1fr}

/* ships board */
.sn-board{background:#121416;min-height:100%;padding:20px 22px 26px;color:#ffcf6e}
.sn-board-hd{display:flex;justify-content:space-between;font:600 13px var(--f-mono);letter-spacing:.2em;color:#9aa3a8}
.sn-board-clock{color:#ffcf6e;background:#000;padding:2px 8px;border:1px solid #333}
.sn-board h1{font:800 42px/1 var(--f-display);color:#f4efe3;text-transform:uppercase;margin:8px 0 14px;letter-spacing:.03em}
.sn-board-wrap{overflow-x:auto}
.sn-board table{width:100%;border-collapse:separate;border-spacing:0 4px;font:600 14px var(--f-mono);min-width:520px}
.sn-board th{text-align:left;font-size:11px;letter-spacing:.14em;color:#7d868c;padding:0 10px;text-transform:uppercase}
.sn-board td{background:#1e2226;padding:9px 10px;text-transform:uppercase;border-top:1px solid #2c3136;border-bottom:1px solid #08090a;letter-spacing:.04em}
.sn-board td:first-child{border-radius:3px 0 0 3px}.sn-board td:last-child{border-radius:0 3px 3px 0}
.sn-board .sn-c{text-align:center;color:#f4efe3}
.sn-st.sn-ok{color:#7fe08a}.sn-st.sn-late{color:#ff7a5c}.sn-st.sn-exp{color:#ffcf6e}
.sn-board-ft{color:#8d969b;font:13px var(--f-body);margin-top:14px}
.sn-board-ft .sn-a{color:#ffcf6e}

/* lost and found */
.sn-lf{background:#efe4c8 repeating-linear-gradient(0deg,transparent 0 27px,rgba(120,90,40,.08) 27px 28px);min-height:100%;padding:22px 22px 28px;font-family:Georgia,"Times New Roman",serif}
.sn-lf h1{margin:0;font:900 38px/1 Georgia,serif;color:#2a1d10;border-bottom:4px double #2a1d10;padding-bottom:8px}
.sn-lf h1 span{display:block;font:italic 400 15px Georgia,serif;letter-spacing:.06em;margin-bottom:4px;color:#6b5434}
.sn-lf-sub{font-style:italic;color:#5a4528;margin:8px 0 16px}
.sn-lf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.sn-ad{background:#fffaf0;border:1px solid #b9a77f;padding:12px 14px 10px;box-shadow:2px 3px 0 rgba(60,40,10,.25);transform:rotate(var(--tilt));position:relative}
.sn-ad-k{display:inline-block;font:700 11px var(--f-mono);letter-spacing:.16em;text-transform:uppercase;padding:2px 6px;background:#2a1d10;color:#fffaf0}
.sn-ad-found .sn-ad-k{background:#2f6f3f}.sn-ad-wanted .sn-ad-k{background:#8a4a2b}
.sn-ad h3{margin:8px 0 4px;font:700 19px/1.15 Georgia,serif;color:#2a1d10}
.sn-ad p{margin:0;font:14.5px/1.45 Georgia,serif;color:#3a2c18}
.sn-ad-ref{font:11px var(--f-mono);color:#9a8763;margin-top:8px;text-align:right}
.sn-lf .sn-small{font-family:var(--f-body)}

/* forum */
.sn-forum{background:#dfe4ea;min-height:100%;padding:0 0 20px;font:14px/1.5 Verdana,Tahoma,var(--f-body)}
.sn-fm-top{background:linear-gradient(#34506b,#1d3b53);color:#fff;padding:14px 18px;display:flex;flex-direction:column;gap:2px;border-bottom:3px solid #b8914f}
.sn-fm-top b{font:800 26px var(--f-display);letter-spacing:.06em;text-transform:uppercase;color:#ffd9a0}
.sn-fm-top span{font-size:12.5px;color:#c9d6e0}
.sn-fm-crumb{padding:8px 18px;font-size:12.5px;background:#c9d1da;border-bottom:1px solid #9aa7b4}
.sn-post{display:grid;grid-template-columns:150px 1fr;margin:10px 14px 0;background:#fff;border:1px solid #9aa7b4}
.sn-post-u{background:#eef1f4;border-right:1px solid #c3ccd5;padding:10px;display:flex;flex-direction:column;gap:1px;font-size:11.5px;color:#55626e}
.sn-post-u b{font-size:13px;color:#1d3b53;word-break:break-all}
.sn-av{width:40px;height:40px;border-radius:4px;background:hsl(var(--h) 45% 45%);color:#fff;display:grid;place-items:center;font:800 22px var(--f-display);margin-bottom:5px;border:2px solid #0d1a24}
.sn-post-b{padding:8px 14px 10px;min-width:0}
.sn-post-meta{font-size:11.5px;color:#7b8794;border-bottom:1px dotted #c3ccd5;padding-bottom:4px}
.sn-post-b p{margin:8px 0}
.sn-post-b p b{background:#fff3c4;padding:0 3px;border:1px solid #e3cf7a}
.sn-sig{font-size:11.5px;color:#8a95a0;border-top:1px solid #e3e7eb;padding-top:4px;font-style:italic}
.sn-mod .sn-post-u{background:#fdf2e3}.sn-mod .sn-post-u b{color:#b5502f}
.sn-fm-locked{margin:12px 14px 0;padding:8px 12px;background:#fff3c4;border:1px solid #d9c26a;font-size:12.5px}
.kc-compact .sn-post{grid-template-columns:1fr}
.kc-compact .sn-post-u{flex-direction:row;flex-wrap:wrap;align-items:center;gap:4px 10px;border-right:0;border-bottom:1px solid #c3ccd5;padding:8px 10px}
.kc-compact .sn-av{width:30px;height:30px;font-size:16px;margin:0}

/* marlow home page */
.sn-hm{min-height:100%;padding:0 18px 24px;text-align:center;color:#fff;font-family:"Comic Sans MS","Chalkboard SE","Comic Neue",var(--f-hand),cursive;
  background-color:#0c1f63;background-image:radial-gradient(#ffffff55 1px,transparent 1.5px),radial-gradient(#ffd9a040 1px,transparent 1.5px);background-size:40px 40px,23px 23px;background-position:0 0,11px 7px}
.sn-hm-scroll{overflow:hidden;white-space:nowrap;background:#000;color:#3cff5a;font:600 14px var(--f-mono);padding:5px 0;margin:0 -18px;border-bottom:2px solid #ff3cc8}
.sn-hm-scroll span{display:inline-block;padding-left:100%;animation:snscroll 16s linear infinite}
@keyframes snscroll{to{transform:translateX(-100%)}}
.sn-hm-h{font:900 38px/1.05 "Comic Sans MS","Chalkboard SE",var(--f-display),cursive;margin:18px 0 6px;background:linear-gradient(90deg,#ff5f5f,#ffd23c,#5fff7a,#3cd2ff,#c86bff);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(3px 3px 0 #000)}
.sn-uc{position:relative;width:170px;height:150px;margin:8px auto 2px}
.sn-uc-sign{position:absolute;left:35px;top:6px;width:100px;height:100px;background:#ffcc00;border:4px solid #111;transform:rotate(45deg);display:grid;place-items:center;box-shadow:0 0 0 3px #ffcc00;animation:snblink 1.2s steps(2) infinite}
.sn-uc-sign span{transform:rotate(-45deg);font:900 13px/1.05 var(--f-display);color:#111;letter-spacing:.04em;text-align:center}
.sn-uc-bar{position:absolute;left:4px;right:4px;bottom:26px;height:20px;border:3px solid #111;background:repeating-linear-gradient(45deg,#ff8a00 0 12px,#fff 12px 24px)}
.sn-uc-legs i{position:absolute;bottom:0;width:6px;height:28px;background:#111}.sn-uc-legs i:first-child{left:18px}.sn-uc-legs i:last-child{right:18px}
@keyframes snblink{50%{box-shadow:0 0 0 3px #ffcc00,0 0 22px 4px #ffcc00aa}}
.sn-hm-c{color:#ffe98a;font-size:14px;margin:0 auto 14px;max-width:420px}
.sn-hm-t{width:100%;max-width:640px;margin:0 auto;border:3px ridge #c0c0c0;background:#00000066;border-spacing:8px}
.sn-hm-t td{vertical-align:top;text-align:left;padding:6px 10px;width:50%}
.sn-hm h2{color:#ffd23c;font:700 20px "Comic Sans MS",var(--f-hand),cursive;margin:4px 0 6px;text-decoration:underline wavy #ff5fd2}
.sn-hm p,.sn-hm li{font-size:14.5px}
.sn-hm .sn-a{color:#7fe3ff}.sn-hm .sn-a:hover{color:#ffd23c}
.sn-hm-count{margin:16px 0 10px;font-size:14px}
.sn-digits{display:inline-flex;gap:2px;vertical-align:middle;margin-left:4px}
.sn-digits i{font:700 16px var(--f-mono);font-style:normal;background:#000;color:#ff4040;padding:1px 4px;border:1px solid #555}
.sn-gb{max-width:640px;margin:0 auto;background:#fffbe6;color:#222;border:4px double #ff5fd2;padding:10px 14px;text-align:left}
.sn-gb h2{color:#c0137d;text-decoration:none}
.sn-gb-list{list-style:square;padding-left:20px;margin:6px 0 10px}
.sn-gb-list li{margin:4px 0;font-size:14px}.sn-gb-list em{color:#888;font-size:12px}
.sn-gb-f{display:flex;gap:6px;flex-wrap:wrap}
.sn-gb-f input{flex:1 1 140px;min-width:0;height:40px;border:2px inset #ccc;padding:0 8px;font:16px var(--f-body)}
.sn-gb-f button{height:40px;padding:0 14px;font:700 15px "Comic Sans MS",var(--f-hand),cursive;background:#ff5fd2;color:#fff;border:3px outset #ff9be6;cursor:pointer}
.sn-hm-ft{font-size:12px;color:#aab7ff;margin-top:14px}
.kc-compact .sn-hm-t td{display:block;width:auto}

/* recipe */
.sn-rc{background:#fbf7ee;min-height:100%;padding:0 0 22px}
.sn-rc-hd{background:#3b2a1c;color:#f4e6cf;padding:22px 24px 18px;border-bottom:6px solid #d8553f}
.sn-rc-hd span{font:600 11px var(--f-mono);letter-spacing:.24em;color:#e8b48a}
.sn-rc-hd h1{font:800 44px/1 var(--f-display);text-transform:uppercase;margin:6px 0;letter-spacing:.02em}
.sn-rc-hd p{margin:0;color:#d9c7aa;max-width:560px}
.sn-rc-grid{display:grid;grid-template-columns:1fr 1.4fr;gap:20px;padding:18px 24px 6px}
.sn-rc h2{font:700 22px var(--f-display);text-transform:uppercase;letter-spacing:.04em;color:#3b2a1c;margin:0 0 8px}
.sn-rc-serve{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:14px;margin-bottom:8px}
.sn-rc-serve button{width:40px;height:40px;border:2px solid #3b2a1c;border-radius:50%;background:#fff;font:700 15px var(--f-mono);cursor:pointer;color:#3b2a1c}
.sn-rc-serve button.on{background:#d8553f;color:#fff}
.sn-rc-ing ul{list-style:none;padding:0;margin:0}
.sn-rc-ing li{padding:6px 0;border-bottom:1px dashed #d8c9ad;font-size:14.5px}
.sn-rc-ing li span{color:#8a7a62;font-style:italic;font-size:13px}
.sn-rc-steps ol{margin:0;padding-left:22px}.sn-rc-steps li{margin-bottom:8px}
.sn-rc-com{margin:10px 24px 0;padding:12px 16px;background:#fff;border:1px solid #e3d6bc}
.sn-rc-com p{margin:4px 0;font-size:14px}
.kc-compact .sn-rc-grid{grid-template-columns:1fr}.kc-compact .sn-rc-hd h1{font-size:36px}

/* search */
.sn-fd{padding:40px 24px 26px;min-height:100%;background:#fdfcf8}
.sn-fd-logo{font:800 56px/1 var(--f-display);color:#1d3b53;letter-spacing:.02em;margin-bottom:14px}
.sn-fd-logo span{color:#d8553f}
.sn-fd-hint{color:#6b767d;font-size:14px}
.sn-fd-n{color:#55626e;font-size:13.5px;margin:16px 0 6px}
.sn-fd-r{list-style:none;padding:0;margin:0;max-width:620px}
.sn-fd-r li{padding:10px 0;border-bottom:1px solid #ece6d6}
.sn-fd-r .sn-a{font-size:18px;font-weight:600}
.sn-fd-u{font:12.5px var(--f-mono);color:#2f6f3f}
.sn-fd-r p{margin:2px 0 0;font-size:14px;color:#3c4a54}
.sn-fd-none{margin-top:18px;padding:14px 16px;border:2px dashed #b8914f;background:#fffaf0;max-width:560px}
.sn-fd-none p{margin:4px 0}

/* no signal */
.sn-ns{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:40px 24px;background:radial-gradient(circle at 50% 35%,#24394a,#0d1a24 70%);color:#e9eef2}
.sn-ns-bars{display:flex;align-items:flex-end;gap:6px;height:56px;margin-bottom:18px}
.sn-ns-bars i{width:12px;border:2px solid #93a4b0;border-radius:2px;opacity:.5}
.sn-ns-bars i:nth-child(1){height:14px;background:#d8553f;border-color:#d8553f;opacity:1;animation:lksig 1.4s steps(2) infinite}.sn-ns-bars i:nth-child(2){height:26px}.sn-ns-bars i:nth-child(3){height:40px}.sn-ns-bars i:nth-child(4){height:54px}
.sn-ns h1{font:800 42px/1 var(--f-display);text-transform:uppercase;letter-spacing:.03em;color:#ffd9a0;margin:0 0 12px}
.sn-ns p{max-width:440px;margin:4px 0;color:#b9cad4}.sn-ns p b{color:#fff;font-family:var(--f-mono);font-weight:500;word-break:break-all}
.sn-ns-acts{display:flex;gap:12px;margin-top:22px;flex-wrap:wrap;justify-content:center}
`;
