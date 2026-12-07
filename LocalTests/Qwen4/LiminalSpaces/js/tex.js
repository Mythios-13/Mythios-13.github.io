/* Procedural canvas textures — small, seeded, tileable. Color maps are tagged
   sRGB so three.js encodes them correctly through the half-float post pipeline. */
import * as THREE from 'three';
import { rnd } from './prng.js';

function cv(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/* clone with its own repeat (shares the canvas image — cheap) */
export function rep(t, rx, ry) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }

/* hotel wallpaper: satin stripes + offset diamond motif + fiber noise */
export function wallpaper() {
  return cv(256, (g, s) => {
    g.fillStyle = '#b08d3c'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 32) { g.fillStyle = 'rgba(70,45,10,.10)'; g.fillRect(x, 0, 16, s); }
    g.fillStyle = 'rgba(96,64,22,.45)';
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = col * 64 + (row % 2) * 32 + 16, y = row * 64 + 32;
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.05)' : 'rgba(255,240,200,.05)';
      g.fillRect(rnd() * s, rnd() * s, 1.5, 1.5); }
  });
}

/* patterned carpet: diagonal lattice + heavy speckle */
export function carpetTex(base = '#5a1e1e') {
  return cv(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 3;
    for (let i = -s; i < s * 2; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke();
      g.beginPath(); g.moveTo(i + s, 0); g.lineTo(i, s); g.stroke(); }
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.15)' : 'rgba(255,190,150,.06)';
      g.fillRect(rnd() * s, rnd() * s, 2, 2); }
  });
}

/* glazed tile grid (pool deck, mall floor) */
export function tileTex(tile = '#d7e8ea', grout = '#9fc4cc', n = 4) {
  return cv(256, (g, s) => {
    g.fillStyle = grout; g.fillRect(0, 0, s, s);
    const t = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = tile; g.fillRect(x * t + 2, y * t + 2, t - 4, t - 4);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x * t + 2, y * t + 2, t - 4, 3); }
  });
}

/* glazed blue mosaic (pool columns + basin lining): small cells, seeded blues */
export function mosaic() {
  return cv(256, (g, s) => {
    g.fillStyle = '#b9c9cd'; g.fillRect(0, 0, s, s);
    const n = 16, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const h = 197 + (rnd() - .5) * 22, sa = 30 + rnd() * 30, li = 42 + rnd() * 30;
      g.fillStyle = `hsl(${h},${sa}%,${li}%)`;
      g.fillRect(x * c + 1, y * c + 1, c - 2, c - 2);
      if (rnd() < .12) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * c + 1, y * c + 1, c - 2, 2); } }
  });
}

/* white glazed pool tile: big cells, near-white, soft grout */
export function whiteTile() {
  return cv(256, (g, s) => {
    g.fillStyle = '#aebfc2'; g.fillRect(0, 0, s, s);
    const n = 8, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = `hsl(185,18%,${92 + rnd() * 6}%)`;
      g.fillRect(x * c + 1.5, y * c + 1.5, c - 3, c - 3);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x * c + 1.5, y * c + 1.5, c - 3, 2); }
  });
}

/* low-pile office carpet speckle */
export function speckleTex(base = '#565b63') {
  return cv(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.10)';
      g.fillRect(rnd() * s, rnd() * s, 2, 2); }
  });
}
