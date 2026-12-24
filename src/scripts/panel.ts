/** Opens the Index button out into the panel, and folds it back. */
const root = document.documentElement;
const index = document.querySelector<HTMLButtonElement>('#index')!;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const who = panel.querySelector<HTMLElement>('.who')!;
const back = panel.querySelector<HTMLButtonElement>('.back')!;
const appearance = panel.querySelector<HTMLButtonElement>('.appearance')!;
const views = [...panel.querySelectorAll<HTMLElement>('[data-view]')];
const still = matchMedia('(prefers-reduced-motion: reduce)');
let moving = false;

/**
 * The panel is solid while anything changes. Only once the index is still can its areas
 * open onto the sea.
 */
let settling = 0;
const settle = () => {
  clearTimeout(settling);
  panel.classList.remove('settled');
  settling = window.setTimeout(() => { if (panel.open && !moving && back.hidden) panel.classList.add('settled'); }, 220);
};

/** Show one view inside the panel. */
const show = (view: string) => {
  const from = views.find((element) => !element.hidden)?.dataset.view;
  for (const element of views) element.hidden = element.dataset.view !== view;
  const home = view === 'index';
  who.hidden = !home;
  back.hidden = home;
  // Land on the title going in, and on the area you came from going back
  if (home) panel.querySelector<HTMLElement>(`nav [data-to="${from}"]`)?.focus();
  else panel.querySelector<HTMLElement>(`#title-${view}`)?.focus();
  settle();
  const shown = views.find((element) => element.dataset.view === view)!;
  if (panel.open && !still.matches) shown.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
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
  show('index');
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
  panel.querySelector<HTMLElement>('nav button')?.focus({ preventScroll: true });
  moving = false;
  settle();
};

const close = async () => {
  if (!panel.open || moving) return;
  moving = true;
  panel.classList.remove('settled');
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
  panel.classList.remove('moving', 'settled');
  index.classList.remove('open');
  index.focus({ preventScroll: true });
  moving = false;
});

/** Day or night, for the panel and the scene behind it. */
const label = () => { appearance.textContent = root.classList.contains('night') ? 'Day' : 'Night'; };
appearance.addEventListener('click', () => {
  const night = root.classList.toggle('night');
  try { localStorage.setItem('appearance', night ? 'night' : 'day'); } catch {}
  label();
  document.dispatchEvent(new Event('appearance'));
});
label();

index.addEventListener('click', open);
panel.querySelector('.close')!.addEventListener('click', close);
for (const button of panel.querySelectorAll<HTMLElement>('[data-to]')) {
  button.addEventListener('click', () => show(button.dataset.to!));
}
// Escape steps back one level: from a section to the index, then out
const stepBack = () => {
  if (moving) return;
  if (back.hidden) close();
  else show('index');
};
// Taken from the key itself, because browsers don't let a second Escape in a row be cancelled
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !panel.open) return;
  event.preventDefault();
  if (!event.repeat) stepBack();
});
// Other ways of asking to close, such as the back gesture on Android
panel.addEventListener('cancel', (event) => { event.preventDefault(); stepBack(); });
// Pressing the scenery around the panel closes it
panel.addEventListener('click', (event) => {
  if (event.target !== panel) return;
  const box = panel.getBoundingClientRect();
  const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  if (!inside) close();
});

export {};
