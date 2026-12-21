// Bob the Mongoose and Husk, one of each per campus: anyone takes them when nobody has them, somebody else takes over only after 2.5 s and only standing with one of them, only whoever has them moves them, and they stroll on from where they were left. A group of players passes them around for a while.
import assert from 'node:assert/strict';
import { Pals, SLOT, NEAR, SIZE, ACTS } from '../server/pals.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, T0 = 1e6;
/** Where both are: Bob first (x, y, z, then two more), Husk from index 5 (x, y, z, ...), the rest is how they move. */
const pose = (bx, bz, hx = bx + 1, hz = bz) => [bx, 40, bz, 0, 0, hx, 40, hz, 0, 0, 0, 0, 0, 0, 0, 0, 0];

{ assert.deepEqual([SLOT, NEAR, SIZE], [300000, 26, 17]); assert.equal(pose(0, 0).length, SIZE); assert.deepEqual(ACTS, ['pet', 'shake', 'rollover', 'play_dead', 'speak', 'dance']);
  assert.deepEqual(new Pals(42, T0).state(), { seed: 42, at: T0, from: null, lead: null, pose: null }); assert.deepEqual([-1, 2 ** 32 + 5, 7.9, NaN].map(s => new Pals(s, 0).seed), [2 ** 32 - 1, 5, 7, 0], 'a whole unsigned seed'); }

// taking them: from anywhere on the map when nobody has them, again and again for whoever has them, without resetting the 2.5 s
{ const P = new Pals(1, T0), t = T0;
  for (const [x, z] of [[NaN, 0], [0, Infinity], [20000, 0], [0, -20000], ['1', 0], [null, 0], [undefined, 0]]) assert.equal(P.take('a', x, z, t), false, `${x}, ${z}`); assert.equal(P.lead, null);
  assert.ok(P.take('a', 19999, -19999, t), 'nobody has them: from anywhere'); assert.deepEqual([P.lead, P.took], ['a', t]); assert.ok(P.take('a', 0, 0, t + 2000)); assert.equal(P.took, t, 'still since the first time');
  assert.equal(P.take('b', 0, 0, t + 2600), false, 'nobody has seen where they are yet'); assert.equal(P.take('a', NaN, 0, t + 2600), false, 'not even the leader from nowhere');
  assert.equal(P.put('b', pose(10, 0)), false, 'only whoever has them moves them'); for (const q of [pose(10, 0).slice(1), [...pose(10, 0), 0], pose(NaN, 0), pose(20000, 0), pose('10', 0), 'pose', null]) assert.equal(P.put('a', q), false, JSON.stringify(q)); assert.equal(P.pose, null);
  const q = pose(10, 0, 100, 100); assert.ok(P.put('a', q)); assert.equal(P.pose, q); assert.equal(P.state().pose, q);
  assert.equal(P.take('b', 36, 0, t + 2499), false, 'too soon'); assert.equal(P.take('b', 36.01, 0, t + 2500), false, 'too far from both'); assert.equal(P.take('b', 100, 126.01, t + 2500), false);
  assert.ok(P.take('b', 36, 0, t + 2500), 'NEAR to Bob'); assert.deepEqual([P.lead, P.took], ['b', t + 2500]); assert.equal(P.put('a', q), false, 'a lets go');
  assert.equal(P.take('a', 100, 126, t + 4999), false); assert.ok(P.take('a', 100, 126, t + 5000), 'NEAR to Husk'); assert.equal(P.take('b', 10, 0, t + 5001), false, 'and a has them for 2.5 s again'); }

// letting go: only whoever has them; they stroll on from where Bob is, from that moment, and anyone takes them straight away
{ const P = new Pals(1, T0), t = T0; assert.ok(P.take('a', 0, 0, t)); assert.ok(P.drop('a', t + 1)); assert.deepEqual(P.state(), { seed: 1, at: t + 1, from: null, lead: null, pose: null }, 'never moved: from where they were'); assert.equal(P.drop('a', t + 2), false);
  assert.ok(P.take('a', 0, 0, t + 3)); assert.ok(P.put('a', pose(-5, 7, 3, 3))); assert.equal(P.drop('b', t + 4), false, 'only whoever has them'); assert.ok(P.drop('a', t + 5)); assert.deepEqual([P.from, P.at, P.lead], [[-5, 7], t + 5, null]);
  assert.ok(P.take('c', 5000, 5000, t + 6), 'nobody has them: anyone, anywhere, straight away'); assert.ok(P.drop('c', t + 7)); assert.deepEqual([P.from, P.at], [[-5, 7], t + 7], 'not moved since'); }

// a group passes them around: whoever has them walks them along; the others try to take them from wherever they stand. Every change of hands keeps to the rules
{ const rnd = seeded(777), ids = ['a', 'b', 'c', 'd', 'e'], spot = Object.fromEntries(ids.map(id => [id, [rnd() * 60, rnd() * 60]])), P = new Pals(9, T0); let now = T0, lead = null, took = 0, last = null, from = null, at = T0; const seen = {};
  for (let step = 0; step < 20000; step++) {
    now += Math.floor(rnd() * 400); const id = ids[Math.floor(rnd() * ids.length)], [x, z] = spot[id], w = rnd(), note = k => { seen[k] = (seen[k] ?? 0) + 1; };
    spot[id] = [Math.min(90, Math.max(-30, x + (rnd() - .5) * 8)), Math.min(90, Math.max(-30, z + (rnd() - .5) * 8))];
    if (w < .5) {
      const near = last && (Math.hypot(last[0] - x, last[2] - z) <= NEAR || Math.hypot(last[5] - x, last[7] - z) <= NEAR), ok = lead === null || lead === id || now - took >= 2500 && !!last && near, r = P.take(id, x, z, now);
      assert.equal(r, ok, `${step}: ${id} takes at ${x}, ${z}`); note(r ? lead === id ? 'again' : lead === null ? 'free' : 'over' : now - took < 2500 ? 'too soon' : 'too far'); if (r && lead !== id) { lead = id; took = now; }
    } else if (w < .9) { const q = id === lead ? pose(x + 2, z, x - 2, z + 1) : pose(x, z), r = P.put(id, q); assert.equal(r, id === lead); if (r) last = q; note(r ? 'put' : 'not put'); }
    else { const r = P.drop(id, now); assert.equal(r, id === lead); if (r) { lead = null; at = now; if (last) from = [last[0], last[2]]; } note(r ? 'drop' : 'not dropped'); }
    assert.deepEqual(P.state(), { seed: 9, at, from, lead, pose: last });
  }
  for (const k of ['again', 'free', 'over', 'too soon', 'too far', 'put', 'not put', 'drop', 'not dropped']) assert.ok(seen[k] > 50, `${k}: ${seen[k]}`); }
console.log('pals: Bob and Husk passed around a group by the rules');
