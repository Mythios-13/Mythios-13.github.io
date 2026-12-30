/* The Camcorder style: another style is the footage, worn by tape glitches, with the viewfinder text burnt in. */

/* 5 x 7 dot font from space to Z: five columns per character, top dot in the lowest bit. */
const DOTS = '0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0008070300 001c224100 0041221c00 2a1c7f1c2a 08083e0808 0050300000 0808080808 0060600000 2010080402 3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543'.split(' ').map(h => h.match(/../g).map(x => parseInt(x, 16)));
/* Accents as dots [column, row] around the letter, by combining mark. */
const MARKS = { '\u0301': [[3, -3], [2, -2]], '\u0300': [[1, -3], [2, -2]], '\u0302': [[2, -3], [1, -2], [3, -2]], '\u0308': [[1, -2], [3, -2]], '\u0303': [[1, -2], [2, -3], [3, -2]], '\u030a': [[2, -3], [2, -2]], '\u0327': [[2, 7], [1, 8]] };
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const DATE_STYLES = { us: 'DEC. 24 1998', eu: '24.12.1998', iso: '1998-12-24', short: "24 DEC '98" };
const TAPE = { footage: 'waves', status: 'REC', caption: '', date: '1998-12-24', time: '23:47:05', dateStyle: 'us', h12: true, runs: true, showDate: true, showTime: true, counter: true, battery: true, frame: true, color: '#ffffff', fit: 'fill', original: true, tapeSound: false };

/* What the viewfinder says after `seconds` of recording. */
function tapeText(tape, seconds) {
  const two = v => String(v).padStart(2, '0'), n = (s, re, d) => (re.exec(s || '') || d).slice(1).map(Number), gone = Math.floor(seconds + 1e-6);
  const [y, mo, d] = n(tape.date, /^(\d+)-(\d+)-(\d+)/, [0, 1998, 12, 24]), [h, mi, s = 0] = n(tape.time, /^(\d+):(\d+)(?::(\d+))?/, [0, 0, 0, 0]).map(v => v || 0);
  const at = new Date(0); at.setUTCFullYear(y, mo - 1, d); at.setUTCHours(h, mi, s + (tape.runs ? gone : 0));
  const Y = at.getUTCFullYear(), M = at.getUTCMonth(), D = at.getUTCDate(), H = at.getUTCHours();
  const date = { us: `${MONTHS[M]}. ${D} ${Y}`, eu: `${two(D)}.${two(M + 1)}.${Y}`, iso: `${Y}-${two(M + 1)}-${two(D)}`, short: `${D} ${MONTHS[M]} '${two(Y % 100)}` }[tape.dateStyle];
  const clock = `${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())}`;
  return { status: tape.status.trim(), blink: seconds % 1 < 0.6, caption: tape.caption.trim(), date: tape.showDate ? date : '', time: tape.showTime ? (tape.h12 ? `${H < 12 ? 'AM' : 'PM'} ${String(H % 12 || 12).padStart(2)}:${clock}` : `${two(H)}:${clock}`) : '', counter: tape.counter ? `${Math.floor(gone / 3600)}:${two(Math.floor(gone / 60) % 60)}:${two(gone % 60)}` : '', battery: tape.battery, frame: tape.frame, color: tape.color };
}

/* Draws the viewfinder; the short side is 720 pixels. */
function drawTapeText(canvas, w, h, t, scale) {
  const k = 720 / Math.min(w, h), W = canvas.width = Math.round(Math.min(w * k, 4096)), H = canvas.height = Math.round(Math.min(h * k, 4096)), g = canvas.getContext('2d', { willReadFrequently: true });
  const dot = Math.max(0.5, 3.9 * scale), mx = Math.max(W * 0.06, 34), my = Math.max(H * 0.06, 34), row = dot * 11;
  const plain = s => s.toUpperCase().normalize('NFD').match(/\P{M}\p{M}*/gu) || [], wide = s => plain(s).length * 6 * dot - dot;
  const paint = (draw, color) => { g.fillStyle = 'rgba(0,0,0,.6)'; g.save(); g.translate(dot * 0.7, dot * 0.7); draw(); g.restore(); g.fillStyle = color; draw(); };
  const say = (text, x, y, color = t.color, max = W - 2 * mx) => {
    const fit = Math.min(1, max / Math.max(wide(text), 1));
    paint(() => { g.save(); g.translate(x, y); g.scale(fit, 1); plain(text).forEach((c, i) => { const cols = DOTS[c.codePointAt(0) - 32], cx = i * 6 * dot;
      if (cols) for (const m of [...c].slice(1)) for (const [a, b] of MARKS[m] || []) g.fillRect(cx + a * dot, b * dot, dot * 1.12, dot * 1.12);
      if (cols) cols.forEach((bits, a) => { for (let b = 0; b < 7; b++) if (bits >> b & 1) g.fillRect(cx + a * dot, b * dot, dot * 1.12, dot * 1.12); });
      else { g.font = `700 ${dot * 8}px ui-monospace, Menlo, Consolas, monospace`; g.textBaseline = 'alphabetic'; g.fillText(c, cx, dot * 7, dot * 6); } }); g.restore(); }, color);
  };
  const right = (text, y, color) => say(text, W - mx - Math.min(wide(text), W - 2 * mx), y, color);
  if (t.status) {
    const kind = plain(t.status).join(''), icon = /^REC/.test(kind) ? 'rec' : /^PLAY/.test(kind) ? 'play' : /^(PAUSE|STILL)/.test(kind) ? 'pause' : '', s = dot * 7;
    if (icon === 'rec') { if (t.blink) paint(() => { g.beginPath(); g.arc(mx + s / 2, my + s / 2, s * 0.5, 0, 7); g.fill(); }, '#ff2a1f'); }
    else if (icon === 'play') paint(() => { g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + s * 0.9, my + s / 2); g.lineTo(mx, my + s); g.fill(); }, t.color);
    else if (icon) paint(() => { g.fillRect(mx, my, s * 0.3, s); g.fillRect(mx + s * 0.5, my, s * 0.3, s); }, t.color);
    say(t.status, mx + (icon ? s * 1.5 : 0), my, t.color, W * 0.5 - mx);
  }
  let top = my;
  if (t.battery) { const bw = dot * 15, bh = dot * 7, x = W - mx - bw; paint(() => { g.fillRect(x, top, bw - dot * 1.5, dot); g.fillRect(x, top + bh - dot, bw - dot * 1.5, dot); g.fillRect(x, top, dot, bh); g.fillRect(x + bw - dot * 2.5, top, dot, bh); g.fillRect(x + bw - dot * 1.5, top + dot * 2, dot * 1.5, dot * 3); for (let i = 0; i < 2; i++) g.fillRect(x + dot * (2 + i * 3.6), top + dot * 2, dot * 2.6, dot * 3); }, t.color); top += row; }
  if (t.counter) right(t.counter, top);
  let low = H - my - dot * 7; const left = Math.max(t.date ? wide(t.date) : 0, t.time ? wide(t.time) : 0);
  if (t.caption && left + wide(t.caption) + dot * 12 <= W - 2 * mx) right(t.caption, low); else if (t.caption) { say(t.caption, mx, low); low -= row; }
  if (t.date) { say(t.date, mx, low); low -= row; }
  if (t.time) say(t.time, mx, low);
  if (t.frame) { const s = Math.min(W, H) * 0.055, x0 = W * 0.27, x1 = W * 0.73, y0 = H * 0.27, y1 = H * 0.73, b = Math.max(1, dot * 0.6); paint(() => { for (const [x, y, a, c] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.fillRect(a > 0 ? x : x - s, c > 0 ? y : y - b, s, b); g.fillRect(a > 0 ? x : x - b, c > 0 ? y : y - s, b, s); } g.fillRect(W / 2 - s * 0.35, H / 2 - b / 2, s * 0.7, b); g.fillRect(W / 2 - b / 2, H / 2 - s * 0.35, b, s * 0.7); }, t.color); }
  return g.getImageData(0, 0, W, H);
}

/* Everything the shader needs at moment t of a loop of `dur` seconds. Whole repeats keep the loop closed. */
function tapeMotion(t, dur, f, seed) {
  /* Slower also means rarer: an accident lasts a little longer, and the calm between two grows much more. */
  const pace = Math.max(f.pace, 0) / 100, hold = pace < 1 ? Math.sqrt(Math.max(pace, 0.04)) : 1, start = 0.2 * hold + f.evolve, slots = pace ? Math.max(1, Math.round(dur / 1.4 * pace)) : 0, first = Math.floor(start), place = start + t * slots, a = Math.PI * 2 * t, c = Math.max(1, Math.round(dur / 4)), s = f.shake / 100;
  return {
    uPhase: place - Math.floor(place), uSlot: slots ? first + (Math.floor(place) - first) % slots : first, uHold: hold, uAccident: [...dice(slots ? first + (Math.floor(place) - first) % slots : first, 3, 5 + (seed & 255) / 2.56 * 97), 0], uBeat: Math.floor(t * dur * 24 * pace + 1e-6) + Math.floor(f.evolve * 24), uTick: Math.floor(t * dur * 24 + 1e-6) + Math.floor(f.evolve * 24),
    uRoll: (((seed >>> 8 & 255) / 256 + t * (pace ? Math.max(1, Math.round(dur / 6 * pace)) : 0) + f.evolve * 0.3) % 1 + 1) % 1,
    uShake: [0.013 * s * (Math.sin(a * c + 1) + 0.5 * Math.sin(a * (2 * c + 1) + 2)), 0.016 * s * (Math.sin(a * c + 4) + 0.5 * Math.sin(a * (3 * c + 1)))],
    tTrack: f.track / 100, tGlitch: f.glitch / 100, tJitter: f.jitter / 100, tBleed: f.bleed / 100, tWear: f.wear / 100, tHead: f.head / 100, tFade: f.faded / 100, tShake: s
  };
}

FIELDS.blue = `vec4 field(vec2 p){ return vec4(0.004, 0.012, 0.62, 1.0); }`;

GLSL.tape = () => HEAD + FIELD_LIB + `
uniform sampler2D uFoot, uOsd; uniform vec2 uShake; uniform vec4 uAccident;
uniform float uTick, uBeat, uHold, uPhase, uSlot, uRoll, tTrack, tGlitch, tJitter, tBleed, tWear, tHead, tFade, tShake;
const mat3 TO = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
const mat3 FROM = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
vec3 dice(float a, float b, float c){ return hash3(vec3(a, b, c + uSeed.x * 97.0)); }
/* Footage and text as the camera recorded them, roughly in display brightness. */
vec4 shot(vec2 p){
  vec2 q = (p - 0.5) / (1.0 + 0.06 * abs(tShake)) + 0.5 + uShake; vec4 f = texture(uFoot, vec2(q.x, 1.0 - q.y)); f.rgb = sqrt(clamp(f.rgb, 0.0, 1.0));
  vec4 o = texture(uOsd, p); float seen = step(0.0, p.x) * step(p.x, 1.0);
  return vec4(mix(f.rgb, sqrt(o.rgb), o.a) * seen, max(f.a, o.a));
}
void main(){
  vec2 st = vec2(uv.x, 1.0 - uv.y); float sh = min(uSize.x, uSize.y), wide = sh / uSize.x, line = floor(st.y * uSize.y / sh * 480.0), y = st.y;
  vec3 r = dice(line, uBeat, 1.0), g = uAccident.xyz, beat = dice(uBeat, 8.0, 9.0);
  /* One possible accident per slot of time: tearing, rolling, colour loss or a storm of dropouts. */
  float when = uPhase / uHold, on = step(g.x, tGlitch * 1.1 - 0.02) * smoothstep(0.0, 0.05, when) * (1.0 - smoothstep(0.3 + 0.4 * g.z, 0.36 + 0.4 * g.z, when));
  float amp = on * (0.45 + 0.55 * beat.x) * (0.5 + tGlitch); int kind = int(g.y * 4.0);
  float dx = (r.x - 0.5) * 0.010 * tJitter + sin(line * 0.045 + uBeat * 1.3) * 0.0028 * tJitter;
  float black = 0.0, snow = 0.0, hueTurn = 0.0, storm = 0.0;
  float d = abs(y - uRoll); d = min(d, 1.0 - d); float band = exp(-d * d / 0.0022) * tTrack;
  dx += band * ((r.y - 0.5) * 0.16 + 0.05); snow += band * step(0.42, dice(line, uTick, 12.0).x) * 0.9;
  float foot = smoothstep(1.0 - 0.045 * min(tHead * 1.6, 2.0), 1.0, y) * step(0.001, tHead);
  dx += foot * (0.10 + 0.26 * foot * tHead + (r.z - 0.5) * 0.10); snow += foot * 0.45;
  if (on > 0.0) {
    dx += amp * 0.035 * sin(y * 9.0 + uBeat * 0.9);
    if (kind == 0 || kind == 3) { float n = 5.0 + 16.0 * g.z, blk = floor(y * n + beat.y * 3.0); vec3 b = dice(blk, floor(uBeat / 2.0), uSlot + 20.0); if (b.x < 0.5) { dx += (b.y - 0.5) * 0.55 * amp; hueTurn += (b.z - 0.5) * 2.0 * amp; } }
    if (kind == 1) { float off = fract(when * 2.6) * on; y = fract(y + (g.z > 0.5 ? off : 1.0 - off)); black = 1.0 - smoothstep(0.012, 0.03, min(y, 1.0 - y)); dx += amp * 0.12 * exp(-min(y, 1.0 - y) * 14.0); }
    if (kind == 2) hueTurn += amp * (2.2 + 1.5 * sin(line * 0.02 + uBeat));
    if (kind == 3) storm = amp;
  }
  vec2 p = vec2(st.x + dx * wide, y);
  /* The tape keeps brightness fairly sharp, but smears colour far to the right. */
  float soft = (0.0012 + 0.0022 * tBleed) * wide; vec4 a = shot(p) * 0.4 + (shot(p - vec2(soft, 0.0)) + shot(p + vec2(soft, 0.0))) * 0.3;
  vec3 yiq = TO * a.rgb; vec2 iq = vec2(0.0); float w = 0.0;
  if (tBleed != 0.0) { for (int i = 0; i < 10; i++) { float t = (float(i) + r.z * 0.5) / 9.0, k = 1.0 - 0.75 * t; iq += (TO * shot(p - vec2((t * 0.062 - 0.012) * tBleed * wide, 0.0)).rgb).yz * k; w += k; } iq /= w; } else iq = yiq.yz;
  float ghost = dot(shot(p - vec2(0.024 * wide, 0.0)).rgb, vec3(0.299, 0.587, 0.114)); yiq.x += (yiq.x - ghost) * 0.16 * tBleed;
  iq *= rot(hueTurn + (r.y - 0.5) * 0.25 * tWear); iq *= (1.0 + (kind == 2 ? 1.4 * amp : 0.0)) * (1.0 - 0.6 * tFade) * (1.0 - band * 0.8);
  /* Grain of the tape, and dropouts: short white scratches with a fading tail. */
  float cell = st.x / wide * 480.0; vec3 n = dice(floor(cell / 1.6), line, uTick + 31.0);
  float lum = yiq.x + (n.x - 0.5) * 0.30 * tWear * (0.5 + 0.5 * a.a), light = 0.0; snow = min(snow + storm * 0.25, 1.5);
  light += snow * smoothstep(0.35, 1.0, dice(floor(cell / (3.0 + 9.0 * r.x)), line, uTick + 57.0).x);
  vec3 q = dice(floor(line / 2.0), uBeat, 71.0); if (q.x < 0.011 * tWear + 0.10 * storm) { float x = (st.x - q.y) / (0.04 + 0.30 * q.z * q.z); light += step(0.0, x) * exp(-3.0 * x) * step(0.25, n.y) * 0.9; }
  vec3 c = FROM * vec3(lum, iq); c = mix(c, c * 0.80 + vec3(0.075, 0.065, 0.085) * a.a, tFade) + light;
  c = clamp(c, 0.0, 1.0) * (1.0 - black); outColor = vec4(c * c, clamp(max(max(a.a, light), black), 0.0, 1.0));
}`;
