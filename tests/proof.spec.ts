import { expect, test, type Page } from '@playwright/test';
import { pose, same, to, visit } from './helpers';
const state = (page: Page) => page.evaluate(() => { const { engine } = (window as any).__up; return { test: { ...engine.test }, hand: { play: engine.hand.play, size: engine.hand.sizeHeld, auto: engine.hand.autoHeld } }; });
const shot = (page: Page) => page.evaluate(() => { const { engine, where, scroll } = (window as any).__up, s = engine.shotAt(where(scroll.y)); return { lift: s.lift, rock: s.pose.rock, size: s.pose.size, x: s.pose.x, lid: s.pose.lid, door: s.test?.door }; });
const loaded = (page: Page) => page.waitForFunction(() => document.documentElement.classList.contains('packed'), null, { timeout: 60000 });

test('the case falls, cracks the stone, and every test plays the same backwards', async ({ page }) => {
  const bad = await visit(page); await to(page, 'proof', 0.12); const up = await pose(page), high = await shot(page); expect(high.lift).toBeGreaterThan(7); expect(high.rock).toBeGreaterThan(30);
  await to(page, 'proof', 0.215); const down = await shot(page); expect(down.lift).toBeLessThan(0.001); expect(Math.abs(down.rock)).toBeLessThan(0.05); expect((await state(page)).test.crack).toBe(1);
  await to(page, 'proof', 0.30); expect((await state(page)).test.rain).toBeGreaterThan(0.95); await to(page, 'proof', 0.5); expect((await shot(page)).lid).toBeGreaterThan(0.9); expect((await state(page)).test.rain).toBe(0);
  await to(page, 'proof', 1); expect((await shot(page)).door).toBeLessThan(0.001); await to(page, 'proof', 0.12); same(await pose(page), up); expect(bad).toEqual([]);
});
test('it can be dropped again and opened by hand, and scrolling takes it back', async ({ page }) => {
  await visit(page); await to(page, 'proof', 0.2); await page.getByRole('button', { name: 'Drop it again' }).click(); await expect.poll(async () => (await shot(page)).lift, { intervals: [60] }).toBeGreaterThan(5); await expect.poll(async () => (await state(page)).hand.play, { timeout: 12000 }).toBe(0); expect((await shot(page)).lift).toBeLessThan(0.001);
  await to(page, 'proof', 0.5); await page.getByRole('button', { name: 'Close it' }).click(); await expect.poll(async () => (await shot(page)).lid, { timeout: 8000 }).toBeLessThan(0.01); await page.getByRole('button', { name: 'Open it' }).click(); await expect.poll(async () => (await shot(page)).lid, { timeout: 8000 }).toBeGreaterThan(0.9);
  await to(page, 'proof', 0.56); await expect.poll(async () => (await state(page)).hand.auto, { timeout: 8000 }).toBe(0); expect((await shot(page)).lid).toBeLessThan(0.05);
});
test('the wide case will not go in the bin, the slim one will', async ({ page }) => {
  const bad = await visit(page); await loaded(page); await to(page, 'proof', 0.67); await expect(page.locator('[data-size-say]').first()).toHaveText('26 cm deep, 41 litres'); await to(page, 'proof', 1); const said = page.locator('[data-verdict]'), slider = page.locator('#size-2'); await expect(said).toHaveText('Fits above your seat.');
  await slider.focus(); await page.keyboard.press('End'); await expect(said).toContainText('Too deep for the bin'); await expect.poll(async () => (await shot(page)).door, { timeout: 8000 }).toBeGreaterThan(0.99); const out = await shot(page); expect(out.x).toBeGreaterThan(3); await expect.poll(async () => (await shot(page)).size, { timeout: 8000 }).toBeGreaterThan(0.99); expect((await shot(page)).x).toBeGreaterThan(7.3);
  await page.keyboard.press('Home'); await expect(said).toHaveText('Fits above your seat.'); await expect.poll(async () => (await shot(page)).door, { timeout: 8000 }).toBeLessThan(0.01); expect((await shot(page)).x).toBeLessThan(0.01); expect(bad).toEqual([]);
});
test('the tests are there without motion too, as pictures', async ({ page }) => {
  await visit(page, '/?still'); for (const n of ['drop', 'rain', 'open', 'size', 'plane']) { const i = page.locator(`[data-poster=test-${n}]`); await i.scrollIntoViewIfNeeded(); await expect.poll(() => i.evaluate((x: HTMLImageElement) => x.naturalWidth)).toBe(1920); }
  await expect(page.locator('#tests-title')).toBeVisible(); await expect(page.locator('[data-again]')).toBeHidden();
});
for (const [w, h] of [[1280, 720], [360, 800], [844, 390]] as const) test(`the words and controls of every test fit at ${w}x${h}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage(); await visit(page);
  for (const t of [0.02, 0.18, 0.33, 0.5, 0.67, 0.93]) { await to(page, 'proof', t); const seen = await page.evaluate(() => { const top = document.querySelector('#top')!.getBoundingClientRect().bottom, n = [...document.querySelectorAll<HTMLElement>('.test')].filter((x) => getComputedStyle(x).visibility === 'visible'); return n.map((x) => { const b = x.getBoundingClientRect(); return { over: b.top - top, under: innerHeight - b.bottom, right: innerWidth - b.right, wide: x.scrollWidth - x.clientWidth, small: [...x.querySelectorAll('button,input')].filter((c) => c.getBoundingClientRect().height < 43.5).length }; }); });
    expect(seen.length, `at ${t}`).toBe(1); for (const k of ['over', 'under', 'right'] as const) expect(seen[0][k], `${k} at ${t}`).toBeGreaterThanOrEqual(0); expect(seen[0].small).toBe(0); }
  await ctx.close();
});
