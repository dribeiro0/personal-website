/**
 * Looks at a site where it is served, and compares it with the files it was made of. Only reads: it sends
 * GET requests and nothing else, so it never signs anyone up.
 *
 *   node tools/release/smoke.mjs <address> [folder of the artifact]
 *   node tools/release/smoke.mjs --closed <address>      only: does it ask strangers to sign in?
 *
 * PROTECTED=true          the address has to be behind Cloudflare Access. Then ACCESS_CLIENT_ID and
 *                         ACCESS_CLIENT_SECRET let this check in, and without them nobody may get in.
 * NEWSLETTER=true         the newsletter has to answer beside the site
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { resume } from './approved.mjs';
import { manifestOf, sha256 } from './artifact.mjs';
import { run, started, stopIf } from './say.mjs';

/** The rules of a _headers file, for one path. Later rules are added to earlier ones, as the host does it. */
export const headersFor = (text, path) => {
  const found = {};
  let applies = false;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('/')) applies = line.trim().endsWith('*') ? path.startsWith(line.trim().slice(0, -1)) : path === line.trim();
    else if (applies && /^\s+\S/.test(line)) {
      const [, name, value] = line.match(/^\s+([^:]+):\s*(.*?)\s*$/) ?? [], key = name?.toLowerCase();
      if (key) found[key] = found[key] ? `${found[key]}, ${value}` : value;
    }
  }
  return found;
};

/** Where a file of the build is found, or nothing when it is never served under its own name. */
export const addressOfFile = (name) => (name === '_headers' || name === '404.html' ? undefined : `/${name.replace(/(^|\/)index\.html$/, '')}`);

/** Nothing here may ever answer. */
const NEVER = ['/preview', '/preview/journal', '/_headers', '/.env', '/.git/config', '/wrangler.jsonc', '/manifest.json', '/404.html.map'];
const REVALIDATE = 'public, max-age=0, must-revalidate';

/** Visits the site. Redirects are not followed, and the sign-in for Access goes to this very origin only: never elsewhere, never over plain http. */
const visitor = (base, access) => (path, signed = true) => fetch(new URL(path, base), {
  redirect: 'manual',
  signal: AbortSignal.timeout(20_000),
  headers: { 'user-agent': 'release-check', ...(signed && access && new URL(path, base).origin === new URL(base).origin && { 'CF-Access-Client-Id': access.id, 'CF-Access-Client-Secret': access.secret }) },
});
const each = async (all, work, many = 8) => { const left = [...all]; await Promise.all(Array.from({ length: many }, async () => { while (left.length) await work(left.shift()); })); };

/** Problems when a stranger gets anything but a request to sign in. */
export const closed = async (base) => {
  const problems = [], visit = visitor(base);
  await each(['/', '/work', '/resume.pdf', '/share.jpg', '/no-such-page', '/api/newsletter/subscribe'], async (path) => {
    const answer = await visit(path, false), to = answer.headers.get('location');
    await answer.body?.cancel();
    const signIn = answer.status === 302 && to && URL.canParse(to, base) && new URL(to, base).hostname.endsWith('.cloudflareaccess.com');
    if (!signIn && answer.status !== 401 && answer.status !== 403) problems.push(`${path} is open to strangers: status ${answer.status}, and no sign-in`);
  });
  return problems;
};

/**
 * Everything that is wrong with the site at `base`. `folder` is the artifact it should be.
 * @param {string} base
 * @param {{ folder?: string, access?: { id: string, secret: string }, newsletter?: boolean }} [more]
 */
export const look = async (base, { folder, access, newsletter = false } = {}) => {
  const problems = [], visit = visitor(base, access), wrong = (text) => problems.push(text);
  const rules = folder ? readFileSync(join(folder, 'dist/_headers'), 'utf8') : '';
  const files = folder ? Object.fromEntries(Object.entries(manifestOf(folder).files).filter(([name]) => name.startsWith('dist/')).map(([name, hash]) => [name.slice(5), hash])) : { 'index.html': undefined, 'work/index.html': undefined, 'resume.pdf': resume };
  const headers = (path, answer) => {
    for (const [name, value] of Object.entries({ 'cache-control': REVALIDATE, ...headersFor(rules, path) })) {
      if (answer.headers.get(name) !== value) wrong(`${path} has ${name} ${JSON.stringify(answer.headers.get(name))}, not ${JSON.stringify(value)}`);
    }
  };
  const read = async (path, work) => { try { await work(await visit(path)); } catch (reason) { wrong(`${path} did not answer: ${reason.cause?.code ?? reason.message}`); } };

  await each(Object.entries(files), async ([name, hash]) => {
    const path = addressOfFile(name);
    if (path) await read(path, async (answer) => {
      const body = Buffer.from(await answer.arrayBuffer());
      if (answer.status !== 200) return wrong(`${path} answers ${answer.status}`);
      if (hash && sha256(body) !== hash) wrong(`${path} is not the file that was released${name.endsWith('.html') ? '. If every page says so, Cloudflare changes them on the way: Email Address Obfuscation and Web Analytics have to be off' : ''}`);
      if (folder) headers(path, answer);
    });
  });
  // Even when the files are not at hand, the résumé is
  if (files['resume.pdf'] !== resume) wrong('The released résumé is not the approved one');
  await each(NEVER, (path) => read(path, async (answer) => { await answer.body?.cancel(); if (![403, 404].includes(answer.status)) wrong(`${path} answers ${answer.status}, not 404`); }));
  await read('/no-such-page', async (answer) => {
    const body = Buffer.from(await answer.arrayBuffer());
    if (answer.status !== 404) wrong(`A wrong address answers ${answer.status}, not 404`);
    if (files['404.html'] && sha256(body) !== files['404.html']) wrong('A wrong address does not get the page made for it');
    if (folder) headers('/no-such-page', answer);
  });
  await read('/work/?a=1', async (answer) => {
    await answer.body?.cancel();
    const to = answer.headers.get('location');
    if (![301, 307, 308].includes(answer.status) || !to || new URL(to, base).href !== new URL('/work?a=1', base).href) wrong(`/work/ does not lead to /work: ${answer.status} ${to}`);
  });
  if (newsletter) await read('/api/newsletter/subscribe', async (answer) => {
    await answer.body?.cancel();
    if (answer.status !== 405 || answer.headers.get('allow') !== 'POST') wrong(`The newsletter does not answer beside the site: ${answer.status}`);
  });
  // .dev is https in every browser by itself, and there is no zone of ours to redirect it
  if (base.startsWith('https:') && !new URL(base).hostname.endsWith('.workers.dev')) await read(base.replace('https:', 'http:'), async (answer) => {
    await answer.body?.cancel();
    if (![301, 302, 307, 308].includes(answer.status) || !answer.headers.get('location')?.startsWith('https://')) wrong(`http does not lead to https: ${answer.status}. Turn on Always Use HTTPS`);
  });
  return problems;
};

/** A new version reaches Cloudflare's places one after the other, so a problem counts only when it stays. */
export const patiently = async (work, { times = 6, pause = 10_000 } = {}) => {
  for (let left = times; ; left--) {
    const problems = await work();
    if (!problems.length || left <= 1) return problems;
    console.log(`${problems.length} not as expected, first: ${problems[0]}. Looking again in ${pause / 1000} seconds.`);
    await wait(pause);
  }
};

if (started(import.meta.url)) await run(async () => {
  const { env, argv } = process, only = argv[2] === '--closed', [base, folder] = argv.slice(only ? 3 : 2), guarded = env.PROTECTED !== 'false';
  if (!URL.canParse(base ?? '')) throw new Error('Say which address');
  const local = new URL(base).protocol === 'http:' && ['localhost', '127.0.0.1'].includes(new URL(base).hostname);
  if (!local && !base.startsWith('https://')) throw new Error('Only https, except on this computer');
  if (!local && guarded) stopIf(await closed(base), `${base} is not behind Cloudflare Access`);
  if (only) return console.log(`${base} asks strangers to sign in.`);
  const access = env.ACCESS_CLIENT_ID && env.ACCESS_CLIENT_SECRET ? { id: env.ACCESS_CLIENT_ID, secret: env.ACCESS_CLIENT_SECRET } : undefined;
  if (!local && guarded && !access) throw new Error('ACCESS_CLIENT_ID and ACCESS_CLIENT_SECRET are missing: docs/runbook.md');
  if (folder && !existsSync(join(folder, 'manifest.json'))) throw new Error(`${folder} has no manifest.json`);
  stopIf(await patiently(() => look(base, { folder, access: guarded ? access : undefined, newsletter: env.NEWSLETTER === 'true' }), local ? { times: 1 } : {}), `${base} is not as released`);
  console.log(`${base} is as released${folder ? ', file by file' : ''}.`);
}, 'The site could not be checked');
