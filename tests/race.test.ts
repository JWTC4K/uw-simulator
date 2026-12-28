// The start of a race on the real race code, with the rest of the game stubbed.
import { G } from '../src/core/ctx';
import { Races } from '../src/game/race';
import { COURSES } from '../server/courses.js';
import type { Racer } from '../server/race.js';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Runs the countdown's line-up for a player in the given mode, held by the given thing (if any), and lists what it did to them. */
function lineUp(mode: string, hold: '' | 'flying' | 'bus' | 'train' | 'chess' | 'dance' | 'chair' | 'mog' | 'titan' | 'zoke' | 'mission' | 'football' | 'royale' | 'hunt' | 'lobby' | 'over' = '', car = '') {
  const g = G as unknown as Record<string, unknown>, keep = ['world', 'veh', 'ui', 'player', 'ss', 'transit', 'loop', 'chess', 'undead', 'barber', 'mog', 'titan', 'mission', 'foot', 'royale', 'input'].map(k => [k, g[k]] as const), did: string[] = [];
  const player = { mode, cy: 0, stand() { did.push('stood up'); player.mode = 'foot'; }, teleport() { did.push('moved to the grid'); } };
  const veh = { cur: car ? { kind: 'car', type: car, color: '#ffffff' } : undefined, hold: false, leave() { did.push('got off'); veh.cur = undefined; player.mode = 'foot'; }, enter(t: string) { did.push('got on a ' + t); player.mode = 'vehicle'; } };
  Object.assign(G, { world: { T: { at: () => 0 } }, veh, ui: { closeAll() { did.push('closed windows'); }, toast() { } }, player, ss: { flying: hold === 'flying' }, transit: { on: hold === 'bus' ? { b: 0 } : null }, loop: { on: hold === 'train' ? { tr: 0 } : null, st: [{ lift: -1 }, { lift: hold === 'lift' ? 0 : -1 }] }, chess: { on: hold === 'chess' }, undead: { on: hold === 'dance' }, barber: { sit: hold === 'chair' ? { i: 0 } : undefined }, mog: { on: hold === 'mog' }, titan: { on: hold === 'titan' || hold === 'zoke', ph: hold === 'titan' ? 'fight' : hold === 'zoke' ? 'talk' : 'idle' }, mission: { air: hold === 'mission' }, foot: { on: hold === 'football' }, royale: { on: ['royale', 'hunt', 'lobby', 'over'].includes(hold), ph: hold === 'royale' ? 'bus' : hold === 'hunt' || hold === 'lobby' ? hold : hold === 'over' ? 'done' : 'off' }, input: { label: () => 'Q' } });
  try { const r = Object.assign(Object.create(Races.prototype) as Races, { c: COURSES[0] }) as unknown as { lineUp(r: Racer): void }; r.lineUp({ id: 'me', slot: 0, gate: 0, time: 0 }); return { did: did.join(', '), mode: player.mode, hold: veh.hold }; }
  finally { for (const [k, v] of keep) g[k] = v; }
}

/** The countdown must not pull away a player that something else still holds. Moved to the grid, a bus rider rode on with the bus, a rider on The Loop was carried off by the train again, someone in a Loop station elevator was pulled back into it later when they came near the station, a chess player, a barber's customer, someone in a mog battle, someone in the Tumbling, someone flying on Bring Back Husk, someone in a football match or someone in a UW Royale match was left with the race scooter under them, and Jimmy's dance (which stops once the player is far away) never ended, which froze the game for good. */
export function aRaceStartLeavesAHeldPlayerBe() {
  for (const [why, mode, hold] of [['flying with Siddarth', 'busy', 'flying'], ['on the bus', 'busy', 'bus'], ['on a train on The Loop', 'busy', 'train'], ['in a Loop station elevator', 'busy', 'lift'], ['at a chess table', 'busy', 'chess'], ['dancing with Jimmy', 'foot', 'dance'], ['in the barber\'s chair', 'sit', 'chair'], ['in a mog battle', 'busy', 'mog'], ['in the Tumbling', 'busy', 'titan'], ['flying on Bring Back Husk', 'busy', 'mission'], ['in a football match', 'busy', 'football'], ['on the UW Royale bus', 'busy', 'royale'], ['hunting for stones in UW Royale', 'foot', 'hunt']] as const) {
    const l = lineUp(mode, hold); ok(l.did === 'closed windows', `${why}: ${l.did}`); ok(l.mode === mode && !l.hold, `${why}: left as ${l.mode}, held ${l.hold}`);
  }
}
/** Everyone else lines up as before: off whatever they rode or sat on (a bench, say), then onto a scooter on the grid. That includes a player who is 'busy' with nothing named holding them, such as one who is falling or flying on the ODM gear: both end by themselves. Talking to Zoke is not the Tumbling yet, and lines up like any other conversation. Waiting for the UW Royale bus, or a UW Royale match that is over, is not a match under way (the same as UW Royale's own check for what it switches off), so those players line up too. */
export function aRaceStartStillLinesUpEveryoneElse() {
  for (const [why, mode, hold, car, want] of [['on foot', 'foot', '', '', 'closed windows, moved to the grid, got on a scooter'], ['on a bench', 'sit', '', '', 'closed windows, stood up, moved to the grid, got on a scooter'], ['in a car', 'vehicle', '', 'hatch2', 'closed windows, got off, moved to the grid, got on a scooter'], ['falling, or flying on the ODM gear', 'busy', '', '', 'closed windows, moved to the grid, got on a scooter'], ['talking to Zoke', 'foot', 'zoke', '', 'closed windows, moved to the grid, got on a scooter'], ['waiting for the UW Royale bus', 'foot', 'lobby', '', 'closed windows, moved to the grid, got on a scooter'], ['after a UW Royale match', 'foot', 'over', '', 'closed windows, moved to the grid, got on a scooter']] as const) {
    const l = lineUp(mode, hold, car); ok(l.did === want, `${why}: ${l.did}`); ok(l.mode === 'vehicle' && l.hold, `${why}: ended as ${l.mode}, held ${l.hold}`);
  }
}
