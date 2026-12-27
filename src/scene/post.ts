/* The lens: shallow focus while the world is a miniature, a little bloom, then tone and grain. */
import * as THREE from 'three';
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HF = { type: THREE.HalfFloatType, depthBuffer: false } as const;
export type Lens = { focus: number; blur: number; fade: number; bloom: number; exposure: number; vignette: number; time: number; shade: number; veil?: [number, number, number] };          // veil: darker air on the left, the right, the bottom, where words stand

export function createPost(r: THREE.WebGLRenderer) {
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const A = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth });     // the 3D shot
  const B = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });                         // the atlas sheet, which can show A
  const half = new THREE.WebGLRenderTarget(4, 4, HF), dof = new THREE.WebGLRenderTarget(4, 4, HF), chain = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, HF));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const COC = 'uniform sampler2D tD;uniform vec2 uNF;uniform float uFocus,uBlur;float lin(float d){float z=d*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}float coc(vec2 u){float z=lin(texture2D(tD,u).r);return clamp((z-uFocus)/z*uBlur,-1.,1.);}';
  const U = { tD: { value: depth }, uNF: { value: new THREE.Vector2() }, uFocus: { value: 10 }, uBlur: { value: 0 } };
  const down = mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;${COC}void main(){vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*.5;vec3 s=texture2D(t,vUv+o*px).rgb;if(!(dot(s,vec3(1.))<1e4))s=vec3(0.);float k=1./(1.+max(s.r,max(s.g,s.b)));c+=s*k;w+=k;}gl_FragColor=vec4(c/w,uBlur>0.?coc(vUv):0.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, ...U });
  // a round aperture: 40 taps on a spiral, each only counting where its own blur reaches this pixel
  const bokeh = mat(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float uR;void main(){vec4 c=texture2D(t,vUv);vec3 s=c.rgb;float w=1.,m=abs(c.a);for(int i=1;i<40;i++){float a=float(i)*2.39996,q=sqrt(float(i)/40.);vec2 o=vec2(cos(a),sin(a))*q*uR;vec4 k=texture2D(t,vUv+o*px);float reach=k.a<c.a?abs(k.a):min(abs(k.a),abs(c.a)*1.5+.02);float f=smoothstep(q-.12,q+.12,reach);s+=k.rgb*f;w+=f;if(k.a<0.)m=max(m,abs(k.a)*f);}gl_FragColor=vec4(s/w,m);}`, { t: { value: half.texture }, px: { value: new THREE.Vector2() }, uR: { value: 14 } });
  const dn = mat('varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float uFirst;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px*vec2(1.,1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,-1.)).rgb;c/=8.;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.7,2.4,l);c=min(c,vec3(12.));}gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const up = mat('varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.);c+=texture2D(t,vUv+o*px).rgb*2.;c+=texture2D(t,vUv+vec2(o.x*2.*float(i<2),o.x*2.*float(i>=2))*px).rgb;}gl_FragColor=vec4(c/12.*.85,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
  const fin = mat(`varying vec2 vUv;uniform sampler2D t,tDof,tBloom;uniform vec2 px;uniform float uSharp;uniform float uBlurOn,uBloom,uFade,uVig,uTime,uAsp,uShade;uniform vec3 uVeil;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec3 c=texture2D(t,vUv).rgb;if(!(dot(c,vec3(1.))<1e4))c=vec3(0.);
      if(uSharp>0.){vec3 a=texture2D(t,vUv+vec2(px.x,0.)).rgb,b=texture2D(t,vUv-vec2(px.x,0.)).rgb,e=texture2D(t,vUv+vec2(0.,px.y)).rgb,g=texture2D(t,vUv-vec2(0.,px.y)).rgb;vec3 lo=min(c,min(min(a,b),min(e,g))),hi=max(c,max(max(a,b),max(e,g)));if(dot(hi,vec3(1.))<1e4)c=clamp(c+(c*4.-a-b-e-g)*.25*uSharp,lo*.96,hi*1.04);}          // win back the crispness lost when the shot is drawn smaller than the screen
      if(uBlurOn>.5){vec4 d=texture2D(tDof,vUv);c=mix(c,d.rgb,smoothstep(.06,.30,d.a));}
      c+=texture2D(tBloom,vUv).rgb*uBloom;vec2 q=(vUv-.5)*vec2(min(uAsp,1.9),1.);c*=1.-uVig*smoothstep(.25,1.15,dot(q,q)*1.6);
      {vec2 s=vUv*vec2(min(uAsp,1.8)/1.6,1.);float k=1.-smoothstep(.1,1.05,length(s*vec2(.95,1.25)));c*=1.-uShade*k*k;vec3 v=vec3(1.-smoothstep(.16,.58,vUv.x),smoothstep(.42,.84,vUv.x),1.-smoothstep(.30,.62,vUv.y))*uVeil;c*=(1.-v.x)*(1.-v.y)*(1.-v.z);}      // darker air where the words stand
      c*=uFade;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),gl_FragColor.rgb,1.16);gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(1.10));
      #include <colorspace_fragment>
      float g=h(gl_FragCoord.xy+fract(uTime*7.1)*vec2(917.,613.))+h(gl_FragCoord.xy*1.31+fract(uTime*3.7)*vec2(311.,177.))-1.;gl_FragColor.rgb+=g*.016;}`,
    { px: { value: new THREE.Vector2() }, uSharp: { value: 0 }, t: { value: null }, tDof: { value: dof.texture }, tBloom: { value: chain[0].texture }, uBlurOn: { value: 0 }, uBloom: { value: 0.1 }, uFade: { value: 1 }, uVig: { value: 0.3 }, uTime: { value: 0 }, uAsp: { value: 1.6 }, uShade: { value: 0 }, uVeil: { value: new THREE.Vector3() } }, { toneMapped: true });
  const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, clear = true) => { quad.material = m; r.setRenderTarget(to); const a = r.autoClear; r.autoClear = clear; r.render(scene, cam); r.autoClear = a; };
  let crisp = 0; const texel = (v: THREE.Vector2, t: THREE.WebGLRenderTarget) => v.set(1 / t.width, 1 / t.height);
  return {
    A, B, fin,
    /** w, h: the page's own pixels, where the last pass and the print are drawn. k: how much of that the 3D shot is drawn at. */
    size(w0: number, h0: number, samples: number, k = 1) {
      const w = Math.max(2, Math.round(w0 * k)), h = Math.max(2, Math.round(h0 * k)); crisp = 0.16 + (1 - k) * 0.7;
      if (A.samples !== samples) { A.samples = samples; A.dispose(); }
      A.setSize(w, h); B.setSize(w0, h0); depth.image.width = w; depth.image.height = h;          // the lens may read the depth before the case is drawn again, and that first read fixes its size
      const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1); half.setSize(hw, hh); dof.setSize(hw, hh); chain.forEach((c, i) => c.setSize(Math.max(2, hw >> (i + 1)), Math.max(2, hh >> (i + 1)))); fin.uniforms.uAsp.value = w / h;
      bokeh.uniforms.uR.value = 0.020 * hh;
    },
    finish(src: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera, l: Lens) {
      const on = l.blur > 0.004 && src === A; U.uNF.value.set(camera.near, camera.far); U.uFocus.value = l.focus; U.uBlur.value = on ? l.blur : 0;
      down.uniforms.t.value = src.texture; texel(down.uniforms.px.value, src); draw(down, half);
      if (on) { texel(bokeh.uniforms.px.value, half); draw(bokeh, dof); }
      let prev = half; chain.forEach((c, i) => { dn.uniforms.t.value = prev.texture; texel(dn.uniforms.px.value, prev); dn.uniforms.uFirst.value = i === 0 ? 1 : 0; draw(dn, c); prev = c; });
      for (let i = chain.length - 1; i > 0; i--) { up.uniforms.t.value = chain[i].texture; texel(up.uniforms.px.value, chain[i]); draw(up, chain[i - 1], false); }
      const u = fin.uniforms; u.t.value = src.texture; texel(u.px.value, src); u.uSharp.value = src === A ? crisp : 0; u.uBlurOn.value = on ? 1 : 0; u.uBloom.value = l.bloom; u.uFade.value = l.fade; u.uVig.value = l.vignette; u.uTime.value = l.time; u.uShade.value = l.shade; u.uVeil.value.fromArray(l.veil ?? [0, 0, 0]); r.toneMappingExposure = l.exposure;
      draw(fin, null);
    },
  };
}
