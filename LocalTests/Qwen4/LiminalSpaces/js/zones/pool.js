import * as THREE from 'three';
import { box, label, M } from '../util.js';
import { makeZone, solid, portal, player } from '../world.js';
import { tileTex, mosaic, whiteTile, rep } from '../tex.js';
import { unlock } from '../achievements.js';

/* Indoor pool hall. Two doors on the north wall — QUICK and SCENIC — both lead
   to the office, but one drops you at its far end: equal doors, unequal distance. */
export function build() {
  const z = makeZone('pool', { label: 'THE POOL', fog: [4, 55], bg: 0x8fa9ae,
    hemi: [0xdff2f5, 0x3d6a70, 1.0], bounds: [-15.5, 15.5, 384.5, 415.5] });
  const g = z.group;
  const deck  = M(0xffffff, { r: .35, map: rep(tileTex('#d7e8ea', '#a9ccd2', 4), 15, 6) });
  const wallT = M(0xffffff, { r: .3,  map: rep(whiteTile(), 10, 2) });
  const ceilM = M(0xffffff, { r: .4,  map: rep(tileTex('#9fc4cc', '#7fa8b0', 4), 8, 3) });
  const colM  = M(0xffffff, { r: .25, map: rep(mosaic(), 1, 7) });     // columns
  const inM   = M(0xffffff, { r: .3,  map: rep(mosaic(), 8, 2) });     // basin walls
  const botM  = M(0x7fa3b8, { r: .4,  map: rep(mosaic(), 8, 5) });     // basin floor, tinted darker
  /* deck floor in 4 slabs around the pool hole x[-8,8] z[-7,3] */
  box(deck, 31, .2, 12.5, 0, -.1,  9.25, g); box(deck, 31, .2, 8.5, 0, -.1, -11.25, g);
  box(deck, 7.5, .2, 10, -11.75, -.1, -2, g); box(deck, 7.5, .2, 10, 11.75, -.1, -2, g);
  /* deep basin (3.5 m) lined with blue mosaic — no colliders: the water takes you */
  box(botM, 16, .2, 10, 0, -3.5, -2, g);
  box(inM, 16, 3.5, .15, 0, -1.7, -6.93, g); box(inM, 16, 3.5, .15, 0, -1.7, 2.93, g);
  box(inM, .15, 3.5, 10, -7.93, -1.7, -2, g); box(inM, .15, 3.5, 10, 7.93, -1.7, -2, g);
  box(ceilM, 31, .2, 31, 0, 6.1, 0, g);                            // ceiling
  /* north wall (z=-15.5) with two door gaps at x=±3 */
  const seg = (x1, x2) => { const c = (x1 + x2) / 2, l = x2 - x1;
    box(wallT, l, 6, .3, c, 3, -15.5, g); solid(z, x1, -15.65, x2, -15.35); };
  seg(-15.5, -3.6); seg(-2.4, 2.4); seg(3.6, 15.5);
  box(wallT, 1.2, 3.8, .3, -3, 4.1, -15.5, g); box(wallT, 1.2, 3.8, .3, 3, 4.1, -15.5, g); // lintels
  box(wallT, 31, 6, .3, 0, 3, 15.5, g);  solid(z, -15.5, 15.35, 15.5, 15.65);
  box(wallT, .3, 6, 31, -15.5, 3, 0, g); solid(z, -15.65, -15.5, -15.35, 15.5);
  box(wallT, .3, 6, 31,  15.5, 3, 0, g); solid(z, 15.35, -15.5, 15.65, 15.5);
  for (const x of [-12.5, 12.5]) for (let cz = -12; cz <= 12; cz += 8) {  // mosaic columns
    box(colM, .9, 6, .9, x, 3, cz, g); solid(z, x - .45, cz - .45, x + .45, cz + .45); }
  const pl = new THREE.PointLight(0xcfeef5, 30, 40, 1.5); pl.position.set(0, 5, -2); g.add(pl);
  label('QUICK', g, -3, 2.6, -15.3); label('SCENIC', g, 3, 2.6, -15.3);
  box(M(0x05070a), 1.15, 2.15, .05, -3, 1.07, -15.55, g);          // dark doorways
  box(M(0x05070a), 1.15, 2.15, .05,  3, 1.07, -15.55, g);

  /* ---- buttons: white (drain) hidden behind a column, blue (stairs) on the basin floor ---- */
  const pedG = new THREE.CylinderGeometry(.07, .09, .95, 10);
  const capG = new THREE.CylinderGeometry(.17, .17, .07, 16);
  const pedM = M(0x8a8f94, { r: .5, m: .4 });
  /* white button in a recessed SE alcove: two low walls form a niche off the east
     side so it is NOT visible from the deck — you have to walk around to find it */
  const alcove = M(0xffffff, { r: .3, map: rep(whiteTile(), 2, 1) });
  box(alcove, 2.6, 2.2, .25, 14.0, 1.1, 2.6, g);   // niche south wall (faces pool)
  box(alcove, .25, 2.2, 2.6, 12.8, 1.1, 3.9, g);   // niche west wall
  solid(z, 12.7, 2.4, 15.3, 2.85);                 // collide the niche walls
  solid(z, 12.65, 2.6, 12.95, 5.2);
  const capW = new THREE.Mesh(capG, M(0xf2f2ee, { e: 0xf2f2ee, ei: 1.2, r: .4 }));
  capW.position.set(14.4, 1.0, 4.2); g.add(capW);  // inside the niche
  const pedW = new THREE.Mesh(pedG, pedM); pedW.position.set(14.4, .475, 4.2); g.add(pedW);
  /* blue button sits ON the basin floor — only reachable once drained */
  const capB = new THREE.Mesh(capG, M(0x2266ff, { e: 0x2266ff, ei: 1.2, r: .4 }));
  capB.position.set(-5, -3.36, 0); g.add(capB);
  /* cantilevered mosaic stairs, north side of the basin (rise from the floor) */
  const stairM = M(0xffffff, { r: .3, map: rep(whiteTile(), 2, 1) });
  const stairs = new THREE.Group(); stairs.visible = false; stairs.position.y = -3.7; g.add(stairs);
  for (let i = 0; i < 14; i++) box(stairM, 2, .12, .35, 0, -.06 - i * .25, -6.8 + i * .35, stairs);
  const FLOOR_EYE = -1.78, DECK_EYE = 1.62;                 // basin floor -3.4 + eye height
  const stairEye = pz => { const k = Math.min(1, Math.max(0, (pz + 2) / -5));
    return FLOOR_EYE + k * (DECK_EYE - FLOOR_EYE); };
  z.floorEye = FLOOR_EYE; z.stairEye = stairEye;
  z.drained = false; z.stairReady = false;
  z.btnMeshes = [capW, capB];
  capW.userData = { label: 'DRAIN',  fn: () => { if (!z.drained) { z.drained = true; dropPause = true; drop.visible = false; unlock('drain'); } } };
  /* blue button only works from inside the drained basin (player is down there).
     player.* is world coords (shared state from main.js); convert to local. */
  capB.userData = { label: 'STAIRS', fn: () => {
    const [ox, oz] = z.off, lx = player.x - ox, lz = player.z - oz;
    if (z.drained && !z.stairReady && Math.abs(lx - capB.position.x) < 2.2
        && Math.abs(lz - capB.position.z) < 2.2 && player.y < 0) {
      z.stairReady = true; stairT = 0; stairs.visible = true; } } };
  portal(z, -3, -15.5, 0, -1, 'office',  17, 0,  Math.PI / 2, 1.2, () => unlock('quick'));   // QUICK  -> office, far end
  portal(z,  3, -15.5, 0, -1, 'office', -17, 0, -Math.PI / 2, 1.2, () => unlock('scenic'));  // SCENIC -> office, entrance
  /* Still water + ceiling drip.
     Deliberately NO custom shaders here: built-in materials always compile,
     and the circle waves are plain expanding ring meshes. If this ever needs
     real surface displacement later, reintroduce the shader behind a flag. */
  const water = new THREE.Mesh(new THREE.PlaneGeometry(15.9, 9.9).rotateX(-Math.PI / 2),
    M(0x1b7d9c, { r: .12, e: 0x06283a, ei: .5 }));
  water.material.transparent = true; water.material.opacity = .88;
  water.position.set(0, -.3, -2); water.renderOrder = 2; g.add(water);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xcfeef5, transparent: true, opacity: .85 }));
  drop.scale.set(1, 2.6, 1); drop.visible = false; g.add(drop);
  /* ripple rings: 4 reused, expand + fade on each impact */
  const ringG = new THREE.RingGeometry(.92, 1, 40).rotateX(-Math.PI / 2);
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({
      color: 0xbfe8f2, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(0, -.27, -2); m.visible = false; m.renderOrder = 3; g.add(m);
    rings.push({ m, t: -1 }); }
  let ringI = 0;
  let nextDrop = 2.5, fallT = -1, dropPause = false, lastT = 0, stairT = -1;
  z.animate = (t, dt) => {
    lastT = t;
    if (z.drained) {                                     // water recedes below the basin floor
      if (water.position.y > -3.45) water.position.y -= dt * 1.5;
      for (const r of rings) { r.t = -1; r.m.visible = false; }
    } else if (!dropPause) {
      if (fallT < 0 && t >= nextDrop) { fallT = t; drop.visible = true; }
      if (fallT >= 0) {
        const p = (t - fallT) / .8;                      // accelerating fall, ~0.8 s
        drop.position.set(0, 6 - 6.3 * p * p, -2);
        if (p >= 1) { drop.visible = false; fallT = -1;
          nextDrop = t + 3.5 + Math.random() * 3;
          const r = rings[ringI]; r.t = t; r.m.visible = true; ringI = (ringI + 1) % 4; }
      }
    }
    for (const r of rings) {                             // expand + fade live rings
      if (r.t < 0) continue;
      const age = t - r.t;
      if (age > 2.4) { r.t = -1; r.m.visible = false; continue; }
      const s = .3 + age * 2.1;
      r.m.scale.set(s, 1, s);
      r.m.material.opacity = .55 * (1 - age / 2.4);
    }
    if (stairT >= 0) {                                   // stairs rise out of the floor
      stairs.position.y = Math.min(0, stairs.position.y + dt * 4.5);
      if (stairs.position.y === 0) stairT = -1;
    }
    capW.material.emissiveIntensity = 1.1 + Math.sin(t * 2.6) * .5;
    capB.material.emissiveIntensity = 1.1 + Math.sin(t * 2.6 + 2) * .5;
  };
  z.reset = () => {                                      // drowning restores the pool
    z.drained = false; z.stairReady = false; stairT = -1; dropPause = false;
    water.position.y = -.3; stairs.visible = false; stairs.position.y = -3.7;
    fallT = -1; drop.visible = false; nextDrop = lastT + 2.5;
    for (const r of rings) { r.t = -1; r.m.visible = false; }
  };
  z.waterRect = [-8, 8, 393, 403];       // world coords: step in = sink + restart
}
