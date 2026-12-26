/* A sheet that folds like a real map. Panels turn around rounded creases, right to left, and stack with a
   thickness; then the stack folds in half toward you. The shape is worked out as two curves, one across and one
   down, and every vertex is an exact product of the two, so length is kept and paper never stretches. */
import * as THREE from 'three';
import { clamp, lerp } from './tracks.ts';

export const PANELS = 5;                                // odd, so the packet's outside is the blank back: that is where the cover is printed
const CREASE = 0.0085, HALF = 0.062, PI = Math.PI;      // how much paper each bend uses
const soft = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };

/** Cut positions along an edge: dense where it bends, sparse where it stays flat. */
function cuts(length: number, folds: number[], w: number, flat: number, bend: number) {
  const s = new Set<number>([0, length]), edge = [0, ...folds, length];
  for (const f of folds) for (let i = -bend; i <= bend; i++) s.add(clamp(f + (i / bend) * w * 0.62, 0, length));
  for (let k = 0; k < edge.length - 1; k++) { const a = edge[k] + (k ? w * 0.62 : 0), b = edge[k + 1] - (k < edge.length - 2 ? w * 0.62 : 0); for (let i = 1; i < flat; i++) s.add(lerp(a, b, i / flat)); }
  return [...s].sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 1e-6);
}
export function createPaper(aspect: number) {
  const wide = aspect / PANELS, folds = Array.from({ length: PANELS - 1 }, (_, i) => wide * (i + 1)), us = cuts(aspect, folds, CREASE, 14, 9), vs = cuts(1, [0.5], HALF, 24, 14), nu = us.length, nv = vs.length, n = Math.max(nu, nv);
  const data = new Float32Array(n * 4 * 4), tex = new THREE.DataTexture(data, n, 4, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter;
  const at = new Float32Array(nu * nv * 3), uv = new Float32Array(nu * nv * 2), ix: number[] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const k = i * nv + j; at.set([i, j, 0], k * 3); uv.set([us[i] / aspect, vs[j]], k * 2); if (i < nu - 1 && j < nv - 1) ix.push(k, k + nv, k + 1, k + nv, k + nv + 1, k + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(ix);
  const step = 48, bendAt = (s: number, c: number, w: number) => soft(-0.5, 0.5, (s - c) / w);
  let last = '';

  /** Walk along the edge, turning as the creases say; returns x, z and the way the paper faces at each cut. */
  function walk(cut: number[], row: number, turn: (s: number) => number, dark: (s: number) => [number, number]) {
    let x = 0, z = 0, s = 0, mx = 0, mz = 0; const o = row * n * 4, len = cut[cut.length - 1];
    for (let i = 0; i < cut.length; i++) {
      const d = cut[i] - s, k = Math.max(1, Math.min(step, Math.ceil(d / 0.0011))); for (let q = 0; q < k; q++) { const a = turn(s + (d * (q + 0.5)) / k); const dx = (Math.cos(a) * d) / k, dz = (Math.sin(a) * d) / k; mx += (x + dx / 2) * (d / k); mz += (z + dz / 2) * (d / k); x += dx; z += dz; } s = cut[i];
      const a = turn(s), t = dark(s); data[o + i * 4] = x; data[o + i * 4 + 1] = z; data[o + i * 4 + 2] = -Math.sin(a); data[o + i * 4 + 3] = Math.cos(a); data[o + n * 8 + i * 4] = t[0]; data[o + n * 8 + i * 4 + 1] = t[1];
    }
    return [mx / len, mz / len];
  }
  const centre = new THREE.Vector4(), size = new THREE.Vector2(aspect, 1);          // size: how much room the sheet takes up now
  return {
    geo, tex, centre, size, n,
    /** fold 0 open … 1 packet; rest: how far an opened map stays off flat. */
    set(fold: number, rest: number) {
      const key = `${fold.toFixed(5)},${rest.toFixed(5)}`; if (key === last) return; last = key;
      // each crease starts a beat after the one to its right; the half fold starts while the last panel is still landing
      const a3 = lerp(rest * 1.15, PI, soft(0.00, 0.46, fold)), a1 = lerp(rest, PI, soft(0.15, 0.62, fold)), h = lerp(rest * 0.32, PI, soft(0.50, 1, fold)), lift3 = Math.sin(clamp(fold / 0.46) * PI), lift1 = Math.sin(clamp((fold - 0.15) / 0.47) * PI), drop = Math.sin(clamp((fold - 0.5) / 0.5) * PI);
      const turn = (s: number) => {
        const p = Math.min(PANELS - 1, Math.floor(s / wide)), f = s / wide - p, bow = Math.sin(f * PI * 2) * -0.5;
        let a = -a1 * (bendAt(s, folds[0], CREASE) - bendAt(s, folds[1], CREASE)) - a3 * (bendAt(s, folds[2], CREASE) - bendAt(s, folds[3], CREASE));
        a += bow * (p === 3 ? 0.46 * lift3 : p === 1 ? 0.42 * lift1 : p === 4 ? -0.30 * lift3 : p === 2 ? -0.24 * lift1 : -0.10 * lift1) + bow * rest * 0.55 * (p % 2 ? 1 : -1);          // paper bends a little between its creases
        return a;
      };
      const near = (s: number, c: number, r: number) => Math.exp(-Math.abs(s - c) / r), a_ = [a1, a1, a3, a3];
      const m = walk(us, 0, turn, (s) => { let front = 0, back = 0; folds.forEach((c, i) => { const k = Math.sin(Math.min(a_[i], PI) / 2) ** 1.5, w = near(s, c, 0.05 + 0.16 * (a_[i] / PI)); if (i % 2) front = Math.max(front, k * w); else back = Math.max(back, k * w); }); return [front, back]; });
      const q = walk(vs, 1, (s) => h * bendAt(s, 0.5, HALF) + Math.sin(s * PI * 2) * 0.16 * drop * (s > 0.5 ? 1 : -0.3), (s) => [Math.sin(h / 2) ** 1.5 * near(s, 0.5, 0.05 + 0.2 * (h / PI)), 0]);
      centre.set(m[0], m[1], q[0], q[1]); let lx = 0, ly = 0; for (let i = 0; i < nu; i++) lx = Math.max(lx, data[i * 4]); for (let i = 0; i < nv; i++) ly = Math.max(ly, data[n * 4 + i * 4]); size.set(lx, ly); tex.needsUpdate = true;
    },
  };
}
