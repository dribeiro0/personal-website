/** Turns a file into the data its schema then checks. For the site's collections and for tools/publish. */
import { parseFrontmatter } from 'astro/markdown';
import type { Collection } from './schemas.ts';

export const endingOf = (collection: Collection) => (collection === 'journal' ? '.md' : '.json');

/** The fields of a file, not checked yet, and the text below them. */
export const read = (collection: Collection, source: string): { fields: Record<string, unknown>; body: string } => {
  if (source.startsWith('\ufeff')) throw new Error('begins with a byte order mark. Save it as plain UTF-8');
  if (collection !== 'journal') {
    const fields: unknown = JSON.parse(source);
    if (typeof fields !== 'object' || !fields || Array.isArray(fields)) throw new Error('is not one item');
    return { fields: fields as Record<string, unknown>, body: '' };
  }
  const text = source.replace(/\r\n/g, '\n');
  if (!/^---\n[\s\S]*?\n---\n/.test(text)) throw new Error('must begin with its fields between two --- lines');
  const { frontmatter, content } = parseFrontmatter(text);
  return { fields: frontmatter, body: content.replace(/^\n+/, '').trimEnd() };
};
