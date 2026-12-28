/** The Loop keeps to its timetable: nothing jumps, nothing runs into anything, and trains stop where the doors meet the platform. */
import assert from 'node:assert';
import { HALTS, NORTH, SOUTH, toLocal, RAIL } from '../src/world/loop/line';
import { CYCLE, DOWN, DWELL, HALF, HEADWAY, TRAINS, UP, blank, due, trainAt } from '../src/world/loop/ops';

export function track() {
  let turn = 0, grade = 0, apart = 1e9; for (const t of [NORTH, SOUTH]) for (let s = 5; s < t.n - 5; s++) { const a = t.at(s), b = t.at(s + 1); assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - 1) < .02, `even spacing at ${s}`); let d = Math.abs(b.yaw - a.yaw); if (d > 3) d = 6.2832 - d; turn = Math.max(turn, d); grade = Math.max(grade, Math.abs(a.pitch)); }
  for (let s = 20; s < NORTH.n - 20; s += 5) { const a = NORTH.at(s), b = SOUTH.at(SOUTH.near(a.x, a.z)); apart = Math.min(apart, Math.hypot(a.x - b.x, a.z - b.z)); } assert.ok(turn < 1 / 120, `tightest curve ${(1 / turn).toFixed(0)} m`); assert.ok(grade < .055, `steepest grade ${grade.toFixed(3)}`); assert.ok(apart > 10.5, `tracks ${apart.toFixed(1)} m apart`);
  HALTS.forEach((h, i) => { for (const t of [NORTH, SOUTH]) for (const e of [-58, 0, 58]) { const p = t.at(t.halt[i] + e), [x] = toLocal(h, p.x, p.z); assert.ok(Math.abs(x - t.side * h.track) < .012, `${h.name} straight: ${x}`); assert.ok(Math.abs(p.y - h.y - RAIL) < .002); } }); return `${NORTH.n} m, curve ${(1 / turn).toFixed(0)} m, grade ${(grade * 100).toFixed(1)}%, ${apart.toFixed(1)} m apart`;
}
export function service() {
  let v = 0, acc = 0; for (let id = 0; id < TRAINS; id++) { let was = trainAt(id, 0); for (let c = .25; c < CYCLE; c += .25) { const q = trainAt(id, c); if (q.live && was.live && q.dir === was.dir) { const d = (q.s - was.s) * q.dir; assert.ok(d > -.02 && d < 25 * .25 + .2, `train ${id} at ${c}: ${d}`); v = Math.max(v, q.v); if (q.halt < 0 && was.halt < 0) acc = Math.max(acc, Math.abs(q.v - was.v) / .25); } if (q.dir !== was.dir) assert.ok(!was.live || Math.abs(was.s - was.run.s1) >= HALF, 'a train is out of the map before it turns back'); if (q.open > 0) { assert.equal(q.halt, q.next); assert.equal(q.v, 0); assert.ok(Math.abs(q.s - q.run.track.halt[q.halt]) < .01); } was = q; } }
  assert.ok(acc < 1.6, `acceleration ${acc}`); return `headway ${HEADWAY} s, north ${UP.total.toFixed(0)} s, south ${DOWN.total.toFixed(0)} s, station to station ${(UP.stops[1] - UP.stops[0] - DWELL).toFixed(0)} s, top ${(v * 2.237).toFixed(0)} mph`;
}
export function spacing() { let gap = 1e9; for (let c = 0; c < CYCLE; c += .5) { const L = Array.from({ length: TRAINS }, (_, i) => trainAt(i, c, blank(i))).filter(t => t.live); for (const a of L) for (const b of L) if (a.id < b.id && a.dir === b.dir) gap = Math.min(gap, Math.abs(a.s - b.s) - HALF * 2); } assert.ok(gap > 250, `gap ${gap}`); return `at least ${gap.toFixed(0)} m between trains`; }
export function board() { for (const h of [0, 1]) for (const d of [1, -1] as const) for (let c = 0; c < CYCLE; c += 7) { const [[t, id]] = due(h, d, c), q = trainAt(id, c + t + .05); assert.equal(q.halt, h, `due ${t} s`); assert.equal(q.dir, d); assert.ok(t <= HEADWAY); } return 'the boards tell the truth'; }
