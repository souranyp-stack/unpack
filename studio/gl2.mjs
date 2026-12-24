import { open } from './shoot.mjs';
const { b, p, log } = await open('/?shot', { w: 640, h: 400, wait: "!!window.__up" });
console.log(await p.evaluate(() => {
  const { engine: e, where } = window.__up, gl = e.r.getContext(), s = where(0); s.film = 0.6; e.hand.light = 1; e.frame(s, 0.016, true);
  const rend = e.r.renderBufferDirect.bind(e.r); let bad = new Set(); e.r.renderBufferDirect = function (cam, sc, g, m, o, gr) { while (gl.getError()); rend(cam, sc, g, m, o, gr); if (gl.getError()) bad.add(o.name || m.customProgramCacheKey().slice(0, 9)); };
  const run = (n) => { bad = new Set(); e.frame(s, 0.016, true); bad = new Set(); e.frame(s, 0.016, true); return n + ': ' + [...bad].join(' '); }, out = [run('as is')], ms = []; e.world.group.traverse((o) => { if (o.isMesh) ms.push(o); });
  const env = ms.find((o) => o.name.startsWith('ROCK')).material.envMap; out.push('env ' + JSON.stringify([env.type, env.format, env.minFilter, env.mapping, env.image, env.isPMREMTexture, env.compareFunction, e.scene.environment.mapping, e.scene.environment.minFilter, e.scene.environment.image]));
  ms.forEach((o) => { o.receiveShadow = false; }); out.push(run('no shadow')); ms.forEach((o) => { o.receiveShadow = true; });
  ms.forEach((o) => { o.userData.e = o.material.envMap; o.material.envMap = e.scene.environment; }); out.push(run('studio env')); ms.forEach((o) => { o.material.envMap = null; o.material.needsUpdate = true; }); out.push(run('null env'));
  out.push('names ' + ms.map((o) => o.name + '=' + o.material.customProgramCacheKey().slice(0, 9)).join(' ')); return out.join('\n'); }));
b.close().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 2500);
