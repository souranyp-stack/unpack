/* The coast. One set of meshes is both the miniature in the suitcase and the place the camera flies into:
   nothing is swapped, only the camera's size changes. Four numbers grow it: rock, sea, town, plants. */
import * as THREE from 'three';
import { baker } from './light.ts';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { noiseTex } from './maps.ts';
import { Mirror } from './mirror.ts';
import { HOUR, setHour } from './hour.ts';
import { createLamps } from './lamps.ts';
import { createSky, SKY } from './sky.ts';
import { smooth } from './tracks.ts';

export const SEA = 0.93;                                                   // height of the water in the scene
export const CASE = { x: 2.625, z: 1.775, r: 0.40 };
const FLOOR = 0.312, SUNK = 1.62;
type Shader = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };
export type Growth = { rock: number; sea: number; town: number; plants: number; inside: number };

export async function loadWorld(base: string, lite: boolean, r: THREE.WebGLRenderer) {
  const T = new THREE.TextureLoader(), aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  const tex = async (n: string, srgb = false) => { const t = await T.loadAsync(`${base}tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [gltf, data, cliffC, cliffN, boulderC, boulderN, stoneC, stoneN, rubbleC, rubbleN, plasterC, plasterN, leafC, leafA, seaN] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}models/coast.glb`),
    fetch(`${base}models/coast.json`).then((x) => x.json()) as Promise<{ depth: { w: number; h: number; x: number; z: number; max: number; data: string }; grow: Record<string, number[][]> }>,
    tex('cliff-c', true), tex('cliff-n'), tex('boulder-c', true), tex('boulder-n'), tex('stone-c', true), tex('stone-n'), tex('rubble-c', true), tex('rubble-n'), tex('plaster-c', true), tex('plaster-n'), tex('leaf-c', true), tex('leaf-a'), tex('sea-n'),
  ]);
  const noise = noiseTex();
  const U = {
    uRise: { value: 0 }, uTown: { value: 0 }, uPlants: { value: 0 }, uIn: { value: 0 }, uTime: { value: 0 }, uFloor: { value: FLOOR }, tNoise: { value: noise }, uSea: { value: SEA }, ...HOUR,
  };
  const group = new THREE.Group(); group.position.y = SEA; group.name = 'coast';

  /* ----- shared shader pieces ----- */
  const VHEAD = 'uniform float uRise,uTown,uPlants,uTime,uIn;varying vec3 vL,vNW,vTag,vW,vB;';
  const FHEAD = `uniform float uIn,uTime,uFloor;uniform vec3 sunDir;uniform sampler2D tNoise;varying vec3 vL,vNW,vTag,vW,vB;
#define AOV clamp(vTag.x,0.,1.)
#define BNC (clamp(vB,0.,1.)*uHour.w*mix(vec3(1.),vec3(1.,.55,.32),uHour.x))
${SKY}
uniform mediump sampler3D tLamps;uniform vec3 uLo,uSize;
// what the lanterns and windows near a point give it: how much, and from which side
vec3 lampAt(vec3 p,vec3 n){vec3 q=(p-uLo)/uSize;if(uLamp<=0.||any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return vec3(0.);vec4 t=texture(tLamps,q);vec3 d=t.xyz*2.-1.;return vec3(1.,.56,.25)*t.a*t.a*(max(dot(n,d),0.)+.16)*uLamp*5.6;}`;
  // the lamp that lights the suitcase's lining leaves the coast alone: it has its own
  const OWN = THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_POINT_LIGHTS > 0 ) &&', '( 0 > 1 ) &&');
  // the sky's own light goes blue and dim with the hour
  const AIRY = '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=uAir;reflectedLight.indirectSpecular*=uAir;';
  const HAZE = `{outgoingLight=clamp(outgoingLight,0.,8.);vec3 hv=vW-cameraPosition;float hd=length(hv);vec3 hk=(1.-exp(-max(0.,hd-1.3)*vec3(.050,.066,.092)*(.55+.45*exp(-max(0.,vW.y-1.)*.55))))*uIn;outgoingLight=mix(outgoingLight,haze(hv/hd,uSol),clamp(hk,0.,.97));}`;
  const CLIP = 'if(vW.y<uFloor&&uIn<.5)discard;';
  // sky light falls off in corners; the sun comes back off the stone around (baked with the model)
  // (clamped: thin triangles overshoot at multisampled edges, which left bright and black specks)
  const AO = '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(AOV*AOV,.10+.90*AOV*AOV,uIn);reflectedLight.indirectDiffuse+=diffuseColor.rgb*BNC*vec3(2.5,2.15,1.8)*mix(.55,1.,uIn);reflectedLight.indirectSpecular*=AOV*AOV;reflectedLight.directDiffuse*=smoothstep(.02,.30,vTag.x)*mix(vec3(1.),vec3(1.42,1.27,1.08),uIn);reflectedLight.directSpecular*=smoothstep(.02,.30,vTag.x);{float mk=mix(1.,smoothstep(.30,.85,vTag.x),uHour.y);reflectedLight.directDiffuse*=mk;reflectedLight.directSpecular*=mk;}reflectedLight.indirectDiffuse+=diffuseColor.rgb*lampAt(vL,normalize(vNW))*(.35+.65*AOV);';
  const wire = (m: THREE.Material, edit: (s: Shader) => void, key: string) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); edit(s as unknown as Shader); if (s.fragmentShader.includes('uAir')) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', AIRY).replace('#include <lights_fragment_begin>', OWN); }; m.customProgramCacheKey = () => key; return m; };

  // until the houses stand, the ground they will cover is not in their shade
  const RISE_ROCK = `#include <begin_vertex>\nvL=transformed;vB=_bounce;vTag=color;vTag.x=mix(max(color.r,.52),color.r,smoothstep(.15,.95,uTown));transformed.y+=uRise;`;
  const RISE_TOWN = `#include <begin_vertex>\nvL=transformed;vB=_bounce;vU=vec2(uv.x*64.,uv.y*64.);vTag=color;{float e=clamp((uTown*1.42-color.b)/.42,0.,1.);e=1.-pow(1.-e,3.);transformed.y+=uRise-(1.-e)*.42;}`;
  const varyW = '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;';
  const head = (s: Shader, body: string, attr = 'attribute vec3 color,_bounce;varying vec2 vU;') => { s.vertexShader = `${attr}${VHEAD}\n${s.vertexShader}`.replace('#include <begin_vertex>', body).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNW=objectNormal;').replace('#include <project_vertex>', varyW); };
  const depthOf = (body: string, key: string, attr?: string) => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); return wire(d, (s) => { head(s, body, attr); s.vertexShader = s.vertexShader.replace('vNW=objectNormal;', ''); s.fragmentShader = `varying vec3 vW;uniform float uFloor,uIn;\n${s.fragmentShader}`.replace('void main() {', `void main() {${CLIP}`); }, `depth-${key}`) as THREE.MeshDepthMaterial; };

  /* ----- light from the sky, for everything that belongs to the coast ----- */
  const sky = createSky(HOUR); setHour(0);
  const envScene = new THREE.Scene(), envSky = createSky(HOUR); envSky.u.uIn.value = 1; envScene.add(envSky.mesh);
  { const g = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.13, 0.14) })); envScene.add(g); }
  const env = baker(r).fromScene(envScene, 0.006, 0.1, 100).texture;
  const std = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, envMap: env, ...o }); lit.push(m); return m; };
  const lit: THREE.MeshStandardMaterial[] = [];

  /* ----- limestone: two scans projected from three sides, plus soil, scrub, sand and a wet line ----- */
  const rockU = { tCc: { value: cliffC }, tCn: { value: cliffN }, tBc: { value: boulderC }, tBn: { value: boulderN } };
  const rock = (isFar: boolean) => wire(std({ color: '#ffffff' }), (s) => {
    Object.assign(s.uniforms, rockU); head(s, isFar ? '#include <begin_vertex>\nvL=transformed;vTag=color;vB=vec3(.05,.04,.03);' : RISE_ROCK);
    s.fragmentShader = `uniform sampler2D tCc,tCn,tBc,tBn;${FHEAD}
      vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
      vec3 triN(sampler2D t,vec3 p,vec3 w,vec3 n,float k){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;a.xy*=k;b.xy*=k;c.xy*=k;
        a=vec3(a.xy+n.zy,abs(a.z)*n.x);b=vec3(b.xy+n.xz,abs(b.z)*n.y);c=vec3(c.xy+n.xy,abs(c.z)*n.z);return normalize(a.zyx*w.x+b.xzy*w.y+c.xyz*w.z);}
      vec3 gN;float gL;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `${isFar ? 'if(uIn<.02)discard;' : CLIP}
        vec3 n0=normalize(vNW),nG=normalize(cross(dFdx(vL),dFdy(vL)));nG*=sign(dot(nG,n0));gL=smoothstep(-.02,.20,dot(n0,sunDir));n0=normalize(mix(n0,nG,${isFar ? '.0' : '.38'}));vec3 w=pow(abs(normalize(n0+nG*1.2)),vec3(5.));w/=w.x+w.y+w.z;float hgt=vL.y,Dc=length(vW-cameraPosition);
        vec4 nz=texture2D(tNoise,vL.xz*.31),nf=texture2D(tNoise,vL.xz*1.7+vL.y*.6),ng=texture2D(tNoise,vL.xz*7.3+vL.y*2.);
        const float S1=${isFar ? '.55' : '2.6'},S2=${isFar ? '2.1' : '9.5'};
        vec3 c1=tri(tCc,vL*S1,w),c2=tri(tBc,vL*S2,w),c3=tri(tCc,(vL+.37)*S1*2.9,w);float g1=dot(c1,vec3(.33)),g2=dot(c2,vec3(.33)),g3=dot(c3,vec3(.33));
        // pale limestone: the scan's cracks at two sizes, nearly white where the weather cleans it, iron and lichen running down from the beds
        float gg=g1*(.42+1.55*g3);vec3 stone=mix(c1*(.5+1.3*g3),vec3(gg)*vec3(1.09,1.0,.87),.80);stone=pow(stone*1.9,vec3(1.18))*vec3(.98,.93,.84);
        float run=texture2D(tNoise,vec2((vL.x+vL.z)*2.6,hgt*.5)).b,bed=texture2D(tNoise,vec2(nz.r*.12,hgt*1.9)).b,run2=texture2D(tNoise,vec2((vL.x-vL.z)*9.,hgt*1.1)).a;
        stone*=mix(vec3(1.),vec3(1.06,.84,.60),smoothstep(.52,.80,run*.7+bed*.4)*.75);stone*=mix(vec3(1.),vec3(.52,.52,.50),smoothstep(.55,.85,run2*.6+run*.45)*.7);stone*=.62+.95*g2;
        gN=triN(tCn,vL*S1,w,n0,1.25);gN=normalize(gN+(triN(tBn,vL*S2,w,n0,1.)-n0)*.55*smoothstep(3.,.6,Dc));
        float up=smoothstep(.52,.80,n0.y+(nf.b-.5)*.34+(nz.g-.5)*.2);
        vec3 soil=mix(vec3(.20,.140,.080),vec3(.34,.260,.155),nf.g),scrub=mix(vec3(.040,.054,.019),vec3(.120,.118,.044),ng.r*.6+nf.r*.4),dry=vec3(.30,.235,.115);
        float gr=smoothstep(.36,.60,nz.b*.4+nf.g*.35+ng.b*.35);${isFar ? 'vec4 nt=texture2D(tNoise,vL.xz*2.3),nu=texture2D(tNoise,vL.xz*9.7);float crag=smoothstep(.62,.40,n0.y+(nt.b-.5)*.55+(nz.b-.5)*.5+(nu.b-.5)*.25);up=1.-crag*.9;float tree=nt.a*.45+nu.b*.55;gr=smoothstep(.30,.46,tree+(nz.g-.5)*.35);scrub=mix(vec3(.022,.034,.013),vec3(.085,.092,.034),smoothstep(.35,.75,nu.a*.6+nu.b*.4));stone=mix(stone,vec3(.46,.42,.35)*(.6+.8*nu.b),.6);' : ''}
        vec4 nk=texture2D(tNoise,vL.xz*23.);vec3 ground=mix(mix(soil,dry,smoothstep(.40,.65,nf.a*.6+nk.b*.4)),scrub,gr*smoothstep(.20,.55,nk.a*.6+ng.g*.4))*(.55+.9*g2)*(.55+.9*nk.g);
        float sand=(1.-smoothstep(.030,.058,hgt+(nf.r-.5)*.022))*smoothstep(.72,.92,n0.y)*smoothstep(.78,.40,length(vec2(vL.x+.72,vL.z-.05)*vec2(.85,1.25)));
        float moss=smoothstep(.34,.60,n0.y+(ng.b-.5)*.7+(nf.g-.5)*.5)*(1.-up)*smoothstep(.06,.16,hgt);
        vec3 alb=mix(stone,scrub*1.25+soil*.12,moss*.62);alb=mix(alb,ground,up*smoothstep(.05,.10,hgt));{vec4 sg=texture2D(tNoise,vL.xz*31.);float wrack=smoothstep(.55,.75,sg.b*.6+ng.g*.4)*smoothstep(.012,.0,abs(hgt-.024-(nf.r-.5)*.012));alb=mix(alb,vec3(.60,.50,.365)*(.72+.22*nf.b+.16*ng.a+.18*sg.a)*mix(1.,.42,wrack)*mix(1.,.72,smoothstep(.62,.8,sg.r*.5+ng.b*.5)),sand);}gN=normalize(mix(gN,normalize(vNW)+(vec3(nf.g+ng.a*.7,.5,ng.g+texture2D(tNoise,vL.xz*24.).g*.8)-vec3(.85,.5,.9))*.26,sand*.95));
        float wet=1.-smoothstep(.004,.034+.020*nf.r,hgt);alb*=mix(vec3(1.),vec3(.52,.47,.42),sand*(1.-smoothstep(.007,.017,hgt+(ng.r-.5)*.006)));alb*=mix(vec3(1.),vec3(.36,.32,.27),wet*.88);alb=mix(alb,vec3(.13,.115,.065)*(.5+g2),wet*(1.-sand)*.45*nf.g);
        diffuseColor.rgb=alb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.93,.42,wet*.8);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <aomap_fragment>', `${AO}\nreflectedLight.directDiffuse*=gL;reflectedLight.directSpecular*=gL;`).replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`);
  }, isFar ? 'far' : 'rock');

  /* ----- the village ----- */
  // vU is in real metres along each surface, so stone, tiles and slats keep their true size
  const WALL = { tSc: { value: stoneC }, tSn: { value: stoneN }, tRc: { value: rubbleC }, tRn: { value: rubbleN }, tPc: { value: plasterC }, tPn: { value: plasterN } };
  const TOWN = `varying vec2 vU;vec3 tN;float tR;float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    uniform sampler2D tSc,tSn,tRc,tRn,tPc,tPn;
    vec3 bend(vec3 n,vec3 pos,vec3 t){vec3 a=dFdx(pos),b=dFdy(pos);vec2 u=dFdx(vU),v=dFdy(vU);vec3 b1=cross(b,n),a1=cross(n,a),T=b1*u.x+a1*v.x,B=b1*u.y+a1*v.y;float k=max(dot(T,T),dot(B,B));k=k==0.?0.:inversesqrt(k);return normalize(T*k*t.x+B*k*t.y+n*t.z);}`;
  const town = (o: THREE.MeshStandardMaterialParameters, key: string, code: string, glow = '') => wire(std(o), (s) => {
    Object.assign(s.uniforms, WALL); head(s, RISE_TOWN);
    s.fragmentShader = `${FHEAD}${TOWN}\n${s.fragmentShader}`.replace('#include <map_fragment>', `${CLIP}\n{vec4 nf=texture2D(tNoise,vL.xy*1.3+vL.zy*.9),ns=texture2D(tNoise,vec2(vU.x*.055+vTag.y*3.,vU.y*.013));float t=vTag.y;tN=vec3(0.,0.,1.);tR=roughness;${code}}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=tR;').replace('#include <normal_fragment_maps>', 'normal=bend(normal,-vViewPosition,tN);')
      .replace('#include <emissivemap_fragment>', glow).replace('#include <aomap_fragment>', AO).replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`);
  }, `town-${key}`);
  /** People come home one by one: each pane has its own moment, its own lamp, and some stay dark. */
  const PANE = `if(uLamp>0.){float id=floor(vTag.y*255.+.5),a=hh(vec2(id,5.)),b=hh(vec2(id,9.)),e=hh(vec2(id,17.));float on=smoothstep(0.,.02,uLamp-a*1.35-.02);if(on>0.){vec2 u=clamp(vU-vec2(32.,24.),0.,1.);
    float hang=exp(-3.*dot((u-vec2(.5,.72))*vec2(1.,.8),(u-vec2(.5,.72))*vec2(1.,.8))),drape=e>.45?mix(.35,1.,smoothstep(.12,.24,min(u.x,1.-u.x))):1.;totalEmissiveRadiance+=mix(vec3(1.,.42,.115),vec3(1.,.63,.29),b)*mix(.55,2.5,e*e)*(.45+.75*hang)*drape*on;}}`;
  const MASON = `vec3 c,m;float q=fract(t*17.3);
    if(t<.44){vec2 u=vU*.29;c=mix(texture2D(tSc,u).rgb,texture2D(tSc,u.yx*vec2(.31,-.31)+.4).rgb,.30);m=textureLod(tSc,u,9.).rgb;tN=texture2D(tSn,u).xyz*2.-1.;tN.xy*=1.25;c=mix(c/m,vec3(dot(c,vec3(.33))/dot(m,vec3(.33))),.25);c=pow(c,vec3(1.35))*mix(vec3(.60,.485,.325),vec3(.70,.60,.445),q);}
    else if(t<.60){vec2 u=vU*.31;c=texture2D(tRc,u).rgb;m=textureLod(tRc,u,9.).rgb;tN=texture2D(tRn,u).xyz*2.-1.;tN.xy*=1.3;c=pow(c/m,vec3(1.3))*mix(vec3(.54,.44,.305),vec3(.62,.53,.39),q);}
    else{vec2 u=vU*.21;c=texture2D(tPc,u).rgb;m=textureLod(tPc,u,9.).rgb;tN=texture2D(tPn,u).xyz*2.-1.;tN.xy*=.45;c=mix(vec3(1.),c/m,.55);
      vec3 p=q<.30?vec3(.74,.62,.43):q<.52?vec3(.78,.69,.54):q<.70?vec3(.72,.50,.29):q<.84?vec3(.70,.44,.31):vec3(.80,.745,.64);c*=p;
      float bare=smoothstep(.70,.74,nf.b*.40+texture2D(tNoise,vU*.030).b*.50+texture2D(tNoise,vU*.14).a*.20);if(bare>0.){vec2 k=vU*.31;vec3 r=texture2D(tRc,k).rgb/textureLod(tRc,k,9.).rgb;c=mix(c,pow(r,vec3(1.3))*vec3(.52,.42,.29),bare);tN=mix(tN,texture2D(tRn,k).xyz*2.-1.,bare);}}
    c*=.80+.40*nf.g;c*=mix(vec3(1.),vec3(.70,.66,.60),smoothstep(.50,.80,ns.b*.7+ns.g*.35)*.7);c*=mix(vec3(.62,.58,.50),vec3(1.),smoothstep(.12,.62,vTag.x));diffuseColor.rgb=c;`;
  const TILE = `vec2 g=vec2(vU.x*2.,vU.y);float col=floor(g.x+.5),off=hh(vec2(col,7.))*.30,r=(g.y+off)/.40,row=floor(r),f=fract(r),h=hh(vec2(col,row)),h2=hh(vec2(row,col+31.));
    vec3 c=h<.55?mix(vec3(.46,.185,.085),vec3(.56,.255,.125),h2):h<.80?mix(vec3(.60,.34,.185),vec3(.66,.43,.26),h2):mix(vec3(.30,.135,.075),vec3(.38,.20,.12),h2);
    float px=fwidth(r),lap=smoothstep(.84,1.,f)*(1.-smoothstep(.25,.8,px));c*=.80+.42*h2;c*=1.-.62*lap;tN.y=-(.16+.35*smoothstep(.0,.14,.14-f))*(1.-smoothstep(.3,.9,px));tN.z=1.;
    float lich=smoothstep(.50,.72,nf.b*.55+texture2D(tNoise,vU*.09).a*.45);c=mix(c,vec3(.40,.345,.235),lich*.62);c=mix(c,vec3(.20,.165,.115),smoothstep(.55,.75,texture2D(tNoise,vU*.05+.3).b)*.45);c*=.82+.36*nf.g;
    float dip=abs(fract(g.x)-.5)*2.;c*=mix(.42,1.,smoothstep(.0,.55,dip));if(t<.05&&vU.y<.03)c*=.55;diffuseColor.rgb=c;`;
  const PAINT = 'vec3 pc(float k){return k<.20?vec3(.105,.185,.205):k<.38?vec3(.165,.225,.175):k<.52?vec3(.085,.135,.085):k<.70?vec3(.235,.140,.075):k<.82?vec3(.215,.065,.045):vec3(.36,.39,.37);}';
  const mats: Record<string, THREE.Material> = {
    Rock: rock(false), Far: rock(true), Masonry: town({}, 'wall', MASON),
    Trim: town({}, 'trim', 'vec2 u=vU*.23;vec3 c=texture2D(tPc,u).rgb/textureLod(tPc,u,9.).rgb;tN=texture2D(tPn,u).xyz*2.-1.;tN.xy*=.5;c=mix(vec3(1.),c,.6)*mix(vec3(.58,.485,.345),vec3(.70,.61,.47),fract(t*5.7))*(.82+.36*nf.g);c*=mix(vec3(.60,.56,.48),vec3(1.),smoothstep(.12,.6,vTag.x));diffuseColor.rgb=c;'),
    Roof: town({ side: THREE.DoubleSide, roughness: 0.86 }, 'roof', TILE),
    Glass: town({ color: '#0b0e10', roughness: 0.07 }, 'glass', 'float k=hh(vec2(t*91.,3.));vec3 c=vec3(.012,.014,.016);c=mix(c,vec3(.30,.27,.22),step(.62,k)*smoothstep(.5,.2,abs(abs(fract(vU.x/64.*1.)*1.-.0)-.0))*.5);diffuseColor.rgb=c;tN.xy=(vec2(hh(vec2(t,1.)),hh(vec2(t,2.)))-.5)*.10;', PANE),
    Shutter: town({ roughness: 0.72 }, 'shutter', 'bool fr=t>=.5;float k=fr?(t-.5)*2.:t*2.;vec3 c=pc(k);if(fr&&fract(k*13.)>.45)c=vec3(.52,.49,.42);float px=fwidth(vU.y*11.),l=fract(vU.y*11.);if(!fr){c*=mix(mix(.55,1.18,smoothstep(.0,.5,l)),.92,smoothstep(.3,.9,px));tN.y=.5*(1.-smoothstep(.3,.9,px));}c*=.75+.5*nf.g;c=mix(c,vec3(.30,.27,.22),smoothstep(.6,.8,nf.b)*.35);diffuseColor.rgb=c;'),
    Wood: town({ roughness: 0.8 }, 'wood', 'float g=texture2D(tNoise,vec2(vU.x*1.1,vU.y*.10)).a;vec3 c=mix(vec3(.115,.072,.040),vec3(.27,.185,.115),t*.8+.2*g);c*=.65+.6*g;c*=mix(1.,.6,smoothstep(.10,.0,abs(fract(vU.x*6.)-.5)*.0+fract(vU.x*6.))*.6);diffuseColor.rgb=c;'),
    Bell: town({ color: '#2a2621', roughness: 0.5, metalness: 0.5 }, 'bell', ''), Clay: town({ roughness: 0.85 }, 'clay', 'diffuseColor.rgb=vec3(.47,.215,.115)*(.7+.6*nf.g);'),
    Cloth: town({ side: THREE.DoubleSide, roughness: 0.9 }, 'cloth', 'vec3 a=t<.4?vec3(.62,.30,.13):t<.7?vec3(.30,.36,.36):vec3(.70,.60,.42);diffuseColor.rgb=mix(a,vec3(.76,.70,.58),step(.5,fract(vU.x*1.6))*step(t,.75));'),
    Rail: town({ side: THREE.DoubleSide, color: '#1c1a18', roughness: 0.6, transparent: true, depthWrite: false }, 'rail', 'float q=vU.x*8.,px=fwidth(q),bar=mix(1.-smoothstep(.10,.10+px,abs(fract(q)-.5)),.24,smoothstep(.35,.8,px));diffuseColor.a=max(bar,1.-smoothstep(.06,.06+fwidth(vU.y),vU.y));'),
    Boat: town({ side: THREE.DoubleSide, roughness: 0.55 }, 'boat', 'diffuseColor.rgb=(t<.2?vec3(.10,.24,.33):t<.4?vec3(.62,.59,.52):t<.58?vec3(.45,.11,.07):t<.7?vec3(.13,.27,.23):vec3(.66,.63,.56))*(.8+.35*nf.g);'),
    Hull: std({ color: '#d9d3c6', roughness: 0.4 }), Sail: std({ color: '#efe8da', roughness: 0.85, side: THREE.DoubleSide }),
  };
  { const m = mats.Shutter, f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.fragmentShader = PAINT + '\n' + s.fragmentShader; }; }
  for (const k of ['Hull', 'Sail'] as const) wire(mats[k], (s) => { head(s, '#include <begin_vertex>\nvL=transformed;vTag=vec3(1.);vB=vec3(0.);'); s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`); }, `boat-${k}`);
  const boatMats: Record<string, THREE.Material> = { ...mats };
  for (const k of ['Trim', 'Glass', 'Wood'] as const) boatMats[k] = std({ color: k === 'Wood' ? '#7a573a' : k === 'Glass' ? '#101416' : '#cfc8ba', roughness: k === 'Glass' ? 0.2 : 0.6 });
  for (const k of ['Trim', 'Glass', 'Wood'] as const) wire(boatMats[k], (s) => { s.fragmentShader = `uniform vec3 uAir;\n${s.fragmentShader}`; }, 'boat-plain');
  const depthRock = depthOf(RISE_ROCK, 'rock'), depthTown = depthOf(RISE_TOWN, 'town');
  const node = (n: string) => gltf.scene.getObjectByName(n)!;
  const parts = { rock: node('ROCK'), town: node('VILLAGE'), far: node('BEYOND'), boat: node('BOAT') };
  // the file stores each mesh as fractions of its own size; put the real units back, since the shaders measure in them
  const real = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { for (const k of ['position', 'normal'] as const) { const a = g.getAttribute(k), f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, 3)); } return g.applyMatrix4(m); };
  for (const [k, o] of Object.entries(parts)) { o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; if (k !== 'boat') { m.updateMatrix(); real(m.geometry, m.matrix); m.position.set(0, 0, 0); m.scale.set(1, 1, 1); m.quaternion.identity(); m.updateMatrix(); } const n = m.name.replace(/^(ROCK|VILLAGE|BEYOND|BOAT)_?/, ''); m.material = (k === 'boat' ? boatMats : mats)[n]; m.castShadow = k !== 'far' && n !== 'Rail' && n !== 'Glass'; m.receiveShadow = true; if (k === 'rock') m.customDepthMaterial = depthRock; if (k === 'town') m.customDepthMaterial = depthTown; m.frustumCulled = false; }); group.add(o); }
  // Cut the land and the houses into squares that share their points, so what is out of view (the arch, once we are through it) costs nothing.
  const squares: THREE.Object3D[] = [], small: THREE.Object3D[] = [], trees: THREE.Object3D[] = [];          // small: too little to notice in the water; trees: the same while the coast is a miniature
  const square = (x: number, z: number, size: number) => Math.floor(x / size) * 1000 + Math.floor(z / size);
  for (const o of [parts.rock, parts.town]) { const all: THREE.Mesh[] = []; o.traverse((c) => (c as THREE.Mesh).isMesh && all.push(c as THREE.Mesh)); for (const m of all) {
    const g = m.geometry, ix = g.index!, at = g.getAttribute('position'), n = m.name.replace(/^(ROCK|VILLAGE)_?/, ''), cells = new Map<number, number[]>(); if (/^(Trim|Shutter|Glass|Wood|Clay|Rail|Bell|Cloth|Boat)/.test(n)) small.push(m); if (ix.count < 90000) continue;
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2), k = square((at.getX(a) + at.getX(b) + at.getX(c)) / 3, (at.getZ(a) + at.getZ(b) + at.getZ(c)) / 3, 0.8); let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(a, b, c); }
    const up = m.parent!; up.remove(m); small.splice(small.indexOf(m) >>> 0, 1);
    for (const l of cells.values()) { const q = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g.attributes)) q.setAttribute(k, v); q.setIndex(new THREE.BufferAttribute(new Uint32Array(l), 1)); const box = new THREE.Box3(), v = new THREE.Vector3(); for (const i of l) box.expandByPoint(v.fromBufferAttribute(at, i)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const c = new THREE.Mesh(q, m.material); c.name = m.name; c.castShadow = m.castShadow; c.receiveShadow = true; c.customDepthMaterial = m.customDepthMaterial; c.frustumCulled = false; up.add(c); squares.push(c); if (/^(Trim|Shutter)/.test(n)) small.push(c); }
  } }

  /* ----- lamps ----- */
  const boat = parts.boat, lamps = createLamps(parts.town, lite); Object.assign(U, lamps.uniforms); group.add(lamps.mesh); lamps.mesh.renderOrder = 5; const lantern = lamps.single(); lantern.position.set(0, 0.016, 0); boat.add(lantern);

  /* ----- plants ----- */
  const PLANT = `#include <begin_vertex>\nvTag=vec3(color.r,iTag.y,1.);vB=vec3(0.);{float e=clamp((uPlants*1.4-iTag.x)/.4,0.,1.);e=1.-pow(1.-e,3.);transformed*=e;float s=uTime*1.3+instanceMatrix[3].x*9.+instanceMatrix[3].z*7.;transformed.x+=sin(s)*.014*transformed.y*uIn;vL=(instanceMatrix*vec4(transformed,1.)).xyz;}`;
  const PROJ = `#include <project_vertex>\nvW=(modelMatrix*vec4(0.,uRise,0.,0.)).xyz+(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);`;
  const ATTR = 'attribute vec3 color;attribute vec2 iTag;';
  const plantHead = (s: Shader) => { head(s, PLANT, ATTR); s.vertexShader = s.vertexShader.replace(varyW, PROJ.replace('gl_Position', 'mvPosition=viewMatrix*vec4(vW,1.);gl_Position')).replace('vNW=objectNormal;', 'vNW=mat3(instanceMatrix)*objectNormal;').replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(vW,1.);'); };
  const leafMat = (kind: string, a: string, b: string) => wire(std({ color: '#ffffff', roughness: 0.62, side: THREE.DoubleSide, map: leafC, alphaMap: leafA, alphaTest: 0.36, alphaToCoverage: true }), (s) => {
    plantHead(s); s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <map_fragment>', `${CLIP}\n{vec3 lc=texture2D(map,vMapUv,-1.1).rgb;diffuseColor.rgb*=lc*(.55+.45*dot(lc,vec3(.33))/.09);}\ndiffuseColor.rgb*=mix(${a},${b},fract(vTag.y))*(.22+.78*vTag.x);`)
      // small in the picture, a sprig keeps its share of leaf
      .replace('#include <alphamap_fragment>', '{vec2 q=vAlphaMapUv*vec2(2048.,1024.);float l=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=texture2D(alphaMap,vAlphaMapUv,-.7).g*(1.+max(0.,l-.7)*.10);}')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directDiffuse*=mix(vec3(1.),vec3(1.40,1.26,1.05),uIn);reflectedLight.indirectDiffuse*=.25+.75*vTag.x;reflectedLight.indirectSpecular*=.35*vTag.x;reflectedLight.directSpecular*=.5;{float bk=pow(max(dot(normalize(vW-cameraPosition),sunDir),0.),3.);reflectedLight.directDiffuse+=reflectedLight.directDiffuse*vec3(1.1,1.0,.35)*bk*1.5+diffuseColor.rgb*vec3(.55,.46,.16)*bk*uIn*vTag.x*uHour.w;}reflectedLight.indirectDiffuse+=diffuseColor.rgb*lampAt(vL,vec3(0.,1.,0.))*1.2*vTag.x;').replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`);
  }, `leaf-${kind}`);
  const barkMat = wire(std({ color: '#4a3a2a' }), (s) => { plantHead(s); s.fragmentShader = `${FHEAD}\n${s.fragmentShader}`.replace('#include <map_fragment>', CLIP).replace('#include <opaque_fragment>', `${HAZE}\n#include <opaque_fragment>`); }, 'bark');
  const depthPlant = (() => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, alphaMap: leafA, alphaTest: 0.36 }); return wire(d, (s) => { plantHead(s); s.vertexShader = s.vertexShader.replace('vNW=mat3(instanceMatrix)*objectNormal;', ''); s.fragmentShader = `varying vec3 vW;uniform float uFloor,uIn;\n${s.fragmentShader}`.replace('void main() {', `void main() {${CLIP}`); }, 'depth-plant') as THREE.MeshDepthMaterial; })();
  const depthBark = wire(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), (s) => { plantHead(s); s.vertexShader = s.vertexShader.replace('vNW=mat3(instanceMatrix)*objectNormal;', ''); s.fragmentShader = `varying vec3 vW;uniform float uFloor,uIn;\n${s.fragmentShader}`.replace('void main() {', `void main() {${CLIP}`); }, 'depth-bark') as THREE.MeshDepthMaterial;
  const LEAF: Record<string, THREE.Material> = { CYPRESS: leafMat('c', 'vec3(1.15,1.05,.95)', 'vec3(1.75,1.55,1.15)'), PINE: leafMat('p', 'vec3(1.05,1.,.9)', 'vec3(1.5,1.35,1.)'), OLIVE: leafMat('o', 'vec3(1.55,1.35,1.75)', 'vec3(2.1,1.85,2.3)'), SHRUB: leafMat('s', 'vec3(1.0,.95,.9)', 'vec3(1.9,1.65,1.2)'), VINE: leafMat('v', 'vec3(1.05,1.05,.9)', 'vec3(1.7,1.6,1.1)'), BLOOM: leafMat('b', 'vec3(.62,.85,.72)', 'vec3(.92,1.0,.80)') };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (const [kind, all] of Object.entries(data.grow)) {
    const some = lite && kind === 'SHRUB' ? all.filter((_, i) => i % 2 === 0) : all, beds = new Map<number, typeof all>(); for (const p of some) { const k = square(p[0], p[2], 1.25), l = beds.get(k); if (l) l.push(p); else beds.set(k, [p]); }
    for (const list of beds.values()) { const tag = new Float32Array(list.length * 2); list.forEach((p, i) => { tag[i * 2] = p[6] * 0.98; tag[i * 2 + 1] = p[5]; });
    node(kind).traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.updateWorldMatrix(true, false); const g = real(m.geometry.clone(), m.matrixWorld);
      g.setAttribute('iTag', new THREE.InstancedBufferAttribute(tag, 2));
      const im = new THREE.InstancedMesh(g, (m.material as THREE.Material).name === 'Bark' ? barkMat : LEAF[kind], list.length);
      list.forEach((p, i) => im.setMatrixAt(i, M4.compose(P.set(p[0], p[1], p[2]), Q.setFromAxisAngle(Y, p[4]), S.setScalar(p[3]))));
      im.computeBoundingSphere(); squares.push(im); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.customDepthMaterial = (m.material as THREE.Material).name === 'Bark' ? depthBark : depthPlant; group.add(im); if (kind === 'SHRUB' || kind === 'VINE' || kind === 'BLOOM') small.push(im); else trees.push(im); }); }
  }

  /* ----- the sea ----- */
  const bytes = Uint8Array.from(atob(data.depth.data), (c) => c.charCodeAt(0)), dt = new THREE.DataTexture(bytes, data.depth.w, data.depth.h, THREE.RedFormat); dt.minFilter = dt.magFilter = THREE.LinearFilter; dt.unpackAlignment = 1; dt.needsUpdate = true;
  const mirror = new Mirror(lite ? 384 : 1024);
  const W = { tWave: { value: seaN }, tDepth: { value: dt }, tRefl: { value: mirror.target.texture }, uRefl: { value: mirror.matrix }, uSpread: { value: 0 }, uLevel: { value: 0 } };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 1, 1).rotateX(-Math.PI / 2), wire(new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.16, metalness: 0, envMapIntensity: 0 }), (s) => {
    Object.assign(s.uniforms, W);
    s.vertexShader = `varying vec3 vW;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = `uniform float uIn,uTime,uSpread;uniform vec3 sunDir;uniform sampler2D tNoise,tDepth,tRefl,tWave;uniform mat4 uRefl;varying vec3 vW;${SKY}
      float cs(vec2 p){vec2 q=abs(p)-vec2(${CASE.x}-${CASE.r},${CASE.z}-${CASE.r});return length(max(q,0.))+min(max(q.x,q.y),0.)-${CASE.r};}
      vec3 wv(vec2 p){return texture2D(tWave,p).xyz*2.-1.;}
      vec3 wN;float wD,wF,wFoam;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `
        float edge=cs(vW.xz);if(edge>uSpread)discard;
        vec3 V=cameraPosition-vW;float D=length(V);V/=D;float fd=exp(-D*mix(.03,.16,uIn));
        // one tile of real sea laid four times, each finer and turned a little, so no pattern repeats and nothing clumps
        float tt=uTime;vec3 a1=wv(vW.xz*.62+tt*vec2(.0035,.0025)),a2=wv(mat2(.88,.47,-.47,.88)*vW.xz*1.45+tt*vec2(.007,.004)),a3=wv(mat2(.94,-.34,.34,.94)*vW.xz*3.7+tt*vec2(-.010,.015)),a4=wv(vW.xz*9.1+tt*vec2(.030,.018));
        float gust=.55+.75*texture2D(tNoise,vW.xz*.16+tt*.0012).g;
        vec2 sl=(a1.xy*.085+a2.xy*.10+a3.xy*.10*mix(1.,fd,.5)+a4.xy*.085*fd)*gust;wN=normalize(vec3(sl.x,1.,sl.y));float hgt=a1.z*.5+a2.z*.3+a3.z*.2;
        vec2 duv=vW.xz/vec2(${(data.depth.x * 2).toFixed(2)},${(data.depth.z * 2).toFixed(2)})+.5;float dq=texture2D(tDepth,duv+sl*.010).r*${data.depth.max.toFixed(2)};
        float outb=smoothstep(-.10,.35,edge);wD=mix(dq,.56,outb);
        // light is absorbed on the way down and back: turquoise over sand, ink where it is deep
        float path=wD*(1.+.6*(1.-V.y));vec3 absb=exp(-path*vec3(19.,5.0,4.0));vec3 bed=mix(vec3(.54,.47,.34),vec3(.24,.225,.17),smoothstep(.02,.24,wD));
        vec3 body=vec3(.0035,.026,.044)*(1.-exp(-path*6.))+vec3(.0,.060,.062)*(1.-absb.g)*absb.b;body*=1.+.28*hgt;
        float caus=pow(1.-abs(texture2D(tNoise,vW.xz*4.2+sl*.5+uTime*.012).g*2.-1.),6.)*exp(-wD*16.);
        diffuseColor.rgb=bed*absb*(1.+caus*.9*uHour.w)+body;diffuseColor.rgb*=mix(1.,.30,uHour.y);
        float sh=texture2D(tNoise,vW.xz*7.+uTime*.02).a;wFoam=smoothstep(.020+.012*sin(uTime*.9+vW.x*7.),.0,wD+(sh-.5)*.022)*step(edge,0.)*.75*smoothstep(.35,.6,sh);
        {float lap=.009+.0045*sin(uTime*.45+vW.x*4.+sh*3.);wFoam=max(wFoam,smoothstep(.0075,.0015,abs(wD-lap))*smoothstep(.25,.55,texture2D(tNoise,vW.xz*19.+uTime*.01).b)*.85*step(edge,0.));}
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.80,.78),wFoam);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.10,.8,wFoam);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);')
      .replace('#include <opaque_fragment>', `
        wF=.02+.98*pow(1.-max(dot(V,wN),0.),5.);wF*=mix(.85,.72,uIn);
        vec4 rp=uRefl*vec4(vW,1.);vec2 ruv=rp.xy/rp.w+wN.xz*vec2(.12,.30)*mix(.45,1.,uIn);vec3 rf=(textureLod(tRefl,ruv,1.2).rgb+textureLod(tRefl,ruv+vec2(0.,.018),1.8).rgb+textureLod(tRefl,ruv-vec2(0.,.018),1.8).rgb)*.3333;
        // at night each lamp is drawn out into a streak that breaks up on the ripples
        if(uHour.y>0.){vec3 st=vec3(0.);float w=0.;for(int i=0;i<7;i++){float k=(float(i)-1.)*.030,g=exp(-float(i)*.34);st+=textureLod(tRefl,ruv+vec2(wN.x*.05*float(i),k*(1.+wN.z*3.)),1.6+float(i)*.22).rgb*g;w+=g;}rf=mix(rf,st/w*vec3(1.30,1.42,1.62),uHour.y);wF=mix(wF,max(wF,.16),uHour.y);}
        outgoingLight=outgoingLight*(1.-wF)+rf*wF*(1.-wFoam);${HAZE}
        #include <opaque_fragment>`);
  }, 'sea') as THREE.MeshStandardMaterial);
  sea.scale.set(70, 1, 70); sea.receiveShadow = true; sea.frustumCulled = false;
  const boatHome = new THREE.Vector3(-0.62, 0, 0.98);

  const state = { visible: false, whole: true };                               // whole: draw every square, seen or not, while the page warms up
  function set(g: Growth, time: number) {
    const on = g.rock > 0.0005; group.visible = on; sea.visible = g.sea > 0.002; state.visible = on; sky.mesh.visible = g.inside > 0.001; parts.far.visible = g.inside > 0.02;
    const still = !state.whole && g.rock > 0.9999 && g.town > 0.9999 && g.plants > 0.9999; for (const q of squares) q.frustumCulled = still;          // while it rises it is not where its bounds say
    U.uRise.value = -(1 - g.rock) * SUNK; U.uTown.value = g.town; U.uPlants.value = g.plants; U.uIn.value = g.inside; U.uTime.value = time; sky.u.uIn.value = g.inside; sky.u.uTime.value = time;
    const level = SEA - (1 - g.sea) * 0.60; sea.position.y = level; W.uSpread.value = g.inside > 0.02 ? 90 : 0;
    for (const m of lit) m.envMapIntensity = 0.34 + 0.64 * Math.max(g.inside, HOUR.uHour.value.y);
    lamps.set(time, g.inside); const t = time * 0.5; boat.visible = g.sea > 0.75; boat.scale.setScalar(smooth(0.8, 1, g.sea)); boat.position.set(boatHome.x + Math.sin(time * 0.06) * 0.05, level - SEA - 0.002 + Math.sin(t * 1.7) * 0.0012, boatHome.z + Math.cos(time * 0.05) * 0.03); boat.rotation.set(Math.sin(t * 1.3) * 0.018, 2.35 + Math.sin(time * 0.05) * 0.1, Math.sin(t * 1.1) * 0.035);
  }
  /** What the water leaves out. Once the windows are lit it has to show them. */
  const dark = small.filter((o) => !/Glass/.test(o.name));
  return { get small() { return HOUR.uLamp.value > 0 ? dark : small; }, lamps, trees, group, sea, sky, set, mirror, state, reflect: (scene: THREE.Scene, cam: THREE.PerspectiveCamera, hide: THREE.Object3D[]) => mirror.render(r, scene, cam, sea.position.y, [sea, ...hide]) };
}
export type World = Awaited<ReturnType<typeof loadWorld>>;
