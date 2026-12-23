/** The Costco Club hot dog drop. The Costco Club at UW table on the Quad is empty, until the club arrives in a whole warehouse held up by jet engines.
 * Six members on the roof throw hot dogs down; everyone on the team catches what they can before the geese, the dogs, the other students and two giants get them.
 * Costco Club at University of Washington is a real UW student club; its wordmark on the table is the club's own (see NOTICE.md). The members on the roof are invented. The warehouse is a parody of a Costco store with signs drawn in code; Costco Wholesale is not involved.
 * The rules, and which hot dog went to whom, live in server/mission.js. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, angDiff, clamp } from '../core/ctx';
import { Person, randomLook, type Look } from '../npc/chars';
import { Kit, KM } from '../world/kit';
import { U } from '../world/materials';
import { belly, cart, fitText, hotdog, hvac, island, turbofans, type Part } from './costcoArt';
import { CC_INTRO_MS, CC_OUTRO_MS, DOG_PAY, FALL_MS, GRAB, HOVER, RUN_MS, STALL, hotdogs, type CostcoState, type Hotdog } from '../../server/mission.js';
import type { Prompt } from '../game/game';
import { gooseMaker, type GooseBody } from '../npc/geese';
import { DogBody } from '../pals/dog';
import { Colossus } from '../titan/colossi';
import { bang, div, ease, part, type Dust, type Pins, type Stage } from './kit';
import type { SideMissions } from './missions';

const V = THREE.Vector3, IN = CC_INTRO_MS / 1000, OUT = CC_OUTRO_MS / 1000, FALL = FALL_MS / 1000, RUN = RUN_MS / 1000;
/** The warehouse: width, depth and wall height, in metres. Its floor hangs HOVER.y above the Quad. */
const W = 104, D = 76, H = 15;
/** The table faces the middle of the Quad. */
const FACE = Math.atan2(HOVER.x - STALL.x, HOVER.z - STALL.z), F = new V(Math.sin(FACE), 0, Math.cos(FACE)), SIDE = new V(F.z, 0, -F.x);
const PREZ = 'Club President', TREAS = 'Treasurer', DOGS = 'Hot Dog Officer', YOU = 'You';
/** The floating island the warehouse flies on, built in costcoArt.ts: half-widths of its lawn, and how far its rock hangs below it. The warehouse and its lot fit inside the lawn. */
const RX = 90, RZ = 82, DEEP = 34;
/** The twelve turbofans under the rock, in the island's own frame: x, the height of the intake lip (just under the rock), z. */
const JETS: [number, number, number][] = []; for (let i = 0; i < 12; i++) { const ring = i < 8, a = (ring ? i / 8 : (i - 8) / 4 + .125) * Math.PI * 2, r = ring ? .46 : .2, x = Math.cos(a) * RX * r, z = Math.sin(a) * RZ * r; JETS.push([x, Math.min(...[-1, 0, 1].map(d => -belly(r + d * 9 / RX, DEEP))) - 4, z]); }
/** Turbofan scale: a fan about 9 m across. */
const JS = 2.4;
const rockAt = (x: number, z: number) => -belly(Math.hypot(x / RX, z / RZ), DEEP);
/** How far below the intake lip a turbofan's nozzle is. */
const NOZZLE = 7.7 * JS;
const MUSTARD: [number, number, number] = [1, .78, .1], SMOKE: [number, number, number] = [.42, .4, .38], FLAME: [number, number, number] = [1, .55, .18];
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const LOST: Record<string, string> = { '#goose': 'geese', '#dog': 'dogs', '#npc': 'other students', '#giant': 'the giants' };

/** Many copies of one model: an InstancedMesh per material, all sharing one list of matrices, so it is driven like one InstancedMesh. Empty until the model arrives. */
class Many {
  readonly group = new THREE.Group(); readonly mats: THREE.InstancedBufferAttribute; private n = 0; private meshes: THREE.InstancedMesh[] = [];
  constructor(readonly max: number) { this.mats = new THREE.InstancedBufferAttribute(new Float32Array(max * 16), 16); this.mats.setUsage(THREE.DynamicDrawUsage); }
  fill(parts: Part[], fix: (g: THREE.BufferGeometry) => void = () => {}, shadow = true) { for (const q of parts) { const g = q.g.clone(); fix(g); const i = new THREE.InstancedMesh(g, q.m, this.max); i.instanceMatrix = this.mats; i.count = this.n; i.frustumCulled = false; i.castShadow = shadow; i.receiveShadow = true; this.meshes.push(i); this.group.add(i); } }
  get count() { return this.n; } set count(c: number) { this.n = c; for (const i of this.meshes) i.count = c; }
  setMatrixAt(i: number, m: THREE.Matrix4) { m.toArray(this.mats.array, i * 16); }
  dirty() { this.mats.needsUpdate = true; }
}
/** A photo texture from public/assets/tex, repeating. */
const tl = new THREE.TextureLoader(), tex = (n: string, c = true) => { const t = tl.load(`assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (c) t.colorSpace = THREE.SRGBColorSpace; return t; };
/** Kit geometry painted with a real photo texture and its normal map, projected from three sides in the mesh's own space (so nothing swims while the warehouse flies). Vertex colour tints it; s is repeats per metre. */
function triMat(n: string, s: number) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true }), u = { uM: { value: tex(n) }, uN: { value: tex(n + '_n', false) }, uS: { value: s }, uNM: { value: new THREE.Matrix3() } };
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, u, { uNight: U.uNight });
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aK;varying vec3 vK,vOP,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;vOP=position;vON=normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vK,vOP,vON;uniform sampler2D uM,uN;uniform float uS,uNight;uniform mat3 uNM;')
      .replace('#include <color_fragment>', 'vec3 on=normalize(vON),tw=pow(abs(on),vec3(4.));tw/=tw.x+tw.y+tw.z;vec3 tp=vOP*uS;diffuseColor.rgb*=vColor.rgb*1.9*(texture2D(uM,tp.zy).rgb*tw.x+texture2D(uM,tp.xz).rgb*tw.y+texture2D(uM,tp.xy).rgb*tw.z);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vK.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vK.y;')
      .replace('#include <normal_fragment_maps>', 'vec3 nx=texture2D(uN,tp.zy).xyz*2.-1.,ny=texture2D(uN,tp.xz).xyz*2.-1.,nz=texture2D(uN,tp.xy).xyz*2.-1.;nx=vec3(nx.xy+on.zy,abs(nx.z)*on.x).zyx;ny=vec3(ny.xy+on.xz,abs(ny.z)*on.y).xzy;nz=vec3(nz.xy+on.xy,abs(nz.z)*on.z);normal=normalize(uNM*normalize(nx*tw.x+ny*tw.y+nz*tw.z));if(!gl_FrontFacing)normal=-normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*(vK.z>0.?vK.z*uNight:-vK.z);');
  }; m.customProgramCacheKey = () => 'cctri'; return { m, u };
}
type Thief = { kind: 'goose' | 'dog' | 'npc'; h: Hotdog; from: THREE.Vector3; won: boolean };

export class Costco {
  private booth = new THREE.Group(); private at = new V(); private mark = bang(); private ship = new THREE.Group(); private flames!: THREE.Mesh; private fl = { t: { value: 0 }, k: { value: 1 } };
  private hot = new Many(64); private piles = new Many(6 * 12); private carts = new Many(9); private hvac = new Many(10); private tri: { u: { uNM: { value: THREE.Matrix3 } } }[] = []; private built: Promise<void> | null = null; private dogs: Hotdog[] = []; private seed = -1; private crew: Person[] = []; private geese: GooseBody[] = []; private pups: DogBody[] = []; private kids: Person[] = []; private giants: Colossus[] = [];
  private hud = div('ttn'); private stat = div('ttnstat'); private tip = div('ttntip'); private card = div('ccend'); private loaded: Promise<void> | null = null; private ask = new Map<number, number>(); private paid = 0; private shake = 0; private puff = 0; private step = [0, 0]; private seen = new Set<number>(); private earned = 0; private first = false; private safe = new V();
  constructor(private M: SideMissions, private st: Stage, private smoke: Dust, private fire: Dust, private pins: Pins) {
    this.hud.append(div('ttnobj', 'Catch the Costco hot dogs'), this.stat); const ui = document.querySelector('#ui')!; ui.append(this.hud, this.tip, this.card); this.hud.hidden = this.tip.hidden = this.card.hidden = true;
    st.pitch.set(PREZ, 1.3); st.pitch.set(TREAS, .95); st.pitch.set(DOGS, 1.25); st.pitch.set(YOU, 1);
  }
  init() {
    const y = G.world.T.at(STALL.x, STALL.z); this.at.set(STALL.x, y, STALL.z); const logo = new THREE.TextureLoader().load('assets/tex/costco_club_logo.webp'); logo.colorSpace = THREE.SRGBColorSpace;
    // the club's table: a folding table, a banner with their wordmark, a cooler, a sign that nobody is here
    const k = new Kit(), steel = { c: '#7d8288', g: .4, m: .7 }; k.box(1.8, .04, .75, { p: [0, .74, 0], c: '#f1efe9', g: .6 }); for (const s of [-1, 1]) for (const e of [-1, 1]) k.cyl(.02, .02, .74, { p: [s * .82, .37, e * .3], ...steel }, 8); k.box(1.82, .5, .02, { p: [0, .48, .37], c: '#c8102e', g: .8 });
    for (const s of [-1, 1]) { k.cyl(.025, .025, 3.15, { p: [s * 1.12, 1.575, -1.45], ...steel }, 8); k.cyl(.16, .2, .05, { p: [s * 1.12, .025, -1.45], ...steel }, 10); } k.rbox(.55, .4, .36, .04, { p: [1.25, .2, .1], c: '#1f5fbf', g: .6 }); k.box(.56, .05, .37, { p: [1.25, .42, .1], c: '#f1efe9', g: .6 });
    const m = new THREE.Mesh(k.geo(), KM); m.castShadow = m.receiveShadow = true; this.booth.add(m);
    const sign = (w: number, h: number, draw: (x: CanvasRenderingContext2D, W: number, H: number) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const bt = sign(1024, 512, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8102e'; x.fillRect(0, h - 44, w, 44); x.fillStyle = '#1f5fbf'; x.fillRect(0, h - 58, w, 14); x.fillStyle = '#222'; x.textAlign = 'left'; x.font = '800 58px system-ui'; fitText(x, 'Budgeting,', 500, 170, 500); fitText(x, 'Funning,', 500, 240, 500); fitText(x, 'Costcoing!', 500, 310, 500); x.font = '600 32px system-ui'; x.fillStyle = '#4b2e83'; fitText(x, 'Open to all Costco enthusiasts at UW', 500, 390, 500); });
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), new THREE.MeshStandardMaterial({ map: bt, roughness: .8 })); ban.position.set(0, 2.55, -1.47); this.booth.add(ban); const back = new THREE.Mesh(ban.geometry, new THREE.MeshStandardMaterial({ color: '#8f0b20', roughness: .85 })); back.position.set(0, 2.55, -1.475); back.rotation.y = Math.PI; this.booth.add(back);
    const crest = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), new THREE.MeshStandardMaterial({ map: logo, roughness: .7 })); crest.position.set(-.55, 2.55, -1.455); this.booth.add(crest); const c2 = crest.clone(); c2.position.set(0, .5, .385); c2.scale.setScalar(.42); this.booth.add(c2);
    const away = new THREE.Mesh(new THREE.PlaneGeometry(.42, .3), new THREE.MeshStandardMaterial({ map: sign(256, 180, (x, w, h) => { x.fillStyle = '#fffbe6'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8102e'; x.font = '900 40px system-ui'; x.textAlign = 'center'; fitText(x, 'BACK IN', w / 2, 62, w - 20); fitText(x, '5 MIN', w / 2, 108, w - 20); x.font = '600 22px system-ui'; x.fillStyle = '#333'; fitText(x, 'getting supplies', w / 2, 150, w - 20); }), roughness: .9 })); away.position.set(.35, .9, .05); away.rotation.x = -.35; this.booth.add(away);
    this.booth.position.copy(this.at); this.booth.rotation.y = FACE; G.scene.add(this.booth); const q = Math.sin(FACE / 2), w = Math.cos(FACE / 2); G.phys.createCollider(G.R.ColliderDesc.cuboid(.92, .4, .4).setTranslation(this.at.x, y + .4, this.at.z).setRotation({ x: 0, y: q, z: 0, w }));
    this.warehouse(logo); G.scene.add(this.hot.group); this.ship.add(this.piles.group, this.carts.group, this.hvac.group);
  }
  /** A whole warehouse store on a flying island, done like a real Costco: pale ribbed wall panels over a darker base, thin red and blue stripes under the parapet, a tall entrance portal with the big red and blue sign (drawn here, not the company's artwork), a tire center with roll-up bays, a gravel roof with its units and skylights, a slab of parking lot with carts, all on a rock held up by twelve turbofans. The walls are built here; the models arrive in build(). */
  private warehouse(logo: THREE.Texture) {
    const wall = '#d9d6cf', base = '#8f8c86', red = '#c8102e', blue = '#1f4fa8', c = new Kit(), r = new Kit(), a = new Kit(), k = new Kit(), EX = -28;
    // walls: pale ribbed metal panels over a darker block base, with a cap along the parapet
    c.box(W, H, D, { p: [0, H / 2, 0], c: wall, g: .8 }); c.box(W + .2, 2.4, D + .2, { p: [0, 1.2, 0], c: base, g: .95 });
    for (let x = -W / 2 + .45; x < W / 2; x += .9) for (const s of [-1, 1]) c.box(.22, H - 2.6, .14, { p: [x, 2.4 + (H - 2.6) / 2, s * (D / 2 + .07)], c: wall, g: .7, m: .2 });
    for (let z = -D / 2 + .45; z < D / 2; z += .9) for (const s of [-1, 1]) c.box(.14, H - 2.6, .22, { p: [s * (W / 2 + .07), 2.4 + (H - 2.6) / 2, z], c: wall, g: .7, m: .2 });
    for (const s of [-1, 1]) { c.box(W + .8, .9, .4, { p: [0, H + .45, s * (D / 2 + .2)], c: '#c9c5bd', g: .9 }); c.box(.4, .9, D + .8, { p: [s * (W / 2 + .2), H + .45, 0], c: '#c9c5bd', g: .9 }); }
    // thin red and blue stripes under the parapet, all the way round
    for (const [y, col] of [[H - 1.1, red], [H - 1.7, blue]] as [number, string][]) c.box(W + .5, .35, D + .5, { p: [0, y, 0], c: col, g: .5 });
    // the entrance portal: a tall box out in front of the wall, the sign on it, a canopy and the glass vestibule under it
    c.box(24, H + 6, 4, { p: [EX, (H + 6) / 2, D / 2 + 2], c: '#cfcbc3', g: .85 }); c.box(24.4, .6, 4.4, { p: [EX, H + 6.3, D / 2 + 2], c: '#bdb9b1', g: .9 });
    c.box(36, .8, 9, { p: [EX, 6.6, D / 2 + 4.5], c: '#cfcbc3', g: .85 }); c.box(36.2, .3, 9.2, { p: [EX, 6.1, D / 2 + 4.6], c: red, g: .5 }); for (const s of [-1, 1]) c.box(.7, 6.2, .7, { p: [EX + s * 17.4, 3.1, D / 2 + 8.6], c: base, g: .9 });
    // the tire center on the far end of the front: bays with roll-up doors and their frames
    for (let i = 0; i < 5; i++) { const x = 22 + i * 6; c.box(.5, 5.6, .5, { p: [x - 2.75, 2.8, D / 2 + .25], c: base, g: .9 }); }
    // the slab of parking lot it brought along: concrete edge, asphalt top, painted bays
    c.box(W + 20, 1.2, D + 18, { p: [0, -.6, 5], c: '#bdb6aa', g: .95 }); a.box(W + 19.6, .06, D + 17.6, { p: [0, .03, 5], c: '#cfcfcf', g: .9 }); for (let x = -W / 2 + 2; x < W / 2 - 2; x += 3.2) if (Math.abs(x) > 14) k.box(.14, .02, 5, { p: [x, .07, D / 2 + 9.5], c: '#e8e4d8', g: .7 });
    r.box(W - 1, .2, D - 1, { p: [0, H + .1, 0], c: '#d6d2cc', g: .95 });
    // skylights and glass doors and the steel loading doors
    for (let i = 0; i < 18; i++) k.box(3.2, .35, 1.8, { p: [-W / 2 + 8 + (i % 9) * 11, H + .3, (i < 9 ? -4 : 4)], c: '#a8cfe0', g: .08, m: .3 });
    for (const x of [-12, -4, 4, 12]) k.box(7, 5, .2, { p: [EX + x, 2.5, D / 2 + 4.05], c: '#24313a', g: .06, m: .6 }); for (const x of [-16, 16]) k.box(1, 5.8, .3, { p: [EX + x, 2.9, D / 2 + 4.1], c: '#5b5f63', g: .4, m: .6 });
    const add = (kit: Kit, mat: THREE.Material) => { const m = new THREE.Mesh(kit.geo(), mat); m.castShadow = m.receiveShadow = true; this.ship.add(m); return m; };
    for (const [kit, n, sc] of [[c, 'stucco', .3], [r, 'gravelroof', .3], [a, 'asphalt', .2]] as [Kit, string, number][]) { const t = triMat(n, sc), m = add(kit, t.m); this.tri.push(t); m.onBeforeRender = (_r, _s, cam) => t.u.uNM.value.getNormalMatrix(m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld)); }
    add(k, KM); const steel = new Kit(); for (let i = 0; i < 4; i++) { const x = 25 + i * 6; steel.box(4.8, 4.8, .2, { p: [x, 2.4, D / 2 + .1], c: '#c4c7ca', g: .45, m: .7 }); for (let j = 0; j < 12; j++) steel.box(4.8, .05, .26, { p: [x, .2 + j * .4, D / 2 + .1], c: '#9aa0a5', g: .4, m: .7 }); } for (let i = 0; i < 4; i++) steel.box(3, 4.5, .2, { p: [-W / 2 + 10 + i * 8, 2.25, -D / 2 - .1], c: '#8d9298', g: .45, m: .7 }); { const t = triMat('metal', .4), m = add(steel, t.m); m.onBeforeRender = (_r, _s, cam) => t.u.uNM.value.getNormalMatrix(m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld)); }
    // signs, drawn here: the big red and blue warehouse sign on the portal and on the back wall, the tire center, and the small service signs by the door
    const sign = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d')!; draw(x); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const big = sign(2048, 900, x => { x.clearRect(0, 0, 2048, 900); x.save(); x.translate(1024, 470); x.transform(1, 0, -.12, 1, 0, 0); x.fillStyle = '#e31837'; x.font = "900 400px 'Arial Black','Helvetica Neue',Arial,sans-serif"; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 22; fitText(x, 'COSTCO', 0, 0, 1640, true); x.restore();
      x.fillStyle = '#005daa'; x.fillRect(150, 540, 1748, 46); x.fillStyle = '#e31837'; x.fillRect(150, 596, 1748, 18); x.fillStyle = '#005daa'; x.font = "800 220px 'Arial Black',Arial,sans-serif"; x.textAlign = 'center'; fitText(x, 'WHOLESALE', 1024, 840, 1700); });
    const tire = sign(1024, 160, x => { x.clearRect(0, 0, 1024, 160); x.fillStyle = '#e31837'; x.font = "900 120px 'Arial Black',Arial,sans-serif"; x.textAlign = 'center'; fitText(x, 'TIRE CENTER', 512, 128, 980); });
    const svc = sign(1024, 128, x => { x.clearRect(0, 0, 1024, 128); x.fillStyle = '#1f2a3a'; x.font = "700 50px Arial,sans-serif"; x.textAlign = 'center'; fitText(x, 'Pharmacy  ·  Optical  ·  Hearing Aids  ·  Food Court', 512, 88, 980); });
    const plane = (t: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .25 })); m.position.set(x, y, z); m.rotation.y = ry; this.ship.add(m); };
    plane(big, 21, 9.2, EX, H - .4, D / 2 + 4.06); plane(big, 30, 13, 10, H / 2 + 1, -D / 2 - .2, Math.PI); plane(big, 22, 9.6, W / 2 + .2, H / 2 + 1, 0, Math.PI / 2);
    plane(tire, 22, 3.4, 34, 7.8, D / 2 + .16); plane(svc, 30, 3.75, EX, 8.2, D / 2 + 9.06); void logo;
    this.ship.visible = false; G.scene.add(this.ship);
  }
  /** The rock under it all, the turbofans hung from it, their flames, roof units, carts and hot dogs. All built in costcoArt.ts. */
  private build() {
    if (this.built) return this.built; this.built = Promise.resolve();
    const isl = island(RX, RZ, DEEP), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; this.ship.add(o); return o; };
    for (const [g, n, sc] of [[isl.rock, 'stone', .07], [isl.soil, 'dirt', .2], [isl.lawn, 'grass', .12]] as [THREE.BufferGeometry, string, number][]) { const t = triMat(n, sc), m = add(g, t.m); m.position.y = -1.2; m.onBeforeRender = (_r, _s, cam) => t.u.uNM.value.getNormalMatrix(m.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, m.matrixWorld)); }
    add(isl.roots, KM).position.y = -1.2;
    for (const q of turbofans(JETS, rockAt, JS)) add(q.g, q.m).position.y = -1.2;
    // jet flames: one draw, additive, flickering, with shock diamonds
    const geo = mergeGeometries(JETS.map(([x, y, z]) => new THREE.CylinderGeometry(1.25 * JS, .45 * JS, 22, 20, 1, true).translate(x, y - 1.2 - NOZZLE - 11, z)))!;
    this.flames = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: this.fl.t, k: this.fl.k },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}void main(){float y=clamp(1.-u.y,0.,1.);float a=n(vec2(u.x*9.,y*6.-t*30.))*.6+n(vec2(u.x*23.,y*14.-t*55.))*.4;float L=1.-smoothstep(0.,min(1.,.35+.6*k),y);float dia=pow(max(0.,cos(y*28.)),6.)*(1.-y)*1.4;vec3 c=mix(vec3(.45,.65,1.),vec3(1.,.55,.15),smoothstep(.05,.45,y));c=mix(c,vec3(1.,.95,.85),(1.-y)*(1.-y)*.6+dia*.5);gl_FragColor=vec4(c*(1.3+a+dia),L*(.45+.55*a+dia)*k);\n#include <colorspace_fragment>\n}' }));
    this.flames.frustumCulled = false; this.ship.add(this.flames);
    // roof units, carts in the lot (one on its side), hot dogs
    const ms = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V(), sc = new V();
    this.hvac.fill(hvac()); for (let i = 0; i < 10; i++) this.hvac.setMatrixAt(i, ms.compose(p.set(-W / 2 + 10 + (i % 5) * 20, H + .2, i < 5 ? -16 : 16), q.setFromEuler(e.set(0, i % 2 ? 0 : Math.PI, 0)), sc.setScalar(1))); this.hvac.count = 10; this.hvac.dirty();
    this.carts.fill(cart()); for (let i = 0; i < 9; i++) { const side = i === 4; this.carts.setMatrixAt(i, ms.compose(p.set(-50 + i * 12.5 + hash(i, 8) * 3, side ? .32 : .06, D / 2 + 4 + hash(i, 9) * 9), q.setFromEuler(e.set(0, hash(i, 10) * 6.28, side ? Math.PI / 2 : 0)), sc.setScalar(1))); } this.carts.count = 9; this.carts.dirty();
    const dog = hotdog(); this.hot.fill(dog); this.piles.fill(dog, undefined, false);
    return this.built;
  }
  get s(): CostcoState | null { return this.M.s.costco; }
  get inIt() { return this.M.mine === 'costco'; }
  get busy() { return this.st.live; }
  private get slot() { return Math.max(0, this.s?.team.findIndex(t => t.id === this.M.id) ?? 0); }
  /** People and animals are loaded the first time a drop happens near you. */
  private load() {
    return this.loaded ??= (async () => {
      const models = this.build();
      const looks: Partial<Look>[] = [{ shape: 'f0', tint: '#c8102e' }, { shape: 'm0', tint: '#1f5fbf' }, { shape: 'f1', tint: '#4b2e83' }, { shape: 'm1', tint: '#c8102e' }, { shape: 'm0', tint: '#e8c547' }, { shape: 'f0', tint: '#1f5fbf' }];
      const make = await gooseMaker(); this.geese = Array.from({ length: 5 }, () => { const b = make(); b.root.visible = false; G.scene.add(b.root); return b; });
      const [crew, kids, pups, giants] = await Promise.all([Promise.all(looks.map((o, i) => Person.make({ ...randomLook(300 + i), ...o }))), Promise.all([0, 1, 2, 3].map(i => Person.make(randomLook(700 + i * 13)))), Promise.all([0, 1, 2].map(() => DogBody.make())), Promise.all([0, 1].map(i => Colossus.make(i, 17)))]);
      for (const p of [...crew, ...kids]) { p.root.visible = false; p.root.rotation.order = 'YXZ'; G.scene.add(p.root); } for (const d of pups) { d.root.scale.setScalar(.75); d.root.visible = false; G.scene.add(d.root); } giants.forEach((g, i) => g.g.dress(i ? '#1f5fbf' : '#c8102e', '#1c2433'));
      this.crew = crew; this.kids = kids; this.pups = pups; this.giants = giants; await models;
    })();
  }

  prompts(L: Prompt[]) {
    const P = G.player; if (P.mode !== 'foot' || Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z) > 3.4 || this.M.mine) return; const s = this.s; if (s?.phase === 'win') return;
    L.push({ label: s ? 'Join the Costco hot dog drop' : 'Visit the Costco Club table', go: () => void this.talk(), d: -.8 });
  }
  private async talk() {
    if (this.M.mine) return; if (this.s) { this.M.join('costco'); return; } G.player.face(this.at.x, this.at.z); G.game.scene = true;
    const c = await G.ui.dialogue(G.s.stats.costco ? ['them|The sign says BACK IN 5 MIN again. The ground is shaking a little.'] : ['them|The Costco Club at UW table. Nobody is here.', 'them|A sign says: BACK IN 5 MIN. GETTING SUPPLIES.', 'them|Somewhere very far above the Quad, something is roaring.'], 'Costco Club at UW', ['Wait for them', 'Leave']); G.game.scene = false;
    if (c === 0) await this.M.start('costco');
  }

  // ---------------- the player's body during scenes
  private take() { const P = G.player; if (P.mode !== 'busy') { if (G.veh.cur) G.veh.leave(true); if (P.mode === 'sit') P.stand(); this.first = P.first; this.safe.copy(P.p); } P.first = false; P.mode = 'busy'; P.speed = 0; P.col.setEnabled(false); }
  private give() { const P = G.player; if (P.mode !== 'busy') return; const o = this.spot(this.slot); P.mode = 'foot'; P.col.setEnabled(true); P.first = this.first; P.person.root.visible = true; P.teleport(o.x, o.y + .05, o.z, FACE); P.cy = FACE + Math.PI; P.cp = .12; G.input.lock(); }
  /** Where the team stands in front of the table. */
  private spot(i: number) { const o = this.at.clone().addScaledVector(F, 2.6 + Math.floor(i / 5) * 1.2).addScaledVector(SIDE, ((i % 5) - 2) * 1.1); o.y = G.world.T.at(o.x, o.z); return o; }

  begin() { void this.load(); this.earned = 0; this.seen.clear(); G.snd.ui('mission'); }
  end() { this.hud.hidden = this.tip.hidden = this.card.hidden = true; if (this.st.live) { this.st.close(); } this.give(); }

  /** Seconds along: negative in the intro (counting up to 0 when the drop starts), then run time, and in the win phase RUN plus time since. */
  private clock(s: CostcoState) { const n = this.M.now; return s.phase === 'intro' ? -(s.runAt - n) / 1000 : s.phase === 'run' ? (n - s.runAt) / 1000 : RUN + (n - s.at) / 1000; }
  /** Where the warehouse floor is. */
  private shipAt(s: CostcoState | null, t: number, out: THREE.Vector3) {
    out.set(HOVER.x, G.world.T.at(HOVER.x, HOVER.z) + HOVER.y, HOVER.z); if (!s) return 0; const ti = t + IN; let thrust = 1;
    if (s.phase === 'intro') { const k = part(ti, 6.5, 15); out.y += 430 * Math.pow(1 - k, 2) - Math.sin(part(ti, 14.2, 17.5) * Math.PI) * 3.5 * (1 - part(ti, 14.2, 17.5)); thrust = ti < 6.5 ? 0 : k < 1 ? 1.5 : 1.1; }
    else if (s.phase === 'win') { const w = t - RUN; out.y += Math.max(0, w - 7) ** 2 * 7; thrust = w > 6 ? 1.7 : 1; } else out.y += Math.sin(G.t * .6) * .7;
    return thrust;
  }
  private roof(i: number, out: THREE.Vector3) { return out.set(-20 + i * 8, H + .2, D / 2 - 3).applyMatrix4(this.ship.matrixWorld); }

  update(dt: number) {
    const s = this.s, P = G.player, near = Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z) < 260 && !G.royale.on && !G.titan.on; this.booth.visible = near;
    this.mark.visible = near && !s && !this.M.mine; if (this.mark.visible) this.mark.position.set(this.at.x, this.at.y + 2.3 + Math.sin(G.t * 3) * .08, this.at.z);
    if (s && s.seed !== this.seed) { this.seed = s.seed; this.dogs = hotdogs(s.seed); this.ask.clear(); } const live = !!s && near; if (live) void this.load();
    const t = s ? this.clock(s) : -99, pos = new V(), thrust = this.shipAt(s, t, pos), shown = live && pos.y - P.p.y < 700 && !(s!.phase === 'win' && t - RUN > OUT + 2);
    this.ship.visible = shown; this.shake = Math.max(0, this.shake - dt * .9); G.snd.jets(shown ? thrust * clamp(1.15 - Math.hypot(pos.x - G.cam.position.x, pos.y - G.cam.position.y, pos.z - G.cam.position.z) / 500, 0, 1) : 0);
    if (shown) { this.ship.position.copy(pos); this.ship.rotation.set(Math.sin(G.t * .43) * .006, .12, Math.sin(G.t * .37) * .007); this.ship.updateMatrixWorld(true); this.fl.t.value = G.t; this.fl.k.value = thrust * (.9 + Math.sin(G.t * 31) * .05); this.exhaust(dt, thrust); }
    this.drawDogs(s, t, shown, dt);
    if (!this.loaded || !this.crew.length) return; this.drawCrew(s, t, shown, dt); this.drawThieves(s, t, live, dt); this.drawGiants(s, t, live, dt);
    if (!this.inIt || !s) { this.hud.hidden = this.tip.hidden = this.card.hidden = true; return; }
    if (s.phase === 'intro') { this.intro(t + IN, dt); }
    else if (s.phase === 'run') this.run(s, t, dt); else this.outro(s, t - RUN, dt);
  }
  /** Smoke under the jets, and sparks in the flames. */
  private exhaust(dt: number, k: number) {
    this.puff += dt * 40 * k; const v = new V(); while (this.puff > 1) { this.puff--; const [x, y, z] = JETS[Math.floor(Math.random() * JETS.length)]; v.set(x, y - 1.2 - NOZZLE - 4 - Math.random() * 8, z).applyMatrix4(this.ship.matrixWorld); const gy = G.world.T.at(v.x, v.z); if (v.y - gy < 30 && Math.random() < .6) this.smoke.add({ x: v.x, y: gy + 1, z: v.z, vx: (Math.random() - .5) * 18, vy: 1.5 + Math.random() * 3, vz: (Math.random() - .5) * 18, s: 4, e: 14, T: 3.5, c: SMOKE, a: .55, drag: 1.2 }); else this.smoke.add({ x: v.x, y: v.y, z: v.z, vx: (Math.random() - .5) * 3, vy: -14 - Math.random() * 8, vz: (Math.random() - .5) * 3, s: 3, e: 12, T: 3, c: SMOKE, a: .45, drag: .8 }); if (Math.random() < .5) this.fire.add({ x: v.x, y: v.y + 8, z: v.z, vx: (Math.random() - .5) * 2, vy: -20, vz: (Math.random() - .5) * 2, s: 1.4, e: .3, T: .6, c: FLAME }); }
  }

  // ---------------- hot dogs
  private from = new V(); private to = new V(); private edge = new V(); private thin = false;
  /** Where hot dog h is at time t (seconds of the run), and whether it is still up there. */
  private dogAt(h: Hotdog, t: number, out: THREE.Vector3) {
    // thrown up and out over the edge of the island, then straight down: nothing falls through the rock
    const t0 = h.at / 1000; this.roof(h.by, this.from).y += 1.6; this.to.set(h.x, G.world.T.at(h.x, h.z) + (h.big ? .4 : .12), h.z); const u = clamp((t - t0) / FALL, 0, 1), sp = this.ship.position, a = Math.atan2((h.z - sp.z) / RZ, (h.x - sp.x) / RX) + (h.id % 2 ? .3 : -.3), e = this.edge.set(sp.x + Math.cos(a) * (RX + 6), sp.y + 8, sp.z + Math.sin(a) * (RZ + 6)), k = .3;
    if (u < k) { const w = u / k; out.lerpVectors(this.from, e, w); out.y += Math.sin(w * Math.PI) * 6; } else { const w = (u - k) / (1 - k); out.lerpVectors(e, this.to, w * (2 - w)); out.y = e.y + (this.to.y - e.y) * w * w; } return u;
  }
  private drawDogs(s: CostcoState | null, t: number, shown: boolean, dt: number) {
    const I = this.hot, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V(), sc = new V(); let n = 0; I.count = 0; this.piles.count = 0; if (!s || !shown && s.phase !== 'run') return;
    for (const h of this.dogs) {
      const t0 = h.at / 1000; if (t < t0 || s.phase === 'intro') continue; const who = s.got[h.id]; if (who && !who.startsWith('#')) { if (!this.seen.has(h.id)) { this.seen.add(h.id); this.dogAt(h, t, p); if (who === this.M.id) this.fire.burst(p.x, p.y + .3, p.z, 14, 3, { s: .2, e: .05, T: .5, c: MUSTARD, g: 6 }, 3); } continue; }
      if (who) continue; // a thief has it; drawThieves carries it
      const u = this.dogAt(h, t, p), spin = u < 1 ? (t - t0) * 9 + h.id : h.id; if (u >= 1 && !this.seen.has(-h.id - 1)) { this.seen.add(-h.id - 1); const d = Math.hypot(p.x - G.player.p.x, p.z - G.player.p.z); if (d < 60) G.snd.costco('splat', Math.max(.15, 1 - d / 60)); if (h.big) { this.shake = Math.max(this.shake, .9); G.snd.costco('stomp'); this.smoke.burst(p.x, p.y, p.z, 24, 9, { s: 1.4, e: 5, T: 1.6, c: [.6, .55, .45], a: .6, drag: 2 }, 2); } }
      const k = h.big ? 12 : 1; if (u >= 1) p.y += .12 * k + Math.abs(Math.sin(G.t * 3 + h.id)) * .15; e.set(u < 1 ? spin : 0, u < 1 ? spin * .7 : G.t * .8 + h.id, u < 1 ? spin * .3 : 0); m.compose(p, q.setFromEuler(e), sc.setScalar(k)); I.setMatrixAt(n++, m); if (n >= I.max) break;
    }
    // what is still on the roof, in a heap next to each thrower
    if (shown) { let j = 0; for (let b = 0; b < 6; b++) { const left = Math.min(12, this.dogs.filter(h => h.by === b && !h.big && h.at / 1000 > t).length + (s.phase === 'intro' ? 12 : 0)); for (let i = 0; i < left; i++) { const l = i < 6 ? 0 : i < 10 ? 1 : 2, w = i < 6 ? i : i < 10 ? i - 6 : i - 10; p.set(-17 + b * 8 + (w % 2 - .5) * .55 + l * .25, H + .25 + l * .17, D / 2 - 5 + Math.floor(w / 2) * .2); m.compose(p, q.setFromEuler(e.set(0, .3, 0)), sc.setScalar(1)); this.piles.setMatrixAt(j++, m); } } this.piles.count = j; this.piles.dirty(); }
    I.count = n; I.dirty(); void dt;
  }

  // ---------------- the club on the roof
  private drawCrew(s: CostcoState | null, t: number, shown: boolean, dt: number) {
    const p = new V(); this.crew.forEach((c, i) => { c.root.visible = shown; if (!shown) return; this.roof(i, p); const th = this.dogs.find(h => h.by === i && t >= h.at / 1000 - .4 && t < h.at / 1000 + .5); c.root.position.copy(p); c.root.rotation.set(0, this.ship.rotation.y, 0); c.play(s?.phase === 'win' ? (i % 2 ? 'Emote_Hype' : 'Dance_Loop') : th ? 'Emote_Arms' : s?.phase === 'intro' && t + IN > 16 ? 'Emote_Wave' : i % 3 === 0 ? 'Dance_Loop' : 'Idle_Loop', .2); c.setLod(p.distanceTo(G.cam.position) < 40 ? 0 : 1); c.update(dt); });
  }

  // ---------------- the competition: geese, dogs and other students run for hot dogs nobody has picked up
  private thieves(s: CostcoState, t: number): Thief[] {
    const L: Thief[] = []; for (const h of this.dogs) { if (!h.th) continue; const tl = h.at / 1000 + FALL, ts = tl + h.steal / 1000; if (t < tl - 1.5 || t > ts + 5) continue; const kind = (['goose', 'dog', 'npc'] as const)[h.th - 1], who = s.got[h.id], won = who === '#' + kind;
      if (who && !won && t > tl + .5 && !this.seen.has(1000 + h.id)) { /* someone beat it to the hot dog */ } const a = hash(h.id, 77) * 6.28, d = kind === 'goose' ? 26 : 34; L.push({ kind, h, won, from: new V(h.x + Math.cos(a) * d, 0, h.z + Math.sin(a) * d) }); }
    return L;
  }
  private drawThieves(s: CostcoState | null, t: number, live: boolean, dt: number) {
    const use = { goose: 0, dog: 0, npc: 0 }, list = live && s && s.phase !== 'intro' ? this.thieves(s, t) : [], p = new V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(); let carried = this.hot.count;
    for (const th of list) {
      const h = th.h, tl = h.at / 1000 + FALL, ts = tl + h.steal / 1000, k = clamp((t - (tl - 1.5)) / (ts - tl + 1.5), 0, 1), after = t - ts, dir = new V(h.x - th.from.x, 0, h.z - th.from.z).normalize();
      // the way in, then away with it (or away without it, sulking)
      p.copy(th.from).lerp(new V(h.x, 0, h.z), k); if (after > 0) p.addScaledVector(dir, after * (th.won ? 7 : 2.5)); if (!th.won && s!.got[h.id] && t < ts) { const gt = Math.max(tl, t - .01); void gt; }
      p.y = G.world.T.at(p.x, p.z); const yaw = Math.atan2(dir.x, dir.z) + (after > 0 && !th.won ? Math.PI : 0), fast = k < 1 || (after > 0 && th.won), sp = fast ? (th.kind === 'npc' ? 6 : th.kind === 'dog' ? 7 : 4) : 0;
      if (th.kind === 'goose') { const b = this.geese[use.goose++]; if (!b) continue; const fly = th.won && after > 0 ? after * after * 2.5 : 0; b.root.visible = true; b.root.position.set(p.x, p.y + fly, p.z); b.root.rotation.y = yaw; b.tilt.rotation.x = fly ? -.35 : Math.sin(G.t * 18) * .05; for (const w of b.wings) { const f = fast || fly ? Math.sin(G.t * (fly ? 14 : 22)) * .9 : 0; w.s.rotation.set(0, 0, w.k * (fast || fly ? .5 + f : .1)); } b.neck.rotation.x = fast ? .5 : 0; if (k > .98 && th.won && this.near(p, 22) && !this.seen.has(2000 + h.id)) { this.seen.add(2000 + h.id); G.snd.honkAt(.8); G.ui.bark(b.root, ['HONK.', 'HONK HONK.', 'Mine now.', 'A dollar fifty well stolen.'][h.id % 4]); } if (th.won && after > 0 && after < 9) carried = this.carry(carried, m, q, b.head.getWorldPosition(new V()).add(new V(0, -.05, 0)), yaw); }
      else if (th.kind === 'dog') { const d = this.pups[use.dog++]; if (!d) continue; d.root.visible = true; d.root.position.copy(p); d.root.rotation.y = yaw; d.speed = sp; d.wag = th.won ? 1 : .2; d.update(dt); if (k > .98 && th.won && this.near(p, 22) && !this.seen.has(2000 + h.id)) { this.seen.add(2000 + h.id); G.snd.dog('bark'); } if (th.won && after > 0 && after < 9) carried = this.carry(carried, m, q, d.mouth.getWorldPosition(new V()), yaw); }
      else { const c = this.kids[use.npc++]; if (!c) continue; c.root.visible = true; c.root.position.copy(p); c.root.rotation.set(0, yaw, 0); c.play(fast ? 'Sprint_Loop' : th.won ? 'Emote_Hype' : 'Idle_No_Loop', .2); c.setLod(p.distanceTo(G.cam.position) < 30 ? 0 : 1); c.update(dt); if (k > .98 && th.won && this.near(p, 22) && !this.seen.has(2000 + h.id)) { this.seen.add(2000 + h.id); G.ui.bark(c.root, ['Free hot dog!', 'Too slow!', 'Costco provides.', 'I skipped class for this.'][h.id % 4]); G.snd.voice(1, 12); } if (th.won && after > 0 && after < 9) carried = this.carry(carried, m, q, p.clone().add(new V(Math.sin(yaw) * .35, 1.2, Math.cos(yaw) * .35)), yaw); }
    }
    for (let i = use.goose; i < this.geese.length; i++) this.geese[i].root.visible = false; for (let i = use.dog; i < this.pups.length; i++) this.pups[i].root.visible = false; for (let i = use.npc; i < this.kids.length; i++) this.kids[i].root.visible = false;
    this.hot.count = carried; this.hot.dirty();
  }
  private near(p: THREE.Vector3, r: number) { return Math.hypot(p.x - G.player.p.x, p.z - G.player.p.z) < r; }
  private carry(n: number, m: THREE.Matrix4, q: THREE.Quaternion, at: THREE.Vector3, yaw: number) { if (n >= this.hot.max) return n; m.compose(at, q.setFromEuler(new THREE.Euler(0, yaw + Math.PI / 2, 0)), new V(1, 1, 1)); this.hot.setMatrixAt(n, m); return n + 1; }

  // ---------------- two giants stomping around the Quad
  private drawGiants(s: CostcoState | null, t: number, live: boolean, dt: number) {
    const on = live && !!s && (s.phase === 'run' || s.phase === 'win' && t - RUN < 6);
    this.giants.forEach((g, i) => {
      if (!on) { g.hide(); return; } const a = t * .11 + i * Math.PI, r = 30 + Math.sin(t * .23 + i) * 8, x = HOVER.x + Math.cos(a) * r * 1.2, z = HOVER.z + Math.sin(a) * r, yaw = Math.atan2(-Math.sin(a) * r * 1.2, Math.cos(a) * r) + (i ? Math.PI : 0) * 0, enter = clamp(t / 3, 0, 1);
      if (!g.g.root.visible) g.place(x, G.world.T.at(x, z) - 17 * (1 - enter), z, yaw); g.g.root.position.set(x, G.world.T.at(x, z) - 17 * (1 - ease(enter)), z); g.g.root.rotation.y = yaw; g.update(dt, 2.4);
      const ph = Math.floor(t * 2.4 * .55 / Math.PI); if (ph !== this.step[i] && enter >= 1) { this.step[i] = ph; const d = Math.hypot(x - G.player.p.x, z - G.player.p.z); if (d < 120) { G.snd.costco('stomp', Math.max(.2, 1 - d / 120)); this.shake = Math.max(this.shake, .7 * (1 - d / 120)); this.smoke.burst(x, G.world.T.at(x, z) + .5, z, 8, 6, { s: 1, e: 4, T: 1.2, c: [.55, .5, .42], a: .5, drag: 2 }, 1); }
        if (d < 7 && this.inIt && G.player.mode === 'foot' && G.rag.launch(new V((G.player.p.x - x) / Math.max(d, .1) * 9, 11, (G.player.p.z - z) / Math.max(d, .1) * 9))) { G.snd.fall(1); G.ui.toast('Stepped on by a giant. It did not even notice.', 'warn'); } }
    });
  }

  // ---------------- the arrival
  private intro(t: number, dt: number) {
    const st = this.st, P = G.player, i = this.slot; if (!st.live) { this.take(); this.hud.hidden = true; } st.open(t); this.tip.hidden = true;
    const me = this.spot(i); P.carry(me.x, me.y, me.z); P.yaw = FACE + Math.PI; P.person.root.visible = true; P.person.root.position.copy(me); P.person.root.rotation.set(0, FACE + Math.PI, 0); P.person.play(t < 3.6 ? 'Idle_No_Loop' : t < 15 ? 'Idle_Loop' : t < 19 ? 'Hit_Chest' : 'Idle_Loop', .25); P.person.update(dt);
    const a = this.at, sp = this.ship.position, head = me.clone().setY(me.y + 1.6);
    // shots, all hard cuts, each one checked in the game for a clear view. Points on the warehouse go through its matrix; the sky shots stay above the campus trees.
    const L = (x: number, y: number, z: number) => new V(x, y, z).applyMatrix4(this.ship.matrixWorld), gy = G.world.T.at(HOVER.x, HOVER.z);
    if (t < 3.6) { const u = part(t, 0, 3.6); st.shot(a.clone().addScaledVector(F, 6.2).addScaledVector(SIDE, -1.2 + u * .8).setY(a.y + 1.5), a.clone().addScaledVector(F, 1.3).addScaledVector(SIDE, -1).setY(a.y + 1.2), 50); }
    else if (t < 6.5) { const u = part(t, 3.6, 6.5); st.shot(me.clone().addScaledVector(F, -1.4).addScaledVector(SIDE, 1.7).setY(me.y + 1.55), head.clone().setY(me.y + 1.45), 40 - u * 6); }
    else if (t < 10.8) { const u = part(t, 6.5, 10.8); const c = sp.clone().add(new V(150 - u * 60, 0, 300 - u * 110)); c.y = Math.min(sp.y - 40, gy + 100); st.shot(c, sp.clone().add(new V(0, -15, 0)), 44 + u * 10); } // kept low: from higher up the far campus has not loaded and shows as white
    else if (t < 16.4) { const u = part(t, 10.8, 16.4), k = 1.1 - u * .1; st.shot(new V(HOVER.x + 110 * k, gy + 62, HOVER.z + 215 * k), sp.clone().add(new V(0, -18, 0)), 48); }
    else if (t < 19.7) { const u = part(t, 16.4, 19.7); st.shot(L(-1 - u * .6, H + 2.8, D / 2 + 4.5), L(-4, H + 1.5, D / 2 - 3), 42); }
    else if (t < 23.6) { const u = part(t, 19.7, 23.6); st.shot(L(9 + u * .6, H + 2.8, D / 2 + 4.5), L(12, H + 1.5, D / 2 - 3), 42); }
    else { const u = part(t, 23.6, IN); st.shot(L(-22, 7 + u, D / 2 + 46 - u * 3), L(-25, H - 1, D / 2), 62); }
    st.at(.4, t, () => G.snd.voice(1, 8)); st.at(3.6, t, () => { G.snd.quake(.7); this.shake = .35; }); st.at(6.5, t, () => { G.snd.costco('start'); this.shake = .9; }); st.at(9.5, t, () => { this.shake = 1; G.snd.rock('erupt', .5); }); st.at(14.6, t, () => { G.snd.quake(0); G.snd.costco('horn'); G.snd.costco('stomp'); this.shake = 1; this.smoke.burst(sp.x, me.y + 1, sp.z, 60, 30, { s: 5, e: 18, T: 3, c: SMOKE, a: .6, drag: 1.3 }, 2); });
    st.at(16.6, t, () => G.snd.costco('horn')); st.at(19.4, t, () => G.snd.ball('cheer', .7)); st.shake = Math.max(st.shake, this.shake);
    st.lines(t, [[.5, 3.4, YOU, '...Hello? Costco Club?'], [3.7, 6.4, YOU, 'Why is the ground shaking?'], [11.2, 14.6, YOU, 'Is that... a WAREHOUSE?'], [16.6, 19.6, PREZ, 'WELCOME TO COSTCO CLUB AT UW!'], [19.8, 23.4, TREAS, 'Budgeting! Funning! COSTCOING!'], [23.6, 25.6, DOGS, 'We bought every hot dog in the state.'], [25.6, 27, PREZ, 'CATCH!']]);
    st.at(25.7, t, () => G.ui.banner('Costco Club at UW', 'Catch every hot dog before the geese do')); st.tick(t);
  }

  // ---------------- the drop
  private run(s: CostcoState, t: number, dt: number) {
    const P = G.player, me = s.team.find(m => m.id === this.M.id); if (this.st.live) { this.st.close(); this.tip.hidden = true; this.give(); }
    // standing on a hot dog catches it; the server says who was first
    if (P.mode === 'foot' && !G.rag.down) for (const h of this.dogs) { const tl = h.at / 1000 + FALL; if (s.got[h.id] || t < tl - .4 || t > tl + 60) continue; if (Math.hypot(P.p.x - h.x, P.p.z - h.z) > GRAB * (h.big ? 2 : 1) - .3 || (this.ask.get(h.id) ?? 0) > G.t) continue; this.ask.set(h.id, G.t + .6); void this.M.op({ k: 'costco', op: 'grab', i: h.id }).then(ok => { if (!ok) return; const pay = DOG_PAY * (h.big ? 10 : 1); this.earned += pay; G.econ.money(pay, h.big ? 'The giant Costco hot dog' : 'Costco hot dog'); G.snd.costco('beep'); G.snd.ui('eat'); if (h.big) { G.ui.banner('THE BIG ONE', `+$${pay}. You can see it from space.`); G.snd.costco('horn'); } }); }
    const left = this.dogs.filter(h => !s.got[h.id]).length, lost = s.lost, mine = me?.c ?? 0, all = this.dogs.length - left - lost; this.hud.hidden = G.ui.paused; this.stat.textContent = `${mine} caught  ·  ${left} still up for grabs  ·  ${lost} stolen  ·  $${this.earned}${s.team.length > 1 ? `  ·  team ${all}` : ''}`;
    this.tip.hidden = t > 12; this.tip.textContent = 'Run over the hot dogs to catch them. Geese, dogs and students are after them too. Mind the giants.';
    const v = new V(); for (const h of this.dogs) { if (s.got[h.id]) continue; const tl = h.at / 1000 + FALL; if (t >= tl && (h.big || Math.hypot(h.x - P.p.x, h.z - P.p.z) < 45)) this.pins.put('cc' + h.id, v.set(h.x, G.world.T.at(h.x, h.z) + (h.big ? 6 : 1.4), h.z), h.big ? 'THE BIG ONE' : 'Hot dog', h.big ? 'gold' : 'blue', !!h.big); }
    this.pins.put('cc-ship', v.copy(this.ship.position).setY(this.ship.position.y + H + 4), `Hot dogs left on the roof: ${this.dogs.filter(h => h.at / 1000 > t).length}`, 'gold', false); void dt;
  }

  // ---------------- the end: the warehouse leaves, and the receipt
  private outro(s: CostcoState, w: number, dt: number) {
    const st = this.st, me = s.team.find(m => m.id === this.M.id), sp = this.ship.position; this.hud.hidden = true; this.tip.hidden = true;
    if (w < OUT) {
      if (!st.live) { this.take(); } st.open(w); const P = G.player, o = this.spot(this.slot); P.carry(o.x, o.y, o.z); P.person.root.visible = true; P.person.root.position.copy(o); P.person.root.rotation.set(0, FACE, 0); P.person.play(w < 3 ? 'Emote_Hype' : 'Emote_Wave', .3); P.person.update(dt);
      // the arrival's wide view, aimed so the warehouse sits right of the receipt card (which is on the left); by the booth the giants and the cherry tree get in the way
      { const gy = G.world.T.at(HOVER.x, HOVER.z); st.shot(new V(HOVER.x + 120, gy + 55, HOVER.z + 235), sp.clone().add(new V(-36, -40, 18)), 60); } st.shake = Math.max(st.shake, w > 6 && w < 9 ? .6 : 0);
      st.at(6.2, w, () => { G.snd.costco('start'); G.snd.costco('horn'); }); st.lines(w, [[.4, 3.4, PREZ, 'Thank you for Costcoing with us!'], [3.6, 6.2, TREAS, 'Membership fees are due Friday.'], [6.4, 9.4, DOGS, 'Same time next week. Bring a bigger bag.']]); st.tick(w);
      const lost: Record<string, number> = {}; for (const v of Object.values(s.got)) if (v.startsWith('#')) lost[v] = (lost[v] ?? 0) + 1;
      if (w > 2 && this.card.hidden) { this.card.replaceChildren(); const box = div('ccbox'); box.append(div('cct', 'COSTCO CLUB AT UW'), div('ccs', 'Hot dog drop receipt'), ...[[`Hot dogs you caught`, `${me?.c ?? 0}`], ...Object.entries(lost).map(([k, n]) => [`Taken by ${LOST[k] ?? k}`, `${n}`]), ['Hot dog money', `$${this.earned}`]].map(([a, b]) => { const r = div('ccr'); r.append(div('', a), div('', b)); return r; }), div('ccf', 'Thank you for shopping. Budgeting, Funning, Costcoing!')); this.card.append(box); this.card.hidden = false; }
      return;
    }
    if (st.live) { st.close(); this.card.hidden = true; this.give(); if (this.paid !== s.seed) { this.paid = s.seed; const c = G.s.stats; c.costco = (c.costco ?? 0) + 1; const won = G.econ.reward('costco', '', 'Costco Club hot dog drop'); G.snd.roy('fanfare'); G.ui.banner('Hot dog drop over', `${me?.c ?? 0} hot dogs. +$${won.money} bonus and ${won.xp} XP`); void G.game.save(); } }
  }

  camera(dt: number) {
    // the campus haze would grey out a warehouse 200 m away, so the cutscenes thin it (the sky reads this after the cameras)
    const sky = G.world.sky; if (this.st.live) { sky.thin = Math.min(sky.thin, .25); this.thin = true; } else if (this.thin) { this.thin = false; sky.thin = 1; }
    if (this.st.camera(dt)) return true; if (!this.inIt || this.s?.phase !== 'run' || this.shake < .02) return false;
    G.ss.camera(dt); this.st.rattle(this.shake * 1.4); G.cam.updateMatrixWorld(); return true;
  }
  marks(): [number, number, string][] { return G.royale.on || G.titan.on ? [] : [[this.at.x, this.at.z, 'Costco Club at UW']]; }
}
void angDiff;
