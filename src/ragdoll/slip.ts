/** Wet bricks. When it rains, crossing Red Square sometimes ends in the most overblown fall imaginable: a windmilling skid, a triple backflip,
 *  a slam that bowls people over, a bounce and slide, a long death scene and then straight back up. No words, and nobody is hurt. */
import * as THREE from 'three';
import { G, clamp, damp, lerp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Doll, type Rags } from './ragdoll';

const V = THREE.Vector3, CHANCE = .05, EVERY = 60, AWAY = 10, HIGH = 4.4, FLY = 2.5, SPINS = 3;
type Ph = 'skid' | 'fly' | 'slam' | 'bounce' | 'drama' | 'up';

export class Slip {
  private ph: Ph = 'skid'; private t = 0; private age = 0; on = false;
  /** Seconds until the dice are rolled, and seconds spent off the square. */ private next = 2; private gone = 0;
  private pos = new V(); private yaw = 0; private speed = 0; private doll?: Doll; private first = false; private bounced = false; private vy = 0; private beat = 0;
  private shake = 0; private ang = 0; private eye = new V(); private look = new V(); private fov = 62; private fresh = true;
  private drops?: THREE.Points; private dv = new Float32Array(900); private di = 0; private wet = 0;
  constructor(private rags: Rags) { }

  /** Open ground where the game can have some fun with the player. */
  private free() { return G.playing && !G.game.scene && !G.royale.on && !G.titan.on && !G.mog.on && !G.chess.on && !G.ss.flying && !G.undead.on && !G.mission?.air && !G.mission?.away; }
  private onSquare() {
    const P = G.player.p, c = G.world.chunkOf(P.x, P.z); if (!c || P.x < -345 || P.x > -225 || P.z < 145 || P.z > 290 || P.y > G.world.T.at(P.x, P.z) + 1) return false;
    return Math.hypot(P.x + 286, P.z - 219) < 46 || (c.data.a ?? []).some(a => a.k === 'B' && inside(P.x, P.z, a.p));
  }
  /** While it rains, the dice are rolled once each time someone crosses the square, and once a minute for anyone who stays: walking, running, riding or just standing there. */
  private watch(dt: number) {
    const P = G.player, ride = P.mode === 'vehicle'; if (this.onSquare()) this.gone = 0; else if ((this.gone += dt) > AWAY) this.next = 2;
    if (P.rag || (!ride && (P.mode !== 'foot' || !P.ground)) || !this.free() || G.world.sky.cur.rain <= .2 || !this.onSquare()) return;
    if ((this.next -= dt) > 0) return; this.next = EVERY; if (Math.random() < CHANCE) this.start();
  }

  start() {
    const P = G.player; if (this.on || this.rags.down || (P.mode !== 'foot' && P.mode !== 'vehicle')) return false; if (G.veh.cur) G.veh.leave(true);
    this.on = true; this.next = EVERY; this.pos.copy(P.p); this.yaw = P.yaw; this.speed = clamp(P.speed, 3.5, 6.5); this.first = P.first; P.first = false; P.rag = true; P.mode = 'busy'; P.col.setEnabled(false); P.person.stands(false); P.emote('Idle_Loop', 0);
    this.ang = G.player.cy; this.fresh = true; this.age = 0; G.ui.show(false); this.go('skid'); return true;
  }
  private go(ph: Ph) { this.ph = ph; this.t = 0; this.beat = 0; }

  /** Moves along the ground unless a wall or a bench is in the way. */
  private slide(d: number) {
    const x = Math.sin(this.yaw), z = Math.cos(this.yaw); if (G.phys.castRay(new G.R.Ray({ x: this.pos.x, y: this.pos.y + .9, z: this.pos.z }, { x, y: 0, z }), d + .5, true, undefined, grp(CG.CHAR, CG.BUILD | CG.PROP), G.player.col)) return;
    this.pos.x += x * d; this.pos.z += z * d; this.pos.y = G.world.T.at(this.pos.x, this.pos.z);
  }
  /** Points a limb, from its joint toward the next one, along a direction given in the body's own space: x left, y up, z forward. */
  private limb(bone: string, next: string, x: number, y: number, z: number, world = false) {
    const pr = G.player.person, b = pr.bones[bone], n = pr.bones[next]; b.updateWorldMatrix(true, true);
    const have = n.getWorldPosition(new V()).sub(b.getWorldPosition(new V())).normalize(), want = new V(x, y, z).normalize(); if (!world) want.applyQuaternion(pr.root.quaternion);
    const q = new THREE.Quaternion().setFromUnitVectors(have, want).multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    b.quaternion.copy(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); b.updateWorldMatrix(false, true);
  }
  /** Arms windmilling and legs running on nothing. */
  private flail(a: number, legs: number) {
    for (const [s, m, o] of [['l', 1, 0], ['r', -1, Math.PI]] as const) {
      const k = a + o; this.limb('upperarm_' + s, 'lowerarm_' + s, m * .55, Math.sin(k), Math.cos(k)); this.limb('lowerarm_' + s, 'hand_' + s, m * .35, Math.sin(k + .8), Math.cos(k + .8));
      const w = legs + o, f = Math.sin(w) * 1.15; this.limb('thigh_' + s, 'calf_' + s, m * .2, -Math.cos(f), Math.sin(f)); this.limb('calf_' + s, 'foot_' + s, m * .15, -Math.cos(f - .9), Math.sin(f - .9));
    }
  }
  /** Puts the body in the air: the middle of it at height h over the spot, tipped by pitch (negative falls backward). */
  private body(h: number, pitch: number, turn = 0, roll = 0) {
    const R = G.player.person.root, mid = .95 * R.scale.y; R.rotation.set(pitch, this.yaw + turn, roll, 'YXZ');
    R.position.set(0, -mid, 0).applyQuaternion(R.quaternion).add(this.pos); R.position.y += h; G.player.carry(this.pos.x, this.pos.y, this.pos.z); R.updateMatrixWorld(true);
  }
  /** Anyone close goes over too. */
  private bowl(x: number, z: number, r: number, power: number) {
    for (const n of G.crowd.list) { if (!n.on || n.actor || n.act === 'sit') continue; const dx = n.x - x, dz = n.z - z, d = Math.hypot(dx, dz) || 1; if (d < r) this.rags.hit(n, new V(dx / d * power, 3.5 + power * .5, dz / d * power), true); }
  }

  private splash(x: number, y: number, z: number, n: number, power: number) {
    if (!this.drops) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(900).fill(-999), 3));
      this.drops = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdcecff, size: .075, transparent: true, opacity: .85, depthWrite: false })); this.drops.frustumCulled = false; G.scene.add(this.drops);
    }
    const p = this.drops.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) { const k = this.di = (this.di + 1) % 300, a = Math.random() * 6.283, s = (.3 + Math.random()) * power; p.setXYZ(k, x + Math.cos(a) * .25, y + .05, z + Math.sin(a) * .25); this.dv.set([Math.cos(a) * s, (.4 + Math.random()) * power * .9, Math.sin(a) * s], k * 3); }
    this.wet = 2; this.drops.visible = true;
  }
  private rain(dt: number) {
    if (!this.drops || !this.drops.visible) return; const p = this.drops.geometry.attributes.position as THREE.BufferAttribute, v = this.dv;
    for (let k = 0; k < 300; k++) { const y = p.getY(k); if (y < -900) continue; v[k * 3 + 1] -= 11 * dt; const ny = y + v[k * 3 + 1] * dt; p.setXYZ(k, p.getX(k) + v[k * 3] * dt, ny < this.pos.y ? -999 : ny, p.getZ(k) + v[k * 3 + 2] * dt); }
    p.needsUpdate = true; if ((this.wet -= dt) < 0) this.drops.visible = false;
  }

  /** Puts everything back, wherever the fall had got to. */
  private end() {
    const P = G.player; this.doll?.free(); this.doll = undefined; this.on = false; P.rag = false; P.first = this.first; P.bump = false; if (P.mode === 'busy') { P.mode = 'foot'; P.col.setEnabled(true); P.teleport(this.pos.x, this.pos.y + .05, this.pos.z, this.yaw); }
    P.person.root.rotation.set(0, this.yaw, 0); P.person.play('Idle_Loop', .1); P.emote('Idle_Loop', .01); P.cy = this.ang; G.ui.show(true);
  }

  update(dt: number) {
    this.rain(dt); this.shake *= 1 - damp(5, dt); if (!this.on) { this.watch(dt); return; }
    const P = G.player, pr = P.person, t = this.t += dt, T = G.world.T; this.age += dt;
    if (!this.free() || P.mode !== 'busy' || this.age > 20) { this.end(); return; }
    if (this.ph === 'skid') {
      const k = t / 1.15; this.speed *= 1 - damp(.8, dt); this.slide(this.speed * dt * (1 - k * .5));
      this.body(.95 * pr.root.scale.y, Math.sin(t * 15) * .5 * k - .35 * k * k, Math.sin(t * 11) * .5 * k, Math.sin(t * 9) * .3 * k); this.flail(t * (16 + k * 14), t * (22 + k * 16));
      if ((this.beat -= dt) < 0) { this.beat = .2 - k * .08; G.snd.slip('squeak'); this.splash(this.pos.x, this.pos.y, this.pos.z, 14, 1.8); }
      if (k >= 1) { this.go('fly'); G.snd.slip('up'); this.splash(this.pos.x, this.pos.y, this.pos.z, 70, 3.4); this.shake = .35; }
    } else if (this.ph === 'fly') {
      const u = Math.min(1, t / FLY), p = u + Math.sin(u * 6.283) / 6.283 * .72, h = .95 + (.16 - .95) * u + HIGH * (1 - Math.abs(2 * u - 1) ** 2.6); // fast off the ground, hanging at the top
      this.slide(1.1 * dt); this.body(h, -(SPINS * 6.283 + Math.PI / 2) * p, Math.sin(p * 6.283) * .7, Math.sin(p * 9.4) * .25 * (1 - u)); this.flail(p * 48, p * 56);
      if (!this.beat && u > .55) { this.beat = 1; G.snd.slip('down'); }
      if (u >= 1) { this.go('slam'); this.shake = 1.4; G.snd.slip('boom'); this.splash(this.pos.x, this.pos.y, this.pos.z, 220, 5); this.bowl(this.pos.x, this.pos.z, 9, 6); }
    } else if (this.ph === 'slam') {
      this.body(.16, -Math.PI / 2); for (const [s, m] of [['l', 1], ['r', -1]] as const) { this.limb('upperarm_' + s, 'lowerarm_' + s, m, .35, 0); this.limb('lowerarm_' + s, 'hand_' + s, m, .5, 0); this.limb('thigh_' + s, 'calf_' + s, m * .5, -1, .05); this.limb('calf_' + s, 'foot_' + s, m * .5, -1, 0); }
      if (t > .32) {
        const x = Math.sin(this.yaw), z = Math.cos(this.yaw), d = this.doll = new Doll(pr, new V(x * 5.5, 6.5, z * 5.5));
        for (const q of d.parts) { const c = q.rb.collider(0); c.setFriction(.12); c.setRestitution(.5); q.rb.setAngvel({ x: z * -7 + (Math.random() - .5) * 8, y: (Math.random() - .5) * 14, z: x * 7 + (Math.random() - .5) * 8 }, true); }
        this.bounced = false; this.vy = 0; this.go('bounce'); G.snd.slip('boing');
      }
    } else if (this.ph === 'bounce') {
      const d = this.doll!; d.limits(); d.apply(); const c = d.at(), ty = T.at(c.x, c.z), v = d.hips.rb.linvel(), flat = Math.hypot(v.x, v.z);
      this.pos.set(c.x, ty, c.z); P.carry(c.x, ty, c.z);
      if (this.vy < -2.2 && v.y > this.vy + 2) { this.shake = Math.max(this.shake, .7); G.snd.slip('thud'); this.splash(c.x, ty, c.z, 90, 3.4); if (!this.bounced) { this.bounced = true; for (const q of d.parts) { const l = q.rb.linvel(); q.rb.setLinvel({ x: l.x * 1.15, y: 4.6, z: l.z * 1.15 }, true); } G.snd.slip('boing'); } }
      this.vy = v.y; if (flat > 2) { this.bowl(c.x, c.z, 2, flat + 1); if (c.y < ty + .5 && (this.beat -= dt) < 0) { this.beat = .09; this.splash(c.x, ty, c.z, 12, 1.6); } }
      if (c.y < ty - 3 || t > 4.2 || (t > 1.6 && d.settled(dt))) {
        this.pos.y = Math.max(ty, P.floor(c.x, c.y + .6, c.z, 3)); d.rise(); pr.root.position.copy(this.pos); pr.root.rotation.set(0, this.yaw, 0); pr.play('Idle_Loop', 0); this.go('drama'); G.snd.slip('violin');
      }
    } else if (this.ph === 'drama') {
      const d = this.doll!; d.blend(0); const lift = clamp((t - .7) / .8, 0, 1) * (1 - clamp((t - 2.9) / .16, 0, 1));
      if (lift > 0) { const j = Math.sin(t * 34) * .07 * (.3 + t / 3); this.limb('upperarm_r', 'lowerarm_r', j, lerp(.05, 1, lift), .3 * (1 - lift), true); this.limb('lowerarm_r', 'hand_r', -j * 2, lerp(.05, 1, lift), j, true); }
      if (!this.beat && t > 3.05) { this.beat = 1; G.snd.slip('thud'); this.splash(this.pos.x, this.pos.y, this.pos.z, 40, 1.8); }
      const kick = clamp(1 - Math.abs(t - 3.65) / .22, 0, 1); if (kick > 0) { this.limb('thigh_l', 'calf_l', 0, kick, 1 - kick, true); this.limb('calf_l', 'foot_l', Math.sin(t * 50) * .2, 1, .1, true); }
      if (t > 4.2) { this.go('up'); G.snd.slip('boing'); }
    } else {
      const k = Math.min(1, t / .5); this.doll!.blend(Math.min(1, k * 2.2)); pr.root.position.y = this.pos.y + Math.sin(Math.max(0, k - .2) / .8 * Math.PI) * .6; if (k >= 1) this.end(); // upright first, then the hop
    }
  }

  /** Circles the disaster: wide while airborne, a punch in on impact, close and low for the death scene. */
  camera(dt: number) {
    if (!this.on) return false; const c = G.cam, t = this.t, ph = this.ph, mid = new V();
    G.player.person.bones.pelvis.updateWorldMatrix(true, false); G.player.person.bones.pelvis.getWorldPosition(mid);
    const [dist, up, fov, turn] = ph === 'skid' ? [4.2, .6, 62, .5] : ph === 'fly' ? [4.9, -.25, t > .7 && t < 1.9 ? 48 : 66, 1.5] : ph === 'slam' ? [4.2, 2.4, 78, 0] : ph === 'bounce' ? [4.3, 1.7, 58, .35] : ph === 'drama' ? [2.7, 1.1, lerp(52, 36, clamp(t / 3, 0, 1)), .22] : [4.2, 1.1, 60, 0];
    this.ang += turn * dt; const eye = new V(mid.x + Math.sin(this.ang) * dist, mid.y + up, mid.z + Math.cos(this.ang) * dist), k = this.fresh ? 1 : damp(ph === 'slam' ? 18 : 6, dt);
    this.eye.lerp(eye, k); this.look.lerp(mid, this.fresh ? 1 : damp(12, dt)); this.fov = lerp(this.fov, fov, k); this.fresh = false;
    const dir = this.eye.clone().sub(this.look), len = dir.length(); dir.normalize(); const hit = G.phys.castRay(new G.R.Ray(this.look, dir), len, true, undefined, grp(CG.CHAR, CG.BUILD), G.player.col);
    c.position.copy(this.look).addScaledVector(dir, hit ? Math.max(.8, hit.timeOfImpact - .2) : len); c.position.y = Math.max(c.position.y, G.world.T.at(c.position.x, c.position.z) + .3); c.lookAt(this.look);
    if (G.set.shake && this.shake > .01) { c.position.x += (Math.random() - .5) * this.shake * .45; c.position.y += (Math.random() - .5) * this.shake * .45; c.rotateZ((Math.random() - .5) * this.shake * .08); }
    c.fov = this.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); return true;
  }
}
function inside(x: number, z: number, p: number[]) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
