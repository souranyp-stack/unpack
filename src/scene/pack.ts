/* The Art of Packing. Everything hangs in order around the open case, then goes to its own place, one after another.
   Seats are in the world's units (10 cm) with the case lying open; hanging places are parts of the frame, so any screen shows them all. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Cabin } from './cabin.ts';
import { CASE_X, mix, studio, type Shot } from './shots.ts';
import { clamp, lerp, mech, out3, smooth, track, track3 } from './tracks.ts';

const D = Math.PI / 180, FROM = 0.105, STEP = 0.0435, TAKES = 0.150;
type Item = { key: string; at: [number, number, number]; turn: number; wide: [number, number]; tall: [number, number]; pose: [number, number, number]; soft: number; scale?: number; lid?: boolean; flip?: boolean };
/** In packing order. at: its seat; wide / tall: where it hangs, -1..1 across and up, on wide and tall screens; pose: how it is shown, in degrees. */
export const ITEMS: Item[] = [
  { key: 'SHOE_L', at: [-2.115, 0.30, 0.02], turn: -90, wide: [0.705, -0.54], tall: [0.30, -0.44], pose: [38, -98, 0], soft: 0, scale: 0.80 },
  { key: 'SHOE_R', at: [-1.165, 0.30, 0.02], turn: -90, wide: [0.858, -0.54], tall: [0.66, -0.44], pose: [38, -82, 0], soft: 0, scale: 0.80, flip: true },
  { key: 'JEANS', at: [0.30, 0.30, -0.34], turn: 0, wide: [-0.81, -0.475], tall: [-0.60, 0.50], pose: [68, 5, 0], soft: 1 },
  { key: 'KNIT', at: [0.30, 0.585, -0.34], turn: 0, wide: [-0.81, 0.355], tall: [0.0, 0.53], pose: [68, 5, 0], soft: 1 },
  { key: 'SHIRT', at: [0.30, 0.905, -0.34], turn: 0, wide: [0.81, 0.355], tall: [0.60, 0.50], pose: [68, -5, 0], soft: 1 },
  { key: 'SOCKS', at: [-0.14, 0.31, 1.30], turn: 0, wide: [-0.565, -0.01], tall: [-0.62, 0.315], pose: [40, 24, 0], soft: 0.6 },
  { key: 'BELT', at: [0.80, 0.31, 1.29], turn: 180, wide: [-0.590, -0.345], tall: [-0.02, 0.325], pose: [52, 160, 0], soft: 0, scale: 0.86 },
  { key: 'WASHBAG', at: [1.95, 0.30, -0.70], turn: 0, wide: [-0.555, 0.45], tall: [-0.62, -0.46], pose: [54, 16, 0], soft: 0.3 },
  { key: 'CAMERA', at: [1.95, 0.32, 0.98], turn: 0, wide: [0.585, -0.265], tall: [-0.18, -0.445], pose: [16, -20, 0], soft: 0 },
  { key: 'PASSPORT', at: [-1.38, 0.150, 0.0552], turn: 0, wide: [0.555, 0.46], tall: [0.12, -0.63], pose: [74, -10, 0], soft: 0, lid: true },
  { key: 'GLASSES', at: [1.95, 1.085, -0.72], turn: 90, wide: [0.560, 0.085], tall: [0.60, 0.325], pose: [62, -8, 0], soft: 0 },
];
const LAST = FROM + STEP * (ITEMS.length - 1) + TAKES;
/** When each thing has landed: the page ticks its list by this. */
export const landed = (f: number) => ITEMS.map((_, i) => f >= FROM + STEP * i + TAKES * 0.86);
/** How far the straps are closed, one after the other. */
export const buckled = (f: number): [number, number] => [mech(LAST - 0.012, LAST + 0.052, f), mech(LAST + 0.006, LAST + 0.070, f)];

const EYE = track3([[0, [0, 6.5, 12.4]], [0.10, [0, 6.6, 12.2]], [0.36, [-0.5, 8.0, 9.4]], [0.58, [0.55, 8.3, 8.3]], [0.68, [0.3, 6.6, 9.4]], [0.76, [0.2, 4.6, 12.4]], [0.85, [0.2, 3.9, 14.6]]]);
const AT = track3([[0, [0, 2.0, -0.7]], [0.10, [0, 1.95, -0.7]], [0.36, [-0.1, 1.15, -0.5]], [0.58, [0.15, 1.10, -0.5]], [0.68, [0.1, 1.2, -0.4]], [0.76, [0, 1.6, -0.3]], [0.85, [0, 1.6, 0]]]);
const FOV = track([[0, 32], [0.36, 31], [0.58, 31], [0.76, 28], [0.85, 27]]);
export function pack(f: number): Shot {
  const lid = 1 - mech(0.695, 0.800, f), latch = 1 - mech(0.795, 0.835, f), up = mech(0.835, 0.945, f), t = smooth(0.80, 0.955, f);
  const s = studio({ pose: { yaw: -90, lie: 1, lid, latch, explode: 0, handle: 0 }, eye: EYE(f), at: AT(f), fov: FOV(f), wide: 34, env: 1.35, turn: 0.30, sun: 3.7, exposure: 1.28, focus: 13, bloom: 0.12, close: f < 0.80 });
  if (f <= 0.80) return s;
  const end = studio({ pose: { yaw: -34, lie: 0, lid: 0, latch: 0, explode: 0, handle: 0 }, eye: [-2.4, 3.3, 24.0], at: [CASE_X, 4.35, 0], x: 0.44, wide: 23, tall: 0.10, focus: 18, shade: 0.35 });
  const o = mix(s, end, t); o.pose = { yaw: lerp(-90, -34, smooth(0.87, 0.975, f)), lie: 1 - up, lid, latch, explode: 0, handle: out3(0.935, 0.992, f) * 0.72 }; o.close = false; o.x = 0.44 * up; o.at[0] = lerp(s.at[0], CASE_X, up); o.eye[0] = lerp(s.eye[0], end.eye[0], up); return o;
}

/** A picture drawn with code: the passport's gold print, and the horn-like shell of the glasses. */
function print(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const gold = () => print(704, 1000, (x) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, 704, 1000); x.strokeStyle = x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '500 58px "Manrope Variable", Arial'; x.letterSpacing = '9px'; x.fillText('PASSPORT', 356, 742); x.font = '400 27px "Manrope Variable", Arial'; x.letterSpacing = '5px'; x.fillText('FOR WHEREVER NEXT', 354, 800);
  x.lineWidth = 7; const cx = 352, cy = 410, r = 142; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.lineWidth = 4.5; for (const k of [0.36, 0.74]) { x.beginPath(); x.ellipse(cx, cy, r * k, r, 0, 0, 7); x.stroke(); } x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx, cy + r); x.moveTo(cx - r, cy); x.lineTo(cx + r, cy); x.stroke(); for (const k of [0.5]) for (const s of [-1, 1]) { const q = Math.sqrt(1 - k * k) * r; x.beginPath(); x.moveTo(cx - q, cy + s * k * r); x.lineTo(cx + q, cy + s * k * r); x.stroke(); }
  x.lineWidth = 5; x.strokeRect(300, 868, 104, 52); x.beginPath(); x.arc(352, 894, 13, 0, 7); x.moveTo(300, 894); x.lineTo(339, 894); x.moveTo(365, 894); x.lineTo(404, 894); x.stroke();
});
const shell = () => print(512, 512, (x) => { x.fillStyle = '#1b0d06'; x.fillRect(0, 0, 512, 512); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; x.filter = 'blur(9px)'; for (let i = 0; i < 90; i++) { x.fillStyle = ['#8a4414', '#6b2f0c', '#a65e22', '#2a1207'][i % 4]; x.globalAlpha = 0.55; x.beginPath(); x.ellipse(r() * 512, r() * 512, 14 + r() * 46, 8 + r() * 22, r() * 3, 0, 7); x.fill(); } }, true);

export async function createPack(base: string, cabin: Cabin, texts: string) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), T = new THREE.TextureLoader(), UV = 4, M = cabin.mats;
  const cloth = async (n: string, size: number) => { const l = await Promise.all(['c', 'n'].map((k) => T.loadAsync(`${base}tex/${n}-${k}.webp`))); l[0].colorSpace = THREE.SRGBColorSpace; for (const t of l) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; t.repeat.setScalar(UV / size); } return l; };
  const [bag, shoe, cam, linen, wool, denim] = await Promise.all([loader.loadAsync(`${base}models/pack.glb`), loader.loadAsync(`${base}models/shoe.glb`), loader.loadAsync(`${base}models/camera.glb`), cloth('linen', 0.20), cloth('knit', 0.115), cloth('denim', 0.17)]);
  const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b), fabric = ([map, normalMap]: THREE.Texture[], color: THREE.Color, k: number, sheen: number) => new THREE.MeshPhysicalMaterial({ map, normalMap, color, normalScale: new THREE.Vector2(k, k), roughness: 0.92, sheen, sheenRoughness: 0.55, sheenColor: color.clone().multiplyScalar(0.35) }), leather = M['Cognac leather'] as THREE.MeshPhysicalMaterial;
  const hide = (color: THREE.Color, rough: number) => { const m = leather.clone(); m.color.copy(color); m.roughness = rough; return m; }, plain = (color: THREE.ColorRepresentation, roughness: number, more: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...more });
  const mats: Record<string, THREE.Material> = {
    'Ivory linen': fabric(linen, C(1.62, 1.50, 1.28), 1.0, 0.25), 'Oat knit': fabric(wool, C(3.05, 2.36, 1.66), 1.5, 0.6), 'Indigo denim': fabric(denim, C(2.1, 2.1, 2.2), 1.2, 0.2), 'Charcoal knit': fabric(wool, C(0.62, 0.66, 0.74), 1.5, 0.4),
    'Black leather': hide(C(0.62, 0.56, 0.52), 0.42), 'Oxblood leather': hide(C(2.0, 0.34, 0.30), 0.40), 'Cognac leather': leather, 'Brushed brass': M['Brushed brass'], 'Linen thread': M['Linen thread'],
    Horn: plain('#c9b48e', 0.32, { clearcoat: 0.5 }), 'Tortoise acetate': new THREE.MeshPhysicalMaterial({ map: (() => { const t = shell(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(UV / 0.075); return t; })(), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }), 'Smoke lens': plain('#0d0a08', 0.05, { clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1 }),
    'Paper pages': plain('#d9cfb9', 0.9), 'Rust thread': plain('#a8602a', 0.7), 'Ivory thread': plain('#d8cdb8', 0.8), 'Inner shade': plain('#17120f', 1),
  };
  for (const m of Object.values(mats)) (m as THREE.MeshStandardMaterial).vertexColors = true;
  const group = new THREE.Group(), things = ITEMS.map((it) => {
    const g = new THREE.Group(), src = it.key.startsWith('SHOE') ? shoe.scene.clone() : it.key === 'CAMERA' ? cam.scene : bag.scene.getObjectByName(it.key)!, own = it.key.startsWith('SHOE') || it.key === 'CAMERA', k = (it.scale ?? 1) * 10; src.position.set(0, 0, 0); if (it.key === 'PASSPORT') src.scale.y = 0.55;
    src.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.userData.fine = /thread/.test((m.material as THREE.Material).name); if (!own) m.material = mats[(m.material as THREE.Material).name] ?? m.material; else { const q = m.material as THREE.MeshStandardMaterial; if (/lens$/.test(q.name)) m.material = new THREE.MeshPhysicalMaterial({ color: '#07080a', roughness: 0.06, clearcoat: 1 }); else q.envMapIntensity = 1; } m.castShadow = m.receiveShadow = true; });
    if (own) { const b = new THREE.Box3().setFromObject(src), c = b.getCenter(new THREE.Vector3()); src.position.set(-c.x, -b.min.y, -c.z); }
    if (it.key === 'PASSPORT') { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.125), new THREE.MeshPhysicalMaterial({ color: C(0.86, 0.62, 0.30), metalness: 1, roughness: 0.30, alphaMap: gold(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); p.rotation.x = -Math.PI / 2; p.position.y = 0.00625; src.add(p); }
    g.add(src); g.scale.set(it.flip ? -k : k, k, k); group.add(g); g.visible = false; return { it, g, seat: new THREE.Vector3(...it.at), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.turn * D) };
  });
  /* the title stands behind the case, as tall as the frame allows */
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: print(2560, 512, (x) => { x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '500 268px "Manrope Variable", Arial'; x.letterSpacing = '-13px'; let z = 268; while (x.measureText(texts).width > 2480) x.font = `500 ${--z}px "Manrope Variable", Arial`; x.fillText(texts, 1274, 270); }) })); title.visible = false; title.frustumCulled = false; group.add(title);
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), L = new THREE.Matrix4(), S = new THREE.Vector3(), up = new THREE.Vector3(), out = new THREE.Vector3();
  const slotX = new THREE.Vector3(0, 1, 0), slotY = new THREE.Vector3(0, 0, -1), slotZ = new THREE.Vector3(-1, 0, 0);          // for the sleeve: right, out of the lid, down
  return {
    group, things, born: 0,          // 0..1: they glide in if they arrive while you are already here
    /** come: 0 waiting out of frame … 1 hanging in place (the way in from the last section). f: the section's own progress. */
    set(come: number, f: number, camera: THREE.PerspectiveCamera, time: number, open: number) {
      come *= this.born; group.visible = come > 0.001 && (open > 0.004 || f < 0.09); if (!group.visible) return; const a = camera.aspect, tall = a < 0.86, th = Math.tan((camera.fov * D) / 2), far = 12.6 * Math.max(1, Math.min(1.35, 1.80 / a)) * (tall ? 12.6 / 17 : 1), squash = 1 - 0.13 * buckled(f)[0];
      things.forEach(({ it, g, seat, turn }, i) => {
        const t = clamp((f - FROM - STEP * i) / TAKES), arrive = out3(0.62 + i * 0.016, 0.84 + i * 0.016, come); g.visible = arrive > 0.001; if (!g.visible) return;
        const u = mech(0, 1, t) * 0.55 + smooth(0, 1, t) * 0.45, [hx, hy] = tall ? it.tall : it.wide, free = 1 - smooth(0, 0.35, t), away = 1 - arrive;
        // hanging: a place in the frame, breathing slightly
        pa.set((hx + Math.sign(hx || 0.3) * away * (tall ? 0.9 : 0.75)) * th * a * far, (hy + (tall ? Math.sign(hy) * away * 0.6 : away * 0.12)) * th * far, -far + Math.sin(time * 0.55 + i * 1.9) * 0.10 * free).applyMatrix4(camera.matrixWorld); pa.y += Math.sin(time * 0.8 + i * 1.3) * 0.045 * free;
        e.set(it.pose[0] * D + Math.sin(time * 0.5 + i) * 0.03 * free, 0, (it.pose[2] + away * 24 * Math.sign(hx || 1)) * D); qa.setFromEuler(e).premultiply(camera.quaternion).multiply(qb.setFromAxisAngle(c1.set(0, 1, 0), (it.pose[1] + Math.sin(time * 0.37 + i * 2.1) * 2.2 * free) * D));
        // its seat
        if (it.lid) { L.makeBasis(slotX, slotY, slotZ).setPosition(it.at[1], it.at[0] / 10, it.at[2]).premultiply(cabin.nodes.LID_LINING.matrixWorld); L.decompose(pb, qb, S); up.set(1, 0, 0).transformDirection(cabin.nodes.LID_LINING.matrixWorld); out.set(0, 0, -1).transformDirection(cabin.nodes.LID_LINING.matrixWorld); c2.copy(pb).addScaledVector(up, 1.9).addScaledVector(out, 0.55); }
        else { pb.copy(seat); if (it.soft === 1) pb.y = 0.30 + (pb.y - 0.30) * squash; qb.copy(turn); c2.copy(pb).setY(pb.y + 3.3); c2.z += 0.25; }
        c1.copy(pa).lerp(c2, 0.35); c1.y = Math.max(pa.y, c2.y) * 0.55 + pa.y * 0.45; c1.z += 0.9;
        const k0 = (1 - u) ** 3, k1 = 3 * (1 - u) ** 2 * u, k2 = 3 * (1 - u) * u * u, k3 = u ** 3; g.position.set(0, 0, 0).addScaledVector(pa, k0).addScaledVector(c1, k1).addScaledVector(c2, k2).addScaledVector(pb, k3);
        g.quaternion.copy(qa).slerp(qb, smooth(0.06, 0.74, u));
        // cloth gives a little as it lands, and stays pressed once the straps are down
        const land = clamp((t - 0.80) / 0.20), give = it.soft * 0.10 * Math.sin(land * Math.PI) * (1 - land * 0.4), k = (it.scale ?? 1) * 10; g.scale.set((it.flip ? -k : k) * (1 + give * 0.12), k * (1 - give) * (it.soft === 1 ? squash : 1), k * (1 + give * 0.12));
      });
      const d = 21, w = Math.min(th * a * d * 1.80, 17.5), on = smooth(0.24, 0.42, come) * (1 - smooth(0.80, 0.94, come)) * (f > 0.09 ? 0 : 1); title.visible = on > 0.002; title.scale.setScalar(w); pa.set(0, th * d * (tall ? 0.36 : 0.46), -d).applyMatrix4(camera.matrixWorld); title.position.copy(pa); title.quaternion.copy(camera.quaternion); title.position.addScaledVector(up.set(0, 1, 0).applyQuaternion(camera.quaternion), (1 - on) * -1.2); (title.material as THREE.MeshBasicMaterial).color.setScalar(0.52 * on); (title.material as THREE.MeshBasicMaterial).opacity = on;
    },
  };
}
export type Pack = Awaited<ReturnType<typeof createPack>>;
