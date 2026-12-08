/* VR UI state machine (Phase 2): floating title screen, pause menu, settings,
   achievement toasts — all as camera-parented 3D panels. Owns the dimming of
   the game world while a panel is up, and persists settings to localStorage. */
import * as THREE from 'three';
import { createPanels, drawTitle, drawMenu, drawSettings, drawSettingsHighlight } from './panels.js';
import { vr } from '../world.js';

const MENU_ITEMS = [
  { id: 'resume',   label: 'RESUME' },
  { id: 'settings', label: 'SETTINGS' },
  { id: 'quitvr',   label: 'EXIT VR' },
];

export function createVRUI(engine, opts) {
  const { camera, hemi } = engine;
  const P = createPanels(camera);

  /* ---- settings model (persisted) ---- */
  const DEF = { height: 1.62, speed: 2.6, snapDeg: 30 };
  let S = { ...DEF };
  try { Object.assign(S, JSON.parse(localStorage.getItem('liminal.vr.settings') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('liminal.vr.settings', JSON.stringify(S)); } catch (e) {} };
  opts.onSettings && opts.onSettings(S);            // apply immediately at boot

  /* ---- state: 'none' | 'title' | 'menu' | 'settings' ---- */
  let state = 'none', sel = 0, navRow = 0;          // navRow = highlighted settings row
  const baseHemi = { i: hemi.intensity };           // dim factor applied on top
  let dimK = 1, dimTarget = 1;

  function applyDim() { hemi.intensity = baseHemi.i * dimK; }

  function setState(s) {
    state = s; sel = 0;
    P.hide();
    if (s === 'title')    { drawTitle(P.title, opts.subtitle ? opts.subtitle() : undefined); P.show('title'); dimTarget = .35; }
    if (s === 'menu')     { drawMenu(P.menu, MENU_ITEMS, sel); P.show('menu'); dimTarget = .45; }
    if (s === 'settings') { navRow = 0; drawSettings(P.settings, S, navRow); P.show('settings'); dimTarget = .45; }
    if (s === 'none')     dimTarget = 1;
  }

  /* ---- public API used by main.js / xr.js callbacks ---- */
  return {
    meshes: () => P.meshes,
    active: () => state !== 'none',
    /* B/Y pressed: title -> dismiss into game; menu/settings -> back/resume */
    toggleMenu() {
      if (!vr.active) return;
      if (state === 'title') setState('none');       // first B press enters the world
      else if (state === 'none') setState('menu');
      else setState('none');                         // menu or settings -> resume
    },
    /* stick up/down in a panel moves selection (menu + settings rows) */
    nav(d) {
      if (state === 'menu') {
        sel = (sel + d + MENU_ITEMS.length) % MENU_ITEMS.length;
        drawMenu(P.menu, MENU_ITEMS, sel);
      } else if (state === 'settings') {
        const n = 3;                                 // HEIGHT / SPEED / SNAP rows
        navRow = (navRow + d + n) % n;
        drawSettingsHighlight(P.settings, S, navRow);
      }
    },
    /* trigger fired on a panel button region */
    panelButton(id) {
      if (state === 'title' && id === 'enter') { setState('none'); return; }   // ENTER starts the game
      if (state === 'menu') {
        const it = MENU_ITEMS.find(m => m.id === id);
        if (!it) return;
        if (it.id === 'resume') setState('none');
        if (it.id === 'settings') setState('settings');
        if (it.id === 'quitvr' && engine.renderer.xr.getSession()) engine.renderer.xr.getSession().end();
      } else if (state === 'settings') {
        const [key, sign] = id.split(/(?=[+-])/);    // e.g. "HEIGHT+" -> HEIGHT, +
        const step = key === 'HEIGHT' ? .05 : key === 'SPEED' ? .2 : 15;
        if (key === 'HEIGHT') S.height = Math.max(1.0, Math.min(2.2, S.height + (sign === '+' ? step : -step)));
        if (key === 'LOCOMOTION SPEED') S.speed = Math.max(1.0, Math.min(6.0, S.speed + (sign === '+' ? step : -step)));
        if (key === 'SNAP TURN') S.snapDeg = Math.max(15, Math.min(90, S.snapDeg + (sign === '+' ? step : -step)));
        save(); opts.onSettings && opts.onSettings(S);
        drawSettings(P.settings, S); drawSettingsHighlight(P.settings, S, navRow);
      }
    },
    /* achievement toast — works over any panel state */
    toast(name) { P.showToast(name); },
    /* show the floating title screen (called when the VR session starts) */
    showTitle() { if (vr.active) setState('title'); },
    tick(dt) {                                       // smooth dim + toast expiry
      dimK += (dimTarget - dimK) * Math.min(1, dt * 6);
      applyDim();
      P.tick(dt);
      if (P.visible('toast') && state !== 'none') P.toast.mesh.position.y = -.55; // keep toast above panels
    },
    /* settings-row highlight helper lives in panels.js */
  };
}
