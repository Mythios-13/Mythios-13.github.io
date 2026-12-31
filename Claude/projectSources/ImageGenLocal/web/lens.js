/* The Lens style: a photo, a video or another style, seen through a simulated camera lens.
   The picture has no depth, so sharpness follows a zone placed by hand: a band or an oval. */

/* key: [label, min, max, step, default, unit], by section of the panel. */
const LENS_GROUPS = {
  Frame: { lZoom: ['Zoom', 100, 400, 1, 100, '%'], lPanX: ['Move across', -100, 100, 0.5, 0, '%'], lPanY: ['Move down', -100, 100, 0.5, 0, '%'], lTurn: ['Rotation', -180, 180, 0.5, 0, '°'] },
  Focus: { lOpen: ['Aperture', 0, 200, 1, 0, '%'], lFocusX: ['Focus across', 0, 100, 0.5, 50, '%'], lFocusY: ['Focus down', 0, 100, 0.5, 50, '%'], lZone: ['Sharp zone', 0, 100, 0.5, 20, '%'], lFall: ['Transition', 1, 150, 1, 50, '%'], lTilt: ['Zone angle', -180, 180, 1, 0, '°'], lMiss: ['Defocus', 0, 200, 1, 0, '%'] },
  Bokeh: { lBoost: ['Bright spots', 0, 200, 1, 50, '%'], lBlades: ['Blades', 0, 10, 1, 0], lRim: ['Bubble rim', 0, 100, 1, 0, '%'], lSwirl: ['Swirl', 0, 100, 1, 0, '%'], lFringe: ['Color fringes', 0, 100, 1, 0, '%'] },
  Anamorphic: { lOval: ['Oval bokeh', 0, 150, 1, 0, '%'], lStreak: ['Streaks', 0, 200, 1, 0, '%'], lStreakLen: ['Streak length', 5, 200, 1, 80, '%'], lBars: ['Cinema bars', 0, 100, 1, 0, '%'] },
  'Lens faults': { lBend: ['Distortion', -100, 100, 1, 0, '%'], lSplit: ['Edge aberration', 0, 200, 1, 0, '%'], lCorner: ['Soft corners', 0, 200, 1, 0, '%'], lShade: ['Light falloff', 0, 200, 1, 0, '%'] },
  Flare: { lGhost: ['Reflections', 0, 200, 1, 0, '%'], lHalo: ['Film halo', 0, 200, 1, 0, '%'], lLeak: ['Light leaks', 0, 200, 1, 0, '%'] },
  Camera: { lWarm: ['Temperature', -100, 100, 1, 0, '%'], lTint: ['Tint', -100, 100, 1, 0, '%'], lVivid: ['Vivid color', 0, 100, 1, 0, '%'], lNoise: ['ISO noise', 0, 150, 1, 0, '%'], lMove: ['Motion blur', 0, 200, 1, 0, '%'], lMoveDir: ['Motion angle', -180, 180, 1, 0, '°'], lRush: ['Zoom blur', 0, 200, 1, 0, '%'], lSteps: ['Stop motion', 0, 24, 1, 0] }
};
const LENS_FORM = Object.assign({}, ...Object.values(LENS_GROUPS));
/* Sliders that a ready-made lens leaves where they are: they belong to the picture, not to the lens. */
const LENS_OWN = ['lZoom', 'lPanX', 'lPanY', 'lTurn', 'lFocusX', 'lFocusY'];
/* Places on the picture: an animation may take them outside it. */
const LENS_PLACES = ['lPanX', 'lPanY', 'lFocusX', 'lFocusY'];
const LENS = { footage: 'lights', fit: 'fill', original: true, shape: 'oval', streak: '#3d8bff' };
const LENS_LOOKS = {
  'Clean 50mm': ['oval', { lOpen: 55, lZone: 18, lFall: 55, lBoost: 50, lShade: 12 }],
  Anamorphic: ['oval', { lOpen: 75, lZone: 12, lFall: 55, lBoost: 90, lFringe: 20, lOval: 80, lStreak: 80, lStreakLen: 90, lBend: 14, lSplit: 30, lCorner: 12, lShade: 30, lGhost: 25, lHalo: 20 }],
  Miniature: ['band', { lOpen: 80, lZone: 5, lFall: 34, lBoost: 45, lBlades: 7, lShade: 10, lVivid: 55, lSteps: 12 }],
  'Vintage portrait': ['oval', { lOpen: 90, lZone: 15, lFall: 45, lBoost: 90, lRim: 55, lSwirl: 80, lFringe: 35, lSplit: 20, lCorner: 25, lShade: 45, lHalo: 30, lWarm: 22, lNoise: 12 }],
  Fisheye: ['oval', { lBend: 100, lSplit: 70, lCorner: 35, lShade: 45, lGhost: 30 }],
  'Toy camera': ['oval', { lOpen: 20, lZone: 20, lFall: 60, lBend: 22, lSplit: 110, lCorner: 90, lShade: 120, lHalo: 35, lLeak: 40, lWarm: 18, lTint: -10, lVivid: 45, lNoise: 35 }],
  Macro: ['band', { lOpen: 160, lZone: 2, lFall: 40, lBoost: 80, lBlades: 6, lRim: 20, lFringe: 45, lShade: 18 }]
};
const lensLook = name => { const [shape, values] = LENS_LOOKS[name]; return { shape, values: Object.fromEntries(Object.entries(LENS_FORM).filter(([k]) => !LENS_OWN.includes(k)).map(([k, s]) => [k, values[k] ?? s[4]])) }; };

/* The moment the footage shows: with Stop motion it moves in jumps, a whole number of them per loop. */
const lensTime = (t, dur, f) => { const n = f.lSteps > 0 ? Math.max(1, Math.round(f.lSteps * dur)) : 0; return n ? Math.floor(t * n + 1e-6) / n : t; };

/* Everything the shaders need at moment t of a loop of `dur` seconds. */
function lensOptics(f, set, w, h, t, dur, tick) {
  const short = Math.min(w, h), up = k => Math.max(f[k], 0) / 100, rad = Math.PI / 180, lin = [1, 3, 5].map(i => (parseInt(set.streak.slice(i, i + 2), 16) / 255) ** 2.2), a = Math.PI * 2 * t;
  const blades = Math.round(f.lBlades), wide = w / h, bar = Math.min(0.2, Math.max(0, (1 - wide / 2.39) / 2)), gain = [Math.exp(0.32 * f.lWarm / 100 + 0.10 * f.lTint / 100), Math.exp(-0.26 * f.lTint / 100), Math.exp(-0.42 * f.lWarm / 100 + 0.10 * f.lTint / 100)], even = 0.2126 * gain[0] + 0.7152 * gain[1] + 0.0722 * gain[2];
  return {
    lView: [Math.max(f.lZoom, 5) / 100, f.lPanX / 100, f.lPanY / 100, f.lTurn * rad], lOpen: up('lOpen') * 0.045, lMiss: up('lMiss') * 0.045, lCorner: up('lCorner') * 0.014, lFocus: [(f.lFocusX / 100 - 0.5) * w / short, (f.lFocusY / 100 - 0.5) * h / short], lZone: up('lZone') * 0.7, lFall: Math.max(f.lFall, 1) / 100 * 0.8, lTilt: f.lTilt * rad, lBand: set.shape === 'band',
    lBoost: up('lBoost') * 60, lBlades: blades >= 3 && blades < 10 ? blades : 0, lRim: Math.min(up('lRim'), 1.5), lSwirl: Math.min(up('lSwirl'), 1.2), lFringe: Math.min(up('lFringe'), 1.5), lOval: 1 + up('lOval'),
    lStreak: up('lStreak'), lStreakLen: Math.max(up('lStreakLen'), 0.02), lStreakColor: lin, lBars: Math.min(up('lBars'), 2) * bar, lBend: lensBend(f), lSplit: up('lSplit') * 0.022, lShade: up('lShade'),
    lGhost: up('lGhost'), lHalo: up('lHalo'), lLeak: up('lLeak'), lLeakTurn: [Math.sin(a), Math.cos(a), Math.sin(2 * a + 1), Math.cos(a + 2)], lGain: gain.map(v => v / even), lVivid: up('lVivid'), lNoise: up('lNoise'),
    lMove: [up('lMove') * 0.12 * Math.cos(f.lMoveDir * rad), up('lMove') * 0.12 * Math.sin(f.lMoveDir * rad)], lRush: up('lRush') * 0.25, lTick: tick
  };
}
/* Distortion: straight lines bulge above zero (up to a fisheye) and pinch below. The corners stay in place, so no edge shows. */
const lensBend = f => Math.max(-1.6, Math.min(1.45, f.lBend / 100 * 1.2));
/* Where the point seen at (x, y), from 0 to 1, comes from in the picture before distortion. */
function lensUnbend(f, w, h, x, y) {
  const s = Math.min(w, h), px = (x - 0.5) * w / s, py = (y - 0.5) * h / s, r = Math.hypot(px, py) / (Math.hypot(w, h) / s / 2), a = lensBend(f), k = Math.abs(a) < 1e-3 || r < 1e-4 ? (Math.abs(a) < 1e-3 ? 1 : a > 0 ? a / Math.tan(a) : -a / Math.atan(-a)) : a > 0 ? Math.tan(r * a) / (r * Math.tan(a)) : Math.atan(-r * a) / (r * Math.atan(-a));
  return [0.5 + px * k * s / w, 0.5 + py * k * s / h];
}

/* A wet street at night: something to look at before importing a photo, with plenty of small lights. */
FIELDS.lights = `
vec3 pick(float a, float b){ return hash3(vec3(a, b, uSeed.x * 53.0 + 7.0)); }
vec3 scenery(vec2 p, float wide){
  vec3 c = mix(pal(0.0) * 0.16, pal(0.35) * 0.30, smoothstep(-0.5, 0.05, p.y));
  for (int k = 0; k < 3; k++) { float f = float(k), size = 0.10 + 0.055 * f, x = p.x / size + uSeed.y * 9.0 + f * 31.0, i = floor(x), u = fract(x); vec3 r = pick(i, 40.0 + f);
    float top = 0.02 - (0.10 + 0.26 * r.x * r.x) * (0.75 + 0.35 * f), gone = 0.02 * r.y; if (p.y < top || u < gone) continue; u = (u - gone) / (1.0 - gone);
    c = pal(0.12 + 0.1 * f) * (0.10 - 0.028 * f); vec2 g = vec2(u * floor(4.0 + 3.0 * r.y), (p.y - top) / (0.016 + 0.004 * f)), cell = floor(g), q = abs(fract(g) - 0.5); vec3 w = pick(i * 37.0 + cell.x, cell.y * 5.0 + f + 60.0);
    float on = step(0.68, w.x) * step(0.6, g.y); on *= 0.65 + 0.35 * sin(uTurn * floor(1.0 + w.z * 3.0) + w.y * 40.0);
    c += mix(vec3(1.0, 0.62, 0.28), pal(0.4 + 0.6 * w.y), 0.55) * on * smoothstep(0.38, 0.28, q.x) * smoothstep(0.40, 0.28, q.y) * (0.35 + 0.8 * w.z * w.z); }
  float px = 1.0 / min(uSize.x, uSize.y);
  for (int i = 0; i < 34; i++) { vec3 r = pick(float(i), 3.0), s = pick(float(i), 4.0); float near = r.z * r.z; vec2 at = vec2((r.x - 0.5) * wide * 1.05, 0.045 - (0.04 + 0.30 * near) * (0.35 + s.x)); float size = 0.0035 + 0.0065 * near, d = length(p - at);
    float glow = 0.75 + 0.25 * sin(uTurn * floor(1.0 + s.z * 4.0) + s.y * 30.0); vec3 tone = i % 4 == 0 ? vec3(1.0, 0.55, 0.2) : i % 7 == 0 ? vec3(0.9, 0.95, 1.0) : pal(0.3 + 0.7 * s.y);
    c += tone * glow * (3.2 * smoothstep(size + px, size - px, d) + 0.10 * exp(-d * d / (size * size * 14.0))); }
  return c; }
vec4 field(vec2 p){
  float wide = uSize.x / min(uSize.x, uSize.y), line = 0.10; if (p.y < line) return vec4(scenery(p, wide), 1.0);
  float deep = (p.y - line) / 0.4; vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) { float k = float(i) / 5.0; vec2 q = vec2(p.x + (0.004 + 0.012 * deep) * noise(vec2(p.x * 9.0, p.y * 60.0 + k * 3.0)) * (0.5 + k), 2.0 * line - 0.045 - (p.y - line) * (0.55 + 0.5 * k)); c += scenery(q, wide); }
  return vec4(c / 6.0 * (0.62 - 0.35 * min(deep, 1.0)) + pal(0.2) * 0.012, 1.0); }`;

const LENS_LIB = HEAD + `
in vec2 uv; out vec4 outColor; uniform vec2 uSize; uniform sampler2D uTex;
uniform float lOpen, lMiss, lCorner, lZone, lFall, lTilt, lBoost, lRim, lSwirl, lFringe, lOval, lBend; uniform int lBlades; uniform bool lBand; uniform vec2 lFocus;
#define SHORT min(uSize.x, uSize.y)
vec2 mirror(vec2 s){ return 1.0 - abs(1.0 - mod(s, 2.0)); }
/* The picture at p: from its centre, the short side is 1, y goes down. Beyond an edge it is mirrored. */
vec2 place(vec2 p){ vec2 s = mirror(p * SHORT / uSize + 0.5); return vec2(s.x, 1.0 - s.y); }
vec2 here(){ return vec2(uv.x - 0.5, 0.5 - uv.y) * uSize / SHORT; }
float reach(){ return 0.5 * length(uSize) / SHORT; }
float light(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec2 zone(vec2 p){ p -= lFocus; float c = cos(lTilt), s = sin(lTilt); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
/* Radius of the blur at p. */
float miss(vec2 p){ vec2 q = zone(p); float d = lBand ? abs(q.y) : length(q * vec2(1.0, 0.76)), x = clamp((d - lZone) / lFall, 0.0, 1.0), r = length(p) / reach(); x = x * x * (3.0 - 2.0 * x) * lOpen; float e = lCorner * r * r * r; return sqrt(x * x + lMiss * lMiss + e * e); }
/* Bright spots weigh more in the blur: they stay bright discs, and even areas keep their brightness. */
float weight(vec3 c){ float v = min(max(c.r, max(c.g, c.b)), 2.0); v *= v; return 1.0 + lBoost * v * v; }
`;
/* Framing of a style used as footage; photos and videos are framed from the file itself, so a zoom stays sharp. */
GLSL.lensView = () => LENS_LIB + `uniform vec4 lView;
void main(){ vec2 p = here(); float c = cos(lView.w), s = sin(lView.w); p = vec2(c * p.x + s * p.y, c * p.y - s * p.x) / lView.x - lView.yz * uSize / SHORT; outColor = texture(uTex, place(p)); }`;
GLSL.lensMove = () => LENS_LIB + `uniform vec2 lMove; uniform float lRush; uniform bool uFill;
void main(){ vec2 p = here(), v = lMove + (p - lFocus) * lRush; int n = uFill ? 6 : 36; if (uFill) v /= 36.0; vec4 s = vec4(0.0); float w = 0.0;
  for (int i = 0; i < n; i++) { vec4 c = textureLod(uTex, place(p + v * ((float(i) + 0.5) / float(n) - 0.5)), 0.0); float k = uFill ? 1.0 : weight(c.rgb) ; s += c * k; w += k; } outColor = s / w; }`;
GLSL.lensHalf = () => LENS_LIB + `uniform vec2 uFrom;
void main(){ vec2 t = 0.5 / uFrom; vec4 s = vec4(0.0); float w = 0.0; for (int i = 0; i < 4; i++) { vec4 c = textureLod(uTex, uv + t * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), 0.0); float k = weight(c.rgb); s += c * k; w += k; } outColor = s / w; }`;
/* The blur of an open lens, in two rounds: points over the whole aperture, then a small disc that fills the gaps. */
GLSL.lensBokeh = () => LENS_LIB + `uniform bool uFill; uniform float uPixel;
void main(){ vec2 p = here(); float R = miss(p); if (R < uPixel * 0.35) { outColor = texture(uTex, uv); return; }
  int n = uFill ? 22 : 144; float far = min(length(p) / reach(), 1.0), size = uFill ? R * 0.15 : R * 0.93, stretch = sqrt(lOval); vec2 out1 = normalize(p + 1e-5); vec3 s = vec3(0.0), w = vec3(0.0); float a = 0.0, al = 0.0;
  float side = lBand ? clamp(-zone(p).y / (lZone + 0.05), -1.0, 1.0) : 1.0;
  for (int i = 0; i < n; i++) {
    float r = sqrt((float(i) + 0.5) / float(n)), th = float(i) * 2.39996323; vec2 o = vec2(cos(th), sin(th)) * r; vec3 k = vec3(1.0);
    if (!uFill) {
      if (lBlades > 0) { float b = PI / float(lBlades), m = mod(th + 0.3, 2.0 * b) - b; o *= cos(b) / cos(m) * 1.06; }
      k *= mix(1.0, 0.35 + 1.9 * r * r * r * r * r * r, lRim); k *= max(1.0 + lFringe * side * (r * r - 0.5) * vec3(-1.3, 1.5, -1.5), 0.05);
      if (lSwirl > 0.0) { vec2 cut = o + out1 * far * lSwirl * 0.75; k *= smoothstep(1.06, 0.98, length(cut)); o -= out1 * dot(o, out1) * far * lSwirl * 0.35; }
    }
    o *= vec2(1.0 / stretch, stretch); vec4 c = textureLod(uTex, place(p + o * size), 0.0); if (!uFill) k *= weight(c.rgb);
    s += c.rgb * k; w += k; a += c.a * k.g; al += k.g; }
  outColor = vec4(s / max(w, 1e-5), a / max(al, 1e-5)); }`;
/* What shines: kept small, for streaks, reflections and the halo of film. */
GLSL.lensBright = () => LENS_LIB + `uniform vec2 uFrom;
void main(){ vec2 t = 1.0 / uFrom; vec3 s = vec3(0.0); for (int i = 0; i < 16; i++) { vec3 c = textureLod(uTex, uv + t * (vec2(i % 4, i / 4) - 1.5) * 0.7, 0.0).rgb; s += min(c, 4.0) * smoothstep(0.42, 0.95, max(c.r, max(c.g, c.b))); } outColor = vec4(s / 16.0, 1.0); }`;
/* Large even areas, such as a white sky, are not lamps: only what stands out from its surroundings flares. */
GLSL.lensLamps = () => LENS_LIB + `uniform sampler2D uWide; void main(){ vec3 c = texture(uTex, uv).rgb, b = texture(uWide, uv).rgb; outColor = vec4(max(c - b * 1.3, 0.0), 1.0); }`;
GLSL.lensStreak = () => LENS_LIB + `uniform float uStep, uFade; void main(){ vec4 s = vec4(0.0); float w = 0.0; for (int i = -4; i <= 4; i++) { float k = exp(-abs(float(i)) * uFade); s += textureLod(uTex, uv + vec2(float(i) * uStep, 0.0), 0.0) * k; w += k; } outColor = s / w; }`;
/* Light bouncing between the glasses: soft copies of the lamps, on the other side of the centre. */
GLSL.lensGhost = () => LENS_LIB + `void main(){ vec2 p = here(); vec3 s = vec3(0.0); float edge = reach();
  for (int g = 0; g < 7; g++) { float f = float(g), scale = g == 0 ? -1.0 : g == 1 ? -0.55 : g == 2 ? -2.1 : g == 3 ? 1.7 : g == 4 ? -3.4 : g == 5 ? 2.8 : -1.45, size = 0.018 + 0.05 * fract(f * 0.618 + 0.2); vec3 tone = 0.5 + 0.5 * cos(TAU * (f * 0.29 + vec3(0.0, 0.33, 0.67)));
    vec2 q = p * scale; vec3 c = vec3(0.0); for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + 0.5) / 24.0), th = float(i) * 2.39996323; vec2 o = vec2(cos(th), sin(th)) * r * size * abs(scale); if (lBlades > 0) { float b = PI / float(lBlades); o *= cos(b) / cos(mod(th, 2.0 * b) - b); }
      vec2 at = q + o * vec2(1.0 / sqrt(lOval), sqrt(lOval)), e = abs(at) * SHORT / uSize; if (max(e.x, e.y) < 0.5) c += textureLod(uTex, place(at), 0.0).rgb; }
    s += c / 24.0 * tone * smoothstep(1.0, 0.45, length(q) / edge) * (g == 0 ? 0.6 : 1.0); }
  outColor = vec4(s, 1.0); }`;
/* The glass bends and splits the light, then the camera records it. */
GLSL.lensOptic = () => LENS_LIB + `uniform sampler2D uSoft, uStreaks, uGhosts, uHalo; uniform float uPixel, uCoarse, lStreak, lBars, lSplit, lShade, lGhost, lHalo, lLeak, lVivid, lNoise, lTick; uniform vec3 lStreakColor, lGain; uniform vec4 lLeakTurn, uSeed;
uvec3 pcg3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 rnd(vec2 p, float k){ return vec3(pcg3(uvec3(uvec2(ivec2(p) + 32768), uint(k + uSeed.x * 4096.0))) >> 8u) / 16777216.0; }
vec3 soft(vec2 p, float k){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(rnd(i, k), rnd(i + vec2(1,0), k), f.x), mix(rnd(i + vec2(0,1), k), rnd(i + vec2(1,1), k), f.x), f.y) - 0.5; }
float bend(float r){ if (abs(lBend) < 0.001) return 1.0; float q = max(r, 1e-3); return lBend > 0.0 ? tan(q * lBend) / (q * tan(lBend)) : atan(q * -lBend) / (q * atan(-lBend)); }
vec4 seen(vec2 p){ vec2 s = place(p); float m = smoothstep(0.45, 1.35, miss(p) / (uPixel * uCoarse)); vec4 c = texture(uTex, s); return m > 0.0 ? mix(c, texture(uSoft, s), m) : c; }
void main(){
  vec2 p = here(); float r = length(p) / reach(); vec2 q = p * bend(r); vec4 c;
  if (lSplit > 0.0) { vec3 s = vec3(0.0), w = vec3(0.0); float al = 0.0; for (int i = 0; i < 14; i++) { float t = (float(i) + 0.5) / 7.0 - 1.0; vec4 v = seen(q * (1.0 + t * lSplit * r * r)); vec3 m = max(1.0 - abs(vec3(t + 0.66, t, t - 0.66)) * 1.5, 0.0); s += v.rgb * m; w += m; al += v.a / 14.0; } c = vec4(s / w, al); } else c = seen(q);
  vec2 st = place(q);
  if (lHalo > 0.0) { vec3 h = texture(uHalo, st).rgb; c.rgb += h * vec3(1.0, 0.20, 0.05) * lHalo * 0.9 * (1.0 - min(light(c.rgb), 1.0)); }
  if (lStreak > 0.0) { vec3 k = texture(uStreaks, st).rgb; c.rgb += mix(vec3(light(k)), k, 0.3) * lStreakColor * lStreak * 9.0; }
  if (lGhost > 0.0) c.rgb += texture(uGhosts, st).rgb * lGhost * 1.3;
  if (lShade > 0.0) { float k = 1.0 + lShade * 0.75 * r * r; c.rgb /= k * k; }
  if (lLeak > 0.0) { vec2 z = p / reach(); float side = uSeed.w > 0.5 ? 1.0 : -1.0, n = 0.12 * sin(z.y * 3.0 + uSeed.y + lLeakTurn.x) + 0.05 * sin(z.y * 7.0 + lLeakTurn.y * 1.5);
    float a = exp(-pow(max(uSize.x / SHORT * 0.5 / reach() - side * z.x + n, 0.0) * (4.6 + 0.6 * lLeakTurn.z), 1.6)), b = exp(-pow(length((z - vec2(-side * 0.75, 0.55 + 0.1 * lLeakTurn.w)) * vec2(1.0, 1.5)) * 2.6, 2.0));
    vec3 l = mix(vec3(1.0, 0.13, 0.02), vec3(1.0, 0.62, 0.22), a * a) * a + vec3(1.0, 0.32, 0.10) * b * 0.35; l *= lLeak * 0.75; c.rgb = c.rgb + l * (1.0 - 0.6 * min(c.rgb, 1.0)); }
  c.rgb *= lGain;
  if (lVivid > 0.0) { float y = light(c.rgb), top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b)), have = (top - low) / max(top, 1e-4); c.rgb = max(mix(vec3(y), c.rgb, 1.0 + lVivid * (1.15 - 0.95 * have)), 0.0); vec3 d = sqrt(min(c.rgb, 1.0)); c.rgb = mix(c.rgb, max(c.rgb, 1.0) - 1.0 + pow(d * d * (3.0 - 2.0 * d) * 0.55 + d * 0.45, vec3(2.0)) , min(lVivid, 1.0) * 0.8); }
  if (lNoise > 0.0) { vec2 g = vec2(uv.x, 1.0 - uv.y) * uSize / max(SHORT / 1080.0 * 1.5, 1.0); vec3 fine = rnd(floor(g), lTick * 7.0) + rnd(floor(g), lTick * 7.0 + 3.0) - 1.0, blot = soft(g / 3.5, lTick * 7.0 + 5.0); vec3 d = sqrt(max(c.rgb, 0.0)); float dark = mix(1.0, 0.35, min(light(d), 1.0));
    d += (vec3(fine.x) * 0.10 + fine * 0.05 + (blot - light(blot)) * 0.16) * lNoise * dark * max(c.a, 0.0); d = max(d, 0.0); c.rgb = d * d; }
  if (lBars > 0.0) { float e = (0.5 - abs(uv.y - 0.5) - lBars) * uSize.y; float k = clamp(e + 0.5, 0.0, 1.0); c = mix(vec4(0.0, 0.0, 0.0, 1.0), c, k); }
  outColor = max(c, 0.0); }`;

/* Runs the passes: `from` is the footage, the answer lands in set.ink. */
function drawLens(gpu, set, from, o, scale, seed4) {
  const size = [set.w, set.h], quad = () => GLSL.quad, run = (name, values, to) => gpu.pass(gpu.program(name, quad, GLSL[name]), { uSize: size, ...o, ...values }, to), short = Math.min(set.w, set.h), px = 1 / short;
  const part = (name, w, h) => (set.lens ||= {})[name] ||= set.make(Math.ceil(w), Math.ceil(h));
  let src = from; const turn = name => part(name, set.w, set.h);
  if (o.viewed) { const to = turn('a'); run('lensView', { uTex: src.tex }, to); src = to; }
  if (Math.hypot(...o.lMove) + o.lRush > 1e-5) { const to = turn('b'), end = turn('c'); run('lensMove', { uTex: src.tex, uFill: false }, to); run('lensMove', { uTex: to.tex, uFill: true }, end); src = end; }
  let soft = src, coarse = 1;
  if (o.lOpen + o.lMiss + o.lCorner > 1e-5) {
    const steps = short > 2400 ? 2 : short > 500 ? 1 : 0; let low = src; for (let i = 1; i <= steps; i++) { const to = part('half' + i, set.w / 2 ** i, set.h / 2 ** i); run('lensHalf', { uTex: low.tex, uFrom: [low.w, low.h] }, to); low = to; }
    coarse = 2 ** steps; const a = part('open', set.w / coarse, set.h / coarse), b = part('soft', set.w / coarse, set.h / coarse);
    run('lensBokeh', { uTex: low.tex, uFill: false, uPixel: px * coarse }, a); run('lensBokeh', { uTex: a.tex, uFill: true, uPixel: px * coarse }, b); soft = b;
  }
  const shine = { uStreaks: from.tex, uGhosts: from.tex, uHalo: from.tex };
  if (o.lStreak + o.lGhost + o.lHalo > 0) {
    const n = Math.max(1, Math.round(Math.log2(short / 270))), gauss = gpu.program('gauss', quad, () => GLSL.gauss); let low = null;
    for (let i = 1; i <= n; i++) { const to = part('shine' + i, set.w / 2 ** i, set.h / 2 ** i); if (low) gpu.pass(gpu.program('down', quad, () => GLSL.down), { uTex: low.tex }, to); else run('lensBright', { uTex: src.tex, uFrom: size }, to); low = to; }
    const unit = 4 * scale / 2 ** n, blurred = (name, sigma, what = low) => { const a = part(name + 'x', low.w, low.h), b = part(name, low.w, low.h); gpu.pass(gauss, { uTex: what.tex, uDir: [1 / low.w, 0], uSigma: sigma }, a); gpu.pass(gauss, { uTex: a.tex, uDir: [0, 1 / low.h], uSigma: sigma }, b); return b; };
    if (o.lHalo > 0) shine.uHalo = blurred('halo', Math.max(3.2 * unit, 0.5)).tex;
    if (o.lStreak + o.lGhost > 0) {
      const lamps = part('lamps', low.w, low.h); run('lensLamps', { uTex: low.tex, uWide: blurred('wide', Math.max(12 * unit, 1)).tex }, lamps);
      if (o.lGhost > 0) { const to = part('ghost', low.w, low.h); run('lensGhost', { uTex: lamps.tex }, to); shine.uGhosts = blurred('ghosts', Math.max(1.6 * unit, 0.6), to).tex; }
      if (o.lStreak > 0) { let at = lamps; [1, 5, 25, 60].forEach((s, i) => { const to = part('streak' + i % 2, low.w, low.h); run('lensStreak', { uTex: at.tex, uStep: s * unit / low.w, uFade: s / (75 * o.lStreakLen) }, to); at = to; }); shine.uStreaks = at.tex; }
    }
  }
  run('lensOptic', { uTex: src.tex, uSoft: soft.tex, ...shine, uPixel: px, uCoarse: coarse, uSeed: seed4 }, set.ink);
}
