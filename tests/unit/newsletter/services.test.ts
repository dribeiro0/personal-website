/** The real Worker with its real adapters, and a made-up internet: Turnstile and beehiiv in every mood. */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { beehiiv } from '../../../workers/newsletter/src/beehiiv.ts';
import worker, { type Env } from '../../../workers/newsletter/src/index.ts';
import { TEST_TOKEN } from '../../../workers/newsletter/src/pretend.ts';
import { turnstile } from '../../../workers/newsletter/src/turnstile.ts';
import { EMAIL, HOST, IP, TOKEN, ask, good, internet, listen, type Sent } from './kit.ts';

const SECRET = 'secret-of-turnstile', KEY = 'key-of-beehiiv', PUBLICATION = 'pub_00000000-0000-0000-0000-000000000000';
const env: Env = { HOSTNAMES: `other.example, ${HOST}`, LIMITER: { limit: async () => ({ success: true }) }, MAILBOX: { limit: async () => ({ success: true }) }, TURNSTILE_SECRET: SECRET, BEEHIIV_API_KEY: KEY, BEEHIIV_PUBLICATION_ID: PUBLICATION };
const passed = { success: true, hostname: HOST, action: 'subscribe', challenge_ts: '2026-12-25T00:00:00Z', 'error-codes': [] };
const kept = (status: string) => Response.json({ data: { id: 'sub_1', email: EMAIL, status } });
const atTurnstile = ({ url }: Sent) => url.startsWith('https://challenges.cloudflare.com/');
/** Turnstile says one thing and beehiiv another. */
const world = (challenge: unknown, service: () => Response | Error | undefined = () => kept('pending')) => internet((sent) => (atTurnstile(sent) ? (challenge instanceof Response || challenge instanceof Error ? challenge : Response.json(challenge)) : service()));
const outcome = async (changes: Partial<Env> = {}) => { const said = await worker.fetch(ask(), { ...env, ...changes }); return [said.status, await said.text()]; };
const ACCEPTED = [202, '{"ok":true}'], REFUSED = [403, '{"error":"challenge"}'], DOWN = [503, '{"error":"unavailable"}'];

let log: string[];
beforeEach(() => { log = listen(); });
afterEach(() => {
  // After every test here, whatever happened in it
  for (const line of log) for (const secret of [EMAIL, TOKEN, SECRET, KEY, PUBLICATION, IP, 'Silva']) assert.ok(!line.includes(secret), line);
  mock.restoreAll();
});

test('what is sent, and to whom', async () => {
  const sent = world(passed);
  assert.deepEqual(await outcome(), ACCEPTED);
  assert.equal(sent.length, 2);
  assert.equal(sent[0].url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  // The IP is not among it
  assert.deepEqual(sent[0].body, { secret: SECRET, response: TOKEN });
  assert.equal(sent[1].url, `https://api.beehiiv.com/v2/publications/${PUBLICATION}/subscriptions`);
  assert.equal(sent[1].headers.get('authorization'), `Bearer ${KEY}`);
  assert.deepEqual(sent[1].body, { email: EMAIL, double_opt_override: 'on', reactivate_existing: false, send_welcome_email: false, utm_source: 'website', utm_campaign: 'journal' });
  assert.deepEqual(sent.map(({ redirect }) => redirect), ['manual', 'manual']);
});
test('nobody can tell a new address from a known one', async () => {
  const seen = new Set<string>();
  for (const status of ['validating', 'pending', 'active', 'inactive', 'paused', 'needs_attention', 'invalid']) {
    world(passed, () => kept(status));
    const said = await worker.fetch(ask(), env);
    seen.add(JSON.stringify([said.status, [...said.headers], await said.text()]));
    mock.restoreAll();
  }
  assert.equal(seen.size, 1);
});
test('a token that is expired, used, invented, or from elsewhere is no good', async () => {
  for (const challenge of [{ success: false, 'error-codes': ['timeout-or-duplicate'] }, { success: false, 'error-codes': ['invalid-input-response'] }, { ...passed, hostname: 'evil.example' }, { ...passed, hostname: 'other.example' }, { ...passed, hostname: undefined }, { ...passed, action: 'login' }, { ...passed, action: undefined }]) {
    const sent = world(challenge);
    assert.deepEqual(await outcome(), REFUSED);
    assert.equal(sent.length, 1);
    mock.restoreAll();
    log = listen();
  }
});
test('the same token does not work twice', async () => {
  const used = new Set();
  internet((sent) => (atTurnstile(sent) ? Response.json(used.has(sent.body.response) ? { success: false, 'error-codes': ['timeout-or-duplicate'] } : (used.add(sent.body.response), passed)) : kept('pending')));
  assert.deepEqual([await outcome(), await outcome()], [ACCEPTED, REFUSED]);
});
test('when Turnstile cannot be asked, nobody gets in', async () => {
  for (const challenge of [{ success: false, 'error-codes': ['invalid-input-secret'] }, { success: false, 'error-codes': ['internal-error'] }, { success: false }, { success: 'true' }, null, new Response('<html>', { status: 502 }), new Response(null, { status: 302, headers: { location: 'https://evil.example' } }), new TypeError('fetch failed')]) {
    const sent = world(challenge);
    assert.deepEqual(await outcome(), DOWN);
    assert.equal(sent.length, 1);
    mock.restoreAll();
    log = listen();
  }
});
test('when beehiiv says no, or something odd, nothing of it is passed on', async () => {
  const errors = JSON.stringify({ errors: [{ message: `${EMAIL} is already subscribed` }] });
  const moods: [() => Response | Error, string][] = [
    ...[400, 401, 403, 404, 422, 429, 500, 502, 503].map((status): [() => Response, string] => [() => new Response(errors, { status }), 'provider_refused']),
    [() => new Response(null, { status: 302, headers: { location: 'https://evil.example' } }), 'provider_refused'],
    [() => new Response('not JSON'), 'provider_unclear'], [() => Response.json(null), 'provider_unclear'], [() => Response.json({}), 'provider_unclear'],
    [() => new TypeError(`fetch failed for ${EMAIL}`), 'provider_unreachable'],
  ];
  for (const [mood, word] of moods) {
    world(passed, mood);
    assert.deepEqual(await outcome(), DOWN);
    assert.ok(log.at(-1)!.includes(word), log.at(-1));
    mock.restoreAll();
    log = listen();
  }
});
test('neither service is waited for long', async () => {
  internet(() => undefined);
  const words: string[] = [], report = (what: string) => { words.push(what); };
  assert.equal(await turnstile({ secret: SECRET, report, patience: 20 })(TOKEN, HOST), 'unavailable');
  assert.equal(await beehiiv({ key: KEY, publication: PUBLICATION, report, patience: 20 }).subscribe({ email: EMAIL, source: 'journal' }), 'unavailable');
  assert.deepEqual(words, ['challenge_unavailable', 'provider_timeout']);
});
test('with anything missing it turns everyone away and asks nobody', async () => {
  const sent = world(passed);
  for (const name of Object.keys(env)) assert.deepEqual(await outcome({ [name]: undefined }), DOWN, name);
  for (const changes of [{ HOSTNAMES: ' , ' }, { TURNSTILE_SECRET: '' }, { BEEHIIV_PUBLICATION_ID: 'pub_1/../../posts' }]) assert.deepEqual(await outcome(changes), DOWN);
  assert.equal(sent.length, 0);
  assert.ok(log.every((line) => line.includes('not_configured')));
});
test('test keys and the test token open nothing in production', async () => {
  // What Cloudflare answers for its published test secret: https://developers.cloudflare.com/turnstile/troubleshooting/testing/
  const sent = world({ success: true, 'error-codes': [], challenge_ts: '2026-12-25T00:00:00Z', hostname: 'example.com' });
  const said = await worker.fetch(ask({ ...good, token: TEST_TOKEN }), { ...env, TURNSTILE_SECRET: '1x0000000000000000000000000000000AA' });
  assert.equal(said.status, 403);
  assert.equal(sent.length, 1);
});
