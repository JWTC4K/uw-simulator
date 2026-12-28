/** U District Station of the Loop: light volumes and the measurements everything else hangs on. Fitted to the published plans and sections of the station (docs/THE_LOOP.md). Local frame: x east, z south, y up from the platform; the platform is 10.3 m wide and 116 m long. */
import type { V3 } from '../suzzallo/mesh';
/** Floors: concourse, south lobby, north lobby. */
export const MZ = 11.4, SL = 21.5, NL = 25.1;
/** Inside faces of the box, and of the open middle part. */
export const X0 = -12.56, X1 = 12.48, Z0 = -60.8, Z1 = 59.95, CN = -32.9, CS = 30.8, LOW = 4.8;
/** Lobbies: x0, z0, x1, z1. */
export const SLOB = [-2.2, 23.3, 11.2, 46.7], NLOB = [-2.2, -63.4, 11.2, -31.5], SOUTHTOP = 25.6, NORTHTOP = 29.6;
/** Doors to the street: [zone, axis, line, middle, width, floor, side the street is on]. */
export const DOORS: { z: number; ax: 'x' | 'z'; at: number; c: number; w: number; y: number; n: 1 | -1 }[] = [{ z: 1, ax: 'z', at: -2.2, c: 36.4, w: 3.4, y: SL, n: -1 }, { z: 1, ax: 'x', at: 46.7, c: 5.2, w: 3.4, y: SL, n: 1 }, { z: 2, ax: 'z', at: -2.2, c: -46.1, w: 3.6, y: NL, n: -1 }];
export const ZONES: { n: string; a: V3; b: V3; s: number }[] = [
  { n: 'hall', a: [-13, -1.2, -61.4], b: [12.9, 22.6, 60.4], s: 1.6 }, { n: 'south', a: [-2.7, 17, 13], b: [11.7, 26, 47.2], s: 1.1 }, { n: 'north', a: [-2.7, 14.5, -63.9], b: [11.7, 30.1, -31], s: 1.1 }];
export const cells = (z: { a: V3; b: V3; s: number }) => [0, 1, 2].map(i => Math.max(2, Math.round((z.b[i] - z.a[i]) / z.s) + 1)) as V3;
export const zoneAt = (x: number, y: number, z: number) => z > 14 && y > 19.6 ? 1 : z < -32.4 && y > 13 ? 2 : (void x, 0);
