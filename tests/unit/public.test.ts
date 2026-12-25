/**
 * What is private is in private/, and nothing else depends on it, so that the rest can be public. In the private
 * repository this looks for whatever leads into that folder or to its issues. Anywhere else the folder must not exist.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), self = 'tests/unit/public.test.ts';
const git = (...args: string[]) => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
/** The only repository that may have the folder. Any other name counts as public, `personal-website` too: the private one had that name before. */
const PRIVATE = /(^|[/:])dribeiro0\/personal-website-admin(\.git)?$/;
const here = process.env.GITHUB_REPOSITORY || git('remote', 'get-url', 'origin');

const tracked = git('ls-files', '-z').split('\0').filter((name) => name && existsSync(join(root, name)));
const outside = tracked.filter((name) => !name.startsWith('private/'));
const words = outside.filter((name) => name !== self && !/\.(webp|png|jpg|pdf)$|^package-lock\.json$/.test(name)).map((name) => ({ name, text: readFileSync(join(root, name), 'utf8') }));
const pages = words.filter(({ name }) => name.endsWith('.md') && !name.startsWith('src/content/') && !name.startsWith('tests/'));

test('private/ is only in the private repository', () => {
  assert.ok(tracked.includes(self), 'Git has to know the files, or this test sees nothing');
  if (!PRIVATE.test(here)) assert.ok(!existsSync(join(root, 'private')), `private/ must not be in ${here || 'a repository without an address'}`);
});

test('nothing leads into private/', () => {
  for (const { name, text } of words) assert.doesNotMatch(text, /(^|[^\w-])private[/\\][\w.*]/m, name);
});

test('every link in the documents leads to a file that is public', () => {
  for (const { name, text } of pages) for (const [, to] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(to) || to === 'https://…') continue;
    const path = posix.normalize(posix.join(dirname(name), decodeURI(to.split('#')[0])));
    assert.ok(outside.some((one) => one === path || one.startsWith(`${path}/`)), `${name} links to ${to}`);
  }
});

test('nothing names the issues, commits or branches of the private repository', () => {
  for (const { name, text } of words) assert.doesNotMatch(text, /github\.com\/dribeiro0\/personal-website-(admin|public)\b/, name);
  // Numbers mean something else once the public repository has issues of its own
  if (tracked.length > outside.length) for (const { name, text } of words) assert.doesNotMatch(text, name.endsWith('.md') && pages.some((one) => one.name === name) ? /(^|[\s([])#\d+\b/m : /\b(issue|PR|pull request) #\d/i, name);
});
