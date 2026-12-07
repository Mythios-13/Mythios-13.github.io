import * as THREE from 'three';
import { box, label, M } from '../util.js';
import { makeZone, solid, portal, hooks, player, gfx } from '../world.js';
import { wallpaper, carpetTex, rep } from '../tex.js';
import { unlock } from '../achievements.js';

const SPAWN = { tx: 5, tz: 0, tyaw: -Math.PI / 2 };   // world coords, facing the pool exit

/* Long hotel corridor. East door -> the pool (yellow sign; first pass fakes you out).
   West door -> metaexit: white, red, jerky-blink, then it opens onto the outside. */
export function build() {
  const z = makeZone('hotel', { label: 'HOTEL — FLOOR 3', fog: [2, 26], bg: 0x140d08,
    hemi: [0x6a4e32, 0x1a0f08, .5], bounds: [-3, 61, -4.5, 2.2] });   // z extended for trapped room
  const g = z.group;
  const wallMat = M(0xffffff, { r: .85, map: rep(wallpaper(), 31.5, 1.4) });
  const endMat  = M(0xffffff, { r: .85, map: rep(wallpaper(), 1.4, 1.4) });
  const carpet  = M(0xffffff, { r: 1, map: rep(carpetTex('#5a1e1e'), 31, 2) });
  const ceil = M(0xcfc6ae), wood = M(0x3f2a18, { r: .6 });
  z.btnMeshes = [];                     // interactive meshes (aim/click system); pushed below
  box(carpet, 63, .2, 3.6, 28.5, -.1, 0, g); box(ceil, 63, .2, 3.6, 28.5, 2.9, 0, g);
  /* south wall gets a gap for the shortcut door at x=4 */
  const segW = (x1, x2) => { const l = x2 - x1, c = (x1 + x2) / 2;
    box(M(0xffffff, { r: .85, map: rep(wallpaper(), l * .5, 1.4) }), l, 2.8, .2, c, 1.4, 1.6, g);
    solid(z, x1, 1.5, x2, 1.7); };
  segW(-3, 3.53); segW(4.47, 20.95); segW(21.95, 60);   // gap at x 20.95..21.95 = infinite door
  box(M(0xffffff, { r: .85, map: rep(wallpaper(), .47, .38) }), .94, .75, .2, 4, 2.425, 1.6, g); // lintel (shortcut)
  box(M(0xffffff, { r: .85, map: rep(wallpaper(), .5, .38) }), 1.0, .75, .2, 21.45, 2.425, 1.6, g); // lintel (infinite)
  /* north wall (z=-1.6) gets a gap for the trapped-room door at x=11.76 */
  {
    const segN = (x1, x2) => { const l = x2 - x1, c = (x1 + x2) / 2;
      box(M(0xffffff, { r: .85, map: rep(wallpaper(), l * .5, 1.4) }), l, 2.8, .2, c, 1.4, -1.6, g);
      solid(z, x1, -1.7, x2, -1.5); };
    /* gap widened to 1.4 (was 0.94): player radius 0.35 inflates each wall, so a
       0.94 gap left only a 0.24m free band — impossible to walk through cleanly */
    segN(0, 11.06); segN(12.46, 60);
    box(M(0xffffff, { r: .85, map: rep(wallpaper(), .7, .38) }), 1.4, .75, .2, 11.76, 2.425, -1.6, g); // lintel
  }

  /* ---- trapped room (hotel spec v2): a guest door with a GREEN light on the NORTH
         wall (z=-1.6). Click it -> opens into a small room; entering = red-out death +
         WRONG ROOM. Door slams shut after the death; repeatable forever. ---- */
  const TRX = 11.76;                                   // door centre x (spec trigger_5)
  const DOOR_W = 1.4;                                  // matches the widened wall gap
  const trapDoor = new THREE.Group(); trapDoor.position.set(TRX - DOOR_W / 2, 0, -1.47); g.add(trapDoor);
  const trapPanel = box(wood, DOOR_W, 2.05, .08, DOOR_W / 2, 1.02, 0, trapDoor); // panel (clickable), hinged at left edge
  const trapLight = box(M(0x33ff66, { e: 0x33ff66, ei: 2.2 }), .16, .28, .06, TRX, 2.05, -1.5, g); // GREEN light
  /* the room behind the north wall: floor, walls, ceiling, dim light (z -1.7..-4.1) */
  const rCarpet = M(0xffffff, { r: 1, map: rep(carpetTex('#4a2a2a'), 2, 2) });
  const rWall   = M(0xffffff, { r: .85, map: rep(wallpaper(), 2, 1.4) });
  box(rCarpet, 2.4, .2, 2.4, TRX, -.1, -2.9, g);       // room floor
  box(M(0xcfc6ae), 2.4, .2, 2.4, TRX, 2.9, -2.9, g);   // room ceiling
  box(rWall, 2.4, 2.8, .2, TRX, 1.4, -4.0, g);         // back wall
  box(rWall, .2, 2.8, 2.4, TRX - 1.1, 1.4, -2.9, g);   // left wall
  box(rWall, .2, 2.8, 2.4, TRX + 1.1, 1.4, -2.9, g);   // right wall
  solid(z, TRX - 1.2, -4.1, TRX + 1.2, -3.9);          // collide back wall
  solid(z, TRX - 1.2, -4.1, TRX - 1.0, -1.7);          // collide left wall
  solid(z, TRX + 1.0, -4.1, TRX + 1.2, -1.7);          // collide right wall
  const rLight = new THREE.PointLight(0xffcf9a, 5, 6, 1.8); rLight.position.set(TRX, 2.4, -2.9); g.add(rLight);
  /* trap rect covers the WHOLE room floor (from the doorway inward) — touching any of it kills.
     Room interior spans z -1.7 (doorway) to -4.1 (back wall), x TRX±1.1. Zone off [0,0]. */
  z.trapRoom = { x1: TRX - 1.1, x2: TRX + 1.1, z1: -4.1, z2: -1.7 };
  let trapDoorOpen = false;
  /* collider seals the doorway while closed. Kept permanently in the array and toggled
     via .active (hits() skips inactive colliders) — no add/remove race conditions. */
  const trapCol = { x1: TRX - DOOR_W / 2, z1: -1.7, x2: TRX + DOOR_W / 2, z2: -1.4, active: true };
  z.colliders.push(trapCol);
  /* SINGLE source of truth: setOpen flips both the visual state AND the collider.
     The click handler MUST go through setOpen (not set trapDoorOpen directly) or the
     blocker never deactivates and the doorway stays sealed. */
  const setOpenTrap = v => { trapDoorOpen = v; trapCol.active = !v; };
  /* clickable on the DOOR panel itself (and the light); opens on click */
  const openTrap = () => setOpenTrap(true);
  trapPanel.userData = { label: 'ROOM', fn: openTrap };
  trapLight.userData = { label: 'ROOM', fn: openTrap };
  z.btnMeshes.push(trapPanel, trapLight);
  /* expose for animate + reset */
  z._trap = { get open() { return trapDoorOpen; }, setOpen: setOpenTrap, door: trapDoor };
  let doorPivot = null, scMesh = null, glowPanel = null;
  for (let x = 4; x < 58; x += 5) { const s = ((x / 5) % 2 < 1) ? 1 : -1;  // guest doors + sconces
    if (x === 4) {                                        // shortcut door: hinged, opens on 3rd light press
      doorPivot = new THREE.Group(); doorPivot.position.set(3.53, 0, 1.47); g.add(doorPivot);
      box(wood, .94, 2.05, .08, .47, 1.02, 0, doorPivot);
      /* glow panel behind the door: hidden while shut (looks like wall), revealed when open */
      glowPanel = box(M(0x9fd8e0, { e: 0x2e86ab, ei: 1.1 }), .9, 2, .04, 4, 1.02, 1.66, g);
      glowPanel.visible = false;
      scMesh = box(M(0xffd9a0, { e: 0xff9d4d, ei: 2.2 }), .16, .28, .06, x, 2.05, s * 1.5, g);
    } else {
      box(wood, .94, 2.05, .08, x, 1.02, s * 1.47, g);
      box(M(0xffd9a0, { e: 0xff9d4d, ei: 2.2 }), .16, .28, .06, x, 2.05, s * 1.5, g); } }
  /* both ends are doorways: side segments + lintel */
  const endWall = (x, mat) => { box(mat, .2, 2.8, .9, x, 1.4,  1.05, g); box(mat, .2, 2.8, .9, x, 1.4, -1.05, g);
    box(mat, .2, .7, 1.2, x, 2.45, 0, g);
    solid(z, x - .1,  .6, x + .1,  1.7); solid(z, x - .1, -1.7, x + .1, -.6); };
  endWall(60, endMat); endWall(0, endMat);

  /* ---- exit signs: the corridor's only dialogue ---- */
  const signMat = hex => M(0x111111, { e: hex, ei: 2.2 });
  const poolSign = signMat(0xffcc00);          // yellow = not yet
  const metaSign = signMat(0xffffff);          // white -> red -> blink -> green
  const mkSign = (mat, x, ry, lx) => { box(mat, .06, .26, .6, x, 2.45, 0, g);
    const l = label('EXIT', g, lx, 2.45, 0, '#141414'); l.rotation.y = ry; };
  mkSign(poolSign, 59.86, -Math.PI / 2, 59.8);   // faces down-corridor
  mkSign(metaSign,  0.14,  Math.PI / 2,  0.2);   // faces down-corridor

  let poolPasses = 0, metaPasses = 0;
  /* Shortcut door cycle. Each 3 presses of the light advances the destination:
     stage 0 = closed (amber) -> 3 presses open to POOL (green)
     stage 1 -> 3 more presses switch to OFFICE (blue)
     stage 2 -> 3 more presses switch to MALL (red)
     stage 3 -> 3 more presses CLOSE it for good (achievement "SHORTCUT CLOSED")
     Once closed the light is dead and clicking does nothing. */
  const STAGES = [
    { col: 0x33ff66, dest: 'pool',   tx: 0,    tz: 412.5 },   // world coords
    { col: 0x3388ff, dest: 'office', tx: 400,  tz: 400 },
    { col: 0xff3344, dest: 'mall',   tx: 378,  tz: 0 },
  ];
  let stage = 0, lightPresses = 0, doorOpen = false, doorT = -1, lightFlash = 0, dead = false, closing = false;
  scMesh.userData = { label: 'LIGHT', fn: () => {
    if (dead) return;                               // dead light does nothing
    lightPresses++; lightFlash = 1;
    if (lightPresses < 3) return;
    lightPresses = 0;
    if (stage < 3) {                                // advance destination (door stays open once opened)
      stage++;
      if (stage === 1) { doorOpen = true; doorT = 0; glowPanel.visible = true; unlock('shortcut'); }
      scMesh.material.emissive.setHex(STAGES[stage - 1].col);
    } else {                                        // stage 3 -> animate shut, then dead for good
      doorOpen = false; closing = true; doorT = 0; glowPanel.visible = false;
      scMesh.material.emissive.setHex(0x111111); scMesh.material.emissiveIntensity = .3;
      unlock('shutdoor'); }
    } };
  z.btnMeshes.push(scMesh);         // shortcut light (registration lost in v0.18, restored here)
  z.reset = () => {                                     // drowning wipes exit progress
    poolPasses = 0; metaPasses = 0;
    poolSign.emissive.setHex(0xffcc00); poolSign.emissiveIntensity = 2.2;
    metaSign.emissive.setHex(0xffffff); metaSign.emissiveIntensity = 2.2;
    z._trap.setOpen(false);                             // trapped-room door slams shut on death
  };
  z.animate = (t, dt) => {
    if (lightFlash > 0) { lightFlash -= dt * 2;              // press feedback flash
      scMesh.material.emissiveIntensity = 2.2 + Math.max(lightFlash, 0) * 3; }
    else if (!dead && stage === 0 && !doorOpen) {            // idle hint: jerky stepped blink
      const s = Math.floor(t * 6);
      const h = (Math.sin(s * 12.9898) * 43758.5453) % 1;
      scMesh.material.emissiveIntensity = (h < 0 ? -h : h) > .4 ? 2.4 : .15;
    } else if (!dead) { scMesh.material.emissiveIntensity = 2.2; }
    if (doorT >= 0) {                                        // swing open, or back shut when closing
      doorT += dt;
      const target = closing ? 0 : 1.75;
      doorPivot.rotation.y += (target - doorPivot.rotation.y) * Math.min(1, dt * 6);
      if (Math.abs(doorPivot.rotation.y - target) < .01) {
        doorPivot.rotation.y = target; doorT = -1;
        if (closing) { closing = false; dead = true; } } }   // fully shut -> permanently dead
    /* trapped-room door swing: eases open on click (~0.5s), SLAMS shut after death (faster) */
    const T = z._trap;
    const tgt = T.open ? 1.6 : 0;
    const rate = T.open ? 6 : 11;                          // closing is snappier than opening
    T.door.rotation.y += (tgt - T.door.rotation.y) * Math.min(1, dt * rate);
    /* infinite door: swing open on click + orange blinker above */
    infDoor.rotation.y += ((infOpen ? 1.6 : 0) - infDoor.rotation.y) * Math.min(1, dt * 6);
    infLight.material.emissiveIntensity = (Math.floor(t * 2.5) % 2 === 0) ? 2.4 : .12;
    /* run the mirror pass only when the player is close enough to look through it */
    if (infOpen && Math.abs(player.x - IDX) < 6 && Math.abs(player.z - 1.6) < 6)
      z.mirrorPass();
    if (metaPasses === 2) {                                  // jerky stepped blink between passes 3 and 4
      const s = Math.floor(t * 7);
      const h = (Math.sin(s * 12.9898) * 43758.5453) % 1;
      metaSign.emissiveIntensity = (h < 0 ? -h : h) > .35 ? 2.4 : .08;
    } else metaSign.emissiveIntensity = 2.2;
  };

  const l1 = new THREE.PointLight(0xffb877, 14, 16, 1.6); l1.position.set(15, 2.4, 0); g.add(l1);
  const l2 = l1.clone(); l2.position.x = 45; g.add(l2);

  /* ---- INFINITE DOOR (hotel-2 spec): silver door + orange blinking light on the south
     wall at x=21.45. Click -> swings open (~0.5s) revealing "the exact same corridor"
     (a stub built from identical materials). Crossing the threshold = heavy CRT glitch
     + instant teleport to spawn. 3 passes -> INFINITE LOOP achievement. ---- */
  const IDX = 21.45, IDW = 1.0;
  const infDoor = new THREE.Group(); infDoor.position.set(IDX - IDW / 2, 0, 1.47); g.add(infDoor);
  const silver = M(0xc3cad2, { r: .3, m: .85 });
  const infPanel = box(silver, IDW, 2.05, .08, IDW / 2, 1.02, 0, infDoor);   // hinged at left edge
  box(M(0x777e88, { r: .35, m: .9 }), .05, .16, .16, IDW - .13, 1.02, -.1, infPanel.parent); // handle
  const infLight = box(M(0xff8822, { e: 0xff8822, ei: 2.2 }), .16, .28, .06, IDX, 2.05, 1.5, g);
  /* MIRROR-CORRIDOR technique (three.js render-target portal): instead of rebuilding a
     fake corridor, a virtual camera sits at the WEST end of the REAL corridor looking
     east and renders it into a texture; that texture is shown on a plane filling the
     stub's far wall. Result: pixel-perfect "same corridor" — same lights, same length,
     same doors — for ~1 extra scene render, only while you stand near the open door.
     The stub itself (z 1.7..4.3) is hidden during the mirror pass so it can't
     appear in its own reflection. */
  /* HalfFloat like the main pipeline (dark corridor -> no banding); aspect matches the plane */
  const mrt = new THREE.WebGLRenderTarget(640, 527, { type: THREE.HalfFloatType });
  const vcam = new THREE.PerspectiveCamera(72, 640 / 527, .05, 80);
  vcam.position.set(.6, 1.62, 0);                             // west end, eye height
  vcam.rotation.order = 'YXZ'; vcam.rotation.y = -Math.PI / 2; // looking east (+x)
  const stubParts = [];                                       // hidden while the mirror renders
  stubParts.push(box(M(0xffffff, { r: 1, map: rep(carpetTex('#5a1e1e'), 1.7, 1.3) }),
                     3.4, .2, 2.6, IDX, -.1, 3.0, g));        // stub floor (z 1.7..4.3)
  stubParts.push(box(M(0xcfc6ae), 3.4, .2, 2.6, IDX, 2.9, 3.0, g));          // ceiling
  const iWall = M(0xffffff, { r: .85, map: rep(wallpaper(), 1.3, 1.4) });
  stubParts.push(box(iWall, .2, 2.8, 2.6, IDX - 1.7, 1.4, 3.0, g));          // side walls
  stubParts.push(box(iWall, .2, 2.8, 2.6, IDX + 1.7, 1.4, 3.0, g));
  /* the mirror itself: unlit plane on the stub's far wall showing the real corridor */
  const mirrorPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8),
                                     new THREE.MeshBasicMaterial({ map: mrt.texture }));
  mirrorPlane.position.set(IDX, 1.4, 4.29); mirrorPlane.rotation.y = Math.PI;   // faces back down the stub
  g.add(mirrorPlane);

  /* mirror pass: hide stub, render real corridor from vcam into mrt, restore */
  z.mirrorPass = () => {
    /* hide the stub, the mirror plane AND the silver door itself — an open door would
       otherwise stand in the reflected corridor and give the illusion away */
    const hidden = stubParts.concat(mirrorPlane, infDoor);
    hidden.forEach(m => { m.visible = false; });
    const prev = gfx.renderer.getRenderTarget();
    gfx.renderer.setRenderTarget(mrt);
    gfx.renderer.render(gfx.scene, vcam);
    gfx.renderer.setRenderTarget(prev);
    hidden.forEach(m => { m.visible = true; }); };
  /* doorway sealed while closed — same toggle pattern as the trapped-room door */
  const infCol = { x1: IDX - IDW / 2, z1: 1.5, x2: IDX + IDW / 2, z2: 1.7, active: true };
  z.colliders.push(infCol);
  let infOpen = false;
  const setInfOpen = v => { infOpen = v; infCol.active = !v; };
  const openInf = () => setInfOpen(true);
  infPanel.userData = { label: 'DOOR', fn: openInf };
  infLight.userData = { label: 'DOOR', fn: openInf };
  z.btnMeshes.push(infPanel, infLight);
  let infPasses = 0;
  portal(z, IDX, 1.6, 0, 1, 'hotel', 0, 0, 0, IDW, () => {
    setInfOpen(false);                             // door shuts behind you as you're teleported
    hooks.glitch && hooks.glitch(.9);              // heavy CRT burst covers the cut
    if (++infPasses >= 3) unlock('infloop');       // 3rd pass -> INFINITE LOOP
    return { tx: SPAWN.tx, tz: SPAWN.tz, tyaw: SPAWN.tyaw, instant: true };
  });

  /* east door: first crossing is a fake-out — respawn facing this same door */
  portal(z, 60, 0, 1, 0, 'pool', 0, 12.5, 0, 1.2, () => {
    if (poolPasses++ === 0) { poolSign.emissive.setHex(0x33ff66); return SPAWN; }
    return { tx: 0, tz: 412.5, tyaw: 0 };       // world coords inside the pool
  });
  /* west door: three respawns, then it lets you leave */
  portal(z, 0, 0, -1, 0, 'outside', 2, 0, Math.PI / 2, 1.2, () => {
    const n = metaPasses++;
    if (n < 3) { if (n === 0) metaSign.emissive.setHex(0xff2222); return SPAWN; }
    metaSign.emissive.setHex(0x33ff66);         // open
    return { tx: -298, tz: 0, tyaw: Math.PI / 2 };
  });
  /* shortcut door: routes to whichever stage is active; dead once closed */
  portal(z, 4, 1.5, 0, 1, 'pool', 0, 12.5, 0, .9,
         () => {
           if (!doorOpen || dead) return false;
           const s = STAGES[stage - 1];
           return { tx: s.tx, tz: s.tz, tyaw: 0 };
         });
}
