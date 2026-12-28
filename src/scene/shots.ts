/* Every shot in the film, written as keyframes on the opening's progress (0..1, the brief's storyboard).
   Move a camera here; nothing else needs to change. Units are 10 cm, y = 0 is the top of the stone. */
import { clamp, lerp, mech, smooth, track, track3 } from './tracks.ts';
import type { Pose } from './cabin.ts';
import type { Growth } from './world.ts';
import type { Test } from './proof.ts';

export type Shot = {
  pose: Pose; lift: number; grow: Growth; eye: [number, number, number]; at: [number, number, number];
  fov: number; wide: number;                         // wide: the least horizontal angle, so tall screens still see the subject
  x: number; y: number;                              // where the subject sits: -1..1 across, -1..1 up
  env: number; turn: number; sun: number; blur: number; focus: number; exposure: number; shade: number; fade: number; bloom: number; veil: [number, number, number];          // darker air: left, right, bottom
  near?: number; lamp?: number; lampAt?: [number, number, number]; dust?: number; tall?: number; close?: boolean; glow?: number; test?: Test;       // tall: how much higher the subject sits on tall screens; for shots within the case; close: sharp shadows around the open case
};
export const NONE: Growth = { rock: 0, sea: 0, town: 0, plants: 0, inside: 0 };
export const KEY = -1.05;                            // the studio's light turned so the front shell sees the big window
export const CASE_X = -3.9;                          // where the suitcase stands before it tips over

const EYE = track3([
  [0.00, [-2.45, 2.55, 20.9]], [0.10, [-0.6, 2.45, 15.4]], [0.165, [2.75, 1.95, 6.6]], [0.215, [2.72, 2.05, 6.2]], [0.30, [3.5, 4.4, 10.6]], [0.40, [3.9, 6.2, 14.4]],
  [0.52, [3.45, 5.3, 12.6]], [0.64, [3.05, 4.25, 10.4]], [0.70, [2.62, 2.42, 5.3]], [0.735, [2.02, 1.42, 2.35]], [0.760, [1.46, 1.075, 0.90]], [0.785, [0.98, 1.035, 0.555]], [0.812, [0.50, 1.030, 0.435]],
  [0.860, [-0.02, 1.040, 0.600]], [0.915, [-0.22, 1.105, 0.960]], [0.965, [-0.16, 1.185, 1.260]], [1.00, [-0.14, 1.195, 1.300]],
]);
const AT = track3([
  [0.00, [CASE_X, 3.28, 0]], [0.10, [-1.7, 2.35, 0]], [0.165, [1.35, 1.20, 1.9]], [0.215, [1.30, 1.22, 1.9]], [0.30, [0.1, 1.9, -0.2]], [0.40, [0, 2.15, -0.3]],
  [0.52, [0, 1.85, -0.2]], [0.64, [0.05, 1.18, 0.0]], [0.70, [0.55, 1.08, 0.25]], [0.735, [0.80, 1.06, 0.45]], [0.760, [0.60, 1.055, 0.44]], [0.785, [0.10, 1.070, 0.34]], [0.812, [-0.60, 1.110, 0.02]],
  [0.860, [-0.88, 1.180, -0.36]], [0.915, [-0.58, 1.225, -0.50]], [0.965, [-0.24, 1.262, -0.52]], [1.00, [-0.21, 1.266, -0.52]],
]);
const FOV = track([[0, 24], [0.10, 25], [0.165, 24], [0.215, 24], [0.40, 28], [0.64, 27], [0.72, 31], [0.785, 46], [0.86, 45], [1, 41]]);
const WIDE = track([[0, 19], [0.10, 24], [0.165, 20], [0.215, 20], [0.40, 36], [0.64, 35], [0.72, 28], [0.785, 30], [1, 34]]);
const FOCUS = track([[0, 18.5], [0.10, 13.6], [0.165, 5.0], [0.215, 4.6], [0.30, 10.6], [0.40, 14.4], [0.52, 13.0], [0.64, 11.3], [0.70, 5.9], [1, 3]]);
const BLUR = track([[0, 0], [0.10, 0.6], [0.165, 1.7], [0.215, 1.7], [0.30, 0.7], [0.46, 1.3], [0.56, 1.8], [0.64, 1.8], [0.71, 1.0], [0.745, 0], [1, 0]]);

export function growth(p: number): Growth {
  return { rock: smooth(0.385, 0.500, p) * 0.35 + mech(0.385, 0.505, p) * 0.65, sea: smooth(0.440, 0.535, p), town: smooth(0.490, 0.605, p), plants: smooth(0.525, 0.630, p), inside: smooth(0.768, 0.790, p) };
}
export function film(p: number): Shot {
  const tip = mech(0.030, 0.135, p);
  return {
    pose: { yaw: lerp(-36, -90, smooth(0.0, 0.085, p)), lie: tip, lid: mech(0.235, 0.395, p), latch: mech(0.160, 0.212, p), explode: 0, handle: 0 }, lift: 0, grow: growth(p),
    eye: EYE(p), at: AT(p), fov: FOV(p), wide: WIDE(p), x: lerp(0.43, 0, smooth(0.03, 0.14, p)), y: lerp(0, 0.0, p),
    env: lerp(1, 0.62, smooth(0.36, 0.56, p)) + 0.9 * smooth(0.11, 0.16, p) * (1 - smooth(0.22, 0.30, p)), turn: lerp(KEY, 0.55, smooth(0.02, 0.14, p)) - 0.35 * smooth(0.22, 0.42, p), sun: lerp(0.5, 4.4, smooth(0.30, 0.56, p)) + 1.1 * smooth(0.77, 0.80, p),
    blur: BLUR(p), focus: FOCUS(p), exposure: lerp(1.35, 1.02, smooth(0.70, 0.80, p)), shade: 0.35 * (1 - smooth(0.05, 0.12, p)) + 0.42 * smooth(0.83, 0.92, p), fade: 1, bloom: lerp(0.10, 0.16, smooth(0.7, 0.8, p)), veil: [0, 0, 0.55 * smooth(0.83, 0.92, p)],
  };
}
/** The evening: the sun goes down over the coast while we stand there, the windows come on, then we back out through
    the arch and find the suitcase standing open in the dark, lit by its own village. */
export const hourAt = (t: number) => clamp((t - 0.05) / 0.47);
export function dusk(t: number, h: number): Shot {
  const out = smooth(0.62, 0.93, t), s = film(lerp(1, 0.655, out)), k = smooth(0.80, 1, t), walk = smooth(0, 0.60, t) * (1 - smooth(0.60, 0.74, t)), night = smooth(0.35, 0.95, h);
  s.eye[0] += 0.045 * walk; s.eye[1] += 0.045 * walk; s.eye[2] -= 0.10 * walk; s.at[0] -= 0.055 * walk; s.at[1] -= 0.012 * walk;
  s.eye = s.eye.map((v, i) => lerp(v, [2.6, 3.5, 10.4][i], k)) as Shot['eye']; s.at = s.at.map((v, i) => lerp(v, [0, 1.62, -0.4][i], k)) as Shot['at']; s.fov = lerp(s.fov, 30, k); s.wide = lerp(s.wide, 37, k);
  s.shade *= 1 - 0.75 * night; s.veil = s.veil.map((v) => v * (1 - 0.72 * night)) as Shot['veil'];
  s.env *= lerp(1, 0.55, night); s.turn = lerp(s.turn, -0.55, k); s.exposure = lerp(s.exposure, 1.30, smooth(0.25, 0.55, h)); s.bloom = lerp(s.bloom, 0.24, night); s.blur = lerp(s.blur, 0.55, k); s.focus = lerp(s.focus, 10.6, k); s.x = 0.10 * k;
  const dark = smooth(0.80, 0.94, t) * night; s.lamp = 13 * dark; s.lampAt = [0.1, 1.95, -0.85]; return s;
}
/** Something in there is awake: before the journey starts the shut case stands a finger open and light comes out. */
export function ajar(s: Shot, p: number, peek: number): Shot { const k = peek * (1 - smooth(0.012, 0.045, p)); s.pose.lid = Math.max(s.pose.lid, 0.066 * k); s.pose.latch = Math.max(s.pose.latch, 0.42 * k); s.glow = Math.min(1.15, k * 1.25); return s; }
/** The case coasts in from the right on its own wheels. gone: how far it still has to roll; grip: how far its handle is up. */
export const RUN = 7.8;
export function arrive(s: Shot, p: number, gone: number, grip: number, rock: number): Shot {
  const turn = (gone / RUN) ** 1.25 * 26, free = 1 - smooth(0.02, 0.12, p); s.pose.yaw -= turn * free; s.pose.x = gone; s.pose.roll = gone; s.pose.rock = rock * free; s.pose.handle = grip * 0.26 * free;
  s.pose.steer = (90 - s.pose.yaw) * free; return s;          // the casters trail behind the way it came, and swing loose once it is off the ground
}
export const studio = (o: Partial<Shot> & { pose: Pose }): Shot => ({ lift: 0, grow: NONE, eye: [0, 0, 0], at: [0, 0, 0], fov: 24, wide: 20, x: 0, y: 0, env: 1, turn: KEY, sun: 0.5, blur: 0, focus: 17, exposure: 1.35, shade: 0, fade: 1, bloom: 0.1, veil: [0, 0, 0], ...o });
export function mix(a: Shot, b: Shot, t: number): Shot {
  const o = { ...a, pose: { ...a.pose }, grow: { ...a.grow } } as Shot, n = (k: keyof Shot) => ((o[k] as number) = lerp(a[k] as number, b[k] as number, t));
  (['lift', 'fov', 'wide', 'x', 'y', 'env', 'turn', 'sun', 'blur', 'focus', 'exposure', 'shade', 'fade', 'bloom'] as const).forEach(n);
  (Object.keys({ ...a.pose, ...b.pose }) as (keyof Pose)[]).forEach((k) => (o.pose[k] = lerp(a.pose[k] ?? 0, b.pose[k] ?? 0, t))); (Object.keys(o.grow) as (keyof Growth)[]).forEach((k) => (o.grow[k] = lerp(a.grow[k], b.grow[k], t)));
  o.eye = a.eye.map((v, i) => lerp(v, b.eye[i], t)) as Shot['eye']; o.at = a.at.map((v, i) => lerp(v, b.at[i], t)) as Shot['at']; o.veil = a.veil.map((v, i) => lerp(v, b.veil[i], t)) as Shot['veil']; o.tall = lerp(a.tall ?? 0, b.tall ?? 0, t); return o;
}

/* ---- made to move: apart along its own axes, held, back together ---- */
export function craft(h: number): Shot {
  const e = mech(0.03, 0.34, h) * (1 - mech(0.80, 0.99, h));
  return studio({ pose: { yaw: lerp(-44, -57, e), lie: 0, lid: 0, latch: 0, explode: e, handle: e * 0.55 }, lift: e * 1.55, eye: [lerp(-3.2, -2.6, e), lerp(3.2, 4.6, e), lerp(20.5, 29.5, e)], at: [CASE_X, lerp(3.05, 4.75, e), 0], x: lerp(0.24, 0.24, e), wide: lerp(20, 24, e), env: lerp(1, 1.25, e), turn: lerp(KEY, KEY + 0.2, e), sun: lerp(0.5, 1.3, e), focus: 22 });
}
/** Where the camera goes for each part, in the taken-apart pose. */
export const PARTS: Record<string, { eye: [number, number, number]; at: [number, number, number]; fov: number }> = {
  shell: { eye: [-9.4, 5.9, 20.5], at: [-5.0, 4.75, 1.2], fov: 25 },
  latches: { eye: [1.2, 6.9, 13.5], at: [-4.9, 5.5, 1.6], fov: 24 },
  wheels: { eye: [-2.0, 1.7, 13.5], at: [-3.9, 1.05, 0.6], fov: 25 },
  handle: { eye: [0.6, 11.2, 17.0], at: [-3.5, 8.3, -0.6], fov: 25 },
  lining: { eye: [3.0, 6.6, 19.0], at: [-3.6, 4.7, 0.2], fov: 25 },
};

/* ---- a closer look: one macro per material, on the suitcase lying down ---- */
const LYING: Pose = { yaw: -90, lie: 1, lid: 0, latch: 0, explode: 0, handle: 0 };
export const MACROS: Record<string, Shot> = {
  shell: studio({ pose: { ...LYING }, eye: [2.55, 3.55, 3.10], at: [0.85, 2.24, 0.62], fov: 25, wide: 20, turn: -0.05, env: 2.6, blur: 1.0, focus: 3.25 }),
  latch: studio({ pose: { ...LYING, latch: 0.22 }, eye: [2.55, 1.80, 4.55], at: [1.42, 1.13, 1.95], fov: 20, wide: 17, turn: 0.55, env: 1.1, blur: 1.9, focus: 2.75 }),
  lining: studio({ pose: { ...LYING, lid: 1, latch: 1 }, eye: [-0.75, 3.35, 0.15], at: [-1.75, 2.45, -2.25], fov: 25, wide: 20, turn: 0.5, env: 2.3, sun: 3.4, blur: 0.7, focus: 2.75 }),
  seal: studio({ pose: { ...LYING, lid: 0.10, latch: 1 }, eye: [4.05, 2.05, 3.75], at: [2.26, 1.12, 1.45], fov: 17, wide: 14, turn: 0.15, env: 1.5, sun: 1.2, blur: 1.6, focus: 3.0 }),
};

/* ---- make it yours ---- */
export const config = (yaw: number, open: number): Shot => studio({ pose: { yaw: yaw, lie: 0, lid: open * 0.92, latch: Math.min(1, open * 3), explode: 0, handle: 0 }, eye: [-2.9, 2.6, lerp(21.8, 24.0, open)], at: [CASE_X, 3.25, 0], x: lerp(-0.30, -0.24, open), wide: lerp(18, 25, open), tall: 0.15, focus: 18, env: lerp(1, 1.9, open), sun: lerp(0.5, 3.2, open), turn: KEY + 0.5 * open });
