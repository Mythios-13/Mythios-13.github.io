import { worldCorners, rotationHandlePos } from './scene.js';

// Draws the whole frame: background, grid, elements (world space), overlays (screen space).
export function render(ctx, o) {
  const { camera, dpr, vw, vh, scene, selectedId, draft, zone, zoneLabel } = o;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, vw, vh);
  drawGrid(ctx, camera, vw, vh);

  const z = camera.zoom;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * camera.panX, dpr * camera.panY);
  drawElements(ctx, scene, null, z);
  if (draft) drawDraft(ctx, draft, z);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sel = selectedId != null ? scene.get(selectedId) : null;
  if (sel) drawSelection(ctx, camera, sel);
  if (zone) drawZone(ctx, camera, zone, zoneLabel);
}

// Capture-zone marker (M4): dashed magenta rect + corner handles + info label.
export function drawZone(ctx, camera, zone, label) {
  const [x0, y0] = camera.toScreen(zone.x, zone.y);
  const [x1, y1] = camera.toScreen(zone.x + zone.w, zone.y + zone.h);
  ctx.save();
  ctx.strokeStyle = '#e91e8c';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 5]);
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.setLineDash([]);
  const S = 8;
  for (const [hx, hy] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(hx - S / 2, hy - S / 2, S, S);
    ctx.strokeRect(hx - S / 2, hy - S / 2, S, S);
  }
  if (label) {
    ctx.font = '12px system-ui, sans-serif';
    const w = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.fillRect(x0, y0 - 20, w + 10, 17);
    ctx.fillStyle = '#e91e8c';
    ctx.fillText(label, x0 + 5, y0 - 7);
  }
  ctx.restore();
}

function drawGrid(ctx, camera, vw, vh) {
  // Adaptive step so grid lines stay 50..200 px apart on screen.
  let step = 100;
  while (step * camera.zoom < 50) step *= 2;
  while (step * camera.zoom > 200) step /= 2;

  const [wx0, wy0] = camera.toWorld(0, 0);
  const [wx1, wy1] = camera.toWorld(vw, vh);
  ctx.lineWidth = 1;
  for (let x = Math.floor(wx0 / step) * step; x <= wx1; x += step) {
    const sx = Math.round(x * camera.zoom + camera.panX) + 0.5;
    ctx.strokeStyle = x === 0 ? '#c9c9c9' : '#e6e6e6';
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, vh); ctx.stroke();
  }
  for (let y = Math.floor(wy0 / step) * step; y <= wy1; y += step) {
    const sy = Math.round(y * camera.zoom + camera.panY) + 0.5;
    ctx.strokeStyle = y === 0 ? '#c9c9c9' : '#e6e6e6';
    ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(vw, sy); ctx.stroke();
  }
}

// Draws all elements except `excludeEl` (used by the capture bake, ADR-0003).
// `zoom` keeps outline widths constant on screen (BUG-0004 fix: stroke.width = screen px).
export function drawElements(ctx, scene, excludeEl, zoom) {
  for (const el of scene.elements) {
    if (el === excludeEl) continue;
    if (el.type === 'image') ctx.drawImage(el.bitmap, el.x, el.y, el.w, el.h);
    else if (el.type === 'captured') drawCaptured(ctx, el, zoom);
    else drawShape(ctx, el, zoom);
  }
}

function tracePath(ctx, el) {
  const pts = el.points;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (el.closed) ctx.closePath();
}

function drawShape(ctx, el, zoom) {
  if (!el.points || el.points.length < 2) return;
  const s = el.stroke;
  tracePath(ctx, el);
  if (el.closed) { // light fill so the cutting region is visible (design choice, Journal 21:35)
    ctx.save();
    ctx.globalAlpha = 0.10 * s.opacity;
    ctx.fillStyle = s.color;
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = s.opacity;
  ctx.strokeStyle = s.color;
  // BUG-0004: constant screen width regardless of zoom.
  ctx.lineWidth = Math.max(0.5, s.width / zoom);
  ctx.setLineDash((s.dash || []).map(d => d / zoom));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

// Captured element: baked bitmap clipped to the shape, then outline; rotation & mirror.
function drawCaptured(ctx, el, zoom) {
  const [cx, cy] = [el.x + el.w / 2, el.y + el.h / 2];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(el.rot || 0);
  ctx.scale(el.flipH ? -1 : 1, el.flipV ? -1 : 1);
  const path = () => {
    ctx.beginPath();
    // UNIT-space points scaled by current w/h => clip follows resize (BUG-0008b).
    el.points.forEach((p, i) => {
      const lx = p.x * el.w - el.w / 2, ly = p.y * el.h - el.h / 2;
      if (i === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
    });
    ctx.closePath();
  };
  path();
  ctx.save();
  ctx.clip();
  ctx.drawImage(el.bitmap, -el.w / 2, -el.h / 2, el.w, el.h);
  ctx.restore();
  if (el.stroke) {
    const s = el.stroke;
    path();
    ctx.save();
    ctx.globalAlpha = s.opacity;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = Math.max(0.5, s.width / zoom); // BUG-0004: constant screen width
    ctx.setLineDash((s.dash || []).map(d => d / zoom));
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawDraft(ctx, draft, zoom) {
  // In-progress polygon/freehand: dashed preview + rubber band to cursor.
  const pts = draft.points;
  if (!pts.length) return;
  ctx.save();
  ctx.strokeStyle = '#2f6fed';
  ctx.lineWidth = 1.5 / zoom; // BUG-0004: constant screen width for the draft preview
  ctx.setLineDash([6 / zoom, 4 / zoom]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (draft.cursor) ctx.lineTo(draft.cursor.x, draft.cursor.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // First-point marker when closing is possible; filled + ringed when the cursor
  // is close enough that a click WILL close (BUG-0005: close affordance).
  if (pts.length >= 3 && draft.type === 'polygon') {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, 5 / zoom, 0, Math.PI * 2);
    ctx.stroke();
    if (draft.cursor && Math.hypot(draft.cursor.x - pts[0].x, draft.cursor.y - pts[0].y) <= 10 / zoom) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, 7 / zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd23f';
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSelection(ctx, camera, el) {
  ctx.save();
  ctx.strokeStyle = '#2f6fed';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);

  const S = 8;
  if (el.type === 'captured') {
    // Rotated rectangle + corner handles + rotation handle.
    const corners = worldCorners(el).map(([wx, wy]) => camera.toScreen(wx, wy));
    ctx.beginPath();
    corners.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [hx, hy] of corners) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(hx - S / 2, hy - S / 2, S, S);
      ctx.strokeRect(hx - S / 2, hy - S / 2, S, S);
    }
    const [rhx, shy] = camera.toScreen(...rotationHandlePos(el, camera.zoom));
    ctx.beginPath();
    const midX = (corners[0][0] + corners[1][0]) / 2, midY = (corners[0][1] + corners[1][1]) / 2;
    ctx.moveTo(midX, midY);
    ctx.lineTo(rhx, shy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rhx, shy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const b = bboxOf(el);
  const [x0, y0] = camera.toScreen(b.x, b.y);
  const [x1, y1] = camera.toScreen(b.x + b.w, b.y + b.h);
  // BUG-0007: shapes must be traced in SCREEN space — this function runs under the
  // dpr-only transform, so world coords here produced the offset "ghost" outline.
  if (el.points) {
    ctx.beginPath();
    el.points.forEach((p, i) => {
      const [px, py] = camera.toScreen(p.x, p.y);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    if (el.closed) ctx.closePath();
    ctx.stroke();
  } else ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.setLineDash([]);

  // Corner handles.
  for (const [hx, hy] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(hx - S / 2, hy - S / 2, S, S);
    ctx.strokeRect(hx - S / 2, hy - S / 2, S, S);
  }
  // Vertex handles for editable polygons only (Q3: freehand not editable).
  if (el.type === 'form' && el.closed) {
    ctx.fillStyle = '#ffd23f';
    for (const p of el.points) {
      const [px, py] = camera.toScreen(p.x, p.y);
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function bboxOf(el) {
  if (el.points) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of el.points) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}
