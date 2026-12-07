/* Mulberry32 seeded PRNG — same seed => same world. Override with ?seed=N */
const q = new URLSearchParams(location.search).get('seed');
export const SEED = q ? (parseInt(q) >>> 0) : (Math.random() * 1e9) >>> 0;
let _s = SEED >>> 0;
export const rnd = () => {
  _s = _s + 0x6D2B79F5 | 0;
  let t = Math.imul(_s ^ _s >>> 15, 1 | _s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
