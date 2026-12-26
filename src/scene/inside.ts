/* Inside the suitcase: the camera is 4 cm tall. It follows the folded map to its sleeve, drops into the case,
   passes a corner, clears a leather-topped wall, brushes the buckles and lies down as the lid comes over. */
import * as THREE from 'three';
import { studio, type Shot } from './shots.ts';
import { clamp, lerp, mech, smooth, track, track3 } from './tracks.ts';

const EYE = track3([
  [0.00, [0.30, 3.05, 4.10]], [0.13, [0.02, 2.78, 0.55]], [0.17, [0.06, 2.74, 0.48]], [0.27, [1.55, 1.85, 1.35]], [0.355, [2.00, 0.80, -0.30]], [0.42, [2.05, 0.72, -0.48]],
  [0.50, [1.86, 1.12, 0.10]], [0.56, [1.38, 1.24, 0.34]], [0.615, [1.13, 1.30, 0.26]], [0.665, [1.07, 1.27, 0.22]], [0.74, [0.42, 1.24, 0.98]], [0.80, [0.30, 0.46, 1.36]], [1.00, [0.30, 0.43, 1.40]],
]);
const AT = track3([
  [0.00, [-0.05, 2.30, -2.75]], [0.13, [-0.13, 2.42, -2.80]], [0.17, [-0.08, 2.40, -2.80]], [0.27, [1.75, 0.60, -1.50]], [0.355, [2.36, 0.40, -1.52]], [0.42, [2.40, 0.38, -1.56]],
  [0.50, [0.60, 0.72, -0.95]], [0.56, [0.55, 0.74, -0.40]], [0.615, [0.66, 0.86, -0.17]], [0.665, [0.67, 0.86, -0.18]], [0.74, [0.28, 1.05, -2.00]], [0.80, [0.28, 1.72, -2.40]], [0.90, [0.28, 1.62, -2.10]], [1.00, [0.28, 1.45, -1.40]],
]);
const FOV = track([[0, 34], [0.13, 38], [0.27, 50], [0.355, 52], [0.42, 50], [0.56, 54], [0.615, 47], [0.665, 46], [0.80, 74], [1, 76]]);
const FOCUS = track([[0, 6.6], [0.13, 3.30], [0.17, 3.25], [0.27, 2.6], [0.355, 1.32], [0.42, 1.18], [0.50, 1.05], [0.56, 0.95], [0.615, 0.74], [0.665, 0.70], [0.74, 2.6], [1, 3.6]]);
const BLUR = track([[0, 0.5], [0.13, 1.1], [0.27, 0.6], [0.355, 1.1], [0.42, 1.2], [0.50, 0.9], [0.615, 1.15], [0.665, 1.15], [0.76, 0.3], [1, 0]]);

export function inside(t: number): Shot {
  const lid = 1 - mech(0.845, 0.985, t), day = clamp(lid * 1.15), low = smooth(0.24, 0.36, t);
  return studio({
    pose: { yaw: -90, lie: 1, lid, latch: 1, explode: 0, handle: 0 }, eye: EYE(t), at: AT(t), fov: FOV(t), wide: lerp(30, 58, low), x: 0, y: 0, near: 0.02,
    env: lerp(1.5, 1.25, low) * day ** 1.4, turn: 0.35, sun: lerp(4.4, 5.6, low) * smooth(0, 0.12, lid), blur: BLUR(t), focus: FOCUS(t), exposure: 1.22, bloom: 0.15, shade: 0.55 * smooth(0.02, 0.1, t),
    lamp: 1.5 * low * day ** 1.6, lampAt: [EYE(t)[0] * 0.75 + 0.1, 1.55, EYE(t)[2] * 0.4 + 0.2], dust: smooth(0.20, 0.36, t) * smooth(0, 0.10, lid),
  });
}

/** Dust in the light: a few hundred points that drift and catch the sun as they turn. */
export function createDust(count: number) {
  const p = new Float32Array(count * 3), k = new Float32Array(count); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < count; i++) { p.set([lerp(-2.4, 2.4, r()), lerp(0.36, 3.3, r() ** 1.3), lerp(-1.9, 1.6, r())], i * 3); k[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const u = { uTime: { value: 0 }, uOn: { value: 0 }, uH: { value: 900 } }, m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `attribute float k;uniform float uTime,uH;varying float vA;void main(){float t=uTime*.11;vec3 p=position+vec3(sin(t*(1.+k)+k*40.)*.16,sin(t*.7+k*23.)*.12+cos(t*.31*(1.+k))*.06,cos(t*(.8+k)+k*17.)*.14);vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float d=-v.z;gl_PointSize=clamp(uH*.0052*(.5+k)/max(d,.05),1.2,26.);vA=(.35+.65*pow(.5+.5*sin(uTime*(.5+k*1.3)+k*90.),3.))*smoothstep(.10,.45,d)*(1.-smoothstep(3.5,6.,d));}`,
    fragmentShader: 'uniform float uOn;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.80,.55)*vA*uOn*.34*pow(max(0.,1.-r),1.8),1.);}',
  });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.visible = false; return { mesh, set(on: number, time: number, h: number) { mesh.visible = on > 0.01; u.uOn.value = on; u.uTime.value = time; u.uH.value = h; } };
}
