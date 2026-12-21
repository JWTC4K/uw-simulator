// Picking things up and throwing them, checked the way a campus checks every message: only things that exist, from within reach, one hand on each thing, no faster than FAST, and a landing only for the last throw. Players carry things around for a while and nothing is passed on that could not have happened.
import assert from 'node:assert/strict';
import { toss, MASS, FAST, REACH, FLY, heft, slow } from '../server/toss.js';
import { cleanLook, STATE } from '../server/validate.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, T0 = 1e6, KINDS = Object.keys(MASS);
/** A member standing at x, y, z, the way the movement updates leave it: float32s at the start of a 28-byte state. */
const member = (pid, x = 0, y = 0, z = 0) => { const state = Buffer.alloc(STATE); state.writeFloatLE(x, 0); state.writeFloatLE(y, 4); state.writeFloatLE(z, 8); return { pid, state }; };
const at = m => [m.state.readFloatLE(0), m.state.readFloatLE(4), m.state.readFloatLE(8)];

// what can be lifted, how hard it flies and how much it slows you down
{ assert.deepEqual(KINDS, ['npc', 'cop', 'scooter', 'bike', 'bench', 'bin', 'recycle', 'aframe', 'aframe2', 'block', 'picnic', 'bookcase', 'pizza']); assert.ok(KINDS.every(k => MASS[k] > 0)); assert.equal(MASS.npc, 68);
  assert.deepEqual([68, 17, 2, 136, 1000].map(heft), [1, 1.35, 1.35, Math.sqrt(.5), .55], 'a person is 1, light things up to 1.35, heavy ones down to .55'); assert.equal(heft(68 / 1.35 ** 2), 1.35); assert.ok(heft(68 / 1.35 ** 2 + 1) < 1.35);
  assert.deepEqual([0, 26, 114.4, 200].map(slow), [.94, .84, .5, .5], 'at least 6% slower, at most half'); assert.ok(Math.abs(slow(68) - (1 - .06 - 68 / 260)) < 1e-12);
  for (const k of KINDS) { const h = heft(MASS[k]), s = slow(MASS[k]); assert.ok(h >= .55 && h <= 1.35 && s >= .5 && s <= .94, k); } assert.ok(heft(MASS.pizza) > heft(MASS.bench) && slow(MASS.pizza) > slow(MASS.picnic)); }

// lifting: a real thing, one at a time, from where it lies if that is within REACH; people come with their looks
{ const m = member('m', 10, 2, 20), t = T0;
  for (const d of [null, undefined, 'lift', 5, ['lift'], {}, { op: 'lift' }, { op: 'lift', k: 'rocket' }, { op: 'lift', k: 'toString' }, { op: 'lift', k: '__proto__' }, { op: 'lift', k: 7 }, { op: 'lift', k: ['bin'] }, { op: 'fly', k: 'bin' }]) assert.equal(toss(m, d, t), null, JSON.stringify(d));
  assert.equal(toss({ pid: 'x' }, { op: 'lift', k: 'bin' }, t), null, 'not standing anywhere yet'); assert.equal(m.held, undefined, 'nothing was lifted');
  assert.deepEqual(toss(m, { op: 'lift', k: 'bin', h: [10, 25], look: { shape: 'm1' } }, t), { op: 'lift', k: 'bin', h: [10, 25], look: undefined }, 'exactly REACH away'); assert.deepEqual(m.held, { k: 'bin', h: [10, 25], at: t });
  assert.equal(toss(m, { op: 'lift', k: 'bench', h: [10, 20] }, t + 1), null, 'one thing at a time'); assert.deepEqual(m.held, { k: 'bin', h: [10, 25], at: t });
  for (const [h, out] of [[[10, 25.01], null], [[13, 24], [13, 24]], [[6, 17], [6, 17]], [[10, 20, 3], null], [[10, NaN], null], [['10', 20], null], [null, null], [undefined, null], ['10,20', null]]) { const q = member('q', 10, 2, 20); assert.deepEqual(toss(q, { op: 'lift', k: 'bike', h }, t), { op: 'lift', k: 'bike', h: out, look: undefined }, 'lifted, from where? ' + JSON.stringify(h)); assert.deepEqual(q.held.h, out); }
  const look = { shape: 'm0', outfit: 3, hair: 99, skin: -4, h: 2, tint: '#123abc', pant: 'red', extra: 1 };
  for (const k of ['npc', 'cop']) { const q = member('q', 0, 0, 0), r = toss(q, { op: 'lift', k, look }, t); assert.deepEqual(r, { op: 'lift', k, h: null, look: cleanLook(look) }); assert.deepEqual(r.look, { shape: 'm0', outfit: 3, hair: 40, skin: 0, h: 1.1, tint: '#123abc' }); }
  assert.deepEqual(toss(member('q'), { op: 'lift', k: 'npc' }, t).look, cleanLook(undefined), 'a person without a look gets the default one'); }

// two hands on one thing: whoever was first has it for 1.5 s, if they reached for the same kind of thing less than 0.8 m away
{ const t = T0, a = member('a'), b = member('b', 1), c = member('c', 2), all = new Set([a, b, c]), lift = (m, k, h, now, among = all) => toss(m, { op: 'lift', k, h }, now, among);
  assert.equal(lift(a, 'bin', [2, 0], t).op, 'lift'); assert.deepEqual(lift(b, 'bin', [2.5, .5], t + 1499), { op: 'taken', k: 'bin' }); assert.equal(b.held, undefined, 'b holds nothing');
  assert.equal(lift(c, 'bench', [2, 0], t + 1).op, 'lift', 'another kind of thing'); assert.equal(lift(b, 'bin', [2, .8], t + 1).op, 'lift', '0.8 m away is another bin');
  const d = member('d', 1), e = member('e', 1); assert.equal(lift(d, 'bin', [2, 0], t + 1500, [a, d]).op, 'lift', 'after 1.5 s it is somebody else\'s turn'); assert.equal(lift(e, 'bin', [2, 0], t + 2, [e]).op, 'lift', 'nobody else here');
  const f = member('f', 1), g = member('g', 1); assert.equal(lift(f, 'npc', undefined, t).op, 'lift'); assert.equal(lift(g, 'npc', [1, 0], t + 1, [f, g]).op, 'lift', 'a lift from nowhere blocks nothing');
  const h = member('h', 1), k = member('k', 1); assert.equal(lift(h, 'bin', [1, 0], t).op, 'lift'); assert.equal(lift(k, 'bin', undefined, t + 1, [h, k]).op, 'lift', 'and is never blocked');
  const p = member('p', 1), q = member('q', 1); assert.equal(lift(p, 'bin', [1, 0], t).op, 'lift'); toss(p, { op: 'drop', p: [1, 0, 0] }, t + 1); assert.equal(lift(q, 'bin', [1, 0], t + 2, [p, q]).op, 'lift', 'once it is let go'); }

// throwing and dropping: only what you hold, from within REACH and 5 m up or down, at most FAST; anything else is gone
{ const t = T0, m = member('m', 0, 10, 0), lift = k => assert.equal(toss(m, { op: 'lift', k }, t).op, 'lift'), th = (d, op = 'throw') => toss(m, { op, ...d }, t);
  assert.equal(th({ p: [0, 10, 0], v: [1, 0, 0] }), null, 'nothing to throw'); assert.equal(th({ p: [0, 10, 0] }, 'drop'), null); assert.equal(m.tossed, undefined);
  lift('bench'); const p = [3, 12, 4]; assert.deepEqual(th({ p, v: [0, 0, 44], yaw: 1.5 }), { op: 'throw', id: 1, k: 'bench', p, v: [0, 0, FAST], yaw: 1.5 }, 'twice too fast: FAST'); assert.equal(m.held, null); assert.deepEqual(m.flew, { id: 1, x: 3, z: 4, at: t });
  assert.equal(th({ p, v: [0, 0, 1] }), null, 'it has left the hands');
  for (const [v, out] of [[[3, 4, 12], [3, 4, 12]], [[0, -FAST, 0], [0, -FAST, 0]], [[1, 2], [0, 0, 0]], [[NaN, 0, 0], [0, 0, 0]], [[0, '1', 0], [0, 0, 0]], [null, [0, 0, 0]], [undefined, [0, 0, 0]]]) { lift('pizza'); assert.deepEqual(th({ p, v }).v, out, JSON.stringify(v)); }
  lift('bin'); const r = th({ p, v: [30, 0, 40] }); assert.ok(Math.abs(Math.hypot(...r.v) - FAST) < 1e-12 && Math.abs(r.v[0] / r.v[2] - .75) < 1e-12 && r.v[1] === 0, 'slowed down, same direction');
  for (const [yaw, out] of [[-2, -2], [NaN, 0], [Infinity, 0], ['1', 0], [undefined, 0]]) { lift('bin'); assert.equal(th({ p, v: [0, 1, 0], yaw }).yaw, out, String(yaw)); lift('bin'); assert.equal(th({ p, yaw }, 'drop').yaw, out); }
  lift('bike'); assert.deepEqual(th({ p, v: [0, 9, 9], yaw: 3 }, 'drop'), { op: 'drop', id: m.tossed, k: 'bike', p, v: [0, 0, 0], yaw: 3 }, 'a drop does not fly');
  const flew = m.flew, n = m.tossed;
  for (const q of [[5.01, 10, 0], [3, 15.01, 4], [3, 4.99, 4], [0, 10], [0, 10, 0, 1], null, [0, '10', 0], [0, 10, NaN]]) { lift('block'); assert.deepEqual(th({ p: q, v: [0, 1, 0] }), { op: 'gone', k: 'block' }, JSON.stringify(q)); assert.equal(m.held, null); }
  assert.equal(m.tossed, n + 8, 'every throw counts'); assert.equal(m.flew, flew, 'but only one that left the hands can land');
  for (const q of [[3, 15, 4], [3, 5, 4], [0, 10, 5], [-4, 10, -3]]) { lift('block'); assert.equal(th({ p: q, v: [0, 1, 0] }).op, 'throw', JSON.stringify(q)); } }

// landing: once, for the last throw only, within FLY of where it left the hands and within 15 s
{ const t = T0, m = member('m', 0, 10, 0), rest = (p, now, yaw) => toss(m, { op: 'rest', p, yaw }, now), go = (p, op = 'throw') => { toss(m, { op: 'lift', k: 'bin' }, t); return toss(m, { op, p, v: [0, 5, 5] }, t); };
  assert.equal(rest([0, 0, 0], t), null, 'nothing thrown yet'); assert.equal(go([3, 12, 4]).id, 1);
  for (const [p, now] of [[[93.01, 0, 4], t + 100], [[3, 0, 4], t + 15001], [[3, 0], t + 100], [null, t + 100], [[3, NaN, 4], t + 100]]) assert.equal(rest(p, now), null, JSON.stringify(p));
  assert.deepEqual(rest([93, -3, 4], t + 15000, 2), { op: 'rest', id: 1, p: [93, -3, 4], yaw: 2 }, 'FLY away, after 15 s'); assert.equal(m.flew, null); assert.equal(rest([3, 0, 4], t + 15000), null, 'once');
  assert.equal(go([0, 10, 0]).id, 2); assert.deepEqual(rest([1, 0, 1], t + 10, NaN), { op: 'rest', id: 2, p: [1, 0, 1], yaw: 0 });
  // A landing always counts for the last throw: the message does not say which throw it is for. So when an earlier throw comes to rest after a newer one was thrown, its place is passed on
  // as the newer one's, and the newer one's own landing is refused. (This is how the server works today, written down here; other players then see the newer thing where the older one landed.)
  assert.equal(go([0, 10, 0]).id, 3); assert.equal(go([1, 10, 1], 'drop').id, 4); assert.deepEqual(rest([20, 0, 0], t + 10), { op: 'rest', id: 4, p: [20, 0, 0], yaw: 0 }, 'where throw 3 landed, passed on as throw 4'); assert.equal(rest([1, 0, 1], t + 11), null, 'throw 4 has landed already');
  assert.equal(go([0, 10, 0]).id, 5); assert.equal(go([50, 10, 0]).op, 'gone'); assert.equal(rest([0, 0, 0], t + 10), null, 'the last throw went nowhere'); }

// a crowd carrying things around for a while, checked against what each of them did so far: every message passed on could have happened, and every refusal had a reason
{ const rnd = seeded(4242), N = 6, spots = Array.from({ length: 5 }, () => [rnd() * 8, rnd() * 8]), M = Array.from({ length: N }, (_, i) => member('p' + i, rnd() * 8, rnd() * 3, rnd() * 8)), all = new Set(M);
  const S = M.map(() => ({ held: null, n: 0, flight: null })), seen = {}, near = (m, x, z, r) => { const [ax, , az] = at(m); return Math.hypot(x - ax, z - az) <= r; }, kinds = ['bin', 'bin', 'npc', 'bench', 'pizza', 'rocket'];
  let now = T0; for (let step = 0; step < 40000; step++) {
    now += Math.floor(rnd() * 300); const i = Math.floor(rnd() * N), m = M[i], s = S[i], j = () => (rnd() - .5) * 1.2, w = rnd();
    if (rnd() < .1) { m.state.writeFloatLE(rnd() * 8, 0); m.state.writeFloatLE(rnd() * 3, 4); m.state.writeFloatLE(rnd() * 8, 8); } const [x, y, z] = at(m);
    let d; if (w < .4) { const sp = spots[Math.floor(rnd() * spots.length)]; d = { op: 'lift', k: kinds[Math.floor(rnd() * kinds.length)], h: rnd() < .9 ? [sp[0] + j(), sp[1] + j()] : undefined }; }
    else if (w < .75) d = { op: rnd() < .7 ? 'throw' : 'drop', p: [x + (rnd() - .5) * 12, y + (rnd() - .5) * 12, z + (rnd() - .5) * 12], v: [(rnd() - .5) * 60, rnd() * 30, (rnd() - .5) * 60], yaw: rnd() * 6 };
    else { const f = s.flight ?? { x, z }; d = { op: 'rest', p: [f.x + (rnd() - .5) * 220, 0, f.z + (rnd() - .5) * 220], yaw: rnd() * 6 }; }
    const r = toss(m, d, now, all), why = `${step}: ${m.pid} ${JSON.stringify(d)} -> ${JSON.stringify(r)}`; seen[r?.op ?? 'refused ' + d.op] = (seen[r?.op ?? 'refused ' + d.op] ?? 0) + 1;
    if (d.op === 'lift') {
      const h = d.h && near(m, d.h[0], d.h[1], REACH) ? d.h : null, first = h && S.find((o, q) => q !== i && o.held?.k === d.k && o.held.h && now - o.held.at < 1500 && Math.hypot(o.held.h[0] - h[0], o.held.h[1] - h[1]) < .8);
      if (!KINDS.includes(d.k) || s.held) assert.equal(r, null, why); else if (first) assert.deepEqual(r, { op: 'taken', k: d.k }, why); else { assert.deepEqual(r, { op: 'lift', k: d.k, h, look: d.k === 'npc' ? cleanLook(undefined) : undefined }, why); s.held = { k: d.k, h, at: now }; }
    } else if (d.op === 'rest') {
      const f = s.flight, ok = f && f.id === s.n && Math.hypot(d.p[0] - f.x, d.p[2] - f.z) <= FLY && now - f.at <= 15000; if (!ok) assert.equal(r, null, why); else { assert.deepEqual(r, { op: 'rest', id: f.id, p: d.p, yaw: d.yaw }, why); s.flight = null; }
    } else if (!s.held) assert.equal(r, null, why);
    else {
      const k = s.held.k; s.held = null; s.n++; if (!near(m, d.p[0], d.p[2], REACH) || Math.abs(d.p[1] - y) > 5) { assert.deepEqual(r, { op: 'gone', k }, why); continue; }
      const sp = Math.hypot(...d.v), v = d.op === 'drop' ? [0, 0, 0] : sp > FAST ? d.v.map(q => q * FAST / sp) : d.v; assert.deepEqual({ ...r, v: null }, { op: d.op, id: s.n, k, p: d.p, v: null, yaw: d.yaw }, why);
      r.v.forEach((q, c) => assert.ok(Math.abs(q - v[c]) < 1e-9, why)); assert.ok(Math.hypot(...r.v) <= FAST + 1e-9); s.flight = { id: s.n, x: d.p[0], z: d.p[2], at: now };
    }
    assert.equal(m.held?.k ?? null, s.held?.k ?? null, why);
  }
  for (const o of ['lift', 'taken', 'throw', 'drop', 'gone', 'rest', 'refused lift', 'refused throw', 'refused drop', 'refused rest']) assert.ok(seen[o] > 50, `${o}: ${seen[o]}`); }
console.log('toss: lifts, throws and landings checked for a crowd of carriers');
