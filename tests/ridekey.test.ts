// The ride key (F) on the real Vehicles.update, with the rest of the game stood in for.
import { G } from '../src/core/ctx';
import { Vehicles } from '../src/vehicles/vehicles';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
type Prompt = { label: string; key?: 'use' | 'ride'; go: () => void };
/** prompts: the list as the game would gather it now. last: what the list still holds from the frame before, when that differs (the game gathers it after the vehicles). */
interface Case { frozen?: boolean; mode?: string; riding?: boolean; near?: boolean; barber?: boolean; flying?: boolean; chess?: boolean; prompts?: string[]; last?: string[]; press?: boolean }
/** Presses F (or not) once in the given state and says what happened: a prompt's label, what the vehicles did, or that they left the key for the code that runs after them. */
function press(c: Case) {
  const did: string[] = [], g = G as unknown as Record<string, unknown>, keep = ['input', 'player', 'barber', 'ss', 'chess', 'game'].map(k => [k, g[k]] as const), hit = new Set(c.press === false ? [] : ['ride']);
  const list = (L: string[] = []) => L.map((l): Prompt => { const ride = l.endsWith(' [F]'), label = ride ? l.slice(0, -4) : l; return { label, key: ride ? 'ride' : undefined, go: () => did.push(label) }; }), prompts = list(c.last ?? c.prompts);
  Object.assign(G, { input: { consume: (a: string) => hit.delete(a) }, player: { frozen: !!c.frozen, mode: c.mode ?? 'foot', p: { x: 0, z: 0 }, yaw: 0 }, barber: { sit: c.barber ? { film: 0 } : undefined }, ss: { flying: !!c.flying }, chess: { on: !!c.chess }, game: { prompts, collectPrompts: () => { prompts.splice(0, prompts.length, ...list(c.prompts)); } } });
  const v = Object.assign(Object.create(Vehicles.prototype) as Vehicles, { cur: c.riding ? { kind: 'scooter' } : null, small() { }, leave() { did.push('got off'); }, nearest: () => c.near ? { label: 'Ride the scooter', go: () => did.push('got on') } : null, enter: (t: string) => { did.push('took out a ' + t); }, crash: { fx: {}, update() { } }, loose: { update() { } }, ramps: { update() { } }, dr: { wild: { smash: { update() { } } } }, sig: undefined, trafficUpdate() { }, borrow: { update() { } }, drawPools() { } });
  try { v.update(.016); } finally { for (const [k, x] of keep) g[k] = x; }
  if (hit.has('ride')) did.push('left F for later');
  return did.join(', ') || 'nothing';
}
const want = (c: Case, w: string, why: string) => { const got = press(c); ok(got === w, `${why}: F did "${got}", not "${w}"`); };

/** Both prompts show F, and F did nothing: the vehicles took the key first and had no use for it there. */
export const theRideKeyAnswersItsPromptsOutsideARide = () => {
  want({ frozen: true, mode: 'sit', barber: true, prompts: ['Ask the house barber', 'Get up [F]'] }, 'Get up', "in the barber's chair");
  want({ mode: 'busy', flying: true, prompts: ['Go back down', 'Pick a place to fly to [F]'] }, 'Pick a place to fly to', 'held up by Siddarth');
  want({ frozen: true, mode: 'sit', barber: true, prompts: [] }, 'nothing', 'in the chair while the cut is filmed');
  want({ mode: 'busy', flying: true, prompts: [] }, 'nothing', 'flying with Siddarth to a place');
  // The frame the player sits down or is picked up, the list from the frame before still offers the scooter next to them.
  want({ frozen: true, mode: 'sit', barber: true, near: true, last: ['Get a haircut from Ann', 'Ride the Lemon scooter [F]'], prompts: ['Get up [F]'] }, 'Get up', 'on the frame after sitting down next to a scooter');
  want({ mode: 'busy', flying: true, near: true, last: ['Ride the Lemon scooter [F]'], prompts: [] }, 'nothing', 'on the frame Siddarth picks the player up next to a scooter');
};
/** Everywhere else F does what it did before. */
export const theRideKeyStillDoesWhatItDid = () => {
  want({ mode: 'vehicle', riding: true, prompts: ['Get off [F]'] }, 'got off', 'on a scooter');
  want({ near: true, prompts: ['Ride the scooter [F]'] }, 'got on', 'on foot by a scooter');
  want({}, 'took out a board', 'on foot with nothing to ride nearby');
  want({ frozen: true, mode: 'vehicle', riding: true, prompts: [] }, 'nothing', 'on a scooter while a window or a scene holds the player');
  want({ frozen: true, near: true, prompts: [] }, 'nothing', 'on foot while a window or a scene holds the player');
  want({ frozen: true, near: true, prompts: ['Ride the scooter [F]'] }, 'nothing', 'held still next to a scooter that is still offered');
  want({ mode: 'vehicle', riding: true, flying: true, prompts: ['Pick a place to fly to [F]'] }, 'got off', 'on a scooter while Siddarth is flying');
  want({ mode: 'busy', near: true, prompts: ['Ride the scooter [F]'] }, 'nothing', 'slipping on the wet bricks next to a scooter');
  want({ mode: 'sit', near: true, prompts: ['Stand up'] }, 'nothing', 'on a bench');
  want({ frozen: true, mode: 'sit', barber: true, press: false, prompts: ['Get up [F]'] }, 'nothing', 'without pressing F');
};
/** At a chess table the gamepad's Y (the ride action) takes a move back, but the chess game reads the key after the vehicles, so they must leave it there. */
export const theRideKeyIsLeftForChess = () => {
  want({ mode: 'busy', chess: true }, 'left F for later', 'at a chess table');
  want({ mode: 'busy', chess: true, near: true, prompts: ['Ride the scooter [F]'] }, 'left F for later', 'at a chess table next to a scooter');
};
