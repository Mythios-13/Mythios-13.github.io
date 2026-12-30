/* GLSL for every GPU stage. Colour is linear and premultiplied until the last pass. */
const GLSL = {};

GLSL.quad = `#version 300 es
out vec2 uv;
void main(){ uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265359
#define TAU 6.28318530718
`;

/* Shared by the built-in fields and by custom shaders. */
const FIELD_LIB = `
in vec2 uv; out vec4 outColor;
uniform sampler2D uLut; uniform vec2 uSize; uniform vec4 uSeed;
uniform float uFlows, uFreq, uLength, uWidth, uWarp, uSpread, uBaseZ, uDrift, uLoop, uTime, uSoft;
#define uEvolve (uBaseZ + uDrift)
#define uTurn (uLoop > 0.0 ? TAU * uDrift / uLoop : 0.0)
vec3 pal(float t){ return textureLod(uLut, vec2(clamp(t, 0.0, 1.0) * (511.0/512.0) + 0.5/512.0, 0.5), 0.0).rgb; }
uvec3 pcg3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 hash3(vec3 p){ return vec3(pcg3(uvec3(ivec3(floor(p)))) >> 8u) / 16777216.0; }
vec2 hash2(vec2 p){ return hash3(vec3(p, uSeed.x)).xy; }
float corner(ivec3 i, vec3 f){ vec3 g = vec3(pcg3(uvec3(i)) >> 8u) / 8388608.0 - 1.0; return dot(g, f); }
float slab(ivec3 i, vec3 f, vec2 u){ ivec3 e = ivec3(1, 0, 0);
  return mix(mix(corner(i, f), corner(i + e.xyy, f - vec3(1,0,0)), u.x), mix(corner(i + e.yxy, f - vec3(0,1,0)), corner(i + e.xxy, f - vec3(1,1,0)), u.x), u.y); }
/* Noise whose depth moves by "drift" and repeats every "period" cells (0 = never). */
float noiseLoop(vec3 p, float drift, int period){
  vec3 b = floor(p), f = p - b; float d = f.z + drift, c = floor(d); int k = int(c), k1 = k + 1;
  if (period > 0) { k = k % period; k1 = k1 % period; } f.z = d - c;
  vec3 u = f*f*f*(f*(f*6.0-15.0)+10.0); ivec3 i = ivec3(b);
  return mix(slab(i + ivec3(0, 0, k), f, u.xy), slab(i + ivec3(0, 0, k1), f - vec3(0,0,1), u.xy), u.z) * 1.25;
}
float noise(vec3 p){ return noiseLoop(p, 0.0, 0); }
float drifting(vec3 p){ return noiseLoop(p, uDrift, int(uLoop)); }
float noise(vec2 p){ return drifting(vec3(p + uSeed.xy, uSeed.z + uBaseZ)); }
float fbm(vec2 p, int oct){
  float s = 0.0, a = 0.5, z = uSeed.z + uBaseZ; p += uSeed.xy; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < oct; i++) { s += a * drifting(vec3(p, z)); p = m * p + 11.7; z += 5.3; a *= 0.5; }
  return s;
}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

/* Each field answers vec4(premultiplied colour, coverage). p: short side = 1, centred, y down. */
const FIELDS = {
waves: `
vec4 field(vec2 p){
  vec2 q = rot(uSeed.w * TAU) * p * vec2(0.45, 1.25) * uFreq * 0.7;
  vec2 w = vec2(fbm(q, 3), fbm(q + 31.0, 3)) * uWarp;
  float v = fbm(q + w * 1.6, 3);
  float b = v * (2.0 + uSpread * 3.0) + uSeed.y;
  float s = 0.5 + 0.5 * cos(b * TAU);
  float crest = s * s * s, sheen = pow(s, 18.0);
  float t = clamp(0.5 + v * 1.1 + 0.22 * (s - 0.5), 0.0, 1.0);
  vec3 c = pal(t) * (0.03 + 0.95 * crest) + pal(min(t + 0.35, 1.0)) * sheen * 0.7;
  return vec4(c, smoothstep(0.0, 0.55, s));
}`,
veil: `
vec4 field(vec2 p){
  p += vec2(fbm(p * uFreq * 0.5, 3), fbm(p * uFreq * 0.5 + 40.0, 3)) * uWarp * 0.9;
  int n = int(clamp(uFlows, 2.0, 24.0));
  vec3 sum = vec3(0.0); float total = 0.0;
  for (int i = 0; i < n; i++) {
    vec3 h = hash3(vec3(float(i), uSeed.x * 91.0, 7.0)), k = hash3(vec3(float(i), uSeed.x * 91.0, 19.0));
    vec2 at = (h.xy - 0.5) * uSize / min(uSize.x, uSize.y) * 1.15;
    at += 0.16 * vec2(sin(uBaseZ * TAU * 0.25 + k.x * TAU + uTurn), cos(uBaseZ * TAU * 0.21 + k.y * TAU + (k.x > 0.5 ? uTurn : -uTurn)));
    float d = length(p - at);
    float w = 1.0 / pow(d * d + 0.012, 0.75 + uSpread * 0.75);
    sum += pal(float(i) / float(n - 1)) * mix(0.35, 1.0, k.z) * w; total += w;
  }
  return vec4(sum / total, 1.0);
}`,
nebula: `
float stars(vec2 p, float scale, float keep){
  vec2 q = p * scale, c = floor(q), f = fract(q); vec3 h = hash3(vec3(c + 900.0, uSeed.x * 77.0 + scale));
  if (h.z > keep) return 0.0;
  float d = length(f - (0.2 + 0.6 * h.xy)) / scale; float m = h.z / keep; float r = 0.0004 + 0.0016 * pow(m, 7.0);
  return exp(-d * d / (r * r)) * (0.15 + 1.6 * m * m);
}
vec4 field(vec2 p){
  vec2 q = p * uFreq * 0.75;
  vec2 w = vec2(fbm(q, 5), fbm(q + 23.0, 5));
  vec2 r = vec2(fbm(q + w * 2.2 * uWarp + 5.0, 5), fbm(q + w * 2.2 * uWarp + 61.0, 5));
  float d = fbm(q + r * 2.4 * uWarp, 6) + 0.12 * uSpread;
  float body = smoothstep(-0.28, 0.62, d); body *= body;
  float vein = pow(1.0 - min(abs(r.x * 2.6), 1.0), 6.0) * body;
  vec3 c = pal(clamp(0.45 + w.x * 1.5 + r.y * 0.9, 0.0, 1.0)) * body * 1.5 + pal(0.95) * vein * 0.7;
  float st = stars(p, 26.0, uFlows / 400.0) + stars(p + 3.7, 58.0, uFlows / 400.0) * 0.7;
  c += mix(vec3(1.0), pal(0.9), 0.3) * st * (1.0 - body * 0.6);
  return vec4(c, clamp(body * 1.4 + st, 0.0, 1.0));
}`,
marble: `
float height(vec2 p){
  vec2 q = p * uFreq + uSeed.xy; float a = 1.0;
  for (int i = 1; i < 7; i++) { float k = float(i);
    q += uWarp * 0.62 / k * sin(k * q.yx * 1.25 + uSeed.zw * TAU + uBaseZ * 0.6 + uTurn + vec2(0.0, 1.7) * k); }
  return 0.5 + 0.5 * sin(q.x * 0.9 + q.y * 0.7 + uSpread * 2.0 * sin(q.y));
}
vec4 field(vec2 p){
  float e = 0.0016, h = height(p);
  vec2 g = vec2(height(p + vec2(e, 0.0)) - h, height(p + vec2(0.0, e)) - h) / e;
  vec3 n = normalize(vec3(-g * 0.22, 1.0)), l = normalize(vec3(-0.45, -0.7, 0.62));
  float dif = 0.35 + 0.75 * max(dot(n, l), 0.0), spec = pow(max(dot(n, normalize(l + vec3(0,0,1))), 0.0), 60.0);
  float rim = pow(1.0 - n.z, 2.0);
  vec3 c = pal(h) * dif + pal(clamp(h + 0.4, 0.0, 1.0)) * rim * 0.5 + spec * 0.55;
  return vec4(c, 1.0);
}`,
layers: `
vec4 field(vec2 p){
  float half_h = 0.5 * uSize.y / min(uSize.x, uSize.y), px = 1.0 / min(uSize.x, uSize.y);
  p = rot((uSeed.w - 0.5) * 0.7) * p;
  int n = int(clamp(uFlows, 2.0, 40.0)); vec3 c = vec3(0.0); float cover = 0.0;
  for (int i = 0; i < n; i++) {
    float k = (float(i) + 0.5) / float(n);
    float x = p.x * uFreq * 0.55, z = uSeed.z + k * uSpread * 2.6;
    float y = mix(-half_h * 0.95, half_h * 0.95, k) + uWarp * 0.42 * (drifting(vec3(x + uSeed.x, z, uBaseZ)) + 0.3 * drifting(vec3(x * 2.3 + 9.0, z * 1.7, uBaseZ + 4.0)));
    float d = p.y - y, a = smoothstep(-px, px, d);
    float shade = exp(-max(-d, 0.0) * 16.0) * 0.55;
    c *= 1.0 - shade * (1.0 - a);
    vec3 col = pal(1.0 - k) * (0.45 + 0.75 * exp(-max(d, 0.0) * 4.5)) + pal(min(1.25 - k, 1.0)) * exp(-max(d, 0.0) * 90.0) * 0.22;
    c = mix(c, col, a); cover = max(cover, a);
  }
  return vec4(c, cover);
}`,
contours: `
vec4 field(vec2 p){
  vec2 q = p * uFreq * 0.6; q += uWarp * 0.5 * vec2(noise(q * 0.8 + 7.0), noise(q * 0.8 + 57.0));
  float h = fbm(q, 3) + 0.5, lv = h * clamp(uFlows, 1.0, 2000.0) * 0.4;
  vec2 g = vec2(dFdx(lv), dFdy(lv)); float slope = max(length(g), 1e-5);
  float dist = abs(fract(lv) - 0.5) / slope, major = step(4.5, mod(floor(lv), 5.0) + 0.5);
  float hw = max(uWidth * min(uSize.x, uSize.y) / 1080.0 * 0.5 * (1.0 + major * uSpread * 1.4), 0.5);
  float line = clamp(hw + 0.5 - dist, 0.0, 1.0) * clamp(1.6 - slope, 0.0, 1.0);
  float t = clamp(h * 1.5 - 0.25, 0.0, 1.0);
  vec3 c = pal(t); float a = line * mix(0.6, 1.0, major);
  float fill = 0.10 * uSoft * t;
  return vec4(c * (a + fill), max(a, fill));
}`,
cells: `
vec4 field(vec2 p){
  vec2 q = p * uFreq * 2.2 + uSeed.xy * 10.0; q += uWarp * 0.35 * vec2(noise(q * 0.5), noise(q * 0.5 + 33.0));
  vec2 ip = floor(q), fp = fract(q), mr = vec2(0.0), mg = vec2(0.0); float md = 9.0; vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = hash2(ip + g);
    o = 0.5 + 0.5 * clamp(uSpread, 0.0, 1.0) * sin(uBaseZ + uTurn + TAU * o); vec2 r = g + o - fp; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; id = ip + g; } }
  float edge = 9.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), o = hash2(ip + g);
    o = 0.5 + 0.5 * clamp(uSpread, 0.0, 1.0) * sin(uBaseZ + uTurn + TAU * o); vec2 r = g + o - fp; if (dot(mr - r, mr - r) > 1e-5) edge = min(edge, dot(0.5 * (mr + r), normalize(r - mr))); }
  vec2 h = hash2(id + 71.0); float px = uFreq * 2.2 / min(uSize.x, uSize.y);
  float w = uWidth * 0.006, wall = smoothstep(w - px, w + px, edge);
  float dome = smoothstep(0.0, 0.5, edge); vec2 dir = normalize(mr + 1e-4);
  float light = 0.5 + 0.5 * dot(dir, normalize(vec2(0.5, 0.8))) * (1.0 - dome) * smoothstep(0.0, 0.45, length(mr));
  vec3 c = pal(h.x) * (0.10 + 0.85 * light * light + 0.25 * dome) + pal(min(h.x + 0.3, 1.0)) * exp(-edge * 22.0) * 0.55;
  return vec4(c * wall, wall);
}`,
blank: `vec4 field(vec2 p){ return vec4(0.0); }`
};

GLSL.field = body => HEAD + FIELD_LIB + body + `
void main(){ vec2 px = vec2(uv.x, 1.0 - uv.y) * uSize; outColor = max(field((px - 0.5 * uSize) / min(uSize.x, uSize.y)), 0.0); }`;

/* For the texts a shader declares: a line of text is 1.5 high for letters of size 1, with 0.25 free at each end. */
const TEXT_LIB = `
float textRatio(sampler2D words){ vec2 s = vec2(textureSize(words, 0)); return max(s.x / s.y * 1.5 - 0.5, 0.0); }
float textInk(sampler2D words, vec2 q){ vec2 s = vec2(textureSize(words, 0)), at = q / vec2(s.x / s.y * 1.5, 1.5) + 0.5; float v = texture(words, at).r; return all(lessThan(abs(at - 0.5), vec2(0.5))) ? v : 0.0; }
`;
GLSL.userField = (code, settings = []) => HEAD + FIELD_LIB + (settings.some(s => s.type === 'text') ? TEXT_LIB : '') + settings.map(s => `uniform ${{ slider: 'float', toggle: 'bool', color: 'vec3', text: 'sampler2D' }[s.type]} ${s.key};`).join('\n') + `
#line 1
${code}
void main(){ vec2 st = vec2(uv.x, 1.0 - uv.y); vec4 c = vec4(image(st, (st - 0.5) * uSize / min(uSize.x, uSize.y)));
  if (any(isnan(c)) || any(isinf(c))) c = vec4(0.0);
  c = max(c, 0.0); c.a = min(c.a, 1.0); outColor = vec4(c.rgb * c.a, c.a); }`;

/* Strokes: one instance per segment, mitred with its neighbours so joints never overlap. */
const COLOR_VS = `
uniform sampler2D uLut;
vec3 tint(float c){
  if (c >= 0.0) return textureLod(uLut, vec2(min(c, 1.0) * (511.0/512.0) + 0.5/512.0, 0.5), 0.0).rgb;
  float v = -c - 1.0; vec3 s = vec3(floor(v / 65536.0), mod(floor(v / 256.0), 256.0), mod(v, 256.0)) / 255.0;
  return mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
}`;
GLSL.strokeVS = HEAD + COLOR_VS + `
layout(location=0) in vec2 p0; layout(location=1) in float l0; layout(location=2) in vec4 p1; layout(location=3) in vec2 c1;
layout(location=4) in vec4 p2; layout(location=5) in vec2 c2; layout(location=6) in vec2 p3;
uniform vec2 uSize; uniform float uScale; out vec3 vCol; out float vA, vD; flat out float vCut; out float vHw;
vec2 dirOf(vec2 a, vec2 b, vec2 or){ vec2 d = b - a; float l = length(d); return l > 1e-4 ? d / l : or; }
void main(){
  if (c1.y < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float side = (gl_VertexID & 1) == 0 ? -1.0 : 1.0; bool far = gl_VertexID > 1;
  vec2 d = dirOf(p1.xy, p2.xy, vec2(1.0, 0.0));
  vec2 e = far ? (c2.y > 0.5 ? dirOf(p2.xy, p3, d) : d) : (l0 > 0.5 ? dirOf(p0, p1.xy, d) : d);
  vec2 t = dirOf(vec2(0.0), d + e, d), m = vec2(-t.y, t.x);
  float k = 1.0 / max(dot(m, vec2(-d.y, d.x)), 0.4);
  vec4 p = far ? p2 : p1; float hw = p.z * uScale;
  vA = p.w * min(hw / 0.5, 1.0); hw = max(hw, 0.5);
  float ext = hw + 1.0; vHw = hw; vD = side * ext; vCut = 0.0;
  vec2 at = (p.xy * uScale + m * side * ext * k) / uSize; at.y = 1.0 - at.y;
  vCol = tint(far ? c2.x : c1.x); gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
}`;
GLSL.strokeFS = HEAD + `
in vec3 vCol; in float vA, vD, vHw; uniform float uLight, uSoft, uInk; out vec4 outColor;
void main(){ float d = abs(vD), cov = clamp(vHw + 0.5 - d, 0.0, 1.0), r = min(d / vHw, 1.0);
  float a = min(vA * uInk, 1.0) * cov * mix(1.0, pow(1.0 - r * r, 1.6), uSoft * smoothstep(0.5, 2.0, vHw));
  outColor = vec4(vCol * a, a * (1.0 - uLight)); }`;
GLSL.dotVS = HEAD + COLOR_VS + `
layout(location=0) in vec4 d0; layout(location=1) in vec2 d1; uniform vec2 uSize; uniform float uScale;
out vec3 vCol; out vec2 vP; flat out vec3 vI;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float r = d0.z * uScale, a = d0.w * min(r * r * 2.0, 1.0); r = max(r, 0.7);
  vP = c * (r + 1.0); vI = vec3(r, a, d1.y); vCol = tint(d1.x);
  vec2 at = (d0.xy * uScale + vP) / uSize; at.y = 1.0 - at.y; gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;
GLSL.dotFS = HEAD + `
in vec3 vCol; in vec2 vP; flat in vec3 vI; uniform float uLight, uInk; out vec4 outColor;
void main(){ float d = length(vP), cov = clamp(vI.x + 0.5 - d, 0.0, 1.0), r = min(d / vI.x, 1.0);
  float a = min(vI.y * uInk, 1.0) * cov * mix(1.0, pow(1.0 - r * r, 2.0), vI.z); outColor = vec4(vCol * a, a * (1.0 - uLight)); }`;

/* Characters: turned quads that read their shape from an atlas of 16 x 8 cells. */
GLSL.glyphVS = HEAD + COLOR_VS + `
layout(location=0) in vec4 g0; layout(location=1) in vec4 g1; uniform vec2 uSize; uniform float uScale, uCount, uMirror;
out vec3 vCol; out vec2 vT; flat out float vA;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; float s = sin(g0.w), k = cos(g0.w), n = mod(g1.z, uCount);
  vec2 q = c * 0.5 * g0.z * 1.15; q = vec2(q.x * k - q.y * s, q.x * s + q.y * k);
  vT = (vec2(mod(n, 16.0), floor(n / 16.0)) + 0.5 + vec2(uMirror, 1.0) * c * 0.48) / vec2(16.0, 8.0); vA = g1.x; vCol = g1.y < -16777215.0 ? mix(tint(1.0), vec3(1.0), 0.3) : tint(g1.y);
  vec2 at = (g0.xy + q) * uScale / uSize; at.y = 1.0 - at.y; gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0); }`;
GLSL.glyphFS = HEAD + `
in vec3 vCol; in vec2 vT; flat in float vA; uniform sampler2D uAtlas; uniform float uLight, uInk; out vec4 outColor;
void main(){ float a = texture(uAtlas, vT, -0.5).r * min(vA * uInk, 1.0); outColor = vec4(vCol * a * max(vA * uInk, 1.0), a * (1.0 - uLight)); }`;

/* Straight sRGB picture (decoded by the sampler) to premultiplied linear. */
GLSL.picture = HEAD + `in vec2 uv; uniform sampler2D uTex; out vec4 outColor;
void main(){ vec4 c = texture(uTex, vec2(uv.x, 1.0 - uv.y)); outColor = vec4(c.rgb * c.a, c.a); }`;

GLSL.down = HEAD + `in vec2 uv; uniform sampler2D uTex; out vec4 outColor;
void main(){ vec2 t = 1.0 / vec2(textureSize(uTex, 0));
#define S(x,y) texture(uTex, uv + t * vec2(x, y))
  vec4 a = S(-1,-1) + S(1,-1) + S(-1,1) + S(1,1);
  vec4 b = S(-2,-2) + S(2,-2) + S(-2,2) + S(2,2), c = S(0,-2) + S(-2,0) + S(2,0) + S(0,2);
  outColor = a * 0.125 + b * 0.03125 + c * 0.0625 + S(0,0) * 0.125; }`;
GLSL.up = HEAD + `in vec2 uv; uniform sampler2D uTex, uLow; uniform float uA, uB; out vec4 outColor;
void main(){ vec2 t = 1.0 / vec2(textureSize(uLow, 0));
#define L(x,y) texture(uLow, uv + t * vec2(x, y))
  vec4 l = (L(-1,-1) + L(1,-1) + L(-1,1) + L(1,1) + 2.0 * (L(0,-1) + L(-1,0) + L(1,0) + L(0,1)) + 4.0 * L(0,0)) / 16.0;
  outColor = texture(uTex, uv) * uA + l * uB; }`;
GLSL.gauss = HEAD + `in vec2 uv; uniform sampler2D uTex; uniform vec2 uDir; uniform float uSigma; out vec4 outColor;
void main(){ vec4 s = texture(uTex, uv); float w = 1.0; int n = int(ceil(uSigma * 3.0));
  for (int i = 1; i <= n; i += 2) { float a = exp(-0.5 * float(i*i) / (uSigma*uSigma)), b = exp(-0.5 * float((i+1)*(i+1)) / (uSigma*uSigma)), g = a + b;
    vec2 o = uDir * (float(i) + b / g); s += (texture(uTex, uv + o) + texture(uTex, uv - o)) * g; w += 2.0 * g; }
  outColor = s / w; }`;

/* Light, lens, texture and output. Overlays (shine, vignette, scanlines, grain) are ordinary
   "over" layers in display space, so an alpha export looks the same on top of another image. */
GLSL.final = HEAD + `
in vec2 uv; out vec4 outColor;
uniform sampler2D uInk, uBloom, uBase, uLut; uniform vec2 uSize; uniform float uScale;
uniform bool uAlpha, uPremul, uHasBase; uniform float uFrame; uniform vec4 uSeed;
uniform float uGlow, uShine, uShineAngle, uExposure, uContrast, uSaturation, uHue, uChroma, uVignette, uCurve, uGrain, uGrainSize, uGrainColor, uScan, uScanGap, uPhosphor, uBack, uBackAngle;
vec3 pal(float t){ return textureLod(uLut, vec2(t * (511.0/512.0) + 0.5/512.0, 0.5), 0.0).rgb; }
vec3 enc(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
const mat3 M1 = mat3(0.4122214708,0.2119034982,0.0883024619, 0.5363325363,0.6806995451,0.2817188376, 0.0514459929,0.1073969566,0.6299787005);
const mat3 M2 = mat3(0.2104542553,1.9779984951,0.0259040371, 0.7936177850,-2.4285922050,0.7827717662, -0.0040720468,0.4505937099,-0.8086757660);
const mat3 N1 = mat3(1.0,1.0,1.0, 0.3963377774,-0.1055613458,-0.0894841775, 0.2158037573,-0.0638541728,-1.2914855480);
const mat3 N2 = mat3(4.0767416621,-1.2684380046,-0.0041960863, -3.3077115913,2.6097574011,-0.7034186147, 0.2309699292,-0.3413193965,1.7076147010);
vec3 lab(vec3 c){ return M2 * pow(max(M1 * c, 0.0), vec3(1.0/3.0)); }
vec3 unlab(vec3 c){ vec3 v = N1 * c; return N2 * (v*v*v); }
uvec3 pcg3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 rnd(vec2 p, uint k){ return vec3(pcg3(uvec3(uvec2(ivec2(p) + 32768), k)) >> 8u) / 16777216.0; }
vec3 bell(vec2 p, uint k){ return rnd(p, k) + rnd(p, k + 7u) - 1.0; }
vec3 grain(vec2 p, uint k){ if (uGrainSize * uScale <= 1.01) return bell(floor(p), k);
  p /= uGrainSize * uScale; vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return 1.5 * mix(mix(bell(i, k), bell(i + vec2(1,0), k), f.x), mix(bell(i + vec2(0,1), k), bell(i + vec2(1,1), k), f.x), f.y); }
vec3 shoulder(vec3 c){ return mix(c, 0.75 + 0.25 * (1.0 - exp(-(c - 0.75) / 0.25)), step(0.75, c)); }
void over(inout vec4 d, vec3 c, float a){ a = clamp(a, 0.0, 1.0); d = vec4(c * a, a) + d * (1.0 - a); }
vec3 backdrop(vec2 st){
  vec2 q = (st - 0.5) * uSize / max(uSize.x, uSize.y); float a = uBackAngle * PI / 180.0;
  float t = clamp(0.5 + dot(q, vec2(cos(a), sin(a))) * 1.1, 0.0, 1.0);
  vec3 c = mix(lab(pal(0.0)) * vec3(1.0, 1.15, 1.15), lab(pal(1.0)) * vec3(0.55, 0.9, 0.9), smoothstep(0.0, 1.0, t));
  return max(unlab(c * uBack), 0.0); }
vec4 ink(vec2 st){ return texture(uInk, vec2(st.x, 1.0 - st.y)); }
void main(){
  vec2 st = vec2(uv.x, 1.0 - uv.y), px = st * uSize, c = st * 2.0 - 1.0; float edge = 1.0;
  if (uCurve != 0.0) { c *= 1.0 + uCurve * 0.22 * (c.yx * c.yx); c /= 1.0 + uCurve * 0.04; st = c * 0.5 + 0.5;
    vec2 g = (1.0 - abs(c)) * uSize * 0.5; edge = clamp(min(g.x, g.y) + 0.5, 0.0, 1.0); }
  vec4 k;
  if (uChroma != 0.0) { vec2 o = (c * vec2(uSize.x, uSize.y) / max(uSize.x, uSize.y) + vec2(0.35, 0.0)) * uChroma * uScale / uSize; vec3 s = vec3(0.0), w = vec3(0.0); float al = 0.0;
    for (int i = 0; i < 12; i++) { float t = (float(i) + 0.5) / 6.0 - 1.0; vec4 v = ink(st + o * t); vec3 m = max(1.0 - abs(vec3(t + 0.66, t, t - 0.66)) * 1.5, 0.0); s += v.rgb * m; w += m; al = max(al, v.a * max(m.r, max(m.g, m.b))); }
    k = vec4(s / w, al);
  } else k = ink(st);
  vec4 b = texture(uBloom, vec2(st.x, 1.0 - st.y)) * uGlow;
  vec3 light = k.rgb + b.rgb * (1.0 - 0.9 * min(k.rgb, 1.0)); float al = 1.0;
  if (uHasBase) { vec4 t = texture(uBase, st); vec3 u = uAlpha ? vec3(0.0) : backdrop(st); u = t.rgb * t.a + u * (1.0 - t.a); light += u * (1.0 - k.a); al = max(k.a, t.a); }
  else if (!uAlpha) light += backdrop(st) * (1.0 - k.a); else al = k.a;
  light = shoulder(light * exp2(uExposure));
  if (uAlpha) { al = clamp(max(al, max(light.r, max(light.g, light.b))), 0.0, 1.0); light /= max(al, 1e-4); } else al = 1.0;
  if (uSaturation != 0.0 || uHue != 0.0) { vec3 l = lab(light); float h = uHue * PI / 180.0; l.yz = mat2(cos(h), sin(h), -sin(h), cos(h)) * l.yz * (1.0 + uSaturation); light = unlab(l); }
  vec3 s = enc(light);
  if (uContrast != 0.0) { float g = 1.0 + max(uContrast, -1.0); s = clamp(0.5 + (s - 0.5) * g, 0.0, 1.0); }
  vec4 d = vec4(s * al, al);
  if (uShine != 0.0) { vec2 q = (st - 0.5) * uSize / min(uSize.x, uSize.y); float a = uShineAngle * PI / 180.0, x = dot(q, vec2(cos(a), sin(a))) - (uSeed.w - 0.5) * 0.5;
    over(d, enc(mix(vec3(1.0), pal(1.0), 0.35)), uShine * (0.75 * exp(-x * x * 9.0) + 0.25 * exp(-pow(x - 0.42, 2.0) * 160.0))); }
  if (uPhosphor != 0.0) { float m = mod(floor(px.x / max(uScale, 1.0)), 3.0); vec3 t = vec3(m == 0.0, m == 1.0, m == 2.0); d.rgb *= mix(vec3(1.0), 0.45 + 1.65 * t, uPhosphor); d.rgb = min(d.rgb, vec3(d.a)); }
  if (uScan != 0.0) { float y = 0.5 + 0.5 * cos(TAU * st.y * uSize.y / max(uScanGap * uScale, 2.0)); over(d, vec3(0.0), uScan * y * y); }
  if (uVignette != 0.0) { vec2 q = c * mix(vec2(1.0), uSize / max(uSize.x, uSize.y), 0.35); over(d, vec3(0.0), uVignette * smoothstep(0.35, 1.55, length(q))); }
  d.rgb *= edge; if (!uAlpha) d.a = 1.0; else d.a = mix(1.0, d.a, edge);
  if (uGrain != 0.0) { vec3 g = grain(px, uint(uSeed.x * 65535.0) + uint(uFrame) * 31u); g = mix(vec3(g.x), g, uGrainColor) * uGrain;
    if (uAlpha) over(d, vec3(greaterThan(g, vec3(0.0))), (abs(g.x) + abs(g.y) + abs(g.z)) / 3.0); else d.rgb = mix(d.rgb, step(0.0, g), min(abs(g), 1.0)); }
  float dz = (rnd(floor(px), 991u).x + rnd(floor(px), 992u).x - 1.0) / 255.0;
  d.a = clamp(d.a, 0.0, 1.0);
  if (uPremul) { if (d.a > 0.0) d.rgb += dz * step(0.999, d.a); outColor = clamp(d, 0.0, 1.0); }
  else outColor = clamp(vec4(d.rgb / max(d.a, 1e-4) + dz, d.a), 0.0, 1.0);
}`;
