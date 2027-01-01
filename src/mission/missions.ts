/** Side missions anyone on campus can join: who is in which one, the invitation in the chat, the vote to skip a scene, and the missions themselves. Alone, the same rules run in the browser. */
import type * as THREE from 'three';
import { G } from '../core/ctx';
import { KINDS, Missions, SCENE, votes, type Kind, type MissionOp, type MissionState } from '../../server/mission.js';
import type { Prompt } from '../game/game';
import { Dust, Pins, Stage, div } from './kit';
import { Gubby } from './gubby';
import { Rainier } from './rainier';
import { Costco } from './costco';
import { Wsu } from './wsu';
import { StudySpot } from './ode';
import { Pilchuck } from './pilchuck/hike';
import { Martians } from './mars/mars';

const ME = 'me';
export const TITLE: Record<Kind, string> = { gubby: 'Gubby’s 20 cups', rainier: 'Rainier Erupts', costco: 'Costco Club: the hot dog drop', wsu: 'Bring Back Husk', ode: 'A seat in Odegaard', pilchuck: 'Peaks and Professors: Mount Pilchuck', mars: 'Ride Home from Mars' };
const NONE: MissionState = { gubby: null, rainier: null, costco: null, wsu: null, ode: null, pilchuck: null, mars: null, wall: 0 };

export class SideMissions {
  s: MissionState = NONE; gubby: Gubby; rainier: Rainier; costco: Costco; wsu: Wsu; ode: StudySpot; pilchuck: Pilchuck; mars: Martians; private solo = new Missions(); private smoke = new Dust(1100, false); private fire = new Dust(1300, true); private pins = new Pins(); private told: Record<Kind, number> = { gubby: 0, rainier: 0, costco: 0, wsu: 0, ode: 0, pilchuck: 0, mars: 0 }; private leaving = false; private in: Kind | null = null; private team = new Set<string>();
  constructor() { this.gubby = new Gubby(this, new Stage(), this.smoke, this.pins); this.rainier = new Rainier(this, new Stage(), this.smoke, this.fire, this.pins); this.costco = new Costco(this, new Stage(), this.smoke, this.fire, this.pins); this.wsu = new Wsu(this, new Stage(), this.smoke, this.fire, this.pins); this.ode = new StudySpot(this, new Stage(), this.pins); this.pilchuck = new Pilchuck(this, new Stage(), this.smoke, this.pins); this.mars = new Martians(this, new Stage(), this.smoke, this.fire, this.pins); this.vote.hidden = true; document.querySelector('#ui')!.append(this.vote); }
  async init() { this.rainier.init(); this.costco.init(); await this.gubby.init(); await this.ode.init(); await this.pilchuck.init(); this.sync(G.net.mis); }
  get id() { return G.net.on ? G.net.pid : ME; }
  get now() { return G.net.on ? G.net.now() : this.clock; }
  /** The clock of a mission played alone. It stands still while the game is paused. */
  private clock = Date.now();
  get mine(): Kind | null { return KINDS.find(k => this.s[k]?.team.some(p => p.id === this.id)) ?? null; }
  /** Flying, with Siddarth's powers or in the suit. */
  get flying() { return this.rainier.flying || this.wsu.flying || this.mars.flung || this.mars.riding; }
  /** Thrown into the sky by lightning: a loose body on its way to Mars. */
  get flung() { return this.mars.flung; }
  /** In a scene or in the air. */
  get air() { return this.rainier.busy || this.costco.busy || this.wsu.busy || this.ode.busyScene || this.pilchuck.busy || this.mars.busy; }
  /** Up on Mount Pilchuck, an hour's drive from campus: the campus and its people are not there. */
  get away() { return this.pilchuck.away || this.mars.there; }
  /** Where the player is when that is not campus. */
  get where() { return this.mars.there ? 'Mars' : 'Mount Pilchuck'; }
  /** The screen after a lost mission is open, so a free mouse is no reason to pause. */
  get over() { return this.rainier.asking || this.wsu.asking || this.ode.asking; }
  get red() { return this.rainier.red; }
  /** The time of day a mission wants, if it wants one. */
  get hour() { return this.mars.hour ?? this.pilchuck.hour ?? this.wsu.hour; }
  /** The state as the server, or the mission played alone, has it. */
  sync(s: MissionState | null) { this.s = s ?? (G.net.on ? NONE : this.solo.state()); }
  async op(d: MissionOp): Promise<boolean> { if (G.net.on) return G.net.mission(d); const p = G.player.p, ok = this.solo.op(ME, G.s.name || 'You', d, [p.x, p.y, p.z], this.clock); if (ok) this.sync(null); return ok; }

  /** Why the player cannot join right now. */
  private cannot() { const P = G.player; return G.royale.on || G.titan.on || G.mog.on || G.chess.on || G.undead.on || G.ss.flying || G.ss.busy || G.duel?.hidden || G.game.scene || G.rag.down || P.mode === 'busy' || !!this.mine; }
  async start(k: Kind, again = false) { if (this.cannot()) return; if (G.race.mine) G.race.toggle(); if (k === 'rainier') await G.ss.init().catch(() => undefined); if (await this.op({ k, op: 'start', again })) return; if (this.s[k]) this.join(k); else G.ui.toast('Could not start the mission', 'warn'); }
  join(k: Kind) { if (this.mine === k) return; if (this.cannot()) { G.ui.toast('Finish what you are doing first', 'warn'); return; } if (G.race.mine) G.race.toggle(); if (k === 'mars' && !this.mars.there) { if (this.away || !this.mars.zap()) G.ui.toast('Go outside first', 'warn'); return; } void this.op({ k, op: 'join' }).then(ok => { if (!ok) G.ui.toast('That mission is over', 'warn'); }); }
  /** Resolves once the server has answered, and by then the state without this player has arrived. */
  leave() { const k = this.mine; return k ? this.op({ k, op: 'leave' }) : Promise.resolve(false); }
  /** The mission that can be joined with the key, if there is one. */
  get offer(): Kind | null { if (this.mine) return null; const L = KINDS.filter(k => { const M = this.s[k]; return M && M.phase !== 'win' && M.phase !== 'lose'; }); return L.sort((a, b) => this.s[b]!.at - this.s[a]!.at)[0] ?? null; }

  prompts(L: Prompt[]) { this.pilchuck.prompts(L); this.mars.prompts(L); if (this.away) return; this.gubby.prompts(L); this.rainier.prompts(L); this.costco.prompts(L); this.wsu.prompts(L); this.ode.prompts(L); }
  /** What a mission offers inside a library. */
  indoors(L: Prompt[]) { this.ode.indoors(L); }
  marks() { return [...this.gubby.marks(), ...this.rainier.marks(), ...this.costco.marks(), ...this.wsu.marks(), ...this.ode.marks(), ...this.pilchuck.marks()]; }
  beamOf(id: string, b: [number, number, number] | null) { if (id === this.id) return; if (this.s.wsu?.team.some(p => p.id === id)) this.wsu.beamOf(id, b); else this.rainier.beamOf(id, b); }
  update(dt: number) {
    if (!G.playing) return; if (this.mine && !this.leaving && (G.royale.on || G.titan.on)) { this.leaving = true; void this.op({ k: this.mine, op: 'leave' }).finally(() => { this.leaving = false; }); } if (!G.net.on) { if (G.ui.paused) return; this.clock += dt * 1000; if (this.solo.tick(this.clock)) this.sync(null); }
    for (const k of KINDS) { const M = this.s[k]; if (!M || M.seed === this.told[k]) continue; this.told[k] = M.seed; if (!G.net.on || G.royale.on || M.team[0]?.id === this.id || M.phase === 'win' || M.phase === 'lose') continue; G.ui.soc.say(null, `${M.by} started ${TITLE[k]}.`, { t: `Join (${G.input.label('mission')})`, go: () => { G.ui.closeAll(); this.join(k); }, on: () => this.offer === k }); G.snd.ui('mission'); }
    const me = this.mine; if (me !== this.in) { const was = this.in; this.in = me; this.team.clear(); if (was) this[was].end(); if (me) { for (const p of this.s[me]!.team) this.team.add(p.id); this[me].begin(); } } else if (me && G.net.on) for (const p of this.s[me]!.team) if (!this.team.has(p.id)) { this.team.add(p.id); G.ui.soc.say(null, `${p.name} joined ${TITLE[me]}.`); }
    if (G.input.consume('mission') && !G.ui.blocking) { const k = this.offer; if (k) this.join(k); }
    for (const o of this.hid) o.visible = true; this.hid.length = 0; this.pins.begin(); this.gubby.update(dt); this.rainier.update(dt); this.costco.update(dt); this.wsu.update(dt); this.ode.update(dt); this.pilchuck.update(dt); this.mars.update(dt); this.skip(); this.smoke.update(dt); this.fire.update(dt); this.pins.end();
  }
  /** After the other players have moved. */
  late(dt: number) { this.pilchuck.late(dt); this.mars.late(dt); this.gubby.trays(); this.wsu.late(dt); }
  private vote = div('skipv'); private scene = ''; private since = 0; private asked = false;
  /** Any scene of any mission ends early once more than half of the team has asked for it. Everybody sees the count. */
  private skip() {
    const k = this.mine, s = k && this.s[k], me = s?.team.find(p => p.id === this.id), on = !!s && !!me && SCENE[k!].includes(s.phase) && G.game.scene && !G.ui.paused, key = on ? s.seed + s.phase : ''; if (key !== this.scene) { this.scene = key; this.since = G.t; this.asked = false; } const t = G.t - this.since; this.vote.hidden = !on || t < 1.5; if (!on || t < 1.5) return;
    const n = s.team.length, v = s.team.filter(p => p.skip).length, text = me.skip ? `You voted to skip  ·  ${v} of ${votes(n)} votes` : `${G.input.label('jump')}: ${n > 1 ? `vote to skip  ·  ${v} of ${votes(n)} votes` : 'skip'}`; if (this.vote.textContent !== text) this.vote.textContent = text;
    if (G.input.down.has(G.input.keys.jump) || G.input.pad.on && G.input.raw('jump')) { if (!me.skip && !this.asked) { this.asked = true; void this.op({ k: k!, op: 'skip' }); } } else this.asked = false;
  }
  camera(dt: number) {
    if (this.pilchuck.camera(dt) || this.mars.camera(dt)) return true;
    if (!this.gubby.camera(dt) && !this.costco.camera(dt) && !this.ode.camera(dt)) return this.rainier.camera(dt) || this.wsu.camera(dt);
    // a friend standing where the camera has to be is not drawn for that frame
    const c = G.cam.position; for (const p of [G.player.person, ...[...G.others.map.values()].map(o => o.person)]) if (p?.root.visible && Math.hypot(p.root.position.x - c.x, p.root.position.z - c.z) < 1.4) { p.root.visible = false; this.hid.push(p.root); }
    return true;
  }
  private hid: THREE.Object3D[] = [];
}
