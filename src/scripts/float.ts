/** Words that lie on the water: the pointer pushes them as it passes, and they float back. */
import { still } from './motion';
import { covered } from './panel';

/** How far around the pointer words are pushed, in pixels, and the furthest one can go. */
const REACH = 150;
const LIMIT = 5;
/** Spring back to rest. A little loose, so a word rocks once before it settles. */
const PULL = 46;
const DRAG = 6.5;

interface Word { element: HTMLElement; x: number; y: number; dx: number; dy: number; vx: number; vy: number }
let words: Word[] = [];
let frame = 0, last = 0;
let at = { x: 0, y: 0, vx: 0, vy: 0 };

const settle = () => { for (const { element } of words) { element.style.translate = ''; element.style.rotate = ''; } };
const tick = (now: number) => {
  frame = 0;
  const dt = Math.min((now - last) / 1000, 0.032);
  last = now;
  let busy = false;
  for (const word of words) {
    const near = Math.max(0, 1 - Math.hypot(word.x - at.x, word.y - at.y) / REACH);
    const push = near * near * 13;
    word.vx += (at.vx * push - PULL * word.dx - DRAG * word.vx) * dt;
    word.vy += (at.vy * push - PULL * word.dy - DRAG * word.vy) * dt;
    word.dx = Math.min(Math.max(word.dx + word.vx * dt, -LIMIT), LIMIT);
    word.dy = Math.min(Math.max(word.dy + word.vy * dt, -LIMIT), LIMIT);
    if (Math.abs(word.dx) + Math.abs(word.dy) + (Math.abs(word.vx) + Math.abs(word.vy)) * 0.1 > 0.03) {
      busy = true;
      word.element.style.translate = `${word.dx.toFixed(2)}px ${word.dy.toFixed(2)}px`;
      word.element.style.rotate = `${((word.dx - word.dy) * 0.55).toFixed(2)}deg`;
    } else if (word.dx || word.dy) {
      word.dx = word.dy = word.vx = word.vy = 0;
      word.element.style.translate = word.element.style.rotate = '';
    }
  }
  at.vx *= 0.82; at.vy *= 0.82;
  if (busy || Math.abs(at.vx) + Math.abs(at.vy) > 0.5) frame = requestAnimationFrame(tick);
};
addEventListener('pointermove', (event) => {
  if (!words.length || still.matches || covered() || event.pointerType === 'touch') return;
  at = { x: event.clientX, y: event.clientY, vx: at.vx + event.movementX * 1.2, vy: at.vy + event.movementY * 1.2 };
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
});

const measure = () => {
  settle();
  for (const word of words) {
    const box = word.element.getBoundingClientRect();
    [word.x, word.y, word.dx, word.dy, word.vx, word.vy] = [box.left + box.width / 2, box.top + box.height / 2, 0, 0, 0, 0];
  }
};
/** Lay these on the water. Called with nothing, it takes the last ones off. */
export const float = (elements: Iterable<HTMLElement> = []) => {
  settle();
  words = still.matches ? [] : [...elements].map((element) => ({ element, x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0 }));
  measure();
};
addEventListener('resize', () => { if (words.length && !covered()) measure(); });
addEventListener('scroll', () => { if (words.length) measure(); }, { capture: true, passive: true });
