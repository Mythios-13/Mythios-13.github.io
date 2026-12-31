/* Hair, found by combining three clues: the network (often unsure), the colours seen on top of the skull, and
   closeness: hair spreads from the skull through points that look alike. */
const labOf = (r, g, b) => { const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, [x, y, z] = [f(r), f(g), f(b)], l = Math.cbrt(0.4122 * x + 0.5363 * y + 0.0514 * z), m = Math.cbrt(0.2119 * x + 0.6807 * y + 0.1074 * z), s = Math.cbrt(0.0883 * x + 0.2817 * y + 0.63 * z); return [100 * (0.2105 * l + 0.7936 * m - 0.0041 * s), 220 * (1.978 * l - 2.4286 * m + 0.4506 * s), 220 * (0.0259 * l + 0.7828 * m - 0.8087 * s)]; };
const gap2 = (a, b) => (a[0] - b[0]) ** 2 * 0.7 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
/* A few typical colours of a set, each with its spread. */
function palette(list, k) {
  if (!list.length) return []; const step = Math.max(1, Math.floor(list.length / 3000)), l = list.filter((_, i) => i % step === 0); let mid = [l[l.length >> 1]]; while (mid.length < Math.min(k, l.length)) { let b = l[0], d = -1; for (const c of l) { const q = Math.min(...mid.map(m => gap2(m, c))); if (q > d) { d = q; b = c; } } mid.push(b); }
  let sum; for (let t = 0; t < 9; t++) { sum = mid.map(() => [0, 0, 0, 0, 0]); for (const c of l) { let b = 0, d = 1e12; mid.forEach((m, j) => { const q = gap2(m, c); if (q < d) { d = q; b = j; } }); const s = sum[b]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++; s[4] += d; } mid = mid.map((m, j) => sum[j][3] ? sum[j].slice(0, 3).map(v => v / sum[j][3]) : m); }
  return mid.map((m, j) => ({ c: m, share: sum[j][3] / l.length, spread: Math.max(16, sum[j][3] ? sum[j][4] / sum[j][3] : 16) })).filter(m => m.share > 0.02);
}
const likely = (c, pal) => pal.reduce((s, m) => s + Math.sqrt(m.share) / Math.sqrt(m.spread) * Math.exp(-gap2(c, m.c) / (2.4 * m.spread + 12)), 0);

/* Is something worn on the head? The colours are read in rows, from the top of the skull down to the brows. Hair keeps one
   family of colours all the way, and shares it with the locks beside the face; a hat does not. */
const middleOf = l => [0, 1, 2].map(k => { const s = l.map(c => c[k]).sort((a, b) => a - b); return s[s.length >> 1]; });
const hairLike = c => { const C = Math.hypot(c[1], c[2]), h = Math.atan2(c[2], c[1]) * 57.3; return C < 9 || (h > (C > 18 ? 40 : 25) && h < 105 && C < 34); };
function findHat({ lab, rgbs, net, n, skull, U, V, u, isSkin, skin }) {
  const cell = (x, y) => { const i = Math.round(skull[0] + (U[0] * (y - 3.2) + V[0] * x) * u), j = Math.round(skull[1] + (U[1] * (y - 3.2) + V[1] * x) * u); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }, beside = [], S = skin[0].c;
  const fleshy = c => Math.hypot(c[1] / c[0] - S[1] / S[0], c[2] / c[0] - S[2] / S[0]) < 0.1 && Math.hypot(S[1], S[2]) > 6 && c[0] > 0.55 * S[0];
  const row = (y, a, b) => { const l = [], ids = []; let bare = 0, all = 0; for (const k of a < 0 ? [1] : [-1, 1]) for (let x = a; x <= b; x += 0.4) { const i = cell(k * x, y), c = lab[i]; if (!c) continue; all++; if (isSkin(c) || fleshy(c)) bare++; else { l.push(c); ids.push(i); } } return all > 6 ? { y, bare: bare / all, c: l.length > 3 ? middleOf(l) : null, ids } : null; };
  /* Locks beside the face: near its edge, not skin. */
  for (const k of [-1, 1]) for (let y = 1.5; y > -7; y -= 0.35) for (let x = 7.6; x < 10; x += 0.35) { const i = cell(k * x, y), c = lab[i]; if (c && !isSkin(c)) beside.push(i); }
  const support = beside.length ? beside.reduce((q, i) => q + net[i], 0) / beside.length : 0, side = beside.length ? middleOf(beside.map(i => lab[i])) : null;
  /* From the brows up, one part for each family of colours, until the background is reached. */
  const parts = []; for (let y = 4.6; y < 22; y += 0.4) { const r = row(y, y > 14 ? -3 : -4.4, y > 14 ? 3 : 4.4); if (!r || !r.c || r.bare > 0.55) continue; if (y > 11.5) { const out = row(y, 13, 18); if (out?.c && gap2(out.c, r.c) < 160) break; } const p = parts.at(-1); if (p && gap2(p.c, r.c) < 420) { p.rows.push(r.c); p.high = y; p.c = middleOf(p.rows); p.ids.push(...r.ids); } else parts.push({ c: r.c, rows: [r.c], high: y, low: y, ids: r.ids }); }
  /* Dyed hair: a colour no hair has by nature, but shared with the locks beside the face, or recognised as hair. */
  const around = [-1, 1].map(k => { const l = []; for (let y = 1; y < 10; y += 0.5) for (let x = 15; x < 19; x += 0.5) { const c = lab[cell(k * x, y)]; if (c) l.push(c); } return l.length > 8 ? middleOf(l) : null; }).filter(Boolean), scenery = c => around.some(w => gap2(w, c) < 400);
  const ownHair = p => (side && gap2(p.c, side) < 520 && (support > 0.12 || (around.length > 0 && !scenery(side)))) || p.ids.reduce((q, i) => q + net[i], 0) / p.ids.length > 0.55;
  const solid = parts.filter(p => p.rows.length > 2), odd = p => !fleshy(p.c) && p.low < 13.5 && ((!hairLike(p.c) && !ownHair(p)) || (support > 0.45 && gap2(p.c, side) > 900)), pale1 = p => p.c[0] > 52 && Math.hypot(p.c[1], p.c[2]) < 14, first = solid.findIndex((p, i) => odd(p) || (p.low < 21 && i && pale1(solid[i - 1]) && !hairLike(p.c) && !fleshy(p.c)));
  const none = { worn: false, edge: 99, beside, parts, support, /* On each side, whether what is beside the face differs from the wall behind it. */
    clear: [-1, 1].map(k => { const l = [], w = []; for (let y = 1; y > -7; y -= 0.4) { for (let x = 7.8; x < 10; x += 0.4) { const c = lab[cell(k * x, y)]; if (c && !isSkin(c)) l.push(c); } for (let x = 15.5; x < 19; x += 0.5) { const c = lab[cell(k * x, y + 6)]; if (c) w.push(c); } } return l.length > 12 && w.length > 12 && gap2(middleOf(l), middleOf(w)) > 500; }), note: solid.map(p => `${p.low.toFixed(1)}-${p.high.toFixed(1)} ${p.c.map(Math.round)}`).join(' | ') + ` side ${side?.map(Math.round)} net ${support.toFixed(2)}` }; if (first < 0) return none;
  /* White or grey hair, light at the front and darker behind: one neutral colour from the locks to the top. */
  const grey = c => Math.hypot(c[1], c[2]) < 8; if (support > 0.55 && side && side[0] > 36 && grey(side) && solid.every(p => grey(p.c))) return none;
  /* A pale band right under the odd part belongs to it. */
  let k = first; while (k > 0 && !fleshy(solid[k - 1].c) && Math.hypot(solid[k - 1].c[1], solid[k - 1].c[2]) < 14 && solid[k - 1].c[0] > 55 && !(support > 0.45 && gap2(solid[k - 1].c, side) < 500)) k--;
  const worn = solid.slice(k), band = worn[0], above = (() => { /* The strongest colour above the band, even when it is seen over a busy wall. */ const l = []; for (let y = band.high - 0.4; y < band.high + 5; y += 0.4) for (let x = -5; x <= 5; x += 0.4) { const i = cell(x, y), c = lab[i]; if (c && !hairLike(c) && gap2(c, band.c) > 420) l.push(i); } const reds = l.filter(i => lab[i][1] > 20 && lab[i][1] > Math.abs(lab[i][2]) * 0.8), use = reds.length > 45 ? reds : l; return use.length > 45 ? { c: middleOf(use.map(i => lab[i])), ids: use, rows: use } : null; })(), top = (pale1(band) && above) || worn.slice(1).find(p => gap2(p.c, band.c) > 420 && (!hairLike(p.c) || p.rows.length > 5)) || band, edge = band.low, color = p => [0, 1, 2].map(q => { const l = p.ids.map(i => rgbs[i][q]).sort((a, b) => a - b); return l[Math.floor(l.length * 0.6)]; });
  const reach = y => { let w = 0; for (const s of [-1, 1]) { let far = 0, miss = 0; for (let x = 3; x < 19; x += 0.4) { const c = lab[cell(s * x, y)]; if (c && Math.min(gap2(c, band.c), gap2(c, top.c)) < 500) { far = x; miss = 0; } else if (++miss > 3) break; } w = Math.max(w, far); } return w; };
  const brim = Math.max(reach(edge + 0.6), reach(edge + 1.4)), crown = reach(edge + 5), lowAt = x => { for (let y = 2; y < 12; y += 0.3) { const c = lab[cell(x, y)]; if (c && Math.min(gap2(c, band.c), gap2(c, top.c)) < 420) return y; } return 12; }, dip = (lowAt(-6) + lowAt(6)) / 2 - lowAt(0);
  /* Which way a soft tip falls: the side where its colour is seen lower. */
  let lean = 0; for (const s of [-1, 1]) for (let y = -4; y < 12; y += 0.5) for (let x = 9.5; x < 15; x += 0.5) { const c = lab[cell(s * x, y)]; if (c && gap2(c, top.c) < 420) lean += s; }
  const pale = band.c[0] > 60 && Math.hypot(band.c[1], band.c[2]) < 16, red = top.c[1] > 22 && top.c[1] > Math.abs(top.c[2]) * 0.8, kind = pale && red ? 'santa' : brim > crown + 4.5 && brim > 13 ? 'brimmed' : dip > 1.4 && !pale ? 'cap' : 'beanie';
  return { ...none, worn: true, edge: Math.min(edge, 9.6), kind, lean: lean < 0 ? -1 : 1, band: color(band), top: color(top), brim, crown, dip };
}

function findHair(photo, mesh, turn3, nets) {
  const { R, s, t } = turn3, n = 360, [mx, my, mside, ang] = mesh.view, ca = Math.cos(ang), sa = Math.sin(ang), view = [mx - sa * mside * 0.42, my + ca * mside * 0.42, mside * 2.5, ang], cell = view[2] / n;
  const flat = v => [t[0] + s * (R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2]), -(t[1] + s * (R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2]))], toGrid = ([x, y]) => { const dx = x - view[0], dy = y - view[1]; return [((dx * ca + dy * sa) / view[2] + 0.5) * n - 0.5, ((-dx * sa + dy * ca) / view[2] + 0.5) * n - 0.5]; };
  const u = s / cell, skull = toGrid(flat([0, 3.2, -4])), chin = toGrid(mesh.pts[152]), oval = PART.oval.map(i => toGrid(mesh.pts[i])), lower = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454, 334, 105].map(i => toGrid(mesh.pts[i]));
  const lab = new Array(n * n).fill(null), rgbs = new Array(n * n).fill(null), net = new Float32Array(n * n), N = n * n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = ((x + 0.5) / n - 0.5) * view[2], b = ((y + 0.5) / n - 0.5) * view[2], px = view[0] + a * ca - b * sa, py = view[1] + a * sa + b * ca; if (px < 1 || py < 1 || px > photo.width - 2 || py > photo.height - 2) continue;
    let r = 0, g = 0, l = 0, k = 0; const h = Math.max(0.5, cell / 3); for (const [i, j] of [[-h, -h], [h, -h], [-h, h], [h, h]]) { const q = (Math.round(clamp(py + j, 0, photo.height - 1)) * photo.width + Math.round(clamp(px + i, 0, photo.width - 1))) * 4; r += photo.data[q]; g += photo.data[q + 1]; l += photo.data[q + 2]; k++; }
    rgbs[y * n + x] = [r / k, g / k, l / k]; lab[y * n + x] = labOf(r / k, g / k, l / k); let best = 0, sum = 0; for (const m of nets) { const c = Math.cos(m.view[3]), q = Math.sin(m.view[3]), dx = px - m.view[0], dy = py - m.view[1], i = Math.round(((dx * c + dy * q) / m.view[2] + 0.5) * 512), j = Math.round(((-dx * q + dy * c) / m.view[2] + 0.5) * 512); if (i > 14 && j > 14 && i < 497 && j < 497) { sum += m.mask[j * 512 + i]; best++; } } net[y * n + x] = best ? sum / best : 0.5;   // no opinion outside its own view
  }
  /* What is surely skin, then what sits on the skull and does not look like it. */
  const skins = [], face = new Uint8Array(N), cheeks = [50, 280, 205, 425, 5, 195, 117, 346].map(i => toGrid(mesh.pts[i])); for (const [x, y] of cheeks) for (let j = -0.5 * u; j <= 0.5 * u; j++) for (let i = -0.5 * u; i <= 0.5 * u; i++) { const c = lab[Math.round(y + j) * n + Math.round(x + i)]; if (c) skins.push(c); }
  /* Only the better lit half: shadows and strands would pass for skin. */
  skins.sort((a, b) => b[0] - a[0]); const lit = skins.slice(0, Math.ceil(skins.length * 0.6)), skin = palette(lit, 2), shady = palette(skins, 4), hue = c => Math.atan2(c[2], c[1]) * 57.3, /* Pink or red hair may be as light as skin: its hue tells them apart. */
    dyed = (c, m) => Math.hypot(c[1], c[2]) > 9 && Math.hypot(m[1], m[2]) > 6 && Math.abs((hue(c) - hue(m) + 540) % 360 - 180) > 26, isSkin = c => skin.some(m => gap2(c, m.c) < Math.max(70, Math.min(160, 2.2 * m.spread)) && !dyed(c, m.c)), crown = []; let tried = 0;
  const up = [chin[0] - skull[0], chin[1] - skull[1]], ul = Math.hypot(...up), U = [-up[0] / ul, -up[1] / ul], V = [-U[1], U[0]];
  for (let a = -1.25; a <= 1.25; a += 0.03) for (let r = 7.4; r <= 9.4; r += 0.25) { const x = Math.round(skull[0] + (U[0] * Math.cos(a) + V[0] * Math.sin(a)) * r * u * (1 - 0.06 * Math.abs(a))), y = Math.round(skull[1] + (U[1] * Math.cos(a) + V[1] * Math.sin(a)) * r * u * (1 - 0.06 * Math.abs(a))), i = y * n + x; if (x < 0 || y < 0 || x >= n || y >= n || !lab[i]) continue; tried++; if (!isSkin(lab[i])) crown.push(i); }
  /* When the network clearly sees this hair, only the points it confirms teach the colours. */
  const seenToo = crown.filter(i => net[i] > 0.75), clear = seenToo.length > crown.length * 0.5; if (clear) crown.splice(0, crown.length, ...seenToo);
  const hat = findHat({ lab, rgbs, net, n, skull, U, V, u, isSkin, skin });
  if (hat.worn) { /* Under a hat, the colour of the hair is read beside the face. */
    crown.length = 0; for (const i of hat.beside) crown.push(i); tried = Math.max(crown.length, 1); }
  /* Far from the head: the background, seen above the shoulders. */
  const rest = []; for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) { const i = y * n + x; if (!lab[i]) continue; const dx = x - skull[0], dy = y - skull[1], along1 = -(dx * U[0] + dy * U[1]) / u, across = Math.abs(dx * V[0] + dy * V[1]) / u; if (inside(lower, x, y)) { face[i] = 1; continue; } if ((Math.hypot(dx, dy) > 14.5 * u && along1 < 9) || (across > 13 && along1 < 16)) if (net[i] < 0.5) rest.push(lab[i]); }
  if (crown.length < tried * 0.25 || (hat.worn && crown.length < 12)) return { mask: new Float32Array(N), view, n, bald: true, hat };
  /* The main colours of the crown, leaving out those that are mostly background. */
  let bg = palette(rest, 7), hair = palette(crown.map(i => lab[i]), 5); const netHair = []; for (let i = 0; i < N; i += 3) if (net[i] > 0.92 && lab[i] && Math.hypot(i % n - skull[0], Math.floor(i / n) - skull[1]) < 11 * u && !isSkin(lab[i])) netHair.push(lab[i]); if (netHair.length > 400) hair = [...hair, ...palette(netHair, 3).map(m => ({ ...m, share: m.share * 0.7 }))];
  const kept = hair.filter(m => likely(m.c, bg) < 1.3 * likely(m.c, hair)); if (kept.length) hair = kept;
  /* The network counts more where it agrees with the crown. */
  const agree = crown.reduce((q, i) => q + net[i], 0) / crown.length, trust = clear ? 0.58 : 0.12, chinDown = ul / u, eyeZones = PART.eyes.map(e => { const l = [...e.up, ...e.low.slice(1, -1).reverse()].map(i => toGrid(mesh.pts[i])); return grown(l, middle(l), 1.7); });
  const cost = new Float32Array(N), like = new Float32Array(N); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, c = lab[i]; if (!c) { cost[i] = 9; continue; } const within = inside(lower, x, y), h = likely(c, hair), o = Math.max(likely(c, bg), (within ? 5 : 1.4) * likely(c, within ? shady : skin)) + (within ? 0.012 : 0.0018), dx = x - skull[0], dy = y - skull[1], down = -(dx * U[0] + dy * U[1]) / u, across = Math.abs(dx * V[0] + dy * V[1]) / u;
    const wide = 1 - 0.5 * ease(12, 18, down < 0 ? Math.hypot(down, across * 1.1) : across); like[i] = clamp(h / (h + o) * (1 - trust) + net[i] * trust, 0, 1) * wide; if (down < 0 && down < -chinDown - 0.3 && down > -chinDown - 7 && across < 3.6) like[i] *= mix(0.4, 1, net[i] * trust * 1.6); if (within && eyeZones.some(z => inside(z, x, y))) like[i] *= 0.35; cost[i] = 0.05 + 2.2 * Math.max(0, 0.6 - like[i]) ** 1; if (within) cost[i] += 0.3; }
  if (hat.worn) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = x - skull[0], dy = y - skull[1]; if (3.2 + (dx * U[0] + dy * U[1]) / u > hat.edge) { like[y * n + x] = 0; cost[y * n + x] = 4; } }
  /* Shortest way from the crown, swept back and forth until it settles. */
  const far = new Float32Array(N).fill(1e6); for (const i of crown) if (like[i] > 0.5) far[i] = 0; const D = Math.SQRT2;
  for (let k = 0; k < 6; k++) { for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x, c = cost[i]; far[i] = Math.min(far[i], far[i - 1] + c, far[i - n] + c, far[i - n - 1] + c * D, far[i - n + 1] + c * D); } for (let y = n - 2; y > 0; y--) for (let x = n - 2; x > 0; x--) { const i = y * n + x, c = cost[i]; far[i] = Math.min(far[i], far[i + 1] + c, far[i + n] + c, far[i + n + 1] + c * D, far[i + n - 1] + c * D); } }
  const raw = new Float32Array(N), limit = 0.9 * u; for (let i = 0; i < N; i++) raw[i] = like[i] * (1 - ease(limit * 1.6, limit * 3, far[i]));
  /* Softened, so that single strands join and specks vanish. */
  const blur = (src, r) => { const mid = new Float32Array(N), out = new Float32Array(N); for (let y = 0; y < n; y++) { let q = 0, k = 0; for (let x = -r; x < n; x++) { if (x + r < n) { q += src[y * n + x + r]; k++; } if (x - r - 1 >= 0) { q -= src[y * n + x - r - 1]; k--; } if (x >= 0) mid[y * n + x] = q / k; } } for (let x = 0; x < n; x++) { let q = 0, k = 0; for (let y = -r; y < n; y++) { if (y + r < n) { q += mid[(y + r) * n + x]; k++; } if (y - r - 1 >= 0) { q -= mid[(y - r - 1) * n + x]; k--; } if (y >= 0) out[y * n + x] = q / k; } } return out; };
  const r = Math.max(1, Math.round(0.28 * u)), mask = blur(blur(raw, r), r);
  /* Where hair is lighter than its surroundings: locks and shine. */
  const L = new Float32Array(N), W = new Float32Array(N); for (let i = 0; i < N; i++) if (lab[i] && mask[i] > 0.5) { L[i] = lab[i][0]; W[i] = 1; } const wide = (a, k) => blur(blur(a, k), k), l1 = wide(L, r), w1 = wide(W, r), l2 = wide(L, Math.round(2.6 * u)), w2 = wide(W, Math.round(2.6 * u)), glow = new Float32Array(N); for (let i = 0; i < N; i++) glow[i] = mask[i] > 0.55 && w1[i] > 0.3 ? l1[i] / w1[i] - l2[i] / Math.max(w2[i], 1e-3) : -20;
  return { mask, glow, view, n, bald: false, hat };
}
