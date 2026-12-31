/* The styles. Each one draws the same rig its own way, on an ordinary canvas, in photo pixels. */
const rgb = (c, a = 1) => `rgba(${c.map(v => Math.round(clamp(v, 0, 255))).slice(0, 3)},${a})`, shade = (c, k) => c.map(v => v * k), tone = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const vivid = (c, k) => { const y = lum(c); return c.map(v => clamp(y + (v - y) * k, 0, 255)); }, grey = c => { const y = lum(c); return [y, y, y]; };
function curve(g, l, closed = false, fresh = true) {
  if (fresh) g.beginPath(); const n = l.length, at = i => closed ? l[(i + n) % n] : l[clamp(i, 0, n - 1)]; g.moveTo(l[0][0], l[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); }
  if (closed) g.closePath();
}
const fill = (g, l, color) => { curve(g, l, true); g.fillStyle = color; g.fill(); };
const loops = (g, list) => { g.beginPath(); for (const l of list) if (l.length > 2) curve(g, l, true, false); };
/* Even points along a smooth line. */
function along(l, gap, closed = false) { const n = l.length, at = i => closed ? l[(i + n) % n] : l[clamp(i, 0, n - 1)], fine = []; for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < 8; k++) { const t = k / 8, q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); fine.push([q(0), q(1)]); } } fine.push(closed ? fine[0].slice() : l[n - 1].slice(0, 2)); const out = [fine[0]]; let left = gap; for (let i = 1; i < fine.length; i++) { const a = fine[i - 1], b = fine[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (left <= d && d > 0) { out.push([mix(a[0], b[0], left / d), mix(a[1], b[1], left / d)]); left += gap; } left -= d; } return out; }
const rough = (x, seed) => { const h = i => { let v = Math.imul(i ^ seed * 7919, 374761393); v = Math.imul(v ^ v >>> 13, 1274126177); return ((v ^ v >>> 16) >>> 0) / 2147483648 - 1; }, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(h(i), h(i + 1), u); };
/* A pen line: its width breathes, its path wavers, its ends thin out. */
function pen(g, l, width, { seed = 1, wave = 1, closed = false, thin = 0.75, color = '#111', u = 10 } = {}) {
  if (l.length < 2) return; const gap = Math.max(0.12 * u, 0.7), p = along(l, gap, closed), n = p.length, a = [], b = []; if (n < 3) return;
  for (let i = 0; i < n; i++) { const q = p[Math.max(0, i - 1)], r = p[Math.min(n - 1, i + 1)], d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, nx = -(r[1] - q[1]) / d, ny = (r[0] - q[0]) / d, t = i / (n - 1), edge = closed ? 1 : mix(1, Math.min(1, Math.sin(Math.PI * t) * 1.9), thin), fade = closed ? Math.min(1, 12 * t, 12 * (1 - t)) : 1, off = rough(i * gap / u * 0.55, seed) * 0.11 * u * wave * fade, w = width * (0.82 + 0.3 * rough(i * gap / u * 0.8, seed + 50) * wave) * edge / 2; a.push([p[i][0] + nx * (off + w), p[i][1] + ny * (off + w)]); b.push([p[i][0] + nx * (off - w), p[i][1] + ny * (off - w)]); }
  g.beginPath(); a.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (closed) { g.closePath(); b.reverse().forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } else b.reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fillStyle = color; g.fill();
}

/* ---- shapes shared by the styles ---- */
/* The edge of the face as seen: the farthest point in every direction. */
function edgeOf(q) {
  const c = [0, 1].map(k => PART.oval.reduce((s, i) => s + q.p[i][k], 0) / PART.oval.length), N = 48, r = new Float32Array(N), ang = [];
  const dense = along(q.list(PART.oval), q.u * 0.4, true); for (const p of [...dense, ...q.p.slice(0, 468)]) { const a = Math.atan2(p[1] - c[1], p[0] - c[0]), i = Math.round((a / Math.PI / 2 + 1) * N) % N, d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d > r[i]) r[i] = d; }
  for (let i = 0; i < N; i++) { if (!r[i]) r[i] = (r[(i + 1) % N] + r[(i + N - 1) % N]) / 2; ang.push(i / N * Math.PI * 2); }
  const s = r.map((v, i) => (r[(i + N - 1) % N] + 2 * v + r[(i + 1) % N]) / 4); return ang.map((a, i) => [c[0] + Math.cos(a) * s[i], c[1] + Math.sin(a) * s[i]]);
}
const grown = (l, c, k) => l.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]), middle = l => [0, 1].map(k => l.reduce((s, p) => s + p[k], 0) / l.length);
/* Everything a face needs, ready to draw. `eye` enlarges the eyes. */
function anatomy(q, eye = 1) {
  const P = q.person, list = i => q.list(i), side = P.R[0][2], a = { edge: edgeOf(q) };
  a.eyes = PART.eyes.map(e => { const c = middle(list([e.out, e.in])), big = l => grown(l, c, eye), up = big(list(e.up)), low = big(list(e.low)), ir = big(list(e.iris)), r = Math.max(...ir.slice(1).map(p => Math.hypot(p[0] - ir[0][0], p[1] - ir[0][1]))), foreshort = Math.min(...ir.slice(1).map(p => Math.hypot(p[0] - ir[0][0], p[1] - ir[0][1]))) / r; return { up, low, shape: [...up, ...low.slice(1, -1).reverse()], iris: ir[0], r, foreshort, fold: big(list(e.fold)), bag: big(list(e.bag)), brow: [...list(e.brow), ...list(e.under).reverse()], browTop: list(e.brow), browLow: list(e.under), wide: Math.hypot(up[0][0] - up[8][0], up[0][1] - up[8][1]) }; });
  a.lipUp = list(PART.lipUp); a.lipLow = list(PART.lipLow); a.inUp = list(PART.inUp); a.inLow = list(PART.inLow); a.gap = Math.hypot(a.inUp[5][0] - a.inLow[5][0], a.inUp[5][1] - a.inLow[5][1]) / q.u;
  a.bridge = list(PART.bridge); a.wings = PART.wings.map(list); a.wing = PART.wing.map(list); a.folds = PART.fold.map(list); a.turn = side;
  a.ears = [-1, 1].map(k => { const y = k < 0 ? 0 : 1, m = [0, 1, 2].map(j => PART.ear[y].reduce((s, i) => s + q.f[i][j], 0) / 4), base = [m[0] + k * 0.1, m[1] + 0.9, m[2] - 1.2], ring = []; for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2, x = Math.cos(t), v = Math.sin(t); ring.push([base[0] + k * (0.5 + x * 1.0 + v * 0.35) , base[1] + v * 2.75 - 0.2 * x, base[2] - 1.1 - x * 1.0]); } const shape = ring.map(q.place), seenBy = P.maskAt(...P.seen[PART.ear[y][1]].slice(0, 2)); return { shape, near: k * side < 0.2, hidden: P.hair.hangs || (P.bald ? false : seenBy > 2) }; });
  const g = P.glasses; if (g?.worn) { const guide = i => [q.p[i][0] - P.seen[i][0], q.p[i][1] - P.seen[i][1]], k = [PART.eyes[0], PART.eyes[1]].map(e => { const [u, v] = [guide(e.out), guide(e.in)]; return [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; }); a.glasses = g.eyes.map((e, i) => smooth(e.pts, 0.5 * q.u, 6).map(([x, y]) => [x + k[i][0], y + k[i][1]])); }
  /* Beard: under a line from the ears to the mouth, with the lip. */
  const kind = BEARDS[P.style.beard]; a.lipRoom = [...a.lipUp, ...a.lipLow.slice(1, -1).reverse()]; a.beard = kind.dense || 0; a.beardColor = P.found.beard === 'none' ? P.color.hair : tone(P.color.beard, P.color.hair, 0.35); if (a.beard) a.beardShape = beardOf(q, kind.only);
  return a;
  
  return a;
}
/* The bearded part of the face, cut out of the turned mesh: only triangles facing us, along a line set on the average face. */
function beardOf(q, only) {
  const top = (x, y) => { x = Math.abs(x); const under = x < 1.7 ? mix(-2.35, -2.75, x / 1.7) : x < 3.5 ? mix(-2.75, -4.9, ease(1.7, 3.5, x)) : mix(-4.9, 1.8, ease(3.5, 7.9, x)); const all = under - y; return only === 'moustache' ? Math.min(all, y + 3.75 + 0.22 * x * x * (x > 1.4 ? 0.9 : 0.5), 3.5 - x) : only === 'goatee' ? Math.min(all, 3 - x) : all; }, v = MEAN.pts.map(([x, y]) => top(x, y)), T = MEAN.tri, out = [];
  for (let i = 0; i < T.length; i += 3) { const id = [T[i], T[i + 1], T[i + 2]], p = id.map(k => q.p[k]); if (id.every(k => v[k] < 0)) continue; const turn = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]); if (turn >= 0) continue; const cut = []; for (let k = 0; k < 3; k++) { const a = id[k], b = id[(k + 1) % 3]; if (v[a] >= 0) cut.push([q.p[a][0], q.p[a][1]]); if ((v[a] >= 0) !== (v[b] >= 0)) { const t = v[a] / (v[a] - v[b]); cut.push([mix(q.p[a][0], q.p[b][0], t), mix(q.p[a][1], q.p[b][1], t)]); } } out.push(cut); }
  return out;
}
/* The middle line of a long patch, and its width. */
function spine(l) { const n = l.length; let a = 0, b = 0, d = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const q = Math.hypot(l[i][0] - l[j][0], l[i][1] - l[j][1]); if (q > d) { d = q; a = i; b = j; } } const one = l.slice(a, b + 1), two = [...l.slice(b), ...l.slice(0, a + 1)].reverse(); if (one.length < 3 || two.length < 3) return null; const at = (s, t) => { const k = t * (s.length - 1), i = Math.min(Math.floor(k), s.length - 2); return [0, 1].map(j => mix(s[i][j], s[i + 1][j], k - i)); }; return { line: Array.from({ length: 9 }, (_, i) => { const t = i / 8, p = at(one, t), q = at(two, t); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }), wide: Math.abs(area(l)) / d }; }
const polygon = (g, l, color) => { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = color; g.fill(); };
/* The shadow of the chin on the neck. */
const under = (g, a, neck, u, color) => { g.save(); g.beginPath(); neck.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.clip(); fill(g, a.edge.map(([x, y]) => [x, y + 1.5 * u]), color); g.restore(); };
const pathOf = l => { const p = new Path2D(); curve(p, l, true, false); return p; };
/* The colour of the hair: never quite black, and close to the skin when it is shaved. */
/* Locks of a second colour: thin at the roots, wide at the ends. The caller clips to the hair. */
function dipped(g, q, css, put = (l, c) => fill(g, l, c)) { const c = q.person.color.tips; if (!c) return; for (const l of q.hair.strands) if (l.length > 4) { const w = i => q.u * (0.15 + 1.35 * (i / (l.length - 1)) ** 0.8), a = l.map(([x, y], i) => [x - w(i), y]), b = l.map(([x, y], i) => [x + w(i), y]); put([...a, ...b.reverse()], css(vivid(tone(c, [150, 110, 190], 0.2 * ease(60, 25, lum(c))), 1.5))); } }
const hairTone = (P, skin) => { const c = CUTS[P.style.cut], h = vivid(tone(P.color.hair, [104, 78, 72], 0.16 * ease(80, 30, lum(P.color.hair))), 1.15); return c.faint ? tone(h, skin, c.faint) : h; };
const patches = (g, list, fresh = true) => { if (fresh) g.beginPath(); for (const l of list) { l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } };
const clipped = (g, l, draw) => { g.save(); curve(g, l, true); g.clip(); draw(); g.restore(); };
const disc = (g, x, y, r, color, squash = 1) => { g.beginPath(); g.ellipse(x, y, Math.max(r * squash, 0.1), Math.max(r, 0.1), 0, 0, 7); g.fillStyle = color; g.fill(); };

const FACE_STYLES = {
  /* Flat colours, no outlines. */
  flat: {
    name: '2D flat', eye: 1.22,
    scene(g, w, h, post, o, people) {
      const paint = this.tint(post, people);
      g.fillStyle = rgb(paint(post.base)); g.fillRect(0, 0, w, h); for (const s of post.shapes) { loops(g, s.loops); g.fillStyle = rgb(paint(s.color)); g.fill('evenodd'); }
    },
    /* Skin on arms and shoulders takes the colours of the face. */
    tint(post, people) { const skins = people.map(p => FACE_STYLES.flat.skin(p)); return c => { const y = lum(c), n = 0; for (const k of skins) { const A = labOf(...c), B = labOf(...k), d = Math.hypot(A[1] / A[0] - B[1] / B[0], A[2] / A[0] - B[2] / B[0]), r = y / lum(k); if (c !== post.base && d < 0.07 && r > 0.5 && r < 1.35) return r > 0.78 ? k : vivid(shade(k, 0.86), 1.2); } return vivid(c, 1.2); }; },
    /* The top of the head. Under hair, only what lies above the eyes. */
    skull(g, q, color) { const [x, y] = q.place([0, 3.2, -5]), r = (q.hair.front.length ? 7.2 : 7.9) * q.u; if (!q.hair.front.length) return disc(g, x, y, r, color); const a = q.p[127], b = q.p[356], d = [q.p[10][0] - q.p[152][0], q.p[10][1] - q.p[152][1]]; g.save(); g.beginPath(); const far = ([u, v], k) => [u + d[0] * k, v + d[1] * k], s = [b[0] - a[0], b[1] - a[1]]; [[a[0] - s[0], a[1] - s[1]], [b[0] + s[0], b[1] + s[1]], far([b[0] + s[0], b[1] + s[1]], 2), far([a[0] - s[0], a[1] - s[1]], 2)].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.clip(); disc(g, x, y, r, color); g.restore(); },
    skin: p => vivid(tone(p.color.skin, [255, 225, 200], 0.15), 1.15),
    face(g, q) {
      const P = q.person, C = P.color, u = q.u, a = anatomy(q, this.eye), skin = this.skin(P), dim = vivid(shade(skin, 0.86), 1.2), deep = vivid(shade(skin, 0.68), 1.25), hair = hairTone(P, skin), dark = tone(shade(C.brow, 0.55), [25, 18, 20], 0.5);
      for (const l of q.hair.back) fill(g, l, rgb(shade(hair, 0.66))); wearClothes(g, q, (l, c, k) => { if (k.line) { if (k.sharp) { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); } else curve(g, l); g.strokeStyle = rgb(c); g.lineWidth = k.line * k.u; g.lineJoin = g.lineCap = 'round'; g.stroke(); } else if (k.sharp) polygon(g, l, rgb(c)); else fill(g, l, rgb(c)); if (k.neck) under(g, a, l, u, rgb(dim)); }); this.skull(g, q, rgb(skin));
      const ears = () => { for (const e of a.ears) if (e.near && !e.hidden) { fill(g, e.shape, rgb(shade(skin, 0.95))); fill(g, grown(e.shape, middle(e.shape), 0.6), rgb(dim)); } }; ears();
      fill(g, a.edge, rgb(skin));
      clipped(g, a.edge, () => { if (!a.beard) [50, 280].forEach((i, k) => { const [x, y] = q.p[i], turn = (k ? 1 : -1) * a.turn; if (turn > 0.45) return; g.globalAlpha = 0.26; disc(g, x, y + 0.5 * u, 1.55 * u, rgb(tone(skin, [235, 90, 80], 0.5)), 1.25 * Math.max(0.3, 1 - Math.max(0, turn) * 1.6)); g.globalAlpha = 1; });
        if (a.beard) { const c = rgb(tone(skin, vivid(a.beardColor, 1.1), 0.4 + 0.5 * a.beard)); patches(g, a.beardShape); g.fillStyle = g.strokeStyle = c; g.lineWidth = 0.5 * u; g.lineJoin = 'round'; g.fill(); g.stroke(); fill(g, a.lipRoom, rgb(skin)); } });
      /* Nose: a soft shadow on its far side, and its base. */
      const far = a.turn > 0 ? 1 : 0, w = a.wing[far]; fill(g, [...a.bridge.slice(1), q.p[2], w[2], w[1], w[0]], rgb(dim, 0.75)); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = rgb(deep); g.lineWidth = 0.26 * u; for (const v of a.wings) { curve(g, v.slice(1, 4)); g.stroke(); }
      a.eyes.forEach(e => {
        fill(g, grown(e.shape, middle(e.shape), 1.16), rgb(dim)); fill(g, e.shape, '#fdfbf7');
        clipped(g, e.shape, () => { const r = e.r * 1.12; disc(g, ...e.iris, r, rgb(vivid(shade(C.iris, 1.1), 1.7)), e.foreshort); disc(g, ...e.iris, r * 0.5, '#17120f', e.foreshort); disc(g, e.iris[0] - r * 0.32, e.iris[1] - r * 0.38, r * 0.24, '#fff'); g.globalAlpha = 0.16; g.fillStyle = '#201418'; curve(g, [...e.up, ...e.up.map(([x, y]) => [x, y + 0.42 * u]).reverse()], true); g.fill(); g.globalAlpha = 1; });
        pen(g, e.up, 0.42 * u, { wave: 0, thin: 0.5, color: rgb(dark), u }); fill(g, e.brow, rgb(vivid(C.brow, 1.1)));
      });
      const lip = vivid(C.lips, 1.35), open = a.gap > 0.22; fill(g, [...a.lipLow, ...a.inLow.slice().reverse()], rgb(lip)); fill(g, [...a.lipUp, ...a.inUp.slice().reverse()], rgb(shade(lip, 0.84)));
      if (open) { const hole = [...a.inUp, ...a.inLow.slice(1, -1).reverse()]; fill(g, hole, '#4a1720'); clipped(g, hole, () => { curve(g, [...a.inUp, ...a.inUp.map(([x, y]) => [x, y + 0.75 * u]).reverse()], true); g.fillStyle = '#fbf8f2'; g.fill(); }); } else { curve(g, a.inUp); g.strokeStyle = rgb(shade(lip, 0.5)); g.lineWidth = 0.16 * u; g.stroke(); }
      const all = [...q.hair.front, ...q.hair.fringe]; for (const l of all) fill(g, l, rgb(hair)); if (all.length) { g.save(); const area1 = new Path2D(); for (const l of all) area1.addPath(pathOf(l)); g.clip(area1); dipped(g, q, rgb); q.hair.strands.forEach((l, i) => pen(g, l, (0.34 + 0.16 * rough(i * 1.7, 9)) * u, { wave: 0, thin: 1, color: rgb(tone(vivid(hair, 1.15), i % 2 ? [255, 225, 190] : [20, 10, 10], i % 2 ? 0.2 : 0.3)), u })); g.restore(); }
      if (q.hair.front.length && !P.hair.hangs) ears();
      for (const [i, w] of q.wear.entries()) { const c = vivid(w.color, 1.05); if (i) { g.globalAlpha = 0.22; for (const l of w.loops) fill(g, l.map(([x, y]) => [x + 0.15 * u, y + 0.7 * u]), '#1a0d0a'); g.globalAlpha = 1; } for (const l of w.loops) fill(g, l, rgb(c)); }
      if (a.glasses) this.frames(g, a, q, rgb(P.glasses.color), 0.42 * u);
    },
    frames(g, a, q, color, width) { const [l, r] = a.glasses, u = q.u, inner = (s, k) => s.reduce((b, p) => k * p[0] > k * b[0] ? p : b); g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; for (const s of a.glasses) { g.fillStyle = 'rgba(255,255,255,.13)'; curve(g, s, true); g.fill(); g.stroke(); } const x = inner(l, 1), y = inner(r, -1); g.beginPath(); g.moveTo(...x); g.quadraticCurveTo((x[0] + y[0]) / 2, (x[1] + y[1]) / 2 - 0.7 * u, ...y); g.stroke(); }
  },
  /* Black pen on white paper. */
  meme: {
    name: 'Meme', eye: 1.3,
    scene(g, w, h, post, o) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const u = Math.max(w, h) / 90; for (const s of post.shapes) { const y = lum(s.color); loops(g, s.loops); g.fillStyle = s.color !== post.base && y < 62 ? '#2c2c2c' : '#fff'; g.fill('evenodd'); } for (const s of post.shapes) s.loops.forEach((l, i) => pen(g, l, 0.26 * u, { closed: true, seed: i + o.seed, u, color: '#222' })); },
    face(g, q, o) {
      const P = q.person, u = q.u, a = anatomy(q, this.eye), line = (l, w, k = {}) => pen(g, l, w * u, { u, seed: o.seed + (k.id || 1) * 13, wave: o.wave, ...k }), y = lum(P.color.hair), ink = '#141414';
      const top = q.place([0, 3.2, -5]); const dark1 = y < 95 && !CUTS[P.style.cut].faint; for (const [i, l] of q.hair.back.entries()) { fill(g, l, dark1 ? ink : '#fff'); line(l, 0.4, { closed: true, id: 90 + i }); } let count = 130; wearClothes(g, q, (l, c, k) => { const y1 = lum(c), id = ++count; if (k.line) return line(l, Math.min(0.5, k.line * 0.6), { id, thin: 0.5, color: (k.inside || k.c === 'fold' || k.c === 'trim') && lum(vivid(P.style.main, 1.15)) < 70 && k.c !== 'skinFold' ? '#fff' : ink }); const paper1 = y1 < 70 && !k.neck ? '#2a2a2a' : '#fff'; if (k.sharp) polygon(g, l, paper1); else fill(g, l, paper1); if (k.neck) { line([l[0], l[6], l[5]], 0.3, { id }); line([l[1], l[2], l[3]], 0.3, { id: id + 40 }); } else if (!k.quiet) line(l, k.inside ? 0.16 : 0.34, { closed: true, id, wave: k.inside ? 0.4 : 1, color: k.inside && lum(P.style.main) < 60 ? '#fff' : ink }); }); FACE_STYLES.flat.skull(g, q, '#fff'); if (!q.hair.front.length) line(Array.from({ length: 13 }, (_, i) => { const t = Math.PI * (1 + i / 12); return [top[0] + Math.cos(t) * 8.1 * u, top[1] + Math.sin(t) * 8.1 * u]; }), 0.36, { id: 3 });
      const ears = () => a.ears.forEach((e, i) => { if (!e.near || e.hidden) return; fill(g, e.shape, '#fff'); line(e.shape, 0.34, { closed: true, id: 5 + i }); line(grown(e.shape.slice(1, 7), middle(e.shape), 0.58), 0.22, { id: 7 + i }); }); ears();
      fill(g, a.edge, '#fff'); { /* The line runs from ear to ear, under the chin: hair draws the rest. */ const c = middle(a.edge), d = [q.p[152][0] - q.p[10][0], q.p[152][1] - q.p[10][1]], l = Math.hypot(...d), low = a.edge.map(([x, v]) => ((x - c[0]) * d[0] + (v - c[1]) * d[1]) / l / u > -3.4), n = low.length, from = low.findIndex((v, i) => v && !low[(i + n - 1) % n]); if (from < 0) line(a.edge, 0.42, { closed: true, id: 9 }); else { const run = []; for (let i = 0; i < n && low[(from + i) % n]; i++) run.push(a.edge[(from + i) % n]); line(run, 0.44, { id: 9, thin: 0.5 }); } }
      if (a.beard) clipped(g, a.edge, () => { g.save(); patches(g, a.beardShape); g.clip(); const b = a.beardShape.flat(), x0 = Math.min(...b.map(p => p[0])), x1 = Math.max(...b.map(p => p[0])), y0 = Math.min(...b.map(p => p[1])), y1 = Math.max(...b.map(p => p[1])); let n = 0; for (let v = y0; v < y1; v += 0.62 * u) for (let x = x0; x < x1; x += 0.62 * u) { n++; const i = rough(n * 1.7, 3) * 0.3 * u, j = rough(n * 2.3, 4) * 0.3 * u; g.beginPath(); g.moveTo(x + i, v + j); g.lineTo(x + i + 0.12 * u, v + j + 0.42 * u); g.strokeStyle = ink; g.lineWidth = (0.1 + 0.1 * a.beard) * u; g.lineCap = 'round'; g.stroke(); } g.restore(); fill(g, a.lipRoom, '#fff'); });
      const smile = P.mood.smile + q.act.smile * 0.1; a.folds.forEach((l, i) => { if (smile > 0.02 || P.mood.open > 0.25) line(l.slice(1), 0.22, { id: 11 + i, thin: 1 }); });
      a.eyes.forEach((e, i) => {
        fill(g, e.shape, '#fff'); clipped(g, e.shape, () => { const r = e.r * 1.08; disc(g, ...e.iris, r, ink, e.foreshort); if (lum(P.color.iris) > 85) disc(g, ...e.iris, r * 0.78, '#cfcfcf', e.foreshort); disc(g, ...e.iris, r * 0.46, ink, e.foreshort); disc(g, e.iris[0] - r * 0.35, e.iris[1] - r * 0.35, r * 0.26, '#fff'); });
        line(e.up, 0.44, { id: 20 + i, thin: 0.4 }); line(e.low.slice(1, -1), 0.17, { id: 22 + i, thin: 1 }); line(e.fold, 0.15, { id: 24 + i, thin: 1 }); line(e.bag.slice(1, -1).map(([x, v]) => [x, v + 0.25 * u]), 0.13, { id: 26 + i, thin: 1 });
        if (lum(P.color.brow) < 120) fill(g, e.brow, ink); else line(e.brow, 0.2, { closed: true, id: 28 + i });
      });
      /* Nose: one side of the bridge, then its base. */
      const near = a.turn > 0 ? 0 : 1, far = 1 - near, w = a.wing[far]; line(a.bridge.slice(1, 5).map(([x, v], i) => [mix(x, w[0][0], 0.35 + 0.1 * i), v]), 0.22, { id: 30, thin: 1 }); a.wings.forEach((v, i) => line([a.wing[i][0], ...v.slice(0, 4)], 0.3, { id: 31 + i, thin: 0.9 })); 
      if (a.gap > 0.22) { const hole = [...a.inUp, ...a.inLow.slice(1, -1).reverse()]; fill(g, hole, ink); clipped(g, hole, () => { curve(g, [...a.inUp, ...a.inUp.map(([x, v]) => [x, v + 0.8 * u]).reverse()], true); g.fillStyle = '#fff'; g.fill(); }); line(hole, 0.28, { closed: true, id: 40 }); } else line(a.inUp, 0.38, { id: 40, thin: 0.6 });
      if (lum(P.color.lips) < 60) { fill(g, [...a.lipLow, ...a.inLow.slice().reverse()], ink); fill(g, [...a.lipUp, ...a.inUp.slice().reverse()], ink); } else { line(a.lipLow.slice(2, -2), 0.24, { id: 41, thin: 1 }); line(a.lipUp.slice(2, -2), 0.15, { id: 42, thin: 1 }); }
      const all = [...q.hair.front, ...q.hair.fringe]; all.forEach((l, i) => line(l, 0.75, { closed: true, id: 50 + i })); for (const l of all) fill(g, l, dark1 ? ink : '#fff'); if (all.length) { g.save(); const area1 = new Path2D(); for (const l of all) area1.addPath(pathOf(l)); g.clip(area1); q.hair.strands.forEach((l, i) => line(l, dark1 ? 0.26 : 0.2, { id: 70 + i, thin: 1, color: dark1 ? '#fff' : ink })); g.restore(); } if (q.hair.front.length && !P.hair.hangs) ears();
      q.wear.forEach((w, i) => w.loops.forEach((l, k) => { fill(g, l, lum(w.color) < 95 ? ink : '#fff'); line(l, 0.44, { closed: true, id: 110 + i * 7 + k }); }));
      if (a.glasses) { const [l, r] = a.glasses; [l, r].forEach((s, i) => { line(s, 0.52, { closed: true, id: 60 + i }); }); const x = l.reduce((b, p) => p[0] > b[0] ? p : b), z = r.reduce((b, p) => p[0] < b[0] ? p : b); line([x, [(x[0] + z[0]) / 2, (x[1] + z[1]) / 2 - 0.6 * u], z], 0.42, { id: 62, thin: 0 }); }
    }
  }
};

