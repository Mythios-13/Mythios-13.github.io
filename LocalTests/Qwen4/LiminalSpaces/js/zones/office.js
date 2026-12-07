import * as THREE from 'three';
import { box, plane, M } from '../util.js';
import { makeZone, solid, portal, hooks, getScene, getHemi } from '../world.js';
import { speckleTex, rep } from '../tex.js';
import { rnd } from '../prng.js';
import { openTerminal } from '../terminal.js';
import { unlock } from '../achievements.js';

/* Open-plan office, seeded cubicle farm, flickering light, windows that show
   daylight at an unknown hour. East door -> mall. */
export function build() {
  const z = makeZone('office', { label: 'OFFICE — SECTOR 7', fog: [3, 40], bg: 0x0d1015,
    hemi: [0x9fb4cc, 0x20242c, .55], bounds: [379.5, 420.5, 387.5, 412.5] });
  const g = z.group;
  /* shared animated matrix-rain texture (one canvas drives every surface in matrix mode) */
  const rainCv = document.createElement('canvas'); rainCv.width = 256; rainCv.height = 256;
  const rg = rainCv.getContext('2d');
  rg.fillStyle = '#000'; rg.fillRect(0, 0, 256, 256);
  const rainTex = new THREE.CanvasTexture(rainCv);
  rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping;
  const RCH = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF$#+';
  const rDrops = Array.from({ length: 16 }, () => Math.random() * -16);
  let rainAcc = 0, matrixMode = false;
  /* IMPORTANT: rep() clones share the canvas but each clone has its own version
     counter — every clone in use must get needsUpdate or surfaces stay static. */
  const rainClones = [];
  const getRain = (rx, ry) => {
    for (const t of rainClones) if (t.__k === rx + 'x' + ry) return t;
    const t = rep(rainTex, rx, ry); t.__k = rx + 'x' + ry; rainClones.push(t); return t; };
  const drawRain = dt => {                       // fade + advance columns
    rainAcc += dt;
    if (rainAcc < .09) return; rainAcc = 0;
    rg.fillStyle = 'rgba(0,0,0,.25)'; rg.fillRect(0, 0, 256, 256);
    rg.font = '14px monospace'; rg.fillStyle = '#0f0';
    for (let i = 0; i < 16; i++) {
      rg.fillText(RCH[Math.random() * RCH.length | 0], i * 16, rDrops[i] * 16);
      if (rDrops[i] * 16 > 256 && Math.random() > .96) rDrops[i] = 0;
      rDrops[i]++; }
    for (const t of rainClones) t.needsUpdate = true;   // refresh every surface's copy
  };
  /* self-healing: re-assert the swap every frame in case anything reset a material */
  const ensureSwapped = () => {
    for (const [mesh, , mtx] of pair) if (mtx && mesh.material !== mtx) mesh.material = mtx; };
  /* every office surface material gets a matrix-mode twin sharing rainTex */
  const mxOf = (baseMat, rx, ry) => {
    const m = baseMat.clone();
    m.map = getRain(rx, ry); m.emissiveMap = m.map;
    m.color.setHex(0x0a0a0a); m.emissive.setHex(0x00ff44); m.emissiveIntensity = 2.0;
    m.roughness = 1; m.metalness = 0; return m; };
  const carpetM = M(0xffffff, { r: 1, map: rep(speckleTex('#565b63'), 20, 12) });
  const wallM   = M(0x8d939c);
  const partM   = M(0xffffff, { r: 1, map: rep(speckleTex('#7c828c'), 2, 1) });
  const deskM   = M(0x4a4038, { r: .7 });
  const ceilM   = M(0xb9bec6);
  const winM    = M(0xbfd4e6, { e: 0x9fc0dd, ei: .9 });
  const pair = [];                                // [mesh, normalMat, matrixMat] triples
  const reg = (mesh, normal, matrix) => pair.push([mesh, normal, matrix]);
  reg(box(carpetM, 41, .2, 25, 0, -.1, 0, g), carpetM, mxOf(carpetM, 5, 3));
  reg(box(ceilM, 41, .2, 25, 0, 3.1, 0, g), ceilM, mxOf(ceilM, 5, 3));
  reg(box(wallM, 41, 3, .2, 0, 1.5, -12.1, g), wallM, mxOf(wallM, 5, 1)); solid(z, -20.5, -12.2, 20.5, -12);
  reg(box(wallM, 41, 3, .2, 0, 1.5,  12.1, g), wallM, mxOf(wallM, 5, 1)); solid(z, -20.5,  12, 20.5, 12.2);
  reg(box(wallM, .2, 3, 25, -20.1, 1.5, 0, g), wallM, mxOf(wallM, 3, 1)); solid(z, -20.2, -12.5, -20, 12.5);
  /* east wall with door gap -> mall */
  reg(box(wallM, .2, 3, 11.6, 20.1, 1.5,  6.4, g), wallM, mxOf(wallM, 2, 1)); solid(z, 20,   .6, 20.2, 12.5);
  reg(box(wallM, .2, 3, 11.6, 20.1, 1.5, -6.4, g), wallM, mxOf(wallM, 2, 1)); solid(z, 20, -12.5, 20.2,  -.6);
  reg(box(wallM, .2, .8, 1.2, 20.1, 2.6, 0, g), wallM, mxOf(wallM, 1, 1));
  /* cubicle farm (seeded) */
  const panel = M(0xeef4ff);                                       // unlit ceiling panels
  /* colliders hug the partitions and desk surface only — you can stand at the table */
  const cellCollide = (cx, cz) => {
    solid(z, cx - 1.6, cz - 1.66, cx + 1.6, cz - 1.54);   // north partition
    solid(z, cx - 1.66, cz - 1.6, cx - 1.54, cz + 1.6);   // west partition
    solid(z, cx - 1.0, cz - 1.15, cx + 1.4, cz - .05); }; // desk surface
  for (let cx = -15; cx <= 15; cx += 5) for (let cz = -7.5; cz <= 7.5; cz += 5) {
    if (rnd() < .2) continue;
    if (cx === -15 && cz === 7.5) continue;               // reserved: CRT terminal desk
    reg(box(partM, 3.2, 1.6, .12, cx, .8, cz - 1.6, g), partM, mxOf(partM, 2, 1));
    reg(box(partM, .12, 1.6, 3.2, cx - 1.6, .8, cz, g), partM, mxOf(partM, 2, 1));
    reg(box(deskM, 2.4, .08, 1.1, cx + .2, .72, cz - .6, g), deskM, mxOf(deskM, 1, 1));
    reg(box(M(0x14161a, { e: rnd() < .3 ? 0x2a4a66 : 0x000000, ei: .7 }), .55, .36, .05, cx + .2, 1.05, cz - .9, g),
        null, mxOf(M(0x14161a), 1, 1));
    cellCollide(cx, cz); }
  for (let px = -18; px <= 18; px += 4.5) for (let pz = -10; pz <= 10; pz += 5) {
    const p = plane(panel, 1.4, 1.4, px, 2.99, pz, 0, g); p.rotation.x = Math.PI / 2;
    reg(p, panel, mxOf(panel, 1, 1)); }
  /* "daylight" windows that shouldn't exist at this hour */
  for (let wx = -17; wx <= 17; wx += 5) {
    const w = plane(winM, 2.4, 1.5, wx, 1.8, 11.99, Math.PI, g);
    reg(w, winM, mxOf(winM, 1, 1)); }

  /* ---- reserved workstation: CRT terminal (clickable) ---- */
  const SX = -15, SZ = 7.5;
  reg(box(partM, 3.2, 1.6, .12, SX, .8, SZ - 1.6, g), partM, mxOf(partM, 2, 1));
  reg(box(partM, .12, 1.6, 3.2, SX - 1.6, .8, SZ, g), partM, mxOf(partM, 2, 1));
  reg(box(deskM, 2.4, .08, 1.1, SX + .2, .72, SZ - .6, g), deskM, mxOf(deskM, 1, 1));
  cellCollide(SX, SZ);
  reg(box(M(0x14161a), .62, .42, .08, SX + .2, 1.05, SZ - .9, g), null, mxOf(M(0x14161a), 1, 1));
  const crtCv = document.createElement('canvas'); crtCv.width = 128; crtCv.height = 96;
  const cg = crtCv.getContext('2d');
  const crtTex = new THREE.CanvasTexture(crtCv);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.54, .36),
    new THREE.MeshBasicMaterial({ map: crtTex }));
  screen.position.set(SX + .2, 1.05, SZ - .85); g.add(screen);         // faces the user (+z)
  /* terminal owns ui.open + pointer lock itself; closing drops straight back into the game */
  screen.userData = { label: 'TERMINAL', fn: () => {
    unlock('bash');
    openTerminal({
      onMatrix: () => setMatrix(true),                 // office becomes the rain
      onPassword: () => { unlock('deadpw');            // doomed: red blink 5 s, then reset
        z.alarm = true; z.alarmT = 0; z.alarmFired = false; } }); } };
  z.btnMeshes = [screen];

  /* ---- matrix-mode exit: glowing green doorway + particle halo ---- */
  const exitGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1),
    new THREE.MeshBasicMaterial({ color: 0x00ff44 }));
  exitGlow.position.set(19.9, 1.05, 0); exitGlow.rotation.y = -Math.PI / 2;
  exitGlow.visible = false; g.add(exitGlow);
  const PN = 220, pPos = new Float32Array(PN * 3), pSpd = new Float32Array(PN);
  for (let i = 0; i < PN; i++) {
    pPos[i*3] = 19.6 + (Math.random() - .5) * .6;
    pPos[i*3+1] = Math.random() * 2.2;
    pPos[i*3+2] = (Math.random() - .5) * 1.4;
    pSpd[i] = .3 + Math.random() * .8; }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: 0x66ffaa, size: .05, transparent: true, opacity: .9, depthWrite: false }));
  particles.visible = false; g.add(particles);
  function setMatrix(on) {
    matrixMode = on;
    if (on) unlock('matrix');
    for (const [mesh, nrm, mtx] of pair) mesh.material = on ? mtx : nrm;
    exitGlow.visible = on; particles.visible = on;
    applyAtmo(on); }
  z.onEnter = () => { if (matrixMode) applyAtmo(true); };   // keep rain atmosphere on re-entry
  function applyAtmo(on) {
    const sc = getScene(), he = getHemi();
    sc.fog.near = on ? 6 : 3; sc.fog.far = on ? 60 : 40;
    sc.fog.color.setHex(on ? 0x001a06 : 0x0d1015);
    sc.background.setHex(on ? 0x001a06 : 0x0d1015);
    he.color.setHex(on ? 0x00ff66 : 0x9fb4cc);
    he.groundColor.setHex(on ? 0x003311 : 0x20242c);
    he.intensity = on ? .5 : .55; }
  let crtAcc = 0;

  const fl = new THREE.PointLight(0xdfe8ff, 10, 18, 1.7); fl.position.set(0, 2.6, 0); g.add(fl);
  z.alarm = false; z.alarmT = 0;
  z.animate = (t, dt) => {
    if (matrixMode) { drawRain(dt); ensureSwapped(); }
    if (particles.visible) {                               // halo drifts up around the exit
      const a = pGeo.attributes.position.array;
      for (let i = 0; i < PN; i++) {
        a[i*3+1] += pSpd[i] * dt;
        if (a[i*3+1] > 2.3) { a[i*3+1] = 0; a[i*3] = 19.6 + (Math.random() - .5) * .6;
                              a[i*3+2] = (Math.random() - .5) * 1.4; } }
      pGeo.attributes.position.needsUpdate = true;
      exitGlow.material.color.setHSL(.38, 1, .5 + Math.sin(t * 4) * .12); }
    if (z.alarm) {                                         // red blink; reset fires after 5 s
      z.alarmT += dt;
      fl.color.setHex(0xff2222);
      fl.intensity = ((t * 3) | 0) % 2 ? 14 : .5;
      if (z.alarmT >= 5 && !z.alarmFired) { z.alarmFired = true;
        hooks.startReset && hooks.startReset('alarm'); }
    } else if (!matrixMode) {
      fl.color.setHex(0xdfe8ff);
      fl.intensity += (10 * (Math.random() < .06 ? .2 + Math.random() : 1) - fl.intensity) * .5; }
    else { fl.color.setHex(0x00ff66); fl.intensity = 6 + Math.sin(t * 2) * 1.5; }
    crtAcc += dt;                                            // CRT: scanlines, glitches, cursor
    if (crtAcc > .12) { crtAcc = 0;
      cg.fillStyle = '#000'; cg.fillRect(0, 0, 128, 96);
      cg.fillStyle = 'rgba(0,255,70,.10)';
      for (let y = 0; y < 96; y += 3) cg.fillRect(0, y, 128, 1);
      if (Math.random() < .3) {                              // glitch bar
        cg.fillStyle = 'rgba(0,255,70,.25)';
        cg.fillRect((Math.random() * 30) | 0, (Math.random() * 96) | 0, 128, 2 + ((Math.random() * 4) | 0)); }
      for (let i = 0; i < 14; i++) {                         // phosphor noise
        cg.fillStyle = `rgba(0,255,70,${(.05 + Math.random() * .2).toFixed(2)})`;
        cg.fillRect((Math.random() * 128) | 0, (Math.random() * 96) | 0, 2, 2); }
      if (((t * 2) | 0) % 2 === 0) { cg.fillStyle = '#0f0'; cg.fillRect(10, 68, 8, 14); } // cursor
      crtTex.needsUpdate = true; }
  };
  z.reset = () => { z.alarm = false; z.alarmT = 0; z.alarmFired = false;
    if (matrixMode) setMatrix(false); };
  portal(z, 20, 0, 1, 0, 'mall', -22, 0, -Math.PI / 2);                    // east door -> mall
}
