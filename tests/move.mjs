// The movement referee, fed the 28-byte updates a browser sends 12 times a second: players who keep to the speed of what they ride are never stopped, also through lag spikes and bursts,
// announced teleports land once, nobody stands above the roofs or hovers without coming down, and too many bad updates in a minute send a player away.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Referee, CAPS, GEAR, RULES, SECRET, FAST } from '../server/move.js';
import { STATE } from '../server/validate.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, T0 = 1e6, LAND = 10, EDGE = 5000;
/** Flat ground at LAND inside EDGE, nothing known outside. */
const flat = { at: (x, z) => Math.abs(x) < EDGE && Math.abs(z) < EDGE ? LAND : null };
const MODE = Object.fromEntries(CAPS.map((c, i) => [c.n, i]));
/** One update as the game packs it (src/net/proto.ts): position as float32s, the car in byte 14, the mode in byte 16, on the ground in bit 0 of byte 17, ODM gear in bit 1 of byte 25 (bits counted from 0, as in server/move.js). */
function st(x, z, o = {}) { const b = Buffer.alloc(STATE); b.writeFloatLE(x, 0); b.writeFloatLE(o.y ?? LAND, 4); b.writeFloatLE(z, 8); b[14] = o.car ?? 0; b[16] = MODE[o.mode ?? 'foot']; b[17] = o.ground === false ? 0 : 1; b[25] = o.gear ? 2 : 0; return b; }
const capOf = o => o.gear ? GEAR : o.mode === 'car' && o.car === SECRET ? FAST : CAPS[MODE[o.mode ?? 'foot']];
const fresh = (o = {}, now = T0) => { const R = new Referee(flat); assert.ok(R.check(st(0, 0, o), now)); return R; };

// the limits: one per mode, in the order the game numbers them
{ const proto = fs.readFileSync(new URL('../src/net/proto.ts', import.meta.url), 'utf8'), modes = JSON.parse(proto.match(/export const MODES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  assert.deepEqual(CAPS.map(c => c.n), modes, 'the same order as MODES in src/net/proto.ts'); assert.deepEqual(CAPS.filter(c => c.air).map(c => c.n), ['fly', 'glide', 'bus']);
  assert.ok(CAPS.every(c => c.h > 0 && c.up > 0)); assert.deepEqual([GEAR, FAST, SECRET], [{ h: 90, up: 90, air: true }, { h: 90, up: 85 }, 35]);
  assert.deepEqual(RULES, { burst: 2, slack: 6, tpMs: 20000, tpNear: 40, roof: 120, hoverMs: 30000, strikes: 25 }); }

/** One player going at k times the limit (1: exactly the limit) for secs seconds in a straight line that turns now and then, sending 12 updates a second that arrive late by up to 300 ms,
 * with a few lag spikes after which everything that was held up arrives at once. Returns the referee and the time of the first refused update, or null. */
function drive(o, secs, seed, k = 1, lag = 3) {
  const rnd = seeded(seed * 7919), c = capOf(o), R = new Referee(flat), air = !!c.air; let x = 0, z = 0, y = air ? LAND + 300 : LAND, a = rnd() * 6.3, arrive = T0, sent = T0, first = null;
  const spikes = new Set(Array.from({ length: lag }, () => Math.floor(rnd() * secs * 12))), q = [];
  for (let i = 0; i <= secs * 12; i++) {
    const now = T0 + Math.floor(i * 1000 / 12), dt = (now - sent) / 1000; sent = now; if (rnd() < .05) a += (rnd() - .5) * 2;
    const step = c.h * dt * k, rise = air ? (rnd() - .5) * c.up * dt * k * 2 : 0; x += Math.sin(a) * step; z += Math.cos(a) * step; y = Math.max(LAND, y + rise);
    if (Math.abs(x) > EDGE * .9 || Math.abs(z) > EDGE * .9) a += Math.PI; // stay where the ground is known
    q.push([st(x, z, { ...o, y, ground: !air }), now]);
    if (spikes.has(i)) continue; // held up: arrives with the next one that gets through
    const late = Math.floor(spikes.has(i - 1) ? 1500 + rnd() * 1000 : rnd() * 300); arrive = Math.max(arrive, now + late);
    for (const [b, t] of q.splice(0)) if (!R.check(b, Math.max(arrive, t)) && first === null) first = Math.max(arrive, t);
  }
  return { R, first, home: R.home, x, z };
}

// everyone who keeps to the limit of what they ride gets through, every update, in every mode, also on ODM gear and in the secret car: right at the limit with the usual delays,
// and at 80% of it through lag spikes too (the game's own top speeds are far lower: 6.6 m/s sprinting against 20 on foot). Right at the limit, the 2 s reserve is what absorbs the delays.
{ const modes = [...CAPS.map(c => ({ mode: c.n })), { gear: true }, { mode: 'car', car: SECRET }, { mode: 'car', car: 34 }, { mode: 'transit', car: SECRET }];
  for (const o of modes) for (let s = 1; s <= 4; s++) for (const [k, lag] of [[1, 0], [.8, 3]]) { const r = drive(o, 40, s, k, lag); assert.equal(r.first, null, `${JSON.stringify(o)} at ${k}, seed ${s}`); assert.equal(r.R.bad.length, 0); assert.ok(Math.abs(r.home.x - r.x) < .01 && Math.abs(r.home.z - r.z) < .01, 'home is where they are'); }
  // and a quarter faster than allowed is stopped as soon as the 2 s reserve runs out
  for (const o of modes) for (let s = 1; s <= 4; s++) { const r = drive(o, 40, s, 1.25, 0); assert.ok(r.first !== null && r.first - T0 > 6000 && r.first - T0 < 13000, `${JSON.stringify(o)} at 1.25x: stopped after ${r.first - T0} ms`); } }

// the first update: anywhere on the ground, or in the air below the roofs; then 2 s of movement and 6 m at once
{ for (const o of [{}, { mode: 'car' }, { mode: 'fly', y: LAND + 5000 }, { ground: false, y: LAND + 50 }, { y: LAND + RULES.roof }]) assert.ok(new Referee(flat).check(st(3, 4, o), T0), JSON.stringify(o));
  const R = new Referee(flat); assert.equal(R.home, null); assert.equal(R.check(st(3, 4, { y: LAND + RULES.roof + .01 }), T0), false, 'above every roof'); assert.equal(R.home, null); assert.deepEqual(R.bad, [T0]);
  assert.ok(R.check(st(3, 4), T0 + 1)); assert.deepEqual(R.home, { x: 3, y: LAND, z: 4 }); assert.ok(new Referee(flat).check(st(EDGE + 1, 0, { y: 9000 }), T0), 'where the ground is not known, anything goes');
  assert.ok(new Referee(null).check(st(0, 0, { y: 9000 }), T0), 'and without a ground at all');
  for (const o of [{}, { mode: 'scooter' }, { mode: 'car' }, { mode: 'fly' }, { gear: true }, { mode: 'car', car: SECRET }]) { const c = capOf(o), d = c.h * RULES.burst + RULES.slack;
    assert.ok(fresh(o).check(st(d, 0, o), T0), `${JSON.stringify(o)}: ${d} m at once`); assert.equal(fresh(o).check(st(d + .01, 0, o), T0), false, 'and no more');
    const u = c.up * RULES.burst + RULES.slack, top = LAND + u; if (top <= LAND + RULES.roof || c.air) { assert.ok(fresh(o).check(st(0, 0, { ...o, y: top }), T0), `${u} m up at once`); assert.equal(fresh(o).check(st(0, 0, { ...o, y: top + .01 }), T0), false); } } }

// time: the budget fills at the top speed up to 2 s worth and 6 m; after a longer quiet spell the whole gap counts; whatever was used is gone
{ const R = fresh(); assert.ok(R.check(st(30, 0), T0 + 500), '30 m in half a second, from the reserve'); assert.ok(R.check(st(46, 0), T0 + 1000)); assert.ok(R.check(st(66, 0), T0 + 2000)); assert.equal(R.budget, 10, '46 m and 20 m a second, minus the 66 m used');
  assert.ok(R.check(st(66, 46), T0 + 4000), 'full again 2 s later: 46 m'); assert.equal(R.budget, 0); assert.ok(R.check(st(66, 246), T0 + 14000), 'after 10 s quiet: 200 m'); assert.equal(R.budget, 0);
  for (const [gap, d] of [[2000, 46], [10000, 206], [60000, 1206], [500, 46]]) { assert.ok(fresh().check(st(d, 0), T0 + gap), `${d} m after ${gap} ms`); assert.equal(fresh().check(st(d + .01, 0), T0 + gap), false); }
  const U = fresh(); assert.ok(U.check(st(0, 0, { y: LAND + 66 }), T0)); assert.ok(U.check(st(0, 0, { y: LAND - 500 }), T0), 'falling is free'); assert.ok(U.check(st(0, 0, { y: LAND - 470 }), T0 + 1000), '30 m up a second later');
  const B = fresh(); assert.ok(B.check(st(0, 0), T0 - 5000), 'an update from before the last one counts as no time'); assert.equal(B.budget, 46);
  const Z = fresh(); assert.ok(Z.check(st(46, 0), T0)); assert.equal(Z.check(st(46.01, 0), T0), false, 'used up: not a centimetre more until time passes');
  const V = fresh(); assert.ok(V.check(st(0, 0, { y: LAND + 66 }), T0)); assert.equal(V.check(st(0, 0, { y: LAND + 66.01 }), T0), false, 'the climb is used up too'); }

// changing what you ride: the faster of the two counts for that one update
{ const S = fresh(); assert.ok(S.check(st(86, 0, { mode: 'car' }), T0 + 1000), 'getting into a car: car speed'); assert.equal(fresh().check(st(86, 0), T0 + 1000), false, 'on foot: no');
  const C = fresh({ mode: 'car' }); assert.ok(C.check(st(86, 0), T0), 'getting out of a car: car speed for that update'); assert.equal(fresh({ mode: 'car' }).check(st(86.01, 0), T0), false);
  assert.ok(fresh({ mode: 'fly', y: LAND + 400 }).check(st(906, 0), T0), 'landing from a flight: flying speed for that update');
  assert.ok(fresh().check(st(0, 0, { mode: 'fly', y: LAND + 516 }), T0 + 1000), 'taking off: a flying climb for the whole second'); assert.equal(fresh().check(st(0, 0, { mode: 'fly', y: LAND + 516.01 }), T0 + 1000), false);
  const G = new Referee(flat), rag = st(0, 0); rag[25] = 1; assert.ok(G.check(rag, T0)); const far = st(46.01, 0); far[25] = 1; assert.equal(G.check(far, T0), false, 'a ragdoll is no ODM gear');
  for (const b of [10, 99, 255]) { const R = new Referee(flat), s = st(0, 0); s[16] = b; assert.ok(R.check(s, T0)); const t = st(46.01, 0); t[16] = b; assert.equal(R.check(t, T0), false, 'an unknown mode is on foot: ' + b); } }

// an announced teleport: within 20 s, to within 40 m of where it said, on the ground, once; it starts the budget from nothing
{ const R = fresh(); for (const v of [[NaN, 0, 0], [0, Infinity, 0], ['5', 0, 0], [0, 0, undefined]]) assert.equal(R.teleport(...v, T0), false, JSON.stringify(v)); assert.equal(R.tp, null);
  assert.ok(R.teleport(500, LAND, 0, T0)); assert.ok(R.check(st(20, 0), T0 + 1000), 'walking on is still walking'); assert.ok(R.tp, 'and keeps the teleport for later');
  assert.ok(R.check(st(539.99, 0), T0 + 19999), 'within 40 m, before 20 s'); assert.equal(R.tp, null, 'used'); assert.deepEqual([R.budget, R.up], [0, 0]); assert.deepEqual(R.home, { x: 539.989990234375, y: LAND, z: 0 });
  assert.equal(R.check(st(-300, 0), T0 + 19999), false, 'a second jump needs a second announcement');
  for (const [x, z, t] of [[540, 0, 1], [500, 40, 1], [520, 0, 20000]]) { const Q = fresh(); Q.teleport(500, LAND, 0, T0); assert.equal(Q.check(st(x, z), T0 + t), false, `${x}, ${z} after ${t} ms`); assert.ok(Q.tp); }
  const H = fresh(); H.teleport(500, 0, 0, T0); assert.equal(H.check(st(500, 0, { y: LAND + RULES.roof + 1 }), T0 + 10), false, 'not onto a roof that is not there'); assert.ok(H.tp, 'the announcement stays');
  assert.ok(H.check(st(500, 0), T0 + 20), 'then landing on the ground'); assert.equal(H.tp, null);
  const F = fresh({ mode: 'fly', y: LAND + 400 }); F.teleport(-2000, 0, 900, T0); assert.ok(F.check(st(-2000, 900, { mode: 'fly', y: LAND + 4000 }), T0 + 5), 'flying, anywhere up');
  const N = fresh(); N.teleport(500, 0, 0, T0); N.teleport(-500, 0, 0, T0 + 10); assert.equal(N.check(st(500, 0), T0 + 20), false, 'the latest announcement counts'); }

// roofs and hovering: in modes that cannot fly, never more than 120 m above the ground, and not off the ground for 30 s unless coming down 5 m
{ const R = fresh(); assert.ok(R.check(st(1, 0, { y: LAND + RULES.roof }), T0 + 4000), 'up to 120 m'); assert.equal(R.check(st(1, 0, { y: LAND + RULES.roof + .01 }), T0 + 8000), false, 'no higher');
  for (const o of [{ mode: 'fly' }, { mode: 'glide' }, { mode: 'bus' }, { gear: true }]) { const F = fresh(o); assert.ok(F.check(st(0, 0, { ...o, y: LAND + 600, ground: false }), T0 + 8000), JSON.stringify(o)); assert.ok(F.check(st(0, 0, { ...o, y: LAND + 600, ground: false }), T0 + 100000), 'for as long as they like'); }
  const air = (y, t, Q) => Q.check(st(0, 0, { y, ground: false }), T0 + t);
  let Q = fresh(); assert.ok(air(LAND + 20, 100, Q)); assert.ok(air(LAND + 20, 100 + RULES.hoverMs - 1, Q), 'up there for 30 s'); assert.equal(air(LAND + 20, 100 + RULES.hoverMs, Q), false, 'and no longer');
  Q = fresh(); assert.ok(air(LAND + 20, 100, Q)); assert.ok(air(LAND + 15, 20000, Q)); assert.equal(air(LAND + 15, 100 + RULES.hoverMs, Q), false, 'coming down 5 m is not enough');
  Q = fresh(); assert.ok(air(LAND + 20, 100, Q)); assert.ok(air(LAND + 14.99, 20000, Q), 'more than 5 m down'); assert.ok(air(LAND + 14.99, 20000 + RULES.hoverMs - 1, Q), 'starts the 30 s over'); assert.equal(air(LAND + 14.99, 20000 + RULES.hoverMs, Q), false);
  Q = fresh(); assert.ok(air(LAND + 20, 100, Q)); assert.ok(Q.check(st(0, 0, { y: LAND + 20 }), T0 + 20000), 'touching something'); assert.ok(air(LAND + 20, 20100, Q)); assert.ok(air(LAND + 20, 20100 + RULES.hoverMs - 1, Q), 'starts it over too');
  Q = fresh({ mode: 'fly', y: LAND + 20 }); assert.ok(Q.check(st(0, 0, { mode: 'fly', y: LAND + 20, ground: false }), T0 + 50000)); assert.ok(air(LAND + 20, 60000, Q), 'out of a flight: the 30 s start now'); assert.ok(air(LAND + 20, 60000 + RULES.hoverMs - 1, Q)); assert.equal(air(LAND + 20, 60000 + RULES.hoverMs, Q), false);
  Q = fresh(); assert.ok(air(LAND + 20, 100, Q)); Q.teleport(900, 0, 0, T0 + 20000); const up = t => Q.check(st(900, 0, { y: LAND + 20, ground: false }), T0 + t);
  assert.ok(up(25000), 'a teleport into the air'); assert.equal(Q.tp, null, 'was used'); assert.ok(up(25000 + RULES.hoverMs - 1), 'starts the 30 s over'); assert.equal(up(25000 + RULES.hoverMs), false);
  assert.ok(new Referee(flat).check(st(EDGE + 10, 0, { y: 9000, ground: false }), T0), 'no ground known: no roof'); }

// strikes: 25 bad updates within a minute send the player away; older ones are forgotten
{ const R = fresh(); for (let i = 0; i < RULES.strikes - 1; i++) assert.equal(R.check(st(9000, 0), T0 + i * 100), false); assert.equal(R.out, false, '24 is not enough'); assert.equal(R.check(st(9000, 0), T0 + 2500), false); assert.ok(R.out, '25 is');
  const S = fresh(); for (let i = 0; i < RULES.strikes; i++) S.check(st(9000, 0), T0 + i * 2500); assert.ok(S.out, 'a minute apart from first to last'); assert.equal(S.bad.length, RULES.strikes); assert.deepEqual(S.home, { x: 0, y: LAND, z: 0 }, 'home is the last good spot');
  const L = fresh(); for (let i = 0; i < RULES.strikes; i++) L.check(st(9000, 0), T0 + i * 2501); assert.equal(L.out, false, 'over a minute: the first one is forgotten'); assert.equal(L.bad.length, RULES.strikes - 1);
  const M = fresh(); for (let i = 0; i < RULES.strikes - 1; i++) M.check(st(9000, 0), T0 + i * 2500); M.check(st(9000, 0), T0 + 60001); assert.equal(M.out, false, 'a minute and a millisecond'); }
console.log('move: every mode at full speed through lag, teleports, roofs, hovering and strikes');
