/** Clouds that lie in the valleys below Mount Pilchuck, with real depth: separate banks with lit crowns and blue shadows, and the forest and farmland of the real relief between them.
 * They are marched into a map of everything below the horizon, a few tiles a frame, so the picture costs each pixel one lookup. The march knows the height of the land, so banks wrap round the foothills and stop at the ridges in front of them. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { G } from '../../core/ctx';
import { CLOUD_GLSL } from '../../world/clouds';
import { U } from '../../world/materials';

/** Size of the map, its tiles a side, and the layer: base and highest crowns (m), size of a bank (m). */
const N = 2048, T = 8, LOW = 380, TOP = 1090, SIZE = 2700, R = '7320000.';
const VS = 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const MARCH = `layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;in vec2 v;uniform sampler2D cn,hm;uniform vec4 rect;uniform vec3 eye,sun,haze;uniform vec2 org;uniform float cover;${CLOUD_GLSL}
float land(vec2 x){vec2 u=(x-rect.xy)/rect.zw;vec2 e=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(1.),vec2(.96),u);return mix(90.,textureLod(hm,u,0.).r,e.x*e.y);}
float hit(float vy,float h,float s){float q=vy*vy-2.*(eye.y-h)/${R};return q<0.?-1.:${R}*(-vy+s*sqrt(q));}
/* how thick the cloud is at x, y (0 at the base, 1 at the highest crowns). far: how much of the fine shape is too small to see */
float den(vec2 x,float y,float th,float far){vec2 q=(x+org)/${SIZE}.+y*vec2(.10,-.07);float cv=cover+.20*smoothstep(700.,250.,th)-.30*smoothstep(700.,1150.,th),lo=.66-cv*.48,d=(cloudF(q)-lo)/.17-y*y*2.1-(1.-smoothstep(0.,.12,y))*.7-.12;if(d<-.9)return 0.;
 float k=y*9.,f=floor(k);k-=f;vec2 o=vec2(3.37,7.71);float b=mix(textureLod(cn,(q*1.9+f*o)/16.,0.).g,textureLod(cn,(q*1.9+(f+1.)*o)/16.,0.).g,k*k*(3.-2.*k))-.44;d+=b*(1.7+1.5*y)*(1.-.75*far);if(d>-.3&&far<.9){float c=textureLod(cn,(q*6.3+y*vec2(2.1,1.3))/16.,0.).g-.44;d+=c*.75*(1.-far);}return clamp(d,0.,1.);}
void main(){vec2 p=v*2.-1.;float r=dot(p,p);oC=vec4(0.);oD=vec4(9e4);if(r>1.04)return;vec3 V=normalize(vec3(2.*p.x,-(1.-r),2.*p.y)/(1.+r));
 float a=hit(V.y,${TOP}.,-1.),b=hit(V.y,${LOW}.,-1.);if(eye.y<${TOP}.)a=250.;if(a<0.)return;if(b<0.)b=hit(V.y,${TOP}.,1.);a=max(a,250.);b=min(b,95000.);if(b<=a)return;
 /* a ridge between the eye and the cloud hides it */ for(float s=140.;s<a;s*=1.09)if(eye.y+V.y*s<land(eye.xz+V.xz*s))return;
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),q=pow(b/a,1./40.),Tr=1.,s0=a,md=0.,mw=0.;vec3 C=vec3(0.),L=normalize(vec3(sun.x,max(sun.y,.13),sun.z));
 float day=smoothstep(-.12,.22,sun.y),gold=smoothstep(-.14,.03,sun.y)*(1.-smoothstep(.10,.42,sun.y)),mu=dot(V,sun);
 vec3 sc=mix(vec3(2.05,1.96,1.82),vec3(2.35,1.36,.80),gold)*(.80+.75*pow(max(mu,0.),5.)),lo=mix(vec3(.30,.38,.52),vec3(.31,.31,.46),gold),hi=mix(vec3(.74,.85,1.02),vec3(.80,.66,.74),gold);
 for(int i=0;i<40;i++){float s1=s0*q,s=mix(s0,s1,g),st=s1-s0;s0=s1;vec2 x=eye.xz+V.xz*s;float y=eye.y+V.y*s+s*s/(2.*${R}),th=land(x);if(y<th)break;float k=(y-${LOW}.)/${TOP - LOW}.;if(k<0.||k>1.)continue;float far=smoothstep(7000.,42000.,s),d=den(x,k,th,far);if(d<.004)continue;
  vec2 l=L.xz/L.y;float t=den(x+l*70.,k+70./${TOP - LOW}.,th,far)*70./L.y+den(x+l*240.,k+240./${TOP - LOW}.,th,.7)*200./L.y;float lit=exp(-t*.0062)*.80+exp(-t*.0014)*.20;
  vec3 c=sc*lit*(1.-.5*exp(-d*3.2))*(.55+.45*k)+mix(lo,hi,k*k*.5+k*.5);float ap=1.-exp(-s/52000.);c=mix(c,haze*1.12+sc*.10*pow(max(mu,0.),8.),ap);
  float e=exp(-d*min(st,700.)*.0125);C+=Tr*(1.-e)*c;md+=Tr*(1.-e)*s;mw+=Tr*(1.-e);Tr*=e;if(Tr<.02)break;}
 float A=(1.-Tr);A*=1.-smoothstep(60000.,92000.,a);C*=(1.-smoothstep(60000.,92000.,a))*mix(.03,1.,day)*.92;oC=vec4(sqrt(clamp(C/3.,0.,1.)),A);if(mw>.001)oD=vec4(md/mw);}`;
export interface Relief { x0: number; z0: number; cell: number; w: number; h: number; H: Float32Array }
export class Sea {
  mesh: THREE.Mesh; /** How much of the lowland they cover, 0 to 1. */ cover = .35; private maps: THREE.WebGLRenderTarget[]; private q = new FullScreenQuad(); private mat: THREE.ShaderMaterial; private look: THREE.ShaderMaterial; private i = 0; private k = 0; private drawn = { p: new THREE.Vector3(1e9, 0, 0), t: 0, sun: new THREE.Vector3(), c: -1 }; private hm: THREE.DataTexture;
  constructor(d: Relief) {
    const h = new Uint16Array(d.H.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d.H[i]); this.hm = new THREE.DataTexture(h, d.w, d.h, THREE.RedFormat, THREE.HalfFloatType); this.hm.minFilter = this.hm.magFilter = THREE.LinearFilter; this.hm.needsUpdate = true;
    this.maps = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, count: 2 }), d = t.textures[1]; d.format = THREE.RedFormat; d.type = THREE.HalfFloatType; return t; });
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: MARCH, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { cn: { value: null }, hm: { value: this.hm }, rect: { value: new THREE.Vector4(d.x0, d.z0, (d.w - 1) * d.cell, (d.h - 1) * d.cell) }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3() }, haze: { value: new THREE.Color() }, org: { value: new THREE.Vector2() }, cover: { value: 0 } } });
    this.q.material = this.mat;
    this.look = new THREE.ShaderMaterial({ transparent: true, depthTest: true, depthWrite: false, side: THREE.BackSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { m: { value: this.maps[0].textures[0] }, md: { value: this.maps[0].textures[1] }, pv: { value: new THREE.Matrix4() } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
      fragmentShader: `varying vec3 d;uniform sampler2D m,md;uniform mat4 pv;void main(){vec3 w=normalize(d);if(w.y>.03)discard;vec2 u=w.xz/(1.-w.y)*.5+.5,e=vec2(.6,.25)/${N}.;vec4 c=(textureLod(m,u+e,0.)+textureLod(m,u-e,0.)+textureLod(m,u+vec2(-e.y,e.x),0.)+textureLod(m,u-vec2(-e.y,e.x),0.))*.25;gl_FragColor=vec4(c.rgb*c.rgb*3.,c.a);/* the bank stands at its own distance, so trees and ridges in front of it hide it */float s=max(max(textureLod(md,u+e*2.,0.).r,textureLod(md,u-e*2.,0.).r),textureLod(md,u,0.).r);vec4 p=pv*vec4(cameraPosition+w*s,1.);gl_FragDepth=clamp(p.z/p.w*.5+.5,0.,.999999);}` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24, 0, Math.PI * 2, Math.PI * .485, Math.PI * .515), this.look); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; this.mesh.onBeforeRender = (_r, _s, c) => { this.look.uniforms.pv.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.look.uniformsNeedUpdate = true; };
  }
  private draw(t: THREE.WebGLRenderTarget) { const r = G.r, o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(t); this.q.render(r); r.setRenderTarget(o); r.autoClear = ac; }
  /** Draws one more tile, or all of it when the view has jumped or the light has changed. */
  update(c: THREE.Vector3) {
    if (!this.mesh.visible) return; const D = this.drawn, u = this.mat.uniforms, S = G.world.sky, jump = D.c < 0 || c.distanceTo(D.p) > 45 || S.dir.dot(D.sun) < .9992 || Math.abs(this.cover - D.c) > .02, b = this.maps[1 - this.k];
    if (jump || this.i === 0) { if (!jump && c.distanceTo(D.p) < 2 && U.uTime.value - D.t < 6) return; this.i = 0; const t = U.uTime.value; u.cn.value = S.clouds.noise; u.eye.value.copy(c); u.sun.value.copy(S.dir); u.haze.value.copy(G.world.far.u.haze.value); u.org.value.set(t * 2.2 + 900, t * .9); u.cover.value = this.cover; D.p.copy(c); D.t = t; D.sun.copy(S.dir); D.c = this.cover; }
    if (jump) { b.scissorTest = false; this.draw(b); this.i = T * T; } else { b.scissorTest = true; const s = N / T; b.scissor.set(this.i % T * s, (this.i / T | 0) * s, s, s); this.draw(b); this.i++; }
    if (this.i >= T * T) { this.i = 0; this.k = 1 - this.k; this.look.uniforms.m.value = b.textures[0]; this.look.uniforms.md.value = b.textures[1]; }
  }
}
