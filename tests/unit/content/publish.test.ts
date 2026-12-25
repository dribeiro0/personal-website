/** Bringing an approved item in: what is written, and what is refused. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { read } from '../../../src/content/read.ts';
import { open, Refused } from '../../../tools/publish/contract.ts';
import { inspect } from '../../../tools/publish/pictures.ts';
import { approve, bundle, fixtures, folder, picture, repository, site, text, type Kind } from './kit.ts';

const tool = (...args: string[]) => { const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/publish/publish.ts', ...args], { cwd: repository, encoding: 'utf8' }); return { status, out: stdout, wrong: stderr }; };
const everything = (path: string) => Object.fromEntries(readdirSync(path, { recursive: true, encoding: 'utf8' }).filter((name) => statSync(join(path, name)).isFile()).sort().map((name) => [name.replace(/\\/g, '/'), readFileSync(join(path, name)).toString('base64')]));
const refused = (make: () => unknown, why: RegExp) => assert.throws(make, (error) => { assert.ok(error instanceof Refused, String(error)); assert.match(error.message, why); return true; });
const json = (change: object) => (source: string) => JSON.stringify({ ...JSON.parse(source), ...change });

for (const [kind, names] of [['work', ['src/assets/work/made-up.webp', 'src/content/work/made-up.json']], ['journal', ['src/assets/journal/made-up-one.webp', 'src/content/journal/made-up.md']], ['calendar', ['src/content/calendar/made-up-evening.json']]] as [Kind, string[]][]) {
  test(`${kind}: checked, tried, written, and written again without a change`, () => {
    const from = bundle(kind), to = site(), before = everything(to);
    assert.equal(tool('check', from).status, 0);
    const dry = tool('export', from, '--to', to, '--dry-run');
    assert.equal(dry.status, 0);
    assert.match(dry.out, /Nothing was written/);
    assert.deepEqual(everything(to), before);
    assert.equal(tool('export', from, '--to', to).status, 0);
    const after = everything(to);
    assert.deepEqual(Object.keys(after).filter((name) => !(name in before)).sort(), names);
    for (const name of Object.keys(before)) assert.equal(after[name], before[name], name);
    const again = tool('export', from, '--to', to);
    assert.deepEqual(everything(to), after);
    assert.doesNotMatch(again.out, /^(new|changed)/m);
    // Another order of the same fields, another machine: the same bytes
    const elsewhere = site();
    tool('export', kind === 'journal' ? bundle(kind, (source) => source.replace(/\n/g, '\r\n')) : bundle(kind, (source) => JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(source)).reverse()))), '--to', elsewhere);
    assert.deepEqual(everything(elsewhere), after);
    for (const name of names.filter((one) => /json|md$/.test(one))) assert.doesNotMatch(readFileSync(join(to, name), 'utf8'), /\r/);
  });
}

test('wrong use ends with 2, a refusal with 1 and its reasons', () => {
  for (const args of [[], ['check'], ['export', 'a'], ['publish', 'a'], ['check', 'a', '--force'], ['check', 'a', 'b'], ['check', 'a', '--dry-run']]) assert.equal(tool(...args).status, 2, args.join(' '));
  const { status, wrong } = tool('check', join(repository, 'no-such-folder'));
  assert.equal(status, 1);
  assert.match(wrong, /is not a folder/);
  assert.equal(tool('export', bundle('work'), '--to', folder()).status, 1);
});

test('an approval is for exactly this content', () => {
  const late = bundle('work');
  writeFileSync(join(late, 'item.json'), text(join(late, 'item.json')).replace('It exists', 'It existed'));
  refused(() => open(late), /not for this content/);
  const swapped = bundle('work');
  writeFileSync(join(swapped, 'assets/made-up.webp'), readFileSync(join(repository, 'src/assets/work/artemis.webp')));
  refused(() => open(swapped), /not for this content/);
  const other = bundle('work');
  approve(other, 'work', 'made-up');
  writeFileSync(join(other, 'approval.json'), text(join(other, 'approval.json')).replace('"id":"made-up"', '"id":"another"'));
  refused(() => open(other), /The approval is for another/);
  const none = bundle('work');
  renameSync(join(none, 'approval.json'), join(folder(), 'approval.json'));
  refused(() => open(none), /no approval\.json/);
  const more = bundle('work');
  writeFileSync(join(more, 'approval.json'), JSON.stringify({ ...JSON.parse(text(join(more, 'approval.json'))), by: 'someone' }));
  refused(() => open(more), /Unrecognized key: "by"/);
});

test('private and unknown fields are refused, never dropped', () => {
  for (const change of [{ draft: true }, { notes: 'private' }, { description: { problem: 'a', internal: 'b' } }, { cover: { file: 'made-up.webp', alt: 'a', gps: '1,2' } }]) refused(() => bundle('work', json(change)), /Unrecognized key/);
  refused(() => bundle('calendar', json({ attendees: ['someone'] })), /Unrecognized key: "attendees"/);
  refused(() => bundle('journal', (source) => source.replace('format: Note', 'format: Note\nmood: private')), /Unrecognized key: "mood"/);
  // A comment is no field, and it is not carried over
  assert.doesNotMatch(open(bundle('journal', (source) => source.replace('format: Note', 'format: Note # private'))).text, /private/);
});

test('nothing that runs gets through', () => {
  for (const [name, body] of Object.entries(JSON.parse(text(join(fixtures, 'hostile.json'))) as Record<string, string>)) assert.throws(() => bundle('journal', (source) => source.replace(/\n---\n\n[\s\S]*$/, () => `\n---\n\n${body}\n`)), (error: Error) => error instanceof Refused && /^item\.md: (line \d|there is no text)/.test(error.message), name);
  refused(() => bundle('work', json({ links: [{ name: 'a', href: 'javascript:alert(1)' }] })), /https/);
  refused(() => bundle('work', json({ summary: 'A <script>alert(1)</script>' })), /raw HTML/);
  // A tag that some YAML readers would run is only a word here
  assert.equal(open(bundle('journal', (source) => source.replace('id: made-up', 'id: !!js/function made-up'))).text, open(bundle('journal')).text);
});

test('names lead nowhere else', () => {
  for (const slug of ['../made-up', '..', '/made-up', 'C:made-up', 'nul', 'Made-Up', 'made_up', 'made-up ', 'made.up', '%2e%2e']) refused(() => bundle('work', json({ slug })), /slug/);
  for (const file of ['../made-up.webp', '/etc/made-up.webp', 'C:\\made-up.webp', 'assets/made-up.webp', 'con.webp', 'made-up.svg', 'made-up.webp.exe']) refused(() => bundle('work', json({ cover: { file, alt: 'a' } })), /cover\.file/);
});

test('every file is known, named and used', () => {
  const put = (kind: Kind, name: string, bytes: Buffer | string = picture) => () => bundle(kind, (source, path) => { mkdirSync(join(path, 'assets'), { recursive: true }); writeFileSync(join(path, name), bytes); return source; });
  refused(put('work', 'assets/made-up-two.webp'), /is not used/);
  refused(put('work', 'assets/logo.svg', '<svg onload="alert(1)"/>'), /is not allowed/);
  refused(put('work', 'assets/.hidden'), /is not allowed/);
  refused(put('work', 'item.md', ''), /exactly one item/);
  refused(put('work', 'item.mdx', ''), /does not belong here/);
  refused(put('work', 'Thumbs.db', ''), /does not belong here/);
  refused(put('calendar', 'assets/made-up-evening.webp'), /is not used/);
  refused(() => bundle('work', json({ cover: { file: 'made-up-two.webp', alt: 'a' } })), /which is not in assets/);
  refused(() => bundle('work', (source, path) => { writeFileSync(join(path, 'assets/artemis.webp'), picture); return json({ cover: { file: 'artemis.webp', alt: 'a' } })(source); }), /must begin with the name of its item/);
  refused(() => bundle('work', (source) => source.padEnd(300 * 1024)), /larger than/);
  refused(put('work', 'assets/made-up.webp', Buffer.alloc(6 * 1024 * 1024)), /larger than/);
  refused(() => bundle('journal', (source) => `\ufeff${source}`), /byte order mark/);
  refused(() => bundle('work', (source, path) => { mkdirSync(join(path, 'assets/deep')); return source; }), /is not allowed/);
});

test('links on the disk are refused, on both sides', (t: TestContext) => {
  const elsewhere = folder();
  writeFileSync(join(elsewhere, 'made-up.webp'), picture);
  const from = bundle('work');
  renameSync(join(from, 'assets'), join(folder(), 'assets'));
  symlinkSync(elsewhere, join(from, 'assets'), 'junction');
  refused(() => open(from), /is a link/);
  const whole = join(folder(), 'whole');
  symlinkSync(bundle('work'), whole, 'junction');
  refused(() => open(whole), /link to somewhere else/);
  const to = site();
  renameSync(join(to, 'src/assets/work'), join(folder(), 'work'));
  symlinkSync(elsewhere, join(to, 'src/assets/work'), 'junction');
  assert.equal(tool('export', bundle('work'), '--to', to).status, 1);
  assert.equal(existsSync(join(to, 'src/content/work/made-up.json')), false);
  const one = bundle('work');
  renameSync(join(one, 'item.json'), join(elsewhere, 'item.json'));
  try { symlinkSync(join(elsewhere, 'item.json'), join(one, 'item.json')); } catch { t.diagnostic('this account may not make links to files, so that part was left out'); return; }
  refused(() => open(one), /is a link/);
});

test('what is published keeps its id and its address, and nothing is deleted', () => {
  const to = site(), send = (change: object) => tool('export', bundle('work', json(change)), '--to', to);
  assert.equal(send({}).status, 0);
  const update = send({ title: 'Another title' });
  assert.equal(update.status, 0);
  assert.match(update.out, /changed {4}src\/content\/work\/made-up\.json/);
  assert.match(update.out, /unchanged {2}src\/assets\/work\/made-up\.webp/);
  const moved = folder();
  cpSync(bundle('work'), moved, { recursive: true });
  writeFileSync(join(moved, 'item.json'), text(join(moved, 'item.json')).replace('"slug": "made-up"', '"slug": "made-up-again"').replace('made-up.webp', 'made-up-again.webp'));
  renameSync(join(moved, 'assets/made-up.webp'), join(moved, 'assets/made-up-again.webp'));
  approve(moved, 'work', 'made-up');
  assert.match(tool('export', moved, '--to', to).wrong, /An address stays as it is/);
  const taken = bundle('work');
  writeFileSync(join(taken, 'item.json'), text(join(taken, 'item.json')).replace('"id": "made-up"', '"id": "another"'));
  approve(taken, 'work', 'another');
  assert.match(tool('export', taken, '--to', to).wrong, /belongs to made-up already/);
  const bare = bundle('work');
  const { cover, ...rest } = JSON.parse(text(join(bare, 'item.json')));
  writeFileSync(join(bare, 'item.json'), JSON.stringify(rest));
  renameSync(join(bare, 'assets'), join(folder(), 'assets'));
  approve(bare, 'work', 'made-up');
  const less = tool('export', bare, '--to', to);
  assert.equal(less.status, 0);
  assert.match(less.out, new RegExp(`${cover.file} is no longer used`));
  assert.equal(existsSync(join(to, 'src/assets/work/made-up.webp')), true);
  // A picture that lies there and belongs to nobody known is not written over
  writeFileSync(join(to, 'src/assets/work/made-up.webp'), 'something else');
  assert.match(send({}).wrong, /exists with another picture/);
  assert.equal(tool('export', bundle('journal', (source) => source.replace('[artemis]', '[nothing-here]')), '--to', to).status, 1);
});

/** The smallest files that have the right shape. Only their parts are read, never the picture. */
const part = (name: string, data = Buffer.alloc(0)) => { const it = Buffer.alloc(12 + data.length); it.writeUInt32BE(data.length, 0); it.write(name, 4, 'latin1'); data.copy(it, 8); return it; };
const png = (...more: Buffer[]) => { const head = Buffer.alloc(13); head.writeUInt32BE(10, 0); head.writeUInt32BE(20, 4); return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), part('IHDR', head), ...more, part('IDAT', Buffer.from([1])), part('IEND')]); };
const mark = (code: number, data: Buffer) => { const it = Buffer.alloc(4); it.writeUInt16BE(0xff00 + code, 0); it.writeUInt16BE(data.length + 2, 2); return Buffer.concat([it, data]); };
const jpg = (...more: Buffer[]) => Buffer.concat([Buffer.from([0xff, 0xd8]), ...more, mark(0xc0, Buffer.from([8, 0, 20, 0, 10, 1])), mark(0xda, Buffer.from([1])), Buffer.from([1, 0xff, 0, 2, 0xff, 0xd9])]);

test('a picture is what its name says, and carries nothing else', () => {
  assert.deepEqual(inspect('a.webp', picture), { width: 520, height: 520 });
  assert.deepEqual(inspect('a.png', png()), { width: 10, height: 20 });
  assert.deepEqual(inspect('a.jpg', jpg()), { width: 10, height: 20 });
  assert.throws(() => inspect('a.png', picture), /not a PNG/);
  assert.throws(() => inspect('a.webp', png()), /not a WebP/);
  assert.throws(() => inspect('a.jpg', Buffer.from('<svg onload="alert(1)"/>')), /not a JPEG/);
  for (const name of ['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME', 'acTL']) assert.throws(() => inspect('a.png', png(part(name))), /something besides/, name);
  assert.throws(() => inspect('a.jpg', jpg(mark(0xe1, Buffer.from('Exif\0\0')))), /EXIF or XMP/);
  assert.throws(() => inspect('a.jpg', jpg(mark(0xfe, Buffer.from('a note')))), /a comment/);
  assert.throws(() => inspect('a.jpg', jpg(mark(0xed, Buffer.from('Photoshop')))), /something besides/);
  const exif = Buffer.concat([picture, Buffer.from('EXIF\x04\0\0\0GPS!', 'latin1')]);
  exif.writeUInt32LE(exif.length - 8, 4);
  assert.throws(() => inspect('a.webp', exif), /EXIF/);
  const profile = Buffer.concat([picture, Buffer.from('ICCP\x04\0\0\0GPS!', 'latin1')]);
  profile.writeUInt32LE(profile.length - 8, 4);
  assert.throws(() => inspect('a.webp', profile), /ICCP/);
  assert.throws(() => inspect('a.jpg', jpg(mark(0xe2, Buffer.from('ICC_PROFILE\0')))), /colour profile/);
  for (const [name, whole] of [['a.webp', picture], ['a.png', png()], ['a.jpg', jpg()]] as const) {
    assert.throws(() => inspect(name, Buffer.concat([whole, Buffer.from('<script>')])), /after its end/, name);
    for (const length of [0, 1, 5, 13, 30, whole.length - 1].filter((one) => one < whole.length)) assert.throws(() => inspect(name, whole.subarray(0, length)), Error, `${name} ${length}`);
  }
});

test('what is written reads back as the item', () => {
  const { text: written, body } = open(bundle('journal'));
  assert.deepEqual(read('journal', written).body, body);
  assert.match(written, /^---\nschema: 1\nid: "made-up"\n/);
});
