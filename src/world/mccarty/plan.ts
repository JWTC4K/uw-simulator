/** McCarty Hall: where things stand. Measured off the official floor plans, floors 2 to 8, and the plan of the MILL; docs/MCCARTY.md says how they were fitted to the ground.
 *  Local frame, in metres: x runs along the east and west wings, z roughly south, from the north-west corner of everything. y goes up from the floor of the MILL.
 *  Plan coordinates are points of the floor 5 drawing; X, Z and at() turn them into metres. */
import type { V3 } from '../suzzallo/mesh';

export const MCC = 3923, ORIGIN = [.166, -339.358] as const, ANGLE = -.02806884, TURN = -ANGLE;
const C = Math.cos(ANGLE), S = Math.sin(ANGLE);
export const toWorld = (x: number, z: number): [number, number] => [ORIGIN[0] + x * C - z * S, ORIGIN[1] + x * S + z * C];
export const toLocal = (x: number, z: number): [number, number] => { const a = x - ORIGIN[0], b = z - ORIGIN[1]; return [a * C + b * S, -a * S + b * C]; };
export const K = .0995, X = (p: number) => (p - 63) * K, Z = (p: number) => (p - 43) * K;
/** The sheet of the MILL, in points of the floor 5 drawing. */
export const MX = (p: number) => 766 + (p - 336) * .4525, MZ = (p: number) => 688 + (p - 566) * .4525;
export type Box = [number, number, number, number]; // x0, z0, x1, z1
export const at = (x0: number, z0: number, x1: number, z1: number): Box => [X(x0), Z(z0), X(x1), Z(z1)];
/** World height of the MILL's floor. */
export const GY = 49.15;
/** The MILL, then floors 2 to 8, and the ceiling over each. */
export const FLOORS = [0, 5, 8, 11, 14, 17, 20, 23], CEIL = [4.45, 7.62, 10.62, 13.62, 16.62, 19.62, 22.62, 25.62], NAMES = ['The MILL', 'Floor 2', 'Floor 3', 'Floor 4', 'Floor 5', 'Floor 6', 'Floor 7', 'Floor 8'];
export const ROOF = 26, EROOF = 23;
/** Two storeys of the main lounge. */
export const TALL = 13.62;

// ---------------- bedrooms
/** One room: its number after the floor, its box, the wall towards the corridor, where its door is along that wall, and at which end the bath lies. */
export interface Rm { n: string; b: Box; cor: 'n' | 's' | 'e' | 'w'; /** Middle of the door along the corridor wall, metres. */ door: number; bath: 'n' | 's' | 'e' | 'w' | ''; suite?: 3 | 4; f: number[]; wide?: boolean }
const all = [1, 2, 3, 4, 5, 6, 7], up = [2, 3, 4, 5, 6, 7], east = [1, 2, 3, 4, 5, 6], west = [4, 5, 6, 7];
const rm = (n: string, x0: number, z0: number, x1: number, z1: number, cor: Rm['cor'], bath: Rm['bath'], f: number[], door?: number, suite?: 3 | 4, wide?: boolean): Rm => {
  const d = 8.6, m = cor === 'e' || cor === 'w' ? Z(door ?? (bath === 's' ? z0 + d : z1 - d)) : X(door ?? (bath === 'e' ? x0 + d : x1 - d)); return { n, b: at(x0, z0, x1, z1), cor, door: m, bath, suite, f, wide };
};
export const ROOMS: Rm[] = [];
[['19', 128, 166.4], ['17', 166.4, 204.8], ['15', 204.8, 243.2], ['13', 243.2, 281.6], ['11', 281.6, 320], ['09', 320, 358.4], ['07', 358.4, 396.8], ['05', 396.8, 435.2]].forEach(([n, a, b], i) => ROOMS.push(rm(n as string, 386, a as number, 460, b as number, 'e', i % 2 ? 'n' : 's', all)));
[['18', 142, 180.4], ['16', 180.4, 218.8], ['14', 218.8, 257.2], ['12', 257.2, 295.6], ['10', 295.6, 334], ['08', 334, 372.4], ['06', 372.4, 410.8], ['04', 410.8, 449.4], ['02', 449.4, 488.6]].forEach(([n, a, b], i) => ROOMS.push(rm(n as string, 480, a as number, 555, b as number, 'w', i % 2 || i === 8 ? 'n' : 's', all)));
ROOMS.push(rm('21', 386, 45, 460, 128, 'e', 'w', up, 115, 4), rm('20', 499, 45, 555, 114, 'w', 'e', up, 105, 3), rm('21', 386, 77, 460, 128, 'e', 'w', [1], 121, 3), rm('20', 460, 79, 555, 114, 's', 'e', [1], 467.5));
const N: [string, number, number, Rm['bath']][] = [['61', 593, 635, 'w'], ['63', 635, 673.4, 'e'], ['65', 673.4, 711.8, 'w'], ['67', 711.8, 750.2, 'e'], ['69', 750.2, 788.6, 'w'], ['71', 788.6, 827, 'e'], ['73', 827, 865.4, 'w'], ['75', 865.4, 903.8, 'e'], ['77', 903.8, 942.2, 'w'], ['79', 942.2, 980.6, 'e'], ['81', 980.6, 1019, 'w'], ['83', 1019, 1057, 'e']];
for (const [n, a, b, q] of N) ROOMS.push(rm(n, a, 519, b, 592, 's', q, east, undefined, undefined, n === '61'));
ROOMS.push(rm('85', 1057, 519, 1118, 592, 's', 'w', east, 1103, 4), rm('62', 560, 612, 612, 686, 'n', 'e', [2, 3, 4, 5, 6], 570, 4));
const L: [string, number, number, Rm['bath'], number[]][] = [['64', 612, 651, 'e', [2, 3, 4, 5, 6]], ['66', 651, 690.6, 'w', [2, 3, 4, 5, 6]], ['68', 690.6, 730.2, 'e', [2, 3, 4, 5, 6]], ['70', 730.2, 769.8, 'w', [2, 3, 4, 5, 6]], ['72', 769.8, 809.4, 'e', east], ['74', 809.4, 849, 'w', east], ['76', 849, 888.6, 'e', east], ['78', 888.6, 928.2, 'w', east], ['80', 928.2, 967.8, 'e', east], ['82', 967.8, 1007.4, 'w', east], ['84', 1037.6, 1077.6, 'e', east], ['86', 1077.6, 1118, 'w', east]];
for (const [n, a, b, q, f] of L) ROOMS.push(rm(n, a, 612, b, 686, 'n', q, f));
ROOMS.push(rm('50', 102, 475, 159, 549, 's', 'w', west, 147, 4));
([['48', 159, 200, 'e', west], ['46', 200, 238.6, 'w', west], ['44', 238.6, 277.4, 'e', west], ['42', 277.4, 316, 'w', [3, ...west]], ['40', 316, 354.6, 'e', [3, ...west]], ['38', 354.6, 394.6, 'w', [3, ...west]]] as [string, number, number, Rm['bath'], number[]][]).forEach(([n, a, b, q, f]) => ROOMS.push(rm(n, a, 475, b, 549, 's', q, f, undefined, undefined, n === '48' || n === '38')));
([['47', 135, 174.6, 'e', west], ['45', 204.8, 243.2, 'e', [3, ...west]], ['43', 243.2, 282.6, 'w', [3, ...west]], ['41', 282.6, 322, 'e', [3, ...west]], ['39', 322, 361.4, 'w', [3, ...west]], ['37', 361.4, 400.8, 'e', [3, ...west]], ['35', 400.8, 440.2, 'w', [3, ...west]], ['33', 440.2, 479.6, 'e', [3, ...west]], ['31', 479.6, 519, 'w', [3, ...west]]] as [string, number, number, Rm['bath'], number[]][]).forEach(([n, a, b, q, f]) => ROOMS.push(rm(n, a, 568, b, 643, 'n', q, f)));
export const NUM = (f: number, n: string) => `${f + 1}${n}`;
/** Rooms that stand open to visitors: floor, number, how they are lived in. */
export type Kind = 'double' | 'plus' | 'triple' | 'single' | 'studio' | 'suite3' | 'suite4';
export const OPEN: { f: number; n: string; k: Kind }[] = [
  { f: 1, n: '10', k: 'double' }, { f: 1, n: '05', k: 'single' }, { f: 1, n: '76', k: 'studio' }, { f: 2, n: '08', k: 'triple' }, { f: 2, n: '15', k: 'plus' }, { f: 2, n: '62', k: 'suite4' }, { f: 3, n: '35', k: 'triple' }, { f: 4, n: '19', k: 'plus' }, { f: 4, n: '21', k: 'suite4' }, { f: 4, n: '20', k: 'suite3' },
  { f: 5, n: '63', k: 'double' }, { f: 5, n: '85', k: 'suite4' }, { f: 6, n: '47', k: 'single' }, { f: 6, n: '77', k: 'triple' }, { f: 7, n: '05', k: 'triple' }, { f: 7, n: '20', k: 'suite3' }, { f: 7, n: '42', k: 'triple' },
];
export const roomOf = (f: number, n: string) => ROOMS.find(r => r.n === n && r.f.includes(f))!;

// ---------------- stairs and elevators
/** Stairs: box, floors joined, which way the first flight climbs, the wall it hugs. */
export interface Stair { b: Box; from: number; to: number; ax: 'x' | 'z'; s: 1 | -1; side: 1 | -1; n: string }
export const ST1 = at(480, 489.5, 553, 518), ST2 = at(480, 114, 555, 142), ST3 = at(174.6, 568, 204.8, 643), ST3A = at(135.5, 585.5, 206, 613), ST4 = at(1007.4, 612, 1037.6, 686);
export const STAIRS: Stair[] = [{ n: 'ST1', b: ST1, from: 1, to: 7, ax: 'x', s: 1, side: -1 }, { n: 'ST2', b: ST2, from: 1, to: 7, ax: 'x', s: 1, side: -1 }, { n: 'ST3', b: ST3, from: 3, to: 7, ax: 'z', s: 1, side: -1 }, { n: 'ST3', b: ST3A, from: 2, to: 3, ax: 'x', s: -1, side: 1 }, { n: 'ST4', b: ST4, from: 0, to: 6, ax: 'z', s: 1, side: -1 }];
/** Elevators 351 and 350: middle of the car door. */
export const LIFTS = [{ x: X(422), z: Z(506), r: Math.PI / 2, fl: [0, 1, 2, 3, 4, 5, 6, 7] }, { x: X(422), z: Z(533), r: Math.PI / 2, fl: [0, 1, 2, 3, 4, 5, 6, 7] }], SHAFT = at(395, 490, 422, 549);
/** The timber steps down into the MILL: hole in the hall's floor. The stair to walk on runs along its north side and ends a little past it. */
export const BLEACH = at(697, 613, 766, 648), WALK = 1.5, RUN = 7.65;

// ---------------- the big rooms
export const CORN = at(460, 114, 480, 489.5), ALC = at(460, 96, 499, 114), LOBBY = at(422, 489.5, 480, 549.5), CORE = at(557, 592, 1118, 612), NOOK = at(557, 519, 593, 592);
export const CORW = (f: number) => at(f === 3 ? 174.6 : 134.5, 549, 557, 568);
export const LW = at(65, 550, 134.5, 618.5), LE = at(1118, 578.5, 1167.5, 674.5), STUDYN = at(442, 45, 499, 96), STUDYS = at(393, 435.2, 460, 489.5);
export const LAUNDRY = at(193, 475, 287, 575), LAUNP = at(287, 549.5, 332, 568), LOUNGE2 = at(288, 480, 362, 549.5), LOUNGE2B = at(362, 480, 383, 509.5), KITCH2 = at(362, 509.5, 389, 549.5), WEST2 = at(332, 549.5, 422, 570), WC2 = at(340, 570, 371, 594), BIKE1 = at(207, 580, 340, 618), BIKE2 = at(340, 594, 371, 618), BIKE3 = at(371, 570, 420, 618), CORE2 = at(422, 549.5, 557, 571), SOUTH2 = at(422, 571, 461, 605), MUSIC1 = at(461, 571, 492.5, 616), MUSIC2 = at(492.5, 571, 521, 616);
export const COLLAB = at(584, 623, 653, 685), HALL2 = at(653, 612, 692, 661), STEPS = at(692, 612, 766, 661);
export const MEET1 = at(109, 480, 157, 543), LINK3 = at(142, 543, 157, 553), MAIN = at(157, 480, 272, 553), KITCHEN = at(272, 480, 335, 553), MEET2 = at(335, 480, 393, 553), WALK3 = at(142, 553, 242, 585.5), NICHE3 = at(109, 564, 142, 585.5), SOUTH3 = at(242, 553, 334, 620), HALL3 = at(334, 553, 397, 573), CORE3 = at(397, 549.5, 557, 573), RLO = at(334, 573, 522, 620), VEST3 = at(206, 585.5, 242, 615), WC3A = at(109, 543, 142, 564), WC3B = at(109, 585.5, 135.5, 618);
export const LOUNGE4 = [at(107, 479, 157, 550), at(107, 550, 174.6, 578), at(107, 578, 135.5, 613)];
export const MILL = at(687, 519, 938.5, 684), MILL2 = at(938.5, 594, 1007.4, 684), MILL3 = at(1007.4, 594, 1037, 612), CORB = at(489.5, 524, 687, 541), LOBB = at(422, 490, 489.5, 549), WCB1 = at(638, 546, 662, 575), WCB2 = at(662, 546, 686, 575), PASSB = at(638, 575, 687, 590);
export const MANAGER = at(938.5, 559, 976, 594), BSL1 = at(938.5, 519, 1033.5, 559), BSL1B = at(976, 559, 1033.5, 594), ALCB = at(1033.5, 519, 1058, 549), EQUIP = at(1033.5, 549, 1070, 590), BSL2 = at(1070, 549, 1106, 590), MEETB = at(1037, 595, 1111, 684), STOREB = at(688.5, 649, 766, 684);

// ---------------- windows of the bedrooms
export interface Win { k: 'n' | 's' | 'e' | 'w'; a: number; b: number }
/** Tall narrow windows in the lounge's walnut wall. */
export const SLOTS = [173, 189, 205, 221, 237, 253];
/** Sill and head of a bedroom window above the floor. */
export const SILL = .35, HEAD = 2.5;
/** The outer wall of a room and the windows in it on floor f. From one floor to the next they step sideways by their own width, which makes the chequered fronts. */
export const STEP = .62;
export function wins(r: Rm, f: number): Win[] {
  const b = r.b, k = r.cor === 'e' ? 'w' : r.cor === 'w' ? 'e' : r.cor === 'n' ? 's' : 'n', m = (a: number, c: number, w = .8): [number, number] => [(a + c) / 2 - w, (a + c) / 2 + w], along = k === 'n' || k === 's' ? [b[0], b[2]] : [b[1], b[3]];
  if (r.n === '21' && r.f.length > 1) return [{ k: 'n', a: X(395), b: X(411) }, { k: 'n', a: X(418), b: X(434) }, { k: 'w', a: Z(64), b: Z(80) }];
  if (r.n === '20' && r.f.length > 1) return [{ k: 'n', a: X(519), b: X(535) }, { k: 'e', a: Z(62), b: Z(78) }]; if (r.n === '21') return [{ k: 'w', a: Z(84), b: Z(100) }, { k: 'n', a: X(412), b: X(428) }]; if (r.n === '20') return [{ k: 'n', a: X(490), b: X(506) }, { k: 'e', a: Z(87), b: Z(103) }];
  if (r.suite) { const q = (along[1] - along[0]) / 4; return [-1, 1].map(s => ({ k, a: (along[0] + along[1]) / 2 + s * q - .7, b: (along[0] + along[1]) / 2 + s * q + .7 })) as Win[]; }
  const [a, c] = m(along[0], along[1], .6), d = f % 2 ? STEP : -STEP; return [{ k, a: a + d, b: c + d }];
}

// ---------------- light volumes
const box = (n: string, b: Box, y0: number, y1: number, s: number): { n: string; a: V3; b: V3; s: number } => ({ n, a: [b[0], y0, b[1]], b: [b[2], y1, b[3]], s });
export const ZONES: ReturnType<typeof box>[] = [], ZI: Record<string, number> = {};
const zone = (n: string, b: Box, y0: number, y1: number, s: number) => { ZI[n] = ZONES.length; ZONES.push(box(n, b, y0, y1, s)); };
zone('mill', at(687, 519, 1113, 686), .1, 4.4, 1.35); zone('base', at(422, 490, 687, 591), .1, 4.4, 1.5);
for (const f of all) { const y = FLOORS[f], c = CEIL[f]; zone('n' + f, at(388, f === 1 ? 105 : 46, 480, 550), y + .1, c - .05, 1.35); if (f !== 2) zone('w' + f, f === 1 ? at(193, 476, 557, 618) : f === 3 ? at(107, 479, 557, 614) : at(66, 549, 557, 618), y + .1, c - .05, 1.35); if (f < 7) zone('e' + f, at(557, 519, 1167, 675), y + .1, c - .05, 1.5); }
zone('main', at(109, 480, 557, 620), 8.1, 13.5, 1.35); zone('pav', at(581, 612, 766, 681), 5.1, 7.9, 1.3);
zone('st1', ST1, 5.1, 25.5, 1.2); zone('st2', ST2, 5.1, 25.5, 1.2); zone('st3', at(135.5, 568, 206, 643), 8.1, 25.5, 1.25); zone('st4', ST4, .1, 22.5, 1.2);
for (const o of OPEN) zone(NUM(o.f, o.n), roomOf(o.f, o.n).b, FLOORS[o.f] + .1, CEIL[o.f] - .05, .95);
const inb = (b: Box, x: number, z: number, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
const DORMS = OPEN.map(o => ({ f: o.f, b: roomOf(o.f, o.n).b, i: ZI[NUM(o.f, o.n)] }));
/** Which floor a height belongs to. */
export const floorOf = (y: number) => { for (let f = 7; f > 0; f--) if (y > FLOORS[f] - .35) return f; return 0; };
export function zoneAt(x: number, y: number, z: number): number {
  const f = floorOf(y); if (inb(ST1, x, z) && f) return ZI.st1; if (inb(ST2, x, z) && f) return ZI.st2; if (inb(ST4, x, z) && f < 7) return ZI.st4; if (f > 1 && (inb(ST3, x, z) && f > 2 || inb(ST3A, x, z) && y < 10.9 || inb(ST3A, x, z) && f === 3 && x > ST3[0] - .1)) return ZI.st3;
  if (!f) return x > X(687) - .05 ? ZI.mill : ZI.base; for (const d of DORMS) if (d.f === f && inb(d.b, x, z)) return d.i;
  if (f === 1 && z > Z(612) && x > X(580.5) && x < X(766.5)) return ZI.pav; if (x > X(557)) return ZI['e' + Math.min(f, 6)]; if (z < Z(549.5) && x > X(393.5) && x < X(480.5) || z < Z(473)) return ZI['n' + f];
  if (f === 2 || f === 3 && x > X(156.5) && x < X(273) && z < Z(549)) return ZI.main; return ZI['w' + f];
}
export const cells = (z: { a: V3; b: V3; s: number }) => [0, 1, 2].map(i => Math.max(2, Math.round((z.b[i] - z.a[i]) / z.s) + 1)) as V3;
export { inb };

// ---------------- ways in
/** Outer doors: middle, turn (the way they face), width, floor. */
export const DOORS: { n: string; x: number; z: number; r: number; w: number; f: number }[] = [
  { n: 'main', x: X(224), z: Z(615), r: 0, w: 1.9, f: 2 }, { n: 'lobby', x: X(439.7), z: Z(605), r: 0, w: 1.9, f: 1 }, { n: 'mill', x: X(672), z: Z(661), r: 0, w: 1.9, f: 1 },
  { n: 'court', x: X(983), z: Z(686), r: 0, w: 1.05, f: 0 }, { n: 'exit', x: X(1026), z: Z(686), r: 0, w: 1.05, f: 0 }, { n: 'north', x: X(662.5), z: Z(522), r: Math.PI, w: 1.05, f: 0 },
];

/** Where the building stands on the hill, at the level of its lowest walls and a little inside them. The surveyed ground runs on under the house and here and there above its floors, so it is not drawn in these boxes. */
export const FOOT: Box[] = [at(385, 79, 556, 549), at(107, 476, 556, 604), at(107, 604, 421, 614.4), at(462, 604, 556, 614.4), at(557, 519, 1117, 611), at(557.6, 611, 654.4, 687), at(654.4, 611, 766, 660.4), at(766, 611, 1117, 685.4)];
/** Shader test for a point of the ground plane. */
export const FOOTGLSL = `{vec2 q=vWP.xz-vec2(${ORIGIN[0].toFixed(3)},${ORIGIN[1].toFixed(3)});if(dot(q,q)<16900.){q=vec2(q.x*${C.toFixed(7)}+q.y*${S.toFixed(7)},q.y*${C.toFixed(7)}-q.x*${S.toFixed(7)});${FOOT.map(b => `if(q.x>${b[0].toFixed(2)}&&q.y>${b[1].toFixed(2)}&&q.x<${b[2].toFixed(2)}&&q.y<${b[3].toFixed(2)})discard;`).join('')}}}`;
/** Vertex shader: no rain (`v`) where `r`, a place in the world, is under this roof. */
export const DRYGLSL = `{vec2 q=r.xz-vec2(${ORIGIN[0].toFixed(3)},${ORIGIN[1].toFixed(3)});if(dot(q,q)<16900.&&r.y<${(GY + 25.6).toFixed(2)}){q=vec2(q.x*${C.toFixed(7)}+q.y*${S.toFixed(7)},q.y*${C.toFixed(7)}-q.x*${S.toFixed(7)});${FOOT.map(b => `if(q.x>${b[0].toFixed(2)}&&q.y>${b[1].toFixed(2)}&&q.x<${b[2].toFixed(2)}&&q.y<${b[3].toFixed(2)})v=0.;`).join('')}}}`;
