/* Builds the Cabin 01 from the kit's starter dimensions and node names.
   npx tsx studio/cabin.ts  ->  public/models/cabin.glb

   Kit axes, in metres: x is the width (hinge at -x, latches at +x), y the length (wheels at -y, handle at +y),
   z the depth (base below the seam, lid above it). Every half is drawn as a tray whose open side is z = 0
   and whose face is at z = -D, then moved (base) or mirrored (lid). */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tidy, writeGLB, type Branch, type Part } from './glb.ts';

const W = 0.19, L = 0.275, D = 0.115;      // half width, half length, depth of one half
const R = 0.052, E = 0.024;                // corner radius seen from the front, radius of the long edge
const HINGE: [number, number, number] = [-0.1948, 0, D];
const V = THREE.Vector3;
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
/** A flat (or softly crowned) panel filling the outline from inset d. up: which way it faces. */
function panel(d: number, z: number, up: 1 | -1, crown = 0, grid = 1): THREE.BufferGeometry {
  const st = outline(18), pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], rings = 14;
  for (let k = 0; k <= rings; k++) {
    const t = 1 - k / rings;
    for (const s of st) {
      const x = (s.c[0] + Math.cos(s.a) * (R - d)) * t, y = (s.c[1] + Math.sin(s.a) * (R - d)) * t;
      const h = crown * (1 - t * t) ** 2, dh = crown * 2 * (1 - t * t) * 2 * t;
      const rr = Math.hypot(x, y) || 1e-6, edge = rr / Math.max(t, 1e-4);
      pos.push(x, y, z + up * h);
      const nv = new V((x / rr) * (dh / edge), (y / rr) * (dh / edge), up).normalize();
      nor.push(nv.x, nv.y, nv.z); uv.push(x * grid, y * grid);
    }
  }
  const n = st.length;
  for (let k = 0; k < rings; k++) for (let i = 0; i < n - 1; i++) {
    const a = k * n + i, b = a + n;
    if (up > 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return finish(pos, nor, uv, idx);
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
const crownAt = (x: number, y: number) => {                 // height of the face panel at x, y (matches panel())
  const w = W - FACE_D, l = L - FACE_D, r = R - FACE_D, ax = Math.abs(x), ay = Math.abs(y);
  let lo = 0, hi = 1;                                       // the outline shrunk by t passes through the point: solve for t
  for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2, qx = ax - t * (w - r), qy = ay - t * (l - r), d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r * t; if (d > 0) lo = t; else hi = t; }
  return CROWN * (1 - hi * hi) ** 2;
};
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
  const [cx, cy, a0] = cs[corner], nu = 72, nv = 44, turn = 0.56, dEnd = E * 0.60, RIM = 0.0021;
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
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const warp = (t: number) => { const x = t * 2 - 1; return 0.5 + 0.5 * Math.sign(x) * (1 - (1 - Math.abs(x)) ** 1.8); };
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const s = warp(i / nu) * 2 - 1, t = warp(j / nv), p = at(s, t); pos.push(p.x, p.y, p.z); uv.push(p.x + p.z, p.y - p.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return finish(pos, null, uv, idx);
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
  const head = lathe([[0, 0.0006], [r * 0.72, 0.0006], [r * 0.95, 0.0002], [r, -0.0006]], 20);
  const slot = box(r * 1.15, 0.0003, r * 0.26, 0.0001, 0, 0.00062, 0, 1), slot2 = box(r * 0.26, 0.0003, r * 1.15, 0.0001, 0, 0.00062, 0, 1);
  return [{ mat: 'Satin titanium edge', geo: move(head, m) }, { mat: 'Carbon polymer', geo: move(slot, m) }, { mat: 'Carbon polymer', geo: move(slot2, m) }];
}
/** A tube with a rounded cross-section that follows a curve. */
function tube(curve: THREE.Curve<THREE.Vector3>, a: number, b: number, up: THREE.Vector3, seg = 40, power = 2.6, ends = true): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], m = 22;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), tan = curve.getTangentAt(t), side = new V().crossVectors(tan, up).normalize(), u2 = new V().crossVectors(side, tan).normalize();
    const e = ends ? Math.min(1, Math.min(t, 1 - t) / 0.05) : 1, sc = 0.7 + 0.3 * Math.sin((e * Math.PI) / 2);
    for (let j = 0; j <= m; j++) { const th = (j / m) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), x = Math.sign(c) * Math.abs(c) ** (2 / power) * a * sc, y = Math.sign(s) * Math.abs(s) ** (2 / power) * b * sc; const q = p.clone().addScaledVector(side, x).addScaledVector(u2, y); pos.push(q.x, q.y, q.z); uv.push(t * 0.2, (j / m) * 0.06); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < m; j++) { const a0 = i * (m + 1) + j, b0 = a0 + m + 1; idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1); }
  const g = finish(pos, null, uv, idx), N = g.attributes.normal;                         // close the shading seam
  for (let i = 0; i <= seg; i++) { const a0 = i * (m + 1), b0 = a0 + m, n = new V().fromBufferAttribute(N, a0).add(new V().fromBufferAttribute(N, b0)).normalize(); N.setXYZ(a0, n.x, n.y, n.z); N.setXYZ(b0, n.x, n.y, n.z); }
  return g;
}

/* ---------- assemble one half ---------- */
const SHELL = 'Graphite anodized alloy', TRIM = 'Satin titanium edge', BLACK = 'Carbon polymer', CLOTH = 'Charcoal textile', RUBBER = 'Wheel rubber', HUB = 'Turned alloy';
function half(isLid: boolean) {
  const shell: Part[] = [], guards: Part[] = [], lining: Part[] = [], frame: Part[] = [];
  shell.push({ mat: SHELL, geo: sweep(shellProfile(), OUT, R, true) });
  shell.push({ mat: SHELL, geo: panel(FACE_D, -D, -1, CROWN) });
  for (let i = 0; i < 11; i++) shell.push({ mat: SHELL, geo: flute(-0.19 + i * 0.038, i === 0 || i === 10 ? 0.112 : 0.142) });
  // the frame at the seam: an extruded rail with a machined line down its middle
  frame.push({ mat: TRIM, geo: sweep([{ d: 0.0105, z: -0.0006 }, { d: 0.0002, z: -0.0006 }, { d: -0.0010, z: -0.0009 }, { d: -0.0018, z: -0.0018 }, { d: -0.0018, z: -0.0034 }, { d: -0.0008, z: -0.0042 }, { d: -0.0008, z: -0.0046 }, { d: -0.0018, z: -0.0054 }, { d: -0.0018, z: -0.0076 }, { d: -0.0010, z: -0.0086 }, { d: 0.0010, z: -0.0090 }], OUT, R, true) });
  frame.push({ mat: TRIM, geo: sweep([{ d: 0.0105, z: -0.0006 }, { d: 0.0112, z: -0.0014 }, { d: 0.0112, z: -0.0080 }], OUT, R) });
  if (!isLid) frame.push({ mat: RUBBER, geo: sweep(arc(8, (t) => ({ d: 0.0036 + 0.0032 * t, z: -0.0008 + 0.0013 * Math.sin(t * Math.PI) })), OUT, R) });
  // cloth: walls, a soft turn and the floor. The base floor sits higher to leave room for the handle rails
  const floor = isLid ? -(D - 0.014) : -(D - 0.027), rr = 0.013, inset = 0.0118;
  lining.push({ mat: CLOTH, geo: sweep([{ d: inset, z: -0.0076 }, ...Array.from({ length: 9 }, (_, i) => ({ d: inset, z: -0.009 + (floor + rr + 0.009) * (i / 8) })), ...arc(8, (t) => ({ d: inset + rr * (1 - Math.cos((t * Math.PI) / 2)), z: floor + rr - rr * Math.sin((t * Math.PI) / 2) })).slice(1)], OUT, R) });
  lining.push({ mat: CLOTH, geo: panel(inset + rr, floor, 1) });
  // piping and a stitched line where the wall meets the floor panel
  lining.push({ mat: BLACK, geo: sweep(arc(8, (t) => ({ d: inset + rr + 0.004 - 0.0016 * Math.cos(t * Math.PI), z: floor + 0.0019 * Math.sin(t * Math.PI) })), OUT, R) });
  const per = OUT[OUT.length - 1].s;
  if (isLid) for (let i = 0; i < 230; i++) {                      // the stitches themselves
    const s = (i / 230) * per, k = OUT.findIndex((o, j) => j > 0 && o.s >= s), a = OUT[k - 1], b = OUT[k], t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0, d = R - (inset + rr + 0.0095);
    const pa = new V(a.c[0] + Math.cos(a.a) * d, a.c[1] + Math.sin(a.a) * d, 0), pb = new V(b.c[0] + Math.cos(b.a) * d, b.c[1] + Math.sin(b.a) * d, 0), dir = pb.clone().sub(pa).normalize(), p = pa.lerp(pb, t);
    lining.push({ mat: TRIM, geo: move(box(0.0042, 0.0008, 0.0008, 0.0004, 0, 0, 0, 1), T(p.x, p.y, floor + 0.0002).multiply(aim(new V(1, 0, 0), dir))) });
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
const place = (parts: Part[], m: THREE.Matrix4) => parts.map((p) => ({ mat: p.mat, geo: move(p.geo, m) }));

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
    p.push({ mat: RUBBER, geo: move(lathe([[0.0195, -0.0072], [r - 0.003, -0.0072], [r - 0.0009, -0.0062], [r, -0.0040], [r, 0.0040], [r - 0.0009, 0.0062], [r - 0.003, 0.0072], [0.0200, 0.0074], [0.0195, 0.0062]], 64), m) });
    p.push({ mat: HUB, geo: move(lathe([[0.0196, 0.0056], [0.0188, 0.0064], [0.0176, 0.0060], [0.0168, 0.0052], [0.004, 0.0046], [0.0034, 0.0056], [0, 0.0058]], 64), m) });
    p.push({ mat: BLACK, geo: move(lathe([[0, -0.0070], [0.0196, -0.0070]], 32), m) });
  }
  return p;
}

/* ---------- a latch: a recessed frame split at the seam, and a flap that turns on a barrel ---------- */
const LY = 0.142, X0 = W;
function ring(side: 1 | -1): Part[] {                                // side 1: lid half of the frame
  const hw = 0.0335, up = 0.0235, dn = 0.0325, r = 0.0095, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const h = side > 0 ? up : dn, path: [number, number, number, number][] = [];       // y, z, outward y, outward z
  path.push([hw, 0.0011 * side, 1, 0]);
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); path.push([hw - r + Math.cos(a) * r, side * (h - r + Math.sin(a) * r), Math.cos(a), side * Math.sin(a)]); }
  for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * (Math.PI / 2); path.push([-(hw - r) + Math.cos(a) * r, side * (h - r + Math.sin(a) * r), Math.cos(a), side * Math.sin(a)]); }
  path.push([-hw, 0.0011 * side, -1, 0]);
  const prof: [number, number][] = [[0.0014, -0.004], [0.0010, 0.0016], [0.0002, 0.0030], [-0.0018, 0.0036], [-0.0042, 0.0033], [-0.0054, 0.0020], [-0.0058, -0.0030]];
  for (const q of path) for (const [o, x] of prof) { pos.push(X0 + x, q[0] + q[2] * o, q[1] + q[3] * o); uv.push(q[0] + o, q[1]); }
  const n = prof.length;
  for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; if (side < 0) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const plate = box(0.003, hw * 2 - 0.006, h - 0.0025, 0.0012, X0 + 0.0002, 0, side * (h / 2 - 0.0012), 2);
  return [{ mat: SHELL, geo: finish(pos, null, uv, idx) }, { mat: BLACK, geo: plate }];
}
const PIV = { x: X0 + 0.0042, z: 0.0128 };
function flap(): Part[] {                                            // drawn around its own barrel
  const p: Part[] = [], rod = (r: number, len: number, y: number, mat: string) => p.push({ mat, geo: move(lathe([[0, -len / 2], [r - 0.0006, -len / 2], [r, -len / 2 + 0.0006], [r, len / 2 - 0.0006], [r - 0.0006, len / 2], [0, len / 2]], 28), T(0, y, 0)) });
  rod(0.0043, 0.026, 0, TRIM);
  p.push({ mat: TRIM, geo: box(0.0042, 0.0262, 0.010, 0.0012, 0.0004, 0, -0.0060) });
  p.push({ mat: TRIM, geo: box(0.0044, 0.0480, 0.0285, 0.0021, 0.0008, 0, -0.0232, 5) });
  p.push({ mat: BLACK, geo: box(0.0040, 0.020, 0.0030, 0.0012, 0.0012, 0, -0.0385) });
  return p;
}
const knuckles = (): Part[] => [-1, 1].map((s) => ({ mat: HUB, geo: move(lathe([[0, -0.006], [0.0037, -0.006], [0.0043, -0.0054], [0.0043, 0.0054], [0.0037, 0.006], [0, 0.006]], 28), T(PIV.x, s * 0.0198, PIV.z)) }));

/* ---------- handles ---------- */
function carry(mid: THREE.Vector3, along: THREE.Vector3, out: THREE.Vector3, span: number, rise: number): Part[] {
  const p: Part[] = [], up = new V().crossVectors(along, out), at = (a: number, o: number) => mid.clone().addScaledVector(along, a).addScaledVector(out, o);
  const c = new THREE.CatmullRomCurve3([at(-span, 0.006), at(-span * 0.93, rise * 0.62), at(-span * 0.62, rise * 0.93), at(0, rise), at(span * 0.62, rise * 0.93), at(span * 0.93, rise * 0.62), at(span, 0.006)], false, 'centripetal');
  p.push({ mat: BLACK, geo: tube(c, 0.0085, 0.0052, up, 56) });
  const basis = new THREE.Matrix4().makeBasis(along, out, up);
  for (const s of [-1, 1]) {
    const o = at(s * span, 0), m = T(o.x, o.y, o.z).multiply(basis);
    p.push({ mat: TRIM, geo: move(box(0.034, 0.0052, 0.024, 0.0022, s * 0.003, 0.0012, 0), m) });
    p.push({ mat: TRIM, geo: move(box(0.0185, 0.015, 0.0205, 0.0036, 0, 0.0080, 0), m) });
    p.push(...screw(at(s * (span + 0.0145), 0.0040), out, 0.0024));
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
      { name: 'BASE_SHELL', parts: [...place([...b.shell, ...b.guards], toBase), ...cup, ...shiftY(ring(-1), LY, toBase), ...shiftY(ring(-1), -LY, toBase)] },
      { name: 'BASE_FRAME', parts: [...place(b.frame, toBase), ...hinges] },
      { name: 'BASE_LINING', parts: place(b.lining, toBase) },
      { name: 'WHEEL_BASE_L', parts: pod(-0.132, 0.045) }, { name: 'WHEEL_BASE_R', parts: pod(0.132, 0.045) },
      { name: 'CARRY_SIDE', parts: carry(new V(W - 0.001, 0, 0.066), new V(0, 1, 0), new V(1, 0, 0), 0.062, 0.030) },
      { name: 'CARRY_TOP', parts: carry(new V(0, L - 0.0008, 0.070), new V(1, 0, 0), new V(0, 1, 0), 0.066, 0.034) },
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
  [CLOTH]: { color: [0.035, 0.038, 0.04], metal: 0, rough: 0.9 }, [RUBBER]: { color: [0.012, 0.013, 0.015], metal: 0, rough: 0.82 },
} as const;
await writeGLB('public/models/cabin.glb', root, mats as never, { hinge: HINGE });
