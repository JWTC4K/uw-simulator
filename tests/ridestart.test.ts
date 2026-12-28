// Where a ride sits indoors, on the real Vehicles.enter and Player.unsink, with the rest of the game stubbed.
import { G } from '../src/core/ctx';
import { Vehicles } from '../src/vehicles/vehicles';
import { Player } from '../src/player/player';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Runs f with the player standing at height y over ground at height `ground`, inside a Loop station, Suzzallo or nowhere; the rest of G is put back after. */
function at<T>(y: number, ground: number, room: 'loop' | 'suz' | '', f: (player: Record<string, unknown> & { p: { x: number; y: number; z: number } }) => T) {
  const g = G as unknown as Record<string, unknown>, keep = ['world', 'player', 'scene', 'snd', 'suz', 'ode', 'mcc', 'loop'].map(k => [k, g[k]] as const);
  const player = { p: { x: 0, y, z: 0 }, mode: 'foot', ground: true, hideBody: false, person: { root: { visible: true } }, body: { setTranslation() { }, setNextKinematicTranslation() { } }, teleport(_x: number, ty: number) { player.p.y = ty; } };
  Object.assign(G, { world: { T: { at: () => ground }, meta: { lake: 0 } }, player, scene: { add() { } }, snd: { ui() { } }, suz: { inside: room === 'suz' }, ode: { inside: false }, mcc: { inside: false }, loop: { room: room === 'loop' ? {} : null } });
  try { return f(player); } finally { for (const [k, v] of keep) g[k] = v; }
}
/** F with nothing to ride nearby: the player's own skateboard. Returns the height it starts at. */
const board = (y: number, ground: number, room: 'loop' | 'suz' | '' = '') => at(y, ground, room, player => {
  const pos = { copy() { } }, v: Vehicles = Object.assign(Object.create(Vehicles.prototype), { model: () => ({ position: pos }), RB: {}, flip: { reset() { } }, wr: { on: false, k: 0 }, up: pos, sk: { start() { } } });
  v.enter('board', '#7a3b2e', 0, 0, 0); ok(player.mode === 'vehicle', 'not on the board'); return player.p.y;
});
/** What every ride does each frame to come back out of the ground it sank into. Returns the height the rider is left at. */
const unsink = (y: number, ground: number, room: 'loop' | 'suz' | '' = '') => at(y, ground, room, player => { Player.prototype.unsink.call(player as unknown as Player); return player.p.y; });

const INDOORS = [['on the UW Loop platform', -9.2, 20.6, 'loop'], ['on the U District Loop platform', 33.55, 56.4, 'loop'], ['in the Suzzallo basement', 45.1, 45.5, 'suz'], ['upstairs in Suzzallo', 53.1, 45.5, 'suz']] as const;
/** On a platform of The Loop the street is 23 to 30 m overhead. The board used to start up there, in the station roof or a wall, where it could not move; getting off dropped the player back down. */
export function aRideIndoorsStartsWhereThePlayerStands() {
  for (const [why, y, ground, room] of INDOORS) { const s = board(y, ground, room); ok(s === y, `${why}: the board started at ${s}, the floor is at ${y}`); }
}
/** In the Suzzallo basement the ground outside is .4 m above the floor. Every frame the board was lifted to it, where it could not move. */
export function aRideIndoorsStaysOnTheFloor() {
  for (const [why, y, ground, room] of INDOORS) { const s = unsink(y, ground, room); ok(s === y, `${why}: the rider was lifted to ${s}, the floor is at ${y}`); }
}
/** Outdoors nothing changes: on the ground, or a little under it, the ride starts on the ground; on a roof or a bridge, where the player stands. A ride that sinks into the ground comes back up. */
export function aRideOutdoorsIsAsBefore() {
  for (const [why, y, ground, want] of [['on the ground', 50, 50, 50], ['a little under the ground', 49, 50, 50], ['on a roof', 58, 50, 58]] as const) { const s = board(y, ground); ok(s === want, `${why}: the board started at ${s}, not ${want}`); }
  for (const [why, y, ground, want] of [['sunk into the ground', 49, 50, 50.02], ['on the ground', 50, 50, 50], ['on a roof', 58, 50, 58], ['far under the ground', 40, 50, 40]] as const) { const s = unsink(y, ground); ok(Math.abs(s - want) < 1e-9, `${why}: the rider was left at ${s}, not ${want}`); }
}
