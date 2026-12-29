// The third floor in the study-spot mission, on the real StudySpot frame, with the library, its crowd and the rest of the game stubbed.
import * as THREE from 'three';
import { G } from '../src/core/ctx';
import { StudySpot } from '../src/mission/ode';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
type Phase = 'scout' | 'rumor' | 'run' | 'win' | 'lose';
/** One frame of the mission for each step: its phase (null when it is over), when that phase began, and the mission clock. `walking`: some of them are still on their way back up. Returns what the library was told to do with the people on the third floor. */
function play(steps: [Phase | null, number, number][], walking = false) {
  const g = G as unknown as Record<string, unknown>, keep = ['ode', 'player', 'royale', 'titan', 'ui', 'snd'].map(k => [k, g[k]] as const), did: string[] = [];
  const M = { s: { ode: null as object | null }, mine: '', id: 'me', now: 0 };
  const spot: StudySpot = Object.assign(Object.create(StudySpot.prototype), { M, person: { root: {} }, bryce: { root: {} }, board: {}, tote: {}, mark: {}, wait: new THREE.Vector3(), phase: '', emptied: false, back: false, fresh: new Set(), tamsin() { }, rival() { }, panel() { }, team() { }, shut() { } });
  Object.assign(G, { ode: { throng: { all: walking ? [{ run: {} }] : [] }, ready: false, inside: false, stampede() { did.push('stampede'); return 1; }, vacate() { did.push('vacate'); }, returnAll() { did.push('return'); }, settle() { did.push('settle'); }, placeAt: () => 0, jacket() { } }, player: { p: new THREE.Vector3(), mode: 'foot' }, royale: { on: false }, titan: { air: false }, ui: { blocking: true, banner() { }, dialogue: async () => -1 }, snd: { ui() { }, voice() { } } });
  try { for (const [phase, at, now] of steps) { M.mine = phase ? 'ode' : ''; M.s.ode = phase && { phase, runAt: at, at, endAt: at + 1e5, team: [{ id: 'me', name: 'Me', c: 0 }], s: 0, stop: -1, rival: 0, held: '', seen: {}, buzz: 0, told: 0, why: '' }; M.now = now; spot.update(1 / 60); spot.update(1 / 60); } return did.join(' '); }
  finally { for (const [k, v] of keep) g[k] = v; }
}

/** After a lost walk to the seat, Try again starts the rumor once more. The third floor used to stay full on the second walk, so Tamsin sat down in a student in the window seat. */
export function aTryAfterALossEmptiesTheFloorAgain() {
  const d = play([['scout', 0, 1], ['rumor', 10, 11], ['run', 20, 21], ['run', 20, 5000], ['lose', 30, 31], ['rumor', 40, 41], ['run', 50, 51], ['run', 50, 5000], ['lose', 60, 61]]);
  ok(d === 'stampede return stampede return', `the floor was told: ${d}`);
}
/** A walk empties the floor once, and it fills again when the mission is over, as before. */
export function aWalkEmptiesTheFloorOnce() {
  const d = play([['rumor', 0, 1], ['run', 10, 11], ['run', 10, 3000], ['win', 20, 21], ['win', 20, 6000], [null, 0, 7000], ['scout', 30, 31], ['rumor', 40, 41], ['run', 50, 51]]);
  ok(d === 'stampede return settle stampede', `the floor was told: ${d}`);
}
/** The job can be taken again while people are still walking back after the last one. The first walk of the new job used to find the floor full then. */
export function aJobTakenWhileTheyWalkBackEmptiesTheFloorToo() {
  const d = play([['run', 0, 1], ['lose', 10, 11], [null, 0, 12], ['scout', 20, 21], ['rumor', 30, 31], ['run', 40, 41]], true);
  ok(d === 'stampede return stampede', `the floor was told: ${d}`);
}
/** Someone who comes in long after the walk began finds the floor empty already, as before; on a second try too. */
export function aLateArrivalFindsTheFloorEmpty() {
  const once = play([['run', 0, 30000], ['run', 0, 31000]]); ok(once === 'vacate', `the floor was told: ${once}`);
  const twice = play([['run', 0, 30000], ['lose', 40000, 40001], ['rumor', 50000, 50001], ['run', 60000, 90000]]); ok(twice === 'vacate return vacate', `on the second try the floor was told: ${twice}`);
}
