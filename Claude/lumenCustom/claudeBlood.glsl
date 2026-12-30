// BLOOD : a drop of blood into black water
// Language to select in Lumen: GLSL shader
// @color waterColor "Water color" #04080d
// @color bloodColor "Blood color" #9e0208
// @slider titleX "Title X" -100 100 0 1 %
// @slider titleY "Title Y" -100 100 -6 1 %
// @slider titleSize "Title size" 0 200 100 1 %
// @slider beatPower "Heartbeat strength" 0 200 100 5 %
// @slider rippleHeight "Ripple height" 0 250 100 5 %
// @slider bloodSpread "Blood spread" 30 200 100 5 %
// @slider dustAmount "Dust amount" 0 100 42 1 %
// @toggle evolveTiming "Evolve drives timing" on
// @slider travelUnits "Evolve travel per loop" 1 8 2 1
// @slider volume "Volume" 0 100 70 1 %
// @controls evolve

const float IMPACT = 0.3;                 // moment of impact in the loop
const vec3 RO = vec3(0.0, 1.9, -5.0);
const float FOCAL = 1.6, PITCH = 0.227;

float loopPhase() {
  return fract(evolveTiming ? uEvolve / max(travelUnits, 1.0) : uTime);
}
float n3(vec3 q) { return noise(q + uSeed.xyz); }
float turb(vec3 q) { return n3(q) + 0.5 * n3(q * 2.1 + 7.3) + 0.25 * n3(q * 4.3 + 19.1); }

// ---------- the dark studio that everything reflects ----------
float panel(vec3 d, vec2 at, vec2 size, float soft) {
  vec2 q = vec2(atan(d.x, d.z), asin(clamp(d.y, -1.0, 1.0))) - at;
  vec2 e = abs(q) - size;
  float dist = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
  return smoothstep(soft, -soft, dist);
}
vec3 studio(vec3 d) {
  vec3 c = waterColor * 0.6 + vec3(0.004, 0.005, 0.008) * (1.0 - abs(d.y));
  c += vec3(0.55, 0.68, 0.9) * 0.55 * panel(d, vec2(-0.52, 0.34), vec2(0.17, 0.008), 0.09);
  c += vec3(0.9, 0.93, 1.0) * 1.1 * panel(d, vec2(0.46, 0.45), vec2(0.006, 0.09), 0.07);
  c += vec3(1.0, 0.55, 0.45) * 0.7 * panel(d, vec2(0.75, 0.20), vec2(0.008, 0.07), 0.06);
  c += vec3(0.35, 0.45, 0.7) * 0.22 * panel(d, vec2(0.0, 0.17), vec2(1.1, 0.012), 0.12);
  c += vec3(1.0, 0.97, 0.92) * 3.0 * panel(d, vec2(-0.08, 0.78), vec2(0.04, 0.04), 0.05);
  c += vec3(0.8, 0.85, 1.0) * 1.2 * panel(d, vec2(-2.2, 0.8), vec2(0.3, 0.2), 0.1);
  return c;
}

// ---------- drop, splash and jet : true 3D ellipsoids ----------
float ellipsoid(vec3 ro, vec3 rd, vec3 c, vec3 r, out vec3 n) {
  vec3 o = (ro - c) / r, d = rd / r;
  float a = dot(d, d), b = dot(o, d), h = b * b - a * (dot(o, o) - 1.0);
  n = vec3(0.0, 1.0, 0.0);
  if (h < 0.0) return 1e9;
  float t = (-b - sqrt(h)) / a;
  if (t < 0.0) return 1e9;
  n = normalize((o + d * t) / r);
  return t;
}
#define TRY(C, R) { vec3 nn; float tt = ellipsoid(ro, rd, C, R, nn); if (tt < best) { best = tt; nb = nn; } }
float liquid(vec3 ro, vec3 rd, float ph, float age, out vec3 nb) {
  float best = 1e9;
  nb = vec3(0.0, 1.0, 0.0);
  if (ph < IMPACT) {                                   // the falling drop
    float k = ph / IMPACT;
    float y = 3.5 * (1.0 - k * k);
    float wob = 0.008 * sin(k * 40.0), stretch = 1.1 + 0.3 * k;
    TRY(vec3(0.0, y, 0.0), vec3(0.12 - wob, 0.12 * stretch + wob, 0.12 - wob));
    TRY(vec3(0.0, y + 0.065 * stretch, 0.0), vec3(0.075, 0.105 * stretch, 0.075));
    TRY(vec3(0.0, y + 0.34 * stretch, 0.0), vec3(0.022, 0.03, 0.022));
  }
  if (age < 0.14) {                                    // crown droplets
    for (int i = 0; i < 9; i++) {
      vec3 h = hash3(vec3(float(i), 3.0, 1.0) + floor(uSeed.xyz));
      float life = 0.07 + 0.06 * h.x, k = age / life;
      if (k >= 1.0) continue;
      float a = (float(i) + h.y) / 9.0 * TAU, far = (0.35 + 0.6 * h.z) * k;
      vec3 c = vec3(cos(a) * far, (0.35 + 0.65 * h.y) * 4.0 * k * (1.0 - k), sin(a) * far);
      float s = (0.018 + 0.028 * h.x) * (1.0 - 0.5 * k);
      TRY(c, vec3(s, s * 1.35, s));
    }
  }
  float j = (age - 0.035) / 0.11;                      // the rebound jet and its pearl
  if (j > 0.0 && j < 1.0) {
    float up = 0.55 * sin(PI * j);
    TRY(vec3(0.0, up * 0.4, 0.0), vec3(0.045 * (1.0 - 0.5 * j), up * 0.55 + 0.01, 0.045 * (1.0 - 0.5 * j)));
    TRY(vec3(0.0, 0.0, 0.0), vec3(0.19, 0.05 * sin(PI * j) + 0.005, 0.19));
    float pearl = 0.06 * smoothstep(0.1, 0.35, j) * smoothstep(1.0, 0.8, j);
    if (pearl > 0.003) TRY(vec3(0.0, 0.8 * sin(PI * min(j * 0.92, 1.0)) + 0.04, 0.0), vec3(pearl, pearl * 1.15, pearl));
  }
  return best;
}
vec3 wetBlood(vec3 rd, vec3 n) {
  vec3 l = normalize(vec3(-0.5, 0.7, -0.5));
  float facing = clamp(dot(-rd, n), 0.0, 1.0);
  float fres = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
  vec3 c = bloodColor * (0.10 + 0.55 * max(dot(n, l), 0.0));
  c += bloodColor * 1.6 * pow(max(dot(rd, -n * 0.6 + vec3(0.0, 0.3, 0.6)), 0.0), 3.0);   // light through it
  vec3 r = reflect(rd, n);
  c += studio(r) * (fres + 0.06);
  c += vec3(2.8) * pow(max(dot(r, l), 0.0), 90.0);
  c += vec3(0.5, 0.65, 1.0) * 0.9 * pow(max(dot(r, normalize(vec3(0.8, 0.35, 0.3))), 0.0), 30.0);
  return c;
}

// ---------- water surface ----------
float ring(vec2 q, float a, float power) {
  if (a <= 0.0) return 0.0;
  float r = length(q), front = 6.5 * a, back = front - r;
  float env = smoothstep(-0.18, 0.12, back) * exp(-max(back, 0.0) * 1.5);
  float fade = smoothstep(0.0, 0.015, a) * smoothstep(0.98, 0.45, a);
  return power * env * fade * exp(-1.6 * a) / (1.0 + 0.7 * r) * sin(15.0 * back - 1.0);
}
float height(vec2 q, float ph, float age) {
  float h = ring(q, age, 0.075);
  h += ring(q, age - 0.11, 0.035);                                   // the jet falls back
  h += ring(q - vec2(0.55, 0.3), age - 0.09, 0.012);
  h += ring(q - vec2(-0.6, -0.15), age - 0.11, 0.010);
  h += ring(q - vec2(0.1, -0.7), age - 0.08, 0.009);
  h += 0.0035 * sin(dot(q, vec2(2.1, 1.3)) + TAU * ph) + 0.0022 * sin(dot(q, vec2(-1.4, 3.3)) + TAU * 2.0 * ph)
     + 0.0014 * sin(dot(q, vec2(4.7, -2.2)) - TAU * 2.0 * ph);
  float crater = smoothstep(0.0, 0.012, age) * smoothstep(0.07, 0.02, age);
  h -= 0.12 * crater * exp(-dot(q, q) * 22.0);
  return h * rippleHeight * 0.01;
}

// ---------- blood mixing into the water ----------
vec2 bloodCloud(vec2 q, float age) {                  // x: density, y: fine filaments
  float grow = bloodSpread * 0.01 * (0.12 + 1.55 * pow(age, 0.45));
  vec2 s = q / grow;
  float r = length(s);
  if (r > 2.2) return vec2(0.0);
  s = rot(0.9 * age * exp(-r)) * s;
  vec2 w = vec2(turb(vec3(s * 1.5, age * 1.3)), turb(vec3(s * 1.5 + 5.2, age * 1.3)));
  s += w * (0.25 + 0.5 * smoothstep(0.0, 0.5, age));
  float body = smoothstep(1.15, 0.15, length(s) + 0.35 * turb(vec3(s * 2.4, age)));
  float veins = pow(clamp(1.0 - abs(turb(vec3(s * 3.1, age * 0.8 + 3.0))) * 1.5, 0.0, 1.0), 4.0);
  float life = smoothstep(0.0, 0.025, age) * smoothstep(1.0, 0.55, age);
  float thin = mix(1.0, 0.45, age);
  return vec2(body * (0.35 + 0.9 * veins) * life * thin * 2.2, veins * body * life);
}

vec3 scene(vec2 p) {
  float ph = loopPhase(), age = fract(ph - IMPACT);
  float cp = cos(PITCH), sp = sin(PITCH);
  vec3 fwd = vec3(0.0, -sp, cp), up = vec3(0.0, cp, sp);
  vec3 rd = normalize(fwd * FOCAL + vec3(p.x, 0.0, 0.0) - up * p.y);

  vec3 col = studio(rd) * 0.05 + waterColor * 0.15;
  float tw = 1e9;
  if (rd.y < -0.004) {
    tw = -RO.y / rd.y;
    vec3 pos = RO + rd * tw;
    vec2 q = pos.xz;
    float e = 0.012 + 0.0015 * tw;
    float h0 = height(q, ph, age);
    vec3 n = normalize(vec3(h0 - height(q + vec2(e, 0.0), ph, age), e, h0 - height(q + vec2(0.0, e), ph, age)));
    float far = exp(-max(tw - 9.0, 0.0) * 0.12);
    n = normalize(mix(vec3(0.0, 1.0, 0.0), n, far));
    vec3 r = reflect(rd, n);
    r.y = abs(r.y);
    float fres = 0.05 + 0.95 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 4.0);

    // under the surface : black water, then blood seen through the waves
    vec3 under = waterColor * (0.35 + 0.5 * exp(-dot(q, q) * 0.12));
    vec2 cloud = bloodCloud(q + n.xz * 0.35, age);
    vec2 deep = bloodCloud(q * 1.18 - n.xz * 0.2 + vec2(0.05, -0.08), age * 0.93);
    float lit = 0.35 + 0.65 * clamp(0.5 + 6.0 * dot(n.xz, vec2(-0.6, -0.8)), 0.0, 1.0);
    under = mix(under, bloodColor * 0.16, (1.0 - exp(-deep.x * 0.8)) * 0.8);
    float alpha = 1.0 - exp(-cloud.x * 1.5);
    vec3 red = bloodColor * (0.22 + 0.75 * lit) * (1.0 - 0.45 * smoothstep(0.6, 2.0, cloud.x)) + bloodColor * cloud.y * 0.9;
    under = mix(under, red, alpha);

    vec3 mirrored = studio(r);
    vec3 nb;
    float t2 = liquid(pos + vec3(0.0, 0.01, 0.0), r, ph, age, nb);
    if (t2 < 1e8) mirrored = wetBlood(r, nb) * 2.5;
    vec3 water = under * (1.0 - fres) + mirrored * (fres + 0.04);
    water += bloodColor * 0.25 * exp(-dot(q, q) * 0.8) * smoothstep(0.0, 0.05, age) * exp(-age * 3.0);
    col = mix(col, water, far);
  }
  col += vec3(0.02, 0.028, 0.045) * exp(-abs(rd.y) * 22.0);          // mist on the horizon

  vec3 nb;
  float t = liquid(RO, rd, ph, age, nb);
  if (t < tw) col = wetBlood(rd, nb);
  return col;
}

// ---------- title : glossy letters, "Blood" ----------
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}
float bowl(vec2 p, vec2 c, float r) {          // half circle on the right, closed by two bars to the stem
  float d = p.x > c.x ? abs(length(p - c) - r) : 1e9;
  d = min(d, seg(p, vec2(0.0, c.y - r), vec2(c.x, c.y - r)));
  return min(d, seg(p, vec2(0.0, c.y + r), vec2(c.x, c.y + r)));
}
float letters(vec2 q) {                        // signed distance, letters are 1 high
  float d = seg(q, vec2(0.0, 0.0), vec2(0.0, 1.0));
  d = min(d, bowl(q, vec2(0.27, 0.235), 0.235));
  d = min(d, bowl(q, vec2(0.31, 0.735), 0.265));
  d = min(d, seg(q, vec2(0.83, 0.0), vec2(0.83, 1.0)));
  d = min(d, abs(length(q - vec2(1.35, 0.72)) - 0.27));
  d = min(d, abs(length(q - vec2(2.08, 0.72)) - 0.27));
  d = min(d, abs(length(q - vec2(2.81, 0.72)) - 0.27));
  d = min(d, seg(q, vec2(3.09, 0.0), vec2(3.09, 1.0)));
  float s = d - 0.078;
  vec3 drips[4] = vec3[4](vec3(0.0, 1.0, 0.34), vec3(0.83, 1.0, 0.18), vec3(0.3, 1.0, 0.13), vec3(3.09, 1.0, 0.42));
  float ph = loopPhase();
  for (int i = 0; i < 4; i++) {
    float len = drips[i].z * (0.8 + 0.2 * sin(TAU * (ph + float(i) * 0.27)));
    vec2 a = drips[i].xy, b = a + vec2(0.0, len);
    float thin = seg(q, a, b) - 0.022, bead = length(q - b) - 0.048;
    float k = clamp(0.5 + 0.5 * (bead - thin) / 0.06, 0.0, 1.0);
    float m = mix(bead, thin, k) - 0.06 * k * (1.0 - k);
    float k2 = clamp(0.5 + 0.5 * (m - s) / 0.08, 0.0, 1.0);
    s = mix(m, s, k2) - 0.08 * k2 * (1.0 - k2);
  }
  return s;
}
float heartbeat() {                            // lub-dub, eight times per loop
  float b = fract(loopPhase() * 8.0);
  float a1 = (b - 0.07) / 0.045, a2 = (b - 0.27) / 0.055;
  return exp(-a1 * a1) + 0.65 * exp(-a2 * a2);
}
vec3 title(vec2 p, vec3 col) {
  float size = 0.17 * titleSize * 0.01;
  if (size <= 0.001) return col;
  float beat = heartbeat() * beatPower * 0.01;
  vec2 halfSize = uSize / min(uSize.x, uSize.y) * 0.5;
  vec2 centre = vec2(titleX, titleY) * 0.01 * halfSize;
  float sc = size * (1.0 + 0.09 * beat);
  vec2 q = (p - centre) / sc + vec2(1.545, 0.5);
  if (q.x < -1.2 || q.x > 4.3 || q.y < -1.2 || q.y > 2.6) return col;
  float d = letters(q), px = 1.0 / (min(uSize.x, uSize.y) * sc);
  float e = 0.012;
  vec2 g = normalize(vec2(letters(q + vec2(e, 0.0)) - letters(q - vec2(e, 0.0)),
                          letters(q + vec2(0.0, e)) - letters(q - vec2(0.0, e))) + 1e-6);
  float shadow = smoothstep(0.35, -0.05, letters(q - vec2(0.06, 0.09)));
  col *= 1.0 - 0.55 * shadow;
  float out1 = max(d, 0.0);
  col += bloodColor * (exp(-out1 * 11.0) * (0.35 + 0.9 * beat) + exp(-out1 * 3.2) * (0.06 + 0.22 * beat));
  float inside = smoothstep(px, -px, d);
  if (inside > 0.0) {
    float edge = 1.0 - clamp(-d / 0.078, 0.0, 1.0);
    vec3 n = normalize(vec3(g.x * edge, -g.y * edge, sqrt(max(1.0 - edge * edge, 0.04))));
    vec3 l = normalize(vec3(-0.45, 0.65, 0.6)), r = reflect(vec3(0.0, 0.0, -1.0), n);
    vec3 c = bloodColor * (0.5 + 1.1 * max(dot(n, l), 0.0) + 0.9 * beat);
    c += bloodColor * 1.4 * smoothstep(0.2, -0.9, n.y);              // light trapped at the bottom
    c += vec3(3.0, 2.7, 2.7) * pow(max(dot(r, l), 0.0), 45.0);
    float band = smoothstep(0.16, 0.0, abs(r.y - 0.45 - 0.12 * r.x));
    c += vec3(0.65, 0.5, 0.55) * band * 0.8;
    c += vec3(1.0, 0.3, 0.3) * 0.5 * pow(edge, 4.0);
    col = mix(col, c, inside);
  }
  return col;
}

// ---------- dust floating in the air (palette colors) ----------
vec3 dust(vec2 p) {
  float ph = loopPhase();
  vec3 c = vec3(0.0);
  for (int i = 0; i < 8; i++) {                        // two slow generations cross-fade : seamless
    int layer = i / 2, gen = i - layer * 2;
    float fl = float(layer);
    float cell = 0.075 + 0.05 * fl;                    // far to near
    float local = fract(ph + 0.5 * float(gen) + 0.13 * fl);
    float weight = 1.0 - abs(2.0 * local - 1.0);
    vec2 q = p / cell + vec2(fl * 7.3 + float(gen) * 3.7, -local * (0.3 + 0.08 * fl) / cell);
    vec2 id = floor(q), f = fract(q);
    vec2 key = id + vec2(fl * 31.0 + float(gen) * 113.0, floor(uSeed.x));
    vec3 h = hash3(vec3(key, fl));
    if (h.z > dustAmount * 0.0085) continue;
    vec2 h2 = hash2(key + 17.0);
    float a = TAU * (ph + h.x);
    vec2 at = vec2(0.5) + (h.xy - 0.5) * 0.36 + 0.16 * vec2(sin(a) + 0.4 * sin(2.0 * a + h2.x * TAU), cos(a * 1.0 + h2.y * TAU) * 0.6);
    vec2 v = rot(a * (h2.x < 0.5 ? 1.0 : -1.0)) * (f - at);
    v.y *= 1.0 + 1.4 * h2.y;                           // flakes turning over
    float d = length(v) * cell;
    float size = (0.0009 + 0.0017 * h2.x * h2.x) * (1.0 + fl * 0.9);
    float blur = fl == 3.0 ? 2.6 : 1.0;
    float spot = smoothstep(size * blur, size * 0.2, d) / blur + 0.18 * exp(-d / (size * 2.5));
    float glint = 0.5 + 0.5 * sin(TAU * (3.0 * ph + h2.y));
    c += pal(h2.x) * weight * 1.5 * spot * (0.25 + 0.9 * glint * glint) * smoothstep(0.5, 0.3, max(abs(f.x - 0.5), abs(f.y - 0.5)));
  }
  return c;
}

vec4 image(vec2 uv, vec2 p) {
  vec3 col = scene(p);
  col = title(p, col);
  col += dust(p) * 1.3;
  col *= 1.0 - 0.3 * smoothstep(0.35, 1.1, length(p));
  col = col / (1.0 + 0.18 * col);
  return vec4(col, 1.0);
}

/* @sound
function sound(ctx) {
  var D = ctx.duration, v = ctx.params.volume / 100, TAU = Math.PI * 2;
  var fit = function (hz) { return Math.max(1, Math.round(hz * D)) / D; };   // whole cycles: seamless loop
  // E1 G1 B1 C2 E2 C2 B1 G1
  var notes = [41.203, 48.999, 61.735, 65.406, 82.407, 65.406, 61.735, 48.999];
  var bass = notes.map(fit);
  var arp = notes.map(function (f) { return fit(f * 4); });
  var arpWide = notes.map(function (f) { return fit(f * 4 * 1.006); });
  var root = fit(41.203), fifth = fit(61.735);
  var frac = function (x) { return x - Math.floor(x); };
  var noise = [];
  for (var i = 0; i < 4096; i++) noise.push(ctx.rng() * 2 - 1);

  ctx.wave(function (seconds, time) {
    var t = frac(time), s = t * D, L = 0, R = 0, i, k;

    // deep bass : one long note per eighth of the loop, cross-faded
    for (i = 0; i < 8; i++) {
      var x = frac(t - i / 8 + 0.01) * 8;                 // 0..1 while this note plays
      if (x > 1.16) continue;
      var w = Math.min(1, x / 0.16) * Math.min(1, (1.16 - x) / 0.16);
      var f = bass[i], ph = TAU * f * s;
      var voice = Math.sin(ph) + 0.55 * Math.sin(2 * ph + 0.4) + 0.3 * Math.sin(3 * ph) + 0.12 * Math.sin(5 * ph + 1.1);
      L += 0.17 * w * voice; R += 0.17 * w * voice;
    }
    var swell = 0.75 + 0.25 * Math.sin(TAU * 2 * t);
    var drone = Math.sin(TAU * root * s) + 0.5 * Math.sin(TAU * (root + 1 / D) * s) + 0.25 * Math.sin(TAU * fifth * s);
    L += 0.07 * drone * swell; R += 0.07 * drone * swell;

    // punchy synth : the same line, two octaves up, four times per loop
    var step = t * 32, n = Math.floor(step) % 8, age = (step - Math.floor(step)) * D / 32;
    var env = Math.min(1, age * 250) * Math.exp(-age * 9) * Math.min(1, (D / 32 - age) * 120);
    var open = 1.6 + 3.4 * (0.5 - 0.5 * Math.cos(TAU * t));       // the filter opens and closes
    var cut = 1 + open * (0.35 + 1.6 * Math.exp(-age * 14));
    var a = 0, b = 0;
    for (k = 1; k <= 14; k++) {
      var g = Math.exp(-(k - 1) / cut) / k;
      a += g * Math.sin(TAU * k * arp[n] * s);
      b += g * Math.sin(TAU * k * arpWide[n] * s);
    }
    var sub = Math.sin(TAU * arp[n] * 0.5 * s) * 0.35;
    L += 0.22 * env * (a + 0.45 * b + sub); R += 0.22 * env * (b + 0.45 * a + sub);

    // heartbeat, with the title
    var beat = frac(t * 8), period = D / 8;
    var thump = function (at, gain) {
      var e = (beat - at + 0.04) * period;
      return e > 0 ? gain * Math.sin(TAU * (46 * e + 2.2 * (1 - Math.exp(-e * 30)))) * Math.exp(-e * 17) * Math.min(1, e * 300) : 0;
    };
    var heart = thump(0.07, 0.34) + thump(0.27, 0.22);
    L += heart; R += heart;

    // the drop hits the water, then the small drops
    var hits = [[0, 1], [0.09, 0.35], [0.11, 0.5], [0.125, 0.22]];
    for (i = 0; i < hits.length; i++) {
      var h = frac(t - 0.18 - hits[i][0]) * D;
      if (h > 0.6) continue;
      var amp = hits[i][1], rise = 340 + i * 120;
      var plop = Math.sin(TAU * (rise * h + 900 * h * h)) * Math.exp(-h * 22) * Math.min(1, h * 800);
      var splash = noise[Math.floor(seconds * 24000) % 4096] * Math.exp(-h * 14) * Math.min(1, h * 500) * (i ? 0 : 1);
      var pan = [0, 0.5, -0.5, 0.2][i];
      L += amp * (0.3 * plop + 0.07 * splash) * (1 - pan); R += amp * (0.3 * plop + 0.07 * splash) * (1 + pan);
    }
    return [Math.tanh(L * 1.1) * v * 0.85, Math.tanh(R * 1.1) * v * 0.85];
  });
  ctx.space(0.3);
}
*/