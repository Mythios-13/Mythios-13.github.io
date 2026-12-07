/* Zone registry + collision + portal registry.
   Zones live in LOCAL coords and are displaced in the world by cfg.off —
   this keeps their world-space bounds disjoint so zoneAt() never guesses wrong.
   solid()/portal() take zone-local coords and bake the offset in. */
import * as THREE from 'three';

export const zones = {}, portals = [];
/* live player state, updated by main.js each frame — lets zone logic
   (button handlers etc.) read player position without circular imports */
export const player = { x: 5, z: 0, y: 1.62 };
/* UI bridge: zones set ui.open while a fullscreen overlay owns the keyboard */
export const ui = { open: false };
/* lifecycle hooks assigned by main.js (e.g. hooks.startReset('alarm')) */
export const hooks = {};
/* renderer/scene/camera bridge, filled by main.js — lets zones run extra render
   passes (e.g. the hotel mirror corridor) without circular imports */
export const gfx = {};

/* Single source of truth for zone placement (world coords stay disjoint) */
export const OFFS = { hotel: [0, 0], pool: [0, 400], office: [400, 400], mall: [400, 0], outside: [-300, 0] };

export function makeZone(name, cfg) {
  const g = new THREE.Group(); g.visible = false; scene_add(g);
  zones[name] = Object.assign({ name, group: g, colliders: [], off: OFFS[name] || [0, 0] }, cfg);
  g.position.set(zones[name].off[0], 0, zones[name].off[1]);
  return zones[name]; }

/* filled by main.js to avoid a circular import */
let _scene = null, _hemi = null;
export function bindScene(s, hemi) { _scene = s; _hemi = hemi || null; }
export const getScene = () => _scene;
export const getHemi  = () => _hemi;
function scene_add(g) { _scene.add(g); }

export const solid = (z, x1, z1, x2, z2) => { const [ox, oz] = z.off;
  z.colliders.push({ x1: Math.min(x1, x2) + ox, z1: Math.min(z1, z2) + oz,
                     x2: Math.max(x1, x2) + ox, z2: Math.max(z1, z2) + oz }); };

/* portal: crossing the plane at OWNER-local (x,z) along normal (nx,nz).
   Static: sends player to DEST-local (tx,tz) facing tyaw.
   Optional route(): called on crossing, returns {tx,tz,tyaw} in WORLD coords,
   or false to block the crossing (player is pushed back). */
export const portal = (z, x, zz, nx, nz, dest, tx, tz, tyaw, w = 1.2, route = null) => {
  const [ox, oz] = z.off, [dx, dz] = OFFS[dest] || [0, 0];
  portals.push({ x: x + ox, z: zz + oz, nx, nz, tx: tx + dx, tz: tz + dz, tyaw, w, route }); };
