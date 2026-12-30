// Everything a browser sends passes through server/validate.js: names, chat, campus codes, tokens, looks, movement and pose bytes, and the token buckets that limit how often.
// Each check is held to its edges, odd values of every type, and a few thousand seeded random inputs.
import assert from 'node:assert/strict';
import { DataSet, englishDataset } from 'obscenity';
import { Bucket, CHAT_MAX, CODE, NAME_MAX, PRIVATE_LEN, STATE, cleanChat, cleanCode, cleanLook, cleanName, cleanPose, cleanState, cleanToken, isObj } from '../server/validate.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const odd = [undefined, null, 0, 7, NaN, true, [], ['Dubs'], {}, { t: 'Dubs' }, () => 'Dubs', Symbol('Dubs'), 10n, new String('Dubs')];
/** The words that hide a chat message, picked at run time from the word list server/filter.js is built on, so that this file does not spell them out; most of the rest is swearing, left alone in chat. */
const listed = new Set(); new DataSet().addAll(englishDataset).removePhrasesIf(p => { if (p.metadata?.originalWord) listed.add(p.metadata.originalWord); return false; });
const hidden = [...listed].filter(w => /^#+$/.test(cleanChat('you ' + w))), swears = [...listed].filter(w => cleanChat('you ' + w) === 'you ' + w);
/** Runs f with Math.random answering r. */
const withRandom = (r, f) => { const was = Math.random; Math.random = () => r; try { return f(); } finally { Math.random = was; } };

// objects: plain ones and ones without a prototype, never arrays, null or anything else
{ for (const v of [{}, { a: 1 }, Object.create(null), new Map(), Buffer.alloc(1)]) assert.equal(isObj(v), true);
  for (const v of [null, undefined, [], ['a'], 'x', 5, true, () => 1, Symbol('x'), 10n]) assert.equal(isObj(v), false, String(v)); }

// names: tidied, at most 16 characters, and anything rude or empty becomes 'Dawg' and a number from 100 to 999
{ assert.equal(NAME_MAX, 16);
  for (const [v, want] of [['Dubs', 'Dubs'], ['  Dubs   W  ', 'Dubs W'], ['Dubs\tW\n', 'DubsW'], ['<b>Dubs</b>', 'bDubs/b'], ['Du\u200bbs\u202e', 'Dubs'], ['Dubs\u2028W\u2029', 'DubsW'], ['ｄｕｂｓ', 'dubs'], ['Dubs\u00a0\u2003\u3000W', 'Dubs W'], ['ﬁsh', 'fish'],
    ['a'.repeat(40), 'a'.repeat(16)], ['<'.repeat(30) + 'Dubs', 'Dubs'], ['a' + ' '.repeat(30) + 'b', 'a b'], ['   ' + 'x'.repeat(20), 'x'.repeat(16)], ['Scunthorpe', 'Scunthorpe'], ['Grape Therapist', 'Grape Therapist']])
    assert.equal(cleanName(v), want, JSON.stringify(v));
  for (const v of [...odd, '', '   ', '<>', '\u200b\u200d', '\n\t', 'shit', 'Sh1t', 'fuck', 'fuckface', 'Dick'])
    assert.match(cleanName(v), /^Dawg [1-9]\d\d$/, typeof v === 'string' ? v : typeof v);
  hidden.forEach((w, i) => assert.match(cleanName('xx ' + w + ' xx'), /^Dawg [1-9]\d\d$/, `hidden word ${i} in a name`));
  assert.equal(withRandom(0, () => cleanName('')), 'Dawg 100'); assert.equal(withRandom(.9999999, () => cleanName('shit')), 'Dawg 999'); assert.equal(withRandom(.5, () => cleanName(null)), 'Dawg 550'); }

// chat: tidied the same way, at most 140 characters, swearing left alone, and a message with a slur or sexual violence in it hidden whole, as up to 24 #s (tests/filter.mjs has more on the filter)
{ assert.equal(CHAT_MAX, 140);
  for (const v of odd) assert.equal(cleanChat(v), '', typeof v);
  for (const [v, want] of [[' hi  <b>there</b> ', 'hi bthere/b'], ['a\nb\tc', 'abc'], ['x'.repeat(200), 'x'.repeat(140)], ['   ', ''], ['this exam is fucking hard', 'this exam is fucking hard'], ['shit, Dick and Sh1t', 'shit, Dick and Sh1t'], ['Scunthorpe, a grape and the therapist', 'Scunthorpe, a grape and the therapist']])
    assert.equal(cleanChat(v), want, v);
  // the words that hide a message: in any case, with an ending, behind tags or invisible characters, and as the last of 140 characters
  assert.ok(hidden.length >= 8 && hidden.length <= 19 && swears.length >= 40, `${hidden.length} hidden, ${swears.length} left alone`);
  hidden.forEach((w, i) => { for (const v of [`you ${w}`, `YOU ${w.toUpperCase()}`, `you ${w}s`]) assert.equal(cleanChat(v), '#'.repeat(Math.min(24, v.length)), `hidden word ${i}`);
    assert.equal(cleanChat(w[0] + '\u200b' + w.slice(1)), cleanChat(w), `hidden word ${i}: tidied before the check`); assert.equal(cleanChat(w[0] + '<' + w.slice(1) + '>'), cleanChat(w)); });
  const w = hidden[0], end = 'ok ' + 'x'.repeat(136 - w.length) + ' ' + w; assert.equal(end.length, CHAT_MAX);
  assert.equal(cleanChat(end), '#'.repeat(24), 'the last of 140 characters'); assert.equal(cleanChat('x' + end), 'x' + end.slice(0, CHAT_MAX - 1), 'cut off before the check'); }

// campus codes: four letters for open campuses, six for private ones, from 23 letters without I, L and O
{ assert.equal(CODE, 'ABCDEFGHJKMNPQRSTUVWXYZ'); assert.equal(PRIVATE_LEN, 6);
  for (const [v, want] of [['ABCD', 'ABCD'], ['wxyz', 'WXYZ'], ['  qrst\n', 'QRST'], ['ABCDEF', 'ABCDEF'], ['zzzzzz', 'ZZZZZZ']]) assert.equal(cleanCode(v), want);
  for (const v of [...odd, '', 'ABC', 'ABCDE', 'ABCDEFG', 'ABCI', 'ABCL', 'ABCO', 'ABC1', 'AB D', 'ABCＤ', 'ABCD'.repeat(10)]) assert.equal(cleanCode(v), null, String(v));
  for (let c = 65; c <= 90; c++) { const l = String.fromCharCode(c); assert.equal(cleanCode(l.repeat(4)), 'ILO'.includes(l) ? null : l.repeat(4)); assert.equal(cleanCode(l.toLowerCase().repeat(6)), 'ILO'.includes(l) ? null : l.repeat(6)); } }

// tokens: 16 to 64 of letters, digits, '_' and '-', exactly as sent
{ for (const v of ['a'.repeat(16), 'Z9_-'.repeat(16), 'abcDEF0123456789_-xy']) assert.equal(cleanToken(v), v);
  for (const v of [...odd, 'a'.repeat(15), 'a'.repeat(65), 'a'.repeat(15) + '+', 'a'.repeat(15) + '=', 'a'.repeat(16) + '\n', ' ' + 'a'.repeat(16), 'a'.repeat(8) + '.' + 'a'.repeat(8), 'ä'.repeat(16)]) assert.equal(cleanToken(v), null, String(v)); }

// looks: every field is clamped or dropped on its own, unknown fields are dropped, and a good look comes back exactly as it was
{ const base = { shape: 'f0', outfit: 0, hair: 0, skin: 0, h: 1 }, cut = 'AZaz09+/'.repeat(80);
  for (const v of [...odd, 'f1']) assert.deepEqual(cleanLook(v), base, typeof v);
  for (const s of ['f0', 'f1', 'm0', 'm1']) assert.equal(cleanLook({ shape: s }).shape, s); for (const s of ['F0', 'm2', ' m1', ['m1'], 1]) assert.equal(cleanLook({ shape: s }).shape, 'f0');
  const one = (k, v) => cleanLook({ [k]: v })[k];
  for (const [v, want] of [[3.7, 3], [-5, 0], [41, 40], [40, 40], [39.99, 39], ['5', 0], [NaN, 0], [Infinity, 0], [-Infinity, 0], [null, 0]]) assert.equal(one('outfit', v), want, 'outfit ' + v);
  for (const [v, want] of [[-1, -1], [-2, -1], [-.5, -1], [40.9, 40], [41, 40], [Infinity, 0], [undefined, 0], [7, 7]]) assert.equal(one('hair', v), want, 'hair ' + v);
  for (const [v, want] of [[12.9, 12], [13, 12], [-1, 0], [6, 6], [6.5, 6], ['6', 0]]) assert.equal(one('skin', v), want, 'skin ' + v);
  for (const [v, want] of [[.5, .88], [.88, .88], [.95, .95], [1.1, 1.1], [2, 1.1], [NaN, 1], ['1', 1], [-Infinity, 1]]) assert.equal(one('h', v), want, 'h ' + v);
  for (const k of ['tint', 'pant', 'hairTint']) { assert.equal(one(k, '#a1B2c3'), '#a1B2c3'); assert.equal(one(k, '#000000'), '#000000');
    for (const v of ['#abc', 'a1b2c3', '#a1b2c3 ', '#a1b2c3\n', '#a1b2cg', '#a1b2c3d', 'url(x)', 0xa1b2c3, ['#a1b2c3']]) assert.ok(!Object.hasOwn(cleanLook({ [k]: v }), k), `${k} ${v}`); }
  for (const [v, want] of [[1, 1], [1023, 1023], [1024, 1023], [5.9, 5], [.5, undefined], [0, undefined], [-3, undefined], [NaN, undefined], ['7', undefined]]) assert.equal(one('wear', v), want, 'wear ' + v);
  assert.ok(!Object.hasOwn(cleanLook({ wear: .5 }), 'wear'));
  assert.equal(one('cut', cut), cut); for (const v of [cut.slice(1), cut + 'A', cut.slice(1) + '=', cut.slice(1) + '-', cut.slice(1) + '\n', ['x']]) assert.ok(!Object.hasOwn(cleanLook({ cut: v }), 'cut'));
  assert.deepEqual(cleanLook(JSON.parse('{"__proto__":{"shape":"m1"},"constructor":1,"evil":"<script>","outfit":2}')), { ...base, outfit: 2 });
  const rnd = seeded(4242), pick = a => a[Math.floor(rnd() * a.length)], hex = () => '#' + Math.floor(rnd() * 0x1000000).toString(16).padStart(6, '0');
  const wild = () => pick([() => rnd() * 3000 - 1000, () => Math.floor(rnd() * 60 - 10), () => pick(odd), () => pick(['#123456', '#zzzzzz', 'm0', 'f1', '', cut]), hex, () => rnd()])();
  for (let i = 0; i < 5000; i++) {
    const good = { shape: pick(['f0', 'f1', 'm0', 'm1']), outfit: Math.floor(rnd() * 41), hair: Math.floor(rnd() * 42) - 1, skin: Math.floor(rnd() * 13), h: .88 + rnd() * .22 };
    for (const k of ['tint', 'pant', 'hairTint']) if (rnd() < .5) good[k] = hex(); if (rnd() < .5) good.wear = 1 + Math.floor(rnd() * 1023); if (rnd() < .2) good.cut = Array.from({ length: 640 }, () => pick([...'ABCxyz019+/'])).join('');
    assert.deepEqual(cleanLook(good), good, JSON.stringify(good));
    const bad = {}; for (const k of ['shape', 'outfit', 'hair', 'skin', 'h', 'tint', 'pant', 'hairTint', 'wear', 'cut', 'x']) if (rnd() < .7) bad[k] = wild(); const r = cleanLook(bad);
    assert.ok(['f0', 'f1', 'm0', 'm1'].includes(r.shape) && Number.isInteger(r.outfit) && r.outfit >= 0 && r.outfit <= 40 && Number.isInteger(r.hair) && r.hair >= -1 && r.hair <= 40, JSON.stringify(r));
    assert.ok(Number.isInteger(r.skin) && r.skin >= 0 && r.skin <= 12 && r.h >= .88 && r.h <= 1.1 && (r.wear === undefined || Number.isInteger(r.wear) && r.wear >= 1 && r.wear <= 1023), JSON.stringify(r));
    for (const k of Object.keys(r)) assert.ok(['shape', 'outfit', 'hair', 'skin', 'h', 'tint', 'pant', 'hairTint', 'wear', 'cut'].includes(k) && (!['tint', 'pant', 'hairTint'].includes(k) || /^#[0-9a-f]{6}$/i.test(r[k])) && (k !== 'cut' || r.cut.length === 640), k);
    assert.deepEqual(cleanLook(r), r, 'a cleaned look is clean');
  } }

// movement updates: a 28 byte Buffer with a finite position on the map, passed through as it is
{ assert.equal(STATE, 28); const st = (x, y, z) => { const b = Buffer.alloc(STATE); b.writeFloatLE(x, 0); b.writeFloatLE(y, 4); b.writeFloatLE(z, 8); return b; };
  for (const p of [[0, 0, 0], [119999.9921875, 8999.99, -119999.9921875], [-119999.9921875, -79.99, 119999.9921875], [5000, 20, -5000]]) { const b = st(...p); assert.equal(cleanState(b), b, p.join()); }
  for (const p of [[120000, 0, 0], [-120000, 0, 0], [0, 0, 120000], [0, 0, -120000], [0, -80, 0], [0, 9000, 0], [NaN, 0, 0], [0, NaN, 0], [0, 0, NaN], [Infinity, 0, 0], [0, -Infinity, 0], [0, 0, Infinity], [1e30, 0, 0]]) assert.equal(cleanState(st(...p)), null, p.join());
  for (const v of [...odd, Buffer.alloc(27), Buffer.alloc(29), new Uint8Array(28), new ArrayBuffer(28), new Float32Array(7), 'x'.repeat(28)]) assert.equal(cleanState(v), null, String(v));
  const b = st(1, 2, 3); b.fill(255, 12); assert.equal(cleanState(b), b, 'the rest of the update is not looked at here');
  const rnd = seeded(77); let kept = 0;
  for (let i = 0; i < 20000; i++) { const b = Buffer.from(Array.from({ length: 28 }, () => Math.floor(rnd() * 256))), x = b.readFloatLE(0), y = b.readFloatLE(4), z = b.readFloatLE(8);
    const ok = [x, y, z].every(Number.isFinite) && Math.abs(x) < 120000 && Math.abs(z) < 120000 && y > -80 && y < 9000; assert.equal(cleanState(b), ok ? b : null); kept += ok; }
  assert.ok(kept > 500, 'random bytes landed on the map ' + kept + ' times'); }

// poses: 176 bytes, sent within 10 s of the server's clock, the root on the map, the inner body and pelvis within 60 m of it, rotations as they come
{ const now = 1.7e12, pose = (t = now, f = []) => { const b = Buffer.alloc(176); b.writeDoubleLE(t, 0); for (let i = 0; i < 9; i++) b.writeFloatLE(f[i] ?? 0, 8 + i * 4); return b; };
  for (const t of [now, now - 9999, now + 9999, now - .5]) { const b = pose(t); assert.equal(cleanPose(b, now), b); }
  for (const t of [now - 10000, now + 10000, NaN, Infinity, -Infinity, 0]) assert.equal(cleanPose(pose(t), now), null, 'time ' + (t - now));
  for (const f of [[119999.9921875, 8999.99, -119999.9921875], [-119999.9921875, -79.99, 0], [0, 0, 0, 59.99, -59.99, 59.99, -59.99, 59.99, -59.99]]) { const b = pose(now, f); assert.equal(cleanPose(b, now), b, f.join()); }
  for (const f of [[120000], [-120000], [0, -80], [0, 9000], [0, 0, 120000], [0, 0, -120000], [NaN], [0, NaN], [0, 0, NaN], [Infinity]]) assert.equal(cleanPose(pose(now, f), now), null, f.join());
  for (let i = 3; i < 9; i++) for (const v of [60, -60, NaN, Infinity, 1e9]) { const f = []; f[i] = v; assert.equal(cleanPose(pose(now, f), now), null, `value ${i}: ${v}`); }
  const b = pose(); b.fill(255, 44); assert.equal(cleanPose(b, now), b, 'any bytes are rotations');
  for (const v of [...odd, Buffer.alloc(175), Buffer.alloc(177), new Uint8Array(176), new ArrayBuffer(176)]) assert.equal(cleanPose(v, now), null, String(v));
  const rnd = seeded(31); for (let i = 0; i < 5000; i++) { const f = Array.from({ length: 9 }, (_, k) => (rnd() < .1 ? 1e6 : k < 3 ? 1000 : 10) * (rnd() * 2 - 1) * (k === 1 ? .1 : 1)), t = now + (rnd() * 2 - 1) * 12000, b = pose(t, f), r = Array.from({ length: 9 }, (_, k) => b.readFloatLE(8 + k * 4));
    const ok = Math.abs(t - now) < 10000 && Math.abs(r[0]) < 120000 && Math.abs(r[2]) < 120000 && r[1] > -80 && r[1] < 9000 && r.slice(3).every(v => Math.abs(v) < 60); assert.equal(cleanPose(b, now), ok ? b : null); } }

// token buckets: a full burst at first, then rate a second, never more than the burst, on the server's clock
{ const was = Date.now; let clock = 5e12; Date.now = () => clock;
  try {
    let B = new Bucket(2, 5); for (let i = 0; i < 5; i++) assert.equal(B.take(), true, 'burst ' + i); assert.equal(B.take(), false);
    clock += 499; assert.equal(B.take(), false); clock += 1; assert.equal(B.take(), true, 'one more after half a second'); assert.equal(B.take(), false);
    clock += 3600e3; for (let i = 0; i < 5; i++) assert.equal(B.take(), true); assert.equal(B.take(), false, 'an hour of quiet still gives only the burst');
    B = new Bucket(2, 5); assert.equal(B.take(3), true); assert.equal(B.take(3), false); assert.equal(B.take(2), true, 'a refused take uses nothing'); assert.equal(B.take(), false);
    B = new Bucket(2, 5); for (let i = 0; i < 9; i++) assert.equal(B.can(), true); assert.equal(B.can(5), true); assert.equal(B.can(6), false); assert.equal(B.take(5), true, 'can uses nothing'); assert.equal(B.can(), false);
    B = new Bucket(2, 5); assert.equal(B.idle, true); B.take(); assert.equal(B.idle, false); clock += 499; assert.equal(B.idle, false); clock += 1; assert.equal(B.idle, true); assert.equal(B.take(5), true, 'idle uses nothing');
    B = new Bucket(.25, 4); for (let i = 0; i < 4; i++) B.take(); clock += 3999; assert.equal(B.take(), false); clock += 1; assert.equal(B.take(), true, 'a slow bucket: one every 4 s');
    B = new Bucket(1 / 20, 8); for (let i = 0; i < 8; i++) assert.equal(B.take(), true); clock += 19999; assert.equal(B.can(), false); clock += 1; assert.equal(B.can(), true, 'campus code guesses: one every 20 s after 8');
    const rnd = seeded(2024);
    for (let run = 0; run < 200; run++) {
      const rate = [.25, .5, .7, 2, 6, 20, 150][run % 7], burst = 1 + Math.floor(rnd() * 40), b = new Bucket(rate, burst), t0 = clock; let got = 0;
      for (let i = 0; i < 400; i++) { clock += Math.floor(rnd() * rnd() * 4000 / rate); const n = rnd() < .8 ? 1 : 1 + Math.floor(rnd() * 3); if (b.take(n)) got += n;
        assert.ok(got <= burst + (clock - t0) / 1000 * rate + 1e-9, `rate ${rate} burst ${burst}: ${got} in ${clock - t0} ms`); assert.ok(b.left >= 0 && b.left <= burst); }
      const gap = Math.ceil(1000 / rate); clock += gap * burst; for (let i = 0; i < 300; i++) { clock += gap; assert.equal(b.take(), true, `a sender at the rate is never refused (rate ${rate}, take ${i})`); }
    }
  } finally { Date.now = was; } }
console.log('validate: names, chat, codes, tokens, looks, movement, poses and buckets checked');
