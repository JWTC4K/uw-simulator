// The Pilchuck hike: the places on the trail where the game starts a scene are the places where the server lets it start.
import fs from 'node:fs';
import { GOALS } from '../server/pilchuck.js';
import { STOPS, soften } from '../src/mission/pilchuck/peak';

/** Within 13 m of a stop the game tells the server that the team is there (Pilchuck.hike), and the server only believes it within 40 m of its own point (Hike.op). Measured along two different lines, those were 109 m apart at the first view of Rainier, and no hike could go on from there. The lookout isn't checked here: its last metres of trail are laid to the foot of the ladder when the mountain is built. */
export function theServerWaitsWhereTheTrailStops() {
  const T = soften(JSON.parse(fs.readFileSync('public/data/pilchuck.json', 'utf8')).trail, 2), S = [0]; for (let i = 1; i < T.length; i++) S.push(S[i - 1] + Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]));
  const at = (s: number) => { const i = S.findIndex(q => q >= s), k = (s - S[i - 1]) / (S[i] - S[i - 1]); return [0, 1].map(j => T[i - 1][j] + k * (T[i][j] - T[i - 1][j])); };
  const far: string[] = []; for (const n of ['trees', 'jay', 'ledge', 'view'] as const) {
    const g = GOALS.find(g => g.n === n)!, p = at(STOPS[n]); let most = 0; for (let s = STOPS[n] - 20; s <= STOPS[n] + 20; s += .5) { const q = at(s); if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 13) most = Math.max(most, Math.hypot(q[0] - g.x, q[1] - g.z)); }
    if (most > 40) far.push(`${n}: up to ${most.toFixed(0)} m from the server's point`);
  }
  if (far.length) throw new Error(far.join('; '));
}
