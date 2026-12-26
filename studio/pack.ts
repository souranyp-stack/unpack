/* Sews and builds the things that go into the suitcase.   npx tsx studio/pack.ts  ->  public/models/pack.glb
   Metres. Drawn lying down: x to the right, y away from you, z up; every item rests on z = 0 with its middle at the origin. */
import * as THREE from 'three';
import { bakeAO } from './ao.ts';
import { writeGLB, type Branch, type Part } from './glb.ts';
import { box, BRS, cutout, finish, lathe, LEA, line, move, round, sew, T, THR, Z, zip } from './kit.ts';

const V = THREE.Vector3, PI = Math.PI, UV_SPAN = 4, SHIRT = 'Ivory linen', KNIT = 'Oat knit', DENIM = 'Indigo denim', SOCK = 'Charcoal knit', INK = 'Black leather', HORN = 'Horn', FRAME = 'Tortoise acetate', LENS = 'Smoke lens', PAGE = 'Paper pages', COVER = 'Oxblood leather', RUST = 'Rust thread', PALE = 'Ivory thread', DARK = 'Inner shade';
const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v) * 2 - 1; };
/** Soft creases that run mostly one way, the way pressed cloth settles. */
const crease = (x: number, y: number, seed: number, dir: number) => { const c = Math.cos(dir), s = Math.sin(dir), a = x * c + y * s, b = -x * s + y * c; return (1 - Math.abs(noise(a * 26 + seed, b * 7 + seed * 2.3))) ** 3 * 0.9 + noise(a * 60 + seed, b * 22) * 0.18; };

/** One layer of folded cloth: a slab with round edges all the way around. bump lifts its top. */
function pillow(mat: string, w: number, l: number, h: number, z: number, o: { r?: number; bump?: (x: number, y: number) => number; at?: [number, number]; n?: number; m?: number; sag?: number } = {}): Part {
  const n = o.n ?? 64, m = o.m ?? 84, R = o.r ?? 0.014, e = h / 2, pos: number[] = [], uv: number[] = [], idx: number[] = [], [ox, oy] = o.at ?? [0, 0];
  const walk = (k: number, half: number) => { const t = k * 2 - 1, flat = half - e, arc = (e * PI) / 2, s = Math.abs(t) * (flat + arc) * (0.55 + 0.45 * Math.sin((Math.abs(t) * PI) / 2)) / (0.55 + 0.45), g = Math.sign(t); if (s <= flat) return { p: g * s, a: 0, s: g * s }; const a = (s - flat) / e; return { p: g * (flat + Math.sin(a) * e), a, s: g * s }; };
  for (const side of [1, -1]) { const base = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const X = walk(i / n, w / 2), Y = walk(j / m, l / 2); let x = X.p, y = Y.p; const cx = Math.abs(x) - (w / 2 - R), cy = Math.abs(y) - (l / 2 - R); if (cx > 0 && cy > 0) { const q = Math.max(cx, cy) / Math.hypot(cx, cy); x = Math.sign(x) * (w / 2 - R + cx * q); y = Math.sign(y) * (l / 2 - R + cy * q); }
    const c = Math.cos(Math.max(X.a, Y.a)), up = side > 0 ? (o.bump?.(x, y) ?? 0) * Math.min(1, c * 1.6) : 0, sag = (o.sag ?? 0) * ((x / w) ** 2 + (y / l) ** 2) * 2; pos.push(x + ox, y + oy, z + e + side * e * c + up - sag); uv.push(X.s + ox, Y.s + oy);
  } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * (m + 1) + j, b = a + m + 1; if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else if (Math.min(i, n - 1 - i) < n * 0.12 || Math.min(j, m - 1 - j) < m * 0.10) idx.push(a, a + 1, b, b, a + 1, b + 1); } }          // underneath, only the rim is ever seen
  return { mat, geo: finish(pos, null, uv, idx) };
}
/** A strip that follows a path: belts and rolled socks. f gives the two directions of its section. */
function strip(mat: string, path: THREE.Vector3[], across: THREE.Vector3, wide: number, thick: number, power = 3.4, bump?: (s: number, a: number) => number): Part {
  const c = new THREE.CatmullRomCurve3(path), seg = path.length * 2, M = 26, pos: number[] = [], uv: number[] = [], idx: number[] = [], len = c.getLength();
  for (let i = 0; i <= seg; i++) { const u = i / seg, p = c.getPointAt(u), t = c.getTangentAt(u), out = new V().crossVectors(across, t).normalize(), k = Math.sqrt(1 - (1 - Math.min(1, Math.min(u, 1 - u) * len / (thick * 0.9))) ** 2) * 0.998 + 0.002; for (let j = 0; j <= M; j++) { const th = (j / M) * PI * 2, a = Math.cos(th), b = Math.sin(th), x = Math.sign(a) * Math.abs(a) ** (2 / power) * wide / 2, y = (Math.sign(b) * Math.abs(b) ** (2 / power) * thick / 2) * k * (1 + (bump?.(u * len, a) ?? 0)); const q = p.clone().addScaledVector(across, x * (0.985 + 0.015 * k)).addScaledVector(out, y); pos.push(q.x, q.y, q.z); uv.push(u * len, x + (b > 0 ? 0 : 0.1)); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = finish(pos, null, uv, idx), P = g.attributes.position, N = g.attributes.normal, k = (seg >> 1) * (M + 1) + 3, mid = c.getPointAt(0.5); if (new V().fromBufferAttribute(N, k).dot(new V().fromBufferAttribute(P, k).sub(mid)) < 0) { const I = g.index!; for (let q = 0; q < I.count; q += 3) { const a = I.getX(q); I.setX(q, I.getX(q + 2)); I.setX(q + 2, a); } g.computeVertexNormals(); }
  return { mat, geo: g };
}
/** A ring of rib knit, for a neck or a cuff. */
function rib(mat: string, rx: number, ry: number, r: number, z: number, n: number, at: [number, number], tall = 1.5): Part {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], S = n * 5, M = 14; for (let i = 0; i <= S; i++) { const a = (i / S) * PI * 2, k = r * (1 + 0.045 * Math.sin(a * n)); for (let j = 0; j <= M; j++) { const b = (j / M) * PI * 2; pos.push(at[0] + Math.cos(a) * (rx + Math.cos(b) * k), at[1] + Math.sin(a) * (ry + Math.cos(b) * k), z + Math.sin(b) * k * tall); uv.push(a * rx, b * r); } }
  for (let i = 0; i < S; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } return { mat, geo: finish(pos, null, uv, idx) };
}
const poly = (p: [number, number][]) => { const s = new THREE.Shape(); p.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
const lift = (p: Part, f: (x: number, y: number) => number): Part => { const P = p.geo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + f(P.getX(i), P.getY(i))); p.geo.computeVertexNormals(); return p; };
const button = (x: number, y: number, z: number, r = 0.0054): Part[] => [{ mat: HORN, geo: move(lathe([[0, 0.0011], [r * 0.62, 0.0011], [r * 0.80, 0.0019], [r * 0.94, 0.0017], [r, 0.0008], [r * 0.94, 0]], 36).rotateX(PI / 2), T(x, y, z)) }, ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ mat: DARK, geo: move(lathe([[0, 0.0003], [0.0006, 0.0003], [0.0006, -0.0003]], 10).rotateX(PI / 2), T(x + a * 0.0013, y + b * 0.0013, z + 0.0011)) }))];
const seam = (a: [number, number], b: [number, number], z: number, mat = PALE, pitch = 0.0032, len = 0.0022, r = 0.00022) => sew(line(new V(...a, z), new V(...b, z), pitch), Z, len, r, mat);

/* ---------- the clothes ---------- */
function shirt(): Part[] {
  const w = 0.182, l = 0.252, top = 0.0270, near = (x: number, y: number) => clamp(1 - Math.hypot(x / 0.075, (y - 0.09) / 0.06), 0, 1), p: Part[] = [];
  p.push(pillow(SHIRT, w - 0.002, l - 0.003, 0.0085, 0, { bump: (x, y) => 0.0008 * crease(x, y, 3, 0.3) }), pillow(SHIRT, w - 0.005, l - 0.006, 0.0085, 0.0082, { at: [0.0012, 0.001] }));
  p.push(pillow(SHIRT, w, l, 0.0112, 0.0158, { n: 110, m: 150, sag: 0.0012, bump: (x, y) => 0.0017 * crease(x, y, 7, 1.35) * (Math.abs(x) > 0.017 ? 1 : 0.25) + 0.0040 * near(x, y) }));
  p.push(lift(cutout(round(-0.0158, 0.0158, -0.118, 0.066, 0.0015), top, 0.0012, SHIRT), (x, y) => 0.0040 * near(x, y) - 0.0010 * (y < -0.108 ? 1 : 0)));
  const band = (y: number) => 0.0024 * clamp((y + 0.118) / 0.184, 0, 1);          // the placket climbs evenly towards the collar
  for (const x of [-0.0128, 0.0128]) p.push(...sew(line(new V(x, -0.112, 0), new V(x, 0.050, 0), 0.0032).map((o) => ({ ...o, p: o.p.clone().setZ(top + 0.0014 + band(o.p.y)) })), Z, 0.0022, 0.00022, PALE)); for (const y of [-0.094, -0.044, 0.006]) p.push(...button(0, y, top + 0.0011 + band(y)));
  { const q = cutout(poly([[0.034, -0.012], [0.078, -0.012], [0.078, 0.036], [0.056, 0.045], [0.034, 0.036]].map(([x, y]) => [x, 0.028 - y] as [number, number])), top - 0.0008, 0.0016, SHIRT); p.push(q); const e = 0.0021, z = top + 0.0010; p.push(...seam([0.034 + e, 0.038], [0.034 + e, -0.007], z), ...seam([0.078 - e, 0.038], [0.078 - e, -0.007], z), ...seam([0.036, -0.009], [0.056, -0.0150], z), ...seam([0.056, -0.0150], [0.076, -0.009], z), ...seam([0.036, 0.0325], [0.076, 0.0325], z)); }
  // the collar: a stand around the neck, two leaves folded over it
  p.push({ mat: DARK, geo: move(lathe([[0, 0], [0.034, 0], [0.036, -0.001]], 40).rotateX(PI / 2).scale(1, 0.70, 1), T(0, 0.096, top + 0.0042)) }, { mat: INK, geo: box(0.022, 0.0085, 0.0008, 0.0003, 0, 0.108, top + 0.0056, 2) });
  { const n = 44, pos: number[] = [], uv: number[] = [], idx: number[] = [], sec: [number, number][] = [[0.0010, 0], [0.0022, 0.006], [0.0020, 0.0125], [0, 0.0150], [-0.0024, 0.0142], [-0.0050, 0.0090], [-0.0086, 0.0020], [-0.0092, 0.0004]]; for (let i = 0; i <= n; i++) { const a = mix(-0.42, PI + 0.42, i / n), k = 0.45 + 0.55 * Math.sin(clamp((i / n) * 1, 0, 1) * PI) ** 0.6; sec.forEach(([d, z], j) => { pos.push(Math.cos(a) * (0.0385 - d), 0.096 + Math.sin(a) * (0.0275 - d), top + 0.0035 + z * k); uv.push(a * 0.036, j * 0.003); }); } for (let i = 0; i < n; i++) for (let j = 0; j < sec.length - 1; j++) { const a = i * sec.length + j, b = a + sec.length; idx.push(a, a + 1, b, b, a + 1, b + 1); } p.push({ mat: SHIRT, geo: finish(pos, null, uv, idx) }); }
  for (const s of [-1, 1]) { const pts: [number, number][] = [[0.0025, 0.0680], [0.020, 0.0745], [0.0375, 0.0890], [0.0480, 0.1010], [0.0560, 0.0850], [0.0430, 0.0290]], leaf = cutout(poly((s > 0 ? pts : [...pts].reverse()).map(([x, y]) => [x * s, y])), top + 0.0030, 0.0022, SHIRT), rise = (x: number, y: number) => 0.0110 * clamp((y - 0.040) / 0.055, 0, 1) * clamp(1.25 - Math.abs(x) / 0.075, 0, 1); p.push(lift(leaf, rise)); const st = (a: [number, number], b: [number, number]) => line(new V(a[0] * s, a[1], 0), new V(b[0] * s, b[1], 0), 0.0032).map((o) => ({ ...o, p: o.p.clone().setZ(top + 0.0053 + rise(o.p.x, o.p.y)) })); p.push(...sew(st([0.0060, 0.0660], [0.0410, 0.0335]), Z, 0.0022, 0.00022, PALE), ...sew(st([0.0448, 0.0350], [0.0535, 0.0840]), Z, 0.0022, 0.00022, PALE)); }
  p.push(...button(0, 0.0640, top + 0.0052)); return p;
}
function knit(): Part[] {
  const w = 0.184, l = 0.262, top = 0.0365, ribs = (x: number, y: number) => (y < -l / 2 + 0.050 ? 0.00075 * Math.sin((x * PI * 2) / 0.0052) * clamp((-l / 2 + 0.050 - y) / 0.004, 0, 1) - 0.0016 * Math.exp(-(((y + l / 2 - 0.050) / 0.003) ** 2)) : 0), p: Part[] = [];
  p.push(pillow(KNIT, w - 0.004, l - 0.004, 0.0185, 0, { r: 0.020, bump: (x, y) => 0.0010 * crease(x, y, 11, 0.4) }), pillow(KNIT, w, l, 0.0205, 0.0165, { r: 0.022, n: 190, m: 120, sag: 0.0030, bump: (x, y) => 0.0018 * crease(x, y, 5, 1.1) * (y < -l / 2 + 0.055 ? 0.2 : 1) + ribs(x, y) }));
  p.push({ mat: DARK, geo: move(lathe([[0, 0], [0.044, 0], [0.046, -0.002]], 44).rotateX(PI / 2).scale(1, 0.56, 1), T(0, 0.088, top + 0.0008)) }, rib(KNIT, 0.050, 0.029, 0.0098, top + 0.0010, 92, [0, 0.088], 0.34), { mat: INK, geo: box(0.024, 0.0100, 0.0008, 0.0003, 0, 0.1035, top + 0.0019, 2) }); return p;
}
function jeans(): Part[] {
  const w = 0.180, l = 0.258, top = 0.0300, p: Part[] = [], z = top + 0.0010, s = (a: [number, number], b: [number, number], dz = 0) => seam(a, b, z + dz, RUST, 0.0036, 0.0026, 0.00030);
  p.push(pillow(DENIM, w - 0.003, l - 0.003, 0.0158, 0, { bump: (x, y) => 0.0010 * crease(x, y, 2, 0.2) }), pillow(DENIM, w, l, 0.0165, 0.0140, { n: 90, m: 130, sag: 0.0016, bump: (x, y) => 0.0013 * crease(x, y, 9, 1.5) }));
  p.push(cutout(round(-0.0885, 0.0885, 0.0830, 0.1230, 0.0015), top - 0.0010, 0.0026, DENIM)); for (const y of [0.0855, 0.1205]) p.push(...s([-0.085, y], [0.085, y], 0.0009)); for (const x of [-0.060, 0.020]) { p.push({ mat: DENIM, geo: box(0.0125, 0.049, 0.0030, 0.0012, x, 0.1030, top + 0.0022, 3) }); for (const d of [-0.0036, 0.0036]) p.push(...s([x + d, 0.0825], [x + d, 0.1235], 0.0028)); }
  p.push({ mat: LEA, geo: cutout(round(0.0360, 0.0820, 0.0850, 0.1210, 0.002), top + 0.0014, 0.0014).geo }); for (const y of [0.0872, 0.1188]) p.push(...seam([0.0390, y], [0.0790, y], top + 0.0032, PALE, 0.0036, 0.0025, 0.0003)); p.push(...seam([0.0382, 0.090], [0.0382, 0.116], top + 0.0032, PALE, 0.0036, 0.0025, 0.0003), ...seam([0.0798, 0.090], [0.0798, 0.116], top + 0.0032, PALE, 0.0036, 0.0025, 0.0003));
  { const q: [number, number][] = [[-0.066, 0.052], [0.018, 0.052], [0.016, -0.038], [-0.024, -0.060], [-0.064, -0.038]]; p.push(cutout(poly([...q].reverse()), top - 0.0008, 0.0020, DENIM)); for (const k of [0.0030, 0.0062]) { const i: [number, number][] = [[-0.066 + k, 0.049], [0.018 - k, 0.049], [0.016 - k, -0.038 + k * 0.75], [-0.024, -0.060 + k * 1.15], [-0.064 + k, -0.038 + k * 0.75]]; p.push(...s(i[1], i[2]), ...s(i[2], i[3]), ...s(i[3], i[4]), ...s(i[4], i[0])); } p.push(...s([-0.062, 0.0440], [0.014, 0.0440])); const arc = (d: number) => Array.from({ length: 15 }, (_, i) => { const t = i / 14, x = mix(-0.062, 0.013, t), y = 0.012 + d - 0.020 * Math.sin(t * PI * 1) * (1 - 0.35 * Math.sin(t * PI)); return new V(x, y, z); }); for (const d of [0, 0.0045]) { const a = arc(d); for (let i = 0; i < 14; i++) p.push(...sew(line(a[i], a[i + 1], 0.0036), Z, 0.0026, 0.0003, RUST)); } for (const x of [-0.0635, 0.0155]) p.push({ mat: BRS, geo: move(lathe([[0, 0.0016], [0.0016, 0.0013], [0.0026, 0.0004], [0.0027, 0]], 20).rotateX(PI / 2), T(x, 0.0475, top + 0.0010)) }); }
  return p;
}
const coil = (r0: number, r1: number, turns: number, n: number, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + t * turns * PI * 2, r = mix(r0, r1, t); return [Math.cos(a) * r, Math.sin(a) * r] as const; });
function socks(): Part[] {
  const p: Part[] = []; for (const [x, a0] of [[0, 0.6]] as const) { const pts = coil(0.0045, 0.0262, 2.9, 70, a0).map(([a, b]) => new V(x, a, b + 0.0300)); p.push(strip(SOCK, pts, new V(1, 0, 0), 0.094, 0.0072, 5, (_s, a) => 0.05 * Math.sin(a * 60))); }
  p.push({ ...strip(PALE, coil(0.0305, 0.0305, 0.985, 40, 0.6).map(([a, b]) => new V(0, a, b + 0.0300)), new V(1, 0, 0), 0.0100, 0.0011, 5), mat: LEA }); return p;
}
function belt(): Part[] {
  const wide = 0.0310, pts = coil(0.0150, 0.0395, 3.6, 90, 0.3).map(([x, y]) => new V(x, y, wide / 2)), p: Part[] = [strip(INK, pts, Z, wide, 0.0036, 6)], c = new THREE.CatmullRomCurve3(pts), n = 118;
  for (let i = Math.floor(n * 0.66); i < n - 2; i++) { const u = (i + 0.5) / n, q = c.getPointAt(u), t = c.getTangentAt(u), out = new V(q.x, q.y, 0).normalize(); for (const z of [0.0032, wide - 0.0032]) p.push(...sew([{ p: new V(q.x + out.x * 0.0019, q.y + out.y * 0.0019, z), t }], out, 0.0032, 0.00034, PALE)); }
  const e = c.getPointAt(1), t = c.getTangentAt(1), out = new V(e.x, e.y, 0).normalize(), m = new THREE.Matrix4().makeBasis(t, Z, new V().crossVectors(t, Z)).setPosition(e.x + t.x * 0.012 + out.x * 0.0005, e.y + t.y * 0.012 + out.y * 0.0005, wide / 2);
  const ring: THREE.Vector3[] = []; for (const [cx, cy, a0] of [[0.012, 0.0160, 0], [-0.012, 0.0160, 90], [-0.012, -0.0160, 180], [0.012, -0.0160, 270]]) for (let i = 0; i <= 5; i++) { const a = ((a0 + i * 18) * PI) / 180; ring.push(new V(cx + Math.cos(a) * 0.0050, cy + Math.sin(a) * 0.0050, 0)); }
  p.push({ mat: BRS, geo: move(finishTube(ring, 0.0021), m) }, { mat: BRS, geo: move(box(0.030, 0.0026, 0.0024, 0.0010, 0.002, 0, 0.0016, 3), m) }); return p.map((x) => ({ ...x, geo: move(x.geo, T(0, 0, 0.0005)) }));
}
const finishTube = (pts: THREE.Vector3[], r: number) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.15), 110, r, 12, true); return g as THREE.BufferGeometry; };

/* ---------- washbag, sunglasses, passport ---------- */
function washbag(): Part[] {
  const w = 0.118, l = 0.186, h = 0.074, p: Part[] = [], g = box(w, l, h, 0.021, 0, 0, h / 2, 14), P = g.attributes.position;
  p.push(lift({ mat: INK, geo: g }, (x, y) => 0)); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.sin(clamp(z / h, 0, 1) * PI); P.setX(i, x * (1 + 0.035 * k * Math.cos((y / l) * PI))); P.setY(i, y * (1 + 0.02 * k)); if (z > h * 0.9) P.setZ(i, z + 0.0016 * noise(x * 40, y * 30)); } g.computeVertexNormals();
  p.push(cutout(round(-0.0110, 0.0110, -0.080, 0.080, 0.004), h - 0.0008, 0.0016, INK), ...zip(line(new V(0, -0.074, h + 0.0009), new V(0, 0.074, h + 0.0009), 0.00155), 0.10, 1)); for (const x of [-0.0086, 0.0086]) p.push(...sew(line(new V(x, -0.076, h + 0.0010), new V(x, 0.076, h + 0.0010)), Z, 0.0032, 0.00036, THR));
  p.push({ mat: LEA, geo: box(0.0220, 0.0036, 0.030, 0.0014, 0, -l / 2 - 0.0012, h * 0.52, 4) }, { mat: LEA, geo: cutout(round(-0.046, -0.022, -0.030, 0.030, 0.003), h - 0.0002, 0.0014).geo }); for (const x of [-0.0440, -0.0240]) p.push(...sew(line(new V(x, -0.026, h + 0.0013), new V(x, 0.026, h + 0.0013)), Z, 0.0030, 0.00034)); for (const y of [-0.0278, 0.0278]) p.push(...sew(line(new V(-0.0430, y, h + 0.0013), new V(-0.0250, y, h + 0.0013)), Z, 0.0030, 0.00034));
  return p;
}
function glasses(): Part[] {
  const p: Part[] = [], eye = (s: number, g: number) => { const pts: [number, number][] = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2, c = Math.cos(a), n = Math.sin(a), rx = 0.0246 + g, ry = (n > 0 ? 0.0200 : 0.0218) + g; pts.push([s * 0.0345 + Math.sign(c) * Math.abs(c) ** 0.84 * rx + s * 0.0016 * n, Math.sign(n) * Math.abs(n) ** 0.84 * ry - 0.0008]); } return pts; };
  // front: one plate with two eyes cut out of it
  const top = 0.0215, out = new THREE.Shape(), L = eye(-1, 0.0044), Rr = eye(1, 0.0044); { const all: [number, number][] = []; for (let i = 5; i <= 41; i++) all.push(L[(i + 48) % 48]); void all; }
  const path = [...Array.from({ length: 41 }, (_, k) => Rr[(k + 28) % 48]), ...Array.from({ length: 41 }, (_, k) => L[(k + 4) % 48])]; path.splice(41, 0, [0.0075, 0.0125], [0, 0.0138], [-0.0075, 0.0125]); path.push([0, 0.0030]); path.forEach(([x, y], i) => (i ? out.lineTo(x, y) : out.moveTo(x, y))); out.closePath();
  for (const s of [-1, 1]) { const h = new THREE.Path(); eye(s, 0).reverse().forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); out.holes.push(h); }
  const front = new THREE.ExtrudeGeometry(out, { depth: 0.0022, bevelEnabled: true, bevelThickness: 0.0011, bevelSize: 0.0010, bevelOffset: -0.0010, bevelSegments: 4 }); const bow = (x: number) => -((x / 0.062) ** 2) * 0.0048; const F = front.attributes.position; for (let i = 0; i < F.count; i++) F.setZ(i, F.getZ(i) + 0.0145 + bow(F.getX(i))); front.computeVertexNormals(); p.push({ mat: FRAME, geo: idx(front) });
  for (const s of [-1, 1]) { const sh = poly(eye(s, 0.0006)), g = new THREE.ExtrudeGeometry(sh, { depth: 0.0008, bevelEnabled: false }), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + 0.0155 + bow(P.getX(i))); g.computeVertexNormals(); p.push({ mat: LENS, geo: idx(g) });
    p.push({ mat: BRS, geo: box(0.0052, 0.0044, 0.0050, 0.0010, s * 0.0610, 0.0100, 0.0096, 3) }, { mat: BRS, geo: box(0.0050, 0.0016, 0.0006, 0.0002, s * 0.0585, 0.0100, 0.0182 - 0.0045, 2) });
    // the arm, folded in behind: long, slim, with a turned-down tip
    const z = s > 0 ? 0.0066 : 0.0030, a = [new V(s * 0.0630, 0.0100, z + 0.0012), new V(s * 0.0400, 0.0095, z), new V(0, 0.0080, z), new V(-s * 0.0360, 0.0050, z), new V(-s * 0.0560, -0.0040, z), new V(-s * 0.0680, -0.0180, z)]; p.push(strip(FRAME, a, new V(0, 1, 0), 0.0066, 0.0036, 3)); }
  return p; function idx(g: THREE.BufferGeometry) { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; } void top;
}
function passport(): Part[] {
  const w = 0.088, l = 0.125, p: Part[] = [cutout(round(-w / 2, w / 2, -l / 2, l / 2, 0.0040), 0, 0.0012, COVER), cutout(round(-w / 2, w / 2, -l / 2, l / 2, 0.0040), 0.0048, 0.0013, COVER), { mat: PAGE, geo: box(w - 0.0030, l - 0.0040, 0.0038, 0.0004, 0.0006, 0, 0.0030, 2) }, { mat: COVER, geo: box(0.0030, l - 0.0012, 0.0060, 0.0014, -w / 2 + 0.0014, 0, 0.0030, 4) }];
  return p;
}
const spin = (parts: Part[]) => parts.map((p) => ({ ...p, geo: p.geo.rotateX(-PI / 2) }));          // z up here, y up on the page
const items: Record<string, Part[]> = { SHIRT: shirt(), KNIT: knit(), JEANS: jeans(), SOCKS: socks(), BELT: belt(), WASHBAG: washbag(), GLASSES: glasses(), PASSPORT: passport() };
for (const parts of Object.values(items)) for (const p of parts) { if (!p.geo.index) p.geo.setIndex(Array.from({ length: p.geo.attributes.position.count }, (_, i) => i)); for (const k of Object.keys(p.geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) p.geo.deleteAttribute(k); }
for (const parts of Object.values(items)) bakeAO([{ parts }], { reach: 0.022, rays: 32, floor: 0.22, power: 1.1 });
for (const [k, parts] of Object.entries(items)) { console.log(k, Math.round(parts.reduce((a, p) => a + p.geo.index!.count / 3, 0) / 1000) + 'k', new THREE.Box3().setFromPoints(parts.flatMap((p) => { const P = p.geo.attributes.position; return [0, 1].flatMap(() => Array.from({ length: P.count }, (_, i) => new V().fromBufferAttribute(P, i))); })).getSize(new V()).toArray().map((v) => (v * 100).toFixed(1)).join(' x ') + ' cm'); for (const p of parts) { const U = p.geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / UV_SPAN + 0.5, U.getY(i) / UV_SPAN + 0.5); } }
const names = [SHIRT, KNIT, DENIM, SOCK, INK, HORN, FRAME, LENS, PAGE, COVER, RUST, PALE, DARK, LEA, BRS, THR], mats = Object.fromEntries(names.map((n) => [n, { color: [0.4, 0.4, 0.4], metal: n === BRS ? 1 : 0, rough: 0.7 }]));
const root: Branch = { name: 'PACK_ROOT', kids: Object.entries(items).map(([name, parts]) => ({ name, parts: spin(parts) })) };
await writeGLB('public/models/pack.glb', root, mats as never);
