/** The study-spot mission. Tamsin stands outside Odegaard with a cardboard sign and will literally pay you to find her a seat.
 * Five leads, five dead ends; then a rumor about free pizza empties the third floor, and there are not quite two minutes to get her into the window seat.
 * The rules, and how far she has walked, live in server/ode.js. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp } from '../core/ctx';
import { Person, type Look } from '../npc/chars';
import { Kit, KM } from '../world/kit';
import { armPose, endPose, handsAt } from '../vehicles/ride';
import { btn } from '../ui/dom';
import { HER, HUSH_MS, LEADS, LIB, RIVAL_MS, SCOUT_MS, SEAT, STOREY, WAY_LEN, WIN_MS, wayAt, type OdeState } from '../../server/ode.js';
import type { Prompt } from '../game/game';
import { bang, div, type Pins, type Stage } from './kit';
import type { SideMissions } from './missions';

const V = THREE.Vector3, TAMSIN: Look = { shape: 'f0', outfit: 1, hair: 2, skin: 4, tint: '#7d5fb8', pant: '#39404f', hairTint: '#74502f', h: .95 }, BRYCE: Look = { shape: 'm0', outfit: 2, hair: 1, skin: 0, tint: '#c9e0cf', pant: '#b7a98c', hairTint: '#cfa464', h: 1.03 };
const pick = <T>(L: readonly T[]) => L[Math.random() * L.length | 0], FACE = Math.PI / 2, FLOOR = ['first floor', 'second floor', 'third floor'], ft = (m: number) => `${Math.round(m * 3.281)} ft`, clock = (s: number) => `${Math.max(0, s) / 60 | 0}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
/** What each lead turns out to be: name for the marker, who speaks, a line under the name, and the words. */
const TALES: [string, string, string, string[]][] = [
  ['An empty chair', 'A jacket', 'On an empty chair', ['sign|The note on the jacket says “Back in 5 min”.', 'sign|It is dated October 2019.', 'sign|You lift one sleeve. Behind you, forty laptops stop typing.']],
  ['Someone packing up', 'A sleeping student', 'Not packing up', ['them|Zzz.', 'them|Zzz… carry the two… zzz.', 'sign|The student next to him whispers: “He sat down on Tuesday. We put a blanket on him. We think he is a sophomore.”']],
  ['An argument', 'Two people, one computer', 'Breaking up', ['them|We are breaking up, so yes, one of us is leaving.', 'them|We just have not agreed on who keeps the computer.', 'them|Our lawyers get here at four. They are also looking for a seat.']],
  ['A quiet corner', 'Kevin’s seat', 'Do not touch', ['sign|The seat holds a backpack, a rice cooker and a framed photo of this seat.', 'them|That is Kevin’s. Kevin graduated two years ago.', 'them|We keep it the way he left it.']],
  ['Somebody stood up', 'A student', 'Was only stretching', ['them|I stood up to stretch. That was ninety seconds ago and I regret it.', 'them|You want this seat? I was born in this seat.', 'them|That is my mother at the next table. She is not getting up either.']]
];
const HOOKED = ['Free WHAT?', 'Pizza? At the HUB?', 'Do not tell the first floor.', 'I have a final in an hour. What kind?', 'I can’t have cheese. I’m going anyway.', 'Shh. …How much pizza?', 'Is it the good kind?', 'I knew today was going to be special.', 'You’d better not be lying.', 'I haven’t eaten since Week 8.'];
/** What stops her on the way, and what gets her going again. */
const HALTS: [string, string][] = [['Oh no. My lab partner. I owe him an entire lab.', 'Hide her behind you'], ['Can we rest? I haven’t climbed a stair since August.', 'Cheer her up the stairs'], ['Ooh, a whiteboard. Someone got number three wrong.', 'Take the marker away'], ['Wait. Did I lock my bike? Do I own a bike?', 'Tell her she has no bike']];
const ONWARD = ['Okay. Okay, I’m walking.', 'You’re right. Seat first.', 'You are very good at this.', 'Fine. But I’m thinking about it.'], EXCUSES = ['It’s only for, like, five hours.', 'I manifested this seat.', 'Do you want to hear about my podcast?', 'I’m not even studying. I just like the window.'];
const BWAY: [number, number][] = [[43.4, 48], [41.6, 50], [40.6, 52.6], [39, 54.6], [38.9, 58], [38.8, 60], [38, 61.7]];

export class StudySpot {
  person: Person | null = null; private bryce: Person | null = null; private board!: THREE.Group; private mark = bang(); private wait = new V(); private tote!: THREE.Mesh;
  private hud = div('ttn'); private head = div('ttnobj', 'A seat in Odegaard'); private stat = div('ttnstat'); private bar = div('ttngas'); private lost = div('ttnover');
  /** What has been shown so far: which stage, how far she is, whether the third floor has been told. */
  private phase = ''; private at = 0; private emptied = false; private back = false; private hush = 0; private ping = 0; private barkT = 6; private wasStop = -1; private wasRival = 0; private fresh = new Set<number>(); private ear = new THREE.Object3D(); private bs = 0; private out = 0; private tip = 0; private paid = 0; private ending = 0; private busy = false; private asked = false;
  constructor(private M: SideMissions, private st: Stage, private pins: Pins) { this.hud.append(this.head, this.stat, this.bar); this.bar.append(document.createElement('i')); this.hud.hidden = this.lost.hidden = true; document.querySelector('#ui')!.append(this.hud, this.lost); this.st.pitch.set('Tamsin', 1.3); }
  async init() {
    const [x, z] = [LIB.x + HER[0], LIB.z + HER[1]]; this.wait.set(x, G.world.T.at(x, z) + .04, z); const p = this.person = await Person.make({ ...TAMSIN }), b = this.bryce = await Person.make({ ...BRYCE }); for (const q of [p, b]) { q.root.rotation.order = 'YXZ'; q.root.visible = false; G.scene.add(q.root); } this.board = this.cardboard(); G.scene.add(this.board); G.scene.add(this.ear);
    const k = new Kit(); k.rbox(.3, .34, .1, .04, { p: [0, .17, 0], c: '#e9e0cc', g: .95 }); k.rbox(.2, .05, .012, .004, { p: [0, .2, .052], c: '#4b2e83', g: .8 }); for (const s of [-1, 1]) { const H: [number, number][] = [[-.08, .33], [-.07, .48], [-.035, .545], [.035, .545], [.07, .48], [.08, .33]]; for (let i = 0; i < 5; i++) { const [a, b] = H[i], [c, e] = H[i + 1]; k.cyl(.008, .008, Math.hypot(c - a, e - b) + .008, { p: [(a + c) / 2, (b + e) / 2, s * .043], r: [0, 0, Math.atan2(a - c, e - b)], c: '#d9ccb0', g: .9 }, 6); } } k.rbox(.2, .14, .015, .004, { p: [.02, .36, 0], r: [0, 0, .12], c: '#b9bcc0', g: .4, m: .6 }); this.tote = new THREE.Mesh(k.geo(), KM); this.tote.castShadow = true; G.scene.add(this.tote);
  }
  /** Torn cardboard, lettered in marker. */
  private cardboard() {
    const g = new THREE.Group(), s = new THREE.Shape(), W = .36, H = .25, edge: [number, number][] = []; for (let i = 0; i < 9; i++) edge.push([-W + i * W / 4.5, -H + Math.sin(i * 5.1) * .008]); for (let i = 0; i < 6; i++) edge.push([W + Math.sin(i * 3.7) * .008, -H + i * H / 3]); for (let i = 0; i < 9; i++) edge.push([W - i * W / 4.5, H + Math.sin(i * 4.3) * .012]); for (let i = 0; i < 6; i++) edge.push([-W + Math.sin(i * 2.9) * .008, H - i * H / 3]); edge.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath();
    const c = document.createElement('canvas'); c.width = 512; c.height = 356; const q = c.getContext('2d')!; q.fillStyle = '#b48a5c'; q.fillRect(0, 0, 512, 356); for (let i = 0; i < 128; i++) { q.fillStyle = `rgba(${i % 2 ? '90,60,30' : '230,195,150'},${.05 + (i * 37 % 7) * .012})`; q.fillRect(i * 4, 0, 2, 356); } q.strokeStyle = 'rgba(80,50,25,.35)'; q.lineWidth = 3; q.beginPath(); q.moveTo(0, 182); q.lineTo(512, 176); q.stroke();
    q.fillStyle = '#1b1520'; q.textAlign = 'center'; const line = (t: string, y: number, px: number, a: number) => { q.font = `900 ${px}px "Bricolage Grotesque Variable", system-ui, sans-serif`; let x = 256 - q.measureText(t).width / 2; [...t].forEach((ch, i) => { const w = q.measureText(ch).width; q.save(); q.translate(x + w / 2, y + Math.sin(i * 2.3 + px) * 4); q.rotate(a + Math.sin(i * 1.7 + px) * .06); q.fillText(ch, 0, 0); q.restore(); x += w; }); }; line('NEED A SEAT', 98, 70, -.01); line('WILL PAY YOU', 192, 62, .01); line('(literally)', 258, 44, -.02); line('please', 318, 40, .03); q.strokeStyle = '#1b1520'; q.lineWidth = 6; q.beginPath(); q.moveTo(70, 206); q.quadraticCurveTo(250, 214, 440, 203); q.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const geo = new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: false }), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / (W * 2.06) + .5, P.getY(i) / (H * 2.1) + .5); const m = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map: t, roughness: .95 }), new THREE.MeshStandardMaterial({ color: '#8f6a42', roughness: 1 })]); m.castShadow = true; g.add(m); g.visible = false; return g;
  }

  get s(): OdeState | null { return this.M.s.ode; }
  get me() { return this.M.mine === 'ode' ? this.s!.team.find(p => p.id === this.M.id) : undefined; }
  get asking() { return !this.lost.hidden; }
  private get left() { return this.s ? (this.s.endAt - this.M.now) / 1000 : 0; }
  private point(x: number, f: number, z: number, o = new V()) { return G.ode.ready ? G.ode.world(x, f, z, o) : o.set(LIB.x + x, LIB.y + f, LIB.z + z); }
  private op(op: 'look' | 'whisper' | 'lead' | 'nudge' | 'hold' | 'shoo' | 'retry', i = 0) { return this.M.op({ k: 'ode', op, i }); }
  private far(x: number, f: number, z: number) { const m = G.ode.me; return G.ode.inside && Math.abs(m.y - f) < 1.6 ? Math.hypot(m.x - x, m.z - z) : 99; }

  // ---------------- talking
  prompts(L: Prompt[]) {
    const P = G.player, s = this.s; if (P.mode !== 'foot' || !this.person?.root.visible) return; const p = this.person.root.position, d = Math.hypot(P.p.x - p.x, P.p.z - p.z); if (d > 3.4 || Math.abs(P.p.y - p.y) > 2) return;
    if (this.me) { if (s!.phase === 'scout' || s!.phase === 'rumor') L.push({ label: 'Talk to Tamsin', d: -.5, go: () => void G.ui.dialogue([s!.phase === 'scout' ? pick(['them|Any luck? A pigeon has my sandwich. I let it. We are both tired.', 'them|I asked a professor for his chair. He said “chair of what?”', 'them|I could sit on the ground out here. I have some pride left. Not much. Some.']) : 'them|Third floor. Free pizza at the HUB. Say it like you’re not supposed to say it.'], 'Tamsin', undefined, 'Has $40 and no chair') }); else if (s!.phase === 'run') this.nudge(L); }
    else if (!this.M.mine && s?.phase !== 'win' && s?.phase !== 'lose') L.push({ label: s ? 'Help Tamsin' : 'Talk to Tamsin', d: -.6, go: () => void this.talk() });
  }
  private nudge(L: Prompt[]) { const s = this.s!; if (s.stop >= 0) L.push({ label: HALTS[s.stop % HALTS.length][1], d: -2, go: () => { if (this.busy) return; this.busy = true; void this.op('nudge').finally(() => { this.busy = false; }); G.snd.ui('click'); } }); }
  private async talk() {
    if (this.M.mine) return; if (this.s) { this.M.join('ode'); return; } const P = G.player, H = G.s.stats.ode ?? 0; P.face(this.wait.x, this.wait.z); G.game.scene = true; const D = (l: string[], o?: string[]) => G.ui.dialogue(l, 'Tamsin', o, 'Has $40 and no chair'); let k = await D(H ? ['them|It’s me. The seat was perfect. I got up for water.', 'them|I was gone eleven seconds.', 'them|Same deal?'] : ['them|Hi. Do you go in there? Into Odegaard?', 'them|I have a paper due at midnight and I have walked all three floors four times. A man hissed at me.', 'them|I will pay you to find me a seat. Literally. With money.'], ['How much?', 'I’ll do it', 'Not now']); this.tip = 0;
    if (k === 0) { k = await D(['them|It’s twenty dollars more if you don’t make fun of me.'], ['Deal', 'Make it forty more', 'You’re desperate. A hundred.', 'Not now']); if (k === 0) { this.tip = 20; await D(['them|Thank you. This is the lowest moment of my life.']); } else if (k === 1) { this.tip = 40; await D(['them|That’s my grocery money.', 'them|…Fine. I can eat when I graduate.']); } else if (k === 2) { this.tip = 5; await D(['them|Wow. Okay. Now it’s five.', 'them|I minored in negotiation.']); } k = k === 3 || k < 0 ? 2 : 1; }
    G.game.scene = false; if (k === 1) await this.M.start('ode');
  }
  indoors(L: Prompt[]) {
    const s = this.s, me = this.me, O = G.ode; if (!me || !s || !O.inside || G.player.mode !== 'foot' && G.player.mode !== 'sit') return;
    if (s.phase === 'scout') LEADS.forEach((l, i) => { const d = this.far(l[1], STOREY[l[0]], l[2]); if (!s.seen[i] && d < 2.6) L.push({ label: 'Ask about this seat', d: -3 + d * .1, go: () => void this.look(i) }); });
    else if (s.phase === 'rumor' && O.floor === 2) { const w = O.whom(2.3, i => !this.fresh.has(i)); if (w >= 0 && G.t > this.hush) L.push({ label: 'Whisper “free pizza at the HUB”', d: -3, go: () => void this.whisper(w) }); }
    else if (s.phase === 'run') {
      const p = this.person!.root.position; if (Math.hypot(G.player.p.x - p.x, G.player.p.z - p.z) < 3.6 && Math.abs(G.player.p.y - p.y) < 2) this.nudge(L); const d = this.far(SEAT[0], STOREY[2], SEAT[1]);
      if (d < 2.6 && s.rival) L.push({ label: `Talk Bryce out of the seat (${s.rival})`, d: -3, go: () => { if (G.t < this.hush) return; this.hush = G.t + HUSH_MS / 1000 + .05; void this.op('shoo'); G.snd.ui('click'); } }); else if (d < 2.6 && !s.held && !s.rival) L.push({ label: 'Leave your jacket on the seat', d: -3, go: () => void this.op('hold').then(ok => { if (ok) { G.snd.ui('found'); G.ui.toast('The jacket has the seat now. That’s the law here.'); } }) });
    }
  }
  private async look(i: number) { if (this.busy) return; this.busy = true; const [, who, sub, lines] = TALES[i]; G.snd.voice(1, 20); await G.ui.dialogue(lines, who, undefined, sub); this.busy = false; if (this.s?.phase === 'scout' && await this.op('look', i)) { G.snd.ui('spend'); const n = Object.keys(this.s?.seen ?? {}).length; if (this.s?.phase === 'scout') G.ui.toast(`Not a seat. ${LEADS.length - n} to go.`); } }
  private async whisper(i: number) {
    this.hush = G.t + HUSH_MS / 1000 + .06; this.fresh.add(i); const s = G.ode.throng!.all[i]; this.ear.position.copy(G.ode.world(s.x, s.y, s.z)); G.player.face(this.ear.position.x, this.ear.position.z); if (!await this.op('whisper', i)) return;
    const e = new THREE.Object3D(); e.position.copy(this.ear.position); e.position.y -= s.p.k === 'stand' ? 0 : .45; e.updateMatrixWorld(); G.ui.bark(e, pick(HOOKED)); G.snd.voice(Math.random() < .5 ? .9 : 1.25, 12);
  }

  // ---------------- on and off
  begin() { this.asked = false; this.ending = 0; G.snd.ui('mission'); if (this.s?.phase === 'scout') G.ui.banner('Find Tamsin a seat', 'Five leads, three floors, one laptop battery'); }
  end() { this.hud.hidden = true; this.shut(); this.st.close(); if (this.ending) this.reward(this.ending); this.ending = 0; }
  private shut() { if (this.lost.hidden) return; this.lost.hidden = true; if (G.playing && !G.ui.paused) G.input.lock(); }
  private reward(seed: number) { if (this.paid === seed) return; this.paid = seed; const c = G.s.stats; c.ode = (c.ode ?? 0) + 1; const won = G.econ.reward('ode', '', 'Found Tamsin a seat'); if (this.tip) G.econ.money(this.tip, 'Tamsin, in ones and dimes'); G.snd.roy('fanfare'); G.ui.banner('Paid in full', `+$${won.money + this.tip} and ${won.xp} XP`); this.tip = 0; void G.game.save(); }
  marks(): [number, number, string][] { return !this.person || G.royale.on || G.titan.on ? [] : [[this.wait.x, this.wait.z, 'Tamsin']]; }

  // ---------------- every frame
  update(dt: number) {
    const p = this.person, b = this.bryce; if (!p || !b) return; const s = this.s, P = G.player, away = G.royale.on || G.titan.air || Math.hypot(P.p.x - this.wait.x, P.p.z - this.wait.z) > 230, me = this.me, T = G.ode.throng; if (s?.phase !== this.phase) this.turn(s, this.phase);
    if (s?.phase === 'run' && T && !this.emptied) { this.emptied = true; this.back = false; if (this.M.now - s.runAt > 25000) G.ode.vacate(); else { G.ode.stampede(); if (G.ode.inside) { G.snd.voice(.9, 20); setTimeout(() => G.snd.voice(1.3, 20), 180); setTimeout(() => G.snd.voice(.8, 20), 330); } } }
    if (this.emptied && !this.back && (!s || s.phase === 'lose' || s.phase === 'win' && this.M.now - s.at > 5200)) { this.back = true; G.ode.returnAll(s?.phase === 'win' ? G.ode.placeAt(SEAT[0], STOREY[2], SEAT[1]) : -1); }
    if (this.emptied && this.back && !s && T && !T.all.some(q => q.run)) { this.emptied = false; G.ode.settle(); }
    p.root.visible = b.root.visible = this.board.visible = this.tote.visible = false; this.mark.visible = false; if (!away) { this.tamsin(p, dt, s); this.rival(b, dt, s); } if (G.ode.ready) G.ode.jacket(s && (s.phase === 'run' || s.phase === 'win') && s.held && !away ? [SEAT[0], STOREY[2], SEAT[1], Math.PI] : null);
    this.panel(me ? s : null); if (me && s) this.team(s, dt);
  }
  /** A new stage has begun. */
  private turn(s: OdeState | null, was: string) {
    this.phase = s?.phase ?? ''; this.shut(); const me = !!this.me; if (!s) { this.at = 0; return; }
    if (s.phase === 'rumor') { this.fresh.clear(); if (me) { G.snd.ui('found'); const L = was === 'lose' ? ['them|They came back. THEY CAME BACK. Say there’s dessert this time.'] : ['them|any luck?? my laptop is at 30', 'them|my roommate says nothing empties a room like free pizza', 'them|there is no pizza', 'them|but the third floor doesn’t know that']; if (!G.ui.blocking) void G.ui.dialogue(L, 'Tamsin', undefined, was === 'lose' ? 'Still outside' : 'By text message'); G.ui.banner('Start a rumor', 'Whisper “free pizza at the HUB” around the third floor'); } }
    if (s.phase === 'run') { this.emptied = false; /* each try empties the third floor, also a try after a loss */ this.at = s.s; this.bs = this.out = 0; this.wasStop = -1; this.wasRival = 0; if (me) { G.snd.ui('mission'); G.ui.banner('PIZZA!', 'The third floor is empty. Get Tamsin from the front door to the window seat.'); } }
    if (s.phase === 'win' && me && G.player.mode === 'sit') G.player.stand();
  }
  private tamsin(p: Person, dt: number, s: OdeState | null) {
    const r = p.root, P = G.player.p, run = s?.phase === 'run', win = s?.phase === 'win'; let y = FACE; const O = G.ode;
    if (!run && !win) {
      if (O.shut) return; r.visible = true; r.position.copy(this.wait); const d = Math.hypot(P.x - r.position.x, P.z - r.position.z); y = FACE + clamp(angDiff(FACE, Math.atan2(P.x - r.position.x, P.z - r.position.z)), -1.1, 1.1) * (d < 9 ? 1 : 0); r.rotation.y += angDiff(r.rotation.y, y) * damp(4, dt); p.setLod(d < 14 ? 0 : 1); p.play(s?.phase === 'lose' ? 'Idle_FoldArms_Loop' : 'Idle_Loop'); endPose(p); p.update(dt);
      const f = new V(Math.sin(r.rotation.y), 0, Math.cos(r.rotation.y)), l = new V(f.z, 0, -f.x); if (s?.phase !== 'lose') { const c = r.position.clone().addScaledVector(f, .34); c.y += 1.12 + Math.sin(G.t * 2.2) * .02; this.board.visible = true; this.board.position.copy(c); this.board.rotation.set(-.1, r.rotation.y, Math.sin(G.t * 1.3) * .04, 'YXZ'); handsAt(p, { l: c.clone().addScaledVector(l, .3).add(new V(0, -.2, 0)), r: c.clone().addScaledVector(l, -.3).add(new V(0, -.2, 0)) }, .6, 1, .8); }
      this.tote.visible = true; this.tote.position.copy(r.position).addScaledVector(l, .55); this.tote.rotation.y = FACE + .3; this.mark.visible = !s && !this.M.mine; this.mark.position.copy(r.position).setY(r.position.y + 2.15 + Math.sin(G.t * 3) * .08);
      if ((this.barkT -= dt) < 0 && !s && !this.M.mine && d < 16 && G.player.mode === 'foot' && !G.game.scene && !G.ui.blocking) { this.barkT = 24; G.ui.bark(r, pick(['Excuse me. Are you good at chairs?', 'I will pay you. Literally pay you.', 'Is anyone leaving? Is anyone EVER leaving?', 'I have forty dollars and no dignity.'])); G.snd.voice(1.3, 18); } return;
    }
    if (win) { this.sit(p, dt, (this.M.now - s!.at) / 1000); return; }
    // along her way, never far from where the server has her
    const gap = s!.s - this.at; if (Math.abs(gap) > 6) this.at = s!.s; else this.at += clamp(gap, -.02, Math.min(gap, 5 * dt)); const w = wayAt(this.at), go = gap > .06; if (w[0] < 53 && !O.group.visible) return; this.point(w[0], w[1], w[2], r.position); if (w[0] > 53) r.position.y = Math.max(r.position.y, G.world.T.at(r.position.x, r.position.z) + .04); r.visible = true; p.setLod(0);
    y = go ? Math.atan2(w[3], w[4]) : s!.stop >= 0 ? Math.atan2(w[3], w[4]) + 1.2 : Math.atan2(P.x - r.position.x, P.z - r.position.z); r.rotation.set(0, r.rotation.y + angDiff(r.rotation.y, y) * damp(8, dt), 0); p.play(go ? 'Jog_Fwd_Loop' : s!.stop >= 0 ? 'Idle_Talking_Loop' : 'Idle_Loop'); endPose(p); p.update(dt);
    const f = r.rotation.y, h = p.bones.hand_l?.getWorldPosition(new V()); if (h) { this.tote.visible = true; this.tote.position.copy(h); this.tote.position.y -= .56; this.tote.rotation.y = f + Math.PI / 2; }
    if (s!.stop !== this.wasStop) { if (s!.stop >= 0) { G.ui.bark(r, HALTS[s!.stop % HALTS.length][0]); G.snd.voice(1.3, 18); } else if (this.wasStop >= 0) G.ui.bark(r, pick(ONWARD)); this.wasStop = s!.stop; }
  }
  /** Bryce, who also wants the seat. */
  private rival(p: Person, dt: number, s: OdeState | null) {
    const r = p.root; if (s?.phase !== 'run' || !G.ode.group.visible) return; const t = (this.M.now - s.runAt - RIVAL_MS) / 1000, len = 16.4, sp = 1.5; if (s.rival !== this.wasRival) { if (s.rival && s.rival < this.wasRival) { G.ui.bark(r, EXCUSES[s.rival % EXCUSES.length]); G.snd.voice(.95, 16); } if (!s.rival && this.wasRival) { G.ui.bark(r, 'Whatever. I do my best work on the stairs.'); this.out = 0; } this.wasRival = s.rival; }
    if (t < -len / sp) return; if (!s.rival && t > 0) { if (!this.out) { this.out = G.t; if (s.held && this.bs < 99) G.ui.bark(r, 'A jacket. …I respect the jacket.'); } } else this.out = 0; const u = this.out ? Math.max(0, len - Math.max(0, G.t - this.out - 2.2) * sp) : clamp(len + t * sp, 0, len); this.bs = u; if (this.out && u <= 0) return;
    r.visible = true; p.setLod(0); endPose(p); if (s.rival) { this.point(SEAT[0], STOREY[2], SEAT[1], r.position); r.rotation.y = Math.PI; p.play('Sitting_Idle_Loop'); p.update(dt); return; }
    let q = u, i = 1; const L = (k: number) => Math.hypot(BWAY[k][0] - BWAY[k - 1][0], BWAY[k][1] - BWAY[k - 1][1]); while (i < BWAY.length - 1 && q > L(i)) q -= L(i++); const k = Math.min(1, q / L(i)), a = BWAY[i - 1], c = BWAY[i]; this.point(a[0] + (c[0] - a[0]) * k, STOREY[2], a[1] + (c[1] - a[1]) * k, r.position); const still = u >= len, y = Math.atan2(c[0] - a[0], c[1] - a[1]) + (this.out && !still ? Math.PI : 0); r.rotation.y += angDiff(r.rotation.y, y) * damp(7, dt); p.play(still ? 'Idle_FoldArms_Loop' : 'Walk_Loop'); p.update(dt);
  }
  /** What only the team sees and does. */
  private team(s: OdeState, dt: number) {
    const P = G.player, v = new V();
    if (s.phase === 'scout') LEADS.forEach((l, i) => { if (!s.seen[i]) { this.point(l[1], STOREY[l[0]] + 1.7, l[2], v); const near = G.ode.inside && G.ode.floor === l[0]; this.pins.put('ode' + i, v, near ? `${TALES[i][0]} ${ft(P.p.distanceTo(v))}` : `${TALES[i][0]}, ${FLOOR[l[0]]}`, near ? 'gold' : 'dim'); } });
    else if (s.phase === 'rumor') { if (!G.ode.inside || G.ode.floor !== 2) this.pins.put('ode', this.point(40.8, STOREY[2] + 1.6, 46, v), 'Third floor', 'gold'); }
    else if (s.phase === 'run') {
      const w = wayAt(s.s), h = this.point(w[0], w[1] + 2, w[2]), d = P.p.distanceTo(h.clone().setY(h.y - 1)), seat = this.point(SEAT[0], STOREY[2] + 1.5, SEAT[1], v); this.pins.put('oder', h, s.stop >= 0 ? 'Tamsin is distracted' : d < 9 ? 'Tamsin' : `Tamsin ${ft(d)}`, s.stop >= 0 ? 'red' : 'gold'); this.pins.put('odes', seat, s.rival ? 'Bryce is in the seat' : s.held ? 'The seat (saved)' : `The seat ${ft(P.p.distanceTo(seat))}`, s.rival ? 'red' : 'blue');
      if ((this.ping -= dt) < 0) { this.ping = .5; if (d < 8.5 && Math.abs(P.p.y - h.y + 1.1) < 2.8 && s.stop < 0) void this.op('lead'); }
    } else if (s.phase === 'win') { this.ending = s.seed; this.show((this.M.now - s.at) / 1000); }
    else if (s.phase === 'lose' && this.lost.hidden && !this.asked && this.M.now - s.at > 900 && !G.ui.paused) this.fail(s);
    if (s.phase !== 'lose') this.asked = false;
  }
  private fail(s: OdeState) {
    this.asked = true; G.snd.roy('buzz'); this.lost.hidden = false; G.input.unlock(); this.lost.textContent = s.why === 'back' ? 'There was no pizza. They came back.' : 'Her laptop died'; const sub = div('ttnstat', s.why === 'back' ? 'Tamsin is writing her paper on the stairs, in pen, at someone.' : 'Tamsin is writing her paper on a napkin. The napkin is due at midnight.'), row = div('ttnbtn'), a = btn('Try again', () => { this.shut(); void this.op('retry'); }); row.append(a, btn('Give up', () => { this.shut(); this.M.leave(); }, 'btn alt')); this.lost.append(sub, row); a.focus();
  }
  private panel(s: OdeState | null) {
    this.hud.hidden = !s || s.phase === 'win' || s.phase === 'lose' || G.ui.paused; if (this.hud.hidden || !s) return; const i = this.bar.firstChild as HTMLElement, left = this.left; let k = 0, c = '#e8c547', t = '';
    if (s.phase === 'scout') { k = left / (SCOUT_MS / 1000); const n = Object.keys(s.seen).length; t = `${n} of ${LEADS.length} leads checked  ·  her laptop: ${Math.ceil(30 + k * 32)}%, dead in ${clock(left)}`; if (k < .25) c = '#ff5a4a'; } else if (s.phase === 'rumor') { k = s.buzz / 100; c = '#ff9a3c'; t = `${G.ode.inside && G.ode.floor === 2 ? 'Whisper to people' : 'Go up to the third floor'}  ·  rumor ${Math.round(s.buzz)}%  ·  ${clock(left)}`; } else { k = s.s / WAY_LEN; c = left < 25 ? '#ff5a4a' : '#7fc7e8'; t = `${s.stop >= 0 ? 'Get her moving again' : s.rival ? 'Get Bryce out of the seat' : 'Stay close and she follows'}  ·  they’re back in ${clock(left)}`; }
    if (this.stat.textContent !== t) this.stat.textContent = t; i.style.width = `${clamp(k, 0, 1) * 100}%`; i.style.background = c;
  }

  // ---------------- she sits
  private sit(p: Person, dt: number, t: number) {
    if (!G.ode.group.visible) return; const r = p.root; this.point(SEAT[0], STOREY[2], SEAT[1], r.position); r.rotation.set(0, Math.PI, 0); r.visible = true; p.setLod(0); endPose(p); p.play(t > 3 && t < 6.4 ? 'Sitting_Desk_Loop' : t > 13 ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop'); p.update(dt); if (t < 3) armPose(p, () => { /* hands rest */ });
    const l = this.point(SEAT[0] + .5, STOREY[2], SEAT[1] + .1); this.tote.visible = true; this.tote.position.copy(l); this.tote.rotation.y = .4;
  }
  /** Everyone on the team who made it inside gets the camera; the rest hear about it. */
  private show(t: number) {
    const st = this.st, T = WIN_MS / 1000; if (!G.ode.inside || t > T - .6) { st.close(); return; } if (G.player.mode !== 'foot' && G.player.mode !== 'sit') return; st.open(t); const q = (x: number, y: number, z: number) => this.point(SEAT[0] + x, STOREY[2] + y, SEAT[1] + z);
    if (t < 4.2) st.shot(q(-1.5 + t * .08, 1.45, -1.9), q(0, .95, 0), 42); else if (t < 8.6) st.shot(q(-.62, 1.3, -.02), q(.06, .84, -.62), 46); else if (t < 12.4) st.shot(this.point(43.4, STOREY[2] + 1.9, 50.6), this.point(38.6, STOREY[2] + .5, 45.6), 56); else st.shot(q(-.75, 1.22, -1.15), q(0, 1.1, 0), 38);
    st.lines(t, [[.4, 2.6, 'Tamsin', 'Oh my god. A chair.'], [2.6, 4.2, 'Tamsin', 'Okay. Fourteen pages. Let’s go.'], [4.2, 6.4, 'Tamsin', '“The.”'], [6.4, 8.6, 'Tamsin', 'Good. Strong start. Break time.'], [9.2, 12.2, 'Everyone', 'There was no pizza.'], [12.6, 15, 'Tamsin', 'It’s kind of loud in here.'], [15, 18.2, 'Tamsin', 'Do you want to go to Suzzallo?']]); st.at(4.4, t, () => G.snd.ui('click')); st.at(5, t, () => G.snd.ui('click')); st.at(9.2, t, () => G.snd.voice(.8, 20)); st.tick(t);
  }
  camera(dt: number) { return this.st.camera(dt); }
  get busyScene() { return this.st.live; }
}
