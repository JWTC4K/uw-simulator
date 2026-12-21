// Races driven by simple racers through the same calls the game makes: every course can be finished from every place on the grid, the order on screen is the real order, items help whoever is behind, and no race is left hanging.
import assert from 'node:assert/strict';
import { Race, OPEN_MS, COUNT_MS, LINGER_MS, MOST_MS, SHOW_MS, BOARD, PATH, LENGTH, GATES, REACH, at, grid } from '../server/race.js';
import { COURSES, LOOP, MAX, Items, course, BOX_MS, BRICK_MS, BOX_R, BRICK_R, SPIN_MS } from '../server/courses.js';

// The campus ticks 12 times a second on a whole-millisecond clock, so one tick is 83 or 84 ms.
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, TICK = 84, T0 = 1e6;
const side = (C, s, x, z) => { const p = C.at(s); return (x - p.x) * p.dz - (z - p.z) * p.dx; }; // signed metres off the centre line, right of the direction of travel is negative

/** One race on course id, ticked 12 times a second like a campus. Racer i starts from its spot on the grid and drives the centre line at its own speed, a little to one side and changing lanes now and then.
 * It uses what it picks up a second later, spins out on a brick and slows under a goose, the way src/game/kart.ts plays them. o.quit: racer index to how far it gets before it stops for good. */
function race(id, n, seed, o = {}) {
  const rnd = seeded(seed), R = o.R ?? new Race(), C = course(id), names = o.names ?? Array.from({ length: n }, (_, i) => 'R' + i), t0 = o.now ?? T0; let now = t0, dt = 0;
  const P = names.slice(0, n).map((name, i) => ({ id: 'r' + i, name, v: (C.car ? 18 : 10) + rnd() * 2, lane: 0, holds: 0, spin: 0, goose: 0, boost: 0, cross: 0, stop: o.quit?.[i] ?? Infinity }));
  for (const p of P) assert.ok(R.join(p.id, t0, id, p.name), 'joins ' + p.id); assert.equal(R.course, C.id); assert.equal(R.phase, 'open');
  // The game rolls items with Math.random. Here they roll from the seed, so a failure can be played again; luck records who got what from how far back.
  const roll = R.items.move.bind(R.items), luck = []; R.items.move = (id, x, z, t, back) => { const had = R.items.ev.length, hit = roll(id, x, z, t, back, rnd); for (const e of R.items.ev.slice(had)) if (e.k === 'get') luck.push({ back, item: e.item }); return hit; };
  const lanes = C.car ? [-3, 0, 3] : C.loop ? [-.7, .7] : [-1.8, 0, 1.8], fin = C.gates.at(-1), out = { phases: [], R, C, P, luck };
  for (const p of R.state().racers) { const q = P.find(e => e.id === p.id), g = C.grid(p.slot), s = C.near(g.x, g.z).s; q.s = C.loop && s > C.L / 2 ? s - C.L : s; q.lane = side(C, q.s, g.x, g.z); }
  for (let k = 0; R.phase !== 'idle' && k < 20 * 60 * 12; k++) {
    dt = t0 + Math.floor(k * 1000 / 12) - now; now += dt;
    R.tick(now); if (R.phase !== out.phases.at(-1)?.[0]) out.phases.push([R.phase, now]); if (R.phase !== 'run') continue;
    for (const p of P) {
      const v = p.s >= p.stop ? 0 : now < p.spin ? 2 : now < p.goose ? p.v * .55 : now < p.boost ? Math.min(p.v * 1.3 + 5, C.car ? 33 : 21) : p.v; p.s = Math.min(p.s + v * dt / 1000, p.stop, C.L);
      if (rnd() < .01) p.lane = lanes[Math.floor(rnd() * lanes.length)]; const c = C.at(p.s), x = c.x - c.dz * p.lane, z = c.z + c.dx * p.lane;
      const was = R.racers.get(p.id).time; R.move(p.id, x, z, now, Math.atan2(c.dx, c.dz)); if (!p.cross && p.s > C.L / 2 && Math.hypot(x - fin.x, z - fin.z) <= C.reach) p.cross = now;
      if (!was && R.racers.get(p.id).time) assert.equal(R.racers.get(p.id).time, p.cross - R.startAt, `${p.id} finishes the moment it reaches the line`);
      if (p.holds && now >= p.holds) { p.holds = 0; R.use(p.id, now); }
    }
    const st = R.take(); for (const e of st.ev) { const p = P.find(q => q.id === e.id); assert.ok(p, 'an event for a racer: ' + JSON.stringify(e)); if (e.k === 'get') p.holds = now + 1000; else if (e.k === 'spin') { assert.ok(now >= p.spin + 1500, 'a moment of safety after a spin'); p.spin = now + SPIN_MS; } else if (e.item === 'boost') p.boost = now + 2000; else if (e.item === 'goose') P.find(q => q.id === e.to).goose = now + 900 + 3200; }
    // the order the game shows is the real order. It goes by straight-line distance to the next checkpoint, so round a sharp corner it can be a few metres off.
    const ord = R.order().filter(r => !r.time).map(r => P.find(q => q.id === r.id)); for (let i = 1; i < ord.length; i++) assert.ok(ord[i - 1].s > ord[i].s - 8, `${C.id}: ${ord[i - 1].id} at ${ord[i - 1].s.toFixed(1)} m is shown ahead of ${ord[i].id} at ${ord[i].s.toFixed(1)} m`);
  }
  assert.equal(R.phase, 'idle', 'the race is cleared'); return out;
}

// every course, alone and with friends: everyone who keeps going finishes, in the order they crossed the line, and the course is free again after the results
const rows = []; for (const C of COURSES) for (const n of [1, 2, 4, MAX]) for (let k = 1; k <= 3; k++) {
  const o = race(C.id, n, k * 7919 + n), ph = o.phases.map(p => p[0]), t = Object.fromEntries(o.phases.map(([p, at]) => [p, at])), times = o.P.map(p => p.cross - t.run);
  assert.deepEqual(ph, ['open', 'count', 'run', 'over', 'idle'], 'phases ' + ph); assert.ok(t.count - T0 >= OPEN_MS && t.count - T0 < OPEN_MS + TICK, 'open for ' + (t.count - T0)); assert.ok(t.run - t.count >= COUNT_MS && t.run - t.count < COUNT_MS + TICK, 'counted down');
  assert.ok(o.P.every(p => p.cross), `${C.id}, ${n} racers: everybody finished`); assert.ok(t.over - Math.max(...o.P.map(p => p.cross)) <= TICK, 'over once the last one is in'); assert.ok(t.idle - t.over >= SHOW_MS && t.idle - t.over < SHOW_MS + TICK, 'results shown');
  if (k === 1) rows.push(`${C.id} ${n}: ${(Math.min(...times) / 1000).toFixed(0)}-${(Math.max(...times) / 1000).toFixed(0)}s, ${o.luck.length} items`);
  if (n === 1) assert.ok(o.luck.every(l => l.back === 0 && l.item !== 'goose'), 'alone there is nobody to chase'); for (const l of o.luck) if (l.back === 0) assert.notEqual(l.item, 'goose', 'the leader never gets a goose');
}
if (process.argv.includes('-v')) console.table(rows);

// items: over many races the further back, the more geese, and every course hands some out
{ const by = [[0, 0], [0, 0], [0, 0]], got = {}; for (const C of COURSES) for (let k = 1; k <= 8; k++) for (const l of race(C.id, 6, k * 104729).luck) { const b = by[l.back === 0 ? 0 : l.back < .7 ? 1 : 2]; b[0]++; if (l.item === 'goose') b[1]++; got[C.id] = (got[C.id] ?? 0) + 1; }
  const share = by.map(([n, g]) => g / n); assert.ok(by.every(([n]) => n > 30), 'enough items to tell: ' + by.map(b => b[0])); assert.ok(share[0] === 0 && share[1] > .1 && share[2] > share[1] + .1, 'geese by place: ' + share.map(s => s.toFixed(2))); assert.deepEqual(Object.keys(got), COURSES.map(c => c.id)); }

// somebody gives up: the others finish and the race ends a minute after the first one is in; if nobody finishes, it ends after MOST_MS
{ const o = race('ave', 3, 31, { quit: { 2: 200 } }), first = Math.min(...o.P.filter(p => p.cross).map(p => p.cross)), over = o.phases.find(p => p[0] === 'over')[1]; assert.ok(over - first >= LINGER_MS && over - first < LINGER_MS + TICK, 'a minute after the first one finished'); assert.equal(o.P[2].cross, 0);
  const all = race('lemon', 2, 5, { quit: { 0: 300, 1: 900 } }), t = Object.fromEntries(all.phases); assert.ok(t.over - t.run >= MOST_MS && t.over - t.run < MOST_MS + TICK, 'nobody finished: ' + (t.over - t.run)); }

// the leaderboard: each name once with its best time, fastest first, at most BOARD, kept per course for as long as the campus runs
{ const R = new Race(), names = Array.from({ length: 12 }, (_, i) => 'N' + i), best = {}; let now = T0;
  for (let k = 0; k < 8; k++) { const pick = [k, k + 3, (k * 5) % 12].map(i => names[i % 12]).filter((v, i, a) => a.indexOf(v) === i), o = race('ave', pick.length, k * 7919 + 1, { R, names: pick, now }); for (const p of o.P) best[p.name] = Math.min(best[p.name] ?? Infinity, p.cross - o.phases.find(q => q[0] === 'run')[1]); now = o.phases.at(-1)[1] + 1000; }
  const want = Object.values(best).sort((a, b) => a - b).slice(0, BOARD), L = R.boards.ave; assert.deepEqual(L.map(e => e.t), want, 'the best times, fastest first'); assert.ok(L.every(e => e.t === best[e.n]) && new Set(L.map(e => e.n)).size === L.length, 'each name once, with its best time'); assert.equal(R.boards.lemon, undefined, 'only the course that was raced');
  race('stevens', 1, 3, { R, now, names: ['N0'] }); assert.equal(R.boards.stevens.length, 1); assert.deepEqual(R.boards.ave.map(e => e.t), want, 'another course leaves this one alone'); }

// courses: where the checkpoints, boxes, ramps and grid are
for (const C of COURSES) {
  const s = C.gates.map(g => C.near(g.x, g.z).s), fin = C.at(C.L); if (C.loop) s[s.length - 1] = C.L; assert.ok(s.every((v, i) => !i || v > s[i - 1] + 2 * C.reach), C.id + ': checkpoints in order and apart'); assert.ok(s[0] - C.start <= 45 && s[0] > C.start, C.id + ': the first checkpoint is soon after the start');
  assert.ok(Math.hypot(C.gates.at(-1).x - fin.x, C.gates.at(-1).z - fin.z) < 1e-6, C.id + ': the last checkpoint is the finish'); if (C.loop) assert.ok(Math.hypot(fin.x - C.pts[0][0], fin.z - C.pts[0][1]) < 1e-6, 'the loop ends where it starts');
  for (let d = 0; d <= C.L; d += C.L / 97) { const p = C.at(d), q = C.near(p.x, p.z); assert.ok(Math.abs(Math.hypot(p.dx, p.dz) - 1) < 1e-9 && q.d < 1e-6 && Math.abs(q.s - d) < 1e-6, `${C.id}: at(${d.toFixed(1)}) and near() agree`); }
  for (const p of [C.at(0), C.at(C.L), C.at(-25), C.at(C.L + 25)]) assert.ok(Math.abs(Math.hypot(p.dx, p.dz) - 1) < 1e-9, C.id + ': a direction at the ends too');
  if (!C.loop) for (const [d, k] of [[0, -20], [C.L, 20]]) { const p = C.at(d), q = C.near(p.x + p.dx * k, p.z + p.dz * k); assert.ok(Math.abs(q.s - d) < 1e-6 && Math.abs(q.d - 20) < 1e-6, C.id + ': off either end, the nearest point is the end'); }
  const a = C.at(-25), b = C.at(C.L + 25); if (C.loop) { const p = C.at(C.L - 25), q = C.at(25); assert.ok(Math.hypot(a.x - p.x, a.z - p.z) < 1e-6 && Math.hypot(b.x - q.x, b.z - q.z) < 1e-6, 'the loop goes round'); } else { const p = C.at(0); assert.ok(a.x === p.x && a.z === p.z && b.x === fin.x && b.z === fin.z, C.id + ': a street ends at its ends'); }
  const rows = C.car ? [-3, 0, 3] : C.loop ? [-.7, .7] : [-1.8, 0, 1.8]; assert.ok(C.boxes.length >= 4 * rows.length && C.boxes.length % rows.length === 0, C.id + ': rows of boxes');
  for (const [i, x] of C.boxes.entries()) { const n = C.near(x.x, x.z), want = rows[i % rows.length]; assert.ok(n.s >= C.start + 69 && n.s < C.L - 40, `${C.id}: box ${i} away from the ends`); assert.ok(Math.abs(Math.abs(side(C, n.s, x.x, x.z)) - Math.abs(want)) < .01, `${C.id}: box ${i} in its row`); }
  assert.equal(C.ramps.length > 0, !C.loop, C.id + ': ramps on the street courses only'); C.ramps.forEach((r, i) => { const n = C.near(r.x, r.z), o = side(C, n.s, r.x, r.z), p = C.at(n.s - 8), q = C.at(n.s + (C.car ? 45 : 18)); assert.ok(Math.abs(Math.abs(o) - (C.car ? 2.5 : 1.7)) < .01 && Math.sign(o) === (i % 2 ? 1 : -1), `${C.id}: ramp ${i} at the side, taking turns`); assert.ok(p.dx * q.dx + p.dz * q.dz >= (C.car ? .992 : .97) - 1e-9, `${C.id}: ramp ${i} where the road runs straight`); assert.ok(n.s > C.start + 100 && n.s < C.L - 70, `${C.id}: ramp ${i} away from the ends`); });
  const G = Array.from({ length: MAX }, (_, i) => C.grid(i)); G.forEach((g, i) => { const n = C.near(g.x, g.z), back = C.loop ? C.L - n.s : C.start - n.s, d = C.at(n.s); assert.ok(back >= 3 - 1e-9 && n.s > 0, `${C.id}: spot ${i} is behind the line, on the course (${back.toFixed(1)} m back)`); assert.ok(Math.abs(n.d - (C.car ? 2.1 : .75)) < 1e-6, `${C.id}: spot ${i} two across`); assert.ok(Math.abs(g.yaw - Math.atan2(d.dx, d.dz)) < 1e-9, `${C.id}: spot ${i} faces the way to go`); for (const h of G.slice(i + 1)) assert.ok(Math.hypot(g.x - h.x, g.z - h.z) >= (C.car ? 4.2 : 1.5) - 1e-6, `${C.id}: spots apart`); });
}
assert.equal(course('nope'), COURSES[0]); assert.equal(course('stadium').id, 'stadium'); assert.equal(new Set(COURSES.map(c => c.id)).size, COURSES.length);
assert.equal(PATH, LOOP); assert.equal(LENGTH, COURSES[0].L); assert.equal(GATES, COURSES[0].gates); assert.equal(REACH, COURSES[0].reach); assert.deepEqual(at(100), COURSES[0].at(100)); assert.deepEqual(grid(3), COURSES[0].grid(3));

assert.deepEqual(new Race().state(), { phase: 'idle', course: 'lemon', startAt: 0, endAt: 0, racers: [], items: { off: [], bricks: [] }, boards: {} });
// joining and leaving: the first one picks the course, one place each, MAX at most, and nobody joins once the field is lined up
{ const R = new Race(); assert.equal(R.move('a', 0, 0, 0), false); assert.ok(R.join('a', 1000, 'nope', 'Ann')); assert.deepEqual([R.phase, R.course, R.startAt], ['open', 'lemon', 1000 + OPEN_MS + COUNT_MS], 'an unknown course is the Lemon Loop');
  R.leave('a'); assert.equal(R.phase, 'idle', 'the last one out ends it'); assert.ok(R.join('a', 2000, 'uvillage', 'Ann')); assert.ok(R.join('b', 2500, 'lemon', 'Ben')); assert.equal(R.course, 'uvillage', 'the first to join picks'); assert.equal(R.startAt, 2000 + OPEN_MS + COUNT_MS, 'and starts the clock'); assert.equal(R.join('a', 2600), false, 'once each');
  assert.ok(R.leave('a')); assert.equal(R.leave('a'), false); assert.ok(R.join('c', 2700)); assert.deepEqual(R.state().racers.map(r => [r.id, r.slot]), [['b', 1], ['c', 0]], 'a free spot on the grid is used again');
  for (let i = 2; i < MAX; i++) assert.ok(R.join('m' + i, 2800)); assert.equal(R.join('late', 2800), false, 'the grid is full'); assert.deepEqual(R.state().racers.map(r => r.slot).sort((a, b) => a - b), [...Array(MAX).keys()]);
  R.leave('m5'); assert.equal(R.tick(R.startAt - COUNT_MS - 1), false); assert.ok(R.tick(R.startAt - COUNT_MS)); assert.equal(R.phase, 'count'); assert.equal(R.join('late', R.startAt - 100), false, 'nobody joins once they are lined up');
  assert.equal(R.move('b', 0, 0, R.startAt - 1), false, 'nothing counts before the start'); assert.equal(R.tick(R.startAt - 1), false); assert.ok(R.tick(R.startAt)); assert.deepEqual([R.phase, R.endAt], ['run', R.startAt + MOST_MS]); assert.equal(R.join('late', R.startAt + 1), false);
  for (const id of [...R.racers.keys()]) R.leave(id); assert.deepEqual([R.phase, R.racers.size, R.startAt, R.endAt], ['idle', 0, 0, 0], 'everybody left'); }

// checkpoints: within reach in order; the loop cannot be cut, a street corner can, up to skip checkpoints at once; then the finish
{ const R = new Race(); R.join('a', 0); R.join('b', 0); R.tick(OPEN_MS); R.tick(OPEN_MS + COUNT_MS); const G = GATES, g = id => R.racers.get(id).gate, t0 = R.startAt;
  assert.equal(R.move('a', G[1].x, G[1].z, t0 + 10), false); assert.equal(g('a'), 0, 'no short cuts on the loop'); assert.equal(R.move('a', G[0].x + REACH + .01, G[0].z, t0 + 20), false); assert.equal(g('a'), 0, 'just out of reach');
  assert.ok(R.move('a', G[0].x + REACH - .01, G[0].z, t0 + 30)); assert.equal(g('a'), 1); assert.equal(R.move('a', G[0].x, G[0].z, t0 + 40), false, 'a checkpoint counts once'); for (let i = 1; i < G.length - 1; i++) assert.ok(R.move('a', G[i].x, G[i].z, t0 + 50 + i)); R.items.has.set('a', 'boost');
  assert.ok(R.move('a', G.at(-1).x, G.at(-1).z, t0 + 9000)); const a = R.racers.get('a'); assert.deepEqual([a.gate, a.time, R.endAt], [G.length, 9000, t0 + 9000 + LINGER_MS], 'the finish starts the last minute'); assert.equal(R.move('a', G[0].x, G[0].z, t0 + 9100), false, 'done is done'); assert.equal(R.items.has.has('a'), false, 'the item goes at the finish'); R.items.has.set('a', 'boost'); assert.equal(R.use('a', t0 + 9100), false, 'and nothing is used after it');
  assert.deepEqual(R.boards, {}, 'a racer with no name is not on the board'); assert.equal(R.order()[0].id, 'a'); R.tick(t0 + 9100); assert.equal(R.phase, 'run', 'still racing'); R.leave('b'); assert.ok(R.tick(t0 + 9200)); assert.deepEqual([R.phase, R.endAt], ['over', t0 + 9200 + SHOW_MS]);
  assert.ok(R.join('c', t0 + 9300, 'ave')); assert.deepEqual([R.phase, R.course, R.racers.size], ['open', 'ave', 1], 'joining a finished race opens the next one'); }
{ const R = new Race(), C = course('stevens'), G = C.gates; R.join('a', 0, 'stevens', 'Ann'); R.tick(OPEN_MS); R.tick(OPEN_MS + COUNT_MS); const g = () => R.racers.get('a').gate;
  assert.equal(R.move('a', G[C.skip + 1].x, G[C.skip + 1].z, 1e5), false); assert.equal(g(), 0, 'too far ahead'); assert.ok(R.move('a', G[C.skip].x, G[C.skip].z, 1e5)); assert.equal(g(), C.skip + 1, 'a cut corner');
  for (let i = g(); i < G.length; i++) R.move('a', G[i].x, G[i].z, 2e5 + i); assert.deepEqual(R.boards.stevens, [{ n: 'Ann', t: 2e5 + G.length - 1 - R.startAt }]); assert.ok(R.tick(2e5 + 100), 'alone and finished: over'); assert.equal(R.phase, 'over'); }
// the board keeps a better time and ignores a worse one
{ const R = new Race(); R.post({ name: 'A', time: 500 }); R.post({ name: 'B', time: 300 }); R.post({ name: 'A', time: 700 }); R.post({ name: 'A', time: 200 }); assert.deepEqual(R.boards.lemon, [{ n: 'A', t: 200 }, { n: 'B', t: 300 }]); for (let i = 0; i < 20; i++) R.post({ name: 'x' + i, time: 1000 - i }); assert.equal(R.boards.lemon.length, BOARD); assert.deepEqual(R.boards.lemon.slice(0, 2).map(e => e.n), ['A', 'B']); }

// item boxes: within reach, one item at a time, back after BOX_MS; what comes out depends on the roll and on how far back the racer is
{ const C = course('ave'), I = new Items(C), b = C.boxes[1], d = C.at(C.near(b.x, b.z).s), roll = v => () => v; assert.equal(I.move('a', b.x + d.dx * (BOX_R + .01), b.z + d.dz * (BOX_R + .01), 0, 0, roll(0)), false, 'just out of reach'); assert.ok(I.move('a', b.x - d.dx * (BOX_R - .01), b.z - d.dz * (BOX_R - .01), 0, 0, roll(0))); assert.deepEqual(I.ev, [{ k: 'get', id: 'a', item: 'boost' }]); assert.deepEqual(I.state().off, [1]);
  assert.equal(I.move('a', C.boxes[0].x, C.boxes[0].z, 1, 0, roll(0)), false, 'one item at a time'); assert.equal(I.move('b', b.x, b.z, BOX_MS - 1, 0, roll(0)), false, 'the box is gone for a while'); assert.ok(I.move('b', b.x, b.z, BOX_MS, 0, roll(0)), 'and back'); assert.equal(I.tick(2 * BOX_MS - 1), false); assert.ok(I.tick(2 * BOX_MS), 'and the clock brings it back too'); assert.deepEqual(I.state().off, []);
  const c = C.boxes[0], e = C.boxes[2], J = new Items(C); assert.ok(J.move('a', c.x, c.z, 0, 0, roll(0)), 'the first box counts too'); assert.ok(J.move('b', (b.x + e.x) / 2, (b.z + e.z) / 2, 0, 0, roll(0))); assert.deepEqual([J.ev.length, J.state().off], [2, [0, 1]], 'between two boxes, one is taken');
  const got = (back, r) => { const J = new Items(C); J.move('a', b.x, b.z, 0, back, roll(r)); return J.has.get('a'); };
  assert.deepEqual([0, .19, .2, .61, .62, .99].map(r => got(0, r)), ['boost', 'boost', 'boost', 'boost', 'brick', 'brick'], 'the leader: a boost or a brick');
  assert.deepEqual([0, .54, .55, .61, .62].map(r => got(1, r)), ['goose', 'goose', 'boost', 'boost', 'brick'], 'last place: a goose most of the time'); assert.deepEqual([.37, .38].map(r => got(.5, r)), ['goose', 'boost'], 'in between'); }

// boxes stand closer together than two reaches: a racer touching two takes only one, and the other is still there for the next racer
{ for (const C of [course('lemon'), course('ave')]) { const I = new Items(C); let i = 0; while (Math.hypot(C.boxes[i].x - C.boxes[i + 1].x, C.boxes[i].z - C.boxes[i + 1].z) > 2 * BOX_R - .2) i++;
    const p = C.boxes[i], q = C.boxes[i + 1], x = (p.x + q.x) / 2, z = (p.z + q.z) / 2; assert.ok(I.move('a', x, z, 0, 0, () => 0)); assert.deepEqual([[...I.off.keys()], I.ev.length, I.has.get('a')], [[i], 1, 'boost'], C.id);
    assert.ok(I.move('b', x, z, 1, 0, () => 0), 'the other box is still there'); assert.deepEqual([[...I.off.keys()], I.ev.length], [[i, i + 1], 2]); assert.equal(I.move('c', x, z, 2, 0, () => 0), false, 'both are gone now'); } }

// using items: a brick goes behind, a goose goes for whoever is just ahead, or becomes a boost when nobody is
{ const C = course('ave'), I = new Items(C); I.has.set('a', 'brick'); assert.equal(I.use('z', 0, 0, 0, 0), false, 'nothing to use'); assert.ok(I.use('a', 10, 20, Math.PI / 2, 100)); const k = I.bricks[0]; assert.ok(Math.abs(k.x - 6.4) < 1e-9 && Math.abs(k.z - 20) < 1e-9, 'behind, whichever way the racer faces'); assert.equal(I.has.has('a'), false);
  assert.equal(I.move('a', k.x, k.z, 100 + 1500, 0), false, 'your own brick spares you at first'); assert.ok(I.move('a', k.x, k.z, 100 + 1501, 0)); assert.deepEqual(I.ev.at(-1), { k: 'spin', id: 'a', n: k.n }); assert.equal(I.bricks.length, 0, 'a brick works once');
  const brick = (x, t) => { I.has.set('b', 'brick'); I.use('b', x, 0, 0, t); return I.bricks.at(-1); }, safe = 100 + 1501 + SPIN_MS + 1500; let q = brick(50, 2000);
  assert.equal(I.move('a', q.x, q.z, safe, 0), false, 'a moment of safety after a spin'); assert.ok(I.move('a', q.x, q.z, safe + 1, 0), 'then bricks work again'); q = brick(60, 2000); assert.equal(I.move('c', q.x + BRICK_R + .01, q.z, 2001, 0), false, 'just missed'); assert.ok(I.move('c', q.x + BRICK_R - .01, q.z, 2001, 0), 'anybody else is hit');
  brick(70, 2000); brick(80, 2000); brick(70, 2000); assert.ok(I.move('d', 70, -3.6, 2001, 0)); assert.equal(I.ev.filter(e => e.id === 'd').length, 1, 'one brick at a time'); assert.deepEqual(I.bricks.map(b => b.x), [80, 70], 'and only that one goes'); I.bricks = [];
  for (let i = 0; i < 20; i++) brick(i * 100, 3000 + i); assert.equal(I.bricks.length, 14, 'only so many bricks'); assert.equal(I.bricks[0].x, 600, 'the oldest go first'); assert.equal(I.tick(3006 + BRICK_MS - 1), false); assert.ok(I.tick(3006 + BRICK_MS), 'a brick dries up'); assert.equal(I.bricks.length, 13);
  assert.deepEqual(I.state().bricks[0], { n: I.bricks[0].n, x: 700, z: -3.6 }, 'others are told where, not whose'); assert.ok(I.tick(3019 + BRICK_MS)); assert.deepEqual(I.state().bricks, []);
  I.ev = []; I.has.set('a', 'goose'); I.use('a', 0, 0, 0, 0, 'b'); I.has.set('b', 'goose'); I.use('b', 0, 0, 0, 0); assert.deepEqual(I.ev, [{ k: 'use', id: 'a', item: 'goose', to: 'b' }, { k: 'use', id: 'b', item: 'boost' }], 'nobody to chase: it is a boost');
  I.off.set(2, 9e9); I.has.set('a', 'boost'); I.clear(); assert.deepEqual([I.has.size, I.off.size, I.bricks.length, I.ev.length], [0, 0, 0, 0]); }
// in a race: luck goes by place among those still racing, a goose goes for the racer just ahead who is still racing, boxes come back on the race clock, and events are sent once
{ const R = new Race(), C = course('ave'); for (const id of ['a', 'b', 'c']) R.join(id, 0, 'ave'); R.tick(OPEN_MS); R.tick(OPEN_MS + COUNT_MS); const t = R.startAt, backs = [], roll = R.items.move.bind(R.items); R.items.move = (id, x, z, now, back) => { backs.push([id, back]); return roll(id, x, z, now, back, () => .5); };
  // drives a racer up the road to d metres past the start, 6 m to the side unless told otherwise, which keeps clear of the boxes
  const was = {}, go = (id, d, now = t + 10, k = 6) => { let s = was[id] ?? -30; do { s = Math.min(d, s + 5); const q = C.at(C.start + s); R.move(id, q.x - q.dz * k, q.z + q.dx * k, now); } while (s < d); was[id] = d; };
  go('a', 150); go('b', 90); go('c', 20); backs.length = 0; go('a', 151); go('b', 91); go('c', 21); assert.deepEqual(R.state().racers.map(r => r.gate), [5, 3, 1]); assert.deepEqual(backs, [['a', 0], ['b', .5], ['c', 1]]); assert.deepEqual(R.order().map(r => r.id), ['a', 'b', 'c']); assert.equal(R.tick(t + 20), false, 'nothing new, nothing to send');
  const x = C.boxes[1], d = C.near(x.x, x.z).s - C.start; go('c', d, t + 30, 0); assert.deepEqual(R.take().ev, [{ k: 'get', id: 'c', item: 'goose' }], 'last place, a goose'); assert.ok(R.use('c', t + 40)); R.items.has.set('b', 'goose'); R.use('b', t + 40); assert.deepEqual(R.take().ev.map(e => e.to), ['b', 'a']); assert.deepEqual(R.take().ev, [], 'sent once');
  assert.equal(R.tick(t + 30 + BOX_MS - 1), false); assert.ok(R.tick(t + 30 + BOX_MS), 'the box is back'); assert.deepEqual(R.state().items.off, []); R.items.has.set('c', 'brick'); assert.ok(R.use('c', t + 50)); const q = C.at(C.start + d), k = R.state().items.bricks[0]; assert.ok(Math.abs(k.x - q.x) < 1e-6 && Math.abs(k.z - q.z + 3.6) < 1e-6, 'a racer who never said which way it faces drops bricks to the south'); R.take();
  for (const g of C.gates) R.move('a', g.x, g.z, t + 60); assert.ok(R.racers.get('a').time); backs.length = 0; go('b', 92, t + 70); go('c', 22, t + 70); assert.deepEqual(backs, [['b', 0], ['c', 1]], 'the finished are out of it'); R.items.has.set('b', 'goose'); R.use('b', t + 80); assert.deepEqual(R.take().ev.map(e => e.item), ['boost'], 'nobody left to chase');
  R.items.has.set('c', 'brick'); assert.equal(R.state().racers.find(r => r.id === 'c').item, 'brick'); R.leave('c'); assert.equal(R.items.has.has('c'), false, 'leaving drops what you held'); }
console.log('race: finish times by course and racers', rows.filter((_, i) => i % 4 !== 1).join(', '));
