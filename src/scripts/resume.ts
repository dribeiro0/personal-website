/** The résumé: a document card over whatever is open. Fetching it, showing it, and leaving it. */
import { CHANGE, createForm, halves } from './form';
import { leave as fadeOut, still } from './motion';
import { standing } from './panel';
import { restore } from './keep';
import { leaveResume, onRoute } from './route';

const card = document.querySelector<HTMLDialogElement>('#resume')!;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const body = card.querySelector<HTMLElement>('.card')!;
const form = createForm(card.querySelector<HTMLElement>('.cut')!, card.querySelector<SVGPathElement>('.edge path')!);
const paper = card.querySelector<HTMLElement>('.paper')!;
const pages = card.querySelector<HTMLElement>('.pages')!;
const note = card.querySelector<HTMLElement>('.note')!;
const save = card.querySelector<HTMLAnchorElement>('.save')!;
const file = card.dataset.file!;

type State = 'waiting' | 'shown' | 'embedded' | 'missing' | 'failed';
const say = (state: State, words = '') => { card.dataset.state = state; note.textContent = words; save.hidden = state === 'missing'; };

let loading: Promise<void> | undefined;
/** Fetches the document once. After a failure the next visit tries again. */
const load = () => (loading ??= (async () => {
  say('waiting', 'Loading');
  let bytes: ArrayBuffer;
  try {
    const answer = await fetch(file);
    if (answer.status === 404) throw 'missing';
    if (!answer.ok) throw 'failed';
    bytes = await answer.arrayBuffer();
    // Some servers answer a missing file with a page
    if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes('%PDF-')) throw 'missing';
  } catch (reason) {
    if (reason === 'missing') say('missing', 'The résumé is not here yet.');
    else say('failed', 'The résumé could not be loaded. The download may still work.');
    loading = undefined;
    return;
  }
  try {
    const { show } = await import('./document');
    await show(bytes, paper, pages, (ratio) => card.style.setProperty('--ratio', String(ratio)));
    say('shown');
    if (card.open) restore();
  } catch (reason) {
    if (import.meta.env.DEV) console.error(reason);
    pages.replaceChildren();
    // Too old for our own page: the browser's viewer, where it has one
    if (navigator.pdfViewerEnabled) {
      const viewer = document.createElement('iframe');
      viewer.src = `${file}#toolbar=0&navpanes=0&view=FitH`;
      viewer.title = 'Résumé';
      pages.append(viewer);
      say('embedded');
    } else say('failed', 'This browser cannot show the résumé here. You can still download it.');
  }
})());

/** Milliseconds the words of the card under it have to leave, as between any two sections. */
const WORDS = 90;
/** Going back is quicker than coming, so the words under it are not kept waiting. */
const BACK = 560;
let from: HTMLElement | undefined;
let wanted = false, turn = 0, readTo = 0;
paper.addEventListener('scroll', () => { if (paper.clientHeight) readTo = paper.scrollTop; }, { passive: true });

/** The card grows out of the one that is open, as Work grows out of About. Where none is, it is simply there. */
const open = async () => {
  if (wanted) return;
  wanted = true;
  const mine = ++turn, halfway = 'moving' in card.dataset, start = standing();
  if (!card.matches(':modal')) {
    // Written into its own page as open, for visitors without scripts
    card.removeAttribute('open');
    from = document.activeElement as HTMLElement ?? undefined;
    if (start && !still.matches) card.dataset.moving = 'waiting';
    card.showModal();
    paper.scrollTop = readTo;
  }
  card.dataset.quiet = '';
  paper.focus({ preventScroll: true });
  document.dispatchEvent(new Event('covered'));
  if (!start || still.matches) {
    panel.classList.add('covered');
    if (!still.matches) body.animate([{ opacity: 0 }, {}], { duration: 240, easing: 'ease-out' });
    return;
  }
  panel.classList.add('moving');
  if (!halfway) await new Promise((done) => setTimeout(done, WORDS));
  if (mine !== turn) return;
  card.dataset.moving = '';
  panel.classList.add('covered');
  const { left: x, top: y, width: w, height: h } = body.getBoundingClientRect();
  body.animate([{ opacity: 0 }, {}], { delay: CHANGE * 0.42, duration: 320, easing: 'ease-out', fill: 'backwards' });
  await form.reshape(halves({ x, y, w, h }), CHANGE, halfway ? {} : { from: start });
  if (mine === turn) delete card.dataset.moving;
};
const close = async () => {
  if (!wanted) return;
  wanted = false;
  note_(false);
  const mine = ++turn, end = standing();
  if (end && !still.matches) {
    const halfway = 'moving' in card.dataset, { left: x, top: y, width: w, height: h } = body.getBoundingClientRect();
    if (card.dataset.moving !== 'waiting') {
      if (!halfway) form.reshape(halves({ x, y, w, h }));
      card.dataset.moving = '';
      fadeOut(body).then(() => { if (mine === turn) body.style.opacity = '0'; });
      await form.reshape(end, BACK);
      body.style.opacity = '';
      if (mine !== turn) return;
    }
  }
  card.close();
  delete card.dataset.moving;
  panel.classList.remove('covered', 'moving');
  document.dispatchEvent(new Event('uncovered'));
  // What cannot be seen cannot take the focus
  const back = [from, panel.querySelector<HTMLElement>('[aria-current]'), document.querySelector<HTMLElement>('#index')].find((one) => one && one !== document.body && one.getClientRects().length && one.checkVisibility({ visibilityProperty: true }));
  from = undefined;
  back?.focus({ preventScroll: true });
};
onRoute((now) => { if (now.resume) { open(); load(); } else close(); });
// Closed by the browser itself. The news comes a moment late: it may already be open again
card.addEventListener('close', () => { if (wanted && !card.open) { card.showModal(); leaveResume(); } });

card.querySelector('.leave')!.addEventListener('click', leaveResume);
card.addEventListener('cancel', (event) => { event.preventDefault(); leaveResume(); });
addEventListener('keydown', (event) => {
  // Focus lands on the document so that keys scroll it. Its ring waits for someone who moves by keyboard
  if (event.key === 'Tab') delete card.dataset.quiet;
  if (event.key !== 'Escape' || !card.open) return;
  event.preventDefault();
  // One step only: the panel under it must not hear the same key
  event.stopImmediatePropagation();
  if (event.repeat) return;
  if (noted()) { note_(false); if (more.contains(document.activeElement)) asked.focus({ preventScroll: true }); } else leaveResume();
}, true);
// The small note beside the download
const asked = card.querySelector<HTMLButtonElement>('.about-it')!, more = card.querySelector<HTMLElement>('.more')!;
const noted = () => asked.getAttribute('aria-expanded') === 'true';
const note_ = (on: boolean) => asked.setAttribute('aria-expanded', String(on));
asked.addEventListener('click', () => note_(!noted()));
// A press anywhere else only closes the note
let closing = false;
card.addEventListener('pointerdown', (event) => { closing = noted() && !more.contains(event.target as Node) && !asked.contains(event.target as Node); if (closing) note_(false); }, true);
// Or when the keyboard moves on past it, either way
for (const part of [more, asked]) part.addEventListener('focusout', (event) => { const next = (event as FocusEvent).relatedTarget as Node | null; if (next && !more.contains(next) && next !== asked) note_(false); });

// Pressing the scenery around it, when the press also began there
let began = false;
card.addEventListener('pointerdown', (event) => { began = event.target === card; });
card.addEventListener('click', (event) => { if (began && !closing && event.target === card) leaveResume(); });

// Pointed at or reached by keyboard: a head start
for (const link of document.querySelectorAll('a[data-resume]')) for (const kind of ['pointerenter', 'focus']) link.addEventListener(kind, () => { load(); }, { once: true });
// And once the panel has been open and quiet for a moment, it is there before anyone asks
let soon = false;
// Not where data or patience may be short: there it is fetched when it is asked for
const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
const thrifty = matchMedia('(pointer: coarse)').matches || line?.saveData || !['4g', undefined].includes(line?.effectiveType);
onRoute((now) => {
  if (!now.view || soon || thrifty) return;
  soon = true;
  setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => { load(); }), 1200);
});

// A narrow screen, or a browser zoomed far in, shows the page small. Pressing twice brings it closer, and twice again returns
let tapped = { time: 0, x: 0, y: 0 };
paper.addEventListener('pointerup', (event) => {
  if (event.button) return;
  const again = event.timeStamp - tapped.time < 320 && Math.hypot(event.clientX - tapped.x, event.clientY - tapped.y) < 30;
  tapped = { time: again ? 0 : event.timeStamp, x: event.clientX, y: event.clientY };
  if (!again || card.dataset.state !== 'shown') return;
  closer(!paper.classList.contains('near'), event.clientX, event.clientY);
});
/** The place under the finger stays where it is. */
const closer = (near: boolean, left: number, top: number) => {
  const box = pages.getBoundingClientRect(), x = (left - box.left) / box.width, y = (top - box.top) / box.height;
  paper.classList.toggle('near', near);
  const now = pages.getBoundingClientRect(), frame = paper.getBoundingClientRect();
  paper.scrollTo(x * now.width - (left - frame.left), y * now.height - (top - frame.top));
};
// The same with + and -
addEventListener('keydown', (event) => {
  if (!card.open || card.dataset.state !== 'shown' || event.ctrlKey || event.metaKey || event.altKey || !['+', '=', '-'].includes(event.key)) return;
  const { left, top } = paper.getBoundingClientRect();
  closer(event.key !== '-', left, top);
});
