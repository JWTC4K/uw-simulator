/** Driving a car: throttle, brakes, reverse, steering by wheelbase, horn and harmless bumps into people.
 * On campus the car is a loose body on springs (rig.ts): it bounces, jumps, shoves other cars and rolls over. In races and time trials the player's capsule carries it and walls stop it by a probe as wide as the car, so that every run is the same.
 * Other players see the car (mode 'car'); they can never be run over. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, emit, lerp } from '../core/ctx';
import { CARS, SECRET } from './models';
import { CG, grp } from '../world/world';
import type { Ride } from './vehicles';
import { SEAT } from './jokes';
import type { Person } from '../npc/chars';
import { push, sweep, type Box } from './hit';
import { Flip } from './ride';
import { helm } from './racer';
import { Wild } from './wild';
import { Rig } from './rig';
import { BODY, shape, under, WHEEL } from './crash';
import { skids } from './skid';

const V3 = THREE.Vector3;
/** Street furniture a car knocks over, and how much of its speed that costs. Trees, rocks and walls stop it. */
const LIGHT: Record<string, number> = { bin: .04, recycle: .08, aframe: .01, aframe2: .01, redtable: .05, stop: .04, plaque: .04, bookcase: .06, bikerack: .1, picnic: .12, bench: .1, postbox: .1, hydrant: .08, vending: .14, lamp: .1, avelamp: .1 }, HEAVY: Record<string, number> = { ...LIGHT, streetlamp: .16, signal: .18 };
export class Drive {
  /** The secret car drives by its own rules. */ wild = new Wild();
  private steer = 0; private pitch = 0; private roll = 0; private up = new V3(); private vy = -2; private hit = 0; wheel = 0; private flip = new Flip(); private air = 0; private off = new V3();
  /** The car as a loose body. Missing in races and for the secret car. */ rig?: Rig; /** How badly it is dented. */ hurt = 0; private told = 0; private yaw = 0; private at = new V3(); private smoke = 0; private lying = 0;
  start(r: Ride) { this.stopRig(); this.hurt = 0; this.wild.stop(); this.steer = this.pitch = this.roll = this.wheel = this.hit = 0; this.vy = -2; this.up.copy(r.pos); this.flip.reset(); this.air = 0; }
  private stopRig() { if (!this.rig) return; this.rig.free(); this.rig = undefined; G.player.col.setEnabled(true); for (const k of ['me-l', 'me-r']) skids.lift(k); G.snd.skid(0); }
  /** Before each physics step. */
  pre(dt: number) {
    const g = this.rig, r = G.veh.cur; if (!g || !r) return; const s = g.s; G.veh.crash.reach({ x: g.pos.x + g.up.x * g.hc, y: g.pos.y, z: g.pos.z + g.up.z * g.hc, yaw: r.yaw, l: s.len / 2, w: g.up.y > .7 ? s.w / 2 : Math.max(s.w, s.roof) / 2 }, g.v, dt); g.step(dt);
  }
  /** Getting out. A car that is dented, on its side or still rolling is left as it is; true when that was the case. */
  leave(r: Ride, mesh: THREE.InstancedMesh | undefined, own: boolean) {
    const g = this.rig; if (!g) return false; g.read(); const t = g.body.translation(), q = g.body.rotation(), v = g.v.clone(), w = g.w.clone(), hurt = this.hurt, loose = !own && (hurt > .25 || g.up.y < .7 || v.length() > 4); this.stopRig(); if (!loose) return false;
    const n = G.veh.crash.add({ type: r.type, color: r.color, x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw, stay: true }, hurt ? mesh?.geometry : undefined); n.hurt = hurt; n.rig.body.setTranslation(t, true); n.rig.body.setRotation(q, true); n.rig.body.setLinvel(v, true); n.rig.body.setAngvel(w, true); n.rig.read(); return true;
  }
  /** One frame on the road: reads the keys for the next physics steps and draws where the last ones took the car. */
  private road(r: Ride, dt: number, mesh: THREE.InstancedMesh | undefined, hold: boolean) {
    const I = G.input, P = G.player, c = CARS[r.type], T = G.world.T, up = G.gear.car(); let g = this.rig;
    if (!g) { g = this.rig = new Rig(G.R, G.phys, shape(r.type), BODY(), WHEEL(), under, true); g.place(P.p.x, P.p.y, P.p.z, r.yaw); g.setSpeed(r.speed); P.col.setEnabled(false); this.at.copy(P.p); this.told = r.speed; this.yaw = r.yaw; this.air = 0; this.lying = 0; }
    // someone else moved it: a teleport, a mission, a boost
    if (P.p.distanceToSquared(this.at) > 1 || Math.abs(angDiff(this.yaw, r.yaw)) > .02) { g.place(P.p.x, P.p.y, P.p.z, r.yaw); g.setSpeed(r.speed); g.knock.v = 0; } else if (r.speed !== this.told) g.setSpeed(r.speed);
    g.read(); const com = g.body.translation(), ty = T.at(com.x, com.z), lake = G.world.meta.lake; if (com.y < ty && com.y > ty - 4 && ty > lake - .5) { g.body.setTranslation({ x: com.x, y: ty + g.hc, z: com.z }, true); g.body.setLinvel({ x: g.v.x, y: Math.max(0, g.v.y), z: g.v.z }, true); g.read(); }
    if (com.y < lake - 1.2 || com.y < ty - 14) { if (com.y < lake - 1.2) G.ui.toast('Out of the lake'); const s = G.s; P.teleport(s.x, Math.max(T.at(s.x, s.z), lake) + .4, s.z, r.yaw); g.place(P.p.x, P.p.y, P.p.z, r.yaw); }
    const a = P.frozen || hold ? { x: 0, y: 0 } : I.axis(), th = clamp(a.y + I.pad.rt - I.pad.lt, -1, 1), k = g.c, v = g.speed, sp = g.v.length(), grass = P.surface() === 'grass' && g.down > 0;
    k.throttle = th; k.brake = hold ? 1 : 0; k.hand = !P.frozen && I.held('jump'); k.top = (c.len > 6 ? 17 : r.type === 'couch' ? 19 : 24) * up.top * (I.held('sprint') ? 1.15 : 1); k.acc = 7 * up.top; k.grip = 1.55 * up.grip * (grass ? .72 : 1); k.drag = grass ? .5 : 0; k.tilt = g.down ? 0 : a.y * .45;
    // the front wheels turn less at speed, and never more than the tyres can hold
    const base = g.s.ax[0] - g.s.ax[1], lim = Math.min(lerp(.6, .2 * up.grip, clamp(Math.abs(v) / 22, 0, 1)) * (up.grip > 1 ? 1.08 : 1), Math.atan(base * 13.2 * 1.15 * k.grip / Math.max(9, v * v)) * (k.hand ? 1.6 : 1.1)); this.steer = lerp(this.steer, -a.x * lim, damp(8, dt)); k.steer = this.steer;
    // in the air: how far, how long, and the flip key
    if (!g.down) { if (this.air <= 0) this.off.copy(g.pos); this.air += dt; if (I.held('flip') && !P.frozen && !this.flip.n && this.air < .6 && g.up.y > .6) this.flip.start(g.v.y, g.pos.y - P.floor(g.pos.x, g.pos.y + .4, g.pos.z, 60), 13.2); }
    else if (this.air > 0) {
      const far = Math.hypot(g.pos.x - this.off.x, g.pos.z - this.off.z); if (this.air > .3) { const h = clamp(this.air * .5, .2, .8); G.snd.crash(h * .8); G.snd.foot('land', 1); P.shake = Math.max(P.shake, h * .7); G.veh.smash.dust(g.pos.x, g.pos.y, g.pos.z, 6 + Math.round(h * 14), 3 + h * 4); }
      if (this.flip.n) { G.game.flip(this.flip.n); G.extras?.brag('flip', Math.round(far), `Flipped a ${c.name} over ${Math.round(far)} m of road. It still starts.`, 'm'); } else if (this.air > .75 && far > 12 && g.up.y > .8) G.ui.toast(`${Math.round(far)} m, ${this.air.toFixed(1)} s in the air`, 'note', 'Jump'); this.air = 0; this.flip.n = 0;
    }
    this.flip.step(dt, g.down > 0);
    // on its roof: any direction key rolls it back
    if (g.over > .7) { if (this.lying <= 0) G.ui.toast('Press any direction to roll back onto the wheels.', 'note', c.name); this.lying = 6; if (Math.abs(a.x) + Math.abs(a.y) > .3 || Math.abs(th) > .3 || g.over > 5) { g.right(); G.snd.foot('jump', 1); } } else this.lying -= dt;
    if (up.hydro && g.down && !P.frozen && I.consume('flip')) { const n = this.kick++ % 4, w = new V3(); if (n === 1 || n === 3) w.addScaledVector(g.side, n === 1 ? -2 : 1.7); if (n > 1) w.addScaledVector(g.f, n === 2 ? 1.9 : -1.5); g.shove(new V3(0, 4.2, 0), w); G.snd.hero('creak'); G.snd.foot('jump', .8); }
    // what it ran into since the last frame
    const hit = G.veh.crash.impact(g, mesh, r.type); if (hit) { this.hurt += hit > .2 ? hit : 0; P.shake = Math.max(P.shake, Math.min(.85, .1 + hit * .9)); }
    const f = new V3(g.f.x, 0, g.f.z); if (f.lengthSq() > .01) f.normalize(); const way = f.clone().multiplyScalar(Math.sign(v) || 1);
    if (sp > 6) { const l = g.s.len / 2 + sp * dt, kinds = sp > 12 ? HEAVY : LIGHT; const n = G.veh.smash.n, cost = G.veh.smash.props(g.pos.x + way.x * l, g.pos.y, g.pos.z + way.z * l, g.pos, g.s.w / 2 + .45, kinds, way, sp); if (cost) { G.snd.crash(.45); P.shake = Math.max(P.shake, .22); g.shove(way.clone().multiplyScalar(-Math.min(3, sp * .07) * (G.veh.smash.n - n))); } }
    if (g.down && G.rag.ram(g.pos, way, Math.min(sp, 26), g.s.len / 2 + .3)) { g.shove(way.clone().multiplyScalar(-sp * .1)); emit('crime', { k: 'ram', x: g.pos.x, z: g.pos.z }); P.shake = Math.max(P.shake, .2); }
    if (sp > 2.5) { const n = G.veh.loose.sweep({ x: g.pos.x + way.x * sp * dt, y: g.pos.y, z: g.pos.z + way.z * sp * dt, yaw: r.yaw, l: g.s.len / 2, w: g.s.w / 2 }, g.v); if (n) { g.shove(way.clone().multiplyScalar(-Math.min(sp * .12, .7 * n))); emit('crime', { k: 'ram', x: g.pos.x, z: g.pos.z }); P.shake = Math.max(P.shake, .28); } }
    if (I.consume('horn')) { if (up.horn) G.snd.carTune(); else G.snd.horn(); }
    // rubber on the road
    const slip = g.down > 1 && g.slide > 3.2 && sp > 4; if (slip) { const b = g.s.ax[1], w = g.s.w * .4; for (const [id, x] of [['me-l', w], ['me-r', -w]] as const) skids.wheels(id, g.pos.x + g.side.x * x + g.f.x * b, g.pos.y + g.side.y * x + g.f.y * b, g.pos.z + g.side.z * x + g.f.z * b, r.yaw); } else for (const id of ['me-l', 'me-r']) skids.lift(id); G.snd.skid(slip ? Math.min(.7, g.slide * .08) : 0);
    if (this.hurt > 2.2 && (this.smoke -= dt) < 0) { this.smoke = .14; const e = g.pos.clone().addScaledVector(g.f, g.s.len * .34).addScaledVector(g.up, g.s.roof * .55); G.veh.smash.puff(e.x, e.y, e.z, 1, this.hurt > 4); }
    // the heading stays put while the car is on its side, so the camera does not spin with it
    const now = g.body.translation(); g.read(); if (g.up.y > .35) r.yaw = Math.atan2(g.f.x, g.f.z); r.speed = this.told = g.speed; this.yaw = r.yaw; r.pos.set(now.x, now.y - g.hc, now.z); P.carry(g.pos.x, g.pos.y, g.pos.z); this.at.copy(P.p); P.ground = g.down > 0 || g.over > 0; P.speed = sp; this.e.setFromQuaternion(g.q, 'YXZ'); P.yaw = this.e.y;
    if (g.down === 4 && ty > lake && Math.abs(g.pos.y - ty) < 1 && G.world.ready(g.pos.x, g.pos.z)) { G.s.x = g.pos.x; G.s.y = g.pos.y; G.s.z = g.pos.z; }
    r.group.position.copy(g.pos); r.group.quaternion.copy(g.q); if (this.flip.on) this.flip.apply(r.group, .75); const seat = SEAT[r.type]; if (seat) sitOn(P.person, r.group, seat, G.t, sp);
    this.wheel += (g.down ? v : v * .6) * dt / g.s.ax[2]; this.turn(mesh); G.snd.roll('scooter', Math.abs(v) * .45, g.down > 0); G.s.stats.driven = (G.s.stats.driven ?? 0) + sp * dt;
  }
  private e = new THREE.Euler();
  private turn(mesh: THREE.InstancedMesh | undefined) { if (!mesh) return; const at = mesh.geometry.attributes.aRoll as THREE.InstancedBufferAttribute | undefined; if (at) { at.array[0] = this.wheel % (Math.PI * 10); at.needsUpdate = true; } const st = mesh.geometry.attributes.aSteer as THREE.InstancedBufferAttribute | undefined; if (st) { st.array[0] = this.steer; st.needsUpdate = true; } }
  /** What goes out to other players. */
  wire(r: Ride) { if (r.type === SECRET && this.wild.live) return this.wild.wire(); if (this.rig) return { lean: -this.e.z, pitch: this.e.x, push: 0, trick: Math.abs(this.e.z) > .6 ? -this.e.z : 0, flip: this.flip.on ? this.flip.a : 0 }; return { lean: this.roll + this.hr, pitch: this.pitch + this.hp, push: 0, trick: 0, flip: this.flip.on ? this.flip.a : 0 }; }
  step(r: Ride, dt: number, mesh: THREE.InstancedMesh | undefined, hold: boolean) {
    if (r.type === SECRET && !G.rag.racing) { this.stopRig(); const sp = this.wild.step(r, dt, mesh, hold); sitOn(G.player.person, r.group, SEAT[SECRET], G.t, sp, true); return; } if (this.wild.live) { this.wild.stop(); this.start(r); r.speed = Math.min(r.speed, 24); r.fov = 0; }
    if (!G.rag.racing) return this.road(r, dt, mesh, hold); if (this.rig) { this.stopRig(); this.up.copy(r.pos); this.vy = -2; this.air = 0; }
    const I = G.input, P = G.player, c = CARS[r.type], a = P.frozen || hold ? { x: 0, y: 0 } : I.axis(), th = clamp(a.y + I.pad.rt - I.pad.lt, -1, 1), up = G.gear.car(), max = (c.len > 6 ? 17 : r.type === 'couch' ? 19 : 24) * up.top * (I.held('sprint') ? 1.15 : 1), f = new V3(Math.sin(r.yaw), 0, Math.cos(r.yaw)), T = G.world.T, slope = T.at(r.pos.x + f.x * 2, r.pos.z + f.z * 2) - T.at(r.pos.x - f.x * 2, r.pos.z - f.z * 2);
    if (hold) r.speed = 0;
    // throttle forward, brake then reverse backward, rolls to a stop with neither
    if (th > .05) r.speed = r.speed < -.3 ? r.speed + 14 * dt : Math.min(max * th, r.speed + 7 * up.top * th * (1 - Math.max(0, r.speed) / (max * 1.1)) * dt);
    else if (th < -.05) r.speed = r.speed > .3 ? r.speed - 14 * dt : Math.max(-7, r.speed - 5 * dt);
    else r.speed *= 1 - damp(.25, dt);
    if (P.ground) r.speed -= slope * .25 * 9.8 * dt; if (P.surface() === 'grass') r.speed *= 1 - damp(.5, dt); if (I.held('jump') && P.ground) r.speed *= 1 - damp(3, dt); // handbrake
    // steering: front wheels turn less at speed; the car turns by its wheelbase
    const sp = Math.abs(r.speed), lim = lerp(.6, .16 * up.grip, clamp(sp / 22, 0, 1)) * (up.grip > 1 ? 1.08 : 1); this.steer = lerp(this.steer, -a.x * lim, damp(8, dt)); r.yaw += r.speed / Math.max(2, c.len * .6) * Math.tan(this.steer) * dt;
    if (P.ground) this.vy = -2; else this.vy -= 13.5 * dt;
    // ramps throw the car up; the flip key turns it over while it is in the air
    const lip = P.ground ? G.kart.lip(r.pos.x, r.pos.z, r.yaw, r.speed) : 0; if (lip) { this.vy = lip; if (this.air <= 0) this.off.copy(r.pos); G.snd.foot('jump', 1); }
    if (!P.ground) { if (this.air <= 0 && !lip) this.off.copy(r.pos); this.air += dt; if (I.held('flip') && !P.frozen && !this.flip.n && this.air < .6) this.flip.start(this.vy, P.p.y - P.floor(P.p.x, P.p.y + .4, P.p.z, 60), 13.5); }
    else if (this.air > 0) { const far = Math.hypot(r.pos.x - this.off.x, r.pos.z - this.off.z); if (this.air > .3) { G.snd.crash(.35); P.shake = Math.max(P.shake, .22); } if (this.flip.n) { G.game.flip(this.flip.n); G.extras?.brag('flip', Math.round(far), `Flipped a ${c.name} over ${Math.round(far)} m of road. It still starts.`, 'm'); } this.air = 0; this.flip.n = 0; }
    this.flip.step(dt, P.ground && !lip);
    // the whole body counts, not only the capsule in the middle: walls by probes at nose, tail and flanks, other cars as turned boxes
    const me: Box = { x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw, l: c.len / 2, w: c.w / 2 }, near = G.veh.solids(me.x, me.z, 16), out = new V3(); let go = this.wall(me, f, r.speed * dt);
    const k = sweep(me, f.x * go, f.z * go, near); go *= k; this.flanks(me, f, out); const struck = { hit: k < 1, v: Math.abs(r.speed) };
    for (const o of near) { const p = push({ ...me, x: me.x + f.x * go + out.x, z: me.z + f.z * go + out.z }, o); if (p) { out.x += p.x; out.z += p.z; struck.hit = true; } }
    const ol = Math.hypot(out.x, out.z), lim1 = 4 * dt; if (ol > lim1) out.multiplyScalar(lim1 / ol);
    if (struck.hit) for (const o of near) if (o.car && Math.hypot(o.x - me.x, o.z - me.z) < me.l + o.l + 1) { o.car.v = 0; o.car.honk = Math.max(o.car.honk, 2.6); }
    const m = P.move(new V3(f.x * go + out.x, this.vy * dt, f.z * go + out.z)), real = (m.x * f.x + m.z * f.z) / Math.max(dt, 1e-4);
    this.hit = Math.max(0, this.hit - dt); if (Math.abs(real) < sp * .45 && sp > 4) { if (this.hit <= 0) { G.snd.crash(Math.min(1, sp / 15)); P.shake = Math.min(.6, sp / 25); this.hit = .4; } r.speed *= -.2; } else if (Math.abs(real) < sp * .7) r.speed = lerp(r.speed, real, damp(6, dt));
    P.unsink();
    // people in the way are bowled over by the ragdoll code; nobody is hurt. Bikes and scooters go flying
    if (sp > 2.5) { const n = G.veh.loose.sweep(me, f.clone().multiplyScalar(r.speed)); if (n) { r.speed *= Math.max(.7, 1 - n * .1); P.shake = Math.max(P.shake, .28); } }
    if (G.rag.ram(P.p, f, sp, c.len * .5 + .3)) { r.speed *= .85; emit('crime', { k: 'ram', x: P.p.x, z: P.p.z }); P.shake = Math.max(P.shake, .2); }
    if (I.consume('horn')) { if (up.horn) G.snd.carTune(); else G.snd.horn(); } if (up.hydro) this.bounce(dt, P.ground && I.consume('flip') && !P.frozen); else this.hy = this.hp = this.hr = 0;
    r.pos.copy(P.p); P.yaw = r.yaw; P.speed = sp; this.up.set(P.p.x, Math.abs(P.p.y - this.up.y) > .8 ? P.p.y : lerp(this.up.y, P.p.y, damp(14, dt)), P.p.z); r.group.position.copy(this.up); r.group.position.y += this.hy;
    this.pitch = lerp(this.pitch, P.ground ? -Math.atan2(slope, 4) - G.kart.tilt(P.p.x, P.p.z, r.yaw) : clamp(-this.vy * .04, -.3, .22), damp(P.ground ? 14 : 4, dt)); this.roll = lerp(this.roll, clamp(this.steer * r.speed * .02, -.08, .08), damp(5, dt)); r.group.rotation.set(this.pitch + this.hp, r.yaw, -(this.roll + this.hr), 'YXZ'); if (this.flip.on) this.flip.apply(r.group, .75); const seat = SEAT[r.type]; if (seat) sitOn(P.person, r.group, seat, G.t, sp, r.type === SECRET);
    this.wheel += r.speed * dt / (c.b.ax?.[2] ?? .32); this.turn(mesh);
    /* an electric hum */ G.snd.roll('scooter', sp * .45, P.ground); G.s.stats.driven = (G.s.stats.driven ?? 0) + sp * dt;
  }
  /** Hydraulics: each press kicks a corner, or the whole car, on a soft spring. Height, nose and tilt each have their own. */
  private hy = 0; private hp = 0; private hr = 0; private hv = [0, 0, 0]; private kick = 0;
  private bounce(dt: number, go: boolean) {
    // the hop is a throw (it falls back under gravity); the tilt is a spring
    if (go && this.hy < .04) { const k = this.kick++ % 4; this.hv[0] = 4; if (k === 1) this.hv[1] -= 2.4; if (k === 2) this.hv[2] += 2.2; if (k === 3) { this.hv[1] += 2; this.hv[2] -= 1.8; } G.snd.hero('creak'); G.snd.foot('jump', .8); }
    const one = (v: number, i: number, lo: number, hi: number) => { this.hv[i] += (-95 * v - 5.5 * this.hv[i]) * dt; v += this.hv[i] * dt; if (v < lo || v > hi) { this.hv[i] *= -.4; v = clamp(v, lo, hi); } return v; }; if (this.hy > 0) { this.hv[0] -= 14 * dt; this.hy += this.hv[0] * dt; if (this.hy <= 0) G.snd.foot('land', .7); } else this.hy = one(this.hy, 0, -.08, .6); this.hp = one(this.hp, 1, -.2, .2); this.hr = one(this.hr, 2, -.2, .2);
  }
  private ray(x: number, y: number, z: number, dx: number, dz: number, far: number) { const h = G.phys.castRay(new G.R.Ray({ x, y, z }, { x: dx, y: 0, z: dz }), far, true, undefined, grp(CG.CHAR, CG.BUILD | CG.PROP), G.player.col); return h ? h.timeOfImpact : far; }
  /** How far the car may go along its nose before the bumper meets a wall. Three probes across the width, at bumper and window height. */
  private wall(me: Box, f: THREE.Vector3, s: number) {
    if (!s) return 0; const g = Math.sign(s); let free = Math.abs(s); for (const k of [-.85, 0, .85]) for (const y of [.75, 1.25]) free = Math.min(free, this.ray(me.x + f.z * me.w * k, me.y + y, me.z - f.x * me.w * k, f.x * g, f.z * g, me.l + Math.abs(s)) - me.l); return Math.max(0, free) * g;
  }
  /** Slides the car sideways off walls its front or back corners have swung into. */
  private flanks(me: Box, f: THREE.Vector3, out: THREE.Vector3) { for (const e of [-.8, 0, .8]) for (const k of [-1, 1]) { const d = me.w - this.ray(me.x + f.x * me.l * e, me.y + .9, me.z + f.z * me.l * e, f.z * k, -f.x * k, me.w); if (d > .01) { out.x -= f.z * k * d; out.z += f.x * k * d; } } }
}
/** Height of the seat the sitting animations were made for. */
const SIT = .47;
/** Sits a driver on an open vehicle: the couch, the hot dog or the swan. g is the vehicle's object in the scene. */
export function sitOn(p: Person, g: THREE.Object3D, seat: [number, number, number], t: number, v: number, race = false) { helm(p, race); p.play('Driving_Loop', .15); g.updateMatrixWorld(); p.root.position.set(seat[0], seat[1] - SIT + Math.abs(Math.sin(t * 11)) * Math.min(.012, v * .001), seat[2]).applyMatrix4(g.matrixWorld); p.root.quaternion.copy(g.quaternion); }
