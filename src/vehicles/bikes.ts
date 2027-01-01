/** Bikes and scooters that something has run into. They leave the ground, tumble, clatter about and lie where they stop until someone picks them up or walks off.
 * Whoever was riding flies too (ragdoll.ts), gets up again and carries on along the path on foot. Local to each player, like the crowd and the traffic. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp } from '../core/ctx';
import { CG, grp } from '../world/world';
import type { Agent } from '../npc/mass';
import type { Npc } from '../npc/crowd';
import { ridePose, endPose, WRAP } from './ride';
import type { Box } from './hit';

const V3 = THREE.Vector3, MOST = 12, LEMON = '#f5d90a', R = (a: number, b: number) => a + Math.random() * (b - a);
/** What people say once they are on their feet again. */
const BACK = ['I had right of way!', 'My unlock fee!', 'Nine dollars. For that.', 'Is my laptop okay?', 'Did anyone film that?', 'I am wearing a helmet for a reason!', 'I am walking to class. Forever.', 'Ten out of ten. Again?', 'That was my good jacket.', 'Tell my TA I will be late.'];
export interface Loose { rb: RAPIER.RigidBody; g: THREE.Group; free: () => void; type: string; color: string; t: number; roll: number; spin: number; v: THREE.Vector3; /** Gives the parked original back once nobody is near. */ put?: () => void; clank: number }
/** Is x, z inside the box, or within pad of it? Returns how far along and across. */
export function inside(b: Box, x: number, y: number, z: number, pad: number): { a: number; b: number } | null {
  const dx = x - b.x, dz = z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw), a = dx * s + dz * c, q = dx * c - dz * s; return Math.abs(a) < b.l + pad && Math.abs(q) < b.w + pad && Math.abs(y - b.y) < 1.7 ? { a, b: q } : null;
}

export class Bikes {
  list: Loose[] = []; private say: { n: Npc; t: number }[] = []; private box = new Map<string, THREE.Box3>();
  /** Throws a bike or scooter into the air from where it stands. */
  toss(type: string, color: string, x: number, y: number, z: number, yaw: number, v: THREE.Vector3, put?: () => void, turn?: THREE.Vector3) {
    if (this.list.length >= MOST) { const P = G.player.p; let k = 0, far = -1; this.list.forEach((q, i) => { const d = q.g.position.distanceTo(P) + q.t; if (d > far) { far = d; k = i; } }); this.drop(k); }
    const b = G.veh.baked(type), m = G.veh.spare(type, color), A = G.R; let s = this.box.get(type); if (!s) { b.g.computeBoundingBox(); this.box.set(type, s = b.g.boundingBox!.clone()); }
    const q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw), L = s.max.z - s.min.z, H = s.max.y, W = s.max.x - s.min.x, mid = (s.max.z + s.min.z) / 2, r = type === 'board' ? .05 : type === 'scooter' ? .12 : .3, board = type === 'board'; m.g.position.set(x, y, z); m.g.quaternion.copy(q); G.scene.add(m.g);
    const w = turn ?? new V3(R(-1, 1), R(-1.4, 1.4), R(-1, 1)).setLength(R(5, 11)), rb = G.phys.createRigidBody(A.RigidBodyDesc.dynamic().setTranslation(x, y + .06, z).setRotation(q).setLinvel(v.x, v.y, v.z).setAngvel(w).setLinearDamping(.12).setAngularDamping(.55).setCcdEnabled(true));
    // two wheels, the frame between them, and the bars up front: enough for it to roll, skip and come to rest on a pedal
    const add = (hx: number, hy: number, hz: number, X: number, Y: number, Z: number, d: number) => G.phys.createCollider(A.ColliderDesc.roundCuboid(Math.max(.01, hx - .015), Math.max(.01, hy - .015), Math.max(.01, hz - .015), .015).setTranslation(X, Y, Z).setDensity(d).setFriction(.55).setRestitution(.42).setCollisionGroups(grp(CG.RAG, CG.TERRAIN | CG.BUILD | CG.PROP | CG.CAR)), rb);
    if (board) add(W / 2, .045, L / 2, 0, .06, mid, 260); else { add(.03, r, r, 0, r, s.max.z - r, 420); add(.03, r, r, 0, r, s.min.z + r, 420); add(.05, .06, L * .3, 0, type === 'scooter' ? .14 : H * .5, mid, 700); add(W / 2, .035, .04, 0, H - .06, s.max.z - L * .27, 260); add(.03, H * .32, .03, 0, H * .62, s.max.z - L * .22, 260); }
    this.list.push({ rb, g: m.g, free: m.free, type, color, t: 0, roll: 0, spin: v.length(), v: v.clone(), put, clank: 0 });
  }
  private drop(i: number, back = true) { const q = this.list[i]; this.list.splice(i, 1); G.phys.removeRigidBody(q.rb); q.free(); if (back) q.put?.(); }
  clear() { while (this.list.length) this.drop(0); }
  /** How something flies that was hit at one spot by a box moving at v. */
  private fly(me: Box, v: THREE.Vector3, x: number, z: number, up: number) { const sp = Math.min(v.length(), 30), k = sp / (v.length() || 1), dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1; return new V3(v.x * k * R(.85, 1.15) + dx / d * R(.8, 2.4), up + sp * R(.2, .32), v.z * k * R(.85, 1.15) + dz / d * R(.8, 2.4)); }
  /** A car or bus moving at v runs over everything on two wheels in its way. Returns how many it hit. */
  sweep(me: Box, v: THREE.Vector3, riders = true) {
    const sp = Math.hypot(v.x, v.z); if (sp < 2.5) return 0; let n = 0, soft = 0;
    for (const s of G.veh.smallIn(me, .22)) { const f = this.fly(me, v, s.x, s.z, 1.6), put = s.take(); this.toss(s.type, s.color, s.x, s.y, s.z, s.rot, f, put); n++; }
    if (riders) for (const a of G.crowd.mass.list) if (a.on && !a.hid && a.ride && a.far < 130 && inside(me, a.x, a.y, a.z, .4)) { if (this.unseat(a, me, v)) soft++; }
    if (n + soft) { const d = Math.hypot(me.x - G.player.p.x, me.z - G.player.p.z); if (d < 80) { G.snd.crash(clamp((.3 + sp * .02) / (1 + d * .05), 0, .9)); if (d < 25 && Math.random() < .6) G.snd.bell(); } } return n + soft;
  }
  /** Someone out of the crowd comes off: they go one way, the bike another. */
  private unseat(a: Agent, me: Box, v: THREE.Vector3) {
    const kind = a.ride!, type = kind === 'bike' ? 'bike' : 'scooter', color = kind === 'scooter' ? LEMON : '#' + G.crowd.mass.paint(a).getHexString(), x = a.x, y = a.y, z = a.z, yaw = a.yaw, roll = a.roll; this.toss(type, color, x, y, z, yaw, this.fly(me, v, x, z, 2.2));
    const n = G.crowd.embody(a); if (!n) return true; const g = new THREE.Object3D(); g.position.set(x, y, z); g.rotation.y = yaw; g.updateMatrixWorld(); ridePose(n.p, kind, G.veh.baked(type), g, { roll, lean: 0, speed: 5, pushing: 0, air: 0, trick: 0, t: G.t }); G.rag.hit(n, this.fly(me, v, x, z, 4.2), true, true); endPose(n.p); n.p.inner.position.set(0, 0, 0); n.p.inner.rotation.set(0, 0, 0); if (this.say.length < 4) this.say.push({ n, t: 3.4 }); return true;
  }
  /** What the player on foot can get back on. */
  near(p: THREE.Vector3): { d: number; label: string; go: () => void } | null {
    let b: Loose | null = null, bd = 1.7; for (const q of this.list) { const d = Math.hypot(q.g.position.x - p.x, q.g.position.z - p.z); if (d < bd && Math.abs(q.g.position.y - p.y) < 1.6 && q.v.length() < 1.2 && q.t > .6) { bd = d; b = q; } } if (!b) return null; const q = b;
    return { d: bd, label: `Pick up the ${q.type === 'scooter' ? 'Lemon scooter' : q.type === 'ebike' ? 'Lemon bike' : q.type === 'board' ? 'skateboard' : 'bike'}`, go: () => { const i = this.list.indexOf(q); if (i < 0) return; const t = q.g.position.clone(); this.drop(i, false); G.veh.enter(q.type, q.color, t.x, t.z, G.player.yaw); } };
  }
  update(dt: number) {
    const P = G.player.p, cam = G.cam.position, look = G.cam.getWorldDirection(new V3()), T = G.world.T;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i], t = q.rb.translation(), r = q.rb.rotation(), v = q.rb.linvel(), ty = T.at(t.x, t.z), far = Math.hypot(t.x - P.x, t.z - P.z); q.t += dt; q.clank -= dt;
      if (t.y < ty - .3 && t.y > ty - 5) { q.rb.setTranslation({ x: t.x, y: ty + .3, z: t.z }, true); q.rb.setLinvel({ x: v.x * .6, y: Math.abs(v.y) * .3, z: v.z * .6 }, true); }
      const jolt = Math.hypot(v.x - q.v.x, v.y - q.v.y, v.z - q.v.z); if (jolt > 2.6 && q.clank < 0 && q.t > .08 && far < 60) { q.clank = .16; G.snd.crash(clamp(jolt * .035 / (1 + far * .07), 0, .45)); if (jolt > 6 && q.type !== 'board' && Math.random() < .5) G.snd.bell(); if (jolt > 5) G.veh.smash.burst(t.x, t.y, t.z, new V3(v.x, 0, v.z).normalize(), jolt, .12); }
      q.v.set(v.x, v.y, v.z); q.g.position.set(t.x, t.y, t.z); q.g.quaternion.set(r.x, r.y, r.z, r.w); q.spin *= 1 - Math.min(1, dt * .5); if (q.spin > .2) { q.roll = (q.roll + q.spin * dt / .3) % WRAP; const a = (q.g.children[0] as THREE.InstancedMesh).geometry.attributes.aRoll as THREE.InstancedBufferAttribute; a.array[0] = q.roll; a.needsUpdate = true; }
      const seen = (t.x - cam.x) * look.x + (t.z - cam.z) * look.z > -4; if (far > 170 || t.y < G.world.meta.lake - 2 || q.t > 18 && far > (seen ? 90 : 34)) this.drop(i);
    }
    for (let i = this.say.length - 1; i >= 0; i--) { const s = this.say[i]; if ((s.t -= dt) > 0) continue; this.say.splice(i, 1); if (s.n.on && s.n.dist < 30) G.crowd.bark(s.n, BACK[(Math.random() * BACK.length) | 0]); }
  }
}
