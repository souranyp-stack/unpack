// The entrance, frame by frame.  node studio/intro.mjs out.png [w h]
import { execFileSync } from 'node:child_process'; import { writeFileSync } from 'node:fs'; import { open } from './shoot.mjs';
const [out = 'shots/intro.png', w = 1440, h = 900] = process.argv.slice(2), { b, p, log } = await open('/?shot', { w: +w, h: +h, dpr: 1, wait: "document.title==='ready'" }), f = [];
for (const [i, t] of [0.2, 0.7, 1.2, 1.8, 2.6, 3.3, 3.8, 4.3, 5].entries()) { await p.evaluate((t) => { const e = __up.engine; window.tl ??= e.enter().pause(); tl.time(t); e.frame(__up.where(0), 0.016, true); }, t); const n = `shots/f/intro-${i}.png`; writeFileSync(n, await p.screenshot()); f.push(n); }
execFileSync('bash', ['studio/sheet.sh', out, '3', '1800', ...f]); console.log(log.slice(0, 5).join('\n')); await b.close();
