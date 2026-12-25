/**
 * Makes the square covers of Work, 1200 by 1200, into src/assets/work. Run by hand when one changes:
 * node tools/covers.mjs [name ...]. Where each comes from is in docs/assets.md. Captures need the
 * network, and `personal-website` needs the development server.
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const SIZE = 1200, OUT = 'src/assets/work/';
const font = (file) => `url(data:font/woff2;base64,${readFileSync(`node_modules/${file}`).toString('base64')})`;
const type = `
  @font-face { font-family: Sans; font-weight: 100 700; src: ${font('@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2')}; }
  @font-face { font-family: Mono; src: ${font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')}; }
  * { box-sizing: border-box; margin: 0; } body { width: 1200px; height: 1200px; overflow: hidden; font-family: Sans; }`;

/** Two decoys side by side, as in the project's own architecture diagram. Nothing about the real host. */
const honeypot = `<style>${type}
  body { background: #0d1319; color: #e8eef3; } svg { display: block; } text { font-family: Mono; } .s { font-family: Sans; }
</style><svg width="1200" height="1200" fill="none" stroke="#7f93a5" stroke-width="2.5">
  <g stroke="#3d4e5d">${Array.from({ length: 9 }, (_, i) => `<path d="M${200 + i * 100} 90 L600 330"/>`).join('')}</g>
  <circle cx="600" cy="330" r="13" fill="#e8eef3" stroke="none"/>
  <path d="M600 343 V430 M325 520 V430 H875 V520"/>
  <rect x="110" y="520" width="430" height="330"/><rect x="660" y="520" width="430" height="330" stroke="#5fc6d6"/>
  <path d="M325 850 V960 H875 V850 M600 960 V1030"/>
  <g stroke="none" fill="#e8eef3"><text class="s" x="150" y="598" font-size="44" font-weight="600">SSH</text><text x="150" y="650" font-size="27" fill="#9fb0bf">port 22</text>
  <text x="150" y="750" font-size="25" fill="#9fb0bf">login attempts</text><text x="150" y="792" font-size="25" fill="#9fb0bf">commands</text>
  <text class="s" x="700" y="598" font-size="44" font-weight="600">AI server</text><text x="700" y="650" font-size="27" fill="#5fc6d6">port 11434</text>
  <text x="700" y="750" font-size="25" fill="#9fb0bf">prompts</text><text x="700" y="792" font-size="25" fill="#9fb0bf">model requests</text>
  <text class="s" x="600" y="1092" font-size="34" font-weight="500" text-anchor="middle">Who comes, and what for?</text></g></svg>`;

/** The middle of the real sketch, shortened, as published in the project's repository. */
const code = `void loop() {
  enterEnrollment();
  wifiConfig();
  wait(5);

  // Device configuration
  wait(25);

  enterCredentials();
  wait(9);
  Keyboard.write(KEY_ENTER);

  // Enrollment completion
  wait(60);

  showSuccess();
}`;
const chromebook = `<style>${type}
  body { background: #f1efe9; color: #15191d; display: grid; align-content: center; padding: 0 105px; }
  pre { font: 400 45px/1.38 Mono; } i { color: #7d786d; font-style: normal; } b { font-weight: 400; color: #0b6b78; }
</style><pre>${code.replace(/(\/\/.*)/g, '<i>$1</i>').replace(/\b(void|wait|Keyboard)\b/g, '<b>$1</b>')}</pre>`;

/** Words only: no logo, and nothing that could pass for a certificate. */
const security = `<style>${type}
  body { background: #12333c; color: #f3f7f8; padding: 110px 105px; display: flex; flex-direction: column; justify-content: space-between; }
  p { font: 400 34px/1.5 Mono; color: #a9c6cc; } h1 { font: 600 188px/0.98 Sans; letter-spacing: -7px; } hr { border: 0; border-top: 2.5px solid #4d7a84; margin-bottom: 34px; }
  .row { display: flex; justify-content: space-between; }
</style><p>CompTIA</p><h1>Security+</h1><div><hr><p class="row"><span>SY0-701</span><span>April 2026</span></p></div>`;

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
/** `room` leaves that much of the picture's own ground around it. */
const save = async (image, name, room) => sharp(room ? await sharp(image).extend({ top: room.by, bottom: room.by, left: room.by, right: room.by, background: room.ground }).toBuffer() : image).resize(SIZE, SIZE, { withoutEnlargement: true }).webp({ quality: 88 }).toFile(`${OUT}${name}.webp`);
const page = async (options) => (await browser.newContext(options)).newPage();
const drawn = async (name, html) => {
  const it = await page({ viewport: { width: 1200, height: 1200 } });
  await it.setContent(html);
  await it.evaluate(() => document.fonts.ready);
  await save(await it.screenshot(), name);
};
const taken = async (name, address, { width, height = width, scale, clip, prepare, before, room }) => {
  const it = await page({ viewport: { width, height }, deviceScaleFactor: scale });
  await prepare?.(it);
  await it.goto(address, { waitUntil: 'domcontentloaded' });
  await before(it);
  await save(await it.screenshot({ clip }), name, room);
};

const covers = {
  honeypot: () => drawn('honeypot', honeypot),
  'chromebook-enrollment': () => drawn('chromebook-enrollment', chromebook),
  'security-plus': () => drawn('security-plus', security),
  flashban: () => taken('flashban', 'https://flashban.vercel.app', { width: 1000, height: 1064, scale: 2, clip: { x: 0, y: 64, width: 1000, height: 1000 }, room: { by: 110, ground: '#0e0e0e' }, before: (it) => it.waitForTimeout(3500) }),
  // As the app looks while its server runs. The server was paused on the day of the picture, so the answer to
  // "are you there" is given here. Nothing else is touched, and no place or photograph is shown
  'hound-around': () => taken('hound-around', 'https://www.hound-around.tech', { width: 520, height: 900, scale: 3, clip: { x: 0, y: 0, width: 520, height: 520 }, prepare: (it) => it.route('**/health', (route) => route.fulfill({ json: { ok: true, model: 'facebook/dinov2-small', index_rows: 1, spots: 1 }, headers: { 'access-control-allow-origin': '*' } })), before: (it) => it.waitForTimeout(6000) }),
  enroute: () => taken('enroute', 'https://enrouteboston.vercel.app', { width: 1240, height: 950, scale: 2, clip: { x: 352, y: 40, width: 886, height: 886 }, before: (it) => it.waitForTimeout(14_000) }),
  'personal-website': () => taken('personal-website', 'http://localhost:4321/', { width: 1200, height: 1200, scale: 1, prepare: (it) => it.addInitScript(() => sessionStorage.setItem('entered', '1')), before: async (it) => { await it.waitForTimeout(9000); await it.evaluate(() => document.querySelector('#index').remove()); } }),
};
const asked = process.argv.slice(2);
await Promise.all(Object.entries(covers).filter(([name]) => !asked.length || asked.includes(name)).map(([name, make]) => make().then(() => console.log(name), (error) => console.error(name, error.message))));
await browser.close();
