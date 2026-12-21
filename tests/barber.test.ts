import { Barbers, CHAIRS, CELLS, WAIT } from '../server/barber.js';
import { packCut, readCut, uncut } from '../src/npc/cut';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); }, snips = (...p: number[]) => new Uint8Array(p.flatMap((v, k) => k % 2 ? [v] : [v & 255, v >> 8]));
/** One chair each, one job each, and chairs that do not exist cannot be sat in. */
export function chairsAreTaken() {
  const B = new Barbers(); for (const i of [-1, CHAIRS, 1.5, NaN, '0' as unknown as number]) ok(!B.sit('a', i, '', 0) && !B.barb('a', i, 0), 'chair ' + String(i));
  ok(B.sit('a', 0, '', 0), 'sit'); ok(!B.sit('b', 0, '', 0), 'two in a chair'); ok(!B.sit('a', 1, '', 0) && !B.barb('a', 1, 0), 'a sitter is busy'); ok(B.barb('b', 0, 0) && !B.barb('c', 0, 0), 'one barber a chair'); ok(B.of('a') === 0 && B.of('b') === 0 && B.of('c') === -1, 'of');
  ok(!B.house('a'), 'a barber is already there'); B.leave('b', 0); ok(B.house('a') && B.state()[0].b === 'house', 'house barber'); ok(!B.house('z'), 'nobody'); return CHAIRS;
}
/** The hair a player sits down with is kept, and a cut that is not one starts bare. */
export function hairComesAlong() {
  const c = uncut(); c[5] = 3; c[CELLS - 1] = 0x52; const B = new Barbers(); B.sit('a', 0, packCut(c), 0); B.sit('b', 1, 'nonsense', 0); B.sit('c', 2, undefined as unknown as string, 0);
  const s = B.state(), a = readCut(s[0].cut)!; ok(a[5] === 3 && a[CELLS - 1] === 0x52 && a[6] === 15, 'lost hair'); ok(s[1].cut === s[2].cut && readCut(s[1].cut)!.every(v => v === 15), 'bare'); ok(s[3].cut === '', 'empty chair has no hair'); return s[0].cut.length;
}
/** Only the barber at a chair (or the customer of the house barber) cuts there, and spots off the scalp are dropped. */
export function onlyTheBarberCuts() {
  const B = new Barbers(); B.sit('a', 2, '', 0); ok(B.snip('a', snips(0, 1)) === -1, 'no barber yet'); B.barb('b', 2, 0);
  for (const d of [new Uint8Array(0), new Uint8Array(4), new Uint8Array(CELLS * 3 + 3), [0, 0, 1] as unknown as Uint8Array, 'AAA' as unknown as Uint8Array]) ok(B.snip('b', d) === -1, 'cut with ' + d.length);
  ok(B.snip('a', snips(0, 1)) === -1 && B.snip('z', snips(0, 1)) === -1, 'customer or stranger'); ok(B.snip('b', snips(1, 7, CELLS - 1, 2, CELLS, 9, 0xffff, 9)) === 2, 'snip'); const h = readCut(B.state()[2].cut)!; ok(h[1] === 7 && h[CELLS - 1] === 2 && h[0] === 15, 'cut ' + h.slice(0, 3));
  B.leave('b', 0); B.house('a'); ok(B.snip('a', snips(0, 4)) === 2 && readCut(B.state()[2].cut)![0] === 4, 'cutting your own with the house barber'); return h[1];
}
/** Finishing or getting up tells everyone the cut and frees the chair; a barber left alone gets students after a wait. */
export function cutsFinish() {
  const B = new Barbers(); B.sit('a', 0, '', 0); B.barb('b', 0, 0); B.snip('b', snips(3, 1)); ok(!B.done('a', 10), 'the customer cannot say done'); ok(B.done('b', 10), 'done');
  let { ch, ev } = B.take(); ok(ev!.length === 1 && ev![0].k === 'done' && ev![0].c === 'a' && ev![0].b === 'b' && readCut(ev![0].cut)![3] === 1, JSON.stringify(ev)); ok(!ch[0].c && ch[0].b === 'b' && B.of('a') === -1, 'chair freed, barber stays');
  ok(!B.tick(10 + WAIT - 1), 'too soon'); ok(B.tick(10 + WAIT, () => .5) && B.state()[0].npc === 500001 && B.state()[0].at === 10 + WAIT, 'a student sits'); ok(!B.sit('a', 0, '', 0), 'chair has a student'); ok(!B.tick(1e9), 'one student at a time');
  ok(B.leave('b', 20) && B.take().ev![0].k === 'up' && !B.state()[0].npc && !B.state()[0].b, 'the student goes when the barber does'); ok(!B.tick(1e9), 'no barber, no students');
  B.sit('a', 1, '', 0); B.house('a'); ok(B.done('a', 30) && !B.state()[1].b && !B.tick(1e9), 'house barber goes with the customer, and brings no students'); ok(!B.leave('z', 0) && !B.done('z', 0), 'nobody'); return ev!.length;
}
