/* The visitor's own photo or video as footage for the Camcorder and the Lens. It is read in the page and never sent anywhere. */
const IMAGE_NAMES = /\.(jpe?g|png|webp|gif|avif|bmp|svg|ico|heic|heif|tiff?|jxl)$/i, VIDEO_NAMES = /\.(mp4|m4v|mov|webm|mkv|avi|ogv|3gp|mpe?g|wmv|flv|mts|m2ts)$/i;
const once = (target, good, bad, ms, late) => new Promise((ok, no) => {
  const end = (f, v) => { clearTimeout(timer); target.removeEventListener(good, yes); target.removeEventListener(bad, nope); f(v); }, yes = () => end(ok), nope = () => end(no, new Error(late)), timer = setTimeout(nope, ms);
  target.addEventListener(good, yes); target.addEventListener(bad, nope);
});

async function openPhoto(file, url, limit) {
  const img = new Image(); img.src = url;
  try { await img.decode(); } catch {
    const kind = /hei[cf]/i.test(file.type + file.name) ? 'HEIC photos open only in Safari. Export it as JPEG, or set the iPhone camera to "Most Compatible".' : /\.(tiff?|jxl)$/i.test(file.name) ? 'This browser cannot open this photo format. Save it as JPEG or PNG.' : 'This photo cannot be opened: the file is damaged or in a format this browser does not know. Try JPEG or PNG.';
    throw new Error(kind);
  }
  let w = img.naturalWidth || 1600, h = img.naturalHeight || 1200; const vector = /svg/i.test(file.type + file.name), k = vector ? Math.min(limit, 2560) / Math.max(w, h) : Math.min(1, limit / Math.max(w, h)), c = document.createElement('canvas');
  c.width = w = Math.max(1, Math.round(w * k)); c.height = h = Math.max(1, Math.round(h * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
  return { source: c, w, h, video: null, length: 0, note: /gif$/i.test(file.type || file.name) ? 'Only the first picture of a GIF is used. For movement, use a video.' : '' };
}

async function openVideo(file, url, limit) {
  const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  const help = 'This browser cannot play this video. Convert it to MP4 (H.264), which works everywhere.';
  await once(v, 'loadeddata', 'error', 20000, help); if (!v.videoWidth) throw new Error(help);
  if (v.videoWidth > limit || v.videoHeight > limit) throw new Error('This video is larger than this GPU can show. Reduce it to 4K or less.');
  if (!Number.isFinite(v.duration)) { v.currentTime = 1e8; for (let i = 0; i < 60 && !Number.isFinite(v.duration); i++) await new Promise(r => setTimeout(r, 50)); v.currentTime = 0; await once(v, 'seeked', 'error', 5000, help).catch(() => {}); }
  return { source: v, w: v.videoWidth, h: v.videoHeight, video: v, length: Number.isFinite(v.duration) ? v.duration : 0, note: '' };
}

async function openMedia(file, limit) {
  if (!file.size) throw new Error('This file is empty.');
  const url = URL.createObjectURL(file), video = file.type.startsWith('video/') || VIDEO_NAMES.test(file.name), photo = file.type.startsWith('image/') || IMAGE_NAMES.test(file.name);
  try {
    if (!video && !photo) throw new Error('Choose a photo (JPEG, PNG, WebP, AVIF…) or a video (MP4, WebM, MOV).');
    const m = await (video && !file.type.startsWith('image/') ? openVideo(file, url, limit) : openPhoto(file, url, Math.min(limit, 6144)));
    return { ...m, sound: m.video ? await readSound(file) : null, name: file.name || 'Pasted picture', url, frame: 0, stamp: Math.random() };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}
function closeMedia(m) { if (!m) return; if (m.video) { m.video.pause(); m.video.removeAttribute('src'); m.video.load(); } URL.revokeObjectURL(m.url); }

/* Moves a paused video to `at` seconds and waits until that picture is ready. */
async function seekMedia(m, at) {
  const v = m?.video; if (!v) return; v.pause(); const to = Math.min(m.length ? at % m.length : 0, Math.max(0, m.length - 0.002)) + 0.001;
  if (Math.abs(v.currentTime - to) > 0.0005) { const ready = once(v, 'seeked', 'error', 8000, 'The video could not be read at this moment.'); v.currentTime = to; await ready; }
  m.frame = v.currentTime;
}

GLSL.media = () => HEAD + `in vec2 uv; uniform sampler2D uMedia; uniform vec2 uSize, uFrame; uniform bool uFit; uniform vec4 uView; out vec4 outColor;
void main(){ vec2 p = vec2(uv.x, 1.0 - uv.y) - 0.5; float have = uFrame.x / uFrame.y, want = uSize.x / uSize.y; bool wider = have > want;
  if (uView.x > 0.0) { p *= uSize / min(uSize.x, uSize.y); float a = cos(uView.w), b = sin(uView.w); p = vec2(a * p.x + b * p.y, a * p.y - b * p.x) / uView.x * min(uSize.x, uSize.y) / uSize - uView.yz; if (!uFit) p = 0.5 - abs(1.0 - mod(p + 0.5, 2.0)); }
  p *= (wider != uFit) ? vec2(want / have, 1.0) : vec2(1.0, have / want);
  vec2 e = (0.5 - abs(p)) * uFrame / max(fwidth(p) * uFrame, 1e-4); float in1 = clamp(min(e.x, e.y) + 0.5, 0.0, 1.0);
  vec4 c = texture(uMedia, p + 0.5); outColor = vec4(c.rgb * c.a, c.a) * in1; if (uFit) outColor.a = max(outColor.a, 1.0 - in1); }`;
