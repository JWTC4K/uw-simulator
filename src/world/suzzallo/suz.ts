/** Suzzallo Library, inside. Loads when you come near, opens its doors, takes over collision and light while you are in, and hides the campus so that only the rooms are drawn. */
import * as THREE from 'three';
import { G, clamp } from '../../core/ctx';
import { BARE } from '../grass';
import { Indoor, W } from '../indoor';
import { Person, randomLook } from '../../npc/chars';
import { makeDeskClip } from '../../npc/desk';
import type { Prompt } from '../../game/game';
import { ORIGIN, TURN, toWorld, ZONES, FLOORS, F3, STOREY, zoneAt, cells } from './plan';
import type { Built } from './build';
import type { Chair, Leaf } from './parts';

interface Sitter { c: Chair; seed: number; p?: Person }
/** Doorways where the front doors stand, in metres along the front. */
const PORTAL = [-5.296, 0, 5.296], IN = -1.9, NAMES = ['Ground Floor', 'First Floor', 'Second Floor', 'Third Floor', 'Fourth Floor'];
{ const q = [[-3.4, -7.8], [-3.4, 7.8], [6, -7.8], [6, 7.8]].map(([x, z]) => toWorld(x, z)), X = q.map(c => c[0]), Z = q.map(c => c[1]); BARE.push([Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]); }

export class Suz extends Indoor<Built> {
  protected home: [number, number, number] = [10, .1, 1.4]; private chairs: Chair[] = []; private sit: Sitter[] = []; private pool: { p: Person; s?: Sitter }[] = []; private staff: Person[] = []; private tick = 0; private look = 0; private warned = false;
  constructor() { super({ n: 'Suzzallo Library', key: 'suzzallo', origin: ORIGIN, turn: TURN, zones: ZONES, zoneAt, cells, front: 'Suzzallo west front', mid: [0, 0], near: 190 }); }
  get floorName() { const y = this.me.y; return this.me.x < 31 && y > -1 && y < F3 - 1 ? 'First Floor' : NAMES[clamp(Math.floor((y + .6 - FLOORS[0]) / STOREY), 0, 4)]; }
  protected ground() { const L = Math.hypot(-235.23 + 224.36, 269.44 - 204.08), ux = (-235.23 + 224.36) / L, uz = (269.44 - 204.08) / L; return G.world.T.at(-224.36 + ux * L / 2 - uz * 2, 204.08 + uz * L / 2 + ux * 2) + .06; }
  protected box(m: THREE.Vector3) { return m.x > IN && m.x < 99 && Math.abs(m.z) < 39 && m.y > FLOORS[0] - 4 && m.y < F3 + 20; }
  protected enters(m: THREE.Vector3) { return m.x < 1 && m.y > -.7 && m.y < 1.2 && PORTAL.some(z => Math.abs(m.z - z) < 1.3); }
  protected peek(e: THREE.Vector3) { return Math.hypot(e.x + 2, e.z) < 75 && e.x < 3; }
  protected sealed(e: THREE.Vector3) { return e.x > IN + .3 && (e.x > 7.6 || e.x > 5.4 && Math.max(this.open[0], this.open[1], this.open[2]) < .02); }
  protected adapt(at: number, e: THREE.Vector3) { return at === 2 ? 1.5 : at === 1 && e.y > 5 ? .8 : at === 0 ? 1 : .1; }
  protected sunny(i: number, L: THREE.Vector3) { return (i !== 2 || L.x < .05) && i < 3; }
  protected shadows(n: string) { return /table|case|lantern|desk|carrel|round/.test(n); }
  protected seen(at: number, e: THREE.Vector3, on: Set<number>) {
    if (!this.inside) return; const rd = Math.max(this.open[10] ?? 0, this.open[11] ?? 0) > 0; if (at === 0) { on.add(1); on.add(4); } else if (at === 1) { if (e.y < F3 + 1) { on.add(0); on.add(4); on.add(5); } if (e.y > 2) on.add(6); if (rd) on.add(2); } else if (at === 2) { if (rd) { on.add(1); on.add(6); } } else { if (at === 4) { on.add(1); on.add(0); on.add(5); } if (at === 5) { on.add(1); on.add(4); } if (at === 6) { on.add(1); if (rd) on.add(2); } if (e.x > 60 && e.x < 69.5 && e.z > 2 && e.z < 13) { if (at > 3) on.add(at - 1); if (at < 7) on.add(at + 1); } }
  }
  protected also(l: Leaf, on: Set<number>) { return on.has(l.group > 9 ? 1 : 0); }
  protected after(day: number, lamp: number, st: number, L: THREE.Vector3, _on: Set<number>, at: number) { if (this.inside && at !== 2 && (at === 1 || at === 6) && this.eye.y > F3) this.light(2, day, lamp, st, L); }
  protected keep(k: Set<THREE.Object3D>) { for (const o of this.pool) k.add(o.p.root); for (const o of this.staff) k.add(o.root); }
  protected entered() { if (!this.warned) { this.warned = true; void this.hire(); } }
  protected people(dt: number) { this.study(dt); }
  protected made(b: Built) { // who studies where: about one chair in nine, never two shoulder to shoulder
    this.chairs = b.chairs; let q = 5; const rnd = () => (q = Math.imul(q, 48271) % 2147483647, (q & 0xffff) / 0xffff); for (const e of this.chairs) if (rnd() < .13 && !this.sit.some(o => o.c.p[1] === e.p[1] && Math.hypot(o.c.p[0] - e.p[0], o.c.p[2] - e.p[2]) < 1.3)) this.sit.push({ c: e, seed: 5000 + this.sit.length * 37 });
  }

  // ---------------- people
  private async hire() {
    try { await makeDeskClip(); for (const [i, [x, y, z, r]] of ([[12.35, 0, -4.4, -Math.PI / 2], [54.5, FLOORS[1], -7.0, 0], [14.3, 0, 10.5, 0]] as const).entries()) { const p = await Person.make(randomLook(9100 + i * 13, true)); this.world(x, y, z, p.root.position); p.root.rotation.y = TURN + r; p.play('Idle_Loop', 0); G.scene.add(p.root); this.staff.push(p); } for (let i = 0; i < 12; i++) { const p = await Person.make(randomLook(5000 + i * 37)); p.root.visible = false; G.scene.add(p.root); p.play('Sitting_Desk_Loop', 0); this.pool.push({ p }); await new Promise(q => setTimeout(q, 60)); } } catch (e) { console.warn('library people', e); }
  }
  /** Keeps a dozen students in the seats nearest to the player. */
  private study(dt: number) {
    if (!this.pool.length && !this.staff.length) return; const m = this.me, d2 = (s: Sitter) => (s.c.p[0] - m.x) ** 2 + ((s.c.p[1] - m.y) * 4) ** 2 + (s.c.p[2] - m.z) ** 2; if (this.inside && (this.tick -= dt) < 0) { this.tick = .6; const want = this.sit.filter(s => !this.taken(s.c)).sort((a, b) => d2(a) - d2(b)).slice(0, this.pool.length), idle = this.pool.filter(q => !q.s || !want.includes(q.s)); for (const s of want) { if (this.pool.some(q => q.s === s)) continue; const q = idle.pop(); if (!q) break; if (q.s && d2(q.s) < 81) continue; q.s = s; this.world(s.c.p[0], s.c.p[1], s.c.p[2], q.p.root.position); q.p.root.rotation.y = TURN + s.c.r; q.p.root.visible = true; } }
    for (const q of [...this.pool.map(o => o.p), ...this.staff]) { const r = q.root, show = this.inside && Math.abs(r.position.y - G.player.p.y) < 9; if (!show) { r.visible = false; continue; } r.visible = !this.pool.some(o => o.p === q && !o.s); if (!r.visible) continue; const d = r.position.distanceTo(G.cam.position); q.setLod(d < 9 ? 0 : 1); q.update(d < 25 ? dt : 0); }
  }
  private taken(c: Chair) { return this.look > 0 && this.chairs[this.look - 1] === c; }

  // ---------------- things to do
  /** A free chair beside the one the player is in. */
  beside() { const c = this.chairs[this.look - 1]; if (!this.inside || G.player.mode !== 'sit' || !c) return; const L = this.chairs.filter(e => e !== c && Math.abs(e.p[1] - c.p[1]) < .3 && Math.hypot(e.p[0] - c.p[0], e.p[2] - c.p[2]) < 2.6 && !this.pool.some(q => q.s?.c === e)).sort((a, b) => Math.hypot(a.p[0] - c.p[0], a.p[2] - c.p[2]) - Math.hypot(b.p[0] - c.p[0], b.p[2] - c.p[2]))[0]; return L && { p: this.world(...L.p), yaw: TURN + L.r }; }
  prompts(L: Prompt[]) {
    if (!this.inside) return; const m = this.me, P = G.player, by = (x: number, y: number, z: number) => Math.abs(m.y - y) < 1.2 ? Math.hypot(m.x - x, m.z - z) : 99; let best = .95, k = -1; this.chairs.forEach((c, i) => { if (Math.abs(c.p[1] - m.y) > .6) return; const d = Math.hypot(c.p[0] - m.x, c.p[2] - m.z); if (d < best && !this.pool.some(q => q.s?.c === c)) { best = d; k = i; } });
    if (k >= 0) { const c = this.chairs[k]; L.push({ label: 'Sit down', d: best + .6, go: () => { this.look = k + 1; const w = this.world(...c.p, W); P.sit(w.x, w.y, w.z, TURN + c.r, true); } }); }
    { const d = by(22.3, F3, 0); if (d < 2.6) L.push({ label: 'Look at the great book', d, go: () => void G.ui.dialogue(['sign|A photographic journey through Bhutan. Each page is about five feet by seven, and a copy weighs over a hundred pounds.', 'sign|It lies open in its oak case outside the Reading Room.'], 'The great book') }); }
    { const d = by(13.4, 0, 12.1); if (d < 2) L.push({ label: 'Order a coffee', d, go: () => void this.coffee() }); } { const d = by(10.6, 0, -4.5); if (d < 1.7) L.push({ label: 'Ask at the information desk', d, go: () => void this.ask() }); } { const d = by(54.5, FLOORS[1], -3.9); if (d < 2.6) L.push({ label: 'Ask at the reference desk', d, go: () => void this.ask() }); }
    for (const [i, y] of FLOORS.entries()) for (const x of [51.95, 54.45, 56.75]) { const d = by(x, y, 2.6); if (d < 1.4) { L.push({ label: 'Take the elevator', d, go: () => void this.ride(i, x) }); return; } }
  }
  private async ride(from: number, x: number) { const o = NAMES.map((n, i) => ({ n, i })).filter(q => q.i !== from).reverse(), k = await G.ui.dialogue(['sign|Which floor?'], 'Elevator', [...o.map(q => q.n), 'Stay here'], NAMES[from]); if (k < 0 || k >= o.length || !this.inside) return; const w = this.world(x, FLOORS[o[k].i] + .05, 2.1, W); G.snd.ui('click'); G.player.teleport(w.x, w.y, w.z, TURN + Math.PI); G.player.cy = TURN; G.ui.toast(o[k].n); }
  private async coffee() { const O = [['Drip coffee', 3], ['Latte', 5], ['Mocha', 6], ['Americano', 4]] as const, k = await G.ui.dialogue(['them|What can I get started for you?'], 'Barista', [...O.map(([n, c]) => `${n}, $${c}`), 'Nothing, thanks'], 'Suzzallo Espresso'); if (k < 0 || k >= O.length) return; if (G.econ.spend(O[k][1], O[k][0])) G.ui.toast(`${O[k][0]}, still too hot to drink.`); }
  private async ask() { const k = await G.ui.dialogue(['them|Hi. Looking for something?'], 'Librarian', ['The Reading Room', 'Books', 'Nothing, thanks'], 'UW Libraries'); if (k === 0) await G.ui.dialogue(['them|Third floor. Go through the lobby, up either side of the Grand Staircase, and the doors are on the west side of the landing.', 'them|People whisper in there. You will too.'], 'Librarian'); else if (k === 1) await G.ui.dialogue(['them|PB to PR is on two, DS to HA on three, A to DR on four. Government papers and maps are on the ground floor.', 'them|The elevators are at the back, past the reference desk.'], 'Librarian'); }
}
