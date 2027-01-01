/** Ride Home from Mars. Whoever the lightning threw up here meets the people who live in the crater, and together they build a spaceship out of everything the storms have ever taken from campus.
 * The rules, and where everything lies, are in server/mars.js. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { BOARD_MS, CAMP, DOWN, ENGINE, GRAB, HOME_MS, MARS, PAD, PARTS, RACK, SEAT, SIGN, TANK, TUGS, devil, partAt, rover, type MarsState } from '../../../server/mars.js';
import type { Prompt } from '../../game/game';
import type { Person } from '../../npc/chars';
import type { SideMissions } from '../missions';
import { div, ease, part, type Dust, type Pins, type Stage } from '../kit';
import { reach } from '../pilchuck/moves';
import { Martian } from './folk';
import { Planet } from './planet';
import { Rover, Ship, piece, village } from './ship';
import { Weather } from './weather';

const V = THREE.Vector3, v3 = (x: number, y: number, z: number) => new V(x, y, z), UP = v3(0, 1, 0), pick = <T,>(a: readonly T[]) => a[(Math.random() * a.length) | 0];
const WHAT = ['rover engine', 'lecture hall seat', 'soda tank', 'bike rack', 'bus stop sign'], GET = ['Pull the engine off the rover', 'Ask Elder Oob for the seat', 'Pick up the soda tank', 'Pick up the bike rack', 'Grab the bus stop sign'], FIT = ['Bolt on the engine', 'Screw down the seat', 'Strap on the soda tank', 'Weld on the bike rack', 'Put up the bus stop sign'];
const DONE = ['Moxu|It turns on. I did not touch anything.', 'Moxu|The pilot seat has a little desk! For piloting!', 'Gleeb|That is the fuel tank now. Do not shake it.', 'Gleeb|Fins. Now it looks fast even when it is parked.', 'Moxu|Now the ship knows where it stops.'];
type Who = 'gleeb' | 'moxu' | 'pip' | 'dozz' | 'oob';
const TALKS: Record<Who, string[]> = {
  gleeb: ['You are the fourth one this century.', 'I learned engineering from a wet lab manual. Page six was missing.', 'What is a midterm? We get so many of them.', 'If it falls off, it was decoration.'],
  moxu: ['I have flown this ship eleven times. In my head.', 'Up is easy. It is the other one I worry about.', 'Is it true you have ducks?', 'I have been practicing parallel parking.'],
  pip: ['You fell so good!', 'Can I keep your shoes?', 'I have a scooter. It says I owe four thousand dollars.', 'Do it again!'],
  dozz: ['Bikes. Always bikes.', 'I sort the umbrellas by sadness.', 'Someone up there keeps losing left gloves.', 'This one still had homework in it.'],
  oob: ['I was here before the sky had bikes in it.', 'I hold a degree now. It landed on me.', 'Sit down. No, not here.'],
};
/** Seconds into the flight. */
const T = { shut: 2.6, count: 3.4, go: 8.4, space: 14.6, fire: 22.2, white: 25.4, sky: 26.6, down: 31.8 };

export class Martians {
  planet = new Planet(); sky: Weather; private folk = {} as Record<Who, Martian>; private ship?: Ship; private rover?: Rover; private bits: THREE.Group[] = []; private built = false; private hud = div('ttn'); private stat = div('ttnstat'); private bar = div('ttngas');
  private going = false; private met = false; private want = false; private barkT = 4; private had: number[] = []; private paid = 0; private phase = ''; private tugT = 0; private dizzy = 0; private jig = 0; private home = false; private first = false; private loading = false; private aboard = false; private seated: string[] = []; private hush = 0; /** The way the camera looked when the player came down: they gather on the far side. */ private side = 0;
  constructor(private M: SideMissions, private st: Stage, private dust: Dust, private fire: Dust, private pins: Pins) {
    this.sky = new Weather(M, this.planet, dust, fire); this.sky.landed = () => { this.side = G.player.cy; this.met = false; this.hush = 3.5; this.want = !!this.s && this.s.phase !== 'win' && this.s.phase !== 'fly'; }; this.planet.more = () => this.make();
    this.bar.append(document.createElement('i')); this.hud.append(div('ttnobj', 'Build a ship and fly home'), this.stat, this.bar); this.hud.hidden = true; document.querySelector('#ui')!.append(this.hud); st.pitch.set('Moxu', 1.4); st.pitch.set('Gleeb', 1.3);
  }
  get s() { return this.M.s.mars as MarsState | null; }
  get inIt() { return this.M.mine === 'mars'; }
  /** On Mars, or far enough on the way there that campus is gone. */ get there() { return this.planet.on; }
  get flung() { return !!this.sky.leg; }
  /** In the ship, which the referee allows to be fast. */ get riding() { return this.st.live; }
  get busy() { return this.flung || this.st.live; }
  get hour(): number | undefined { return this.planet.on ? 15.4 : this.st.live && this.s?.phase !== 'build' ? 12.5 : undefined; }
  /** Throws the player up here, as lightning would. */
  zap() { return this.sky.zap(); }
  owns(id: string) { return this.st.live && this.seated.includes(id); }
  private w(x: number, z: number, up = 0) { return v3(MARS.x + x, this.planet.ground(x, z) + up, MARS.z + z); }
  private make() {
    if (this.built) return; this.built = true; village(this.planet); this.ship = new Ship(); this.rover = new Rover(); this.bits = PARTS.map((_, i) => { const g = piece(i); g.visible = false; G.scene.add(g); return g; });
    const F = this.folk; F.gleeb = new Martian('Gleeb', { skin: '#5fae9c', belly: '#cfe3bd', spot: '#2f6f78', h: 1.14, wide: 1.02, seed: 5, pitch: 1.15, wear: 'goggles' }); F.moxu = new Martian('Moxu', { skin: '#a583c4', belly: '#f0d9cf', spot: '#5b3f8c', h: 1.04, wide: .92, seed: 21, pitch: 1.35, wear: 'beanie' }); F.pip = new Martian('Pip', { skin: '#8fbf5d', belly: '#f1ebb5', spot: '#4d7f3a', h: .74, wide: 1.06, seed: 40, pitch: 1.8, wear: 'cone' }); F.dozz = new Martian('Dozz', { skin: '#d98f5e', belly: '#f6dfb8', spot: '#9a4f36', h: 1.34, wide: 1.22, seed: 63, pitch: .8, wear: 'scarf' }); F.oob = new Martian('Elder Oob', { skin: '#9fb0c4', belly: '#e6e2d8', spot: '#61718c', h: .98, wide: 1.1, seed: 88, pitch: 1, wear: 'grad' });
    for (const [k, x, z] of [['gleeb', PAD.x - 2.4, PAD.z + 3.4], ['moxu', 3, 6], ['pip', 5, 14], ['dozz', -5, -10], ['oob', PARTS[SEAT].x, PARTS[SEAT].z]] as const) F[k].pos.copy(this.w(x, z));
  }
  /** Everything of Mars is on or off together. */
  private show(on: boolean) { for (const f of Object.values(this.folk)) f.root.visible = on; if (this.ship) this.ship.root.visible = on; if (this.rover) this.rover.root.visible = on; if (!on) for (const b of this.bits) b.visible = false; }

  // ---------------- coming and going
  private get slot() { return Math.max(0, this.s?.team.findIndex(t => t.id === this.M.id) ?? 0); }
  begin() { G.snd.ui('mission'); this.had = [...this.s?.parts ?? []]; this.phase = this.s?.phase ?? ''; G.ui.banner('Ride Home from Mars', 'Five parts, one ship'); }
  end() { this.hud.hidden = true; const st = this.st.live; this.free(); this.st.close(); if (st && this.planet.on || this.home) void this.back(); this.home = false; this.show(this.planet.on); }
  private free() { const P = G.player; if (!this.aboard) return; this.aboard = false; P.person.root.visible = true; P.person.root.rotation.set(0, P.yaw, 0); P.mode = 'foot'; P.col.setEnabled(true); P.first = this.first; P.person.play('Idle_Loop', .1); }
  private take() { const P = G.player; if (this.aboard) return; this.aboard = true; if (G.veh.cur) G.veh.leave(true); this.first = P.first; P.first = false; P.mode = 'busy'; P.speed = 0; P.col.setEnabled(false); }
  /** Back to Red Square without a flight. */
  private async back() { if (this.going) return; this.going = true; try { await G.ui.fade(true); this.free(); this.planet.leave(); this.show(false); await this.arrive(DOWN.x + (this.slot % 4) * 1.4 - 2, DOWN.z + 5); await G.ui.fade(false); G.input.lock(); } finally { this.going = false; } }
  private async arrive(x: number, z: number) { const P = G.player; P.teleport(x, G.world.T.at(x, z) + .1, z, 0); for (let i = 0; i < 120 && !G.world.ready(x, z); i++) await new Promise(r => setTimeout(r, 100)); P.teleport(x, G.world.T.at(x, z) + .1, z, 0); P.unsink(); }

  // ---------------- talking and doing
  prompts(L: Prompt[]) {
    const P = G.player, p = P.p, s = this.s; if (!this.planet.on || this.busy || P.mode !== 'foot' || this.going) return; const near = (x: number, z: number) => Math.hypot(p.x - MARS.x - x, p.z - MARS.z - z), F = this.folk;
    if (!this.inIt || !s) { for (const k of ['gleeb', 'moxu', 'pip', 'dozz'] as const) { const d = Math.hypot(p.x - F[k].pos.x, p.z - F[k].pos.z); if (d < 3) L.push({ label: `Talk to ${F[k].name}`, go: () => void this.talk(F[k]), d: d - 1 }); } return; }
    const mine = s.held.indexOf(this.M.id);
    if (s.phase === 'build') {
      if (mine >= 0) { if (near(PAD.x, PAD.z) < 8) L.push({ label: FIT[mine], go: () => void this.fit(mine), d: -1 }); return; }
      PARTS.forEach((_, i) => { if (s.parts[i]) return; const a = partAt(i, this.M.now), d = near(a[0], a[1]); if (i === RACK && s.tug < TUGS) { if (d < GRAB) L.push({ label: 'Pull the bike rack out (tap fast)', go: () => this.tug(), d: d - 1 }); } else if (d < (i === ENGINE ? 3.4 : i === SIGN ? 6.5 : i === RACK ? 4 : i === SEAT ? 3 : 2.6) && Math.abs(p.y - this.w(a[0], a[1]).y) < 3.5) L.push({ label: GET[i], go: () => void this.grab(i), d: d - 1 }); });
    } else if (s.phase === 'fuel') { if (near(PAD.x, PAD.z) < 7.5) L.push({ label: 'Pump (tap fast)', go: () => this.pump(), d: -1 }); }
    else if (s.phase === 'board' && !s.in.includes(this.M.id) && near(PAD.x, PAD.z) < 7) L.push({ label: 'Climb in', go: () => { G.snd.ui('good'); void this.M.op({ k: 'mars', op: 'board' }); }, d: -1 });
    for (const k of ['gleeb', 'moxu', 'pip', 'dozz'] as const) { const d = Math.hypot(p.x - F[k].pos.x, p.z - F[k].pos.z); if (d < 2) L.push({ label: `Talk to ${F[k].name}`, go: () => { P.face(F[k].pos.x, F[k].pos.z); F[k].say(pick(TALKS[k])); }, d: d + 6 }); }
  }
  private async talk(f: Martian) {
    if (this.going) return; this.going = true; const on = this.s && this.s.phase !== 'win' && this.s.phase !== 'fly', P = G.player; P.face(f.pos.x, f.pos.z); try {
      const been = (G.s.stats.mars ?? 0) > 0, L = been ? [`${f.name}|You came back! Same way? Same lightning?`, `${f.name}|The ship fell apart when we parked it. So, same five parts.`] : [`${f.name}|You came down so fast. Are your bones still in order?`, 'me|Is this Mars?', `${f.name}|You call it that. We call it “where the bikes land.”`, `${f.name}|Every big storm over your school throws something up here. Scooters, umbrellas, a seat from a lecture hall. Now you.`, `${f.name}|We are building a ship out of it, so we can bring you back. It still needs five parts. Help us find them?`];
      this.chat(f, 9); const i = await G.ui.dialogue(on ? [...L.slice(0, been ? 1 : 4), `${f.name}|The others from your school are already working on it. Go help them!`] : L, f.name, [on ? 'I’ll help them' : 'Let’s build it', 'Can you just send me home?', 'Give me a minute']);
      if (i === 0) await this.join(); else if (i === 1) { await G.ui.dialogue([`${f.name}|Dozz can throw you. He has never hit the school.`, `${f.name}|He hit the lake once. That is close, no?`], f.name, ['Fine. Throw me.']); G.snd.hero('launch'); this.going = false; await this.back(); }
    } finally { this.going = false; G.input.lock(); }
  }
  private async join() { this.want = false; const s = this.s, on = s && s.phase !== 'win'; if (!await this.M.op({ k: 'mars', op: on ? 'join' : 'start' }) && !on && this.s) await this.M.op({ k: 'mars', op: 'join' }); }
  private chat(f: Martian, sec: number) { f.chatter(sec); f.act = 'talk'; }
  private async grab(i: number) {
    if (this.going) return; this.going = true; const P = G.player, F = this.folk; try {
      if (i === SEAT) { P.face(F.oob.pos.x, F.oob.pos.z); this.chat(F.oob, 6); const k = await G.ui.dialogue(['Elder Oob|This is my chair. It fell on my house in the year of the long wind.', 'Elder Oob|It has gum under it from before you were born.', 'me|We need it for the ship.', 'Elder Oob|Then answer me one thing. Which school is the better one?'], 'Elder Oob', ['Washington', 'Washington State', 'They are both good']); await G.ui.dialogue([k === 0 ? 'Elder Oob|Correct. Take it. Mind the gum.' : k === 1 ? 'Elder Oob|A cougar once landed here. We do not speak of it. Take the chair and go.' : 'Elder Oob|A coward’s answer, but polite. Take it.'], 'Elder Oob'); F.oob.act = 'idle'; G.input.lock(); }
      if (!await this.M.op({ k: 'mars', op: 'take', i })) { G.ui.toast(i === SEAT ? 'Someone else got the seat first' : 'It got away. Try again.', 'warn'); return; }
      G.snd.ui('good'); P.person.once('PickUp_Table', undefined, 1.4); if (i === SIGN) { G.ui.toast('The dust devil objects', 'note'); G.rag.launch(v3((Math.random() - .5) * 9, 11, (Math.random() - .5) * 9)); } else if (i === ENGINE) { G.ui.toast('The rover has not noticed', 'note'); }
    } finally { this.going = false; }
  }
  private tug() { if (G.t - this.tugT < .1) return; this.tugT = G.t; const P = G.player, r = this.w(PARTS[RACK].x, PARTS[RACK].z); P.face(r.x, r.z); P.shake = Math.max(P.shake, .2); G.snd.gym('grunt', .35 + Math.random() * .3); this.dust.burst(r.x, r.y + .2, r.z, 5, 1.6, { s: .4, e: 1.4, T: 1, c: [.5, .26, .14], a: .6, drag: 1 }, .8); void this.M.op({ k: 'mars', op: 'tug' }); }
  private pump() { if (G.t - this.tugT < .1) return; this.tugT = G.t; this.jig = 1; const P = G.player; P.face(MARS.x + PAD.x, MARS.z + PAD.z); G.snd.kitchen('hiss', .4); G.snd.water('gulp'); void this.M.op({ k: 'mars', op: 'pump' }); }
  private async fit(i: number) { if (this.going) return; this.going = true; try { const P = G.player; P.face(MARS.x + PAD.x, MARS.z + PAD.z); P.person.once('PickUp_Table', undefined, 1.2); await this.M.op({ k: 'mars', op: 'fit' }); } finally { this.going = false; } }

  // ---------------- every frame
  update(dt: number) {
    this.sky.update(dt); if (this.planet.on && (G.royale.on || G.titan.on)) { this.sky.stop(); this.free(); this.st.close(); this.planet.leave(); this.show(false); this.hud.hidden = true; return; }
    if (this.sky.leg === 'down' || this.planet.on && !this.sky.leg && !this.st.live) { if (this.ship && !this.ship.root.visible) { this.show(true); this.park(); } }
    const s = this.s; if (this.inIt && s) { if (s.phase !== this.phase) this.turn(this.phase = s.phase); if (s.phase === 'fly' || s.phase === 'win') { this.scene(s, dt); this.move(dt); return; } }
    if (!this.planet.on || !this.built || this.sky.leg === 'space') { this.hud.hidden = true; return; }
    if (this.want && !this.sky.leg && !G.rag.down && !this.going) { this.want = false; void this.join(); } this.live(s, dt); this.move(dt);
  }
  private park() { const p = this.w(PAD.x, PAD.z, .24); this.ship!.root.position.copy(p); this.ship!.root.rotation.set(0, .5, 0); }
  private move(dt: number) { for (const f of Object.values(this.folk)) f.update(dt); }
  /** The mission has moved on. */
  private turn(ph: string) { const F = this.folk; if (ph === 'fuel') { G.snd.roy('fanfare'); F.gleeb.say('It is a ship! Now we fill it. Everybody on the hose!'); G.ui.banner('The ship is whole', 'Pump it full of cold brew'); } else if (ph === 'board') { G.snd.roy('fanfare'); F.moxu.say('Everybody in! I am driving!'); G.ui.banner('Ready to fly', 'Climb in'); } this.hush = 5; }
  private live(s: MarsState | null, dt: number) {
    const P = G.player, p = P.p, F = this.folk, ship = this.ship!, now = this.M.now, me = this.M.id, on = !!s && s.phase !== 'win', ph = on ? s!.phase : 'wait', pts = on ? s!.parts : [0, 0, 0, 0, 0], floor = (f: Martian) => { f.pos.y = this.planet.at(f.pos.x, f.pos.z)!; };
    ship.fit(i => pts[i] === 2); ship.update(dt, ph === 'board' ? 1 : .15); { const [x, z, yaw] = rover(now); this.rover!.put(MARS.x + x, MARS.z + z, yaw, this.planet, dt, pts[ENGINE] === 0); if (Math.random() < dt * 9) this.dust.add({ x: MARS.x + x, y: this.rover!.root.position.y + .1, z: MARS.z + z, vy: .4, s: .4, e: 1.8, T: 1.8, c: [.5, .27, .15], a: .35 }); }
    // the dust devil: a leaning column that throws people who walk into it
    const [dx, dz] = devil(now), D = this.w(dx, dz); for (let i = Math.floor(dt * 170 + Math.random()); i > 0; i--) { const h = Math.random() ** 1.4 * 19, a = Math.random() * 6.283, r = .5 + h * .13, sp = 9; this.dust.add({ x: D.x + Math.cos(a) * r + Math.sin(now / 900) * h * .1, y: D.y + h, z: D.z + Math.sin(a) * r, vx: -Math.sin(a) * sp, vy: 2.5, vz: Math.cos(a) * sp, s: 1.1 + h * .08, e: 2 + h * .13, T: .8, c: h < 5 ? [.34, .17, .09] : [.42, .22, .12], a: .5 }); }
    { const q = Math.hypot(p.x - D.x, p.z - D.z); this.dizzy -= dt; if (q < 6 && P.mode === 'foot') { const a = Math.atan2(p.z - D.z, p.x - D.x), k = (1 - q / 6) * 26 * dt; P.v.x += -Math.sin(a) * k; P.v.z += Math.cos(a) * k; if (q < 1.3 && this.dizzy < 0) { this.dizzy = 6; G.snd.hero('whoosh'); G.rag.launch(v3(-Math.sin(a) * 6, 10, Math.cos(a) * 6)); } } }
    // the parts that are still out there
    this.bits.forEach((g, i) => { g.visible = false; if (pts[i] || i === ENGINE) return; g.visible = true; const a = partAt(i, now); g.rotation.set(0, 0, 0); g.position.copy(this.w(a[0], a[1])); if (i === SEAT) { g.rotation.y = 2.4; g.visible = true; } else if (i === TANK) g.rotation.set(.12, .6, .05); else if (i === RACK) { const k = on ? s!.tug / TUGS : 0, j = Math.sin(G.t * 40) * .02 * Math.max(0, 1 - (G.t - this.tugT) * 5); g.position.y += -.62 + k * .62; g.rotation.set(-.55 * (1 - k) + j, .7, .3 * (1 - k) + j); } else if (i === SIGN) { const a2 = G.t * 5.2; g.position.add(v3(Math.cos(a2) * 1.6, 1.6 + Math.sin(G.t * 1.7) * .9, Math.sin(a2) * 1.6)); g.rotation.set(Math.sin(G.t * 3) * .6, -a2, Math.cos(G.t * 2.3) * .5); } });
    // the people
    const face = P.person.root.position.clone().setY(p.y + 1.5), dP = (f: Martian) => Math.hypot(f.pos.x - p.x, f.pos.z - p.z), idle = (f: Martian, a: Martian['act'] = 'idle') => { f.act = a; if (dP(f) < 9) { f.gaze(face); if (dP(f) < 5 && a !== 'sit' && a !== 'hammer') f.turn(p.x, p.z, dt); } else f.gaze(null); }, job = (f: Martian, x: number, z: number, a: Martian['act'], at?: THREE.Vector3) => { const d = f.go(MARS.x + x, MARS.z + z, f.lk.h * 3.4, dt); f.act = d < .5 ? a : 'idle'; if (d < .5) { if (at) { f.turn(at.x, at.z, dt); f.gaze(at.clone().setY(at.y + 1.4)); } else idle(f, a); } else f.gaze(null); }, talking = G.ui.top === 'dialogue';
    const down = this.sky.leg === 'down' || G.rag.down, S = ship.root.position; if (talking) { for (const f of [F.gleeb, F.moxu, F.pip, F.dozz]) { f.gaze(face); f.turn(p.x, p.z, dt); if (f.act !== 'talk') f.act = 'idle'; } } else if (ph === 'wait') {
      // everyone runs over to see who fell out of the sky
      const L = [F.gleeb, F.pip, F.moxu, F.dozz], far = Math.hypot(p.x - MARS.x - CAMP.x, p.z - MARS.z - CAMP.z) > 75; L.forEach((f, i) => { const a = (i - 1.5) * .5 + Math.PI + this.side, r = down ? 4.4 : 2.7 + (i % 2) * .5; if (far) idle(f); else { const q = Math.hypot(f.pos.x - p.x, f.pos.z - p.z); if (q > r + 1.6) { f.act = 'idle'; f.go(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, 4.6 * f.lk.h, dt); f.gaze(face); } else idle(f, this.met || down ? 'idle' : f === F.pip ? 'cheer' : 'wave'); } });
      if (!this.met && !down && dP(F.gleeb) < 5) { this.met = true; F.gleeb.say('Another one! Hello! Are you broken?'); G.ui.banner('Mars', '140 million miles from your next class'); }
    } else if (ph === 'build') {
      job(F.gleeb, PAD.x + 2.5, PAD.z + 2.1, 'hammer', S); job(F.moxu, PAD.x - 1.5, PAD.z + 4.6, 'idle', this.st.live ? undefined : dP(F.moxu) < 8 ? face : S); const R = PARTS[RACK], help = !pts[RACK] && Math.hypot(p.x - MARS.x - R.x, p.z - MARS.z - R.z) < 26, r = this.w(R.x, R.z), ra = Math.atan2(MARS.x + R.x - p.x, MARS.z + R.z - p.z), pull = s!.tug > 0 && s!.tug < TUGS ? 'pull' : 'idle';
      job(F.dozz, help ? R.x + Math.sin(ra + .75) * 2 : R.x + 8, help ? R.z + Math.cos(ra + .75) * 2 : R.z + 9, help ? pull : 'idle', help ? r : undefined); if (help) job(F.pip, R.x + Math.sin(ra - .75) * 1.8, R.z + Math.cos(ra - .75) * 1.8, pull, r); else { const q = dP(F.pip); if (q > 40) { F.pip.pos.set(p.x - Math.sin(P.yaw) * 14, 0, p.z - Math.cos(P.yaw) * 14); } if (q > 3) { F.pip.act = 'idle'; F.pip.go(p.x - Math.sin(P.yaw + .6) * 1.7, p.z - Math.cos(P.yaw + .6) * 1.7, q > 8 ? 7 : 5, dt); F.pip.gaze(face); } else idle(F.pip, s!.held.includes(me) ? 'cheer' : 'idle'); }
    } else if (ph === 'fuel') { [F.gleeb, F.moxu, F.dozz, F.pip].forEach((f, i) => { const a = 1.1 + i * .62; job(f, PAD.x + Math.sin(a) * 3.5, PAD.z + Math.cos(a) * 3.5, s!.fuel > 0 || i === 0 ? 'pump' : 'idle', S); }); }
    else { [F.gleeb, F.pip, F.dozz].forEach((f, i) => job(f, PAD.x + 3.6 + i * .3, PAD.z + 3.4 + i * 1.3, i ? 'cheer' : 'wave', face)); const q = ship.seats[0].getWorldPosition(new V()); F.moxu.pos.copy(q); F.moxu.yaw = .5; F.moxu.act = 'wave'; F.moxu.gaze(face); }
    { const e = PARTS[SEAT]; F.oob.pos.copy(this.w(e.x, e.z)); if (pts[SEAT] === 0) { F.oob.yaw = 2.4; F.oob.pos.y += .02; if (F.oob.act !== 'talk' || !talking) idle(F.oob, 'sit'); } else { F.oob.pos.x += 1.2; F.oob.pos.y = this.w(e.x + 1.2, e.z).y; idle(F.oob); } } for (const f of [F.gleeb, F.pip, F.dozz]) floor(f); if (ph !== 'board') floor(F.moxu);
    this.hush -= dt; if ((this.barkT -= dt) < 0 && this.hush < 0 && !talking && !down && !G.ui.blocking) { this.barkT = 7 + Math.random() * 7; const near = (Object.keys(F) as Who[]).filter(k => dP(F[k]) < 7); if (near.length) { const k = pick(near); F[k].say(pick(TALKS[k])); } }
    // what changed since the last look
    if (on && this.inIt) pts.forEach((v, i) => { if (this.had[i] === v) return; const was = this.had[i]; this.had[i] = v; if (v === 2) { const a = ship.slotAt(i); this.fire.burst(a.x, a.y, a.z, 40, 5, { s: .09, e: .02, T: .9, c: [2.4, 1.6, .6], g: 3 }, 2); G.snd.crash(.35); G.snd.ui('good'); const [w, line] = DONE[i].split('|'); (w === 'Moxu' ? F.moxu : F.gleeb).say(line); this.hush = 4; } else if (v === 0 && was === 1) G.ui.toast(`The ${WHAT[i]} is back where it was`, 'note'); });
    // the list of what is missing
    this.hud.hidden = !this.inIt || !on; if (!this.hud.hidden) { const n = pts.filter(v => v === 2).length, mine = s!.held.indexOf(me); this.stat.textContent = ph === 'build' ? mine >= 0 ? `Carry the ${WHAT[mine]} to the ship  ·  ${n} of 5 fitted` : `${n} of 5 parts fitted  ·  missing: ${WHAT.filter((_, i) => pts[i] === 0).join(', ') || 'nothing, they are on the way'}` : ph === 'fuel' ? `Pump cold brew into the tank  ·  ${Math.round(s!.fuel * 100)}%` : s!.boardAt ? `Leaving in ${Math.max(0, Math.ceil((s!.boardAt + BOARD_MS - now) / 1000))}  ·  ${s!.in.length} of ${s!.team.length} on board` : 'Climb into the ship'; this.bar.hidden = !(ph === 'fuel' || ph === 'build' && s!.tug > 0 && s!.tug < TUGS); if (!this.bar.hidden) (this.bar.firstChild as HTMLElement).style.width = `${Math.round((ph === 'fuel' ? s!.fuel : s!.tug / TUGS) * 100)}%`;
      const pin = (id: string, a: THREE.Vector3, t: string) => { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d > 5) this.pins.put('ma' + id, a, `${t}  ${Math.round(d)} m`); }; if (ph !== 'build' || mine >= 0) pin('s', S.clone().setY(S.y + 6), 'Ship'); else PARTS.forEach((_, i) => { if (pts[i]) return; const a = partAt(i, now); pin('p' + i, this.w(a[0], a[1], i === SIGN ? 4 : 2.1), WHAT[i][0].toUpperCase() + WHAT[i].slice(1)); }); }
    // inside the ship already, waiting for the rest
    if (on && ph === 'board' && s!.in.includes(me)) { this.take(); this.seat(P.person, 1 + this.slot); } else if (this.aboard) this.free(); this.jig = Math.max(0, this.jig - dt * 5); if (this.jig > 0) ship.root.position.y = this.w(PAD.x, PAD.z, .24).y - Math.sin(this.jig * Math.PI) * .03;
  }
  /** Puts someone into one of the places under the glass. */
  private seat(p: Person, n: number) {
    const sh = this.ship!, o = sh.seats[n], R = p.root; if (!o) { R.visible = false; return; } const q = new THREE.Quaternion(); sh.root.updateMatrixWorld(true); o.getWorldPosition(R.position); sh.root.getWorldQuaternion(q); R.quaternion.copy(q); R.position.addScaledVector(v3(0, 1, 0).applyQuaternion(q), -.42); R.visible = true; p.play('Sitting_Idle_Loop', 0);
    if (p === G.player.person) { const c = sh.root.position; G.player.carry(c.x, c.y + 1.6, c.z); }
  }
  /** After everyone else has moved: the things people carry over their heads, and the seats. */
  late(dt: number) {
    const s = this.s; if (!this.built || !s) return; if (this.planet.on && !this.busy && s.phase === 'build') s.held.forEach((id, i) => { if (!id) return; const me = id === this.M.id, o = me ? null : G.others.map.get(id), p = me ? G.player.person : o?.person; if (!p || !me && !o?.seen) return; const g = this.bits[i], y = p.root.rotation.y, f = v3(Math.sin(y), 0, Math.cos(y)), side = v3(Math.cos(y), 0, -Math.sin(y)), h = p.bones.Head.getWorldPosition(new V()), loose = me ? G.rag.down : o!.s?.mode !== 'foot' || !o!.s.ground && o!.s.body; g.visible = true; g.rotation.set(0, y, 0);
      if (loose) { const b = p.bones.spine_02.getWorldPosition(new V()); g.position.copy(b).add(v3(.5, .3, .2)); g.rotation.set(G.t * 2, y, G.t * 1.4); return; } const T0 = h.clone().add(v3(0, .36, 0)); if (i === ENGINE || i === TANK || i === SIGN) { const L = i === SIGN ? .9 : .5; g.rotation.set(0, y, Math.PI / 2, 'YXZ'); g.position.copy(T0).addScaledVector(side, L).add(v3(0, i === SIGN ? .02 : .22, 0)); } else g.position.copy(T0).addScaledVector(f, i === RACK ? 0 : .05);
      for (const [a, m] of [['l', 1], ['r', -1]] as const) reach(p, a, T0.clone().addScaledVector(side, m * .27).add(v3(0, -.03, 0)), f, UP, .25, 1, side.clone().multiplyScalar(m).add(v3(0, .1, 0)).addScaledVector(f, .4)); });
    this.seated = s.phase === 'fly' || s.phase === 'board' ? s.in.filter(q => q !== this.M.id) : []; if (this.st.live && s.phase === 'fly') { this.seat(G.player.person, 1 + this.slot); for (const id of this.seated) { const o = G.others.map.get(id); if (o?.person) { this.seat(o.person, 1 + s.team.findIndex(t => t.id === id)); o.person.update(dt); } } }
  }

  // ---------------- the flight home
  private fade(on: boolean) { void G.ui.fade(on); }
  private scene(s: MarsState, dt: number) {
    this.hud.hidden = true; if (!this.built) { this.planet.build(); this.show(true); } const st = this.st, now = this.M.now, sh = this.ship!, F = this.folk; if (s.phase === 'win') { this.bye(s, (now - s.at) / 1000, dt); return; }
    const t = (now - s.flyAt) / 1000; st.open(t); this.take(); sh.fit(() => true); sh.update(dt, t < T.shut - 1.4 ? 1 : 0, t > T.go && t < T.white ? .6 : .1); sh.root.visible = true; F.moxu.root.visible = true; this.bits.forEach(b => { b.visible = false; });
    const crew = () => { sh.root.updateMatrixWorld(true); F.moxu.pos.copy(sh.seats[0].getWorldPosition(new V())); F.moxu.yaw = sh.root.rotation.y; F.moxu.act = t > T.go && t < T.go + 4 || t > T.fire ? 'cheer' : 'idle'; F.moxu.gaze(null); }, pad = this.w(PAD.x, PAD.z, .24);
    st.lines(t, [[.3, 2.6, 'Moxu', 'Doors closed. Seat belts would be next, if we had those.'], [T.count, 5, 'Moxu', 'Five. Four. Three.'], [5.1, 6.9, 'Moxu', 'What comes after three?'], [7, 8.3, 'Gleeb', 'JUST PRESS IT!'], [10.6, 13.4, 'Moxu', 'It works! Why does it work?'], [15.4, 18, 'Moxu', 'Left at the moon. I practiced this part.'], [19, 21.8, 'Moxu', 'That is your planet? It is very wet.'], [22.8, 25.2, 'Moxu', 'It is supposed to be on fire. Probably.'], [27.6, 30.4, 'Moxu', 'I see a big red square. I am aiming for the square!']]);
    if (t < T.space) {
      const up = t < T.go ? 0 : (t - T.go) ** 2.35 * 5.5, r = v3(Math.sin(G.t * 31), 0, Math.cos(G.t * 27)).multiplyScalar(t > T.count + 1.6 ? .02 + part(t, T.go - .6, T.go) * .03 : 0); this.planet.root.visible = true; sh.root.position.copy(pad).add(r); sh.root.position.y += up; sh.root.rotation.set(Math.sin(t * 2.1) * .03 * part(t, T.go, T.go + 1), .5 + part(t, T.go, T.space) * .7, Math.sin(t * 1.7) * .03 * part(t, T.go, T.go + 1)); crew(); this.jet(sh, t > T.go - .4 ? 1 : t > T.count + 1.6 ? .22 : 0, dt); if (t > T.go - 1.2) st.shake = Math.max(st.shake, t < T.go + 2 ? 1 : .4); if (t > T.go - .5 && t < T.go + 2.4) for (let i = 0; i < 5; i++) { const a = Math.random() * 6.283, q = 8 + Math.random() * 9; this.dust.add({ x: pad.x + Math.cos(a) * 1.5, y: pad.y + .4, z: pad.z + Math.sin(a) * 1.5, vx: Math.cos(a) * q, vy: .8 + Math.random() * 2, vz: Math.sin(a) * q, s: 1.4, e: 6, T: 2.8, c: [.55, .3, .17], a: .55, drag: .9 }); }
      const L = [F.gleeb, F.pip, F.dozz, F.oob]; L.forEach((f, i) => { const a = 1.25 + i * .2; f.pos.copy(this.w(PAD.x + Math.sin(a) * (8 + i % 2), PAD.z + Math.cos(a) * (8 + i % 2))); f.turn(pad.x, pad.z, dt); f.act = t < 7 ? 'wave' : i === 3 ? 'wave' : 'cheer'; f.gaze(sh.root.position.clone().setY(sh.root.position.y + 3)); }); const c = sh.root.position;
      if (t < T.count) { const y = .5 + Math.PI * .06, q = 10.4 - part(t, 0, T.count) * 2; st.shot(v3(pad.x + Math.sin(y) * q, pad.y + 2.6, pad.z + Math.cos(y) * q), pad.clone().add(v3(0, 2.9, 0)), 42); } else if (t < 5.1) { const e = sh.seats[0].getWorldPosition(new V()); st.shot(e.clone().add(v3(Math.sin(.75) * 2.9, .75, Math.cos(.75) * 2.9)), e.clone().add(v3(0, .5, 0)), 40); } else if (t < 7) { const e = sh.seats[0].getWorldPosition(new V()); st.shot(e.clone().add(v3(Math.sin(.2) * 2.1, .72, Math.cos(.2) * 2.1)), e.clone().add(v3(0, .68, 0)), 36); } else if (t < T.go) { const g = F.gleeb.pos; const o = new V().copy(pad).sub(g).setY(0).normalize(); st.shot(g.clone().addScaledVector(o, 2.6).add(v3(.5, 1.05, .2)), g.clone().add(v3(0, 1.0, 0)), 38); }
      else if (t < 11) { const g = this.w(PAD.x + 12.5, PAD.z + 6.5, 1.0); st.shot(g, c.clone().add(v3(0, 2.5, 0)), 58); } else { const a = .9 + (t - 11) * .12; st.shot(c.clone().add(v3(Math.sin(a) * 13, 7.5, Math.cos(a) * 13)), c.clone().add(v3(0, 1.5, 0)), 50); }
    } else if (t < T.white) {
      this.planet.root.visible = false; if (!this.planet.on) this.planet.enter(); const k = part(t, T.space, T.fire), u = this.planet.u, hot = part(t, T.fire, T.fire + 1.2), fd = v3(Math.sin(1.1), 0, Math.cos(1.1)); sh.root.position.set(MARS.x, 4000, MARS.z); sh.root.rotation.set(1.25 + .1 * Math.sin(t * .7), 1.1, Math.sin(t * .9) * .16, 'YXZ'); for (const f of [F.gleeb, F.pip, F.dozz, F.oob]) f.root.visible = false; crew(); F.moxu.root.quaternion.copy(sh.root.quaternion); this.jet(sh, .8, dt); u.earth.value.copy(fd).add(v3(0, -.12 - hot * .5, 0)).normalize(); u.eA.value = .05 + .16 * k ** 2 + .62 * hot ** 1.6; u.mars.value.copy(fd).multiplyScalar(-1).setY(-.12).normalize(); u.mA.value = .5 * (1 - k) ** 2 + .03; u.turn.value = t * .03; u.moon.value.copy(fd).applyAxisAngle(UP, .42 - .75 * k).setY(.16).normalize(); u.oA.value = .02 + .09 * k ** 2;
      if (Math.random() < dt * 60) { const o = sh.root.position; this.fire.add({ x: o.x + fd.x * 40 + (Math.random() - .5) * 50, y: o.y + (Math.random() - .5) * 40, z: o.z + fd.z * 40 + (Math.random() - .5) * 50, vx: -fd.x * 70, vy: 0, vz: -fd.z * 70, s: .07, e: .07, T: 1.2, c: [.8, .9, 1.1] }); }
      if (hot > 0) { st.shake = Math.max(st.shake, .4 + hot); for (let i = 0; i < 11; i++) { const a = Math.random() * 6.283, q = Math.random() * 2.2, o = sh.root.position, n = v3(-fd.z, 0, fd.x); this.fire.add({ x: o.x + fd.x * 5.6 + n.x * Math.cos(a) * q, y: o.y + 1.2 + Math.sin(a) * q, z: o.z + fd.z * 5.6 + n.z * Math.cos(a) * q, vx: -fd.x * 30 + n.x * Math.cos(a) * 7, vy: Math.sin(a) * 7, vz: -fd.z * 30 + n.z * Math.cos(a) * 7, s: .8 * hot, e: .2, T: .42, c: [2.4, .8 + Math.random() * .5, .22], a: .45 * hot }); } } const c = sh.root.position.clone().addScaledVector(fd, 2);
      if (t < 18.4) { const a = 1.1 + Math.PI - .75 + (t - T.space) * .1; st.shot(c.clone().add(v3(Math.sin(a) * 12, 4.2, Math.cos(a) * 12)), c.clone().addScaledVector(fd, 3), 46); } else if (t < T.fire) { const e = sh.seats[0].getWorldPosition(new V()); st.shot(e.clone().addScaledVector(fd, 4.6).add(v3(fd.z * 1.1, 1.5, -fd.x * 1.1)), e.clone().addScaledVector(fd, .5), 44); } else { const a = 1.1 + Math.PI - .5; st.shot(c.clone().add(v3(Math.sin(a) * 13, 5.5, Math.cos(a) * 13)), c.clone().addScaledVector(fd, 4), 54); } st.at(T.white - .7, t, () => this.fade(true));
    } else { this.home = false; this.campus(t, dt); F.moxu.root.rotation.set(0, sh.root.rotation.y, 0); crew(); }
    st.tick(t);
  }
  /** The last stretch, over the real campus. */
  private campus(t: number, dt: number) {
    const st = this.st, sh = this.ship!, g = G.world.T.at(DOWN.x, DOWN.z), k = part(t, T.sky, T.down), h = 260 * (1 - k) ** 2.1, wob = 1 - part(t, T.down - 1.2, T.down); if (this.planet.on) { this.planet.leave(); this.planet.root.visible = false; for (const f of [this.folk.gleeb, this.folk.pip, this.folk.dozz, this.folk.oob]) f.root.visible = false; if (this.rover) this.rover.root.visible = false; } sh.root.position.set(DOWN.x + Math.sin(t * 1.9) * 5 * (1 - k), g + .02 + h, DOWN.z + Math.cos(t * 1.5) * 4 * (1 - k)); sh.root.rotation.set(Math.sin(t * 2.6) * .12 * wob, 1.2 + (1 - k) * 2.4, Math.cos(t * 2.1) * .14 * wob); this.jet(sh, t < T.down ? 1 : 0, dt); G.player.carry(sh.root.position.x, sh.root.position.y + 1.6, sh.root.position.z);
    const ready = G.world.ready(DOWN.x, DOWN.z); if (!this.loading && !ready) this.loading = true; if (t > T.sky - .2 && ready && !this.landing) { this.landing = true; this.fade(false); } if (h < 14 && t < T.down) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, q = 6 + Math.random() * 6; this.dust.add({ x: DOWN.x + Math.cos(a), y: g + .3, z: DOWN.z + Math.sin(a), vx: Math.cos(a) * q, vy: .5 + Math.random(), vz: Math.sin(a) * q, s: 1, e: 4.5, T: 2.2, c: [.62, .6, .58], a: .4, drag: 1 }); } st.at(T.down, t, () => { G.snd.crash(1); G.snd.hero('boom'); st.shake = 1.4; }); st.shot(v3(DOWN.x + 15, g + 2.1, DOWN.z + 15), sh.root.position.clone().add(v3(0, 2.4, 0)), 52);
  }
  private landing = false;
  /** Goodbye on Red Square, and the ship leaves again. */
  private bye(s: MarsState, t: number, dt: number) {
    const st = this.st, sh = this.ship!, F = this.folk, P = G.player, g = G.world.T.at(DOWN.x, DOWN.z), END = HOME_MS / 1000 - 3; if (this.planet.on) { this.planet.leave(); this.planet.root.visible = false; if (this.rover) this.rover.root.visible = false; } this.bits.forEach(b => { b.visible = false; }); for (const f of [F.pip, F.dozz, F.oob, F.gleeb]) f.root.visible = false; sh.root.visible = F.moxu.root.visible = true; sh.fit(() => true); const up = t < END - 3 ? 0 : (t - END + 3) ** 2.4 * 5; sh.root.position.set(DOWN.x, g + .02 + up, DOWN.z); sh.root.rotation.set(0, 1.2 + part(t, END - 3, END + 3) * 2, 0); sh.update(dt, t < END - 4.6 ? 1 : 0); if (up > 0 || t > END - 3.4) this.jet(sh, 1, dt);
    F.moxu.root.rotation.set(0, F.moxu.yaw, 0); const out = v3(Math.sin(1.2), 0, Math.cos(1.2)), side = v3(out.z, 0, -out.x), i = this.slot, mine = v3(DOWN.x, 0, DOWN.z).addScaledVector(out, 7 + Math.floor(i / 5) * 1.1).addScaledVector(side, ((i % 5) - (Math.min(5, s.team.length) - 1) / 2) * 1.2), top = sh.seats[0].getWorldPosition(new V()); mine.y = G.world.T.at(mine.x, mine.z); if (up > 0 || t > END - 4.6) { F.moxu.pos.copy(top); F.moxu.yaw = sh.root.rotation.y; } else { F.moxu.pos.set(DOWN.x, g, DOWN.z).addScaledVector(out, 4.4); F.moxu.yaw = 1.2; } F.moxu.act = t < 1 ? 'cheer' : t < 7 ? 'talk' : 'wave'; F.moxu.gaze(mine.clone().setY(mine.y + 1.6));
    if (t < END) { st.open(t); if (G.world.ready(DOWN.x, DOWN.z) && !this.landing) { this.landing = true; this.fade(false); } if (!this.placed) { this.placed = true; P.person.root.rotation.set(0, 0, 0); P.carry(mine.x, mine.y, mine.z); } this.take(); P.carry(mine.x, mine.y, mine.z); P.yaw = 1.2 + Math.PI; P.person.root.visible = true; P.person.play(t > 8 ? 'Emote_Wave' : 'Idle_Loop', .2); st.lines(t, [[.6, 3.2, 'Moxu', 'We hit the square! I mean, we landed on the square.'], [3.5, 6.2, 'Moxu', 'If you see our bikes, they were your bikes. You can keep them.'], [6.5, 9, 'Moxu', 'Come back any time. You know, if the weather is bad.']]);
      const a = 1.2 + .5; if (t < 6.4) { const c = F.moxu.pos.clone().lerp(mine, .45); st.shot(c.clone().addScaledVector(side, 6.2).add(v3(0, 1.7, 0)).addScaledVector(out, .8), c.clone().add(v3(0, 1.15, 0)), 40); } else st.shot(v3(DOWN.x + Math.sin(a) * 17, g + 2.2, DOWN.z + Math.cos(a) * 17), sh.root.position.clone().add(v3(0, 2.6 + Math.min(up, 30) * .1, 0)), 48); st.tick(t); return; }
    if (st.live) { st.close(); this.free(); P.teleport(mine.x, mine.y + .05, mine.z, 1.2 + Math.PI); P.unsink(); P.cy = 1.2 + Math.PI * 2; P.cp = .12; this.reward(s); G.input.lock(); } if (up > 500) { sh.root.visible = F.moxu.root.visible = false; }
    if (t > HOME_MS / 1000 + 4 && !this.going) { this.landing = this.placed = false; this.M.leave(); }
  }
  private placed = false;
  private reward(s: MarsState) { if (this.paid === s.seed) return; this.paid = s.seed; const c = G.s.stats; c.mars = (c.mars ?? 0) + 1; const won = G.econ.reward('mars', '', 'Came home from Mars'); G.snd.roy('fanfare'); G.ui.banner('Home', `+$${won.money} and ${won.xp} XP. You missed one lecture.`); void G.game.save(); }
  /** Fire and smoke under the ship. */
  private jet(sh: Ship, k: number, dt: number) {
    G.snd.jets(k * .9); if (k <= 0) return; const o = sh.nozzle.getWorldPosition(new V()), d = v3(0, -1, 0).applyQuaternion(sh.root.getWorldQuaternion(new THREE.Quaternion())); for (let i = Math.floor(dt * 150 * k + Math.random()); i > 0; i--) { const j = v3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(5), v = d.clone().multiplyScalar(17 + Math.random() * 13).add(j), b = Math.random() < .3; this.fire.add({ x: o.x + j.x * .06, y: o.y, z: o.z + j.z * .06, vx: v.x, vy: v.y, vz: v.z, s: .75 * k, e: .1, T: .38, c: b ? [1.2, .7, 2.4] : [2.6, 1.3, .35], a: .75 }); } if (Math.random() < dt * 45 * k) { const v = d.clone().multiplyScalar(9); this.dust.add({ x: o.x + d.x * 2, y: o.y + d.y * 2, z: o.z + d.z * 2, vx: v.x + Math.random() - .5, vy: v.y, vz: v.z + Math.random() - .5, s: .8, e: 3.6, T: 1.9, c: [.4, .37, .36], a: .3 }); }
  }
  /** Light and air of wherever this is. Runs right after the sky of Earth has been worked out. */
  air() { const t = this.s && this.st.live && this.s.phase === 'fly' ? (this.M.now - this.s.flyAt) / 1000 : -1, [k, a] = t >= 0 ? t < T.white ? [1, 1 - ease(part(t, 11.2, T.space - .3))] : [0, 0] : this.sky.sky; this.planet.show(k, a); this.planet.light(k, a); }
  camera(dt: number) { return this.st.camera(dt); }
}
