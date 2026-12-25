/**
 * Shaders for the water below the surface: a few soft fields of colour that run into each
 * other, pale at the top like the sky above, and grain over all of it. No waves are modelled
 * down here, on purpose. It opens the way the entrance does, except that the light comes from above.
 */
import { nightKit, noiseKit, vertex } from './shaders';
import { lightKit } from './water-shaders';
export { vertex };

export const FISH = 2;
/** Coral is drawn once for each side, in a square this many screen heights wide. */
export const STRIP = 0.46;

/** Light, open water and the dark. */
export const deep = `#version 300 es
precision highp float;
uniform vec2 uGrid;
uniform float uClock;
uniform float uNight;
uniform float uAlgae;
out vec4 color;         // in alpha: how light it is by day, or how brightly the water glows at night
${noiseKit}
vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }
/** Soft threads of light, the same as on the sea above. */
float water(vec2 p, float t) {
  p += 0.6 * vec2(noise(p * 1.1 + t * 0.30), noise(p * 1.1 + 9.0 - t * 0.26));
  float a = 1.0 - abs(noise(p * 1.6 + vec2(t * 0.20, -t * 0.14)) * 2.0 - 1.0);
  float b = 1.0 - abs(noise(p * 2.5 - vec2(t * 0.15, t * 0.21) + 4.0) * 2.0 - 1.0);
  return pow(a, 6.0) * 0.7 + pow(b, 7.0) * 0.5;
}
${lightKit}
/** From the pale light at the top through the teal of the sea above to the dark. */
vec3 ramp(float d) {
  // Three depths without a border between them: light under the surface, open water, the dark
  vec3 col = mix(vec3(0.560, 0.775, 0.810), vec3(0.190, 0.530, 0.610), smoothstep(-0.03, 0.15, d));
  col = mix(col, vec3(0.055, 0.360, 0.480), smoothstep(0.10, 0.38, d));
  col = mix(col, vec3(0.034, 0.210, 0.345), smoothstep(0.32, 0.60, d));
  return mix(col, vec3(0.008, 0.060, 0.115), smoothstep(0.54, 0.84, d));
}
void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uGrid) / uGrid.y;
  float v = 0.5 - p.y, slow = uClock * 0.05;
  // The same slow wavering that softens the edge of the white sky above
  float waver = fbm(vec2(p.x * 1.6 + uClock * 0.02, 6.7 + v * 1.1)) - 0.47;
  vec3 col = ramp(v + 0.09 * waver);

  vec2 sun = vec2(-0.29 * uGrid.x / uGrid.y, 0.70);
  vec2 off = p - sun;
  float near = exp(-dot(off * vec2(0.75, 1.0), off * vec2(0.75, 1.0)) * 1.5);
  col *= mix(0.74, 1.22, near);

  // The surface, seen from below: only a trace of light wandering over it
  float up = max(0.50 - v, 0.05);
  vec2 at = vec2(p.x * 0.72, 0.30) / up + vec2(0.0, uClock * 0.10);
  float trace = water(at * 0.95, uClock * 0.55);
  float high = exp(-max(v, 0.0) * 7.5);
  col = screen(col, vec3(0.80, 0.95, 1.0) * trace * high * 0.20);

  // A few broad shafts, without edges
  float turn = off.x / (max(-off.y, 0.0) + 0.22);
  float shaft = smoothstep(0.42, 0.92, noise(vec2(turn * 3.1 + slow * 0.8, slow * 0.7)) * 0.72 + noise(vec2(turn * 6.6 - slow, 7.0 + slow)) * 0.28);
  shaft *= exp(-max(v, 0.0) * 2.7) * exp(-turn * turn * 0.26);
  col = screen(col, vec3(0.42, 0.66, 0.74) * shaft * 0.30);

  // The light that lies on the Journal's cards falls through the water around them too. Each colour bends a little differently
  vec3 streaks = vec3(0.0);
  for (int n = 0; n < 3; n++) {
    vec2 q = vec2(p.x + 0.5 * uGrid.x / uGrid.y, v) + (float(n) - 1.0) * vec2(0.0045, 0.0030);
    streaks[n] = gather(vec2(q.x * 5.0 + (q.x - 0.9) * q.y * -1.3, q.y * 1.05), uClock * 0.42);
  }
  col = screen(col, vec3(0.62, 0.88, 0.94) * streaks * (1.0 - smoothstep(0.05, 0.72, v)) * 0.24);
  col *= 1.0 + 0.12 * waver;

  // The bay's algae, close under the surface and in places only
  float glow = 0.0;
  if (uAlgae > 0.0) {
    // The same three things as in the bay: drifts, small sparks in them, and a slow pulse running along
    float drifts = smoothstep(0.36, 0.72, fbm(vec2(p.x * 1.7 + uClock * 0.02, v * 6.5 + 2.1 - uClock * 0.01) + 20.0));
    vec2 grid = vec2(p.x * 46.0 + uClock * 0.2, v * 88.0 - uClock * 0.1);
    float spark = pow(noise(grid) * noise(grid * 1.9 + 5.0), 3.0) * 4.2 * (0.6 + 0.4 * sin(uClock * 0.9 + noise(p * 14.0) * 25.0));
    float pulse = 0.62 + 0.55 * noise(vec2(p.x * 2.2 - uClock * 0.30, 3.0 + uClock * 0.10));
    float where = exp(-max(v, 0.0) * 5.2) * pulse;
    glow = (spark + 0.24 + trace * 0.34) * drifts * where * uAlgae;
  }

  // Everything sinks into the dark, from below. Its edge wavers, so it is never a line
  float left = 1.0 - smoothstep(0.54, 0.93, v + 0.16 * waver);
  col *= left;
  glow *= left;
  // Less than one step of colour, so that the long dark slopes show no bands
  col += (hash(gl_FragCoord.xy + floor(uClock * 20.0) * 7.0) - 0.5) / 255.0 * smoothstep(0.0, 0.02, left);
  color = vec4(clamp(col, 0.0, 1.0), mix(clamp(shaft * 0.6 + near * 0.35, 0.0, 1.0), clamp(glow, 0.0, 1.0), step(0.5, uNight)));
}`;

/** The life in the water, and the grain over all of it. */
export const water = `#version 300 es
precision highp float;
uniform sampler2D uDeep;
uniform sampler2D uCoral;
uniform vec2 uSize;
uniform float uScale;
uniform float uOpen;    // 0 in darkness, 1 when all the light has come back
uniform float uClock;
uniform float uNight;
uniform float uAlgae;
uniform float uSeed;
uniform float uStrip;   // width of a coral strip, in screen heights
uniform vec4 uFish[${FISH}];  // where, how long, and which way it faces, from -1 to 1
uniform vec4 uSwim[${FISH}];  // stroke, effort, tilt, and which kind of light it carries
out vec4 color;
${noiseKit}
${nightKit}
float speckle(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
/** A fish from the side, its nose toward +x and one unit long. x: cover, y: how lit, z: along the body. */
vec3 fishAt(vec2 q, float stroke, float effort, float blur) {
  float back = clamp(0.46 - q.x, 0.0, 1.2);
  q.y -= (0.012 + 0.052 * effort) * back * back * sin(stroke - back * 4.2);
  float u = clamp((0.47 - q.x) / 0.80, 0.0, 1.0);
  float half_ = 0.285 * pow(u, 0.56) * pow(1.0 - u, 0.80) + 0.019 * smoothstep(0.0, 0.10, u);
  // The belly hangs a little lower than the back is high
  float y = q.y + 0.010;
  float body = max(abs(y) - half_ * (y > 0.0 ? 0.92 : 1.08), max(q.x - 0.47, -0.36 - q.x));
  float along = (-0.30 - q.x) / 0.22;
  float tail = max(abs(q.y) - (0.012 + 0.135 * pow(clamp(along, 0.0, 1.0), 1.25)), max(-along, along - 1.0 + 0.42 * (1.0 - clamp(abs(q.y) / 0.13, 0.0, 1.0)))*0.22);
  float dorsal = max(y - half_ * 0.92 - 0.050 * smoothstep(-0.26, -0.12, q.x) * smoothstep(0.17, 0.02, q.x), max(q.x - 0.17, -0.26 - q.x));
  float anal = max(-y - half_ * 1.08 - 0.036 * smoothstep(-0.27, -0.18, q.x) * smoothstep(-0.02, -0.10, q.x), max(q.x + 0.02, -0.27 - q.x));
  float d = min(min(body, tail), min(max(dorsal, -y), max(anal, y)));
  return vec3(smoothstep(blur, -blur, d), clamp(0.5 + y / max(half_, 0.02) * 0.5, 0.0, 1.0), u);
}
void main() {
  vec2 at = gl_FragCoord.xy;
  vec2 s = (at - 0.5 * uSize) / uSize.y;
  float x = s.x;

  vec2 speck = floor(at / max(1.0, floor(uScale * 0.75))) + uSeed * 61.7;
  float a = speckle(speck), b = speckle(speck + 191.3), c = speckle(speck + 73.1);
  // The same blending as above: each speck reads its colour from a little to one side
  vec2 nudge = (vec2(b, c) - 0.5) * 5.0 * uScale;
  vec2 from = at + nudge;
  vec4 seen = texture(uDeep, from / uSize);
  vec3 view = seen.rgb;
  // By day alpha says where it is light, by night where it glows. It changes over halfway, so neither may show there
  float light = seen.a * smoothstep(0.5, 0.0, uNight), glowing = smoothstep(0.5, 1.0, uNight);
  float top = 0.5 - s.y;       // from the top of the screen
  float v = top;
  if (uNight > 0.0) {
    // The same night as above, and the same light in the water
    float halo = 0.0;
    for (int i = 0; i < 8; i++) {
      float turn = 0.785 * float(i) + a * 0.785;
      vec2 to = at + vec2(cos(turn), sin(turn) * 0.7) * (6.0 + 26.0 * fract(float(i) * 0.618 + b)) * uScale;
      halo += texture(uDeep, to / uSize).a;
    }
    // Navy where there is light by day, so the three depths are there at night too
    float open_ = 1.0 - smoothstep(0.50, 0.92, v);
    vec3 dark = moonlight(view, 0.95) * open_ + vec3(0.016, 0.036, 0.082) * open_ * mix(1.25, 0.60, smoothstep(0.0, 0.55, v));
    view = mix(view, dark, uNight);
    view = 1.0 - (1.0 - view) * (1.0 - clamp(algaeLight(seen.a, halo * 0.125) * glowing, 0.0, 1.0));
  }
  float halfway = 0.5 * uSize.x / uSize.y;

  // Coral, rooted in the dark at the outer edges
  vec2 near = vec2(halfway - abs(x), ${(0.90).toFixed(2)} - v) / uStrip;
  if (near.x < 1.0 && near.y > 0.0 && near.y < 1.0) {
    vec2 uv = vec2(near.x, near.y) + (vec2(b, c) - 0.5) * 3.2 * uScale / uSize.y / uStrip;
    uv.x = (x < 0.0 ? 0.0 : 0.5) + clamp(uv.x, 0.002, 0.998) * 0.5;
    vec4 reef = texture(uCoral, uv);
    vec2 place = vec2(x, v) * 9.0;
    // Filtered sunlight wanders over it, and catches the tips
    float play = noise(place + vec2(uClock * 0.22, -uClock * 0.16)) * noise(place * 2.1 - uClock * 0.19 + 5.0);
    float reach = 1.0 - smoothstep(0.50, 0.84, v);
    vec3 violet = vec3(0.285, 0.225, 0.420), teal = vec3(0.130, 0.330, 0.345), pink = vec3(0.440, 0.255, 0.335);
    vec3 hue = reef.b < 0.5 ? mix(vec3(0.115, 0.165, 0.215), teal, smoothstep(0.12, 0.42, reef.b)) : mix(violet, pink, smoothstep(0.62, 0.95, reef.b));
    vec3 lit = hue * reef.r * (1.15 + 3.0 * play) + vec3(0.48, 0.62, 0.68) * reef.g * reef.r * smoothstep(0.24, 0.55, play) * 0.50;
    vec3 day = lit * reach + view * 0.30;
    vec3 night = lit * vec3(0.075, 0.120, 0.190) * reach + view * 0.45;
    // A few tips keep a light of their own, brightening and fading like breath
    float breath = smoothstep(0.52, 0.80, noise(place * 0.55 + vec2(uClock * 0.10, 3.0)));
    night += vec3(0.010, 0.245, 0.430) * smoothstep(0.55, 0.95, reef.g) * breath * uAlgae * 0.75 * (1.0 - smoothstep(0.62, 0.86, v));
    // Toward its roots it dissolves into the water, so no foot shows in the dark, whatever the light does
    view = mix(view, mix(day, night, uNight), smoothstep(0.20, 0.80, reef.a) * (1.0 - smoothstep(0.80, 0.90, v)));
  }

  for (int i = 0; i < ${FISH}; i++) {
    vec4 fish = uFish[i], swim = uSwim[i];
    vec2 q = vec2(x, -v) - vec2(fish.x, -fish.y);
    q /= fish.z;
    if (dot(q, q) > 1.2) continue;
    // Level while it turns, or the turn would exaggerate every slope
    float lean = swim.z * fish.w * fish.w;
    float cs = cos(lean), sn = sin(lean);
    float side = fish.w < 0.0 ? -1.0 : 1.0;
    // Seen shorter while it turns toward us or away
    q.x *= side;
    q.x /= mix(0.42, 1.0, abs(fish.w));
    q = mat2(cs, -sn, sn, cs) * q;
    float blur = 1.1 * uScale / (fish.z * uSize.y) + 0.006;
    vec3 it = fishAt(q, swim.x, swim.y, blur);
    if (it.x <= 0.0) continue;
    // Dark along the back, a little of the water's own light along the side
    float band = smoothstep(0.15, 0.45, it.y) * smoothstep(0.92, 0.55, it.y);
    vec3 skin = view * 0.30 + vec3(0.050, 0.085, 0.110) * band * (0.25 + light) * (1.0 - 0.85 * uNight);
    view = mix(view, skin, it.x * 0.86);
    // At night a row of small lights along the belly, as lanternfish carry
    float row = abs(it.y - 0.20) * 0.10 + abs(fract(it.z * 13.0) - 0.5) * 0.055;
    float lamp = exp(-row * row * 5200.0) * smoothstep(0.10, 0.20, it.z) * smoothstep(0.92, 0.78, it.z);
    view += vec3(0.060, 0.480, 0.720) * lamp * it.x * uNight * uAlgae * (0.22 + 0.25 * sin(uClock * 0.7 + swim.w));
  }

  // The bay's light, loose in the water: many sparks just under the surface, fewer with every
  // step down, and only a stray one near the coral. Each has its own slow pulse
  if (uAlgae > 0.0 && uNight > 0.0) {
    for (int layer = 0; layer < 2; layer++) {
      float n = float(layer), size = mix(0.050, 0.083, n);
      vec2 sea = vec2(x + 0.010 * sin(uClock * 0.21 + v * 5.0 + n * 2.0) + uClock * (0.0022 + 0.0016 * n), v + uClock * 0.0014 * (n - 0.4)) / size + n * 37.0;
      vec2 cell = floor(sea);
      float chance = hash(cell + 311.0);
      float where = exp(-max(v, 0.0) * mix(6.2, 3.4, n)) * smoothstep(0.30, 0.62, noise(cell * 0.33 + 20.0)) * (1.0 - smoothstep(0.62, 0.80, v));
      if (chance > 0.36 * where) continue;
      vec2 spot = cell + 0.22 + 0.56 * vec2(hash(cell + 17.0), hash(cell + 91.0));
      float big = 0.55 + 0.85 * hash(cell + 47.0) + 0.35 * n;
      float far = length((sea - spot) * size * uSize.y / uScale) / big;  // CSS pixels away
      if (far > 13.0) continue;
      float pulse = 0.20 + 0.80 * pow(0.5 + 0.5 * sin(uClock * (0.22 + 0.20 * big) + chance * 260.0), 2.0);
      float glow = (exp(-far * far * 0.30) * 0.46 + exp(-far * 0.42) * 0.08) * pulse * uAlgae * uNight;
      view = 1.0 - (1.0 - view) * (1.0 - clamp(algaeLight(glow, glow * 0.4), 0.0, 1.0));
    }
  }

  float bright = dot(view, vec3(0.30, 0.59, 0.11));
  float strength = 0.030 + 0.115 * sqrt(max(bright * (1.0 - bright), 0.0));
  view = clamp(view + (a + b - 1.0) * strength * smoothstep(0.0, 0.10, bright), 0.0, 1.0);

  view += (c - 0.5) / 255.0 * smoothstep(0.0, 0.012, bright);
  if (uOpen < 1.0) {
    // First only a breath of light, bent as it comes through the surface
    float arc = top - 0.13 - 0.09 * x * x - 0.03 * sin(x * 3.1 + uClock * 0.7);
    float breath = smoothstep(-0.04, 0.24, uOpen) * (1.0 - smoothstep(0.30, 0.85, uOpen));
    vec3 bent = mix(vec3(0.070, 0.190, 0.250), vec3(0.018, 0.064, 0.145), uNight) * exp(-arc * arc * 62.0) * exp(-x * x * 1.1) * (0.75 + 0.5 * noise(vec2(x * 2.4 + uClock * 0.2, 4.0))) * breath;
    bent *= 1.0 + (a + b - 1.0) * 0.32;
    // Then the dark lifts as it does at the entrance, breaking up into grain, but from above
    vec2 away = vec2(x * 0.50, top + 0.04);
    float far = length(away) / length(vec2(halfway * 0.50, 1.04));
    float dawn = pow(smoothstep(0.10, 1.0, uOpen), 0.88);
    float lifted = clamp(dawn * 1.95 - far * 0.95 + (a - 0.5) * 0.22 * smoothstep(0.0, 0.2, dawn) * (1.0 - dawn), 0.0, 1.0);
    lifted = mix(lifted, lifted * lifted * (3.0 - 2.0 * lifted), 0.7);
    vec3 dark = view * mix(vec3(0.42, 0.70, 1.0), vec3(1.0), smoothstep(0.15, 0.95, lifted)) * lifted;
    view = max(dark, bent) + min(dark, bent) * 0.5;
  }
  color = vec4(view, 1.0);
}`;

/** Coral. Every piece is a short tapered finger, lit as if it were round. */
export const reefVertex = `#version 300 es
layout(location = 0) in vec4 aFrom;  // x, y, z and radius
layout(location = 1) in vec4 aTo;
layout(location = 2) in vec4 aKind;  // colour, how near the tip at each end, and which strip
out vec2 p;
flat out vec4 from, to, kind;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float r = max(aFrom.w, aTo.w) * 1.3;
  vec2 low = min(aFrom.xy, aTo.xy) - r, high = max(aFrom.xy, aTo.xy) + r;
  p = mix(low, high, corner);
  from = aFrom; to = aTo; kind = aKind;
  vec2 place = clamp(p, 0.0, 1.0);
  p = place;
  gl_Position = vec4((place.x + kind.w) - 1.0, place.y * 2.0 - 1.0, 0.0, 1.0);
}`;
export const reef = `#version 300 es
precision highp float;
in vec2 p;
flat in vec4 from, to, kind;
out vec4 color;
${noiseKit}
void main() {
  vec3 line = to.xyz - from.xyz;
  float h = clamp(dot(p - from.xy, line.xy) / max(dot(line.xy, line.xy), 1e-7), 0.0, 1.0);
  vec3 c = from.xyz + line * h;
  float r = mix(from.w, to.w, h);
  // Polyps roughen the skin
  float rough = noise(p * 420.0 + kind.w * 50.0) - 0.5;
  r *= 1.0 + 0.08 * rough;
  vec2 off = p - c.xy;
  float in_ = r * r - dot(off, off);
  if (in_ < 0.0) discard;
  float z = sqrt(in_);
  vec3 n = normalize(vec3(off, z) + vec3(noise(p * 300.0) - 0.5, noise(p * 300.0 + 40.0) - 0.5, 0.0) * r * 0.25);
  float tip = mix(kind.y, kind.z, h);
  // Light comes down from the middle of the sea
  float lit = clamp(dot(n, normalize(vec3(0.42, 0.86, 0.30))) * 0.75 + 0.25, 0.0, 1.0);
  float depth = clamp(0.5 + (c.z + z) * 2.2, 0.0, 1.0);
  color = vec4(lit * mix(0.10, 1.0, tip * tip) * mix(0.25, 1.0, depth), tip * clamp(n.y * 0.6 + 0.5, 0.0, 1.0), kind.x, 1.0);
  gl_FragDepth = 1.0 - clamp(0.5 + (c.z + z), 0.0, 1.0);
}`;
