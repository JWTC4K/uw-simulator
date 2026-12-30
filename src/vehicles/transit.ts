/** Dawg Metro route 45: two buses looping the U District (Brooklyn, NE 45th, 15th Ave, NE 42nd) with four stops.
 * Shared without any server state: where each bus is comes from the clock (the server's when online), so everyone sees the same bus at the same place.
 * Board at a stop while the bus waits (E at the front door). Inside you can walk the aisle, sit (E by a seat) and get off at any stop (E by a door).
 * Riders send their world position with mode 'transit', the bus number and their seat, and others place them on their own copy of the bus. */
import * as THREE from 'three';
import { glide } from './crash';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, angDiff, clamp } from '../core/ctx';
import { CG, grp } from '../world/world';
import type { Prompt } from '../game/game';
import { U } from '../world/materials';
import { Person, type Look } from '../npc/chars';
import { busLights, busMaker, busStop, DOORS, FLOOR, LAP, LEN, SEATS, WID, type BusView } from './busmodel';

const V3 = THREE.Vector3, SPEED = 9, ACC = 1.5, DWELL = 12, BUSES = 2;
/** The loop, centre of the street at each corner; each side's half width and how far from its centre the bus drives: the kerb lane, so it pulls up right at the pavement. Then the stops (name, nearest point). */
const CORNERS: [number, number][] = [[-658, -34.5], [-657.8, -362.6], [-481.3, -361.9], [-481.9, -32.8]], SIDES: [number, number][] = [[4.45, 2.9], [7.1, 5.2], [7.1, 5.2], [4.45, 2.9]];
const STOPS: [string, number, number][] = [['Brooklyn & 43rd', -656, -166], ['The Ave & 45th', -588, -357], ['15th & 43rd', -487, -151], ['The Ave & 42nd', -552, -37]];
/** Who is at the wheel and who rides along: made when the player comes near, hidden when far. Riders keep off the first free seats. */
const DRIVERS: Look[] = [{ shape: 'm1', outfit: 1, hair: 1, skin: 2, hairTint: '#85858c', tint: '#4b2e83', pant: '#1d1f26', h: 1 }, { shape: 'f1', outfit: 1, hair: 2, skin: 4, hairTint: '#3a2e29', tint: '#4b2e83', pant: '#1d1f26', h: .98 }];
const RIDERS: [Look, number][][] = [[[{ shape: 'f0', outfit: 0, hair: 4, skin: 3, hairTint: '#3a2e29', tint: '#c9e0cf', h: .97 }, 11], [{ shape: 'm0', outfit: 2, hair: 2, skin: 1, hairTint: '#8f6640', tint: '#ffe9c9', h: 1 }, 17]], [[{ shape: 'm0', outfit: 0, hair: 3, skin: 4, hairTint: '#3a2e29', tint: '#d8c9ff', h: 1.02 }, 9], [{ shape: 'f0', outfit: 3, hair: 1, skin: 2, hairTint: '#6b4a2e', tint: '#cfd8e0', h: .98 }, 20]]];

interface Leg { from: number; to: number; t0: number; T: number }
class Route {
  pts: THREE.Vector3[] = []; acc: number[] = []; L = 0; legs: Leg[] = []; lap = 0; stops: number[] = [];
  constructor() {
    // inset each side into its kerb lane (the inside of the loop is the right-hand side), and round the corners
    const c = CORNERS.map(([x, z]) => new V3(x, 0, z)), mid = c.reduce((a, b) => a.add(b), new V3()).multiplyScalar(1 / c.length), ins = c.map((p, i) => { const before = SIDES[(i + 3) % 4][1], after = SIDES[i][1], [x, z] = i % 2 ? [before, after] : [after, before]; return p.clone().add(new V3(Math.sign(mid.x - p.x) * x, 0, Math.sign(mid.z - p.z) * z)); });
    const R = 9; for (let i = 0; i < ins.length; i++) { const a = ins[(i + ins.length - 1) % ins.length], b = ins[i], n = ins[(i + 1) % ins.length], da = b.clone().sub(a).normalize(), dn = n.clone().sub(b).normalize(); for (let k = 0; k <= 6; k++) { const t = k / 6, p0 = b.clone().addScaledVector(da, -R), p2 = b.clone().addScaledVector(dn, R); this.pts.push(p0.multiplyScalar((1 - t) ** 2).add(b.clone().multiplyScalar(2 * t * (1 - t))).add(p2.multiplyScalar(t * t))); } }
    this.pts.push(this.pts[0].clone()); this.acc = [0]; for (let i = 1; i < this.pts.length; i++) this.acc.push(this.acc[i - 1] + this.pts[i].distanceTo(this.pts[i - 1])); this.L = this.acc.at(-1)!;
    this.stops = STOPS.map(([, x, z]) => this.near(x, z)).sort((a, b) => a - b); let t = 0;
    for (let i = 0; i < this.stops.length; i++) { const a = this.stops[i], b = i + 1 < this.stops.length ? this.stops[i + 1] : this.stops[0] + this.L, d = b - a, T = d / SPEED + SPEED / ACC; this.legs.push({ from: a, to: b, t0: t + DWELL, T }); t += DWELL + T; } this.lap = t;
  }
  near(x: number, z: number) { let b = 0, bd = 1e9; for (let i = 0; i < this.pts.length - 1; i++) { const p = this.pts[i], q = this.pts[i + 1], s = q.clone().sub(p), l = s.length(), k = clamp(((x - p.x) * s.x + (z - p.z) * s.z) / (l * l), 0, 1), d = Math.hypot(p.x + s.x * k - x, p.z + s.z * k - z); if (d < bd) { bd = d; b = this.acc[i] + l * k; } } return b; }
  at(s: number, o = new V3()) { s = ((s % this.L) + this.L) % this.L; let i = 1; while (i < this.acc.length - 1 && this.acc[i] < s) i++; const k = (s - this.acc[i - 1]) / (this.acc[i] - this.acc[i - 1] || 1); return o.lerpVectors(this.pts[i - 1], this.pts[i], k); }
  /** Distance along the loop at a time in seconds, and the stop it is waiting at (or -1). */
  where(t: number) {
    t = ((t % this.lap) + this.lap) % this.lap; for (const [i, g] of this.legs.entries()) { if (t < g.t0) { if (t >= g.t0 - DWELL) return { s: g.from, stop: i }; } else if (t < g.t0 + g.T) { const u = t - g.t0, ta = SPEED / ACC, d = g.to - g.from, cruise = g.T - 2 * ta; let s: number; if (u < ta) s = .5 * ACC * u * u; else if (u < ta + cruise) s = .5 * ACC * ta * ta + SPEED * (u - ta); else { const r = g.T - u; s = d - .5 * ACC * r * r; } return { s: g.from + s, stop: -1 }; } }
    return { s: this.stops[0], stop: 0 };
  }
}
const route = new Route();
/** The driver or a passenger, after somebody has driven into the bus. */
const OUCH = ['Hey! This is a bus!', 'It is twelve metres long. How did you miss it?', 'My coffee!', 'We are still on schedule, everyone.', 'That is coming out of somebody’s tuition.', 'I just had this one washed.'];

interface Bus { g: THREE.Group; v: BusView; open: number; roll: number; last: number; crew?: { p: Person; seat: number }[]; col: RAPIER.RigidBody | null; /** Speed over the ground. */ sp: number; /** How it rocks on its springs after a knock: lean, nose, and how fast each moves. */ rock: [number, number, number, number]; hurt: number; smoke: number; cross: number; p: THREE.Vector3; yaw: number; pitch: number; stop: number; s: number; m: THREE.Matrix4 }
export class Transit {
  buses: Bus[] = []; /** On board: which bus, local x and z, seat or -1. */ on: { b: number; x: number; z: number; seat: number; yaw: number } | null = null; private walk = 0; private want = 0;
  /** Moves the solid bodies of the buses towards where the buses are drawn. */
  glide(left: number) { for (const b of this.buses) if (b.col) glide(b.col, b.p, b.g.quaternion, left); }
  get clock() { return (G.net.on ? G.net.now() : Date.now()) / 1000; }
  init() {
    const make = busMaker(); for (let i = 0; i < BUSES; i++) { const v = make(), g = v.g; G.scene.add(g); const body = G.phys.createRigidBody(G.R.RigidBodyDesc.kinematicPositionBased()); G.phys.createCollider(G.R.ColliderDesc.cuboid(WID / 2, 1.4, LEN / 2).setTranslation(0, 1.6, 0).setFriction(.3).setRestitution(.3).setCollisionGroups(grp(CG.CAR, CG.CHAR | CG.CAR | CG.RAG)), body); this.buses.push({ g, v, open: 0, roll: 0, last: 0, col: body, sp: 0, rock: [0, 0, 0, 0], hurt: 0, smoke: 0, cross: 0, p: new V3(), yaw: 0, pitch: 0, stop: -1, s: 0, m: new THREE.Matrix4() }); }
    for (const [n, x, z] of STOPS) { const s = route.near(x, z), p = route.at(s), q = route.at(s + 1), d = q.clone().sub(p).normalize(), r = new V3(-d.z, 0, d.x), st = busStop(n), sh = st.g, [hw, lane] = SIDES[Math.abs(d.x) > .7 ? d.x > 0 ? 1 : 3 : d.z < 0 ? 0 : 2]; this.stops.push({ at: sh.position, s, board: st.board }); /* the pole stands by the front door of a waiting bus */ sh.position.copy(p).addScaledVector(d, 2.1).addScaledVector(r, hw - lane + 1.2); sh.position.y = G.world.T.at(sh.position.x, sh.position.z); sh.rotation.y = Math.atan2(d.x, d.z); G.scene.add(sh);
      const turn = new THREE.Quaternion().setFromEuler(sh.rotation), solid = G.phys.createRigidBody(G.R.RigidBodyDesc.fixed().setTranslation(sh.position.x, sh.position.y, sh.position.z).setRotation(turn)); for (const [w, h, l, X, Y, Z] of [[.06, 2.3, 3.9, -.75, 1.15, 0], [1.05, 1.8, .06, -.2, 1.2, -1.9], [.42, .5, 2.5, -.42, .25, -.45], [.1, 3.1, .1, .95, 1.55, 2.5], [.48, .85, .48, -.5, .42, 2.45]]) G.phys.createCollider(G.R.ColliderDesc.cuboid(w / 2, h / 2, l / 2).setTranslation(X, Y, Z).setCollisionGroups(grp(CG.PROP, 0xffff)), solid); }
  }
  /** A bus's place at a time: centre, yaw, pitch, the stop it waits at. */
  pose(i: number, t: number, o: { p: THREE.Vector3; yaw: number; pitch: number; stop: number; s: number }) {
    const w = route.where(t + i * route.lap / BUSES), T = G.world.T, f = route.at(w.s + LEN * .4), b = route.at(w.s - LEN * .4); o.p.lerpVectors(f, b, .5); const yf = T.at(f.x, f.z), yb = T.at(b.x, b.z); o.p.y = (yf + yb) / 2; o.yaw = Math.atan2(f.x - b.x, f.z - b.z); o.pitch = -Math.atan2(yf - yb, LEN * .8); o.stop = w.stop; o.s = w.s; return o;
  }
  /** Is this point, going this way, in the lane the buses use? */
  inLane(x: number, z: number, dx: number, dz: number) { const s = route.near(x, z), p = route.at(s), q = route.at(s + 1), l = q.distanceTo(p) || 1; return Math.hypot(p.x - x, p.z - z) < 3.2 && ((q.x - p.x) * dx + (q.z - p.z) * dz) / l > .7; }
  /** Bus-local to world. */
  private world(b: Bus, x: number, y: number, z: number, o = new V3()) { return o.set(x, y, z).applyMatrix4(b.m); }
  update(dt: number) {
    const t = this.clock; busLights(U.uNight.value); if ((this.tick -= dt) < 0) { this.tick = 2; this.boards(); }
    for (const [i, b] of this.buses.entries()) { this.pose(i, t, b); b.g.position.copy(b.p); this.sway(b, dt); b.g.rotation.set(b.pitch + b.rock[1], b.yaw, b.rock[0], 'YXZ'); b.g.updateMatrixWorld(); b.m.copy(b.g.matrixWorld); const far = b.p.distanceTo(G.player.p) > 400; b.g.visible = !far;  this.dress(b, i, far, dt); }
    const o = this.on; if (!o) return; const P = G.player, b = this.buses[o.b], I = G.input;
    if (o.seat < 0) {
      const a = I.axis(), sn = Math.sin(P.cy), cs = Math.cos(P.cy), wx = -sn * a.y + cs * a.x, wz = -cs * a.y - sn * a.x, cb = Math.cos(b.yaw), sb = Math.sin(b.yaw), mx = wx * cb - wz * sb, mz = wx * sb + wz * cb, m = Math.hypot(mx, mz);
      if (m > .1) { const sp = 1.6 * Math.min(1, m); o.x += mx / m * sp * dt; o.z += mz / m * sp * dt; o.yaw = Math.atan2(mx, mz); this.walk = 1; } else this.walk = 0;
      // the aisle, plus the space by the front door and the back door
      const wide = o.z > 4.05 || (o.z > -.6 && o.z < .6); o.x = clamp(o.x, wide ? -1.02 : -.3, wide && o.z < 1.1 ? .3 : o.z > 3.95 ? .02 : .3); o.z = clamp(o.z, -4.85, 4.95);
      P.person.play(this.walk ? 'Walk_Loop' : 'Idle_Loop', .2);
    } else P.person.play('Sitting_Idle_Loop', .3);
    const sx = o.seat >= 0 ? SEATS[o.seat][0] : o.x, sz = o.seat >= 0 ? SEATS[o.seat][1] + LAP : o.z, w = this.world(b, sx, FLOOR, sz); P.carry(w.x, w.y, w.z); P.yaw = b.yaw + (o.seat >= 0 ? 0 : o.yaw); P.person.root.position.copy(w); P.person.root.rotation.set(0, P.yaw, 0);
  }
  /** Springs settle, a beaten-up bus smokes, and one that has been out of sight for a while comes back from the garage. */
  private sway(b: Bus, dt: number) {
    const r = b.rock; for (const i of [0, 1]) { r[i + 2] += (-46 * r[i] - 3.2 * r[i + 2]) * dt; r[i] = clamp(r[i] + r[i + 2] * dt, -.16, .16); } b.cross -= dt; const d = b.p.distanceTo(G.player.p); if (!b.hurt) return; if (d > 380) { b.hurt = 0; b.v.mend(); return; }
    if (b.hurt > 1.6 && d < 90 && (b.smoke -= dt) < 0) { b.smoke = .2; const e = this.world(b, .4, 1.9, -5.9); G.veh.smash.puff(e.x, e.y, e.z, 1, b.hurt > 3); }
  }
  /** Something hit something at p, hard enough to change its speed by v. If that was a bus, it takes the dent. n: the way the other one was thrown. */
  struck(p: THREE.Vector3, n: THREE.Vector3, v: number) {
    for (const b of this.buses) { if (b.p.distanceToSquared(p) > 60) continue; const q = p.clone().applyMatrix4(b.m.clone().invert()); if (Math.abs(q.x) > WID / 2 + .7 || Math.abs(q.z) > LEN / 2 + .7 || q.y > 3.6) continue;
      const d = n.clone().negate().transformDirection(b.m.clone().invert()), k = clamp(v / 16, 0, 1); q.x = clamp(q.x, -WID / 2, WID / 2); q.z = clamp(q.z, -LEN / 2, LEN / 2); if (v > 3) { b.v.dent(q, d, Math.min(.26, (v - 2) * .02), .8 + k * .9); b.hurt += k; } b.rock[2] += -d.x * k * 1.1; b.rock[3] += d.z * k * .35;
      if (b.cross <= 0 && v > 3) { b.cross = 5; G.snd.hornAt(b.p.x, b.p.y, b.p.z); const c = b.crew?.[(Math.random() * b.crew.length) | 0]; if (c && b.p.distanceTo(G.player.p) < 45) G.ui.bark(c.p.root, OUCH[(Math.random() * OUCH.length) | 0]); } return; }
  }
  private stops: { at: THREE.Vector3; s: number; board(l: [string, string][]): void }[] = []; private tick = 0;
  /** Seconds until bus i next opens its doors at loop position s (0 while it waits there). */
  private eta(i: number, s: number) { const t = this.clock + i * route.lap / BUSES; for (const [k, p] of route.stops.entries()) if (Math.abs(p - s) < 1) { const u = (((t - route.legs[k].t0 + DWELL) % route.lap) + route.lap) % route.lap; return u < DWELL ? 0 : route.lap - u; } return route.lap; }
  /** Doors, wheels, signs and people of one bus. */
  private dress(b: Bus, i: number, far: boolean, dt: number) {
    const v = b.v, near = b.p.distanceTo(G.player.p), moved = ((b.s - b.last) % route.L + route.L) % route.L; b.last = b.s; b.sp = moved < 20 ? Math.min(14, moved / Math.max(dt, .001)) : 0; if (moved < 20) b.roll += moved / .48; if (far) return; v.inside.visible = near < 110;
    // doors shut again for the last two seconds at a stop
    const leg = b.stop >= 0 ? this.left(i) : 0; b.open = clamp(b.open + (b.stop >= 0 && leg > 2 ? dt : -dt) / 1.1, 0, 1); v.doors(b.open); for (const w of v.wheels) w.rotation.x = b.roll * (w.parent!.userData.flip as number);
    const A = route.at(b.s + 5), B = route.at(b.s), C = route.at(b.s - 5), turn = clamp(angDiff(Math.atan2(B.x - C.x, B.z - C.z), Math.atan2(A.x - B.x, A.z - B.z)), -.6, .6); for (const p of v.steer) p.rotation.y = (p.userData.flip < 0 ? Math.PI : 0) + turn;
    const at = route.stops.findIndex((_, k) => k === b.stop), n = at >= 0 ? at : this.upcoming(b.s); v.next.text(b.stop >= 0 ? STOPS[this.name(n)][0] : `Next: ${STOPS[this.name(n)][0]}`);
    if (near < 70 && !b.crew) { b.crew = []; const c = b.crew, add = (l: Look, seat: number) => void Person.make(l).then(p => { p.play(seat < 0 ? 'Sitting_Desk_Loop' : 'Sitting_Idle_Loop', 0); b.g.add(p.root); const q = seat < 0 ? v.cab : new V3(SEATS[seat][0], FLOOR, SEATS[seat][1] + LAP); p.root.position.copy(q); c.push({ p, seat }); }); add(DRIVERS[i % 2], -1); for (const [l, k] of RIDERS[i % 2]) add(l, k); }
    for (const c of b.crew ?? []) { c.p.root.visible = near < 80; if (near < 80) c.p.update(dt); }
  }
  private left(i: number) { const t = (((this.clock + i * route.lap / BUSES) % route.lap) + route.lap) % route.lap; for (const g of route.legs) if (t < g.t0 && t >= g.t0 - DWELL) return g.t0 - t; return 0; }
  private upcoming(s: number) { const k = route.stops.findIndex(p => p > s); return k < 0 ? 0 : k; }
  /** Stops along the route are sorted by distance; this is where each one sits in STOPS. */
  private order = route.stops.map(p => STOPS.findIndex(([, x, z]) => Math.abs(route.near(x, z) - p) < 1)); private name(k: number) { return this.order[k] ?? k; }
  /** Seats taken by riders who are not players. */
  private taken(b: Bus, k: number) { return !!b.crew?.some(c => c.seat === k); }
  private boards() { for (const q of this.stops) { if (Math.hypot(q.at.x - G.player.p.x, q.at.z - G.player.p.z) > 60) continue; const L = this.buses.map((_, i) => this.eta(i, q.s)).sort((a, b) => a - b), f = (t: number) => t <= 0 ? 'now' : t < 60 ? `${Math.ceil(t / 10) * 10} s` : `${Math.round(t / 60)} min`; q.board([['Next bus', f(L[0])], ['Then', f(L[1])]]); } }
  /** E prompts: board at a stop, sit or stand, get off at a stop. Returns true while on board (no other prompts then). */
  prompts(L: Prompt[]) {
    const P = G.player, o = this.on;
    if (!o) { if (P.mode !== 'foot') return false; for (const [i, b] of this.buses.entries()) { if (b.stop < 0) continue; const d = this.world(b, -1.6, 0, 4.7); if (Math.hypot(d.x - P.p.x, d.z - P.p.z) < 3) L.push({ label: `Board the 45 to ${STOPS[this.name((b.stop + 1) % STOPS.length)][0]}`, go: () => this.board(i), d: .2 }); } return false; }
    const b = this.buses[o.b];
    if (o.seat >= 0) L.push({ label: 'Stand up', go: () => { o.x = clamp(SEATS[o.seat][0] * .4, -.3, .3); o.z = SEATS[o.seat][1]; o.seat = -1; }, d: .1 });
    else { let bi = -1, bd = .75; for (const [i, s] of SEATS.entries()) { if (this.taken(b, i)) continue; const d = Math.hypot(o.x - s[0] * .45, o.z - s[1] - .25); if (d < bd) { bd = d; bi = i; } } if (bi >= 0) L.push({ label: 'Sit down', go: () => { o.seat = bi; }, d: .3 }); }
    if (b.stop >= 0 && o.seat < 0 && DOORS.some(([x, z]) => Math.hypot(o.x - x * .9, o.z - z) < 1.2)) L.push({ label: `Get off at ${STOPS[this.name(b.stop)][0]}`, go: () => this.off(), d: .2 });
    return true;
  }
  private board(i: number) {
    const P = G.player; if (G.veh.cur) return; this.on = { b: i, x: -.8, z: 4.4, seat: -1, yaw: Math.PI / 2 }; P.mode = 'busy'; P.col.setEnabled(false); this.want = P.want; P.want = 2.2; G.snd.ui('click'); G.ui.toast('U-Pass: beep. Walk around, sit, or get off at any stop.', 'note'); G.s.stats.bus = (G.s.stats.bus ?? 0) + 1;
  }
  private off() {
    const o = this.on!, b = this.buses[o.b], P = G.player, d = DOORS.reduce((a, q) => Math.hypot(o.x - q[0], o.z - q[1]) < Math.hypot(o.x - a[0], o.z - a[1]) ? q : a), w = this.world(b, -2.2, 0, d[1]);
    this.on = null; P.mode = 'foot'; P.col.setEnabled(true); P.want = this.want || 4.2; P.teleport(w.x, P.floor(w.x, w.y + 2, w.z, 6), w.z, b.yaw - Math.PI / 2); P.person.play('Idle_Loop', .2); G.ui.toast(STOPS[this.name(b.stop)][0], 'note');
  }
  /** Network: bus number and seat for this player's packet. */
  wire() { const o = this.on; return o ? { car: o.b, paint: o.seat < 0 ? 255 : o.seat } : null; }
  /** Places another rider: their world position at time `then` (s) put back on this copy of the bus now. */
  remote(i: number, x: number, y: number, z: number, yaw: number, then: number) {
    const b = this.buses[i] ?? this.buses[0], p = this.pose(i, then, { p: new V3(), yaw: 0, pitch: 0, stop: -1, s: 0 }), dx = x - p.p.x, dz = z - p.p.z, c = Math.cos(-p.yaw), s = Math.sin(-p.yaw), lx = dx * c + dz * s, lz = -dx * s + dz * c;
    return { p: this.world(b, clamp(lx, -1.1, 1.1), FLOOR, clamp(lz, -5.8, 5.6)), yaw: b.yaw + angDiff(p.yaw, yaw) };
  }
}
