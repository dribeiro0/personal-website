/** The few movements everything in the panel is made of. */
export const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Images travel on this: quick away, long arrival. */
const TRAVEL = 'cubic-bezier(0.22, 0.7, 0.12, 1)';
const SETTLE = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';

/** Lines or letters come up from behind their own lower edge, one after another. */
export const rise = (parts: Iterable<Element>, { delay = 0, step = 40, duration = 620 } = {}) => {
  if (still.matches) return;
  [...parts].forEach((part, i) => part.animate(
    [{ transform: 'translateY(100%)', clipPath: 'inset(0 -10% 100% -10%)' }, { transform: 'none', clipPath: 'inset(0 -10% 0 -10%)' }],
    { delay: delay + i * step, duration, easing: TRAVEL, fill: 'backwards' },
  ));
};

export const fade = (parts: Iterable<Element>, { delay = 0, step = 0, duration = 420 } = {}) => {
  if (still.matches) return;
  [...parts].forEach((part, i) => part.animate([{ opacity: 0 }, {}], { delay: delay + i * step, duration, easing: SETTLE, fill: 'backwards' }));
};

/** Leaving is quicker than arriving. */
export const leave = async (part: Element) => {
  if (still.matches) return;
  const motion = part.animate([{}, { opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
  await motion.finished.catch(() => {});
  // Cancelled a moment later, once the element is hidden
  requestAnimationFrame(() => motion.cancel());
};

/** Splits a heading or a line into letters that can move, and keeps it whole for screen readers. */
export const letters = (heading: HTMLElement) => {
  if (!heading.dataset.split) {
    const text = heading.textContent!.trim();
    heading.dataset.split = 'true';
    // A label is only allowed on a heading. Anything else keeps a copy that is read out instead
    const spoken = document.createElement('span');
    if (/^H\d$/.test(heading.tagName)) heading.setAttribute('aria-label', text);
    else { spoken.className = 'unseen'; spoken.textContent = text; }
    heading.replaceChildren(...(spoken.textContent ? [spoken] : []), ...text.split(' ').flatMap((word, i) => {
      const box = document.createElement('span');
      box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'display:inline-block;white-space:nowrap';
      for (const letter of word) {
        const span = document.createElement('span');
        span.style.display = 'inline-block';
        span.textContent = letter;
        box.append(span);
      }
      return i ? [' ', box] : [box];
    }));
  }
  return heading.querySelectorAll<HTMLElement>('span > span');
};

export interface Box { left: number; top: number; width: number; height: number }
export interface Trip { frame: HTMLElement; from?: Box; to?: Box; delay?: number; colour?: boolean }

const layer = document.querySelector<HTMLElement>('#travel')!;
const travelling = new Map<HTMLElement, { ghost: HTMLElement; motion: Animation }>();
export const boxOf = (element: Element): Box => element.getBoundingClientRect();
/** Where an image is right now, including halfway through a trip. */
export const whereIs = (frame: HTMLElement) => boxOf(travelling.get(frame)?.ghost ?? frame);

const land = (frame: HTMLElement) => {
  const trip = travelling.get(frame);
  if (!trip) return;
  travelling.delete(frame);
  trip.motion.cancel();
  trip.ghost.remove();
  frame.style.visibility = '';
};
export const landAll = () => { for (const frame of [...travelling.keys()]) land(frame); };

/**
 * Sends images from one box to another. A stand-in makes the trip, so the picture is cropped
 * afresh on the way and never squashed. Without a start it grows into place, and without an
 * end it shrinks away.
 */
export const travel = (trips: Trip[], duration = 720) => {
  landAll();
  if (still.matches) return;
  const base = layer.getBoundingClientRect();
  for (const { frame, from, to, delay = 0, colour } of trips) {
    const ghost = frame.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('id');
    ghost.style.cssText = 'position:absolute;margin:0;visibility:visible;opacity:1';
    const small = (box: Box) => ({ left: box.left + box.width * 0.2, top: box.top + box.height * 0.2, width: box.width * 0.6, height: box.height * 0.6 });
    const key = (box: Box, opacity: number): Keyframe => ({ left: `${box.left - base.left}px`, top: `${box.top - base.top}px`, width: `${box.width}px`, height: `${box.height}px`, opacity });
    const start = from ? key(from, 1) : key(small(to!), 0);
    const end = to ? key(to, 1) : key(small(from!), 0);
    layer.append(ghost);
    if (to) frame.style.visibility = 'hidden';
    const motion = ghost.animate([start, end], { delay, duration: to ? duration : 260, easing: TRAVEL, fill: 'both' });
    if (colour !== undefined) ghost.querySelector('img')?.animate([{ filter: `grayscale(${colour ? 1 : 0})` }, { filter: `grayscale(${colour ? 0 : 1})` }], { delay, duration, fill: 'both' });
    travelling.set(frame, { ghost, motion });
    motion.onfinish = () => { if (travelling.get(frame)?.motion === motion) land(frame); };
  }
};
