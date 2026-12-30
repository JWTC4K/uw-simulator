/** The fun extras: InstaClout brag posts for your best moments, a statue of yourself on the Quad (the late-game money sink), and shared chaos events.
 * Brag posts and the statue are local (the statue is only in your world). Chaos events are shared by the clock: every player online sees the same event start at the same moment,
 * and the pickups are in the same places, though each player collects their own. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import { Person } from '../npc/chars';
import { usd } from './econ';
import type { Prompt } from './game';
import { CG, grp } from '../world/world';
import { blossom, platter, plinth } from '../world/stand';
import { SaeDj } from './saeDj';

/** Where the statue goes, and what it costs. */
const STATUE = { x: -128, z: 96, price: 20000 };
/** Red Square and the Quad, for the chaos events. */
const RED = { x: -287, z: 238 }, QUAD = { x: -140, z: 105 };
/** One chaos slot every 15 minutes of server time; an event, if any, runs for the first 150 s. */
const SLOT = 15 * 60_000, RUN = 150_000;
type Chaos = 'goose' | 'food' | 'blossom';
const NAMES: Record<Chaos, string> = { goose: 'Goose uprising! Every flock on campus is furious. Run.', food: 'Free food on Red Square! Grab a plate before it’s gone.', blossom: 'Cherry blossom rush on the Quad! Catch the glowing blossoms.' };
const rnd = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

export class Extras {
  private base?: THREE.Object3D; private statue?: THREE.Object3D; private ev: { k: Chaos; slot: number; items: THREE.Mesh[] } | null = null; private seen = -1; /** For testing from the console: run this event now. */ force: Chaos | null = null; readonly dj = new SaeDj();
  init() { const y = G.world.T.at(STATUE.x, STATUE.z), b = plinth(G.s.stats.statue ? G.s.name : 'Your name here', G.s.stats.statue ? 'They paid for this themselves' : `${usd(STATUE.price)}. Pigeons included.`); b.position.set(STATUE.x, y, STATUE.z); b.rotation.y = Math.PI * .75; G.scene.add(b); this.base = b; G.phys.createCollider(G.R.ColliderDesc.cuboid(.8, .65, .8).setTranslation(STATUE.x, y + .65, STATUE.z).setCollisionGroups(grp(CG.BUILD, 0xffff))); if (G.s.stats.statue) void this.raise(); void this.dj.init().catch(e => console.warn('sae dj', e)); }
  /** A new personal best of this kind gets an InstaClout post and followers. */
  brag(kind: string, v: number, text: string, unit: string) {
    const k = 'best:' + kind, best = G.s.stats[k] ?? 0; if (v <= best || v < (kind === 'ram' ? 8 : 6)) return; G.s.stats[k] = v; const gain = Math.round(10 + v * 2 + G.s.followers * .02);
    G.s.posts.unshift({ who: G.s.name, text: `New personal best: ${v} ${unit}. ${text}`, likes: Math.round(gain * 3 + Math.random() * gain), t: G.s.day * 24 + G.s.hour, mine: true }); G.s.followers += gain;
    G.ui.toast(`InstaClout: new best ${kind === 'ram' ? 'bump' : kind === 'flip' ? 'car flip' : kind} (${v} ${unit}). +${gain} followers`, 'note'); void G.game.save();
  }
  /** Bronze you, on the plinth, holding your best pose. */
  private async raise() {
    const p = await Person.make(G.s.look); const y = G.world.T.at(STATUE.x, STATUE.z); p.root.position.set(STATUE.x, y + 1.3, STATUE.z); p.root.scale.setScalar(1.25); p.root.rotation.y = Math.PI * .75; p.play('Idle_FoldArms_Loop', 0);
    p.root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) { const c = m.clone(); c.map = null; c.color.set('#b08d57'); c.metalness = .85; c.roughness = .35; (o as THREE.Mesh).material = c; } });
    p.update(0); G.scene.add(p.root); this.statue = p.root; G.s.stats.statue = 1; if (this.base) { const n = plinth(G.s.name, 'They paid for this themselves'); n.position.copy(this.base.position); n.rotation.copy(this.base.rotation); this.base.removeFromParent(); G.scene.add(n); this.base = n; }
  }
  update(dt: number) {
    this.dj.update(dt); const now = G.net.now(), slot = Math.floor(now / SLOT), into = now - slot * SLOT, r = rnd(slot % 2147483646 + 1); r(); const k = (['goose', 'food', 'blossom', null, null] as const)[Math.floor(r() * 5)];
    const want = this.force ?? (k && into < RUN ? k : null); if (want && (!this.ev || this.ev.slot !== slot || this.ev.k !== want)) this.start(want, slot, r); else if (!want && this.ev) this.stop();
    if (this.ev) { const p = G.player.p; for (const m of this.ev.items) { if (!m.visible) continue; if (this.ev.k === 'blossom') { m.rotation.y += dt * 2; m.position.y = m.userData.y + Math.sin(G.t * 2 + m.id) * .3; if (Math.hypot(p.x - m.position.x, p.z - m.position.z) < 1.3 && Math.abs(p.y + 1 - m.position.y) < 1.6) { m.visible = false; G.econ.money(2, 'Cherry blossom rush'); G.econ.xp(2); G.snd.ui('cash'); } } } }
  }
  private start(k: Chaos, slot: number, r: () => number) {
    this.stop(); const items: THREE.Mesh[] = [];
    if (k === 'goose') G.geese.riot = true;
    else if (k === 'food') for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = RED.x + Math.sin(a) * 6, z = RED.z + Math.cos(a) * 6, g = platter(i); g.position.set(x, G.world.T.at(x, z), z); G.scene.add(g); items.push(g); }
    else for (let i = 0; i < 24; i++) { const a = r() * Math.PI * 2, d = 4 + r() * 34, x = QUAD.x + Math.sin(a) * d, z = QUAD.z + Math.cos(a) * d, m = blossom(); m.userData.y = G.world.T.at(x, z) + .9 + r() * 1.6; m.position.set(x, m.userData.y, z); G.scene.add(m); items.push(m); }
    this.ev = { k, slot, items }; if (this.seen !== slot && G.playing) { this.seen = slot; G.ui.toast(NAMES[k], 'note', 'Campus event'); }
  }
  private stop() { if (!this.ev) return; for (const m of this.ev.items) G.scene.remove(m); G.geese.riot = false; this.ev = null; }
  prompts(L: Prompt[]) {
    const p = G.player.p;
    if (this.ev?.k === 'food') { const m = this.ev.items.find(q => q.visible && Math.hypot(p.x - q.position.x, p.z - q.position.z) < 1.6); if (m) L.push({ label: 'Grab a free plate', go: () => { m.visible = false; const bag = (G.s.bag ??= []); if (!bag.includes('food')) bag.push('food'); G.econ.xp(5); G.ui.toast('Free teriyaki. It is still warm. Seagulls noticed.', 'note'); }, d: .2 }); }
    if (Math.hypot(p.x - STATUE.x, p.z - STATUE.z) < 2.8) L.push(this.statue ? { label: `A statue of ${G.s.name}. Inspiring, apparently.`, go: () => G.ui.toast('Pigeons have already claimed it.', 'note'), d: .5 } : { label: `Commission a statue of yourself (${usd(STATUE.price)})`, go: () => { if (G.econ.spend(STATUE.price, 'A statue of yourself')) { void this.raise(); G.ui.toast('It is done. You are bronze now. Spiritually.', 'note'); G.econ.xp(500); void G.game.save(); } }, d: .5 });
  }
}
