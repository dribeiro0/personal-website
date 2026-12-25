/**
 * Above the water or below it, and how far along between the two: 0 above, 1 below. One number
 * that the ocean and the panel follow. The Journal is below, everything else above, and panel.ts
 * says when to cross.
 */
import { course, DARK } from './course';
import { still } from './motion';

/** Seconds for the whole way, down or up. */
const DURATION = 1.25;
const FADE = 260;

const root = document.documentElement;
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const page = document.querySelector<HTMLElement>('#page')!;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const plain = document.querySelector<HTMLElement>('#plain')!;

/** A page that is below begins in the dark, and the light comes from there. */
let at = root.classList.contains('under') ? DARK : 0;
let goal = at ? 1 : 0;
let moving = false;
let stamp = -1;
let frame = 0;
/** Whoever waits for the dark, and for which side of it. */
let waiting: { side: boolean; done: (there: boolean) => void } | undefined;

export const depth = () => at;
/** Whether the water in sight is the one below. */
/** On the way, up or down. */
export const crossing = () => moving;
export const isBelow = () => at >= DARK;
/** On the way to the other side, and not in the dark yet: what is in sight is about to go. */
export const leavingSight = () => moving && Boolean(goal) !== isBelow();

type Step = /** Setting off, either way. */ 'cross' | /** There. */ 'rest';
const tell = (name: Step) => document.dispatchEvent(new CustomEvent('depth', { detail: name }));
export const onDepth = (listener: (name: Step) => void) => document.addEventListener('depth', (event) => listener((event as CustomEvent).detail));

/** Nothing moves. Each layer only shows as much as the light allows. */
const place = () => {
  const way = course(at), share = (part: number) => (part < 1 ? part.toFixed(4) : '');
  panel.style.opacity = share(way.below ? way.card : way.panel);
  page.style.opacity = share(way.panel);
  plain.style.opacity = way.card.toFixed(4);
  root.classList.toggle('under', way.below);
  if (waiting && waiting.side === way.below) { const { done } = waiting; waiting = undefined; done(true); }
};
const settle = () => { at = goal; moving = false; place(); tell('rest'); };

/** One frame on. Whoever asks first in a frame moves everything, and later ones find it done. */
export const move = (now: number) => {
  if (!moving || now === stamp) return at;
  // The first frame may carry work that only happens once. Time begins after it
  const step = stamp < 0 ? 0 : Math.min((now - stamp) / 1000, 0.1) / DURATION;
  stamp = now;
  at += Math.sign(goal - at) * Math.min(step, Math.abs(goal - at));
  if (at === goal) settle(); else place();
  return at;
};
const tick = (now: number) => { frame = 0; move(now); if (moving) run(); };
const run = () => { if (!frame) frame = requestAnimationFrame(tick); };

/**
 * Goes below, or up. Resolves in the dark, where one thing can take another's place unseen: true,
 * or false when it was turned round before that. At once, when that side is already in sight.
 */
export const cross = (down: boolean) => new Promise<boolean>((done) => {
  waiting?.done(false);
  waiting = undefined;
  goal = down ? 1 : 0;
  if (isBelow() === down) done(true); else waiting = { side: down, done };
  if (at === goal) return;
  tell('cross');
  if (still.matches) {
    settle();
    for (const layer of [canvas, plain, panel]) layer.animate([{ opacity: 0 }, {}], { duration: FADE, easing: 'ease-out' });
    return;
  }
  // Turning round on the way needs nothing special: the light goes back the way it came
  if (!moving) { moving = true; stamp = -1; }
  run();
});

// Less motion can be asked for at any time
still.addEventListener('change', () => { if (still.matches && moving) settle(); });
// Development only: hold one moment on the way, for example /?depth=0.5
const held = import.meta.env.DEV && new URLSearchParams(location.search).get('depth');
if (held) at = Number(held);
place();
