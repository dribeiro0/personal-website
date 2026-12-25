/** The top left corner turns through the names in words.ts, and waits while pointed at. */
import { paused } from './flow';
import { still } from './motion';
import { covered } from './panel';

/** Milliseconds each name stays. */
const STAY = 3600;
const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const who = panel.querySelector<HTMLElement>('.who')!;
const names = [...who.querySelectorAll<HTMLElement>('span')];
let at = 0;

const roll = (name: HTMLElement, from: string, to: string) => {
  name.style.translate = to;
  name.animate([{ translate: from }, { translate: to }], { duration: 900, easing: 'cubic-bezier(0.22, 0.7, 0.12, 1)' });
};
if (names.length > 1) setInterval(() => {
  if (!panel.open || who.hidden || covered() || document.hidden || still.matches || paused() || who.matches(':hover')) return;
  roll(names[at], '0 0', '0 -110%');
  at = (at + 1) % names.length;
  roll(names[at], '0 110%', '0 0');
}, STAY);
