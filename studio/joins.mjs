// Scrolls through the whole last chapter in small steps and reports jumps in the camera or the case, then checks that going back restores the studio.  node studio/joins.mjs
import { open } from './shoot.mjs'; const { b, p, log } = await open('/?debug', { w: 1440, h: 900, wait: "document.documentElement.classList.contains('packed')" });
console.log(await p.evaluate(async () => {
  const { engine: e, where } = __up, s = document.querySelector('[data-stage=finale]'), top = s.offsetTop, H = s.offsetHeight - innerHeight, step = 6, num = (o) => [...o.eye, ...o.at, o.fov / 5, ...Object.entries(o.pose).filter(([, v]) => typeof v === 'number').map(([k, v]) => (/yaw|tip|steer|rock/.test(k) ? v / 10 : /roll|z|x/.test(k) ? v : v * 5))];
  const names = [...'xyz'].map((c) => 'eye.' + c).concat([...'xyz'].map((c) => 'at.' + c), 'fov/5', Object.keys(e.shotAt(where(top)).pose)); const o = []; for (let y = 0; y <= H; y += step) o.push(num(e.shotAt(where(top + y))));
  const w = {}; for (let k = 2; k < o.length; k++) for (let c = 0; c < o[k].length; c++) { const d = Math.abs(o[k][c] - 2 * o[k - 1][c] + o[k - 2][c]), n = names[c] ?? c; if (!(w[n]?.[0] > d)) w[n] = [+d.toFixed(4), +(k * step / H).toFixed(3)]; }
  const state = () => JSON.stringify({ hole: e.atlas.U.uHole.value, land: e.land?.group.visible, fog: e.scene.fog?.density, shot: num(e.shotAt(where(scrollY))).map((v) => +v.toFixed(3)) }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  scrollTo(0, top + 0.3 * H); await wait(2500); const a = state(); scrollTo(0, top + H); await wait(2500); const m = state(); scrollTo(0, top + 0.3 * H); await wait(2500); const z = state();
  return JSON.stringify({ worst: Object.fromEntries(Object.entries(w).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8)), restored: a === z, moved: a !== m }, null, 1);
}), log.slice(0, 3).join('\n')); process.exit(0);
