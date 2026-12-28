/* Five tests, one take: it falls on stone, stands in the rain, opens by itself, grows, and goes into the bin above the seat.
   The first half of this file says where everything is at any moment; the second half draws what the tests throw around. */
import * as THREE from 'three';
import { CASE_X, KEY, studio, type Shot } from './shots.ts';
import { clamp, lerp, mech, smooth, track, track3 } from './tracks.ts';
import type { Cabin, Pose } from './cabin.ts';

export type Test = { drop: number; rain: number; wet: number; crack: number; plane: number; lit: number; door: number; open: number; size: number };          // open, size: how far the lid and the collar are, for the buttons beside them
export type Held = { again: number; play: number; auto: number; autoHeld: number; size: number; sizeHeld: number };
/** When each test runs, on the chapter's own progress. */
export const AT = { drop: [0.050, 0.205], rain: [0.210, 0.372], open: [0.415, 0.545], grow: [0.590, 0.725], rise: [0.735, 0.800], stow: [0.815, 0.985] } as const;
const part = (k: keyof typeof AT, t: number) => clamp((t - AT[k][0]) / (AT[k][1] - AT[k][0]));

/* ---- one: a metre down onto stone ---- */
export const FALL = 3.2;                                    // how long the whole drop lasts when it is played, in seconds
const HIT = 0.60, HIGH = 7.8, LEAN = 33;
/** Lifted, held for a breath, let go on one corner, two bounces, then it rocks itself upright. */
export function fall(d: number) {
  const u = (d - HIT) * FALL, up = mech(0, 0.36, d); let lift = 0, rock = LEAN * smooth(0.04, 0.38, d), tip = -13 * smooth(0.10, 0.40, d);
  if (d < 0.46) lift = HIGH * up; else if (d < HIT) lift = HIGH * (1 - ((d - 0.46) / (HIT - 0.46)) ** 2);
  else { const hop = (a: number, l: number, h: number) => { const k = (u - a) / l; return k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0; }, e = Math.exp(-u * 3.4) * (1 - smooth(0.93, 1, d)); lift = hop(0, 0.42, 2.1) + hop(0.42, 0.20, 0.42); rock = LEAN * Math.cos(u * 7.4) * e; tip = -13 * Math.cos(u * 9.8) * e; }
  return { lift, rock, tip, since: u, shake: u > 0 ? Math.exp(-u * 8) * Math.sin(u * 75) : 0 };
}
const STAND: Pose = { yaw: -36, lie: 0, lid: 0, latch: 0, explode: 0, handle: 0 };
export const LANDING: Pose = { ...STAND, rock: LEAN, tip: -13 };

/* ---- five: the airplane hangs in the dark above the stone ---- */
export const SKY = 16, LIP = 4.0;                            // how high it hangs, and where the front edge of the bin's floor is
/** What the size does to the picture: how far the case is out of the bin, and how deep it is drawn. */
const fit = (v: number) => ({ out: smooth(0.10, 0.55, v), size: smooth(0.40, 1, v) });
export const fits = (v: number) => v < 0.12;

const YAW = track([[0, -36], [0.205, -36], [0.255, -52], [0.330, -58], [0.365, -58], [0.430, 16], [0.545, 16], [0.600, -66], [0.735, -66], [0.785, -90], [1, -90]]);
const EYE = track3([
  [0.00, [-3.1, 3.0, 21.5]], [0.05, [-3.1, 2.9, 22.5]], [0.10, [-2.4, 2.6, 30.0]], [0.200, [-2.6, 2.6, 25.0]], [0.245, [-1.6, 5.4, 19.0]], [0.285, [-0.9, 5.4, 17.5]], [0.325, [0.9, 5.9, 10.2]], [0.355, [0.3, 6.6, 9.0]], [0.425, [-2.9, 3.8, 26.0]], [0.545, [-2.9, 3.6, 26.4]],
  [0.600, [-2.0, 4.6, 20.0]], [0.735, [-2.4, 4.4, 20.4]], [0.800, [16.4, SKY + 0.6, 11.5]], [0.86, [16.8, SKY + 0.2, 9.5]], [1, [15.6, SKY - 0.5, 8.6]],
]);
const LOOK = track3([
  [0.00, [CASE_X, 3.2, 0]], [0.05, [CASE_X, 3.3, 0]], [0.10, [CASE_X, 6.7, 0]], [0.135, [CASE_X, 6.5, 0]], [0.160, [CASE_X, 5.0, 0]], [0.200, [CASE_X, 3.4, 0]], [0.245, [CASE_X, 2.5, 0]], [0.285, [CASE_X, 2.6, 0]], [0.325, [-3.4, 4.5, 0.6]], [0.355, [-3.4, 4.7, 0.6]], [0.425, [CASE_X, 3.95, 0]], [0.545, [CASE_X, 3.95, 0]],
  [0.600, [CASE_X, 3.2, 0]], [0.735, [CASE_X, 3.2, 0]], [0.800, [1.0, SKY - 0.6, 0]], [1, [1.4, SKY - 0.1, 0]],
]);
const FOV = track([[0, 24], [0.05, 24.5], [0.10, 31], [0.140, 31], [0.200, 26], [0.265, 25], [0.355, 25], [0.425, 24], [0.735, 24], [0.80, 36], [1, 34]]), WIDE = track([[0, 20], [0.10, 30], [0.14, 30], [0.20, 25], [0.265, 22], [0.355, 22], [0.425, 26], [0.545, 26], [0.60, 21], [0.735, 21], [0.80, 32], [1, 30]]);
const SIDE = track([[0, 0.34], [0.05, 0.34], [0.10, 0.20], [0.20, 0.24], [0.265, 0.30], [0.355, 0.30], [0.425, 0.26], [0.545, 0.26], [0.60, 0.30], [0.735, 0.30], [0.80, 0.22], [1, 0.22]]);

export function proof(t: number, h: Held): Shot {
  const d = h.play > 0 ? h.again : part('drop', t), f = fall(d), high = smooth(0.735, 0.790, t), o = part('open', t), own = mech(0.10, 0.52, o) * (1 - mech(0.80, 1, o)), lid = lerp(own, h.auto, h.autoHeld), g = part('grow', t), near = smooth(0.735, 0.765, t);
  const want = lerp(mech(0.05, 0.42, g) * (1 - mech(0.82, 1, g)), h.size, h.sizeHeld), q = fit(want), up = smooth(0.74, 0.80, t), s_ = part('stow', t), size = lerp(want, q.size, up);
  const door = Math.max(1 - mech(0.78, 1, s_), smooth(0, 0.30, q.out)), k = mech(0.0, 0.50, s_) * (1 - 0.54 * smooth(0.25, 1, q.out)), soaked = smooth(0.225, 0.275, t) * (1 - smooth(0.395, 0.470, t)), rain = smooth(0.215, 0.245, t) * (1 - smooth(0.340, 0.372, t)), lit = smooth(0.795, 0.835, t);
  const eye = EYE(t), at = LOOK(t), air = smooth(0.735, 0.800, t); eye[1] += f.shake * 0.16; at[1] += f.shake * 0.10; eye[0] += f.shake * 0.05;
  { const k = q.out * up; eye[0] += 5.2 * k; eye[2] += 1.2 * k; at[0] += 3.6 * k; }          // step back when the case will not go in
  if (h.play > 0) { const w = smooth(0.02, 0.36, d) * (1 - smooth(0.60, 0.95, d)); at[1] += 1.6 * w; eye[2] += 1.5 * w; }
  return {
    ...studio({
      pose: { yaw: YAW(t), lie: mech(0.738, 0.795, t), lid: lid * 0.92, latch: smooth(0, 0.22, lid), explode: 0, handle: smooth(0.35, 1, lid) * 0.72, rock: f.rock, tip: f.tip, size, x: up * lerp(lerp(9.4, 0, smooth(0.36, 1, k)), 0, 1 - high) },
      lift: f.lift + high * (SKY + lerp(-3.6, 0, smooth(0, 0.42, k))), eye, at, fov: FOV(t), wide: WIDE(t), x: SIDE(t), tall: 0.12, focus: 18,
      env: lerp(lerp(lerp(1, 1.5, soaked), 1.9, smooth(0.40, 0.44, t) * lid), 0.06, air) + 1.05 * lit, turn: lerp(KEY + 0.5 * smooth(0.40, 0.45, t) * (1 - smooth(0.55, 0.60, t)) + 0.30 * soaked, 0.55, air), sun: lerp(lerp(0.5, 3.2, lid), 0, air) + 3.6 * lit,
      exposure: lerp(1.35, 1.55, lit), bloom: 0.10 + 0.08 * lit, glow: smooth(0, 0.05, lid) * (1 - smooth(0.08, 0.5, lid)) * 0.9,
    }),
    lamp: 9 * lit, lampAt: [LIP - 3.2, SKY + 2.2, 2.5], veil: [0.62 * near * lit, 0, 0], shade: 0,
    test: { drop: f.since, rain, wet: soaked, crack: clamp(f.since / 0.06) * (1 - near), plane: high, lit, door, open: lid, size: want },
  };
}

/* ---- what flies about ---- */
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export function createTests(cabin: Cabin, slab: Record<string, THREE.IUniform>, lite: boolean) {
  const group = new THREE.Group(); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, seeds = (n: number) => new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, r), 4);
  const U = { uTime: { value: 0 }, uOn: { value: 0 }, uPx: { value: 0.001 }, uCase: { value: new THREE.Matrix4() } }, glass = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  // rain: thin streaks, lit from behind by the warm strip
  const rain = new THREE.Mesh(quad(), new THREE.ShaderMaterial({ ...glass, uniforms: U,
    vertexShader: `attribute vec4 seed;uniform float uTime,uPx,uOn;varying vec2 q;varying float a;void main(){q=position.xy;float v=52.+16.*seed.w,H=17.;vec3 p=vec3(mix(-15.,8.,seed.x),mod(seed.y*H-uTime*v,H)-.2,mix(-8.,9.,seed.z));vec4 m=viewMatrix*vec4(p,1.);float d=-m.z,w=max(.0055,uPx*d*.6);vec3 dn=mat3(viewMatrix)*vec3(.03,-1.,0.);vec2 u=normalize(dn.xy);m.xy+=vec2(-u.y,u.x)*position.x*w+u*position.y*(.42+.25*seed.w);
      gl_Position=projectionMatrix*m;a=(.0055/w)*smoothstep(3.,9.,d)*step(seed.w,uOn)*(.35+.65*seed.x);}`,
    fragmentShader: 'varying vec2 q;varying float a;void main(){float e=(1.-q.y*q.y)*(1.-q.x*q.x);gl_FragColor=vec4(mix(vec3(.62,.72,.84),vec3(1.,.80,.58),.35)*a*e*.95,1.);}' }));
  const nr = lite ? 420 : 1100; (rain.geometry as THREE.InstancedBufferGeometry).setAttribute('seed', seeds(nr)); (rain.geometry as THREE.InstancedBufferGeometry).instanceCount = nr;
  // splashes: every drop that lands throws a few smaller ones up, on the stone and on the case's own top
  const splash = new THREE.Mesh(quad(), new THREE.ShaderMaterial({ ...glass, uniforms: U,
    vertexShader: `attribute vec4 seed;uniform float uTime,uPx,uOn;uniform mat4 uCase;varying vec2 q;varying float a;float h(float n){return fract(sin(n)*43758.5453);}void main(){q=position.xy;float T=.26+.12*seed.w,n=uTime/T+seed.x*9.,k=floor(n/4.),f=fract(n),i=k*17.3+floor(seed.z*300.)*3.1;vec3 o=vec3(mix(-6.4,3.2,h(i)),.02,mix(-3.4,3.4,h(i+1.7)));bool roof=seed.y<.30;if(roof)o=(uCase*vec4(mix(-.17,.17,h(i)),.277,mix(.01,.21,h(i+1.7)),1.)).xyz;
      float an=seed.w*6.283,v=.35+.55*seed.y;vec3 p=o+vec3(cos(an)*v*.45*f,(1.3+2.2*seed.z)*f*T*(1.-f),sin(an)*v*.45*f);vec4 m=viewMatrix*vec4(p,1.);float w=max(.007*(.5+seed.z),uPx*-m.z*.7);m.xy+=position.xy*w;gl_Position=projectionMatrix*m;a=step(mod(n,4.),1.)*step(seed.x,uOn)*(1.-f)*min(1.,.010/w);}`,
    fragmentShader: 'varying vec2 q;varying float a;void main(){float l=length(q);gl_FragColor=vec4(vec3(.85,.86,.88)*a*smoothstep(1.,.2,l)*.55,1.);}' }));
  const ns = lite ? 360 : 1100; (splash.geometry as THREE.InstancedBufferGeometry).setAttribute('seed', seeds(ns)); (splash.geometry as THREE.InstancedBufferGeometry).instanceCount = ns;
  // chips and dust: from the stone, which comes off worse
  const from = cabin.contact(LANDING), NC = 34, rock = new THREE.IcosahedronGeometry(1, 1), P = rock.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.62 + 0.5 * Math.abs(Math.sin(P.getX(i) * 9.1 + P.getY(i) * 5.3 + P.getZ(i) * 7.7)); P.setXYZ(i, P.getX(i) * k * 1.3, P.getY(i) * k * 0.62, P.getZ(i) * k); } rock.computeVertexNormals();
  const chips = new THREE.InstancedMesh(rock, new THREE.MeshStandardMaterial({ color: '#6d6156', roughness: 0.86, envMapIntensity: 0.55, flatShading: true }), NC), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(); chips.castShadow = true; chips.frustumCulled = false;
  const fly = Array.from({ length: NC }, () => {          // none may land past the edge of the stone
    const a = r() * 6.283, v = 1.2 + 6.5 * r() ** 1.6; const y = 5 + 12 * r(), far = (2 * y / 41) * 1.23; let x = Math.cos(a) * v, z = Math.sin(a) * v * 0.9 + 0.8; while (Math.abs((from.x + x * far + 1.6) / 4.7) ** 5 + Math.abs((from.z + z * far) / 3.2) ** 5 > 1) { x *= 0.8; z *= 0.8; } return { x, z, y, size: 0.026 + 0.085 * r() ** 3, ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), spin: 6 + 18 * r() }; });
  const D = { uSince: { value: -1 }, uFrom: { value: from } }, dust = new THREE.Mesh(quad(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: D,
    vertexShader: `attribute vec4 seed;uniform float uSince;uniform vec3 uFrom;varying vec2 q;varying float a,k;void main(){q=position.xy;k=seed.w;float t=max(uSince,0.),e=1.-exp(-t*(4.+4.*seed.z)),an=seed.x*6.283;vec3 p=vec3(uFrom.x,.10,uFrom.z)+vec3(cos(an),0.,sin(an))*e*(.6+2.6*seed.y)+vec3(0.,e*(.25+1.2*seed.z*(1.-seed.y))+t*.10,0.);vec4 m=viewMatrix*vec4(p,1.);m.xy+=position.xy*(.22+e*(.7+.9*seed.w));gl_Position=projectionMatrix*m;a=step(0.,uSince)*exp(-t*2.1)*smoothstep(0.,.05,t)*(1.-smoothstep(.55,1.2,t));}`,
    fragmentShader: `uniform float uSince;varying vec2 q;varying float a,k;float h(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float l=length(q);vec2 p=q*2.1+k*37.-vec2(0.,uSince*.8);float c=n(p)*.55+n(p*2.3+3.)*.30+n(p*5.1)*.15;gl_FragColor=vec4(vec3(.50,.40,.30)*(.55+.75*smoothstep(.35,.75,c)+.25*q.y),a*.17*smoothstep(1.,.25,l)*smoothstep(.36,.80,c+.22*(1.-l)));}` }));
  const nd = lite ? 26 : 60; (dust.geometry as THREE.InstancedBufferGeometry).setAttribute('seed', seeds(nd)); (dust.geometry as THREE.InstancedBufferGeometry).instanceCount = nd;
  for (const m of [rain, splash, dust]) m.frustumCulled = false; group.add(rain, splash, chips, dust); (slab.uCrack.value as THREE.Vector4).set(from.x, from.z, 0, 0); let was = -2;
  return {
    group,
    /** Returns true while something moves on its own clock. */
    set(t: Test | undefined, time: number, px: number) {
      const on = !!t; group.visible = on && t!.plane < 0.6; const wet = t?.wet ?? 0, falls = t?.rain ?? 0; slab.uWet.value = wet; slab.uRain.value = falls; slab.uTime.value = time; (slab.uCrack.value as THREE.Vector4).z = t?.crack ?? 0; cabin.wet(wet, time); if (!group.visible) return false;
      rain.visible = splash.visible = falls > 0.004; U.uOn.value = falls; U.uTime.value = time; U.uPx.value = px; if (rain.visible) U.uCase.value.copy(cabin.root.matrixWorld);
      const u = t!.drop; chips.visible = u > 0 && t!.crack > 0.01; dust.visible = u > 0 && u < 2.2; D.uSince.value = u;
      if (chips.visible && (u !== was)) { was = u; fly.forEach((c, i) => { const G = 98 * 0.42, T1 = (2 * c.y) / G, T2 = T1 * 0.42, a = Math.min(u, T1), b = Math.min(Math.max(u - T1, 0), T2), w = a + b * 0.55, y = c.y * a - 0.5 * G * a * a + (b > 0 ? 0.42 * c.y * b - 0.5 * G * b * b : 0); chips.setMatrixAt(i, M.compose(O.set(from.x + c.x * w, Math.max(y, 0) + c.size * 0.45, from.z + c.z * w), Q.setFromAxisAngle(A.copy(c.ax), c.spin * w), S.setScalar(c.size))); }); chips.instanceMatrix.needsUpdate = true; }
      return rain.visible;
    },
  };
}
