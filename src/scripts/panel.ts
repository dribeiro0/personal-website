/**
 * The panel: opens out of the `ls` button, moves between its sections, and folds back. It follows
 * the address, see route.ts. The Journal is below the water: going there or back, one view gives
 * way to the other in the dark, see depth.ts.
 */
import { CHANGE, createForm, halves, type Rect } from './form';
import { cross, isBelow } from './depth';
import { fade, leave, still } from './motion';
import { addressOf, onRoute, show as go } from './route';

const root = document.documentElement;
const index = document.querySelector<HTMLAnchorElement>('#index')!;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const resume = document.querySelector<HTMLDialogElement>('#resume')!;
const { covers, reshape, whole } = createForm(panel, panel.querySelector<SVGPathElement>('#edge path')!);
const who = panel.querySelector<HTMLElement>('.who')!;
const back = panel.querySelector<HTMLAnchorElement>('.back')!;
const said = panel.querySelector<HTMLElement>('#said')!;
const appearances = [...panel.querySelectorAll<HTMLButtonElement>('.appearance')];
const rise = panel.querySelector<HTMLAnchorElement>('.rise')!;
const views = [...panel.querySelectorAll<HTMLElement>('[data-view]')];
const parts = [...panel.querySelectorAll<HTMLElement>('[data-only]')];
const sections = [...panel.querySelectorAll<HTMLAnchorElement>('[data-section]')];
let phase: 'closed' | 'opening' | 'open' | 'closing' = 'closed';
/** What is asked for, and what is laid out. They differ while one gives way to the other. */
let view = '', laid = '';
/** The last view above the water. */
let surface = 'about';
/** Whether the last press was by mouse or finger. Safari would else draw a ring where nobody asked for one. */
let pointed = false;
addEventListener('pointerdown', () => { pointed = true; }, true);
addEventListener('keydown', () => { pointed = false; }, true);
export const current = () => view;
/** Whether the résumé lies over the panel. The panel waits as it is, and takes no keys. */
export const covered = () => resume.matches(':modal');
const inEntry = (name: string) => name.startsWith('work-');
const inJournal = (name: string) => name.startsWith('journal');
/** Many entries of the Journal share one view, the reader. Everything else has its own. */
const kindOf = (name: string) => (inEntry(name) ? 'entry' : name.startsWith('journal-') ? 'reading' : name);
const viewOf = (name: string) => views.find((element) => element.dataset.view === (kindOf(name) === 'reading' ? 'reading' : name));
/** An address may name something that is not here, or not public. Its section is. */
const known = (name: string) => [name, name.split('-')[0]].find((one) => panel.querySelector(`[data-at="${one}"]`));
// What was kept becomes a link, so only a place that is here counts
try { const kept = sessionStorage.getItem('surface'); if (kept && !inJournal(kept) && views.some((element) => element.dataset.view === kept)) surface = kept; } catch {}

/** Told just before one view gives way to another, and once a view is there to be brought in. */
let swap = (_from: string, _to: string) => {};
/** `there`: it is found in its place as the light comes back, so nothing may still be on its way in. */
let arrive = (_from: string | undefined, _to: string, _there: boolean) => {};
export const onSwap = (tell: typeof swap) => { swap = tell; };
export const onArrive = (tell: typeof arrive) => { arrive = tell; };

/** Room for more than one shape. Below this every section fills the same card. */
const roomy = matchMedia('(min-width: 900px) and (min-height: 561px)');
/** One wide sheet, one smaller sheet whose place the styles set, or two. */
type Form = 'wide' | 'sheet' | 'pages';
const formOf = (kind: string): Form => (!roomy.matches || kind === 'work' || kind === 'entry' ? 'wide' : kind === 'reading' ? 'pages' : 'sheet');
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
  if (form === 'sheet') {
    const { marginLeft, marginTop } = getComputedStyle(header), x = parseFloat(marginLeft), y = parseFloat(marginTop);
    return halves({ x, y, w: all.w - x * 2, h: all.h - y * 2 });
  }
  return halves(all);
};
/** The surfaces as they lie on the screen, for the résumé to grow out of and go back into. None when they are out of sight, or below. */
export const standing = (): [Rect, Rect] | undefined => {
  if (phase !== 'open' || !panel.open || inJournal(view)) return;
  const { left, top } = panel.getBoundingClientRect();
  return surfaces(panel.dataset.form as Form).map((one) => ({ ...one, x: one.x + left, y: one.y + top })) as [Rect, Rect];
};

/** Milliseconds for opening and closing. */
const OPEN = 520;
const CLOSE = 360;

/** Marks where one is. In an entry the section is still the way back, so it can be pressed. */
const point = (name: string) => {
  for (const button of sections) {
    const here = button.dataset.section === name.split('-')[0];
    if (here) button.setAttribute('aria-current', button.dataset.section === name ? 'page' : 'true');
    else button.removeAttribute('aria-current');
  }
};
/** Puts a view and everything that belongs to it in place, at once. */
const lay = (name: string) => {
  const kind = kindOf(name), shown = viewOf(name);
  // Where the whole card scrolls, a new view begins at its top
  if (name !== laid) panel.scrollTop = 0;
  laid = name;
  // From an entry, "← Work" on the left is the way back to Work
  for (const button of sections) button.hidden = kind === 'entry' && button.dataset.section === 'work';
  who.hidden = kind === 'entry';
  back.hidden = kind !== 'entry';
  for (const element of views) element.hidden = element !== shown;
  for (const element of parts) element.hidden = element.dataset.only !== kind;
  panel.dataset.form = formOf(kind);
  panel.dataset.kind = kind;
  // The way up leads to where one came from
  if (!inJournal(name)) { surface = name; try { sessionStorage.setItem('surface', name); } catch {} }
  rise.href = addressOf(surface);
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
/** Where the focus goes with a new view. */
const attend = (from: string, next: string) => {
  const shown = viewOf(next)!, kind = kindOf(next);
  // Previous and Next keep the focus, so they can be pressed again, and the title is read out
  const stepping = kind === 'entry' && document.activeElement?.closest('[data-step]');
  said.textContent = stepping ? shown.querySelector('h2')!.getAttribute('aria-label') ?? shown.querySelector('h2')!.textContent : '';
  if (stepping || covered()) return;
  if (kind === 'entry') shown.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
  // Coming back lands on the entry one was in
  else if (from.startsWith(`${next}-`)) shown.querySelector<HTMLElement>(`[data-to="${from}"]`)?.focus({ preventScroll: true });
  else if (inJournal(next) && isBelow() && !inJournal(from)) rise.focus({ preventScroll: true });
  // What was pressed may be gone
  else if (!document.activeElement?.getClientRects().length || document.activeElement === document.body || document.activeElement === panel) sections.find((button) => button.hasAttribute('aria-current'))?.focus({ preventScroll: true });
};
/** Show one view inside the panel. What is there leaves first, quickly. */
const change = async (next: string) => {
  // Pressed twice: it is already on its way
  if (next === view) return;
  const from = view, kind = kindOf(next), down = inJournal(next);
  view = next;
  point(next);
  const mine = ++turn;
  swap(from, next);
  if (isBelow() !== down) {
    // In the other water. They change places in the dark
    if (!await cross(down) || mine !== turn || !panel.open) return;
    lay(next);
    reshape(surfaces(panel.dataset.form as Form));
    arrive(from, next, true);
    attend(from, next);
    return;
  }
  cross(down);
  // Turned round before the dark: it never left
  if (laid === next) { arrive(from, next, true); return; }
  // From one piece of writing to another only the page changes
  if (kind === 'reading' && kindOf(laid) === 'reading') { laid = next; arrive(from, next, false); return; }
  await Promise.all([...views, ...parts].filter((element) => !element.hidden && !(element.dataset.only && element.dataset.only === kind)).map(leave));
  if (mine !== turn || !panel.open) return;
  const before = shared.map((element) => element.getBoundingClientRect()), was = panel.dataset.form, wasKind = panel.dataset.kind;
  lay(next);
  const form = panel.dataset.form as Form;
  if (form !== was || (form === 'sheet' && kind !== wasKind)) {
    if (!still.matches) glide(before);
    reshape(surfaces(form), CHANGE);
  }
  arrive(from, next, false);
  attend(from, next);
};

/** From the ocean. Out of the button, or for someone who came straight here, simply there. */
const open = async (next: string, straight: boolean) => {
  phase = 'opening';
  const mine = ++turn;
  view = next;
  point(view);
  const down = inJournal(next), dark = isBelow() !== down;
  if (!await cross(down) || mine !== turn) return;
  lay(view);
  // Written into the page as open, for visitors without scripts
  panel.removeAttribute('open');
  const grow = !straight && !dark && !down;
  if (grow) panel.classList.add('moving');
  panel.showModal();
  index.classList.add('open');
  const form = panel.dataset.form as Form;
  if (grow) await reshape(surfaces(form), OPEN, { from: halves(place(index)), tide: 0 });
  else { reshape(surfaces(form)); if (!down) fade([panel], { duration: 320 }); }
  // Closed again before it was open
  if (phase !== 'opening') return;
  panel.classList.remove('moving');
  (straight ? viewOf(view)!.querySelector<HTMLElement>('h2') : sections.find((button) => button.hasAttribute('aria-current')))?.focus({ preventScroll: true, ...(pointed && { focusVisible: false }) } as FocusOptions);
  phase = 'open';
  if (mine !== turn) return;
  // The window may have changed meanwhile
  refit();
  arrive(undefined, view, down);
};

const close = async () => {
  if (phase === 'closed' || phase === 'closing') return;
  // Whatever was on its way in no longer is
  const mine = ++turn;
  if (!panel.open) { phase = 'closed'; cross(false); return; }
  phase = 'closing';
  if (isBelow()) { await cross(false); if (mine === turn) panel.close(); return; }
  cross(false);
  panel.classList.add('moving');
  await reshape(halves(place(index)), CLOSE, { tide: 0 });
  panel.close();
};
/** The window changed: the same view, in whatever shape there is room for now. */
const refit = () => {
  if (phase !== 'open') return;
  lay(laid);
  reshape(surfaces(panel.dataset.form as Form));
};
addEventListener('resize', refit);
document.fonts.ready.then(refit);

/** What the address asks for. Asked for during the way out, it waits until that is done. */
let wanted: string | undefined;
const follow = (straight = false) => {
  if (phase === 'closing') return;
  if (!wanted) close();
  else if (phase === 'closed' || !panel.open) open(wanted, straight);
  else change(wanted);
};
onRoute((now, before) => {
  // Over the ocean alone, or over a section: either way the panel stays as it is
  if (now.resume) return;
  wanted = now.view && known(now.view);
  follow(!before);
});
// However it was closed, by close() or by the browser itself, `ls` comes back
panel.addEventListener('close', () => {
  const ours = phase === 'closing';
  panel.classList.remove('moving');
  index.classList.remove('open');
  phase = 'closed';
  view = laid = '';
  cross(false);
  // Asked for something else meanwhile. Otherwise the browser closed it, and the address follows
  if (wanted) { if (ours) follow(); else go(); }
  if (!covered() && !wanted) index.focus({ preventScroll: true });
});

/** Day or night, for the panel and the scene behind it. */
const label = () => { for (const one of appearances) one.setAttribute('aria-label', root.classList.contains('night') ? 'Switch to day' : 'Switch to night'); };
for (const one of appearances) one.addEventListener('click', () => {
  const night = root.classList.toggle('night');
  try { localStorage.setItem('appearance', night ? 'night' : 'day'); } catch {}
  label();
  document.dispatchEvent(new Event('appearance'));
});
label();

panel.querySelector('.close')!.addEventListener('click', () => go());
// Escape steps back one level: from an entry to its section, from the Journal up, then out
const stepBack = () => { if (phase === 'open') go({ entry: 'work', reading: 'journal', journal: surface }[kindOf(view)]); };
// Taken from the key itself, because browsers don't let a second Escape in a row be cancelled
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !panel.open || covered()) return;
  event.preventDefault();
  if (!event.repeat) stepBack();
});
// Other ways of asking to close, such as the back gesture on Android
panel.addEventListener('cancel', (event) => { event.preventDefault(); stepBack(); });
// Pressing the scenery around the panel leaves it
const outside = (event: MouseEvent) => event.target === panel && !covers(event.clientX, event.clientY);
let began = false;
panel.addEventListener('pointerdown', (event) => { began = outside(event); });
// The press must also have begun out there: selecting text can end anywhere
panel.addEventListener('click', (event) => { if (began && outside(event)) go(inJournal(view) ? surface : undefined); });
