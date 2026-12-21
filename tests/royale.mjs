// UW Royale played through the same calls the game makes: every seed gives a hunt that can be finished, matches move through their phases on the clock, and only a player who solved all three stones and stands at the vault with the right code wins.
import assert from 'node:assert/strict';
import { Royale, plan, busAt, rng, bearing, caesar, feet, lightsPress, slideMoves, SITES, ANCHORS, VAULTS, COLORS, PUZZLES, SABS, BOXES, BOX_MS, LOBBY_MS, MAX_MS, SHOW_MS, BUS_SPEED, BUS_Y, BUS_HALF, VAULT_REACH } from '../server/royale.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The presses that turn every light off (Gaussian elimination over two values), or null when there are none. */
function lightsOff(b) {
  const rows = b.map((v, j) => { let m = 0; for (let i = 0; i < 16; i++) if (lightsPress(Array(16).fill(0), i)[j]) m |= 1 << i; return [m, v]; }), x = Array(16).fill(0); let r = 0; const piv = [];
  for (let c = 0; c < 16 && r < 16; c++) { const k = rows.findIndex((q, i) => i >= r && q[0] >> c & 1); if (k < 0) continue; [rows[r], rows[k]] = [rows[k], rows[r]]; for (let i = 0; i < 16; i++) if (i !== r && rows[i][0] >> c & 1) rows[i] = [rows[i][0] ^ rows[r][0], rows[i][1] ^ rows[r][1]]; piv.push(c); r++; }
  if (rows.slice(r).some(q => q[1])) return null; piv.forEach((c, i) => { x[c] = rows[i][1]; }); return x.flatMap((v, i) => v ? [i] : []);
}
/** Fewest slides from b to the solved board, by searching every reachable board. */
function slideOff(b) { const goal = '123456780', seen = new Map([[b.join(''), 0]]), q = [b.join('')]; for (let h = 0; h < q.length; h++) { const s = q[h], d = seen.get(s); if (s === goal) return d; const a = [...s].map(Number), g = a.indexOf(0); for (const m of slideMoves(a)) { const n = [...a]; n[g] = n[m]; n[m] = 0; const k = n.join(''); if (!seen.has(k)) { seen.set(k, d + 1); q.push(k); } } } return -1; }

// every seed: three different stones, a cipher that decodes, a compass clue that is true, a vault away from the stones, puzzles that can be solved, and tiles that do not start solved
// (Lights Out can start with every light off: about 1 seed in 4400, the first is 5942, so this range stops before it)
const used = new Set(), vaults = new Set(), shifts = new Set(), orders = new Set(), boards = new Set(), digits = new Set(), turns = new Set(), simon = new Set(), boxSeeds = new Set(), ways = new Set(), mids = [];
for (let seed = 1; seed <= 3000; seed++) {
  const p = plan(seed), [a, b, c] = p.stones; assert.deepEqual(plan(seed), p, 'the same seed, the same match'); assert.equal(p.seed, seed);
  assert.equal(new Set(p.stones.map(s => s.id)).size, 3); p.stones.forEach((s, i) => { const site = SITES.find(q => q.id === s.id); assert.deepEqual(s, { ...site, puzzle: s.puzzle, color: COLORS[i], digit: p.code[i] }); used.add(s.id); });
  assert.deepEqual([...p.stones.map(s => s.puzzle)].sort(), [...PUZZLES].sort(), 'each puzzle once'); orders.add(p.stones.map(s => s.puzzle).join()); p.code.forEach(d => digits.add(d)); assert.ok(p.code.length === 3 && p.code.every(d => Number.isInteger(d) && d >= 1 && d <= 9), 'a code of three digits');
  assert.deepEqual(p.clues.map(q => q.kind), ['riddle', 'cipher', 'compass', 'map']); assert.equal(p.clues[0].text, a.riddle);
  const ci = p.clues[1]; assert.ok(ci.shift >= 2 && ci.shift <= 5); shifts.add(ci.shift); assert.equal(caesar(ci.code, -ci.shift), b.word, 'the cipher decodes'); assert.ok(ci.text.includes(ci.code) && ci.text.includes(`moved ${ci.shift} steps`));
  const an = ANCHORS.find(q => p.clues[2].text.startsWith(`Stand at ${q.n}.`)), d = far(an, c); assert.ok(d > 70 && d < 300, 'the landmark is a walk from the third stone'); assert.equal(p.clues[2].text, `Stand at ${an.n}. The next stone is about ${feet(d)} ft to the ${bearing(an.x, an.z, c.x, c.z)}.`);
  assert.ok(p.clues[3].text.endsWith(`Dial order: ${COLORS.map(q => q.n).join(', ')}.`)); assert.ok(VAULTS.includes(p.vault)); vaults.add(p.vault.n); assert.ok(p.stones.every(s => far(s, p.vault) > 60), 'the vault is away from the stones');
  assert.ok(p.lights.length === 16 && p.lights.every(v => v === 0 || v === 1)); const off = lightsOff(p.lights), L = [...p.lights]; assert.ok(off, 'the lights can be turned off'); for (const i of off) lightsPress(L, i); assert.ok(L.every(v => !v));
  assert.deepEqual([...p.slide].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]); assert.notDeepEqual(p.slide, [1, 2, 3, 4, 5, 6, 7, 8, 0], 'the tiles start mixed up'); const t = p.slide.filter(v => v); let inv = 0; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (t[i] > t[j]) inv++; assert.equal(inv % 2, 0, 'the tiles can be put back'); boards.add(p.slide.join(''));
  assert.ok(p.simon.length === 6 && p.simon.every(v => [0, 1, 2, 3].includes(v)) && [0, 1, 2, 3].includes(p.turn)); assert.ok(Number.isInteger(p.boxSeed) && p.boxSeed >= 0 && p.boxSeed < 1e9); turns.add(p.turn); p.simon.forEach(v => simon.add(v)); boxSeeds.add(p.boxSeed);
  const B = p.bus, mid = { x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2 }; assert.ok(Math.abs(Math.hypot(B.x1 - B.x0, B.z1 - B.z0) - 2 * BUS_HALF) < 1e-6 && B.y === BUS_Y && Math.abs(B.ms - 2 * BUS_HALF / BUS_SPEED * 1000) < 1e-6); assert.ok(mid.x >= -200 && mid.x <= -60 && mid.z >= 100 && mid.z <= 360, 'the bus flies over the middle of campus'); mids.push(mid); ways.add(Math.floor((Math.atan2(B.x1 - B.x0, B.z1 - B.z0) + Math.PI) / (Math.PI / 2)));
}
assert.equal(used.size, SITES.length, 'every stone place comes up'); assert.equal(orders.size, 6, 'the puzzles come in every order'); assert.deepEqual([[...digits].sort(), [...turns].sort(), [...simon].sort()], [[1, 2, 3, 4, 5, 6, 7, 8, 9], [0, 1, 2, 3], [0, 1, 2, 3]]); assert.ok(boxSeeds.size > 2990 && boards.size > 2000, 'the boxes and the tiles differ from match to match');
assert.equal(ways.size, 4, 'the bus comes from every direction'); for (const k of ['x', 'z']) { const v = mids.map(m => m[k]); assert.ok(Math.max(...v) - Math.min(...v) > (k === 'x' ? 120 : 240), 'and over different parts of campus'); } assert.equal(vaults.size, VAULTS.length, 'every vault comes up'); assert.deepEqual([...shifts].sort(), [2, 3, 4, 5]);
for (const seed of [1, 2, 3]) { const n = slideOff(plan(seed).slide); assert.ok(n > 0 && n <= 31, 'a real search finds the way back: ' + n); }
for (const seed of [146387, 477163]) assert.notDeepEqual(plan(seed).slide, [1, 2, 3, 4, 5, 6, 7, 8, 0], `seed ${seed} scrambles the tiles back into place after 70 moves, so it keeps going`);
assert.notDeepEqual(plan(1).stones, plan(2).stones);

// the pieces a plan is made of
{ const r = rng(42), s = rng(42), v = Array.from({ length: 1000 }, r); assert.deepEqual(Array.from({ length: 1000 }, s), v); assert.ok(v.every(x => x >= 0 && x < 1)); assert.ok(Math.abs(v.reduce((a, b) => a + b) / 1000 - .5) < .05); assert.notEqual(rng(43)(), rng(42)()); assert.equal(rng(-1)(), rng(2 ** 32 - 1)()); }
assert.deepEqual([[0, -10], [10, -10], [10, 0], [10, 10], [0, 10], [-10, 10], [-10, 0], [-10, -10], [1, -10], [-1, -10]].map(([x, z]) => bearing(5, 5, 5 + x, 5 + z)), ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'north'], 'north is -z');
assert.equal(caesar('ABC', 3), 'DEF'); assert.equal(caesar('XYZ', 3), 'ABC'); assert.equal(caesar('ABC', -3), 'XYZ'); for (const s of SITES) { assert.match(s.word, /^[A-Z]+$/); assert.equal(caesar(caesar(s.word, 5), -5), s.word); }
assert.deepEqual([0, 7, 8, 100, 1000].map(feet), [0, 0, 50, 350, 3300]);
{ const n = i => lightsPress(Array(16).fill(0), i).filter(v => v).length; assert.deepEqual([0, 3, 12, 15, 1, 4, 5, 10].map(n), [3, 3, 3, 3, 4, 4, 5, 5], 'a press flips a cell and its neighbours'); assert.deepEqual(lightsPress(Array(16).fill(0), 5).flatMap((v, i) => v ? [i] : []), [1, 4, 5, 6, 9]); const b = plan(9).lights, c = [...b]; lightsPress(lightsPress(c, 7), 7); assert.deepEqual(c, b, 'pressing twice undoes it'); }
assert.deepEqual([0, 1, 4, 8].map(g => { const b = [1, 2, 3, 4, 5, 6, 7, 8]; b.splice(g, 0, 0); return slideMoves(b).sort((x, y) => x - y); }), [[1, 3], [0, 2, 4], [1, 3, 5, 7], [5, 7]], 'tiles next to the gap');
{ const p = plan(5), B = p.bus, s = busAt(p, -100), e = busAt(p, B.ms + 100), m = busAt(p, B.ms / 2); assert.deepEqual([s.k, s.x, s.z, s.y], [0, B.x0, B.z0, BUS_Y]); assert.deepEqual([e.k, e.x, e.z], [1, B.x1, B.z1]); assert.ok(Math.abs(m.k - .5) < 1e-9 && Math.abs(m.x - (B.x0 + B.x1) / 2) < 1e-9 && Math.abs(m.z - (B.z0 + B.z1) / 2) < 1e-9); assert.ok(Math.abs(Math.sin(m.yaw) * 2 * BUS_HALF - (B.x1 - B.x0)) < 1e-6 && Math.abs(Math.cos(m.yaw) * 2 * BUS_HALF - (B.z1 - B.z0)) < 1e-6, 'the bus faces the way it flies'); }

/** One match on a campus, ticked 12 times a second, until the next one starts. Player i solves a stone every secs[i] seconds after the bus drops everyone, walks into a mischief box now and then and plays what it holds at somebody;
 * whoever solves all three walks to the vault for 30 s and enters the code. o.leave: when a player goes home, in ms after the start. */
function match(secs, seed, o = {}) {
  const rnd = seeded(seed), R = new Royale({ min: 2, lobbyMs: 3000 }), ids = secs.map((_, i) => 'p' + i), seen = [], gone = new Set(), P = ids.map((id, i) => ({ id, secs: secs[i], at: 0 })); let now = 0, winner = null; R.reset(seed);
  for (let k = 0; k < 40 * 60 * 12; k++) {
    now = Math.floor(k * 1000 / 12); R.tick(now, ids.filter(id => !gone.has(id))); if (R.phase !== seen.at(-1)?.[0]) seen.push([R.phase, now]); if (R.phase === 'over') winner ??= R.winner; if (seen.length > 3) break; if (R.phase !== 'run') continue; const t = now - R.at;
    for (const p of P) {
      if (gone.has(p.id)) continue; if (t >= (o.leave?.[p.id] ?? Infinity)) { gone.add(p.id); continue; } const me = R.players.get(p.id); assert.ok(me.in);
      if (me.step < 3 && t >= 20000 + (me.step + 1) * p.secs * 1000) assert.ok(R.step(p.id, me.step + 1), 'solves the next stone');
      if (rnd() < .002) { const i = Math.floor(rnd() * BOXES), free = !R.taken.has(i) && me.inv.length < 2, k = R.box(p.id, i, now, rnd()); assert.equal(!!k && SABS.includes(k), free, 'a free box gives a prank to a player with room for it'); }
      if (me.inv.length && rnd() < .01) assert.ok(R.use(p.id, me.inv[0]));
      if (me.step === 3 && !p.at) p.at = now + 30000; if (p.at && now >= p.at) { const v = R.plan.vault; assert.ok(R.claim(p.id, R.plan.code, v.x + 3, v.z - 3, now), p.id + ' opens the vault'); p.won = now - R.at; }
    }
  }
  return { R, seen, P, winner };
}
// alone is not a match; with friends, the fastest solver wins, the results show, and the next match starts at once with everybody who stayed
{ const R = new Royale({ min: 2, lobbyMs: 3000 }); assert.ok(R.tick(0, ['a'])); assert.equal(R.tick(60000, ['a']), false); assert.equal(R.phase, 'wait', 'one player waits for a second');
  for (const n of [2, 5, 31]) for (let k = 1; k <= 3; k++) {
    const secs = Array.from({ length: n }, (_, i) => 40 + ((i * 7 + k * 13) % 31) * 4), { R: M, seen, P, winner } = match(secs, k * 7919 + n), [best, next] = [...P].sort((a, b) => a.secs - b.secs);
    assert.deepEqual(seen.map(s => s[0]), ['lobby', 'run', 'over', 'lobby'], 'phases ' + seen.map(s => s[0])); const [l, r, o, l2] = seen.map(s => s[1]); assert.equal(r - l, 3000, 'the countdown'); assert.ok(o - r - best.won < 84 && l2 - r - best.won >= SHOW_MS && l2 - r - best.won < SHOW_MS + 84, 'results show for SHOW_MS after the vault opens');
    assert.deepEqual(winner, { id: best.id, ms: best.won }, 'the fastest wins'); assert.equal(P.filter(p => p.won).length, 1, 'and nobody after'); assert.deepEqual([M.winner, M.players.size, [...M.players.values()].every(p => p.in && !p.step && !p.inv.length)], [null, n, true], 'a fresh start for everybody');
    if (n > 2) { const { winner: w } = match(secs, k * 7919 + n, { leave: { [best.id]: 30000 } }); assert.equal(w.id, next.id, 'the fastest went home: the next fastest wins'); }
  }
  // nobody solves anything: time runs out, and there is no winner
  const { seen, winner } = match([1e9, 1e9], 3); assert.equal(seen[2][1] - seen[1][1], MAX_MS); assert.equal(winner, null); assert.equal(seen[3][1] - seen[2][1], SHOW_MS, 'the results still show'); }
// players leave in the middle: the match goes on while somebody is still in it; somebody who arrives late watches, then plays the next one
{ const R = new Royale({ min: 2, lobbyMs: 3000 }); R.reset(11); R.tick(0, ['a', 'b']); R.tick(3000, ['a', 'b']); assert.equal(R.phase, 'run'); assert.ok(R.tick(3100, ['a', 'b', 'c'])); assert.deepEqual(R.state().players.map(p => [p.id, p.in]), [['a', true], ['b', true], ['c', false]], 'c watches');
  for (const n of [1, 2, 3]) R.step('a', n); assert.equal(R.step('c', 1), false, 'a watcher cannot play'); assert.equal(R.box('c', 0, 3200, 0), null); const v = R.plan.vault; assert.equal(R.claim('c', R.plan.code, v.x, v.z, 3200), false);
  assert.ok(R.tick(3300, ['b', 'c'])); assert.equal(R.phase, 'run', 'b is still in it'); assert.equal(R.players.has('a'), false); const seed = R.seed;
  assert.ok(R.tick(3400, ['c'])); assert.deepEqual([R.phase, R.winner, R.state().players], ['wait', null, [{ id: 'c', in: true, step: 0, inv: [] }]], 'the last player in it left: a new match, and c plays'); assert.notEqual(R.seed, seed, 'with a new seed');
  R.tick(3500, ['c', 'd']); assert.equal(R.phase, 'lobby'); assert.ok(R.tick(3600, ['c'])); assert.equal(R.phase, 'wait', 'too few again'); R.tick(3700, ['c', 'd', 'e']); assert.equal(R.until, 3700 + 3000, 'the countdown starts over');
  assert.ok(R.tick(3800, ['c', 'd']), 'e went home'); assert.equal(R.phase, 'lobby'); R.tick(6700, ['c', 'd']); assert.equal(R.phase, 'run'); assert.ok(R.tick(6800, [])); assert.deepEqual([R.phase, R.players.size], ['wait', 0], 'everybody went home'); }

{ const R = new Royale(), st = R.state(); const seeds = [st.seed, ...Array.from({ length: 20 }, () => new Royale().seed)]; assert.ok(seeds.every(s => Number.isInteger(s) && s >= 0 && s < 2 ** 31), seeds.join()); assert.ok(new Set(seeds).size > 15, 'each match a new seed'); assert.deepEqual({ ...st, seed: 0 }, { phase: 'wait', seed: 0, at: 0, until: 0, winner: null, taken: [], players: [] }); R.reset(11); assert.deepEqual([R.seed, R.plan], [11, plan(11)]); }
// the rules: stones in order, the vault, mischief boxes and pranks
{ const R = new Royale({ min: 2, lobbyMs: LOBBY_MS }); assert.deepEqual([R.lobbyMs, new Royale().lobbyMs, new Royale().min], [LOBBY_MS, LOBBY_MS, 2]); R.reset(77); assert.equal(R.step('a', 1), false, 'nothing before the match'); R.tick(0, ['a', 'b']); assert.deepEqual([R.phase, R.until], ['lobby', LOBBY_MS]); assert.equal(R.tick(LOBBY_MS - 1, ['a', 'b']), false); assert.ok(R.tick(LOBBY_MS, ['a', 'b'])); assert.deepEqual([R.phase, R.at, R.until], ['run', LOBBY_MS, LOBBY_MS + MAX_MS]);
  const now = LOBBY_MS + 1000, v = R.plan.vault, code = R.plan.code, claim = (id, c = code, x = v.x, z = v.z, t = now) => R.claim(id, c, x, z, t);
  assert.equal(R.step('a', 2), false, 'one stone at a time'); assert.ok(R.step('a', 1)); assert.equal(R.step('a', 1), false); assert.ok(R.step('a', 2)); assert.equal(claim('a'), false, 'two stones are not enough'); assert.ok(R.step('a', 3)); assert.equal(R.step('a', 4), false, 'there are three'); assert.equal(R.step('z', 1), false, 'not in the match');
  assert.equal(claim('a', code.map(n => n % 9 + 1)), false, 'wrong numbers'); assert.equal(claim('a', code.slice(0, 2)), false); assert.equal(claim('a', code.join('')), false); assert.equal(claim('a', code, v.x + VAULT_REACH + .01), false, 'too far'); assert.equal(claim('a', code, NaN, NaN), false); assert.equal(claim('b'), false, 'b has not solved a stone');
  assert.equal(R.box('a', 3, now, 0), 'peel'); assert.deepEqual(R.state().taken, [3]); assert.equal(R.box('b', 3, now, 0), null, 'a box is taken once'); assert.equal(R.box('a', -1, now, 0), null); assert.equal(R.box('a', BOXES, now, 0), null); assert.equal(R.box('a', NaN, now, 0), null);
  const holds = k => { const Q = new Royale(); Q.tick(0, ['x', 'y']); Q.tick(LOBBY_MS, ['x', 'y']); return Q.box('x', 0, LOBBY_MS, k); }; assert.deepEqual([0, .25, .5, .75, .999, 1].map(holds), [...SABS, 'goose', 'peel'], 'what a box holds');
  assert.equal(R.box('a', 4, now, .5), 'email'); assert.equal(R.box('a', 5, now, .5), null, 'two at a time'); assert.equal(R.use('a', 'goose'), false, 'only what you hold'); assert.equal(R.use('z', 'peel'), false, 'not in the match'); assert.ok(R.use('a', 'email'), 'either of the two'); assert.equal(R.box('a', 4, now, .5), null, 'a taken box stays taken'); assert.equal(R.box('a', 6, now, .5), 'email'); assert.ok(R.use('a', 'peel')); assert.deepEqual(R.players.get('a').inv, ['email']); assert.equal(R.box('a', 5, now + 1000, .75), 'goose');
  const st = R.state(); st.players[0].inv.push('glitter'); assert.deepEqual(R.players.get('a').inv, ['email', 'goose'], 'the state is a copy'); assert.equal(R.tick(now + BOX_MS, ['a', 'b']), false); assert.ok(R.tick(now + BOX_MS + 1, ['a', 'b']), 'the boxes are back'); assert.deepEqual(R.state().taken, [5], 'each on its own clock'); assert.ok(R.box('b', 3, now + BOX_MS + 1, 0));
  assert.ok(claim('a', code, v.x + VAULT_REACH, v.z, now + 5000), 'exactly VAULT_REACH away still counts'); assert.deepEqual([R.phase, R.winner, R.until], ['over', { id: 'a', ms: 6000 }, now + 5000 + SHOW_MS]); assert.equal(claim('a'), false, 'once'); assert.equal(R.use('a', 'email'), false, 'nothing after the end'); assert.equal(R.box('b', 9, now, 0), null); assert.equal(R.step('b', 1), false);
  assert.equal(R.tick(now + 5000 + SHOW_MS - 1, ['a', 'b']), false); assert.ok(R.tick(now + 5000 + SHOW_MS, ['a', 'b'])); assert.deepEqual([R.phase, R.winner, R.state().taken, R.players.size], ['lobby', null, [], 2], 'the next match counts down'); }
console.log('royale: 3000 seeds checked, matches won by the fastest solver');
