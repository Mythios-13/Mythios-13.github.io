/* Animation: each track moves one parameter around its slider value. t runs from 0 to 1 over the loop. */
const MOTIONS = {
  flow: ['Flow', 'Moves forward without ever turning back, and loops'],
  travel: ['Travel', 'Goes from one value to another, once: to bring something in, or take it away. The loop then starts again'],
  swing: ['Swing', 'Goes to both sides of the value'],
  pulse: ['Pulse', 'Jumps by the amount, then returns'],
  wander: ['Wander', 'Drifts irregularly, and loops'],
  sweep: ['Sweep', 'Goes straight to value + amount, then starts again']
};
/* Travel: where a track is between its two ends. The last of `frames` frames is exactly the end. */
const travelAt = (tr, t, frames) => tr.from + (tr.to - tr.from) * Math.min(1, (t * tr.n % 1) / Math.max(0.01, 1 - tr.n / frames));
/* First ends of a Travel: right across for a slider that goes below zero, otherwise from nothing to the slider's value. */
const travelReach = spec => 2 * Math.max(Math.abs(spec[1]), Math.abs(spec[2]));
const travelEnds = (spec, value) => spec[1] < 0 ? { from: -travelReach(spec), to: travelReach(spec) } : { from: 0, to: value || spec[2] };
const waveOf = (motion, t, times) => {
  const a = Math.PI * 2 * t * times;
  if (motion === 'swing') return Math.sin(a);
  if (motion === 'pulse') return (0.5 - 0.5 * Math.cos(a)) ** 3;
  if (motion === 'sweep') return (t * times) % 1;
  return (Math.sin(a + 0.9) - Math.sin(0.9) + 0.7 * (Math.sin(2 * a + 4.1) - Math.sin(4.1)) + 0.45 * (Math.sin(3 * a + 2.3) - Math.sin(2.3))) / 1.7;
};

/* ---- video ---- */
/* The smallest H.264 level (as in the codec string) that allows this size and speed. */
function h264Level(w, h, fps, bitrate) {
  const mbs = Math.ceil(w / 16) * Math.ceil(h / 16), side = Math.max(Math.ceil(w / 16), Math.ceil(h / 16));
  const table = [[31, 108000, 3600, 14e6], [40, 245760, 8192, 20e6], [42, 522240, 8704, 50e6], [50, 589824, 22080, 135e6], [51, 983040, 36864, 240e6], [52, 2073600, 36864, 240e6], [60, 4177920, 139264, 240e6], [61, 8355840, 139264, 480e6], [62, 16711680, 139264, 800e6]];
  return table.filter(([, rate, size, bits]) => mbs * fps <= rate && mbs <= size && side <= Math.sqrt(size * 8) && bitrate <= bits * 1.25).map(r => r[0].toString(16).padStart(2, '0'));
}
async function videoSetup(w, h, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined') return null;
  const names = [...['6400', '4d00', '42e0'].flatMap(p => h264Level(w, h, fps, bitrate).slice(0, 3).map(l => 'avc1.' + p + l)), 'vp09.00.51.08', 'vp09.00.61.08'];
  for (const codec of names) {
    const config = { codec, width: w, height: h, framerate: fps, bitrate, bitrateMode: 'variable', latencyMode: 'quality', ...(codec.startsWith('avc1') ? { avc: { format: 'avc' } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* try the next one */ }
  }
  return null;
}
/* Whether an H.264 film uses the full range of brightness, read from its own header (`avcC`). Without a word on it, the
   standard says no. Safari's encoder claims the full range in its description but writes the usual one. */
function h264FullRange(avcC) {
  const size = avcC[6] << 8 | avcC[7], raw = avcC.subarray(8, 8 + size), sps = []; let at = 0;
  for (let i = 1; i < raw.length; i++) if (!(raw[i] === 3 && raw[i - 1] === 0 && raw[i - 2] === 0)) sps.push(raw[i]);
  const bit = () => { if (at >= sps.length * 8) throw new RangeError('short header'); return sps[at >> 3] >> (7 - (at++ & 7)) & 1; }, bits = n => { let v = 0; while (n--) v = v * 2 + bit(); return v; };
  const ue = () => { let n = 0; while (!bit()) n++; return 2 ** n - 1 + bits(n); }, se = () => { const v = ue(); return v & 1 ? (v + 1) / 2 : -v / 2; };
  try {
    const profile = bits(8); bits(16); ue();
    if ([100, 110, 122, 244, 44, 83, 86, 118, 128].includes(profile)) {
      const chroma = ue(); if (chroma === 3) bit(); ue(); ue(); bit();
      if (bit()) for (let i = 0; i < (chroma === 3 ? 12 : 8); i++) if (bit()) for (let j = 0, last = 8, next = 8; j < (i < 6 ? 16 : 64); j++) { if (next) next = (last + se() + 256) % 256; last = next || last; }
    }
    ue(); const order = ue(); if (order === 0) ue(); else if (order === 1) { bit(); se(); se(); for (let n = ue(); n > 0; n--) se(); }
    ue(); bit(); ue(); ue(); if (!bit()) bit(); bit(); if (bit()) { ue(); ue(); ue(); ue(); }
    if (!bit()) return false;                          // nothing about the picture's use
    if (bit() && bits(8) === 255) bits(32); if (bit()) bit();
    return !!bit() && (bits(3), !!bit());
  } catch { return false; }
}
const breathe = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

/* job: { canvas, core, w, h, fps, frames, bitrate, draw(i), progress(done), signal }. Resolves with an MP4 blob. */
async function encodeMp4(job, config) {
  const { canvas, core, w, h, fps, frames } = job, out = []; let meta = null, broken = null;
  const enc = new VideoEncoder({
    output(chunk, m) { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); out.push({ data, key: chunk.type === 'key', at: Math.round(chunk.timestamp * fps / 1e6) }); if (m?.decoderConfig) meta = m.decoderConfig; },
    error(e) { broken = e; }
  });
  try {
    enc.configure(config);
    for (let i = 0; i < frames; i++) {
      if (job.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      await job.draw(i);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), alpha: 'discard' });
      enc.encode(f, { keyFrame: i % Math.round(fps * 2) === 0 }); f.close();
      job.progress(i + 1);
      do { await breathe(); if (broken) throw broken; } while (enc.encodeQueueSize > 6 && !job.signal.aborted);
    }
    await enc.flush(); if (broken) throw broken;
  } finally { if (enc.state !== 'closed') enc.close(); }
  const vp9 = config.codec.startsWith('vp09'), d = meta?.description, avcC = !d ? null : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d); if (!vp9 && !avcC) throw new Error('The browser gave no H.264 header');
  const cs = meta?.colorSpace || {}, pick = (v, map, d) => map[v] ?? d, full = (vp9 ? cs.fullRange : h264FullRange(avcC)) ? 1 : 0;
  const color = [pick(cs.primaries, { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9 }, 1), pick(cs.transfer, { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, 1), pick(cs.matrix, { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }, 1), full];
  const setup = !vp9 ? avcC : new Uint8Array([1, 0, 0, 0, 0, +config.codec.split('.')[2], (8 << 4) | (1 << 1) | full, color[0], color[1], color[2], 0, 0]);
  /* Picture and sound alternate, a group of 30 frames at a time, so players need not jump about. */
  const sound = job.sound ? await encodeSound(job.sound, job.repeat, job.signal) : null, groups = [], body = []; if (job.sound && !sound) job.silent = true;
  for (let i = 0, p = 0; i < out.length; i += 30) { for (const f of out.slice(i, i + 30)) body.push(f.data); if (!sound) continue;
    const end = i + 30 >= out.length ? sound.packets.length : Math.min(sound.packets.length, Math.ceil(((i + 30) / fps * RATE + sound.info[4]) / sound.info[3])); groups.push(end - p); while (p < end) body.push(sound.packets[p++]); }
  return new Blob([core.mp4Head([w, h, fps * 1000, 1000, vp9 ? 1 : 0, ...color], out, setup, sound, groups), ...body], { type: 'video/mp4' });
}

/* For browsers without WebCodecs, or pages not served over https: records in real time. */
async function recordLive(job) {
  const type = [...(job.sound ? ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640033,opus', 'video/webm;codecs=vp9,opus'] : ['video/mp4;codecs=avc1.640033']), 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t));
  if (!type || !job.canvas.captureStream) throw new Error('This browser cannot make videos. Try PNG frames.');
  await job.draw(0);
  const stream = job.canvas.captureStream(job.fps); let ctx = null, node = null;
  if (job.sound) { ctx = new AudioContext({ sampleRate: RATE }); await ctx.resume(); const b = ctx.createBuffer(2, job.sound[0].length, RATE), to = ctx.createMediaStreamDestination(); job.sound.forEach((c, i) => b.copyToChannel(c, i)); node = ctx.createBufferSource(); node.buffer = b; node.loop = true; node.connect(to); stream.addTrack(to.stream.getAudioTracks()[0]); }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: job.bitrate }), parts = [];
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  const ended = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = e => no(e.error || new Error('Recording failed')); });
  rec.start(1000); node?.start(); const start = performance.now(), length = job.frames / job.fps * 1000; let failure = null;
  try { for (;;) { const gone = performance.now() - start; if (gone >= length) break; if (job.signal.aborted) throw new DOMException('Cancelled', 'AbortError'); const i = Math.floor(gone / 1000 * job.fps); await job.draw(i); job.progress(i + 1); await new Promise(r => setTimeout(r, Math.max(0, (i + 1) * 1000 / job.fps - (performance.now() - start)))); } }
  catch (e) { failure = e; }
  if (rec.state !== 'inactive') rec.stop(); await ended; stream.getTracks().forEach(t => t.stop()); ctx?.close(); if (failure) throw failure;
  return new Blob(parts, { type: type.split(';')[0] });
}

/* A ZIP without compression: PNG files are already compressed. */
async function zipFiles(files, crc) {
  const text = new TextEncoder(), parts = [], index = []; let at = 0;
  for (const { name, blob } of files) {
    const n = text.encode(name), sum = crc(new Uint8Array(await blob.arrayBuffer())), common = [20, 0x800, 0, 0, 0x5c21, sum & 0xffff, sum >>> 16, blob.size & 0xffff, blob.size >>> 16, blob.size & 0xffff, blob.size >>> 16, n.length, 0];
    parts.push(Uint16Array.from([0x4b50, 0x0403, ...common]), n, blob);
    index.push(Uint16Array.from([0x4b50, 0x0201, 20, ...common, 0, 0, 0, 0, 0, at & 0xffff, at >>> 16]), n); at += 30 + n.length + blob.size;
    if (at > 4.2e9) throw new Error('More than 4 GB of frames: choose a smaller size or a shorter loop');
  }
  const size = index.reduce((s, p) => s + p.byteLength, 0);
  return new Blob([...parts, ...index, Uint16Array.from([0x4b50, 0x0605, 0, 0, files.length, files.length, size & 0xffff, size >>> 16, at & 0xffff, at >>> 16, 0])], { type: 'application/zip' });
}
