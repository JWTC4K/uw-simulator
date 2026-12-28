/** Campus, the Ave and the U District west of it, and Husky Stadium to the lake: where campus royale is played and where random errands are placed. It does not stop anyone from walking on. */
export const CAMPUS: [number, number][] = [[-704, 332], [-704, -772], [-492, -772], [-484, -372], [-243, -351], [-57, -351], [15, -348], [124, -353], [232, -354], [262, -330], [272, -285], [277, -214], [279, -142], [278, -90], [274, -16], [265, 56], [255, 109], [250, 196], [262, 400], [345, 410], [440, 470], [474, 580], [496, 720], [500, 860], [486, 958], [330, 985], [180, 965], [120, 860], [104, 742], [60, 768], [0, 790], [-70, 802], [-150, 792], [-252, 737], [-374, 645], [-448, 594], [-492, 559], [-480, 526], [-500, 400], [-560, 332]];
/** Everywhere a player can go: the U District, campus, Husky Stadium, the blocks around Greek Row and University Village. The city and the mountains past it are scenery. */
export const ZONE: [number, number][] = [[-1185, -1475], [-1185, 470], [-960, 500], [-800, 660], [-620, 760], [-500, 960], [-320, 1110], [0, 1100], [300, 1130], [500, 1050], [560, 860], [640, 640], [720, 420], [740, -60], [800, -420], [800, -900], [340, -930], [120, -1000], [-425, -1010], [-425, -1475]];
/** Distance to the nearest edge in meters: positive inside, negative outside. */
export function inside(x: number, z: number, PLAY = CAMPUS) {
  let c = false, m = 1e9; for (let i = 0, j = PLAY.length - 1; i < PLAY.length; j = i++) { const [ax, az] = PLAY[i], [bx, bz] = PLAY[j], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; }
  return c ? m : -m;
}
/** The middle of the old campus, which royale games aim for. */
export const CENTER = [-4, 224];
