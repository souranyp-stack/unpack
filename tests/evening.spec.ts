import { expect, test } from '@playwright/test';
import { pose, to, visit } from './helpers.ts';

test('the evening falls with the scroll, and the case is found again as a lantern', async ({ page }) => {
  const bad = await visit(page), clock = page.locator('[data-clock]'); await to(page, 'film', 1); await expect(clock).toHaveText('19:10'); await expect(page.locator('[data-sundial]')).toBeVisible();
  await to(page, 'dusk', 0.25); await expect(clock).toHaveText(/^2[12]:/); await expect(page.getByText('the evening.', { exact: true })).toBeVisible(); const night = await pose(page); expect(night.grow.inside).toBe(1);
  await to(page, 'dusk', 1); const out = await pose(page); expect(out.pose.lid).toBe(1); expect(out.grow.inside).toBe(0); await expect(page.getByText('and take it home.', { exact: true })).toBeVisible(); await expect(page.locator('[data-sundial]')).toBeHidden();
  await to(page, 'film', 1); await expect(clock).toHaveText('19:10'); await to(page, 'atlas', 0.5); await expect(page.locator('#atlas-title')).toBeVisible(); await expect(page.getByText('and take it home.', { exact: true })).toBeHidden(); expect(bad).toEqual([]);
});
test('the camera never jumps between the arrival, the night and the lantern', async ({ page }) => {
  await visit(page); const [coarse, fine] = await page.evaluate(() => { const { engine, where } = (window as any).__up, s = document.querySelector<HTMLElement>('[data-stage=film]')!, d = document.querySelector<HTMLElement>('[data-stage=dusk]')!, a = s.offsetTop + 0.9 * (s.offsetHeight - innerHeight), b = d.offsetTop + d.offsetHeight - innerHeight;
    const run = (N: number) => { let last: any = null, eye = 0, at = 0, light = 0; for (let i = 0; i <= N; i++) { const q = engine.shotAt(where(a + ((b - a) * i) / N)), far = (p: number[], r: number[]) => Math.hypot(...p.map((v, k) => v - r[k])); if (last) { eye = Math.max(eye, far(q.eye, last.eye)); at = Math.max(at, far(q.at, last.at)); light = Math.max(light, Math.abs(q.exposure - last.exposure)); } last = q; } return [eye, at, light]; }; return [run(900), run(3600)]; });
  fine.forEach((v, i) => expect(v, ['eye', 'aim', 'light'][i]).toBeLessThanOrEqual(coarse[i] * 0.4 + 1e-6));          // plain speed shrinks with the step, a jump does not
});
test('visitors can hold the sun by keyboard and by hand, and scrolling on lets it go', async ({ page }) => {
  const bad = await visit(page), clock = page.locator('[data-clock]'), hour = page.getByRole('slider', { name: 'Hold the sun' }); await to(page, 'film', 1); await expect(page.locator('[data-sundial]')).toHaveCSS('opacity', '1');
  await hour.focus(); await page.keyboard.press('End'); await expect(clock).toHaveText('22:45'); await expect(hour).toHaveAttribute('aria-valuetext', '22:45'); await page.keyboard.press('Home'); await expect(clock).toHaveText('19:10');
  const b = (await hour.boundingBox())!; await page.mouse.move(b.x + b.width * 0.1, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width * 0.7, b.y + b.height / 2, { steps: 6 }); await page.mouse.up(); await expect(clock).toHaveText(/^21:/);
  await to(page, 'dusk', 0.02); await expect.poll(() => page.evaluate(() => (window as any).__up.engine.hand.held), { timeout: 5000 }).toBe(0); expect(bad).toEqual([]);
});
test('the shut case waits a finger open, opens further when someone comes near, and shuts before the journey', async ({ page }) => {
  const bad = await visit(page), lid = async () => (await pose(page)).pose.lid; await expect.poll(lid, { timeout: 15000 }).toBeCloseTo(0.0528, 3); await page.getByRole('link', { name: 'Explore the journey' }).hover(); await expect.poll(lid, { timeout: 4000 }).toBeGreaterThan(0.07);
  await page.mouse.move(700, 850); await expect.poll(lid, { timeout: 4000 }).toBeLessThan(0.054); await to(page, 'film', 0.1); expect(await lid()).toBe(0); expect(bad).toEqual([]);
});
