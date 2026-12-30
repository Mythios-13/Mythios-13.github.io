/* The Outrun style: striped sun, neon road and low-poly rocks rushing past, with a chrome title. */
const TITLE = { text: 'OUTRUN', sub: 'Night drive', motion: 'toward' };
const TITLE_MOTIONS = { toward: 'Drives toward you', away: 'Drives away', float: 'Floats in place', fixed: 'Stays still' };

/* Draws the title; answers straight-alpha pixels whose clear parts carry the outline colour (no dark fringe). */
function drawTitle(canvas, title, colors) {
  const g = canvas.getContext('2d', { willReadFrequently: true }), big = 'italic 900 300px "Avenir Next", "Arial Black", "Segoe UI Black", Impact, system-ui, sans-serif', script = '600 190px "Snell Roundhand", "Brush Script MT", "Segoe Script", "Dancing Script", cursive';
  const text = title.text.trim(), sub = title.sub.trim(); if (!text && !sub) return null;
  const size = font => s => { g.font = font; return s ? g.measureText(s).width : 0; }, w1 = size(big)(text), w2 = size(script)(sub), pad = 90;
  const full = Math.max(w1, w2) + pad * 2, tall = (text ? 330 : 0) + (sub ? (text ? 130 : 260) : 0) + pad * 2, k = Math.min(1, 4000 / full);
  canvas.width = Math.ceil(full * k); canvas.height = Math.ceil(tall * k); g.scale(k, k); g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
  const c = t => colors[Math.round(t * (colors.length - 1))], neon = c(0.5), light = c(1);
  if (text) {
    const x = (full - w1) / 2, y = pad + 270, chrome = g.createLinearGradient(0, y - 235, 0, y + 20); g.font = big;
    for (const [at, col] of [[0, c(0.35)], [0.3, '#ffffff'], [0.5, light], [0.53, c(0)], [0.68, neon], [0.9, light], [1, '#ffffff']]) chrome.addColorStop(at, col);
    g.strokeStyle = neon; g.globalAlpha = 0.35; g.lineWidth = 44; g.strokeText(text, x, y); g.globalAlpha = 1; g.lineWidth = 26; g.strokeText(text, x, y);
    g.strokeStyle = '#08010f'; g.lineWidth = 17; g.strokeText(text, x, y); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeText(text, x, y); g.fillStyle = chrome; g.fillText(text, x, y);
  }
  if (sub) {
    g.save(); g.translate(full / 2, text ? pad + 395 : pad + 190); g.rotate(-0.055); g.font = script; const x = -w2 / 2 + (text ? w1 * 0.08 : 0);
    g.strokeStyle = neon; g.globalAlpha = 0.4; g.lineWidth = 34; g.strokeText(sub, x, 0); g.globalAlpha = 1; g.lineWidth = 16; g.strokeText(sub, x, 0); g.fillStyle = '#ffffff'; g.fillText(sub, x, 0); g.restore();
  }
  const px = g.getImageData(0, 0, canvas.width, canvas.height), d = px.data, n = [1, 3, 5].map(i => parseInt(neon.slice(i, i + 2), 16));
  for (let i = 0; i < d.length; i += 4) if (!d[i + 3]) { d[i] = n[0]; d[i + 1] = n[1]; d[i + 2] = n[2]; }
  return px;
}

/* Where the road and the title are at moment t of a loop of `dur` seconds. */
function outrunMotion(t, dur, f, speed, motion) {
  const lap = speed ? Math.max(2, 2 * Math.round(Math.abs(speed) * dur / 2)) : 64, turns = Math.max(1, Math.round(dur / 8)), smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let far = 1, show = 1;
  if (motion === 'toward' || motion === 'away') { let u = 2 * ((0.5 + t * turns) % 1) - 1; if (motion === 'away') u = -u; far = Math.exp(-(3.2 * u ** 3 + 0.35 * u)); show = smooth(-1, -0.7, u) * (1 - smooth(0.6, 0.88, u)); }
  if (motion === 'float') far = 1 - 0.07 * Math.sin(2 * Math.PI * t * turns);
  return { uAdvance: !speed ? 0 : speed > 0 ? lap * t : lap * ((1 - t) % 1), uLap: lap, uFar: far, uShow: show, oHorizon: f.horizon / 100, oSun: f.sun / 100, oStripes: f.stripes, oPeaks: f.peaks / 100, oRocks: f.rocks / 100, oRockSize: f.rockSize / 100, oRoad: f.road / 100, oTitle: f.titleSize / 100, oTitleY: f.titleY / 100,
    oCity: f.city / 100, oPalms: f.palms / 100, oBend: f.bends / 100 * 0.62 * Math.sin(2 * Math.PI * t * turns + 1.1), oMirror: f.mirror / 100, oCar: f.car / 100, oSway: 0.05 * Math.sin(4 * Math.PI * t * turns + 0.6) };
}

FIELDS.outrun = `
uniform sampler2D uTitle; uniform float uTitleRatio, uAdvance, uLap, uFar, uShow, oHorizon, oSun, oStripes, oPeaks, oRocks, oRockSize, oRoad, oTitle, oTitleY, oCity, oPalms, oBend, oMirror, oCar, oSway;
const float EYE = 0.85; const int FACES = 12;
vec3 roll(float a, float b){ return hash3(vec3(a, b, uSeed.x * 91.0 + 13.0)); }
/* A line of half width w around whole numbers of v, filtered for a pixel that covers fw. */
float lines(float v, float w, float fw){ float d = abs(fract(v - 0.5) - 0.5), k = max(w, fw * 0.6), a = 1.0 - smoothstep(k - fw * 0.6, k + fw * 0.6, d); return mix(a * min(w / k, 1.0), 2.0 * w, clamp(fw * 1.6 - 0.6, 0.0, 1.0)); }
float ridge(float x, float salt){ float i = floor(x); return mix(roll(i, salt).x, roll(i + 1.0, salt).x, fract(x)); }
/* Face k of a rock: outward direction and distance from its centre. */
vec4 facet(int k, vec3 id){ float i = float(k) + 0.5, z = 1.0 - 2.0 * i / float(FACES), a = i * 2.399963 + id.x * TAU; vec3 j = roll(id.y * 900.0 + i, id.z * 900.0) - 0.5;
  return vec4(normalize(vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z).xzy + j * 0.75), 0.68 + 0.30 * roll(i, id.y * 700.0 + id.z).x); }
vec3 sky(float v){ return mix(mix(pal(0.0) * 0.30, pal(0.22) * 0.55, smoothstep(0.0, 0.65, v)), pal(0.5) * 0.85, pow(clamp(v, 0.0, 1.0), 3.2) * 0.8); }

/* How far the road has turned aside at depth t. On screen it settles to a constant at the horizon. */
float bend(float t){ return oBend * t * t / (t + 16.0); }
float rockDepth;

/* A palm, base at the origin, 1 unit tall; px is the size of a pixel. Answers coverage and light. */
vec2 palm(vec2 q, float px, vec2 h){
  float lean = (h.x - 0.5) * 0.36, cx = lean * q.y * q.y, wide = mix(0.026, 0.012, q.y) * (1.0 + 0.16 * abs(fract(q.y * 22.0) - 0.5));
  float a = clamp((wide - abs(q.x - cx)) / px + 0.5, 0.0, 1.0) * step(0.0, q.y) * step(q.y, 0.99), light = a * smoothstep(0.35, 1.0, (q.x - cx) / wide * (h.y > 0.5 ? 1.0 : -1.0));
  vec2 r = q - vec2(lean, 0.98); float s1 = r.x < 0.0 ? -1.0 : 1.0;
  for (int k = 0; k < 5; k++) { float f = float(k), turn = 0.95 - f * 0.42 + 0.22 * (fract(h.y * 17.0 + f * 0.37 + s1 * 0.21) - 0.5), len = 0.46 - 0.035 * abs(f - 1.5), run = len * cos(turn) + 0.05, s = abs(r.x) / run;
    if (s > 1.0) continue; float y = len * (sin(turn) * s * 1.25 - 0.95 * s * s), hang = 0.085 * pow(max(sin(PI * min(s * 0.93 + 0.06, 1.0)), 0.0), 0.7) * (0.45 + 0.55 * abs(fract(s * 13.0 + f * 0.3) * 2.0 - 1.0)), d = y - r.y;
    float c = clamp(d / px + 0.5, 0.0, 1.0) * clamp((hang - d) / px + 0.5, 0.0, 1.0); a = max(a, c); light = max(light, c * exp(-max(d, 0.0) * 90.0)); }
  return vec2(a, light);
}

/* A wedge-shaped car seen from behind: q in road units, base at y = 0. */
vec4 car(vec2 q, float px){
  float x = abs(q.x), a = 0.0; vec3 c = vec3(0.0);
  #define FILL(D, C) { float m = clamp(-(D) / px + 0.5, 0.0, 1.0); c = mix(c, C, m); a = max(a, m); }
  #define BOX(P, B, R) (length(max(abs(P) - (B) + (R), 0.0)) + min(max(abs((P).x) - (B).x + (R), abs((P).y) - (B).y + (R)), 0.0) - (R))
  vec3 dark = pal(0.05) * 0.05, rim = pal(0.72);
  FILL(BOX(vec2(x - 0.385, q.y - 0.075), vec2(0.09, 0.075), 0.02), vec3(0.003))
  float top = (q.y - 0.40) / 0.21; FILL(max(max(x - mix(0.375, 0.255, top), q.y - 0.61), 0.38 - q.y), dark + rim * 0.55 * smoothstep(0.93, 1.0, top))
  FILL(max(max(x - mix(0.335, 0.235, top), q.y - 0.585), 0.425 - q.y), mix(pal(0.10) * 0.12, pal(0.62) * 0.55, smoothstep(0.1, 1.0, top) * (0.55 + 0.45 * step(0.5, fract(q.y * 42.0)))))
  float body = BOX(vec2(x, q.y - 0.235), vec2(0.505, 0.180), 0.055); FILL(body, pal(0.12) * 0.12 + dark + rim * 0.9 * smoothstep(0.385, 0.415, q.y) + pal(0.5) * 0.25 * smoothstep(0.46, 0.505, x))
  FILL(BOX(vec2(x, q.y - 0.495), vec2(0.475, 0.013), 0.01), dark + rim * 0.8 * smoothstep(0.493, 0.506, q.y)) FILL(BOX(vec2(x - 0.36, q.y - 0.45), vec2(0.014, 0.04), 0.004), dark)
  FILL(BOX(vec2(x, q.y - 0.305), vec2(0.455, 0.052), 0.015), vec3(0.004))
  float lamp = clamp(-BOX(vec2(x - 0.305, q.y - 0.305), vec2(0.14, 0.042), 0.01) / px + 0.5, 0.0, 1.0); c = mix(c, mix(vec3(1.0, 0.03, 0.05), pal(0.6), 0.35) * (1.4 + 0.8 * exp(-pow((x - 0.305) * 9.0, 2.0))) * mix(0.12, 1.0, smoothstep(0.18, 0.36, abs(fract(q.y * 48.0) - 0.5) * 2.0)), lamp);
  FILL(BOX(vec2(x, q.y - 0.175), vec2(0.085, 0.030), 0.006), pal(1.0) * 0.35) FILL(BOX(vec2(x - 0.24, q.y - 0.125), vec2(0.035, 0.016), 0.015), vec3(0.05))
  return vec4(c * a, a);
}

vec4 rocks(vec3 rd, float ground, float pix, vec3 fog){
  float best = 1e9, rad = 0.0; vec3 at = vec3(0.0), id = vec3(0.0); float cell = floor(uAdvance), sub = uAdvance - cell;
  for (int i = -1; i < 40; i++) { float row = mod(cell + float(i), uLap), depth = float(i) - sub;
    for (int s = 0; s < 2; s++) { float side = s == 0 ? -1.0 : 1.0; vec3 h = roll(row + 5.0, side * 3.0); if (h.x > oRocks) continue;
      vec3 q = roll(row + 5.0, side * 7.0 + 40.0); float r = (0.20 + 0.95 * q.x * q.x) * oRockSize * smoothstep(38.0, 27.0, depth);
      vec3 c = vec3(side * (oRoad * 1.35 + r * 1.25 + 0.15 + 5.5 * h.y * h.y), r * 0.34, depth + 0.2 + 0.6 * h.z) - vec3(0.0, EYE, 0.0); if (oBend != 0.0) c.x += bend(c.z);
      float b = dot(rd, c), m = dot(c, c) - b * b; if (m > r * r * 2.1 || b < -r * 1.45) continue;
      float near = -1e9, off = 1e9; vec3 key = vec3(q.y, q.z, h.z);
      for (int k = 0; k < FACES; k++) { vec4 f = facet(k, key); float dn = dot(rd, f.xyz), t = (f.w * r + dot(c, f.xyz)) / dn; if (dn < 0.0) near = max(near, t); else off = min(off, t); }
      if (near < off && near > 0.06 && near < best && near < ground) { best = near; at = c; id = key; rad = r; } } }
  if (best > 1e8) return vec4(0.0); rockDepth = min(rockDepth, best * rd.z);
  vec3 p = rd * best - at, n = vec3(0.0); float e = 1e9; int hit = 0; float low = 1e9;
  for (int k = 0; k < FACES; k++) { vec4 f = facet(k, id); float d = f.w * rad - dot(p, f.xyz); if (d < low) { low = d; hit = k; n = f.xyz; } }
  for (int k = 0; k < FACES; k++) if (k != hit) { vec4 f = facet(k, id); float c = dot(f.xyz, n); e = min(e, (f.w * rad - dot(p, f.xyz)) / sqrt(max(1.0 - c * c, 1e-4))); }
  float px = pix * best, w = 0.0045 * uWidth, line = 1.0 - smoothstep(max(w, px * 0.5) - px * 0.5, max(w, px * 0.5) + px, e);
  vec3 c = pal(0.10) * 0.10 + pal(0.30) * 0.30 * max(n.y, 0.0) + pal(0.72) * 0.75 * pow(max(dot(n, normalize(vec3(-sign(at.x) * 0.9, 0.35, 0.45))), 0.0), 1.5);
  c = mix(c, pal(0.55) * 1.1, line * 0.9);
  return vec4(mix(fog, c, exp(-best * 0.045)), 1.0);
}

vec4 field(vec2 p){
  float sh = min(uSize.x, uSize.y), pix = 1.0 / sh, tall = uSize.y / sh, wide = uSize.x / sh, hor = (oHorizon - 0.5) * tall, up = hor - p.y; vec3 c, haze = pal(0.5) * 0.62; rockDepth = 1e8;
  float v = 1.0 - up / max(hor + tall * 0.5, 0.01);
  if (up > 0.0) {
    c = sky(v);
    vec2 g = p * 34.0, i = floor(g); vec3 h = hash3(vec3(i, uSeed.x * 60.0 + 3.0)); if (h.z < uFlows / 800.0) { float d = length(fract(g) - 0.2 - 0.6 * h.xy) / 34.0, r = 0.0009 + 0.0011 * h.x * h.x; c += exp(-d * d / (r * r)) * (0.3 + h.y) * smoothstep(1.0, 0.45, v); }
    float r = 0.30 * oSun; vec2 q = p - vec2(0.0, hor - r * 0.66); float d = length(q), k = q.y / max(r, 1e-4);
    c += pal(0.62) * 0.40 * exp(-max(d - r, 0.0) * 5.5) * step(1e-4, r);
    float body = clamp((r - d) / pix + 0.5, 0.0, 1.0);
    if (oStripes > 0.0) { float s = (k + 0.25) * oStripes * 0.8, gap = clamp((k + 0.25) * 0.62, 0.0, 0.8), fw = oStripes * 0.8 * pix / max(r, 1e-4), z = fract(s - (uTime * floor(uLap / 16.0 + 0.5))); float dark = smoothstep(0.0, fw, z) * (1.0 - smoothstep(gap, gap + fw, z)); body *= 1.0 - dark * step(-0.25, k); }
    c = mix(c, mix(pal(1.0), pal(0.55), smoothstep(-0.9, 0.75, k)) * 1.15, clamp(body, 0.0, 1.0));
    for (int l = 0; l < 2; l++) { float a = float(l), f = mix(5.5, 9.0, a), x = p.x * f + 31.0 * a, open = mix(0.35, 1.0, smoothstep(0.05, 0.75, abs(p.x))), y = (ridge(x, 3.0 + a) * 0.8 + 0.2 * ridge(x * 3.0, 8.0 + a)) * mix(0.23, 0.12, a) * oPeaks * open;
      float e = y - up, in1 = clamp(e / pix + 0.5, 0.0, 1.0); vec3 m = mix(pal(0.05) * 0.10, haze * 0.65, exp(-up * mix(16.0, 26.0, a)) * 0.8);
      m += pal(0.55) * 0.8 * exp(-max(e, 0.0) / (0.0016 * uWidth)) * mix(0.5, 0.9, a); c = mix(c, m, in1); }
    if (oCity > 0.0) for (int l = 0; l < 2; l++) { float a = float(l), f = mix(30.0, 19.0, a), x = p.x * f + 57.0 * a, i = floor(x), u = fract(x); vec3 h = roll(i, 21.0 + a), h2 = roll(i, 25.0 + a);
      float top = (0.05 + 0.24 * h.x * h.x) * (0.28 + 0.72 * exp(-p.x * p.x * 5.0)) * mix(1.0, 0.62, a) * oCity, side = 0.04 + 0.12 * h.y, px = pix * f;
      if (h.z > 0.72) top += 0.028 * oCity * step(abs(u - 0.5), 0.05 + px * 0.5) * mix(1.0, 0.6, a);
      float m = clamp((min(u, 1.0 - u) - side) / px + 0.5, 0.0, 1.0) * clamp((top - up) / pix + 0.5, 0.0, 1.0); vec3 k = mix(pal(0.08) * 0.07, haze * 0.55, exp(-up * 24.0) * 0.8);
      vec2 g = vec2(u * floor(4.0 + 5.0 * h2.x), up * 150.0), w = abs(fract(g) - 0.5); float lit = step(0.62, roll(floor(g.x) + i * 13.0, floor(g.y) + 90.0 * a).x) * step(max(w.x, w.y), 0.3) * step(up, top - 0.006);
      k += mix(pal(1.0), pal(0.6), h2.y) * mix(lit, 0.13, clamp(pix * 150.0 * 1.4 - 0.5, 0.0, 1.0)) * 0.75; k += pal(0.6) * 0.7 * exp(-abs(top - up) / 0.0018) * step(h.z, 0.72); c = mix(c, k, m); }
  } else {
    float t = EYE / max(-up, 1e-4), x = p.x * t - (oBend == 0.0 ? 0.0 : bend(t)), z = t + uAdvance, fx = t * pix, fz = t * t / EYE * pix, w = 0.010 * uWidth, road = oRoad * 1.35, on = step(abs(x), road);
    c = mix(pal(0.12) * 0.10, haze, exp(-(-up) * 11.0));
    c += sky(1.0 - (-up) * 0.9) * 0.10 + pal(0.75) * 0.22 * exp(-p.x * p.x / (0.02 + 0.05 * oSun * oSun)) * exp(up * 5.0) * step(0.001, oSun);
    float grid = max(lines(x - sign(x) * road, w, fx), lines(z, w, fz)) * (1.0 - on);
    float edge = (1.0 - smoothstep(max(w * 1.8, fx * 0.6) - fx * 0.6, max(w * 1.8, fx * 0.6) + fx * 0.6, abs(abs(x) - road))) * step(1e-3, road);
    float dash = (1.0 - smoothstep(max(w * 1.6, fx * 0.6) - fx * 0.6, max(w * 1.6, fx * 0.6) + fx * 0.6, abs(x))) * mix(smoothstep(0.0, fz + 0.02, fract(z * 0.5)) * (1.0 - smoothstep(0.42, 0.44 + fz, fract(z * 0.5))), 0.42, clamp(fz - 0.4, 0.0, 1.0)) * on;
    c = mix(c, c * 0.45, on); float fade = exp(-t * 0.045);
    if (oMirror > 0.0) { float wob = 0.012 * sin(z * 9.0) * min(-up * 5.0, 1.0) + 0.006 * sin(z * 23.0 + x * 3.0), mu = -up * 0.92, r = 0.30 * oSun; vec2 q = vec2(p.x + wob, r * 0.66 - mu); float d = length(q), k = q.y / max(r, 1e-4); vec3 m = sky(1.0 - mu / max(hor + tall * 0.5, 0.01));
      m = mix(m + pal(0.62) * 0.4 * exp(-max(d - r, 0.0) * 5.5) * step(1e-4, r), mix(pal(1.0), pal(0.55), smoothstep(-0.9, 0.75, k)), clamp((r - d) / 0.012 + 0.5, 0.0, 1.0) * (oStripes > 0.0 ? 1.0 - 0.8 * step(-0.25, k) * step(fract((k + 0.25) * oStripes * 0.8), clamp((k + 0.25) * 0.62, 0.0, 0.8)) : 1.0));
      c = mix(c, m * 0.85, oMirror * mix(0.35, 0.85, on) * mix(0.45, 1.0, exp(up * 4.0))); }
    c += pal(0.5) * 1.25 * grid * fade + pal(0.62) * 1.7 * edge * (0.25 + 0.75 * fade) + pal(1.0) * 1.1 * dash * fade;
  }
  vec4 stone = vec4(0.0);
  if (oRocks > 0.0 && up < 1.3 * oRockSize + 0.1) { vec4 s = vec4(0.0); for (int i = 0; i < 4; i++) { vec2 o = (vec2(i & 1, i >> 1) - 0.5) * 0.5 + vec2(i == 1 || i == 2 ? 0.12 : -0.12, 0.0), q = p + o * pix; float u = hor - q.y; vec3 rd = vec3(q.x, u, 1.0); float l = length(rd); s += rocks(rd / l, u < 0.0 ? EYE / -u * l : 1e8, pix, haze); } s *= 0.25; if (oPalms <= 0.0) c = c * (1.0 - s.a) + s.rgb; stone = s; }
  if (oPalms > 0.0) { bool put = false; float cell = floor(uAdvance * 0.5), sub = uAdvance * 0.5 - cell;
    for (int i = 19; i >= 0; i--) { float row = mod(cell + float(i), uLap * 0.5); for (int s = 0; s < 2; s++) { float side = s == 0 ? -1.0 : 1.0; vec3 h = roll(row + 70.0, side * 11.0), g = roll(row + 70.0, side * 17.0 + 50.0); float depth = (float(i) - sub + 0.55 * h.z) * 2.0 + 0.1;
      if (!put && depth < rockDepth) { c = c * (1.0 - stone.a) + stone.rgb; put = true; }
      if (h.x > oPalms || depth < 0.35) continue; float size = (2.3 + 1.5 * g.x) * smoothstep(38.0, 30.0, depth); vec2 q = (vec2(p.x, up) * depth + vec2(-(side * (oRoad * 1.35 + 0.34 + 1.1 * h.y * h.y) + bend(depth)), EYE)) / max(size, 1e-3);
      if (abs(q.x) > 0.75 || q.y < 0.0 || q.y > 1.4) continue; vec2 m = palm(q, pix * depth / size, g.yz); vec3 k = mix(haze, pal(0.06) * 0.06 + pal(0.62) * 0.95 * m.y, exp(-depth * 0.04)); c = mix(c, k, m.x * smoothstep(0.35, 0.9, depth)); } }
    if (!put) c = c * (1.0 - stone.a) + stone.rgb; }
  if (oCar > 0.0) { float depth = 2.15, px = pix * depth / oCar; vec2 q = vec2(p.x * depth - oSway - bend(depth), up * depth + EYE) / oCar; c *= 1.0 - 0.8 * exp(-pow(q.x / 0.56, 4.0) - pow((q.y + 0.01) / 0.055, 2.0));
    c += pal(0.5) * 0.9 * exp(-q.x * q.x * 3.2 - pow((q.y + 0.03) / 0.10, 2.0)) * step(q.y, 0.07); vec4 k = car(q, px); c = c * (1.0 - k.a) + k.rgb; }
  if (uShow > 0.0 && uTitleRatio > 0.0) { float w = min(wide * 0.86, tall * 0.5 * uTitleRatio) * oTitle / uFar, y = hor + ((oTitleY - 0.5) * tall - hor) / uFar; vec2 q = (p - vec2(0.0, y)) / vec2(w, w / uTitleRatio) + 0.5;
    vec2 gx = vec2(pix / w * float(textureSize(uTitle, 0).x), 0.0); if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) { vec4 o = textureLod(uTitle, q, max(log2(gx.x), 0.0)); o.a *= uShow; c = mix(c, o.rgb * 1.1, o.a); } }
  return vec4(c, 1.0);
}`;
