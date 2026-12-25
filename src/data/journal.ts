import type { ImageMetadata } from 'astro';
import { journalOpen } from './release';
import ocean from '../assets/work/personal-website.webp';

/**
 * Journal entries. A topic is what a piece is about, and there can be several. A format is
 * what kind of writing it is. Both lists are working choices.
 *
 * Real entries go in `written`. There are none yet. The samples below are for judging the pages
 * in the private preview: their titles are placeholders and their text only describes the page it
 * sits on. None of it is David's writing, and none of it is ever built into the public site.
 *
 * Do not keep confidential drafts here. `draft` keeps an entry out of the site, not out of the
 * repository or its history.
 */

export const topics = ['Entrepreneurship', 'Technology', 'Reflections', 'Ideas', 'Experiences'] as const;
export const formats = ['Essay', 'Note', 'Build log', 'Reflection', 'Opinion', 'Photo essay', 'Photograph'] as const;

export type Block =
  | { p: string }
  | { heading: string }
  | { quote: string }
  /** Without a source it shows an empty plate. */
  | { image?: ImageMetadata; alt: string; caption?: string }
  | { code: string };

export interface Piece {
  id: string;
  title: string;
  /** Year, month and day. */
  date: string;
  topics: (typeof topics)[number][];
  format: (typeof formats)[number];
  sample?: true;
  /** Not finished: only in the private preview. */
  draft?: true;
  /** Stands at the head of the catalog. Without one, the newest does. */
  featured?: true;
  body: Block[];
}

const written: Piece[] = [];

const samples: Piece[] = [
  {
    id: 'building-with-purpose', title: 'Building with purpose', date: '2026-12-24', topics: ['Entrepreneurship', 'Reflections'], format: 'Essay',
    body: [
      { p: 'This is placeholder text. It stands where a long essay will go, so that the page can be judged with something on it. The first paragraph is set a little larger, to ease the reader in.' },
      { image: ocean, alt: 'The ocean from this site, with a few birds above it', caption: 'An image can sit anywhere in a piece, with or without a caption.' },
      { p: 'The rest is set for reading at length. Lines hold about sixty-five characters, which the eye can follow back without losing its place, and there is enough room between them for the page to stay light.' },
      { p: 'An essay may run for many screens. Only the page moves then. The contents stay where they are on the left, and the sections stay within reach above.' },
      { heading: 'A heading inside a piece' },
      { p: 'Longer pieces can be divided. A heading like this one is quiet on purpose: it marks a turn in the text and does not compete with the title.' },
      { quote: 'A line worth pausing on can be set apart like this.' },
      { p: 'After a quotation the text carries on at its usual size. Nothing else on the page asks for attention, and there is no bar or counter to say how much is left.' },
      { heading: 'Where a piece ends' },
      { p: 'It simply ends. The next piece is one press away in the contents, and coming back to this one returns to the place where reading stopped.' },
      { p: 'This last paragraph is here only to make the sample long enough to scroll on a tall screen, which a page made for writing has to do well.' },
    ],
  },
  {
    id: 'the-first-semester', title: 'The first semester', date: '2026-12-22', topics: ['Reflections'], format: 'Reflection',
    body: [
      { p: 'Placeholder for a personal reflection. These are likely to be shorter than an essay and more direct.' },
      { p: 'Two or three paragraphs are enough to see how a short piece sits on a tall page. The empty space below it is intended.' },
    ],
  },
  {
    id: 'on-independence', title: 'On independence', date: '2026-12-19', topics: ['Ideas', 'Entrepreneurship'], format: 'Opinion',
    body: [
      { p: 'Placeholder for an opinion piece. This sample belongs to two topics at once, because most ideas do.' },
      { quote: 'An opinion often begins with one sentence.' },
      { p: 'The rest of the page then explains it. No view is expressed here. It will be written by David.' },
    ],
  },
  {
    id: 'notes-from-the-road', title: 'Notes from the road', date: '2026-11-28', topics: ['Experiences'], format: 'Photo essay',
    body: [
      { p: 'Placeholder for a photo essay, where pictures carry the story and words only join them.' },
      { image: ocean, alt: 'The ocean from this site', caption: 'A first photograph.' },
      { image: undefined, alt: 'Empty place for a photograph', caption: 'A second, still to come.' },
      { p: 'A closing line.' },
    ],
  },
  {
    id: 'a-quieter-routine', title: 'A quieter routine', date: '2026-11-21', topics: ['Reflections', 'Experiences'], format: 'Note',
    body: [{ p: 'Placeholder for a short note. Some are a single paragraph, and that is all the page needs to hold.' }],
  },
  {
    id: 'a-build-log', title: 'A build log', date: '2026-11-14', topics: ['Technology'], format: 'Build log',
    body: [
      { p: 'Placeholder for a build log: what was tried, what broke and what changed because of it.' },
      { code: 'const sample = true; // code keeps its own line breaks' },
      { p: 'Logs mix plain text with code, commands and small pictures.' },
    ],
  },
  {
    id: 'one-photograph', title: 'One photograph', date: '2026-10-30', topics: ['Experiences'], format: 'Photograph',
    body: [{ image: ocean, alt: 'The ocean from this site', caption: 'Placeholder. A photograph can be a whole entry.' }],
  },
  {
    id: 'an-open-question', title: 'An open question', date: '2026-10-12', topics: ['Ideas', 'Technology'], format: 'Note',
    body: [{ p: 'Placeholder for a question left open. It may be answered in a later entry, or not.' }],
  },
];

const inOrder = (pieces: Piece[]) => pieces.toSorted((a, b) => b.date.localeCompare(a.date));
/** Whether the Journal can be read, or is only announced. */
export const readable = (preview: boolean) => preview || journalOpen;
/** Everything there is to read, newest first. In public only what is finished and real. */
export const journal = (preview: boolean): Piece[] => {
  if (preview) return inOrder([...written, ...samples.map((one) => ({ ...one, sample: true as const }))]);
  if (!journalOpen) return [];
  const ready = inOrder(written.filter((one) => !one.draft && !one.sample));
  if (!ready.length) throw new Error('The Journal is set to open in src/data/release.ts, but there is nothing finished to read.');
  return ready;
};

const part = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
export const longDate = (piece: Piece) => part(piece.date, { year: 'numeric', month: 'long', day: 'numeric' });
export const dayOf = (piece: Piece) => Number(piece.date.slice(8));

/** Entries under their month. The year is named where it changes. */
export const months = (journal: Piece[]) => {
  const groups: { month: string; year: string; key: string; pieces: Piece[] }[] = [];
  for (const piece of journal) {
    const key = piece.date.slice(0, 7);
    if (groups.at(-1)?.key !== key) groups.push({ key, month: part(piece.date, { month: 'long' }), year: key.slice(0, 4), pieces: [] });
    groups.at(-1)!.pieces.push(piece);
  }
  return groups.map((group, i) => ({ ...group, newYear: group.year !== groups[i - 1]?.year }));
};

/** The first words of a piece, for the catalog and for search engines. */
export const openingOf = (piece: Piece) => {
  const first = piece.body.find((block) => 'p' in block);
  return first && 'p' in first ? first.p : piece.title;
};
