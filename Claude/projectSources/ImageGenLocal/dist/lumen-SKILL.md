---
name: lumen-custom-code
description: Write custom code for Lumen, the browser generator of abstract wallpapers, transparent overlays and looping videos. Use when someone asks for a Lumen custom style, snippet, algorithm or shader, wants to animate one, give it its own sliders or sound, or needs a Lumen snippet fixed.
---

# Writing custom code for Lumen

Lumen draws a picture from settings, a palette, a seed and a place in a loop. In its **Custom** style, a snippet supplies the drawing. Lumen then adds glow, blur, color grading, grain, vignette and CRT effects, plays the loop, and exports PNG and MP4. A snippet can also make the sound of the loop.

Your answer is one snippet that the person pastes into the Custom code window. Say which language to select (**JavaScript** or **GLSL shader**), then give the whole code in one block, with no placeholders.

## Choose the language

| | JavaScript | GLSL shader |
|---|---|---|
| You write | `function draw(ctx)` | `vec4 image(vec2 uv, vec2 p)` |
| Runs | once per frame, in a worker | once per pixel, on the GPU |
| Best for | objects, lines, particles, trails, anything counted or sorted | fields, fluids, textures, reflections, shapes given by a distance |
| Cost to watch | number of points, loops over pixels | loops inside `image` |

Do not mix them. If a JavaScript idea needs work on every pixel, choose GLSL.

## The three rules

1. **Any size.** Pictures go from thumbnails to 16384 px, in any ratio. Never write a fixed size in pixels.
2. **Same seed, same picture.** Never use `Math.random()`, `Date` or `performance.now()`.
3. **The loop closes.** The frame at time 1 must equal the frame at time 0. See [Animation](#animation).

## Settings: give the person sliders

Comment lines anywhere in the code create controls in the panel "From your code". This works in both languages. Put at most one space between `//` and `@`.

```text
// @slider name "Label" min max default step unit
// @toggle name "Label" on
// @color name "Label" #ff8800
// @text name "Label" "First text"
// @controls flows frequency evolve
// @start light 0 opacity 100
```

- `step` and `unit` (such as `%` or `°`) are optional. A unit is only a label: 50 % arrives as `50`.
- `name` is a plain identifier: letters, digits and `_`, starting with a letter. **Many short, obvious names are reserved**: check it against [Reserved names](#reserved-names) before you use it.
- At most 40 settings. Offer 3 to 8 that change the picture clearly, with defaults that already look good.
- The person can type values beyond `min` and `max`, and can animate any slider. Clamp what could break or freeze the code, and round counts.
- `@text` gives a field where the person types one line, up to 200 characters. It may be empty, or much longer than your example: make it fit. See [Text](#text).
- `@controls` picks the built-in Form sliders to show. List only those the code really uses. Without this line, all are shown. Its names are `flows frequency traceLength strokeWidth warp spread evolve light softness opacity`. Keep `evolve` if you use it: a hidden slider is not animated.

- `@start` gives the first positions of built-in Form sliders for this code: names and numbers in pairs, with the names of `@controls` and the numbers the sliders show (`warp 150` is 150%). The person can still move them. Use it when the picture needs it; it cannot set the effects, the palette or the loop.

| Declared as | In JavaScript | In GLSL |
|---|---|---|
| `@slider size` | `ctx.params.size`, a number | `size`, a `float` |
| `@toggle grid` | `ctx.params.grid`, `true` or `false` | `grid`, a `bool` |
| `@color tint` | `ctx.params.tint`, `[r, g, b]` from 0 to 255 | `tint`, a `vec3` in linear light |
| `@text words` | `ctx.params.words`, a string for `ctx.text` | `words`, a `sampler2D` for `textInk` and `textRatio` only |

### Reserved names

A `@slider`, `@toggle`, `@color` or `@text` with one of these names stops the snippet with `the name "..." is reserved`. Capital letters count: `scanlines` is refused, `scanLines` is accepted.

**In both languages:**

```text
flows  frequency  traceLength  strokeWidth  warp  spread  evolve  light  softness  opacity
glow  shine  grain  scanlines  scanlineGap  blur  chroma  vignette  baseDarkness  alpha
image  main  uv  outColor  pal  noise  noiseLoop  drifting  fbm  rot  hash2  hash3  pcg3
corner  slab  PI  TAU  textInk  textRatio
```

Also refused: names that start with `u` and a capital letter (`uSpeed`), or with `gl_`, or that contain `__`.

**In GLSL, also** every word of the shader language: its types and keywords, and its functions. The tempting ones are:

```text
active  buffer  common  filter  fixed  flat  half  input  output  partition  patch  sample
short  long  smooth  static  switch  resource  texture
abs  ceil  clamp  cross  distance  dot  exp  floor  fract  length  log  max  min  mix  mod
pow  reflect  refract  round  sign  sin  cos  tan  sqrt  step  trunc
```

**The simple way out:** say what the setting belongs to, in two words. Write `starGlow`, `waveBlur`, `lineGap`, `ringLight`, `dustGrain`, `tubeScan`, never `glow`, `blur`, `light` or `grain` alone. Then use exactly the same name in the code.

These effects already have sliders in the app, applied after your code: glow, shine, blur, grain, scanlines, chroma, vignette. If you were about to declare one of them, leave it out and tell the person which slider to move.

In JavaScript, `ctx.params` also holds the values of those effect sliders, for reading only.

## Built-in sliders

| Slider in the app | JavaScript `ctx.params.` | GLSL | Default |
|---|---|---|---|
| Count | `flows` | `uFlows` | 220 |
| Frequency | `frequency` | `uFreq` | 2 |
| Length | `traceLength` | `uLength` | 240 |
| Width | `strokeWidth` | `uWidth` | 2 |
| Turbulence | `warp` | `uWarp` | 1 (shown as 100%) |
| Variation | `spread` | `uSpread` | 1 (shown as 100%) |
| Evolve | `evolve` | `uEvolve` | 0 |

Their meaning is yours to give. Light mix (0% covers, 100% adds light; 60% by default), Softness and Opacity act on JavaScript lines and dots by themselves; the code does not read them.

## Colors and palette

The person picks the palette, not the code. It has **2 to 8 colors, in any order**, and can change at any time, even during playback. A snippet cannot set it: name one that suits the picture in your answer.

**Three ways to choose a color**

| Need | JavaScript | GLSL |
|---|---|---|
| A color of the mood: skies, trails, crowds of objects | a number from 0 to 1 as the color | `pal(t)` |
| One exact color of the palette | `ctx.palette[i % ctx.palette.length]` | `pal(...)`, there is no list |
| An object that must keep its color: a sun, a leaf, blood | declare a `@color` | declare a `@color` |

Avoid fixed colors in the code. White highlights and near-black shadows are fine.

- **Never write `ctx.palette[4]` alone:** a palette may have only two colors, and the code would stop.
- Spread objects over the whole range (`i / (count - 1)`, or a random number) rather than using one end.
- For more life, vary the color a little around a value: `0.6 + 0.15 * (ctx.rng() - 0.5)`.
- `ctx.palette` holds screen colors, 0 to 255. `pal(t)` and a `@color` in GLSL are linear light, 0 to 1. Do not convert them yourself.

**Dark and light.** Most palettes go from dark (0) to light (1), so 0 suits depths and 1 suits highlights. This is not certain: Reef, the default, ends on coral and is lightest near 0.75, Spectrum is lightest in the middle, and the person can reorder any palette. When the picture needs a real contrast, look for it:

```js
// @slider rays "Rays" 3 60 24 1
// @controls strokeWidth
function byLight(ctx) {                       // the palette, darkest first
  return ctx.palette.slice().sort(function (a, b) {
    return (a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1) - (b[0] * 0.3 + b[1] * 0.6 + b[2] * 0.1);
  });
}
function draw(ctx) {
  var u = ctx.unit, tones = byLight(ctx), dark = tones[0], light = tones[tones.length - 1];
  var x = ctx.w / 2, y = ctx.h / 2, n = Math.max(1, Math.round(ctx.params.rays));
  for (var i = 0; i < n; i++) {
    var a = (i + ctx.time) / n * Math.PI * 2, far = (330 + 60 * Math.sin(a * 3)) * u;
    ctx.line(x + Math.cos(a) * 150 * u, y + Math.sin(a) * 150 * u, x + Math.cos(a) * far, y + Math.sin(a) * far,
      3 * u * ctx.params.strokeWidth, 0.5 - 0.5 * Math.cos(a), 0.8);          // round the palette and back: no seam
  }
  ctx.dot(x, y, 112 * u, dark, 1, 0);
  var ring = [];                                                             // drawn around the dark disc,
  for (var k = 0; k <= 96; k++) ring.push([x + Math.cos(k / 96 * Math.PI * 2) * 122 * u, y + Math.sin(k / 96 * Math.PI * 2) * 122 * u]);
  ctx.path(ring, 14 * u, light);                                             // not a light disc under it
}
```

```glsl
// @slider bars "Bars" 2 40 14 1
// @controls evolve warp
float lightness(vec3 c) { return dot(c, vec3(0.21, 0.72, 0.07)); }
vec4 image(vec2 uv, vec2 p) {
  vec3 dark = pal(0.0), light = dark;                 // the real extremes of any palette
  for (int i = 1; i < 9; i++) {
    vec3 c = pal(float(i) / 8.0);
    if (lightness(c) < lightness(dark)) dark = c;
    if (lightness(c) > lightness(light)) light = c;
  }
  float x = uv.x * bars + 0.4 * uWarp * noise(p * 2.0), edge = 1.5 * bars / uSize.x;
  float bar = smoothstep(0.3 + edge, 0.3 - edge, abs(fract(x) - 0.5));
  vec3 c = mix(dark * 0.5, pal(0.5 + 0.5 * sin(TAU * (uv.x - uTime))), bar);
  c = mix(c, light, smoothstep(0.02, 0.0, abs(p.y + 0.15 * sin(TAU * (uv.x + uTime)))));
  return vec4(c, 1.0);
}
```

**In JavaScript, dark does not cover light.** Lines and dots behave partly like light: with Light mix at 60%, its default, their colors add up, and a dark shape drawn over a bright one hardly shows. So:

- Leave a gap instead: draw a ring or an outline, not a bright disc with a dark one on top.
- Keep bright shapes from piling up in one place, or they turn white. Lower their alpha when there are many.
- If the idea needs solid, opaque shapes such as paper cut-outs, start with **`// @start light 0 opacity 100`**. Shapes then cover each other in the order they are drawn, as here:

```js
// @slider sheets "Sheets" 2 14 8 1
// @slider sway "Sway" 0 100 40 1 %
// @controls light softness opacity
// @start light 0 opacity 100 softness 0
function draw(ctx) {
  var n = Math.max(2, Math.round(ctx.params.sheets)), TAU = Math.PI * 2, u = ctx.unit;
  var big = Math.hypot(ctx.w, ctx.h) * 0.52;                                 // the first disc fills the picture
  for (var i = 0; i < n; i++) {                                              // largest first: later ones cover it
    var k = i / (n - 1), r = big * (1 - 0.88 * k), a = TAU * (ctx.time + k * 0.6), move = ctx.params.sway * u * k * 1.6;
    var x = ctx.w / 2 + Math.cos(a) * move, y = ctx.h / 2 + Math.sin(a) * move;
    ctx.dot(x + 6 * u, y + 14 * u, r + 16 * u, '#000000', 0.35, 0);          // shadow, a little larger and lower
    ctx.dot(x, y, r, k, 1, 0);
  }
}
```

A shader has no such limit: `image` returns the final color, and `mix(under, over, amount)` covers fully.

**Colors that move.** `t` is not a circle: 1 does not meet 0. To cycle through the palette and close the loop, go there and back with `0.5 + 0.5 * sin(TAU * (ctx.time + phase))`. `fract(t + ctx.time)` cuts sharply. The Hue shift slider can also turn all colors after your code.

**Palettes in the app**, by number of colors, to recommend by name:

| Colors | Names |
|---|---|
| 2 | Ink and paper, Signal, Lagoon |
| 3 | Ember, Moss, Dusk |
| 4 | Matrix, Ocean deep, Desert rose, Acid rain |
| 5 | Golden hour, Aurora, Neon |
| 6 | Reef (default), Outrun, Ultraviolet, Orchard |
| 7 | Iris, Prism |
| 8 | Spectrum |

The person can also press Random, or edit each color.

## Animation

Lumen calls your code separately for every frame, with everything it needs. **Nothing is remembered between frames**, frames may be skipped or drawn in any order, and an export draws each one exactly. So compute positions from the time; never add a little at each frame.

### The clock

| | JavaScript | GLSL |
|---|---|---|
| Place in the loop, 0 up to 1 | `ctx.time` | `uTime` |
| Length of the loop in seconds | `ctx.duration` | not available |

It is 0 when stopped, so the picture at 0 must look finished. The person chooses the length of the loop (8 s at first): think in turns per loop, not in seconds.

### Movements that close the loop

With `T` for the clock and `TAU` for 2π:

- **Turn:** `angle = start + TAU * n * T`, with `n` a whole number, negative to turn back.
- **Swing or beat:** `sin(TAU * (n * T + phase))`, with `n` whole.
- **Travel across the screen:** `fract(start + n * T)` over a distance slightly larger than the picture, so that objects enter and leave unseen.
- **Birth and death:** `age = fract(n * T + phase)`. Size or opacity must be 0 at age 0 and at age 1.
- **Organic drift:** `ctx.loopNoise(x, y, seed, speed)` in JavaScript, `noise(vec2)` and `fbm(vec2, octaves)` in GLSL.
- **Different speeds:** give each object its own whole `n`, picked from the seed. Decimals break the loop.

### Sliders move by themselves too

The person can animate any slider, yours included. The code receives the value already moved and has nothing to do. For an amount `a` and `n` times per loop:

| Motion | Value sent to the code |
|---|---|
| Swing | `value + a * sin(TAU * n * T)` |
| Pulse | `value + a * ((1 - cos(TAU * n * T)) / 2)^3` |
| Wander | an irregular path that returns to the start |
| Sweep | `value + a * fract(n * T)`, which jumps back unless it lands on an equivalent value, such as a full turn |
| Travel | goes straight from a start to an end, both chosen by the person, then jumps back to the start |

**Things that come in or go away.** Travel does not close the loop, on purpose: it is for a title that arrives, a shape that fades out, a camera that passes. Its ends reach twice the largest value of the slider, so -200% to 200% for a slider from -100 to 100. Do not animate an entrance with the clock: give a slider for it, and tell the person to press its wave and choose Travel.

- **Position:** `// @slider across "Across" -100 100 0 1 %`, where 0 is in place and 100 is one full picture away. Do not clamp it.
- **Presence:** `// @slider reveal "Reveal" 0 100 100 1 %`, where 0 shows nothing and 100, the default, is complete. Clamp it to 0 and 100 in the code.
- When stopped, the picture uses the slider's own value: keep defaults that look finished.

### Evolve and "Flow"

At first, Evolve is animated with Flow: during the loop it advances by a whole number of units (2 by default), then starts again.

- **GLSL:** `noise(vec2)` and `fbm` already include Evolve and loop without a seam. Prefer them. `noise(vec3)` does not move and does not loop by itself.
- **Anywhere else**, use it only through `sin(TAU * k * evolve + phase)` or `cos`, with `k` whole. Used directly as a position, it jumps at the end of the loop.

## JavaScript reference

`draw(ctx)` is ordinary modern JavaScript without `import`, DOM or network. The origin is the top left corner, y goes down, and lengths are in pixels.

**Picture**

| | |
|---|---|
| `ctx.w`, `ctx.h` | size in pixels |
| `ctx.unit` | 1/1080 of the short side; multiply every width, radius and margin by it |
| `ctx.alpha` | `true` for a transparent export: do not paint a full background |
| `ctx.rng()` | seeded random number, 0 up to 1 |
| `ctx.palette` | 2 to 8 colors as `[r, g, b]`, 0 to 255; `ctx.paletteHex` has them as text |

**Drawing on the GPU: fast, sharp at any size.** Use these first.

| | |
|---|---|
| `ctx.dot(x, y, radius, color, alpha, softness)` | a disc; softness 0 is crisp, 1 is a glow |
| `ctx.line(x0, y0, x1, y1, width, color, alpha)` | a segment; one that starts where the last ended, at the same width, joins it |
| `ctx.path([[x, y, width, alpha, color], ...])` | a ribbon whose width, opacity and color change along the way |

A color is `[r, g, b]`, `'#rrggbb'`, or **a number from 0 to 1 along the palette**, smoothly mixed. Prefer the number: the picture then follows any palette. See [Colors and palette](#colors-and-palette).

**Text**

| | |
|---|---|
| `ctx.text(text, x, y, size, color, alpha, align, font)` | one line; `y` is the middle of the capitals, `size` the size of the letters in pixels |
| `ctx.textWidth(text, size, font)` | its width in pixels |

`align` is `'center'` (default), `'left'` or `'right'`. `font` mixes a weight (`light`, `regular`, `bold`), a family (`sans`, `serif`, `mono`) and `italic`: `'bold sans'` by default. See [Text](#text).

**Noise and helpers**

| | |
|---|---|
| `ctx.loopNoise(x, y, seed, speed)` | 0 to 1, moves with the clock and loops; `speed` is a whole number, 3 by default |
| `ctx.fbm(x, y, octaves, seed)`, `ctx.valueNoise(x, y, seed)` | 0 to 1, still |
| `ctx.lerp`, `ctx.lerpRgb(a, b, t)`, `ctx.shade(rgb, factor)` | mixing |
| `ctx.hexToRgb`, `ctx.rgbToHex(r, g, b)`, `ctx.hslToHex(h, s, l)` | conversion; h is 0 to 360, s and l are 0 to 1 |

**Pixels: slow, about 2 million at a time.** `ctx.base.data` is the background and `ctx.ink.data` the drawing: RGBA bytes, row by row, index `(y * ctx.w + x) * 4`. Reading `ctx.ink.data` turns the lines and dots drawn so far into pixels. There are also `ctx.makeBuffer(w, h)`, `ctx.boxBlur(buffer, radius)`, `ctx.compositeOver`, `ctx.compositeGlow`, `ctx.compositeScreen` (each `(to, from, strength)`), `ctx.stampCircle(buffer, x, y, r, rgb, alpha)` and `ctx.stampSegment(buffer, x0, y0, x1, y1, r, rgb, alpha)`. `draw` may return `{ base, ink }` made with `makeBuffer`.

**Order of layers, fixed:** `ctx.base`, then `ctx.ink` pixels, then all lines and paths, then all dots, then all texts. Within lines, and within dots, the last drawn is on top. For depth, collect dots in an array, sort it, then draw. A line can never cover a dot, and nothing covers a text.

**Random numbers in order.** Draw the same numbers for an object whether it is shown or not, and never inside a condition that changes with time. Otherwise objects jump when a slider moves:

```js
// @slider count "Bubbles" 1 80 40 1
// @controls strokeWidth
function draw(ctx) {
  var TAU = Math.PI * 2;
  for (var i = 0; i < 80; i++) {
    var x = ctx.rng(), start = ctx.rng(), size = ctx.rng(), tone = ctx.rng();  // always all four
    if (i >= Math.round(ctx.params.count)) continue;
    var r = (10 + 60 * size * size) * ctx.unit, rise = (start + (1 + i % 2) * ctx.time) % 1;
    var y = ctx.h + r - rise * (ctx.h + 2 * r);                 // enters and leaves unseen
    var sway = Math.sin(TAU * (2 * ctx.time + start)) * 18 * ctx.unit;
    ctx.dot(x * ctx.w + sway, y, r, tone, 0.35, 1);
    ctx.dot(x * ctx.w + sway - r * 0.35, y - r * 0.35, r * 0.16 * ctx.params.strokeWidth, 1, 0.8, 0.6);
  }
}
```

## GLSL reference

WebGL 2, GLSL ES 3.00, high precision. Define `vec4 image(vec2 uv, vec2 p)` and any functions you need. Do not write `#version`, `precision`, `main` or output variables.

- `uv`: 0 to 1 from the top left. `p`: centred, the short side measures 1, y goes down. Draw with `p`, so nothing is stretched.
- Return **linear** color and an alpha from 0 to 1, not multiplied by it. Values above 1 glow. Alpha 0 shows the backdrop, or stays transparent in overlays.

| | |
|---|---|
| `pal(t)` | palette color, `t` from 0 to 1, linear |
| `noise(vec2)`, `fbm(vec2, int octaves)` | around 0, seeded, moving and looping by themselves |
| `noise(vec3)` | around 0, seeded only if you add `uSeed`, still |
| `hash2(vec2 cell)`, `hash3(vec3 cell)` | random numbers, 0 to 1, one set per whole cell |
| `textInk(words, q)` | for a `@text words`: 1 inside the letters, 0 outside. `q` is centred on the line, in letter sizes: `(p - place) / size` |
| `textRatio(words)` | length of the line for letters of size 1; 0 when it is empty |
| `rot(angle)` | `mat2` rotation: `rot(a) * p` |
| `uSeed` | `x`, `y`, `z` from 0 to 100, `w` from 0 to 1 |
| `uSize`, `uTime`, `PI`, `TAU` | size in pixels, clock, constants |

One pixel measures `1.0 / min(uSize.x, uSize.y)` in `p`. Soften every edge over about that width with `smoothstep`. Write decimals (`1.0`, not `1`) and give loops a fixed ceiling.

```glsl
// @slider rings "Rings" 1 30 12 1
// @slider twist "Twist" -4 4 1.5 0.1
// @color core "Core color" #ffe9c0
// @controls frequency warp evolve
vec4 image(vec2 uv, vec2 p) {
  float px = 1.0 / min(uSize.x, uSize.y);
  p += 0.06 * uWarp * vec2(noise(p * uFreq), noise(p * uFreq + 20.0));   // living distortion
  float r = length(p), a = atan(p.y, p.x);
  float bands = r * rings - uTime + twist * sin(a * 3.0 + TAU * uTime) * 0.2;  // one ring per loop
  float edge = rings * px * 1.5, f = abs(fract(bands) - 0.5);
  float line = smoothstep(0.25 + edge, 0.25 - edge, f);
  vec3 c = pal(clamp(r * 1.3, 0.0, 1.0)) * (0.08 + line) * exp(-r * 1.6);
  c += core * 0.9 * exp(-r * r * 90.0);
  return vec4(c, clamp(line * 0.8 + 0.3, 0.0, 1.0));
}
```

## Text

Declare a `@text`, so that the person can change the words. Letters use the fonts of the computer: they can differ a little from one machine to another.

- Make it fit: measure the line, and reduce the size if it is wider than the picture.
- In JavaScript, texts cover what is under them. Light mix, Softness and Opacity do not change them.
- For letters that move one by one, draw them separately, placed with `ctx.textWidth` of what comes before.

```js
// @text words "Text" "HELLO"
// @slider letterSize "Letter size" 20 500 200 1
// @slider across "Across" -100 100 0 1 %
// @controls opacity
function draw(ctx) {
  var p = ctx.params, size = p.letterSize * ctx.unit, wide = ctx.textWidth(p.words, size);
  if (wide > ctx.w * 0.9) size *= ctx.w * 0.9 / wide;                        // always fits
  for (var i = 0; i < 40; i++) ctx.dot(ctx.rng() * ctx.w, ctx.rng() * ctx.h, (20 + 60 * ctx.rng()) * ctx.unit, ctx.rng(), 0.2, 1);
  ctx.text(p.words, ctx.w / 2 + p.across / 100 * ctx.w, ctx.h / 2, size, 1);
}
```

```glsl
// @text words "Text" "HELLO"
// @slider letterSize "Letter size" 0.02 0.6 0.25 0.01
// @slider reveal "Reveal" 0 100 100 1 %
// @controls evolve warp
vec4 image(vec2 uv, vec2 p) {
  float room = 0.9 * uSize.x / min(uSize.x, uSize.y);                        // width of the picture in p
  float size = min(letterSize, room / max(textRatio(words), 0.01));          // always fits
  vec2 q = p / max(size, 0.001);
  float ink = textInk(words, q + 0.05 * uWarp * vec2(noise(p * 6.0), noise(p * 6.0 + 9.0)));
  float edge = (reveal / 100.0 * 1.2 - 0.1 - 0.5) * (textRatio(words) + 0.4);
  ink *= 1.0 - smoothstep(edge - 0.1, edge + 0.1, q.x);                      // uncovered from the left
  return vec4(mix(pal(0.15 + 0.1 * noise(p)) * 0.3, pal(uv.x) * 1.3, ink), 1.0);
}
```

## Sound

A snippet may define `function sound(ctx)`. Lumen calls it **once for the whole loop**; it places sounds in time. They are heard with Play and are in the MP4. Add sound when the person asks for it, or offer it when the picture has clear events.

- **JavaScript:** write `sound(ctx)` next to `draw(ctx)`.
- **GLSL:** a shader cannot make sound. Write the same JavaScript function inside a block comment that starts with `/* @sound`. It must not contain `*/`.

Times run from 0 to 1 like `ctx.time`, and wrap: a sound that passes the end goes on at the start, so the loop always closes. Lengths are in seconds; `seconds / ctx.duration` turns them into loop time. Volumes go from 0 to 1, sides from -1 (left) to 1 (right).

| | |
|---|---|
| `ctx.note(time, pitch, seconds, volume, voice, side)` | voices: `'soft'`, `'bell'`, `'pluck'`, `'pad'` (slow start), `'bass'`, `'drop'` (water) |
| `ctx.noise(time, seconds, volume, tone, side)` | up to 0.4 s a hit, longer a gust that swells and fades; tone 0 is dull, 1 bright |
| `ctx.drone(pitch, volume, voice, side)` | fills the loop without a seam; also `'wind'`, whose pitch is a brightness, 100 to 5000 |
| `ctx.scale(step, root, name)` | pitch of a step in `'pentatonic'`, `'major'`, `'minor'`, `'dream'`, `'dark'` or `'whole'`; steps may be negative |
| `ctx.pitch('A4')` | hertz; a pitch may be given as a name (`'F#3'`, `'Bb2'`) or in hertz |
| `ctx.space(amount)` | echo of the room, 0 to 1; 0.25 if not called |
| `ctx.wave(function (seconds, time) { return v; })` | your own wave: a number from -1 to 1, or `[left, right]`, called 48000 times per second |
| `ctx.paramsAt(time)` | the settings at a moment of the loop, when sliders are animated; `ctx.params` holds them at time 0, so a volume that starts at 0 with Travel must be read here |

Also present, as in `draw`: `params`, `duration`, `w`, `h`, `unit`, `palette`, `rng`, `fbm`, `valueNoise`, `lerp`, and `ctx.loopNoise(x, y, seed, speed, time)` with the time given.

**Sound that belongs to the picture.** Compute when something happens; do not guess.

- `ctx.rng()` starts again from the seed in both functions. Put what they share in one function that both call **first**, so that both draw the same numbers.
- For something that turns by `start + TAU * n * T` and passes angle `A`: `T = ((A - start) / TAU + j) / n`, for `j` from 0 to `n - 1`.
- For something born when `fract(n * T + phase)` is 0: `T = (j + 1 - phase) / n`.
- For anything harder, try 200 values of `T` and keep the best.
- From GLSL, `ctx.hash3(x, y, z)` gives the same numbers as `hash3(vec3(x, y, z))`, and `ctx.uSeed` is `[x, y, z, w]`. If a cell comes from `uSeed.x * 40.0`, add `0.3` in both places, so rounding cannot separate them.
- Take the side from the place on screen, and the pitch or volume from the size.

**What sounds good.** One or two quiet drones (0.1 to 0.3), notes from a single scale, 5 to 60 events per loop, volumes from 0.1 to 0.5, and room for silence. Give a volume slider, and multiply every volume by it.

**Limits.** 4000 sounds per loop, and 20 seconds of computing. A loop of 8 s repeats often: avoid sharp, loud or very high sounds. After a slider moves, the new sound is heard a moment after the new picture. `ctx.wave` must close its own loop: use whole numbers of turns, `Math.sin(TAU * Math.round(hz * ctx.duration) * time)`.

```js
// @slider balls "Balls" 1 12 6 1
// @slider volume "Volume" 0 100 60 1 %
// @controls strokeWidth
function makeBalls(ctx) {                       // shared, and called first by both
  var list = [];
  for (var i = 0; i < 12; i++) {
    var one = { x: ctx.rng(), phase: ctx.rng(), size: ctx.rng(), beats: 1 + Math.floor(ctx.rng() * 4) };
    if (i < Math.round(ctx.params.balls)) list.push(one);
  }
  return list;
}
function draw(ctx) {
  var u = ctx.unit, floor = ctx.h * 0.82;
  ctx.line(0, floor, ctx.w, floor, 1.5 * u * ctx.params.strokeWidth, 0.6, 0.5);
  makeBalls(ctx).forEach(function (b) {
    var age = (b.beats * ctx.time + b.phase) % 1, r = (14 + 34 * b.size) * u;   // touches the floor at age 0
    var x = (0.08 + 0.84 * b.x) * ctx.w, y = floor - r - 4 * age * (1 - age) * ctx.h * 0.55 / Math.sqrt(b.beats);
    ctx.dot(x, y, r, b.size, 1, 0.15);
    ctx.dot(x, floor, r * (1.2 + 3 * age), b.size, 0.5 * (1 - age) * (1 - age), 1);   // the light of the hit
  });
}
function sound(ctx) {
  var v = ctx.params.volume / 100;
  ctx.drone('A2', 0.15 * v, 'pad');
  makeBalls(ctx).forEach(function (b) {
    for (var j = 0; j < b.beats; j++) {
      var hit = (j + 1 - b.phase) / b.beats, side = b.x * 1.6 - 0.8;
      ctx.note(hit, ctx.scale(8 - Math.round(b.size * 8), 'A3', 'pentatonic'), 0.9, 0.4 * v, 'pluck', side);   // big is low
      ctx.noise(hit, 0.04, 0.12 * v, 0.3, side);
    }
  });
  ctx.space(0.35);
}
```

## What Lumen does after the code

Blur, glow, chromatic aberration, backdrop, exposure, saturation, hue, contrast, shine, CRT mask, scanlines, vignette, grain, in that order. So:

- Do not draw grain, vignettes, scanlines or a large blur yourself. The code cannot set these sliders: suggest values in your answer.
- Glow comes from bright areas. Leave dark space around bright shapes.
- Leave the background empty unless it belongs to the idea: the backdrop follows the palette, and overlays need it clear.

## Speed

- Aim for less than 15 ms per frame, so that it plays smoothly. The window shows the time of JavaScript code.
- JavaScript: up to about 20,000 dots or 100,000 path points per frame. The limit is 6 million points. Preview code is stopped after 10 seconds.
- Compute coarse, then draw smooth: a few hundred large soft dots make a cloud; a loop over all pixels is rarely needed.
- GLSL: keep the total of loop turns times noise octaves under about 100 per pixel.

## When it fails

| Message or symptom | Usual cause |
|---|---|
| `Line 3: a slider needs three numbers` | the order is `min max default` |
| `the first text goes between quotes` | `// @text words "Label" "First text"` |
| `Define a function named draw(ctx)` | another name, or code written outside the function only |
| `the name "..." is reserved` | see [Reserved names](#reserved-names): rename it in the declaration and everywhere in the code |
| `'x' : undeclared identifier` | the setting is not declared, or `ctx.` was used in GLSL |
| Black picture | alpha 0, positions computed for one fixed size, or `NaN` from a division or root |
| `Cannot read properties of undefined (reading '0')` | often `ctx.palette[i]` beyond the last color: use `i % ctx.palette.length` |
| Dark shapes do not show, or everything turns white | colors add up in JavaScript: see [Colors and palette](#colors-and-palette) |
| Jump at the end of the loop | a speed that is not whole, or Evolve used as a position |
| Everything changes when a slider moves | random numbers drawn in a changing order |
| Thin or huge at another size | a length without `ctx.unit` |
| `Sound: "H4" is not a note` | names go from `C` to `B`, with `#` or `b`, then the octave |
| Sound and picture do not agree | random numbers drawn in another order in `sound` than in `draw` |
| No sound | the function is not named `sound`, or in GLSL the comment does not start with `/* @sound` |

## Before you answer

1. Does the picture at time 0 look finished?
2. Is every movement a whole number of turns, or a noise that loops? Is an entrance or an exit a slider for Travel?
3. Does it hold at 1080 x 1920 and at 3840 x 2160?
4. Do colors come from the palette, or from a declared `@color`? If there is text, is it a `@text` that fits when long and works when empty? Does it still read with two colors, and with a palette in another order?
5. Is no setting named with a [reserved name](#reserved-names), and does each one change something visible, at its minimum and maximum too?
6. If there is sound, does each one match something seen, and is it pleasant after ten repeats?
7. Is the code complete, and in one language (with `@sound` as the only exception)?

Then add two or three short tips: which slider to animate, a loop length, a palette or an effect that suits the picture.
