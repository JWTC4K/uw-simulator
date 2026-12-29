/** Borrowing a car out of traffic: walk up to a driver who has stopped and talk them into it. What they make of it is in borrow.data.ts; higher levels are trusted more. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import { Person } from '../npc/chars';
import { Walker } from '../pals/walker';
import { CARS } from '../vehicles/models';
import { chance, DOUBT, DRIVERS, PLEDGE, read, REASONS, type Driver } from './borrow.data';
import { inView } from './patrol';

export interface Lender { type: string; p: THREE.Vector3; yaw: number; v: number; /** Somebody is leaning in at the window. */ talk?: boolean; /** Said no already. */ no?: boolean; who?: number }
const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0];
const DEAR: Record<string, number> = { ambulance: .45, foodtruck: .25, pizzatruck: .2, boxtruck: .15 };
export class Borrow {
  private worn: string[] = []; private out: { p: Person; w: Walker; to: THREE.Vector3; t: number }[] = []; private busy = false;
  /** What the prompt says at a car in traffic, or '' when there is nothing to ask. */
  label(c: Lender) { return this.busy || c.no || c.v > 3.5 || c.type === 'bus' ? '' : `Ask to borrow the ${CARS[c.type].name}`; }
  /** The whole conversation. take() hands the car over. */
  async ask(c: Lender, take: () => boolean) {
    if (this.busy) return; this.busy = true; c.talk = true; try {
      const U = G.ui, d: Driver = DRIVERS[c.who ??= (Math.random() * DRIVERS.length) | 0], lvl = G.econ.level, sub = CARS[c.type].name;
      if (c.type === 'police') { c.no = true; await U.dialogue(['Officer|You want to borrow a campus security vehicle. From campus security.', 'Officer|I am going to roll this window up now, and we will both forget it.'], 'Officer', undefined, sub); return; }
      const L = [...REASONS].sort(() => Math.random() - .5), good = L.find(r => d.likes.includes(r.id))!, four = [good, ...L.filter(r => r !== good).slice(0, 3)].sort(() => Math.random() - .5), n = await U.dialogue([`${d.n}|${d.hi}`], d.n, [...four.map(r => r.t), 'Say it in your own words', 'Never mind'], sub); if (n < 0 || n === 5) return;
      let r: { id: string; k: number; t?: string } = four[n] ?? { id: '', k: 0 }, said = r.t ?? ''; if (n === 4) { said = (await U.ask('Why do you need their car?', 'Because…')).trim(); if (!said) return; r = read(said); }
      let p = chance(d, r, lvl, this.worn.filter(w => w === (r.id || said)).length, DEAR[c.type] ?? 0); const roll = Math.random(); this.worn.push(r.id || said); if (this.worn.length > 6) this.worn.shift(); let yes = roll < p; const talk = [`me|${said}`];
      if (!yes && roll < p + .32) { const k = await U.dialogue([...talk, `${d.n}|${pick(DOUBT)}`], d.n, [...PLEDGE.map(q => q.t), 'Forget it'], sub), q = PLEDGE[k]; if (!q) return; talk.length = 0; if (!q.pay || G.s.money >= q.pay) { p += q.k; yes = roll < p; if (yes && q.pay) G.econ.money(-q.pay, `Borrowed a car from ${d.n}`); } else talk.push(`${d.n}|Your wallet has a moth in it.`); }
      await U.dialogue([...talk, `${d.n}|${yes ? d.yes : d.no}`], d.n, undefined, sub); if (!yes) { c.no = true; if (lvl < 8) U.toast('Drivers trust higher levels more.', 'note'); return; }
      const at = c.p.clone(), yaw = c.yaw, w = CARS[c.type].w / 2 + .7; if (!take()) return; G.s.stats.borrowed = (G.s.stats.borrowed ?? 0) + 1; G.econ.xp(10); void this.step(d, at, yaw, w);
    } finally { c.talk = false; this.busy = false; }
  }
  /** The owner gets out on the left and walks off to the nearest path. */
  private async step(d: Driver, at: THREE.Vector3, yaw: number, w: number) {
    const i = DRIVERS.indexOf(d), f = ['nurse', 'romantic', 'boss', 'stoner'].includes(d.id), p = await Person.make({ shape: f ? 'f' + i % 2 : 'm' + i % 2, outfit: i % 4, hair: i % 4, skin: (i * 5) % 6 }), x = at.x + Math.cos(yaw) * w, z = at.z - Math.sin(yaw) * w, o = { p, w: new Walker(.34, 1), to: new THREE.Vector3(), t: 0 }; o.w.put(new THREE.Vector3(x, G.world.T.at(x, z), z), yaw);
    let best = 1e9; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, [u, v] = G.game.ped.snap(at.x + Math.cos(a) * 26, at.z + Math.sin(a) * 26), q = Math.abs(Math.hypot(u - at.x, v - at.z) - 22); if (q < best) { best = q; o.to.set(u, 0, v); } } p.root.position.copy(o.w.p); G.scene.add(p.root); this.out.push(o); G.ui.bark(p.root, pick(['Be nice to it.', 'The left blinker is more of a suggestion.', 'I will walk. It is fine. It is only raining a little.', 'I am going to regret this.']));
  }
  update(dt: number) {
    for (let i = this.out.length - 1; i >= 0; i--) { const o = this.out[i], P = G.player.p; o.t += dt; const d = o.w.go(dt, o.to, 1.5, .5, false); o.p.root.position.copy(o.w.p); o.p.root.rotation.y = o.w.yaw; o.p.play(o.w.v > .3 ? 'Walk_Loop' : 'Idle_Loop', .25); const far = Math.hypot(o.w.p.x - P.x, o.w.p.z - P.z); o.p.setLod(far < 16 ? 0 : far < 45 ? 1 : 2); o.p.update(dt); if (far > 120 || (o.t > 14 || d < 1) && !inView(o.w.p.x, o.w.p.z, 90)) { o.p.root.removeFromParent(); this.out.splice(i, 1); } }
  }
}
