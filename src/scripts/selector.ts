/** A line of numbered options, of which one is chosen. See Selector.astro. It knows nothing about what a choice does. */
import { still } from './motion';

/** With `keep`, a reload finds the choice as it was. */
export const connect = (name: string, set: (value: string) => void, keep = false) => {
  const group = document.querySelector<HTMLElement>(`[data-selector="${name}"]`);
  if (!group) return;
  const options = [...group.querySelectorAll<HTMLButtonElement>('button[value]')], filter = group.querySelector<HTMLButtonElement>('.filter');
  const pressed = (option: Element) => option.getAttribute('aria-pressed') === 'true';
  for (const option of options) {
    option.addEventListener('click', () => {
      if (pressed(option)) return;
      // The old name stays open until the pointer leaves, so nothing slides under it
      if (group.matches(':hover')) options.find(pressed)?.classList.add('shown');
      for (const other of options) other.setAttribute('aria-pressed', String(other === option));
      if (group.scrollWidth > group.clientWidth) group.scrollTo({ left: option.offsetLeft - (group.clientWidth - option.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth' });
      if (keep) try { sessionStorage.setItem(name, option.value); } catch {}
      set(option.value);
    });
    // Moving, not merely lying where the control appeared
    option.addEventListener('pointermove', () => option.classList.add('shown'));
  }
  group.addEventListener('pointerleave', () => { for (const option of options) option.classList.remove('shown'); });
  // Folded up behind an icon. It stays open while one is choosing, so several can be compared
  const unfold = (open: boolean) => {
    filter!.setAttribute('aria-expanded', String(open));
    filter!.setAttribute('aria-label', `${group.getAttribute('aria-label')}: ${open ? 'show only the chosen one' : 'show all'}`);
    group.classList.toggle('unfolded', open);
    if (!open) group.scrollTo({ left: 0 });
  };
  filter?.addEventListener('click', () => unfold(filter.getAttribute('aria-expanded') !== 'true'));
  // Escape folds it first. Only the next one leaves the section
  if (filter) group.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || filter.getAttribute('aria-expanded') !== 'true') return;
    event.preventDefault();
    event.stopPropagation();
    unfold(false);
    filter.focus();
  });
  // A choice kept from before may name something that is no longer there. Then it is All
  if (keep) try { options.find((option) => option.value === sessionStorage.getItem(name))?.click(); } catch {}
};
