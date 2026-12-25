/** The Work collection: two selectors that know nothing about each other, and four layouts. */
import { isOver, reaches } from './calendar';
import { float } from './float';
import { finish, introduce } from './intro';
import { enterJournal } from './journal';
import { createGallery } from './gallery';
import { forget, restore, row } from './keep';
import { boxOf, fade, landAll, letters, rise, still, travel, whereIs, type Box, type Trip } from './motion';
import { covered, current, onArrive, onSwap } from './panel';
import { show } from './route';
import { connect } from './selector';

const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const work = panel.querySelector<HTMLElement>('.work')!;
const stage = work.querySelector<HTMLElement>('.stage')!;
const entries = [...work.querySelectorAll<HTMLElement>('li')];
const phone = matchMedia('(max-width: 760px)');
/** Too small to scatter everything over one screen. */
const small = matchMedia('(max-width: 760px), (max-height: 560px)');
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Left and right alone. With Alt or Ctrl they belong to the browser. */
const arrow = (event: KeyboardEvent) => (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ? undefined : { ArrowRight: 1, ArrowLeft: -1 }[event.key]);
const two = (n: number) => String(n).padStart(2, '0');
work.dataset.mode = 'gallery';
const mode = () => work.dataset.mode!;
const visible = () => entries.filter((entry) => !entry.hidden);
const frameOf = (entry: Element) => entry.querySelector<HTMLElement>('.frame')!;
const viewOf = (name: string) => panel.querySelector<HTMLElement>(`[data-view="${name.startsWith('journal-') ? 'reading' : name}"]`)!;
const entryOf = (view: string) => work.querySelector<HTMLElement>(`[data-to="${view}"]`)!.closest<HTMLElement>('li')!;

const gallery = createGallery(stage, (at, total, along) => {
  work.style.setProperty('--of', String(total));
  work.style.setProperty('--along', String(along));
  work.querySelector('.at')!.textContent = two(at + 1);
  work.querySelector('.of')!.textContent = two(total);
});

row.now = gallery.place;

/** Steady pseudo-random numbers, so an entry always lands in the same place. */
const chance = (n: number, k: number) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Grid: every entry gets a cell of its own, and sits loosely inside it. */
const scatter = () => {
  const list = visible();
  const box = stage.querySelector('ol')!.getBoundingClientRect();
  const columns = small.matches ? Math.max(2, Math.floor(box.width / 230)) : Math.min(list.length, Math.ceil(Math.sqrt(list.length * 2.2)));
  const rows = Math.ceil(list.length / columns);
  stage.querySelector('ol')!.style.minHeight = small.matches ? `${rows * 190}px` : '';
  const cell = { w: box.width / columns, h: small.matches ? 190 : box.height / rows };
  list.forEach((entry, i) => {
    const id = entries.indexOf(entry) + 1;
    // Leave room below for the name
    const w = Math.min(cell.w * 0.86, 420, Math.min(cell.h - 48, 360)) * (0.8 + 0.2 * chance(id, 1));
    const h = w;
    const column = i % columns, row = Math.floor(i / columns);
    // A short last row spreads out over the full width
    const wide = box.width / (row === rows - 1 ? list.length - row * columns : columns);
    // The name may be wider than its image, and must fit too
    const room = Math.max(wide - Math.max(w, 144), 0);
    const values = { x: column * wide + room * chance(id, 2), y: row * cell.h + (cell.h - 40 - h) * chance(id, 3), w, h };
    for (const [name, value] of Object.entries(values)) entry.style.setProperty(`--${name}`, `${value}px`);
  });
};

const arrange = () => {
  if (mode() === 'grid') scatter();
  if (mode() === 'gallery') {
    const [first] = visible();
    const gap = phone.matches ? 20 : Math.min(Math.max(innerWidth * 0.05, 24), 80);
    const width = first.offsetWidth;
    gallery.set(visible(), width + gap, stage.clientWidth - parseFloat(getComputedStyle(stage).paddingLeft) * 2);
    gallery.start();
  } else gallery.stop();
  if (mode() !== 'grid') stage.querySelector('ol')!.style.minHeight = '';
};

const textOf = (entry: Element) => entry.querySelectorAll('.title, .kinds, .year, .go');
const seen = (box: Box) => { const area = boxOf(panel); return box.width > 1 && box.left < area.left + area.width && box.left + box.width > area.left && box.top < area.top + area.height && box.top + box.height > area.top; };
/** Only the entry pointed at shows its image in the timeline. */
const showsImage = (entry: HTMLElement) => mode() !== 'timeline' || (!phone.matches && entry.classList.contains('current'));

/** Images go first, the nearest before the furthest, and words come up once they have landed. */
const rearrange = (change: () => void) => {
  const before = new Map(visible().filter(showsImage).map((entry) => [entry, whereIs(frameOf(entry))]));
  landAll();
  change();
  stage.scrollTo(0, 0);
  arrange();
  // Already leaving for another view: change, but send nothing across it
  if (still.matches || current() !== 'work') return;
  const trips: (Trip & { far: number })[] = [];
  for (const entry of entries) {
    const from = before.get(entry), to = !entry.hidden && showsImage(entry) ? boxOf(frameOf(entry)) : undefined;
    const starts = from && seen(from) ? from : undefined, ends = to && seen(to) ? to : undefined;
    if (!starts && !ends) continue;
    // Something coming from or going out of sight still travels, so it needs both ends
    const start = ends && from ? from : starts, end = starts && to ? to : ends;
    trips.push({ frame: frameOf(entry), from: start, to: end, far: start && end ? Math.hypot(end.left - start.left, end.top - start.top) : 0 });
  }
  const order = trips.filter((trip) => trip.to).sort((a, b) => a.far - b.far);
  order.forEach((trip, i) => { trip.delay = i * Math.min(45, 320 / order.length); });
  travel(trips);
  const list = visible();
  if (mode() === 'timeline') rise(list.map((entry) => entry.querySelector('.title')!), { delay: 260, step: 48 });
  else list.forEach((entry, i) => rise(textOf(entry), { delay: 420 + i * 35, step: 0, duration: 480 }));
};

/** Timeline: a year is named at its first entry, and one entry at a time shows its image. */
const caption = work.querySelector<HTMLElement>('.caption')!;
const point = (entry?: HTMLElement) => {
  for (const other of entries) other.classList.toggle('current', other === entry);
  const text = entry ? `${entry.dataset.year} — ${entry.querySelector('.kinds')!.textContent}` : '';
  if (caption.textContent === text) return;
  caption.textContent = text;
  if (mode() === 'timeline') rise([caption], { duration: 520 });
};
const markYears = () => {
  let last = '';
  for (const entry of visible()) {
    entry.dataset.mark = entry.dataset.year === last ? '' : entry.dataset.year;
    last = entry.dataset.year!;
  }
  if (!visible().some((entry) => entry.classList.contains('current'))) point(visible()[0]);
};
for (const entry of entries) {
  entry.addEventListener('pointerenter', () => point(entry));
  entry.addEventListener('focusin', () => {
    point(entry);
    if (mode() === 'gallery' && entry.matches(':has(:focus-visible)')) gallery.reveal(entry);
  });
}

connect('mode', (value) => rearrange(() => { work.dataset.mode = value; }), true);
connect('category', (category) => rearrange(() => {
  for (const entry of entries) entry.hidden = category !== 'all' && !entry.dataset.in!.split(' ').includes(category);
  const shown = visible().length;
  work.querySelector('#count')!.textContent = `${shown} ${shown === 1 ? 'entry' : 'entries'}`;
  gallery.reset();
  if (row.at) { gallery.begin(row.at); row.at = undefined; }
  markYears();
}), true);
if (row.at) { gallery.begin(row.at); row.at = undefined; }
markYears();
// Only when the size really changes. Being hidden and shown again is not a change
let size = '';
new ResizeObserver(() => {
  const now = `${work.clientWidth} ${work.clientHeight}`;
  if (!work.clientWidth || now === size) return;
  const first = !size;
  size = now;
  if (!first) { landAll(); arrange(); if (covered()) gallery.pause(); }
}).observe(work);

// Arrow keys move the gallery, as long as nothing else wants them
addEventListener('keydown', (event) => {
  if (!panel.open || covered() || current() !== 'work' || mode() !== 'gallery') return;
  const by = arrow(event);
  if (by) { event.preventDefault(); gallery.move(by); }
});

/** The words of a view, in the order they should arrive. */
const speak = (view: HTMLElement, delay: number) => {
  const title = view.querySelector<HTMLElement>('h2:not(.unseen, .command)');
  if (title) rise(letters(title), { delay, step: 24 });
  rise(view.querySelectorAll('.line'), { delay: delay + 220, step: 45 });
  fade(view.querySelectorAll('.rule'), { delay: delay + 160, duration: 700 });
};

let carried: Box | undefined;
let floating = 0;
onSwap((from, to) => {
  // Left halfway, it is whole when one returns
  if (from === 'about') finish();
  clearTimeout(floating);
  float();
  // Just before the old view goes: remember where the image being opened or closed is
  const inside = [from, to].find((name) => name.startsWith('work-'));
  carried = undefined;
  if (inside && [from, to].includes('work')) {
    const box = from === 'work' ? (showsImage(entryOf(inside)) ? boxOf(frameOf(entryOf(inside))) : undefined) : boxOf(frameOf(viewOf(inside)));
    if (box && seen(box)) carried = box;
  }
  landAll();
});
// The first view after a reload is found as it was left
onArrive((from, to, there) => { arrived(from, to, there); restore(); if (from) forget(); });
const arrived = (from: string | undefined, to: string, there: boolean) => {
  if (to === 'about') introduce();
  const view = viewOf(to);
  // Once the words have come up, they lie on the water
  if (to !== 'work' && !(to.startsWith('journal') && view.dataset.view !== 'journal') && !still.matches) floating = window.setTimeout(() => {
    const lines = [...view.querySelectorAll<HTMLElement>('h2:not(.unseen, .command), .floats')].flatMap((line) => [...letters(line)]);
    float([...lines, ...view.querySelectorAll<HTMLElement>('#days li, .week li, dt, dd, .summary')]);
  }, 1250);
  if (to === 'work') {
    const back = from?.startsWith('work-') ? entryOf(from) : undefined;
    if (back && mode() === 'gallery') { arrange(); gallery.reveal(back, true); } else arrange();
    if (back) point(back);
    if (back && mode() !== 'gallery') back.scrollIntoView({ block: 'nearest' });
    if (still.matches || there) return;
    const list = visible().filter((entry) => showsImage(entry) && seen(boxOf(frameOf(entry))));
    const width = boxOf(panel).width;
    travel(list.map((entry, i) => {
      const box = boxOf(frameOf(entry));
      if (entry === back && carried) return { frame: frameOf(entry), from: carried, to: box, colour: false };
      // On first arrival the row comes in from the right
      const start = mode() === 'gallery' && !back ? { left: box.left + width * 0.35, top: box.top, width: box.width, height: box.height } : undefined;
      return { frame: frameOf(entry), from: start, to: box, delay: 40 + i * 55 };
    }), 780);
    visible().forEach((entry, i) => rise(textOf(entry), { delay: 380 + i * 40, step: 0 }));
    fade(work.querySelectorAll('.progress'), { delay: 500 });
    return;
  }
  if (to.startsWith('journal')) { enterJournal(from, to, there); return; }
  if (there) return;
  if (!to.startsWith('work-')) { speak(view, 60); fade(view.querySelectorAll('#days li, .week li'), { delay: 260, step: 9 }); return; }
  const frame = frameOf(view);
  if (from === 'work' && carried) travel([{ frame, from: carried, to: boxOf(frame), colour: true }], 820);
  else if (!still.matches) {
    // From one entry to the next, the new image is uncovered in the direction of travel
    const list = visible().map(({ firstElementChild }) => (firstElementChild as HTMLElement).dataset.to!);
    const ahead = !from || mod(list.indexOf(to) - list.indexOf(from), list.length) <= list.length / 2;
    frame.animate([{ clipPath: ahead ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 760, easing: 'cubic-bezier(0.22, 0.7, 0.12, 1)', fill: 'backwards' });
    frame.firstElementChild?.animate([{ transform: `translateX(${ahead ? 8 : -8}%) scale(1.08)` }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(0.22, 0.7, 0.12, 1)', fill: 'backwards' });
  }
  speak(view, from === 'work' ? 360 : 180);
};

// Behind the résumé the row waits where it was, without drifting on
document.addEventListener('covered', () => gallery.pause());
document.addEventListener('uncovered', () => { if (current() === 'work') gallery.resume(); });

// From an entry, Previous and Next follow the category being shown, and go round
const turn = (by: number) => {
  const list = visible().map((entry) => entry.querySelector<HTMLElement>('[data-to]')!.dataset.to!);
  // An entry outside the chosen category: from there one enters the list at its nearer end
  const here = list.indexOf(current());
  // In place of this one, so that Back leads out and not through every entry
  show(list[mod(here < 0 ? (by > 0 ? 0 : -1) : here + by, list.length)], { replace: true });
};
for (const button of panel.querySelectorAll<HTMLElement>('[data-step]')) button.addEventListener('click', () => turn(Number(button.dataset.step)));
addEventListener('keydown', (event) => {
  if (!panel.open || covered() || !current().startsWith('work-')) return;
  const by = arrow(event);
  if (by) { event.preventDefault(); turn(by); }
});

// About: this month
const today = new Date();
const first = new Date(today.getFullYear(), today.getMonth(), 1).getDay() + 1;
const length = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
const days = panel.querySelector<HTMLElement>('#days')!;
panel.querySelector('#month')!.textContent = today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
days.style.setProperty('--first', String(first));
days.replaceChildren(...Array.from({ length }, (_, i) => {
  const day = document.createElement('li');
  day.textContent = String(i + 1);
  if (i + 1 === today.getDate()) day.setAttribute('aria-current', 'date');
  return day;
}));
const events = [...panel.querySelectorAll<HTMLElement>('.events li')];
for (const event of events) {
  const { start, end, zone } = event.dataset as { start: string; end: string; zone: string };
  event.hidden = isOver(end, zone, today);
  if (!event.hidden) for (const day of reaches(start, end, today.getFullYear(), today.getMonth())) (days.children[day - 1] as HTMLElement).dataset.busy = '';
}
if (events.length) panel.querySelector<HTMLElement>('.about .note')!.hidden = events.some((event) => !event.hidden);

// Development only: compare with the earlier wording, /?replay&words=before
if (import.meta.env.DEV && new URLSearchParams(location.search).get('words') === 'before') {
  const { before } = await import('../data/words');
  const enter = document.querySelector('#enter'), open = document.querySelector('#index')!;
  if (enter) { enter.firstElementChild!.textContent = before.enter; enter.setAttribute('aria-label', before.enterLabel); }
  open.textContent = before.open; open.setAttribute('aria-label', before.openLabel); open.classList.add('before');
}
