/**
 * What may be published. Everything not expected is refused, so that a stray file stops a release
 * instead of becoming public.
 *
 *   node tools/release/artifact.mjs check [dist]    looks at a build
 *   node tools/release/artifact.mjs pack            writes manifest.json: where the files come from, and their sha256
 *   node tools/release/artifact.mjs verify <folder> compares a downloaded artifact with its manifest, and checks it again
 */
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { resume } from './approved.mjs';
import { output, run, started, stopIf } from './say.mjs';
import { siteFrom } from './site.mjs';

/** A new kind of file is added here on purpose, in a reviewed change. */
const ROOT = new Set(['_headers', '404.html', 'favicon.svg', 'licenses.txt', 'resume.pdf', 'robots.txt', 'share.jpg', 'sitemap.xml']);
const PAGE = /^([a-z0-9-]+\/)*index\.html$/, HASHED = /^_astro\/[\w.-]+\.[\w-]{8}(_\w+)?\.(css|js|mjs|webp|woff2?)$/;
const NEEDED = ['_headers', '404.html', 'index.html', 'resume.pdf'];
const MOST = { file: 2 * 2 ** 20, all: 25 * 2 ** 20, files: 1000 };

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');
/** Every file below a folder, with forward slashes. Links are listed as they are, never followed. */
export const filesIn = (folder, base = '') => readdirSync(join(folder, base), { withFileTypes: true })
  .flatMap((one) => (one.isDirectory() ? filesIn(folder, `${base}${one.name}/`) : [`${base}${one.name}`])).sort();

/** The problems of a build of the site. None means it may be published. */
export const check = (folder) => {
  const problems = [], names = filesIn(folder);
  let all = 0;
  for (const name of names) {
    const path = join(folder, name), about = lstatSync(path);
    if (!about.isFile()) { problems.push(`${name} is a link or something else that is not a file`); continue; }
    if (/(^|\/)\./.test(name)) problems.push(`${name} is a hidden file`);
    else if (/(^|\/)(preview|drafts?)(\/|\.|$)/i.test(name)) problems.push(`${name} belongs to a preview or a draft`);
    else if (name.endsWith('.map')) problems.push(`${name} is a source map`);
    else if (!ROOT.has(name) && !PAGE.test(name) && !HASHED.test(name)) problems.push(`${name} is not expected. If it belongs there, add it in tools/release/artifact.mjs`);
    all += about.size;
    if (about.size > MOST.file) { problems.push(`${name} is larger than ${MOST.file} bytes`); continue; }
    const data = readFileSync(path);
    if (name === 'resume.pdf') { if (sha256(data) !== resume) problems.push('resume.pdf is not the approved one'); }
    // A document under another name: PDF, Word and other zipped formats, old Word
    else if (['%PDF-', 'PK\x03\x04', '\xd0\xcf\x11\xe0'].some((start) => data.subarray(0, 1024).includes(start, 0, 'latin1'))) problems.push(`${name} is a document`);
    if (/\.(html|css|m?js|svg|txt|xml)$/.test(name)) {
      const text = data.toString();
      if (/sourceMappingURL=/.test(text)) problems.push(`${name} points to a source map`);
      if (text.includes('data-base="/preview"') || /\b(href|src)="\/preview/.test(text)) problems.push(`${name} is or leads to the preview`);
    }
  }
  if (all > MOST.all) problems.push(`Together the files have more than ${MOST.all} bytes`);
  if (names.length > MOST.files) problems.push(`There are more than ${MOST.files} files`);
  for (const name of NEEDED) if (!names.includes(name)) problems.push(`${name} is missing`);
  if (names.includes('_headers') && !/^ +Content-Security-Policy: \S/m.test(readFileSync(join(folder, '_headers'), 'utf8'))) problems.push('_headers has no Content-Security-Policy');
  return problems;
};

const FORMAT = { repository: /^[\w.-]+\/[\w.-]+$/, commit: /^[0-9a-f]{40}$/, run: /^\d+$/, site: /^(https:\/\/[a-z0-9.-]+)?$/ };
const NEWSLETTER = 'newsletter/index.js';
const contents = (folder) => filesIn(folder).filter((name) => name !== 'manifest.json');

/** `folder` holds dist/, and newsletter/index.js where there is a newsletter. */
export const pack = (folder, { repository, commit, run, site = '' }) =>
  ({ repository, commit, run: String(run), site, files: Object.fromEntries(contents(folder).map((name) => [name, sha256(readFileSync(join(folder, name)))])) });

/** The problems of an artifact: not what its manifest says, not from where it should be, or not fit to publish. */
export const verify = (folder, manifest, expected = {}) => {
  if (!manifest || typeof manifest.files !== 'object' || !manifest.files) return ['manifest.json does not list any files'];
  const problems = Object.entries(FORMAT).filter(([name, format]) => typeof manifest[name] !== 'string' || !format.test(manifest[name])).map(([name]) => `manifest.json has no valid ${name}`);
  for (const [name, value] of Object.entries(expected)) if (manifest[name] !== String(value)) problems.push(`The artifact has ${name} ${manifest[name]}, not ${value}`);
  const names = contents(folder);
  for (const name of names) {
    if (!name.startsWith('dist/') && name !== NEWSLETTER) problems.push(`${name} does not belong in the artifact`);
    if (!lstatSync(join(folder, name)).isFile()) problems.push(`${name} is not a file`);
    else if (!Object.hasOwn(manifest.files, name)) problems.push(`${name} is not in the manifest`);
    else if (manifest.files[name] !== sha256(readFileSync(join(folder, name)))) problems.push(`${name} is not what the manifest says`);
  }
  for (const name of Object.keys(manifest.files)) if (!names.includes(name)) problems.push(`${name} is in the manifest and not in the artifact`);
  return names.some((name) => name.startsWith('dist/')) ? [...problems, ...check(join(folder, 'dist'))] : [...problems, 'The artifact has no dist'];
};
export const manifestOf = (folder) => JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));

if (started(import.meta.url)) await run(() => {
  const [what, folder] = process.argv.slice(2), { env } = process;
  if (what === 'check') stopIf(check(folder ?? 'dist'), 'This build must not be published');
  else if (what === 'pack') {
    const manifest = pack(folder, { repository: env.GITHUB_REPOSITORY, commit: env.GITHUB_SHA, run: env.GITHUB_RUN_ID, site: siteFrom(env.SITE_URL) });
    writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest, null, 1));
    stopIf(verify(folder, manifest), 'This artifact must not be kept');
  } else if (what === 'verify') {
    const manifest = manifestOf(folder);
    stopIf(verify(folder, manifest, { repository: env.GITHUB_REPOSITORY, commit: env.COMMIT, run: env.RUN,
      // Files that were built before the site had its address have no canonical links
      ...(env.TARGET === 'production' && { site: siteFrom(env.SITE_URL) }) }), 'This artifact must not be published');
    output({ manifest: sha256(readFileSync(join(folder, 'manifest.json'))), newsletter: Object.hasOwn(manifest.files, NEWSLETTER) });
  } else throw new Error('Say check, pack or verify');
  console.log('Nothing wrong was found.');
}, 'The artifact could not be read');
