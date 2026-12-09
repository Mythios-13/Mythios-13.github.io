// store.js — PURE module: element CRUD, selection, z-order, undo/redo, serialization.

import { cloneStyle } from './styles.js';

export const ELEMENT_TYPES = [
  'rect', 'ellipse', 'triangle', 'diamond', 'star',
  'line', 'arrow', 'path', 'text',
  'image',                                  // F4: src is a data URL; w/h are world units
];

const HISTORY_CAP = 100;

/** REVIEWER BLOCKING-1: Node 18.4 lacks structuredClone; all model data is plain JSON.
 *  B4: exported ONCE here - tools.js used to carry a byte-identical private copy. */
export function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
// F3: schema v2 — the envelope carries layers[]; every element carries layerId.
const FILE_VERSION = 2;

export class Store {
  constructor() {
    this.elements = [];      // flat array; PAINT ORDER IS DERIVED (paintOrder): layers back->front, elements within a layer in array order (D-F3-2)
    // F3: layers[0] is the BACK-most layer; the frontmost is layers[length-1].
    // activeLayerId is NOT persisted (D-F3-1): boot/load activates the frontmost layer.
    this.layers = [{ id: 'L1', name: 'Layer 1' }];
    this.activeLayerId = 'L1';
    this.selected = new Set();
    // T6: style used for NEW shapes when nothing is selected. Single source of
    // truth shared by the live draw preview and the committed element, so what
    // you see while dragging is by construction what lands on mouseup.
    this.pendingStyle = cloneStyle();
    this._seq = 0;
    this._history = [];      // stack of serialized states (previous states)
    this._future = [];       // redo stack
    this._listeners = [];
  }

  // ---------- events ----------
  onChange(cb) { this._listeners.push(cb); return () => {
    const i = this._listeners.indexOf(cb);
    if (i >= 0) this._listeners.splice(i, 1);
  }; }
  emit(reason = 'change') { for (const cb of this._listeners) cb(reason); }

  // ---------- identity ----------
  nextId() { return `el_${++this._seq}`; }

  // ---------- F3 layers ----------
  _nextLayerNum() {
    return this.layers.reduce((m, l) => Math.max(m, Number(String(l.id).replace(/^L/, '')) || 0), 0) + 1;
  }
  /** Create a layer at the FRONT and make it active (D-F3-5); one undo step. */
  addLayer(name) {
    const n = this._nextLayerNum();
    const layer = { id: `L${n}`, name: name || `Layer ${n}` };
    this.pushState(this.snapshot());
    this.layers.push(layer);
    this.setActiveLayer(layer.id);          // clears the old selection: its objects are now non-interactive (S1)
    this.emit('layer');
    return layer;
  }
  /** Activate a layer. Same-layer set is a NO-OP; changing layers CLEARS the selection (D-F3-1/S1). */
  setActiveLayer(id) {
    if (id === this.activeLayerId) return false;
    if (!this.layers.some((l) => l.id === id)) return false;
    this.activeLayerId = id;
    this.clearSelection();
    this.emit('layer');
    return true;
  }
  renameLayer(id, name) {
    const l = this.layers.find((x) => x.id === id);
    if (!l || typeof name !== 'string' || !name.trim()) return false;
    this.pushState(this.snapshot());
    l.name = name;
    this.emit('layer');
    return true;
  }
  /** Delete a layer AND its elements as ONE undo step. The LAST layer is never removable (D-F3-5).
   *  Removing the active layer activates the frontmost remaining one (boot rule, D-F3-1). */
  removeLayer(id) {
    if (this.layers.length <= 1) return false;
    const li = this.layers.findIndex((l) => l.id === id);
    if (li < 0) return false;
    this.pushState(this.snapshot());
    this.layers.splice(li, 1);
    this.elements = this.elements.filter((e) => e.layerId !== id);
    if (this.activeLayerId === id) {
      this.activeLayerId = this.layers[this.layers.length - 1].id;
      this.clearSelection();
    } else {
      this._pruneSelection();
    }
    this.emit('layer');
    return true;
  }
  /** Swap a layer with its ADJACENT neighbour: +1 toward the front, -1 toward the back.
   *  Boundaries and unknown ids are no-ops that push NO history (L7). One undo step per real move. */
  moveLayer(id, dir) {
    const i = this.layers.findIndex((l) => l.id === id);
    if (i < 0) return false;
    const j = i + (dir > 0 ? 1 : -1);
    if (j < 0 || j >= this.layers.length) return false;
    this.pushState(this.snapshot());
    [this.layers[i], this.layers[j]] = [this.layers[j], this.layers[i]];
    this.emit('layer');
    return true;
  }
  /** Derived paint order (D-F3-2): layers back->front, elements within a layer in array order.
   *  Array#sort is stable, so same-layer relative order is preserved. Unknown layerId sorts to the BACK. */
  paintOrder() {
    const rank = new Map(this.layers.map((l, k) => [l.id, k]));
    return this.elements.slice().sort((a, b) => (rank.get(a.layerId) ?? -1) - (rank.get(b.layerId) ?? -1));
  }

  // ---------- history ----------
  /** Push a previously-captured snapshot (call BEFORE mutating). */
  pushState(serialized) {
    this._history.push(serialized);
    while (this._history.length > HISTORY_CAP) this._history.shift();
    this._future.length = 0;
  }
  // F3: snapshots carry layers + active layer so ONE undo restores structure AND membership (L6/L10).
  // _restore still accepts the LEGACY elements-only array form for robustness.
  snapshot() { return JSON.stringify({ elements: this.elements, layers: this.layers, activeLayerId: this.activeLayerId }); }
  canUndo() { return this._history.length > 0; }
  canRedo() { return this._future.length > 0; }
  undo() {
    if (!this.canUndo()) return false;
    this._future.push(this.snapshot());
    this._restore(this._history.pop());
    return true;
  }
  redo() {
    if (!this.canRedo()) return false;
    this._history.push(this.snapshot());
    this._restore(this._future.pop());
    return true;
  }
  _restore(serialized) {
    // NB-3 (review): _seq intentionally NOT rewound — ids are never reused.
    const data = JSON.parse(serialized);
    if (Array.isArray(data)) {
      this.elements = data;                                  // legacy pre-F3 snapshot form
    } else {
      this.elements = Array.isArray(data.elements) ? data.elements : [];
      if (Array.isArray(data.layers) && data.layers.length) this.layers = data.layers;
      if (typeof data.activeLayerId === 'string' && this.layers.some((l) => l.id === data.activeLayerId)) {
        this.activeLayerId = data.activeLayerId;
      } else if (!this.layers.some((l) => l.id === this.activeLayerId)) {
        this.activeLayerId = this.layers[this.layers.length - 1].id;
      }
    }
    this._pruneSelection();
    this.emit('history');
  }

  // ---------- CRUD ----------
  createElement(type, props = {}, style = {}) {
    if (!ELEMENT_TYPES.includes(type)) throw new Error(`Unknown element type: ${type}`);
    const base = { id: this.nextId(), type, x: 0, y: 0, w: 0, h: 0 };
    if (type !== 'layerless') base.layerId = this.activeLayerId;   // F3 S2: new drawings land in the ACTIVE layer
    if (type === 'line' || type === 'arrow') { base.from = { x: 0, y: 0 }; base.to = { x: 0, y: 0 }; delete base.w; delete base.h; }
    if (type === 'path') { base.points = []; delete base.w; delete base.h; }
    if (type === 'text') { base.text = 'Text'; }
    // pendingStyle sits UNDER any explicit style passed by the caller.
    const el = { ...base, ...props, style: { ...cloneStyle(this.pendingStyle), ...(style || {}) } };
    return el;
  }

  /** T6: set the style future shapes will be born with (empty-selection style bar). */
  setPendingStyle(patch) {
    this.pendingStyle = { ...this.pendingStyle, ...patch };
    return this.pendingStyle;
  }

  addElement(el) {
    this.elements.push(el);
    this.emit('add');
    return el;
  }

  get(id) { return this.elements.find((e) => e.id === id) || null; }
  indexOf(id) { return this.elements.findIndex((e) => e.id === id); }

  updateStyle(id, stylePatch) {
    const el = this.get(id);
    if (!el) return null;
    Object.assign(el.style, stylePatch);
    this.emit('style');
    return el;
  }

  deleteElements(ids) {
    const set = new Set(ids);
    this.elements = this.elements.filter((e) => !set.has(e.id));
    for (const id of set) this.selected.delete(id);
    this.emit('delete');
  }

  // ---------- selection ----------
  select(ids, { additive = false } = {}) {
    if (!additive) this.selected.clear();
    for (const id of ids) if (this.get(id)) this.selected.add(id);
    this.emit('selection');
  }
  toggleSelect(id) {
    if (!this.get(id)) return;
    this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id);
    this.emit('selection');
  }
  clearSelection() { this.selected.clear(); this.emit('selection'); }
  selectedElements() { return this.elements.filter((e) => this.selected.has(e.id)); }
  _pruneSelection() {
    for (const id of [...this.selected]) if (!this.get(id)) this.selected.delete(id);
  }

  // ---------- transforms ----------
  translateElements(ids, dx, dy) {
    const set = new Set(ids);
    for (const el of this.elements) {
      if (!set.has(el.id)) continue;
      if (el.from && el.to) { el.from.x += dx; el.from.y += dy; el.to.x += dx; el.to.y += dy; }
      else if (el.points) { for (const p of el.points) { p.x += dx; p.y += dy; } }
      else { el.x += dx; el.y += dy; }
    }
    this.emit('move');
  }

  // ---------- z-order (F3 S3: INTRA-LAYER ONLY — an element can never cross a layer boundary) ----------
  _sameLayerIndices(i) {
    const lay = this.elements[i].layerId;
    const out = [];
    for (let k = 0; k < this.elements.length; k++) if (this.elements[k].layerId === lay) out.push(k);
    return out;
  }
  bringToFront(id) {
    const i = this.indexOf(id); if (i < 0) return;
    const same = this._sameLayerIndices(i);
    if (same.length < 2 || same[same.length - 1] === i) return;      // already on top of its layer
    const [elm] = this.elements.splice(i, 1);
    let ins = -1;
    for (let k = 0; k < this.elements.length; k++) if (this.elements[k].layerId === elm.layerId) ins = k;
    this.elements.splice(ins + 1, 0, elm);
    this.emit('zorder');
  }
  sendToBack(id) {
    const i = this.indexOf(id); if (i < 0) return;
    const same = this._sameLayerIndices(i);
    if (same.length < 2 || same[0] === i) return;                    // already at the bottom of its layer
    const [elm] = this.elements.splice(i, 1);
    let ins = this.elements.findIndex((e) => e.layerId === elm.layerId);
    if (ins < 0) ins = i;
    this.elements.splice(ins, 0, elm);
    this.emit('zorder');
  }
  raise(id) {
    const i = this.indexOf(id); if (i < 0) return;
    const same = this._sameLayerIndices(i);
    const p = same.indexOf(i);
    if (p < 0 || p === same.length - 1) return;
    const j = same[p + 1];
    [this.elements[i], this.elements[j]] = [this.elements[j], this.elements[i]];
    this.emit('zorder');
  }
  lower(id) {
    const i = this.indexOf(id); if (i < 0) return;
    const same = this._sameLayerIndices(i);
    const p = same.indexOf(i);
    if (p <= 0) return;
    const j = same[p - 1];
    [this.elements[i], this.elements[j]] = [this.elements[j], this.elements[i]];
    this.emit('zorder');
  }

  // ---------- clipboard-ish ----------
  duplicateElements(ids, offset = 16) {
    const clones = [];
    for (const id of ids) {
      const src = this.get(id);
      if (!src) continue;
      const c = deepClone(src);
      c.id = this.nextId();
      if (c.from && c.to) { c.from.x += offset; c.from.y += offset; c.to.x += offset; c.to.y += offset; }
      else if (c.points) { for (const p of c.points) { p.x += offset; p.y += offset; } }
      else { c.x += offset; c.y += offset; }
      clones.push(c);
    }
    this.elements.push(...clones);
    this.select(clones.map((c) => c.id));
    this.emit('duplicate');
    return clones;
  }

  // ---------- serialization (F3: v2 envelope carries layers; v1 input migrates losslessly) ----------
  toJSON() {
    return { app: 'sketchboard', version: FILE_VERSION, layers: deepClone(this.layers), elements: deepClone(this.elements) };
  }
  fromJSON(data) {
    if (!data || !Array.isArray(data.elements)) throw new Error('Invalid document: missing elements[]');
    for (const el of data.elements) {
      if (!el || typeof el !== 'object' || !ELEMENT_TYPES.includes(el.type)) {
        throw new Error(`Invalid document: bad element type ${el && el.type}`);
      }
    }
    if (Array.isArray(data.layers) && data.layers.length) {
      this.layers = deepClone(data.layers);
      for (const el of data.elements) {
        if (!this.layers.some((l) => l.id === el.layerId)) throw new Error(`Invalid document: element ${el.id} references unknown layer ${el.layerId}`);
      }
    } else {
      // v1 (or layer-less) input: ONE default layer, every element stamped into it — lossless by construction.
      this.layers = [{ id: 'L1', name: 'Layer 1' }];
      for (const el of data.elements) if (!el.layerId) el.layerId = 'L1';
    }
    this.activeLayerId = this.layers[this.layers.length - 1].id;   // D-F3-1: frontmost is active; NOT persisted
    this.elements = deepClone(data.elements);
    this._seq = this.elements.reduce((m, e) => {
      const n = Number(String(e.id || '').replace(/^el_/, ''));
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    this.selected.clear();
    this._history.length = 0;
    this._future.length = 0;
    this.emit('load');
    return this;
  }
}

function clampInt(v, lo, hi) { return Math.min(hi, Math.max(lo, Math.trunc(v))); }
