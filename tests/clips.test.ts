import assert from 'node:assert/strict'; import { bare } from '../src/game/clips'; import { jpegSize } from '../server/posts.js';
/** A picture from a browser that writes Exif is sent without it, and the server then takes it. */
export function tagsAreTakenOut() {
  const plain = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 1, 104, 1, 224, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0xff, 0xda, ...Array(90).fill(1), 0xff, 0xd9], tagged = [...plain.slice(0, 8), 0xff, 0xe1, 0, 6, 9, 9, 9, 9, ...plain.slice(8)];
  assert.equal(jpegSize(Buffer.from(tagged)), null); assert.deepEqual([...bare(Uint8Array.from(tagged))], plain); assert.deepEqual(jpegSize(Buffer.from(plain)), [480, 360]);
}
