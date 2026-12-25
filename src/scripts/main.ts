import { crossing, depth, isBelow, move, onDepth } from './depth';
import { onFlow, paused } from './flow';
import { still } from './motion';
import { onRoute } from './route';
import { openScene } from './far';
import type { Moment } from './scene';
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
const plain = document.querySelector<HTMLElement>('#plain')!;
/** Nothing yet, until the page itself has been painted. Null where this browser cannot draw it. */
let view: ReturnType<typeof openScene> | undefined;
root.classList.add('early');

const closed = () => root.classList.contains('closed');
const dark = () => (root.classList.contains('night') ? 1 : 0);
const now: Moment = { time: 0, clock: 0, wait: 0, notice: 0, night: dark(), algae: 0, depth: depth() };
let nightFor = 0;
let flying = false;
let noticed = false;
let last = 0;
let frame = 0;
let renewed = 0;
let warmed = false;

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
  if (wasClosed && !document.querySelector('dialog[open]')) index.focus({ preventScroll: true });
};

/** The first picture is there. Below, the plain colours lie over it and fade, so it is never black in between. */
const appear = () => {
  root.classList.remove('early');
  if (!isBelow() || still.matches) return;
  root.classList.add('coming');
  plain.animate([{}, { opacity: 0 }], { duration: 500, easing: 'ease-out' }).finished.finally(() => root.classList.remove('coming'));
};
/** The graphics card is not ready yet. Should it never be, plain gradients take over. */
const preparing = () => {
  const state = view?.ready(isBelow());
  // Whoever changes sides before the other water is ready sees its plain colours meanwhile
  if (!view || state === 'waiting') { root.classList.add('early'); return true; }
  if (state === 'bad') { view = null; root.classList.add('plain', 'lost'); settle(); return true; }
  if (root.classList.contains('early')) { appear(); ready(); document.dispatchEvent(new Event('drawn')); }
  return false;
};
const tick = (stamp: number) => {
  frame = 0;
  // Time begins when there is something to see
  if (preparing()) { last = stamp; request(); return; }
  const step = Math.min(stamp - last, 100) / 1000;
  last = stamp;
  // Paused, time only passes for the entrance somebody pressed for
  const flows = !paused();
  if (flying || (now.time > 0 && flows)) now.clock += step;
  else if (!now.time) {
    if (flows) now.wait += step;
    now.notice += ((noticed ? 1 : 0) - now.notice) * Math.min(step * 7, 1);
  }
  // Night falls, or lifts, over about a second
  now.night += Math.sign(dark() - now.night) * Math.min(Math.abs(dark() - now.night), step / 0.9);
  nightFor = dark() && !flying && now.time > 0 ? nightFor + (flows ? step : 0) : 0;
  now.algae = Math.min(1, Math.max(0, now.algae + (nightFor > ALGAE_AFTER ? (flows ? step / ALGAE_WAKE : 0) : dark() ? 0 : -step / 0.6)));
  if (flying) {
    now.time += step;
    if (now.time >= ARRIVED && closed()) land();
    if (now.time >= SETTLED) rest();
  }
  // Until the press the sea is out of sight, so there is nothing there to redraw
  now.depth = move(stamp);
  const renew = flying || (now.time > 0 && (!flows || stamp - renewed >= SLOW_FRAME - 4));
  if (renew) renewed = stamp;
  view!.draw(now, renew, flows ? step : 0);
  // Paused, it goes on only until what somebody asked for is done
  const asked = crossing() || now.night !== dark() || (!dark() && now.algae > 0) || Math.abs((noticed ? 1 : 0) - now.notice) > 0.01;
  if (flying || (!still.matches && !document.hidden && (flows || asked))) request();
};
const request = () => { if (view !== null && !frame) frame = requestAnimationFrame(tick); };
const redraw = () => { last = performance.now(); now.depth = depth(); view?.draw(now); request(); };

const settle = () => { rest(); land(); redraw(); };
const release = () => {
  if (flying || now.time > 0) return;
  if (view === null || still.matches) {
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
const notice = (on: boolean) => () => { noticed = on; request(); };

if (!closed()) rest();
if (closed()) page.inert = true;
place();
entrance.addEventListener('click', release);
enter.addEventListener('pointerenter', notice(true));
enter.addEventListener('pointerleave', notice(false));
enter.addEventListener('focus', notice(true));
enter.addEventListener('blur', notice(false));
const pressed = (window as { pressed?: string }).pressed;
if (closed() && pressed) { if (pressed === 'Escape') setTimeout(() => settle()); else setTimeout(release); }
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

// The water below. Where it cannot be drawn, a plain gradient takes its place
const ready = () => { if (view !== undefined) root.classList.toggle('plain', !view || view.failed()); };
onDepth((step) => { if (step === 'cross') ready(); redraw(); });
/** Compiling keeps the graphics card busy, and it is needed for the page too. So the page goes first. */
const side = () => (isBelow() ? 'below' : 'above');
const begin = () => {
  view = openScene(canvas, side());
  if (!view) { root.classList.remove('early'); ready(); if (closed()) settle(); document.dispatchEvent(new Event('drawn')); }
};
let begun = false;
const once = () => { if (!begun) { begun = true; begin(); } };
try { new PerformanceObserver((seen) => { if (seen.getEntriesByName('first-contentful-paint').length) once(); }).observe({ type: 'paint', buffered: true }); } catch {}
// Some browsers don't say, and a tab in the background paints later. Too early would only freeze a browser that is starting
setTimeout(once, 3000);
// An address other than the ocean's own needs no entrance
onRoute((now_) => { if (closed() && (now_.view || now_.resume)) settle(); });
// The browser can take the graphics away, and give them back. Meanwhile plain gradients stand in
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); cancelAnimationFrame(frame); frame = 0; view = null; root.classList.add('plain', 'lost'); if (closed()) settle(); });
canvas.addEventListener('webglcontextrestored', () => { view = openScene(canvas, side()); if (!view) return; root.classList.remove('lost'); root.classList.add('early'); redraw(); });
// The graphics card is asked to get ready while nothing else is going on
onRoute((now_) => {
  if (!now_.view || warmed) return;
  warmed = true;
  setTimeout(() => { view?.prepare(); document.fonts.load('1em "IBM Plex Serif"').catch(() => {}); }, 700);
  const heat = () => { if (!depth() && view?.warm(now) === false) setTimeout(heat, 400); };
  setTimeout(heat, 2400);
});
document.addEventListener('appearance', () => { if (still.matches) now.night = now.algae = dark(); if (still.matches || paused()) redraw(); });
onFlow(redraw);

// Development only: hold one moment, for example /?replay&at=0.4
const at = import.meta.env.DEV && new URLSearchParams(location.search).get('at');
if (at) {
  root.classList.add('flying');
  now.time = now.clock = Number(at);
  const hold = () => { if (!view || view.ready() === 'waiting') setTimeout(hold, 50); else { root.classList.remove('early'); view?.draw(now); } };
  hold();
} else {
  redraw();
}
