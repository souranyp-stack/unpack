import { expect, test } from '@playwright/test';
import { pose, to, visit } from './helpers.ts';

test('the film runs forward, and scrolling back rebuilds every state', async ({ page }) => {
  const bad = await visit(page), stops = [0, 0.1, 0.19, 0.3, 0.45, 0.6, 0.77, 0.9, 1], down: unknown[] = [];
  for (const t of stops) { await to(page, 'film', t); down.push(await pose(page)); }
  for (const t of [...stops].reverse()) { await to(page, 'film', t); expect(await pose(page), `film at ${t}`).toEqual(down[stops.indexOf(t)]); }
  expect((down[2] as any).pose.latch).toBeGreaterThan(0.3); expect((down[4] as any).pose.lid).toBe(1); expect((down[5] as any).grow.town).toBeGreaterThan(0.95); expect((down[8] as any).grow.inside).toBe(1);
  expect(bad).toEqual([]);
});
test('the ending packs the coast, shuts the lid, then the latches', async ({ page }) => {
  await visit(page); await to(page, 'finale', 0); const a = await pose(page); expect(a.grow.town).toBeGreaterThan(0.95); expect(a.pose.lid).toBe(1);
  await to(page, 'finale', 0.35); expect((await pose(page)).grow.town).toBe(0);
  await to(page, 'finale', 0.56); const c = await pose(page); expect(c.pose.lid).toBeLessThan(0.01); expect(c.pose.latch).toBeGreaterThan(0.95);
  await to(page, 'finale', 1); const d = await pose(page); expect([d.pose.latch, d.pose.lid, d.pose.lie].every((v) => Math.abs(v) < 1e-6)).toBe(true); await expect(page.locator('.end')).toBeVisible();
});
test('header links, skip links and the browser back button land on their sections', async ({ page }) => {
  const bad = await visit(page); const top = (id: string) => page.evaluate((id) => Math.abs(document.querySelector(id)!.getBoundingClientRect().top), id);
  for (const [name, id] of [['Collection', '#collection'], ['Craft', '#craft'], ['Experience', '#experience']] as const) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click(); await expect.poll(() => top(id), { timeout: 5000 }).toBeLessThan(4);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })).toHaveAttribute('aria-current', 'true');
  }
  await page.goBack(); await expect.poll(() => top('#craft'), { timeout: 5000 }).toBeLessThan(4);
  await to(page, 'film', 0.4); await page.getByRole('link', { name: 'Skip to Cabin 01' }).click(); await expect.poll(() => top('#collection'), { timeout: 5000 }).toBeLessThan(4); await expect(page.locator('#config-title')).toBeFocused();
  expect(bad).toEqual([]);
});
test('opening a link to a section goes there', async ({ page }) => { await visit(page, '/?debug#craft'); await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('#craft')!.getBoundingClientRect().top)), { timeout: 6000 }).toBeLessThan(4); await expect(page.locator('main')).toHaveCSS('opacity', '1'); });
test('resizing mid-film keeps the place and fills the window', async ({ page }) => {
  const bad = await visit(page); await to(page, 'film', 0.6);
  for (const [width, height] of [[1024, 768], [390, 844], [844, 390], [1440, 900]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(500); const s = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, c: document.querySelector('canvas')!.getBoundingClientRect().width - innerWidth, a: (window as any).__up.engine.camera.aspect })); expect(s.over).toBeLessThanOrEqual(0); expect(Math.abs(s.c)).toBeLessThan(1); expect(s.a).toBeCloseTo(width / height, 1); }
  expect(bad).toEqual([]);
});
