// Renders the pictures used without motion or without WebGL, from the same scenes as the live page.
// node studio/stills.mjs a|b|c|d   (dev server running)   ->  public/img/stills/*.webp
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './shoot.mjs';
const FIN = ['graphite', 'titanium', 'dune'];
const finish = (f) => `fin('${f}')`;
const SETS = {
  a: [['hero', 'film', 0], ['open', 'film', 0.625], ['world', 'film', 1], ['evening', 'dusk', 0.3], ['lantern', 'dusk', 1], ['inside', 'inside', 0.13], ['craft', 'craft', 0.55], ['packing', 'finale', 0.477], ...['shell', 'latch', 'lining', 'seal'].map((m) => [`macro-${m}`, 'closer', 0.5, `h.macroMix=1;h.macro=h.macroPrev='${m}'`])],
  b: [...FIN.flatMap((f) => [0, 1, 2, 3].map((v) => [`config-${f}-${v}`, 'config', 0.4, `${finish(f)};h.yaw=${-36 + v * 45}`])), ...FIN.map((f) => [`bag-${f}`, 'config', 0.4, `${finish(f)};h.yaw=-36`, true])],
  d: [['test-drop', 'proof', 0.1495], ['test-rain', 'proof', 0.335], ['test-open', 'proof', 0.5], ['test-size', 'proof', 0.67], ['test-plane', 'proof', 0.925]],
  c: ['mediterranean', 'alpine', 'kyoto'].map((n, i) => [`closing-${n}`, 'finale', 1, '', false, i]),          // the way out ends in the chosen place
};
const out = 'public/img/stills'; mkdirSync(out, { recursive: true });
const { b, p, log } = await open('/?shot', { w: 1440, h: 900, dpr: 1.34, wait: "!!window.__up&&document.title==='ready'" });
await p.addStyleTag({ content: 'main,header,footer{visibility:hidden}' });
let total = 0;
for (const [name, stage, t, js = '', small = false, place = 0] of SETS[process.argv[2] ?? 'a']) {
  if (place) await p.evaluate(async (i) => { const e = __up.engine; e.choose(i); await e.prepare(i); e.atlas.show(i); }, place);
  const data = await p.evaluate(async ({ stage, t, js, small }) => {
    const { engine: e, where, measure, FINISH } = window.__up; measure(); const s = document.querySelector(`[data-stage=${stage}]`), y = s.offsetTop + t * (s.offsetHeight - innerHeight), h = e.hand; h.light = 1;
    const fin = (f) => { e.finish.shell.copy(FINISH[f].shell); e.finish.trim.copy(FINISH[f].trim); }; new Function('h', 'fin', js)(h, fin);
    const w = where(y); e.frame(w, 0.016, true); e.frame(w, 0.016, true); const src = document.querySelector('#stage'), c = document.createElement('canvas');
    // the bag thumbnail is a tight crop of the case on the left of the configurator
    if (small) { c.width = 276; c.height = 348; const k = src.width / 1440, ch = 700 * k, cw = (ch * 276) / 348; c.getContext('2d').drawImage(src, 505 * k - cw / 2, 90 * k, cw, ch, 0, 0, 276, 348); } else { c.width = 1920; c.height = 1200; c.getContext('2d').drawImage(src, 0, 0, 1920, 1200); }
    return c.toDataURL('image/webp', small ? 0.86 : 0.84);
  }, { stage, t, js, small });
  const buf = Buffer.from(data.split(',')[1], 'base64'); total += buf.length; writeFileSync(`${out}/${name}.webp`, buf); console.log(name, (buf.length / 1024).toFixed(0) + ' KB');
}
console.log('total', (total / 1024).toFixed(0) + ' KB', log.slice(0, 3).join('\n')); b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
