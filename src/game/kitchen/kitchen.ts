/** Kitchen shifts: Rick's Drive-Thru and Pagliacheese Pizza, for one to four cooks. You walk around a whole kitchen seen from above, fetch, chop, grill or bake, put orders together and serve them at the window.
 * The rules are in server/kitchen.js. On a shared campus the server runs the kitchen and everyone in it sees the same counters; alone, the browser runs it.
 * Shared: crew, food, orders, score, fires, where each cook is. Local: the customers outside the window and the camera. */
import { wasd } from '../../ui/touch';
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { h, btn } from '../../ui/dom';
import { Person } from '../../npc/chars';
import { wear } from '../../npc/suit';
import { limb } from '../../npc/pose';
import { JOBS, KITCHEN_PAY, type Job } from '../econ.data';
import { usd } from '../econ';
import { Stage, V, cl, pick, rnd } from '../shift/stage';
import { folk } from '../shift/cast';
import { clearFood, food } from '../shift/food';
import { CUT, HEAT, Kitchens, MAX_CREW, PLACES, ROUND_MS, SPEED, along, goal, tiles, type Item, type KitchenEvent, type KitchenRow, type KitchenView, type Order, type Place } from '../../../server/kitchen.js';
import { knife, puffs, room, TOP, type Room } from './room';

const ME = 'me', R = .29, DASH = 10.5;
interface Cook { id: string; p?: Person; x: number; z: number; yaw: number; tx: number; tz: number; tyaw: number; sp: number; hold: string; item?: THREE.Object3D; knife: THREE.Object3D; tag: HTMLElement; chop: number; pulse: number }
interface Spot { it: string; o?: THREE.Object3D; bar: HTMLElement; fill: HTMLElement; flame?: THREE.Group; puff: number }
interface Guest { id: number; p?: Person; x: number; tx: number; out: number; sad: boolean }
interface On { place: Place; j: Job; s: Stage; r: Room; el: HTMLElement; me: Cook; cooks: Map<string, Cook>; spots: Spot[]; guests: Guest[]; tix: HTMLElement; tick: Map<number, { el: HTMLElement; bar: HTMLElement }>; card: HTMLElement; tm: HTMLElement; ring: HTMLElement; num: HTMLElement; pts: HTMLElement; gb: HTMLElement; gt: HTMLElement; keys: Set<string>; dash: number; cool: number; dir: THREE.Vector2; sent: number; workAt?: [number, number, number]; paid: number; last: string; shown: string; hint: number; pad: boolean[]; count: number; left: number; art: Record<string, string> }

export class Kitchen {
  on?: On; rows: KitchenRow[] = []; v: KitchenView | null = null; solo = new Kitchens(); private opening = false;
  get id() { return G.net.on ? G.net.pid : ME; }
  private get now() { return G.net.on ? G.net.now() : Date.now(); }
  /** A kitchen of this place with friends in it and room for one more. */
  friends(place: string) { return this.rows.find(r => r.place === place && r.ph !== 'over' && r.crew.length < MAX_CREW && !r.crew.includes(this.id)); }
  name(id: string) { return id === this.id ? 'You' : G.net.members.get(id)?.name ?? 'A cook'; }
  private send(m: { op: string; place?: Place; i?: number; x?: number; z?: number }) {
    if (G.net.on) { G.net.emit('kit', m); return; } const K = this.solo, t = Date.now(); if (m.op === 'join') K.join(ME, m.place!); else if (m.op === 'leave') K.leave(ME); else if (m.op === 'go') K.go(ME, t); else { if (m.x !== undefined) K.move(ME, m.x, m.z!); if (m.op === 'use') K.use(ME, m.i!, t); else if (m.op === 'work') K.work(ME, m.i!, t); } this.pull();
  }
  private pull() { const r = this.solo.of(ME); if (!r) { if (this.v) this.sync(null); } else if (r.dirty) { r.dirty = false; this.sync(structuredClone(this.solo.view(r))); } }

  /** Builds the kitchen and joins a crew there. */
  async open(j: Job) {
    if (this.on || this.opening || !(j.id in PLACES)) return; this.opening = true; const place = j.id as Place, el = G.ui.modal('kit', () => this.quit()); el.classList.add('clear', 'sf', 'kt'); let gone = false; const obs = () => gone || !el.isConnected; await G.ui.fade(true); const s = new Stage();
    try {
      const r = room(s, place), w = r.w, H = r.h, art = this.icons(s, place); s.scene.background = new THREE.Color(place === 'burger' ? '#5b6067' : '#564a44'); s.key.position.set(w / 2 - 5, 13, H + 3); s.key.target.position.set(w / 2, 0, H / 2); s.key.intensity = 2.3; s.shade(8.6); s.fill.intensity = .85;
      s.view([w / 2, 12.1, H / 2 + 9.8], [w / 2, .2, H / 2 - .62], place === 'burger' ? 35 : 36, true);
      const top = h('div', 'sfTop'), who = h('div', 'sfWho'), clock = h('div', 'sfClock'), pts = h('div', 'sfPts'), gl = h('span'), gb = h('i'), num = h('b', '', '0'), gt = h('small'), tm = h('b', '', '3:00'), ring = h('i'), keys = h('div', 'sfKeys'), tix = h('div', 'ktTix'), card = h('div', 'sfCard'); who.append(h('strong', '', j.place), h('span', '', j.n)); clock.append(tm, ring); gl.append(gb); pts.append(num, gl, gt); top.append(who, clock, pts); el.append(top, tix, s.layer, keys, card);
      const me = this.cook(s, this.id), o: On = this.on = { place, j, s, r, el, me, cooks: new Map([[this.id, me]]), spots: tiles(place).map(() => { const bar = h('div', 'ktBar'), fill = h('i'); bar.style.display = 'none'; bar.append(fill); s.layer.append(bar); return { it: '', bar, fill, puff: 0 }; }), guests: [], tix, tick: new Map(), card, tm, ring, num, pts, gb, gt, keys: new Set(), dash: 0, cool: 0, dir: new THREE.Vector2(0, 1), sent: 0, paid: 0, last: '', shown: '', hint: 0, pad: [], count: 0, left: 0, art };
      for (const [k, n, f] of [[' ', 'Grab / put down', 'Space'], ['e', 'Chop / put out', 'E'], ['shift', 'Dash', 'Shift']] as const) { const b = h('button'); b.append(h('kbd', '', f), h('span', '', n)); b.type = 'button'; b.tabIndex = -1; b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); this.act(k); }; keys.append(b); } if (G.input.touch) el.append(wasd()); else keys.prepend(h('span', 'ktMove', 'WASD to move'));
      const at = (e: PointerEvent) => s.ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); el.onpointermove = at; el.onpointerdown = e => { if ((e.target as HTMLElement).closest('.sfCard,button')) return; at(e); s.down = true; }; el.onpointerup = el.onpointercancel = () => { s.down = false; };
      addEventListener('keydown', this.kd); addEventListener('keyup', this.ku); addEventListener('blur', this.blur); this.v = null; this.send({ op: 'join', place }); s.step(.001); try { await G.r.compileAsync(s.scene, s.cam); } catch { /* compiled on first use instead */ }
      if (!obs()) G.jobs.view = s; void o;
    } catch (e) { console.error('kitchen', e); gone = true; G.ui.toast('The kitchen is closed right now.', 'warn'); if (el.isConnected) G.ui.close(); s.dispose(); } finally { this.opening = false; await G.ui.fade(false); }
  }
  /** Small pictures of the ingredients, taken from the models themselves. */
  private icons(s: Stage, place: Place) {
    const out: Record<string, string> = {}, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 10), r = G.r, c = document.createElement('canvas'), n = 112; c.width = c.height = n; const g = c.getContext('2d')!; sc.environment = s.scene.environment; sc.background = new THREE.Color('#b59a72'); const l = new THREE.DirectionalLight('#fff', 2.6); l.position.set(1, 3, 2); sc.add(l, new THREE.AmbientLight('#fff', .9)); const px = r.getPixelRatio(), vp = r.getViewport(new THREE.Vector4());
    for (const k of new Set(Object.values(PLACES[place].crates))) { const o = food({ k, s: k === 'dough' ? 0 : 1 }); sc.add(o); const b = new THREE.Box3().setFromObject(o), m = b.getCenter(new V()), z = b.getSize(new V()).length(); cam.position.copy(m).add(new V(0, 1, .95).setLength(z * 2.15)); cam.lookAt(m); cam.updateMatrixWorld(); r.setRenderTarget(null); r.setViewport(0, 0, n / px, n / px); r.setScissor(0, 0, n / px, n / px); r.setScissorTest(true); r.render(sc, cam); g.drawImage(r.domElement, 0, r.domElement.height - n, n, n, 0, 0, n, n); out[k] = c.toDataURL(); o.removeFromParent(); } r.setScissorTest(false); r.setViewport(vp); return out;
  }
  private cook(s: Stage, id: string): Cook {
    const c: Cook = { id, x: 0, z: 0, yaw: Math.PI, tx: 0, tz: 0, tyaw: Math.PI, sp: 0, hold: '', knife: s.add(knife()), tag: h('b', 'ktName', id === this.id ? '' : this.name(id)), chop: 0, pulse: 0 }; c.knife.visible = false; if (id !== this.id) s.layer.append(c.tag);
    void Person.make({ ...(id === this.id ? G.s.look : G.net.members.get(id)?.look ?? G.s.look), wear: 0 }).then(p => { if (!this.on || this.on.s !== s || this.on.cooks.get(id) !== c) { p.dispose(); return; } wear(p, this.on.place === 'burger' ? 'ricks' : 'chef'); c.p = s.person(p, c.x, 0, c.z, c.yaw); p.setLod(1); p.play('Idle_Loop', 0); }); return c;
  }
  private quit() {
    const o = this.on; this.send({ op: 'leave' }); this.v = null; if (!o) return; this.on = undefined; G.jobs.view = null; removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); removeEventListener('blur', this.blur); G.snd.kitchen('sizzle', 0); o.s.dispose(); clearFood();
  }
  private blur = () => { this.on?.keys.clear(); };
  private kd = (e: KeyboardEvent) => {
    const o = this.on; if (!o || e.key === 'Escape' || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code, dir = ({ KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd' } as Record<string, string>)[c]; if (this.v?.ph !== 'play' && this.v?.ph !== 'count') return;
    if (dir) { o.keys.add(dir); e.preventDefault(); } if (e.repeat) return; if (c === 'Space') { e.preventDefault(); this.act(' '); } else if (c === 'KeyE') { e.preventDefault(); this.act('e'); } else if (c.startsWith('Shift')) this.act('shift');
  };
  private ku = (e: KeyboardEvent) => { const d = ({ KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd' } as Record<string, string>)[e.code]; if (d) this.on?.keys.delete(d); };
  /** The station in front of the player: the closest one in reach, with a strong preference for what they face. */
  target() {
    const o = this.on!, m = o.me, w = o.r.w, T = tiles(o.place); let best = -1, bs = 1e9; for (let r = Math.floor(m.z) - 1; r <= Math.floor(m.z) + 1; r++) for (let c = Math.floor(m.x) - 1; c <= Math.floor(m.x) + 1; c++) { const i = r * w + c; if (c < 0 || r < 0 || c >= w || r >= o.r.h || T[i] === '.') continue; const dx = c + .5 - m.x, dz = r + .5 - m.z, d = Math.hypot(dx, dz); if (d > 1.5) continue; const f = (dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw)) / d; if (f < .25) continue; const k = d - f * 1.1; if (k < bs) { bs = k; best = i; } } return best;
  }
  act(k: string) {
    const o = this.on, v = this.v; if (!o || v?.ph !== 'play') return; const m = o.me, i = this.target(); if (k === 'shift') { if (o.cool > 0) return; o.dash = .17; o.cool = .65; G.snd.foot('jump', .9); o.s.burst(new V(m.x, .08, m.z), '#e9e2d2', 5, { v: .9, s: .03, d: .35 }); return; } if (i < 0) return;
    m.pulse = 1; if (k === ' ') this.send({ op: 'use', i, x: m.x, z: m.z }); else { const c = v.cells[i], on = c.by.includes(this.id); if (on) { this.send({ op: 'work', i: -1, x: m.x, z: m.z }); o.workAt = undefined; } else { o.workAt = [m.x, m.z, i]; this.send({ op: 'work', i, x: m.x, z: m.z }); if (!c.fire && !(c.it && !c.it.s && CUT[c.it.k])) G.snd.ui('close'); } }
  }

  /** What the server, or our own kitchen, says is going on. */
  sync(v: KitchenView | null) {
    const was = this.v, o = this.on; this.v = v; if (!o) { if (v && G.net.on) G.net.emit('kit', { op: 'leave' }); return; } if (!v) { if (was) { G.ui.toast('The kitchen closed.', 'note'); G.ui.close(); } return; }
    const w = o.r.w; for (const id of v.crew) if (!o.cooks.has(id)) { const c = this.cook(o.s, id), n = v.crew.indexOf(id); c.x = c.tx = w / 2 - 1.5 + n; c.z = c.tz = 1.5; o.cooks.set(id, c); if (was) { G.snd.ui('msg'); o.s.say(`${this.name(id)} joined the shift.`, 2.5); } }
    for (const [id, c] of o.cooks) if (!v.crew.includes(id)) { c.item?.removeFromParent(); c.knife.removeFromParent(); c.tag.remove(); if (c.p) o.s.drop(c.p); o.cooks.delete(id); o.s.say(`${this.name(id)} left the shift.`, 2.5); }
    if (!was || was.ph !== v.ph) { if (!was || v.ph === 'count') { const n = v.crew.indexOf(this.id), m = o.me; m.x = m.tx = w / 2 - 1.5 + n; m.z = m.tz = 1.5; m.yaw = Math.PI; o.sent = 0; o.count = 0; } if (v.ph === 'over' && was?.ph === 'play') this.pay(v); else if (v.ph === 'over' && !was) o.paid = v.startAt; }
    this.board(v); for (const c of o.cooks.values()) this.hold(c, v.hands[c.id] ?? null); v.cells.forEach((c, i) => this.cell(i, c.it, !!c.fire)); this.tickets(v); for (const e of v.ev) this.event(e, v);
    if (o.workAt && !v.cells[o.workAt[2]]?.by.includes(this.id)) o.workAt = undefined;
  }
  /** The card in the middle: who is here, and starting. */
  private board(v: KitchenView) {
    const o = this.on!; const sig = `${v.ph}|${v.crew}|${v.startAt}`; o.num.textContent = String(v.score); const g = goal(o.place, v.best); o.gb.style.transform = `scaleX(${Math.min(1, v.score / g)})`; o.pts.classList.toggle('tip', v.score >= g); o.gt.textContent = `Tip at ${g}`; if (sig === o.shown) return; o.shown = sig; const c = o.card; c.classList.toggle('slip', v.ph === 'over'); c.style.display = v.ph === 'open' || v.ph === 'over' ? '' : 'none'; if (v.ph !== 'open') { if (v.ph === 'count' || v.ph === 'play') (document.activeElement as HTMLElement | null)?.blur(); return; }
    const go = btn(v.crew.length > 1 ? `Start with ${v.crew.length} cooks` : 'Start the shift', () => this.send({ op: 'go' }), 'btn'), L = h('div', 'ktCrew'); for (let i = 0; i < MAX_CREW; i++) L.append(h('span', v.crew[i] ? 'in' : '', v.crew[i] ? this.name(v.crew[i]) : 'Free spot'));
    c.replaceChildren(h('h2', '', o.j.n), h('p', '', o.place === 'burger' ? 'Take a wrapper, put on what the ticket says, and serve it at the window. Patties go on the grill, vegetables on a board. Get them off before they burn.' : 'Roll dough on a board, top it, bake it, box it and serve it at the window. Get it out of the oven before it burns.'), L, h('p', 'ktSmall', G.net.on ? 'Friends can walk up to the entrance outside and join, even during the shift.' : 'Play on a shared campus to cook with up to three friends.'), go); go.focus();
  }
  private model(it: Item | null) { return it ? `${it.k}${it.s}${it.box ? 'b' : ''}${it.in ?? ''}` : ''; }
  private hold(c: Cook, it: Item | null) { const k = this.model(it); if (k === c.hold) return; c.hold = k; c.item?.removeFromParent(); c.item = it ? this.on!.s.add(food(it)) : undefined; c.pulse = 1; }
  private cell(i: number, it: Item | null, fire: boolean) {
    const o = this.on!, q = o.spots[i], k = this.model(it), w = o.r.w, t = tiles(o.place)[i], x = i % w + .5, z = Math.floor(i / w) + .5; if (k !== q.it) { q.it = k; q.o?.removeFromParent(); q.o = it ? o.s.add(food(it), x, t === 'O' ? .88 : t === 'G' ? TOP + .11 : t === 'B' ? TOP + .045 : TOP, t === 'O' ? z + .12 : z) : undefined; if (q.o && t !== 'O') { q.o.rotation.y = i * 1.7 % .5 - .25; o.s.pop(q.o, .22); } }
    if (fire && !q.flame) { const g = q.flame = new THREE.Group(); for (let f = 0; f < 7; f++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.13, .62, 9, 3), new THREE.MeshBasicMaterial({ color: ['#ffd36a', '#ff9a2e', '#ff4a12'][f % 3], transparent: true, opacity: .88 })); c.position.set(Math.cos(f * 2.4) * .26, .28, Math.sin(f * 2.4) * .24); g.add(c); } o.s.add(g, x, TOP, z); } else if (!fire && q.flame) { q.flame.removeFromParent(); q.flame = undefined; }
  }
  private tickets(v: KitchenView) {
    const o = this.on!, M = PLACES[o.place].menu; for (const [id, t] of o.tick) if (!v.orders.some(q => q.id === id)) { o.tick.delete(id); t.el.classList.add('gone'); setTimeout(() => t.el.remove(), 260); }
    for (const q of v.orders) if (!o.tick.has(q.id)) { const el = h('div', 'ktTic'), row = h('div'), bar = h('i'); for (const k of M[q.m][1]) { const im = h('img'); im.src = o.art[k]; im.alt = k; im.title = k; row.append(im); } el.append(h('b', '', M[q.m][0]), row, bar); o.tix.append(el); o.tick.set(q.id, { el, bar }); if (v.ph === 'play') G.snd.ui('bell'); }
    for (const q of v.orders) if (!o.guests.some(g => g.id === q.id)) { const g: Guest = { id: q.id, x: rnd(0, 1) < .5 ? -6 : o.r.w + 6, tx: 0, out: 0, sad: false }; o.guests.push(g); void folk().then(p => { if (this.on !== o || g.out > 8) { p.dispose(); return; } g.p = o.s.person(p, g.x, 0, -1.1, 0); p.setLod(1); p.play('Walk_Loop', 0); }); }
    const L = v.orders.map((q: Order) => o.guests.find(g => g.id === q.id)!), T = tiles(o.place), a = T.indexOf('P'), n = T.filter(t => t === 'P').length; L.forEach((g, i) => { g.tx = a + n / 2 + (i - (L.length - 1) / 2) * .82; }); for (const g of o.guests) if (!g.out && !L.includes(g)) g.out = .001;
  }
  private at(i: number, y = 1.35) { const w = this.on!.r.w; return new V(i % w + .5, y, Math.floor(i / w) + .5); }
  private event(e: KitchenEvent, v: KitchenView) {
    const o = this.on!, s = o.s, S = G.snd, mine = 'by' in e && e.by === this.id; if (e.k === 'no') { if (mine) { s.say(e.why + '.', 1.6); S.ui('close'); } return; }
    if (e.k === 'take') S.foot('jump', 1.1); else if (e.k === 'put') { S.chess('place', .6, 0, .75); if (tiles(o.place)[e.i] === 'G') S.kitchen('hiss'); s.burst(this.at(e.i, TOP + .1), '#f3ead6', 4, { v: .7, s: .018, d: .3 }); } else if (e.k === 'add') { S.chess('place', .7, 0, 1.15); s.burst(this.at(e.i, TOP + .15), ['#ffd98a', '#fff'], 6, { v: .9, s: .016, d: .4 }); } else if (e.k === 'bin') { S.chess('knock', .8, 0, .7); } else if (e.k === 'box') S.chess('place', .8, 0, .6);
    else if (e.k === 'cut') { S.ui('good'); s.burst(this.at(e.i, TOP + .15), ['#8fcb55', '#f1dcae', '#fff'], 10, { v: 1.2, s: .02 }); } else if (e.k === 'done') { S.roy('ping'); s.mark(0, this.at(e.i), 'Ready!'); } else if (e.k === 'burnt') { S.ui('bad'); s.mark(0, this.at(e.i), 'Burnt'); } else if (e.k === 'fire') { S.roy('buzz'); s.hit(2); s.say('Fire! The extinguisher is by the window.', 3); } else if (e.k === 'out') { S.ui('good'); s.burst(this.at(e.i, 1.1), puffs, 24, { v: 1.4, s: .07, g: -1 }); }
    else if (e.k === 'gone') { S.ui('bad'); s.mark(0, new V(o.r.w / 2, 1.6, -.6), `−2 ${PLACES[o.place].menu[e.m][0]} gave up`); s.say(pick(['“I could have grown a cow by now.”', '“My compliments to nobody.”', '“I am telling my followers. Both of them.”', '“I will eat my own sandwich. From home.”']), 2.4); }
    else if (e.k === 'serve') { const p = this.at(e.i, 1.3); s.mark(0, p, `+${e.pts}${e.tip > 1 ? ' Fast!' : ''}`); s.burst(p, ['#ffd98a', '#e8c547', '#fff'], 16 + e.tip * 6, { v: 2 }); s.hit(1); s.pop(o.r.bell, .3); S.ui('bell'); S.roy('note', 284 * 2 ** (Math.min(12, v.served) / 12)); const g = o.guests.find(q => !q.out && !v.orders.some(k => k.id === q.id)) ?? o.guests.find(q => q.out && q.out < .1); if (g) g.p?.once('Yes', undefined, 1.4); }
  }
  /** Everyone in the crew is paid in full by their own game. */
  private pay(v: KitchenView) {
    const o = this.on!, j = o.j; if (o.paid === v.startAt) return; o.paid = v.startAt; const P = KITCHEN_PAY[o.place], g = goal(o.place, v.best), good = v.score >= g, per = Math.round(v.score / (1 + P.share * (v.best - 1)) * P.pay), sum = P.base + per + (good ? P.tip : 0), k = 'job:' + j.id, was = G.s.stats[k] ?? 0, r = G.econ.reward('job', j.id); G.econ.xp(P.xp); G.s.stats[k] = Math.max(was, v.score); G.s.stats.shifts = (G.s.stats.shifts ?? 0) + 1; G.econ.money(sum, `${j.n} shift at ${j.place}`); G.snd.roy(good ? 'fanfare' : 'ping'); if (good) o.s.burst(new V(o.r.w / 2, 2, 2.5), ['#e8c547', '#4b2e83', '#fff'], 70, { v: 4, d: 1.5 });
    const t = h('table'), row = (a: string, b: string, cls = '') => { const q = h('tr', cls); q.append(h('th', '', a), h('td', '', b)); t.append(q); }; row('Turning up', usd(P.base)); row(`${v.score} points${v.best > 1 ? `, ${v.best} cooks` : ''}`, usd(per)); row(good ? 'Tip' : `Tip (needs ${g})`, good ? usd(P.tip) : usd(0)); row('Paid', usd(sum), 'sum'); const again = btn('Another shift', () => this.send({ op: 'go' }), 'btn alt'), done = btn('Done', () => G.ui.close(), 'btn'), b = h('div', 'sfEnd'); b.append(done, again); const nx = JOBS[JOBS.indexOf(j) + 1];
    o.card.replaceChildren(h('small', '', j.place), h('h2', '', good ? 'Great shift' : 'Shift over'), t, h('p', '', `${v.served} served, ${v.lost} gave up. +${r.xp + P.xp} XP.${v.score > was && was ? ` New best score, up from ${was}.` : ` Best score: ${Math.max(was, v.score)}.`}`)); if (nx && r.first) o.card.append(h('p', '', `${G.jobs.locked(nx) ? 'Next' : 'New job open'}: ${nx.n} at ${nx.place}.${G.jobs.locked(nx) ? ` ${G.jobs.locked(nx)}.` : ''}`)); o.card.append(b); o.shown = ''; this.board(v); done.focus(); void G.game.save();
  }
  /** The campus changed or the line dropped: whatever kitchen this was, it is gone. */
  reset(rows: KitchenRow[]) { this.rows = rows; this.solo = new Kitchens(); this.v = null; if (this.on) { G.ui.toast('The connection changed, so the shift ended.', 'warn'); G.ui.close(); } }
  /** Another cook moved: x, z, yaw. */
  moved(d: { p: string; m: number[] }) { const c = this.on?.cooks.get(d.p); if (!c || d.p === this.id) return; [c.tx, c.tz, c.tyaw] = d.m; }

  private free(x: number, z: number) { const o = this.on!, w = o.r.w, T = tiles(o.place); for (let r = Math.floor(z - R); r <= Math.floor(z + R); r++) for (let c = Math.floor(x - R); c <= Math.floor(x + R); c++) { if (c >= 0 && r >= 0 && c < w && r < o.r.h && T[r * w + c] === '.') continue; const nx = cl(x, c, c + 1), nz = cl(z, r, r + 1); if ((x - nx) ** 2 + (z - nz) ** 2 < R * R - 1e-6) return false; } return true; }
  /** Moves in small steps and slides along counters and round their corners. */
  private walk(dx: number, dz: number) {
    const m = this.on!.me, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .06)), ax = dx / n, az = dz / n; for (let i = 0; i < n; i++) { if (this.free(m.x + ax, m.z + az)) { m.x += ax; m.z += az; continue; } const a = this.free(m.x + ax, m.z), b = this.free(m.x, m.z + az); if (a && Math.abs(ax) > 1e-5) m.x += ax; else if (b && Math.abs(az) > 1e-5) m.z += az; else { const s = Math.hypot(ax, az) * .7; for (const q of [1, -1]) { const ex = az ? q * s : 0, ez = az ? 0 : q * s; if (this.free(m.x + ex + ax, m.z + ez + az * 1) || this.free(m.x + ex * 4 + ax, m.z + ez * 4 + az)) { if (this.free(m.x + ex, m.z + ez)) { m.x += ex; m.z += ez; } break; } } } }
  }
  /** A gamepad, read here because the campus controls are off while a window is open. */
  private pad(o: On) { const g = [...navigator.getGamepads?.() ?? []].find(q => q?.connected); if (!g) return [0, 0]; const b = (n: number) => !!g.buttons[n]?.pressed, hit = (n: number) => { const d = b(n), r = d && !o.pad[n]; o.pad[n] = d; return r; }; if (hit(0)) this.act(' '); if (hit(2)) this.act('e'); if (hit(1)) this.act('shift'); const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0; return Math.hypot(x, y) > .22 ? [x, y] : [(b(15) ? 1 : 0) - (b(14) ? 1 : 0), (b(13) ? 1 : 0) - (b(12) ? 1 : 0)]; }

  update(real: number) {
    if (!G.net.on && this.solo.rooms.length) { this.solo.tick(Date.now()); this.pull(); } const o = this.on, v = this.v; if (!o || G.jobs.view !== o.s) return; const s = o.s, dt = s.step(real), m = o.me, now = this.now, live = v?.ph === 'play'; if (!v) return;
    // the player
    let [ax, az] = this.pad(o); if (o.keys.size) { ax = (o.keys.has('d') ? 1 : 0) - (o.keys.has('a') ? 1 : 0); az = (o.keys.has('s') ? 1 : 0) - (o.keys.has('w') ? 1 : 0); } else if (s.down) { const p = s.on(GROUND); if (p) { ax = p.x - m.x; az = p.z - m.z; if (Math.hypot(ax, az) < .3) ax = az = 0; } }
    const L = Math.hypot(ax, az); if (L > 1) { ax /= L; az /= L; } o.cool -= dt; o.dash -= dt; const x0 = m.x, z0 = m.z; if (!live) ax = az = 0; if (L > .05 && live) { o.dir.set(ax, az).normalize(); let d = Math.atan2(ax, az) - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * (1 - Math.exp(-18 * dt)); }
    const sp = o.dash > 0 ? DASH : SPEED; if (o.dash > 0) { ax = o.dir.x; az = o.dir.y; } if (ax || az) this.walk(ax * sp * dt, az * sp * dt);
    for (const c of o.cooks.values()) if (c !== m) { const dx = m.x - c.x, dz = m.z - c.z, d = Math.hypot(dx, dz); if (d < .52 && d > .001 && live) this.walk(dx / d * Math.min(.52 - d, 2 * dt), dz / d * Math.min(.52 - d, 2 * dt)); } m.sp = Math.hypot(m.x - x0, m.z - z0) / Math.max(dt, .001);
    if (o.workAt && Math.hypot(m.x - o.workAt[0], m.z - o.workAt[1]) > .22) { o.workAt = undefined; this.send({ op: 'work', i: -1, x: m.x, z: m.z }); }
    if (G.net.on && (o.sent -= real) <= 0 && v.crew.length > 1) { o.sent = 1 / 15; G.net.sock?.volatile.emit('kitp', [+m.x.toFixed(3), +m.z.toFixed(3), +m.yaw.toFixed(2)]); } else if (!G.net.on) this.solo.move(ME, m.x, m.z);
    // the tile in front
    const i = live ? this.target() : -1, mk = o.r.mark; mk.visible = i >= 0; if (i >= 0) { const p = this.at(i, TOP + .03); mk.position.lerp(p, mk.visible ? 1 - Math.exp(-26 * dt) : 1); (mk.material as THREE.MeshBasicMaterial).opacity = .7 + Math.sin(s.t * 7) * .2; }
    for (const c of o.cooks.values()) this.pose(c, dt, v, now);
    this.heat(v, now, dt); this.crowd(dt, v); o.r.tick(s.t);
    // clock, tickets
    const left = v.ph === 'play' ? Math.max(0, v.endAt - now) : v.ph === 'over' ? 0 : ROUND_MS, sec = Math.ceil(left / 1000), txt = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; if (txt !== o.last) { o.last = txt; o.tm.textContent = txt; o.tm.parentElement!.classList.toggle('low', live && sec <= 15); if (live && sec <= 5 && sec > 0) G.snd.ui('click'); } o.ring.style.transform = `scaleX(${left / ROUND_MS})`;
    for (const q of v.orders) { const t = o.tick.get(q.id); if (!t) continue; const k = cl((q.end - now) / (q.end - q.at), 0, 1); t.bar.style.transform = `scaleX(${k})`; t.bar.style.background = k > .5 ? '#3f9b4c' : k > .25 ? '#d99a1c' : '#c8321f'; t.el.classList.toggle('hurry', k < .22); }
    if (v.ph === 'count') { const n = Math.ceil((v.startAt - now) / 1000); if (n !== o.count && n > 0 && n < 4) { o.count = n; s.mark(0, new V(o.r.w / 2, 1.2, o.r.h / 2), String(n)); G.snd.ui('click'); } } else if (live && o.count !== -1) { o.count = -1; s.mark(0, new V(o.r.w / 2, 1.2, o.r.h / 2), 'Cook!'); G.snd.ui('mission'); }
  }
  /** Legs, arms and what is in them. */
  private pose(c: Cook, dt: number, v: KitchenView, now: number) {
    const o = this.on!, p = c.p; if (c !== o.me) { const x = c.x, z = c.z, k = 1 - Math.exp(-15 * dt), far = Math.hypot(c.tx - c.x, c.tz - c.z) > 3; c.x += (c.tx - c.x) * (far ? 1 : k); c.z += (c.tz - c.z) * (far ? 1 : k); let d = c.tyaw - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * k; c.sp += ((far ? 0 : Math.hypot(c.x - x, c.z - z) / Math.max(dt, .001)) - c.sp) * (1 - Math.exp(-12 * dt)); }
    c.pulse = Math.max(0, c.pulse - dt * 5); if (!p) { if (c.item) c.item.visible = false; return; } const i = v.cells.findIndex(q => q.by.includes(c.id)), cell = v.cells[i], fire = !!cell?.fire; if (i >= 0) { const w = o.r.w, a = Math.atan2(i % w + .5 - c.x, Math.floor(i / w) + .5 - c.z); let d = a - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * (1 - Math.exp(-14 * dt)); }
    p.root.position.set(c.x, 0, c.z); p.root.rotation.y = c.yaw; const run = c.sp > 5.5; p.play(c.sp > .35 ? run ? 'Sprint_Loop' : 'Jog_Fwd_Loop' : 'Idle_Loop', .12, c.sp > .35 ? cl(c.sp / (run ? 7 : 3.4), .6, 1.7) : 1); p.root.updateMatrixWorld(true);
    const f = new V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), l = new V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)), B = p.bones, arm = (q: 'l' | 'r', at: THREE.Vector3) => limb(B['upperarm_' + q], B['lowerarm_' + q], B['hand_' + q], at, new V(0, -.8, 0).addScaledVector(l, q === 'l' ? .7 : -.7).addScaledVector(f, -.35)); c.knife.visible = i >= 0 && !fire;
    if (c.item) { const it = v.hands[c.id], box = it?.box ? .36 : it?.k === 'pizza' ? .33 : it?.k === 'tray' ? .26 : .15, ext = it?.k === 'ext', at = new V(c.x, 1.0 + c.pulse * .07, c.z).addScaledVector(f, .34 + (box > .3 ? .12 : 0)); c.item.visible = true; c.item.position.copy(at); if (ext) c.item.position.y -= .18; c.item.rotation.y = c.yaw; for (const q of ['l', 'r'] as const) arm(q, at.clone().addScaledVector(l, (q === 'l' ? 1 : -1) * box).add(new V(0, .04, 0)));
      if (fire && i >= 0) { c.chop -= dt; if (c.chop < 0) { c.chop = .05; const z = this.at(i, 1.1), a = at.clone().addScaledVector(f, .25).add(new V(0, .2, 0)), k = Math.random(); o.s.burst(a.lerp(z, k), puffs, 2, { v: .5, s: .06 + k * .06, g: -.6, d: .5 }); if (Math.random() < .3) G.snd.barber('spray'); } } }
    else if (i >= 0) { const z = this.at(i, TOP + .1), k = (now / 1000 * 4.6) % 1, up = Math.abs(Math.sin(k * Math.PI)) * .2, roll = cell.it?.k === 'dough'; if (k < c.chop) { if (!roll) { G.snd.kitchen('chop'); o.s.burst(z, { lettuce: '#8fcb55', tomato: '#d8321f', onion: '#d9b7d4', mushroom: '#e6d8bf' }[cell.it?.k ?? ''] ?? '#fff', 2, { v: .9, s: .016, d: .35 }); } else { G.snd.foot('jump', .6); o.s.burst(z, '#fff6e0', 3, { v: .8, s: .02, d: .4 }); } } c.chop = k;
      const h1 = z.clone().addScaledVector(l, -.1).addScaledVector(f, -.12).add(new V(0, roll ? .06 : .1 + up, 0)).addScaledVector(f, roll ? Math.sin(k * 6.28) * .14 : 0), h2 = z.clone().addScaledVector(l, .14).addScaledVector(f, roll ? Math.sin(k * 6.28) * .14 - .12 : -.1).add(new V(0, .06, 0)); arm('r', h1); arm('l', h2); c.knife.visible = !roll; c.knife.position.copy(h1).addScaledVector(f, .12).add(new V(0, -.03, 0)); c.knife.rotation.set(up * 1.6, c.yaw, 0, 'YXZ'); if (roll && o.spots[i].o) { const q = 1 + along(cell, now) * .9; o.spots[i].o!.scale.set(q, 1.2 - along(cell, now) * .75, q); } }
    if (c !== o.me) { const q = new V(c.x, 1.95, c.z).project(o.s.cam); c.tag.style.transform = `translate(${(q.x * .5 + .5) * innerWidth}px,${(.5 - q.y * .5) * innerHeight}px) translate(-50%,-100%)`; }
  }
  /** Bars over boards and burners, smoke, flames and sizzling. */
  private heat(v: KitchenView, now: number, dt: number) {
    const o = this.on!, T = tiles(o.place); let sz = 0; v.cells.forEach((c, i) => {
      const q = o.spots[i], H = HEAT[T[i]]; let k = -1, cls = ''; if (c.fire) { k = along(c, now); cls = 'fire'; q.flame?.children.forEach((f, n) => { const z = Math.sin(o.s.t * (9 + n) + n * 2) * .5 + .5; f.scale.set(.8 + z * .4, .7 + z * .8, .8 + z * .4); f.position.y = .22 + z * .12; }); if (k <= 0) k = -1; } else if (H && c.it) { const e = now - c.at; if (!c.it.s) k = e / H[0]; else if (c.it.s === 1) { k = (e - H[0]) / H[1]; cls = k > .55 ? 'burn' : 'done'; } else { k = 1; cls = 'fire'; } } else if (c.it && !c.it.s && (c.by.length || c.p)) k = along(c, now);
      q.bar.style.display = k < 0 ? 'none' : ''; if (k >= 0) { q.bar.className = 'ktBar ' + cls; q.fill.style.transform = `scaleX(${cl(k, 0, 1)})`; const p = this.at(i, T[i] === 'O' ? 1.95 : 1.42).project(o.s.cam); q.bar.style.transform = `translate(${(p.x * .5 + .5) * innerWidth}px,${(.5 - p.y * .5) * innerHeight}px) translate(-50%,-50%)`; }
      if (H) { const on = c.it && !c.fire ? 1 : 0; sz += on; o.r.heat(i, on); q.puff -= dt; if (on && q.puff < 0) { const b = c.it!.s; q.puff = b === 2 ? .05 : b ? .14 : .22; o.s.burst(this.at(i, T[i] === 'O' ? 1.5 : 1.15).add(new V(rnd(-.15, .15), 0, T[i] === 'O' ? .4 : 0)), b === 2 ? '#3b3632' : b ? '#b9b3ab' : '#e6e2dc', 1, { v: .25, g: -1.1, s: b === 2 ? .09 : .05, d: .9 }); } } if (c.fire) { q.puff -= dt; if (q.puff < 0) { q.puff = .06; o.s.burst(this.at(i, 1.7), '#4a4440', 1, { v: .3, g: -1.5, s: .1, d: 1.1 }); } sz += .5; }
    }); G.snd.kitchen('sizzle', v.ph === 'play' ? Math.min(1, sz * .4) : 0);
  }
  /** Customers outside: they walk up, wait at the window, and leave happy or not. */
  private crowd(dt: number, v: KitchenView) {
    const o = this.on!; for (const g of o.guests.slice()) { if (g.out) { g.out += dt; g.x += dt * 1.7 * (g.id % 2 ? 1 : -1) * (g.out > .7 ? 1 : 0); if (g.p && g.out > .7) { g.p.play('Walk_Loop'); g.p.root.rotation.y = g.id % 2 ? Math.PI / 2 : -Math.PI / 2; } if (g.out > 8) { if (g.p) o.s.drop(g.p); o.guests = o.guests.filter(q => q !== g); } } else { const d = g.tx - g.x, st = Math.min(Math.abs(d), dt * 2.4); g.x += Math.sign(d) * st; const p = g.p; if (p) { const go = Math.abs(d) > .03; p.play(go ? 'Walk_Loop' : g.id % 3 ? 'Idle_Loop' : 'Idle_FoldArms_Loop', .2, go ? 1.5 : 1); const y = go ? Math.sign(d) * Math.PI / 2 : 0; p.root.rotation.y += (y - p.root.rotation.y) * (1 - Math.exp(-10 * dt)); const q = v.orders.find(k => k.id === g.id); if (q && !p.busy && !go && (q.end - this.now) / (q.end - q.at) < .25 && Math.random() < dt * .6) p.once('Idle_No_Loop', 1.2); } } g.p?.root.position.set(g.x, 0, -1.05 - (g.id % 2) * .18 * (g.out ? 3 : 0)); }
  }
}
const GROUND = new THREE.Plane(new V(0, 1, 0), 0);
