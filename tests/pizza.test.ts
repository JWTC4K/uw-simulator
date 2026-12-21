import { Pizza, MATS, STOPS, BOXES, RUN_MS, SHOW_MS, NEAR, FAR } from '../server/pizza.js';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); }, seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
/** A run gets STOPS different mats in the order the car passes them, and one player drives only one car. */
export function runsPickTheirStops() {
  for (let k = 0; k < 50; k++) { const P = new Pizza(); ok(P.start('a', 0), 'no run'); const r = P.of('a')!, i = r.stops.map(s => MATS.findIndex(m => m[0] === s.x && m[1] === s.z)); ok(i.length === STOPS && new Set(i).size === STOPS && i.every((v, j) => v >= 0 && (!j || v > i[j - 1])), 'stops ' + i); ok(r.left === BOXES && r.endAt === RUN_MS && !r.over, 'fresh run'); ok(!P.start('a', 1), 'two cars'); }
  const P = new Pizza(); P.start('a', 0, seq(...MATS.map((_, i) => i))); ok(P.of('a')!.stops.every((s, j) => s.x === MATS[j][0] && s.z === MATS[j][1]), 'lowest rolls win'); return STOPS;
}
/** One friend fits on the roof; the driver leaving ends the run, the thrower leaving only frees the roof. */
export function crewComesAndGoes() {
  const P = new Pizza(); P.start('a', 0); const n = P.of('a')!.n; ok(!P.join('b', n + 1), 'joined no car'); ok(P.join('b', n), 'roof is free'); ok(!P.join('c', n), 'two on the roof'); ok(!P.join('a', n), 'driver on own roof'); P.start('c', 0); ok(!P.join('c', n), 'driver of another car');
  ok(P.quit('b') && P.of('a')!.crew.length === 1 && !P.of('b'), 'thrower gets off'); ok(P.join('b', n), 'roof again'); ok(P.quit('a') && !P.of('a') && !P.of('b') && P.runs.length === 1, 'driver ends it'); ok(!P.quit('z'), 'nobody'); return P.runs.length;
}
/** A box near a mat delivers it, a box elsewhere is a miss, and cheats or nonsense are refused without costing a box. */
export function boxesLand() {
  const P = new Pizza(); P.start('a', 0); const r = P.of('a')!, s = r.stops[0], t = r.stops[1];
  for (const q of [[NaN, s.z, s.x, s.z], [s.x, s.z, s.x, Infinity], [s.x, s.z, s.x + FAR * 3, s.z]]) ok(!P.land('a', q[0], q[1], q[2], q[3], 1), 'took ' + q); ok(!P.land('b', s.x, s.z, s.x, s.z, 1), 'not in the car'); ok(r.left === BOXES, 'refusals cost a box');
  ok(P.land('a', s.x + NEAR - .1, s.z, s.x + 10, s.z, 1) && s.by === 'a' && s.off === +(NEAR - .1).toFixed(1), 'hit'); ok(P.land('a', t.x + NEAR + 1, t.z, t.x, t.z, 2) && !t.by, 'near enough is not on the mat'); ok(P.land('a', s.x, s.z, s.x, s.z, 3) && r.stops.filter(q => q.by).length === 1, 'a mat only takes one pizza');
  const { ev } = P.take(); ok(ev.length === 3 && ev[0].k === 'hit' && ev[0].i === 0 && ev[1].k === 'miss' && ev[2].k === 'miss', JSON.stringify(ev)); ok(!P.take().ev!.length, 'events are taken once'); ok(r.left === BOXES - 3, 'boxes used'); return ev.length;
}
/** Every mat done ends the run early; running out of boxes or time ends it too, and it is gone once the score has shown. */
export function runsEnd() {
  let P = new Pizza(); P.start('a', 0); let r = P.of('a')!; r.stops.forEach((s, i) => P.land('a', s.x, s.z, s.x, s.z, 1000 * (i + 1))); ok(r.over && r.took === 1000 * STOPS && r.early === RUN_MS - r.took && r.endAt === r.took + SHOW_MS, 'all delivered'); ok(!P.land('a', 0, 0, 0, 0, 6000), 'thrown after the end');
  ok(!P.tick(r.endAt - 1) && P.tick(r.endAt) && !P.runs.length, 'score shown, then gone');
  P = new Pizza(); P.start('a', 0); r = P.of('a')!; for (let k = 0; k < BOXES; k++) P.land('a', r.stops[0].x + 20, r.stops[0].z, r.stops[0].x, r.stops[0].z, 10); ok(r.over && r.left === 0 && r.early === RUN_MS - 10, 'out of boxes');
  P = new Pizza(); P.start('a', 0); r = P.of('a')!; ok(!P.tick(RUN_MS - 1) && P.tick(RUN_MS) && r.over && r.early === 0 && r.endAt === RUN_MS + SHOW_MS, 'out of time'); ok(!P.join('b', r.n), 'joined a finished run'); P.tick(RUN_MS + SHOW_MS); ok(!P.of('a') && P.start('a', RUN_MS + SHOW_MS), 'can go again'); return BOXES;
}
