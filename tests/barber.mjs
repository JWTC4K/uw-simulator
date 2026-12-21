// The barbershop played through the same calls the game makes: a barber who stays keeps getting students, chairs and clippers go to one player at a time, and only the barber cuts.
import assert from 'node:assert/strict';
import { Barbers, CHAIRS, CELLS, WAIT } from '../server/barber.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, hair = s => Buffer.from(s, 'base64'), snips = (...p) => new Uint8Array(p.flatMap((v, k) => k % 2 ? [v] : [v & 255, v >> 8]));
/** A barber works a ten minute shift at chair i, taking `secs` a student and cutting a few spots a second, the way the game sends them. */
function shift(secs, seed) {
  const rnd = seeded(seed), B = new Barbers(); assert.ok(B.barb('b', 1, 0)); const seen = new Set(); let since = 0, done = 0;
  for (let now = 0; now <= 600000; now += 100) { B.tick(now, rnd); const s = B.state()[1]; if (!s.npc) continue; if (!seen.has(s.npc)) { seen.add(s.npc); since = now; } if (now % 500 === 0) assert.equal(B.snip('b', snips(Math.floor(rnd() * CELLS), 3)), 1);
    if (now - since >= secs * 1000) { const n = s.npc; assert.ok(B.done('b', now)); const e = B.take().ev; assert.deepEqual([e.length, e[0].k, e[0].npc, e[0].b], [1, 'done', n, 'b']); assert.ok([...hair(e[0].cut)].some(v => v === 3), 'the cut is sent with the event'); done++; } }
  assert.ok(B.state().every((s, i) => i === 1 || (!s.npc && !s.b)), 'students only go to a chair with a barber'); return done;
}
const rows = [20, 45, 90].map(secs => ({ secs, done: shift(secs, secs * 7919) })); if (process.argv.includes('-v')) console.table(rows);
for (const r of rows) { const most = 600 / (r.secs + WAIT / 1000); assert.ok(r.done >= Math.floor(most) - 1 && r.done <= Math.ceil(most), `${r.secs}s a cut: ${r.done} students, about ${most.toFixed(1)} expected`); }

// chairs: one player a chair, one job a player, and no chair that is not there
{ const B = new Barbers(); for (const i of [-1, CHAIRS, 1.5, NaN, '0', null]) { assert.equal(B.sit('a', i, '', 0), false, 'sit in ' + i); assert.equal(B.barb('a', i, 0), false, 'cut at ' + i); }
  assert.ok(B.sit('a', 0, '', 0)); assert.equal(B.sit('b', 0, '', 0), false, 'taken'); assert.equal(B.sit('a', 1, '', 0), false, 'one chair each'); assert.equal(B.barb('a', 1, 0), false, 'sitting, not cutting'); assert.ok(B.barb('b', 0, 0)); assert.equal(B.barb('c', 0, 0), false, 'one barber a chair'); assert.deepEqual([B.of('a'), B.of('b'), B.of('c')], [0, 0, -1]);
  assert.equal(B.house('a'), false, 'a barber is already there'); assert.equal(B.house('b'), false, 'only the customer asks for the house barber'); B.leave('b', 0); assert.ok(B.house('a')); assert.equal(B.state()[0].b, 'house'); assert.equal(B.barb('c', 0, 0), false, 'the house barber keeps the chair');
  assert.ok(B.barb('c', 3, 100)); assert.equal(B.tick(100 + WAIT - 1), false, 'a new barber gets a moment before the first student'); assert.ok(B.tick(100 + WAIT)); }

// hair: what a player sits down with is kept, and anything that is not a haircut starts bare
{ const c = new Uint8Array(CELLS).fill(15); c[5] = 3; c[CELLS - 1] = 0x52; const B = new Barbers(); B.sit('a', 0, Buffer.from(c).toString('base64'), 0); for (const [i, cut] of [[1, 'not a haircut'], [2, undefined], [3, 'A'.repeat(639) + '!'], [4, 'AAAA']]) B.sit('p' + i, i, cut, 0);
  const s = B.state(); assert.deepEqual([...hair(s[0].cut)].slice(4, 7), [15, 3, 15]); assert.equal(hair(s[0].cut)[CELLS - 1], 0x52); for (let i = 1; i < 5; i++) assert.ok(hair(s[i].cut).every(v => v === 15), 'bare in chair ' + i); assert.equal(s[5].cut, '', 'an empty chair has no hair'); assert.ok(B.sit('p5', 5, '!' + 'A'.repeat(639), 0)); assert.ok(hair(B.state()[5].cut).every(v => v === 15), 'a bad first letter starts bare too'); }

// cutting: the barber, or the customer of the house barber; bad data is refused and spots off the scalp dropped
{ const B = new Barbers(); B.sit('a', 2, '', 0); assert.equal(B.snip('a', snips(0, 1)), -1, 'nobody has the clippers yet'); B.barb('b', 2, 0);
  for (const d of [new Uint8Array(0), new Uint8Array(4), new Uint8Array(CELLS * 3 + 3), [0, 0, 1], 'AAA', null]) assert.equal(B.snip('b', d), -1, 'snip with ' + JSON.stringify(d)?.slice(0, 20)); assert.equal(B.snip('a', snips(0, 1)), -1, 'the customer'); assert.equal(B.snip('z', snips(0, 1)), -1, 'a stranger');
  assert.equal(B.snip('b', snips(1, 7, CELLS - 1, 2, CELLS, 9, 0xffff, 9)), 2); assert.equal(B.snip('b', Buffer.from(snips(2, 4))), 2, 'a Buffer, as socket.io hands it over'); const h = hair(B.state()[2].cut); assert.deepEqual([h[0], h[1], h[2], h[CELLS - 1]], [15, 7, 4, 2]); assert.equal(B.snip('b', new Uint8Array(CELLS * 3)), 2, 'the most a message may hold');
  B.leave('b', 0); assert.ok(B.house('a')); assert.equal(B.snip('a', snips(0, 0)), 2, 'your own hair, with the house barber'); assert.equal(hair(B.state()[2].cut)[0], 0); }

// finishing and getting up
{ const B = new Barbers(); B.sit('a', 0, '', 0); B.barb('b', 0, 0); B.snip('b', snips(3, 1)); assert.equal(B.done('a', 10), false, 'the customer does not say when it is done'); assert.ok(B.done('b', 10)); let { ch, ev } = B.take();
  assert.deepEqual([ev.length, ev[0].k, ev[0].i, ev[0].c, ev[0].b, hair(ev[0].cut)[3]], [1, 'done', 0, 'a', 'b', 1]); assert.deepEqual([ch[0].c, ch[0].b, ch[0].cut, B.of('a')], ['', 'b', '', -1], 'the chair is free and the barber stays'); assert.equal(B.done('b', 11), false, 'nobody left to finish');
  assert.equal(B.tick(10 + WAIT - 1), false, 'a student waits a moment'); assert.ok(B.tick(10 + WAIT, () => .5)); assert.deepEqual([B.state()[0].npc, B.state()[0].at], [500001, 10 + WAIT]); assert.equal(B.sit('a', 0, '', 0), false, 'a student is in it'); assert.equal(B.tick(1e9), false, 'one student at a time');
  assert.ok(B.leave('b', 20)); ({ ch, ev } = B.take()); assert.deepEqual([ev[0].k, ev[0].i, ev[0].npc, ch[0].npc, ch[0].b], ['up', 0, 500001, 0, ''], 'the student goes when the barber does'); assert.equal(B.tick(1e9), false, 'no barber, no students');
  B.sit('a', 1, '', 0); B.barb('b', 1, 0); B.snip('b', snips(9, 2)); assert.ok(B.leave('a', 30)); ({ ch, ev } = B.take()); assert.deepEqual([ev[0].k, ev[0].i, ev[0].c, hair(ev[0].cut)[9], ch[1].c, ch[1].b], ['up', 1, 'a', 2, '', 'b'], 'a customer who walks out keeps the hair so far'); assert.ok(B.leave('b', 30)); assert.equal(B.take().ev.length, 0, 'putting down the clippers at an empty chair says nothing');
  B.sit('a', 2, '', 0); B.house('a'); assert.ok(B.done('a', 40)); assert.equal(B.state()[2].b, '', 'the house barber goes with the customer'); assert.equal(B.tick(1e9), false, 'and brings no students'); assert.equal(B.leave('z', 0), false); assert.equal(B.done('z', 0), false); }
console.log('barber: students cut in ten minutes by seconds a cut', rows.map(r => `${r.secs}s: ${r.done}`).join(', '));
