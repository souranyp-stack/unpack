/* The basalt stage: a split block of dark stone with a worn, faintly reflective top. */
import * as THREE from 'three';
import { NOISE } from './sky.ts';
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const fb = (x: number, y: number, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.1 + 3.3; y = y * 2.1 + 1.7; a *= 0.5; } return s; };

/** How dark the ground is under the case: its footprint, and each tyre. Needs uFoot, uOn and uTy. */
export const UNDER = `float rb(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      float under(vec3 w){vec2 d=w.xz-uFoot.xy,u=vec2(uFoot.z*d.x-uFoot.w*d.y,uFoot.w*d.x+uFoot.z*d.y);float o=1.-.78*uOn.x*smoothstep(1.25,-1.1,rb(u,vec2(1.75,1.1),.4));
        float l=rb(d,vec2(2.75,1.9),.35);o*=1.-uOn.y*(.62*smoothstep(1.5,0.,l)+.36*smoothstep(.30,-.02,l));
        for(int i=0;i<4;i++){float r=length(w.xz-uTy[i].xy),h=uTy[i].z;o*=1.-(.85*exp(-r*r*17.)+.35*exp(-r*r*3.2))*exp(-h*3.6);}return o;}`;
export async function createSlab(base: string, mirror: { tex: THREE.Texture; matrix: THREE.Matrix4 }, foot: { box: THREE.Vector4; on: THREE.Vector2; tyres: THREE.Vector3[] }) {
  const T = new THREE.TextureLoader(), load = async (n: string, srgb = false) => { const t = await T.loadAsync(`${base}tex/${n}.avif`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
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
  const u = { tBc: { value: bc }, tBn: { value: bn }, tSc: { value: sc }, tSn: { value: sn }, tRefl: { value: mirror.tex }, uRefl: { value: mirror.matrix }, uGlow: { value: 1 }, uFoot: { value: foot.box }, uOn: { value: foot.on }, uTy: { value: foot.tyres }, uCut: { value: -99 }, uWet: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 }, uCrack: { value: new THREE.Vector4() } };
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.7, envMapIntensity: 0.34 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = `varying vec3 vW,vNW;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvW=transformed;vNW=objectNormal;');
    s.fragmentShader = `uniform sampler2D tBc,tBn,tSc,tSn,tRefl;uniform mat4 uRefl;uniform float uGlow,uCut,uWet,uRain,uTime;uniform vec4 uCrack;uniform vec4 uFoot;uniform vec2 uOn;uniform vec3 uTy[4];varying vec3 vW,vNW;${NOISE}
      vec3 tN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;a.xy*=k;b.xy*=k;c.xy*=k;a=vec3(a.xy+n.zy,abs(a.z)*n.x);b=vec3(b.xy+n.xz,abs(b.z)*n.y);c=vec3(c.xy+n.xy,abs(c.z)*n.z);return normalize(a.zyx*w.x+b.xzy*w.y+c.xyz*w.z);}
      ${UNDER}
      /** Rings where drops land: how much the surface leans, in x and z. */
      vec2 rings(vec2 p,float n){vec2 g=p*n,i=floor(g),o=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);float r=h12(c),t=uTime*(1.1+r*.5)+r*7.,k=floor(t),f=fract(t);vec2 at=c+.5+(vec2(h12(c+k*1.7),h12(c+k*2.9+4.))-.5)*.8,d=g-at;float l=length(d),w=l-f*1.05;o+=d/max(l,.02)*sin(w*30.)*exp(-w*w*90.)*(1.-f)*(1.-f);}return o;}
      /** The place where the corner came down: a shallow bite and the cracks that ran out of it. x: how deep, y: bright fresh edge */
      vec2 crack(vec2 p){vec2 d=p-uCrack.xy;float r=length(d),k=uCrack.z;if(r>2.6||k<.01)return vec2(0.);float a=atan(d.y,d.x),o=0.,e=0.;for(int i=0;i<8;i++){float h=h12(vec2(float(i),2.3)),L=(.55+1.75*h12(vec2(float(i),9.1)))*k,b=float(i)*.785+h*.7-3.14;float w=(vn2(vec2(r*2.6,float(i)*7.3))-.5)*.62+(vn2(vec2(r*11.,float(i)*3.1))-.5)*.11,q=mod(a-b-w+3.1416,6.2832)-3.1416;if(abs(q)>1.4)continue;float t=abs(sin(q))*r,wd=.034*max(0.,1.-r/L);o=max(o,smoothstep(wd,wd*.25,t)*step(r,L));e=max(e,smoothstep(wd*3.6,wd,t)*step(r,L));}
        float bite=.21+.13*vn2(vec2(a*1.6+9.,2.))+.05*vn2(vec2(a*6.,5.)),c=smoothstep(bite*k,bite*k*.72,r);return vec2(max(o,c*.42),max(e*.55,c*(.55+.7*vn2(p*24.))));}
      vec3 gN;vec2 ring;float flat_,pol;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `if(vW.z<uCut)discard;vec3 n0=normalize(vNW),w=pow(abs(n0),vec3(4.));w/=w.x+w.y+w.z;flat_=smoothstep(.80,.97,n0.y);vec3 p1=vW*.19,p2=vW*.62;
        vec3 side=texture2D(tBc,p1.zy).rgb*w.x+texture2D(tBc,p1.xz).rgb*w.y+texture2D(tBc,p1.xy).rgb*w.z,tp=texture2D(tSc,vW.xz*.34).rgb;tp=mix(vec3(dot(tp,vec3(.30,.55,.15)))*vec3(.93,.97,1.0),tp,.16);side=mix(vec3(dot(side,vec3(.33)))*vec3(.95,.98,1.),side,.35);float gr=fbm2(vW.xz*1.6);
        pol=.5+.9*(fbm2(vW.xz*3.1+4.)-.5)+.5*(gr-.5)+.35*(dot(tp,vec3(.33))-.35);pol=clamp(pol,0.,1.);diffuseColor.rgb=mix(side*.42,tp*vec3(.74,.95,1.18)*mix(.11,.24,gr),flat_);gN=mix(tN(tBn,p1,w,n0,1.15),normalize(tN(tSn,vW*.34,w,n0,.50)+(tN(tBn,p2,w,n0,.35)-n0)*.5),flat_);gN=normalize(gN);ring=vec2(0.);
        if(uCrack.z>.01&&flat_>.5){vec2 c=crack(vW.xz),e=vec2(.012,0.),g=vec2(crack(vW.xz+e.xy).x-c.x,crack(vW.xz+e.yx).x-c.x);diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.90*c.x),vec3(.20,.205,.21),c.y*(1.-c.x)*.62);gN=normalize(gN+vec3(g.x,0.,g.y)*1.1);pol*=1.-min(1.,c.x+c.y);}
        if(uWet>.001&&flat_>.01){float pool=smoothstep(.40,.66,fbm2(vW.xz*.85+11.)+.24*uWet)*uWet*flat_;diffuseColor.rgb*=1.-.72*uWet*flat_;gN=normalize(mix(gN,n0,pool*.92));if(uRain>.01)ring=(rings(vW.xz,1.7)+rings(vW.xz+5.3,2.9)*.8)*uRain*(.35+.65*pool);gN=normalize(gN+vec3(ring.x,0.,ring.y)*.16);pol=mix(pol,1.,.75*uWet*flat_)+pool*.7;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.86,mix(.58,.44,min(pol,1.)),flat_);roughnessFactor=mix(roughnessFactor,.34,clamp(uWet*flat_*(pol-.55),0.,1.));').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{float o=mix(1.,under(vW),flat_);reflectedLight.indirectDiffuse*=o;reflectedLight.indirectSpecular*=o*o;reflectedLight.directDiffuse*=mix(.5,1.,o);reflectedLight.directSpecular*=o;}').replace('#include <opaque_fragment>', `if(flat_>.01){vec3 V=normalize(cameraPosition-vW);float fr=.13+.62*pow(1.-max(dot(V,vec3(0.,1.,0.)),0.),4.);vec4 rp=uRefl*vec4(vW,1.);vec2 uv=rp.xy/rp.w+(gN.xz-n0.xz)*vec2(.030,.055)+ring*vec2(.010,.016);vec3 rf=textureLod(tRefl,uv,max(mix(3.6,2.2,pol),0.)).rgb*.6+textureLod(tRefl,uv,5.).rgb*.4;outgoingLight+=rf*fr*flat_*uGlow*mix(.7,1.,pol);}\n#include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'slab';
  return { mesh, u, mat: m };
}
