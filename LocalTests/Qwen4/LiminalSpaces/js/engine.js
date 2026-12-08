/* Renderer, scene, camera, FPS input, resize, main loop.
   Deliberately tiny — no controls addon, ~30 lines of pointer-lock math. */
import * as THREE from 'three';
import { ui } from './world.js';

export function createEngine() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.xr.enabled = true;   // WebXR (three.js handles the stereo render loop)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); // AA lives in the post RT instead
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 2, 26);
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, .05, 200);
  camera.rotation.order = 'YXZ';
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, .6);
  scene.add(hemi);

  const state = { keys: {}, yaw: -Math.PI / 2, pitch: 0, locked: false, swap: false };
  const resizers = [];
  addEventListener('keydown', e => state.keys[e.code] = true);
  addEventListener('keyup',   e => state.keys[e.code] = false);
  addEventListener('mousemove', e => {
    if (!state.locked || ui.open) return;   // no camera drift while an overlay is open
    state.yaw   -= e.movementX * .0021;
    state.pitch  = Math.max(-1.45, Math.min(1.45, state.pitch - e.movementY * .0021)); });
  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === renderer.domElement; });
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    resizers.forEach(f => f()); });

  const clock = new THREE.Clock();
  return {
    renderer, scene, camera, hemi, state, clock,
    lock: () => renderer.domElement.requestPointerLock(),
    onResize: f => resizers.push(f),
    start: onTick => renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), .05);
      onTick(dt, clock.elapsedTime); }) };
}
