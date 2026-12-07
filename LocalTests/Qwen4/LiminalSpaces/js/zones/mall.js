import * as THREE from 'three';
import { box, plane, M, CONEG, CYLG } from '../util.js';
import { makeZone, solid, portal, hooks } from '../world.js';
import { tileTex, panelTex, skinTex, chaosTex, rep } from '../tex.js';
import { rnd } from '../prng.js';
import { unlock } from '../achievements.js';

/* Abandoned mall atrium — brightened pass: light paneled walls, a central
   escalator that leads nowhere (fall = DEAD BY FALL), a broken fountain pouring
   water upward with chaotic motion, and enterable shops full of mannequins,
   scattered clothes/shoes and shattered glass (entering = NO SHOPLIFTING). */
export function build() {
  const z = makeZone('mall', { label: 'GALLERY MALL — AFTER HOURS', fog: [6, 90], bg: 0x2a2438,
    hemi: [0xbcc7e8, 0x4a4458, 1.15], bounds: [374.5, 425.5, -14, 14] });
  const g = z.group;
  const floorM = M(0xffffff, { r: .2, m: .12, map: rep(tileTex('#b8aea0', '#8f8578', 2), 12.75, 5.25) });
  const wallM  = M(0xffffff, { r: .85, map: rep(panelTex(), 12, 2) });   // light paneled walls
  box(floorM, 51, .2, 21, 0, -.1, 0, g);               // polished floor
  box(M(0x3a3450), 51, .2, 21, 0, 7.1, 0, g);          // ceiling
  /* north/south walls built in segments with openings for the recessed shops */
  const SHOP_X = [-18, -6, 6, 18], SHOP_W = 7;       // shop centre x + width
  function wallWithShops(side, skip) {               // side +1 north, -1 south; skip = x's kept solid
    const wz = side * 10.2;
    let cursor = -25.5;
    const sorted = [...SHOP_X].sort((a, b) => a - b);
    for (const sx of sorted) {
      const left = sx - SHOP_W / 2, right = sx + SHOP_W / 2;
      if (left > cursor) {                           // wall segment before this shop
        box(wallM, left - cursor, 7, .4, (cursor + left) / 2, 3.5, wz, g);
        solid(z, cursor, wz - .2, left, wz + .2); }
      if (skip && skip.includes(sx)) {               // no shop here (e.g. restroom): solid wall
        box(wallM, SHOP_W, 7, .4, sx, 3.5, wz, g);
        solid(z, left, wz - .2, right, wz + .2); }
      else box(wallM, SHOP_W, 2, .4, sx, 6, wz, g);  // header above the shop opening
      cursor = right; }
    if (cursor < 25.5) {                             // final segment
      box(wallM, 25.5 - cursor, 7, .4, (cursor + 25.5) / 2, 3.5, wz, g);
      solid(z, cursor, wz - .2, 25.5, wz + .2); }
  }
  wallWithShops(1);            // north: all four slots are shops
  wallWithShops(-1, [6]);      // south: x=6 is the restroom — keep that wall solid
  box(wallM, .4, 7, 21, 25.2, 3.5, 0, g); solid(z, 25, -10.5, 25.4, 10.5);
  /* west wall with door -> hotel (the loop closes) */
  box(wallM, .4, 7, 9.8, -25.2, 3.5,  5.5, g); solid(z, -25.4,   .6, -25, 10.5);
  box(wallM, .4, 7, 9.8, -25.2, 3.5, -5.5, g); solid(z, -25.4, -10.5, -25,  -.6);
  box(wallM, .4, 4.8, 1.2, -25.2, 4.6, 0, g);
  /* brighter skylights + extra fill lights */
  const sky = new THREE.MeshBasicMaterial({ color: 0xe8eeff });
  for (const sz of [-5, 0, 5]) { const p = plane(sky, 36, 1.8, 0, 6.99, sz, 0, g); p.rotation.x = Math.PI / 2; }
  const ml = new THREE.PointLight(0xdde4ff, 40, 70, 1.4); ml.position.set(0, 6, 0); g.add(ml);
  for (const lx of [-14, 14]) { const fl = new THREE.PointLight(0xcfd8f0, 18, 30, 1.6); fl.position.set(lx, 5.5, 0); g.add(fl); }
  /* flickering ceiling neon strips (colourful, some stutter) */
  const neons = [];
  const neonCols = [0xff4fa0, 0x4fd0ff, 0xb0ff4f, 0xffb04f];
  for (let i = 0; i < 6; i++) {
    const nx = -20 + i * 8, col = neonCols[i % neonCols.length];
    const tube = box(M(0x111111, { e: col, ei: 2.2 }), .3, .12, 6, nx, 6.9, 0, g);
    const nl = new THREE.PointLight(col, 8, 16, 1.8); nl.position.set(nx, 6.4, 0); g.add(nl);
    neons.push({ tube, nl, base: 8, stutter: i % 3 === 0 }); }   // every 3rd one flickers
  const animNeon = t => {
    for (const n of neons) {
      if (n.stutter) { const on = Math.random() < .9 ? 1 : .2 + Math.random() * .3;
        n.nl.intensity = n.base * on; n.tube.material.emissiveIntensity = 2.2 * on; }
      else n.nl.intensity = n.base + Math.sin(t * 2 + n.nl.position.x) * 1.5; } };

  /* ---- escalator in the MIDDLE, rotated 180° from before: now runs along X with
         the BOTTOM at -x and the TOP (+ hole) at +x. The player entering from the
         east sees the top/landing side; climbing toward +x ends in the fall hole. ---- */
  const EZ = 0;                                      // centred on z
  const steelM = M(0x9aa0a8, { r: .35, m: .7 });
  const stepM  = M(0x6e747c, { r: .5, m: .5 });
  const sideM  = M(0x3a3f4a, { r: .4, m: .6 });
  const riseLen = 8, riseH = 3.0;                    // runs +x from x=-4 (bottom) to x=4 (top)
  const ang = Math.atan2(riseH, riseLen);
  for (const sz of [EZ - 1.1, EZ + 1.1]) {           // inclined balustrades (along x)
    const b = box(sideM, Math.hypot(riseLen, riseH), 1.0, .18, -4 + riseLen / 2, riseH / 2 + .5, sz, g);
    b.rotation.z = ang;                              // tilt up toward +x
    solid(z, -4, sz - .2, 4, sz + .2); }
  const nSteps = 14;                                 // treads climbing toward +x
  for (let i = 0; i < nSteps; i++) {
    const t = i / (nSteps - 1);
    box(stepM, .5, .12, 2, -3.7 + t * (riseLen - .6), .1 + t * riseH, EZ, g); }
  /* walkable incline rect (main.js reads this); fall triggers near the top (+x end) */
  z.escalator = { x1: -4, x2: 4, z1: EZ - 1, z2: EZ + 1, topY: riseH, dir: 'x' };
  /* Upper landing platform WITH A HOLE at the death trigger (+x end) — built from
     segments around a dark shaft so it reads as "floor with an opening you fall through". */
  const platM = M(0x8a8478, { r: .6 });
  const PY = riseH + .1;                             // platform surface ≈ top step level
  box(platM, .5, .15, 5.2, 3.45, PY, EZ, g);         // strip left of the hole (escalator side)
  box(platM, 1.6, .15, 5.2, 6.2, PY, EZ, g);         // strip right of the hole
  box(platM, 1.7, .15, 1.5, 4.55, PY, EZ - 1.85, g);// strip in front of the hole
  box(platM, 1.7, .15, 1.5, 4.55, PY, EZ + 1.85, g);// strip behind the hole
  box(M(0x020205, { r: 1 }), 1.7, 3.6, 2.2, 4.55, PY - 1.8, EZ, g);   // dark shaft below
  const el = new THREE.PointLight(0xcfe0ff, 14, 18, 1.6); el.position.set(0, riseH + 2.5, EZ); g.add(el);
  const animEsc = t => { el.intensity = 12 + Math.sin(t * 9) * 2 + (Math.random() < .05 ? -6 : 0); };

  /* ---- broken fountain: water pours UPWARD (inverted, malfunctioning),
         chaotic motion busier than the pool. Off-centre to clear the escalator. ---- */
  const FX = -14, FZ = 0;
  const basin = new THREE.Mesh(CYLG, M(0x8a8378, { r: .6 })); basin.position.set(FX, .3, FZ); g.add(basin);
  solid(z, FX - 3, FZ - 3, FX + 3, FZ + 3);
  const chaos = chaosTex(); chaos.repeat.set(2, 2);
  const fw = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, .12, 28),
    M(0x7fb89a, { r: .15, e: 0x1e4a38, ei: .5, map: chaos, transparent: true, opacity: .85 }));
  fw.position.set(FX, .62, FZ); g.add(fw);
  const jetM = M(0x9fd4c0, { r: .1, e: 0x2e6a52, ei: .7, transparent: true, opacity: .7 });
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(.12, .5, 3.4, 10, 1, true), jetM);
  jet.position.set(FX, 2.3, FZ); g.add(jet);
  const DN = 90, dPos = new Float32Array(DN * 3), dVel = [];
  for (let i = 0; i < DN; i++) dVel.push({ a: rnd() * Math.PI * 2, r: .2 + rnd() * 1.4,
    y: rnd() * 3.5, vy: 1.5 + rnd() * 2.5 });
  const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const drops = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xbfe8d8,
    size: .09, transparent: true, opacity: .85, depthWrite: false }));
  g.add(drops);
  const animFountain = (t, dt) => {
    chaos.offset.x = Math.sin(t * .7) * .1; chaos.offset.y = t * .05 % 1;
    fw.rotation.y = t * .3;
    jet.scale.x = jet.scale.z = 1 + Math.sin(t * 6) * .15;
    jet.position.y = 2.3 + Math.sin(t * 4) * .1;
    const a = dGeo.attributes.position.array;
    for (let i = 0; i < DN; i++) { const v = dVel[i];
      v.y += v.vy * dt; if (v.y > 3.8) { v.y = .2; v.r = .2 + rnd() * 1.4; v.a = rnd() * Math.PI * 2; }
      a[i*3] = FX + Math.cos(v.a + t) * v.r * (v.y / 3.8);
      a[i*3+1] = v.y + .5;
      a[i*3+2] = FZ + Math.sin(v.a + t) * v.r * (v.y / 3.8); }
    dGeo.attributes.position.needsUpdate = true; };
  const pot = M(0x6b6258), leaf = M(0x55603c, { r: 1 });
  for (let px = -20; px <= 20; px += 10) { if (Math.abs(px - FX) < 4 || Math.abs(px) < 3) continue;
    for (const pz of [-6, 6]) { box(pot, 1.4, .7, 1.4, px, .35, pz, g);
      const cn = new THREE.Mesh(CONEG, leaf); cn.position.set(px, 1.5, pz); g.add(cn);
      solid(z, px - .7, pz - .7, px + .7, pz + .7); } }

  /* ---- enterable shops: mannequins, scattered clothes/shoes, broken glass.
         Walking in turns everything red, fades to black, respawns (NO SHOPLIFTING). ---- */
  const skinM = M(0xffffff, { r: .8, map: rep(skinTex(), 1, 1) });
  const glassM = new THREE.MeshStandardMaterial({ color: 0xbfe0e8, roughness: .05, metalness: .1,
    transparent: true, opacity: .28 });
  const clothCols = [0x8a4a4a, 0x4a6a8a, 0x8a7a4a, 0x6a4a8a, 0x4a8a6a];
  const shopZones = [];                              // trigger rects (local coords)
  /* canvas text helper for colourful store signs */
  function sign(txt, colA, colB, w, h) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const sg = c.getContext('2d');
    const grad = sg.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, colA); grad.addColorStop(1, colB);
    sg.fillStyle = grad; sg.fillRect(0, 0, 256, 96);
    sg.fillStyle = '#fff'; sg.font = 'bold 40px Courier New';
    sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.shadowColor = '#000'; sg.shadowBlur = 6;
    sg.fillText(txt, 128, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .8 }));
    return m; }
  function mannequin(x, zz, ry) {
    const mG = new THREE.Group(); mG.position.set(x, 0, zz); mG.rotation.y = ry; g.add(mG);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 1.1, 8), skinM);
    body.position.y = 1.05; mG.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 10), skinM);
    head.position.y = 1.78; mG.add(head);
    for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.06, .05, .8, 6), skinM);
      arm.position.set(s * .3, 1.15, 0); arm.rotation.z = s * .15; mG.add(arm); }
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .07, .9, 6), skinM);
      leg.position.set(s * .12, .45, 0); mG.add(leg); }
    return mG; }
  /* recessed shop: carved INTO the wall (interior behind the wall face), open front
     facing the atrium. side +1 = north wall (z+), -1 = south wall (z-). */
  function shop(sx, side, kind) {
    /* recess shell is inset 3px (0.03) from the main wall plane so its faces never
       coincide with the wall segments — kills the z-fighting flicker on the edges */
    const faceZ = side * (10.0 + .03);               // shell front, just proud of the wall face
    const backZ = side * 13.2;                       // recessed back (inside/behind wall)
    const midZ = (faceZ + backZ) / 2;
    const depth = Math.abs(backZ - faceZ);
    /* recess shell: back wall + two side walls + floor + ceiling of the niche */
    box(wallM, 7, 5, .3, sx, 2.5, backZ, g);
    box(wallM, .3, 5, depth, sx - 3.5, 2.5, midZ, g); box(wallM, .3, 5, depth, sx + 3.5, 2.5, midZ, g);
    box(M(0x9a8f80, { r: .5 }), 7, .1, depth, sx, .02, midZ, g);
    box(M(0x8a8078, { r: .8 }), 7, .1, depth, sx, 4.9, midZ, g);
    /* broken showcase glass at the open front (shards on the atrium floor) */
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(.5 + rnd() * .8, .4 + rnd() * .6), glassM);
      sh.position.set(sx - 2.5 + rnd() * 5, .06 + rnd() * .1, faceZ - side * (.3 + rnd() * 1.2));
      sh.rotation.set(-Math.PI / 2 + (rnd() - .5) * .6, rnd() * Math.PI, 0); g.add(sh); }
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3), glassM);
    pane.position.set(sx - 1.5, 1.6, faceZ); pane.rotation.y = side > 0 ? Math.PI : 0; g.add(pane);
    /* contents by kind */
    if (kind === 'shoes') {
      for (let sh = 0; sh < 3; sh++) {               // wall shelves with shoes
        const sy = 1 + sh * 1.1;
        box(M(0x6a5a48, { r: .7 }), 5, .08, .8, sx, sy, backZ - side * .6, g);
        for (let i = 0; i < 6; i++)
          box(M(0x2a2a30, { r: .5 }), .14, .1, .34, sx - 2 + i * .8, sy + .12, backZ - side * .6, g); }
      /* no mannequins in the shoe store */
    } else if (kind === 'food') {
      box(M(0x7a5a3a, { r: .6 }), 4, 1, 1, sx, .5, midZ + side * .3, g);   // counter
      /* mustard + ketchup bottles on the counter */
      const bott = (bx, col) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .4, 8),
        M(col, { r: .4 })); b.position.set(bx, 1.2, midZ + side * .3); g.add(b);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .1, 6), M(0xdddddd, { r: .3 }));
        cap.position.set(bx, 1.45, midZ + side * .3); g.add(cap); };
      bott(sx - .4, 0xd8b020);                       // mustard (yellow)
      bott(sx + .4, 0xb02020);                       // ketchup (red)
      /* no mannequins in the snack/food shops */
    } else {                                         // clothing (the only mannequin shops)
      mannequin(sx - 1.2, midZ + side * .3, rnd() * Math.PI);
      mannequin(sx + 1.4, midZ - side * .4, rnd() * Math.PI);
    }
    /* clothes + shoes scattered — raised ~2px off the floor to stop z-flicker */
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(.5 + rnd() * .5, .4 + rnd() * .4),
        M(clothCols[(rnd() * clothCols.length) | 0], { r: 1 }));
      c.position.set(sx - 2.8 + rnd() * 5.6, .12, midZ - 1 + rnd() * 2);
      c.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI); g.add(c); }
    for (let i = 0; i < 5; i++)
      box(M(0x2a2a30, { r: .6 }), .12, .08, .3, sx - 2.5 + rnd() * 5, .14, midZ - .8 + rnd() * 1.6, g);
    /* faint interior light */
    const sl = new THREE.PointLight(0xffe8d0, 7, 9, 1.8); sl.position.set(sx, 3.5, midZ); g.add(sl);
    /* trigger rect: crossing into the recess fires the achievement — but food
       shops (snack bar / sub shop) are safe to enter, no red-out there */
    if (kind !== 'food') {
      const zIn = faceZ + side * .4;                 // .4 past the wall face, into the recess
      shopZones.push({ x1: sx - 3.2, x2: sx + 3.2,
                       z1: Math.min(faceZ, zIn), z2: Math.max(faceZ, zIn) });
    }
  }
  /* shop layout with named signs; restroom occupies one slot (closed) */
  const NORTH = [[-18, 'clothes', '#e05a8a', '#8a2ae0', 'VELVET'], [-6, 'shoes', '#2ab0e0', '#2ae08a', 'STEP-IN'],
                 [6, 'food', '#e0a020', '#e05a20', 'SUB SHOP'], [18, 'clothes', '#a020e0', '#e02060', 'LUMA']];
  const SOUTH = [[-18, 'shoes', '#20c0a0', '#2060e0', 'SOLE MATES'], [-6, 'clothes', '#e06020', '#e0c020', 'THREADS'],
                 [6, 'restroom', null, null, null], [18, 'food', '#c02060', '#6020c0', 'SNACK BAR']];
  for (const [sx, kind, ca, cb, name] of NORTH) {
    if (kind === 'restroom') continue;
    shop(sx, 1, kind);
    const s = sign(name, ca, cb, 4.5, 1.2); s.position.set(sx, 5.6, 9.7); s.rotation.y = Math.PI; g.add(s);
  }
  for (const [sx, kind, ca, cb, name] of SOUTH) {
    if (kind === 'restroom') continue;
    shop(sx, -1, kind);
    const s = sign(name, ca, cb, 4.5, 1.2); s.position.set(sx, 5.6, -9.7); g.add(s);
  }
  /* closed restroom on the south wall (middle slot) — door shut, signs above */
  {
    const rx = 6;
    box(M(0x5a4a3a, { r: .7 }), 2.2, 3.4, .15, rx, 1.7, -9.95, g);          // door (closed)
    box(M(0x3a3028, { r: .6 }), 2.6, 3.8, .1, rx, 1.9, -9.9, g);            // frame
    const mSign = sign('WC', '#3060c0', '#c03060', 1.6, .7);
    mSign.position.set(rx, 4.2, -9.8); g.add(mSign);
    box(M(0x2a2a30, { r: .5 }), .1, .3, .1, rx + .8, 1.6, -9.85, g);        // handle
  }
  z.shopZones = shopZones;

  /* single animate hook (main.js calls cur.animate) */
  z.animate = (t, dt) => { animEsc(t); animNeon(t); animFountain(t, dt); };

  portal(z, -25, 0, -1, 0, 'hotel', 5, 0, -Math.PI / 2);                    // west door -> hotel
}
