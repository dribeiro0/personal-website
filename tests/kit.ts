/** What every test starts from. The résumé is always a made-up one. */
import { readFileSync } from 'node:fs';
import { expect, test as base, type Page } from '@playwright/test';

export { expect };
export const sample = readFileSync('tests/fixtures/sample.pdf');
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('**/resume.pdf', (route) => route.fulfill({ body: sample, contentType: 'application/pdf' }));
    // The entrance has been seen
    await page.addInitScript(() => { try { sessionStorage.setItem('entered', '1'); } catch {} });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (/Content Security Policy/i.test(message.text())) errors.push(message.text()); });
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const panel = (page: Page) => page.locator('#panel');
export const card = (page: Page) => page.locator('#resume');
export const link = (page: Page) => page.locator('#panel .resume');
export const nav = (page: Page, name: string) => page.locator(`#panel [data-section="${name}"]`);
export const rise = (page: Page) => page.getByRole('link', { name: 'Return to surface' });
export const path = (page: Page) => new URL(page.url()).pathname.replace(/(.)\/$/, '$1');
/** One view is in sight, nothing is on its way any more, and the address agrees. */
export const at = async (page: Page, address: string, view: string) => {
  await expect.poll(() => path(page)).toBe(address);
  await expect(page.locator(`#panel [data-view="${view}"]`)).toBeVisible();
  await expect(page.locator('#panel:modal:not(.moving)')).toBeVisible();
  await expect.poll(() => panel(page).evaluate((it: HTMLElement) => it.style.opacity)).toBe('');
};
export const ocean = async (page: Page) => {
  await expect.poll(() => path(page).replace('/preview', '') || '/').toBe('/');
  await expect(panel(page)).toBeHidden();
  await expect(page.locator('#index')).toBeVisible();
  await expect.poll(() => page.locator('#page').evaluate((it: HTMLElement) => it.style.opacity)).toBe('');
};
export const shown = (page: Page) => expect(card(page)).toHaveAttribute('data-state', 'shown');
/** Runs with one kind of drawing taken away. */
export const without = (page: Page, kind: string) => page.addInitScript((kind) => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, asked: string, ...rest: unknown[]) { return asked === kind ? null : (real as Function).call(this, asked, ...rest); } as typeof real;
}, kind);
/** CI has no graphics card. There the site shows its gradients, as for any visitor without one, and what is drawn can only be tested on a computer that draws. */
export const needsGraphics = () => test.skip(Boolean(process.env.CI), 'needs a graphics card');
