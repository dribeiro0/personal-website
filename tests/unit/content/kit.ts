import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { open } from '../../../tools/publish/contract.ts';

export const repository = fileURLToPath(new URL('../../../', import.meta.url));
export const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
/** Git may have given it the line ends of Windows. */
export const text = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
export const picture = readFileSync(join(repository, 'src/assets/work/pi-game.webp'));

const made: string[] = [];
export const folder = () => { const path = mkdtempSync(join(tmpdir(), 'publish-')); made.push(path); return path; };
after(() => { for (const path of made) rmSync(path, { recursive: true, force: true }); });

export type Kind = 'work' | 'journal' | 'calendar';
const pictures: Record<Kind, string[]> = { work: ['made-up.webp'], journal: ['made-up-one.webp'], calendar: [] };
export const itemOf = (kind: Kind) => (kind === 'journal' ? 'item.md' : 'item.json');

/** Writes the approval that fits what is in the folder now. */
export const approve = (path: string, collection: string, id: string) => {
  const say = (sha256: string) => writeFileSync(join(path, 'approval.json'), JSON.stringify({ schema: 1, collection, id, sha256 }));
  say('0'.repeat(64));
  say(open(path, { approved: false }).digest);
};
/** A folder as the private side would hand it over, changed by `change` before it is approved. */
export const bundle = (kind: Kind, change: (source: string, path: string) => string = (source) => source) => {
  const path = folder(), item = itemOf(kind);
  if (pictures[kind].length) mkdirSync(join(path, 'assets'));
  for (const name of pictures[kind]) writeFileSync(join(path, 'assets', name), picture);
  writeFileSync(join(path, item), change(text(join(fixtures, kind, item)), path));
  approve(path, kind, kind === 'calendar' ? 'made-up-evening' : 'made-up');
  return path;
};
/** A copy of what the tool needs of this repository. */
export const site = () => {
  const path = folder();
  cpSync(join(repository, 'src/content'), join(path, 'src/content'), { recursive: true });
  cpSync(join(repository, 'src/assets/work'), join(path, 'src/assets/work'), { recursive: true });
  return path;
};
