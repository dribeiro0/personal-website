import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromNote, note, order } from '../../../tools/release/deploy.mjs';
import { authorised, confirmed, trusted, vouched } from '../../../tools/release/gate.mjs';

const repository = 'me/site', commit = 'a'.repeat(40);
const who = { actor: 'me', triggering: 'me', owner: 'me', ref: 'refs/heads/main', event: 'workflow_dispatch' };
const good = { id: 5, repository: { full_name: repository }, head_repository: { full_name: repository }, path: '.github/workflows/ci.yml', head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success' };
const wanted = { repository, workflow: 'ci.yml', event: 'push' };

test('only the owner, only from main, only by hand', () => {
  assert.deepEqual(authorised(who), []);
  for (const other of [{ actor: 'x' }, { triggering: 'x' }, { ref: 'refs/heads/other' }, { ref: 'refs/tags/main' }, { event: 'push' }]) assert.equal(authorised({ ...who, ...other }).length, 1);
});

test('only a passed run of CI on main can be released', () => {
  assert.deepEqual(trusted(good, wanted), []);
  for (const other of [
    { repository: { full_name: 'x/site' } }, { head_repository: { full_name: 'x/site' } }, { head_repository: null }, { path: '.github/workflows/other.yml' },
    { head_branch: 'feature' }, { event: 'pull_request' }, { event: 'workflow_dispatch' }, { status: 'in_progress', conclusion: null },
    { conclusion: 'failure' }, { conclusion: 'cancelled' }, { conclusion: 'skipped' },
  ]) assert.notDeepEqual(trusted({ ...good, ...other }, wanted), [], JSON.stringify(other));
});

test('production needs the whole commit, typed', () => {
  assert.deepEqual(confirmed(commit, commit), []);
  for (const typed of ['', undefined, 'yes', commit.slice(0, 12), `${commit} `]) assert.equal(confirmed(typed, commit).length, 1);
});

test('what staging checked has to be these files', () => {
  const about = { commit, run: '5', manifest: 'f'.repeat(64), parts: 'site' };
  assert.deepEqual(vouched({ target: 'staging', ...about }, about), []);
  assert.deepEqual(vouched({ target: 'staging', ...about, parts: 'both' }, about), []);
  for (const other of [{ target: 'production' }, { commit: 'b' }, { run: '6' }, { manifest: 'e' }, { parts: 'newsletter' }]) assert.equal(vouched({ target: 'staging', ...about, ...other }, about).length, 1);
  assert.notDeepEqual(vouched({}, about), []);
});

test('a version says where it comes from, and others are refused', () => {
  assert.deepEqual(fromNote(note({ run: '5', commit })), { run: '5', commit });
  // Cloudflare keeps 100 characters of it for certain
  assert.ok(note({ run: '12345678901234567890', commit }).length <= 100);
  for (const text of [undefined, '', 'first page', `run 5 commit ${commit} and more`, `run 5\nx=1 commit ${commit}`]) assert.throws(() => fromNote(text), /not released by/);
});

test('the newsletter goes before the site that uses it', () => {
  assert.deepEqual(order('both'), ['newsletter', 'site']);
  assert.throws(() => order('all'));
});
