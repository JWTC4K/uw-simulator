/** Rules of the world: time, weather, people to talk to, things to find, the route line and everything you can press E on. */
import * as THREE from 'three';
import { G, angDiff, emit, on, room } from '../core/ctx';
import { hash } from '../world/types';
import { writeSave } from '../core/state';
import { CAST, DUCKS, PHOTO_SPOTS, WEATHER } from './data';
import { Router, type Route } from './route';
import type { Npc } from '../npc/crowd';
import { Kit, KM } from '../world/kit';

export interface Prompt { label: string; go: () => void; d: number; key?: 'use' | 'ride' }
export interface Spot { x: number; z: number; n: string }
const pick = <T,>(a: readonly T[]): T => a[(Math.random() * a.length) | 0];
/** Places to get dropped off, for the car service and for spawning. */
export const STOPS: Spot[] = [{ x: -286, z: 219, n: 'Red Square' }, { x: -124, z: 74, n: 'The Quad' }, { x: -161, z: 428, n: 'Drumheller Fountain' }, { x: -107, z: 560, n: 'Rainier Vista' }, { x: -20, z: 235, n: 'The HUB lawn' }, { x: -240, z: -60, n: 'Denny Yard' }, { x: -307, z: -318, n: 'The W' }, { x: 37, z: -190, n: 'North campus' }, { x: -400, z: 100, n: 'Parrington Lawn' }];
/** The campus clock when everyone shares one sky: a day lasts 24 real minutes. ms is the server's time. */
export function campus(ms: number) { const h = ms / 60000 + 9; return { day: Math.floor(h / 24), hour: h % 24 }; }
/** The same day and hour always bring the same weather, so every player sees the same sky. */
export function forecast(day: number, hour: number) { const r = hash((day % 5000) * 11 + 3, Math.floor(hour / 2) + 7); return WEATHER[[.24, .48, .68, .83, .93, 1].findIndex(t => r < t)] ?? 'clear'; }

export class Game {
  ped!: Router; car!: Router; target: Spot | null = null; route: Route | null = null; prompts: Prompt[] = []; scene = false; private routeT = 0; private marker = new THREE.Group(); private ducks: THREE.InstancedMesh[] = []; private lastHour = -1; private saveT = 60; /** Weather Siddarth was asked for holds until the next change. */ private wish = -1;
  async init() {
    const g = G.crowd.graph; this.ped = new Router(g); this.car = new Router(G.veh.car); const ring = new THREE.Mesh(new THREE.RingGeometry(.85, 1.05, 40), new THREE.MeshBasicMaterial({ color: '#e8c547', transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; const k = new Kit(); k.add(new THREE.OctahedronGeometry(.26), { p: [0, 2.5, 0], s: [1, 1.5, 1], c: '#e8c547', e: -.9, g: .3 }); this.marker.add(ring, new THREE.Mesh(k.geo(), KM)); this.marker.visible = false; G.scene.add(this.marker);
    const m = await (await import('../core/assets')).loadModel('rubber_duck_toy'), s = .34 / Math.max(m.size.x, m.size.y); for (const q of m.parts) { const i = new THREE.InstancedMesh(q.g, q.m, DUCKS.length); i.frustumCulled = false; i.userData.s = s; G.scene.add(i); this.ducks.push(i); }
    on('ride', e => { G.s.stats['ride_' + e.kind] = (G.s.stats['ride_' + e.kind] ?? 0) + 1; });
  }
  /** Called once the world around the player is ready. */
  begin() {
    G.mog.place(); G.chess.place(); for (const [id, c] of Object.entries(CAST)) { const l = this.loc(c.at), o = c.off ?? [2, 2], [x, z] = this.stand(l.x + o[0], l.z + o[1]); if (!G.world.outside(x, z)) G.crowd.setActor({ id, name: c.n, look: c.look, x, z, yaw: Math.atan2(l.x - x, l.z - z) + Math.PI, anim: c.anim ?? 'Idle_Loop' }); }
    this.lastHour = Math.floor(G.s.hour); this.weather(); this.syncDucks(); if (G.s.howl.on) G.snd.play(G.s.howl.track); else G.snd.playing = false;
  }
  /** Moves a point to open ground beside the nearest path. */
  stand(x: number, z: number): [number, number] { const free = (a: number, b: number) => { for (const q of G.world.bmeta.values()) if (Math.abs(q.p[0] - a) < 160 && Math.abs(q.p[1] - b) < 160 && within(a, b, q.p)) return false; return true; }; const [a, b] = this.ped.snap(x, z), d = Math.hypot(a - x, b - z); if (d > 14) return [a, b]; const k = Math.min(1, 1.9 / (d || 1)), c: [number, number] = [a + (x - a) * k, b + (z - b) * k]; return free(c[0], c[1]) ? c : [a, b]; }
  /** Turns "b:Kane Hall" (its front door) or "p:Red Square" into a point. */
  loc(l: string): Spot {
    const k = l.slice(0, l.indexOf(':')), v = l.slice(l.indexOf(':') + 1); if (k === 'b') { const e = G.world.reg.find(q => q.name === v); if (e) { const d = e.entrances.find(q => q.main) ?? e.entrances[0]; if (!d) return { x: e.x, z: e.z, n: e.name }; const dx = d.x - e.x, dz = d.z - e.z, r = Math.hypot(dx, dz) || 1; return { x: d.x + dx / r * 2, z: d.z + dz / r * 2, n: e.name }; } }
    const q = G.world.meta.places.find(p => p.n === v); return q ? { x: q.x, z: q.z, n: v } : { ...STOPS[0], n: v };
  }

  // ---------------- tricks
  flip(n: number) { G.s.stats.flips = (G.s.stats.flips ?? 0) + n; }
  trick(n: number) { G.s.stats.tricks = (G.s.stats.tricks ?? 0) + n; }

  // ---------------- time
  /** Skips time forward. Only does anything when nobody else shares the sky. */
  advance(h: number) { if (G.net.on) return; const s = G.s; s.hour += h; while (s.hour >= 24) { s.hour -= 24; s.day++; } this.hourly(); }
  private clock(dt: number) { const s = G.s; if (G.net.on) { const c = campus(G.net.now()); s.day = c.day; s.hour = c.hour; } else { s.hour += dt / 60 * G.set.timeScale; if (s.hour >= 24) { s.hour -= 24; s.day++; } } this.hourly(); }
  private hourly() { const h = Math.floor(G.s.hour); if (h === this.lastHour) return; this.lastHour = h; emit('hour', { hour: h }); this.weather(); if (h >= 8 && h <= 21 && Math.hypot(G.player.p.x + 240, G.player.p.z - 40) < 420) G.snd.ui('bell'); }
  /** Siddarth can overrule the forecast until the next block of hours. */
  wishWeather(w: string) { this.wish = G.s.day * 12 + Math.floor(G.s.hour / 2); G.s.weather = w; G.world.sky.set(w as 'clear'); }
  weather() { const s = G.s; if (!G.net.on && this.wish === s.day * 12 + Math.floor(s.hour / 2)) return; s.weather = forecast(s.day, s.hour); G.world.sky.set(s.weather as 'clear'); }

  // ---------------- route line
  /** Recomputes the route on the next frame. */
  reroute() { this.routeT = 0; const t = G.s.waypoint, q = G.player.p; this.target = t; this.route = t ? this.ped.find(q.x, q.z, t.x, t.z) : null; }
  mark(x: number, z: number, n: string) { G.s.waypoint = { x, z, n }; this.reroute(); }
  /** Fades out, moves the player and waits for the streets to load. */
  async travel(x: number, z: number) { if (this.scene || G.mission?.air || G.mission?.away || G.royale?.no('Fast travel')) return; this.scene = true; try { if (G.veh.cur) G.veh.leave(true); if (G.player.mode === 'sit') G.player.stand(); await G.ui.fade(true); G.loop?.st.forEach(s => s.unlift()); const y = () => Math.max(G.world.T.at(x, z), G.world.meta.lake) + .3; G.player.teleport(x, y(), z); await G.ui.wait(() => G.world.ready(x, z), 15000); G.player.teleport(x, y(), z); await G.ui.fade(false); } finally { this.scene = false; } }

  // ---------------- people
  async talkTo(n: Npc) {
    if (this.scene) return; const P = G.player; this.scene = true; P.face(n.x, n.z); if (n.spot?.kind !== 'sit') n.yaw = Math.atan2(P.p.x - n.x, P.p.z - n.z); const prev = n.p.cur, act = n.act; n.act = 'spot'; if (n.spot?.kind !== 'sit' && prev !== 'Dance_Loop') n.p.play('Idle_Talking_Loop', .25);
    try { if (G.mog.rival(n.actor)) await G.mog.talk(n); else if (G.chess.has(n.actor)) await G.chess.talk(n); else if (n.actor && CAST[n.actor]) await this.talkCast(n.actor); else await this.talkRandom(n); } finally { this.scene = false; n.act = act; n.p.play(prev || 'Idle_Loop', .25); n.greet = G.t + 20; }
  }
  private async talkCast(id: string) { const c = CAST[id], s = G.s; if (!s.met.includes(id)) s.met.push(id); let last = ''; for (; ;) { const t = pick(c.chat.filter(q => q !== last)); last = t; if (await G.ui.dialogue([`${id}|${t}`], c.n, ['Go on', 'Bye'], c.role) !== 0) return; } }
  private async talkRandom(n: Npc) {
    const h = G.s.hour, L = [h < 10 ? 'It’s too early for pronouns. Or nouns.' : h > 21 ? 'I’m not studying. I’m near studying.' : `I’m in ${n.major}. It’s going… it’s going.`, 'You look like you know where Kane is. Everyone’s looking for Kane.', 'I’ve been here three years and found a new staircase today.', G.world.sky.cur.rain > .3 ? 'This is a dry rain.' : 'It’s not raining. I’m scared.', 'Someone put a duck on a statue. There are more. I counted. I can’t stop.'];
    const w = await G.ui.dialogue(['them|' + pick(L)], n.name, ['Chat', 'Compliment them', 'Ask for directions', 'Bye'], n.major);
    if (w === 0) await G.ui.dialogue(['them|' + pick(['My roommate labels air.', 'I love it here. Don’t tell anyone. I have a brand.', 'I once waited so long for a crosswalk that I graduated.', 'The Loop is “arriving”. It’s been arriving since spring.', 'A man in a cape landed on my lunch. He apologized. It was a whole thing.'])], n.name);
    else if (w === 1) await G.ui.dialogue([Math.random() < .8 ? 'them|That’s the nicest thing anyone’s said to me outside.' : 'them|…Are you selling something?'], n.name);
    else if (w === 2) { const r = G.world.reg.filter(e => e.named && e.area > 900 && !G.world.outside(e.x, e.z)), b = pick(r), P = G.player.p, d = Math.hypot(b.x - P.x, b.z - P.z), dir = ['south', 'southeast', 'east', 'northeast', 'north', 'northwest', 'west', 'southwest'][Math.round(((Math.atan2(b.x - P.x, b.z - P.z) / (Math.PI / 4)) + 8) % 8) % 8]; if (await G.ui.dialogue([`them|${b.name}? About ${Math.round(d * 3.281 / 50) * 50} feet ${dir}. There’s a hill. There’s always a hill.`], n.name, ['Mark it on my map', 'Thanks']) === 0) { const l = this.loc('b:' + b.name); this.mark(l.x, l.z, l.n); } }
  }

  // ---------------- every frame
  collectPrompts() {
    const L = this.prompts; L.length = 0; const P = G.player, p = P.p; if (this.scene || G.ui.blocking || G.foot?.on || G.titan?.gear.flying || G.mission?.air || G.ss.prompts(L)) return; if (P.mode === 'vehicle') { G.trials.prompts(L); L.push({ label: 'Get off', go: () => G.veh.leave(), d: 9, key: 'ride' }); return; } if (G.barber?.sit) { G.barber.prompts(L); return; } if (P.mode === 'sit') { L.push({ label: 'Stand up', go: () => P.stand(), d: 0 }); return; }
    if (G.transit.prompts(L)) { L.sort((a, b) => a.d - b.d); return; } { const R = room(); if (R) { R.prompts(L); G.mission?.indoors(L); G.duel?.prompts(L); L.sort((a, b) => a.d - b.d); return; } } G.race.prompts(L); G.pizza.prompts(L); G.barber.prompts(L); G.foot.prompts(L); G.jobs.prompts(L); G.errands.prompts(L); G.secret?.prompts(L); G.hood?.prompts(L); G.thieves?.prompts(L); G.pets?.prompts(L); G.extras?.prompts(L); G.pals.prompts(L); G.royale.prompts(L); G.titan?.prompts(L); G.mission?.prompts(L); G.undead?.prompts(L); G.duel?.prompts(L); const n = G.crowd.near(2.3), last = (id?: string, who?: { n: string }) => id && who ? who.n.split(' ').at(-2) : ''; if (n) { const d = Math.hypot(n.x - p.x, n.z - p.z), r = G.mog.rival(n.actor), c = G.chess.has(n.actor), w = n.name.split(' '); L.push({ label: r ? `Challenge ${last(r.id, r)}` : c ? `Play chess with ${last(n.actor, c)}` : `Talk to ${w[/^(Dr\.|Officer)$/.test(w[0]) ? 2 : 0]}`, go: () => void this.talkTo(n), d: d + (d > .5 ? Math.abs(angDiff(P.yaw, Math.atan2(n.x - p.x, n.z - p.z))) * .35 : 0) - (n.actor ? .9 : -.5) }); }
    const s = G.crowd.seatNear(p.x, p.z); if (s && G.others.free(s.x, s.z)) L.push({ label: 'Sit down', go: () => P.sit(s.x, s.y, s.z, s.yaw), d: 1.6 }); const v = G.veh.nearest(); if (v) L.push({ label: v.label, go: v.go, d: 5, key: 'ride' }); L.sort((a, b) => a.d - b.d);
  }
  update(dt: number) {
    const s = G.s, P = G.player, p = P.p; s.playtime += dt; this.clock(dt); if (this.scene) this.prompts.length = 0;
    this.routeT -= dt; if (s.waypoint && Math.hypot(s.waypoint.x - p.x, s.waypoint.z - p.z) < 9) { G.ui.toast(`Arrived: ${s.waypoint.n}.`); s.waypoint = null; this.routeT = 0; } this.target = s.waypoint; if (this.routeT <= 0) { this.routeT = 2.5; this.route = this.target ? this.ped.find(p.x, p.z, this.target.x, this.target.z) : null; }
    const t = this.target; this.marker.visible = !!t; if (t) { this.marker.position.set(t.x, Math.max(G.world.T.at(t.x, t.z), G.world.meta.lake), t.z); this.marker.children[0].scale.setScalar(1 + Math.sin(G.t * 4) * .06); this.marker.children[1].rotation.y = G.t * 1.6; this.marker.children[1].position.y = Math.sin(G.t * 2.4) * .12; }
    DUCKS.forEach(([x, z, n], i) => { if (Math.abs(x - p.x) < 2 && Math.hypot(x - p.x, z - p.z) < 1.7 && !s.found.includes('d' + i)) { s.found.push('d' + i); G.econ.reward('duck', 'd' + i); this.syncDucks(); const c = DUCKS.filter((_, j) => s.found.includes('d' + j)).length; G.snd.ui('found'); G.ui.banner(`Duck ${c} of ${DUCKS.length}`, `Found by ${n}`); if (c === DUCKS.length) G.ui.toast('All ducks found'); } });
    this.saveT -= dt; if (this.saveT < 0) { this.saveT = 60; if (!this.scene && P.mode !== 'vehicle' && !G.ss.flying && !G.royale.air && !G.titan?.air && !G.mission?.air) void this.save(); }
    this.collectPrompts(); if (G.input.consume('use') && !G.ui.blocking) { const q = this.prompts.find(e => e.key !== 'ride'); if (q) { G.snd.ui('click'); q.go(); } } if (P.mode === 'foot' && G.input.consume('horn') && !G.ui.blocking) { G.others.emote(0); const n = G.crowd.near(7); if (n) G.crowd.bark(n, pick(['Hey!', 'Go Dawgs.'])); }
  }
  async save() { const s = G.s, P = G.player; if (!room() && !G.world.outside(P.p.x, P.p.z) && !G.ss.flying && !G.titan?.air && !G.mission?.air && !G.mission?.away) { s.x = P.p.x; s.y = P.p.y; s.z = P.p.z; s.yaw = P.yaw; } s.howl = { track: G.snd.track, on: G.snd.playing }; try { await writeSave(s); return true; } catch (e) { console.error(e); G.ui.toast('Could not save. The browser blocked storage for this page.', 'warn'); return false; } }
  private syncDucks() { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); for (const m of this.ducks) { let n = 0; DUCKS.forEach(([x, z], i) => { if (G.s.found.includes('d' + i)) return; M.compose(new THREE.Vector3(x, G.world.T.at(x, z) + .02, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7), new THREE.Vector3().setScalar(m.userData.s)); m.setMatrixAt(n++, M); }); m.count = n; m.instanceMatrix.needsUpdate = true; } }
  /** Landmarks and people in frame for a photo. */
  inFrame(): string[] { const c = G.cam.position, f = G.cam.getWorldDirection(new THREE.Vector3()), o: string[] = [], h = Math.tan(G.cam.fov * Math.PI / 360) * G.cam.aspect; const see = (x: number, z: number, pad: number) => { const dx = x - c.x, dz = z - c.z, l = Math.hypot(f.x, f.z) || 1, a = (dx * f.x + dz * f.z) / l, b = Math.abs(dx * f.z - dz * f.x) / l; return a > 0 && b < a * h + pad; }; for (const q of G.others.list()) if (q.dist < 22 && see(q.x, q.z, 0)) o.push(q.name); for (const [n, x, z, r] of PHOTO_SPOTS) { const d = Math.hypot(x - c.x, z - c.z); if (d < r * 2.2 && (d < r * .5 || see(x, z, 4))) o.push(n); } for (const n of G.crowd.list) if (n.on && n.actor && n.dist < 14 && see(n.x, n.z, 0)) o.push(n.name); if (G.world.sky.night > .6) o.push('Night'); return o; }
}
function within(x: number, z: number, p: number[]) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
