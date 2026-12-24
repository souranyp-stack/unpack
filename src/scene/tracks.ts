/* Keyframe tracks with monotone cubic interpolation: no overshoot, so the camera cannot swing through
   a wall, and two equal keys in a row are a true hold with a soft landing on both sides. */
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** power2.inOut: the mechanical ease of the brief, for anything that turns on a hinge. */
export const mech = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const out3 = (a: number, b: number, x: number) => 1 - (1 - clamp((x - a) / (b - a))) ** 3;

function slopes(t: number[], y: number[]) {
  const n = t.length, m = new Array<number>(n).fill(0), h: number[] = [], d: number[] = [];
  for (let i = 0; i < n - 1; i++) { h[i] = t[i + 1] - t[i]; d[i] = (y[i + 1] - y[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  return m;
}
function curve(t: number[], y: number[]) {
  const m = slopes(t, y), n = t.length;
  return (x: number) => {
    if (x <= t[0]) return y[0]; if (x >= t[n - 1]) return y[n - 1];
    let i = 0; while (i < n - 2 && x > t[i + 1]) i++;
    const h = t[i + 1] - t[i], s = (x - t[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
export const track = (keys: [number, number][]) => curve(keys.map((k) => k[0]), keys.map((k) => k[1]));
export const track3 = (keys: [number, [number, number, number]][]) => {
  const t = keys.map((k) => k[0]), c = [0, 1, 2].map((d) => curve(t, keys.map((k) => k[1][d])));
  return (x: number): [number, number, number] => [c[0](x), c[1](x), c[2](x)];
};
