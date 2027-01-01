/** Rigged people: shape + outfit + hair + skin, one shared skeleton layout and one shared clip library. */
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { gltf } from '../core/assets'; import { gone, small } from '../core/small';
import { flow } from './hair';
import { wear } from './suit';
import { Cutter, readCut, type Cut } from './cut';
import { U } from '../world/materials';

interface Part { r: string; f?: string; a?: number }
interface Manifest { shapes: Record<string, { name: string; glb: string; parts: Part[] }[]>; hair: Record<string, { glb: string; name: string; f: string; a: number }[]>; skins: { m: string[]; f: string[] } }
export interface Look { shape: string; outfit: number; hair: number; skin: number; tint?: string; pant?: string; hairTint?: string; h?: number; /** Things worn over the clothes, trails and the pet: bits from game/gear.ts. */ wear?: number; /** A haircut, see cut.ts. */ cut?: string; }
export let manifest: Manifest; const clips = new Map<string, THREE.AnimationClip>();
const texs = new Map<string, THREE.Texture>(), mats = new Map<string, THREE.Material>(), glbs = new Map<string, Promise<THREE.Group>>(), TL = new THREE.TextureLoader();
/** How many styles were made for each body. The crowd only uses those. */
const OWN: Record<string, number> = {};
export const SKIN_HUE = ['#f0cdb4', '#8a5a3c', '#e3b995', '#f3d3bd', '#e8c0a2', '#7a4e36'];
export const HAIR_TINTS = ['#3a2e29', '#553a2a', '#74502f', '#8f6640', '#cfa464', '#a04c28', '#85858c', '#6b48b0'];

export async function initChars() {
  manifest = await (await fetch('assets/chars/chars.json')).json();
  { const H = manifest.hair, own = { ...H }; for (const s in own) { OWN[s] = own[s].length; H[s] = [...own[s], ...own[(s[0] === 'm' ? 'f' : 'm') + s[1]].filter(e => !own[s].some(q => q.name === e.name))]; } } // every body can wear every cut; its own come first, so old saves keep theirs
  const b = await (await fetch('assets/chars/anims.bin')).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { fps: number; bones: string[]; clips: { n: string; f: number; d: number; o: number }[] }, B = 4 + n;
  for (const c of h.clips) {
    const tr: THREE.KeyframeTrack[] = [], t = Float32Array.from({ length: c.f }, (_, i) => i * c.d / Math.max(1, c.f - 1)), nb = h.bones.length, q = new Int16Array(b.slice(B + c.o, B + c.o + c.f * nb * 8)), p = new Float32Array(b.slice(B + c.o + c.f * nb * 8, B + c.o + c.f * nb * 8 + c.f * 12));
    if (/^(Idle_Loop|Idle_Talk|Walk_)/.test(c.n)) upright(h.bones, q, c.f, c.n[0] === 'W');
    if (/^(Idle_|Interact|PickUp_Table|Chest_Open|Consume|Yes)/.test(c.n)) relax(h.bones, q, p, c.f);
    for (let j = 0; j < nb; j++) { const v = new Float32Array(c.f * 4); for (let i = 0; i < c.f; i++) for (let k = 0; k < 4; k++) v[i * 4 + k] = q[(i * nb + j) * 4 + k] / 32767; tr.push(new THREE.QuaternionKeyframeTrack(h.bones[j] + '.quaternion', t as unknown as number[], v as unknown as number[])); }
    tr.push(new THREE.VectorKeyframeTrack('pelvis.position', t as unknown as number[], p as unknown as number[])); clips.set(c.n, new THREE.AnimationClip(c.n, c.d, tr));
  }
}
/** Takes the hunch out of the standing and walking clips: hips back over the feet, chest up, chin in. Degrees of forward bend to add per bone. */
const BEND: [string, number][] = [['spine_01', 5], ['spine_02', -3], ['spine_03', -10], ['neck_01', -8], ['Head', 8]];
function upright(bones: string[], q: Int16Array, frames: number, walk: boolean) { const X = new THREE.Vector3(1, 0, 0), a = new THREE.Quaternion(), b = new THREE.Quaternion(); for (const [n, d0] of BEND) { const d = walk || n !== 'spine_01' ? d0 : 9, j = bones.indexOf(n); a.setFromAxisAngle(X, d * Math.PI / 180); for (let i = 0; i < frames; i++) { const o = (i * bones.length + j) * 4; b.set(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize().premultiply(a); q[o] = b.x * 32767; q[o + 1] = b.y * 32767; q[o + 2] = b.z * 32767; q[o + 3] = b.w * 32767; } } }
/** Leg bone offsets of the shared rig, in metres. */
const leg = (x: number) => ({ t: [x * .113, .0055, .0619] as P3, c: [x * .0449, -.439, .036] as P3, f: [x * .0434, -.4425, -.0116] as P3 }), LEG: Record<string, ReturnType<typeof leg>> = { l: leg(1), r: leg(-1) }; type P3 = [number, number, number];
/** The library's standing clips use a fighter's stance. This brings the feet under the hips, turning each leg as a whole and keeping the soles flat. */
function relax(bones: string[], q: Int16Array, p: Float32Array, frames: number) {
  type Q = THREE.Quaternion; type V = THREE.Vector3; const V3 = THREE.Vector3, at = (i: number, b: string) => (i * bones.length + bones.indexOf(b)) * 4, get = (i: number, b: string) => new THREE.Quaternion(...([0, 1, 2, 3].map(k => q[at(i, b) + k] / 32767) as [number, number, number, number])).normalize(), put = (i: number, b: string, v: Q) => [v.x, v.y, v.z, v.w].forEach((e, k) => q[at(i, b) + k] = Math.round(e * 32767));
  for (let i = 0; i < frames; i++) {
    const R = get(i, 'root'), Wp = R.clone().multiply(get(i, 'pelvis')), P = new V3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), L = ['l', 'r'].map(s => { const t = get(i, 'thigh_' + s), c = get(i, 'calf_' + s), f = get(i, 'foot_' + s), Wt = Wp.clone().multiply(t), Wc = Wt.clone().multiply(c), H = new V3(...LEG[s].t).applyQuaternion(Wp); return { s, Wt, Wc, Wf: Wc.clone().multiply(f), H, A: H.clone().add(new V3(...LEG[s].c).applyQuaternion(Wt)).add(new V3(...LEG[s].f).applyQuaternion(Wc)) }; });
    const mz = (L[0].A.z + L[1].A.z) / 2, N = L.map(l => new V3((l.s === 'l' ? .132 : -.132) + (L[0].H.x + L[1].H.x) / 2, 0, (l.A.z - mz) * .3 + (L[0].H.z + L[1].H.z) / 2 - .015)), up = L.map((l, k) => { const d = l.A.distanceTo(l.H), hx = N[k].x - l.H.x, hz = N[k].z - l.H.z; return Math.sqrt(Math.max(.01, d * d - hx * hx - hz * hz)) - (l.H.y - l.A.y); }), dy = (up[0] + up[1]) / 2;
    L.forEach((l, k) => { const n: V = N[k].setY(l.A.y - dy), D = new THREE.Quaternion().setFromUnitVectors(l.A.clone().sub(l.H).normalize(), n.clone().sub(l.H).normalize()), yaw = new V3(0, 0, 1).applyQuaternion(l.Wf), turn = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), ((l.s === 'l' ? .04 : -.04) - Math.atan2(yaw.x, yaw.z)) * .75); const wt = turn.clone().multiply(D).multiply(l.Wt); // the knee follows the toes
      const A2 = new V3(...LEG[l.s].c).applyQuaternion(wt).add(new V3(...LEG[l.s].f).applyQuaternion(wt.clone().multiply(get(i, 'calf_' + l.s)))), E = new THREE.Quaternion().setFromUnitVectors(A2.normalize(), n.clone().sub(l.H).normalize()), w2 = E.multiply(wt), wc = w2.clone().multiply(get(i, 'calf_' + l.s)), wf = turn.clone().multiply(l.Wf);
      put(i, 'thigh_' + l.s, Wp.clone().invert().multiply(w2)); put(i, 'foot_' + l.s, wc.invert().multiply(wf)); }); p[i * 3 + 1] = P.y + dy;
  }
}
export const clip = (n: string) => clips.get(n), addClip = (c: THREE.AnimationClip) => { clips.set(c.name, c); };
const tex = (f: string) => { let t = texs.get(f); if (!t) { t = TL.load(`assets/chars/${f}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; texs.set(f, t); } return t; };
function mat(k: string, mk: () => THREE.Material) { let m = mats.get(k); if (!m) { m = mk(); mats.set(k, m); } return m; }
/** Trouser area on each clothes sheet (x0, y0, x1, y1), as in tools/neutral_cloth.py. Sheets not listed keep their own colours. */
const PB: Record<string, [number, number, number, number]> = { male_casualsuit01: [.34, 0, .72, 1], male_casualsuit02: [0, .405, .77, 1], male_casualsuit03: [.125, 0, .795, .595], male_casualsuit04: [0, .405, .79, 1], male_casualsuit05: [0, .555, .61, 1], male_casualsuit06: [0, .42, .77, 1], female_casualsuit01: [0, .425, .715, 1], female_casualsuit02: [0, .395, .715, 1], female_sportsuit01: [0, .425, .715, 1], female_elegantsuit01: [2, 2, 2, 2], 'toigo_basic_tucked_t-shirt': [2, 2, 2, 2], toigo_fisherman_sweater: [2, 2, 2, 2], toigo_wool_pants: [0, 0, 1, 1] };
export const PANTS = ['#5a7aa6', '#37496a', '#2b2d33', '#b09a74', '#7d8188', '#5d6248', '#46628c', '#1f2a3d'];
/** Trouser colour of a crowd member, from the same number the crowd shader uses. */
export const pantOf = (h: number) => PANTS[Math.floor((Math.fround(h) * 7919.7 % 1) * 7.99)];
/** 0 = keep colours, 1 = shirt dye, 2 = trouser dye for each vertex, decided once per connected piece of cloth. */
export function dyeOf(g: THREE.BufferGeometry, f?: string) {
  if (g.userData.dye === f && g.attributes.aDye) return g.attributes.aDye; const uv = g.attributes.uv, n = uv.count, par = Array.from({ length: n }, (_, i) => i), root = (i: number) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, ix = g.index!, sum = new Map<number, number[]>(), o = new Float32Array(n);
  for (let i = 0; i < ix.count; i += 3) { par[root(ix.getX(i))] = root(ix.getX(i + 1)); par[root(ix.getX(i))] = root(ix.getX(i + 2)); } for (let i = 0; i < n; i++) { const r = root(i), a = sum.get(r) ?? sum.set(r, [0, 0, 0]).get(r)!; a[dye(f, uv.getX(i), uv.getY(i))]++; } for (let i = 0; i < n; i++) { const a = sum.get(root(i))!; o[i] = a[0] ? 0 : a[2] > a[1] ? 2 : 1; }
  g.userData.dye = f; const a = new THREE.BufferAttribute(o, 1); g.setAttribute('aDye', a); return a;
}
/** 1 on the waist of the body mesh, where one sports outfit leaves a gap: painted as high-waisted leggings. The mesh is stored in a -1 to 1 box. */
function underOf(m: THREE.SkinnedMesh) { const g = m.geometry; if (g.attributes.aUnder) return; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, o = new Float32Array(si.count), B = m.skeleton.bones.map(b => /^(pelvis|spine_0[123]|thigh_[lr])$/.test(b.name)); for (let i = 0; i < si.count; i++) if (g.attributes.position.getY(i) < .2) for (let k = 0; k < 4; k++) if (B[si.getComponent(i, k)]) o[i] += sw.getComponent(i, k); g.setAttribute('aUnder', new THREE.BufferAttribute(o, 1)); }
const dye = (f: string | undefined, u: number, v: number) => { const b = PB[(f ?? '').slice(2)]; return !b ? 0 : u > b[0] && u < b[2] && v > b[1] && v < b[3] ? 2 : 1; };
/** Skin: light that went in under the surface comes out red just past the shadow edge, which is what keeps faces from looking like plastic. */
export const SSS = `\n#if NUM_DIR_LIGHTS>0\n{float nl=dot(normal,directionalLights[0].direction);outgoingLight+=diffuseColor.rgb*vec3(1.,.32,.2)*(smoothstep(-.45,.35,nl)-clamp(nl,0.,1.)*.75)*.3*min(directionalLights[0].color,vec3(3.));}\n#endif`;
/** Cloth: fibres catch light at grazing angles, a soft pale sheen along the outline. */
const SHEEN = `{float sh=pow(1.-max(dot(normalize(vViewPosition),normal),0.),4.);outgoingLight+=mix(diffuseColor.rgb,vec3(.5),.5)*sh*.16*(1.-uNight*.8);}`;
function pmat(r: string, f: string | undefined, a: number | undefined, tint?: string, pant?: string) {
  if (r === 'eyes') return mat('eyes', () => new THREE.MeshStandardMaterial({ map: tex('s_eye'), roughness: .25 }));
  const pb = r.startsWith('cloth') ? PB[(f ?? '').slice(2)] : undefined; const over = r === 'cloth0' && /fisherman/.test(f ?? ''); /* the jumper hangs over the waistband */ if (r.startsWith('cloth') && !pb) tint = undefined; return mat(`${r}|${f}|${tint}|${pb ? pant : ''}`, () => {
    const m = new THREE.MeshStandardMaterial({ map: f ? tex(f) : null, roughness: r === 'body' ? .62 : r === 'hair' ? .7 : .88, color: tint ?? '#ffffff', side: a || r.startsWith('cloth') ? THREE.DoubleSide : THREE.FrontSide }); if (a) m.alphaTest = r === 'brow' ? .25 : .38;
    m.onBeforeCompile = s => { s.uniforms.uNight = U.uNight; if (pb) { s.uniforms.uPant = { value: new THREE.Color(pant ?? PANTS[0]) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDye;uniform vec3 uPant;').replace('#include <map_fragment>', 'if(vDye>1.5)diffuseColor.rgb=uPant;\n#include <map_fragment>'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDye;varying float vDye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDye=aDye;'); if (over) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 o=projectionMatrix*(mvPosition+vec4(0.,0.,.06,0.));gl_Position.z=o.z/o.w*gl_Position.w;}'); } if (r === 'body') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aUnder;varying float vUnder;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUnder=aUnder;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUnder;').replace('#include <map_fragment>', '#include <map_fragment>\nif(vUnder>.5)diffuseColor.rgb=vec3(.035,.035,.04);'); } if (r === 'hair') s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `float strand=clamp(texture2D(map,vMapUv).g/.39,.35,1.9);float strandHi=clamp(texture2D(map,vMapUv,-1.5).g/.39,.35,1.9);
diffuseColor.a*=texture2D(map,vMapUv).a;diffuseColor.rgb*=pow(strandHi,2.1)*.95+.12;`).replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS>0
{vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),v=normalize(vViewPosition),tg=normalize(up-normal*dot(up,normal)+normal*(strand-1.)*.28),h=normalize(directionalLights[0].direction+v);float q=dot(tg,h),k=sqrt(max(0.,1.-q*q)),w=clamp(dot(normal,directionalLights[0].direction)*.7+.3,0.,1.);
outgoingLight+=(diffuseColor.rgb*.5*pow(k,22.)+vec3(.012)*pow(k,90.))*w*strand*min(directionalLights[0].color,vec3(2.));}
#endif
#include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <opaque_fragment>', `float rim=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);outgoingLight+=diffuseColor.rgb*rim*${r === 'body' ? '.10' : '.05'}*(1.-uNight*.7);${r === 'body' ? SSS : r.startsWith('cloth') ? SHEEN : ''}\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'char2' + r.startsWith('cloth') + (r === 'body') + (r === 'hair') + !!pb + over; return m;
  });
}
function glb(n: string) { let p = glbs.get(n); if (!p) { p = gltf.loadAsync(`assets/chars/${n}.glb`).then(g => g.scene); glbs.set(n, p); } return p; }

/** Tight curls and braids only come in dark shades: the light ones turn their texture into glitter. */
const hairOf = (l: Look, n: string) => { const t = l.hairTint ?? HAIR_TINTS[1]; return /afro|braid/.test(n) && HAIR_TINTS.indexOf(t) > 1 ? HAIR_TINTS[HAIR_TINTS.indexOf(t) % 2] : t; };

const draped = new WeakSet<THREE.BufferGeometry>(), dv = new THREE.Vector3(), dm = new THREE.Matrix4();
/** Hair files are tied to the head alone, so a tilted head would swing long hair through the chest. Hair below the neck joint follows the upper back instead. */
function drape(g: THREE.BufferGeometry, names: string[], inv: THREE.Matrix4[]) {
  if (draped.has(g)) return; draped.add(g); const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, p = g.attributes.position, hd = names.indexOf('Head'), nk = names.indexOf('neck_01'), sp = names.indexOf('spine_03'); if (hd < 0 || nk < 0 || sp < 0) return;
  const y = (i: number) => dv.setFromMatrixPosition(dm.copy(inv[i]).invert()).y, y1 = (y(nk) + y(hd)) / 2, y0 = y(nk) - (y(hd) - y(nk)) * .5; // the inverse bind matrices share the mesh's own packed space
  for (let i = 0; i < p.count; i++) { const t = THREE.MathUtils.smoothstep(y1 - p.getY(i), 0, y1 - y0); si.setXYZW(i, hd, sp, 0, 0); sw.setXYZW(i, 1 - t, t, 0, 0); } si.needsUpdate = sw.needsUpdate = true;
}
/** The short cuts were fitted to a narrower skull. */
const WIDE = new THREE.Matrix4().makeTranslation(0, .1, .01).multiply(new THREE.Matrix4().makeScale(1.07, 1.07, 1.07)).multiply(new THREE.Matrix4().makeTranslation(0, -.1, -.01)), wideG = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const widened = (g: THREE.BufferGeometry) => { let w = wideG.get(g); if (!w) { w = new THREE.BufferGeometry(); for (const k in g.attributes) w.setAttribute(k, g.attributes[k]); w.setIndex(g.index); w.name = g.name; wideG.set(g, w); } return w; };
/** Soft dark spot under the feet. The sun's shadow map is too coarse for ankles, which made people look like they hover. */
let spotM: THREE.Mesh | undefined; function spot() { if (!spotM) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, '#000a'); g.addColorStop(.5, '#0005'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); spotM = new THREE.Mesh(new THREE.PlaneGeometry(.62, .56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); spotM.renderOrder = 2; } const m = spotM.clone(); m.position.set(0, .025, .04); return m; }
const STAND = /^(Idle|Walk|Jog|Sprint|Dance|Emote)/;
/** Clips that carry someone over the ground. */
export const GAIT = new Set(['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']);
export class Person {
  private spot = spot();
  /** Shows the contact shadow. Callers that know better than the animation, such as jumps and rides, set it every frame. */
  stands(on: boolean) { this.spot.visible = on && this.lod === 0; }
  root = new THREE.Group(); mixer!: THREE.AnimationMixer; bones: Record<string, THREE.Bone> = {}; private hi: THREE.Object3D[] = []; private lo: THREE.Object3D[] = []; private act = new Map<string, THREE.AnimationAction>(); cur = ''; rate = 1; private over?: { n: string; until: number }; private share = new Map<string, number>(); private fade = .2; lod = -1; skel!: THREE.Skeleton; look!: Look; t = 0; inner!: THREE.Object3D;
  static async make(look: Look): Promise<Person> { const p = new Person(); small(p.root, 1.2); await p.dress(look); return p; }
  async dress(put: Look) {
    const look = (put.wear ?? 0) & 8 && !((put.wear ?? 0) & 1) ? { ...put, outfit: put.shape[0] === 'm' ? 8 : 4, tint: '#e3b93a' } : put; // the gold hoodie is the sweater mesh in gold, with a hood added (suit.ts)
    const set = manifest.shapes[look.shape], o = set[look.outfit % set.length], hs = manifest.hair[look.shape], bald = look.hair < 0, hr = hs[Math.max(0, look.hair) % hs.length], male = look.shape[0] === 'm', skins = manifest.skins[male ? 'm' : 'f'], skin = skins[look.skin % skins.length];
    const [bg, hg] = await Promise.all([glb(o.glb), glb(hr.glb)]); const prev = this.cur; for (const f of this.off.splice(0)) f(); this.cut(null); this.covered = this.armor = false; this.root.clear(); this.hi = []; this.lo = []; this.act.clear(); this.share.clear(); this.look = put; this.over = undefined;
    const b = skClone(bg), h = skClone(hg); let sk!: THREE.Skeleton, bind!: THREE.Matrix4; b.traverse(q => { if ((q as THREE.Bone).isBone) this.bones[q.name] = q as THREE.Bone; });
    const take = (q: THREE.SkinnedMesh, hair: boolean) => {
      const nm = (q.name || q.parent?.name || '').replace(/_\d+$/, ''), low = nm.endsWith('_lod'), r = nm.replace('_lod', ''), pt = o.parts.find(e => e.r === r); q.material = hair ? pmat('hair', hr.f, hr.a, hairOf(look, hr.name)) : r === 'body' ? pmat('body', skin, 0) : pmat(r, pt?.f, pt?.a, r === 'cloth0' ? look.tint : r === 'brow' ? '#2a1e18' : undefined, look.pant);
      if (r.startsWith('cloth')) dyeOf(q.geometry, pt?.f); if (r === 'body') underOf(q); q.castShadow = !['eyes', 'brow'].includes(r); q.receiveShadow = true; q.frustumCulled = false; (low ? this.lo : this.hi).push(q);
    };
    b.traverse(q => { const m = q as THREE.SkinnedMesh; if (m.isSkinnedMesh) { sk = m.skeleton; bind = m.bindMatrix; take(m, false); } });
    if (!bald) { const hm: THREE.SkinnedMesh[] = []; h.traverse(q => { if ((q as THREE.SkinnedMesh).isSkinnedMesh) hm.push(q as THREE.SkinnedMesh); }); const wide = !male && hr.glb[0] === 'm'; for (const m of hm) { const names = m.skeleton.bones.map(e => e.name); let inv = m.skeleton.boneInverses; drape(m.geometry, names, inv); if (wide) { const hd = names.indexOf('Head'), B = inv[hd].clone().invert(); m.geometry = widened(m.geometry); inv = inv.map(e => e.clone().multiply(B).multiply(WIDE).multiply(inv[hd])); } take(m, true); m.userData.hair = true; const own = names.map(n => this.bones[n]); m.bind((m.name || m.parent?.name || '').includes('_lod') ? new THREE.Skeleton(own, inv) : flow(m, own, inv), m.bindMatrix); b.add(m); } }
    this.skel = sk; void bind; this.inner = b; const s = look.h ?? 1; b.scale.setScalar(s); this.root.add(b, this.spot); this.mixer = new THREE.AnimationMixer(b); this.lod = -1; this.setLod(0); this.cur = ''; const ct = readCut(look.cut); if (ct) this.cut(ct); this.put(look.wear ?? 0); this.cur = ''; this.play(prev || 'Idle_Loop', 0);
  }
  private off: (() => void)[] = []; private covered = false; /** Their haircut, once the hair has been cut. */ cutter?: Cutter;
  /** Cuts the hair with a map of the scalp. Null puts the hair back as it grew. */
  cut(m: Cut | null) { if (!m) { this.cutter?.free(); this.cutter = undefined; } else if (this.cutter) this.cutter.set(m); else if (this.look.hair >= 0) this.cutter = new Cutter(this, m); }
  /** Puts on what the bits of Look.wear say: 1 husky suit, 2 duck hat, 4 foam finger, 8 hoodie. The suit covers everything, hat included. */
  private put(w: number) { if (!(w & 15)) return; if (w & 1) { this.off.push(wear(this, 'husky')); this.covered = true; } else { if (w & 8) this.off.push(wear(this, 'hoodie')); if (w & 2) this.off.push(wear(this, 'duck')); } if (w & 4) this.off.push(wear(this, 'finger')); for (const m of [...this.hi, ...this.lo]) if (this.covered) m.visible = false; }
  /** The loose fur of a mascot suit, left out when they are far away. */ fuzz?: THREE.Object3D;
  private armor = false;
  /** Puts the flying suit on over everything, or takes it off and gives the clothes back. */
  suit(on: boolean) { if (on === this.armor) return; this.armor = on; for (const f of this.off.splice(0)) f(); this.covered = on; if (on) this.off.push(wear(this, 'rocket')); const l = this.lod; this.lod = -1; this.setLod(Math.max(0, l)); if (!on) this.put(this.look.wear ?? 0); }
  /** Adds or takes away parts of one detail level. */
  part(low: boolean, m: THREE.Object3D, out = false) { const L = low ? this.lo : this.hi; if (!out) L.push(m); else if (L.includes(m)) L.splice(L.indexOf(m), 1); }
  /** Skinned parts of one detail level, hair included. */
  meshes(low: boolean) { return (low && this.lo.length ? this.lo : this.hi) as THREE.SkinnedMesh[]; }
  /** Recolours the main garment without rebuilding the character. */
  tint(c: string, pant = this.look.pant) { const o = manifest.shapes[this.look.shape][this.look.outfit % manifest.shapes[this.look.shape].length], pt = o.parts.find(e => e.r === 'cloth0'); if (!pt || this.look.tint === c && this.look.pant === pant) return; this.look = { ...this.look, tint: c, pant }; const m = pmat('cloth0', pt.f, pt.a, c, pant), p1 = o.parts.find(e => e.r === 'cloth1'); for (const q of [...this.hi, ...this.lo] as THREE.Mesh[]) { const n = q.name || q.parent?.name || ''; if (/^cloth0/.test(n)) q.material = m; else if (p1 && /^cloth1/.test(n)) q.material = pmat('cloth1', p1.f, p1.a, undefined, pant); } }
  setLod(l: number) { if (l === this.lod) return; this.lod = l; if (this.fuzz) this.fuzz.visible = l === 0; const low = l > 0 && this.lo.length > 0; this.hi.forEach(m => m.visible = !low && !this.covered); this.lo.forEach(m => { const face = /^(eyes|brow)/.test(m.name); m.visible = low && !this.covered && !(face && l > 1); m.castShadow = l < 2 && !face && !m.name.startsWith('shoes'); }); this.stands(STAND.test(this.cur)); }
  private action(n: string) { let a = this.act.get(n); if (!a) { const c = clips.get(n) ?? clips.get('Idle_Loop')!; a = this.mixer.clipAction(c); this.act.set(n, a); } return a; }
  /** Starts a looping clip, or lets it run on if it is still fading out. */
  private begin(n: string, speed: number) { const a = this.action(n); if (!this.share.get(n)) a.reset(); a.enabled = true; a.paused = false; a.setLoop(THREE.LoopRepeat, Infinity); a.timeScale = speed; }
  /** Moves the body towards the clip it should be playing. The shares always add up to 1, however quickly clips follow each other, so nothing jumps and no bone falls back to the T-pose. */
  private mix(k: number) {
    const W = this.share, n = this.over?.n ?? this.cur; if (!n) return; const w = W.get(n) ?? 0; let rest = 0; for (const [q, v] of W) if (q !== n) rest += v; const t = rest > 0 ? Math.min(1, w + k) : 1;
    for (const [q, v] of W) { if (q === n) continue; const u = v * (1 - t) / rest, a = this.act.get(q)!; if (u < .002) { a.stop(); W.delete(q); } else { W.set(q, u); a.setEffectiveWeight(u); } }
    W.set(n, t); const a = this.action(n); a.enabled = true; a.setEffectiveWeight(t); if (!a.isScheduled()) a.play();
  }
  /** Cross-fades the looping base animation. */
  play(n: string, fade = .22, speed = 1) {
    if (this.pin > 0) return;
    this.rate = speed; this.seat = n.startsWith('Sitting'); if (!fade) this.grow(9); if (this.cur === n) { if (!this.over) this.action(n).timeScale = speed; return; }
    const o = this.cur, go = GAIT.has(o) && GAIT.has(n) ? this.phase : -1, a = this.action(n); this.cur = n; this.stands(STAND.test(n)); if (this.over) { a.timeScale = speed; return; }
    this.begin(n, speed); if (go >= 0) a.time = go * a.getClip().duration; this.fade = fade; if (!fade) this.mix(1); // a walk that turns into a run keeps the foot it is on
  }
  private seat = false;
  /** Seats and table tops have one height, so people take the standard size while they sit. */
  private grow(dt: number) { const h = this.look.h ?? 1, g = this.seat ? Math.min(1.02, Math.max(.98, h)) : h, s = this.inner.scale.x; if (Math.abs(s - g) > 1e-4) this.inner.scale.setScalar(s + (g - s) * Math.min(1, dt * 7)); }
  /** Holds the base animation at a share of its length, for bodies that follow something else. rate is what others online are told about its speed. */
  scrub(n: string, p: number, rate = 1) { if (this.over) { this.over = undefined; this.begin(this.cur, 0); } this.pin = 0; this.play(n, .16, 0); this.pin = 2; const a = this.action(n); a.time = p * a.getClip().duration; this.mixer.update(0); this.rate = rate; }
  /** Updates during which nothing else may change the base animation, because something scrubs it. */ private pin = 0;
  /** How far through its base animation the body is, 0 to 1. */
  get phase() { const a = this.act.get(this.cur); return a ? a.time / a.getClip().duration % 1 : 0; }
  /** Plays a clip once over the base loop, then returns to it. */
  once(n: string, dur?: number, speed = 1, hold = false) { const c = clips.get(n); if (!c) return 0; const a = this.action(n); a.reset(); a.setLoop(dur ? THREE.LoopRepeat : THREE.LoopOnce, dur ? Infinity : 1); a.clampWhenFinished = true; a.timeScale = speed; this.fade = .15; const d = dur ?? c.duration / speed; this.over = { n, until: hold ? Infinity : this.t + d - .18 }; return d; }
  release() { if (this.over) this.over.until = 0; }
  get busy() { return !!this.over; }
  update(dt: number) { this.t += dt; if (this.pin > 0) this.pin--; this.grow(dt); if (this.over && this.t >= this.over.until) { const same = this.over.n === this.cur; this.over = undefined; this.fade = .2; if (same) this.share.delete(this.cur); this.begin(this.cur, this.rate); } this.mix(dt / Math.max(.001, this.fade)); this.mixer.update(dt); }
  dispose() { gone(this.root); this.root.traverse(o => (o as THREE.SkinnedMesh).skeleton?.dispose()); /* hair and clothes have skeletons of their own */ this.cut(null); this.root.removeFromParent(); this.mixer.stopAllAction(); this.skel.dispose(); }
}
let seed = 1; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
/** Styles that hide the face are rare or left out. */
const HAIR_W: Record<string, number> = { bob01: 0, bob02: .5, short03: 0, long01: 3, ponytail01: 3, braid01: 1.6, afro01: 1.2, short01: 3, short02: 2.2, short04: 3 };
function pickHair(shape: string, r: number) { const L = manifest.hair[shape].slice(0, OWN[shape]), w = L.map(h => HAIR_W[h.name] ?? 1); let t = r * w.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((t -= w[i]) < 0) return i; return 0; }
/** Deterministic varied look for a crowd member. */
export function randomLook(s: number, formal = false): Look {
  seed = (s * 2654435761) >>> 1 || 1; rnd(); rnd(); const m = rnd() < .5, shape = (m ? 'm' : 'f') + (rnd() < .5 ? 0 : 1), set = manifest.shapes[shape]; let outfit = (rnd() * set.length) | 0; const f = set.findIndex(o => /suit|formal|elegant|business/i.test(o.name)); if (formal && f >= 0) outfit = f; else if (outfit === f && rnd() < .8) outfit = 0;
  const skin = (rnd() * 6) | 0, T = ['#ffffff', '#ffffff', '#e8e0ff', '#ffe9c9', '#cfd8e0', '#d8c9ff', '#c9e0cf', '#ffd5cc', '#b7bdc7', '#b79ae8']; return { shape, outfit, hair: pickHair(shape, rnd()), skin, tint: T[(rnd() * T.length) | 0], pant: PANTS[(rnd() * PANTS.length) | 0], hairTint: HAIR_TINTS[skin === 1 || skin === 5 || skin === 2 ? (rnd() * 2) | 0 : (rnd() * 6.2) | 0], h: (m ? 1 : .96) * (.95 + rnd() * .09) };
}
