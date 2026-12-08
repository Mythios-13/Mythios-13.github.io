/* VR keyboard (Phase 3): in-world QWERTY panel for the office terminal.
   Camera-parented canvas plane with per-key hit regions, same button system as
   panels.js. openVRKeyboard({ onSubmit, onCancel }) -> calls back with the string. */
import * as THREE from 'three';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const W = 1024, H = 640;                       // canvas px

export function createVRKeyboard(camera) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .69),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false }));
  mesh.renderOrder = 995; mesh.position.set(0, -.15, -1.0); mesh.visible = false;
  camera.add(mesh);
  /* xr.js fires userData.onKey(id) for meshes carrying it — wire straight to press() */
  mesh.userData.onKey = id => api.press(id);

  let buf = '', msg = '', onSubmit = null, onCancel = null, open = false;
  const keys = [];                              // {id,x,y,w,h} canvas-px regions

  function layout() {
    keys.length = 0;
    const kw = W / 11.5, kh = 92, gap = 8;
    ROWS.forEach((row, r) => {
      const x0 = (W - row.length * (kw + gap)) / 2;
      [...row].forEach((ch, i) => keys.push({ id: ch, x: x0 + i * (kw + gap), y: 150 + r * (kh + gap), w: kw, h: kh }));
    });
    /* bottom row: BACKSPACE | SPACE-ish wide | ENTER */
    const by = 150 + 3 * (kh + gap);
    keys.push({ id: 'DEL', x: W * .06, y: by, w: kw * 1.6, h: kh });
    keys.push({ id: 'ENTER', x: W * .62, y: by, w: kw * 2.6, h: kh });
    keys.push({ id: 'ESC', x: W * .30, y: by, w: kw * 1.6, h: kh });
    mesh.userData.btns = keys;
  }

  function draw() {
    const g = ctx; g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,8,0,.94)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#0f0'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 34px "Courier New", monospace'; g.fillStyle = '#0a0';
    g.fillText('SECTOR 7 — MAINTENANCE TERMINAL', W / 2, 52);
    /* password line */
    g.font = 'bold 46px "Courier New", monospace'; g.fillStyle = '#0f0';
    g.fillText('PASSWORD: ' + '*'.repeat(buf.length) + '_', W / 2, 108);
    if (msg) { g.font = '30px "Courier New", monospace'; g.fillStyle = msg.startsWith('ACCESS') ? '#f44' : '#0f0';
      g.fillText(msg, W / 2, H - 34); }
    /* keys */
    for (const k of keys) {
      g.strokeStyle = '#0a0'; g.lineWidth = 2; g.strokeRect(k.x, k.y, k.w, k.h);
      g.fillStyle = 'rgba(0,60,0,.35)'; g.fillRect(k.x, k.y, k.w, k.h);
      g.fillStyle = '#0f0'; g.font = `bold ${k.id.length > 1 ? 30 : 44}px "Courier New", monospace`;
      g.fillText(k.id, k.x + k.w / 2, k.y + k.h / 2 + 2);
    }
    tex.needsUpdate = true;
  }

  function submit() {
    const b = buf; buf = ''; 
    if (b === 'matrix' || b === 'password') { close(); onSubmit && onSubmit(b); }
    else { msg = 'ACCESS DENIED'; draw(); }
  }

  const api = {
    mesh,
    isOpen: () => open,
    show(opts) {
      open = true; buf = ''; msg = ''; onSubmit = opts.onSubmit; onCancel = opts.onCancel;
      layout(); draw(); mesh.visible = true;
    },
    /* called by xr.js fire() when a key region is hit */
    press(id) {
      if (!open) return;
      if (id === 'ENTER') { submit(); return; }
      if (id === 'ESC') { close(); onCancel && onCancel(); return; }
      if (id === 'DEL') { buf = buf.slice(0, -1); msg = ''; draw(); return; }
      if (id.length === 1) { buf += id.toLowerCase(); msg = ''; draw(); }
    },
  };
  function close() { open = false; mesh.visible = false; }
  return api;
}
