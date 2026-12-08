/* In-world 3D UI panels for VR (Phase 2): floating title screen, achievement toast,
   pause menu, settings. Canvas-texture planes parented to the camera rig so they are
   always comfortably in view. Buttons expose hit-testing via mesh.userData.btn. */
import * as THREE from 'three';

const FONT = 'bold 42px "Courier New", monospace';
const AMBER = '#e8d9a0', DIM = '#8a7f60', BG = 'rgba(8,6,4,.92)';

/* --- canvas helper: draw a panel and return its texture --- */
function makePanel(w, h) {                       // w,h in world metres
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * 512); cv.height = Math.round(h * 512);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }));
  mesh.renderOrder = 990;
  return { cv, ctx: cv.getContext('2d'), tex, mesh, W: cv.width, H: cv.height };
}

/* --- BUTTONS on a panel: rect regions in canvas px -> userData for raycast hits --- */
function addButtons(panel, defs) {               // defs: [{id,x,y,w,h,label,col}]
  panel.mesh.userData.btns = defs.map(d => ({ ...d }));
  return defs;
}

export function drawTitle(p, sub) {
  const g = p.ctx; g.clearRect(0, 0, p.W, p.H);
  g.fillStyle = BG; g.fillRect(0, 0, p.W, p.H);
  g.strokeStyle = AMBER; g.lineWidth = 3; g.strokeRect(6, 6, p.W - 12, p.H - 12);
  g.textAlign = 'center'; g.fillStyle = '#eee';
  g.font = 'bold 90px "Courier New", monospace';
  g.fillText('L I M I N A L', p.W / 2, 130);
  g.font = '30px "Courier New", monospace'; g.fillStyle = DIM;
  g.fillText(sub || 'prototype — non-euclidean interiors', p.W / 2, 185);
  g.font = FONT; g.fillStyle = AMBER;
  g.fillText('TRIGGER on a button to select', p.W / 2, 300);
  g.font = '34px "Courier New", monospace'; g.fillStyle = DIM;
  g.fillText('left stick walk · right stick turn · A run · B menu', p.W / 2, 360);
  /* ENTER button: a real hit region so the trigger can start the game */
  addButtons(p, [{ id: 'enter', x: p.W * .3, y: p.H * .72, w: p.W * .4, h: p.H * .16 }]);
  g.strokeStyle = AMBER; g.lineWidth = 3;
  g.strokeRect(p.W * .3, p.H * .72, p.W * .4, p.H * .16);
  g.fillStyle = AMBER; g.font = 'bold 46px "Courier New", monospace';
  g.fillText('E N T E R', p.W / 2, p.H * .72 + p.H * .105);
  p.tex.needsUpdate = true;
}

export function drawToast(p, name) {
  const g = p.ctx; g.clearRect(0, 0, p.W, p.H);
  g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(0, 0, p.W, p.H);
  g.strokeStyle = AMBER; g.lineWidth = 3; g.strokeRect(4, 4, p.W - 8, p.H - 8);
  g.textAlign = 'center'; g.fillStyle = AMBER;
  g.font = '30px "Courier New", monospace';
  g.fillText('\u{1F3C6} ACHIEVEMENT UNLOCKED', p.W / 2, p.H * .4);
  g.font = 'bold 52px "Courier New", monospace'; g.fillStyle = '#fff';
  g.fillText(name, p.W / 2, p.H * .68);
  p.tex.needsUpdate = true;
}

export function drawMenu(p, items, sel) {        // items: [{label}], sel: index
  const g = p.ctx; g.clearRect(0, 0, p.W, p.H);
  g.fillStyle = BG; g.fillRect(0, 0, p.W, p.H);
  g.strokeStyle = AMBER; g.lineWidth = 3; g.strokeRect(6, 6, p.W - 12, p.H - 12);
  g.textAlign = 'center'; g.font = 'bold 46px "Courier New", monospace';
  g.fillStyle = '#eee'; g.fillText('PAUSED', p.W / 2, 80);
  const defs = [];
  items.forEach((it, i) => {
    const y = 150 + i * 90;
    g.fillStyle = i === sel ? AMBER : DIM;
    g.font = (i === sel ? 'bold ' : '') + FONT;
    g.fillText((i === sel ? '\u25B8 ' : '') + it.label, p.W / 2, y);
    defs.push({ id: it.id || it.label, x: p.W * .2, y: y - 55, w: p.W * .6, h: 80 });
  });
  addButtons(p, defs);
  g.font = '30px "Courier New", monospace'; g.fillStyle = DIM; g.textAlign = 'center';
  g.fillText('stick up/down select · trigger confirm · B resume', p.W / 2, p.H - 40);
  p.tex.needsUpdate = true;
}

const SET_ROWS = s => [
  ['HEIGHT', s.height.toFixed(2) + ' m'],
  ['LOCOMOTION SPEED', s.speed.toFixed(1)],
  ['SNAP TURN', Math.round(s.snapDeg) + '\u00B0'],
];

export function drawSettings(p, s, hl = -1) {     // s: settings model snapshot; hl = highlighted row
  const g = p.ctx; g.clearRect(0, 0, p.W, p.H);
  g.fillStyle = BG; g.fillRect(0, 0, p.W, p.H);
  g.strokeStyle = AMBER; g.lineWidth = 3; g.strokeRect(6, 6, p.W - 12, p.H - 12);
  g.textAlign = 'center'; g.font = 'bold 46px "Courier New", monospace';
  g.fillStyle = '#eee'; g.fillText('SETTINGS', p.W / 2, 80);
  const rows = SET_ROWS(s);
  const defs = [];
  rows.forEach((r, i) => {
    const y = 190 + i * 110;
    if (i === hl) { g.fillStyle = 'rgba(232,217,160,.12)'; g.fillRect(40, y - 52, p.W - 80, 84); }
    g.font = FONT;
    g.textAlign = 'left';  g.fillStyle = i === hl ? '#fff' : DIM; g.fillText(r[0], 70, y);
    g.textAlign = 'right'; g.fillStyle = AMBER; g.fillText(r[1], p.W - 70, y);
    /* +/- hit zones */
    defs.push({ id: r[0] + '-', x: p.W * .55, y: y - 50, w: p.W * .18, h: 76 });
    defs.push({ id: r[0] + '+', x: p.W * .75, y: y - 50, w: p.W * .18, h: 76 });
    g.fillStyle = DIM; g.textAlign = 'center'; g.fillText('\u2212   +', (p.W * .55 + p.W * .93) / 2, y);
  });
  addButtons(p, defs);
  g.textAlign = 'center'; g.font = '30px "Courier New", monospace'; g.fillStyle = DIM;
  g.fillText('stick selects row · trigger \u2212/+ adjusts · B back', p.W / 2, p.H - 40);
  p.tex.needsUpdate = true;
}
export const drawSettingsHighlight = (p, s, hl) => drawSettings(p, s, hl);

/* --- the panel manager: one instance per kind, shown/hidden by main.js --- */
export function createPanels(camera) {
  const grp = new THREE.Group(); grp.renderOrder = 990; camera.add(grp);
  const title    = makePanel(1.6, .9);   title.mesh.position.set(0, 0, -1.6);
  const toast    = makePanel(1.2, .4);   toast.mesh.position.set(0, -.55, -1.2);
  const menu     = makePanel(1.2, 1.0);  menu.mesh.position.set(0, 0, -1.4);
  const settings = makePanel(1.2, .9);   settings.mesh.position.set(0, 0, -1.4);
  [title, toast, menu, settings].forEach(p => { p.mesh.visible = false; grp.add(p.mesh); });
  let toastT = 0;
  return {
    group: grp, title, toast, menu, settings,
    show(name) { ['title', 'toast', 'menu', 'settings'].forEach(k => { this[k].mesh.visible = (k === name); }); },
    hide() { ['title', 'toast', 'menu', 'settings'].forEach(k => { this[k].mesh.visible = false; }); },
    visible: k => { const p = { title, toast, menu, settings }[k]; return p && p.mesh.visible; },
    pick: (x, y) => ({ x, y }),                  // raycast returns uv on the plane
    tick(dt) { if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.mesh.visible = false; } },
    showToast(name, secs = 3.2) { drawToast(toast, name); toast.mesh.visible = true; toastT = secs; },
    meshes: [title.mesh, toast.mesh, menu.mesh, settings.mesh],
  };
}
