/**
 * Grows the coral: a few colonies at the outer edges of the sea floor, always the same ones.
 * Everything is made of short tapered fingers, which the reef shader draws once. Places are
 * measured inside a square strip: 0 is the outer edge of the screen, 1 its inner side.
 */
type Point = [number, number, number];

/** Four numbers for each end of a finger, and four for its kind. See reefVertex. */
export const STRIDE = 12;

export const growCoral = () => {
  const out: number[] = [];
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const about = (middle: number, spread: number) => middle + (random() - 0.5) * 2 * spread;
  const piece = (a: Point, ra: number, b: Point, rb: number, hue: number, from: number, to: number, strip: number) => out.push(...a, ra, ...b, rb, hue, from, to, strip);
  const unit = ([x, y, z]: Point): Point => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const along = (p: Point, d: Point, by: number): Point => [p[0] + d[0] * by, p[1] + d[1] * by, p[2] + d[2] * by];

  /** Antlers: each branch bends upward and divides. */
  const antler = (strip: number, base: Point, size: number, hue: number, levels = 4) => {
    const branch = (p: Point, d: Point, length: number, r: number, level: number) => {
      let at = p, way = d, thick = r;
      const parts = 3;
      for (let n = 0; n < parts; n++) {
        way = unit([way[0] + about(0, 0.20), way[1] + 0.12, way[2] + about(0, 0.18)]);
        const next = along(at, way, length / parts), thin = thick * 0.90;
        const t = (level + n / parts) / levels, u = (level + (n + 1) / parts) / levels;
        piece(at, thick, next, thin, hue + about(0, 0.02), 0.25 + 0.75 * t, 0.25 + 0.75 * u, strip);
        at = next; thick = thin;
      }
      if (level + 1 >= levels) return;
      const forks = random() < 0.35 ? 3 : 2;
      for (let n = 0; n < forks; n++) branch(at, unit([way[0] + about(0, 0.85), way[1] * 0.75 + 0.15, way[2] + about(0, 0.65)]), length * about(0.80, 0.10), thick * 0.88, level + 1);
    };
    for (let n = 0; n < 4; n++) branch(base, unit([about(0, 0.8), 1, about(0, 0.5)]), size * 0.34, size * 0.044, 0);
  };
  /** A cushion of fingers, all reaching outward and up. */
  const cushion = (strip: number, base: Point, size: number, hue: number, count: number, reach: number, thick: number) => {
    for (let n = 0; n < count; n++) {
      const turn = random() * Math.PI * 2, up = Math.pow(random(), 0.7);
      const flat = Math.sqrt(1 - up * up);
      const d: Point = unit([Math.cos(turn) * flat * 1.25, up * 0.85 + 0.05, Math.sin(turn) * flat]);
      let at = along(base, d, size * 0.62), way = d;
      const length = size * reach * about(1, 0.25);
      for (let k = 0; k < 3; k++) {
        way = unit([way[0] + about(0, 0.22), way[1] + 0.14, way[2] + about(0, 0.18)]);
        const next = along(at, way, length / 3);
        piece(at, size * thick * (1 - k * 0.10), next, size * thick * (0.92 - k * 0.10), hue + about(0, 0.03), 0.20 + k * 0.27, 0.47 + k * 0.27, strip);
        at = next;
      }
    }
    piece([base[0], base[1] - size * 0.2, base[2]], size * 0.66, base, size * 0.66, 0.05, 0.05, 0.22, strip);
  };
  const rock = (strip: number, x: number, y: number, r: number, z = -0.12) => {
    for (let n = 0; n < 7; n++) { const p: Point = [x + about(0, r * 0.8), y + about(0, r * 0.35), z + about(0, 0.04)]; piece(p, r * about(0.62, 0.16), [p[0] + about(0, r * 0.5), p[1] - r * 0.4, p[2]], r * 0.7, 0.05, 0.34, 0.12, strip); }
  };

  // Left: tall antlers behind a violet cushion
  rock(0, 0.12, 0.12, 0.17); rock(0, 0.40, 0.03, 0.12);
  antler(0, [0.17, 0.26, -0.06], 0.56, 0.30);
  cushion(0, [0.36, 0.20, 0.06], 0.105, 0.60, 210, 0.42, 0.085);
  cushion(0, [0.045, 0.27, 0.05], 0.12, 0.40, 120, 0.85, 0.050);
  antler(0, [0.55, 0.09, 0.02], 0.26, 0.90, 3);
  // Right: lower and wider, so the two sides never mirror each other
  rock(1, 0.10, 0.10, 0.19); rock(1, 0.34, 0.02, 0.13);
  cushion(1, [0.12, 0.30, 0.02], 0.135, 0.64, 260, 0.36, 0.075);
  antler(1, [0.33, 0.17, -0.05], 0.42, 0.56);
  cushion(1, [0.50, 0.11, 0.08], 0.075, 0.36, 110, 0.80, 0.060);
  return new Float32Array(out);
};
