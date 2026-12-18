# Night Shift

A lighthouse at the edge of the internet. The keeper's gone. The lamp still works.

### [Play it live → crepzieee.github.io/night-shift](https://crepzieee.github.io/night-shift/)

![The intro: a brass lighthouse lens floating over a night sea, NIGHT SHIFT in big type behind it](media/intro.png)

An original interactive 3D website built with Three.js. Scroll through a cinematic intro over a foggy night sea, watch the lighthouse light up, then glide into the keeper's watch room, where everything still works:

- **Telescope**: the real night sky, with constellations
- **Radio**: tune through static to find mystery stations (and one hidden one)
- **Logbook**: leave a note for the next keeper
- **Signal lamp**: flash a message out to sea and get one back
- **Computer**: the old keeper's desktop, with a browser for the fictional "Seanet", Paint, Notepad, Reef Sweeper and a tape deck
- **Toys**: a cat, a ship's bell, coffee, a clock, a barometer and more
- **Stairs**: climb to the lamp and steer the beam to guide ships home, with a beam customizer
- **The cottage**: a cozy second room with a fire, a kettle, a gramophone and a dog

![The keeper's watch room: desk, radio, telescope, old computer, a sleeping cat on the rug](media/room.png)

Everything is procedural: no image, model or audio files. The geometry, textures and sound are all generated in code. The whole site ships as one 1.1 MB HTML file.

## How it's made

- **Scroll timeline.** The intro is one camera path driven by scroll position, so the "film" plays at your pace and scrubs backwards cleanly.
- **Water.** A custom shader in `src/ocean.js`: Gerstner swell in the vertex shader, filtered wave normals in the fragment shader. Waves smaller than a pixel aren't drawn; their slope widens the moon and lamp highlights instead, so the water doesn't shimmer.
- **Textures from code.** Brick, wood, rug, labels and the night sky are painted onto canvases at load time (`src/textures.js`, `src/room-textures.js`), so there's nothing to download.
- **Sound from code.** Radio static, the bell, the kettle and the fire are synthesized with the Web Audio API (`src/audio.js` and the `*-sfx.js` files), no audio files.
- **Performance.** Static room props are merged into a few draw calls (`src/room-merge.js`).

## Play it

Live: <https://crepzieee.github.io/night-shift/>. Or open `dist/index.html` in a browser; it's one self-contained file.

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
- `media/`: screenshots for this README

## License

MIT
