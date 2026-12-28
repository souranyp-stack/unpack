/* Builds two small models for the tests in src/scene/proof.ts.
   npx tsx studio/flight.ts  ->  public/models/collar.glb, public/models/flight.glb
   The collar sits on the seam of the case (the case's own axes, metres). The cabin's origin is the front lip of the middle
   bin's floor: x runs along the plane, y up, z out into the aisle. */
import * as THREE from 'three';
import { bakeAO } from './ao.ts';
import { tidy, writeGLB, type Branch, type Part } from './glb.ts';
import { box, finish, lathe, LEA, line, move, sew, T, THR } from './kit.ts';

const V = THREE.Vector3, UV_SPAN = 4, TRIM = 'Satin titanium edge', BLACK = 'Carbon polymer', CLOTH = 'Pleated cloth', PANEL = 'Cabin panel', DARK = 'Cabin dark', FABRIC = 'Wool lining', GLOW = 'Cabin light', PANE = 'Window';
type P2 = [number, number];

/* ---------- the collar ---------- */
const W = 0.19, L = 0.275, R = 0.052;
/** Sweep a profile (inset, height) once around the case. */
function around(profile: P2[], seg = 18): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = profile.length, ring: { c: P2; a: number; s: number }[] = []; let s = 0;
  ([[W - R, L - R, 0], [-(W - R), L - R, 90], [-(W - R), -(L - R), 180], [W - R, -(L - R), 270]] as const).forEach(([x, y, a0], i) => { for (let k = 0; k <= seg; k++) { ring.push({ c: [x, y], a: ((a0 + (90 * k) / seg) * Math.PI) / 180, s }); if (k < seg) s += (R * Math.PI) / 2 / seg; } s += i % 2 ? 2 * (L - R) : 2 * (W - R); });
  ring.push({ ...ring[0], a: ring[0].a + Math.PI * 2, s });
  for (const o of ring) profile.forEach(([d, z], j) => { pos.push(o.c[0] + Math.cos(o.a) * (R - d), o.c[1] + Math.sin(o.a) * (R - d), z); uv.push(o.s, j * 0.006); });
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return finish(pos, null, uv, idx);
}
const FOLDS = 5, gusset: Part[] = [], rail: Part[] = [];
{ const p: P2[] = []; for (let i = 0; i <= FOLDS * 12; i++) { const t = i / (FOLDS * 12), w = 0.5 - 0.5 * Math.cos(t * FOLDS * Math.PI * 2); p.push([0.0128 - 0.0086 * w ** 0.75, t]); } gusset.push({ mat: CLOTH, geo: around(p) });
  for (let i = 0; i < FOLDS; i++) { const z = (i + 0.5) / FOLDS; gusset.push({ mat: TRIM, geo: around([[0.0046, z - 0.022], [0.0031, z - 0.016], [0.0031, z + 0.016], [0.0046, z + 0.022]]) }); }          // a fine wire holds every fold
  for (const y of [-0.165, 0.165]) gusset.push({ mat: TRIM, geo: box(0.0024, 0.046, 1, 0.001, -W - 0.0012, y, 0.5, 2) }); }          // the hinge slides on two plates
rail.push({ mat: TRIM, geo: around([[0.0120, -0.0088], [0.0010, -0.0090], [-0.0010, -0.0086], [-0.0018, -0.0076], [-0.0018, -0.0054], [-0.0008, -0.0046], [-0.0008, -0.0042], [-0.0018, -0.0034], [-0.0018, -0.0018], [-0.0010, -0.0009], [0.0002, -0.0006], [0.0120, -0.0006]]) });
for (const y of [-0.142, 0.142]) rail.push({ mat: BLACK, geo: box(0.0046, 0.0580, 0.0340, 0.0016, W + 0.0012, y, -0.0180, 4) }, { mat: TRIM, geo: box(0.0060, 0.0500, 0.0040, 0.0014, W + 0.0020, y, -0.0310, 4) });          // a second pair of catches rides on the rail
bakeAO([{ parts: rail }], { reach: 0.03, rays: 32, floor: 0.2, power: 1.1 });
for (const p of gusset) { const P = p.geo.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const out = p.mat === CLOTH ? Math.max(Math.abs(P.getX(i)) - (W - 0.0128), Math.abs(P.getY(i)) - (L - 0.0128)) / 0.0086 : 1, t = P.getZ(i), end = Math.min(1, Math.min(t, 1 - t) * 7 + 0.35), v = (p.mat === CLOTH && Math.max(Math.abs(P.getX(i)) - (W - R), 0) * Math.max(Math.abs(P.getY(i)) - (L - R), 0) === 0 ? 0.22 + 0.78 * Math.min(1, Math.max(0, out)) : 0.8) * end; c.fill(v, i * 3, i * 3 + 3); } p.geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }

/* ---------- the airplane ---------- */
/** A bent sheet: a curve in the y-z plane with a thickness, as wide as you like along x, soft at every edge. turn: how round its corners are, seen from the front. */
function sheet(pts: P2[], thick: number | ((t: number) => number), w: number, r: number, seg = 44, x = 0, nx = 8, turn = 0): THREE.BufferGeometry {
  const CAP = r > 0.02 ? 9 : 5, c = new THREE.CatmullRomCurve3(pts.map(([y, z]) => new V(0, y, z)), false, 'centripetal'), th = typeof thick === 'number' ? () => thick : thick, loop: { p: THREE.Vector3; n: THREE.Vector3; u: number; h: number }[] = [], side = new V(1, 0, 0), len = c.getLength();
  const at = (t: number) => { const p = c.getPointAt(t), tan = c.getTangentAt(t); return { p, tan, n: new V().crossVectors(side, tan).normalize() }; };
  for (let i = 0; i <= seg; i++) { const { p, n } = at(i / seg); loop.push({ p: p.clone().addScaledVector(n, th(i / seg) / 2), n, u: (i / seg) * len, h: th(i / seg) / 2 }); }
  { const { p, tan, n } = at(1), h = th(1) / 2; for (let k = 1; k < CAP; k++) { const a = (k / CAP) * Math.PI, d = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(tan, Math.sin(a)); loop.push({ p: p.clone().addScaledVector(d, h), n: d, u: len, h }); } }
  for (let i = seg; i >= 0; i--) { const { p, n } = at(i / seg); loop.push({ p: p.clone().addScaledVector(n, -th(i / seg) / 2), n: n.clone().negate(), u: (i / seg) * len, h: th(i / seg) / 2 }); }
  { const { p, tan, n } = at(0), h = th(0) / 2; for (let k = 1; k <= CAP; k++) { const a = (k / CAP) * Math.PI, d = n.clone().multiplyScalar(-Math.cos(a)).addScaledVector(tan, -Math.sin(a)); loop.push({ p: p.clone().addScaledVector(d, h), n: d, u: 0, h }); } }
  const xs: [number, number][] = []; const E = r > 0.02 ? 6 : r > 0.012 ? 4 : 2; for (let k = 0; k <= E; k++) { const a = (k / E) * (Math.PI / 2); xs.push([-w / 2 + r * (1 - Math.sin(a)), r * (1 - Math.cos(a))]); } for (let k = 1; k < nx; k++) xs.push([-w / 2 + r + ((w - 2 * r) * k) / nx, 0]); for (let k = E; k >= 0; k--) { const a = (k / E) * (Math.PI / 2); xs.push([w / 2 - r * (1 - Math.sin(a)), r * (1 - Math.cos(a))]); }
  xs.unshift([-w / 2, 1]); xs.push([w / 2, 1]);          // the last ring closes the side: it shrinks onto the middle of the sheet
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = loop.length;
  for (const [X, in_] of xs) for (const o of loop) { const inset = Math.min(in_, o.h); const e = Math.min(o.u, len - o.u) + turn * 0.12, cut = turn && e < turn ? turn - Math.sqrt(turn * turn - (turn - e) ** 2) : 0; pos.push(x + X * (1 - (2 * cut) / w), o.p.y - o.n.y * inset, o.p.z - o.n.z * inset); uv.push(x + X, o.u); }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = finish(pos, null, uv, idx), P = g.attributes.position, N = g.attributes.normal, mid = (E + 1 + nx / 2) | 0; if (N.getY(mid * m + 4) * loop[4].n.y + N.getZ(mid * m + 4) * loop[4].n.z < 0) { const I = g.index!; for (let k = 0; k < I.count; k += 3) { const q = I.getX(k); I.setX(k, I.getX(k + 2)); I.setX(k + 2, q); } g.computeVertexNormals(); } void P; return g;
}
const FLOOR = -1.62, PITCH = 0.79, BIN = 1.10, wall = (y: number) => 0.48 - Math.sqrt(1.85 ** 2 - (y + 0.72) ** 2), LOW = 0.83, HINGE: P2 = [0.345 * LOW, -0.150], SPAN = 6.6;
const DOOR: P2[] = [HINGE, [0.330 * LOW, -0.085], [0.290 * LOW, -0.030], [0.225 * LOW, 0.012], [0.140 * LOW, 0.036], [0.055, 0.038], [-0.010, 0.022], [-0.040, 0.002]];
const still: Part[] = [], add = (mat: string, geo: THREE.BufferGeometry, bare = false) => still.push({ mat, geo, bare });
const door = (at: P2, x = 0): Part[] => { const p = DOOR.map(([y, z]) => [y - at[0], z - at[1]] as P2), ly = 0.022 - at[0], lz = 0.052 - at[1];
  return [{ mat: PANEL, geo: sheet(p, 0.017, BIN - 0.014, 0.0075, 26, x, 8) }, { mat: DARK, geo: box(0.170, 0.034, 0.010, 0.005, x, ly, lz - 0.006, 5) }, { mat: TRIM, geo: box(0.150, 0.0150, 0.0080, 0.0038, x, ly + 0.003, lz + 0.0005, 5) }]; };          // the paddle a hand pulls
// the bins behind the doors: only the middle one is ever seen open
add(PANEL, sheet([[-0.030, 0.004], [-0.022, -0.30], [-0.016, -0.62], [-0.010, -0.86]], 0.022, BIN - 0.01, 0.006, 30));
add(PANEL, sheet([[-0.010, -0.850], [0.12, -0.860], [0.25, -0.830], [0.350 * LOW, -0.780]], 0.014, BIN - 0.01, 0.004, 20)); add(PANEL, sheet([[0.352 * LOW, -0.80], [0.362 * LOW, -0.45], [0.352 * LOW, -0.150]], 0.014, BIN - 0.01, 0.004, 20));
for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3(DOOR.map(([y, z]) => new V(0, y, z)), false, 'centripetal'), e = new THREE.Shape(); e.moveTo(0.855, -0.02); for (let i = 24; i >= 0; i--) { const p = c.getPoint(i / 24); e.lineTo(-p.z + 0.016, Math.max(p.y, -0.02) + (p.y > 0.2 ? 0.004 : 0)); } e.lineTo(0.80, 0.292); e.lineTo(0.855, 0.24); const g = new THREE.ExtrudeGeometry(e, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelOffset: -0.002, bevelSegments: 2 }); add(PANEL, move(tidy(g), new THREE.Matrix4().makeRotationY(Math.PI / 2).premultiply(T(s * (BIN / 2 - 0.008) - 0.006, 0, 0)))); }          // the cheeks follow the door's curve add(GLOW, box(BIN - 0.16, 0.006, 0.010, 0.003, 0, 0.2850, -0.185, 2), true); add(DARK, box(BIN - 0.10, 0.0035, 0.60, 0.0015, 0, -0.0085, -0.33, 2));
add(PANEL, sheet([[-0.055, 0.012], [-0.075, -0.05], [-0.088, -0.20], [-0.098, -0.55], [-0.110, -0.80], [-0.160, -1.02], [-0.230, wall(-0.23) + 0.03]], 0.02, SPAN, 0.004, 50, 0, 2));          // the underside, with everything a passenger reaches for
add(GLOW, box(SPAN, 0.010, 0.016, 0.004, 0, -0.186, -1.075, 2), true);
for (let k = -3; k <= 3; k++) { const x = k * PITCH + 0.12; add(DARK, box(0.34, 0.012, 0.165, 0.005, x, -0.0985, -0.330, 5)); for (const i of [-1, 0, 1]) { const m = T(x + i * 0.075 - 0.05, -0.105, -0.36).multiply(new THREE.Matrix4().makeRotationX(Math.PI)); add(TRIM, move(lathe([[0, 0.002], [0.010, 0.002], [0.013, 0.007], [0.017, 0.007], [0.019, 0.003], [0.019, -0.004]], 32), m)); add(i === 0 ? GLOW : PANEL, move(lathe([[0, 0.0035], [0.0095, 0.0030]], 24), m), i === 0); }
  for (const i of [-1, 1]) add(PANEL, box(0.020, 0.005, 0.010, 0.002, x + 0.105, -0.105, -0.33 + i * 0.022, 3)); }
// the wall: panels with a seam every seat row, and a window in each half
const side: Part[] = [], WALLP: P2[] = Array.from({ length: 12 }, (_, i) => { const y = -0.205 - (i / 11) * 1.40; return [y, wall(y)]; }); side.push({ mat: PANEL, geo: sheet(WALLP, 0.012, 0.524, 0.004, 18, 0, 6) });
const oval = (w: number, h: number, r: number, n = 9) => { const o: P2[] = []; for (const [cx, cy, a0] of [[w - r, h - r, 0], [-(w - r), h - r, 90], [-(w - r), -(h - r), 180], [w - r, -(h - r), 270]]) for (let k = 0; k <= n; k++) { const a = ((a0 + (90 * k) / n) * Math.PI) / 180; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } o.push(o[0]); return o; };
/** A window's frame: a rounded ring that rises from the wall and falls in to the pane. */
function frame(): THREE.BufferGeometry { const prof: [number, number][] = [[0.052, -0.004], [0.050, 0.005], [0.042, 0.011], [0.030, 0.014], [0.019, 0.013], [0.010, 0.007], [0.003, -0.004], [0, -0.014]], pos: number[] = [], uv: number[] = [], idx: number[] = [], rows = prof.map(([o, z]) => oval(0.112 + o, 0.162 + o, 0.085 + o).map(([x, y]) => [x, y, z])), n = rows[0].length; for (const r of rows) for (const [x, y, z] of r) { pos.push(x, y, z); uv.push(x, y); } for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); } return finish(pos, null, uv, idx); }
{ const y = -0.52, m = T(0, y, wall(y) + 0.027).multiply(new THREE.Matrix4().makeRotationX(Math.atan((wall(y + 0.1) - wall(y - 0.1)) / 0.2))); side.push({ mat: PANEL, geo: move(frame(), m) }); const s = new THREE.Shape(oval(0.114, 0.164, 0.087).map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ShapeGeometry(s, 8); g.translate(0, 0, -0.013); side.push({ mat: PANE, geo: move(g, m), bare: true }, { mat: PANEL, geo: move(box(0.218, 0.085, 0.004, 0.0018, 0, 0.125, -0.009, 2), m) }); }          // each with its blind
// above the bins the ceiling curves over the aisle, with a line of light along its edge
add(PANEL, sheet([[0.314, -0.18], [0.345, -0.06], [0.450, 0.06], [0.540, 0.28], [0.560, 0.55], [0.555, 1.10]], 0.016, SPAN, 0.004, 44, 0, 2)); add(GLOW, box(SPAN, 0.008, 0.026, 0.0035, 0, 0.338, -0.105, 2), true); add(DARK, box(SPAN, 0.012, 2.6, 0.004, 0, FLOOR - 0.006, -0.10, 2));
/* a seat, facing -x: its shell, a fluted leather back like the case's own flutes, a headrest and an arm */
function seat(z: number, arm: boolean): Part[] {
  const p: Part[] = [], turn = new THREE.Matrix4().makeRotationY(-Math.PI / 2), put = (mat: string, g: THREE.BufferGeometry) => p.push({ mat, geo: move(g, new THREE.Matrix4().makeTranslation(0, FLOOR, z).multiply(turn)) }), flute = (t: number) => 0.074 + 0.030 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 0.009 * Math.max(0, Math.cos(t * Math.PI * 2 * 6.5)) ** 8;
  put(LEA, sheet([[0.455, 0.035], [0.62, 0.012], [0.80, -0.022], [0.965, -0.058]], flute, 0.440, 0.030, 64, 0, 4, 0.034)); put(LEA, sheet([[0.985, -0.040], [1.06, -0.056], [1.150, -0.078]], (t) => 0.052 + 0.026 * Math.sin(Math.PI * t), 0.330, 0.028, 48, 0, 6, 0.034)); put(DARK, sheet([[0.40, -0.040], [0.62, -0.062], [0.86, -0.098], [1.00, -0.118], [1.090, -0.126]], (t) => 0.034 - 0.012 * t, 0.425, 0.014, 44, 0, 4, 0.070));
  put(LEA, sheet([[0.415, -0.02], [0.430, 0.20], [0.425, 0.40], [0.395, 0.475]], 0.105, 0.445, 0.035, 14, 0, 3)); put(DARK, box(0.40, 0.09, 0.46, 0.03, 0, 0.315, 0.21, 4)); put(TRIM, box(0.030, 0.30, 0.05, 0.012, -0.15, 0.135, 0.17)); put(TRIM, box(0.030, 0.30, 0.05, 0.012, 0.15, 0.135, 0.17));
  for (const s of [-1, 1]) for (const o of sew(line(new V(s * 0.138, 0.995, -0.002), new V(s * 0.138, 1.140, -0.038), 0.008), new V(0, 0.2, 1), 0.0055, 0.0008)) put(THR, o.geo);
  if (arm) { put(PANEL, box(0.048, 0.030, 0.420, 0.013, 0.246, 0.640, 0.165, 6)); put(DARK, box(0.034, 0.30, 0.055, 0.014, 0.246, 0.485, 0.02)); put(TRIM, box(0.0495, 0.0035, 0.30, 0.0015, 0.246, 0.622, 0.165, 2)); } return p;
}
const chair = seat(0, true), moving = door(HINGE), far = (i: number) => new V(i * 9, 0, 0);          // one of each: src/scene/flight.ts sets out the rows
bakeAO([{ parts: still }, { parts: chair, at: far(1) }, { parts: side, at: far(2) }, { parts: moving, at: far(3) }], { reach: 0.24, rays: 28, floor: 0.10, power: 1.25 });
for (const p of [...gusset, ...rail, ...still, ...moving, ...chair, ...side]) { const U = p.geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / UV_SPAN + 0.5, U.getY(i) / UV_SPAN + 0.5); }
const M = (r: number, g: number, b: number, metal = 0, rough = 0.6) => ({ color: [r, g, b] as [number, number, number], metal, rough }), mats = { [TRIM]: M(0.4, 0.4, 0.4, 1, 0.26), [BLACK]: M(0.02, 0.02, 0.02), [CLOTH]: M(0.03, 0.03, 0.03), [PANEL]: M(0.7, 0.68, 0.64), [DARK]: M(0.05, 0.05, 0.05), [LEA]: M(0.25, 0.1, 0.04), [FABRIC]: M(0.05, 0.05, 0.05), [GLOW]: M(1, 0.8, 0.6), [PANE]: M(0.5, 0.6, 0.8), [THR]: M(0.6, 0.5, 0.4) };
await writeGLB('public/models/collar.glb', { name: 'COLLAR', kids: [{ name: 'GUSSET', parts: gusset }, { name: 'RAIL', parts: rail }] } as Branch, mats);
await writeGLB('public/models/flight.glb', { name: 'FLIGHT', kids: [{ name: 'CABIN', parts: still }, { name: 'BIN_DOOR', at: [0, HINGE[0], HINGE[1]], parts: moving }, { name: 'SEAT', parts: chair }, { name: 'SIDE', parts: side }] } as Branch, mats);
