// NEON ARCADE MORPH : blocs qui tombent > labyrinthe > champ de rochers > blocs
// Langage à choisir dans Lumen : JavaScript
// @slider morphLen "Durée du morphing" 3 10 8 0.5 %
// @slider startAt "Décalage (aperçu)" 0 100 0 1 %
// @slider blockCount "Pièces jouées" 5 16 11 1
// @slider neonHalo "Halo néon" 0 200 100 5 %
// @slider scenery "Décor outrun" 0 100 70 1 %
// @slider volume "Volume" 0 100 60 1 %
// @controls strokeWidth warp
// @start light 60 opacity 100 softness 0

var TAU = Math.PI * 2;
var COLS = 11, ROWS = 18, NSEG = 900;
var SHAPES = [
  [[0,0],[1,0]], [[0,0],[1,0],[2,0]], [[0,0],[1,0],[0,1]], [[0,0],[1,0],[0,1],[1,1]],
  [[0,0],[1,0],[2,0],[1,1]], [[0,0],[1,0],[2,0],[2,1]], [[1,0],[0,1],[1,1],[2,1],[1,2]],
  [[0,0],[2,0],[0,1],[1,1],[2,1]], [[0,0],[1,0],[2,0],[3,0]]
];
var MAZE = [
  "###############",
  "#.............#",
  "#.##.##.##.##.#",
  "#.#.........#.#",
  "#...##.#.##...#",
  "##.#...#...#.##",
  "#..#.##.##.#..#",
  "#.##.......##.#",
  "#....##.##....#",
  "#.##.#...#.##.#",
  "#.......#.....#",
  "##.#.##.#.#.#.#",
  "#..#....#...#.#",
  "#.####.###.##.#",
  "#.............#",
  "###############"
];
var DIRS = [[1,0],[0,1],[-1,0],[0,-1]];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function frac(v) { return v - Math.floor(v); }
function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }

// ---------- jeu 1 : blocs ----------
function rotate(cells, n) {
  var c = cells.map(function (p) { return [p[0], p[1]]; });
  for (var i = 0; i < n; i++) c = c.map(function (p) { return [-p[1], p[0]]; });
  var mx = Math.min.apply(null, c.map(function (p) { return p[0]; }));
  var my = Math.min.apply(null, c.map(function (p) { return p[1]; }));
  return c.map(function (p) { return [p[0] - mx, p[1] - my]; });
}
function fits(board, cells, x, y) {
  return cells.every(function (p) {
    var cx = x + p[0], cy = y + p[1];
    return cx >= 0 && cx < COLS && cy < ROWS && (cy < 0 || !board[cy][cx]);
  });
}
function score(board) {
  var full = 0, holes = 0, heights = [], bump = 0, total = 0, x, y;
  for (y = 0; y < ROWS; y++) if (board[y].every(Boolean)) full++;
  for (x = 0; x < COLS; x++) {
    var h = 0;
    for (y = 0; y < ROWS; y++) {
      if (board[y][x]) { if (!h) h = ROWS - y; } else if (h) holes++;
    }
    heights.push(h); total += h;
    if (x) bump += Math.abs(h - heights[x - 1]);
  }
  return full * 8 - holes * 4 - total * 0.5 - bump * 0.3;
}
function makeBlocks(ctx, rnd) {
  var board = [], x, y, i;
  for (y = 0; y < ROWS; y++) board.push(new Array(COLS).fill(0));
  for (y = ROWS - 5; y < ROWS; y++) {             // départ déjà bien rempli
    var gap = Math.floor(rnd() * COLS), gap2 = Math.floor(rnd() * COLS);
    for (x = 0; x < COLS; x++) {
      var tone = 1 + Math.floor(rnd() * 6);
      if (x !== gap && (y > ROWS - 3 || x !== gap2)) board[y][x] = tone;
    }
  }
  var moves = [], n = Math.round(ctx.params.blockCount);
  for (i = 0; i < 16; i++) {
    var kind = Math.floor(rnd() * SHAPES.length), tone2 = 1 + Math.floor(rnd() * 6);
    if (i >= n) continue;
    var best = null;
    for (var r = 0; r < 4; r++) {
      var cells = rotate(SHAPES[kind], r);
      for (x = 0; x < COLS; x++) {
        if (!fits(board, cells, x, 0)) continue;
        y = 0; while (fits(board, cells, x, y + 1)) y++;
        var test = board.map(function (row) { return row.slice(); });
        cells.forEach(function (p) { test[y + p[1]][x + p[0]] = tone2; });
        var s = score(test);
        if (!best || s > best.s) best = { s: s, x: x, y: y, r: r, after: test };
      }
    }
    if (!best) break;
    var full = [];
    for (y = 0; y < ROWS; y++) if (best.after[y].every(Boolean)) full.push(y);
    var next = best.after.filter(function (row) { return !row.every(Boolean); });
    while (next.length < ROWS) next.unshift(new Array(COLS).fill(0));
    moves.push({ kind: kind, tone: tone2, x: best.x, y: best.y, r: best.r, before: board, after: best.after, full: full });
    board = next;
  }
  return { moves: moves, last: board };
}

// ---------- jeu 2 : labyrinthe ----------
function open(x, y) { return MAZE[y] !== undefined && MAZE[y][x] === '.'; }
function firstStep(from, goal, danger) {        // parcours en largeur
  var queue = [[from[0], from[1], -1]], seen = {};
  seen[from] = true;
  while (queue.length) {
    var c = queue.shift();
    for (var d = 0; d < 4; d++) {
      var nx = c[0] + DIRS[d][0], ny = c[1] + DIRS[d][1], key = nx + ',' + ny;
      if (!open(nx, ny) || seen[key] || danger(nx, ny)) continue;
      seen[key] = true;
      var first = c[2] < 0 ? d : c[2];
      if (goal(nx, ny)) return first;
      queue.push([nx, ny, first]);
    }
  }
  return -1;
}
function makeMaze(rnd) {
  var hero = [7, 10], foes = [[1, 1], [13, 1], [13, 14]], last = [-1, -1, -1];
  var eaten = {}, steps = [], STEPS = 56;
  eaten[hero] = 0;
  if (!open(7, 10)) hero = [6, 10];
  for (var s = 0; s <= STEPS; s++) {
    steps.push({ hero: hero.slice(), foes: foes.map(function (f) { return f.slice(); }) });
    var near = function (x, y) { return foes.some(function (f) { return Math.abs(f[0] - x) + Math.abs(f[1] - y) <= 2; }); };
    var fresh = function (x, y) { return eaten[[x, y]] === undefined; };
    var d = firstStep(hero, fresh, near);
    if (d < 0) d = firstStep(hero, fresh, function () { return false; });
    if (d >= 0) hero = [hero[0] + DIRS[d][0], hero[1] + DIRS[d][1]];
    if (eaten[hero] === undefined) eaten[hero] = s + 1;
    foes = foes.map(function (f, i) {
      var choices = [];
      for (var k = 0; k < 4; k++) if (open(f[0] + DIRS[k][0], f[1] + DIRS[k][1]) && k !== (last[i] + 2) % 4) choices.push(k);
      if (!choices.length) choices = [(last[i] + 2) % 4];
      var pick = choices[Math.floor(rnd() * choices.length)];
      if (rnd() < 0.35) choices.forEach(function (k) {
        var dist = function (j) { return Math.abs(f[0] + DIRS[j][0] - hero[0]) + Math.abs(f[1] + DIRS[j][1] - hero[1]); };
        if (dist(k) < dist(pick)) pick = k;
      });
      last[i] = pick;
      return [f[0] + DIRS[pick][0], f[1] + DIRS[pick][1]];
    });
  }
  return { steps: steps, eaten: eaten, n: STEPS };
}

// ---------- jeu 3 : rochers ----------
function makeRocks(rnd) {
  var rocks = [], shots = [], i, k;
  for (i = 0; i < 9; i++) {
    var a = rnd() * TAU, d = 0.24 + 0.22 * rnd(), shape = [];
    for (k = 0; k < 9; k++) shape.push(0.7 + 0.45 * rnd());
    rocks.push({ x: 0.5 + Math.cos(a) * d, y: 0.5 + Math.sin(a) * d, vx: (rnd() - 0.5) * 0.35, vy: (rnd() - 0.5) * 0.35,
      size: 0.045 + 0.03 * rnd(), spin: (rnd() - 0.5) * 8, tone: rnd(), shape: shape });
  }
  for (k = 0; k < 6; k++) {
    var t = 0.12 + k * 0.155, rock = rocks[k];
    var hx = frac(rock.x + rock.vx * t), hy = frac(rock.y + rock.vy * t);
    shots.push({ t: t, rock: k, x: hx, y: hy, a: Math.atan2(hy - 0.5, hx - 0.5), turn: rnd() * TAU });
  }
  return { rocks: rocks, shots: shots };
}

// Tout ce que draw et sound partagent : mêmes tirages, même ordre
function makeWorld(ctx) {
  var rnd = ctx.rng;
  var blocks = makeBlocks(ctx, rnd), maze = makeMaze(rnd), rocks = makeRocks(rnd);
  var m = clamp(ctx.params.morphLen, 1, 10) / 100;
  return { blocks: blocks, maze: maze, rocks: rocks, m: m,
    span: [ { from: 0.9 + m, len: 0.4 - m }, { from: 0.3 + m, len: 0.3 - m }, { from: 0.6 + m, len: 0.3 - m } ],
    cuts: [ { at: 0.3, a: 0, b: 1 }, { at: 0.6, a: 1, b: 2 }, { at: 0.9, a: 2, b: 0 } ] };
}

// ---------- scènes : uniquement des segments [x0,y0,x1,y1,teinte,force] ----------
function poly(out, pts, tone, force, closed) {
  for (var i = 0; i < pts.length - (closed ? 0 : 1); i++) {
    var a = pts[i], b = pts[(i + 1) % pts.length];
    out.push([a[0], a[1], b[0], b[1], tone, force]);
  }
}
function box(out, x, y, s, tone, force) { poly(out, [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], tone, force, true); }
function ring(out, x, y, r, n, turn, tone, force) {
  var pts = [];
  for (var i = 0; i < n; i++) pts.push([x + Math.cos(turn + i / n * TAU) * r, y + Math.sin(turn + i / n * TAU) * r]);
  poly(out, pts, tone, force, true);
}

function sceneBlocks(ctx, world, u) {
  var out = [], game = world.blocks, n = game.moves.length;
  var c = Math.min(ctx.h * 0.84 / ROWS, ctx.w * 0.84 / COLS);
  var ox = (ctx.w - c * COLS) / 2, oy = (ctx.h - c * ROWS) / 2;
  var cell = function (x, y, tone, force) {
    box(out, ox + x * c + c * 0.09, oy + y * c + c * 0.09, c * 0.82, tone / 7, force);
    box(out, ox + x * c + c * 0.3, oy + y * c + c * 0.3, c * 0.4, tone / 7, force * 0.4);
  };
  poly(out, [[ox, oy], [ox, oy + ROWS * c], [ox + COLS * c, oy + ROWS * c], [ox + COLS * c, oy]], 0.85, 0.9, false);
  var p = clamp(u, 0, 0.9999) * n, i = Math.floor(p), k = p - i;
  var move = game.moves[i], board = k < 0.72 ? move.before : move.after;
  if (u >= 1) board = game.last;
  for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
    if (!board[y][x]) continue;
    var flash = k >= 0.72 && u < 1 && move.full.indexOf(y) >= 0;
    if (flash && Math.floor((k - 0.72) * 24) % 2) continue;
    cell(x, y, flash ? 7 : board[y][x], 1);
  }
  if (u < 1 && k < 0.72) {
    var turns = Math.min(move.r, Math.floor(k / 0.1));
    var shape = rotate(SHAPES[move.kind], turns);
    var wide = Math.max.apply(null, shape.map(function (q) { return q[0]; }));
    var start = Math.floor(COLS / 2) - 1;
    var px = clamp(Math.round(start + (move.x - start) * ease(k / 0.45)), 0, COLS - 1 - wide);
    if (k > 0.45) px = move.x;
    var py = Math.floor(move.y * Math.pow(k / 0.72, 1.4));
    shape.forEach(function (q) { cell(px + q[0], py + q[1], move.tone, 1.2); });
  }
  return out;
}

function sceneMaze(ctx, world, u) {
  var out = [], game = world.maze, W = MAZE[0].length, H = MAZE.length;
  var c = Math.min(ctx.h * 0.86 / H, ctx.w * 0.92 / W);
  var ox = (ctx.w - c * W) / 2, oy = (ctx.h - c * H) / 2;
  var P = function (x, y) { return [ox + x * c, oy + y * c]; };
  var wall = function (x, y) { return MAZE[y] !== undefined && MAZE[y][x] === '#'; };
  var x, y;
  for (y = 0; y <= H; y++) for (x = 0; x < W; x++)          // bords horizontaux
    if (y > 0 && y < H && wall(x, y) !== wall(x, y - 1)) poly(out, [P(x, y), P(x + 1, y)], 0.8, 0.75, false);
  for (x = 1; x < W; x++) for (y = 0; y < H; y++)           // bords verticaux
    if (wall(x, y) !== wall(x - 1, y)) poly(out, [P(x, y), P(x, y + 1)], 0.8, 0.75, false);
  poly(out, [P(0, 0), P(W, 0), P(W, H), P(0, H)], 0.6, 0.8, true);
  var p = clamp(u, 0, 1) * (game.n - 0.001), s = Math.floor(p), k = p - s;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
    var when = game.eaten[[x, y]];
    if (!open(x, y) || (when !== undefined && when <= p)) continue;
    ring(out, ox + (x + 0.5) * c, oy + (y + 0.5) * c, c * 0.09, 4, 0, 1, 0.8);
  }
  var a = game.steps[s], b = game.steps[s + 1];
  var mix = function (q, r) { return [ox + (q[0] + 0.5 + (r[0] - q[0]) * k) * c, oy + (q[1] + 0.5 + (r[1] - q[1]) * k) * c]; };
  // le héros : un bolide néon en chevron
  var h = mix(a.hero, b.hero), ang = Math.atan2(b.hero[1] - a.hero[1], b.hero[0] - a.hero[0]);
  var R = function (dx, dy) { return [h[0] + (dx * Math.cos(ang) - dy * Math.sin(ang)) * c, h[1] + (dx * Math.sin(ang) + dy * Math.cos(ang)) * c]; };
  poly(out, [R(0.48, 0), R(-0.36, -0.34), R(-0.18, 0), R(-0.36, 0.34)], 0.55, 1.6, true);
  poly(out, [R(0.22, 0), R(-0.08, -0.1), R(-0.08, 0.1)], 1, 1.3, true);
  poly(out, [R(-0.42, -0.16), R(-0.72, -0.16)], 0.35, 1, false);
  poly(out, [R(-0.42, 0.16), R(-0.72, 0.16)], 0.35, 1, false);
  // les drones : deux carrés qui tournent
  for (var i = 0; i < 3; i++) {
    var f = mix(a.foes[i], b.foes[i]), turn = u * TAU * 4 + i;
    ring(out, f[0], f[1], c * 0.44, 4, turn, 0.2 + i * 0.17, 1.4);
    ring(out, f[0], f[1], c * 0.2, 4, -turn, 1, 1.1);
  }
  return out;
}

function sceneRocks(ctx, world, u) {
  var out = [], game = world.rocks;
  var w = ctx.w * 0.96, h = ctx.h * 0.92, ox = ctx.w * 0.02, oy = ctx.h * 0.04, s = Math.min(w, h);
  u = clamp(u, 0, 1);
  var draw1 = function (x, y, size, rock, turn) {
    var pts = rock.shape.map(function (m, j) {
      var a = turn + j / rock.shape.length * TAU;
      return [ox + x * w + Math.cos(a) * size * m * s, oy + y * h + Math.sin(a) * size * m * s];
    });
    poly(out, pts, 0.15 + 0.7 * rock.tone, 1.1, true);
  };
  game.rocks.forEach(function (rock, i) {
    var shot = null;
    game.shots.forEach(function (q) { if (q.rock === i) shot = q; });
    if (!shot || u < shot.t) { draw1(frac(rock.x + rock.vx * u), frac(rock.y + rock.vy * u), rock.size, rock, rock.spin * u); return; }
    var age = u - shot.t;
    for (var side = -1; side <= 1; side += 2) {           // deux éclats
      var dir = shot.a + side * 1.2;
      draw1(frac(shot.x + Math.cos(dir) * age * 0.3), frac(shot.y + Math.sin(dir) * age * 0.3), rock.size * 0.55, rock, rock.spin * u * 2);
    }
    if (age < 0.07) for (var j = 0; j < 10; j++) {        // explosion
      var a = shot.turn + j / 10 * TAU, r0 = (0.02 + age * 1.6) * s, r1 = r0 + 0.035 * s * (1 - age / 0.07);
      var cx = ox + shot.x * w, cy = oy + shot.y * h;
      poly(out, [[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], 1, 1.6, false);
    }
  });
  var prev = -Math.PI / 2, angle = prev, done = false;
  game.shots.forEach(function (q) {                        // le vaisseau vise la prochaine cible
    if (done) return;
    var d = Math.atan2(Math.sin(q.a - prev), Math.cos(q.a - prev));
    if (u < q.t) { angle = prev + d * ease((u - (q.t - 0.13)) / 0.08); done = true; }
    else { prev = q.a; angle = q.a; }
    var fly = (u - (q.t - 0.05)) / 0.05;
    if (fly > 0 && fly < 1) {
      var sx = ox + w / 2, sy = oy + h / 2, tx = ox + q.x * w, ty = oy + q.y * h;
      var f0 = Math.max(0, fly - 0.18);
      poly(out, [[sx + (tx - sx) * f0, sy + (ty - sy) * f0], [sx + (tx - sx) * fly, sy + (ty - sy) * fly]], 1, 1.8, false);
    }
  });
  var R = function (dx, dy) { return [ox + w / 2 + (dx * Math.cos(angle) - dy * Math.sin(angle)) * s * 0.05,
    oy + h / 2 + (dx * Math.sin(angle) + dy * Math.cos(angle)) * s * 0.05]; };
  poly(out, [R(1.2, 0), R(-0.2, -0.35), R(-0.9, -0.85), R(-0.55, 0), R(-0.9, 0.85), R(-0.2, 0.35)], 0.55, 1.6, true);
  poly(out, [R(0.55, 0), R(-0.2, -0.14), R(-0.2, 0.14)], 1, 1.3, true);
  return out;
}

var SCENES = [sceneBlocks, sceneMaze, sceneRocks];

// découpe une scène en exactement NSEG morceaux, pour que tout puisse se transformer
function resample(ctx, segs) {
  var lens = segs.map(function (s) { return Math.hypot(s[2] - s[0], s[3] - s[1]) + 0.001; });
  var total = lens.reduce(function (a, b) { return a + b; }, 0);
  var list = segs.map(function (s, i) { return { s: s, len: lens[i], n: 1 }; });
  var extra = NSEG - segs.length, acc = 0, given = 0;
  list.forEach(function (e) {
    acc += e.len / total * Math.max(0, extra);
    var add = Math.round(acc) - given; given += add; e.n += add;
  });
  var out = [];
  list.forEach(function (e) {
    var s = e.s;
    for (var j = 0; j < e.n; j++) {
      var a = j / e.n, b = (j + 1) / e.n;
      out.push([s[0] + (s[2] - s[0]) * a, s[1] + (s[3] - s[1]) * a, s[0] + (s[2] - s[0]) * b, s[1] + (s[3] - s[1]) * b, s[4], s[5]]);
    }
  });
  out = out.slice(0, NSEG);
  var cx = ctx.w / 2, cy = ctx.h / 2;                      // tri angulaire : trajets cohérents
  return out.map(function (s) { return [Math.atan2((s[1] + s[3]) / 2 - cy, (s[0] + s[2]) / 2 - cx), s]; })
    .sort(function (a, b) { return a[0] - b[0]; }).map(function (e) { return e[1]; });
}

function neon(ctx, x0, y0, x1, y1, tone, force) {
  var u = ctx.unit, wd = 2.6 * u * ctx.params.strokeWidth / 2, halo = ctx.params.neonHalo / 100;
  if (halo > 0) ctx.line(x0, y0, x1, y1, wd * 4.5, tone, clamp(0.11 * force * halo, 0, 0.5));
  ctx.line(x0, y0, x1, y1, wd * 1.3, tone, clamp(0.85 * force, 0, 1));
}

// ---------- décor outrun : soleil rayé et grille en perspective ----------
function backdrop(ctx, T) {
  var a = ctx.params.scenery / 100;
  if (a <= 0) return;
  var w = ctx.w, h = ctx.h, u = ctx.unit, horizon = h * 0.64, R = Math.min(w, h) * 0.3, i, k;
  for (i = 0; i < 26; i++) {                                // soleil
    k = i / 25;
    var y = horizon - R * (1 - k);
    var half = Math.sqrt(Math.max(0, R * R - (y - horizon) * (y - horizon)));
    var th = R / 26 * (0.82 - 0.6 * k);
    ctx.line(w / 2 - half, y, w / 2 + half, y, th, 0.95 - 0.55 * k, 0.4 * a);
  }
  ctx.line(0, horizon, w, horizon, 3 * u, 0.55, 0.9 * a);
  for (i = 0; i < 12; i++) {                                // lignes qui avancent
    k = frac(i / 12 + 8 * T / 12 * 3);
    var gy = horizon + (h - horizon) * k * k;
    ctx.line(0, gy, w, gy, 1.6 * u, 0.4, 0.8 * a * k);
  }
  for (i = -10; i <= 10; i++) ctx.line(w / 2 + i * w * 0.025, horizon, w / 2 + i * w * 0.17, h, 1.4 * u, 0.3, 0.45 * a);
}

function draw(ctx) {
  var world = makeWorld(ctx), u = ctx.unit, m = world.m;
  var T = frac(ctx.time + ctx.params.startAt / 100);
  var stars = [];
  for (var i = 0; i < 90; i++) stars.push([ctx.rng(), ctx.rng(), ctx.rng()]);
  stars.forEach(function (s) {
    var tw = 0.5 + 0.5 * Math.sin(TAU * (3 * T + s[2]));
    ctx.dot(s[0] * ctx.w, s[1] * ctx.h * 0.64, (1 + 2 * s[2]) * u, 0.9, 0.5 * tw * ctx.params.scenery / 100, 0.4);
  });
  backdrop(ctx, T);

  var cut = null;
  world.cuts.forEach(function (c) { if (T >= c.at && T < c.at + m) cut = c; });
  var localTime = function (g, t) { return frac(t - world.span[g].from) / world.span[g].len; };

  if (!cut) {
    var g = frac(T - 0.9 - m) < world.span[0].len ? 0 : (T < 0.6 ? 1 : 2);
    SCENES[g](ctx, world, localTime(g, T)).forEach(function (s) { neon(ctx, s[0], s[1], s[2], s[3], s[4], s[5]); });
    return;
  }

  var k = (T - cut.at) / m, peak = Math.sin(Math.PI * k);
  var A = resample(ctx, SCENES[cut.a](ctx, world, 1)), B = resample(ctx, SCENES[cut.b](ctx, world, 0));
  var warp = clamp(ctx.params.warp, 0, 4), short = Math.min(ctx.w, ctx.h);
  var tick = Math.floor(k * 18);
  for (var j = 0; j < NSEG; j++) {
    var a = A[j], b = B[j];
    var lag = ctx.valueNoise(j * 0.045, 3.7, 11);           // chaque morceau part à son heure
    var q = ease((k - clamp(lag, 0, 1) * 0.4) / 0.6), wob = Math.sin(Math.PI * q);
    var p = [];
    for (var n = 0; n < 4; n++) p[n] = a[n] + (b[n] - a[n]) * q;
    for (var e = 0; e < 4; e += 2) {                        // déformation liquide
      var nx = p[e] / short, ny = p[e + 1] / short;
      p[e] += Math.sin(ny * 17 + k * 9) * wob * warp * short * 0.07;
      p[e + 1] += Math.sin(nx * 13 - k * 11) * wob * warp * short * 0.07;
    }
    if (ctx.valueNoise(j * 0.31, tick * 1.7, 5) > 0.72) {    // décrochage numérique
      var jump = (ctx.valueNoise(j * 0.17, tick * 2.3, 9) - 0.5) * short * 0.16 * peak * warp;
      p[0] += jump; p[2] += jump;
    }
    var drip = lag * lag * wob * short * 0.12 * warp;        // coulure façon pluie de code
    var tone = a[4] + (b[4] - a[4]) * q, force = a[5] + (b[5] - a[5]) * q;
    neon(ctx, p[0], p[1] + drip, p[2], p[3] + drip * (1 + wob), tone, force * (1 + 0.5 * wob));
  }
  var cols = 34, cw = ctx.w / cols;                          // pluie de glyphes
  for (var col = 0; col < cols; col++) {
    var head = frac(ctx.valueNoise(col * 1.9, 0.5, 21) * 3 + k * (1 + col % 3));
    for (var t = 0; t < 12; t++) {
      var gy = head * (ctx.h * 1.4) - t * cw * 0.9, gx = (col + 0.5) * cw;
      var bits = Math.floor(ctx.valueNoise(col * 3.1 + t * 5.3, tick * 1.9, 31) * 97);
      var alpha = peak * (1 - t / 12) * 0.8, sz = cw * 0.22;
      var segs = [[-1,-1,1,-1], [-1,0,1,0], [-1,1,1,1], [-1,-1,-1,1], [1,-1,1,0], [0,0,0,1]];
      for (var v = 0; v < 6; v++) if ((bits >> v) & 1)
        ctx.line(gx + segs[v][0] * sz, gy + segs[v][1] * sz, gx + segs[v][2] * sz, gy + segs[v][3] * sz, 1.8 * u, t ? 0.45 : 1, alpha);
    }
  }
}

// ---------- son ----------
function sound(ctx) {
  var world = makeWorld(ctx), v = ctx.params.volume / 100, D = ctx.duration, m = world.m;
  var shift = ctx.params.startAt / 100;
  var at = function (phase) { return frac(phase - shift); };          // moment de l'image > moment du son
  var local = function (g, x) { return at(world.span[g].from + x * world.span[g].len); };
  var note = function (t, name, sec, vol, voice, side) { ctx.note(t, name, sec, vol * v, voice, side || 0); };

  // blocs : petite ritournelle originale, basse et impacts
  var tune = [0, 4, 2, 5, 3, 7, 5, 4, 6, 3, 5, 2, 4, 1, 2, -1], bass = ['A2', 'A2', 'F2', 'G2'];
  var beats = clamp(Math.round(world.span[0].len * D / 0.22), 8, 160);
  for (var i = 0; i < beats; i++) {
    note(local(0, i / beats), ctx.scale(tune[i % 16], 'A4', 'minor'), 0.18, 0.2, 'pluck', (i % 2) * 0.4 - 0.2);
    if (i % 2 === 0) note(local(0, i / beats), bass[Math.floor(i / 8) % 4], 0.3, 0.3, 'bass');
  }
  var moves = world.blocks.moves, n = moves.length;
  moves.forEach(function (mv, j) {
    var land = local(0, (j + 0.72) / n), side = mv.x / COLS * 1.4 - 0.7;
    for (var r = 0; r < mv.r; r++) note(local(0, (j + 0.1 * (r + 1)) / n), ctx.scale(r + 7, 'A4', 'minor'), 0.08, 0.16, 'soft', side);
    note(land, 'A2', 0.2, 0.4, 'bass', side);
    ctx.noise(land, 0.06, 0.22 * v, 0.25, side);
    if (mv.full.length) [0, 2, 4, 7, 9].forEach(function (step, s) {
      note(at(world.span[0].from + (j + 0.75) / n * world.span[0].len) + s * 0.06 / D, ctx.scale(step, 'A5', 'minor'), 0.35, 0.3, 'bell', side);
    });
  });

  // labyrinthe : « blip-blop » quand on ramasse, sirène douce des drones
  var game = world.maze;
  Object.keys(game.eaten).forEach(function (key, j) {
    var step = game.eaten[key];
    if (step <= 0 || step > game.n) return;
    var side = Number(key.split(',')[0]) / 14 * 1.6 - 0.8;
    note(local(1, step / game.n), j % 2 ? 'E5' : 'B4', 0.09, 0.3, 'soft', side);
  });
  var waves = clamp(Math.round(world.span[1].len * D / 0.3), 4, 80);
  for (var w = 0; w < waves; w++) note(local(1, w / waves), w % 2 ? 'D4' : 'G3', 0.3, 0.12, 'pad', w % 2 ? 0.5 : -0.5);

  // rochers : pulsation grave, tirs, explosions
  var pulses = clamp(Math.round(world.span[2].len * D / 0.5), 4, 60);
  for (var b = 0; b < pulses; b++) note(local(2, b / pulses), b % 3 === 2 ? 'C2' : 'E2', 0.22, 0.45, 'bass');
  world.rocks.shots.forEach(function (q) {
    var side = q.x * 1.6 - 0.8, start = local(2, q.t - 0.05);
    for (var s = 0; s < 6; s++) note(start + s * 0.018 / D, 1500 * Math.pow(0.8, s), 0.06, 0.16, 'pluck', side);
    ctx.noise(local(2, q.t), 0.4, 0.4 * v, 0.2, side);
    note(local(2, q.t), 'A1', 0.5, 0.4, 'bass', side);
  });

  // morphing : balayage numérique, grésillement et « aspiration » entre deux mondes
  var table = [];
  for (var h = 0; h < 256; h++) table.push(ctx.rng());
  ctx.wave(function (seconds, time) {
    var T = frac(time + shift);
    for (var c = 0; c < 3; c++) {
      var k = (T - world.cuts[c].at) / m;
      if (k <= 0 || k >= 1) continue;
      var sec = k * m * D, env = Math.pow(Math.sin(Math.PI * k), 0.7);
      var rate = 14 + 30 * k, grain = table[(Math.floor(sec * rate) + c * 61) % 256];
      var sweep = 90 * sec + 420 * sec * k * k;                       // montée
      var fm = Math.sin(TAU * sweep + 6 * (1 - k) * Math.sin(TAU * sweep * 2.01));
      var data = Math.sin(TAU * sec * (500 + Math.floor(grain * 12) * 190));
      data = Math.round(data * 3) / 3 * (frac(sec * rate) < 0.6 ? 1 : 0);
      var sub = Math.sin(TAU * (75 * sec - 22 * sec * k));
      var mix = 0.3 * fm + 0.16 * data + 0.34 * sub;
      var pan = 0.7 * Math.sin(TAU * (k * 3));
      return [mix * env * v * (1 - 0.4 * pan), mix * env * v * (1 + 0.4 * pan)].map(function (x) { return clamp(x, -1, 1); });
    }
    return [0, 0];
  });
  world.cuts.forEach(function (c) {
    ctx.noise(at(c.at), m * D, 0.18 * v, 0.7, 0);
    note(at(c.at + m * 0.9), 'A5', 1.2, 0.22, 'bell');
  });
  ctx.drone('A1', 0.1 * v, 'pad');
  ctx.space(0.3);
}