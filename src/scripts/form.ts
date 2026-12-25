/**
 * The shape of the interface. It is always one sheet, cut in two along a seam that is only
 * seen when the halves part: Work is wide, About is smaller, and Journal is two surfaces with
 * the ocean between them. The résumé's card grows out of whatever is open in the same way. Every point of the outline moves on its own, those further down a
 * little later, so a change runs through the edges like a tide and ends in straight lines.
 */
import { still } from './motion';

export interface Rect { x: number; y: number; w: number; h: number }
type Points = number[];

/** Points along each side. Enough for a soft curve, few enough to redraw on every frame. */
const SIDE = 14;
/** How much later the last point leaves than the first, as part of the whole. */
const TIDE = 0.3;

/** Milliseconds for a change from one shape to another. */
export const CHANGE = 780;

const outline = ({ x, y, w, h }: Rect): Points => {
  const points: Points = [];
  const corners = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % 4];
    for (let n = 0; n < SIDE; n++) points.push(ax + (bx - ax) * n / SIDE, ay + (by - ay) * n / SIDE);
  });
  return points;
};
/** How late each point is, from 0 to 1. Follows its place on the sheet, so sides agree at the corners. */
const lateness = (() => {
  const unit = outline({ x: 0, y: 0, w: 1, h: 1 });
  return Array.from({ length: SIDE * 4 }, (_, n) => unit[n * 2 + 1] * 0.72 + (0.5 - 0.5 * Math.cos(unit[n * 2] * Math.PI * 2)) * 0.28);
})();
/** Soft away, long arrival. */
const ease = (t: number) => { const s = t * t * (3 - 2 * t); return 1 - (1 - s) ** 1.9; };

/** While the halves touch there is no seam to see: no line is drawn along it, and they overlap a little. */
const write = (points: Points, skip = -1, over = 0) => {
  let d = '', up = true;
  const total = points.length / 2;
  for (let n = 0; n <= total; n++) {
    const at = (n % total) * 2, side = Math.floor((n - 1) / SIDE);
    d += `${up || side === skip ? 'M' : 'L'}${(points[at] + (over && n >= SIDE && n <= SIDE * 2 ? over : 0)).toFixed(1)} ${points[at + 1].toFixed(1)}`;
    up = false;
  }
  return d;
};
/** Right side of the first half against left side of the second. */
const touching = ([a, b]: [Points, Points]) => Array.from({ length: SIDE + 1 }, (_, n) => a[(SIDE + n) * 2] - b[((SIDE * 4 - n) % (SIDE * 4)) * 2]).every((gap) => Math.abs(gap) < 0.6);
/** One surface is still two halves that touch. The seam is where they will part. */
export const halves = (rect: Rect, seam = 0.38): [Rect, Rect] => [{ ...rect, w: rect.w * seam }, { ...rect, x: rect.x + rect.w * seam, w: rect.w * (1 - seam) }];

/** Cuts `sheet` to shape and draws `edge` around it. Places are counted from the upper left of the sheet. */
export const createForm = (sheet: HTMLElement, edge: SVGPathElement) => {
  /** The outline as it is now, so a change can begin halfway through another. */
  let now: [Points, Points] | undefined;
  let resting: [Rect, Rect] | undefined;
  let frame = 0;
  let finish: (() => void) | undefined;
  const cut = (shape: [Points, Points]) => {
    now = shape;
    const one = touching(shape);
    sheet.style.clipPath = `path('${write(shape[0], -1, one ? 1 : 0)}${write(shape[1])}')`;
    edge.setAttribute('d', one ? write(shape[0], 1) + write(shape[1], 3) : write(shape[0]) + write(shape[1]));
    sheet.dataset.cut = '';
  };
  /** Whole again: nothing to cut, and the panel's own border is the edge. */
  const mend = () => { sheet.style.clipPath = ''; delete sheet.dataset.cut; };

  const whole = (): Rect => ({ x: 0, y: 0, w: sheet.offsetWidth, h: sheet.offsetHeight });

  /**
   * Change to these two surfaces. Resolves when they rest, or at once when another change takes
   * over. Without a duration it is immediate.
   */
  const reshape = (to: [Rect, Rect], duration = 0, { from, tide = TIDE }: { from?: [Rect, Rect]; tide?: number } = {}) => {
    cancelAnimationFrame(frame);
    finish?.();
    finish = undefined;
    const box = whole();
    const full = Math.abs(to[0].w + to[1].w - box.w) < 1 && [0, 1].every((n) => to[n].y === 0 && Math.abs(to[n].h - box.h) < 1);
    const end = to.map(outline) as [Points, Points];
    const start = from ? from.map(outline) as [Points, Points] : now ?? halves(box).map(outline) as [Points, Points];
    resting = to;
    const arrived = () => { cut(end); if (full) mend(); };
    if (!duration || still.matches) { arrived(); return Promise.resolve(true); }
    return new Promise<boolean>((done) => {
      finish = () => done(false);
      const began = performance.now();
      const tick = (time: number) => {
        const t = Math.min(Math.max((time - began) / duration, 0), 1);
        if (t >= 1) { arrived(); finish = undefined; done(true); return; }
        cut(start.map((points, half) => points.map((value, n) => {
          const late = lateness[n >> 1] * tide;
          return value + (end[half][n] - value) * ease(Math.min(Math.max((t - late) / (1 - tide), 0), 1));
        })) as [Points, Points]);
        frame = requestAnimationFrame(tick);
      };
      cut(start);
      frame = requestAnimationFrame(tick);
    });
  };

  /** Whether a point on the screen lies within the interface. The gap between two surfaces counts, so a slip there closes nothing. */
  const covers = (x: number, y: number) => {
    const box = sheet.getBoundingClientRect();
    const [a, b] = resting ?? halves(whole());
    const left = box.left + Math.min(a.x, b.x), right = box.left + Math.max(a.x + a.w, b.x + b.w);
    const top = box.top + Math.min(a.y, b.y), bottom = box.top + Math.max(a.y + a.h, b.y + b.h);
    return x >= left && x <= right && y >= top && y <= bottom;
  };
  return { reshape, covers, whole };
};
