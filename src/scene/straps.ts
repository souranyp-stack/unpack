/* The two straps in the base. Each half is a leather ribbon of fixed length, bent by its own heading, so it swings
   over the rim like leather and never stretches. Coordinates are the case's own metres: x across, y along, z up. */
import * as THREE from 'three';
import { clamp, lerp, smooth } from './tracks.ts';

const N = 54, WIDE = 0.0250, THICK = 0.0024, TAIL = 0.268, FLOOR = 0.027, WALL = 0.1772, UV_SPAN = 4, PI = Math.PI;
export const STRAPS = [-0.018, 0.078];
const V = THREE.Vector3;

export function createStraps(leather: THREE.Material, brass: THREE.Material, thread: THREE.Material) {
  const group = new THREE.Group(), ring: [number, number, number, number][] = [];                       // the cut section: y, z, normal y, normal z
  { const r = THICK / 2; for (const [cy, a0] of [[WIDE / 2 - r, -PI / 2], [-(WIDE / 2 - r), PI / 2]] as const) for (let i = 0; i <= 5; i++) { const a = a0 + (i / 5) * PI; ring.push([cy + Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } ring.push(ring[0]); }
  const M = ring.length, stitch = new THREE.CapsuleGeometry(0.00040, 0.0028, 2, 5).rotateZ(PI / 2), STITCHES = 44;
  function half(y: number, side: 1 | -1, tail: boolean) {
    const pos = new Float32Array((N + 1) * M * 3), nor = new Float32Array(pos.length), uv = new Float32Array((N + 1) * M * 2), col = new Float32Array(pos.length).fill(1), ix: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; if (side < 0) ix.push(a, b, a + 1, b, b + 1, a + 1); else ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix);
    const mesh = new THREE.Mesh(g, leather), sewn = new THREE.InstancedMesh(stitch, thread, STITCHES * 2); mesh.castShadow = mesh.receiveShadow = sewn.receiveShadow = true; mesh.frustumCulled = sewn.frustumCulled = false; group.add(mesh, sewn);
    const at = Array.from({ length: N + 1 }, () => ({ x: 0, z: 0, a: 0 })), m = new THREE.Matrix4(), X = new V(), Y = new V(), Z = new V();
    return {
      end: at[N],
      /** open: 0 buckled across, 1 thrown back over the rim. rise: how high it runs over what is packed. */
      set(open: number, rise: number, dip: number) {
        const run = Math.max(0.004, rise - 0.050), L = tail ? TAIL : run + 0.024 + WALL - 0.016, ds = L / N; let x = WALL, z = FLOOR + 0.030 + (tail ? THICK * 0.6 : 0);
        for (let i = 0; i <= N; i++) {
          const s = i * ds, shut = lerp(PI / 2, PI, smooth(run, run + 0.036, s)) + (0.10 * (smooth(run + 0.03, L, s) - 0.5) + dip * (1 - 1.7 * smooth(L * 0.62, L, s))) * smooth(run, run + 0.05, s) + (tail ? 0.09 * smooth(L - 0.05, L, s) : 0);
          const back = lerp(lerp(PI / 2, -0.10, smooth(0.052, 0.086, s)), -PI / 2 + 0.10, smooth(0.088, 0.150, s)) + 0.05 * Math.sin(s * 60) * smooth(0.12, 0.2, s);
          const k = clamp(open * 1.35 - (1 - s / L) * 0.35), a = lerp(shut, back, k), p = at[i]; p.x = x; p.z = z; p.a = a; x += Math.cos(a) * ds; z += Math.sin(a) * ds;
          const tip = tail ? Math.sqrt(clamp((L - s) / 0.013, 0.02, 1)) : 1;
          for (let j = 0; j < M; j++) { const [ry, rz, ny, nz] = ring[j], o = (i * M + j) * 3, sx = -Math.sin(a), cz = Math.cos(a); pos[o] = side * (p.x + sx * rz); pos[o + 1] = y + ry * tip; pos[o + 2] = p.z + cz * rz; nor[o] = side * sx * nz; nor[o + 1] = ny; nor[o + 2] = cz * nz; const q = (i * M + j) * 2; uv[q] = s / UV_SPAN + 0.5; uv[q + 1] = (y + ry) / UV_SPAN + 0.5; }
        }
        for (const n of ['position', 'normal', 'uv'] as const) g.attributes[n].needsUpdate = true;
        let c = 0; for (let i = 0; i < STITCHES; i++) for (const w of [-1, 1]) {
          const s = 0.006 + (i * (L - 0.020)) / STITCHES, f = s / ds, k = Math.min(N - 1, Math.floor(f)), t = f - k, p = at[k], q = at[k + 1], a = lerp(p.a, q.a, t), top = -(THICK / 2 + 0.0002);
          X.set(side * Math.cos(a), 0, Math.sin(a)); Z.set(side * -Math.sin(a), 0, Math.cos(a)); Y.crossVectors(Z, X); m.makeBasis(X, Y, Z).setPosition(side * (lerp(p.x, q.x, t) - Math.sin(a) * top), y + w * (WIDE / 2 - 0.0032), lerp(p.z, q.z, t) + Math.cos(a) * top); sewn.setMatrixAt(c++, m);
        }
        sewn.instanceMatrix.needsUpdate = true;
      },
    };
  }
  /* a brass buckle: a rounded frame, a bar, a prong */
  function buckle() {
    const b = new THREE.Group(), w = 0.0178, h = 0.0125, r = 0.0045, pts: THREE.Vector3[] = []; for (const [cx, cy, a0] of [[h - r, w - r, 0], [-(h - r), w - r, 90], [-(h - r), -(w - r), 180], [h - r, -(w - r), 270]]) for (let i = 0; i <= 6; i++) { const a = ((a0 + i * 15) * PI) / 180; pts.push(new V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0)); }
    const white = (g: THREE.BufferGeometry) => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }, frame = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.2), 120, 0.0019, 12, true).scale(1, 1, 0.8);
    const bar = new THREE.CylinderGeometry(0.0013, 0.0013, w * 2 - 0.003, 14), prong = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(-0.0005, 0, 0.0014), new V(0.004, 0, 0.0046), new V(0.010, 0, 0.0040), new V(0.0142, 0, 0.0020)]), 20, 0.0011, 10);
    for (const g of [frame, bar, prong]) { const m = new THREE.Mesh(white(g), brass); m.castShadow = m.receiveShadow = true; b.add(m); }
    const keeper = new THREE.Mesh(white(new THREE.TorusGeometry(0.5, 0.11, 8, 40).scale(0.0290, 0.0072, 0.030)), leather); keeper.rotation.set(PI / 2, PI / 2, 0); keeper.position.set(-0.024, 0, 0.0006); b.add(keeper); keeper.castShadow = true; return b;
  }
  const sets = STRAPS.map((y) => ({ y, a: half(y, -1, false), b: half(y, 1, true), k: buckle() })); for (const s of sets) group.add(s.k); let last = '';
  return {
    group,
    /** close: 0 thrown open … 1 buckled, for each strap in turn. */
    set(close: [number, number], rise: number, dip = 0) {
      const key = [...close, rise, dip].map((v) => v.toFixed(4)).join(); if (key === last) return false; last = key;
      sets.forEach((s, i) => { const o = 1 - close[i]; s.a.set(o, rise, dip); s.b.set(o, rise + THICK * 1.2, dip); const e = s.a.end; s.k.position.set(-e.x, s.y, e.z); s.k.rotation.set(0, -(PI - e.a), 0); });
      return true;
    },
  };
}
export type Straps = ReturnType<typeof createStraps>;
