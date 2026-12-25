import assert from 'node:assert/strict';
import { rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { check, pack, verify } from '../../../tools/release/artifact.mjs';
import { artifact, put } from './kit.ts';

const from = { repository: 'someone/site', commit: 'a'.repeat(40), run: '12' };

test('a plain build may be published', () => assert.deepEqual(check(join(artifact(), 'dist')), []));

for (const [name, text, expected] of [
  ['_astro/main.B-5vaq-i.js.map', '{}', /source map/],
  ['_astro/other.B-5vaq-i.js', 'a\n//# sourceMappingURL=data:x', /points to a source map/],
  ['preview/index.html', 'x', /preview or a draft/],
  ['drafts/one/index.html', 'x', /preview or a draft/],
  ['about/index.html', '<html data-base="/preview">', /leads to the preview/],
  ['about/index.html', '<a href="/preview/journal">', /leads to the preview/],
  ['.env', 'KEY=1', /hidden/],
  ['work/.git/config', 'x', /hidden/],
  ['resume-full.pdf', '%PDF-1.7', /not expected/],
  ['work/notes.docx', 'PK\x03\x04', /not expected/],
  ['share.jpg', '%PDF-1.7 a document under another name', /is a document/],
  ['_astro/cover.B-5vaq-i.webp', 'PK\x03\x04', /is a document/],
  ['_astro/font.B-5vaq-i.ttf', 'x', /not expected/],
  ['_astro/nohash.js', 'x', /not expected/],
  ['_redirects', '/* https://elsewhere.invalid 302', /not expected/],
  ['.assetsignore', 'x', /hidden/],
  ['_worker.js', 'export default {}', /not expected/],
  ['About/index.html', 'x', /not expected/],
  ['_headers', '/*\n  X-Robots-Tag: noindex', /no Content-Security-Policy/],
  ['resume.pdf', '%PDF-1.7 another', /not the approved one/],
  ['about/index.html', Buffer.alloc(2 * 2 ** 20 + 1), /larger than/],
] as [string, string | Buffer, RegExp][]) test(`refused: ${name}, ${expected.source}`, () => {
  const folder = join(artifact(), 'dist');
  put(folder, name, text);
  assert.match(check(folder).join('\n'), expected);
});

for (const name of ['resume.pdf', '404.html', '_headers', 'index.html']) test(`refused without ${name}`, () => {
  const folder = join(artifact(), 'dist');
  rmSync(join(folder, name));
  assert.match(check(folder).join('\n'), /is missing/);
});

test('a link is refused, and not followed', (t) => {
  const folder = join(artifact(), 'dist');
  try { symlinkSync(join(process.cwd(), 'package.json'), join(folder, 'robots.txt')); } catch { return t.skip('Windows allows no links here'); }
  assert.match(check(folder).join('\n'), /robots.txt is a link/);
});

test('an artifact is what its manifest says, from where it should be', () => {
  const folder = artifact(), manifest = pack(folder, from);
  assert.deepEqual(verify(folder, manifest, { ...from, site: '' }), []);
  assert.match(verify(folder, manifest, { commit: 'b'.repeat(40) }).join(), /has commit a+, not b+/);
  assert.match(verify(folder, manifest, { run: 13 }).join(), /has run 12, not 13/);
  assert.match(verify(folder, manifest, { repository: 'someone/else' }).join(), /repository/);
  assert.match(verify(folder, manifest, { site: 'https://www.a.dev' }).join(), /site/);
});

test('changed, added and removed files are noticed', () => {
  const folder = artifact(), manifest = pack(folder, from);
  writeFileSync(join(folder, 'dist/index.html'), 'changed');
  put(folder, 'dist/about/index.html', 'added');
  rmSync(join(folder, 'dist/work/index.html'));
  const said = verify(folder, manifest).join('\n');
  for (const one of [/dist\/index.html is not what/, /about\/index.html is not in the manifest/, /work\/index.html is in the manifest and not/]) assert.match(said, one);
});

test('only the site and the newsletter belong in an artifact', () => {
  const folder = artifact();
  put(folder, 'newsletter/index.js', 'export default {}');
  assert.deepEqual(verify(folder, pack(folder, from)), []);
  // Would run beside the token of a deploy
  put(folder, 'wrangler.jsonc', '{"build":{"command":"steal"}}');
  assert.match(verify(folder, pack(folder, from)).join(), /wrangler.jsonc does not belong/);
});

test('a broken manifest is refused', () => {
  const folder = artifact(), manifest = pack(folder, from);
  for (const bad of [null, {}, { files: null }, { ...manifest, commit: 'main' }, { ...manifest, run: '1; rm' }, { ...manifest, repository: '../x y' }, { ...manifest, files: {} }]) assert.notDeepEqual(verify(folder, bad), []);
  assert.notDeepEqual(verify(folder, { ...manifest, files: Object.assign(Object.create({ 'dist/index.html': 'x' }), {}) }), []);
});
