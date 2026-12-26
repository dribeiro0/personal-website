/** The Worker as wrangler builds it, in Cloudflare's own runtime on this computer. Needs no account and no internet. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, afterEach, mock, test } from 'node:test';
import { createTestHarness, unstable_readConfig } from 'wrangler';
import { TEST_TOKEN } from '../../../workers/newsletter/src/pretend.ts';
import { OPEN, TEST_KEY, hosts, siteKeyFor } from '../../../workers/newsletter/src/shared.ts';
import { EMAIL, IP, TOKEN, good, internet } from './kit.ts';

process.env.WRANGLER_SEND_METRICS = 'false';
const CONFIG = resolve('workers/newsletter/wrangler.jsonc');
const configOf = (env?: string) => unstable_readConfig({ config: CONFIG, env }, { hideWarnings: true });
const folder = mkdtempSync(join(tmpdir(), 'newsletter-'));
after(() => rmSync(folder, { recursive: true, force: true }));
afterEach(() => mock.restoreAll());

const SECRETS = { TURNSTILE_SECRET: 'secret-of-turnstile', BEEHIIV_API_KEY: 'key-of-beehiiv', BEEHIIV_PUBLICATION_ID: 'pub_0' };
const start = async (env: string, secrets: Record<string, string>, run: (server: ReturnType<typeof createTestHarness>) => Promise<void>) => {
  const server = createTestHarness({ workers: [{ configPath: CONFIG, env, secrets }] });
  try { await server.listen(); await run(server); } finally { await server.close(); }
};
const send = (body: object, headers = {}) => ({ method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': IP, ...headers } });

test('on a computer: nothing leaves it, and the limit counts', async () => {
  await start('local', {}, async (server) => {
    const sent = internet(() => new Error('there is no internet here'));
    const { url } = await server.listen(), at = `http://localhost:${url.port}/api/newsletter/subscribe`, origin = new URL(at).origin;
    const ask = async (body: object, headers = {}) => { const said = await server.fetch(at, send(body, { origin, ...headers })); return [said.status, await said.text()]; };
    const real = { ...good, token: TEST_TOKEN };
    assert.deepEqual(await ask(real), [202, '{"ok":true}']);
    assert.deepEqual(await ask(good), [403, '{"error":"challenge"}']);
    assert.deepEqual(await ask({ ...real, email: 'down@example.com' }), [503, '{"error":"unavailable"}']);
    assert.deepEqual(await ask({ ...real, email: 'nobody' }), [400, '{"error":"email"}']);
    assert.deepEqual(await ask(real, { origin: 'https://evil.example' }), [403, '{"error":"origin"}']);
    const got = await server.fetch(at);
    assert.deepEqual([got.status, got.headers.get('allow')], [405, 'POST']);
    assert.equal((await server.fetch(`http://localhost:${url.port}/api/newsletter/list`)).status, 404);
    // Ten a minute. A new minute may begin meanwhile, so it is given more than one
    const many = [];
    for (let n = 0; n < 25; n++) many.push((await ask({ ...real, email: `one${n}@example.com` }))[0]);
    assert.ok(many.includes(429), many.join());
    // Two a minute for one mailbox, whoever asks and however it is spelled
    const same = [];
    for (let n = 0; n < 6; n++) same.push((await ask({ ...real, email: `an.a+${n}@gmail.com` }, { 'cf-connecting-ip': `198.51.100.${n}` }))[0]);
    assert.ok(same.includes(202) && same.includes(429), same.join());
    // Someone else is not held up
    assert.equal((await ask({ ...real, email: 'else@example.com' }, { 'cf-connecting-ip': '2001:db8::1' }))[0], 202);
    // On any host but this computer it answers to nobody
    assert.equal((await server.getWorker().fetch('https://www.placeholder.invalid/api/newsletter/subscribe', send(real, { origin: 'https://www.placeholder.invalid' }))).status, 403);
    assert.ok(!JSON.stringify(server.getLogs()).includes(EMAIL));
    assert.equal(sent.length, 0);
  });
});

for (const env of ['staging', 'production']) {
  test(`${env}: the real thing, with a made-up internet`, async () => {
    const host = configOf(env).vars.HOSTNAMES as string, at = `https://${host}/api/newsletter/subscribe`;
    await start(env, SECRETS, async (server) => {
      const asked: string[] = [];
      const sent = internet(({ url, body }) => {
        asked.push(new URL(url).hostname);
        return url.includes('siteverify') ? Response.json(body.response === TOKEN ? { success: true, hostname: host, action: 'subscribe' } : { success: false, 'error-codes': ['invalid-input-response'] }) : Response.json({ data: { id: 'sub_1', status: 'active' } });
      });
      // Straight to the Worker: on the way through wrangler's own server https becomes http
      const ask = async (body: object) => { const said = await server.getWorker().fetch(at, send(body, { origin: `https://${host}` })); return [said.status, await said.text()]; };
      assert.deepEqual(await ask(good), [202, '{"ok":true}']);
      assert.deepEqual(asked, ['challenges.cloudflare.com', 'api.beehiiv.com']);
      assert.equal(sent[1].body.double_opt_override, 'off');
      // What a computer accepts is nothing here
      assert.deepEqual(await ask({ ...good, token: TEST_TOKEN }), [403, '{"error":"challenge"}']);
      const log = JSON.stringify(server.getLogs());
      assert.ok(log.includes('accepted'));
      for (const secret of [EMAIL, TOKEN, IP, ...Object.values(SECRETS)]) assert.ok(!log.includes(secret), secret);
    });
  });
  test(`${env}: what would be deployed has no way to pretend`, () => {
    const out = join(folder, env);
    execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--dry-run', '--env', env, '--config', CONFIG, '--outdir', out], { stdio: 'pipe', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
    const code = readdirSync(out).filter((name) => /\.(js|map)$/.test(name)).map((name) => readFileSync(join(out, name), 'utf8')).join('\n');
    assert.ok(code.includes('api.beehiiv.com'));
    for (const word of ['pretendVerify', 'pretendNewsletter', TEST_TOKEN, 'down@', 'src/local']) assert.ok(!code.includes(word), word);
  });
}

test('the settings keep it out of reach and quiet', () => {
  for (const env of [undefined, 'local', 'staging', 'production']) {
    const config = configOf(env);
    assert.deepEqual([config.workers_dev, config.preview_urls, config.observability?.logs?.invocation_logs], [false, false, false], env);
    assert.equal(config.main!.endsWith('local.ts'), env === 'local');
    assert.deepEqual([config.kv_namespaces, config.d1_databases, config.r2_buckets], [[], [], []]);
  }
  const real = ['staging', 'production'].map(configOf);
  for (const { vars, routes, ratelimits, secrets } of real) {
    assert.deepEqual(Object.keys(vars), ['HOSTNAMES']);
    assert.deepEqual(secrets?.required?.toSorted(), Object.keys(SECRETS).sort());
    assert.deepEqual(ratelimits.map(({ name }) => name), ['LIMITER', 'MAILBOX']);
    // Every route is for one of its hosts, and only for this
    for (const route of routes!) assert.ok((vars.HOSTNAMES as string).split(',').some((host) => (route as { pattern: string }).pattern === `${host.trim()}/api/newsletter/*`));
  }
  // Counted apart
  assert.equal(new Set(real.flatMap(({ ratelimits }) => ratelimits.map((one) => one.namespace_id))).size, 4);
  assert.deepEqual([configOf().routes ?? [], configOf('local').routes ?? []], [[], []]);
});
test('the test key is for this computer only, and every other host has a Worker that knows it', () => {
  const known = ['staging', 'production'].flatMap((env) => (configOf(env).vars.HOSTNAMES as string).split(',').map((host) => host.trim()));
  for (const host of hosts) {
    if (host === 'localhost' || host === '127.0.0.1') assert.equal(siteKeyFor(host), TEST_KEY);
    else { if (OPEN) assert.match(siteKeyFor(host)!, /^0x[\w-]+$/); else assert.equal(siteKeyFor(host), undefined); assert.ok(known.includes(host), host); }
  }
  for (const host of ['example.com', 'www.placeholder.invalid', 'constructor', '__proto__', '']) assert.equal(siteKeyFor(host), undefined);
});
