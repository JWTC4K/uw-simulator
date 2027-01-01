/** Races with other players, on any course: joining, the start line, the arch over the next checkpoint, items and the race board.
 * The first to join picks the course by where they stand; everyone else on campus can join from anywhere until it starts. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import { h } from '../ui/dom';
import { COUNT_MS, Race, type RaceState, type Racer } from '../../server/race.js';
import { COURSES, course, type Course, type Spot } from '../../server/courses.js';
import { CARS, PAINT } from '../vehicles/models';
import { fmt } from './trials';
import type { Prompt } from './game';

const YELLOW = '#e8c547', ME = 'me', NONE = (): RaceState => ({ phase: 'idle', course: 'lemon', startAt: 0, endAt: 0, racers: [], items: { off: [], bricks: [] }, boards: {} });
export const clockText = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`;
export const place = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

export class Races {
  s: RaceState = NONE(); c: Course = COURSES[0];
  /** Painted arrows: only for someone who is in the race. */ private marks!: THREE.InstancedMesh;
  private solo = new Race(); private lined = false; private best: Record<string, number> = {}; private gate = 0; private count = -1; private arch = new THREE.Group(); private line = new THREE.Group(); private box = h('div', 'race sh'); private big = h('div', 'count'); private t = 0;
  constructor() {
    this.pick(COURSES[0]); this.gantry(this.arch, '', 1); this.arch.visible = false; G.scene.add(this.line, this.arch);
    const ui = document.querySelector('#ui')!; this.box.style.display = this.big.style.display = 'none'; ui.append(this.box, this.big);
  }
  /** Lays the arrows and the finish line for course c. */
  private pick(c: Course) {
    this.c = c; this.marks?.removeFromParent(); this.marks?.geometry.dispose(); this.marks = undefined!; this.paint(); this.line.clear(); this.gantry(this.line, c.loop ? c.n.toUpperCase() : 'FINISH', c.car ? 2.6 : 1); this.arch.scale.x = c.car ? 2.6 : c.loop ? 1 : 1.5; this.stand(this.line, c.gates[c.gates.length - 1]); this.line.visible = false;
  }
  private who = { me: ME, pos: (id: string) => { if (id === this.id) return G.player.p; const o = G.others.map.get(id); return o?.s ? new THREE.Vector3(o.x, o.y, o.z) : null; }, name: (id: string) => id === this.id ? 'You' : G.net.members.get(id)?.name ?? 'Someone' };
  private get id() { return G.net.on ? G.net.pid : ME; }
  private get now() { return G.net.on ? G.net.now() : Date.now(); }
  get mine() { return this.s.racers.find(r => r.id === this.id); }
  /** Join key or the start line prompt: joins, or drops out of the race you are in. */
  toggle(on?: string) {
    if (G.royale?.no('Racing')) return;
    const p = this.s.phase, inIt = !!this.mine;
    if (!inIt && (p === 'count' || p === 'run')) { G.ui.toast('Race in progress'); return; }
    if (inIt && p === 'over') return; if (!inIt && G.trials.run) { G.ui.toast('Finish your time trial first', 'note'); return; }
    const near = COURSES.find(c => !c.loop && Math.hypot(G.player.p.x - c.at(0).x, G.player.p.z - c.at(0).z) < 14), at = on ?? near?.id ?? 'lemon', no = p === 'idle' || p === 'over' ? G.econ.closed(at) : ''; if (!inIt && no) { G.ui.toast(`${course(at).n}: ${no.toLowerCase()}.`, 'warn'); return; }
    if (G.net.on) { G.net.emit('race', inIt ? { op: 'quit' } : { op: 'join', on: at }); return; }
    if (inIt) this.solo.leave(ME); else this.solo.join(ME, Date.now(), at); this.sync(this.solo.take());
  }
  /** Takes in the race as the server (or the solo race) sees it. */
  sync(s: RaceState | null) {
    const was = this.s.phase, had = this.mine; this.s = s ?? NONE(); const me = this.mine; if (this.s.course !== this.c.id) this.pick(course(this.s.course)); const C = this.c; this.who.me = this.id;
    if (was === 'idle' && this.s.phase === 'open') G.ui.toast(me ? 'Race open' : `${C.n} race starting. ${G.input.label('race')} to join`, 'note', 'Race');
    else if (!had && me) G.ui.toast(`Joined. ${G.input.label('race')} to leave`, 'note', 'Race');
    if (me && !had) { this.gate = 0; this.lined = false; }
    if (me && me.gate > this.gate) { this.gate = me.gate; G.snd.ui(me.time ? 'found' : 'click'); if (me.time) { if (!this.best[C.id] || me.time < this.best[C.id]) this.best[C.id] = me.time; const pl = this.standing().findIndex(r => r.id === me.id) + 1, win = pl === 1 && (this.s.racers.length > 1 || !G.net.on), w = G.econ.reward(win ? 'raceWin' : 'race', C.id, win ? `Won the ${C.n}` : `Raced the ${C.n}`), b = (this.s.boards[C.id] ?? []).findIndex(e => e.n === G.s.name) + 1; G.ui.banner(`${place(pl)} place`, `${C.n} in ${clockText(me.time)}.${b ? ` ${place(b)} fastest on this campus.` : ''} +$${w.money}, ${w.xp} XP`); } }
    if (!me || this.s.phase === 'over' || this.s.phase === 'idle') { if (G.veh) G.veh.hold = false; }
    if (G.kart && !G.trials?.run) { G.kart.lay(me && this.s.phase !== 'idle' ? C : null, this.who); if (me) { G.kart.sync(this.s.items, me.item); G.kart.events(this.s.ev); } }
  }
  /** Puts the player in their spot behind the line, on the kind of wheels this course is for. Whoever is in a car already keeps it. Anyone something else still holds (Siddarth's flight, the bus, a train or a station elevator on The Loop, a chess table, Jimmy's dance, the barber's chair, a mog battle, the Tumbling, a side mission that has them in the air or away from campus (Mount Pilchuck, Mars), a football match, a UW Royale match once the bus has left) stays where they are: moving them would leave that running without them, and the dance would wait for ever. Talking to Zoke is not the Tumbling yet, and lines up like any other conversation. They are named one by one: a fall or flying on the ODM gear also makes the player 'busy', but ends by itself, and those players still line up. */
  private lineUp(r: Racer) {
    this.lined = true; const p = this.c.grid(r.slot), y = G.world.T.at(p.x, p.z) + .2, cur = G.veh.cur, car = this.c.car ? cur?.kind === 'car' && CARS[cur.type].len < 6.5 ? [cur.type, cur.color] : ['hatch2', PAINT[r.slot % PAINT.length]] : null; G.ui.closeAll(); if (cur) G.veh.leave(true); if (G.ss.flying || G.transit.on || G.loop?.on || G.loop?.st.some(s => s.lift >= 0) || G.chess.on || G.undead.on || G.barber.sit || G.mog.on || G.titan.on && G.titan.ph !== 'talk' || G.mission.air || G.mission.away || G.foot.on || G.royale.on && G.royale.ph !== 'lobby' && G.royale.ph !== 'done') return; if (G.player.mode === 'sit') G.player.stand();
    G.player.teleport(p.x, y, p.z, p.yaw); if (car) G.veh.enter(car[0], car[1], p.x, p.z, p.yaw); else G.veh.enter('scooter', YELLOW, p.x, p.z, p.yaw); G.player.cy = p.yaw + Math.PI; G.veh.hold = true;
    G.ui.toast(car ? `${G.input.label('sab')}: use an item. ${G.input.label('flip')} in the air: flip` : `${G.input.label('sprint')}: drift. ${G.input.label('sab')}: use an item`, 'note', 'Race');
  }
  standing() { const GATES = this.c.gates, d = (r: Racer) => { const g = GATES[r.gate % GATES.length], o = r.id === this.id ? G.player.p : G.others.map.get(r.id); return r.gate * 1e4 - (o ? Math.hypot(o.x - g.x, o.z - g.z) : 0); }; return [...this.s.racers].sort((a, b) => (a.time || 1e12) - (b.time || 1e12) || d(b) - d(a)); }
  private name(r: Racer) { return r.id === this.id ? G.s.name || 'You' : G.net.members.get(r.id)?.name ?? '…'; }
  prompts(L: Prompt[]) {
    const p = G.player.p, ph = this.s.phase; if (ph !== 'idle' && ph !== 'open' || G.trials.run) return; if (this.mine) { const s = this.c.at(0); if (Math.hypot(p.x - s.x, p.z - s.z) < 14) L.push({ label: 'Leave the race', go: () => this.toggle(), d: -1 }); return; }
    for (const c of COURSES) { const s = c.at(0); if (Math.hypot(p.x - s.x, p.z - s.z) > 9 || ph === 'open' && this.c !== c) continue; const b = this.s.boards[c.id]?.[0], top = b ? ` (fastest here: ${b.n}, ${fmt(b.t / 1000)})` : ''; if (c.loop) L.push({ label: 'Race the Lemon Loop' + top, go: () => this.toggle(c.id), d: -1 }); else if (G.net.on && ph === 'open') L.push({ label: `Join the race: ${c.n}${top}`, go: () => this.toggle(c.id), d: -1 }); }
  }
  update(dt: number) {
    if (!G.playing) return;
    if (!G.net.on && this.solo.phase !== 'idle') { const p = G.player.p; let changed = this.solo.tick(Date.now()); if (this.riding && this.solo.move(ME, p.x, p.z, Date.now(), G.veh.cur!.yaw)) changed = true; if (changed) this.sync(this.solo.take()); }
    if (this.mine?.item && this.s.phase === 'run' && !G.ui.blocking && G.input.consume('sab')) { if (G.net.on) G.net.emit('race', { op: 'use' }); else if (this.solo.use(ME, Date.now())) this.sync(this.solo.take()); }
    if (G.input.consume('race') && !G.ui.blocking) this.toggle();
    const me = this.mine, ph = this.s.phase, now = this.now;
    if (me && ph === 'count' && !this.lined) this.lineUp(me);
    // ground far from where they were may still be loading: keep them on top of it until the start
    if (me && G.veh.hold && G.veh.cur) { const p = this.c.grid(me.slot), y = G.world.T.at(p.x, p.z); if (G.player.p.y < y - .25) { G.player.teleport(p.x, y + .2, p.z, p.yaw); G.veh.cur.pos.copy(G.player.p); } }
    if (ph === 'run' && G.veh.hold) G.veh.hold = false;
    // the big numbers
    let big = ''; if (me && ph === 'count') big = String(Math.max(1, Math.ceil((this.s.startAt - now) / 1000))); else if (me && ph === 'run' && now - this.s.startAt < 900) big = 'GO'; const n = big === 'GO' ? 0 : big ? +big : -1; if (n !== this.count) { this.count = n; if (n >= 0) G.snd.ui(n ? 'click' : 'found'); this.big.textContent = big; this.big.style.display = big ? '' : 'none'; this.big.classList.remove('pop'); void this.big.offsetWidth; this.big.classList.add('pop'); }
    this.marks.visible = !!me && !me.time && ph !== 'over'; this.line.visible = !!me && ph !== 'over';
    // the arch over the checkpoint to head for
    const GATES = this.c.gates;
    const next = me && !me.time && (ph === 'run' || ph === 'count') ? me.gate % GATES.length : -1; this.arch.visible = next >= 0 && next < GATES.length - 1; if (this.arch.visible) this.stand(this.arch, GATES[next]);
    if ((this.t -= dt) > 0) return; this.t = .15;
    const show = ph !== 'idle' && !G.ui.paused; this.box.style.display = show ? '' : 'none'; if (!show) return;
    const L = this.standing(), rank = me ? L.findIndex(r => r.id === me.id) + 1 : 0, secs = Math.max(0, Math.ceil((this.s.startAt - now - COUNT_MS) / 1000));
    const head = ph === 'open' ? `Starts in ${secs + 4}s` : ph === 'count' ? 'Get ready' : ph === 'over' ? 'Results' : clockText(me?.time || Math.max(0, now - this.s.startAt));
    let sub = ph === 'open' ? (me ? `${L.length} joined` : `${this.c.n}. ${L.length} joined. ${G.input.label('race')} to join`) : me && ph === 'run' ? `${this.c.n}. ` + (me.time ? `Finished ${place(rank)}` : `${place(rank)} of ${L.length} · ${Math.round(me.gate / GATES.length * 100)}%`) : this.best[this.c.id] && ph === 'over' ? `${this.c.n}. Your best ${clockText(this.best[this.c.id])}` : `${this.c.n}. ${L.length} racing`;
    if (me && !me.time && ph === 'run') { if (!this.riding) sub = this.c.car ? 'Get back in a car' : 'Get back on a scooter'; else { const g = GATES[me.gate], p = G.player.p, f = G.veh.cur!, dot = ((g.x - p.x) * Math.sin(f.yaw) + (g.z - p.z) * Math.cos(f.yaw)) / (Math.hypot(g.x - p.x, g.z - p.z) || 1); if (dot < -.7 && Math.abs(f.speed) > 2) sub = 'Wrong way'; } }
    const rows = ph === 'run' || ph === 'over' ? L.slice(0, 6).map((r, i) => { const li = h('li', r.id === this.id ? 'me' : ''); li.append(h('span', '', `${i + 1}. ${this.name(r)}`), h('em', '', r.time ? clockText(r.time) : ph === 'over' ? 'DNF' : '')); return li; }) : [];
    const ol = h('ol'); ol.append(...rows); this.box.replaceChildren(h('b', '', head), h('small', '', sub), ol);
  }
  private get riding() { return G.veh.cur?.kind === this.c.veh; }
  /** A yellow arrow every few meters, painted on the ground all the way around. */
  private paint() {
    const s = new THREE.Shape(); s.moveTo(0, .55); s.lineTo(.5, -.15); s.lineTo(.5, -.5); s.lineTo(0, .2); s.lineTo(-.5, -.5); s.lineTo(-.5, -.15); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); const C = this.c, n = Math.floor((C.L - C.start) / (C.car ? 12 : 7)), k = C.car ? 2 : 1, m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: .75, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(k, 1, k);
    for (let i = 0; i < n; i++) { const p = C.at(C.start + i * (C.L - C.start) / n + 3), y = G.world.T.at(p.x, p.z), up = G.world.T.at(p.x + p.dx * .5, p.z + p.dz * .5) - G.world.T.at(p.x - p.dx * .5, p.z - p.dz * .5); q.setFromEuler(e.set(-Math.atan(up), Math.atan2(p.dx, p.dz), 0, 'YXZ')); m.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, y + .05, p.z), q, one)); }
    m.computeBoundingSphere(); m.visible = false; this.marks = m; G.scene.add(m);
  }
  /** Two posts and a banner. Nothing to bump into. */
  private gantry(g: THREE.Group, text: string, wide: number) {
    const yellow = new THREE.MeshStandardMaterial({ color: YELLOW, roughness: .5, emissive: YELLOW, emissiveIntensity: .25 }), post = new THREE.CylinderGeometry(.07, .07, 3.4, 10);
    for (const x of [-2.1 * wide, 2.1 * wide]) { const p = new THREE.Mesh(post, yellow); p.position.set(x, 1.7, 0); g.add(p); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const q = c.getContext('2d')!; q.fillStyle = YELLOW; q.fillRect(0, 0, 512, 64); q.fillStyle = '#1b1133';
    if (text) { q.font = '800 44px "Bricolage Grotesque Variable",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, 256, 35); } else for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) q.fillRect(i * 32, j * 32, 32, 32);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const face = new THREE.MeshBasicMaterial({ map: tex });
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2 * wide + .14, .55, .08), [yellow, yellow, yellow, yellow, face, face]); b.position.y = 3.3; g.add(b);
  }
  private stand(g: THREE.Group, p: Spot) { g.position.set(p.x, G.world.T.at(p.x, p.z), p.z); g.rotation.y = Math.atan2(p.dx, p.dz); }
}
