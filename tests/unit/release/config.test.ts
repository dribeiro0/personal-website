import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, newsletterFits, parse, read, unsafe } from '../../../tools/release/config.mjs';
import { siteFrom } from '../../../tools/release/site.mjs';

const now = () => read('site');
const elsewhere = () => { const one = now(); one.env.production.routes[0].pattern = 'www.a.dev'; one.env.staging.routes[0].pattern = 'staging.a.dev'; return one; };
const letters = (pattern: string) => { const one = read('newsletter'); for (const [target, to] of [['staging', pattern], ['production', 'www.a.dev/api/newsletter/*']]) Object.assign(one.env[target], { routes: [{ pattern: to, zone_name: 'a.dev' }], vars: { HOSTNAMES: to.split('/')[0] } }); return one; };

test('comments and trailing commas are read, and text in quotes is left alone', () =>
  assert.deepEqual(parse('{ // one\n "a": "https://x/*,}", /* two\n */ "b": [1, 2,], }'), { a: 'https://x/*,}', b: [1, 2] }));

test('the configuration in the repository is safe, also on another domain', () => {
  assert.deepEqual(unsafe('site', now()), []);
  assert.deepEqual(unsafe('site', elsewhere()), []);
  assert.deepEqual(unsafe('newsletter', letters('staging.a.dev/api/newsletter/*')), []);
});

for (const [name, change] of Object.entries({
  'production on workers.dev': (one) => { one.env.production.workers_dev = true; },
  'staging on workers.dev': (one) => { one.env.staging.workers_dev = true; },
  'addresses for single versions': (one) => { one.env.staging.preview_urls = true; },
  'an address without an environment': (one) => { one.workers_dev = true; },
  'a route without an environment': (one) => { one.routes = ['www.a.dev/*']; },
  'a command that runs while deploying': (one) => { one.build = { command: 'x' }; },
  'a command in one environment': (one) => { one.env.production.build = { command: 'x' }; },
  'a script': (one) => { one.main = 'x.js'; },
  'a hostname for everything': (one) => { one.env.production.routes[0].pattern = '*.a.dev'; },
  'the same name twice': (one) => { one.env.staging.name = one.env.production.name; },
  'files from somewhere else': (one) => { one.assets.directory = '../'; },
  'a setting that nobody looked at': (one) => { one.env.production.logpush = true; },
  'no staging': (one) => { delete one.env.staging; },
} as Record<string, (one: ReturnType<typeof now>) => void>)) test(`unsafe: ${name}`, () => { const one = now(); change(one); assert.notDeepEqual(unsafe('site', one), []); });

for (const [name, change] of Object.entries({
  'the Worker that only pretends': (one) => { one.main = 'src/local.ts'; },
  'a log of every visitor': (one) => { one.observability.logs.invocation_logs = true; },
  'no real limit': (one) => { one.env.production.ratelimits[0].simple.limit = 1_000_000; },
  'no limit for a mailbox': (one) => { one.env.staging.ratelimits.pop(); },
  'a second host': (one) => { one.env.production.vars.HOSTNAMES += ',b.dev'; },
  'a second route': (one) => { one.env.production.routes.push({ pattern: 'b.dev/api/newsletter/*', zone_name: 'b.dev' }); },
} as Record<string, (one: ReturnType<typeof letters>) => void>)) test(`unsafe newsletter: ${name}`, () => { const one = read('newsletter'); assert.deepEqual(unsafe('newsletter', one), []); change(one); assert.notDeepEqual(unsafe('newsletter', one), []); });

test('the newsletter takes its own addresses and no more', () => {
  for (const pattern of ['staging.a.dev/*', 'staging.a.dev/api/*', '*.a.dev/api/newsletter/*', 'staging.a.dev/api/newsletter/subscribe']) assert.notDeepEqual(unsafe('newsletter', letters(pattern)), [], pattern);
});

test('placeholders, missing addresses and a wrong SITE_URL stop a deploy, and say what to do', () => {
  const placeheld = now(); placeheld.env.production.routes[0].pattern = 'www.placeholder.invalid';
  assert.throws(() => addressOf('production', placeheld, { SITE_URL: 'https://www.a.dev' }), /placeholder/);
  const nowhere = now(); delete nowhere.env.staging.routes;
  assert.throws(() => addressOf('staging', nowhere), /no address/);
  assert.throws(() => addressOf('production', elsewhere(), {}), /SITE_URL has to be https:\/\/www.a.dev/);
  assert.throws(() => addressOf('production', elsewhere(), { SITE_URL: 'https://a.dev' }), /SITE_URL has to be/);
});

test('a real place is found', () => {
  assert.equal(addressOf('staging', now()), 'https://staging.d-ribeiro.com');
  assert.equal(addressOf('production', now(), { SITE_URL: 'https://d-ribeiro.com' }), 'https://d-ribeiro.com');
  assert.equal(addressOf('staging', elsewhere()), 'https://staging.a.dev');
  assert.equal(addressOf('production', elsewhere(), { SITE_URL: 'https://www.a.dev' }), 'https://www.a.dev');
});

test('site and newsletter are on the same hostname, or are not released together', () => {
  assert.deepEqual(newsletterFits('staging', letters('staging.a.dev/api/newsletter/*'), 'https://staging.a.dev'), []);
  assert.match(newsletterFits('staging', letters('other.a.dev/api/newsletter/*'), 'https://staging.a.dev').join(), /is on other/);
  assert.match(newsletterFits('staging', letters('staging.placeholder.invalid/api/newsletter/*'), 'https://staging.a.dev').join(), /placeholder/);
});

test('SITE_URL: nothing, a real origin, or no build', () => {
  assert.equal(siteFrom(undefined), undefined);
  assert.equal(siteFrom(''), undefined);
  assert.equal(siteFrom('https://www.a.dev/'), 'https://www.a.dev');
  for (const bad of ['www.a.dev', 'http://www.a.dev', 'https://www.a.dev/x', 'https://www.a.dev:8443', 'https://me:x@a.dev', 'https://A.dev', 'https://a.dev?x', ' https://a.dev', 'https://localhost', 'https://127.0.0.1', 'https://example.com', 'https://www.placeholder.invalid', 'javascript:1', 'https://']) assert.throws(() => siteFrom(bad), /SITE_URL has to look like/, bad);
});
