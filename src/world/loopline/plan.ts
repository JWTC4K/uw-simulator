/** The two light volumes every tunnel piece and every carriage of the Loop share: a 12 m length of bored tunnel round the track, and the inside of one car. */
import type { V3 } from '../suzzallo/mesh';
/** Length of one tunnel piece; where the car stands while it is lit. */
export const PIECE = 12, CARX = 100;
export const ZONES: { n: string; a: V3; b: V3; s: number }[] = [{ n: 'tube', a: [-2.9, -1.0, -6], b: [2.9, 5.0, 6], s: .5 }, { n: 'car', a: [CARX - 1.3, .3, -14.2], b: [CARX + 1.3, 2.85, 14.2], s: .32 }];
export const cells = (z: { a: V3; b: V3; s: number }) => [0, 1, 2].map(i => Math.max(2, Math.round((z.b[i] - z.a[i]) / z.s) + 1)) as V3;
export const zoneAt = (x: number, _y?: number, _z?: number) => x > 50 ? 1 : 0;
