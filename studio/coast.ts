/* Sculpts the Mediterranean coast that lives in the suitcase.
   npx tsx studio/coast.ts  ->  public/models/coast.glb and coast.json

   Units: 1 = 10 cm in the suitcase = about 83 m of real coast. y = 0 is the sea. +z faces the viewer.
   The rock is a density field (so it can overhang and be tunnelled through), meshed with surface nets. */
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import { mergeParts, writeGLB, type Branch, type Part } from './glb.ts';

const OUT = process.env.OUT ?? 'public/models/';
const plain = !process.argv.includes('--lush');               // denser plants cost frame rate for little gain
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
const ROCKS: [number, number, number, number][] = [[1.55, 1.12, 0.10, 0.055], [1.78, 0.98, 0.065, 0.03], [1.42, 1.28, 0.05, 0.012], [-1.45, 0.98, 0.085, 0.04], [-1.28, 0.80, 0.05, 0.015], [-1.62, 1.22, 0.06, 0.03], [2.25, -0.25, 0.10, 0.07], [2.42, -0.10, 0.06, 0.025], [0.32, 0.86, 0.055, 0.02], [0.40, 1.08, 0.085, 0.045], [0.05, 0.16, 0.045, 0.015], [1.75, 0.10, 0.06, 0.03]];
const seabed = (d: number) => -0.035 - 0.52 * (1 - Math.exp(d * 1.7));                                       // d < 0 out at sea
const beach = (x: number, z: number) => sm(0.62, 0.28, Math.hypot((x + 0.72) * 0.85, (z - 0.05) * 1.25));
const box = (x: number, z: number) => { const qx = Math.abs(x) - CASE.x + CASE.r, qz = Math.abs(z) - CASE.z + CASE.r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CASE.r; };

export function density(x: number, y: number, z: number, fine = true) {   // negative inside rock
  const c = coast(x, z), b = beach(x, z);
  const bx = x + n3(x * 2.1, y * 2.1, z * 2.1) * 0.05, bz = z + n3(x * 2.1 + 40, y * 2.1, z * 2.1) * 0.05;
  let cl = coast(bx, bz);
  // limestone: big buttresses, upright cracks, thin beds that stick out
  const near = cl < 0.5 ? 1 : 0;
  if (near) {
    cl += fbm(x * 4.2, y * 2.0, z * 4.2, 3) * 0.105;
    cl += (ridge(x * 7.5, y * 1.7, z * 7.5, 2) - 0.35) * 0.050;
    const bed = y * 17 + n3(x * 2.4, 5, z * 2.4) * 2.4; cl += (Math.abs(bed - Math.floor(bed) - 0.5) - 0.25) * 0.034 * (0.4 + 0.6 * n3(x * 5, y * 3, z * 5));
    if (fine) cl += fbm(x * 19, y * 12, z * 19, 3) * 0.022;
  }
  const lean = Math.max(0, y) * 0.16;
  let d = Math.max(y - top(x, z), (-cl + lean) * 0.8);
  d = Math.min(d, y - seabed(Math.min(c, 0)) - fbm(x * 6, 2, z * 6, 2) * 0.025);
  if (b > 0.001) { const s = 0.030 + clamp(c, -0.4, 0.12) * 0.30; d = Math.min(d, lerp(0.4, y - s, sm(0, 0.5, b))); }
  for (const [rx, rz, r, h] of ROCKS) { const q = Math.hypot(x - rx, (y + 0.03) * (r / (h + 0.05)), z - rz) - r; if (q < 0.12) d = Math.min(d, (q + fbm(x * 13, y * 9, z * 13, 3) * 0.055) * 0.7); }
  if (Math.abs(x - 0.86) < 1 && y < 0.5) d = Math.max(d, -(tunnel(x, y, z) + fbm(x * 11, y * 7, z * 11, 3) * 0.045) * 0.8);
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
const quick = process.argv.includes('--quick'), raw = mesh(quick ? 0.032 : 0.0185); log(`${raw.I.length / 3} raw triangles`);
await MeshoptSimplifier.ready;
const target = (quick ? 60000 : 125000) * 3, [keep] = MeshoptSimplifier.simplify(raw.I, raw.P, 3, target, 0.0035, []);
const rock = new THREE.BufferGeometry(); { const map = new Map<number, number>(), p: number[] = [], ix: number[] = []; for (const v of keep) { let n = map.get(v); if (n === undefined) { n = p.length / 3; map.set(v, n); p.push(raw.P[v * 3], raw.P[v * 3 + 1], raw.P[v * 3 + 2]); } ix.push(n); } rock.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rock.setIndex(ix); }
{ const p = rock.attributes.position, n = new Float32Array(p.count * 3), e = 0.007; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = new V(density(x + e, y, z) - density(x - e, y, z), density(x, y + e, z) - density(x, y - e, z), density(x, y, z + e) - density(x, y, z - e)).normalize(); n.set([v.x, v.y, v.z], i * 3); } rock.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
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
const M = 0.012;                                                          // one real metre
const poly = (v: number[], uv: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
function slope(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, k: number) {   // eave a-b, ridge d-c
  const along = b.clone().sub(a).normalize(), up = new V().crossVectors(along, new V().crossVectors(along, d.clone().sub(a))).normalize().negate(), uv = (p: THREE.Vector3) => { const q = p.clone().sub(a); return [q.dot(along) * k, q.dot(up) * k]; };
  const tri = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3) => ({ v: [...p.toArray(), ...q.toArray(), ...r.toArray()], u: [...uv(p), ...uv(q), ...uv(r)] });
  const s = [tri(a, b, c), tri(a, c, d)]; return poly(s.flatMap((t) => t.v), s.flatMap((t) => t.u));
}
const RUV = 1 / (3.4 * M), WUV = 1 / (5.2 * M);
function roof(w: number, d: number, y: number, rise: number, hip: boolean, m: THREE.Matrix4, t: Tag) {
  const o = 0.55 * M, W = w / 2 + o, D = d / 2 + o, th = 0.28 * M, r = hip ? W - D * 0.92 : W, drop = rise * (o / (d / 2)), y0 = y - drop + 0.1 * M, y1 = y + rise + 0.1 * M;
  const A = new V(-W, y0, D), B = new V(W, y0, D), C = new V(W, y0, -D), E = new V(-W, y0, -D), P = new V(-r, y1, 0), Q = new V(r, y1, 0);
  add('Roof', slope(A, B, Q, P, RUV), m, t); add('Roof', slope(C, E, P, Q, RUV), m, t);
  if (hip) { add('Roof', slope(B, C, Q, Q, RUV), m, t); add('Roof', slope(E, A, P, P, RUV), m, t); }
  else for (const s of [-1, 1]) { const x = (s * w) / 2, f = [x, y, d / 2, x, y, -d / 2, x, y + rise * 0.99, 0], g = s > 0 ? f : [f[3], f[4], f[5], f[0], f[1], f[2], f[6], f[7], f[8]]; add('Masonry', poly(g, [0, 0, d * WUV, 0, (d / 2) * WUV, rise * WUV]), m, t); }
  // the eave's edge, the underside and the ridge tiles
  add('Trim', block(W * 2, th, 0.05 * M + th, 0, y0 - th, D - th / 2, WUV), m, t); add('Trim', block(W * 2, th, 0.05 * M + th, 0, y0 - th, -D + th / 2, WUV), m, t);
  if (hip) for (const s of [-1, 1]) add('Trim', block(th, th, D * 2, s * (W - th / 2), y0 - th, 0, WUV), m, t);
  const cap = new THREE.CylinderGeometry(0.2 * M, 0.2 * M, r * 2, 6, 1).rotateZ(Math.PI / 2).translate(0, y1 - 0.02 * M, 0); add('Roof', cap, m, t);
}
function opening(x: number, y: number, z: number, w: number, h: number, side: number, m: THREE.Matrix4, t: Tag, o: { shutters?: boolean; door?: boolean; arch?: boolean; lit?: boolean } = {}) {
  // side: 0 front, 1 right, 2 back, 3 left. x runs along that wall
  const R = new THREE.Matrix4().makeRotationY((side * Math.PI) / 2), at = m.clone().multiply(R).multiply(new THREE.Matrix4().makeTranslation(x, y, z)), f = 0.16 * M;
  const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0.02 * M); add('Glass', g, at, t);
  if (o.arch) add('Glass', new THREE.CircleGeometry(w / 2, 10, 0, Math.PI).translate(0, h, 0.02 * M), at, t);
  add('Trim', block(f, h, f * 1.2, -w / 2 - f / 2, 0, f * 0.3, WUV), at, t); add('Trim', block(f, h, f * 1.2, w / 2 + f / 2, 0, f * 0.3, WUV), at, t);
  if (o.arch) { for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI, b = block(w * 0.24, f, f * 1.3, 0, -f / 2, 0, WUV).rotateZ(a + Math.PI / 2).translate(Math.cos(a) * (w / 2 + f / 2), h + Math.sin(a) * (w / 2 + f / 2), f * 0.3); add('Trim', b, at, t); } }
  else add('Trim', block(w + f * 2.6, f * 1.2, f * 1.5, 0, h, f * 0.35, WUV), at, t);
  if (!o.door) { add('Trim', block(w + f * 2.6, f * 0.8, f * 2.2, 0, -f * 0.8, f * 0.6, WUV), at, t); add('Trim', block(0.07 * M, h, 0.05 * M, 0, 0, 0.05 * M), at, t); add('Trim', block(w, 0.07 * M, 0.05 * M, 0, h * 0.55, 0.05 * M), at, t); }
  if (o.shutters) for (const s of [-1, 1]) add('Shutter', block(w * 0.5, h * 1.02, 0.1 * M, s * (w / 2 + f + w * 0.26), 0, 0.16 * M), at, t);
}
type House = { x: number; z: number; y: number; a: number; w: number; d: number; fl: number; hip: boolean };
const houses: House[] = [], R = random(20261);
const matAt = (x: number, y: number, z: number, a: number) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(a));
const footing = (x: number, z: number, a: number, w: number, d: number) => { let lo = Infinity, hi = -Infinity; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const px = x + Math.cos(a) * i * w * 0.5 + Math.sin(a) * j * d * 0.5, pz = z - Math.sin(a) * i * w * 0.5 + Math.cos(a) * j * d * 0.5, g = ground(px, pz).y; lo = Math.min(lo, g); hi = Math.max(hi, g); } return { lo, hi }; };
const phaseAt = (x: number, z: number) => clamp(0.05 + 0.55 * clamp((0.45 - z) / 1.9) + 0.22 * clamp(Math.abs(x + 0.7) / 2.4) + (R() - 0.5) * 0.14, 0, 0.98);
function house(h: House) {
  const t: Tag = { tint: R(), phase: phaseAt(h.x, h.z) }, m = matAt(h.x, h.y, h.z, h.a), H = h.fl * 3.05 * M + 0.35 * M, W = h.w, D = h.d;
  add('Masonry', block(W, H + 0.12, D, 0, -0.12, 0, WUV), m, t);
  add('Trim', block(W + 0.3 * M, 0.35 * M, D + 0.3 * M, 0, H - 0.42 * M, 0, WUV), m, t);
  roof(W, D, H, D * (0.26 + R() * 0.08), h.hip, m, t);
  const cols = Math.max(2, Math.round(W / (3.1 * M))), sides = Math.max(1, Math.round(D / (4.2 * M))), shut = R() < 0.72;
  const door = (R() * cols) | 0;
  for (let f = 0; f < h.fl; f++) {
    const y = f * 3.05 * M + 1.0 * M;
    for (const s of [0, 2]) for (let i = 0; i < cols; i++) {
      const x = (i - (cols - 1) / 2) * (W / cols);
      if (s === 0 && f === 0 && i === door) { opening(x, 0, D / 2, 1.25 * M, 2.0 * M, 0, m, t, { door: true, arch: R() < 0.5 }); continue; }
      if (R() < 0.13) continue; opening(x, y, D / 2, 0.95 * M, 1.4 * M, s, m, t, { shutters: shut });
    }
    for (const s of [1, 3]) for (let i = 0; i < sides; i++) { if (R() < 0.25) continue; opening((i - (sides - 1) / 2) * (D / sides), y, W / 2, 0.85 * M, 1.3 * M, s, m, t, { shutters: shut && R() < 0.6 }); }
  }
  const cx = (R() < 0.5 ? -1 : 1) * W * (0.22 + R() * 0.12), cz = D * 0.16; add('Masonry', block(0.7 * M, 2.1 * M, 0.7 * M, cx, H + D * 0.1, cz, WUV), m, t); add('Trim', block(0.95 * M, 0.2 * M, 0.95 * M, cx, H + D * 0.1 + 2.1 * M, cz, WUV), m, t); add('Roof', block(0.55 * M, 0.35 * M, 0.55 * M, cx, H + D * 0.1 + 2.3 * M, cz, RUV, 0.3), m, t);
  if (R() < 0.42) {                                                         // a lower wing against one side
    const s = R() < 0.5 ? -1 : 1, w2 = W * 0.55, d2 = D * 0.82, h2 = Math.max(1, h.fl - 1) * 3.05 * M, m2 = m.clone().multiply(new THREE.Matrix4().makeTranslation(s * (W / 2 + w2 / 2 - 0.3 * M), 0, D * 0.04));
    const g = footing(h.x + Math.cos(h.a) * s * (W / 2 + w2 / 2), h.z - Math.sin(h.a) * s * (W / 2 + w2 / 2), h.a, w2, d2); if (g.hi - h.y < 0.03) { add('Masonry', block(w2, h2 + 0.12, d2, 0, -0.12, 0, WUV), m2, t); roof(w2, d2, h2, d2 * 0.24, false, m2, t); opening(0, 1.0 * M, d2 / 2, 0.95 * M, 1.35 * M, 0, m2, t, { shutters: shut }); if (h.fl > 2) opening(0, 4.05 * M, d2 / 2, 0.95 * M, 1.35 * M, 0, m2, t, { shutters: shut }); }
  }
}
const downhill = (x: number, z: number) => { const e = 0.09, gx = topRaw(x + e, z) - topRaw(x - e, z), gz = topRaw(x, z + e) - topRaw(x, z - e); return Math.atan2(-gx, -gz); };
const CHURCH = { x: 0.70, z: -0.34 }, VILLA = { x: -1.72, z: 0.02 };
{ // the village: rows that follow the slope, never closer than a lane apart
  const spots: [number, number][] = [];
  for (const [z0, x0, x1, n] of [[-0.20, -1.42, -0.10, 7], [-0.42, -1.75, 0.22, 9], [-0.68, -1.95, 0.30, 10], [-0.96, -1.7, 0.55, 10], [-1.24, -1.35, 0.8, 8], [-0.62, 0.55, 1.2, 3], [-0.98, 0.95, 1.5, 3]] as number[][]) for (let i = 0; i < n; i++) spots.push([lerp(x0, x1, (i + 0.5) / n) + (R() - 0.5) * 0.07, z0 + (R() - 0.5) * 0.09 - 0.05 * Math.sin((i / n) * Math.PI)]);
  for (const [x, z] of spots) {
    if (Math.hypot(x - CHURCH.x, z - CHURCH.z) < 0.27 || Math.hypot(x - VILLA.x, z - VILLA.z) < 0.24 || coast(x, z) < 0.10) continue;
    const w = (8.5 + R() * 5.5) * M, d = (6.4 + R() * 2.2) * M, a = downhill(x, z) * 0.75 + (R() - 0.5) * 0.35 + (R() < 0.16 ? Math.PI / 2 : 0), g = footing(x, z, a, w, d);
    if (g.hi - g.lo > 0.105 || g.lo < 0.03) continue; if (houses.some((o) => Math.hypot(o.x - x, o.z - z) < (o.w + w) * 0.5 + 0.012)) continue;
    houses.push({ x, z, a, w, d, y: lerp(g.lo, g.hi, 0.55), fl: R() < 0.3 ? 3 : 2, hip: R() < 0.4 });
  }
}
houses.forEach(house); log(`${houses.length} houses`);
{ // the church on the headland: the landmark that joins the miniature and the world
  const g = footing(CHURCH.x, CHURCH.z, 0.25, 0.2, 0.12), m = matAt(CHURCH.x, lerp(g.lo, g.hi, 0.6), CHURCH.z, 0.42), t: Tag = { tint: 0.5, phase: 0.62 }, W = 18 * M, D = 9.5 * M, H = 8.2 * M;
  add('Masonry', block(W, H + 0.14, D, 0, -0.14, 0, WUV), m, t); add('Trim', block(W + 0.4 * M, 0.4 * M, D + 0.4 * M, 0, H - 0.5 * M, 0, WUV), m, t); roof(W, D, H, D * 0.34, false, m, t);
  for (let i = 0; i < 4; i++) for (const s of [0, 2]) opening((i - 1.5) * W * 0.22, 3.4 * M, D / 2, 0.85 * M, 2.4 * M, s, m, t, { arch: true });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) add('Masonry', block(0.7 * M, H * 0.78, 0.9 * M, (i - 2) * W * 0.235, 0, s * (D / 2 + 0.4 * M), WUV, 0.1), m, t);
  add('Masonry', new THREE.CylinderGeometry(D * 0.36, D * 0.36, H * 0.8 + 0.1, 20, 1).translate(W / 2, H * 0.4 - 0.05, 0), m, t); add('Roof', new THREE.ConeGeometry(D * 0.41, D * 0.24, 20).translate(W / 2, H * 0.8 + D * 0.12, 0), m, t);
  const tw = 4.6 * M, th = 17.5 * M, tx = -W / 2 - tw * 0.36, tm = m.clone().multiply(new THREE.Matrix4().makeTranslation(tx, 0, D * 0.18));
  add('Masonry', block(tw, th * 0.7 + 0.14, tw, 0, -0.14, 0, WUV), tm, t); add('Trim', block(tw * 1.12, 0.4 * M, tw * 1.12, 0, th * 0.7, 0, WUV), tm, t);
  for (const i of [-1, 1]) for (const j of [-1, 1]) add('Masonry', block(tw * 0.27, th * 0.25, tw * 0.27, i * tw * 0.365, th * 0.7 + 0.4 * M, j * tw * 0.365, WUV), tm, t);
  for (let s = 0; s < 4; s++) { const q = tm.clone().multiply(new THREE.Matrix4().makeRotationY((s * Math.PI) / 2)); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI; add('Trim', block(tw * 0.17, 0.4 * M, tw * 0.2, 0, -0.2 * M, 0, WUV).rotateZ(a + Math.PI / 2).translate(Math.cos(a) * tw * 0.25, th * 0.7 + 0.4 * M + th * 0.15 + Math.sin(a) * tw * 0.25, tw * 0.4), q, t); } }
  add('Bell', new THREE.CylinderGeometry(0.35 * M, 0.75 * M, 1.3 * M, 12).translate(0, th * 0.82, 0), tm, t);
  add('Trim', block(tw * 1.14, 0.55 * M, tw * 1.14, 0, th * 0.95 + 0.4 * M, 0, WUV), tm, t); add('Roof', new THREE.ConeGeometry(tw * 0.80, 3.2 * M, 4).rotateY(Math.PI / 4).translate(0, th * 0.95 + 2.5 * M, 0), tm, t);
  add('Bell', block(0.12 * M, 1.5 * M, 0.12 * M, 0, th * 0.95 + 4.0 * M, 0), tm, t); add('Bell', block(0.7 * M, 0.12 * M, 0.12 * M, 0, th * 0.95 + 4.9 * M, 0), tm, t);
}
{ // the villa above the beach, with its arcade
  const g = footing(VILLA.x, VILLA.z, 0.6, 0.2, 0.14), m = matAt(VILLA.x, lerp(g.lo, g.hi, 0.6), VILLA.z, 0.72), t: Tag = { tint: 0.32, phase: 0.30 }, W = 15 * M, D = 8.5 * M, H = 6.8 * M;
  add('Masonry', block(W, H + 0.12, D, 0, -0.12, 0, WUV), m, t); add('Trim', block(W + 0.4 * M, 0.35 * M, D + 0.4 * M, 0, H - 0.4 * M, 0, WUV), m, t); roof(W, D, H, D * 0.24, true, m, t);
  for (let i = 0; i < 4; i++) opening((i - 1.5) * W * 0.24, 4.2 * M, D / 2, 1.0 * M, 1.5 * M, 0, m, t, { shutters: true }); for (const s of [1, 3]) for (let i = 0; i < 2; i++) opening((i - 0.5) * D * 0.5, 4.2 * M, W / 2, 0.95 * M, 1.4 * M, s, m, t, { shutters: true });
  const pd = 3.4 * M, pz = D / 2 + pd / 2, ph = 3.3 * M; add('Masonry', block(W, 0.45 * M + 0.12, pd, 0, -0.12, pz, WUV), m, t); add('Masonry', block(W, 0.75 * M, pd * 0.2, 0, ph - 0.1 * M, pz + pd * 0.4, WUV), m, t);
  add('Roof', slope(new V(-W / 2 - 0.4 * M, ph + 0.5 * M, pz + pd / 2 + 0.4 * M), new V(W / 2 + 0.4 * M, ph + 0.5 * M, pz + pd / 2 + 0.4 * M), new V(W / 2 + 0.4 * M, ph + 1.35 * M, D / 2), new V(-W / 2 - 0.4 * M, ph + 1.35 * M, D / 2), RUV), m, t);
  for (let i = 0; i < 6; i++) add('Trim', new THREE.CylinderGeometry(0.24 * M, 0.28 * M, ph - 0.4 * M, 10).translate((i - 2.5) * W * 0.19, ph / 2 + 0.2 * M, pz + pd * 0.4), m, t); for (let i = 0; i < 5; i++) opening((i - 2) * W * 0.19, 0.4 * M, D / 2, 1.3 * M, 2.1 * M, 0, m, t, { door: true, arch: true });
}
{ // the stair from the beach to the first lane, a sea wall, and a small jetty
  const t: Tag = { tint: 0.6, phase: 0.18 }, path = new THREE.CatmullRomCurve3([new V(-1.16, 0, 0.20), new V(-1.24, 0, 0.06), new V(-1.16, 0, -0.08), new V(-1.02, 0, -0.16), new V(-0.92, 0, -0.30), new V(-0.98, 0, -0.46)]);
  let y = ground(-1.16, 0.20).y; for (let i = 0; i <= 74; i++) { const p = path.getPointAt(i / 74), q = path.getTangentAt(i / 74), g = ground(p.x, p.z).y; y = Math.max(y, Math.min(g + 0.004, y + 0.0062)); add('Masonry', block(1.9 * M, 0.05, 0.5 * M, 0, -0.046, 0, WUV), matAt(p.x, y, p.z, Math.atan2(q.x, q.z)), t); }
  const wall = (pts: [number, number][], h: number, phase: number) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new V(x, 0, z))), n = Math.ceil(c.getLength() / 0.03); let prev = ground(pts[0][0], pts[0][1]).y; for (let i = 0; i < n; i++) { const p = c.getPointAt((i + 0.5) / n), q = c.getTangentAt((i + 0.5) / n), g = Math.max(ground(p.x, p.z).y, 0); prev = lerp(prev, g, 0.35); const m = matAt(p.x, prev, p.z, Math.atan2(q.x, q.z)); add('Masonry', block(0.6 * M, h + 0.07, c.getLength() / n + 0.002, 0, -0.07, 0, WUV), m, { tint: 0.55, phase }); add('Trim', block(0.85 * M, 0.2 * M, c.getLength() / n + 0.002, 0, h, 0, WUV), m, { tint: 0.55, phase }); } };
  wall([[-0.80, -0.10], [-0.55, -0.15], [-0.28, -0.20], [-0.02, -0.17]], 1.3 * M, 0.2); wall([[0.46, -0.12], [0.62, -0.10], [0.84, -0.12], [0.98, -0.22]], 1.1 * M, 0.5); wall([[-1.95, 0.16], [-1.80, 0.22], [-1.62, 0.20], [-1.50, 0.10]], 1.1 * M, 0.25);
  const j = matAt(-0.30, 0, 0.03, -0.35), jt: Tag = { tint: 0.4, phase: 0.22 }; add('Masonry', block(2.6 * M, 0.12, 13 * M, 0, -0.105, 4.5 * M, WUV), j, jt); for (let i = 0; i < 4; i++) add('Wood', new THREE.CylinderGeometry(0.16 * M, 0.16 * M, 1.1 * M, 7).translate((i % 2 ? 1 : -1) * 1.05 * M, 1.6 * M, (2 + i * 2.6) * M), j, jt);
}
const town = mergeParts(parts); log(`${[...town.values()].reduce((a, g) => a + g.index!.count / 3, 0)} triangles in the village`);

/* ---------- plants: tufts of small leaves on a trunk, drawn many times ---------- */
function leaves(n: number, seed: number, at: (r: () => number) => { p: THREE.Vector3; n: THREE.Vector3 }, size: number, long = 1.5): THREE.BufferGeometry {
  const r = random(seed), pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let i = 0; i < n; i++) {
    const { p, n: q } = at(r), s = size * (0.65 + r() * 0.7), a = new V(r() - 0.5, r() - 0.5, r() - 0.5).cross(q).normalize(), b = new V().crossVectors(q, a).normalize().addScaledVector(q, (r() - 0.35) * 0.9).normalize(), shade = 0.55 + r() * 0.45;
    const v = [p.clone().addScaledVector(a, -s * 0.5), p.clone().addScaledVector(a, s * 0.5), p.clone().addScaledVector(b, s * long)]; for (const w of v) { pos.push(w.x, w.y, w.z); const k = q.clone().addScaledVector(w.clone().sub(p).normalize(), 0.25).normalize(); nor.push(k.x, k.y, k.z); col.push(shade, 0, 0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); return g;
}
const solid = (g: THREE.BufferGeometry, shade: number) => { const q = g.toNonIndexed(), n = q.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c[i * 3] = shade; q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.setIndex(Array.from({ length: n }, (_, i) => i)); return q; };
const blob = (c: THREE.Vector3, rx: number, ry: number, k = 0.82) => (r: () => number) => { const n = new V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), d = k + (1 - k) * r(); return { p: new V(c.x + n.x * rx * d, c.y + n.y * ry * d, c.z + n.z * rx * d), n: new V(n.x / rx, n.y / ry, n.z / rx).normalize() }; };
const plants: Record<string, Part[]> = {
  CYPRESS: [{ mat: 'Leaf', geo: leaves(plain ? 260 : 620, 3, (r) => { const t = r() ** 0.85, a = r() * 6.283, w = 0.155 * Math.sin(Math.min(1, t * 1.15 + 0.10) * Math.PI) ** 0.62 * (1 - t * 0.28) * (0.86 + 0.2 * Math.sin(a * 3 + t * 9)) * (0.8 + 0.2 * r()); return { p: new V(Math.cos(a) * w, 0.04 + t * 0.92, Math.sin(a) * w), n: new V(Math.cos(a), 0.45, Math.sin(a)).normalize() }; }, 0.052, 1.9) }, { mat: 'Leaf', geo: solid(new THREE.LatheGeometry([[0.001, 0.02], [0.09, 0.12], [0.115, 0.32], [0.095, 0.58], [0.05, 0.82], [0.001, 0.96]].map(([a, b]) => new THREE.Vector2(a, b)), 9), 0.22) }, { mat: 'Bark', geo: solid(new THREE.CylinderGeometry(0.014, 0.02, 0.12, 6).translate(0, 0.0, 0), 0.7) }],
  PINE: [{ mat: 'Leaf', geo: leaves(plain ? 240 : 560, 11, (r) => { const L = [[0, 0.80, 0, 0.34, 0.15], [0.24, 0.72, 0.1, 0.25, 0.12], [-0.22, 0.73, 0.12, 0.26, 0.12], [0.04, 0.72, -0.24, 0.25, 0.12], [0.05, 0.76, 0.24, 0.22, 0.11]], c = L[(r() * L.length) | 0]; return blob(new V(c[0], c[1], c[2]), c[3], c[4])(r); }, 0.058, 1.4) }, ...[[0, 0.79, 0, 0.29, 0.10], [0.2, 0.71, 0.08, 0.2, 0.08], [-0.18, 0.72, 0.1, 0.2, 0.08], [0.04, 0.71, -0.2, 0.2, 0.08]].map((c) => ({ mat: 'Leaf', geo: solid(new THREE.SphereGeometry(1, 9, 6).scale(c[3], c[4], c[3]).translate(c[0], c[1], c[2]), 0.2) })), { mat: 'Bark', geo: solid(new THREE.CylinderGeometry(0.022, 0.036, 0.72, 7).translate(0, 0.34, 0), 0.8) }, ...[[0.12, 0.6, 0.05, -0.6], [-0.11, 0.6, 0.06, 0.6]].map((c) => ({ mat: 'Bark', geo: solid(new THREE.CylinderGeometry(0.010, 0.018, 0.3, 5).rotateZ(c[3]).translate(c[0], c[1], c[2]), 0.8) }))],
  OLIVE: [{ mat: 'Leaf', geo: leaves(plain ? 160 : 340, 23, (r) => { const L = [[0, 0.62, 0, 0.32], [0.22, 0.5, 0.08, 0.22], [-0.2, 0.52, -0.06, 0.24], [0.02, 0.5, 0.2, 0.22]], c = L[(r() * L.length) | 0]; return blob(new V(c[0], c[1], c[2]), c[3], c[3] * 0.85)(r); }, 0.075, 1.5) }, { mat: 'Leaf', geo: solid(new THREE.IcosahedronGeometry(0.26, 1).scale(1.1, 0.85, 1).translate(0, 0.57, 0), 0.22) }, { mat: 'Bark', geo: solid(new THREE.CylinderGeometry(0.03, 0.055, 0.42, 6).translate(0, 0.18, 0), 0.8) }],
  SHRUB: [{ mat: 'Leaf', geo: leaves(plain ? 60 : 120, 37, blob(new V(0, 0.22, 0), 0.5, 0.36, 0.7), 0.17, 1.4) }, { mat: 'Leaf', geo: solid(new THREE.IcosahedronGeometry(0.38, 1).scale(1, 0.66, 1).translate(0, 0.16, 0), 0.24) }],
};
const grow: Record<string, number[][]> = { CYPRESS: [], PINE: [], OLIVE: [], SHRUB: [] };
const clear = (x: number, z: number, r: number) => !houses.some((h) => { const dx = x - h.x, dz = z - h.z, u = Math.abs(Math.cos(h.a) * dx - Math.sin(h.a) * dz), v = Math.abs(Math.sin(h.a) * dx + Math.cos(h.a) * dz); return u < h.w * 0.5 + r && v < h.d * 0.5 + r; }) && Math.hypot(x - VILLA.x, z - VILLA.z) > 0.12 + r && !(Math.abs(x - CHURCH.x) < 0.15 + r && Math.abs(z - CHURCH.z) < 0.09 + r);
const plant = (kind: string, x: number, z: number, s: number, tint = R(), sink = 0) => { const g = ground(x, z); if (g.y < 0.045 || box(x, z) > -0.07) return false; grow[kind].push([x, g.y - sink * s, z, s, R() * 6.283, tint, clamp(phaseAt(x, z) + 0.12)].map((v) => +v.toFixed(4))); return true; };
{ // cypresses in groups, as people plant them
  for (const [cx, cz, n, sp] of [[-1.46, -0.10, 4, 0.10], [-0.62, -0.32, 3, 0.07], [0.36, -0.30, 4, 0.09], [1.02, -0.30, 4, 0.10], [0.48, -0.52, 3, 0.08], [-1.95, -0.28, 5, 0.14], [-1.12, -0.58, 3, 0.08], [-0.2, -0.80, 4, 0.10], [-2.2, 0.42, 3, 0.10], [0.75, -0.85, 4, 0.13], [-1.6, -0.98, 5, 0.16], [-0.75, -1.3, 5, 0.16], [0.4, -1.36, 5, 0.16], [1.45, -0.75, 4, 0.12], [-2.3, -1.1, 4, 0.16]] as number[][]) { let k = 0, tries = 0; while (k < n && tries++ < 60) { const x = cx + (R() - 0.5) * sp * 2.4, z = cz + (R() - 0.5) * sp * 1.6; if (!clear(x, z, 0.014) || ground(x, z).n.y < 0.6) continue; if (plant('CYPRESS', x, z, 0.125 + R() * 0.085)) k++; } }
  let c = 0, tries = 0; while (c < 30 && tries++ < 2000) { const x = lerp(-2.5, 1.9, R()), z = lerp(-1.6, 1.2, R()), g = ground(x, z); if (coast(x, z) < 0.09 || g.n.y < 0.75 || !clear(x, z, 0.05) || grow.PINE.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.2)) continue; if (plant('PINE', x, z, 0.11 + R() * 0.06)) c++; }
  c = tries = 0; while (c < 150 && tries++ < 6000) { const x = lerp(-2.55, 2.5, R()), z = lerp(-1.65, 1.4, R()), g = ground(x, z); if (coast(x, z) < 0.05 || g.n.y < 0.7 || !clear(x, z, 0.022) || grow.OLIVE.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.055)) continue; if (plant('OLIVE', x, z, 0.05 + R() * 0.04)) c++; }
  c = tries = 0; const N = plain ? 700 : 1700; while (c < N && tries++ < 60000) { const x = lerp(-2.6, 2.6, R()), z = lerp(-1.72, 1.6, R()), co = coast(x, z), g = ground(x, z); if (co < -0.05 || g.y < 0.055) continue; const steep = g.n.y < 0.55; if (steep && R() < 0.8) continue; if (inVillage(x, z) > 0.5 && R() < 0.35) continue; if (n3(x * 3.1, 4, z * 3.1) + n3(x * 9, 8, z * 9) * 0.5 < (steep ? 0.1 : -0.42)) continue; if (!clear(x, z, 0.010)) continue; const flower = inVillage(x, z) > 0.5 && R() < 0.09; if (plant('SHRUB', x, z, (steep ? 0.022 : 0.026) + R() ** 2 * 0.042, flower ? 2 + R() : R(), 0.12)) c++; }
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

/* ---------- light that reaches each corner, from the whole coast at once ---------- */
{
  const all = [rock, ...town.values()], P = all.flatMap((g) => [g.attributes.position]), n = P.reduce((a, p) => a + p.count, 0), pos = new Float32Array(n * 3), ix: number[] = []; let o = 0;
  for (const g of all) { pos.set(g.attributes.position.array as Float32Array, o * 3); for (let i = 0; i < g.index!.count; i++) ix.push(g.index!.getX(i) + o); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); const bvh = new MeshBVH(g), ray = new THREE.Ray(), rays = quick ? 12 : 40, r = random(77), dirs = Array.from({ length: rays }, (_, i) => { const u = (i + 0.5) / rays, a = i * 2.39996; return [Math.sqrt(u) * Math.cos(a), Math.sqrt(1 - u), Math.sqrt(u) * Math.sin(a)]; });
  const N = new V(), A = new V(), B = new V(), seen = new Map<string, number>();
  for (const q of all) { const p = q.attributes.position, nn = q.attributes.normal, c = q.attributes.color?.array as Float32Array | undefined, out = c ?? new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const key = c ? `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)},${nn.getX(i).toFixed(1)},${nn.getY(i).toFixed(1)},${nn.getZ(i).toFixed(1)}` : '', known = c ? seen.get(key) : undefined; let ao = known;
      if (ao === undefined) { N.fromBufferAttribute(nn, i).normalize(); A.set(Math.abs(N.y) < 0.9 ? 0 : 1, Math.abs(N.y) < 0.9 ? 1 : 0, 0).cross(N).normalize(); B.crossVectors(N, A); const spin = r() * 6.283, cs = Math.cos(spin), sn = Math.sin(spin); let open = 0; for (const [dx, dy, dz] of dirs) { const x = dx * cs - dz * sn, z = dx * sn + dz * cs; ray.direction.copy(A).multiplyScalar(x).addScaledVector(N, dy).addScaledVector(B, z); ray.origin.fromBufferAttribute(p, i).addScaledVector(N, 0.0016); const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, 0.42); open += h ? 0.75 * sm(0.02, 0.42, h.distance) : ray.direction.y > -0.05 ? 1 : 0.55; } ao = open / rays; if (c) seen.set(key, ao); }
      out[i * 3] = ao; if (!c) { out[i * 3 + 1] = 0.5; out[i * 3 + 2] = 0; } }
    if (!c) q.setAttribute('color', new THREE.BufferAttribute(out, 3)); }
  rock.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(rock.attributes.position.count * 2), 2)); log('light baked');
}

/* ---------- sea depth, read from the finished rock ---------- */
const DW = 256, DH = 176, depth = new Uint8Array(DW * DH); for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) { const x = ((i + 0.5) / DW * 2 - 1) * 2.75, z = ((j + 0.5) / DH * 2 - 1) * 1.89; let y = 0.012; const cx = clamp(x, -CASE.x + 0.03, CASE.x - 0.03), cz = clamp(z, -CASE.z + 0.03, CASE.z - 0.03); while (y > -0.56 && density(cx, y, cz, false) > 0) y -= 0.008; depth[j * DW + i] = Math.round(clamp(-y / 0.56) * 255); }

/* ---------- the land beyond the suitcase, only seen once we are inside ---------- */
export const far = (() => {
  const na = quick ? 140 : 260, nr = quick ? 40 : 84, pos: number[] = [], ix: number[] = [];
  const height = (x: number, z: number) => { const c = coast(x + n3(x * 0.7, 1, z * 0.7) * 0.3, z + n3(x * 0.7, 7, z * 0.7) * 0.3) + fbm(x * 1.6, 2, z * 1.6, 3) * 0.12, r = Math.hypot(x, z); if (c < 0) return -0.12 - 0.1 * clamp(-c); const hill = sm(0.2, 7, c) * (1.9 + 2.3 * ridge(x * 0.16, 3, z * 0.16, 5) + 0.7 * fbm(x * 0.6, 6, z * 0.6, 4)) * (0.55 + 0.45 * sm(3, 14, r)); return sm(0, 0.10, c) * (0.16 + 0.10 * fbm(x * 2, 5, z * 2, 3)) + 0.42 * sm(0.25, 2.2, c) + Math.max(0, hill) + ridge(x * 1.1, 8, z * 1.1, 4) * 0.12 * sm(0.4, 2.5, c); };
  for (let k = 0; k <= nr; k++) for (let i = 0; i < na; i++) { const a = (i / na) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a); let e = 0; { let lo = 0, hi = 4; for (let q = 0; q < 18; q++) { const m = (lo + hi) / 2; if (box(cx * m, cz * m) < -0.035) lo = m; else hi = m; } e = lo; } const t = k / nr, r = e + (t * 0.9 + t ** 3.2 * 30), x = cx * r, z = cz * r; let y = height(x, z); if (k < 8) { const g = density(cx * (e - 0.03), 0.02, cz * (e - 0.03), false) < 0 ? ground(cx * (e - 0.03), cz * (e - 0.03)).y - 0.012 : -0.14; y = lerp(g, y, sm(0, 8, k)); } pos.push(x, y, z); }
  for (let k = 0; k < nr; k++) for (let i = 0; i < na; i++) { const a = k * na + i, b = k * na + ((i + 1) % na), c = a + na, d = b + na; if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -0.05) continue; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = pos.length / 3, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([0.9, 0.5, 0], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g;
})();

const M0 = { color: [1, 1, 1] as [number, number, number], metal: 0, rough: 0.9 }, names = ['Rock', 'Far', 'Masonry', 'Roof', 'Trim', 'Glass', 'Shutter', 'Wood', 'Bell', 'Leaf', 'Bark', 'Hull', 'Sail'];
const root: Branch = { name: 'COAST_ROOT', kids: [{ name: 'ROCK', parts: [{ mat: 'Rock', geo: rock }] }, { name: 'VILLAGE', parts: [...town].map(([mat, geo]) => ({ mat, geo })) }, { name: 'BEYOND', parts: [{ mat: 'Far', geo: far }] }, { name: 'BOAT', parts: boat }, ...Object.entries(plants).map(([name, p]) => ({ name, parts: p.map((q) => { for (const k of Object.keys(q.geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.geo.deleteAttribute(k); return q; }) }))] };
await writeGLB(OUT + 'coast.glb', root, Object.fromEntries(names.map((n) => [n, M0])));
writeFileSync(OUT + 'coast.json', JSON.stringify({ depth: { w: DW, h: DH, x: 2.75, z: 1.89, max: 0.56, data: Buffer.from(depth).toString('base64') }, grow }));
log('done');
