import * as THREE from 'three';
import { box, plane, M, CONEG, CYLG } from '../util.js';
import { makeZone, solid, portal, hooks } from '../world.js';
import { tileTex, rep } from '../tex.js';
import { rnd } from '../prng.js';

/* Abandoned mall atrium: dead storefronts with dying neon, dry fountain,
   skylights over nothing. West door closes the loop back to the hotel. */
export function build() {
  const z = makeZone('mall', { label: 'GALLERY MALL — AFTER HOURS', fog: [4, 70], bg: 0x0e0b16,
    hemi: [0x6a5f8a, 0x141018, .5], bounds: [374.5, 425.5, -10.5, 10.5] });
  const g = z.group;
  box(M(0xffffff, { r: .25, m: .1, map: rep(tileTex('#8f8478', '#6e655c', 2), 12.75, 5.25) }), 51, .2, 21, 0, -.1, 0, g); // polished floor
  box(M(0x2a2438), 51, .2, 21, 0, 7.1, 0, g);
  box(M(0x4a4258), 51, 7, .4, 0, 3.5,  10.2, g); solid(z, -25.5,  10, 25.5, 10.4);
  box(M(0x4a4258), 51, 7, .4, 0, 3.5, -10.2, g); solid(z, -25.5, -10.4, 25.5, -10);
  box(M(0x4a4258), .4, 7, 21, 25.2, 3.5, 0, g); solid(z, 25, -10.5, 25.4, 10.5);
  /* west wall with door -> hotel (the loop closes) */
  box(M(0x4a4258), .4, 7, 9.8, -25.2, 3.5,  5.5, g); solid(z, -25.4,   .6, -25, 10.5);
  box(M(0x4a4258), .4, 7, 9.8, -25.2, 3.5, -5.5, g); solid(z, -25.4, -10.5, -25,  -.6);
  box(M(0x4a4258), .4, 4.8, 1.2, -25.2, 4.6, 0, g);
  /* storefronts with dying neon */
  const dark = M(0x14141c, { r: .4 });
  for (let sx = -20; sx <= 20; sx += 8) for (const s of [1, -1]) {
    box(dark, 6, 4.5, .3, sx, 2.25, s * 9.95, g);
    const c = new THREE.Color().setHSL(rnd(), .55, .5);
    box(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.3, roughness: .5 }),
        6, .55, .15, sx, 5.2, s * 9.85, g);
    if (rnd() < .4) box(M(0x6e6e6e, { r: .8 }), 5.6, 1, .1, sx, .5, s * 9.55, g); } // barricades
  /* dead fountain + planters */
  const f = new THREE.Mesh(CYLG, M(0x77706a, { r: .6 })); f.position.set(0, .3, 0); g.add(f);
  const wtr = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, .1, 24), M(0x101820, { r: .2 }));
  wtr.position.set(0, .62, 0); g.add(wtr); solid(z, -3, -3, 3, 3);
  const pot = M(0x6b6258), leaf = M(0x55603c, { r: 1 });
  for (let px = -18; px <= 18; px += 9) { if (Math.abs(px) < 4) continue;
    for (const pz of [-4, 4]) { box(pot, 1.4, .7, 1.4, px, .35, pz, g);
      const cn = new THREE.Mesh(CONEG, leaf); cn.position.set(px, 1.5, pz); g.add(cn);
      solid(z, px - .7, pz - .7, px + .7, pz + .7); } }
  /* skylights */
  const sky = new THREE.MeshBasicMaterial({ color: 0xbcc7ee });
  for (const sz of [-5, 0, 5]) { const p = plane(sky, 36, 1.6, 0, 6.99, sz, 0, g); p.rotation.x = Math.PI / 2; }
  const ml = new THREE.PointLight(0xaab4dd, 25, 55, 1.5); ml.position.set(0, 6, 0); g.add(ml);
  /* brighter overall (user: "more light than actually") */
  z.hemi = [0x8a7fae, 0x241e30, .8];

  /* ---- escalator that leads nowhere: climb it and you fall (DEAD BY FALL) ---- */
  const EX = 16;                                     // escalator centre x
  const steelM = M(0x9aa0a8, { r: .35, m: .7 });
  const stepM  = M(0x6e747c, { r: .5, m: .5 });
  const sideM  = M(0x3a3f4a, { r: .4, m: .6 });
  const riseLen = 9, riseH = 3.2;                    // runs +z from z=1 to z=10, up to y=3.2
  const ang = Math.atan2(riseH, riseLen);
  /* side balustrades (inclined) */
  for (const sx of [EX - 1.1, EX + 1.1]) {
    const b = box(sideM, .18, 1.0, Math.hypot(riseLen, riseH), sx, riseH / 2 + .5, 1 + riseLen / 2, g);
    b.rotation.x = -ang;
    solid(z, sx - .2, 1, sx + .2, 1 + riseLen); }
  /* steps: a staircase of treads climbing +z */
  const nSteps = 16;
  for (let i = 0; i < nSteps; i++) {
    const t = i / (nSteps - 1);
    box(stepM, 2, .12, .5, EX, .1 + t * riseH, 1.3 + t * (riseLen - .6), g); }
  /* the incline itself is walkable via a ramp collider handled in main; here we
     expose a fall-trigger rect: stepping onto the upper part triggers the fall */
  z.escalator = { x1: EX - 1, x2: EX + 1, z1: 1, z2: 1 + riseLen, topY: riseH };
  /* landing platform at the top that goes nowhere — open shaft beyond it */
  box(sideM, 3, .3, 2.4, EX, riseH + .15, 1 + riseLen + 1.2, g);
  const shaft = box(M(0x05060a), 2.4, .1, 2, EX, riseH + .02, 1 + riseLen + 1.4, g); // dark void
  /* a flickering work-light over the escalator */
  const el = new THREE.PointLight(0xcfe0ff, 12, 16, 1.6); el.position.set(EX, riseH + 2.5, 5); g.add(el);
  z.animateEsc = t => { el.intensity = 10 + Math.sin(t * 9) * 2 + (Math.random() < .05 ? -6 : 0); };

  portal(z, -25, 0, -1, 0, 'hotel', 5, 0, -Math.PI / 2);                    // west door -> hotel
}
