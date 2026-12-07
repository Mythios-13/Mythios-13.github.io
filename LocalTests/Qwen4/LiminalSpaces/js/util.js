/* Shared geometries + material/mesh helpers. Everything instanced from these
   primitives so the whole world stays a handful of GPU resources. */
import * as THREE from 'three';

export const BOXG  = new THREE.BoxGeometry(1, 1, 1);
export const PLANEG = new THREE.PlaneGeometry(1, 1);
export const CONEG = new THREE.ConeGeometry(.5, 1.6, 6);
export const CYLG  = new THREE.CylinderGeometry(3, 3, .6, 24);

export const M = (c, o = {}) => new THREE.MeshStandardMaterial({
  color: c, roughness: o.r ?? .9, metalness: o.m ?? 0, map: o.map ?? null,
  emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1 });

export function box(mat, sx, sy, sz, x, y, z, parent) {
  const m = new THREE.Mesh(BOXG, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); parent.add(m); return m; }

export function plane(mat, w, h, x, y, z, ry = 0, parent) {
  const m = new THREE.Mesh(PLANEG, mat);
  m.scale.set(w, h, 1); m.position.set(x, y, z); m.rotation.y = ry;
  parent.add(m); return m; }

export function label(txt, parent, x, y, z, color = '#e8e2d0') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = color; g.font = 'bold 64px Courier New';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 64);
  const m = new THREE.Mesh(PLANEG, new THREE.MeshBasicMaterial(
    { map: new THREE.CanvasTexture(cv), transparent: true }));
  m.scale.set(.9, .45, 1); m.position.set(x, y, z); parent.add(m); return m; }
