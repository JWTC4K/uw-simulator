// Challenges between two players (chess and mog battles), through the same calls the campus makes, on a made-up clock: who may ask whom, every question ends one way only,
// only the two players of a game hear each other's moves, and nothing is left over once everyone has gone. A crowd then challenges each other at random for a while.
import assert from 'node:assert/strict';
import { Duels, GAMES, ASK_MS } from '../server/duel.js';

// A clock the test moves by hand: Date.now and the timers the challenges use.
const T0 = 1e6, clock = { now: T0, q: [] };
Date.now = () => clock.now; globalThis.setTimeout = (f, ms) => { const t = { f, at: clock.now + ms, unref() {} }; clock.q.push(t); return t; }; globalThis.clearTimeout = t => { clock.q = clock.q.filter(q => q !== t); };
const pass = ms => { const end = clock.now + ms; for (let t; (t = clock.q.filter(q => q.at <= end).sort((a, b) => a.at - b.at)[0]);) { clock.now = t.at; clock.q.splice(clock.q.indexOf(t), 1); t.f(); } clock.now = end; };
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** A campus with players a, b, c...: each one's socket keeps what it was told. */
function campus(n = 4, mode = 'hang') {
  const members = new Map(), heard = {}; for (let i = 0; i < n; i++) { const pid = 'abcdefghijklmnop'[i]; heard[pid] = []; members.set(pid, { pid, socket: { emit: (ev, d) => { assert.equal(ev, 'duel'); heard[pid].push(d); } } }); }
  const D = new Duels({ mode, members }), m = pid => members.get(pid), op = (pid, d) => D.handle(m(pid), d), last = pid => heard[pid].at(-1);
  return { D, members, heard, m, op, last, quiet: () => Object.values(heard).every(h => !h.length), clear: () => Object.values(heard).forEach(h => h.splice(0)) };
}
const tidy = D => D.asks.size + D.games.size + D.asking.size + D.playing.size === 0;

// asking: only on a hang-out campus, only for chess or mog, someone else who is here, both free, and not again within 2.5 s
{ assert.deepEqual(GAMES, ['chess', 'mog']); assert.equal(ASK_MS, 20000); clock.now += 10000;
  const R = campus(2, 'royale'); assert.deepEqual(R.op('a', { op: 'ask', to: 'b', game: 'chess' }), { ok: false, err: 'mode' }, 'not in UW Royale');
  const C = campus(5), { op, heard } = C; C.members.get('e').socket = null;
  for (const game of ['checkers', undefined, 'CHESS', ['chess']]) assert.deepEqual(op('a', { op: 'ask', to: 'b', game }), { ok: false, err: 'mode' }, String(game));
  for (const to of ['a', 'z', undefined, 7, ['b'], 'e']) assert.deepEqual(op('a', { op: 'ask', to, game: 'chess' }), { ok: false, err: 'none' }, `to ${to}`); assert.ok(C.quiet());
  const q = op('a', { op: 'ask', to: 'b', game: 'mog' }); assert.ok(q.ok && /^[A-Za-z0-9_-]{8}$/.test(q.id)); assert.deepEqual(heard.b, [{ op: 'ask', id: q.id, from: 'a', game: 'mog' }]); assert.deepEqual(heard.a, [], 'the answer comes as a reply');
  assert.ok(!C.D.free('a') && !C.D.free('b') && C.D.free('c'));
  for (const [from, to] of [['a', 'c'], ['c', 'a'], ['c', 'b'], ['b', 'c']]) assert.deepEqual(op(from, { op: 'ask', to, game: 'chess' }), { ok: false, err: 'busy' }, `${from} to ${to}`);
  assert.ok(op('a', { op: 'no', id: q.id }).ok, 'a takes it back'); assert.deepEqual(op('a', { op: 'ask', to: 'c', game: 'chess' }), { ok: false, err: 'slow' }, 'not again so soon');
  pass(2499); assert.equal(op('a', { op: 'ask', to: 'c', game: 'chess' }).err, 'slow'); pass(1); assert.ok(op('a', { op: 'ask', to: 'c', game: 'chess' }).ok, '2.5 s later'); assert.ok(op('b', { op: 'ask', to: 'd', game: 'chess' }).ok, 'b is free again and never asked');
  assert.deepEqual(op('a', { op: 'dance' }), { ok: false }); assert.deepEqual(op('a', {}), { ok: false }); }

// answering: no from the one asked, taking it back by the one who asked, yes only from the one asked; or nobody answers for 20 s
{ const { D, op, heard, clear } = campus(4), ask = (a, b, game = 'chess') => { clock.now += 3000; const q = op(a, { op: 'ask', to: b, game }); assert.ok(q.ok); return q.id; };
  let id = ask('a', 'b'); clear(); assert.deepEqual(op('c', { op: 'yes', id }), { ok: false, err: 'gone' }, 'not for c'); assert.deepEqual(op('c', { op: 'no', id }), { ok: false, err: 'gone' }); assert.deepEqual(op('b', { op: 'yes', id: 'nope' }), { ok: false, err: 'gone' });
  assert.deepEqual(op('a', { op: 'yes', id }), { ok: false, err: 'gone' }, 'nobody accepts their own question'); assert.ok(D.asks.has(id), 'and it is still open');
  assert.ok(op('b', { op: 'no', id }).ok); assert.deepEqual([heard.a, heard.b], [[{ op: 'no', id, why: 'no' }], []]); assert.ok(tidy(D)); assert.deepEqual(op('b', { op: 'yes', id }), { ok: false, err: 'gone' }, 'too late to change your mind'); clear();
  id = ask('a', 'b'); clear(); assert.ok(op('a', { op: 'no', id }).ok); assert.deepEqual([heard.a, heard.b], [[], [{ op: 'end', id, why: 'cancel' }]]); assert.ok(tidy(D)); clear();
  id = ask('a', 'b'); clear(); pass(ASK_MS - 1); assert.ok(D.asks.has(id)); pass(1); assert.deepEqual([heard.a, heard.b], [[{ op: 'no', id, why: 'late' }], [{ op: 'end', id, why: 'late' }]], 'nobody answered'); assert.ok(tidy(D)); clear();
  id = ask('a', 'b'); clear(); pass(ASK_MS - 1); assert.ok(op('b', { op: 'yes', id }).ok, 'just in time'); pass(10 * ASK_MS); const [x] = heard.a, [y] = heard.b; assert.equal(heard.a.length + heard.b.length, 2, 'and the timer is off');
  assert.deepEqual({ ...x, white: 0, seed: 0 }, { op: 'start', id, game: 'chess', slot: 0, white: 0, with: 'b', seed: 0 }, 'slot 0 asked'); assert.deepEqual({ ...y, white: 0, seed: 0 }, { op: 'start', id, game: 'chess', slot: 1, white: 0, with: 'a', seed: 0 });
  assert.equal(x.seed, y.seed); assert.ok(Number.isInteger(x.seed) && x.seed >= 0 && x.seed < 2 ** 30); assert.equal(x.white, !y.white, 'one of them is white'); assert.ok(!D.free('a') && !D.free('b'));
  const whites = new Set(), seeds = new Set(); for (let i = 0; i < 200; i++) { const E = campus(2); const q = E.op('a', { op: 'ask', to: 'b', game: 'mog' }); E.op('b', { op: 'yes', id: q.id }); assert.equal(E.last('a').white, !E.last('b').white, 'exactly one of them is white'); whites.add(E.last('a').white); seeds.add(E.last('a').seed); E.D.leave('a'); }
  assert.deepEqual([...whites].sort(), [false, true], 'either one starts'); assert.ok(seeds.size > 195, 'a new seed every game'); }

// in a game: moves (whole numbers below 2^22) and short signals (a key of up to 8 lower-case letters or digits, maybe with a number) go to the other player only
{ const { D, op, heard, clear } = campus(3); clock.now += 3000; const id = op('a', { op: 'ask', to: 'b', game: 'chess' }).id; op('b', { op: 'yes', id }); clear(); const send = (pid, d) => op(pid, { op: 'msg', id, ...d });
  assert.deepEqual(send('a', { t: 'mv', n: 4095 }), { ok: true }); assert.deepEqual([heard.a, heard.b, heard.c], [[], [{ op: 'msg', id, t: 'mv', n: 4095 }], []]);
  assert.ok(send('b', { t: 'mv', n: 0 }).ok); assert.ok(send('b', { t: 'mv', n: 2 ** 22 - 1 }).ok); assert.deepEqual(heard.a.map(h => h.n), [0, 2 ** 22 - 1]);
  for (const n of [-1, 2 ** 22, 1.5, '3', NaN, null, undefined]) assert.deepEqual(send('a', { t: 'mv', n }), { ok: false }, `move ${n}`);
  assert.ok(send('a', { t: 'sy', k: 'draw' }).ok); assert.deepEqual(heard.b.at(-1), { op: 'msg', id, t: 'sy', k: 'draw' }, 'no number: none passed on'); assert.ok(send('a', { t: 'sy', k: 'hp9', v: -1e5, x: 1 }).ok); assert.deepEqual(heard.b.at(-1), { op: 'msg', id, t: 'sy', k: 'hp9', v: -1e5 });
  assert.ok(send('a', { t: 'sy', k: 'abcdefgh', v: 0 }).ok); assert.equal(heard.b.at(-1).v, 0);
  for (const d of [{ k: 'Draw' }, { k: '' }, { k: 'abcdefghi' }, { k: 'a-b' }, { k: 5 }, { k: 'ok', v: NaN }, { k: 'ok', v: 1e5 + 1 }, { k: 'ok', v: '1' }, { k: 'ok', v: Infinity }, { k: 'ok', v: null }]) assert.deepEqual(send('a', { t: 'sy', ...d }), { ok: false }, JSON.stringify(d));
  for (const t of ['chat', undefined, 'MV']) assert.deepEqual(send('a', { t, n: 1, k: 'x' }), { ok: false }, String(t)); assert.deepEqual(send('c', { t: 'mv', n: 1 }), { ok: false }, 'c is not playing'); assert.deepEqual(op('a', { op: 'msg', id: 'nope', t: 'mv', n: 1 }), { ok: false });
  assert.equal(heard.c.length, 0); assert.equal(heard.b.length, 4, 'nothing refused was passed on');
  // again: the first one to ask tells the other; when both have, the same two play again with the colours swapped
  clear(); const w = D.games.get(id).white; assert.ok(op('a', { op: 'again', id }).ok); assert.deepEqual([heard.a, heard.b], [[], [{ op: 'msg', id, t: 'sy', k: 'again' }]]); assert.deepEqual(op('c', { op: 'again', id }), { ok: false });
  clear(); assert.ok(op('b', { op: 'again', id }).ok); assert.deepEqual([heard.a.length, heard.b.length], [1, 1]); assert.deepEqual([heard.a[0].white, heard.b[0].white], [w === 1, w === 0], 'colours swapped'); assert.equal(heard.b[0].seed, heard.a[0].seed);
  assert.equal(D.games.get(id).again.size, 0, 'and the next again starts over'); clear(); assert.ok(op('b', { op: 'again', id }).ok); assert.deepEqual(heard.a, [{ op: 'msg', id, t: 'sy', k: 'again' }]);
  clear(); assert.ok(op('a', { op: 'again', id }).ok); assert.deepEqual([heard.a[0].white, heard.b[0].white], [w === 0, w === 1], 'and back on the next rematch');
  // the end: whoever stops tells the other, and the game is gone
  clear(); assert.deepEqual(op('c', { op: 'end', id }), { ok: false }); assert.ok(op('b', { op: 'end', id }).ok); assert.deepEqual([heard.a, heard.b], [[{ op: 'end', id, why: 'quit' }], []]); assert.ok(tidy(D) && D.free('a') && D.free('b'));
  for (const o of ['end', 'again', 'msg']) assert.deepEqual(op('a', { op: o, id, t: 'mv', n: 1 }), { ok: false }, o + ' after the end'); }

// someone leaves the campus or loses their line: whoever they asked, whoever asked them, or whoever they played hears why; they may ask straight away when they are back
{ const { D, op, heard, clear } = campus(5); clock.now += 3000; let id = op('a', { op: 'ask', to: 'b', game: 'chess' }).id; clear(); D.leave('a'); assert.deepEqual([heard.a, heard.b], [[], [{ op: 'end', id, why: 'left' }]]); assert.ok(tidy(D));
  assert.ok(op('a', { op: 'ask', to: 'b', game: 'chess' }).ok, 'no wait after coming back'); id = D.asking.get('a'); clear(); D.leave('b'); assert.deepEqual([heard.a, heard.b], [[{ op: 'no', id, why: 'gone' }], []]); assert.ok(tidy(D));
  clock.now += 3000; id = op('c', { op: 'ask', to: 'd', game: 'mog' }).id; op('d', { op: 'yes', id }); clear(); D.leave('e'); assert.ok(heard.c.length + heard.d.length === 0 && D.games.size === 1, 'someone else leaving changes nothing');
  D.leave('d'); assert.deepEqual([heard.c, heard.d], [[{ op: 'end', id, why: 'left' }], []]); assert.ok(tidy(D)); D.leave('c'); D.leave('a'); assert.equal(D.last.size, 0, 'nothing kept about anyone who left'); }

// a crowd challenges each other at random for a while: nobody is ever in two questions or games, every question ends exactly one way, moves only reach the other player, and nothing is left at the end
{ clock.q = []; const rnd = seeded(31337), C = campus(8), { D, members, heard } = C, ids = [...members.keys()], pick = () => ids[Math.floor(rnd() * ids.length)], away = new Set(), seen = {};
  const open = new Map(), asked = new Map(), games = new Map(), endings = new Map(), gone = new Map(), note = k => { seen[k] = (seen[k] ?? 0) + 1; };
  const read = () => { for (const pid of ids) for (const h of heard[pid].splice(0)) {
    if (h.op === 'ask') { assert.equal(asked.get(h.id)?.to, pid, 'asked the one it was for'); continue; }
    if (h.op === 'start') { const g = games.get(h.id); assert.ok(g, 'a game that was accepted'); assert.equal(h.with, g.p[1 - h.slot]); assert.equal(g.p[h.slot], pid); g.starts = (g.starts ?? 0) + 1; continue; }
    if (h.op === 'msg') { const g = games.get(h.id); assert.ok(g && g.p.includes(pid), 'only a player hears the other'); if (h.k !== 'again') assert.ok(g.sent.shift(), 'each move once'); continue; }
    assert.ok(h.op === 'no' || h.op === 'end'); endings.set(h.id, [...endings.get(h.id) ?? [], [pid, h.why]]); note(h.why); } };
  for (let step = 0; step < 30000; step++) {
    clock.now += Math.floor(rnd() * 900); pass(0); for (const [id] of open) if (!D.asks.has(id)) open.delete(id); // nobody answered in time
    const p = pick(), w = rnd();
    if (away.has(p)) { if (w < .3) { away.delete(p); members.set(p, gone.get(p)); } continue; }
    if (w < .25) { const to = pick(), r = C.op(p, { op: 'ask', to, game: GAMES[Math.floor(rnd() * 2)] }); if (r.ok) { assert.ok(!asked.has(r.id), 'a new id'); open.set(r.id, { from: p, to }); asked.set(r.id, { from: p, to }); } note('ask ' + (r.err ?? 'ok'));
      if (r.ok && rnd() < .2) { assert.ok(C.op(p, { op: 'no', id: r.id }).ok, 'a change of mind'); open.delete(r.id); const q = C.op(p, { op: 'ask', to: pick(), game: 'chess' }); assert.ok(!q.ok); note('ask ' + q.err); } }
    else if (w < .45) { const mine = [...open].find(([, a]) => a.to === p || a.from === p); if (mine) { const [id, a] = mine, yes = rnd() < .6, r = C.op(p, { op: yes ? 'yes' : 'no', id }); assert.equal(r.ok, !yes || a.to === p); if (r.ok) { open.delete(id); if (yes) games.set(id, { p: [a.from, a.to], sent: [] }); } } }
    else if (w < .85) { const g = [...games].find(([, g]) => g.p.includes(p)); if (g) { const [id, G] = g, d = rnd() < .5 ? { t: 'mv', n: Math.floor(rnd() * 4e6) } : { t: 'sy', k: 'k' + Math.floor(rnd() * 99) }, r = C.op(p, { op: 'msg', id, ...d }); assert.ok(r.ok); G.sent.push(1); if (rnd() < .05) { C.op(p, { op: 'again', id }); } } }
    else if (w < .9) { const g = [...games].find(([, g]) => g.p.includes(p)); if (g) { assert.ok(C.op(p, { op: 'end', id: g[0] }).ok); games.delete(g[0]); } }
    else if (w < .93) { gone.set(p, members.get(p)); members.delete(p); D.leave(p); away.add(p); for (const [id, a] of open) if (a.from === p || a.to === p) open.delete(id); for (const [id, g] of games) if (g.p.includes(p)) games.delete(id); }
    read();
    const busy = [...D.asking.keys(), ...D.playing.keys()]; assert.equal(new Set(busy).size, busy.length, 'nobody is in two at once'); assert.equal(D.asks.size * 2, D.asking.size); assert.equal(D.games.size * 2, D.playing.size);
  }
  for (const p of ids) D.leave(p); read(); assert.ok(tidy(D) && clock.q.length === 0, 'nothing left once everyone has gone, not even a timer'); for (const [id, e] of endings) assert.ok(e.length === 1 || e.length === 2 && e.every(([, why]) => why === 'late') && e[0][0] !== e[1][0], `${id} ends once: ${JSON.stringify(e)}`);
  for (const k of ['ask ok', 'ask busy', 'ask slow', 'ask none', 'no', 'cancel', 'late', 'quit', 'left', 'gone']) assert.ok(seen[k] > 20, `${k}: ${seen[k]}`); }
console.log('duel: challenges asked, answered, played and left by a crowd');
