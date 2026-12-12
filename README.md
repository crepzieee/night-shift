# Night Shift

A lighthouse at the edge of the internet. The keeper's gone. The lamp still works.

An original interactive 3D website built with Three.js. Scroll through a cinematic intro over a foggy night sea, watch the lighthouse light up, then glide into the keeper's watch room, where everything still works:

- **Telescope**: the real night sky, with constellations
- **Radio**: tune through static to find mystery stations (and one hidden one)
- **Logbook**: leave a note for the next keeper
- **Signal lamp**: flash a message out to sea and get one back
- **Computer**: the old keeper's desktop, with a browser for the fictional "Seanet", Paint, Notepad, Reef Sweeper and a tape deck
- **Toys**: a cat, a ship's bell, coffee, a clock, a barometer and more
- **Stairs**: climb to the lamp and steer the beam to guide ships home, with a beam customizer
- **The cottage**: a cozy second room with a fire, a kettle, a gramophone and a dog

Everything is procedural: no image, model or audio files. The geometry, textures and sound are all generated in code.

## Play it

Open `dist/index.html` in a browser. It's one self-contained file.

The shared logbook and signal-lamp messages only work in the hosted Claude version. Locally they save to your own browser.

## Build it

```bash
npm install
npm run build   # writes dist/index.html
```

## Layout

- `src/main.js`: renderer, postprocessing, scroll timeline, scene switching, panels
- `src/exterior.js`, `src/ocean.js`: the intro world and the water shader
- `src/room*.js`: the keeper's watch room, props and toys
- `src/cottage*.js`: the cottage interior
- `src/lantern*.js`: the "Bring them home" beam game
- `src/radio.js`, `src/telescope.js`, `src/logbook.js`, `src/lamp.js`, `src/computer*.js`: the panels
- `src/audio.js`: Web Audio sound engine
- `docs/`: the build notes the modules were written against
