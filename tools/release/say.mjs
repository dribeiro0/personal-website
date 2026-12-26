/** How the release tools end, and what they leave for the next step of a workflow. */
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** True when the file was started itself, and not imported by a test or another tool. */
export const started = (url) => !!process.argv[1] && url === pathToFileURL(process.argv[1]).href;

/** Keys and sign-ins by how they look: tokens of Cloudflare, signed ones, what a header or a cookie carries, and what a sign-in page takes along. */
const LOOKS = [
  /\bcf[a-z]{1,4}_[\w-]{16,}/g,
  /\beyJ[\w-]{8,}(\.[\w-]*){0,2}/g,
  /(?<=\b(?:Bearer|Basic)\s+)[\w.~+/=-]{8,}/gi,
  /(?<=\bCF_(?:Authorization|AppSession|Binding)(?:=|%3D))[^;\s"']+/gi,
  /(?<=\b(?:cf-access-client-secret|cf-access-jwt-assertion|cf-access-token|authorization|set-cookie|cookie|x-api-key|x-auth-key)["']?\s*[:=]\s*)(?!(?:Bearer|Basic)\s)[^\r\n]+/gi,
  /(?<=[?&](?:meta|kid|nonce|state|code|token|access_token|client_secret|key|secret|signature)=)[^&\s"']+/gi,
  /(?<="(?:\w*token|\w*secret|password|api_?key)\\?"\s*:\s*\\?")[^"\\]+/gi,
  /(?<=:\/\/[^\s/:@]+:)[^\s/@]+(?=@)/g,
  /(?<=-----BEGIN [A-Z ]*PRIVATE KEY-----)[^-]+/g,
];
/** The same text without anything that opens a door. Also whatever this process was given as a key, however it looks. */
export const hide = (text, env = process.env) => {
  let out = String(text);
  for (const [name, value] of Object.entries(env)) if (/(TOKEN|SECRET|PASSWORD|API_KEY|CREDENTIAL)/i.test(name) && value && value.length >= 8) {
    // As it is, and as an address or a header would carry it
    for (const form of new Set([value, encodeURIComponent(value), Buffer.from(value).toString('base64')])) out = out.replaceAll(form, '[hidden]');
  }
  for (const one of LOOKS) out = out.replace(one, '[hidden]');
  return out;
};

/** Every problem on its own line. In Actions each one is also shown on the run's page. */
const tell = (problems, title) => {
  console.error(`${title}:`);
  // One line each: a line break in a name could otherwise start a command to the runner
  for (const one of problems) console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : '- '}${hide(one).replace(/[\r\n]+/g, ' ')}`);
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
    console.log(hide(`${name}: ${value}`));
  }
};
export const summary = (text) => { add('GITHUB_STEP_SUMMARY', hide(text)); console.log(hide(text)); };
