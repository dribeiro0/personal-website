/**
 * Who may release what. Runs before anything that knows a secret, and only asks GitHub.
 * It keeps mistakes out, not an attacker: whoever can push a workflow to this repository can write one
 * without this gate. See docs/delivery.md, "What the gate is worth".
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { output, run, started, stopIf } from './say.mjs';

/** Problems with who started it and from where. */
export const authorised = ({ actor, triggering, owner, ref, event }) => [
  ...(actor === owner && triggering === owner ? [] : [`Only ${owner} may do this, and it was started by ${actor === owner ? triggering : actor}`]),
  ...(ref === 'refs/heads/main' ? [] : [`Only from main, and this is ${ref}`]),
  ...(event === 'workflow_dispatch' ? [] : [`Only by hand, and this was ${event}`]),
];

/** Problems with a run of another workflow whose files or word are to be trusted. */
export const trusted = (one, { repository, workflow, event }) => {
  const seen = { repository: one.repository?.full_name, 'head repository': one.head_repository?.full_name, workflow: one.path?.split('@')[0], branch: one.head_branch, event: one.event, status: one.status, conclusion: one.conclusion };
  const wanted = { repository, 'head repository': repository, workflow: `.github/workflows/${workflow}`, branch: 'main', event, status: 'completed', conclusion: 'success' };
  return Object.keys(wanted).filter((key) => seen[key] !== wanted[key]).map((key) => `Run ${one.id}: ${key} is ${seen[key]}, not ${wanted[key]}`);
};

/** Problems with going to production: the exact commit typed by hand. */
export const confirmed = (typed, commit) => (typed === commit ? [] : [`To confirm, type the whole commit of this run: ${commit}`]);

/** Problems with what staging wrote down. It has to be about these very files. */
export const vouched = (receipt, { commit, run: from, manifest, parts }) => [
  ...(receipt.target === 'staging' ? [] : ['This receipt is not from staging']),
  ...Object.entries({ commit, run: String(from), manifest }).filter(([key, value]) => receipt[key] !== value).map(([key, value]) => `Staging checked ${key} ${receipt[key]}, not ${value}`),
  ...(receipt.parts === 'both' || receipt.parts === parts ? [] : [`Staging checked ${receipt.parts}, not ${parts}`]),
];

if (started(import.meta.url)) await run(async () => {
  const { env } = process, repository = env.GITHUB_REPOSITORY, [what, file] = process.argv.slice(2);
  // Staging writes down what it checked, and production reads it: for these files, and for no others
  const about = { commit: env.COMMIT, run: env.RUN, manifest: env.MANIFEST, parts: env.PARTS };
  if (what === 'receipt') return writeFileSync(file, JSON.stringify({ target: env.TARGET, ...about }));
  if (what === 'vouched') return stopIf(vouched(JSON.parse(readFileSync(file, 'utf8')), about), 'Staging checked something else');
  stopIf(authorised({ actor: env.GITHUB_ACTOR, triggering: env.GITHUB_TRIGGERING_ACTOR, owner: env.GITHUB_REPOSITORY_OWNER, ref: env.GITHUB_REF, event: env.GITHUB_EVENT_NAME }), 'Not allowed');
  // A rollback names a version, not a run
  if (what === 'who') return;
  const ask = async (path) => {
    const answer = await fetch(`https://api.github.com/repos/${repository}/${path}`, { headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }, signal: AbortSignal.timeout(20_000) });
    if (!answer.ok) throw new Error(`GitHub answers ${answer.status} for ${path}`);
    return answer.json();
  };
  const number = (name) => { if (!/^\d{1,20}$/.test(env[name] ?? '')) throw new Error(`${name} has to be the number of a run, the last part of its address`); return env[name]; };
  const ci = await ask(`actions/runs/${number('RUN')}`);
  stopIf(trusted(ci, { repository, workflow: 'ci.yml', event: 'push' }), 'This run cannot be released');
  const { status } = await ask(`compare/${ci.head_sha}...main`);
  if (!['identical', 'ahead'].includes(status)) throw new Error(`${ci.head_sha} is no longer part of main`);
  if (env.TARGET === 'production') {
    stopIf(confirmed(env.CONFIRM, ci.head_sha), 'Not confirmed');
    stopIf(trusted(await ask(`actions/runs/${number('STAGING_RUN')}`), { repository, workflow: 'release.yml', event: 'workflow_dispatch' }), 'Staging has not passed');
  }
  output({ commit: ci.head_sha });
}, 'The gate stays shut');
