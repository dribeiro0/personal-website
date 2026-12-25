/** What a piece may be written with, and that nothing else gets through. */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { blocksOf } from '../../../src/content/markdown.ts';
import { read } from '../../../src/content/read.ts';
import { fixtures, text } from './kit.ts';

test('every kind of block and every mark in a line', () => {
  assert.deepEqual(blocksOf(read('journal', text(join(fixtures, 'journal/item.md'))).body), [
    { p: ['A paragraph with ', { em: ['emphasis'] }, ', ', { strong: ['strength'] }, ', ', { code: 'code' }, ' and ', { link: ['a link'], href: 'https://example.com/a_(b)' }, ', over two lines.'] },
    { heading: ['A heading'] },
    { quote: ['A quotation.'] },
    { image: 'made-up-one.webp', alt: 'A drawn slice of pie', caption: 'With a caption.' },
    { code: "<script>alert('only text')</script>" },
  ]);
});

test('signs that are only signs stay as they are', () => {
  for (const line of ['2 * 3 < 7 & 1 > 0', 'a_name_like_this', 'He said [sic] so.', 'It’s “fine” — 5–6 {curly} $1', 'An import from Boston, and an export of ideas', 'import taxes went up']) assert.deepEqual(blocksOf(line), [{ p: [line] }]);
  assert.deepEqual(blocksOf('\\*not emphasis\\* and \\<b\\>'), [{ p: ['*not emphasis* and <b>'] }]);
  assert.deepEqual(blocksOf('***both*** marks'.replace('***both***', '**a *b* c**')), [{ p: [{ strong: ['a ', { em: ['b'] }, ' c'] }, ' marks'] }]);
  assert.deepEqual(blocksOf('*a **b** c*'), [{ p: [{ em: ['a ', { strong: ['b'] }, ' c'] }] }]);
  assert.deepEqual(blocksOf('[about](/about) or [mail](mailto:someone@example.com)'), [{ p: [{ link: ['about'], href: '/about' }, ' or ', { link: ['mail'], href: 'mailto:someone@example.com' }] }]);
  assert.deepEqual(blocksOf('one\r\ntwo\r\n\r\nthree'), [{ p: ['one two'] }, { p: ['three'] }]);
});

const hostile: Record<string, string> = JSON.parse(text(join(fixtures, 'hostile.json')));
for (const [name, body] of Object.entries(hostile)) test(`refused: ${name}`, () => { assert.throws(() => blocksOf(body), /^Error: (line \d+ of the text|there is no text)/); });

test('only a sample may leave a place empty', () => {
  assert.deepEqual(blocksOf('![a](empty)', { sample: true }), [{ image: 'empty', alt: 'a' }]);
});

test('odd input ends quickly', () => {
  const start = Date.now();
  for (const one of ['*', '**', '[', '`', '_', '![', '<', '> ', '\\', '*a ', '**a ', '[a](', '_a ']) try { blocksOf(one.repeat(5000)); } catch {}
  assert.ok(Date.now() - start < 5000);
});
