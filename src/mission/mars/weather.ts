/** The great storm and what it does to people. Lightning throws whoever it hits up through the clouds, across space and down onto Mars.
 * It is the player's own loose body the whole way: the mouse still looks around and the movement keys still tumble it. The rules of the storm are in server/storm.js. */
import * as THREE from 'three';
import { G, clamp, room } from '../../core/ctx';
import { CG, grp } from '../../world/world';
import { Skies, type StormState } from '../../../server/storm.js';
import { LAND, MARS } from '../../../server/mars.js';
import type { Doll } from '../../ragdoll/ragdoll';
import { DECK, Storm } from '../storm';
import { ease, part, type Dust } from '../kit';
import type { Planet } from './planet';
import type { SideMissions } from '../missions';
import { makeLemon } from '../../vehicles/lemon';
import { gooseMaker } from '../../npc/geese';
import { piece } from './ship';

const V = THREE.Vector3;
/** Up here the campus is out of sight and the body is moved over to Mars. */
const EDGE = 1750, VOID = 4000, DROP = 1500, SPACE = 15;

export class Weather {
  private solo = new Skies(); private storm?: Storm; private k = 0; /** Clouds for someone who is thrown without a storm. */ private own = 0; private done = 0; private seen = new Set<string>(); private told = 0;
  /** Where the thrown body is on its way. */ leg: '' | 'up' | 'space' | 'down' = ''; private t = 0; private cpT = 0; private free = 0; private junk = new THREE.Group(); private drift: { o: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3 }[] = []; private fwd = new V(); private honk = 0;
  /** Called when the body has come to Mars. */ landed: () => void = () => undefined;
  constructor(private M: SideMissions, private P: Planet, private dust: Dust, private fire: Dust) {
    this.junk.visible = false; G.scene.add(this.junk);
  }
  get s(): StormState | null { return G.net.on ? G.net.storm : this.solo.s; }
  /** Could the lightning take the player right now? */
  open() { const P = G.player; return G.playing && !this.leg && !this.M.mine && !this.M.away && !room() && !G.loop?.on && !G.game.scene && !G.ui.blocking && !G.rag.down && !G.race.mine && !G.trials.run && !G.royale.on && !G.titan.on && !G.mog.on && !G.chess.on && !G.undead.on && !G.ss.flying && !G.duel?.hidden && !G.kitchen?.on && !G.foot?.on && !G.barber?.sit && !G.transit?.wire() && (P.mode === 'foot' || P.mode === 'vehicle' || P.mode === 'sit'); }
  /** Nothing overhead: a roof or a branch keeps the lightning off. */
  private clear() { const p = G.player.p; return !G.phys.castRay(new G.R.Ray({ x: p.x, y: p.y + 1.9, z: p.z }, { x: 0, y: 1, z: 0 }), 260, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD)); }
  /** Whether the thrown body can bump into things. */
  private solid(d: Doll, on: boolean) { for (const q of d.parts) q.rb.collider(0).setCollisionGroups(grp(CG.RAG, on ? CG.TERRAIN | CG.BUILD | CG.PROP | CG.CAR : 0)); }
  /** Lightning, and off into the sky. */
  zap() {
    if (!this.open() || !this.clear()) return false; const P = G.player; if (P.mode === 'sit') P.stand(); if (P.mode === 'vehicle' && !G.veh.cur) return false; const at = P.p.clone();
    this.leg = 'up'; this.t = 0; if (!G.rag.hurl(new V((Math.random() - .5) * 4, 42, (Math.random() - .5) * 4), (d, dt) => this.fly(d, dt))) { this.leg = ''; return false; } this.solid(G.rag.mine!, false);
    const st = this.storm ??= new Storm(); if (this.k < .3) this.own = 1; this.k = Math.max(this.k, .05); this.P.build(); st.strike(new V(at.x + 60, DECK - 60, at.z - 45), at, 1.4); G.snd.rock('erupt', 1); G.snd.crash(1); G.snd.hero('boom'); P.shake = 1.6;
    this.fire.burst(at.x, at.y + .4, at.z, 60, 9, { s: .14, e: .02, T: .8, c: [1.6, 1.9, 3], g: 7 }, 4); this.dust.burst(at.x, at.y + .2, at.z, 34, 4, { s: .8, e: 3.2, T: 2.2, c: [.16, .16, .17], a: .6, drag: 1.6 }, 1); G.ui.banner('Struck by lightning', 'Enjoy the view'); void this.fill(); return true;
  }
  /** What floats about between the planets. All of it was on campus once. */
  private async fill() {
    if (this.drift.length) return; const add = (o: THREE.Object3D) => { this.junk.add(o); this.drift.push({ o, v: new V(), w: new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.3) }); }; for (const k of ['scooter', 'bike'] as const) { const b = makeLemon(k), g = new THREE.Group(), m = new THREE.Mesh(b.g, b.m); m.position.y = -.5; g.add(m); add(g); } for (const i of [4, 1]) { const g = new THREE.Group(), m = piece(i); m.position.y = -.6; g.add(m); add(g); }
    try { const goose = (await gooseMaker())(), g = new THREE.Group(); goose.mesh.position.y = -.35; g.add(goose.mesh); add(g); } catch { /* space without a goose */ }
  }
  private push(d: Doll, f: (v: { x: number; y: number; z: number }) => void) { for (const q of d.parts) { const v = q.rb.linvel(); f(v); q.rb.setLinvel(v, true); } }
  private shift(d: Doll, x: number, y: number, z: number) { const c = d.at(), dx = x - c.x, dy = y - c.y, dz = z - c.z; for (const q of d.parts) { const t = q.rb.translation(); q.rb.setTranslation({ x: t.x + dx, y: t.y + dy, z: t.z + dz }, true); } d.apply(); G.player.carry(x, y - .55, z); }
  /** Turns the view by itself while the player leaves the mouse alone. */
  private gaze(want: number, dt: number) { const P = G.player; if (Math.abs(P.cp - this.cpT) > .003) this.free = 1.6; this.free -= dt; if (this.free <= 0) P.cp += (want - P.cp) * (1 - Math.exp(-dt * 1.7)); this.cpT = P.cp; }
  private fly(d: Doll, dt: number) {
    this.t += dt; const t = this.t, h = d.hips.rb, y = d.at().y, vy = h.linvel().y, pull = -G.phys.gravity.y * dt, I = G.input, a = I.enabled ? I.axis() : { x: 0, y: 0 }, P = G.player;
    if (a.x || a.y) { const c = P.cy, w = h.angvel(), k = 11 * dt; w.x += (Math.cos(c) * -a.y + Math.sin(c) * a.x * 0) * k; w.z += (Math.sin(c) * a.y) * k - Math.cos(c) * a.x * k; w.y += a.x * k * .4; const l = Math.hypot(w.x, w.y, w.z), m = l > 7 ? 7 / l : 1; h.setAngvel({ x: w.x * m, y: w.y * m, z: w.z * m }, true); }
    else { const w = h.angvel(), k = 1 - Math.exp(-dt * 2.2), s = this.leg === 'space' ? .9 : 3.1, c = P.cy; h.setAngvel({ x: w.x + (Math.cos(c + .5) * -s - w.x) * k, y: w.y + (s * .35 - w.y) * k, z: w.z + (Math.sin(c + .5) * s - w.z) * k }, true); }
    if (this.leg === 'up') {
      const want = Math.min(215, 34 + t * t * 6), dv = clamp(want - vy, -70 * dt, 70 * dt) + pull; this.push(d, v => { v.y += dv; v.x *= 1 - dt; v.z *= 1 - dt; }); this.gaze(1.12, dt); P.shake = Math.max(P.shake, .25); if (Math.random() < dt * 40) this.dust.add({ x: d.at().x, y: y - 1, z: d.at().z, s: .7, e: 3, T: 1.6, c: [.3, .3, .32], a: .4 });
      if (y > EDGE) this.leave(d); return true;
    }
    if (this.leg === 'space') {
      this.push(d, v => { v.y += pull; const k = Math.exp(-dt * 1.6); v.x *= k; v.y *= k; v.z *= k; }); this.gaze(t < 3 ? .85 : t < 9.5 ? .1 : 1.0, dt); const c = d.at(); for (const q of this.drift) { q.o.position.addScaledVector(q.v, dt); q.o.rotation.x += q.w.x * dt; q.o.rotation.y += q.w.y * dt; q.o.rotation.z += q.w.z * dt; }
      if ((this.honk -= dt) < 0 && t > 3) { this.honk = 4 + Math.random() * 3; G.snd.roy('honk'); }
      // dust going by is the only thing out here that shows how fast this is
      if (Math.random() < dt * 46) { const u = this.course(t), s = new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(34).addScaledVector(u, 26); this.fire.add({ x: c.x + s.x, y: c.y + s.y, z: c.z + s.z, vx: -u.x * 46, vy: -u.y * 46, vz: -u.z * 46, s: .05, e: .05, T: 1.3, c: [.7, .8, 1] }); }
      if (t > SPACE) this.arrive(d); return true;
    }
    const g = this.P.at(d.at().x, d.at().z) ?? 0, up = y - g, hot = part(t, .6, 2.4) * (1 - part(t, 5.4, 7.4)); this.gaze(up > 160 ? 1.05 : .45, dt); P.shake = Math.max(P.shake, hot * .5);
    { const n = hot * 260 * dt, c = d.at(); for (let i = Math.floor(n + Math.random()); i > 0; i--) { const r = Math.random() * 6.283, q = .3 + Math.random() * .5; this.fire.add({ x: c.x + Math.cos(r) * q, y: c.y - .5, z: c.z + Math.sin(r) * q, vx: Math.cos(r) * 2, vy: vy + 9 + Math.random() * 16, vz: Math.sin(r) * 2, s: .34, e: .04, T: .34, c: [2.4, .8 + Math.random() * .5, .22], a: .5 }); } }
    if (up < Math.max(4, -vy * dt * 2.4 + 1.5)) { this.boom(d, g); return false; }
    { const dv = clamp(-165 - vy, -60 * dt, 60 * dt) + pull; this.push(d, v => { v.y += dv; }); } return true;
  }
  /** The way everything flies past, t seconds into space: away from Earth first, then across, then down to Mars. */
  private course(t: number) { const a = Math.PI / 2 - Math.PI * ease(part(t, 2.5, 11.5)); return this.fwd.clone().multiplyScalar(Math.cos(a)).setY(Math.sin(a)); }
  private leave(d: Doll) {
    this.leg = 'space'; this.t = 0; this.cpT = G.player.cp; this.honk = 4.5; this.fwd.set(-Math.sin(G.player.cy), 0, -Math.cos(G.player.cy)); this.P.enter(); this.P.root.visible = false; this.shift(d, MARS.x + LAND.x, VOID, MARS.z + LAND.z); this.push(d, v => { v.x = v.z = 0; v.y = 6; }); G.snd.rage('space'); this.junk.visible = true;
    const c = d.at().clone(), S = new V(this.fwd.z, 0, -this.fwd.x); this.drift.forEach((q, i) => { const m = i % 2 ? 1 : -1; q.o.position.copy(c).addScaledVector(this.fwd, 5 + i * 5.5).addScaledVector(S, m * (2.6 + i * .5)).add(new V(0, 1.6 - i * .8, 0)); q.v.copy(this.fwd).multiplyScalar(-.75 - i * .12); });
  }
  private arrive(d: Doll) { this.leg = 'down'; this.t = 0; this.solid(d, true); this.junk.visible = false; const x = MARS.x + LAND.x, z = MARS.z + LAND.z; this.P.root.visible = true; this.shift(d, x, this.P.at(x, z)! + DROP, z); this.push(d, v => { v.x = v.z = 0; v.y = -120; }); G.snd.hero('fall'); }
  /** The ground wins. The body bounces, as it would with a third of the weight, and then it is a fall like any other. */
  private boom(d: Doll, g: number) {
    const c = d.at(), x = c.x, z = c.z; this.shift(d, x, g + .8, z); this.push(d, v => { v.x = -1.2; v.z = -4.4; v.y = 6.4; }); this.leg = ''; G.player.shake = 1.8; G.snd.hero('boom'); G.snd.slip('boom'); G.snd.fall(1.4); setTimeout(() => G.snd.slip('boing'), 380);
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, s = 5 + Math.random() * 13; this.dust.add({ x: x + Math.cos(a), y: g + .3, z: z + Math.sin(a), vx: Math.cos(a) * s, vy: 1 + Math.random() * 6, vz: Math.sin(a) * s, s: 1.2, e: 5 + Math.random() * 4, T: 2 + Math.random() * 2.6, c: [.52, .27, .15], a: .7, drag: 1.4, g: 1 }); } this.dust.burst(x, g + .5, z, 40, 6, { s: .3, e: .2, T: 2.6, c: [.3, .15, .09], g: 3.7 }, 9); this.landed();
  }
  /** Leaves everything as it was, for when the game takes the player somewhere else in the middle of it. */
  stop() { this.leg = ''; this.junk.visible = false; G.rag.flight = null; this.k = this.own = 0; }
  /** How much of the sky is space or Mars, and how much of that is Mars. */
  get sky(): [number, number] { return this.leg === 'up' ? [ease(part(G.player.p.y, 1180, EDGE - 40)), 0] : this.leg === 'space' ? [1, 0] : this.leg === 'down' ? [1, ease(part(this.t, 0, 2.6))] : this.P.on ? [1, 1] : [0, 0]; }
  update(dt: number) {
    const M = this.M, now = M.now, me = M.id, sky = G.world.sky; if (!G.net.on) this.solo.tick(now, M.away || this.leg || G.royale.on || G.titan.on ? [] : [me]); const s = this.s, not = G.royale.on || G.titan.on || G.mog.on || M.mine === 'wsu' || M.pilchuck.away || this.leg === 'space' || this.leg === 'down' || this.P.on, on = !!s && now >= s.at && now < s.end;
    if (s && on && s.at !== this.told) { this.told = s.at; this.seen.clear(); if (!not) { G.ui.toast('Severe thunderstorm over campus. Stay low, stay off the lawns, and do not hold anything metal.', 'warn', 'UW Alert'); G.snd.ui('mission'); } }
    if (s && now >= s.hit && s.who.includes(me) && this.done !== s.at && this.zap()) { this.done = s.at; if (G.net.on) G.net.bolt(); else this.solo.hit(me); }
    // the others who are taken: a bolt where they stood
    if (s && G.net.on && !not) for (const id of s.who) { const o = id === me || this.seen.has(id) ? null : G.others.map.get(id); if (!o?.s || o.s.mode !== 'fly' || o.s.y < G.world.T.at(o.x, o.z) + 6) continue; this.seen.add(id); const p = new V(o.x, G.world.T.at(o.x, o.z), o.z); this.storm?.strike(new V(p.x + 50, DECK - 60, p.z + 40), p, 1.2); G.ui.soc.say(null, `${o.info.name} was struck by lightning and has left the planet.`); }
    if (this.leg !== 'up') this.own = 0; const was = this.k; if (not) this.k = 0; else this.k = clamp(this.k + dt * (on ? 1 / 7 : this.own ? 1 / 1.6 : -1 / 9), 0, 1);
    // the planets swing round the body as it flies
    const u = this.P.u; if (this.leg === 'space') { const t = this.t, up = this.course(t); u.earth.value.copy(up).negate(); u.mars.value.copy(up); u.eA.value = .03 + 1.42 * Math.exp(-t * .42); u.mA.value = .012 + .06 * part(t, 3, 9) + 1.36 * part(t, 8.5, SPACE) ** 2.6; u.turn.value = t * .03; } else if (this.leg === 'up') { u.earth.value.set(0, -1, 0); u.eA.value = 1.45; u.mars.value.set(0, 1, 0); u.mA.value = .012; }
    if (!this.k && !was) return; const st = this.storm ??= new Storm(), K = this.k; sky.storm = K; sky.pour = .9; sky.murk = .0015; const near = s ? part(now, s.hit - 12000, s.hit) : 0; st.update(dt, K, .8 + near * 1.2, G.cam.position.y > 420); sky.flash = Math.max(sky.flash, st.flash);
  }
}
