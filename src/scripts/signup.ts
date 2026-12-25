/**
 * The sign-up below the Journal's first words. Nothing of Cloudflare's is loaded until someone starts to
 * type, and the rest of the site never waits for any of it. See docs/newsletter.md.
 */
import { still } from './motion';
import { ACTION, ADDRESS, siteKeyFor, type Source } from '../../workers/newsletter/src/shared';

interface Turnstile { render(place: HTMLElement, options: Record<string, unknown>): string | undefined; remove(id: string): void }
declare global { interface Window { turnstile?: Turnstile } }

const box = document.querySelector<HTMLElement>('.signup')!;
const form = box.querySelector('form')!, input = box.querySelector('input')!, button = box.querySelector('button')!;
const check = box.querySelector<HTMLElement>('.check')!, told = box.querySelector<HTMLElement>('.told')!, note = box.querySelector<HTMLElement>('.note')!, lead = box.querySelector<HTMLElement>('.lead')!;
const key = siteKeyFor(location.hostname);
const source: Source = 'journal';
/** Milliseconds: for Cloudflare to look without asking anything, and for our own answer. */
const LOOK = 20_000, ANSWER = 20_000;

/** Each message comes in calmly, also when it takes another's place. */
const say = (words: string) => {
  if (told.textContent === words) return;
  told.textContent = words;
  if (words && !still.matches) told.animate([{ opacity: 0, transform: 'translateY(0.3rem)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'ease-out' });
};
const AGAIN = 'That did not work. Please try again in a moment.', BLOCKED = 'The check that keeps robots out could not be loaded. A content blocker may be in the way.';

/** Loaded once. After a failure, because of a blocker or a bad line, the next try asks again. */
let loading: Promise<Turnstile> | undefined;
const load = () => loading ??= new Promise<Turnstile>((done, fail) => {
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => (window.turnstile ? done(window.turnstile) : script.onerror!('empty'));
  script.onerror = () => { loading = undefined; script.remove(); fail(new Error('blocked')); };
  document.head.append(script);
});

/** A new token for each try: one can only be used once, and goes stale. Mostly nothing is seen of it. */
const prove = async () => {
  const late = new Promise<never>((_, fail) => { setTimeout(fail, LOOK, new Error('late')); });
  late.catch(() => {});
  const turnstile = await Promise.race([load(), late]);
  let id: string | undefined;
  check.hidden = false;
  try {
    return await new Promise<string>((done, fail) => {
      const no = () => { fail(new Error('refused')); return true; };
      const giveUp = setTimeout(no, LOOK);
      id = turnstile.render(check, {
        sitekey: key, action: ACTION, appearance: 'interaction-only', retry: 'never', 'refresh-expired': 'never', 'response-field': false, 'feedback-enabled': false,
        size: check.clientWidth < 300 ? 'compact' : 'flexible',
        theme: document.documentElement.classList.contains('night') ? 'dark' : 'light',
        callback: done, 'error-callback': no, 'expired-callback': no, 'timeout-callback': no, 'unsupported-callback': no,
        // A person has all the time they need
        'before-interactive-callback': () => { clearTimeout(giveUp); say('One more step: please confirm below that you are a person.'); check.scrollIntoView({ block: 'nearest' }); },
        'after-interactive-callback': () => say('One moment.'),
      });
      if (!id) no();
    });
  } finally { if (id) turnstile.remove(id); check.hidden = true; }
};

const send = async (email: string) => {
  const token = await prove();
  const answer = await fetch(ADDRESS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, source, token }), signal: AbortSignal.timeout(ANSWER) });
  if (answer.status === 202) return 'done';
  const { error } = await answer.json().catch(() => ({})) as { error?: string };
  return error === 'email' || error === 'busy' ? error : 'failed';
};

const wrong = () => {
  input.setAttribute('aria-invalid', 'true');
  say('Please check the address: it should look like name@example.com.');
  input.focus();
};
/** The form makes room for the answer, and calmly. */
const leave = async () => {
  const going = still.matches ? [] : [lead, form, told].map((one) => one.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out', fill: 'forwards' }));
  await Promise.all(going.map((one) => one.finished));
  form.hidden = lead.hidden = true;
  for (const one of going) one.cancel();
};
let busy = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  input.value = input.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value) || !input.checkValidity()) { wrong(); return; }
  // From here on, only trying again loads anything
  busy = early = true;
  input.readOnly = true;
  // Not `disabled`: that would lose the focus
  button.setAttribute('aria-disabled', 'true');
  say('One moment.');
  const how = await send(input.value).catch((error) => (error.message === 'blocked' ? 'blocked' : 'failed'));
  busy = input.readOnly = false;
  button.removeAttribute('aria-disabled');
  if (how === 'done') {
    const within = form.contains(document.activeElement);
    await leave();
    form.reset();
    // The same for everyone, whether the address is new or not
    say('Almost there. If this address is not signed up yet, a link to confirm it is on its way to your inbox.');
    if (within || document.activeElement === document.body) told.focus({ preventScroll: true });
  } else if (how === 'email') wrong();
  else say(how === 'busy' ? 'Too many tries. Please wait a minute and try again.' : how === 'blocked' ? BLOCKED : AGAIN);
});
input.addEventListener('input', () => { if (input.hasAttribute('aria-invalid')) { input.removeAttribute('aria-invalid'); say(''); } });
// The first sign of interest. If it fails, submitting tries again and says so. Firefox puts the focus here for a moment by
// itself when the card opens, and that is no interest: only a focus that stays counts
let early = false;
form.addEventListener('focusin', () => {
  setTimeout(() => {
    if (early || !form.contains(document.activeElement)) return;
    early = true;
    load().catch(() => {});
  }, 250);
});

if (key) lead.hidden = form.hidden = note.hidden = false;
else box.querySelector<HTMLElement>('.none')!.hidden = false;
