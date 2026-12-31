/* Core: the Blood module (WebAssembly). Renderer: the WebGL2 pipeline.
   ink -> blur -> bloom -> final. A stage runs again only when something it reads has changed. */
const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789Z:.=*+-<>|';

class Core {
  static async load(b64) {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const core = new Core();
    core.x = instance.exports;
    core.x.__wasm_call_ctors?.();
    core.pts = core.dots = null;
    return core;
  }
  alloc(bytes) {
    const p = this.x.blood_alloc(bytes, 16) >>> 0;
    if (!p) throw new Error('Not enough memory for this size');
    return p;
  }
  /* Lends arrays to a Blood function; typed arrays given in `out` are filled from its answer. */
  call(name, ...args) {
    const lent = [], flat = [];
    for (const a of args) {
      if (typeof a === 'number') { flat.push(a); continue; }
      const p = this.alloc(Math.max(a.byteLength, 16));
      lent.push([p, a]); flat.push(p, a.length);
    }
    for (const [p, a] of lent) new Uint8Array(this.x.memory.buffer, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    const r = this.x[name](...flat);
    for (const [p, a] of lent) {
      new Uint8Array(a.buffer, a.byteOffset, a.byteLength).set(new Uint8Array(this.x.memory.buffer, p, a.byteLength));
      this.x.blood_free(p, Math.max(a.byteLength, 16));
    }
    return r;
  }
  seed(text) { return this.call('lumen_seed', new TextEncoder().encode(text)) >>> 0; }
  randomPalette(seed, n) { const out = new Uint8Array(n * 3); this.call('lumen_palette', seed, out); return out; }
  gradient(rgb) { const out = new Float32Array(512 * 4); this.call('lumen_gradient', rgb, out); return out; }
  room(kind, count, bytes = 24) {
    if (this[kind] && this[kind].count >= count) return this[kind];
    if (this[kind]) this.x.blood_free(this[kind].p, this[kind].count * bytes);
    this[kind] = null;
    return (this[kind] = { p: this.alloc(count * bytes), count });
  }
  /* Returns views into WebAssembly memory: upload them before the next call. */
  trace(style, seed, shape) {
    const MAX = 6e6;
    let want = this.pts ? this.pts.count : 200000;
    for (;;) {
      const pts = this.room('pts', want), dots = this.room('dots', 260000), glyphs = this.room('glyphs', 250000, 32);
      const sp = this.alloc(80);
      new Float32Array(this.x.memory.buffer, sp, shape.length).set(shape);
      this.x.lumen_trace(style, seed, sp, shape.length, pts.p, pts.count * 6, dots.p, dots.count * 6, glyphs.p, glyphs.count * 8, sp + 64, 3);
      const [n, m, g] = new Uint32Array(this.x.memory.buffer, sp + 64, 3);
      this.x.blood_free(sp, 80);
      if (n >= pts.count && want < MAX) { want = Math.min(want * 3, MAX); continue; }
      return {
        pts: new Float32Array(this.x.memory.buffer, pts.p, n * 6), dots: new Float32Array(this.x.memory.buffer, dots.p, m * 6), glyphs: new Float32Array(this.x.memory.buffer, glyphs.p, g * 8),
        full: n >= pts.count || g >= glyphs.count
      };
    }
  }
  crc(bytes) { return this.call('lumen_crc32', 0, bytes) >>> 0; }
  /* Plays a list of sounds into a loop, on top of `wave` if there is one. */
  synth(events, space, length, wave) {
    const f = this.x, bytes = length * 4, l = this.alloc(bytes), r = this.alloc(bytes), e = this.alloc(Math.max(events.byteLength, 16)), view = p => new Float32Array(f.memory.buffer, p, length);
    try { view(l).fill(0); view(r).fill(0); if (wave) { view(l).set(wave[0]); view(r).set(wave[1]); } new Float32Array(f.memory.buffer, e, events.length).set(events); f.lumen_synth(e, events.length, 48000, space, l, length, r, length); return [view(l).slice(), view(r).slice()]; }
    finally { f.blood_free(l, bytes); f.blood_free(r, bytes); f.blood_free(e, Math.max(events.byteLength, 16)); }
  }
  /* One channel of sound through the worn tape. */
  tapeSound(src, ctl, sfx, wear, crackle, seed, channel) {
    const f = this.x, bytes = src.byteLength, a = this.alloc(bytes), b = this.alloc(bytes), c = this.alloc(ctl.byteLength);
    try { new Float32Array(f.memory.buffer, a, src.length).set(src); new Float32Array(f.memory.buffer, c, ctl.length).set(ctl); f.lumen_tape_sound(a, src.length, c, ctl.length, 48000, sfx, wear, crackle, seed, channel, b, src.length); return new Float32Array(f.memory.buffer, b, src.length).slice(); }
    finally { f.blood_free(a, bytes); f.blood_free(b, bytes); f.blood_free(c, ctl.byteLength); }
  }
  /* The part of an MP4 before its frames. */
  mp4Head(info, frames, codec, sound, groups) {
    const n = frames.length, out = new Uint8Array(8192 + codec.length + n * 24 + (sound ? sound.packets.length * 4 + groups.length * 16 : 0));
    const size = this.call('lumen_mp4_head', Uint32Array.from(info), Uint32Array.from(frames, f => f.data.length), Uint8Array.from(frames, f => f.key ? 1 : 0), Uint32Array.from(frames, f => f.at), codec, Uint32Array.from(sound?.info || []), Uint32Array.from(sound?.packets || [], p => p.length), Uint32Array.from(groups || []), sound?.voice || new Uint8Array(0), out) >>> 0;
    if (!size) throw new Error('The video is too large for one MP4 file (4 GB)');
    return out.slice(0, size);
  }
  async png(rgba, w, h, opaque) {
    const ch = opaque ? 3 : 4, size = (w * ch + 1) * h;
    const src = this.alloc(rgba.length), dst = this.alloc(size);
    let rows;
    try {
      new Uint8Array(this.x.memory.buffer, src, rgba.length).set(rgba);
      if (this.x.lumen_png_rows(src, rgba.length, w, h, ch, dst, size) >>> 0 !== size) throw new Error('PNG encoding failed');
      rows = new Uint8Array(this.x.memory.buffer, dst, size).slice();
    } finally { this.x.blood_free(src, rgba.length); this.x.blood_free(dst, size); }
    const z = new Uint8Array(await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    const chunk = (type, data) => {
      const c = new Uint8Array(data.length + 12), v = new DataView(c.buffer);
      v.setUint32(0, data.length); c.set(new TextEncoder().encode(type), 4); c.set(data, 8);
      v.setUint32(data.length + 8, this.call('lumen_crc32', 0, c.slice(4, data.length + 8)) >>> 0);
      return c;
    };
    const head = new Uint8Array(13), v = new DataView(head.buffer);
    v.setUint32(0, w); v.setUint32(4, h); head[8] = 8; head[9] = opaque ? 2 : 6;
    return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('sRGB', new Uint8Array([0])), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
  }
}

class Renderer {
  constructor(canvas, core) {
    this.canvas = canvas; this.core = core;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser does not support WebGL 2.');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This GPU cannot draw to floating-point textures.');
    gl.getExtension('EXT_float_blend');
    this.maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 16384);
    this.programs = {}; this.sets = {};
    this.empty = gl.createVertexArray();
    this.lut = this.texture(512, 1, gl.RGBA16F);
    this.strokes = this.vao([[0, 2, 0], [1, 1, 20], [2, 4, 24], [3, 2, 40], [4, 4, 48], [5, 2, 64], [6, 2, 72]]);
    this.dots = this.vao([[0, 4, 0], [1, 2, 16]]); this.glyphs = this.vao([[0, 4, 0], [1, 4, 16]], 32);
    this.setGlyphs('');
  }
  /* Draws the characters of the Matrix style into an atlas. Empty text = the film's mirrored kana. */
  setGlyphs(text) {
    if (text === this.glyphText) return; this.glyphText = text;
    const own = [...new Intl.Segmenter().segment(text)].map(s => s.segment).filter(c => c.trim()), list = (own.length ? own : [...KANA]).slice(0, 128);
    const c = new OffscreenCanvas(2048, 1024), g = c.getContext('2d'), gl = this.gl;
    g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    list.forEach((ch, i) => { g.font = '600 104px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", "Noto Sans JP", ui-monospace, Menlo, Consolas, monospace'; const w = g.measureText(ch).width; g.save(); g.translate((i % 16) * 128 + 64, (i >> 4) * 128 + 68); if (w > 112) g.scale(112 / w, 112 / w); g.fillText(ch, 0, 0); g.restore(); });
    if (this.atlas) gl.deleteTexture(this.atlas); this.atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texStorage2D(gl.TEXTURE_2D, 5, gl.R8, 2048, 1024);
    const px = g.getImageData(0, 0, 2048, 1024).data, one = new Uint8Array(2048 * 1024); for (let i = 0; i < one.length; i++) one[i] = px[i * 4];
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2048, 1024, gl.RED, gl.UNSIGNED_BYTE, one); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.glyphCount = list.length; this.glyphMirror = own.length ? 1 : -1;
  }
  vao(attrs, stride = 24) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (const [loc, n, off] of attrs) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, n: 0, each: stride / 4 };
  }
  fill(v, data) {
    const gl = this.gl; v.n = data.length / v.each;
    gl.bindBuffer(gl.ARRAY_BUFFER, v.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  }
  texture(w, h, format) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  target(w, h, format = this.gl.RGBA16F) {
    const gl = this.gl, tex = this.texture(w, h, format), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`The GPU cannot allocate ${w} × ${h}.`);
    return { tex, fbo, w, h };
  }
  compile(vs, fs) {
    const gl = this.gl, p = gl.createProgram(), sh = [];
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); sh.push(s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = sh.map(s => gl.getShaderInfoLog(s) || '').join('') || gl.getProgramInfoLog(p) || 'Shader error';
      sh.forEach(s => gl.deleteShader(s)); gl.deleteProgram(p);
      throw new Error(log.replace(/\0/g, '').trim());
    }
    sh.forEach(s => gl.deleteShader(s));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
    return { p, u };
  }
  program(key, vs, fs) { return this.programs[key] ||= this.compile(vs(), fs()); }
  /* Checks a custom shader and keeps it ready; throws with the compiler's message. */
  setCustomShader(code, settings) {
    const next = this.compile(GLSL.quad, GLSL.userField(code, settings));
    if (this.programs.user) this.gl.deleteProgram(this.programs.user.p);
    this.programs.user = next; this.userCode = code; this.userTypes = Object.fromEntries(settings.map(s => [s.key, s.type]));
    for (const t of Object.values(this.words || {})) this.gl.deleteTexture(t.tex); this.words = {};
  }
  /* A text setting of a shader as a texture: letters white on black, on one line. Drawn again only when it changes. */
  wordTexture(name, text) {
    const gl = this.gl, was = this.words[name]; if (was?.text === text) return was.tex; if (was) gl.deleteTexture(was.tex);
    const c = new OffscreenCanvas(8, 8), g = c.getContext('2d'), font = px => `700 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.font = font(100); const wide = g.measureText(text).width / 100, px = Math.min(400, Math.floor(Math.min(4096, this.maxSize) / (wide + 0.5)));
    c.width = Math.max(1, Math.round((wide + 0.5) * px)); c.height = Math.round(1.5 * px); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.font = font(px); g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(text, c.width / 2, c.height / 2 + 0.35 * px);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.words[name] = { text, tex }; return tex;
  }
  use(prog, values) {
    const gl = this.gl; gl.useProgram(prog.p); let unit = 0;
    for (const k in values) {
      const u = prog.u[k]; if (!u) continue; const v = values[k];
      if (u.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.at, unit++); }
      else if (u.type === gl.BOOL) gl.uniform1i(u.at, v ? 1 : 0);
      else if (u.type === gl.INT) gl.uniform1i(u.at, v);
      else if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, v);
    }
  }
  pass(prog, values, dst, w = dst.w, h = dst.h) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fbo : null); gl.viewport(0, 0, w, h);
    this.use(prog, values); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /* The textures for one picture size. */
  set(name, w, h) {
    let s = this.sets[name];
    if (s && s.w === w && s.h === h) return s;
    if (s) this.drop(name);
    s = this.sets[name] = { w, h, all: [], keys: {} };
    s.make = (tw, th, f) => { const t = this.target(Math.max(tw, 1), Math.max(th, 1), f); s.all.push(t); return t; };
    s.ink = s.make(w, h); s.down = []; s.up = []; s.soft = {};
    for (let i = 0, x = w, y = h; i < 11 && Math.min(x, y) > 4; i++) { x = Math.ceil(x / 2); y = Math.ceil(y / 2); s.down.push(s.make(x, y)); s.up.push(s.make(x, y)); }
    return s;
  }
  drop(name) {
    const s = this.sets[name]; if (!s) return;
    for (const t of s.all) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fbo); }
    for (const k of ['baseTex', 'inkTex', 'wordTex']) if (s[k]) this.gl.deleteTexture(s[k]);
    delete this.sets[name];
  }
  setPalette(rgb) {
    const key = rgb.join(); if (key === this.lutKey) return; this.lutKey = key;
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.lut);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RGBA, gl.FLOAT, this.core.gradient(rgb));
  }
  picture(set, slot, data, [x, y, w, h] = [0, 0, set.w, set.h]) {
    const gl = this.gl;
    if (set[slot]) { gl.deleteTexture(set[slot]); set[slot] = null; }
    if (!data) return;
    set[slot] = this.texture(set.w, set.h, gl.SRGB8_ALPHA8);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }
  drawStrokes(set, dst, scale, scene) {
    const gl = this.gl, f = scene.form;
    const common = { uLut: this.lut, uSize: [set.w, set.h], uScale: scale, uLight: f.light / 100, uSoft: f.soft / 100, uInk: f.ink / 100 };
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.viewport(0, 0, set.w, set.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.strokes.n > 3) { this.use(this.program('stroke', () => GLSL.strokeVS, () => GLSL.strokeFS), common); gl.bindVertexArray(this.strokes.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.strokes.n - 3); }
    if (this.dots.n) { this.use(this.program('dot', () => GLSL.dotVS, () => GLSL.dotFS), common); gl.bindVertexArray(this.dots.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.dots.n); }
    if (this.glyphs.n) { this.use(this.program('glyph', () => GLSL.glyphVS, () => GLSL.glyphFS), { ...common, uAtlas: this.atlas, uCount: this.glyphCount, uMirror: this.glyphMirror }); gl.bindVertexArray(this.glyphs.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.glyphs.n); }
    gl.disable(gl.BLEND);
  }
  /* scene: { style, kind, trace, seed, palette, form, fx, alpha, custom, time, drift, loop, frame }. Draws into `out` (null = the page). */
  render(name, w, h, scene, out = null, premul = true) {
    const gl = this.gl, set = this.set(name, w, h), keys = set.keys, { fx, tape, lens } = scene, worn = tape || lens;
    if (worn) scene = { ...scene, ...scene.foot };
    const f = scene.form, dst = worn ? set.foot ||= set.make(w, h) : set.ink;
    const short = Math.min(w, h), scale = short / 1080;
    this.setPalette(scene.palette);
    const seed4 = [scene.seed & 255, (scene.seed >>> 8) & 255, (scene.seed >>> 16) & 255, scene.seed >>> 24].map((v, i) => i < 3 ? v / 2.56 : v / 256);
    const js = scene.kind === 'custom' && scene.custom?.data, { drift = 0, loop = 0, time = 0, frame = 0 } = scene;
    const inkKey = JSON.stringify([scene.kind, scene.style, scene.seed, f, this.lutKey, js ? scene.custom.id : 0, scene.kind === 'custom' ? [this.userCode, time, scene.my] : 0, drift, loop, scene.road || 0, scene.media ? [scene.media.item.stamp, scene.media.item.frame, scene.media.fit, scene.media.view] : 0, scene.trace === 5 || scene.under?.trace === 5 ? this.glyphText : 0, !!worn, ...(scene.kind === 'faces' ? [scene.under || 0, scene.cast?.key || 0] : [])]);
    if (keys.ink !== inkKey) {
      if (scene.kind === 'faces') {
        if (scene.under) this.footage(set, { ...scene, ...scene.under }, dst, scale, seed4, null); else { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        if (scene.cast) this.people(scene.cast, dst, w, h);
      } else this.footage(set, scene, dst, scale, seed4, js);
      keys.ink = inkKey; keys.blur = null; keys.tape = null;
    }
    if (lens) {
      const key = JSON.stringify(lens);
      if (keys.tape !== key) { drawLens(this, set, dst, { ...lens, viewed: !scene.media && String(lens.lView) !== '1,0,0,0' }, scale, seed4); keys.tape = key; keys.blur = null; }
    }
    if (tape) {
      const osdKey = JSON.stringify([w / h, tape.text, tape.size]), tapeKey = osdKey + JSON.stringify(tape.motion);
      if (keys.tape !== tapeKey) {
        if (this.osdKey !== osdKey) {
          const px = drawTapeText(this.osdCanvas ||= document.createElement('canvas'), w, h, tape.text, tape.size); if (this.osd) gl.deleteTexture(this.osd);
          this.osd = this.texture(px.width, px.height, gl.SRGB8_ALPHA8); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, px.width, px.height, gl.RGBA, gl.UNSIGNED_BYTE, px.data); this.osdKey = osdKey;
        }
        this.pass(this.program('tape', () => GLSL.quad, GLSL.tape), { uFoot: dst.tex, uOsd: this.osd, uSize: [w, h], uSeed: seed4, ...tape.motion }, set.ink);
        keys.tape = tapeKey; keys.blur = null;
      }
    }
    const sigma = Math.max(fx.blur, 0) * scale, blurKey = String(sigma);
    if (keys.blur !== blurKey) { set.view = sigma > 0.15 ? this.blur(set, sigma) : set.ink; keys.blur = blurKey; keys.bloom = null; }
    const bloomKey = fx.glow ? String(fx.glowSize) : 'off';
    if (keys.bloom !== bloomKey) { if (fx.glow) this.bloom(set, scale, fx.glowSize); keys.bloom = bloomKey; }
    this.pass(this.program('final', () => GLSL.quad, () => GLSL.final), {
      uInk: set.view.tex, uBloom: set.up[0].tex, uBase: js && set.baseTex ? set.baseTex : this.lut, uLut: this.lut, uHasBase: !!(js && set.baseTex),
      uSize: [w, h], uScale: scale, uSeed: seed4, uAlpha: scene.alpha, uPremul: premul, uFrame: frame,
      uGlow: fx.glow / 100 * 1.6, uShine: fx.shine / 100, uShineAngle: fx.shineAngle, uExposure: fx.exposure, uContrast: fx.contrast / 100, uSaturation: fx.saturation / 100, uHue: fx.hue,
      uChroma: fx.chroma, uVignette: fx.vignette / 100, uCurve: fx.curve / 100, uGrain: fx.grain / 100, uGrainSize: Math.max(fx.grainSize, 0.1), uGrainColor: fx.grainColor / 100,
      uScan: fx.scan / 100, uScanGap: fx.scanGap, uPhosphor: fx.phosphor / 100, uBack: fx.back / 100, uBackAngle: fx.backAngle
    }, out, w, h);
  }
  /* Draws one style, or the visitor's photo or video, before any effect. */
  footage(set, scene, dst, scale, seed4, js) {
    const gl = this.gl, { w, h } = set, short = Math.min(w, h), f = scene.form, { drift = 0, loop = 0, time = 0 } = scene;
    if (scene.kind === 'media') {
      const m = scene.media.item, key = m.stamp + ':' + m.frame;
      if (this.mediaKey !== key) {
        if (!this.media || this.mediaSize !== m.w + 'x' + m.h) {
          if (this.media) gl.deleteTexture(this.media); this.media = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.media); this.mediaSize = m.w + 'x' + m.h;
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        }
        gl.bindTexture(gl.TEXTURE_2D, this.media); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, m.source); gl.generateMipmap(gl.TEXTURE_2D); this.mediaKey = key;
      }
      this.pass(this.program('media', () => GLSL.quad, GLSL.media), { uMedia: this.media, uSize: [w, h], uFrame: [m.w, m.h], uFit: scene.media.fit === 'fit', uView: scene.media.view || [0, 0, 0, 0] }, dst);
    } else if (scene.kind === 'trace' || js) {
      const traceKey = js ? 'js' + scene.custom.id : JSON.stringify([scene.style, scene.seed, w / short, h / short, f.flows, f.freq, f.length, f.width, f.warp, f.spread, f.evolve, f.pulse, f.bursts, drift, loop]);
      if (this.traceKey !== traceKey) {
        let g;
        if (js) g = scene.custom.data;
        else g = this.core.trace(scene.trace, scene.seed, [w / scale, h / scale, f.flows, f.freq, f.length, f.width, f.warp / 100, f.spread / 100, f.evolve, drift, loop, f.pulse / 100, f.bursts]);
        this.fill(this.strokes, g.pts); this.fill(this.dots, g.dots); this.fill(this.glyphs, g.glyphs || new Float32Array(0)); this.traceKey = traceKey; this.full = !!g.full;
      }
      if (js && set.jsId !== scene.custom.id) { this.picture(set, 'baseTex', js.base); this.picture(set, 'inkTex', js.ink); this.picture(set, 'wordTex', js.words, js.wordsAt); set.jsId = scene.custom.id; }
      if (js && set.inkTex) this.pass(this.program('picture', () => GLSL.quad, () => GLSL.picture), { uTex: set.inkTex }, dst);
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      this.drawStrokes(set, dst, scale, scene);
      if (js && set.wordTex) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.pass(this.program('picture', () => GLSL.quad, () => GLSL.picture), { uTex: set.wordTex }, dst); gl.disable(gl.BLEND); }
    } else {
      const user = scene.kind === 'custom' && this.programs.user;
      const body = FIELDS[scene.kind === 'custom' ? 'blank' : scene.style];
      if (scene.road) {
        const key = JSON.stringify([scene.road.title, scene.road.colors]);
        if (this.titleKey !== key) {
          const px = drawTitle(this.titleCanvas ||= document.createElement('canvas'), scene.road.title, scene.road.colors); if (this.title) gl.deleteTexture(this.title); this.titleKey = key; this.titleRatio = px ? px.width / px.height : 0;
          this.title = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.title); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, px || new ImageData(1, 1)); gl.generateMipmap(gl.TEXTURE_2D);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        }
      }
      const prog = user || this.program('field:' + scene.style, () => GLSL.quad, () => GLSL.field(body));
      const mine = {}; if (user) for (const [k, v] of Object.entries(scene.my || {})) mine[k] = this.userTypes[k] === 'text' ? this.wordTexture(k, v) : typeof v === 'string' ? [1, 3, 5].map(i => { const c = parseInt(v.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) : v;
      this.pass(prog, { ...mine, uLut: this.lut, uSize: [w, h], uSeed: seed4, uFlows: f.flows, uFreq: f.freq, uLength: f.length, uWidth: f.width, uWarp: f.warp / 100, uSpread: f.spread / 100, uBaseZ: f.evolve, uDrift: drift, uLoop: loop, uTime: time, uSoft: f.soft / 100, ...(scene.road ? { uTitle: this.title, uTitleRatio: this.titleRatio, ...scene.road.motion } : {}) }, dst);
    }
  }
  /* Lays the characters of the Faces style, drawn on a canvas, over what is already there. */
  people(cast, dst, w, h) {
    const gl = this.gl, c = cast.draw(this.castCanvas ||= document.createElement('canvas'), w, h);
    if (this.castSize !== w + 'x' + h) { if (this.castTex) gl.deleteTexture(this.castTex); this.castTex = this.texture(w, h, gl.SRGB8_ALPHA8); this.castSize = w + 'x' + h; }
    gl.bindTexture(gl.TEXTURE_2D, this.castTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.pass(this.program('picture', () => GLSL.quad, () => GLSL.picture), { uTex: this.castTex }, dst); gl.disable(gl.BLEND);
  }
  blur(set, sigma) {
    const down = this.program('down', () => GLSL.quad, () => GLSL.down), gauss = this.program('gauss', () => GLSL.quad, () => GLSL.gauss);
    let src = set.ink, level = 0;
    const at = i => set.soft[i] ||= [set.make(Math.ceil(set.w / 2 ** i), Math.ceil(set.h / 2 ** i)), set.make(Math.ceil(set.w / 2 ** i), Math.ceil(set.h / 2 ** i))];
    while (sigma > 5 && Math.min(set.w, set.h) / 2 ** (level + 1) > 8) { level++; const [a] = at(level); this.pass(down, { uTex: src.tex }, a); src = a; sigma /= 2; }
    sigma = Math.min(sigma, 40);
    const [a, b] = at(level);
    this.pass(gauss, { uTex: src.tex, uDir: [1 / src.w, 0], uSigma: sigma }, b);
    this.pass(gauss, { uTex: b.tex, uDir: [0, 1 / src.h], uSigma: sigma }, a);
    return a;
  }
  /* A pyramid of blurs, weighted around the chosen radius so the halo is the same at any resolution. */
  bloom(set, scale, size) {
    const down = this.program('down', () => GLSL.quad, () => GLSL.down), up = this.program('up', () => GLSL.quad, () => GLSL.up);
    const n = set.down.length, mid = Math.log2(Math.max(size, 1) * scale);
    let src = set.view;
    for (const d of set.down) { this.pass(down, { uTex: src.tex }, d); src = d; }
    const w = set.down.map((_, i) => Math.exp(-((i + 1 - mid) ** 2) / 4.5) + 1e-4), sum = w.reduce((a, b) => a + b);
    let low = set.down[n - 1], k = w[n - 1] / sum;
    for (let i = n - 2; i >= 0; i--) { this.pass(up, { uTex: set.down[i].tex, uLow: low.tex, uA: w[i] / sum, uB: k }, set.up[i]); low = set.up[i]; k = 1; }
  }
  /* Straight-alpha bytes, bottom row first. */
  pixels(name, w, h, scene) {
    const gl = this.gl, out = this.target(w, h, gl.RGBA8), data = new Uint8Array(w * h * 4);
    try { this.render(name, w, h, scene, out, false); gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data); }
    finally { gl.deleteTexture(out.tex); gl.deleteFramebuffer(out.fbo); }
    return data;
  }
  /* Resolves with the milliseconds until the GPU has finished what was sent. */
  done(since) {
    const gl = this.gl, sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    return new Promise(ok => { const ch = new MessageChannel(); let n = 0;
      ch.port1.onmessage = () => { const s = gl.clientWaitSync(sync, 0, 0);
        if (s === gl.TIMEOUT_EXPIRED && n++ < 20000) return ch.port2.postMessage(0); gl.deleteSync(sync); ch.port1.close(); ok(performance.now() - since); };
      ch.port2.postMessage(0); });
  }
}
