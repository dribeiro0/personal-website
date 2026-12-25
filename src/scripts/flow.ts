/**
 * Whether the scenery, and all else that moves by itself, moves. Whatever somebody asks for, such as opening a page, diving or
 * the change to night, still happens. Kept for the next visit. With reduced motion nothing moves by itself, and the control is gone.
 */
import { still } from './motion';

const KEY = 'flow';
const root = document.documentElement;
const button = document.querySelector<HTMLButtonElement>('#flow')!;
/** The one that lies on top first. */
const cards = ['#resume', '#panel'].map((name) => document.querySelector<HTMLDialogElement>(name)!);
let stopped = false;
try { stopped = localStorage.getItem(KEY) === 'paused'; } catch {}
/** The card leaves no room for the control. Then nothing moves by itself either. */
let crowded = false;

/** Nothing may move by itself now. */
export const paused = () => stopped || crowded;
const tell = () => document.dispatchEvent(new Event('flow'));
export const onFlow = (listener: () => void) => document.addEventListener('flow', listener);

const label = () => {
  root.classList.toggle('paused', stopped);
  const words = stopped ? 'Play background motion' : 'Pause background motion';
  button.setAttribute('aria-label', words);
  button.title = words;
};
button.addEventListener('click', () => {
  stopped = !stopped;
  try { localStorage.setItem(KEY, stopped ? 'paused' : 'moving'); } catch {}
  label();
  tell();
});

/** What is behind an open dialog cannot be pressed, so the control goes along into the one on top. */
const layered = typeof button.showPopover === 'function';
const place = () => {
  const top = cards.find((card) => card.matches(':modal')) ?? document.body;
  button.hidden = still.matches || root.classList.contains('closed') || (!layered && top !== document.body);
  if (layered && !button.hidden && (button.parentElement !== top || !button.matches(':popover-open'))) {
    const focused = document.activeElement === button;
    top.append(button);
    button.showPopover();
    if (focused) button.focus({ preventScroll: true });
  }
  measure();
};
const measure = () => {
  const was = crowded, card = button.parentElement, full = card === document.body || button.hidden ? undefined : (card!.querySelector('.card') ?? card)!.getBoundingClientRect(), own = button.getBoundingClientRect();
  // The sign itself has to be free of the card. Its target may reach a little over the card's empty edge
  crowded = Boolean(full && full.right > own.left + 14 && full.bottom > own.top + 14);
  button.toggleAttribute('data-away', crowded);
  if (crowded !== was) tell();
};
new MutationObserver(place).observe(root, { attributes: true, attributeFilter: ['class'] });
for (const card of cards) {
  new MutationObserver(place).observe(card, { attributes: true, attributeFilter: ['open'] });
  new ResizeObserver(measure).observe(card.querySelector('.card') ?? card);
}
still.addEventListener('change', () => { place(); tell(); });
addEventListener('resize', measure);
label();
place();
