/* The Faces style seen from the rest of Lumen: reads a photo once (an album of people), then draws them at any moment
   of the loop on an ordinary canvas. The renderer lays that canvas over a background, then adds the usual effects. */
let photo = null, MEAN = null, eyes = null;
ACTS.still = { name: 'Still', at: () => ({}) };
/* off, act, pose, strong (caricature), x, y, size, then what was chosen by hand for one person; anything missing is as in the photo. */
const CHOICES = ['cut', 'fringe', 'hat', 'beard', 'garment', 'pattern', 'neckwear', 'cheeks', 'lips', 'lids'], INKS = ['main', 'second', 'hair', 'tips', 'blush', 'lipColor', 'lidColor'], hexOf = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''), ofHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/* What a person looks like: the photo, then the choices made by hand. */
function dress(p, mine) {
  const f = p.found, m = mine, y = p.style = { ...f, ...Object.fromEntries(CHOICES.map(k => [k, m[k] || f[k]])), main: m.main || f.main, second: m.second || f.second };
  /* Hair of an unusual colour may have been taken for a beanie: without the hat, it gets that colour back. */
  p.color = { ...p.color, hair: m.hair || (m.hat === 'none' && f.hat === 'beanie' ? p.hat.top : f.hair), tips: m.tips || (m.hair ? null : f.tips) }; for (const k of Object.keys(p)) if (k.startsWith('body')) delete p[k]; makeUp(p, m);
  if (m.fringe && m.fringe !== f.fringe) y.low = f.fringe === 'none' ? 4 : Math.min(f.low, 5);
  /* Hair and hats take time to shape: only when they change. */
  const key = [y.cut, y.fringe, y.low, y.hat] + ''; if (p.shaped === key) return; p.shaped = key; p.cuts = null; growHair(p, y); putHat(p, y);
}
/* Starts the second WebAssembly module and hands it the models; their text is then forgotten, to give the memory back. */
async function wake() {
  if (eyes) return; const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(FACES_WASM), c => c.charCodeAt(0)), {}); instance.exports.__wasm_call_ctors?.();
  MEAN = FACES_MODELS.mean; eyes = Eyes.load(instance.exports, FACES_MODELS.nets); FACES_MODELS = null;
}
/* source: a canvas or a video. `tell(text)` is called between steps, and lets the page breathe. */
async function readPhoto(source, w, h, tell) {
  const k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(source, 0, 0, c.width, c.height);
  await tell('Looking for faces…'); const pic = g.getImageData(0, 0, c.width, c.height), people = []; let last = performance.now(); eyes.open(pic);
  const found = (await eyes.find(async () => { if (performance.now() - last > 40) { await tell('Looking for faces…'); last = performance.now(); } })).slice(0, 24);
  for (const [i, f] of found.entries()) {
    const say = () => tell(`Reading faces… ${Math.round(100 * i / found.length)}%`); await say(); const mesh = eyes.mesh(f); if (mesh.sure < 5) continue;   // only a shape in the scenery
    await say(); const nets = [eyes.hair(mesh), eyes.hair(mesh, 1.4, 0.1)]; await say(); const p = measure(pic, mesh, nets, MEAN); p.photo = pic; p.sure = mesh.sure; p.glasses = findGlasses(pic, p); await say();
    p.found1 = readHair(p); p.found = { ...p.found1, ...readClothes(p), hair: p.color.hair }; Object.assign(p.found, readMakeup(p)); delete p.cells; delete p.specks; dress(p, {}); people.push(p);
  }
  /* A small doubtful face beside a sure and much larger one is only a shape. */
  const plain = people.filter(p => p.sure > 6.8 || !people.some(q => q.sure > 12 && q.s > 2.5 * p.s)); people.splice(0, people.length, ...plain);
  people.sort((a, b) => a.seen[152][1] - b.seen[152][1]); await tell('Reading the background…'); const post = { flat: poster(pic, people, 9, 1500), meme: poster(pic, people, 6, 3200), paper: poster(pic, people, 7, 2300) };
  const faces = people.map(p => { const [x0, y0, x1, y1] = boxOf(p.oval), s = Math.max(x1 - x0, y1 - y0) * 1.5, t = document.createElement('canvas'); t.width = t.height = 96; t.getContext('2d').drawImage(c, (x0 + x1 - s) / 2, (y0 + y1 - s) / 2 - s * 0.05, s, s, 0, 0, 96, 96); return t; });
  return { pic, people, post, faces };
}
/* The people to draw, each with its place in the album, dressed and turned as asked. */
function onStage(album, set) {
  return album.people.map((p, i) => ({ p, i, mine: set.cast[i] || {} })).filter(o => !o.mine.off).map(o => {
    const { p, mine } = o, key = JSON.stringify([...CHOICES, ...INKS].map(k => mine[k] || 0)); if (p.dressed !== key) { p.dressed = key; dress(p, { ...mine, ...Object.fromEntries(INKS.filter(k => mine[k]).map(k => [k, ofHex(mine[k])])) }); }
    p.deep = 110; if (mine.pose !== 'front' && !ACTS[mine.act]?.facing) return o; const t = JSON.stringify([p.shaped, p.style, p.color, p.paint]);
    if (p.turnedTo?.key !== t) { const f = facing(p); growHair(f, f.style); putHat(f, f.style); f.key = t; p.turnedTo = f; } return { ...o, p: p.turnedTo };
  });
}
/* The part of the photo shown, with the shape of the picture: [x, y, width, height]. Moving somebody does not change it. */
function viewOf(album, set, list, w, h) {
  const W = album.pic.width, H = album.pic.height, inside1 = set.back === 'shapes'; let x0 = 0, y0 = 0, x1 = W, y1 = H;
  if (set.frame !== 'photo' && list.length) {
    x0 = y0 = 1e9; x1 = y1 = -1e9;
    for (const { p } of list) {
      const u = p.s, hat = p.wear.flatMap(q => q.loops).flat(), c = middle(p.oval);
      if (set.only && FACE_STYLES[set.look].emoji) { for (const [x, y] of [[c[0] - 14 * u, c[1] - 13 * u], [c[0] + 14 * u, c[1] + 14 * u], ...hat.map(q => [c[0] + (q[0] - c[0]) * 1.2, c[1] + (q[1] - c[1]) * 1.2])]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } continue; }
      for (const [x, y] of [...hat, ...p.hair.front.flat(), ...p.oval]) { x0 = Math.min(x0, x - 3.4 * u); x1 = Math.max(x1, x + 3.4 * u); y0 = Math.min(y0, y - 3 * u); } x0 = Math.min(x0, p.root[0] - 20.5 * u); x1 = Math.max(x1, p.root[0] + 20.5 * u); y1 = Math.max(y1, p.root[1] + 21 * u);
    }
  }
  let bw = x1 - x0, bh = y1 - y0; const want = w / h, grow = !(inside1 && set.frame === 'photo');
  if ((bw / bh < want) === grow) { const n = bh * want; x0 -= (n - bw) / 2; bw = n; } else { const n = bw / want; y0 -= (n - bh) * (grow ? 0.4 : 0.5); bh = n; }
  if (inside1) { const k = Math.min(1, W / bw, H / bh); x0 += bw * (1 - k) / 2; y0 += bh * (1 - k) / 2; bw *= k; bh *= k; x0 = clamp(x0, 0, W - bw); y0 = clamp(y0, 0, H - bh); }
  return [x0, y0, bw, bh];
}
/* Everybody at moment t (0 to 1) of a loop of `dur` seconds: poses, with where each one was moved. */
function posesAt(album, set, w, h, t, dur) {
  const list = onStage(album, set), box = viewOf(album, set, list, w, h), fps = FACE_STYLES[set.look].fps, steps = Math.max(1, Math.round(dur * (fps || 1))), step = fps ? Math.floor((t % 1) * steps + 1e-6) : 0, at = fps ? step / steps : t % 1, turns = Math.max(1, Math.round(dur / 6)), short = Math.min(box[2], box[3]);
  return { box, step, at, poses: list.map(({ p, i, mine }) => { const q = pose(p, MEAN, (mine.strong ?? 130) / 100, ACTS[mine.act || 'natural'].at(at * turns % 1, i)), k = clamp((mine.size ?? 100) / 100, 0.05, 20), [cx, cy] = middle(p.oval); q.shift = [k, 0, 0, k, cx * (1 - k) + (mine.x || 0) / 100 * short, cy * (1 - k) + (mine.y || 0) / 100 * short]; q.who = i; return q; }) };
}
/* set: the settings of the style. `palette`: Lumen's colours, used by Pop art, Pixel art and behind Cubism. */
function drawFaces(canvas, w, h, album, set, palette, t, dur) {
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } const g = canvas.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); photo = album.pic;
  const { box, step, at, poses } = posesAt(album, set, w, h, t, dur), style = FACE_STYLES[set.look], people = poses.map(q => q.person), post = album.post, bg = ['own', 'shapes'].includes(set.back) ? set.back : 'none', calm = poses.every(q => (set.cast[q.who]?.act) === 'still');
  /* The dots on faces: the colour of the palette closest to red. */
  const red = labOf(238, 74, 82), off = c => { const v = labOf(...c); return Math.hypot(v[1] - red[1], v[2] - red[2]) + 0.3 * Math.abs(v[0] - red[0]); }, dots = palette.slice().sort((a, b) => off(a) - off(b))[0];
  const o = { seed: calm ? 1 : 1 + Math.floor(at * 3 * Math.max(1, Math.round(dur * 2)) + 1e-6) % 3, wave: 1, step: calm ? 1 : step + 1, grain: Math.max(box[2], box[3]) / 1300, frame: box, only: set.only, palette, dots };
  g.save(); g.scale(w / box[2], h / box[3]); g.translate(-box[0], -box[1]);
  if (style.whole) style.whole(g, box, poses, o, { bg, four: set.four }, post);
  else {
    if (bg === 'shapes') style.scene(g, album.pic.width, album.pic.height, post[set.look] || post.flat, o, people);
    else if (bg === 'own') { if (style.backdrop) style.backdrop(g, box, o, people); else { const c = labOf(...(people[0]?.style.main || post.flat.base)); g.fillStyle = set.look === 'meme' ? '#fff' : c[1] + c[2] > 6 ? '#a9c6cc' : '#ecc9a0'; g.fillRect(...box); } }
    for (const q of poses) { g.save(); g.transform(...q.shift); style.face(g, q, o); g.restore(); }
  }
  if (set.dots) for (const q of poses) { const r = Math.max(q.u * 0.09, box[3] / 1400); g.fillStyle = '#4dffa8'; for (const p of q.p) { const x = p[0] * q.shift[0] + q.shift[4], y = p[1] * q.shift[3] + q.shift[5]; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
  g.restore(); return canvas;
}
/* Who is under a point of the picture (0 to 1 across and down), the nearest to the viewer first; -1 for nobody. */
function whoIsAt(album, set, w, h, t, dur, x, y) {
  const { box, poses } = posesAt(album, set, w, h, t, dur); if (set.four && FACE_STYLES[set.look].panels) { x = x * 2 % 1; y = y * 2 % 1; } const px = box[0] + x * box[2], py = box[1] + y * box[3];
  for (const q of poses.slice().reverse()) { const P = q.person, u = P.s, X = (px - q.shift[4]) / q.shift[0], Y = (py - q.shift[5]) / q.shift[3], [cx, cy] = middle(P.oval); if (Math.hypot(X - cx, (Y - cy) * 0.85) < 11.5 * u || (Y > P.root[1] && Math.abs(X - P.root[0]) < 18 * u)) return q.who; } return -1;
}
/* What the panel shows for one person: the names read in the photo, and the present colours. */
const about = (album, i) => { const p = album.people[i]; return { found: p.found, inks: { main: hexOf(p.style.main), second: hexOf(p.style.second), hair: hexOf(p.color.hair), tips: hexOf(p.color.tips || p.color.hair), blush: hexOf(p.paint.blush?.c || BLUSH), lipColor: hexOf(p.color.lips), lidColor: hexOf(p.paint.lid || LID) } }; };
const names = list => Object.fromEntries(Object.entries(list).map(([k, v]) => [k, v.name]));
return { wake, read: readPhoto, draw: drawFaces, whoIsAt, about, looks: names(FACE_STYLES), acts: { still: 'Still', ...names(ACTS) }, menus: { cut: names(CUTS), fringe: names(FRINGES), hat: names(HATS), beard: names(BEARDS), garment: names(GARMENTS), pattern: names(PATTERNS), neckwear: names(NECKWEAR), cheeks: names(CHEEKS), lips: names(MOUTHS), lids: names(LIDS) }, extras: k => ({ only: !!FACE_STYLES[k].emoji, four: !!FACE_STYLES[k].panels }), moves: k => !!FACE_STYLES[k].fps || k === 'meme' };
