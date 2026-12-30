/** What both side missions share: scripted shots on a common clock, particles, markers on the screen and the "!" over someone worth talking to. */
import * as THREE from 'three';
import { G } from '../core/ctx';

const V = THREE.Vector3;
export const div = (cls: string, text = '') => { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; };
export const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
/** How far t is between a and b, 0 to 1. */
export const part = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** A scene that follows a clock instead of running by itself, so that everyone who watches sees the same moment, however late they came in. */
export class Stage {
  cam: { p: THREE.Vector3; t: THREE.Vector3; fov: number } | null = null; shake = 0; /** Voice pitch for each speaker; anyone not listed sounds like a man. */ pitch = new Map<string, number>(); private bars = div('ttnbars'); private cap = div('ttncap'); private said = ''; private was = -1; private on = false;
  constructor() { this.bars.hidden = this.cap.hidden = true; document.querySelector('#ui')!.append(this.bars, this.cap); }
  get live() { return this.on; }
  // Most films call open() every frame. Closing the windows below lets a conversation that was open carry on, and it clears the scene flag as it ends: put it back while the film plays.
  open(t = 0) { if (this.on) { G.game.scene = true; return; } this.on = true; this.was = t - .01; this.bars.hidden = false; G.game.scene = true; G.ui.closeAll(); document.querySelector('#ui .hud')?.classList.add('off'); }
  close() { if (!this.on) return; this.on = false; this.bars.hidden = this.cap.hidden = true; this.said = ''; this.cam = null; G.game.scene = false; G.cam.up.set(0, 1, 0); document.querySelector('#ui .hud')?.classList.remove('off'); }
  /** Does something once, when the clock passes sec. Someone who comes in later than that misses it. */
  at(sec: number, t: number, f: () => void) { if (this.was < sec && t >= sec && t - sec < 1.2) f(); }
  /** Ends a frame of the scene. */
  tick(t: number) { this.was = t; }
  shot(p: THREE.Vector3, t: THREE.Vector3, fov: number) { if (this.on) this.cam = { p, t, fov }; }
  /** Shows the line that belongs to this moment. L: [from, to, who, text]. */
  lines(t: number, L: [number, number, string, string][]) {
    if (!this.on) return; const l = L.find(q => t >= q[0] && t < q[1]), k = l ? l[2] + l[3] : ''; if (k === this.said) return; this.said = k; this.cap.hidden = !l; if (!l) return;
    const b = document.createElement('b'); b.textContent = l[2]; this.cap.replaceChildren(b, l[3]); G.snd.voice(this.pitch.get(l[2]) ?? (l[2] === 'Siddarth' ? .62 : .85), l[3].length);
  }
  camera(dt: number) {
    this.shake = Math.max(0, this.shake - dt * .9); if (!this.on || !this.cam) return false; const c = G.cam, s = this.shake; c.position.copy(this.cam.p); c.up.set(0, 1, 0); c.lookAt(this.cam.t); if (Math.abs(c.fov - this.cam.fov) > .01) { c.fov = this.cam.fov; c.updateProjectionMatrix(); }
    this.rattle(s); c.updateMatrixWorld(); return true;
  }
  rattle(s: number) { if (s <= 0 || !G.set.shake) return; const c = G.cam, k = s * .014 * c.fov / 60; c.rotateZ(Math.sin(G.t * 47) * k); c.rotateX(Math.sin(G.t * 39) * k); }
}

export interface Spark { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; s: number; /** Size at the end of its life. */ e?: number; T: number; c: [number, number, number]; a?: number; /** Pull downward. */ g?: number; drag?: number }
/** One draw call of soft round particles. glow: they add light instead of covering what is behind them. */
export class Dust {
  pts: THREE.Points; private pos: Float32Array; private dat: Float32Array; private col: Float32Array; private L: (Required<Spark> & { t: number })[] = []; private i = 0;
  constructor(private n: number, private glow: boolean) {
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.dat = new Float32Array(n * 2); this.col = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(this.dat, 2)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 900 }, uL: { value: 1 } },
      vertexShader: 'attribute vec2 aD;attribute vec3 aC;uniform float uH;varying float vA;varying vec3 vC;void main(){vA=aD.y;vC=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(700.,aD.x*uH/max(.3,-m.z));if(vA<=0.)gl_Position=vec4(2.,2.,2.,1.);}',
      fragmentShader: `varying float vA;varying vec3 vC;uniform float uL;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);${glow ? 'float a=pow(max(0.,1.-r),1.6);' : 'float a=1.-smoothstep(.2,1.,r+(n(q*2.6+vC.xy*9.)-.5)*.7);'}a*=vA;if(a<.004)discard;gl_FragColor=vec4(vC*uL,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.visible = false; this.pts.renderOrder = glow ? 4 : 3; G.scene.add(this.pts);
  }
  add(p: Spark) { const j = this.i++ % this.n; this.L[j] = { vx: 0, vy: 0, vz: 0, e: p.s * 2, a: 1, g: 0, drag: 0, ...p, t: 0 }; }
  /** A round burst. sp: speed. up: extra speed upward. */
  burst(x: number, y: number, z: number, n: number, sp: number, o: Omit<Spark, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz'>, up = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = sp * (.35 + Math.random() * .8), k = .6 + Math.random() * .8; this.add({ ...o, x, y, z, vx: Math.cos(a) * r * s, vy: u * s + up * (.6 + Math.random() * .5), vz: Math.sin(a) * r * s, s: o.s * k, e: (o.e ?? o.s * 2) * k, T: o.T * (.6 + Math.random() * .7) }); } }
  update(dt: number) {
    let live = false; const u = (this.pts.material as THREE.ShaderMaterial).uniforms; u.uH.value = G.r.domElement.height / (2 * Math.tan(G.cam.fov * Math.PI / 360)); u.uL.value = this.glow ? 1 : 1 - G.world.sky.night * .8;
    for (let j = 0; j < this.L.length; j++) { const q = this.L[j]; if (q.t >= q.T) { this.dat[j * 2 + 1] = 0; continue; } live = true; q.t += dt; const d = q.drag ? Math.exp(-q.drag * dt) : 1; q.vy -= q.g * dt; q.vx *= d; q.vy *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = Math.min(1, q.t / q.T); this.pos[j * 3] = q.x; this.pos[j * 3 + 1] = q.y; this.pos[j * 3 + 2] = q.z; this.dat[j * 2] = q.s + (q.e - q.s) * k; this.dat[j * 2 + 1] = k >= 1 ? 0 : q.a * (1 - k) * Math.min(1, k * 12); this.col.set(q.c, j * 3); }
    this.pts.visible = live; if (live) for (const n of ['position', 'aD', 'aC']) this.pts.geometry.attributes[n].needsUpdate = true;
  }
}

/** Labels that stay on things in the world, and wait at the edge of the screen while those are out of view. */
export class Pins {
  private root = div('pins'); private m = new Map<string, HTMLElement>(); private v = new V(); private seen = new Set<string>();
  constructor() { document.querySelector('#ui')!.prepend(this.root); }
  begin() { this.seen.clear(); }
  put(id: string, p: THREE.Vector3, text: string, cls = '', edge = true) {
    this.seen.add(id); let e = this.m.get(id); if (!e) { e = div('pin'); e.append(div('pa'), div('pt')); this.root.append(e); this.m.set(id, e); } const W = innerWidth, H = innerHeight, v = this.v.copy(p).applyMatrix4(G.cam.matrixWorldInverse), back = v.z > 0; v.applyMatrix4(G.cam.projectionMatrix); let x = v.x, y = v.y; if (back) { x = -x; y = -y; }
    const out = back || Math.abs(x) > .94 || Math.abs(y) > .86; if (out) { const k = Math.max(Math.abs(x) / .94, Math.abs(y) / .86) || 1; x /= k; y /= k; }
    const c = `pin ${cls}${out ? ' out' : ''}`; if (e.className !== c) e.className = c; e.style.display = out && !edge ? 'none' : ''; e.style.transform = `translate(${((x * .5 + .5) * W).toFixed(1)}px,${((-y * .5 + .5) * H).toFixed(1)}px)`; (e.firstChild as HTMLElement).style.transform = out ? `rotate(${Math.atan2(-y * H, x * W).toFixed(2)}rad)` : ''; const t = e.lastChild as HTMLElement; if (t.textContent !== text) t.textContent = text;
  }
  end() { for (const [k, e] of this.m) if (!this.seen.has(k)) { e.remove(); this.m.delete(k); } }
}

export function bang() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.fillStyle = '#e8c547'; x.strokeStyle = '#2b1d4d'; x.lineWidth = 8; x.font = '900 58px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('!', 32, 34); x.fillText('!', 32, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.setScalar(.7); s.visible = false; G.scene.add(s); return s;
}
