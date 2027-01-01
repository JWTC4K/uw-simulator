/** Rainier Erupts: the mountain blows up, Siddarth shares his powers, and everyone who joined flies around campus burning lava rocks out of the sky. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Kit, KM } from '../world/kit';
import { btn } from '../ui/dom';
import type { Person } from '../npc/chars';
import { INTRO_MS, LIVES, NEED, NEED_BOSS, RANGE, SCOPE, TARGETS, tough, type RainierState, type Rock } from '../../server/mission.js';
import type { Prompt } from '../game/game';
import { bang, div, ease, part, type Dust, type Pins, type Stage } from './kit';
import { PEAK, Plume, drop } from './plume';
import { Rocks, type Flying } from './rocks';
import type { SideMissions } from './missions';

const V = THREE.Vector3, UP = new V(0, 1, 0);
/** From the viewfinder to the mountain, along the ground, and to the left of that. */
const D = new V(PEAK.x - SCOPE.x, 0, PEAK.z - SCOPE.z).normalize(), L = new V(D.z, 0, -D.x), YAW = Math.atan2(D.x, D.z), INTRO = INTRO_MS / 1000;
/** Where the team hangs in the air after the last rock. */
export const HOVER = 5;
const SKY = new V(-150, 112, 420);

/** Two beams from somebody's eyes, with the light they make where they hit. */
class Beam {
  private g = new THREE.Group(); private b: THREE.Mesh[] = []; private s: THREE.Sprite; private static geo = new THREE.CylinderGeometry(1, .4, 1, 8, 1, true).translate(0, .5, 0);
  constructor(tex: THREE.Texture) { for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(Beam.geo, new THREE.MeshBasicMaterial({ color: i < 2 ? new THREE.Color(7, 2.2, 1) : new THREE.Color(1.6, .12, .03), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: i < 2 ? 1 : .55 })); m.frustumCulled = false; m.renderOrder = 5; this.b.push(m); this.g.add(m); } this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(5, 1.6, .4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.g.add(this.s); this.g.visible = false; G.scene.add(this.g); }
  show(e: THREE.Vector3[], to: THREE.Vector3, hit: boolean) { this.g.visible = true; const d = new V(); this.b.forEach((m, i) => { const a = e[i % 2]; d.copy(to).sub(a); const l = d.length() || 1, w = (i < 2 ? .035 : .12) * (.8 + Math.random() * .4) * (1 + l * .004); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); m.scale.set(w, l, w); }); this.s.position.copy(to); this.s.scale.setScalar((hit ? 9 : 4) * (.8 + Math.random() * .5)); }
  hide() { this.g.visible = false; }
  free() { G.scene.remove(this.g); }
}

export class Rainier {
  /** 0 to 1: how red the sky is. */ red = 0; plume!: Plume; rocks: Rocks; flying = false; vel = new V(); private scope = new THREE.Group(); private at = new V(); private mark = bang(); private tex: THREE.Texture; private beams = new Map<string, { b: Beam; to: THREE.Vector3 | null; t: number; hit: boolean }>(); private eyes: THREE.Sprite[] = [];
  private hud = div('ttn'); private stat = div('ttnstat'); private lm: { e: HTMLElement; n: number }[] = []; private boss = div('ttngas'); private tip = div('ttntip'); private mask = div('scopev'); private cross = div('mcross'); private over = div('ttnover'); private tipT = 0; private cfov = 62;
  private zapT = 0; private acc = new Map<number, number>(); private sendT = 0; private laserT = 0; private firing = false; private heard = new Set<number>(); private last = new V(); private safe = new V(); private first = false; private shake = 0; private dead = false; /** The lost eruption whose choice the player has made, so its scene does not ask again while they leave. */ private chose = 0; private no = -1; private paid = 0; private hit = 0; private bossSaid = 0;
  constructor(private M: SideMissions, private st: Stage, private smoke: Dust, private fire: Dust, private pins: Pins) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); this.tex = new THREE.CanvasTexture(c);
    for (let i = 0; i < 2; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color: new THREE.Color(6, .7, .15), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; G.scene.add(s); this.eyes.push(s); }
    const row = div('lmk'); for (const t of TARGETS) { const e = div(''), p = div('pips'); for (let i = 0; i < LIVES; i++) p.append(document.createElement('i')); e.append(div('', t.n), p); row.append(e); this.lm.push({ e, n: -1 }); } this.boss.append(document.createElement('i')); this.hud.append(div('ttnobj', 'Protect UW'), row, this.stat, this.boss); const ui = document.querySelector('#ui')!; ui.append(this.hud, this.tip, this.cross, this.over); ui.prepend(this.mask); for (const e of [this.hud, this.tip, this.mask, this.cross, this.over]) e.hidden = true;
    this.rocks = new Rocks(smoke, fire); this.rocks.onBreak = (r, p) => this.broke(r, p); this.rocks.onLand = (r, p) => this.landed(r, p);
  }
  init() {
    const T = G.world.T, y = T.at(SCOPE.x, SCOPE.z); this.at.set(SCOPE.x, y, SCOPE.z); this.plume = new Plume();
    // a coin viewfinder like the ones on lookouts
    const k = new Kit(), m = { c: '#4b2e83', g: .4, m: .35 }, s = { c: '#aab0b6', g: .28, m: .85 }; k.cyl(.26, .3, .06, { p: [0, .03, 0], c: '#8d8a84', g: .9 }, 22); k.cyl(.065, .1, 1.02, { p: [0, .56, 0], ...m }, 18); k.cyl(.11, .075, .1, { p: [0, 1.1, 0], ...s }, 18); k.tor(.2, .018, { p: [0, 1.36, 0], r: [0, Math.PI / 2, 0], ...s }, Math.PI); k.rbox(.34, .3, .34, .11, { p: [0, 1.38, 0], ...s }); k.rbox(.3, .2, .16, .07, { p: [0, 1.38, .2], ...s }); for (const e of [-1, 1]) { k.cyl(.07, .062, .16, { p: [e * .08, 1.39, .33], r: [Math.PI / 2, 0, 0], ...s }, 16); k.cyl(.055, .055, .02, { p: [e * .08, 1.39, .405], r: [Math.PI / 2, 0, 0], c: '#10151c', g: .08, m: .4 }, 16); k.cyl(.035, .03, .1, { p: [e * .045, 1.4, -.2], r: [Math.PI / 2, 0, 0], c: '#1c1c20', g: .6 }, 12); } k.box(.1, .13, .02, { p: [0, 1.22, -.17], c: '#e8c547', g: .4, m: .5 });
    const g = new THREE.Mesh(k.geo(), KM); g.castShadow = g.receiveShadow = true; this.scope.add(g); this.scope.position.copy(this.at); this.scope.rotation.y = YAW; G.scene.add(this.scope); G.phys.createCollider(G.R.ColliderDesc.cylinder(.8, .16).setTranslation(SCOPE.x, y + .8, SCOPE.z));
  }
  get s(): RainierState | null { return this.M.s.rainier; }
  get inIt() { return this.M.mine === 'rainier'; }
  /** The player is in a scene or in the air: no autosave, no edge of campus, no pranks. */
  get busy() { return this.flying || this.st.live || this.dead; }
  get asking() { return !this.over.hidden; }
  private get slot() { return Math.max(0, this.s?.team.findIndex(t => t.id === this.M.id) ?? 0); }
  /** Where one of the team stands at the viewfinder. */
  private stand(i: number) { const a = this.at.clone().addScaledVector(D, -.85 - Math.floor((i + 1) / 5) * 1.3).addScaledVector(L, i ? (Math.ceil((i % 5 || 5) / 2) * 1.15) * (i % 2 ? 1 : -1) : 0); a.y = G.world.T.at(a.x, a.z); return a; }
  private hang(i: number) { return SKY.clone().addScaledVector(L, i ? Math.ceil(i / 2) * 2.6 * (i % 2 ? 1 : -1) : 0).addScaledVector(D, -Math.floor(i / 6) * 2); }

  prompts(Q: Prompt[]) {
    const P = G.player, d = Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z); if (d > 2.6 || P.mode !== 'foot' || this.M.mine) return; const s = this.s; if (s && (s.phase === 'win' || s.phase === 'lose')) return;
    Q.push({ label: s ? 'Join Rainier Erupts' : 'Look through the viewfinder', go: () => { if (s) this.M.join('rainier'); else void this.M.start('rainier'); }, d: -.8 });
  }

  // ---------------- taking over the player's body, and giving it back
  private take() { const P = G.player; if (P.mode !== 'busy') { if (G.veh.cur) G.veh.leave(true); if (P.mode === 'sit') P.stand(); this.first = P.first; this.safe.copy(P.p); } P.first = false; P.mode = 'busy'; P.speed = 0; P.col.setEnabled(false); G.titan.gear.show(false); }
  private put(to: THREE.Vector3, yaw = YAW) { const P = G.player; P.mode = 'foot'; P.col.setEnabled(true); P.first = this.first; this.flying = false; P.person.root.rotation.set(0, yaw, 0); P.teleport(to.x, to.y, to.z, yaw); P.cy = yaw + Math.PI; P.cp = .15; }
  begin() { this.dead = false; this.over.hidden = true; void G.ss.init().catch(() => undefined); if (G.ss.on && !G.ss.busy) G.ss.gone(); this.heard.clear(); if (this.s!.phase === 'run') this.soar(true); }
  /** Out of the mission, for whatever reason. A lost one stays on the screen until the player has chosen. */
  end() { if (this.lastS?.phase === 'win') this.reward(); this.trail(false); this.mask.hidden = this.hud.hidden = this.tip.hidden = this.cross.hidden = true; this.stopFire(); if (G.ss.hero && !G.ss.on) G.ss.hero.visible = false; this.hideEyes(); if (this.dead) return; this.over.hidden = true; this.st.close(); if (this.flying || G.player.mode === 'busy') { this.flying = false; this.put(this.stand(0)); } }
  /** Into the air under the player's own control. late: from wherever they stand. */
  private soar(late = false) { this.take(); this.st.close(); this.flying = true; const P = G.player; if (late) { this.vel.set(0, 46, 0); this.surge(P.p); G.snd.hero('launch'); } else { const a = this.stand(this.slot); P.carry(a.x, a.y + 62, a.z); this.vel.set(D.x * 12, 8, D.z * 12); P.cy = YAW + Math.PI; P.cp = .02; } P.yaw = P.cy + Math.PI; this.tipT = 14; this.cfov = G.cam.fov; G.input.lock(); G.snd.ui('mission'); if (late) G.ui.banner('Rainier Erupts', 'Burn the rocks before they land'); }
  private surge(p: THREE.Vector3) { this.fire.add({ x: p.x, y: p.y + 1, z: p.z, s: 3, e: 9, T: .5, c: [3, 2, .6], a: .9 }); this.fire.burst(p.x, p.y + 1, p.z, 40, 5, { s: .16, e: .02, T: .9, c: [4, 2.6, .5], drag: 2 }, 2); this.dust(); G.ss.fx?.puff(p.x, p.y, p.z, 26, 7, .9); }

  // ---------------- in the air
  private fly(dt: number) {
    const P = G.player, I = G.input, live = !G.ui.blocking && I.enabled, look = G.cam.getWorldDirection(new V()), right = new V(-look.z, 0, look.x).normalize(), ax = live ? I.axis() : { x: 0, y: 0 }, fast = live && I.held('sprint'), want = look.clone().multiplyScalar(ax.y).addScaledVector(right, ax.x); if (live && I.held('jump')) want.y += 1; if (live && I.held('walk')) want.y -= 1; if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(fast ? 88 : 42);
    this.vel.lerp(want, damp(want.lengthSq() > 1 ? 2.8 : 2.2, dt)); const v = this.vel, d = v.clone().multiplyScalar(dt), l = d.length(), c = P.p.clone().setY(P.p.y + 1);
    if (l > 1e-4) { const n = d.clone().divideScalar(l), h = G.phys.castShape(c, { x: 0, y: 0, z: 0, w: 1 }, n, new G.R.Ball(.7), 0, l + .1, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD)); if (h) { const q = new V(h.normal1.x, h.normal1.y, h.normal1.z); if (q.dot(n) > 0) q.negate(); d.multiplyScalar(Math.max(0, h.time_of_impact - .05) / l); const k = v.dot(q); if (k < 0) v.addScaledVector(q, -k * 1.05); } }
    const p = P.p.clone().add(d); p.x = clamp(p.x, -1500, 1500); p.z = clamp(p.z, -1300, 1600); const lo = Math.max(G.world.T.at(p.x, p.z), G.world.meta.lake) + .6; if (p.y < lo) { p.y = lo; v.y = Math.max(0, v.y); } if (p.y > 620) { p.y = 620; v.y = Math.min(0, v.y); } P.carry(p.x, p.y, p.z);
    P.yaw += angDiff(P.yaw, Math.atan2(look.x, look.z)) * damp(9, dt); P.speed = v.length(); this.body(P.person, p, P.yaw, v.length(), right.dot(v)); const rush = v.length(); if (rush > 55 && Math.random() < dt * 40) this.fire.add({ x: p.x + (Math.random() - .5) * .8, y: p.y + .6 + Math.random() * .9, z: p.z + (Math.random() - .5) * .8, s: .09, e: .02, T: .7, c: [4, 2.6, .5] }); if (fast && !this.was) G.snd.hero('whoosh'); this.was = fast;
    this.shoot(dt, live && (I.lmb || I.pad.rt > .4 || I.held('use')), look);
  }
  private was = false;
  private trail(on: boolean) { const f = G.ss.fx; if (!f) return; f.trailOn = on; if (on) f.group.visible = true; }
  private dust() { if (G.ss.fx) G.ss.fx.group.visible = true; }
  /** Tips the body into its flight, the same way other players see it. */
  private body(p: Person, at: THREE.Vector3, yaw: number, sp: number, bank = 0) { const r = p.root, q = clamp(sp / 14, 0, 1) * 1.25; r.rotation.order = 'YXZ'; p.play(sp < HOVER ? 'Idle_Loop' : 'Fly_Loop', .3); r.rotation.set(q, yaw, clamp(-bank * .012, -.5, .5)); r.position.set(at.x - Math.sin(q) * Math.sin(yaw), at.y + 1 - Math.cos(q), at.z - Math.sin(q) * Math.cos(yaw)); }
  /** Both eyes in the world. The offsets are measured from the head joint. */
  private eyesOf(p: Person) { p.root.updateMatrixWorld(true); const h = p.bones.Head; return [h.localToWorld(new V(.032, .041, .1)), h.localToWorld(new V(-.032, .041, .1))]; }
  private shoot(dt: number, on: boolean, look: THREE.Vector3) {
    const P = G.player, s = this.s; if (!on || s?.phase !== 'run') { this.stopFire(); return; } const c = G.cam.position, f: Flying | null = this.rocks.aim(c, look, RANGE + 8); let to: THREE.Vector3, hit = false;
    if (f) { to = f.p.clone().addScaledVector(c.clone().sub(f.p).normalize(), f.r.r * .8); hit = true; } else { const h = G.phys.castRay(new G.R.Ray(c, look), RANGE, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD)); to = c.clone().addScaledVector(look, h ? h.timeOfImpact : RANGE); hit = !!h; }
    if (!this.firing) { this.firing = true; this.laserT = 0; } if ((this.laserT -= dt) <= 0) { this.laserT = 1.9; G.snd.hero('laser'); } const me = this.beam(this.M.id); me.to = to; me.t = .2; me.hit = hit; if (hit && Math.random() < dt * 40) this.fire.burst(to.x, to.y, to.z, 2, f ? f.r.r * 5 : 6, { s: f ? f.r.r * .22 : .5, e: 0, T: .5, c: [4, 1.5, .3], g: 9 });
    if (f) { const id = f.r.id, ms = dt * 1000, share = ms / ((f.r.boss ? NEED_BOSS : NEED) * tough(s.team.length)); this.acc.set(id, (this.acc.get(id) ?? 0) + ms); this.rocks.hurt.set(id, (this.rocks.hurt.get(id) ?? 0) + share); this.shake = Math.max(this.shake, .12); this.hit = .12; }
    if ((this.zapT -= dt) <= 0) { this.zapT = .16; this.flush(); } if (G.net.on && (this.sendT -= dt) <= 0) { this.sendT = .12; G.net.emit('misb', [to.x, to.y, to.z].map(v => Math.round(v * 10) / 10)); } void P;
  }
  private flush() { const n = this.s?.team.length ?? 1; for (const [r, ms] of this.acc) { const share = ms / ((this.rocks.plan[r]?.boss ? NEED_BOSS : NEED) * tough(n)); void this.M.op({ k: 'rainier', op: 'zap', r, ms: Math.round(ms) }); setTimeout(() => { const h = this.rocks.hurt.get(r); if (h !== undefined) this.rocks.hurt.set(r, Math.max(0, h - share)); }, G.net.on ? 420 : 0); } this.acc.clear(); }
  private stopFire() { if (!this.firing) return; this.firing = false; this.flush(); const b = this.beams.get(this.M.id); if (b) b.t = 0; if (G.net.on) G.net.emit('misb', null); }
  private beam(id: string) { let b = this.beams.get(id); if (!b) this.beams.set(id, b = { b: new Beam(this.tex), to: null, t: 0, hit: false }); return b; }
  /** Someone else's beam, as they last sent it. */
  beamOf(id: string, to: [number, number, number] | null) { const b = this.beam(id); if (!to) { b.t = 0; return; } const v = new V(...to); b.to = b.to && b.t > 0 && b.to.distanceTo(v) < 120 ? b.to.lerp(v, .6) : v; b.t = .4; b.hit = true; }

  private far(p: THREE.Vector3) { return p.distanceTo(G.cam.position); }
  private broke(r: Rock, p: THREE.Vector3) { const d = this.far(p); G.snd.rock('break', clamp(1.3 - d / 700, .15, 1.2)); if (r.boss) { this.last.copy(p); G.snd.hero('boom'); G.snd.rock('erupt', .7); } this.shake = Math.max(this.shake, clamp(1 - d / 300, 0, .7)); }
  private landed(r: Rock, p: THREE.Vector3) {
    const d = this.far(p), P = G.player; G.snd.rock('break', clamp(1.5 - d / 900, .3, 1.4)); if (d < 900) G.snd.hero('boom'); this.shake = Math.max(this.shake, clamp(1.5 - d / 400, .15, 1.4)); P.shake = Math.max(P.shake, clamp(1.2 - d / 300, 0, 1.2));
    if (this.inIt && this.s?.phase === 'run') G.ui.toast(`${this.rocks.name(r)} was hit`, 'warn', 'Rainier'); const g = Math.hypot(P.p.x - p.x, P.p.z - p.z); if (!this.flying && g < 42 && P.mode !== 'busy') { const k = (1 - g / 42) * 11 + 3; G.rag.launch(new V((P.p.x - p.x) / (g || 1) * k, 5 + k * .5, (P.p.z - p.z) / (g || 1) * k)); }
  }

  // ---------------- scenes
  private glowEyes(p: Person, k: number) { this.eyesOf(p).forEach((e, i) => { const s = this.eyes[i]; s.visible = k > 0; s.position.copy(e); s.scale.setScalar(.075 * k * (.85 + Math.random() * .3)); }); }
  private hideEyes() { for (const s of this.eyes) s.visible = false; }
  private intro(t: number, dt: number) {
    const st = this.st, P = G.player, me = this.stand(this.slot), a = this.at, H = G.ss.hero, eye = a.clone().setY(a.y + 1.62); if (!st.live) this.take(); st.open(t); const r = P.person.root, home = this.stand(0), peak = (e = 0) => { const y = PEAK.y - drop(PEAK.x, PEAK.z) + e, k = 900 / Math.hypot(PEAK.x - eye.x, PEAK.z - eye.z); return new V(eye.x + (PEAK.x - eye.x) * k, eye.y + (y - eye.y) * k, eye.z + (PEAK.z - eye.z) * k); }, rel = (f: number, s: number, u: number) => home.clone().addScaledVector(D, f).addScaledVector(L, s).setY(home.y + u);
    // the mountain
    this.plume.power = lerp(.02, 1, 1 - (1 - part(t, 4.2, 8.6)) ** 2); if (t > 2.6 && t < 4.2) this.plume.power = .02 + .1 * ease(part(t, 2.6, 3.4)); this.red = .7 * ease(part(t, 5.5, 10)); st.at(4.2, t, () => { this.plume.flash = 1; G.snd.rock('erupt', 1); st.shake = .8; }); st.at(6.2, t, () => { st.shake = 1.3; }); st.at(2.6, t, () => G.snd.rock('meteor', .3));
    // the player: at the viewfinder, knocked back, on their feet again, then lifted off the ground
    const up = t < 18.2 ? 0 : t < 22.6 ? ease(part(t, 18.2, 20.4)) * 1.7 + Math.sin(G.t * 2.2) * .06 : 1.7 + 60 * part(t, 22.6, INTRO) ** 2; P.carry(me.x, me.y + up, me.z); P.yaw = YAW; const back = part(t, 6.2, 6.7);
    if (t >= 18.2) { this.body(P.person, P.p, YAW, 0); if (t > 22.6) P.person.play('Fly_Loop', .25); } else { P.person.play(t < 6.2 ? 'Idle_Loop' : t < 7.2 ? 'Hit_Chest' : 'Idle_Loop', .2); r.rotation.set(0, YAW, 0); r.position.copy(P.p).addScaledVector(D, -.35 * ease(back) * (1 - ease(part(t, 11, 11.8)))); }
    // Siddarth: falls out of the sky, gets up, hands over his powers, leaves
    const land = 12.4, hp = home.clone().addScaledVector(D, 4.4).addScaledVector(L, -1.1); hp.y = G.world.T.at(hp.x, hp.z); if (H && !G.ss.on) {
      const on = t > land - .95 && t < INTRO; if (on !== H.visible) H.visible = on; if (on) { const k = part(t, land - .95, land); H.root.position.copy(hp).setY(hp.y + 260 * (1 - k) + (t > 22.8 ? 130 * part(t, 22.8, INTRO) ** 1.6 : 0)); H.root.rotation.set(0, YAW + Math.PI, 0); H.vel.set(0, k < 1 ? -60 : t > 22.8 ? 50 : 0, 0); H.floor = hp.y; H.lookAt = t > 14 && t < 22.6 ? P.person.bones.Head.getWorldPosition(new V()) : null; if (k < 1) H.go('drop', .01); else if (t < 13.5) H.go('land', .06); else if (t < 14.1) H.go('half', .5); else if (t < 16.6) H.go('stand', .5); else if (t < 19.4) H.go('focus', .5); else if (t < 22.5) H.go('arms', .5); else if (t < 22.8) H.go('crouch', .25); else H.go('launch', .15); H.M.eyes.emissiveIntensity = 7 * part(t, 16.8, 17.6) * (1 - part(t, 19, 19.8)); H.update(dt); }
      st.at(land - .95, t, () => G.snd.hero('fall')); st.at(land, t, () => { G.snd.hero('boom'); st.shake = 1.5; this.dust(); G.ss.fx?.impact(hp.x, hp.y, hp.z); }); st.at(22.8, t, () => { G.snd.hero('launch'); G.ss.fx?.puff(hp.x, hp.y, hp.z, 34, 7, 1.1); st.shake = .7; });
    }
    st.at(18.2, t, () => { this.surge(P.p); G.snd.hero('whoosh'); st.shake = .5; }); if (t > 17 && t < 20.4) { const w = t * 7; for (let i = 0; i < 2; i++) { const b = w + i * Math.PI, y = ((t - 17) * .9 + i * .5) % 2; this.fire.add({ x: P.p.x + Math.cos(b) * .65, y: P.p.y + y, z: P.p.z + Math.sin(b) * .65, vy: .8, s: .12, e: .01, T: .6, c: [4, 2.5, .5] }); } }
    if (t > 18.4) this.glowEyes(P.person, part(t, 18.4, 19.2)); else this.hideEyes();
    // first rocks overhead
    if (t > 9 && t < 12) for (let i = 0; i < 3; i++) { const k = part(t, 9 + i * .55, 11 + i * .55); if (k > 0 && k < 1) { const n = Math.max(2, Math.ceil(dt * 130)); for (let j = 0; j < n; j++) { const q = k - dt / 2 * j / n, p = home.clone().addScaledVector(D, 420 - 900 * q).addScaledVector(L, -60 + i * 55); p.y += 150 - 30 * q; this.fire.add({ x: p.x, y: p.y, z: p.z, s: j ? 9 : 22, e: 2, T: j ? .5 : .12, c: [4, 1.2, .2] }); if (j % 2) this.smoke.add({ x: p.x, y: p.y, z: p.z, s: 9, e: 26, T: 2.6, c: [.13, .1, .1], a: .5 }); } } } st.at(9.4, t, () => G.snd.rock('meteor', 1)); st.at(10.2, t, () => G.snd.rock('meteor', .8));
    // the camera
    const inside = t > .9 && t < 6.1; this.mask.hidden = !inside; if (t < .9) st.shot(rel(-1.9, .75, 1.75), eye.clone().addScaledVector(D, 8), 50); else if (t < 6.1) { const z = t < 4.2 ? lerp(22, 5.5, ease(part(t, .9, 2.6))) : lerp(5.5, 15, ease(part(t, 4.3, 6))); st.shot(eye.clone().addScaledVector(D, .6), peak(t < 4.2 ? 600 : lerp(600, 7200, ease(part(t, 4.3, 6)))), z); }
    else if (t < 9.1) st.shot(rel(-5.2 - part(t, 6.1, 9.1) * .8, 1.6, 1.5), peak(5200), 33); else if (t < 11.35) st.shot(rel(2.2, 1.4, .9), rel(60 - 110 * part(t, 9.1, 11.35), 0, 80), 68); else if (t < 14) st.shot(rel(-4, 2.6, 1.15), hp.clone().setY(hp.y + (t < land ? 2 : 1)), 46); else if (t < 16.6) st.shot(rel(.9, .75, 1.6), hp.clone().setY(hp.y + 1.5), 36); else if (t < 18) st.shot(hp.clone().addScaledVector(D, -1.45).addScaledVector(L, .22).setY(hp.y + 1.62), hp.clone().setY(hp.y + 1.6), 34);
    else if (t < 20.6) st.shot(rel(3.6, 1.7, .8), P.p.clone().setY(P.p.y + 1), 46); else if (t < 22.6) st.shot(P.p.clone().addScaledVector(D, 1.15).addScaledVector(L, .35).setY(P.p.y + 1.62), P.p.clone().setY(P.p.y + 1.58), 34); else { const k = part(t, 22.6, INTRO); st.shot(k < .45 ? rel(2.6, 2.6, .5) : P.p.clone().addScaledVector(D, -7).setY(P.p.y + 2.2), P.p.clone().addScaledVector(D, k < .45 ? 0 : 8).setY(P.p.y + 1), k < .45 ? 60 : 64); }
    st.lines(t, [[14.2, 16.4, 'Siddarth', 'Too many rocks for one man.'], [16.8, 18.1, 'Siddarth', 'Take my powers.'], [20.7, 22.5, 'Siddarth', 'Burn them before they land.']]); this.tip.hidden = true; st.tick(t);
  }
  /** After the last rock. t: seconds since it broke. */
  private won(t: number, dt: number) {
    const st = this.st, P = G.player, H = G.ss.hero, i = this.slot, hv = this.hang(i), lead = this.hang(0); if (t > 14.2) { if (st.live) { st.close(); this.put(this.stand(i)); if (H && !G.ss.on) H.visible = false; this.reward(); } return; } if (!st.live) { this.stopFire(); this.take(); this.flying = false; this.hideEyes(); this.hold.copy(P.p); this.trail(false); } st.open(t);
    this.plume.power = lerp(1, .04, ease(part(t, 6.6, 11))); this.red = .7 * (1 - ease(part(t, 5.5, 10)));
    if (t < 3) { const d = this.last.clone().sub(this.hold).setY(0); if (d.lengthSq() < 1) d.copy(D); d.normalize(); P.yaw = Math.atan2(d.x, d.z); P.carry(this.hold.x, this.hold.y, this.hold.z); this.body(P.person, P.p, P.yaw, 0); st.shot(this.hold.clone().addScaledVector(d, -7).addScaledVector(new V(d.z, 0, -d.x), 1.8).setY(this.hold.y + 1.2), this.last.clone().lerp(this.hold, .25), 55); st.at(0, t, () => { st.shake = 1.6; }); }
    else if (t < 11.4) { P.yaw = YAW; P.carry(hv.x, hv.y + Math.sin(G.t * 1.8 + i) * .12, hv.z); this.body(P.person, P.p, YAW, 0); const hp = lead.clone().addScaledVector(D, 2.5).addScaledVector(L, -.5); hp.y += Math.sin(G.t * 1.6) * .1 + (t > 7 ? 160 * part(t, 7, 8.6) ** 2 : 0); if (H && !G.ss.on) { H.visible = t < 8.6; H.root.position.copy(hp); H.root.rotation.set(0, YAW + Math.PI, 0); H.vel.set(0, t > 7 ? 40 : 0, 0); H.floor = -99; H.lookAt = P.person.bones.Head.getWorldPosition(new V()); H.go(t < 5.2 ? 'hover' : t < 6.9 ? 'salute' : 'launch', .35); H.update(dt); } st.at(7, t, () => G.snd.hero('launch')); if (t < 5.2) st.shot(lead.clone().addScaledVector(D, -1.5).addScaledVector(L, 1.5).setY(lead.y + 1.7), lead.clone().addScaledVector(D, 2.5).addScaledVector(L, -.5).setY(lead.y + 1.35), 42); else if (t < 7) st.shot(lead.clone().addScaledVector(D, 4.6).addScaledVector(L, 2.2).setY(lead.y + 1.3), lead.clone().addScaledVector(D, 1.1).setY(lead.y + 1.1), 46); else { const c = lead.clone().addScaledVector(D, -9).addScaledVector(L, 2.6).setY(lead.y + 3), k = 900 / Math.hypot(PEAK.x - c.x, PEAK.z - c.z); st.shot(c, new V(c.x + (PEAK.x - c.x) * k, c.y + (PEAK.y + 2600 - drop(PEAK.x, PEAK.z) - c.y) * k, c.z + (PEAK.z - c.z) * k), lerp(38, 24, ease(part(t, 7, 11.4)))); } }
    else { const g = this.stand(i), k = part(t, 11.4, 12.5); P.yaw = YAW; P.carry(g.x, g.y + 24 * (1 - k) ** 1.5, g.z); if (k < 1) this.body(P.person, P.p, YAW, 0); else { P.person.play('Idle_Loop', .25); P.person.root.rotation.set(0, YAW, 0); P.person.root.position.copy(P.p); } st.at(12.5, t, () => { G.snd.foot('land', 1.2); G.ss.fx?.puff(g.x, g.y, g.z, 20, 4, .8); st.shake = .4; }); const o = this.stand(0); st.shot(o.clone().addScaledVector(D, -5.5).addScaledVector(L, 2).setY(o.y + 1.5), o.clone().addScaledVector(D, 6).setY(o.y + 2.1), 48); }
    st.lines(t, [[3.2, 5, 'Siddarth', 'That was the last one.'], [5.3, 6.9, 'Siddarth', 'UW is still standing. Good work.']]); st.tick(t);
  }
  private hold = new V();
  private lastS: RainierState | null = null;
  private reward() { const s = this.lastS; if (!s || this.paid === s.seed) return; this.paid = s.seed; const c = G.s.stats, n = s.team.find(t => t.id === this.M.id)?.c ?? 0; c.rainier = (c.rainier ?? 0) + 1; const won = G.econ.reward('rainier', '', 'Rainier Erupts'); if (n) G.econ.money(n * 10, 'Rocks burned'); G.snd.roy('fanfare'); G.ui.banner('UW is saved', `${n} ${n === 1 ? 'rock' : 'rocks'} burned. +$${won.money + n * 10} and ${won.xp} XP`); void G.game.save(); }
  /** A landmark fell. t: seconds since. */
  private lost(t: number, dt: number) {
    const st = this.st, P = G.player, s = this.lastS, h = TARGETS[s?.hit ?? 0]; void dt; if (!st.live || !this.dead && this.chose !== s?.seed) { this.stopFire(); this.take(); this.flying = false; this.hideEyes(); this.dead = true; this.trail(false); st.close(); this.mask.hidden = true; if (G.ss.hero && !G.ss.on) G.ss.hero.visible = false; } st.open(t); const c = new V(h.x, h.y, h.z), a = 2.4 + t * .04; st.shot(new V(h.x + Math.cos(a) * 150, h.y + 34 + t * 2, h.z + Math.sin(a) * 150), c, 48); st.at(0, t, () => { st.shake = 1.6; G.snd.rock('erupt', .6); }); P.carry(P.p.x, P.p.y, P.p.z); P.person.root.visible = true; st.tick(t);
    if (t > 3.4 && this.dead && this.over.hidden) { this.over.hidden = false; G.input.unlock(); this.over.textContent = `${h.n} fell`; const row = div('ttnbtn'); let busy = false; const b = btn('Try again', () => { if (busy) return; busy = true; void this.choose(true); }); row.append(b, btn('Return to campus', () => { if (busy) return; busy = true; void this.choose(false); }, 'btn alt')); this.over.append(row); b.focus(); }
  }
  /** Try again, or back to campus. dead is cleared at once, so the choice does not come back while the server lets the player go; if it could not, the choice comes back. */
  private async choose(again: boolean) {
    this.chose = this.lastS?.seed ?? 0; this.dead = false; this.over.hidden = true; G.input.lock(); await G.ui.fade(true); await this.M.leave(); if (this.inIt) { this.dead = true; G.ui.toast('Could not reach the server', 'warn'); await G.ui.fade(false); return; }
    this.st.close(); this.put(this.stand(0)); if (again) { if (this.s && this.s.phase !== 'lose') this.M.join('rainier'); else await this.M.start('rainier', true); } await G.ui.fade(false); G.input.lock();
  }

  update(dt: number) {
    if (this.M.mine === 'rainier') this.lastS = this.s;
    if (!this.plume) return; const s = this.s, now = this.M.now, P = G.player, away = G.royale.on || G.titan.air || !!G.chess.rage?.on, d = Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z); this.shake = Math.max(0, this.shake - dt * 1.6); this.hit -= dt; if (s && s.no !== this.no) { this.no = s.no; this.heard.clear(); }
    this.scope.visible = !away && d < 260; this.mark.visible = this.scope.visible && !s && !this.M.mine; if (this.mark.visible) this.mark.position.set(this.at.x, this.at.y + 2.15 + Math.sin(G.t * 3) * .08, this.at.z);
    // everyone on campus sees the mountain and the sky
    const ph = s?.phase, intro = ph === 'intro' ? INTRO - (s!.runAt - now) / 1000 : -1; if (!this.st.live) { const on = ph === 'run' || ph === 'lose' || intro > 5; this.plume.power += ((on ? 1 : .03) - this.plume.power) * damp(on ? .5 : .25, dt); this.red += ((on ? .7 : 0) - this.red) * damp(.5, dt); if (this.red < .003) this.red = 0; } this.plume.update(dt, !away); G.world.far.clear += ((s ? 1 : .0) - G.world.far.clear) * damp(1.2, dt); if (this.st.live) G.world.far.clear = 1;
    this.rocks.update(dt, s, now, !away); G.snd.quake(away ? 0 : ph === 'run' ? .3 : intro > 4.2 ? .75 : 0);
    if (!away) for (const f of this.rocks.list) if (!this.heard.has(f.r.id) && f.p.distanceTo(G.cam.position) < (f.r.boss ? 700 : 190)) { this.heard.add(f.r.id); G.snd.rock('meteor', f.r.boss ? 1.2 : .8); }
    if (this.inIt && s) {
      if (ph === 'intro') { this.intro(Math.max(0, intro), dt); }
      else if (ph === 'run') { if (!this.flying) { this.mask.hidden = true; this.hideEyes(); if (G.ss.hero && !G.ss.on) G.ss.hero.visible = false; this.soar(); } this.fly(dt); } else if (ph === 'win') this.won(Math.max(0, (now - s.at) / 1000), dt); else if (ph === 'lose') this.lost(Math.max(0, (now - s.at) / 1000), dt);
    } else if (this.dead && this.lastS) this.lost(Math.max(0, (now - this.lastS.at) / 1000), dt); // out of the mission, but the player has not chosen yet
    // beams
    for (const [id, b] of this.beams) { const mine = id === this.M.id, p = mine ? P.person : G.others.map.get(id)?.person; if (!mine) b.t -= dt; if (!p || b.t <= 0 || !b.to || away || !p.root.visible) { b.b.hide(); if (!mine && !G.others.map.has(id)) { b.b.free(); this.beams.delete(id); } continue; } b.b.show(this.eyesOf(p), b.to, b.hit); }
    if (this.flying && this.firing) { const b = this.beams.get(this.M.id); if (b?.to) this.glowEyes(P.person, 1.4); } else if (this.flying) this.hideEyes(); this.screen(dt, s);
  }

  private screen(dt: number, s: RainierState | null) {
    const on = this.flying && s?.phase === 'run'; this.hud.hidden = !on || G.ui.paused; this.cross.hidden = !on || G.ui.blocking; if (!on) { if (s?.phase !== 'intro' || !this.inIt) this.tip.hidden = true; return; } const I = G.input; this.tipT -= dt; this.tip.hidden = this.tipT < 0; this.tip.textContent = I.touch ? 'Hold Fire for laser eyes' : `Hold ${I.pad.on ? 'RT' : I.touch ? 'Fire' : 'click'}: laser eyes   ${I.label('sprint')}: faster   ${I.label('jump')}: up   ${I.label('walk')}: down`;
    this.lm.forEach((l, i) => { const n = s.hp[i]; if (n === l.n) return; if (l.n > n) { l.e.classList.remove('bad'); void l.e.offsetWidth; l.e.classList.add('bad'); } l.n = n; [...l.e.lastChild!.childNodes].forEach((p, j) => (p as HTMLElement).classList.toggle('off', j >= n)); });
    const plan = this.rocks.plan, done = Object.values(s.gone).length, big = this.rocks.list.find(f => f.r.boss), me = s.team.find(t => t.id === this.M.id); this.stat.textContent = `${plan.length - done} rocks left  ·  You burned ${me?.c ?? 0}`; this.boss.hidden = !big; if (big) { const i = this.boss.firstChild as HTMLElement; i.style.width = `${big.left * 100}%`; i.style.background = '#ff6a2a'; if (this.bossSaid !== s.seed) { this.bossSaid = s.seed; G.ui.banner('The last rock', 'Everyone on it'); G.snd.rock('erupt', .8); } }
    this.cross.classList.toggle('hit', this.hit > 0); for (const f of this.rocks.list) { const sec = Math.max(0, Math.ceil((1 - f.u) * f.r.fly / 1000)); this.pins.put('r' + f.r.id, f.p, `${this.rocks.name(f.r)} ${sec}s`, sec < 6 ? 'red' : 'gold'); }
  }
  camera(dt: number) {
    if (this.st.camera(dt)) return true; if (!this.flying) return false; const P = G.player, l = G.input.look(), c = G.cam; if (!G.ui.blocking) { P.cy -= l.x; P.cp = clamp(P.cp + l.y, -1.35, 1.35); }
    const cp = Math.cos(P.cp), back = new V(Math.sin(P.cy) * cp, Math.sin(P.cp), Math.cos(P.cy) * cp), head = P.p.clone().setY(P.p.y + 1.5); let d = 6.4 + Math.min(2.4, this.vel.length() * .03); const h = G.phys.castRay(new G.R.Ray(head, back), d, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD)); if (h) d = Math.max(1, h.timeOfImpact - .3);
    c.position.copy(head).addScaledVector(back, d); c.position.x += Math.cos(P.cy) * 1.1; c.position.z -= Math.sin(P.cy) * 1.1; c.position.y = Math.max(c.position.y + .5, G.world.T.at(c.position.x, c.position.z) + .4); c.up.set(0, 1, 0); c.lookAt(c.position.clone().addScaledVector(back, -10)); this.cfov += (G.set.fov + clamp((this.vel.length() - 30) * .3, 0, 18) - this.cfov) * damp(4, dt); c.fov = this.cfov; c.updateProjectionMatrix(); this.st.rattle(this.shake * 1.2); c.updateMatrixWorld(); return true;
  }
  marks(): [number, number, string][] { return G.royale.on || G.titan.on ? [] : [[this.at.x, this.at.z, 'Viewfinder']]; }
}
