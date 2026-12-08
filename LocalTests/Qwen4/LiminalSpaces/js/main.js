/* Entry point: wires engine + postfx + zones together, owns the player. */
import * as THREE from 'three';
import { createEngine } from './engine.js';
import { createPostFX } from './postfx.js';
import { createXR, vrSupported } from './xr.js';
import { createVRUI } from './ui/vrui.js';
import { createVRKeyboard } from './ui/vrkbd.js';
import { vrKeyboard } from './terminal.js';
import { SEED } from './prng.js';
import { zones, portals, bindScene, player, ui, hooks, gfx, vr } from './world.js';
import { unlock, render as renderAch, vrToast } from './achievements.js';
import { build as buildHotel }  from './zones/hotel.js';
import { build as buildPool }   from './zones/pool.js';
import { build as buildOffice } from './zones/office.js';
import { build as buildMall }   from './zones/mall.js';
import { build as buildOutside } from './zones/outside.js';

const engine = createEngine();
bindScene(engine.scene, engine.hemi);    // zones register into this scene
Object.assign(gfx, { renderer: engine.renderer, scene: engine.scene, camera: engine.camera });
buildHotel(); buildPool(); buildOffice(); buildMall(); buildOutside();
const fx = createPostFX(engine);
let aimHit = null;                                    // declared early: the XR callbacks close over it

/* ---------- VR wiring ----------
   NB: createVRUI calls onSettings SYNCHRONOUSLY at boot to apply persisted settings,
   so `xr` and `heightOverride` must be declared BEFORE vrUI is created (TDZ!). */
let heightOverride = 1.62;                          // from settings; shifts rig Y so head lands at it
let xr = null;
const vrUI = createVRUI(engine, {
  subtitle: () => `seed ${SEED} — non-euclidean interiors`,
  onSettings: s => {                                // apply persisted settings
    if (xr) { xr.setSpeed(s.speed, s.speed * 2); xr.setSnap(s.snapDeg * Math.PI / 180); }
    heightOverride = s.height;                      // eye-height offset applied in the XR branch
  },
});
/* achievements route to the 3D toast while a VR session is live */
vrToast.fn = name => { if (vr.active) vrUI.toast(name); };

/* VR keyboard (Phase 3): terminal.js routes here while a session is live.
   The office terminal passes its own onMatrix/onPassword through vrKeyboard.fn,
   so we just forward them — no hooks indirection needed. */
const vrKbd = createVRKeyboard(engine.camera);
vkWire();
function vkWire() {
  vrKeyboard.fn = opts => {                      // opts = {onSubmit(who), onCancel}
    vrKbd.show({ onSubmit: who => opts.onSubmit(who), onCancel: () => opts.onCancel && opts.onCancel() });
  };
}

/* ---------- XR: rig + thumbstick locomotion + controller rays ---------- */
xr = createXR(engine, {
  onInteract: () => hudSet(),
  onAim: h => { aimHit = h; },
  onMoved: (x, z) => { px = x; pz = z; },          // keep portal/trigger logic in sync
  onMenu: () => vrUI.toggleMenu(),                  // B/Y: pause menu <-> resume
  onNav: d => vrUI.nav(d),                          // stick up/down moves menu selection
  onPanelBtn: id => vrUI.panelButton(id),           // trigger on a 3D panel button
  uiActive: () => vrUI.active() || vrKbd.isOpen(),  // sticks/locomotion pause while typing
  uiMeshes: () => vrUI.meshes().concat(vrKbd.isOpen() ? [vrKbd.mesh] : []),  // panels + keyboard take raycast priority
  zone: () => cur ? cur.name : 'hotel',             // which zone's buttons are live
});
hooks.glitchXR = d => xr.glitch(d);
vrSupported().then(ok => {
  const b = document.getElementById('vrbtn');
  if (b) { b.style.display = ok ? 'inline-block' : 'none';
    if (ok) b.addEventListener('click', async e => {
      /* stopPropagation: the overlay's click handler would otherwise fire FIRST
         (bubbling) and grab pointer lock — on Quest that can kill the XR session
         before it presents. VR must start from a clean, unlocked page. */
      e.stopPropagation();
      if (document.pointerLockElement) document.exitPointerLock();
      try { await xr.start(); overlay.style.display = 'none';
        vrUI.showTitle();                            // floating 3D title screen in-headset
      }
      catch (err) { console.warn('XR start failed', err); alert('VR start failed: ' + err.message); } }); }
});
/* session can also end from the headset system menu — keep DOM in sync */
document.addEventListener('visibilitychange', () => {
  if (!document.visibilityState && vr.active) overlay.style.display = 'flex'; });

/* fade sphere: camera-attached black sphere — works in VR where DOM #fade is invisible.
   Desktop keeps using the CSS div (cheaper, already tuned); XR uses this. */
const fadeSphere = new THREE.Mesh(
  new THREE.SphereGeometry(.4, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide,
    transparent: true, opacity: 0, depthTest: false }));
fadeSphere.renderOrder = 999; fadeSphere.visible = false;
engine.camera.add(fadeSphere);
/* debug: black screen in VR? open with ?xrdebug=1 to read live state */
if (location.search.includes('xrdebug')) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:4px;left:4px;z-index:99;color:#0f0;font:12px monospace;'
    + 'background:#000a;padding:6px;white-space:pre;pointer-events:none';
  document.body.appendChild(d);
  setInterval(() => { d.textContent =
    `vr.active=${vr.active} presenting=${engine.renderer.xr.isPresenting}\n` +
    `rig=(${xr.rig.position.x.toFixed(1)},${xr.rig.position.y.toFixed(1)},${xr.rig.position.z.toFixed(1)}) ` +
    `head=(${engine.camera.position.x.toFixed(2)},${engine.camera.position.y.toFixed(2)})\n` +
    `px=${px.toFixed(1)} pz=${pz.toFixed(1)} zone=${cur ? cur.name : '-'} ` +
    `vis=${cur ? cur.group.visible : '-'} fadeOp=${fadeSphere.material.opacity.toFixed(2)}`; }, 250);
}
let fsT = -1;                                        // >=0 while a sphere fade is running
function sphereFade(to, dur) { fsT = 0; fadeSphere.userData.to = to; fadeSphere.userData.dur = dur;
  fadeSphere.visible = true; }
function tickSphereFade(dt) {
  if (fsT < 0) return;
  fsT += dt;
  const k = Math.min(1, fsT / fadeSphere.userData.dur);
  fadeSphere.material.opacity = fadeSphere.userData.to * k;
  if (k >= 1) { fsT = -1; if (fadeSphere.userData.to === 0) fadeSphere.visible = false; } }

/* ---------- DOM ---------- */
const hud = document.getElementById('hud'), fade = document.getElementById('fade');
const overlay = document.getElementById('overlay'), cross = document.getElementById('cross');
overlay.addEventListener('click', e => {
  if (e.target.id === 'vrbtn') return;      // VR button handles its own click — never pointer-lock
  engine.lock(); });
document.addEventListener('pointerlockchange', () => {
  const L = engine.state.locked;
  if (!L && ui.open) return;               // terminal owns the screen — no menu flash
  overlay.style.display = L ? 'none' : 'flex';
  cross.style.display = L ? 'block' : 'none';
  if (!L) renderAch(); });                 // ESC menu shows the achievement list
addEventListener('keydown', e => {
  if (vr.active) return;                    // headset owns input while presenting
  if (e.code === 'KeyC' && !ui.open) { fx.cycle(); hudSet(); }
  // Enter on the title screen starts the game (same as clicking it) — never while in VR
  if (e.code === 'Enter' && !vr.active && !engine.state.locked && !ui.open) engine.lock();
  // T swaps the WASD / arrow-key roles (walk<->look)
  if (e.code === 'KeyT' && engine.state.locked && !ui.open) {
    engine.state.swap = !engine.state.swap; hudSet(); }
  // E acts as a click for buttons/triggers (same as mouse)
  if (e.code === 'KeyE' && engine.state.locked && !ui.open && aimHit) { aimHit.userData.fn(); hudSet(); }
});

/* ---------- player ---------- */
let px = 5, pz = 0, vx = 0, vz = 0, bob = 0, cur = null;
const R = .35, EYE = 1.62;

function hits(x, z) { for (const c of cur.colliders) {
  if (c.active === false) continue;                    // toggleable colliders (doors)
  if (x > c.x1 - R && x < c.x2 + R && z > c.z1 - R && z < c.z2 + R) return true; } return false; }

function zoneAt(x, z) { for (const k in zones) { const b = zones[k].bounds;
  if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]) return k; } return null; }

let fps = 0, fAcc = 0, fN = 0;
function hudSet() {
  hud.textContent = cur ? `${cur.label}  ·  seed ${SEED}  ·  ${fps} fps  ·  CA ${fx.level().toFixed(4)}`
    + (aimHit ? `  ·  [CLICK] ${aimHit.userData.label}` : '') : '';
}

/* discovery tracking */
const ZONE_ACH = { pool: 'pool', office: 'office', mall: 'mall', outside: 'outdoor' };
const visited = new Set();
function setZone(n) { const z = zones[n]; if (cur === z) return;
  if (cur && cur.onExit) cur.onExit();   // let the zone we're leaving clean up its state
  for (const k in zones) zones[k].group.visible = (k === n);
  cur = z;
  engine.scene.fog.near = z.fog[0]; engine.scene.fog.far = z.fog[1];
  engine.scene.fog.color.setHex(z.bg); engine.scene.background.setHex(z.bg);
  engine.hemi.color.setHex(z.hemi[0]); engine.hemi.groundColor.setHex(z.hemi[1]);
  engine.hemi.intensity = z.hemi[2];
  if (z.onEnter) z.onEnter();          // lets a zone re-apply its own state (e.g. matrix mode)
  const za = ZONE_ACH[n]; if (za) unlock(za);
  visited.add(n);
  if (n === 'hotel' && visited.has('pool') && visited.has('office') && visited.has('mall'))
    unlock('loop');                    // came full circle
  hudSet(); }

function teleport(p) {
  if (p.instant) {                                     // seamless jump — no fade (CRT glitch covers it)
    px = p.tx; pz = p.tz; engine.state.yaw = p.tyaw; engine.state.pitch = 0;
    vx = vz = 0;
    if (vr.active && xr) {                             // re-seat the rig so head lands on target
      const h = engine.camera.position;                // local headset offset inside the rig
      xr.rig.position.set(px - h.x, 0, pz - h.z); }
    return; }
  if (vr.active) {                                     // DOM fade is invisible in XR — use sphere
    sphereFade(1, .12);
    setTimeout(() => {
      px = p.tx; pz = p.tz; engine.state.yaw = p.tyaw; engine.state.pitch = 0;
      vx = vz = 0;
      if (xr) { const h = engine.camera.position;      // local headset offset inside the rig
        xr.rig.position.set(px - h.x, 0, pz - h.z); }   // re-seat rig so head lands on target
      sphereFade(0, .3); }, 130); return; }
  fade.style.transition = 'opacity .12s linear'; fade.style.opacity = 1;
  setTimeout(() => { px = p.tx; pz = p.tz; engine.state.yaw = p.tyaw; engine.state.pitch = 0;
    vx = vz = 0; fade.style.opacity = 0; }, 110); }

/* ---------- drowning: the water is a reset ---------- */
const RESET = { x: 5, z: 0, yaw: -Math.PI / 2 };   // corridor spawn, facing the pool exit
let drownT = -1, drowned = false, drownMode = 'sink';
let decayPending = false;                         // first-drown: play 5s decay before fading
let sinkHandled = false;                          // guards one-shot drown/decay trigger per pool entry
let redT = -1;                                    // mall shop-entry: red-out -> fade -> respawn
const RED_RESET = { x: 5, z: 0, yaw: -Math.PI / 2 };
let py = null;                                    // eye height when not on deck (pool basin)
/* zones can request a full game reset: 'sink' = drown, 'alarm'/'fall' = fade only */
hooks.startReset = mode => { drownT = 0; drownMode = mode || 'sink'; vx = vz = 0; };
/* fall death: unlock achievement + fade-reset (used by the mall escalator) */
hooks.fallDeath = () => { unlock('fall'); hooks.startReset('fall'); };
/* terminal close -> resume gameplay seamlessly (programmatic re-lock has no browser cooldown) */
hooks.relock = () => { try { const p = engine.lock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
/* CRT glitch burst for ~d seconds — used by the infinite door teleport */
hooks.glitch = d => { if (vr.active) xr.glitch(d); else fx.glitch(d); };
/* instant teleport to world coords, facing north — used by the outside destination buttons */
hooks.go = (x, zc) => {
  px = x; pz = zc; vx = vz = 0; engine.state.yaw = Math.PI; engine.state.pitch = 0;
  fade.style.transition = 'opacity .12s linear'; fade.style.opacity = 1;
  setTimeout(() => { fade.style.opacity = 0; }, 110);
};

/* ---------- aim interaction (buttons) ---------- */
const ray = new THREE.Raycaster(); const CTR = new THREE.Vector2(0, 0);
let lastLbl = '';
addEventListener('mousedown', () => {
  if (engine.state.locked && !ui.open && aimHit) { aimHit.userData.fn(); hudSet(); } });

/* ---------- main loop ---------- */
engine.start((dt, t) => {
  const { keys } = engine.state;   // NB: do NOT destructure `yaw` — it must stay live on state
  if (vr.active) {                                     // XR owns the frame
    const ox = px, oz = pz;
    xr.update(dt);                                     // moves rig -> publishes new px/pz
    /* portals + zone triggers still run off px/pz (xr.onMoved keeps them in sync) */
    for (const p of portals) {
      const d0 = (ox - p.x) * p.nx + (oz - p.z) * p.nz, d1 = (px - p.x) * p.nx + (pz - p.z) * p.nz;
      if (d0 < 0 && d1 >= 0) { const lat = Math.abs((px - p.x) * -p.nz + (pz - p.z) * p.nx);
        if (lat < p.w / 2) { const r = p.route ? p.route() : null;
          if (r !== false) teleport(r || p); break; } } }
    const zn = zoneAt(px, pz); if (zn) setZone(zn);
    if (cur && cur.animate) cur.animate(t, dt);
    tickSphereFade(dt);
    vrUI.tick(dt);                                  // dim lerp + toast expiry
    /* height override: with the 'local' ref-space fallback the rig carries a manual
       floor offset; adjust it so the HEAD sits at the configured height (seated play). */
    if (xr.localRef()) {
      const headY = engine.camera.position.y + xr.rig.position.y;
      const d = heightOverride - headY;
      if (Math.abs(d) > .01) xr.rig.position.y += d * Math.min(1, dt * 8);
    }
    /* THE STEREO RENDER: modern three.js does NOT auto-render in XR — we must call
       render() every frame; it draws into the headset framebuffer itself.
       No RT post pipeline here (stereo can't use it) — that's the accepted loss. */
    engine.renderer.render(engine.scene, engine.camera);
    return; }
  let eyeY = EYE;
  if (drownT >= 0) {                                   // sink/fade -> black -> restart -> fade in
    drownT += dt;
    /* keep the camera at its current height unless the mode explicitly moves it */
    if (drownMode === 'fall') eyeY = (py !== null ? py : EYE) - Math.min(drownT * drownT * 14, 12);
    else if (drownMode === 'sink' && py === null) eyeY = EYE - Math.min(drownT * 1.3, 1.3);
    else if (py !== null) eyeY = py;
    fade.style.transition = 'opacity .45s linear';
    fade.style.opacity = String(Math.min(drownT / .8, 1));
    if (drownT >= .95 && !drowned) {
      drowned = true;
      zones.hotel.reset();                            // exit signs back to start
      zones.pool.reset();                             // pool refilled, stairs hidden
      zones.office.reset && zones.office.reset();     // CRT alarm off
      px = RESET.x; pz = RESET.z; engine.state.yaw = RESET.yaw; engine.state.pitch = 0;
      sinkHandled = false; py = null;
    }
    if (drownT >= 1.2) {
      fade.style.transition = 'opacity 1.4s ease'; fade.style.opacity = '0';
      drownT = -1; drowned = false;
    }
  } else if (decayPending) {                         // first drown: let the decay play, then fade
    vx = vz = 0;
    if (py !== null) eyeY = py;                      // stay at the basin floor while it rots
    if (!zones.pool.isDecaying()) {                  // decay finished -> fade out + respawn
      decayPending = false; drownT = 0; drownMode = 'fade';
      zones.hotel.reset(); zones.pool.reset(); zones.office.reset && zones.office.reset();
      px = RESET.x; pz = RESET.z; engine.state.yaw = RESET.yaw; engine.state.pitch = 0;
      sinkHandled = false;
    }
  } else if (redT >= 0) {                           // mall shop entry: red wash -> black -> respawn
    redT += dt; vx = vz = 0;
    fade.style.background = '#a00';
    fade.style.transition = 'opacity .3s linear';
    fade.style.opacity = String(Math.min(redT / .5, 1));
    if (redT >= .9) {
      px = RED_RESET.x; pz = RED_RESET.z; engine.state.yaw = RED_RESET.yaw; engine.state.pitch = 0;
      py = null; sinkHandled = false;
      fade.style.background = '#000';               // restore default fade colour
      fade.style.transition = 'opacity 1.2s ease'; fade.style.opacity = '0';
      redT = -1;
    }
  } else if (ui.open) {                               // terminal overlay owns input
    vx = vz = 0;
  } else {
    // arrow keys steer the camera (like the mouse), unless roles are swapped
    const look = engine.state.swap ? 'wasd' : 'arrows';
    if (look === 'arrows') {
      const ly = (keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0);
      const lp = (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);
      engine.state.yaw += ly * 2.2 * dt;
      engine.state.pitch = Math.max(-1.45, Math.min(1.45, engine.state.pitch + lp * 1.6 * dt));
    }
    // movement keys: WASD by default, arrows when swapped
    const mvF = keys.KeyW ? 1 : 0, mvB = keys.KeyS ? 1 : 0,
          mvL = keys.KeyA ? 1 : 0, mvR = keys.KeyD ? 1 : 0;
    const aF = keys.ArrowUp ? 1 : 0, aB = keys.ArrowDown ? 1 : 0,
          aL = keys.ArrowLeft ? 1 : 0, aR = keys.ArrowRight ? 1 : 0;
    const useArrowsForMove = engine.state.swap;
    // run = Shift (held), Ctrl or Q — Shift-interact fires on release, so no clash
    const sp = (keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft || keys.KeyQ) ? 5.2 : 2.6;
    const f = useArrowsForMove ? (aF - aB) : (mvF - mvB);
    const s = useArrowsForMove ? (aR - aL) : (mvR - mvL);
    const yaw = engine.state.yaw;
    let dx = -Math.sin(yaw) * f + Math.cos(yaw) * s, dz = -Math.cos(yaw) * f - Math.sin(yaw) * s;
    const L = Math.hypot(dx, dz) || 1, mv = (f || s) ? 1 : 0;
    dx = dx / L * sp * mv; dz = dz / L * sp * mv;
    vx += (dx - vx) * Math.min(1, dt * 10); vz += (dz - vz) * Math.min(1, dt * 10);
    const ox = px, oz = pz;
    const nx = px + vx * dt; if (!hits(nx, pz)) px = nx;
    const nz = pz + vz * dt; if (!hits(px, nz)) pz = nz;
    for (const p of portals) {                                    // portal crossing test
      const d0 = (ox - p.x) * p.nx + (oz - p.z) * p.nz, d1 = (px - p.x) * p.nx + (pz - p.z) * p.nz;
      if (d0 < 0 && d1 >= 0) { const lat = Math.abs((px - p.x) * -p.nz + (pz - p.z) * p.nx);
        if (lat < p.w / 2) { const r = p.route ? p.route() : null;   // undefined = use static target
          if (r === false) { px = ox; pz = oz; vx = vz = 0; } else teleport(r || p); break; } } }
    const wr = zones.pool.waterRect;                  // pool basin physics (world coords)
    const P = zones.pool;
    const inB = px > wr[0] && px < wr[1] && pz > wr[2] && pz < wr[3];
    if (cur === P && inB && !P.drained) {
      /* FULL water: fall in and sink to the basin floor. On the FIRST visit the
         decay begins at floor contact; later visits just drown-reset on the floor. */
      vx = vz = 0;
      if (py === null) py = EYE;                      // start falling from deck height
      py += (P.floorEye - py) * Math.min(1, dt * 2.2);
      const touched = Math.abs(py - P.floorEye) < .03;
      if (touched) py = P.floorEye;
      px = Math.max(wr[0] + .5, Math.min(wr[1] - .5, px));   // basin walls hold you
      pz = Math.max(wr[2] + .5, Math.min(wr[3] - .5, pz));
      if (touched && !sinkHandled) {
        sinkHandled = true; unlock('drown');
        if (P.decaySequence && P.decaySequence()) decayPending = true;   // first visit: rot for 5s
        else { drownMode = 'fade'; drownT = 0;                            // later: fade-reset in place
               P.markDrowned && P.markDrowned(); }
      }
    } else if (cur === P && P.drained) {
      /* DRAINED basin: fall in, get stuck, climb the summoned stairs. */
      const lx = px - P.off[0], lz = pz - P.off[1];
      const strip = P.stairReady && Math.abs(lx) < 1.1 && lz > -7.3 && lz < -2;
      if (strip) {                                    // walking the stairs (up or down)
        py += (P.stairEye(lz) - py) * Math.min(1, dt * 8);
        if (lz < -6.9) { py = null; unlock('exitpool'); }  // top step -> climbed out of the basin
      } else if (inB) {
        if (py === null) py = EYE;
        py += (P.floorEye - py) * Math.min(1, dt * 2.2);
        if (Math.abs(py - P.floorEye) < .02) py = P.floorEye;
        px = Math.max(wr[0] + .5, Math.min(wr[1] - .5, px));
        pz = Math.max(wr[2] + .5, Math.min(wr[3] - .5, pz));
      } else py = null;
    } else { py = null; sinkHandled = false; }
    /* mall escalator: walkable incline up to a landing that leads nowhere.
       Climbing raises the eye; crossing onto the landing triggers the fall. */
    const MZ = zones.mall, ES = MZ.escalator;
    if (cur === MZ && ES) {
      const lx = px - MZ.off[0], lz = pz - MZ.off[1];
      const onRamp = lx > ES.x1 && lx < ES.x2 && lz > ES.z1 && lz < ES.z2;
      if (onRamp) {
        /* escalator runs along x, bottom at -x, top at +x: progress = how far toward +x */
        const t = (lx - ES.x1) / (ES.x2 - ES.x1);          // 0 at bottom (-x), 1 at top (+x)
        py = EYE + t * ES.topY;                            // ride the incline up
        if (t > .96) { hooks.fallDeath(); }                // reached the top -> fall through the hole
      } else if (py !== null && py > EYE + .05) py = null; // stepped off the ramp -> back to deck
    }
    if (py !== null) eyeY = py;
  }
  const moving = Math.hypot(vx, vz) > .5; bob += dt * (moving ? Math.hypot(vx, vz) * 1.6 : 0);
  engine.camera.position.set(px, eyeY + (moving ? Math.sin(bob) * .025 : 0), pz);
  engine.camera.rotation.y = engine.state.yaw; engine.camera.rotation.x = engine.state.pitch;
  player.x = px; player.z = pz; player.y = engine.camera.position.y;
  const zn = zoneAt(px, pz); if (zn) setZone(zn);
  /* mall shop entry: stepping into a shop interior triggers the red-out */
  if (cur === zones.mall && redT < 0 && !ui.open) {
    const lx = px - zones.mall.off[0], lz = pz - zones.mall.off[1];
    for (const s of zones.mall.shopZones)
      if (lx > s.x1 && lx < s.x2 && lz > s.z1 && lz < s.z2) {
        unlock('shoplift'); redT = 0; break; }
  }
  /* hotel trapped room: entering the trap rect = red-out death + WRONG ROOM */
  if (cur === zones.hotel && redT < 0 && !ui.open && zones.hotel.trapRoom) {
    const tr = zones.hotel.trapRoom, lx = px - zones.hotel.off[0], lz = pz - zones.hotel.off[1];
    if (lx > tr.x1 && lx < tr.x2 && lz > tr.z1 && lz < tr.z2) {
      unlock('wrongroom'); redT = 0; }
  }
  aimHit = null;                                      // crosshair aiming (any zone's btnMeshes)
  if (cur && cur.btnMeshes && engine.state.locked && !vr.active) {
    ray.setFromCamera(CTR, engine.camera);
    const hs = ray.intersectObjects(cur.btnMeshes, false);
    if (hs.length && hs[0].distance < 3.2) aimHit = hs[0].object; }
  const lbl = aimHit ? aimHit.userData.label : '';
  if (lbl !== lastLbl) { lastLbl = lbl; hudSet(); }
  if (cur) cur.animate && cur.animate(t, dt);
  fAcc += dt; fN++;
  if (fAcc >= .5) { fps = Math.round(fN / fAcc); fAcc = 0; fN = 0; hudSet(); }
  fx.render(t, dt);
});

renderAch();
setZone('hotel');
