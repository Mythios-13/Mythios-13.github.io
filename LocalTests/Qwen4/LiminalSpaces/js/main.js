/* Entry point: wires engine + postfx + zones together, owns the player. */
import * as THREE from 'three';
import { createEngine } from './engine.js';
import { createPostFX } from './postfx.js';
import { SEED } from './prng.js';
import { zones, portals, bindScene, player, ui, hooks } from './world.js';
import { unlock, render as renderAch } from './achievements.js';
import { build as buildHotel }  from './zones/hotel.js';
import { build as buildPool }   from './zones/pool.js';
import { build as buildOffice } from './zones/office.js';
import { build as buildMall }   from './zones/mall.js';
import { build as buildOutside } from './zones/outside.js';

const engine = createEngine();
bindScene(engine.scene, engine.hemi);    // zones register into this scene
buildHotel(); buildPool(); buildOffice(); buildMall(); buildOutside();
const fx = createPostFX(engine);

/* ---------- DOM ---------- */
const hud = document.getElementById('hud'), fade = document.getElementById('fade');
const overlay = document.getElementById('overlay'), cross = document.getElementById('cross');
overlay.addEventListener('click', () => engine.lock());
document.addEventListener('pointerlockchange', () => {
  const L = engine.state.locked;
  if (!L && ui.open) return;               // terminal owns the screen — no menu flash
  overlay.style.display = L ? 'none' : 'flex';
  cross.style.display = L ? 'block' : 'none';
  if (!L) renderAch(); });                 // ESC menu shows the achievement list
addEventListener('keydown', e => { if (e.code === 'KeyC' && !ui.open) { fx.cycle(); hudSet(); } });

/* ---------- player ---------- */
let px = 5, pz = 0, vx = 0, vz = 0, bob = 0, cur = null;
const R = .35, EYE = 1.62;

function hits(x, z) { for (const c of cur.colliders)
  if (x > c.x1 - R && x < c.x2 + R && z > c.z1 - R && z < c.z2 + R) return true; return false; }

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

function teleport(p) { fade.style.transition = 'opacity .12s linear'; fade.style.opacity = 1;
  setTimeout(() => { px = p.tx; pz = p.tz; engine.state.yaw = p.tyaw; engine.state.pitch = 0;
    vx = vz = 0; fade.style.opacity = 0; }, 110); }

/* ---------- drowning: the water is a reset ---------- */
const RESET = { x: 5, z: 0, yaw: -Math.PI / 2 };   // corridor spawn, facing the pool exit
let drownT = -1, drowned = false, drownMode = 'sink';
let decayPending = false;                         // first-drown: play 5s decay before fading
let sinkHandled = false;                          // guards one-shot drown/decay trigger per pool entry
let py = null;                                    // eye height when not on deck (pool basin)
/* zones can request a full game reset: 'sink' = drown, 'alarm'/'fall' = fade only */
hooks.startReset = mode => { drownT = 0; drownMode = mode || 'sink'; vx = vz = 0; };
/* fall death: unlock achievement + fade-reset (used by the mall escalator) */
hooks.fallDeath = () => { unlock('fall'); hooks.startReset('fall'); };
/* terminal close -> resume gameplay seamlessly (programmatic re-lock has no browser cooldown) */
hooks.relock = () => { try { const p = engine.lock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
/* instant teleport to world coords, facing north — used by the outside destination buttons */
hooks.go = (x, zc) => {
  px = x; pz = zc; vx = vz = 0; engine.state.yaw = Math.PI; engine.state.pitch = 0;
  fade.style.transition = 'opacity .12s linear'; fade.style.opacity = 1;
  setTimeout(() => { fade.style.opacity = 0; }, 110);
};

/* ---------- aim interaction (buttons) ---------- */
const ray = new THREE.Raycaster(); const CTR = new THREE.Vector2(0, 0);
let aimHit = null, lastLbl = '';
addEventListener('mousedown', () => {
  if (engine.state.locked && !ui.open && aimHit) aimHit.userData.fn(); });

/* ---------- main loop ---------- */
engine.start((dt, t) => {
  const { keys, yaw } = engine.state;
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
  } else if (ui.open) {                               // terminal overlay owns input
    vx = vz = 0;
  } else {
    const sp = keys.ShiftLeft ? 5.2 : 2.6;
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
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
        const t = (lz - ES.z1) / (ES.z2 - ES.z1);          // 0 at bottom, 1 at top
        py = EYE + t * ES.topY;                            // ride the incline up
        if (t > .96) { hooks.fallDeath(); }                // reached the top -> fall
      } else if (py !== null && py > EYE + .05) py = null; // stepped off the ramp -> back to deck
    }
    if (py !== null) eyeY = py;
  }
  const moving = Math.hypot(vx, vz) > .5; bob += dt * (moving ? Math.hypot(vx, vz) * 1.6 : 0);
  engine.camera.position.set(px, eyeY + (moving ? Math.sin(bob) * .025 : 0), pz);
  engine.camera.rotation.y = yaw; engine.camera.rotation.x = engine.state.pitch;
  player.x = px; player.z = pz; player.y = engine.camera.position.y;
  const zn = zoneAt(px, pz); if (zn) setZone(zn);
  aimHit = null;                                      // crosshair aiming (any zone's btnMeshes)
  if (cur && cur.btnMeshes && engine.state.locked) {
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
