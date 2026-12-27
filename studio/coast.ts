/* Sculpts the Mediterranean coast that lives in the suitcase.
   npx tsx studio/coast.ts  ->  public/models/coast.glb and coast.json

   Units: 1 = 10 cm in the suitcase = about 83 m of real coast. y = 0 is the sea. +z faces the viewer.
   The rock is a density field (so it can overhang and be tunnelled through), meshed with surface nets. */
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mergeParts, writeGLB, type Branch, type Part } from './glb.ts';
import { M, village } from './village.ts';
import { SUN } from '../src/scene/sky.ts';

const OUT = process.env.OUT ?? 'public/models/';
const V = THREE.Vector3, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const random = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const T0 = Date.now(), log = (m: string) => console.log(`${((Date.now() - T0) / 1000).toFixed(1)}s  ${m}`);

/* ---------- noise ---------- */
const PERM = new Uint8Array(1024); { const r = random(4242), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 1024; i++) PERM[i] = a[i & 255]; }
function n3(x: number, y: number, z: number) {                         // value noise, -1..1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), i = X & 255, j = Y & 255, k = Z & 255;
  const h = (a: number, b: number, c: number) => PERM[PERM[PERM[(i + a) & 255] + ((j + b) & 255)] + ((k + c) & 255)];
  const a0 = lerp(h(0, 0, 0), h(1, 0, 0), u), a1 = lerp(h(0, 1, 0), h(1, 1, 0), u), b0 = lerp(h(0, 0, 1), h(1, 0, 1), u), b1 = lerp(h(0, 1, 1), h(1, 1, 1), u);
  return lerp(lerp(a0, a1, v), lerp(b0, b1, v), w) / 127.5 - 1;
}
const fbm = (x: number, y: number, z: number, o: number) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; z = z * 2.03 + 9.2; a *= 0.5; } return s; };
const ridge = (x: number, y: number, z: number, o: number) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(n3(x, y, z)) * 2); x = x * 2.1 + 5.3; y = y * 2.1 + 1.9; z = z * 2.1 + 7.7; a *= 0.5; } return s; };

/* ---------- the plan ---------- */
export const CASE = { x: 2.625, z: 1.775, r: 0.40, floor: -0.655 };
const LAND: [number, number][] = [[-9, -9], [-9, 2.2], [-3.4, 1.75], [-2.45, 1.45], [-1.95, 1.08], [-1.78, 0.66], [-1.38, 0.30], [-0.88, 0.04], [-0.36, -0.12], [0.10, -0.04], [0.40, 0.14], [0.52, 0.52], [0.70, 0.92], [0.98, 1.00], [1.20, 0.76], [1.26, 0.34], [1.48, -0.04], [1.92, -0.40], [2.32, -0.62], [3.2, -0.95], [5.5, -1.3], [9, -3.2], [9, -9]];
function coastExact(x: number, z: number) {                             // distance to the shore, positive on land
  let d = Infinity, inside = false;
  for (let i = 0, j = LAND.length - 1; i < LAND.length; j = i++) {
    const [ax, az] = LAND[i], [bx, bz] = LAND[j], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az, t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez));
    d = Math.min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2);
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? Math.sqrt(d) : -Math.sqrt(d);
}
/** Look a slow 2D function up from a fine grid; outside the grid, call it directly. */
function table(f: (x: number, z: number) => number, X = 3.1, Z = 2.3, h = 0.02) {
  const w = Math.ceil((2 * X) / h) + 2, d = Math.ceil((2 * Z) / h) + 2, a = new Float32Array(w * d); for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) a[j * w + i] = f(-X + i * h, -Z + j * h);
  return (x: number, z: number) => { const u = (x + X) / h, v = (z + Z) / h, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= d - 1) return f(x, z); const p = u - i, q = v - j, k = j * w + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + w] * (1 - p) + a[k + w + 1] * p) * q; };
}
const coast = table(coastExact);
const TOPS: [number, number, number][] = [[-2.4, 1.2, 0.15], [-2.35, 0.4, 0.24], [-1.7, 0.35, 0.15], [-1.0, -0.1, 0.11], [-0.4, -0.3, 0.15], [0.1, -0.3, 0.23], [-2.2, -0.5, 0.42], [-1.3, -0.7, 0.36], [-0.5, -0.9, 0.44], [0.2, -0.9, 0.52], [0.7, -0.35, 0.57], [1.0, 0.1, 0.52], [0.88, 0.5, 0.43], [0.85, 0.85, 0.31], [1.5, -0.4, 0.34], [2.2, -0.9, 0.26], [2.4, -1.5, 0.38], [-2.3, -1.5, 0.60], [-1.2, -1.5, 0.70], [0, -1.5, 0.76], [1.1, -1.4, 0.64]];
const topRaw = table((x, z) => { let s = 0, w = 0; for (const [a, b, h] of TOPS) { const k = 1 / ((x - a) ** 2 + (z - b) ** 2 + 0.012) ** 1.7; s += h * k; w += k; } return s / w; });
const inVillage = (x: number, z: number) => sm(2.3, 1.7, Math.abs(x + 0.55)) * sm(-1.65, -1.3, z) * sm(0.35, 0.05, z);
function topExact(x: number, z: number) {
  let h = topRaw(x, z) + fbm(x * 1.9, 3, z * 1.9, 3) * 0.05;
  const step = 0.062, q = h / step, f = q - Math.floor(q), t = (Math.floor(q) + sm(0.62, 0.90, f)) * step;       // terraces under the village
  h = lerp(h, t, inVillage(x, z) * 0.92) + fbm(x * 9, 1, z * 9, 3) * 0.010;
  const e = Math.min(CASE.x - Math.abs(x), CASE.z - z);                                                      // stay near the rim along the front and sides
  if (e > -0.2) h = lerp(Math.min(h, 0.17 + fbm(x * 5, 9, z * 5, 2) * 0.05), h, sm(0.02, 0.62, e));
  return h;
}
const top = table(topExact, 2.8, 1.95, 0.006);
const TUNNEL = [new V(1.62, 0.03, 0.78), new V(1.12, 0.03, 0.60), new V(0.86, 0.03, 0.50), new V(0.58, 0.03, 0.44), new V(0.10, 0.03, 0.40)];
const segd = (px: number, pz: number, a: THREE.Vector3, b: THREE.Vector3) => { const ex = b.x - a.x, ez = b.z - a.z, t = clamp(((px - a.x) * ex + (pz - a.z) * ez) / (ex * ex + ez * ez)); return Math.hypot(px - a.x - ex * t, pz - a.z - ez * t); };
function tunnel(x: number, y: number, z: number) {
  let d = Infinity; for (let i = 0; i < TUNNEL.length - 1; i++) d = Math.min(d, segd(x, z, TUNNEL[i], TUNNEL[i + 1]));
  const mouth = 0.022 * sm(0.18, 0.5, Math.abs(x - 0.86)), r = 0.142 + mouth;
  return Math.hypot(d / r, Math.max(0, y - 0.02) / (0.245 + mouth)) * r - r;                                  // a pointed, wave-cut arch
}
const ROCKS: [number, number, number, number][] = [[1.55, 1.12, 0.10, 0.055], [1.78, 0.98, 0.065, 0.03], [1.42, 1.28, 0.05, 0.012], [-1.45, 0.98, 0.085, 0.04], [-1.28, 0.80, 0.05, 0.015], [-1.62, 1.22, 0.06, 0.03], [2.25, -0.25, 0.10, 0.07], [2.42, -0.10, 0.06, 0.025], [0.32, 0.86, 0.055, 0.02], [0.40, 1.08, 0.085, 0.045], [1.75, 0.10, 0.06, 0.03]];
const seabed = (d: number) => -0.035 - 0.52 * (1 - Math.exp(d * 1.7));                                       // d < 0 out at sea
const beach = (x: number, z: number) => sm(0.62, 0.28, Math.hypot((x + 0.72) * 0.85, (z - 0.05) * 1.25));
const box = (x: number, z: number) => { const qx = Math.abs(x) - CASE.x + CASE.r, qz = Math.abs(z) - CASE.z + CASE.r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CASE.r; };

/* The height that belongs to the cliff's scan (512 x 512, one byte). The shader lays the same picture on at the same scale, so cracks and ledges sit where they are painted. */
const SCAN = new Uint8Array(readFileSync(new URL('./cliff-height.raw', import.meta.url))), CLIFF = 2.6;
const scan = (u: number, v: number) => { u = (u - Math.floor(u)) * 512; v = (1 - (v - Math.floor(v))) * 512; const i = u | 0, j = v | 0, p = u - i, q = v - j, g = (a: number, b: number) => SCAN[((b & 511) << 9) + (a & 511)]; return ((g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q) / 255; };
/** Broken stone: which block a point is in, and how near it is to the crack around that block. */
function blocks(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = 9, b = 9, id = 0, tilt = 0;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = X + i, q = Y + j, r = Z + k, h = PERM[PERM[PERM[p & 255] + (q & 255)] + (r & 255)], u = PERM[h + 17] / 255, v = PERM[h + 91] / 255, w = PERM[h + 163] / 255, d = Math.hypot(p + 0.1 + u * 0.8 - x, q + 0.1 + v * 0.8 - y, r + 0.1 + w * 0.8 - z); if (d < a) { b = a; a = d; id = PERM[h + 201] / 255; tilt = (u - 0.5) * (x - p - 0.1 - u * 0.8) + (v - 0.5) * (y - q - 0.1 - v * 0.8) + (w - 0.5) * (z - r - 0.1 - w * 0.8); } else if (d < b) b = d; }
  return { id, edge: b - a, tilt };
}
export function density(x: number, y: number, z: number, fine = true) {   // negative inside rock
  const c = coast(x, z), b = beach(x, z);
  const bx = x + n3(x * 2.1, y * 2.1, z * 2.1) * 0.05, bz = z + n3(x * 2.1 + 40, y * 2.1, z * 2.1) * 0.05;
  let cl = coast(bx, bz);
  // limestone: big buttresses, upright cracks, thin beds that stick out
  const near = cl < 0.5 ? 1 : 0;
  if (near) {
    cl += fbm(x * 4.2, y * 2.0, z * 4.2, 2) * 0.075;
    cl += (ridge(x * 7.5, y * 1.7, z * 7.5, 2) - 0.35) * 0.050;
    const bed = y * 17 + n3(x * 2.4, 5, z * 2.4) * 2.4; cl += (Math.abs(bed - Math.floor(bed) - 0.5) - 0.25) * 0.034 * (0.4 + 0.6 * n3(x * 5, y * 3, z * 5));
    const e = 0.03, sx = coast(bx + e, bz) - coast(bx - e, bz), sz = coast(bx, bz + e) - coast(bx, bz - e), gx = Math.abs(sx), gz = Math.abs(sz), w = gx ** 3 / (gx ** 3 + gz ** 3 + 1e-9);
    cl += ((w > 0.02 ? scan(z * CLIFF, y * CLIFF) * w : 0) + (w < 0.98 ? scan(x * CLIFF, y * CLIFF) * (1 - w) : 0) - 0.55) * 0.045;
    if (Math.abs(cl) < 0.22) {                                                                               // joints split the face into tall blocks, and those into smaller ones
      // a block is chosen by where it sits on the face, not by how deep the point is: otherwise a joint can run along the face and leave a flap of stone in front of a hollow
      const g = Math.hypot(sx, sz) + 1e-6, far = coast(bx, bz), u = x - (sx / g) * far, v = z - (sz / g) * far, q = n3(u * 6, y * 6, v * 6) * 0.22;
      const A = blocks(u * 8.5 + q + y * 1.1, y * 4.6 + q, v * 8.5 - q), B = blocks(u * 21 - q + y * 3, y * 13 + q, v * 21 + q);
      const arch = Math.abs(x - 0.86) < 0.7 && y < 0.6 ? sm(0.0, 0.16, tunnel(x, y, z)) : 1;                    // the arch stays whole: no block may hang loose in it
      cl += arch * ((A.id - 0.5) * 0.058 + A.tilt * 0.11 - 0.026 * (1 - sm(0, 0.16, A.edge))) + (0.45 + 0.55 * arch) * ((B.id - 0.5) * 0.026 + B.tilt * 0.045 - 0.009 * (1 - sm(0, 0.2, B.edge)));
    }
    if (fine) cl += fbm(x * 23, y * 15, z * 23, 2) * 0.012;
  }
  const lean = Math.max(0, y) * 0.16;
  let d = Math.max(y - top(x, z), (-cl + lean) * 0.8);
  d = Math.min(d, y - seabed(Math.min(c, 0)) - fbm(x * 6, 2, z * 6, 2) * 0.025);
  if (b > 0.001) { const s = 0.030 + clamp(c, -0.4, 0.12) * 0.30; d = Math.min(d, lerp(0.4, y - s, sm(0, 0.5, b))); }
  for (const [rx, rz, r, h] of ROCKS) { const q = Math.hypot(x - rx, (y + 0.03) * (r / (h + 0.05)), z - rz) - r; if (q < 0.12) d = Math.min(d, (q + fbm(x * 13, y * 9, z * 13, 3) * 0.055) * 0.7); }
  if (Math.abs(x - 0.86) < 1 && y < 0.5) d = Math.max(d, -(tunnel(x, y, z) + fbm(x * 9, y * 6, z * 9, 2) * 0.026 + (scan(x * CLIFF + z * CLIFF, y * CLIFF) - 0.5) * 0.030) * 0.8);
  d = Math.max(d, seabedFloor(y));
  return Math.max(d, box(x, z));
}
const seabedFloor = (y: number) => CASE.floor + 0.04 - y;

/* ---------- surface nets ---------- */
function mesh(h: number) {
  const x0 = -CASE.x - h * 2, y0 = CASE.floor - h, z0 = -CASE.z - h * 2, nx = Math.ceil((-2 * x0) / h) + 1, ny = Math.ceil((1.02 - y0) / h) + 1, nz = Math.ceil((-2 * z0) / h) + 1;
  const f = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = x0 + i * h, z = z0 + k * h, t = top(x, z), out = box(x, z), deep = coast(x, z) > 0.42 && out < -0.06; for (let j = 0; j < ny; j++) { const y = y0 + j * h; f[id(i, j, k)] = out > 0.05 ? out : y > t + 0.12 ? y - t : y > CASE.floor + 0.08 && deep && y < t - 0.10 ? -0.1 : density(x, y, z, false); } }
  log(`field ${nx}x${ny}x${nz}`);
  const vid = new Int32Array(f.length).fill(-1), P: number[] = [], I: number[] = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => f[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]); let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let n = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); n++; }
    vid[id(i, j, k)] = P.length / 3; P.push(x0 + (i + x / n) * h, y0 + (j + y / n) * h, z0 + (k + z / n) * h);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = f[id(i, j, k)] < 0, q = (p: number, r: number, s: number, t: number, flip: boolean) => { if (p < 0 || r < 0 || s < 0 || t < 0) return; if (flip) I.push(p, s, r, r, s, t); else I.push(p, r, s, r, t, s); };
    if (a !== f[id(i + 1, j, k)] < 0) q(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j - 1, k)], vid[id(i, j, k)], !a);
    if (a !== f[id(i, j + 1, k)] < 0) q(vid[id(i - 1, j, k - 1)], vid[id(i, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], a);
    if (a !== f[id(i, j, k + 1)] < 0) q(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i - 1, j, k)], vid[id(i, j, k)], !a);
  }
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}
const quick = process.argv.includes('--quick'), KEEP = process.env.ROCK, rock = new THREE.BufferGeometry();   // ROCK=file: keep the sculpted rock between runs while working on the town
if (KEEP && existsSync(KEEP)) { const d = readFileSync(KEEP), b = d.buffer.slice(d.byteOffset, d.byteOffset + d.length), n = new Uint32Array(b, 0, 1)[0]; rock.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, 4, n), 3)); rock.setIndex(new THREE.BufferAttribute(new Uint32Array(b, 4 + n * 4), 1)); }
else {
  const raw = mesh(quick ? 0.030 : 0.0105); log(`${raw.I.length / 3} raw triangles`);
  { // keep the land and the rocks that stand in the sea; crumbs cut loose by the noise would hang in the air
    const up = new Int32Array(raw.P.length / 3).map((_, i) => i), top_ = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; for (let i = 0; i < raw.I.length; i += 3) { const a = top_(raw.I[i]), b = top_(raw.I[i + 1]), d = top_(raw.I[i + 2]); up[b] = a; up[d] = a; }
    const low = new Map<number, number>(), n = new Map<number, number>(); for (let i = 0; i < up.length; i++) { const t = top_(i); low.set(t, Math.min(low.get(t) ?? 9, raw.P[i * 3 + 1])); n.set(t, (n.get(t) ?? 0) + 1); } const stays = (t: number) => low.get(t)! < -0.012 && n.get(t)! > 90; raw.I = raw.I.filter((_, i) => stays(top_(raw.I[i - (i % 3)]))); log(`${[...low.keys()].filter((t) => !stays(t)).length} loose crumbs removed`);
  } await MeshoptSimplifier.ready;
  // what the camera comes close to keeps its detail, the back and the sea bed give theirs up
  // the camera passes close to the rock on its way in, so that stretch keeps three times the detail; the two parts share a locked seam
  const PATH = [[2.02, 0.49, 2.35], [1.73, 0.26, 1.44], [1.43, 0.14, 0.87], [1.17, 0.11, 0.65], [0.93, 0.10, 0.54], [0.68, 0.10, 0.46], [0.47, 0.10, 0.44], [0.21, 0.10, 0.48]].map((p) => new V(p[0], p[1], p[2])), leg = new THREE.Line3(), cp = new V(), here = new V();
  const nearCam = (i: number) => { here.fromArray(raw.P, raw.I[i] * 3); for (let k = 1; k < PATH.length; k++) if (leg.set(PATH[k - 1], PATH[k]).closestPointToPoint(here, true, cp).distanceTo(here) < 0.24) return true; return false; };
  const close: number[] = [], wide: number[] = []; for (let i = 0; i < raw.I.length; i += 3) (nearCam(i) ? close : wide).push(raw.I[i], raw.I[i + 1], raw.I[i + 2]);
  const cut = (I: number[], share: number, err: number) => MeshoptSimplifier.simplify(new Uint32Array(I), raw.P, 3, Math.round(share / 3) * 3, err, ['LockBorder'])[0], k1 = cut(close, close.length * (quick ? 0.4 : 0.95), 0.0003), k2 = cut(wide, (quick ? 60000 : 235000) * 3 - k1.length, 0.0026), keep = new Uint32Array(k1.length + k2.length); keep.set(k1); keep.set(k2, k1.length); log(`rock near the camera ${k1.length / 3} of ${close.length / 3}, the rest ${k2.length / 3}`);
  const map = new Map<number, number>(), p: number[] = [], ix: number[] = []; for (const v of keep) { let n = map.get(v); if (n === undefined) { n = p.length / 3; map.set(v, n); p.push(raw.P[v * 3], raw.P[v * 3 + 1], raw.P[v * 3 + 2]); } ix.push(n); } rock.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rock.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
  if (KEEP) writeFileSync(KEEP, Buffer.concat([Buffer.from(new Uint32Array([p.length]).buffer), Buffer.from(new Float32Array(p).buffer), Buffer.from(new Uint32Array(ix).buffer)]));
}
{ const p = rock.attributes.position, n = new Float32Array(p.count * 3), e = 0.0055; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = new V(density(x + e, y, z) - density(x - e, y, z), density(x, y + e, z) - density(x, y - e, z), density(x, y, z + e) - density(x, y, z - e)).normalize(); n.set([v.x, v.y, v.z], i * 3); } rock.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
if (process.argv.includes("--rock")) process.exit(0);
log(`rock ${rock.index!.count / 3} triangles, ${rock.attributes.position.count} points`);
const rockTree = new MeshBVH(rock.clone()), rayDown = new THREE.Ray(new V(), new V(0, -1, 0));
/** The real ground under a point, from the finished mesh. */
const ground = (x: number, z: number) => { rayDown.origin.set(x, 2, z); const h = rockTree.raycastFirst(rayDown, THREE.DoubleSide); return h ? { y: h.point.y, n: h.face!.normal } : { y: -1, n: new V(0, 1, 0) }; };

/* ---------- buildings ---------- */
type Tag = { tint: number; phase: number };
const parts: Part[] = [];
function add(mat: string, g: THREE.BufferGeometry, m: THREE.Matrix4, t: Tag) {
  const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m); q.computeVertexNormals();
  const n = q.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([1, t.tint, t.phase], i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
  q.setIndex(Array.from({ length: n }, (_, i) => i)); parts.push({ mat, geo: q });
}
/** A box standing on y = 0 whose texture keeps its real size on every side. */
function block(w: number, h: number, d: number, x = 0, y = 0, z = 0, uvs = 1, taper = 0) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { if (taper && p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (1 - taper), p.getY(i), p.getZ(i) * (1 - taper)); const ax = Math.abs(n.getX(i)) > 0.5, ay = Math.abs(n.getY(i)) > 0.5; u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) * uvs + (ax ? 0.37 : 0), (ay ? p.getZ(i) : p.getY(i)) * uvs); }
  return g.translate(x, y + h / 2, z);
}
const poly = (v: number[], uv: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
const R = random(20261), built = village({ ground, coast, hill: topRaw, random: random(+(process.env.SEED ?? 77)) }), { CHURCH, VILLA, phaseAt, lots } = built;
for (const q of built.parts) parts.push(q);
const town = mergeParts(parts); parts.length = 0; log(`${lots.length} plots; ${[...town].map(([k, g]) => `${k} ${(g.index!.count / 3000).toFixed(1)}k`).join(', ')}; ${built.greens.length} pots, vines and garden plants`);

/* ---------- plants: cards that carry a photographed or drawn sprig, set around the shape of the tree ---------- */
type Card = { p: THREE.Vector3; n: THREE.Vector3; w: number; h: number; cell: number; shade: number; upright?: boolean };
function cards(list: Card[], seed: number, heart = new V(0, 0, 0)): THREE.BufferGeometry {
  const r = random(seed), pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], ix: number[] = [];
  for (const { p, n, w, h, cell, shade, upright } of list) {
    const f = n.clone().add(new V(r() - 0.5, (r() - 0.5) * (upright ? 0.3 : 1), r() - 0.5).multiplyScalar(upright ? 0.5 : 1.1)).normalize(), a = new V(0, 1, 0).cross(f).normalize(), b = f.clone().cross(a); if (!upright) { const t = r() * 6.283, x = a.clone(); a.multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); b.multiplyScalar(Math.cos(t)).addScaledVector(x, -Math.sin(t)); }
    const o = pos.length / 3, u0 = (cell % 4) / 4, v0 = cell < 4 ? 0.5 : 0, flip = r() < 0.5;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = p.clone().addScaledVector(a, (i - 0.5) * w).addScaledVector(b, (j - 0.5) * h); pos.push(q.x, q.y, q.z); const k = q.clone().sub(heart).normalize().multiplyScalar(0.75).add(n).normalize(); nor.push(k.x, k.y, k.z); col.push(shade, 0, 0); uv.push(u0 + (flip ? 1 - i : i) * 0.25, v0 + j * 0.5); }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
const solid = (g: THREE.BufferGeometry, shade: number, cell = -1) => { const q = g.toNonIndexed(), n = q.attributes.position.count, c = new Float32Array(n * 3), u = q.attributes.uv; for (let i = 0; i < n; i++) { c[i * 3] = shade; if (cell >= 0) u.setXY(i, (cell % 4) / 4 + 0.10 + u.getX(i) * 0.05, (cell < 4 ? 0.5 : 0) + 0.20 + u.getY(i) * 0.10); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.setIndex(Array.from({ length: n }, (_, i) => i)); return q; };
/** Points spread evenly over an ellipsoid. */
const shell = (c: number[], rx: number, ry: number, n: number, r: () => number, low = -0.55) => Array.from({ length: n }, (_, i) => { const y = lerp(low, 1, (i + 0.5) / n), a = i * 2.39996 + r(), k = Math.sqrt(1 - y * y), q = new V(Math.cos(a) * k, y, Math.sin(a) * k); return { p: new V(c[0] + q.x * rx, c[1] + q.y * ry, c[2] + q.z * rx), n: new V(q.x / rx, q.y / ry, q.z / rx).normalize(), y }; });
const crown = (blobs: number[][], per: number, size: number, cells: number[], seed: number, mid: V3) => { const r = random(seed), out: Card[] = []; for (const [x, y, z, rx, ry] of blobs) for (const k of [1, 0.55]) for (const q of shell([x, y, z], rx * k, ry * k, Math.round(per * (k < 1 ? 0.35 : 1)), r)) out.push({ p: q.p, n: q.n, w: size * (0.8 + r() * 0.45), h: size * (0.8 + r() * 0.45), cell: cells[(r() * cells.length) | 0], shade: (k < 1 ? 0.35 : 0.52 + 0.48 * sm(-0.5, 0.7, q.y)) * (0.70 + 0.30 * r()) }); return cards(out, seed + 1, mid); };
type V3 = THREE.Vector3;
const bark = (r0: number, r1: number, h: number, x: number, y: number, z: number, lean = 0) => ({ mat: 'Bark', geo: solid(new THREE.CylinderGeometry(r1, r0, h, 7).rotateZ(lean).translate(x, y, z), 0.8) });
const plants: Record<string, Part[]> = {
  CYPRESS: (() => { const r = random(5), out: Card[] = []; for (let i = 0; i < 96; i++) { const t = (i + r()) / 96, a = i * 2.39996, w = 0.105 * Math.sin(Math.min(1, t * 1.02 + 0.16) * Math.PI) ** 0.75 * (0.62 + 0.62 * r()), s = lerp(0.18, 0.10, t) * (0.8 + 0.4 * r()); out.push({ p: new V(Math.cos(a) * w, 0.10 + t * 0.80, Math.sin(a) * w), n: new V(Math.cos(a), 0.30, Math.sin(a)).normalize(), w: s, h: s * 1.45, cell: 5, shade: 0.68 + 0.32 * r(), upright: true }); } const c = cards(out, 9, new V(0, 0.4, 0)); return [{ mat: 'Leaf', geo: c }, { mat: 'Leaf', geo: solid(new THREE.LatheGeometry([[0.001, 0.03], [0.07, 0.10], [0.085, 0.30], [0.068, 0.56], [0.034, 0.80], [0.001, 0.92]].map(([p, q]) => new THREE.Vector2(p, q)), 10), 0.34, 5) }, bark(0.02, 0.014, 0.14, 0, 0.02, 0)]; })(),
  PINE: [{ mat: 'Leaf', geo: crown([[0, 0.82, 0, 0.30, 0.10], [0.25, 0.75, 0.08, 0.22, 0.09], [-0.24, 0.76, 0.10, 0.23, 0.09], [0.03, 0.75, -0.25, 0.22, 0.09], [0.06, 0.78, 0.25, 0.21, 0.08], [-0.17, 0.77, -0.17, 0.19, 0.08]], 34, 0.19, [4], 31, new V(0, 0.5, 0)) }, bark(0.038, 0.022, 0.74, 0, 0.35, 0), bark(0.018, 0.010, 0.34, 0.12, 0.60, 0.05, -0.7), bark(0.018, 0.010, 0.34, -0.12, 0.60, 0.05, 0.7)],
  OLIVE: [{ mat: 'Leaf', geo: crown([[0, 0.64, 0, 0.27, 0.23], [0.22, 0.52, 0.10, 0.19, 0.17], [-0.21, 0.54, -0.04, 0.20, 0.18], [0.02, 0.50, 0.20, 0.19, 0.17]], 34, 0.21, [0, 1], 43, new V(0, 0.42, 0)) }, bark(0.055, 0.032, 0.36, 0, 0.16, 0), bark(0.03, 0.016, 0.3, 0.08, 0.40, 0.03, -0.5), bark(0.03, 0.016, 0.3, -0.08, 0.40, 0, 0.5)],
  SHRUB: [{ mat: 'Leaf', geo: crown([[0, 0.12, 0, 0.36, 0.30], [0.26, 0.05, 0.14, 0.22, 0.18]], 18, 0.36, [2, 3, 0, 2], 57, new V(0, -0.15, 0)) }],
  VINE: [{ mat: 'Leaf', geo: crown([[0, 0, 0, 0.30, 0.22]], 7, 0.62, [6, 6, 1], 61, new V(0, -0.3, -0.2)) }],
  BLOOM: [{ mat: 'Leaf', geo: crown([[0, 0.06, 0, 0.30, 0.25]], 8, 0.58, [7, 7, 7, 6], 67, new V(0, -0.3, -0.2)) }],
};
const grow: Record<string, number[][]> = { CYPRESS: [], PINE: [], OLIVE: [], SHRUB: [], VINE: [], BLOOM: [] };
const clear = (x: number, z: number, r: number) => !lots.some((h) => { const dx = x - h.x, dz = z - h.z, u = Math.abs(Math.cos(h.a) * dx - Math.sin(h.a) * dz), v = Math.sin(h.a) * dx + Math.cos(h.a) * dz; return u < h.w * M * 0.5 + r && v > -h.d * M * 0.5 - r && v < h.d * M * 0.5 + 3 * M + r; });
for (const g of built.greens) grow[g.kind].push([g.x, g.y, g.z, g.s, g.turn, g.tint, g.phase].map((v) => +v.toFixed(4)));
void VILLA; void CHURCH;
const plant = (kind: string, x: number, z: number, s: number, tint = R(), sink = 0) => { const g = ground(x, z); if (g.y < 0.045 || box(x, z) > -0.07) return false; grow[kind].push([x, g.y - sink * s, z, s, R() * 6.283, tint, clamp(phaseAt(x, z) + 0.12)].map((v) => +v.toFixed(4))); return true; };
{ // cypresses in groups, as people plant them
  for (const [cx, cz, n, sp] of [[-1.46, -0.10, 4, 0.10], [-0.62, -0.32, 3, 0.07], [0.36, -0.30, 4, 0.09], [1.02, -0.30, 4, 0.10], [0.48, -0.52, 3, 0.08], [-1.95, -0.28, 5, 0.14], [-1.12, -0.58, 3, 0.08], [-0.2, -0.80, 4, 0.10], [-2.2, 0.42, 3, 0.10], [0.75, -0.85, 4, 0.13], [-1.6, -0.98, 5, 0.16], [-0.75, -1.3, 5, 0.16], [0.4, -1.36, 5, 0.16], [1.45, -0.75, 4, 0.12], [-2.3, -1.1, 4, 0.16]] as number[][]) { let k = 0, tries = 0; while (k < n && tries++ < 60) { const x = cx + (R() - 0.5) * sp * 2.4, z = cz + (R() - 0.5) * sp * 1.6; if (!clear(x, z, 0.014) || ground(x, z).n.y < 0.6) continue; if (plant('CYPRESS', x, z, 0.125 + R() * 0.085)) k++; } }
  let c = 0, tries = 0; while (c < 30 && tries++ < 2000) { const x = lerp(-2.5, 1.9, R()), z = lerp(-1.6, 1.2, R()), g = ground(x, z); if (coast(x, z) < 0.09 || g.n.y < 0.75 || !clear(x, z, 0.05) || Math.hypot(x - CHURCH.x, z - CHURCH.z) < 0.30 || grow.PINE.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.2)) continue; if (plant('PINE', x, z, 0.11 + R() * 0.06)) c++; }
  c = tries = 0; while (c < 210 && tries++ < 9000) { const x = lerp(-2.55, 2.5, R()), z = lerp(-1.65, 1.4, R()), g = ground(x, z); if (coast(x, z) < 0.05 || g.n.y < 0.7 || !clear(x, z, 0.022) || grow.OLIVE.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.055)) continue; if (plant('OLIVE', x, z, 0.048 + R() * 0.036)) c++; }
  c = tries = 0; const N = 2300; while (c < N && tries++ < 90000) { const x = lerp(-2.6, 2.6, R()), z = lerp(-1.72, 1.6, R()), co = coast(x, z), g = ground(x, z); if (co < -0.05 || g.y < 0.055) continue; const steep = g.n.y < 0.55, rim = !steep && co > 0.01 && co < 0.13 && g.y > 0.1; if (steep && (g.n.y < 0.2 || R() < 0.6)) continue; if (n3(x * 3.1, 4, z * 3.1) + n3(x * 9, 8, z * 9) * 0.5 < (steep ? 0.0 : rim ? -0.9 : -0.42)) continue; if (!clear(x, z, 0.010)) continue; const flower = !steep && !rim && inVillage(x, z) > 0.5 && R() < 0.09; if (plant(flower ? 'BLOOM' : 'SHRUB', x, z, (steep ? 0.020 : rim ? 0.030 : 0.022) + R() ** 2 * (flower ? 0.012 : 0.040), R(), 0.02)) c++; }
  log(Object.entries(grow).map(([k, v]) => `${v.length} ${k.toLowerCase()}`).join(', '));
}

/* ---------- a small sailing boat ---------- */
const boat: Part[] = []; {
  const pos: number[] = [], ix: number[] = [], nS = 16, nR = 10; for (let i = 0; i <= nS; i++) { const t = i / nS, w = 1.55 * Math.sin(Math.min(1, t * 1.22) * Math.PI * 0.5) ** 0.7 * (1 - 0.95 * Math.max(0, t - 0.45) ** 1.5 / 0.55 ** 1.5), dk = 1.0 + 0.5 * t * t; for (let j = 0; j <= nR; j++) { const a = (j / nR) * Math.PI; pos.push(-Math.cos(a) * w * (0.7 + 0.3 * Math.sin(a) ** 0.3) * M, (dk - Math.sin(a) ** 0.8 * (dk + 0.5)) * M, (-5 + t * 10.6) * M); } }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nR; j++) { const a = i * (nR + 1) + j, b = a + nR + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const hull = new THREE.BufferGeometry(); hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hull.setIndex(ix); hull.computeVertexNormals();
  const T: Tag = { tint: 0.5, phase: 0 }, I4 = new THREE.Matrix4(), keep = parts.length; add('Hull', hull, I4, T);
  const dk: number[] = []; for (let i = 0; i < nS; i++) { const a = i * (nR + 1), p = (k: number) => pos.slice(k * 3, k * 3 + 3); const [l0, r0, l1, r1] = [p(a), p(a + nR), p(a + nR + 1), p(a + 2 * nR + 1)]; for (const q of [l0, r0, l1, r1]) q[1] -= 0.12 * M; dk.push(...l0, ...l1, ...r0, ...r0, ...l1, ...r1); } add('Wood', poly(dk, new Array((dk.length / 3) * 2).fill(0)), I4, T);
  add('Hull', block(1.7 * M, 0.75 * M, 3.4 * M, 0, 0.95 * M, 0.4 * M, 1, 0.12), I4, T); add('Glass', block(1.74 * M, 0.26 * M, 2.4 * M, 0, 1.2 * M, 0.4 * M), I4, T);
  add('Trim', new THREE.CylinderGeometry(0.05 * M, 0.07 * M, 13 * M, 6).translate(0, 7.4 * M, 1.4 * M), I4, T); add('Trim', new THREE.CylinderGeometry(0.05 * M, 0.05 * M, 4.8 * M, 5).rotateX(Math.PI / 2).translate(0, 2.6 * M, -1.0 * M), I4, T);
  const sail = (p: THREE.Vector3[], bow: number) => { const n = 8, v: number[] = []; const at = (a: number, b: number) => { const q = p[0].clone().multiplyScalar(1 - a - b).addScaledVector(p[1], a).addScaledVector(p[2], b); q.x += bow * M * 4 * (a * (1 - a - b) + b * (1 - a - b) * 0.8 + a * b * 0.6); return q.toArray(); }; for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { v.push(...at(i / n, j / n), ...at((i + 1) / n, j / n), ...at(i / n, (j + 1) / n)); if (j < n - i - 1) v.push(...at((i + 1) / n, j / n), ...at((i + 1) / n, (j + 1) / n), ...at(i / n, (j + 1) / n)); } return poly(v, new Array((v.length / 3) * 2).fill(0)); };
  add('Sail', sail([new V(0, 2.8 * M, 1.3 * M), new V(0, 2.8 * M, -3.3 * M), new V(0, 13.4 * M, 1.3 * M)], 0.62), I4, T); add('Sail', sail([new V(0, 1.7 * M, 5.2 * M), new V(0, 2.0 * M, 1.7 * M), new V(0, 12.2 * M, 1.5 * M)], 0.5), I4, T);
  boat.push(...parts.splice(keep));
}

/* ---------- light that reaches each corner: how much sky it sees, and the sun that bounces to it off the stone around ---------- */
{
  const ALB: Record<string, number[]> = { Rock: [0.52, 0.42, 0.31], Masonry: [0.60, 0.48, 0.33], Trim: [0.60, 0.50, 0.37], Roof: [0.42, 0.19, 0.10], Glass: [0.05, 0.05, 0.05], Wood: [0.2, 0.13, 0.08], Shutter: [0.2, 0.22, 0.2] };
  const all: [string, THREE.BufferGeometry][] = [['Rock', rock], ...town], n = all.reduce((a, [, g]) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), ix: number[] = [], alb: number[][] = []; let o = 0;
  for (const [k, g] of all) { pos.set(g.attributes.position.array as Float32Array, o * 3); if (k === 'Rail') { o += g.attributes.position.count; continue; } for (let i = 0; i < g.index!.count; i++) ix.push(g.index!.getX(i) + o); o += g.attributes.position.count; }
  let e = 0; const from: number[] = []; for (const [k, g] of all) { from.push(e); e += g.attributes.position.count; alb.push(ALB[k] ?? [0.4, 0.33, 0.25]); } const which = (v: number) => { let i = from.length - 1; while (from[i] > v) i--; return alb[i]; };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); const bvh = new MeshBVH(g), index = g.index!, ray = new THREE.Ray(), sunRay = new THREE.Ray(new V(), SUN), rays = quick ? 14 : 56, r = random(77), dirs = Array.from({ length: rays }, (_, i) => { const u = (i + 0.5) / rays, a = i * 2.39996; return [Math.sqrt(u) * Math.cos(a), Math.sqrt(1 - u), Math.sqrt(u) * Math.sin(a)]; });
  const N = new V(), A = new V(), B = new V(), seen = new Map<string, number[]>();
  for (const [name, q] of all) { const p = q.attributes.position, nn = q.attributes.normal, isRock = name === 'Rock', out = isRock ? new Float32Array(p.count * 3) : (q.attributes.color.array as Float32Array), bo = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const key = isRock ? '' : `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)},${nn.getX(i).toFixed(1)},${nn.getY(i).toFixed(1)},${nn.getZ(i).toFixed(1)}`; let got = isRock ? undefined : seen.get(key);
      if (!got) { N.fromBufferAttribute(nn, i).normalize(); A.set(Math.abs(N.y) < 0.9 ? 0 : 1, Math.abs(N.y) < 0.9 ? 1 : 0, 0).cross(N).normalize(); B.crossVectors(N, A); const spin = r() * 6.283, cs = Math.cos(spin), sn = Math.sin(spin); let open = 0, R_ = 0, G_ = 0, B_ = 0;
        for (const [dx, dy, dz] of dirs) { const x = dx * cs - dz * sn, z = dx * sn + dz * cs; ray.direction.copy(A).multiplyScalar(x).addScaledVector(N, dy).addScaledVector(B, z); ray.origin.fromBufferAttribute(p, i).addScaledVector(N, isRock ? 0.0012 : 0.0040); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, 1.6); open += h ? 0.70 * sm(0.03, 0.55, h.distance) : ray.direction.y > -0.05 ? 1 : 0.55;
          if (h) { const f = h.face!.normal, c = (f.dot(ray.direction) > 0 ? -1 : 1) * f.dot(SUN); if (c > 0.02) { sunRay.origin.copy(h.point).addScaledVector(ray.direction, -0.0012); if (!bvh.raycastFirst(sunRay, THREE.DoubleSide, 0.0004, 4)) { const k = which(index.getX(h.faceIndex! * 3)); R_ += c * k[0]; G_ += c * k[1]; B_ += c * k[2]; } } } }
        got = [open / rays, R_ / rays, G_ / rays, B_ / rays]; if (!isRock) seen.set(key, got); }
      out[i * 3] = got[0]; if (isRock) { out[i * 3 + 1] = 0.5; out[i * 3 + 2] = 0; } bo.set([got[1], got[2], got[3]], i * 3); }
    q.setAttribute('color', new THREE.BufferAttribute(out, 3)); q.setAttribute('bounce', new THREE.BufferAttribute(bo, 3)); }
  rock.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rock.attributes.position.count * 2), 2)); log('light baked');
}

/* ---------- sea depth, read from the finished rock; the deep part is smoothed so its edge never draws a line ---------- */
const DW = 256, DH = 176, depth = new Uint8Array(DW * DH); for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) { const x = ((i + 0.5) / DW * 2 - 1) * 2.75, z = ((j + 0.5) / DH * 2 - 1) * 1.89; let y = 0.012; const cx = clamp(x, -CASE.x + 0.03, CASE.x - 0.03), cz = clamp(z, -CASE.z + 0.03, CASE.z - 0.03); while (y > -0.56 && density(cx, y, cz, false) > 0) y -= 0.008; depth[j * DW + i] = Math.round(clamp(-y / 0.56) * 255); }
for (let pass = 0; pass < 3; pass++) { const d = Float32Array.from(depth), K = 4; for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) { let s = 0, n = 0; for (let b = -K; b <= K; b++) for (let a = -K; a <= K; a++) if (i + a >= 0 && i + a < DW && j + b >= 0 && j + b < DH) { s += d[(j + b) * DW + i + a]; n++; } const o = d[j * DW + i]; depth[j * DW + i] = Math.round(lerp(o, s / n, sm(4, 40, o))); } }

/* ---------- the land beyond the suitcase, only seen once we are inside ---------- */
export const far = (() => {
  const na = quick ? 260 : 460, nr = quick ? 90 : 130, pos: number[] = [], ix: number[] = [];
  const height = (x: number, z: number) => {
    const c = coast(x + n3(x * 0.7, 1, z * 0.7) * 0.3, z + n3(x * 0.7, 7, z * 0.7) * 0.3) + fbm(x * 1.6, 2, z * 1.6, 3) * 0.12, r = Math.hypot(x, z); if (c < 0) return -0.12 - 0.1 * clamp(-c);
    // ranges behind each other: the crest lines wander, spurs and gullies run down from them
    const wx = x + fbm(x * 0.22, 11, z * 0.22, 3) * 2.4, wz = z + fbm(x * 0.22, 19, z * 0.22, 3) * 2.4, spur = ridge(wx * 0.42, 3, wz * 0.42, 5), big = 0.5 + 0.5 * n3(wx * 0.13 + 3, 3, wz * 0.13);
    const hill = sm(0.3, 6, c) * (1.3 + 3.6 * big * sm(2, 11, r) + 1.5 * (spur - 0.2) * sm(1, 6, c) + 0.35 * ridge(wx * 1.5, 6, wz * 1.5, 4)) * (0.45 + 0.55 * sm(3, 15, r));
    return sm(0, 0.10, c) * (0.16 + 0.10 * fbm(x * 2, 5, z * 2, 3)) + 0.40 * sm(0.25, 2.2, c) + Math.max(0, hill) + ridge(x * 1.1, 8, z * 1.1, 4) * 0.13 * sm(0.4, 2.5, c);
  };
  for (let k = 0; k <= nr; k++) for (let i = 0; i < na; i++) { const a = (i / na) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a); let e = 0; { let lo = 0, hi = 4; for (let q = 0; q < 18; q++) { const m = (lo + hi) / 2; if (box(cx * m, cz * m) < -0.035) lo = m; else hi = m; } e = lo; } const t = k / nr, r = e + (t * 1.6 + t ** 2.6 * 30), x = cx * r, z = cz * r; let y = height(x, z); if (k < 8) { const g = density(cx * (e - 0.03), 0.02, cz * (e - 0.03), false) < 0 ? ground(cx * (e - 0.03), cz * (e - 0.03)).y - 0.012 : -0.14; y = lerp(g, y, sm(0, 8, k)); } pos.push(x, y, z); }
  for (let k = 0; k < nr; k++) for (let i = 0; i < na; i++) { const a = k * na + i, b = k * na + ((i + 1) % na), c = a + na, d = b + na; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -0.05) continue; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = pos.length / 3, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([0.9, 0.5, 0], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g;
})();

const M0 = { color: [1, 1, 1] as [number, number, number], metal: 0, rough: 0.9 }, names = ['Rock', 'Far', 'Masonry', 'Roof', 'Trim', 'Glass', 'Shutter', 'Wood', 'Bell', 'Clay', 'Cloth', 'Rail', 'Boat', 'Leaf', 'Bark', 'Hull', 'Sail'];
const root: Branch = { name: 'COAST_ROOT', kids: [{ name: 'ROCK', parts: [{ mat: 'Rock', geo: rock }] }, { name: 'VILLAGE', parts: [...town].map(([mat, geo]) => ({ mat, geo })) }, { name: 'BEYOND', parts: [{ mat: 'Far', geo: far }] }, { name: 'BOAT', parts: boat }, ...Object.entries(plants).map(([name, p]) => ({ name, parts: p.map((q) => { for (const k of Object.keys(q.geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.geo.deleteAttribute(k); return q; }) }))] };
await writeGLB(OUT + 'coast.glb', root, Object.fromEntries(names.map((n) => [n, M0])));
writeFileSync(OUT + 'coast.json', JSON.stringify({ depth: { w: DW, h: DH, x: 2.75, z: 1.89, max: 0.56, data: Buffer.from(depth).toString('base64') }, grow }));
log('done');
