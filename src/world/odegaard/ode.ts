/** Odegaard Undergraduate Library, inside: three floors round an atrium in the week before finals, with somebody in nearly every seat. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { BARE } from '../grass';
import { CG, grp } from '../world';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Indoor, W } from '../indoor';
import type { Prompt } from '../../game/game';
import { Mesh, DAY } from '../suzzallo/mesh';
import { material } from '../suzzallo/shade';
import { DOORWALL, doorEdge, runs } from './shell';
import { CEIL, DOORS, DW, FLOORS, FRONT, INNER, ORIGIN, VOID, X, Z, ZONES, cells, zoneAt } from './plan';
import type { OdeBuilt } from './build';
import type { Leaf } from '../suzzallo/parts';
import type { Place } from './rooms';
import { STAIR, UPPER } from './atrium';
import { Throng } from './throng';
import { PROPS } from './props';

const MX = new THREE.Matrix4();

BARE.push([-337.5, 164.5, -329, 182.5]);
const NAMES = ['First Floor', 'Second Floor', 'Third Floor'], floorOf = (y: number) => y < 5.2 ? 0 : y < 9.8 ? 1 : 2;
/** Lifts, by the middle of the car door: in the east core and the west one. */
const LIFTS: [number, number, number][] = [[X(813), Z(478), -1], [X(813), Z(524), -1], [X(210), Z(518), 1]];
/** What the owner of a seat has left on it, in their own words. */
const NOTES = ['A jacket. The note in its pocket says “back in 5”. It is dated 2019.', 'One backpack, one jacket, one houseplant. This seat has a tenant.', 'The jacket is holding this seat. The jacket has a better GPA than most of the room.', 'A sign in pencil: “Taken. I have been here since Week 3. I am at the bathroom. Pray for me.”', 'You reach for the chair. Eleven people look up at once.'];
/** Things you hear when you ask someone whether a seat is free. */
const BUSY = ['them|Shh.', 'them|Are you leaving? No? Then why are you talking to me?', 'them|I am not a person right now. I am a flash card.', 'them|I got here at six in the morning. On Sunday.', 'them|This chair and I have been through two midterms together.', 'them|You can have it in June.', 'them|My friend is sitting there. He is in the bathroom. He is in the bathroom until the final.', 'them|I have read this page nine times. Please do not make it ten.', 'them|There is a waiting list for the floor.', 'them|I do not even go here. I just like the lighting.'];

export class Ode extends Indoor<OdeBuilt> {
  protected home: [number, number, number] = [43.5, .1, 40.5]; places: Place[] = []; throng?: Throng; private backdrop?: THREE.Mesh; private block?: RAPIER.Collider; private look = -1;
  constructor() { super({ n: 'Odegaard Library', key: 'odegaard', origin: ORIGIN, turn: 0, zones: ZONES, zoneAt, cells, front: 'Odegaard porch', mid: [48, 38], near: 180 }); }
  get floor() { return floorOf(this.me.y); } get floorName() { return NAMES[this.floor]; }
  protected ground() { const E = doorEdge(), r = runs(E, DOORWALL)[0], p = E.p((r[0] + r[2] + r[1] - r[3]) / 2, .8, 0), y = G.world.T.at(p[0], p[2]) + .04; this.block = G.phys.createCollider(G.R.ColliderDesc.cuboid(.1, 1.6, 3.2).setTranslation(ORIGIN[0] + FRONT + .1, y + 1.4, ORIGIN[1] + (DOORS[0] + DOORS[1]) / 2).setCollisionGroups(grp(CG.BUILD, CG.CHAR))); return y - .02; /* a hair lower than the porch, so that nobody starts inside the floor */ }
  protected box(m: THREE.Vector3) { return m.x > -1 && m.x < FRONT + .15 && m.z > -1 && m.z < 67 && m.y > -3 && m.y < 20; }
  protected enters(m: THREE.Vector3) { return m.x > FRONT - 2.5 && m.x < FRONT - .05 && m.y > -.7 && m.y < 1.2 && DOORS.some(z => Math.abs(m.z - z) < DW / 2 + .2); }
  protected peek(e: THREE.Vector3) { return e.x > FRONT - .8 && Math.hypot(e.x - FRONT, e.z - 40) < 230; }
  private get ajar() { return Math.max(this.open[0] ?? 0, this.open[1] ?? 0); }
  protected sealed(e: THREE.Vector3) { return e.x < INNER - 3 || e.x < FRONT - .4 && this.ajar < .02; }
  protected adapt(at: number) { return at === 1 ? .5 : .15; }
  protected shadows(n: string) { return n === 'mast'; }
  protected seen(at: number, e: THREE.Vector3, on: Set<number>) {
    if (!this.inside) { if (this.ajar > .02 && e.x < FRONT + 14) on.add(1); else on.delete(0); return; }
    const d = Math.hypot(Math.max(VOID.x0 - e.x, 0, e.x - VOID.x1), Math.max(VOID.z0 - e.z, 0, e.z - VOID.z2)); on.add(1); if (at === 1) for (const i of [0, 2, 3]) on.add(i); else if (at === 0) { if (d < 14) on.add(2); if (d < 8) on.add(3); } else if (at === 2) { if (d < 9) on.add(0); if (d < 12) on.add(3); } else { if (d < 9) on.add(2); if (d < 5) on.add(0); }
  }
  /** From another floor, only what stands near the edge of the opening can be seen. */
  protected shows(x: number, y: number, z: number, e: THREE.Vector3) { const f = floorOf(y), g = floorOf(e.y - .2); if (f === g || y > CEIL[2]) return true; const m = zoneAt(e.x, e.y, e.z) === 1 ? 13 : 6.5; return x > VOID.x0 - m && x < VOID.x1 + m && z > VOID.z0 - m && z < VOID.z2 + m; }
  protected also(l: Leaf) { return l.group < 2; }
  protected after(day: number, lamp: number, st: number, L: THREE.Vector3, on: Set<number>) {
    if (!on.has(0)) this.light(0, day, lamp, st, L); if (this.backdrop) this.backdrop.visible = this.shut && this.eye.x > INNER - 26;
    const e = this.eye; this.throng?.draw(G.t, e, s => on.has(zoneAt(s.x, s.y + .6, s.z)) && this.shows(s.x, s.y + .3, s.z, e), (x, y, z, r) => this.framed(x, y, z, r));
  }
  protected mixed(i: number) { if (this.throng) for (const s of this.throng.all) if (s.p.zone === i || zoneAt(s.x, s.y + .8, s.z) === i) this.glow(i, s.x, s.y + 1, s.z, s.l); }
  protected made(b: OdeBuilt) {
    this.places = b.places; if (this.block) { G.phys.removeCollider(this.block, false); this.block = undefined; }
    { const m = new Mesh(), x = FRONT + 1.6; m.ink('perf', '#ffffff', .1, 0, DAY); m.quad([x, -.4, 28], [x, -.4, 48], [x, 5, 48], [x, 5, 28], [-1, 0, 0]); this.backdrop = new THREE.Mesh(this.geo(m.out()), material(this.S, this.zones[0].u, 'PANE')); this.backdrop.visible = false; this.group.add(this.backdrop); }
    const go = () => { if (!G.crowd?.mass?.vars.length) { setTimeout(go, 500); return; } this.throng = new Throng(b.places, this.group, this.S.gain); for (let i = 0; i < this.zones.length; i++) this.mixed(i); }; go();
  }
  /** Leaping over whatever is in the way. */
  private hop = (x: number, z: number) => Math.max(0, Math.sin(x * 1.3 + z * 1.7)) * .28;
  protected people(dt: number) {
    const T = this.throng; if (!T) return; T.update(dt, this.hop); for (const s of T.all) if (s.run && s.run.wait <= 0 && (G.t * 8 + s.ph * 8 | 0) % 4 === 0) { const i = zoneAt(s.x, s.y + .8, s.z); this.glow(i, s.x, s.y + 1, s.z, s.l); }
  }

  // ---------------- the great pizza run
  /** Everybody on the third floor drops everything and goes for the doors. Returns how many. */
  stampede() { const T = this.throng; if (!T) return 0; let n = 0; const up = (UPPER.z0 + UPPER.z1) / 2, dn = (STAIR.z0 + STAIR.z1) / 2, L = UPPER.l, m0 = UPPER.x + UPPER.t * UPPER.n[0]; T.all.forEach((s, i) => { if (s.p.p[1] < FLOORS[2] - .5 || s.out) return; const [x, y, z] = s.p.p, j = s.ph - .5, zz = up + j * 1.1, y2 = FLOORS[2], ym = FLOORS[1] + UPPER.r * UPPER.n[0], c = z < VOID.z0 ? [VOID.x1 + 1.6 + j, y2, VOID.z0 - 1.4 + j] : x < VOID.x0 ? [VOID.x0 - 1.4 + j, y2, VOID.z2 + 1.4 + j, VOID.x1 + 1.4 + j, y2, VOID.z2 + 1.2 + j] : z > VOID.z2 ? [VOID.x1 + 1.4 + j, y2, VOID.z2 + 1.2 + j] : [];
    const p = [x, y2, z, ...c, VOID.x1 + 1.2 + j, y2, zz, VOID.x1 - .1, y2, zz, m0 + L, ym, zz, m0, ym, zz, UPPER.x, FLOORS[1], zz, UPPER.x - 2.5, FLOORS[1], zz + j, VOID.x0 - 1.5 + j, FLOORS[1], VOID.z1 + 1.4 + j, VOID.x0 - 1.2 + j, FLOORS[1], dn + j, VOID.x0, FLOORS[1], dn + j * 1.4]; let sx = STAIR.x - STAIR.t * 35 - STAIR.l * 2, sy = FLOORS[1]; [15, 15, 5].forEach((k, e) => { sx += STAIR.t * k; sy -= STAIR.r * k; p.push(sx, sy, dn + j * 1.4); if (e < 2) { sx += STAIR.l; p.push(sx, sy, dn + j * 1.4); } }); p.push(STAIR.x + 5, 0, dn + j * 2, INNER - 1, 0, DOORS[i & 1] + j, FRONT + .8, 0, DOORS[i & 1] + j); void y; T.send(i, p, .2 + Math.hypot(x - VOID.x1, z - up) * .05 + s.ph * 2.6, 4.4 + s.ph * 1.6); n++; }); return n; }
  /** They come back, slower, with no pizza. */
  returnAll(but = -1) { const T = this.throng; T?.all.forEach((s, i) => { if (i === but || !s.out || s.p.saved || s.p.p[1] < FLOORS[2] - .5) return; const [x, y, z] = s.p.p, zz = (UPPER.z0 + UPPER.z1) / 2 + s.ph - .5; void y; T.send(i, [x, FLOORS[2], z, VOID.x1 + 1.3, FLOORS[2], zz, VOID.x1 - .1, FLOORS[2], zz, UPPER.x + UPPER.t * 14, FLOORS[1] + UPPER.r * 14, zz], s.ph * 14, 2.6 + s.ph, true); }); }

  // ---------------- things to do
  /** A seat nobody is in, or -1. */
  free(i: number) { return !!this.throng && !this.throng.full(i); }
  sitAt(i: number) { const c = this.places[i], w = this.world(...c.p, W); this.look = i; G.player.sit(w.x, w.y, w.z, c.r, true); } get seat() { return G.player.mode === 'sit' ? this.look : -1; }
  prompts(L: Prompt[]) {
    if (!this.inside) return; const m = this.me, by = (x: number, y: number, z: number) => Math.abs(m.y - y) < 1.2 ? Math.hypot(m.x - x, m.z - z) : 99, T = this.throng; let best = 1, k = -1, near = 1.15, who = -1; if (T) this.places.forEach((c, i) => { if (Math.abs(c.p[1] - m.y) > .6) return; const d = Math.hypot(c.p[0] - m.x, c.p[2] - m.z), s = T.all[i]; if (s.run) return; if (s.out) { if (d < best && (c.k === 'desk' || c.k === 'lounge' || c.k === 'bench')) { best = d; k = i; } } else if (d < near) { near = d; who = i; } });
    if (k >= 0) { const c = this.places[k]; if (c.saved) L.push({ label: 'Take this seat', d: best + .4, go: () => void G.ui.dialogue(['sign|' + NOTES[k % NOTES.length]], 'Somebody’s jacket') }); else L.push({ label: 'Sit down', d: best + .4, go: () => this.sitAt(k) }); }
    if (who >= 0) L.push({ label: 'Ask if this seat is free', d: near + 1.2, go: () => void G.ui.dialogue([BUSY[who % BUSY.length]], 'A student', undefined, 'Has not blinked in a while') });
    { const d = by(X(880), 0, Z(684)); if (d < 2.2) L.push({ label: 'Order a coffee', d, go: () => void this.coffee() }); } { const d = Math.min(by(X(306) + 1, FLOORS[1], Z(690)), by(X(306) + 1, FLOORS[1], Z(740)), by(X(306) + 1, FLOORS[1], Z(640))); if (d < 1.7) L.push({ label: 'Ask at the information desk', d, go: () => void this.ask() }); }
    for (const [x, z, s] of LIFTS) { const d = by(x + s * .8, FLOORS[this.floor], z); if (d < 1.4) { L.push({ label: 'Take the elevator', d, go: () => void this.ride(x + s * 1.1, z, s) }); break; } }
  }
  private async ride(x: number, z: number, s: number) { const from = this.floor, o = NAMES.map((n, i) => ({ n, i })).filter(q => q.i !== from).reverse(), k = await G.ui.dialogue(['sign|Which floor?'], 'Elevator', [...o.map(q => q.n), 'Stay here'], NAMES[from]); if (k < 0 || k >= o.length || !this.inside) return; const w = this.world(x, FLOORS[o[k].i] + .05, z, W); G.snd.ui('click'); G.player.teleport(w.x, w.y, w.z, s * Math.PI / 2); G.player.cy = s * Math.PI / 2 + Math.PI; G.ui.toast(o[k].n); }
  private async coffee() { const O = [['Drip coffee', 3], ['Latte', 5], ['Six shots, no questions', 9]] as const, k = await G.ui.dialogue(['them|Next. You are number four hundred and twelve.'], 'Barista', [...O.map(([n, c]) => `${n}, $${c}`), 'Nothing, thanks'], 'By George'); if (k < 0 || k >= O.length) return; if (G.econ.spend(O[k][1], O[k][0])) G.ui.toast(k === 2 ? 'You can hear colors.' : `${O[k][0]}, drunk standing up. There are no seats.`); }
  private async ask() { const k = await G.ui.dialogue(['them|Hi. If it is about a seat, no.'], 'Librarian', ['Is there really no seat?', 'Where are the books?', 'Nothing, thanks'], 'UW Libraries'); if (k === 0) await G.ui.dialogue(['them|We have more than a thousand of them. I have personally seen every one of them occupied since the second week.', 'them|The third floor is the quiet floor. Nobody up there has moved since Tuesday. We check on them.'], 'Librarian'); else if (k === 1) await G.ui.dialogue(['them|All on three. A to F at the south end, G and H on the west side, M to R at the north, S to Z in the northeast corner.', 'them|You would be the first to ask this quarter.'], 'Librarian'); }

  // ---------------- for the study-spot mission
  /** Someone in a seat or on the floor close to the player, or -1. */
  whom(r: number, ok: (i: number) => boolean) { const T = this.throng, m = this.me; let k = -1; if (T) T.all.forEach((s, i) => { if (s.out || s.run || Math.abs(s.y - m.y) > .8) return; const d = Math.hypot(s.x - m.x, s.z - m.z); if (d < r && ok(i)) { r = d; k = i; } }); return k; }
  /** The place nearest to a point. */
  placeAt(x: number, y: number, z: number) { let b = 2, k = -1; this.places.forEach((p, i) => { if (p.k === 'floor' || p.k === 'stand' || Math.abs(p.p[1] - y) > 1) return; const d = Math.hypot(p.p[0] - x, p.p[2] - z); if (d < b) { b = d; k = i; } }); return k; }
  /** The third floor without anyone, for whoever comes in after they have left. */
  vacate() { for (const s of this.throng?.all ?? []) if (s.p.p[1] > FLOORS[2] - .5) { s.run = undefined; s.out = true; } }
  /** Everyone on the third floor back in place. */
  settle() { for (const s of this.throng?.all ?? []) if (s.p.p[1] > FLOORS[2] - .5) { s.run = undefined; s.out = !!s.p.saved; [s.x, s.y, s.z] = s.p.p; s.r = s.p.r; } this.mixed(3); this.mixed(1); }
  private things: Record<string, THREE.InstancedMesh> = {};
  /** One loose piece of furniture on the third floor, placed as an instance so that its light is looked up where it stands. */
  private thing(n: string, at: [number, number, number, number] | null) { let m = this.things[n]; if (!m) { if (!at || !this.zones[3]) return; m = this.things[n] = new THREE.InstancedMesh(this.geo(PROPS[n].near().out()), this.zones[3].mat, 1); m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); } m.visible = !!at && this.zones[3].g.visible; if (at) { m.setMatrixAt(0, MX.makeRotationY(at[3]).setPosition(at[0], at[1], at[2])); m.instanceMatrix.needsUpdate = true; } }
  jacket(at: [number, number, number, number] | null) { this.thing('jacket', at); }
}
