/// <reference types="node" />
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after } from 'node:test';

const made: string[] = [];
after(() => { for (const folder of made) rmSync(folder, { recursive: true, force: true }); });

export const put = (folder: string, name: string, text: string | Buffer) => { mkdirSync(dirname(join(folder, name)), { recursive: true }); writeFileSync(join(folder, name), text); };
export const HEADERS = `/*\n  Content-Security-Policy: default-src 'none'\n  X-Robots-Tag: noindex\n/_astro/*\n  Cache-Control: public, max-age=31536000, immutable\n`;
/** An artifact as small as one can be, with the real résumé. */
export const artifact = () => {
  const folder = mkdtempSync(join(tmpdir(), 'release-test-'));
  made.push(folder);
  for (const [name, text] of Object.entries({ _headers: HEADERS, '404.html': 'none', 'index.html': 'home', 'work/index.html': 'work', '_astro/main.B-5vaq-i.js': 'let a' })) put(folder, `dist/${name}`, text);
  cpSync('public/resume.pdf', join(folder, 'dist/resume.pdf'));
  return folder;
};
