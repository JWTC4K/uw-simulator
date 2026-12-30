/** Siddarth himself: meshes, materials, fade haircut, cape, and blending between solved poses and recorded clips. Built by tools/hero.py. */
import { still } from '../core/shed';
import * as THREE from 'three';
import { gltf } from '../core/assets';
import { clip } from '../npc/chars';
import { U } from '../world/materials';
import { COLS, PIN, Cape } from './cape';
import { NAMES, SPECS, solve, type Bones, type Pose } from './poses';

const V = THREE.Vector3, Q = THREE.Quaternion, BROWN = '#4d2c15', GOLD = '#e0a021', SCALE = 1.06;

// ---------------- materials
const NOISE = `float h31(vec3 p){p=fract(p*.3183+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** The emblem: one lowercase s. Green is the letter, red its dark outline. */
function emblem() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
  x.textAlign = 'center'; x.font = '900 640px Georgia, "Times New Roman", serif'; x.lineJoin = 'round'; const m = x.measureText('s'), y = 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  x.strokeStyle = '#f00'; x.lineWidth = 46; x.strokeText('s', 256, y); x.globalCompositeOperation = 'lighter'; x.strokeStyle = x.fillStyle = '#0f0'; x.lineWidth = 12; x.strokeText('s', 256, y); x.fillText('s', 256, y);
  const t = still(new THREE.CanvasTexture(c)); t.anisotropy = 8; return t;
}
/** Standard material whose color code can read the rest position (vB), rest normal (vBn) and the hair data (vH) of each point. */
function ext(m: THREE.MeshStandardMaterial, key: string, color: string, swaps: [string, string][], un: Record<string, THREE.IUniform> = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNight: U.uNight }, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _hair;varying vec4 vH;varying vec3 vB;varying vec3 vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=_hair;vB=position;vBn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vH;varying vec3 vB;varying vec3 vBn;uniform float uNight;${NOISE}${Object.keys(un).map(k => `uniform sampler2D ${k};`).join('')}`).replace('#include <map_fragment>', '#include <map_fragment>\n' + color);
    for (const [a, b] of swaps) s.fragmentShader = s.fragmentShader.replace(a, b);
  }; m.customProgramCacheKey = () => 'ss' + key; return m;
}
const rim = (k: number): [string, string] => ['#include <opaque_fragment>', `{float r=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);outgoingLight+=diffuseColor.rgb*r*${k.toFixed(2)}*(1.-uNight*.6);}\n#include <opaque_fragment>`];
function mats() {
  const T = new THREE.TextureLoader(), tx = (n: string) => { const t = T.load(`assets/chars/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; };
  const skin = ext(new THREE.MeshStandardMaterial({ map: tx('s_ss'), color: '#e0b48c', roughness: .58 }), 'skin', // stubble that thickens up the fade
    `{float d=vH.z,e=smoothstep(-.001,.004,vH.x+(vn(vB*700.)-.5)*.003)*step(.5,vH.w),s=vn(vB*1500.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.015,.013),e*clamp(pow(d,.8)*1.25+(s-.5)*.5*d*(1.-d)*2.,0.,.97));}`, [rim(.12)]);
  const suit = ext(new THREE.MeshStandardMaterial({ color: BROWN, roughness: .62, metalness: .08 }), 'suit', `{vec3 q=vB*950.;diffuseColor.rgb*=(.93+.07*sin(q.x+q.z*.6)*sin(q.y))*(.86+.2*vn(vB*38.));}
vec2 eu=vec2(vB.x,vB.y-1.335)/.235+.5;vec4 eS=vec4(0.);if(vBn.z>.15&&vB.z>0.&&all(greaterThan(eu,vec2(0.)))&&all(lessThan(eu,vec2(1.))))eS=texture2D(uEm,eu);float eG=smoothstep(.35,.65,eS.g),eO=smoothstep(.3,.7,eS.r);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.013,.005),eO*(1.-eG));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.40,.035),eG);`, [
    ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.3,eG);'], ['#include <metalnessmap_fragment>', 'float metalnessFactor=mix(metalness,.75,eG);'],
    ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif(eS.r+eS.g>.02){vec2 d=vec2(texture2D(uEm,eu+vec2(.012,0.)).g-texture2D(uEm,eu-vec2(.012,0.)).g,texture2D(uEm,eu+vec2(0.,.012)).g-texture2D(uEm,eu-vec2(0.,.012)).g);normal=normalize(normal-vec3(d*.55,0.));}`], rim(.22)], { uEm: { value: emblem() } });
  const gold = ext(new THREE.MeshStandardMaterial({ color: GOLD, roughness: .34, metalness: .78 }), 'gold', 'diffuseColor.rgb*=.9+.14*vn(vB*60.);', [['#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+.12*vn(vB*240.);'], rim(.3)]);
  return { skin, suit, gold, cape: new THREE.MeshStandardMaterial({ color: '#d99a1c', roughness: .46, metalness: .42, side: THREE.DoubleSide }), eyes: new THREE.MeshStandardMaterial({ map: tx('s_eye'), roughness: .22, emissive: '#ff2a10', emissiveIntensity: 0 }), brow: new THREE.MeshStandardMaterial({ map: tx('c_eyebrow001'), color: '#0b0908', alphaTest: .25, side: THREE.DoubleSide, roughness: .8 }) };
}
const SHELLS = 22;
/** Hair as stacked shells whose length is stored per vertex, which is what makes the taper: long on top, skin at the temples and neck. */
function hair(g0: THREE.BufferGeometry) {
  const g = new THREE.InstancedBufferGeometry(); g.index = g0.index; for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); g.instanceCount = SHELLS; g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SHELLS }, (_, i) => (i + .6) / SHELLS), 1));
  const m = new THREE.MeshStandardMaterial({ color: '#0d0b0a', roughness: .72 }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _hair;attribute float aS;varying vec4 vH;varying vec3 vB;varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=_hair;vB=position;vS=aS;transformed+=normal*_hair.y*aS+vec3(0.,-.0012,-.002)*aS*aS;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vH;varying vec3 vB;varying float vS;${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>
{float gro=smoothstep(.34,.8,vH.z);if(vH.x<.001||gro<=.02)discard;vec3 p=vB;float a=vS*3.2+vn(vB*70.)*6.28;p+=vec3(cos(a),sin(a*1.1),sin(a))*.0011*vS;float clump=vn(vB*165.+3.),curl=vn(p*620.),tall=.42+.58*smoothstep(.18,.75,clump);
float k=curl*.75+clump*.25;if(vS>tall*(.35+.65*gro)||k<mix(.18,.56,vS/tall)+.5*(1.-gro))discard;diffuseColor.rgb*=mix(.35,1.6,vS*vS)*(.7+.6*curl);}`);
  }; m.customProgramCacheKey = () => 'sshair'; return { g, m };
}

// ---------------- the man
const ease = (k: number) => k * k * (3 - 2 * k), TIP = new Q().setFromEuler(new THREE.Euler(.9, 0, 0));
export class Hero {
  root = new THREE.Group(); inner!: THREE.Object3D; bones: Bones = {}; M!: ReturnType<typeof mats>; cape!: Cape; capeMesh!: THREE.Mesh; t = 0;
  /** Set every frame by the owner: travel speed, weather wind, ground height, and who to look at. */
  vel = new V(); wind = new V(); floor = -99; lookAt: THREE.Vector3 | null = null;
  private poses: Record<string, Pose> = {}; private from: Pose = { q: {}, pel: new V() }; private to = ''; private k = 1; private T = 1;
  private puppet: Bones = {}; private mixer!: THREE.AnimationMixer; private act?: THREE.AnimationAction; private clipN = ''; private w = 1; private want = 1; // w: 1 = pose, 0 = clip
  private anchors!: THREE.SkinnedMesh; private pins: THREE.Vector3[] = []; private look = new THREE.Vector2(); private clasps: THREE.Mesh[] = [];

  static async make() {
    const h = new Hero(), f = await gltf.loadAsync('assets/chars/ss.glb'), b = h.inner = f.scene, M = h.M = mats(), ms: THREE.SkinnedMesh[] = []; b.scale.setScalar(SCALE); h.root.add(b);
    b.traverse(o => { if ((o as THREE.Bone).isBone) h.bones[o.name] = o; if ((o as THREE.SkinnedMesh).isSkinnedMesh) ms.push(o as THREE.SkinnedMesh); });
    for (const m of ms) {
      const n = m.name; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !['scalp', 'eyes', 'brow'].includes(n);
      if (n === 'anchors') { h.anchors = m; m.visible = false; } else if (n === 'scalp') { const q = hair(m.geometry); m.geometry = q.g; m.material = q.m; } else m.material = M[n as 'skin'] ?? M.gold;
    }
    for (const n in SPECS) h.poses[n] = solve(h.bones, SPECS[n]);
    // clips play on a stand-in skeleton, so they never fight the poses over a bone
    const top = new THREE.Group(), cp = (o: THREE.Object3D, p: THREE.Object3D) => { const c = new THREE.Object3D(); c.name = o.name; c.position.copy(o.position); p.add(c); h.puppet[o.name] = c; for (const q of o.children) if ((q as THREE.Bone).isBone) cp(q, c); }; cp(h.bones.root, top); h.mixer = new THREE.AnimationMixer(top);
    h.snap('stand'); h.root.updateWorldMatrix(true, true); h.readPins(); h.cape = new Cape(h.pins); h.capeMesh = new THREE.Mesh(h.cape.g, M.cape); h.capeMesh.castShadow = h.capeMesh.receiveShadow = true; h.capeMesh.frustumCulled = false;
    const g = new THREE.SphereGeometry(.021, 16, 10); g.scale(1, .55, 1); g.setAttribute('_hair', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(g, M.gold); c.castShadow = true; h.clasps.push(c); }
    return h;
  }
  addTo(s: THREE.Scene) { s.add(this.root, this.capeMesh, ...this.clasps); }
  set visible(v: boolean) { this.root.visible = this.capeMesh.visible = v; for (const c of this.clasps) c.visible = v; if (!v) this.cape.fresh = true; }
  get visible() { return this.root.visible; }
  get pose() { return this.want ? this.to : this.clipN; }
  /** Blends to a pose over T seconds. */
  go(n: string, T = .35) { if (this.to === n && this.want) return; for (const b of NAMES) (this.from.q[b] ??= new Q()).copy(this.bones[b].quaternion); this.from.pel.copy(this.bones.pelvis.position); this.to = n; this.k = 0; this.T = Math.max(T, 1e-3); this.want = this.w = 1; }
  snap(n: string) { this.to = n; this.k = this.w = this.want = 1; this.apply(); }
  /** Hands the body to one of the recorded clips. */
  clip(n: string, speed = 1) { this.want = 0; if (this.clipN === n && this.act) { this.act.timeScale = speed; return; } const c = clip(n); if (!c) return; const a = this.mixer.clipAction(c); a.reset().play(); a.timeScale = speed; if (this.act && this.w < .99) a.crossFadeFrom(this.act, .2, false); else this.act?.stop(); this.act = a; this.clipN = n; }
  bone(n: string, o = new V()) { return this.bones[n].getWorldPosition(o); }

  private apply() {
    const P = this.poses[this.to], e = this.k >= 1 ? 1 : ease(this.k), pel = this.bones.pelvis.position;
    for (const n of NAMES) { const b = this.bones[n].quaternion; if (e >= 1) b.copy(P.q[n]); else b.slerpQuaternions(this.from.q[n], P.q[n], e); if (this.w < 1) b.slerp(this.puppet[n].quaternion, 1 - this.w); }
    if (e >= 1) pel.copy(P.pel); else pel.lerpVectors(this.from.pel, P.pel, e); this.bones.root.quaternion.identity(); if (this.w < 1) { pel.lerp(this.puppet.pelvis.position, 1 - this.w); this.bones.root.quaternion.slerp(this.puppet.root.quaternion, 1 - this.w); }
  }
  /** Where the shoulders hold the cape, relative to root. */
  private readPins() { this.anchors.updateMatrixWorld(true); const g = this.anchors.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < g.count; i++) { const s = this.pins[i] ??= new V(); s.fromBufferAttribute(g, i); this.anchors.applyBoneTransform(i, s); this.anchors.localToWorld(s).sub(this.root.position); } }
  private face(dt: number) {
    let yaw = 0, pit = 0; const R = this.root.getWorldQuaternion(new Q()), Ri = R.clone().invert(); if (this.lookAt) { const d = this.lookAt.clone().sub(this.bone('Head')).applyQuaternion(Ri); yaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -1.1, 1.1); pit = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -.7, .6); }
    const k = 1 - Math.exp(-7 * dt); this.look.x += (yaw - this.look.x) * k; this.look.y += (pit - this.look.y) * k;
    for (const [n, f] of [['neck_01', .4], ['Head', .6]] as const) { const b = this.bones[n], l = b.parent!.getWorldQuaternion(new Q()), r = new Q().setFromEuler(new THREE.Euler(this.look.y * f, this.look.x * f, 0, 'YXZ')), w = R.clone().multiply(r).multiply(Ri).multiply(l).multiply(b.quaternion); b.quaternion.copy(l.invert().multiply(w)); b.updateWorldMatrix(false, true); }
  }
  /** Call after root has been placed for the frame. */
  update(dt: number) {
    this.t += dt; this.k = Math.min(1, this.k + dt / this.T); this.w += (this.want - this.w) * (1 - Math.exp(-11 * dt)); if (Math.abs(this.want - this.w) < .004) this.w = this.want; if (this.w < 1) { this.mixer.update(dt); for (const s of ['l', 'r']) for (const i of ['01', '02', '03']) for (const f of ['ring', 'pinky']) this.puppet[`${f}_${i}_${s}`].quaternion.copy(this.puppet[`middle_${i}_${s}`].quaternion); } this.apply();
    const br = Math.sin(this.t * 1.7) * .012; this.bones.spine_03.rotateX(-br); this.bones.neck_01.rotateX(br * .8); this.face(dt); this.root.updateWorldMatrix(true, true); if (this.root.visible) this.cloth(dt);
  }
  private cloth(dt: number) {
    this.readPins(); const R = this.root.position, at = (n: string) => this.bone(n).sub(R), caps: number[][] = [], cap = (a: THREE.Vector3, b: THREE.Vector3, r: number) => caps.push([a.x, a.y, a.z, b.x, b.y, b.z, r]);
    const sq = this.bones.spine_03.getWorldQuaternion(new Q()), L = new V(1, 0, 0).applyQuaternion(sq), F = new V(0, 0, 1).applyQuaternion(sq), pe = at('pelvis'), s3 = at('spine_03').addScaledVector(F, .03), nk = at('neck_01');
    cap(pe.clone(), nk.clone().addScaledVector(F, .03), .15);
    for (const s of [-1, 1]) { const o = L.clone().multiplyScalar(s * .09), o2 = L.clone().multiplyScalar(s * .075), m = s3.clone().add(o); cap(pe.clone().add(o2), m, .145); cap(m, nk.clone().add(o2).addScaledVector(F, .015), .135); }
    for (const k of ['l', 'r']) { cap(at('thigh_' + k), at('calf_' + k), .112); cap(at('calf_' + k), at('foot_' + k), .085); cap(at('upperarm_' + k), at('lowerarm_' + k), .078); cap(at('lowerarm_' + k), at('hand_' + k), .06); }
    const w = this.vel.clone().negate(), sp = w.length(); if (sp > 15) w.multiplyScalar(15 / sp); w.add(this.wind);
    this.cape.step(dt, this.pins, w, new V(0, -1, 0).applyQuaternion(this.root.quaternion), new V(0, 0, -1).applyQuaternion(this.root.quaternion), caps, [F.x, F.y, F.z, nk.dot(F) + .03], this.floor - R.y, this.t); this.capeMesh.position.copy(R);
    this.clasps.forEach((c, i) => { c.position.copy(R).add(this.pins[(PIN - 2) * COLS + (i ? COLS - 1 : 0)]); c.quaternion.copy(sq).multiply(TIP); });
  }
}
