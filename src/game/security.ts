/** Campus security. Local to each player: everyone has their own officers and their own stars.
 * Officers walk around near the player. A crime one of them sees adds a star, up to five, and every star keeps what the ones below it brought:
 * 1 they jog after you, 2 more of them sprint, 3 they come on Lemon scooters and bikes and dive at you, 4 they chase you in the university's hybrids, 5 the air force (patrol.ts).
 * Nobody gets hurt. Getting caught costs money: FINE plus a share of the wallet from FINE_CUT in econ.data.ts, never below zero.
 * Nobody can be tackled through a car. A driver is caught by being boxed in and brought to a stop.
 * Break line of sight long enough, stand in a crowd, or change clothes out of sight to lose them.
 * Officer Bramble is your nemesis: each catch promotes them and they get more dramatic. */
import { CARS, SECRET } from '../vehicles/models';
import { inside } from '../vehicles/bikes';
import type { Npc } from '../npc/crowd';
import { CLOTHES, LEMON_PAINT } from './gear';
import * as THREE from 'three';
import { G, clamp, damp, lerp, on } from '../core/ctx';
import { Person } from '../npc/chars';
import { CG, grp } from '../world/world';
import { FINE, FINE_CUT, NEMESIS_RANKS, TICKET } from './econ.data';
import { usd } from './econ';
import { Walker } from '../pals/walker';
import { push, type Box } from '../vehicles/hit';
import type { Still } from '../vehicles/crash';
import { endPose, ridePose, WRAP, type RideState } from '../vehicles/ride';
import { LIGHTBAR } from '../vehicles/prius';
import { Air, Beacon, Drop, Wheels, inView } from './patrol';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Route } from './route';

const V3 = THREE.Vector3, NAMES = ['Bramble', 'Okafor', 'Lindqvist', 'Pham', 'Dubois', 'Castellano', 'Nakamura', 'Olufemi', 'Kowalski', 'Reyes', 'Thistle'], SHAPES = ['m0', 'f0', 'm1', 'f1'], LOOK = { tint: '#1d2a44', pant: '#1a1d24' };
/** Seconds out of sight needed to lose them, by stars. */
const LOSE = [0, 7, 11, 15, 20, 26], MAX = 5;
/** How many come, by stars: on foot, on scooters and bikes, in cars. */
const FEET = [2, 2, 5, 5, 6, 8], RIDERS = [0, 0, 0, 3, 3, 3], CARS_N = [0, 0, 0, 0, 2, 3];
const NEWS = ['', 'They only want a word. And $40.', 'More of them, and they brought running shoes.', 'They unlocked the Lemon scooters.', 'They are getting the cars.', 'They called the air force. For this.'];
interface Cop { p: Person; n: string; x: number; z: number; y: number; yaw: number; tx: number; tz: number; retarget: number; sees: boolean; dive: number; nem: boolean; /** In somebody's hands, or in the air. */ away?: boolean; w: Walker; /** Way round buildings when the straight line is blocked. */ way: [number, number][]; plan: number; /** Progress check: where they were, when, and how long they may squeeze straight on after getting wedged. */ mk?: { x: number; z: number; t: number; push: number }; /** Coming down under a canopy. */ drop?: Drop; falling?: boolean; far: number }
interface Rider { /** Knocked off: tumbling, then getting up. */ down?: Npc; back?: number; p: Person; n: string; kind: 'scooter' | 'bike'; type: string; w: Wheels; veh?: { g: THREE.Group; free: () => void }; st: RideState; sees: boolean; on: boolean; gone: number }
interface Patrol { w: Wheels; veh: { g: THREE.Group; free: () => void }; lights: Beacon; col: RAPIER.Collider; sees: boolean; /** Seconds since it was called off. */ gone: number; out: number }

/** What officers go by: the outfit and what is worn over it, not the pet or the scooter trail. */
const clothes = () => JSON.stringify({ ...G.s.look, wear: (G.s.look.wear ?? 0) & CLOTHES });
export class Security {
  stars = 0; private cops: Cop[] = []; private riders: Rider[] = []; private cars: Patrol[] = []; private air = new Air(); private hidden = 0; private look = ''; private ready = false; private caught = 0; private bush = false; private bushT = 0; private seenAt = new V3(); private boxed = 0; private told = 0; private growing = false; private last = 0; private tickets = 0; private ticketT = 0; private seen = false;
  async init() {
    for (let i = 0; i < 4; i++) await this.hire(i);
    on('crime', e => this.crime(e.k, e.x, e.z)); this.look = clothes(); this.ready = true;
  }
  private person(i: number) { return Person.make({ shape: SHAPES[i % 4], outfit: 0, hair: i % 4, skin: (i * 2) % 6, ...LOOK }).then(p => { p.root.visible = false; G.scene.add(p.root); return p; }); }
  private async hire(i: number) { const p = await this.person(i); this.cops.push({ p, n: NAMES[i], x: 0, z: 0, y: 0, yaw: 0, tx: 0, tz: 0, retarget: 0, sees: false, dive: 0, nem: i === 0, w: new Walker(.34, 1), way: [], plan: 0, far: 0 }); }
  /** Dresses the extra officers one after the other the first time they are needed, so that nothing stutters. */
  private async grow() {
    if (this.growing) return; this.growing = true; try {
      while (this.cops.length < FEET[5]) await this.hire(this.cops.length);
      while (this.riders.length < RIDERS[5]) { const i = this.riders.length, p = await this.person(i + 8), kind = i === 1 ? 'bike' as const : 'scooter' as const; this.riders.push({ p, n: NAMES[i + 8], kind, type: kind === 'bike' ? 'ebike' : 'scooter', w: new Wheels({ len: 1.4, w: .5, base: 1.05, lock: .8, max: 11, acc: 5, brake: 9, two: true }), st: { roll: 0, lean: 0, speed: 0, pushing: 0, air: 0, trick: 0, t: 0, vy: 0, land: 0 }, sees: false, on: false, gone: 0 }); }
    } catch (e) { console.error(e); this.growing = false; }
  }
  /** Nemesis rank name, from how many times they have caught you. */
  private get rank() { return NEMESIS_RANKS[Math.min(NEMESIS_RANKS.length - 1, G.s.stats.nemesis ?? 0)]; }
  /** The player sits inside something with doors, or on a seat nobody can reach. */
  private get inCar() { return G.veh.cur?.kind === 'car'; }
  /** An officer within reach, for picking up or bowling over. take() stops them from acting, back() puts them on their feet again. */
  near(r: number, at: { x: number; y: number; z: number } = G.player.p) { const c = this.cops.find(c => c.p.root.visible && !c.away && !c.falling && Math.hypot(c.x - at.x, c.z - at.z) < r && Math.abs(c.y - at.y) < 2.2); return c ? { name: c.n, p: c.p, x: c.x, y: c.y, z: c.z, yaw: c.yaw, take: () => { c.away = true; c.dive = 0; }, back: (x: number, y: number, z: number) => { c.away = false; c.x = x; c.y = y; c.z = z; c.w.put(new V3(x, y, z), c.yaw); c.way = []; c.p.root.rotation.set(0, c.yaw, 0); if (this.stars) G.ui.bark(c.p.root, 'I have been a hat. I have been somebody’s hat.'); } } : null; }
  /** The security cars, for whatever else is on the road. */
  /** Patrol cars with their speed, for whoever stands in front of one. */
  wheels() { return this.cars.map(c => ({ ...c.w.box, v: c.w.v })); }
  boxes(skip?: Box): Box[] { return this.cars.map(c => c.w.box).filter(b => !skip || b.x !== skip.x || b.z !== skip.z); }
  private eye(c: { x: number; y: number; z: number }, far = 38) { const P = G.player.p, o = new V3(c.x, c.y + 1.6, c.z), d = new V3(P.x - c.x, P.y + 1.2 - o.y, P.z - c.z), l = d.length(); if (l > far || this.bush && l > 3.5) return false; d.divideScalar(l); return l < .6 || !G.phys.castRay(new G.R.Ray(o, d), l - .5, true, undefined, grp(CG.CHAR, CG.BUILD)); }
  /** Hands over the chase cars that were hit hard; another one is sent after them. */
  wrecked(hit: (b: Box & { v: number }) => boolean): Still[] { const o: Still[] = []; for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i], w = c.w; if (c.gone || !hit({ ...w.box, v: w.v })) continue; o.push({ type: 'police', color: '#ffffff', x: w.p.x, y: w.p.y, z: w.p.z, yaw: w.yaw, v: w.v }); c.lights.free(); c.veh.free(); G.phys.removeCollider(c.col, false); this.cars.splice(i, 1); } return o; }
  /** A crime at x, z: a star if an officer can see it. */
  crime(k: string, x: number, z: number) {
    if (G.rag.racing) return; // the street is closed for the race
    if (!this.ready) return; const close = (c: { x: number; z: number }, r = 38) => Math.hypot(c.x - x, c.z - z) < r, seen = this.cops.some(c => c.p.root.visible && !c.falling && close(c) && this.eye(c)) || this.riders.some(r => r.on && close(r.w.p) && r.sees) || this.cars.some(c => !c.gone && close(c.w.p, 60) && c.sees) || this.stars === MAX && this.air.sees(); if (!seen) return;
    this.hidden = 0; this.seenAt.set(x, 0, z); if (this.stars >= MAX || G.t - this.last < 1) return; this.last = G.t; this.stars++; void this.grow(); G.snd.ui('click'); G.ui.toast(`${k === 'steal' ? 'Security saw you take that car.' : 'Security saw that.'} ${NEWS[this.stars]}`, 'warn', '★'.repeat(this.stars));
  }
  private place(c: Cop, near: boolean) { const P = G.player.p; let x = 0, z = 0; for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, r = near ? 24 + Math.random() * 14 : 45 + Math.random() * 40; [x, z] = G.game.ped.snap(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r); if (!inView(x, z)) break; } this.stand(c, x, z); }
  private stand(c: Cop, x: number, z: number, y = G.world.T.at(x, z)) { c.x = c.tx = x; c.z = c.tz = z; c.y = y; c.p.root.visible = true; c.p.root.rotation.set(0, c.yaw, 0); c.w.put(new V3(x, y, z), 0); c.way = []; c.far = 0; c.dive = 0; }
  /** A spot for something on wheels: on a path, some way off and out of the picture. */
  private start(r: number): [number, number, number] { const P = G.player.p; let x = P.x, z = P.z; for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2; [x, z] = G.game.ped.snap(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r); if (!inView(x, z, 150) && Math.hypot(x - P.x, z - P.z) > r * .5) break; } return [x, z, Math.atan2(P.x - x, P.z - z)]; }
  update(dt: number) {
    if (!this.ready || !G.playing) return; if (G.rag.racing && this.stars) this.clear('Security waits until the race is over. Then forgets.'); const P = G.player, pp = P.p, T = G.world.T, n = FEET[this.stars], idle = !!G.game.scene || P.mode === 'busy', inCar = this.inCar, cur = G.veh.cur, safe = cur?.type === SECRET; if (this.stars > 1) void this.grow();
    // clothes changed while nobody watched: they are looking for someone else now
    const lk = clothes(); if (lk !== this.look) { this.look = lk; if (this.stars && !this.seen) { this.clear('New clothes. They walk right past you.'); } }
    // standing still inside a bush hides you from anyone who is not right on top of it
    if ((this.bushT -= dt) < 0) { this.bushT = .25; const was = this.bush; this.bush = this.stars > 0 && P.mode === 'foot' && P.speed < .5 && !!G.world.bush(pp.x, pp.z, .25); if (this.bush && !was) G.ui.toast('Hidden in the bush. Hold still.', 'note'); }
    let anySee = false, atCar = false; const mine: Box | null = inCar && cur ? { x: cur.pos.x, y: cur.pos.y, z: cur.pos.z, yaw: cur.yaw, l: 2.3, w: .95 } : null;
    this.cops.forEach((c, i) => {
      if (c.away) { c.sees = false; return; }
      if (idle) { c.p.root.visible = false; this.land(c); return; } const extra = i >= n; if (extra) { this.land(c); if (!c.p.root.visible) return; if (!inView(c.x, c.z, 60)) { c.p.root.visible = false; return; } }
      if (c.falling) { const q = new V3(c.x, c.y, c.z); if (c.drop!.fall(dt, c.p, q)) { c.falling = false; this.stand(c, q.x, q.z, q.y); G.ui.bark(c.p.root, LANDED[i % LANDED.length]); } c.x = q.x; c.y = q.y; c.z = q.z; c.sees = true; anySee = true; return; }
      // five stars: whoever is new or left behind comes back out of the helicopter
      if (!extra && this.stars === MAX && this.air.on && i >= 5 && (!c.p.root.visible || c.far > 6) && Math.hypot(this.air.p.x - pp.x, this.air.p.z - pp.z) < 70) { (c.drop ??= new Drop()).begin(this.air.p, this.near2(pp)); c.falling = true; c.far = 0; c.x = this.air.p.x; c.y = this.air.p.y - 3; c.z = this.air.p.z; c.p.root.visible = true; return; }
      const toP = Math.hypot(pp.x - c.x, pp.z - c.z); c.far = toP > 60 ? c.far + dt : 0; if (!extra && (!c.p.root.visible && !(this.stars === MAX && i >= 5) || toP > 160)) this.place(c, this.stars > 0); if (!c.p.root.visible) return;
      c.sees = this.stars > 0 && !extra && this.eye(c); if (c.sees) anySee = true;
      let sp = 1.3, clip = 'Walk_Loop';
      if (this.stars && !extra) { if (c.sees) { const k = mine ? 2.1 / (toP || 1) : 0; c.tx = lerp(pp.x, c.x, Math.min(1, k)); c.tz = lerp(pp.z, c.z, Math.min(1, k)); } else if ((c.retarget -= dt) < 0) { c.retarget = 2; c.tx = this.seenAt.x + (Math.random() - .5) * 20; c.tz = this.seenAt.z + (Math.random() - .5) * 20; } sp = this.stars === 1 ? 3.4 : 6.2; clip = this.stars === 1 ? 'Jog_Fwd_Loop' : 'Sprint_Loop'; }
      else if ((c.retarget -= dt) < 0 || Math.hypot(c.tx - c.x, c.tz - c.z) < 1) { c.retarget = 8 + Math.random() * 8; const a = extra ? Math.atan2(c.z - pp.z, c.x - pp.x) : Math.random() * Math.PI * 2; c.tx = pp.x + Math.cos(a) * (30 + Math.random() * 40); c.tz = pp.z + Math.sin(a) * (30 + Math.random() * 40); }
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
      // from three stars on: a flying tackle from a few metres out, but never at a car
      if (this.stars >= 3 && !inCar && !extra && c.sees && toP < 4.5 && !c.dive && G.t > this.caught) { c.dive = .001; if (G.t - this.told > 2.5) { this.told = G.t; G.ui.toast(c.nem ? `${this.rank} ${c.n}: "${DIVE[Math.min(DIVE.length - 1, G.s.stats.nemesis ?? 0)]}"` : `Officer ${c.n} dives!`, 'warn'); } }
      if (c.dive) { c.dive += dt; const k = Math.min(1, dt * 8); if (!inCar) { c.x = lerp(c.x, pp.x, k); c.z = lerp(c.z, pp.z, k); } c.p.play('Jump_Loop', .1); if (c.dive > .6) c.dive = 0; }
      else { this.step(c, d, sp, dt); c.p.play(c.w.v > .3 ? clip : 'Idle_Loop', .25); }
      for (const o of this.cops) if (o !== c && !c.dive && o.p.root.visible && !o.falling && !o.away) c.w.apart(o, .75);
      // a moving car goes past them, not through them
      if (mine) { const u = push({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, l: .3, w: .3 }, mine); if (u) { c.x += u.x; c.z += u.z; c.w.put(new V3(c.x, c.y, c.z), c.yaw); if (P.speed > 5 && Math.random() < dt * 6) G.ui.bark(c.p.root, 'Hey! That is a ticket too!'); } }
      if (c.dive) { c.y = lerp(c.y, T.at(c.x, c.z), damp(12, dt)); c.w.put(new V3(c.x, c.y, c.z), c.yaw); } c.p.root.position.set(c.x, c.y, c.z); c.p.root.rotation.y = c.yaw; c.p.setLod(toP < 16 ? 0 : toP < 45 ? 1 : 2); c.p.update(dt);
      if (extra || !this.stars || safe || Math.abs(pp.y - c.y) > 1.6) return; if (inCar) { if (toP < 3.4 && c.sees) atCar = true; } else if (toP < (c.dive ? 1.6 : 1.1) && (P.speed < 4.5 || c.dive) && G.t > this.caught) this.catch(c.n, c.nem);
    });
    this.riders.forEach((r, i) => { const s = this.ridden(r, i, dt, idle); if (s) anySee = true; if (s && inCar && r.w.p.distanceTo(pp) < 3.4) atCar = true; });
    if (this.drive(dt, idle, mine)) atCar = true; if (this.cars.some(c => c.sees)) anySee = true;
    const up = this.stars === MAX && !idle; this.air.update(dt, up, () => this.ticket()); if (up && !this.bush && this.air.sees()) anySee = true; this.ticketT -= dt; if (this.tickets && this.ticketT < 0) { G.econ.money(-this.tickets, 'Parking tickets, air-dropped'); this.tickets = 0; }
    G.snd.chase('siren', this.cars.reduce((v, c) => c.gone ? v : Math.max(v, 1 / (1 + c.w.p.distanceTo(G.cam.position) * .045)), 0)); G.snd.chase('rotor', this.air.on ? 1 / (1 + this.air.p.distanceTo(G.cam.position) * .018) : 0);
    // a driver is caught when they are brought to a stop with security at the door
    if (this.stars && inCar && !safe && atCar && P.speed < 1.6 && G.t > this.caught) { if (!this.boxed) G.ui.toast('They have you boxed in. Drive!', 'warn'); this.boxed += dt; if (this.boxed > 2.6) { const c = this.cops.reduce((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) < Math.hypot(b.x - pp.x, b.z - pp.z) ? a : b); this.catch(c.n, c.nem); } } else this.boxed = Math.max(0, this.boxed - dt * 1.5);
    this.seen = anySee; if (this.stars) { if (anySee) { this.hidden = 0; this.seenAt.copy(pp); } else { const crowd = G.crowd.list.filter(q => q.on && Math.hypot(q.x - pp.x, q.z - pp.z) < 3).length >= 3; this.hidden += dt * (crowd ? 2 : 1); if (this.hidden > LOSE[this.stars]) this.clear(crowd ? 'You blend into the crowd. Lost them.' : 'Lost them.'); } }
    G.ui.stars(this.stars, anySee);
  }
  private land(c: Cop) { if (c.falling) { c.falling = false; c.drop!.end(); c.p.root.visible = false; } }
  /** Somewhere open close to the player for a landing. */
  private near2(p: THREE.Vector3) { for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28, r = 6 + Math.random() * 7, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!G.phys.castRay(new G.R.Ray({ x, y: p.y + 45, z }, { x: 0, y: -1, z: 0 }), 43, true, undefined, grp(CG.CHAR, CG.BUILD))) return new V3(x, p.y, z); } return p.clone(); }
  /** Three stars: officers on Lemon scooters and bikes. Returns whether this one sees the player. */
  private ridden(r: Rider, i: number, dt: number, idle: boolean) {
    const P = G.player, pp = P.p, want = i < RIDERS[this.stars] && !idle, off = () => { endPose(r.p); r.p.inner.position.set(0, 0, 0); r.p.inner.rotation.set(0, 0, 0); r.p.root.visible = false; r.veh?.free(); r.veh = undefined; r.on = r.sees = false; }; if (!want && !r.on) return false; r.gone = want ? 0 : r.gone + dt;
    if (!want && (idle || r.gone > 12 || !inView(r.w.p.x, r.w.p.z, 70))) { off(); return false; } if (!r.on) { r.on = true; r.veh = G.veh.spare(r.type, LEMON_PAINT); G.scene.add(r.veh.g); r.p.root.visible = true; r.w.put(...this.start(55 + i * 12)); }
    if (r.down) return this.floored(r, dt); if (this.runOver(r)) return false;
    const w = r.w, d = w.p.distanceTo(pp); if (want && (d > 170 || w.lost > 5 && !inView(w.p.x, w.p.z))) w.put(...this.start(60)); r.sees = want && this.eye(w.p, 46); const v = P.v, lead = clamp(d / 14, 0, .8), to = !want ? w.p.clone().add(w.p.clone().sub(pp).setY(0).setLength(60)) : r.sees ? new V3(pp.x + (G.veh.cur ? Math.sin(P.yaw) * P.speed : v.x) * lead, pp.y, pp.z + (G.veh.cur ? Math.cos(P.yaw) * P.speed : v.z) * lead) : this.seenAt.clone();
    w.go(dt, to, want ? 12.2 : 7, this.inCar ? 2.6 : .2); for (const q of this.riders) if (q !== r && q.on) { const dx = w.p.x - q.w.p.x, dz = w.p.z - q.w.p.z, l = Math.hypot(dx, dz); if (l < 1.3 && l > .01) { w.p.x += dx / l * (1.3 - l) * .4; w.p.z += dz / l * (1.3 - l) * .4; } }
    const g = r.veh!.g, b = G.veh.baked(r.type), s = r.st; g.position.copy(w.p); g.rotation.set(w.pitch, w.yaw, -w.lean, 'YXZ'); s.roll = w.roll / (b.ax?.[2] ?? .13); s.lean = w.lean; s.speed = Math.abs(w.v); s.t = G.t; const a = (g.children[0] as THREE.InstancedMesh).geometry.attributes.aRoll as THREE.InstancedBufferAttribute; a.array[0] = s.roll % WRAP; a.needsUpdate = true; r.p.setLod(d < 16 ? 0 : d < 45 ? 1 : 2); r.p.play('Idle_Loop', .2); r.p.update(dt); r.p.stands(false); ridePose(r.p, r.kind, b, g, s);
    if (want && d < 1.7 && !this.inCar && P.speed < 9 && G.t > this.caught && Math.abs(pp.y - w.p.y) < 1.6) this.catch(r.n, false); return r.sees;
  }
  /** A car catches an officer on a scooter: both fly. */
  private runOver(r: Rider) {
    const at = r.w.p, cur = G.veh.cur, P = G.player, by = (b: Box, vx: number, vz: number) => { const sp = Math.hypot(vx, vz); if (sp < 4 || !inside(b, at.x, at.y, at.z, .35)) return false; const k = Math.min(1, 26 / sp), v = new V3(vx * k, 3 + sp * k * .25, vz * k); G.veh.loose.toss(r.type, LEMON_PAINT, at.x, at.y, at.z, r.w.yaw, new V3(v.x * .8 + Math.random() * 3 - 1.5, v.y * .8, v.z * .8 + Math.random() * 3 - 1.5)); r.veh?.free(); r.veh = undefined; r.sees = false;
      const n = r.down = { on: true, p: r.p, x: at.x, y: at.y, z: at.z, yaw: r.w.yaw, act: 'idle', until: 0, look: { shape: 'm0' } } as unknown as Npc; G.rag.hit(n, v, false, true); if (!G.rag.has(n)) { r.down = undefined; return false; } endPose(r.p); r.p.inner.position.set(0, 0, 0); r.p.inner.rotation.set(0, 0, 0); G.snd.crash(.6); P.shake = Math.max(P.shake, .3); return true; };
    if (cur?.kind === 'car') { const c = CARS[cur.type]; if (by({ x: cur.pos.x, y: cur.pos.y, z: cur.pos.z, yaw: cur.yaw, l: c.len / 2, w: c.w / 2 }, Math.sin(cur.yaw) * cur.speed, Math.cos(cur.yaw) * cur.speed)) return true; } for (const m of G.veh.movers(at.x, at.z)) if (by(m, m.vx, m.vz)) return true; return false;
  }
  private floored(r: Rider, dt: number) { const n = r.down!; r.p.play('Idle_Loop', .2); r.p.root.position.set(n.x, n.y, n.z); r.p.root.rotation.set(0, n.yaw, 0); r.p.update(dt); if (G.rag.has(n)) return false; if (!r.back) { r.back = G.t + 1.6; G.ui.bark(r.p.root, OFF[(Math.random() * OFF.length) | 0]); } if (G.t < r.back) return false; r.down = r.back = undefined; r.w.put(n.x, n.z, n.yaw); r.veh = G.veh.spare(r.type, LEMON_PAINT); G.scene.add(r.veh.g); return false; }
  /** Four stars: the hybrids. They go anywhere, push a car into a corner and let an officer out next to someone on foot. Returns whether one stands against the player's car. */
  private drive(dt: number, idle: boolean, mine: Box | null) {
    const P = G.player, pp = P.p, want = idle ? 0 : CARS_N[this.stars]; let at = false;
    while (this.cars.filter(c => !c.gone).length < want) { const old = this.cars.find(c => c.gone); if (old) { old.gone = 0; continue; } const veh = G.veh.spare('police', '#ffffff'), w = new Wheels({ len: 4.46, w: 1.78, base: 2.7, lock: .62, max: 24, acc: 7.5, brake: 13 }); w.put(...this.start(70 + this.cars.length * 18)); G.scene.add(veh.g); this.cars.push({ w, veh, lights: new Beacon(veh.g, LIGHTBAR), col: G.phys.createCollider(G.R.ColliderDesc.cuboid(.88, .62, 2.2).setCollisionGroups(grp(CG.CAR, CG.CHAR | CG.CAR))), sees: false, gone: 0, out: 3 }); }
    let live = 0; for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i], w = c.w, d = Math.hypot(w.p.x - pp.x, w.p.z - pp.z); if (c.gone || ++live > want) { c.gone += dt; if (idle || c.gone > 14 || !inView(w.p.x, w.p.z, 110)) { c.lights.free(); c.veh.free(); G.phys.removeCollider(c.col, false); this.cars.splice(i, 1); continue; } }
      if (!c.gone && (d > 230 || w.lost > 5 && !inView(w.p.x, w.p.z))) w.put(...this.start(80)); c.sees = !c.gone && this.eye(w.p, 70); const sp = mine ? P.speed : 0, lead = clamp(d / 22, 0, 1.1), to = c.gone ? w.p.clone().add(w.p.clone().sub(pp).setY(0).setLength(90)) : c.sees ? new V3(pp.x + Math.sin(P.yaw) * sp * lead, pp.y, pp.z + Math.cos(P.yaw) * sp * lead) : this.seenAt.clone(); if (c.sees && this.cars.length > 1 && d < 25) { const k = (i - (this.cars.length - 1) / 2) * 3.4; to.x += Math.cos(P.yaw) * k; to.z -= Math.sin(P.yaw) * k; }
      w.go(dt, to, c.gone ? 10 : c.sees ? 25 : 15, mine ? 1.5 : 6.5); if (mine && !c.gone) { const u = push(w.box, mine); if (u) { w.p.x += u.x; w.p.z += u.z; if (w.v > 4) { G.snd.crash(Math.min(.6, w.v / 24)); P.shake = Math.max(P.shake, .2); } w.v *= .4; } if (d < 5.6) at = true; }
      for (const q of this.cars) if (q !== c) { const u = push(w.box, q.w.box); if (u) { w.p.x += u.x * .5; w.p.z += u.z * .5; } }
      c.veh.g.position.copy(w.p); c.veh.g.rotation.set(w.pitch, w.yaw, w.lean, 'YXZ'); const m = (c.veh.g.children[0] as THREE.InstancedMesh).geometry.attributes, R = m.aRoll as THREE.InstancedBufferAttribute, S = m.aSteer as THREE.InstancedBufferAttribute; R.array[0] = w.roll / .315 % WRAP; S.array[0] = w.steer; R.needsUpdate = S.needsUpdate = true; c.lights.update(G.t + i * .13, !c.gone); c.col.setTranslation({ x: w.p.x, y: w.p.y + .82, z: w.p.z }); c.col.setRotation({ x: 0, y: Math.sin(w.yaw / 2), z: 0, w: Math.cos(w.yaw / 2) });
      // someone on foot: an officer who is far behind gets out of the car instead
      if (!c.gone && !mine && c.sees && d < 13 && Math.abs(w.v) < 3 && (c.out -= dt) < 0) { const q = this.cops.slice(0, FEET[this.stars]).find(q => !q.away && !q.falling && !q.sees && Math.hypot(q.x - pp.x, q.z - pp.z) > 22 && !inView(q.x, q.z)); if (q) { c.out = 5; this.stand(q, w.p.x + Math.cos(w.yaw) * 1.5, w.p.z - Math.sin(w.yaw) * 1.5, w.p.y); G.ui.bark(q.p.root, 'Out of the car. Me, I mean. I am out of the car.'); } }
    } return at;
  }
  /** Straight at the target while the way is clear, otherwise along the footpaths. The walker bends around whatever is right in front. */
  private step(c: Cop, d: number, sp: number, dt: number) {
    const to = new V3(c.tx, c.y, c.tz); if ((c.plan -= dt) < 0) { c.plan = .8 + Math.random() * .4; const dir = to.clone().sub(c.w.p).setY(0), l = dir.length(); dir.normalize(); const open = l < 1 || !G.phys.castRay(new G.R.Ray({ x: c.w.p.x, y: c.w.p.y + 1, z: c.w.p.z }, dir), l, true, undefined, grp(CG.CHAR, CG.BUILD)); if (open) c.way = []; else if (!c.way.length || c.w.lost > 1) { const r: Route | null = G.game.ped.find(c.w.p.x, c.w.p.z, c.tx, c.tz); c.way = r ? r.p.slice() : []; } }
    while (c.way.length && Math.hypot(c.way[0][0] - c.w.p.x, c.way[0][1] - c.w.p.z) < 1.4) c.way.shift(); if (c.way.length) to.set(c.way[0][0], c.y, c.way[0][1]);
    // swinging left and right in front of a corner counts as walking for the walker, so real progress is measured here
    const m = c.mk ??= { x: c.w.p.x, z: c.w.p.z, t: 1, push: 0 }; if ((m.t -= dt) < 0) { if (d > 2 && c.w.v > 1 && Math.hypot(c.w.p.x - m.x, c.w.p.z - m.z) < .6) m.push = 1.2; m.x = c.w.p.x; m.z = c.w.p.z; m.t = 1; }
    if (m.push > 0) { m.push -= dt; const l = Math.hypot(to.x - c.w.p.x, to.z - c.w.p.z) || 1, s = Math.min(l, 1.6 * dt); c.w.p.x += (to.x - c.w.p.x) / l * s; c.w.p.z += (to.z - c.w.p.z) / l * s; c.w.yaw = Math.atan2(to.x - c.w.p.x, to.z - c.w.p.z); c.w.p.y = G.world.T.at(c.w.p.x, c.w.p.z); }
    else if (d > .6) c.w.go(dt, to, sp, .3, false); else c.w.v = 0; if (c.w.lost > 4) { c.w.lost = 0; c.retarget = 0; if (!this.stars) this.place(c, false); } c.x = c.w.p.x; c.z = c.w.p.z; c.y = c.w.p.y; c.yaw = c.w.yaw;
  }
  /** One ticket out of the sky landed on the player. They are added up and taken off the wallet together. */
  private ticket() { if (this.tickets >= TICKET * 5) return; const t = Math.min(TICKET, G.s.money - this.tickets); if (t <= 0) return; if (!this.tickets) this.ticketT = 1.6; this.tickets += t; G.snd.foot('jump', .5); }
  private catch(name: string, nem: boolean) {
    const P = G.player, n = this.stars, cut = Math.round(G.s.money * FINE_CUT[n]), fine = Math.min(G.s.money, FINE[n] + cut), car = this.inCar; this.caught = G.t + 6; this.boxed = 0; if (G.veh.cur) { if (car) G.veh.cur.speed = 0; else G.veh.leave(true); } if (fine) G.econ.money(-fine, `Fine from Officer ${name}`);
    let line = `Officer ${name} ${car ? 'writes it on your windshield' : 'catches you'}. Fine: ${usd(fine)}.`; if (nem) { const r = this.rank; G.s.stats.nemesis = (G.s.stats.nemesis ?? 0) + 1; line = `${r} ${name}: "${CATCH[Math.min(CATCH.length - 1, G.s.stats.nemesis - 1)]}" Fine: ${usd(fine)}. Promoted to ${this.rank}.`; } if (cut > 0 && fine > FINE[n]) line += ` ${WHY[n]}`;
    P.shake = .4; G.snd.fall(car ? .4 : 1); G.ui.banner(car ? 'Pulled over' : 'Caught', line, true); this.clear(''); void G.game.save();
  }
  private clear(msg: string) { if (msg && this.stars >= 2 && !G.rag.racing) G.secret?.escaped(); this.stars = 0; this.hidden = this.boxed = 0; for (const c of this.cops) { c.dive = 0; c.retarget = 0; this.land(c); } if (msg) G.ui.toast(msg, 'note'); }
}
const DIVE = ['Stop right there!', 'Not this time!', 'For the badge!', 'I HAVE TRAINED FOR THIS MOMENT!', 'TELL MY MOTHER I WAS BRAVE!'];
const CATCH = ['Gotcha. Rules are rules.', 'We meet again.', 'Every time. EVERY TIME.', 'I knew you would come back. I always know.', 'They gave me a medal for you. A MEDAL.', 'This campus is mine. MINE.'];
const OFF = ['That scooter had eleven minutes left on it!', 'Assaulting an officer. And a Lemon.', 'I am fine. The form for this is not fine.', 'Unlocking another one. On your account.'];
const LANDED = ['Your parking has expired!', 'That was so high. Why was that so high?', 'Do you know how much this parachute costs? You will.', 'I signed up to unlock bikes!'];
/** Why the fine takes a share of the wallet, by stars. */
const WHY = ['', '', 'Includes running shoes.', 'Includes scooter unlock fees.', 'Includes hybrid battery wear.', 'Includes jet fuel.'];
