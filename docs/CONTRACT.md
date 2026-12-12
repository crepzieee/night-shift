# Night Shift — build contract (read fully before writing code)

An original website: a cinematic scroll-driven 3D intro (dark, moody, premium "product film" feel: a floating
Fresnel lighthouse lens over a night sea, big type behind it, rotating with scroll) that glides the camera over
the sea to a lighthouse and into the keeper's room. In the room, 4 objects are clickable and each opens a panel:
telescope (real constellations), radio (mystery transmissions), logbook (visitors leave shared notes),
signal lamp (flash a message out to sea, get a stranger's message back).

Quality bar: very high. It must look like a studio made it. Polish > quantity. Must work on phones (touch, 360px wide).

## Project layout (all in /home/user/lh/site)
- `node_modules/three` = three@0.160.0 (installed). esbuild installed (`npx esbuild`).
- `src/` source ES modules. `import * as THREE from 'three'`, addons from `'three/examples/jsm/...js'`.
- Bundled by esbuild into ONE IIFE, inlined into one `dist/index.html`. NO runtime network fetches at all
  (no CDN, no images, no audio files). Everything procedural: canvas textures, WebAudio synthesis.
- Only external thing allowed: Google Fonts stylesheet (already in the HTML shell). Always give fallbacks.
- OWN ONLY YOUR FILES. Never edit another agent's file. If you need something from another module, code to the
  interface below.
- Test harnesses: put yours in `test/<yourname>/` (html + build cmd). Playwright for node is available
  (`require('/opt/node-tools/node_modules/playwright')`), launch chrome with
  `executablePath:'/usr/bin/google-chrome', args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']`.
  Serve files with `npx http-server` or `python3 -m http.server`. Screenshot and LOOK at your result (Read the png). Iterate until it looks great.

## Design tokens (CSS variables defined globally by main; use them)
```
--night:#050a0f  --ink:#e9eef2  --dim:#93a4b0  --lamp:#ffd9a0  --lampHot:#ffb760  --red:#d8553f  --brass:#b8914f
--f-display:"Big Shoulders Display",Impact,"Arial Narrow",sans-serif   (weights 400-900, condensed, maritime)
--f-body:"Instrument Sans",system-ui,sans-serif
--f-hand:"Caveat","Segoe Print","Bradley Hand",cursive
--f-mono:"IBM Plex Mono",ui-monospace,monospace
```
One dark night palette. No emoji icons (draw small inline SVGs if needed). No em dashes in any user-facing copy.
Copy voice: understated, a bit wry, human. Sentence case.

## Panel convention (radio, telescope, logbook, lamp)
Each panel module exports:
```js
export const css = `...`;                       // main injects it once
export function createXPanel({ sound, onClose }) // returns:
  { el,            // root: <div class="panel panel-x" role="dialog" aria-label="..."> (main appends to #panels)
    open(),        // add class "open" (main handles focus/scroll lock), start audio/animation
    close(),       // remove "open", stop audio; main calls this on Esc too
    update(dt, t), // called every frame by main only while open (dt seconds, t seconds since start)
    isOpen }       // getter
```
- `.panel` base CSS is provided by main: `position:fixed;inset:0;z-index:40;display:grid;place-items:center;
  opacity:0;pointer-events:none;transition:opacity .45s` and `.panel.open{opacity:1;pointer-events:auto}` with a
  dark translucent backdrop (`background:rgba(3,6,10,.72);backdrop-filter:blur(6px)`). You style the inside.
- Every panel has a close button: `<button class="panel-close">Back to the room</button>` that calls `onClose()`.
  (main gives `.panel-close` a base style: top-right, pill. You may restyle inside your panel.)
- Must fit and be usable at 360x640 (touch) and look great at 1440x900. Min tap target 44px. Inputs 16px font.
- `sound` is the Sound instance (below). Call `sound.ui('click')` etc. for UI feedback. Audio must silently no-op
  when `sound.ctx` is null or sound is off. Never create your own AudioContext; use `sound.ensure()` (returns bool)
  inside a user gesture (open() is always called from a click/tap), then `sound.ctx` and connect to `sound.bus`.

## Sound (src/audio.js) interface
```js
export class Sound {
  ensure()            // create AudioContext if needed (call in a gesture). returns true if ctx exists.
  get ctx()           // AudioContext | null
  get bus()           // GainNode: connect panel audio here (goes through master mute)
  get reverb()        // ConvolverNode send (input) for wet sends, routes to master
  get on()            // bool
  setOn(bool)         // mute/unmute with smooth ramp; persists to localStorage 'ns-sound' ('1'/'0') in try/catch
  toggle()
  update(dt, { p, inRoom, beam, panelOpen })   // every frame; p = intro scroll 0..1, beam = lighthouse beam 0..1
  boom()              // cinematic impact when the lighthouse beam ignites
  ui(kind)            // 'hover'|'click'|'open'|'close'|'page'|'write'|'shutter'|'whoosh'|'blip'
}
```

## Room (src/room.js) interface
```js
export function buildRoom({ renderer, lowPower, isTouch }) -> {
  scene, camera,                 // PerspectiveCamera owned by room
  update(dt, t, enter, look),    // enter: 0..1 entrance dolly progress (0 = just came through, 1 = settled)
                                 // look: {x,y} in -1..1 (mouse parallax or touch-drag yaw), room clamps it
  pick(ndcX, ndcY) -> key|null,  // raycast; keys: 'telescope','radio','logbook','lamp'
  objects,                       // { telescope, radio, logbook, lamp }: Object3D groups (for OutlinePass + labels)
  anchor(key) -> THREE.Vector3,  // world point to pin the hover label / tap marker
  focus(key) -> Promise,         // tween camera toward the object (~0.9s), resolves when done
  unfocus() -> Promise,          // tween back to the room view
  flashLamp() -> Promise,        // signal lamp sequence: camera eases to look out the window, lamp flashes a few
                                 // times, a light travels out to the horizon, ~2s later a faint light blinks back
                                 // on the horizon 3 times. Resolves when done (~6s). Camera returns after.
  setRadioOn(bool),              // radio dial glow brighter while radio panel open
  resize(w, h)
}
```
The renderer has `shadowMap.enabled = true` (PCFSoft), ACES tone mapping and bloom (threshold ~0.8) applied
by main's composer, so emissive/basic colors > 1.0 glow.

## Scroll + mode (main.js, owned by the lead)
Page is ~800vh tall; progress p 0..1 smoothed. p < 0.91 renders the exterior; p >= 0.91 renders the room
(behind a warm fade). Panels lock scroll while open.
