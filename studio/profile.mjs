// Which functions block the page while it starts.  node studio/profile.mjs [url]
import { open } from './shoot.mjs';
const { b, p } = await open('about:blank'.length ? '/icon.svg' : '', { wait: null, dpr: 2 }), c = await p.context().newCDPSession(p);
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 }); await c.send('Profiler.start');
await p.goto(`http://localhost:${process.env.PORT || 5310}${process.argv[2] ?? '/?debug'}`); await p.waitForFunction("document.documentElement.classList.contains('ready')", null, { timeout: 40000 }); const at = await p.evaluate(() => performance.now()); await p.waitForTimeout(500);
const { profile: f } = await c.send('Profiler.stop'), by = new Map(f.nodes.map((n) => [n.id, n])), self = new Map(), par = new Map(); f.nodes.forEach((n) => n.children?.forEach((k) => par.set(k, n.id)));
const name = (n) => `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`, tot = new Map();
f.samples.forEach((s, i) => { const d = f.timeDeltas[i] / 1000, n = by.get(s); self.set(name(n), (self.get(name(n)) ?? 0) + d); const seen = new Set(); for (let k = s; k; k = par.get(k)) { const m = name(by.get(k)); if (!seen.has(m)) { seen.add(m); tot.set(m, (tot.get(m) ?? 0) + d); } } });
const top = (m, n) => [...m].filter(([k]) => !/^\((idle|program|root)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`).join('\n');
console.log('ready', at.toFixed(0), '\nSELF\n' + top(self, 14), '\nTOTAL (own files)\n' + top(new Map([...tot].filter(([k]) => /(main|engine|world|slab|cabin|maps|light|mirror|post|atlas|sky|shots|PMREM\w*)\.(ts|js)/.test(k))), 26)); b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
