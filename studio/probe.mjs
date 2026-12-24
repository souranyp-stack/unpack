import { open } from './shoot.mjs';
const t = Date.now(), { b, p, log } = await open(process.argv[2] || '/?shot', { wait: null });
p.on('requestfailed', (r) => console.log('failed', r.url())); p.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
for (let i = 0; i < 8; i++) { await p.waitForTimeout(3000); console.log(((Date.now() - t) / 1000).toFixed(1), await Promise.race([p.evaluate(() => [document.title, document.documentElement.className, performance.getEntriesByType('resource').length, !!window.__up].join(' | ')), new Promise((r) => setTimeout(() => r('page busy'), 2500))])); if (log.length) { console.log(log.splice(0).join('\n')); } if (await Promise.race([p.title(), new Promise((r) => setTimeout(() => r(''), 500))]) === 'ready') break; }
b.close(); setTimeout(() => process.exit(0), 500);
