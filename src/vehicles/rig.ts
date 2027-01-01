/** A car as a rigid body on four springs. The physics engine moves it; this file adds the suspension, the tyres and the engine, so bounces, rollovers and jumps come out by themselves.
 * Used for the car the player drives and for every car that has been hit. Knows nothing about the game, so the tests can run it alone. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';

type R3 = typeof RAPIER; const V3 = THREE.Vector3, clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export interface Shape { len: number; w: number; roof: number; /** Front axle, rear axle and wheel radius, in metres from the middle. */ ax: [number, number, number] }
export interface Controls { /** -1 to 1. */ throttle: number; steer: number; /** 0 to 1. */ brake: number; hand: boolean; /** Lean in the air. */ tilt: number; top: number; acc: number; grip: number; /** 0 to 1: how much the ground slows it. */ drag: number }
/** Cars fall a little faster than real ones: jumps feel heavy instead of floaty. */
export const PULL = 1.35, GRAV = 9.81 * PULL;
/** How far the springs give before the car leaves the ground, in metres. */
const DROOP = .14, ZETA = .55, MU = 1.15;
export const massOf = (s: Shape) => s.len > 9 ? 9000 : clamp(s.len * s.w * s.roof * 108, 260, 5200);
export const idle = (): Controls => ({ throttle: 0, steer: 0, brake: 0, hand: false, tilt: 0, top: 24, acc: 7, grip: 1, drag: 0 });

export class Rig {
  body: RAPIER.RigidBody; cols: RAPIER.Collider[] = []; mass: number; /** Height of the centre of mass over the wheels' contact with the road. */ hc: number;
  c = idle(); /** Wheels touching something. */ down = 0; /** Seconds off the ground. */ air = 0; /** Seconds left of tumbling freely after a knock. */ loose = 0; /** Seconds spent lying on the roof or a side. */ over = 0; /** How fast the wheels slide sideways, m/s. */ slide = 0;
  /** The hardest knock since it was last read: change of speed in m/s, where, and which way it pushed. */ knock = { v: 0, p: new V3(), n: new V3() };
  pos = new V3(); q = new THREE.Quaternion(); v = new V3(); w = new V3(); up = new V3(0, 1, 0); f = new V3(0, 0, 1); side = new V3(1, 0, 0); speed = 0;
  private want = new V3(); private known = false; private ray: RAPIER.Ray; private track: number; private squat = [0, 0, 0, 0];
  constructor(R: R3, private world: RAPIER.World, public s: Shape, groups: number, private rayGroups: number, /** Ground height where the world has no collider yet. */ private ground?: (x: number, z: number) => number, /** The player drives it: steering does not try to roll it over. */ public driven = false) {
    const m = this.mass = massOf(s), hc = this.hc = clamp(s.roof * .36, .3, 1.1), L = s.len / 2, W = s.w / 2; this.track = W * .82; this.ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    const k = m / 12 * 1.1, b = this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setGravityScale(PULL).setLinearDamping(.02).setAngularDamping(.35).setCcdEnabled(true).setAdditionalMassProperties(m, { x: 0, y: 0, z: 0 }, { x: k * (s.roof ** 2 + s.len ** 2), y: k * (s.w ** 2 + s.len ** 2), z: k * (s.w ** 2 + s.roof ** 2) }, { x: 0, y: 0, z: 0, w: 1 }));
    // the body: a hull with its nose and tail cut up off the road, so it rides up kerbs and ramps, and a narrower cabin on top that lets it roll over
    const lo = Math.min(.24, s.roof * .3), mid = lo + .2, tall = s.roof > 1.95, belt = s.roof * (tall ? .5 : .62), box = (r: [number, number, number, number][]) => { const p: number[] = []; for (const [w, y, z0, z1] of r) for (const x of [-w, w]) for (const z of [z0, z1]) p.push(x, y - hc, z); return new Float32Array(p); };
    for (const pts of [box([[W * .9, lo, -L + .5, L - .5], [W, mid, -L, L], [W, belt, -L, L]]), box([[W * .95, belt - .02, -L * .85, L * (tall ? .95 : .5)], [W * (tall ? .94 : .74), s.roof, -L * (tall ? .97 : .6), L * (tall ? .8 : .22)]])]) {
      const d = R.ColliderDesc.convexHull(pts); if (d) this.cols.push(world.createCollider(d.setDensity(0).setFriction(.34).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(.3).setRestitutionCombineRule(R.CoefficientCombineRule.Max).setCollisionGroups(groups), b)); }
  }
  /** Stands it on the road at x, y, z. */
  place(x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0) { this.q.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); this.up.set(0, 1, 0).applyQuaternion(this.q); this.body.setTranslation({ x: x + this.up.x * this.hc, y: y + this.up.y * this.hc, z: z + this.up.z * this.hc }, true); this.body.setRotation(this.q, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.known = false; this.read(); }
  /** Copies where it is out of the physics engine. pos is the point between the wheels on the road. */
  read() {
    const b = this.body, t = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel(); this.q.set(q.x, q.y, q.z, q.w); this.v.set(v.x, v.y, v.z); this.w.set(w.x, w.y, w.z); this.up.set(0, 1, 0).applyQuaternion(this.q); this.f.set(0, 0, 1).applyQuaternion(this.q); this.side.set(1, 0, 0).applyQuaternion(this.q);
    this.pos.set(t.x, t.y, t.z).addScaledVector(this.up, -this.hc); this.speed = this.v.dot(this.f);
  }
  /** Changes its speed at once, for a boost, a brick or the start line. */
  setSpeed(s: number) { this.read(); this.v.addScaledVector(this.f, s - this.speed); this.body.setLinvel(this.v, true); this.known = false; this.speed = s; }
  /** A push in m/s of the whole car, and a spin. */
  shove(v: THREE.Vector3, w?: THREE.Vector3) { this.body.applyImpulse(v.clone().multiplyScalar(this.mass), true); if (w) { const a = this.body.angvel(); this.body.setAngvel({ x: a.x + w.x, y: a.y + w.y, z: a.z + w.z }, true); } this.known = false; }
  /** Looks for a knock the last physics step gave it. */
  private felt() {
    if (!this.known) return; const d = this.v.clone().sub(this.want), dv = d.length(); if (dv < 1) return; this.hit.copy(d); if (dv > 5) this.loose = Math.max(this.loose, Math.min(2.2, dv * .13)); if (dv <= this.knock.v) return;
    const K = this.knock; K.v = dv; K.n.copy(d).divideScalar(dv); let n = 0; const p = new V3();
    for (const c of this.cols) this.world.contactPairsWith(c, o => this.world.contactPair(c, o, m => { for (let i = 0; i < m.numSolverContacts(); i++) { const q = m.solverContactPoint(i); if (q) { p.x += q.x; p.y += q.y; p.z += q.z; n++; } } }));
    if (n) K.p.copy(p.divideScalar(n)); else { const t = this.body.translation(); K.p.set(t.x, t.y, t.z).addScaledVector(K.n, -this.s.w / 2); }
  }
  private tripped = 0; private hit = new V3();
  /** A hard shove from the side digs the far wheels in: the car goes over them instead of only sliding. Not for the car the player steers. */
  private trip(dt: number) {
    this.tripped -= dt; const d = this.hit, v = d.length(); d.y = 0; const s = d.dot(this.side); if (v && !this.driven && this.tripped <= 0 && this.up.y > .6 && Math.abs(s) > 5) { this.tripped = 1.5; const k = Math.min(1, (Math.abs(s) - 3) / 9); this.shove(new V3(0, 1.2 + 2.4 * k, 0), this.f.clone().multiplyScalar(-Math.sign(s) * (1.2 + 3.6 * k))); this.read(); } d.set(0, 0, 0);
  }
  /** Springs, tyres and engine for one physics step. Call right before the step. */
  step(dt: number) {
    this.read(); this.felt(); this.trip(dt); const c = this.c, s = this.s, m = this.mass, b = this.body, com = b.translation(), J = new V3(), T = new V3(), P = new V3(), at = new V3(), vel = new V3(), n = new V3(), fw = new V3(), lt = new V3(), arm = new V3(), I = new V3();
    const H = s.ax[2] + .35, rest = m * GRAV / 4, k = rest / DROOP, cd = 2 * ZETA * Math.sqrt(k * m / 4), flat = this.v.length(); let down = 0, slide = 0; this.loose = Math.max(0, this.loose - dt);
    const go = c.throttle, v = this.speed, still = Math.abs(go) < .05 && flat < .6, hits: { P: THREE.Vector3; N: number; n: THREE.Vector3; front: boolean }[] = [];
    for (let i = 0; i < 4; i++) {
      const front = i < 2; at.set(i % 2 ? this.track : -this.track, H - this.hc, s.ax[front ? 0 : 1]).applyQuaternion(this.q); P.set(com.x, com.y, com.z).add(at); this.ray.origin = { x: P.x, y: P.y, z: P.z }; this.ray.dir = { x: -this.up.x, y: -this.up.y, z: -this.up.z };
      const h = this.world.castRayAndGetNormal(this.ray, H + DROOP, false, undefined, this.rayGroups, undefined, b); let far = h ? h.timeOfImpact : Infinity; if (h) n.set(h.normal.x, h.normal.y, h.normal.z); if (h && n.dot(this.up) < .3) far = Infinity;
      if (far === Infinity && this.ground && this.up.y > .4) { const g = (P.y - this.ground(P.x, P.z)) / this.up.y; if (g < H + DROOP && g > -1.2) { far = Math.max(0, g); n.set(0, 1, 0); } }
      if (far > H + DROOP) { this.squat[i] = -DROOP; continue; } down++; const x = H - far; this.squat[i] = clamp(x, -DROOP, .16); P.addScaledVector(this.up, -far); arm.set(P.x - com.x, P.y - com.y, P.z - com.z); vel.copy(this.w).cross(arm).add(this.v);
      const N = clamp(rest + k * x + (x > .12 ? k * 4 * (x - .12) : 0) - cd * vel.dot(this.up), 0, rest * 7); hits.push({ P: P.clone(), N, n: n.clone(), front }); I.copy(this.up).multiplyScalar(N * dt); J.add(I); T.add(arm.clone().cross(I));
    }
    this.down = down; this.air = down ? 0 : this.air + dt;
    // sideways the tyres stop a slide as far as they grip; lengthways they push, brake or roll
    let a = 0; if (go > .05) a = v < -.3 ? 14 : v < c.top * go ? c.acc * go * (1 - Math.max(0, v) / (c.top * 1.1)) : -Math.min(3, (v - c.top * go) * 2); else if (go < -.05) a = v > .3 ? -14 : v > -7 ? -5 * -go : 0; else a = -v * .28;
    a -= v * c.drag; if (c.brake) a = -Math.sign(v) * Math.min(Math.abs(v) / dt, 13 * c.brake); if (c.hand) a -= Math.sign(v) * Math.min(Math.abs(v) / dt, 5);
    for (const w of hits) {
      fw.copy(this.f); if (w.front) fw.applyAxisAngle(this.up, c.steer); fw.addScaledVector(w.n, -fw.dot(w.n)).normalize(); lt.copy(w.n).cross(fw); arm.set(w.P.x - com.x, w.P.y - com.y, w.P.z - com.z); vel.copy(this.w).cross(arm).add(this.v); const sl = vel.dot(lt), sf = vel.dot(fw); slide = Math.max(slide, Math.abs(sl));
      const hold = MU * c.grip * w.N * dt, loose = c.hand && !w.front ? .32 : 1; let j = -sl * m / 4 * (still ? .9 : .85), l = still ? -sf * m / 4 * .9 : a * dt * m / hits.length; const lim = hold * loose; j = clamp(j, -lim, lim); l = clamp(l, -hold, hold); const u = Math.hypot(j, l); if (u > hold) { j *= hold / u; l *= hold / u; }
      I.copy(lt).multiplyScalar(j).addScaledVector(fw, l); J.add(I); arm.addScaledVector(this.up, this.hc * (this.driven && !this.loose ? .72 : .1)); T.add(arm.cross(I));
    }
    this.slide = slide;
    if (!down && this.driven) this.fly(dt, T);
    // lying on a side or the roof
    this.over = this.up.y < .45 && down < 3 && flat < 3 ? this.over + dt : 0;
    b.applyImpulse(J, true); b.applyTorqueImpulse(T, true); this.want.copy(this.v).addScaledVector(J, 1 / m); this.want.y -= GRAV * dt; this.known = true;
  }
  /** In the air the driver can lean the car a little; unless it was knocked, it comes down on its wheels. */
  private fly(dt: number, T: THREE.Vector3) {
    const w = new V3(), k = this.s; if (!this.loose && this.up.y > .1) { const tilt = new V3().crossVectors(this.up, new V3(0, 1, 0)); w.addScaledVector(tilt, 5.5).addScaledVector(this.w, -1.9); w.addScaledVector(this.up, this.w.dot(this.up) * 1.5); }
    w.addScaledVector(this.side, this.c.tilt * 2.6).addScaledVector(this.up, this.c.steer * 2.4); const i = this.mass / 12 * 1.1 * dt; const q = this.q.clone().invert(); w.applyQuaternion(q); w.set(w.x * (k.roof ** 2 + k.len ** 2), w.y * (k.w ** 2 + k.len ** 2), w.z * (k.w ** 2 + k.roof ** 2)).multiplyScalar(i).applyQuaternion(this.q); T.add(w);
  }
  /** Hops a car that lies on its roof or side back onto its wheels. */
  right() { this.read(); const up = 4.6, ax = new V3().crossVectors(this.up, new V3(0, 1, 0)); ax.y = 0; if (ax.length() < .25) ax.copy(this.f).setY(0); ax.normalize(); const a = Math.acos(clamp(this.up.y, -1, 1)), t = 2 * up / GRAV * .98; this.body.setLinvel({ x: this.v.x * .5, y: up, z: this.v.z * .5 }, true); this.body.setAngvel(ax.multiplyScalar(a / t), true); this.known = false; this.over = 0; this.loose = 0; }
  /** How far a spring is pushed in on average, for the drawing: the wheels stay on the road while the body sinks. */
  get sink() { return (this.squat[0] + this.squat[1] + this.squat[2] + this.squat[3]) / 4; }
  free() { this.world.removeRigidBody(this.body); this.cols = []; }
}
/** Pushes a dent into a car's own copy of its shape. p: the point that was hit, d: the way it was pushed, both in the car's space. deep: metres. from: the undented shape. */
export function dent(g: THREE.BufferGeometry, from: THREE.BufferGeometry, p: THREE.Vector3, d: THREE.Vector3, deep: number, wide: number) {
  const P = g.attributes.position as THREE.BufferAttribute, O = from.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, B = g.attributes.aB as THREE.BufferAttribute | undefined, most = .42; let n = 0; const r = new V3();
  for (let i = 0; i < P.count; i++) {
    if (B && B.getW(i) > .2) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = Math.hypot(x - p.x, (y - p.y) * .8, z - p.z) / wide; if (q >= 1) continue;
    // sheet metal folds instead of sinking evenly
    const t = (1 - q * q) ** 2, fold = .72 + .28 * Math.sin(x * 13 + z * 17 + y * 11) * Math.sin(z * 9 - y * 15), k = deep * t * fold, ox = O.getX(i), oy = O.getY(i), oz = O.getZ(i); r.set(x + d.x * k - ox, y + d.y * k - oy, z + d.z * k - oz); if (r.length() > most) r.setLength(most); P.setXYZ(i, ox + r.x, Math.max(.05, oy + r.y), oz + r.z);
    r.set(N.getX(i) + (p.x - x) * t * deep * 3.2 * fold, N.getY(i) + (p.y - y) * t * deep * 3.2, N.getZ(i) + (p.z - z) * t * deep * 3.2 * fold).normalize(); N.setXYZ(i, r.x, r.y, r.z); n++;
  }
  if (n) P.needsUpdate = N.needsUpdate = true; return n;
}
