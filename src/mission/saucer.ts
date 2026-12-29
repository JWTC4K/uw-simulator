/** The WSU ships: a crimson saucer with lit lettering, a glass dome with a Coug inside, and the beam that picks people up. All of them are drawn in a handful of instanced calls. */
import { still } from '../core/shed';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../core/ctx';
import { Kit, kitMat } from '../world/kit';

const V = THREE.Vector3, CR = '#8c1527', DK = '#571019', GREY = '#8b9196', LITE = '#c9ccce';
/** Radius of a ship, in metres, at scale 1. */
export const SHIP_R = 7;
const N = 72, TOPS: [number, number][] = [[7.05, 0], [7, .2], [6.5, .42], [5.2, .86], [3.7, 1.24], [3.05, 1.36], [2.95, 1.62], [2.72, 1.66], [2.6, 1.45], [0, 1.42]], LOWS: [number, number][] = [[0, -1.5], [1.35, -1.5], [1.55, -1.28], [2.5, -1.2], [2.65, -1.32], [3, -1.3], [3.15, -1.1], [5.1, -.72], [6.55, -.3], [7, -.16], [7.05, 0]];

/** Painted hull: left half from above, right half from below. glow: only what shines. */
function paint(glow: boolean) {
  const S = 1024, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const x = c.getContext('2d')!, k = S / 2 / (SHIP_R + .12); x.fillStyle = glow ? '#000' : GREY; x.fillRect(0, 0, S * 2, S);
  const ring = (a: number, b: number, col: string) => { x.fillStyle = col; x.beginPath(); x.arc(0, 0, b * k, 0, 7); x.arc(0, 0, a * k, 0, 7, true); x.fill('evenodd'); };
  const spokes = (n: number, a: number, b: number, w: number, col: string, off = 0) => { x.strokeStyle = col; x.lineWidth = w; for (let i = 0; i < n; i++) { const q = (i + off) / n * 6.2832; x.beginPath(); x.moveTo(Math.cos(q) * a * k, Math.sin(q) * a * k); x.lineTo(Math.cos(q) * b * k, Math.sin(q) * b * k); x.stroke(); } };
  const word = (r: number, h: number, col: string) => { x.fillStyle = col; x.font = `900 ${h * k}px 'Bricolage Grotesque Variable',system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++) { x.save(); x.rotate(j * 2.0944 - i * h * .92 / r); x.translate(0, r * k); x.fillText('WSU'[i + 1], 0, 0); x.restore(); } };
  const lamps = (n: number, r: number, s: number, col: string) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const q = (i + .5) / n * 6.2832; x.beginPath(); x.arc(Math.cos(q) * r * k, Math.sin(q) * r * k, s * k, 0, 7); x.fill(); } };
  for (const under of [false, true]) {
    x.save(); x.translate(under ? S * 1.5 : S / 2, S / 2);
    if (!glow) {
      ring(0, 7.2, under ? '#6f757a' : GREY); ring(3.1, 6.35, CR); ring(6.35, 6.5, LITE); ring(3.1, 3.25, LITE); ring(0, 2.9, under ? '#3a3e42' : '#4a4f54'); spokes(36, 6.5, 7.1, 3, '#4d5256'); spokes(12, 3.25, 6.35, 3, DK); spokes(48, 6.5, 7.1, 1, '#9fa5aa', .5);
      // wear: streaks that run outward
      for (let i = 0; i < 260; i++) { const q = Math.random() * 6.2832, a = 3.2 + Math.random() * 3, l = .2 + Math.random() * 1.1; x.strokeStyle = `rgba(${Math.random() < .5 ? '20,10,12' : '235,225,225'},${Math.random() * .1})`; x.lineWidth = 1 + Math.random() * 4; x.beginPath(); x.moveTo(Math.cos(q) * a * k, Math.sin(q) * a * k); x.lineTo(Math.cos(q) * (a + l) * k, Math.sin(q) * (a + l) * k); x.stroke(); }
      if (under) { ring(1.55, 2.5, '#23262a'); ring(0, 1.35, '#ffd9c9'); spokes(24, 1.6, 2.45, 5, '#5c6267'); }
    } else if (under) { ring(0, 1.35, '#ff6a4a'); ring(0, .9, '#ffe6da'); ring(2.62, 2.95, '#7d1420'); } else ring(2.72, 2.95, '#e2493a');
    word(4.72, 2.15, glow ? '#ffe9e2' : '#fbf6f0'); lamps(18, 6.78, .13, glow ? '#ffd7a8' : '#fff1d8'); x.restore();
  }
  const t = still(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function hull() {
  const half = (pr: [number, number][], under: boolean) => { const g = new THREE.LatheGeometry(pr.map(q => new THREE.Vector2(...q)), N), p = g.attributes.position, u = g.attributes.uv, r = SHIP_R + .12; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r / 2, z = p.getZ(i) / r / 2; u.setXY(i, under ? .5 + (.5 - x) / 2 : (.5 + x) / 2, .5 - z); } return g; };
  return mergeGeometries([half(LOWS, true), half(TOPS, false)])!;
}
/** Engines, feet, rims, seat and console. */
function bits() {
  const k = new Kit(), st = { c: '#5b6166', g: .35, m: .75 };
  for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 1.0472, s = Math.sin(a), c = Math.cos(a); k.rbox(.5, .5, 2.6, .18, { p: [s * 5.2, .98, c * 5.2], r: [.27, a, 0], ...st }); k.cyl(.2, .3, .5, { p: [s * 6.55, .52, c * 6.55], r: [Math.PI / 2 + .3, a, 0], c: '#ff8a5c', g: .4, e: -3 }, 12); k.sph(.62, { p: [s * 4.3, -.95, c * 4.3], s: [1, .55, 1], ...st }, 14); }
  k.tor(7.02, .09, { r: [Math.PI / 2, 0, 0], c: '#b9bdc0', g: .25, m: .9 }); k.tor(2.84, .1, { p: [0, 1.66, 0], r: [Math.PI / 2, 0, 0], ...st });
  // seat and console
  k.cyl(.9, 1, .35, { p: [0, 1.6, 0], c: '#2b2d31', g: .7 }, 20); k.rbox(.9, 1.2, .22, .1, { p: [0, 2.2, -.42], c: '#2c2f33', g: .7 }); k.rbox(1.5, .16, .5, .07, { p: [0, 2.05, .78], r: [.3, 0, 0], c: '#33373c', g: .4, m: .4 }); for (let i = 0; i < 6; i++) k.box(.14, .03, .1, { p: [-.55 + i * .22, 2.15, .78], r: [.3, 0, 0], c: ['#ff6a4a', '#ffd17a', '#8fe3ff'][i % 3], e: -2 });
  return k.geo();
}
/** The pilot in a crimson hoodie and cap, apart from the ship so that a real person can stand in the cockpit for a close-up. */
function pilot() {
  const k = new Kit(); k.rbox(.62, .74, .38, .16, { p: [0, 2.25, -.12], c: CR, g: .9 }); for (const s of [-1, 1]) k.cyl(.1, .1, .74, { p: [s * .36, 2.22, .24], r: [1.25, 0, s * -.12], c: CR, g: .9 }, 10);
  k.sph(.25, { p: [0, 2.84, -.06], s: [.92, 1.1, 1], c: '#dba987', g: .7 }); k.sph(.27, { p: [0, 2.94, -.1], s: [1, .86, 1], c: CR, g: .9 }); k.rbox(.34, .05, .26, .02, { p: [0, 2.94, .2], c: '#b9bdc0', g: .8 }); k.tor(.2, .05, { p: [0, 2.6, -.08], r: [1.4, 0, 0], c: '#a91c31', g: .9 });
  return k.geo();
}
const beamMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 u;varying float k;varying vec3 n,e;void main(){u=uv;k=instanceColor.r;mat4 m=modelViewMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);n=normalize(mat3(m)*vec3(normal.x,0.,normal.z));e=-normalize(p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: 'varying vec2 u;varying float k;varying vec3 n,e;uniform float t;void main(){float f=pow(abs(dot(normalize(n),e)),1.6),r=.5+.5*sin(u.y*46.+t*9.),s=.75+.25*sin(u.x*50.+t*1.3);float a=f*(.42+.3*r*r)*s*smoothstep(0.,.06,u.y)*(.55+.45*u.y)*k;gl_FragColor=vec4(vec3(1.25,.36,.28)*a+vec3(.5,.45,.4)*a*a,a);\n#include <colorspace_fragment>\n}' });

export interface ShipPose { p: THREE.Vector3; yaw: number; tilt?: number; roll?: number; s?: number; /** 0 to 1: just hit. */ hot?: number; /** Turn of the hull on its own, while the pilot stays put. */ spin?: number; /** 0 to 1: the dome lifts. */ open?: number; /** Nobody in the seat. */ empty?: boolean }
export class Saucers {
  private H: THREE.InstancedMesh; private B: THREE.InstancedMesh; private D: THREE.InstancedMesh; private C: THREE.InstancedMesh; private P: THREE.InstancedMesh; private n = 0; private c = 0; private m = new THREE.Matrix4(); private r = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private sc = new V(); private col = new THREE.Color(); private lid = new THREE.Matrix4();
  constructor(private max = 64) {
    const hm = new THREE.MeshStandardMaterial({ map: paint(false), emissiveMap: paint(true), emissive: '#ffffff', emissiveIntensity: 1.5, roughness: .34, metalness: .45 }), dome = new THREE.SphereGeometry(2.72, 36, 16, 0, 6.2832, 0, Math.PI / 2).scale(1, .84, 1).translate(0, 1.6, 0), glass = new THREE.MeshStandardMaterial({ color: '#ffd9d4', roughness: .04, metalness: .1, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide });
    this.H = new THREE.InstancedMesh(hull(), hm, max); this.B = new THREE.InstancedMesh(bits(), kitMat(true), max); this.P = new THREE.InstancedMesh(pilot(), kitMat(true), max); this.D = new THREE.InstancedMesh(dome, glass, max); this.C = new THREE.InstancedMesh(new THREE.CylinderGeometry(.2, 1, 1, 48, 1, true).translate(0, -.5, 0), beamMat(), 24); this.D.renderOrder = 4; this.C.renderOrder = 5; this.C.setColorAt(0, this.col); this.H.setColorAt(0, this.col);
    for (const i of [this.H, this.B, this.P, this.D, this.C]) { i.frustumCulled = false; i.count = 0; i.visible = false; G.scene.add(i); } this.H.castShadow = true;
  }
  begin() { this.n = this.c = 0; }
  put(o: ShipPose) {
    if (this.n >= this.max) return; const i = this.n++, h = o.hot ?? 0; this.m.compose(o.p, this.q.setFromEuler(this.e.set(o.tilt ?? 0, o.yaw, o.roll ?? 0)), this.sc.setScalar(o.s ?? 1)); this.B.setMatrixAt(i, this.m); this.P.setMatrixAt(i, o.empty ? this.lid.makeScale(0, 0, 0) : this.m); this.lid.copy(this.m);
    if (o.open) this.lid.multiply(this.r.makeTranslation(0, 1.6, -2.6)).multiply(this.r.makeRotationX(-1.5 * o.open)).multiply(this.r.makeTranslation(0, -1.6, 2.6)); this.D.setMatrixAt(i, this.lid); if (o.spin) this.m.multiply(this.r.makeRotationY(o.spin)); this.H.setMatrixAt(i, this.m); this.H.setColorAt(i, this.col.setRGB(1 + h * 3, 1 + h * .8, 1 + h * .5));
  }
  /** A beam straight down from a ship. r: radius at the bottom. k: strength. */
  beam(top: THREE.Vector3, len: number, r: number, k = 1) { if (this.c >= 24 || k <= 0) return; const i = this.c++; this.C.setMatrixAt(i, this.m.compose(top, this.q.identity(), this.sc.set(r, len, r))); this.C.setColorAt(i, this.col.setRGB(k, k, k)); }
  end() { (this.C.material as THREE.ShaderMaterial).uniforms.t.value = G.t % 600; for (const [i, n] of [[this.H, this.n], [this.B, this.n], [this.P, this.n], [this.D, this.n], [this.C, this.c]] as const) { i.count = n; i.visible = n > 0; if (n) { i.instanceMatrix.needsUpdate = true; if (i.instanceColor) i.instanceColor.needsUpdate = true; } } }
}
/** Fire and light in one call: flames behind engines and under boots (a cone), or shots in flight (a spindle). */
export class Flames {
  private M: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new V(); private c = new THREE.Color(); private static UP = new V(0, 1, 0);
  constructor(private max: number, shot = false) {
    const g = shot ? new THREE.SphereGeometry(.5, 10, 12) : new THREE.ConeGeometry(.5, 1, 14, 6, true).translate(0, .5, 0);
    this.M = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 u;varying vec3 c,n,e;void main(){u=uv;c=instanceColor;mat4 m=modelViewMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);n=normalize(mat3(m)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));e=-normalize(p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec2 u;varying vec3 c,n,e;uniform float t;void main(){float f=abs(dot(normalize(n),e));${shot ? 'float a=f*f*1.4,w=f*f*.7;' : 'float a=pow(1.-u.y,1.5)*f*f*1.5*(.75+.25*sin(u.y*34.-t*60.)),w=pow(1.-u.y,5.)*.8;'}gl_FragColor=vec4(mix(c,vec3(max(c.r,max(c.g,c.b))),w)*a,1.);\n#include <colorspace_fragment>\n}` }), max);
    this.M.setColorAt(0, this.c); this.M.frustumCulled = false; this.M.renderOrder = 6; this.M.count = 0; this.M.visible = false; G.scene.add(this.M);
  }
  begin() { this.n = 0; }
  /** From p along d (unit length). */
  put(p: THREE.Vector3, d: THREE.Vector3, len: number, w: number, r: number, g: number, b: number) { if (this.n >= this.max || len <= 0) return; this.M.setMatrixAt(this.n, this.m.compose(p, this.q.setFromUnitVectors(Flames.UP, d), this.s.set(w, len, w))); this.M.setColorAt(this.n++, this.c.setRGB(r, g, b)); }
  end() { (this.M.material as THREE.ShaderMaterial).uniforms.t.value = G.t % 60; this.M.count = this.n; this.M.visible = this.n > 0; if (this.n) { this.M.instanceMatrix.needsUpdate = true; this.M.instanceColor!.needsUpdate = true; } }
}
