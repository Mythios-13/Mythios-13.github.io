# Lumen

Procedural wallpaper and overlay generator, in one HTML file: open `dist/index.html`.

- `src/*.blood`: the engine, in Blood, compiled to WebAssembly. Seeds, noise, strokes, palettes, PNG rows. `bundle.blood` builds the page.
- `web/shaders.js`, `web/engine.js`: the WebGL 2 pipeline (ink, blur, bloom, final).
- `web/tape.js`: the Camcorder style (viewfinder text, tape glitches).
- `web/outrun.js`: the Outrun style (road, rocks, chrome title).
- `web/media.js`: the visitor's photo or video as Camcorder footage, read in the page only.
- `web/sound.js`: the imported video's sound and tape faults in time with the glitches (`src/sound.blood` does the processing).
- `web/motion.js`: animation and video export (WebCodecs to MP4, or real-time recording where WebCodecs is missing; serve over https). `src/mp4.blood` writes the MP4 index.
- `web/custom.js`: custom code (JavaScript in a worker, or GLSL). `web/app.js`: the interface.

```sh
blood test    # engine tests
./build.sh    # needs brew install llvm lld
```

## Put it online

Upload the contents of `dist/` to any static host, over https (video export needs it). `index.html` is the whole app, WebAssembly included; `share.jpg` is only the link preview. For the preview to work, build with the address of the site:

```sh
SITE_URL=https://example.com ./build.sh
```

A picture depends only on its settings, its seed and its place in the loop, so every export is repeatable and loops without a seam.
