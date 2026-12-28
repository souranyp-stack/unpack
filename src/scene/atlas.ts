/* The atlas: one printed sheet, a map on one side and its cover on the other. paper.ts gives it its shape.
   The ground on it is read from each photograph, so the contour lines and the picture always match. */
import * as THREE from 'three';
import { createPaper, PANELS } from './paper.ts';
import { NOISE } from './sky.ts';

const ASPECT = 16 / 9;
/** Read a soft height field from a picture's own light and shade. */
async function relief(img: HTMLImageElement) {
  const w = 256, h = 144, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = (d[i * 4] * 0.35 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.15) / 255;
  const blur = (s: Float32Array, n: number) => { let p = s; for (let k = 0; k < n; k++) { const q = new Float32Array(p.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += p[Math.min(h - 1, Math.max(0, j + dy)) * w + Math.min(w - 1, Math.max(0, i + dx))]; q[j * w + i] = t / 9; } p = q; } return p; };
  const b1 = blur(a, 5), b2 = blur(b1, 22); a = b1.map((v, i) => v * 0.45 + b2[i] * 0.55) as Float32Array<ArrayBuffer>;
  let lo = 1, hi = 0; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const o = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[(h - 1 - j) * w + i] = (a[j * w + i] - lo) / (hi - lo);
  const u = new Uint16Array(o.length); o.forEach((v, i) => (u[i] = THREE.DataUtils.toHalfFloat(v))); const t = new THREE.DataTexture(u, w, h, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/** The words on the outside of the folded map, white on black; the shader inks them. */
export type Cover = { title: string; line: string; no: string; place: string };
function cover(c: Cover) {
  const w = 710, h = 1000, k = document.createElement('canvas'), x = k.getContext('2d')!; k.width = w; k.height = h; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  x.font = '600 38px "Manrope Variable", Arial'; x.letterSpacing = '-1px'; x.fillText('UNPACK', 56, 104); x.textAlign = 'right'; x.font = '500 30px "Manrope Variable", Arial'; x.letterSpacing = '0px'; x.fillText(c.no, w - 56, 104); x.textAlign = 'left';
  x.font = '500 84px "Manrope Variable", Arial'; x.letterSpacing = '-3.4px'; const words = c.title.split(' '); let y = h - 168 - (words.length - 1) * 88; for (const t of words) { let z = 84; x.font = `500 ${z}px "Manrope Variable", Arial`; while (x.measureText(t).width > w - 108) x.font = `500 ${--z}px "Manrope Variable", Arial`; x.fillText(t, 54, y); y += 88; }
  x.font = '400 27px "Inter Variable", Arial'; x.letterSpacing = '0px'; x.globalAlpha = 0.72; x.fillText(c.line, 57, h - 98); x.fillText(c.place, 57, h - 58);
  const t = new THREE.CanvasTexture(k); t.anisotropy = 8; return t;
}
export type SheetState = { fold: number; rest: number; develop: number; live: number; paper: number; relief: number };

export async function createAtlas(urls: string[], covers: Cover[], live: THREE.Texture) {
  await Promise.all(['600 38px "Manrope Variable"', '500 84px "Manrope Variable"', '400 27px "Inter Variable"'].map((f) => document.fonts.load(f))).catch(() => {});
  const pics = await Promise.all(urls.map(async (url, i) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url.replace('.avif', '-s.avif'); await im.decode();          // a small print first, the 4K one once the page is up
     const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return { t, h: await relief(im), c: cover(covers[i]) }; }));
  const paper = createPaper(ASPECT), U = { tPic: { value: pics[0].t }, tH: { value: pics[0].h }, tCover: { value: pics[0].c as THREE.Texture }, tLive: { value: live }, tShape: { value: paper.tex }, uMid: { value: paper.centre }, uFold: { value: 0 }, uDev: { value: 1 }, uLive: { value: 1 }, uPaper: { value: 0 }, uRel: { value: 0 }, uAsp: { value: ASPECT }, uScreen: { value: ASPECT }, uTime: { value: 0 }, uGain: { value: 1 }, uHole: { value: 0 }, uTo: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3(0, 0, 0.5 / Math.tan(Math.PI / 12)) } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `uniform float uRel;uniform sampler2D tH;uniform highp sampler2D tShape;uniform vec4 uMid;uniform mat4 uTo;varying vec2 vUv,vDark;varying vec3 vP,vN,vTu,vTv;varying float vRow;
      void main(){vUv=uv;ivec2 k=ivec2(position.xy);vec4 c=texelFetch(tShape,ivec2(k.x,0),0),r=texelFetch(tShape,ivec2(k.y,1),0);
        float h=texture2D(tH,uv).r*uRel,z=c.y-uMid.y;                         // across first, then carried round the half fold
        vec3 n=vec3(c.z,c.w*r.z,c.w*r.w),p=vec3(c.x-uMid.x,r.x-uMid.z+z*r.z,r.y-uMid.w+z*r.w)+n*h;
        vDark=vec2(texelFetch(tShape,ivec2(k.x,2),0).r,texelFetch(tShape,ivec2(k.x,2),0).g);vRow=texelFetch(tShape,ivec2(k.y,3),0).r;
        mat3 R=mat3(uTo*modelMatrix);vN=normalize(R*n);vTu=normalize(R*vec3(c.w,-c.z*r.z,-c.z*r.w));vTv=normalize(R*vec3(0.,r.w,-r.z));
        vec4 w=modelMatrix*vec4(p,1.);vP=(uTo*w).xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform sampler2D tPic,tH,tLive,tCover;uniform float uDev,uLive,uPaper,uFold,uRel,uAsp,uScreen,uTime,uGain,uHole;uniform vec3 uEye;varying vec2 vUv,vDark;varying vec3 vP,vN,vTu,vTv;varying float vRow;${NOISE}
      float line(float v,float w){float f=fract(v),d=fwidth(v);return 1.-smoothstep(w*d,(w+1.)*d,min(f,1.-f));}
      void main(){
        vec3 N=normalize(vN),V=normalize(uEye-vP);bool front=dot(N,V)>0.;
        float fib=fbm2(vUv*vec2(uAsp,1.)*190.)*.6+fbm2(vUv*vec2(uAsp*30.,520.))*.4,h=texture2D(tH,vUv).r;vec3 c;
        if(front){
          // the map: ivory lines on graphite stock, every fifth one in brass
          float k=h*22.;vec3 stock=mix(vec3(.022,.0235,.026),vec3(.038,.040,.043),h)*(.80+.4*fib);
          float thin=line(k,.35)*.42,idx=line(k/5.,.5)*step(.03,h);vec3 map=stock+vec3(.62,.60,.56)*thin*.5;map=mix(map,vec3(.70,.47,.24),idx*.85);
          vec2 g=vUv*vec2(15.,8.);map+=max(line(g.x,.0),line(g.y,.0))*.05;
          vec3 pic=texture2D(tPic,vUv).rgb;pic=mix(vec3(dot(pic,vec3(.3,.6,.1))),pic,1.22)*1.75*(.93+.12*fib);
          // the picture floods in along its own contours, low ground first
          float t=uDev*1.16-.08,rv=smoothstep(h-.018,h+.018,t+(fib-.5)*.02);c=mix(map,pic,rv);float e=smoothstep(.045,.0,abs(h-t))*step(.001,uDev)*step(uDev,.999);c+=vec3(1.25,.78,.36)*e*.55;
          vec2 lu=vUv-.5;if(uScreen>uAsp)lu.y*=uScreen/uAsp;else lu.x*=uAsp/uScreen;lu=1.-abs(1.-abs(lu+.5));
          float lt=uLive*1.16-.08,lv=uLive>=.999?1.:smoothstep(h-.02,h+.02,lt);vec2 mh=min(vUv,1.-vUv)*vec2(uAsp,1.);bool inn=min(mh.x,mh.y)>.0125;if(uHole>.5&&inn&&lv>.5)discard;          // as a window: where the picture has opened there is no paper left
          vec3 lc=texture2D(tLive,lu).rgb;if(uHole>.5)lc=c;c=mix(c,lc,lv);float le=smoothstep(.04,.0,abs(h-lt))*step(.001,uLive)*step(uLive,.998);c+=vec3(1.25,.78,.36)*le*.5;
          vec2 m=min(vUv,1.-vUv)*vec2(uAsp,1.);float bd=1.-smoothstep(.0125,.0137,min(m.x,m.y));c=mix(c,vec3(.50,.475,.43)*(.86+.24*fib),bd*uPaper);          // the bare edge of the print
        }else{
          c=vec3(.036,.0375,.040)*(.72+.56*fib);
          vec2 q=vec2(vUv.x*${PANELS}.-${PANELS - 1}.,2.-vUv.y*2.);if(q.x>0.&&q.y>0.){                                                       // the cover, on the last panel
            float k=h*26.;c+=vec3(.70,.47,.24)*(line(k,.2)*.20+line(k/5.,.45)*.5)*smoothstep(.40,.56,q.y)*(1.-smoothstep(.86,.90,q.y));c=mix(c,vec3(.80,.77,.70)*(.9+.2*fib),texture2D(tCover,q).r);
            vec2 m=min(q,1.-q)*vec2(.71,1.);c=mix(c,vec3(.70,.47,.24),(1.-smoothstep(.0022,.0040,abs(min(m.x,m.y)-.030)))*.75);}
        }
        if(!front)N=-N;
        vec2 px=vec2(1./256.,1./144.);float hu=texture2D(tH,vUv+vec2(px.x,0.)).r-texture2D(tH,vUv-vec2(px.x,0.)).r,hv=texture2D(tH,vUv+vec2(0.,px.y)).r-texture2D(tH,vUv-vec2(0.,px.y)).r;if(front)N=normalize(N-(vTu*hu/(2.*px.x*uAsp)+vTv*hv/(2.*px.y))*uRel*1.1);
        float wv=vn2(vUv*vec2(uAsp,1.)*9.)-.5;N=normalize(N+(vTu*wv+vTv*(vn2(vUv*vec2(uAsp,1.)*7.+9.)-.5))*.055);                                  // handled paper is never quite flat
        // light on paper: one lamp from the upper left, a breath of light through the sheet, dark where two leaves meet
        vec3 L=normalize(vec3(-.55,.62,.75)-vP*.18);float d=max(dot(N,L),0.),thru=max(-dot(N,L),0.)*.16,sp=pow(max(dot(reflect(-L,N),V),0.),22.)*.10;
        float occ=(1.-.80*(front?vDark.x:vDark.y))*(1.-.72*(front?vRow:0.));
        float P=${PANELS}.,cx=abs(fract(vUv.x*P+.5)-.5)/P*uAsp,cy=abs(vUv.y-.5),ins=step(.02,vUv.x)*step(vUv.x,.98),wear=.55+.9*vn2(vUv*vec2(300.,220.));
        float valley=(1.-smoothstep(.0,.0075,cx))*ins,vy=1.-smoothstep(.0,.0085,cy),rub=((1.-smoothstep(.0004,.0022,cx))*ins+(1.-smoothstep(.0004,.0022,cy)))*wear;      // a soft trough, and ink rubbed off along its ridge
        vec3 q=c*(.20+1.02*d+thru)*(1.-.30*max(valley,vy))*occ+sp*occ;q=mix(q,vec3(.42,.40,.36)*(.25+.8*d)*occ,clamp(rub,0.,1.)*.34);
        gl_FragColor=vec4(mix(c,q,uPaper)*uGain,1.);}`,
  });
  const mesh = new THREE.Mesh(paper.geo, mat); mesh.frustumCulled = false; paper.set(0, 0);
  const twin = new THREE.Mesh(paper.geo, mat); twin.frustumCulled = false; twin.matrixAutoUpdate = false; twin.visible = false;          // the same sheet, for the suitcase's scene
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true;
  // a dark wall a hand's width behind the sheet, so the paper throws a shadow and is not lost in nothing
  const W = { uOn: { value: 0 }, uAt: { value: new THREE.Vector4() }, uTilt: { value: 0 } }, wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.ShaderMaterial({ uniforms: W, depthWrite: false, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float uOn;uniform vec4 uAt;varying vec3 p;${NOISE}
      float box(vec2 q,vec2 b,float s){vec2 a=smoothstep(b+s,b-s,abs(q));return a.x*a.y;}
      void main(){vec2 q=p.xy-uAt.xy;float r=length((q-vec2(-.10,.14))*vec2(.80,1.05)),g=exp(-r*r*2.6);vec3 c=vec3(.0030,.0033,.0036)+vec3(.0200,.0186,.0168)*g*(.90+.20*fbm2(p.xy*vec2(140.,150.)));
        float s=box(q-vec2(.055,-.075),uAt.zw*.5,.10);c*=1.-.86*s;gl_FragColor=vec4(mix(vec3(.0030,.0033,.0036),c,uOn),1.);}` })); wall.position.z = -0.34; wall.renderOrder = -1;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0.0030, 0.0033, 0.0036); scene.add(wall, mesh);
  return {
    scene, mesh, twin, aspect: ASPECT, get tall() { return paper.size.y; }, U, pictures: pics,
    show(i: number) { U.tPic.value = pics[i].t; U.tH.value = pics[i].h; U.tCover.value = pics[i].c; },
    /** Swap each small print for its 4K one, one at a time, starting with the one that is showing. */
    async sharpen(r: THREE.WebGLRenderer, pause: () => Promise<void>) {
      for (const [i, url] of urls.entries()) { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = url; try { await im.decode(); } catch { continue; } await pause(); const t = pics[i].t; t.dispose(); t.image = im; t.anisotropy = Math.min(16, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; r.initTexture(t); }
    },
    /** A picture cannot be drawn onto itself: let go of the live view while the sheet is in it. */
    detach(on: boolean) { U.tLive.value = on ? none : live; },
    /** Put the pool of light and the shadow behind the sheet. */
    light(x: number, y: number, k: number, on: number) { W.uAt.value.set(x, y, paper.size.x * k, paper.size.y * k); W.uOn.value = on; },
    set(s: SheetState) { paper.set(s.fold, s.rest); U.uFold.value = s.fold; U.uDev.value = s.develop; U.uLive.value = s.live; U.uPaper.value = s.paper; U.uRel.value = s.relief; },
  };
}
export type Atlas = Awaited<ReturnType<typeof createAtlas>>;
