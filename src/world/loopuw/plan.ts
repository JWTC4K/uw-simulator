/** University of Washington Station of the Loop: light volumes and the measurements everything else hangs on, from the published floor plans and section of the station (docs/THE_LOOP.md). Local frame: x east, z south, y up from the platform, turned a little so that z follows the tracks. */
import type { V3 } from '../suzzallo/mesh';
/** Floors: lower and upper mezzanine, street, footbridge. */
export const LM = 7.8, UM = 20, ST = 30, BR = 36, ROOF = 41.6, CEIL = 24.6, PC = 6.2;
/** Half width of the station box and of its wider northern end, where that starts, and the ends. */
export const HX = 9.9, HXN = 11.9, ZN = -40.8, Z0 = -82, Z1 = 100, P0 = -54.3, P1 = 61.6, EDGE = 4.72;
/** The great chamber round the escalators, and the upper mezzanine round that. */
export const CX = 6.2, C0 = -12.9, C1 = 20.4, U0 = -27, U1 = 43, UX0 = -14.7, UX1 = 8.8;
/** Glass house at street level: main bar, lift tower, wing over the street escalators. */
export const BAR = [-10.2, -19.5, -2.5, 34], TOWER = [-2.5, -1.9, 1.65, 9.0], WING = [-14.7, 9, -10.2, 37];
/** Feet of the escalators: street, bridge, and the pair of banks in the chamber. */
export const SF = 6.3, BF = 36, AF = 11.2, BFT = -4, PS = 37.5, PN = -29.4;
export const DOORS: { z: number; ax: 'x' | 'z'; at: number; c: number; w: number; y: number; n: 1 | -1 }[] = [{ z: 1, ax: 'x', at: WING[3], c: -12.5, w: 3.4, y: ST, n: 1 }, { z: 1, ax: 'z', at: BAR[0], c: -8.4, w: 3.2, y: ST, n: -1 }, { z: 1, ax: 'z', at: TOWER[2], c: 3.55, w: 2.6, y: ST, n: 1 }, { z: 1, ax: 'x', at: BAR[1], c: -6.4, w: 3.6, y: BR, n: -1 }];
export const ZONES: { n: string; a: V3; b: V3; s: number }[] = [{ n: 'hall', a: [-15.1, -1.2, -82.4], b: [12.3, 25, 100.4], s: 1.75 }, { n: 'house', a: [-15.1, 19.6, -19.9], b: [2.1, 42, 43.4], s: 1.35 }];
export const cells = (z: { a: V3; b: V3; s: number }) => [0, 1, 2].map(i => Math.max(2, Math.round((z.b[i] - z.a[i]) / z.s) + 1)) as V3;
export const zoneAt = (x: number, y: number, z: number) => y > 25.4 && z > -20.5 && z < 40 ? 1 : (void x, 0);
