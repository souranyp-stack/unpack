import { expect, test } from '@playwright/test';
import { pose, same, to, visit } from './helpers.ts';

test('the film runs forward, and scrolling back rebuilds every state', async ({ page }) => {
  const bad = await visit(page), stops = [0, 0.1, 0.19, 0.3, 0.45, 0.6, 0.77, 0.9, 1], down: unknown[] = [];
  await to(page, 'film', 0.05); await expect.poll(() => page.evaluate(() => { const h = (window as any).__up.engine.hand; return h.gone + h.grip + Math.abs(h.rock); }), { timeout: 8000 }).toBe(0);          // the entrance, hurried along, is over
  for (const t of stops) { await to(page, 'film', t); down.push(await pose(page)); }
  for (const t of [...stops].reverse()) { await to(page, 'film', t); same(await pose(page), down[stops.indexOf(t)], `film at ${t}`); }
  expect((down[2] as any).pose.latch).toBeGreaterThan(0.3); expect((down[4] as any).pose.lid).toBe(1); expect((down[5] as any).grow.town).toBeGreaterThan(0.95); expect((down[8] as any).grow.inside).toBe(1);
  expect(bad).toEqual([]);
});
test('the ride goes down inside the case and comes out in the dark', async ({ page }) => {
  const bad = await visit(page); await to(page, 'inside', 0.1); await expect(page.locator('#inside-title')).toBeVisible(); await to(page, 'inside', 0.6); const a = await pose(page);
  expect(Math.abs(a.eye[0])).toBeLessThan(2.7); expect(a.eye[1]).toBeLessThan(2.6); expect(Math.abs(a.eye[2])).toBeLessThan(1.9); await expect(page.getByText('where it holds.')).toBeVisible();
  await to(page, 'inside', 0.96); await expect(page.getByText('You could almost stay.')).toBeVisible(); await to(page, 'craft', 0.3); await expect(page.getByText('You could almost stay.')).toBeHidden(); expect(bad).toEqual([]);
});
test('everything is packed in order, then straps, lid, latches and handle close the page', async ({ page }) => {
  const bad = await visit(page), things = () => page.evaluate(() => (window as any).__up.engine.things.things.filter((t: any) => !t.it.lid).map((t: any) => +t.g.position.distanceTo(t.seat).toFixed(2))), struck = () => page.locator('[data-list] li.in').count();
  await page.waitForFunction(() => document.documentElement.classList.contains('packed'), null, { timeout: 20000 }); await to(page, 'finale', 0.118); await expect.poll(() => page.evaluate(() => (window as any).__up.engine.things.born)).toBe(1); expect(Math.min(...await things())).toBeGreaterThan(1); expect(await struck()).toBe(0); expect((await pose(page)).pose.lid).toBe(1);
  await to(page, 'finale', 0.294); const mid = await struck(); expect(mid).toBeGreaterThan(2); expect(mid).toBeLessThan(9);
  await to(page, 'finale', 0.48); expect(Math.max(...await things())).toBeLessThan(0.12); expect(await struck()).toBe(10);
  await to(page, 'finale', 0.55); const c = await pose(page); expect(c.pose.lid).toBeLessThan(0.02);
  await to(page, 'finale', 1); const d = await pose(page); expect([d.pose.latch, d.pose.lid, d.pose.lie].every((v: number) => Math.abs(v) < 1e-6)).toBe(true); expect(d.pose.handle).toBeGreaterThan(0.6); await expect(page.locator('.end')).toBeVisible();
  await page.getByRole('button', { name: 'Add Cabin 01 to bag' }).click(); await expect(page.getByRole('dialog', { name: 'Your bag' })).toContainText('Graphite'); await page.keyboard.press('Escape'); await to(page, 'finale', 0.294); expect(await struck()).toBe(mid); expect(bad).toEqual([]);
});
test('the zip shows the way, takes you to a chapter and can be pulled', async ({ page }) => {
  const bad = await visit(page), zip = page.locator('.zip canvas'); await expect(page.locator('.zip')).toBeHidden(); await to(page, 'film', 0.3); await expect(page.locator('.zip')).toBeVisible();
  const b = (await zip.boundingBox())!, x = b.x + b.width / 2; await page.mouse.move(x, b.y + 30); await page.locator('.zip li', { hasText: 'Craft' }).click(); await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('#craft')!.getBoundingClientRect().top)), { timeout: 5000 }).toBeLessThan(4); await expect(page.locator('.zip li.now')).toHaveText('Craft');
  await page.waitForTimeout(700); await page.mouse.move(x, b.y + b.height * 0.5); await page.mouse.down(); await page.mouse.move(x, b.y + b.height - 1, { steps: 8 }); await page.mouse.up(); await expect.poll(() => page.evaluate(() => { const s = document.querySelector<HTMLElement>('[data-stage=finale]')!; return Math.abs(s.offsetTop + s.offsetHeight - innerHeight - scrollY); })).toBeLessThan(4); expect(bad).toEqual([]);
});
test('header links, skip links and the browser back button land on their sections', async ({ page }) => {
  const bad = await visit(page); const top = (id: string) => page.evaluate((id) => Math.abs(document.querySelector(id)!.getBoundingClientRect().top), id);
  for (const [name, id] of [['Packing', '#packing'], ['Collection', '#collection'], ['Inside', '#inside'], ['Tests', '#tests'], ['Craft', '#craft'], ['Experience', '#experience']] as const) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click(); await expect.poll(() => top(id), { timeout: 5000 }).toBeLessThan(4);
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })).toHaveAttribute('aria-current', 'true');
  }
  await page.goBack(); await expect.poll(() => top('#craft'), { timeout: 5000 }).toBeLessThan(4);
  await to(page, 'film', 0.4); await page.getByRole('link', { name: 'Skip to Cabin 01' }).click(); await expect.poll(() => top('#collection'), { timeout: 5000 }).toBeLessThan(4); await expect(page.locator('#config-title')).toBeFocused();
  expect(bad).toEqual([]);
});
test('opening a link to a section goes there', async ({ page }) => { await visit(page, '/?debug#craft'); await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('#craft')!.getBoundingClientRect().top)), { timeout: 6000 }).toBeLessThan(4); await expect(page.locator('main')).toHaveCSS('opacity', '1'); });
test('resizing keeps the place and fills the window', async ({ page }) => {
  const bad = await visit(page); for (const [stage, t] of [['film', 0.6], ['atlas', 0.5], ['config', 0.3], ['finale', 0.5]] as const) { await to(page, stage, t);
  for (const [width, height] of [[1024, 768], [390, 844], [844, 390], [1440, 900]]) { await page.setViewportSize({ width, height }); await expect.poll(() => page.evaluate(() => (window as any).__up.engine.camera.aspect), { timeout: 5000 }).toBeCloseTo(width / height, 1); await page.waitForTimeout(300); const s = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, c: document.querySelector('canvas')!.getBoundingClientRect().width - innerWidth, a: (window as any).__up.engine.camera.aspect })); expect(s.over).toBeLessThanOrEqual(0); expect(Math.abs(s.c)).toBeLessThan(1); expect(s.a).toBeCloseTo(width / height, 1); } }
  expect(bad).toEqual([]);
});
