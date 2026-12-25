/** What a reload must not lose: how far everything in sight was scrolled, and where the gallery stood. */
const KEY = 'places';
const scrollers = [...document.querySelectorAll<HTMLElement>('#panel, #panel .stage, #panel .about, #panel article, #panel .story, .catalog, .past, .scroll, .months, #resume .paper')];
type Places = { path?: string; scrolls: Record<string, number>; row?: number };

let kept: Places = { scrolls: {} };
try { kept = JSON.parse(sessionStorage.getItem(KEY) ?? '') as Places; sessionStorage.removeItem(KEY); } catch {}
// Another address typed into the same tab is not a reload
if (kept.path !== location.pathname) kept = { scrolls: {} };
/** The gallery's place, for work.ts to put in and take out. */
export const row = { at: kept.row, now: () => 0 };

/** Puts back whatever is in sight again. Each only once. */
export const restore = () => {
  for (const [i, top] of Object.entries(kept.scrolls)) {
    const one = scrollers[Number(i)];
    if (!one?.clientHeight) continue;
    one.scrollTop = top;
    // While the type is still on its way lines have other heights, so it is done once more when it is there
    if (document.fonts.status === 'loaded' && one.scrollTop >= top - 1) delete kept.scrolls[i];
  }
};
document.fonts.ready.then(() => { if (document.querySelector('dialog:modal')) restore(); });
/** Somewhere new: what was kept belongs to the past. */
export const forget = () => { kept.scrolls = {}; };

addEventListener('pagehide', () => {
  const scrolls = Object.fromEntries(scrollers.flatMap((one, i) => (one.scrollTop > 0 ? [[i, one.scrollTop]] : [])));
  try { sessionStorage.setItem(KEY, JSON.stringify({ path: location.pathname, scrolls: { ...kept.scrolls, ...scrolls }, row: row.now() })); } catch {}
});
