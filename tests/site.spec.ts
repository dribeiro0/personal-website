/** The public site: its addresses, the way below the water, and the résumé. */
/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { inUse, published, type Filed } from '../src/data/categories';
import { at, card, expect, link, nav, needsGraphics, ocean, panel, path, rise, sample, shown, test, without } from './kit';
import { resume as approved } from '../tools/release/approved.mjs';
import { publicPort } from './ports.mjs';

const row = (page: Page) => page.locator('.work li').evaluateAll((all) => all.map((one) => Math.round(parseFloat((one as HTMLElement).style.translate)) || 0));
const leave = (page: Page) => page.getByRole('button', { name: 'Close' }).and(page.locator('#resume *'));

test.describe('addresses', () => {
  test('ls opens About, every section has its address, and Back undoes each step', async ({ page }) => {
    await page.goto('/');
    await page.locator('#index').click();
    await at(page, '/about', 'about');
    await expect(page).toHaveTitle('About · David Ribeiro');
    await nav(page, 'work').click();
    await at(page, '/work', 'work');
    await page.locator('.work [data-to="work-artemis"]').click();
    await at(page, '/work/artemis', 'work-artemis');
    await expect(page).toHaveTitle('Artemis · David Ribeiro');
    await page.goBack();
    await at(page, '/work', 'work');
    await page.goBack();
    await at(page, '/about', 'about');
    await page.goBack();
    await ocean(page);
    await expect(page).toHaveTitle('David Ribeiro');
    await page.goForward();
    await at(page, '/about', 'about');
  });

  for (const [address, view] of [['/about', 'about'], ['/work', 'work'], ['/work/tap-in', 'work-tap-in'], ['/journal', 'journal']]) {
    test(`${address} can be opened directly, without the entrance`, async ({ browser }) => {
      const page = await (await browser.newContext({ baseURL: `http://localhost:${publicPort}` })).newPage();
      await page.goto(address);
      await at(page, address, view);
      await expect(page.locator('html')).not.toHaveClass(/closed/);
      await page.context().close();
    });
  }

  test('stepping through entries does not fill the history', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.locator('.work [data-to="work-artemis"]').click();
    await at(page, '/work/artemis', 'work-artemis');
    await page.keyboard.press('ArrowRight');
    await at(page, '/work/tap-in', 'work-tap-in');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.poll(() => path(page)).toBe('/work/flashban');
    await page.goBack();
    await at(page, '/work', 'work');
    // Coming back lands on the entry one was in
    await expect(page.locator('.work [data-to="work-flashban"]')).toBeFocused();
  });

  test('Escape and Close lead out one step at a time', async ({ page }) => {
    await page.goto('/work/artemis');
    await at(page, '/work/artemis', 'work-artemis');
    await page.keyboard.press('Escape');
    await at(page, '/work', 'work');
    await page.locator('#panel .close').click();
    await ocean(page);
    await expect(page.locator('#index')).toBeFocused();
  });

  test('a link opened in a new tab is an ordinary page', async ({ page, context }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    const [other] = await Promise.all([context.waitForEvent('page'), nav(page, 'work').click({ modifiers: ['ControlOrMeta'] })]);
    await other.waitForLoadState();
    expect(path(other)).toBe('/work');
    await at(page, '/about', 'about');
  });

  test('an address that leads nowhere says so', async ({ page }) => {
    const answer = await page.goto('/work/nothing-here');
    expect(answer!.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'This page does not exist.' })).toBeVisible();
    await page.getByRole('link', { name: 'Work' }).click();
    await at(page, '/work', 'work');
  });

  for (const press of ['click', 'Enter', 'Escape']) test(`a press before the scripts are there is not lost: ${press}`, async ({ browser }) => {
    const page = await (await browser.newContext({ baseURL: `http://localhost:${publicPort}` })).newPage();
    await page.route('**/*.js', async (route) => { await new Promise((done) => setTimeout(done, 700)); await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    if (press === 'click') await page.locator('#enter').click(); else { await page.locator('#enter').waitFor(); await page.keyboard.press(press); }
    await expect(page.locator('html')).not.toHaveClass(/closed|flying/);
    await expect(page.locator('#index')).toBeFocused();
    await page.context().close();
  });

  test('a place kept for one address is not used at another', async ({ page }) => {
    await page.setViewportSize({ width: 683, height: 384 });
    await page.goto('/work/artemis');
    await at(page, '/work/artemis', 'work-artemis');
    await page.waitForTimeout(900);
    await panel(page).evaluate((it) => { it.scrollTop = 200; });
    await page.goto('/about');
    await at(page, '/about', 'about');
    await page.waitForTimeout(500);
    expect(await panel(page).evaluate((it) => it.scrollTop)).toBe(0);
  });

  test('the entrance still plays at the front door, once', async ({ browser }) => {
    needsGraphics();
    const page = await (await browser.newContext({ baseURL: `http://localhost:${publicPort}` })).newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/closed/);
    await page.locator('#enter').click();
    await expect(page.locator('#index')).toBeFocused();
    await expect(page.locator('html')).not.toHaveClass(/closed|flying/);
    await page.goto('/about');
    await at(page, '/about', 'about');
    await page.locator('#panel .close').click();
    await ocean(page);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/closed/);
    await page.context().close();
  });
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('every page can be read and reached', async ({ page }) => {
    await page.goto('/');
    await page.locator('#index').click();
    await expect(page.getByRole('heading', { name: 'The best is still unwritten.' })).toBeVisible();
    await nav(page, 'work').click();
    await page.locator('.work a[href="/work/artemis"]').click();
    await expect(page.getByRole('heading', { name: 'Artemis' })).toBeVisible();
    await page.goto('/journal');
    await expect(page.getByRole('heading', { name: 'The Journal is coming soon' })).toBeVisible();
    await page.goto('/resume');
    await expect(page.getByRole('link', { name: 'Open the résumé' })).toBeVisible();
  });
});

test.describe('the Journal, before it opens', () => {
  test('from Work and back, with everything as it was', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.waitForTimeout(900);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await row(page))[2]).toBe(0);
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await expect(page.getByRole('heading', { name: 'The Journal is coming soon' })).toBeVisible();
    // One way out, and day and night. No menu and no résumé down here
    await expect(page.locator('#panel :is(header, footer) :is(a, button):visible')).toHaveCount(2);
    await rise(page).click();
    await at(page, '/work', 'work');
    expect(Math.abs((await row(page))[2])).toBeLessThanOrEqual(40);

    await page.locator('[data-selector="mode"] [value="stack"]').click();
    await page.locator('[data-selector="category"] .filter').click();
    await page.locator('[data-selector="category"] [value="hackathons"]').click();
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    // Escape is the same step up
    await page.keyboard.press('Escape');
    await at(page, '/work', 'work');
    await expect(page.locator('.work')).toHaveAttribute('data-mode', 'stack');
    await expect(page.locator('.work li:visible')).toHaveCount(4);
    await expect(nav(page, 'work')).toBeFocused();
  });

  test('the command is typed, and a second later the shell answers', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    const seen = await page.evaluate(async () => {
      const typed = document.querySelector('.typed')!, answer = document.querySelector('.answer')!, all: { words: string; answered: boolean; time: number }[] = [];
      document.querySelector<HTMLElement>('[data-section="journal"]')!.click();
      while (all.length < 2000 && !(all.at(-1)?.answered && all.at(-1)?.words === 'cd journal' && all.some(({ words }) => words === 'cd j'))) {
        await new Promise(requestAnimationFrame);
        if (document.documentElement.classList.contains('under')) all.push({ words: typed.textContent!, answered: getComputedStyle(answer).visibility === 'visible', time: performance.now() });
      }
      return all;
    });
    const first = (test: (one: (typeof seen)[number]) => boolean) => seen.find(test)!.time;
    // Letter by letter, and no answer until it is finished
    expect(new Set(seen.map(({ words }) => words)).size).toBeGreaterThan(8);
    const done = seen.findIndex(({ words }, n) => words === 'cd journal' && seen[n - 1]?.words === 'cd journa');
    expect(seen.slice(0, done).some(({ answered }) => answered)).toBe(false);
    expect(first(({ answered }) => answered) - seen[done].time).toBeGreaterThan(900);
  });

  test('a direct visit leads up to About', async ({ page }) => {
    await page.goto('/journal');
    await at(page, '/journal', 'journal');
    await rise(page).click();
    await at(page, '/about', 'about');
  });

  test('nothing moves on the way: the card only comes to light', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    await page.waitForTimeout(900);
    const way = await page.evaluate(async () => {
      const it = document.querySelector<HTMLElement>('#panel')!, words = document.querySelector<HTMLElement>('.soon .answer')!, all: { place: string; clear: number; below: boolean }[] = [];
      document.querySelector<HTMLElement>('[data-section="journal"]')!.click();
      const began = performance.now();
      while (performance.now() - began < 2200) {
        await new Promise(requestAnimationFrame);
        const box = words.getBoundingClientRect();
        all.push({ place: [Math.round(box.left), Math.round(box.top), it.style.clipPath, getComputedStyle(words).transform].join(), clear: Number(it.style.opacity || 1), below: document.documentElement.classList.contains('under') });
      }
      return all;
    });
    const before = way.filter(({ below }) => !below), after = way.filter(({ below }) => below);
    before.slice(1).forEach(({ clear }, i) => expect(clear).toBeLessThanOrEqual(before[i].clear));
    after.slice(1).forEach(({ clear }, i) => expect(clear).toBeGreaterThanOrEqual(after[i].clear));
    // One view gives way to the other where neither can be seen
    expect(before.at(-1)!.clear).toBe(0);
    expect(after[0].clear).toBeLessThan(0.05);
    expect(new Set(after.filter(({ clear }) => clear > 0).map(({ place }) => place)).size).toBe(1);
  });

  test('between the two there is darkness', async ({ page }) => {
    needsGraphics();
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: object) { return (real as Function).call(this, kind, this.id === 'scene' ? { ...options, preserveDrawingBuffer: true } : options); } as typeof real;
    });
    await page.goto('/about');
    await at(page, '/about', 'about');
    // The ocean first, however long the graphics card takes, then its half second of coming in
    await expect(page.locator('html')).not.toHaveClass(/early/);
    await page.waitForTimeout(3000);
    /** How bright the scene is on average, from 0 to 255, in one frame after another. */
    const watch = (press: string) => page.evaluate(async (press) => {
      const canvas = document.querySelector<HTMLCanvasElement>('#scene')!, small = document.createElement('canvas'), brush = small.getContext('2d', { willReadFrequently: true })!;
      [small.width, small.height] = [32, 20];
      const all: number[] = [], began = performance.now();
      document.querySelector<HTMLElement>(press)!.click();
      while (performance.now() - began < 4000) {
        await new Promise(requestAnimationFrame);
        brush.drawImage(canvas, 0, 0, 32, 20);
        const { data } = brush.getImageData(0, 0, 32, 20);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
        all.push(sum / (32 * 20 * 3));
      }
      return { first: all[0], darkest: Math.min(...all), last: all.at(-1)! };
    }, press);
    const down = await watch('[data-section="journal"]');
    expect(down.first).toBeGreaterThan(90);
    expect(down.darkest).toBeLessThan(12);
    // Not black at the end: there is water
    expect(down.last).toBeGreaterThan(25);
    const back = await watch('.rise');
    expect(back.darkest).toBeLessThan(12);
    expect(back.last).toBeGreaterThan(90);
  });

  test('day and night go along, and can be changed below', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    await page.getByRole('button', { name: 'Switch to night' }).click();
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await expect(page.locator('html')).toHaveClass(/night/);
    await page.getByRole('button', { name: 'Switch to day' }).click();
    await rise(page).click();
    await at(page, '/about', 'about');
    await expect(page.locator('html')).not.toHaveClass(/night/);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/night/);
  });

  for (const [address, sheet] of [['/about', '#panel'], ['/journal', '#panel'], ['/resume', '#resume .card']]) {
    test(`day turns into night gradually on ${address}`, async ({ page }) => {
      await page.goto(address);
      await expect(page.locator('dialog:modal')).toBeVisible();
      await page.waitForTimeout(500);
      const seen = await page.evaluate(async (sheet) => {
        const it = document.querySelector(sheet)!, all = new Set<string>(), began = performance.now();
        // The résumé has no switch of its own. Any of them turns the whole site
        document.querySelector<HTMLElement>('#panel .appearance')!.click();
        while (performance.now() - began < 1200) { all.add(getComputedStyle(it).backgroundColor); await new Promise(requestAnimationFrame); }
        return all.size;
      }, sheet);
      expect(seen).toBeGreaterThan(15);
    });
  }

  test('hurried visitors always end somewhere definite', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    for (const pause of [60, 400, 700, 1100]) {
      await nav(page, 'journal').click();
      await page.waitForTimeout(pause);
      await page.goBack();
      await at(page, '/about', 'about');
    }
    // Turned round again and again, faster than the light can follow
    await page.evaluate(async () => {
      const press = (one: string) => document.querySelector<HTMLElement>(one)!.click();
      for (const [one, wait] of [['[data-section="journal"]', 200], ['[data-section="work"]', 100], ['[data-section="journal"]', 500], ['.rise', 50], ['[data-section="journal"]', 20], ['[data-section="work"]', 0]] as const) { press(one); await new Promise((done) => setTimeout(done, wait)); }
    });
    await at(page, '/work', 'work');
    // Up, and out, before the light is back
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await rise(page).evaluate((it: HTMLElement) => { it.click(); it.click(); it.click(); });
    await at(page, '/work', 'work');
    await page.evaluate(() => { document.querySelector<HTMLElement>('#panel .close')!.click(); });
    await ocean(page);
    // Opening and closing in one breath
    await page.evaluate(async () => { document.querySelector<HTMLElement>('#index')!.click(); history.back(); await new Promise((done) => setTimeout(done, 60)); history.forward(); });
    await at(page, '/about', 'about');
  });

  test('a window that changes size on the way leaves nothing out of place', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    await nav(page, 'journal').click();
    await page.waitForTimeout(300);
    await page.setViewportSize({ width: 1200, height: 800 });
    await at(page, '/journal', 'journal');
    const outline = () => page.locator('#edge path').getAttribute('d');
    const after = await outline();
    // The same as when the panel is laid out afresh at this size
    await page.evaluate(() => dispatchEvent(new Event('resize')));
    expect(await outline()).toBe(after);
  });

  test('with reduced motion nothing travels', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/work');
    await at(page, '/work', 'work');
    await nav(page, 'journal').click();
    // There at once: no frame in between
    expect(await panel(page).evaluate((it: HTMLElement) => [it.style.opacity, it.dataset.kind])).toEqual(['', 'journal']);
    await rise(page).click();
    await at(page, '/work', 'work');
  });

  test('without WebGL there is still water, and a way back', async ({ page }) => {
    await without(page, 'webgl2');
    await page.goto('/work');
    await at(page, '/work', 'work');
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await expect(page.locator('#plain')).toBeVisible();
    await rise(page).click();
    await at(page, '/work', 'work');
  });

  test('when the graphics are taken away and given back, the scene returns', async ({ page }) => {
    needsGraphics();
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { const it = (real as Function).call(this, kind, ...rest); if (this.id === 'scene') (window as any).scene = it; return it; } as typeof real;
    });
    await page.goto('/work');
    await at(page, '/work', 'work');
    await expect(page.locator('html')).not.toHaveClass(/early/);
    await page.evaluate(() => { const gl = (window as any).scene as WebGL2RenderingContext; (window as any).taken = gl.getExtension('WEBGL_lose_context'); (window as any).taken.loseContext(); });
    await expect(page.locator('html')).toHaveClass(/lost/);
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await page.evaluate(() => (window as any).taken.restoreContext());
    await expect(page.locator('html')).not.toHaveClass(/lost|plain/);
    await rise(page).click();
    await at(page, '/work', 'work');
  });

  test('only the water in sight is drawn, and the pointer stirs only the card', async ({ page }) => {
    needsGraphics();
    await page.addInitScript(() => {
      const drawn = new Map<string, Set<unknown>>();
      (window as any).drawn = drawn;
      const real = WebGL2RenderingContext.prototype.useProgram;
      WebGL2RenderingContext.prototype.useProgram = function (program) { const id = (this.canvas as HTMLCanvasElement).id; if (!drawn.has(id)) drawn.set(id, new Set()); drawn.get(id)!.add(program); real.call(this, program); };
    });
    const during = () => page.evaluate(async () => {
      const drawn = (window as any).drawn as Map<string, Set<unknown>>, ids = ((window as any).ids ??= new Map());
      drawn.clear();
      await new Promise((done) => setTimeout(done, 1200));
      return { scene: [...(drawn.get('scene') ?? [])].map((one) => { if (!ids.has(one)) ids.set(one, ids.size); return ids.get(one) as number; }).sort(), card: drawn.has('water') };
    });
    await page.goto('/about');
    await at(page, '/about', 'about');
    // The water below is made ready once, early on
    await page.waitForTimeout(2600);
    await expect.poll(async () => (await during()).scene.length).toBe(2);
    const above = await during();
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await page.waitForTimeout(500);
    // Over the water beside the card, where nothing answers
    await page.mouse.move(20, 300);
    await page.mouse.move(60, 340);
    const below = await during();
    expect(below.scene.length).toBe(2);
    expect(above.scene.filter((one) => below.scene.includes(one))).toEqual([]);
    expect(below.card).toBe(true);
    await rise(page).click();
    await at(page, '/about', 'about');
    await page.waitForTimeout(300);
    expect((await during()).scene).toEqual(above.scene);
  });
});

test.describe('the introduction', () => {
  const HEADING = 'The best is still unwritten.', CLOSING = 'I hope they document what I’m becoming.';
  /** What can be seen of it now, and where everything stands. */
  const look = (page: Page) => page.evaluate(() => {
    const it = document.querySelector<HTMLElement>('.intro')!, clear = (one: Element) => Number(getComputedStyle(one).opacity);
    const line = (name: string) => { const one = it.querySelector(name)!; return clear(one) && clear(one.parentElement!) ? (one.querySelector('.done') ?? one).textContent! : ''; };
    return { heading: line('.command'), closing: line('.closing .words'), output: [...it.querySelectorAll('.output')].map((one) => clear(one) === 1), cursors: it.querySelectorAll('.cursor').length, boxes: [...it.children].map((one) => { const box = one.getBoundingClientRect(); return [box.top, box.width, box.height].map(Math.round).join(); }).join(' '), whole: it.textContent!.replace(/\s+/g, ' ').trim(), moving: it.getAnimations({ subtree: true }).length };
  });
  const complete = async (page: Page) => { const now = await look(page); expect([now.heading, now.closing, now.output, now.cursors]).toEqual([HEADING, CLOSING, [true, true], 0]); };

  test('typed once, in order, without moving anything, and still afterwards', async ({ page }) => {
    await page.goto('/');
    const seen: Awaited<ReturnType<typeof look>>[] = [];
    await page.locator('#index').click();
    await expect(page.locator('#panel:modal:not(.moving)')).toBeVisible();
    const began = Date.now();
    do seen.push(await look(page)); while ((seen.at(-1)!.cursors || !seen.at(-1)!.closing) && Date.now() - began < 8000);
    expect(Date.now() - began).toBeLessThan(5000);
    // Letters only ever come, the text appears after the heading, and the last line after the text
    for (const name of ['heading', 'closing'] as const) seen.slice(1).forEach((one, i) => expect(one[name].length).toBeGreaterThanOrEqual(seen[i][name].length));
    for (const one of seen) {
      if (one.output[0]) expect(one.heading).toBe(HEADING);
      if (one.closing) expect(one.output).toEqual([true, true]);
      expect(one.cursors).toBeLessThanOrEqual(1);
      // All of it is there for a screen reader, at any moment
      expect(one.whole).toBe(seen[0].whole);
    }
    expect(new Set(seen.map(({ heading }) => heading)).size).toBeGreaterThan(4);
    expect(new Set(seen.map(({ boxes }) => boxes)).size).toBe(1);
    await complete(page);
    expect((await look(page)).moving).toBe(0);
    await expect(page.getByRole('heading', { name: HEADING })).toBeVisible();
    // Never again in this session: by section, day and night, the résumé, the window, or a reload
    await nav(page, 'work').click();
    await at(page, '/work', 'work');
    await nav(page, 'about').click();
    await at(page, '/about', 'about');
    await complete(page);
    await page.getByRole('button', { name: 'Switch to night' }).click();
    await complete(page);
    await page.setViewportSize({ width: 900, height: 700 });
    await complete(page);
    await link(page).click();
    await page.waitForTimeout(1000);
    await leave(page).click();
    await at(page, '/about', 'about');
    await complete(page);
    await page.reload();
    await at(page, '/about', 'about');
    await complete(page);
  });

  for (const pause of [100, 700, 1300, 2000]) test(`left after ${pause} ms it is whole on return, and nothing waits for it`, async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('#panel:modal')).toBeVisible();
    await page.waitForTimeout(pause);
    await nav(page, 'work').click();
    await at(page, '/work', 'work');
    await nav(page, 'about').click();
    await at(page, '/about', 'about');
    await complete(page);
    await page.waitForTimeout(1500);
    await complete(page);
  });

  test('day and night can change meanwhile, and the résumé ends it', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('#panel:modal')).toBeVisible();
    await page.waitForTimeout(300);
    const before = (await look(page)).heading.length;
    await page.getByRole('button', { name: 'Switch to night' }).click();
    expect((await look(page)).heading.length).toBeGreaterThanOrEqual(before);
    await link(page).click();
    await expect(card(page)).toBeVisible();
    await leave(page).click();
    await at(page, '/about', 'about');
    await complete(page);
  });

  test('the arrow after the last line leads to Work, once the line is written', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('#panel:modal')).toBeVisible();
    const arrow = page.getByRole('link', { name: 'See my work' });
    await expect(page.locator('.onward')).toBeHidden();
    await expect(arrow).toBeVisible();
    await complete(page);
    await arrow.focus();
    await page.keyboard.press('Enter');
    await at(page, '/work', 'work');
    await page.goBack();
    await at(page, '/about', 'about');
    await complete(page);
    await arrow.click();
    await at(page, '/work', 'work');
  });

  test('with reduced motion it is simply there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about');
    await expect(page.locator('#panel:modal')).toBeVisible();
    await complete(page);
  });
});

test.describe('the categories of Work', () => {
  const ids = (entries: Filed[]) => inUse(entries).map(({ id }) => id);
  const project: Filed = { in: ['projects'] }, both: Filed = { in: ['projects', 'hackathons'] };

  test('a category is there exactly as long as something published belongs to it', () => {
    expect(ids([])).toEqual(['all']);
    expect(ids([project])).toEqual(['all', 'projects']);
    // The first of its kind brings its category, in its place, and the last one takes it away
    expect(ids([project, { in: ['accomplishments'] }])).toEqual(['all', 'projects', 'accomplishments']);
    expect(ids([both, { in: ['certifications'] }, { in: ['research'] }])).toEqual(['all', 'projects', 'hackathons', 'research', 'certifications']);
    expect(ids([both])).toEqual(['all', 'projects', 'hackathons']);
    // Drafts count nowhere
    expect(ids([project, { in: ['research'], draft: true }])).toEqual(['all', 'projects']);
    expect(published([project, { in: ['research'], draft: true }])).toEqual([project]);
  });

  test('folded it shows the choice, unfolded all of them, by mouse and by keyboard', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    const filter = page.locator('[data-selector="category"] .filter'), options = page.locator('[data-selector="category"] button[value]');
    const names = await options.evaluateAll((all) => all.map((one) => (one as HTMLButtonElement).value));
    // None without entries: each one leads to something, and none is missing
    const used = await page.locator('.work li').evaluateAll((all) => [...new Set(all.flatMap((one) => (one as HTMLElement).dataset.in!.split(' ')))]);
    expect([...names].sort()).toEqual(['all', ...used].sort());
    await expect(options.locator('.number')).toHaveText(names.map((_, i) => String(i + 1).padStart(2, '0')));
    await expect(filter).toHaveAttribute('aria-expanded', 'false');
    await expect(options.filter({ visible: true })).toHaveCount(1);
    await filter.focus();
    await page.keyboard.press('Enter');
    await expect(filter).toHaveAttribute('aria-expanded', 'true');
    await expect(options.filter({ visible: true })).toHaveCount(names.length);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(options.nth(1)).toHaveAttribute('aria-pressed', 'true');
    // Escape folds first, and leaves the section only the next time
    await page.keyboard.press('Escape');
    await expect(filter).toBeFocused();
    await expect(options.filter({ visible: true })).toHaveCount(1);
    // And it goes on working after a choice, and after a reload that keeps the choice
    await page.keyboard.press('Enter');
    await expect(options.filter({ visible: true })).toHaveCount(names.length);
    await filter.click();
    await expect(options.filter({ visible: true })).toHaveCount(1);
    await page.reload();
    await at(page, '/work', 'work');
    await expect(options.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await filter.click();
    await expect(options.filter({ visible: true })).toHaveCount(names.length);
    await options.first().click();
    await expect(options.first()).toHaveAttribute('aria-pressed', 'true');
    await filter.click();
    await expect(options.filter({ visible: true })).toHaveCount(1);
    await at(page, '/work', 'work');
  });

  for (const [width, height] of [[1024, 600], [1280, 561], [1366, 768], [1536, 730], [2560, 1080], [1280, 500], [768, 1024]]) test(`in the timeline the line below the image never lies on it, at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.locator('[data-selector="mode"] [value="timeline"]').click();
    await page.waitForTimeout(1200);
    for (const link of await page.locator('.work li a').all()) {
      await link.focus();
      const frame = (await page.locator('.work .current .frame').boundingBox())!, line = (await page.locator('.work .caption').boundingBox())!;
      expect(frame.width).toBeGreaterThan(150);
      expect(Math.abs(frame.width - frame.height)).toBeLessThan(2);
      expect(line.y - (frame.y + frame.height)).toBeGreaterThan(8);
    }
  });
  for (const mode of ['gallery', 'grid', 'stack', 'timeline']) test(`every category in ${mode}, each entry once`, async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    if (mode !== 'gallery') await page.locator(`[data-selector="mode"] [value="${mode}"]`).click();
    await page.locator('[data-selector="category"] .filter').click();
    for (const value of await page.locator('[data-selector="category"] button[value]').evaluateAll((all) => all.map((one) => (one as HTMLButtonElement).value).reverse())) {
      await page.locator(`[data-selector="category"] [value="${value}"]`).click();
      const seen = await page.locator('.work li').evaluateAll((all, value) => { const shown = all.filter((one) => !(one as HTMLElement).hidden) as HTMLElement[]; return { ids: shown.map((one) => one.querySelector<HTMLElement>('[data-to]')!.dataset.to!), right: shown.every((one) => value === 'all' || one.dataset.in!.split(' ').includes(value)), all: all.length }; }, value);
      expect(seen.ids.length).toBeGreaterThan(0);
      expect(new Set(seen.ids).size).toBe(seen.ids.length);
      expect(seen.right).toBe(true);
      if (value === 'all') expect(seen.ids.length).toBe(seen.all);
    }
  });

  test('a choice that no longer exists falls back to All', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('category', 'accomplishments'));
    await page.goto('/work');
    await at(page, '/work', 'work');
    await expect(page.locator('[data-selector="category"] [aria-pressed="true"]')).toHaveAttribute('value', 'all');
    expect(await page.locator('.work li').evaluateAll((all) => all.some((one) => (one as HTMLElement).hidden))).toBe(false);
  });

  test('every cover is square, present and loaded', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.locator('[data-selector="mode"] [value="stack"]').click();
    const images = await page.locator('.work li').evaluateAll(async (all) => Promise.all(all.map(async (one) => { const it = one.querySelector('img'); if (!it) return 'none'; it.loading = 'eager'; await it.decode(); return it.naturalWidth === it.naturalHeight ? 'square' : 'other'; })));
    expect(new Set(images)).toEqual(new Set(['square']));
  });
});

test.describe('what was kept in the browser is not trusted', () => {
  for (const kept of ['null', '[]', '{"path":"/work"}', '{"path":"/work","scrolls":7}', 'not JSON']) test(`places: ${kept}`, async ({ page }) => {
    await page.addInitScript((value) => sessionStorage.setItem('places', value), kept);
    await page.goto('/work');
    await at(page, '/work', 'work');
    await nav(page, 'about').click();
    await at(page, '/about', 'about');
  });
  test('the way up from the Journal leads only to places of this site', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('surface', '/evil.example'));
    await page.goto('/journal');
    await at(page, '/journal', 'journal');
    await expect(rise(page)).toHaveAttribute('href', '/about');
  });
});

test.describe('what the public site contains', () => {
  const files = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? files(join(folder, one.name)) : [join(folder, one.name)]));
  test('nothing of the Journal but its announcement', () => {
    const all = files('dist');
    expect(all.filter((name) => /preview|journal[\\/]./.test(name) && !/journal[\\/]index\.html$/.test(name))).toEqual([]);
    const text = all.filter((name) => /\.(html|js|css|xml|txt|json)$/.test(name)).map((name) => readFileSync(name, 'utf8')).join('\n');
    for (const word of ['Building with purpose', 'building-with-purpose', 'laceholder text', 'Placeholder for', '<article data-article', '>All writing<']) expect(text.includes(word), word).toBe(false);
  });
  test('it may be found, but for the notice and the page for wrong addresses, and leads to no broken place', () => {
    const pages = files('dist').filter((name) => name.endsWith('.html')), known = new Set(files('dist').map((name) => name.replace(/\\/g, '/').replace(/^dist/, '').replace(/\/index\.html$/, '') || '/'));
    for (const name of pages) {
      const html = readFileSync(name, 'utf8');
      expect(html.includes('content="noindex"'), name).toBe(/404\.html$|privacy/.test(name));
      for (const [, address] of html.matchAll(/\b(?:href|src)="(\/[^"#?]*)"/g)) expect(known.has(address === '/' ? '/' : address.replace(/\/$/, '')), `${name} leads to ${address}`).toBe(true);
    }
  });
  test('only the images of Work are there, and nothing that explains the source', () => {
    const names = files('dist').map((name) => name.replace(/\\/g, '/')), known = readdirSync('src/assets/work').map((name) => name.replace(/\.\w+$/, ''));
    // A picture that only a draft uses would otherwise be published without its text
    expect(names.filter((name) => /\.(webp|jpe?g|png|avif)$/.test(name) && !/\/share\.jpg$/.test(name)).filter((name) => !known.some((one) => name.includes(`/_astro/${one}.`)))).toEqual([]);
    expect(names.filter((name) => name.endsWith('.map'))).toEqual([]);
  });
  test('the scripts written into the pages are the ones the headers allow', () => {
    const allowed = readFileSync('public/_headers', 'utf8');
    for (const name of files('dist').filter((one) => one.endsWith('.html'))) {
      for (const [, attributes, body] of readFileSync(name, 'utf8').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
        if (!attributes.includes('src=')) expect(allowed, `${name} has a script with another hash`).toContain(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
      }
    }
  });
  test('nothing is shipped that licenses.txt does not name', () => {
    const names = files('dist').map((name) => name.replace(/\\/g, '/')), notices = readFileSync('public/licenses.txt', 'utf8');
    // The fallback fonts and picture decoders of PDF.js come under other licenses, and the approved résumé needs neither
    expect(names.filter((name) => /\.(ttf|otf|pfb|wasm)$/.test(name))).toEqual([]);
    for (const font of new Set(names.flatMap((name) => name.match(/_astro\/([a-z-]+?)-(?:latin|cyrillic|greek|vietnamese)/)?.[1] ?? []))) expect(notices.toLowerCase(), font).toContain(font.replace(/-/g, ' '));
    for (const name of ['PDF.js', 'core-js']) expect(notices).toContain(name);
  });
  test('the only résumé is the one David approved', () => {
    const documents = execFileSync('git', ['ls-files', '*.pdf', '*.doc', '*.docx'], { encoding: 'utf8' }).trim().split('\n').sort();
    expect(documents).toEqual(['public/resume.pdf', 'tests/fixtures/sample.pdf']);
    for (const file of ['public/resume.pdf', 'dist/resume.pdf']) expect(createHash('sha256').update(readFileSync(file)).digest('hex'), `${file} is not the approved one`).toBe(approved);
  });
});

test.describe('the résumé', () => {
  test('opens at once over the same scenery, and leaves everything as it was', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.locator('[data-selector="mode"] [value="stack"]').click();
    await page.locator('[data-selector="category"] .filter').click();
    await page.locator('[data-selector="category"] [value="hackathons"]').click();
    await page.waitForTimeout(900);
    await link(page).click();
    // No journey: the water stays the same, and the card grows out of the one that was open
    expect(await card(page).evaluate((it) => it.matches(':modal'))).toBe(true);
    await expect(page.locator('html')).not.toHaveClass(/under/);
    await expect.poll(() => path(page)).toBe('/resume');
    await expect(page).toHaveTitle('Résumé · David Ribeiro');
    await expect(panel(page)).toBeHidden();
    await shown(page);
    await page.keyboard.press('ArrowRight');
    await leave(page).click();
    await at(page, '/work', 'work');
    await expect(card(page)).toBeHidden();
    await expect(page.locator('.work')).toHaveAttribute('data-mode', 'stack');
    await expect(page.locator('.work li:visible')).toHaveCount(4);
    await expect(link(page)).toBeFocused();
  });

  test('Escape takes one step, and Back and Forward agree', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.locator('.work [data-to="work-artemis"]').click();
    await at(page, '/work/artemis', 'work-artemis');
    await link(page).click();
    await page.keyboard.press('Escape');
    await at(page, '/work/artemis', 'work-artemis');
    await page.goForward();
    await expect(card(page)).toBeVisible();
    await page.goBack();
    await at(page, '/work/artemis', 'work-artemis');
    await expect(card(page)).toBeHidden();
  });

  test('after a reload it still leads back to where one was, and remembers how far it was read', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.locator('[data-selector="mode"] [value="timeline"]').click();
    await page.locator('.work [data-to="work-artemis"]').click();
    await at(page, '/work/artemis', 'work-artemis');
    await link(page).click();
    await shown(page);
    await page.waitForTimeout(1000);
    const paper = page.locator('#resume .paper');
    await paper.evaluate((it) => { it.scrollTop = 150; });
    await leave(page).click();
    await expect(card(page)).toBeHidden();
    await link(page).click();
    await expect.poll(() => paper.evaluate((it) => it.scrollTop)).toBe(150);
    await page.reload();
    await shown(page);
    await leave(page).click();
    await at(page, '/work/artemis', 'work-artemis');
    await page.keyboard.press('Escape');
    await at(page, '/work', 'work');
    await expect(page.locator('.work')).toHaveAttribute('data-mode', 'timeline');
  });

  test('a reload loses neither the place in the gallery nor how far something was read', async ({ page }) => {
    await page.goto('/work');
    await at(page, '/work', 'work');
    await page.waitForTimeout(900);
    for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await row(page))[3]).toBe(0);
    await link(page).click();
    await shown(page);
    await page.waitForTimeout(1000);
    await page.reload();
    await shown(page);
    await leave(page).click();
    await at(page, '/work', 'work');
    await expect.poll(async () => Math.abs((await row(page))[3])).toBeLessThan(40);
    await page.locator('[data-selector="mode"] [value="timeline"]').click();
    const stage = page.locator('.work .stage');
    await page.waitForTimeout(900);
    await page.setViewportSize({ width: 1000, height: 600 });
    const left = await stage.evaluate((it) => { it.scrollTop = 60; return it.scrollTop; });
    expect(left).toBeGreaterThan(20);
    await page.reload();
    await at(page, '/work', 'work');
    await expect.poll(() => stage.evaluate((it) => it.scrollTop)).toBe(left);
    // And below the water it still knows the way up
    await page.locator('.work [data-to="work-artemis"]').click();
    await at(page, '/work/artemis', 'work-artemis');
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await page.reload();
    await at(page, '/journal', 'journal');
    await rise(page).click();
    await at(page, '/work/artemis', 'work-artemis');
  });

  test('opened and closed in a hurry it ends where it should', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    for (const pause of [0, 40, 200, 500, 900]) {
      await link(page).evaluate((it: HTMLElement) => it.click());
      await page.waitForTimeout(pause);
      await page.keyboard.press('Escape');
      await expect(card(page)).toBeHidden();
      await at(page, '/about', 'about');
    }
    // Closed and opened again in one breath, it stays open
    await page.evaluate(async () => {
      const open = document.querySelector<HTMLElement>('#panel .resume')!, close = document.querySelector<HTMLElement>('#resume .leave')!;
      for (let n = 0; n < 5; n++) { open.click(); await new Promise((done) => setTimeout(done, 30)); close.click(); await new Promise((done) => addEventListener('popstate', done, { once: true })); }
      open.click();
    });
    await page.waitForTimeout(1500);
    expect(path(page)).toBe('/resume');
    await expect(card(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await at(page, '/about', 'about');
    // Turned round while it goes back
    await link(page).click();
    await page.waitForTimeout(900);
    await page.evaluate(async () => { history.back(); await new Promise((done) => setTimeout(done, 200)); history.forward(); });
    await page.waitForTimeout(1200);
    await expect(card(page)).toBeVisible();
    await expect(page.locator('#resume .card')).toBeVisible();
    expect(await page.locator('#resume .card').evaluate((it) => getComputedStyle(it).opacity)).toBe('1');
    expect(await card(page).getAttribute('data-moving')).toBeNull();
  });

  test('a direct visit and a reload lead out to the ocean', async ({ page }) => {
    await page.goto('/resume');
    await shown(page);
    await page.reload();
    await shown(page);
    await expect(card(page)).toBeVisible();
    await leave(page).click();
    await ocean(page);
    await expect(page.locator('#index')).toBeFocused();
  });

  test('the same paper as the cards beside it, and two controls underneath', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/resume');
    await shown(page);
    for (const night of [false, true]) {
      await page.evaluate((on) => document.documentElement.classList.toggle('night', on), night);
      await page.waitForTimeout(1000);
      const [mine, theirs] = await page.evaluate(() => ['#resume .card', '#panel'].map((one) => getComputedStyle(document.querySelector(one)!).backgroundColor));
      expect(mine).toBe(theirs);
      await expect(page.locator('#resume .paper')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    }
    await expect(page.locator('#resume .controls > :is(a, button):visible')).toHaveText([/Close/, '', /Download PDF/]);
    const paper = (await page.locator('#resume .paper').boundingBox())!, bar = (await page.locator('#resume .controls').boundingBox())!;
    expect(bar.y).toBeGreaterThan(paper.y + paper.height);
    await expect(page.locator('#resume .paper')).toBeFocused();
    const reached: string[] = [];
    for (let n = 0; n < 4; n++) { await page.keyboard.press('Tab'); reached.push(await page.evaluate(() => document.activeElement!.textContent!.trim())); }
    expect(reached.join()).toMatch(/Close,,Download PDF/);
  });

  for (const [width, height] of [[1440, 900], [390, 844], [667, 375]]) test(`the note beside the download, at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/resume');
    await shown(page);
    const icon = page.getByRole('button', { name: 'About this résumé' }), note = page.locator('#about-resume');
    const places = () => page.locator('#resume :is(.paper, .leave, .save, .about-it, .card)').evaluateAll((all) => all.map((one) => { const box = one.getBoundingClientRect(); return [box.x, box.y, box.width, box.height].map(Math.round).join(); }));
    const before = await places();
    await expect(note).toBeHidden();
    await icon.click();
    await expect(note).toBeVisible();
    await expect(note).toHaveCSS('opacity', '1');
    await expect(note).toContainText('This résumé has been adapted for public viewing. For a full copy or other professional inquiries, please contact me via email.');
    await expect(note.getByRole('link')).toHaveAttribute('href', /^mailto:.+@/);
    // Nothing makes way for it, and all of it is on the screen
    expect(await places()).toEqual(before);
    const box = (await note.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    await icon.click();
    await expect(note).toBeHidden();
    // A press beside it closes only the note, also outside the card
    for (const [x, y] of [[width / 2, 60], [2, height / 2]]) {
      await icon.click();
      await page.mouse.click(x, y);
      await expect(note).toBeHidden();
      await expect(card(page)).toBeVisible();
    }
    // By keyboard: open, on to the address, and Escape takes one step at a time
    await icon.focus();
    await page.keyboard.press('Enter');
    await expect(icon).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(note.getByRole('link')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(note).toBeHidden();
    await expect(icon).toBeFocused();
    await page.keyboard.press('Escape');
    await ocean(page);
  });

  test('large enough to read, and it scrolls by wheel and by key', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/resume');
    await shown(page);
    const paper = page.locator('#resume .paper'), sheet = page.locator('#resume .sheet').first();
    // A résumé is set in 10 points. That is at least 15 pixels here
    expect((await sheet.evaluate((it) => it.clientWidth)) / 612 * 10).toBeGreaterThanOrEqual(15);
    const top = () => paper.evaluate((it) => it.scrollTop);
    await page.keyboard.press('PageDown');
    await expect.poll(top).toBeGreaterThan(200);
    // The page has stopped moving
    await page.waitForTimeout(700);
    const before = await top();
    await page.mouse.move(720, 450);
    // As a person would: turned again when nothing came of it. A busy machine can lose a single one
    await expect(async () => { await page.mouse.wheel(0, 300); await expect.poll(top, { timeout: 1500 }).toBeGreaterThan(before + 200); }).toPass();
  });

  test('the document: every page, real text, working links, plain white', async ({ page }) => {
    await page.goto('/resume');
    await shown(page);
    const sheets = page.locator('#resume .sheet');
    await expect(sheets).toHaveCount(2);
    await expect(sheets.first()).toContainText('Sample Person - page 1');
    const box = (await sheets.first().boundingBox())!;
    expect(box.width / box.height).toBeCloseTo(612 / 792, 2);
    // The words lie on their picture
    const words = (await page.locator('#resume .words span', { hasText: 'Sample Person' }).first().boundingBox())!;
    expect((words.x - box.x) / box.width).toBeCloseTo(72 / 612, 1);
    expect((words.y + words.height / 2 - box.y) / box.height).toBeCloseTo((792 - 724) / 792, 1);
    await expect(page.locator('#resume .sheet > a')).toHaveAttribute('href', 'https://example.com/');
    await page.locator('#resume .words span', { hasText: 'Line 3 of' }).first().selectText();
    expect(await page.evaluate(() => getSelection()!.toString())).toContain('made-up document');
    const corner = await page.locator('#resume .sheet canvas').first().evaluate((it: HTMLCanvasElement) => [...it.getContext('2d')!.getImageData(3, 3, 1, 1).data]);
    expect(corner).toEqual([255, 255, 255, 255]);
    await page.locator('#resume .paper').evaluate((it) => it.scrollTo(0, it.scrollHeight));
    await expect(sheets.nth(1)).toContainText('page 2');
  });

  test('the download is the original file', async ({ page }) => {
    await page.goto('/resume');
    await shown(page);
    // The browser's own download does not pass through the page's routes, so the link is followed by hand
    const save = page.getByRole('link', { name: 'Download PDF' });
    await expect(save).toHaveAttribute('download', 'David Ribeiro Resume.pdf');
    const bytes = await save.evaluate(async (it: HTMLAnchorElement) => [...new Uint8Array(await (await fetch(it.href)).arrayBuffer())]);
    expect(Buffer.from(bytes).equals(sample)).toBe(true);
  });

  test('it is ready before anyone asks for it', async ({ page }) => {
    await page.goto('/about');
    await at(page, '/about', 'about');
    await shown(page);
    await expect(card(page)).toBeHidden();
    await expect(page.locator('#resume .sheet canvas').first()).toBeAttached();
  });

  for (const [name, answer] of [
    ['is missing', { status: 404, body: 'none' }],
    ['is answered with a page', { status: 200, contentType: 'text/html', body: '<!doctype html><p>Not here' }],
  ] as const) {
    test(`when the file ${name}, the card says so`, async ({ page }) => {
      await page.route('**/resume.pdf', (route) => route.fulfill(answer));
      await page.goto('/resume');
      await expect(page.locator('#resume .note').first()).toHaveText('The résumé is not here yet.');
      await expect(page.locator('#resume .save')).toBeHidden();
      await leave(page).click();
      await ocean(page);
    });
  }

  test('when the document cannot be drawn, there is another way to it', async ({ page }) => {
    await page.route(/pdf\.worker/, (route) => route.abort());
    await page.goto('/resume');
    await expect(card(page)).toHaveAttribute('data-state', /embedded|failed/);
    await expect(page.locator('#resume .save')).toBeVisible();
  });

  test('a page that cannot be drawn is noticed before anyone looks at it', async ({ page }) => {
    await without(page, '2d');
    await page.goto('/about');
    await expect(card(page)).toHaveAttribute('data-state', /embedded|failed/);
  });
});

test.describe('on very low screens, such as a page zoomed to 200%', () => {
  for (const [width, height] of [[683, 384], [667, 375], [320, 256]]) for (const [address, words] of [['/about', '.about .note'], ['/work', '.work li:first-child .title'], ['/work/artemis', '.facts > :last-child'], ['/journal', '.answer']]) {
    test(`${address} can be read at ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(address);
      await expect(page.locator('dialog:modal')).toBeVisible();
      await page.waitForTimeout(4000);
      // Whatever there is to read can be brought fully into the card
      const text = page.locator('.view:not([hidden])').locator(words);
      await text.evaluate((it) => it.scrollIntoView({ block: 'center' }));
      const [card_, mine] = [(await panel(page).boundingBox())!, (await text.boundingBox())!];
      expect(mine.height).toBeGreaterThan(8);
      expect(mine.y).toBeGreaterThanOrEqual(card_.y - 1);
      expect(mine.y + Math.min(mine.height, 60)).toBeLessThanOrEqual(card_.y + card_.height + 1);
      const covered = await text.evaluate((it) => { const box = it.getBoundingClientRect(), top = document.elementFromPoint(box.left + Math.min(box.width, 40) / 2, box.top + Math.min(box.height, 16) / 2); return !(top && (it.contains(top) || top.contains(it))); });
      expect(covered).toBe(false);
      // And nothing lies over anything else
      const parts = await panel(page).evaluate((it) => ['header', '.view:not([hidden])', 'footer'].map((one) => { const part = it.querySelector(one)!, box = part.getBoundingClientRect(); return { top: box.top, bottom: Math.max(box.bottom, box.top + part.scrollHeight) }; }));
      expect(parts[1].top).toBeGreaterThanOrEqual(parts[0].bottom - 1);
      expect(parts[2].top).toBeGreaterThanOrEqual(parts[1].bottom - 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  for (const address of ['/about', '/work', '/work/artemis', '/journal', '/resume']) {
    test(`${address} fits, and its controls are easy to press`, async ({ page }) => {
      await page.goto(address);
      await expect(page.locator('dialog:modal')).toBeVisible();
      await page.waitForTimeout(700);
      expect(await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])).toEqual([390, 390]);
      const box = (await page.locator('dialog:modal').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      expect(box.y + box.height).toBeLessThanOrEqual(844);
      const small = await page.locator('dialog:modal :is(a, button):visible').evaluateAll((all) => all.filter((one) => !one.closest('.sheet, .stage')).map((one) => ({ name: (one.getAttribute('aria-label') ?? one.textContent)!.trim(), box: one.getBoundingClientRect() })).filter(({ box }) => box.height < 24 || box.width < 24).map(({ name }) => name));
      expect(small).toEqual([]);
    });
  }
  test('tapping twice brings the document closer', async ({ page }) => {
    await page.goto('/resume');
    await shown(page);
    const wide = () => page.locator('#resume .sheet').first().evaluate((it) => it.clientWidth);
    const before = await wide();
    await page.touchscreen.tap(150, 300);
    await page.touchscreen.tap(150, 300);
    await expect.poll(wide).toBeGreaterThan(before * 2);
    await leave(page).tap();
    await ocean(page);
  });
});

test.describe('when the scripts never arrive', () => {
  for (const [address, words] of [['/', 'ls'], ['/about', 'The best is still'], ['/work/artemis', 'Artemis'], ['/resume', 'Download']] as const) {
    test(`${address} shows as it does without them`, async ({ page }) => {
      await page.route(/_astro\/Site.*\.js$/, (route) => route.abort());
      await page.goto(address);
      await expect(page.locator('html')).not.toHaveClass(/\bjs\b|closed/);
      await expect(page.getByText(words).filter({ visible: true }).first()).toBeVisible();
    });
  }
});

test('a printed page has all of its words', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await page.goto('/about');
  await at(page, '/about', 'about');
  await page.emulateMedia({ media: 'print' });
  // Nothing is kept inside a window of its own
  expect(await page.locator('#panel, [data-view="about"]').evaluateAll((all) => all.map((one) => getComputedStyle(one).overflowY))).toEqual(['visible', 'visible']);
  await expect(page.locator('#scene')).toBeHidden();
});

test('pressing twice brings the document closer when the browser is zoomed far in, and so do + and -', async ({ page }) => {
  // 1280 by 800 at 200%
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto('/resume');
  await expect(page.locator('#resume')).toHaveAttribute('data-state', 'shown');
  const wide = async () => (await page.locator('#resume .pages').boundingBox())!.width, before = await wide();
  await page.keyboard.press('+');
  expect(await wide()).toBeGreaterThan(before * 2);
  await page.keyboard.press('-');
  expect(await wide()).toBe(before);
  await page.locator('#resume .pages').dblclick({ position: { x: 100, y: 100 } });
  expect(await wide()).toBeGreaterThan(before * 2);
});
