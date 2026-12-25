/** The contract of the one address: what gets in, what does not, and what a stranger can learn. */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { addressIn, answer, callerOf, mailboxOf } from '../../../workers/newsletter/src/handler.ts';
import { ADDRESS, EMAIL, HOST, IP, TOKEN, ask, good, listen, parts } from './kit.ts';

let log: string[];
beforeEach(() => { log = listen(); });
afterEach(() => mock.restoreAll());
/** Status and error, and that nothing behind the handler was reached. */
const refused = async (request: Request, status: number, error: string) => {
  const { calls, all } = parts(), said = await answer(request, all);
  assert.deepEqual([said.status, await said.json()], [status, { error }]);
  assert.deepEqual(calls, []);
  return said;
};

test('a sign-up is checked and passed on, exactly as typed', async () => {
  const { calls, all } = parts(), said = await answer(ask({ ...good, email: ` ${EMAIL}\n` }), all);
  assert.deepEqual([said.status, await said.json()], [202, { ok: true }]);
  assert.deepEqual(calls, [[TOKEN, HOST], { email: EMAIL, source: 'journal' }]);
});
test('every answer is private, for this page only, and not kept', async () => {
  for (const request of [ask(), ask({}), ask(good, { url: `${ADDRESS}/x` }), ask(good, { method: 'GET' })]) {
    const { headers } = await answer(request, parts().all);
    assert.equal(headers.get('cache-control'), 'no-store');
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.match(headers.get('content-security-policy')!, /default-src 'none'/);
    assert.deepEqual([...headers.keys()].filter((name) => name.startsWith('access-control')), []);
  }
});
test('nothing else is there', async () => {
  for (const path of ['/', '/api/newsletter', '/api/newsletter/subscribe/', '/api/newsletter/list', '/api/newsletter/health', '/api//newsletter/subscribe', '/API/newsletter/subscribe']) await refused(ask(good, { url: `https://${HOST}${path}` }), 404, 'not_found');
});
test('only POST', async () => {
  for (const method of ['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const { calls, all } = parts(), said = await answer(ask(good, { method }), all);
    assert.deepEqual([said.status, said.headers.get('allow'), calls.length], [405, 'POST', 0], method);
  }
});
test('only from the site itself', async () => {
  for (const headers of [{ origin: 'https://evil.example' }, { origin: undefined }, { origin: 'null' }, { origin: `http://${HOST}` }, { origin: `https://${HOST}.evil.example` }, { origin: `https://${HOST}:8443` }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { 'sec-fetch-site': 'none' }]) await refused(ask(good, { headers }), 403, 'origin');
  // A host that is not on the list, and the right one without encryption
  await refused(ask(good, { url: 'https://other.example/api/newsletter/subscribe' }), 403, 'origin');
  await refused(ask(good, { url: ADDRESS.replace('https', 'http') }), 403, 'origin');
  // Older browsers do not send Sec-Fetch-Site
  assert.equal((await answer(ask(good, { headers: { 'sec-fetch-site': undefined } }), parts().all)).status, 202);
});
test('only JSON', async () => {
  for (const type of [undefined, 'text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/jsonp', 'text/plain; application/json', 'application/json; charset=utf-16']) await refused(ask(new Uint8Array(new TextEncoder().encode(JSON.stringify(good))), { headers: { 'content-type': type } }), 415, 'type');
  assert.equal((await answer(ask(good, { headers: { 'content-type': 'Application/JSON; charset=UTF-8' } }), parts().all)).status, 202);
});
test('nothing large, whether or not it says so', async () => {
  await refused(ask({ ...good, token: 'x'.repeat(5000) }), 413, 'size');
  await refused(ask(good, { headers: { 'content-length': '999999999' } }), 413, 'size');
  // Endless, and silent about it: reading stops
  let given = 0, stopped = false;
  const endless = new ReadableStream({ pull: (to) => { given++; to.enqueue(new Uint8Array(1024)); }, cancel: () => { stopped = true; } });
  await refused(ask(endless), 413, 'size');
  assert.ok(given < 10 && stopped);
});
test('exactly three fields, each as it should be', async () => {
  const { email, source, token } = good;
  const bad: unknown[] = ['', '{', 'null', '[]', '"text"', '3', {}, { email, source }, { email, token }, { source, token }, { ...good, name: 'x' }, { ...good, reactivate_existing: true }, { ...good, email: [email] }, { ...good, email: { a: 1 } }, { ...good, email: null }, { ...good, source: 'about' }, { ...good, source: '__proto__' }, { ...good, source: ['journal'] }, { ...good, token: '' }, { ...good, token: 7 }, { ...good, token: 'x'.repeat(2049) }, `{"email":"${email}","source":"journal","token":"t","__proto__":{}}`, new Uint8Array([0x7b, 0xff, 0xfe, 0x7d])];
  for (const body of bad) await refused(ask(body), 400, 'request');
  assert.equal((await answer(ask({ ...good, token: 'x'.repeat(2048) }), parts().all)).status, 202);
});
test('an address is one that people have', async () => {
  for (const email of ['a@b.co', 'first.last+tag@sub.example.com', "o'neil@example.ie", 'x_y-z@xn--bcher-kva.example', `${'a'.repeat(64)}@example.com`]) assert.equal(addressIn(email), email);
  const bad = ['', ' ', 'plain', '@example.com', 'a@', 'a@b', 'a@localhost', 'a@@b.co', 'a b@example.com', 'a@exa mple.com', '.a@example.com', 'a.@example.com', 'a..b@example.com', 'a@-b.com', 'a@b-.com', 'a@b..com', 'a@.com', 'a@b.c', 'a@127.0.0.1', 'a@[127.0.0.1]', '"a b"@example.com', 'Ana <a@example.com>', 'a@example.com,b@example.com', 'a@example.com;b@example.com', 'a@example.com\r\nBcc: b@example.com', 'a\n@example.com', 'a@example.com\0', 'a@example.com%0ab', 'josé@example.com', 'a@exämple.com', `${'a'.repeat(65)}@example.com`, `a@${`${'b'.repeat(60)}.`.repeat(5)}com`];
  for (const email of bad) { assert.equal(addressIn(email), undefined, JSON.stringify(email)); await refused(ask({ ...good, email }), 400, 'email'); }
  // Long and hostile, and answered at once
  const began = performance.now();
  addressIn(`${'a.'.repeat(120)}@${'a-'.repeat(1000)}`);
  addressIn(`a@${'a'.repeat(240)}!`);
  assert.ok(performance.now() - began < 50);
});
test('too many tries wait, and cost nothing further', async () => {
  const keys: string[] = [], { calls, all } = parts({ limiter: { limit: async ({ key }) => ({ success: keys.push(key) <= 2 }) } });
  const said = [];
  for (let n = 0; n < 3; n++) said.push(await answer(ask(), all));
  assert.deepEqual(said.map(({ status }) => status), [202, 202, 429]);
  assert.equal(said[2].headers.get('retry-after'), '60');
  assert.deepEqual(await said[2].json(), { error: 'busy' });
  assert.deepEqual(keys, [IP, IP, IP]);
  assert.equal(calls.length, 4);
});
test('one IPv6 network counts as one caller', () => {
  assert.equal(callerOf('2001:DB8:0:12::1'), '2001:db8:0:12');
  assert.equal(callerOf('2001:0db8:0000:0012:aaaa:bbbb:cccc:dddd'), '2001:db8:0:12');
  assert.equal(callerOf('2001:db8::1'), '2001:db8:0:0');
  assert.equal(callerOf('::1'), '0:0:0:0');
  assert.equal(callerOf('::ffff:203.0.113.7'), '::ffff:203.0.113.7');
  assert.equal(callerOf(IP), IP);
});
test('without a passed check nobody gets in', async () => {
  for (const [verdict, status, error] of [['refused', 403, 'challenge'], ['unavailable', 503, 'unavailable'], [undefined, 503, 'unavailable']] as const) {
    const { calls, all } = parts({ verify: async () => verdict as never }), said = await answer(ask(), all);
    assert.deepEqual([said.status, await said.json(), calls], [status, { error }, []]);
  }
});
test('whatever breaks behind it, the answer is the same and says nothing', async () => {
  const boom = async () => { throw new Error(`could not send to ${EMAIL}`); };
  for (const change of [{ newsletter: { subscribe: async () => 'unavailable' as const } }, { newsletter: { subscribe: boom } }, { verify: boom }, { limiter: { limit: boom } }]) {
    const said = await answer(ask(), parts(change).all);
    assert.deepEqual([said.status, await said.json()], [503, { error: 'unavailable' }]);
  }
  assert.equal((await answer(ask(), undefined)).status, 503);
});
test('the log never holds an address, a token, an IP or what was sent', async () => {
  const boom = async () => { throw new Error(EMAIL); };
  for (const change of [{}, { verify: async () => 'refused' as const }, { newsletter: { subscribe: boom } }, { limiter: { limit: async () => ({ success: false }) } }]) await answer(ask(), parts(change).all);
  for (const body of [{ ...good, email: `${EMAIL} x` }, { ...good, more: EMAIL }, `{${EMAIL}`]) await answer(ask(body), parts().all);
  await answer(ask(good, { headers: { origin: `https://${EMAIL}` } }), parts().all);
  await answer(ask(), undefined);
  assert.equal(log.length, 9);
  for (const line of log) assert.match(line, /^\{"at":"newsletter","what":"[a-z_]+","status":\d{3}\}$/);
});

test('one mailbox under many spellings is counted as one, by its hash, and only after the challenge', async () => {
  const keys: string[] = [], { calls, all } = parts({ mailbox: { limit: async ({ key }) => ({ success: keys.push(key) <= 2 }) } });
  const answers = [];
  for (const email of ['v.ictim@gmail.com', 'VICTIM+1@gmail.com', 'victim@googlemail.com']) answers.push((await answer(ask({ ...good, email }), all)).status);
  assert.deepEqual(answers, [202, 202, 429]);
  assert.equal(new Set(keys).size, 1);
  assert.match(keys[0], /^[0-9a-f]{64}$/);
  assert.equal(calls.filter((one) => !Array.isArray(one)).length, 2);
  // Dots mean something elsewhere
  assert.notEqual(await mailboxOf('a.b@example.com'), await mailboxOf('ab@example.com'));
  keys.length = 0;
  await answer(ask(), { ...all, verify: async () => 'refused' });
  assert.deepEqual(keys, []);
});
