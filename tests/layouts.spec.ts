import { expect, test } from '@playwright/test';
import { visit, watch } from './helpers.ts';
const SIZES = [[1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800], [844, 390]];
for (const [width, height] of SIZES) test(`layout holds at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); const bad = await visit(page), r = await page.evaluate(async () => {
    const out: string[] = [], W = innerWidth, H = innerHeight; if (document.documentElement.scrollWidth > W) out.push('overflows sideways');
    if (document.querySelectorAll('.hero h1 .line').length !== 2 || document.querySelector('.hero h1')!.getClientRects()[0].width > W) out.push('headline');
    for (const s of document.querySelectorAll<HTMLElement>('[data-stage]')) { scrollTo({ top: s.offsetTop + 2, behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 1900)); const hold = s.querySelector('.hold')!.getBoundingClientRect(); for (const e of s.querySelectorAll<HTMLElement>('.panel, .hero:not(.end) .actions, .panel button, .viewer-tools button, .panel h2')) { const b = e.getBoundingClientRect(); if (!b.width || getComputedStyle(e).visibility === 'hidden') continue; const row = e.closest('.places, .materials, .parts') && innerWidth <= 860; if (b.bottom > hold.bottom + 1 || b.top < hold.top - 1 || (!row && (b.right > W + 1 || b.left < -1))) out.push(`${s.id} ${e.className || e.tagName}: ${Math.round(b.top - hold.top)}..${Math.round(b.bottom - hold.top)} of ${H}`); } }
    if (W <= 860) for (const e of document.querySelectorAll<HTMLElement>('main button, main .button, .bag-button')) { const b = e.getBoundingClientRect(); if (b.width && (b.height < 43.5 || b.width < 43.5)) out.push(`small target ${e.textContent!.trim().slice(0, 20)} ${Math.round(b.width)}x${Math.round(b.height)}`); }
    return out; });
  expect(r).toEqual([]); expect(bad).toEqual([]);
});
for (const [name, url, reduce] of [['reduced motion', '/', true], ['no WebGL', '/?nogl', false]] as const) test(`${name}: a still page where every action works`, async ({ page }) => {
  if (reduce) await page.emulateMedia({ reducedMotion: 'reduce' }); const bad = watch(page); await page.goto(url); await expect(page.locator('html')).toHaveClass(/still/); await expect(page.locator('#stage')).toBeHidden(); await expect(page.locator('[data-poster=hero]')).toBeVisible();
  await page.getByRole('tab', { name: 'Alpine' }).click(); await expect(page.locator('[data-poster-destination]')).toHaveAttribute('src', /alpine-lake/); await page.getByRole('radio', { name: 'Frame and seal' }).click(); await expect(page.locator('[data-poster-material]')).toHaveAttribute('src', /macro-seal/);
  await page.getByRole('radio', { name: 'Titanium' }).check({ force: true }); await page.getByRole('button', { name: 'Turn right' }).click(); await expect(page.locator('[data-poster-finish]')).toHaveAttribute('src', /config-titanium-1/); await page.getByRole('button', { name: /Add to bag/ }).click(); await expect(page.getByRole('dialog')).toContainText('Titanium'); await page.keyboard.press('Escape'); await expect(page.locator('.end')).toBeVisible(); expect(bad).toEqual([]);
});
