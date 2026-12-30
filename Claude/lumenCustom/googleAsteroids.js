// @slider rockCount "Asteroids" 4 40 18 1
// @slider speedTurns "Drive Speed" 1 8 3 1
// @slider gridDensity "Grid Lines" 4 24 12 1
// @slider musicVol "Synth Volume" 0 100 75 1 %
// @controls strokeWidth spread evolve
// @start strokeWidth 2 spread 100
function getRocks(ctx) {
var list = [];
var maxRocks = 40;
var raw = [
[0, 1, 0],
[0.894, 0.447, 0], [0.276, 0.447, 0.851], [-0.724, 0.447, 0.526], [-0.724, 0.447, -0.526], [0.276, 0.447, -0.851],
[0.724, -0.447, 0.526], [-0.276, -0.447, 0.851], [-0.894, -0.447, 0], [-0.276, -0.447, -0.851], [0.724, -0.447, -0.526],
[0, -1, 0]
];
var edges = [[0, 2], [0, 3], [0, 4], [0, 5],
[1, 2], [2, 3], [3, 4], [4, 5], [5, 1],
[1, 6], [6, 2], [2, 7], [7, 3], [3, 8], [8, 4], [4, 9], [9, 5], [5, 10], [10, 1],
[6, 7], [7, 8], [8, 9], [9, 10], [10, 6],
[11, 6], [11, 7], [11, 8], [11, 9], [11, 10]
];
for (var i = 0; i < maxRocks; i++) {
var angle = ctx.rng() * Math.PI * 2;
var dist = 0.25 + ctx.rng() * 0.85;
var phase = ctx.rng();
var size = 0.4 + ctx.rng() * 0.9;
var rotSpeedX = (Math.floor(ctx.rng() * 5) - 2) || 1;
var rotSpeedY = (Math.floor(ctx.rng() * 5) - 2) || -1;
var rotPhase = ctx.rng() * Math.PI * 2;
var tone = ctx.rng();
var verts = [];
for (var v = 0; v < raw.length; v++) {
var jitter = 0.65 + 0.6 * ctx.rng();
verts.push([raw[v][0] * jitter, raw[v][1] * jitter, raw[v][2] * jitter]);
}
list.push({
angle: angle,
dist: dist,
phase: phase,
size: size,
rotX: rotSpeedX,
rotY: rotSpeedY,
rotPhase: rotPhase,
tone: tone,
verts: verts,
edges: edges
});
}
return list;
}
function draw(ctx) {
var TAU = Math.PI * 2;
var u = ctx.unit;
var cx = ctx.w * 0.5;
var cy = ctx.h * 0.46;
var fov = Math.min(ctx.w, ctx.h) * 0.85;
var sw = Math.max(0.5, ctx.params.strokeWidth) * u;
var speed = Math.max(1, Math.round(ctx.params.speedTurns));
var t = ctx.time;
var evo = ctx.params.evolve;
var horizonY = cy;
var floorY = ctx.h * 1.15;
var gridCols = Math.max(4, Math.round(ctx.params.gridDensity));
var gridSpan = ctx.w * 2.2;
ctx.line(0, horizonY, ctx.w, horizonY, sw * 1.2, 0.85, 0.7);
for (var gx = -gridCols; gx <= gridCols; gx++) {
var ratio = gx / gridCols;
var bx = cx + ratio * gridSpan;
var tx = cx + ratio * (gridSpan * 0.04);
var col = 0.2 + 0.6 * (1 - Math.abs(ratio));
ctx.line(tx, horizonY, bx, floorY, sw * 0.85, col, 0.45);
}
var zLines = 14;
for (var gz = 0; gz < zLines; gz++) {
var zProg = (gz / zLines + t * speed) % 1;
var perspective = Math.pow(zProg, 2.4);
var ly = horizonY + (floorY - horizonY) * perspective;
var alpha = Math.sin(zProg * Math.PI) * 0.65;
if (alpha > 0.01) {
ctx.line(0, ly, ctx.w, ly, sw * (0.5 + perspective * 1.2), 0.35 + 0.5 * perspective, alpha);
}
}
var stars = 55;
for (var s = 0; s < stars; s++) {
var sa = ctx.rng() * TAU;
var sp = ctx.rng();
var st = ctx.rng();
var sz = (sp + t * speed) % 1;
var sr = Math.pow(sz, 1.8) * Math.hypot(ctx.w, ctx.h) * 0.65;
var sx = cx + Math.cos(sa) * sr;
var sy = cy + Math.sin(sa) * sr * 0.65;
var sAlpha = Math.sin(sz * Math.PI) * 0.85;
if (sy < horizonY + 20 * u && sAlpha > 0.02) {
ctx.dot(sx, sy, (0.8 + sz * 2.2) * u, st, sAlpha, 0.3);
}
}
var allRocks = getRocks(ctx);
var count = Math.min(allRocks.length, Math.max(1, Math.round(ctx.params.rockCount)));
var spreadFactor = 0.4 + 0.8 * ctx.params.spread;
for (var i = 0; i < count; i++) {
var r = allRocks[i];
var prog = (r.phase + t * speed) % 1;
var z = 22 * (1 - prog) + 0.8;
var fadeIn = Math.min(1, prog * 5);
var fadeOut = Math.min(1, (1 - prog) * 8);
var alpha = fadeIn * fadeOut * 0.9;
if (alpha <= 0.01) continue;
var driftAngle = r.angle + Math.sin(TAU * evo + r.rotPhase) * 0.12;
var radial = r.dist * spreadFactor * 6.5;
var wx = Math.cos(driftAngle) * radial;
var wy = Math.sin(driftAngle) * radial * 0.65 - 0.6;
var ax = r.rotPhase + TAU * r.rotX * t;
var ay = r.rotPhase * 1.3 + TAU * r.rotY * t;
var cxA = Math.cos(ax), sxA = Math.sin(ax);
var cyA = Math.cos(ay), syA = Math.sin(ay);
var proj = [];
var radius = r.size * 1.45;
for (var v = 0; v < r.verts.length; v++) {
var vx = r.verts[v][0] * radius;
var vy = r.verts[v][1] * radius;
var vz = r.verts[v][2] * radius;
var y1 = vy * cxA - vz * sxA;
var z1 = vy * sxA + vz * cxA;
var x2 = vx * cyA + z1 * syA;
var z2 = -vx * syA + z1 * cyA;
var pz = z + z2;
if (pz < 0.2) pz = 0.2;
var scale = fov / pz;
proj.push([cx + (wx + x2) * scale, cy + (wy + y1) * scale]);
}
var lineW = sw * Math.min(2.6, Math.max(0.45, 7 / z));
var colorVal = 0.5 + 0.5 * Math.sin(TAU * (r.tone + t));
for (var e = 0; e < r.edges.length; e++) {
var p1 = proj[r.edges[e][0]];
var p2 = proj[r.edges[e][1]];
ctx.line(p1[0], p1[1], p2[0], p2[1], lineW, colorVal, alpha);
}
}
}
function sound(ctx) {
getRocks(ctx);
var vol = ctx.params.musicVol / 100;
if (vol <= 0.001) return;
var bpm = 123;
var beatSec = 60 / bpm;
var totalBeats = Math.max(4, Math.round(ctx.duration / beatSec));
var actualBeat = ctx.duration / totalBeats;
var sixteenth = actualBeat / 4;
ctx.space(0.42);
var chordRoots = ['A2', 'F2', 'C3', 'G2'];
var chordIntervals = [
[0, 3, 7, 10],
[0, 4, 7, 11],
[0, 4, 7, 11],
[0, 4, 7, 10]
];
var bars = Math.max(1, Math.round(totalBeats / 4));
var beatsPerBar = totalBeats / bars;
for (var b = 0; b < bars; b++) {
var barStart = b / bars;
var barDur = ctx.duration / bars;
var cIdx = b % chordRoots.length;
var rootHz = ctx.pitch(chordRoots[cIdx]);
var ints = chordIntervals[cIdx];
for (var n = 0; n < ints.length; n++) {
var padHz = rootHz * Math.pow(2, ints[n] / 12) * 2;
var pan = (n / (ints.length - 1)) * 1.4 - 0.7;
ctx.note(barStart, padHz, barDur * 0.98, 0.14 * vol, 'pad', pan);
}
}
for (var beat = 0; beat < totalBeats; beat++) {
var tBeat = beat / totalBeats;
ctx.note(tBeat, 'A1', actualBeat * 0.35, 0.45 * vol, 'bass', 0);
ctx.noise(tBeat, 0.055, 0.32 * vol, 0.15, 0);
if (beat % 2 === 1) {
ctx.noise(tBeat, 0.14, 0.28 * vol, 0.65, 0.05);
}
var offBeat = (beat + 0.5) / totalBeats;
var barIdx = Math.floor(beat / beatsPerBar) % chordRoots.length;
var bassRoot = ctx.pitch(chordRoots[barIdx]) * 0.5;
ctx.note(offBeat, bassRoot, actualBeat * 0.42, 0.36 * vol, 'bass', 0);
ctx.note(offBeat, bassRoot * 2, actualBeat * 0.25, 0.18 * vol, 'pluck', -0.15);
ctx.noise(offBeat, 0.04, 0.11 * vol, 0.92, 0.35);
}
var leadPattern = [
0, -1, 2, 4,  7, 4, 2, 0,
4, -1, 7, 9,  7, 5, 4, 2,
0, 2, 4, 7,   9, 7, 4, 2,
5, -1, 4, 2,  0, -1, -2, 0
];
var totalSixteenths = totalBeats * 4;
for (var s = 0; s < totalSixteenths; s++) {
var step = leadPattern[s % leadPattern.length];
if (step === -1) continue;
var tStep = s / totalSixteenths;
var freq = ctx.scale(step, 'A4', 'minor');
var isAccent = (s % 4 === 0 || s % 4 === 2);
var noteLen = isAccent ? sixteenth * 1.4 : sixteenth * 0.85;
var noteVol = (isAccent ? 0.28 : 0.2) * vol;
var leadPan = Math.sin((s / totalSixteenths) * Math.PI * 4) * 0.45;
ctx.note(tStep, freq, noteLen, noteVol, 'pluck', leadPan);
if (isAccent) {
ctx.note(tStep, freq * 0.5, noteLen * 1.1, 0.14 * vol, 'soft', -leadPan);
}
}
}
