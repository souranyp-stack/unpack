/* Lamps for the village at night. The windows are read out of the model itself: beside some of them hangs a lantern.
   What they all give the walls, the steps and the leaves is added up once into a small block of air (a 3D texture) and read from there. */
import * as THREE from 'three';
import { HOUR } from './hour.ts';

type Lamp = { p: THREE.Vector3; power: number; reach: number };
export function createLamps(town: THREE.Object3D, lite: boolean) {
  /* every pane: where it is and which way it looks */
  const panes = new Map<string, { p: THREE.Vector3; n: THREE.Vector3; k: number; id: number }>(), v = new THREE.Vector3();
  town.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !/Glass/.test(m.name)) return; const g = m.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), ix = g.index!;
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.add(new THREE.Vector3().fromBufferAttribute(P, ix.getX(i + j))); v.divideScalar(3); const id = Math.round(C.getY(a) * 255), key = `${id}:${Math.round(v.x / 0.03)}:${Math.round(v.y / 0.03)}:${Math.round(v.z / 0.03)}`, w = panes.get(key); if (w) { w.p.add(v); w.k++; } else panes.set(key, { p: v.clone(), n: new THREE.Vector3().fromBufferAttribute(N, a).normalize(), k: 1, id }); } });
  let s = 11; const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, lamps: Lamp[] = [], bulbs: number[] = [], when: number[] = [], M = 0.012;
  const put = (p: THREE.Vector3, power: number, reach: number) => lamps.push({ p, power, reach });
  for (const w of panes.values()) { const c = w.p.divideScalar(w.k), out = c.clone().addScaledVector(w.n, 1.5 * M); if (R() < 0.55) put(out, 0.10 + 0.34 * R() ** 2, 5.5 * M);
    if (R() < 0.15) { const side = new THREE.Vector3(-w.n.z, 0, w.n.x), b = c.clone().addScaledVector(side, 0.95 * M).addScaledVector(w.n, 0.75 * M); b.y += 0.35 * M; put(b.clone().addScaledVector(w.n, 0.5 * M), 0.9 + 0.9 * R(), 12 * M); bulbs.push(b.x, b.y, b.z); when.push(R()); } }

  /* the block of air */
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = lo.clone().negate(); for (const l of lamps) { lo.min(l.p); hi.max(l.p); } lo.subScalar(0.10); hi.addScalar(0.10); const size = hi.clone().sub(lo), n = lite ? [96, 40, 64] : [160, 64, 112];
  const sum = new Float32Array(n[0] * n[1] * n[2] * 4), step = [size.x / n[0], size.y / n[1], size.z / n[2]];
  for (const l of lamps) { const at = [l.p.x - lo.x, l.p.y - lo.y, l.p.z - lo.z], a = at.map((x, i) => Math.max(0, Math.floor((x - l.reach) / step[i]))), b = at.map((x, i) => Math.min(n[i] - 1, Math.ceil((x + l.reach) / step[i])));
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) { const dx = at[0] - (x + 0.5) * step[0], dy = at[1] - (y + 0.5) * step[1], dz = at[2] - (z + 0.5) * step[2], d = Math.hypot(dx, dy, dz), f = 1 - d / l.reach; if (f <= 0) continue; const e = (l.power * f * f) / (1 + (d / (2.2 * M)) ** 2), i = (z * n[1] * n[0] + y * n[0] + x) * 4; sum[i] += (dx / d) * e; sum[i + 1] += (dy / d) * e; sum[i + 2] += (dz / d) * e; sum[i + 3] += e; } }
  const data = new Uint8Array(sum.length); for (let i = 0; i < sum.length; i += 4) { const e = sum[i + 3]; for (let k = 0; k < 3; k++) data[i + k] = e > 0 ? Math.round((sum[i + k] / e) * 127 + 128) : 128; data[i + 3] = Math.min(255, Math.round(Math.sqrt(e) * 255)); }
  const tex = new THREE.Data3DTexture(data, n[0], n[1], n[2]); tex.format = THREE.RGBAFormat; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;

  /* the bulbs one can see */
  const U = { uLamp: HOUR.uLamp, uPx: { value: 900 }, uTime: { value: 0 }, uTown: { value: 1 } }, mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: 'attribute float when;uniform float uLamp,uPx,uTime;varying float vOn;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(-p.z,.02);vOn=smoothstep(0.,.05,uLamp-when*.72-.04)*(.93+.07*sin(uTime*(2.+when*3.)+when*70.));gl_Position=projectionMatrix*p;gl_Position.z-=.0006*gl_Position.w;float s=uPx*.026/d;gl_PointSize=clamp(s,3.,110.);vOn*=min(1.,s/3.);if(vOn<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
    fragmentShader: 'varying float vOn;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float c=smoothstep(.17,.06,r),g=pow(1.-r,3.);gl_FragColor=vec4((vec3(1.,.78,.46)*c*7.+vec3(1.,.44,.13)*g*.62)*vOn,1.);}',
  });
  const points = (at: number[], w: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('when', new THREE.Float32BufferAttribute(w, 1)); const p = new THREE.Points(g, mat); p.frustumCulled = false; return p; };
  const mesh = points(bulbs, when), all = [mesh];
  return {
    mesh, uniforms: { tLamps: { value: tex }, uLo: { value: lo }, uSize: { value: size } }, count: { panes: panes.size, lamps: lamps.length, bulbs: when.length },
    /** One more lantern, for something that moves. */
    single() { const p = points([0, 0, 0], [0.1]); all.push(p); return p; },
    size(h: number) { U.uPx.value = h; }, set(time: number, _inside: number) { U.uTime.value = time; for (const p of all) p.visible = HOUR.uLamp.value > 0.03; },
  };
}
