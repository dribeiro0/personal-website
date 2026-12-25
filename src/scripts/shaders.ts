export const vertex = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** The view over the water. It never moves. */
const camera = `
// 1 on a phone held upright, 0 on a wide screen
float narrowAt(vec2 size) { return 1.0 - smoothstep(0.7, 1.3, size.x / size.y); }
float pitchAt(float narrow) { return mix(0.268, 0.170, narrow); }
// Where the horizon sits on screen, measured from the middle in screen heights
float horizonAt(float narrow) { return -tan(pitchAt(narrow)) * 0.8; }
`;

/** The same horizon for the page, so the box can stand on the line. */
export function horizonOnPage(width: number, height: number) {
  const t = Math.min(Math.max((width / height - 0.7) / 0.6, 0), 1);
  const narrow = 1 - t * t * (3 - 2 * t);
  return 0.5 + Math.tan(0.268 + (0.170 - 0.268) * narrow) * 0.8;
}

/** Sky, cloud and sea in blue and white. Working values sampled from pictures of the sea. */
export const scene = `#version 300 es
precision highp float;
uniform vec2 uGrid;
uniform float uClock;  // seconds, for the movement of water and cloud
uniform float uAlgae;  // 0 to 1 as the glowing algae wake at night
out vec4 color;        // the scene, and in alpha how brightly the water glows
${camera}
const float HEIGHT = 1.1;  // above the water
const float AHEAD = 11.0;  // how far out over it
const float SHORE = 21.0;  // how far away the breaking wave lies
const vec3 white = vec3(0.955, 0.965, 0.975);

// Whole-number arithmetic, so neighbouring cells always agree and clouds have no seams
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  n *= 2246822519u;
  return float((n ^ (n >> 13)) >> 8) / 16777216.0;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) { sum += amp * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; amp *= 0.48; }
  return sum;
}

vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }

/** Soft threads of light, like sun through moving water. */
float water(vec2 p, float t) {
  p += 0.6 * vec2(noise(p * 1.1 + t * 0.30), noise(p * 1.1 + 9.0 - t * 0.26));
  float a = 1.0 - abs(noise(p * 1.6 + vec2(t * 0.20, -t * 0.14)) * 2.0 - 1.0);
  float b = 1.0 - abs(noise(p * 2.5 - vec2(t * 0.15, t * 0.21) + 4.0) * 2.0 - 1.0);
  return pow(a, 6.0) * 0.7 + pow(b, 7.0) * 0.5;
}

/** Pale at the horizon, deepening overhead. */
vec3 skyAt(float up) {
  vec3 col = mix(vec3(0.870, 0.925, 0.955), vec3(0.610, 0.775, 0.900), smoothstep(0.0, 0.13, up));
  col = mix(col, vec3(0.335, 0.570, 0.800), smoothstep(0.07, 0.34, up));
  return mix(col, vec3(0.180, 0.385, 0.660), smoothstep(0.36, 0.95, up));
}

/** Sunlight thrown up from moving water, as on the walls beside it: tall, soft, wavering threads. */
vec3 rippleAt(vec2 p) {
  float drop = 0.62 - p.y;
  vec2 at = vec2(p.x / (0.62 + 0.62 * drop) * 6.2, p.y * 4.0 - uClock * 0.07);
  float t = uClock * 0.55;
  at += vec2(1.05, 0.70) * (vec2(noise(at * 0.75 + t * 0.30), noise(at * 0.70 + 8.0 - t * 0.26)) - 0.5);
  at += vec2(0.34, 0.26) * (vec2(noise(at * 2.1 - t * 0.38), noise(at * 2.0 + 3.0 + t * 0.34)) - 0.5);
  vec3 sum = vec3(0.0);
  // Each colour bends by a slightly different amount, which gives the faint rainbow edge
  for (int i = 0; i < 3; i++) {
    vec2 q = at + vec2(0.020, 0.014) * (float(i) - 1.0);
    float a = 1.0 - abs(noise(q * vec2(1.0, 0.85) + vec2(t * 0.16, -t * 0.20)) * 2.0 - 1.0);
    float b = 1.0 - abs(noise(q * vec2(1.9, 1.35) - vec2(t * 0.13, t * 0.24) + 4.0) * 2.0 - 1.0);
    float c = 1.0 - abs(noise(q * vec2(3.6, 2.2) + vec2(-t * 0.18, t * 0.22) + 11.0) * 2.0 - 1.0);
    sum[i] = (pow(a, 3.2) * 0.30 + pow(a, 9.0) * 0.22) + (pow(b, 3.4) * 0.28 + pow(b, 9.0) * 0.24) + pow(c, 5.0) * 0.22;
  }
  return sum;
}

/** The line of the breaking wave, never quite straight. */
float shoreAt(float x) {
  return SHORE - 1.6 * narrowAt(uGrid) + 0.9 * (noise(vec2(x * 0.22, 3.0)) - 0.5) + 0.22 * (noise(vec2(x * 0.9, uClock * 0.08)) - 0.5);
}

/** Height of the sea. Small ripples are left out where they would be too far away to see. */
float seaAt(vec2 at, float reach) {
  float sum = 0.0, amp = 0.105, size = 0.55;
  vec2 q = at;
  for (int i = 0; i < 5; i++) {
    float seen = smoothstep(1.1, 0.25, size * reach);
    if (seen <= 0.0) break;
    float n = noise(q * size * vec2(0.8, 1.45) + vec2(0.35, -0.8) * uClock * (0.22 + 0.10 * float(i)) + float(i) * 7.1);
    float ridge = 1.0 - abs(n * 2.0 - 1.0);
    sum += amp * seen * (ridge * ridge - 0.38);
    q = mat2(0.80, 0.60, -0.60, 0.80) * q;
    amp *= 0.50;
    size *= 2.15;
  }
  // The wave that breaks: a long back on the far side, steep toward us
  float r = shoreAt(at.x) - at.y;
  float rise = 0.24 * (0.55 + 0.6 * noise(vec2(at.x * 0.5, uClock * 0.06 + 4.0)));
  return sum + rise * (r < 0.0 ? exp(-r * r * 2.6) : exp(-r * r * 26.0));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uGrid) / uGrid.y;
  float pitch = pitchAt(narrowAt(uGrid));
  vec3 ray = normalize(vec3(p, 0.8));
  ray.yz = mat2(cos(pitch), -sin(pitch), sin(pitch), cos(pitch)) * ray.yz;

  vec3 sunward = normalize(vec3(-0.42, 0.34, 1.0));
  vec3 col;
  float alight = 0.0;
  if (ray.y > 0.0) {
    col = skyAt(sin(pitch + atan(p.y, 0.8)));
    // Thin layers of cloud
    float t = 2.4 / (ray.y + 0.06);
    vec2 at = ray.xz * t * vec2(0.8, 1.0) + vec2(uClock * 0.03, AHEAD * 1.15);
    float body = fbm(at * 0.34 + 1.7);
    float wisps = fbm(at * vec2(0.75, 1.5) + 5.0);
    float cloud = smoothstep(0.50, 0.72, body * 0.72 + wisps * 0.30) * exp(-t * 0.026) * smoothstep(0.0, 0.14, ray.y);
    float lit = smoothstep(0.28, 0.70, fbm(at * 0.34 + 1.7 + vec2(0.22, -0.18)) * 0.6 + body * 0.5);
    col = mix(col, mix(vec3(0.640, 0.710, 0.800), white, lit), cloud * 0.92);
  } else {
    float down = max(-ray.y, 0.0015);
    // Walk the ray through the waves, so near ones really stand in front of far ones
    float reach = HEIGHT / down * 0.0030;
    float near = (HEIGHT - 0.36) / down, far = (HEIGHT + 0.10) / down;
    float t = near, before = near;
    float gap = 1.0, last = 1.0;
    for (int i = 0; i < 9; i++) {
      t = mix(near, far, (float(i) + 0.5) / 9.0);
      vec2 q = ray.xz * t + vec2(0.0, AHEAD);
      gap = HEIGHT + ray.y * t - seaAt(q, reach);
      if (gap < 0.0) break;
      before = t;
      last = gap;
    }
    if (gap < 0.0) t = mix(before, t, last / (last - gap));
    vec2 at = ray.xz * t + vec2(0.0, AHEAD);
    float h = seaAt(at, reach);
    float e = max(0.012, reach * 0.9);
    vec3 normal = normalize(vec3(h - seaAt(at + vec2(e, 0.0), reach), e, h - seaAt(at + vec2(0.0, e), reach)));

    float facing = max(dot(normal, -ray), 0.0);
    float mirror = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
    vec3 bounce = reflect(ray, normal);
    // Clearer and greener as the bottom comes up toward the shore
    float shallow = smoothstep(9.0, 0.5, shoreAt(at.x) - at.y < 0.0 ? at.y - shoreAt(at.x) : 0.0);
    vec3 own = mix(mix(vec3(0.000, 0.290, 0.420), vec3(0.010, 0.480, 0.545), shallow), mix(vec3(0.045, 0.560, 0.670), vec3(0.260, 0.860, 0.830), shallow), smoothstep(-0.05, 0.17, h));
    col = mix(own, skyAt(abs(bounce.y)) * vec3(0.90, 0.95, 1.0), mirror * 0.46);
    // White light on the water, in the same slow threads as the light in the water photograph
    float spark = pow(max(dot(vec3(bounce.x, abs(bounce.y), bounce.z), sunward), 0.0), 48.0);
    float threads = water(at * vec2(1.1, 1.5), uClock * 0.7);
    float close = exp(-t * 0.05);
    col = screen(col, white * spark * 0.55 + vec3(0.70, 0.85, 1.0) * threads * 0.02 * close);
    // Distance: the sea pales until it becomes the horizon
    float haze = 1.0 - exp(-t * 0.0135);
    col = mix(col, vec3(0.070, 0.500, 0.655), haze * 0.82);

    // The shoreline: a broken white lip, then thinning lace sliding toward us
    if (reach < 0.25) {
      float grain = fbm(at * vec2(5.5, 8.0) + vec2(0.0, uClock * 0.25));
      float fine = fbm(at * vec2(17.0, 23.0) + 3.0);
      float lace = smoothstep(0.30, 0.95, water(at * vec2(1.5, 2.1) + 7.0, uClock * 0.5) * 1.35 + (fine - 0.47) * 0.8);
      for (int i = 0; i < 2; i++) {
        float n = float(i);
        float r = shoreAt(at.x + n * 31.0) + n * 5.2 - at.y;
        float alive = smoothstep(0.24, 0.58, noise(vec2(at.x * 0.42 + n * 9.0, uClock * 0.05 + 1.0)));
        float lip = smoothstep(-0.10, 0.02, r) * smoothstep(0.42 - 0.15 * n, 0.05, r + (grain - 0.47) * 0.75);
        float fall = smoothstep(0.02, 0.16, r) * smoothstep(0.62, 0.20, r) * smoothstep(0.44, 0.66, fbm(vec2(at.x * 7.0, r * 2.2 - uClock * 0.35)));
        float wash = (1.0 - n) * smoothstep(0.30, 0.55, r) * smoothstep(3.0, 0.7, r) * lace;
        float foam = clamp(lip * (0.55 + 0.45 * alive) + fall * alive * 0.75 + wash * 0.62, 0.0, 1.0) * (1.0 - 0.45 * n);
        vec3 froth = mix(vec3(0.560, 0.790, 0.830), white, smoothstep(0.28, 0.62, grain * 0.6 + fine * 0.5));
        col = mix(col, froth, foam);
        alight = max(alight, foam * (0.62 + 0.38 * smoothstep(0.35, 0.65, grain)));
      }
    }
    if (uAlgae > 0.0) {
      // Algae light up only where water is disturbed: the breaking wave first, then steep
      // little crests, and drifts of sparks stirred up around them
      float drifts = smoothstep(0.42, 0.74, fbm(at * vec2(0.34, 0.55) + vec2(uClock * 0.05, -uClock * 0.04)));
      vec2 grid = at * vec2(11.0, 15.0) + vec2(uClock * 0.10, uClock * 0.16);
      float spark = pow(noise(grid) * noise(grid * 1.9 + 5.0), 3.0) * 5.0 * (0.5 + 0.5 * sin(uClock * 2.2 + noise(at * 3.0) * 25.0));
      float crest = smoothstep(0.030, 0.12, h) * 0.52;
      float stirred = exp(-abs(shoreAt(at.x) - at.y) * 0.34);
      alight = max(alight, (crest + spark * 0.9 + 0.13) * drifts * (0.42 + 0.58 * stirred));
      // Pulses run along the wave, and the glow spreads outward as it wakes
      alight *= 0.62 + 0.55 * noise(vec2(at.x * 0.55 - uClock * 0.42, 3.0 + uClock * 0.10));
      float asleep = 0.55 * (1.0 - stirred) + 0.35 * noise(at * 0.30 + 40.0);
      alight *= smoothstep(asleep, asleep + 0.35, uAlgae * 1.3) * exp(-t * 0.030);
    } else alight = 0.0;
    col = mix(col, skyAt(0.0), exp(-down * 60.0) * 0.80);
    // Deeper toward the bottom, so words can rest on it
    col = mix(col, col * vec3(0.10, 0.33, 0.42), smoothstep(-0.31, -0.49, p.y));
  }
  // Soft white light over sky and sea alike
  float sun = max(dot(ray, sunward), 0.0);
  col = screen(col, white * (pow(sun, 24.0) * 0.42 + pow(sun, 5.0) * 0.10) * smoothstep(-0.25, 0.05, ray.y));
  if (ray.y > 0.0) {
    // A trace of rippling light, just above the threshold of noticing
    float high = p.y - horizonAt(narrowAt(uGrid));
    col = screen(col, rippleAt(p) * smoothstep(0.02, 0.20, high) * 0.045);
    // The top of the sky opens into plain white
    float edge = p.y + 0.05 * (fbm(vec2(p.x * 1.6 + uClock * 0.02, 5.0)) - 0.47);
    col = mix(col, vec3(1.0), smoothstep(0.015, 0.235, edge));
  }

  color = vec4(clamp(col, 0.0, 1.0), clamp(alight, 0.0, 1.0));
}`;

/** How many of the flock can be called down at once. */
export const PERCHES = 3;
/** Roughly where a bird of the flock is, for choosing one that is near. The same path as flockAt in the shader. */
export function flockNear(bird: number, clock: number, width: number, height: number) {
  const c = clock - 1.9 - bird * 0.34;
  return {
    x: 1.08 * 0.5 * width / height * Math.sin(c * 0.215 + 0.30) + 0.150 * Math.cos(c * 0.98),
    y: 0.5 - horizonOnPage(width, height) + 0.305 + 0.060 * Math.sin(c * 0.37 + 0.6) + 0.062 * Math.sin(c * 0.98 + 0.9),
  };
}

/** The dark and the line of light in it, the flock, and the grain that blends everything. */
export const film = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uSize;    // canvas, in device pixels
uniform float uScale;  // device pixels per CSS pixel
uniform float uTime;   // seconds since the press, 0 while waiting
uniform float uClock;
uniform float uNotice; // 0 to 1 as the pointer or keyboard focus reaches the box
uniform float uNight;  // 0 by day, 1 by night
uniform float uSeed;
// The last birds of the flock can be called down to rest. See birds.ts
uniform vec4 uPerch[${PERCHES}];  // where its feet go, how much it has left the flock, and how much a moment later
uniform vec4 uPose[${PERCHES}];   // 0 flying to 1 at rest, which way it faces, where it looks, and how high it swings
out vec4 color;
${camera}
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/** A gull in flight. x: how much of this point it covers, y: how far out along the wing. */
vec2 gull(vec2 q, float lean, float beat, float blur, float turn) {
  q = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * q;
  // The wing on the far side is foreshortened as the bird turns
  float far = 1.0 + 0.32 * max(sign(q.x) * turn, 0.0);
  vec2 w = vec2(abs(q.x) * far, q.y);
  vec2 elbow = vec2(0.42, 0.16 + 0.26 * beat);
  vec2 tip = vec2(1.0, 0.12 + 0.62 * beat);
  vec2 out_ = tip - elbow;
  float inner = clamp(dot(w, elbow) / dot(elbow, elbow), 0.0, 1.0);
  float outer = clamp(dot(w - elbow, out_) / dot(out_, out_), 0.0, 1.0);
  float wing = min(length(w - elbow * inner) - mix(0.075, 0.062, inner), length(w - elbow - out_ * outer) - mix(0.062, -0.012, outer * outer));
  float body = (length((q - vec2(0.06 * turn, -0.03)) * vec2(2.3, 7.4)) - 0.85) * 0.13;
  // Wings blur with the speed of the beat; the body stays sharp
  float cover = max(smoothstep(blur * 1.5, -blur * 0.5, wing), smoothstep(blur, -blur, body));
  return vec2(cover, body < wing ? 0.0 : length(w));
}

/** The same gull standing, seen from the side. Its feet are at the origin. */
float standing(vec2 q, float facing, float look, float blur) {
  q.x *= facing;
  vec2 b = q - vec2(-0.05, 0.40);
  b = mat2(0.985, -0.174, 0.174, 0.985) * b;
  float body = (length(b * vec2(1.0, 2.45 + 0.9 * smoothstep(0.1, -0.6, b.x))) - 0.52) * 0.42;
  // Folded wings run back to a point
  vec2 t = b - vec2(-0.42, 0.0), back = vec2(-0.42, 0.02);
  float along = clamp(dot(t, back) / dot(back, back), 0.0, 1.0);
  float tail = length(t - back * along) - mix(0.115, 0.012, along);
  vec2 head = vec2(0.40 + 0.03 * look, 0.70);
  float neck = length(q - mix(vec2(0.30, 0.50), head, clamp((q.y - 0.50) / 0.20, 0.0, 1.0))) - 0.125;
  vec2 k = q - head - vec2(0.09 * look, 0.0), beak = vec2(0.24 * look, -0.035);
  float out_ = clamp(dot(k, beak) / dot(beak, beak), 0.0, 1.0);
  float bill = length(k - beak * out_) - mix(0.055, 0.010, out_);
  float legs = max(abs(abs(q.x - 0.02) - 0.075) - 0.018, abs(q.y - 0.10) - 0.12);
  return smoothstep(blur, -blur, min(min(min(body, tail), min(neck, bill)), legs));
}

const int FLOCK = 7;
const int PERCHES = ${PERCHES};
float pick(float n, float k) { return fract(sin(n * 12.9898 + k * 78.233) * 43758.5453); }

/** The way the flock wanders over the shore: long passes that leave the screen, with loops in them. */
vec2 wander(float c, float halfway) {
  return vec2(1.08 * halfway * sin(c * 0.215 + 0.30), 0.305 + 0.060 * sin(c * 0.37 + 0.6))
    + vec2(0.150, 0.062) * vec2(cos(c * 0.98), sin(c * 0.98 + 0.9));
}

/** Over the shore each bird follows the leader's path a moment later, a little to one side. */
vec2 flockAt(float n, float clock, float level, float halfway) {
  float side = mod(n, 2.0) < 0.5 ? -1.0 : 1.0;
  float later = n * 0.34 + 0.10 * pick(n, 3.0);
  vec2 loose = vec2(-0.060 * side, 0.040 * (mod(n, 4.0) - 1.5)) * min(n, 1.0)
    + 0.010 * vec2(sin(clock * 0.55 + n * 2.4), cos(clock * 0.47 + n * 1.7));
  return wander(clock - 1.9 - later, halfway) + loose + vec2(0.0, level);
}

void main() {
  vec2 at = gl_FragCoord.xy;
  // Grain about one CSS pixel wide on every screen
  vec2 speck = floor(at / max(1.0, floor(uScale * 0.75))) + uSeed * 61.7;
  float a = hash(speck), b = hash(speck + 191.3), c = hash(speck + 73.1);

  // The original blending effect. Each speck reads its colour from a little to one side.
  vec2 nudge = (vec2(b, c) - 0.5) * 5.0 * uScale;
  vec4 seen_ = texture(uScene, (at + nudge) / uSize);
  vec3 view = seen_.rgb;

  vec2 s = (at - 0.5 * uSize) / uSize.y;
  float narrow = narrowAt(uSize);
  float halfway = 0.5 * uSize.x / uSize.y;
  float level = horizonAt(narrow);

  for (int i = 0; i < FLOCK; i++) {
    float n = float(i);
    float size = (i == 0 ? 0.0165 : 0.0095 + 0.0050 * pick(n, 6.0)) * mix(1.0, 0.82, narrow);
    vec2 where = flockAt(n, uClock, level, halfway), next = flockAt(n, uClock + 0.06, level, halfway);
    vec4 perch = vec4(0.0);
    vec4 pose = vec4(0.0);
    int called = i - (FLOCK - PERCHES);
    if (called >= 0 && uPerch[called].z > 0.0) {
      perch = uPerch[called];
      pose = uPose[called];
      // It comes in over the edge and down onto it, and leaves the same way
      vec2 stand = perch.xy + vec2(0.0, 0.34 * size);
      where = mix(where, stand, perch.z) + vec2(0.0, pose.w * perch.z * perch.z * (1.0 - perch.z));
      next = mix(next, stand, perch.w) + vec2(0.0, pose.w * perch.w * perch.w * (1.0 - perch.w));
    }
    vec2 q = (s - where) / size;
    if (dot(q, q) > 2.6) continue;
    vec2 going = (next - where) / 0.06;
    float turn = mix(clamp(going.x * 7.0, -1.0, 1.0), pose.y, smoothstep(0.90, 0.99, perch.z));
    // Narrower when it flies toward us or away
    q.x /= mix(0.66, 1.0, abs(turn));
    float lean = turn * atan(going.y, abs(going.x) + 0.10) * 0.40 + 0.10 * sin(uClock * 0.8 + n);
    // Runs of wingbeats with glides between
    float phase = uClock * (7.4 + 2.4 * pick(n, 7.0)) + n * 2.1;
    float effort = smoothstep(-0.35, 0.30, sin(uClock * (0.6 + 0.3 * pick(n, 8.0)) + n * 1.9));
    // Hard, short beats to stop in the air or to get away
    effort = max(effort, smoothstep(0.62, 0.90, perch.z));
    float beat = mix(0.26, 0.20 + 0.62 * sin(phase), effort);
    q.y += 0.10 * effort * cos(phase);
    float blur = 0.7 / (size * uSize.y) + 0.008 + 0.034 * effort * abs(cos(phase));
    float seen = pose.x < 1.0 ? gull(q, lean, beat, blur, turn).x * (1.0 - pose.x) : 0.0;
    if (pose.x > 0.0) seen = max(seen, pose.x * standing((s - perch.xy) / size, pose.y, pose.z, 0.7 / (size * uSize.y) + 0.008));
    view = mix(view, vec3(0.012, 0.016, 0.022), seen * 0.96);
  }
  // Night, as a first pass: the same scene in moonlight, darkest overhead
  if (uNight > 0.0) {
    float bright = dot(view, vec3(0.30, 0.59, 0.11));
    vec3 moonlit = mix(vec3(bright), view, 0.55);
    moonlit = moonlit * moonlit * vec3(0.150, 0.225, 0.340) * mix(1.0, 0.24, smoothstep(level, 0.36, s.y)) + vec3(0.010, 0.015, 0.024);
    view = mix(view, moonlit, smoothstep(0.0, 1.0, uNight));

    // A few stars, fewer toward the horizon, each twinkling in its own time
    vec2 sky = s / 0.115;
    vec2 cell = floor(sky);
    float chance = hash(cell + 310.0);
    float above = smoothstep(level + 0.10, level + 0.42, s.y);
    if (chance < 0.30 * above) {
      vec2 spot = (cell + 0.15 + 0.70 * vec2(hash(cell + 17.0), hash(cell + 91.0))) * 0.115;
      float size = hash(cell + 47.0);
      float near = length(s - spot) * uSize.y / uScale;  // CSS pixels away
      float star = exp(-near * near / mix(0.55, 1.70, size * size));
      float twinkle = 0.78 + 0.22 * sin(uClock * (0.6 + 1.3 * size) + chance * 90.0);
      view += vec3(0.80, 0.89, 1.0) * star * twinkle * mix(0.55, 1.10, size) * smoothstep(0.55, 1.0, uNight);
    }

    // The algae: deep electric blue, paling to ice where it is brightest, with a soft halo
    float glow = seen_.a;
    float halo = 0.0;
    for (int i = 0; i < 8; i++) {
      float turn = 0.785 * float(i) + a * 0.785;
      halo += texture(uScene, (at + vec2(cos(turn), sin(turn) * 0.7) * (6.0 + 26.0 * fract(float(i) * 0.618 + b)) * uScale) / uSize).a;
    }
    halo *= 0.125;
    vec3 algae = mix(vec3(0.010, 0.300, 1.000), vec3(0.080, 0.860, 1.000), smoothstep(0.12, 0.62, glow)) * glow * 1.25
      + vec3(0.60, 0.72, 0.60) * smoothstep(0.50, 0.95, glow) * 0.60
      + vec3(0.010, 0.230, 0.640) * halo * 1.15;
    view = 1.0 - (1.0 - view) * (1.0 - clamp(algae * uNight, 0.0, 1.0));
  }
  float light = dot(view, vec3(0.30, 0.59, 0.11));
  // Plain white stays plain: no grain on it at all
  float strength = (0.030 + 0.115 * sqrt(max(light * (1.0 - light), 0.0))) * smoothstep(1.0, 0.95, light);
  view = clamp(view + (a + b - 1.0) * strength * smoothstep(0.0, 0.10, light), 0.0, 1.0);

  if (uTime < 1.95) {
    // The dark lifts like first light: from the horizon outward, breaking up into grain
    vec2 from = (s - vec2(0.0, level)) * vec2(0.62, 1.0);
    float far = length(from) / length(vec2(halfway * 0.62, 0.5 - level));
    float dawn = pow(smoothstep(0.0, 1.70, uTime), 0.88);
    float lifted = clamp(dawn * 1.95 - far * 0.95 + (a - 0.5) * 0.22 * smoothstep(0.0, 0.2, dawn) * (1.0 - dawn), 0.0, 1.0);
    lifted = mix(lifted, lifted * lifted * (3.0 - 2.0 * lifted), 0.7);
    // Half light is blue, and turns white only as it fills
    vec3 dark = view * mix(vec3(0.42, 0.70, 1.0), vec3(1.0), smoothstep(0.15, 0.95, lifted)) * lifted;

    // While it waits: the line, and the faintest breath of light above it
    float waiting = 1.0 - smoothstep(0.30, 1.05, uTime);
    float spread = smoothstep(0.0, 0.75, uTime);
    vec2 behind = (s - vec2(0.0, level)) * vec2(mix(0.72, 0.34, spread), 1.0);
    float glow = exp(-dot(behind, behind) * mix(120.0, 34.0, spread)) * (0.085 + 0.055 * uNotice + 0.24 * spread);
    glow *= mix(smoothstep(-0.030, 0.002, s.y - level), 1.0, spread) * (1.0 + (a + b - 1.0) * 0.32);
    glow += (a - 0.5) * 0.006 * smoothstep(0.0, 0.01, glow);
    float reach = mix(0.150 + 0.030 * uNotice, halfway * 1.3, smoothstep(0.05, 0.85, uTime));
    float off = abs(floor(at.y) - floor(uSize.y * (0.5 + level)));
    float line = (off < max(1.0, floor(uScale * 0.67)) ? 1.0 : 0.0) * pow(max(1.0 - abs(s.x) / reach, 0.0), 0.7);
    vec3 still_ = vec3(0.62, 0.80, 1.0) * glow * waiting + vec3(0.80, 0.90, 1.0) * line * (0.66 + 0.20 * uNotice) * (1.0 - smoothstep(0.30, 0.85, uTime));
    view = max(dark, still_) + min(dark, still_) * 0.5;
  }
  color = vec4(view, 1.0);
}`;
