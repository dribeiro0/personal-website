/**
 * The gallery's row. It is moved by a spring rather than by scrolling, so wheel, drag, touch,
 * arrow keys and focus all feel the same, it always comes to rest on an entry, and a long row
 * goes round for ever.
 */
import { onFlow, paused } from './flow';
import { still } from './motion';

/** How briskly the row follows. Critically damped, so it never overshoots. */
const PULL = 7;
/** Left alone this long, in milliseconds, a row that goes round begins to drift, at so many pixels a second. */
const ALONE = 4000;
const DRIFT = 26;
const hovers = matchMedia('(hover: hover)');
const low = matchMedia('(max-height: 560px)');
const mod = (a: number, n: number) => ((a % n) + n) % n;

export const createGallery = (stage: HTMLElement, onMove: (at: number, total: number, along: number) => void) => {
  let items: HTMLElement[] = [];
  let step = 1, span = 1, active = false;
  let at = 0, to = 0, speed = 0, last = 0, frame = 0;
  let drifting = false, drift = 0, alone = 0;

  const loops = () => items.length * step > span + step;
  /** A row too short to go round stops when its last entry is fully in view. */
  const end = () => Math.max(0, items.length - (span + step * 0.2) / step);
  const clamp = (value: number) => (loops() ? value : Math.min(Math.max(value, 0), end()));

  const place = () => {
    const n = items.length;
    if (!n) return;
    items.forEach((item, i) => {
      // Going round: whatever leaves on the left waits on the right
      const slot = loops() ? mod(i - at + 1, n) - 1 : i - at;
      item.style.translate = `${(slot * step).toFixed(2)}px 0`;
    });
    // The images are painted elsewhere, by water.ts, which sleeps until it is told
    stage.dispatchEvent(new Event('moved', { bubbles: true }));
    const here = loops() ? mod(at, n) : at;
    const along = loops() ? here / n : end() ? here / end() * (1 - 1 / n) : 0;
    onMove(mod(Math.round(along * n), n), n, along);
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min((now - last) / 1000, 0.032);
    last = now;
    // Out of sight it waits, and pointing at an entry or tabbing to one holds it still
    if (!stage.clientWidth) [drifting, drift] = [false, 0];
    drift += ((drifting && !held() ? 1 : 0) - drift) * Math.min(dt * 1.6, 1);
    if (drift < 0.001) drift = 0;
    to += drift * DRIFT / step * dt;
    speed += (PULL * PULL * (to - at) - 2 * PULL * speed) * dt;
    at += speed * dt;
    if (drifting || drift) run();
    else if (Math.abs(to - at) < 0.0005 && Math.abs(speed) < 0.001) [at, speed] = [to, 0];
    else run();
    place();
  };
  const held = () => Boolean(hold) || Boolean(stage.querySelector(hovers.matches ? 'li a:is(:hover, :focus-visible)' : 'li a:focus-visible'));
  /** Someone did something: stop drifting, and start waiting again. */
  const touched = () => {
    drifting = false;
    drift = 0;
    clearTimeout(alone);
    if (active && !still.matches && !paused() && loops()) alone = window.setTimeout(() => { drifting = true; last = performance.now(); run(); }, ALONE);
  };
  const run = () => {
    if (!active || frame) return;
    if (still.matches) { [at, speed] = [to, 0]; place(); return; }
    if (!speed) last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  onFlow(touched);
  const go = (value: number) => { touched(); to = clamp(value); run(); };

  /** Bring one entry to the front by the shorter way round. */
  const reveal = (item: HTMLElement, now = false) => {
    const i = items.indexOf(item), n = items.length;
    if (i < 0) return;
    let target = i;
    if (loops()) { const away = mod(i - Math.round(to), n); target = Math.round(to) + (away > n / 2 ? away - n : away); }
    if (now) { at = to = clamp(target); speed = 0; if (active) place(); } else go(target);
  };

  // A turn of the wheel moves at least one entry, and more when pushed further
  let rest = 0, idle = 0;
  stage.addEventListener('wheel', (event) => {
    // With Ctrl it is the browser's zoom
    if (!active || event.ctrlKey) return;
    // On a very low screen the whole card scrolls, and the wheel belongs to that
    if (low.matches && Math.abs(event.deltaY) > Math.abs(event.deltaX)) return;
    event.preventDefault();
    const by = (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * (event.deltaMode === 1 ? 32 : 1);
    if (!idle) rest = Math.round(to);
    go(to + by / Math.max(step, 240));
    clearTimeout(idle);
    idle = window.setTimeout(() => {
      idle = 0;
      const moved = to - rest;
      go(Math.abs(moved) > 0.08 && Math.abs(moved) < 0.5 ? rest + Math.sign(moved) : Math.round(to));
    }, 110);
  }, { passive: false });

  // Drag or swipe, with a throw. A press that hardly moves is still a click
  let hold: { id: number; x: number; to: number; trail: [number, number][]; moved: boolean } | undefined;
  stage.addEventListener('pointerdown', (event) => {
    if (!active || event.button) return;
    touched();
    hold = { id: event.pointerId, x: event.clientX, to, trail: [[event.timeStamp, event.clientX]], moved: false };
  });
  stage.addEventListener('pointermove', (event) => {
    if (!hold || event.pointerId !== hold.id) return;
    // Let go somewhere else
    if (!event.buttons) { release(); return; }
    const dx = event.clientX - hold.x;
    if (!hold.moved && Math.abs(dx) < 6) return;
    if (!hold.moved) { hold.moved = true; stage.setPointerCapture(hold.id); stage.classList.add('held'); }
    hold.trail.push([event.timeStamp, event.clientX]);
    if (hold.trail.length > 6) hold.trail.shift();
    // A little further than the hand, so a short drag still gets somewhere
    go(hold.to - dx * 1.4 / step);
  });
  const release = () => {
    if (!hold) return;
    const { trail, moved } = hold;
    hold = undefined;
    stage.classList.remove('held');
    if (!moved) return;
    const [t0, x0] = trail[0], [t1, x1] = trail.at(-1)!;
    const throwBy = t1 > t0 && performance.now() - t1 < 80 ? (x0 - x1) / (t1 - t0) * 320 / step : 0;
    go(Math.round(to + throwBy));
    // The click that ends a drag is not a choice
    stage.addEventListener('click', (event) => { event.stopPropagation(); event.preventDefault(); }, { capture: true, once: true });
    setTimeout(() => stage.dispatchEvent(new MouseEvent('click', { cancelable: true })), 0);
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  return {
    /** Called whenever the row's entries or size change. */
    set(entries: HTMLElement[], itemStep: number, width: number) { [items, step, span] = [entries, itemStep, width]; at = to = clamp(Math.round(to)); speed = 0; if (active) place(); },
    start() { active = true; place(); touched(); },
    stop() { active = false; touched(); cancelAnimationFrame(frame); [frame, speed, at] = [0, 0, to]; for (const item of stage.querySelectorAll<HTMLElement>('li')) item.style.translate = ''; },
    /** Out of sight for a while: the row stays as it is, and starts waiting afresh on return. */
    pause() { drifting = false; drift = 0; clearTimeout(alone); },
    resume() { touched(); },
    reset() { at = to = speed = 0; },
    place: () => Math.round(to),
    begin(value: number) { at = to = value; },
    move(by: number) { go(Math.round(to) + by); },
    reveal,
  };
};
