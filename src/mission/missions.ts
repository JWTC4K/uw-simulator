/** Side missions anyone on campus can join: who is in which one, the invitation in the chat, and the two missions themselves. Alone, the same rules run in the browser. */
import type * as THREE from 'three';
import { G } from '../core/ctx';
import { KINDS, Missions, type Kind, type MissionOp, type MissionState } from '../../server/mission.js';
import type { Prompt } from '../game/game';
import { Dust, Pins, Stage } from './kit';
import { Gubby } from './gubby';
import { Rainier } from './rainier';
import { Pilchuck } from './hike';

const ME = 'me';
export const TITLE: Record<Kind, string> = { gubby: 'Gubby’s 20 cups', rainier: 'Rainier Erupts', pilchuck: 'Peaks and Professors: Mount Pilchuck' };

export class SideMissions {
  s: MissionState = { gubby: null, rainier: null, pilchuck: null }; gubby: Gubby; rainier: Rainier; pilchuck: Pilchuck; private solo = new Missions(); private smoke = new Dust(900, false); private fire = new Dust(700, true); private pins = new Pins(); private told: Record<Kind, number> = { gubby: 0, rainier: 0, pilchuck: 0 }; private leaving = false; private in: Kind | null = null; private team = new Set<string>();
  constructor() { this.gubby = new Gubby(this, new Stage(), this.smoke, this.pins); this.rainier = new Rainier(this, new Stage(), this.smoke, this.fire, this.pins); this.pilchuck = new Pilchuck(this, new Stage(), this.pins); }
  async init() { this.rainier.init(); await Promise.all([this.gubby.init(), this.pilchuck.init()]); this.sync(G.net.mis); }
  get id() { return G.net.on ? G.net.pid : ME; }
  get now() { return G.net.on ? G.net.now() : this.clock; }
  /** The clock of a mission played alone. It stands still while the game is paused. */
  private clock = Date.now();
  get mine(): Kind | null { return KINDS.find(k => this.s[k]?.team.some(p => p.id === this.id)) ?? null; }
  /** Flying with Siddarth's powers. */
  get flying() { return this.rainier.flying; }
  /** In a scene or in the air. */
  get air() { return this.rainier.busy || this.pilchuck.busy; }
  /** Up on Mount Pilchuck, an hour from campus: no autosave, no edge of the map, no fast travel. */
  get away() { return this.pilchuck.away; }
  /** The screen after a lost mission is open, so a free mouse is no reason to pause. */
  get over() { return this.rainier.asking; }
  get red() { return this.rainier.red; }
  /** The state as the server, or the mission played alone, has it. */
  sync(s: MissionState | null) { this.s = s ?? (G.net.on ? { gubby: null, rainier: null, pilchuck: null } : this.solo.state()); }
  async op(d: MissionOp): Promise<boolean> { if (G.net.on) return G.net.mission(d); const p = G.player.p, ok = this.solo.op(ME, G.s.name || 'You', d, [p.x, p.y, p.z], this.clock); if (ok) this.sync(null); return ok; }

  /** Why the player cannot join right now. */
  private cannot() { const P = G.player; return G.royale.on || G.titan.on || G.mog.on || G.chess.on || G.undead.on || G.ss.flying || G.ss.busy || G.duel?.hidden || G.game.scene || G.rag.down || P.mode === 'busy' || !!this.mine; }
  async start(k: Kind, again = false) { if (this.cannot()) return; if (G.race.mine) G.race.toggle(); if (k === 'rainier') await G.ss.init().catch(() => undefined); if (await this.op({ k, op: 'start', again })) return; if (this.s[k]) this.join(k); else G.ui.toast('Could not start the mission', 'warn'); }
  join(k: Kind) { if (this.mine === k) return; if (this.cannot()) { G.ui.toast('Finish what you are doing first', 'warn'); return; } if (G.race.mine) G.race.toggle(); void this.op({ k, op: 'join' }).then(ok => { if (!ok) G.ui.toast('That mission is over', 'warn'); }); }
  leave() { const k = this.mine; if (k) void this.op({ k, op: 'leave' }); }
  /** The mission that can be joined with the key, if there is one. */
  get offer(): Kind | null { if (this.mine) return null; const L = KINDS.filter(k => { const M = this.s[k]; return M && M.phase !== 'win' && M.phase !== 'lose'; }); return L.sort((a, b) => this.s[b]!.at - this.s[a]!.at)[0] ?? null; }

  prompts(L: Prompt[]) { if (this.away) { this.pilchuck.prompts(L); return; } this.gubby.prompts(L); this.rainier.prompts(L); this.pilchuck.prompts(L); }
  marks() { return [...this.gubby.marks(), ...this.rainier.marks(), ...this.pilchuck.marks()]; }
  beamOf(id: string, b: [number, number, number] | null) { if (id !== this.id) this.rainier.beamOf(id, b); }
  update(dt: number) {
    if (!G.playing) return; if (this.mine && !this.leaving && (G.royale.on || G.titan.on)) { this.leaving = true; void this.op({ k: this.mine, op: 'leave' }).finally(() => { this.leaving = false; }); } if (!G.net.on) { if (G.ui.paused) return; this.clock += dt * 1000; if (this.solo.tick(this.clock)) this.sync(null); }
    for (const k of KINDS) { const M = this.s[k]; if (!M || M.seed === this.told[k]) continue; this.told[k] = M.seed; if (!G.net.on || G.royale.on || M.team[0]?.id === this.id || M.phase === 'win' || M.phase === 'lose') continue; G.ui.soc.say(null, `${M.by} started ${TITLE[k]}.`, { t: `Join (${G.input.label('mission')})`, go: () => { G.ui.closeAll(); this.join(k); }, on: () => this.offer === k }); G.snd.ui('mission'); }
    const me = this.mine; if (me !== this.in) { const was = this.in; this.in = me; this.team.clear(); if (was) this[was].end(); if (me) { for (const p of this.s[me]!.team) this.team.add(p.id); this[me].begin(); } } else if (me && G.net.on) for (const p of this.s[me]!.team) if (!this.team.has(p.id)) { this.team.add(p.id); G.ui.soc.say(null, `${p.name} joined ${TITLE[me]}.`); }
    if (G.input.consume('mission') && !G.ui.blocking) { const k = this.offer; if (k) this.join(k); }
    for (const o of this.hid) o.visible = true; this.hid.length = 0; this.pins.begin(); this.gubby.update(dt); this.rainier.update(dt); this.pilchuck.update(dt); this.smoke.update(dt); this.fire.update(dt); this.pins.end();
  }
  /** After the other players have moved. */
  late() { this.gubby.trays(); }
  camera(dt: number) {
    if (!this.gubby.camera(dt) && !this.pilchuck.camera(dt)) return this.rainier.camera(dt);
    // a friend standing where the camera has to be is not drawn for that frame
    const c = G.cam.position; for (const p of [G.player.person, ...[...G.others.map.values()].map(o => o.person)]) if (p?.root.visible && Math.hypot(p.root.position.x - c.x, p.root.position.z - c.z) < 1.4) { p.root.visible = false; this.hid.push(p.root); }
    return true;
  }
  private hid: THREE.Object3D[] = [];
}
