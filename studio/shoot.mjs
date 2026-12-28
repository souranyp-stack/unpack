// Muted headless screenshots. import { open } from './shoot.mjs'
import { chromium } from '@playwright/test';
export const PORT = process.env.PORT || 5310;
export async function open(path = '/', { w = 1440, h = 900, dpr = 1, wait = "document.title==='ready'", ctx = {} } = {}) {
  const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  setTimeout(() => { console.log('gave up after 50 s', log.join('\n')); process.exit(1); }, 50000).unref();
  const log = [];
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...ctx }), p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(`${m.type()}: ${m.text().slice(0, 900)}`); }); p.on('pageerror', (e) => log.push(`pageerror: ${e.message}`));
  await p.goto(`http://localhost:${PORT}${path}`); if (wait) await Promise.race([p.waitForFunction(wait, null, { timeout: 45000 }), new Promise((_, no) => p.on('pageerror', (e) => no(e)))]).catch((e) => log.push('timeout ' + e.message.split('\n')[0]));
  return { b, p, log };
}
