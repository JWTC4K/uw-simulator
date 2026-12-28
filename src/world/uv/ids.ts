/** Buildings of the survey that the University Village model replaces, and two kiosks that are gone. */
export const UV = new Set([232, 233, 234, 34, 227, 3841, 230, 35, 4095, 240, 4088, 4089, 4090, 4150, 4154, 228, 3842, 4534, 4246, 4247, 4340, 4341, 4539, 4563, 239, 31, 3905, 32, 3848]);
/** Roof decks of the garages: height, then rows of stalls as x0, z0, x1, z1. Cars park nose to nose on both sides of a row. */
export const DECKS: Record<'south' | 'north' | 'west' | 'qfc', { y: number; rows: [number, number, number, number][] }> = {
  south: { y: 27.4, rows: [[448, -389, 564, -389], [448, -409, 564, -409]] },
  north: { y: 28.9, rows: [[495, -734, 575, -734], [495, -752, 575, -752], [495, -766, 575, -766]] },
  west: { y: 21.3, rows: [[372, -596, 372, -690], [390, -596, 390, -690]] },
  qfc: { y: 13.45, rows: [[652, -550, 716, -550], [652, -568, 716, -568], [652, -588, 716, -588], [652, -612, 698, -612], [652, -632, 698, -632], [652, -652, 698, -652], [652, -672, 692, -672]] },
};
