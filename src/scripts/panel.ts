/** Opens the Index button out into the panel, and folds it back. */
import { leave, still } from './motion';

const root = document.documentElement;
const index = document.querySelector<HTMLButtonElement>('#index')!;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const who = panel.querySelector<HTMLElement>('.who')!;
const back = panel.querySelector<HTMLButtonElement>('.back')!;
const said = panel.querySelector<HTMLElement>('#said')!;
const appearance = panel.querySelector<HTMLButtonElement>('.appearance')!;
const views = [...panel.querySelectorAll<HTMLElement>('[data-view]')];
const parts = [...panel.querySelectorAll<HTMLElement>('[data-only]')];
const sections = [...panel.querySelectorAll<HTMLButtonElement>('[data-section]')];
let moving = false;
let view = 'work';
export const current = () => view;
const inEntry = (name: string) => name.startsWith('work-');

/** Told just before one view gives way to another, and once a view is there to be brought in. */
let swap = (_from: string, _to: string) => {};
let arrive = (_from: string | undefined, _to: string) => {};
export const onSwap = (tell: typeof swap) => { swap = tell; };
export const onArrive = (tell: typeof arrive) => { arrive = tell; };

let turn = 0;
/** Show one view inside the panel. What is there leaves first, quickly. */
export const show = async (next: string) => {
  // Pressed twice: it is already on its way
  if (panel.open && next === view) return;
  const kind = inEntry(next) ? 'entry' : next;
  const from = view;
  view = next;
  for (const button of sections) {
    // From an entry, "← Work" on the left is the way back to Work
    button.hidden = kind === 'entry' && button.dataset.section === 'work';
    if (button.dataset.section === next) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  who.hidden = kind === 'entry';
  back.hidden = kind !== 'entry';
  const leaving = views.find((element) => !element.hidden)!;
  const mine = ++turn;
  if (panel.open && from !== next) {
    swap(from, next);
    await leave(leaving);
    if (mine !== turn) return;
  }
  for (const element of views) element.hidden = element.dataset.view !== next;
  for (const element of parts) element.hidden = element.dataset.only !== kind;
  if (from === next || !panel.open) return;
  const shown = views.find((element) => element.dataset.view === next)!;
  arrive(from, next);
  // Going into an entry lands on its title, and coming back lands on the entry
  // Previous and Next keep the focus, so they can be pressed again, and the title is read out
  const stepping = kind === 'entry' && document.activeElement?.closest('[data-step]');
  said.textContent = stepping ? shown.querySelector('h2')!.getAttribute('aria-label') ?? shown.querySelector('h2')!.textContent : '';
  if (stepping) return;
  if (kind === 'entry') shown.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
  else if (inEntry(from) && next === 'work') shown.querySelector<HTMLElement>(`[data-to="${from}"]`)?.focus({ preventScroll: true });
};

/** One rectangle, stretched between the button and the panel. */
const stretch = (from: DOMRect, to: DOMRect, duration: number, easing: string) => {
  const frame = (box: DOMRect): Keyframe => ({
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    right: 'auto', bottom: 'auto', margin: '0',
  });
  return panel.animate([frame(from), frame(to)], { duration, easing, fill: 'both' });
};

const open = async () => {
  if (panel.open || moving) return;
  moving = true;
  show('work');
  const start = index.getBoundingClientRect();
  panel.classList.add('moving');
  panel.showModal();
  index.classList.add('open');
  if (!still.matches) {
    const motion = stretch(start, panel.getBoundingClientRect(), 460, 'cubic-bezier(0.3, 0, 0.1, 1)');
    await motion.finished;
    motion.cancel();
  }
  if (!panel.open) return;
  panel.classList.remove('moving');
  sections.find((button) => button.hasAttribute('aria-current'))?.focus({ preventScroll: true });
  moving = false;
  if (view === 'work') arrive(undefined, 'work');
};

const close = async () => {
  if (!panel.open || moving) return;
  moving = true;
  panel.classList.add('moving');
  let motion: Animation | undefined;
  if (!still.matches) {
    motion = stretch(panel.getBoundingClientRect(), index.getBoundingClientRect(), 340, 'cubic-bezier(0.5, 0, 0.2, 1)');
    await motion.finished;
  }
  panel.close();
  motion?.cancel();
};
// However it was closed, by close() or by the browser itself, Index comes back
panel.addEventListener('close', () => {
  panel.classList.remove('moving');
  index.classList.remove('open');
  index.focus({ preventScroll: true });
  moving = false;
});

/** Day or night, for the panel and the scene behind it. */
const label = () => { appearance.setAttribute('aria-label', root.classList.contains('night') ? 'Switch to day' : 'Switch to night'); };
appearance.addEventListener('click', () => {
  const night = root.classList.toggle('night');
  try { localStorage.setItem('appearance', night ? 'night' : 'day'); } catch {}
  label();
  document.dispatchEvent(new Event('appearance'));
});
label();

index.addEventListener('click', open);
panel.querySelector('.close')!.addEventListener('click', close);
for (const button of sections) button.addEventListener('click', () => show(button.dataset.section!));
for (const button of panel.querySelectorAll<HTMLElement>('[data-to]')) {
  button.addEventListener('click', () => show(button.dataset.to!));
}
// Escape steps back one level: from an entry to Work, then out
const stepBack = () => {
  if (moving) return;
  if (inEntry(view)) show('work');
  else close();
};
back.addEventListener('click', stepBack);
// Taken from the key itself, because browsers don't let a second Escape in a row be cancelled
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !panel.open) return;
  event.preventDefault();
  if (!event.repeat) stepBack();
});
// Other ways of asking to close, such as the back gesture on Android
panel.addEventListener('cancel', (event) => { event.preventDefault(); stepBack(); });
// Pressing the scenery around the panel closes it
const outside = (event: MouseEvent) => {
  const box = panel.getBoundingClientRect();
  return event.target === panel && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
};
let began = false;
panel.addEventListener('pointerdown', (event) => { began = outside(event); });
// The press must also have begun out there: selecting text can end anywhere
panel.addEventListener('click', (event) => { if (began && outside(event)) close(); });
