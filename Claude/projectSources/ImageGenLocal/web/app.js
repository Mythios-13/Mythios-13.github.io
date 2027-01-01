'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* key: [label, min, max, step, default, unit]. Typed values may go past min and max. */
const FORM = {
  flows: ['Count', 1, 600, 1, 220], bursts: ['Explosions', 0, 40, 1, 7],
  glitch: ['Glitches', 0, 100, 1, 55, '%'], pace: ['Glitch speed', 0, 200, 1, 30, '%'], sfx: ['Audio glitch', 0, 150, 1, 70, '%'], crackle: ['Audio crackle', 0, 150, 1, 25, '%'], hiss: ['Audio wear', 0, 150, 1, 35, '%'], track: ['Tracking', 0, 100, 1, 45, '%'], jitter: ['Line jitter', 0, 100, 1, 30, '%'], bleed: ['Color bleed', 0, 100, 1, 50, '%'], wear: ['Tape noise', 0, 100, 1, 35, '%'],
  head: ['Bottom tear', 0, 100, 1, 45, '%'], faded: ['Faded color', 0, 100, 1, 30, '%'], shake: ['Hand shake', 0, 100, 1, 25, '%'], osd: ['Text size', 30, 250, 1, 100, '%'],
  speed: ['Speed', 0, 30, 0.5, 6], horizon: ['Horizon', 10, 90, 1, 60, '%'], sun: ['Sun size', 0, 250, 1, 100, '%'], stripes: ['Sun stripes', 0, 24, 1, 8], peaks: ['Mountains', 0, 250, 1, 100, '%'],
  rocks: ['Rocks', 0, 100, 1, 70, '%'], rockSize: ['Rock size', 10, 300, 1, 100, '%'], road: ['Road width', 0, 300, 1, 100, '%'], titleSize: ['Title size', 10, 300, 1, 100, '%'], titleY: ['Title height', 0, 100, 1, 30, '%'],
  car: ['Car', 0, 200, 1, 0, '%'], palms: ['Palm trees', 0, 100, 1, 0, '%'], city: ['City', 0, 200, 1, 0, '%'], bends: ['Road bends', 0, 100, 1, 0, '%'], mirror: ['Reflections', 0, 100, 1, 0, '%'],
  freq: ['Frequency', 0.1, 8, 0.05, 2], length: ['Length', 10, 800, 5, 240], width: ['Width', 0.2, 20, 0.1, 2],
  warp: ['Turbulence', 0, 300, 1, 100, '%'], spread: ['Variation', 0, 300, 1, 100, '%'], evolve: ['Evolve', 0, 10, 0.01, 0],
  light: ['Light mix', 0, 100, 1, 60, '%'], soft: ['Softness', 0, 100, 1, 30, '%'], ink: ['Opacity', 0, 200, 1, 80, '%'],
  pulse: ['Light pulses', 0, 100, 1, 0, '%'],
  ...LENS_FORM
};
const FX = {
  Light: { glow: ['Glow', 0, 200, 1, 45, '%'], glowSize: ['Glow size', 2, 400, 1, 60], shine: ['Shine', 0, 100, 1, 0, '%'], shineAngle: ['Shine angle', -180, 180, 1, 35, '°'], back: ['Backdrop', 0, 100, 1, 26, '%'], backAngle: ['Direction', -180, 180, 1, 40, '°'] },
  Color: { exposure: ['Exposure', -3, 3, 0.05, 0], contrast: ['Contrast', -100, 100, 1, 0, '%'], saturation: ['Saturation', -100, 100, 1, 0, '%'], hue: ['Hue shift', -180, 180, 1, 0, '°'] },
  Lens: { blur: ['Blur', 0, 60, 0.5, 0], chroma: ['Aberration', 0, 40, 0.5, 0], vignette: ['Vignette', 0, 100, 1, 20, '%'], curve: ['Curvature', 0, 100, 1, 0, '%'] },
  Texture: { grain: ['Grain', 0, 60, 0.5, 4, '%'], grainSize: ['Grain size', 1, 12, 0.1, 1], grainColor: ['Grain color', 0, 100, 1, 0, '%'], scan: ['Scanlines', 0, 100, 1, 0, '%'], scanGap: ['Line spacing', 2, 24, 0.5, 5], phosphor: ['CRT mask', 0, 100, 1, 0, '%'] }
};
const FX_FLAT = Object.assign({}, ...Object.values(FX));
const defaults = spec => Object.fromEntries(Object.entries(spec).map(([k, s]) => [k, s[4]]));
const S = ['flows', 'freq', 'length', 'width', 'warp', 'spread', 'evolve', 'light', 'soft', 'ink', 'pulse'];
const STYLES = [
  { id: 'flow', name: 'Flow', kind: 'trace', trace: 0, use: S, form: { flows: 420, width: 2.4, length: 260, freq: 1.6 } },
  { id: 'silk', name: 'Silk', kind: 'trace', trace: 1, use: S, form: { flows: 380, width: 1.1, ink: 42, light: 85, soft: 0, freq: 2.2, warp: 130 } },
  { id: 'waves', name: 'Waves', kind: 'field', use: ['freq', 'warp', 'spread', 'evolve'], form: { freq: 1.1 } },
  { id: 'veil', name: 'Veil', kind: 'field', use: ['flows', 'freq', 'warp', 'spread', 'evolve'], names: { flows: 'Points' }, form: { flows: 6, freq: 1.2 } },
  { id: 'marble', name: 'Marble', kind: 'field', use: ['freq', 'warp', 'spread', 'evolve'], form: { freq: 2 } },
  { id: 'nebula', name: 'Nebula', kind: 'field', use: ['flows', 'freq', 'warp', 'spread', 'evolve'], names: { flows: 'Stars', spread: 'Density' }, form: { flows: 180, freq: 1.4 } },
  { id: 'layers', name: 'Layers', kind: 'field', use: ['flows', 'freq', 'warp', 'spread', 'evolve'], names: { flows: 'Layers' }, form: { flows: 7, freq: 1.5 } },
  { id: 'contours', name: 'Contours', kind: 'field', use: ['flows', 'freq', 'width', 'warp', 'spread', 'evolve', 'soft'], names: { flows: 'Levels', soft: 'Fill' }, form: { flows: 90, freq: 1.5, width: 1.6 } },
  { id: 'cells', name: 'Cells', kind: 'field', use: ['freq', 'width', 'warp', 'spread', 'evolve'], names: { width: 'Gap' }, form: { freq: 2.2, width: 3 } },
  { id: 'orbits', name: 'Orbits', kind: 'trace', trace: 2, use: S, form: { flows: 260, width: 2.6, soft: 20 } },
  { id: 'beams', name: 'Beams', kind: 'trace', trace: 3, use: S, form: { flows: 150, width: 7, spread: 160, soft: 70, light: 85, ink: 70 } },
  { id: 'matrix', name: 'Matrix', kind: 'trace', trace: 5, use: ['flows', 'bursts', 'warp', 'freq', 'length', 'width', 'spread', 'evolve', 'light', 'ink'], names: { flows: 'Streams', warp: 'Blast size', freq: 'Flicker', width: 'Character size', spread: 'Depth' }, form: { flows: 230, width: 2.6, length: 250, freq: 2, light: 40, ink: 100 }, palette: 'Matrix' },
  { id: 'rain', name: 'Rain', kind: 'trace', trace: 4, use: S.filter(k => k !== 'pulse'), form: { flows: 260, width: 3, length: 160, light: 80 } },
  { id: 'outrun', name: 'Outrun', kind: 'field', use: ['speed', 'horizon', 'sun', 'stripes', 'peaks', 'rocks', 'rockSize', 'road', 'car', 'palms', 'city', 'bends', 'mirror', 'titleSize', 'titleY', 'width', 'flows'], names: { flows: 'Stars', width: 'Line width' }, form: { flows: 180, width: 1.6 }, palette: 'Outrun' },
  { id: 'camcorder', name: 'Camcorder', kind: 'tape', use: ['glitch', 'pace', 'sfx', 'crackle', 'hiss', 'track', 'jitter', 'bleed', 'wear', 'head', 'faded', 'shake', 'osd', 'evolve'], form: {} },
  { id: 'lens', name: 'Lens', kind: 'lens', use: [...Object.keys(LENS_FORM), 'evolve'], form: lensLook('Anamorphic').values },
  { id: 'faces', name: 'Faces', kind: 'faces', use: ['evolve'], form: {} },
  { id: 'blank', name: 'Effects only', kind: 'field', use: [], form: {} },
  { id: 'custom', name: 'Custom', kind: 'custom', use: S, form: {} }
];
const styleOf = id => STYLES.find(s => s.id === id) || STYLES[0];
const PRESETS = [
  ['Ink and paper', '1a1a1f f1ebdd'], ['Signal', '10131f ff4b2b'], ['Lagoon', '04293a 2ec4b6'],
  ['Outrun', '12022f 5a108f c2188f ff2e88 ff8a3c ffe27a'], ['Matrix', '021a0a 0b7a34 2bea6a d2ffd9'], ['Ember', '1b0b14 d7263d ffb35c'], ['Moss', '10201a 4d8b5b d9e5a7'], ['Dusk', '1d1a3f a14a8c ffb199'],
  ['Ocean deep', '03045e 0077b6 00b4d8 90e0ef'], ['Desert rose', '590d22 bc4749 f08080 ffe8d6'], ['Acid rain', '003049 d62828 fcbf49 eae2b7'],
  ['Golden hour', '3d1d2e c1440e f08a24 ffd166 fff3b0'], ['Aurora', '0b1f3a 0f6e6e 35c69a a8e063 f7fff7'], ['Neon', '1b0f3b 9b5de5 f15bb5 00bbf9 00f5d4'],
  ['Ultraviolet', '240046 5a189a 7b2cbf 9d4edd c77dff e0aaff'], ['Reef', '012a4a 01607a 2a9d8f 8ecf9d ffb27a ff6f59'], ['Orchard', '2b1a12 6a2e1f b5472f e08e45 9fae5b f0e2b6'],
  ['Iris', '10102b 28306f 4c5fc4 8f8ff0 d79be8 ffb8c9 fff0dc'], ['Prism', '2d1160 6a2fb5 d0338f ff5a5f ff9f43 ffe066 e9ffd9'], ['Spectrum', '2b2d8f 1f7fd1 12b5a6 5cc954 d8d63a f7a531 ee5340 b12a74']
].map(([name, c]) => ({ name, colors: c.split(' ').map(x => '#' + x) }));
const presetColors = name => PRESETS.find(p => p.name === name).colors.slice();
const RATIOS = [[16, 9], [9, 16], [4, 3], [3, 4], [3, 2], [2, 3], [1, 1], [21, 9], [32, 9], [9, 19.5]];

const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lumen2.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lumen2.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
/* A style's first slider positions; custom code can choose its own with @start. */
const formOf = s => ({ ...defaults(FORM), ...s.form, ...(s.kind === 'custom' ? declared().start : {}) });
/* The Faces style. `back`: own, shapes, none, or another style. `cast`: the choices made for each person, in the order of the album. */
const FACES = { look: 'flat', back: 'own', frame: 'portrait', only: false, four: false, dots: false, who: -1, cast: [], file: '' };
const fresh = () => ({ size: { ratio: 0, mp: 2, w: 1920, h: 1080 }, style: 'flow', forms: {}, fx: defaults(FX_FLAT), palette: presetColors('Reef'), seed: 'lumen', alpha: false, custom: { name: EXAMPLES[0].name, lang: 'js', code: EXAMPLES[0].code }, chars: '', tape: { ...TAPE }, lens: { ...LENS }, title: { ...TITLE }, faces: { ...FACES }, seen: [], anim: { dur: 8, tracks: { evolve: { m: 'flow', amp: 2, n: 1 } } }, video: { format: 'mp4', size: 0, fps: 30, quality: 0.16, repeat: 1 } });
let state = { ...fresh(), ...store.get('state', {}) };
state.fx = { ...defaults(FX_FLAT), ...state.fx }; state.tape = { ...TAPE, ...state.tape }; state.lens = { ...LENS, ...state.lens }; state.title = { ...TITLE, ...state.title }; state.faces = { ...FACES, ...state.faces };
let media = null;
let core, renderer, runner, exportRunner, custom = null;

/* What the applied custom code declares: its settings, and which built-in sliders it wants. */
let codeInfo = { code: null, list: [], controls: null, start: {} };
function declared() { const c = state.custom.code; if (codeInfo.code !== c) { try { codeInfo = { code: c, ...codeSettings(c, state.custom.lang) }; } catch { codeInfo = { code: c, list: [], controls: null, start: {} }; } } return codeInfo; }
const myValues = () => Object.fromEntries(declared().list.map(s => [s.key, state.custom.values?.[s.key] ?? s.def]));
const mySpec = k => state.style === 'custom' && k.startsWith('my:') ? declared().list.find(s => 'my:' + s.key === k)?.spec : undefined, specOf = k => FORM[k] || FX_FLAT[k] || mySpec(k);
const useOf = s => s.kind === 'faces' ? (backStyle() ? s.use : []) : s.kind === 'lens' && state.lens.footage === 'media' ? s.use.filter(k => k !== 'evolve') : s.kind !== 'custom' ? s.use : declared().controls || s.use.filter(k => k !== 'pulse' && (state.custom.lang === 'js' || !['light', 'soft', 'ink'].includes(k)));
const formFor = id => ({ ...formOf(styleOf(id)), ...state.forms[id] }), form = () => formFor(state.style);
const rgbOf = list => Uint8Array.from(list.flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))));
const rgbList = () => rgbOf(state.palette);
const randomSeed = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), v => v.toString(36)).join('').slice(0, 9);
const randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0];

/* ---- history ---- */
let past = [], future = [], settled = JSON.stringify(state), saveTimer;
function commit() {
  soundChanged(); const now = JSON.stringify(state); if (now === settled) return;
  if (state.style === 'custom') title();
  past.push(settled); if (past.length > 200) past.shift(); future = []; settled = now; historyButtons();
  clearTimeout(saveTimer); saveTimer = setTimeout(() => store.set('state', state), 250);
}
function travel(from, to) { if (!from.length) return; to.push(settled); settled = from.pop(); state = JSON.parse(settled); store.set('state', state); syncAll(); soundChanged(); refreshCustomShader(); draw(); historyButtons(); }
function historyButtons() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }

/* ---- drawing ---- */
const PREVIEW_MAX = 8.5e6;
let queued = false, dragging = false, slow = 1, idle, timingBusy = false;
function draw() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
let time = 0, playing = false, exporting = false, lastTick = 0;
const loops = () => playing || exporting || time > 0;
/* The settings at a moment of the loop. */
function valuesAt(t, moving = loops()) {
  const f = form(), fx = { ...state.fx }, use = useOf(styleOf(state.style)), my = state.style === 'custom' ? myValues() : null; let drift = 0, loop = 0;
  if (moving) for (const [k, tr] of Object.entries(state.anim.tracks)) {
    const spec = specOf(k); if (!spec || (FORM[k] && !use.includes(k))) continue;
    if (tr.m === 'flow') { loop = Math.max(2, Math.min(64, Math.round(Math.abs(tr.amp)))); drift = (tr.amp < 0 ? (1 - t) % 1 : t % 1) * loop; continue; }
    const own = k.startsWith('my:'), box = own ? my : FORM[k] ? f : fx, name = own ? k.slice(3) : k, base = box[name]; let v = tr.m === 'travel' ? travelAt(tr, t, frameCount()) : base + tr.amp * waveOf(tr.m, t, tr.n);
    if (spec[1] >= 0 && (tr.m === 'travel' ? !own && k !== 'titleY' && !LENS_PLACES.includes(k) : base >= spec[1])) v = Math.max(v, spec[1]);
    box[name] = v;
  }
  return { form: f, fx, drift, loop, my };
}
/* What Outrun adds: the road ahead and the title. The speed itself cannot be animated, so the loop always closes. */
const roadParts = (f, t, colors = state.palette) => ({ road: { title: state.title, colors, motion: outrunMotion(t, state.anim.dur, f, formFor('outrun').speed, state.title.motion) } });
/* What the Camcorder adds to a scene: the style it films, and the tape at moment t. */
function tapeParts(f, t, seed) {
  if (state.tape.footage === 'faces') return { foot: { style: 'faces', kind: 'faces', form: defaults(FORM), ...faceParts(f, t) }, tape: { size: Math.max(f.osd, 1) / 100, text: tapeText(state.tape, t * state.anim.dur), motion: tapeMotion(t, state.anim.dur, f, seed) } };
  if (state.tape.footage === 'media' && media) return { foot: { style: 'media', kind: 'media', form: defaults(FORM), media: { item: media, fit: state.tape.fit } }, tape: { size: Math.max(f.osd, 1) / 100, text: tapeText(state.tape, t * state.anim.dur), motion: tapeMotion(t, state.anim.dur, f, seed) } };
  const id = state.tape.footage, blue = id === 'blue' || id === 'media', s = blue ? { id: 'blue', kind: 'field' } : styleOf(id), g = blue ? defaults(FORM) : formFor(id), dur = state.anim.dur;
  return { foot: { style: s.id, kind: s.kind, trace: s.trace, form: { ...g, evolve: g.evolve + f.evolve }, ...(id === 'outrun' ? roadParts(g, t) : {}) }, tape: { size: Math.max(f.osd, 1) / 100, text: tapeText(state.tape, t * dur), motion: tapeMotion(t, dur, f, seed) } };
}
/* The style behind the characters, if it is one of Lumen's. */
const backStyle = () => state.faces.back === 'lights' ? { id: 'lights', kind: 'field' } : STYLES.find(s => s.id === state.faces.back && (s.kind === 'field' || s.kind === 'trace'));
/* What Faces adds: the style behind, with its own sliders, and the people over it. */
function faceParts(f, t) {
  const s = backStyle(), g = s && (s.id === 'lights' ? defaults(FORM) : formFor(s.id)), dur = state.anim.dur, set = state.faces, now = album, palette = state.palette.map(p => [1, 3, 5].map(i => parseInt(p.slice(i, i + 2), 16)));
  return { under: s ? { style: s.id, kind: s.kind, trace: s.trace, form: { ...g, evolve: g.evolve + f.evolve }, ...(s.id === 'outrun' ? roadParts(g, t) : {}) } : null, cast: now && now.stamp === media?.stamp ? { key: [now.stamp, set.look, s ? 0 : set.back, set.frame, set.only, set.four, set.dots, set.cast, t, dur], draw: (c, w, h) => Faces.draw(c, w, h, now, set, palette, t, dur) } : null };
}
/* What the Lens looks at, and its optics. With Stop motion the footage advances in jumps while the lens moves smoothly. */
function lensParts(f, t, seed) {
  const dur = state.anim.dur, at = lensTime(t, dur, f), id = state.lens.footage, { w, h } = state.size, optics = lensOptics(f, state.lens, w, h, t, dur, f.lNoise > 0 ? Math.floor(t * dur * 24 + 1e-6) : 0);
  if (id === 'faces') return { foot: { style: 'faces', kind: 'faces', form: defaults(FORM), ...faceParts(f, at) }, lens: optics };
  if (id === 'media' && media) return { foot: { style: 'media', kind: 'media', form: defaults(FORM), media: { item: media, fit: state.lens.fit, view: optics.lView } }, lens: optics };
  const own = id === 'media' || id === 'lights', s = own ? { id: 'lights', kind: 'field' } : styleOf(id), g = own ? defaults(FORM) : formFor(id), held = at === t ? null : valuesAt(at);
  return { foot: { style: s.id, kind: s.kind, trace: s.trace, form: { ...g, evolve: g.evolve + (held ? held.form : f).evolve }, ...(held ? { drift: held.drift, loop: held.loop } : {}), ...(id === 'outrun' ? roadParts(g, at) : {}) }, lens: optics };
}
function scene(t = time) { const s = styleOf(state.style), v = valuesAt(t); const seed = core.seed(state.seed); return { style: s.id, kind: s.kind, trace: s.trace, seed, palette: rgbList(), ...v, ...(s.kind === 'tape' ? tapeParts(v.form, t, seed) : {}), ...(s.kind === 'lens' ? lensParts(v.form, t, seed) : {}), ...(s.id === 'outrun' ? roadParts(v.form, t) : {}), ...(s.kind === 'faces' ? faceParts(v.form, t) : {}), alpha: state.alpha, custom, time: t, frame: loops() ? Math.round(t * state.anim.dur * 24) : 0 }; }
function previewSize() { const { w, h } = state.size, k = Math.min(1, Math.sqrt(PREVIEW_MAX / (w * h))) * (dragging || playing ? slow : 1); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; }
function fit() {
  const c = $('canvas'), v = $('view'), { w, h } = state.size;
  if (v.classList.contains('full')) { c.style.width = w / devicePixelRatio + 'px'; c.style.height = h / devicePixelRatio + 'px'; return; }
  const k = Math.min((v.clientWidth - 44) / w, (v.clientHeight - 44) / h);
  c.style.width = Math.max(1, Math.round(w * k)) + 'px'; c.style.height = Math.max(1, Math.round(h * k)) + 'px';
}
function paint(now) {
  queued = false; if (exporting) return;
  if (playing) { time = player.time ?? (time + Math.min(now - lastTick, 250) / 1000 / state.anim.dur) % 1; lastTick = now; showTime(); draw(); }
  followMedia(); readFaces();
  const [w, h] = previewSize(), c = $('canvas'), sc = scene();
  if (sc.kind === 'custom' && state.custom.lang === 'js') { requestJs(w, h, sc); if (!custom || custom.w !== w || custom.h !== h) return; }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const t = performance.now();
  try { renderer.render('page', w, h, sc); } catch (e) { return notice(e.message); }
  if (renderer.full && sc.kind === 'trace') notice('Reached the 6 million point limit: some strokes are left out.');
  if (!timingBusy) { timingBusy = true; renderer.done(t).then(ms => { timingBusy = false; $('timing').textContent = `Drawn in ${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;
    if ((dragging || playing) && slow === 1 && ms > 45) slow = 0.5; }); }
}
function drag(on) { clearTimeout(idle); if (on) { dragging = true; idle = setTimeout(() => drag(false), 400); } else { const was = dragging && slow < 1; dragging = false; if (!playing) slow = 1; if (was) draw(); } }

/* ---- custom code ---- */
let jsKey = '', jsBusy = false;
function jsJob(w, h, sc) {
  const f = sc.form, x = sc.fx;
  return { w, h, time: sc.time, duration: state.anim.dur, my: sc.my, seed: sc.seed, alpha: state.alpha, code: state.custom.code, palette: state.palette.map(p => [1, 3, 5].map(i => parseInt(p.slice(i, i + 2), 16))),
    params: { flows: f.flows, frequency: f.freq, traceLength: f.length, strokeWidth: f.width, warp: f.warp / 100, spread: f.spread / 100, evolve: f.evolve + sc.drift, glow: x.glow, shine: x.shine / 100, grain: x.grain / 100, scanlines: x.scan / 100, scanlineGap: x.scanGap, blur: x.blur, chroma: x.chroma, vignette: x.vignette / 100, baseDarkness: x.back / 100, alpha: state.alpha, ...Object.fromEntries(Object.entries(sc.my || {}).map(([k, v]) => [k, declared().list.find(s => s.key === k)?.type === 'color' ? [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)) : v])) } };
}
const jobKey = j => JSON.stringify([j.w, j.h, j.seed, j.alpha, j.code, j.palette, j.params.flows, j.params.frequency, j.params.traceLength, j.params.strokeWidth, j.params.warp, j.params.spread, j.params.evolve, j.time, j.duration, j.my]);
async function requestJs(w, h, sc) {
  const job = jsJob(w, h, sc), key = jobKey(job); if (key === jsKey || jsBusy) return;
  jsKey = key; jsBusy = true; const t = performance.now();
  try { const data = await runner.run(job); custom = { id: 'js' + data.id, w, h, data }; applied(`Applied. The code ran in ${Math.round(performance.now() - t)} ms.`); }
  catch (e) { if (playing) pause(); if (e.message !== 'replaced') { codeStatus(e.message, true); if ($('editor').hidden) notice('Custom code: ' + e.message); } }
  jsBusy = false; draw();
}
function refreshCustomShader() {
  if (state.custom.lang === 'glsl') { custom = null; jsKey = ''; if (renderer.userCode === state.custom.code) return true;
    try { renderer.setCustomShader(state.custom.code, declared().list); applied('Applied.'); return true; } catch (e) { codeStatus(e.message.replace(/ERROR: \d+:(\d+):/g, 'Line $1:'), true); return false; } }
  return true;
}
function applied(text) { if (soundError) codeStatus('Sound: ' + soundError, true); else codeStatus(text + (codeSound() ? soundInfo : '')); }
function codeStatus(text, bad = false) { $('codeStatus').textContent = text; $('codeStatus').classList.toggle('bad', bad); }

/* ---- small UI pieces ---- */
let noticeTimer;
function notice(text) { $('notice').textContent = text; $('notice').classList.add('on'); clearTimeout(noticeTimer); noticeTimer = setTimeout(() => $('notice').classList.remove('on'), 3500); }
const press = (box, test) => { for (const b of box.children) b.setAttribute('aria-pressed', test(b)); };
const tidy = v => String(+(+v).toFixed(4));
/* Reads "12", "1,5" or "3/2"; answers null for anything else. */
function number(text) { const m = /^\s*(-?[\d.,]+)\s*(?:\/\s*([\d.,]+))?\s*[%°]?\s*$/.exec(text); if (!m) return null; const v = parseFloat(m[1].replace(',', '.')) / (m[2] ? parseFloat(m[2].replace(',', '.')) : 1); return Number.isFinite(v) ? v : null; }
function field(input, read, write) {
  const done = () => { const v = number(input.value); if (v !== null) write(v); input.value = read(); };
  input.addEventListener('change', done);
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { done(); input.select(); } if (e.key === 'Escape') { input.value = read(); input.blur(); } });
}
const sliders = {}, WAVE = '<svg viewBox="0 0 16 10" width="16" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1 5c2-5 5-5 7 0s5 5 7 0"/></svg>';
function slider(key, spec, get, set) {
  const [name, min, max, step, , unit = ''] = spec, id = 'r-' + key;
  const range = el('input', { type: 'range', id, min, max, step }), num = el('input', { className: 'num', inputMode: 'decimal' }), label = el('label', { htmlFor: id, textContent: name, title: 'Double-click to reset' });
  num.setAttribute('aria-label', name + ', any value');
  const live = el('i', { className: 'live', hidden: true }), wave = el('button', { className: 'wave', innerHTML: WAVE, title: 'Animate ' + name.toLowerCase(), onclick: () => toggleTrack(key) });
  wave.setAttribute('aria-label', 'Animate ' + name);
  if (key.startsWith('cast:') || ['speed', 'pace', 'sfx', 'crackle', 'hiss'].includes(key)) wave.style.visibility = 'hidden';
  const track = trackRow(key, spec), line = el('div', { className: 'slider' }, label, range, live, num, wave), box = el('div', {}, line, track.row);
  const base = () => /^(my|cast):/.test(key) ? spec[4] : FX_FLAT[key] ? FX_FLAT[key][4] : formOf(styleOf(state.style))[key];
  const show = () => { const v = get(), at = Math.min(1, Math.max(0, (v - min) / (max - min))); range.value = v; range.style.setProperty('--at', `calc(${at * 100}% + ${7 - at * 14}px)`); if (document.activeElement !== num) num.value = tidy(v) + unit; line.classList.toggle('beyond', v < min || v > max); line.classList.toggle('changed', v !== base()); wave.setAttribute('aria-pressed', !!state.anim.tracks[key]); track.show(); };
  const tick = v => { live.hidden = v === null; if (v !== null) { const at = Math.min(1, Math.max(0, (v - min) / (max - min))); live.style.left = `calc(${at * 100}% + ${7 - at * 14}px)`; } };
  range.addEventListener('input', () => { set(+range.value); drag(true); show(); draw(); });
  range.addEventListener('change', () => { drag(false); commit(); });
  field(num, () => tidy(get()) + unit, v => { set(v); show(); draw(); commit(); });
  num.addEventListener('keydown', e => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); const v = number(num.value) ?? get(); set(+(v + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1)).toFixed(4)); num.value = tidy(get()) + unit; show(); draw(); });
  label.addEventListener('dblclick', () => { set(base()); show(); draw(); commit(); });
  const call = n => { label.textContent = n; num.setAttribute('aria-label', n + ', any value'); wave.title = 'Animate ' + n.toLowerCase(); wave.setAttribute('aria-label', 'Animate ' + n); };
  sliders[key] = { box, show, tick, label, name, call };
  return box;
}
/* The controls under a slider while it is animated: motion, amount, times per loop. Travel has two ends instead of an amount. */
function trackRow(key, spec) {
  const [name, min, max, step, , unit = ''] = spec, wide = max - min, of = () => state.anim.tracks[key];
  const pick = el('select', {}, ...Object.entries(MOTIONS).filter(([m]) => m !== 'flow' || key === 'evolve').map(([m, [n, tip]]) => el('option', { value: m, textContent: n, title: tip })));
  const range = el('input', { type: 'range' }), num = el('input', { className: 'num', inputMode: 'decimal' }), times = el('button', { title: 'Times per loop' });
  pick.setAttribute('aria-label', name + ' motion'); range.setAttribute('aria-label', name + ' amount'); num.setAttribute('aria-label', name + ' amount, any value');
  const reach = travelReach(spec), range2 = el('input', { type: 'range', min: -reach, max: reach, step }), num2 = el('input', { className: 'num', inputMode: 'decimal' }), turn = el('button', { textContent: '⇅', title: 'Swap the two ends' }), second = [el('span', { textContent: 'to' }), range2, num2, turn];
  range2.setAttribute('aria-label', name + ' end'); num2.setAttribute('aria-label', name + ' end, any value'); turn.setAttribute('aria-label', name + ': swap start and end');
  const row = el('div', { className: 'track', hidden: true }, pick, range, num, times, ...second), first = () => of()?.m === 'travel' ? 'from' : 'amp';
  const changed = () => { show(); motionNote(); draw(); };
  const show = () => { const t = of(); row.hidden = !t; if (!t) return; const flow = t.m === 'flow', trip = t.m === 'travel'; for (const e of second) e.hidden = !trip; pick.value = t.m; pick.title = MOTIONS[t.m][1]; range.min = flow ? 2 : trip ? -reach : -wide; range.max = flow ? 16 : trip ? reach : wide; range.step = flow ? 1 : step; range.value = t[first()]; range.title = flow ? 'Distance per loop' : trip ? 'Start' : 'Amount'; range.setAttribute('aria-label', name + (trip ? ' start' : ' amount')); num.setAttribute('aria-label', name + (trip ? ' start' : ' amount') + ', any value'); if (document.activeElement !== num) num.value = tidy(t[first()]) + (flow ? '' : unit);
    if (trip) { range2.value = t.to; range2.title = 'End'; if (document.activeElement !== num2) num2.value = tidy(t.to) + unit; } times.textContent = t.n + '×'; times.disabled = flow; };
  pick.onchange = () => { const t = of(), was = t.m; t.m = pick.value; if (t.m === 'flow') t.amp = 2; else if (was === 'flow') t.amp = tidy(wide * 0.15) * 1; if (t.m === 'sweep' && unit === '°') t.amp = 360; if (t.m === 'travel' && t.from === undefined) Object.assign(t, travelEnds(spec, sliderValue(key))); changed(); commit(); };
  range.oninput = () => { of()[first()] = +range.value; changed(); }; range.onchange = commit; range2.oninput = () => { of().to = +range2.value; changed(); }; range2.onchange = commit;
  field(num, () => tidy(of()?.[first()] ?? 0) + (of()?.m === 'flow' ? '' : unit), v => { of()[first()] = v; changed(); commit(); });
  field(num2, () => tidy(of()?.to ?? 0) + unit, v => { of().to = v; changed(); commit(); });
  turn.onclick = () => { const t = of(); [t.from, t.to] = [t.to, t.from]; changed(); commit(); };
  times.onclick = () => { const n = [1, 2, 3, 4, 6, 8], t = of(); t.n = n[(n.indexOf(t.n) + 1) % n.length]; changed(); commit(); };
  return { row, show };
}
const sliderValue = k => k.startsWith('my:') ? myValues()[k.slice(3)] : FORM[k] ? form()[k] : state.fx[k];
function toggleTrack(key) {
  const t = state.anim.tracks, spec = specOf(key);
  if (t[key]) delete t[key]; else { t[key] = key === 'evolve' ? { m: 'flow', amp: 2, n: 1 } : { m: spec[5] === '°' ? 'sweep' : 'swing', amp: spec[5] === '°' ? 360 : +tidy((spec[2] - spec[1]) * 0.15), n: 1 }; if (!playing) play(); }
  sliders[key].show(); motionNote(); draw(); commit();
}

/* ---- motion ---- */
const ownClock = () => state.style === 'custom' && (/\bctx\.(time|loopNoise)\b|\buTime\b/.test(state.custom.code) || !!codeSound()), lensMoves = () => state.style === 'lens' && ((filming() && !!media.video) || ['outrun'].includes(state.lens.footage) || form().lNoise > 0 || form().lLeak > 0), selfMoving = () => state.style === 'camcorder' || lensMoves() || state.style === 'outrun' || ownClock() || (wantsFaces() && !!album?.people.length) || (state.style === 'faces' && state.faces.back === 'outrun');
const MOTION_SETS = {
  Calm: { evolve: ['flow', 2, 1] },
  Fast: { evolve: ['flow', 6, 1] },
  Breathe: { evolve: ['flow', 2, 1], glow: ['swing', 35, 2], exposure: ['swing', 0.35, 2] },
  'Color cycle': { evolve: ['flow', 2, 1], hue: ['sweep', 360, 1] },
  'Light pulses': { evolve: ['flow', 2, 1], pulse: ['pulse', 100, 1] },
  Glitch: { evolve: ['flow', 3, 1], chroma: ['pulse', 28, 3], scan: ['wander', 45, 2], exposure: ['pulse', 0.5, 6] }
};
function setMotion(name) { state.anim.tracks = Object.fromEntries(Object.entries(MOTION_SETS[name] || {}).map(([k, [m, amp, n]]) => [k, { m, amp, n }])); for (const k in sliders) sliders[k].show(); motionNote(); if (name && !playing) play(); if (!name) stop(); draw(); commit(); }
function motionNote() {
  const use = useOf(styleOf(state.style)), list = Object.entries(state.anim.tracks).filter(([k]) => sliders[k] && (FX_FLAT[k] || use.includes(k) || mySpec(k)));
  const jumps = list.filter(([k, t]) => t.m === 'travel' ? t.from !== t.to : t.m === 'sweep' && !(specOf(k)[5] === '°' && t.amp % 360 === 0)).map(([k]) => sliders[k].label.textContent);
  if (selfMoving()) { $('motionNote').textContent = (state.style === 'custom' ? 'Your code moves with the loop while playing.' : state.style === 'outrun' ? 'The road and the title always move while playing.' : state.style === 'faces' ? 'The characters move while playing. Choose how in Characters, and how long with Loop.' : state.style === 'lens' ? 'The footage, light leaks and noise move by themselves while playing.' : 'The tape, its glitches and the clock always move while playing.') + (list.length ? ` Also moving: ${list.map(([k]) => sliders[k].label.textContent).join(', ')}.` : ''); return; }
  $('motionNote').textContent = !list.length ? 'Nothing moves yet. Press the wave next to any slider to animate it.' : jumps.length ? `The loop jumps back at its end because of: ${jumps.join(', ')}.` : `Moving: ${list.map(([k]) => sliders[k].label.textContent).join(', ')}. Press the wave next to a slider to add or remove it.`;
}
function showTime() {
  $('scrub').value = time; $('scrub').style.setProperty('--at', `calc(${time * 100}% + ${7 - time * 14}px)`); $('clock').textContent = `${(time * state.anim.dur).toFixed(1)} / ${tidy(state.anim.dur)} s`; $('play').textContent = playing ? 'Pause' : 'Play';
  const v = loops() ? valuesAt(time) : null;
  for (const k in sliders) sliders[k].tick(v && state.anim.tracks[k] && state.anim.tracks[k].m !== 'flow' ? (k.startsWith('my:') ? v.my?.[k.slice(3)] ?? null : FORM[k] ? v.form[k] : v.fx[k]) : null);
}
function play() { if (exporting) return; if (!Object.keys(state.anim.tracks).length && !selfMoving()) return setMotion('Calm'); playing = true; lastTick = performance.now(); playSound(); showTime(); draw(); }
function pause() { playing = false; player.stop(); slow = 1; showTime(); draw(); commit(); }
function stop() { playing = false; player.stop(); slow = 1; time = 0; showTime(); draw(); }

/* ---- video export ---- */
let abort = null;
function videoSize() { const { w, h } = state.size, cap = state.video.size, k = Math.min(1, cap ? cap / Math.min(w, h) : 1, state.video.format === 'mp4' ? Math.min(8192 / Math.max(w, h), Math.sqrt(3.5e7 / (w * h))) : 1); return state.video.format === 'mp4' ? [w, h].map(v => Math.max(16, Math.round(v * k / 2) * 2)) : [w, h].map(v => Math.max(1, Math.round(v * k))); }
const frameCount = () => Math.max(1, Math.round(state.anim.dur * state.video.fps));
function syncExport() {
  const v = state.video; for (const [id, k] of [['xFormat', 'format'], ['xSize', 'size'], ['xFps', 'fps'], ['xQuality', 'quality'], ['xRepeat', 'repeat']]) press($(id), b => b.dataset.v === String(v[k]));
  $('xQualityRow').hidden = v.format !== 'mp4'; $('xRepeat').parentElement.hidden = v.format !== 'mp4';
  const [w, h] = videoSize(), n = frameCount() * (v.format === 'mp4' ? v.repeat : 1), bits = w * h * v.fps * v.quality;
  $('xInfo').textContent = v.format === 'mp4' ? `${w} × ${h}, ${tidy(n / v.fps)} s, ${n} frames, up to ${Math.max(1, Math.round(bits * n / v.fps / 8e6))} MB.` + (hasSound() ? ' With sound.' : '') + (state.alpha ? ' MP4 has no transparency: the backdrop will be black, ready for Screen blending. PNG frames keep the alpha.' : '') : `${w} × ${h}, ${n} PNG files at ${v.fps} fps${state.alpha ? ', with transparency' : ''}${hasSound() ? ', and the sound as a WAV file' : ''}.`;
}
async function exportVideo() {
  if (exporting) return;
  const v = state.video, [w, h] = videoSize(), once = frameCount(), frames = once * (v.format === 'mp4' ? v.repeat : 1), canvas = $('canvas'), was = { time, playing, alpha: state.alpha }, mp4 = v.format === 'mp4';
  player.stop(); playing = false; exporting = true; abort = new AbortController(); $('xGo').disabled = true; $('xCancel').textContent = 'Cancel'; $('xBar').hidden = false; $('xBar').value = 0; $('stage').inert = false; document.body.classList.add('busy');
  for (const id of ['styles', 'panel', 'transport', 'editor']) $(id).inert = true; for (const b of document.querySelectorAll('header button, #exporter .chips button')) b.disabled = true;
  await readFaces(); let ownCustom = null; const began = performance.now();
  const sceneAt = async i => {
    const t = (i % once) / once; time = t; if (filming()) await seekMedia(media, footTime(t) * state.anim.dur); const sc = scene(t); if (mp4 && was.alpha) { sc.alpha = false; sc.fx.back = 0; }
    if (sc.kind === 'custom' && state.custom.lang === 'js') { const data = await exportRunner.run(jsJob(w, h, sc)); ownCustom = { id: 'video' + data.id, w, h, data }; sc.custom = ownCustom; }
    if (i % 3 === 0) showTime(); return sc;
  };
  const progress = n => { $('xBar').value = n / frames; const gone = (performance.now() - began) / 1000; $('xInfo').textContent = `Frame ${n} of ${frames}` + (n > 10 ? `, about ${Math.ceil(gone / n * (frames - n))} s left` : ''); };
  try {
    let blob, name = `lumen-${state.style}-${fileSeed()}-${w}x${h}`;
    if (mp4) {
      canvas.width = w; canvas.height = h;
      const job = { canvas, core, w, h, fps: v.fps, frames, repeat: v.repeat, sound: await currentSound(), bitrate: Math.round(w * h * v.fps * v.quality), progress, signal: abort.signal, draw: async i => { const sc = await sceneAt(i); renderer.render('page', w, h, sc); } };
      const config = await videoSetup(w, h, v.fps, job.bitrate);
      blob = config ? await encodeMp4(job, config) : await recordLive(job); name += blob.type.includes('webm') ? '.webm' : '.mp4'; if (job.silent) setTimeout(() => notice('Saved without sound: this browser cannot encode it. PNG frames include a WAV file.'), 2500);
    } else {
      const files = [];
      for (let i = 0; i < frames; i++) { if (abort.signal.aborted) throw new DOMException('Cancelled', 'AbortError'); const px = renderer.pixels('export', w, h, await sceneAt(i)); files.push({ name: `frame_${String(i + 1).padStart(4, '0')}.png`, blob: await core.png(px, w, h, !state.alpha) }); progress(i + 1); await breathe(); }
      const mix = await currentSound(); if (mix) files.push({ name: 'sound.wav', blob: wavFile(mix) });
      blob = await zipFiles(files, b => core.crc(b)); name += '-frames.zip';
    }
    saveFile(blob, name); $('exporter').hidden = true;
  } catch (e) { if (e.name !== 'AbortError') notice('The video could not be made: ' + e.message); else notice('Export cancelled.'); }
  renderer.drop('export'); exporting = false; abort = null; document.body.classList.remove('busy'); $('xGo').disabled = false; $('xCancel').textContent = 'Close'; $('xBar').hidden = true;
  for (const id of ['styles', 'panel', 'transport', 'editor']) $(id).inert = false; for (const b of document.querySelectorAll('header button, #exporter .chips button')) b.disabled = false;
  time = was.time; jsKey = ''; historyButtons(); syncExport(); if (was.playing) play(); else { showTime(); draw(); }
}

const group = (title, kids) => el('section', {}, el('h2', { textContent: title }), ...kids);

/* ---- size ---- */
function fromRatio() {
  const s = state.size, [a, b] = RATIOS[s.ratio] || [s.w, s.h], n = Math.sqrt(Math.max(s.mp, 0.001) * 1e6 / (a * b));
  if (RATIOS[s.ratio] && n >= 24) { const step = a % 1 || b % 1 ? 4 : 8, m = Math.round(n / step) * step; s.w = Math.round(a * m); s.h = Math.round(b * m); } else { s.w = Math.round(a * n); s.h = Math.round(b * n); }
  clampSize();
}
function clampSize() {
  const s = state.size, max = renderer.maxSize; let cut = false;
  for (const k of ['w', 'h']) { const v = Math.min(max, Math.max(16, Math.round(s[k]))); cut ||= v !== Math.round(s[k]); s[k] = v; }
  if (s.w * s.h > 1.2e8) { const k = Math.sqrt(1.2e8 / (s.w * s.h)); s.w = Math.floor(s.w * k); s.h = Math.floor(s.h * k); cut = true; }
  if (cut) notice(`Adjusted to ${s.w} × ${s.h}: this GPU goes up to ${max} px a side, 120 megapixels in all.`);
}
function sizeChanged() { syncSize(); fit(); draw(); commit(); }
function syncSize() {
  syncExport();
  const s = state.size, mp = s.w * s.h / 1e6;
  press($('ratios'), b => +b.dataset.i === s.ratio); press($('mps'), b => s.ratio >= 0 && +b.dataset.mp === s.mp);
  $('mp').value = s.ratio >= 0 ? tidy(s.mp) : mp.toFixed(2); $('width').value = s.w; $('height').value = s.h;
  press($('output'), b => (b.dataset.alpha === '1') === state.alpha); $('canvas').classList.toggle('clear', state.alpha);
  $('info').textContent = `${s.w} × ${s.h}, ${mp.toFixed(2)} MP` + (s.w * s.h > PREVIEW_MAX ? ' (reduced preview)' : '');
}

/* ---- palette ---- */
function syncPalette() {
  const p = state.palette, box = $('colors');
  if (box.children.length !== p.length) box.replaceChildren(...p.map((_, i) => { const c = el('input', { type: 'color' }); c.setAttribute('aria-label', `Color ${i + 1}`);
    c.addEventListener('input', () => { state.palette[i] = c.value; drag(true); paletteLook(); draw(); }); c.addEventListener('change', () => { commit(); thumbsSoon(); }); return c; }));
  p.forEach((c, i) => { box.children[i].value = c; box.children[i].title = c; });
  $('count').textContent = p.length; $('fewer').disabled = p.length <= 2; $('more').disabled = p.length >= 8; paletteLook();
}
function paletteLook() { document.documentElement.style.setProperty('--ramp', `linear-gradient(90deg in oklab, ${state.palette.join(',')})`); const k = state.palette.join(); press($('presets'), b => b.dataset.k === k); }
function setPalette(p) { state.palette = p; syncPalette(); draw(); commit(); thumbsSoon(); }
function randomColors(n) { const b = core.randomPalette(randomInt(), n); return Array.from({ length: n }, (_, i) => '#' + [0, 1, 2].map(k => b[i * 3 + k].toString(16).padStart(2, '0')).join('')); }

/* ---- sound ---- */
const player = new SoundPlayer(); let muted = false, soundKey = '', soundMix = null, soundTimer;
const hasOriginal = () => filming() && !!media.sound && rig().original, codeSound = () => state.style === 'custom' ? soundCode(state.custom.lang, state.custom.code) : null;
const taped = () => state.style === 'camcorder' && state.tape.tapeSound;
const hasSound = () => !!codeSound() || hasOriginal() || taped();
let soundRunner, soundAsked = '', soundPromise = null, soundError = '', soundInfo = '';
/* The loop's sound, made again only when something it depends on has changed. */
function currentSound() {
  if (!hasSound()) return Promise.resolve(null); const f = form(), dur = state.anim.dur, seed = core.seed(state.seed), own = hasOriginal(), code = codeSound();
  const key = JSON.stringify(code ? [code, dur, seed, f, state.fx, state.palette, myValues(), state.anim.tracks, state.size.w, state.size.h] : [own && media.stamp, taped(), dur, taped() && [seed, f, state.anim.tracks]]);
  if (key === soundKey) return Promise.resolve(soundMix); if (key === soundAsked) return soundPromise;
  soundAsked = key; const mine = soundPromise = (async () => {
    await null;   // lets `mine` exist before the work can finish
    try {
      let mix; if (code) mix = await composeSound(code, dur, seed);
      else mix = mixSound(core, { sound: own ? media.sound : null, length: own ? media.length : 0, dur, tape: taped(), sfx: Math.max(0, f.sfx) / 100, wear: Math.max(0, f.hiss) / 100, crackle: Math.max(0, f.crackle) / 100, seed, at: t => tapeMotion(t, dur, valuesAt(t, true).form, seed) });
      if (soundAsked === key) { soundMix = mix; soundKey = key; } return mix;
    } finally { if (soundPromise === mine) soundAsked = ''; }
  })();
  return mine;
}
/* Runs the snippet's sound(ctx) in its worker, then plays its list on the Blood synthesiser. */
async function composeSound(code, dur, seed) {
  const { w, h } = state.size, at = t => jsJob(w, h, { ...valuesAt(t, true), time: t, seed }), moving = Object.keys(state.anim.tracks).length > 0, start = performance.now();
  const s = await soundRunner.run({ ...at(0), code, sound: true, moves: moving ? Array.from({ length: 128 }, (_, i) => at(i / 128).params) : null });
  const count = s.events.length / 8 + (s.wave ? 1 : 0); soundInfo = ` ${count} sound${count === 1 ? '' : 's'} made in `; const mix = core.synth(s.events, s.space, Math.max(2, Math.round(dur * RATE)), s.wave); soundInfo += `${Math.round(performance.now() - start)} ms.`; return mix;
}
/* Says what went wrong in sound(ctx), in the editor and, if it is closed, on the picture. */
function soundFailed(e) { player.stop(); if (e.message === 'replaced') return; if (codeSound()) { soundError = e.message; codeStatus('Sound: ' + e.message, true); if ($('editor').hidden) notice('Sound: ' + e.message); } else notice('Not enough memory for this much sound: shorten the loop.'); }
async function playSound() {
  clearTimeout(soundTimer); if (!playing || muted || !hasSound()) { player.stop(); return; }
  try { const mix = await currentSound(); if (mix && playing && !muted && mix === soundMix) await player.start(mix, state.anim.dur, time); } catch (e) { soundFailed(e); }
}
/* After a change while playing: wait for the hand to settle, then make the sound again. */
function soundChanged() {
  syncSound(); if (!playing) return; clearTimeout(soundTimer);
  soundTimer = setTimeout(async () => { if (!playing) return; if (!hasSound() || muted) { player.stop(); return; } const was = soundMix; try { const mix = await currentSound(); if (playing && !muted && mix === soundMix && (mix !== was || !player.node)) await player.start(mix, state.anim.dur, time); } catch (e) { soundFailed(e); } }, 180);
}
function syncSound() {
  const own = filming() && !!media.sound; press($('sChips'), b => rig()[b.dataset.k] && (b.dataset.k !== 'original' || own)); $('sChips').children[0].disabled = !own; $('mute').hidden = !hasSound(); $('mute').setAttribute('aria-pressed', muted);
  $('sNote').textContent = filming() && media.video && !media.sound ? 'No sound could be read from this video.' : '';
}

/* ---- the visitor's own photo or video ---- */
/* Camcorder and Lens both look at some footage: these are the settings of the one in use. */
const rig = () => state.style === 'lens' ? state.lens : state.tape, rigged = () => state.style === 'lens' || state.style === 'camcorder';
const filming = () => !!media && rigged() && rig().footage === 'media';
const footTime = t => state.style === 'lens' ? lensTime(t, state.anim.dur, valuesAt(t).form) : t;
let seeking = false;
/* Keeps an imported video in step with the loop: it plays along, or shows the exact moment when paused. */
function followMedia() {
  const v = media?.video; if (!v) return; if (!filming()) { v.pause(); return; }
  const still = footTime(time), at = media.length ? ((playing ? time : still) * state.anim.dur) % media.length : 0;
  if (playing) {
    if (v.paused && !seeking) v.play().catch(() => {});
    const off = Math.abs(v.currentTime - at); if (Math.min(off, media.length - off) > 0.3 && !v.seeking) v.currentTime = at;
    if (v.readyState > 1 && !v.seeking && (still === time || media.held !== still)) { media.frame = v.currentTime; media.held = still; }
  } else if (!seeking && Math.abs(media.frame - at - 0.001) > 0.004) { seeking = true; const m = media; seekMedia(m, at).catch(() => { m.frame = at + 0.001; }).finally(() => { seeking = false; draw(); }); }
}
async function importMedia(file) {
  if (!file || exporting) return; $('mPick').disabled = true; $('mPick').textContent = 'Opening…';
  try {
    await reading; const next = await openMedia(file, renderer.maxSize), faces = wantsFaces(), length = faces ? 0 : next.length; if (!faces && media?.length && !length) { state.anim.dur = 8; $('dur').value = '8'; } closeMedia(media); media = next; if (media.video) await seekMedia(media, 0);
    if (faces) { const id = `${file.name} ${next.w} ${next.h}`; if (state.faces.file !== id) Object.assign(state.faces, { file: id, cast: [], who: -1 }); syncStyle(); draw(); commit(); $('mPick').disabled = false; $('mPick').textContent = 'Import photo or video'; $('mFile').value = ''; return; }
    if (!rigged()) state.style = 'camcorder'; rig().footage = 'media'; if (media.sound && state.style === 'camcorder') state.tape.tapeSound = true; if (length) { state.anim.dur = +Math.max(0.2, Math.min(60, length)).toFixed(2); $('dur').value = tidy(state.anim.dur); }
    const plain = state.style === 'lens' && state.fx.glow === FX_FLAT.glow[4]; if (plain) state.fx.glow = 0;   // Lumen's usual glow veils a real photo
    time = 0; syncStyle(); syncExport(); draw(); commit(); thumbsSoon(); notice(media.note || (plain && !(length > 60) ? `${media.video ? 'Video' : 'Photo'} ready. It stays on your device. Glow was set to 0 to keep it clear.` : '') || (length > 60 ? 'Video ready. The loop uses its first 60 seconds; change Loop to use more.' : `${media.video ? 'Video' : 'Photo'} ready. It stays on your device.`));
  } catch (e) { notice(e.message); }
  $('mPick').disabled = false; $('mPick').textContent = 'Import photo or video'; $('mFile').value = '';
}
function syncMedia() {
  const on = rig().footage === 'media'; $('mBox').hidden = !on; press($('mFit'), b => b.dataset.v === rig().fit); $('mTools').hidden = !media; $('mLength').hidden = !media?.length; $('mFit').parentElement.hidden = !media;
  $('mName').textContent = media ? `${media.name}, ${media.w} × ${media.h}${media.length ? `, ${media.length.toFixed(1)} s${media.sound ? ', with sound' : ', no sound'}` : ''}` : 'No file open. Files are not kept when the page reloads: import it again.';
}
function setupMedia() {
  for (const b of $('sChips').children) b.onclick = () => { rig()[b.dataset.k] = !rig()[b.dataset.k]; syncStyle(); commit(); };
  $('mute').onclick = () => { muted = !muted; syncSound(); playSound(); };
  $('mPick').onclick = () => $('mFile').click(); $('mFile').onchange = () => importMedia($('mFile').files[0]);
  for (const b of $('mFit').children) b.onclick = () => { rig().fit = b.dataset.v; syncMedia(); draw(); commit(); };
  $('mSize').onclick = () => { const k = Math.min(1, Math.sqrt(8.3e6 / (media.w * media.h))); Object.assign(state.size, { ratio: -1, w: Math.round(media.w * k / 2) * 2, h: Math.round(media.h * k / 2) * 2 }); clampSize(); sizeChanged(); };
  $('mLength').onclick = () => { state.anim.dur = +Math.min(600, Math.max(0.2, media.length)).toFixed(2); $('dur').value = tidy(state.anim.dur); showTime(); syncExport(); draw(); commit(); };
  const files = e => [...(e.dataTransfer?.types || [])].includes('Files'); let depth = 0;
  addEventListener('dragenter', e => { if (files(e)) { depth++; $('drop').hidden = false; } }); addEventListener('dragleave', e => { if (files(e) && --depth <= 0) { depth = 0; $('drop').hidden = true; } });
  addEventListener('dragover', e => { if (files(e)) e.preventDefault(); }); addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); depth = 0; $('drop').hidden = true; importMedia(e.dataTransfer.files[0]); });
  addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])][0]; if (f && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); importMedia(f); } });
}

/* ---- viewfinder ---- */
const TAPE_SHOW = { showDate: 'Date', showTime: 'Time', runs: 'Clock runs', h12: 'AM / PM', counter: 'Counter', battery: 'Battery', frame: 'Frame' };
const TAPE_FIELDS = { tStatus: 'status', tCaption: 'caption', tDate: 'date', tTime: 'time', tDateStyle: 'dateStyle', tColor: 'color' };
const TITLE_FIELDS = { oText: 'text', oSub: 'sub', oMotion: 'motion' };
function syncTape() {
  const kind = state.style === 'lens' ? 'lens' : 'tape'; for (const o of $('tFootage').children) if (o.dataset.only) o.hidden = o.disabled = o.dataset.only !== kind;
  $('tFootage').value = rig().footage; $('sChips').children[1].hidden = kind === 'lens'; syncLens();
  for (const [set, from] of [[TAPE_FIELDS, state.tape], [TITLE_FIELDS, state.title]]) for (const [id, k] of Object.entries(set)) if (document.activeElement !== $(id) || $(id).tagName === 'SELECT') $(id).value = from[k]; press($('tShow'), b => state.tape[b.dataset.k]); syncMedia(); syncSound(); }
function setupTape() {
  $('tFootage').replaceChildren(...STYLES.filter(s => s.kind === 'field' || s.kind === 'trace').map(s => el('option', { value: s.id, textContent: s.id === 'blank' ? 'Nothing (text and noise)' : s.name })), el('option', { value: 'blue', textContent: 'Blue screen' }), el('option', { value: 'lights', textContent: 'Night lights' }), el('option', { value: 'faces', textContent: 'Faces' }), el('option', { value: 'media', textContent: 'My photo or video' }));
  for (const o of $('tFootage').children) { if (o.value === 'blue' || o.value === 'blank') o.dataset.only = 'tape'; if (o.value === 'lights') o.dataset.only = 'lens'; }
  $('tFootage').addEventListener('input', () => { rig().footage = $('tFootage').value; syncStyle(); if (['media', 'faces'].includes(rig().footage) && !media) $('mFile').click(); draw(); }); $('tFootage').addEventListener('change', () => { syncTape(); soundChanged(); commit(); thumbsSoon(); });
  $('tDateStyle').replaceChildren(...Object.entries(DATE_STYLES).map(([v, t]) => el('option', { value: v, textContent: t })));
  $('tShow').replaceChildren(...Object.entries(TAPE_SHOW).map(([k, t]) => { const b = el('button', { textContent: t, onclick: () => { state.tape[k] = !state.tape[k]; syncTape(); draw(); commit(); } }); b.dataset.k = k; return b; }));
  for (const [id, k] of Object.entries(TAPE_FIELDS)) { $(id).addEventListener('input', () => { if ($(id).value || k === 'status' || k === 'caption') state.tape[k] = $(id).value; draw(); }); $(id).addEventListener('change', () => { syncTape(); commit(); thumbsSoon(); }); }
  $('oMotion').replaceChildren(...Object.entries(TITLE_MOTIONS).map(([v, t]) => el('option', { value: v, textContent: t })));
  for (const [id, k] of Object.entries(TITLE_FIELDS)) { $(id).addEventListener('input', () => { state.title[k] = $(id).value; draw(); }); $(id).addEventListener('change', () => { commit(); thumbsSoon(); }); }
  $('tNow').onclick = () => { const d = new Date(), z = v => String(v).padStart(2, '0'); state.tape.date = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; state.tape.time = [d.getHours(), d.getMinutes(), d.getSeconds()].map(z).join(':'); syncTape(); draw(); commit(); };
}

/* ---- lens ---- */
const lensKey = () => JSON.stringify([state.lens.shape, Object.keys(LENS_FORM).filter(k => !LENS_OWN.includes(k)).map(k => form()[k])]);
function syncLens() {
  if (state.style !== 'lens') { $('aim').hidden = true; return; } const now = lensKey();
  press($('lLooks'), b => { const l = lensLook(b.dataset.v); return JSON.stringify([l.shape, Object.values(l.values)]) === now; }); press($('lShape'), b => b.dataset.v === state.lens.shape); $('lStreakColor').value = state.lens.streak;
}
function setLook(name) { const l = lensLook(name); state.lens.shape = l.shape; state.forms.lens = { ...state.forms.lens, ...l.values }; syncStyle(); draw(); commit(); }
/* Pointing at the picture places the focus there, whatever the distortion does to it. */
let aimTimer;
function aim(e) {
  const r = $('canvas').getBoundingClientRect(), f = valuesAt(time).form, { w, h } = state.size, [x, y] = lensUnbend(f, w, h, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  Object.assign(state.forms.lens ||= {}, { lFocusX: +(x * 100).toFixed(1), lFocusY: +(y * 100).toFixed(1) }); for (const k of ['lFocusX', 'lFocusY']) sliders[k].show(); drag(true); draw();
  const a = $('aim'); a.hidden = false; a.style.left = e.clientX + 'px'; a.style.top = e.clientY + 'px'; a.style.opacity = 1; clearTimeout(aimTimer); aimTimer = setTimeout(() => { a.style.opacity = 0; }, 700);
}
function setupLens() {
  $('lLooks').replaceChildren(...Object.keys(LENS_LOOKS).map(n => { const b = el('button', { textContent: n, onclick: () => setLook(n) }); b.dataset.v = n; return b; }));
  for (const b of $('lShape').children) b.onclick = () => { state.lens.shape = b.dataset.v; syncLens(); draw(); commit(); };
  $('lStreakColor').addEventListener('input', () => { state.lens.streak = $('lStreakColor').value; draw(); }); $('lStreakColor').addEventListener('change', commit);
  const c = $('canvas'); let held = false;
  c.addEventListener('pointerdown', e => { if (state.style !== 'lens' || exporting || e.button) return; e.preventDefault(); held = true; c.setPointerCapture(e.pointerId); aim(e); });
  c.addEventListener('pointermove', e => { if (held) aim(e); }); for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { if (held) { held = false; drag(false); commit(); } });
}

/* ---- faces ---- */
/* The style, its WebAssembly and its models are in lumen-faces.js, loaded the first time they are needed. A script, not a
   download: that also works when the page is opened from a folder, and the page still may not connect to anything. */
let Faces = null, loading = null, missing = false, album = null, reading = null, unreadable = null;
const busy = text => { $('busy').hidden = !text; if (text) $('busy').lastChild.textContent = text; };
function loadFaces() {
  return loading ||= (async () => {
    missing = false; busy('Loading Faces…'); syncFaces(); const began = performance.now();
    try {
      await new Promise((ok, no) => { const s = el('script', { src: 'lumen-faces.js?v=__FACES_VERSION__', onload: ok, onerror: () => no(new Error('missing')) }); document.head.append(s); s.addEventListener('error', () => s.remove()); });
      busy('Getting the face reader ready…'); await new Promise(r => setTimeout(r, 30)); await window.LumenFaces.wake();
      await new Promise(r => setTimeout(r, Math.max(0, 350 - (performance.now() - began))));   // a flash would only puzzle
      Faces = window.LumenFaces; setupFaces();
    } catch (e) { missing = true; if (e.message !== 'missing') notice('Faces could not start: ' + e.message); }
    loading = null; busy(''); syncStyle(); draw(); thumbsSoon();
  })();
}
const wantsFaces = () => state.style === 'faces' || (rigged() && rig().footage === 'faces');
/* Finds the people of the open photo when a style needs them. Resolves once that is done. */
function readFaces() {
  if (reading) return reading; if (!wantsFaces()) return null; if (!Faces) return missing ? null : loadFaces().then(readFaces); if (!media || album?.stamp === media.stamp || unreadable === media.stamp) return null; const m = media;
  const tell = async text => { busy(text); await new Promise(r => setTimeout(r, 0)); };
  return reading = (async () => {
    try {
      const next = await Faces.read(m.source, m.w, m.h, tell); next.stamp = m.stamp; if (media !== m) return; album = next;
      if (state.faces.who >= next.people.length) state.faces.who = -1; const clear = state.style === 'faces' && state.fx.glow === FX_FLAT.glow[4]; if (clear) state.fx.glow = 0;   // Lumen's usual glow veils faces
      notice(!next.people.length ? 'No face found in this photo. Try one where faces are larger or better lit.' : `${next.people.length === 1 ? 'One character' : next.people.length + ' characters'} ready. The photo stays on your device.${clear ? ' Glow was set to 0 to keep them clear.' : ''}`); if (clear) commit();
    } catch (e) { unreadable = m.stamp; notice('The faces could not be read: ' + e.message); }
    finally { reading = null; busy(''); syncStyle(); draw(); thumbsSoon(); }
  })();
}
/* The picture on the button before any photo is open. */
function faceIcon(c) { const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = state.palette[0]; g.fillRect(0, 0, w, h); g.fillStyle = '#ffcc30'; g.beginPath(); g.arc(w / 2, h / 2, h * 0.36, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#5b3413'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + s * h * 0.13, h * 0.43, h * 0.04, h * 0.065, 0, 0, 7); g.fill(); } g.lineWidth = h * 0.035; g.lineCap = 'round'; g.beginPath(); g.arc(w / 2, h * 0.5, h * 0.18, 0.5, Math.PI - 0.5); g.stroke(); }
const WEAR = [['Hair', 'cut', ['hair', 'tips']], ['Fringe', 'fringe', []], ['Hat', 'hat', []], ['Beard', 'beard', []], ['Clothes', 'garment', ['main', 'second']], ['Pattern', 'pattern', []], ['Neck', 'neckwear', []], ['Cheeks', 'cheeks', ['blush']], ['Lips', 'lips', ['lipColor']], ['Eyelids', 'lids', ['lidColor']]], MAKEUP = { blush: ['cheeks', 'none', 'soft'], lipColor: ['lips', 'natural', 'stick'], lidColor: ['lids', 'none', 'shadow'] }, INK_NAMES = { hair: 'Hair color', tips: 'Color of the locks', main: 'Main color of the clothes', second: 'Second color of the clothes', blush: 'Color of the cheeks', lipColor: 'Color of the lipstick', lidColor: 'Color of the eye shadow' };
const PLACE = { strong: ['Caricature', 0, 250, 1, 130, '%'], x: ['Move across', -100, 100, 0.5, 0, '%'], y: ['Move down', -100, 100, 0.5, 0, '%'], size: ['Size', 20, 300, 1, 100, '%'] };
const chosen = () => !album ? [] : state.faces.who < 0 ? album.people.map((_, i) => i) : [state.faces.who], castOf = i => state.faces.cast[i] || {};
/* Changes one setting for the chosen people; nothing at all means "as in the photo". */
function setCast(k, v, who = chosen()) { for (const i of who) { const c = { ...castOf(i) }; if (v === undefined || v === '') delete c[k]; else c[k] = v; state.faces.cast[i] = c; } }
let castFor = null;
function syncFaces() {
  const on = state.style === 'faces', f = state.faces, many = album && album.stamp === media?.stamp ? album.people.length : 0, first = chosen()[0], mine = castOf(first);
  for (const id of ['faceGroup', 'castGroup']) $(id).hidden = !on || !Faces; $('missing').hidden = !wantsFaces() || !missing || !!loading; $('wearGroup').hidden = !on || !many; $('fPerson').hidden = !many; $('empty').hidden = !on || !Faces || !!media || !!reading; $('canvas').classList.toggle('moving', on && !!many); if (!on) $('about').hidden = true; if (!on || !Faces) return;
  press($('fLooks'), b => b.dataset.v === f.look); press($('fFrame'), b => b.dataset.v === f.frame); $('fBack').value = f.back; const extra = Faces.extras(f.look); for (const b of $('fOptions').children) { b.hidden = b.dataset.k !== 'dots' && !extra[b.dataset.k]; b.setAttribute('aria-pressed', !!f[b.dataset.k]); }
  $('fPaletteNote').textContent = backStyle() ? `Set ${styleOf(f.back).id === f.back ? styleOf(f.back).name : 'this background'} up in its own style: its sliders are kept here.` : f.back === 'own' && ['pop', 'pixel', 'cube'].includes(f.look) ? 'This background uses the colors of the palette.' : '';
  $('fName').textContent = media ? media.name : 'No photo open'; if (castFor !== (many ? album : null)) { castFor = many ? album : null; $('fCast').replaceChildren(...(many > 1 ? [el('button', { textContent: 'All', onclick: () => pickPerson(-1) })] : []), ...(many ? album.faces.map((c, i) => { const b = el('button', { title: 'Character ' + (i + 1), onclick: () => pickPerson(i) }, c); b.setAttribute('aria-label', 'Character ' + (i + 1)); b.dataset.i = i; return b; }) : [])); }
  for (const b of $('fCast').children) { const i = b.dataset.i === undefined ? -1 : +b.dataset.i; b.setAttribute('aria-pressed', many === 1 || i === f.who); b.classList.toggle('off', i >= 0 && !!castOf(i).off); }
  if (!many) return; const who = many === 1 ? '' : f.who < 0 ? ' of everybody' : ` of character ${f.who + 1}`, { found, inks } = Faces.about(album, first), all = chosen();
  const shown1 = !all.every(i => castOf(i).off); $('fOn').textContent = shown1 ? 'On' : 'Off'; $('fOn').setAttribute('aria-pressed', shown1); $('fAct').value = mine.act || 'natural'; press($('fPose'), b => b.dataset.v === (mine.pose || 'photo')); for (const k in PLACE) sliders['cast:' + k].show(); $('fHome').disabled = !all.some(i => castOf(i).x || castOf(i).y || castOf(i).size);
  $('fWearTitle').textContent = 'Appearance' + who; for (const [, k, colors] of WEAR) { $('w-' + k).options[0].textContent = f.who < 0 && many > 1 ? 'Auto' : `Auto (${Faces.menus[k][found[k]]})`; $('w-' + k).value = mine[k] || ''; for (const c of colors) $('w-' + c).value = mine[c] || inks[c]; }
}
function pickPerson(i) { state.faces.who = i; syncFaces(); commit(); }
function setupFaces() {
  const f = () => state.faces, done = () => { draw(); commit(); }, change = (k, v) => { f()[k] = v; syncStyle(); done(); thumbsSoon(); };
  $('fLooks').replaceChildren(...Object.entries(Faces.looks).map(([v, n]) => { const b = el('button', { textContent: n, onclick: () => change('look', v) }); b.dataset.v = v; return b; })); for (const b of $('fFrame').children) b.onclick = () => change('frame', b.dataset.v); for (const b of $('fOptions').children) b.onclick = () => change(b.dataset.k, !f()[b.dataset.k]);
  $('fBack').replaceChildren(...[['own', "The drawing style's own"], ['shapes', 'Shapes of the photo'], ['none', 'Nothing (backdrop only)']].map(([value, textContent]) => el('option', { value, textContent })), el('optgroup', { label: 'Another style' }, ...STYLES.filter(s => (s.kind === 'field' || s.kind === 'trace') && s.id !== 'blank').map(s => el('option', { value: s.id, textContent: s.name })), el('option', { value: 'lights', textContent: 'Night lights' }))); $('fBack').onchange = () => change('back', $('fBack').value);
  $('fPick').onclick = $('fFirst').onclick = () => $('mFile').click(); $('fAct').replaceChildren(...Object.entries(Faces.acts).map(([value, textContent]) => el('option', { value, textContent }))); $('fAct').onchange = () => { setCast('act', $('fAct').value); if (!playing) play(); done(); };
  $('fOn').onclick = () => { setCast('off', chosen().every(i => castOf(i).off) ? undefined : true); syncFaces(); done(); }; for (const b of $('fPose').children) b.onclick = () => { setCast('pose', b.dataset.v === 'photo' ? undefined : b.dataset.v); syncFaces(); done(); };
  $('fPlace').replaceChildren(...Object.entries(PLACE).map(([k, spec]) => slider('cast:' + k, spec, () => castOf(chosen()[0])[k] ?? spec[4], v => { setCast(k, v === spec[4] ? undefined : v); $('fHome').disabled = false; }))); $('fHome').onclick = () => { for (const k of ['x', 'y', 'size']) setCast(k); syncFaces(); done(); };
  $('fWear').replaceChildren(...WEAR.map(([name, k, colors]) => { const pick = el('select', { id: 'w-' + k }, el('option', { value: '' }), ...Object.entries(Faces.menus[k]).map(([value, textContent]) => el('option', { value, textContent }))); pick.onchange = () => { setCast(k, pick.value); draw(); requestAnimationFrame(() => { syncFaces(); commit(); }); };
    return el('div', { className: 'row' }, el('label', { className: 'label', htmlFor: 'w-' + k, textContent: name }), pick, ...colors.map(c => { const i = el('input', { type: 'color', id: 'w-' + c, title: INK_NAMES[c] }); i.setAttribute('aria-label', INK_NAMES[c]); i.addEventListener('input', () => { setCast(c, i.value); if (MAKEUP[c]) { const [part, off, on] = MAKEUP[c]; for (const n of chosen()) if ((castOf(n)[part] || Faces.about(album, n).found[part]) === off) setCast(part, on, [n]); syncFaces(); } drag(true); draw(); }); i.addEventListener('change', () => { drag(false); commit(); }); return i; })); }));
  $('fBare').onclick = () => { for (const [part, off] of Object.values(MAKEUP)) setCast(part, off); draw(); requestAnimationFrame(() => { syncFaces(); commit(); }); };
  $('fNatural').onclick = () => { for (const k of [...WEAR.map(w => w[1]), ...Object.keys(INK_NAMES)]) setCast(k); draw(); requestAnimationFrame(() => { syncFaces(); commit(); }); };
  $('aboutOpen').onclick = () => { $('about').hidden = !$('about').hidden; if (!$('about').hidden) $('aboutClose').focus(); }; $('aboutClose').onclick = () => { $('about').hidden = true; $('aboutOpen').focus(); }; $('about').addEventListener('keydown', e => { if (e.key === 'Escape') $('aboutClose').click(); });
  /* Dragging somebody on the picture chooses and moves them. */
  const c = $('canvas'); let held = null; const spot = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  c.addEventListener('pointerdown', e => { if (state.style !== 'faces' || !album?.people.length || exporting || e.button) return; const [x, y] = spot(e), { w, h } = state.size, who = Faces.whoIsAt(album, f(), w, h, time, state.anim.dur, x, y); if (who < 0) return; e.preventDefault(); c.setPointerCapture(e.pointerId); c.classList.add('held'); if (album.people.length > 1) f().who = who; held = { who, x, y, from: [castOf(who).x || 0, castOf(who).y || 0] }; syncFaces(); });
  c.addEventListener('pointermove', e => { if (!held) return; const [x, y] = spot(e), { w, h } = state.size, m = Math.min(w, h) / 100 * (f().four && Faces.extras(f().look).four ? 0.5 : 1); for (const [k, d] of [['x', (x - held.x) * w / m + held.from[0]], ['y', (y - held.y) * h / m + held.from[1]]]) setCast(k, +d.toFixed(1) || undefined, [held.who]); syncFaces(); drag(true); draw(); });
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { if (held) { held = null; c.classList.remove('held'); drag(false); commit(); } });
}

/* ---- styles ---- */
let thumbTimer;
function thumbsSoon() { clearTimeout(thumbTimer); thumbTimer = setTimeout(thumbs, 350); }
const lensThumb = (f, w, h, seed) => { const p = lensParts(f, 0, seed); return { ...p, lens: lensOptics(f, state.lens, w, h, 0, state.anim.dur, 0) }; };
function thumbs() {
  const w = 168, h = 105, base = scene();
  for (const s of STYLES) { if (s.kind === 'custom' || s.id === 'blank') continue; if (s.kind === 'faces' && !album?.people.length) { faceIcon($('t-faces')); continue; }
    const px = renderer.pixels('thumb', w, h, { ...base, style: s.id, kind: s.kind, trace: s.trace, form: { ...formOf(s), width: formOf(s).width * 2.2, flows: s.kind === 'trace' ? formOf(s).flows * 0.6 : formOf(s).flows }, fx: { ...defaults(FX_FLAT), grain: 0, vignette: 0 }, alpha: false, custom: null, under: null, cast: null, foot: null, tape: null, lens: null, road: null, ...(s.id === 'outrun' ? roadParts(formOf(s), 0, presetColors(s.palette)) : {}), ...(s.kind === 'tape' ? tapeParts({ ...formOf(s), osd: 210 }, 0, base.seed) : {}), ...(s.kind === 'lens' ? lensThumb(formOf(s), w, h, base.seed) : {}), ...(s.kind === 'faces' ? faceParts(formOf(s), 0) : {}), time: 0, drift: 0, loop: 0, frame: 0, ...(s.palette ? { palette: rgbOf(presetColors(s.palette)) } : {}) });
    const img = new ImageData(w, h); for (let y = 0; y < h; y++) img.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    $('t-' + s.id).getContext('2d').putImageData(img, 0, 0); }
}
/* The panel of settings declared by the applied code. Built again only when that code changes. */
let builtFor = null;
function buildMine() {
  const on = state.style === 'custom', { code, list } = declared(), box = $('myGroup'); box.hidden = !on || !list.length;
  if (builtFor !== code) {
    builtFor = code; for (const k in sliders) if (k.startsWith('my:')) delete sliders[k]; const set = (k, v) => { (state.custom.values ||= {})[k] = v; };
    box.replaceChildren(el('h2', { textContent: 'From your code' }), ...list.map(s => {
      if (s.type === 'slider') return slider('my:' + s.key, s.spec, () => myValues()[s.key], v => set(s.key, v));
      const id = 'my-' + s.key, label = el('label', { className: 'label', htmlFor: id, textContent: s.name }), row = el('div', { className: 'row' }, label); row.dataset.key = s.key;
      if (s.type === 'color') { const c = el('input', { type: 'color', id }); c.addEventListener('input', () => { set(s.key, c.value); draw(); }); c.addEventListener('change', commit); row.append(c); }
      else if (s.type === 'text') { const c = el('input', { type: 'text', id, maxLength: 200, spellcheck: false }); c.addEventListener('input', () => { set(s.key, c.value); draw(); }); c.addEventListener('change', commit); row.append(c); }
      else { const b = el('button', { id, onclick: () => { set(s.key, !myValues()[s.key]); buildMine(); draw(); commit(); } }); row.append(b); }
      return row;
    }));
  }
  const v = myValues(); for (const row of box.querySelectorAll('.row')) { const x = row.lastChild, y = v[row.dataset.key]; if (x.tagName === 'INPUT') x.value = y; else { x.textContent = y ? 'On' : 'Off'; x.setAttribute('aria-pressed', y); } }
}
function setStyle(id) { state.style = id; const own = styleOf(id).palette; if (own && !state.seen.includes(id)) { state.seen.push(id); state.palette = presetColors(own); syncPalette(); thumbsSoon(); } syncStyle(); if (id === 'custom') { refreshCustomShader(); openEditor(); } draw(); commit(); }
function syncStyle() {
  const s = styleOf(state.style); press($('styles'), b => b.dataset.id === s.id);
  const use = useOf(s); buildMine(); for (const k in FORM) { sliders[k].box.hidden = !use.includes(k) || (['sfx', 'crackle', 'hiss'].includes(k) && !state.tape.tapeSound); sliders[k].call(s.names?.[k] || sliders[k].name); }
  $('formGroup').hidden = !use.some(k => !LENS_FORM[k]); for (const g of document.querySelectorAll('.lensPart')) g.hidden = s.id !== 'lens'; $('footGroup').hidden = !rigged(); $('lensGroup').hidden = s.id !== 'lens'; $('canvas').classList.toggle('aiming', s.id === 'lens'); $('glyphRow').hidden = s.id !== 'matrix' && !(rigged() && rig().footage === 'matrix') && !(s.id === 'faces' && state.faces.back === 'matrix'); $('tapeGroup').hidden = s.id !== 'camcorder'; $('titleGroup').hidden = s.id !== 'outrun' && !(rigged() && rig().footage === 'outrun') && !(s.id === 'faces' && state.faces.back === 'outrun'); syncTape(); syncFaces(); for (const k in sliders) sliders[k].show(); motionNote(); showTime();
}
function reseed() { state.seed = randomSeed(); $('seed').value = state.seed; draw(); commit(); }
function surprise() {
  const r = () => randomInt() / 4294967296, list = STYLES.filter(s => s.kind !== 'custom' && s.id !== 'blank' && (s.kind !== 'faces' || album?.people.length)), s = list[Math.floor(r() * list.length)], f = formOf(s);
  for (const k of ['flows', 'freq', 'length', 'width', 'warp', 'spread']) { const [, min, max, step] = FORM[k]; f[k] = +Math.min(max, Math.max(min, Math.round(f[k] * 2 ** ((r() - 0.5) * 1.5) / step) * step)).toFixed(3); }
  if (s.kind === 'tape') { const from = STYLES.filter(q => q.kind === 'field' && q.id !== 'blank' || q.kind === 'trace'); state.tape.footage = from[Math.floor(r() * from.length)].id; }
  if (s.kind === 'lens') { const looks = Object.keys(LENS_LOOKS), l = lensLook(looks[Math.floor(r() * looks.length)]); Object.assign(f, l.values); state.lens.shape = l.shape; if (!filming() && !(media && state.lens.footage === 'media')) state.lens.footage = r() < 0.5 ? 'lights' : ['waves', 'cells', 'orbits', 'rain', 'outrun', 'contours'][Math.floor(r() * 6)]; }
  if (s.kind === 'faces') { const looks = Object.keys(Faces.looks), backs = ['own', 'own', 'shapes', 'waves', 'cells', 'beams', 'contours', 'orbits']; state.faces.look = looks[Math.floor(r() * looks.length)]; state.faces.back = backs[Math.floor(r() * backs.length)]; }
  state.style = s.id; if (s.palette && !state.seen.includes(s.id)) state.seen.push(s.id); state.forms[s.id] = f; state.seed = randomSeed(); state.palette = r() < 0.4 ? PRESETS[Math.floor(r() * PRESETS.length)].colors.slice() : randomColors(3 + Math.floor(r() * 4));
  Object.assign(state.fx, { glow: Math.round(20 + r() * 60), glowSize: Math.round(20 + r() * 140), vignette: Math.round(r() * 40), grain: Math.round(r() * 8), chroma: r() < 0.3 ? Math.round(r() * 12) : 0, shine: r() < 0.25 ? Math.round(r() * 30) : 0, shineAngle: Math.round(r() * 360 - 180), backAngle: Math.round(r() * 360 - 180), blur: 0, hue: 0, exposure: 0 });
  syncAll(); draw(); commit(); thumbsSoon();
}
function syncAll() { $('seed').value = state.seed; syncSize(); syncPalette(); syncStyle(); fit(); loadCode(state.custom); $('dur').value = tidy(state.anim.dur); $('chars').value = state.chars; renderer.setGlyphs(state.chars); syncExport(); }

/* ---- saving the picture ---- */
const fileSeed = () => state.seed.replace(/[^\w-]+/g, '_').slice(0, 40) || 'seed';
function saveFile(blob, file) { const url = URL.createObjectURL(blob); el('a', { href: url, download: file }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000); notice(`Saved ${file} (${(blob.size / 1048576).toFixed(1)} MB)`); }
async function download() {
  if (exporting) return; const again = playing; if (playing) pause();
  const b = $('download'); b.disabled = true; b.textContent = 'Preparing…';
  await new Promise(r => setTimeout(r, 30));
  try {
    await readFaces(); if (filming()) await seekMedia(media, footTime(time) * state.anim.dur);
    const { w, h } = state.size, sc = scene(); let name = 'page'; const cv = $('canvas');
    if (sc.kind === 'custom' && state.custom.lang === 'js' && !(custom && custom.w === w && custom.h === h && jsKey === jobKey(jsJob(w, h, sc)))) { const data = await exportRunner.run(jsJob(w, h, sc)); sc.custom = { id: 'export' + data.id, w, h, data }; name = 'export'; }
    if (cv.width !== w || cv.height !== h) name = 'export';
    const px = renderer.pixels(name, w, h, sc); if (name === 'export') renderer.drop('export');
    const blob = await core.png(px, w, h, !state.alpha);
    saveFile(blob, `lumen-${state.style}-${fileSeed()}-${w}x${h}.png`); draw();
  } catch (e) { notice('The picture could not be saved: ' + e.message); }
  b.disabled = false; b.textContent = 'Download PNG'; if (again) play();
}

/* ---- code window ---- */
let snippets = store.get('snippets', []), current = store.get('current', null), draft = { lang: 'js', code: '' };
function keepSnippets() { store.set('current', current); if (!store.set('snippets', snippets)) codeStatus('The browser storage is full or blocked: snippets are not saved.', true); }
function openEditor() { $('editor').hidden = false; keepInView(); lineNumbers(); }
function keepInView() { const e = $('editor'), r = e.getBoundingClientRect(); e.style.left = Math.max(4, Math.min(innerWidth - Math.min(r.width, 200), r.left)) + 'px'; e.style.top = Math.max(4, Math.min(innerHeight - 60, r.top)) + 'px'; }
function lineNumbers() { const n = $('code').value.split('\n').length; $('lines').textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); $('lines').scrollTop = $('code').scrollTop; }
function loadCode(c, opened = false) { draft = { lang: c.lang, code: c.code, name: c.name, values: c.values, opened }; $('code').value = c.code; syncLang(); lineNumbers(); title(); }
function syncLang() { press($('lang'), b => b.dataset.lang === draft.lang); $('help').innerHTML = HELP[draft.lang] + HELP_SETTINGS + HELP_SOUND; }
function title() { const s = snippets.find(s => s.id === current); $('draftName').textContent = s ? s.name + (s.code !== draft.code || s.lang !== draft.lang ? ' (edited)' : '') : 'Not saved'; $('save').disabled = !!s && s.code === draft.code && s.lang === draft.lang && JSON.stringify(s.values || {}) === JSON.stringify(draftValues()); }
function apply() {
  try { codeSettings(draft.code, draft.lang); } catch (e) { codeStatus(e.message, true); return; }
  /* Newly opened code, or a changed @start line, puts those sliders back to where the code wants them. */
  const starts = c => { try { return codeSettings(c.code, c.lang).start; } catch { return {}; } }, want = starts(draft), fresh = draft.opened || JSON.stringify(want) !== JSON.stringify(starts(state.custom)), forms = state.forms.custom;
  if (fresh && forms) state.forms.custom = Object.fromEntries(Object.entries(forms).filter(([k]) => !(k in want)));
  const before = state.custom, values = draft.opened || before.name !== (draft.name || 'Custom') ? { ...draft.values } : before.values || {}; state.custom = { name: draft.name || 'Custom', lang: draft.lang, code: draft.code, values }; state.style = 'custom'; soundError = soundInfo = ''; codeStatus('Running…');
  if (!refreshCustomShader()) { state.custom = before; if (forms) state.forms.custom = forms; return; }
  draft.opened = false; for (const k in state.anim.tracks) if (k.startsWith('my:') && !mySpec(k)) delete state.anim.tracks[k];
  jsKey = ''; syncStyle(); draw(); commit(); if (codeSound()) currentSound().then(() => applied('Applied.'), soundFailed);
}
function freeName(base) { let n = base, i = 2; while (snippets.some(s => s.name === n)) n = `${base} ${i++}`; return n; }
/* The slider positions that belong to the code in the editor. */
function draftValues() { return state.custom.code === draft.code && !draft.opened ? { ...state.custom.values } : { ...draft.values }; }
function saveNew() { const s = { id: Date.now().toString(36) + randomInt().toString(36), name: freeName(draft.name && draft.name !== 'Custom' ? draft.name : 'Untitled'), lang: draft.lang, code: draft.code, values: draftValues() }; snippets.push(s); current = s.id; keepSnippets(); shelf(); title(); renameSnippet(s.id); }
function save() { const s = snippets.find(s => s.id === current); if (!s) return saveNew(); s.code = draft.code; s.lang = draft.lang; s.values = draftValues(); keepSnippets(); title(); codeStatus(`Saved “${s.name}”.`); }
function renameSnippet(id) {
  const s = snippets.find(s => s.id === id), li = [...$('saved').children].find(l => l.dataset.id === id); if (!s || !li) return;
  const input = el('input', { value: s.name }); input.setAttribute('aria-label', 'Snippet name'); li.replaceChildren(input); input.focus(); input.select(); let over = false;
  const end = keep => { if (over) return; over = true; const n = input.value.trim(); if (keep && n && n !== s.name) { s.name = ''; s.name = freeName(n); } keepSnippets(); shelf(); title(); };
  input.addEventListener('blur', () => end(true)); input.addEventListener('keydown', e => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') { e.stopPropagation(); end(false); } });
}
function shelf() {
  hideTools();
  $('saved').replaceChildren(...snippets.map(s => {
    const open = el('button', { className: 'open', textContent: s.name, title: `${s.name} (F2 to rename, right arrow for the buttons)` }), li = el('li', { className: s.id === current ? 'on' : '' }, open); li.dataset.id = s.id;
    open.onclick = () => { current = s.id; loadCode(s, true); keepSnippets(); shelf(); apply(); const again = [...$('saved').children].find(l => l.dataset.id === s.id); again.firstChild.focus(); };
    open.onkeydown = e => { if (e.key === 'F2') { e.preventDefault(); renameSnippet(s.id); } if (e.key === 'ArrowRight') { e.preventDefault(); showTools(s.id, li); $('snipRename').focus(); } };
    li.addEventListener('pointerenter', () => showTools(s.id, li)); li.addEventListener('pointerleave', hideSoon); open.addEventListener('focus', () => showTools(s.id, li)); return li; }));
  if (!snippets.length) $('saved').append(el('li', { className: 'none', textContent: 'Nothing saved yet' }));
}
/* Rename and Delete float beside the list, next to the name under the pointer: never on the name itself. */
let toolsFor = null, toolsTimer;
function showTools(id, li) {
  clearTimeout(toolsTimer); const box = $('snipTools'), row = li.getBoundingClientRect(), list = document.querySelector('.shelf').getBoundingClientRect(), win = $('editor').getBoundingClientRect();
  if (row.bottom < list.top + 4 || row.top > list.bottom - 4 || li.querySelector('input')) { hideTools(); return; }
  if (toolsFor !== id) unsure(); toolsFor = id; box.hidden = false;
  const narrow = list.width > win.width * 0.7;   // on a phone the list takes the whole width
  box.style.left = narrow ? '' : `${list.right - win.left - 3}px`; box.style.right = narrow ? '8px' : ''; box.style.top = `${row.top - win.top + (row.height - box.offsetHeight) / 2 - 1}px`;
}
function hideSoon() { clearTimeout(toolsTimer); toolsTimer = setTimeout(() => { if (!$('snipTools').matches(':hover, :focus-within')) hideTools(); }, 350); }
function hideTools() { clearTimeout(toolsTimer); toolsFor = null; unsure(); $('snipTools').hidden = true; }
function unsure() { const d = $('snipDelete'); d.classList.remove('sure'); d.textContent = 'Delete'; }
function setupTools() {
  const box = $('snipTools'), del = $('snipDelete'), back = e => { if (e.key !== 'ArrowLeft' && e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation(); const li = [...$('saved').children].find(l => l.dataset.id === toolsFor); unsure(); li?.firstChild.focus(); };
  box.addEventListener('pointerenter', () => clearTimeout(toolsTimer)); box.addEventListener('pointerleave', hideSoon); box.addEventListener('focusout', hideSoon); box.addEventListener('keydown', back); document.querySelector('.shelf').addEventListener('scroll', hideTools);
  $('snipRename').onclick = () => { const id = toolsFor; hideTools(); renameSnippet(id); };
  del.onclick = () => { const s = snippets.find(x => x.id === toolsFor); if (!s) return hideTools(); if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Sure?'; return; }
    snippets = snippets.filter(x => x.id !== s.id); if (current === s.id) current = null; keepSnippets(); shelf(); title(); codeStatus(`Deleted “${s.name}”. Its code stays in the editor if it was open.`); };
}
function setupEditor() {
  const code = $('code');
  code.addEventListener('input', () => { draft.code = code.value; lineNumbers(); title(); });
  code.addEventListener('scroll', () => { $('lines').scrollTop = code.scrollTop; });
  code.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); apply(); }
    else if (e.key === 'Tab' && !e.shiftKey && !e.altKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
  });
  $('editor').addEventListener('keydown', e => { if (e.key === 's' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } if (e.key === 'Escape') $('editor').hidden = true; });
  for (const b of $('lang').children) b.onclick = () => { draft.lang = b.dataset.lang; syncLang(); title(); };
  $('helpToggle').onclick = () => { const h = $('help'); h.hidden = !h.hidden; $('helpToggle').setAttribute('aria-expanded', !h.hidden); };
  $('apply').onclick = apply; $('save').onclick = save; $('saveAs').onclick = saveNew; $('closeEditor').onclick = () => { $('editor').hidden = true; };
  $('examples').replaceChildren(...EXAMPLES.map(x => el('li', {}, el('button', { className: 'open', textContent: x.name, onclick: () => { current = null; loadCode(x, true); keepSnippets(); shelf(); apply(); } }))));
  const grip = $('grip'), win = $('editor'); let from = null;
  grip.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = win.getBoundingClientRect(); from = [e.clientX - r.left, e.clientY - r.top]; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => { if (from) { win.style.left = e.clientX - from[0] + 'px'; win.style.top = e.clientY - from[1] + 'px'; } });
  for (const t of ['pointerup', 'pointercancel']) grip.addEventListener(t, () => { if (from) { from = null; keepInView(); } });
  shelf();
}

/* ---- start ---- */
async function start() {
  core = await Core.load(WASM); renderer = new Renderer($('canvas'), core); runner = new CodeRunner(); exportRunner = new CodeRunner(60000); soundRunner = new CodeRunner(20000);
  $('canvas').addEventListener('webglcontextlost', e => { e.preventDefault(); notice('The GPU was reset. Reload the page to continue.'); });
  $('styles').replaceChildren(...STYLES.map(s => { const pic = s.kind === 'custom' || s.id === 'blank' ? el('span', { className: 'glyph', textContent: s.kind === 'custom' ? '{ }' : 'fx' }) : el('canvas', { id: 't-' + s.id, width: 168, height: 105 }); const b = el('button', { onclick: () => setStyle(s.id) }, pic, s.name); b.dataset.id = s.id; return b; }));
  $('ratios').replaceChildren(...RATIOS.map(([a, b], i) => { const e = el('button', { textContent: `${a}:${b}`, onclick: () => { if (state.size.ratio < 0) state.size.mp = +(state.size.w * state.size.h / 1e6).toFixed(2); state.size.ratio = i; fromRatio(); sizeChanged(); } }); e.dataset.i = i; return e; }));
  $('mps').replaceChildren(...[1, 2, 3, 4].map(n => { const e = el('button', { textContent: n, onclick: () => setMp(n) }); e.dataset.mp = n; return e; }));
  const setMp = v => { if (v <= 0) return; state.size.mp = v; if (state.size.ratio < 0) { const s = state.size, k = Math.sqrt(v * 1e6 / (s.w * s.h)); s.w *= k; s.h *= k; clampSize(); } else fromRatio(); sizeChanged(); };
  field($('mp'), () => $('mp').value, setMp);
  for (const [id, k] of [['width', 'w'], ['height', 'h']]) field($(id), () => state.size[k], v => { if (Math.round(v) === state.size[k]) return; state.size[k] = v; state.size.ratio = -1; clampSize(); sizeChanged(); });
  $('swap').onclick = () => { const s = state.size; [s.w, s.h] = [s.h, s.w]; const r = RATIOS[s.ratio]; s.ratio = r ? RATIOS.findIndex(q => q[0] === r[1] && q[1] === r[0]) : -1; sizeChanged(); };
  for (const b of $('output').children) b.onclick = () => { state.alpha = b.dataset.alpha === '1'; syncSize(); draw(); commit(); };
  $('presets').replaceChildren(...PRESETS.map(p => { const b = el('button', { title: `${p.name}, ${p.colors.length} colors`, onclick: () => setPalette(p.colors.slice()) }); b.style.background = `linear-gradient(90deg, ${p.colors.map((c, i, a) => `${c} ${i / a.length * 100}% ${(i + 1) / a.length * 100}%`).join(',')})`; b.setAttribute('aria-label', b.title); b.dataset.k = p.colors.join(); return b; }));
  $('fewer').onclick = () => setPalette(state.palette.slice(0, -1)); $('more').onclick = () => setPalette([...state.palette, randomColors(2)[1]]);
  $('shuffle').onclick = () => { const p = state.palette.slice(), was = p.join(); for (let n = 0; n < 9 && p.join() === was; n++) for (let i = p.length - 1; i > 0; i--) { const j = randomInt() % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } setPalette(p); };
  const recolor = () => setPalette(randomColors(state.palette.length)); $('recolor').onclick = recolor;
  const setForm = (k, v) => { (state.forms[state.style] ||= {})[k] = v; };
  const formGroup = group('Form', Object.entries(FORM).filter(([k]) => !LENS_FORM[k]).map(([k, s]) => slider(k, s, () => form()[k], v => setForm(k, v)))); formGroup.id = 'formGroup';
  const chars = el('input', { id: 'chars', placeholder: 'Kana and digits, or type your own', spellcheck: false }); chars.setAttribute('aria-label', 'Characters');
  chars.addEventListener('input', () => { state.chars = chars.value; renderer.setGlyphs(state.chars); draw(); }); chars.addEventListener('change', commit);
  formGroup.append(el('div', { className: 'row', id: 'glyphRow' }, el('span', { className: 'label', textContent: 'Characters' }), chars));
  const lensGroups = Object.entries(LENS_GROUPS).map(([t, spec]) => { const g = group(t, Object.entries(spec).map(([k, s]) => slider(k, s, () => form()[k], v => { setForm(k, v); syncLens(); }))); g.className = 'lensPart'; return g; });
  $('groups').replaceChildren(...lensGroups, formGroup, ...Object.entries(FX).map(([t, spec]) => group(t, Object.entries(spec).map(([k, s]) => slider(k, s, () => state.fx[k], v => { state.fx[k] = v; })))));
  $('seed').addEventListener('input', () => { state.seed = $('seed').value; draw(); }); $('seed').addEventListener('change', commit); $('reseed').onclick = reseed;
  $('motions').replaceChildren(...Object.keys(MOTION_SETS).map(n => el('button', { textContent: n, onclick: () => setMotion(n) })), el('button', { textContent: 'None', onclick: () => setMotion('') }));
  $('play').onclick = () => playing ? pause() : play();
  $('scrub').addEventListener('input', () => { playing = false; player.stop(); time = Math.min(+$('scrub').value, 0.9999); drag(true); showTime(); draw(); });
  field($('dur'), () => tidy(state.anim.dur), v => { state.anim.dur = Math.min(600, Math.max(0.2, v)); showTime(); syncExport(); commit(); });
  for (const [id, k] of [['xFormat', 'format'], ['xSize', 'size'], ['xFps', 'fps'], ['xQuality', 'quality'], ['xRepeat', 'repeat']]) for (const b of $(id).children) b.onclick = () => { state.video[k] = k === 'format' ? b.dataset.v : +b.dataset.v; syncExport(); commit(); };
  $('openExport').onclick = () => { $('exporter').hidden = !$('exporter').hidden; syncExport(); }; $('xGo').onclick = exportVideo; $('xCancel').onclick = () => { if (abort) abort.abort(); else $('exporter').hidden = true; };
  $('surprise').onclick = surprise; $('download').onclick = download; $('reset').onclick = () => { state.forms = {}; for (const c of state.faces.cast) if (c) for (const k in PLACE) delete c[k]; state.custom.values = {}; state.fx = defaults(FX_FLAT); syncStyle(); draw(); commit(); };
  $('undo').onclick = () => travel(past, future); $('redo').onclick = () => travel(future, past);
  $('zoom').onclick = () => { const on = $('view').classList.toggle('full'); $('zoom').setAttribute('aria-pressed', on); fit(); };
  addEventListener('keydown', e => {
    const typing = /^(TEXTAREA|SELECT)$/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && e.target.type !== 'range');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click(); return; }
    if (exporting || typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); reseed(); }
    if (e.key === 'k') $('play').click(); if (e.key === 'r') surprise(); if (e.key === 'p') recolor(); if (e.key === 'd' && !$('download').disabled) download();
  });
  new ResizeObserver(fit).observe($('view')); setupEditor(); setupTools(); setupTape(); setupLens(); setupMedia(); $('fRetry').onclick = () => { missing = false; readFaces(); }; syncAll(); historyButtons(); refreshCustomShader(); draw();
  requestAnimationFrame(() => setTimeout(thumbs, 60));
}
start().catch(e => { $('info').textContent = 'Lumen could not start: ' + e.message; });
