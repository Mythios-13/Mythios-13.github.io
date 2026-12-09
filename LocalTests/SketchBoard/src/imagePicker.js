// imagePicker.js — Q2 stage 3 (session 6): the F4 image-pick seam extracted from app.js.
// browserLoadImageFile/readFileAsDataURL were already top-level and move VERBATIM
// (only an export keyword added); probeImageSize/pickImageData were boot-closure helpers
// and now take env/toast as parameters. No mutation needle targets this region, so no
// re-anchors are needed here.

/** F4 default picker: File System Access API when present, else hidden <input type=file>
 *  accept=image/* + FileReader.readAsDataURL. Resolves {name,dataUrl} or null on cancel. */
export function browserLoadImageFile() {
  const ACCEPT = { 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp'] };
  if (typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function') {
    return window.showOpenFilePicker({ types: [{ description: 'Image', accept: ACCEPT }] })
      .then(async (handles) => {
        const [handle] = handles;
        const file = await handle.getFile();
        return { name: file.name, dataUrl: await readFileAsDataURL(file) };
      }, () => null);                                              // AbortError -> cancel
  }
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') { reject(new Error('no DOM available to pick an image')); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    let settled = false;
    input.addEventListener('cancel', () => { if (!settled) { settled = true; input.remove(); resolve(null); } });
    input.addEventListener('change', () => {
      if (settled) return;
      settled = true;
      const file = input.files && input.files[0];
      input.remove();
      if (!file) { resolve(null); return; }
      readFileAsDataURL(file).then((dataUrl) => resolve({ name: file.name, dataUrl }), reject);
    });
    document.body && document.body.appendChild(input);
    input.click();
  });
}

function readFileAsDataURL(file) {
  if (typeof file.arrayBuffer === 'function' && typeof btoa === 'function') {
    return file.arrayBuffer().then((buf) => {
      const bytes = new Uint8Array(buf);
      let bin = '';
      const CHUNK = 0x8000;                                        // avoid arg-count limits on big files
      for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
      const mime = file.type || 'application/octet-stream';
      return `data:${mime};base64,${btoa(bin)}`;
    });
  }
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') { reject(new Error('no FileReader available')); return; }
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(fr.error || new Error('read failed'));
    fr.readAsDataURL(file);
  });
}

/** Measure a data-URL image via the injectable ImageCtor seam; null when unavailable/failed. */
export function probeImageSize(env, src) {
  return new Promise((resolve) => {
    if (typeof env.ImageCtor !== 'function') { resolve(null); return; }
    let settled = false;
    const done = (w, h) => { if (!settled) { settled = true; resolve(w > 0 && h > 0 ? { width: w, height: h } : null); } };
    try {
      const img = new env.ImageCtor();
      img.onload = () => done(img.naturalWidth || img.width || 0, img.naturalHeight || img.height || 0);
      img.onerror = () => done(0, 0);
      img.src = src;
    } catch (e) { done(0, 0); }
  });
}

/** F4-4/F4-5 semantics, unchanged: load via the seam, validate, measure. Returns
 * {dataUrl,width,height} or null after toasting the precise reason (cancel stays SILENT). */
export async function pickImageData(env, toast) {
  let picked = null;
  try { picked = await env.loadImageFile(); }     // null = cancelled (silent, F4-4)
  catch (e) { toast(`Could not open image: ${e && e.message ? e.message : e}`); return null; }
  if (!picked || typeof picked.dataUrl !== 'string') return null;
  if (!picked.dataUrl.startsWith('data:image/')) { toast('That file is not an image'); return null; }
  const dims = (picked.width > 0 && picked.height > 0)
    ? { width: picked.width, height: picked.height }   // seam may supply natural size...
    : await probeImageSize(env, picked.dataUrl);        // ...else measure via ImageCtor seam
  if (!dims) { toast('Could not read image dimensions'); return null; }
  return { dataUrl: picked.dataUrl, width: dims.width, height: dims.height };
}
