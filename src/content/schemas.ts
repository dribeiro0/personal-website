/**
 * What published content looks like. The site reads its collections with these schemas, and
 * tools/publish checks what is brought in with the same ones, so nothing here may import from Astro
 * but zod. Unknown fields fail: a private field can then never slip through. See docs/content.md.
 */
import { z } from 'astro/zod';
import { categories, type Category } from '../data/categories.ts';

/** Goes up when a change makes older files wrong. */
export const VERSION = 1;
export const topics = ['Entrepreneurship', 'Technology', 'Reflections', 'Ideas', 'Experiences'] as const;
export const formats = ['Essay', 'Note', 'Build log', 'Reflection', 'Opinion', 'Photo essay', 'Photograph'] as const;

/** Control characters, and all that change the order or cannot be seen. Two are left, because emoji are made with them. */
export const hidden = /(?![\u200d\ufe0f])[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}]/u;
export const rawHtml = /<[a-z!\/?]/i;
/** Names that Windows keeps for itself, with or without an ending. */
export const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/;

const text = (most: number) => z.string().max(most).regex(/\S/, 'is empty').refine((it) => it === it.trim(), 'begins or ends with a space')
  .refine((it) => !hidden.test(it) && !/[\n\t]/.test(it), 'has a line break, or a character that cannot be seen')
  .refine((it) => !rawHtml.test(it), 'has raw HTML in it');
/** Letters, digits and single hyphens. It becomes a file name and an address. */
export const slug = z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'may only have small letters, digits and single hyphens')
  .refine((it) => !reserved.test(it), 'is a name that Windows keeps for itself');
/** A picture is named without its folder. Its own folder follows from the collection. */
export const file = z.string().max(100).regex(/^[a-z0-9]+(-[a-z0-9]+)*\.(webp|png|jpg)$/, 'must be the plain name of a .webp, .png or .jpg file')
  .refine((it) => !reserved.test(it.split('.')[0]), 'is a name that Windows keeps for itself');

/** A public name, written as the browser reads it, so that no letter of another alphabet passes for a Latin one. */
export const isWeb = (href: string) => {
  if (!/^https:\/\/[^\s<>"'`\\]+$/.test(href) || hidden.test(href)) return false;
  try { const url = new URL(href); return url.protocol === 'https:' && !url.username && !url.password && /^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(url.hostname) && !/(^|\.)(localhost|local|internal|invalid|test)$/.test(url.hostname) && href.toLowerCase().startsWith(`https://${url.hostname}`); } catch { return false; }
};
const web = z.string().max(500).refine(isWeb, 'must be a full https:// address');

const real = (day: string) => { const it = new Date(`${day}T00:00:00Z`); return !Number.isNaN(+it) && it.toISOString().startsWith(day); };
const day = z.string('must be a date in quotes, such as "2026-12-24"').regex(/^\d{4}-\d\d-\d\d$/, 'must look like 2026-12-24').refine(real, 'is not a day that exists');
const month = z.string('must be a month in quotes, such as "2026-12"').regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must look like 2026-12');
const picture = z.strictObject({ file, alt: text(300) });
const link = z.strictObject({ name: text(40), href: web });
const once = <T extends z.ZodType>(one: T) => z.array(one).min(1).refine((all) => new Set(all).size === all.length, 'says something twice');

const kinds = categories.map(({ id }) => id).filter((id): id is Exclude<Category, 'all'> => id !== 'all');

export const work = z.strictObject({
  schema: z.literal(VERSION),
  /** Never changes, whatever the title or address does. */
  id: slug,
  /** The address: /work/<slug>, and the name of the file. */
  slug,
  title: text(80),
  /** What it is, in a sentence. */
  summary: text(300),
  description: z.strictObject({
    /** What it answers. */
    problem: text(600).optional(),
    /** How it works, where that is worth saying. */
    approach: text(600).optional(),
    /** What came of it, apart from awards. */
    outcome: text(600).optional(),
    /** Where it stands, for what is not finished. */
    status: text(600).optional(),
  }),
  /** What David did in it. Each one is a sentence or more. */
  contributions: once(text(600)).optional(),
  categories: once(z.enum(kinds)),
  tags: once(text(40)).optional(),
  /** Year and month, for order and for the timeline. */
  date: z.union([month, z.strictObject({ from: month, to: month }).refine(({ from, to }) => from <= to, 'ends before it begins')]),
  /** Shown instead of the year, where the year alone would claim too much. */
  years: text(20).optional(),
  /** Among entries of the same month, the lower one comes first. */
  order: z.int().min(0).max(999).optional(),
  technologies: once(text(40)).optional(),
  awards: z.array(z.strictObject({ name: text(120), event: text(120) })).min(1).optional(),
  /** Square, 1200 by 1200. See docs/assets.md. */
  cover: picture.optional(),
  images: z.array(picture.extend({ caption: text(300).optional() })).min(1).optional(),
  links: z.array(link).min(1).optional(),
});

export const journal = z.strictObject({
  schema: z.literal(VERSION),
  id: slug,
  /** The address: /journal/<slug>, and the name of the file. */
  slug,
  title: text(120),
  /** For the catalog and for search engines. */
  summary: text(400),
  published: day,
  updated: day.optional(),
  topics: once(z.enum(topics)),
  format: z.enum(formats),
  /** Stands at the head of the catalog. Without one, the newest does. */
  featured: z.literal(true).optional(),
  cover: picture.optional(),
  /** Ids of entries in Work. */
  related: once(slug).optional(),
}).refine(({ published, updated }) => !updated || updated >= published, { path: ['updated'], error: 'is before it was published' });

export const profile = z.strictObject({
  schema: z.literal(VERSION),
  id: z.literal('profile'),
  heading: text(120),
  introduction: z.array(text(600)).min(1),
  closing: text(200),
  /** The public one, on the site already. */
  email: z.email().max(100),
  links: z.array(link).min(1),
  /** The approved PDF in public/, and what a downloaded copy is called. */
  resume: z.strictObject({ file: z.literal('/resume.pdf'), name: text(80).regex(/^[\p{L}\d ]+\.pdf$/u, 'must be a plain file name that ends in .pdf') }),
});

/** A whole day, or a day and a time as clocks show it in the event's own zone. */
const moment = z.string().regex(/^\d{4}-\d\d-\d\d(T([01]\d|2[0-3]):[0-5]\d)?$/, 'must look like 2027-01-05 or 2027-01-05T18:30')
  .refine((it) => real(it.slice(0, 10)), 'is not a day that exists');
const zone = z.string().max(60).refine((it) => { try { new Intl.DateTimeFormat('en-US', { timeZone: it }); return it === 'UTC' || /^[A-Z][A-Za-z]+(\/[A-Za-z_+-]+)+$/.test(it); } catch { return false; } }, 'must be a time zone such as America/New_York');

/** Only what is meant for everyone. No guests, no notes, no copy of a personal calendar. */
export const calendar = z.strictObject({
  schema: z.literal(VERSION),
  id: slug,
  title: text(120),
  start: moment,
  /** The last day itself, or the time it ends. */
  end: moment,
  zone,
  url: web.optional(),
  /** Only a place that is announced to everyone. */
  location: text(120).optional(),
}).refine(({ start, end }) => start.length === end.length && start <= end, { path: ['end'], error: 'is before the start, or only one of the two has a time' });

export const schemas = { work, journal, profile, calendar };
export type Collection = keyof typeof schemas;
export type Work = z.infer<typeof work>;
export type Journal = z.infer<typeof journal>;
export type Profile = z.infer<typeof profile>;
export type Event = z.infer<typeof calendar>;
export type Item = Work | Journal | Profile | Event;

/** Every problem in a line of its own: where, and what. */
export const problems = (error: z.ZodError) => error.issues.map(({ path, message }) => `${path.join('.') || 'the item'}: ${message}`);
