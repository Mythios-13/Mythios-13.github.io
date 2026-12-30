// @slider sunSize "Sun Size" 0.1 0.5 0.26 0.01
// @slider sunStripes "Sun Stripes" 0 12 7 1
// @slider gridSpeed "Grid Speed" 1 8 4 1
// @slider tronObjects "Tron Structures" 0 12 6 1
// @slider duneRoughness "Dune Roughness" 0 1 0.45 0.05
// @slider audioVolume "Audio Volume" 0 100 65 1 %
// @color sunTop "Sun Top" #ffdd00
// @color sunBottom "Sun Bottom" #ff0066
// @color gridColor "Wireframe Color" #00f0ff
// @color skyColor "Sky Zenith" #080218
// @controls strokeWidth
function getSceneData(ctx) {
var structures = [];
for (var i = 0; i < 12; i++) {
var side = i % 2 === 0 ? -1 : 1;
var dist = 0.22 + ctx.rng() * 0.65;
var zPhase = ctx.rng();
var kind = Math.floor(ctx.rng() * 3);
var scale = 0.7 + ctx.rng() * 0.9;
if (i < Math.round(ctx.params.tronObjects)) {
structures.push({ side: side, dist: dist, zPhase: zPhase, kind: kind, scale: scale });
}
}
return structures;
}
function draw(ctx) {
var w = ctx.w;
var h = ctx.h;
var u = ctx.unit;
var t = ctx.time;
var horizon = h * 0.54;
var cx = w * 0.5;
var sw = ctx.params.strokeWidth;
var structures = getSceneData(ctx);
var skyTop = ctx.params.skyColor;
var skyBot = ctx.lerpRgb(ctx.params.sunBottom, [25, 8, 45], 0.45);
var sunTop = ctx.params.sunTop;
var sunBot = ctx.params.sunBottom;
var wireCol = ctx.params.gridColor;
var duneCol = ctx.lerpRgb(skyTop, sunBot, 0.25);
if (!ctx.alpha) {
var skySteps = 28;
for (var i = 0; i < skySteps; i++) {
var f0 = i / skySteps;
var f1 = (i + 1) / skySteps;
var y0 = f0 * horizon;
var y1 = f1 * horizon;
var col = ctx.lerpRgb(skyTop, skyBot, Math.pow(f0, 1.4));
ctx.line(0, (y0 + y1) * 0.5, w, (y0 + y1) * 0.5, (y1 - y0) + 1.5, col, 1);
}
for (var s = 0; s < 55; s++) {
var sx = ctx.rng() * w;
var sy = ctx.rng() * horizon * 0.72;
var twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(Math.PI * 2 * (t * (1 + (s % 3)) + ctx.rng())));
ctx.dot(sx, sy, (0.8 + ctx.rng() * 1.4) * u, [220, 235, 255], twinkle * 0.75, 0.4);
}
}
var sunR = Math.min(w, h) * ctx.params.sunSize;
var sunY = horizon - sunR * 0.18;
var stripes = Math.round(ctx.params.sunStripes);
var sunSteps = 44;
for (var i = 0; i < sunSteps; i++) {
var f = i / sunSteps;
var y = sunY - sunR + f * sunR * 2;
if (y > horizon) continue;
var dy = (y - sunY) / sunR;
if (Math.abs(dy) >= 1) continue;
var halfW = Math.sqrt(1 - dy * dy) * sunR;
var cut = false;
if (stripes > 0 && f > 0.48) {
var stripePhase = ((f - 0.48) / 0.52) * stripes - t * 2;
var fract = stripePhase - Math.floor(stripePhase);
var gapSize = 0.12 + 0.48 * ((f - 0.48) / 0.52);
if (fract < gapSize) cut = true;
}
if (!cut) {
var sCol = ctx.lerpRgb(sunTop, sunBot, Math.pow(f, 0.85));
var lineH = (sunR * 2 / sunSteps) + 1.2;
ctx.line(cx - halfW, y, cx + halfW, y, lineH, sCol, 0.96);
}
}
ctx.dot(cx, sunY, sunR * 1.35, sunBot, 0.18, 1);
var ridgePts = [];
var ridgeCount = 90;
var rough = ctx.params.duneRoughness;
for (var i = 0; i <= ridgeCount; i++) {
var rx = (i / ridgeCount) * w;
var distCenter = Math.abs(i / ridgeCount - 0.5) * 2;
var n1 = ctx.fbm(i * 0.08, 1.5, 3, 42);
var n2 = ctx.fbm(i * 0.22, 8.2, 2, 99);
var mountain = Math.pow(distCenter, 1.6) * (n1 * 0.8 + n2 * 0.4) * h * 0.11 * (0.2 + rough * 1.5);
var ry = horizon - mountain;
ridgePts.push([rx, ry, 2.2 * u * sw, 0.9, wireCol]);
}
if (!ctx.alpha) {
var groundSteps = 32;
for (var i = 0; i < groundSteps; i++) {
var f0 = i / groundSteps;
var f1 = (i + 1) / groundSteps;
var y0 = horizon + f0 * (h - horizon);
var y1 = horizon + f1 * (h - horizon);
var gCol = ctx.lerpRgb(duneCol, [4, 2, 10], Math.pow(f0, 0.6));
ctx.line(0, (y0 + y1) * 0.5, w, (y0 + y1) * 0.5, (y1 - y0) + 1.5, gCol, 1);
}
}
ctx.path(ridgePts);
var speed = Math.round(ctx.params.gridSpeed);
var hLines = 18;
var groundH = h - horizon;
var scroll = (t * speed) % 1;
for (var i = 0; i < hLines; i++) {
var zNorm = (i + scroll) / hLines;
var persp = Math.pow(zNorm, 2.35);
var gy = horizon + persp * groundH;
var alpha = Math.min(1, zNorm * 1.4) * 0.78;
ctx.line(0, gy, w, gy, (0.7 + persp * 2.2) * u * sw, wireCol, alpha);
}
var vLines = 22;
for (var i = -vLines; i <= vLines; i++) {
var spreadTop = i * w * 0.022;
var spreadBot = i * w * 0.145;
var distFade = Math.max(0, 1 - Math.abs(i) / (vLines + 1));
ctx.line(cx + spreadTop, horizon, cx + spreadBot, h, 1.25 * u * sw, wireCol, 0.18 + distFade * 0.55);
}
function project3D(wx, wy, wz) {
var z = Math.max(0.05, wz);
var scale = 1 / z;
var sx = cx + wx * w * 0.28 * scale;
var sy = horizon + (0.14 - wy) * h * 0.42 * scale;
return [sx, sy, scale];
}
function drawWireEdge(p1, p2, col, alpha) {
if (p1[2] > 18 || p2[2] > 18) return;
var lw = Math.min(4.5, Math.max(0.8, (p1[2] + p2[2]) * 0.45)) * u * sw;
ctx.line(p1[0], p1[1], p2[0], p2[1], lw, col, alpha);
}
for (var i = 0; i < structures.length; i++) {
var st = structures[i];
var zCycle = (st.zPhase + t * speed * 0.25) % 1;
var wz = 0.22 + (1 - zCycle) * 5.2;
var fade = Math.sin(zCycle * Math.PI);
var wx = st.side * (0.42 + st.dist * 1.15);
var s = st.scale * 0.22;
if (st.kind === 0) {
var b0 = project3D(wx - s * 0.5, 0, wz - s * 0.5);
var b1 = project3D(wx + s * 0.5, 0, wz - s * 0.5);
var b2 = project3D(wx + s * 0.5, 0, wz + s * 0.5);
var b3 = project3D(wx - s * 0.5, 0, wz + s * 0.5);
var top = project3D(wx, s * 2.4, wz);
drawWireEdge(b0, b1, wireCol, fade * 0.9);
drawWireEdge(b1, b2, wireCol, fade * 0.9);
drawWireEdge(b2, b3, wireCol, fade * 0.9);
drawWireEdge(b3, b0, wireCol, fade * 0.9);
drawWireEdge(b0, top, sunBot, fade * 0.95);
drawWireEdge(b1, top, sunBot, fade * 0.95);
drawWireEdge(b2, top, sunBot, fade * 0.95);
drawWireEdge(b3, top, sunBot, fade * 0.95);
} else if (st.kind === 1) {
var pBase = project3D(wx, 0, wz);
var pMid1 = project3D(wx - s * 0.4, s * 1.5, wz);
var pMid2 = project3D(wx + s * 0.4, s * 1.5, wz);
var pTop = project3D(wx, s * 3.0, wz);
drawWireEdge(pBase, pMid1, wireCol, fade * 0.9);
drawWireEdge(pBase, pMid2, wireCol, fade * 0.9);
drawWireEdge(pMid1, pTop, sunTop, fade * 0.95);
drawWireEdge(pMid2, pTop, sunTop, fade * 0.95);
drawWireEdge(pMid1, pMid2, wireCol, fade * 0.85);
} else {
var segs = 8;
var prev = null;
for (var k = 0; k <= segs; k++) {
var ang = (k / segs) * Math.PI;
var ax = wx + Math.cos(ang) * s * 0.85;
var ay = Math.sin(ang) * s * 1.6;
var pt = project3D(ax, ay, wz);
if (prev) drawWireEdge(prev, pt, wireCol, fade * 0.9);
prev = pt;
}
}
}
}
function sound(ctx) {
var vol = ctx.params.audioVolume / 100;
if (vol <= 0.001) return;
getSceneData(ctx);
var bpm = 88;
var beatSec = 60 / bpm;
var totalBeats = Math.max(4, Math.round(ctx.duration / beatSec));
var stepTime = 1 / totalBeats;
ctx.space(0.55);
ctx.drone('F1', 0.16 * vol, 'pad', -0.2);
ctx.drone('C2', 0.12 * vol, 'pad', 0.2);
var chordProg = [
['F2', 'Ab2', 'C3', 'Eb3'],
['Db2', 'F2', 'Ab2', 'C3'],
['Ab2', 'C3', 'Eb3', 'G3'],
['Eb2', 'G2', 'Bb2', 'D3']
];
var bars = Math.max(1, Math.floor(totalBeats / 4));
for (var b = 0; b < bars; b++) {
var chord = chordProg[b % chordProg.length];
var barStart = (b * 4) * stepTime;
var barDur = Math.min(ctx.duration, 4 * beatSec * 1.05);
for (var n = 0; n < chord.length; n++) {
var pan = -0.5 + (n / (chord.length - 1));
ctx.note(barStart, chord[n], barDur, 0.11 * vol, 'pad', pan);
}
}
var bassNotes = ['F1', 'Db1', 'Ab1', 'Eb1'];
for (var beat = 0; beat < totalBeats; beat++) {
var bt = beat * stepTime;
var barIdx = Math.floor(beat / 4) % bassNotes.length;
ctx.note(bt, 'C1', 0.16, 0.42 * vol, 'bass', 0);
ctx.noise(bt, 0.04, 0.18 * vol, 0.15, 0);
if (beat % 2 === 1) {
ctx.noise(bt, 0.18, 0.22 * vol, 0.65, 0.05);
}
ctx.noise(bt + stepTime * 0.5, 0.06, 0.08 * vol, 0.92, -0.25);
ctx.note(bt + stepTime * 0.5, bassNotes[barIdx], beatSec * 0.42, 0.24 * vol, 'bass', 0);
}
var leadMelody = [
{ step: 0, note: 'C5', dur: 1.5 },
{ step: 2, note: 'Eb5', dur: 1.0 },
{ step: 3, note: 'F5', dur: 1.0 },
{ step: 4, note: 'Ab5', dur: 2.0 },
{ step: 6, note: 'G5', dur: 1.5 },
{ step: 8, note: 'Eb5', dur: 2.0 },
{ step: 10, note: 'C5', dur: 1.0 },
{ step: 11, note: 'Bb4', dur: 1.0 },
{ step: 12, note: 'G4', dur: 2.5 },
{ step: 15, note: 'Bb4', dur: 1.0 }
];
var melodySpanBeats = 16;
var repeats = Math.max(1, Math.floor(totalBeats / melodySpanBeats));
for (var r = 0; r < repeats; r++) {
for (var m = 0; m < leadMelody.length; m++) {
var item = leadMelody[m];
var beatPos = r * melodySpanBeats + item.step;
if (beatPos >= totalBeats) break;
var noteTime = beatPos * stepTime;
var noteDur = item.dur * beatSec;
var driftPan = Math.sin(noteTime * Math.PI * 2) * 0.35;
ctx.note(noteTime, item.note, noteDur, 0.19 * vol, 'soft', driftPan);
ctx.note(noteTime + 0.008, item.note, noteDur * 0.9, 0.09 * vol, 'bell', -driftPan);
}
}
}
