/** A harmless ragdoll. People get knocked over, tumble across the ground and stand back up. Nothing hurts and nobody stays down. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp } from '../core/ctx';
import { CG, grp } from '../world/world';
import type { Person } from '../npc/chars';
import type { Npc } from '../npc/crowd';
import { Slip } from './slip';
import { inside } from '../vehicles/bikes';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0);
/** Ragdoll pieces touch the ground, walls, props and cars. They ignore each other and the player's own capsule. */
const TOUCH = CG.TERRAIN | CG.BUILD | CG.PROP | CG.CAR;
/** One rigid piece: the bone it drives, the bone where it hangs from its parent, and its size. hinge 1 is a knee and -1 an elbow. */
interface Seg { id: string; bone: string; a: string; b: string; ext: number; r: number; up?: string; hinge?: 1 | -1 }
const SEGS: Seg[] = [
  { id: 'hips', bone: 'pelvis', a: 'pelvis', b: 'spine_02', ext: 0, r: .13 },
  { id: 'chest', bone: 'spine_02', a: 'spine_02', b: 'neck_01', ext: 0, r: .15, up: 'hips' },
  { id: 'head', bone: 'Head', a: 'neck_01', b: 'Head', ext: .17, r: .1, up: 'chest' },
  ...(['l', 'r'] as const).flatMap((s): Seg[] => [
    { id: 'ua' + s, bone: 'upperarm_' + s, a: 'upperarm_' + s, b: 'lowerarm_' + s, ext: 0, r: .055, up: 'chest' },
    { id: 'la' + s, bone: 'lowerarm_' + s, a: 'lowerarm_' + s, b: 'hand_' + s, ext: .09, r: .045, up: 'ua' + s, hinge: -1 },
    { id: 'th' + s, bone: 'thigh_' + s, a: 'thigh_' + s, b: 'calf_' + s, ext: 0, r: .08, up: 'hips' },
    { id: 'sh' + s, bone: 'calf_' + s, a: 'calf_' + s, b: 'foot_' + s, ext: .07, r: .06, up: 'th' + s, hinge: 1 },
  ]),
];
interface Part { s: Seg; rb: RAPIER.RigidBody; q0: THREE.Quaternion; off: THREE.Quaternion; C0: THREE.Vector3; bp: THREE.Vector3; bone: THREE.Object3D; up?: Part }
const tq = new Q(), tv = new V(), tw = new V();

/** The body of one person while it is loose: eleven capsules on ball joints that drive the bones. */
export class Doll {
  parts: Part[] = []; t = 0; calm = 0; phase: 'fall' | 'rise' | 'done' = 'fall'; k = 0; freed = false; private held = new Map<Part, THREE.Quaternion>(); private heldAt = new V();
  constructor(readonly p: Person, v: THREE.Vector3, readonly npc?: Npc) {
    p.root.updateMatrixWorld(true); const R = G.R, by = new Map<string, Part>(), w = new V().crossVectors(UP, tv.set(v.x, 0, v.z).normalize()).multiplyScalar(Math.min(6, Math.hypot(v.x, v.z) * .5));
    for (const s of SEGS) {
      const A = p.bones[s.a].getWorldPosition(new V()), B = p.bones[s.b].getWorldPosition(new V()), d = B.clone().sub(A); if (d.lengthSq() < 1e-6) d.set(0, -1, 0); d.normalize();
      const E = B.clone().addScaledVector(d, s.ext), len = A.distanceTo(E), C = A.clone().add(E).multiplyScalar(.5), q = new Q().setFromUnitVectors(UP, d), bone = p.bones[s.bone], off = q.clone().invert().multiply(bone.getWorldQuaternion(new Q())), bp = bone.getWorldPosition(new V()).sub(C).applyQuaternion(q.clone().invert());
      const rb = G.phys.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(C.x, C.y, C.z).setRotation(q).setLinvel(v.x, v.y, v.z).setAngvel({ x: w.x + (Math.random() - .5) * 2, y: w.y + (Math.random() - .5) * 2, z: w.z + (Math.random() - .5) * 2 }).setLinearDamping(.25).setAngularDamping(1.1).setCcdEnabled(true));
      G.phys.createCollider(R.ColliderDesc.capsule(Math.max(.01, len / 2 - s.r), s.r).setDensity(700).setFriction(1).setRestitution(.08).setCollisionGroups(grp(CG.RAG, npc || G.player.solid !== CG.ROOM ? TOUCH : CG.ROOM)), rb);
      const part: Part = { s, rb, q0: q, off, C0: C, bp, bone, up: s.up ? by.get(s.up) : undefined }; by.set(s.id, part); this.parts.push(part);
      if (part.up) { const u = part.up, inv = (o: Part) => o.q0.clone().invert(); G.phys.createImpulseJoint(R.JointData.spherical(A.clone().sub(u.C0).applyQuaternion(inv(u)), A.clone().sub(C).applyQuaternion(inv(part))), u.rb, rb, true); }
    }
  }
  get hips() { return this.parts[0]; }
  /** Where the middle of the body is. */
  at() { const t = this.hips.rb.translation(); return tv.set(t.x, t.y, t.z); }
  /** Writes a bone's rotation from a world rotation, keeping its parent's. */
  private place(b: THREE.Object3D, wq: THREE.Quaternion) { b.parent!.updateWorldMatrix(true, false); b.quaternion.copy(b.parent!.getWorldQuaternion(tq).invert().multiply(wq)); b.updateMatrixWorld(true); }
  private plant(b: THREE.Object3D, wp: THREE.Vector3) { b.parent!.updateWorldMatrix(true, false); b.position.copy(b.parent!.worldToLocal(wp)); b.updateMatrixWorld(true); }
  /** Puts the skeleton where the bodies are. */
  apply() {
    for (const q of this.parts) { const r = q.rb.rotation(), t = q.rb.translation(), wq = new Q(r.x, r.y, r.z, r.w); if (q === this.hips) this.plant(q.bone, new V(q.bp.x, q.bp.y, q.bp.z).applyQuaternion(wq).add(tw.set(t.x, t.y, t.z))); this.place(q.bone, wq.multiply(q.off)); }
  }
  /** Elbows and knees only fold the right way. A hyperextended joint gets a push back. */
  limits() {
    const H = this.hips, hr = H.rb.rotation(), lat = new V(1, 0, 0).applyQuaternion(new Q(hr.x, hr.y, hr.z, hr.w));
    for (const q of this.parts) {
      if (!q.s.hinge || !q.up) continue; const a = q.up.rb.rotation(), b = q.rb.rotation(), u = new V(0, 1, 0).applyQuaternion(new Q(a.x, a.y, a.z, a.w)), l = new V(0, 1, 0).applyQuaternion(new Q(b.x, b.y, b.z, b.w)), val = new V().crossVectors(u, l).dot(lat) * q.s.hinge;
      if (val < -.06) { const m = Math.min(.3, -val * .35), ax = lat.clone().multiplyScalar(q.s.hinge * m); q.rb.applyTorqueImpulse(ax, true); q.up.rb.applyTorqueImpulse(ax.negate(), true); }
    }
  }
  /** Still enough to stand up from? */
  settled(dt: number) { const l = this.hips.rb.linvel(), c = this.parts[1].rb.angvel(); this.calm = Math.hypot(l.x, l.y, l.z) < .7 && Math.hypot(c.x, c.y, c.z) < 1.8 ? this.calm + dt : 0; return this.calm > .45; }
  /** Stops the physics and remembers the pose, so the get-up can ease out of it. */
  rise() { this.held.clear(); for (const q of this.parts) this.held.set(q, q.bone.getWorldQuaternion(new Q())); this.heldAt.copy(this.hips.bone.getWorldPosition(new V())); this.free(); this.phase = 'rise'; this.k = 0; }
  /** Blends from the held pose to whatever the animation says. Runs after the animation each frame. */
  blend(k: number) {
    const e = k * k * (3 - 2 * k), cur = this.hips.bone.getWorldPosition(new V()); this.plant(this.hips.bone, this.heldAt.clone().lerp(cur, e));
    for (const q of this.parts) { const now = q.bone.getWorldQuaternion(new Q()); this.place(q.bone, this.held.get(q)!.clone().slerp(now, e)); }
  }
  /** Takes the bodies out of the physics world. The parts stay listed for the get-up blend. */
  free() { if (this.freed) return; this.freed = true; for (const q of this.parts) G.phys.removeRigidBody(q.rb); }
}

export class Rags {
  docs: Doll[] = []; mine?: Doll; private first = false; /** Seconds before the player can tumble again. */ private cool = 0;
  /** The wet-brick disaster in Red Square. */
  slip = new Slip(this);
  /** Somebody else decides how the player's loose body travels, for as long as this returns true. After that the fall ends the usual way. */
  flight: ((d: Doll, dt: number) => boolean) | null = null;
  /** True while the player is loose or getting up. */
  get down() { return !!this.mine || this.slip.on; }
  /** Only on plain campus ground: not in a match, a cutscene, a battle or in the air with a cape. */
  private ok() { const P = G.player; return G.playing && !G.game.scene && !G.royale.on && !G.titan.on && !G.mog.on && !G.chess.on && !G.ss.flying && !G.undead.on && (P.mode === 'foot' || P.mode === 'vehicle'); }
  has(n: Npc) { return this.docs.some(d => d.npc === n); }

  /** A pedestrian gets knocked over. */
  hit(n: Npc, v: THREE.Vector3, quiet = false, always = false) {
    if (this.has(n) || this.docs.length > 13 || !always && this.docs.length > (quiet ? 11 : 5)) return; v.clampLength(0, always ? 24 : 15); const d = new Doll(n.p, v, n); this.docs.push(d); n.act = 'idle'; n.until = G.t + 1e3; n.p.stands(false); G.snd.fall(quiet ? .6 : 1);
  }
  /** Anything on wheels, or someone sprinting, runs into people. Returns true if anyone was hit. */
  ram(p: THREE.Vector3, f: THREE.Vector3, speed: number, reach = 1.15) {
    if (speed < 3.8 || !this.ok()) return false; let any = false;
    for (const n of G.crowd.list) {
      if (!n.on || n.actor || n.act === 'sit' || this.has(n)) continue; const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > reach || Math.abs(n.y - p.y) > 1.4 || dx * f.x + dz * f.z < -.25) continue;
      this.hit(n, new V(f.x * speed * .9 + dx / d * 1.3, 2.6 + speed * .22, f.z * speed * .9 + dz / d * 1.3)); any = true;
    }
    return any;
  }
  /** The player comes off a ride at a wall. */
  /** In a race nobody is thrown off: a crash only costs speed. */
  get racing() { const p = G.race.s.phase as string; return !!G.trials.run || !!G.race.mine && p === 'run'; }
  crash(f: THREE.Vector3, speed: number) { if (this.racing || this.mine || this.cool > 0 || !this.ok()) return false; this.tumble(new V(f.x * speed * .6, 3.4, f.z * speed * .6)); return true; }
  /** The player is thrown or falls. */
  tumble(v: THREE.Vector3, max = 16) {
    const P = G.player; if (this.mine || !this.ok()) return; v.clampLength(0, max); const d = this.mine = new Doll(P.person, v); this.first = P.first; P.first = false; const r = G.veh.cur; if (r) { G.veh.leave(true); G.veh.bolt(r, v); } P.rag = true; P.mode = 'busy'; P.col.setEnabled(false); P.person.stands(false); P.emote('Idle_Loop', .01); G.snd.fall(1.2);
    void d;
  }

  /** Thrown high, off a ride too. Returns false when the player cannot be knocked over now. */
  launch(v: THREE.Vector3) { if (this.racing || this.down || this.cool > 0 || G.player.frozen || !this.ok()) return false; this.tumble(v, 30); return !!this.mine; }
  /** Thrown so hard that something else takes over from there (flight). */
  hurl(v: THREE.Vector3, flight: (d: Doll, dt: number) => boolean) { if (this.down || !this.ok()) return false; this.tumble(v, 80); if (!this.mine) return false; this.flight = flight; return true; }
  /** True when a passing rider may knock the player down: on foot, and not just up from the last time. */
  get open() { return !this.down && this.cool <= 0 && G.player.mode === 'foot' && !G.player.frozen && this.ok(); }
  /** Riders on campus, and other players riding or sprinting, knock down whoever they run into. */
  private struck() {
    const p = G.player.p, at = (x: number, y: number, z: number, yaw: number, speed: number, reach: number) => {
      const dx = p.x - x, dz = p.z - z, fx = Math.sin(yaw), fz = Math.cos(yaw), on = dx * fx + dz * fz; if (dx * dx + dz * dz > reach * reach || Math.abs(p.y - y) > 1.4 || on < -.1) return false;
      G.snd.crash(.5); G.player.shake = .5; this.tumble(new V(fx * speed * 1.1 + dx, 3.2 + speed * .15, fz * speed * 1.1 + dz)); return true;
    };
    for (const a of G.crowd.mass.list) if (a.on && a.ride && a.far < 2 && at(a.x, a.y, a.z, a.yaw, a.vel, 1.1)) { this.cool = 10; return; }
    for (const o of G.others.map.values()) { const m = o.s?.mode, w = m === 'scooter' || m === 'bike' || m === 'board'; if (o.pace > (w ? 3.5 : 5.4) && (w || m === 'foot') && at(o.x, o.y, o.z, o.yaw, o.pace, w ? 1.15 : .85)) return; }
  }
  /** A car, a bus or a wreck still sliding catches the player on foot or on anything small. */
  private runOver() {
    const P = G.player, p = P.p, cur = G.veh.cur; if (cur?.kind === 'car' || this.down || this.cool > 0 || this.racing || P.frozen || !this.ok()) return;
    for (const c of G.veh.movers(p.x, p.z, 10)) {
      const q = inside({ ...c, y: p.y }, p.x, p.y, p.z, .32), sp = Math.hypot(c.vx, c.vz); if (!q || p.y - c.y > c.h * .8 || c.y - p.y > 1.2) continue; const fx = c.vx / sp, fz = c.vz / sp, on = (p.x - c.x) * fx + (p.z - c.z) * fz, mine = cur ? cur.speed * (Math.sin(cur.yaw) * fx + Math.cos(cur.yaw) * fz) : P.v.x * fx + P.v.z * fz;
      // walking into the side of one is not being hit by it
      if (sp - mine < 2.2 || on < c.l * .45 && Math.abs(q.b) > c.w * .75) continue; const s = Math.min(sp, 24), d = Math.hypot(p.x - c.x, p.z - c.z) || 1; c.halt?.(); G.snd.crash(clamp(.4 + s * .03, 0, 1)); P.shake = .8;
      this.tumble(new V(fx * s * .95 + (p.x - c.x) / d * 1.6, 3.4 + s * .3, fz * s * .95 + (p.z - c.z) / d * 1.6), 30); return;
    }
  }
  update(dt: number) {
    this.cool -= dt; this.runOver(); const P = G.player; this.slip.update(dt);
    // the player's own triggers: a long drop, or a sprint into a wall
    if (!this.mine && this.cool <= 0 && P.mode === 'foot' && !P.rag && this.ok()) {
      if (!P.ground && P.v.y < -11 && !P.flip.on && P.wr.k < .1) this.tumble(new V(P.v.x * .8, P.v.y * .5, P.v.z * .8)); else if (P.bump) this.tumble(new V(-Math.sin(P.yaw) * 3.4, 3, -Math.cos(P.yaw) * 3.4));
    }
    if (this.open) { this.struck(); if (P.ground && P.speed > 5.4 && !this.mine && this.ram(P.p, new V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), P.speed, .9)) { P.v.x *= .6; P.v.z *= .6; P.shake = Math.max(P.shake, .25); } }
    for (let i = this.docs.length - 1; i >= 0; i--) { const d = this.docs[i], n = d.npc!; if (!n.on || this.step(d, dt, n)) { d.free(); d.phase = 'done'; this.docs.splice(i, 1); } }
    if (this.mine && this.step(this.mine, dt)) { this.mine = undefined; this.cool = Math.max(4, this.cool); P.rag = false; P.first = this.first; P.bump = false; }
  }
  /** Moves one ragdoll along. Returns true when it is over. */
  private step(d: Doll, dt: number, n?: Npc) {
    const P = G.player, T = G.world.T; d.t += dt;
    if (d.phase === 'fall') {
      if (!n && this.flight) { d.limits(); d.apply(); const c = d.at(); P.carry(c.x, c.y - .55, c.z); if (this.flight(d, dt)) return false; this.flight = null; d.t = 0; d.calm = 0; return false; }
      d.limits(); d.apply(); const c = d.at(), room = !n && P.solid === CG.ROOM, ty = room ? P.floor(c.x, c.y + .3, c.z, 3) : T.at(c.x, c.z);
      if (n) { n.x = c.x; n.z = c.z; n.y = ty; n.act = 'idle'; n.until = G.t + 1e3; n.p.stands(false); } else { P.carry(c.x, Math.max(ty, c.y - .55), c.z); P.v.set(0, 0, 0); }
      if (c.y < ty - 4 || d.t > (n ? 4.5 : 7) || (d.t > (n ? 1.1 : 1.5) && d.settled(dt))) {
        const x = c.x, z = c.z, ground = n ? ty : P.floor(x, c.y + .6, z, 3), yaw = n ? n.yaw : P.yaw; d.rise();
        if (n) { n.y = ground; n.p.play('Idle_Loop', 0); n.until = G.t + 2 + Math.random() * 3; }
        else { let gx = x, gz = z, gy = Math.max(ground, ty); if (!room && ty < G.world.meta.lake - .3) { gx = G.s.x; gz = G.s.z; gy = G.world.T.at(gx, gz) + .2; } P.mode = 'foot'; P.col.setEnabled(true); P.teleport(gx, gy, gz, yaw); P.person.play('Idle_Loop', 0); }
      }
      return false;
    }
    d.k = clamp(d.k + dt / .7, 0, 1); d.blend(d.k); return d.k >= 1;
  }
}
