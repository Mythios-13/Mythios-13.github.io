/* Data-driven achievements — add entries here as the game grows.
   Session-scoped: kept while the page lives, wiped on reload. */
const LIST = [
  ['pool',     'THE POOL'],
  ['office',   'SECTOR 7'],
  ['mall',     'GALLERY MALL'],
  ['shortcut', 'THE SHORTCUT'],
  ['outdoor',  'OUTSIDE'],
  ['matrix',   'RAIN'],
  ['drain',    'DRAINED'],
  ['exitpool', 'CLIMBED OUT'],
  ['quick',    'TOOK QUICK'],
  ['scenic',   'TOOK SCENIC'],
  ['loop',     'FULL LOOP'],
  ['bash',     'BASH TERMINAL'],
  ['deadpw',   'DEAD BY PASSWORD'],
  ['drown',    'DROWNED'],
  ['mystery',  'MYSTERY SOLVED'],
  ['shutdoor', 'SHORTCUT CLOSED'],
  ['fall',     'DEAD BY FALL'],
  ['shoplift', 'NO SHOPLIFTING'],
  ['wrongroom','WRONG ROOM'],
  ['infloop',  'INFINITE LOOP'],
  ['beyond',   'BEYOND THE MATRIX'],
];
const owned = new Set();                    // session only — no storage

let toastT = 0;
/* bridge to the in-VR 3D toast, set by main.js (DOM toast is invisible in-headset) */
export const vrToast = { fn: null };
function showToast(name) {
  if (vrToast.fn) { vrToast.fn(name); return; }    // VR session active: 3D panel toast
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.innerHTML = `&#127942; ACHIEVEMENT UNLOCKED<br><b>${name}</b>`;
  t.style.opacity = '1'; clearTimeout(toastT);
  toastT = setTimeout(() => { t.style.opacity = '0'; }, 3200);
}

export function unlock(id) {
  if (owned.has(id)) return;
  owned.add(id);
  const a = LIST.find(l => l[0] === id);
  showToast(a ? a[1] : id);
  render();
}

export function render() {
  const box = document.getElementById('achlist'); if (!box) return;
  /* two explicit vertical columns — first half left, second half right */
  const half = Math.ceil(LIST.length / 2);
  const col = items => items.map(([id, name]) =>
    `<div class="ach${owned.has(id) ? '' : ' locked'}"><span class="ico">&#127942;</span>${name}</div>`).join('');
  box.innerHTML = `<div class="achcol">${col(LIST.slice(0, half))}</div>` +
                  `<div class="achcol">${col(LIST.slice(half))}</div>`;
  const c = document.getElementById('achcount');
  if (c) c.textContent = `${owned.size} / ${LIST.length}`;
}
