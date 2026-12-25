/** Opens the button out into the panel, moves between its sections, and folds it back. */
import { covers, halves, reshape, whole, type Rect } from './form';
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
let phase: 'closed' | 'opening' | 'open' | 'closing' = 'closed';
/** What opens first. */
const FIRST = 'about';
let view = FIRST;
export const current = () => view;
const inEntry = (name: string) => name.startsWith('work-');

/** Told just before one view gives way to another, and once a view is there to be brought in. */
let swap = (_from: string, _to: string) => {};
let arrive = (_from: string | undefined, _to: string) => {};
export const onSwap = (tell: typeof swap) => { swap = tell; };
export const onArrive = (tell: typeof arrive) => { arrive = tell; };

/** Room for more than one shape. Below this every section fills the same card. */
const roomy = matchMedia('(min-width: 900px) and (min-height: 561px)');
type Form = 'wide' | 'about' | 'pages';
const formOf = (kind: string): Form => (!roomy.matches ? 'wide' : kind === 'journal' ? 'pages' : kind === 'about' ? 'about' : 'wide');
const header = panel.querySelector<HTMLElement>('header')!;
const place = (element: Element): Rect => {
  const box = element.getBoundingClientRect(), base = panel.getBoundingClientRect();
  return { x: box.left - base.left, y: box.top - base.top, w: box.width, h: box.height };
};
/** The surfaces a form is made of, read from where the styles put things. */
const surfaces = (form: Form): [Rect, Rect] => {
  const all = whole();
  if (form === 'pages') {
    const page = place(panel.querySelector('.reader')!);
    const top = place(header).y;
    return [place(panel.querySelector('.archive')!), { ...page, y: top, h: all.h - top }];
  }
  if (form === 'about') {
    const { marginLeft, marginTop } = getComputedStyle(header), x = parseFloat(marginLeft), y = parseFloat(marginTop);
    return halves({ x, y, w: all.w - x * 2, h: all.h - y * 2 });
  }
  return halves(all);
};
/** The edge that something could rest on, once a shape has settled. */
const settled = (form?: Form) => document.dispatchEvent(new CustomEvent('ledge', { detail: form === 'pages' ? header.getBoundingClientRect() : undefined }));

/** Milliseconds for a change of shape, and for opening and closing. */
const CHANGE = 780;
const OPEN = 520;
const CLOSE = 360;

const kindOf = (name: string) => (inEntry(name) ? 'entry' : name);
const point = (name: string) => {
  for (const button of sections) {
    if (button.dataset.section === name) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
};
/** Puts a view and everything that belongs to it in place, at once. */
const lay = (name: string) => {
  const kind = kindOf(name);
  // From an entry, "← Work" on the left is the way back to Work
  for (const button of sections) button.hidden = kind === 'entry' && button.dataset.section === 'work';
  who.hidden = kind === 'entry';
  back.hidden = kind !== 'entry';
  for (const element of views) element.hidden = element.dataset.view !== name;
  for (const element of parts) element.hidden = element.dataset.only !== kind;
  panel.dataset.form = formOf(kind);
};
/** What every section shares glides from its old place to its new one. */
const shared = [who, header.querySelector('nav')!, panel.querySelector('.resume')!] as HTMLElement[];
const glide = (before: DOMRect[]) => shared.forEach((element, i) => {
  const after = element.getBoundingClientRect(), from = before[i];
  if (!from.width || !after.width) return;
  // The controls hold on to their right-hand end, the name to its left
  const dx = element === who ? from.left - after.left : from.right - after.right, dy = from.top - after.top;
  if (Math.abs(dx) + Math.abs(dy) > 1) element.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: CHANGE, easing: 'cubic-bezier(0.45, 0.05, 0.15, 1)' });
});

let turn = 0;
/** Show one view inside the panel. What is there leaves first, quickly. */
export const show = async (next: string) => {
  // Pressed twice: it is already on its way
  if (!panel.open || phase === 'closing' || next === view) return;
  const from = view, kind = kindOf(next);
  view = next;
  point(next);
  const mine = ++turn;
  swap(from, next);
  settled();
  await Promise.all([...views, ...parts].filter((element) => !element.hidden && !(element.dataset.only && element.dataset.only === kind)).map(leave));
  if (mine !== turn || !panel.open) return;
  const before = shared.map((element) => element.getBoundingClientRect()), was = panel.dataset.form;
  lay(next);
  const form = panel.dataset.form as Form;
  if (form !== was) {
    if (!still.matches) glide(before);
    reshape(surfaces(form), CHANGE).then((done) => { if (done && mine === turn) settled(form); });
  }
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

const open = async () => {
  if (panel.open) return;
  phase = 'opening';
  const mine = ++turn;
  view = FIRST;
  point(view);
  lay(view);
  panel.classList.add('moving');
  panel.showModal();
  index.classList.add('open');
  const form = panel.dataset.form as Form;
  await reshape(surfaces(form), OPEN, { from: halves(place(index)), tide: 0 });
  // Closed again before it was open
  if (phase !== 'opening') return;
  panel.classList.remove('moving');
  sections.find((button) => button.hasAttribute('aria-current'))?.focus({ preventScroll: true });
  phase = 'open';
  if (mine !== turn) return;
  // The window may have changed meanwhile
  refit();
  arrive(undefined, view);
};

const close = async () => {
  if (!panel.open || phase === 'closing') return;
  phase = 'closing';
  // Whatever was on its way in no longer is
  turn++;
  settled();
  panel.classList.add('moving');
  await reshape(halves(place(index)), CLOSE, { tide: 0 });
  panel.close();
};
/** The window changed: the same view, in whatever shape there is room for now. */
const refit = () => {
  if (phase !== 'open') return;
  lay(view);
  const form = panel.dataset.form as Form;
  reshape(surfaces(form));
  settled(form);
};
addEventListener('resize', refit);
document.fonts.ready.then(refit);
// However it was closed, by close() or by the browser itself, Index comes back
panel.addEventListener('close', () => {
  panel.classList.remove('moving');
  index.classList.remove('open');
  index.focus({ preventScroll: true });
  phase = 'closed';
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
  if (phase === 'closing') return;
  // A section may have a step of its own to take back first
  if (!panel.dispatchEvent(new CustomEvent('stepback', { cancelable: true }))) return;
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
const outside = (event: MouseEvent) => event.target === panel && !covers(event.clientX, event.clientY);
let began = false;
panel.addEventListener('pointerdown', (event) => { began = outside(event); });
// The press must also have begun out there: selecting text can end anywhere
panel.addEventListener('click', (event) => { if (began && outside(event)) close(); });
