import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pose, to, visit } from './helpers.ts';
const foot = async (page: Page) => { await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await expect.poll(() => page.evaluate(() => Math.abs((window as any).__up.scroll.y - scrollY))).toBeLessThan(0.05); };
const packed = (page: Page) => page.waitForFunction(() => document.documentElement.classList.contains('packed'), null, { timeout: 25000 });

test('the suitcase rolls in from the right on turning wheels, slows down and stops', async ({ page }) => {
  const bad = await visit(page, '/?debug'); const run = await page.evaluate(() => { const { engine, where } = (window as any).__up, tl = engine.enter().pause(), w = where(0), o: any[] = []; for (let t = 0; t <= tl.duration(); t += 0.1) { tl.time(t); const s = engine.shotAt(w).pose; engine.frame(w, 0.016, true); o.push({ x: s.x, roll: s.roll, turn: engine.cabin.root.getObjectByName('WHEEL_BASE_L_TYRE').rotation.x }); } tl.progress(1); return o; });
  expect(run[0].x).toBeGreaterThan(7); expect(run.at(-1).x).toBe(0); const v = run.slice(1).map((r: any, i: number) => run[i].x - r.x);
  expect(Math.min(...v)).toBeGreaterThanOrEqual(-1e-6); for (let i = 5; i < v.length; i++) expect(v[i], `speed at ${i}`).toBeLessThanOrEqual(v[i - 1] + 1e-6);          // never backwards, never faster
  for (const r of run) expect(Math.abs(r.turn - r.x / 0.262)).toBeLessThan(1e-3); expect(bad).toEqual([]);          // a tyre turns exactly as far as it travels
});
test('the entrance is skipped when the page opens further down', async ({ page }) => { await visit(page, '/?debug#collection'); expect(await page.evaluate(() => (window as any).__up.engine.hand.gone)).toBe(0); });
test('the header is a floating pane of glass that keeps its links readable', async ({ page }) => {
  await visit(page); const h = page.locator('#top'), b = (await h.boundingBox())!; expect(b.x).toBeGreaterThan(20); expect(b.y).toBeGreaterThan(8); expect(b.x + b.width).toBeLessThan(1420); expect(await h.evaluate((e) => getComputedStyle(e).backdropFilter)).toContain('blur');
  await page.setViewportSize({ width: 390, height: 844 }); const m = (await h.boundingBox())!; expect(m.x).toBeGreaterThan(4); expect(m.x + m.width).toBeLessThan(386);
});
for (const [i, name, stop] of [[0, 'Mediterranean', 'the Mediterranean'], [1, 'Alpine', 'the Alps'], [2, 'Kyoto countryside', 'the Kyoto countryside']] as const) test(`the packed case leaves for ${name}, the place that was chosen`, async ({ page }) => {
  const bad = await visit(page); await packed(page); await to(page, 'atlas', 0.5); if (i) { await page.getByRole('tab', { name }).click(); await page.waitForTimeout(3800); } await page.waitForFunction((i) => (window as any).__up.engine.land?.ready(i), i, { timeout: 20000 });
  await to(page, 'finale', 0.7); const door = await page.evaluate(() => { const e = (window as any).__up.engine; return { place: e.land.place, window: e.atlas.U.uHole.value, map: e.atlas.twin.visible, same: e.atlas.U.tPic.value === e.land.U.tPic.value }; }); expect(door).toEqual({ place: ['mediterranean', 'alpine', 'kyoto'][i], window: 1, map: true, same: true });
  // walk the whole way in small steps: nothing may jump, and every wheel turns as far as the case travels
  const walk = await page.evaluate(() => { const { engine, where } = (window as any).__up, one = where(1e9), o: number[][] = []; for (let k = 0; k <= 800; k++) { const s = engine.shotAt({ ...one, away: Math.max(1e-6, k / 800) }); o.push([...s.eye, ...s.at, s.fov, s.pose.yaw / 10, s.pose.lie * 5, s.pose.tip / 10, s.pose.z, s.pose.handle * 3, s.env, s.exposure, s.pose.roll - s.pose.z]); } return o; });
  let worst = 0; for (let k = 2; k < walk.length; k++) for (let c = 0; c < 14; c++) worst = Math.max(worst, Math.abs(walk[k][c] - 2 * walk[k - 1][c] + walk[k - 2][c])); expect(worst, 'change of speed in one step').toBeLessThan(0.03); expect(Math.max(...walk.map((w) => Math.abs(w[14])))).toBeLessThan(1e-9);
  await to(page, 'finale', 1); await expect(page.getByText(`Next stop, ${stop}.`)).toBeVisible(); await page.screenshot({ path: `shots/end-${i}.png` }); const p = await pose(page); expect(p.pose.tip).toBeLessThan(0.05); expect(p.pose.z).toBeLessThan(-30); expect(bad).toEqual([]);
});
test('you can change your mind at the end', async ({ page }) => {
  const bad = await visit(page); await packed(page); await foot(page); const kyoto = page.locator('footer').getByRole('button', { name: 'Kyoto countryside' }); await kyoto.click(); await expect(kyoto).toHaveAttribute('aria-current', 'true', { timeout: 15000 }); await expect(kyoto).toContainText('You are here'); await expect(page.locator('[data-final-place]')).toHaveText('Next stop, the Kyoto countryside.');
  await expect.poll(() => page.evaluate(() => { const e = (window as any).__up.engine; return [e.land.place, e.hand.dip, e.land.U.tPic.value === e.atlas.U.tPic.value]; }), { timeout: 8000 }).toEqual(['kyoto', 1, true]); await expect(page.getByRole('tab', { name: 'Kyoto countryside', includeHidden: true })).toHaveAttribute('aria-selected', 'true'); expect(bad).toEqual([]);
});
test('the zip under the last picture opens onto the footer, by scroll, by hand and by keyboard', async ({ page }) => {
  const bad = await visit(page); await packed(page); await to(page, 'finale', 1); const lining = page.locator('[data-lining]'), pull = page.locator('[data-pull]'), left = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
  await expect(page.locator('.end')).toBeVisible(); expect(await lining.evaluate((e) => e.style.clipPath)).toBe('inset(100% 0px 0px)'); const b = (await pull.boundingBox())!, y = b.y + b.height / 2;
  await page.mouse.move(b.x + 20, y); await page.mouse.down(); await page.mouse.move(b.x + 500, y, { steps: 6 }); await page.mouse.up(); await expect.poll(left, { timeout: 8000 }).toBeLessThan(2); await expect(page.locator('.end')).toBeHidden(); await expect(page.locator('.zip')).toBeHidden();
  const again = page.locator('footer').getByRole('link', { name: 'Unpack it again' }), r = (await again.boundingBox())!; expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent, [r.x + 10, r.y + r.height / 2])).toBe('Unpack it again');
  await to(page, 'finale', 1); await page.getByRole('link', { name: 'Travel again' }).focus(); await page.keyboard.press('Tab'); await expect.poll(left, { timeout: 8000 }).toBeLessThan(2); await expect(page.locator('footer').getByRole('button', { name: 'Mediterranean' })).toBeFocused();
  expect((await new AxeBuilder({ page }).include('footer').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`)).toEqual([]);
  await again.click(); await expect.poll(() => page.evaluate(() => scrollY), { timeout: 8000 }).toBeLessThan(4); expect(bad).toEqual([]);
});
