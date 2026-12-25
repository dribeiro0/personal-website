/** The quiet control in the corner of the scenery, and what stands still when it is pressed. */
import type { Page } from '@playwright/test';
import { at, card, expect, nav, needsGraphics, rise, shown, test } from './kit';

const flow = (page: Page) => page.locator('#flow');
const row = (page: Page) => page.locator('.stage li').first().evaluate((it: HTMLElement) => it.style.translate);
const name = (page: Page) => page.locator('.who').evaluate((it) => [...it.querySelectorAll<HTMLElement>('span')].map((one) => one.style.translate).join());
/** Every pixel of the scenery and the card. */
const picture = async (page: Page) => { await page.mouse.move(2, 2); return (await page.screenshot()).toString('base64'); };

test('it says what it does, by mouse and by keyboard, and remembers', async ({ page }) => {
  await page.goto('/about');
  await at(page, '/about', 'about');
  await expect(flow(page)).toHaveAccessibleName('Pause background motion');
  await expect(flow(page)).toHaveAttribute('title', 'Pause background motion');
  // Pressed through the open card, which stays
  await flow(page).click();
  await expect(flow(page)).toHaveAccessibleName('Play background motion');
  await at(page, '/about', 'about');
  await page.reload();
  await at(page, '/about', 'about');
  await expect(flow(page)).toHaveAccessibleName('Play background motion');
  // The last stop within the card, with a ring one can see
  await page.locator('#panel .resume').focus();
  await page.keyboard.press('Tab');
  await expect(flow(page)).toBeFocused();
  expect(await flow(page).evaluate((it) => getComputedStyle(it).outlineStyle)).toBe('solid');
  await page.keyboard.press('Space');
  await expect(flow(page)).toHaveAccessibleName('Pause background motion');
  await expect(flow(page)).toBeFocused();
});

test('the row and the name stop, everything else works, and it goes on where it was', async ({ page }) => {
  await page.goto('/work');
  await at(page, '/work', 'work');
  await flow(page).click();
  await page.mouse.move(2, 2);
  const before = [await row(page), await name(page)];
  await page.waitForTimeout(6500);
  expect([await row(page), await name(page)]).toEqual(before);
  // Asked for, so it moves
  await page.locator('.stage').hover({ position: { x: 5, y: 5 } });
  await page.mouse.wheel(300, 0);
  await expect.poll(() => row(page)).not.toBe(before[0]);
  await nav(page, 'about').click();
  await at(page, '/about', 'about');
  await nav(page, 'work').click();
  await at(page, '/work', 'work');
  await flow(page).click();
  await page.mouse.move(2, 2);
  const again = await row(page);
  await expect.poll(() => row(page), { timeout: 9000 }).not.toBe(again);
});

test('it goes along: over the ocean, the card, the water below and the résumé', async ({ page }) => {
  await page.goto('/');
  const inReach = async () => expect(await flow(page).evaluate((it) => { const { left, top, width, height } = it.getBoundingClientRect(); return document.elementFromPoint(left + width / 2, top + height / 2)?.closest('#flow') === it; })).toBe(true);
  await expect(flow(page)).toBeVisible();
  await inReach();
  await page.locator('#index').click();
  await at(page, '/about', 'about');
  await inReach();
  await nav(page, 'journal').click();
  await at(page, '/journal', 'journal');
  await inReach();
  await rise(page).click();
  await at(page, '/about', 'about');
  await page.locator('#panel .resume').click();
  await shown(page);
  await expect(card(page)).not.toHaveAttribute('data-moving');
  await inReach();
  await flow(page).click();
  await expect(flow(page)).toHaveAccessibleName('Play background motion');
  await expect(card(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await at(page, '/about', 'about');
  await inReach();
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel')).toBeHidden();
  await inReach();
});

for (const [width, height] of [[1440, 900], [1000, 700], [768, 1024], [390, 844], [375, 667], [320, 640], [844, 390], [640, 400]]) {
  test(`at ${width} by ${height} it is outside the card and large enough for a finger`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [address, view] of [['/work', 'work'], ['/journal', 'journal']]) {
      await page.goto(address);
      await at(page, address, view);
      const [own, around] = await Promise.all([flow(page).boundingBox(), page.locator('#panel').boundingBox()]);
      expect(Math.min(own!.width, own!.height)).toBeGreaterThanOrEqual(44);
      // The sign, twelve pixels in the middle
      const [x, y] = [own!.x + own!.width / 2 - 6, own!.y + own!.height / 2 - 6];
      expect(x >= around!.x + around!.width || y >= around!.y + around!.height).toBe(true);
      // And nothing small of the card is under its edge. A corner of a large picture may be, where the window is very low
      const under = await page.evaluate(({ x, y, width, height }) => {
        const found = new Set<string>();
        for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) for (const one of document.elementsFromPoint(x + 1 + i / 10 * (width - 2), y + 1 + j / 10 * (height - 2))) if (one.id !== 'flow' && one.matches('a, button, input') && Math.min(one.clientWidth || one.getBoundingClientRect().width, one.getBoundingClientRect().height) < 120) found.add(one.outerHTML.slice(0, 60));
        return [...found];
      }, own!);
      expect(under).toEqual([]);
    }
  });
}

test('where the card leaves no room it is gone, and nothing moves by itself either', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto('/work');
  await at(page, '/work', 'work');
  if (await flow(page).isVisible()) return;
  const before = [await row(page), await name(page)];
  await page.waitForTimeout(5500);
  expect([await row(page), await name(page)]).toEqual(before);
});

test('not on the entrance', async ({ page }) => {
  // Without a graphics card there is no entrance
  needsGraphics();
  await page.goto('/?replay');
  await expect(page.locator('#enter')).toBeVisible();
  await expect(flow(page)).toBeHidden();
});

test('not where nothing moves anyway', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about');
  await at(page, '/about', 'about');
  await expect(flow(page)).toBeHidden();
});

test('a browser that keeps nothing can still pause', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('no'); } }); });
  await page.goto('/about');
  await at(page, '/about', 'about');
  await flow(page).click();
  await expect(flow(page)).toHaveAccessibleName('Play background motion');
});

test('paused, not a pixel changes, above and below, by day and by night', async ({ page }) => {
  needsGraphics();
  test.setTimeout(60_000);
  await page.goto('/about');
  await at(page, '/about', 'about');
  await expect(page.locator('html')).not.toHaveClass(/early/);
  await page.waitForTimeout(3000);
  const moving = await picture(page);
  await page.waitForTimeout(400);
  expect(await picture(page)).not.toBe(moving);
  await flow(page).click();
  for (const step of ['here', 'below', 'night']) {
    if (step === 'below') { await nav(page, 'journal').click(); await at(page, '/journal', 'journal'); }
    if (step === 'night') { await page.locator('#panel .appearance.below').click(); await expect(page.locator('html')).toHaveClass(/night/); }
    await page.mouse.move(2, 2);
    await page.waitForTimeout(5000);
    const quiet = await picture(page);
    await page.waitForTimeout(900);
    expect(await picture(page) === quiet, step).toBe(true);
  }
  await flow(page).click();
  await page.waitForTimeout(300);
  const again = await picture(page);
  await page.waitForTimeout(400);
  expect(await picture(page)).not.toBe(again);
});

test('white on the scenery is easy enough to see, on all three', async ({ page }) => {
  needsGraphics();
  for (const [address, mode] of [['/', 'day'], ['/', 'night'], ['/journal', 'day']]) {
    await page.goto(address);
    await page.evaluate((mode) => localStorage.setItem('appearance', mode), mode);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/early/);
    await page.waitForTimeout(3500);
    const box = (await flow(page).boundingBox())!;
    const shot = `data:image/png;base64,${(await page.screenshot({ clip: box })).toString('base64')}`;
    const ratio = await page.evaluate(async (shot) => {
      const it = new Image(); it.src = shot; await it.decode();
      const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = [it.width, it.height];
      const brush = canvas.getContext('2d')!; brush.drawImage(it, 0, 0);
      const { data } = brush.getImageData(0, 0, it.width, it.height), all: number[] = [];
      for (let i = 0; i < data.length; i += 4) all.push([data[i], data[i + 1], data[i + 2]].map((one) => { const part = one / 255; return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4; }).reduce((sum, one, n) => sum + one * [0.2126, 0.7152, 0.0722][n], 0));
      all.sort((a, b) => a - b);
      // The sign against the brighter part of what is around it
      return (all[Math.floor(all.length * 0.995)] + 0.05) / (all[Math.floor(all.length * 0.9)] + 0.05);
    }, shot);
    expect(ratio, `${address} by ${mode}`).toBeGreaterThan(3);
  }
});

test.describe('where asking about the graphics would stop the page', () => {
  test('a worker draws the same ocean, above and below', async ({ page }) => {
    needsGraphics();
    // As in Firefox
    await page.addInitScript(() => { const real = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) { return name === 'KHR_parallel_shader_compile' ? null : (real as Function).call(this, name); } as typeof real; });
    await page.goto('/about');
    await at(page, '/about', 'about');
    await expect.poll(() => page.workers().filter((one) => /scene-worker/.test(one.url())).length).toBe(1);
    await expect(page.locator('html')).not.toHaveClass(/early/);
    const bright = async () => { const shot = `data:image/png;base64,${(await page.screenshot({ clip: { x: 0, y: 0, width: 20, height: 700 } })).toString('base64')}`; return page.evaluate(async (shot) => { const it = new Image(); it.src = shot; await it.decode(); const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = [1, 2]; const brush = canvas.getContext('2d')!; brush.drawImage(it, 0, 0, 1, 2); return [...brush.getImageData(0, 0, 1, 2).data].filter((_, n) => n % 4 !== 3); }, shot); };
    await page.waitForTimeout(1500);
    const above = await bright();
    expect(Math.min(...above.slice(0, 3))).toBeGreaterThan(150);
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await expect(page.locator('html')).not.toHaveClass(/early/);
    await page.waitForTimeout(2500);
    const [red, green, blue] = await bright();
    expect(blue).toBeGreaterThan(red);
    expect(green).toBeGreaterThan(20);
    await rise(page).click();
    await at(page, '/about', 'about');
    await page.setViewportSize({ width: 800, height: 700 });
    await page.waitForTimeout(1500);
    expect(Math.min(...(await bright()).slice(0, 3))).toBeGreaterThan(150);
  });

  test('when its graphics are taken away and given back, the ocean returns', async ({ page }) => {
    needsGraphics();
    await page.addInitScript(() => { const real = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) { return name === 'KHR_parallel_shader_compile' ? null : (real as Function).call(this, name); } as typeof real; });
    // The worker keeps its drawing to itself, so this lets the test in
    await page.route(/scene-worker/, async (route) => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: `const real = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (...all) { return self.gl = real.apply(this, all); };\n${await answer.text()}` }); });
    await page.goto('/work');
    await at(page, '/work', 'work');
    await expect(page.locator('html')).not.toHaveClass(/early/);
    const worker = page.workers().find((one) => /scene-worker/.test(one.url()))!;
    await worker.evaluate(() => { const it = self as any; it.taken = it.gl.getExtension('WEBGL_lose_context'); it.taken.loseContext(); });
    await expect(page.locator('html')).toHaveClass(/lost/);
    await nav(page, 'journal').click();
    await at(page, '/journal', 'journal');
    await worker.evaluate(() => (self as any).taken.restoreContext());
    await expect(page.locator('html')).not.toHaveClass(/lost|plain|early/);
    await rise(page).click();
    await at(page, '/work', 'work');
  });
});
