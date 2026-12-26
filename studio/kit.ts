/* The workbench shared by the model builders: boxes, lathes, thread, zips, leather. Metres. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tidy, type Part } from './glb.ts';

const V = THREE.Vector3;
export const LIN = 'Wool lining', LEA = 'Cognac leather', BRS = 'Brushed brass', THR = 'Linen thread';
export function finish(pos: number[], nor: number[] | null, uv: number[], idx: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (nor) {
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const f = g.clone(); f.computeVertexNormals(); let bad = 0;                       // the winding must agree with the drawn normals
    for (let i = 0; i < nor.length; i += 3) if (nor[i] * f.attributes.normal.getX(i / 3) + nor[i + 1] * f.attributes.normal.getY(i / 3) + nor[i + 2] * f.attributes.normal.getZ(i / 3) < -0.2) bad++;
    if (bad > nor.length / 3 / 20) throw new Error(`inside out: ${bad} of ${nor.length / 3}`);
  } else g.computeVertexNormals();
  return g;
}

export const box = (w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0, seg = 4) => { const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5)); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); if (ax > ay && ax > az) U.setXY(i, P.getY(i), P.getZ(i)); else if (ay > az) U.setXY(i, P.getX(i), P.getZ(i)); else U.setXY(i, P.getX(i), P.getY(i)); } return tidy(g.translate(x, y, z)); };
export const lathe = (pts: [number, number][], seg = 40) => tidy(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
export const move = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { g.applyMatrix4(m); if (m.determinant() < 0) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 2)); i.setX(k + 2, a); } } return g; };
export const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
export const aim = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from, to.clone().normalize()));
export const Y = new V(0, 1, 0);
export type Spot = { p: THREE.Vector3; t: THREE.Vector3 };
export const Z = new V(0, 0, 1);
/** One sewn thread: a tiny capsule that dips into the cloth at both ends. */
export const threadGeo = (len: number, r: number) => { const c = new THREE.CatmullRomCurve3([new V(-len / 2, 0, -r * 0.9), new V(-len * 0.3, 0, r * 0.45), new V(len * 0.3, 0, r * 0.45), new V(len / 2, 0, -r * 0.9)]); return tidy(new THREE.TubeGeometry(c, 3, r, 4)); };
export const onto = (o: Spot, n: THREE.Vector3) => { const y = new V().crossVectors(n, o.t).normalize(), z = new V().crossVectors(o.t, y).normalize(); return new THREE.Matrix4().makeBasis(o.t, y, z).setPosition(o.p); };
export function sew(spots: Spot[], n: THREE.Vector3 | ((o: Spot) => THREE.Vector3) = Z, len = 0.0034, r = 0.00042, mat = THR): Part[] { return spots.map((o) => ({ mat, geo: move(threadGeo(len, r), onto(o, typeof n === 'function' ? n(o) : n)) })); }
export const line = (a: THREE.Vector3, b: THREE.Vector3, pitch = 0.0050): Spot[] => { const l = a.distanceTo(b), n = Math.max(1, Math.round(l / pitch)), t = b.clone().sub(a).normalize(); return Array.from({ length: n }, (_, i) => ({ p: a.clone().lerp(b, (i + 0.5) / n), t: t.clone() })); };
/** A metal zip lying on z: interlocked teeth on two tapes, and a slider with a leather pull. */
export function zip(sp: Spot[], slider: number, pull = 1): Part[] {
  const out: Part[] = [];
  sp.forEach((o, i) => { const s = i % 2 ? 1 : -1, g = new THREE.BoxGeometry(0.00125, 0.0034, 0.0015), P = g.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) * s < 0) P.setX(k, P.getX(k) * 0.72); g.computeVertexNormals(); out.push({ mat: BRS, geo: move(tidy(g.translate(0, s * 0.0008, 0.0009)), onto(o, Z)) }); });
  const a = sp[Math.round(slider * (sp.length - 1))], m = onto(a, Z), add = (mat: string, g: THREE.BufferGeometry) => out.push({ mat, geo: move(g, m) });
  add(BRS, box(0.0105, 0.0082, 0.0016, 0.0007, 0, 0, 0.0027)); add(BRS, box(0.0090, 0.0080, 0.0012, 0.0005, 0, 0, 0.0002)); add(BRS, box(0.0062, 0.0018, 0.0022, 0.0008, 0, 0, 0.0042, 3));
  add(BRS, box(0.0125, 0.0050, 0.0010, 0.0005, pull * 0.0085, 0, 0.0046, 3)); add(LEA, box(0.0300, 0.0072, 0.0020, 0.0009, pull * 0.0275, 0, 0.0040, 4));
  for (const y of [-0.0024, 0.0024]) for (let k = 0; k < 6; k++) out.push({ mat: THR, geo: move(threadGeo(0.0026, 0.00028), m.clone().multiply(T(pull * (0.0175 + k * 0.0038), y, 0.0050))) });
  return out;
}
/** A flat leather piece cut to a shape, with a rounded cut edge. */
export function cutout(shape: THREE.Shape, z: number, thick = 0.0016, mat = LEA): Part { const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 0.0005, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelOffset: -0.0005, bevelSegments: 3, curveSegments: 10 }), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), P.getY(i)); return { mat, geo: tidy(g.translate(0, 0, z)) }; }
export const round = (x0: number, x1: number, y0: number, y1: number, r: number) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false); s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); return s; };
/** The wordmark, cut as solid letters. Drawn in a 1-high box, reading along +x. */
export function wordmark(h: number, depth: number, mat: string): Part[] {
  const w = 0.155, S = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; }, glyphs: { s: THREE.Shape[]; a: number }[] = [];
  const u = new THREE.Shape(); u.moveTo(0, 1); u.lineTo(0, 0.36); u.absarc(0.36, 0.36, 0.36, Math.PI, Math.PI * 2, false); u.lineTo(0.72, 1); u.lineTo(0.72 - w, 1); u.lineTo(0.72 - w, 0.36); u.absarc(0.36, 0.36, 0.36 - w, 0, Math.PI, true); u.lineTo(w, 1); glyphs.push({ s: [u], a: 0.72 });
  glyphs.push({ s: [S([[0, 0], [w, 0], [w, 0.72], [0.60, 0], [0.76, 0], [0.76, 1], [0.76 - w, 1], [0.76 - w, 0.28], [0.16, 1], [0, 1]])], a: 0.76 });
  const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(w, 0); p.lineTo(w, 0.36); p.lineTo(0.38, 0.36); p.absarc(0.38, 0.68, 0.32, -Math.PI / 2, Math.PI / 2, false); p.lineTo(0, 1); const ph = new THREE.Path(); ph.moveTo(w, 0.36 + w * 0.9); ph.lineTo(w, 1 - w * 0.9); ph.lineTo(0.38, 1 - w * 0.9); ph.absarc(0.38, 0.68, 0.32 - w * 0.9, Math.PI / 2, -Math.PI / 2, true); p.holes.push(ph); glyphs.push({ s: [p], a: 0.70 });
  const a = S([[0, 0], [0.165, 0], [0.245, 0.22], [0.605, 0.22], [0.685, 0], [0.85, 0], [0.505, 1], [0.345, 1]]), ah = new THREE.Path(); ah.moveTo(0.295, 0.355); ah.lineTo(0.425, 0.76); ah.lineTo(0.555, 0.355); a.holes.push(ah); glyphs.push({ s: [a], a: 0.85 });
  const c = new THREE.Shape(), ca = 0.80; c.absarc(0.5, 0.5, 0.5, ca, Math.PI * 2 - ca, false); c.absarc(0.5, 0.5, 0.5 - w, Math.PI * 2 - ca, ca, true); glyphs.push({ s: [c], a: 0.88 });
  glyphs.push({ s: [S([[0, 0], [w, 0], [w, 0.33], [0.27, 0.45], [0.57, 0], [0.76, 0], [0.375, 0.555], [0.74, 1], [0.55, 1], [w, 0.53], [w, 1], [0, 1]])], a: 0.74 });
  let x = 0; const out: THREE.BufferGeometry[] = []; for (const g of glyphs) { for (const s of g.s) out.push(new THREE.ExtrudeGeometry(s, { depth: depth / h, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2, curveSegments: 18 }).translate(x, 0, 0)); x += g.a + 0.17; }
  const wide = x - 0.17; return out.map((g) => ({ mat, geo: tidy(g.translate(-wide / 2, -0.5, 0).scale(h, h, h)) }));
}
/** A leather binding along a straight edge: a folded strip with a row of stitches on its face. */
export function binding(a: THREE.Vector3, b: THREE.Vector3, wide: number, thick: number, face: THREE.Vector3, sewn = 0.32): Part[] {
  const along = b.clone().sub(a).normalize(), side = new V().crossVectors(along, face).normalize(), m = new THREE.Matrix4().makeBasis(along, side, face).setPosition(a.clone().add(b).multiplyScalar(0.5)), l = a.distanceTo(b), top = thick / 2 + 0.0001, off = side.clone().multiplyScalar(wide * sewn).addScaledVector(face, top);
  return [{ mat: LEA, geo: move(box(l, wide, thick, Math.min(thick, wide) * 0.48, 0, 0, 0, 5), m) }, ...sew(line(a.clone().add(off).addScaledVector(along, 0.004), b.clone().add(off).addScaledVector(along, -0.004)), face)];
}
export const rivet = (p: THREE.Vector3, n: THREE.Vector3, r = 0.0030): Part => ({ mat: BRS, geo: move(lathe([[0, 0.0014], [r * 0.5, 0.00125], [r * 0.85, 0.0007], [r, 0], [r, -0.0008]], 24), T(p.x, p.y, p.z).multiply(aim(Y, n))) });
