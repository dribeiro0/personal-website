/**
 * The configurations of both Workers, before they are used: nothing may get an address that nobody
 * meant to give, and nothing is deployed to a placeholder.
 *
 *   node tools/release/config.mjs            in CI: both files are safe as they are, placeholders allowed
 *   node tools/release/config.mjs staging    before a deploy: it also leads to a real place, printed for the next step
 */
import { existsSync, readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { output, run, started, stopIf } from './say.mjs';
import { placeholder, siteFrom } from './site.mjs';

export const FILES = { site: 'wrangler.jsonc', newsletter: 'workers/newsletter/wrangler.jsonc' };
export const TARGETS = ['staging', 'production'];

/** JSON with comments and trailing commas. Text in quotes is left alone. */
export const parse = (text) => JSON.parse(text
  .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, quoted) => quoted ?? '')
  .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, quoted) => quoted ?? ''));

/** Every setting there may be. A new one is added here on purpose, in a reviewed change. */
const KEYS = {
  site: { top: ['$schema', 'name', 'compatibility_date', 'assets', 'workers_dev', 'preview_urls', 'env'], env: ['name', 'workers_dev', 'preview_urls', 'routes'] },
  newsletter: { top: ['$schema', 'name', 'main', 'compatibility_date', 'workers_dev', 'preview_urls', 'send_metrics', 'observability', 'env'], env: ['name', 'workers_dev', 'preview_urls', 'routes', 'vars', 'secrets', 'ratelimits'] },
};
/** What has to be exactly so: only the build is served, the real Worker runs, and no visitor's IP is logged. */
const EXACT = {
  site: { assets: { directory: './dist', html_handling: 'drop-trailing-slash', not_found_handling: '404-page' } },
  newsletter: { main: 'src/index.ts', observability: { logs: { enabled: true, invocation_logs: false }, traces: { enabled: false } } },
};
const MOST = { LIMITER: 10, MAILBOX: 2 };
const routesOf = (config) => (config.routes ?? (config.route ? [config.route] : [])).map((one) => (typeof one === 'string' ? { pattern: one } : one));
const hostOf = (route) => route.pattern.replace(/^https?:\/\//, '').split('/')[0];

/** What is unsafe in a configuration, whether or not it is ready to be used. */
export const unsafe = (part, config) => {
  const problems = [];
  const known = (where, one, keys) => { for (const key of Object.keys(one)) if (!keys.includes(key)) problems.push(`${where} sets ${key}, which nobody has looked at. If it belongs there, add it in tools/release/config.mjs`); };
  known('The top', config, KEYS[part].top);
  for (const [key, value] of Object.entries(EXACT[part])) if (!isDeepStrictEqual(config[key], value)) problems.push(`${key} has to be ${JSON.stringify(value)}`);
  const look = (where, one) => {
    // A build command would run beside the token of a deploy
    for (const key of ['build', 'route', 'account_id', 'triggers']) if (one[key] !== undefined) problems.push(`${where} sets ${key}, which is not used here`);
    if (part === 'site') for (const key of ['main', 'vars', 'secrets', 'kv_namespaces', 'd1_databases', 'r2_buckets', 'services']) if (one[key] !== undefined) problems.push(`${where} sets ${key}, but the site is files and nothing else`);
  };
  look('The top', config);
  if (config.workers_dev !== false || config.preview_urls !== false) problems.push('The top must set workers_dev and preview_urls to false');
  if (config.routes) problems.push('The top must have no routes: a forgotten --env would publish there');
  if (part === 'site' && config.assets?.run_worker_first !== undefined) problems.push('run_worker_first has no use without a script');
  const names = [config.name];
  for (const target of TARGETS) {
    const one = config.env?.[target];
    if (!one) { problems.push(`There is no ${target}`); continue; }
    look(target, one);
    known(target, one, KEYS[part].env);
    if (part === 'newsletter') {
      const [route, ...more] = routesOf(one);
      if (!route || more.length || one.vars?.HOSTNAMES !== hostOf(route)) problems.push(`${target} needs one route, and HOSTNAMES has to name its host and nothing else`);
      const limits = Object.fromEntries((one.ratelimits ?? []).map(({ name, simple }) => [name, simple]));
      for (const [name, most] of Object.entries(MOST)) if (!(limits[name]?.limit >= 1 && limits[name].limit <= most && limits[name].period === 60)) problems.push(`${target} has no ${name} of at most ${most} a minute`);
    }
    names.push(one.name);
    if (one.preview_urls !== undefined && one.preview_urls !== false) problems.push(`${target} opens addresses for single versions`);
    if (one.workers_dev) problems.push(`${target} opens an address on workers.dev`);
    for (const route of routesOf(one)) {
      if (/\*/.test(hostOf(route))) problems.push(`${target} takes more than one hostname: ${route.pattern}`);
      if (part === 'site' && !(route.custom_domain && route.pattern === hostOf(route))) problems.push(`${target} needs a whole hostname as custom_domain, not ${route.pattern}`);
      if (part === 'newsletter' && !/^[^/]+\/api\/newsletter\/\*$/.test(route.pattern)) problems.push(`${target} takes more or less than /api/newsletter/*: ${route.pattern}`);
    }
  }
  if (new Set(names).size !== names.length || names.some((name) => !name)) problems.push('Every environment needs a name of its own');
  return problems;
};

/** The address a target is reached at, or an error that says what is missing. */
export const addressOf = (target, config, { SITE_URL } = {}) => {
  const one = config.env[target], [route, ...more] = routesOf(one);
  if (more.length) throw new Error(`${target} has more than one hostname. Lead the others there with a redirect rule instead`);
  if (!route) throw new Error(`${target} has no address`);
  if (placeholder(hostOf(route))) throw new Error(`${target} has the placeholder ${hostOf(route)}. Put the real hostname into wrangler.jsonc`);
  const url = `https://${hostOf(route)}`;
  if (target === 'production' && siteFrom(SITE_URL) !== url) throw new Error(`The repository variable SITE_URL has to be ${url}, as in wrangler.jsonc`);
  return url;
};

/** The newsletter answers on the site's own hostname, so both have to name the same one. */
export const newsletterFits = (target, config, url) => {
  const [route] = routesOf(config.env[target]);
  if (!route || placeholder(hostOf(route))) return [`The newsletter's ${target} still has a placeholder. Release the site alone until then`];
  return hostOf(route) === new URL(url).hostname ? [] : [`The newsletter's ${target} is on ${hostOf(route)}, and the site on ${new URL(url).hostname}`];
};
export const read = (part, folder = '.') => parse(readFileSync(`${folder}/${FILES[part]}`, 'utf8'));

if (started(import.meta.url)) await run(() => {
  const [target, folder = '.'] = process.argv.slice(2), parts = Object.keys(FILES).filter((part) => existsSync(`${folder}/${FILES[part]}`));
  stopIf(parts.flatMap((part) => unsafe(part, read(part, folder)).map((one) => `${FILES[part]}: ${one}`)), 'A configuration is not safe');
  if (!target) return console.log(`Safe: ${parts.map((part) => FILES[part]).join(', ')}`);
  if (!TARGETS.includes(target)) throw new Error(`There is no ${target}`);
  const url = addressOf(target, read('site', folder), process.env);
  if (process.env.PARTS !== 'site') stopIf(parts.includes('newsletter') ? newsletterFits(target, read('newsletter', folder), url) : ['There is no newsletter in this version'], 'The newsletter cannot be released');
  output({ url });
}, 'Not ready to deploy');
