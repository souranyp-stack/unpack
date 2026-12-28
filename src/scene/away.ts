/* The way out. The chosen map stands up behind the packed suitcase, its picture opens like a window, and the case rolls through it.
   Beyond: the place itself, its photograph far away and real ground, walls, plants and stones under the wheels.
   One of the three is loaded, the one the visitor chose; the others only if they change their mind. */
import * as THREE from 'three';
import { model } from './model.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeEnv } from './light.ts';
import { CASE_X, KEY, mix, studio, type Shot } from './shots.ts';
import { UNDER } from './slab.ts';
import { NOISE, SUN } from './sky.ts';
import { clamp, lerp, mech, smooth, track, track3 } from './tracks.ts';

/** The sheet standing at the back edge of the stone: middle, height, and where it stands. */
export const DOOR = { x: -2.4, z: -3.0, h: 9.2 };
const ASPECT = 16 / 9, EDGE = 0.10, WIDTH = DOOR.h * ASPECT;
type V3 = [number, number, number];
type Place = {
  hor: number; view: number; pan: number;                     // the photograph: how high its horizon is (0..1 from below), its vertical angle, and how far it is turned
  sun: V3; env: number; water: number; mist: number;          // water: how far the surface lies below the path, 0 for none
  run: number; eye: V3; at: V3; fov: number; x: number; y: number; yaw: number; veil: number;          // where the case stops, and the last picture, measured from the case
};
export const PLACES: Record<string, Place> = {
  mediterranean: { hor: 0.690, view: 44, pan: 0.10, sun: [7.4, 5.0, 2.8], env: 0.62, water: 60, mist: 0, run: 40, eye: [2.6, 8.3, 20.5], at: [0, 5.9, 0], fov: 34, x: 0.36, y: 0, yaw: -34, veil: 0.72 },
  alpine: { hor: 0.490, view: 43, pan: 0.02, sun: [2.3, 1.75, 1.35], env: 0.62, water: 4.2, mist: 0.35, run: 40, eye: [2.4, 6.4, 20.0], at: [0, 5.6, 0], fov: 34, x: 0.36, y: 0, yaw: -34, veil: 0.72 },
  kyoto: { hor: 0.330, view: 46, pan: 0.10, sun: [0.95, 0.90, 0.92], env: 0.66, water: 0, mist: 0.30, run: 36, eye: [2.0, 5.4, 19.5], at: [0, 5.4, 0], fov: 34, x: 0.36, y: 0, yaw: -34, veil: 0.72 },
};
export const LANDS = Object.keys(PLACES);

/* ---- the last shot ---- */
/** How open the window is, how deep the picture has become, and how far the map is still folded. */
export const door = (a: number) => ({ on: a > 0.13, fold: 1 - smooth(0.14, 0.258, a), open: smooth(0.262, 0.350, a), deep: smooth(0.27, 0.50, a) });
const roll = (a: number) => { const t = clamp((a - 0.360) / 0.490), k = 0.22, v = 1 / (1 - k); return t < k ? (v * t * t) / (2 * k) : t > 1 - k ? 1 - (v * (1 - t) ** 2) / (2 * k) : v * (t - k / 2); };          // it is pulled up to speed, keeps it, and coasts down
/** From the studio's light to the place's. */
const lit = (a: number) => smooth(0.275, 0.47, a);
const EYE = track3([[0, [0.2, 3.9, 14.6]], [0.15, [-2.5, 4.4, 24.6]], [0.30, [-2.3, 4.5, 25.0]], [0.44, [-1.6, 3.8, 21.6]], [0.56, [-0.4, 3.0, 18.2]], [0.70, [0.0, 3.4, 17.8]]]);
const AT = track3([[0, [0, 1.6, 0]], [0.15, [-3.5, 4.7, 0]], [0.30, [-3.2, 5.0, 0]], [0.44, [-3.5, 4.6, -0.5]], [0.56, [-3.8, 4.1, -1.0]], [0.70, [-3.8, 4.2, -1.0]]]);
const FOV = track([[0, 27], [0.15, 27.5], [0.30, 27.5], [0.56, 31], [0.72, 32]]);
export function away(a: number, from: Shot, id: string): Shot {
  const P = PLACES[id], up = mech(0, 0.135, a), d = roll(a) * P.run, k = smooth(0.62, 0.95, a), t = smooth(0.02, 0.14, a), v = clamp((roll(a + 0.004) - roll(a - 0.004)) / 0.02), eye = EYE(a), at = AT(a), land = lit(a);
  const last: V3 = [CASE_X + P.eye[0], P.eye[1], P.eye[2]], look: V3 = [CASE_X + P.at[0], P.at[1], P.at[2]], s = mix(from, studio({ pose: from.pose, wide: 23, focus: 20, exposure: 1.35 }), t);
  s.eye = eye.map((e, i) => lerp(e, last[i], k)) as V3; s.at = at.map((e, i) => lerp(e, look[i], k)) as V3; s.eye[2] -= d; s.at[2] -= d; s.fov = lerp(FOV(a), P.fov, k); s.wide = lerp(lerp(34, 25, t), 24, k); s.x = P.x * k; s.y = P.y * k; s.tall = 0.20 * k; s.blur = 0;
  s.env = lerp(s.env, P.env, land); s.exposure = lerp(s.exposure, 1.12, smooth(0.28, 0.44, a)); s.bloom = 0.10; s.shade = 0; s.veil = [P.veil * smooth(0.80, 0.93, a), 0, 0.42 * smooth(0.80, 0.93, a)]; s.close = false;
  // stand up, raise the handle, lean back, go; then set down gently and turn a little on the spot
  const tip = smooth(0.300, 0.392, a) * (1 - mech(0.80, 0.90, a)), stop = a > 0.90 ? Math.sin((a - 0.90) * 120) * Math.exp(-(a - 0.90) * 75) * 0.7 : 0;
  s.pose = { yaw: lerp(-90, 0, smooth(0.045, 0.19, a)) + P.yaw * smooth(0.86, 0.985, a), lie: 1 - up, lid: 0, latch: 0, explode: 0, handle: mech(0.155, 0.250, a) * 0.86, z: -d, roll: -d, steer: 0, tip: 31 * tip + stop, rock: (Math.sin(d * 1.9) * 0.34 + Math.sin(d * 4.3) * 0.14) * v * tip };
  return s;
}

/* ---- the ground, the walls, the photograph ---- */
const VIEW = /* glsl */ `uniform sampler2D tPic;uniform vec4 uDoor;uniform vec4 uView;uniform float uDeep,uTime,uWater,uMist,uOut;
  vec3 photo(vec2 u){u=1.-abs(1.-abs(u));vec3 c=texture2D(tPic,u).rgb;return mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.22)*1.68;}
  /** What is seen far away in a direction. While the window is young the picture is still flat on its sheet; then it falls back and gets depth. */
  vec3 afar(vec3 ro,vec3 rd){float z=max(-rd.z,.12);vec2 q=vec2(rd.x,rd.y)/z,u=vec2(.5+uView.w+q.x*uView.x/${ASPECT.toFixed(5)},uView.y+q.y*uView.x);
    if(uDeep<1.){vec3 h=ro+rd*((uDoor.w-ro.z)/min(rd.z,-.05));u=mix(vec2((h.x-uDoor.x)/(uDoor.y-uDoor.x),h.y/uDoor.z),u,uDeep);}
    if(uWater>0.&&rd.y<-.004){float t=(ro.y+uWater)/-rd.y;vec2 p=(ro+rd*t).xz;vec3 c0=texture2D(tPic,1.-abs(1.-abs(u))).rgb;float wet=smoothstep(1.04,1.35,c0.b/max(c0.r,.004))*smoothstep(0.,.03,uView.y-u.y);float f=.55/(1.+uWater*.05),n=fbm2(p*vec2(f,f*2.2)+vec2(uTime*.10,uTime*.24))-.47;u.y+=n*.013*wet*uDeep/(1.+t*.004);u.x+=n*.004*wet*uDeep;}
    vec3 c=photo(u);if(uMist>0.){float b=exp(-pow((u.y-uView.y-.05)/.10,2.)),m=smoothstep(.30,.85,fbm2(vec2(u.x*3.2+uTime*.010,u.y*7.-uTime*.004)));c=mix(c,vec3(.62,.60,.60),b*m*uMist*.42*uDeep);}return c;}
  /** Nothing beyond the sheet can be seen past its edges. */
  void through(vec3 p){if(p.z>uDoor.w)discard;if(cameraPosition.z>uDoor.w){vec3 h=mix(cameraPosition,p,(cameraPosition.z-uDoor.w)/(cameraPosition.z-p.z));if(h.x<uDoor.x||h.x>uDoor.y||h.y<0.||h.y>uDoor.z)discard;}}`;
const TRI = /* glsl */ `vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
  vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;b.y=-b.y;a.xy*=k;b.xy*=k;c.xy*=k;a=vec3(a.xy+n.zy,abs(a.z)*n.x);b=vec3(b.xy+n.xz,abs(b.z)*n.y);c=vec3(c.xy+n.xy,abs(c.z)*n.z);return normalize(a.zyx*w.x+b.xzy*w.y+c.xyz*w.z);}`;

/** A ground picture and its height, fetched as two small files, become one texture with the height in alpha. */
function joined(r: THREE.WebGLRenderer, colour: THREE.Texture, height: THREE.Texture, aniso: number) {
  colour.colorSpace = THREE.SRGBColorSpace; const { width, height: tall } = colour.image as HTMLImageElement, out = new THREE.WebGLRenderTarget(width, tall, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { c: { value: colour }, h: { value: height } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D c,h;void main(){gl_FragColor=vec4(texture2D(c,u).rgb,texture2D(h,u).r);}' }));
  colour.generateMipmaps = height.generateMipmaps = false; colour.minFilter = height.minFilter = THREE.LinearFilter; quad.frustumCulled = false; const was = r.getRenderTarget(); r.setRenderTarget(out); r.render(quad, new THREE.Camera()); r.setRenderTarget(was);
  colour.dispose(); height.dispose(); quad.geometry.dispose(); quad.material.dispose(); return out.texture;
}
export async function createAway(base: string, r: THREE.WebGLRenderer, studioEnv: THREE.Texture, pics: { t: THREE.Texture }[], foot: { box: THREE.Vector4; on: THREE.Vector2; tyres: THREE.Vector3[] }, sun: THREE.DirectionalLight, lite: boolean) {
  const stands = Array.from({ length: 14 }, () => new THREE.Vector3(0, 99, 1)), aniso = Math.min(lite ? 4 : 16, r.capabilities.getMaxAnisotropy());
  const U = {
    tPic: { value: pics[0].t }, uDoor: { value: new THREE.Vector4(DOOR.x - WIDTH / 2 + EDGE, DOOR.x + WIDTH / 2 - EDGE, DOOR.h - EDGE, DOOR.z) }, uView: { value: new THREE.Vector4() }, uDeep: { value: 0 }, uTime: { value: 0 }, uWater: { value: 0 }, uMist: { value: 0 }, uOut: { value: 0 },
    uSunK: { value: new THREE.Vector3(1, 1, 1) }, uFoot: { value: foot.box }, uOn: { value: foot.on }, uTy: { value: foot.tyres }, uStand: { value: stands }, uFade: { value: new THREE.Vector2(400, 500) },
  };
  const group = new THREE.Group(); group.name = 'away'; group.visible = false;
  // the photograph fills whatever is left open behind everything else
  const inv = new THREE.Matrix4(), far = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...U, uInv: { value: inv } }, depthFunc: THREE.LessEqualDepth, vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,.999999,1.);}',
    fragmentShader: `varying vec2 q;uniform mat4 uInv;${NOISE}${VIEW}void main(){vec4 p=uInv*vec4(q,.5,1.);vec3 rd=normalize(p.xyz/p.w-cameraPosition);if(cameraPosition.z>uDoor.w){if(rd.z>-.02)discard;through(cameraPosition+rd*((uDoor.w-1.-cameraPosition.z)/rd.z));}gl_FragColor=vec4(afar(cameraPosition,rd),1.);}`,
  })); far.frustumCulled = false; far.renderOrder = -2; far.onBeforeRender = (_r, _s, c) => { inv.multiplyMatrices((c as THREE.PerspectiveCamera).projectionMatrix, c.matrixWorldInverse).invert(); }; group.add(far);

  /** Make any material belong to the place: cut off by the window, lit by its own sky and sun, lost in the distance. */
  type Extra = { head?: string; colour?: string; rough?: string; normal?: string; shade?: string; uniforms?: Record<string, THREE.IUniform>; air?: number; key: string };
  function beyond<M extends THREE.MeshStandardMaterial>(m: M, env: THREE.Texture, x: Extra): M {
    m.envMap = env; m.envMapIntensity = x.air ?? 0.80; m.customProgramCacheKey = () => `away-${x.key}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, x.uniforms); s.vertexShader = `varying vec3 vB,vBn;\n${s.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
        {vec4 b=vec4(transformed,1.);vec3 n=objectNormal;\n#ifdef USE_INSTANCING\nb=instanceMatrix*b;n=mat3(instanceMatrix)*n;\n#endif\nvB=(modelMatrix*b).xyz;vBn=mat3(modelMatrix)*n;}`);
      s.fragmentShader = `varying vec3 vB,vBn;uniform vec3 uSunK,uStand[14];uniform vec2 uFade;uniform vec4 uFoot;uniform vec2 uOn;uniform vec3 uTy[4];${NOISE}${VIEW}${TRI}${UNDER}vec3 bN;float bA,bW;${x.head ?? ''}\n${s.fragmentShader}`
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nthrough(vB);bA=1.;bW=0.;')
        .replace('#include <map_fragment>', x.colour ?? '#include <map_fragment>').replace('#include <roughnessmap_fragment>', x.rough ? `float roughnessFactor=${x.rough};` : '#include <roughnessmap_fragment>')
        .replace('#include <normal_fragment_maps>', x.colour && !x.normal ? 'normal=normalize((viewMatrix*vec4(bN,0.)).xyz);' : '#include <normal_fragment_maps>')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n{float o=bA;${x.shade ?? ''}reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o*o;reflectedLight.directDiffuse*=uSunK*mix(.45,1.,o);reflectedLight.directSpecular*=uSunK*o;}`)
        .replace('#include <opaque_fragment>', '{float k=smoothstep(uFade.x,uFade.y,-vB.z);if(k>0.)outgoingLight=mix(outgoingLight,afar(cameraPosition,normalize(vB-cameraPosition)),k);}\n#include <opaque_fragment>');
    };
    return m;
  }
  const T = new THREE.TextureLoader(), load = async (n: string) => { const [k, h, b] = await Promise.all(['c', 'h', 'n'].map((k) => T.loadAsync(`${base}tex/way-${n}-${k}.avif`))), c = joined(r, k, h, aniso); b.wrapS = b.wrapT = THREE.RepeatWrapping; b.anisotropy = aniso; return { c, n: b }; };
  type Tex = Awaited<ReturnType<typeof load>>;
  const GROUND = 'o*=under(vB);for(int i=0;i<14;i++){float d=length(vB.xz-uStand[i].xy)/uStand[i].z;if(d<2.6)o*=1.-.72*exp(-d*d*1.1);}';
  /** Stone laid in the world: its picture is fixed to the place, not to the block. */
  const laid = (env: THREE.Texture, t: Tex, key: string, size: number, tint: string, nk: number, rough: string, more: Partial<Extra> = {}) => beyond(new THREE.MeshStandardMaterial({ roughness: 1 }), env, {
    key, rough, uniforms: { tC: { value: t.c }, tN_: { value: t.n } }, shade: more.shade, head: `uniform sampler2D tC,tN_;${more.head ?? ''}`,
    colour: `vec3 n0=normalize(vBn),w=pow(abs(n0),vec3(6.));w/=w.x+w.y+w.z;vec3 p=vB/${size.toFixed(2)};vec4 tx=tri(tC,p,w);vec3 col=tx.rgb*${tint};float hi=tx.a;bA=mix(.30,1.,smoothstep(.10,.55,hi));bN=triN(tN_,p,w,n0,${nk.toFixed(2)});float big=fbm2(vB.xz*.16+3.);col*=.80+.42*big;${more.colour ?? ''}diffuseColor.rgb=col;`, ...(more.uniforms ? { uniforms: { tC: { value: t.c }, tN_: { value: t.n }, ...more.uniforms } } : {}),
  });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
  const seeded = (n: number) => { let s = n; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, rnd: () => number, round = 0.10, wild = 1) => { const g = new RoundedBoxGeometry(w, h, d, 2, round); g.rotateY((rnd() - 0.5) * 0.05 * wild).rotateX((rnd() - 0.5) * 0.03 * wild).rotateZ((rnd() - 0.5) * 0.03 * wild).translate(x, y, z); return g; };
  const flat = (x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, h: (x: number, z: number) => number) => { const g = new THREE.PlaneGeometry(x1 - x0, z0 - z1, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g; };

  /** Leaves and petals: some lie on the ground, some are still falling. */
  function drift(env: THREE.Texture, rnd: () => number, o: { shape: THREE.BufferGeometry; colours: string[]; lying: number; falling: number; size: number; at: () => [number, number]; y: (x: number, z: number) => number }) {
    const m = beyond(new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide }), env, { key: 'leaf', air: 1.7 }), n = o.lying + o.falling, i = new THREE.InstancedMesh(o.shape, m, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), seeds = Array.from({ length: o.falling }, () => [rnd(), rnd(), rnd(), rnd()]);
    i.frustumCulled = false; i.receiveShadow = true; for (let k = 0; k < n; k++) i.setColorAt(k, new THREE.Color(o.colours[Math.floor(rnd() * o.colours.length)]).multiplyScalar(0.7 + rnd() * 0.5));
    for (let k = 0; k < o.lying; k++) { const [x, z] = o.at(), sz = o.size * (0.65 + rnd() * 0.6); M.compose(p.set(x, o.y(x, z) + 0.025, z), q.setFromEuler(e.set((rnd() - 0.5) * 0.5, rnd() * 7, (rnd() - 0.5) * 0.5)), s.setScalar(sz)); i.setMatrixAt(k, M); }
    return { mesh: i, move(time: number, z: number) { seeds.forEach(([a, b, c, d], k) => { const life = (time * (0.035 + 0.03 * d) + a) % 1, fall = 13 * (1 - life), sway = time * (0.7 + b) + a * 20; M.compose(p.set(-16 + 26 * b + Math.sin(sway) * 0.9 + life * 3, fall - 0.4, z + 5 - 36 * c + Math.cos(sway * 0.8) * 0.7), q.setFromEuler(e.set(sway * 1.3, sway * 0.7, Math.sin(sway) * 1.2)), s.setScalar(o.size * (0.7 + 0.5 * d) * smooth(0, 0.08, life))); i.setMatrixAt(o.lying + k, M); }); i.instanceMatrix.needsUpdate = true; } };
  }
  const maple = () => { const s = new THREE.Shape(), tips = [[0, 1], [0.62, 0.62], [0.95, 0.12], [0.55, -0.38]], pts: [number, number][] = []; const side = (k: number) => tips.map(([x, y]) => [x * k, y] as [number, number]); const R = side(1), L = side(-1).reverse(), all = [...R, ...L.slice(0, -1)]; all.forEach((t, i) => { const n = all[(i + 1) % all.length], mx = (t[0] + n[0]) / 2, my = (t[1] + n[1]) / 2; pts.push([t[0], t[1]]); if (i !== 3) pts.push([mx * 0.42, my * 0.42 - 0.02]); else pts.push([0.06, -0.42], [0.03, -0.95], [-0.03, -0.95], [-0.06, -0.42]); }); s.moveTo(...pts[0]); pts.slice(1).forEach((p) => s.lineTo(...p)); const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, (a.getX(i) ** 2 + a.getZ(i) ** 2) * 0.16); g.computeVertexNormals(); return g; };
  const petal = () => { const g = new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, 0.9).scale(0.8, 0.5, 1.1).translate(0, -0.45, 0); g.computeVertexNormals(); return g; };

  type Land = { group: THREE.Group; env: THREE.Texture; stands: THREE.Vector3[]; fade: [number, number]; move?: (time: number, z: number) => void };
  /** Light from the photograph itself: the sky above, the ground below, and the same picture mirrored behind. */
  function sky(i: number, id: string, turn: number) {
    const P = PLACES[id], s = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: pics[i].t }, h: { value: P.hor }, sun: { value: SUN }, k: { value: new THREE.Vector3(...P.sun) } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform sampler2D t;uniform float h;uniform vec3 sun,k;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)/3.14159;vec2 u=vec2(.5+a*.98,n.y>0.?mix(h,.985,pow(n.y,.62)):mix(h,.04,pow(-n.y,.7)));u.x=1.-abs(1.-abs(u.x));vec3 c=texture2D(t,u,2.).rgb*1.68;c+=c*2.2*smoothstep(.55,1.1,max(c.r,c.b));float s=max(dot(n,sun),0.);c+=k*(pow(s,26.)*1.5+pow(s,5.)*.10);if(n.y<0.)c*=mix(1.,.55,-n.y);gl_FragColor=vec4(c,1.);}` })); ball.rotation.y = turn; s.add(ball); return bakeEnv(r, s, 0.01);
  }

  async function mediterranean(env: THREE.Texture): Promise<Land> {
    const [stone, rubble, bits] = await Promise.all([load('terrace'), load('rubble'), model(`${base}models/place-mediterranean.glb`)]), g = new THREE.Group(), rnd = seeded(7), END = -50, L = -15.2, R = 8.2;
    const floor = laid(env, stone, 'terrace', 13, 'vec3(1.62,1.36,1.04)', 1.15, 'mix(.92,.58,smoothstep(.45,.9,hi))', { shade: GROUND, head: 'float hi_;', colour: 'float gr=dot(tx.rgb,vec3(.33));col=mix(vec3(gr)*vec3(1.72,1.44,1.10),col,.45);' });
    // the shader's roughness needs the height read just before it
    g.add(mesh(flat(L - 3, R + 3, DOOR.z + 0.5, END, 1, 1, () => 0), floor, false), mesh(new THREE.BoxGeometry(R - L + 6, 40, 1).translate((L + R) / 2, -20.02, END + 0.45), laid(env, rubble, 'rubble', 9, 'vec3(1.30,1.16,.98)', 1.2, '.92')));
    const wall = laid(env, rubble, 'rubble', 9, 'vec3(1.30,1.16,.98)', 1.2, '.92'), cap = laid(env, stone, 'cap', 10, 'vec3(1.75,1.50,1.18)', 0.7, '.80', { colour: 'col=mix(vec3(dot(col,vec3(.33)))*vec3(1.08,1.,.86),col,.4);bA=1.;' }), caps: THREE.BufferGeometry[] = [], cores: THREE.BufferGeometry[] = [];
    const run = (x: number, h: number) => { cores.push(new THREE.BoxGeometry(2.5, h, 60).translate(x, h / 2, DOOR.z + 9.5 - 30)); for (let z = DOOR.z + 6; z > END + 1; ) { const d = 3.4 + rnd() * 2.6; caps.push(block(3.0 + rnd() * 0.16, 0.55, d - 0.07, x + (rnd() - 0.5) * 0.1, h + 0.24, z - d / 2, rnd, 0.11, 0.5)); z -= d; } };
    run(L, 3.5); run(R, 3.5); for (const x of [L, R]) { cores.push(new THREE.BoxGeometry(3.6, 5.2, 3.6).translate(x, 2.6, END + 1.8)); caps.push(block(4.3, 0.62, 4.3, x, 5.5, END + 1.8, rnd, 0.12, 0.2)); }
    for (let x = L + 1.9; x < R - 2; ) { const w = Math.min(R - 1.8 - x, 3.2 + rnd() * 2.2); caps.push(block(w - 0.07, 1.15, 1.7, x + w / 2, 0.50, END + 0.95, rnd, 0.13, 0.5)); x += w; }
    g.add(mesh(mergeGeometries(cores)!, wall), mesh(mergeGeometries(caps)!, cap));
    const kit = parts(bits.scene, env), spots: THREE.Vector3[] = [];
    const put = (names: string[], x: number, z: number, s: number, turn: number, y = 0, r_ = 2.6) => { for (const n of names) g.add(kit(n, x, y, z, s, turn)); if (!y) spots.push(new THREE.Vector3(x, z, r_ * s)); };
    const tree = ['potted_plant_01_stem', 'potted_plant_01_pebbles', 'potted_plant_01_pot', 'potted_plant_01_leaves'], bush = ['potted_plant_02_pot', 'potted_plant_02_leaves', 'potted_plant_02_dirt'];
    put(tree, 5.6, -13, 0.52, 0.6); put(bush, 5.9, -16.4, 0.55, 2.0); put(bush, 5.7, -27.5, 0.60, 3.2); put(tree, 5.7, -33.5, 0.62, 1.2); put(bush, 5.9, -37.2, 0.50, 5.2);
    put(bush, -12.6, -9, 0.58, 0.9); put(tree, -12.5, -17.5, 0.62, 4.2); put(bush, -12.7, -21, 0.52, 1.7);
    for (const [x, z, s, y] of [[R, -9.5, 0.9, 3.75], [R, -22, 1.05, 3.75], [R, -30, 0.95, 3.75], [L, -16.5, 1.1, 3.75], [L, -48.2, 1.0, 5.8], [R, -48.2, 1.1, 5.8]]) { g.add(kit('planter_pot_clay', x, y, z, 0.95 * s, z)); for (const k of [0, 1.1, 2.1]) g.add(kit('shrub_04', x, y + 1.35 * s, z, (0.62 + k * 0.05) * s, z * 2 + k)); }
    const d = drift(env, rnd, { shape: petal(), colours: ['#c0206a', '#d8428a', '#a81a58', '#e27aa6'], lying: 130, falling: lite ? 14 : 30, size: 0.15, y: () => 0, at: () => { const e = rnd() ** 2; return [rnd() < 0.5 ? L + 1.8 + e * 9 : R - 1.8 - e * 9, -4 - rnd() * 44]; } }); g.add(d.mesh);
    return { group: g, env, stands: spots, fade: [400, 500], move: d.move };
  }

  async function alpine(env: THREE.Texture): Promise<Land> {
    const [wood, bits] = await Promise.all([load('planks'), model(`${base}models/place-alpine.glb`)]), g = new THREE.Group(), rnd = seeded(11), X0 = -10.6, X1 = 2.9, END = -49, boards: THREE.BufferGeometry[] = [], W = 1.42;
    // boards across the way, each cut from its own piece of the photographed wood
    for (let z = DOOR.z + 0.6; z > END; z -= W + 0.09) { const l = X1 - X0 + rnd() * 0.5, b = new RoundedBoxGeometry(l, 0.42, W, 2, 0.055), p = b.attributes.position, n = b.attributes.normal, u = b.attributes.uv, col = Math.floor(rnd() * 5), off = rnd(), shade = 0.74 + rnd() * 0.42, c = new Float32Array(p.count * 3), flip = rnd() < 0.5 ? 1 : -1;
      for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getY(i)) < 0.5; u.setXY(i, (col + 0.5 + (flip * (side ? p.getY(i) : p.getZ(i)) / W) * 0.90) / 5, p.getX(i) / 7.2 + off); const k = shade * (side ? 0.62 : 1); c.set([k, k * (0.99 + rnd() * 0.004), k], i * 3); }
      b.setAttribute('color', new THREE.BufferAttribute(c, 3)); b.rotateY((rnd() - 0.5) * 0.008).rotateX((rnd() - 0.5) * 0.016).translate((X0 + X1) / 2 + (rnd() - 0.5) * 0.35, -0.21 + (rnd() - 0.5) * 0.035, z - W / 2); boards.push(b); }
    const deck = beyond(new THREE.MeshStandardMaterial({ map: wood.c, normalMap: wood.n, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.60, vertexColors: true, color: new THREE.Color(2.5, 2.35, 2.2) }), env, { key: 'deck', shade: `if(vB.y>-.06){${GROUND}}`, normal: 'keep' }); g.add(mesh(mergeGeometries(boards)!, deck));
    const beam = beyond(new THREE.MeshStandardMaterial({ map: wood.c, normalMap: wood.n, roughness: 0.75, color: new THREE.Color(1.35, 1.25, 1.15) }), env, { key: 'beam', shade: 'o*=smoothstep(-4.6,-1.,vB.y)*.6+.4;' }), posts: THREE.BufferGeometry[] = [], ropes: THREE.BufferGeometry[] = [], tops: THREE.Vector3[][] = [[], []];
    for (const x of [X0 + 1.3, X1 - 1.3]) posts.push(new THREE.BoxGeometry(0.8, 1.0, 47).translate(x, -0.92, -26));
    for (let z = -8; z > END; z -= 9.8) [X0 - 0.15, X1 + 0.35].forEach((x, k) => { const h = 3.5 + rnd() * 0.25, r0 = 0.52, post = new THREE.CylinderGeometry(r0 * 0.94, r0, h + 6, 22, 4), p = post.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setX(i, p.getX(i) * (1 + 0.05 * Math.sin(a * 5 + x + z))); if (p.getY(i) > h / 2 + 2.9) p.setY(i, p.getY(i) + 0.06 * Math.sin(a * 3)); } post.computeVertexNormals(); const u = post.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.6, u.getY(i) * 1.3); posts.push(post.translate(x, h / 2 - 3, z)); tops[k].push(new THREE.Vector3(x, h - 0.7, z)); });
    for (const t of tops) for (let i = 0; i < t.length - 1; i++) { const a = t[i], b = t[i + 1], c = Array.from({ length: 13 }, (_, j) => { const s = j / 12; return new THREE.Vector3().lerpVectors(a, b, s).setY(lerp(a.y, b.y, s) - 1.25 * 4 * s * (1 - s)); }); ropes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 40, 0.105, 8)); }
    for (const t of tops) for (const p of t) for (const q of [-0.12, 0.10]) ropes.push(new THREE.TorusGeometry(0.60, 0.11, 8, 28).rotateX(Math.PI / 2).translate(p.x, p.y + q, p.z));
    const twist = beyond(new THREE.MeshStandardMaterial({ color: '#8d7a5e', roughness: 0.95 }), env, { key: 'rope', colour: 'diffuseColor.rgb*=.62+.5*smoothstep(-.4,.7,sin(vB.z*26.+vB.y*22.+vB.x*19.));bN=normalize(vBn);' }); g.add(mesh(mergeGeometries(posts.map((p) => p.index ? p.toNonIndexed() : p))!, beam), mesh(mergeGeometries(ropes)!, twist));
    const kit = parts(bits.scene, env), spots: THREE.Vector3[] = [], lamp = (x: number, y: number, z: number, s: number, t: number) => { for (const n of ['wooden_lantern_01', 'wooden_lantern_01_door', 'wooden_lantern_01_handle']) g.add(kit(n, x, y, z, s, t)); };
    lamp(X1 - 1.7, 0, -38.5, 1.0, -0.5); spots.push(new THREE.Vector3(X1 - 1.7, -38.5, 1.3)); lamp(X0 + 1.8, 0, -20, 1.0, 0.5); spots.push(new THREE.Vector3(X0 + 1.8, -20, 1.3));
    for (const [n, x, y, z, s, t] of [['09', -15.5, -4.6, -9, 0.62, 0.4], ['12', 8.4, -4.7, -11, 0.6, 2], ['11', -19, -5, -15, 0.65, 1], ['11', 9.5, -4.6, -17, 0.42, 4]] as const) g.add(kit(`rock_moss_set_02_rock${n}`, x, y, z, s, t));
    return { group: g, env, stands: spots, fade: [400, 500] };
  }

  async function kyoto(env: THREE.Texture): Promise<Land> {
    const [path, gravel, moss, bits] = await Promise.all([load('path'), load('gravel'), load('moss'), model(`${base}models/place-kyoto.glb`)]), g = new THREE.Group(), rnd = seeded(5);
    const bend = (z: number) => CASE_X + 1.8 * smooth(-34, -62, z) + 0.7 * Math.sin(z * 0.11) * smooth(-6, -20, z), hill = (x: number, z: number) => { const s = Math.abs(x - bend(z)), k = smooth(7.0, 12.5, s); return k * (1.25 + 0.85 * Math.sin(x * 0.42 + z * 0.27) + 0.55 * Math.sin(z * 0.61 - x * 0.2)) * 0.8 + 0.14 * k * Math.sin(x * 2.1) * Math.sin(z * 1.8) - 0.10 * smooth(4.6, 5.2, s) * (1 - k); };
    const floor = laid(env, path, 'garden', 13, 'vec3(.80,.86,.92)', 1.0, 'bW', { shade: GROUND, uniforms: { tG: { value: gravel.c }, tGn: { value: gravel.n }, tM: { value: moss.c }, tMn: { value: moss.n } }, head: `uniform sampler2D tG,tGn,tM,tMn;float bend(float z){return ${CASE_X}+1.8*smoothstep(34.,62.,-z)+.7*sin(z*.11)*smoothstep(6.,20.,-z);}`,
      colour: `col=mix(vec3(dot(col,vec3(.33)))*vec3(.94,1.,1.07),col,.38)*.50;float s=abs(vB.x-bend(vB.z)),rg=(fbm2(vB.xz*.9)-.5)*1.5,isG=smoothstep(4.7,4.85,s+rg*.55+(1.-hi)*.35),isM=smoothstep(7.2,8.4,s+rg*1.4);
        vec3 gc=texture2D(tG,vB.xz/8.).rgb*1.15,gn=triN(tGn,vB/8.,vec3(0.,1.,0.),n0,1.6),mc=texture2D(tM,vB.xz/9.).rgb,mn=triN(tMn,vB/5.,vec3(0.,1.,0.),n0,1.5);float mf=fbm2(vB.xz*9.),mg=fbm2(vB.xz*.7+5.);mc=mix(vec3(.030,.048,.010),vec3(.135,.165,.024),clamp(mf*.8+mg*.7-.35,0.,1.))*(.6+.9*dot(mc,vec3(.6)));mn=normalize(mn+vec3(vn2(vB.xz*22.)-.5,0.,vn2(vB.xz*22.+9.)-.5)*.9);
        float wet=smoothstep(.40,.62,fbm2(vB.xz*.45+2.)+.18*(1.-hi));bW=mix(mix(.40,.09,wet),.55,smoothstep(.6,1.,hi)*.15);bN=normalize(mix(bN,n0,wet*.55));
        col=mix(col,gc,isG);bN=normalize(mix(bN,gn,isG));bW=mix(bW,.70,isG);bA=mix(bA,.85,isG);col=mix(col,mc,isM);bN=normalize(mix(bN,mn,isM));bW=mix(bW,.96,isM);bA=mix(bA,.55+.45*mf,isM);` });
    g.add(mesh(flat(-34, 26, DOOR.z + 0.5, -92, 150, 220, hill), floor, false));
    const kit = parts(bits.scene, env, true), spots: THREE.Vector3[] = [], rock = (n: string, x: number, z: number, s: number, t: number) => { g.add(kit(`rock_moss_set_02_rock${n}`, x, hill(x, z) - 0.8 * s, z, s, t)); spots.push(new THREE.Vector3(x, z, 6 * s)); };
    rock('09', 6.8, -15, 0.42, 1.2); rock('11', -14.5, -14, 0.38, 0.4); rock('12', -13.4, -31, 0.40, 2.2); rock('07', 9.6, -40, 0.42, 3.0); rock('11', -17.5, -46, 0.55, 5.0); rock('09', 5.4, -50, 0.36, 4.1); rock('12', 16, -28, 0.5, 0.2);
    for (let i = 0; i < 46; i++) { const z = -5 - rnd() * 58, side = rnd() < 0.5 ? -1 : 1, x = bend(z) + side * (8.6 + rnd() ** 1.5 * 11); g.add(kit(`fern_02_${'abc'[i % 3]}`, x, hill(x, z) - 0.1, z, 0.42 + rnd() * 0.42, rnd() * 7)); }
    // a stone lantern: turned, cut to six sides, its roof under moss
    const old = laid(env, gravel, 'lantern', 7, 'vec3(1.5,1.55,1.55)', 0.9, '.88', { uniforms: { tM: { value: moss.c } }, head: 'uniform sampler2D tM;', colour: 'float mo=smoothstep(.35,.75,n0.y+(fbm2(vB.xz*2.4+vB.y)-.5)*.9)*smoothstep(4.2,5.6,vB.y);col=mix(col,vec3(.085,.11,.018)*(.5+1.2*fbm2(vB.xz*11.)),mo);bA=1.;' });
    const lantern = (x: number, z: number, s: number) => { const y = hill(x, z), six = (a: number, b: number, h: number, at: number, seg = 6) => new THREE.CylinderGeometry(a, b, h, seg, 3).translate(0, at, 0), P = [six(1.15, 1.45, 0.7, 0.2), six(0.62, 0.82, 2.5, 1.7, 14), six(1.35, 0.85, 0.65, 3.2), ...[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2; return new THREE.CylinderGeometry(0.15, 0.17, 1.35, 6).translate(Math.sin(a) * 0.84, 4.2, Math.cos(a) * 0.84); }), new THREE.LatheGeometry([[0, 6.0], [0.30, 5.95], [0.72, 5.55], [1.35, 5.18], [1.86, 5.0], [1.92, 4.86], [1.78, 4.78], [0, 4.80]].map(([a, b]) => new THREE.Vector2(a, b)), 6), new THREE.SphereGeometry(0.34, 16, 12).scale(1, 1.25, 1).translate(0, 6.25, 0)].map((q) => { const n = q.index ? q.toNonIndexed() : q; n.computeVertexNormals(); return n; });
      const o = mesh(mergeGeometries(P)!, old); o.position.set(x, y, z); o.scale.setScalar(s); const glow = beyond(new THREE.MeshStandardMaterial({ color: '#2a1405', emissive: '#ff9a3c', emissiveIntensity: 2.6, roughness: 0.9 }), env, { key: 'glow' }), f = mesh(new THREE.CylinderGeometry(0.70, 0.70, 1.3, 6), glow, false); f.position.set(x, y + 4.2 * s, z); f.scale.setScalar(s); g.add(o, f); spots.push(new THREE.Vector3(x, z, 2.2 * s)); };
    lantern(6.6, -29.5, 0.92); lantern(-13.6, -22, 0.85);
    const d = drift(env, rnd, { shape: maple(), colours: ['#b8330c', '#d2561a', '#9c1f0a', '#d98324', '#7e1a08'], lying: 420, falling: lite ? 16 : 40, size: 0.30, y: hill, at: () => { const z = -4 - rnd() * 60, e = rnd(); return [bend(z) + (rnd() < 0.5 ? -1 : 1) * (1.5 + e * 15), z]; } }); g.add(d.mesh);
    return { group: g, env, stands: spots, fade: [58, 82], move: d.move };
  }
  /** Borrowed models, by name, in the scene's units. */
  function parts(root: THREE.Object3D, env: THREE.Texture, green = false) {
    const seen = new Map<THREE.Material, THREE.Material>(); root.updateMatrixWorld(true); const own = (m: THREE.MeshStandardMaterial) => { let n = seen.get(m); if (!n) { const leaf = m.alphaTest > 0 || m.transparent, c = m.clone(); c.metalness = 0; if (leaf) { c.transparent = false; c.alphaTest = 0.42; c.side = THREE.DoubleSide; c.color.setRGB(0.86, 0.84, 0.60); } if (/glass/.test(m.name)) { c.emissive.set('#ff9a3c'); c.emissiveIntensity = 2.4; } for (const t of [c.map, c.normalMap]) if (t) t.anisotropy = aniso; if (/rock/.test(m.name)) c.roughness = 0.78; const mossy = /rock/.test(m.name) && green; n = beyond(c, env, mossy ? { key: 'mossrock', colour: '#include <map_fragment>\n{vec3 n=normalize(vBn);float q=fbm2(vB.xz*1.3+vB.y),mo=smoothstep(.42,.86,n.y*.85+(q-.5)*1.1+.12);diffuseColor.rgb*=.72;diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.040,.060,.012),vec3(.15,.18,.03),fbm2(vB.xz*7.+vB.y*5.)),mo);bA=1.-.25*mo;}', normal: 'keep' } : { key: leaf ? 'plant' : /glass/.test(m.name) ? 'glass' : 'thing' }); seen.set(m, n); } return n; };
    return (name: string, x: number, y: number, z: number, s: number, turn: number) => {
      const src = root.getObjectByName(name); if (!src) throw new Error(`no ${name}`); const o = src.clone(true), h = new THREE.Group(), keep = /lantern|potted/.test(name); if (!keep) o.position.set(0, /rock/.test(name) ? o.position.y : 0, 0);
      o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.material = own(m.material as THREE.MeshStandardMaterial); m.castShadow = m.receiveShadow = true; } }); h.add(o); h.position.set(x, y, z); h.scale.setScalar(10 * s); h.rotation.y = turn; return h;
    };
  }

  /* the light goes from the studio's to the place's as the case passes through: both are baked, one small pass mixes them */
  const size = (studioEnv as THREE.CubeTexture & { mipmaps: { width: number }[] }).mipmaps[0].width, levels = studioEnv.mipmaps!.length, both = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  for (let l = 0; l < levels; l++) (both.texture.mipmaps as { width: number; height: number }[]).push({ width: size >> l, height: size >> l }); (both.texture as THREE.Texture & { isPMREMTexture: boolean }).isPMREMTexture = true;
  const mixU = { a: { value: studioEnv }, b: { value: studioEnv }, k: { value: 0 }, f: { value: 0 }, l: { value: 0 } }, mixer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: mixU, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 u;uniform samplerCube a,b;uniform float k,l;uniform int f;void main(){vec3 d=f==0?vec3(1.,-u.y,-u.x):f==1?vec3(-1.,-u.y,u.x):f==2?vec3(u.x,1.,u.y):f==3?vec3(u.x,-1.,-u.y):f==4?vec3(u.x,-u.y,1.):vec3(-u.x,-u.y,-1.);gl_FragColor=mix(textureLod(a,d,l),textureLod(b,d,l),k);}' })), room = new THREE.Scene(), eye = new THREE.Camera(); mixer.frustumCulled = false; room.add(mixer);
  /** Slide or enlarge the photograph a little so the frame never runs past its edge, on any screen. */
  const v = new THREE.Vector3(); function fit(P: Place, c: THREE.PerspectiveCamera) {
    let x0 = 9, x1 = -9, y1 = -9; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { v.set(x, y, 0.5).applyMatrix4(c.projectionMatrixInverse).applyMatrix4(c.matrixWorld).sub(c.position); const w = Math.max(0.1, -v.z); x0 = Math.min(x0, v.x / w); x1 = Math.max(x1, v.x / w); y1 = Math.max(y1, v.y / w); }
    const k = Math.min(1 / (2 * Math.tan((P.view * Math.PI) / 360)), (0.985 * ASPECT) / (x1 - x0)), u0 = 0.5 + P.pan + (x0 * k) / ASPECT, u1 = 0.5 + P.pan + (x1 * k) / ASPECT; U.uView.value.set(k, P.hor - Math.max(0, P.hor + y1 * k - 0.992), 0, P.pan + Math.max(0, 0.006 - u0) - Math.max(0, u1 - 0.994));
  }
  let mixed = '', at = 0; const lands: (Land & { lit: THREE.Texture } | undefined)[] = [], busy = new Map<number, Promise<void>>(), base0 = sun.color.clone(), want = new THREE.Color();
  return {
    group, U, ready: (i: number) => !!lands[i], get place() { return LANDS[at]; },
    /** Fetch a place once. warm: compile what it needs before anyone looks. */
    load(i: number, warm: (g: THREE.Object3D) => Promise<void>) {
      if (!busy.has(i)) busy.set(i, (async () => { const id = LANDS[i], env = sky(i, id, 0), l = await { mediterranean, alpine, kyoto }[id as 'kyoto'](env); l.group.visible = false; group.add(l.group); await warm(l.group); lands[i] = { ...l, lit: sky(i, id, -KEY) }; })().catch((e) => { busy.delete(i); throw e; })); return busy.get(i)!;
    },
    show(i: number) { at = i; const P = PLACES[LANDS[i]]; U.tPic.value = pics[i].t; U.uWater.value = P.water; U.uMist.value = P.mist; const l = lands[i]; lands.forEach((x, k) => x && (x.group.visible = k === i)); stands.forEach((s, k) => (l?.stands[k] ? s.copy(l.stands[k]) : s.set(0, 99, 1))); if (l) U.uFade.value.set(...l.fade); mixed = ''; },
    /** a: how far along the way out. z: where the case is. Returns the light to use. */
    set(a: number, z: number, time: number, camera: THREE.PerspectiveCamera): THREE.Texture {
      const d = door(a), P = PLACES[LANDS[at]], l = lands[at]; group.visible = a > 0 && d.open > 0; if (!a) { sun.color.copy(base0); return studioEnv; } U.uDeep.value = camera.position.z < DOOR.z ? 1 : d.deep; fit(P, camera); U.uTime.value = time; l?.move?.(time, z);
      const k = lit(a), key = `${at}${k.toFixed(4)}${!!l}`; want.setRGB(...P.sun); const strong = Math.max(...P.sun); want.multiplyScalar(1 / strong); sun.color.copy(base0).lerp(want, k);
      if (k <= 0 || !l) return studioEnv; if (key !== mixed) { mixed = key; mixU.b.value = l.lit; mixU.k.value = k * 0.80; const was = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; for (let l = 0; l < levels; l++) for (let f = 0; f < 6; f++) { mixU.l.value = l; mixU.f.value = f; r.setRenderTarget(both, f, l); r.render(room, eye); } r.setRenderTarget(was); r.autoClear = auto; } return both.texture;
    },
    /** The case's own sunlight at this moment, and how much more the place gets while the case is still in the studio. */
    sun(a: number, studio_: number) { const P = PLACES[LANDS[at]], k = lit(a), s = lerp(studio_, Math.max(...P.sun), k); U.uSunK.value.set(P.sun[0] / (s * sun.color.r), P.sun[1] / (s * sun.color.g), P.sun[2] / (s * sun.color.b)); return s; },
  };
}
export type Away = Awaited<ReturnType<typeof createAway>>;
