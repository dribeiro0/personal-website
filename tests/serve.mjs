/**
 * Serves two builds to the tests: the site as the public would get it, and the private preview
 * with the whole Journal, which is built here. Astro runs one preview per project, and that one
 * may be in use.
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { previewPort, publicPort } from './ports.mjs';

const PREVIEW = '.cache/preview';
execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', PREVIEW], { env: { ...process.env, PREVIEW: 'journal' }, stdio: ['ignore', 'ignore', 'inherit'] });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.pdf': 'application/pdf' };
/** The headers the host will send, so that a rule that is too strict fails here first. */
const rules = [];
for (const line of (await readFile('public/_headers', 'utf8')).split(/\r?\n/)) {
  if (line.startsWith('/')) rules.push({ path: line.replace('*', ''), headers: {} });
  else if (/^\s+\S/.test(line)) { const [, name, value] = line.match(/^\s+([^:]+):\s*(.*)$/); rules.at(-1).headers[name] = value; }
}
const serve = (folder, port) => createServer(async (request, answer) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname)).replace(/^[\\/]+/, '');
  const file = extname(path) ? path : join(path, 'index.html');
  const send = async (name, status) => { const body = await readFile(join(folder, name)); answer.writeHead(status, { ...Object.assign({}, ...rules.filter((rule) => `/${path}`.replace(/\\/g, '/').startsWith(rule.path)).map((rule) => rule.headers)), 'content-type': types[extname(name)] ?? 'application/octet-stream' }).end(body); };
  try { await send(file, 200); } catch { try { await send('404.html', 404); } catch { answer.writeHead(404).end(); } }
}).listen(port, 'localhost');
serve(PREVIEW, previewPort);
// Last: the tests begin when this one answers
serve('dist', publicPort);
