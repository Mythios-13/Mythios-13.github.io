/* Makeup: what the photo shows, what was chosen by hand, and how it is laid. Nothing is added that is not one of the two. */
const CHEEKS = { none: { name: 'None' }, soft: { name: 'Rosy', k: 1 }, strong: { name: 'Strong', k: 1.8 } }, MOUTHS = { natural: { name: 'Natural' }, stick: { name: 'Lipstick' } }, LIDS = { none: { name: 'None' }, shadow: { name: 'Eye shadow' } };
const BLUSH = [236, 92, 86], LID = [142, 100, 164];
/* Shadows redden skin too, so the better lit cheek decides, compared with the nose and the chin. Eye shadow cannot be told
   from the shadow of the brow: it is never guessed. */
function readMakeup(P) {
  const red = (l, r) => { const c = typical(l.flatMap(i => { const [x, y] = P.seen[i], d = r * P.s; return pick(P.photo, [[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d]], (u, v) => P.maskAt(u, v) < 0.3); }).sort((a, b) => lum(a) - lum(b)), 0.3, 0.7), v = c && labOf(...c); return v ? v[1] / Math.max(v[0], 10) : null; };
  const cheeks = [red([50, 205], 0.5), red([280, 425], 0.5)].filter(v => v !== null), rest = [red([5, 195], 0.3), red([199, 200], 0.4)].filter(v => v !== null), lips = labOf(...P.color.lips), skin = labOf(...P.color.skin);
  return { cheeks: P.found.beard === 'none' && cheeks.length > 1 && rest.length && Math.min(...cheeks) - rest.reduce((a, b) => a + b) / rest.length > 0.035 ? 'soft' : 'none', lips: lips[0] < skin[0] * 0.6 || lips[1] / Math.max(lips[0], 10) > 0.43 ? 'stick' : 'natural', lids: 'none' };
}
/* Works out the colours for one person, from the style chosen and the colours picked (`mine`). */
function makeUp(P, mine) {
  const y = P.style, bare = P.bareLips ||= P.color.lips, stick = y.lips === 'stick', plain = P.found.lips === 'stick' ? tone(P.color.skin, [176, 84, 80], 0.38) : tone(bare, P.color.skin, 0.3);
  P.color.lips = stick ? mine.lipColor || (P.found.lips === 'stick' ? bare : tone(bare, [196, 30, 52], 0.6)) : plain;
  P.paint = { stick, blush: y.cheeks === 'none' ? null : { c: mine.blush || BLUSH, k: CHEEKS[y.cheeks].k, own: !!(mine.cheeks || mine.blush), dyed: !!mine.blush }, lid: y.lids === 'none' ? null : mine.lidColor || LID, lash: mine.lids !== 'none' && y.beard === 'none' };
}
const rosy = (P, skin, k) => tone(skin, P.paint.blush.c, Math.min(0.95, k * P.paint.blush.k)), lidTone = (P, skin, plain) => P.paint.lid ? tone(skin, P.paint.lid, 0.78) : plain;
/* Eye shadow: a larger eye behind the eye, raised so that only its upper part shows. */
const shadowLid = (g, P, skin, eye, u, k = 1.34, up = 0.35, put = (l, c) => fill(g, l, rgb(c))) => { if (P.paint.lid) put(grown(eye, middle(eye), k).map(([x, y]) => [x, y - up * u]), lidTone(P, skin)); };
