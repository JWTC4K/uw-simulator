/** The Quad barbershop. Every chair can be cut at or sat in.
 * Cutting a student: they walk up, say what they want and show a photo; you cut with clippers, scissors and dye, and are paid for how close you got. Cutting a player: they describe it in chat, nobody pays, and you can ruin them.
 * Getting a cut: from a player, or from the house barber, who takes instructions and is paid at the end. The result stays on your head and everyone sees it.
 * server/barber.js keeps the chairs and the hair, online and alone, so a haircut can be watched by everyone while it happens. */
import { wasd } from '../ui/touch';
import * as THREE from 'three';
import { G, clamp, damp } from '../core/ctx';
import { h, btn } from '../ui/dom';
import { Person, randomLook, HAIR_TINTS, type Look } from '../npc/chars';
import { Cutter, COLS, DYES, DYE_NAMES, LEN, UNCUT, dirOf, lineAt, near, nearest, packCut, placeOf, plain, readCut, uncut, type Cut } from '../npc/cut';
import { handsAt, endPose } from '../vehicles/ride';
import { Barbers, type BarberMsg, type Seat } from '../../server/barber.js';
import { ORDERS, plan, score, understand, type Order } from './cuts';
import { BARBER } from './econ.data';
import { usd } from './econ';
import { LIFT, N, ROW, Clippings, build, chairX, floor, poleTex, tool, wearCape } from './barbershop';
import type { Prompt } from './game';

const V = THREE.Vector3, ME = 'me', R = .74, GUARDS: [string, number][] = [['Bare', 0], ['1', 2], ['2', 3], ['3', 4], ['4', 5], ['6', 6], ['8', 7]];
type Kind = 'clip' | 'snip' | 'spray' | 'tonic';
const TOOLS: [Kind, string, string][] = [['clip', 'Clippers', '1'], ['snip', 'Scissors', '2'], ['spray', 'Dye', '3'], ['tonic', 'Hair tonic', '4']];
const LOVE = ['I look like the main character.', 'My mom is going to cry. Good crying.', 'Who IS that in the mirror? Me. It is me.', 'I am going to be late to class on purpose.'], FINE = ['Yeah. Yeah, that works.', 'It will look better in two weeks.', 'I have had worse from professionals.'], BAD = ['Oh. Oh no.', 'Do you have a hat? Do you have three hats?', 'I have a presentation. Today. With slides of my face.', 'Is this… is this legal?'];
interface Chair { st: Seat; p?: Person; own?: Person; loading: boolean; look: string; cape?: THREE.Mesh; house?: Person; hAt: number; aim: THREE.Vector3; aimT: number; tool?: THREE.Object3D; sat: boolean; wait: number; hiring: boolean }
interface Walker { p: Person; x: number; z: number; t: number; dx: number }
/** Who the student with this number is, and what they want. */
function customer(n: number): { look: Look; o: Order; name: string } {
  const look = randomLook(n), male = look.shape[0] === 'm', o = ORDERS[n % ORDERS.length], kind = o.on.includes('s') && male ? 's' : o.on.includes('l') && !male ? 'l' : o.on.includes('s') ? 's' : 'l'; look.shape = (kind === 's' ? 'm' : 'f') + (n % 2); look.outfit = n % 5; look.h = 1; look.hair = kind === 's' ? [0, 1, 3, 0, 1][n % 5] : [2, 1, 2, 0, 2][n % 5]; look.hairTint = HAIR_TINTS[[0, 1, 2, 3, 4, 5][(n >> 3) % 6]]; return { look, o, name: (kind === 's' ? ['Marcus', 'Dev', 'Mateo', 'Leo', 'Tobias', 'Andre'] : ['Priya', 'Sofia', 'Hannah', 'Aisha', 'Yuki', 'Noor'])[(n >> 2) % 6] };
}

export class Barber {
  ch: Chair[] = []; private solo = new Barbers(); private bits!: Clippings; private gone: Walker[] = []; private staff?: Person; private ready = false;
  /** Set while the player cuts. */ job?: { i: number; kind: Kind; guard: number; dye: number; down: boolean; /** A click shorter than a frame still cuts once. */ tap: boolean; ptr: THREE.Vector2; az: number; el: number; zoom: number; next: number; buf: Map<number, number>; sendT: number; el0: HTMLElement; from: Cut; want?: Cut; order?: Order; who: string; peek: boolean; match: HTMLElement; ask: HTMLElement; tools: HTMLElement; photo: HTMLElement; tool: THREE.Object3D; fi: number; keys: Set<string>; ending: boolean; matchT: number; bite: number; /** The real hair while the wish is shown. */ keep?: Cut; since: number };
  /** Set while the player sits. */ sit?: { i: number; from: Cut; order?: { f: Order['f']; n: string; pay: number }; t: number; plan?: [number, number][]; k: number; asked: boolean; film: number; next: number; since: number };
  private cam = new V(); private at = new V(); private snap = true;
  private get id() { return G.net.on ? G.net.pid : ME; }
  private get now() { return G.net.on ? G.net.now() : Date.now(); }
  get on() { return !!this.job; }
  /** The house barber's film is running. */
  get filming() { return !!this.sit?.film; }
  init() { build(); this.bits = new Clippings(); for (let i = 0; i < N; i++) this.ch.push({ st: { c: '', b: '', npc: 0, at: 0, cut: '' }, loading: false, look: '', hAt: 0, aim: new V(), aimT: 0, sat: false, wait: 0, hiring: false }); this.ready = true; void Person.make({ shape: 'm1', outfit: 2, hair: 3, skin: 1, tint: '#f4efe2', pant: '#2b2d33', hairTint: HAIR_TINTS[0] }).then(p => { p.root.position.set(ROW.x + 8.6, floor(), ROW.z + 1.2); p.root.rotation.y = -.35; p.play('Idle_FoldArms_Loop', 0); G.scene.add(p.root); this.staff = p; }); if (G.net.on) this.sync({ ch: G.net.barber ?? [] }); }
  private send(op: string, i?: number, more: object = {}) { const m = { op, i, ...more }; if (G.net.on) { G.net.emit('barber', m); return; } const z = this.solo, n = this.now; if (op === 'sit') z.sit(ME, i!, (more as { cut?: string }).cut, n); else if (op === 'barb') z.barb(ME, i!, n); else if (op === 'house') z.house(ME); else if (op === 'done') z.done(ME, n); else z.leave(ME, n); this.sync(z.take()); }
  private tell(d: Uint8Array) { if (G.net.on) G.net.emit('snip', d); else this.solo.snip(ME, d); }

  prompts(L: Prompt[]) {
    const P = G.player, p = P.p; if (this.sit) { L.length = 0; const c = this.ch[this.sit.i]; if (!this.sit.film) { if (!c.st.b) L.push({ label: 'Ask the house barber', go: () => void this.hire(), d: 0 }); L.push({ label: 'Get up', key: 'ride', go: () => this.send('leave'), d: 0 }); } return; }
    if (P.mode !== 'foot' || Math.abs(p.z - ROW.z) > 5 || Math.abs(p.x - ROW.x) > 12) return; if (this.staff && Math.hypot(p.x - this.staff.root.position.x, p.z - this.staff.root.position.z) < 2) L.push({ label: 'Talk to the house barber', go: () => void this.chat(), d: .5 });
    for (let i = 0; i < N; i++) { const s = this.ch[i].st, d = Math.hypot(p.x - chairX(i), p.z - ROW.z); if (d > 1.9) continue; const nm = (q: string) => G.net.members.get(q)?.name ?? 'them'; if (s.c && !s.b) L.push({ label: `Cut ${nm(s.c)}’s hair`, go: () => this.start(i), d }); else if (s.b && s.b !== 'house' && !s.c && !s.npc) L.push({ label: `Get a haircut from ${nm(s.b)}`, go: () => this.down(i), d }); else if (!s.b && !s.c && !s.npc) { L.push({ label: 'Get a haircut or cut hair', go: () => void this.ask(i), d }); } }
  }
  private async chat() { const i = await G.ui.dialogue(['Six chairs, one lawn, no license. Pick up the clippers at any chair and students will line up. I do not know why. They are students.', 'Do it the way they asked and they pay. If it is a friend in the chair, nobody pays. That is between you and them.'], 'Clip Eastwood, house barber', ['How do I cut?', 'Thanks']); if (i === 0) await G.ui.dialogue(['Clippers for short. The guard is the length: bare is skin, 8 is the longest. Scissors for long hair: hair that hangs is cut where you point, and on the head each snip takes a little off.', 'Dye is a spray. Tonic grows back what you should not have cut. Hold C to picture the finished cut on them. Walk around the chair with A and D.'], 'Clip Eastwood, house barber'); }
  private async ask(i: number) { const k = await G.ui.choose('Barber chair', ['Cut hair here', 'Sit down for a haircut', 'Never mind']); if (k === 0) this.start(i); else if (k === 1) this.down(i); }
  private bare(l: Look) { const w = l.wear ?? 0; return w & 3 ? 'Take the mascot suit or hat off first' : l.hair < 0 ? 'There is nothing to cut. It is beautiful up there.' : ''; }

  // ---- in the chair ----
  private down(i: number) {
    const why = this.bare(G.player.person.look); if (why) { G.ui.toast(why, 'warn'); return; } if (G.carry.busy) G.carry.drop(false); const P = G.player; this.sit = { i, from: readCut(G.s.look.cut) ?? uncut(), t: 0, k: 0, asked: false, film: 0, next: 0, since: G.t }; P.sit(chairX(i), floor() + LIFT, ROW.z + .02, 0); P.cy = Math.PI * .12; P.cp = .12; this.send('sit', i, { cut: packCut(this.sit.from) });
    const b = this.ch[i].st.b; if (b) G.ui.toast(`Tell ${G.net.members.get(b)?.name ?? 'your barber'} what you want: press ${G.input.label('chat')} to write. It is free, and you may regret it.`, 'note', 'In the chair'); else void this.hire(true);
  }
  /** Asks what the house barber should do. */
  private async hire(first = false) {
    const s = this.sit; if (!s || s.asked || s.film) return; s.asked = true; const l = G.player.person.look.shape[0] === 'f' ? 'l' : 's', L = ORDERS.filter(o => o.on.includes(l)), cut = !plain(s.from), opts = [...L.map(o => `${o.n} · ${usd(this.price(o.pay))}`), 'Describe it yourself', cut ? `Hair tonic, grow it all back · ${usd(BARBER.tonic)}` : '', first && G.net.on ? 'Wait for a player to cut it' : '', 'Get up']; let o: { f: Order['f']; n: string; pay: number } | undefined; const list = opts.filter(q => q), r = await G.ui.choose('House barber: “What are we doing?”', list), k = r < 0 ? -1 : opts.indexOf(list[r]);
    if (this.sit !== s) return; s.asked = false; if (k < 0 || k === opts.length - 1) { this.send('leave'); return; } if (k < L.length) o = L[k]; else if (k === L.length) { const t = await G.ui.ask('Describe your haircut', 'Number 2 on the sides, leave the top, dye the front pink'); if (this.sit !== s) return; const u = t ? understand(t) : null; if (!u) { G.ui.toast(t ? 'He nods, but he did not get any of that. Try sides, top, back, front, a guard number or a color.' : 'He waits.', 'note'); return; } o = u; } else if (k === L.length + 1) { if (!G.econ.spend(BARBER.tonic, 'Hair tonic')) { G.ui.toast('Not enough money', 'warn'); return; } s.from = uncut(); this.wear(uncut()); this.send('leave'); G.ui.toast('It tingles. It is all back.', 'note', 'Hair tonic'); return; } else { G.ui.toast('Players can walk up and start cutting. You can still ask the house barber.', 'note'); return; }
    if (!o) return; const $ = this.price(o.pay); if (G.s.money < $) { G.ui.toast(`That one is ${usd($)}. You have ${usd(G.s.money)}.`, 'warn'); return; } s.order = { f: o.f, n: o.n, pay: $ }; const want = plan(o.f, s.from), c = this.ch[s.i].p?.cutter ?? null; this.send('house'); if (G.net.on && this.ch[s.i].st.c !== this.id) { G.ui.toast('One moment, then ask again', 'note'); return; }
    // the order of work: round the head, from the neck up, cutting first and dye last
    const todo: [number, number][] = [], col = (i: number) => { const u = (i % COLS) / COLS; return Math.floor(((u + .75) % 1) * 5); }; for (let i = 0; i < want.length; i++) if ((want[i] & 15) !== (s.from[i] & 15) && (!c || c.natural[i])) todo.push([i, want[i] & 15 | s.from[i] & 240]); todo.sort((a, b) => col(a[0]) - col(b[0]) || a[0] - b[0]); const dye: [number, number][] = []; for (let i = 0; i < want.length; i++) if (want[i] >> 4 !== s.from[i] >> 4) dye.push([i, want[i]]); dye.sort((a, b) => col(a[0]) - col(b[0]) || a[0] - b[0]); s.plan = [...todo, ...dye]; s.k = 0; s.film = .001; s.t = 0; this.snap = true; G.ui.refilm();
  }
  private price(pay: number) { return Math.round(pay * BARBER.house / 5) * 5; }
  /** Plays the house barber's work on the player. */
  private film(dt: number) {
    const s = this.sit!; if (!s.film || !s.plan) return; s.film += dt; const c = this.ch[s.i], begin = 2.2, len = clamp(s.plan.length * .045, 6, 15), k = clamp((s.film - begin) / len, 0, 1), to = Math.floor(k * s.plan.length); if (to > s.k) { const d: number[] = [], part = s.plan.slice(s.k, to); for (const [i, v] of part) d.push(i & 255, i >> 8, v); s.k = to; const a = Uint8Array.from(d), dye = (part[0][1] >> 4) !== ((this.map(c)[part[0][0]]) >> 4) && (part[0][1] & 15) === (this.map(c)[part[0][0]] & 15); this.cut(s.i, a); this.tell(a); if (dye) { G.snd.clippers(0); if (s.film > s.next) { s.next = s.film + .8; G.snd.barber('spray'); } } else G.snd.clippers(1.2 + Math.random() * .3); if (c.tool) c.tool.userData.want = dye ? 'spray' : 'clip'; }
    if (k >= 1 && s.t === 0) { s.t = 1; G.snd.clippers(0); } if (s.t === 1 && s.film > begin + len + 2.2) { s.t = 2; void this.bill(); }
  }
  private async bill() {
    const s = this.sit!, o = s.order!, half = Math.round(o.pay * .2), big = Math.round(o.pay * .5); const i = await G.ui.choose(`“${o.n}. Finished.” That is ${usd(o.pay)}.`, [`Pay ${usd(o.pay)}`, `Pay ${usd(o.pay)} and tip ${usd(half)}`, `Pay ${usd(o.pay)} and tip ${usd(big)}`]); if (this.sit !== s) return; const tip = Math.min(Math.max(0, G.s.money - o.pay), i === 1 ? half : i === 2 ? big : 0); G.econ.spend(Math.min(G.s.money, o.pay + tip), `Haircut: ${o.n}`); G.snd.ui('cash'); if (tip) G.ui.toast(i === 2 ? 'He shows you a photo of his kids. You have never been closer to anyone.' : 'He nods. From him that is a hug.', 'note'); this.send('done'); void G.game.save();
  }
  /** Puts a cut on the player for good: saved, and shown to everyone. */
  private wear(m: Cut) { const L = { ...G.s.look }; if (plain(m)) delete L.cut; else L.cut = packCut(m); G.s.look = L; const pr = G.player.person; pr.look = { ...pr.look, cut: L.cut }; pr.cut(plain(m) ? null : m); G.net.look(L); }
  private up(m: Cut) { const s = this.sit; if (!s) return; this.sit = undefined; G.snd.clippers(0); G.ui.refilm(); if (['choose', 'dialogue'].includes(G.ui.top ?? '')) G.ui.close(); this.wear(m); const P = G.player; if (P.mode === 'sit') P.stand(); P.teleport(chairX(s.i), floor() + .05, ROW.z + 1.05, 0); }

  // ---- at the chair ----
  private start(i: number) {
    const s = this.ch[i].st; if (this.job || s.b) return; if (G.carry.busy) G.carry.drop(false); const P = G.player, el = G.ui.modal('barber', () => this.stop()); el.classList.add('clear', 'bb'); P.mode = 'busy'; P.col.setEnabled(false); P.first = false; P.speed = 0; P.v.set(0, 0, 0);
    const card = h('div', 'bbCard'), photo = h('div', 'bbPic'), ask = h('div', 'bbAsk'), match = h('div', 'bbMatch'), tools = h('div', 'bbTools'); match.innerHTML = '<span>Match</span><i><b></b></i><em>0%</em>'; card.append(photo, ask, match); el.append(card, tools); if (G.input.touch) el.append(wasd()); const t = tool('clip'); t.visible = false; G.scene.add(t);
    this.job = { i, kind: 'clip', guard: 3, dye: 1, down: false, tap: false, ptr: new THREE.Vector2(), az: .5, el: .12, zoom: 1.05, next: 0, buf: new Map(), sendT: 0, el0: el, from: uncut(), who: '', peek: false, match, ask, tools, photo, tool: t, fi: .5 + 1.35, keys: new Set(), ending: false, matchT: 0, bite: 0, since: G.t }; this.snap = true; this.draw(); match.hidden = true; ask.append(h('b', '', 'You have the clippers'), h('p', '', 'A student will walk up in a moment.')); this.send('barb', i); if (this.ch[i].sat) this.greet(this.ch[i]);
    const J = this.job, at = (e: PointerEvent) => J.ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); let turn = false; el.onpointermove = e => { at(e); if (turn) { J.az -= e.movementX * .006; J.el = clamp(J.el + e.movementY * .004, -.45, 1.25); } }; el.onpointerdown = e => { if (e.target !== el) return; at(e); if (e.button === 2) turn = true; else { J.down = J.tap = true; J.next = 0; } }; el.onpointerup = el.onpointerleave = () => { J.down = turn = false; }; el.oncontextmenu = e => e.preventDefault(); el.onwheel = e => { J.zoom = clamp(J.zoom + Math.sign(e.deltaY) * .08, .7, 1.7); }; addEventListener('keydown', this.kd); addEventListener('keyup', this.ku);
  }
  private kd = (e: KeyboardEvent) => { const J = this.job; if (!J || G.ui.top !== 'barber' || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; J.keys.add(k); const t = TOOLS.find(q => q[2] === k); if (t) this.pick(t[0]); else if (k === 'q' || k === 'e') { const d = k === 'q' ? -1 : 1; if (J.kind === 'spray') J.dye = (J.dye - 1 + d + DYES.length - 1) % (DYES.length - 1) + 1; else J.guard = clamp(J.guard + d, 0, GUARDS.length - 1); this.draw(); } else if (k === 't' && G.net.on) { e.preventDefault(); J.keys.clear(); G.ui.soc.write(); } else if (k === 'Enter' && !e.repeat) { e.preventDefault(); void this.finish(); } else if (k === ' ') { e.preventDefault(); J.down = J.tap = true; } };
  private ku = (e: KeyboardEvent) => { const J = this.job; if (!J) return; J.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key === ' ') J.down = false; };
  private pick(k: Kind) { const J = this.job!; if (J.kind === k) return; J.kind = k; G.scene.remove(J.tool); J.tool = tool(k); J.tool.visible = false; G.scene.add(J.tool); G.snd.ui('click'); this.draw(); }
  /** The row of tools along the bottom. */
  private draw() {
    const J = this.job!; J.tools.replaceChildren(); const bar = h('div', 'bbRow'), sub = h('div', 'bbSub'); for (const [k, n, key] of TOOLS) { const b = btn(n, () => this.pick(k), J.kind === k ? 'on' : ''); b.prepend(h('kbd', '', key)); b.tabIndex = -1; bar.append(b); }
    if (J.kind === 'clip') { sub.append(h('span', '', 'Guard')); GUARDS.forEach(([n, l], i) => { const b = btn(n, () => { J.guard = i; this.draw(); }, J.guard === i ? 'on' : ''); b.title = `${Math.round(LEN[l] * 1000)} mm`; b.tabIndex = -1; sub.append(b); }); if (!G.input.touch) sub.append(h('small', '', 'Q and E change it')); } else if (J.kind === 'spray') DYES.forEach((c, i) => { if (!i) return; const b = btn('', () => { J.dye = i; this.draw(); }, 'sw' + (J.dye === i ? ' on' : '')); b.style.setProperty('background', c, 'important'); b.title = DYE_NAMES[i]; b.ariaLabel = DYE_NAMES[i]; b.tabIndex = -1; sub.append(b); }); else sub.append(h('small', '', J.kind === 'snip' ? 'Hanging hair is cut where you point. On the head each snip takes a little off.' : 'Hold it on a spot to grow the hair back.'));
    const peek = btn('Picture it', () => undefined, ''); peek.prepend(h('kbd', '', 'C')); peek.onpointerdown = () => { J.keys.add('c'); }; peek.onpointerup = peek.onpointerleave = () => { J.keys.delete('c'); }; peek.hidden = !J.want; peek.tabIndex = -1; const ok = btn('Finished', () => void this.finish(), 'done'); ok.prepend(h('kbd', '', 'Enter')); ok.tabIndex = -1; const bye = btn('Stop', () => G.ui.close(), ''); bye.prepend(h('kbd', '', 'Esc')); bye.tabIndex = -1; bar.append(peek, ok, bye); J.tools.append(sub, bar, h('p', '', G.input.touch ? 'Drag on the hair to cut. The stick walks around the chair.' : 'Hold the left mouse button or Space to cut. A and D walk around the chair, W and S look from above or below, the wheel zooms.'));
  }
  /** Someone sat down: what they want goes on the card. */
  private greet(c: Chair) {
    const J = this.job!; J.from = this.map(c).slice(); if (c.st.npc) { const q = customer(c.st.npc); J.who = q.name; J.order = q.o; J.want = plan(q.o.f, J.from); J.ask.replaceChildren(h('b', '', `${q.name} wants: ${q.o.n}`), h('p', '', `“${q.o.say}”`), h('small', '', `Pays ${usd(q.o.pay)} for a perfect cut`)); J.match.hidden = false; void this.portrait(q.look, J.want, J.photo); G.ui.bark(c.p!.root, q.o.say); G.snd.voice(q.look.shape[0] === 'f' ? 1.25 : .85, q.o.say.length); }
    else { J.who = G.net.members.get(c.st.c)?.name ?? 'Your friend'; J.from = uncut(); J.order = J.want = undefined; J.match.hidden = true; J.photo.replaceChildren(); J.ask.replaceChildren(h('b', '', `${J.who} is in the chair`), h('p', '', 'They describe it in chat. Press T to ask.'), h('small', '', 'No money between friends. No rules either.')); } this.draw();
  }
  /** The photo a customer holds up: the finished cut from the front and from behind. */
  private async portrait(look: Look, want: Cut, box: HTMLElement) {
    const p = await Person.make({ ...look }); if (!this.job) { p.dispose(); return; } p.play('Idle_Loop', 0); p.update(.01); p.cut(want); const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, 1, .05, 20); sc.background = new THREE.Color('#cfc4e6'); sc.environment = G.scene.environment; sc.add(p.root, new THREE.HemisphereLight('#ffffff', '#9a8a78', 2.2)); const k = new THREE.DirectionalLight('#fff3e0', 2.4); k.position.set(1.5, 3, 2.5); sc.add(k); p.root.updateMatrixWorld(true); const H = p.bones.Head.getWorldPosition(new V()); await new Promise(r => setTimeout(r, 60)); if (!this.job) { p.dispose(); return; }
    const c = document.createElement('canvas'); c.width = 440; c.height = 240; const x = c.getContext('2d')!, W = G.r.domElement.width, Hh = G.r.domElement.height, s = Math.min(W, Hh * .92); cam.aspect = W / Hh; cam.updateProjectionMatrix(); for (const [i, a] of [.55, Math.PI + .6].entries()) { cam.position.set(H.x + Math.sin(a) * 1.45, H.y + .14, H.z + Math.cos(a) * 1.45); cam.lookAt(H.x, H.y + .05, H.z); G.r.render(sc, cam); x.drawImage(G.r.domElement, (W - s * .92) / 2, (Hh - s) / 2, s * .92, s, i * 220, 0, 220, 240); } p.dispose(); box.replaceChildren(c);
  }
  private map(c: Chair): Cut { return c.p?.cutter?.map ?? readCut(c.st.cut) ?? uncut(); }
  /** Applies pairs of spot and value to the head in a chair, with hair falling where it got shorter. */
  private cut(i: number, d: Uint8Array) {
    const c = this.ch[i], q = c.p?.cutter; if (!q) return; const W = q.world().clone(), p = new V(), n = new V(); let k = 0, dyed = false; for (let j = 0; j < d.length; j += 3) { const s = d[j] | d[j + 1] << 8, v = d[j + 2], was = q.shown(s); if (s >= q.map.length) continue; if (q.map[s] >> 4 !== v >> 4) dyed = true; q.map[s] = v; const now = q.shown(s); placeOf(s, p); if (now < was) { k++; if (Math.random() < .55) { this.bits.drop(p.clone().applyMatrix4(W), dirOf(s, n).clone(), this.tone(c, v >> 4), was > 10 ? 2 : 1, LEN[was] - LEN[now]); } } } q.sync(); c.aim.copy(p).applyMatrix4(W); c.aimT = G.t; void dyed; return k;
  }
  private tone(c: Chair, dye: number) { return new THREE.Color(dye ? DYES[dye] : c.p?.look.hairTint ?? '#553a2a'); }
  private async finish() {
    const J = this.job; if (!J || J.ending) return; const c = this.ch[J.i]; if (!c.p || !c.sat) { this.stop(); G.ui.close(); return; } J.ending = true; J.down = false; G.snd.clippers(0); this.flush(); const q = c.p.cutter;
    if (q && J.keep) { q.set(J.keep); J.keep = undefined; J.peek = false; } if (J.want && q && J.order) { const s = score(q.map, J.want, J.from, q.natural, (i, m) => q.shown(i, m)), o = J.order, good = s >= BARBER.good, pay = Math.round(o.pay * Math.max(0, (s - .15) / .85)), tip = good ? Math.round(o.pay * BARBER.tip) : 0, L = good ? LOVE : s > .55 ? FINE : BAD, line = L[Math.floor(Math.random() * L.length)], pr = c.p; J.az = 0; J.el = .05; J.zoom = 1.5; J.peek = false; G.ui.bark(pr.root, line); G.snd.voice(pr.look.shape[0] === 'f' ? 1.25 : .85, line.length);  if (good) G.snd.roy('fanfare'); else if (s < .4) G.snd.slip('violin'); else G.snd.ui('cash');
      if (pay + tip) G.econ.money(pay + tip, `Haircut: ${o.n}`); G.econ.xp(Math.round(BARBER.xp * Math.max(.2, s))); G.s.stats.cuts = (G.s.stats.cuts ?? 0) + 1; G.s.stats.bestCut = Math.max(G.s.stats.bestCut ?? 0, Math.round(s * 100)); J.ask.replaceChildren(h('b', '', good ? 'Perfect haircut' : s > .55 ? 'Good enough' : pay ? 'They will wear a hat' : 'They are not paying for that'), h('p', '', `“${line}”`), h('p', 'pay', pay + tip ? `+${usd(pay)}${tip ? ` and a ${usd(tip)} tip` : ''}` : 'No money')); void G.game.save(); } else { J.az = 0; J.el = .05; J.zoom = 1.5; J.ask.replaceChildren(h('b', '', 'Ta-da'), h('p', '', `${J.who} has to live with it now.`)); G.snd.roy('fanfare'); }
    await new Promise(r => setTimeout(r, 2600)); if (this.job === J) { this.send('done'); J.ending = false; J.want = J.order = undefined; J.el = .2; J.photo.replaceChildren(); J.ask.replaceChildren(h('b', '', 'Next!'), h('p', '', 'Someone is on the way. Press Esc to stop.')); J.match.hidden = true; this.draw(); }
  }
  private stop() { const J = this.job; if (!J) return; this.flush(); this.job = undefined; G.snd.clippers(0); removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); J.tool.removeFromParent(); this.ch[J.i].p?.cutter?.mark(null); const P = G.player; endPose(P.person); P.mode = 'foot'; P.col.setEnabled(true); P.teleport(chairX(J.i), floor() + .05, ROW.z + 1.15, 0); P.person.play('Idle_Loop', .2); this.send('leave'); }
  private flush() { const J = this.job!; if (!J.buf.size) return; const d = new Uint8Array(J.buf.size * 3); let k = 0; for (const [i, v] of J.buf) { d[k++] = i & 255; d[k++] = i >> 8; d[k++] = v; } J.buf.clear(); this.tell(d); }
  /** Cuts what is under the tool. p is in head joint space. */
  private work(c: Chair, p: THREE.Vector3, dt: number) {
    const J = this.job!, q = c.p!.cutter!, line = lineAt(p), d: number[] = [], put = (i: number, v: number) => { if (q.map[i] !== v) { d.push(i & 255, i >> 8, v); J.buf.set(i, v); } }; J.next -= dt; if (J.kind !== 'clip' && J.next > 0) return;
    if (J.kind === 'clip') { const g = GUARDS[J.guard][1]; for (const [i, w] of near(p, .021)) { if (w < .5 || !q.natural[i]) continue; const l = line === null ? g : Math.max(g, nearest(line)); if ((q.map[i] & 15) > l) put(i, l | q.map[i] & 240); } }
    else if (J.kind === 'snip') { J.next = .2; for (const [i, w] of near(p, line === null ? .027 : .034)) { if (w < .5 || !q.natural[i]) continue; const s = q.shown(i), l = line === null ? Math.max(1, s - 1) : Math.min(s, nearest(line)); if (l < s) put(i, l | q.map[i] & 240); } G.snd.barber('snip'); J.bite = 1; }
    else if (J.kind === 'spray') { J.next = .09; for (const [i, w] of near(p, .026)) if (w > .5 && q.natural[i] && q.map[i] >> 4 !== J.dye) put(i, q.map[i] & 15 | J.dye << 4); if (Math.random() < .12) G.snd.barber('spray'); }
    else { J.next = .13; for (const [i, w] of near(p, .026)) if (w > .5 && q.natural[i] && q.map[i] !== J.from[i]) { const s = q.shown(i), full = q.shown(i, J.from); put(i, s >= full ? J.from[i] : s + 1 | J.from[i] & 240); } }
    if (d.length) { const n = this.cut(J.i, Uint8Array.from(d)) ?? 0; if (J.kind === 'clip') J.bite = n ? 1 : J.bite; }
  }

  // ---- everyone ----
  sync(m: BarberMsg | null) {
    if (!this.ready) return; const st = m?.ch.length ? m.ch : Array.from({ length: N }, () => ({ c: '', b: '', npc: 0, at: 0, cut: '' }));
    for (const e of m?.ev ?? []) { const c = this.ch[e.i], cut = readCut(e.cut) ?? uncut(); if (e.npc) { if (c.own && c.sat) { const p = c.own; c.own = undefined; c.p = undefined; p.cut(plain(cut) ? null : cut); p.play('Walk_Loop', .2); p.root.position.y = floor(); this.gone.push({ p, x: chairX(e.i), z: ROW.z + .9, t: 0, dx: e.i % 2 ? .35 : -.35 }); } } if (e.c === this.id) { const by = e.b; if (by && by !== 'house' && e.k === 'done') G.ui.banner('Your new haircut', `By ${G.net.members.get(by)?.name ?? 'a friend'}. No refunds.`, true); this.up(cut); } }
    st.forEach((s, i) => { const c = this.ch[i], was = c.st; c.st = s; if (was.npc !== s.npc || was.c !== s.c) { c.sat = false; c.cape?.removeFromParent(); c.cape = undefined; if (c.own) { c.own.dispose(); c.own = undefined; } if (c.p && was.c && was.c !== this.id) endPose(c.p); c.p = undefined; c.loading = false; } });
   
  }
  /** Hair cut by someone else. */
  snips(m: { i: number; d: ArrayBuffer }) { this.cut(m.i, new Uint8Array(m.d)); }
  private who(c: Chair, i: number) {
    const s = c.st; if (s.c) return s.c === this.id ? G.player.person : G.others.map.get(s.c)?.person; if (s.npc && !c.own && !c.loading) { c.loading = true; const q = s.npc; void Person.make(customer(q).look).then(p => { if (this.ch[i].st.npc !== q || c.own) { p.dispose(); return; } p.root.position.set(chairX(i), floor(), ROW.z + 12); G.scene.add(p.root); p.play('Walk_Loop', 0); c.own = p; }); } return c.own;
  }
  update(dt: number) {
    if (!this.ready) return; if (!G.net.on && this.solo.tick(this.now)) this.sync(this.solo.take()); const P = G.player, far = Math.hypot(G.cam.position.x - ROW.x, G.cam.position.z - ROW.z) > 120; if (poleTex.t) poleTex.t.offset.y -= dt * .25; if (this.staff) { const s = this.staff, d = Math.hypot(G.cam.position.x - s.root.position.x, G.cam.position.z - s.root.position.z); s.root.visible = d < 140 && !this.ch.some(c => c.house); s.setLod(d < 16 ? 0 : d < 45 ? 1 : 2); if (d < 70) s.update(dt); } this.bits.update(dt);
    this.gone = this.gone.filter(w => { w.t += dt; w.z += dt * 1.35; w.x += dt * w.dx; const y = Math.abs(w.z - ROW.z) < 2.8 ? floor() : G.world.T.at(w.x, w.z); w.p.root.position.set(w.x, y, w.z); w.p.root.rotation.y = Math.atan2(w.dx, 1.35); w.p.setLod(w.t < 8 ? 0 : 1); w.p.update(dt); if (w.t > 24) { w.p.dispose(); return false; } return true; });
    if (far) return;
    this.ch.forEach((c, i) => {
      const s = c.st, p = this.who(c, i); if (p !== c.p) { c.p = p; c.sat = false; c.cape?.removeFromParent(); c.cape = undefined; }
      if (p && s.npc) { const left = 10.5 - (this.now - s.at) / 1000 * 1.9; p.setLod(0); if (left > 0) { const z = ROW.z + .95 + left, y = left < 1.8 ? floor() : G.world.T.at(chairX(i), z); p.root.position.set(chairX(i), y, z); p.root.rotation.y = Math.PI; p.play('Walk_Loop', .2, 1.35); p.update(dt); } else { p.root.position.set(chairX(i), floor() + LIFT, ROW.z + .02); p.root.rotation.y = 0; p.play(this.job?.ending && this.job.i === i ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop', .25); p.update(dt); if (!c.sat && left < -.7) this.seated(c, i, p); } }
      else if (p && s.c && !c.sat) { if (p.cur === 'Sitting_Idle_Loop' && (p.root.position.y > floor() + .05)) { if ((c.wait += dt) > .6) { c.wait = 0; this.seated(c, i, p); } } }
      this.staffAt(c, i, dt);
    });
    if (this.sit && this.ch[this.sit.i].st.c !== this.id && G.t - this.sit.since > 2) { G.ui.toast('That chair was taken first', 'warn'); this.up(this.sit.from); } if (this.job && this.ch[this.job.i].st.b !== this.id && G.t - this.job.since > 2) { G.ui.toast('Someone else is cutting at that chair', 'warn'); G.ui.close(); }
    if (this.sit) { if (P.mode !== 'sit' && this.ch[this.sit.i].st.c === this.id) { P.sit(chairX(this.sit.i), floor() + LIFT, ROW.z + .02, 0); } this.film(dt); }
    const J = this.job; if (J) { const c = this.ch[J.i], K = J.keys, top = G.ui.top === 'barber'; if (!J.ending && top) { J.az += ((K.has('d') || K.has('ArrowRight') ? 1 : 0) - (K.has('a') || K.has('ArrowLeft') ? 1 : 0)) * dt * 1.9; J.el = clamp(J.el + ((K.has('w') || K.has('ArrowUp') ? 1 : 0) - (K.has('s') || K.has('ArrowDown') ? 1 : 0)) * dt * 1.3, -.45, 1.25); } if ((J.sendT -= dt) < 0) { J.sendT = .12; this.flush(); } const q = c.p?.cutter;
      if (q && J.want && c.sat) { const pk = K.has('c') && !J.ending; if (pk !== J.peek) { J.peek = pk; if (pk) { J.keep = q.map.slice(); q.set(J.want); } else if (J.keep) { q.set(J.keep); J.keep = undefined; } } if ((J.matchT -= dt) < 0 && !J.peek) { J.matchT = .25; const v = score(q.map, J.want, J.from, q.natural, (k, m) => q.shown(k, m)); (J.match.querySelector('b') as HTMLElement).style.transform = `scaleX(${v})`; J.match.querySelector('em')!.textContent = `${Math.round(v * 100)}%`; J.match.classList.toggle('good', v >= BARBER.good); } } }
  }
  /** They have settled into the chair: cape on, hair ready to cut. */
  private seated(c: Chair, i: number, p: Person) { c.sat = true; c.p = p; p.cut(readCut(c.st.cut) ?? uncut()); p.root.updateMatrixWorld(true); c.cape = wearCape(p, chairX(i), ROW.z); if (this.job?.i === i) this.greet(c); }
  /** The house barber at a chair that asked for him. */
  private staffAt(c: Chair, i: number, dt: number) {
    const on = c.st.b === 'house'; if (!on) { if (c.house) { c.house.dispose(); c.house = undefined; c.tool?.removeFromParent(); c.tool = undefined; if (this.staff) this.staff.root.visible = true; } return; }
    if (!c.house && !c.hiring) { c.hiring = true; void Person.make({ shape: 'm1', outfit: 2, hair: 3, skin: 1, tint: '#f4efe2', pant: '#2b2d33', hairTint: HAIR_TINTS[0] }).then(p => { c.hiring = false; if (c.st.b !== 'house' || c.house) { p.dispose(); return; } c.house = p; c.hAt = 2.4; if (this.staff) this.staff.root.visible = false; G.scene.add(p.root); c.tool = tool('clip'); G.scene.add(c.tool); }); } const p = c.house; if (!p) return;
    const X = chairX(i), busy = G.t - c.aimT < 1.2, want = busy ? Math.atan2(c.aim.x - X, c.aim.z - ROW.z) + .25 : 2.4; let d = want - c.hAt; d = Math.atan2(Math.sin(d), Math.cos(d)); const step = clamp(d, -dt * 1.8, dt * 1.8); c.hAt += step; p.root.position.set(X + Math.sin(c.hAt) * R, floor(), ROW.z + Math.cos(c.hAt) * R); p.root.rotation.y = c.hAt + Math.PI; p.play(Math.abs(d) > .25 ? 'Walk_Loop' : 'Idle_Loop', .2); p.update(dt); if (c.tool!.userData.want && c.tool!.userData.is !== c.tool!.userData.want) { const k = c.tool!.userData.want as Kind; c.tool!.removeFromParent(); c.tool = tool(k); c.tool.userData.is = c.tool.userData.want = k; G.scene.add(c.tool); }
    if (busy) this.reach(p, c.tool!, c.aim, new V(c.aim.x - X, .12, c.aim.z - ROW.z).normalize()); else { handsAt(p, { r: p.root.localToWorld(new V(-.2, 1.1, .3)) }, .4, 1); this.inHand(p, c.tool!); }
  }
  /** Puts the tool on the hair at p, pointing in along n, with the barber's hands behind it. */
  private reach(p: Person, t: THREE.Object3D, at: THREE.Vector3, n: THREE.Vector3) { const c = p.root.position, side = new V(c.x - at.x, .1, c.z - at.z).normalize(), d = n.clone().multiplyScalar(.55).add(side.multiplyScalar(.6)).normalize(); t.visible = true; t.position.copy(at); t.lookAt(at.clone().add(d)); handsAt(p, { r: at.clone().addScaledVector(d, .17).add(new V(0, -.02, 0)), l: at.clone().addScaledVector(n, .07).add(new V(0, .07, 0)).addScaledVector(side, .12) }, .7, .6); }
  private inHand(p: Person, t: THREE.Object3D) { const m = p.bones.hand_r.getWorldPosition(new V()), q = p.root.rotation.y; t.visible = true; t.position.set(m.x + Math.sin(q) * .1, m.y + .08, m.z + Math.cos(q) * .1); t.lookAt(m); }
  /** The shop lamps at night: enough to see what is being cut. */
  light() { if (this.job || this.sit) G.scene.environmentIntensity += G.world.sky.night * 3.6; }
  /** After the player has been placed for this frame, and before their pose is sent to the others. */
  late(dt: number) {
    const J = this.job; if (!J) return; const P = G.player, c = this.ch[J.i], X = chairX(J.i); let d = J.az + 1.3 - J.fi; d = Math.atan2(Math.sin(d), Math.cos(d)); J.fi += d * damp(7, dt); P.p.set(X + Math.sin(J.fi) * R, floor(), ROW.z + Math.cos(J.fi) * R); P.vis.copy(P.p); P.yaw = J.fi + Math.PI; const pr = P.person; pr.root.position.copy(P.p); pr.root.rotation.set(0, P.yaw, 0); pr.root.visible = true; pr.setLod(0); pr.play(Math.abs(d) > .2 ? 'Walk_Loop' : 'Idle_Loop', .2); pr.root.updateMatrixWorld(true); J.bite = Math.max(0, J.bite - dt * 5); const q = c.sat ? c.p?.cutter : undefined, cut = (J.down || J.tap) && !J.ending && !J.peek && G.ui.top === 'barber';
    let hit = null; if (q && !J.ending) { const o = G.cam.position.clone(), r = new V(J.ptr.x, J.ptr.y, .5).unproject(G.cam).sub(o).normalize(); hit = q.hit(o, r); } q?.mark(hit ? hit.p : null);
    if (hit && q) { const W = q.world().clone(), at = hit.p.clone().applyMatrix4(W), n = hit.n.clone().transformDirection(W); if (cut) { J.tap = false; this.work(c, hit.p, dt); at.addScaledVector(new V().randomDirection(), J.kind === 'clip' ? .0015 : 0); } else at.addScaledVector(n, .03); this.reach(pr, J.tool, at, n); if (J.kind === 'snip') for (const b of J.tool.children) b.rotation.y = (b.name === 'b1' ? 1 : -1) * (.06 + (1 - J.bite) * .2); } else { handsAt(pr, { r: pr.root.localToWorld(new V(-.2, 1.15, .32)) }, .4, 1); this.inHand(pr, J.tool); }
    G.snd.clippers(J.kind === 'clip' && q && !J.ending ? cut && hit ? J.bite > .3 ? 1.5 : 1 : .35 : 0);
  }
  /** The barber looks at the head; a customer of the house barber gets a small film. */
  camera(dt: number) {
    const J = this.job, s = this.sit; if (!J && !s?.film) { this.snap = true; return false; } const i = J ? J.i : s!.i, c = this.ch[i], X = chairX(i), y = floor() + (c.p && c.sat ? 1.38 : 1.3); let e: THREE.Vector3, l = new V(X, y + .02, ROW.z - .02), fov = 38; const q = c.sat ? c.p?.cutter : undefined; if (q) l.set(0, .07, .02).applyMatrix4(q.world());
    if (J) e = new V(Math.sin(J.az) * Math.cos(J.el), Math.sin(J.el), Math.cos(J.az) * Math.cos(J.el)).multiplyScalar(J.zoom).add(l);
    else { const t = s!.film, a = s!.t ? .25 : t < 2.2 ? -.9 : Math.atan2(c.aim.x - X, c.aim.z - ROW.z) - 1.0, d = s!.t ? 1.15 : t < 2.2 ? 2.6 - t * .4 : 1.15; e = new V(Math.sin(a) * d, s!.t ? .06 : t < 2.2 ? .5 : .22, Math.cos(a) * d).add(l); fov = 40; }
    const k = this.snap ? 1 : damp(J ? 9 : 2.6, dt); this.cam.lerp(e, k); this.at.lerp(l, k); this.snap = false; const C = G.cam; C.position.copy(this.cam); C.up.set(0, 1, 0); C.lookAt(this.at); if (Math.abs(C.fov - fov) > .01) { C.fov = fov; C.updateProjectionMatrix(); } return true;
  }
  marks(): [number, number, string][] { return [[ROW.x, ROW.z, 'Barbershop']]; }
}
export { Cutter, UNCUT };
