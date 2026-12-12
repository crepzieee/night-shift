# Night Shift, round 3 (read CONTRACT.md and CONTRACT2.md first)

Owner wants: (1) a COMPUTER on the keeper's desk you can click into: an old computer with its own little desktop OS
and apps, including a web browser and "other stuff like a normal computer". (2) The HOUSE (the keeper's cottage
seen next to the lighthouse in the intro) becomes an explorable interior, like the watch room, with things to do.
Everything must stay ORIGINAL: no real product names, logos or look-alikes (no "Safari", no Apple/Windows UI copies).
"Make no mistakes": test everything with screenshots and error-free Playwright runs.

The page runs in a sandboxed frame: iframes of other sites, fetch to other hosts, window.open, alert/confirm/prompt
are all blocked. So the browser shows in-world pages only (an original fictional little web), not the real internet.

## Ownership
- computer agent: new `src/computer.js` (+ `src/computer-*.js`), test/computer/.
- cottage agent: new `src/cottage.js` (+ `src/cottage-*.js`), test/cottage/.
- integrator agent: `src/main.js`, `src/shell.html`, `build.mjs`, `src/room*.js` (adds the computer prop + door),
  `src/exterior.js` only if needed. Test/main/.

## Interfaces
Computer panel: `export const css`, `export function createComputerPanel({ sound, onClose })` ->
`{ el, open, close, update(dt,t), isOpen, fullscreen: true }`. Full-screen: the visitor is "looking at the screen"
(CRT bezel framing, slight scanlines/curvature glow is welcome but text must stay crisp and readable).

Cottage scene: `export function buildCottage({ renderer, lowPower, isTouch, sound })` returning the SAME shape as
buildRoom: `{ scene, camera, update(dt, t, enter, look), pick(nx, ny), objects, anchor(key), focus(key), unfocus(),
toys, poke(key), resize(w,h) }`. Its pick() may return toy keys and `'door'` (go back to the lighthouse). No panels
inside the cottage unless they reuse existing panel keys (avoid). `enter` 0..1 is an entrance dolly like the room.

Room additions (integrator): a vintage computer on the desk (pickable 'computer' -> focus, then open the computer
panel) and a door in the watch room wall (pickable 'door', label "Go to the cottage") -> scene transition (warm fade
via the final pass uFade, ~0.6s out, switch, ~0.6s in) to the cottage. In the cottage 'door' -> back to the room the
same way. Touch bottom bar: add "Computer" and "Cottage" / "Back to the lighthouse" buttons as appropriate.
`window.__ns` gains `goScene('room'|'cottage')`.
