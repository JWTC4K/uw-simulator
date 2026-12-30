/** The secret car. A locked brick garage on Jefferson Road, behind the power plant, that no map or app mentions.
 * Looking in through the door starts it: find the car's four wheels, win a time trial and shake off campus security. Then the driver in the white helmet takes the car out, and whoever can stay close until the battery is flat keeps it.
 * Progress is kept in the save's stats: fmStage (0 not found, 1 collecting, 2 ready, 3 owned), fmWheels (one bit a wheel), fmTrial, fmEscape. Local to each player. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { CARS, SECRET } from '../vehicles/models';
import { SEAT } from '../vehicles/jokes';
import { sitOn } from '../vehicles/drive';
import { helm, racer } from '../vehicles/racer';
import { along } from '../vehicles/vehicles';
import { skids } from '../vehicles/skid';
import { CG, grp } from '../world/world';
import { BARE } from '../world/grass';
import type { Person } from '../npc/chars';
import type { Prompt } from '../game/game';
import { Build } from '../world/stand';
import { Dust, Pins, Stage, ease, part } from './kit';

const V = THREE.Vector3, AT = { x: 129, z: 524 }, W = 7.6, D = 9.5, H = 3.5, DOOR = 4.6, DH = 2.75, ID = 'car-uwfm';
/** Where the wheels are, and what the checklist says about each. */
const WHEELS: [number, number, string][] = [[-640.8, -119.3, 'At the car lot on Brooklyn'], [-569, -402, 'By the pet stall'], [-125, 548, 'Beside Husk’s obstacle course'], [-143.1, 322.5, 'Between Red Square and the fountain']];
/** How long to stay close, how close, and how far is too far. */
const NEED = 24, CLOSE = 32, LOST = 170;
const bits = (n: number) => [0, 1, 2, 3].filter(i => n >> i & 1).length;

export class Secret {
  /** The building. Its +z is the way out, to the west. */
  g = new THREE.Group(); private door!: THREE.Mesh; private doorCol?: ReturnType<typeof G.phys.createCollider>; private lamps: THREE.MeshBasicMaterial[] = []; /** 0 shut, 1 rolled up. */ open = 0; private want = 0; lit = 0; private litTo = 0;
  /** The car in the garage or on the run: body, and a mesh for each wheel. */
  car: { g: THREE.Group; body: THREE.InstancedMesh; wheels: THREE.InstancedMesh[]; free: () => void } | null = null; private drv: Person | null = null; private loose: (THREE.Group | null)[] = []; private marks: THREE.Mesh[] = [];
  private st!: Stage; private pins!: Pins; private smoke!: Dust; private scene: { k: 'peek' | 'wake'; t: number } | null = null;
  private run: { e: number; d: 1 | -1; s: number; x: number; y: number; z: number; yaw: number; v: number; t: number; k: number; lost: number; spin: number; steer: number; end: number; pitch: number } | null = null; private bar!: HTMLElement;
  get s() { return G.s.stats; } get stage() { return this.s.fmStage ?? 0; } set stage(n) { this.s.fmStage = n; }
  /** From garage coordinates to the world. */
  private at(x: number, y: number, z: number) { return this.g.localToWorld(new V(x, y, z)); }

  async init() {
    this.st = new Stage(); this.pins = new Pins(); this.smoke = new Dust(300, false); await this.build(); this.reset(); this.drv = await racer(); this.drv.root.visible = false; G.scene.add(this.drv.root);
    this.bar = document.createElement('div'); this.bar.className = 'fmbar'; this.bar.append(document.createElement('i')); this.bar.hidden = true; document.querySelector('#ui')!.append(this.bar);
  }
  private async build() {
    const g = this.g, y = G.world.T.at(AT.x, AT.z) + .2, tl = new THREE.TextureLoader(), tex = async (n: string, c = true) => { const t = await tl.loadAsync(`assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (c) t.colorSpace = THREE.SRGBColorSpace; return t; };
    g.position.set(AT.x, y, AT.z); g.rotation.y = -Math.PI / 2; G.scene.add(g); g.updateMatrixWorld(true); BARE.push([AT.x - D / 2 - 1.9, AT.z - W / 2 - .3, AT.x + D / 2 + .3, AT.z + W / 2 + .3]);
    const [br, brn, co, con, me, men] = await Promise.all([tex('brickold'), tex('brickold_n', false), tex('concrete'), tex('concrete_n', false), tex('metal'), tex('metal_n', false)]), mat = (map: THREE.Texture, n: THREE.Texture, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ map, normalMap: n, roughness: .9, ...o }), brick = mat(br, brn), conc = mat(co, con, { color: '#b9b6b0' }), steel = mat(me, men, { color: '#6d7178', roughness: .5, metalness: .5 }), floor = mat(co, con, { color: '#4a4a50', roughness: .35 });
    // boxes with the texture at its real size on every side
    const box = (w: number, h: number, d: number, x: number, yy: number, z: number, m: THREE.Material, solid = true, size = 2.4) => {
      const q = new THREE.BoxGeometry(w, h, d), p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Y = p.getY(i) + yy, Z = p.getZ(i) + z; if (Math.abs(n.getX(i)) > .5) u.setXY(i, Z / size, Y / size); else if (Math.abs(n.getY(i)) > .5) u.setXY(i, X / size, Z / size); else u.setXY(i, X / size, Y / size); }
      const e = new THREE.Mesh(q, m); e.position.set(x, yy, z); e.castShadow = e.receiveShadow = true; g.add(e); if (solid) { const c = this.at(x, yy, z); G.phys.createCollider(G.R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(c.x, c.y, c.z).setRotation({ x: 0, y: Math.sin(g.rotation.y / 2), z: 0, w: Math.cos(g.rotation.y / 2) }).setCollisionGroups(grp(CG.BUILD, 0xffff))); } return e;
    };
    const t = .3, side = (W - DOOR) / 2, b0 = -.8, full = H - b0; box(t, full, D, -W / 2 + t / 2, b0 + full / 2, 0, brick); box(t, full, D, W / 2 - t / 2, b0 + full / 2, 0, brick); box(W - 2 * t, full, t, 0, b0 + full / 2, -D / 2 + t / 2, brick);
    for (const k of [-1, 1]) { box(side, full, t, k * (DOOR / 2 + side / 2), b0 + full / 2, D / 2 - t / 2, brick); box(.34, H + .5, .5, k * (DOOR / 2 + .12), (H + .5) / 2, D / 2 - .05, conc, false); } box(DOOR, H - DH, t, 0, DH + (H - DH) / 2, D / 2 - t / 2, brick); box(DOOR + .7, .34, .56, 0, DH + .2, D / 2 - .03, conc, false);
    box(W + .5, .26, D + .5, 0, H + .1, 0, conc); box(W + .5, .4, .2, 0, H + .4, D / 2 + .15, brick, false); box(W - .2, .8, D - .1, 0, -.36, 0, floor, true, 3); box(DOOR + .4, .6, 1.5, 0, -.32, D / 2 + .55, conc, false).rotation.x = .12;
    // the rolling door: ridges all the way up
    { const n = 44, p: number[] = [], u: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) for (const k of [0, 1]) { p.push((k - .5) * DOOR, -DH * i / n, i % 2 ? .035 : -.01); u.push(k * 2, i / n * 1.4); } for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); const f = q.toNonIndexed(); f.computeVertexNormals(); const m = steel.clone(); m.side = THREE.DoubleSide; this.door = new THREE.Mesh(f, m); this.door.castShadow = this.door.receiveShadow = true; this.door.position.set(0, DH + .04, D / 2 - .2); g.add(this.door); }
    // what a workshop has: benches, a tool chest, tyres, stands, and stripes on the floor
    const b = new Build(), P = '#4b2e83', Y = '#e8c547', S = '#8f959d', back = -D / 2 + .62; b.box(3.4, .07, .72, '#9a7148', [-1.6, .94, back]); for (const x of [-3.2, -1.6, 0]) b.box(.07, .9, .6, '#3a3d42', [x, .48, back]); b.box(3.3, .9, .04, '#6b6f76', [-1.6, 1.75, -D / 2 + .34]); for (let i = 0; i < 13; i++) b.box(.035 + (i % 3) * .012, .26 + (i * 7 % 5) * .06, .03, i % 4 ? S : '#b8452e', [-3 + i * .23, 1.8 - (i % 2) * .12, -D / 2 + .38]);
    b.box(1.25, 1.25, .6, '#a82c22', [1.5, .68, back], undefined, .03); for (let i = 0; i < 6; i++) { b.box(1.17, .16, .02, '#c23a2e', [1.5, .2 + i * .19, back + .31], undefined, .008); b.box(.8, .022, .03, '#d8dbe0', [1.5, .25 + i * .19, back + .335], undefined, .005); } for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(.2, .085, 12, 26), '#1b1c1f', [2.95, .14 + i * .19, back + .1], [Math.PI / 2, 0, 0]); b.cyl(.28, .28, .85, '#2c5a78', [-3.1, .46, 1.2]); b.box(.5, .34, .34, '#c9a227', [-3.05, .22, 2.2], undefined, .04);
    for (const x of [-1.75, 1.75]) b.box(.09, .012, D - 1.4, x < 0 ? P : Y, [x, .046, 0], undefined, .002); b.box(W - .62, .1, .02, P, [0, 2.75, -D / 2 + .32]); b.box(W - .62, .05, .02, Y, [0, 2.64, -D / 2 + .32]); g.add(b.mesh());
    for (const [x, c] of [[-2, '#ffffff'], [2, '#ffffff'], [0, '#9a6cff']] as const) { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.c = new THREE.Color(c); const e = new THREE.Mesh(new THREE.BoxGeometry(.1, .05, D - 1.6), m); e.position.set(x, H - .1, 0); g.add(e); this.lamps.push(m); }
  }
  /** Makes the car with its wheels as separate meshes, so it can stand there without them. */
  private makeCar() {
    const s = G.veh.spare(SECRET, '#ffffff'), body = s.g.children[0] as THREE.InstancedMesh, q = body.geometry, aB = q.attributes.aB, pos = q.attributes.position, n = q.index ? q.index.count : pos.count, id = (i: number) => q.index ? q.index.getX(i) : i, L: number[][] = [[], [], [], [], []];
    for (let i = 0; i < n; i += 3) { const a = id(i), w = aB.getW(a); let k = 4; if (w > .2 && w < .9) k = (w < .5 ? 0 : 2) + (pos.getX(a) < 0 ? 0 : 1); L[k].push(a, id(i + 1), id(i + 2)); }
    const mk = (ix: number[]) => { const e = q.clone(); e.setIndex(ix); const m = new THREE.InstancedMesh(e, body.material, 1); m.setMatrixAt(0, new THREE.Matrix4()); if (body.instanceColor) m.setColorAt(0, new THREE.Color(1, 1, 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    const b = mk(L[4]), wheels = [0, 1, 2, 3].map(k => mk(L[k])), g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(b, ...wheels); return { g, body: b, wheels, free: () => { g.removeFromParent(); for (const m of [b, ...wheels]) m.geometry.dispose(); s.free(); } };
  }
  /** One wheel by itself, centred. */
  private wheel(k: number) { const c = this.car!, m = new THREE.InstancedMesh(c.wheels[k].geometry, c.body.material, 1), ax = CARS[SECRET].b.ax!, g = new THREE.Group(), b = new THREE.Box3().setFromBufferAttribute(m.geometry.index ? m.geometry.toNonIndexed().attributes.position as THREE.BufferAttribute : m.geometry.attributes.position as THREE.BufferAttribute), o = b.getCenter(new V()); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.set(-o.x, -ax[2], -(k < 2 ? ax[0] : ax[1])); g.add(m); return g; }
  /** Puts everything where the save says it is. */
  private reset() {
    const c = this.car ??= this.makeCar(), n = this.stage; if (c.g.parent !== this.g) this.g.add(c.g); c.g.position.set(0, .24, .1); c.g.rotation.set(0, 0, 0); c.g.visible = n < 3; this.fit(); this.want = this.open = n === 3 ? 1 : 0; this.lit = this.litTo = n ? 1 : .12; this.wheelsOut();
    if (!this.stands) { const b = new Build(); for (const x of [-.36, .36]) for (const z of [.95, -1.2]) b.cyl(.15, .04, .26, '#b8452e', [x, .16, z], undefined, 4).box(.12, .03, .12, '#d8dbe0', [x, .29, z]); this.stands = b.mesh(); this.g.add(this.stands); } this.stands.visible = n < 2;
  }
  private stands?: THREE.Mesh;
  private fit() { this.car!.wheels.forEach((m, i) => { m.visible = this.stage >= 2 || !!((this.s.fmWheels ?? 0) >> i & 1); }); }
  private wheelsOut() {
    WHEELS.forEach(([x, z], i) => { const on = this.stage === 1 && !((this.s.fmWheels ?? 0) >> i & 1); if (on && !this.loose[i]) { const g = this.wheel(i), y = G.world.T.at(x, z); g.position.set(x, y + .3, z); g.rotation.set(0, i * 1.7, .16); G.scene.add(g); this.loose[i] = g; const m = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshStandardMaterial({ color: '#8f5cff', emissive: '#8f5cff', emissiveIntensity: .7, roughness: .3 })); m.scale.y = 1.5; m.position.set(x, y + 1.35, z); G.scene.add(m); this.marks[i] = m; } else if (!on && this.loose[i]) { this.loose[i]!.removeFromParent(); this.loose[i] = null; this.marks[i].removeFromParent(); } });
  }

  // ---------------- tasks
  /** The checklist, for the Underpaid app and the garage door. */
  tasks(): [string, boolean][] { const w = this.s.fmWheels ?? 0; return [...WHEELS.map(([, , t], i) => [`Wheel: ${t[0].toLowerCase()}${t.slice(1)}`, !!(w >> i & 1)] as [string, boolean]), ['Win a time trial', !!this.s.fmTrial], ['Get two stars from campus security, then lose them', !!this.s.fmEscape]]; }
  /** A time trial was won. */
  raced() { if (this.stage === 1 && !this.s.fmTrial) { this.s.fmTrial = 1; this.tick('Time trial won.'); } }
  /** Security lost sight of the player. */
  escaped() { if (this.stage === 1 && !this.s.fmEscape) { this.s.fmEscape = 1; this.tick('Nobody followed you.'); } }
  private tick(t: string) { const L = this.tasks(), n = L.filter(q => q[1]).length; if (n === L.length) { this.stage = 2; this.reset(); G.snd.hero('launch'); G.ui.banner('Something is running', `${t} That was everything. A motor just started in the garage on Jefferson Road.`); G.game.mark(AT.x - D / 2 - 1.5, AT.z, 'The garage'); } else G.ui.toast(`${t} ${n} of ${L.length} done.`, 'note'); void G.game.save(); }
  private take(i: number) { this.s.fmWheels = (this.s.fmWheels ?? 0) | 1 << i; G.snd.ui('click'); G.snd.foot('land', 1); G.player.person.once('PickUp_Table', undefined, 1.4); this.wheelsOut(); this.fit(); this.tick(`Wheel ${bits(this.s.fmWheels)} of 4.`); }
  private busy() { const P = G.player; return !!this.scene || !!this.run || G.royale.on || G.titan.on || G.game.scene || P.mode === 'busy' || G.rag.down || !!G.rag.racing; }
  prompts(L: Prompt[]) {
    const p = G.player.p; if (this.scene) return; const d = Math.hypot(p.x - (AT.x - D / 2 - 1.2), p.z - AT.z);
    if (d < 3.2 && !this.busy() && G.player.mode === 'foot') { if (this.stage === 0) L.push({ label: 'Look through the door', go: () => this.begin('peek'), d: .4 }); else if (this.stage === 1) L.push({ label: 'What is missing?', go: () => void this.list(), d: .4 }); else if (this.stage === 2) L.push({ label: 'Open the garage', go: () => this.begin('wake'), d: .3 }); }
    if (this.stage === 1 && G.player.mode === 'foot') WHEELS.forEach(([x, z], i) => { if (this.loose[i] && Math.hypot(p.x - x, p.z - z) < 1.9) L.push({ label: 'Pick up the wheel', go: () => this.take(i), d: .2 }); });
  }
  private async list() { const L = this.tasks(); await G.ui.choose('The car needs', [...L.map(([t, ok]) => `${ok ? '✓ ' : ''}${t}`), 'Close']); }
  /** One line for the Underpaid app. Empty until the garage has been found. */
  status() { const L = this.tasks(); return this.stage === 0 ? '' : this.stage === 1 ? L.filter(q => !q[1]).map(q => q[0]).join('. ') : this.stage === 2 ? 'It is ready. Open the garage' : 'Yours. Call it from the Garage app'; }
  get spot(): [number, number] { return [AT.x - D / 2 - 1.5, AT.z]; }

  // ---------------- scenes
  private begin(k: 'peek' | 'wake') { if (this.busy()) return; this.scene = { k, t: 0 }; this.st.open(); if (G.veh.cur) G.veh.leave(true); const a = this.at(7, 0, D / 2 + 2.6); G.player.teleport(a.x, G.world.T.at(a.x, a.z), a.z, Math.PI / 2); if (k === 'wake') { this.reset(); this.seat(); } }
  private seat() { const d = this.drv!; d.root.visible = true; this.car!.g.updateMatrixWorld(true); this.ride(0); d.update(1); this.ride(0); }
  private ride(v: number) { const c = this.car!, d = this.drv!, q = new THREE.Quaternion(); sitOn(d, c.g, SEAT[SECRET], G.t, v, true); d.root.quaternion.copy(c.g.getWorldQuaternion(q)); }
  private sceneStep(dt: number) {
    const s = this.scene!, t = s.t += dt, S = this.st, A = (x: number, y: number, z: number) => this.at(x, y, z), c = this.car!; G.player.person.root.visible = false;
    if (s.k === 'peek') {
      S.at(1.5, t, () => G.snd.hero('creak')); S.at(2.6, t, () => { this.litTo = 1; G.snd.ui('click'); }); this.door.visible = t < 1.7;
      if (t < 1.7) { const k = ease(t / 1.7); S.shot(A(.3, 1.5 - k * .2, D / 2 + 4.4 - k * 3.7), A(0, 1.1, 0), 46); } else { const k = ease(part(t, 1.7, 6.6)); S.shot(A(lerp(2.3, -2.5, k), lerp(.7, 1.35, k), lerp(4.1, 3.7, k)), A(0, .7, -.2), 52); }
      if (t > 6.8) { this.scene = null; S.tick(t); S.close(); this.door.visible = true; G.player.person.root.visible = true; this.stage = 1; this.s.fmWheels ??= 0; this.reset(); G.ui.banner('A car with no wheels', 'It has been put together by people who know what they are doing, and somebody has taken it apart again. The list is in your Underpaid app.'); void G.game.save(); return; }
    } else {
      S.at(.5, t, () => { this.want = 1; G.snd.hero('creak'); }); S.at(2.7, t, () => { G.snd.hero('launch'); S.shake = .5; }); S.at(4.5, t, () => { G.snd.skid(.8); G.snd.hero('whoosh'); S.shake = .7; }); const out = part(t, 4.3, 5.6), z = .1 + out * out * 8.4; c.g.position.set(0, lerp(.24, .045, part(t, 1.4, 1.7)), z); if (this.stands) this.stands.visible = t < 1.4; c.wheels.forEach(m => this.roll(m, z / .27, 0)); this.ride(0); this.drv!.update(dt);
      if (t > 4.3) { const w = A(0, .2, z - 1.6); if (Math.random() < .8) this.smoke.burst(w.x, w.y, w.z, 2, 2, { s: .5, e: 2.4, T: 1.1, c: [.75, .74, .76], a: .4, drag: 2 }, .5); }
      if (t < 2.6) { const k = ease(t / 2.6); S.shot(A(lerp(-2.4, -1.2, k), lerp(.5, .8, k), D / 2 + lerp(5, 3.4, k)), A(0, .8, 0), 42); } else if (t < 4.3) { const k = part(t, 2.6, 4.3); S.shot(A(lerp(1.3, .95, k), 1.12, lerp(1.9, 1.5, k)), A(0, .98, -.2), 34); } else S.shot(A(2.6, .5, D / 2 + 4.2), A(0, .6, z), 52);
      if (t > 5.7) { G.snd.skid(0); G.player.person.root.visible = true; this.scene = null; S.tick(t); S.close(); this.chase(); return; }
    }
    S.tick(t);
  }
  private roll(m: THREE.InstancedMesh, a: number, st: number) { const A = m.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>; if (A.aRoll) { A.aRoll.array[0] = a % (Math.PI * 10); A.aRoll.needsUpdate = true; } if (A.aSteer) { A.aSteer.array[0] = st; A.aSteer.needsUpdate = true; } }
  camera(dt: number) { return this.st?.camera(dt) ?? false; }

  // ---------------- the chase
  private chase() {
    const c = this.car!, N = G.veh.car; G.scene.add(c.g); const x = AT.x - D / 2 - 5, z = AT.z; let e = 0, bs = 0, bd = 1e9; const o = { x: 0, z: 0, dx: 0, dz: 0 };
    N.e.forEach((q, i) => { for (let s = 0; s < q.l; s += 3) { along(q, s, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; e = i; bs = s; } } });
    this.run = { e, d: 1, s: bs, x, y: G.world.T.at(x, z), z, yaw: -Math.PI / 2, v: 9, t: 0, k: 0, lost: 0, spin: 0, steer: 0, end: 0, pitch: 0 }; G.ui.toast('Stay close until the battery runs out. Anything with wheels will do.', 'note'); this.bar.hidden = false;
  }
  /** The next road: as straight on as possible, never a dead end or off the map. */
  private next() {
    const R = this.run!, N = G.veh.car, E = N.e[R.e], n = R.d > 0 ? E.b : E.a, o = { x: 0, z: 0, dx: 0, dz: 0 }; along(E, R.d > 0 ? E.l : 0, o); const hx = o.dx * R.d, hz = o.dz * R.d; let b = -9, be = R.e, bd: 1 | -1 = R.d > 0 ? -1 : 1;
    for (const i of N.adj[n]) { const q = N.e[i], d: 1 | -1 = q.a === n ? 1 : -1; if (i === R.e) continue; const far = d > 0 ? q.b : q.a; along(q, d > 0 ? 0 : q.l, o); let w = o.dx * d * hx + o.dz * d * hz + Math.random() * .7; if (N.adj[far].length < 2) w -= 5; if (q.c === 'ser') w -= .8; if (G.world.outside(N.n[far * 2], N.n[far * 2 + 1])) w -= 4; if (w > b) { b = w; be = i; bd = d; } }
    R.e = be; R.d = bd; R.s = bd > 0 ? 0 : N.e[be].l;
  }
  private runStep(dt: number) {
    const R = this.run!, N = G.veh.car, P = G.player.p, c = this.car!, dist = Math.hypot(P.x - R.x, P.z - R.z), o = { x: 0, z: 0, dx: 0, dz: 0 }; R.t += dt;
    if (!R.end) {
      // a point on the road ahead leads the car; it goes as fast as whoever follows can bear
      const lead = 7 + R.v * .35; for (let i = 0; i < 40; i++) { along(N.e[R.e], R.s, o); if (Math.hypot(o.x - R.x, o.z - R.z) >= lead) break; R.s += R.d * .8; if (R.s < 0 || R.s > N.e[R.e].l) this.next(); }
      const yaw = Math.atan2(o.x - R.x, o.z - R.z), q = angDiff(R.yaw, yaw), me = G.player.speed, go = clamp(Math.max(me, 9) + (dist < 14 ? 5 : dist < 26 ? 1.5 : dist < 45 ? -2 : -7), 7, 40) * (1 - Math.min(.55, Math.abs(q) * .7)); R.v = lerp(R.v, go, damp(go < R.v ? 3 : 1.6, dt)); R.steer = lerp(R.steer, clamp(q * 1.2, -.5, .5), damp(8, dt)); R.yaw += clamp(q * 4, -2.6, 2.6) * dt;
      const near = dist < CLOSE; R.k = clamp(R.k + (near ? dt / NEED : -dt / 90), 0, 1); R.lost = dist > LOST ? R.lost + dt : 0; if (Math.abs(q) > .35 && R.v > 10) skids.wheels('fm', R.x, R.y, R.z, R.yaw); else skids.lift('fm');
      if (R.lost > 5) { this.stop(); G.ui.banner('Lost it', 'The sound goes round a corner and is gone. It will be back in the garage.', true); return; } if (R.k >= 1) { R.end = .001; skids.lift('fm'); }
    } else { R.end += dt; R.v = Math.max(0, R.v - 13 * dt); R.steer *= 1 - damp(4, dt); if (R.v < .1 && R.end > 2.4) { this.won(); return; } }
    const f = new V(Math.sin(R.yaw), 0, Math.cos(R.yaw)); R.x += f.x * R.v * dt; R.z += f.z * R.v * dt; const y = G.player.floor(R.x, R.y + 1.5, R.z, 6); R.y = lerp(R.y, y, damp(18, dt)); const T = G.world.T, sl = T.at(R.x + f.x * 2, R.z + f.z * 2) - T.at(R.x - f.x * 2, R.z - f.z * 2); R.pitch = lerp(R.pitch, -Math.atan2(sl, 4), damp(12, dt)); R.spin += R.v * dt / .27;
    c.g.position.set(R.x, R.y, R.z); c.g.rotation.set(R.pitch, R.yaw, clamp(R.steer * R.v * .006, -.06, .06), 'YXZ'); for (const m of c.wheels) this.roll(m, R.spin, R.steer); this.ride(R.v); this.drv!.update(dt);
    if (R.v > 6) G.veh.smash.hit({ x: R.x, y: R.y, z: R.z, yaw: R.yaw, l: CARS[SECRET].len / 2 + .2, w: CARS[SECRET].w / 2 + .1 }, f, R.v); G.rag.ram(c.g.position, f, Math.min(20, R.v), 2.2);
    this.pins.begin(); this.pins.put('fm', new V(R.x, R.y + 2.2, R.z), `${Math.round(dist)} m`, dist < CLOSE ? 'gold' : 'red'); this.pins.end(); (this.bar.firstChild as HTMLElement).style.transform = `scaleX(${1 - R.k})`; this.bar.classList.toggle('far', dist >= CLOSE);
  }
  /** Ends the chase and puts everything back. */
  stop() { this.run = null; skids.lift('fm'); this.pins.begin(); this.pins.end(); this.bar.hidden = true; if (this.drv) { this.drv.root.visible = false; helm(this.drv, false); } this.reset(); }
  private won() {
    const R = this.run!, { x, y, z, yaw } = R; this.smoke.burst(x, y + .8, z, 26, 3, { s: .7, e: 3, T: 1.4, c: [.8, .78, .84], a: .6, drag: 2 }, 1); this.stage = 3; this.stop(); if (!G.s.owned.includes(ID)) G.s.owned.push(ID); G.veh.unpark(ID); G.veh.park(SECRET, 0, x, y, z, yaw, ID); G.snd.hero('boom'); G.econ.xp(800); G.econ.money(2500, 'Left in the seat'); G.ui.banner('It is yours', 'When the smoke clears there is nobody in the seat, only the helmet. Get in. Nothing on campus can stop this car.'); void G.game.save();
  }
  update(dt: number) {
    if (!this.car) return; const P = G.player.p, near = Math.hypot(P.x - AT.x, P.z - AT.z) < 260; this.g.visible = near || !!this.scene; if (this.scene) this.sceneStep(dt); if (this.run) this.runStep(dt); this.smoke.update(dt);
    this.open = clamp(this.open + Math.sign(this.want - this.open) * dt / 1.5, 0, 1); if (Math.abs(this.open - this.want) < dt) this.open = this.want; this.door.scale.y = Math.max(.04, 1 - ease(this.open) * .96);
    if (this.open > .9 && this.doorCol) { G.phys.removeCollider(this.doorCol, false); this.doorCol = undefined; } else if (this.open < .5 && !this.doorCol) { const a = this.at(0, DH / 2, D / 2 - .2); this.doorCol = G.phys.createCollider(G.R.ColliderDesc.cuboid(.1, DH / 2, DOOR / 2).setTranslation(a.x, a.y, a.z).setCollisionGroups(grp(CG.BUILD, 0xffff))); }
    this.lit = lerp(this.lit, this.litTo, damp(4, dt)); const fl = this.lit > .3 && this.lit < .85 ? (Math.sin(G.t * 60) > 0 ? 1 : .35) : 1; for (const m of this.lamps) m.color.copy(m.userData.c as THREE.Color).multiplyScalar(.05 + this.lit * fl * 1.6);
    this.marks.forEach((m, i) => { if (this.loose[i]) { m.rotation.y += dt * 1.5; const d = Math.hypot(P.x - m.position.x, P.z - m.position.z); m.visible = d < 90; } });
  }
}
