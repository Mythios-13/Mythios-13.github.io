import * as THREE from 'three';
import { box, label, M } from '../util.js';
import { makeZone, solid, portal, player, getScene, getHemi } from '../world.js';
import { tileTex, mosaic, whiteTile, concreteTex, rustTex, rep } from '../tex.js';
import { unlock } from '../achievements.js';

/* Indoor pool hall with TWO visual variants sharing one set of mechanics:
   - clean:   original white tile + teal water (first visit)
   - decayed: stained concrete, flickering fluorescents, algae water, rust decals
              (shown once the player has drowned here — the pool "remembers")
   QUICK/SCENIC doors both lead to the office at different distances. */
let drownedOnce = false;                 // session-scoped: flips on first drown-death
export function build() {
  const z = makeZone('pool', { label: 'THE POOL', fog: [4, 55], bg: 0x8fa9ae,
    hemi: [0xdff2f5, 0x3d6a70, 1.0], bounds: [-15.5, 15.5, 384.5, 415.5] });
  const g = z.group;
  /* two variant sub-groups; only one visible at a time */
  const cleanG = new THREE.Group(), decayG = new THREE.Group();
  decayG.visible = false;
  g.add(cleanG); g.add(decayG);

  /* ---------- shared materials ---------- */
  const wallT = M(0xffffff, { r: .3,  map: rep(whiteTile(), 10, 2) });
  const colM  = M(0xffffff, { r: .25, map: rep(mosaic(), 1, 7) });     // columns
  const inM   = M(0xffffff, { r: .3,  map: rep(mosaic(), 8, 2) });     // basin walls
  const botM  = M(0x7fa3b8, { r: .4,  map: rep(mosaic(), 8, 5) });     // basin floor
  /* variant-specific deck + ceiling */
  const deckClean  = M(0xffffff, { r: .35, map: rep(tileTex('#d7e8ea', '#a9ccd2', 4), 15, 6) });
  const ceilClean  = M(0xffffff, { r: .4,  map: rep(tileTex('#9fc4cc', '#7fa8b0', 4), 8, 3) });
  const deckDecay  = M(0xffffff, { r: .8,  map: rep(concreteTex('#96927f', '55,50,40'), 15, 6) });
  const ceilDecay  = M(0xffffff, { r: .9,  map: rep(concreteTex('#8a877c', '45,42,35'), 8, 3) });

  /* ---------- build one variant's shell into a given group ---------- */
  function shell(grp, deckM, ceilMat) {
    /* deck floor in 4 slabs around the pool hole x[-8,8] z[-7,3] */
    box(deckM, 31, .2, 12.5, 0, -.1,  9.25, grp); box(deckM, 31, .2, 8.5, 0, -.1, -11.25, grp);
    box(deckM, 7.5, .2, 10, -11.75, -.1, -2, grp); box(deckM, 7.5, .2, 10, 11.75, -.1, -2, grp);
    box(ceilMat, 31, .2, 31, 0, 6.1, 0, grp);                        // ceiling
    /* north wall (z=-15.5) with two door gaps at x=±3 */
    const seg = (x1, x2) => { const c = (x1 + x2) / 2, l = x2 - x1;
      box(wallT, l, 6, .3, c, 3, -15.5, grp); solid(z, x1, -15.65, x2, -15.35); };
    seg(-15.5, -3.6); seg(-2.4, 2.4); seg(3.6, 15.5);
    box(wallT, 1.2, 3.8, .3, -3, 4.1, -15.5, grp); box(wallT, 1.2, 3.8, .3, 3, 4.1, -15.5, grp);
    box(wallT, 31, 6, .3, 0, 3, 15.5, grp);  solid(z, -15.5, 15.35, 15.5, 15.65);
    box(wallT, .3, 6, 31, -15.5, 3, 0, grp); solid(z, -15.65, -15.5, -15.35, 15.5);
    box(wallT, .3, 6, 31,  15.5, 3, 0, grp); solid(z, 15.35, -15.5, 15.65, 15.5);
    for (const x of [-12.5, 12.5]) for (let cz = -12; cz <= 12; cz += 8) {  // mosaic columns
      box(colM, .9, 6, .9, x, 3, cz, grp); solid(z, x - .45, cz - .45, x + .45, cz + .45); }
  }
  /* basin is identical in both variants (blue mosaic) — build once into the shared group */
  box(botM, 16, .2, 10, 0, -3.5, -2, g);
  box(inM, 16, 3.5, .15, 0, -1.7, -6.93, g); box(inM, 16, 3.5, .15, 0, -1.7, 2.93, g);
  box(inM, .15, 3.5, 10, -7.93, -1.7, -2, g); box(inM, .15, 3.5, 10, 7.93, -1.7, -2, g);
  shell(cleanG, deckClean, ceilClean);
  shell(decayG, deckDecay, ceilDecay);

  /* ---------- variant-only dressing ---------- */
  const flickers = [];                                        // decayed: fluorescents
  for (const tx of [-13.5, 13.5]) for (let tz = -12; tz <= 12; tz += 6) {
    box(M(0x555a52), .3, .1, 1.7, tx, 5.98, tz, decayG);
    const tube = box(M(0xffffff, { e: 0xf2f6ff, ei: 2.4 }), .12, .06, 1.55, tx, 5.9, tz, decayG);
    const li = new THREE.PointLight(0xeef2ff, 9, 14, 1.7); li.position.set(tx, 5.5, tz); decayG.add(li);
    if ((tx < 0 && tz === -6) || (tx > 0 && tz === 6)) flickers.push({ tube, li }); }
  const plDecay = new THREE.PointLight(0xcfeef5, 18, 40, 1.5); plDecay.position.set(0, 5, -2); decayG.add(plDecay);
  const plClean = new THREE.PointLight(0xcfeef5, 30, 40, 1.5); plClean.position.set(0, 5, -2); cleanG.add(plClean);
  /* QUICK/SCENIC signs + dark doorways (shared look, added to both) */
  for (const grp of [cleanG, decayG]) {
    label('QUICK', grp, -3, 2.6, -15.3); label('SCENIC', grp, 3, 2.6, -15.3);
    box(M(0x05070a), 1.15, 2.15, .05, -3, 1.07, -15.55, grp);
    box(M(0x05070a), 1.15, 2.15, .05,  3, 1.07, -15.55, grp); }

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
     Seamless algae base (wrap-around blobs, no tiling) + a large non-repeating
     grime overlay that drifts slowly (user request: random over-texture, keep it green).
     Gentle vertex deformation via onBeforeCompile so the surface moves like real water;
     normals recomputed analytically so light catches the swells. Drip rings stay meshes. */
  const wrapBlob = (ag, x, y, r, col) => {               // draw blob + 8 wrapped copies -> seamless
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      const gr = ag.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, r);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ag.fillStyle = gr; ag.beginPath(); ag.arc(x + ox, y + oy, r, 0, 7); ag.fill(); } };
  const alg = (() => {                                   // seamless green algae base, 512px
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const ag = c.getContext('2d');
    ag.fillStyle = '#3f7a4e'; ag.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++)
      wrapBlob(ag, Math.random() * 512, Math.random() * 512, 16 + Math.random() * 80,
        Math.random() < .5 ? 'rgba(24,62,36,.4)' : 'rgba(120,175,105,.26)');
    for (let i = 0; i < 2600; i++) {                     // fine scum speckle
      ag.fillStyle = Math.random() < .5 ? 'rgba(16,44,26,.22)' : 'rgba(150,195,120,.12)';
      ag.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 1 + Math.random() * 2); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return t; })();
  const grime = (() => {                                 // large soft overlay, alpha, NON-repeating
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const gg = c.getContext('2d');
    gg.clearRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) {                       // scum patches
      const x = Math.random() * 512, y = Math.random() * 512, r = 30 + Math.random() * 90;
      const gr = gg.createRadialGradient(x, y, 2, x, y, r);
      const greenish = Math.random() < .7;
      gr.addColorStop(0, greenish ? `rgba(30,70,40,${.25 + Math.random() * .2})`
                                  : `rgba(70,80,45,${.2 + Math.random() * .15})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      gg.fillStyle = gr; gg.beginPath(); gg.arc(x, y, r, 0, 7); gg.fill(); }
    for (let i = 0; i < 12; i++) {                       // streaks
      const x = Math.random() * 512, y = Math.random() * 300;
      const gr = gg.createLinearGradient(0, y, 0, y + 140);
      gr.addColorStop(0, 'rgba(25,60,35,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      gg.fillStyle = gr; gg.fillRect(x, y, 6 + Math.random() * 14, 90 + Math.random() * 90); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return t; })();
  /* gentle deformation shared by BOTH water variants: displace vertices +
     recompute normals in the built-in shader (keeps fog/lighting working) */
  const wUni = { uWT: { value: 0 } };
  const deformWater = mat => {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uWT = wUni.uWT;
      sh.vertexShader = 'uniform float uWT;\nvarying vec3 vWP;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.y += sin(transformed.x * 0.9 + uWT * 1.1) * 0.028
                         + cos(transformed.z * 1.3 - uWT * 0.8) * 0.022
                         + sin((transformed.x + transformed.z) * 0.5 + uWT * 0.6) * 0.018;
          vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
      sh.fragmentShader = 'uniform float uWT;\nvarying vec3 vWP;\n' + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            float e = 0.12;
            float h0 = sin(vWP.x * 0.9 + uWT * 1.1) * 0.028 + cos(vWP.z * 1.3 - uWT * 0.8) * 0.022
                     + sin((vWP.x + vWP.z) * 0.5 + uWT * 0.6) * 0.018;
            float hx = sin((vWP.x + e) * 0.9 + uWT * 1.1) * 0.028 + cos(vWP.z * 1.3 - uWT * 0.8) * 0.022
                     + sin((vWP.x + e + vWP.z) * 0.5 + uWT * 0.6) * 0.018;
            float hz = sin(vWP.x * 0.9 + uWT * 1.1) * 0.028 + cos((vWP.z + e) * 1.3 - uWT * 0.8) * 0.022
                     + sin((vWP.x + vWP.z + e) * 0.5 + uWT * 0.6) * 0.018;
            vec3 n = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
            normal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
          }`);
    };
  };
  const waterMat = M(0xa8d4a0, { r: .16, e: 0x1e4a2c, ei: .5, map: alg });
  waterMat.transparent = true; waterMat.opacity = .8;
  deformWater(waterMat);
  /* grime overlay: second transparent plane just above the surface, drifting */
  const grimeMat = new THREE.MeshBasicMaterial({ map: grime, transparent: true,
    opacity: .55, depthWrite: false });
  const grimePlane = new THREE.Mesh(new THREE.PlaneGeometry(15.9, 9.9).rotateX(-Math.PI / 2), grimeMat);
  grimePlane.position.set(0, .015, 0); grimePlane.renderOrder = 3;
  /* clean variant water: translucent teal (opacity set as property — the M() options
     object does NOT reach three's material constructor) + same deformation as decayed */
  const waterCleanMat = M(0x2e86ab, { r: .12, m: .1, e: 0x0a2e3d, ei: .35 });
  waterCleanMat.transparent = true; waterCleanMat.opacity = .45; waterCleanMat.depthWrite = false;
  deformWater(waterCleanMat);
  const waterClean = new THREE.Mesh(new THREE.PlaneGeometry(15.9, 9.9, 64, 44).rotateX(-Math.PI / 2),
    waterCleanMat);
  waterClean.position.set(0, -.3, -2); waterClean.renderOrder = 2; cleanG.add(waterClean);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(15.9, 9.9, 64, 44).rotateX(-Math.PI / 2), waterMat);
  water.position.set(0, -.3, -2); water.renderOrder = 2; decayG.add(water);
  water.add(grimePlane);   /* parented to the water mesh: drains/refills with the surface */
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
  /* the active water surface follows the visible variant */
  const activeWater = () => drownedOnce ? water : waterClean;
  z.animate = (t, dt) => {
    lastT = t;
    if (decayT >= 0) {                                 // progress the 5s decay crossfade
      decayT += dt;
      const k = Math.min(decayT / 5, 1);
      cleanG.traverse(o => { if (o.material && origOpacity.has(o.material))
        o.material.opacity = origOpacity.get(o.material) * (1 - k); });
      decayG.traverse(o => { if (o.material && origOpacity.has(o.material))
        o.material.opacity = origOpacity.get(o.material) * k; });
      const sc = getScene(), he = getHemi();            // atmosphere sours in step
      sc.fog.color.lerpColors(cClean, cDecay, k); sc.background.copy(sc.fog.color);
      sc.fog.far = 55 - 7 * k;
      he.color.lerpColors(hCleanC, hDecayC, k); he.groundColor.lerpColors(gCleanC, gDecayC, k);
      he.intensity = 1.0 - .2 * k;
      if (k >= 1) {                                    // decay complete -> settle into decayed variant
        decayT = -1; cleanG.visible = false; decayG.visible = true;
        decayG.traverse(o => { if (o.material && origOpacity.has(o.material))
          o.material.opacity = origOpacity.get(o.material); });   // restore natural opacity (water stays .8)
      }
    }
    for (const f of flickers) {                          // two dying fixtures stutter
      const on = Math.random() < .93 ? 1 : .15 + Math.random() * .3;
      f.li.intensity += (9 * on - f.li.intensity) * .5;
      f.tube.material.emissiveIntensity = 2.4 * on; }
    wUni.uWT.value = t;                                  // water deformation time
    grimeMat.map.offset.x = Math.sin(t * .03) * .02;     // grime overlay drifts slowly
    grimeMat.map.offset.y = (t * .002) % .04;
    const w = activeWater();
    if (z.drained) {                                     // water recedes below the basin floor
      if (w.position.y > -3.45) w.position.y -= dt * 1.5;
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
    water.position.y = -.3; waterClean.position.y = -.3;
    stairs.visible = false; stairs.position.y = -3.7;
    fallT = -1; drop.visible = false; nextDrop = lastT + 2.5;
    for (const r of rings) { r.t = -1; r.m.visible = false; }
  };

  /* ---- decay decals: rust patches + broken-tile holes on the long walls ---- */
  /* three distinct rust patterns cycled across decals (no repeated stamp look) */
  const decalMats = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({
    map: rep(rustTex(), 1, 1), transparent: true,
    roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  let decalI = 0;
  const decal = (w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decalMats[decalI++ % 3]);
    m.position.set(x, y, z); m.rotation.y = ry; decayG.add(m); };
  const holeCv = document.createElement('canvas'); holeCv.width = holeCv.height = 64;
  const hg = holeCv.getContext('2d');
  hg.fillStyle = 'rgba(28,26,22,.88)';
  hg.beginPath();
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, r = 17 + Math.random() * 13;
    const hx = 32 + Math.cos(a) * r, hy = 32 + Math.sin(a) * r;
    i ? hg.lineTo(hx, hy) : hg.moveTo(hx, hy); }
  hg.closePath(); hg.fill();
  const holeT = new THREE.CanvasTexture(holeCv); holeT.colorSpace = THREE.SRGBColorSpace;
  const holeMat = new THREE.MeshStandardMaterial({ map: holeT, transparent: true,
    roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const broken = (w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), holeMat);
    m.position.set(x, y, z); m.rotation.y = ry; decayG.add(m); };
  decal(2.2, 1.4, -6, .8, -15.32, 0);       decal(1.6, 1.2, 9, .7, -15.32, 0);
  decal(2.0, 1.3, -3, .8, 15.32, Math.PI);  decal(1.4, 1.1, 11, .7, 15.32, Math.PI);
  broken(.9, .9, 4, 1.6, -15.32, 0);        broken(1.1, .8, -10, 1.9, 15.32, Math.PI);
  broken(.8, .8, 13, 1.5, -15.32, 0);       broken(1.0, .9, -13, 1.2, 15.32, Math.PI);

  /* variant switching: onEnter runs every time the player enters the pool zone */
  z.onEnter = () => {
    cleanG.visible = !drownedOnce;
    decayG.visible = drownedOnce;
    /* atmosphere follows the variant too */
    const sc = getScene(), he = getHemi();
    if (drownedOnce) {                       // dimmer, sicklier light for the decayed pool
      z.fog = [4, 48]; z.bg = 0x6a7a72; z.hemi = [0xbfd4c8, 0x2a3a30, .8];
    } else {                                 // original bright clean pool
      z.fog = [4, 55]; z.bg = 0x8fa9ae; z.hemi = [0xdff2f5, 0x3d6a70, 1.0]; }
    sc.fog.near = z.fog[0]; sc.fog.far = z.fog[1];
    sc.fog.color.setHex(z.bg); sc.background.setHex(z.bg);
    he.color.setHex(z.hemi[0]); he.groundColor.setHex(z.hemi[1]); he.intensity = z.hemi[2];
  };
  /* called by main.js when the player drowns here for the first time */
  z.markDrowned = () => { drownedOnce = true; };

  /* ---- 5-second visible decay: clean pool rots in front of the player ----
     triggered when the player hits the basin floor on the FIRST visit only;
     subsequent visits/deaths just fade-reset. Each material's ORIGINAL opacity is
     captured once so the crossfade restores it exactly (no opaque-water bug). */
  let decayT = -1;
  const origOpacity = new Map();                   // material -> its natural opacity
  const captureOpacity = grp => grp.traverse(o => {
    if (o.material && !origOpacity.has(o.material)) origOpacity.set(o.material, o.material.opacity); });
  captureOpacity(cleanG); captureOpacity(decayG);
  const cClean = new THREE.Color(0x8fa9ae), cDecay = new THREE.Color(0x6a7a72);
  const hCleanC = new THREE.Color(0xdff2f5), hDecayC = new THREE.Color(0xbfd4c8);
  const gCleanC = new THREE.Color(0x3d6a70), gDecayC = new THREE.Color(0x2a3a30);
  z.decaySequence = () => {
    if (drownedOnce) return false;                 // already decayed — nothing to show
    drownedOnce = true;                            // lock state so animate() uses decayed water
    decayT = 0;
    cleanG.visible = true; decayG.visible = true;  // crossfade both shells
    decayG.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = 0; } });
    return true;
  };
  z.isDecaying = () => decayT >= 0;

  z.waterRect = [-8, 8, 393, 403];       // world coords: step in = sink + restart
}
