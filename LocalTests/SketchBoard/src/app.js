// app.js — THIN DOM glue. All logic lives in pure modules; this file only wires
// events -> ToolManager/Store/Viewport and re-renders from model state.
// SECURITY RULE (enforced by tester): user data NEVER interpolates into innerHTML.
// innerHTML is allowed ONLY for output of render.js (which escapes) on <svg> nodes.

import { Store } from './store.js';
import { Viewport } from './viewport.js';
import { ToolManager, TOOLS, ZOOM_FACTOR } from './tools.js';
import { normalizeRect } from './geometry.js';   // B3/NB-2: preview normalization reuses the PURE module (private copy deleted)
import { sceneToSvg, selectionOverlaySvg, gridMarkup, elementToSvg } from './render.js';   // Q2 stage 2: swatch builders' render deps moved to swatchGallery.js
import { DEFAULT_STYLE, FONT_FAMILIES, collectUsedStyles, collectPresetStyles, styleKeyOf, swatchPatchOf } from './styles.js';
import { buildSvgDocument, buildDownloadName, pngPixelSize, exportBounds } from './export.js';
import { el } from './domUtil.js';   // Q2 stage 2: single DOM-factory definition
import { browserLoadImageFile, pickImageData } from './imagePicker.js';   // Q2 stage 3: F4 picker seam extracted
import { buildSwatchBox, makeSwatchButton, styleBits } from './swatchGallery.js';   // Q2 stage 2: S6 builders extracted
import { buildHelpPanel } from './helpPanel.js';   // Q2 stage 1: S7 manual builder extracted (wiring stays here)
import { buildLayersPanel } from './layersPanel.js';   // F3: layer management panel (own module per review_Q2_split observation #4)
import { STORAGE_KEY, loadSavedDoc, migrateSavedDoc, migrateDocString, inspectSavedDoc, inspectDocString, isProtectedStatus, isResetRequested, createAutosave, DEFAULT_DEBOUNCE_MS,
  // S9: user snapping preferences live under their OWN key (never in the doc envelope).
  loadPrefs, savePrefs } from './persistence.js';

export const SHORTCUT_TOOLS = { v: 'select', h: 'hand', r: 'rect', o: 'ellipse', l: 'line', a: 'arrow', p: 'path', t: 'text' };
export const TRIANGLE_SHORTCUT = 'y';
// NOTE (tester T4): 'd' is RESERVED for Ctrl+D duplicate — never a bare tool key.
export const EXTRA_TOOL_SHORTCUTS = { j: 'diamond', k: 'star', i: 'image' };
// T10 round-4 diagnostic marker (session 6): a cache-busting build tag. If a browser keeps
// serving an OLD app.js after a refresh, __sketchboard.build tells us instantly instead of
// another blind fix round. Exposed on window.__sketchboard at boot (see diagnostic seam).
export const APP_BUILD = 'session6-t10fix';
// T10 round 4: the NATIVE double-click criteria we reproduce ourselves when the browser cannot
// deliver dblclick at all. Client probe evidence: pressing on <text> glyphs fires mousedown+mouseup
// but NO click/dblclick, because press #1's render() replaces gScene.innerHTML and destroys the
// target node before press #2 lands. ~500ms / ~5px screen distance matches platform conventions.
const TEXT_DBLCLICK_MAX_MS = 500;
const TEXT_DBLCLICK_MAX_PX = 5;
/** NB-9 (client): THE ONE authoritative keymap. Before this, TRIANGLE_SHORTCUT lived OUTSIDE
 *  both maps and every consumer spread them by hand - so 'y' was exported, documented-ish,
 *  unit-tested AS DATA (app.test.js:118 built its own merged object) and yet never consulted by
 *  the keydown handler: pressing y did nothing. Both consumers (keydown + the generated manual)
 *  now read THIS map, and tests/nb_fixes.test.js PRESSes every key to prove behaviour, not data. */
export const LIVE_TOOL_SHORTCUTS = { ...SHORTCUT_TOOLS, ...EXTRA_TOOL_SHORTCUTS, [TRIANGLE_SHORTCUT]: 'triangle' };

/** S6c (client): below this window width the style bar genuinely cannot fit its ten
 *  controls AND two miniature galleries, so the galleries fold behind a dropdown toggle.
 *  Exported so the BOUNDARY is testable instead of guessed - and the boundary belongs to
 *  the INLINE side (>= threshold stays inline, preserving instant availability).
 *  Chosen from the bar's own budget: ~10 controls (~500px) + two galleries (~600px) +
 *  chrome, rounded down to a value where overflow is certain rather than possible. */
export const COMPACT_MAX_WIDTH = 1000;

// NB-3 (backlog CLOSED session 6): the wheel-tuning numbers were magic literals inside
// wheelFactor(); named here so their meaning lives at the definition site. Values UNCHANGED —
// behaviour pinned by app.test.js ('line-deltaMode amplified ~40x') stays green untouched.
export const WHEEL_LINE_MODE_PX = 40;         // deltaMode 1 (DOM_DELTA_LINE): lines -> pixel-equivalent per notch
export const WHEEL_PINCH_INTENSITY = 2.5;     // ctrlKey (trackpad pinch) multiplies zoom intensity

/** Wheel -> zoom factor. ctrlKey = trackpad pinch. deltaMode 1 = lines. */
export function wheelFactor(deltaY, deltaMode, ctrlKey) {
  const unit = deltaMode === 1 ? WHEEL_LINE_MODE_PX : 1;
  const intensity = ctrlKey ? WHEEL_PINCH_INTENSITY : 1;
  return Math.pow(ZOOM_FACTOR, -deltaY * unit * intensity);
}

/** True when focus is in a field — global shortcuts must not steal keys. */
export function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
// Upper bound on waiting for the raster Image to settle (T8/H-B). Generous enough for
// slow machines, short enough that the user is never left staring at nothing.
const PNG_RASTER_TIMEOUT_MS = 10000;

/**
 * @param {Element} root
 * @param {object} [deps] injectable environment, so the shell is testable headless:
 *   { storage, hash, download, ImageCtor, createCanvas, CanvasCtor, debounceMs }
 * Defaults resolve lazily against window/document, so boot(root) keeps working under
 * Node exactly as it did before T7 (all pre-existing suites depend on it).
 */
export function boot(root, deps = {}) {
  const env = resolveEnv(deps);
  const store = new Store();
  const viewport = new Viewport(0, 0, 1);
  const size = () => ({ width: root.clientWidth || 1280, height: root.clientHeight || 800 });
  const tools = new ToolManager(store, viewport, { getSize: size });
  // S9: restore the user's snapping prefs (menu checkmark toggles; BOTH default OFF per client).
  const s9prefs = loadPrefs(env.storage);
  tools.snapPrefs.grid = s9prefs.grid;
  tools.snapPrefs.guides = s9prefs.guides;

  // ---------- skeleton ----------
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'board');
  const gGrid = document.createElementNS(SVG_NS, 'g');
  const gScene = document.createElementNS(SVG_NS, 'g');
  gScene.setAttribute('transform-origin', '0 0');
  const gOverlay = document.createElementNS(SVG_NS, 'g');
  svg.append(gGrid, gScene, gOverlay);

  const toolbar = el('div', 'toolbar');
  for (const [label, tool] of [['⬚','select'],['✋','hand'],['▭','rect'],['◯','ellipse'],['△','triangle'],['◇','diamond'],['★','star'],['╱','line'],['➔','arrow'],['✎','path'],['T','text'],['🖼','image']]) {
    const b = el('button', 'tool-btn'); b.textContent = label; b.dataset.tool = tool;
    b.title = tool; b.addEventListener('click', () => setTool(tool));
    toolbar.appendChild(b);
  }

  const topbar = el('div', 'topbar');
  const mkInput = (type, title) => { const i = document.createElement('input'); i.type = type; i.title = title; i.className = 'style-input'; return i; };
  const fillIn = mkInput('color', 'Fill color'); fillIn.value = DEFAULT_STYLE.fill;
  const fillOn = mkInput('checkbox', 'Fill enabled'); fillOn.checked = true;
  const strokeIn = mkInput('color', 'Stroke color'); strokeIn.value = DEFAULT_STYLE.stroke;
  const strokeOn = mkInput('checkbox', 'Stroke enabled'); strokeOn.checked = true;
  const widthIn = mkInput('range', 'Stroke width'); widthIn.min = '0'; widthIn.max = '40'; widthIn.value = '2';
  const opacityIn = mkInput('range', 'Opacity'); opacityIn.min = '0'; opacityIn.max = '1'; opacityIn.step = '0.05'; opacityIn.value = '1';
  const dashSel = document.createElement('select'); dashSel.className = 'style-input'; dashSel.title = 'Dash';
  for (const d of ['solid', 'dashed', 'dotted']) { const o = document.createElement('option'); o.value = d; o.textContent = d; dashSel.appendChild(o); }
  dashSel.value = 'solid';   // explicit: real DOM auto-picks the first option, stubs do not —
                             // init makes the toolbar definition identical in both worlds
  const radiusIn = mkInput('number', 'Corner radius (rect)'); radiusIn.min = '0'; radiusIn.max = '200'; radiusIn.value = '0';
  const fontSel = document.createElement('select'); fontSel.className = 'style-input'; fontSel.title = 'Font';
  for (const f of FONT_FAMILIES) { const o = document.createElement('option'); o.value = f; o.textContent = f.split(',')[0].replace(/"/g, ''); fontSel.appendChild(o); }
  fontSel.value = FONT_FAMILIES[0];   // deterministic default (same reason as dashSel)
  const fsIn = mkInput('number', 'Font size'); fsIn.min = '6'; fsIn.max = '400'; fsIn.value = String(DEFAULT_STYLE.fontSize);
  // ---------------------------------------------------------------------------
  // S6 (client, session 5): RECENT STYLES + PRESET GALLERIES replace both the old
  // "Apply style" button (made meaningless by the mirror fix - selecting an object now
  // restores its style into the bar, so "apply the bar" became a no-op) and the bare
  // <select> preset chooser. Each entry is a MINIATURE of the style, painted by
  // render.swatchMarkup (same renderer as real artwork -> same escaping, same colours).
  //   * Recent  = every distinct style actually in use in the drawing, document order of
  //               first use, rebuilt on every render() behind a signature cache.
  //   * Presets = the built-in STYLE_PRESETS, rendered identically (client: "exactly the
  //               same, with a miniature preview").
  // Clicking either applies that style to the CURRENT SELECTION (no selection => inert,
  // see D-S6-3). Two separate boxes, side by side, at the end of the bar.
  // ---------------------------------------------------------------------------
  const recentBox = buildSwatchBox('recent-styles', 'Recent');
  const presetGallery = buildSwatchBox('preset-styles', 'Presets');
  // S6c (client): on a narrow window the two galleries would push the ten live controls off
  // screen, so they live inside ONE collapsible container with a toggle. Deliberate design:
  //   * WIDE  -> container is plain static content, toggle hidden: zero extra clicks, the
  //              "instantly available" behaviour the client asked to keep.
  //   * NARROW-> toggle appears, container starts CLOSED and opens over the canvas.
  // The swatches themselves are ALWAYS in the DOM and clickable either way - collapsing is
  // a visual accommodation, never a behavioural one (pinned by S6c-4).
  const galleryWrap = el('div', 'style-gallery');
  galleryWrap.append(recentBox.box, presetGallery.box);
  const galleryToggle = el('button', 'gallery-toggle', '\u25be styles');
  galleryToggle.type = 'button';
  galleryToggle.title = 'Show or hide style galleries';
  galleryToggle.setAttribute('aria-expanded', 'false');
  galleryToggle.hidden = true;                       // wide screens never see it
  galleryToggle.addEventListener('click', () => {
    const open = !galleryWrap.classList.contains('open');
    galleryWrap.classList.toggle('open', open);
    galleryToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  topbar.append(fillOn, fillIn, strokeOn, strokeIn, widthIn, opacityIn, dashSel, radiusIn, fontSel, fsIn, galleryToggle, galleryWrap);

  const hud = el('div', 'hud');
  // F7: double-click the status bar -> zoom to exactly 100%, anchored at the window
  // centre (the world point you are looking at stays put). Assigning scale = 1 outright
  // instead of zoomAt(c, c, 1/scale) avoids float dust when scale is already ~1.
  hud.title = 'Double-click to reset zoom to 100%';
  hud.addEventListener('dblclick', () => {
    if (viewport.scale === 1) { toast('Already at 100% zoom'); return; }   // idempotent, no churn
    const W = root.clientWidth || 1280, H = root.clientHeight || 800;
    const centreWorldBefore = viewport.screenToWorld({ x: W / 2, y: H / 2 });
    viewport.scale = 1;
    viewport.x = W / 2 - centreWorldBefore.x;      // re-anchor: centre point stays centred
    viewport.y = H / 2 - centreWorldBefore.y;
    render();                                      // refresh overlay + status line first...
    toast('Zoom reset to 100%');                   // ...THEN toast: render() rewrites hud text
  });
  const panel = el('div', 'props-panel'); panel.hidden = true;
  root.append(svg, toolbar, topbar, hud, panel);

  // ---------- burger menu (T7) ----------
  // Built with DOM APIs + textContent ONLY. No innerHTML here: the app.test.js
  // whitelist permits innerHTML solely for render.js output on <svg> nodes.
  const burger = el('button', 'burger', '\u2630');
  burger.title = 'Menu';
  const menu = el('div', 'menu open');            // stakeholder: "auto open"
  const MENU_ACTIONS = [
    ['save-disk', 'Save to disk'],      // F6: writes the localStorage envelope to a .json
    ['open-disk', 'Open from disk'],    // F6: reads one back, validated before applying
    ['export-png', 'Save as PNG'],
    ['export-svg', 'Save as SVG'],
    ['go-center', 'Go to center'],
    ['clear', 'Clear canvas'],
    ['help', 'Manual & keys'],           // S7: in-app reference card (client request)
    // S8 (client mockup): the 'Layers…' entry is REMOVED — layers now have their own toggle
    // button next to the burger. Menu pin widened 7->8 by F3, narrowed back 8->7 here deliberately.
    ['snap-grid', 'Snap to grid'],       // S9: checkmark toggle (client Q1: "in the menu check marks")
    ['smart-guides', 'Smart guides'],    // S9: checkmark toggle; both DEFAULT OFF (client decision)
  ];
  for (const [action, label] of MENU_ACTIONS) {
    const b = el('button', 'menu-item', label);
    b.dataset.action = action;
    b.addEventListener('click', () => runMenuAction(action));
    menu.appendChild(b);
  }
  // S9: checkmark state for the two snapping toggles. aria-pressed mirrors the ✓ so assistive
  // tech announces state; labels are re-rendered from prefs on every toggle and once at boot.
  const menuCheckButtons = {};
  for (const b of menu.children) {
    if (b.dataset && (b.dataset.action === 'snap-grid' || b.dataset.action === 'smart-guides')) menuCheckButtons[b.dataset.action] = b;
  }
  function syncMenuChecks() {
    const set = (action, on, label) => {
      const b = menuCheckButtons[action];
      if (!b) return;
      b.textContent = on ? `${label} \u2713` : label;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    set('snap-grid', tools.snapPrefs.grid, 'Snap to grid');
    set('smart-guides', tools.snapPrefs.guides, 'Smart guides');
  }
  syncMenuChecks();   // initial state from the persisted prefs (applied right after ToolManager)

  burger.addEventListener('click', () => {
    menu.classList.toggle('open', !menu.classList.contains('open'));
    syncLayersPlacement();   // S8 round 2: the card follows the menu (below it when open, up when closed)
  });
  // S8 (client mockup): dedicated Layers toggle icon, LEFT of the burger. Glyph ⧉ (two joined
  // squares — classic layers mark); title carries the name for hover/AT. Wiring target is the
  // hoisted toggleLayers() declared further down (function declarations hoist within boot()).
  const layersBtn = el('button', 'layers-btn', '\u29C9');
  layersBtn.title = 'Layers';
  layersBtn.addEventListener('click', () => toggleLayers());
  root.append(layersBtn, burger, menu);

  // MAJOR-4: while a payload we cannot represent sits under our key, the board is
  // READ-ONLY and the HUD carries a PINNED explanation. Pinning matters: render()
  // rewrites the HUD every frame, an unpinned toast would be clobbered instantly.
  let readOnly = false;
  let pinnedMsg = null;
  function toast(msg) { if (!pinnedMsg) hud.textContent = msg; }
  function pinMessage(msg) { pinnedMsg = msg; hud.textContent = msg; }

  // ---------- S7: in-app manual (builder extracted to helpPanel.js in Q2 stage 1; wiring stays here) ----------
  let helpPanel = null;
  // Built AT BOOT (hidden), not lazily: the reference card is part of the shell, so it exists
  // for inspection/keyboard focus from the first frame, and exactly one node can ever exist.
  helpPanel = buildHelpPanel({ liveShortcuts: LIVE_TOOL_SHORTCUTS });
  root.appendChild(helpPanel);
  function toggleHelp() { helpPanel.hidden = !helpPanel.hidden; }

  // ---------- F3: layers panel (builder lives in layersPanel.js; wiring stays here) ----------
  const layersUI = buildLayersPanel({ store, render });
  root.appendChild(layersUI.panel);
  function toggleLayers() { layersUI.toggle(); }
  // S8 position round 2 (client): the card parks BELOW the burger menu while it is open and moves
  // up under the icon row when closed. Class-driven on purpose: the DOM stub has no layout engine
  // (offsetHeight reads 0), so CSS owns the pixels and this line owns the STATE - testable headlessly.
  // (Function declaration hoists within boot(); the burger handler above only runs after boot.)
  function syncLayersPlacement() {
    layersUI.panel.classList.toggle('below-menu', menu.classList.contains('open'));
  }
  syncLayersPlacement();   // initial state: the menu AUTO-OPENS at boot (T7), so start parked below it

  function runMenuAction(action) {
    switch (action) {
      case 'export-svg': return doExportSvg();
      case 'export-png': return doExportPng();
      case 'go-center': return doGoCenter();
      case 'clear': return doClearCanvas();
      case 'save-disk': return doSaveDisk();
      case 'open-disk': return doOpenDisk();
      case 'help': return toggleHelp();
      // S8: no 'layers' case — the menu entry was removed by client request; the dedicated
      // .layers-btn below calls toggleLayers() directly (runMenuAction is menu-only now).
      // S9: the two snapping toggles flip the live pref, persist under their OWN key, and repaint.
      case 'snap-grid':
        tools.snapPrefs.grid = !tools.snapPrefs.grid;
        savePrefs(env.storage, tools.snapPrefs);
        syncMenuChecks(); render(); return undefined;
      case 'smart-guides':
        tools.snapPrefs.guides = !tools.snapPrefs.guides;
        savePrefs(env.storage, tools.snapPrefs);
        syncMenuChecks(); render(); return undefined;
      default: return undefined;
    }
  }

  function docTitle() { return 'sketchboard'; }

  function doExportSvg() {
    try {
      const body = buildSvgDocument(store.elements);
      env.download(buildDownloadName({ base: docTitle(), format: 'svg' }), body, 'image/svg+xml;charset=utf-8');
      toast(`SVG exported (${store.elements.length} objects)`);
    } catch (e) { toast('SVG export failed: ' + e.message); }
  }

  function doExportPng() {
    // PNG derives FROM the SVG document, so the two formats can never disagree (R2).
    try {
      const svgBody = buildSvgDocument(store.elements);
      const bbox = exportBounds(store.elements);
      const scale = Math.max(1, viewport.scale);
      const { width, height } = pngPixelSize(bbox, scale);
      if (typeof env.ImageCtor !== 'function' || typeof env.createCanvas !== 'function') {
        toast('PNG export needs a browser canvas (no Image/canvas available)');
        return;
      }
      rasterizePng({ svgBody, width, height }).then(
        () => toast(`PNG exported (${width}\u00d7${height})`),
        (e) => toast('PNG export failed: ' + (e && e.message))
      );
    } catch (e) { toast('PNG export failed: ' + e.message); }
  }

  /** Glue only: SVG -> data URL -> Image -> canvas -> blob -> download. Never throws sync. */
  function rasterizePng({ svgBody, width, height }) {
    return new Promise((resolve, reject) => {
      // T8/H-B: if the Image never fires onload OR onerror (malformed SVG data URLs do
      // this in Firefox/Safari), a bare promise hangs forever and the user sees NO
      // feedback at all -- indistinguishable from a dead button. So we race a watchdog.
      let settled = false;
      let watchdog = null;
      const done = (fn) => (arg) => {
        if (settled) return;
        settled = true;
        if (watchdog !== null) clearTimeout(watchdog);
        fn(arg);
      };
      const resolveOnce = done(resolve);
      const rejectOnce = done(reject);
      const timeoutMs = Number.isFinite(env.pngRasterTimeoutMs) && env.pngRasterTimeoutMs > 0
        ? env.pngRasterTimeoutMs : PNG_RASTER_TIMEOUT_MS;
      watchdog = setTimeout(() => rejectOnce(new Error('timed out rasterizing the image')), timeoutMs);

      const img = new env.ImageCtor();
      img.onload = () => {
        try {
          // T8/BLOCKING-1: never `new window.HTMLCanvasElement()` — that is an illegal
          // constructor in every real browser. The factory owns the resolution order.
          const canvas = env.createCanvas();
          if (!canvas || typeof canvas.getContext !== 'function') {
            throw new Error('canvas unavailable');
          }
          canvas.width = width; canvas.height = height;   // set dims BEFORE touching ctx
          const ctx = canvas.getContext('2d');
          if (!ctx || typeof ctx.drawImage !== 'function') {
            throw new Error('2d context unavailable');
          }
          // T8/BLOCKING-2: PNG has no alpha page behind it — an unfilled canvas reads as
          // black in most viewers. Opaque white first, artwork second.
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          if (typeof canvas.toBlob === 'function') {
            canvas.toBlob((blob) => {
              // T8/H-A: browsers call this callback with NULL when encoding fails.
              // Downloading null while toasting "PNG exported" is a silent-success lie.
              if (!blob) { rejectOnce(new Error('canvas produced no image data')); return; }
              try {
                env.download(buildDownloadName({ base: docTitle(), format: 'png' }), blob, 'image/png');
                resolveOnce(blob);
              } catch (e) { rejectOnce(e); }
            }, 'image/png');
          } else {
            const url = canvas.toDataURL();                       // may throw (tainted canvas)
            if (typeof url !== 'string' || !url) {
              rejectOnce(new Error('canvas produced no image data'));
              return;
            }
            env.download(buildDownloadName({ base: docTitle(), format: 'png' }), url, 'image/png');
            resolveOnce(null);
          }
        } catch (e) { rejectOnce(e); }
      };
      img.onerror = () => rejectOnce(new Error('could not rasterize the SVG'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgBody);
    });
  }

  function doGoCenter() {
    viewport.x = 0; viewport.y = 0;                 // scale PRESERVED (stakeholder wording)
    render();
    toast('Recentred');
  }

  function doClearCanvas() {
    // pushState BEFORE mutating -> one Ctrl+Z brings everything back, so no confirm()
    // dialog is needed (and a blocking modal would be untestable here anyway).
    store.pushState(store.snapshot());
    store.elements = [];
    store.clearSelection();
    panel.hidden = true;
    closeTextEditor();
    autosave.flush();
    render();
    toast('Canvas cleared (Ctrl+Z to undo)');
  }

  // ---------- F6: save / load the DOCUMENT to/from disk ----------
  // The file format IS the localStorage envelope (client decision): store.toJSON()
  // bytes, validated on the way in by inspectDocString - the SAME brain that guards
  // the storage door (MAJOR-4). One contract, two doors.
  function doSaveDisk() {
    try {
      const text = JSON.stringify(store.toJSON());                       // single source of truth
      const name = buildDownloadName({ base: docTitle(), format: 'json' });
      Promise.resolve(env.saveFile(name, text, 'application/json;charset=utf-8'))
        .then(() => toast(`Saved ${name} (${store.elements.length} objects)`))
        .catch((e) => toast(`Save failed: ${e && e.message ? e.message : e}`));   // never reject at click site (F6-8)
    } catch (e) {
      toast(`Save failed: ${e && e.message ? e.message : e}`);
    }
  }

  async function doOpenDisk() {
    let picked = null;
    try {
      picked = await env.openFile();                                     // null = user cancelled (F6-6)
    } catch (e) {
      toast(`Could not open file: ${e && e.message ? e.message : e}`);
      return;
    }
    if (!picked || typeof picked.text !== 'string') return;              // cancel: silent no-op
    const verdict = inspectDocString(picked.text);                       // validate BEFORE touching anything
    let docText = picked.text;
    if (verdict.status === 'older-version') {
      // F3-PIN-1: v1 files auto-migrate at the disk door too (client S4). Refusal toasts and
      // leaves the board untouched exactly like any other bad file (F6-4) — no lock on refusal.
      const m = migrateDocString(picked.text);
      if (m.status !== 'ok') {
        toast(`Cannot open ${picked.name || 'file'}: ${diskRefusalReason(m)}`);
        return;
      }
      docText = JSON.stringify(m.doc);
    } else if (verdict.status !== 'ok') {
      toast(`Cannot open ${picked.name || 'file'}: ${diskRefusalReason(verdict)}`);
      return;                                                            // board/storage untouched (F6-4)
    }
    const prevSnapshot = store.snapshot();                               // capture BEFORE mutating...
    try {
      store.fromJSON(JSON.parse(docText));                               // ...fromJSON clears history itself,
      store.pushState(prevSnapshot);                                     // so the undo point is pushed AFTER (D-F6-2)
    } catch (e) {
      toast(`Cannot open ${picked.name || 'file'}: damaged despite validation (${e && e.message ? e.message : e})`);
      return;
    }
    if (readOnly) {                                                      // D-F6-1: a good file heals the lock
      readOnly = false;
      pinnedMsg = null;
    }
    closeTextEditor();
    closePanel();
    render();
    toast(`Opened ${picked.name || 'file'} (${store.elements.length} objects)`);
  }

  /** Why a FILE was refused, in user words. Same family as readOnlyReason (MAJOR-4). */
  function diskRefusalReason(verdict) {
    switch (verdict.status) {
      case 'malformed': return 'not valid SketchBoard JSON';
      case 'foreign': return `belongs to another app (${verdict.reason})`;
      case 'newer-version': return `saved by a newer version (${verdict.reason})`;
      case 'bad-version': return `invalid version (${verdict.reason})`;
      case 'older-version': return `uses an old schema (${verdict.reason}) this build cannot migrate yet`;
      case 'bad-element': return `contains unknown element type "${verdict.reason}"`;
      default: return 'cannot be understood';
    }
  }

  // ---------- rendering ----------
  let preview = null; // transient drag preview descriptor
  // T10 r4 double-press detection state (evaluated in the window mouseup handler below):
  let pressStart = null;     // {t,x,y} of the current left-button press on the scene, else null
  let lastTinyPress = null;  // {t,x,y} of the previous completed tiny press, else null
  function render() {
    const { width, height } = size();
    svg.setAttribute('width', width); svg.setAttribute('height', height);
    gGrid.innerHTML = gridMarkup(viewport, width, height);          // SAFE: generated coords
    // CAMERA INVARIANT (T5): scene content, selection chrome and drag previews are
    // ALL authored in WORLD coordinates, so every world-space layer must carry the
    // identical camera transform. Derive it ONCE and assign to both groups — two
    // separate literals here is exactly how the overlay drifted out of place.
    const cameraTransform = `translate(${viewport.x} ${viewport.y}) scale(${viewport.scale})`;
    gScene.setAttribute('transform', cameraTransform);
    gOverlay.setAttribute('transform', cameraTransform);
    gScene.innerHTML = sceneToSvg(store.paintOrder());                // F3 D-F3-2: paint order is DERIVED (layers back->front, elements within a layer in array order). SAFE: render.js escapes all user data
    // S9: third argument = transient smart-guide lines (empty unless a guided move drag is live).
    // The innerHTML whitelist pin still matches this exact call shape — no security widening.
    gOverlay.innerHTML = selectionOverlaySvg(store.selectedElements(), viewport.scale, tools.activeGuides) + previewMarkup();
    hud.textContent = pinnedMsg || `${store.elements.length} objects · zoom ${(viewport.scale * 100).toFixed(0)}% · ${tools.tool}`;
    syncToolbar();
    syncStyleControls();                                      // S5-UI: bar mirrors the selection
    syncSwatchGalleries();                                    // S6: recent + preset miniatures
    layersUI.sync();                                          // F3: layer rows (signature-guarded)
    syncResponsiveBar();                                      // S6c: fold galleries when narrow
    if (editingId) positionTextEditor();                      // T5-A6: editor tracks camera
  }
  function previewMarkup() {
    if (!preview) return '';
    // T6: shapes are previewed by RENDERING A REAL MODEL ELEMENT through the same
    // renderer as the committed scene (render.elementToSvg). There is deliberately
    // no second copy of the geometry maths here - that duplication is what made
    // every drag tool paint a generic bounding box, and made the freehand ghost a
    // polyline while the commit was a smoothed bezier.
    if (preview.kind === 'shape' && preview.el) {
      return `<g class="preview" opacity="0.85">${elementToSvg(preview.el)}</g>`;
    }
    if (preview.kind === 'freehand' && preview.points && preview.points.length > 1) {
      const d = 'M ' + preview.points.map((p) => `${p.x} ${p.y}`).join(' L ');
      return `<path class="preview" d="${d}" fill="none" stroke="#2563eb" stroke-width="${2 / viewport.scale}"/>`;
    }
    if (preview.kind === 'text' && preview.at) {
      const a = preview.at, c = 1 / viewport.scale;                 // world-space caret, constant on screen
      return `<line class="preview" x1="${a.x}" y1="${a.y - 12 * c}" x2="${a.x}" y2="${a.y + 12 * c}" stroke="#2563eb" stroke-width="${2 * c}"/>`
        + `<circle class="preview" cx="${a.x}" cy="${a.y}" r="${3 * c}" fill="none" stroke="#2563eb" stroke-width="${1.5 * c}"/>`;
    }
    // Marquee is a selection AFFORDANCE, not a shape: it must stay a plain dashed
    // rect and must never be routed through the shape renderer (T6-6 guard).
    if (preview.kind === 'marquee' && preview.rect) {
      const r = preview.rect;
      return `<rect class="marquee" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="rgba(37,99,235,.06)" stroke="#2563eb" stroke-dasharray="${4 / viewport.scale} ${3 / viewport.scale}"/>`;
    }
    return '';
  }
  /** S5-F4c: provisional image element for the PLACE ghost. Centring rule MUST match the
   *  stamp in tools.pointerDown (world - natural/2); kept beside the other preview builders
   *  so preview and commit stay siblings. */
  function imagePreviewElement(p, world) {
    if (!p) return null;
    return store.createElement('image', {
      x: world.x - p.width / 2, y: world.y - p.height / 2,
      w: p.width, h: p.height, src: p.src,
    });
  }
  /** Build the provisional model element for a drag-create preview (T6). */
  function shapePreviewElement(shapeType, rect) {
    if (!rect) return null;
    if (shapeType === 'line' || shapeType === 'arrow') {
      return store.createElement(shapeType, { from: { ...rect.from }, to: { ...rect.to } });
    }
    const n = normalizeRect(rect);   // B3/NB-2: identical maths, ONE definition (geometry.js)
    if (!(n.w > 0) || !(n.h > 0)) return null;
    return store.createElement(shapeType, { x: n.x, y: n.y, w: n.w, h: n.h });
  }

  function syncToolbar() {
    // A11Y-2: aria-pressed mirrors the visual active state so screen readers announce WHICH tool
    // is selected (the class alone is invisible to AT). Runs from render(), same cadence as before.
    for (const b of toolbar.querySelectorAll('.tool-btn')) {
      const on = b.dataset.tool === tools.tool;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function setTool(t) {
    tools.setTool(t); closePanel(); closeTextEditor(); render();
    // F4: the image tool pops the file picker IMMEDIATELY (client brief: "popup to load
    // a file"). Cancel keeps the tool armed-but-empty: pressing canvas does nothing.
    if (t === 'image' && !tools.pendingImage) void armImagePicker();
  }

  // ---------- S6: style swatch galleries (recent styles + presets) ----------
  /** The FULL toolbar definition (spec §2.1): nine controls -> ten style keys.
   *  Excluded by decision D-F2-1: the preset chooser (no standing value). */
  function toolbarStylePatch() {
    return {
      fill: fillIn.value, fillEnabled: !!fillOn.checked,
      stroke: strokeIn.value, strokeEnabled: !!strokeOn.checked,
      strokeWidth: Number(widthIn.value), opacity: Number(opacityIn.value),
      dash: dashSel.value, radius: Number(radiusIn.value),
      fontFamily: fontSel.value, fontSize: Number(fsIn.value),
    };
  }
  /** S5-UI (client ask #3): "when drawing a new form it always follows what is selected
   *  in the style toolbar". Two halves make that true, and both run through here:
   *   (a) every control change writes the bar into store.pendingStyle as well, so the bar
   *       IS the single source of truth for newly created shapes; and
   *   (b) when something is selected the bar MIRRORS the selection (first selected element
   *       wins on a mixed multi-select - same rule the properties panel already uses), so
   *       the bar never shows a value the next shape would ignore.
   *  Called from render(), so it cannot go stale after undo/redo/open/load either. */
  function syncStyleControls() {
    const first = store.selectedElements()[0];
    if (!first || !first.style) return;                    // empty selection: leave the bar alone
    const s = { ...DEFAULT_STYLE, ...first.style };        // missing key == documented default
    fillIn.value = s.fill; fillOn.checked = !!s.fillEnabled;
    strokeIn.value = s.stroke; strokeOn.checked = !!s.strokeEnabled;
    widthIn.value = String(s.strokeWidth); opacityIn.value = String(s.opacity);
    dashSel.value = s.dash; radiusIn.value = String(s.radius);
    fontSel.value = s.fontFamily; fsIn.value = String(s.fontSize);
    store.setPendingStyle(toolbarStylePatch());            // keep bar == pending (see (a))
  }
  // Presets are static for the lifetime of the build -> canonicalise once, never per render.
  const PRESET_SWATCHES = collectPresetStyles();


  function clearChildren(n) {
    // Element.remove() exists in the browser AND in the DOM stub; removeChild does not.
    for (const c of [...(n.children || [])]) c.remove();
  }

  /** Apply a COMPLETE style onto the current selection. One undo step, all ids.
   *  D-S6-3 (client brief "applies the style to the current selected forms"): with nothing
   *  selected the click is a TOTAL no-op - no history entry, just a hint. D-S6-4: if every
   *  selected object already carries that style we push NOTHING, so the undo stack cannot
   *  fill up with invisible no-ops. */
  function applySwatchStyle(style, label) {
    if (!store.selected.size) { toast('Select object(s) first to apply a style'); return; }
    const targetKey = styleKeyOf(style);
    const ids = [...store.selected];
    const changes = ids.filter((id) => {
      const e = store.get(id);
      return e && styleKeyOf(e.style) !== targetKey;
    });
    if (!changes.length) { toast(`${label} already applied`); return; }
    store.pushState(store.snapshot());                 // ONE undo step for the whole apply
    // D-S6-5: write EXACTLY the depicted keys - never fontFamily/fontSize/etc.
    const patch = swatchPatchOf(style);
    for (const id of changes) store.updateStyle(id, patch);
    render();
    toast(`${label} applied to ${changes.length} object${changes.length === 1 ? '' : 's'}`);
  }

  /** S6c: decide inline-vs-dropdown from the WINDOW WIDTH, not from layout measurement.
   *  A measured approach (offsetWidth/scrollWidth) reads 0 under the DOM stub and depends on
   *  fonts/CSS, so it could not be tested here - an explicit exported threshold can. Cost:
   *  the threshold is a judgement call, documented at COMPACT_MAX_WIDTH. */
  function syncResponsiveBar() {
    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const compact = w < COMPACT_MAX_WIDTH;
    topbar.classList.toggle('topbar-compact', compact);
    galleryToggle.hidden = !compact;
    if (!compact) {
      // Leaving compact mode must not leave an orphan "open" panel parked over the canvas,
      // nor a stale aria-expanded="true" on a button nobody can see (S6c-5).
      galleryWrap.classList.toggle('open', false);
      galleryToggle.setAttribute('aria-expanded', 'false');
    }
  }

  let swatchSig = null;                                // last rendered content signature
  /** Rebuild BOTH galleries from model state, but ONLY when their content changed:
   *  rebuilding unconditionally on every render() would destroy hover/focus mid-click and
   *  burn nodes on every pan frame. Signature = the ordered list of swatch keys. */
  function syncSwatchGalleries() {
    const used = collectUsedStyles(store.elements);
    const sig = used.map((u) => `${u.key}#${u.count}`).join(';') + '||' + PRESET_SWATCHES.map((p) => p.name).join(',');
    if (sig === swatchSig) return;
    swatchSig = sig;
    clearChildren(recentBox.strip);
    if (!used.length) {
      const hint = el('span', 'swatch-empty', 'draw something to collect styles');
      recentBox.strip.appendChild(hint);
    }
    for (const u of used) {
      const label = styleBits(u.style, 'tooltip');              // TOOLTIP/toast: the FULL truth
      recentBox.strip.appendChild(makeSwatchButton(
        u.style,
        styleBits(u.style, 'label', u.count),                   // VISIBLE: truth-first, survives ellipsis
        `${label}${u.count > 1 ? ` · ${u.count}×` : ''}`, // TOOLTIP: unchanged full truth
        // PAINT from the canonical copy (deterministic), APPLY from the RAW element style:
        // swatchPatchOf() is then the single authority on what a click writes. Feeding the
        // click pre-normalised data made that authority untestable (surviving mutant M67).
        `Apply ${label}`, () => applySwatchStyle(u.raw, label),
      ));
    }
    clearChildren(presetGallery.strip);
    for (const p of PRESET_SWATCHES) {
      presetGallery.strip.appendChild(makeSwatchButton(
        p.style,
        styleBits(p.style, 'label', 1, p.name),                 // VISIBLE: "@24 dashed · bold"
        p.name,                                          // TOOLTIP: unchanged (tests pin this)
        `Apply preset ${p.name}`,
        () => applySwatchStyle(p.raw, `Preset ${p.name}`),
      ));
    }
  }


  // ---------- F4: image picker seam ----------

  async function armImagePicker() {
    // Q2 stage 3: load+validate+measure now live in imagePicker.js (pickImageData); the wiring
    // half below is unchanged - same tool guard, same ghost paint, same toasts.
    const picked = await pickImageData(env, toast);
    if (!picked) return;
    if (tools.tool !== 'image') return;                   // user switched tools while picking
    tools.armImage({ src: picked.dataUrl, width: picked.width, height: picked.height });
    render();   // S5-F4c: paint the ghost straight away (derived live in imageGhostMarkup)
    toast('Click the canvas to place the image');
  }

  store.onChange(render);
  // S6c: the bar must react to the user dragging the window edge, not only to edits.
  window.addEventListener('resize', () => render());

  // ---------- pointer plumbing ----------
  const toScreen = (e) => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  svg.addEventListener('contextmenu', (e) => { e.preventDefault(); openPanel(e); });
  svg.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault(); // kill autoscroll
    // T10 r4: remember left-button presses for double-press detection (see window mouseup).
    pressStart = e.button === 0 ? { t: Date.now(), x: e.clientX, y: e.clientY } : null;
    if (e.button === 2) return;             // right click = properties only
    const res = tools.pointerDown({ button: e.button, shiftKey: e.shiftKey, altKey: e.altKey, ...toScreen(e) });
    handle(res);
  });
  window.addEventListener('mousemove', (e) => {
    const res = tools.pointerMove({ ...toScreen(e), altKey: e.altKey });   // S9: Alt = snap bypass (live)
    if (res.type === 'preview-create') {
      const el = shapePreviewElement(res.shapeType, res.rect);
      preview = el ? { kind: 'shape', el } : null;
    }
    else if (res.type === 'preview-path' && res.points && res.points.length > 1) {
      // Same renderer => same pointsToSmoothPath bezier as the commit (T6-2).
      const el = store.createElement('path', { points: res.points.map((p) => ({ ...p })), x: 0, y: 0 });
      preview = { kind: 'shape', el };
    }
    else if (res.type === 'preview-marquee' && res.rect) preview = { kind: 'marquee', rect: res.rect };
    else if (res.type === 'preview-text') preview = { kind: 'text', at: res.world };
    // S5-F4c (client): "draw the placeholder of the size of the image to preview where the
    // image will land". Same principle as every other drag preview (T6): build a PROVISIONAL
    // MODEL ELEMENT and let render.elementToSvg paint it, so the ghost cannot disagree with
    // the commit - it is literally the same renderer, and it shows the image WITH the current
    // bar style (opacity/dash), i.e. a true WYSIWYG placement preview.
    else if (res.type === 'preview-image' && res.img) {
      preview = { kind: 'shape', el: imagePreviewElement(res.img, res.world) };
    }
    if (res.cursor) svg.style.cursor = res.cursor;
    handle(res);
  });
  window.addEventListener('mouseup', (e) => {
    // INVARIANT: clearing transient paint state MUST be followed by a render, or the DOM
    // keeps the previous frame. Caught by S5-F4c: after placing an image, pointerUp() returns
    // 'none' (the stamp commits on mousedown, so there is no live drag to finish), handle()
    // skipped the render - and the PLACE ghost stayed burned into the overlay at the old
    // cursor position until some unrelated repaint erased it.
    const hadPreview = !!preview;
    preview = null;
    const res = tools.pointerUp({ ...toScreen(e), altKey: e.altKey });     // S9: create-commit bypass
    if (res.type === 'edit-text') startTextEditor(res.id);
    handle(res);
    if (hadPreview && res.type === 'none') render();
    // T10 round 4 (client browser evidence, tests/t10_round4.test.js): when our own render()
    // replaces the node under the cursor between presses, browsers may NEVER fire click/dblclick
    // on glyphs - so the dblclick handler below cannot be the only door to editing. Detect the
    // double-press from the events that DO fire (mousedown recorded above + this mouseup), with
    // native criteria, and resolve the TEXT verb via pickText. The native handler stays for scenes
    // where nodes survive; both paths are idempotent via the editingId guards.
    const nowMs = Date.now();
    if (pressStart) {
      const tiny = Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) <= TEXT_DBLCLICK_MAX_PX;
      if (tiny && lastTinyPress
          && nowMs - lastTinyPress.t <= TEXT_DBLCLICK_MAX_MS
          && Math.hypot(e.clientX - lastTinyPress.x, e.clientY - lastTinyPress.y) <= TEXT_DBLCLICK_MAX_PX) {
        const hit = tools.pickText(viewport.screenToWorld(toScreen(e)));
        if (hit && editingId !== hit.id) startTextEditor(hit.id);
        lastTinyPress = null;                 // consume the pair: a third press starts fresh
      } else {
        lastTinyPress = tiny ? { t: nowMs, x: e.clientX, y: e.clientY } : null;
      }
      pressStart = null;
    }
  });
  svg.addEventListener('dblclick', (e) => {
    // T10 round 3: resolve with pickText(), NOT pick(). See tools.pickText for why topmost-wins
    // made double-click-on-text fail wherever any shape was painted above the glyphs.
    const w = viewport.screenToWorld(toScreen(e));
    const hit = tools.pickText(w);
    // T10 r4 idempotence: the manual double-press detector may have opened this very editor
    // already (browsers where dblclick DOES fire would otherwise stack a second editor and drop
    // uncommitted typing). Same text under edit => nothing to do.
    if (hit) { if (editingId === hit.id) return; startTextEditor(hit.id); return; }
    // No silent no-op: a press that appears to do nothing is indistinguishable from a broken app,
    // and silence is what hid this bug for two rounds. But be PRECISE about when to speak:
    //   - a NON-TEXT element under the cursor -> stay silent. The preceding mousedown already
    //     selected it, so the gesture DID something; saying "no text here" would be a lie about
    //     an action that worked (and would fire on every double-clicked shape).
    //   - truly nothing under the cursor -> guide the user, since that is the case where they are
    //     most likely hunting for a response.
    if (!tools.pick(w)) toast('Nothing here \u2014 double-click on text to edit it');
  });
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    tools.wheel({ ...toScreen(e), factor: wheelFactor(e.deltaY, e.deltaMode, e.ctrlKey) });
    render();
  }, { passive: false });

  function handle(res) { if (res && res.type !== 'none' && res.type !== 'ignored') render(); }

  // ---------- keyboard ----------
  window.addEventListener('keydown', (e) => {
    if (isTypingTarget(document.activeElement)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); if (store.undo()) render(); return; }
    if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); if (store.redo()) render(); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); if (store.selected.size) { store.pushState(store.snapshot()); store.duplicateElements([...store.selected]); } return; }
    if (mod) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (store.selected.size) { store.pushState(store.snapshot()); store.deleteElements([...store.selected]); }
      return;
    }
    if (e.key === 'Escape') {
      // S7: Esc also dismisses the manual, WITHOUT losing its original meanings (deselect,
      // close properties panel, cancel text editing) - all three still run below.
      if (helpPanel && !helpPanel.hidden) helpPanel.hidden = true;
      if (!layersUI.panel.hidden) layersUI.panel.hidden = true;   // F3: Esc also dismisses the layers panel
      store.clearSelection(); closePanel(); closeTextEditor(); render(); return;
    }
    if (e.key === ' ') { const r = tools.keydown({ key: ' ', repeat: e.repeat }); handle(r); if (r.type === 'cursor') svg.style.cursor = r.cursor; return; }
    const k = e.key.toLowerCase();
    const tool = LIVE_TOOL_SHORTCUTS[k];
    if (tool) setTool(tool);
  });
  window.addEventListener('keyup', (e) => { const r = tools.keyup({ key: e.key }); handle(r); });

  // ---------- style bar bindings ----------
  // T6: style bar targets the SELECTION when there is one, and PENDING STYLE when
  // there is none - so choosing a colour then drawing a shape keeps that colour
  // (previously the empty-selection case silently discarded the user's choice).
  const applyStyle = (patch) => {
    // S5-UI (client ask #3): the bar is the source of truth for NEW shapes, so a control
    // change ALWAYS lands in pendingStyle - and ALSO on the selection when there is one.
    store.setPendingStyle(patch);
    if (store.selected.size) { store.pushState(store.snapshot()); for (const id of store.selected) store.updateStyle(id, patch); }
    render();
  };
  const eachSelected = (fn) => { if (!store.selected.size) return; store.pushState(store.snapshot()); for (const id of store.selected) fn(id); render(); };
  fillIn.addEventListener('change', () => applyStyle({ fill: fillIn.value, fillEnabled: true }));
  fillOn.addEventListener('change', () => applyStyle({ fillEnabled: fillOn.checked }));
  strokeIn.addEventListener('change', () => applyStyle({ stroke: strokeIn.value, strokeEnabled: true }));
  strokeOn.addEventListener('change', () => applyStyle({ strokeEnabled: strokeOn.checked }));
  widthIn.addEventListener('change', () => applyStyle({ strokeWidth: Number(widthIn.value) }));
  opacityIn.addEventListener('change', () => applyStyle({ opacity: Number(opacityIn.value) }));
  dashSel.addEventListener('change', () => applyStyle({ dash: dashSel.value }));
  radiusIn.addEventListener('change', () => applyStyle({ radius: Number(radiusIn.value) }));
  fontSel.addEventListener('change', () => applyStyle({ fontFamily: fontSel.value }));
  fsIn.addEventListener('change', () => applyStyle({ fontSize: Number(fsIn.value) }));
  // S6: the old preset <select> is GONE - presets are now miniature buttons in their own
  // gallery (see syncSwatchGalleries), applied through applySwatchStyle like any other style.

  // ---------- right-click properties panel ----------
  function openPanel(e) {
    const world = viewport.screenToWorld(toScreen(e));
    const hit = tools.pick(world);
    if (hit && !store.selected.has(hit.id)) store.select([hit.id]);
    if (!store.selected.size) { closePanel(); return; }
    panel.innerHTML = ''; // SAFE: cleared, then built exclusively via DOM APIs + textContent
    const ids = [...store.selected];
    const first = store.get(ids[0]);
    const rows = [];
    const addRow = (label, control) => { const row = el('div', 'prop-row'); const l = el('label', 'prop-label'); l.textContent = label; row.append(l, control); rows.push(row); };
    const btn = (label, cls, fn) => { const b = el('button', 'prop-btn' + (cls ? ' ' + cls : '')); b.textContent = label; b.addEventListener('click', fn); return b; };
    const numField = (key, min, max, step) => {
      const i = document.createElement('input'); i.type = 'number'; i.className = 'prop-input';
      i.min = min; i.max = max; i.step = step ?? '1'; i.value = String(first.style[key] ?? '');
      i.addEventListener('change', () => eachSelected((id) => store.updateStyle(id, { [key]: Number(i.value) })));
      return i;
    };
    addRow('fill', colorCtl('fill', first));
    addRow('stroke', colorCtl('stroke', first));
    addRow('width', numField('strokeWidth', 0, 100));
    addRow('opacity', numField('opacity', 0, 1, 0.05));
    addRow('radius', numField('radius', 0, 500));
    addRow('font size', numField('fontSize', 4, 400));
    const grid = el('div', 'prop-grid');
    // S5-F4d (client): images get an extra action - snap back to the natural pixel size
    // captured at pick time. Centre stays put so the image resizes IN PLACE instead of
    // jumping away under the cursor. One undo step; hidden for every other element type.
    if (first.type === 'image') {
      rows.push((() => {
        const row = el('div', 'prop-row');
        row.appendChild(btn('original size', '', () => {
          store.pushState(store.snapshot());
          for (const id of ids) {
            const e = store.get(id);
            if (!e || e.type !== 'image') continue;
            const nw = e.natW > 0 ? e.natW : e.w, nh = e.natH > 0 ? e.natH : e.h;
            const cx = e.x + e.w / 2, cy = e.y + e.h / 2;          // resize about the centre
            e.w = nw; e.h = nh; e.x = cx - nw / 2; e.y = cy - nh / 2;
          }
          render();
        }));
        return row;
      })());
    }
    grid.append(
      btn('front', '', () => { store.bringToFront(ids[0]); render(); }),
      btn('back', '', () => { store.sendToBack(ids[0]); render(); }),
      btn('raise', '', () => { store.raise(ids[0]); render(); }),
      btn('lower', '', () => { store.lower(ids[0]); render(); }),
      btn('duplicate', '', () => { store.pushState(store.snapshot()); store.duplicateElements(ids); render(); }),
      btn('delete', 'danger', () => { store.pushState(store.snapshot()); store.deleteElements(ids); closePanel(); render(); }),
    );
    panel.append(el('div', 'prop-title', `${ids.length} selected · ${first.type}`), ...rows, grid);
    panel.style.left = `${Math.min(e.clientX, window.innerWidth - 260)}px`;
    panel.style.top = `${Math.min(e.clientY, window.innerHeight - 320)}px`;
    panel.hidden = false;
  }
  // FIX (tester T4 e2e): colorCtl lives outside openPanel's scope — take the model
  // element as a parameter instead of leaking the panel-local `first` binding.
  function colorCtl(key, model) {
    const wrap = el('span', 'prop-color');
    const c = document.createElement('input'); c.type = 'color'; c.value = /^#[0-9a-f]{6}$/i.test(model.style[key]) ? model.style[key] : '#000000';
    c.addEventListener('change', () => eachSelected((id) => store.updateStyle(id, { [key]: c.value })));
    wrap.appendChild(c); return wrap;
  }
  function closePanel() { panel.hidden = true; }
  window.addEventListener('mousedown', (e) => { if (!panel.hidden && !panel.contains(e.target)) closePanel(); });

  // ---------- inline text editor ----------
  let editor = null, editingId = null, editSnapshot = null;
  function startTextEditor(id) {
    closeTextEditor();
    const elem = store.get(id);
    if (!elem || elem.type !== 'text') return;
    editingId = id;
    editSnapshot = store.snapshot();
    editor = document.createElement('textarea');
    editor.className = 'text-editor';
    editor.value = elem.text; // SAFE: value assignment, no HTML interpolation
    positionTextEditor();
    const commit = () => {
      if (!editingId) return;
      const cur = store.get(editingId);
      if (cur && cur.text !== editor.value) { store.pushState(editSnapshot); cur.text = editor.value; }
      closeTextEditor(); render();
    };
    editor.addEventListener('blur', commit);
    editor.addEventListener('keydown', (ev) => {
      ev.stopPropagation(); // don't trigger global shortcuts while typing
      if (ev.key === 'Escape') { closeTextEditor(); render(); }
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); commit(); }
    });
    root.appendChild(editor);
    editor.focus(); editor.select();
  }
  // T5-A6: keep the editor glued to its text node across pan/zoom. Called from
  // render() whenever editingId is set, so the camera can never leave it behind.
  function positionTextEditor() {
    if (!editor || !editingId) return;
    const elem = store.get(editingId);
    if (!elem) return;
    const st = elem.style;
    const sp = viewport.worldToScreen({ x: elem.x, y: elem.y });
    Object.assign(editor.style, {
      left: `${sp.x}px`, top: `${sp.y - (st.fontSize ?? 24) * viewport.scale}px`,
      fontSize: `${(st.fontSize ?? 24) * viewport.scale}px`,
      fontFamily: st.fontFamily || 'sans-serif',
      minWidth: '120px',
    });
  }
  function closeTextEditor() { if (editor) { editor.remove(); editor = null; editingId = null; } }

  // ---------- autosave (T7) ----------
  const autosave = createAutosave({
    store,
    storage: env.storage,
    key: STORAGE_KEY,
    debounceMs: env.debounceMs,
    canWrite: () => !readOnly,   // MAJOR-4: never rewrite a save this build cannot read back
    setTimeout: (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : fn()),
    clearTimeout: (t) => { if (typeof clearTimeout === 'function') clearTimeout(t); },
  });
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    // A refresh inside the debounce window must lose nothing: flush synchronously on exit.
    window.addEventListener('visibilitychange', () => { if (typeof document === 'undefined' || document.visibilityState !== 'visible') autosave.flush(); });
    window.addEventListener('beforeunload', () => autosave.flush());
  }

  // ---------- public surface (tests / console) ----------
  // Declared AFTER autosave: it closes over it, and a `const` here above would be a
  // temporal-dead-zone crash at boot.
  const api = { store, viewport, tools, render, setTool, startTextEditor, wheelFactor,
    autosave, flushAutosave: () => autosave.flush(), runMenuAction,
    get readOnly() { return readOnly; },
    exportSvgString: () => buildSvgDocument(store.paintOrder()) };

  // ---------- T10 round-4 diagnostic seam (session 6; disclosed in MEMORY.md + gate) ----------
  // The client reports double-click-on-text FAILING IN THE BROWSER while every headless test
  // passes. That gap is structural: dom_stub does NOT bubble events (dispatch targets the svg
  // directly), has no CSS engine, and render() replaces gScene.innerHTML between the two clicks
  // of a real double-click - none of which any stub test can observe. A fourth blind fix would
  // repeat the round-1/2 mistake. This seam lets the CLIENT's own browser MEASURE the live build:
  //   __sketchboard.build            -> is his copy current? (cache-busting marker)
  //   __sketchboard.diagnose(cx, cy) -> EXACTLY what the dblclick handler resolves at raw client
  //                                     coordinates: same toScreen + screenToWorld + pickText path.
  // Read-only diagnostics; no behaviour change. Guarded for Node (tests import without a window).
  if (typeof window !== 'undefined') {
    window.__sketchboard = {
      build: APP_BUILD, store, viewport, tools, render, setTool, startTextEditor,
      get readOnly() { return readOnly; },
      diagnose(clientX, clientY) {
        const w = viewport.screenToWorld(toScreen({ clientX, clientY }));
        const t = tools.pickText(w);
        const a = tools.pick(w);
        return {
          world: { x: Math.round(w.x), y: Math.round(w.y) }, scale: +viewport.scale.toFixed(3),
          textHit: t ? { id: t.id, text: String(t.text).slice(0, 30) } : null,
          anyHit: a ? { id: a.id, type: a.type } : null,
        };
      },
    };
  }

  // ---------- boot state: #reset > saved doc > welcome seed (R5) ----------
  // MAJOR-4: ONE verdict drives everything. Only 'none' (nothing stored) may ever be
  // seeded over. Every other non-ok status LOCKS the board read-only instead of
  // falling through to seed(): the old fall-through let autosave bury the user's
  // real document (e.g. written by a newer build) under demo shapes. Silent data loss.
  // NOTE: the verdict is computed EVEN UNDER #reset — an ephemeral empty canvas is
  // fine, but letting the user draw on top of a payload we cannot read back would
  // reintroduce the exact clobber this ticket exists to prevent.
  const verdict = inspectSavedDoc(env.storage, STORAGE_KEY);
  // F3-PIN-1: 'older-version' is NO LONGER auto-locked — v1 payloads auto-migrate at open
  // (client decision S4). Every OTHER protected status still locks immediately; a migration
  // that cannot represent its payload losslessly locks in the branch below (safety net kept).
  if (isProtectedStatus(verdict.status) && verdict.status !== 'older-version') {
    readOnly = true;
    pinMessage(readOnlyReason(verdict));
  }
  if (isResetRequested(env.hash)) {
    // EPHEMERAL by design: empty canvas for THIS load only. Storage is deliberately
    // NOT wiped, so a user who previews #reset and reloads gets their work back.
    toast('Empty canvas (#reset) \u2014 your saved board is untouched');
  } else if (verdict.status === 'none') {
    seed(api);                                    // first run only
  } else if (verdict.status === 'ok') {
    const saved = loadSavedDoc(env.storage, STORAGE_KEY);
    if (saved) {
      try { store.fromJSON(saved); }
      catch (e) {
        // inspect said loadable yet load failed -> trust neither; protect the bytes.
        readOnly = true;
        pinMessage('Saved board could not be opened \u2014 left untouched (read-only) to protect your work');
      }
    }
  } else if (verdict.status === 'older-version') {
    // F3-PIN-1: AUTO-MIGRATE v1 -> v2 at the boot door (migrateDocString re-validates the
    // migrated doc through the same single brain; refusal keeps the MAJOR-4 lock).
    const m = migrateSavedDoc(env.storage, STORAGE_KEY);
    if (m.status === 'ok') {
      try { store.fromJSON(m.doc); }
      catch (e) {
        readOnly = true;
        pinMessage('Saved board could not be opened \u2014 left untouched (read-only) to protect your work');
      }
    } else {
      readOnly = true;
      pinMessage(readOnlyReason(m));
    }
  }
  render();
  return api;
}

/** Human sentence per refusal class (MAJOR-4). Names the WHY; users deserve it. */
function readOnlyReason(verdict) {
  switch (verdict.status) {
    case 'newer-version':
      return 'This board was saved by a NEWER version of SketchBoard \u2014 it stays read-only so your work is safe.';
    case 'foreign':
      return 'Saved data belongs to another app \u2014 left untouched (read-only).';
    case 'malformed':
      return 'Saved data is damaged and cannot be understood \u2014 left untouched (read-only).';
    case 'bad-version':
      return 'Saved data has an invalid version \u2014 left untouched (read-only).';
    case 'bad-element':
      return `Saved data contains an unknown element (${verdict.reason}) \u2014 left untouched (read-only).`;
    case 'older-version':
      // F3-PIN-1: v1 normally AUTO-MIGRATES; this message only surfaces when migration itself
      // failed re-validation (defensive — migrateDocString reports the underlying defect instead).
      return 'Saved data uses an old schema that could not be migrated \u2014 left untouched (read-only).';
    default:
      return 'Saved data cannot be opened \u2014 left untouched (read-only).';
  }
}

function seed(api) {
  const { store } = api;
  const mk = (t, p, s) => { const e = store.createElement(t, p, s); store.addElement(e); return e; };
  mk('rect', { x: 60, y: 60, w: 420, h: 120 }, { fill: '#eef4ff', stroke: '#2563eb', strokeWidth: 2, radius: 14 });
  const t1 = store.createElement('text', { x: 90, y: 110, text: 'SketchBoard — infinite vector canvas' }, { fill: '#0f172a', fontSize: 30, fontWeight: '700', fillEnabled: true, strokeEnabled: false });
  store.addElement(t1);
  mk('text', { x: 90, y: 145, text: 'drag shapes from the left · middle-click pans · wheel zooms · right-click for properties' }, { fill: '#475569', fontSize: 16, strokeEnabled: false });
  mk('arrow', { from: { x: 500, y: 120 }, to: { x: 620, y: 120 } }, { stroke: '#2563eb', strokeWidth: 3, endArrowhead: true });
  mk('star', { x: 640, y: 60, w: 90, h: 90 }, { fill: '#f59e0b', stroke: '#92400e', strokeWidth: 2 });
}

/** Environment resolution: real browser globals by default, injectable in tests. */
function resolveEnv(deps) {
  const hasWindow = typeof window !== 'undefined';
  let defaultStorage = null;
  try { defaultStorage = hasWindow && window.localStorage ? window.localStorage : null; } catch (e) { defaultStorage = null; }
  return {
    storage: 'storage' in deps ? deps.storage : defaultStorage,
    hash: 'hash' in deps ? deps.hash : (hasWindow && window.location ? window.location.hash : ''),
    ImageCtor: 'ImageCtor' in deps ? deps.ImageCtor : (hasWindow ? window.Image : undefined),
    // Legacy escape hatch kept alive for existing callers/tests (T8 P3).
    CanvasCtor: 'CanvasCtor' in deps ? deps.CanvasCtor : undefined,
    createCanvas: resolveCanvasFactory(deps),
    debounceMs: 'debounceMs' in deps ? deps.debounceMs : DEFAULT_DEBOUNCE_MS,
    pngRasterTimeoutMs: 'pngRasterTimeoutMs' in deps ? deps.pngRasterTimeoutMs : PNG_RASTER_TIMEOUT_MS,
    download: typeof deps.download === 'function' ? deps.download : browserDownload,
    // F6 seams: same injectability rule as download/createCanvas — tests inject fakes,
    // production resolves lazily against browser APIs.
    saveFile: typeof deps.saveFile === 'function' ? deps.saveFile : browserSaveFile,
    openFile: typeof deps.openFile === 'function' ? deps.openFile : browserOpenFile,
    // F4 seam: image picker -> {name, dataUrl} | null. Tests inject fakes.
    loadImageFile: typeof deps.loadImageFile === 'function' ? deps.loadImageFile : browserLoadImageFile,
  };
}


/** F6 default sink: Blob + <a download>. Mirrors browserDownload but kept separate —
 *  download() takes a mime/body contract for exports; saveFile is the document door. */
function browserSaveFile(name, text, mime) {
  if (typeof document === 'undefined') throw new Error('no DOM available to save');
  const blob = typeof Blob !== 'undefined' ? new Blob([text], { type: mime }) : null;
  const a = document.createElement('a');
  a.href = blob ? URL.createObjectURL(blob)
                : 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(text);
  a.download = name;
  document.body && document.body.appendChild(a);
  a.click();
  a.remove();
  if (blob && typeof URL.revokeObjectURL === 'function') setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** F6 default picker: File System Access API when present, else hidden <input type=file>.
 *  Resolves {name, text} or null on cancel. Never throws synchronously. */
function browserOpenFile() {
  if (typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function') {
    return window.showOpenFilePicker({
      types: [{ description: 'SketchBoard document', accept: { 'application/json': ['.json'] } }],
    }).then(async (handles) => {
      const [handle] = handles;
      const file = await handle.getFile();
      return { name: file.name, text: await file.text() };
    }, () => null);                                                     // AbortError -> cancel -> null
  }
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') { reject(new Error('no DOM available to pick a file')); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    let settled = false;
    input.addEventListener('cancel', () => { if (!settled) { settled = true; input.remove(); resolve(null); } });
    input.addEventListener('change', () => {
      if (settled) return;
      settled = true;
      const file = input.files && input.files[0];
      input.remove();
      if (!file) { resolve(null); return; }
      const done = (text) => resolve({ name: file.name, text });
      if (typeof file.text === 'function') { file.text().then(done, (e) => reject(e)); }
      else if (typeof FileReader !== 'undefined') {
        const fr = new FileReader();
        fr.onload = () => done(String(fr.result));
        fr.onerror = () => reject(fr.error || new Error('read failed'));
        fr.readAsText(file);
      } else reject(new Error('no file reader available'));
    });
    document.body && document.body.appendChild(input);
    input.click();
  });
}

/**
 * How we obtain a canvas element. Resolution order (T8/BLOCKING-1):
 *   1. deps.createCanvas  — explicit factory, the contract tests use
 *   2. deps.CanvasCtor    — legacy constructor, back-compat for injected fakes
 *   3. document.createElement('canvas') — THE ONLY legal way in a real browser
 * `window.HTMLCanvasElement` is deliberately NOT a candidate: constructing it throws.
 */
function resolveCanvasFactory(deps) {
  if (typeof deps.createCanvas === 'function') return deps.createCanvas;
  if (typeof deps.CanvasCtor === 'function') {
    const Ctor = deps.CanvasCtor;
    return () => new Ctor();
  }
  if (typeof document !== 'undefined' && document && typeof document.createElement === 'function') {
    return () => document.createElement('canvas');
  }
  return null;
}

/** Default download sink: anchor + object URL. Guarded so it can never break the app. */
function browserDownload(name, body, mime) {
  if (typeof document === 'undefined') throw new Error('no DOM available to download');
  const a = document.createElement('a');
  a.href = typeof Blob !== 'undefined' && body instanceof Blob
    ? URL.createObjectURL(body)
    : 'data:' + (mime || 'application/octet-stream') + ';charset=utf-8,' + encodeURIComponent(String(body));
  a.download = name;
  document.body && document.body.appendChild(a);
  a.click();
  a.remove();
}


if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById('app')) {
  window.sketchboard = boot(document.getElementById('app'));
}
