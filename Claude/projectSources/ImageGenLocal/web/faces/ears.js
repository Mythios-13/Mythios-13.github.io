/* Ears, as small solids fixed to the side of the head: a flap that stands away from the skull toward the back. Seen from the
   front it is narrow; it opens when its side turns to us, and goes behind the face on the other side. */
const EAR = { /* [toward the back, up], in head units, from the top of the root round to its foot */
  line: [[0, 1.75], [0.5, 2.75], [1.5, 3.2], [2.7, 2.75], [3.3, 1.6], [3.2, 0.2], [2.6, -1.1], [1.95, -2.3], [1.15, -3.05], [0.35, -2.9], [0, -2.1]],
  fold: [[0.75, 1.9], [1.5, 2.35], [2.35, 1.95], [2.6, 1], [2.4, -0.1], [1.75, -1.1]], hole: [[0.35, 0.9], [1.15, 1.35], [1.95, 0.8], [1.9, -0.3], [1.2, -1.25], [0.4, -0.9]], stand: 0.56
};
/* `rim` is the outline of the head as this style draws it: the root of the ear is laid on it. */
function earsOf(q, rim, size = 1) {
  const P = q.person, o = q.place([0, 0, 0]), e1 = q.place([1, 0, 0]), ax = [e1[0] - o[0], e1[1] - o[1]], al = Math.hypot(...ax) || 1;
  return [-1, 1].map((k, n) => {
    const m = [0, 1, 2].map(j => PART.ear[n].reduce((s, i) => s + q.f[i][j], 0) / 4), base = [m[0], m[1] + 0.9, m[2] - 0.5], facing = k * (e1[2] - o[2]), root = q.place(base);
    /* Where the outline of the head is, on the line that goes through both ears. */
    const X = [ax[0] / al * k, ax[1] / al * k], Y = [-X[1], X[0]], along1 = p => p[0] * X[0] + p[1] * X[1], off = p => (p[0] - root[0]) * Y[0] + (p[1] - root[1]) * Y[1]; let edge = -1e9;
    for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length], u = off(a), v = off(b); if (u * v <= 0 && u !== v) edge = Math.max(edge, mix(along1(a), along1(b), u / (u - v))); }
    let move = edge > -1e8 ? clamp(edge - along1(root) - 0.2 * q.u, -2.5 * q.u, 3 * q.u) : 0; if (move > 0) move *= 1 - ease(0.12, 0.5, facing);
    const put = ([s, t]) => { const back = (s + 0.13 * t) * size, p = q.place([base[0] + k * back * Math.sin(EAR.stand), base[1] + t * size, base[2] - back * Math.cos(EAR.stand)]); return [p[0] + X[0] * move, p[1] + X[1] * move]; };
    const line = along(EAR.line.map(put), q.u * 0.35).map(p => p.slice(0, 2)); return { line, shape: line, fold: EAR.fold.map(put), hole: EAR.hole.map(put), facing, rim, hidden: P.hair.hangs, skull: q.hair.front.length ? null : [...q.place([0, 3.2, -5]).slice(0, 2), 7.75 * q.u] };
  });
}
/* Draws each ear that can be seen; the far one only where it comes out from behind the head. */
function eachEar(g, ears, draw) {
  ears.forEach((e, i) => { if (e.hidden || e.facing < -0.62) return; if (e.facing >= 0) return draw(e, i); const [x0, y0, x1, y1] = boxOf([...e.rim, ...e.line]), d = (x1 - x0) * 0.2; g.save(); const room = new Path2D(); room.rect(x0 - d, y0 - d, x1 - x0 + 2 * d, y1 - y0 + 2 * d); room.addPath(pathOf(e.rim)); g.clip(room, 'evenodd'); if (e.skull) { const bare = new Path2D(); bare.rect(x0 - 2 * d, y0 - 2 * d, x1 - x0 + 4 * d, y1 - y0 + 4 * d); bare.arc(...e.skull, 0, 7); g.clip(bare, 'evenodd'); } draw(e, i); g.restore(); });
}
/* The back of a head with short hair: it shows when the head turns. */
function backHead(g, q, color, ink = null, w = 0) {
  if (!q.hair.front.length || q.person.hair.hangs) return false; const [x, y] = q.place([0, 3.9, -4.2]), r = 7.9 * q.u; if (ink) disc(g, x, y, r + w, ink); disc(g, x, y, r, color); return true;
}
