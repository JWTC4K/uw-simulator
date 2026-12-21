// Height grids: the survey grids in public/data come back sample for sample after packing, packed they compress to less than half of the plain file,
// and both forms read the same from every kind of buffer the game and the server hand over (an ArrayBuffer from fetch, a Buffer from a file, a view into a larger buffer).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { MAGIC, packGrid, readGrid } from '../server/grid.js';

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647, same = (a, b, why) => { assert.equal(a.length, b.length, why); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.fail(`${why}: sample ${i} is ${a[i]}, not ${b[i]}`); };
/** The bytes of b at an offset inside a larger buffer, like a slice of Node's buffer pool. */
const inside = (b, at) => { const big = new Uint8Array(b.length + at + 7); big.set(b, at); return big.subarray(at, at + b.length); };

// the format: 'UWP1', width and count, then the low bytes of every difference from the left, upper and upper-left neighbours, then the high bytes
{ assert.equal(String.fromCharCode(...new Uint8Array(new Uint32Array([MAGIC]).buffer)), 'UWP1');
  assert.deepEqual([...packGrid(new Uint16Array([1, 2, 3, 4]), 2)], [85, 87, 80, 49, 2, 0, 0, 0, 4, 0, 0, 0, 1, 1, 2, 0, 0, 0, 0, 0], '1 2 / 3 4: 1, 2-1, 3-1, 4-(3+2-1)');
  assert.deepEqual([...packGrid(new Uint16Array([5, 3, 0, 65535]), 2).slice(12)], [5, 254, 251, 1, 0, 255, 255, 0], "differences wrap around: 3-5 and 0-5 below zero, 65535-(0+3-5) above the top");
  assert.deepEqual([...packGrid(new Uint16Array(0), 3)], [85, 87, 80, 49, 3, 0, 0, 0, 0, 0, 0, 0]); same(readGrid(packGrid(new Uint16Array(0), 3)), new Uint16Array(0), 'empty'); }

// round trips: noise, flat grids at both ends, steps from bottom to top, one row, one column, a last row cut short
{ const rnd = seeded(99), grids = [];
  for (const [w, n] of [[1, 50], [50, 50], [7, 49], [7, 52], [13, 13 * 11], [256, 256 * 3]]) {
    const noise = new Uint16Array(n).map(() => Math.floor(rnd() * 65536)), hill = new Uint16Array(n).map((_, i) => Math.round(30000 + 20000 * Math.sin(i % w / 9) * Math.cos(Math.floor(i / w) / 7)));
    grids.push([noise, w], [new Uint16Array(n), w], [new Uint16Array(n).fill(65535), w], [new Uint16Array(n).map((_, i) => (i + Math.floor(i / w)) % 2 ? 65535 : 0), w], [hill, w]);
  }
  for (const [a, w] of grids) { const p = packGrid(a, w), why = `${a.length} samples, ${w} wide`; assert.equal(p.length, 12 + a.length * 2, why); assert.deepEqual([new DataView(p.buffer).getUint32(4, true), new DataView(p.buffer).getUint32(8, true)], [w, a.length]);
    for (const b of [p, p.buffer, Buffer.from(p), inside(p, 1), inside(p, 2), inside(p, 3)]) same(readGrid(b), a, why + ', packed');
    const plain = new Uint8Array(a.buffer.slice(0)); for (const b of [plain, plain.buffer, Buffer.from(plain), inside(plain, 1), inside(plain, 2)]) same(readGrid(b), a, why + ', plain'); } }

// plain files: anything shorter than a header or not starting with 'UWP1' is read as it is, two bytes a sample; an odd last byte is left out
{ same(readGrid(new Uint8Array([1, 0, 2, 0, 3])), new Uint16Array([1, 2]), 'odd length'); same(readGrid(inside(new Uint8Array([1, 0, 2, 0]), 3)), new Uint16Array([1, 2]), 'odd offset');
  same(readGrid(new Uint8Array([85, 87, 80, 49, 2, 0, 0, 0, 4, 0, 0])), new Uint16Array([22357, 12624, 2, 0, 4]), 'the magic, but too short for a header');
  const even = inside(new Uint8Array([9, 0, 8, 0]), 2), odd = inside(new Uint8Array([9, 0, 8, 0]), 1); assert.equal(readGrid(even).buffer, even.buffer, 'a plain grid at an even offset is read in place, not copied'); assert.notEqual(readGrid(odd).buffer, odd.buffer); }

// the real survey grids, the way the build packs them (vite.config.ts): sample for sample the same, and less than half the size once compressed
{ const m = JSON.parse(fs.readFileSync(new URL('../public/data/world.json', import.meta.url), 'utf8'));
  for (const [f, w, h] of [['terrain.bin', m.w, m.h], ['outer.bin', m.outer.w, m.outer.h]]) {
    const plain = fs.readFileSync(new URL('../public/data/' + f, import.meta.url)), a = readGrid(plain); assert.equal(a.length, w * h, f); assert.notEqual(plain.readUInt32LE(0), MAGIC, 'the source copy is plain');
    const p = packGrid(a, w); same(readGrid(p), a, f); same(readGrid(packGrid(readGrid(p), w)), a, f + ' packed twice'); assert.deepEqual(packGrid(readGrid(p), w), p, 'packing is the same every time');
    const z = zlib.gzipSync(p).length; assert.ok(z < plain.length / 2 && z < zlib.gzipSync(plain).length * .6, `${f}: ${plain.length} bytes plain, ${z} packed and compressed`);
  } }
console.log('grid: survey grids and made-up ones packed and read back the same');
