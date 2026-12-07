import * as THREE from 'three';
import { box, label, M, CONEG } from '../util.js';
import { makeZone, solid, hooks, player } from '../world.js';
import { speckleTex, rep } from '../tex.js';
import { rnd } from '../prng.js';
import { unlock } from '../achievements.js';

/* The bright exterior behind the metaexit. Over-lit daylight as a reward.
   Greenfield with scattered trees, ringed by a road and city blocks.
   A brown wall to the west hides a row of destination buttons. */
let visits = 0;
export function build() {
  const z = makeZone('outside', { label: 'OUTSIDE', fog: [25, 130], bg: 0xbdd7e8,
    hemi: [0xdcecf7, 0x77805e, 1.5], bounds: [-322, -278, -12.5, 12.5] });
  const g = z.group;
  /* greenfield */
  box(M(0xffffff, { r: 1, map: rep(speckleTex('#8a9468'), 22, 12) }), 44, .2, 25, 0, -.1, 0, g);
  /* hotel facade on the east edge, doorway sealed from outside */
  const stucco = M(0x9a7f55, { r: .9 });
  box(stucco, .4, 5, 10.9, 22, 2.5,  5.05, g); solid(z, 21.8,  -.4, 22.2, 10.5);
  box(stucco, .4, 5, 10.9, 22, 2.5, -5.05, g); solid(z, 21.8, -10.5, 22.2,   .4);
  box(stucco, .4, 2.6, 1.2, 22, 3.7, 0, g);
  solid(z, 21.8, -.4, 22.2, .4);
  box(M(0xa8a8a0, { r: .9 }), 4, .22, 3, 20, -.09, 0, g);       // concrete apron
  const sun = new THREE.PointLight(0xfff3d6, 90, 90, 1.4); sun.position.set(-6, 16, -6); g.add(sun);

  /* ---- trees scattered across the field (trunk + conifer crown) ---- */
  const trunkM = M(0x5a4632, { r: 1 }), leafM = M(0x4c5e38, { r: 1 });
  const trunkG = new THREE.CylinderGeometry(.12, .16, 1, 6);
  for (let i = 0; i < 26; i++) {
    const tx = -20 + rnd() * 38, tz = -9 + rnd() * 18;
    if (tx > 16 && Math.abs(tz) < 3) continue;                  // keep the apron clear
    if (Math.abs(tx + 18) < 4 && Math.abs(tz) < 6) continue;    // keep the button wall clear
    const h = 1.6 + rnd() * 1.6;
    const tr = new THREE.Mesh(trunkG, trunkM);
    tr.scale.set(1, h, 1); tr.position.set(tx, h / 2, tz); g.add(tr);
    const cr = new THREE.Mesh(CONEG, leafM);
    const s = 1.4 + rnd() * 1.2; cr.scale.set(s, s * 1.6, s);
    cr.position.set(tx, h + s * .7, tz); g.add(cr);
    solid(z, tx - .3, tz - .3, tx + .3, tz + .3);
  }

  /* ---- road ring around the field ---- */
  const roadM = M(0x3a3a3e, { r: .95 });
  const lineM = M(0xd8d2b0, { r: .8 });
  box(roadM, 44, .05, 3, 0, .02, -10.5, g);      // north strip
  box(roadM, 44, .05, 3, 0, .02,  10.5, g);      // south strip
  box(roadM, 3, .05, 25, -20.5, .02, 0, g);      // west strip
  box(roadM, 3, .05, 25,  20.5, .02, 0, g);      // east strip
  for (let x = -20; x <= 20; x += 4) {           // dashed centre lines
    box(lineM, 1.6, .06, .18, x, .05, -10.5, g); box(lineM, 1.6, .06, .18, x, .05, 10.5, g); }
  for (let zz = -8; zz <= 8; zz += 4) {
    box(lineM, .18, .06, 1.6, -20.5, .05, zz, g); box(lineM, .18, .06, 1.6, 20.5, .05, zz, g); }

  /* ---- city blocks beyond the road ---- */
  const bld = M(0x6f7680, { r: 1 }), winM = M(0x2a3a4a, { e: 0x1a2a3a, ei: .4 });
  const blocks = [[-16, 9, -16], [-4, 14, -17], [10, 7, -16], [-18, 11, 16], [2, 8, 17], [16, 12, 16]];
  for (const [bx, bh, bz] of blocks) {
    box(bld, 5, bh, 4, bx, bh / 2, bz, g);
    for (let wy = 1.5; wy < bh - 1; wy += 2)          // faint window rows
      box(winM, 4.4, .8, .1, bx, wy, bz + (bz < 0 ? 2.05 : -2.05), g);
  }

  /* ---- brown wall (west) hiding the destination buttons ---- */
  const wallM = M(0x6e5233, { r: .95 });
  box(wallM, .4, 3.2, 16, -14, 1.6, 0, g); solid(z, -14.2, -8, -13.8, 8);
  box(wallM, 3, 3.2, .4, -12.7, 1.6, -8, g);          // return walls so it reads as an alcove
  box(wallM, 3, 3.2, .4, -12.7, 1.6,  8, g);

  /* ---- destination buttons behind the wall ---- */
  const capG = new THREE.CylinderGeometry(.2, .2, .08, 18);
  const pedG = new THREE.CylinderGeometry(.08, .1, 1, 10);
  const pedM = M(0x8a8f94, { r: .5, m: .4 });
  const DEST = [
    { name: 'OFFICE', col: 0x3388ff, x: 400, z: 400 },
    { name: 'HOTEL',  col: 0xffb877, x: 5,   z: 0 },
    { name: 'MALL',   col: 0xff33cc, x: 378, z: 0 },
    { name: 'POOL',   col: 0x2ec4e6, x: 0,   z: 412.5 },
  ];
  const btns = [];
  DEST.forEach((d, i) => {
    const bz = -6 + i * 4;
    const ped = new THREE.Mesh(pedG, pedM); ped.position.set(-16, .5, bz); g.add(ped);
    const cap = new THREE.Mesh(capG, M(d.col, { e: d.col, ei: 1.4, r: .4 }));
    cap.position.set(-16, 1.05, bz); g.add(cap);
    const lb = label(d.name, g, -16, 1.7, bz, '#e8e2d0'); lb.scale.set(1.4, .7, 1);
    cap.userData = { label: d.name, fn: () => hooks.go(d.x, d.z) };
    btns.push(cap);
  });
  /* Mystery button appears on the second visit */
  let mysteryCap = null;
  z.onEnter = () => {
    visits++;
    if (visits === 2 && !mysteryCap) {
      const bz = 10;
      const ped = new THREE.Mesh(pedG, pedM); ped.position.set(-16, .5, bz); g.add(ped);
      mysteryCap = new THREE.Mesh(capG, M(0xaa44ff, { e: 0xaa44ff, ei: 1.6, r: .4 }));
      mysteryCap.position.set(-16, 1.05, bz); g.add(mysteryCap);
      const lb = label('MYSTERY', g, -16, 1.7, bz, '#e8e2d0'); lb.scale.set(1.6, .7, 1);
      mysteryCap.userData = { label: 'MYSTERY', fn: () => { unlock('mystery'); hooks.go(5, 0); } };
      btns.push(mysteryCap);
      z.btnMeshes = btns;
    }
  };
  z.btnMeshes = btns;

  /* ---- BEYOND THE MATRIX: leave the greenfield rect and the whole scene drops
         to wireframe (live position toggle). Re-entering restores textures.
         Greenfield rect (zone-local): x[-22,22] z[-12.5,12.5]. Zone off [-300,0]. ---- */
  const mats = [];                                   // every outdoor material (toggle wireframe)
  g.traverse(o => { if (o.material) mats.push(o.material); });
  const FIELD = { x1: -22, x2: 22, z1: -12.5, z2: 12.5 };   // local coords
  let wireOn = false;
  const setWire = on => {
    if (on === wireOn) return;
    wireOn = on;
    for (const m of mats) m.wireframe = on;
  };
  z.animate = () => {
    const lx = player.x - z.off[0], lz = player.z - z.off[1];   // player -> zone-local
    const inside = lx > FIELD.x1 && lx < FIELD.x2 && lz > FIELD.z1 && lz < FIELD.z2;
    setWire(!inside);                                 // outside the field -> wireframe
    if (!inside) unlock('beyond');                     // first exit earns the achievement
  };
  z.onExit = () => setWire(false);                    // leaving the zone restores textures
}
