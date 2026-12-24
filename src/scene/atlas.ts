/* The atlas: one printed sheet that folds like a real map. Columns pleat first, then the sheet folds in half.
   The ground on it is read from each photograph, so the contour lines and the picture always match. */
import * as THREE from 'three';
import { NOISE } from './sky.ts';

const ASPECT = 1672 / 941;
/** Read a soft height field from a picture's own light and shade. */
async function relief(img: HTMLImageElement) {
  const w = 256, h = 144, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = (d[i * 4] * 0.35 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.15) / 255;
  const blur = (s: Float32Array, n: number) => { let p = s; for (let k = 0; k < n; k++) { const q = new Float32Array(p.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += p[Math.min(h - 1, Math.max(0, j + dy)) * w + Math.min(w - 1, Math.max(0, i + dx))]; q[j * w + i] = t / 9; } p = q; } return p; };
  const b1 = blur(a, 5), b2 = blur(b1, 22); a = b1.map((v, i) => v * 0.45 + b2[i] * 0.55) as Float32Array<ArrayBuffer>;
  let lo = 1, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const o = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[(h - 1 - j) * w + i] = (a[j * w + i] - lo) / (hi - lo);
  const u = new Uint8Array(o.map((v) => v * 255)), t = new THREE.DataTexture(u, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export type SheetState = { fold: number; develop: number; live: number; paper: number; relief: number };

export async function createAtlas(urls: string[], live: THREE.Texture) {
  const pics = await Promise.all(urls.map(async (url) => { const im = new Image(); im.src = url; await im.decode(); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return { t, h: await relief(im) }; }));
  const U = { tPic: { value: pics[0].t }, tH: { value: pics[0].h }, tLive: { value: live }, uFold: { value: 0 }, uDev: { value: 1 }, uLive: { value: 1 }, uPaper: { value: 0 }, uRel: { value: 0 }, uAsp: { value: ASPECT }, uScreen: { value: ASPECT }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `uniform float uFold,uRel,uAsp;uniform sampler2D tH;varying vec2 vUv;varying vec3 vP;varying float vC;
      const float N=4.;
      vec3 bend(vec2 u,float up){
        float a=smoothstep(0.,.72,uFold)*1.535,b=smoothstep(.46,1.,uFold)*3.10,W=uAsp/N;
        float s=u.x*N,i=min(floor(s),N-1.),f=s-i,odd=mod(i,2.);
        float x=(i+f)*W*cos(a)-uAsp*.5*cos(a),z=(odd<.5?f:1.-f)*W*sin(a);vec3 n=normalize(vec3((odd<.5?-1.:1.)*sin(a),0.,cos(a)));
        vec3 p=vec3(x,u.y-.5,z)+n*up;
        if(p.y>0.){float c=cos(b),q=sin(b);float zz=p.z-W*sin(a)-.004;p=vec3(p.x,p.y*c-zz*q,p.y*q+zz*c+W*sin(a)+.004);}
        return p;}
      void main(){vUv=uv;float h=texture2D(tH,uv).r;vec3 p=bend(uv,h*uRel);vC=h;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D tPic,tH,tLive;uniform float uDev,uLive,uPaper,uFold,uAsp,uScreen,uTime;varying vec2 vUv;varying vec3 vP;varying float vC;${NOISE}
      float line(float v,float w){float f=fract(v),d=fwidth(v);return 1.-smoothstep(w*d,(w+1.)*d,min(f,1.-f));}
      void main(){
        vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));vec3 V=normalize(cameraPosition-vP);if(dot(n,V)<0.)n=-n;
        float fib=fbm2(vUv*vec2(uAsp,1.)*190.)*.6+fbm2(vUv*vec2(uAsp*30.,520.))*.4;
        // the map: ivory lines on graphite stock, every fifth one in brass
        float h=texture2D(tH,vUv).r,k=h*22.;vec3 stock=mix(vec3(.022,.0235,.026),vec3(.038,.040,.043),h)*(.80+.4*fib);
        float thin=line(k,.35)*.42,idx=line(k/5.,.5)*step(.03,h);vec3 map=stock+vec3(.62,.60,.56)*thin*.5;map=mix(map,vec3(.70,.47,.24),idx*.85);
        vec2 g=vUv*vec2(16.,9.);float gr=max(line(g.x,.0),line(g.y,.0))*.05;map+=gr;
        vec3 pic=texture2D(tPic,vUv).rgb;pic=mix(vec3(dot(pic,vec3(.3,.6,.1))),pic,1.22)*1.75;pic=pic*(.93+.12*fib);
        // the picture floods in along its own contours, low ground first
        float t=uDev*1.16-.08,rv=smoothstep(h-.018,h+.018,t+(fib-.5)*.02);vec3 c=mix(map,pic,rv);float e=smoothstep(.045,.0,abs(h-t))*step(.001,uDev)*step(uDev,.999);c+=vec3(1.25,.78,.36)*e*.55;
        vec2 lu=vUv-.5;if(uScreen>uAsp)lu.y*=uScreen/uAsp;else lu.x*=uAsp/uScreen;lu=1.-abs(1.-abs(lu+.5));
        float lt=uLive*1.16-.08,lv=uLive>=.999?1.:smoothstep(h-.02,h+.02,lt);vec3 lc=texture2D(tLive,lu).rgb;c=mix(c,lc,lv);float le=smoothstep(.04,.0,abs(h-lt))*step(.001,uLive)*step(uLive,.998);c+=vec3(1.25,.78,.36)*le*.5;
        if(!gl_FrontFacing)c=vec3(.030,.0315,.034)*(.75+.5*fib);
        // light on paper: one lamp from the upper left, darker in the creases
        vec3 L=normalize(vec3(-.55,.62,.75)-vP*.18);float d=max(dot(n,L),0.),sp=pow(max(dot(reflect(-L,n),V),0.),24.)*.10;
        float cx=abs(fract(vUv.x*4.+.5)-.5),cy=abs(vUv.y-.5);float ins=step(.02,vUv.x)*step(vUv.x,.98);float cr=(1.-smoothstep(.0,.012,cx))*ins*.38+(1.-smoothstep(.0,.0045,cy))*.38;cr*=.7+.6*vn2(vUv*vec2(300.,220.));
        vec3 q=c*(.24+.98*d)*(1.-cr*.75)+sp;q+=cr*vec3(.05,.048,.045)*d;
        gl_FragColor=vec4(mix(c,q,uPaper),1.);}`,
  });
  const g = new THREE.PlaneGeometry(1, 1, 192, 108), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0.0030, 0.0033, 0.0036); scene.add(mesh);
  return {
    scene, mesh, aspect: ASPECT, U, pictures: pics,
    show(i: number) { U.tPic.value = pics[i].t; U.tH.value = pics[i].h; },
    set(s: SheetState) { U.uFold.value = s.fold; U.uDev.value = s.develop; U.uLive.value = s.live; U.uPaper.value = s.paper; U.uRel.value = s.relief; },
  };
}
export type Atlas = Awaited<ReturnType<typeof createAtlas>>;
