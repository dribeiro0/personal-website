/** The whole Journal, in the private preview build. Everything in it is a sample. */
import { at, expect, nav, panel, rise, test } from './kit';
import { previewPort } from './ports.mjs';

test.use({ baseURL: `http://localhost:${previewPort}`, viewport: { width: 1200, height: 800 } });

test('the catalog comes first, and choosing a piece parts it into two', async ({ page }) => {
  await page.goto('/preview/work');
  await at(page, '/preview/work', 'work');
  await nav(page, 'journal').click();
  await at(page, '/preview/journal', 'journal');
  await expect(panel(page)).toHaveAttribute('data-form', 'sheet');
  await expect(page.locator('.first')).toContainText('Building with purpose');
  await page.locator('.past').getByRole('link', { name: 'On independence' }).click();
  await at(page, '/preview/journal/on-independence', 'reading');
  await expect(page).toHaveTitle('On independence · David Ribeiro');
  await expect(panel(page)).toHaveAttribute('data-form', 'pages');
  await expect(page.locator('[data-article="on-independence"] h3')).toBeFocused();
  // The water shows between the two surfaces
  const [archive, reader] = await Promise.all(['.archive', '.reader'].map((one) => page.locator(one).boundingBox()));
  expect(reader!.x - archive!.x - archive!.width).toBeGreaterThan(60);
  await page.getByRole('link', { name: 'All writing' }).click();
  await at(page, '/preview/journal', 'journal');
  await expect(panel(page)).toHaveAttribute('data-form', 'sheet');
  await expect(page.locator('.past [data-to="journal-on-independence"]')).toBeFocused();
  await rise(page).click();
  await at(page, '/preview/work', 'work');
});

test('from one piece to the next only the page changes, and each keeps its place', async ({ page }) => {
  await page.goto('/preview/journal/building-with-purpose');
  await at(page, '/preview/journal/building-with-purpose', 'reading');
  const outline = () => page.locator('#edge path').getAttribute('d'), scroll = page.locator('.journal .scroll');
  const before = await outline();
  await scroll.evaluate((it) => { it.scrollTop = 200; });
  await page.locator('[data-piece="a-build-log"]').click();
  await expect(page.locator('[data-article="a-build-log"]')).toBeVisible();
  await expect(page.locator('#said')).toHaveText('A build log');
  await expect(page.locator('[data-piece="a-build-log"]')).toBeFocused();
  expect(await outline()).toBe(before);
  await page.goBack();
  await expect(page.locator('[data-article="building-with-purpose"]')).toBeVisible();
  await expect.poll(() => scroll.evaluate((it) => it.scrollTop)).toBe(200);
});

test('Escape goes from a piece to the catalog, and then up', async ({ page }) => {
  await page.goto('/preview/journal/one-photograph');
  await at(page, '/preview/journal/one-photograph', 'reading');
  await page.keyboard.press('Escape');
  await at(page, '/preview/journal', 'journal');
  await page.keyboard.press('Escape');
  await at(page, '/preview/about', 'about');
});

test('topics hide the rest, and empty months with it', async ({ page }) => {
  await page.goto('/preview/journal');
  await at(page, '/preview/journal', 'journal');
  await page.locator('[data-selector="topic"] [value="technology"]').click();
  await expect(page.locator('.past li:visible')).toHaveCount(2);
  await expect(page.locator('.month:visible')).toHaveCount(2);
  await expect(page.locator('#pieces')).toHaveText('2 pieces');
  await page.locator('[data-selector="topic"] [value="all"]').click();
  await expect(page.locator('.past li:visible')).toHaveCount(8);
});

test('every piece says that it is a sample', async ({ page }) => {
  await page.goto('/preview/journal');
  expect(await page.locator('[data-article]').count()).toBe(8);
  for (const text of await page.locator('[data-article] .about-it').allTextContents()) expect(text).toMatch(/^Sample/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('catalog and piece are two steps, one sheet each', async ({ page }) => {
    await page.goto('/preview/journal');
    await at(page, '/preview/journal', 'journal');
    await page.locator('.past').getByRole('link', { name: 'A quieter routine' }).tap();
    await at(page, '/preview/journal/a-quieter-routine', 'reading');
    await expect(page.locator('.archive')).toBeHidden();
    await expect(page.locator('[data-article="a-quieter-routine"] h3')).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.getByRole('link', { name: 'All writing' }).tap();
    await at(page, '/preview/journal', 'journal');
  });
});
