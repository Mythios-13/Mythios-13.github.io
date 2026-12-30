// ROBOT DISCO 3D
// Langage à choisir dans Lumen : JavaScript
// @slider bpm "Tempo (BPM)" 60 180 120 1
// @toggle solid "Surfaces pleines (sinon fil de fer)" on
// @toggle discoBall "Boule disco" on
// @toggle lasers "Lasers" on
// @slider camSway "Mouvement caméra" 0 100 40 1 %
// @slider neonHalo "Halo néon" 0 200 100 5 %
// @slider volume "Volume" 0 100 60 1 %
// @controls strokeWidth
// @start light 0 opacity 100 softness 0

var TAU = Math.PI * 2;
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function frac(v) { return v - Math.floor(v); }
function ease(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
// nombre entier de temps dans la boucle : la boucle se ferme toujours
function beatsIn(ctx) { return Math.max(2, Math.round(clamp(ctx.params.bpm, 40, 240) * ctx.duration / 60)); }

// ---------- matrices 3x4 : rotation + translation ----------
function I() { return [1,0,0,0, 0,1,0,0, 0,0,1,0]; }
function mul(a, b) {
  var r = [];
  for (var i = 0; i < 3; i++) for (var j = 0; j < 4; j++)
    r[i*4+j] = a[i*4]*b[j] + a[i*4+1]*b[4+j] + a[i*4+2]*b[8+j] + (j === 3 ? a[i*4+3] : 0);
  return r;
}
function T3(x, y, z) { return [1,0,0,x, 0,1,0,y, 0,0,1,z]; }
function RX(a) { var c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,-s,0, 0,s,c,0]; }
function RY(a) { var c = Math.cos(a), s = Math.sin(a); return [c,0,s,0, 0,1,0,0, -s,0,c,0]; }
function RZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c,-s,0,0, s,c,0,0, 0,0,1,0]; }
function chain() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }
function tf(m, p) { return [m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3], m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7], m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]]; }

// ---------- solides convexes ----------
function solidFrom(parts, m, verts, faces, tone, glow) {
  parts.push({ v: verts.map(function (p) { return tf(m, p); }), f: faces, tone: tone, glow: glow || 0 });
}
// boîte ; k = rétrécissement du haut (1 = droite)
function box(parts, m, w, h, d, tone, glow, k) {
  k = k === undefined ? 1 : k;
  var x = w/2, y = h/2, z = d/2;
  var v = [[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z], [-x*k,y,-z*k],[x*k,y,-z*k],[x*k,y,z*k],[-x*k,y,z*k]];
  solidFrom(parts, m, v, [[0,1,2,3],[4,7,6,5],[3,2,6,7],[1,0,4,5],[2,1,5,6],[0,3,7,4]], tone, glow);
}
function prism(parts, m, r0, r1, h, n, tone, glow) {
  var v = [], f = [], i, bottom = [], top = [];
  for (i = 0; i < n; i++) v.push([Math.cos(i/n*TAU)*r0, -h/2, Math.sin(i/n*TAU)*r0]);
  for (i = 0; i < n; i++) v.push([Math.cos(i/n*TAU)*r1, h/2, Math.sin(i/n*TAU)*r1]);
  for (i = 0; i < n; i++) { f.push([i, (i+1)%n, n+(i+1)%n, n+i]); bottom.push(i); top.push(n+i); }
  f.push(bottom, top);
  solidFrom(parts, m, v, f, tone, glow);
}
function gem(parts, m, r, h, tone, glow) {
  var v = [[r,0,0],[0,0,r],[-r,0,0],[0,0,-r],[0,h,0],[0,-h,0]], f = [];
  for (var i = 0; i < 4; i++) f.push([i,(i+1)%4,4], [(i+1)%4,i,5]);
  solidFrom(parts, m, v, f, tone, glow);
}

// ---------- chorégraphie : la danse du robot ----------
// [épaule G: avant, côté, coude, épaule D: avant, côté, coude, buste, tête, inclinaison, hanche]
var POSES = [
  [ 1.5, 0.1, 0.0,   0.0, 0.2, 1.5,   0.35, -0.5, 0.00,  0.15],
  [ 0.0, 0.2, 1.5,   1.5, 0.1, 0.0,  -0.35,  0.5, 0.00, -0.15],
  [ 0.0, 1.5, 1.6,   0.0, 1.5, -1.6,  0.00,  0.0, 0.18,  0.00],
  [ 0.0, 1.5, -1.6,  0.0, 1.5, 1.6,   0.00,  0.0,-0.18,  0.00],
  [ 0.3, 0.3, 0.3,   0.2, 2.55, 0.0, -0.30,  0.4, 0.10, -0.20],  // bras vers le ciel
  [ 0.6, 0.4, 0.9,  -0.5, 0.5, 0.2,   0.30, -0.3,-0.10,  0.20],  // bras vers le sol
  [ 1.5, 0.2, 1.5,   1.5, 0.2, 1.5,   0.00,  0.7, 0.00,  0.00],
  [ 0.2, 2.5, 0.4,   0.2, 0.4, 1.2,   0.40, -0.6,-0.12,  0.22]
];
function poseAt(T, beats) {
  var b = T * beats, i = Math.floor(b) % beats, k = b - Math.floor(b);
  var cur = POSES[i % 8], prev = POSES[((i - 1 + beats) % beats) % 8];
  var q = clamp(k / 0.32, 0, 1);                       // mouvement sec, puis arrêt net
  q = ease(q) + Math.sin(q * Math.PI) * 0.09;
  return cur.map(function (v, j) { return prev[j] + (v - prev[j]) * q; });
}

function hero(parts, T, beats) {
  var p = poseAt(T, beats), b = frac(T * beats);
  var dip = -0.12 * Math.exp(-b * 6) * (1 - Math.exp(-b * 40));
  var root = chain(T3(p[9], dip, 0), RY(p[6] * 0.4));
  [-1, 1].forEach(function (s) {                                    // jambes
    var leg = chain(root, T3(s * 0.34, 1.62, 0), RZ(s * 0.08 - p[9] * 0.35));
    box(parts, chain(leg, T3(0, -0.36, 0)), 0.34, 0.7, 0.36, 0.3);
    box(parts, chain(leg, T3(0, -0.77, 0)), 0.2, 0.16, 0.2, 0.9);
    box(parts, chain(leg, T3(0, -1.18, 0)), 0.38, 0.68, 0.4, 0.55, 0, 0.8);
    box(parts, chain(leg, T3(0, -1.55, 0.1)), 0.46, 0.2, 0.68, 0.3);
  });
  box(parts, chain(root, T3(0, 1.75, 0)), 0.92, 0.32, 0.5, 0.9);    // bassin
  var torso = chain(root, T3(0, 1.95, 0), RY(p[6]), RZ(p[8]));
  box(parts, chain(torso, T3(0, 0.14, 0)), 0.5, 0.26, 0.36, 0.3);
  box(parts, chain(torso, T3(0, 0.82, 0)), 1.0, 1.1, 0.62, 0.55, 0, 1.32);
  var lit = Math.floor(T * beats) % 2;
  for (var i = 0; i < 3; i++)                                       // voyants du torse
    box(parts, chain(torso, T3(-0.3 + i * 0.3, 0.85, 0.4)), 0.18, 0.18 + 0.14 * ((i + lit) % 2), 0.07, 1, 1);
  var head = chain(torso, T3(0, 1.66, 0), RY(p[7]));
  box(parts, chain(head, T3(0, -0.22, 0)), 0.22, 0.16, 0.22, 0.3);
  box(parts, chain(head, T3(0, 0.16, 0)), 0.72, 0.58, 0.58, 0.75, 0, 0.82);
  box(parts, chain(head, T3(0, 0.19, 0.31)), 0.54, 0.16, 0.06, 1, 1);
  box(parts, chain(head, T3(0, 0.62, 0)), 0.06, 0.32, 0.06, 0.3);
  gem(parts, chain(head, T3(0, 0.86, 0), RY(T * TAU * 4)), 0.11, 0.13, 1, 1);
  [-1, 1].forEach(function (s, n) {                                 // bras
    var o = n * 3;
    var sh = chain(torso, T3(s * 0.84, 1.24, 0), RZ(s * p[o+1]), RX(-p[o]));
    box(parts, sh, 0.34, 0.32, 0.36, 0.9);
    box(parts, chain(sh, T3(0, -0.45, 0)), 0.24, 0.6, 0.26, 0.3);
    var el = chain(sh, T3(0, -0.8, 0), p[o+2] < 0 ? RZ(s * -p[o+2]) : RX(-p[o+2]));
    box(parts, el, 0.22, 0.22, 0.22, 0.9);
    box(parts, chain(el, T3(0, -0.4, 0)), 0.34, 0.6, 0.34, 0.55, 0, 0.75);
    box(parts, chain(el, T3(-0.09, -0.86, 0)), 0.09, 0.3, 0.16, 0.8);
    box(parts, chain(el, T3(0.09, -0.86, 0)), 0.09, 0.3, 0.16, 0.8);
  });
}

// quatre compagnons originaux, qui avancent, reculent et tournent
function stepped(T, n, phase) {                        // progression par à-coups, boucle exacte
  var b = T * n + phase, i = Math.floor(b);
  return (i + ease((b - i) / 0.5) - phase) / n;
}
function buddies(parts, T, beats) {
  var move = function (n, ph) { return Math.sin(TAU * stepped(T, beats, ph) * n + ph * TAU); };
  var hop = Math.abs(Math.sin(Math.PI * frac(T * beats)));
  var half = Math.max(1, Math.round(beats / 16));       // allers-retours par boucle
  var spin = Math.max(1, Math.round(beats / 8));
  var m, i, s;
  // 1. robot-écran sur base roulante
  m = chain(T3(-2.9, 0, 0.3 + 1.1 * move(half, 0)), RY(stepped(T, beats, 0) * TAU * spin));
  box(parts, chain(m, T3(0, 0.3, 0)), 0.9, 0.22, 0.9, 0.55);
  for (i = 0; i < 4; i++) prism(parts, chain(m, T3(i < 2 ? -0.48 : 0.48, 0.17, i % 2 ? -0.32 : 0.32), RZ(Math.PI / 2)), 0.17, 0.17, 0.12, 8, 0.9);
  box(parts, chain(m, T3(0, 0.82, 0)), 0.14, 0.85, 0.14, 0.3);
  var screen = chain(m, T3(0, 1.55, 0), RZ(0.16 * move(spin * 2, 0.25)));
  box(parts, screen, 1.0, 0.72, 0.3, 0.75);
  for (i = 0; i < 5; i++) {
    var h = 0.12 + 0.32 * frac(Math.sin((i + 1) * 12.9 + Math.floor(T * beats) % beats * 78.2) * 437.5);
    box(parts, chain(screen, T3(-0.32 + i * 0.16, -0.24 + h / 2, 0.19)), 0.1, h, 0.04, 1, 1);
  }
  // 2. cube à quatre pattes
  m = chain(T3(2.8, 0.1 * hop, 0.5 - 1.1 * move(half, 0.1)), RY(-0.5 + 1.2 * move(spin, 0.5)));
  for (i = 0; i < 4; i++) {
    var sx = i < 2 ? -1 : 1, sz = i % 2 ? -1 : 1, lift = 0.22 * ((i === 0 || i === 3) === (Math.floor(T * beats) % 2 === 0) ? hop : 0);
    box(parts, chain(m, T3(sx * 0.52, 0.34 + lift, sz * 0.42), RZ(sx * 0.3)), 0.16, 0.68, 0.16, 0.3);
    box(parts, chain(m, T3(sx * 0.62, 0.06 + lift, sz * 0.42)), 0.3, 0.12, 0.34, 0.9);
  }
  box(parts, chain(m, T3(0, 0.98, 0)), 0.92, 0.72, 0.8, 0.15);
  prism(parts, chain(m, T3(0, 1.02, 0.45), RX(Math.PI / 2)), 0.25, 0.25, 0.14, 6, 0.9);
  prism(parts, chain(m, T3(0, 1.02, 0.55), RX(Math.PI / 2)), 0.13, 0.13, 0.08, 6, 1, 1);
  // 3. cristal volant dans son anneau
  m = chain(T3(-1.9 + 0.3 * move(half, 0.3), 2.5 + 0.2 * Math.sin(TAU * T * spin), -2.2 + 0.8 * move(half, 0.6)), RY(TAU * T * spin));
  gem(parts, m, 0.38, 0.62, 0.45);
  var ring = chain(m, RZ(0.45), RY(-TAU * T * spin * 3));
  for (i = 0; i < 10; i++) box(parts, chain(ring, RY(i / 10 * TAU), T3(0.74, 0, 0)), 0.1, 0.09, 0.3, i % 2 ? 1 : 0.7, i % 2);
  // 4. robot-ressort à disques
  m = chain(T3(2.1 - 0.4 * move(half, 0.4), 0, -2.0 + 0.9 * move(half, 0.75)), RY(stepped(T, beats, 0.5) * TAU * spin));
  var squash = 0.7 + 0.3 * hop;
  prism(parts, chain(m, T3(0, 0.14, 0)), 0.55, 0.45, 0.24, 6, 0.3);
  for (i = 0; i < 4; i++)
    prism(parts, chain(m, T3(0.12 * Math.sin(TAU * T * spin * 2 + i), 0.45 + i * 0.3 * squash, 0)), 0.34 - i * 0.03, 0.34 - i * 0.03, 0.14, 8, 0.35 + i * 0.18);
  var top = chain(m, T3(0, 0.5 + 4 * 0.3 * squash, 0));
  gem(parts, chain(top, T3(0, 0.12, 0)), 0.4, 0.26, 0.9);
  for (s = -1; s <= 1; s += 2) box(parts, chain(top, T3(s * 0.15, 0.16, 0.3)), 0.12, 0.12, 0.12, 1, 1);
}

// ---------- rendu ----------
function colorAt(ctx, t) {
  var p = ctx.palette, x = clamp(t, 0, 1) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x));
  return ctx.lerpRgb(p[i], p[i + 1], x - i);
}
function mixRgb(a, b, t) { return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]; }

function camera(ctx, T) {
  var sway = ctx.params.camSway / 100;
  var yaw = 0.45 * sway * Math.sin(TAU * T), pitch = 0.2 + 0.04 * sway * Math.sin(TAU * T * 2);
  var view = chain(T3(0, 0, -12), RX(pitch), RY(yaw), T3(0, -2.4, 0));
  var f = Math.min(ctx.w / 8.4, ctx.h / 7.2) * 12;
  return { view: view, pr: function (p) {
    var q = tf(view, p), z = Math.max(1.5, -q[2]);
    return [ctx.w / 2 + q[0] / z * f, ctx.h / 2 - q[1] / z * f, z];
  }, f: f };
}

// remplit un polygone convexe avec des bandes horizontales
function fill(ctx, pts, color, alpha) {
  var lo = Infinity, hi = -Infinity, i;
  for (i = 0; i < pts.length; i++) { lo = Math.min(lo, pts[i][1]); hi = Math.max(hi, pts[i][1]); }
  var step = 2.6 * ctx.unit;
  var n = Math.max(1, Math.ceil((hi - lo) / step)), dy = (hi - lo) / n;
  for (var r = 0; r < n; r++) {
    var y = lo + (r + 0.5) * dy, a = Infinity, b = -Infinity;
    if (y < -step || y > ctx.h + step) continue;
    for (i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length];
      if ((p[1] <= y && q[1] >= y) || (q[1] <= y && p[1] >= y)) {
        if (Math.abs(q[1] - p[1]) < 1e-6) continue;
        var x = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]);
        a = Math.min(a, x); b = Math.max(b, x);
      }
    }
    if (b > a) ctx.line(a, y, b, y, Math.max(dy, ctx.unit) * 1.35, color, alpha);
  }
}
function edge(ctx, a, b, color, width, alpha, halo) {
  if (halo > 0) ctx.line(a[0], a[1], b[0], b[1], width * 4.5, color, clamp(0.13 * halo * alpha, 0, 0.6));
  ctx.line(a[0], a[1], b[0], b[1], width, color, alpha);
}

function drawParts(ctx, cam, parts, T, beats) {
  var u = ctx.unit, wd = ctx.params.strokeWidth * u, halo = ctx.params.neonHalo / 100;
  var beat = Math.floor(T * beats) % beats, pulse = Math.exp(-frac(T * beats) * 4);
  var warm = colorAt(ctx, (beat % 4) / 4 + 0.25), cool = colorAt(ctx, 1);
  parts.forEach(function (part) {
    var c = [0,0,0];
    part.v.forEach(function (p) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; });
    c = c.map(function (v) { return v / part.v.length; });
    part.c = c; part.depth = cam.pr(c)[2];
  });
  parts.sort(function (a, b) { return b.depth - a.depth; });
  parts.forEach(function (part) {
    var pts = part.v.map(cam.pr);
    var base = colorAt(ctx, part.tone);
    part.f.forEach(function (face) {
      var a = part.v[face[0]], b = part.v[face[1]], d = part.v[face[2]];
      var ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2], vx = d[0]-a[0], vy = d[1]-a[1], vz = d[2]-a[2];
      var n = [uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx];
      var len = Math.hypot(n[0], n[1], n[2]) || 1;
      var mid = [0,0,0];
      face.forEach(function (i) { for (var k = 0; k < 3; k++) mid[k] += part.v[i][k] / face.length; });
      var out = (mid[0]-part.c[0])*n[0] + (mid[1]-part.c[1])*n[1] + (mid[2]-part.c[2])*n[2] < 0 ? -1 : 1;
      n = [n[0]/len*out, n[1]/len*out, n[2]/len*out];
      var vn = tf(cam.view, mid), nv = tf(cam.view, [mid[0]+n[0], mid[1]+n[1], mid[2]+n[2]]);
      if ((nv[0]-vn[0])*vn[0] + (nv[1]-vn[1])*vn[1] + (nv[2]-vn[2])*vn[2] >= 0) return;   // face cachée
      var poly = face.map(function (i) { return pts[i]; });
      var color;
      if (ctx.params.solid) {
        var key = Math.max(0, n[0]*0.3 + n[1]*0.75 + n[2]*0.55);
        color = ctx.shade(base, 0.22 + 0.78 * key);
        color = mixRgb(color, warm, clamp(-n[0], 0, 1) * (0.35 + 0.35 * pulse));   // projecteur gauche
        color = mixRgb(color, cool, clamp(n[0], 0, 1) * 0.45);                     // projecteur droit
        if (part.glow) color = mixRgb(base, [255,255,255], 0.35 + 0.3 * pulse);
        fill(ctx, poly, color, 1);
      }
      var line = part.glow ? mixRgb(base, [255,255,255], 0.5) : ctx.params.solid ? mixRgb(base, [255,255,255], 0.15)
        : mixRgb(base, [255,255,255], 0.12 + 0.2 * pulse);
      for (var i = 0; i < poly.length; i++)
        edge(ctx, poly[i], poly[(i+1) % poly.length], line, (ctx.params.solid ? 0.6 : 1.1) * wd, ctx.params.solid ? 0.85 : 1,
          ctx.params.solid ? halo * 0.35 : halo);
    });
  });
}

function floor(ctx, cam, T, beats) {
  var beat = Math.floor(T * beats) % beats, pulse = Math.exp(-frac(T * beats) * 3);
  var u = ctx.unit, N = 8, S = 1.1;
  for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {          // du fond vers l'avant
    var x = (i - N/2) * S, z = (j - N/2) * S - 0.3, g = 0.05;
    var q = [cam.pr([x+g,0,z+g]), cam.pr([x+S-g,0,z+g]), cam.pr([x+S-g,0,z+S-g]), cam.pr([x+g,0,z+S-g])];
    var h = frac(Math.sin(i * 12.9898 + j * 78.233 + (beat % 8) * 37.719) * 43758.5453);
    var on = h > 0.62 || ((i + j + beat) % 7 === 0);
    var col = colorAt(ctx, frac(h * 3.7));
    if (ctx.params.solid) fill(ctx, q, ctx.shade(col, on ? 0.35 + 0.55 * pulse : 0.12), 1);
    else if (on) fill(ctx, q, col, 0.1 + 0.2 * pulse);
    for (var k = 0; k < 4; k++) ctx.line(q[k][0], q[k][1], q[(k+1)%4][0], q[(k+1)%4][1], (on ? 2.4 : 1.2) * u, col, on ? 0.9 : 0.45);
  }
}

function backWall(ctx, cam, T, beats) {                              // arches néon
  var beat = Math.floor(T * beats) % beats, halo = ctx.params.neonHalo / 100;
  for (var a = 0; a < 4; a++) {
    var r = 2.2 + a * 0.75, prev = null, on = (a === beat % 4);
    for (var i = 0; i <= 28; i++) {
      var p = cam.pr([Math.cos(i / 28 * Math.PI) * r, 0.4 + Math.sin(i / 28 * Math.PI) * r, -4.8]);
      if (prev) edge(ctx, prev, p, colorAt(ctx, 0.25 + a * 0.22), (on ? 5 : 2.5) * ctx.unit, on ? 0.95 : 0.4, halo);
      prev = p;
    }
  }
}

function laserShow(ctx, T, beats) {
  var w = ctx.w, h = ctx.h, u = ctx.unit, spin = Math.max(1, Math.round(beats / 8));
  var corners = [[0,0],[w,0],[0,h],[w,h]], far = Math.hypot(w, h);
  corners.forEach(function (c, n) {
    var aim = Math.atan2(h / 2 - c[1], w / 2 - c[0]);
    for (var i = 0; i < 4; i++) {
      var a = aim + 0.55 * Math.sin(TAU * (T * spin + n * 0.27 + i * 0.13)) + (i - 1.5) * 0.11;
      var x = c[0] + Math.cos(a) * far * 0.8, y = c[1] + Math.sin(a) * far * 0.8;
      var col = colorAt(ctx, frac((n + i) * 0.23 + (Math.floor(T * beats) % beats % 4) * 0.25));
      ctx.line(c[0], c[1], x, y, 14 * u, col, 0.09);
      ctx.line(c[0], c[1], x, y, 2.2 * u, col, 0.8);
    }
    ctx.dot(c[0], c[1], 40 * u, 0.8, 0.7, 1);
  });
}

function mirrorBall(ctx, cam, T, beats) {
  var centre = [0, 5.3, -0.6], R = 0.55, turn = TAU * T, u = ctx.unit;
  var top = cam.pr([0, 9, -0.6]), c = cam.pr(centre);
  ctx.line(top[0], top[1], c[0], c[1], 2 * u, 0.9, 0.6);
  var parts = [], LAT = 7, LON = 14;
  var pt = function (i, j) {
    var th = i / LAT * Math.PI, ph = j / LON * TAU + turn;
    return [centre[0] + R * Math.sin(th) * Math.cos(ph), centre[1] + R * Math.cos(th), centre[2] + R * Math.sin(th) * Math.sin(ph)];
  };
  var tick = Math.floor(T * beats * 4) % (beats * 4);
  for (var i = 0; i < LAT; i++) for (var j = 0; j < LON; j++) {
    var v = [pt(i,j), pt(i,j+1), pt(i+1,j+1), pt(i+1,j)];
    var mid = tf(cam.view, [(v[0][0]+v[2][0])/2, (v[0][1]+v[2][1])/2, (v[0][2]+v[2][2])/2]), mc = tf(cam.view, centre);
    if ((mid[0]-mc[0])*mid[0] + (mid[1]-mc[1])*mid[1] + (mid[2]-mc[2])*mid[2] >= 0) continue;
    var q = v.map(cam.pr), h = frac(Math.sin(i * 17.1 + j * 41.7 + tick * 9.3) * 4375.5);
    var col = h > 0.9 ? [255,255,255] : ctx.shade(colorAt(ctx, 0.5 + 0.5 * h), 0.35 + 0.65 * h);
    if (ctx.params.solid) fill(ctx, q, col, 1);
    for (var k = 0; k < 4; k++) ctx.line(q[k][0], q[k][1], q[(k+1)%4][0], q[(k+1)%4][1], 1.2 * u, ctx.params.solid ? [255,255,255] : col, 0.75);
    if (h > 0.95) ctx.dot(q[0][0], q[0][1], 18 * u, [255,255,255], 0.8, 1);
  }
}

function lightSpots(ctx, cam, T) {                                   // reflets de la boule
  var centre = [0, 5.3, -0.6], u = ctx.unit;
  for (var i = 0; i < 130; i++) {
    var dy = -0.95 + 1.1 * frac(Math.sin(i * 91.17) * 43758.5), ph = TAU * (frac(Math.sin(i * 47.63) * 24634.6) + T);
    var rr = Math.sqrt(1 - dy * dy), d = [rr * Math.cos(ph), dy, rr * Math.sin(ph)];
    var t = d[1] < 0 ? -centre[1] / d[1] : Infinity;                 // sol
    if (d[2] < 0) t = Math.min(t, (-4.8 - centre[2]) / d[2]);        // mur du fond
    if (!isFinite(t)) continue;
    var p = [centre[0] + d[0] * t, centre[1] + d[1] * t, centre[2] + d[2] * t];
    if (Math.abs(p[0]) > 7 || p[2] > 4.5 || p[1] > 7) continue;
    var s = cam.pr(p), r = (7 + 9 * frac(i * 0.37)) * u * 12 / s[2];
    var col = colorAt(ctx, frac(i * 0.29));
    ctx.dot(s[0], s[1], r * 2.4, col, 0.2, 1);
    ctx.dot(s[0], s[1], r * 0.6, mixRgb(col, [255,255,255], 0.5), 0.6, 0.3);
  }
}

function draw(ctx) {
  var T = frac(ctx.time), beats = beatsIn(ctx), cam = camera(ctx, T);
  backWall(ctx, cam, T, beats);
  floor(ctx, cam, T, beats);
  if (ctx.params.lasers) laserShow(ctx, T, beats);
  if (ctx.params.discoBall) mirrorBall(ctx, cam, T, beats);
  var parts = [];
  hero(parts, T, beats);
  buddies(parts, T, beats);
  drawParts(ctx, cam, parts, T, beats);
  if (ctx.params.discoBall) lightSpots(ctx, cam, T);
}

// ---------- musique disco originale, calée sur la danse ----------
function sound(ctx) {
  var v = ctx.params.volume / 100, D = ctx.duration, beats = beatsIn(ctx), spb = D / beats;
  var roots = ['A1', 'D2', 'G1', 'E2'];
  var chords = [['A3','C4','E4','G4'], ['D4','F#4','A4','C5'], ['G3','B3','D4','F#4'], ['E4','G#4','B4','D5']];
  var hz = function (name) { return ctx.pitch(name); };
  var lead = [4, -1, 6, 7, -1, 6, 4, -1, 2, 4, -1, 6, -1, 4, 2, 0];
  for (var i = 0; i < beats; i++) {
    var bar = Math.floor(i / 4) % 4, t = i / beats, root = hz(roots[bar]);
    ctx.note(t, root, spb * 0.4, 0.45 * v, 'bass', 0);               // basse en octaves
    ctx.note(t + 0.5 / beats, root * 2, spb * 0.35, 0.35 * v, 'bass', 0);
    chords[bar].forEach(function (n, k) {                            // accords à contretemps
      ctx.note(t + 0.5 / beats, n, spb * 0.3, 0.09 * v, 'pluck', k % 2 ? 0.45 : -0.45);
      if (i % 4 === 0) ctx.note(t, n, spb * 3.6, 0.07 * v, 'pad', k % 2 ? -0.6 : 0.6);
    });
    for (var h = 0; h < 2; h++) {
      var step = lead[(i * 2 + h) % 16];
      if (step >= 0 && Math.floor(i / 8) % 2 === 1 || (step >= 0 && beats < 12))
        ctx.note((i + h / 2) / beats, ctx.scale(step, 'A4', 'minor'), spb * 0.45, 0.14 * v, 'bell', h ? 0.3 : -0.3);
    }
  }
  var noise = [];
  for (var n = 0; n < 4096; n++) noise.push(ctx.rng() * 2 - 1);
  ctx.wave(function (seconds, time) {                                // batterie
    var b = frac(time) * beats, i = Math.floor(b), x = (b - i) * spb;
    var kick = Math.sin(TAU * (48 * x + 5.5 * (1 - Math.exp(-x * 28)))) * Math.exp(-x * 14) * Math.min(1, x * 600);
    var nz = noise[Math.floor(seconds * 48000) % 4096];
    var nz2 = noise[(Math.floor(seconds * 48000) + 1) % 4096];
    var off = x - spb / 2;
    var hat = off > 0 ? (nz - nz2) * 0.5 * Math.exp(-off * 22) * Math.min(1, off * 900) : 0;
    var sixteenth = frac(b * 4) * spb / 4;
    var shaker = (nz - nz2) * 0.5 * Math.exp(-sixteenth * 70) * Math.min(1, sixteenth * 900);
    var clap = i % 2 === 1 ? nz * Math.exp(-x * 24) * (x < 0.03 ? 0.6 + 0.4 * Math.cos(TAU * 100 * x) : 1) * Math.min(1, x * 900) : 0;
    var fade = Math.min(1, (spb - x) * 200);
    var mix = (0.55 * kick + 0.17 * hat + 0.05 * shaker + 0.16 * clap) * fade * v;
    return clamp(mix, -1, 1);
  });
  ctx.space(0.18);
}