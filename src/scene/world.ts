/* The coast. One set of meshes is both the miniature in the suitcase and the place the camera flies into:
   nothing is swapped, only the camera's size changes. Four numbers grow it: rock, sea, town, plants. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { noiseTex } from './maps.ts';
import { Mirror } from './mirror.ts';
import { createSky, SKY, SUN } from './sky.ts';
import { smooth } from './tracks.ts';

export const SEA = 0.93;                                                   // height of the water in the scene
export const CASE = { x: 2.625, z: 1.775, r: 0.40 };
const FLOOR = 0.312, SUNK = 1.62;
type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };
export type Growth = { rock: number; sea: number; town: number; plants: number; inside: number };

export async function loadWorld(base: string, lite: boolean, r: THREE.WebGLRenderer) {
  const T = new THREE.TextureLoader(), aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  const tex = async (n: string, srgb = false) => { const t = await T.loadAsync(`${base}tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [gltf, data, cliffC, cliffN, boulderC, boulderN, wallC, wallN, roofC, roofN] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}models/coast.glb`),
    fetch(`${base}models/coast.json`).then((x) => x.json()) as Promise<{ depth: { w: number; h: number; x: number; z: number; max: number; data: string }; grow: Record<string, number[][]> }>,
    tex('cliff-c', true), tex('cliff-n'), tex('boulder-c', true), tex('boulder-n'), tex('wall-c', true), tex('wall-n'), tex('roof-c', true), tex('roof-n'),
  ]);
  const noise = noiseTex();
  const U = {
    uRise: { value: 0 }, uTown: { value: 0 }, uPlants: { value: 0 }, uIn: { value: 0 }, uTime: { value: 0 }, uFloor: { value: FLOOR }, sunDir: { value: SUN }, tNoise: { value: noise }, uSea: { value: SEA },
  };
  const group = new THREE.Group(); group.position.y = SEA; group.name = 'coast';

  /* ----- shared shader pieces ----- */
  const VHEAD = 'uniform float uRise,uTown,uPlants,uTime,uIn;varying vec3 vL,vNW,vTag,vW;';
  const FHEAD = `uniform float uIn,uTime,uFloor;uniform vec3 sunDir;uniform sampler2D tNoise;varying vec3 vL,vNW,vTag,vW;${SKY}`;
  const HAZE = `{vec3 hv=vW-cameraPosition;float hd=length(hv);float hk=(1.-exp(-max(0.,hd-1.2)*.085))*uIn;outgoingLight=mix(outgoingLight,haze(hv/hd,sunDir),clamp(hk,0.,.96));}`;
  const CLIP = 'if(vW.y<uFloor&&uIn<.5)discard;';
  const AO = '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(vTag.x*vTag.x,.34+.66*vTag.x,uIn);reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.105,.080,.052)*uIn*(.4+.6*vTag.x);reflectedLight.indirectSpecular*=vTag.x;reflectedLight.directDiffuse*=mix(.45,1.,smoothstep(.0,.55,vTag.x));';
  const wire = (m: THREE.Material, edit: (s: Shader) => void, key: string) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); edit(s as unknown as Shader); }; m.customProgramCacheKey = () => key; return m; };

  const RISE_ROCK = `#include <begin_vertex>\nvL=transformed;vTag=color;transformed.y+=uRise;`;
  const RISE_TOWN = `#include <begin_vertex>\nvL=transformed;vTag=color;{float e=clamp((uTown*1.42-color.b)/.42,0.,1.);e=1.-pow(1.-e,3.);transformed.y+=uRise-(1.-e)*.42;}`;
  const varyW = '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;';
  const head = (s: Shader, body: string, attr = 'attribute vec3 color;') => { s.vertexShader = `${attr}${VHEAD}\n${s.vertexShader}`.replace('#include <begin_vertex>', body).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNW=objectNormal;').replace('#include <project_vertex>', varyW); };
  const depthOf = (body: string, key: string, attr?: string) => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); return wire(d, (s) => { head(s, body, attr); s.vertexShader = s.vertexShader.replace('vNW=objectNormal;', ''); s.fragmentShader = `varying vec3 vW;uniform float uFloor,uIn;\n${s.fragmentShader}`.replace('void main() {', `void main() {${CLIP}`); }, `depth-${key}`) as THREE.MeshDepthMaterial; };

  /* ----- light from the sky, for everything that belongs to the coast ----- */
  const sky = createSky();
  const envScene = new THREE.Scene(), envSky = createSky(); envSky.u.uIn.value = 1; envScene.add(envSky.mesh);
  { const g = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.13, 0.14) })); envScene.add(g); }
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(envScene, 0.006, 0.1, 100).texture; pm.dispose();
  const std = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMap: env, ...o }); lit.push(m); return m; };
  const lit: THREE.MeshStandardMaterial[] = [];

  /* ----- limestone: two scans projected from three sides, plus soil, scrub, sand and a wet line ----- */
  const rockU = { tCc: { value: cliffC }, tCn: { value: cliffN }, tBc: { value: boulderC }, tBn: { value: boulderN } };
  const rock = (isFar: boolean) => wire(std({ color: '#ffffff' }), (s) => {
    Object.assign(s.uniforms, rockU); head(s, isFar ? '#include <begin_vertex>\nvL=transformed;vTag=color;' : RISE_ROCK);
    s.fragmentShader = `uniform sampler2D tCc,tCn,tBc,tBn;${FHEAD}
      vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
      vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;a.xy*=k;b.xy*=k;c.xy*=k;
        a=vec3(a.xy+n.zy,abs(a.z)*n.x);b=vec3(b.xy+n.xz,abs(b.z)*n.y);c=vec3(c.xy+n.xy,abs(c.z)*n.z);return normalize(a.zyx*w.x+b.xzy*w.y+c.xyz*w.z);}
      vec3 gN;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `${isFar ? 'if(uIn<.02)discard;' : CLIP}
        vec3 n0=normalize(vNW),w=pow(abs(n0),vec3(5.));w/=w.x+w.y+w.z;
        vec4 nz=texture2D(tNoise,vL.xz*.31),nf=texture2D(tNoise,vL.xz*1.7+vL.y*.6);
        const float S1=${isFar ? '.42' : '1.45'},S2=${isFar ? '1.6' : '6.4'};
        vec3 c1=tri(tCc,vL*S1,w),c2=tri(tBc,vL*S2,w);float g1=dot(c1,vec3(.33)),g2=dot(c2,vec3(.33));
        vec3 stone=mix(c1*vec3(1.02,1.0,.96),vec3(g1)*vec3(1.12,1.04,.93),.45)*(.55+1.15*g2);stone*=mix(vec3(1.),vec3(1.10,.96,.80),nz.g*.6);stone=stone*1.42+.02;
        gN=triN(tCn,vL*S1,w,n0,1.05);gN=normalize(gN+(triN(tBn,vL*S2,w,n0,1.)-n0)*.75);
        float up=smoothstep(.50,.80,n0.y+(nf.b-.5)*.34+(nz.g-.5)*.2),hgt=vL.y;
        vec3 soil=mix(vec3(.20,.145,.085),vec3(.31,.245,.155),nf.g),scrub=mix(vec3(.052,.070,.026),vec3(.125,.130,.050),nf.r);
        float gr=smoothstep(.38,.62,nz.b*.5+nf.g*.55);${isFar ? 'up=smoothstep(.34,.70,n0.y+(nf.b-.5)*.5+(nz.g-.5)*.45);gr=smoothstep(.25,.5,nz.b*.5+nf.g*.55);scrub*=.72+.6*texture2D(tNoise,vL.xz*5.).b;' : ''}
        vec3 ground=mix(soil,scrub,gr)*(.62+.75*g2);
        float sand=(1.-smoothstep(.030,.058,hgt+(nf.r-.5)*.022))*smoothstep(.72,.92,n0.y)*smoothstep(.78,.40,length(vec2(vL.x+.72,vL.z-.05)*vec2(.85,1.25)));
        vec3 alb=mix(stone,ground,up*smoothstep(.05,.10,hgt));alb=mix(alb,vec3(.62,.535,.41)*(.86+.28*nf.b),sand);gN=normalize(mix(gN,n0,sand*.8));
        float wet=1.-smoothstep(.004,.030+.018*nf.r,hgt);alb*=mix(vec3(1.),vec3(.40,.37,.33),wet*.85);alb=mix(alb,vec3(.20,.17,.10)*(.6+g2),wet*(1.-sand)*.35*nf.g);
        diffuseColor.rgb=alb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.93,.42,wet*.8);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <aomap_fragment>', AO).replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`);
  }, isFar ? 'far' : 'rock');

  /* ----- the village ----- */
  const town = (o: THREE.MeshStandardMaterialParameters, key: string, tint: string) => wire(std(o), (s) => {
    head(s, RISE_TOWN);
    s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <map_fragment>', `${CLIP}\n#include <map_fragment>\n{vec4 nf=texture2D(tNoise,vL.xy*1.3+vL.zy*.9);${tint}}`).replace('#include <aomap_fragment>', AO).replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`);
  }, `town-${key}`);
  const n1 = new THREE.Vector2(0.9, 0.9);
  const mats: Record<string, THREE.Material> = {
    Rock: rock(false), Far: rock(true),
    Masonry: town({ map: wallC, normalMap: wallN, normalScale: n1 }, 'wall', 'float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g)*vec3(1.16,1.04,.86),.55)*mix(vec3(2.05,1.84,1.54),vec3(2.45,2.26,1.96),vTag.y)*(.82+.32*nf.g);float pk=fract(vTag.y*7.31);if(pk>.34){vec3 pl=pk<.60?vec3(.80,.71,.56):pk<.76?vec3(.78,.57,.35):pk<.88?vec3(.76,.50,.39):vec3(.84,.80,.72);float wear=smoothstep(.60,.80,nf.b*.6+nf.r*.5);diffuseColor.rgb=mix(pl*(.74+.22*nf.g+.45*(g-.3)),diffuseColor.rgb,wear*.8);}'),
    Trim: town({ map: wallC, normalMap: wallN, normalScale: new THREE.Vector2(0.3, 0.3) }, 'trim', 'float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=vec3(.66,.595,.485)*(.72+.75*g);'),
    Roof: town({ map: roofC, normalMap: roofN, normalScale: n1, side: THREE.DoubleSide }, 'roof', 'float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g)*vec3(1.75,.98,.62),.62)*mix(vec3(1.0,.92,.86),vec3(1.45,1.36,1.28),vTag.y)*(.70+.6*nf.g);'),
    Glass: town({ color: '#0d1012', roughness: 0.22 }, 'glass', ''),
    Shutter: town({ color: '#ffffff', roughness: 0.75 }, 'shutter', 'diffuseColor.rgb=mix(mix(vec3(.13,.20,.21),vec3(.22,.29,.25),step(.4,vTag.y)),vec3(.27,.20,.14),step(.78,vTag.y))*(.8+.4*nf.g);'),
    Wood: town({ color: '#6b4d33', roughness: 0.8 }, 'wood', ''), Bell: town({ color: '#33291c', roughness: 0.5, metalness: 0.6 }, 'bell', ''),
    Hull: std({ color: '#d9d3c6', roughness: 0.4 }), Sail: std({ color: '#efe8da', roughness: 0.85, side: THREE.DoubleSide }),
  };
  for (const k of ['Hull', 'Sail'] as const) wire(mats[k], (s) => { head(s, '#include <begin_vertex>\nvL=transformed;vTag=vec3(1.);'); s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`); }, `boat-${k}`);
  const boatMats: Record<string, THREE.Material> = { ...mats };
  for (const k of ['Trim', 'Glass', 'Wood'] as const) boatMats[k] = std({ color: k === 'Wood' ? '#7a573a' : k === 'Glass' ? '#101416' : '#cfc8ba', roughness: k === 'Glass' ? 0.2 : 0.6 });
  const depthRock = depthOf(RISE_ROCK, 'rock'), depthTown = depthOf(RISE_TOWN, 'town');
  const node = (n: string) => gltf.scene.getObjectByName(n)!;
  const parts = { rock: node('ROCK'), town: node('VILLAGE'), far: node('BEYOND'), boat: node('BOAT') };
  for (const [k, o] of Object.entries(parts)) { o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; const n = m.name.replace(/^(ROCK|VILLAGE|BEYOND|BOAT)_?/, ''); m.material = (k === 'boat' ? boatMats : mats)[n]; m.castShadow = k !== 'far'; m.receiveShadow = true; if (k === 'rock') m.customDepthMaterial = depthRock; if (k === 'town') m.customDepthMaterial = depthTown; m.frustumCulled = false; }); group.add(o); }

  /* ----- plants ----- */
  const PLANT = `#include <begin_vertex>\nvTag=vec3(color.r,iTag.y,1.);{float e=clamp((uPlants*1.4-iTag.x)/.4,0.,1.);e=1.-pow(1.-e,3.);transformed*=e;float s=uTime*1.3+instanceMatrix[3].x*9.+instanceMatrix[3].z*7.;transformed.x+=sin(s)*.014*transformed.y*uIn;vL=(instanceMatrix*vec4(transformed,1.)).xyz;}`;
  const PROJ = `#include <project_vertex>\nvW=(modelMatrix*vec4(0.,uRise,0.,0.)).xyz+(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);`;
  const ATTR = 'attribute vec3 color;attribute vec2 iTag;';
  const plantHead = (s: Shader) => { head(s, PLANT, ATTR); s.vertexShader = s.vertexShader.replace(varyW, PROJ.replace('gl_Position', 'mvPosition=viewMatrix*vec4(vW,1.);gl_Position')).replace('vNW=objectNormal;', 'vNW=mat3(instanceMatrix)*objectNormal;').replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(vW,1.);'); };
  const leafMat = (kind: string, a: string, b: string) => wire(std({ color: '#ffffff', roughness: 0.78, side: THREE.DoubleSide }), (s) => {
    plantHead(s); s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <map_fragment>', `${CLIP}vec3 lf=mix(${a},${b},fract(vTag.y));if(vTag.y>1.5)lf=mix(vec3(.42,.030,.16),vec3(.60,.085,.26),fract(vTag.y));diffuseColor.rgb=lf*(.30+.95*vTag.x);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=.35+.65*vTag.x;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.9,.72,.30)*pow(max(dot(normalize(vW-cameraPosition),sunDir),0.),3.)*.8*uIn;').replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`);
  }, `leaf-${kind}`);
  const barkMat = wire(std({ color: '#4a3a2a' }), (s) => { plantHead(s); s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <map_fragment>', CLIP).replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`); }, 'bark');
  const depthPlant = (() => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); return wire(d, (s) => { plantHead(s); s.vertexShader = s.vertexShader.replace('vNW=mat3(instanceMatrix)*objectNormal;', ''); s.fragmentShader = `varying vec3 vW;uniform float uFloor,uIn;\n${s.fragmentShader}`.replace('void main() {', `void main() {${CLIP}`); }, 'depth-plant') as THREE.MeshDepthMaterial; })();
  const LEAF: Record<string, THREE.Material> = { CYPRESS: leafMat('c', 'vec3(.026,.050,.022)', 'vec3(.050,.076,.030)'), PINE: leafMat('p', 'vec3(.075,.105,.030)', 'vec3(.120,.140,.040)'), OLIVE: leafMat('o', 'vec3(.115,.130,.070)', 'vec3(.165,.170,.090)'), SHRUB: leafMat('s', 'vec3(.060,.082,.028)', 'vec3(.150,.150,.058)') };
  const small: THREE.Object3D[] = [];                                       // too little to notice in the water
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (const [kind, all] of Object.entries(data.grow)) {
    const list = lite && kind === 'SHRUB' ? all.filter((_, i) => i % 2 === 0) : all, tag = new Float32Array(list.length * 2); list.forEach((p, i) => { tag[i * 2] = p[6] * 0.98; tag[i * 2 + 1] = p[5]; });
    node(kind).traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry.clone(); g.setAttribute('iTag', new THREE.InstancedBufferAttribute(tag, 2));
      const im = new THREE.InstancedMesh(g, (m.material as THREE.Material).name === 'Bark' ? barkMat : LEAF[kind], list.length);
      // the file stores positions quantised, with the scale on the node
      m.updateWorldMatrix(true, false); list.forEach((p, i) => im.setMatrixAt(i, M4.compose(P.set(p[0], p[1], p[2]), Q.setFromAxisAngle(Y, p[4]), S.setScalar(p[3]))));
      g.applyMatrix4(m.matrixWorld); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = depthPlant; group.add(im); if (kind === 'SHRUB') small.push(im); });
  }

  /* ----- the sea ----- */
  const bytes = Uint8Array.from(atob(data.depth.data), (c) => c.charCodeAt(0)), dt = new THREE.DataTexture(bytes, data.depth.w, data.depth.h, THREE.RedFormat); dt.minFilter = dt.magFilter = THREE.LinearFilter; dt.unpackAlignment = 1; dt.needsUpdate = true;
  const mirror = new Mirror(lite ? 384 : 1024);
  const W = { tDepth: { value: dt }, tRefl: { value: mirror.target.texture }, uRefl: { value: mirror.matrix }, uSpread: { value: 0 }, uLevel: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2), wire(new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.16, metalness: 0, envMapIntensity: 0 }), (s) => {
    Object.assign(s.uniforms, W);
    s.vertexShader = `varying vec3 vW;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `uniform float uIn,uTime,uSpread;uniform vec3 sunDir;uniform sampler2D tNoise,tDepth,tRefl;uniform mat4 uRefl;varying vec3 vW;${SKY}
      float cs(vec2 p){vec2 q=abs(p)-vec2(${CASE.x}-${CASE.r},${CASE.z}-${CASE.r});return length(max(q,0.))+min(max(q.x,q.y),0.)-${CASE.r};}
      vec2 wv(vec2 p,float t){vec2 a=texture2D(tNoise,p+vec2(t,t*.6)).ga,b=texture2D(tNoise,p.yx*1.13+vec2(-t*.8,t*.5)).ga;return a+b-1.;}
      vec3 wN;float wD,wF,wFoam;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `
        float edge=cs(vW.xz);if(edge>uSpread)discard;
        vec3 V=cameraPosition-vW;float D=length(V);V/=D;float fd=exp(-D*mix(.03,.16,uIn));
        vec2 s1=wv(vW.xz*.9,uTime*.004),s2=wv(vW.xz*3.1,uTime*.011),s3=wv(vW.xz*11.,uTime*.028);
        vec2 sl=s1*.10+s2*.115*mix(1.,fd,.6)+s3*.10*fd;wN=normalize(vec3(sl.x,1.,sl.y));
        vec2 duv=vW.xz/vec2(${(data.depth.x * 2).toFixed(2)},${(data.depth.z * 2).toFixed(2)})+.5;float dq=texture2D(tDepth,duv+sl*.010).r*${data.depth.max.toFixed(2)};
        float outb=smoothstep(-.10,.35,edge);wD=mix(dq,.56,outb);
        // light is absorbed on the way down and back: turquoise over sand, ink where it is deep
        float path=wD*(1.+.6*(1.-V.y));vec3 absb=exp(-path*vec3(21.,5.6,4.3));vec3 bed=mix(vec3(.50,.45,.34),vec3(.25,.24,.19),smoothstep(.02,.2,wD))*(.72+.5*texture2D(tNoise,vW.xz*2.3+sl*.2).b);
        vec3 body=vec3(.0035,.030,.052)*(1.-exp(-path*6.))+vec3(.0,.052,.058)*(1.-absb.g)*absb.b;
        float caus=pow(1.-abs(texture2D(tNoise,vW.xz*4.2+sl*.5+uTime*.012).g*2.-1.),6.)*exp(-wD*16.);
        diffuseColor.rgb=bed*absb*(1.+caus*.9)+body;
        float sh=texture2D(tNoise,vW.xz*7.+uTime*.02).a;wFoam=smoothstep(.020+.012*sin(uTime*.9+vW.x*7.),.0,wD+(sh-.5)*.022)*step(edge,0.)*.75*smoothstep(.35,.6,sh);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.80,.78),wFoam);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.10,.8,wFoam);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);')
      .replace('#include <opaque_fragment>', `
        wF=.02+.98*pow(1.-max(dot(V,wN),0.),5.);wF*=mix(.85,.72,uIn);
        vec4 rp=uRefl*vec4(vW,1.);vec2 ruv=rp.xy/rp.w+wN.xz*vec2(.11,.20)*mix(.45,1.,uIn);vec3 rf=textureLod(tRefl,ruv,1.4).rgb;
        outgoingLight=outgoingLight*(1.-wF)+rf*wF*(1.-wFoam);${HAZE.replace('.085', '.060')}
        #include <opaque_fragment>`);
  }, 'sea') as THREE.MeshStandardMaterial);
  sea.scale.set(70, 1, 70); sea.receiveShadow = true; sea.frustumCulled = false;
  const boatHome = new THREE.Vector3(-0.62, 0, 0.98), boat = parts.boat;

  const state = { visible: false };
  function set(g: Growth, time: number) {
    const on = g.rock > 0.0005; group.visible = on; sea.visible = g.sea > 0.002; state.visible = on; sky.mesh.visible = g.inside > 0.001; parts.far.visible = g.inside > 0.02;
    U.uRise.value = -(1 - g.rock) * SUNK; U.uTown.value = g.town; U.uPlants.value = g.plants; U.uIn.value = g.inside; U.uTime.value = time; sky.u.uIn.value = g.inside; sky.u.uTime.value = time;
    const level = SEA - (1 - g.sea) * 0.60; sea.position.y = level; W.uSpread.value = g.inside > 0.02 ? 90 : 0;
    for (const m of lit) m.envMapIntensity = 0.34 + 0.64 * g.inside;
    const t = time * 0.5; boat.visible = g.sea > 0.75; boat.scale.setScalar(smooth(0.8, 1, g.sea)); boat.position.set(boatHome.x + Math.sin(time * 0.06) * 0.05, level - SEA - 0.002 + Math.sin(t * 1.7) * 0.0012, boatHome.z + Math.cos(time * 0.05) * 0.03); boat.rotation.set(Math.sin(t * 1.3) * 0.018, 2.35 + Math.sin(time * 0.05) * 0.1, Math.sin(t * 1.1) * 0.035);
  }
  return { small, group, sea, sky, set, mirror, state, reflect: (scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) => mirror.render(r, scene, cam, sea.position.y, [sea, ...hide]) };
}
export type World = Awaited<ReturnType<typeof loadWorld>>;
