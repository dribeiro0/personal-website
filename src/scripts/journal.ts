/** The Journal: the catalog and its topics, the page being read, and how far each piece was read. */
import { fade, leave, rise, still } from './motion';
import { connect } from './selector';

const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const catalog = panel.querySelector<HTMLElement>('[data-view="journal"]')!;
/** Missing where the Journal is not open yet: then there is only the catalog's place, saying so. */
const reader = panel.querySelector<HTMLElement>('[data-view="reading"]');
const said = panel.querySelector<HTMLElement>('#said')!;
const scroll = reader?.querySelector<HTMLElement>('.scroll');
const months = reader?.querySelector<HTMLElement>('.months');
const links = [...reader?.querySelectorAll<HTMLElement>('[data-piece]') ?? []];
const articles = [...reader?.querySelectorAll<HTMLElement>('[data-article]') ?? []];
const read = new Map<string, number>();
let archiveAt = 0;
let chosen = '';
let turn = 0;

scroll?.addEventListener('scroll', () => { if (scroll.clientHeight) read.set(chosen, scroll.scrollTop); }, { passive: true });
months?.addEventListener('scroll', () => { if (months.clientHeight) archiveAt = months.scrollTop; }, { passive: true });
/** Back to where each was left, after being out of sight. */
const restore = () => { if (!scroll || !months) return; const at = read.get(chosen) ?? 0, list = archiveAt; scroll.scrollTop = at; months.scrollTop = list; };

const seen = (one: Element) => (one as HTMLElement).offsetParent !== null;
/** Puts one piece on the page. */
const turnTo = async (id: string, within: boolean, there: boolean) => {
  const old = articles.find((one) => !one.hidden), next = articles.find((one) => one.dataset.article === id)!, mine = ++turn;
  chosen = id;
  for (const link of links) {
    if (link.dataset.piece === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (within && old && old !== next) { await leave(old); if (mine !== turn) return; }
  for (const one of articles) one.hidden = one !== next;
  restore();
  const title = next.querySelector<HTMLElement>('h3')!;
  if (within) {
    rise([title], { duration: 420 });
    fade(next.querySelectorAll('.about-it, .text'), { delay: 60, step: 50, duration: 320 });
    // Chosen in the contents: the focus stays there, and the title is read out
    said.textContent = title.textContent;
  } else {
    if (!there) {
      rise([...months!.querySelectorAll('.line')].filter(seen), { delay: 260, step: 26, duration: 560 });
      rise([title], { delay: 300 });
      fade(next.querySelectorAll('.about-it, .text'), { delay: 360, step: 90, duration: 520 });
    }
    title.focus({ preventScroll: true });
  }
};

/** Milliseconds: until the light is back, for each key, and until the shell answers. */
const LIGHT = 750, KEY = 85, ANSWER = 1000;
const shell = catalog.querySelector<HTMLElement>('.shell');
const typed = shell?.querySelector<HTMLElement>('.typed'), rest = shell?.querySelector<HTMLElement>('.rest');
const command = typed?.textContent ?? '';
let typing = 0;
const upTo = (n: number) => { typed!.textContent = command.slice(0, n); rest!.textContent = command.slice(n); };
/** The command is typed, and a moment later the shell answers. */
const type = (there: boolean) => {
  clearTimeout(typing);
  if (still.matches) { upTo(command.length); delete shell!.dataset.line; return; }
  shell!.dataset.line = '1';
  upTo(0);
  let n = 0;
  const key = () => {
    upTo(++n);
    // Hands are not even, and rest a little between words
    typing = window.setTimeout(n < command.length ? key : () => { delete shell!.dataset.line; }, n < command.length ? KEY * (0.7 + Math.random() * 0.6) + (command[n] === ' ' ? 90 : 0) : ANSWER);
  };
  typing = window.setTimeout(key, there ? LIGHT : 300);
};

/** Brings the words in, once the surfaces are on their way. */
export const enterJournal = (from: string | undefined, to: string, there: boolean) => {
  if (to !== 'journal') { turnTo(to.replace('journal-', ''), Boolean(from?.startsWith('journal-') && links.some(seen)), there); return; }
  if (shell) { type(there); return; }
  if (still.matches || there) return;
  rise([...catalog.querySelectorAll('.line')].filter(seen), { delay: 380, step: 24, duration: 560 });
  fade(catalog.querySelectorAll('.soft'), { delay: 520, duration: 600 });
};

// Topics hide rows of the catalog, and the months left without any
const count = catalog.querySelector<HTMLElement>('#pieces');
connect('topic', (topic) => {
  const rows = [...catalog.querySelectorAll<HTMLElement>('[data-topics]')];
  for (const row of rows) row.hidden = topic !== 'all' && !row.dataset.topics!.split(' ').includes(topic);
  for (const month of catalog.querySelectorAll<HTMLElement>('.month')) month.hidden = !month.querySelector('[data-topics]:not([hidden])');
  const shown = rows.filter((row) => !row.hidden).length;
  count!.textContent = shown ? `${shown} ${shown === 1 ? 'piece' : 'pieces'}` : 'Nothing here yet';
  count!.classList.toggle('unseen', shown > 0);
  fade(rows.filter((row) => !row.hidden), { step: 18, duration: 260 });
});
