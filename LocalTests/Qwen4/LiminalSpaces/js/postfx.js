/* Minimal post pipeline: scene -> MSAA render target -> fullscreen triangle.
   One custom shader does chromatic aberration + vignette + film grain.
   No EffectComposer dependency, one extra draw call per frame. */
import * as THREE from 'three';

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse; uniform float uAmt, uTime; uniform vec2 uRes;
varying vec2 vUv;
vec3 lin2srgb(vec3 c){                                    // proper sRGB transfer
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055;
  return mix(lo, hi, step(.0031308, c)); }
void main() {
  vec2 c = vUv - .5;
  float r2 = dot(c, c);
  vec2 off = c * (uAmt * (1. + r2 * 3.));          // aberration grows toward edges
  vec3 col = vec3( texture2D(tDiffuse, vUv + off).r,
                   texture2D(tDiffuse, vUv      ).g,
                   texture2D(tDiffuse, vUv - off).b );
  col *= 1. - r2 * .85;                             // vignette
  col  = lin2srgb(col);                             // linear -> sRGB
  float n = fract(sin(dot(vUv * uRes + mod(uTime, 100.), vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - .5) * .035;                           // grain acts as dither too
  gl_FragColor = vec4(col, 1.); }`;

const LEVELS = [0, .0015, .0045];                   // off / subtle / strong

export function createPostFX(engine) {
  const { renderer, scene, camera } = engine;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  /* HalfFloat RT: 8-bit linear storage bands badly in dark gradients */
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType });
  const uni = { tDiffuse: { value: rt.texture }, uAmt: { value: LEVELS[2] },
                uTime: { value: 0 }, uRes: { value: new THREE.Vector2(size.x, size.y) } };
  const mat = new THREE.ShaderMaterial({ uniforms: uni, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: FRAG });
  const geo = new THREE.BufferGeometry();          // one oversized triangle = fullscreen
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]), 3));
  const quad = new THREE.Mesh(geo, mat); quad.frustumCulled = false;
  const fs = new THREE.Scene(); fs.add(quad);
  const cam = new THREE.Camera();

  engine.onResize(() => {
    renderer.getDrawingBufferSize(size);
    rt.setSize(size.x, size.y); uni.uRes.value.set(size.x, size.y); });

  let li = 2;
  return {
    level: () => uni.uAmt.value,
    cycle() { li = (li + 1) % LEVELS.length; uni.uAmt.value = LEVELS[li]; return uni.uAmt.value; },
    render(t, dt) {
      uni.uTime.value = t;
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(fs, cam); } };
}
