/* Sound for the Camcorder: the imported video's own, and tape faults that follow the picture's glitches. */
const RATE = 48000, SOUND_FILE_MAX = 700e6;

/* The same dice as the shader, so sound and picture agree on every accident. */
function dice(a, b, c) {
  let [x, y, z] = [a, b, c].map(v => (Math.imul(Math.floor(v), 1664525) + 1013904223) | 0); const mul = Math.imul;
  x = (x + mul(y, z)) | 0; y = (y + mul(z, x)) | 0; z = (z + mul(x, y)) | 0; x ^= x >>> 16; y ^= y >>> 16; z ^= z >>> 16; x = (x + mul(y, z)) | 0; y = (y + mul(z, x)) | 0; z = (z + mul(x, y)) | 0;
  return [x, y, z].map(v => (v >>> 8) / 16777216);
}
/* What goes wrong at a moment: which accident, and how strongly. Mirrors GLSL.tape. */
function accident(m, seedX) {
  const g = m.uAccident, when = m.uPhase / m.uHold, ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const on = g[0] <= m.tGlitch * 1.1 - 0.02 ? ease(0, 0.05, when) * (1 - ease(0.3 + 0.4 * g[2], 0.36 + 0.4 * g[2], when)) : 0;
  const edge = Math.min(m.uRoll, 1 - m.uRoll);
  return { kind: Math.floor(g[1] * 4), amp: on * (0.45 + 0.55 * dice(m.uBeat, 8, 9 + seedX * 97)[0]) * (0.5 + m.tGlitch), band: m.tTrack * (0.12 + Math.exp(-edge * edge / 0.004)) };
}

/* Reads the sound of a file; null when it has none or the browser cannot decode it. */
async function readSound(file) {
  if (file.size > SOUND_FILE_MAX) return null;
  try { const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await file.arrayBuffer()); return b.length > 1 ? b : null; } catch { return null; }
}

/* One loop of sound, as [left, right]. job: { sound, length, dur, tape, sfx, wear, crackle, seed, at(t) } */
function mixSound(core, job) {
  const n = Math.max(2, Math.round(job.dur * RATE)), src = [new Float32Array(n), new Float32Array(n)];
  if (job.sound) {
    const lap = Math.max(1, Math.round((job.length || job.sound.duration) * RATE)), fade = 200;
    for (let c = 0; c < 2; c++) { const from = job.sound.getChannelData(Math.min(c, job.sound.numberOfChannels - 1)), to = src[c];
      for (let i = 0; i < n; i += lap) to.set(from.subarray(0, Math.min(lap, n - i, from.length)), i);
      for (let i = 0; i < n; i += lap) { const end = Math.min(i + lap, n); for (let k = 0; k < fade && k < (end - i) / 2; k++) { to[i + k] *= k / fade; to[end - 1 - k] *= k / fade; } } }
  }
  if (!job.tape) return src;
  const steps = Math.max(1, Math.round(job.dur * 100)), ctl = new Float32Array(steps * 5), seedX = (job.seed & 255) / 2.56;
  for (let i = 0; i < steps; i++) { const a = accident(job.at(i / steps), seedX); ctl[i * 5 + a.kind] = a.amp; ctl[i * 5 + 4] = a.band; }
  return src.map((s, c) => core.tapeSound(s, ctl, job.sfx, job.wear, job.crackle, job.seed, c));
}

/* Plays a loop and tells the time, so the picture can follow what is heard. */
class SoundPlayer {
  async start(channels, dur, from) {
    this.stop(); const ctx = this.ctx ||= new AudioContext({ sampleRate: RATE }); const ticket = this.ticket = {}; await ctx.resume(); if (this.ticket !== ticket) return;
    const b = ctx.createBuffer(2, channels[0].length, RATE); channels.forEach((c, i) => b.copyToChannel(c, i));
    const s = this.node = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(ctx.destination); this.dur = dur; this.from = from; this.t0 = ctx.currentTime + 0.03; s.start(this.t0, from * dur);
  }
  stop() { this.ticket = null; if (this.node) { try { this.node.stop(); } catch { /* not started */ } this.node.disconnect(); this.node = null; } }
  /* Position in the loop now being heard, or null when silent. */
  get time() { if (!this.node || this.ctx.state !== 'running') return null; const gone = Math.max(0, this.ctx.currentTime - this.t0 - (this.ctx.outputLatency || 0)); return (this.from + gone / this.dur) % 1; }
}

/* The few bytes that set up an AAC decoder. Chrome gives them bare; Safari wraps them in MPEG-4
   descriptors (tag, length, content), where they are the content of tag 5. */
function aacSetup(d) {
  const plain = [0x11, 0x90]; if (!d || d.length < 2) return plain; if (d[0] !== 3) return d.length <= 64 ? [...d] : plain;
  let at = 0; while (at < d.length) {
    const tag = d[at++]; let size = 0, b; do { b = d[at++]; size = size << 7 | b & 127; } while (b & 128 && at < d.length);
    if (tag === 5) return size >= 2 && at + size <= d.length ? [...d.slice(at, at + size)] : plain;
    if (tag === 3) at += 3; else if (tag === 4) at += 13; else at += size;
  }
  return plain;
}

/* Encodes `loops` turns of sound for an MP4. Null when this browser cannot. */
async function encodeSound(channels, loops, signal) {
  if (typeof AudioEncoder === 'undefined') return null;
  let config = null; for (const codec of ['mp4a.40.2', 'opus']) { const c = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: codec === 'opus' ? 160000 : 192000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch { /* next */ } }
  if (!config) return null; if (config.codec !== 'opus') await measureDelay(config);
  const opus = config.codec === 'opus', packet = opus ? 960 : 1024, out = []; let meta = null, broken = null;
  const enc = new AudioEncoder({ output(c, m) { const data = new Uint8Array(c.byteLength); c.copyTo(data); out.push(data); if (m?.decoderConfig?.description) meta = m.decoderConfig.description; }, error(e) { broken = e; } });
  try {
    enc.configure(config); const n = channels[0].length, want = n * loops, total = want + packet * 4, step = 9600;
    for (let at = 0; at < total; at += step) { if (signal.aborted) throw new DOMException('Cancelled', 'AbortError'); const len = Math.min(step, total - at), data = new Float32Array(len * 2);
      channels.forEach((c, k) => { for (let i = 0; i < len; i++) data[k * len + i] = at + i < want ? c[(at + i) % n] : 0; });
      const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round(at / RATE * 1e6), data }); enc.encode(a); a.close(); if (broken) throw broken; while (enc.encodeQueueSize > 20) await breathe(); }
    await enc.flush(); if (broken) throw broken;
  } finally { if (enc.state !== 'closed') enc.close(); }
  const d = !meta ? null : ArrayBuffer.isView(meta) ? new Uint8Array(meta.buffer, meta.byteOffset, meta.byteLength) : new Uint8Array(meta), rate = config.bitrate, u32 = v => [v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255];
  if (opus) { const skip = d && d.length >= 19 ? d[10] | d[11] << 8 : 312; return { packets: out, info: [RATE, 2, 1, packet, skip], voice: Uint8Array.from([0, 2, skip >> 8, skip & 255, ...u32(RATE), 0, 0, 0]) }; }
  const asc = aacSetup(d), k = asc.length;
  return { packets: out, info: [RATE, 2, 0, packet, aacDelay], voice: Uint8Array.from([0, 0, 0, 0, 3, 23 + k, 0, 2, 0, 4, 15 + k, 0x40, 0x15, 0, 0, 0, ...u32(rate), ...u32(rate), 5, k, ...asc, 6, 1, 2]) };
}
/* AAC encoders put some silence first, and each platform its own amount. Measured by sending a
   short burst there and back, so sound and picture stay together. */
let aacDelay = null;
async function measureDelay(config) {
  if (aacDelay !== null) return aacDelay;
  try {
    const n = 12288, at = 4000, long = 400, burst = Float32Array.from({ length: long }, (_, i) => 0.8 * Math.sin(i * i * 0.0012) * Math.sin(Math.PI * i / long)), data = new Float32Array(n * 2), packets = [], heard = []; let cfg = null;
    data.set(burst, at); data.set(burst, n + at);
    const e = new AudioEncoder({ output(c, m) { const d = new Uint8Array(c.byteLength); c.copyTo(d); packets.push(d); if (m?.decoderConfig) cfg = m.decoderConfig; }, error() {} }); e.configure(config);
    const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: 0, data }); e.encode(a); a.close(); await e.flush(); e.close();
    const d = new AudioDecoder({ output(x) { const b = new Float32Array(x.numberOfFrames); x.copyTo(b, { planeIndex: 0, format: 'f32-planar' }); heard.push(...b); x.close(); }, error() {} }); d.configure(cfg); packets.forEach((p, i) => d.decode(new EncodedAudioChunk({ type: 'key', timestamp: i * 21333, data: p }))); await d.flush(); d.close();
    let best = 0, lag = 2112; for (let k = 0; k < 4500 && at + k + long < heard.length; k++) { let s = 0; for (let i = 0; i < long; i++) s += heard[at + k + i] * burst[i]; if (s > best) { best = s; lag = k; } }
    aacDelay = best > 5 ? lag : 2112;
  } catch { aacDelay = 2112; }
  return aacDelay;
}

function wavFile(channels) {
  const n = channels[0].length, b = new DataView(new ArrayBuffer(44 + n * 4)), word = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); word(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); word(36, 'data'); b.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.setInt16(44 + i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, channels[c][i])) * 32767), true);
  return new Blob([b.buffer], { type: 'audio/wav' });
}
