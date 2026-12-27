import { expect, type Page } from '@playwright/test';
export function watch(page: Page) { const bad: string[] = []; page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bad.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => bad.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); }); return bad; }
export async function visit(page: Page, url = '/?debug') { const bad = watch(page); await page.goto(url); await page.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 30000 }); return bad; }
/** Scroll to a point inside a section and wait for the scrubbed scene to settle. */
export async function to(page: Page, stage: string, t: number) {
  const y = await page.evaluate(({ stage, t }) => { const s = document.querySelector<HTMLElement>(`[data-stage=${stage}]`)!, y = s.offsetTop + t * (s.offsetHeight - innerHeight); scrollTo({ top: y, behavior: 'instant' }); return Math.min(y, document.documentElement.scrollHeight - innerHeight); }, { stage, t });
  await expect.poll(() => page.evaluate((y) => Math.max(Math.abs((window as any).__up.scroll.y - scrollY), Math.abs(scrollY - y) - 1), y), { timeout: 8000 }).toBeLessThan(0.05);          // a twentieth of a pixel: the scroll tween rounds
}
export const pose = (page: Page) => page.evaluate(() => { const { engine, where, scroll } = (window as any).__up, s = engine.shotAt(where(scroll.y)); return JSON.parse(JSON.stringify({ pose: s.pose, grow: s.grow, eye: s.eye.map((v: number) => +v.toFixed(3)) })); });
/** The same scene, to a thousandth: `to` may stop a twentieth of a pixel apart, which moves values by about 0.00003. */
export function same(a: any, b: any, at = ''): void { if (typeof b === 'number') expect(Math.abs(a - b), `${at}: ${a} and ${b}`).toBeLessThan(0.001); else if (b && typeof b === 'object') { expect(Object.keys(a), at).toEqual(Object.keys(b)); for (const k of Object.keys(b)) same(a[k], b[k], `${at} ${k}`); } else expect(a, at).toEqual(b); }
