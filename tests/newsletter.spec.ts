/** Signing up, from the page to the newsletter's own code. Cloudflare's script is a stand-in and nothing leaves the computer. */
import type { Page, Route } from '@playwright/test';
import { at, expect, nav, rise, test } from './kit';

/** How a try goes at Cloudflare. */
type Mode = 'pass' | 'ask' | 'refuse' | 'stale';
/** `modes` are the tries, one after the other. The last one stays. */
const cloudflare = async (page: Page, ...modes: Mode[]) => {
  await page.addInitScript((modes) => {
    const all = modes.length ? modes : ['pass'], seen = Object.assign(window, { widgets: [] as Record<string, unknown>[], removed: 0 });
    Object.assign(window, { stand: {
      render: (place: HTMLElement, options: Record<string, any>) => {
        const mode = all[Math.min(seen.widgets.length, all.length - 1)];
        seen.widgets.push({ sitekey: options.sitekey, action: options.action, appearance: options.appearance, size: options.size, theme: options.theme });
        const pass = () => options.callback(mode === 'stale' ? 'USED.TOKEN' : 'XXXX.DUMMY.TOKEN.XXXX');
        if (mode === 'refuse') setTimeout(() => options['error-callback']('300010'), 50);
        else if (mode === 'ask') {
          const box = document.createElement('button');
          box.type = 'button'; box.textContent = 'I am a person'; box.id = 'stand-in';
          box.style.cssText = options.size === 'compact' ? 'width:150px;height:140px' : 'width:100%;min-width:300px;height:65px';
          box.onclick = () => { options['after-interactive-callback'](); pass(); };
          place.append(box);
          options['before-interactive-callback']();
        } else setTimeout(pass, 50);
        return 'one';
      },
      remove: () => { seen.removed++; document.querySelector('.check')!.replaceChildren(); },
    } });
  }, modes);
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.turnstile = window.stand;' }));
};
const field = (page: Page) => page.getByRole('textbox', { name: 'Your email address' });
const button = (page: Page) => page.getByRole('button', { name: 'Subscribe' });
const told = (page: Page) => page.locator('.told');
/** To the Journal, until the shell has answered. */
const journal = async (page: Page) => { await page.goto('/journal'); await at(page, '/journal', 'journal'); await expect(field(page)).toBeVisible(); };
/** The two lines and the form together are in the middle. */
const inTheMiddle = async (page: Page) => {
  const middle = await page.evaluate(() => {
    const [shell, form, view] = ['.shell', '.signup', '[data-view="journal"]'].map((name) => document.querySelector(name)!.getBoundingClientRect());
    return [[shell.left + shell.width / 2, (shell.top + form.bottom) / 2], [view.left + view.width / 2, view.top + view.height / 2]];
  });
  for (const n of [0, 1]) expect(Math.abs(middle[0][n] - middle[1][n])).toBeLessThan(1);
};
const widgets = (page: Page) => page.evaluate(() => (window as unknown as { widgets: Record<string, string>[] }).widgets);

test.beforeEach(async ({ context }) => {
  // Whatever a test forgets to answer goes nowhere
  await context.route((url) => url.hostname !== 'localhost' && /^https?:$/.test(url.protocol), (route) => route.abort());
});

test('it waits for the shell to answer, and leaves the two lines where they are', async ({ page }) => {
  await cloudflare(page);
  await page.goto('/about');
  await at(page, '/about', 'about');
  await nav(page, 'journal').click();
  const seen = await page.evaluate(async () => {
    const answer = document.querySelector('.answer')!, form = document.querySelector('.signup')!, all: { answered: boolean; form: boolean; clear: number; top: number }[] = [], began = performance.now();
    while (performance.now() - began < 6000) {
      await new Promise(requestAnimationFrame);
      if (document.documentElement.classList.contains('under')) all.push({ answered: getComputedStyle(answer).visibility === 'visible', form: getComputedStyle(form).visibility === 'visible', clear: Number(getComputedStyle(form).opacity), top: Math.round(answer.getBoundingClientRect().top) });
    }
    return all;
  });
  expect(seen.some(({ answered }) => !answered)).toBe(true);
  expect(seen.filter(({ answered, form }) => !answered && form)).toEqual([]);
  expect(seen.at(-1)).toMatchObject({ answered: true, form: true, clear: 1 });
  // Calmly
  expect(new Set(seen.map(({ clear }) => clear)).size).toBeGreaterThan(10);
  expect(new Set(seen.map(({ top }) => top)).size).toBe(1);
  await inTheMiddle(page);
  // Nor does the answer move them
  const before = await page.locator('.answer').boundingBox();
  await field(page).fill('ana@example.com');
  await page.keyboard.press('Enter');
  await expect(told(page)).toContainText('Almost there');
  expect(await page.locator('.answer').boundingBox()).toEqual(before);
});

test('signing up, by keyboard alone', async ({ page }) => {
  await cloudflare(page);
  const asked: string[] = [], sent: string[] = [];
  page.on('request', (request) => { if (request.url().includes('cloudflare')) asked.push(request.url()); if (request.url().includes('/api/')) sent.push(request.postData()!); });
  await journal(page);
  // Nothing of Cloudflare's with the page
  expect(asked).toEqual([]);
  await field(page).focus();
  await expect.poll(() => asked).toEqual(['https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit']);
  // Loaded, but nobody is looked at before they ask to sign up
  expect(await widgets(page)).toEqual([]);
  await page.keyboard.type(' Ana@example.com ');
  await page.keyboard.press('Tab');
  await expect(button(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(told(page)).toContainText('to confirm it is on its way to your inbox');
  await expect(told(page)).toBeFocused();
  await expect(field(page)).toBeHidden();
  expect(sent.map((one) => JSON.parse(one))).toEqual([{ email: 'Ana@example.com', source: 'journal', token: 'XXXX.DUMMY.TOKEN.XXXX' }]);
  expect(await widgets(page)).toEqual([{ sitekey: '1x00000000000000000000AA', action: 'subscribe', appearance: 'interaction-only', size: 'flexible', theme: 'light' }]);
  // No address in the page's address or in what the browser keeps
  expect(page.url()).not.toContain('Ana');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie]))).not.toContain('Ana');
});

test('an address that cannot be one is said, and can be corrected', async ({ page }) => {
  await cloudflare(page);
  const sent: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/api/')) sent.push(request.url()); });
  await journal(page);
  for (const wrong of ['', 'ana', 'ana@example', 'a b@example.com']) {
    await field(page).fill(wrong);
    await button(page).click();
    await expect(told(page)).toContainText('Please check the address');
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveAttribute('aria-invalid', 'true');
  }
  expect(sent).toEqual([]);
  await field(page).pressSequentially('x');
  await expect(told(page)).toBeEmpty();
  await expect(field(page)).not.toHaveAttribute('aria-invalid');
  // The page lets this pass and the Worker does not
  await field(page).fill('ana@example.123');
  await page.keyboard.press('Enter');
  await expect(told(page)).toContainText('Please check the address');
  expect(sent.length).toBe(1);
  await field(page).fill('ana@example.com');
  await page.keyboard.press('Enter');
  await expect(told(page)).toContainText('Almost there');
});

test('pressed twice, it is sent once', async ({ page }) => {
  await cloudflare(page);
  let sent = 0;
  await page.route('**/api/newsletter/subscribe', async (route) => { sent++; await new Promise((done) => setTimeout(done, 400)); await route.continue(); });
  await journal(page);
  await field(page).fill('ana@example.com');
  await button(page).dblclick();
  await expect(told(page)).toHaveText('One moment.');
  await expect(button(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(told(page)).toContainText('Almost there');
  expect(sent).toBe(1);
});

test('what fails says so, keeps the address, and works the next time with a new token', async ({ page }) => {
  // Refused by Cloudflare, then a token that was used before, then a good one
  await cloudflare(page, 'refuse', 'stale', 'pass');
  await journal(page);
  await field(page).fill('ana@example.com');
  for (const n of [1, 2]) {
    await button(page).click();
    await expect.poll(async () => (await widgets(page)).length).toBe(n);
    await expect(told(page)).toContainText('That did not work');
    await expect(field(page)).toHaveValue('ana@example.com');
    await expect(button(page)).toBeFocused();
  }
  await button(page).click();
  await expect(told(page)).toContainText('Almost there');
  expect(await page.evaluate(() => (window as unknown as { removed: number }).removed)).toBe(3);
});

test('with the service down, too many tries, or nothing there at all', async ({ page }) => {
  await cloudflare(page);
  await journal(page);
  await field(page).fill('down@example.com');
  await button(page).click();
  await expect(told(page)).toContainText('That did not work');
  await field(page).fill('ana@example.com');
  for (const [answer, words] of [[{ status: 429, json: { error: 'busy' } }, 'Please wait a minute'], [{ status: 404, body: '<!doctype html>', contentType: 'text/html' }, 'That did not work'], [{ status: 429, json: { error: 'busy' } }, 'Please wait a minute'], [undefined, 'That did not work']] as const) {
    await page.route('**/api/newsletter/subscribe', (route) => (answer ? route.fulfill(answer) : route.abort()), { times: 1 });
    await button(page).click();
    await expect(told(page)).toContainText(words);
    await expect(button(page)).not.toHaveAttribute('aria-disabled');
  }
  // And nothing else of the site noticed
  await rise(page).click();
  await at(page, '/about', 'about');
});

test('Cloudflare blocked: the site works, it says why, and the next try loads it again', async ({ page }) => {
  await cloudflare(page);
  // Blocked until it has said why, however often it was asked for by then
  let blocked = 0;
  const block = (route: Route) => { blocked++; return route.abort(); };
  await page.route('https://challenges.cloudflare.com/**', block);
  await journal(page);
  await field(page).fill('ana@example.com');
  await button(page).click();
  await expect(told(page)).toContainText('content blocker');
  // Staying in the form does not ask again by itself
  const before = blocked;
  await field(page).focus();
  await page.waitForTimeout(600);
  expect(blocked).toBe(before);
  await page.unroute('https://challenges.cloudflare.com/**', block);
  await button(page).click();
  await expect(told(page)).toContainText('Almost there');
});

for (const [width, height, size] of [[1000, 700, 'flexible'], [320, 640, 'compact']] as const) {
  test(`when Cloudflare wants to see a person, at ${width} pixels`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await cloudflare(page, 'ask');
    await journal(page);
    await field(page).fill('ana@example.com');
    await page.keyboard.press('Enter');
    await expect(told(page)).toContainText('please confirm below');
    const box = page.locator('#stand-in');
    await expect(box).toBeInViewport({ ratio: 1 });
    expect((await widgets(page))[0].size).toBe(size);
    await box.click();
    await expect(told(page)).toContainText('Almost there');
    await expect(page.locator('.check')).toBeHidden();
  });
}

/** Contrast of words against the paper they are on. */
const contrast = (page: Page, name: string) => page.locator(name).first().evaluate((it) => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const read = (colour: string) => { canvas.fillStyle = colour; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((one) => { const part = one / 255; return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4; }).reduce((sum, one, i) => sum + one * [0.2126, 0.7152, 0.0722][i], 0); };
  const paper = getComputedStyle(document.querySelector('#panel') ?? document.body).backgroundColor, [a, b] = [read(getComputedStyle(it).color), read(paper)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
});
for (const mode of ['day', 'night']) {
  test(`readable by ${mode}`, async ({ page }) => {
    await page.addInitScript((mode) => localStorage.setItem('appearance', mode), mode);
    await cloudflare(page);
    await journal(page);
    for (const name of ['.signup .lead', '.signup input', '.signup button', '.signup .note', '.signup .note a']) expect(await contrast(page, name), name).toBeGreaterThan(4.5);
    await button(page).click();
    expect(await contrast(page, '.told')).toBeGreaterThan(4.5);
    await page.goto('/privacy');
    for (const name of ['h2', 'h2 + p', '.changed']) expect(await contrast(page, name), name).toBeGreaterThan(4.5);
  });
}

// 1280 by 800 at 200% is 640 by 400
for (const [width, height] of [[1440, 900], [1000, 700], [1024, 600], [640, 400], [844, 390], [390, 844], [320, 640], [320, 256]]) {
  test(`everything can be reached at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await cloudflare(page);
    await journal(page);
    // Nothing reaches out at the side
    const wide = await page.evaluate(() => { const frame = document.querySelector('#panel')!.getBoundingClientRect(); return [...document.querySelectorAll('.signup :is(input, button, p, a)')].filter((one) => one.getClientRects().length).map((one) => one.getBoundingClientRect()).filter(({ left, right }) => left < frame.left || right > frame.right).length; });
    expect(wide).toBe(0);
    // Nothing but the field and the arrow in the frame
    expect((await page.locator('.signup form').innerText()).trim()).toBe('→');
    // The form lies neither over the two lines nor over the way out
    const [answer, lead, note, out] = await Promise.all(['.answer', '.signup .lead', '.signup .note', '#panel .rise'].map((name) => page.locator(name).boundingBox()));
    expect(lead!.y).toBeGreaterThanOrEqual(answer!.y + answer!.height - 1);
    // Apart from the two lines
    expect(lead!.y - answer!.y - answer!.height).toBeGreaterThanOrEqual(24);
    if (height > 600) { await inTheMiddle(page); expect(note!.y + note!.height).toBeLessThanOrEqual(out!.y); }
    for (const one of [field(page), button(page), page.getByRole('link', { name: 'Privacy' })]) { await one.scrollIntoViewIfNeeded(); await expect(one).toBeInViewport({ ratio: 0.95 }); }
    // Phones zoom in on anything smaller, and fingers need room
    expect(await field(page).evaluate((it) => parseFloat(getComputedStyle(it).fontSize))).toBeGreaterThanOrEqual(16);
    for (const one of [field(page), button(page)]) expect((await one.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await field(page).fill('ana@example.com');
    await page.keyboard.press('Enter');
    await expect(told(page)).toContainText('Almost there');
    await told(page).scrollIntoViewIfNeeded();
    await expect(told(page)).toBeInViewport({ ratio: 0.95 });
  });
}

test.describe('with less movement', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the form is there at once', async ({ page }) => {
    await cloudflare(page);
    await page.goto('/journal');
    await at(page, '/journal', 'journal');
    expect(await page.locator('.signup').evaluate((it) => [getComputedStyle(it).opacity, getComputedStyle(it).visibility])).toEqual(['1', 'visible']);
  });
});

test('a host without a site key says that it is not possible yet', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => { if (/cloudflare|\/api\//.test(request.url())) asked.push(request.url()); });
  // The same files under another name, which this computer answers itself
  const { port } = new URL(test.info().project.use.baseURL!);
  await page.route('http://site.test/**', async (route) => { await route.fulfill({ response: await route.fetch({ url: `http://localhost:${port}${new URL(route.request().url()).pathname}` }) }); });
  await page.goto('http://site.test/journal');
  await expect(page.getByText('Signing up for updates is not possible yet.')).toBeVisible();
  await expect(page.locator('.signup form')).toBeHidden();
  await expect(page.locator('.signup .note')).toBeHidden();
  expect(asked).toEqual([]);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  test('no form that leads nowhere, and the notice can be read', async ({ page }) => {
    await page.goto('/journal');
    await expect(page.locator('.signup form')).toBeHidden();
    await expect(page.locator('.signup noscript p')).toBeVisible();
    await page.goto('/privacy');
    await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible();
  });
});

test('the notice is a page of its own, and there are no cookies', async ({ page, context }) => {
  await cloudflare(page);
  await journal(page);
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy\/?$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'ribeiro8@bu.edu' })).toBeVisible();
  await expect(page.getByText('This website uses Cloudflare Web Analytics')).toHaveCount(1);
  expect(await context.cookies()).toEqual([]);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('link', { name: 'Journal', exact: true }).click();
  await at(page, '/journal', 'journal');
});
