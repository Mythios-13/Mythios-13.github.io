// Scene model: ordered element list (z-order = array order, last = on top).
// Element kinds (ADR-0002): image | form | freehand | captured.
import { pointsBBox, nearPath, pointInPolygon } from './geometry.js';

let nextId = 1;

export const Scene = {
  elements: [],
  add(el) { el.id = nextId++; this.elements.push(el); return el; },
  remove(id) { this.elements = this.elements.filter(e => e.id !== id); },
  get(id) { return this.elements.find(e => e.id === id) || null; },

  // Topmost element containing the world point. Images: bbox (v1). Forms/freehand:
  // exact path hit-test with tolerance tolWorld (M2, ADR-0002).
  topAt(wx, wy, tolWorld = 6) {
    for (let i = this.elements.length - 1; i >= 0; i--) {
      const el = this.elements[i];
      if (el.type === 'image') {
        const b = bbox(el);
        if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) return el;
      } else if (el.type === 'captured') {
        if (containsCaptured(el, wx, wy)) return el;
      } else if (el.points && el.points.length > 1) {
        if (nearPath(wx, wy, el.points, tolWorld, !!el.closed)) return el;
      }
    }
    return null;
  },
};

export function makeImage(bitmap, name) {
  return { type: 'image', bitmap, name, x: 0, y: 0, w: bitmap.width, h: bitmap.height };
}

// Closed polygon (click-per-click). Vertices are editable after creation.
export function makeForm(points) {
  return { type: 'form', points, closed: true, stroke: defaultStroke() };
}

// Open freehand stroke. NOT editable after creation (human decision Q3).
export function makeFreehand(points) {
  return { type: 'freehand', points, closed: false, stroke: defaultStroke() };
}

export function defaultStroke() {
  return { color: '#2f6fed', width: 2, dash: [], opacity: 1 };
}

export function bbox(el) {
  // BUG-0003 (root cause): captured points are LOCAL — world rect is x/y/w/h.
  if (el.type === 'captured') return { x: el.x, y: el.y, w: el.w, h: el.h };
  if (el.points) {
    const b = pointsBBox(el.points);
    return b.w === 0 && b.h === 0 ? { x: el.points[0].x, y: el.points[0].y, w: 0, h: 0 } : b;
  }
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}

const HANDLES = ['nw', 'ne', 'se', 'sw'];

export function handlePositions(el) {
  const b = bbox(el);
  return {
    nw: [b.x, b.y],
    ne: [b.x + b.w, b.y],
    se: [b.x + b.w, b.y + b.h],
    sw: [b.x, b.y + b.h],
  };
}

// Which corner handle (if any) is within tolWorld of the world point.
export function handleAt(el, wx, wy, tolWorld) {
  const pos = handlePositions(el);
  for (const h of HANDLES) {
    const [hx, hy] = pos[h];
    if (Math.abs(wx - hx) <= tolWorld && Math.abs(wy - hy) <= tolWorld) return h;
  }
  return null;
}

// Vertex index under the world point for editable polygons (-1 if none).
export function vertexAt(el, wx, wy, tolWorld) {
  if (el.type !== 'form' || !el.closed) return -1;
  let best = -1, bestD = tolWorld * tolWorld;
  el.points.forEach((p, i) => {
    const d = (p.x - wx) * (p.x - wx) + (p.y - wy) * (p.y - wy);
    if (d <= bestD) { bestD = d; best = i; }
  });
  return best;
}

// Aspect-locked resize: scale by distance from the fixed opposite corner (anchor).
// Pure function so it is unit-testable outside a browser (see tests/jxa_logic_test.js).
export function resizeLocked(base, handle, startWorld, curWorld) {
  const ax = handle.includes('w') ? base.x + base.w : base.x;
  const ay = handle.includes('n') ? base.y + base.h : base.y;
  const d0 = Math.hypot(startWorld[0] - ax, startWorld[1] - ay);
  const d1 = Math.hypot(curWorld[0] - ax, curWorld[1] - ay);
  const s = d0 > 1e-6 ? Math.max(0.02, d1 / d0) : 1;
  const w = Math.max(4, base.w * s);
  const h = Math.max(4, base.h * s);
  return {
    x: handle.includes('w') ? ax - w : ax,
    y: handle.includes('n') ? ay - h : ay,
    w, h,
  };
}

// Apply a resizeLocked result to an element; scales polygon vertices too.
// BUG-0008 FIX: must map from the ORIGINAL points snapshot (srcPoints), never from the
// current points — scaling current points by r/base on every move compounded
// exponentially (×4.4 over 40 moves). Images/zones were immune (absolute assignment).
export function applyResize(el, r, base, srcPoints) {
  if (el.points && el.type !== 'captured') {
    const src = srcPoints || el.points;
    const sx = r.w / base.w, sy = r.h / base.h;
    el.points = src.map(p => ({
      x: r.x + (p.x - base.x) * sx,
      y: r.y + (p.y - base.y) * sy,
    }));
  } else {
    el.x = r.x; el.y = r.y; el.w = r.w; el.h = r.h;
  }
}

// ---- Captured elements (ADR-0003): baked bitmap + shape, with rotation & mirror ----

export function makeCaptured(bitmapCanvas, worldPoints, stroke) {
  const b = pointsBBox(worldPoints);
  return {
    type: 'captured',
    bitmap: bitmapCanvas,
    // BUG-0008b: points stored in UNIT space (0..1 of w/h) so clip path and hit-test
    // scale correctly when the element is resized (old local-px points stayed fixed
    // while the bitmap stretched => mismatched clip + wrong hit region).
    points: worldPoints.map(p => ({ x: (p.x - b.x) / b.w, y: (p.y - b.y) / b.h })),
    x: b.x, y: b.y, w: b.w, h: b.h,
    rot: 0, flipH: false, flipV: false,
    orig: { w: b.w, h: b.h },          // for "restore original format and rotation"
    stroke: { ...stroke, dash: [...(stroke.dash || [])] },
  };
}

export function capturedCenter(el) {
  return [el.x + el.w / 2, el.y + el.h / 2];
}

// World point -> UNIT space (0..1 within the unrotated bbox), rotation/mirror aware.
export function worldToLocal(el, wx, wy) {
  const [cx, cy] = capturedCenter(el);
  const a = -(el.rot || 0), c = Math.cos(a), s = Math.sin(a);
  const dx = wx - cx, dy = wy - cy;
  let lx = dx * c - dy * s, ly = dx * s + dy * c;
  if (el.flipH) lx = -lx;
  if (el.flipV) ly = -ly;
  return { x: lx / el.w + 0.5, y: ly / el.h + 0.5 };
}

export function containsCaptured(el, wx, wy) {
  const l = worldToLocal(el, wx, wy);
  return pointInPolygon(l.x, l.y, el.points);
}

// World positions of the 4 corners [nw, ne, se, sw] (rotation applied; mirror doesn't move corners).
export function worldCorners(el) {
  const [cx, cy] = capturedCenter(el);
  const r = el.rot || 0, c = Math.cos(r), s = Math.sin(r);
  const local = [[-el.w/2, -el.h/2], [el.w/2, -el.h/2], [el.w/2, el.h/2], [-el.w/2, el.h/2]];
  return local.map(([lx, ly]) => [cx + lx * c - ly * s, cy + lx * s + ly * c]);
}

// Rotation handle world position: above the top-center edge, 28 screen px out.
export function rotationHandlePos(el, zoom) {
  const [cx, cy] = capturedCenter(el);
  const r = el.rot || 0;
  const d = el.h / 2 + 28 / zoom;
  // direction R(rot)·(0,-1) = (sin r, -cos r)
  return [cx + Math.sin(r) * d, cy - Math.cos(r) * d];
}

// Aspect-locked resize of a captured element, rotation-safe:
// uniform scale s about the fixed anchor corner; center follows C' = A + s(C0 - A).
export function resizeCaptured(base, handle, startWorld, curWorld) {
  const corners = worldCorners(base);
  const OPP = { nw: 'se', ne: 'sw', se: 'nw', sw: 'ne' };
  const [ax, ay] = corners[{ nw: 2, ne: 3, se: 0, sw: 1 }[handle]];
  const d0 = Math.hypot(startWorld[0] - ax, startWorld[1] - ay);
  const d1 = Math.hypot(curWorld[0] - ax, curWorld[1] - ay);
  const s = d0 > 1e-6 ? Math.max(0.02, d1 / d0) : 1;
  const w = Math.max(4, base.w * s), h = Math.max(4, base.h * s);
  const [c0x, c0y] = capturedCenter(base);
  const ncx = ax + (c0x - ax) * s, ncy = ay + (c0y - ay) * s;
  return { x: ncx - w / 2, y: ncy - h / 2, w, h };
}
