/* Eyes: runs the networks through the Blood module, and answers the faces of a photo. */
class Eyes {
  /* `x` is what the Blood module exports. */
  static load(x, models) {
    const e = new Eyes(); e.x = x; e.nets = {};
    for (const [name, m] of Object.entries(models)) {
      const raw = Uint8Array.from(atob(m.weights), c => c.charCodeAt(0)), src = e.lend(raw), w = e.alloc(m.count * 4); e.x.lumen_faces_unpack(src.p, raw.length, w, m.count); e.free(src);
      e.nets[name] = { ...m, w, program: e.lend(Uint32Array.from(m.program)), size: m.program.length, a: e.alloc(m.memory * 4) };
    }
    return e;
  }
  alloc(bytes) { const p = this.x.blood_alloc(Math.max(bytes, 16), 16) >>> 0; if (!p) throw new Error('Not enough memory'); return p; }
  lend(a) { const bytes = Math.max(a.byteLength, 16), p = this.alloc(bytes); new Uint8Array(this.x.memory.buffer, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); return { p, bytes, n: a.length }; }
  free(l) { this.x.blood_free(l.p, l.bytes); }
  open(photo) { if (this.photo) this.free(this.photo); this.photo = this.lend(photo.data); this.w = photo.width; this.h = photo.height; }
  /* Looks at a turned square of the photo with one network. view: [centre x, centre y, side, angle]. */
  see(name, view, low = 0, high = 1) {
    const net = this.nets[name], n = net.input[0].shape[1], ch = net.input[0].shape[3], v = this.lend(Float32Array.from([...view, low, high]));
    this.x.lumen_faces_crop(this.photo.p, this.photo.n, this.w, this.h, v.p, 6, n, ch, net.a + net.input[0].at * 4, n * n * ch); this.free(v);
    const done = this.x.lumen_faces_run(net.program.p, net.size, net.w, net.count, net.a, net.memory); if (done !== net.steps) throw new Error(`Network ${name} stopped after ${done} steps`);
    return net.output.map(o => new Float32Array(this.x.memory.buffer, net.a + o.at * 4, o.n));
  }
  /* Every face, the largest view first, then smaller and smaller tiles for groups. */
  async find(pause, least = 0.6) {
    const net = this.nets.find, list = this.alloc(4000 * 64), big = Math.max(this.w, this.h), small = Math.min(this.w, this.h); let found = 0;
    const views = [[this.w / 2, this.h / 2, big]];
    for (let side = small; side >= Math.max(big / 6, 128); side *= 0.6) { const nx = Math.max(1, Math.ceil((this.w - side) / (side * 0.6)) + 1), ny = Math.max(1, Math.ceil((this.h - side) / (side * 0.6)) + 1); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) views.push([side / 2 + (nx > 1 ? x * (this.w - side) / (nx - 1) : (this.w - side) / 2), side / 2 + (ny > 1 ? y * (this.h - side) / (ny - 1) : (this.h - side) / 2), side]); }
    for (const view of views) { this.see('find', [...view, 0], -1, 1); const v = this.lend(Float32Array.from(view)), at = i => net.a + net.output[i].at * 4; found = this.x.lumen_faces_read(at(0), net.output[0].n, at(1), net.output[1].n, v.p, 3, least, list, 64000, found); this.free(v); await pause(); }
    found = this.x.lumen_faces_merge(list, 64000, found); const all = Array.from({ length: found }, (_, i) => Array.from(new Float32Array(this.x.memory.buffer, list + i * 64, 16))); this.x.blood_free(list, 4000 * 64); this.views = views.length;
    return all.map(f => ({ score: f[0], x: f[1], y: f[2], side: f[3], marks: Array.from({ length: 6 }, (_, i) => [f[4 + i * 2], f[5 + i * 2]]) }));
  }
  /* 478 points in photo pixels (z in the same scale), looked at twice: the second look is better centred. */
  mesh(face) {
    const [a, b] = face.marks; let view = [face.x, face.y, face.side * 1.5, Math.atan2(b[1] - a[1], b[0] - a[0])], pts, sure;
    for (let round = 0; round < 3; round++) {
      const [out, flag] = this.see('mesh', view), co = Math.cos(view[3]), si = Math.sin(view[3]), k = view[2] / 256; sure = flag[0];
      pts = Array.from({ length: 478 }, (_, i) => { const x = (out[i * 3] - 128) * k, y = (out[i * 3 + 1] - 128) * k; return [view[0] + x * co - y * si, view[1] + x * si + y * co, out[i * 3 + 2] * k]; });
      const turn = Math.atan2(pts[263][1] - pts[33][1], pts[263][0] - pts[33][0]), c = Math.cos(-turn), s = Math.sin(-turn); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of pts) { const u = x * c - y * s, v = x * s + y * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
      const u = (x0 + x1) / 2, v = (y0 + y1) / 2; view = [u * c + v * s, -u * s + v * c, Math.max(x1 - x0, y1 - y0) * 1.5, turn];
    }
    return { pts, sure, view };
  }
  /* How much each point of a square around the head is hair, 0 to 1, on a 512 grid. */
  hair(mesh, size = 1.75, lift = 0.16) { const [x, y, side, turn] = mesh.view, up = side * lift, view = [x + Math.sin(turn) * up, y - Math.cos(turn) * up, side * size, turn], [out] = this.see('hair', view), mask = new Float32Array(512 * 512); for (let i = 0; i < mask.length; i++) mask[i] = 1 / (1 + Math.exp(out[i * 2] - out[i * 2 + 1])); return { mask, view }; }
}
