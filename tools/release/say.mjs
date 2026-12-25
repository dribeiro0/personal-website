/** How the release tools end, and what they leave for the next step of a workflow. */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** True when the file was started itself, and not imported by a test or another tool. */
export const started = (url) => !!process.argv[1] && url === pathToFileURL(process.argv[1]).href;

/** Every problem on its own line. In Actions each one is also shown on the run's page. */
const tell = (problems, title) => {
  console.error(`${title}:`);
  // One line each: a line break in a name could otherwise start a command to the runner
  for (const one of problems) console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : '- '}${String(one).replace(/[\r\n]+/g, ' ')}`);
};
/** Ends the tool when there are problems. */
export const stopIf = (problems, title) => {
  if (!problems.length) return;
  tell(problems, title);
  throw Object.assign(new Error(title), { told: true });
};

/** Runs a tool and shows what went wrong without a stack, which says nothing here. */
export const run = async (work, title) => {
  try { await work(); } catch (reason) {
    if (!reason.told) tell([reason.message], title);
    process.exitCode = 1;
  }
};

const add = (file, text) => { if (process.env[file]) appendFileSync(process.env[file], `${text}\n`); };
export const output = (values) => {
  for (const [name, value] of Object.entries(values)) {
    if (/[\r\n]/.test(String(value))) throw new Error(`${name} has more than one line`);
    add('GITHUB_OUTPUT', `${name}=${value}`);
    console.log(`${name}: ${value}`);
  }
};
export const summary = (text) => { add('GITHUB_STEP_SUMMARY', text); console.log(text); };
