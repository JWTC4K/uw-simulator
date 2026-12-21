/** Picking things up and throwing them: students, campus officers, scooters, bikes, benches, bins, signs and pizzas.
 * Q near something lifts it overhead. Hold Q to charge: a dotted line shows where it will land. Let go to throw, or press X to put it down.
 * Heavy things slow you down and fly less far (MASS in server/toss.js). Thrown things bounce off walls and knock over whoever they hit. Nobody is hurt.
 * Throwing people, or things at people, where an officer can see it is a crime.
 * Shared: everyone on campus sees what you carry, the throw, and where the thing ends up. Other players cannot be picked up, but they can be knocked over by what lands on them. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp, emit } from '../core/ctx';
import { CG, grp, type Prop } from '../world/world';
import { Person, type Look } from '../npc/chars';
import type { Npc } from '../npc/crowd';
import { endPose, handsAt } from '../vehicles/ride';
import { KM, Kit } from '../world/kit';
import { CARS } from '../vehicles/models';
import { MASS, heft, slow, type Kind, type TossMsg } from '../../server/toss.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), FREE = grp(CG.PROP, CG.TERRAIN | CG.BUILD | CG.PROP | CG.CAR), NAME: Record<Kind, string> = { npc: '', cop: '', scooter: 'the scooter', bike: 'the bike', bench: 'the bench', bin: 'the trash can', recycle: 'the recycling', aframe: 'the sign', aframe2: 'the sign', block: 'the concrete block', picnic: 'the picnic table', bookcase: 'the little library', pizza: 'the pizza' };
/** How things are held: turned about the forward axis. Wheels lie flat. */
const TURN: Partial<Record<Kind, number>> = { scooter: Math.PI / 2, bike: Math.PI / 2 };
/** Something solid off the ground: its looks, its size, and how it goes back to where it belongs. */
interface Thing { k: Kind; g: THREE.Group; size: THREE.Vector3; mid: THREE.Vector3; free: () => void; /** Puts it at a spot in the world for good, if that kind of thing can stay there. */ leave?: (x: number, y: number, z: number, yaw: number) => void; home?: Prop }
interface Body { t: Thing; rb: RAPIER.RigidBody; age: number; still: number; mine: boolean; from: string; id: number; done: boolean; hit: Set<object>; hush: number; was: number; goal?: { p: THREE.Vector3; yaw: number } }
/** A person who is not part of the crowd: an officer, or a student another player threw. */
type Dummy = Npc & { after: (n: Npc) => void; t: number };
interface Hands { k: Kind; t?: Thing; p?: Person }

const boxOf = (g: THREE.Object3D) => { const b = new THREE.Box3().setFromObject(g); return { size: b.getSize(new V3()), mid: b.getCenter(new V3()) }; };
let PIZZA: THREE.BufferGeometry | undefined;
/** A closed pizza box. */
export function pizzaBox() {
  if (!PIZZA) { const k = new Kit(); k.rbox(.46, .055, .46, .008, { p: [0, .03, 0], c: '#d9b27c', g: .8 }); k.box(.3, .004, .3, { p: [0, .0595, 0], c: '#b8322a', g: .7 }); k.cyl(.1, .1, .005, { p: [0, .0612, 0], c: '#f2d9a0', g: .7 }, 20); k.box(.47, .006, .47, { p: [0, .042, 0], c: '#b98f58', g: .8 }); PIZZA = k.geo(); }
  const g = new THREE.Group(), m = new THREE.Mesh(PIZZA, KM); m.castShadow = true; g.add(m); return g;
}

export class Carry {
  held?: Npc; thing?: Thing; private cop = false; private charge = -1; private bodies: Body[] = []; private dummies: Dummy[] = []; private posed = false; private aim = new Aim(); private flying: { n: Npc; t: number; x: number; z: number; far: number; mine: boolean }[] = [];
  /** What others on campus are holding. */ private hands = new Map<string, Hands>();
  /** Told when a pizza thrown by the player comes to rest. */ onPizza?: (p: THREE.Vector3) => void;
  private get kind(): Kind | null { return this.held ? this.cop ? 'cop' : 'npc' : this.thing?.k ?? null; }
  get busy() { return !!this.kind; }
  get holds() { return this.kind; } get throwing() { return this.charge >= 0; }
  /** The nearest thing to lift, if any: people first. */
  target(): { label: string; go: () => void } | null {
    const P = G.player, p = P.p; if (this.kind || P.mode !== 'foot' || P.frozen || G.game.scene || G.rag.down) return null;
    const n = G.crowd.near(1.8); if (n && !n.actor && !n.role && n.act !== 'sit' && n.act !== 'spot' && !G.rag.has(n)) return { label: n.name.split(' ')[0], go: () => this.lift(n, false) };
    const c = G.sec.near(1.7); if (c) return { label: `Officer ${c.name}`, go: () => { const d = this.dummy(c.p, c.x, c.y, c.z, c.yaw, q => c.back(q.x, q.y, q.z)); emit('crime', { k: 'throw', x: p.x, z: p.z }); c.take(); this.lift(d, true); } };
    const old = this.bodies.find(b => b.done && Math.hypot(b.t.g.position.x - p.x, b.t.g.position.z - p.z) < 1.2 + Math.max(b.t.size.x, b.t.size.z) / 2 && Math.abs(b.t.g.position.y - p.y) < 1.6); if (old) return { label: NAME[old.t.k], go: () => { this.lose(old); this.grab(old.t, [old.t.g.position.x, old.t.g.position.z]); } };
    const s = G.veh.pickable(p.x, p.y, p.z, 1.5); if (s) return { label: NAME[s.kind], go: () => { s.take(); const sp = G.veh.spare(s.kind, s.color); this.grab({ k: s.kind, g: sp.g, ...boxOf(sp.g), free: sp.free, leave: s.put }, [s.x, s.z]); } };
    const w = G.world.loose(p.x, p.y, p.z, 1.1, MASS); if (w) return { label: NAME[w.n as Kind], go: () => this.grab(this.fromWorld(w), [w.x, w.z]) };
    return null;
  }
  private fromWorld(w: Prop): Thing { G.world.hide(w, true); const g = new THREE.Group(); for (const m of G.world.propMeshes(w.n)) { const q = new THREE.Mesh(m.geometry, m.material); q.castShadow = true; g.add(q); } return { k: w.n as Kind, g, ...boxOf(g), home: w, free: () => g.removeFromParent() }; }
  private lose(b: Body) { this.bodies = this.bodies.filter(q => q !== b); G.phys.removeRigidBody(b.rb); }
  /** The prompt line for Q, shown with the others. */
  prompt() { if (this.kind) return this.charge >= 0 ? `Throw (${Math.round(this.power * 100)}%)` : `Hold to throw · ${G.input.label('flip')} to put down`; const t = this.target(); return t ? `Pick up ${t.label}` : ''; }
  private get power() { return clamp(this.charge / 1.1, .15, 1); }
  private begin(k: Kind) { this.charge = -1; G.player.pace = slow(MASS[k]); G.snd.fall(Math.min(.7, MASS[k] / 110)); this.posed = true; }
  private lift(n: Npc, cop: boolean) { this.held = n; this.cop = cop; n.act = 'idle'; n.until = G.t + 1e4; n.p.play('Idle_Loop', .1); this.begin(cop ? 'cop' : 'npc'); G.net.emit('toss', { op: 'lift', k: cop ? 'cop' : 'npc', look: n.p.look }); }
  /** Takes a solid thing overhead. at: where it stood, so that it disappears there for everyone. */
  grab(t: Thing, at?: [number, number]) { if (this.kind) return; this.thing = t; G.scene.add(t.g); this.begin(t.k); G.net.emit('toss', { op: 'lift', k: t.k, h: at }); }
  /** A pizza out of the box in the car. */
  takePizza() { const g = pizzaBox(); this.grab({ k: 'pizza', g, ...boxOf(g), free: () => g.removeFromParent() }); }
  private dummy(p: Person, x: number, y: number, z: number, yaw: number, after: (n: Npc) => void): Dummy { const d = { id: -1, name: '', major: '', p, look: p.look, x, y, z, yaw, act: 'idle', until: 0, on: true, after, t: 0 } as unknown as Dummy; this.dummies.push(d); return d; }

  update(dt: number) {
    const I = G.input, P = G.player;
    // In the UW Royale hunt Q also uses a prank, and the Royale reads it later in the frame: leave it there unless something here can be picked up. Looks only once Q is pressed, as target() goes through every loose prop.
    if (!this.kind) { if (P.mode === 'foot' && I.pressed('sab')) { const t = this.target(); if (t || G.royale?.ph !== 'hunt') { I.consume('sab'); t?.go(); } } }
    else if (P.mode !== 'foot' && !(G.pizza.perch && this.kind === 'pizza') || this.held && (G.rag.has(this.held) || !this.held.on)) this.drop(false);
    else if (!G.pizza.perch && I.consume('flip')) this.drop(false);
    else { if (I.consume('sab')) this.charge = 0; if (this.charge >= 0) { this.charge += dt; if (!I.held('sab')) this.drop(true); } }
    for (const d of this.dummies) { if (d === this.held) { d.p.update(dt); continue; } const r = d.p.root; if (!G.rag.has(d)) { d.t += dt; r.position.set(d.x, d.y, d.z); r.rotation.set(0, d.yaw, 0); if (d.t > .8) { d.on = false; d.after(d); continue; } } d.p.update(dt); }
    this.dummies = this.dummies.filter(d => d.on); this.fly(dt); this.knock(dt);
    if (this.charge >= 0 && this.kind) { this.aim.show(this.start(), this.velocity()); this.aim.good(this.kind === 'pizza' && G.pizza.onMat(this.aim.spot)); } else this.aim.hide();
  }
  /** After everyone has been animated: puts what is carried over the carrier's head and the hands on it. */
  late() {
    const P = G.player, k = this.kind, win = G.pizza.perch === 'window'; if (win && this.thing) this.thing.g.visible = false; else if (k) this.hold(P.person, P.yaw, k, this.thing, this.held?.p, this.held); else if (this.posed) { this.posed = false; if (P.mode === 'foot' || P.mode === 'busy') endPose(P.person); }
    for (const [id, h] of this.hands) { const o = G.others.map.get(id), p = o?.person; if (!o || !p || o.s && o.s.mode !== 'foot' && h.k !== 'pizza') { this.letGo(id, h, p); h.t?.free(); if (h.t?.home) G.world.hide(h.t.home, false); h.p?.dispose(); continue; } const on = o.seen; if (h.t) h.t.g.visible = on; if (h.p) h.p.root.visible = on; if (h.t && o.car) h.t.g.visible = false; else if (on && (h.t || h.p)) { h.p?.update(.016); this.hold(p, o.yaw, h.k, h.t, h.p); } }
  }
  private letGo(id: string, h: Hands, p?: Person) { if (this.hands.get(id) === h) this.hands.delete(id); if (p) endPose(p); }
  private hold(p: Person, yaw: number, k: Kind, t?: Thing, q?: Person, n?: Npc) {
    const r = p.root.position, h = p.inner.scale.y, lat = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), f = new V3(Math.sin(yaw), 0, Math.cos(yaw)), low = k === 'pizza', top = r.y + (low ? 1.12 : 1.92) * h;
    if (q) { // a person lies across the hands on their back
      const y = yaw + Math.PI / 2, s = new V3(-1, 0, 0).applyAxisAngle(UP, y), x = r.x - s.x * .85 * q.inner.scale.y, z = r.z - s.z * .85 * q.inner.scale.y; if (n) { n.yaw = y; n.x = x; n.z = z; n.y = top; } q.root.position.set(x, top + .12, z); q.root.rotation.set(0, y, Math.PI / 2, 'YXZ'); q.stands(false);
    } else if (t) { const o = TURN[k] ?? 0; t.g.rotation.set(0, yaw, o, 'YXZ'); const c = t.mid.clone().applyEuler(t.g.rotation), half = (o ? t.size.x : t.size.y) / 2; t.g.position.set(r.x - c.x + (low ? f.x * .42 : 0), top + half - c.y, r.z - c.z + (low ? f.z * .42 : 0)); }
    const w = low ? .2 : clamp(t ? (TURN[k] ? t.size.y : t.size.x) * .42 : .34, .2, .42), at = (m: number) => r.clone().addScaledVector(lat, m * w).addScaledVector(f, low ? .36 : .05).setY(top - .03);
    handsAt(p, { l: at(1), r: at(-1) }, low ? .5 : .9, low ? 1 : .2, .25);
  }
  private start() {
    const P = G.player, h = P.person.inner.scale.y, w = G.pizza.perch === 'window' && G.veh.cur; if (w) { const s = Math.sign(Math.cos(w.yaw) * -Math.sin(P.cy) + Math.sin(w.yaw) * Math.cos(P.cy)) || 1, c = CARS[w.type].w / 2 + .35; return new V3(P.p.x + Math.cos(w.yaw) * s * c, P.p.y + 1.15, P.p.z - Math.sin(w.yaw) * s * c); } return new V3(P.p.x + Math.sin(P.yaw) * .5, P.p.y + (this.thing?.k === 'pizza' ? 1.35 : 1.95) * h, P.p.z + Math.cos(P.yaw) * .5); }
  private velocity() { const f = G.cam.getWorldDirection(new V3()), k = this.power, m = heft(MASS[this.kind!]); f.y = Math.max(f.y, -.1); f.normalize(); const v = new V3(f.x * (5 + k * 11), 2.5 + k * 5 + f.y * 6, f.z * (5 + k * 11)).multiplyScalar(m), w = G.pizza.perch && G.veh.cur; if (w) v.add(new V3(Math.sin(w.yaw), 0, Math.cos(w.yaw)).multiplyScalar(w.speed * .4)); return v.clampLength(0, 21.5); }
  /** Lets go: a throw along the camera, or set down in front. */
  drop(toss: boolean) {
    const n = this.held, t = this.thing, P = G.player, k = this.kind; if (!k) return; const v = this.velocity(), p = this.start(); this.held = undefined; this.thing = undefined; this.charge = -1; P.pace = 1;
    if (!toss) { p.set(P.p.x + Math.sin(P.yaw) * 1.1, P.p.y, P.p.z + Math.cos(P.yaw) * 1.1); p.y = G.world.T.at(p.x, p.z); if (Math.abs(p.y - P.p.y) > 1.2) p.y = P.p.y; v.set(0, 0, 0); }
    else { if (t) t.g.visible = true; if (P.mode !== 'vehicle') P.yaw = Math.atan2(v.x, v.z); P.person.once('OverhandThrow', .55, 1.6); G.snd.foot('jump', 1); }
    G.net.emit('toss', { op: toss ? 'throw' : 'drop', p: p.toArray(), v: v.toArray(), yaw: P.yaw });
    if (n) { /* goes limp just as it lies overhead; only then is the root set upright again */ if (toss) G.rag.hit(n, v, false, true); n.p.root.rotation.set(0, n.yaw, 0); if (toss) { this.flying.push({ n, t: 0, x: P.p.x, z: P.p.z, far: 0, mine: true }); emit('crime', { k: 'throw', x: P.p.x, z: P.p.z }); G.s.stats.thrown = (G.s.stats.thrown ?? 0) + 1; } else { n.x = p.x; n.z = p.z; n.y = p.y; n.until = G.t + 1.5; } }
    if (t) this.launch(t, p, v, P.yaw, true, '', 0, !toss);
  }
  /** Thrown people knock over whoever they come down near. */
  private knock(dt: number) {
    for (const f of this.flying) { f.t += dt; const d = G.rag.docs.find(q => q.npc === f.n); if (!d || d.freed) { f.t = 9; continue; } const a = d.at().clone(), v = d.hips.rb.linvel(); f.far = Math.max(f.far, Math.hypot(a.x - f.x, a.z - f.z)); if (Math.hypot(v.x, v.z) > 2) this.bowl(a, new V3(v.x, 0, v.z), .9, f.n, f.mine); }
    for (const f of this.flying) if (f.mine && f.t >= 4 && f.far > 3) G.extras?.brag('throw', Math.round(f.far), `Threw a stranger ${Math.round(f.far)} m. They got back up. We both learned something.`, 'm'); this.flying = this.flying.filter(f => f.t < 4);
  }
  /** Knocks over the students, and the officers, around a point. Returns true if anyone went down. */
  private bowl(a: THREE.Vector3, v: THREE.Vector3, r: number, not: object | null, mine: boolean, seen?: Set<object>) {
    let any = false; for (const o of G.crowd.list) if (o !== not && o !== this.held && o.on && !o.actor && !seen?.has(o) && !G.rag.has(o) && Math.hypot(o.x - a.x, o.z - a.z) < r && a.y > o.y - .4 && a.y < o.y + 2.1) { seen?.add(o); G.rag.hit(o, new V3(v.x * .55, 2.6, v.z * .55), true); any = true; }
    if (mine) { const c = G.sec.near(r, a); if (c && !seen?.has(c.p)) { seen?.add(c.p); const d = this.dummy(c.p, c.x, c.y, c.z, c.yaw, q => c.back(q.x, q.y, q.z)); emit('crime', { k: 'throw', x: a.x, z: a.z }); c.take(); G.rag.hit(d, new V3(v.x * .55, 2.6, v.z * .55), true, true); any = true; } }
    if (any && mine) { G.s.stats.bowled = (G.s.stats.bowled ?? 0) + 1; emit('crime', { k: 'throw', x: a.x, z: a.z }); } return any;
  }
  private launch(t: Thing, p: THREE.Vector3, v: THREE.Vector3, yaw: number, mine: boolean, from: string, id: number, set = false) {
    const R = G.R, q = new THREE.Quaternion().setFromAxisAngle(UP, yaw); if (set) p.y += t.size.y / 2 + .02; G.scene.add(t.g); t.g.visible = true;
    const rb = G.phys.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinvel(v.x, v.y, v.z).setAngvel(set ? { x: 0, y: 0, z: 0 } : { x: v.z * .35, y: t.k === 'pizza' ? 9 : 1.2, z: -v.x * .35 }).setCcdEnabled(true).setLinearDamping(.1).setAngularDamping(.5)), s = t.size;
    G.phys.createCollider(R.ColliderDesc.cuboid(Math.max(.03, s.x / 2 - .01), Math.max(.03, s.y / 2 - .01), Math.max(.03, s.z / 2 - .01)).setMass(MASS[t.k]).setFriction(.75).setRestitution(t.k === 'pizza' ? .05 : .38).setCollisionGroups(FREE), rb);
    this.bodies.push({ t, rb, age: 0, still: 0, mine, from, id, done: false, hit: new Set(), hush: 0, was: 0 }); while (this.bodies.length > 14) this.retire(this.bodies[0]);
  }
  private retire(b: Body) { this.lose(b); b.t.free(); if (b.t.home) G.world.hide(b.t.home, false); }
  private fly(dt: number) {
    const P = G.player; for (const b of [...this.bodies]) {
      const t = b.t, x = b.rb.translation(), r = b.rb.rotation(), v = b.rb.linvel(), sp = Math.hypot(v.x, v.y, v.z), q = new THREE.Quaternion(r.x, r.y, r.z, r.w), far = Math.hypot(x.x - P.p.x, x.z - P.p.z); b.age += dt;
      t.g.quaternion.copy(q); t.g.position.copy(t.mid).applyQuaternion(q).negate().add(x as THREE.Vector3);
      if (b.done) { if (far > 150 || b.age > 240 && far > 45) this.retire(b); continue; }
      const a = new V3(x.x, x.y, x.z), wide = Math.max(t.size.x, t.size.z) * .4; b.hush -= dt;
      if (sp > 2.4 && t.k !== 'pizza') { if (this.bowl(a, new V3(v.x, 0, v.z), .55 + wide, null, b.mine, b.hit)) G.snd.fall(1); if (!b.mine && G.rag.open && a.distanceTo(P.p.clone().setY(P.p.y + 1)) < .6 + wide) { P.shake = .5; G.rag.launch(new V3(v.x * .6, 3.4, v.z * .6)); } }
      // the thump when it hits something
      if (b.was - sp > 2 && b.hush <= 0) { b.hush = .25; if (t.k === 'pizza') G.snd.foot('land', .7); else G.snd.crash(Math.min(1, (b.was - sp) / 9)); } b.was = sp;
      b.still = sp < .25 ? b.still + dt : 0; const floor = G.world.T.at(x.x, x.z); if (x.y < floor - 3) { b.rb.setTranslation({ x: x.x, y: floor + 1, z: x.z }, true); b.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); }
      if (b.still > .5 || b.age > 9) this.settle(b, a);
    }
  }
  private settle(b: Body, a: THREE.Vector3) {
    const t = b.t, e = new THREE.Euler().setFromQuaternion(t.g.quaternion, 'YXZ'), g = b.goal; b.done = true; b.age = 0; if (b.mine) G.net.emit('toss', { op: 'rest', p: a.toArray(), yaw: e.y }); if (g) a.copy(g.p);
    if (t.k === 'pizza') { if (b.mine) this.onPizza?.(a); this.lose(b); setTimeout(() => t.free(), 2500); return; }
    if (t.leave) { this.lose(b); t.free(); t.leave(a.x, Math.max(G.world.T.at(a.x, a.z), a.y - t.size.y * .7), a.z, g?.yaw ?? e.y); return; } // scooters and bikes are put back on their wheels, ready to ride
    // a new fixed body instead of turning the moving one into a fixed one: the physics engine panics on those when a ragdoll touches them later
    const r = b.rb.rotation(), z = t.size; G.phys.removeRigidBody(b.rb); b.rb = G.phys.createRigidBody(G.R.RigidBodyDesc.fixed().setTranslation(a.x, a.y, a.z).setRotation(r)); G.phys.createCollider(G.R.ColliderDesc.cuboid(Math.max(.03, z.x / 2 - .01), Math.max(.03, z.y / 2 - .01), Math.max(.03, z.z / 2 - .01)).setFriction(.9).setCollisionGroups(grp(CG.PROP, 0xffff)), b.rb);
  }

  /** What another player picked up, threw or put down. */
  recv(d: TossMsg) {
    if (d.op === 'taken') { const t = this.thing; if (!t || t.k !== d.k) return; this.thing = undefined; this.charge = -1; G.player.pace = 1; t.free(); G.ui.toast('Someone else got it first.', 'note'); return; }
    const o = G.others.map.get(d.from); if (!o) return; const h = this.hands.get(d.from);
    if (d.op === 'lift') {
      if (h) { h.t?.free(); h.p?.dispose(); this.letGo(d.from, h, o.person); } const n: Hands = { k: d.k }; this.hands.set(d.from, n);
      if (d.look) { void Person.make(d.look as Look).then(p => { if (this.hands.get(d.from) !== n) { p.dispose(); return; } p.play('Idle_Loop', 0); G.scene.add(p.root); n.p = p; }); return; }
      const b = d.h && this.bodies.find(q => q.done && q.t.k === d.k && Math.hypot(q.t.g.position.x - d.h![0], q.t.g.position.z - d.h![1]) < 1.5); if (b) { this.lose(b); n.t = b.t; return; }
      const y = d.h ? G.world.T.at(d.h[0], d.h[1]) : 0;
      if (d.k === 'pizza') { const g = pizzaBox(); n.t = { k: d.k, g, ...boxOf(g), free: () => g.removeFromParent() }; }
      else if (d.k === 'scooter' || d.k === 'bike') { const s = d.h && G.veh.pickable(d.h[0], y, d.h[1], 1.2, d.k), c = s ? s.color : '#f2d31b', sp = G.veh.spare(d.k, c); s?.take(); n.t = { k: d.k, g: sp.g, ...boxOf(sp.g), free: sp.free, leave: s ? s.put : G.veh.putSmall(d.k, c) }; }
      else { const w = d.h && G.world.loose(d.h[0], y, d.h[1], .8, { [d.k]: 1 }); n.t = this.fromWorld(w || { n: d.k, x: 1e6, z: 1e6, key: '' }); }
      G.scene.add(n.t.g); return;
    }
    if (d.op === 'rest') { const b = this.bodies.find(q => q.from === d.from && q.id === d.id); if (b && d.p) { b.goal = { p: new V3(...d.p), yaw: d.yaw ?? 0 }; if (b.done) b.rb.setTranslation(b.goal.p, false); } return; }
    if (!h) return; this.letGo(d.from, h, o.person); if (d.op === 'gone' || !d.p || !d.v) { h.t?.free(); h.p?.dispose(); return; } const p = new V3(...d.p), v = new V3(...d.v);
    if (h.p) { const q = h.p, n = this.dummy(q, p.x, p.y, p.z, d.yaw ?? 0, () => q.dispose()); if (d.op === 'throw') G.rag.hit(n, v, true, true); q.root.rotation.set(0, n.yaw, 0); if (d.op === 'throw') { this.flying.push({ n, t: 0, x: 0, z: 0, far: 0, mine: false }); } else n.t = -2; }
    else if (h.t) this.launch(h.t, p, v, d.yaw ?? 0, false, d.from, d.id ?? 0, d.op === 'drop');
  }
}
/** The dotted line of a throw and the ring where it comes down. */
class Aim {
  private dots: THREE.InstancedMesh; private ring: THREE.Mesh; private M = new THREE.Matrix4();
  constructor() { const m = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .85, depthWrite: false, toneMapped: false }); this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 8, 6), m, 48); this.dots.frustumCulled = false; this.ring = new THREE.Mesh(new THREE.RingGeometry(.42, .56, 36).rotateX(-Math.PI / 2), m); for (const o of [this.dots, this.ring]) { o.visible = false; o.renderOrder = 5; G.scene.add(o); } }
  get spot() { return this.ring.position; }
  /** Green when the throw would count. */
  good(y: boolean) { (this.ring.material as THREE.MeshBasicMaterial).color.set(y ? '#6dff8a' : '#ffe27a'); }
  hide() { this.dots.visible = this.ring.visible = false; }
  show(p: THREE.Vector3, v: THREE.Vector3) {
    const a = p.clone(), w = v.clone(), g = G.phys.gravity.y, s = .05, f = grp(CG.CHAR, CG.TERRAIN | CG.BUILD | CG.PROP); let n = 0; this.ring.visible = false;
    for (let i = 0; i < 70; i++) {
      const d = w.clone().multiplyScalar(s), l = d.length(), h = l > 1e-4 ? G.phys.castRayAndGetNormal(new G.R.Ray(a, d.clone().divideScalar(l)), l, true, undefined, f, G.player.col) : null;
      if (h) { a.addScaledVector(d, h.timeOfImpact / l); const N = new V3(h.normal.x, h.normal.y, h.normal.z); this.ring.position.copy(a).addScaledVector(N, .04); this.ring.quaternion.setFromUnitVectors(UP, N); this.ring.visible = true; break; }
      a.add(d); w.y += g * s; if (i % 2 && n < 48) this.dots.setMatrixAt(n++, this.M.makeTranslation(a.x, a.y, a.z));
    }
    this.dots.count = n; this.dots.visible = n > 0; this.dots.instanceMatrix.needsUpdate = true;
  }
}
