// The pictures in docs/gallery, from the live page after real scrolling.  node studio/gallery.mjs desk1|desk2|desk3|desk4|small [phone|tablet|landscape]
import { execFileSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import { open } from './shoot.mjs';
const SETS = {
  desk1: [['01-hero', 'film', 0], ['02-latch', 'film', 0.19], ['03-coast-in-the-case', 'film', 0.6], ['04-through-the-arch', 'film', 0.8], ['05-arrival', 'film', 0.95], ['05-dusk', 'dusk', -0.03], ['05-evening', 'dusk', 0.3], ['05-lantern', 'dusk', 1], ['06-map-folding', 'atlas', 0.5, '#place-kyoto', 700]],
  desk2: [['07-inside-corner', 'inside', 0.3], ['08-inside-brass', 'inside', 0.62], ['09-craft', 'craft', 0.5], ['10-closer-look', 'closer', 0.5], ['11-configurator', 'config', 0.4]],
  desk4: [['20-test-drop', 'proof', 0.1485], ['21-test-rain', 'proof', 0.335], ['22-test-open', 'proof', 0.5], ['23-test-size', 'proof', 0.67], ['24-test-plane', 'proof', 0.935]],
  desk3: [['12-packing-title', 'finale', 0.014], ['13-packing', 'finale', 0.235], ['14-packed', 'finale', 0.477], ['15-window', 'finale', 0.70], ['15-on-the-way', 'finale', 0.83], ['15-departure', 'finale', 1], ['19-footer-opening', 'finale', 1.033], ['19-footer', 'finale', 2]],
};
const SMALL = [['16-phone', 390, 844, 4], ['17-tablet', 768, 1024, 4], ['18-landscape-phone', 844, 390, 2]], STOPS = [['film', 0], ['dusk', 0.25], ['config', 0.4], ['finale', 0.477]];
const set = process.argv[2], tmp = 'shots/f'; mkdirSync(tmp, { recursive: true }); mkdirSync('docs/gallery', { recursive: true });
const go = async (p, stage, t) => { await p.evaluate(({ stage, t }) => { const s = document.querySelector(`[data-stage=${stage}]`); scrollTo({ top: s.offsetTop + t * (s.offsetHeight - innerHeight), behavior: 'instant' }); }, { stage, t }); await p.waitForTimeout(1900); };
const snap = async (p, file) => { await p.evaluate(() => __up.freeze(true)); writeFileSync(file, await p.screenshot()); await p.evaluate(() => __up.freeze(false)); };
const ready = "document.documentElement.classList.contains('ready')", packed = "document.documentElement.classList.contains('packed')", jobs = [];
for (const [name, w, h, cols] of set === 'small' ? SMALL.filter(([n]) => !process.argv[3] || n.includes(process.argv[3])) : [[set, 1440, 900, 0]]) {
  const { b, p, log } = await open('/?debug', { w, h, dpr: 1, wait: ready }); await p.waitForFunction(packed, null, { timeout: 30000 }); await p.waitForTimeout(1500);
  if (cols) { const f = []; for (const [i, [s, t]] of STOPS.entries()) { await go(p, s, t); f.push(`${tmp}/${name}-${i}.png`); await snap(p, f[i]); } execFileSync('bash', ['studio/sheet.sh', `${tmp}/${name}.png`, String(cols), '1800', ...f]); jobs.push(name); }
  else for (const [n, s, t, sel, ms] of SETS[set]) { await go(p, s, t); if (sel) { await p.click(sel); await p.waitForTimeout(ms); } await snap(p, `${tmp}/${n}.png`); jobs.push(n); }
  if (log.length) console.log(name, [...new Set(log)].slice(0, 3).join('|')); await b.close();
}
execFileSync('node', ['studio/webp.mjs', ...jobs.flatMap((n) => [`docs/gallery/${n}.webp`, `${tmp}/${n}.png`, /^1[678]/.test(n) ? '1800' : '1440', '0.86'])]); console.log(jobs.join(' ')); process.exit(0);
