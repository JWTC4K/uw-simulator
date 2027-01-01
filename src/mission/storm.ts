/** The storm over Pullman: a deck of cloud to fall through, towers of cloud above it, and lightning that lights all of it from inside. */
import * as THREE from 'three';
import { G, clamp } from '../core/ctx';

const V = THREE.Vector3;
/** Middle of the cloud deck. */
export const DECK = 1010;
const HALF = 120, TILE = 2600, N = 210, TOWERS = 46;
function puff() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!, im = x.createImageData(S, S), h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
  const n = (a: number, b: number) => { const i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }, fb = (a: number, b: number) => n(a, b) * .5 + n(a * 2.1, b * 2.1) * .27 + n(a * 4.3, b * 4.3) * .15 + n(a * 8.7, b * 8.7) * .08;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S * 2 - 1, v = j / S * 2 - 1, f = fb(i / 42, j / 42), e = clamp((1 - Math.max(Math.abs(u), Math.abs(v))) * 8, 0, 1), r = Math.hypot(u, v * 1.15) + (.5 - f) * .95, a = clamp((.82 - r) / .5, 0, 1), l = clamp(.42 - v * .34 + (f - .5) * 1.5, 0, 1); im.data.set([l * 255, f * 255, 0, a * a * (3 - 2 * a) * e * 255], (j * S + i) * 4); }
  x.putImageData(im, 0, 0); const t = new THREE.DataTexture(im.data, S, S); t.flipY = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export class Storm {
  private M: THREE.Mesh; private mat: THREE.ShaderMaterial; private bolt: THREE.Mesh; private boltT = 0; private next = 3; private hit = new V(); private thunder: { t: number; v: number }[] = [];
  /** Brightness of the lightning right now. */ flash = 0; /** 0 to 1: how deep the camera is inside the deck. */ inside = 0;
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const A = new Float32Array((N + TOWERS) * 4), B = new Float32Array((N + TOWERS) * 2); let s = 7; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < N + TOWERS; i++) { const t = i >= N; A.set([rnd() * TILE, t ? DECK + 130 + rnd() * 420 : DECK + (rnd() - .5) * 2 * HALF, rnd() * TILE, t ? 380 + rnd() * 360 : 260 + rnd() * 260], i * 4); B.set([rnd() * 6.28, t ? 1 : 0], i * 2); }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = N + TOWERS; const T = TILE.toFixed(1), H = (TILE / 2).toFixed(1);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: puff() }, o: { value: new V() }, flash: { value: 0 }, fp: { value: new V() }, k: { value: 1 }, t: { value: 0 } },
      vertexShader: `attribute vec4 aP;attribute vec2 aR;uniform vec3 o;uniform float t;varying vec2 u;varying vec3 w;varying float a,tw;void main(){u=uv;tw=aR.y;vec3 c=aP.xyz;c.x+=t*9.;c.xz=mod(c.xz-o.xz+${H},${T})-${H}+o.xz;vec4 m=viewMatrix*vec4(c,1.);float d=length(m.xyz),S=aP.w,e=length(c.xz-o.xz),s=sin(aR.x)*.25;vec2 q=position.xy*vec2(S*1.5,S*.82);q=mat2(cos(s),sin(s),-sin(s),cos(s))*q;m.xy+=q;w=(inverse(viewMatrix)*m).xyz;a=smoothstep(30.,S*.55,d)*(1.-smoothstep(${(TILE * .36).toFixed(1)},${(TILE * .5).toFixed(1)},e))*(tw>.5?smoothstep(300.,650.,e):1.);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `uniform sampler2D map;uniform vec3 fp;uniform float flash,k;varying vec2 u;varying vec3 w;varying float a,tw;void main(){vec4 c=texture2D(map,u);float A=c.a*a*k*(tw>.5?.8:.72);if(A<.004)discard;float h=clamp((w.y-${(DECK - 150).toFixed(1)})/420.,0.,1.);vec3 b=mix(vec3(.042,.052,.07),vec3(.21,.235,.285),clamp(c.r*.8+h*.35,0.,1.));float l=exp(-length((w-fp)*vec3(1.,.8,1.))/420.);b+=flash*(vec3(.5,.56,1.)*l*(1.2+c.g)+vec3(.05,.06,.1));gl_FragColor=vec4(b,A);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    this.M = new THREE.Mesh(g, this.mat); this.M.frustumCulled = false; this.M.renderOrder = 3; this.M.visible = false; G.scene.add(this.M);
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.6, 9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.bolt.renderOrder = 2; G.scene.add(this.bolt);
  }
  /** 0 to 1: the storm is behind us and the sun is on the tops of the clouds. */
  gold = 0;
  /** The top of the clouds out to the horizon, for when the camera is above them. Its depth is held inside the far plane, so it is never cut off. */
  private sea = (() => {
    const p: number[] = [], ix: number[] = [], A = 64, R = [0, 60, 130, 240, 400, 650, 1000, 1500, 2200, 3200, 5000, 8000, 14000]; for (const r of R) for (let a = 0; a < A; a++) p.push(Math.cos(a / A * 6.2832) * r, 0, Math.sin(a / A * 6.2832) * r); for (let i = 0; i < R.length - 1; i++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, o = i * A, q = o + A; ix.push(o + a, o + b, q + a, q + a, o + b, q + b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { fp: { value: this.hit }, flash: { value: 0 }, k: { value: 1 }, t: { value: 0 }, eye: { value: new V() }, gold: { value: 0 }, air: { value: new THREE.Color() }, sun: { value: new V() } }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;gl_Position.z=min(gl_Position.z,gl_Position.w*.99995);}',
      fragmentShader: `uniform vec3 fp,eye,air,sun;uniform float flash,k,t,gold;varying vec3 w;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float f(vec2 p){float a=0.,s=.5;for(int i=0;i<5;i++){a+=s*n(p);p=p*2.07+9.1;s*=.5;}return a;}
void main(){vec2 p=w.xz*.0021+vec2(t*.012,0.);float q=f(p+f(p*1.3+4.)*.9),r=f(p+vec2(.13,.09)+f(p*1.3+4.)*.9),d=length(w.xz-eye.xz),l=clamp(.45+(q-r)*4.2,0.,1.);vec3 c=mix(vec3(.035,.044,.062),vec3(.23,.26,.315),l*smoothstep(.2,.75,q));float e=exp(-length((w-fp)*vec3(1.,.5,1.))/520.);c+=flash*(vec3(.5,.56,1.)*e*(.5+q)+vec3(.04,.05,.09)*q);c=mix(c,vec3(.12,.142,.168)*(1.+flash*.6),smoothstep(900.,7500.,d));
if(gold>0.){vec2 s=normalize(sun.xz+1e-4);float a=f(p+s*.14+f(p*1.3+4.)*.9),m=clamp(.4+(q-a)*5.,0.,1.),b=pow(max(dot(normalize(w-eye),normalize(sun)),0.),6.);vec3 g=mix(vec3(.17,.16,.27),vec3(1.05,.66,.40),m*smoothstep(.2,.7,q))+vec3(.9,.45,.18)*b*.5;g=mix(g,air+vec3(.8,.38,.14)*b*.6,smoothstep(1200.,9000.,d));c=mix(c,g,gold);}gl_FragColor=vec4(c,k*smoothstep(20.,150.,eye.y-w.y+d*.12));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; G.scene.add(m); return m;
  })();
  /** Lightning from a to b, with side branches. */
  strike(a: THREE.Vector3, b: THREE.Vector3, loud = 1) {
    const pos: number[] = [], c = G.cam.position;
    const seg = (p: THREE.Vector3, q: THREE.Vector3, w: number) => { const d = q.clone().sub(p), s = d.cross(p.clone().sub(c)).normalize().multiplyScalar(w * Math.max(.6, p.distanceTo(c) / 420)); for (const [v, e] of [[p, 1], [p, -1], [q, -1], [p, 1], [q, -1], [q, 1]] as const) pos.push(v.x + s.x * e, v.y + s.y * e, v.z + s.z * e); };
    const run = (p: THREE.Vector3, q: THREE.Vector3, w: number, deep: number) => { const n = 13, L = p.distanceTo(q); let o = p.clone(); for (let i = 1; i <= n; i++) { const k = i / n, e = p.clone().lerp(q, k); if (i < n) e.add(new V(Math.random() - .5, (Math.random() - .5) * .4, Math.random() - .5).multiplyScalar(L * .13)); seg(o, e, w * (1 - k * .45)); if (deep && Math.random() < .34) run(e, e.clone().add(new V(Math.random() - .5, -.35 - Math.random() * .4, Math.random() - .5).multiplyScalar(L * .42)), w * .4, deep - 1); o = e; } };
    run(a, b, 1.5, 2); this.bolt.geometry.dispose(); this.bolt.geometry = new THREE.BufferGeometry(); this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.boltT = .42; this.hit.copy(a).lerp(b, .3); const d = this.hit.distanceTo(c); this.thunder.push({ t: Math.min(2.6, d / 420), v: loud * clamp(1.25 - d / 1900, .25, 1) });
  }
  /** k: how much of the storm there is. rate: how often it flashes. deck: whether the clouds of the deck are near enough to be drawn one by one. */
  update(dt: number, k: number, rate = 1, deck = true) {
    const on = k > .01, c = G.cam.position; this.M.visible = on && deck; this.sea.visible = false; this.boltT = Math.max(0, this.boltT - dt); const f = this.boltT / .42, calm = G.set.shake === false; this.flash = on && f > 0 ? f * f * (calm ? .35 : 1) : 0; this.bolt.visible = on && f > .25; this.inside = on ? clamp(1.25 - Math.abs(c.y - DECK) / HALF, 0, 1) * k : 0;
    const sea = Math.max(k, this.gold); if (sea > .01 && c.y > DECK) { this.sea.visible = true; this.sea.position.set(c.x, DECK - 20, c.z); const s = (this.sea.material as THREE.ShaderMaterial).uniforms; s.eye.value.copy(c); s.flash.value = this.flash * 1.6; s.k.value = sea; s.t.value = G.t; s.gold.value = this.gold; s.sun.value.copy(G.world.sky.dir); s.air.value.copy((G.scene.fog as THREE.FogExp2).color).multiplyScalar(1.15); }
    for (const q of this.thunder) if ((q.t -= dt) <= 0) { if (on) G.snd.rock('erupt', q.v * .5); q.v = 0; } this.thunder = this.thunder.filter(q => q.v); if (!on) return;
    if ((this.next -= dt * rate) <= 0) { this.next = 2.4 + Math.random() * 4.6; const a = Math.random() * 6.283, d = 420 + Math.random() * 620, up = c.y > DECK, p = new V(c.x + Math.cos(a) * d, up ? DECK + 260 + Math.random() * 260 : DECK - 90, c.z + Math.sin(a) * d), q = p.clone(); q.y = up ? DECK - 40 : Math.max(G.world.T.at(p.x, p.z), DECK - 960); q.x += (Math.random() - .5) * 240; q.z += (Math.random() - .5) * 240; this.strike(p, q); }
    const u = this.mat.uniforms; u.o.value.copy(c); u.flash.value = this.flash * 1.6; u.fp.value.copy(this.hit); u.k.value = k; u.t.value = G.t;
  }
}
