import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hide } from '../../../tools/release/say.mjs';

// Made up, and put together here so that no scan takes them for real ones
const token = `cfat_${'Ab1'.repeat(12)}`, secret = `cfast_${'9zQ'.repeat(14)}`, signed = `${'eyJ'}hbGciOiJub25lIn0.${'eyJ'}zdWIiOiJub2JvZHkifQ.c2lnbmF0dXJl`;

for (const [name, text, part] of [
  ['a token of Cloudflare', `Error: token ${token} is not allowed`, token],
  ['the secret of a service token', `CF-Access-Client-Secret: ${secret}`, secret],
  ['a sign-in in a cookie', `cookie: a=1; CF_Authorization=${signed}`, signed],
  ['a sign-in on its own', `got ${signed} back`, signed],
  ['what a header carries', 'authorization: Bearer abcdefgh12345678', 'abcdefgh12345678'],
  ['a cookie being set', 'Set-Cookie: session=abcdef123456; Path=/', 'abcdef123456'],
  ['what a sign-in page takes along', 'https://team.cloudflareaccess.com/cdn-cgi/access/login/x?kid=0123abcd4567&meta=abc.def.ghi&redirect_url=%2F', '0123abcd4567'],
]) test(`hidden: ${name}`, () => { const said = hide(text, {}); assert.ok(!said.includes(part), said); assert.match(said, /\[hidden\]/); });

test('whatever this process was given as a key is hidden, however it looks', () => {
  assert.equal(hide('it said plain-and-odd here', { CLOUDFLARE_API_TOKEN: 'plain-and-odd', HOME: 'said' }), 'it said [hidden] here');
});
test('what helps stays: versions, commits, addresses, hashes, headers without keys', () => {
  const text = 'staging, site: version 3fa1472f-1ad3-43c8-9132-6ad8fabd795d commit 24e9f6111156e2f479e78278b3ab0bcf9a490c84 at https://staging.d-ribeiro.com/work?a=1 has cache-control "public, max-age=0"';
  assert.equal(hide(text, {}), text);
});
