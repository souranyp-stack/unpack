// How long the page takes to arrive.  node studio/load.mjs [url]
import { open } from './shoot.mjs';
const t = Date.now(), { b, p } = await open(process.argv[2] ?? '/?debug', { w: 1440, h: 900, dpr: 1, wait: "document.documentElement.classList.contains('ready')" }); console.log('ready after', Date.now() - t, 'ms');
console.log(await p.evaluate(() => performance.getEntriesByType('mark').map((m) => `${Math.round(m.startTime)} ${m.name}`).join('\n'))); console.log(await p.evaluate(() => performance.getEntriesByType('longtask').length)); process.exit(0);
