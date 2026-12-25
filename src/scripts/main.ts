import { createBirds } from './birds';
import { createScene, type Moment } from './scene';
import { horizonOnPage } from './shaders';

/** Seconds from the press until the words appear, and until the dark has gone. */
const ARRIVED = 1.45;
const SETTLED = 1.95;
/** Sky and sea are redrawn this often once at rest; the birds move on every frame. */
const SLOW_FRAME = 1000 / 20;
/** Seconds of night before the algae begin to glow, and how long they take to wake. */
const ALGAE_AFTER = 2.4;
const ALGAE_WAKE = 4;

const root = document.documentElement;
const page = document.querySelector<HTMLElement>('#page')!;
const entrance = document.querySelector<HTMLElement>('#entrance')!;
const enter = document.querySelector<HTMLButtonElement>('#enter')!;
const index = document.querySelector<HTMLElement>('#index')!;
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const view = createScene(canvas);
const birds = createBirds();

const closed = () => root.classList.contains('closed');
const dark = () => (root.classList.contains('night') ? 1 : 0);
const now: Moment = { time: 0, clock: 0, wait: 0, notice: 0, night: dark(), algae: 0 };
let nightFor = 0;
let flying = false;
let noticed = false;
let last = 0;
let frame = 0;
let renewed = 0;

const rest = () => {
  [now.time, now.clock, flying] = [SETTLED, Math.max(now.clock, SETTLED), false];
  if (still.matches) now.algae = dark();
};

/** The dark has gone and the page is there. */
const land = () => {
  try { sessionStorage.setItem('entered', '1'); } catch {}
  const wasClosed = closed();
  root.classList.remove('closed', 'flying');
  page.inert = false;
  entrance.remove();
  if (wasClosed) index.focus({ preventScroll: true });
};

const tick = (stamp: number) => {
  frame = 0;
  const step = Math.min(stamp - last, 100) / 1000;
  last = stamp;
  if (flying || now.time > 0) now.clock += step;
  else {
    now.wait += step;
    now.notice += ((noticed ? 1 : 0) - now.notice) * Math.min(step * 7, 1);
  }
  // Night falls, or lifts, over about a second
  now.night += Math.sign(dark() - now.night) * Math.min(Math.abs(dark() - now.night), step / 0.9);
  nightFor = dark() && !flying && now.time > 0 ? nightFor + step : 0;
  now.algae = Math.min(1, Math.max(0, now.algae + (nightFor > ALGAE_AFTER ? step / ALGAE_WAKE : dark() ? 0 : -step / 0.6)));
  if (flying) {
    now.time += step;
    if (now.time >= ARRIVED && closed()) land();
    if (now.time >= SETTLED) rest();
  }
  // Until the press the sea is out of sight, so there is nothing there to redraw
  const renew = flying || (now.time > 0 && stamp - renewed >= SLOW_FRAME - 4);
  if (renew) renewed = stamp;
  view!.draw(now, renew, birds.step(now.clock, step));
  if (flying || (!still.matches && !document.hidden)) request();
};
const request = () => { if (view && !frame) frame = requestAnimationFrame(tick); };
const redraw = () => { last = performance.now(); view?.draw(now); request(); };

const settle = () => { rest(); land(); redraw(); };
const release = () => {
  if (flying || now.time > 0) return;
  if (!view || still.matches) {
    // For people who prefer stillness: a plain fade
    settle();
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
    return;
  }
  root.classList.add('flying');
  flying = true;
  last = performance.now();
  request();
};

const place = () => root.style.setProperty('--horizon', `${horizonOnPage(innerWidth, innerHeight) * 100}%`);
const notice = (on: boolean) => () => { noticed = on; };

if (!closed()) rest();
if (!view) { rest(); land(); }
if (closed()) page.inert = true;
place();
entrance.addEventListener('click', release);
enter.addEventListener('pointerenter', notice(true));
enter.addEventListener('pointerleave', notice(false));
enter.addEventListener('focus', notice(true));
enter.addEventListener('blur', notice(false));
// The press that runs the entrance must not also press Index, which takes focus meanwhile
let held = false;
addEventListener('keydown', (event) => {
  if (held && event.repeat) event.preventDefault();
  if (!closed()) return;
  if (event.key === 'Escape') settle();
  // It reads like a command, so the Enter key runs it
  if (event.key === 'Enter') {
    event.preventDefault();
    held = true;
    release();
  }
});
addEventListener('keyup', () => { held = false; });
addEventListener('resize', () => { place(); view?.resize(); redraw(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); request(); });
still.addEventListener('change', redraw);
document.addEventListener('appearance', () => { if (still.matches) { now.night = now.algae = dark(); redraw(); } });

// Development only: hold one moment, for example /?replay&at=0.4
const at = import.meta.env.DEV && new URLSearchParams(location.search).get('at');
if (at) {
  root.classList.add('flying');
  now.time = now.clock = Number(at);
  view?.draw(now);
} else {
  redraw();
}
