/**
 * Brings one approved item into this repository. Everything is read once, checked in memory, and only then
 * written, so what was checked is what is published. Nothing is ever deleted, and there is no network here.
 * The rules, and what an approval proves, are in docs/content.md, "Publishing".
 */
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'astro/zod';
import { blocksOf, picturesIn } from '../../src/content/markdown.ts';
import { endingOf, read } from '../../src/content/read.ts';
import { file, problems, schemas, slug, type Collection, type Item, type Journal, type Work } from '../../src/content/schemas.ts';
import { inspect } from './pictures.ts';

/** Something about the item is not right. Anything else that goes wrong is a fault of the tool or the disk. */
export class Refused extends Error {
  reasons: string[];
  constructor(reasons: string[]) { super(reasons.join('\n')); this.reasons = reasons; }
}
const refuse = (...reasons: string[]): never => { throw new Refused(reasons); };
const because = <T>(what: string, make: () => T): T => { try { return make(); } catch (error) { return refuse(`${what}: ${(error as Error).message}`); } };

const ITEM_LIMIT = 256 * 1024, PICTURE_LIMIT = 5 * 1024 * 1024, PICTURES = 30;
const approvalShape = z.strictObject({ schema: z.literal(1), collection: z.enum(['work', 'journal', 'profile', 'calendar']), id: slug, sha256: z.string().regex(/^[0-9a-f]{64}$/, 'must be 64 hexadecimal digits') });

export interface Bundle { collection: Collection; item: Item; body: string; /** The item as it will be written. */ text: string; pictures: Map<string, Buffer>; digest: string }

const sha = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
/** Covers the kind, the item and every picture with its name, byte for byte. */
const digestOf = (collection: Collection, item: Buffer, pictures: Map<string, Buffer>) =>
  sha([collection, `${sha(item)}  item`, ...[...pictures].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, bytes]) => `${sha(bytes)}  assets/${name}`)].join('\n'));

/** The entries of a folder, all of them plain files or folders. */
const listing = (folder: string) => {
  const own = lstatSync(folder, { throwIfNoEntry: false });
  if (!own?.isDirectory()) refuse(`${folder} is not a folder${own?.isSymbolicLink() ? ', but a link to somewhere else' : ''}.`);
  return readdirSync(folder, { withFileTypes: true }).map((one) => {
    const it = lstatSync(join(folder, one.name));
    if (it.isSymbolicLink() || !(it.isFile() || it.isDirectory())) refuse(`${one.name} is a link, not a file.`);
    return { name: one.name, folder: it.isDirectory(), size: it.size };
  });
};

/** The same item always gives the same bytes, whatever the order of its fields was. */
export const write = (collection: Collection, item: Item, body: string) => {
  if (collection !== 'journal') return `${JSON.stringify(item, null, 2)}\n`;
  const fields = Object.entries(item).filter(([, value]) => value !== undefined);
  return `---\n${fields.map(([name, value]) => `${name}: ${JSON.stringify(value)}`).join('\n')}\n---\n\n${body}\n`;
};
const nameOf = (item: Item) => ('slug' in item ? item.slug : item.id);
const picturesOf = (collection: Collection, item: Item, body: string) => {
  const { cover, images = [] } = item as Partial<Work>;
  return [...(cover ? [cover.file] : []), ...images.map((one) => one.file), ...(collection === 'journal' ? picturesIn(blocksOf(body)) : [])];
};
const parse = (collection: Collection, source: string, what: string) => {
  const { fields, body } = because(what, () => read(collection, source));
  // Strict all the way down: the schema is the list of what may be public, and a field that is not on it fails
  const result = schemas[collection].safeParse(fields);
  if (!result.success) return refuse(...problems(result.error).map((one) => `${what}, ${one}`));
  return { item: result.data as Item, body };
};

/** Reads a folder from the private side and checks everything about it that needs no repository. */
export const open = (folder: string, { approved = true } = {}): Bundle => {
  const inside = listing(folder), items = inside.filter(({ name, folder }) => !folder && /^item\.(json|md)$/.test(name));
  const strangers = inside.filter((one) => !items.includes(one) && !(one.name === 'approval.json' && !one.folder) && !(one.name === 'assets' && one.folder));
  if (strangers.length) refuse(...strangers.map(({ name }) => `${JSON.stringify(name)} does not belong here. A folder holds item.json or item.md, approval.json, and assets/ with its pictures.`));
  if (items.length !== 1) refuse('There must be exactly one item: item.json, or item.md for the Journal.');
  const small = inside.find(({ size, folder }) => !folder && size > ITEM_LIMIT);
  if (small) refuse(`${small.name} is larger than ${ITEM_LIMIT / 1024} KB.`);
  if (!inside.some(({ name }) => name === 'approval.json')) refuse('There is no approval.json. Nothing is published without an approval.');

  // Keeps a byte order mark, so that it is seen and refused
  const text = (name: string, bytes: Buffer) => because(name, () => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
  const approval = approvalShape.safeParse(because('approval.json', () => JSON.parse(text('approval.json', readFileSync(join(folder, 'approval.json'))))));
  if (!approval.success) return refuse(...problems(approval.error).map((one) => `approval.json, ${one}`));
  const { collection, id, sha256 } = approval.data, name = items[0].name;
  if (name !== `item${endingOf(collection)}`) refuse(`${name} is not how an item for ${collection} is written. It is item${endingOf(collection)}.`);

  const bytes = readFileSync(join(folder, name)), pictures = new Map<string, Buffer>();
  if (inside.some((one) => one.name === 'assets')) {
    const assets = listing(join(folder, 'assets'));
    if (assets.length > PICTURES) refuse(`There are more than ${PICTURES} pictures.`);
    for (const one of assets) {
      if (one.folder || !file.safeParse(one.name).success) refuse(`assets/${JSON.stringify(one.name)} is not allowed. Only .webp, .png and .jpg files, with small letters, digits and hyphens in their names.`);
      if (one.size > PICTURE_LIMIT) refuse(`assets/${one.name} is larger than ${PICTURE_LIMIT / 1024 / 1024} MB.`);
      pictures.set(one.name, readFileSync(join(folder, 'assets', one.name)));
    }
  }

  const { item, body } = parse(collection, text(name, bytes), name);
  if (item.id !== id) refuse(`The approval is for ${id}, but the item is ${item.id}.`);
  const named = because(name, () => picturesOf(collection, item, body)), own = nameOf(item);
  const wrong = [
    ...[...new Set(named)].filter((one) => !pictures.has(one)).map((one) => `The item names ${one}, which is not in assets/.`),
    ...[...pictures.keys()].filter((one) => !named.includes(one)).map((one) => `assets/${one} is not used by the item.`),
    // The name of its item comes first, so that no two items ever want the same file
    ...[...pictures.keys()].filter((one) => !new RegExp(`^${own}(-[a-z0-9]+)*\\.\\w+$`).test(one)).map((one) => `assets/${one} must begin with the name of its item: ${own}.webp or ${own}-something.webp.`),
  ];
  if (wrong.length) refuse(...wrong);
  for (const [one, content] of pictures) {
    const { width, height } = because(`assets/${one}`, () => inspect(one, content));
    if (collection === 'work' && (item as Work).cover?.file === one && width !== height) refuse(`assets/${one}: a cover is square, and this one measures ${width} by ${height}.`);
  }

  const digest = digestOf(collection, bytes, pictures);
  if (approved && digest !== sha256) refuse('The approval is not for this content. Something changed after it was approved, or it belongs to another item.');
  const written = write(collection, item, body);
  // What is written must read back as what was checked
  const again = parse(collection, written, 'the finished file');
  if (JSON.stringify(again) !== JSON.stringify({ item, body })) throw new Error('The finished file does not read back as the item. This is a fault of the tool.');
  return { collection, item, body, text: written, pictures, digest };
};

/** Every folder on the way must be a real one, so that nothing lands outside the repository. */
const real = (root: string, ...parts: string[]) => {
  let path = root;
  for (const part of parts) {
    path = join(path, part);
    const it = lstatSync(path, { throwIfNoEntry: false });
    if (it?.isSymbolicLink()) refuse(`${path} is a link to somewhere else.`);
  }
  return path;
};
const existing = (root: string, collection: Collection) => {
  const folder = real(root, 'src', 'content', collection);
  if (!existsSync(folder)) return refuse(`${root} is not this website: it has no src/content/${collection}.`);
  return readdirSync(folder).filter((name) => name.endsWith(endingOf(collection))).map((name) => ({ name, ...parse(collection, readFileSync(real(root, 'src', 'content', collection, name), 'utf8'), name) }));
};

export interface Step { path: string; bytes: Buffer; state: 'new' | 'changed' | 'unchanged' }
/** What an export would write. Also checks the item against what is published already. */
export const plan = ({ collection, item, text, pictures }: Bundle, to: string): { steps: Step[]; notes: string[] } => {
  const root = resolve(to), all = existing(root, collection), name = nameOf(item), notes: string[] = [];
  for (const one of all) {
    if (one.item.id === item.id && nameOf(one.item) !== name) refuse(`${item.id} is published as ${nameOf(one.item)}. An address stays as it is, because others link to it.`);
    if (nameOf(one.item) === name && one.item.id !== item.id) refuse(`The address ${name} belongs to ${one.item.id} already.`);
  }
  if (collection === 'journal') {
    const works = existing(root, 'work'), lost = ((item as Journal).related ?? []).filter((id) => !works.some((one) => one.item.id === id));
    if (lost.length) refuse(...lost.map((id) => `The item names ${id} as related, but Work has no entry with that id.`));
  }
  const before = all.find((one) => one.item.id === item.id), had = before ? picturesOf(collection, before.item, before.body) : [];
  const step = (bytes: Buffer, ...parts: string[]): Step => {
    const path = real(root, ...parts), there = lstatSync(path, { throwIfNoEntry: false });
    if (there && !there.isFile()) refuse(`${path} is in the way and is not a file.`);
    const old = there && readFileSync(path);
    // Git may have given text the line ends of Windows
    const same = old && (parts[1] === 'content' ? old.toString('utf8').replace(/\r\n/g, '\n') === bytes.toString('utf8') : old.equals(bytes));
    return { path: parts.join('/'), bytes, state: !old ? 'new' : same ? 'unchanged' : 'changed' };
  };
  const steps = [...pictures].sort(([a], [b]) => (a < b ? -1 : 1)).map(([one, bytes]) => {
    const it = step(bytes, 'src', 'assets', collection, one);
    if (it.state === 'changed' && !had.includes(one)) refuse(`${it.path} exists with another picture in it, and this item did not use it before.`);
    return it;
  });
  for (const one of had) if (!pictures.has(one)) notes.push(`src/assets/${collection}/${one} is no longer used. Nothing is deleted here: remove it by hand.`);
  // The item last, so that it never names a picture that is not there yet
  return { steps: [...steps, step(Buffer.from(text), 'src', 'content', collection, `${name}${endingOf(collection)}`)], notes };
};

export const apply = (steps: Step[], to: string) => {
  const root = resolve(to);
  for (const { path, bytes, state } of steps) {
    if (state === 'unchanged') continue;
    const parts = path.split('/');
    mkdirSync(real(root, ...parts.slice(0, -1)), { recursive: true });
    writeFileSync(real(root, ...parts), bytes, { flag: state === 'new' ? 'wx' : 'w' });
  }
};
