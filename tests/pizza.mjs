// Pizza runs played through the same calls the game makes: a thrower who aims well should deliver nearly every stop, a sloppy one should not, and no run is left hanging.
import assert from 'node:assert/strict';
import { Pizza, CAR, MATS, STOPS, BOXES, RUN_MS, SHOW_MS, NEAR, FAR } from '../server/pizza.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, gauss = rnd => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
/** One run, ticked 12 times a second like a campus: the car drives down the Ave at 8 to 12 m/s from where it is parked, and the friend on the roof gets two tries at each mat as the car passes, off by `err` metres in each direction (one standard deviation). The server treats a throw from the window and from the roof alike, so one thrower stands for both. */
function run(err, seed) {
  const rnd = seeded(seed), P = new Pizza(); assert.ok(P.start('d', 0, rnd)); const r = P.of('d'); assert.ok(P.join('f', r.n)); let now = 0, z = CAR[1]; const wait = t => { for (; now < t; now += 1000 / 12) P.tick(now); };
  for (const s of r.stops) { wait(now + (z - s.z) / (8 + rnd() * 4) * 1000); z = s.z; for (let k = 0; k < 2 && !s.by && !r.over; k++) { wait(now + 1500); if (!r.over) assert.ok(P.land('f', s.x + gauss(rnd) * err, s.z + gauss(rnd) * err, -570, s.z - 6, now)); } }
  wait(r.over ? now : RUN_MS + 100); assert.ok(r.over, 'the run ends'); assert.ok(r.took <= RUN_MS + 1000 / 12, `ends on time (${r.took})`); const got = r.stops.filter(s => s.by).length; wait(r.endAt + 100); assert.equal(P.runs.length, 0, 'the run is cleared once the score has shown'); return { got, took: r.took };
}
const avg = err => { let g = 0, t = 0; for (let k = 1; k <= 40; k++) { const o = run(err, k * 7919); g += o.got; t += o.took; } return { err, got: +(g / 40).toFixed(2), took: Math.round(t / 40 / 1000) }; };
const rows = [avg(1), avg(2.5), avg(6)]; if (process.argv.includes('-v')) console.table(rows);
assert.ok(rows[0].got > STOPS * .9, `a good arm delivers nearly every stop (${rows[0].got})`); assert.ok(rows[2].got < rows[1].got && rows[1].got < rows[0].got, `worse aim delivers less (${rows.map(r => r.got)})`);

// stops: STOPS different mats, in the order the car passes them, chosen by the rolls (the lowest win), and every mat comes up sometimes
{ const seen = new Set(); for (let k = 1; k <= 50; k++) { const P = new Pizza(); P.start('a', 0, seeded(k * 7919)); const i = P.of('a').stops.map(s => MATS.findIndex(m => m[0] === s.x && m[1] === s.z)); assert.equal(new Set(i).size, STOPS); assert.ok(i.every((v, j) => v >= 0 && (!j || v > i[j - 1])), 'stops in order ' + i); i.forEach(v => seen.add(v)); } assert.equal(seen.size, MATS.length, 'every mat gets used'); }
for (const [v, want] of [[MATS.map((_, i) => i / MATS.length), MATS.slice(0, STOPS)], [MATS.map((_, i) => 1 - i / MATS.length), MATS.slice(-STOPS)]]) { const P = new Pizza(); let k = 0; P.start('a', 0, () => v[k++]); assert.deepEqual(P.of('a').stops.map(s => [s.x, s.z]), want, 'the lowest rolls win'); }

// the crew
{ const P = new Pizza(); assert.ok(P.start('a', 0)); assert.equal(P.start('a', 1), false, 'one car each'); const r = P.of('a'); assert.deepEqual([r.left, r.startAt, r.endAt, r.over], [BOXES, 0, RUN_MS, false]);
  assert.equal(P.join('b', r.n + 1), false, 'no such car'); assert.ok(P.join('b', r.n)); assert.equal(P.join('c', r.n), false, 'one friend on the roof'); assert.equal(P.join('a', r.n), false); P.start('c', 0); P.start('e', 0); assert.equal(P.join('c', P.of('e').n), false, 'a driver cannot climb onto another car, even an empty one'); assert.equal(P.start('b', 0), false, 'a thrower cannot drive off');
  assert.ok(P.quit('b')); assert.deepEqual(P.of('a').crew, ['a'], 'a thrower who goes only frees the roof'); assert.ok(P.join('b', r.n)); assert.ok(P.quit('a')); assert.equal(P.of('b'), undefined, 'the driver ends it for both'); assert.equal(P.runs.length, 2); assert.equal(P.quit('z'), false); }

// throws
{ const P = new Pizza(); P.start('a', 0, seeded(3)); P.join('b', 1); const r = P.of('a'), [s, t] = r.stops;
  for (const [x, z, px, pz] of [[NaN, s.z, s.x, s.z], [s.x, s.z, NaN, s.z], [s.x, s.z, s.x + FAR * 2.6, s.z], ['1', s.z, s.x, s.z], [s.x, undefined, s.x, s.z], [s.x, s.z, s.x, undefined]]) assert.equal(P.land('b', x, z, px, pz, 1), false, `refused ${x} ${z} from ${px} ${pz}`); assert.equal(P.land('z', s.x, s.z, s.x, s.z, 1), false, 'not in the car'); assert.equal(r.left, BOXES, 'a refused throw costs no box');
  assert.ok(P.land('b', s.x + NEAR - .05, s.z, s.x + FAR * 2.4, s.z, 2)); assert.deepEqual([s.by, s.off], ['b', +(NEAR - .05).toFixed(1)], 'on the mat'); assert.ok(P.land('a', t.x + NEAR + .05, t.z, t.x, t.z, 3)); assert.equal(t.by, '', 'just off the mat'); assert.ok(P.land('a', s.x, s.z, s.x, s.z, 4)); assert.equal(r.stops.filter(q => q.by).length, 1, 'a mat takes one pizza');
  const { runs, ev } = P.take(); assert.equal(runs, P.runs); assert.deepEqual(ev.map(e => [e.k, e.n, e.by, e.i]), [['hit', r.n, 'b', 0], ['miss', r.n, 'a', undefined], ['miss', r.n, 'a', undefined]], 'events name their run'); assert.equal(ev[0].off, s.off, 'a hit says by how much'); assert.equal(ev[1].off, +(NEAR + .05).toFixed(1), 'a miss says by how much'); assert.equal(P.take().ev.length, 0, 'events are sent once'); assert.equal(r.left, BOXES - 3); }

// the end: every mat, no boxes, or no time; then the score shows for SHOW_MS
{ let P = new Pizza(); P.start('a', 0); let r = P.of('a'); r.stops.forEach((s, i) => P.land('a', s.x, s.z, s.x, s.z, 1000 * (i + 1))); assert.deepEqual([r.over, r.took, r.early, r.endAt], [true, 1000 * STOPS, RUN_MS - 1000 * STOPS, 1000 * STOPS + SHOW_MS]); assert.equal(P.land('a', 0, 0, 0, 0, 6000), false, 'nothing after the end'); assert.equal(P.join('b', r.n), false, 'nobody joins a finished run');
  assert.equal(P.tick(r.endAt - 1), false); assert.ok(P.tick(r.endAt)); assert.equal(P.runs.length, 0); assert.ok(P.start('a', r.endAt), 'and can go again');
  P = new Pizza(); P.start('a', 0); r = P.of('a'); for (let k = 0; k < BOXES; k++) P.land('a', -570, 0, -570, 0, 10); assert.deepEqual([r.over, r.left, r.early], [true, 0, RUN_MS - 10], 'out of boxes');
  P = new Pizza(); P.start('a', 0); r = P.of('a'); assert.equal(P.tick(RUN_MS - 1), false); assert.ok(P.tick(RUN_MS + 30)); assert.deepEqual([r.over, r.took, r.early, r.endAt], [true, RUN_MS + 30, 0, RUN_MS + 30 + SHOW_MS], 'out of time, noticed on a tick a little late'); }
console.log('pizza: stops delivered by aim (metres off)', rows.map(r => `${r.err}m: ${r.got}/${STOPS} in ${r.took}s`).join(', '));
