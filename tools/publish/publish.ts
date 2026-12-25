/**
 * node tools/publish/publish.ts check <folder>
 * node tools/publish/publish.ts export <folder> --to <repository> [--dry-run]
 * node tools/publish/publish.ts digest <folder>
 *
 * Ends with 0 when all is well, 1 when the item is refused, 2 when it was called wrongly, 3 for anything else.
 */
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { apply, open, plan, Refused } from './contract.ts';

const usage = `Use:
  check <folder>                                 is the item right, and does it fit this repository?
  export <folder> --to <repository> [--dry-run]  write it there, or only say what would be written
  digest <folder>                                the sha256 that an approval of this content must hold`;

const run = () => {
  let args;
  try { args = parseArgs({ allowPositionals: true, options: { to: { type: 'string' }, 'dry-run': { type: 'boolean' } } }); } catch (error) { console.error(`${(error as Error).message}\n\n${usage}`); return 2; }
  const { positionals: [command, folder, ...more], values: { to, 'dry-run': dry } } = args;
  const right = folder && !more.length && ((command === 'check' && !dry) || (command === 'export' && to) || (command === 'digest' && !to && !dry));
  if (!right) { console.error(usage); return 2; }
  if (command === 'digest') { console.log(open(folder, { approved: false }).digest); return 0; }
  const bundle = open(folder), root = to ?? fileURLToPath(new URL('../../', import.meta.url)), { steps, notes } = plan(bundle, root);
  if (command === 'export' && !dry) apply(steps, root);
  for (const { path, state } of steps) console.log(`${state.padEnd(9)}  ${path}`);
  for (const note of notes) console.log(`note       ${note}`);
  console.log(command === 'check' ? 'It may be published.' : dry ? 'Nothing was written.' : 'Done.');
  return 0;
};

try { process.exitCode = run(); } catch (error) {
  if (error instanceof Refused) { console.error(`Refused:\n${error.reasons.map((one) => `  ${one}`).join('\n')}`); process.exitCode = 1; }
  else { console.error(error); process.exitCode = 3; }
}
