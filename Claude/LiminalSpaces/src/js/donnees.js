// Charge les paquets dist/donnees-NN.js, produits par construire.mjs. Chacun appelle HS_DONNEES({ nom: base64 }).
const TYPES = { jpg:'image/jpeg', webp:'image/webp', json:'application/json' };
export async function loadPacks(base, onProgress) {
  const blobs = {}, n = window.HS_PAQUETS; let done = 0;
  window.HS_DONNEES = d => { for (const k in d) blobs[k] = new Blob([Uint8Array.from(atob(d[k]), c => c.charCodeAt(0))], { type: TYPES[k.split('.').pop()] || '' }); };
  const one = i => new Promise((ok, ko) => { const s = document.createElement('script'), f = `donnees-${String(i).padStart(2,'0')}.js`; s.src = base+f; s.onload = () => { s.remove(); onProgress(++done/n); ok(); }; s.onerror = () => ko(Error(f+' introuvable')); document.head.append(s); });
  const it = [...Array(n).keys()].values(); await Promise.all([...Array(4)].map(async () => { for (const i of it) await one(i); }));
  delete window.HS_DONNEES; return blobs;
}
