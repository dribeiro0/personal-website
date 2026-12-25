/** The Journal: choosing an entry, and remembering how far each one was read. */
import { fade, leave, rise } from './motion';
import { current } from './panel';

const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const journal = panel.querySelector<HTMLElement>('.journal')!;
const scroll = journal.querySelector<HTMLElement>('.scroll')!;
const months = journal.querySelector<HTMLElement>('.months')!;
const buttons = [...journal.querySelectorAll<HTMLButtonElement>('[data-piece]')];
const articles = [...journal.querySelectorAll<HTMLElement>('[data-article]')];
const said = panel.querySelector<HTMLElement>('#said')!;
/** Where there is only room for the contents or the entry. */
const single = matchMedia('(max-width: 899px), (max-height: 560px)');
const read = new Map<string, number>();
let archiveAt = 0;
let chosen = buttons[0].dataset.piece!;
let turn = 0;

const articleOf = (id: string) => articles.find((one) => one.dataset.article === id)!;
scroll.addEventListener('scroll', () => { if (scroll.clientHeight) read.set(chosen, scroll.scrollTop); }, { passive: true });
months.addEventListener('scroll', () => { if (months.clientHeight) archiveAt = months.scrollTop; }, { passive: true });
/** Back to where each was left, after being out of sight. */
const restore = () => { const at = read.get(chosen) ?? 0, list = archiveAt; scroll.scrollTop = at; months.scrollTop = list; };

const pick = async (id: string) => {
  const old = articleOf(chosen), mine = ++turn, changed = id !== chosen;
  chosen = id;
  for (const button of buttons) {
    if (button.dataset.piece === id) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
  if (changed && !single.matches) await leave(old);
  if (mine !== turn) return;
  const next = articleOf(id);
  for (const one of articles) one.hidden = one !== next;
  journal.dataset.page = 'article';
  restore();
  if (changed || single.matches) {
    rise([next.querySelector('h3')!], { duration: 420 });
    fade(next.querySelectorAll('.about-it, .text'), { delay: 60, step: 50, duration: 320 });
  }
  // On one page the title takes the focus. Beside the contents the focus stays, and the title is read out
  if (single.matches) next.querySelector<HTMLElement>('h3')!.focus({ preventScroll: true });
  else said.textContent = next.querySelector('h3')!.textContent;
};
for (const button of buttons) button.addEventListener('click', () => pick(button.dataset.piece!));

const contents = () => {
  journal.dataset.page = 'archive';
  restore();
  fade([months], { duration: 260 });
  buttons.find((button) => button.dataset.piece === chosen)?.focus({ preventScroll: true });
};
journal.querySelector('.contents')!.addEventListener('click', contents);
panel.addEventListener('stepback', (event) => {
  if (current() !== 'journal' || !single.matches || journal.dataset.page !== 'article') return;
  event.preventDefault();
  contents();
});

// Narrower with an entry chosen: the contents go, so whoever was in them is taken to the title
single.addEventListener('change', () => requestAnimationFrame(() => {
  if (current() !== 'journal' || !panel.open) return;
  restore();
  const lost = document.activeElement as HTMLElement | null;
  if (!lost || lost === document.body || (journal.contains(lost) && lost.offsetParent === null)) {
    if (single.matches && journal.dataset.page === 'article') articleOf(chosen).querySelector<HTMLElement>('h3')!.focus({ preventScroll: true });
    else buttons.find((button) => button.dataset.piece === chosen)?.focus({ preventScroll: true });
  }
}));

/** Brings the words in, once the surfaces are on their way. */
export const enterJournal = () => {
  restore();
  const seen = (one: Element) => (one as HTMLElement).offsetParent !== null;
  rise([...months.querySelectorAll('.line')].filter(seen), { delay: 260, step: 26, duration: 560 });
  rise([...scroll.querySelectorAll('h3')].filter(seen), { delay: 300 });
  fade([...scroll.querySelectorAll('.about-it, .text')].filter(seen), { delay: 360, step: 90, duration: 520 });
};
