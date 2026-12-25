/** A line of numbered options, of which one is chosen. See Selector.astro. It knows nothing about what a choice does. */
import { still } from './motion';

/** With `keep`, a reload finds the choice as it was. */
export const connect = (name: string, set: (value: string) => void, keep = false) => {
  const group = document.querySelector<HTMLElement>(`[data-selector="${name}"]`);
  if (!group) return;
  const options = [...group.querySelectorAll('button')];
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
  if (keep) try { options.find((option) => option.value === sessionStorage.getItem(name))?.click(); } catch {}
};
