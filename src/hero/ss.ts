/** Siddarth: comes down when called, talks, flies the player anywhere on the map and does favors. Each favor is a short async script that moves him frame by frame. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { blockedAt, roadAt } from '../npc/mass';
import { CARS, PAINT, rideMesh } from '../vehicles/models';
import { Hero } from './body';
import { FX } from './fx';
import { NAMES, SPECS, solve, type Pose } from './poses';
import { BYE, CROWD, pick, understand, type Ask } from './lines';

const V = THREE.Vector3, Q = THREE.Quaternion, SEAT = new V(.1, .1, .36), SIDE = new Q().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)), SOLID = () => grp(CG.CHAR, CG.TERRAIN | CG.BUILD | CG.PROP | CG.CAR);
const ease = (k: number) => k * k * (3 - 2 * k);
interface Place { x: number; z: number; n: string }
interface Job { f: (dt: number) => boolean; ok: () => void }

/** Writes a fixed pose over a person's animation, and gives every bone back afterwards. */
export class Hold {
  private m = new Map<string, { base: THREE.Quaternion; set: THREE.Quaternion }>(); private y = new V(); private ys = new V(9, 9, 9);
  apply(B: Record<string, THREE.Object3D>, p: Pose, w: number) {
    for (const n of [...NAMES, 'root']) { const b = B[n]; if (!b) continue; let m = this.m.get(n); if (!m) this.m.set(n, m = { base: b.quaternion.clone(), set: new Q(9, 9, 9, 9) }); if (!b.quaternion.equals(m.set)) m.base.copy(b.quaternion); b.quaternion.copy(m.base).slerp(p.q[n] ?? new Q(), w); m.set.copy(b.quaternion); }
    const q = B.pelvis.position; if (!q.equals(this.ys)) this.y.copy(q); q.copy(this.y).lerp(p.pel, w); this.ys.copy(q);
  }
  end(B: Record<string, THREE.Object3D>) { for (const [n, m] of this.m) if (B[n].quaternion.equals(m.set)) B[n].quaternion.copy(m.base); if (this.m.size && B.pelvis.position.equals(this.ys)) B.pelvis.position.copy(this.y); this.m.clear(); this.ys.set(9, 9, 9); }
}

export class SS {
  on = false; busy = false; follow = false; flying = false; aloft = false; hero?: Hero; fx!: FX; p = new V(); yaw = 0; pitch = 0; spin = 0; safe: Place | null = null;
  private jobs: Job[] = []; private last = new V(); private vel = new V(); private load?: Promise<void>; private body!: RAPIER.RigidBody; private col!: RAPIER.Collider; private fast = 1; private gust = new V();
  private cine: { p: THREE.Vector3; t: THREE.Vector3; fov: number; still?: boolean } | null = null; private cb = 0; private c0 = new V(); private cq = new Q(); private f0 = 62;
  private ride: Pose | null = null; private hold = new Hold(); private rw = 0; private from = new V(); private fq = new Q(); private still = 0; private wantDown: ((to: Place | null) => void) | null = null; private idle = 0; private look0 = 0; private bumpT = 0;

  /** Loads him in the background, so the first call is quick. */
  init() {
    return this.load ??= (async () => {
      const h = await Hero.make(); this.fx = new FX(); h.addTo(G.scene); G.scene.add(this.fx.group); this.body = G.phys.createRigidBody(G.R.RigidBodyDesc.kinematicPositionBased()); this.col = G.phys.createCollider(G.R.ColliderDesc.capsule(.6, .3).setCollisionGroups(grp(CG.CHAR, 0xffff)), this.body); this.col.setEnabled(false);
      h.root.rotation.order = 'YXZ'; h.root.position.copy(G.player.p).y -= 40; h.update(.016); this.hero = h; /* stays drawn 40 m under the player until the loading screen has built its shaders: see start() in main.ts */
    })();
  }

  // ---------------- small tools for the scripts
  /** Runs f every frame for a number of seconds; k goes 0 to 1. */
  private run(sec: number, f: (k: number, dt: number) => void = () => undefined) { let t = 0; return this.until(dt => { t += dt; f(Math.min(1, t / sec), dt); return t >= sec; }); }
  private until(f: (dt: number) => boolean) { return new Promise<void>(ok => this.jobs.push({ f, ok })); }
  private async script(f: () => Promise<void>) { if (this.busy) return; this.busy = true; try { await f(); } catch (e) { console.error(e); this.release(); G.game.scene = false; this.cine = null; } finally { this.busy = false; this.fast = 1; this.keep = null; } }
  private ground(x: number, z: number, y = G.world.T.at(x, z) + 1.2) { const t = G.world.T.at(x, z), h = G.phys.castRay(new G.R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), 6, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD)); return h ? Math.max(t, y - h.timeOfImpact) : t; }
  private sees(a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a), l = d.length(); return l < .01 || !G.phys.castRay(new G.R.Ray(a, d.divideScalar(l)), l, true, undefined, SOLID()); }
  /** Open, level ground with sky above it, searched outwards from a point. */
  private spot(x: number, z: number, dir: number, r0: number, r1: number, eye?: THREE.Vector3, like?: THREE.Vector3): THREE.Vector3 | null {
    const T = G.world.T, ok = (px: number, pz: number, road: boolean) => {
      const y = T.at(px, pz); if (y < G.world.meta.lake + .25 || G.world.outside(px, pz) || blockedAt(px, pz) || (road && roadAt(px, pz, 1))) return null; for (const [i, j] of [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]]) if (Math.abs(T.at(px + i, pz + j) - y) > .42) return null;
      for (const [i, j] of [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]]) { const h = G.phys.castRay(new G.R.Ray({ x: px + i, y: y + 60, z: pz + j }, { x: 0, y: -1, z: 0 }), 70, true, undefined, SOLID()); if (h && Math.abs(60 - h.timeOfImpact) > .55) return null; }
      const p = new V(px, this.ground(px, pz), pz); if (eye && !this.sees(eye, p.clone().setY(p.y + 1))) return null; if (like && p.distanceTo(like) < 1.6) return null; return p;
    };
    for (const road of [true, false]) for (let r = r0; r <= r1; r += r < 10 ? 1.2 : 4) for (let i = 0; i < (r < 10 ? 13 : 20); i++) { const a = dir + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (r < 10 ? .48 : .314), q = ok(x + Math.sin(a) * r, z + Math.cos(a) * r, road); if (q) return q; } return null;
  }
  private faceTo(x: number, z: number, dt: number, k = 9) { this.yaw += angDiff(this.yaw, Math.atan2(x - this.p.x, z - this.p.z)) * damp(k, dt); }
  /** Travel speed in m/s. */
  get speed() { return this.vel.length(); }
  private get pl() { return G.player.p; } private dist() { return Math.hypot(this.pl.x - this.p.x, this.pl.z - this.p.z); }
  private shout(n = 3) { const L = G.crowd.list.filter(q => q.on && !q.actor && Math.hypot(q.x - this.p.x, q.z - this.p.z) < 26).sort(() => Math.random() - .5).slice(0, n), S = [...CROWD].sort(() => Math.random() - .5); L.forEach((q, i) => setTimeout(() => { if (q.on && G.playing) G.crowd.bark(q, S[i]); }, 500 + i * 900)); }
  private say(t: string) { G.ui.bark(this.hero!.root, t); G.snd.voice(.62, t.length); }

  // ---------------- arriving and leaving
  /** The M key. */
  async call() { if (G.royale?.no('Siddarth')) return;
    const P = G.player; if (this.busy || this.flying || G.game.scene || G.ui.blocking) return; if (P.mode === 'busy') return;
    if (!this.hero) { await this.init(); if (this.busy || G.game.scene || G.ui.blocking) return; }
    if (this.on && this.dist() < 6) { void this.script(() => this.talk()); return; } if (this.on && this.dist() < 90) { void this.script(async () => { const s = this.spot(P.p.x, P.p.z, P.cy + Math.PI, 2.2, 8, this.eye()); if (s) await this.travel(s); await this.talk(); }); return; }
    void this.script(() => this.arrive());
  }
  private eye() { return this.pl.clone().add(new V(0, 1.1, 0)); }
  async arrive(again = false) {
    const P = G.player, h = this.hero!, s = this.spot(P.p.x, P.p.z, P.cy + Math.PI, 4.6, 9.4, this.eye()) ?? this.spot(P.p.x, P.p.z, P.cy + Math.PI, 4.6, 40); if (!s) { G.ui.toast('No room to land here', 'note'); return; }
    if (G.veh.cur) G.veh.cur.speed = 0; const g = G.game; g.scene = true; this.on = true; this.follow = false; this.yaw = Math.atan2(P.p.x - s.x, P.p.z - s.z); this.pitch = 0; h.snap('drop'); this.p.set(s.x, s.y + 260, s.z); this.last.copy(this.p); h.visible = true; h.cape.fresh = true; this.fx.cut(); this.fx.trailOn = true; if (P.mode === 'foot') P.face(s.x, s.z);
    const skip = (e: KeyboardEvent) => { if (['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) this.fast = 6; }; addEventListener('keydown', skip); this.frameShot(s);
    G.snd.hero('fall'); await this.run(.95, k => { this.p.y = s.y + 8 + 252 * (1 - k * k); });
    G.crowd.scare(s.x, s.z, 5, this.yaw); await this.run(.5, k => { this.p.y = s.y + 8 * (1 - k) ** 1.25; if (k > .8) h.go('land', .1); });
    this.p.copy(s); h.go('land', .05); this.fx.trailOn = false; this.fx.impact(s.x, s.y, s.z); G.snd.hero('boom'); P.shake = .9; this.jolt = 1; this.gust.copy(new V(-Math.sin(this.yaw), .45, -Math.cos(this.yaw)).multiplyScalar(9)); G.s.stats.ss = (G.s.stats.ss ?? 0) + 1;
    await this.run(1.15); h.go('rise', .5); await this.run(1); h.go('half', .55); await this.run(.5); h.go('stand', .6); await this.run(.95);
    removeEventListener('keydown', skip); g.scene = false; this.endShot(); if (again) this.face3(); else { const d = this.dist(), n = new V(P.p.x + (this.p.x - P.p.x) / d * 2.3, 0, P.p.z + (this.p.z - P.p.z) / d * 2.3); this.face3(); n.y = this.ground(n.x, n.z); if (d > 2.8 && this.sees(this.p.clone().setY(this.p.y + 1), n.clone().setY(n.y + 1))) await this.stroll(n); else await this.run(.55); await this.talk(); }
  }
  private jolt = 0;
  /** Low three-quarter camera in front of the landing spot, wherever there is a clear line. */
  private frameShot(s: THREE.Vector3) {
    let best: THREE.Vector3 | null = null, bd = 0; const from = s.clone().setY(s.y + 1); for (const a of [.62, -.62, .85, -.85, .4, -.4, 1.3, -1.3, 1.9, -1.9, 2.6]) for (const r of [4.1, 3.5]) { const x = s.x + Math.sin(this.yaw + a) * r, z = s.z + Math.cos(this.yaw + a) * r, p = new V(x, Math.max(this.ground(x, z), s.y - .6) + .62, z); if (this.sees(from, p) && r > bd) { best = p; bd = r; } if (bd > 4) break; }
    this.cine = { p: best ?? s.clone().add(new V(Math.sin(this.yaw) * 3.6, 1.2, Math.cos(this.yaw) * 3.6)), t: this.p, fov: 46 };
  }
  /** A fixed camera for a showpiece: the first of the given directions with a clear view of the target. */
  private shot(at: THREE.Vector3, look: THREE.Vector3, angles: number[], r: number, up: number, fov: number) {
    r *= Math.max(1, 1.2 / G.cam.aspect);
    const from = at.clone().setY(at.y + 1.2), c = angles.map(a => { const x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; return new V(x, this.ground(x, z) + up, z); }), p = c.find(q => this.sees(from, q) && Math.hypot(q.x - this.pl.x, q.z - this.pl.z) > 1.3) ?? c[0]; G.game.scene = true; this.c0.copy(G.cam.position); this.cq.copy(G.cam.quaternion); this.cine = { p, t: look, fov, still: true }; return Math.atan2(p.x - at.x, p.z - at.z);
  }
  private keep: { x: number; z: number; r: number } | null = null;
  private cut() { this.keep = null; G.game.scene = false; this.endShot(); }
  private endShot() { const c = G.cam; this.c0.copy(c.position); this.cq.copy(c.quaternion); this.f0 = c.fov; this.cine = null; this.cb = 1; }
  /** Turns the player's camera so both of them are in view. */
  private face3() { this.endShot(); const P = G.player, a = Math.atan2(this.p.x - P.p.x, this.p.z - P.p.z); P.cy = a + Math.PI - .5; P.cp = .1; if (P.mode === 'foot') P.yaw = a; }
  private async leave(line = pick(BYE)) {
    const h = this.hero!; this.say(line); h.go('stand', .35); await this.run(1.15, (_, dt) => this.faceTo(this.pl.x, this.pl.z, dt)); this.follow = false; h.go('crouch', .3); await this.run(.38); G.game.scene = true; this.cine = { p: G.cam.position.clone(), t: this.p, fov: G.cam.fov, still: true }; await this.blast(); this.cut(); this.gone();
  }
  gone() { this.on = false; this.follow = false; this.hero!.visible = false; this.fx.trailOn = false; this.col.setEnabled(false); }
  /** Straight up and out of sight. */
  private async blast() { const y = this.p.y; this.hero!.go('launch', .14); this.fx.impact(this.p.x, y, this.p.z, false); this.fx.trailOn = true; G.snd.hero('launch'); G.player.shake = .35; await this.run(1.25, k => { this.p.y = y + 330 * k * k; }); this.fx.trailOn = false; }

  // ---------------- getting around
  /** Ground dash when the way is open, otherwise a hop over the roofs. */
  private async travel(to: THREE.Vector3, speed = 42) {
    const h = this.hero!, a = this.p.clone(), d = Math.hypot(to.x - a.x, to.z - a.z); if (d < .3) return; const yaw = Math.atan2(to.x - a.x, to.z - a.z), up = new V(0, 1, 0);
    if (Math.abs(a.y - this.ground(a.x, a.z)) < .6 && this.sees(a.clone().add(up), to.clone().add(up)) && Math.abs(to.y - a.y) < 3) {
      this.fx.trailOn = d > 5; if (d > 5) G.snd.hero('whoosh'); h.clip('Sprint_Loop', d > 5 ? 2.6 : 1.1); this.yaw = yaw; const T = Math.max(.22, d / (d > 5 ? speed : 7)); await this.run(T, k => { const e = ease(k); this.p.x = lerp(a.x, to.x, e); this.p.z = lerp(a.z, to.z, e); this.p.y = this.ground(this.p.x, this.p.z); this.pitch = .3 * Math.sin(Math.PI * k) * (d > 5 ? 1 : .3); }); this.pitch = 0; this.fx.trailOn = false; this.fx.puff(to.x, to.y, to.z, d > 5 ? 14 : 0, 3, .7, .4, 1); h.go('stand', .25); return;
    }
    const H = Math.max(a.y, to.y) + this.roof(a.x, a.z, to.x, to.z) + 6, T = Math.max(1.1, d / 55 + .7); h.go('fly', .25); this.fx.trailOn = true; this.fx.puff(a.x, a.y, a.z, 20, 5); G.snd.hero('whoosh'); await this.run(T, (k, dt) => { const e = ease(clamp((k - .16) / .68, 0, 1)); this.p.set(lerp(a.x, to.x, e), k < .5 ? lerp(a.y, H, ease(clamp(k / .34, 0, 1))) : lerp(to.y, H, ease(clamp((1 - k) / .34, 0, 1))), lerp(a.z, to.z, e)); this.yaw += angDiff(this.yaw, yaw) * damp(9, dt); this.pitch = 1.35 * Math.sin(Math.PI * clamp((k - .05) / .85, 0, 1)); if (k > .72 && h.pose !== 'hover') h.go('hover', .3); }); this.pitch = 0; this.p.copy(to); this.fx.trailOn = false; this.fx.puff(to.x, to.y, to.z, 24, 4); G.snd.foot('land', 1); h.go('stand', .3);
  }
  private async stroll(to: THREE.Vector3) { const a = this.p.clone(), d = a.distanceTo(to), yaw = Math.atan2(to.x - a.x, to.z - a.z), T = d / 1.75; this.hero!.clip('Walk_Loop', 1.3); await this.run(T, (k, dt) => { this.p.lerpVectors(a, to, k); this.p.y = this.ground(this.p.x, this.p.z); this.yaw += angDiff(this.yaw, yaw) * damp(8, dt); if (k > .9) this.hero!.go('stand', .3); }); }
  /** Height of the tallest building near a straight line, above the ground at its start. */
  private roof(x0: number, z0: number, x1: number, z1: number) { let m = 14; const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1, T = G.world.T, y = T.at(x0, z0); for (const b of G.world.reg) { const t = clamp(((b.x - x0) * dx + (b.z - z0) * dz) / l, 0, 1), d = Math.hypot(b.x - x0 - dx * t, b.z - z0 - dz * t); if (d < Math.sqrt(b.area) * .8 + 9) m = Math.max(m, b.height + T.at(b.x, b.z) - y); } return m; }

  // ---------------- carrying the player
  private async pickup() {
    const P = G.player, h = this.hero!; if (G.veh.cur) G.veh.leave(true); if (P.mode === 'sit') P.stand(); const side = new V(this.p.x - P.p.x, 0, this.p.z - P.p.z); if (side.lengthSq() < .01) side.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); side.normalize().multiplyScalar(.85).add(P.p); side.y = this.ground(side.x, side.z); if (this.dist() > 1.2) await this.travel(side);
    P.mode = 'busy'; P.speed = 0; P.col.setEnabled(false); this.col.setEnabled(false); this.look0 = P.first ? 1 : 0; P.first = false; P.person.play('Idle_Loop', .2); this.ride ??= solve(P.person.bones, SPECS.ride); this.from.copy(P.person.root.position); this.fq.copy(P.person.root.quaternion); this.safe = { x: P.p.x, z: P.p.z, n: '' }; this.flying = true; h.go('cradle', .4); G.snd.foot('jump', 1);
    await this.run(.5, (k, dt) => { this.rw = ease(k); this.faceTo(this.from.x, this.from.z, dt, 5); });
  }
  private async putdown() {
    const P = G.player, h = this.hero!; h.go('cradle', .25); await this.run(.2); const a = this.yaw, t = [1.15, 1.5, .9].flatMap(r => [0, .7, -.7, 1.5, -1.5].map(o => new V(this.p.x + Math.sin(a + o) * r, 0, this.p.z + Math.cos(a + o) * r))).find(q => { q.y = this.ground(q.x, q.z); return !blockedAt(q.x, q.z) && Math.abs(q.y - this.p.y) < .6 && this.sees(this.p.clone().setY(this.p.y + 1), q.clone().setY(q.y + 1)); }) ?? this.p.clone();
    const r = P.person.root, s = r.position.clone(), q = r.quaternion.clone(), yaw = Math.atan2(this.p.x - t.x, this.p.z - t.z), q1 = new Q().setFromEuler(new THREE.Euler(0, yaw, 0)); this.setting = k => { r.position.lerpVectors(s, t, k); r.quaternion.slerpQuaternions(q, q1, k); }; await this.run(.5, k => { this.rw = 1 - ease(k); this.setK = ease(k); }); this.setting = null; this.release(); P.teleport(t.x, t.y, t.z, yaw); h.go('stand', .4); this.endShot(); this.face3();
  }
  private setting: ((k: number) => void) | null = null; private setK = 0;
  /** Gives control back, whatever state the flight was in. */
  private release() { const P = G.player; this.hold.end(P.person.bones); this.setting = null; this.rw = 0; if (P.mode === 'busy' && this.flying) { P.mode = 'foot'; P.col.setEnabled(true); if (this.look0) P.first = true; if (this.safe && P.p.y > G.world.T.at(P.p.x, P.p.z) + 4) P.teleport(this.safe.x, G.world.T.at(this.safe.x, this.safe.z), this.safe.z); } this.flying = this.aloft = false; this.safe = null; this.wantDown = null; }
  /** Full trip: scoop up, climb, cruise, wait for the streets to load, set down. to = null only goes up to hover. */
  private async fly(to: Place | null) {
    const h = this.hero!; await this.pickup(); const y0 = this.p.y; this.fx.puff(this.p.x, y0, this.p.z, 34, 7, 1.1); G.snd.hero('launch'); G.s.stats.flights = (G.s.stats.flights ?? 0) + 1; h.go('carry', .5);
    let dest = to; for (; ;) {
      const a = this.p.clone(), top = dest ? Math.max(48, this.roof(a.x, a.z, dest.x, dest.z) + 14) + G.world.T.at(a.x, a.z) : G.world.T.at(a.x, a.z) + 150; let vy = 0; await this.until(dt => { vy = Math.min(vy + 46 * dt, Math.sqrt(Math.max(0, 2 * 30 * (top - this.p.y))) + 2, 62); this.p.y += vy * dt; this.pitch = lerp(this.pitch, .1, damp(3, dt)); if (dest) this.faceTo(dest.x, dest.z, dt, 2.2); return this.p.y >= top - .6; });
      if (!dest) { this.aloft = true; dest = await new Promise<Place | null>(ok => { this.wantDown = ok; }); this.wantDown = null; this.aloft = false; if (dest) continue; dest = { ...this.safe!, n: '' }; }
      const D = dest; let v = 0; this.fx.trailOn = true; G.snd.hero('whoosh'); await this.until(dt => { const dx = D.x - this.p.x, dz = D.z - this.p.z, l = Math.hypot(dx, dz), m = G.input.held('sprint') ? 130 : 78; v = Math.min(v + 34 * dt, Math.sqrt(2 * 26 * l) + .6, m); const s = Math.min(l, v * dt); if (l > .05) { this.p.x += dx / l * s; this.p.z += dz / l * s; if (l > 4) this.faceTo(D.x, D.z, dt, 4); } const want = Math.max(top, G.world.T.at(this.p.x, this.p.z) + 40); this.p.y += (want - this.p.y) * damp(1.6, dt); this.pitch = lerp(this.pitch, .82 * clamp(v / 34, 0, 1), damp(3.5, dt)); return l < .3; }); this.fx.trailOn = false;
      let wait = 0; await this.until(dt => { wait += dt; this.pitch = lerp(this.pitch, .05, damp(4, dt)); return wait > .25 && (G.world.ready(D.x, D.z) || wait > 25); }); await this.run(.15);
      const s = this.spot(D.x, D.z, this.yaw, 0, 70) ?? this.p.clone().setY(G.world.T.at(D.x, D.z)), b = this.p.clone(), q = Math.hypot(s.x - b.x, s.z - b.z); if (q > .5) await this.run(Math.max(.4, q / 24), k => { this.p.x = lerp(b.x, s.x, ease(k)); this.p.z = lerp(b.z, s.z, ease(k)); }); let vd = 0; G.snd.hero('whoosh'); G.crowd.scare(s.x, s.z, 4, this.yaw);
      await this.until(dt => { const l = this.p.y - s.y; vd = Math.min(vd + 40 * dt, Math.sqrt(2 * 24 * Math.max(0, l)) + .7, 58); this.p.y = Math.max(s.y, this.p.y - vd * dt); this.pitch = lerp(this.pitch, -.06, damp(4, dt)); if (l < 3 && h.pose !== 'cradle') h.go('cradle', .35); return this.p.y <= s.y + .01; }); this.pitch = 0; this.p.copy(s); this.fx.impact(s.x, s.y, s.z, false); G.snd.foot('land', 1.2); this.shout(2); await this.putdown(); if (D.n) G.ui.banner(D.n, 'Door to door. No tip.'); else this.say('Back on the ground. It missed you.'); return;
    }
  }
  /** Prompts while he is around. Returns true when nothing else may be offered. */
  prompts(L: { label: string; go: () => void; d: number; key?: 'ride' | 'use' }[]) {
    if (this.flying) { if (this.aloft && this.wantDown) { L.push({ label: 'Go back down', d: 0, go: () => this.wantDown?.(null) }, { label: 'Pick a place to fly to', d: 1, key: 'ride', go: () => void G.ui.pickPlace('Where to?', 'Fly').then(p => { if (p) this.wantDown?.(this.resolve(p)); }) }); } return true; }
    if (this.on && !this.busy && this.dist() < 3 && Math.abs(this.pl.y - this.p.y) < 2) L.push({ label: 'Talk to Siddarth', d: this.dist() - 1.4, go: () => void this.script(() => this.talk()) }); return false;
  }
  /** A point inside a building becomes its front door. */
  private resolve(p: Place): Place { const b = G.world.reg.find(r => r.named && Math.hypot(r.x - p.x, r.z - p.z) < Math.sqrt(r.area) * .5), d = b && (b.entrances.find(e => e.main) ?? b.entrances[0]); const l = b && d ? Math.hypot(d.x - b.x, d.z - b.z) || 1 : 1; return b && d ? { x: d.x + (d.x - b.x) / l * 2, z: d.z + (d.z - b.z) / l * 2, n: p.n === 'your pin' ? b.name : p.n } : p; }
  private place(n: string): Place | null { const q = G.world.meta.places.find(p => p.n.toLowerCase() === n); if (q) return { x: q.x, z: q.z, n: q.n }; const b = G.world.reg.find(r => r.named && (r.name.toLowerCase() === n || r.aliases.some(a => a.toLowerCase() === n))); if (b) return this.resolve({ x: b.x, z: b.z, n: b.name }); return null; }

  // ---------------- conversation
  private async talk() {
    const h = this.hero!, U = G.ui; if (G.veh.cur) G.veh.leave(true); this.face3();
    for (; ;) {
      h.go('stand', .35); const i = await U.choose('Siddarth', ['Fly me somewhere', 'Take me up high to look around', 'Show me one of your powers', G.net.on ? '' : 'Change the weather', G.net.on ? '' : 'Change the time of day', 'Type what you want', this.follow ? 'Stop following me' : 'Walk with me', 'Goodbye']); let a: Ask | null = null;
      if (i === 0) a = { do: 'fly' }; else if (i === 1) a = { do: 'up' }; else if (i === 6) a = { do: this.follow ? 'stay' : 'follow' }; else if (i === 7) a = { do: 'bye' };
      else if (i === 2) { const k = await U.choose('Which one?', ['Lift a parked car', 'Burn the ground with your eyes', 'Run laps around me', 'Fly up and land hard again', 'Do a backflip', 'Dance', 'Go back']); a = ([{ do: 'car' }, { do: 'laser' }, { do: 'lap' }, { do: 'land' }, { do: 'flip' }, { do: 'dance' }] as Ask[])[k] ?? null; if (!a) continue; }
      else if (i === 3) { const w = (['clear', 'cloudy', 'rain', 'fog'] as const)[await U.choose('What weather do you want?', ['Sunny', 'Cloudy', 'Rain', 'Fog', 'Go back'])]; if (!w) continue; a = { do: 'weather', w }; }
      else if (i === 4) { const t = (['morning', 'noon', 'sunset', 'night'] as const)[await U.choose('What time should it be?', ['8 in the morning', 'Noon', 'Sunset', '10 at night', 'Go back'])]; if (!t) continue; a = { do: 'time', t }; }
      else if (i === 5) { const t = await U.ask('Say something to Siddarth', 'fly me to Suzzallo'); if (!t) continue; a = understand(t, [...G.world.reg.filter(r => r.named && !G.world.outside(r.x, r.z)).flatMap(r => [r.name, ...r.aliases]), ...G.world.meta.places.filter(p => !G.world.outside(p.x, p.z)).map(p => p.n)].map(n => n.toLowerCase())); }
      if (!a) { h.go('stand', .4); return; } const r = a.do === 'say' ? a.t : await this.act(a); if (r) this.say(r); return;
    }
  }
  /** Does one thing. A returned line is spoken over his head. */
  private async act(a: Ask): Promise<string | undefined> {
    const h = this.hero!, g = G.game, s = G.s, P = G.player, U = G.ui, me = (t: string) => { h.go('talk', .35); return U.dialogue(['them|' + t], 'Siddarth'); };
    if (G.net.on && (a.do === 'weather' || a.do === 'time')) return 'Not here. Everybody on this campus has the same sky. I can do it when you play alone.';
    switch (a.do) {
      case 'fly': { let p = a.place ? this.place(a.place) : null; if (!p) { const q = await U.pickPlace('Where to?', 'Fly'); if (!q) return 'Changed your mind? The sky is not going anywhere.'; p = this.resolve(q); } if (Math.hypot(p.x - P.p.x, p.z - P.p.z) < 18) return `${p.n === 'your pin' ? 'That' : p.n} is right there. I will not enable this.`; this.say(p.n === 'your pin' ? 'Hold on tight.' : `${p.n}. Hold on tight.`); await this.fly(p); return; }
      case 'up': this.say('Do not look down. Actually, do.'); await this.fly(null); return;
      case 'car': await this.car(); return; case 'laser': await this.laser(); return; case 'lap': await this.laps(); return; case 'flip': await this.backflip(); return;
      case 'land': h.go('crouch', .3); await this.run(.36); await this.blast(); await this.run(.5); await this.arrive(true); return;
      case 'dance': this.say('Nobody hears about this.'); h.clip('Dance_Loop'); await this.run(6.5); h.go('stand', .4); await this.run(.4); return;
      case 'cheer': h.go('offer', .4); return 'Hey. I have seen this whole city from above. You are one of the good parts of it.';
      case 'weather': { h.go('focus', .4); h.lookAt = null; G.snd.hero('whoosh'); await this.run(1.5, () => { this.gust.set(Math.sin(this.yaw) * 5, 2, Math.cos(this.yaw) * 5); }); G.game.wishWeather(a.w); h.go('stand', .4); return { clear: 'One breath. Sky is clean. Seattle will want it back eventually.', cloudy: 'Clouds, as ordered. I pushed some over from Portland.', rain: 'I wrung out a cloud. Classic Seattle. You are welcome, I think.', fog: 'Fog. I breathed on Lake Washington.' }[a.w]; }
      case 'time': { const to = { morning: 8, noon: 12, sunset: 18.6, night: 22 }[a.t]; await me('Hold onto something. I am going to lean on the planet.'); h.go('crouch', .3); await this.run(.36); await this.blast(); await U.fade(true); g.advance(((to - s.hour) % 24 + 24) % 24); await this.run(.4); await U.fade(false); await this.run(.2); await this.arrive(true); return 'Spun it a little. The tides will complain.'; }
      case 'follow': this.follow = true; this.say('Lead the way. I will try to walk slowly.'); h.go('stand', .3); return; case 'stay': this.follow = false; this.say('Standing. I am very good at it.'); h.go('stand', .3); return;
      case 'bye': await this.leave(); return; case 'say': return a.t;
    }
  }

  // ---------------- favors
  private async car() {
    const c = G.veh.parkedNear(this.pl.x, this.pl.z, 60), h = this.hero!, P = G.player; if (!c) { await G.ui.dialogue(['them|No parked car within reach. Take me near a street and ask again.'], 'Siddarth'); return; }
    const C = CARS[c.type], lx = Math.cos(c.rot), lz = -Math.sin(c.rot), fits = [1, -1].map(k => new V(c.x + lx * k * (C.w / 2 + .75), 0, c.z + lz * k * (C.w / 2 + .75))).filter(q => !blockedAt(q.x, q.z)).sort((a, b) => a.distanceTo(this.pl) - b.distanceTo(this.pl)), at = fits[0]; if (!at) return; at.y = this.ground(at.x, at.z); this.say('That one. Nobody is in it. I looked.'); await this.travel(at); const face = Math.atan2(c.x - at.x, c.z - at.z); await this.run(.3, (_, dt) => { this.yaw += angDiff(this.yaw, face) * damp(14, dt); }); this.yaw = face; P.cy = Math.atan2(P.p.x - at.x, P.p.z - at.z); P.cp = .1;
    const m = rideMesh(C.b, C.paint ? PAINT[c.color] : '#ffffff'), y0 = G.world.T.at(c.x, c.z); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.position.set(c.x, y0, c.z); m.rotation.set(0, c.rot, 0); G.scene.add(m); const back = G.veh.takeParked(c); G.crowd.scare(at.x, at.z, 5, face); this.keep = { x: at.x, z: at.z, r: C.len * .62 }; this.shot(at, at.clone().setY(at.y + 1.75), [1.15, -1.15, .85, -.85, 1.5, -1.5, 2.1, -2.1].map(a => face + a), Math.max(6.4, C.len * 1.35), 1, 50); h.go('heave', .35); await this.run(.45); G.snd.hero('creak');
    const top = new V(at.x, at.y + 2.02 - .2, at.z), a = m.position.clone(); h.go('lift', 1.15); const path = async (T: number, f: (k: number) => number) => this.run(T, k => { const e = f(k), u = ease(clamp(e * 1.25, 0, 1)), w = ease(clamp((e - .25) / .75, 0, 1)); m.position.set(lerp(a.x, top.x, w), lerp(a.y, top.y, u), lerp(a.z, top.z, w)); m.rotation.z = Math.sin(e * Math.PI) * .14 * (Math.sin(c.rot - face) > 0 ? 1 : -1); }); await path(1.2, k => k); this.shout(3); this.say(`${C.name[0].toUpperCase() + C.name.slice(1)}. Warm-up weight.`);
    await this.run(2.6, k => { const d = -Math.abs(Math.sin(k * Math.PI * 2)) * .13; m.position.y = top.y + d; this.p.y = at.y; }); h.go('heave', 1.1); await path(1.15, k => 1 - k); m.removeFromParent(); back(); G.snd.foot('land', 1.2); this.fx.puff(c.x, y0, c.z, 16, 3, .7); h.go('stand', .4); await this.run(.5); this.cut(); this.face3();
  }
  /** Signs the ground: one lowercase s. */
  private async laser() {
    const h = this.hero!, P = G.player, s = this.spot(this.p.x, this.p.z, this.yaw + 1.2, 3.2, 8, this.p.clone().setY(this.p.y + 1.2), P.p) ?? this.p.clone().add(new V(Math.sin(this.yaw + 1.2) * 3, 0, Math.cos(this.yaw + 1.2) * 3)); const face = Math.atan2(s.x - this.p.x, s.z - this.p.z); h.go('focus', .35); this.say('Stand back. Further. There.'); G.crowd.scare(s.x, s.z, 4.5, face); this.keep = { x: s.x, z: s.z, r: 2.6 }; const ya = this.shot(s, s.clone().lerp(this.p, .5).setY(s.y + .62), [2.35, -2.35, 2.05, -2.05, 2.7, -2.7, Math.PI].map(a => face + a), 5.6, 2.5, 48); await this.run(.9, (_, dt) => { this.yaw += angDiff(this.yaw, face) * damp(10, dt); });
    const path: number[][] = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t < .5 ? lerp(-.35, Math.PI * 1.5, t * 2) : lerp(Math.PI * .5, -Math.PI * 1.15, (t - .5) * 2), up = t < .5; path.push([Math.cos(a) * (up ? .46 : .5), (up ? -.4 : .42) - Math.sin(a) * (up ? .4 : .42)]); }
    const R = 1.15, yaw = ya, c = Math.cos(yaw), n = Math.sin(yaw), at = (q: number[]) => { const x = q[0] * .86 * R, z = q[1] * .86 * R; return new V(s.x + x * c + z * n, s.y + .03, s.z - x * n + z * c); }; this.fx.burn.lay(s.x, s.y, s.z, R, yaw); this.fx.scorch(path.slice(0, 1), 1); h.M.eyes.emissiveIntensity = 6; G.snd.hero('laser'); let smoke = 0;
    await this.run(2.3, (k, dt) => { const i = Math.max(2, Math.round(k * 60)), b = at(path[Math.min(60, i)]); h.lookAt = b; this.fx.scorch(path.slice(0, i + 1), 1); this.fx.beam(this.eyes(), b); if ((smoke += dt) > .07) { smoke = 0; this.fx.puff(b.x, b.y, b.z, 1, .4, .35, 1.2, 1.2); } }); this.fx.beam(null); h.lookAt = null; h.go('stand', .4); this.say('I sign all my work.'); await this.run(1.8, k => { h.M.eyes.emissiveIntensity = 6 * Math.max(0, 1 - k * 3); this.fx.scorch(path, 1 - k); }); this.cut(); this.face3();
  }
  private eyes() { const b = this.hero!.bones.Head, o = [.032, -.032].map(x => b.localToWorld(new V(x, .041, .094))); return o; }
  private async laps() { const h = this.hero!, P = G.player, c = P.p.clone(), a0 = Math.atan2(this.p.x - c.x, this.p.z - c.z), r0 = this.dist(); this.say('Blink and you will miss it.'); h.clip('Sprint_Loop', 3.2); this.fx.trailOn = true; G.snd.hero('whoosh'); let a = a0, w = 0; const N = Math.PI * 2 * 7; await this.until(dt => { w = Math.min(w + 26 * dt, 13, Math.sqrt(2 * 20 * Math.max(0, N - (a - a0))) + .8); a += w * dt; const k = clamp((a - a0) / 3, 0, 1) * clamp((N - (a - a0)) / 3, 0, 1), r = lerp(r0, Math.max(2.6, Math.min(r0, 3.4)), k); this.p.x = c.x + Math.sin(a) * r; this.p.z = c.z + Math.cos(a) * r; this.p.y = this.ground(this.p.x, this.p.z); this.yaw = a + Math.PI / 2; this.pitch = .25 * clamp(w / 8, 0, 1); if (Math.random() < dt * 14) this.fx.puff(this.p.x, this.p.y, this.p.z, 1, 1, .5, .3, .8); return a - a0 >= N; }); this.fx.trailOn = false; this.pitch = 0; h.go('stand', .25); await this.run(.5, (_, dt) => this.faceTo(this.pl.x, this.pl.z, dt, 12)); this.say('Seven laps. I stopped for coffee on the fourth.'); }
  private async backflip() { const h = this.hero!, y = this.p.y; h.go('crouch', .25); await this.run(.32); h.go('tuck', .22); G.snd.foot('jump', 1); await this.run(1.15, k => { this.p.y = y + 2.4 * 4 * k * (1 - k); this.spin = -Math.PI * 4 * ease(clamp((k - .08) / .84, 0, 1)); if (k > .8 && h.pose === 'tuck') h.go('crouch', .2); }); this.p.y = y; this.spin = 0; this.fx.puff(this.p.x, y, this.p.z, 18, 4, .8); G.snd.foot('land', 1.3); await this.run(.18); h.go('stand', .4); this.say('Double. I got carried away.'); await this.run(.4); }

  // ---------------- every frame
  update(dt0: number) {
    if (G.input.consume('hero')) void this.call(); const h = this.hero; if (!h) return; const dt = Math.min(.1, dt0 * this.fast), P = G.player;
    for (let i = 0; i < this.jobs.length; i++) { const j = this.jobs[i]; if (j.f(dt)) { this.jobs.splice(i--, 1); j.ok(); } } if (this.on || this.fx.group.visible) this.fx.update(dt); if (!this.on) return; if (!h.visible && !this.busy) h.visible = true;
    if (!this.busy) this.free(dt); const R = h.root; R.position.copy(this.p); if (this.spin) { const c = new V(0, 1.05, 0); R.rotation.set(this.spin, this.yaw, 0); R.position.add(c.clone().sub(c.applyQuaternion(R.quaternion))); } else { R.rotation.set(this.pitch, this.yaw, 0); if (this.pitch) { const c = new V(0, 1, 0); R.position.add(c.clone().sub(c.applyQuaternion(R.quaternion))); } }
    this.vel.copy(this.p).sub(this.last).divideScalar(dt); this.last.copy(this.p); if (this.vel.length() > 400) this.vel.setLength(40); h.vel.copy(this.vel); const t = h.t, w = .7 + G.world.sky.cur.rain * 2.5; h.wind.set(Math.sin(t * .31) * w, 0, Math.cos(t * .23) * w).add(this.gust); this.gust.multiplyScalar(1 - damp(.75, dt)); h.floor = this.ground(this.p.x, this.p.z, this.p.y + .6); if (!this.busy || !h.lookAt) h.lookAt = (!this.busy && this.dist() < 9) || this.flying ? null : h.lookAt;
    if (!this.busy && this.dist() < 9 && P.mode !== 'vehicle') h.lookAt = P.person.bones.Head.getWorldPosition(new V()); h.update(dt); this.fx.feed(this.p.clone().addScaledVector(new V(0, 1, 0).applyQuaternion(R.quaternion), 1));
    if (this.flying) { const r = P.person.root, q = SEAT.clone().applyQuaternion(R.quaternion).add(R.position), g = R.quaternion.clone().multiply(SIDE); this.hold.apply(P.person.bones, this.ride!, this.rw); if (this.setting) this.setting(this.setK); else { const k = this.rw; r.position.lerpVectors(this.from, q, k); r.quaternion.slerpQuaternions(this.fq, g, k); } r.updateMatrixWorld(true); P.carry(R.position.x, this.setting ? lerp(R.position.y + .25, R.position.y, this.setK) : R.position.y + .25 * this.rw, R.position.z); }
    const solid = !this.busy && !this.follow; if (this.col.isEnabled() !== solid) this.col.setEnabled(solid); if (solid) { const b = { x: this.p.x, y: this.p.y + .92, z: this.p.z }; this.body.setTranslation(b, false); this.body.setNextKinematicTranslation(b); } this.shove();
  }
  /** Keeps passers-by from walking through him. */
  private shove() { if (this.p.y - h0(this.p) > 2.5) return; const f = (o: { x: number; z: number }) => { const dx = o.x - this.p.x, dz = o.z - this.p.z, d = Math.hypot(dx, dz); if (d < .75 && d > .01) { o.x += dx / d * (.75 - d) * .4; o.z += dz / d * (.75 - d) * .4; } }; const k = this.keep, g = k ? (o: { x: number; z: number }) => { f(o); const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz); if (d < k.r && d > .01) { o.x += dx / d * .06; o.z += dz / d * .06; } } : f; for (const n of G.crowd.list) if (n.on) g(n); for (const a of G.crowd.mass.list) if (a.on && !a.hid && a.far < 40) g(a); }
  /** What he does when nobody has asked for anything. */
  private free(dt: number) {
    const h = this.hero!, P = G.player, d = this.dist(); if (!this.follow) { if (d > 150) { this.gone(); G.ui.toast(`Siddarth took off. Press ${G.input.label('hero')} any time.`); return; } const a = angDiff(this.yaw, Math.atan2(P.p.x - this.p.x, P.p.z - this.p.z)); if (d < 8 && Math.abs(a) > .9) this.still = 1; if (this.still > 0) { this.still -= dt; this.yaw += a * damp(5, dt); } if (d > 1 && h.pose !== 'stand' && h.pose !== 'arms') h.go('stand', .4); this.idle += dt; if (this.idle > 14) { this.idle = 0; h.go(h.pose === 'stand' ? 'arms' : 'stand', .7); } return; }
    // following: floats at your shoulder, stands when you stop
    const sp = P.mode === 'vehicle' ? Math.abs(G.veh.cur?.speed ?? 0) : P.speed, yw = P.mode === 'vehicle' ? G.veh.cur?.yaw ?? P.yaw : P.yaw; this.bumpT = sp > .6 ? 1.4 : this.bumpT - dt; const go = this.bumpT > 0 || d > 5, side = P.mode === 'vehicle' ? 2.1 : 1.6, lead = (sp > .6 ? 1.7 : 0) + sp / 4.5, to = new V(P.p.x - Math.cos(yw) * side + Math.sin(yw) * lead, 0, P.p.z + Math.sin(yw) * side + Math.cos(yw) * lead);
    if (go) { const clear = this.sees(this.eye().setY(P.p.y + 1.6), to.clone().setY(P.p.y + 1.6)) && !blockedAt(to.x, to.z); to.y = clear ? Math.max(this.ground(to.x, to.z, P.p.y + 1.5), P.p.y - .5) + (sp > 5 ? 1.1 : .45) : P.p.y + 3.6; if (!clear) { to.x = P.p.x; to.z = P.p.z; } const k = damp(d > 12 ? 2.2 : 4.5, dt), m = to.sub(this.p).multiplyScalar(k), v = m.length() / dt; this.p.add(m); if (v > 1.5) { const a = v > 2 && sp > 1 ? yw : Math.atan2(m.x, m.z); this.yaw += angDiff(this.yaw, a) * damp(6, dt); } this.pitch = lerp(this.pitch, clamp((v - 1) / 9, 0, 1) * 1.25, damp(4, dt)); h.go(this.pitch > .62 ? 'fly' : 'hover', .45); }
    else { const y = this.ground(this.p.x, this.p.z, this.p.y + .8); if (blockedAt(this.p.x, this.p.z)) { const s = this.spot(P.p.x, P.p.z, P.yaw + 1.6, 1.8, 7, this.eye()); if (s) this.p.lerp(s, damp(5, dt)); return; } this.p.y = Math.max(y, this.p.y - Math.max(.6, (this.p.y - y) * 5) * dt); this.pitch = lerp(this.pitch, 0, damp(6, dt)); if (Math.abs(this.pitch) < .01) this.pitch = 0; this.faceTo(P.p.x, P.p.z, dt, 4); if (this.p.y - y < .25) h.go('stand', .4); }
  }
  /** Takes the camera for the landing, then hands it back smoothly. Returns true while it is in charge. */
  camera(dt: number) {
    const c = G.cam, K = this.cine; if (this.jolt > 0) this.jolt = Math.max(0, this.jolt - dt * 1.9); if (K) { if (K.still) { c.position.copy(K.p); c.up.set(0, 1, 0); c.lookAt(K.t); c.fov = K.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); return true; } const low = this.p.y - K.p.y < 5, t = this.p.clone().add(new V(0, low ? .72 : 1, 0)), to = this.landedCam(K.p); c.position.copy(to); const j = G.set.shake ? this.jolt ** 2 * .16 : 0; c.position.x += (Math.random() - .5) * j; c.position.y += (Math.random() - .5) * j; c.up.set(0, 1, 0); c.lookAt(t.x, Math.min(t.y, K.p.y + 60), t.z); if (Math.abs(c.fov - K.fov) > .05) { c.fov = K.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); return true; }
    G.player.camera(dt); if (this.cb > 0) { this.cb = Math.max(0, this.cb - dt / .8); const e = ease(this.cb); c.position.lerp(this.c0, e); c.quaternion.slerp(this.cq, e); c.fov = lerp(c.fov, this.f0, e); c.updateProjectionMatrix(); c.updateMatrixWorld(); } return false;
  }
  private dolly = 0; private landedCam(p: THREE.Vector3) { const on = this.hero!.pose !== 'drop'; this.dolly = on ? Math.min(1, this.dolly + .0035) : 0; const d = this.p.clone().setY(p.y + .25).sub(p); return p.clone().addScaledVector(d, ease(this.dolly) * .22); }
}
const h0 = (p: THREE.Vector3) => G.world.T.at(p.x, p.z);
