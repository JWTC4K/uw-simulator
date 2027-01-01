/** Cars that have been hit. Parked cars, traffic, security and other players' cars stand still or follow their lane until something drives into them; then they turn into loose bodies (rig.ts) with dents, sparks and smoke.
 * A car out of traffic that is still on its wheels drives on afterwards, one that was parked stays where it was pushed. Local to each player, like the traffic. */
import * as THREE from 'three';
import { G, clamp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { CARS } from './models';
import { push, type Box } from './hit';
import { dent, Rig, type Shape } from './rig';

const V3 = THREE.Vector3, MOST = 9, TOUCH = CG.TERRAIN | CG.BUILD | CG.PROP | CG.CAR | CG.RAG;
/** What a car drives into: the ground, walls, street furniture, cars and loose bodies. Never people, who are bowled over by the ragdoll code. */
export const BODY = () => grp(CG.CAR, TOUCH), WHEEL = () => grp(CG.CAR, CG.TERRAIN | CG.BUILD | CG.CAR);
const WRECK = () => grp(CG.CAR, TOUCH | CG.CHAR);
export function shape(type: string): Shape { const c = CARS[type], a = c.b.ax; return { len: c.len, w: c.w, roof: c.roof, ax: a ? [a[0], a[1], a[2]] : [c.len * .3, -c.len * .3, .3] }; }
/** Ground under a wheel where the world has no collider yet. */
export const under = (x: number, z: number) => G.world.T.at(x, z);
/** A car before it is hit. */
export interface Still { type: string; color: string; x: number; y: number; z: number; yaw: number; /** Forward speed. */ v?: number; pitch?: number; own?: string; /** Puts the original back once nobody is near. */ put?: () => void; /** Lets it drive on by itself. False when it cannot. */ /** Left by the player: parked where it lies once nobody is near. */ stay?: boolean; resume?: (at: { x: number; y: number; z: number; yaw: number }) => boolean }
export interface Wreck { rig: Rig; g: THREE.Group; mesh: THREE.InstancedMesh; s: Still; free: () => void; t: number; still: number; /** Lies still: no physics until something touches it. */ rest: boolean; hurt: number; roll: number; smoke: number; beep: number }

export class Crash {
  list: Wreck[] = []; /** Sends sparks and smoke: set by the owner. */ fx!: { burst(x: number, y: number, z: number, f: THREE.Vector3, sp: number, k: number): void; puff(x: number, y: number, z: number, n: number, dark: boolean): void };
  private others = new Map<string, { b: import('@dimforge/rapier3d-compat').RigidBody; type: string; seen: number; to: THREE.Vector3; q: THREE.Quaternion }>(); private tick = 0;
  /** Turns a standing or driving car into a loose one. */
  add(s: Still, geometry?: THREE.BufferGeometry): Wreck {
    if (this.list.length >= MOST) { const P = G.player.p; let k = 0, far = -1; this.list.forEach((w, i) => { const d = w.rig.pos.distanceTo(P) + (w.rest ? 1e3 : 0); if (d > far) { far = d; k = i; } }); this.drop(k); }
    const m = G.veh.spare(s.type, s.color), rig = new Rig(G.R, G.phys, shape(s.type), WRECK(), WHEEL(), under); /* its driver brakes, or the gearbox does */ rig.c.brake = .32; rig.place(s.x, s.y + .02, s.z, s.yaw, s.pitch ?? 0); if (s.v) rig.setSpeed(s.v); G.scene.add(m.g); const mesh = m.g.children[0] as THREE.InstancedMesh, w: Wreck = { rig, g: m.g, mesh, s, free: m.free, t: 0, still: 0, rest: false, hurt: 0, roll: 0, smoke: 0, beep: 0 };
    if (geometry) { w.hurt = 1; copy(geometry, mesh.geometry); } this.draw(w, 0); this.list.push(w); return w;
  }
  /** Takes one away. The original comes back, or a car the player owns is parked where it lay. */
  drop(i: number, back = true) { const w = this.list[i], p = w.rig.pos; this.list.splice(i, 1); w.rig.free(); w.free(); if (!back) return; if (w.s.own || w.s.stay) G.veh.park(w.s.type, G.veh.paintOf(w.s.color), p.x, G.player.floor(p.x, p.y + 1.6, p.z, 6), p.z, w.s.yaw, w.s.own); else w.s.put?.(); }
  clear() { while (this.list.length) this.drop(0); for (const o of this.others.values()) G.phys.removeRigidBody(o.b); this.others.clear(); }
  /** Wakes everything a moving car is about to touch, so that the physics engine finds a loose body there. me: its box, v: its velocity. */
  reach(me: Box, v: THREE.Vector3, dt: number, skip?: Wreck) {
    const sp = Math.hypot(v.x, v.z); if (sp < 1) return; const far = sp * dt * 2 + .12, ux = v.x / sp, uz = v.z / sp, to: Box = { ...me, x: me.x + ux * far / 2, z: me.z + uz * far / 2, l: me.l + far / 2, w: me.w + .06 };
    for (const s of G.veh.knock(to, (o, oy, ov, min = .9) => { const dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz) || 1; return me.y - oy < 1.4 && oy - me.y < 2 && ((v.x - Math.sin(o.yaw) * ov) * dx + (v.z - Math.cos(o.yaw) * ov) * dz) / d > min; })) this.add(s);
    for (const w of this.list) if (w !== skip && w.rest && push(to, this.box(w))) this.wake(w);
  }
  wake(w: Wreck) { if (!w.rest) return; w.rest = false; w.still = 0; w.rig.body.setBodyType(G.R.RigidBodyType.Dynamic, true); }
  box(w: Wreck): Box { const r = w.rig, s = r.s, flat = r.up.y > .7; return { x: r.pos.x + r.up.x * r.hc, y: r.pos.y, z: r.pos.z + r.up.z * r.hc, yaw: Math.atan2(r.f.x, r.f.z), l: s.len / 2, w: flat ? s.w / 2 : Math.max(s.w, s.roof) / 2 }; }
  /** Other players' cars as moving obstacles: whoever drives into one bounces off, on their own screen. */
  players(left: number) { for (const q of this.others.values()) glide(q.b, q.to, q.q, left); }
  private follow() {
    this.tick++; const P = G.player.p; for (const [id, o] of G.others?.cars() ?? []) { if (o.g.position.distanceTo(P) > 60) continue; let q = this.others.get(id); if (q && q.type !== o.type) { G.phys.removeRigidBody(q.b); q = undefined; } if (!q) { const c = CARS[o.type]; if (!c) continue; const b = G.phys.createRigidBody(G.R.RigidBodyDesc.kinematicPositionBased().setTranslation(o.g.position.x, o.g.position.y, o.g.position.z)); G.phys.createCollider(G.R.ColliderDesc.cuboid(c.w / 2, c.roof / 2 - .12, c.len / 2).setTranslation(0, c.roof / 2 + .1, 0).setFriction(.3).setRestitution(.3).setCollisionGroups(grp(CG.CAR, CG.CAR)), b); this.others.set(id, q = { b, type: o.type, seen: 0, to: new V3(), q: new THREE.Quaternion() }); }
      const t = q.b.translation(); if (Math.hypot(t.x - o.g.position.x, t.z - o.g.position.z) > 6) q.b.setTranslation(o.g.position, true); q.to.copy(o.g.position); q.q.copy(o.g.quaternion); q.seen = this.tick; }
    for (const [id, q] of this.others) if (q.seen !== this.tick) { G.phys.removeRigidBody(q.b); this.others.delete(id); }
  }
  /** The secret car goes through everything: whatever its box touches is thrown out of the way. Returns the places. */
  blast(me: Box, f: THREE.Vector3, sp: number) {
    const at: THREE.Vector3[] = [], R = (a: number, b: number) => a + Math.random() * (b - a), s = Math.min(sp, 62), go = (w: Wreck, x: number, z: number) => { this.wake(w); const dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz) || 1, k = R(3, 9); w.t = 0; w.rig.loose = 2; w.rig.shove(new V3(f.x * s * R(.6, .95) + dx / l * k, R(5, 9) + s * R(.06, .14), f.z * s * R(.6, .95) + dz / l * k), new V3(R(-1, 1), R(-.6, .6), R(-1, 1)).setLength(R(2.5, 6))); at.push(new V3(x, w.rig.pos.y, z)); };
    for (const w of this.list) if (push(me, this.box(w)) && w.rig.v.dot(f) < sp * .4) go(w, w.rig.pos.x, w.rig.pos.z); for (const c of G.veh.knock(me)) go(this.add(c), c.x, c.z); return at;
  }
  /** Before each physics step. */
  pre(dt: number) { for (const w of [...this.list]) { if (w.rest) continue; const v = w.rig.v; if (Math.hypot(v.x, v.z) > 2) this.reach(this.box(w), v, dt, w); w.rig.step(dt); }
    for (const b of G.transit?.buses ?? []) if (b.sp > .5 && b.p.distanceTo(G.player.p) < 130) for (const w of this.list) if (w.rest && push({ x: b.p.x, y: b.p.y, z: b.p.z, yaw: b.yaw, l: 6.3, w: 1.4 }, this.box(w))) this.wake(w); }
  /** What moving cars other than the player's run over: wrecks that still slide, and other players. */
  private mow() { for (const w of this.list) { const v = w.rig.v, sp = Math.hypot(v.x, v.z); if (w.rest || sp < 4) continue; G.veh.loose.sweep(this.box(w), v); G.rag.ram(w.rig.pos, new V3(v.x / sp, 0, v.z / sp), Math.min(sp, 22), w.rig.s.w / 2 + .5); } for (const o of G.others?.map.values() ?? []) { const c = o.seen && o.car && CARS[o.car.type]; if (!c || o.pace < 4 || o.car!.g.position.distanceTo(G.player.p) > 70) continue; const p = o.car!.g.position, f = new V3(Math.sin(o.yaw), 0, Math.cos(o.yaw)); G.veh.loose.sweep({ x: p.x, y: p.y, z: p.z, yaw: o.yaw, l: c.len / 2 + .2, w: c.w / 2 }, f.clone().multiplyScalar(o.pace)); G.rag.ram(p, f, Math.min(o.pace, 24), c.len / 2 + .3); } }
  /** The noise, the dents and the sparks of a knock. Returns how hard it was, 0 to 1. */
  impact(rig: Rig, mesh: THREE.InstancedMesh | undefined, type: string, loud = 1) {
    const K = rig.knock, v = K.v; K.v = 0; if (v < 1.6) return 0; const k = clamp(v / 16, 0, 1), d = K.p.distanceTo(G.player.p); if (d < 90) { G.snd.crash(clamp((.12 + k * .9) * loud / (1 + d * .05), 0, 1)); if (v > 13 && d < 40) G.snd.hero('boom'); } G.transit?.struck(K.p, K.n, v);
    if (v > 3 && d < 120) { this.fx.burst(K.p.x, K.p.y, K.p.z, K.n, v * 1.4, .12 + k * .6); if (v > 9) this.fx.puff(K.p.x, K.p.y, K.p.z, 5, false); }
    const b = CARS[type]?.b.g; if (mesh && b && v > 3.4) { const q = rig.q.clone().invert(), c = rig.body.translation(), p = K.p.clone().sub(new V3(c.x, c.y, c.z)).applyQuaternion(q); p.y += rig.hc; dent(mesh.geometry, b, p, K.n.clone().applyQuaternion(q), Math.min(.3, (v - 2) * .021), .55 + k * .75); } return k;
  }
  private draw(w: Wreck, dt: number) {
    const r = w.rig; w.g.position.copy(r.pos); w.g.quaternion.copy(r.q); w.roll += (r.down ? r.speed : 0) * dt / r.s.ax[2]; const a = w.mesh.geometry.attributes.aRoll as THREE.InstancedBufferAttribute | undefined; if (a) { a.array[0] = w.roll % (Math.PI * 10); a.needsUpdate = true; }
  }
  update(dt: number) {
    this.follow(); this.mow(); const P = G.player.p, cam = G.cam.position, look = G.cam.getWorldDirection(new V3());
    for (let i = this.list.length - 1; i >= 0; i--) {
      const w = this.list[i], r = w.rig, far = r.pos.distanceTo(P); w.t += dt;
      if (!w.rest) {
        r.read(); const T = G.world.T, c = r.body.translation(), ty = T.at(c.x, c.z); if (c.y < ty && c.y > ty - 4 && ty > G.world.meta.lake - .5) { r.body.setTranslation({ x: c.x, y: ty + .5, z: c.z }, true); r.body.setLinvel({ x: r.v.x * .6, y: Math.max(0, r.v.y), z: r.v.z * .6 }, true); }
        w.hurt += this.impact(r, w.mesh, w.s.type, .8); this.draw(w, dt); w.still = r.v.length() < .25 && r.w.length() < .2 ? w.still + dt : 0; if (c.y < ty - 12 || c.y < G.world.meta.lake - 3) { this.drop(i); continue; }
        if (w.still > .7 || w.t > 14 && r.v.length() < 1.2) { if (r.up.y > .93 && w.hurt < 1.1 && w.s.resume?.({ x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: Math.atan2(r.f.x, r.f.z) })) { this.drop(i, false); continue; } w.rest = true; r.body.setLinvel({ x: 0, y: 0, z: 0 }, false); r.body.setAngvel({ x: 0, y: 0, z: 0 }, false); r.body.setBodyType(G.R.RigidBodyType.Fixed, false); }
      }
      if (w.hurt > 1.3 && far < 70 && (w.smoke -= dt) < 0) { w.smoke = .16; const e = r.pos.clone().addScaledVector(r.f, r.s.len * .34).addScaledVector(r.up, r.s.roof * .5); this.fx.puff(e.x, e.y, e.z, 1, w.hurt > 2.4); }
      const seen = (r.pos.x - cam.x) * look.x + (r.pos.z - cam.z) * look.z > -6; if (far > 230 || w.rest && w.t > 25 && far > (seen ? 95 : 45)) this.drop(i);
    }
  }
  /** Whether a point lies behind a wreck's bumper, for traffic to stop. */
  each(f: (x: number, z: number) => void) { for (const w of this.list) f(w.rig.pos.x, w.rig.pos.z); }
  /** What the player on foot can do with the nearest one. */
  near(p: THREE.Vector3): { d: number; label: string; go: () => void } | null {
    let best: { d: number; label: string; go: () => void } | null = null; for (const w of this.list) { const r = w.rig, d = Math.hypot(r.pos.x + r.up.x * r.hc - p.x, r.pos.z + r.up.z * r.hc - p.z); if (d > 3.4 || Math.abs(r.pos.y - p.y) > 2.5 || best && d > best.d || r.v.length() > 1) continue; const name = CARS[w.s.type].name;
      best = r.up.y > .75 ? { d, label: `Drive the ${name}`, go: () => { const i = this.list.indexOf(w); if (i < 0) return; const g = w.mesh.geometry.clone(), at = { ...w.s, x: r.pos.x, z: r.pos.z, yaw: Math.atan2(r.f.x, r.f.z) }, hurt = w.hurt; this.drop(i, false); G.veh.climbIn(at, g, hurt); } } : { d, label: `Push the ${name} back on its wheels`, go: () => { this.wake(w); r.right(); w.t = 0; G.snd.foot('jump', 1); } }; }
    return best;
  }
}
/** Moves a body that follows a script towards its place, over the physics steps left in this frame, so that what it hits feels its true speed. */
export function glide(b: import('@dimforge/rapier3d-compat').RigidBody, to: THREE.Vector3, q: THREE.Quaternion, left: number) { const t = b.translation(), r = b.rotation(), k = 1 / Math.max(1, left); b.setNextKinematicTranslation({ x: t.x + (to.x - t.x) * k, y: t.y + (to.y - t.y) * k, z: t.z + (to.z - t.z) * k }); b.setNextKinematicRotation(new THREE.Quaternion(r.x, r.y, r.z, r.w).slerp(q, k)); }
/** Gives one car's dents to another of the same kind. */
export function copy(from: THREE.BufferGeometry, to: THREE.BufferGeometry) { for (const n of ['position', 'normal']) { const a = from.attributes[n] as THREE.BufferAttribute, b = to.attributes[n] as THREE.BufferAttribute; if (a.count === b.count) { (b.array as Float32Array).set(a.array as Float32Array); b.needsUpdate = true; } } }
