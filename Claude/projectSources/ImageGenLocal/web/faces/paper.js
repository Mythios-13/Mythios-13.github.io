/* The paper style: every part is a piece of coloured paper, cut with straight snips and laid on the ones below. */

/* The corners scissors would keep: points farther than `slack` from a straight cut. Answers their places in the list. */
function snips(l, slack) {
  const n = l.length; if (n < 5) return l.map((_, i) => i); let far = 0, d = -1; l.forEach((p, i) => { const q = Math.hypot(p[0] - l[0][0], p[1] - l[0][1]); if (q > d) { d = q; far = i; } }); const keep = new Set([0, far]);
  const split = (a, b) => { const p = l[a], q = l[b % n], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let best = -1, w = slack; for (let i = a + 1; i < b; i++) { const e = Math.abs((q[0] - p[0]) * (l[i][1] - p[1]) - (q[1] - p[1]) * (l[i][0] - p[0])) / len; if (e > w) { w = e; best = i; } } if (best > 0) { keep.add(best); split(a, best); split(best, b); } };
  split(0, far); split(far, n); return [...keep].sort((a, b) => a - b);
}
let paperGrain = null;
/* A sheet seen close: fine dust and a few fibres, always the same. */
function grainTile() {
  if (paperGrain) return paperGrain; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n); let s = 12345; const r = () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 3266489917 | 0, (s >>> 8) / 16777216);
  for (let i = 0; i < n * n; i++) { const v = 255 - 26 * r() * r() - 8 * r(); im.data.set([v, v, v, 255], i * 4); } g.putImageData(im, 0, 0);
  for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, a = r() * 7, l = 5 + 16 * r(), b = r() - 0.5; g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(90,80,70,.10)'; g.lineWidth = 0.5 + r() * 0.7; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - b * 8, y + oy + Math.sin(a) * l / 2 + b * 8, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
  return paperGrain = c;
}
/* Lays one piece. `draw` traces it; `lift` is how high it stands, in units `u`. */
function piece(g, draw, color, u, { lift = 0.3, id = 1, step = 0, rule = 'nonzero', grain = 1, edge = true, border = 0 } = {}) {
  const k = g.getTransform().a, j = step ? 0.045 * u : 0; g.save(); g.translate(rough(id * 3.3 + step * 7.1, 21) * j, rough(id * 5.7 + step * 3.9, 22) * j);
  g.beginPath(); draw(g); g.fillStyle = color; g.shadowColor = 'rgba(18,10,8,.42)'; g.shadowBlur = lift * 1.5 * u * k; g.shadowOffsetX = lift * 0.45 * u * k; g.shadowOffsetY = lift * 0.8 * u * k; g.fill(rule); g.shadowColor = 'transparent';
  if (border) { g.strokeStyle = color; g.lineWidth = border * u; g.lineJoin = 'round'; g.stroke(); }
  const p = g.createPattern(grainTile(), 'repeat'); p.setTransform(new DOMMatrix().translate(id * 37 % 256, id * 91 % 256).rotate(id * 47 % 360).scale(grain)); g.globalCompositeOperation = 'multiply'; g.fillStyle = p; g.fill(rule); g.globalCompositeOperation = 'source-over';
  if (edge) { g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = Math.max(0.07 * u, 0.6 / k); g.lineJoin = 'round'; g.stroke(); } g.restore();
}
const trace = l => g => { l.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }, traces = list => g => list.forEach(l => trace(l)(g));

FACE_STYLES.paper = {
  name: 'Paper', eye: 1.3, fps: 8,
  scene(g, w, h, post, o, people) {
    /* The background never moves: it is made once for each size. */
    const W = g.canvas.width, H = g.canvas.height; if (post.sheet?.width !== W || post.sheet?.height !== H || post.at !== String(o.frame)) { const c = post.sheet = document.createElement('canvas'); c.width = W; c.height = H; post.at = String(o.frame); const q = c.getContext('2d'); q.setTransform(g.getTransform()); const u = Math.max(w, h) / 60, tint = FACE_STYLES.flat.tint(post, people), grain = Math.max(w, h) / 1300;
      piece(q, trace([[-u, -u], [w + u, -u], [w + u, h + u], [-u, h + u]]), rgb(tint(post.base)), u, { grain, edge: false }); post.shapes.slice(1).forEach((s, i) => piece(q, traces(s.loops.map(l => snips(l, 0.22 * u).map(k => l[k]))), rgb(tint(s.color)), u, { grain, id: i + 2, rule: 'evenodd', lift: 0.32 })); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(post.sheet, 0, 0); g.restore();
  },
  face(g, q, o) {
    const P = q.person, C = P.color, u = q.u, a = anatomy(q, this.eye), flat = FACE_STYLES.flat, skin = flat.skin(P), dim = vivid(shade(skin, 0.88), 1.2), hair = hairTone(P, skin), grain = o.grain; let id = 10;
    const lay = (draw, c, k = {}) => piece(g, draw, typeof c === 'string' ? c : rgb(c), u, { id: ++id, step: o.step, grain, ...k });
    /* Corners are chosen on the photo's own pose, so a piece keeps its shape while it moves. */
    const cuts = P.cuts ||= Object.fromEntries(['back', 'front', 'fringe'].map(k => [k, P.hair[k].map(l => snips(l, 0.13 * u))])), cutOf = k => q.hair[k].map((l, i) => cuts[k][i].map(j => l[j])), edge = a.edge.filter((_, i) => i % 2 === 0), tilt = Math.atan2(q.p[152][1] - q.p[10][1], q.p[152][0] - q.p[10][0]) - Math.PI / 2;
    if (q.hair.back.length) lay(traces(cutOf('back')), shade(hair, 0.66), { lift: 0.45 }); wearClothes(g, q, (l, c, k) => { if (k.line) { const w1 = k.line * k.u / 2, p = l.length < 6 && !k.sharp ? along(l, 2.2 * k.u) : l, side = d => p.map(([x, y], i) => { const m = p[Math.max(0, i - 1)], n = p[Math.min(p.length - 1, i + 1)], r = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1; return [x - (n[1] - m[1]) / r * w1 * d, y + (n[0] - m[0]) / r * w1 * d]; }); return lay(trace([...side(1), ...side(-1).reverse()]), c, { lift: 0.05, edge: false }); } lay(trace(l), c, { lift: k.quiet || k.neck ? 0.02 : k.inside ? 0.08 : 0.34, edge: !k.neck && !k.quiet }); if (k.neck) under(g, a, l, u, rgb(dim)); });
    const ears = () => eachEar(g, a.ears, e => { lay(trace(e.line.filter((_, i) => i % 3 === 0 || i === e.line.length - 1)), shade(skin, 0.98), { lift: 0.14 }); lay(trace(e.hole), dim, { lift: 0.05 }); }); const back = backHead(g, q, rgb(shade(hair, 0.82)));
    const [tx, ty] = q.place([0, 3.2, -5]), r = (q.hair.front.length ? 7.2 : 7.9) * u; lay(c => { const n = 14, l = []; if (back) return trace(edge)(c); for (let i = 0; i <= n; i++) { const t = tilt + Math.PI * (1 + i / n); l.push([tx + Math.cos(t) * r, ty + Math.sin(t) * r]); } trace(l)(c); if (!q.hair.front.length) c.arc(tx, ty, r, 0, 7); trace(edge)(c); }, skin, { lift: 0.5, edge: false });
    if (a.beard) clipped(g, a.edge, () => lay(c => patches(c, a.beardShape, false), vivid(a.beardColor, 1.15), { lift: 0.18, border: 0.6, edge: false }));
    if (P.paint.blush) [50, 280].forEach((i, k) => { const turn = (k ? 1 : -1) * a.turn; if (turn > 0.4) return; const [x, y] = q.p[i], n = 9, s = Math.max(0.35, 1 - Math.max(0, turn) * 1.6); lay(trace(Array.from({ length: n }, (_, j) => [x + Math.cos(j / n * 6.283) * 1.35 * u * s, y + 0.7 * u + Math.sin(j / n * 6.283) * 1.2 * u])), rosy(P, skin, 0.36), { lift: 0.07 }); });
    /* Mouth first, then the nose, which stands higher. */
    const lip = vivid(C.lips, 1.4), lips = [...a.lipUp, ...a.lipLow.slice(1, -1).reverse()], hole = [...a.inUp, ...a.inLow.slice(1, -1).reverse()]; lay(trace(lips.filter((_, i) => i % 2 === 0)), lip, { lift: 0.16 });
    if (a.gap > 0.22) { lay(trace(hole), '#3b1319', { lift: 0.03, edge: false }); clipped(g, hole, () => lay(trace([...a.inUp, ...a.inUp.map(([x, y]) => [x, y + 0.7 * u]).reverse()]), '#fbf7ee', { lift: 0.08 })); } else { g.beginPath(); a.inUp.filter((_, i) => i % 2 === 0).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = rgb(shade(lip, 0.42)); g.lineWidth = 0.2 * u; g.lineJoin = g.lineCap = 'round'; g.stroke(); }
    /* Eyes: a big paper oval, a disc for the iris, and a lid that slides down. */
    a.eyes.forEach((e, k) => {
      const [m, n] = [e.up[0], e.up[8]], c = middle(e.shape), dir = k ? Math.atan2(m[1] - n[1], m[0] - n[0]) : Math.atan2(n[1] - m[1], n[0] - m[0]), open = P.mood.eyes[k], rx = e.wide * 0.56, ry = Math.max(rx * 0.62, 1.55 * u * 0.82), oval = (s = 1) => Array.from({ length: 18 }, (_, i) => { const t = i / 18 * 6.283, x = Math.cos(t) * rx * s, y = Math.sin(t) * ry * s; return [c[0] + x * Math.cos(dir) - y * Math.sin(dir), c[1] + x * Math.sin(dir) + y * Math.cos(dir)]; });
      shadowLid(g, P, skin, oval(), u, 1.2, 0.42, (l, c1) => lay(trace(l), c1, { lift: 0.08 })); lay(trace(oval()), '#fdfaf3', { lift: 0.24 }); const ir = ry * 0.62, off = [clamp((e.iris[0] - c[0]) * 1.5, -rx + ir * 0.8, rx - ir * 0.8), clamp((e.iris[1] - c[1]) * 1.1, -ry * 0.35, ry * 0.35)], x = c[0] + off[0], y = c[1] + off[1] + ry * 0.06, ball = (s, dx = 0, dy = 0) => trace(Array.from({ length: 12 }, (_, i) => [x + dx + Math.cos(i / 12 * 6.283) * s * Math.min(1, rx / ry), y + dy + Math.sin(i / 12 * 6.283) * s]));
      clipped(g, oval(), () => { lay(ball(ir), vivid(shade(C.iris, 1.15), 1.9), { lift: 0.08 }); lay(ball(ir * 0.52), '#16110f', { lift: 0.03, edge: false }); lay(ball(ir * 0.2, -ir * 0.34, -ir * 0.36), '#fff', { lift: 0, edge: false });
        const rest = clamp(0.36 - open * 0.75, 0, 0.3), shut = mix(rest, 1.04, q.shut[k]), top = -ry * 1.3, low = -ry + 2 * ry * shut, at = (u1, v) => [c[0] + u1 * Math.cos(dir) - v * Math.sin(dir), c[1] + u1 * Math.sin(dir) + v * Math.cos(dir)]; if (shut > 0.02) lay(trace([at(-rx * 1.2, top), at(rx * 1.2, top), at(rx * 1.2, low), at(-rx * 1.2, low)]), lidTone(P, skin, dim), { lift: 0.16 }); });
      lay(trace(e.brow.map((p, i) => { const lift = q.act.brows * 0, s = middle(e.brow); return [s[0] + (p[0] - s[0]) * 1.06, s[1] + (p[1] - s[1]) * 1.3 - (0.55 + lift) * u]; })), vivid(shade(C.brow, 0.85), 1.1), { lift: 0.2 });
    });
    const w = a.wing; lay(trace([q.p[195], w[1][0], w[1][1], w[1][3], q.p[2], w[0][3], w[0][1], w[0][0]].map((p, i) => i ? p : p.slice(0, 2))), shade(skin, 0.95), { lift: 0.26 });
    if (q.hair.front.length) { const strip = (l, w) => { const p = l.filter((_, i) => i % 3 === 0 || i === l.length - 1), n = p.length - 1, side = (k, d) => { const a1 = p[Math.max(0, k - 1)], b1 = p[Math.min(n, k + 1)], m = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]) || 1, q1 = d * w * Math.sin(Math.PI * clamp(k / n, 0.04, 0.96)); return [p[k][0] - (b1[1] - a1[1]) / m * q1, p[k][1] + (b1[0] - a1[0]) / m * q1]; }; return [...p.map((_, k) => side(k, 1)), ...p.map((_, k) => side(k, -1)).reverse()]; }, tint = tone(vivid(hair, 1.15), [255, 220, 180], 0.15), over = (list, from) => { g.save(); g.beginPath(); traces(list)(g); g.clip(); dipped(g, q, c => c, (l, c) => lay(trace(l), c, { lift: 0.07 })); q.hair.strands.forEach((l, i) => { if (i % 2 === from) lay(trace(strip(l, 0.3 * u)), tint, { lift: 0.07 }); }); g.restore(); };
      const front = cutOf('front'), fringe = cutOf('fringe'); front.forEach(l => lay(trace(l), hair, { lift: 0.42 })); over(front, 0); fringe.forEach(l => lay(trace(l), tone(hair, [255, 230, 200], 0.05), { lift: 0.3 })); if (fringe.length) over(fringe, 1); }
    ears();
    q.wear.forEach((w, i) => w.loops.forEach((l, k) => lay(trace((cuts['hat' + i + k] ||= snips(P.wear[i].loops[k], 0.13 * u)).map(j => l[j])), vivid(w.color, 1.05), { lift: 0.42 })));
    if (a.glasses) { const c = rgb(vivid(P.glasses.color, 1.25)), rim = a.glasses.map(l => { const k = l.filter((_, i) => i % 2 === 0), m = middle(k); return [grown(k, m, 1.07), grown(k, m, 0.88)]; }); a.glasses.forEach(l => { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); trace(l)(g); g.fill(); }); const [l, r2] = a.glasses, x = l.reduce((b, p) => p[0] > b[0] ? p : b), z = r2.reduce((b, p) => p[0] < b[0] ? p : b); lay(trace([[x[0] - 0.2 * u, x[1] - 0.45 * u], [z[0] + 0.2 * u, z[1] - 0.45 * u], [z[0] + 0.2 * u, z[1] + 0.05 * u], [x[0] - 0.2 * u, x[1] + 0.05 * u]]), c, { lift: 0.25 }); rim.forEach(k => lay(traces(k), c, { lift: 0.32, rule: 'evenodd' })); }
  }
};
