import { open } from './shoot.mjs';
const t0 = Date.now(), { b, p, log } = await open('/studio/look.html', { w: 900, h: 900 });
console.log('loaded', Date.now() - t0); const S = [['hero', {}, [-1, 4, 20], [-3.9, 3, 0]], ['back', { yaw: 140 }, [-1, 4, 20], [-3.9, 3, 0]], ['open', { yaw: -90, lie: 1, lid: 1, latch: 1 }, [4, 8, 17], [0, 1.2, 0]], ['latch', { yaw: -90, lie: 1, latch: 0.5 }, [2.6, 2.2, 5], [1.4, 1.2, 1.9]], ['wheel', {}, [-3, 1.5, 6.5], [-4.2, 0.5, 0.5]], ['explode', { explode: 1, handle: 0.6, yaw: -58 }, [-1, 7, 26], [-3.9, 3, 0]]];
for (const [n, pose, e, a] of S) { await p.evaluate(([q, e, a]) => look(q, e, a), [pose, e, a]); console.log(n, Date.now() - t0); await p.screenshot({ path: `shots/look-${n}.png` }); }
console.log(log.join('\n')); await b.close();
