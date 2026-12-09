// helpPanel.js — Q2 stage 1/2 (session 6): the S7 in-app manual builder, extracted from
// app.js. Receives el() and the LIVE keymap as dependencies; no store/viewport/toast
// access. Bodies are byte-identical to the pre-extraction app.js lines so the mutation
// needles (M80/M81/M83/M84/M85) re-anchor by FILE PATH only.
//
import { el } from './domUtil.js';

// The NB-9/S7 contract is preserved BY CONSTRUCTION: tool rows are GENERATED from the
// liveShortcuts argument (app.js passes LIVE_TOOL_SHORTCUTS), never typed by hand.
// Built ONCE from DOM APIs + textContent (never innerHTML - the app.test.js whitelist still
// holds) and REUSED on every toggle, so repeated clicks cannot pile up panels.
// The tool rows are GENERATED from the live SHORTCUT_TOOLS / EXTRA_TOOL_SHORTCUTS maps: a
// shortcut added to the keymap shows up in the manual automatically, and a test asserts that
// coupling (S7-3). Hand-written docs drift; generated ones cannot.

const TOOL_BLURB = {
  select: 'Select, move, resize', hand: 'Pan the canvas', rect: 'Rectangle', ellipse: 'Ellipse',
  triangle: 'Triangle', diamond: 'Diamond', star: 'Star', line: 'Line', arrow: 'Arrow',
  path: 'Freehand draw', text: 'Place text', image: 'Place an image file',
};

export function buildHelpPanel({ liveShortcuts }) {
  function kbdRow(keysArr, desc) {
    const row = el('div', 'help-row');
    const keys = el('span', 'help-keys');
    for (const k of keysArr) keys.appendChild(el('kbd', 'kbd', k));
    row.append(keys, el('span', 'help-desc', desc));   // SAFE: textContent only
    return row;
  }
  function helpSection(title, rows) {
    const s = el('div', 'help-section');
    s.appendChild(el('div', 'help-section-title', title));
    const g = el('div', 'help-grid');
    for (const r of rows) g.appendChild(r);
    s.appendChild(g);
    return s;
  }
  function buildManual() {
    // A11Y-3: role + accessible name for screen readers. DISCLOSED: deliberately NOT aria-modal —
    // the client signed off on try-while-reading ("It's good as it is now"); this is labelling only.
    const scrim = el('div', 'help-panel'); scrim.hidden = true;
    scrim.setAttribute('role', 'dialog');
    scrim.setAttribute('aria-label', 'Manual & keys');
    const card = el('div', 'help-card');
    const head = el('div', 'help-head');
    head.appendChild(el('div', 'help-title', 'SketchBoard \u00b7 quick manual'));
    const close = el('button', 'help-close', '\u00d7');
    close.type = 'button'; close.title = 'Close (Esc)';
    close.addEventListener('click', () => { scrim.hidden = true; });
    head.appendChild(close);
    card.appendChild(head);

    // --- tools: derived from the LIVE keymap, never typed by hand
    const live = liveShortcuts;         // NB-9: the ONE keymap, passed in by app.js - docs and keys cannot diverge
    const toolRows = Object.keys(live)
      .sort((a, b) => live[a].localeCompare(live[b]))
      .map((key) => kbdRow([key], `${live[key]} \u2014 ${TOOL_BLURB[live[key]] || live[key]}`));
    card.appendChild(helpSection('Tools (press a letter)', toolRows));

    card.appendChild(helpSection('Edit', [
      kbdRow(['Ctrl', 'Z'], 'Undo'),
      kbdRow(['Ctrl', 'Shift', 'Z'], 'Redo (or Ctrl+Y)'),
      kbdRow(['Ctrl', 'D'], 'Duplicate the selection'),
      kbdRow(['Delete', 'or', 'Backspace'], 'Delete the current selection'),
      kbdRow(['Esc'], 'Deselect \u00b7 close panels \u00b7 close this manual (Escape)'),
    ]));

    card.appendChild(helpSection('Canvas', [
      kbdRow(['Wheel'], 'Zoom at the cursor'),
      kbdRow(['Ctrl', 'Wheel'], 'Finer zoom (trackpad pinch)'),
      kbdRow(['Middle-click', '+ drag'], 'Pan the canvas'),
      kbdRow(['Space', '+ drag'], 'Pan without leaving your tool'),
      kbdRow(['Right-click'], 'Properties panel for what you hit'),
      kbdRow(['Double-click', 'status bar'], 'Reset zoom to exactly 100%'),
      // S9 (client Q4 clarification: "I meant the manual"): the snapping toggles + Alt-bypass are
      // REQUIRED documentation. Pinned by tests/snapping.test.js S9-13.
      kbdRow(['Menu'], 'Snap to grid \u2014 checkmark toggle in the burger menu (default OFF)'),
      kbdRow(['Menu'], 'Smart guides \u2014 alignment lines while moving objects (default OFF)'),
      kbdRow(['Alt', '+ drag'], 'Bypass snapping for that drag'),
    ]));

    card.appendChild(helpSection('Shapes & images', [
      kbdRow(['Drag corners'], 'Resize any shape freely (shapes always free-deform)'),
      kbdRow(['Images'], 'Aspect ratio LOCKED by default \u00b7 hold Shift to free it'),
      kbdRow(['Image tool', '+ click'], 'Places the picked file centred, then hands back to Select'),
      kbdRow(['Right-click', '· original size'], 'Restore an image to its natural pixel size'),
    ]));

    card.appendChild(helpSection('Text', [
      // THE CLIENT SENTENCE, stated accurately: the gesture is a DOUBLE-CLICK, and because
      // hit-testing reads the element itself (not the handle chrome), it keeps working when the
      // double-click lands on the selection handles sitting over the glyphs.
      kbdRow(['Double-click'], 'Edit text \u2014 aim anywhere on the text, INCLUDING over '
        + 'its selection handles; Enter saves, Esc cancels'),
      kbdRow(['Text tool', '+ click'], 'Place a new text box'),
    ]));

    card.appendChild(helpSection('Style', [
      kbdRow(['Style bar'], 'Mirrors the selected object \u00b7 new shapes inherit it'),
      kbdRow(['Recent / Presets'], 'Click a miniature to style the current selection'),
    ]));

    scrim.appendChild(card);
    // Click the dim backdrop (not the card) to dismiss.
    scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) scrim.hidden = true; });
    return scrim;
  }
  return buildManual();
}
