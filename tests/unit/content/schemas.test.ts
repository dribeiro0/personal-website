/** The schemas, and everything that is published with them. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { blocksOf } from '../../../src/content/markdown.ts';
import { endingOf, read } from '../../../src/content/read.ts';
import { problems, schemas, type Collection, type Item, type Work } from '../../../src/content/schemas.ts';
import { isOver, reaches } from '../../../src/scripts/calendar.ts';
import { write } from '../../../tools/publish/contract.ts';
import { inspect } from '../../../tools/publish/pictures.ts';
import { fixtures, repository, text } from './kit.ts';

const files = (folder: string, collection: Collection) => readdirSync(join(repository, 'src/content', folder)).filter((name) => name.endsWith(endingOf(collection)))
  .map((name) => { const source = text(join(repository, 'src/content', folder, name)); return { name, source, ...read(collection, source) }; });
const wrong = (collection: Collection, fields: unknown) => { const result = schemas[collection].safeParse(fields); return result.success ? [] : problems(result.error); };

for (const [folder, collection] of [['work', 'work'], ['journal', 'journal'], ['samples', 'journal'], ['profile', 'profile'], ['calendar', 'calendar']] as const) {
  test(`everything in ${folder} is right, named after its slug, and written as the tool writes it`, () => {
    const all = files(folder, collection);
    assert.equal(new Set(all.map(({ fields }) => fields.id)).size, all.length);
    for (const { name, source, fields, body } of all) {
      assert.deepEqual(wrong(collection, fields), [], name);
      assert.equal(name, `${fields.slug ?? fields.id}${endingOf(collection)}`);
      assert.equal(write(collection, schemas[collection].parse(fields) as Item, body), source, name);
      if (collection === 'journal') blocksOf(body, { sample: folder === 'samples' });
    }
  });
}

test('every picture of Work is there, used, and carries nothing else, and covers are square', () => {
  const all = files('work', 'work').map(({ fields }) => fields as Work), covers = all.flatMap(({ cover }) => cover?.file ?? []);
  const named = [...covers, ...all.flatMap(({ images = [] }) => images.map((one) => one.file))];
  assert.deepEqual([...new Set(named)].sort(), readdirSync(join(repository, 'src/assets/work')).sort());
  for (const name of named) { const { width, height } = inspect(name, readFileSync(join(repository, 'src/assets/work', name))); if (covers.includes(name)) assert.equal(width, height, name); }
});

test('the approved entries are all there, in their order', () => {
  const approved = ['personal-website', 'artemis', 'tap-in', 'flashban', 'enroute', 'hound-around', 'honeypot', 'security-plus', 'chromebook-enrollment', 'pi-game'];
  // Newer ones may stand between them
  const all = files('work', 'work').map(({ fields }) => fields as Work).filter(({ slug }) => approved.includes(slug)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || (a.order ?? 0) - (b.order ?? 0));
  assert.deepEqual(all.map(({ slug }) => slug), approved);
  assert.equal(all.find(({ slug }) => slug === 'chromebook-enrollment')!.years, '2025–26');
});

test('unknown fields fail at every depth, and say where', () => {
  const work = JSON.parse(text(join(fixtures, 'work/item.json')));
  assert.deepEqual(wrong('work', work), []);
  assert.match(wrong('work', { ...work, notes: 'private' }).join(), /Unrecognized key: "notes"/);
  assert.match(wrong('work', { ...work, cover: { ...work.cover, source: 'private' } }).join(), /^cover: Unrecognized key: "source"/);
  assert.match(wrong('work', { ...work, schema: 2 }).join(), /^schema: /);
  const evening = JSON.parse(text(join(fixtures, 'calendar/item.json')));
  assert.deepEqual(wrong('calendar', evening), []);
  for (const name of ['guests', 'notes', 'calendarId', 'slug']) assert.equal(wrong('calendar', { ...evening, [name]: 'x' }).length, 1);
});

test('wrong values are refused', () => {
  const work = JSON.parse(text(join(fixtures, 'work/item.json')));
  for (const change of [
    { slug: '../up' }, { slug: 'Upper' }, { slug: 'a--b' }, { slug: '-a' }, { slug: 'con' }, { slug: 'lpt1' }, { slug: 'a/b' }, { slug: 'a.b' }, { slug: 'é' }, { slug: 'a'.repeat(65) },
    { title: '' }, { title: ' a' }, { title: 'a <b>' }, { title: 'a\u202eb' }, { title: 'a\nb' }, { categories: [] }, { categories: ['all'] }, { categories: ['projects', 'projects'] },
    { date: '2026-13' }, { date: { from: '2026-02', to: '2026-01' } }, { cover: { file: '../a.webp', alt: 'a' } }, { cover: { file: 'nul.png', alt: 'a' } }, { cover: { file: 'a.svg', alt: 'a' } }, { cover: { file: 'a.webp' } },
    ...['javascript:alert(1)', 'http://example.com', 'data:text/html,a', '//example.com', 'https://a:b@example.com', 'https://exa mple.com', 'https://'].map((href) => ({ links: [{ name: 'a', href }] })),
  ]) assert.notDeepEqual(wrong('work', { ...work, ...change }), [], JSON.stringify(change));
  const evening = JSON.parse(text(join(fixtures, 'calendar/item.json')));
  for (const change of [{ zone: 'Boston' }, { zone: '+05:00' }, { end: '2027-01-05' }, { end: '2027-01-04T10:00' }, { start: '2027-02-30T10:00' }, { start: '2027-01-05T25:00' }]) assert.notDeepEqual(wrong('calendar', { ...evening, ...change }), [], JSON.stringify(change));
  const { fields } = read('journal', text(join(fixtures, 'journal/item.md')));
  assert.deepEqual(wrong('journal', fields), []);
  for (const change of [{ published: '2026-02-30' }, { published: new Date() }, { updated: '2025-01-01' }, { topics: ['Secrets'] }, { format: 'Novel' }, { draft: true }]) assert.notDeepEqual(wrong('journal', { ...fields, ...change }), [], JSON.stringify(change));
});

test('an event marks the days it reaches, and is over the day after, where it happens', () => {
  assert.deepEqual(reaches('2027-01-05T18:30', '2027-01-05T20:00', 2027, 0), [5]);
  assert.deepEqual(reaches('2027-01-30', '2027-02-02', 2027, 0), [30, 31]);
  assert.deepEqual(reaches('2027-01-30', '2027-02-02', 2027, 1), [1, 2]);
  assert.deepEqual(reaches('2027-01-30', '2027-02-02', 2026, 0), []);
  // Midnight has passed in Tokyo, and not in New York
  const now = new Date('2027-01-05T20:00Z');
  assert.equal(isOver('2027-01-05', 'Asia/Tokyo', now), true);
  assert.equal(isOver('2027-01-05', 'America/New_York', now), false);
});
