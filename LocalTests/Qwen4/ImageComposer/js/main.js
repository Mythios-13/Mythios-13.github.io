import { Camera } from './camera.js';
import {
  Scene, makeImage, makeForm, makeFreehand, makeCaptured, defaultStroke,
  bbox, handleAt, vertexAt, resizeLocked, applyResize,
  worldCorners, rotationHandlePos, resizeCaptured, capturedCenter,
} from './scene.js';
import { simplify } from './geometry.js';
import { render, drawElements } from './render.js';
import { showMenu, hideMenu, outlineControls } from './menu.js';

const CAPTURE_OFFSET_PX = 30; // visual feedback: captured element lands offset (human decision 22:20 UTC)

// ---- M4: capture zone state ----
let zone = null;               // {x, y, w, h} in world coords; created on first Zone-tool use
let exportMP = 2e6;            // active pixel budget in PIXELS (default 2 MP = 2e6) — BUG-0006 fix: never multiply by 1e6 again
let freeWH = null;             // [W, H] exact export pixels when user types them
const RATIO_PRESETS = { free: null, '2': 2, '0.5': 0.5, '0.75': 0.75, '1.3333333333': 4 / 3, '1.7777777778': 16 / 9, '0.5625': 9 / 16 };
let activeRatio = 'free';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
// ADR-0004: double-click the zoom label to reset zoom to 1:1.
statusEl.style.cursor = 'pointer';
statusEl.title = 'Double-click: reset zoom to 1:1';
statusEl.addEventListener('dblclick', () => {
  camera.zoom = 1;
  requestRender();
});
const fileInput = document.getElementById('file-input');
const toolButtons = [...document.querySelectorAll('#toolbar button[data-tool]')];

// Test hook: collect uncaught errors so automated checks can assert a clean load.
window.__errors = [];
window.addEventListener('error', e => window.__errors.push(String(e.message)));

export const camera = new Camera();
let dpr = 1, vw = 0, vh = 0;
let selectedId = null;
let tool = 'select';            // 'select' | 'polygon' | 'freehand'
let mode = null;                // 'pan' | 'move' | 'resize' | 'vertex' | 'rotate' | 'draw-free' | 'rclick'
let spaceDown = false;
let draft = null;               // in-progress polygon {type, points[], cursor}
const drag = {};

function localXY(e) {
  const r = canvas.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}

function resize() {
  dpr = window.devicePixelRatio || 1;
  vw = canvas.clientWidth; vh = canvas.clientHeight;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  requestRender();
}
window.addEventListener('resize', resize);

let renderQueued = false;
export function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  // BUG-0002 mitigation: hidden tabs get rAF throttled to ~0 Hz in Chromium.
  // Fall back to setTimeout so rendering (and tests) stay correct when the tab is hidden.
  const schedule = document.hidden ? setTimeout : requestAnimationFrame;
  schedule(() => { renderQueued = false; draw(); }, 16);
}

function draw() {
  render(ctx, { camera, dpr, vw, vh, scene: Scene, selectedId, draft, zone, zoneLabel: zone ? zoneInfoText() : null });
  updateStatus();
  syncToolbar();
}

// Export pixel size for the current zone + presets. Zone ratio is the source of truth
// (presets reshape the zone; free W×H reshapes it too) so export is never distorted.
export function exportSize() {
  if (!zone) return null;
  return sizeForRatio(zone.w / zone.h);
}

// Size for a given aspect ratio from the active resolution setting.
// Standalone (no zone dependency) so ensureZone can use it without circularity — BUG-0009.
function sizeForRatio(r) {
  if (freeWH) return [freeWH[0], freeWH[1]];
  // BUG-0006: exportMP is already a pixel count (2e6/4e6/…); total pixels = exportMP.
  const W = Math.round(Math.sqrt(exportMP * r));
  const H = Math.max(1, Math.round(W / r));
  return [W, H];
}

function zoneInfoText() {
  const [W, H] = exportSize();
  return `${Math.round(zone.w)}×${Math.round(zone.h)} world px → export ${W}×${H} px`;
}

// Reshape the zone to a ratio, preserving area and center (M4 design).
function applyZoneRatio(r) {
  if (!zone || !r) return;
  const A = zone.w * zone.h;
  const cx = zone.x + zone.w / 2, cy = zone.y + zone.h / 2;
  zone.w = Math.sqrt(A * r);
  zone.h = zone.w / r;
  zone.x = cx - zone.w / 2;
  zone.y = cy - zone.h / 2;
}

function ensureZone() {
  if (zone) return;
  // ADR-0004: zone world size = export pixel size (1:1 rule), centered on viewport.
  // BUG-0009: use sizeForRatio(16/9) — exportSize() would return null with no zone yet.
  const [W, H] = sizeForRatio(16 / 9);
  const [cx, cy] = camera.toWorld(vw / 2, vh / 2);
  zone = { x: cx - W / 2, y: cy - H / 2, w: W, h: H };
  activeRatio = 'free';
  syncRatioButtons();
}

// ADR-0004: changing the resolution resizes the zone to exactly W×H world px,
// centered on its current center, and resets zoom to 1 so the preview is faithful.
function applyExportResolution(W, H) {
  const cx = zone ? zone.x + zone.w / 2 : (vw / 2 - camera.panX) / camera.zoom;
  const cy = zone ? zone.y + zone.h / 2 : (vh / 2 - camera.panY) / camera.zoom;
  zone = { x: cx - W / 2, y: cy - H / 2, w: W, h: H };
  camera.zoom = 1; // 1:1 preview rule (human decision 03:45 UTC)
}

// Render everything visible inside the zone at exact target resolution.
// WYSIWYG: same effective zoom as the screen, so constant-screen-width strokes bake identically.
export function renderExport(W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; // clean photo output: white background, no grid, no zone marker
  g.fillRect(0, 0, W, H);
  const s = W / zone.w;
  g.setTransform(s, 0, 0, s, -zone.x * s, -zone.y * s);
  drawElements(g, Scene, null, camera.zoom);
  return c;
}

function doExport() {
  if (!zone) return;
  const [W, H] = exportSize();
  renderExport(W, H).toBlob(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `composer-export-${W}x${H}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}

function updateStatus() {
  const sel = selectedId != null ? Scene.get(selectedId) : null;
  statusEl.textContent =
    `tool: ${tool} · zoom ${(camera.zoom * 100).toFixed(0)}% · ${Scene.elements.length} element(s)` +
    (sel ? ` · selected #${sel.id} (${sel.type})` : '') +
    // BUG-0005 fix 3: make an in-progress draft impossible to miss.
    (draft ? ` · DRAFT ${draft.points.length} pts — Enter or click first point: close · Esc/right-click: cancel` : '');
  updateZoneInfo(); // keep panel label in sync during zone drags/resizes
}

function syncToolbar() {
  for (const b of toolButtons) b.classList.toggle('active', b.dataset.tool === tool);
  document.getElementById('zonepanel').classList.toggle('visible', tool === 'zone');
  const sel = selectedId != null ? Scene.get(selectedId) : null;
  document.getElementById('outline-quick').style.display =
    (sel && sel.stroke) ? 'inline-flex' : 'none';
  if (sel && sel.stroke) {
    quickColor.value = sel.stroke.color;
    quickWidth.value = String(sel.stroke.width);
  }
}

function updateCursor() {
  canvas.style.cursor =
    (spaceDown || mode === 'pan') ? 'grab' :
    mode === 'move' ? 'move' :
    tool !== 'select' ? 'crosshair' : 'default';
}

export function setTool(t) {
  if (draft) cancelDraft();
  tool = t;
  if (t === 'zone') ensureZone();
  updateCursor();
  requestRender();
}

function cancelDraft() { draft = null; }

// ---- polygon lifecycle ----
function addPolygonPoint(wx, wy) {
  if (!draft) { draft = { type: 'polygon', points: [{ x: wx, y: wy }], cursor: null }; return; }
  const pts = draft.points;
  // Click near first point with >=3 points -> close the form.
  if (pts.length >= 3 && Math.hypot(wx - pts[0].x, wy - pts[0].y) <= 10 / camera.zoom) {
    closePolygon();
    return;
  }
  pts.push({ x: wx, y: wy });
}

function closePolygon() {
  const pts = draft && draft.points;
  draft = null;
  if (!pts || pts.length < 3) { requestRender(); return; } // degenerate: discard
  const el = Scene.add(makeForm(pts));
  selectedId = el.id;
  requestRender();
}

// ---- pointer interactions ----
canvas.addEventListener('pointerdown', e => {
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events in tests */ }
  const [sx, sy] = localXY(e);
  const [wx, wy] = camera.toWorld(sx, sy);
  drag.isZone = false; // reset every gesture: zone flags must never leak into element drags

  if (e.button === 1 || spaceDown) {
    mode = 'pan'; drag.start = [sx, sy]; updateCursor();
    return;
  }
  if (e.button === 2) {
    // BUG-0005 fix 2: right-click cancels an in-progress shape (standard cancel gesture).
    if (draft) { cancelDraft(); requestRender(); return; }
    // Right button: potential pan OR right-click toolbox on release (no move).
    mode = 'rclick'; drag.start = [sx, sy]; drag.moved = false;
    return;
  }
  if (e.button !== 0) return;

  if (tool === 'polygon') { addPolygonPoint(wx, wy); requestRender(); return; }

  // Zone tool: corner handles → resize (ratio-preserving via resizeLocked), inside → move.
  if (tool === 'zone' && zone) {
    const h = handleAt(zone, wx, wy, 8 / camera.zoom);
    if (h) {
      mode = 'resize';
      drag.handle = h;
      drag.base = { ...zone };
      drag.startWorld = [wx, wy];
      drag.isZone = true;
      return;
    }
    if (wx >= zone.x && wx <= zone.x + zone.w && wy >= zone.y && wy <= zone.y + zone.h) {
      mode = 'move';
      drag.start = [sx, sy];
      drag.orig = { x: zone.x, y: zone.y };
      drag.isZone = true;
      return;
    }
  }

  if (tool === 'freehand') {
    mode = 'draw-free';
    draft = { type: 'freehand', points: [{ x: wx, y: wy }], cursor: null };
    requestRender();
    return;
  }

  // Select tool.
  const sel = selectedId != null ? Scene.get(selectedId) : null;
  if (sel && sel.type === 'captured') {
    // Rotation handle first, then rotated corner handles.
    const [rhx, shy] = rotationHandlePos(sel, camera.zoom);
    if (Math.hypot(wx - rhx, wy - shy) <= 9 / camera.zoom) {
      mode = 'rotate';
      return;
    }
    const corners = worldCorners(sel);
    const names = ['nw', 'ne', 'se', 'sw'];
    let bestH = null, bestD = (8 / camera.zoom) ** 2;
    corners.forEach(([cxw, cyw], i) => {
      const d = (wx - cxw) ** 2 + (wy - cyw) ** 2;
      if (d <= bestD) { bestD = d; bestH = names[i]; }
    });
    if (bestH) {
      mode = 'resize';
      drag.handle = bestH;
      drag.base = { x: sel.x, y: sel.y, w: sel.w, h: sel.h };
      drag.startWorld = [wx, wy];
      return;
    }
  } else if (sel) {
    const h = handleAt(sel, wx, wy, 8 / camera.zoom);
    if (h) {
      mode = 'resize';
      drag.handle = h;
      drag.base = bbox(sel);
      drag.startWorld = [wx, wy];
      // BUG-0008 FIX: snapshot original geometry once per gesture.
      drag.origPoints = sel.points ? sel.points.map(p => ({ ...p })) : null;
      return;
    }
    const v = vertexAt(sel, wx, wy, 8 / camera.zoom);
    if (v >= 0) {
      mode = 'vertex';
      drag.vertexIndex = v;
      return;
    }
  }

  const el = Scene.topAt(wx, wy, 6 / camera.zoom);
  if (el) {
    selectedId = el.id;
    mode = 'move';
    drag.start = [sx, sy];
    drag.orig = bbox(el);
    // BUG-0003: captured elements keep LOCAL points — never rewrite them on move.
    drag.origPoints = (el.points && el.type !== 'captured') ? el.points.map(p => ({ ...p })) : null;
  } else {
    selectedId = null;      // empty-space drag pans (infinite-canvas convention)
    mode = 'pan';
    drag.start = [sx, sy];
  }
  updateCursor();
  requestRender();
});

canvas.addEventListener('pointermove', e => {
  const [sx, sy] = localXY(e);
  const [wx, wy] = camera.toWorld(sx, sy);

  // BUG-0005 fix 1: rubber band tracks the cursor during polygon drawing
  // (previously `draft.cursor` was never initialized, so no live preview existed).
  if (draft && draft.type === 'polygon') { draft.cursor = { x: wx, y: wy }; requestRender(); }
  if (!mode) return;

  if (mode === 'rclick') {
    if (Math.hypot(sx - drag.start[0], sy - drag.start[1]) > 4) {
      mode = 'pan'; // became a pan gesture
    } else return;
  }

  if (mode === 'rclick') {
    if (Math.hypot(sx - drag.start[0], sy - drag.start[1]) > 4) {
      mode = 'pan'; // became a pan gesture
    } else return;
  }

  if (mode === 'pan') {
    camera.panBy(sx - drag.start[0], sy - drag.start[1]);
    drag.start = [sx, sy];
  } else if (mode === 'move' && drag.isZone) {
    zone.x = drag.orig.x + (sx - drag.start[0]) / camera.zoom;
    zone.y = drag.orig.y + (sy - drag.start[1]) / camera.zoom;
  } else if (mode === 'resize' && drag.isZone) {
    Object.assign(zone, resizeLocked(drag.base, drag.handle, drag.startWorld, [wx, wy]));
  } else if (mode === 'move') {
    const el = Scene.get(selectedId);
    if (!el) return;
    const dx = (sx - drag.start[0]) / camera.zoom;
    const dy = (sy - drag.start[1]) / camera.zoom;
    if (el.points && drag.origPoints) {
      el.points = drag.origPoints.map(p => ({ x: p.x + dx, y: p.y + dy }));
    } else {
      el.x = drag.orig.x + dx;
      el.y = drag.orig.y + dy;
    }
  } else if (mode === 'resize') {
    const el = Scene.get(selectedId);
    if (!el) return;
    const r = el.type === 'captured'
      ? resizeCaptured(drag.base, drag.handle, drag.startWorld, [wx, wy])
      : resizeLocked(drag.base, drag.handle, drag.startWorld, [wx, wy]);
    applyResize(el, r, drag.base, drag.origPoints);
  } else if (mode === 'rotate') {
    const el = Scene.get(selectedId);
    if (!el) return;
    const [cx, cy] = capturedCenter(el);
    el.rot = Math.atan2(wy - cy, wx - cx) + Math.PI / 2; // handle sits "above" the shape
  } else if (mode === 'vertex') {
    const el = Scene.get(selectedId);
    if (!el) return;
    el.points[drag.vertexIndex] = { x: wx, y: wy };
  } else if (mode === 'draw-free') {
    const pts = draft.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(wx - last.x, wy - last.y) > 0.75 / camera.zoom) {
      pts.push({ x: wx, y: wy });
    }
  }
  requestRender();
});

canvas.addEventListener('pointerup', e => {
  const [sx, sy] = localXY(e);

  if (mode === 'rclick' && e.button === 2) {
    // Right-click toolbox on an element (Q5 defaults).
    const [wx, wy] = camera.toWorld(sx, sy);
    const el = Scene.topAt(wx, wy, 6 / camera.zoom);
    if (el) {
      selectedId = el.id;
      openElementMenu(el, e.clientX, e.clientY);
    }
    requestRender();
  } else if (mode === 'draw-free') {
    const pts = draft ? draft.points : [];
    draft = null;
    if (pts.length >= 2) {
      const el = Scene.add(makeFreehand(simplify(pts, 1.5 / camera.zoom)));
      selectedId = el.id;
    }
  }
  mode = null;
  updateCursor();
  requestRender();
});

canvas.addEventListener('dblclick', () => {
  if (tool === 'polygon' && draft) closePolygon(); // double-click closes the form
});

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const [sx, sy] = localXY(e);
  camera.zoomAt(sx, sy, Math.exp(-e.deltaY * 0.0015));
  requestRender();
}, { passive: false });

canvas.addEventListener('contextmenu', e => e.preventDefault());

// BUG-0005 fix 4 (safety): a cancelled pointer must not leave the state machine stuck.
canvas.addEventListener('pointercancel', () => {
  if (mode === 'draw-free') draft = null;
  mode = null;
  updateCursor();
  requestRender();
});

// Safety net: a release outside the canvas must never leave the state machine stuck
// (stale mode would turn later hovers into resizes — BUG-0008 hypothesis class).
window.addEventListener('pointerup', () => {
  if (mode) { mode = null; updateCursor(); requestRender(); }
});





function openElementMenu(el, clientX, clientY) {
  const items = [];
  if (el.stroke) {
    items.push({ label: 'Outline', controls: outlineControls(el, requestRender) });
    items.push({ separator: true });
  }
  if (el.type === 'form' || el.type === 'freehand') {
    items.push({ label: '⧉ Capture this shape (Copy)', onClick: () => captureSelected() });
  }
  if (el.type === 'captured') {
    items.push(
      { label: 'Mirror horizontal', onClick: () => { el.flipH = !el.flipH; requestRender(); } },
      { label: 'Mirror vertical', onClick: () => { el.flipV = !el.flipV; requestRender(); } },
      { separator: true },
      { label: 'Restore original format and rotation', onClick: () => restoreOriginal(el) },
    );
  }
  items.push(
    { label: 'Duplicate', onClick: () => duplicateElement(el) },
    { label: 'Bring to front', onClick: () => reorder(el, 'front') },
    { label: 'Send to back', onClick: () => reorder(el, 'back') },
    { separator: true },
    { label: 'Delete', onClick: () => { Scene.remove(el.id); if (selectedId === el.id) selectedId = null; requestRender(); } },
  );
  showMenu(clientX, clientY, items);
}

// ---- Capture (ADR-0003): bake what is under the form into a new 'captured' element ----
export function captureSelected() {
  const el = selectedId != null ? Scene.get(selectedId) : null;
  if (!el || (el.type !== 'form' && el.type !== 'freehand')) return null;
  const b = bbox(el);
  if (b.w < 1 || b.h < 1) return null;

  // Sample at display resolution × zoom so the bake is crisp on screen.
  const scale = dpr * camera.zoom;
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.ceil(b.w * scale));
  off.height = Math.max(1, Math.ceil(b.h * scale));
  const octx = off.getContext('2d');
  octx.setTransform(scale, 0, 0, scale, -b.x * scale, -b.y * scale);
  // Clip to the shape (open strokes clip as if closed), then bake everything else.
  octx.beginPath();
  el.points.forEach((p, i) => (i === 0 ? octx.moveTo(p.x, p.y) : octx.lineTo(p.x, p.y)));
  octx.closePath();
  octx.clip();
  drawElements(octx, Scene, el, camera.zoom); // excludes the form itself; same zoom => identical on-screen strokes (BUG-0004)

  const cap = makeCaptured(off, el.points.map(p => ({ ...p })), el.stroke);
  cap.x += CAPTURE_OFFSET_PX / camera.zoom; // offset placement = direct visual feedback
  cap.y += CAPTURE_OFFSET_PX / camera.zoom;
  const added = Scene.add(cap);
  selectedId = added.id;
  requestRender();
  return added;
}

function restoreOriginal(el) {
  el.rot = 0; el.flipH = false; el.flipV = false;
  el.w = el.orig.w; el.h = el.orig.h;
  requestRender();
}

function duplicateElement(el) {
  const copy = JSON.parse(JSON.stringify({ ...el, bitmap: undefined }));
  delete copy.id;
  if (el.bitmap) copy.bitmap = el.bitmap; // images share the bitmap until M5 persistence
  if (copy.points) copy.points = copy.points.map(p => ({ x: p.x + 20, y: p.y + 20 }));
  else { copy.x += 20; copy.y += 20; }
  const added = Scene.add(copy);
  selectedId = added.id;
  requestRender();
}

function reorder(el, where) {
  Scene.elements = Scene.elements.filter(x => x !== el);
  if (where === 'front') Scene.elements.push(el);
  else Scene.elements.unshift(el);
  requestRender();
}

window.addEventListener('keydown', e => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if (e.code === 'Space' && !e.repeat) { spaceDown = true; updateCursor(); e.preventDefault(); }
  if (e.key === 'Enter' && draft && draft.type === 'polygon') closePolygon();
  if (e.key === 'Escape') {
    if (draft) cancelDraft();
    else { selectedId = null; hideMenu(); }
    requestRender();
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId != null) {
    Scene.remove(selectedId); selectedId = null; requestRender();
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C')) {
    captureSelected(); // Copy = capture the selected form (human decision Q2)
    e.preventDefault();
  }
  if (e.key === 'v' || e.key === 'V') setTool('select');
  if (e.key === 'p' || e.key === 'P') setTool('polygon');
  if (e.key === 'f' || e.key === 'F') setTool('freehand');
  if (e.key === 'z' || e.key === 'Z') setTool('zone');
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space') { spaceDown = false; updateCursor(); }
});

// ---- toolbar ----
for (const b of toolButtons) b.addEventListener('click', () => setTool(b.dataset.tool));
const quickColor = document.getElementById('quick-color');
const quickWidth = document.getElementById('quick-width');
quickColor.addEventListener('input', () => {
  const el = selectedId != null ? Scene.get(selectedId) : null;
  if (el && el.stroke) { el.stroke.color = quickColor.value; requestRender(); }
});
quickWidth.addEventListener('input', () => {
  const el = selectedId != null ? Scene.get(selectedId) : null;
  if (el && el.stroke) { el.stroke.width = +quickWidth.value; requestRender(); }
});
// BUG-0005 fix 3b: release focus after tweaking outlines so Enter/Esc/Del are never
// swallowed by the INPUT guard in the keydown handler.
quickColor.addEventListener('change', () => quickColor.blur());
quickWidth.addEventListener('change', () => quickWidth.blur());

// ---- image import (file picker + drag & drop) ----
export async function importFiles(files) {
  let n = 0;
  for (const f of files) {
    if (!f.type || !f.type.startsWith('image/')) continue;
    const bmp = await createImageBitmap(f);
    const el = Scene.add(makeImage(bmp, f.name || 'image'));
    // Place at viewport center, natural pixel size, slight stagger for multiples.
    const [cx, cy] = camera.toWorld(vw / 2, vh / 2);
    const off = (n % 5) * 30;
    el.x = cx - el.w / 2 + off;
    el.y = cy - el.h / 2 + off;
    selectedId = el.id;
    n++;
  }
  if (n) requestRender();
  return n;
}

document.getElementById('btn-import').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { importFiles([...fileInput.files]); fileInput.value = ''; });
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {
  e.preventDefault();
  if (e.dataTransfer) importFiles([...e.dataTransfer.files]);
});

// ---- M4 panel wiring ----
const zoneInfoEl = document.getElementById('zone-info');
function syncRatioButtons() {
  for (const b of document.querySelectorAll('#zonepanel [data-ratio]')) {
    b.classList.toggle('active', b.dataset.ratio === activeRatio);
  }
}
function syncMPButtons() {
  for (const b of document.querySelectorAll('#zonepanel [data-mp]')) {
    b.classList.toggle('active', +b.dataset.mp === exportMP && !freeWH);
  }
}
for (const b of document.querySelectorAll('#zonepanel [data-ratio]')) {
  b.addEventListener('click', () => {
    activeRatio = b.dataset.ratio;
    freeWH = null;
    expW.value = ''; expH.value = '';
    applyZoneRatio(RATIO_PRESETS[activeRatio]);
    syncRatioButtons(); syncMPButtons(); updateZoneInfo(); requestRender();
  });
}
for (const b of document.querySelectorAll('#zonepanel [data-mp]')) {
  b.addEventListener('click', () => {
    exportMP = +b.dataset.mp;
    freeWH = null;
    expW.value = ''; expH.value = '';
    syncMPButtons();
    ensureZone(); // picking a resolution implies wanting a zone (ADR-0004)
    const [W, H] = exportSize(); // zone now exists -> non-null
    applyExportResolution(W, H); // zone follows resolution, 1:1 with world px
    updateZoneInfo(); requestRender();
  });
}
const expW = document.getElementById('exp-w');
const expH = document.getElementById('exp-h');
function commitFreeWH() {
  const W = parseInt(expW.value, 10), H = parseInt(expH.value, 10);
  if (!(W > 0) || !(H > 0)) return;
  ensureZone(); // same rationale as the MP presets
  freeWH = [W, H];
  activeRatio = 'free';
  syncRatioButtons(); syncMPButtons();
  applyExportResolution(W, H); // ADR-0004: zone world size = export size exactly
  updateZoneInfo(); requestRender();
}
expW.addEventListener('change', commitFreeWH);
expH.addEventListener('change', commitFreeWH);
document.getElementById('btn-export').addEventListener('click', doExport);
function updateZoneInfo() {
  if (!zoneInfoEl) return;
  zoneInfoEl.textContent = zone ? zoneInfoText() : '';
}

// Hooks for automated browser checks (harmless in normal use).
window.app = {
  camera, Scene, requestRender, importFiles, setTool, captureSelected,
  exportSize, renderExport, get tool() { return tool; }, get selectedId() { return selectedId; },
  get draft() { return draft; }, get zone() { return zone; },
};

resize();
