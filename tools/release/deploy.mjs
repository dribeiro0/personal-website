/**
 * Gives a tested version to a Worker that exists, or goes back to one it had. Uploading and switching are two
 * steps, so that nothing half uploaded is ever served, and so that the token needs no right to change addresses.
 *
 *   node tools/release/deploy.mjs release <staging|production> <folder>
 *   node tools/release/deploy.mjs describe <staging|production> <site|newsletter> <version>
 *   node tools/release/deploy.mjs back <staging|production> <site|newsletter> <version>
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { manifestOf } from './artifact.mjs';
import { FILES, TARGETS } from './config.mjs';
import { hide, output, run, started, summary } from './say.mjs';

export const VERSION = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Written on every version, so that it can be recognised later. */
export const note = ({ run, commit }) => `run ${run} commit ${commit}`;
/** What a note says, or an error for a version that did not come from here, such as the first empty page. */
export const fromNote = (text) => {
  const [, from, commit] = /^run (\d+) commit ([0-9a-f]{40})$/.exec(text ?? '') ?? [];
  if (!from) throw new Error('This version was not released by the Release workflow, so it is unknown what it contains');
  return { run: from, commit };
};

/** Newsletter first: a site that uses it must never be there before it. */
export const order = (parts) => ({ both: ['newsletter', 'site'], site: ['site'], newsletter: ['newsletter'] })[parts] ?? (() => { throw new Error('PARTS has to be both, site or newsletter'); })();

/** No shell, so nothing in a value can become a command. */
const wrangler = (args, more = {}) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', ...more } });
  // What wrangler says passes through the same filter as our own words
  if (stderr) console.error(hide(stderr));
  if (status !== 0) { console.error(hide(stdout)); throw new Error(`wrangler ${args.slice(0, 2).join(' ')} failed. What it says is above. A Worker has to be created once by hand: docs/runbook.md`); }
  return stdout;
};
const json = (text) => JSON.parse(text.slice(text.search(/^[[{]/m)));
const dry = process.env.DRY_RUN === 'true';

const switchTo = (version, config, target, message) => wrangler(['versions', 'deploy', `${version}@100%`, '--yes', '--config', config, '--env', target, '--message', message]);
const current = (config, target) => json(wrangler(['deployments', 'status', '--json', '--config', config, '--env', target])).versions.map((one) => one.version_id).join(', ');

const release = (target, folder) => {
  const manifest = manifestOf(folder), message = note(manifest);
  for (const part of order(process.env.PARTS ?? 'both')) {
    const config = join(folder, FILES[part]), log = join(mkdtempSync(join(tmpdir(), 'release-')), 'log');
    writeFileSync(log, '');
    const before = dry ? 'unknown' : current(config, target);
    // The newsletter was bundled in CI, and is sent as it is
    const files = part === 'newsletter' ? [resolve(folder, 'newsletter/index.js'), '--no-bundle'] : [];
    wrangler(['versions', 'upload', ...files, '--config', config, '--env', target, '--tag', manifest.commit.slice(0, 12), '--message', message, ...(dry ? ['--dry-run'] : [])], { WRANGLER_OUTPUT_FILE_PATH: log });
    if (dry) { console.log(`${part}: dry run, nothing was sent`); continue; }
    const version = readFileSync(log, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)).find((one) => one.type === 'version-upload')?.version_id;
    if (!VERSION.test(version ?? '')) throw new Error('wrangler did not say which version it made');
    switchTo(version, config, target, message);
    output({ [`${part}_version`]: version, [`${part}_before`]: before });
    summary(`**${target}, ${part}:** version \`${version}\`, before it \`${before}\`. To go back, start Rollback with the earlier one.`);
  }
};

if (started(import.meta.url)) await run(() => {
  const [what, target, part, version] = process.argv.slice(2);
  if (!TARGETS.includes(target)) throw new Error(`There is no ${target}`);
  if (what === 'release') return release(target, part);
  if (!Object.hasOwn(FILES, part) || !VERSION.test(version ?? '')) throw new Error('Say site or newsletter, and the whole number of the version');
  const known = fromNote(json(wrangler(['versions', 'view', version, '--json', '--config', FILES[part], '--env', target])).annotations?.['workers/message']);
  if (what === 'describe') return output(known);
  if (what !== 'back') throw new Error('Say release, describe or back');
  const before = current(FILES[part], target);
  switchTo(version, FILES[part], target, `back to commit ${known.commit}`);
  summary(`**${target}, ${part}:** back to \`${version}\` (commit ${known.commit}), before it \`${before}\`.`);
}, 'Nothing more was done');
