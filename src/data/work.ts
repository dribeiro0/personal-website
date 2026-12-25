/**
 * The Work collection, as the pages show it. The entries are in src/content/work, one file each. What is
 * said there has a source. What has none is left out.
 */
import { getCollection } from 'astro:content';
import type { ImageMetadata } from 'astro';
import type { Work } from '../content/schemas';
import { categories, inUse } from './categories';
import { pictureOf } from './pictures';

export const modes = [
  { id: 'gallery', name: 'Gallery' },
  { id: 'grid', name: 'Grid' },
  { id: 'stack', name: 'Stack' },
  { id: 'timeline', name: 'Timeline' },
] as const;

export interface Entry extends Work { /** Its categories, for categories.ts. */ in: Work['categories']; image?: ImageMetadata }

/** The month that decides the place: the last one, for what took longer. */
const last = ({ date }: Work) => (typeof date === 'string' ? date : date.to);

/** Newest first, in every viewing mode. */
export const work: Entry[] = (await getCollection('work'))
  .map(({ data }) => ({ ...data, in: data.categories, image: data.cover && pictureOf('work', data.cover.file) }))
  .sort((a, b) => last(b).localeCompare(last(a)) || (a.order ?? 0) - (b.order ?? 0) || a.slug.localeCompare(b.slug));
/** What there is to choose from, now. */
export const filters = inUse(work);

export const kindsOf = (entry: Entry) =>
  categories.filter(({ id }) => id !== 'all' && entry.in.includes(id)).map(({ one }) => one).join(' / ');
export const yearOf = ({ years, date }: Entry) => {
  if (years || typeof date === 'string') return years ?? String(date).slice(0, 4);
  const [from, to] = [date.from, date.to].map((one) => one.slice(0, 4));
  return from === to ? to : `${from}–${to.slice(2)}`;
};
/** Awards come first in the outcome. They are kept apart, so that each is written down once. */
export const outcomeOf = ({ awards = [], description }: Entry) =>
  [...awards.map(({ name, event }) => `${name}, ${event}.`), ...(description.outcome ? [description.outcome] : [])].join(' ');
