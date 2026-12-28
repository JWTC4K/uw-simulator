/** What goes on in McCarty Hall when no resident adviser is looking: dogs after cats, birds in the corridors, football in the hallway, desk chair races and a party in every lounge.
 * One cast of people and animals plays on whichever floor the player is on. They find their own way over a map of the free floor, made from the walls and the furniture. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { CG, grp } from '../world';
import { W } from '../indoor';
import { loop } from '../../npc/mass';
import { Flier, Walker } from '../../npc/critter';
import { Bird as Honker } from '../../game/shift/cast';
import { gooseMaker } from '../../npc/geese';
import { DogBody } from '../../pals/dog';
import { makeBall } from '../../game/football/kit';
import type { Prompt } from '../../game/game';
import type { Soul, Throng } from '../odegaard/throng';
import { Mesh, GLOW, LAMP, type Raw } from '../suzzallo/mesh';
import type { Shared } from '../suzzallo/shade';
import { CEIL, FLOORS, X, Z, ZONES, at as box, zoneAt } from './plan';

for (const [n, f] of [['Dance_Wave', 20], ['Dance_Shuffle', 20], ['Dance_Robot', 20], ['Dance_Lasso', 20], ['Dance_Kick', 20], ['Dance_Sway', 20], ['Emote_Hype', 16], ['OverhandThrow', 26], ['Sprint_Loop', 16]] as const) loop(n, f);

/** What the house lends its guests. */
export interface House { S: Shared; group: THREE.Group; me: THREE.Vector3; throng: Throng; geo(r: Raw): THREE.BufferGeometry; mat(zone: number): THREE.Material; glow(zone: number, x: number, y: number, z: number, o: Float32Array): void; world(x: number, y: number, z: number, o: THREE.Vector3): THREE.Vector3; box(m: THREE.Vector3): boolean }
type P2 = [number, number];
type Box = readonly [number, number, number, number] | number[];
const TAU = Math.PI * 2, BEAT = 60 / 128, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = <T,>(a: readonly T[]) => a[Math.random() * a.length | 0], ease = (r: number, dt: number) => 1 - Math.exp(-r * dt), hyp = Math.hypot;
const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), NIL = new THREE.Matrix4().makeScale(0, 0, 0);
const turnTo = (r: number, to: number, k: number) => { let d = (to - r) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return r + d * k; };

/** The free floor of one storey as a grid, found by spreading out from a corridor. */
class Nav {
  static S = .4; private free = new Set<number>(); list: P2[] = []; ready = false; private todo: P2[] = []; private done = new Set<number>(); private ball = new G.R.Capsule(.32, .25);
  constructor(readonly f: number, seed: P2, private h: House) { this.todo.push([Math.round(seed[0] / Nav.S), Math.round(seed[1] / Nav.S)]); }
  private key(i: number, k: number) { return (i + 50) * 1000 + k + 50; }
  /** Looks at some more of the floor. */
  step(n: number) {
    const s = Nav.S, y = FLOORS[this.f]; while (n-- > 0) {
      const c = this.todo.pop(); if (!c) { this.ready = this.list.length > 60; return; } const id = this.key(c[0], c[1]); if (this.done.has(id)) continue; this.done.add(id); const x = c[0] * s, z = c[1] * s, i = zoneAt(x, y + 1, z);
      if (!/^([nwe]\d|main|pav|mill|base)$/.test(ZONES[i].n) || !this.h.box(V.set(x, y + .1, z))) continue; const w = this.h.world(x, y + .8, z, W), g = grp(CG.CHAR, CG.ROOM); if (G.phys.intersectionWithShape(w, { x: 0, y: 0, z: 0, w: 1 }, this.ball, undefined, g)) continue;
      /* more than one ray, since one can fall into the seam between two floors */ const under = (a: number, b: number) => G.phys.castRay(new G.R.Ray({ x: w.x + a, y: w.y - .4, z: w.z + b }, { x: 0, y: -1, z: 0 }), .6, true, undefined, g); if (!under(0, 0) && !(under(.09, .07) && under(-.09, -.07))) continue; this.free.add(id); this.list.push([x, z]); this.todo.push([c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]);
    }
  }
  open(x: number, z: number) { return this.free.has(this.key(Math.round(x / Nav.S), Math.round(z / Nav.S))); }
  /** Nothing stands on the line between two points. */
  clear(a: P2, b: P2) { const d = hyp(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .18); for (let i = 1; i < n; i++) if (!this.open(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; }
  near(x: number, z: number): P2 { let b = this.list[0], e = 1e9; for (const p of this.list) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < e) { e = d; b = p; } } return b; }
  /** Somewhere between a and b metres from here, if there is such a place. */
  some(x: number, z: number, a = 6, b = 40): P2 { let p = pick(this.list); for (let i = 0; i < 24; i++) { const d = hyp(p[0] - x, p[1] - z); if (d > a && d < b) break; p = pick(this.list); } return p; }
  /** Shortest way, with the corners cut where the floor is free. */
  way(from: P2, to: P2): P2[] {
    const s = Nav.S, a = this.near(...from), b = this.near(...to), A: P2 = [Math.round(a[0] / s), Math.round(a[1] / s)], goal = this.key(Math.round(b[0] / s), Math.round(b[1] / s)), up = new Map<number, number>(), q: P2[] = [A]; up.set(this.key(...A), -1);
    for (let h = 0; h < q.length; h++) { const c = q[h], id = this.key(...c); if (id === goal) break; for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.key(c[0] + i, c[1] + k); if (this.free.has(n) && !up.has(n)) { up.set(n, id); q.push([c[0] + i, c[1] + k]); } } }
    if (!up.has(goal)) return []; const raw: P2[] = []; for (let id = goal; id !== -1; id = up.get(id)!) raw.push([(Math.floor(id / 1000) - 50) * s, (id % 1000 - 50) * s]); raw.reverse(); const o: P2[] = [raw[0]]; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 60); while (j > i + 1 && !this.clear(raw[i], raw[j])) j = i + (j - i >> 1); o.push(raw[j]); i = j; } return o;
  }
}

/** Somebody or something that walks along a way. */
class Mover {
  x = 0; y = 0; z = 0; r = 0; v = 0; way: P2[] = []; i = 0; wait = 0; private side = rnd(.28, -.28);
  put(p: P2, y: number) { this.x = p[0]; this.z = p[1]; this.y = y; this.way = []; this.i = 0; this.v = 0; this.wait = 0; }
  go(n: Nav, to: P2) { this.way = n.way([this.x, this.z], to); this.i = 1; }
  get idle() { return this.i >= this.way.length; }
  /** Moves on; v is the speed to reach. */
  step(n: Nav, dt: number, v: number, me?: THREE.Vector3) {
    if (this.idle) v = 0; this.v += (v - this.v) * ease(5, dt); if (this.idle || this.v < .02) return; const p = this.way[this.i], dx = p[0] - this.x, dz = p[1] - this.z, d = hyp(dx, dz); if (d < Math.max(.25, this.v * dt * 1.5)) { this.i++; return; }
    let ax = dx / d, az = dz / d; const s = d > 1.5 ? this.side : 0; let gx = p[0] - az * s - this.x, gz = p[1] + ax * s - this.z; if (me && Math.abs(me.y - this.y) < 1.5) { const ox = this.x - me.x, oz = this.z - me.z, o = hyp(ox, oz); if (o < 1.3 && o > .01) { const k = (1.3 - o) * d * 1.6; gx += ox / o * k; gz += oz / o * k; } } const l = hyp(gx, gz) || 1; ax = gx / l; az = gz / l;
    const m = this.v * dt; let nx = this.x + ax * m, nz = this.z + az * m; if (!n.open(nx, nz) && n.open(this.x, this.z)) { nx = this.x + dx / d * m; nz = this.z + dz / d * m; } this.r = turnTo(this.r, Math.atan2(nx - this.x, nz - this.z), ease(9, dt)); this.x = nx; this.z = nz;
  }
}

// ---------------- the lounges where it happens
interface Lounge { f: number; b: Box; y1: number }
const E5 = box(1118, 578.5, 1167.5, 674.5), W4 = box(65, 550, 134.5, 618.5), LOUNGES: Lounge[] = [{ f: 1, b: box(288, 480, 362, 549.5), y1: CEIL[1] }, { f: 2, b: box(157, 480, 272, 553), y1: 13.5 }, { f: 3, b: box(107, 479, 157, 550), y1: CEIL[3] }, ...[1, 2, 3, 4, 5, 6].map(f => ({ f, b: E5, y1: CEIL[f] })), ...[4, 5, 6, 7].map(f => ({ f, b: W4, y1: CEIL[f] }))];
const DANCES = ['Dance_Loop', 'Dance_Wave', 'Dance_Shuffle', 'Dance_Robot', 'Dance_Lasso', 'Dance_Kick', 'Dance_Sway', 'Emote_Hype', 'Dance_Loop', 'Dance_Shuffle'], CREW = 13;
class Party {
  on = false; L!: Lounge; c = new THREE.Vector3(); crew: { s: Soul; x: number; z: number; hue: number }[] = []; dj!: Soul; desk: P2 = [0, 0]; dr = 0; col?: import('@dimforge/rapier3d-compat').Collider;
  hold(x: number, y: number, z: number, m = 0) { const b = this.L?.b; return this.on && x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m && y > FLOORS[this.L.f] - .3 && y < this.L.y1; }
}

// ---------------- things
/** A thing in the light of the room it is in, like the door leaves. */
class Piece {
  m: THREE.InstancedMesh;
  constructor(private h: House, n: number, f: (g: Mesh) => void) { const g = new Mesh(); f(g); this.m = new THREE.InstancedMesh(h.geo(g.out()), h.mat(0), n); this.m.frustumCulled = false; this.m.receiveShadow = true; for (let i = 0; i < n; i++) this.m.setMatrixAt(i, NIL); h.group.add(this.m); }
  at(i: number, zone: number, x: number, y: number, z: number, r: number, rx = 0) { this.m.material = this.h.mat(zone); this.m.setMatrixAt(i, M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, r, 0, 'YXZ')), ONE)); this.m.instanceMatrix.needsUpdate = true; }
  hide(i: number) { this.m.setMatrixAt(i, NIL); this.m.instanceMatrix.needsUpdate = true; }
}
const chair = (g: Mesh) => {
  g.ink('metal', '#2b2d31', .45, .5); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.rod([0, .1, 0], [Math.cos(a) * .29, .07, Math.sin(a) * .29], .017, 6); g.ink('rubber', '#17181a', .8); g.slab(Math.cos(a) * .29, 0, Math.sin(a) * .29, .035, .055, .055, .012, -a); g.ink('metal', '#2b2d31', .45, .5); } g.rod([0, .08, 0], [0, .42, 0], .026, 10);
  g.ink('carpet', '#4b2e83', .9); g.slab(0, .41, .01, .48, .07, .47, .03); g.slab(0, .6, -.24, .44, .46, .055, .025); g.ink('metal', '#2b2d31', .45, .5); g.rod([0, .43, -.18], [0, .72, -.27], .017, 6); for (const s of [1, -1]) { g.rod([s * .24, .44, -.02], [s * .27, .63, -.02], .013, 6); g.ink('rubber', '#1c1d20', .7); g.slab(s * .27, .63, .02, .055, .025, .26, .01); g.ink('metal', '#2b2d31', .45, .5); }
};
const vacuum = (g: Mesh) => { g.ink('rubber', '#1d1f23', .4); g.lathe([0, .012, 0], [[.158, 0], [.168, .015], [.168, .055], [.158, .072], [.0, .076]], 36); g.ink('metal', '#8d9197', .3, .8); g.lathe([0, .083, 0], [[.075, 0], [.078, .004], [.07, .009], [0, .01]], 28); g.ink('plaster', '#5bff9a', .4, 0, GLOW); g.slab(0, .087, .11, .02, .004, .02, .003); };
const pizza = (g: Mesh) => { for (let i = 0; i < 3; i++) { g.ink('plank', ['#c49a68', '#cda373', '#c1955f'][i], .9); g.slab(i * .008 - .008, i * .046, 0, .4, .043, .4, .004, i * .07); g.ink('plaster', '#b6312a', .8); g.slab(i * .008 - .008, i * .046 + .0432, .0, .22, .0012, .22, 0, i * .07); } };
const deck = (g: Mesh) => {
  g.ink('rubber', '#15161a', .5); g.slab(0, 0, 0, 1.5, .9, .5, .02); g.ink('metal', '#2a2c31', .35, .5); g.slab(0, .9, 0, 1.6, .035, .6, .01); g.ink('plaster', '#ff3fb4', .4, 0, LAMP); g.slab(0, .2, .256, 1.3, .02, .012, .002); g.slab(0, .7, .256, 1.3, .02, .012, .002); g.ink('plaster', '#b7a5ff', .4, 0, LAMP); for (let i = 0; i < 9; i++) { const h = .06 + .24 * Math.abs(Math.sin(i * 1.9)); g.slab(-.52 + i * .13, .45 - h / 2, .256, .06, h, .01, .002); }
  for (const s of [1, -1]) { g.ink('rubber', '#24262b', .4); g.slab(s * .43, .935, .02, .46, .045, .4, .008); g.ink('metal', '#0e0f11', .3, .4); g.lathe([s * .46, .98, .03], [[.15, 0], [.152, .01], [.145, .016], [0, .016]], 32); g.ink('metal', '#c9cdd2', .25, .9); g.lathe([s * .46, .996, .03], [[.012, 0], [.012, .012], [0, .014]], 10); g.rod([s * .27, 1.0, -.12], [s * .33, 1.0, .1], .005, 6); } g.ink('rubber', '#1b1d21', .4); g.slab(0, .935, .02, .26, .05, .4, .006); g.ink('metal', '#d7dade', .3, .7); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.rod([-.09 + i * .06, .985, -.12 + k * .08], [-.09 + i * .06, 1.002, -.12 + k * .08], .009, 8); g.ink('plaster', '#5bff9a', .4, 0, GLOW); g.slab(0, .985, .19, .2, .004, .02, .001);
  for (const s of [1, -1]) { const x = s * 1.12; g.ink('rubber', '#101114', .75); g.slab(x, 0, -.05, .5, 1.42, .44, .025); g.ink('metal', '#3a3d43', .4, .6); for (const [y, r] of [[.42, .19], [.92, .15], [1.24, .06]] as P2[]) { const o: [number, number, number][] = Array.from({ length: 29 }, (_, i) => [x + Math.cos(i / 28 * TAU) * r, y + Math.sin(i / 28 * TAU) * r, .174]); for (let i = 0; i < 28; i++) g.rod(o[i], o[i + 1], .009, 5); g.ink('rubber', '#26282d', .6); for (let i = 0; i < 28; i++) { const a = o[i], b = o[i + 1]; g.tri([x, y, .13], [x + (a[0] - x) * .97, y + (a[1] - y) * .97, .173], [x + (b[0] - x) * .97, y + (b[1] - y) * .97, .173], [0, 0, 1]); } g.ink('metal', '#3a3d43', .4, .6); } }
};
/** A globe of small flat mirrors on a rod. */
const disco = (g: Mesh) => { const R = .24, N = 13; for (let j = 0; j < N; j++) { const a = (j / N - .5) * Math.PI, b = ((j + 1) / N - .5) * Math.PI, n = Math.max(6, Math.round(Math.cos((a + b) / 2) * 30)); for (let i = 0; i < n; i++) { const c = i / n * TAU, d = (i + .92) / n * TAU, p = (t: number, u: number): [number, number, number] => [Math.cos(t) * Math.cos(u) * R, Math.sin(t) * R, Math.cos(t) * Math.sin(u) * R], b1 = a + (b - a) * .92, k = (i * 7 + j * 13) % 5; g.ink('metal', ['#eef1f5', '#cdd3da', '#ffffff', '#dfe4ea', '#b7bec7'][k], .08, .95, k === 2 && (i + j) % 3 === 0 ? GLOW : 0); g.quad(p(a, c), p(a, d), p(b1, d), p(b1, c), [Math.cos(c), a, Math.sin(c)]); } } g.ink('metal', '#8d9197', .3, .9); g.rod([0, R - .01, 0], [0, R + .3, 0], .008, 6); };

/** Dots for the hue of the lights, as in the shader. */
const hue = (h: number, o: Float32Array, k: number) => { for (let i = 0; i < 3; i++) o[i] += (.5 + .5 * Math.cos(TAU * (h + i / 3))) * k; };

export class Mayhem {
  private f = -1; private want = -1; private hold = 0; private navs = new Map<number, Nav>(); private n?: Nav; private live = new THREE.Group(); private parties = [new Party(), new Party()]; private t = 0; private tick = 0; private loud = { bark: 0, honk: 0, caw: 0 };
  // animals
  private corgi = new Walker('corgi'); private cat = new Walker('cat'); private tux = new Walker('tux'); private coon = new Walker('raccoon'); private husky?: DogBody; private goose?: Honker; private goat?: import('../../mission/pilchuck/fauna').Critter;
  private at = { corgi: new Mover(), cat: new Mover(), tux: new Mover(), coon: new Mover(), husky: new Mover(), goose: new Mover(), goat: new Mover(), pie: new Mover() }; private chase = 0; private petted = 0; private birds: { b: Flier; m: Mover; alt: number; land: number; n: string }[] = [];
  // people
  private pie!: Soul; private qb!: Soul; private wr!: Soul; private db!: Soul; private fans: Soul[] = []; private race: { rider: Soul; push: Soul; x: number; v: number; z: number; done: boolean }[] = []; private line: Soul[] = []; private lead = new Mover(); private trail: P2[] = [];
  private chairs: Piece; private vac: Piece; private box: Piece; private slice: Piece; private decks: Piece[]; private globes: Piece[]; private boxes: Piece[];
  private balloons: THREE.InstancedMesh; private leds: THREE.Mesh[][] = []; private flakes: THREE.InstancedMesh; private fl: Float32Array;
  constructor(private h: House) {
    h.group.add(this.live); for (const w of [this.corgi, this.cat, this.tux, this.coon]) this.live.add(w.root); this.coon.root.scale.setScalar(1.25); this.corgi.root.scale.setScalar(1.1);
    for (const n of ['pigeon', 'pigeon', 'parrot', 'pigeon', 'gull', 'parrot'] as const) { const b = new Flier(n); this.live.add(b.root); this.birds.push({ b, m: new Mover(), alt: 0, land: rnd(12, 4), n }); }
    void DogBody.make().then(d => { this.husky = d; d.root.visible = false; this.live.add(d.root); }).catch(e => console.warn('husky', e)); void gooseMaker().then(m => { this.goose = new Honker(m()); this.goose.root.visible = false; this.live.add(this.goose.root); }).catch(e => console.warn('goose', e)); void import('../../mission/pilchuck/fauna').then(m => { this.goat = m.goat(true); this.live.add(this.goat.g); }).catch(e => console.warn('goat', e));
    const T = h.throng, one = (c: string) => { const s = T.join([0, 0, 0], 0, c); s.out = true; return s; }; this.pie = one('Jog_Fwd_Loop'); this.qb = one('Idle_Loop'); this.wr = one('Idle_Loop'); this.db = one('Idle_Loop'); for (let i = 0; i < 4; i++) this.fans.push(one(pick(['Emote_Hype', 'Idle_FoldArms_Loop', 'Idle_Talking_Loop']))); for (let i = 0; i < 2; i++) this.race.push({ rider: one('Sitting_Idle_Loop'), push: one('Jog_Fwd_Loop'), x: 0, v: 0, z: 0, done: false }); for (let i = 0; i < 7; i++) this.line.push(one('Walk_Loop'));
    for (const p of this.parties) { p.dj = one('Dance_Loop'); for (let i = 0; i < CREW; i++) p.crew.push({ s: one(DANCES[i % DANCES.length]), x: 0, z: 0, hue: Math.random() }); }
    this.chairs = new Piece(h, 2, chair); this.vac = new Piece(h, 1, vacuum); this.box = new Piece(h, 1, pizza); this.slice = new Piece(h, 1, g => { g.ink('plank', '#d8a354', .8); g.slab(0, 0, 0, .05, .012, .1, .004); g.ink('plaster', '#f0c04a', .5); g.slab(0, .011, .005, .042, .006, .08, .002); g.ink('plaster', '#a8291f', .5); for (const [x, z] of [[-.008, -.02], [.01, .012], [-.006, .034]]) g.lathe([x, .017, z], [[.009, 0], [.009, .002], [0, .003]], 10); }); this.decks = [0, 1].map(() => new Piece(h, 1, deck)); this.globes = [0, 1].map(() => new Piece(h, 1, disco)); this.boxes = [0, 1].map(() => new Piece(h, 2, pizza));
    const pts = Array.from({ length: 19 }, (_, i) => { const k = i / 18, a = k * Math.PI; return new THREE.Vector2(Math.max(.002, Math.sin(a) * .135 * (1 - .28 * (1 - k) ** 2)), -.165 * Math.cos(a) - .02 * (1 - k)); }), knot = new THREE.LatheGeometry([new THREE.Vector2(.001, -.172), new THREE.Vector2(.02, -.2), new THREE.Vector2(.001, -.2)], 10), cord = new THREE.CylinderGeometry(.0018, .0018, .75, 4).translate(0, -.57, 0), g = merge([new THREE.LatheGeometry(pts, 22), knot, cord]);
    this.balloons = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .22 }), 24); this.balloons.frustumCulled = false; const C = new THREE.Color(); for (let i = 0; i < 24; i++) this.balloons.setColorAt(i, C.set(['#4b2e83', '#e8c547', '#ffffff', '#8a63d2', '#d9a92f'][i % 5])); this.live.add(this.balloons);
    this.flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(.022, .034), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 160); this.flakes.frustumCulled = false; this.fl = new Float32Array(160 * 5); for (let i = 0; i < 160; i++) this.flakes.setColorAt(i, C.set(['#8a63d2', '#e8c547', '#ff5fa8', '#59d6ff', '#7dff9b', '#ffffff'][i % 6])); this.live.add(this.flakes);
    for (let i = 0; i < 2; i++) { const L: THREE.Mesh[] = []; for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, .018, .018), new THREE.MeshBasicMaterial()); this.live.add(m); L.push(m); } this.leds.push(L); }
    this.pig = makeBall(); this.pig.castShadow = false; this.live.add(this.pig); this.hideAll();
  }
  /** Everyone doors should open for. */
  get folk() { return this.f < 0 ? [] : [...Object.values(this.at), this.lead]; }
  private zone(x: number, y: number, z: number) { return zoneAt(x, y + 1, z); }
  private hideAll() { for (const o of this.live.children) o.visible = false; for (const s of this.people()) s.out = true; for (const p of [this.chairs, this.vac, this.box, this.slice, ...this.decks, ...this.globes, ...this.boxes]) for (let i = 0; i < p.m.count; i++) p.hide(i); const u = this.h.S.pA.value as THREE.Vector4[]; for (const q of u) q.w = 0; for (const p of this.parties) { p.on = false; if (p.col) { G.phys.removeCollider(p.col, false); p.col = undefined; } } }
  private people() { return [this.pie, this.qb, this.wr, this.db, ...this.fans, ...this.race.flatMap(r => [r.rider, r.push]), ...this.line, ...this.parties.flatMap(p => [p.dj, ...p.crew.map(c => c.s)])]; }
  /** Starts a clip from its first picture. */
  private act(s: Soul, n: string, sp = 1) { const M = G.crowd.mass, i = M.idx(n); s.clip = i; s.sp = sp; s.ph = 1 - G.t * sp / M.clips[i].d % 1; }
  private stand(s: Soul, x: number, y: number, z: number, r: number) { s.x = x; s.y = y; s.z = z; s.r = r; s.out = false; }

  // ---------------- a new floor
  private open(f: number) {
    const n = this.n!, y = FLOORS[f]; this.f = f; this.hideAll(); for (const m of Object.values(this.at)) m.put(pick(n.list), y); this.at.cat.put(n.some(this.h.me.x, this.h.me.z, 4, 18), y); this.at.corgi.put(n.near(this.at.cat.x + 1, this.at.cat.z), y); this.at.husky.put(n.some(this.h.me.x, this.h.me.z, 4, 16), y); this.chase = 0;
    this.at.goose.put(n.near(this.at.pie.x + 1.5, this.at.pie.z), y); for (const b of this.birds) { b.m.put(n.some(this.h.me.x, this.h.me.z, 3, 30), y); b.alt = 1.9; b.land = rnd(14, 3); } this.lead.put(pick(n.list), y); this.trail = [[this.lead.x, this.lead.z]];
    // parties
    LOUNGES.filter(l => l.f === f).slice(0, 2).forEach((L, i) => this.throwParty(i, L)); this.spots = 0; this.ballOpen(); this.raceOpen();
  }
  private throwParty(i: number, L: Lounge) {
    const n = this.n!, p = this.parties[i], b = L.b, y = FLOORS[L.f], cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, free = n.list.filter(c => c[0] > b[0] + .3 && c[0] < b[2] - .3 && c[1] > b[1] + .3 && c[1] < b[3] - .3); if (free.length < 12) return; p.L = L; p.on = true; p.c.set(cx, Math.min(L.y1 - .55, y + 3.6), cz);
    // the decks go where they fit, as far off the middle as can be, and look towards it
    let best = -1; for (const c of free) for (const r of [0, 1, 2, 3].map(k => k * Math.PI / 2)) { const s = Math.sin(r), o = Math.cos(r); if ((cx - c[0]) * s + (cz - c[1]) * o < .5) continue; let ok = true; for (const a of [-1.2, -.8, -.4, 0, .4, .8, 1.2]) for (const d of [-.8, -.4, 0]) if (ok && !n.open(c[0] + o * a + s * d, c[1] - s * a + o * d)) ok = false; if (!ok) continue; const d = hyp(c[0] - cx, c[1] - cz); if (d > best) { best = d; p.desk = c; p.dr = r; } }
    const q = this.zone(cx, y, cz); if (best > 0) { this.decks[i].at(0, q, p.desk[0], y, p.desk[1], p.dr); this.stand(p.dj, p.desk[0] - Math.sin(p.dr) * .62, y, p.desk[1] - Math.cos(p.dr) * .62, p.dr); this.beat(p.dj, 'Dance_Loop'); const w = this.h.world(p.desk[0], y + .6, p.desk[1], W); p.col = G.phys.createCollider(G.R.ColliderDesc.cuboid(1.36, .6, .28).setTranslation(w.x, w.y, w.z).setRotation(new THREE.Quaternion().setFromAxisAngle(V.set(0, 1, 0), p.dr + this.h.group.rotation.y)).setCollisionGroups(grp(CG.ROOM, CG.CHAR))); }
    this.globes[i].at(0, q, p.c.x, p.c.y, p.c.z, 0); const took: P2[] = best > 0 ? [p.desk, [p.dj.x, p.dj.z]] : []; let left = free.slice().sort(() => Math.random() - .5);
    for (const c of p.crew) { left = left.filter(a => took.every((b, k) => hyp(a[0] - b[0], a[1] - b[1]) > (k < 2 && best > 0 ? 1.25 : .74))); const a = left.sort((u, v) => hyp(u[0] - cx, u[1] - cz) - hyp(v[0] - cx, v[1] - cz) + rnd(3, -3))[0]; if (!a) { c.s.out = true; continue; } took.push(a); c.x = a[0]; c.z = a[1]; this.stand(c.s, a[0], y, a[1], Math.atan2((best > 0 ? p.desk[0] : cx) - a[0], (best > 0 ? p.desk[1] : cz) - a[1]) + rnd(.8, -.8)); this.beat(c.s, pick(DANCES)); }
    const S = this.h.S; (S.pA.value as THREE.Vector4[])[i].set(b[0], y - .2, b[1], 1); (S.pB.value as THREE.Vector3[])[i].set(b[2], L.y1 + .3, b[3]); (S.pC.value as THREE.Vector3[])[i].copy(p.c);
    const ly = Math.min(L.y1, y + 5.3) - .04; [[cx, b[1] + .13, b[2] - b[0], 0], [cx, b[3] - .13, b[2] - b[0], 0], [b[0] + .13, cz, b[3] - b[1], 1], [b[2] - .13, cz, b[3] - b[1], 1]].forEach(([x, z, l, t], k) => { const m = this.leds[i][k]; m.position.set(x, ly, z); m.rotation.y = t ? Math.PI / 2 : 0; m.scale.x = l - .3; });
    if (best > 0) for (let k = 0; k < 2; k++) this.boxes[i].hide(k);
  }
  /** Keeps a dance on the beat of the music, whatever its length. */
  private beat(s: Soul, n: string) { const M = G.crowd.mass, k = M.idx(n), d = M.clips[k].d, b = Math.max(1, Math.round(d / BEAT)); s.clip = k; s.sp = d / (b * BEAT); s.ph = (Math.random() * b | 0) / b; }

  // ---------------- football in the north corridor
  private pig: THREE.Mesh; private play = { st: 'off', t: 0, x: 0, v: new THREE.Vector3(), p: new THREE.Vector3(), good: true, mine: false, call: false, by: 'qb' as 'qb' | 'wr' | 'me' | 'none', half: .5, sp: 0 };
  private ballOpen() { const L = this.play; L.mine = L.call = false; if (this.f < 1) { L.st = 'off'; return; } L.st = 'set'; L.t = 0; L.by = 'qb'; const y = FLOORS[this.f], x = X(470); this.fans.forEach((s, i) => { const z = Z(210 + i * 52), e = i % 2 ? 1 : -1; this.stand(s, x + e * .74, y, z, e > 0 ? -Math.PI / 2 : Math.PI / 2); s.sp = rnd(1.1, .8); }); this.line0(); }
  private line0() { const y = FLOORS[this.f], x = X(470), z = Z(432); this.stand(this.qb, x + .1, y, z, Math.PI); this.stand(this.wr, x - .42, y, z - 1.4, Math.PI); this.stand(this.db, x - .3, y, z - 3.2, 0); this.act(this.qb, 'Idle_Loop'); this.act(this.wr, 'Idle_Loop'); this.act(this.db, 'Idle_Loop'); }
  /** Sends the ball from where it is so that it comes down at a point t seconds on. */
  private toss(to: THREE.Vector3, t: number) { const L = this.play; L.v.copy(to).sub(L.p).divideScalar(t); L.v.y += 4.9 * t; L.by = 'none'; L.t = 0; L.half = t; }
  private football(dt: number) {
    const L = this.play, y = FLOORS[this.f]; if (L.st === 'off') { this.pig.visible = false; return; } const me = this.h.me, x = X(470), end = Z(168), home = Z(432), { qb, wr, db } = this, jog = (s: Soul, tx: number, tz: number, v: number) => { const dx = tx - s.x, dz = tz - s.z, d = hyp(dx, dz); if (d < .12) return true; const m = Math.min(d, v * dt); s.x += dx / d * m; s.z += dz / d * m; s.r = turnTo(s.r, Math.atan2(dx, dz), ease(10, dt)); { const ox = s.x - me.x, oz = s.z - me.z; if (Math.abs(me.y - y) < 1 && hyp(ox, oz) < .75) s.x = Math.max(x - .7, Math.min(x + .7, s.x + (ox >= 0 ? 1 : -1) * 2.2 * dt)); } return false; }, clip = (s: Soul, n: string, sp = 1) => { if (G.crowd.mass.clips[s.clip].n !== n) this.act(s, n, sp); }, near = Math.max(0, 1 - hyp(me.x - x, me.z - L.p.z) / 24), snd = (n: 'catch' | 'ooh' | 'cheer' | 'hit', v = 1) => { if (near > .05) G.snd.ball(n, v * near); };
    L.t += dt; L.x += dt;
    switch (L.st) {
      case 'set': if (L.call) { L.st = 'pass'; L.t = 0; this.act(qb, 'OverhandThrow', 1.3); break; } if (L.t > 2.2) { L.st = 'go'; L.t = 0; this.act(wr, 'Sprint_Loop'); this.act(db, 'Sprint_Loop'); } break;
      case 'go': { const wz = Z(300) + 6.5; jog(wr, x + Math.sin(L.t * 1.7) * .5 - .1, end, 5); jog(db, wr.x + .45, Math.max(end, wr.z + .7), 4.7); if (L.t > 1.1) clip(qb, 'OverhandThrow', 1.25); if (L.t > 1.75) { const t = .85; L.good = Math.random() < .72; const to = new THREE.Vector3(wr.x + (L.good ? 0 : rnd(.5, -.5)), y + (L.good ? 1.35 : 1.7), Math.max(end + .4, wr.z - 5 * t + (L.good ? 0 : -1.2))); this.toss(to, t); L.st = 'air'; } void wz; break; }
      case 'air': jog(wr, wr.x, end, 5); jog(db, wr.x + .45, Math.max(end, wr.z + .7), 4.7); if (L.t > .5) clip(qb, 'Idle_Loop'); if (L.t >= L.half) { if (L.good) { L.by = 'wr'; L.st = 'run'; snd('catch'); } else { L.st = 'miss'; L.v.multiplyScalar(.35); L.v.y = 1.6; snd('ooh', .7); clip(wr, 'Idle_No_Loop'); clip(db, 'Emote_Hype'); } L.t = 0; } break;
      case 'run': if (jog(wr, x, end, 5.2) || L.t > 4) { L.st = 'td'; L.t = 0; this.act(wr, pick(['Dance_Shuffle', 'Dance_Kick', 'Emote_Hype', 'Dance_Robot'])); wr.r = 0; clip(db, 'Idle_FoldArms_Loop'); clip(qb, 'Emote_Hype'); for (const s of this.fans) this.act(s, 'Emote_Hype'); snd('cheer', .8); if (near > .55) G.ui.toast('Hallway touchdown'); } else if (!jog(db, x + .5, wr.z + 1.3, 4)) clip(db, 'Sprint_Loop'); break;
      case 'miss': if (L.t > 2.4) { L.st = 'back'; L.t = 0; L.by = 'wr'; } break;
      case 'td': if (L.t > 4.2) { L.st = 'back'; L.t = 0; this.fans.forEach((s, i) => this.act(s, ['Idle_Talking_Loop', 'Idle_FoldArms_Loop', 'Idle_TalkingPhone_Loop', 'Emote_Hype'][i])); } break;
      case 'back': { clip(wr, 'Jog_Fwd_Loop'); clip(db, 'Jog_Fwd_Loop'); clip(qb, 'Idle_Loop'); const a = jog(wr, x - .42, home - 1.4, 3.6), b = jog(db, x + .45, home - 3.2, 3.4); if (a) { clip(wr, 'Idle_Loop'); wr.r = turnTo(wr.r, 0, ease(8, dt)); } if (b) clip(db, 'Idle_Loop'); if (a && b) { L.by = 'qb'; snd('catch', .6); this.line0(); L.st = 'set'; L.t = 0; } break; }
      case 'pass': qb.r = turnTo(qb.r, Math.atan2(me.x - qb.x, me.z - qb.z), ease(10, dt)); if (L.t > .55 && L.by === 'qb') { this.toss(new THREE.Vector3(me.x, me.y + 1.3, me.z), Math.max(.3, hyp(me.x - qb.x, me.z - qb.z) / 15)); L.call = false; L.st = 'mine'; } break;
      case 'mine': if (L.by === 'none') { /* it bends a little towards whoever called for it */ const k = 1 - Math.min(1, L.t / L.half); if (k <= 0) { L.by = 'me'; L.mine = true; L.t = 0; G.snd.ball('catch', 1); clip(qb, 'Emote_Hype'); } else { L.v.x += (me.x - (L.p.x + L.v.x * k * L.half)) * ease(8, dt); L.v.z += (me.z - (L.p.z + L.v.z * k * L.half)) * ease(8, dt); } } else if (hyp(me.x - x, me.z - Z(300)) > 34) { L.mine = false; L.by = 'qb'; L.st = 'back'; } if (L.t > 2) clip(qb, 'Idle_Loop'); break;
      case 'give': if (L.t >= L.half) { L.by = 'qb'; L.st = 'back'; L.t = 0; snd('catch'); } break;
    }
    const m = this.pig, hand = (s: Soul, a: number, f: number, h: number) => L.p.set(s.x + Math.cos(s.r) * a + Math.sin(s.r) * f, s.y + h, s.z - Math.sin(s.r) * a + Math.cos(s.r) * f); if (L.by === 'qb') hand(qb, -.2, .2, G.crowd.mass.clips[qb.clip].n === 'OverhandThrow' ? 1.72 : 1.08); else if (L.by === 'wr') hand(wr, -.18, .16, 1.16); else if (L.by === 'me') { const a = G.player.yaw - this.h.group.rotation.y; L.p.set(me.x + Math.cos(a) * -.2 + Math.sin(a) * .24, me.y + 1.12, me.z + Math.sin(a) * .2 + Math.cos(a) * .24); m.rotation.set(0, a, 0); } else {
      L.v.y -= 9.8 * dt; L.p.addScaledVector(L.v, dt); if (L.p.y > CEIL[this.f] - .14) { L.p.y = CEIL[this.f] - .14; L.v.y = Math.min(0, L.v.y); } if (L.p.y < y + .11) { L.p.y = y + .11; L.v.y = Math.abs(L.v.y) * .5; L.v.x *= .7; L.v.z *= .7; if (L.v.y > .6) snd('hit', .25); } if (Math.abs(L.p.x - x) > .82) { L.p.x = x + Math.sign(L.p.x - x) * .82; L.v.x *= -.5; } m.lookAt(this.h.world(L.p.x + L.v.x, L.p.y + L.v.y, L.p.z + L.v.z, W)); L.sp += dt * 22; m.rotateZ(L.sp); }
    if (L.by === 'qb' || L.by === 'wr') { const s = L.by === 'qb' ? qb : wr; m.rotation.set(.3, s.r, 0); } m.position.copy(L.p);
  }

  // ---------------- desk chairs in the east corridor
  private heat = { st: 'wait', t: 0, dir: 1 }; private raceOpen() { const y = FLOORS[this.f], H = this.heat; H.st = 'wait'; H.t = 0; H.dir = 1; if (this.f < 1 || this.f > 6) { H.st = 'off'; return; } this.race.forEach((r, i) => { r.x = X(590); r.z = Z(602) + (i ? .46 : -.46); r.v = 0; r.done = false; this.stand(r.rider, r.x, y, r.z, Math.PI / 2); this.stand(r.push, r.x - .62, y, r.z, Math.PI / 2); this.act(r.push, 'Idle_Loop'); }); }
  private chairRace(dt: number) {
    const H = this.heat; if (H.st === 'off') return; const y = FLOORS[this.f], me = this.h.me, near = Math.max(0, 1 - Math.min(...this.race.map(r => hyp(r.x - me.x, r.z - me.z))) / 18); H.t += dt; const x0 = X(590), x1 = X(1090);
    if (H.st === 'wait' && H.t > 3) { H.st = 'go'; H.t = 0; for (const r of this.race) { r.v = rnd(4.6, 3.7); r.done = false; this.act(r.push, 'Sprint_Loop', r.v / 4.6); } if (near > .1) G.snd.ball('whistle', near * .6); } const to = H.dir > 0 ? x1 : x0, face = H.dir * Math.PI / 2;
    this.race.forEach((r, i) => { let sway = 0; if (H.st === 'go' && !r.done) { r.x += H.dir * r.v * (1 + .22 * Math.sin(H.t * (1.3 + i * .6) + i * 2)) * Math.min(1, H.t * 1.4) * dt; sway = Math.sin(H.t * 5 + i) * .05; if ((to - r.x) * H.dir < 0) { r.x = to; r.done = true; this.act(r.push, this.race.some(q => q !== r && q.done) ? 'Idle_No_Loop' : 'Emote_Hype'); if (near > .1) G.snd.ball(this.race.every(q => q.done) ? 'ooh' : 'cheer', near * .5); } } const g = H.st === 'wait' ? Math.min(1, H.t / 1.2) : 1, a = turnTo(-face, face, H.dir < 0 || H.t > 3 || H.st === 'go' ? g : 1) + sway; r.rider.x = r.x; r.rider.z = r.z; r.rider.y = y + .02; r.rider.r = a; r.push.r = a; r.push.x = r.x - Math.sin(a) * .66; r.push.z = r.z - Math.cos(a) * .66; const q = this.zone(r.x, y, r.z); this.chairs.at(i, q, r.x, y, r.z, a); });
    if (H.st === 'go' && this.race.every(r => r.done)) { H.st = 'rest'; H.t = 0; } if (H.st === 'rest' && H.t > 3) { H.st = 'wait'; H.t = 0; H.dir *= -1; for (const r of this.race) this.act(r.push, 'Idle_Loop'); }
  }

  // ---------------- animals
  private beasts(dt: number) {
    const n = this.n!, me = this.h.me, A = this.at, y = FLOORS[this.f], roam = (m: Mover, v: number, a: number, b: number, rest: number) => { if (m.idle) { m.wait -= dt; if (m.wait <= 0) { m.go(n, n.some(m.x, m.z, a, b)); m.wait = rnd(rest * 1.5, rest * .5); } } m.step(n, dt, v, me); }, vol = (m: Mover, r = 16) => Math.max(0, 1 - hyp(m.x - me.x, m.z - me.z) / r), set = (o: THREE.Object3D, m: Mover, up = 0) => { o.position.set(m.x, m.y + up, m.z); o.rotation.y = m.r; };
    this.petted = Math.max(0, this.petted - dt); this.chase -= dt; for (const k of ['bark', 'honk', 'caw'] as const) this.loud[k] -= dt;
    // the corgi runs after the cat until neither can go on
    const hunt = this.chase > 0; if (this.chase < -7) this.chase = rnd(18, 10); if (hunt) { if (A.cat.idle) A.cat.go(n, n.some(A.cat.x, A.cat.z, 10, 45)); A.cat.step(n, dt, 3.7, me); if (A.corgi.idle || Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) A.corgi.go(n, [A.cat.x, A.cat.z]); A.corgi.step(n, dt, hyp(A.cat.x - A.corgi.x, A.cat.z - A.corgi.z) > 1.3 ? 3.8 : 2.6, me); if (this.loud.bark < 0) { this.loud.bark = rnd(1.6, .6); const v = vol(A.corgi); if (v > .05) G.snd.dog('bark', v * .7); } } else { A.cat.way = []; A.corgi.way = []; A.cat.step(n, dt, 0); A.corgi.step(n, dt, 0); }
    this.cat.speed = A.cat.v; this.cat.sit = hunt ? 0 : 1; this.cat.joy = .3; this.corgi.speed = A.corgi.v; this.corgi.sit = hunt ? 0 : 1; this.corgi.joy = 1; set(this.cat.root, A.cat); set(this.corgi.root, A.corgi);
    // the raccoon has got hold of a slice
    roam(A.coon, 1.9, 8, 40, 2.5); this.coon.speed = A.coon.v; this.coon.sit = A.coon.v < .1 ? .6 : 0; set(this.coon.root, A.coon); this.coon.root.updateMatrixWorld(); { this.live.worldToLocal(this.coon.head.localToWorld(V.set(0, .004, .12))); this.slice.at(0, this.zone(A.coon.x, y, A.coon.z), V.x, V.y, V.z, A.coon.r + 1.5); }
    // the vacuum cleaner has a passenger
    roam(A.tux, .45, 4, 14, .8); this.tux.speed = 0; this.tux.sit = 1; this.tux.joy = .15; this.vac.at(0, this.zone(A.tux.x, y, A.tux.z), A.tux.x, y, A.tux.z, A.tux.r + this.t * 1.1 % TAU * (A.tux.v < .1 ? 1 : 0)); set(this.tux.root, A.tux, .088);
    if (this.husky) { const h = this.husky, d = hyp(A.husky.x - me.x, A.husky.z - me.z); if (d < 9 && d > 2.2 && A.husky.idle && Math.random() < dt * .5) A.husky.go(n, [me.x, me.z]); roam(A.husky, d < 6 ? 1.6 : 3.4, 10, 50, 2); if (d < 1.5 && this.petted <= 0) A.husky.way = []; h.speed = A.husky.v; h.wag = this.petted > 0 ? 1 : .7; h.jaw = .5; h.bow = d < 3 && A.husky.v < .1 ? 1 : 0; set(h.root, A.husky); }
    // the goose wants the pizza
    if (A.pie.idle) A.pie.go(n, n.some(A.pie.x, A.pie.z, 14, 80)); A.pie.step(n, dt, 3.1, me); { const s = this.pie; this.stand(s, A.pie.x, y, A.pie.z, A.pie.r); this.box.at(0, this.zone(s.x, y, s.z), s.x + Math.sin(s.r) * .4, y + 1.06 + Math.abs(Math.sin(this.t * 7)) * .02, s.z + Math.cos(s.r) * .4, s.r); }
    if (this.goose) { const g = this.goose; if (A.goose.idle || Math.floor(this.t * 1.6) !== Math.floor((this.t - dt) * 1.6)) A.goose.go(n, [A.pie.x, A.pie.z]); A.goose.step(n, dt, hyp(A.pie.x - A.goose.x, A.pie.z - A.goose.z) > 1.5 ? 3.5 : 1.8, me); g.walk = Math.min(1.6, A.goose.v * .55); g.open = .55; g.reach = .6; if (this.loud.honk < 0) { this.loud.honk = rnd(3.2, 1.2); g.honk(.5); const v = vol(A.goose); if (v > .05) G.snd.honkAt(v * .6); } set(g.root, A.goose); }
    if (this.goat) { const g = this.goat; roam(A.goat, .8, 4, 22, 6); g.walk = Math.min(.8, A.goat.v * .8); g.chew = A.goat.v < .1 ? 1 : 0; if (hyp(A.goat.x - me.x, A.goat.z - me.z) < 3) { const a = Math.atan2(me.x - A.goat.x, me.z - A.goat.z) - A.goat.r; g.watch(Math.atan2(Math.sin(a), Math.cos(a)), .1); } g.g.position.set(A.goat.x, y, A.goat.z); g.g.rotation.y = A.goat.r; }
    // birds, mostly under the ceiling
    for (const b of this.birds) { const m = b.m, up = b.land > 0; b.land -= dt; if (up) { if (m.idle) m.go(n, n.some(m.x, m.z, 10, 60)); m.step(n, dt, b.n === 'gull' ? 4.2 : 4.8); const tall = ZONES[this.zone(m.x, y, m.z)].n === 'main' && zoneAt(m.x, FLOORS[3] + 1, m.z) === zoneAt(m.x, FLOORS[2] + 1, m.z), i = this.birds.indexOf(b), top = this.f === 2 && tall ? 3.6 : (CEIL[this.f] - y) - .5; b.alt += (top - .12 * (i % 3) + Math.sin(this.t * 1.3 + i) * .08 - b.alt) * ease(2.4, dt); b.b.air = 1; b.b.beat = .55 + .45 * Math.sin(this.t * .9 + i * 2); b.b.speed = m.v; if (b.land <= 0) { m.way = []; b.land = -.01; } }
      else { b.alt += (0 - b.alt) * ease(2.6, dt); b.b.air = b.alt > .12 ? 1 : 0; b.b.beat = 1; if (m.idle && Math.random() < dt * .5) m.go(n, n.some(m.x, m.z, .5, 2)); m.step(n, dt, b.alt > .3 ? 1.4 : .35); b.b.speed = b.alt > .1 ? 0 : m.v; if (b.land < -rnd(14, 5) || hyp(m.x - me.x, m.z - me.z) < 1.9 && b.alt < .5) { b.land = rnd(22, 9); m.way = []; if (this.loud.caw < 0) { this.loud.caw = 2; b.b.call(); } } }
      b.b.root.position.set(m.x, y + b.alt, m.z); b.b.root.rotation.y = m.r; }
  }
  /** A line of people with their hands on each other's shoulders, or near enough. */
  private conga(dt: number) { const n = this.n!, y = FLOORS[this.f]; if (this.lead.idle) this.lead.go(n, n.some(this.lead.x, this.lead.z, 14, 70)); this.lead.step(n, dt, 1.25, this.h.me); const T = this.trail; if (hyp(T[0][0] - this.lead.x, T[0][1] - this.lead.z) > .1) { T.unshift([this.lead.x, this.lead.z]); if (T.length > 80) T.pop(); } this.line.forEach((s, i) => { const k = Math.min(T.length - 1, i * 7), a = T[k], b = T[Math.max(0, k - 2)]; if (i && k < i * 7) { s.out = true; return; } const r = i ? Math.atan2(b[0] - a[0], b[1] - a[1]) : this.lead.r, side = Math.sin(this.t * TAU / (BEAT * 4)) * .07; this.stand(s, a[0] + Math.cos(r) * side, y + Math.abs(Math.sin(this.t * Math.PI / BEAT)) * .025, a[1] - Math.sin(r) * side, turnTo(s.r, r, ease(9, dt))); s.sp = 1.05; }); }

  // ---------------- parties
  private rave(dt: number) {
    const S = this.h.S, me = this.h.me, y = FLOORS[this.f]; S.pT.value = this.t; const kick = Math.exp(-4 * (this.t / BEAT % 1)); let near: Party | undefined, nd = 1e9;
    this.parties.forEach((p, i) => { if (!p.on) return; const b = p.L.b, dx = Math.max(b[0] - me.x, 0, me.x - b[2]), dz = Math.max(b[1] - me.z, 0, me.z - b[3]), d = hyp(dx, dz); if (d < nd) { nd = d; near = p; } this.globes[i].at(0, this.zone(p.c.x, y, p.c.z), p.c.x, p.c.y, p.c.z, this.t * .35);
      this.leds[i].forEach((m, k) => (m.material as THREE.MeshBasicMaterial).color.setHSL((this.t * .11 + k * .25) % 1, 1, .42 + .25 * kick)); for (const c of p.crew) { const s = c.s; if (s.out) continue; const ox = c.x - me.x, oz = c.z - me.z, o = hyp(ox, oz), k = o < .7 && Math.abs(me.y - y) < 1 ? (.7 - o) / (o || 1) : 0; s.x += (c.x + ox * k - s.x) * ease(7, dt); s.z += (c.z + oz * k - s.z) * ease(7, dt); }
      for (let k = 0; k < 12; k++) { const a = k * 2.4 + i, r = .32 + (k % 4) * .16, x = p.c.x + Math.cos(a) * r * (b[2] - b[0]) * .72, z = p.c.z + Math.sin(a) * r * (b[3] - b[1]) * .72; M4.compose(V.set(x + Math.sin(this.t * .5 + k) * .05, p.L.y1 - .19 - Math.abs(Math.sin(this.t * .7 + k * 1.7)) * .03, z + Math.cos(this.t * .43 + k) * .05), Q.setFromEuler(E.set(Math.sin(this.t * .6 + k) * .1, k, Math.cos(this.t * .5 + k) * .1)), ONE); this.balloons.setMatrixAt(i * 12 + k, M4); } });
    this.parties.forEach((p, i) => { if (!p.on) for (let k = 0; k < 12; k++) this.balloons.setMatrixAt(i * 12 + k, NIL); }); this.balloons.instanceMatrix.needsUpdate = true; if (!near) return;
    if (nd < 30) G.snd.edm(1 / (1 + (nd / 5) ** 2), Math.max(420, 16000 / (1 + nd * nd * .7)), 0, this.t);
    const b = near.L.b, F = this.fl; for (let i = 0; i < 160; i++) { const o = i * 5; if (F[o + 1] <= y + .01 || F[o] < b[0] || F[o] > b[2] || F[o + 2] < b[1] || F[o + 2] > b[3] || F[o + 1] > near.L.y1) { F[o] = rnd(b[2] - .2, b[0] + .2); F[o + 1] = F[o + 4] ? Math.min(near.L.y1, y + 4) - .05 : rnd(Math.min(near.L.y1, y + 4), y + .1); F[o + 2] = rnd(b[3] - .2, b[1] + .2); F[o + 3] = rnd(6); F[o + 4] = rnd(1.4, .7); } F[o + 1] -= F[o + 4] * .5 * dt; const a = F[o + 3] + this.t * F[o + 4] * 3; M4.compose(V.set(F[o] + Math.sin(a * .5) * .08, F[o + 1], F[o + 2] + Math.cos(a * .4) * .08), Q.setFromEuler(E.set(a, a * .7, 0)), ONE); this.flakes.setMatrixAt(i, M4); } this.flakes.instanceMatrix.needsUpdate = true;
  }
  /** The light a person stands in; at a party that is mostly the lamps of the party. */
  private spots = 0;
  private lit() { const L = this.people(), n = Math.ceil(L.length / 5), kick = Math.exp(-4 * (this.t / BEAT % 1)); for (let i = 0; i < n; i++) { const s = L[(this.spots + i) % L.length]; if (!s.out) this.h.glow(zoneAt(s.x, s.y + .8, s.z), s.x, s.y + 1, s.z, s.l); } this.spots = (this.spots + n) % L.length; for (const p of this.parties) if (p.on) { const go = (s: Soul, h: number) => { if (s.out) return; this.h.glow(zoneAt(s.x, s.y + .8, s.z), s.x, s.y + 1, s.z, s.l); for (let k = 0; k < 3; k++) s.l[k] *= .34; hue(this.t * .13 + h + s.x * .1, s.l, .05 + .09 * kick); }; go(p.dj, 0); for (const c of p.crew) go(c.s, c.hue); } }

  // ---------------- every frame
  update(dt: number, inside: boolean, floor: number) {
    this.t = G.t; dt = Math.min(dt, .05); if (!inside) { if (this.f >= 0) { this.f = this.want = -1; this.hideAll(); } return; }
    if (floor !== this.want) { this.want = floor; this.hold = 0; } this.hold += dt; if (this.want !== this.f && this.hold > .25) { let n = this.navs.get(floor); if (!n) this.navs.set(floor, n = new Nav(floor, floor ? [X(470), Z(300)] : [X(600), Z(532)], this.h)); if (!n.ready) { n.step(260); return; } this.n = n; this.open(floor); }
    if (this.f < 0 || !this.n) return; this.beasts(dt); this.football(dt); this.chairRace(dt); this.conga(dt); this.rave(dt); this.lit();
    this.tick++; for (const [w, m] of [[this.corgi, this.at.corgi], [this.cat, this.at.cat], [this.tux, this.at.tux], [this.coon, this.at.coon]] as const) if (this.near(m, 32)) w.update(dt); if (this.husky && this.near(this.at.husky, 32)) this.husky.update(dt); if (this.goose && this.near(this.at.goose, 32)) this.goose.update(dt); if (this.goat && this.near(this.at.goat, 28)) this.goat.update(dt, this.t); for (const b of this.birds) if (this.near(b.m, 34)) b.b.update(dt);
  }
  private near(m: Mover, r: number) { return hyp(m.x - this.h.me.x, m.z - this.h.me.z) < r; }
  /** Leaves out whatever is in a room that is not drawn, or out of the picture. */
  see(on: Set<number>, framed: (x: number, y: number, z: number, r: number) => boolean) {
    if (this.f < 0) return; const y = FLOORS[this.f], ok = (x: number, z: number, h: number, r: number, far = 40) => hyp(x - this.h.me.x, z - this.h.me.z) < far && on.has(zoneAt(x, y + 1, z)) && framed(x, y + h, z, r), A = this.at; this.corgi.root.visible = ok(A.corgi.x, A.corgi.z, .3, .6); this.cat.root.visible = ok(A.cat.x, A.cat.z, .3, .6); this.tux.root.visible = ok(A.tux.x, A.tux.z, .3, .6); this.coon.root.visible = ok(A.coon.x, A.coon.z, .3, .6); if (this.husky) this.husky.root.visible = ok(A.husky.x, A.husky.z, .4, 1); if (this.goose) this.goose.root.visible = ok(A.goose.x, A.goose.z, .5, 1); if (this.goat) this.goat.g.visible = ok(A.goat.x, A.goat.z, .5, 1);
    for (const b of this.birds) b.b.root.visible = ok(b.m.x, b.m.z, b.alt, .6, 34); this.pig.visible = this.play.st !== 'off' && ok(this.play.p.x, this.play.p.z, 1.2, 1.6); const P = (x: Piece, a: boolean) => { x.m.visible = a; }; P(this.vac, this.tux.root.visible); P(this.slice, this.coon.root.visible); P(this.box, ok(A.pie.x, A.pie.z, 1, .8)); P(this.chairs, this.heat.st !== 'off' && on.has(zoneAt(this.race[0].x, y + 1, this.race[0].z)));
    let any = false; this.parties.forEach((p, i) => { const s = p.on && on.has(zoneAt(p.c.x, y + 1, p.c.z)) && framed(p.c.x, y + 1.3, p.c.z, 8); any ||= s; P(this.decks[i], s); P(this.globes[i], s); P(this.boxes[i], s); for (const m of this.leds[i]) m.visible = s; }); this.balloons.visible = this.flakes.visible = any;
  }
  /** Colours the light on the player in a party. */
  tint(h: THREE.HemisphereLight) { const m = this.h.me; if (this.f < 0 || !this.parties.some(p => p.hold(m.x, m.y + .5, m.z))) return; const k = Math.exp(-4 * (this.t / BEAT % 1)), a = this.t * .13 + m.x * .1, c = [0, 1, 2].map(i => .5 + .5 * Math.cos(TAU * (a + i / 3))); h.color.setRGB(.45 + c[0] * .8, .45 + c[1] * .8, .45 + c[2] * .8); h.intensity *= .5 + .45 * k; }

  // ---------------- what the player can do
  prompts(L: Prompt[]) {
    if (this.f < 0) return; const me = this.h.me, A = this.at, d = (m: { x: number; z: number }) => hyp(m.x - me.x, m.z - me.z), pet = (m: Mover, label: string, say: string, go: () => void) => { const k = d(m); if (k < 1.7 && this.petted <= 0) L.push({ label, d: k, go: () => { this.petted = 3; go(); G.ui.toast(say); } }); };
    pet(A.corgi, 'Pet the corgi', 'He is the best thing on this floor.', () => { this.chase = 0; G.snd.dog('pant', .8); }); pet(A.cat, 'Pet the cat', 'She allows it.', () => { this.chase = 0; }); pet(A.tux, 'Pet the cat on the vacuum', 'She does not stop for anyone.', () => { /* nothing slows her down */ }); if (this.husky) pet(A.husky, 'Pet the husky', 'Go Dawgs.', () => { A.husky.way = []; A.husky.wait = 3; G.snd.dog('bark', .7); }); if (this.goat) pet(A.goat, 'Pet the goat', 'It has eaten your homework. And your lanyard.', () => { A.goat.way = []; }); if (this.goose) pet(A.goose, 'Pet the goose', 'No.', () => { this.goose!.honk(1); G.snd.honkAt(1); });
    const F = this.play; if (F.mine) L.push({ label: 'Throw it back', d: .2, go: () => { const q = this.qb; F.mine = false; G.player.person.once('OverhandThrow'); this.toss(V.set(q.x, q.y + 1.4, q.z).clone(), Math.max(.35, d(q) / 15)); F.st = 'give'; } }); else if (F.st === 'set' && !F.call && Math.abs(me.x - X(470)) < 1.2 && d(this.qb) < 24 && d(this.qb) > 2.5) L.push({ label: 'Call for the ball', d: 1.6, go: () => { F.call = true; } });
    const p = this.parties.find(q => q.hold(me.x, me.y + .5, me.z)); if (p) L.push({ label: 'Dance', d: 1.9, go: () => { G.player.emote(pick(DANCES), 0); } });
  }
}
/** Joins plain shapes into one. */
function merge(L: THREE.BufferGeometry[]) { const p: number[] = [], n: number[] = [], ix: number[] = []; for (const g of L) { const o = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); ix.push(...Array.from(g.index!.array, i => i + o)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; }
