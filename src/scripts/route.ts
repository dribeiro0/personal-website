/**
 * The address says what is open, always. Every link inside the site goes through here, and so do
 * Back and Forward. panel.ts and resume.ts follow. See architecture.md, "Addresses".
 */
export interface Place { /** The section or entry in the panel, or nothing for only the ocean. */ view?: string; resume: boolean }

const root = document.documentElement;
/** The private preview of the Journal lives under an address of its own. Otherwise empty. */
const BASE = root.dataset.base ?? '';
const HOME = `${BASE}/`;
const NAME = document.querySelector('h1')!.textContent!;

const read = (path: string): Place => {
  const [section = '', one] = path.slice(BASE.length).split('/').filter(Boolean);
  if (section === 'resume') return { resume: true };
  return { view: section ? (one ? `${section}-${one}` : section) : undefined, resume: false };
};
export const addressOf = (view?: string) => (view ? `${BASE}/${view.replace('-', '/')}` : HOME);
const same = (a: string, b: string) => a.replace(/\/$/, '') === b.replace(/\/$/, '');
const titled = ({ view, resume }: Place) => {
  const title = resume ? 'Résumé' : view && document.querySelector<HTMLElement>(`[data-title][data-at="${view}"]`)?.dataset.title;
  return title ? `${title} · ${NAME}` : NAME;
};

type Listener = (now: Place, before?: Place) => void;
const listeners: Listener[] = [];
export const onRoute = (listener: Listener) => { listeners.push(listener); };

let place: Place | undefined;
const follow = (path: string) => {
  const before = place, next = read(path);
  // The résumé opens over whatever was there, which stays as it is
  if (next.resume) next.view = before?.view;
  if (before && before.view === next.view && before.resume === next.resume) return;
  place = next;
  document.title = titled(next);
  for (const listener of listeners) listener(next, before);
};

/** On its way back, and waiting for the browser to agree. A second press must not go back twice. */
let leaving = false, queued: (() => void) | undefined;

/** Goes to an address of this site. Where that is the step before this one, it is a step back. */
const visit = (path: string, { replace = false } = {}) => {
  if (leaving) { queued = () => visit(path, { replace }); follow(path); return; }
  if (same(path, location.pathname)) return;
  const from = history.state?.from as string | undefined;
  if (from !== undefined && same(from, path) && !replace) { leaving = true; history.back(); }
  else if (replace) history.replaceState(history.state, '', path);
  else history.pushState({ from: location.pathname }, '', path);
  follow(path);
};
export const show = (view?: string, how?: { replace?: boolean }) => visit(addressOf(view), how);
/** Out of the résumé, to where one was. After a reload the history still knows. */
export const leaveResume = () => { if (place?.resume) visit(history.state?.from ?? addressOf(place.view)); };

addEventListener('popstate', () => {
  leaving = false;
  const next = queued;
  queued = undefined;
  if (next) next(); else follow(location.pathname);
});

document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="/"]:not([download], [target])');
  // Opened in a tab of its own, it is a page like any other
  if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  visit(link.pathname, { replace: 'replace' in link.dataset });
});

/** Called once everything that follows the address is listening. */
export const start = () => follow(location.pathname);
