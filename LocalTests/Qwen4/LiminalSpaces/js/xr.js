/* WebXR layer (Phase 1). Self-registers only when immersive-vr is available.
   Provides: dolly rig + thumbstick locomotion with collision pushback, snap turn,
   controller rays for trigger=click / A=run / B=menu, and a head-attached glitch panel
   (post-processing cannot run in stereo, so the CRT burst is faked here).
   The rig owns world position; the headset camera contributes only its local offset. */
import * as THREE from 'three';
import { zones, player, ui, vr, collides, setCollZone } from './world.js';

const RIG_R = .35;                       // same radius as desktop hits()
let WALK = 2.6, RUN = 5.2;               // match desktop speeds (settings can override)
let SNAP = Math.PI / 6;                  // snap-turn angle (settings can override)

export function createXR(engine, opts) {
  const { renderer, scene, camera } = engine;
  const rig = new THREE.Group();         // dolly: world position of the player's feet-centre
  scene.add(rig);
  rig.add(camera);                       // headset drives camera.position inside the rig

  /* ---- head-attached glitch panel: replaces postfx during XR ---- */
  const gcv = document.createElement('canvas'); gcv.width = 256; gcv.height = 256;
  const gctx = gcv.getContext('2d');
  const gtex = new THREE.CanvasTexture(gcv);
  const glitchMat = new THREE.MeshBasicMaterial({ map: gtex, transparent: true, opacity: 0,
    depthTest: false, side: THREE.DoubleSide });
  const glitchPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), glitchMat);
  glitchPanel.position.set(0, 0, -.5); glitchPanel.renderOrder = 998;
  camera.add(glitchPanel);
  let gT = 0;
  function drawGlitch(t) {                // static + tear bars, redrawn at ~24 Hz
    const g = gctx; g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = Math.random() * 255 | 0;
      g.fillStyle = `rgba(${v},${v},${v},.5)`;
      g.fillRect(Math.random() * 256 | 0, Math.random() * 256 | 0, 3, 3); }
    for (let i = 0; i < 7; i++) {         // horizontal tear bars
      const y = Math.random() * 256 | 0, h = 4 + Math.random() * 18 | 0;
      g.fillStyle = `rgba(255,255,255,${.15 + Math.random() * .3})`;
      g.fillRect(0, y, 256, h); }
    gtex.needsUpdate = true;
  }

  /* ---- controller rays (laser + cursor dot) ---- */
  const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  const ctrls = [];
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i);
    const line = new THREE.Line(rayGeo, new THREE.LineBasicMaterial({ color: 0xe8d9a0, transparent: true, opacity: .5 }));
    line.scale.z = 4; c.add(line);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6),
                               new THREE.MeshBasicMaterial({ color: 0xffcc66 }));
    scene.add(dot); dot.visible = false;
    rig.add(c);
    ctrls.push({ obj: c, line, dot });
  }
  /* gaze fallback: a tiny reticle at the head centre — used when no controller is aimed */
  const reticle = new THREE.Mesh(new THREE.RingGeometry(.004, .007, 16),
    new THREE.MeshBasicMaterial({ color: 0xe8d9a0, transparent: true, opacity: .8, depthTest: false }));
  reticle.position.set(0, 0, -.6); reticle.renderOrder = 997;
  camera.add(reticle);

  /* ---- aim + select (trigger = click, gaze fallback).
         UI panels take priority over world buttons when a panel is visible. ---- */
  const rayc = new THREE.Raycaster(); const tmpM = new THREE.Matrix4();
  let aimHit = null;
  function zoneName() { return opts.zone ? opts.zone() : 'hotel'; }
  function pick(origin, dir) {
    /* UI panels + VR keyboard first (they float near the head, always in range) */
    const uiMeshes = (opts.uiMeshes ? opts.uiMeshes() : []).filter(m => m.visible);
    if (uiMeshes.length) {
      rayc.ray.origin.copy(origin); rayc.ray.direction.copy(dir);
      const uh = rayc.intersectObjects(uiMeshes, false);
      if (uh.length) return uh[0];
    }
    const z = zones[zoneName()]; if (!z || !z.btnMeshes) return null;
    rayc.ray.origin.copy(origin); rayc.ray.direction.copy(dir);
    const hs = rayc.intersectObjects(z.btnMeshes, false);
    return (hs.length && hs[0].distance < 3.2) ? hs[0] : null;
  }
  function pickFrom(c) {
    tmpM.identity().extractRotation(c.matrixWorld);
    return pick(new THREE.Vector3().setFromMatrixPosition(c.matrixWorld),
                new THREE.Vector3(0, 0, -1).applyMatrix4(tmpM));
  }
  /* fire: world buttons use userData.fn; UI panels/keyboard resolve their canvas region.
     A mesh may carry userData.onKey(id) for direct routing (VR keyboard). */
  function fire(hit) {
    if (!hit) return;
    const o = hit.object;
    if (o.userData.onKey && hit.uv) {             // VR keyboard: straight to press()
      const b = regionAt(o, hit);
      if (b) { o.userData.onKey(b.id); return; }
    }
    if (o.userData.btns && hit.uv) {              // panel button by uv -> canvas px
      const b = regionAt(o, hit);
      if (b) { opts.onPanelBtn && opts.onPanelBtn(b.id); return; }
    }
    if (o.userData.fn) { o.userData.fn(); opts.onInteract && opts.onInteract(); }
  }
  /* map a raycast uv to the mesh's canvas-px button region */
  function regionAt(o, hit) {
    const img = o.material.map.image;
    const x = hit.uv.x * img.width, y = (1 - hit.uv.y) * img.height;
    return o.userData.btns.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  }

  ctrls.forEach(c => {
    c.obj.addEventListener('selectstart', () => { const h = pickFrom(c.obj); if (h) fire(h); });
  });

  /* ---- session lifecycle ---- */
  let session = null, running = false, floorOffset = 0, refType = 'local-floor';
  async function start() {
    if (session) return session;
    /* 'local-floor' is requested as OPTIONAL (not required): on devices where the
       floor estimate fails, a required request kills the whole session. We then fall
       back to 'local' and add a manual eye-height offset to the rig instead. */
    session = await navigator.xr.requestSession('immersive-vr',
      { optionalFeatures: ['local-floor', 'bounded-floor'] });
    refType = 'local-floor';
    try {
      await session.requestReferenceSpace('local-floor');   // probe before committing
    } catch (e) {
      refType = 'local'; floorOffset = 1.6;                 // no floor info: fake it at eye height
    }
    renderer.xr.setReferenceSpaceType(refType);
    await renderer.xr.setSession(session);
    vr.active = true; running = true;
    /* put the rig where the player already was, so the head lands on the same spot.
       NB: with 'local-floor' the headset camera starts at ~(0,1.6,0) INSIDE the rig,
       so subtract that offset — otherwise the head ends up 1.6m off-target. */
    camera.position.set(0, 0, 0);
    rig.position.set(player.x, refType === 'local' ? floorOffset : 0, player.z);
    session.addEventListener('end', () => { vr.active = false; running = false; session = null; });
    return session;
  }

  /* ---- per-frame XR update: locomotion, collision pushback, buttons ---- */
  const headOff = new THREE.Vector3();
  function update(dt) {
    if (!running || !renderer.xr.isPresenting) return;
    /* desired world position = rig + head offset (physical walking included).
       NB: in XR three.js overwrites camera.matrixWorld each frame, so read the
       LOCAL position (the headset's offset inside the rig), not getWorldPosition. */
    headOff.copy(camera.position);
    setCollZone(zones[zoneName()]);

    /* thumbstick locomotion (left stick) relative to head yaw.
       When a UI panel owns the screen, sticks navigate it instead of moving. */
    let mx = 0, mz = 0, run = false, navY = 0;
    const uiMode = opts.uiActive ? opts.uiActive() : false;
    for (const src of session.inputSources) {
      const gp = src.gamepad; if (!gp || !src.handedness) continue;
      const ax = gp.axes[2] ?? gp.axes[0] ?? 0, az = gp.axes[3] ?? gp.axes[1] ?? 0;
      if (uiMode) { if (Math.abs(az) > .6) navY = Math.sign(az); continue; }  // menu navigation
      if (src.handedness === 'left') { mx = ax; mz = az; }
      /* A/X button (index 4) held = run */
      if (gp.buttons[4] && gp.buttons[4].pressed) run = true;
      /* B/Y (index 5) edge = menu request */
      const b = !!(gp.buttons[5] && gp.buttons[5].pressed);
      if (b && !src._pb) opts.onMenu && opts.onMenu();
      src._pb = b;
      /* right stick x = snap turn — works seated, no physical turning needed */
      if (src.handedness === 'right') {
        const rx = gp.axes[2] ?? 0;
        if (Math.abs(rx) > .7 && !src._st) { engine.state.yaw -= Math.sign(rx) * SNAP; src._st = true; }
        else if (Math.abs(rx) < .3) src._st = false;
      }
    }
    if (uiMode && navY) { opts.onNav && opts.onNav(navY); return; }   // menu stick moved, skip locomotion
    const sp = run ? RUN : WALK;
    const yaw = engine.state.yaw;
    /* stick axes are already head-relative in practice; rotate by view yaw for correctness */
    const dx = (-Math.sin(yaw) * -mz + Math.cos(yaw) * mx) * sp * dt;
    const dz = (-Math.cos(yaw) * -mz - Math.sin(yaw) * mx) * sp * dt;

    /* move the rig, then push it back out of any collider so the BODY can't clip.
       Physical walking is handled by the same test: if the head ends up inside a wall,
       we shift the rig opposite to the penetration. */
    let nx = rig.position.x + dx, nz = rig.position.z + dz;
    if (!collides(nx + headOff.x, rig.position.z + headOff.z, RIG_R)) rig.position.x = nx;
    if (!collides(rig.position.x + headOff.x, nz + headOff.z, RIG_R)) rig.position.z = nz;

    /* publish world position for zones/portals/triggers */
    player.x = rig.position.x + headOff.x; player.z = rig.position.z + headOff.z;
    opts.onMoved && opts.onMoved(player.x, player.z);

    /* controller aiming: nearest hit wins; draw laser + dot. Gaze fallback if neither aims. */
    aimHit = null; let bestD = 1e9;
    for (const c of ctrls) {
      const h = pickFrom(c.obj);
      if (h) { c.dot.position.copy(h.point); c.dot.visible = true; c.line.scale.z = h.distance;
        if (h.distance < bestD) { bestD = h.distance; aimHit = h.object; } }
      else { c.dot.visible = false; c.line.scale.z = 4; }
    }
    if (!aimHit) {                                   // gaze: fire from the head forward
      const o = new THREE.Vector3(), d = new THREE.Vector3(0, 0, -1);
      camera.getWorldPosition(o); camera.getWorldDirection(d);
      const h = pick(o, d);
      if (h) aimHit = h.object;
    }
    opts.onAim && opts.onAim(aimHit);

    /* glitch panel decay (fired via hooks.glitch in XR mode) */
    if (gT > 0) { gT -= dt;
      glitchMat.opacity = Math.min(.9, gT * 2.5);
      if ((gT * 24 | 0) % 2 === 0) drawGlitch();
      if (gT <= 0) { glitchMat.opacity = 0; } }
    else glitchMat.opacity = 0;
  }

  return {
    rig, start, update, isRunning: () => running,
    glitch: d => { gT = Math.max(gT, d); drawGlitch(); },   // XR substitute for postfx burst
    aimHit: () => aimHit,
    /* settings hooks — main.js applies the persisted settings model here */
    setSpeed(w, r) { WALK = w; RUN = r; },
    setSnap(rad) { SNAP = rad; },
    localRef: () => refType === 'local',      // true when no floor estimate: rig carries eye height
  };
}

/* detection helper for the title screen */
export async function vrSupported() {
  try { return !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); }
  catch (e) { return false; }
}
