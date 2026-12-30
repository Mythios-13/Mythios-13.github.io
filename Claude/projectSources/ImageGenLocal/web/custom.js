/* Custom code. JavaScript runs in a worker, so a runaway loop can be stopped; GLSL runs on the GPU. */
function customWorker() {
  const cyr = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s | 0, 974634211); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function valueNoise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = cyr(ix, iy, seed), b = cyr(ix + 1, iy, seed), c = cyr(ix, iy + 1, seed), d = cyr(ix + 1, iy + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct, seed) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * valueNoise(x * f, y * f, (seed + i * 101) | 0); n += a; a *= 0.5; f *= 2.03; } return s / n; }
  const lerp = (a, b, t) => a + (b - a) * t, lerpRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const hexToRgb = h => { const n = parseInt(String(h).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const hslToHex = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; h = ((h % 360) + 360) % 360; return rgbToHex(f(0), f(8), f(4)); };
  /* Source-over on straight-alpha bytes. */
  function blend(d, i, rgb, a) {
    const da = d[i + 3] / 255, o = a + da * (1 - a); if (o <= 0) return;
    for (let c = 0; c < 3; c++) d[i + c] = (rgb[c] * a + d[i + c] * da * (1 - a)) / o;
    d[i + 3] = o * 255;
  }
  function disc(buf, cx, cy, r, rgb, alpha) {
    const { w, h, data } = buf, x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(w - 1, Math.ceil(cx + r + 1)), y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(h - 1, Math.ceil(cy + r + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = clamp(r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy), 0, 1); if (k > 0) blend(data, (y * w + x) * 4, rgb, clamp(alpha * k, 0, 1)); }
  }
  function boxBlur(buf, radius) {
    radius = Math.max(0, Math.round(radius)); if (!radius) return;
    const { w, h, data } = buf, pre = new Float32Array(w * h * 4), tmp = new Float32Array(w * h * 4);
    for (let i = 0; i < pre.length; i += 4) { const a = data[i + 3] / 255; pre[i] = data[i] * a; pre[i + 1] = data[i + 1] * a; pre[i + 2] = data[i + 2] * a; pre[i + 3] = data[i + 3]; }
    const run = (src, dst, n, m, step, line) => { for (let j = 0; j < m; j++) for (let c = 0; c < 4; c++) { const o = j * line + c; let s = 0, k = 0;
      for (let i = 0; i <= Math.min(radius, n - 1); i++) { s += src[o + i * step]; k++; }
      for (let i = 0; i < n; i++) { dst[o + i * step] = s / k; if (i + radius + 1 < n) { s += src[o + (i + radius + 1) * step]; k++; } if (i - radius >= 0) { s -= src[o + (i - radius) * step]; k--; } } } };
    run(pre, tmp, w, h, 4, w * 4); run(tmp, pre, h, w, w * 4, 4);
    for (let i = 0; i < pre.length; i += 4) { const a = pre[i + 3] / 255 || 1; data[i] = pre[i] / a; data[i + 1] = pre[i + 1] / a; data[i + 2] = pre[i + 2] / a; data[i + 3] = pre[i + 3]; }
  }
  const plain = (w, h) => ({ w, h, data: new Uint8ClampedArray(w * h * 4) });
  onmessage = ({ data: job }) => {
    try {
      const { w, h, params, palette } = job, unit = Math.min(w, h) / 1080;
      let state = job.seed | 0, pts = new Float32Array(60000), n = 6, dots = new Float32Array(6000), m = 0, last = null, cpu = null, base = null;
      const rng = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const color = c => { if (typeof c === 'number') return clamp(c, 0, 1); if (typeof c === 'string') c = hexToRgb(c); const b = i => clamp(Math.round(c[i]), 0, 255); return -1 - (b(0) * 65536 + b(1) * 256 + b(2)); };
      const point = (x, y, hw, a, c, link) => { if (n + 12 > pts.length) { if (n > 36e6) throw new Error('Too many stroke points (limit: 6 million)'); const g = new Float32Array(pts.length * 2); g.set(pts); pts = g; }
        pts[n++] = x / unit; pts[n++] = y / unit; pts[n++] = hw / unit; pts[n++] = a; pts[n++] = c; pts[n++] = link; };
      const dot = (x, y, r, c, a = 1, soft = 0) => { if (m + 6 > dots.length) { const g = new Float32Array(dots.length * 2); g.set(dots); dots = g; } dots[m++] = x / unit; dots[m++] = y / unit; dots[m++] = r / unit; dots[m++] = a; dots[m++] = color(c); dots[m++] = soft; };
      const line = (x0, y0, x1, y1, width, c, a = 1) => { const k = color(c), hw = width / 2; if (last && last[0] === x0 && last[1] === y0 && last[2] === hw) pts[n - 1] = 1; else point(x0, y0, hw, a, k, 1); point(x1, y1, hw, a, k, 0); last = [x1, y1, hw]; };
      const path = (list, width, c, a = 1) => { last = null; list.forEach((p, i) => point(p[0], p[1], (p[2] ?? width) / 2, p[3] ?? a, color(p[4] ?? c), i < list.length - 1 ? 1 : 0)); };
      /* Reading ctx.ink.data turns strokes drawn so far into pixels, so blurring or editing them works. */
      const flatten = () => { if (cpu) return cpu; cpu = plain(w, h); const rgbOf = c => { if (c < 0) { const v = -c - 1; return [v >> 16, (v >> 8) & 255, v & 255]; } const p = c * (palette.length - 1), i = Math.floor(p); return lerpRgb(palette[i], palette[Math.min(i + 1, palette.length - 1)], p - i); };
        for (let i = 6; i < n; i += 6) if (pts[i + 5]) { const x0 = pts[i] * unit, y0 = pts[i + 1] * unit, x1 = pts[i + 6] * unit, y1 = pts[i + 7] * unit, r = pts[i + 2] * unit, s = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, r))); for (let k = 0; k <= s; k++) disc(cpu, lerp(x0, x1, k / s), lerp(y0, y1, k / s), r, rgbOf(pts[i + 4]), pts[i + 3]); }
        for (let i = 0; i < m; i += 6) disc(cpu, dots[i] * unit, dots[i + 1] * unit, dots[i + 2] * unit, rgbOf(dots[i + 4]), dots[i + 3]);
        n = 6; m = 0; last = null; return cpu; };
      const ink = { w, h, get data() { return flatten().data; } }, baseBuf = { w, h, get data() { return (base ||= plain(w, h)).data; } };
      const gpu = buf => buf === ink && !cpu;
      const ctx = { w, h, unit, time: job.time || 0, alpha: job.alpha, rng, palette, paletteHex: palette.map(c => rgbToHex(...c)), params, ink, base: baseBuf,
        line, path, dot, makeBuffer: plain, valueNoise, fbm, boxBlur, lerp, lerpRgb, shade: (c, f) => c.map(v => v * f), hexToRgb, rgbToHex, hslToHex,
        stampCircle: (b, x, y, r, c, a) => gpu(b) ? dot(x, y, r, c, a) : disc(b, x, y, r, c, a),
        stampSegment: (b, x0, y0, x1, y1, r, c, a) => { if (gpu(b)) return line(x0, y0, x1, y1, r * 2, c, a); const s = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, r))); for (let i = 0; i <= s; i++) disc(b, lerp(x0, x1, i / s), lerp(y0, y1, i / s), r, c, a); },
        compositeOver: (d, s, k = 1) => { const a = d.data, b = s.data; for (let i = 0; i < a.length; i += 4) if (b[i + 3]) blend(a, i, [b[i], b[i + 1], b[i + 2]], clamp(b[i + 3] / 255 * k, 0, 1)); } };
      for (const [name, f] of [['compositeGlow', (d, s) => d + s], ['compositeScreen', (d, s) => d + s - d * s / 255]]) ctx[name] = (d, s, k = 1) => { const a = d.data, b = s.data; for (let i = 0; i < a.length; i += 4) { const e = b[i + 3] / 255 * k; if (e <= 0) continue; for (let c = 0; c < 3; c++) a[i + c] = lerp(a[i + c], Math.min(255, f(a[i + c], b[i + c])), Math.min(e, 1)); a[i + 3] = Math.max(a[i + 3], e * 255); } };
      const draw = new Function(job.code + '\n;if (typeof draw !== "function") throw new Error("Define a function named draw(ctx)"); return draw;')();
      const r = draw(ctx) || {};
      const px = (b, own) => { const d = b && b !== own ? b.data : null; if (!d) return null; if (d.length !== w * h * 4) throw new Error('A returned buffer must be ctx.w × ctx.h'); return new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); };
      const inkPx = px(r.ink, ink) || (cpu && new Uint8Array(cpu.data.buffer)), basePx = px(r.base, baseBuf) || (base && new Uint8Array(base.data.buffer));
      const out = { id: job.id, pts: pts.slice(0, n + 6), dots: dots.slice(0, m), ink: inkPx, base: basePx };
      postMessage(out, [out.pts.buffer, out.dots.buffer, ...(inkPx ? [inkPx.buffer] : []), ...(basePx ? [basePx.buffer] : [])]);
    } catch (e) {
      const at = /<anonymous>:(\d+):\d+|Function:(\d+):\d+/.exec(e.stack || '');
      const row = at ? +(at[1] || at[2]) - 2 : 0;
      postMessage({ id: job.id, error: (e.message || String(e)) + (row > 0 ? ` (line ${row})` : '') });
    }
  };
}

class CodeRunner {
  constructor(limit = 10000) { this.limit = limit; this.url = URL.createObjectURL(new Blob([`(${customWorker})()`], { type: 'text/javascript' })); this.n = 0; }
  stop(why) { this.worker?.terminate(); this.worker = null; clearTimeout(this.timer); this.fail?.(new Error(why)); this.fail = null; }
  run(job) {
    if (this.fail) this.stop('replaced');
    return new Promise((ok, no) => {
      this.fail = no; const id = ++this.n, w = this.worker ||= new Worker(this.url);
      this.timer = setTimeout(() => this.stop(`Stopped after ${this.limit / 1000} s. Check for an endless loop.`), this.limit);
      w.onmessage = ({ data }) => { if (data.id !== id) return; clearTimeout(this.timer); this.fail = null; data.error ? no(new Error(data.error)) : ok(data); };
      w.onerror = e => { e.preventDefault(); this.stop(e.message || 'The code could not run'); };
      w.postMessage({ ...job, id });
    });
  }
}

const EXAMPLES = [
{ name: 'Phyllotaxis', lang: 'js', code: `// Sunflower spiral. Strokes and dots are drawn by the GPU.
function draw(ctx) {
  var n = ctx.params.flows * 12, cx = ctx.w / 2, cy = ctx.h / 2;
  var reach = Math.hypot(cx, cy), twist = 2.39996 + (ctx.rng() - 0.5) * 0.004;
  for (var i = 1; i < n; i++) {
    var t = i / n, r = Math.sqrt(t) * reach, a = i * twist + ctx.params.evolve;
    var wob = ctx.fbm(Math.cos(a) * 2 + 5, r / reach * ctx.params.frequency, 3, 7);
    var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    ctx.dot(x, y, (1 + 9 * t * wob) * ctx.params.strokeWidth * 0.6 * ctx.unit, wob * 1.4 - 0.2, 0.9, 0.2);
  }
}` },
{ name: 'Harmonograph', lang: 'js', code: `// Two decaying pendulums, traced as one long ribbon.
function draw(ctx) {
  var r = ctx.rng, f = [2, 3, 3, 2].map(function (k) { return k + (r() - 0.5) * 0.02; });
  var p = [r(), r(), r(), r()].map(function (v) { return v * 6.283; });
  var s = Math.min(ctx.w, ctx.h) * 0.25, pts = [], n = ctx.params.traceLength * 80;
  for (var i = 0; i < n; i++) {
    var t = i / n * 260, d = Math.exp(-t * 0.008);
    var x = ctx.w / 2 + s * d * (Math.sin(t * f[0] + p[0]) + Math.sin(t * f[1] + p[1]));
    var y = ctx.h / 2 + s * d * (Math.sin(t * f[2] + p[2] + ctx.params.evolve) + Math.sin(t * f[3] + p[3]));
    pts.push([x, y, ctx.params.strokeWidth * ctx.unit, 1, i / n]);
  }
  ctx.path(pts);
}` },
{ name: 'Pixel weave', lang: 'js', code: `// Writing pixels directly (RGBA bytes).
function draw(ctx) {
  var d = ctx.base.data, w = ctx.w, h = ctx.h, u = ctx.unit, k = ctx.params.frequency;
  var last = ctx.palette.length - 1;
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var a = Math.sin(x / u * 0.012 * k) + Math.cos(y / u * 0.017 * k);
    var b = Math.sin((x + y) / u * 0.004 * k + a * 2);
    var t = (b * 0.5 + 0.5) * last, i = Math.min(last - 1, Math.floor(t));
    var c = ctx.lerpRgb(ctx.palette[i], ctx.palette[i + 1], t - i), o = (y * w + x) * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
}` },
{ name: 'Interference', lang: 'glsl', code: `// uv: 0..1 from the top left.  p: centred, short side = 1.
vec4 image(vec2 uv, vec2 p) {
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 c = (hash3(vec3(float(i), uSeed.x * 50.0, 1.0)).xy - 0.5) * 1.6;
    s += sin(length(p - c) * uFreq * 24.0 - uEvolve * TAU);
  }
  s = s / 5.0;
  float ridge = pow(abs(s), 0.5 + uSpread);
  return vec4(pal(s * 0.5 + 0.5) * ridge, ridge);
}` },
{ name: 'Kaleido tunnel', lang: 'glsl', code: `vec4 image(vec2 uv, vec2 p) {
  float a = atan(p.y, p.x), r = length(p);
  float n = floor(3.0 + uSeed.w * 6.0);
  a = abs(mod(a, TAU / n) - PI / n);
  vec2 q = vec2(cos(a), sin(a)) * r;
  float d = fbm(vec2(0.35 / (r + 0.08), a) * uFreq + q * 2.0 * uWarp, 5);
  float line = smoothstep(0.05, 0.0, abs(fract(d * 6.0) - 0.5) - 0.12);
  vec3 c = pal(d + 0.5) * (0.25 + line) * smoothstep(0.0, 0.35, r);
  return vec4(c, clamp(0.2 + line, 0.0, 1.0));
}` }
];

const HELP = {
js: `<p>Define <code>draw(ctx)</code>. It runs in a worker and is stopped after 10 s.</p>
<dl><dt>ctx.w, ctx.h, ctx.unit</dt><dd>size in pixels; pixels per 1/1080 of the short side</dd>
<dt>ctx.rng()</dt><dd>seeded random, 0 to 1</dd>
<dt>ctx.time</dt><dd>position in the animation loop, 0 to 1</dd>
<dt>ctx.palette, ctx.paletteHex</dt><dd>[r, g, b] arrays; hex strings</dd>
<dt>ctx.params</dt><dd>flows, frequency, traceLength, strokeWidth, warp, spread, evolve, and the effects</dd>
<dt>ctx.line(x0, y0, x1, y1, width, color, alpha)</dt><dd>GPU stroke. A color is [r, g, b], hex, or 0 to 1 along the palette</dd>
<dt>ctx.path([[x, y, width, alpha, color], …])</dt><dd>GPU ribbon</dd>
<dt>ctx.dot(x, y, r, color, alpha, softness)</dt><dd>GPU dot</dd>
<dt>ctx.ink.data, ctx.base.data</dt><dd>RGBA pixels: drawing and background</dd>
<dt>valueNoise, fbm, boxBlur, makeBuffer, stampCircle, stampSegment, compositeOver, lerp, lerpRgb, shade, hexToRgb, rgbToHex, hslToHex</dt><dd>helpers, as in the first Lumen</dd></dl>`,
glsl: `<p>Define <code>vec4 image(vec2 uv, vec2 p)</code>: linear colour and alpha. It runs for every pixel.</p>
<dl><dt>pal(t)</dt><dd>palette colour, t from 0 to 1</dd>
<dt>noise(p), fbm(p, octaves)</dt><dd>seeded noise around 0; accept vec2, and vec3 for noise</dd>
<dt>hash2(p), hash3(p), rot(angle)</dt><dd>random per cell; rotation matrix</dd>
<dt>uFlows, uFreq, uLength, uWidth, uWarp, uSpread, uEvolve</dt><dd>the Form sliders</dd>
<dt>uTime</dt><dd>position in the animation loop, 0 to 1. Use sin(uTime * TAU) for a seamless loop</dd>
<dt>uSeed, uSize, PI, TAU</dt><dd>seed values (w is 0 to 1); size in pixels</dd></dl>`
};
