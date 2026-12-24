/* The basalt stage: a split block of dark stone with a worn, faintly reflective top. */
import * as THREE from 'three';
import { NOISE } from './sky.ts';
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const fb = (x: number, y: number, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.1 + 3.3; y = y * 2.1 + 1.7; a *= 0.5; } return s; };

export async function createSlab(base: string, mirror: { tex: THREE.Texture; matrix: THREE.Matrix4 }) {
  const T = new THREE.TextureLoader(), load = async (n: string, srgb = false) => { const t = await T.loadAsync(`${base}tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [bc, bn, sc, sn] = await Promise.all([load('basalt-c', true), load('basalt-n'), load('slab-c', true), load('slab-n')]);
  const na = 420, top = 46, side = 34, pos: number[] = [], ix: number[] = [], cx = -1.6;
  const rim = (a: number) => { const c = Math.cos(a), s = Math.sin(a), hw = 5.4, hd = 3.9, p = 5; const r = 1 / (Math.abs(c / hw) ** p + Math.abs(s / hd) ** p) ** (1 / p); const facet = Math.round(fb(c * 5 + 9, s * 5 + 4, 2) * 9) / 9; return r * (0.90 + 0.13 * facet + 0.045 * fb(c * 16, s * 16, 3)); };
  for (let k = 0; k <= top + side; k++) for (let i = 0; i < na; i++) {
    const a = (i / na) * Math.PI * 2, R = rim(a), c = Math.cos(a), s = Math.sin(a);
    if (k <= top) { const t = (k / top) ** 0.8, r = R * t, x = cx + c * r, z = s * r, chip = Math.max(0, (t - 0.93) / 0.07); pos.push(x, (fb(x * 1.1 + 40, z * 1.1 + 7) - 0.47) * 0.035 * Math.min(1, t * 1.5) - chip ** 2 * (0.05 + 0.16 * fb(c * 24, s * 24, 2)), z); }
    else { const t = (k - top) / side, y = -0.12 - t * 2.6, u = fb(c * 13 + y * 1.4, s * 13 - y * 0.8, 4) - 0.47, f = Math.round(fb(c * 7 + y * 0.9, s * 7 + 3, 2) * 7) / 7 - 0.5, r = R + u * 0.42 + f * 0.40 + 0.06 - t * 0.35; pos.push(cx + c * r, y, s * r); }
  }
  for (let k = 0; k < top + side; k++) for (let i = 0; i < na; i++) { const a = k * na + i, b = k * na + ((i + 1) % na); ix.push(a, b, a + na, b, b + na, a + na); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const u = { tBc: { value: bc }, tBn: { value: bn }, tSc: { value: sc }, tSn: { value: sn }, tRefl: { value: mirror.tex }, uRefl: { value: mirror.matrix }, uGlow: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.7, envMapIntensity: 0.55 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = `varying vec3 vW,vNW;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvW=transformed;vNW=objectNormal;');
    s.fragmentShader = `uniform sampler2D tBc,tBn,tSc,tSn,tRefl;uniform mat4 uRefl;uniform float uGlow;varying vec3 vW,vNW;${NOISE}
      vec3 tN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;a.xy*=k;b.xy*=k;c.xy*=k;a=vec3(a.xy+n.zy,abs(a.z)*n.x);b=vec3(b.xy+n.xz,abs(b.z)*n.y);c=vec3(c.xy+n.xy,abs(c.z)*n.z);return normalize(a.zyx*w.x+b.xzy*w.y+c.xyz*w.z);}
      vec3 gN;float flat_,pol;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `vec3 n0=normalize(vNW),w=pow(abs(n0),vec3(4.));w/=w.x+w.y+w.z;flat_=smoothstep(.80,.97,n0.y);vec3 p1=vW*.19,p2=vW*.62;
        vec3 side=texture2D(tBc,p1.zy).rgb*w.x+texture2D(tBc,p1.xz).rgb*w.y+texture2D(tBc,p1.xy).rgb*w.z,tp=texture2D(tSc,vW.xz*.34).rgb;float gr=fbm2(vW.xz*1.6);
        pol=smoothstep(.34,.62,fbm2(vW.xz*.9+4.)+(gr-.5)*.6);diffuseColor.rgb=mix(side*.42,tp*mix(.24,.40,gr),flat_);gN=mix(tN(tBn,p1,w,n0,1.15),normalize(tN(tSn,vW*.34,w,n0,.85)+(tN(tBn,p2,w,n0,.35)-n0)*.5),flat_);gN=normalize(gN);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.86,mix(.62,.36,pol),flat_);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <opaque_fragment>', `if(flat_>.01){vec3 V=normalize(cameraPosition-vW);float fr=.045+.60*pow(1.-max(dot(V,vec3(0.,1.,0.)),0.),4.);vec4 rp=uRefl*vec4(vW,1.);vec2 uv=rp.xy/rp.w+(gN.xz-n0.xz)*vec2(.030,.055);vec3 rf=textureLod(tRefl,uv,mix(3.6,2.2,pol)).rgb*.6+textureLod(tRefl,uv,5.).rgb*.4;outgoingLight+=rf*fr*flat_*uGlow*mix(.45,1.,pol);}\n#include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'slab';
  return { mesh, u, mat: m };
}
