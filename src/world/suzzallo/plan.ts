/** Suzzallo Library inside: where things stand. Measured from the floor plans that the UW Libraries publish, fitted to the building's surveyed outline (to within about a metre), and from public photographs.
 *  Local frame, in metres: x runs into the building from the west front, z along the front (south is positive), y up from the first floor, which is level with the terrace. */
import type { V3 } from './mesh';
/** West front corners in the world, as in landmarks.ts. */
const A = [-224.36, 204.08], B = [-235.23, 269.44], LEN = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / LEN, uz = (B[1] - A[1]) / LEN;
export const ORIGIN = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2] as const, TURN = Math.atan2(ux, uz), COS = uz, SIN = -ux;
export const toWorld = (x: number, z: number): [number, number] => [ORIGIN[0] + x * COS + z * ux, ORIGIN[1] + x * SIN + z * uz];
export const toLocal = (x: number, z: number): [number, number] => { const a = x - ORIGIN[0], b = z - ORIGIN[1]; return [a * COS + b * SIN, a * ux + b * uz]; };

/** Third floor, and the storey height of the 1963 wing. Its first floor lies five steps below the old building's. */
export const F3 = 7.9, STOREY = 4.36, LOW = F3 - 2 * STOREY;
/** Floors of the wing: ground, first, second, third, fourth. */
export const FLOORS = [LOW - STOREY, LOW, LOW + STOREY, F3, F3 + STOREY], WINGH = 3.15;

/** Reading Room: eleven bays. half is the distance from the middle to the face of the shafts, wall to the wall between them, glass to the windows. */
export const RR = { cx: 9.7, P: 5.44, N: 11, half: 7.55, wall: 8.35, glass: 8.72, sill: 3.7, spring: 9.6, rise: 2.75, hw: 1.55, imp: 9.8, beam: 5, beamY: 16.6, top: 19.4, apse: [[-4.75, 0], [-2.4, 5.1], [2.4, 5.1], [4.75, 0]] as [number, number][], doorZ: 5.44 };
export const RZ = RR.P * RR.N / 2;
/** Grand Stair Hall: the apse walls (north half), columns, and the well. */
export const SH = { x0: 18.7, x1: 31, z: 6.2, apse: [[18.7, 7.2], [20.1, 10.3], [23, 11.9], [27, 11.9], [30.3, 10.4], [31.2, 9.9]] as [number, number][], cols: [[22, 6.5], [27.8, 6.5], [31, 9.5]] as [number, number][], top: F3 + 14.2 };

export interface Wall { a: [number, number]; b: [number, number]; t?: number; glass?: boolean; low?: number }
export interface Door { x: number; z: number; /** Turn of the leaf: 0 faces z, 90 degrees faces x. */ r: number; s?: string; w?: number; two?: boolean; glass?: boolean; lift?: boolean }
export interface Stack { x0: number; z0: number; x1: number; z1: number; /** The rows run along x or z. */ d: 'x' | 'z'; gap?: number; s?: string; h?: number }
export interface Seat { x: number; z: number; r: number; k: 'long' | 'round' | 'carrel' | 'pc'; }
export interface Sign { x: number; y?: number; z: number; r: number; s: string; w?: number }
export interface Floor { walls: Wall[]; doors: Door[]; cols: [number, number][]; stacks: Stack[]; seats: Seat[]; signs: Sign[]; holes: [number, number][][]; steel?: boolean; desk?: [number, number, number]; cases?: [number, number, number][]; copiers?: [number, number, number][] }
const w = (...p: number[]): Wall[] => { const o: Wall[] = []; for (let i = 0; i + 3 < p.length; i += 2) o.push({ a: [p[i], p[i + 1]], b: [p[i + 2], p[i + 3]] }); return o; };
const H = Math.PI / 2;
/** The outside wall of the wing, the same on every floor. */
export const SHELL: [number, number][] = [[18.4, -32], [55.6, -32], [55.6, -20], [97.2, -20], [97.2, -2.6], [97.2, 3.2], [97.2, 20.6], [64.8, 20.6], [64.8, 17.2], [61.5, 17.2]];
/** Lift lobby, service rooms, stair core and shaft. */
const core = (f: number): Floor => ({
  walls: [...w(48.3, 11, 48.3, 3.2, 50.9, 3.2), ...w(53, 3.2, 53.4, 3.2), ...w(55.5, 3.2, 55.8, 3.2), ...w(57.7, 3.2, 62, 3.2), ...w(62, 3.2, 62.6, 3.2), ...w(64.1, 3.2, 65.2, 3.2), ...w(66.7, 3.2, 70.7, 3.2), ...w(62, 3.2, 62, 12.6, 70.7, 12.6, 70.7, 3.2), ...w(67.6, 3.2, 67.6, 12.6), ...w(48.3, 8.4, 59.8, 8.4, 59.8, 13, 61.5, 17.2)],
  doors: [{ x: 51.95, z: 3.25, r: 0, w: 1.9, lift: true, two: true }, { x: 54.45, z: 3.25, r: 0, w: 1.9, lift: true, two: true }, { x: 56.75, z: 3.25, r: 0, w: 1.7, lift: true, two: true }, { x: 60, z: 3.1, r: 0 }, { x: 69, z: 3.1, r: 0 }],
  cols: [[88.3, -14.8], [88.3, -9], [88.3, 8.5], [88.3, 14.5], [76.5, 14.8], [44.2, -26.5], [50, -26.5], [56.3, -14.8], [61.9, -14.8], [76.5, -14.8], [50, -14.8], [44.2, -14.8]], stacks: [], seats: [], signs: [{ x: 54.4, y: 2.72, z: 3.05, r: Math.PI, s: 'Elevators', w: 1.5 }, { x: 64.6, y: 2.72, z: 3.05, r: Math.PI, s: 'Stairs', w: 1.1 }, { x: 61.2, y: 1.7, z: 3.05, r: Math.PI, s: ['Ground', 'First', 'Second', 'Third', 'Fourth'][f] + ' Floor', w: 1.1 }], holes: []
});
const join = (a: Floor, b: Partial<Floor>): Floor => ({ ...a, ...b, walls: [...a.walls, ...(b.walls ?? [])], doors: [...a.doors, ...(b.doors ?? [])], cols: [...a.cols, ...(b.cols ?? [])], stacks: b.stacks ?? [], seats: b.seats ?? [], signs: [...a.signs, ...(b.signs ?? [])], holes: b.holes ?? [] });
/** The octagon of steel columns between the stair hall and the wing: pairs, as in the plan. */
export const STEEL: [number, number][] = [[34.5, -5.7], [32, -3.1], [32, 3.9], [34.5, 6.3], [42, 6.3], [44.4, 3.9], [44.4, -3.1], [42, -5.7]];
const rooms = (x0: number, step: number[], z0: number, z1: number, names: string[], up: boolean): Partial<Floor> => { const W: Wall[] = [], D: Door[] = []; let x = x0; W.push(...w(x, z0, x, z1)); step.forEach((s, i) => { W.push(...w(x, z1, x + s, z1), ...w(x + s, z0, x + s, z1)); D.push({ x: x + .75, z: z1, r: up ? 0 : Math.PI, s: names[i] }); x += s; }); return { walls: W, doors: D }; };
const two = (...p: Partial<Floor>[]): Partial<Floor> => p.reduce((a, b) => ({ ...a, ...b, walls: [...(a.walls ?? []), ...(b.walls ?? [])], doors: [...(a.doors ?? []), ...(b.doors ?? [])], stacks: [...(a.stacks ?? []), ...(b.stacks ?? [])], seats: [...(a.seats ?? []), ...(b.seats ?? [])], signs: [...(a.signs ?? []), ...(b.signs ?? [])] }));
const seats = (k: Seat['k'], r: number, ...p: number[]): Seat[] => { const o: Seat[] = []; for (let i = 0; i < p.length; i += 2) o.push({ k, r, x: p[i], z: p[i + 1] }); return o; };
/** Openings in the slabs: the well of the stair hall and the light court of the octagon. */
const WELL: [number, number][] = [[18.4, -12.4], [31.2, -12.4], [31.2, 12.4], [18.4, 12.4]], COURT: [number, number][] = [[31.2, -9.9], [40, -9.9], [40, -5.6], [42, -5.6], [44.4, -3.1], [44.4, 3.9], [42, 6.3], [41.8, 6.3], [41.8, 10.9], [31.2, 10.9]];
const STAIRHOLE: [number, number][] = [[62.2, 6], [67.4, 6], [67.4, 12.4], [62.2, 12.4]];
/** Partitions behind the north apse: offices, a lift shaft and a duct. */
const north = w(23, -12.2, 23, -17.7, 30, -17.7, 30, -14.2, 35, -14.2, 35, -10, 31.2, -10), court = w(31, 10.9, 36, 10.9, 41.6, 10.9, 41.6, 11, 48.3, 11);

export const PLAN: Floor[] = [
  join(core(0), two({ // ground: Government Publications, Maps, Microforms and Newspapers
    walls: [...w(18.4, 2.2, 30.4, 2.2, 30.4, 3.6, 33.6, 6.6, 33.6, 11, 48.3, 11), ...w(18.4, -.6, 30.3, -.6, 30.3, -10, 38, -10, 38, -22, 23, -22, 23, -32), ...w(18.4, -.6, 18.4, 2.2), ...w(73.2, 3.2, 73.2, 20.6)],
    doors: [{ x: 18.5, z: .8, r: H, two: true, w: 1.9, s: 'Gov Pubs Stacks' }, { x: 24, z: -.6, r: 0, s: 'G004' }, { x: 24, z: 2.2, r: Math.PI, s: 'G003' }, { x: 38, z: -18, r: H, s: 'G051' }, { x: 72, z: 3.1, r: 0, s: 'G070B' }], steel: true, desk: [81, -3.6, 0],
    stacks: [{ x0: 58, z0: -18.6, x1: 86, z1: -8.5, d: 'z', s: 'Government Publications' }, { x0: 40.5, z0: -30.6, x1: 54, z1: -16.4, d: 'z', s: 'Newspapers' }, { x0: 75, z0: 6, x1: 86.5, z1: 19, d: 'z', s: 'Maps', h: 1.35 }], seats: [...seats('long', 0, 60, -4.5, 66, -4.5, 72, -4.5, 92.5, -16, 92.5, -12, 92.5, 7, 92.5, 11, 92.5, 15), ...seats('pc', 0, 47, -10, 52, -10)],
    signs: [{ x: 74, y: 2.6, z: -7.6, r: 0, s: 'Government Publications   Maps   Microforms', w: 4.6 }], copiers: [[46.6, 9.6, Math.PI]]
  })),
  join(core(1), two({ // first: reference, curriculum materials, folios, circulation
    walls: [...w(31.2, -6.4, 32, -3.1), ...w(35, -14.2, 35, -6), ...w(35, 6.7, 41.6, 6.7), ...w(43.8, 6.7, 48.3, 6.7), ...w(41.6, 6.7, 41.6, 11, 48.3, 11), ...w(31.2, 8, 32.4, 5), ...north, ...w(35, -14.2, 35, -19, 30, -19, 30, -17.7), ...w(70.7, 3.2, 72, 3.2), ...w(73.8, 3.2, 78.6, 3.2), ...w(89.4, 3.2, 97.2, 3.2), ...w(35, 6.7, 31.2, 10.9)],
    doors: [{ x: 72.9, z: 3.2, r: Math.PI, two: true, w: 1.8, s: '170', glass: true }, { x: 42.7, z: 6.7, r: Math.PI, s: 'Restrooms' }, { x: 26.5, z: -17.7, r: Math.PI, s: '157' }, { x: 32.5, z: -19, r: Math.PI, s: '159' }, { x: 45.5, z: 6.6, r: Math.PI, s: 'Offices 122 to 141', two: true, w: 1.7 }], steel: true, desk: [54.5, -7.2, 1],
    stacks: [{ x0: 38, z0: -30.6, x1: 54, z1: -20.5, d: 'z', s: 'Folios' }, { x0: 58, z0: -18.5, x1: 65, z1: -8.5, d: 'z', s: 'Reference' }, { x0: 24.5, z0: -30.6, x1: 36, z1: -20.5, d: 'z', s: 'Curriculum Materials' }, { x0: 38, z0: -18.6, x1: 47, z1: -12.4, d: 'z', h: 1.35, s: 'Reference' }],
    seats: [...seats('long', 0, 62, -4.6, 68, -4.6, 74, -4.6, 80, -4.6, 93, -11.4), ...seats('pc', 0, 70, -10.4, 76, -10.4, 82, -10.4), ...seats('round', 0, 39, -8.6, 51, -13, 51.5, -17)],
    signs: [{ x: 54.5, y: 2.62, z: -5.7, r: 0, s: 'Reference Desk', w: 2.2 }, { x: 84, y: 2.72, z: 3, r: Math.PI, s: 'Circulation   Returns', w: 2.6 }], holes: [STAIRHOLE], copiers: [[96.2, -7.2, -H], [96.2, -5.4, -H], [44.2, -6.6, 0]], cases: [[49.6, 2.4, Math.PI], [75.4, 2.4, Math.PI]]
  }, rooms(66.2, [2.8, 3, 3, 4.4, 4.3, 4.3, 3], -20, -14.4, ['161', '162', '163', '164', '165', '166', '167'], true), rooms(72.6, [4.4, 3, 4.4, 4.2], 20.6, 16, ['170D', '170C', '170B', '170A'], false))),
  join(core(2), two({ // second: stacks PB to PR, offices round 260
    walls: [...north, ...w(31.2, -10, 40, -10), ...court, ...w(66.7, -20, 66.7, -14), ...w(66.7, -12.2, 66.7, -8.4, 80.7, -8.4, 80.7, -2.6, 97.2, -2.6), ...w(70.7, 9, 76, 9, 76, 20.6), ...w(39.9, 11, 39.9, 17.2, 61.5, 17.2)],
    doors: [{ x: 66.7, z: -13.1, r: -H, two: true, w: 1.8, s: '260', glass: true }, { x: 92, z: -2.6, r: 0, s: '264' }, { x: 71.6, z: 9, r: Math.PI, s: '272B' }, { x: 26, z: -17.7, r: Math.PI, s: '257' }, { x: 44, z: 11, r: Math.PI, s: 'Restrooms' }],
    stacks: [{ x0: 24.5, z0: -30.6, x1: 54, z1: -19.8, d: 'z', s: 'PB to PN' }, { x0: 45.8, z0: -18, x1: 64.6, z1: -7.6, d: 'z', s: 'PN to PQ' }, { x0: 78, z0: 5.4, x1: 87, z1: 19.2, d: 'z', s: 'PR' }], seats: [...seats('long', 0, 50, -3.6, 56, -3.6, 74, 0, 80.5, .2), ...seats('carrel', H, 96, 6, 96, 8, 96, 10, 96, 12, 96, 14, 96, 16), ...seats('long', 0, 91.8, 12)], signs: [{ x: 45.6, y: 2.6, z: -8, r: -H, s: 'Stacks  PB to PR', w: 2.4 }], holes: [WELL, COURT, STAIRHOLE]
  })),
  join(core(3), two({ // third: the hall opens into the stacks, DS to HA
    walls: [...w(23, -12.2, 23, -17.7, 30, -17.7, 30, -14.2, 38, -14.2, 38, -20, 21.2, -20), ...w(35, -14.2, 35, -10, 31.2, -10), ...w(39.7, -32, 39.7, -21.5, 22.6, -21.5, 22.6, -32), ...court, ...w(39.4, 17.2, 61.5, 17.2), ...w(35.8, 10.9, 35.8, 14.2, 39.4, 19.6), ...w(70.7, 3.2, 80.5, 3.2, 80.5, 4.7), ...w(87.8, 4.7, 87.8, 3.2, 92.6, 3.2), ...w(94.8, 3.2, 97.2, 3.2), ...w(64.8, 17.3, 76.5, 17.3, 76.5, 20.6), ...w(71, 17.3, 71, 20.6)],
    doors: [{ x: 37, z: -14.2, r: 0, two: true, w: 1.5, s: '350' }, { x: 38.3, z: -21.5, r: 0, s: '354' }, { x: 30.6, z: -21.5, r: 0, s: '352' }, { x: 45, z: 11, r: Math.PI, s: 'Restrooms' }, { x: 40.8, z: 17.2, r: Math.PI, two: true, w: 1.7, s: 'Group Study 325 to 338', glass: true }, { x: 68.4, z: 17.3, r: Math.PI, s: '371B' }, { x: 73, z: 17.3, r: Math.PI, s: '371A' }, { x: 93.7, z: 3.2, r: Math.PI, w: 1.6, two: true }],
    stacks: [{ x0: 41.5, z0: -30.6, x1: 54, z1: -9.4, d: 'x', s: 'DS to E' }, { x0: 57.5, z0: -18.6, x1: 86.8, z1: -5.6, d: 'z', s: 'E to GV' }, { x0: 78, z0: 6.4, x1: 87, z1: 19.2, d: 'z', s: 'H to HA' }], seats: [...seats('long', 0, 47.6, -.6, 54.6, -.6, 61.6, -.6, 74, -.4, 80, -.4), ...seats('carrel', H, 96, 6, 96, 8, 96, 10, 96, 12, 96, 14, 96, 16), ...seats('long', 0, 92.6, -16, 92.6, -12.2, 92, 12), ...seats('round', 0, 37, -11, 41, -11.4)],
    signs: [{ x: 41.3, y: 2.62, z: -8.4, r: -H, s: 'Stacks  DS to HA', w: 2.4 }, { x: 33.2, y: 2.68, z: 0, r: H, s: 'Reading Room   Grand Staircase', w: 3.2 }], holes: [WELL, STAIRHOLE], cases: [[45.2, 10, Math.PI], [33.5, 10.2, Math.PI]], copiers: [[60, 2.3, Math.PI]]
  })),
  join(core(4), two({ // fourth: study area over the hall, A to DR
    walls: [...w(23, -12.4, 23, -17.3, 29.8, -17.3, 29.8, -14, 34.9, -14, 34.9, -10, 31.2, -10), ...w(31, 11.1, 48.3, 11.1), ...w(48.3, 11.1, 61.5, 17.2), ...w(67.5, 12.6, 67.5, 20.6), ...w(31.2, -10, 31.2, 11.1), ...w(18.4, -11, 31.2, -12.4), ...w(41.7, 8.4, 47.2, 3.2, 48.3, 3.2)],
    doors: [{ x: 31.3, z: .5, r: H, two: true, w: 2 }, { x: 44, z: 6.2, r: Math.PI * .75, s: 'Restrooms' }, { x: 67.5, z: 14, r: H, s: '470C' }, { x: 26, z: -17.3, r: Math.PI, s: '457' }],
    stacks: [{ x0: 24.5, z0: -30.6, x1: 54, z1: -19.4, d: 'z', s: 'A to BR' }, { x0: 57.5, z0: -18.6, x1: 86.8, z1: -4.4, d: 'z', s: 'BR to D' }, { x0: 73.5, z0: 6, x1: 87, z1: 19.2, d: 'z', s: 'D to DR' }], seats: [...seats('long', 0, 37.4, -2.6, 37.4, 1.2, 37.4, 8.6, 47, -7, 47, -11), ...seats('carrel', H, 96, 6, 96, 8, 96, 10, 96, 12, 96, 14, 96, 16), ...seats('long', 0, 92.6, -12, 92, 12, 53, -1.4), ...seats('round', 0, 38.4, -10.6, 42.4, -13.4)], signs: [{ x: 37, y: 2.62, z: 4.6, r: 0, s: 'Study Area', w: 1.8 }], holes: [WELL, STAIRHOLE]
  }))
];
/** Boxes that share one light volume: name, corners, probe spacing. */
export const ZONES: { n: string; a: V3; b: V3; s: number }[] = [
  { n: 'west', a: [-2.6, -.3, -37], b: [18.6, 7.7, 37], s: 1 }, { n: 'hall', a: [17.6, LOW - .3, -13], b: [45, SH.top + .4, 13], s: 1.1 }, { n: 'room', a: [.4, F3 - .3, -36.8], b: [19, F3 + 20.2, 36.8], s: 1.05 },
  ...FLOORS.map((y, i) => ({ n: 'f' + i, a: [18, y + .3, -32.4] as V3, b: [97.6, y + WINGH - .3, 21] as V3, s: 1.3 }))
];
/** Which light volume a point belongs to. */
export const zoneAt = (x: number, y: number, z: number) => x < 18.55 ? y > F3 - .3 ? 2 : 0 : x < 31.3 && Math.abs(z) < 12.6 && y > LOW - .3 ? 1 : x < 44.4 && z > -10 && z < 11 && y > LOW - .4 && y < F3 - .4 ? 1 : 3 + Math.max(0, Math.min(4, Math.floor((y + .3 - FLOORS[0]) / STOREY)));
export const cells = (z: { a: V3; b: V3; s: number }) => [0, 1, 2].map(i => Math.max(2, Math.round((z.b[i] - z.a[i]) / z.s) + 1)) as V3;
