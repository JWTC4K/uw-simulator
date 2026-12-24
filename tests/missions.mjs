// Gubby's cups and Mount Rainier played through the same calls the game makes: a team fills 20 cups at fountains that run dry for a while, rocks fall on a fixed schedule and break after enough beam time, landmarks fall after five hits, and every mission ends and makes room for the next one. Bring Back Husk is in wsu.mjs, and the other missions are in server.mjs.
import assert from 'node:assert/strict';
import { Missions, KINDS, MAX_TEAM, GUBBY, CUPS, TRAY, DRY_MS, REACH, WELLS, SCOPE, INTRO_MS, OUTRO_MS, RANGE, LIVES, TARGETS, NEED, NEED_BOSS, SCENE, rocks, rockAt, tough, votes, cleanMission, cleanBeam } from '../server/mission.js';
import { WALLS, HP, shipsIn, shipAt } from '../server/wsu.js';
/** Where each mission starts. A player starting one again stands there too. */
const home = (M, k) => k === 'gubby' ? [GUBBY.x, 40, GUBBY.z] : k === 'rainier' ? [SCOPE.x, 60, SCOPE.z] : [WALLS[M.m.wall].x, 30, WALLS[M.m.wall].z];

// The campus ticks 12 times a second on a whole-millisecond clock, so one tick is 83 or 84 ms.
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, TICK = 84, T0 = 1e6, land = r => r.at + r.fly;
const op = (M, id, k, o, pos, now) => M.op(id, id, { k, ...o }, pos, now);

/** One Gubby run: n players walk (5 m/s) between the fountains and Gubby, pour a cup every 750 ms like the game, sometimes spill, sometimes reach from just too far, and give when the tray is full or when they feel like it.
 * A separate model of the rules (a fountain gives TRAY cups, then is dry for DRY_MS from the cup that emptied it) says what every call should answer. */
function gubby(n, seed) {
  const rnd = seeded(seed * 7919), M = new Missions(), spot = (c, r) => { const a = rnd() * 2 * Math.PI, d = rnd() * r; return [c.x + Math.sin(a) * d, 40, c.z + Math.cos(a) * d]; };
  let now = T0; assert.ok(op(M, 'p0', 'gubby', { op: 'start' }, spot(GUBBY, 14), now)); for (let i = 1; i < n; i++) assert.ok(op(M, 'p' + i, 'gubby', { op: 'join' }, null, now));
  const G = M.m.gubby, wells = WELLS.map(() => [TRAY, 0]), P = Array.from({ length: n }, (_, i) => ({ i, id: 'p' + i, c: 0, t: now, at: spot(GUBBY, 14), to: 'gubby' }));
  const go = (p, to) => { const at = to === 'gubby' ? spot(GUBBY, REACH + 1) : spot(WELLS[to], REACH); p.t = now + Math.round(Math.hypot(at[0] - p.at[0], at[2] - p.at[2]) / 5 * 1000) + 1; p.at = at; p.to = to; };
  let cups = 0, given = 0, filled = 0, spilled = 0, dry = 0, full = 0, far = 0; for (const p of P) go(p, Math.floor(rnd() * WELLS.length));
  while (G.phase === 'run') {
    const p = P.reduce((a, b) => b.t < a.t ? b : a); now = p.t; p.t = now + 750; assert.ok(now - T0 < 30 * 60000, 'a run is over within half an hour');
    if (rnd() < .04) { const k = Math.floor(rnd() * 7) - 1, d = Math.max(1, Math.min(TRAY, k)), ok = p.c > 0; assert.equal(op(M, p.id, 'gubby', { op: 'spill', n: k }, p.at, now), ok, 'spill ' + k); if (ok) { spilled += Math.min(d, p.c); p.c = Math.max(0, p.c - d); } }
    else if (p.to === 'gubby') {
      if (rnd() < .08) { far++; assert.equal(op(M, p.id, 'gubby', { op: 'give' }, [GUBBY.x, 40, GUBBY.z + REACH + 1.01], now), false, 'too far from Gubby'); continue; }
      const ok = p.c > 0; assert.equal(op(M, p.id, 'gubby', { op: 'give' }, p.at, now), ok); if (ok) { given += p.c; cups = Math.min(CUPS, cups + p.c); p.c = 0; }
      go(p, Math.floor(rnd() * WELLS.length));
    } else {
      const w = p.to, s = wells[w], W = WELLS[w];
      if (rnd() < .08) { far++; assert.equal(op(M, p.id, 'gubby', { op: 'fill', i: w }, [W.x, 40, W.z + REACH + .01], now), false, 'too far from the fountain'); continue; }
      const ok = p.c < TRAY && (s[0] > 0 || now >= s[1]); assert.equal(op(M, p.id, 'gubby', { op: 'fill', i: w }, p.at, now), ok, `fill at ${w} with ${p.c} on the tray, ${s} left`);
      if (ok) { if (!s[0]) s[0] = TRAY; s[0]--; p.c++; filled++; if (!s[0]) s[1] = now + DRY_MS; } else if (p.c < TRAY) dry++; else full++;
      if (!ok || p.c === TRAY && rnd() < .8 || rnd() < .1) go(p, p.c ? 'gubby' : (w + 1 + Math.floor(rnd() * (WELLS.length - 1))) % WELLS.length);
    }
    assert.deepEqual(G.wells, wells, 'the fountains'); assert.equal(G.cups, cups); assert.equal(G.team[p.i].c, p.c, 'the tray');
  }
  assert.deepEqual([G.phase, G.cups, G.at], ['win', CUPS, now], 'won with the cup that made it twenty'); assert.equal(cups, CUPS); assert.ok(given >= CUPS);
  assert.equal(filled, given + spilled + P.reduce((a, p) => a + p.c, 0), 'every cup filled is given, spilled or still on a tray');
  return { M, G, now, dry, full, far };
}

// Gubby with one player, a few, and a full team: the cups add up, fountains run dry and come back, and the win scene ends by itself
{ let dry = 0, full = 0, far = 0; for (const n of [1, 2, 5, MAX_TEAM]) for (let k = 1; k <= 3; k++) {
  const g = gubby(n, n * 10 + k); dry += g.dry; full += g.full; far += g.far; const { M, now } = g;
  assert.equal(op(M, 'p0', 'gubby', { op: 'fill', i: 0 }, [WELLS[0].x, 40, WELLS[0].z], now), false, 'nothing to fill once won'); assert.equal(op(M, 'zz', 'gubby', { op: 'join' }, null, now), false, 'nobody joins a finished run');
  assert.equal(M.tick(now + OUTRO_MS + 4000), false); assert.equal(M.m.gubby?.phase, 'win'); assert.ok(M.tick(now + OUTRO_MS + 4001)); assert.equal(M.m.gubby, null); assert.equal(M.has('p0'), null);
} assert.ok(dry > 50 && full > 3 && far > 20, `every refusal happened: ${dry} dry, ${full} full, ${far} too far`); }

/** One eruption with n players, ticked 12 times a second. Whoever fires aims at the rock in the air that lands first (out of those shoots(i, r) allows) from 300 m above it and reports its beam time every tick (the game sends it every 0.16 s).
 * Returns the mission state and the beam time each rock took. */
function eruption(n, seed, shoots = () => true) {
  const M = new Missions(), t0 = T0 + seed * 1000; assert.ok(op(M, 'p0', 'rainier', { op: 'start' }, [SCOPE.x, 60, SCOPE.z + 14], t0)); for (let i = 1; i < n; i++) assert.ok(op(M, 'p' + i, 'rainier', { op: 'join' }, null, t0));
  const R = M.m.rainier, plan = M.plan, beam = plan.map(() => 0), zaps = plan.map(() => 0), seen = [['intro', t0]]; assert.deepEqual(plan, rocks(R.seed));
  let now = t0, last = t0; for (let k = 1; M.m.rainier; k++) {
    now = t0 + Math.floor(k * 1000 / 12); const ph = R.phase, ms = now - last; last = now; M.tick(now); if (R.phase !== ph) seen.push([R.phase, now]); if (R.phase !== 'run') continue;
    for (let i = 0; i < n && R.phase === 'run'; i++) {
      const air = plan.filter(r => !R.gone[r.id] && now - R.runAt >= r.at && now - R.runAt < land(r) && shoots(i, r)).sort((a, b) => land(a) - land(b))[0]; if (!air) continue;
      const p = rockAt(air, (now - R.runAt - air.at) / air.fly), was = R.left[air.id], ok = op(M, 'p' + i, 'rainier', { op: 'zap', r: air.id, ms }, [p[0], p[1] + 300, p[2]], now);
      assert.ok(ok || R.left[air.id] !== was, 'every zap does some damage'); assert.equal(ok, R.gone[air.id] === 1); beam[air.id] += ms; zaps[air.id]++;
    }
  }
  return { M, R, plan, beam, zaps, seen, t0, now };
}
/** When the eruption ends if the rocks that nobody shoots land: which landmark falls, and when (null when the team survives). */
function falls(plan, shot) {
  const hp = TARGETS.map(() => LIVES); for (const r of plan.filter(r => !shot(r)).sort((a, b) => land(a) - land(b))) { if (r.boss) hp.fill(0); else hp[r.k]--; if (!hp[r.k]) return { at: land(r), k: r.k, hp }; } return null;
}

// Rainier: the opening runs for INTRO_MS, a team that fires at everything wins with every rock shot down, each rock taking the beam time it needs for the size of the team; then the outro ends it
for (const n of [1, 2, 3, 9, MAX_TEAM]) for (let k = 1; k <= 2; k++) {
  const { M, R, plan, beam, zaps, seen, t0, now } = eruption(n, n * 10 + k), boss = plan.at(-1);
  assert.equal(seen[1][0], 'run'); assert.ok(seen[1][1] >= t0 + INTRO_MS && seen[1][1] < t0 + INTRO_MS + TICK, 'the opening lasts INTRO_MS'); assert.equal(R.runAt, t0 + INTRO_MS);
  assert.equal(seen[2][0], 'win'); assert.ok(plan.every(r => R.gone[r.id] === 1), 'every rock shot down'); assert.deepEqual(R.hp, [LIVES, LIVES, LIVES]); assert.equal(R.team.reduce((a, p) => a + p.c, 0), plan.length, 'each rock counted once');
  assert.ok(seen[2][1] > R.runAt + boss.at && seen[2][1] < R.runAt + land(boss), 'won when the boss broke');
  for (const r of plan) { const need = (r.boss ? NEED_BOSS : NEED) * tough(n), slack = .0005 * zaps[r.id] * need; // the share left of a damaged rock is kept to three decimals, so each zap counts to within half a thousandth
    assert.ok(beam[r.id] >= need - slack && beam[r.id] < need + slack + TICK, `rock ${r.id} with ${n}: ${beam[r.id]} ms for ${need}`); }
  assert.equal(seen.length, 3); assert.ok(now - R.at > OUTRO_MS && now - TICK - R.at <= OUTRO_MS, 'the outro lasts OUTRO_MS'); assert.equal(M.m.rainier, null); assert.equal(M.has('p0'), null);
}

// Rainier lost: nobody fires and the fifth rock on one landmark ends it; a team that leaves the Quad alone loses the Quad; a team that lets the boss land loses everything
for (const [shoots, why] of [[() => false, 'nobody fires'], [(i, r) => r.k !== 1, 'nobody guards the Quad'], [(i, r) => !r.boss, 'nobody fires at the boss']]) for (const n of [1, 4]) {
  const { M, R, plan, seen, now } = eruption(n, n + 7, shoots), f = falls(plan, r => shoots(0, r)); assert.ok(f, why);
  assert.equal(seen[2][0], 'lose', why); assert.ok(seen[2][1] >= R.runAt + f.at && seen[2][1] < R.runAt + f.at + TICK, why + ': lost when the rock landed'); assert.equal(seen[2][1], R.at);
  assert.equal(R.hit, f.k, why); assert.deepEqual(R.hp, f.hp, why); assert.equal(seen.length, 3); assert.ok(now - R.at > OUTRO_MS && now - TICK - R.at <= OUTRO_MS && M.m.rainier === null);
  for (const r of plan) if (!shoots(0, r)) assert.equal(R.gone[r.id], land(r) <= f.at ? 2 : undefined, `${why}: rock ${r.id} landed`); else if (land(r) <= f.at) assert.equal(R.gone[r.id], 1, `${why}: rock ${r.id} shot down`);
}
{ const plan = rocks(1), f = falls(plan, () => false); assert.deepEqual([f.at, f.k, f.hp], [71000, 0, [0, 2, 3]], 'left alone, Suzzallo falls 71 s in'); assert.deepEqual(falls(plan, r => !r.boss), { at: 158000, k: 0, hp: [0, 0, 0] }); }

// rocks: the same schedule for every seed, the same rocks for the same seed, every rock comes down on its landmark
{ const when = []; for (let i = 0; i < 5; i++) when.push([3000 + i * 5200, 15000, i % 2]); for (let i = 0; i < 7; i++) when.push([36000 + i * 5000, 15000, [2, 0, 2, 1, 0, 2, 1][i]]);
  for (let i = 0; i < 5; i++) { const k = [0, 2, 1, 2, 0][i]; when.push([78000 + i * 6500, 14000, k], [79200 + i * 6500, 14000, (k + 1) % 2]); } when.push([124000, 34000, 0]);
  const rad = [[5, 7], [5.5, 8], [6, 8], [5, 7]], sizes = new Set(), lo = Array(8).fill(Infinity), hi = Array(8).fill(-Infinity), grow = (i, v) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); };
  for (let seed = 0; seed < 2000; seed++) {
    const L = rocks(seed * 104729 + 3); assert.deepEqual(L, rocks(seed * 104729 + 3)); assert.deepEqual(L.map(r => [r.at, r.fly, r.k]), when); assert.deepEqual(L.map(r => r.id), L.map((_, i) => i)); assert.deepEqual(L.map(r => r.boss), when.map((_, i) => i === 22));
    for (const r of L) {
      const t = TARGETS[r.k], g = r.id < 5 ? 0 : r.id < 12 ? 1 : (r.id - 12) % 2 ? 3 : 2, [least, most] = r.boss ? [34, 34] : rad[g]; sizes.add(Math.floor(r.r)); assert.ok(r.r >= least && (r.r < most || r.r === most && r.boss), `size ${r.r}`); if (!r.boss) grow(g, r.r);
      assert.ok(Math.abs(r.to[0] - t.x) <= 13 && Math.abs(r.to[2] - t.z) <= 13 && r.to[1] === t.y, 'lands on its landmark'); assert.ok(r.from[1] >= 700 && r.from[1] < 950, 'from high up');
      const dx = r.from[0] - t.x, dz = r.from[2] - t.z, a = Math.atan2(dx, dz); grow(4, r.from[1]); grow(5, r.to[0] - t.x); grow(7, r.to[2] - t.z); grow(6, a); assert.ok(Math.abs(Math.hypot(dx, dz) - (r.boss ? 1700 : 1350)) < 1e-6, 'from far away'); assert.ok(a >= .445 - .45 && a <= .445 + .45, 'from the mountain ' + a);
      const out = [0, 0, 0]; assert.equal(rockAt(r, .3, out), out); assert.deepEqual(rockAt(r, 0), r.from); for (let i = 0; i < 3; i++) assert.ok(Math.abs(rockAt(r, 1)[i] - r.to[i]) < 1e-9);
      const mid = rockAt(r, .5); assert.ok(Math.abs(mid[1] - (r.from[1] + r.to[1]) / 2 - (r.boss ? 130 : 85)) < 1e-9, 'it arcs'); assert.ok(Math.abs(mid[0] - (r.from[0] + r.to[0]) / 2) < 1e-9);
    }
  }
  assert.deepEqual([...sizes].sort((a, b) => a - b), [5, 6, 7, 34]); assert.notDeepEqual(rocks(1), rocks(2));
  rad.forEach(([a, b], g) => assert.ok(lo[g] < a + .01 && hi[g] > b - .01, `sizes ${a} to ${b} all happen: ${lo[g]} to ${hi[g]}`)); assert.ok(lo[4] < 701 && hi[4] > 949, 'heights'); assert.ok(lo[5] < -12.9 && hi[5] > 12.9 && lo[7] < -12.9 && hi[7] > 12.9, 'anywhere on the landmark'); assert.ok(lo[6] < .445 - .449 && hi[6] > .445 + .449, 'directions');
  assert.deepEqual(rocks(0), rocks(1), 'seed 0 counts as 1'); assert.deepEqual(rocks(2 ** 32 + 5), rocks(5)); assert.deepEqual(rocks(-1), rocks(2 ** 32 - 1)); assert.deepEqual(rocks(5.7), rocks(5));
  assert.deepEqual([0, 1, 2, 3, 9, 10, MAX_TEAM].map(tough), [1, 1, 1.35, 1.7, 3.8, 3.8, 3.8], 'each player after the first adds 35%, up to nine'); }

// starting, joining and leaving: one mission of a kind at a time, one mission per player, MAX_TEAM at most, and the last one out ends it
{ const M = new Missions(), t = T0, G = [GUBBY.x, 40, GUBBY.z], S = [SCOPE.x, 60, SCOPE.z]; assert.equal(M.state(), M.m); for (const k of ['gubby', 'rainier', 'wsu']) assert.ok(KINDS.includes(k), k);
  assert.equal(op(M, 'a', 'gubby', { op: 'start' }, [GUBBY.x, 40, GUBBY.z + 14.01], t), false, 'too far from Gubby'); assert.equal(op(M, 'a', 'gubby', { op: 'start' }, null, t), false, 'nowhere');
  assert.equal(op(M, 'a', 'gubby', { op: 'join' }, G, t), false, 'nothing to join'); assert.equal(op(M, 'a', 'gubby', { op: 'leave' }, G, t), false); assert.equal(op(M, 'a', 'moon', { op: 'start', again: true }, G, t), false, 'no such mission');
  assert.ok(M.op('a', 'Ann', { k: 'gubby', op: 'start' }, [GUBBY.x, 40, GUBBY.z + 14], t)); const g = M.m.gubby; assert.equal(M.has('a'), 'gubby');
  assert.deepEqual({ ...g, seed: 0 }, { k: 'gubby', by: 'Ann', seed: 0, team: [{ id: 'a', name: 'Ann', c: 0 }], at: t, no: 1, phase: 'run', cups: 0, wells: WELLS.map(() => [TRAY, 0]) }); assert.ok(Number.isInteger(g.seed) && g.seed >= 0 && g.seed < 2 ** 31);
  assert.equal(op(M, 'b', 'gubby', { op: 'start', again: true }, G, t), false, 'one at a time'); assert.equal(op(M, 'a', 'rainier', { op: 'start', again: true }, S, t), false, 'one mission per player');
  assert.equal(op(M, 'a', 'gubby', { op: 'join' }, G, t), false, 'already in'); assert.equal(op(M, 'a', 'gubby', { op: 'dance' }, G, t), false, 'no such thing');
  for (let i = 1; i < MAX_TEAM; i++) assert.ok(M.op('p' + i, 'P' + i, { k: 'gubby', op: 'join' }, null, t + i), 'from anywhere'); assert.equal(g.team.length, MAX_TEAM); assert.deepEqual(g.team.at(-1), { id: 'p29', name: 'P29', c: 0 });
  assert.equal(op(M, 'z', 'gubby', { op: 'join' }, G, t), false, 'full'); assert.ok(op(M, 'p5', 'gubby', { op: 'leave' }, null, t)); assert.deepEqual(g.team.map(p => p.id), ['a', ...Array.from({ length: MAX_TEAM - 1 }, (_, i) => 'p' + (i + 1))].filter(id => id !== 'p5')); assert.ok(op(M, 'z', 'gubby', { op: 'join' }, G, t), 'room again'); assert.equal(M.has('p5'), null);
  assert.ok(op(M, 'b', 'rainier', { op: 'start', again: true }, home(M, 'rainier'), t), 'a second mission at the same time'); assert.equal(op(M, 'z', 'rainier', { op: 'join' }, null, t), false, 'z is with Gubby');
  assert.equal(M.drop('nobody', t), false); for (const p of [...g.team]) assert.ok(M.drop(p.id, t)); assert.equal(M.m.gubby, null, 'the last one out ends it'); assert.equal(M.m.rainier.team[0].id, 'b');
  assert.ok(op(M, 'a', 'gubby', { op: 'start', again: true }, home(M, 'gubby'), t)); assert.equal(M.m.gubby.no, 1, 'counting starts over once a mission is gone');
  assert.ok(op(M, 'b', 'rainier', { op: 'leave' }, null, t)); assert.equal(M.m.rainier, null, 'also in the opening'); assert.equal(op(M, 'b', 'rainier', { op: 'leave' }, null, t), false); }

// Gubby's rules: a fountain in reach and room on the tray; TRAY cups, then dry for DRY_MS from the cup that emptied it; spill 1 to TRAY; give within REACH + 1; 20 cups win and more are lost; a finished run can be started over by someone else
{ const M = new Missions(), t = T0, G = [GUBBY.x, 40, GUBBY.z + REACH + 1], w = WELLS[2], W = [w.x, 40, w.z + REACH], f = (id, now, i = 2, pos = W) => op(M, id, 'gubby', { op: 'fill', i }, pos, now);
  const give = (id, now, pos = G) => op(M, id, 'gubby', { op: 'give' }, pos, now), spill = (id, n) => op(M, id, 'gubby', { op: 'spill', n }, W, t);
  assert.ok(op(M, 'a', 'gubby', { op: 'start' }, [GUBBY.x, 40, GUBBY.z], t)); assert.ok(op(M, 'b', 'gubby', { op: 'join' }, null, t)); const g = M.m.gubby, c = () => g.team.map(p => p.c);
  for (const i of [-1, 5, null, 1.5, 'x']) assert.equal(f('a', t, i), false, 'no fountain ' + i); assert.equal(f('a', t, 1), false, 'fountain 1 is not here'); assert.equal(f('a', t, 2, [w.x, 40, w.z + REACH + .01]), false, 'just out of reach'); assert.equal(f('a', t, 2, null), false);
  assert.equal(give('a', t), false, 'nothing to give'); assert.equal(spill('a', 1), false, 'nothing to spill'); assert.deepEqual(g.wells, WELLS.map(() => [TRAY, 0]));
  for (let i = 0; i < 3; i++) assert.ok(f('a', t + i * 750)); assert.deepEqual(g.wells[2], [1, 0]); assert.ok(f('b', t + 2250)); assert.deepEqual(g.wells[2], [0, t + 2250 + DRY_MS], 'dry from the cup that emptied it'); assert.deepEqual(c(), [3, 1]);
  const back = t + 2250 + DRY_MS; assert.equal(f('a', back - 1), false, 'still dry'); assert.ok(f('a', back), 'runs again'); assert.deepEqual(g.wells[2], [TRAY - 1, back]);
  assert.equal(f('a', back), false, 'the tray is full'); assert.deepEqual([c(), g.wells[2]], [[TRAY, 1], [TRAY - 1, back]], 'and the fountain keeps its cup');
  for (const [n, left] of [[0, 3], [2.9, 1], [-4, 0]]) { assert.ok(spill('a', n)); assert.equal(g.team[0].c, left, 'spill ' + n); }
  assert.ok(f('a', back)); assert.ok(f('a', back)); assert.ok(spill('a', 99)); assert.equal(g.team[0].c, 0, 'spilling more than the tray holds empties it');
  assert.equal(give('b', t, [GUBBY.x, 40, GUBBY.z + REACH + 1.01]), false, 'too far'); assert.ok(give('b', t)); assert.deepEqual([g.cups, c(), g.phase], [1, [0, 0], 'run']); assert.equal(give('b', t), false, 'empty tray');
  g.cups = 17; // skipping ahead: a brings a full tray from fountain 0, b carries two from fountain 4
  for (let i = 0; i < TRAY; i++) assert.ok(f('a', t, 0, [WELLS[0].x, 40, WELLS[0].z])); for (let i = 0; i < 2; i++) assert.ok(f('b', t, 4, [WELLS[4].x, 40, WELLS[4].z]));
  assert.ok(give('a', t + 5)); assert.deepEqual([g.cups, c(), g.phase, g.at], [CUPS, [0, 2], 'win', t + 5], 'one cup too many is lost');
  assert.equal(f('b', t + 6, 4, [WELLS[4].x, 40, WELLS[4].z]), false, 'no filling after the win'); assert.equal(spill('b', 1), false, 'or spilling'); assert.equal(give('b', t + 6), false, 'or giving'); assert.deepEqual(c(), [0, 2]);
  assert.equal(op(M, 'a', 'gubby', { op: 'start', again: true }, home(M, 'gubby'), t + 6), false, 'a is still in it'); assert.ok(op(M, 'c', 'gubby', { op: 'start', again: true }, home(M, 'gubby'), t + 6), 'someone else starts over in the win scene');
  assert.deepEqual([M.m.gubby.no, M.m.gubby.by, M.m.gubby.team.length, M.m.gubby.cups], [2, 'c', 1, 0]); assert.equal(M.has('a'), null); }

/** A Rainier with n players that is running: z(id, r, ms, now) zaps rock r from 100 m above where it is. */
function rain(n, t = T0) {
  const M = new Missions(); assert.ok(op(M, 'a', 'rainier', { op: 'start' }, [SCOPE.x, 60, SCOPE.z - 14], t)); for (let i = 1; i < n; i++) assert.ok(op(M, 'p' + i, 'rainier', { op: 'join' }, null, t)); const R = M.m.rainier;
  assert.deepEqual({ ...R, seed: 0 }, { k: 'rainier', by: 'a', seed: 0, team: R.team, at: t, no: 1, phase: 'intro', runAt: t + INTRO_MS, hp: [LIVES, LIVES, LIVES], gone: {}, left: {} });
  assert.equal(op(M, 'a', 'rainier', { op: 'zap', r: 0, ms: 100 }, [0, 0, 0], t + INTRO_MS - 1), false, 'not in the opening'); assert.equal(M.tick(t + INTRO_MS - 1), false); assert.ok(M.tick(t + INTRO_MS)); assert.equal(R.phase, 'run');
  const above = (r, now) => { const p = rockAt(M.plan[r], (now - R.runAt - M.plan[r].at) / M.plan[r].fly); return [p[0], p[1] + 100, p[2]]; };
  return { M, R, above, z: (id, r, ms, now, pos) => op(M, id, 'rainier', { op: 'zap', r, ms }, pos === undefined ? M.plan[r] && above(r, Math.min(Math.max(now, R.runAt + M.plan[r].at), R.runAt + land(M.plan[r]))) : pos, now) };
}

// Rainier's beam: a rock in the air within RANGE + 180, NEED ms times tough(team) to break, and nobody can report more beam time than has passed (250 ms to start, 600 ms after a gap)
{ const { M, R, z } = rain(1), r = M.plan[0], t0 = R.runAt + r.at;
  assert.equal(z('a', 0, 100, t0 - 1), false, 'not in the air yet'); assert.equal(z('a', 0, 100, t0 + r.fly), false, 'landed'); assert.equal(z('zz', 0, 100, t0), false, 'not in the team');
  for (const [k, ms] of [[-1, 100], [M.plan.length, 100], [1.5, 100], [0, 0], [0, -5], [0, NaN], [0, 'lots'], [0, undefined]]) assert.equal(z('a', k, ms, t0), false, `rock ${k}, ${ms} ms`); assert.equal(z('a', 0, 100, t0, null), false, 'from nowhere');
  assert.deepEqual([R.left, M.dirty], [{}, false]); assert.equal(op(M, 'a', 'rainier', { op: 'fill', i: 0 }, [WELLS[0].x, 40, WELLS[0].z], t0), false, 'no cups here');
  assert.equal(z('a', 0, 1000, t0), false); assert.equal(R.left[0], .75, 'at most 250 ms at first'); assert.ok(M.dirty, 'damage is sent with the next tick');
  assert.ok(M.tick(t0)); assert.equal(M.dirty, false); assert.equal(z('a', 0, 1000, t0), false); assert.deepEqual([R.left[0], M.dirty], [.75, false], 'no time has passed: nothing to send'); assert.equal(z('a', 0, 1000, t0 + 1000), false); assert.equal(R.left[0], .15, 'at most 600 ms after a gap');
  assert.equal(z('a', 0, 50, t0 + 1100), false); assert.equal(R.left[0], .1, 'what was asked when less'); assert.equal(z('a', 0, 100, t0 + 1100), false); assert.equal(R.left[0], .05, 'only what has passed');
  const pos = rockAt(M.plan[2], 0); assert.equal(op(M, 'a', 'rainier', { op: 'up', r: 2, ms: 100 }, pos, R.runAt + M.plan[2].at), false, 'only a zap damages'); assert.equal(2 in R.left, false);
  assert.ok(z('a', 0, 100, t0 + 1200), 'broken'); assert.deepEqual([R.gone[0], R.team[0].c, 0 in R.left, R.phase], [1, 1, false, 'run']); assert.equal(z('a', 0, 100, t0 + 1300), false, 'already down'); assert.equal(z('a', 2, 1, R.runAt + M.plan[2].at), false); assert.equal(R.left[2], .999, 'a single millisecond counts');
  const q = M.plan[1], tq = R.runAt + q.at + q.fly / 2, p = rockAt(q, .5), edge = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].map(o => p.map((v, i) => v + o[i] * (RANGE + 180))).find(e => Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]) === RANGE + 180);
  assert.ok(edge, 'a spot exactly in range'); assert.equal(z('a', 1, 100, tq, [p[0], p[1] + RANGE + 180.01, p[2]]), false, 'out of range'); assert.equal(z('a', 1, 100, tq, edge), false); assert.equal(R.left[1], .9, 'in range');
  M.tick(R.runAt + land(q)); assert.deepEqual([R.gone[1], 1 in R.left, R.hp], [2, false, [LIVES, LIVES - 1, LIVES]], 'it landed on the Quad'); assert.equal(z('a', 1, 100, R.runAt + land(q) + 1000), false); }
{ const { M, R, z } = rain(2), t0 = R.runAt + M.plan[0].at; // two players: 1350 ms, each with their own clock, and the rock counts for whoever breaks it
  for (let i = 0; i < 6; i++) { assert.equal(z('a', 0, 100, t0 + i * 100), false); assert.equal(z('p1', 0, 100, t0 + i * 100), false); } assert.equal(z('a', 0, 100, t0 + 600), false); assert.equal(R.left[0], .038, '1300 ms is not enough');
  assert.ok(z('p1', 0, 100, t0 + 600), '1400 ms is'); assert.deepEqual(R.team.map(p => p.c), [0, 1]); assert.ok(op(M, 'p1', 'rainier', { op: 'leave' }, null, t0 + 700));
  const r = M.plan[2], t2 = R.runAt + r.at; for (let i = 0; i < 9; i++) assert.equal(z('a', 2, 100, t2 + i * 100), false); assert.ok(z('a', 2, 100, t2 + 900), 'alone again: 1000 ms'); }
{ const { M, R, z } = rain(1), t0 = R.runAt + M.plan[0].at; // the damage is sent at most every 250 ms
  assert.equal(z('a', 0, 100, t0), false); assert.ok(M.tick(t0)); assert.equal(M.tick(t0), false, 'sent'); assert.equal(z('a', 0, 100, t0 + 100), false); assert.equal(M.tick(t0 + 250), false); assert.ok(M.tick(t0 + 251)); assert.equal(M.tick(t0 + 600), false); }
{ const { M, R } = rain(1); assert.ok(M.tick(R.runAt + 400000)); const k0 = M.plan.filter(r => r.k === 0)[LIVES - 1]; // everything lands at once: the eruption ends with the fifth hit on Suzzallo and the rest stay in the air
  assert.deepEqual([R.phase, R.hit, R.at, R.hp], ['lose', 0, R.runAt + 400000, [0, 2, 3]]); assert.deepEqual(Object.keys(R.gone).map(Number), M.plan.filter(r => r.id <= k0.id).map(r => r.id));
  assert.equal(op(M, 'zz', 'rainier', { op: 'join' }, null, R.at), false, 'nobody joins a lost cause'); assert.equal(op(M, 'a', 'rainier', { op: 'skip' }, null, R.at), false, 'losing is not a scene');
  assert.ok(op(M, 'b', 'rainier', { op: 'start', again: true }, home(M, 'rainier'), R.at + 1)); assert.equal(M.m.rainier.no, 2, 'someone else can start over meanwhile'); assert.deepEqual(M.plan, rocks(M.m.rainier.seed)); assert.equal(M.m.rainier.phase, 'intro'); }
{ const { M, R } = rain(1); for (const r of M.plan) R.gone[r.id] = 1; assert.ok(M.tick(R.runAt + 5)); assert.deepEqual([R.phase, R.at], ['win', R.runAt + 5]); // all down: won at the next tick, then OUTRO_MS
  assert.equal(M.tick(R.at + OUTRO_MS), false); assert.ok(M.tick(R.at + OUTRO_MS + 1)); assert.equal(M.m.rainier, null); }

// skipping scenes: only the opening and the win scene, and someone who leaves no longer counts, so their leaving can end a scene
{ assert.deepEqual([SCENE.gubby, SCENE.rainier, SCENE.wsu], [['win'], ['intro', 'win'], ['abduct', 'brief', 'win']]);
  const M = new Missions(), t = T0, s = id => op(M, id, 'rainier', { op: 'skip' }, null, t + 100); assert.ok(op(M, 'a', 'rainier', { op: 'start', again: true }, home(M, 'rainier'), t)); for (const id of ['b', 'c', 'd']) op(M, id, 'rainier', { op: 'join' }, null, t);
  assert.ok(s('a')); assert.equal(s('a'), false, 'one vote each'); assert.ok(s('b')); assert.equal(M.m.rainier.phase, 'intro', `${votes(4)} of 4 needed`); assert.ok(op(M, 'c', 'rainier', { op: 'leave' }, null, t + 200));
  assert.deepEqual([M.m.rainier.phase, M.m.rainier.runAt], ['run', t + 200], 'two of three is enough: the rocks start now'); assert.ok(M.m.rainier.team.every(p => !p.skip), 'the votes start over'); assert.equal(s('d'), false, 'the run is not a scene');
  const N = new Missions(); assert.ok(op(N, 'a', 'gubby', { op: 'start', again: true }, home(N, 'gubby'), t)); op(N, 'b', 'gubby', { op: 'join' }, null, t); op(N, 'c', 'gubby', { op: 'join' }, null, t); N.m.gubby.phase = 'win'; N.m.gubby.at = t;
  assert.ok(op(N, 'a', 'gubby', { op: 'skip' }, null, t)); assert.ok(N.drop('b', t)); assert.equal(N.m.gubby.phase, 'win', '1 of 2'); assert.ok(N.drop('c', t)); assert.equal(N.m.gubby, null, '1 of 1: over');
  assert.ok(op(N, 'a', 'gubby', { op: 'start', again: true }, home(N, 'gubby'), t)); N.m.gubby.phase = 'win'; N.m.gubby.at = t; assert.ok(N.drop('a', t)); assert.deepEqual([N.m.gubby?.phase, N.m.gubby?.team], ['win', []], 'the win scene plays on when the last one leaves');
  assert.ok(N.tick(t + OUTRO_MS + 4001)); assert.equal(N.m.gubby, null);
  assert.ok(op(N, 'a', 'rainier', { op: 'start', again: true }, home(N, 'rainier'), t)); N.m.rainier.phase = 'win'; N.m.rainier.at = t; assert.ok(N.drop('a', t)); assert.equal(N.m.rainier?.phase, 'win', 'Rainier too'); assert.ok(N.tick(t + OUTRO_MS + 1)); assert.equal(N.m.rainier, null);
  assert.ok(op(N, 'a', 'rainier', { op: 'start', again: true }, home(N, 'rainier'), t)); N.m.rainier.phase = 'win'; assert.ok(op(N, 'a', 'rainier', { op: 'skip' }, null, t)); assert.equal(N.m.rainier, null, 'skipping the win scene ends it');
  assert.ok(op(N, 'a', 'rainier', { op: 'start', again: true }, home(N, 'rainier'), t)); N.m.rainier.phase = 'lose'; N.m.rainier.at = t; assert.ok(N.drop('a', t)); assert.equal(N.m.rainier, null, 'a lost one ends with the last player'); }

// Bring Back Husk goes through the same calls (its rules are in wsu.mjs): seeds differ, a newcomer gets a fresh suit, the scenes changing reach the campus, a ship hit but not down is sent with the next tick, and the paint moves to another wall
{ const M = new Missions(), w = WALLS[M.m.wall]; let t = T0, ch = false; assert.ok(op(M, 'a', 'wsu', { op: 'start' }, [w.x, 30, w.z], t)); assert.ok(op(M, 'b', 'wsu', { op: 'join' }, null, t));
  assert.deepEqual(M.m.wsu.team.map(p => [p.id, p.hp, p.down]), [['a', HP, 0], ['b', HP, 0]], 'everyone gets a suit');
  for (let i = 0; i < 9000 && M.m.wsu.phase !== 'drop'; i++) { t += 100; ch = M.tick(t); } assert.equal(M.m.wsu.phase, 'drop'); assert.ok(ch, 'the campus hears when a scene ends');
  for (let i = 0; i < 600 && !M.dirty; i++) { t += 100; M.tick(t); const s = M.m.wsu, at = (t - s.runAt) / 1000; for (const id of shipsIn('drop', at + .3, s.husk)) { const p = shipAt(s.seed, id, 'drop', at, s.husk, t); if (p) assert.equal(op(M, 'a', 'wsu', { op: 'zap', r: id, ms: 1 }, p, t), false); } }
  assert.ok(M.dirty, 'a ship was hit'); assert.ok(M.tick(t), 'and that is sent with the next tick'); assert.equal(M.dirty, false);
  const seeds = new Set(), first = new Set(), next = WALLS.map(() => new Set()); for (let i = 0; i < 400; i++) { const N = new Missions(); first.add(N.m.wall); assert.ok(op(N, 'a', 'gubby', { op: 'start', again: true }, home(N, 'gubby'), t)); seeds.add(N.m.gubby.seed); }
  assert.ok(seeds.size > 390, 'every start has its own seed'); assert.deepEqual([...first].sort(), WALLS.map((_, i) => i), 'the paint starts on any wall');
  const P = new Missions(); for (let i = 0; i < 2000; i++) { const was = P.m.wall; assert.ok(op(P, 'c', 'wsu', { op: 'start', again: true }, home(P, 'wsu'), t)); assert.ok(op(P, 'c', 'wsu', { op: 'leave' }, null, t)); assert.equal(P.m.wsu, null); next[was].add(P.m.wall); }
  next.forEach((s, w) => assert.deepEqual([...s].sort(), WALLS.map((_, i) => i).filter(i => i !== w), 'from wall ' + w + ' to any other')); }

// what the server keeps of a message: whole numbers below 60000 for fountains and rocks, any finite number below 60000 for amounts, true or false for again
{ assert.deepEqual(cleanMission({ k: 'gubby', op: 'fill', i: 2.7, n: 2.5, r: -2.5, ms: 59999.5, again: true, x: 1 }), { k: 'gubby', op: 'fill', i: 2, n: 2.5, r: -2, ms: 59999.5, again: true });
  assert.deepEqual(cleanMission({}), { k: undefined, op: undefined, i: -1, n: 1, r: -1, ms: 0, again: false });
  for (const v of ['2', 60000, -60000, NaN, Infinity, null, [1], true]) assert.deepEqual(cleanMission({ k: 'rainier', op: 'zap', i: v, n: v, r: v, ms: v, again: 'true' }), { k: 'rainier', op: 'zap', i: -1, n: 1, r: -1, ms: 0, again: false }, String(v));
  assert.deepEqual(cleanMission({ i: 59999.9, r: -59998.9 }), { k: undefined, op: undefined, i: 59999, n: 1, r: -59998, ms: 0, again: false });
  const b = [1.5, -2, 59999]; assert.equal(cleanBeam(b), b); assert.equal(cleanBeam(null), null);
  for (const v of [undefined, [1, 2], [1, 2, 3, 4], [1, 2, '3'], [1, 2, NaN], [0, 0, 60000], { 0: 1, 1: 2, 2: 3, length: 3 }, 'abc', 5]) assert.equal(cleanBeam(v), undefined, JSON.stringify(v)); }
console.log('missions: Gubby and Rainier played through with 1 to 30 players');
