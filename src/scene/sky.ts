/* The sky over the sea, from golden hour to night. The same function paints the sky, fills the shadows and tints the haze.
   What time it is comes from hour.ts. */
import * as THREE from 'three';
export const SUN = new THREE.Vector3(-0.84, 0.36, 0.40).normalize();
export const NOISE = /* glsl */ `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){s+=a*vn2(p);p=m*p+3.1;a*=.5;}return s;}`;
export const SKY = /* glsl */ `
uniform vec4 uHour;uniform vec3 uSol,uMoon,uAir,uCloud;uniform float uLamp;
vec3 skyBase(vec3 d,vec3 sun){float h=max(d.y,0.),az=max(dot(normalize(vec3(d.x,1e-4,d.z)),normalize(vec3(sun.x,0.,sun.z))),0.),s=max(dot(d,sun),0.),k=uHour.x,n=uHour.y;
 vec3 low=mix(vec3(.46,.43,.47),vec3(1.38,.80,.40),az*az),mid=mix(vec3(.25,.35,.49),vec3(.50,.50,.52),az),zen=vec3(.066,.158,.345);
 if(k>0.){low=mix(low,mix(vec3(.30,.205,.29),vec3(1.55,.44,.13),az*az),k);mid=mix(mid,mix(vec3(.095,.125,.27),vec3(.52,.235,.27),az),k);zen=mix(zen,vec3(.022,.050,.155),k);}
 if(n>0.){low=mix(low,vec3(.017,.030,.056)+vec3(.050,.026,.020)*az*az*az,n);mid=mix(mid,vec3(.0065,.0135,.0330),n);zen=mix(zen,vec3(.0022,.0050,.0145),n);}
 vec3 c=mix(low,mid,smoothstep(.0,.20,h));c=mix(c,zen,smoothstep(.10,.75,h));c+=mix(vec3(1.4,.80,.38),vec3(1.5,.42,.10),k)*(pow(s,10.)*.22+pow(s,160.)*.9*uHour.w)*(1.-n);
 if(uHour.z>0.){float m=max(dot(d,uMoon),0.);c+=vec3(.30,.42,.66)*(pow(m,14.)*.045+pow(m,220.)*.16)*uHour.z;}return c;}
vec3 haze(vec3 d,vec3 sun){return skyBase(normalize(vec3(d.x,.04,d.z)),sun)*.86;}`;
export function createSky(hour: Record<string, THREE.IUniform>) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...hour, uIn: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=(modelMatrix*vec4(position,0.)).xyz;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(d,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform float uIn,uTime;${NOISE}${SKY}
    // stars sit on the faces of a cube of cells, one to a cell at most, each with its own size, warmth and flicker
    vec3 stars(vec3 v){vec3 a=abs(v),q=a.x>a.y&&a.x>a.z?vec3(v.yz/a.x,v.x>0.?1.:2.):a.y>a.z?vec3(v.xz/a.y,3.):vec3(v.xy/a.z,v.z>0.?4.:5.);vec3 o=vec3(0.);
      for(int i=0;i<2;i++){float n=i==0?46.:120.;vec2 g=q.xy*n+q.z*37.,c=floor(g),f=fract(g)-.5;float r=h12(c+float(i)*71.),r2=h12(c*1.7+11.),r3=h12(c*2.3+5.);vec2 at=(vec2(r2,r3)-.5)*.6;float w=min(max(fwidth(g.x),fwidth(g.y)),.12),R=max(i==0?.050:.075,w*.75),e=smoothstep(R,0.,length(f-at));
        o+=mix(vec3(1.,.80,.60),vec3(.70,.84,1.),r2)*e*step(i==0?.80:.72,r)*(.25+2.2*r3*r3*r3)*(i==0?1.:.32)*(.78+.22*sin(uTime*(1.+r2*3.)+r*60.));}return o;}
    void main(){vec3 v=normalize(d),sun=uSol;vec3 c=skyBase(v,sun);float clear=1.;
      if(v.y>.0){vec2 q=v.xz/(v.y+.10);q=mat2(.8,.6,-.6,.8)*q;float t=uTime*.004;
        float a=fbm2(q*vec2(.55,1.5)+vec2(t,2.)),b=fbm2(q*vec2(1.7,4.4)+a*1.8+vec2(-t*2.,7.));float cl=smoothstep(.53,.88,a*.70+b*.42)*smoothstep(.015,.10,v.y)*(1.-smoothstep(.45,.95,v.y));
        float az=max(dot(normalize(vec3(v.x,1e-4,v.z)),normalize(vec3(sun.x,0.,sun.z))),0.);c=mix(c,mix(vec3(.98,.72,.62),vec3(2.15,1.28,.74),az*az)*mix(1.,.72,smoothstep(.1,.6,v.y))*uCloud,cl*.72);clear*=1.-cl*.9;}
      // heaped clouds standing on the horizon: flat below, bright where they face the sun
      if(v.y>.004&&v.y<.42){float an=atan(v.x,-v.z),sa=atan(sun.x,-sun.z),t=uTime*.0016;vec2 p=vec2(an*4.2+t,v.y*10.);float band=fbm2(vec2(an*1.7+3.,.5)),top=.35+2.1*smoothstep(.42,.70,band);
        float a=fbm2(p*1.15+7.),b=fbm2(p*3.1+a*1.3),d=a*.68+b*.36-.30-.30*max(0.,p.y-top*.45)/max(top,.2)-.22*smoothstep(.30,.0,p.y);
        vec2 o=normalize(vec2(sin(sa-an)*1.2,.75))*.16;float a2=fbm2((p+o)*1.15+7.),b2=fbm2((p+o)*3.1+a2*1.3);float lit=clamp(.5+(a*.68+b*.36-a2*.68-b2*.36)*4.2,0.,1.),m=smoothstep(.03,.17,d)*smoothstep(.36,.46,band);
        float az=.5+.5*cos(an-sa);vec3 cc=mix(mix(vec3(.36,.36,.43),vec3(.62,.44,.36),az),mix(vec3(1.02,.82,.68),vec3(2.0,1.32,.80),az*az),lit);cc*=uCloud;c=mix(c,mix(cc,c,.25+.30*smoothstep(.12,.0,v.y)),m*.9);clear*=1.-m*.9;}
      if(uHour.y>.01){float up=smoothstep(.0,.16,v.y),mm=dot(v,uMoon);c+=stars(v)*up*clear*uHour.y*uHour.y*smoothstep(.9990,.9960,mm)*.55;
        // the moon: a lit disc with its seas, a little larger than life
        if(mm>.998){vec3 x=normalize(cross(vec3(0.,1.,0.),uMoon)),y=cross(uMoon,x);vec2 q=vec2(dot(v,x),dot(v,y))/.0230;float r=length(q),e=1.-smoothstep(1.-fwidth(r)*1.5,1.,r);vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));float sea=smoothstep(.40,.62,fbm2(q*1.35+3.7)),lit=smoothstep(-.35,.55,dot(n,normalize(vec3(.55,.35,.75))));c=mix(c,vec3(1.9,1.75,1.5)*mix(1.,.62,sea)*(.88+.2*fbm2(q*6.))*(.06+.94*lit),e*uHour.z*mix(.35,1.,clear));}}
      gl_FragColor=vec4(mix(vec3(.0030,.0033,.0036),c,uIn),1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u: m.uniforms };
}
