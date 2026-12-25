import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { after, mock, test } from 'node:test';
import { pack } from '../../../tools/release/artifact.mjs';
import { addressOfFile, closed, headersFor, look } from '../../../tools/release/smoke.mjs';
import { artifact, HEADERS, put } from './kit.ts';

const servers: ReturnType<typeof createServer>[] = [];
after(() => { for (const one of servers) one.close(); });
const serve = async (work: RequestListener) => {
  const one = createServer(work);
  servers.push(one);
  await new Promise<void>((ready) => one.listen(0, '127.0.0.1', ready));
  return `http://127.0.0.1:${(one.address() as AddressInfo).port}`;
};
type Answer = { status?: number; body?: string | Buffer; headers?: Record<string, string> };
/** Answers like the host. `odd` changes what one address says. */
const host = (folder: string, odd: Record<string, Answer> = {}) => serve((request, answer) => {
  const path = new URL(request.url!, 'http://x').pathname, headers = { 'cache-control': 'public, max-age=0, must-revalidate', ...headersFor(HEADERS, path) };
  assert.equal(request.method, 'GET', 'only ever reads');
  let now: Answer;
  if (path === '/work/') now = { status: 307, headers: { location: `/work${new URL(request.url!, 'http://x').search}` } };
  else try {
    if (path === '/_headers' || path === '/404.html') throw new Error();
    now = { body: readFileSync(join(folder, 'dist', path === '/' || !path.includes('.') ? `${path}/index.html` : path)) };
  } catch { now = { status: 404, body: 'none' }; }
  now = { ...now, ...odd[path], headers: { ...headers, ...now.headers, ...odd[path]?.headers } };
  answer.writeHead(now.status ?? 200, now.headers).end(now.body);
});
const packed = () => { const folder = artifact(); writeFileSync(join(folder, 'manifest.json'), JSON.stringify(pack(folder, { repository: 'a/b', commit: 'a'.repeat(40), run: 1 }))); return folder; };

test('a site as it was released', async () => {
  const folder = packed();
  assert.deepEqual(await look(await host(folder), { folder }), []);
  assert.deepEqual(await look(await host(folder)), [], 'and without its files at hand');
});

for (const [name, odd, expected] of [
  ['a page changed on the way', { '/': { body: 'home and a script' } }, /not the file that was released.*Email Address Obfuscation/],
  ['another résumé', { '/resume.pdf': { body: '%PDF-' } }, /resume.pdf is not the file/],
  ['a missing header', { '/work': { headers: { 'content-security-policy': '' } } }, /content-security-policy/],
  ['hashed files not kept', { '/_astro/main.B-5vaq-i.js': { headers: { 'cache-control': 'no-store' } } }, /cache-control/],
  ['a preview', { '/preview': { status: 200 } }, /\/preview answers 200/],
  ['the headers as a file', { '/_headers': { status: 200 } }, /\/_headers answers 200/],
  ['wrong addresses answered as if right', { '/no-such-page': { status: 200 } }, /wrong address answers 200/i],
  ['/work/ leading elsewhere', { '/work/': { headers: { location: 'https://elsewhere.invalid/work?a=1' } } }, /does not lead to \/work/],
] as [string, Record<string, Answer>, RegExp][]) test(`noticed: ${name}`, async () => {
  const folder = packed();
  assert.match((await look(await host(folder, odd), { folder })).join('\n'), expected);
});

test('an earlier version is told apart from a later one, as after a rollback', async () => {
  const before = packed(), later = artifact();
  put(later, 'dist/work/index.html', 'work, changed');
  writeFileSync(join(later, 'manifest.json'), JSON.stringify(pack(later, { repository: 'a/b', commit: 'b'.repeat(40), run: 2 })));
  const site = await host(before);
  assert.deepEqual(await look(site, { folder: before }), []);
  assert.match((await look(site, { folder: later })).join(), /\/work is not the file/);
});

test('the newsletter has to be the one that answers', async () => {
  const folder = packed(), api = '/api/newsletter/subscribe';
  assert.match((await look(await host(folder), { folder, newsletter: true })).join(), /newsletter does not answer/);
  assert.deepEqual(await look(await host(folder, { [api]: { status: 405, headers: { allow: 'POST' } } }), { folder, newsletter: true }), []);
});

test('closed means that every address asks for a sign-in', async () => {
  const signIn = { location: 'https://team.cloudflareaccess.com/cdn-cgi/access/login/x' };
  assert.deepEqual(await closed(await serve((_, answer) => answer.writeHead(302, signIn).end())), []);
  assert.deepEqual(await closed(await serve((_, answer) => answer.writeHead(403).end())), []);
  assert.equal((await closed(await host(packed()))).length, 6);
  const but = (path: string, headers: Record<string, string> = {}, status = 200) => serve((request, answer) => (request.url === path ? answer.writeHead(status, headers) : answer.writeHead(302, signIn)).end());
  assert.match((await closed(await but('/resume.pdf'))).join(), /resume.pdf is open/);
  assert.match((await closed(await but('/no-such-page', {}, 404))).join(), /no-such-page is open/);
  assert.match((await closed(await but('/', { location: 'https://cloudflareaccess.com.elsewhere.invalid/' }, 302))).join(), /\/ is open/);
});

test('the sign-in goes to the site and never along a redirect', async () => {
  const got: (string | string[] | undefined)[] = [];
  const elsewhere = await serve((request, answer) => { got.push(request.headers['cf-access-client-secret']); answer.end(); });
  await look(await serve((_, answer) => answer.writeHead(302, { location: elsewhere }).end()), { access: { id: 'id', secret: 'made-up' } });
  assert.deepEqual(got, []);
});

test('nor over plain http', async () => {
  const sent: { url: string; secret: string | null }[] = [];
  const asked = mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => { sent.push({ url: String(url), secret: new Headers(init.headers).get('cf-access-client-secret') }); return new Response(null, { status: 404 }); });
  try { await look('https://a.dev', { access: { id: 'id', secret: 'made-up' } }); } finally { asked.mock.restore(); }
  assert.deepEqual(sent.filter(({ url }) => url.startsWith('http:')).map(({ secret }) => secret), [null]);
  assert.ok(sent.some(({ url, secret }) => url.startsWith('https:') && secret === 'made-up'));
});

test('headers and addresses as the host reads them', () => {
  assert.deepEqual(headersFor('# a note\n/*\n  A: 1\n  X-Robots-Tag: noindex\n/b/*\n  B: 2\n  X-Robots-Tag: nosnippet\n/c\n  C: 3', '/b/x'), { a: '1', b: '2', 'x-robots-tag': 'noindex, nosnippet' });
  assert.deepEqual(['index.html', 'work/index.html', 'resume.pdf', '_headers', '404.html'].map(addressOfFile), ['/', '/work', '/resume.pdf', undefined, undefined]);
});
