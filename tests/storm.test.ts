/** The great storm and the mission it leads to, by the rules the server and a player on their own both use. */
import { Skies, struckOf, FIRST_MS, LAST_MS, AFTER_MS, CHECK_MS, ODDS } from '../server/storm.js';
import { Missions } from '../server/mission.js';
import { MARS, LAND, PAD, PARTS, partAt, RACK, TUGS, FLY_MS, HOME_MS } from '../server/mars.js';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function strikesWithinAMinute() { for (let i = 1; i < 300; i++) { const S = new Skies(seeded(i * 7919)); S.begin(1000); const d = S.s!.hit - 1000; ok(d >= FIRST_MS && d <= LAST_MS && d >= 30000 && d <= 60000, `after ${d} ms`); } }
export function strikesAtLeastOneAndNotMany() { ok(struckOf(0) === 0 && struckOf(1) === 1 && struckOf(5) === 1 && struckOf(100) === 8, 'wrong share'); const S = new Skies(seeded(5)); S.begin(0); const ids = Array.from({ length: 50 }, (_, i) => 'p' + i); S.tick(S.s!.hit, ids); ok(S.s!.who.length === 4 && new Set(S.s!.who).size === 4, S.s!.who.join()); }
export function triesSomebodyElse() { const S = new Skies(seeded(9)); S.begin(0); let t = S.s!.hit; S.tick(t, ['a', 'b']); const first = S.s!.who[0]; S.tick(t += 8000, ['a', 'b']); ok(S.s!.who.length === 2, 'gave up after one'); ok(!S.hit('nobody') && S.hit(first), 'took the wrong name'); }
export function endsAfterTheStrike() { const S = new Skies(seeded(3)); S.begin(0); const t = S.s!.hit; S.tick(t, ['a']); S.hit('a'); S.tick(t + 1000, ['a']); ok(S.s, 'over at once'); ok(S.tick(t + AFTER_MS + 1000, ['a']) && !S.s, 'never ends'); }
export function isRare() { const S = new Skies(seeded(77)); let n = 0; const checks = ODDS * 60; for (let i = 0, t = 0; i < checks; i++, t += CHECK_MS + 1) { if (S.tick(t, ['a']) && S.s) { n++; S.s = null; } } ok(n > 35 && n < 90, `${n} storms, about 60 wanted`); const E = new Skies(() => 0); E.tick(0, []); ok(!E.tick(CHECK_MS + 1, []), 'came for an empty campus'); return `${n} in ${checks / 60} hours`; }
/** Two people build the ship and fly it home. */
export function shipGetsBuilt() {
  const M = new Missions(), at = (x: number, z: number) => [MARS.x + x, MARS.y, MARS.z + z]; let now = 1e6; const op = (id: string, o: object, p: number[]) => M.op(id, id, { k: 'mars', i: -1, n: 1, r: -1, ms: 0, ...o }, p, now), S = () => M.state().mars!;
  ok(!op('a', { op: 'start' }, [0, 0, 0]), 'started from Earth'); ok(op('a', { op: 'start' }, at(LAND.x, LAND.z)), 'did not start where people land'); ok(op('b', { op: 'join' }, at(0, 0)), 'could not join');
  ok(!op('a', { op: 'take', i: 1 }, at(0, 0)), 'took a part from afar'); ok(!op('a', { op: 'take', i: RACK }, at(PARTS[RACK].x, PARTS[RACK].z)), 'took the rack while it was stuck');
  for (let i = 0; S().tug < TUGS && i < 400; i++) { now += 120; op('a', { op: 'tug' }, at(PARTS[RACK].x, PARTS[RACK].z)); M.tick(now); }
  ok(S().tug >= TUGS, 'rack never came loose');
  for (let i = 0; i < PARTS.length; i++) { const id = i % 2 ? 'a' : 'b', [x, z] = partAt(i, now); ok(op(id, { op: 'take', i }, at(x, z)), `part ${i} stayed`); ok(!op('a', { op: 'take', i }, at(x, z)), 'taken twice'); ok(!op(id, { op: 'fit' }, at(x, z)) || Math.hypot(x - PAD.x, z - PAD.z) < 9, 'fitted from afar'); ok(op(id, { op: 'fit' }, at(PAD.x, PAD.z)), `part ${i} did not fit`); now += 1000; }
  ok(S().phase === 'fuel', S().phase); for (let i = 0; S().phase === 'fuel' && i < 400; i++) { now += 120; op('b', { op: 'pump' }, at(PAD.x, PAD.z)); M.tick(now); }
  ok(S().phase === 'board', S().phase); ok(op('a', { op: 'board' }, at(PAD.x, PAD.z)), 'cannot board'); for (let i = 0; i < 40 && S().phase === 'board'; i++) { now += 500; M.tick(now); } ok(S().phase === 'fly' && S().in.length === 2, 'somebody was left behind');
  now += FLY_MS + 1; M.tick(now); ok(S().phase === 'win', S().phase); now += HOME_MS + 9000; M.tick(now); ok(!M.state().mars, 'never over');
}
/** Whoever leaves puts their part back, and the last one out ends it. */
export function leavingGivesThePartBack() { const M = new Missions(), p = [MARS.x + PARTS[1].x, 60, MARS.z + PARTS[1].z], o = { k: 'mars', i: 1, n: 1, r: -1, ms: 0 }; M.op('a', 'a', { ...o, op: 'start' }, [MARS.x, 60, MARS.z], 1); M.op('b', 'b', { ...o, op: 'join' }, p, 1); ok(M.op('b', 'b', { ...o, op: 'take' }, p, 2), 'no part'); M.drop('b', 3); ok(M.state().mars!.parts[1] === 0, 'part is gone'); M.drop('a', 4); ok(!M.state().mars, 'still going'); }
