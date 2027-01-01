# Lumen

Procedural wallpaper and overlay generator, in one HTML file: open `dist/index.html`. Only the Faces style is apart, in `dist/lumen-faces.js`, loaded when it is chosen.

- `src/*.blood`: the engine, in Blood, compiled to WebAssembly. Seeds, noise, strokes, palettes, PNG rows. `bundle.blood` builds the page.
- `web/shaders.js`, `web/engine.js`: the WebGL 2 pipeline (ink, blur, bloom, final).
- `web/tape.js`: the Camcorder style (viewfinder text, tape glitches).
- `web/outrun.js`: the Outrun style (road, rocks, chrome title).
- `web/lens.js`: the Lens style (focus, bokeh, anamorphic streaks, lens faults, ready-made lenses) and its Night lights scene.
- `web/faces/`: the Faces style, which turns the people of a photo into characters. the build puts them, their own WebAssembly module (`src/faces_engine.blood`, `src/faces_net.blood`, `src/faces_look.blood`) and the models into `dist/lumen-faces.js`. It is a script rather than a `.wasm` download, so it also loads when the page is opened from a folder. `eyes.js` runs the networks; `sheet.js`, `hair.js`, `cuts.js`, `clothes.js`, `makeup.js`, `ears.js`, `extras.js` read a person and dress them; `acts.js` holds the movements; `draw.js`, `paper.js`, `big.js`, `cube.js`, `solid.js`, `pixel.js`, `pop.js` the drawing styles; `stage.js` is all the rest of Lumen sees (reading a photo, drawing a moment of the loop).
- `models/`: Google MediaPipe's face and hair models (Apache License 2.0), converted by `poc/faces/tools/pack.js`, and the average face.
- `web/media.js`: the visitor's photo or video as Camcorder, Lens or Faces footage, read in the page only.
- `web/sound.js`: the imported video's sound and tape faults in time with the glitches (`src/sound.blood` does the processing).
- `web/motion.js`: animation and video export (WebCodecs to MP4, or real-time recording where WebCodecs is missing; serve over https). `src/mp4.blood` writes the MP4 index.
- `web/tutorials.js`: the two commented lessons in the Examples list. `skills/lumen-custom-code/SKILL.md`: teaches an AI to write custom code.
- `web/custom.js`: custom code (JavaScript in a worker, or GLSL) and its optional `sound(ctx)`, played by the synthesiser in `src/synth.blood`. `web/app.js`: the interface.

```sh
blood test    # engine tests
./build.sh    # needs brew install llvm lld
```

## Put it online

Upload the contents of `dist/` to any static host, over https (video export needs it). `index.html` is the whole app, WebAssembly included, except the Faces style: `lumen-faces.js` must sit next to it; `share.jpg` is only the link preview, and `lumen-SKILL.md` the AI guide linked from the code editor (a copy of `skills/lumen-custom-code/SKILL.md`, made by the build). For the preview to work, build with the address of the site:

```sh
SITE_URL=https://example.com ./build.sh
```

A picture depends only on its settings, its seed and its place in the loop, so every export is repeatable and loops without a seam (except where Sweep or Travel is asked to jump).
