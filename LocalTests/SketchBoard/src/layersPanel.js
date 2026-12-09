// layersPanel.js — F3: layer management panel (session 6). Own module from day one per
// review_Q2_split.md observation #4: app.js must not re-grow into the god file.
// DOM APIs + textContent ONLY (the innerHTML whitelist contract holds); [hidden] toggling is
// covered by the global CSS guard like every other overlay. Rows render FRONT->TOP (layers[]
// is stored back->front). Content signature cache = same pattern as the swatch galleries:
// rebuilding on every render() frame would destroy hover/focus mid-click.
import { el } from './domUtil.js';

export function buildLayersPanel({ store, render }) {
  const scrim = el('div', 'layers-panel'); scrim.hidden = true;
  // A11Y-3: role + accessible name (labelling only — the card stays non-modal by S8 design).
  scrim.setAttribute('role', 'dialog');
  scrim.setAttribute('aria-label', 'Layers');
  const card = el('div', 'layers-card');
  const head = el('div', 'layers-head');
  head.appendChild(el('div', 'layers-title', 'Layers'));
  const close = el('button', 'layers-close', '\u00d7');
  close.type = 'button'; close.title = 'Close (Esc)';
  close.addEventListener('click', () => { scrim.hidden = true; });
  head.appendChild(close);
  card.appendChild(head);

  const list = el('div', 'layer-list');
  card.appendChild(list);

  const addBtn = el('button', 'layer-add', '+ Add layer');
  addBtn.type = 'button';
  addBtn.addEventListener('click', () => { store.addLayer(); render(); });
  card.appendChild(addBtn);

  scrim.appendChild(card);
  // S8 (client mockup): NOT modal anymore — no backdrop, no click-outside dismissal. It is a
  // floating card toggled by its own .layers-btn next to the burger; closed via x or Esc only,
  // so drawing stays possible while it is open ("proper panel directly accessible").

  let sig = null;
  function sync() {
    const s = store.layers.map((l) => `${l.id}:${l.name}${l.id === store.activeLayerId ? '*' : ''}`).join('|');
    if (s === sig) return;
    sig = s;
    for (const c of [...(list.children || [])]) c.remove();
    for (const l of [...store.layers].reverse()) {          // FRONT->TOP display order
      const active = l.id === store.activeLayerId;
      const row = el('div', 'layer-row' + (active ? ' active' : ''));
      const name = el('button', 'layer-name', l.name);      // click = activate (S1)
      name.type = 'button';
      name.addEventListener('click', () => { if (store.setActiveLayer(l.id)) render(); });
      // Inline rename on double-click: input replaces the button; Enter/blur commits, Esc cancels.
      name.addEventListener('dblclick', () => {
        const input = document.createElement('input');
        input.type = 'text'; input.className = 'layer-rename-input'; input.value = l.name;
        row.replaceChild(input, name);
        input.focus(); input.select();
        let done = false;
        const commit = (save) => {
          if (done) return; done = true;
          if (save) store.renameLayer(l.id, input.value.trim() || l.name);
          sig = null; render();
        };
        input.addEventListener('keydown', (ev) => {
          ev.stopPropagation();                              // never leak to global shortcuts
          if (ev.key === 'Enter') commit(true);
          if (ev.key === 'Escape') commit(false);
        });
        input.addEventListener('blur', () => commit(true));
      });
      const up = el('button', 'layer-move-up', '\u25b2');    // toward the front
      up.type = 'button'; up.title = 'Move layer forward';
      up.addEventListener('click', () => { if (store.moveLayer(l.id, +1)) render(); });
      const down = el('button', 'layer-move-down', '\u25bc');// toward the back
      down.type = 'button'; down.title = 'Move layer backward';
      down.addEventListener('click', () => { if (store.moveLayer(l.id, -1)) render(); });
      const del = el('button', 'layer-del', '\u2715');
      del.type = 'button'; del.title = 'Delete layer and its objects';
      del.disabled = store.layers.length <= 1;              // D-F3-5: a board always keeps >=1 layer
      del.addEventListener('click', () => { if (store.removeLayer(l.id)) render(); });
      row.append(name, up, down, del);
      list.appendChild(row);
    }
  }

  return {
    panel: scrim,
    sync,                                                    // called from render(); signature-guarded
    toggle() { sync(); scrim.hidden = !scrim.hidden; },
    close() { scrim.hidden = true; },
  };
}
