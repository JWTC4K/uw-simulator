/** The Tumbling: Zoke Jogger's side mission. Meet him on the Quad, fight Colossal Giants over Puget Sound, keep the gear. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Person, type Look } from '../npc/chars';
import { DogBody } from '../pals/dog';
import { BobBody } from '../pals/bob';
import { makeBus } from '../game/royale';
import type { Prompt } from '../game/game';
import { btn } from '../ui/dom';
import { Gear, type Field, type Anchor } from './odm';
import { Colossus, gap, pushOut, rayCapsule } from './colossi';

const V = THREE.Vector3;
/** Open water west of Magnolia, well inside the distant view. */
const SEA_X = -11500, SEA_Z = 0, SEA = 2, N = 9, TALL = 130, LOSE = SEA_X + 300;
const ZOKE: Look = { shape: 'm1', outfit: 5, hair: 1, skin: 2, tint: '#8a63d2', pant: '#2b2d33', hairTint: '#3a2e29' };
const ORON: Look = { shape: 'm0', outfit: 5, hair: 1, skin: 2, tint: '#c2453a', pant: '#1f2a3d', hairTint: '#3a2e29' };
type Ph = 'idle' | 'talk' | 'cut' | 'fight' | 'dead';
interface Job { f: (dt: number) => boolean; ok: () => void }
const h = (cls: string, text = '') => { const e = document.createElement('div'); e.className = cls; e.textContent = text; return e; };
/** A sweat band, worn by both Jogger brothers. */
function band(color: string) { const m = new THREE.Mesh(new THREE.TorusGeometry(.102, .017, 8, 24), new THREE.MeshStandardMaterial({ color, roughness: .8 })); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g; }
function wearBand(p: Person, b: THREE.Group, k = 1) { p.root.updateMatrixWorld(true); p.bones.Head.getWorldPosition(b.position); p.root.getWorldQuaternion(b.quaternion); b.position.y += .068 * k; b.position.z += Math.cos(p.root.rotation.y) * .012 * k; b.position.x += Math.sin(p.root.rotation.y) * .012 * k; b.scale.setScalar(k); }

export class Tumbling {
  ph: Ph = 'idle'; gear!: Gear; /** 0 to 1: how red the sky is. */ red = 0;
  private zoke: Person | null = null; private zb = band('#e8c547'); private bang!: THREE.Sprite; private spot = { x: 0, y: 0, z: 0 };
  private foes: Colossus[] = []; private bus: THREE.Group | null = null; private jobs: Job[] = []; private skip = 1;
  private cam: { p: THREE.Vector3; t: THREE.Vector3; fov: number } | null = null; private shake = 0;
  private hp = 3; private safe = 0; private step = 0; private stepT = 0; private hud = h('ttn'); private obj = h('ttnobj'); private stat = h('ttnstat'); private gas = h('ttngas'); private tip = h('ttntip'); private cap = h('ttncap'); private bars = h('ttnbars'); private over = h('ttnover');
  private extras: THREE.Object3D[] = []; private tmp = new V(); private wasAir = false;
  /** The surface of the sound out here, which the giants wade in. */
  private water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3b0f16', roughness: .38, metalness: .1, envMapIntensity: .35, transparent: true, opacity: .94 }));

  constructor() {
    const ui = document.querySelector('#ui')!; this.gas.append(document.createElement('i')); this.hud.append(this.obj, this.stat, this.gas); ui.append(this.hud, this.tip, this.bars, this.cap, this.over);
    for (const e of [this.hud, this.tip, this.bars, this.cap, this.over]) e.hidden = true;
    this.gear = new Gear();
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.fillStyle = '#e8c547'; x.strokeStyle = '#2b1d4d'; x.lineWidth = 8; x.font = '900 58px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('!', 32, 34); x.fillText('!', 32, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); this.bang.scale.setScalar(.7); this.bang.visible = false; this.zb.visible = false; G.scene.add(this.bang, this.zb, this.water); this.water.position.set(SEA_X, SEA, SEA_Z); this.water.visible = false;
  }
  /** Zoke waits on the Quad. */
  async init() {
    const [x, z] = G.game.stand(-132, 92); this.spot = { x, y: G.world.T.at(x, z), z };
    const p = await Person.make({ ...ZOKE }); p.root.position.set(x, this.spot.y, z); p.root.visible = false; p.play('Jog_Fwd_Loop'); G.scene.add(p.root); this.zoke = p;
  }
  marks(): [number, number][] { return this.zoke && !G.royale.on && this.ph === 'idle' ? [[this.spot.x, this.spot.z]] : []; }
  get on() { return this.ph !== 'idle'; }
  /** Out at sea or between places: no autosave and no edge-of-campus warning. */
  get air() { return this.ph === 'cut' || this.ph === 'fight' || this.ph === 'dead'; }
  get owned() { return !!G.s.stats.odm; }

  prompts(L: Prompt[]) {
    const z = this.zoke; if (!z || this.on || !z.root.visible) return; const p = G.player.p, d = Math.hypot(this.spot.x - p.x, this.spot.z - p.z);
    if (d < 3.2 && G.player.mode === 'foot') L.push({ label: 'Talk to Zoke Jogger', go: () => void this.talk(), d: -.4 });
  }

  // ---------------- script tools
  private run(sec: number, f: (k: number, dt: number) => void = () => undefined) { let t = 0; return new Promise<void>(ok => this.jobs.push({ f: dt => { t += dt * this.skip; f(Math.min(1, t / sec), dt); return t >= sec; }, ok })); }
  private shot(p: THREE.Vector3, t: THREE.Vector3, fov = 55) { this.cam = { p: p.clone(), t: t.clone(), fov }; }
  /** Holds a line on screen while the shot moves. */
  private async line(who: string, text: string, sec: number, f?: (k: number, dt: number) => void) {
    this.cap.hidden = false; this.cap.replaceChildren(); const b = document.createElement('b'); b.textContent = who; this.cap.append(b, text); if (who) G.snd.voice(who === 'Zoke' ? .85 : who === 'Bob' ? 1.1 : who === 'Husk' ? 1.5 : .65, text.length);
    await this.run(sec, f); this.cap.hidden = true;
  }
  private curtain(on: boolean) { this.bars.hidden = !on; G.game.scene = on; addEventListener('keydown', this.key); if (!on) { removeEventListener('keydown', this.key); this.skip = 1; this.cap.hidden = true; this.cam = null; } }
  private key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Enter') this.skip = 3; };

  // ---------------- the Quad
  private async talk() {
    if (this.on || !this.zoke) return; this.ph = 'talk'; const z = this.zoke, P = G.player; G.game.scene = true;
    P.face(z.root.position.x, z.root.position.z); z.root.rotation.y = Math.atan2(P.p.x - z.root.position.x, P.p.z - z.root.position.z); z.play('Idle_Talking_Loop');
    const again = !!G.s.stats.zoke, first = this.owned ? ['them|They’re back. Ready?'] : again ? ['them|Ready to go again?'] : ['them|I’m Zoke Jogger. My half brother Oron is about to start the Tumbling.', 'them|I need someone to help stop him.'];
    const c = await G.ui.dialogue(first, 'Zoke Jogger', ['I’ll help', 'Not now']);
    if (c !== 0) { G.game.scene = false; this.ph = 'idle'; z.play('Jog_Fwd_Loop'); return; }
    G.s.stats.zoke = 1; await this.intro();
  }

  private async intro() {
    this.ph = 'cut'; this.curtain(true); const z = this.zoke!, P = G.player, zp = z.root.position;
    const side = new V(zp.z - P.p.z, 0, P.p.x - zp.x).normalize(), mid = zp.clone().add(P.p).multiplyScalar(.5).setY(zp.y + 1.35), two = mid.clone().addScaledVector(side, 3.4).add(new V(0, .25, 0));
    this.shot(two, mid, 45); await this.line('You', 'What is the Tumbling?', 1.4);
    G.snd.rage('roar'); this.shake = .6; z.play('Idle_No_Loop'); P.emote('Hit_Chest', 1.2);
    await this.run(1.8, k => { this.red = k; this.cam!.t.copy(mid).add(new V(0, k * 1.2, 0)); this.cam!.p.copy(two).addScaledVector(side, k * 4).add(new V(0, -k * .5, 0)); });
    await this.line('Zoke', 'It has already started.', 1.8);
    // out on the sound
    await G.ui.fade(true); await this.summon(); P.mode = 'busy'; const home = P.p.clone(); G.player.carry(SEA_X + 250, this.sea + 40, SEA_Z); P.person.root.visible = false;
    for (const f of this.foes) f.p.y = this.sea - TALL; this.shot(new V(SEA_X + 330, this.sea + 30, 60), new V(SEA_X - 100, this.sea + 70, 0), 60); await G.ui.fade(false);
    G.snd.rage('roar'); this.shake = 1;
    await this.run(3.6, k => { this.foes.forEach((f, i) => { const q = clamp(k * 1.7 - i * .14, 0, 1); f.p.y = lerp(this.sea - TALL, this.sea - TALL * .28, q * q * (3 - 2 * q)); }); this.cam!.p.x = SEA_X + 330 - k * 30; });
    G.snd.rage('roar'); this.foes[2].g.go('roar', .4);
    await this.run(1.8, () => undefined); this.foes[2].g.go('look', .6);
    // back on the Quad
    await G.ui.fade(true); P.mode = 'foot'; P.teleport(home.x, home.y, home.z); P.person.root.visible = true; this.shot(two, mid, 45); await G.ui.wait(() => G.world.ready(home.x, home.z), 8000); await G.ui.fade(false);
    z.play('Interact'); await this.line('Zoke', 'Take my spare ODM gear.', 1.8);
    this.gear.show(true); G.snd.ui('mission'); P.emote('Yes', 1.4); await this.line('Zoke', 'Stop them before they reach campus.', 2);
    await this.ride();
  }

  private get sea() { return SEA; }
  private async summon() {
    if (!this.foes.length) for (let i = 0; i < N; i++) this.foes.push(await Colossus.make(i, TALL));
    this.foes.forEach((f, i) => { f.place(SEA_X - 140 - [60, 20, 0, 30, 70, 10, 50, 25, 40][i] * 2.2, this.sea - TALL * .28, SEA_Z + (i - 4) * 78, Math.PI / 2); f.wind = 0; f.update(0, 0); });
    await G.r.compileAsync(G.scene, G.cam).catch(() => undefined);
  }

  /** The Husky Bus carries the player out over the water. */
  private async ride() {
    const P = G.player; await G.ui.fade(true); if (!this.bus) { this.bus = makeBus(); G.scene.add(this.bus); } const b = this.bus; b.visible = true; b.rotation.y = -Math.PI / 2;
    const from = new V(SEA_X + 620, this.sea + 110, SEA_Z + 30), to = new V(SEA_X + 200, this.sea + 100, SEA_Z + 30); P.mode = 'busy'; this.gear.show(false); P.person.root.visible = false; P.carry(from.x, from.y, from.z); b.position.copy(from);
    this.shot(from.clone().add(new V(-26, 8, 30)), from, 55); await G.ui.fade(false);
    await this.line('Zoke', 'The bus will drop you over the water.', 3, k => { b.position.lerpVectors(from, to, k * .6); this.cam!.p.copy(b.position).add(new V(-30 + k * 20, 6, 34)); this.cam!.t.copy(b.position).add(new V(0, 6, 0)); });
    await this.run(2.4, k => { b.position.lerpVectors(from, to, .6 + k * .4); this.cam!.p.copy(b.position).add(new V(22, 12, 14)); this.cam!.t.set(SEA_X - 100, this.sea + 60, SEA_Z); });
    this.curtain(false); this.begin(0);
  }
  /** Drops the player off the bus and starts the fight. step: how much of the tutorial is done. */
  private begin(step: number) {
    const P = G.player, b = this.bus!, to = new V(SEA_X + 200, this.sea + 100, SEA_Z + 30); b.visible = true; b.rotation.y = -Math.PI / 2; b.position.copy(to); this.ph = 'fight'; this.hp = 3; this.step = step; this.stepT = 0; this.safe = 2;
    P.person.root.visible = true; this.gear.show(true); this.gear.refill(); P.carry(to.x - 8, to.y - 8, to.z); P.yaw = -Math.PI / 2; this.gear.takeoff(new V(-22, 6, 0)); P.cy = Math.PI / 2; P.cp = .12;
    this.hud.hidden = false; this.obj.textContent = 'Save UW from the Tumbling'; G.snd.roy('wind'); G.input.lock(); for (const f of this.foes) f.wantMark = true;
  }

  // ---------------- the fight
  private seaField: Field = {
    range: 240, top: 70,
    cast: (from, dir, max) => {
      let best = max, hit: Anchor | null = null;
      for (const f of this.foes) if (!f.dead) for (const c of f.caps) { const t = rayCapsule(from, dir, c, best); if (t < best) { best = t; const bone = f.g.bones[c.bone], local = bone.worldToLocal(from.clone().addScaledVector(dir, t)); hit = () => bone.localToWorld(local.clone()); } }
      const b = this.bus!; for (const [y, r] of [[2, 6], [17, 11]]) { const c = b.position.clone().setY(b.position.y + y), oc = c.clone().sub(from), t = oc.dot(dir); if (t > 0 && t < best && oc.lengthSq() - t * t < r * r) { best = t; const q = from.clone().addScaledVector(dir, t).sub(b.position); hit = () => b.position.clone().add(q); } }
      return hit;
    },
    move: (d, v) => {
      const P = G.player, p = P.p.clone().add(d); for (const f of this.foes) if (!f.dead) for (const c of f.caps) pushOut(p, v, c, .6);
      p.x = clamp(p.x, SEA_X - 520, SEA_X + 460); p.z = clamp(p.z, SEA_Z - 420, SEA_Z + 420); if (p.y > this.sea + 330) { p.y = this.sea + 330; v.y = Math.min(0, v.y); }
      if (p.y < this.sea + .5) { p.y = this.sea + .6; v.set(v.x * .4, 34, v.z * .4); this.gear.gas = Math.max(this.gear.gas, 45); G.snd.hero('boom'); }
      P.carry(p.x, p.y, p.z); return false;
    },
  };

  private hurt() {
    if (this.safe > 0 || this.ph !== 'fight') return; this.safe = 2.5; this.hp--; this.shake = .9; G.snd.hero('boom'); if (this.hp <= 0) void this.die();
  }
  private async die(why = 'You died') {
    this.ph = 'dead'; this.gear.land(); G.player.mode = 'busy'; this.hud.hidden = this.tip.hidden = true; G.input.unlock(); this.over.textContent = why; this.over.hidden = false; this.shot(G.cam.position, G.player.p, G.cam.fov); G.game.scene = true;
    const row = document.createElement('div'); row.className = 'ttnbtn'; let busy = false; const pick = (t: string, f: () => Promise<void>, c?: string) => { const b = btn(t, () => { if (busy) return; busy = true; G.input.lock(); void f(); }, c); row.append(b); return b; };
    const first = pick('Try again', async () => { await G.ui.fade(true); this.over.hidden = true; await this.summon(); this.cam = null; G.game.scene = false; this.begin(3); await G.ui.fade(false); }); pick('Return to campus', () => this.leave(), 'btn alt'); this.over.append(row); first.focus();
  }
  /** Gives up the mission from the death screen or the pause menu. */
  async leave() { if (this.ph !== 'fight' && this.ph !== 'dead') return; this.ph = 'dead'; this.gear.land(); G.player.mode = 'busy'; await G.ui.fade(true); this.over.hidden = true; await this.home(); G.input.lock(); }
  /** Ends the mission and puts the player back on the Quad. */
  private async home() {
    await G.ui.fade(true); this.foes.forEach(f => { f.hide(); f.wantMark = false; }); if (this.bus) this.bus.visible = false; for (const o of this.extras) o.removeFromParent(); this.extras = [];
    this.red = 0; this.gear.show(this.owned); this.gear.refill(); this.hud.hidden = this.tip.hidden = true; this.curtain(false);
    const P = G.player, x = this.spot.x + 2, z = this.spot.z + 2; P.mode = 'foot'; P.col.setEnabled(true); P.person.root.visible = true; P.person.root.rotation.set(0, P.yaw, 0); const y = () => G.world.T.at(x, z) + .4; P.teleport(x, y(), z); await G.ui.wait(() => G.world.ready(x, z), 15000); P.teleport(x, y(), z); P.cy = P.yaw + Math.PI; P.cp = .16;
    this.ph = 'idle'; this.zoke?.play('Jog_Fwd_Loop'); await G.ui.fade(false);
  }

  private fight(dt: number) {
    const P = G.player, p = P.p, g = this.gear, I = G.input; this.safe -= dt; const chest = p.clone().setY(p.y + 1);
    g.update(dt, this.seaField);
    // tutorial: one thing at a time, each cleared by doing it
    const TIPS = [`Hold ${I.label('sab')} or ${I.label('use')} to hook a giant`, `Hold ${I.label('jump')} to burn gas`, I.touch ? 'The slash button cuts' : 'Click to slash. A and D twice to dash', `Fly behind them and slash the nape. ${I.label('sense')}: new blades`];
    this.stepT += dt; if (this.step === 0 && (I.down.has(I.keys.sab) || I.down.has(I.keys.use)) && this.stepT > 1) this.next(); else if (this.step === 1 && I.held('jump') && this.stepT > 1.5) this.next(); else if (this.step === 2 && g.swing > 0 && this.stepT > 1) this.next(); else if (this.step < 3 && this.stepT > 14) this.next();
    this.tip.hidden = this.step === 3 && this.stepT > 9; this.tip.textContent = TIPS[this.step];
    const left = this.foes.filter(f => !f.dead), walking = this.step >= 3;
    for (const f of this.foes) {
      if (!f.dead) { f.p.x += (walking ? 1.8 : 1) * dt; if (f.p.x > LOSE) { void this.die('The giants reached UW'); return; } }
      f.update(dt, walking ? 1.8 : 1); if (f.dead) continue;
      // the kill: a swing near the nape, with a small pull toward it
      const d = chest.distanceTo(f.nape);
      if (g.swing > 0 && d < 30) { if (d < 14) { this.slay(f); continue; } g.v.lerp(f.nape.clone().sub(chest).normalize().multiplyScalar(48), damp(7, dt)); }
      // swatting at whatever buzzes past their hands and face
      f.cool -= dt; const near = Math.min(...f.caps.slice(2, 7).map(c => gap(p, c)));
      if (walking && f.wind <= 0 && f.cool <= 0 && near < 18) { f.wind = 1.1; f.g.go('raise', .8); G.snd.rage('growl'); }
      else if (f.wind > 0 && (f.wind -= dt) <= 0) { f.g.go('smash', .18); f.cool = 6; G.snd.rage('swing'); void this.run(.25).then(() => { if (this.ph === 'fight' && !f.dead && Math.min(...f.caps.slice(2, 7).map(c => gap(p, c))) < 8) { g.v.add(p.clone().sub(f.nape).setY(0).normalize().multiplyScalar(30)); this.hurt(); } }); void this.run(1.6).then(() => { if (!f.dead) f.g.go('look', .7); }); }
    }
    if (g.blades < 1) g.reloadNow(); const danger = left.some(f => f.wind > 0 && p.distanceTo(f.nape) < 60); this.tip.classList.toggle('hot', danger); if (danger) { this.tip.hidden = false; this.tip.textContent = 'Swat coming. Get away from the hands'; }
    this.stat.textContent = `Giants ${left.length}  ·  ${'♥'.repeat(Math.max(0, this.hp))}  ·  Blades ${g.blades}${g.blades ? '' : ` (${I.label('sense')})`}`; (this.gas.firstChild as HTMLElement).style.width = `${g.gas}%`;
    if (!this.foes.some(f => !f.dead) && this.ph === 'fight') void this.finale();
  }
  private next() { this.step++; this.stepT = 0; G.snd.ui('click'); }
  private slay(f: Colossus) { f.kill(); this.shake = .8; this.gear.gas = Math.min(100, this.gear.gas + 40); G.snd.rage('crack'); G.snd.hero('boom'); this.gear.v.y = Math.max(this.gear.v.y, 14); if (this.step < 3) { this.step = 3; this.stepT = 0; } }

  // ---------------- Oron
  private async finale() {
    this.ph = 'cut'; this.hud.hidden = this.tip.hidden = true; await this.run(2.6, (_k, dt) => { this.gear.v.multiplyScalar(Math.exp(-2 * dt)); this.gear.v.y = 4; this.seaField.move(this.gear.v.clone().multiplyScalar(dt), this.gear.v); for (const f of this.foes) f.update(dt, 0); });
    await G.ui.fade(true); this.gear.land(); this.gear.show(false); const P = G.player; P.mode = 'busy'; P.person.root.visible = false; this.curtain(true); this.foes.forEach(f => f.hide()); if (this.bus) this.bus.visible = false; P.carry(SEA_X, this.sea + 30, SEA_Z + 60);
    const S = this.sea, at = (x: number, y: number, z: number) => new V(SEA_X + x, S + y, SEA_Z + z);
    const K = 46, oron = await Person.make({ ...ORON, h: K }), ob = band('#111318'); oron.root.rotation.y = Math.PI / 2; oron.root.position.copy(at(-520, -12, 0)); oron.play('Jog_Fwd_Loop'); oron.root.traverse(o => { o.frustumCulled = false; }); G.scene.add(oron.root, ob); this.extras.push(oron.root, ob);
    await G.ss.init(); const hero = G.ss.hero!; const [dog, bob] = await Promise.all([DogBody.make(), BobBody.make(G.scene)]); dog.root.visible = false; dog.root.rotation.order = 'YXZ'; bob.visible = false; G.scene.add(dog.root); this.extras.push(dog.root, bob.person.root, bob.capeMesh, ...bob.clasps);
    await G.r.compileAsync(G.scene, G.cam).catch(() => undefined);
    const tick = (dt: number) => { oron.update(dt * .55); wearBand(oron, ob, K); if (dog.root.visible) dog.update(dt); };
    this.shot(at(60, 40, 160), at(-300, 40, 0), 50); await G.ui.fade(false);
    await this.line('Zoke', 'That’s Oron.', 2.4, (k, dt) => { oron.root.position.x = SEA_X - 520 + k * 130; tick(dt); });
    await this.line('Oron', 'Brother!', 2.2, (k, dt) => { oron.root.position.x = SEA_X - 390 + k * 110; tick(dt); this.shake = .25; });
    const ox = -280, stop = (dt: number) => { tick(dt); };
    // the team arrives
    hero.visible = true; hero.go('fly', .1); const h0 = at(60, 90, 90), h1 = at(ox + 60, 78, 16); this.shot(at(ox + 260, 80, 150), at(ox, 60, 0), 55);
    await this.line('Siddarth', 'I’ve got this one.', 2.4, (k, dt) => { hero.root.position.lerpVectors(h0, h1, k * k * (3 - 2 * k)); hero.root.rotation.set(0, -Math.PI / 2 - .2, 0); hero.update(dt); this.cam!.t.lerpVectors(hero.root.position, at(ox, 65, 0), k); stop(dt); });
    dog.root.visible = true; dog.root.scale.setScalar(1); dog.root.position.copy(at(ox + 55, -2, -28)); dog.root.rotation.set(0, -Math.PI / 2 + .4, 0); this.shot(at(ox + 120, 26, 10), at(ox + 30, 22, -14), 55);
    await this.line('Husk', 'Woof!', 2.4, (k, dt) => { dog.root.scale.setScalar(1 + 34 * k * k); dog.speed = 0; dog.wag = 1; dog.jaw = k < .6 ? 1 : .3; stop(dt); hero.update(dt); });
    const bp = bob.person.root; bob.visible = true; for (const c of bob.clasps) c.visible = false; bp.position.copy(at(ox + 50, -4, 30)); bp.rotation.y = -Math.PI / 2 - .3; bob.person.play('Dance_Loop');
    const grow = (k: number, dt: number) => { bp.scale.setScalar(k); bob.capeMesh.scale.setScalar(k); bob.person.update(dt); bob.capeMesh.position.copy(bp.position); };
    this.shot(at(ox + 125, 32, 5), at(ox + 30, 30, 18), 55);
    await this.line('Bob', 'Mongoose time!', 2.2, (k, dt) => { grow(1 + 34 * k, dt); stop(dt); hero.update(dt); dog.update(0); });
    // the takedown
    this.shot(at(ox + 150, 55, 95), at(ox, 40, 0), 52); const d0 = dog.root.position.clone(), b0 = bp.position.clone(); dog.speed = 6; bob.person.play('Sprint_Loop');
    await this.run(1.5, (k, dt) => { dog.root.position.lerpVectors(d0, at(ox + 12, -2, -10), k); bp.position.lerpVectors(b0, at(ox + 12, -4, 14), k); grow(35, dt); hero.root.position.lerpVectors(h1, at(ox + 130, 100, 0), k); hero.update(dt); stop(dt); });
    bob.person.play('Punch_Jab'); hero.go('fly', .1); const h2 = hero.root.position.clone(), head = at(ox + 6, 72, 0); G.snd.hero('launch');
    await this.run(.7, (k, dt) => { hero.root.position.lerpVectors(h2, head, k * k * k); hero.root.rotation.set(0, -Math.PI / 2, 0); hero.update(dt); grow(35, dt); stop(dt); });
    G.snd.hero('boom'); G.snd.rage('crack'); this.shake = 1.4; G.ss.fx.impact(head.x, head.y, head.z); oron.play('Hit_Knockback', .05);
    await this.line('Oron', 'No!', 2.4, (k, dt) => { oron.root.rotation.order = 'YXZ'; oron.root.rotation.x = -k * k * 1.45; oron.root.position.y = S - 12 - Math.max(0, k - .7) * 30; tick(dt); ob.visible = k < .3; grow(35, dt); hero.root.position.y += dt * 8; hero.update(dt); G.ss.fx.update(dt); });
    G.snd.hero('boom'); this.shake = 1.2; bob.person.play('Dance_Loop');
    await this.run(3, (_k, dt) => { oron.root.position.y -= 14 * dt; tick(dt); grow(35, dt); hero.update(dt); dog.wag = 1; dog.update(dt); G.ss.fx.update(dt); });
    G.s.stats.odm = 1; hero.visible = false; G.snd.ui('mission');
    await this.home(); this.ph = 'idle'; void G.game.save(); G.ui.banner('UW is safe', 'ODM gear is yours. Z puts it on.');
  }

  // ---------------- earned gear on campus
  private campus: Field = {
    range: 75, top: 34,
    cast: (from, dir, max) => { const hit = G.phys.castRay(new G.R.Ray(from, dir), max, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD)); if (!hit) return null; const q = from.clone().addScaledVector(dir, hit.timeOfImpact); return () => q; },
    move: (d, v) => {
      const P = G.player, was = this.tmp.copy(P.p); const x0 = was.x, y0 = was.y, z0 = was.z; P.move(d); const dt = d.length() / (v.length() || 1);
      if (dt > 0) { const ax = (P.p.x - x0) / dt, ay = (P.p.y - y0) / dt, az = (P.p.z - z0) / dt; if (Math.abs(ax) < Math.abs(v.x) * .5) v.x = ax; if (Math.abs(az) < Math.abs(v.z) * .5) v.z = az; if (Math.abs(ay) < Math.abs(v.y) * .5) v.y = ay; }
      return P.ground;
    },
  };
  private wear(dt: number) {
    const P = G.player, g = this.gear, I = G.input; if (!this.owned) return;
    const barred = G.royale.on || G.mog.on || G.chess.on || G.ss.flying || P.mode === 'vehicle' || P.mode === 'sit';
    if (!barred && !G.ui.blocking && !G.game.scene && I.down.has('KeyZ') && !this.z) { g.show(!g.worn); G.snd.ui('click'); } this.z = I.down.has('KeyZ');
    if (barred || G.game.scene) { if (g.worn) { this.was = true; g.show(false); } return; } if (this.was) { this.was = false; g.show(true); }
    if (!g.worn) return; if (g.blades < 1) g.blades = 8;
    // E still talks and opens things when there is something in reach
    const busy = !g.flying && G.game.prompts.some(q => q.key !== 'ride'); if (busy) I.down.delete(I.keys.use);
    g.update(dt, this.campus); if (!g.flying) g.gas = Math.min(100, g.gas + 30 * dt); if (g.flying && G.world.outside(P.p.x, P.p.z)) g.land();
  }
  private z = false; private was = false;

  update(dt: number) {
    if (this.wasAir !== this.air) { this.wasAir = this.air; document.querySelector('#ui .hud')?.classList.toggle('off', this.air); }
    this.water.visible = this.air && Math.abs(G.player.p.x - SEA_X) < 3000;
    for (const j of [...this.jobs]) if (j.f(dt)) { this.jobs.splice(this.jobs.indexOf(j), 1); j.ok(); }
    this.shake = Math.max(0, this.shake - dt * .9);
    const z = this.zoke; if (z) {
      const near = !G.royale.on && !G.chess.on && !G.mog.on && this.ph !== 'fight' && Math.hypot(z.root.position.x - G.player.p.x, z.root.position.z - G.player.p.z) < 160; z.root.visible = this.zb.visible = near; this.bang.visible = near && this.ph === 'idle';
      if (near) { z.update(dt); wearBand(z, this.zb); this.bang.position.set(this.spot.x, this.spot.y + 2.55 + Math.sin(G.t * 3) * .08, this.spot.z); if (this.ph === 'idle') z.root.rotation.y += angDiff(z.root.rotation.y, Math.atan2(G.player.p.x - this.spot.x, G.player.p.z - this.spot.z)) * damp(3, dt); }
    }
    if (this.ph === 'fight') { if (!G.ui.blocking) this.fight(dt); }
    else if (this.ph === 'idle') this.wear(dt);
    else if (this.gear.worn) { if (this.ph === 'cut' && this.gear.flying) this.gear.update(dt, this.seaField); else this.gear.update(0, this.seaField); }
    if (this.ph === 'cut' && this.foes[0]?.g.root.visible) for (const f of this.foes) if (!this.gear.flying) f.update(dt, 0);
  }
  camera(dt: number) {
    const c = G.cam, s = this.shake;
    if (this.cam) { c.position.copy(this.cam.p); c.up.set(0, 1, 0); c.lookAt(this.cam.t); if (c.fov !== this.cam.fov) { c.fov = this.cam.fov; c.updateProjectionMatrix(); } }
    else if (!this.gear.camera(dt)) return false;
    if (s > 0) { c.rotateZ(Math.sin(G.t * 47) * s * .012); c.rotateX(Math.sin(G.t * 39) * s * .012); } c.updateMatrixWorld(); return true;
  }
}
