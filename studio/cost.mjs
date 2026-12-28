// What one frame costs at fixed places, best and middle of 40, so other work on the computer matters less.  node studio/cost.mjs [w h dpr] [url] [section]   (MOVE=1: while scrolling, so shadows are redrawn)
import { open } from './shoot.mjs';
const [w = 1440, h = 900, dpr = 2, url = '/?debug', only = ''] = process.argv.slice(2), { b, p, log } = await open(url, { w: +w, h: +h, dpr: +dpr, wait: "document.documentElement.classList.contains('ready')" });
await p.waitForFunction("document.documentElement.classList.contains('packed')", null, { timeout: 12000 }).catch(() => 0); await p.waitForTimeout(1500);
const rows = await p.evaluate(async ([only, move]) => {
  const { engine, where } = __up, gl = engine.r.getContext(), px = new Uint8Array(4), out = []; __up.freeze(true); engine.setScale(1); engine.r.setRenderTarget(null);
  for (const [n, t] of [['film', 0], ['film', 0.6], ['film', 0.92], ['dusk', -0.3], ['dusk', 0.12], ['dusk', 0.45], ['dusk', 0.72], ['dusk', 1], ['atlas', 0.5], ['inside', 0.3], ['inside', 0.62], ['craft', 0.5], ['closer', 0.5], ['proof', 0.29], ['proof', 0.66], ['proof', 0.92], ['config', 0.4], ['finale', 0.13], ['finale', 0.4], ['finale', 0.71], ['finale', 0.83], ['finale', 1]]) {
    const s = document.querySelector(`[data-stage=${n}]`); if (!s || (only && only !== n)) continue; const y = s.offsetTop + t * (s.offsetHeight - innerHeight), v = [];
    for (let i = 0; i < 44; i++) { const a = performance.now(); engine.frame(where(y + (move ? i * 6 : 0)), 0.016, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 3) v.push(performance.now() - a); if (i % 6 === 0) await new Promise((ok) => setTimeout(ok, 5)); }
    v.sort((a, b) => a - b); const i = engine.r.info.render; out.push(`${(n + ' ' + t).padEnd(12)} best ${v[0].toFixed(1)} ms  middle ${v[20].toFixed(1)} ms  calls ${i.calls}  triangles ${(i.triangles / 1e6).toFixed(2)} M`);
  } return out; }, [only, !!process.env.MOVE]);
console.log(rows.join('\n'), [...new Set(log)].slice(0, 3).join('|')); b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
