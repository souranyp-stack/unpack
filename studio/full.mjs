// Full-length picture of the page without motion.  node studio/full.mjs out.png w h
import { writeFileSync } from 'node:fs'; import { open } from './shoot.mjs';
const [out, w, h] = process.argv.slice(2), { b, p, log } = await open('/?still', { w: +w, h: +h, wait: "document.documentElement.classList.contains('ready')" });
await p.evaluate(async () => { document.querySelectorAll('img').forEach((i) => (i.loading = 'eager')); await Promise.all([...document.images].map((i) => i.decode().catch(() => 0))); document.querySelector('[data-part=wheels]').click(); });
writeFileSync(out, await p.screenshot({ fullPage: true })); console.log(out, await p.evaluate(() => innerWidth + ' ' + document.documentElement.scrollWidth), log.join('|')); b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
