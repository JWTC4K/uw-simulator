/** McCarty Hall, inside: eight levels of corridors, lounges, bedrooms and the MILL, the makerspace at the bottom. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../../core/ctx';
import { CG, grp } from '../world';
import { Indoor, W } from '../indoor';
import type { Prompt } from '../../game/game';
import { Mesh, DAY } from '../suzzallo/mesh';
import { material } from '../suzzallo/shade';
import type { Leaf } from '../suzzallo/parts';
import { Throng } from '../odegaard/throng';
import { PAVED } from '../grass';
import { Mayhem } from './mayhem';
import { CEIL, DOORS, FLOORS, FOOT, GY, LIFTS, NAMES, NUM, OPEN, ORIGIN, ROOF, ST1, ST2, ST3, ST4, TURN, X, Z, ZI, ZONES, cells, floorOf, inb, at as box, roomOf, toLocal, zoneAt } from './plan';

// no grass where the house stands
PAVED.push((x, z) => { if (Math.abs(x - ORIGIN[0]) > 130 || Math.abs(z - ORIGIN[1]) > 130) return false; const [a, b] = toLocal(x, z); return FOOT.some(f => inb(f, a, b, .3)); });
import type { MccBuilt } from './build';

/** Openings between rooms that are lit and drawn apart: rooms, middle, radius, and how far off they still matter. */
const GATES: [number, number, number, number, number, number, number][] = [], gate = (a: string, b: string, x: number, f: number, z: number, r: number, d: number, y = FLOORS[f] + 1.3) => GATES.push([ZI[a], ZI[b], X(x), y, Z(z), r, d]);
for (let f = 1; f < 8; f++) {
  const w = f === 2 ? 'main' : 'w' + f; gate('n' + f, w, 451, f, 549, 3.2, 70); if (f < 7) gate(w, 'e' + f, 557, f, 559, 1.4, 60); gate('n' + f, 'st1', 480, f, 504, .9, 9); gate('n' + f, 'st2', 480, f, 128, .9, 9); if (f > 2) gate(w, 'st3', 189.7, f, 568, .9, 9); if (f < 7) gate('e' + f, 'st4', 1022, f, 612, .9, 9);
}
gate('main', 'st3', 191, 2, 585.5, .9, 9); gate('w3', 'st3', 174.6, 3, 592, 1.5, 25); gate('main', 'w3', 157, 3, 515, 4, 45, 12.6); gate('pav', 'mill', 731, 0, 630, 5, 45, 4.6); gate('e1', 'pav', 660, 1, 612, .9, 14); gate('base', 'mill', 687, 0, 530, 1, 30); gate('base', 'mill', 687, 0, 581.5, 1, 20); gate('mill', 'st4', 1022, 0, 612, .9, 9);
for (const o of OPEN) { const r = roomOf(o.f, o.n), [a, , c, d] = r.b, x = r.cor === 'e' ? c : r.cor === 'w' ? a : r.door, z = r.cor === 's' ? d : r.cor === 'n' ? r.b[1] : r.door; GATES.push([ZI[NUM(o.f, o.n)], zoneAt(x + (r.cor === 'e' ? .6 : r.cor === 'w' ? -.6 : 0), FLOORS[o.f] + 1, z + (r.cor === 's' ? .6 : r.cor === 'n' ? -.6 : 0)), x, FLOORS[o.f] + 1.2, z, .9, 8]); }
/** Room behind each outer door. */
const BEHIND = DOORS.map(d => zoneAt(d.x, FLOORS[d.f] + 1, d.z - Math.cos(d.r) * .8));
const SHAFTS = [ST1, ST2, ST3, ST4], NORTH = box(384, 43, 557, 549), WEST = box(63, 473, 557, 618.7), /** Bedrooms over the entrances. */ SOUTHW = box(63, 473, 557, 645), OUT = [box(206, 615, 242, 660), box(422, 605, 461, 660), box(653, 661, 766, 700)];

export class MccartyHall extends Indoor<MccBuilt> {
  protected home: [number, number, number] = [X(200), FLOORS[2] + .1, Z(570)]; throng?: Throng; private backs: THREE.Mesh[] = []; private blocks: RAPIER.Collider[] = [];
  constructor() { super({ n: 'McCarty Hall', key: 'mccarty', origin: ORIGIN, turn: TURN, zones: ZONES, zoneAt, cells, front: 'McCarty entrance', mid: [X(560), Z(480)], near: 200 }); }
  get floor() { return floorOf(this.me.y); } get floorName() { return NAMES[this.floor]; }
  protected ground() { for (const d of DOORS) { const w = this.toWorld(d.x, d.z - Math.cos(d.r) * .25); this.blocks.push(G.phys.createCollider(G.R.ColliderDesc.cuboid(d.w / 2 + .3, 1.6, .12).setTranslation(w[0], GY + FLOORS[d.f] + 1.4, w[1]).setRotation({ x: 0, y: Math.sin(TURN / 2), z: 0, w: Math.cos(TURN / 2) }).setCollisionGroups(grp(CG.BUILD, CG.CHAR)))); } return GY; }
  protected box(m: THREE.Vector3) {
    const { x, y, z } = m; if (y < -1.5 || y > ROOF) return false; const f = floorOf(y); if (SHAFTS.some(s => inb(s, x, z, .1)) && !(f === 0 && z > Z(686.3))) return true;
    if (f === 0) return x > X(422) - .1 && x < X(1113) && z > Z(x < X(687) ? 522 : 518) - (x < X(638) ? 3.4 : .1) && z < Z(686) + .1; if (f < 3 && OUT.some((b, i) => (i ? 1 : 2) === f && inb(b, x, z))) return false;
    return inb(NORTH, x, z, .1) || inb(WEST, x, z, .1) && f > 0 || f > 2 && inb(SOUTHW, x, z, .1) || f < 7 && x > X(557) - .1 && x < X(1170) && z > Z(516) && z < Z(688);
  }
  protected enters(m: THREE.Vector3) { return DOORS.some(d => { const s = Math.cos(d.r), o = (d.z - m.z) * s; return o > .08 && o < 1.7 && Math.abs(m.x - d.x) < d.w / 2 + .3 && Math.abs(m.y - FLOORS[d.f]) < 1.2; }); }
  /** The outer door this eye stands before, if any. */
  private at0(e: THREE.Vector3, far: number) { let k = -1, b = far; DOORS.forEach((d, i) => { const o = (e.z - d.z) * Math.cos(d.r), r = Math.hypot(e.x - d.x, e.z - d.z, (e.y - FLOORS[d.f] - 1.5) * 1.5); if (o > -.8 && r < b && r < 6 + o * 8) { b = r; k = i; } }); return k; }
  protected peek(e: THREE.Vector3) { return this.at0(e, 26) >= 0; }
  /** From further off the plain doors stand in for the rooms behind them. */
  late() { super.late(); if (!this.ready) return; const o = this.plain ??= G.world.landmarks.find(l => l.name === this.site.front)?.obj.getObjectByName('shut'); if (o) o.visible = !this.group.visible; }
  private plain?: THREE.Object3D;
  protected sealed(e: THREE.Vector3) { return !DOORS.some((d, i) => { const s = Math.cos(d.r), o = (e.z - d.z) * s, dx = Math.abs(e.x - d.x); if (Math.abs(e.y - FLOORS[d.f] - 1.5) > 2.6) return false; return o > -.35 && o < 9 && dx < 7 && !this.box(e) || o > -4.2 && o <= 0 && dx < 3 && (this.open[i + 1] ?? 0) > .02; }); }
  protected adapt(at: number) { return at === ZI.main || at === ZI.mill ? .3 : .15; }
  /** An eye pressed into a wall still belongs to the player's room, not to the one behind it. */
  protected eyeIn(e: THREE.Vector3) { const a = zoneAt(e.x, e.y, e.z), b = zoneAt(this.me.x, this.me.y + 1.2, this.me.z), z = ZONES[b], k = .14; return a !== b && e.x > z.a[0] - k && e.x < z.b[0] + k && e.z > z.a[2] - k && e.z < z.b[2] + k && e.y > z.a[1] - k && e.y < z.b[1] + k ? b : a; }
  protected seen(at: number, e: THREE.Vector3, on: Set<number>) {
    let edge = [at]; if (!this.inside) { on.clear(); const k = BEHIND[Math.max(0, this.at0(e, 45))]; on.add(k); edge = [k]; }
    const see = (g: typeof GATES[number]) => { const d = Math.hypot(g[2] - e.x, g[3] - e.y, g[4] - e.z); return d < g[6] + g[5] && (d < g[5] + 1.5 || this.framed(g[2], g[3], g[4], g[5])); };
    for (let k = 0; k < 3; k++) { const next: number[] = []; for (const g of GATES) for (const [a, b] of [[g[0], g[1]], [g[1], g[0]]]) if (edge.includes(a) && !on.has(b) && see(g)) { on.add(b); next.push(b); } edge = next; }
  }
  /** Leaves between two rooms belong to one of them; the other still needs them. */
  protected also(l: Leaf, on: Set<number>) { const s = Math.sin(l.ry), c = Math.cos(l.ry), x = l.x + c * l.w / 2, z = l.z - s * l.w / 2; return on.has(zoneAt(x + s * .5, l.y + 1, z + c * .5)) || on.has(zoneAt(x - s * .5, l.y + 1, z - c * .5)); }
  protected after(_d: number, _l: number, _s: number, _L: THREE.Vector3, on: Set<number>) { this.backs.forEach((m, i) => { m.visible = this.shut && on.has(BEHIND[i]); }); if (this.mayhem) { this.mayhem.see(on, (x, y, z, r) => this.framed(x, y, z, r)); if (this.inside) this.mayhem.tint(G.world.sky.hemi); } this.throng?.draw(G.t, this.eye, s => on.has(zoneAt(s.x, s.y + .6, s.z)), (x, y, z, r) => this.framed(x, y, z, r)); }
  protected mixed(i: number) { if (this.throng) for (const s of this.throng.all) if (zoneAt(s.x, s.y + .8, s.z) === i) this.glow(i, s.x, s.y + 1, s.z, s.l); }
  protected made(b: MccBuilt) {
    for (const c of this.blocks) G.phys.removeCollider(c, false); this.blocks = [];
    DOORS.forEach((d, i) => { const m = new Mesh(), s = Math.cos(d.r), z = d.z + s * 1.4, y = FLOORS[d.f], w = d.w / 2 + 2.4; m.ink('perf', '#ffffff', .1, 0, DAY); m.quad([d.x - w, y - .1, z], [d.x + w, y - .1, z], [d.x + w, CEIL[d.f] + 1, z], [d.x - w, CEIL[d.f] + 1, z], [0, 0, -s]); const q = new THREE.Mesh(this.geo(m.out()), material(this.S, this.zones[BEHIND[i]].u, 'PANE')); q.visible = false; this.backs.push(q); this.group.add(q); });
    const go = () => { if (!G.crowd?.mass?.vars.length) { setTimeout(go, 500); return; } this.throng = new Throng(b.places, this.group, this.S.gain); for (let i = 0; i < this.zones.length; i++) this.mixed(i); this.mayhem = new Mayhem({ S: this.S, group: this.group, me: this.me, throng: this.throng, geo: r => this.geo(r), mat: i => this.zones[i].mat, glow: (i, x, y, z, o) => this.glow(i, x, y, z, o), world: (x, y, z, o) => this.world(x, y, z, o), box: m => this.box(m) }); }; go();
  }
  mayhem?: Mayhem;
  protected people(dt: number) { this.mayhem?.update(dt, this.inside, this.floor); }
  protected folk() { return this.mayhem?.folk ?? []; }
  prompts(L: Prompt[]) { if (!this.inside) return; this.mayhem?.prompts(L); const m = this.me; for (const E of LIFTS) for (const f of E.fl) { const x = E.x + Math.sin(E.r) * .8, z = E.z + Math.cos(E.r) * .8; if (Math.abs(m.y - FLOORS[f]) > 1.2) continue; const d = Math.hypot(m.x - x, m.z - z); if (d < 1.4) L.push({ label: 'Take the elevator', d, go: () => void this.ride(E, f) }); } }
  private async ride(E: typeof LIFTS[number], from: number) { const o = E.fl.filter(f => f !== from).reverse(), k = await G.ui.dialogue(['sign|Which floor?'], 'Elevator', [...o.map(f => NAMES[f]), 'Stay here'], 'Somebody has pressed every button.'); if (k < 0 || k >= o.length || !this.inside) return; const w = this.world(E.x + Math.sin(E.r) * 1.1, FLOORS[o[k]] + .05, E.z + Math.cos(E.r) * 1.1, W), a = E.r + TURN; G.snd.ui('click'); G.player.teleport(w.x, w.y, w.z, a); G.player.cy = a + Math.PI; G.ui.toast(NAMES[o[k]]); }
}
