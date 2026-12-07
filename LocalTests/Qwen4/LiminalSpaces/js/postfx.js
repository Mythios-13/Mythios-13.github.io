/* Minimal post pipeline: scene -> MSAA render target -> fullscreen triangle.
   One custom shader does chromatic aberration + vignette + film grain.
   No EffectComposer dependency, one extra draw call per frame. */
import * as THREE from 'three';

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse; uniform float uAmt, uTime, uGlitch; uniform vec2 uRes;
varying vec2 vUv;
vec3 lin2srgb(vec3 c){                                    // proper sRGB transfer
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055;
  return mix(lo, hi, step(.0031308, c)); }
float h1(float n){ return fract(sin(n) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  if (uGlitch > .001) {                                 // heavy CRT burst: block tearing + jump
    float ft = floor(uTime * 24.);                      // tear pattern rerolls at 24 Hz
    float rn = h1(floor(uv.y * 28.) * 7.13 + ft * 3.7);
    uv.x += (rn - .5) * .22 * uGlitch * step(.62, rn);  // horizontal block displacement
    uv.y += (h1(ft * 9.1) - .5) * .03 * uGlitch;        // whole-frame vertical jump
  }                                            // NB: brace must NOT sit behind a // comment
  vec2 c = uv - .5;
  float r2 = dot(c, c);
  vec2 off = c * ((uAmt + uGlitch * .012) * (1. + r2 * 3.));   // aberration grows toward edges
  vec3 col = vec3( texture2D(tDiffuse, uv + off).r,
                   texture2D(tDiffuse, uv      ).g,
                   texture2D(tDiffuse, uv - off).b );
  col *= 1. - r2 * .85;                                 // vignette
  if (uGlitch > .001) {                                 // CRT scanlines + static burst
    col *= 1. - uGlitch * .35 * step(.5, fract(uv.y * uRes.y * .5));
    col += (h1(dot(uv * uRes, vec2(12.9898, 78.233)) + uTime * 60.) - .5) * .3 * uGlitch; }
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
                uTime: { value: 0 }, uGlitch: { value: 0 },
                uRes: { value: new THREE.Vector2(size.x, size.y) } };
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

  let li = 2, gT = 0;
  return {
    level: () => uni.uAmt.value,
    cycle() { li = (li + 1) % LEVELS.length; uni.uAmt.value = LEVELS[li]; return uni.uAmt.value; },
    glitch(d) { gT = Math.max(gT, d); },               // fire a CRT burst lasting ~d seconds
    render(t, dt) {
      uni.uTime.value = t;
      if (gT > 0) { gT -= dt;                          // flickery decay so it feels analog
        uni.uGlitch.value = Math.min(1, gT * 2.2) * (.75 + .25 * Math.sin(t * 97)); }
      else uni.uGlitch.value = 0;
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(fs, cam); } };
}
