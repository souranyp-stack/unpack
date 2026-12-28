import { expect, test } from '@playwright/test';
import { to, visit } from './helpers.ts';
const hand = (page: any, k: string) => page.evaluate((k: string) => (window as any).__up.engine.hand[k], k);

test('destinations change by click, arrows and buttons, and the map follows', async ({ page }) => {
  const bad = await visit(page); await to(page, 'atlas', 0.4); const tab = (name: string) => page.getByRole('tab', { name });
  const map = () => page.evaluate(() => { const u = (window as any).__up.engine.atlas.U; return [u.tPic.value.image.src.split('/').pop(), +(window as any).__up.engine.hand.fold.toFixed(2), +(window as any).__up.engine.hand.develop.toFixed(2)]; });
  await tab('Alpine').click(); await expect(tab('Alpine')).toHaveAttribute('aria-selected', 'true'); await expect(page.locator('[data-place-text]')).toContainText('The quiet above it all'); await expect.poll(map, { timeout: 6000 }).toEqual(['alpine-lake.avif', 0, 1]);
  await page.keyboard.press('ArrowDown'); await expect(tab('Kyoto')).toBeFocused(); await page.getByRole('button', { name: 'Next destination' }).click(); await expect(tab('Mediterranean')).toHaveAttribute('aria-selected', 'true'); await page.getByRole('button', { name: 'Previous destination' }).click(); await expect(tab('Kyoto')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(map, { timeout: 6000 }).toEqual(['kyoto-valley.avif', 0, 1]); expect(bad).toEqual([]);
});
test('parts open one at a time and the camera moves to them', async ({ page }) => {
  const bad = await visit(page); await to(page, 'craft', 0.5); const part = (n: string) => page.getByRole('button', { name: n, exact: true });
  await part('Twin latches').click(); await expect(part('Twin latches')).toHaveAttribute('aria-expanded', 'true'); await expect(page.getByText('Two flaps turn on their own barrels')).toBeVisible(); await expect.poll(() => hand(page, 'part')).toBe(1); await expect(page.locator('.leader')).toHaveCSS('opacity', '1');
  await part('Dual spinner pods').focus(); await page.keyboard.press('Enter'); await expect(part('Twin latches')).toHaveAttribute('aria-expanded', 'false'); expect(await hand(page, 'partKey')).toBe('wheels');
  await part('Dual spinner pods').click(); await expect.poll(() => hand(page, 'part')).toBe(0); expect(bad).toEqual([]);
});
test('materials switch with arrow keys and the light follows slider and drag', async ({ page }) => {
  const bad = await visit(page); await to(page, 'closer', 0.5); await page.getByRole('radio', { name: 'Brushed alloy' }).focus(); await page.keyboard.press('ArrowDown'); await expect(page.getByRole('radio', { name: 'Machined latch' })).toBeFocused(); await expect.poll(() => hand(page, 'macro')).toBe('latch'); await page.waitForTimeout(2100);
  const light = page.getByRole('slider', { name: 'Position of the studio light' }); await light.fill('60'); await expect.poll(() => hand(page, 'lamp')).toBeCloseTo(0.6, 1);
  await page.mouse.move(600, 450); await page.mouse.down(); await page.mouse.move(400, 450, { steps: 6 }); await page.mouse.up(); await expect.poll(() => hand(page, 'lamp')).toBeLessThan(0.35); expect(bad).toEqual([]);
});
test('the configurator turns, recolours, opens and fills the bag', async ({ page }) => {
  const bad = await visit(page); await to(page, 'config', 0.4); const view = page.locator('[data-viewer]');
  await page.getByRole('radio', { name: 'Dune' }).check({ force: true }); await expect(page.locator('[data-finish-name]')).toHaveText('Dune'); await expect.poll(() => page.evaluate(() => (window as any).__up.engine.finish.shell.r)).toBeGreaterThan(0.55);
  await view.focus(); await page.keyboard.press('ArrowRight'); await expect.poll(() => hand(page, 'yaw')).toBeCloseTo(-21, 0); await page.mouse.move(400, 450); await page.mouse.down(); await page.mouse.move(520, 455, { steps: 6 }); await page.mouse.up(); await expect.poll(() => hand(page, 'yaw')).toBeGreaterThan(20);
  await page.getByRole('button', { name: 'Reset view' }).click(); await expect.poll(() => hand(page, 'yaw')).toBeCloseTo(-36, 0); await page.getByRole('button', { name: 'Look inside' }).click(); await expect.poll(() => hand(page, 'open')).toBe(1);
  await page.getByRole('button', { name: 'One more' }).click(); await page.getByRole('button', { name: /Add to bag/ }).click();
  const dlg = page.getByRole('dialog', { name: 'Your bag' }); await expect(dlg).toBeVisible(); await expect(dlg).toContainText('Dune'); await expect(dlg.locator('[data-bag-total]')).toHaveText('$790');
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('dialog'))).toBe(true); }
  await dlg.getByRole('button', { name: 'Check out' }).click(); await expect(dlg).toContainText('Nothing was charged or sent.');
  await page.keyboard.press('Escape'); await expect(dlg).toBeHidden(); await expect(page.getByRole('button', { name: /Add to bag/ })).toBeFocused();
  await page.reload(); await expect(page.locator('[data-bag-count]')).toHaveText('2'); await page.locator('[data-bag-open]').click(); await dlg.getByRole('button', { name: 'Remove Dune' }).click(); await expect(dlg).toContainText('Nothing packed yet.'); await expect(page.locator('[data-bag-count]')).toHaveText('0'); expect(bad).toEqual([]);
});
