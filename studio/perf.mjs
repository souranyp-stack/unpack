// Real scrolling, both ways, measured.  node studio/perf.mjs [w h dpr] [url]
import { open } from './shoot.mjs';
const [w = 1440, h = 900, dpr = 2, url = '/?debug'] = process.argv.slice(2);
const { b, p, log } = await open(url, { w: +w, h: +h, dpr: +dpr, wait: null });
await p.evaluate(() => { window.__v = { lcp: 0, cls: 0, long: 0 }; new PerformanceObserver((l) => l.getEntries().forEach((e) => { __v.lcp = e.startTime; __v.el = e.element?.tagName; })).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) __v.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => (__v.long = Math.max(__v.long, e.duration)))).observe({ type: 'longtask', buffered: true }); });
await p.waitForFunction("document.documentElement.classList.contains('ready')", null, { timeout: 40000 }); const ready = await p.evaluate(() => performance.now());
const load = await p.evaluate(() => ({ ...__v, kb: Math.round(performance.getEntriesByType('resource').reduce((a, r) => a + r.encodedBodySize, 0) / 1024) })); await p.waitForTimeout(2800);
const run = await p.evaluate(async () => {
  const H = document.documentElement.scrollHeight - innerHeight, out = {}, names = ['film', 'dusk', 'atlas', 'inside', 'craft', 'closer', 'proof', 'config', 'finale'].filter((n) => document.querySelector(`[data-stage=${n}]`)), secs = names.map((n) => document.querySelector(`[data-stage=${n}]`).offsetTop);
  const at = (y) => names[secs.filter((s) => s <= y + innerHeight / 2).length - 1];
  for (const dir of ['down', 'up']) { const rows = {}; let last = 0; const T = 14500; await new Promise((done) => { let t0 = 0; const f = (t) => { t0 ||= t; const k = Math.min(1, (t - t0) / T), y = (dir === 'down' ? k : 1 - k) * H; scrollTo(0, y); if (last) (rows[at(y)] ??= []).push(t - last); last = t; if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
    out[dir] = Object.fromEntries(Object.entries(rows).map(([k, v]) => { const s = [...v].sort((a, b) => a - b); return [k, `${(1000 / (v.reduce((a, b) => a + b) / v.length)).toFixed(0)}fps p95 ${s[(s.length * 0.95) | 0].toFixed(0)}ms worst ${s.at(-1).toFixed(0)}`]; })); }
  return { ...out, scale: __up.engine.scale.toFixed(2), calls: __up.engine.r.info.render.calls, tris: __up.engine.r.info.render.triangles };
});
console.log(JSON.stringify({ load: { ...load, ready: Math.round(ready) }, ...run }, null, 1), [...new Set(log)].slice(0, 5).join('\n')); b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
