/**
 * The introduction in About, as a command and its output: the heading is typed, a moment passes as if
 * Enter had been pressed, the text is there, and the last line is typed. Once in a session. The whole
 * text is in the page from the beginning and keeps its place. What is not typed yet is only see-through,
 * so nothing shifts, and a screen reader never waits.
 */
import { still } from './motion';
import { covered } from './panel';

/** Milliseconds. */
const HEADING = 820, ENTER = 250, OUTPUT = 130, BETWEEN = 160, CLOSING = 1000, CURSOR = 200;
const KEY = 'introduced';

const intro = document.querySelector<HTMLElement>('.intro')!;
const [heading, closing] = ['.command', '.closing .words'].map((one) => intro.querySelector<HTMLElement>(one)!);
const output = [...intro.querySelectorAll<HTMLElement>('.output')];
const texts = new Map([heading, closing].map((line) => [line, line.textContent!.trim()]));

/** Which run this is. Whatever belongs to an earlier one stops at its next step. */
let run = 0;
const wait = (time: number) => new Promise((done) => setTimeout(done, time));

/** Shows the first letters of a line, and the cursor after them. */
const upTo = (line: HTMLElement, count: number) => {
  const text = texts.get(line)!, [done, cursor, rest] = ['done', 'cursor', 'rest'].map((name) => { const part = document.createElement('span'); part.className = name; return part; });
  done.textContent = text.slice(0, count);
  rest.textContent = text.slice(count);
  line.replaceChildren(done, cursor, rest);
};
const plain = (line: HTMLElement) => { line.textContent = texts.get(line)!; };

const type = (line: HTMLElement, duration: number, mine: number) => new Promise<boolean>((done) => {
  const total = texts.get(line)!.length;
  let began = 0, before = 0;
  const step = (now: number) => {
    if (mine !== run) { done(false); return; }
    began ||= now;
    const count = Math.min(Math.floor((now - began) / duration * total) + 1, total);
    if (count !== before) upTo(line, before = count);
    if (count === total) done(true); else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

/** Everything there and at rest, whatever was going on. */
export const finish = () => {
  run++;
  delete intro.dataset.typing;
  plain(heading);
  plain(closing);
};

export const introduce = async () => {
  finish();
  let seen = true;
  try { seen = sessionStorage.getItem(KEY) === '1'; sessionStorage.setItem(KEY, '1'); } catch {}
  if (seen || still.matches || covered()) return;
  const mine = run;
  intro.dataset.typing = '0';
  upTo(heading, 0);
  if (!await type(heading, HEADING, mine)) return;
  await wait(ENTER);
  if (mine !== run) return;
  plain(heading);
  for (const [i, part] of output.entries()) {
    intro.dataset.typing = String(i + 1);
    // The next one waits until this one is really there, also where frames are slow
    await Promise.all([part.animate([{ opacity: 0 }, {}], { duration: OUTPUT, easing: 'ease-out' }).finished.catch(() => {}), wait(BETWEEN)]);
    if (mine !== run) return;
  }
  upTo(closing, 0);
  intro.dataset.typing = 'closing';
  if (!await type(closing, CLOSING, mine)) return;
  await closing.querySelector('.cursor')!.animate([{}, { opacity: 0 }], { duration: CURSOR, fill: 'forwards' }).finished.catch(() => {});
  if (mine === run) finish();
};
still.addEventListener('change', () => { if (still.matches) finish(); });
// Behind the résumé nobody sees it, and on return it is simply there
document.addEventListener('covered', finish);
