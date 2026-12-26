/* Builds the Cabin 01 from the kit's starter dimensions and node names.
   npx tsx studio/cabin.ts  ->  public/models/cabin.glb

   Kit axes, in metres: x is the width (hinge at -x, latches at +x), y the length (wheels at -y, handle at +y),
   z the depth (base below the seam, lid above it). Every half is drawn as a tray whose open side is z = 0
   and whose face is at z = -D, then moved (base) or mirrored (lid). */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bakeAO } from './ao.ts';
import { tidy, writeGLB, type Branch, type Part } from './glb.ts';

const W = 0.19, L = 0.275, D = 0.115;      // half width, half length, depth of one half
const R = 0.052, E = 0.024;                // corner radius seen from the front, radius of the long edge
const HINGE: [number, number, number] = [-0.1948, 0, D];
const V = THREE.Vector3, UV_SPAN = 4;
type P2 = { d: number; z: number };         // d: inset from the outline, z: height

/* ---------- the outline: a rounded rectangle walked once around ---------- */
type Stop = { c: [number, number]; a: number; s: number };
function outline(seg = 18, w = W, l = L, r = R): Stop[] {
  const out: Stop[] = [];
  const cs: [number, number, number][] = [[w - r, l - r, 0], [-(w - r), l - r, 90], [-(w - r), -(l - r), 180], [w - r, -(l - r), 270]];
  let s = 0;
  cs.forEach(([x, y, a0], i) => {
    for (let k = 0; k <= seg; k++) {
      out.push({ c: [x, y], a: THREE.MathUtils.degToRad(a0 + (90 * k) / seg), s });
      if (k < seg) s += (r * Math.PI) / 2 / seg;
    }
    s += i % 2 === 0 ? 2 * (w - r) : 2 * (l - r);
  });
  out.push({ ...out[0], a: out[0].a + Math.PI * 2, s });
  return out;
}

/** Sweep a profile around the outline. Normals come from the profile, so round edges are truly round. */
function sweep(profile: P2[], stops = outline(), r = R, flip = false): THREE.BufferGeometry {
  const n = profile.length, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const tn = profile.map((_, i) => {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)];
    const t = new THREE.Vector2(-(b.d - a.d), b.z - a.z).normalize();   // along the profile, d measured inward
    return flip ? new THREE.Vector2(-t.y, t.x) : new THREE.Vector2(t.y, -t.x);
  });
  let v = 0;
  const vs = profile.map((p, i) => (i ? (v += Math.hypot(p.d - profile[i - 1].d, p.z - profile[i - 1].z)) : 0));
  for (const st of stops) {
    const cx = Math.cos(st.a), cy = Math.sin(st.a);
    profile.forEach((p, i) => {
      pos.push(st.c[0] + cx * (r - p.d), st.c[1] + cy * (r - p.d), p.z);
      nor.push(cx * tn[i].x, cy * tn[i].x, tn[i].y);
      uv.push(st.s, vs[i]);
    });
  }
  for (let i = 0; i < stops.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + n;
    if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1);
    else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return finish(pos, nor, uv, idx);
}
function finish(pos: number[], nor: number[] | null, uv: number[], idx: number[]) {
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

/* ---------- one half of the shell ---------- */
const arc = (n: number, f: (t: number) => P2) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const bump = (z: number, at: number, half: number, h: number) => (Math.abs(z - at) < half ? h * Math.cos(((z - at) / half) * (Math.PI / 2)) ** 2 : 0);
const FLUTES_WALL = [-0.043, -0.0595, -0.076];
const wallD = (z: number) => 0.0035 * Math.max(0, -z / D) - FLUTES_WALL.reduce((a, f) => a + bump(z, f, 0.0032, 0.0014), 0);
const edgeD0 = 0.0035 * ((D - E) / D);
function shellProfile(): P2[] {
  const p: P2[] = [{ d: 0.0032, z: -0.0085 }, { d: 0.0004, z: -0.0088 }];
  for (let i = 0; i <= 74; i++) { const z = -0.0094 - (D - E - 0.0094) * (i / 74); p.push({ d: wallD(z), z }); }
  p.push(...arc(12, (t) => ({ d: edgeD0 + E * (1 - Math.cos((t * Math.PI) / 2)), z: -(D - E) - E * Math.sin((t * Math.PI) / 2) })).slice(1));
  return p;
}
const FACE_D = edgeD0 + E;
const CROWN = 0.0022;
const crownAt = (x: number, y: number) => CROWN * (Math.max(0, 1 - (x / (W - FACE_D)) ** 2) * Math.max(0, 1 - (y / (L - FACE_D)) ** 2)) ** 2;          // height of the face at x, y (matches panel())
/** The big face: one smooth swell on an even grid, so the brushed grain never breaks. */
function face(nx = 44, ny = 64): THREE.BufferGeometry {
  const w = W - FACE_D, l = L - FACE_D, r = R - FACE_D, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], ease = (t: number) => Math.sin((t * Math.PI) / 2) * 0.35 + t * 0.65;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    let x = w * ease((i / nx) * 2 - 1), y = l * ease((j / ny) * 2 - 1); const cx = Math.abs(x) - (w - r), cy = Math.abs(y) - (l - r);
    if (cx > 0 && cy > 0) { const m = Math.max(cx, cy), k = m / Math.hypot(cx, cy); x = Math.sign(x) * (w - r + cx * k); y = Math.sign(y) * (l - r + cy * k); }          // square corner onto round corner
    const u = x / w, v = y / l, fu = Math.max(0, 1 - u * u), fv = Math.max(0, 1 - v * v), n = new V((CROWN * 4 * fu * fv * fv * u) / w, (CROWN * 4 * fv * fu * fu * v) / l, -1).normalize();
    pos.push(x, y, -D - crownAt(x, y)); nor.push(n.x, n.y, n.z); uv.push(x, y);
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return finish(pos, nor, uv, idx);
}
const OUT = outline(18);
/** A shallow flute pressed out of the face: a soft swell with rounded ends that meets the sheet without a crease. */
function flute(y: number, half: number, w = 0.0047, h = 0.0026): THREE.BufferGeometry {
  const nx = 72, ny = 16, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  
  for (let i = 0; i <= nx; i++) {
    const s = -1 + (2 * i) / nx, x = Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.6) * half;
    const end = Math.min(1, (half - Math.abs(x)) / 0.016), taper = Math.sin((end * Math.PI) / 2) ** 0.9;
    for (let j = 0; j <= ny; j++) {
      const q = -1 + (2 * j) / ny, ww = w * (0.35 + 0.65 * taper);
      const zc = D + crownAt(x, y + q * ww);
      pos.push(x, y + q * ww, -(zc + h * taper * Math.cos((q * Math.PI) / 2) ** 1.6 - 0.00012)); uv.push(x, y + q * ww);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return finish(pos, null, uv, idx);
}

/** A corner guard: the shell's own surface, lifted by its thickness. On the face it is cut on the diagonal through the corner's centre. */
function cap(corner: number, o: { ext: number; bow: number; wall: number; lift: number; end: number }): THREE.BufferGeometry {
  const cs: [number, number, number][] = [[W - R, L - R, 0], [-(W - R), L - R, 90], [-(W - R), -(L - R), 180], [W - R, -(L - R), 270]];
  const [cx, cy, a0] = cs[corner], nu = 96, nv = 60, turn = 0.56, dEnd = E * 0.60, RIM = 0.0021;
  const at = (s: number, t: number) => {
    // s: -1..1 around the corner. The middle part turns, the rest runs along the straight sides
    const k = Math.min(1, Math.abs(s) / turn), u = Math.max(0, (Math.abs(s) - turn) / (1 - turn)), over = u * o.ext;
    const a = THREE.MathUtils.degToRad(a0 + 45 + Math.sign(s) * k * 45), run = a + (Math.sign(s) * Math.PI) / 2;
    const dIn = R - 0.0001 - (R - dEnd) * u ** o.bow, m = Math.cos(Math.max(0, (Math.abs(s) - 0.15) / 0.85) * (Math.PI / 2)) ** 2;
    const zTop = -(D - E) + o.wall * (o.end + (1 - o.end) * m);
    // walk the profile: up the wall, over the edge, onto the face
    const face = Math.max(0, dIn - edgeD0 - E), th1 = face > 0 ? Math.PI / 2 : Math.acos(Math.max(-1, 1 - (dIn - edgeD0) / E)), l1 = zTop + (D - E), l2 = E * th1, len = l1 + l2 + face, q = t * len;
    let d: number, z: number, nx: number, nz: number;
    if (q < l1) { z = zTop - q; d = 0.0035 * (-z / D); nx = 1; nz = 0; }
    else if (q < l1 + l2) { const th = (q - l1) / E; d = edgeD0 + E * (1 - Math.cos(th)); z = -(D - E) - E * Math.sin(th); nx = Math.cos(th); nz = -Math.sin(th); }
    else { d = edgeD0 + E + (q - l1 - l2); z = -D - crownAt(Math.abs(cx) + Math.abs(Math.cos(a)) * (R - d) - Math.abs(Math.cos(run)) * over, Math.abs(cy) + Math.abs(Math.sin(a)) * (R - d) - Math.abs(Math.sin(run)) * over); nx = 0; nz = -1; }
    const near = Math.min(t * len, (1 - t) * len * (face > 0 ? 0.8 : 1), ((1 - Math.abs(s)) * o.ext) / (1 - turn)), rim = Math.min(1, near / RIM), lift = o.lift * Math.sqrt(1 - (1 - rim) ** 2) - 0.0003;
    const rr = R - d + nx * lift;
    return new V(cx + Math.cos(a) * rr + Math.cos(run) * over, cy + Math.sin(a) * rr + Math.sin(run) * over, z + nz * lift);
  };
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], e = 0.004;
  const warp = (t: number) => { const x = t * 2 - 1; return 0.5 + 0.5 * Math.sign(x) * (1 - (1 - Math.abs(x)) ** 1.8); };
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const s = warp(i / nu) * 2 - 1, t = warp(j / nv), p = at(s, t); pos.push(p.x, p.y, p.z); uv.push(p.x + p.z, p.y - p.z);
    const n = at(Math.min(1, s + e), t).sub(at(Math.max(-1, s - e), t)).cross(at(s, Math.min(1, t + e)).sub(at(s, Math.max(0, t - e)))).normalize().negate(); if (!(n.lengthSq() > 0.5)) n.set(Math.cos(THREE.MathUtils.degToRad(a0 + 45)), Math.sin(THREE.MathUtils.degToRad(a0 + 45)), 0); nor.push(n.x, n.y, n.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return finish(pos, nor, uv, idx);
}

/* ---------- small parts ---------- */
const box = (w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0, seg = 4) => { const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5)); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); if (ax > ay && ax > az) U.setXY(i, P.getY(i), P.getZ(i)); else if (ay > az) U.setXY(i, P.getX(i), P.getZ(i)); else U.setXY(i, P.getX(i), P.getY(i)); } return tidy(g.translate(x, y, z)); };
const lathe = (pts: [number, number][], seg = 40) => tidy(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg));
const move = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { g.applyMatrix4(m); if (m.determinant() < 0) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 2)); i.setX(k + 2, a); } } return g; };
const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const aim = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from, to.clone().normalize()));
const Y = new V(0, 1, 0);
/** A countersunk screw facing n, sitting on p. */
function screw(p: THREE.Vector3, n: THREE.Vector3, r = 0.0031): Part[] {
  const m = T(p.x, p.y, p.z).multiply(aim(Y, n));
  const head = lathe([[0, 0.0010], [r * 0.45, 0.00095], [r * 0.78, 0.0006], [r * 0.97, 0.0001], [r * 1.02, -0.0008]], 28);
  const slot = box(r * 1.15, 0.0003, r * 0.26, 0.0001, 0, 0.00092, 0, 1), slot2 = box(r * 0.26, 0.0003, r * 1.15, 0.0001, 0, 0.00092, 0, 1);
  return [{ mat: 'Turned alloy', geo: move(head, m) }, { mat: 'Carbon polymer', geo: move(slot, m) }, { mat: 'Carbon polymer', geo: move(slot2, m) }];
}
const LIN = 'Wool lining', LEA = 'Cognac leather', BRS = 'Brushed brass', THR = 'Linen thread';
const SHELL = 'Graphite anodized alloy', TRIM = 'Satin titanium edge', BLACK = 'Carbon polymer', RUBBER = 'Wheel rubber', HUB = 'Turned alloy';
/* ---------- sewing kit: threads, zips, bindings, letters ---------- */
type Spot = { p: THREE.Vector3; t: THREE.Vector3 };
const Z = new V(0, 0, 1);
/** One sewn thread: a tiny capsule that dips into the cloth at both ends. */
const threadGeo = (len: number, r: number) => { const c = new THREE.CatmullRomCurve3([new V(-len / 2, 0, -r * 0.9), new V(-len * 0.3, 0, r * 0.45), new V(len * 0.3, 0, r * 0.45), new V(len / 2, 0, -r * 0.9)]); return tidy(new THREE.TubeGeometry(c, 3, r, 4)); };
const onto = (o: Spot, n: THREE.Vector3) => { const y = new V().crossVectors(n, o.t).normalize(), z = new V().crossVectors(o.t, y).normalize(); return new THREE.Matrix4().makeBasis(o.t, y, z).setPosition(o.p); };
function sew(spots: Spot[], n: THREE.Vector3 | ((o: Spot) => THREE.Vector3) = Z, len = 0.0034, r = 0.00042, mat = THR): Part[] { return spots.map((o) => ({ mat, geo: move(threadGeo(len, r), onto(o, typeof n === 'function' ? n(o) : n)) })); }
const line = (a: THREE.Vector3, b: THREE.Vector3, pitch = 0.0050): Spot[] => { const l = a.distanceTo(b), n = Math.max(1, Math.round(l / pitch)), t = b.clone().sub(a).normalize(); return Array.from({ length: n }, (_, i) => ({ p: a.clone().lerp(b, (i + 0.5) / n), t: t.clone() })); };
/** Even steps along the outline, inset by d. */
function around(d: number, z: number, pitch: number, from = 0, to = 1): Spot[] {
  const pts = OUT.map((o) => new V(o.c[0] + Math.cos(o.a) * (R - d), o.c[1] + Math.sin(o.a) * (R - d), z)), acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L0 = acc[acc.length - 1], n = Math.round((L0 * (to - from)) / pitch), out: Spot[] = []; let k = 1;
  for (let i = 0; i < n; i++) { const s = L0 * (from + ((to - from) * (i + 0.5)) / n); while (acc[k] < s) k++; const f = (s - acc[k - 1]) / (acc[k] - acc[k - 1]); out.push({ p: pts[k - 1].clone().lerp(pts[k], f), t: pts[k].clone().sub(pts[k - 1]).normalize() }); } return out;
}
/** A metal zip lying on z: interlocked teeth on two tapes, and a slider with a leather pull. */
function zip(sp: Spot[], slider: number, pull = 1): Part[] {
  const out: Part[] = [];
  sp.forEach((o, i) => { const s = i % 2 ? 1 : -1, g = new THREE.BoxGeometry(0.00125, 0.0034, 0.0015), P = g.attributes.position; for (let k = 0; k < P.count; k++) if (P.getY(k) * s < 0) P.setX(k, P.getX(k) * 0.72); g.computeVertexNormals(); out.push({ mat: BRS, geo: move(tidy(g.translate(0, s * 0.0008, 0.0009)), onto(o, Z)) }); });
  const a = sp[Math.round(slider * (sp.length - 1))], m = onto(a, Z), add = (mat: string, g: THREE.BufferGeometry) => out.push({ mat, geo: move(g, m) });
  add(BRS, box(0.0105, 0.0082, 0.0016, 0.0007, 0, 0, 0.0027)); add(BRS, box(0.0090, 0.0080, 0.0012, 0.0005, 0, 0, 0.0002)); add(BRS, box(0.0062, 0.0018, 0.0022, 0.0008, 0, 0, 0.0042, 3));
  add(BRS, box(0.0125, 0.0050, 0.0010, 0.0005, pull * 0.0085, 0, 0.0046, 3)); add(LEA, box(0.0300, 0.0072, 0.0020, 0.0009, pull * 0.0275, 0, 0.0040, 4));
  for (const y of [-0.0024, 0.0024]) for (let k = 0; k < 6; k++) out.push({ mat: THR, geo: move(threadGeo(0.0026, 0.00028), m.clone().multiply(T(pull * (0.0175 + k * 0.0038), y, 0.0050))) });
  return out;
}
/** A soft rectangle of cloth: raised in the middle, sewn down at its edges. x is up when the lid is open. */
function pad(x0: number, x1: number, y0: number, y1: number, z: number, h: number, mat: string, lip = 0, nx = 26, ny = 34, seed = 1, corner = 0): Part {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], e = (t: number) => Math.sin(Math.min(1, t * 7) * Math.PI / 2);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const u = i / nx, v = j / ny, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v, edge = e(v) * e(1 - v) * (lip ? e(u) : e(u) * e(1 - u)), soft = 0.75 + 0.25 * Math.sin(Math.PI * v) + 0.10 * Math.sin(x * 210 * seed + y * 60) * Math.sin(y * 95 + seed); let px = x, py = y; if (corner) { const cx = Math.abs(x) - (x1 - corner), cy = Math.abs(y) - (y1 - corner), l = Math.hypot(cx, cy); if (cx > 0 && cy > 0 && l > corner) { px = Math.sign(x) * (x1 - corner + (cx / l) * corner); py = Math.sign(y) * (y1 - corner + (cy / l) * corner); } } pos.push(px, py, z + 0.0004 + h * edge * soft * (lip ? 0.55 + 0.45 * u : 1)); uv.push(px, py); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return { mat, geo: finish(pos, null, uv, idx) };
}
/** A flat leather piece cut to a shape, with a rounded cut edge. */
function cutout(shape: THREE.Shape, z: number, thick = 0.0016, mat = LEA): Part { const g = new THREE.ExtrudeGeometry(shape, { depth: thick - 0.0005, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelOffset: -0.0005, bevelSegments: 3, curveSegments: 10 }), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), P.getY(i)); return { mat, geo: tidy(g.translate(0, 0, z)) }; }
const round = (x0: number, x1: number, y0: number, y1: number, r: number) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false); s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); return s; };
/** The wordmark, cut as solid letters. Drawn in a 1-high box, reading along +x. */
function wordmark(h: number, depth: number, mat: string): Part[] {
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
function binding(a: THREE.Vector3, b: THREE.Vector3, wide: number, thick: number, face: THREE.Vector3, sewn = 0.32): Part[] {
  const along = b.clone().sub(a).normalize(), side = new V().crossVectors(along, face).normalize(), m = new THREE.Matrix4().makeBasis(along, side, face).setPosition(a.clone().add(b).multiplyScalar(0.5)), l = a.distanceTo(b), top = thick / 2 + 0.0001, off = side.clone().multiplyScalar(wide * sewn).addScaledVector(face, top);
  return [{ mat: LEA, geo: move(box(l, wide, thick, Math.min(thick, wide) * 0.48, 0, 0, 0, 5), m) }, ...sew(line(a.clone().add(off).addScaledVector(along, 0.004), b.clone().add(off).addScaledVector(along, -0.004)), face)];
}
const rivet = (p: THREE.Vector3, n: THREE.Vector3, r = 0.0030): Part => ({ mat: BRS, geo: move(lathe([[0, 0.0014], [r * 0.5, 0.00125], [r * 0.85, 0.0007], [r, 0], [r, -0.0008]], 24), T(p.x, p.y, p.z).multiply(aim(Y, n))) });
const LID_FLOOR = -0.054, BASE_FLOOR = -(D - 0.027), BAYS = [-0.068, 0.128];
/** Behind the lid: a zipped wall with a pocket, a leather patch and three sleeves. x is up when the lid is open, y runs to the right. */
function lidInside(): Part[] {
  const z = LID_FLOOR, p: Part[] = [];
  p.push(pad(-(W - 0.0150), W - 0.0150, -(L - 0.0150), L - 0.0150, z - 0.0004, 0.0010, LIN, 0, 90, 130, 0.4, R - 0.0150));
  p.push({ mat: LEA, geo: sweep(arc(10, (t) => ({ d: 0.0125 + 0.0036 * (1 - Math.cos(t * Math.PI)), z: z + 0.0030 * Math.sin(t * Math.PI) })), OUT, R) }, ...sew(around(0.0225, z + 0.0004, 0.0050)));
  p.push({ mat: BLACK, geo: sweep([{ d: 0.0238, z: z + 0.0002 }, { d: 0.0242, z: z + 0.0008 }, { d: 0.0368, z: z + 0.0008 }, { d: 0.0372, z: z + 0.0002 }], OUT, R) }, ...zip(around(0.0305, z + 0.0007, 0.00155), 0.115), ...sew(around(0.0252, z + 0.0008, 0.0046), Z, 0.0028, 0.0003), ...sew(around(0.0358, z + 0.0008, 0.0046), Z, 0.0028, 0.0003));
  // the zipped pocket: a leather frame with a zip inside it
  { const f = round(0.0955, 0.1225, -0.128, 0.128, 0.006), h = round(0.1035, 0.1145, -0.119, 0.119, 0.004); f.holes.push(new THREE.Path(h.getPoints(10))); p.push(cutout(f, z + 0.0006, 0.0018)); p.push({ mat: BLACK, geo: box(0.0125, 0.240, 0.0012, 0.0004, 0.109, 0, z + 0.0008) }); p.push(...zip(line(new V(0.109, -0.119, z + 0.0012), new V(0.109, 0.119, z + 0.0012), 0.00155), 0.93, -1));
    for (const x of [0.0985, 0.1195]) p.push(...sew(line(new V(x, -0.123, z + 0.0026), new V(x, 0.123, z + 0.0026)))); for (const y of [-0.1245, 0.1245]) p.push(...sew(line(new V(0.0995, y, z + 0.0026), new V(0.1185, y, z + 0.0026)))); }
  // the patch
  { p.push(cutout(round(0.0160, 0.0580, -0.054, 0.054, 0.005), z + 0.0006, 0.0020)); const q = z + 0.0028; for (const y of [-0.0515, 0.0515]) p.push(...sew(line(new V(0.021, y, q), new V(0.053, y, q)))); for (const x of [0.0185, 0.0555]) p.push(...sew(line(new V(x, -0.049, q), new V(x, 0.049, q)))); p.push(...wordmark(0.0105, 0.0006, BRS).map((g) => ({ mat: g.mat, geo: move(g.geo, new THREE.Matrix4().makeBasis(new V(0, 1, 0), new V(1, 0, 0).negate().multiplyScalar(-1), new V(0, 0, 1)).setPosition(0.037, 0, q - 0.0001)) }))); }
  // three sleeves
  const x0 = -0.134, x1 = -0.040, ys = [-0.200, -0.076, 0.050, 0.200];
  for (let i = 0; i < 3; i++) { p.push(pad(x0, x1, ys[i], ys[i + 1], z + 0.0006, 0.0060, LIN, 1, 26, 40, i + 1)); p.push(...binding(new V(x1, ys[i] + 0.001, z + 0.0068), new V(x1, ys[i + 1] - 0.001, z + 0.0068), 0.0110, 0.0030, Z, i === 9 ? 0 : 0.30)); }
  for (const [i, y] of ys.entries()) { p.push(...binding(new V(x0 - 0.002, y, z + 0.0026), new V(x1 + 0.0055, y, z + 0.0056), 0.0100, 0.0026, Z, 0.30), ...sew(line(new V(x0, y - 0.003, z + 0.0042), new V(x1, y - 0.003, z + 0.0070)))); p.push(rivet(new V(x1 + 0.0015, y, z + 0.0090), Z, 0.0032)); void i; }
  p.push(...binding(new V(x0 - 0.002, ys[0] - 0.005, z + 0.0020), new V(x0 - 0.002, ys[3] + 0.005, z + 0.0020), 0.0110, 0.0026, Z, 0.30));
  return p;
}
/** The base: leather in the corners, two felt walls that make three rooms, loops for the straps. */
function baseInside(inset: number, rr: number): Part[] {
  const z = BASE_FLOOR, p: Part[] = [], reach = inset + rr;
  const pts = (d: number) => OUT.map((o) => new V(o.c[0] + Math.cos(o.a) * (R - d), o.c[1] + Math.sin(o.a) * (R - d), 0));
  { const seg = 19, P = pts(reach + 0.001); for (let c = 0; c < 4; c++) { const a = P.slice(c * seg, c * seg + seg), first = a[0], last = a[seg - 1], sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1, ext = 0.026, h = c % 2 === 0; const s = new THREE.Shape(), q0 = h ? new V(first.x, first.y - sy * ext, 0) : new V(first.x - sx * ext, first.y, 0), q1 = h ? new V(last.x - sx * ext, last.y, 0) : new V(last.x, last.y - sy * ext, 0); s.moveTo(q0.x, q0.y); a.forEach((v) => s.lineTo(v.x, v.y)); s.lineTo(q1.x, q1.y); p.push(cutout(s, z + 0.0004)); const mid = q0.clone().add(q1).multiplyScalar(0.5), inw = new V(first.x + 0, last.y, 0).sub(mid).normalize().multiplyScalar(0.0032), up = z + 0.0022; const A = q0.clone().lerp(q1, 0.05).add(inw).setZ(up), B2 = q0.clone().lerp(q1, 0.95).add(inw).setZ(up); p.push(...sew(line(A, B2))); } }
  const hx = W - inset - 0.0005;
  for (const y of BAYS) {
    const top = z + 0.062; p.push({ mat: LIN, geo: box(hx * 2, 0.0062, 0.060, 0.0029, 0, y, z + 0.030, 5) });
    p.push(...binding(new V(-hx, y, top - 0.0005), new V(hx, y, top - 0.0005), 0.0092, 0.0098, Z, 0));                     // leather over the top edge
    for (const s of [-1, 1]) p.push(...sew(line(new V(-hx + 0.006, y + s * 0.00475, top - 0.0022), new V(hx - 0.006, y + s * 0.00475, top - 0.0022)), new V(0, s, 0)));
    for (const x of [-hx + 0.012, hx - 0.012]) for (const s of [-1, 1]) p.push(rivet(new V(x, y + s * 0.0032, z + 0.016), new V(0, s, 0), 0.0034));
  }
  for (const y of STRAPS) for (const s of [-1, 1]) { const x = s * (W - inset - 0.0008); p.push({ mat: LEA, geo: box(0.0026, 0.034, 0.026, 0.0012, x, y, z + 0.030, 4) }); for (const dy of [-0.0135, 0.0135]) p.push(...sew(line(new V(x - s * 0.0014, y + dy, z + 0.0195), new V(x - s * 0.0014, y + dy, z + 0.0405)), new V(-s, 0, 0))); p.push(rivet(new V(x - s * 0.0012, y - 0.007, z + 0.0365), new V(-s, 0, 0), 0.0028), rivet(new V(x - s * 0.0012, y + 0.007, z + 0.0365), new V(-s, 0, 0), 0.0028)); }
  return p;
}
const STRAPS = [-0.018, 0.078];

/* ---------- assemble one half ---------- */
function half(isLid: boolean) {
  const shell: Part[] = [], guards: Part[] = [], lining: Part[] = [], frame: Part[] = [];
  shell.push({ mat: SHELL, geo: sweep(shellProfile(), OUT, R, true) });
  shell.push({ mat: SHELL, geo: face(), bare: true });
  for (let i = 0; i < 11; i++) shell.push({ mat: SHELL, geo: flute(-0.19 + i * 0.038, i === 0 || i === 10 ? 0.112 : 0.142) });
  if (isLid) { const m = new THREE.Matrix4().makeBasis(new V(-1, 0, 0), new V(0, 1, 0), new V(0, 0, -1)).setPosition(0, 0.2145, -D - 0.0020); shell.push({ mat: TRIM, geo: box(0.056, 0.0125, 0.0022, 0.0010, 0, 0.2145, -D - 0.0018, 4) }, ...wordmark(0.0052, 0.0004, BLACK).map((g) => ({ mat: g.mat, geo: move(g.geo, m.clone().multiply(T(0, 0, 0.0010))) }))); }
  // the frame at the seam: an extruded rail with a machined line down its middle
  frame.push({ mat: TRIM, geo: sweep([{ d: 0.0105, z: -0.0006 }, { d: 0.0002, z: -0.0006 }, { d: -0.0010, z: -0.0009 }, { d: -0.0018, z: -0.0018 }, { d: -0.0018, z: -0.0034 }, { d: -0.0008, z: -0.0042 }, { d: -0.0008, z: -0.0046 }, { d: -0.0018, z: -0.0054 }, { d: -0.0018, z: -0.0076 }, { d: -0.0010, z: -0.0086 }, { d: 0.0010, z: -0.0090 }], OUT, R, true) });
  frame.push({ mat: TRIM, geo: sweep([{ d: 0.0105, z: -0.0006 }, { d: 0.0112, z: -0.0014 }, { d: 0.0112, z: -0.0080 }], OUT, R) });
  if (!isLid) frame.push({ mat: RUBBER, geo: sweep(arc(8, (t) => ({ d: 0.0036 + 0.0032 * t, z: -0.0008 + 0.0013 * Math.sin(t * Math.PI) })), OUT, R) });
  // wool on the walls, a soft turn, leather where the walls meet the floor and along the rim
  const floor = isLid ? -(D - 0.014) : BASE_FLOOR, rr = 0.013, inset = 0.0118, low = isLid ? LID_FLOOR - 0.004 : floor + rr;
  lining.push({ mat: LIN, geo: sweep([{ d: inset, z: -0.0076 }, ...Array.from({ length: 13 }, (_, i) => ({ d: inset, z: -0.009 + (low + 0.009) * (i / 12) })), ...(isLid ? [] : arc(8, (t) => ({ d: inset + rr * (1 - Math.cos((t * Math.PI) / 2)), z: floor + rr - rr * Math.sin((t * Math.PI) / 2) })).slice(1))], OUT, R) });
  lining.push({ mat: LEA, geo: sweep(arc(10, (t) => ({ d: 0.0108 + 0.0030 * Math.sin(t * Math.PI), z: -0.0052 - 0.0060 * t })), OUT, R) }, ...sew(around(inset + 0.0002, -0.0145, 0.0050), (o) => new V(-o.t.y, o.t.x, 0)));
  if (isLid) lining.push(...lidInside());
  else {
    lining.push(pad(-(W - inset - rr), W - inset - rr, -(L - inset - rr), L - inset - rr, floor - 0.0004, 0.0005, LIN, 0, 90, 140, 0.4), { mat: LEA, geo: sweep(arc(8, (t) => ({ d: inset + rr + 0.004 - 0.0018 * Math.cos(t * Math.PI), z: floor + 0.0021 * Math.sin(t * Math.PI) })), OUT, R) });
    lining.push(...baseInside(inset, rr));
  }
  // guards: metal at the top corners, black polymer around the wheels
  for (const c of [0, 1, 2, 3]) {
    const foot = c > 1;
    guards.push({ mat: foot ? BLACK : SHELL, geo: cap(c, foot ? { ext: 0.046, bow: 1.0, wall: 0.052, lift: 0.0030, end: 0.42 } : { ext: 0.038, bow: 1.0, wall: 0.038, lift: 0.0024, end: 0.34 }) });
    const sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1, cx = sx * (W - R), cy = sy * (L - R);
    const l = foot ? 0.0028 : 0.0022;
    for (const a of [20, 70]) { const q = THREE.MathUtils.degToRad(a), rad = R - 0.0305; guards.push(...screw(new V(cx + sx * Math.cos(q) * rad, cy + sy * Math.sin(q) * rad, -D - l), new V(0, 0, -1))); }
    if (!foot) { const q = Math.SQRT1_2; guards.push(...screw(new V(cx + sx * q * (R + l - 0.0028), cy + sy * q * (R + l - 0.0028), -(D - E) + 0.024), new V(sx * q, sy * q, 0))); }
  }
  return { shell, guards, lining, frame };
}
const toBase = T(0, 0, D), toLid = T(-HINGE[0], -HINGE[1], 0).multiply(new THREE.Matrix4().makeScale(1, 1, -1));
const place = (parts: Part[], m: THREE.Matrix4) => parts.map((p) => ({ ...p, geo: move(p.geo, m) }));

/* ---------- wheels: a mount, a turning fork and two tyres with turned hubs ---------- */
function pod(x: number, z: number): Part[] {
  const p: Part[] = [], y0 = -L;
  p.push({ mat: BLACK, geo: box(0.060, 0.020, 0.052, 0.009, x, y0 - 0.003, z) });
  p.push({ mat: TRIM, geo: move(lathe([[0, 0], [0.0165, 0], [0.0175, 0.0008], [0.0175, 0.0032], [0, 0.0032]], 36), T(x, y0 - 0.0166, z)) });
  const cy = y0 - 0.0430, r = 0.0262;
  p.push({ mat: BLACK, geo: box(0.017, 0.034, 0.030, 0.007, x, y0 - 0.031, z) });
  p.push({ mat: BLACK, geo: box(0.050, 0.011, 0.034, 0.005, x, y0 - 0.0195, z) });
  for (const s of [-1, 1]) {
    const m = T(x + s * 0.0165, cy, z).multiply(new THREE.Matrix4().makeRotationZ((-s * Math.PI) / 2));
    p.push({ mat: RUBBER, geo: move(lathe([[0.0195, -0.0072], [r - 0.003, -0.0072], [r - 0.0009, -0.0062], [r, -0.0044], [r, -0.0026], [r - 0.0010, -0.0022], [r - 0.0010, -0.0014], [r, -0.0010], [r, 0.0010], [r - 0.0010, 0.0014], [r - 0.0010, 0.0022], [r, 0.0026], [r, 0.0044], [r - 0.0009, 0.0062], [r - 0.003, 0.0072], [0.0200, 0.0074], [0.0195, 0.0062]], 64), m) });
    p.push({ mat: HUB, geo: move(lathe([[0.0196, 0.0056], [0.0188, 0.0064], [0.0176, 0.0060], [0.0168, 0.0052], [0.004, 0.0046], [0.0034, 0.0056], [0, 0.0058]], 64), m) });
    p.push({ mat: BLACK, geo: move(lathe([[0, -0.0070], [0.0196, -0.0070]], 32), m) });
  }
  return p;
}

/* ---------- a latch: a recessed frame split at the seam, and a flap that turns on a barrel ---------- */
const LY = 0.142, X0 = W;
function ring(side: 1 | -1): Part[] {                                // side 1: lid half of the frame
  const hw = 0.0340, up = 0.0240, dn = 0.0330, r = 0.0100, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], K = 18;
  const h = side > 0 ? up : dn, path: [number, number, number, number, number][] = [];       // y, z, outward y, outward z, run
  path.push([hw - 0, 0.0006 * side, 1, 0, 0]);
  for (let i = 0; i <= K; i++) { const a = (i / K) * (Math.PI / 2); path.push([hw - r + Math.cos(a) * r, side * (h - r + Math.sin(a) * r), Math.cos(a), side * Math.sin(a), 0]); }
  for (let i = 0; i <= K; i++) { const a = Math.PI / 2 + (i / K) * (Math.PI / 2); path.push([-(hw - r) + Math.cos(a) * r, side * (h - r + Math.sin(a) * r), Math.cos(a), side * Math.sin(a), 0]); }
  path.push([-hw, 0.0006 * side, -1, 0, 0]); for (let i = 1; i < path.length; i++) path[i][4] = path[i - 1][4] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  // o: outward from the ring, x: height off the shell. A flat land with a rounded shoulder on both sides
  const prof: [number, number][] = [[0.0016, -0.0040]], q = (cx: number, cz: number, rad: number, a0: number, a1: number, n: number) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; prof.push([cx + Math.cos(a) * rad, cz + Math.sin(a) * rad]); } };
  q(-0.0002, 0.0026, 0.0018, 0, Math.PI / 2, 7); q(-0.0044, 0.0030, 0.0014, Math.PI / 2, Math.PI, 7); prof.push([-0.0060, -0.0030]);
  const n = prof.length, pn = prof.map((_, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  for (const p of path) prof.forEach(([o, x], j) => { pos.push(X0 + x, p[0] + p[2] * o, p[1] + p[3] * o); nor.push(pn[j][1], p[2] * pn[j][0], p[3] * pn[j][0]); uv.push(p[4], o + x); });
  for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; if (side < 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const flip = nor.slice(); const g = (() => { try { return finish(pos, nor, uv, idx); } catch { return finish(pos, flip.map((v) => -v), uv, idx); } })();
  const plate = box(0.0040, hw * 2 - 0.009, h - 0.0044, 0.0010, X0 + 0.0003, 0, side * (h / 2 - 0.0020), 3);
  return [{ mat: TRIM, geo: g }, { mat: BLACK, geo: plate }];
}
const PIV = { x: X0 + 0.0058, z: 0.0132 };
function flap(): Part[] {                                            // drawn around its own barrel
  const p: Part[] = [], rod = (r: number, len: number, y: number, mat: string) => p.push({ mat, geo: move(lathe([[0, -len / 2], [r - 0.0006, -len / 2], [r, -len / 2 + 0.0006], [r, len / 2 - 0.0006], [r - 0.0006, len / 2], [0, len / 2]], 36), T(0, y, 0)) });
  rod(0.0043, 0.026, 0, TRIM);
  p.push({ mat: TRIM, geo: box(0.0036, 0.0262, 0.0110, 0.0011, 0.0004, 0, -0.0062, 4) });
  p.push({ mat: TRIM, geo: box(0.0042, 0.0490, 0.0290, 0.0020, 0.0006, 0, -0.0238, 6) });
  p.push({ mat: TRIM, geo: box(0.0012, 0.0420, 0.0215, 0.0006, 0.0026, 0, -0.0228, 4) });                          // a second, finer plate on top
  p.push({ mat: TRIM, geo: box(0.0050, 0.0440, 0.0030, 0.0014, 0.0018, 0, -0.0376, 5) });                          // the lip a finger lifts
  // a key lock in the middle
  const m = T(0.0031, 0, -0.0228).multiply(aim(Y, new V(1, 0, 0)));
  p.push({ mat: HUB, geo: move(lathe([[0.0040, 0.0002], [0.0040, 0.0010], [0.0046, 0.0013], [0.0053, 0.0010], [0.0055, 0], [0.0055, -0.0006]], 40), m) }, { mat: BRS, geo: move(lathe([[0, 0.0005], [0.0038, 0.0005], [0.0040, 0.0003], [0.0040, -0.0004]], 36), m) }, { mat: BLACK, geo: box(0.0003, 0.0008, 0.0046, 0.0001, 0.0037, 0, -0.0228, 1) }, { mat: BLACK, geo: box(0.0003, 0.0018, 0.0016, 0.0001, 0.0037, 0, -0.0218, 1) });
  return p;
}
/** Three number wheels in a small plate, set between a latch and the handle. */
function dials(y: number, z: number): Part[] {
  const p: Part[] = [{ mat: TRIM, geo: box(0.0040, 0.0290, 0.0150, 0.0016, X0 + 0.0010, y, z, 5) }, { mat: BLACK, geo: box(0.0010, 0.0225, 0.0094, 0.0004, X0 + 0.0029, y, z, 2) }];
  const SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 4: 'fgbc' }, bar: Record<string, [number, number, number, number]> = { a: [0, 1, 1, 0], b: [0.5, 0.5, 0, 1], c: [0.5, -0.5, 0, 1], d: [0, -1, 1, 0], e: [-0.5, -0.5, 0, 1], f: [-0.5, 0.5, 0, 1], g: [0, 0, 1, 0] };
  '014'.split('').forEach((n, i) => {
    const yy = y + (i - 1) * 0.0072, r = 0.0062, pts: [number, number][] = [[0, -0.0027], [r - 0.0006, -0.0027], [r, -0.0021], [r, 0.0021], [r - 0.0006, 0.0027], [0, 0.0027]];
    const w = lathe(pts, 60), P = w.attributes.position; for (let k = 0; k < P.count; k++) { const a = Math.atan2(P.getZ(k), P.getX(k)), q = Math.hypot(P.getX(k), P.getZ(k)); if (q > r - 0.0003) { const f = 1 - 0.045 * Math.max(0, Math.cos(a * 10 + Math.PI)) ** 6; P.setX(k, P.getX(k) * f); P.setZ(k, P.getZ(k) * f); } } w.computeVertexNormals();
    p.push({ mat: BLACK, geo: move(w, T(X0 - 0.0014, yy, z)) }); const s = 0.0011;
    for (const c of SEG[n]) { const [a, b, hz, vt] = bar[c]; p.push({ mat: THR, geo: box(0.0002, 0.00026 + hz * s, 0.00026 + vt * s, 0.00005, X0 + 0.00485, yy + a * s, z + b * s, 1) }); }
  });
  return p;
}
const knuckles = (): Part[] => [-1, 1].map((s) => ({ mat: HUB, geo: move(lathe([[0, -0.006], [0.0037, -0.006], [0.0043, -0.0054], [0.0043, 0.0054], [0.0037, 0.006], [0, 0.006]], 28), T(PIV.x, s * 0.0198, PIV.z)) }));

/* ---------- handles ---------- */
/** A closed, softly squared bar that follows a curve, with rounded ends. */
function grip(c: THREE.Curve<THREE.Vector3>, t0: number, t1: number, wide: (u: number) => number, thick: (u: number) => number, up: THREE.Vector3, seg = 64, power = 2.8, cap = 0.05): { geo: THREE.BufferGeometry; at: (u: number, x: number, face: 1 | -1) => THREE.Vector3; tan: (u: number) => THREE.Vector3 } {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = 28, len = c.getLength() * (t1 - t0);
  const frame = (u: number) => { const t = t0 + (t1 - t0) * u, p = c.getPointAt(Math.min(1, Math.max(0, t))), tan = c.getTangentAt(Math.min(1, Math.max(0, t))), out = new V().crossVectors(up, tan).normalize(); return { p, tan, out }; };
  const us = Array.from({ length: seg + 1 }, (_, i) => { const x = (i / seg) * 2 - 1; return 0.5 + 0.5 * Math.sign(x) * (1 - (1 - Math.abs(x)) ** 1.5); });
  for (const u of us) { const { p, out } = frame(u), e = Math.min(1, Math.min(u, 1 - u) / cap), k = Math.sqrt(1 - (1 - e) ** 2) * 0.999 + 0.001; for (let j = 0; j <= m; j++) { const th = (j / m) * Math.PI * 2, a = Math.cos(th), b = Math.sin(th), x = (Math.sign(a) * Math.abs(a) ** (2 / power) * wide(u) * k) / 2, y = (Math.sign(b) * Math.abs(b) ** (2 / power) * thick(u) * k) / 2, q = p.clone().addScaledVector(up, x).addScaledVector(out, y); pos.push(q.x, q.y, q.z); uv.push(u * len, (j / m) * 0.05); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < m; j++) { const a0 = i * (m + 1) + j, b0 = a0 + m + 1; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
  const g = finish(pos, null, uv, idx), N = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a0 = i * (m + 1), b0 = a0 + m, n = new V().fromBufferAttribute(N, a0).add(new V().fromBufferAttribute(N, b0)).normalize(); N.setXYZ(a0, n.x, n.y, n.z); N.setXYZ(b0, n.x, n.y, n.z); }
  { const p0 = new V().fromBufferAttribute(g.attributes.position, (seg >> 1) * (m + 1)), n0 = new V().fromBufferAttribute(N, (seg >> 1) * (m + 1)), mid = frame(us[seg >> 1]).p; if (n0.dot(p0.sub(mid)) < 0) { const I = g.index!; for (let k = 0; k < I.count; k += 3) { const a = I.getX(k); I.setX(k, I.getX(k + 2)); I.setX(k + 2, a); } for (let k = 0; k < N.count; k++) N.setXYZ(k, -N.getX(k), -N.getY(k), -N.getZ(k)); } }
  return { geo: g, tan: (u) => frame(u).tan, at: (u, x, face) => { const { p, out } = frame(u), w = wide(u) / 2, y = (thick(u) / 2) * (1 - Math.min(0.999, Math.abs(x) / w) ** power) ** (1 / power); return p.clone().addScaledVector(up, x).addScaledVector(out, y * face); } };
}
/** The carry handle: padded leather, edge-stitched, held by two steel ends that turn on pins. */
function carry(mid: THREE.Vector3, along: THREE.Vector3, out: THREE.Vector3, span: number, rise: number): Part[] {
  const p: Part[] = [], up = new V().crossVectors(along, out), at = (a: number, o: number, u = 0) => mid.clone().addScaledVector(along, a).addScaledVector(out, o).addScaledVector(up, u), basis = new THREE.Matrix4().makeBasis(along, out, up), H = 0.0098;
  const c = new THREE.CatmullRomCurve3([at(-span - 0.005, H - 0.0002), at(-span, H), at(-span * 0.80, H + (rise - H) * 0.42), at(-span * 0.52, H + (rise - H) * 0.86), at(0, rise), at(span * 0.52, H + (rise - H) * 0.86), at(span * 0.80, H + (rise - H) * 0.42), at(span, H), at(span + 0.005, H - 0.0002)], false, 'centripetal');
  const L0 = c.getLength(), end = 0.0245 / L0, facing = (() => { const t = c.getTangentAt(0.5); return new V().crossVectors(up, t).dot(out) > 0 ? 1 : -1; })() as 1 | -1;
  const swell = (u: number) => Math.sin(Math.min(1, Math.min(u, 1 - u) / 0.22) * Math.PI / 2), g = grip(c, end * 0.84, 1 - end * 0.84, (u) => 0.0150 + 0.0060 * swell(u), (u) => 0.0066 + 0.0040 * swell(u), up, 72, 2.7, 0.012);
  p.push({ mat: LEA, geo: g.geo });
  const n = Math.round((L0 * (1 - 2 * end)) / 0.0050); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = 0.045 + (0.91 * (i + 0.5)) / n, w = (0.0150 + 0.0060 * swell(u)) / 2 - 0.0030, q = g.at(u, s * w, facing), q2 = g.at(u, s * (w - 0.0006), facing), t = g.tan(u), nn = new V().crossVectors(t, q2.sub(q)).normalize(); if (nn.dot(out) < 0) nn.negate(); p.push(...sew([{ p: q, t }], nn, 0.0034, 0.00040)); }
  for (const s of [-1, 1]) {
    const f = grip(c, s < 0 ? 0 : 1 - end, s < 0 ? end : 1, () => 0.0172, () => 0.0086, up, 26, 4.2, 0.10); p.push({ mat: TRIM, geo: f.geo });                                         // steel end over the leather
    const m = basis.clone().setPosition(at(s * span, 0)), put = (mat: string, geo: THREE.BufferGeometry) => p.push({ mat, geo: move(geo, m) });
    put(TRIM, box(0.0400, 0.0036, 0.0300, 0.0016, s * 0.0050, 0.0016, 0, 5)); put(TRIM, box(0.0360, 0.0014, 0.0260, 0.0007, s * 0.0050, 0.0036, 0, 4));                             // two-step base plate
    for (const u of [-1, 1]) { put(TRIM, box(0.0120, 0.0130, 0.0036, 0.0016, 0, 0.0078, u * 0.0112, 5)); }                                                                                  // ears
    put(HUB, lathe([[0, -0.0146], [0.0018, -0.0146], [0.0027, -0.0139], [0.0027, 0.0139], [0.0018, 0.0146], [0, 0.0146]], 28).rotateX(Math.PI / 2).translate(0, H, 0));                 // pin
    for (const u of [-1, 1]) p.push(...screw(at(s * (span + 0.0175), 0.0046, u * 0.0074), out, 0.0025));
  }
  return p;
}
function telescope(): { rails: Part[]; grip: Part[] } {
  const rails: Part[] = [], grip: Part[] = [], z = 0.0138;
  for (const s of [-1, 1]) {
    rails.push({ mat: TRIM, geo: box(0.015, 0.435, 0.0092, 0.003, s * 0.088, 0.060, z) });
    grip.push({ mat: HUB, geo: box(0.0112, 0.400, 0.0062, 0.002, s * 0.088, 0.078, z) });
  }
  grip.push({ mat: BLACK, geo: box(0.202, 0.0150, 0.0176, 0.0062, 0, 0.2852, z + 0.0004, 6) });
  grip.push({ mat: TRIM, geo: box(0.024, 0.0035, 0.0085, 0.0015, 0, 0.2925, z + 0.0004) });
  return { rails, grip };
}
const cup: Part[] = [{ mat: BLACK, geo: box(0.214, 0.0075, 0.0270, 0.0035, 0, L - 0.0008, 0.0142) }];

/* ---------- put it together ---------- */
const b = half(false), l = half(true), tel = telescope();
const hinges: Part[] = [];
for (const y of [-0.165, 0.165]) for (let i = 0; i < 5; i++) hinges.push({ mat: i % 2 ? HUB : TRIM, geo: move(lathe([[0, -0.0066], [0.0034, -0.0066], [0.0040, -0.0060], [0.0040, 0.0060], [0.0034, 0.0066], [0, 0.0066]], 24), T(HINGE[0], y + (i - 2) * 0.0135, HINGE[2])) });
for (const y of [-0.165, 0.165]) hinges.push({ mat: TRIM, geo: box(0.0022, 0.064, 0.020, 0.001, -W - 0.0022, y, D - 0.0135) });
const lidLeaf: Part[] = [-0.165, 0.165].map((y) => ({ mat: TRIM, geo: box(0.0022, 0.064, 0.020, 0.001, -W - 0.0022 - HINGE[0], y, 0.0135) }));
const latch = (y: number, name: string): Branch => ({ name, at: [PIV.x - HINGE[0], y, PIV.z], parts: flap() });
const shiftY = (parts: Part[], y: number, m: THREE.Matrix4) => place(parts, T(0, y, 0)).map((p) => ({ mat: p.mat, geo: move(p.geo, m) }));

const root: Branch = {
  name: 'UNPACK_CABIN_ROOT',
  kids: [
    { name: 'BASE', kids: [
      { name: 'BASE_SHELL', parts: [...place([...b.shell, ...b.guards], toBase), ...cup, ...shiftY(ring(-1), LY, toBase), ...shiftY(ring(-1), -LY, toBase), ...dials(0, 0.0968)] },
      { name: 'BASE_FRAME', parts: [...place(b.frame, toBase), ...hinges] },
      { name: 'BASE_LINING', parts: place(b.lining, toBase) },
      { name: 'WHEEL_BASE_L', parts: pod(-0.132, 0.045) }, { name: 'WHEEL_BASE_R', parts: pod(0.132, 0.045) },
      { name: 'CARRY_SIDE', parts: carry(new V(W - 0.001, 0, 0.066), new V(0, 1, 0), new V(1, 0, 0), 0.066, 0.0180) },
      { name: 'CARRY_TOP', parts: carry(new V(0, L - 0.0008, 0.070), new V(1, 0, 0), new V(0, 1, 0), 0.066, 0.0185) },
      { name: 'HANDLE_RAILS', parts: tel.rails },
      { name: 'TELESCOPIC_HANDLE', parts: tel.grip },
    ] },
    { name: 'LID_HINGE', at: HINGE, kids: [
      { name: 'LID_SHELL', parts: [...place([...l.shell, ...l.guards], toLid), ...lidLeaf, ...[LY, -LY].flatMap((y) => shiftY([...ring(1), ...knuckles()], y, T(-HINGE[0], 0, 0)))] },
      { name: 'LID_FRAME', parts: place(l.frame, toLid) },
      { name: 'LID_LINING', parts: place(l.lining, toLid) },
      { name: 'WHEEL_LID_L', parts: place(pod(-0.132, 0.185 - D), T(-HINGE[0], 0, 0)) }, { name: 'WHEEL_LID_R', parts: place(pod(0.132, 0.185 - D), T(-HINGE[0], 0, 0)) },
      latch(LY, 'LATCH_TOP'), latch(-LY, 'LATCH_FOOT'),
    ] },
  ],
};
const mats = {
  [SHELL]: { color: [0.095, 0.105, 0.11], metal: 1, rough: 0.34 }, [TRIM]: { color: [0.42, 0.42, 0.41], metal: 1, rough: 0.26 },
  [HUB]: { color: [0.30, 0.31, 0.32], metal: 1, rough: 0.3 }, [BLACK]: { color: [0.017, 0.018, 0.02], metal: 0, rough: 0.46 },
  [RUBBER]: { color: [0.012, 0.013, 0.015], metal: 0, rough: 0.82 },
  [LIN]: { color: [0.05, 0.05, 0.055], metal: 0, rough: 0.95 }, [LEA]: { color: [0.25, 0.10, 0.04], metal: 0, rough: 0.5 }, [BRS]: { color: [0.6, 0.42, 0.2], metal: 1, rough: 0.3 }, [THR]: { color: [0.6, 0.5, 0.4], metal: 0, rough: 0.8 },
} as const;
const flat = (b: Branch, at = new V()): { parts: Part[]; at: THREE.Vector3; receive: boolean }[] => { const o = at.clone().add(new V(...(b.at ?? [0, 0, 0]))); return [{ parts: b.parts ?? [], at: o, receive: b.name !== 'TELESCOPIC_HANDLE' }, ...(b.kids ?? []).flatMap((k) => flat(k, o))]; };
for (const k of root.kids!) bakeAO(flat(k));
for (const k of root.kids!) for (const g of flat(k)) for (const p of g.parts) { const U = p.geo.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / UV_SPAN + 0.5, U.getY(i) / UV_SPAN + 0.5); }          // metres, squeezed into 0..1 so they pack small
for (const k of root.kids!) for (const g of [k, ...(k.kids ?? [])]) { const by: Record<string, number> = {}; for (const p of g.parts ?? []) by[p.mat] = (by[p.mat] ?? 0) + p.geo.index!.count / 3; if (g.parts) console.log(g.name, Object.entries(by).map(([m, n]) => `${m.split(' ')[1]} ${Math.round(n / 1000)}k`).join(', ')); }
await writeGLB('public/models/cabin.glb', root, mats as never, { hinge: HINGE });
