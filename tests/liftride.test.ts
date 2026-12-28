// A fast travel taken in a Loop station's lift, on the real Game.travel and Station.unlift, with the rest of the game stubbed.
import { G } from '../src/core/ctx';
import { Game } from '../src/game/game';
import { Station } from '../src/world/loop/station';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** A player held by a station's lift (`lift` is the cab, -1 for none) takes a fast travel, as the phone's free ride and Unstick do. Returns the player and station afterwards. */
async function travel(lift: number, mode = lift >= 0 ? 'busy' : 'foot') {
  const g = G as unknown as Record<string, unknown>, keep = ['world', 'player', 'ui', 'veh', 'loop', 'mission', 'royale'].map(k => [k, g[k]] as const);
  let col = lift < 0, at = '';
  const player = { mode, p: { x: 0, y: 0, z: 0 }, col: { setEnabled(v: boolean) { col = v; }, isEnabled: () => col }, stand() { }, teleport(x: number, _y: number, z: number) { at = `${x},${z}`; } };
  const st = Object.assign(Object.create(Station.prototype) as Station, { lift }), other = Object.assign(Object.create(Station.prototype) as Station, { lift: -1 });
  Object.assign(G, { world: { T: { at: () => 0 }, meta: { lake: 0 }, ready: () => true }, player, ui: { fade: async () => { }, wait: async () => { } }, veh: { cur: null }, loop: { st: [other, st] }, mission: undefined, royale: undefined });
  try { await Game.prototype.travel.call({ scene: false } as unknown as Game, 300, 400); return { mode: player.mode, col, at, lift: (st as unknown as { lift: number }).lift }; }
  finally { for (const [k, v] of keep) g[k] = v; }
}

/** The lift carries its rider only while they are near the station, so a free ride on the phone from inside it left the player at the destination held for good: no walking, no prompts, and Unstick could not help. */
export async function aFastTravelTakesThePlayerOutOfTheLift() {
  const r = await travel(0); ok(r.at === '300,400', `not moved: ${r.at}`); ok(r.lift === -1, 'still in the lift'); ok(r.mode === 'foot', `left ${r.mode}`); ok(r.col, 'left without a body to collide with');
}
/** Not in a lift: a fast travel leaves the player's state alone, even when something else holds them. */
export async function aFastTravelOutsideTheLiftIsAsBefore() {
  for (const mode of ['foot', 'busy']) { const r = await travel(-1, mode); ok(r.at === '300,400', `not moved: ${r.at}`); ok(r.mode === mode, `${mode} became ${r.mode}`); }
}
