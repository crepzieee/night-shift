# Night Shift, round 2 (read CONTRACT.md first, then this)

The site is LIVE and the owner loves it. Round 2 goals: (1) the ocean must look REAL, (2) it feels laggy, fix
performance, (3) more detail and more fun things to do. "Make no mistakes": every change must be tested with
screenshots + an error-free Playwright run. Don't break what works.

Current state: `node build.mjs` builds `dist/index.html`. A static server for dist may be on port 8811
(if not: `cd dist && python3 -m http.server 8811 &`). Use a DIFFERENT port for your own harness server.
Test hook in main: `window.__ns.setProg(p)`, `openPanel(key)`, `closePanel()`, plus `ext`, `room`, `panels`, `sound`.
Existing screenshot scripts: test/main/hero.cjs (args: W H progress outfile [m]), test/main/room.cjs, flow.cjs.

## File ownership this round (edit ONLY your files)
- ocean agent: new `src/ocean.js`; in `src/exterior.js` only replace makeOcean usage/uniform plumbing (and fog
  sprites / water-adjacent bits if needed for realism). Nothing else.
- perf agent: `src/main.js`, `src/util.js`, `build.mjs`, `src/shell.html`.
- room agent: `src/room.js`, `src/room-props.js`, `src/room-textures.js`, `src/room-sky.js`, new `src/room-*.js`.
- lantern agent: new `src/lantern.js` (+ helpers `src/lantern-*.js`).
Each agent copies `dist/` nothing; test via your own harness or by building to a temp outfile
(`node build.mjs` writes dist/index.html: only the perf agent runs it; others build harness bundles in test/<name>/).

## Interface changes (everyone codes to these)
1. `buildRoom({ renderer, lowPower, isTouch, sound })` now also receives `sound` (Sound instance, may be muted).
2. Room keys: `pick()` may now return the original panel keys ('telescope','radio','logbook','lamp') OR
   new "toy" keys. Room exports `toys: { [key]: { label: 'Short label' } }` and `poke(key) -> void` which plays a
   small in-room interaction (animation + synthesized sound into `sound.bus`, guarded when `sound.ctx` is null).
   Room also exports `stairs` key handling: picking the spiral staircase returns `'stairs'`.
   `objects` and `anchor(key)` must cover toy keys and 'stairs' too (for outline + hover label).
3. Main routing: if key is a panel key -> existing focus+panel flow. If key === 'stairs' -> focus('stairs') then
   open the lantern panel. Else -> `room.poke(key)` (no panel, no scroll lock), with hover label = toys[key].label.
4. Lantern panel (`src/lantern.js`): `export const css`, `export function createLanternPanel({ sound, onClose, renderer })`
   returning the standard `{ el, open, close, update(dt,t), isOpen }`. It is a full-screen opaque panel. It MAY render
   its own Three.js scene with the SHARED `renderer` passed in (draw into its own <canvas>? No: a renderer owns one
   canvas. So: create its OWN small WebGLRenderer on its own canvas at open() and dispose it at close(), pixelRatio
   <= 1.5). While a panel with `fullscreen: true` property is open, main SKIPS rendering the room entirely.
   Add `fullscreen: true` to the returned object. (Telescope is also effectively full-screen; perf agent may mark it.)
