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
  /* Noise 0..1 that moves with the loop and comes back: its third axis repeats every `speed` cells. */
  function loopNoise(x, y, seed, speed, time) {
    const n = Math.max(1, Math.round(speed)), z = (time % 1) * n, k = Math.floor(z), f = z - k, u = f * f * (3 - 2 * f), at = i => valueNoise(x, y, ((seed | 0) + 7919 * (i % n)) | 0);
    return n < 2 ? at(0) : at(k) * (1 - u) + at(k + 1) * u;
  }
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
  /* The same random numbers per cell as hash3 in a shader. */
  function hash3(a, b, c) {
    const mul = Math.imul; let [x, y, z] = [a, b, c].map(v => (mul(Math.floor(v), 1664525) + 1013904223) | 0);
    x = (x + mul(y, z)) | 0; y = (y + mul(z, x)) | 0; z = (z + mul(x, y)) | 0; x ^= x >>> 16; y ^= y >>> 16; z ^= z >>> 16; x = (x + mul(y, z)) | 0; y = (y + mul(z, x)) | 0; z = (z + mul(x, y)) | 0;
    return [x, y, z].map(v => (v >>> 8) / 16777216);
  }
  const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, VOICES = ['soft', 'bell', 'pluck', 'pad', 'bass', 'drop', 'noise'];
  const SCALES = { pentatonic: [0, 3, 5, 7, 10], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dream: [0, 2, 4, 7, 9], dark: [0, 1, 3, 7, 8], whole: [0, 2, 4, 6, 8, 10] };
  /* 'C4', 'F#3', 'Bb2', or a frequency in hertz. */
  function pitchOf(p) {
    if (typeof p === 'number' && p > 0) return p; const m = /^([A-G])([#b]?)(-?\d)$/.exec(p); if (!m) throw new Error(`"${p}" is not a note: write 'C4', 'F#3', or a frequency in hertz`);
    return 440 * 2 ** ((NOTES[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + (+m[3] - 4) * 12 - 9) / 12);
  }
  /* Runs sound(ctx) once for the whole loop. Answers the list of sounds for the synthesiser. */
  function compose(job) {
    const { palette, params, duration } = job, list = [], RATE = 48000, n = Math.max(2, Math.round(duration * RATE)); let state = job.seed | 0, space = 0.25, wave = null;
    const rng = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const num = (v, name) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${name} must be a number, not ${v}`); return v; };
    const add = (t, hz, sec, vol, voice, pan, tone) => { if (list.length >= 4000) throw new Error('Too many sounds (limit: 4000 per loop)'); num(t, 'The time'); if (vol > 0) list.push([(t - Math.floor(t)) * duration, hz, num(sec, 'The length'), Math.min(num(vol, 'The volume'), 2), voice, clamp(num(pan, 'The side'), -1, 1), num(tone, 'The tone'), (list.length * 0.618034 + (job.seed & 1023) / 1024) % 1]); };
    const voiceOf = (v, extra = []) => { const i = VOICES.indexOf(v); if (i < 0 || i === 6) throw new Error(`"${v}" is not a voice: use ${[...VOICES.slice(0, 6), ...extra].join(', ')}`); return i; };
    const uSeed = [0, 8, 16].map(s => (job.seed >>> s & 255) / 2.56); uSeed.push((job.seed >>> 24) / 256);
    const ctx = { w: job.w, h: job.h, unit: Math.min(job.w, job.h) / 1080, duration, params, palette, paletteHex: palette.map(c => rgbToHex(...c)), rng, hash3, uSeed, valueNoise, fbm, lerp, lerpRgb,
      loopNoise: (x, y, seed = 0, speed = 3, t = 0) => loopNoise(x, y, seed, speed, t - Math.floor(t)),
      paramsAt: t => job.moves ? job.moves[Math.round((t - Math.floor(t)) * job.moves.length) % job.moves.length] : params,
      pitch: pitchOf,
      scale: (step, root = 'C4', name = 'pentatonic') => { const s = SCALES[name]; if (!s) throw new Error(`"${name}" is not a scale: use ${Object.keys(SCALES).join(', ')}`); step = Math.round(num(step, 'The step')); const o = Math.floor(step / s.length); return pitchOf(root) * 2 ** (o + s[step - o * s.length] / 12); },
      note: (t, pitch, sec = 1, vol = 0.5, voice = 'soft', pan = 0) => add(t, pitchOf(pitch), sec, vol, voiceOf(voice), pan, 0.5),
      noise: (t, sec = 0.2, vol = 0.3, tone = 0.5, pan = 0) => add(t, 1, sec, vol, 6, pan, tone),
      drone: (pitch, vol = 0.2, voice = 'pad', pan = 0) => add(0, voice === 'wind' ? num(pitch, 'The pitch of wind') : pitchOf(pitch), 1, vol, 10 + (voice === 'wind' ? 6 : voiceOf(voice, ['wind'])), pan, 0.5),
      space: v => { space = clamp(num(v, 'The space'), 0, 1); },
      wave: fn => { wave ||= [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { const v = fn(i / RATE, i / n), two = Array.isArray(v); wave[0][i] += clamp((two ? v[0] : v) || 0, -4, 4); wave[1][i] += clamp((two ? v[1] : v) || 0, -4, 4); } } };
    new Function(job.code + '\n;return sound;')()(ctx);
    return { id: job.id, events: Float32Array.from(list.flat()), space, wave };
  }
  onmessage = ({ data: job }) => {
    try {
      if (job.sound) { const s = compose(job); postMessage(s, [s.events.buffer, ...(s.wave || []).map(w => w.buffer)]); return; }
      const { w, h, params, palette } = job, unit = Math.min(w, h) / 1080;
      let state = job.seed | 0, pts = new Float32Array(60000), n = 6, dots = new Float32Array(6000), m = 0, last = null, cpu = null, base = null;
      const rng = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const color = c => { if (typeof c === 'number') return clamp(c, 0, 1); if (typeof c === 'string') c = hexToRgb(c); const b = i => clamp(Math.round(c[i]), 0, 255); return -1 - (b(0) * 65536 + b(1) * 256 + b(2)); };
      const point = (x, y, hw, a, c, link) => { if (n + 12 > pts.length) { if (n > 36e6) throw new Error('Too many stroke points (limit: 6 million)'); const g = new Float32Array(pts.length * 2); g.set(pts); pts = g; }
        pts[n++] = x / unit; pts[n++] = y / unit; pts[n++] = hw / unit; pts[n++] = a; pts[n++] = c; pts[n++] = link; };
      const dot = (x, y, r, c, a = 1, soft = 0) => { if (m + 6 > dots.length) { const g = new Float32Array(dots.length * 2); g.set(dots); dots = g; } dots[m++] = x / unit; dots[m++] = y / unit; dots[m++] = r / unit; dots[m++] = a; dots[m++] = color(c); dots[m++] = soft; };
      const line = (x0, y0, x1, y1, width, c, a = 1) => { const k = color(c), hw = width / 2; if (last && last[0] === x0 && last[1] === y0 && last[2] === hw) pts[n - 1] = 1; else point(x0, y0, hw, a, k, 1); point(x1, y1, hw, a, k, 0); last = [x1, y1, hw]; };
      const path = (list, width, c, a = 1) => { last = null; list.forEach((p, i) => point(p[0], p[1], (p[2] ?? width) / 2, p[3] ?? a, color(p[4] ?? c), i < list.length - 1 ? 1 : 0)); };
      const rgbOf = c => { if (c < 0) { const v = -c - 1; return [v >> 16, (v >> 8) & 255, v & 255]; } const p = c * (palette.length - 1), i = Math.floor(p); return lerpRgb(palette[i], palette[Math.min(i + 1, palette.length - 1)], p - i); };
      /* Texts are kept aside, then drawn together over everything else, in a canvas no larger than they need. */
      const words = [], pen = () => { if (typeof OffscreenCanvas === 'undefined') throw new Error('This browser cannot draw text here'); return ruler ||= new OffscreenCanvas(1, 1).getContext('2d'); }; let ruler = null;
      const fontOf = (size, f) => `${/italic/.test(f) ? 'italic ' : ''}${/light/.test(f) ? 300 : /regular/.test(f) ? 400 : 700} ${size}px ${/mono/.test(f) ? 'ui-monospace, Menlo, Consolas, monospace' : /serif/.test(f) ? 'Georgia, "Times New Roman", serif' : 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'}`;
      const textWidth = (s, size, f = 'bold sans') => { const g = pen(); g.font = fontOf(100, f); return g.measureText(String(s)).width / 100 * size; };
      const text = (s, x, y, size, c = 1, a = 1, align = 'center', f = 'bold sans') => {
        if (![x, y, size].every(Number.isFinite)) throw new Error('ctx.text needs numbers: ctx.text(text, x, y, size, color, alpha, align, font)'); if (words.length >= 5000) throw new Error('Too many texts (limit: 5000)');
        s = String(s); if (!s || !(size > 0) || !(a > 0)) return; const wide = textWidth(s, size, f), left = x - (align === 'left' ? 0 : align === 'right' ? wide : wide / 2);
        if (left - size > w || left + wide + size < 0 || y - size * 1.5 > h || y + size * 1.5 < 0) return; words.push({ s, x: left, y: y + 0.35 * size, size, wide, rgb: rgbOf(color(c)), a: Math.min(a, 1), font: fontOf(size, f) }); };
      const writeWords = () => { if (!words.length) return null; const span = (lo, hi, max) => { const a = clamp(Math.floor(Math.min(...words.map(lo))), 0, max - 1); return [a, clamp(Math.ceil(Math.max(...words.map(hi))), a + 1, max) - a]; };
        const [x, cw] = span(o => o.x - o.size, o => o.x + o.wide + o.size, w), [y, ch] = span(o => o.y - 1.5 * o.size, o => o.y + o.size, h), g = new OffscreenCanvas(cw, ch).getContext('2d', { willReadFrequently: true });
        for (const o of words) { g.font = o.font; g.globalAlpha = o.a; g.fillStyle = rgbToHex(...o.rgb); g.fillText(o.s, o.x - x, o.y - y); }
        return { px: new Uint8Array(g.getImageData(0, 0, cw, ch).data.buffer), at: [x, y, cw, ch] }; };
      /* Reading ctx.ink.data turns strokes drawn so far into pixels, so blurring or editing them works. */
      const flatten = () => { if (cpu) return cpu; cpu = plain(w, h);
        for (let i = 6; i < n; i += 6) if (pts[i + 5]) { const x0 = pts[i] * unit, y0 = pts[i + 1] * unit, x1 = pts[i + 6] * unit, y1 = pts[i + 7] * unit, r = pts[i + 2] * unit, s = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, r))); for (let k = 0; k <= s; k++) disc(cpu, lerp(x0, x1, k / s), lerp(y0, y1, k / s), r, rgbOf(pts[i + 4]), pts[i + 3]); }
        for (let i = 0; i < m; i += 6) disc(cpu, dots[i] * unit, dots[i + 1] * unit, dots[i + 2] * unit, rgbOf(dots[i + 4]), dots[i + 3]);
        n = 6; m = 0; last = null; return cpu; };
      const ink = { w, h, get data() { return flatten().data; } }, baseBuf = { w, h, get data() { return (base ||= plain(w, h)).data; } };
      const gpu = buf => buf === ink && !cpu;
      const ctx = { w, h, unit, time: job.time || 0, duration: job.duration, loopNoise: (x, y, seed = 0, speed = 3) => loopNoise(x, y, seed, speed, job.time || 0), alpha: job.alpha, rng, palette, paletteHex: palette.map(c => rgbToHex(...c)), params, ink, base: baseBuf,
        line, path, dot, text, textWidth, makeBuffer: plain, valueNoise, fbm, boxBlur, lerp, lerpRgb, shade: (c, f) => c.map(v => v * f), hexToRgb, rgbToHex, hslToHex,
        stampCircle: (b, x, y, r, c, a) => gpu(b) ? dot(x, y, r, c, a) : disc(b, x, y, r, c, a),
        stampSegment: (b, x0, y0, x1, y1, r, c, a) => { if (gpu(b)) return line(x0, y0, x1, y1, r * 2, c, a); const s = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / Math.max(1, r))); for (let i = 0; i <= s; i++) disc(b, lerp(x0, x1, i / s), lerp(y0, y1, i / s), r, c, a); },
        compositeOver: (d, s, k = 1) => { const a = d.data, b = s.data; for (let i = 0; i < a.length; i += 4) if (b[i + 3]) blend(a, i, [b[i], b[i + 1], b[i + 2]], clamp(b[i + 3] / 255 * k, 0, 1)); } };
      for (const [name, f] of [['compositeGlow', (d, s) => d + s], ['compositeScreen', (d, s) => d + s - d * s / 255]]) ctx[name] = (d, s, k = 1) => { const a = d.data, b = s.data; for (let i = 0; i < a.length; i += 4) { const e = b[i + 3] / 255 * k; if (e <= 0) continue; for (let c = 0; c < 3; c++) a[i + c] = lerp(a[i + c], Math.min(255, f(a[i + c], b[i + c])), Math.min(e, 1)); a[i + 3] = Math.max(a[i + 3], e * 255); } };
      const draw = new Function(job.code + '\n;if (typeof draw !== "function") throw new Error("Define a function named draw(ctx)"); return draw;')();
      const r = draw(ctx) || {};
      const px = (b, own) => { const d = b && b !== own ? b.data : null; if (!d) return null; if (d.length !== w * h * 4) throw new Error('A returned buffer must be ctx.w × ctx.h'); return new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); };
      const inkPx = px(r.ink, ink) || (cpu && new Uint8Array(cpu.data.buffer)), basePx = px(r.base, baseBuf) || (base && new Uint8Array(base.data.buffer));
      const written = writeWords(), out = { id: job.id, pts: pts.slice(0, n + 6), dots: dots.slice(0, m), ink: inkPx, base: basePx, words: written?.px, wordsAt: written?.at };
      postMessage(out, [out.pts.buffer, out.dots.buffer, ...(inkPx ? [inkPx.buffer] : []), ...(basePx ? [basePx.buffer] : []), ...(written ? [written.px.buffer] : [])]);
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

/* The JavaScript that makes a snippet's sound, or null. In a shader it sits in a comment that starts
   with @sound. Line numbers are kept. */
function soundCode(lang, code) {
  if (lang === 'js') return /^[ \t]*(async\s+)?function\s+sound\s*\(|^[ \t]*(var|let|const)\s+sound\s*=/m.test(code) ? code : null;
  const m = /\/\*\s*@sound\b([\s\S]*?)\*\//.exec(code); return m ? '\n'.repeat(code.slice(0, m.index + m[0].indexOf(m[1])).split('\n').length - 1) + m[1] : null;
}

/* Settings a snippet declares in its comments. Answers { list, controls, start }, or throws with a line number. */
const CODE_CONTROLS = { flows: 'flows', frequency: 'freq', traceLength: 'length', strokeWidth: 'width', warp: 'warp', spread: 'spread', evolve: 'evolve', light: 'light', softness: 'soft', opacity: 'ink' };
const TAKEN = new Set([...Object.keys(CODE_CONTROLS), ...'glow shine grain scanlines scanlineGap blur chroma vignette baseDarkness alpha image pal noise fbm rot hash2 hash3 pcg3 corner slab noiseLoop drifting main uv outColor PI TAU textInk textRatio'.split(' ')]);
/* Words of the shader language itself: refused as names of settings in GLSL only. */
const GLSL_WORDS = new Set(('active asm attribute bool break buffer bvec2 bvec3 bvec4 case cast centroid class coherent common const continue default discard do double dvec2 dvec3 dvec4 else enum extern external false filter fixed flat float for fvec2 fvec3 fvec4 goto half highp hvec2 hvec3 hvec4 if in inline inout input int interface invariant isampler2D ivec2 ivec3 ivec4 layout long lowp mat2 mat3 mat4 mediump namespace noinline noperspective out output partition patch precision public readonly resource restrict return sample sampler2D sampler3D samplerCube short sizeof smooth static struct subroutine superp switch template this true typedef uint uniform union unsigned using uvec2 uvec3 uvec4 varying vec2 vec3 vec4 void volatile while writeonly '
  + 'abs acos acosh all any asin asinh atan atanh ceil clamp cos cosh cross dFdx dFdy degrees determinant distance dot equal exp exp2 faceforward floatBitsToInt floatBitsToUint floor fract fwidth greaterThan greaterThanEqual intBitsToFloat inverse inversesqrt isinf isnan length lessThan lessThanEqual log log2 matrixCompMult max min mix mod modf normalize not notEqual outerProduct pow radians reflect refract round roundEven sign sin sinh smoothstep sqrt step tan tanh texelFetch texture textureGrad textureLod textureOffset textureProj textureSize transpose trunc uintBitsToFloat').split(' '));
function codeSettings(code, lang = 'js') {
  const list = [], keys = new Set(), start = {}; let controls = null;
  code.split('\n').forEach((text, i) => {
    const m = /^\s*\/\/ ?@(slider|toggle|color|text|controls|start)\b(.*)$/.exec(text); if (!m) return; const no = why => { throw new Error(`Line ${i + 1}: ${why}`); };
    if (m[1] === 'start') {
      const parts = m[2].trim().split(/[\s,=:]+/).filter(Boolean); if (!parts.length || parts.length % 2) no('write // @start light 0 opacity 100, a name then a number each time.');
      for (let k = 0; k < parts.length; k += 2) { const key = CODE_CONTROLS[parts[k]], v = parseFloat(parts[k + 1]); if (!key) no(`@start knows ${Object.keys(CODE_CONTROLS).join(', ')}; not "${parts[k]}".`); if (!/^-?[\d.]+[%°]?$/.test(parts[k + 1]) || !Number.isFinite(v)) no(`"${parts[k + 1]}" is not a number.`); start[key] = v; }
      return;
    }
    if (m[1] === 'controls') { controls = m[2].trim().split(/[\s,]+/).filter(Boolean).map(n => CODE_CONTROLS[n] || no(`@controls knows ${Object.keys(CODE_CONTROLS).join(', ')}; not "${n}".`)); return; }
    const d = /^\s+([A-Za-z]\w*)\s+"([^"]+)"\s*(.*)$/.exec(m[2]); if (!d) no(`write // @${m[1]} name "Label" ${{ slider: 'min max default', toggle: 'on', color: '#rrggbb', text: '"First text"' }[m[1]]}`);
    const [, key, name, rest] = d, args = rest.trim().split(/\s+/);
    if (keys.has(key)) no(`"${key}" is declared twice.`); if (TAKEN.has(key) || /^(u[A-Z]|gl_)|__/.test(key) || (lang === 'glsl' && GLSL_WORDS.has(key))) no(`the name "${key}" is reserved by ${TAKEN.has(key) || /^u[A-Z]/.test(key) ? 'the engine' : 'the shader language'}. Use another one here and in the code, for example "my${key.replace(/^(gl)?_+/, '').replace(/_+/g, '_').replace(/^./, c => c.toUpperCase())}".`); if (list.length >= 40) no('at most 40 settings.');
    keys.add(key);
    if (m[1] === 'toggle') { if (!/^(on|off)$/.test(args[0])) no('a toggle starts on or off.'); list.push({ type: 'toggle', key, name, def: args[0] === 'on' }); return; }
    if (m[1] === 'color') { if (!/^#[0-9a-f]{6}$/i.test(args[0])) no('a color is written #rrggbb.'); list.push({ type: 'color', key, name, def: args[0].toLowerCase() }); return; }
    if (m[1] === 'text') { const t = /^"(.*)"$/.exec(rest.trim()); if (!t) no(`the first text goes between quotes: // @text ${key} "${name}" "Hello"`); list.push({ type: 'text', key, name, def: t[1].slice(0, 200) }); return; }
    const [min, max, def] = args.slice(0, 3).map(Number); let [, , , step, unit = ''] = args; if (step && !Number.isFinite(+step)) { unit = step; step = undefined; }
    if (![min, max, def].every(Number.isFinite) || args.length < 3) no('a slider needs three numbers: min max default.'); if (max <= min) no('max must be larger than min.'); if (step !== undefined && !(+step > 0)) no('step must be larger than 0.');
    const auto = 10 ** Math.floor(Math.log10((max - min) / 50)); list.push({ type: 'slider', key, name, def, spec: [name, min, max, step === undefined ? auto : +step, def, unit] });
  });
  return { list, controls, start };
}

const EXAMPLES = [...TUTORIALS,
{ name: 'Title card', lang: 'js', code: `// A title to type. To bring it in or take it away, press the wave next to
// Across, Reveal or Fade, and choose Travel.
// @text words "Title" "LUMEN"
// @text small "Subtitle" "made with light"
// @slider letterSize "Letter size" 20 500 190 1
// @slider across "Across" -100 100 0 1 %
// @slider reveal "Reveal" 0 100 100 1 %
// @slider fade "Fade" 0 100 100 1 %
// @color ink "Text color" #fff3dc
// @controls strokeWidth
function draw(ctx) {
  var p = ctx.params, u = ctx.unit, letters = Array.from(p.words);
  var size = p.letterSize * u, wide = ctx.textWidth(p.words, size);
  if (wide > ctx.w * 0.9) { size *= ctx.w * 0.9 / wide; wide = ctx.w * 0.9; }   // always fits
  var x = ctx.w / 2 + p.across / 100 * ctx.w, y = ctx.h / 2;                    // 100% is one picture away
  var show = Math.max(0, Math.min(1, p.reveal / 100)), alpha = Math.max(0, Math.min(1, p.fade / 100));
  var before = '';
  letters.forEach(function (c, i) {                                             // one letter after the other
    var k = Math.max(0, Math.min(1, show * (letters.length + 2) / 3 - i / 3));
    var left = x - wide / 2 + ctx.textWidth(before, size);
    ctx.text(c, left, y + (1 - k) * size * 0.5, size, p.ink, alpha * k, 'left');
    before += c;
  });
  var half = wide / 2 * show;
  if (half > 0) ctx.line(x - half, y + size * 0.62, x + half, y + size * 0.62, 3 * u * p.strokeWidth, 0.7, alpha);
  ctx.text(p.small, x, y + size * 0.62 + 52 * u, 40 * u, p.ink, 0.8 * alpha * show, 'center', 'regular sans');
}` },
{ name: 'Phyllotaxis', lang: 'js', code: `// Sunflower spiral. Strokes and dots are drawn by the GPU.
function draw(ctx) {
  var n = ctx.params.flows * 12, cx = ctx.w / 2, cy = ctx.h / 2;
  var reach = Math.hypot(cx, cy), twist = 2.39996 + (ctx.rng() - 0.5) * 0.004;
  for (var i = 1; i < n; i++) {
    var t = i / n, r = Math.sqrt(t) * reach, a = i * twist + ctx.time * 6.28318;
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
    var y = ctx.h / 2 + s * d * (Math.sin(t * f[2] + p[2] + ctx.time * 6.28318) + Math.sin(t * f[3] + p[3]));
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

const HELP_SOUND = `<p><b>Sound.</b> Add <code>function sound(ctx)</code>; in a shader, put it in a comment: <code>/* @sound … */</code>. It runs once and places sounds in the loop. Times go from 0 to 1, volumes from 0 to 1, sides from -1 to 1.</p>
<dl><dt>ctx.note(time, pitch, seconds, volume, voice, side)</dt><dd>pitch: 'C4' or hertz. Voices: soft, bell, pluck, pad, bass, drop</dd>
<dt>ctx.noise(time, seconds, volume, tone, side)</dt><dd>a hit when short, a gust when long; tone 0 dull, 1 bright</dd>
<dt>ctx.drone(pitch, volume, voice, side)</dt><dd>sounds during the whole loop; also 'wind', with a brightness in hertz</dd>
<dt>ctx.scale(step, root, name)</dt><dd>a pitch that fits: pentatonic, major, minor, dream, dark, whole</dd>
<dt>ctx.space(amount)</dt><dd>echo of the room, 0 to 1</dd>
<dt>ctx.wave((seconds, time) => value)</dt><dd>your own wave, -1 to 1</dd>
<dt>ctx.paramsAt(time)</dt><dd>the settings at a moment, when sliders are animated</dd></dl>`;
const HELP_SETTINGS = `<p>Your own controls, written as comments anywhere in the code:</p>
<dl><dt>// @slider size "Size" 0 100 40 1 %</dt><dd>min, max, default, then step and unit if you like</dd>
<dt>// @toggle grid "Grid" on</dt><dd></dd><dt>// @color tint "Tint" #ff8800</dt><dd></dd>
<dt>// @text words "Words" "Hello"</dt><dd>a text to type; draw it with ctx.text, or textInk in a shader</dd>
<dt>// @controls flows frequency evolve</dt><dd>shows only these Form sliders</dd>
<dt>// @start light 0 opacity 100</dt><dd>first positions of the Form sliders for this code</dd></dl>`;
const HELP = {
js: `<p>Start with <b>Tutorial: planets</b> in the examples. Define <code>draw(ctx)</code>. It runs in a worker and is stopped after 10 s.</p>
<dl><dt>ctx.w, ctx.h, ctx.unit</dt><dd>size in pixels; pixels per 1/1080 of the short side</dd>
<dt>ctx.rng()</dt><dd>seeded random, 0 to 1</dd>
<dt>ctx.time, ctx.duration</dt><dd>position in the animation loop, 0 to 1; its length in seconds</dd>
<dt>ctx.loopNoise(x, y, seed, speed)</dt><dd>smooth noise 0 to 1 that moves and loops by itself</dd>
<dt>ctx.palette, ctx.paletteHex</dt><dd>[r, g, b] arrays; hex strings</dd>
<dt>ctx.params</dt><dd>flows, frequency, traceLength, strokeWidth, warp, spread, evolve, the effects, and your own settings</dd>
<dt>ctx.line(x0, y0, x1, y1, width, color, alpha)</dt><dd>GPU stroke. A color is [r, g, b], hex, or 0 to 1 along the palette</dd>
<dt>ctx.path([[x, y, width, alpha, color], …])</dt><dd>GPU ribbon</dd>
<dt>ctx.dot(x, y, r, color, alpha, softness)</dt><dd>GPU dot</dd>
<dt>ctx.text(text, x, y, size, color, alpha, align, font)</dt><dd>one line of text, above everything else. align: 'left', 'center', 'right'. font: 'bold sans', 'light serif', 'regular mono'…</dd>
<dt>ctx.textWidth(text, size, font)</dt><dd>its width in pixels</dd>
<dt>ctx.ink.data, ctx.base.data</dt><dd>RGBA pixels: drawing and background</dd>
<dt>function sound(ctx)</dt><dd>optional: the sound of the loop, see below</dd>
<dt>valueNoise, fbm, boxBlur, makeBuffer, stampCircle, stampSegment, compositeOver, lerp, lerpRgb, shade, hexToRgb, rgbToHex, hslToHex</dt><dd>helpers, as in the first Lumen</dd></dl>`,
glsl: `<p>Start with <b>Tutorial: moon pond</b> in the examples. Define <code>vec4 image(vec2 uv, vec2 p)</code>: linear colour and alpha. It runs for every pixel.</p>
<dl><dt>pal(t)</dt><dd>palette colour, t from 0 to 1</dd>
<dt>noise(p), fbm(p, octaves)</dt><dd>seeded noise around 0; accept vec2, and vec3 for noise</dd>
<dt>hash2(p), hash3(p), rot(angle)</dt><dd>random per cell; rotation matrix</dd>
<dt>uFlows, uFreq, uLength, uWidth, uWarp, uSpread, uEvolve</dt><dd>the Form sliders</dd>
<dt>uTime</dt><dd>position in the animation loop, 0 to 1. Use sin(uTime * TAU) for a seamless loop</dd>
<dt>textInk(name, q), textRatio(name)</dt><dd>for a @text: 0 to 1 inside the letters, q centred, letters of size 1; the length of the line for that size</dd>
<dt>uSeed, uSize, PI, TAU</dt><dd>seed values (w is 0 to 1); size in pixels</dd></dl>`
};
