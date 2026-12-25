/** Every address of the site, for building its pages. In the browser, route.ts reads them back. */
import { journal, openingOf } from './journal';
import { previewing } from './release';
import { work } from './work';

export interface Page { /** What is open: a section, an entry or the résumé. Nothing at the front door. */ view?: string; title?: string; description: string; /** Part of the private preview. */ preview: boolean }

const about = 'David Ribeiro studies computer science at Boston University and scouts talent at Proto Boston. Software engineering, cybersecurity and award-winning hackathon projects.';
const pages = (preview: boolean): Record<string, Page> => ({
  '': { description: about, preview },
  about: { view: 'about', title: 'About', description: about, preview },
  work: { view: 'work', title: 'Work', description: 'Projects, research, hackathons, accomplishments and certifications by David Ribeiro.', preview },
  ...Object.fromEntries(work.map((entry) => [`work/${entry.id}`, { view: `work-${entry.id}`, title: entry.title, description: entry.summary, preview }])),
  journal: { view: 'journal', title: 'Journal', description: 'Writing by David Ribeiro on technology, entrepreneurship, ideas and experiences.', preview },
  ...Object.fromEntries(journal(preview).map((piece) => [`journal/${piece.id}`, { view: `journal-${piece.id}`, title: piece.title, description: openingOf(piece), preview }])),
  resume: { view: 'resume', title: 'Résumé', description: 'The résumé of David Ribeiro, to read or download.', preview },
});

export const addresses = (): Record<string, Page> => ({
  ...pages(false),
  ...(previewing && Object.fromEntries(Object.entries(pages(true)).map(([path, page]) => [path ? `preview/${path}` : 'preview', page]))),
});
