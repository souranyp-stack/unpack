/* Surface maps drawn in code: brushed metal, woven cloth and a tiling noise. Nothing to download. */
import * as THREE from 'three';

function random(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const tex = (d: Uint8Array<ArrayBuffer>, w: number, h: number, aniso = 8) => {
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
};
/** Turn a height field into a normal map (rgb) and keep the height in alpha. */
function normals(h: Float32Array, w: number, ht: number, k: number) {
  const d = new Uint8Array(w * ht * 4);
  for (let y = 0; y < ht; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = (h[y * w + ((x + 1) % w)] - h[y * w + ((x + w - 1) % w)]) * k, dy = (h[((y + 1) % ht) * w + x] - h[((y + ht - 1) % ht) * w + x]) * k;
    const l = 1 / Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx * l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (l * 0.5 + 0.5) * 255; d[i * 4 + 3] = Math.max(0, Math.min(255, h[i] * 255));
  }
  return d;
}

/** Grain that runs along u: many fine scratches of different lengths. */
export function brushed(size = 1024) {
  const r = random(71), h = new Float32Array(size * size).fill(0.5);
  for (let y = 0; y < size; y++) { const base = (r() - 0.5) * 0.20; for (let x = 0; x < size; x++) h[y * size + x] += base; }
  for (let n = 0; n < size * 26; n++) {
    const y = (r() * size) | 0, x0 = (r() * size) | 0, len = 30 + r() ** 3 * size * 0.7, a = (r() - 0.5) * 0.30;
    for (let k = 0; k < len; k++) h[y * size + ((x0 + k) % size)] += a * Math.sin((k / len) * Math.PI);
  }
  const rough = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) { const v = Math.max(0, Math.min(1, h[i])); rough[i * 4] = 255; rough[i * 4 + 1] = 150 + v * 105; rough[i * 4 + 2] = 255; rough[i * 4 + 3] = 255; }
  return { normal: tex(normals(h, size, size, 0.55), size, size, 16), rough: tex(rough, size, size, 16) };
}

/** Plain weave: threads that pass over and under, each a little different. */
export function weave(threads = 28, size = 1024) {
  const r = random(9), h = new Float32Array(size * size), col = new Uint8Array(size * size * 4), p = size / threads;
  const wa = Array.from({ length: threads }, () => r()), we = Array.from({ length: threads }, () => r());
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (x / p) | 0, j = (y / p) | 0, u = x / p - i - 0.5, v = y / p - j - 0.5, over = (i + j) % 2 === 0;
    const a = Math.sqrt(Math.max(0, 1 - (u * 2.08) ** 2)) * (0.62 + 0.38 * Math.cos(v * Math.PI) * (over ? 1 : -1));     // warp
    const b = Math.sqrt(Math.max(0, 1 - (v * 2.08) ** 2)) * (0.62 + 0.38 * Math.cos(u * Math.PI) * (over ? -1 : 1));    // weft
    const top = a > b, ply = Math.sin(((top ? v * 1.4 + u : u * 1.4 + v) * 3.2 + (top ? wa[i] : we[j])) * Math.PI * 2) * 0.055, k = y * size + x;
    h[k] = Math.max(a, b) * 0.8 + ply;
    const tone = (0.45 + 0.55 * Math.max(a, b)) * (0.80 + 0.34 * (top ? wa[i] : we[j])) + (r() - 0.5) * 0.07, c = Math.max(0, Math.min(255, tone * 205));
    col[k * 4] = c; col[k * 4 + 1] = c; col[k * 4 + 2] = c * 1.01; col[k * 4 + 3] = 255;
  }
  const color = tex(col, size, size, 16); color.colorSpace = THREE.SRGBColorSpace;
  return { normal: tex(normals(h, size, size, 3.4), size, size, 16), color };
}

/** Four independent octaves of tiling value noise, one per channel. */
export function noiseTex(size = 256) {
  const d = new Uint8Array(size * size * 4), r = random(5), n = [8, 16, 32, 64].map((c) => ({ c, v: Float32Array.from({ length: c * c }, () => r()) }));
  const s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) n.forEach(({ c, v }, k) => {
    const fx = (x / size) * c, fy = (y / size) * c, i = fx | 0, j = fy | 0, u = s(fx - i), w = s(fy - j), g = (a: number, b: number) => v[(b % c) * c + (a % c)];
    d[(y * size + x) * 4 + k] = 255 * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - w) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * w);
  });
  return tex(d, size, size, 4);
}
