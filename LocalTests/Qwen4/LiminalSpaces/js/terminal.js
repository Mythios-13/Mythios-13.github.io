/* Maintenance terminal overlay: matrix rain backdrop + password prompt.
   openTerminal({ onMatrix, onPassword }) — letters show as *, ENTER submits, ESC steps away.
   "matrix" -> onMatrix() (office turns into the rain). "password" -> onPassword() (alarm+reset).
   Owns ui.open and the pointer lock: opening unlocks, closing re-locks straight into the game
   (no ESC-menu interruption). */
import { ui, hooks, vr } from './world.js';
let el = null, cv = null, ctx = null, raf = 0, drops = [];
let buf = '', onMatrix = null, onPassword = null, keyH = null;
/* Remember whether we were pointer-locked before opening: pressing Esc in a
   locked page makes the BROWSER release the lock (unpreventable), so on close
   we must re-lock directly instead of relying on the menu flow. */
let wasLocked = false;

function ensure() {
  if (el) return;
  el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:20;background:#000;display:none';
  cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  el.appendChild(cv);
  const st = document.createElement('style');
  st.textContent = '@keyframes tbl{50%{opacity:0}}';
  document.head.appendChild(st);
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);' +
    'background:rgba(0,0,0,.85);border:1px solid #0f0;padding:22px 30px;color:#0f0;' +
    'font:20px "Courier New",monospace;line-height:1.7;text-shadow:0 0 6px #0f0;min-width:440px';
  box.innerHTML =
    '<div style="opacity:.65;font-size:14px">SECTOR 7 &mdash; MAINTENANCE TERMINAL</div>' +
    '<div>AUTHENTICATION REQUIRED</div>' +
    '<div>PASSWORD: <span id="tpw"></span><span style="animation:tbl 1s steps(1) infinite">&#9608;</span></div>' +
    '<div id="tmsg" style="color:#f44;height:1.5em"></div>' +
    '<div style="opacity:.45;font-size:13px">ENTER submit &middot; ESC step away</div>';
  el.appendChild(box);
  document.body.appendChild(el);
  ctx = cv.getContext('2d');
}

function rain() {
  const CH = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF$#+';
  ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.font = '15px monospace'; ctx.fillStyle = '#0f0';
  const n = Math.ceil(cv.width / 15);
  if (drops.length !== n) drops = Array.from({ length: n }, () => Math.random() * -40);
  for (let i = 0; i < n; i++) {
    ctx.fillText(CH[Math.random() * CH.length | 0], i * 15, drops[i] * 15);
    if (drops[i] * 15 > cv.height && Math.random() > .975) drops[i] = 0;
    drops[i]++;
  }
  raf = requestAnimationFrame(rain);
}

function upd() { document.getElementById('tpw').textContent = '*'.repeat(buf.length); }

/* VR bridge: main.js sets this to a function that opens the in-world keyboard.
   While set AND a session is live, the DOM overlay is skipped entirely. */
export const vrKeyboard = { fn: null };

export function openTerminal({ onMatrix: mx, onPassword: pw }) {
  if (vr.active && vrKeyboard.fn) {              // in-headset: use the 3D keyboard
    vrKeyboard.fn({
      onSubmit: who => { who === 'matrix' ? (mx && mx()) : (pw && pw()); },
      onCancel: () => {},
    });
    return;
  }
  ensure();
  cv.width = innerWidth; cv.height = innerHeight;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  document.getElementById('tmsg').textContent = '';
  buf = ''; upd(); onMatrix = mx; onPassword = pw;
  ui.open = true;
  wasLocked = !!document.pointerLockElement;
  if (document.exitPointerLock) document.exitPointerLock();
  el.style.display = 'block';
  raf = requestAnimationFrame(rain);
  keyH = e => {
    /* Swallow the browser's own Esc-unlock as soon as it lands, BEFORE main's
       pointerlockchange handler sees it — otherwise the ESC menu flashes. */
    if (e.key === 'Escape') {
      if (!document.pointerLockElement && !ui.open) { try { e.stopImmediatePropagation(); } catch (_) {} }
      close(); return; }
    if (e.key === 'Enter') {
      const b = buf; buf = ''; upd();
      if (b === 'matrix') { close(); onMatrix && onMatrix(); }
      else if (b === 'password') { close(); onPassword && onPassword(); }
      else document.getElementById('tmsg').textContent = 'ACCESS DENIED';
      return; }
    if (e.key === 'Backspace') { buf = buf.slice(0, -1); upd(); return; }
    if (e.key.length === 1) { buf += e.key.toLowerCase(); upd(); e.preventDefault(); }
  };
  addEventListener('keydown', keyH, true);   // capture phase: run before other keydown handlers
}

function close() {
  cancelAnimationFrame(raf);
  removeEventListener('keydown', keyH, true);
  el.style.display = 'none';
  ui.open = false;
  if (wasLocked) hooks.relock && hooks.relock();   // straight back into gameplay
}
