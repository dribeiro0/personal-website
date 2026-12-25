/**
 * The Journal, as the pages show it. Real pieces are in src/content/journal. There are none yet. The
 * samples in src/content/samples are for judging the pages in the private preview: their titles are
 * placeholders and their text only describes the page it sits on. None of it is David's writing, and none of
 * it is ever built into the public site.
 *
 * Nothing unfinished belongs in either folder: this repository is no place for drafts.
 */
import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { blocksOf, EMPTY, type Block as Written } from '../content/markdown';
import type { Journal } from '../content/schemas';
import { pictureOf } from './pictures';
import { journalOpen, previewing } from './release';
import { work } from './work';

export { topics } from '../content/schemas';

export type Block = Exclude<Written, { image: string }> | { /** Without a source it shows an empty plate. */ image?: ImageMetadata; alt: string; caption?: string };
export interface Piece extends Journal { sample: boolean; body: Block[] }

const load = async (from: 'journal' | 'samples'): Promise<Piece[]> => {
  const sample = from === 'samples';
  return (await getCollection(from)).map(({ data, body }) => {
    const lost = data.related?.find((id) => !work.some((entry) => entry.id === id));
    if (lost) throw new Error(`The piece ${data.slug} names ${lost} as related, but Work has no entry with that id.`);
    return {
      ...data, sample,
      body: blocksOf(body ?? '', { sample }).map((block) => ('image' in block ? { ...block, image: block.image === EMPTY ? undefined : pictureOf(sample ? 'work' : 'journal', block.image) } : block)),
    };
  });
};

const inOrder = (pieces: Piece[]) => pieces.sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
/** Read only where they are shown. A closed Journal is not even loaded. */
const written = journalOpen || previewing ? inOrder(await load('journal')) : [];
const everything = previewing ? inOrder([...written, ...await load('samples')]) : [];
if (journalOpen && !written.length) throw new Error('The Journal is set to open in src/data/release.ts, but there is nothing finished to read.');

/** Whether the Journal can be read, or is only announced. */
export const readable = (preview: boolean) => preview || journalOpen;
/** Everything there is to read, newest first. In public only what is real. */
export const journal = (preview: boolean): Piece[] => (preview ? everything : journalOpen ? written : []);

const part = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
export const longDate = (piece: Piece) => part(piece.published, { year: 'numeric', month: 'long', day: 'numeric' });
export const dayOf = (piece: Piece) => Number(piece.published.slice(8));

/** Entries under their month. The year is named where it changes. */
export const months = (journal: Piece[]) => {
  const groups: { month: string; year: string; key: string; pieces: Piece[] }[] = [];
  for (const piece of journal) {
    const key = piece.published.slice(0, 7);
    if (groups.at(-1)?.key !== key) groups.push({ key, month: part(piece.published, { month: 'long' }), year: key.slice(0, 4), pieces: [] });
    groups.at(-1)!.pieces.push(piece);
  }
  return groups.map((group, i) => ({ ...group, newYear: group.year !== groups[i - 1]?.year }));
};
