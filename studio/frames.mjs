// Muted stills of the page at any point.  node studio/frames.mjs out.png [w=1280] [h=800] [cols=3] [ui=1] stage:progress[:js] ...
import { open } from './shoot.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [out, ...rest] = process.argv.slice(2), o = { w: 1280, h: 800, cols: 3, ui: 1, dpr: 1, tile: 1800, q: '' }, at = [];
const SHEETS = JSON.parse(readFileSync('studio/sheets.json', 'utf8')); for (const a of rest.flatMap((r) => SHEETS[r] ?? [r])) { const m = a.match(/^(\w+)=(.*)$/); if (m && m[1] in o) o[m[1]] = m[1] === 'q' ? m[2] : +m[2]; else at.push(a); }
mkdirSync('shots/f', { recursive: true });          // PLACE=0..2 picks the destination
const { b, p, log } = await open('/?shot' + o.q, { w: o.w, h: o.h, dpr: o.dpr, wait: "!!window.__up&&document.title==='ready'" }); const files = []; if (!(await p.evaluate(() => !!window.__up))) { console.log(log.join('\n')); process.exit(1); }
await p.evaluate(async (i) => { if (!i) return; const e = __up.engine; e.choose(i); await e.prepare(i); e.atlas.show(i); }, +(process.env.PLACE || 0));
for (const a of at) {
  let [stage, t, ...js] = a.split(':'); if (stage === 'away') { stage = 'finale'; t = 0.562 + 0.438 * +t; }          // away: how far along the way out
  await p.evaluate(({ stage, t, js }) => {
    const { engine, where, measure, words } = window.__up; measure(); const s = document.querySelector(`[data-stage=${stage}]`), vh = innerHeight, y = t < 0 ? s.offsetTop + t * vh : s.offsetTop + t * (s.offsetHeight - vh);
    scrollTo({ top: y, behavior: 'instant' }); engine.hand.light = 1; const h = engine.hand; new Function('h', 'e', 'part', 'macro', js)(h, engine, (k) => { h.part = h.partMix = 1; h.partKey = h.prevPart = k; document.querySelector('.craft').style.setProperty('--near', 1); }, (k) => { h.macroMix = 1; h.macro = h.macroPrev = k; }); const w = where(y); words(w); document.querySelectorAll('.hero h1 .line>span,.film [data-rise]').forEach((x) => (x.style.cssText = ''));
    engine.frame(w, 0.016, true); engine.frame(w, 0.016, true); words(w);
  }, { stage, t: +t, js: js.join(':') });
  if (!o.ui) await p.addStyleTag({ content: 'main,header{opacity:0}' });
  const f = `shots/f/${process.pid}-${files.length}.png`; writeFileSync(f, await p.screenshot()); files.push(f);
}
if (log.length) console.log([...new Set(log.map((l) => l.slice(0, 600)))].slice(0, 4).join('\n')); await b.close();
if (files.length === 1) execFileSync('cp', [files[0], out]); else execFileSync('bash', ['studio/sheet.sh', out, String(o.cols), String(o.tile), ...files]); console.log(out);
process.exit(0);
