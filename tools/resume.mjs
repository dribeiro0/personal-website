/**
 * Makes the public résumé from tools/resume.html: node tools/resume.mjs. The result, public/resume.pdf,
 * is published only as David approved it: a test knows that exact file. It also holds the page to his rules: one
 * page, at least two bullets for each item, all of them equally long and each with a number somewhere in
 * the item, and last lines that run past the middle.
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
await page.setContent(readFileSync('tools/resume.html', 'utf8'));
const report = await page.evaluate(() => {
  const issues = [], fills = [];
  const lines = (part) => { const range = document.createRange(); range.selectNodeContents(part); const rows = new Map(); for (const box of range.getClientRects()) { const row = [...rows.keys()].find((top) => Math.abs(top - box.top) < 5) ?? box.top; rows.set(row, Math.max(rows.get(row) ?? 0, box.right)); } return [...rows].sort(([a], [b]) => a - b).map(([, right]) => right); };
  const short = (part) => { const rows = lines(part), box = part.getBoundingClientRect(), fill = (rows.at(-1) - box.left) / box.width; if (part.matches('li')) fills.push(Math.round(fill * 100));
    if ((rows.length > 1 || part.matches('li')) && fill < 0.5) issues.push(`ends at ${Math.round(fill * 100)}%: ${part.textContent.slice(0, 60)}`); return rows.length; };
  for (const list of document.querySelectorAll('ul')) { const all = [...list.children].map(short); if (all.length < 2) issues.push(`one bullet: ${list.textContent.trim().slice(0, 50)}`); if (new Set(all).size > 1) issues.push(`uneven (${all}): ${list.textContent.trim().slice(0, 50)}`); }
  for (const line of document.querySelectorAll('body > p')) short(line);
  for (const list of document.querySelectorAll('ul')) if (!list.querySelector('b')) issues.push(`no number: ${list.textContent.trim().slice(0, 50)}`);
  return { issues, fills, pages: document.body.scrollHeight / 1056 };
});
await page.pdf({ path: 'public/resume.pdf', preferCSSPageSize: true, printBackground: true, tagged: true });
await browser.close();
console.log(`${report.pages.toFixed(3)} of one page, last lines reach ${report.fills.join(' ')}%`, report.issues.length ? `\n${report.issues.join('\n')}` : 'and nothing against the rules');
if (report.pages > 1 || report.issues.length) process.exitCode = 1;
