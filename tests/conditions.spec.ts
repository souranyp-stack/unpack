import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { pose, to, visit, watch } from './helpers.ts';

test('reloading mid-film comes back to the same scene', async ({ page }) => {
  await visit(page); await to(page, 'film', 0.6); const y = await page.evaluate(() => scrollY), before = await pose(page); await page.reload(); await page.waitForFunction(() => document.documentElement.classList.contains('ready')); expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(2);
  await expect.poll(async () => (await pose(page)).pose.lid, { timeout: 15000 }).toBe(before.pose.lid); await expect.poll(async () => (await pose(page)).grow.town, { timeout: 15000 }).toBeCloseTo(before.grow.town, 2);
});
test('PageDown travels, and a violent scroll lands on a clean state', async ({ page }) => {
  const bad = await visit(page); await page.keyboard.press('PageDown'); await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, i % 2 ? -9000 : 16000); await page.waitForTimeout(60); }
  let last = -1; await expect.poll(async () => { const y = await page.evaluate(() => scrollY), same = y === last; last = y; return same; }, { intervals: [400] }).toBe(true);          // let the wheel run out first
  await to(page, 'film', 0); const p = await pose(page); expect([p.pose.lie, p.grow.rock]).toEqual([0, 0]); await expect.poll(async () => (await pose(page)).pose.lid, { timeout: 8000 }).toBeCloseTo(0.0528, 3); expect(bad).toEqual([]);          // at the top it waits a finger open
});
test('a swipe scrolls the film on a phone, even across the 3D viewer', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await ctx.newPage(); await visit(page); const cdp = await ctx.newCDPSession(page);
  const swipe = () => cdp.send('Input.synthesizeScrollGesture', { x: 200, y: 400, yDistance: -350, gestureSourceType: 'touch', speed: 1600 }); await swipe(); expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);
  await to(page, 'config', 0.1); const y = await page.evaluate(() => scrollY); await swipe(); expect(await page.evaluate(() => scrollY)).toBeGreaterThan(y + 150); await ctx.close();
});
test('on a slow connection the words and the shop work before the 3D arrives', async ({ page }) => {
  const bad = watch(page), cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6e6 / 8), uploadThroughput: 90000 });
  const t = Date.now(); await page.goto('/', { waitUntil: 'commit' }); await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 8000 }); await expect.poll(() => page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length), { timeout: 8000 }).toBe(1); console.log('first paint on 1.6 Mbps:', Math.round(await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0].startTime)), 'ms, checked after', Date.now() - t);
  await expect(page.locator('html')).not.toHaveClass(/ready/); await page.evaluate(() => document.querySelector<HTMLFormElement>('[data-buy]')!.requestSubmit()); expect(page.url()).not.toContain('?'); await expect(page.getByRole('dialog')).toContainText('Graphite', { timeout: 15000 }); await expect(page.locator('html')).not.toHaveClass(/ready/); expect(bad).toEqual([]);
});
for (const [name, url] of [['live', '/?debug'], ['still', '/?still']]) test(`accessibility audit, ${name} page and bag`, async ({ page }) => {
  await visit(page, url); await page.waitForTimeout(1500); const run = async () => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`);
  expect(await run()).toEqual([]); await page.locator('[data-bag-open]').click(); await page.waitForTimeout(500); expect(await run()).toEqual([]);
});
test('an order pressed before the main script arrives is kept, not lost', async ({ page }) => {
  let release = () => {}; const held = new Promise<void>((r) => (release = r)); await page.route(/assets\/index-.*\.js/, async (r) => { await held; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' }); const add = page.getByRole('button', { name: /Add to bag/ }); await add.waitFor({ state: 'attached' }); await page.evaluate(() => document.querySelector<HTMLElement>('[data-buy] [type=submit]')!.click());
  expect(page.url()).not.toContain('?'); await expect(page.getByRole('dialog')).toHaveCount(0); release(); await expect(page.getByRole('dialog')).toContainText('Graphite'); await expect(page.locator('[data-bag-count]')).toHaveText('1');
});
