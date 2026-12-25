/** Shaders for water.ts. Everywhere, 0,0 is the top left of the card. What the light is made of also serves the sea below. */

export const screen = `#version 300 es
layout(location = 0) in vec2 point;
uniform float flip;
out vec2 uv;
void main() { uv = point; vec2 p = point * 2. - 1.; gl_Position = vec4(p.x, flip > .5 ? -p.y : p.y, 0, 1); }`;

/** Ripples. x: height now, y: height before, z: the glow that follows the pointer. */
export const wake = `#version 300 es
precision highp float;
in vec2 uv; out vec4 next;
uniform sampler2D map; uniform vec2 grid, size, at, glowAt; uniform float push, glow;
void main() {
  vec2 d = 1. / grid;
  vec4 here = texture(map, uv);
  float around = texture(map, uv + vec2(d.x, 0)).x + texture(map, uv - vec2(d.x, 0)).x + texture(map, uv + vec2(0, d.y)).x + texture(map, uv - vec2(0, d.y)).x;
  float height = here.x + (here.x - here.y) * .975 + (around - 4. * here.x) * .2;
  height *= .978;
  vec2 px = uv * size;
  height -= push * .28 * exp(-dot(px - at, px - at) / 900.);
  // The glow is laid down at the pointer's slower self and thins out behind it
  float ball = exp(-dot(px - glowAt, px - glowAt) / 15000.) * glow;
  next = vec4(clamp(height, -2., 2.), here.x, max(here.z * .955, ball), 1);
}`;

/** What that light is made of. The same on the Journal's cards and in the sea around them, see deep-shaders.ts. */
export const lightKit = `vec2 spin(vec2 cell, float t) {
  vec3 q = fract(vec3(cell.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33);
  float turn = fract((q.x + q.y) * q.z) * 6.2832 + t; return vec2(cos(turn), sin(turn));
}
// Smooth noise whose slopes turn slowly, so it flows without drifting anywhere
float flow(vec2 p, float t) {
  vec2 c = floor(p), f = p - c, e = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(dot(spin(c, t), f), dot(spin(c + vec2(1, 0), t), f - vec2(1, 0)), e.x),
             mix(dot(spin(c + vec2(0, 1), t), f - vec2(0, 1)), dot(spin(c + 1., t), f - 1.), e.x), e.y);
}
// Bright where the bent surface gathers light: thin joined threads with soft pools between
float gather(vec2 p, float t) {
  vec2 bent = p + .55 * vec2(flow(p * .8 + 3.1, t), flow(p * .8 + 9.7, t * 1.1));
  float a = 1. - abs(flow(bent, t * .9)) * 2.3, b = 1. - abs(flow(bent * 1.7 + 5.3, -t)) * 2.1;
  a = max(a, 0.); b = max(b, 0.);
  return a * a * a * .62 + b * b * b * b * .3 + a * a * b * b * .5;
}`;

/** Light that has come through moving water: it falls from above in streaks and pools below. */
export const light = `#version 300 es
precision highp float;
in vec2 uv; out vec4 colour;
uniform sampler2D map; uniform vec2 size; uniform float time;
${lightKit}
void main() {
  vec2 d = 2. / vec2(textureSize(map, 0));
  vec2 slope = vec2(texture(map, uv + vec2(d.x, 0)).x - texture(map, uv - vec2(d.x, 0)).x, texture(map, uv + vec2(0, d.y)).x - texture(map, uv - vec2(0, d.y)).x);
  vec2 p = uv * vec2(size.x / size.y, 1.) + slope * .16;
  float t = time * .42;
  float falling = 1. - smoothstep(.05, .8, uv.y), pooling = smoothstep(.42, .95, uv.y);
  vec3 sum = vec3(0);
  // Each colour bends a little differently, which leaves the faint pearl at the edges
  for (int n = 0; n < 3; n++) {
    vec2 q = p + (float(n) - 1.) * vec2(.0045, .003);
    float streaks = gather(vec2(q.x * 6.2 + (q.x - .9) * q.y * -1.6, q.y * 1.15), t);
    float pools = gather(vec2(q.x * 1.9, q.y * 5.6), t * 1.15 + 7.);
    sum[n] = streaks * falling + pools * pooling;
  }
  colour = vec4(clamp(sum, 0., 1.), 1);
}`;

/** The card itself: paper, the light on it, and the glow. */
export const surface = `#version 300 es
precision highp float;
in vec2 uv; out vec4 colour;
uniform sampler2D wakeMap, lightMap; uniform vec3 paper; uniform float night, amount, time;
void main() {
  vec4 water = texture(wakeMap, uv); vec3 lit = texture(lightMap, uv).rgb;
  float glow = water.z, near = min(amount + glow * .35, 1.);
  // Light brightens the solid sheet and shades it between. The darker sheet of the night only takes light
  float reach = .35 + .65 * max(1. - smoothstep(0., .85, uv.y), smoothstep(.45, 1., uv.y));
  vec3 day = near * reach * vec3(.072, .084, .086) * (lit - .26) + glow * vec3(.018, .023, .025);
  vec3 dark = near * reach * lit * vec3(.060, .084, .102) + glow * vec3(.014, .021, .030);
  vec3 c = paper + mix(day, dark, smoothstep(.6, .82, night)) + clamp(water.x, -1., 1.) * .003;
  // A little grain keeps such soft shades from showing steps
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + mod(floor(time * 12.), 8.) * 5.588, vec2(.06711056, .00583715))));
  colour = vec4(c + (grain - .5) / 128., 1);
}`;

/** A sheet that bows and tilts with its speed, like paper pulled through water. */
export const bend = `#version 300 es
layout(location = 0) in vec2 point;
uniform vec4 box; uniform vec2 size, speed;
out vec2 at, onCard;
void main() {
  at = point;
  vec2 p = box.xy + point * box.zw, half_ = min(box.zw, vec2(520.));
  float bowX = 1. - pow(point.y * 2. - 1., 2.), bowY = 1. - pow(point.x * 2. - 1., 2.);
  // The middle lags behind the edges
  p.x -= speed.x * bowX * half_.x * .085;
  p.y -= speed.y * bowY * half_.y * .075;
  // A slow wave runs through the whole row, so neighbours tilt differently
  float phase = p.x / size.x * 5.2;
  p.y += speed.x * sin(phase + point.x * 1.1) * half_.x * .05;
  p.x += speed.y * sin(p.y / size.y * 4.4) * half_.y * .035;
  onCard = p / size;
  gl_Position = vec4(onCard.x * 2. - 1., 1. - onCard.y * 2., 0, 1);
}`;

export const image = `#version 300 es
precision highp float;
in vec2 at, onCard; out vec4 colour;
uniform sampler2D picture, wakeMap; uniform vec4 box, wipe; uniform vec2 cover, focus, speed; uniform vec3 reach, plate; uniform float opacity, blank, time;
float soft(vec2 p) { return sin(p.x * 5.1 + time * .7 + sin(p.y * 4.3 - time * .5)) * .5 + sin(p.y * 6.7 - time * .6 + sin(p.x * 3.9)) * .5; }
void main() {
  if (at.y < wipe.x || at.x > 1. - wipe.y || at.y > 1. - wipe.z || at.x < wipe.w) discard;
  if (blank > .5) { colour = vec4(plate, 1) * opacity; return; }
  vec2 d = 1.5 / vec2(textureSize(wakeMap, 0));
  vec2 slope = vec2(texture(wakeMap, onCard + vec2(d.x, 0)).x - texture(wakeMap, onCard - vec2(d.x, 0)).x, texture(wakeMap, onCard + vec2(0, d.y)).x - texture(wakeMap, onCard - vec2(0, d.y)).x);
  // Half gone means half melted: two images changing places run into each other
  float melt = sin(clamp(opacity, 0., 1.) * 3.14159);
  vec2 run = melt * .055 * vec2(soft(at * 1.6 + 1.7), soft(at * 1.4 + 6.1));
  vec2 uv = at + slope * .032 + run;
  uv = (1. - cover) * focus + clamp(uv, .001, .999) * cover;
  // Fast images smear a little along their way
  vec2 smear = speed * cover * .02;
  vec3 c = vec3(0);
  if (dot(smear, smear) > 1e-7) { for (int n = -2; n <= 2; n++) c += texture(picture, uv + smear * float(n) * .5).rgb; c /= 5.; }
  else c = texture(picture, uv).rgb;
  // Colour spreads from the point that was touched, with a watery edge
  vec2 away = (at - reach.xy) * vec2(box.z / box.w, 1.);
  float far = length(away) + soft(at * 1.5) * .05, edge = reach.z * (2.15 + .5 * box.z / box.w);
  float full = reach.z >= 1. ? 1. : reach.z <= 0. ? 0. : 1. - smoothstep(edge - .55, edge, far + .02);
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, full);
  c += (slope.x + slope.y) * .10;
  colour = vec4(c, 1) * opacity;
}`;
