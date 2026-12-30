/* The two lessons at the top of the Examples list. */
const TUTORIALS = [
{ name: 'Tutorial: planets', lang: 'js', code: `// TUTORIAL 1: a small solar system, in JavaScript.
// Change something, press Apply (Cmd/Ctrl Enter), look. Press Play to see it move.
//
// ---- 1. YOUR OWN SETTINGS ----
// These comment lines create controls in the "From your code" panel.
//   @slider name "Label" min max default step unit     (step and unit are optional)
//   @toggle name "Label" on|off
//   @color  name "Label" #rrggbb
//   @text   name "Label" "First text"            (draw it with ctx.text)
//   @start light 40 softness 10            (first positions of the built-in sliders)
// Read them as ctx.params.name. Sliders can be animated with their wave button.
//
// @slider planets "Planets" 1 9 6 1
// @slider moons "Moons" 0 5 2 1
// @slider tilt "Camera tilt" 0 90 66 1 °
// @slider sunSize "Sun size" 10 200 62 1
// @slider belt "Asteroids" 0 1500 520 10
// @slider music "Music" 0 100 70 1 %
// @toggle orbits "Orbit lines" on
// @toggle sky "Painted sky" off
// @color sunColor "Sun color" #ffd27a
//
// This line chooses which built-in Form sliders are shown. Without it, all are.
// @controls flows frequency traceLength strokeWidth warp spread evolve light softness opacity

// What draw() and sound() must agree on goes in a shared function. Both begin with the same
// random numbers, so both see the same planets. (Section 12 makes the sound.)
function makePlanets(ctx) {
  var list = [], count = Math.round(ctx.params.planets);   // an animated slider gives decimals
  for (var k = 0; k < 9; k++) {
    // Take all random numbers BEFORE skipping, so one more planet never changes the others.
    var one = { k: k, start: ctx.rng() * Math.PI * 2, bulk: ctx.rng(), tint: ctx.rng(), ring: ctx.rng() };
    one.turns = Math.max(1, Math.round(5 / (k + 1)));      // whole turns per loop; inner ones are faster
    one.radius = 0.24 + 0.76 * (k + 0.6) / count;
    if (k < count) list.push(one);
  }
  return list;
}

function draw(ctx) {
  // ---- 2. WHAT YOU RECEIVE ----
  var w = ctx.w, h = ctx.h;        // picture size in pixels: never assume 1920 x 1080
  var u = ctx.unit;                // 1/1080 of the short side: multiply every length by it
  var p = ctx.params;              // built-in and personal settings, already animated
  var rng = ctx.rng;               // random 0..1 that depends on the seed; never Math.random()
  var TAU = Math.PI * 2;
  var T = ctx.time;                // place in the loop, 0 to 1 (0 when stopped)
  // ctx.duration is the loop length in seconds, ctx.alpha is true for transparent pictures.

  // THE LOOP RULE: at T = 1 everything must be back where it was at T = 0.
  // So objects make a whole number of turns: angle = start + TAU * turns * T.
  // And draw() starts afresh for each frame: keep no memory, compute from T.

  var cx = w / 2, cy = h / 2;
  var flat = Math.cos(p.tilt * Math.PI / 180);   // how squashed the orbits look
  var reach = Math.min(w, h) * 0.46;
  var bodies = [];                 // dots to draw from back to front
  var planets = makePlanets(ctx);

  // A point of an orbit. Returns [x, y, depth]; depth > 0 is nearer to us.
  function orbit(radius, angle, wobble) {
    var r = radius * (1 + wobble * Math.sin(angle * 3 + p.evolve * TAU));
    return [cx + Math.cos(angle) * r * 1.6, cy + Math.sin(angle) * r * flat, Math.sin(angle) * r];
  }
  function body(depth, x, y, r, color, alpha, soft) {
    bodies.push({ z: depth, x: x, y: y, r: r, c: color, a: alpha, s: soft });
  }

  // ---- 3. BACKGROUND PIXELS: ctx.base ----
  // RGBA bytes, row by row. Slow at large sizes, so it is off here by default.
  if (p.sky && !ctx.alpha) {
    var px = ctx.base.data, top = ctx.shade(ctx.palette[0], 0.5), low = ctx.shade(ctx.palette[1], 0.35);
    for (var y = 0, i = 0; y < h; y++) {
      var c = ctx.lerpRgb(top, low, y / h);
      for (var x = 0; x < w; x++) { px[i++] = c[0]; px[i++] = c[1]; px[i++] = c[2]; px[i++] = 255; }
    }
  }

  // ---- 4. STARS: ctx.dot(x, y, radius, color, alpha, softness) ----
  // Count (p.flows) sets how many, Frequency (p.frequency) how closely they gather.
  for (var s = 0; s < p.flows * 2; s++) {
    var sx = rng() * w, sy = rng() * h, size = rng(), phase = rng(), beat = 1 + Math.floor(rng() * 4);
    // ctx.fbm(x, y, octaves, seed) is smooth noise, 0..1. Here it carves a milky way.
    var dust = ctx.fbm(sx / w * p.frequency * 2, sy / h * p.frequency * 2, 3, 11);
    var twinkle = 0.65 + 0.35 * Math.sin(TAU * (beat * T + phase));      // whole beats: it loops
    ctx.dot(sx, sy, (0.5 + 1.6 * size * size) * u, 0.6 + 0.4 * size, dust * dust * 2.2 * twinkle, 0.3);
  }

  // ---- 5. A CLOUD THAT BREATHES: ctx.loopNoise(x, y, seed, speed) ----
  // Noise 0..1 that drifts with T and loops by itself. Big soft dots make a cheap nebula.
  for (var n = 0; n < 26; n++) {
    var nx = rng() * w, ny = rng() * h, tone = rng();
    ctx.dot(nx, ny, (120 + 200 * tone) * u, tone, 0.07 * ctx.loopNoise(nx / w * 3, ny / h * 3, 5), 1);
  }

  // ---- 6. PLANETS ----
  for (var o1 = 0; o1 < planets.length; o1++) {
    var one = planets[o1], k = one.k, start = one.start, bulk = one.bulk, tint = one.tint, ring = one.ring;
    var radius = reach * one.radius, turns = one.turns;
    var angle = start + TAU * turns * T;
    var wobble = 0.05 * p.warp * bulk;                                   // Turbulence, 1 = 100%

    // Orbit line: ctx.path([[x, y, width, alpha, color], ...]). Colors can be
    // [r, g, b], '#rrggbb', or a number 0..1 along the palette.
    if (p.orbits) {
      var line = [];
      for (var a = 0; a <= 128; a++) {
        var q = orbit(radius, a / 128 * TAU, wobble);
        line.push([q[0], q[1], p.strokeWidth * 0.5 * u, 0.12 + 0.12 * (q[2] / reach + 1), tint]);
      }
      ctx.path(line);
    }

    // Trail: earlier places on the same orbit, thinner and fainter. Length (p.traceLength).
    var trail = [], back = p.traceLength / 240 * 1.1;
    for (var b = 0; b <= 40; b++) {
      var f = b / 40, o = orbit(radius, angle - back * (1 - f), wobble);
      trail.push([o[0], o[1], p.strokeWidth * 2.2 * f * u, 0.8 * f * f, tint]);
    }
    ctx.path(trail);

    // The globe is three dots: color, shadow away from the sun, highlight towards it.
    var at = orbit(radius, angle, wobble), R = (11 + 21 * bulk * p.spread + k * 1.8) * u;
    var dx = cx - at[0], dy = cy - at[1], far = Math.hypot(dx, dy) || 1; dx /= far; dy /= far;
    var skin = ctx.lerpRgb(ctx.palette[k % ctx.palette.length], [255, 255, 255], 0.15);
    body(at[2], at[0], at[1], R, skin, 1, 0);
    body(at[2] + 0.1, at[0] - dx * R * 0.35, at[1] - dy * R * 0.35, R * 0.85, [4, 5, 12], 0.75, 0.8);
    body(at[2] + 0.2, at[0] + dx * R * 0.4, at[1] + dy * R * 0.4, R * 0.5, [255, 250, 235], 0.7, 1);

    // Some planets wear a ring of dust: half behind the globe, half in front.
    if (ring > 0.68) for (var g = 0; g < 110; g++) {
      var ga = g / 110 * TAU, gr = R * (1.7 + 0.35 * (g % 3) / 2);
      body(at[2] + (Math.sin(ga) > 0 ? 0.5 : -0.5), at[0] + Math.cos(ga) * gr, at[1] + Math.sin(ga) * gr * (0.15 + 0.5 * flat), 0.9 * u, 0.85, 0.7, 0);
    }
    for (var m = 0; m < Math.round(p.moons); m++) {
      var ma = m * 2.4 + start + TAU * (turns + 2 + m) * T, mr = R * (1.9 + 0.7 * m);
      body(at[2] + Math.sin(ma), at[0] + Math.cos(ma) * mr, at[1] + Math.sin(ma) * mr * (0.3 + 0.5 * flat), (1.8 + bulk) * u, 1, 0.95, 0);
    }
  }

  // ---- 7. ASTEROID BELT: many small things, one cheap dot each ----
  for (var j = 0; j < p.belt; j++) {
    var ba = rng() * TAU, br = rng() + rng() - 1, bs = rng();
    var e = orbit(reach * (0.63 + 0.05 * br), ba + TAU * T, 0);
    body(e[2], e[0], e[1], (0.5 + 1.3 * bs) * u, 0.55 + 0.4 * bs, 0.25 + 0.5 * bs, 0);
  }

  // ---- 8. THE SUN: soft dots, plus rays with ctx.line(x0, y0, x1, y1, width, color, alpha) ----
  var sun = p.sunColor, S = p.sunSize * u, pulse = 1 + 0.04 * Math.sin(TAU * 2 * T);
  for (var r = 0; r < 24; r++) {
    var ra = (r + T) / 24 * TAU, len = S * (1.35 + 0.5 * ctx.loopNoise(r * 0.7, 0, 9));   // one step per loop
    ctx.line(cx + Math.cos(ra) * S * 1.1, cy + Math.sin(ra) * S * 1.1, cx + Math.cos(ra) * len, cy + Math.sin(ra) * len, 1.6 * u, sun, 0.5);
  }
  body(-0.02, cx, cy, S * 2.6 * pulse, sun, 0.28, 1);
  body(-0.01, cx, cy, S * pulse, sun, 1, 0);
  body(0, cx, cy, S * 0.8, [255, 255, 255], 0.8, 1);

  // ---- 9. A COMET: one turn per loop on a long ellipse, tail blown away from the sun ----
  var ca = TAU * T + 2.2, ex = cx + Math.cos(ca) * w * 0.46 - w * 0.12, ey = cy + Math.sin(ca) * h * 0.30 - h * 0.08;
  var tx = ex - cx, ty = ey - cy, tl = Math.hypot(tx, ty) || 1, tail = [];
  for (var v = 0; v <= 30; v++) {
    var t = v / 30, bend = Math.sin(t * 5 - TAU * 3 * T) * 7 * t * u;
    tail.push([ex + tx / tl * t * 190 * u - ty / tl * bend, ey + ty / tl * t * 190 * u + tx / tl * bend, (9 - 8 * t) * u, 0.75 * (1 - t) * (1 - t), 1]);
  }
  ctx.path(tail);
  body(9999, ex, ey, 5 * u, [255, 255, 255], 1, 0.4);

  // ---- 10. LAYERS ----
  // Final order is fixed: ctx.base, then ctx.ink pixels, then lines and paths, then dots.
  // Within the dots, the last one drawn is on top, hence this sort by depth.
  bodies.sort(function (a, b) { return a.z - b.z; });
  bodies.forEach(function (b) { ctx.dot(b.x, b.y, b.r, b.c, b.a, b.s); });

  // ---- 11. LEAVE THESE TO THE ENGINE ----
  // Glow, blur, grain, colors, vignette, CRT... are applied after your code, by the sliders.
  // Light mix (add or cover), Softness and Opacity act on every line and dot you draw.
}

// ---- 12. SOUND (optional) ----
// sound(ctx) runs ONCE for the whole loop and places sounds in it. Times go from 0 to 1, like
// ctx.time. A sound that passes the end goes on at the start, so the loop closes by itself.
// Press Play to hear it. The MP4 has it too.
function sound(ctx) {
  var TAU = Math.PI * 2, volume = ctx.params.music / 100;

  // Two long tones for the sun: ctx.drone(pitch, volume, voice, side).
  ctx.drone('C2', 0.30 * volume, 'pad', -0.3);
  ctx.drone('G2', 0.20 * volume, 'pad', 0.3);
  ctx.drone(420, 0.10 * volume, 'wind');            // for 'wind', the pitch is its brightness

  // A bell each time a planet passes in front of the sun, that is when its angle is a quarter turn.
  // Angle = start + TAU * turns * T, so T = (quarter - start) / TAU / turns, once per turn.
  makePlanets(ctx).forEach(function (one) {
    // ctx.scale(step, root, name) gives notes that always go well together. Far planets are lower.
    var pitch = ctx.scale(9 - one.k, 'C4', 'dream');
    for (var j = 0; j < one.turns; j++) {
      var T = ((TAU / 4 - one.start) / TAU + j) / one.turns;
      // ctx.note(time, pitch, seconds, volume, voice, side)
      ctx.note(T, pitch, 2.2 + 0.2 * one.k, (0.22 + 0.25 * one.bulk) * volume, 'bell', 0);
      // Half a turn later it is behind the sun: a softer answer, an octave below.
      ctx.note(T + 0.5 / one.turns, pitch / 2, 1.6, 0.13 * volume, 'soft', 0);
    }
  });

  // The comet: look for the moment it is closest to the sun, and let a gust pass there.
  var best = 9, when = 0;
  for (var i = 0; i < 200; i++) {
    var a = TAU * i / 200 + 2.2, far = Math.hypot(Math.cos(a) * 0.46 - 0.12, (Math.sin(a) * 0.30 - 0.08) * ctx.h / ctx.w);
    if (far < best) { best = far; when = i / 200; }
  }
  var gust = 2.4;                                    // seconds; divide by ctx.duration to get loop time
  ctx.noise(when - gust / 2 / ctx.duration, gust, 0.30 * volume, 0.55, 0.2);

  ctx.space(0.6);                                    // echo of the room, 0 to 1
}` },
{ name: 'Tutorial: moon pond', lang: 'glsl', code: `// TUTORIAL 2: a pond at night, as a GLSL shader (WebGL 2).
// image() runs on the GPU once per pixel: very fast, but each pixel is on its own.
//
// Settings work as in JavaScript. Use them by name: a slider is a float,
// a toggle a bool, a color a vec3.
// @slider drops "Rain drops" 0 20 9 1
// @slider pads "Lily pads" 0 24 12 1
// @slider moon "Moon size" 0 0.5 0.17 0.005
// @toggle flowers "Flowers" on
// @color padColor "Lily color" #3f8f5a
// @slider music "Music" 0 100 70 1 %
// @controls frequency strokeWidth warp spread evolve

// One round of falling drops: x = height of the water, y = its slope along the ring.
float ripples(vec2 p) {
  float sum = 0.0;
  for (int i = 0; i < int(drops); i++) {
    // hash3(cell) gives three random numbers, 0..1. uSeed changes with the seed.
    // (The 0.3 keeps the number off the edge of a cell: sound() below must find the same one.)
    vec3 h = hash3(vec3(float(i), 3.0, uSeed.x * 40.0 + 0.3));
    // THE LOOP RULE: uTime goes 0..1; fract() with whole repeats closes the loop.
    float age = fract(uTime * 2.0 + h.z);
    float d = length(p - (h.xy - 0.5) * vec2(1.9, 1.1)), front = age * 0.55;
    sum += sin((d - front) * 90.0) * exp(-abs(d - front) * 26.0) * (1.0 - age) * smoothstep(0.0, 0.05, age);
  }
  return sum;
}

// uv: 0..1 from the top left.  p: centred, short side = 1, y downwards.
// Return linear color and alpha (alpha 0 lets the backdrop, or transparency, show).
vec4 image(vec2 uv, vec2 p) {
  // Water: noise(vec2) and fbm(vec2, octaves) lie around 0 and drift with Evolve;
  // while playing they loop by themselves. Frequency = uFreq, Turbulence = uWarp.
  float swell = fbm(p * uFreq * vec2(1.0, 2.2), 4) * uWarp;
  float wave = swell * 0.6 + ripples(p) * 0.5;

  // pal(t) reads the palette, 0 = first color, 1 = last.
  vec3 c = pal(0.05 + 0.25 * uv.y) * 0.22 + pal(0.45) * 0.20 * smoothstep(0.1, 0.8, wave + 0.35);

  // The moon's reflection: a disc whose edge is shaken by the water.
  vec2 m = p - vec2(0.42, -0.2) + vec2(wave * 0.10, wave * 0.03);
  float disc = smoothstep(0.012, -0.012, length(m) - moon);
  c += pal(0.95) * (disc * 0.9 + 0.12 * exp(-length(m) * 5.0) * step(0.001, moon));
  c += pal(0.8) * pow(max(wave, 0.0), 3.0) * 0.6;

  // Lily pads: a disc with a notch, floating with the swell. Later ones lie on top.
  for (int i = 0; i < int(pads); i++) {
    vec3 h = hash3(vec3(float(i), 7.0, uSeed.x * 40.0)), k = hash3(vec3(float(i), 11.0, uSeed.x * 40.0));
    vec2 at = (h.xy - 0.5) * vec2(uSize.x, uSize.y) / min(uSize.x, uSize.y);
    at += 0.012 * vec2(sin(TAU * (uTime + h.z)), cos(TAU * (uTime + k.x)));
    float r = (0.035 + 0.05 * k.y * uSpread);
    // rot(angle) is a rotation matrix. The pond is seen at a slant, hence the 1.5.
    vec2 q = rot(k.z * TAU + 0.1 * sin(TAU * (uTime + k.y))) * ((p - at) * vec2(1.0, 1.5));
    float a = abs(atan(q.y, q.x)), d = max(length(q) - r, (0.28 - a) * length(q));
    float e = 1.5 / min(uSize.x, uSize.y);                 // about one pixel: smooth edges
    c *= 1.0 - 0.55 * smoothstep(0.02, -0.01, length(q - vec2(0.006, 0.012)) - r);   // shadow
    float vein = smoothstep(0.004 * uWidth, 0.0, abs(sin(a * 5.0)) * length(q) * 0.2);
    c = mix(c, padColor * (0.35 + 0.5 * length(q) / r + 0.25 * vein), smoothstep(e, -e, d));
    if (flowers && k.x > 0.6) {
      vec2 f = q + vec2(r * 0.35, 0.0);
      float petal = length(f) - r * (0.34 + 0.12 * cos(atan(f.y, f.x) * 7.0));
      c = mix(c, mix(pal(1.0), vec3(1.0, 0.75, 0.2), smoothstep(r * 0.16, r * 0.08, length(f))), smoothstep(e, -e, petal));
    }
  }
  return vec4(c, 1.0);
}

// SOUND (optional). A shader cannot make sound, so sound(ctx) is written in JavaScript, inside a
// comment that starts with @sound. It runs once and places sounds in the loop, at times 0..1.
/* @sound
function sound(ctx) {
  var volume = ctx.params.music / 100;

  // Each drop of the picture is heard when it lands: ctx.hash3 gives the same numbers as hash3
  // above. A drop lands when fract(uTime * 2.0 + h.z) is 0, so twice per loop.
  for (var i = 0; i < Math.floor(ctx.params.drops); i++) {
    var h = ctx.hash3(i, 3, ctx.uSeed[0] * 40 + 0.3);
    var pitch = ctx.scale(Math.floor(h[1] * 8), 'E4', 'pentatonic');
    for (var turn = 0; turn < 2; turn++) {
      var time = (turn + 1 - h[2]) / 2;
      ctx.note(time, pitch, 0.32, 0.45 * volume, 'drop', h[0] * 1.6 - 0.8);      // left or right, as seen
      ctx.note(time, pitch / 2, 2.5, 0.10 * volume, 'bell', h[0] * 1.6 - 0.8);
    }
  }

  // The night: water, a low chord, and two crickets made of very short high notes.
  ctx.drone(260, 0.16 * volume, 'wind', -0.2);
  ctx.drone('E2', 0.22 * volume, 'pad', 0);
  ctx.drone('B2', 0.12 * volume, 'pad', 0.3);
  for (var c = 0; c < 2; c++) {
    var songs = 3 + c, first = ctx.rng();
    for (var s = 0; s < songs; s++) for (var k = 0; k < 7; k++)
      ctx.note((first + s) / songs + k * 0.045 / ctx.duration, 4300 + 500 * c, 0.03, 0.05 * volume, 'pluck', c ? 0.8 : -0.8);
  }
  ctx.space(0.5);
}
*/` }
];
