/* The character sheet: everything a style needs to know about one person. Shapes come from the 478 points,
   brought back to a face seen from the front, in units of about a centimetre (y up, z toward the viewer). */
const PART = {
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  eyes: [{ up: [33, 246, 161, 160, 159, 158, 157, 173, 133], low: [33, 7, 163, 144, 145, 153, 154, 155, 133], iris: [468, 469, 470, 471, 472], fold: [247, 30, 29, 27, 28, 56, 190], bag: [25, 110, 24, 23, 22, 26, 112], brow: [70, 63, 105, 66, 107], under: [46, 53, 52, 65, 55], out: 33, in: 133 },
    { up: [263, 466, 388, 387, 386, 385, 384, 398, 362], low: [263, 249, 390, 373, 374, 380, 381, 382, 362], iris: [473, 474, 475, 476, 477], fold: [467, 260, 259, 257, 258, 286, 414], bag: [255, 339, 254, 253, 252, 256, 341], brow: [300, 293, 334, 296, 336], under: [276, 283, 282, 295, 285], out: 263, in: 362 }],
  lipUp: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291], lipLow: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291], inUp: [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308], inLow: [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308],
  bridge: [168, 6, 197, 195, 5, 4], wings: [[129, 64, 98, 97, 2], [358, 294, 327, 326, 2]], wing: [[198, 129, 64, 98], [420, 358, 294, 327]], fold: [[129, 203, 206, 216, 212], [358, 423, 426, 436, 432]], jaw: [172, 397], ear: [[127, 234, 93, 132], [356, 454, 323, 361]]
};
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/* The turn, size and place that best lay the average face over the points found (Horn's method). */
function fit(from, to, use) {
  const mean = l => [0, 1, 2].map(k => use.reduce((s, i) => s + l[i][k], 0) / use.length), a = mean(from), b = mean(to), S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let va = 0;
  for (const i of use) for (let r = 0; r < 3; r++) { va += (from[i][r] - a[r]) ** 2; for (let c = 0; c < 3; c++) S[r][c] += (from[i][r] - a[r]) * (to[i][c] - b[c]); }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S, N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]];
  const shift = Math.max(...N.map(r => r.reduce((s, v) => s + Math.abs(v), 0))); let q = [1, 0.01, 0.02, 0.03]; for (let i = 0; i < 400; i++) { q = N.map((r, k) => r.reduce((s, v, j) => s + v * q[j], 0) + shift * q[k]); const l = Math.hypot(...q); q = q.map(v => v / l); }
  const [w, x, y, z] = q, R = [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];
  let up = 0; for (const i of use) { const p = [0, 1, 2].map(k => from[i][k] - a[k]); for (let r = 0; r < 3; r++) up += (to[i][r] - b[r]) * (R[r][0] * p[0] + R[r][1] * p[1] + R[r][2] * p[2]); }
  const s = up / va; return { R, s, t: [0, 1, 2].map(r => b[r] - s * (R[r][0] * a[0] + R[r][1] * a[1] + R[r][2] * a[2])) };
}
const times = (A, B) => A.map(r => [0, 1, 2].map(c => r[0] * B[0][c] + r[1] * B[1][c] + r[2] * B[2][c]));
const turned = (yaw, pitch, roll) => { const [a, b, c, d, e, f] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)]; return times([[e, -f, 0], [f, e, 0], [0, 0, 1]], times([[1, 0, 0], [0, c, -d], [0, d, c]], [[a, 0, b], [0, 1, 0], [-b, 0, a]])); };

/* ---- colours ---- */
function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; }
function pick(photo, poly, keep = () => true) {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(photo.width - 1, Math.ceil(Math.max(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(photo.height - 1, Math.ceil(Math.max(...ys))), step = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 4000))), out = [];
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) if (inside(poly, x, y) && keep(x, y)) { const i = (y * photo.width + x) * 4; out.push([photo.data[i], photo.data[i + 1], photo.data[i + 2]]); }
  return out.sort((a, b) => lum(a) - lum(b));
}
/* The typical colour of a sorted list, between two shares of its brightness. */
const typical = (list, a = 0.3, b = 0.7) => { const l = list.slice(Math.floor(list.length * a), Math.max(Math.ceil(list.length * b), 1)); return l.length ? [0, 1, 2].map(k => l.reduce((s, c) => s + c[k], 0) / l.length) : null; };

/* ---- hair: from a soft mask to smooth outlines ---- */
function outlines(mask, n, level = 0.5) {
  const at = (x, y) => x < 0 || y < 0 || x >= n || y >= n ? 0 : mask[y * n + x], next = new Map(), key = (x, y) => x * 4096 + y;
  /* Walks along cell edges, with the inside on the right. */
  for (let y = -1; y < n; y++) for (let x = -1; x < n; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1), code = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0); if (!code || code === 15) continue;
    const f = (p, q) => (level - p) / (q - p), T = [x + f(a, b), y, 0], R = [x + 1, y + f(b, c), 1], B = [x + f(d, c), y + 1, 2], L = [x, y + f(a, d), 3];
    const link = (p, q) => { const id = e => e[2] === 0 ? key(x + 1, y + 1) * 2 : e[2] === 2 ? key(x + 1, y + 2) * 2 : e[2] === 3 ? key(x + 1, y + 1) * 2 + 1 : key(x + 2, y + 1) * 2 + 1; next.set(id(p), { p: [p[0], p[1]], to: id(q) }); };
    ({ 1: () => link(L, T), 2: () => link(T, R), 3: () => link(L, R), 4: () => link(R, B), 5: () => { link(L, T); link(R, B); }, 6: () => link(T, B), 7: () => link(L, B), 8: () => link(B, L), 9: () => link(B, T), 10: () => { link(T, R); link(B, L); }, 11: () => link(B, R), 12: () => link(R, L), 13: () => link(R, T), 14: () => link(T, L) })[code]();
  }
  const loops = []; while (next.size) { const [start] = next.keys(); let k = start; const loop = []; while (next.has(k)) { const e = next.get(k); next.delete(k); loop.push(e.p); k = e.to; } if (loop.length > 8) loops.push(loop); }
  return loops;
}
const area = l => l.reduce((s, [x, y], i) => { const [u, v] = l[(i + 1) % l.length]; return s + x * v - u * y; }, 0) / 2;
/* The same outline with points `gap` apart, softened `soft` times. */
function smooth(loop, gap, soft = 2) {
  const out = []; let left = 0; for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (left < d) { out.push([mix(a[0], b[0], left / d), mix(a[1], b[1], left / d)]); left += gap; } left -= d; }
  let l = out; for (let k = 0; k < soft; k++) l = l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return l;
}

/* ---- the sheet ---- */
function measure(photo, mesh, nets, mean) {
  const seen = mesh.pts.map(([x, y, z]) => [x, -y, -z]), steady = mean.pts.map((p, i) => i).filter(i => mean.pts[i][1] > -3.2), { R, s, t } = fit(mean.pts, seen, steady);
  const front = seen.map(p => { const d = [0, 1, 2].map(k => (p[k] - t[k]) / s); return [0, 1, 2].map(c => R[0][c] * d[0] + R[1][c] * d[1] + R[2][c] * d[2]); }), at = i => mesh.pts[i], xy = l => l.map(at);
  const down = [-(-R[0][1]), R[1][1]].map(v => v), un = v => [t[0] + s * (R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2]), -(t[1] + s * (R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2]))];
  /* Hair: only what touches this head. */
  const hair = findHair(photo, mesh, { R, s, t }, nets), { mask, view, n } = hair, toPhoto = ([x, y]) => { const u = ((x + 0.5) / n - 0.5) * view[2], v = ((y + 0.5) / n - 0.5) * view[2], c = Math.cos(view[3]), q = Math.sin(view[3]); return [view[0] + u * c - v * q, view[1] + u * q + v * c]; };
  const maskAt = (x, y) => { const c = Math.cos(view[3]), q = Math.sin(view[3]), dx = x - view[0], dy = y - view[1], u = Math.round(((dx * c + dy * q) / view[2] + 0.5) * n), v = Math.round(((-dx * q + dy * c) / view[2] + 0.5) * n); return u < 0 || v < 0 || u >= n || v >= n ? 0 : mask[v * n + u]; };
  const oval = xy(PART.oval), loops = outlines(mask, n, 0.42).map(l => l.map(toPhoto)).map(l => ({ l, a: -area(l) / (s * s) })).filter(o => o.a < -3 && o.a > -14 ? inside(oval, ...middle(o.l)) : Math.abs(o.a) > 8).filter(o => (o.a < 0 || Math.min(...oval.map(([x, y]) => Math.min(...o.l.filter((_, i) => i % 4 === 0).map(([u, v]) => Math.hypot(x - u, y - v))))) < 3 * s));
  const cover = loops.reduce((v, o) => v + o.a, 0), locks = loops.map(o => smooth(o.l, 0.55 * s, 3)), head = [un([-10, 12, 0]), un([10, 12, 0]), un([10, -4, 0]), un([-10, -4, 0])];
  const hairs = pick(photo, head, (x, y) => maskAt(x, y) > 0.8), hairColor = (() => { /* The main family of colours; a vivid one wins over the brown of the shadows. */ if (hairs.length < 30) return null; const pal = palette(hairs.map(c => labOf(...c)), 4), best0 = pal.sort((a, b) => b.share * (1 + Math.hypot(b.c[1], b.c[2]) / 22) - a.share * (1 + Math.hypot(a.c[1], a.c[2]) / 22))[0].c, tint = Math.atan2(best0[2], best0[1]) * 57.3, dye = Math.hypot(best0[1], best0[2]) > 11 && (tint < 32 || tint > 108), best = best0;
    /* White or silver hair: half of it is shadow, the light half gives the colour. */
    const all = pick(photo, head, (x, y) => maskAt(x, y) > 0.45), grey = all.filter(c => { const v = labOf(...c); return Math.hypot(v[1], v[2]) < 9; }), bright = grey.filter(c => labOf(...c)[0] > 66); if (bright.length > 40 && bright.length > all.length * 0.3) return typical(bright, 0.3, 0.8);
    /* Dyed hair: every lock of that hue counts, the pale ones too. */
    if (dye) { const wide = pick(photo, head, (x, y) => maskAt(x, y) > 0.45).filter(c => { const v = labOf(...c); return Math.hypot(v[1], v[2]) > 6 && Math.abs((Math.atan2(v[2], v[1]) * 57.3 - tint + 540) % 360 - 180) < 28; }); if (wide.length > 40) return typical(wide, 0.5, 0.92); }
    const own = hairs.filter(c => { const v = labOf(...c); return Math.hypot(v[1] - best[1], v[2] - best[2]) < 9 && Math.abs(v[0] - best[0]) < 16; }); return typical(own.length > 20 ? own : hairs, ...(Math.hypot(best[1], best[2]) > 14 ? [0.4, 0.88] : [0.25, 0.75])); })();
  /* Skin: cheeks, forehead and nose, without the darkest and brightest. */
  const patch = (i, r) => { const [x, y] = at(i); return [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]]; }, skins = [50, 280, 205, 425, 151, 5].flatMap(i => pick(photo, patch(i, 0.8 * s), (x, y) => maskAt(x, y) < 0.3)).sort((a, b) => lum(a) - lum(b)), skin = typical(skins, 0.45, 0.88) || [220, 180, 150];
  const lips = typical(pick(photo, [...xy(PART.lipLow), ...xy(PART.inLow).reverse()]), 0.3, 0.8) || skin.map(v => v * 0.8), brows = PART.eyes.map(e => typical(pick(photo, [...xy(e.brow), ...xy(e.under).reverse()]), 0.05, 0.4)).filter(Boolean), brow = brows.length ? brows[0].map((v, k) => brows.reduce((q, b) => q + b[k], 0) / brows.length) : [60, 45, 35];
  const irises = PART.eyes.flatMap(e => { const [c, a] = [at(e.iris[0]), at(e.iris[1])], r = Math.hypot(a[0] - c[0], a[1] - c[1]) * 0.85, eye = [...xy(e.up), ...xy(e.low).reverse()]; return pick(photo, patch(e.iris[0], r), (x, y) => { const d = Math.hypot(x - c[0], y - c[1]); return d < r && d > r * 0.45 && inside(eye, x, y); }); }).sort((a, b) => lum(a) - lum(b)), iris = typical(irises, 0.3, 0.7) || [80, 60, 45];
  /* A beard darkens the chin, the jaw and the lip compared with the cheeks. */
  const base = lum(skin), dark = list => { const c = typical(list, 0.3, 0.7); return c ? clamp((base - lum(c)) / Math.max(base, 1), 0, 1) : 0; }, chin = dark([199, 200, 208, 428].flatMap(i => pick(photo, patch(i, 0.45 * s))).sort((a, b) => lum(a) - lum(b))), jaw = dark([172, 397, 136, 365].flatMap(i => pick(photo, patch(i, 0.5 * s))).sort((a, b) => lum(a) - lum(b))), lip = dark([164, 167, 393].flatMap(i => pick(photo, patch(i, 0.25 * s))).sort((a, b) => lum(a) - lum(b)));
  const beardColor = typical([199, 200, 208, 428].flatMap(i => pick(photo, patch(i, 0.45 * s))).sort((a, b) => lum(a) - lum(b)), 0.1, 0.6);
  const hairLab = labOf(...(hairColor || brow)), skinLab = labOf(...skin), mid = un([0, -9.4, 0]), cloth = pick(photo, [[mid[0] - 9 * s, mid[1] + 7 * s], [mid[0] + 9 * s, mid[1] + 7 * s], [mid[0] + 10 * s, mid[1] + 14 * s], [mid[0] - 10 * s, mid[1] + 14 * s]], (x, y) => { if (maskAt(x, y) > 0.3) return false; const i = (Math.round(y) * photo.width + Math.round(x)) * 4, c = labOf(photo.data[i], photo.data[i + 1], photo.data[i + 2]); return gap2(c, hairLab) > 160 && Math.hypot(c[1] / c[0] - skinLab[1] / skinLab[0], c[2] / c[0] - skinLab[2] / skinLab[0]) > 0.05; });
  const d = (a, b) => Math.hypot(front[a][0] - front[b][0], front[a][1] - front[b][1], front[a][2] - front[b][2]), wide = d(61, 291);
  const look = PART.eyes.map(e => { const o = front[e.out], i = front[e.in], c = front[e.iris[0]], up = front[e.up[4]], low = front[e.low[4]]; return [(c[0] - (o[0] + i[0]) / 2) / Math.abs(i[0] - o[0]), (c[1] - (up[1] + low[1]) / 2) / Math.abs(i[0] - o[0])]; });
  return {
    photo, R, s, t, front, seen: mesh.pts, sure: mesh.sure, locks, cover, maskAt, center: at(4), oval,
    color: { skin, hair: hairColor || brow, lips, brow, iris, beard: beardColor || brow, cloth: typical(cloth, 0.25, 0.75) || [90, 100, 120] },
    beard: { chin, jaw, lip }, hat: hair.hat, bald: hair.bald || cover < 30, shine: hair.glow ? outlines(hair.glow, n, 3.2).map(l => l.map(toPhoto)).filter(l => Math.abs(area(l)) > 1.6 * s * s).map(l => smooth(l, 0.4 * s, 3)) : [],
    mood: { open: d(13, 14) / wide, smile: ((front[61][1] + front[291][1]) / 2 - (front[13][1] + front[14][1]) / 2) / wide, wide: wide / d(33, 263), eyes: PART.eyes.map(e => d(e.up[4], e.low[4]) / d(e.out, e.in)), brows: PART.eyes.map(e => front[e.brow[2]][1] - front[e.up[4]][1]), look }
  };
}

/* ---- the rig: the same points, moved ---- */
const PAIRS = PART.eyes.map(e => e.up.slice(1, -1).map((u, k) => [u, e.low[k + 1]])), JAW = new Set([...PART.lipLow.slice(1, -1), ...PART.inLow.slice(1, -1)]), UPPER = new Set([...PART.lipUp, ...PART.inUp]);
/* act: { blink, jaw, smile, brows, lookX, lookY, yaw, pitch, roll, dx, dy }, all 0 at rest. `strong`: 1 is faithful, more is a caricature. */
function pose(person, mean, strong = 1, act = {}) {
  const { R, s, t, front } = person, A = { blink: 0, jaw: 0, smile: 0, brows: 0, lookX: 0, lookY: 0, yaw: 0, pitch: 0, roll: 0, dx: 0, dy: 0, lid: 0, wink: 0, worry: 0, ...act }, S = [0, 1].map(k => clamp(Math.max(A.blink, A.lid, k ? 0 : A.wink), 0, 1));
  let f = front.map((p, i) => { const m = mean.pts[i]; return m ? [m[0] + (p[0] - m[0]) * strong, m[1] + (p[1] - m[1]) * strong, m[2] + (p[2] - m[2]) * Math.min(strong, 1.3)] : p.slice(); });
  /* The iris is not in the average face: it follows its eye. */
  PART.eyes.forEach((e, k) => { const c0 = [0, 1].map(j => (front[e.out][j] + front[e.in][j]) / 2), c1 = [0, 1].map(j => (f[e.out][j] + f[e.in][j]) / 2), g = Math.hypot(f[e.out][0] - f[e.in][0], f[e.out][1] - f[e.in][1]) / Math.hypot(front[e.out][0] - front[e.in][0], front[e.out][1] - front[e.in][1]);
    for (const i of e.iris) f[i] = [c1[0] + (front[i][0] - c0[0]) * g + A.lookX * 0.55, c1[1] + (front[i][1] - c0[1]) * g + A.lookY * 0.35, front[i][2]];
    if (S[k]) for (const [u, l] of PAIRS[k]) f[u] = f[u].map((v, j) => mix(v, f[l][j], S[k] * 0.94)); if (A.worry) e.brow.forEach((i, n) => { f[i][1] += A.worry * 0.25 * n; f[e.under[n]][1] += A.worry * 0.25 * n; }); if (A.brows) for (const i of [...e.brow, ...e.under]) f[i][1] += A.brows * 0.7; });
  /* Lips and lids never cross, however strong the caricature: their opening stays the real one. */
  for (const [a, b] of [[PART.inUp, PART.inLow], ...PART.eyes.map(e => [e.up, e.low])]) for (let k = 1; k < a.length - 1; k++) { const real = Math.max(0, front[a[k]][1] - front[b[k]][1]) * mix(1, strong, 0.4) * (a === PART.inUp ? 1 : 1 - S[PART.eyes.findIndex(e => e.up === a)] * 0.94) * (a !== PART.inUp && A.lid < 0 ? 1 - A.lid : 1), mid = (f[a[k]][1] + f[b[k]][1]) / 2; f[a[k]][1] = mid + real / 2; f[b[k]][1] = mid - real / 2; }
  const mouth = (front[13][1] + front[14][1]) / 2, corner = [61, 291].map(i => f[i].slice());
  if (A.jaw || A.smile) f = f.map((p, i) => { let [x, y, z] = p; if (i >= 468) return p;
    const w = JAW.has(i) ? 1 - 0.35 * Math.min(1, Math.abs(x) / 3) : UPPER.has(i) ? 0 : ease(mouth + 0.2, mouth - 2.2, y); y -= A.jaw * 1.5 * w;
    corner.forEach((c, k) => { const g = Math.exp(-((x - c[0]) ** 2 + (p[1] - c[1]) ** 2) / 3.2); x += (k ? 1 : -1) * A.smile * 0.45 * g; y += A.smile * 0.6 * g; }); return [x, y, z]; });
  const Q = times(turned(A.yaw, A.pitch, A.roll), R), pivot = [0, -4, -3], o = [0, 1, 2].map(r => R[r][0] * pivot[0] + R[r][1] * pivot[1] + R[r][2] * pivot[2]);
  const place = p => { const v = [0, 1, 2].map(r => o[r] + Q[r][0] * (p[0] - pivot[0]) + Q[r][1] * (p[1] - pivot[1]) + Q[r][2] * (p[2] - pivot[2])); return [t[0] + s * v[0] + A.dx * s, -(t[1] + s * v[1]) + A.dy * s, v[2]]; };
  const p = f.map(place);
  /* Hair follows the edge of the face. */
  const guide = PART.oval.filter((_, i) => i % 2 === 0).map(i => ({ a: person.seen[i], d: [p[i][0] - person.seen[i][0], p[i][1] - person.seen[i][1]] })), follow = ([x, y]) => { let u = 0, v = 0, w = 0; for (const { a, d } of guide) { const k = 1 / ((x - a[0]) ** 2 + (y - a[1]) ** 2 + s * s) ** 1.5; u += d[0] * k; v += d[1] * k; w += k; } return [x + u / w, y + v / w]; };
  return { p, f, u: s, place, person, act: A, shut: S, strong, hair: Object.fromEntries(['back', 'front', 'fringe', 'strands'].map(k => [k, person.hair[k].map(l => l.map(follow))])), wear: person.wear.map(w => ({ color: w.color, loops: w.loops.map(l => l.map(follow)) })), at: i => p[i], list: l => l.map(i => p[i]) };
}
if (typeof module !== 'undefined') module.exports = { PART, fit, measure, pose, outlines };
