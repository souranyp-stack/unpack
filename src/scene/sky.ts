/* Golden hour over the sea. The same function paints the sky, fills the shadows and tints the haze. */
import * as THREE from 'three';
export const SUN = new THREE.Vector3(-0.84, 0.36, 0.40).normalize();
export const NOISE = /* glsl */ `
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){s+=a*vn2(p);p=m*p+3.1;a*=.5;}return s;}`;
export const SKY = /* glsl */ `
vec3 skyBase(vec3 d,vec3 sun){float h=max(d.y,0.),az=max(dot(normalize(vec3(d.x,1e-4,d.z)),normalize(vec3(sun.x,0.,sun.z))),0.),s=max(dot(d,sun),0.);
 vec3 low=mix(vec3(.46,.43,.47),vec3(1.38,.80,.40),az*az),mid=mix(vec3(.25,.35,.49),vec3(.50,.50,.52),az),zen=vec3(.066,.158,.345);
 vec3 c=mix(low,mid,smoothstep(.0,.20,h));c=mix(c,zen,smoothstep(.10,.75,h));return c+vec3(1.4,.80,.38)*(pow(s,10.)*.22+pow(s,160.)*.9);}
vec3 haze(vec3 d,vec3 sun){return skyBase(normalize(vec3(d.x,.04,d.z)),sun)*.86;}`;
export function createSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, uIn: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=(modelMatrix*vec4(position,0.)).xyz;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(d,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float uIn,uTime;${NOISE}${SKY}
    void main(){vec3 v=normalize(d);vec3 c=skyBase(v,sun);
      if(v.y>.0){vec2 q=v.xz/(v.y+.10);q=mat2(.8,.6,-.6,.8)*q;float t=uTime*.004;
        float a=fbm2(q*vec2(.55,1.5)+vec2(t,2.)),b=fbm2(q*vec2(1.7,4.4)+a*1.8+vec2(-t*2.,7.));float cl=smoothstep(.53,.88,a*.70+b*.42)*smoothstep(.015,.10,v.y)*(1.-smoothstep(.45,.95,v.y));
        float az=max(dot(normalize(vec3(v.x,1e-4,v.z)),normalize(vec3(sun.x,0.,sun.z))),0.);c=mix(c,mix(vec3(.98,.72,.62),vec3(2.15,1.28,.74),az*az)*mix(1.,.72,smoothstep(.1,.6,v.y)),cl*.72);}
      // heaped clouds standing on the horizon: flat below, bright where they face the sun
      if(v.y>.004&&v.y<.42){float an=atan(v.x,-v.z),sa=atan(sun.x,-sun.z),t=uTime*.0016;vec2 p=vec2(an*4.2+t,v.y*10.);float band=fbm2(vec2(an*1.7+3.,.5)),top=.35+2.1*smoothstep(.42,.70,band);
        float a=fbm2(p*1.15+7.),b=fbm2(p*3.1+a*1.3),d=a*.68+b*.36-.30-.30*max(0.,p.y-top*.45)/max(top,.2)-.22*smoothstep(.30,.0,p.y);
        vec2 o=normalize(vec2(sin(sa-an)*1.2,.75))*.16;float a2=fbm2((p+o)*1.15+7.),b2=fbm2((p+o)*3.1+a2*1.3);float lit=clamp(.5+(a*.68+b*.36-a2*.68-b2*.36)*4.2,0.,1.),m=smoothstep(.03,.17,d)*smoothstep(.36,.46,band);
        float az=.5+.5*cos(an-sa);vec3 cc=mix(mix(vec3(.36,.36,.43),vec3(.62,.44,.36),az),mix(vec3(1.02,.82,.68),vec3(2.0,1.32,.80),az*az),lit);c=mix(c,mix(cc,c,.25+.30*smoothstep(.12,.0,v.y)),m*.9);}
      gl_FragColor=vec4(mix(vec3(.0030,.0033,.0036),c,uIn),1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, u: m.uniforms };
}
