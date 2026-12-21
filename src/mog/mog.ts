/** Mog battles: a filmed 1 v 1 of faces in Red Square. Three rounds move an aura bar. Fill it and you mogged them; empty it and you got mogged. */
import * as THREE from 'three';
import { G, clamp, damp, lerp } from '../core/ctx';
import type { Person } from '../npc/chars';
import type { Npc } from '../npc/crowd';
import type { Match } from '../net/duel';
import type { Other } from '../net/others';
import { lean } from '../npc/pose';
import { FX } from '../hero/fx';
import { h } from '../ui/ui';
import { RIVALS, ROUNDS, rankOf, type Rival } from './cast';
import { Face } from './face';
import { Stage, THEM, YOU } from './stage';

/** Three different rounds for a battle from a seed, so both players in a match get the same ones. A rival's favourite rounds come up more. */
function pickRounds(seed: number, fav: number[] = []) { let s = seed >>> 0; const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const pool = ROUNDS.map((_, i) => i).flatMap(i => fav.includes(i) ? [i, i, i] : [i]), out: number[] = []; while (out.length < 3) { const i = pool[Math.floor(r() * pool.length)]; if (!out.includes(i)) out.push(i); } return out; }
const V = THREE.Vector3, C = { x: -287, z: 238 }, BEAT = 60 / 130, ease = (k: number) => k * k * (3 - 2 * k), rnd = (a: number, b: number) => a + Math.random() * (b - a), pick = <T,>(l: readonly T[]) => l[(Math.random() * l.length) | 0], gauss = (a: number, s: number) => Math.exp(-a * a / (2 * s * s));
/** One of the two people in the ring. s is the side of the ring along z: the player stands on +1 and faces -z. */
interface Side { p: Person; f: Face; s: 1 | -1; gap: number; turn: THREE.Vector3; now: THREE.Vector3; base: THREE.Quaternion; set: THREE.Quaternion; w: number; c: THREE.Vector3 }
interface Cam { p: THREE.Vector3; l: THREE.Vector3; fov: number; roll: number; dof: number; focus: number }
interface Score { n: string; y: number; t: number }

export class Mog {
  on = false; /** Set when the player asks to walk out. */ leave = false; /** Time of day on screen while the film runs. */ hour = 19; fx = { dof: 0, focus: 1, mono: 0, punch: 0 };
  private slow = 1; private st?: Stage; private boom?: FX; private jobs: { f: (dt: number) => boolean; ok: () => void }[] = []; private fast = false; private skippable = false; private gone = false; private told = false;
  /** The battle against another player, when there is one. */ private mt?: Match; /** This battle's three rounds (indexes into ROUNDS) and which one is on. */ private order = [0, 1, 2]; private rn = 0; private oppLeft = false; private rem: (again: boolean) => void = () => { }; private me!: Side; private it!: Side; private npc!: Npc; private r!: Rival; private bar = .5; private lv = { y: 0, t: 0 };
  private look: (t: number, c: Cam) => void = () => { }; private ct = 0; private c: Cam = { p: new V(), l: new V(), fov: 40, roll: 0, dof: 0, focus: 1 }; private shake = 0; private key = new V(-1, .9, .25); private keyTo = this.key.clone(); private want = { mono: 0, punch: 0 }; private draw: () => void = () => { }; private grab?: () => void;
  private get live() { return !G.ui.blocking || G.ui.top === 'mog'; }
  /** Speed of the people on screen. */
  get rate() { return !this.on ? 1 : this.live ? this.slow : 0; }

  // ---- people in the square
  rival(id?: string) { return RIVALS.find(r => r.id === id); }
  wins(r: Rival) { return G.s.stats[r.id] ?? 0; }
  place() { for (const r of RIVALS) G.crowd.setActor({ id: r.id, name: r.n, look: r.look, x: r.x, z: r.z, yaw: Math.atan2(C.x - r.x, C.z - r.z), anim: r.anim }); }
  async talk(n: Npc) {
    const r = this.rival(n.actor)!, i = RIVALS.indexOf(r), won = this.wins(r), before = RIVALS[i - 1]; if (!G.s.met.includes(r.id)) { G.s.met.push(r.id); }
    if (before && !this.wins(before)) { await G.ui.dialogue([r.id === 'mog_thorne' ? 'them|I have a waiting list. You are not on it.' : 'them|I don’t know you. Nobody here knows you.', `*|Beat ${before.n} first.`], r.n, undefined, r.tag); return; }
    for (; ;) {
      const k = await G.ui.dialogue(won ? r.again : r.hello, r.n, ['Mog battle', 'How does this work?', 'Walk away'], r.tag);
      if (k === 1) { await G.ui.dialogue(['*|Three rounds: jawline, eye contact, and the angle. Each one is scored from 0 to 100.', '*|The better face pulls the aura bar. Fill it and they are mogged on the spot. Empty it and you are.', '*|If nobody is mogged after three rounds, whoever holds more aura wins.', '*|Win and you get aura. Lose and you drop up to 25. Walking out counts as a loss.'], r.n, undefined, r.tag); continue; }
      if (k !== 0) return; break;
    }
    let again = true; while (again) again = await this.battle(r, n);
  }

  // ---- timeline
  private until(f: (dt: number) => boolean) { return new Promise<void>(ok => { this.jobs.push({ f, ok }); }); }
  /** Runs f for sec seconds with k going from 0 to 1. */
  private run(sec: number, f: (k: number, dt: number, t: number) => void = () => { }) { let t = 0; return this.until(dt => { if (this.gone) return true; t += dt; f(Math.min(1, t / sec), dt, t); return t >= sec; }); }
  private press() { const I = G.input, a = I.consume('jump'), b = I.consume('use'); return a || b || I.click; }
  private hint() {
    const P = G.player; if (this.told || !G.playing || G.game.scene || G.ui.blocking || Math.hypot(P.p.x - RIVALS[0].x, P.p.z - RIVALS[0].z) > 26) return; this.told = true;
    if (!G.s.stats.mogs && !G.s.stats.mogTold) { G.s.stats.mogTold = 1; G.ui.toast('Mog battle: talk to Kyle', 'note', 'Mog battles'); }
  }
  update(dt: number) {
    if (!this.on) { this.hint(); this.boom?.update(dt); return; }
    if (!this.live) { for (const s of [this.me, this.it]) this.pose(s, 0); return; }
    if (G.ui.top !== 'mog') { if (G.input.consume('cancel')) this.leave = true; if (this.leave && !this.gone) { this.leave = false; void this.ask(); } }
    if (this.skippable && this.press()) this.fast = true; const d = this.fast ? dt * 9 : dt;
    for (const j of this.jobs.slice()) if (j.f(d)) { this.jobs.splice(this.jobs.indexOf(j), 1); j.ok(); }
    this.ct += d; for (const s of [this.me, this.it]) this.pose(s, d); this.npc.p.setLod(0); this.boom!.update(dt * this.slow); G.crowd.arenaTick(dt);
    const k = damp(6, d); this.fx.mono += (this.want.mono - this.fx.mono) * k; this.fx.punch += (this.want.punch - this.fx.punch) * k; this.key.lerp(this.keyTo, damp(5, dt)); this.shake *= 1 - damp(4.5, dt);
  }
  private async ask() { const i = await G.ui.choose('Walk out of the battle? It counts as a loss.', ['Keep mogging', 'Walk out']); if (i === 1) { this.gone = true; this.mt?.end(); } }
  /** Puts a fighter on the mark, turns the head over the animation and updates the face. */
  private pose(s: Side, dt: number) {
    const P = G.player, z = C.z + s.s * s.gap, y = G.world.T.at(C.x, z), yaw = s.s > 0 ? Math.PI : 0, o = s === this.me ? this.it : this.me;
    if (s === this.me) { P.p.set(C.x, y, z); P.yaw = yaw; } else Object.assign(this.npc, { x: C.x, y, z, yaw }); s.p.root.position.set(C.x, y, z); s.p.root.rotation.set(0, yaw, 0);
    const H = s.p.bones.Head; if (!H.quaternion.equals(s.set)) s.base.copy(H.quaternion); H.quaternion.copy(s.base); s.p.root.updateMatrixWorld(true); s.now.lerp(s.turn, damp(8, dt));
    const up = clamp(Math.atan2(s.c.y - o.c.y, Math.max(.6, s.gap + o.gap)) * .7, -.3, .3); if (s.w > .01) lean(s.p, 'Head', (s.now.x + up) * s.w, s.now.y * s.w, s.now.z * s.w); s.set.copy(H.quaternion); H.updateWorldMatrix(true, true);
    s.f.update(dt); const q = s.f.at('mid', new V()); if (s.c.distanceTo(q) > .4) s.c.copy(q); else s.c.lerp(q, damp(5, dt));
  }

  // ---- camera and light
  private shot(f: (t: number, c: Cam) => void) { this.look = f; this.ct = 0; this.c.roll = 0; }
  camera(_dt: number) {
    const c = this.c, g = G.cam, t = G.t, a = G.set.shake ? this.shake ** 2 : 0, sw = G.set.shake ? .004 : 0; this.look(this.ct, c);
    g.position.copy(c.p); g.position.x += Math.sin(t * 1.1) * sw + Math.sin(t * 39) * a * .1; g.position.y += Math.sin(t * .83 + 2) * sw + Math.sin(t * 47 + 1) * a * .1; g.position.y = Math.max(g.position.y, G.world.T.at(g.position.x, g.position.z) + .12);
    g.up.set(0, 1, 0); g.lookAt(c.l); if (c.roll || a) g.rotateZ(c.roll + Math.sin(t * 31) * a * .05); if (Math.abs(g.fov - c.fov) > .01) { g.fov = c.fov; g.updateProjectionMatrix(); } g.updateMatrixWorld(); this.fx.dof = c.dof; this.fx.focus = c.focus;
    this.st!.begin(); this.draw();
  }
  /** Films the sun as a key light: low, gold and from where the shot needs it. */
  light() { if (!this.on) return; const s = G.world.sky.sun; s.visible = true; s.color.setRGB(1, .72, .42); s.intensity = 5.4; s.position.copy(s.target.position).addScaledVector(this.key.clone().normalize(), 200); G.scene.environmentIntensity = .8; }
  after() { if (this.grab) { const f = this.grab; this.grab = undefined; f(); } }
  /** Close-up with a slow push in. az turns the camera around the face, off moves the face across the frame (share of its width). */
  private close(s: Side, az: number, o: { d?: number; to?: number; sec?: number; fov?: number; y?: number; off?: number; up?: number; roll?: number } = {}) {
    const d0 = o.d ?? 1.25, d1 = o.to ?? d0 * .82, sec = o.sec ?? 4, fov = o.fov ?? 24, a = (s.s > 0 ? Math.PI : 0) + az, sx = Math.sin(a), cx = Math.cos(a);
    this.shot((t, c) => { const d = lerp(d0, d1, 1 - Math.exp(-t / sec * 1.6)), vh = 2 * d * Math.tan(fov * .00872665), off = (o.off ?? 0) * vh * innerWidth / innerHeight; c.l.set(s.c.x - cx * off, s.c.y + (o.up ?? 0) * vh, s.c.z + sx * off); c.p.set(c.l.x + sx * d, s.c.y + (o.y ?? 0), c.l.z + cx * d); c.fov = fov; c.roll = o.roll ?? 0; c.dof = 1; c.focus = d; });
  }
  private eyesOn(s: Side, up: number) { this.shot((t, c) => { const d = .62 - t * .01, e = s.f.at('brow', new V()); c.fov = 22; const y = e.y - .02 + up * 2 * d * Math.tan(c.fov * .00872665); c.p.set(e.x, y, e.z - s.s * d); c.l.set(e.x, y, e.z); c.dof = 1; c.focus = d; }); }
  private cut(v = .25) { G.snd.mogFx('cut'); this.shake = Math.max(this.shake, v); }

  // ---- against another player
  /** A battle with a real person, from the challenge to the last rematch. Both browsers film the same scene. They wait for each other between the parts and swap scores after each round. */
  async online(M: Match, o: Other) {
    const r: Rival = { id: 'pvp', n: M.who.name, tag: 'Online player', look: M.who.look, x: C.x, z: C.z, anim: 'Idle_Loop', skill: [50, 50, 50], hard: 1, aura: 0, hello: [], again: [], talk: 'Ready when you are.', win: 'Better face. Better day.', lose: 'That face was something else.' };
    const n = { p: o.person!, x: C.x, y: 0, z: C.z, yaw: 0, act: '' } as unknown as Npc; this.mt = M; M.onEnd = () => { if (!this.gone) this.oppLeft = true; this.rem(false); }; M.onRematch = () => this.rem(true);
    try { for (; ;) { this.oppLeft = false; if (!await this.battle(r, n)) break; } } finally { M.end(); this.mt = undefined; this.rem = () => { }; }
  }
  /** The score card for a battle against another player. Aura moves a little, and a rematch needs both of them to ask. A card the game closes itself (a race lining up) answers Leave. */
  private resultOnline(won: boolean, R: Score[]) {
    const M = this.mt!, s = G.s, old = s.stats.aura ?? 0, d = won ? 30 : -Math.min(old, 20), L: string[] = []; s.stats.aura = old + d; s.stats[won ? 'mogPvpWon' : 'mogPvpLost'] = (s.stats[won ? 'mogPvpWon' : 'mogPvpLost'] ?? 0) + 1; L.push(d ? `${d < 0 ? '−' : '+'}${Math.abs(d)} aura` : 'No aura left to lose'); if (won && this.oppLeft) L.push(`${this.r.n} left the battle`); this.st!.aura(null); this.st!.caption(''); void G.game.save();
    if (this.gone) return Promise.resolve(false); if (won) this.close(this.me, .4, { d: 1.9, to: 1.6, sec: 8, fov: 28, off: .17, y: -.12 });
    return new Promise<boolean>(ok => {
      let done = false; const fin = (v: boolean, shut = false) => { if (done) return; done = true; this.rem = () => { }; if (!shut) G.ui.dropTop(); if (!v) M.end(); ok(v); }, el = G.ui.modal('mog', () => fin(false, true), { esc: () => fin(false) }), b = h('div', 'mR' + (won ? '' : ' l')), t = h('table'), u = h('ul'), again = h('button', 'btn', 'Rematch'), go = h('button', 'btn alt', 'Leave'); el.style.background = 'linear-gradient(90deg,#05030acc,#05030a00 62%)'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Battle result'); this.rem = fin;
      for (const q of R) { const tr = h('tr'); tr.append(h('th', '', q.n), h('td', '', String(q.y)), h('td', '', String(q.t))); t.append(tr); } for (const q of L) u.append(h('li', '', q));
      b.append(h('h2', '', won ? 'Mogged' : 'Got mogged'), h('p', '', `${rankOf(s.stats.aura)}. ${s.stats.aura} aura.`), t, u); if (!M.closed) b.append(again); b.append(go); again.onclick = () => { M.again(); again.disabled = true; again.textContent = `Waiting for ${this.r.n}…`; }; go.onclick = () => fin(false); el.append(b); (M.closed ? go : again).focus();
    });
  }

  // ---- the battle
  private side(p: Person, s: 1 | -1): Side { return { p, f: new Face(p), s, gap: 4.2, turn: new V(), now: new V(), base: p.bones.Head.quaternion.clone(), set: new THREE.Quaternion(9, 9, 9, 9), w: 1, c: p.bones.Head.getWorldPosition(new V()) }; }
  private get short() { return this.r.n.replace('Professor ', 'Prof. '); } private get first() { return this.mt ? this.r.n : this.r.n.split(' ').at(-2)!; }
  /** One battle from the fade out to the fade in. Resolves to true when the player wants a rematch. */
  private async battle(r: Rival, n: Npc): Promise<boolean> {
    const P = G.player, ui = G.ui, was = { x: P.p.x, z: P.p.z, yaw: P.yaw, cy: P.cy, cp: P.cp, first: P.first, fov: G.cam.fov }, nw = { x: n.x, y: n.y, z: n.z, yaw: n.yaw }; let again = false; await ui.fade(true); const S = this.st ??= new Stage();
    if (!this.boom) { this.boom = new FX(); G.scene.add(this.boom.group); } this.r = r; this.npc = n; this.order = pickRounds(this.mt ? this.mt.seed : Math.floor(Math.random() * 2 ** 31), r.fav); this.bar = .5; this.gone = this.leave = this.fast = false; this.slow = 1; this.lv = { y: 0, t: 0 }; this.want = { mono: 0, punch: .25 }; this.fx = { dof: 0, focus: 1, mono: 0, punch: .25 }; this.keyTo.set(-1, .85, .3); this.key.copy(this.keyTo); this.draw = () => { }; this.shake = 0;
    try {
      P.first = false; P.teleport(C.x, G.world.T.at(C.x, C.z + 4) + .05, C.z + 4.2, Math.PI); P.mode = 'busy'; await ui.wait(() => G.world.ready(C.x, C.z), 8000); n.act = 'spot'; G.crowd.gather(C.x, C.z, 18); n.p.setLod(0); this.me = this.side(P.person, 1); this.it = this.side(n.p, -1); ui.show(false); this.on = true; S.open(true); G.snd.mog(0);
      const R: Score[] = []; await this.intro(); if (this.mt && await this.mt.sync('in') === null) this.oppLeft = true; let end = 0, tie = false, clean = false;
      for (let i = 0; i < 3 && !end && !this.gone && !this.oppLeft; i++) { if (this.mt && await this.mt.sync('s' + i) === null) { this.oppLeft = true; break; } this.rn = i; const ri = this.order[i], s = await this.round(ri); if (this.gone) break; if (this.mt) { const t = await this.mt.sync('r' + i, s.y); if (t === null) { this.oppLeft = true; break; } s.t = t; } R.push(s); await this.reveal(ri, s); if (this.bar >= .999) end = 1; else if (this.bar <= .001) end = -1; }
      if (this.oppLeft && !this.gone) end = 1; else if (!end && !this.gone) { if (Math.abs(this.bar - .5) < .02) { tie = true; end = await this.sudden(); } else end = this.bar > .5 ? 1 : -1; }
      if (end > 0 && !this.gone) clean = await this.finish(!tie && !this.mt); const won = end > 0 && !this.gone; if (!won) await this.fall(this.gone); again = await this.result(won, clean, R);
    } finally {
      await ui.fade(true); G.snd.mog(-1); for (const j of this.jobs.splice(0)) j.ok(); this.on = this.skippable = this.fast = false; this.slow = 1; S.open(false); for (const s of [this.me, this.it]) if (s) { s.f.drop(); s.p.bones.Head.quaternion.copy(s.base); s.p.release(); }
      G.crowd.scatter(); ui.show(true); P.mode = 'foot'; P.person.play('Idle_Loop', 0); P.teleport(was.x, G.world.T.at(was.x, was.z) + .05, was.z, was.yaw); P.cy = was.cy; P.cp = was.cp; P.first = was.first; Object.assign(n, nw); n.p.play(r.anim, 0); G.cam.fov = was.fov; G.cam.updateProjectionMatrix(); if (!again) await ui.fade(false);
    }
    return again;
  }

  private async intro() {
    const S = this.st!, { me, it } = this, r = this.r, gy = G.world.T.at(C.x, C.z); this.skippable = true; S.skippable(true); for (const s of [me, it]) { s.p.play('Idle_Loop', 0); s.gap = 4; s.f.want.hunt = .35; }
    // down from the sky into the ring
    this.shot((t, c) => { const k = 1 - Math.exp(-t * .75), a = -1.15 + t * .13, d = lerp(13, 7.2, k); c.p.set(C.x + Math.sin(a) * d, gy + lerp(15, 1.9, k), C.z + Math.cos(a) * d); c.l.set(C.x, gy + lerp(.2, 1.5, k), C.z); c.fov = lerp(50, 38, k); c.dof = 0; });
    void G.ui.fade(false); await this.run(1.1); S.title('Mog battle', 'Red Square. Golden hour. One face leaves.'); G.snd.mogFx('slam'); await this.run(2.6); S.title('');
    // walking in, filmed from the ground
    for (const s of [me, it]) s.p.play('Walk_Formal_Loop', 0, 1.05); this.cut(); this.shot((t, c) => { c.p.set(C.x - 3.7, gy + .3, C.z + .9 - t * .3); c.l.set(C.x, gy + 1.05, C.z + .1); c.fov = 56; c.dof = .35; c.focus = 4.2; });
    await this.run(2.5, k => { me.gap = it.gap = lerp(3.9, .95, k); }); for (const s of [me, it]) s.p.play('Idle_Loop', .25); G.crowd.cheer(.35); await this.run(.45);
    // the two faces
    this.cut(); this.keyTo.set(-1, .75, .8); it.f.want.hunt = .8; this.close(it, -.5, { d: 1.75, to: 1.15, sec: 2.4, y: -.1, off: -.2 }); S.plate(this.short, r.tag, 'r'); S.caption(r.talk, this.first); G.snd.voice(r.look.shape[0] === 'f' ? 1.3 : .75, r.talk.length); await this.run(2.5);
    this.cut(); this.keyTo.set(-1, .75, -.8); me.f.want.hunt = .8; this.close(me, .5, { d: 1.75, to: 1.15, sec: 2.4, y: -.1, off: .2 }); S.plate(G.s.name, `${rankOf(G.s.stats.aura ?? 0)}. ${G.s.stats.aura ?? 0} aura`, 'l'); S.caption(''); await this.run(2.3); S.plate('');
    // eyes against eyes
    this.cut(.1); this.eyesOn(it, 0); await this.run(.45);
    if (!this.gone) { await new Promise<void>(ok => { this.grab = () => { S.eyes(G.r.domElement); ok(); }; }); this.eyesOn(me, .25); G.snd.mogFx('heart'); await this.run(.8); G.snd.mogFx('heart'); await this.run(.8); S.eyes(null); }
    this.skippable = this.fast = false; S.skippable(false); S.aura(.5, G.s.name, this.short);
  }

  /** Title card with the controls of a round. */
  private async call(i: number) {
    const S = this.st!, L = G.input.label.bind(G.input); this.skippable = true; S.hint(ROUNDS[i].how.replace('{k}', L('jump')).replace('{a}', L('left')).replace('{d}', L('right'))); S.title(ROUNDS[i].n, `Round ${this.rn + 1}`, 'small'); G.snd.mogFx('slam'); await this.run(1.9); this.skippable = this.fast = false; S.title('');
  }
  private async round(i: number): Promise<Score> {
    const S = this.st!, T = this.mt ? 0 : clamp((this.r.skill[i] ?? this.r.skill.reduce((a, b) => a + b, 0) / 3) + rnd(-8, 8), 5, 99); G.snd.mog(1); this.lv = { y: 0, t: 0 }; for (const s of [this.me, this.it]) { s.gap = .95; s.turn.set(0, 0, 0); s.f.want = { chad: 0, hunt: .5, npc: 0, smirk: 0, blink: 0 }; }
    await [this.jaw, this.eyes, this.angle, this.poseOff, this.flex, this.stare, this.outfit, this.entrance][i].call(this, T); this.draw = () => { }; S.hint(''); for (const s of [this.me, this.it]) s.f.want.blink = 0; return { n: ROUNDS[i].n, y: Math.round(clamp(this.lv.y, 0, 100)), t: Math.round(T) };
  }
  /** Round 1. Hold to lift the tongue, let go to drop it, and keep it inside a moving band. */
  private async jaw(T: number) {
    const S = this.st!, { me, it } = this, hd = this.r.hard, hw = .135 / Math.sqrt(hd), D = 8.5; let m = .25, v = 0, sum = 0, hot = 0, el = 0, z = .5; this.keyTo.set(-1, .8, -.55); this.close(me, .62, { d: 1.35, to: 1.0, sec: 9, off: -.1, y: -.07 });
    this.draw = () => { S.gauge(m, z, hw, hot); S.scores(this.lv.y, this.lv.t); S.timer(el / D); if (hot > .3) S.scan(me.f, 0, hot, YOU, this.lv.y); }; await this.call(0);
    await this.run(D, (k, dt, t) => {
      el = t; z = .5 + .3 * Math.sin(t * .95 * hd) + .1 * Math.sin(t * 2.3 * hd); v += ((G.input.raw('jump') || G.input.raw('use') ? 2.5 : -2.3) - v * 1.5) * dt; m += v * dt; if (m < 0 || m > 1) { m = clamp(m, 0, 1); v *= -.2; }
      const q = Math.abs(m - z); sum += (q < hw ? 1 : Math.max(0, 1 - (q - hw) / .13)) * dt; hot += ((q < hw ? 1 : 0) - hot) * damp(7, dt); this.lv.y = Math.min(100, sum / D * 108); this.lv.t = T * k; me.f.want.chad = .1 + hot * 1.15; me.turn.x = -.07 * hot; it.f.want.chad = T / 100;
    });
  }
  /** Round 2. Rings close on the beat. A clean press holds the stare; a miss is a blink. */
  private async eyes(T: number) {
    const S = this.st!, { me, it } = this, hd = this.r.hard, L = hd < .9 ? [3, 5, 7, 9, 11, 12, 13, 15] : hd < 1.1 ? [3, 5, 6, 7, 9, 10, 11, 13, 14, 15] : [3, 4, 5, 7, 8, 8.5, 9, 11, 12, 12.5, 13, 14, 15], D = 17 * BEAT, lead = .95, win = .2; let i = 0, sum = 0, hit = 0, flash = 0, el = 0;
    const gy = () => (me.c.y + it.c.y) / 2 + .015; this.keyTo.set(-1, .75, 0); this.shot((t, c) => { const d = lerp(2.1, 1.6, 1 - Math.exp(-t * .22)); c.p.set(C.x - d, gy() - .02, C.z); c.l.set(C.x, gy(), C.z); c.fov = 24; c.dof = 1; c.focus = d; }); me.gap = it.gap = .45; for (const s of [me, it]) s.f.want.hunt = 1; await this.call(1); const t0 = G.snd.toBeat(), at = (j: number) => t0 + L[j] * BEAT;
    this.draw = () => { const x = S.w / 2, y = S.h * .47; S.ring(0, x, y, flash > 0 ? hit : 0); for (let j = i; j < L.length; j++) { const k = (at(j) - el) / lead; if (k < 1 && k > 0) S.ring(k, x, y); } S.scores(this.lv.y, this.lv.t); S.timer(el / (D + t0)); };
    const blink = (s: Side, d: number) => { s.f.want.blink = 1; void this.run(d).then(() => { s.f.want.blink = 0; }); }, mark = (q: number) => { sum += q; i++; flash = .28; hit = q > 0 ? 1 : -1; if (q > 0) { G.snd.mogFx(q > .9 ? 'hit' : 'ok'); this.shake = Math.max(this.shake, q * .22); } else { G.snd.mogFx('miss'); blink(me, .17); } };
    await this.run(D + t0, (k, dt, t) => {
      el = t; flash -= dt; const p = this.press(); if (i < L.length) { const e = t - at(i), a = Math.abs(e); if (p && a < win) mark(a < .065 ? 1 : a < .12 ? .8 : .5); else if (p && e > -.5 || e > win) mark(0); }
      this.lv.y = sum / L.length * 100; this.lv.t = T * k; if (Math.random() < dt * (1 - T / 100) * .7) blink(it, .15);
    });
  }
  /** Round 3. Turn the head into a light that keeps moving. */
  private async angle(T: number) {
    const S = this.st!, { me } = this, hd = this.r.hard, D = 9.5, sg = .15 / Math.sqrt(hd); let a = 0, v = 0, tg = .5, to = .5, next = 2.4 / hd, sum = 0, hot = 0, el = 0;
    const aim = () => this.keyTo.set(Math.sin(Math.PI - tg * 1.15), .62, Math.cos(Math.PI - tg * 1.15)); aim(); this.close(me, 0, { d: 1.3, to: 1.05, sec: 9, y: -.03, up: -.1 }); me.f.want.chad = .5;
    this.draw = () => { S.arc(a, tg, sg * 1.1, hot); S.scores(this.lv.y, this.lv.t); S.timer(el / D); if (hot > .45) S.scan(me.f, 2, (hot - .4) * 1.7, YOU, this.lv.y); }; await this.call(2);
    await this.run(D, (k, dt, t) => {
      el = t; if (t > next) { next += 2.3 / hd; let q = to; while (Math.abs(q - to) < .5) q = rnd(-.92, .92); to = q; } tg += (to - tg) * damp(4.5, dt); aim();
      const I = G.input, x = clamp((I.raw('right') ? 1 : 0) - (I.raw('left') ? 1 : 0) + I.pad.x, -1, 1); v += (x * 9 - v * 5.2) * dt; a += v * dt; if (Math.abs(a) > 1) { a = clamp(a, -1, 1); v = 0; }
      const s = gauss(a - tg, sg); sum += Math.min(1, s * 1.25) * dt; hot += (s - hot) * damp(9, dt); me.turn.set(-.05 * hot, -a * .62, 0); me.f.want.hunt = .4 + .6 * hot; me.f.want.smirk = hot > .8 ? .8 : 0; this.lv.y = Math.min(100, sum / D * 128); this.lv.t = T * k;
    });
  }


  /** Edge-triggered left, right and jump for the new rounds. */
  private keys = { left: false, right: false, jump: false };
  private tap() { const I = G.input, o: Record<string, boolean> = {}; for (const k of ['left', 'right', 'jump'] as const) { const d = I.raw(k) || (k === 'jump' && I.raw('use')); o[k] = d && !this.keys[k]; this.keys[k] = d; } return o as { left: boolean; right: boolean; jump: boolean }; }
  /** Round: pose-off. Cues fall on the beat; hit the matching key and strike the pose. */
  private async poseOff(T: number) {
    const S = this.st!, { me, it } = this, hd = this.r.hard, n = hd < 1 ? 7 : hd < 1.3 ? 9 : 11, gap = 1.25 / Math.sqrt(hd), D = 1.6 + n * gap, Q = Array.from({ length: n }, () => pick(['left', 'right', 'jump'] as const)), AR = { left: '\u2190', right: '\u2192', jump: '\u2191' }, CL = ['Dance_Wave', 'Dance_Lasso', 'Dance_Robot', 'Dance_Kick', 'Dance_Sway']; let i = 0, sum = 0, el = 0, flash = 0, ok = 0;
    this.keyTo.set(-1, .8, -.4); this.close(me, .4, { d: 2.6, to: 2.2, sec: 9, y: -.3 }); this.tap();
    this.draw = () => { for (let j = i; j < Math.min(n, i + 4); j++) { const k = (1.6 + j * gap - el) / gap; S.text(AR[Q[j]], S.w / 2 + k * S.w * .12, S.h * .3, j === i ? 120 : 70, j === i ? '#e8c547' : 'rgba(255,255,255,.55)'); } if (flash > 0) S.text(ok ? 'POSE!' : 'MISS', S.w / 2, S.h * .45, 60, ok ? '#7dffa0' : '#ff7a7a'); S.scores(this.lv.y, this.lv.t); S.timer(el / D); };
    await this.call(3);
    await this.run(D, (k, dt, t) => {
      el = t; flash -= dt; const p = this.tap(), due = 1.6 + i * gap, any = p.left || p.right || p.jump;
      if (i < n && (any && t > due - gap * .5 || t > due + gap * .5)) { const hit = any && p[Q[i]] && Math.abs(t - due) < gap * .45; ok = hit ? 1 : 0; flash = .35; if (hit) { sum++; me.p.once(pick(CL), undefined, 1.3); G.snd.mogFx(Math.abs(t - due) < gap * .15 ? 'hit' : 'ok'); } else G.snd.mogFx('miss'); i++; }
      if (Math.random() < dt * .7 * (T / 100)) it.p.once(pick(CL), undefined, 1.2); this.lv.y = sum / n * 100; this.lv.t = T * k;
    });
  }
  /** Round: rhythm flex. Left and right flexes on the beat; the ring says which. */
  private async flex(T: number) {
    const S = this.st!, { me } = this, hd = this.r.hard, L = hd < 1 ? [2, 3, 4, 6, 7, 8, 10, 11, 12, 14] : [2, 3, 3.5, 4, 6, 6.5, 7, 8, 10, 10.5, 11, 12, 13, 14], side = L.map((_, j) => (j + (hd > 1.2 ? (j >> 1) : 0)) % 2 ? 'right' : 'left') as ('left' | 'right')[], D = 16 * BEAT, lead = .9, win = .2, at = (j: number) => .8 + L[j] * BEAT; let i = 0, sum = 0, el = 0;
    this.keyTo.set(-1, .8, .2); this.close(me, .2, { d: 2.2, to: 1.9, sec: 8, y: -.2 }); this.tap();
    this.draw = () => { for (let j = i; j < L.length; j++) { const k = (at(j) - el) / lead; if (k < 1 && k > 0) { const x = S.w / 2 + (side[j] === 'left' ? -1 : 1) * S.w * .12; S.ring(k, x, S.h * .45); if (j === i) S.text(side[j] === 'left' ? '\u2190' : '\u2192', x, S.h * .45 + 18, 46, '#e8c547'); } } S.scores(this.lv.y, this.lv.t); S.timer(el / D); };
    await this.call(4);
    await this.run(D + .8, (k, dt, t) => {
      el = t; const p = this.tap(); if (i < L.length) { const e = t - at(i), a = Math.abs(e), pr = p.left || p.right; if (pr && a < win && p[side[i]]) { sum += a < .07 ? 1 : .7; me.p.once('Hit_Chest', undefined, 1.4); G.snd.mogFx(a < .07 ? 'hit' : 'ok'); i++; } else if (pr && e > -.45 || e > win) { G.snd.mogFx('miss'); i++; } }
      this.lv.y = sum / L.length * 100; this.lv.t = T * k;
    });
  }
  /** Round: staring contest. Hold the key to keep your eyes open; an itch now and then needs a tap of the arrow it names without letting go. */
  private async stare(T: number) {
    const S = this.st!, { me, it } = this, hd = this.r.hard, D = 10; let sum = 0, el = 0, itch: { k: 'left' | 'right'; until: number } | null = null, next = 2, bonus = 0, n = 0;
    this.keyTo.set(-1, .75, 0); this.close(me, .1, { d: 1.2, to: 1, sec: 10, y: -.05 }); this.tap();
    this.draw = () => { S.text(this.keys.jump ? 'EYES OPEN' : 'BLINKING', S.w / 2, S.h * .8, 30, this.keys.jump ? '#7dffa0' : '#ff7a7a'); if (itch) S.text(`ITCH! ${itch.k === 'left' ? '\u2190' : '\u2192'}`, S.w / 2, S.h * .32, 64, '#ff9a5a'); S.scores(this.lv.y, this.lv.t); S.timer(el / D); };
    await this.call(5);
    await this.run(D, (k, dt, t) => {
      el = t; const p = this.tap(), open = this.keys.jump; if (open) sum += dt; me.f.want.blink = open ? 0 : 1; me.f.want.hunt = open ? 1 : .3;
      if (!itch && t > next) { itch = { k: pick(['left', 'right'] as const), until: t + 1.1 / Math.sqrt(hd) }; n++; } if (itch) { if (p[itch.k] && open) { bonus++; itch = null; next = t + rnd(1.2, 2.4); G.snd.mogFx('ok'); } else if (t > itch.until || p.left || p.right) { itch = null; next = t + rnd(1.2, 2.4); G.snd.mogFx('miss'); } }
      if (Math.random() < dt * (1 - T / 100) * .8) { it.f.want.blink = 1; void this.run(.15).then(() => { it.f.want.blink = 0; }); } this.lv.y = Math.min(100, (sum / D) * 75 + (n ? bonus / n : 1) * 25); this.lv.t = T * k;
    });
  }
  /** Round: outfit showdown. Three quick picks; the crowd shouts what it wants. */
  private async outfit(T: number) {
    const S = this.st!, { me } = this, hd = this.r.hard, SETS: [string, string, string, string][] = [['Cargo shorts', 'Linen trousers', 'bold', 'clean'], ['Neon windbreaker', 'Beige cardigan', 'bold', 'clean'], ['Thrifted 70s blazer', 'Brand new hoodie', 'retro', 'clean'], ['Gold chain', 'Grandpa sweater', 'bold', 'retro'], ['White sneakers', 'Platform boots', 'clean', 'retro'], ['Leopard coat', 'Plain tee', 'bold', 'clean']], ASK: Record<string, string> = { clean: 'Keep it clean!', bold: 'Go loud!', retro: 'Old school!' }, per = 3.2 / Math.sqrt(hd), D = per * 3 + .4;
    const picks = [...SETS].sort(() => Math.random() - .5).slice(0, 3).map(q => ({ a: q[0], b: q[1], want: Math.random() < .5 ? q[2] : q[3], ok: '' as 'left' | 'right' | '' })); for (const q of picks) q.ok = SETS.find(z => z[0] === q.a)![2] === q.want ? 'left' : 'right'; let i = 0, sum = 0, el = 0, t0 = .4, said = '';
    this.keyTo.set(-1, .85, .3); this.close(me, .5, { d: 3, to: 2.6, sec: 10, y: -.4 }); this.tap();
    this.draw = () => { if (i < 3) { const q = picks[i]; S.text(ASK[q.want], S.w / 2, S.h * .22, 40, '#e8c547'); S.text(`\u2190 ${q.a}`, S.w * .3, S.h * .42, 30); S.text(`${q.b} \u2192`, S.w * .7, S.h * .42, 30); S.timer((el - t0) / per); } if (said) S.text(said, S.w / 2, S.h * .55, 34, '#7dffa0'); S.scores(this.lv.y, this.lv.t); };
    await this.call(6);
    await this.run(D, (k, dt, t) => {
      el = t; const p = this.tap(); if (i >= 3) return; const q = picks[i];
      if (p.left || p.right || t - t0 > per) { const ok = q.ok !== '' && p[q.ok]; sum += ok ? 1 : 0; said = ok ? pick(['The crowd gasps.', 'Somebody faints.', 'A pigeon nods.']) : pick(['Polite clapping.', 'A cough.', 'Someone checks their phone.']); me.p.once(ok ? 'Dance_Sway' : 'Idle_No_Loop', undefined, 1.2); G.snd.mogFx(ok ? 'hit' : 'miss'); i++; t0 = t; }
      this.lv.y = sum / 3 * 100; this.lv.t = T * k;
    });
  }
  /** Round: walk-up entrance. Five strides; press as the needle crosses the gold for each one. */
  private async entrance(T: number) {
    const S = this.st!, { me } = this, hd = this.r.hard, hw = .11 / Math.sqrt(hd), D = 9; let step = 0, sum = 0, el = 0, m = 0, dir = 1, z = rnd(.3, .7), hot = 0;
    this.keyTo.set(-1, .8, -.3); this.close(me, .3, { d: 3.2, to: 2.4, sec: 9, y: -.5 }); this.tap(); me.gap = 1.6;
    this.draw = () => { S.gauge(m, z, hw, hot, ['swagger', 'shuffle']); S.text(`Stride ${Math.min(5, step + 1)} of 5`, S.w / 2, S.h * .25, 34); S.scores(this.lv.y, this.lv.t); S.timer(el / D); };
    await this.call(7);
    await this.run(D, (k, dt, t) => {
      el = t; m += dir * dt * 1.1 * hd; if (m > 1 || m < 0) { dir = -dir; m = clamp(m, 0, 1); } hot *= Math.exp(-dt * 4); const p = this.tap();
      if (step < 5 && p.jump) { const q = Math.abs(m - z), s = q < hw ? 1 : Math.max(0, 1 - (q - hw) / .15); sum += s; hot = s; me.gap = Math.max(.95, me.gap - .13); me.p.once(s > .6 ? 'Walk_Formal_Loop' : 'Idle_No_Loop', undefined, 1.3); G.snd.mogFx(s > .9 ? 'hit' : s > .3 ? 'ok' : 'miss'); step++; z = rnd(.2, .8); }
      this.lv.y = sum / 5 * 100; this.lv.t = T * k;
    });
  }

  /** Both faces with their measurements, the numbers, and the pull on the aura bar. */
  private async reveal(i: number, s: Score) {
    const S = this.st!, { me, it } = this, won = s.y >= s.t, o = { n: s.n, y: s.y, t: s.t, a: G.s.name, b: this.first, say: pick(won ? ROUNDS[i].good : ROUNDS[i].bad), k: 0 }, az = [.75, .12, 0, .3, .3, .12, .5, .4][i] ?? .3; this.skippable = true; S.skippable(true); G.snd.mog(0); let q = 0;
    for (const [a, v, c] of [[it, s.t, THEM], [me, s.y, YOU]] as const) {
      a.gap = .95; a.turn.set(0, 0, 0); a.f.want = { chad: i ? .35 : v / 80, hunt: i === 1 ? v / 80 : .5, npc: v < 40 ? .6 : 0, smirk: 0, blink: 0 }; this.cut(); this.keyTo.set(-1, .75, -a.s * .9); this.close(a, a.s * az, { d: 1.1, to: .92, sec: 2 }); q = 0; this.draw = () => S.scan(a.f, i, q * 1.6, c, v);
      S.plate(String(v), a === me ? G.s.name : this.short, a === me ? 'l' : 'r'); await this.run(1.35, k => { q = k; });
    }
    S.plate(''); this.draw = () => { }; this.cut(); const gy = G.world.T.at(C.x, C.z); this.keyTo.set(-1, .8, .1); this.shot((t, c) => { const a = -1.57 + (won ? 1 : -1) * (.2 + t * .1); c.p.set(C.x + Math.sin(a) * 2.9, gy + 1.45, C.z + Math.cos(a) * 2.9); c.l.set(C.x, gy + 1.5, C.z); c.fov = 36; c.dof = .9; c.focus = 2.9; });
    await this.run(.8, k => { o.k = k >= 1 ? 1 : ease(k); S.card(o); }); G.snd.mogFx(won ? 'hit' : 'miss'); this.shake = .4; this.bar = clamp(this.bar + (s.y - s.t) / 100 * .6, 0, 1); S.aura(this.bar);
    const L = won ? it : me, W = won ? me : it; L.p.once('Hit_Chest', undefined, .9); L.f.want.npc = .7; W.f.want.smirk = 1; G.crowd.cheer(won ? .6 : .3); await this.run(1.9); S.card(null); this.skippable = this.fast = false; S.skippable(false);
  }
  /** One ring, one press, for the finisher and for ties. Resolves to how far off the press was in seconds, or 9. */
  private async drop(text: string, sub: string) {
    const S = this.st!, D = 8 * BEAT; let el = 0, r = 9; S.title(text, sub, 'small low'); G.snd.mog(0); for (let i = 0; i < 4; i++) G.snd.mogFx('heart', i * 2 * BEAT); this.draw = () => { const k = (D - el) / 1.5; S.ring(k < 1 ? k : 0, S.w / 2, S.h * .44); };
    await this.until(dt => { if (this.gone) return true; el += dt; if (this.press() && el > D - 1) { r = Math.abs(el - D); return true; } return el > D + .22; }); this.draw = () => { }; S.title(''); return r;
  }
  private async sudden() {
    const S = this.st!, { me, it } = this, gy = (me.c.y + it.c.y) / 2; this.want = { mono: 1, punch: .9 }; S.title('Dead even', 'Sudden death. One ring.', 'small'); G.snd.mogFx('slam'); this.cut(); this.shot((t, c) => { c.p.set(C.x - 2.1 + t * .05, gy, C.z); c.l.set(C.x, gy, C.z); c.fov = 26; c.dof = 1; c.focus = 2.1; }); me.gap = it.gap = .52; await this.run(1.7);
    if (this.mt) { const M = this.mt; if (await M.sync('sd') === null) { this.oppLeft = true; return 1; } const mine = Math.round(Math.min(await this.drop('Do not blink', `${G.input.label('jump')} when the ring closes`), 9) * 1000), theirs = await M.sync('dr', mine); if (theirs === null) { this.oppLeft = true; return 1; } return mine < theirs || mine === theirs && M.slot === 0 ? 1 : -1; }
    return await this.drop('Do not blink', `${G.input.label('jump')} when the ring closes`) < .13 ? 1 : -1;
  }

  /** The player wins. With a prompt, a clean press on the drop pays extra aura. */
  private async finish(prompt: boolean) {
    const S = this.st!, { me, it } = this, gy = G.world.T.at(C.x, C.z); let clean = !prompt; me.gap = it.gap = .95; for (const s of [me, it]) s.f.want = { chad: .5, hunt: 1, npc: 0, smirk: 0, blink: 0 }; it.f.want.npc = .4;
    if (prompt) { this.want = { mono: 1, punch: .9 }; this.slow = .35; this.cut(); this.keyTo.set(-1, .6, -.7); this.close(me, .28, { d: 1.6, to: .85, sec: 3.4, y: -.06 }); clean = await this.drop('Finish it', `${G.input.label('jump')} on the drop`) < .13; if (this.gone) return false; }
    // the drop
    G.snd.mog(2); G.snd.mogFx('drop'); S.flash('#fff4d8', .95, 520); this.want = { mono: 0, punch: .45 }; this.fx.mono = 0; this.shake = 1; me.f.want = { chad: 1.35, hunt: 1.1, npc: 0, smirk: 0, blink: 0 }; me.turn.set(-.06, 0, 0); this.slow = .04; this.keyTo.set(-1, .55, -.8); this.key.copy(this.keyTo); this.close(me, .16, { d: .95, to: .78, sec: .8, fov: 27, y: -.05, roll: -.05 }); await this.run(.42);
    this.slow = .5; this.boom!.impact(C.x, gy, C.z + me.gap, true); it.f.want = { chad: 0, hunt: 0, npc: 1.3, smirk: 0, blink: 0 }; it.w = 0; G.crowd.cheer(1); it.p.once('Death01', undefined, 1.05, true); this.shot((t, c) => { c.p.set(C.x - 2.6 + t * .25, gy + .38, C.z + 2.3 - t * .2); c.l.set(C.x, gy + 1.0 - Math.min(.25, t * .12), C.z - .9); c.fov = 46; c.dof = .5; c.focus = 3.8; c.roll = .05; });
    await this.run(.5); S.title('Mogged', this.r.n, 'win'); G.snd.mogFx('slam'); this.shake = .7; await this.run(1.7, k => { this.slow = lerp(.5, 1, k); it.gap = lerp(.95, 1.5, ease(k)); }); S.title(''); S.caption(this.r.lose, this.first); G.snd.voice(this.r.look.shape[0] === 'f' ? 1.25 : .7, this.r.lose.length);
    // hero shot against the low sun
    S.aura(1); this.cut(.15); me.f.want.smirk = 1; me.f.want.chad = 1; me.p.play('Idle_FoldArms_Loop', .3); this.keyTo.set(-1, .5, -.35); this.shot((t, c) => { const a = Math.PI + .75 - t * .16; c.p.set(C.x + Math.sin(a) * 2.5, gy + .55 + t * .04, C.z + .95 + Math.cos(a) * 2.5); c.l.set(C.x, gy + 1.22, C.z + .95); c.fov = 40; c.dof = .8; c.focus = 2.5; });
    let pt = 0; await this.run(3, (_k, dt) => { pt -= dt; if (pt < 0) { pt = .35; this.boom!.puff(C.x, gy + .1, C.z + .95, 5, 1.2, .5, 1.2, 1.4, .5); } }); S.caption(''); return clean;
  }
  /** The player loses, or walked out. */
  private async fall(quit: boolean) {
    const S = this.st!, { me, it } = this, gy = G.world.T.at(C.x, C.z); this.gone = this.skippable = this.fast = false; this.draw = () => { }; S.title(''); S.hint(''); S.card(null); S.plate(''); S.eyes(null); S.skippable(false); me.gap = it.gap = .95; me.turn.set(0, 0, 0); this.want = { mono: 1, punch: .8 }; it.f.want = { chad: 1.2, hunt: 1, npc: 0, smirk: 0, blink: 0 }; me.f.want = { chad: 0, hunt: 0, npc: .8, smirk: 0, blink: 0 };
    this.slow = .35; this.cut(); this.keyTo.set(-1, .6, .7); this.close(it, -.24, { d: 1.5, to: .8, sec: 2.6, y: -.08 }); for (let i = 0; i < 3; i++) G.snd.mogFx('heart', i * .75); S.caption(quit ? 'Leaving? With that face?' : this.r.win, this.first); await this.run(2.5);
    S.caption(''); G.snd.mogFx('drop'); G.snd.mog(-1); S.flash('#fff', .9, 480); this.shake = 1; me.f.want.npc = 1.4; me.w = 0; this.slow = .5; me.p.once('Death01', undefined, 1.05, true); this.boom!.impact(C.x, gy, C.z - it.gap, true); G.crowd.cheer(.5); this.shot((t, c) => { c.p.set(C.x - 2.7 + t * .2, gy + .36, C.z - 2.2 + t * .2); c.l.set(C.x, gy + .95 - Math.min(.3, t * .12), C.z + .95); c.fov = 46; c.dof = .5; c.focus = 3.8; c.roll = -.05; });
    await this.run(.55); S.title('You got mogged', `by ${this.r.n}`, 'lose'); G.snd.mogFx('slam'); this.shake = .7; S.aura(0); await this.run(2.2, k => { this.slow = lerp(.5, 1, k); me.gap = lerp(.95, 1.5, ease(k)); }); S.title('');
    it.f.want.smirk = 1; it.p.play('Idle_FoldArms_Loop', .3); this.cut(.1); this.shot((t, c) => { const k = 1 - Math.exp(-t * .5); c.p.set(C.x - 1.5, gy + lerp(4.4, 5.6, k), C.z + 2.9); c.l.set(C.x - .6, gy + .1, C.z + 1.6); c.fov = 44; c.dof = 0; }); await this.run(2.2);
  }

  /** Pays out and shows the score card. Resolves to true for a rematch. A card the game closes itself (a race lining up) answers Leave, so the battle still ends and puts the player back. */
  private async result(won: boolean, clean: boolean, R: Score[]) {
    if (this.mt) return this.resultOnline(won, R);
    const s = G.s, r = this.r, first = won && !this.wins(r), old = s.stats.aura ?? 0, L: string[] = [], d = won ? Math.round(r.aura * (first ? 1 : .35) * (clean ? 1.5 : 1)) : -Math.min(old, 25); s.stats.aura = old + d; L.push(d ? `${d < 0 ? '−' : '+'}${Math.abs(d)} aura${won && clean ? ' (clean finish)' : ''}` : 'No aura left to lose');
    if (won) {
      s.stats.mogs = (s.stats.mogs ?? 0) + 1; s.stats[r.id] = this.wins(r) + 1; const f = G.econ.reward('mogWin', r.id, `Mogged ${r.n}`), nx = RIVALS[RIVALS.indexOf(r) + 1]; L.push(`+$${f.money} and ${f.xp} XP`); if (first) L.push(nx ? `${nx.n} will now face you` : 'Nobody left in Red Square to mog');
      this.close(this.me, .4, { d: 1.9, to: 1.6, sec: 8, fov: 28, off: .17, y: -.12 });
    } else { s.stats.mogLost = (s.stats.mogLost ?? 0) + 1; const f = G.econ.reward('mogLoss', r.id); L.push('Your mood took it personally' + (f.xp ? ` (+${f.xp} XP for trying)` : '')); }
    this.st!.aura(null); this.st!.caption(''); void G.game.save();
    return new Promise<boolean>(ok => {
      const fin = (v: boolean) => { ok(v); G.ui.dropTop(); }, el = G.ui.modal('mog', () => ok(false), { esc: () => fin(false) }), b = h('div', 'mR' + (won ? '' : ' l')), t = h('table'), u = h('ul'), again = h('button', 'btn', won ? 'Mog again' : 'Rematch'), go = h('button', 'btn alt', 'Leave'); el.style.background = 'linear-gradient(90deg,#05030acc,#05030a00 62%)'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Battle result');
      for (const q of R) { const tr = h('tr'); tr.append(h('th', '', q.n), h('td', '', String(q.y)), h('td', '', String(q.t))); t.append(tr); } for (const q of L) u.append(h('li', '', q)); b.append(h('h2', '', won ? 'Mogged' : 'Got mogged'), h('p', '', `${rankOf(s.stats.aura)}. ${s.stats.aura} aura.`), t, u, again, go); again.onclick = () => fin(true); go.onclick = () => fin(false); el.append(b); (won ? go : again).focus();
    });
  }
}
