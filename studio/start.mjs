// Where start-up time goes: stage marks and long tasks.  node studio/start.mjs [url]
import { open } from './shoot.mjs';
const { b, p, log } = await open(process.argv[2] ?? '/?debug', { wait: null, dpr: 2 });
await p.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => __lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); });
await p.waitForFunction("document.documentElement.classList.contains('ready')", null, { timeout: 40000 }); await p.waitForTimeout(300);
console.log(await p.evaluate(() => performance.getEntriesByType('mark').filter((m) => m.name.startsWith('up:')).map((m) => `${Math.round(m.startTime)} ${m.name.slice(3)}`).join('\n') + '\nready ' + Math.round(performance.now()) + '\nlong ' + __lt.filter((x) => x[1] > 90).map((x) => x.join('+')).join('  ')), log.slice(0, 3)); b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
