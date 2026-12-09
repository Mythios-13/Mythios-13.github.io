// snap.js — S9 PURE module (session 6, spec locked in docs/SNAPPING_PLAN.md §5).
// No DOM, no store: grid math + alignment candidates + nearest-match. tools.js consumes it;
// app.js owns the toggles/persistence; render.js paints the (transient) guide lines.
// Client-locked rules encoded here:
//   * grid snap is GRID-ONLY ("other objects would be super messy") — element alignment lives
//     exclusively in the separate smart-guides toggle;
//   * the grid is an ADAPTIVE WORLD-unit step: base 10, doubling while a cell would render below
//     ~8 screen px, so zooming out never turns the snap into noise ("which grid as grid is
//     dynamic with zoom" — never the screen-space dot pattern itself);
//   * guides are transient: nothing here ever produces document data.
import { bboxOfElement } from './geometry.js';

export const SNAP_GRID_BASE = 10;        // world units at comfortable zoom
export const SNAP_GRID_MIN_PX = 8;       // a cell smaller than this on screen doubles the step
export const SNAP_GUIDE_TOL_PX = 6;      // guide capture radius in SCREEN px (converted by scale)

/** Adaptive world-unit grid step for the current camera scale. */
export function gridStepFor(scale, base = SNAP_GRID_BASE) {
  let step = base;
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  while (step * s < SNAP_GRID_MIN_PX) step *= 2;
  return step;
}

/** Round a world coordinate to the nearest grid multiple (both signs). */
export function snapValue(v, step) {
  return Math.round(v / step) * step;
}

/** Candidate guide lines from element bboxes: left/centre/right and top/middle/bottom per axis,
 *  PLUS the world-origin lines. Callers pass only elements that may act as targets (active layer,
 *  excluding the moving set) — S1 consistency is the caller's job, this stays pure. */
export function alignCandidates(elements) {
  const v = [0];
  const h = [0];
  for (const el of elements || []) {
    const b = bboxOfElement(el);
    if (!b) continue;
    v.push(b.x, b.x + b.w / 2, b.x + b.w);
    h.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { v, h };
}

/** Nearest edge-to-line match within `tol` (world units). positions = the moving box's proposed
 *  edge coordinates on one axis; lines = candidate line coordinates. Returns {line, delta} where
 *  delta is what must be ADDED to the edge position to land on the line, or null when nothing is
 *  within tolerance. Nearest wins when several edges match. */
export function bestMatch(positions, lines, tol) {
  let best = null;
  for (const p of positions) {
    for (const l of lines) {
      const d = l - p;
      if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.delta))) best = { line: l, delta: d };
    }
  }
  return best;
}
