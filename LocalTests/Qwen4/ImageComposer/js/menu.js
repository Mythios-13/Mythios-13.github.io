// Minimal right-click toolbox (DOM-based, no library). Q5 defaults validated 21:35 UTC.
let openMenu = null;

export function hideMenu() {
  if (openMenu) { openMenu.remove(); openMenu = null; }
}

// items: array of
//   { label, onClick } | { separator: true } | { label, controls: buildFn(container) }
export function showMenu(clientX, clientY, items) {
  hideMenu();
  const menu = document.createElement('div');
  menu.className = 'ctxmenu';
  for (const it of items) {
    if (it.separator) {
      const hr = document.createElement('div');
      hr.className = 'ctxsep';
      menu.appendChild(hr);
      continue;
    }
    if (it.controls) {
      const row = document.createElement('div');
      row.className = 'ctxrow';
      const lab = document.createElement('span');
      lab.textContent = it.label;
      row.appendChild(lab);
      it.controls(row);
      menu.appendChild(row);
      continue;
    }
    const btn = document.createElement('button');
    btn.textContent = it.label;
    btn.addEventListener('click', () => { hideMenu(); it.onClick(); });
    menu.appendChild(btn);
  }
  document.body.appendChild(menu);
  // Keep inside viewport.
  const r = menu.getBoundingClientRect();
  const x = Math.min(clientX, window.innerWidth - r.width - 4);
  const y = Math.min(clientY, window.innerHeight - r.height - 4);
  menu.style.left = Math.max(4, x) + 'px';
  menu.style.top = Math.max(4, y) + 'px';
  openMenu = menu;
  // Dismiss on any outside pointerdown or Escape.
  const dismiss = e => {
    if (!menu.contains(e.target)) hideMenu();
    if (e.type === 'keydown' && e.key === 'Escape') hideMenu();
  };
  setTimeout(() => {
    window.addEventListener('pointerdown', dismiss, { once: true });
    window.addEventListener('keydown', dismiss, { once: true });
  }, 0);
}

// --- Outline controls factory (color / width / dash / opacity) acting on el.stroke ---
export function outlineControls(el, onChange) {
  return row => {
    const color = document.createElement('input');
    color.type = 'color';
    color.value = el.stroke.color;
    color.addEventListener('input', () => { el.stroke.color = color.value; onChange(); });

    const width = document.createElement('input');
    width.type = 'range'; width.min = '1'; width.max = '12'; width.step = '0.5';
    width.value = String(el.stroke.width);
    width.title = 'Outline width';
    width.addEventListener('input', () => { el.stroke.width = +width.value; onChange(); });

    const dash = document.createElement('select');
    for (const [label, val] of [['solid', '[]'], ['dashed', '[8,5]'], ['dotted', '[2,4]']]) {
      const o = document.createElement('option');
      o.value = val; o.textContent = label;
      dash.appendChild(o);
    }
    dash.value = JSON.stringify(el.stroke.dash || []);
    dash.addEventListener('change', () => { el.stroke.dash = JSON.parse(dash.value); onChange(); });

    const opacity = document.createElement('input');
    opacity.type = 'range'; opacity.min = '0.1'; opacity.max = '1'; opacity.step = '0.05';
    opacity.value = String(el.stroke.opacity);
    opacity.title = 'Outline opacity';
    opacity.addEventListener('input', () => { el.stroke.opacity = +opacity.value; onChange(); });

    row.append(color, width, dash, opacity);
  };
}
