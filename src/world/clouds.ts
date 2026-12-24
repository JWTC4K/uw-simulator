/** Clouds with real depth. They are marched into a map of the whole sky, a few tiles a frame, so the picture costs each pixel one lookup. The final pass casts their
 *  shadows on the ground from the same noise field, so a cloud and its shadow always go together. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
/** The drifting cloud layer: height of its base (m), feature size (m) and drift (field units a second). */
export const CLOUD_H = 1800, CLOUD_S = 1400, CLOUD_V = .0045;
/** Thickness of the layer (m), the radius that bends it down to the horizon (m), and how many field units the noise picture covers before it repeats. */
const DEEP = 800, BEND = 90000, SPAN = 16;
/** The field that decides where clouds are. Needs `uniform sampler2D cn`. x: cover, 0 to 1. */
export const CLOUD_GLSL = `float cloudF(vec2 q){return textureLod(cn,(q+textureLod(cn,(q*2.1+7.)/${SPAN}.,0.).r*.35)/${SPAN}.,0.).r;}`;
/** Distance along a view direction with upward part y to a layer at height h. */
const HIT = `float hit(float y,float h){return -${BEND}.*y+sqrt(${BEND}.*${BEND}.*y*y+2.*${BEND}.*h+h*h);}`;
/** Looks the clouds up for direction v. Needs uniforms cmap, cn and cmo (drift since the map was drawn). Colour is premultiplied. */
export const CLOUD_LOOK = `${HIT}vec4 clouds(vec3 v){float k=hit(v.y,${CLOUD_H}.);vec3 w=normalize(vec3(v.xz*k+cmo.xy,v.y*k+.001));vec2 u=w.xy/(1.+w.z)*.5+.5,e=vec2(.75,.3)/1536.;vec4 c=(textureLod(cmap,u+e,0.)+textureLod(cmap,u-e,0.)+textureLod(cmap,u+vec2(-e.y,e.x),0.)+textureLod(cmap,u-vec2(-e.y,e.x),0.))*.25;return vec4(c.rgb*c.rgb*3.,c.a);}`;
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', N = 1536, T = 6;
/** Wrapping value noise in five octaves, and billows for the edges of the clouds. */
const NOISE = `varying vec2 v;float h(vec2 p,float m){p=mod(p,m);p=fract(p*vec2(.12334,.45621)+.137);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p,float m){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i,m),h(i+vec2(1,0),m),f.x),mix(h(i+vec2(0,1),m),h(i+vec2(1,1),m),f.x),f.y);}
float w(vec2 p,float m){vec2 i=floor(p),f=fract(p);float d=1.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(float(x),float(y)),c=o+vec2(h(i+o,m),h(i+o+31.,m))-f;d=min(d,dot(c,c));}return 1.-sqrt(d);}
void main(){vec2 p=v*${SPAN}.;float a=.5,s=0.,m=${SPAN}.;for(int i=0;i<5;i++){s+=a*n(p+float(i)*5.3,m);p*=2.;m*=2.;a*=.5;}p=v*${SPAN}.;gl_FragColor=vec4(s,w(p*3.,${SPAN * 3}.)*.55+w(p*7.,${SPAN * 7}.)*.3+w(p*15.,${SPAN * 15}.)*.15,0.,1.);}`;
const MARCH = `varying vec2 v;uniform sampler2D cn;uniform vec3 sun;uniform vec2 org;uniform float cover;${CLOUD_GLSL}${HIT}
/* density at height y, 0 to 1 through the layer: flat dark bases, billows that thin out upward */
float den(vec2 x,float y){vec2 q=(x+org)/${CLOUD_S}.;float lo=.64-cover*.48,d=(cloudF(q)-lo)/.2-y*y*1.5-(1.-smoothstep(0.,.09,y))*.8-.22;if(d<-.8)return 0.;float k=y*5.,f=floor(k);k-=f;/* slices of the flat noise blended in height stand in for a solid one */vec2 o=vec2(3.37,7.71);float b=mix(textureLod(cn,(q*1.7+f*o)/${SPAN}.,0.).g,textureLod(cn,(q*1.7+(f+1.)*o)/${SPAN}.,0.).g,k*k*(3.-2.*k))-.42;d+=b*(1.5+1.3*y);return clamp(d,0.,1.);}
void main(){vec2 p=v*2.-1.;float r=dot(p,p);if(r>1.06){gl_FragColor=vec4(0.);return;}vec3 V=vec3(2.*p,1.-r)/(1.+r);V=normalize(V.xzy);float y=max(V.y,0.);
 float a=hit(y,${CLOUD_H}.),b=hit(y,${CLOUD_H + DEEP}.),st=(b-a)/22.,T=1.,g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 C=vec3(0.);
 float day=smoothstep(-.12,.22,sun.y),gold=smoothstep(-.14,.03,sun.y)*(1.-smoothstep(.06,.38,sun.y)),ov=smoothstep(.6,1.,cover),mu=dot(V,sun);vec3 L=normalize(vec3(sun.x,max(sun.y,.16),sun.z));
 vec3 sc=mix(vec3(2.15,2.05,1.90),vec3(2.2,1.15,.62),gold)*(1.-ov*.72)*(.86+.9*pow(max(mu,0.),6.)),lo=mix(vec3(.40,.46,.56),vec3(.52,.44,.50),gold)*(1.-ov*.18),hi=mix(vec3(.80,.90,1.06),vec3(.86,.62,.60),gold)*(1.-ov*.35);
 for(int i=0;i<22;i++){float k=(float(i)+g)/22.;vec2 x=V.xz*(a+(b-a)*k);float d=den(x,k);if(d<.004)continue;
  float s=den(x+L.xz/L.y*130.,k+130./${DEEP}.)*130./L.y+den(x+L.xz/L.y*420.,k+420./${DEEP}.)*330./L.y;float lit=exp(-s*.0042)*.82+exp(-s*.0011)*.18;
  vec3 c=sc*lit*(1.-.45*exp(-d*3.5))+mix(lo,hi,k);float e=exp(-d*st*.0115);C+=T*(1.-e)*c;T*=e;if(T<.02)break;}
 C*=mix(.03,1.,day)*.92;float A=(1.-T)*mix(.15,1.,day)*smoothstep(0.,.05,cover);C*=mix(.15,1.,day)*smoothstep(0.,.05,cover);gl_FragColor=vec4(sqrt(clamp(C/3.,0.,1.)),A);}`;
export class Clouds {
  readonly noise: THREE.Texture; map: THREE.Texture; /** Drift in metres since the map on show was drawn. */ readonly off = new THREE.Vector2();
  private maps: THREE.WebGLRenderTarget[]; private q = new FullScreenQuad(); private mat: THREE.ShaderMaterial; private i = 0; private show = { x: 0, z: 0, t: -1e9 }; private next = { x: 0, z: 0, t: 0 }; private c = -1; private sun = new THREE.Vector3();
  constructor(private r: THREE.WebGLRenderer) {
    const nt = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RGFormat, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false }); this.noise = nt.texture;
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: NOISE, depthTest: false, depthWrite: false, toneMapped: false }); this.q.material = m; this.draw(nt); m.dispose();
    this.maps = [0, 1].map(() => new THREE.WebGLRenderTarget(N, N, { depthBuffer: false })); this.map = this.maps[0].texture;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: MARCH, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { cn: { value: this.noise }, sun: { value: new THREE.Vector3() }, org: { value: new THREE.Vector2() }, cover: { value: 0 } } }); this.q.material = this.mat;
  }
  private draw(t: THREE.WebGLRenderTarget) { const r = this.r, o = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(t); this.q.render(r); r.setRenderTarget(o); r.autoClear = ac; }
  /** Draws one more tile, or the whole sky at once when the weather, the hour or the place has jumped. */
  update(t: number, cover: number, sun: THREE.Vector3, cam: THREE.Vector3) {
    const U = this.mat.uniforms, jump = this.c < 0 || Math.abs(cover - this.c) > .12 || sun.dot(this.sun) < .9985 || Math.hypot(cam.x - this.show.x, cam.z - this.show.z) > 700 || Math.abs(t - this.show.t) > 30, b = this.maps[this.map === this.maps[0].texture ? 1 : 0];
    if (jump || this.i === 0) { this.i = 0; this.next = { x: cam.x, z: cam.z, t }; this.c = cover; this.sun.copy(sun); U.cover.value = cover; U.sun.value.copy(sun); const d = t * CLOUD_V * CLOUD_S; U.org.value.set(cam.x + d, cam.z + d * .4); }
    if (jump) { b.scissorTest = false; this.draw(b); this.i = T * T; } else { b.scissorTest = true; const s = N / T; b.scissor.set(this.i % T * s, (this.i / T | 0) * s, s, s); this.draw(b); this.i++; }
    if (this.i >= T * T) { this.i = 0; this.map = b.texture; this.show = this.next; }
    const d = (t - this.show.t) * CLOUD_V * CLOUD_S; this.off.set(cam.x - this.show.x + d, cam.z - this.show.z + d * .4);
  }
}
