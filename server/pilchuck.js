// Peaks and Professors: the club takes a student and a professor who cannot stand each other up Mount Pilchuck.
// The team walks a real trail. Five places on it start a moment that everybody on the team sees, and at one of them the whole team has to pull the professor back up.
/** The club's table on Red Square. */
export const BOOTH = { x: -268.5, z: 238.5 };
/** Points on Trail #700 in the game frame, from public/data/pilchuck.json (tools/fetch_pilchuck.py), as far along the trail with its corners cut as STOPS in src/mission/pilchuck/peak.ts says: the register, the old trees, the lunch log, the slab, the first view of Rainier and the fire lookout. */
export const GOALS = [
  { n: 'sign', x: 36154.2, z: -46258 }, { n: 'trees', x: 35996.2, z: -45556.5 }, { n: 'jay', x: 36821.7, z: -45453.2 },
  { n: 'ledge', x: 36946.4, z: -45273.4 }, { n: 'view', x: 37249.6, z: -44883.2 }, { n: 'top', x: 37438.5, z: -44921.7 },
];
export const HIKE_IN_MS = 47000, TOP_MS = 58000, STAY_MS = 180000;
/** How long each moment lasts once it starts. The one at the slab has two parts: the fall, until he is up again, and what they say after. */
export const MOMENT_MS = { trees: 15500, jay: 22000, ledge: 11500, view: 15000 };
/** The fall: when a hand can first reach him, how much one good pull adds, how fast tired arms lose it again (per second), and when the club gets him up without help. */
export const REACH_MS = 6600, PULL = .085, TIRE = .035, SAFE_MS = 26000, PULL_GAP_MS = 110;

export class Hike {
  constructor(tough) { this.tough = tough; this.last = new Map(); }
  static fresh(b, now) { return { ...b, phase: 'intro', runAt: now + HIKE_IN_MS, step: 0, beatAt: 0, signed: [], hands: [], pull: 0, upAt: 0 }; }
  go(M, phase, now) { M.phase = phase; for (const p of M.team) delete p.skip; if (phase === 'moment' || phase === 'catch') M.beatAt = now; if (phase === 'catch') { M.pull = 0; M.hands = []; M.upAt = 0; this.was = now; this.last.clear(); } if (phase === 'win') M.at = now; }
  /** One message from a player on the team. true: tell everyone now. 'soon': tell everyone before long. */
  op(M, me, d, pos, now) {
    const g = GOALS[M.step], near = r => !!pos && !!g && Math.hypot(pos[0] - g.x, pos[2] - g.z) <= r;
    if (d.op === 'sign') { if (M.phase !== 'hike' && M.phase !== 'intro' || M.signed.some(q => q[0] === me.id) || !pos || Math.hypot(pos[0] - GOALS[0].x, pos[2] - GOALS[0].z) > 14) return false; M.signed.push([me.id, me.name]); if (M.step === 0 && M.phase === 'hike') M.step = 1; return true; }
    if (d.op === 'reach' && M.phase === 'hike') {
      if (d.i !== M.step || M.step === 0 || !near(g.n === 'top' ? 24 : 40)) return false;
      this.go(M, g.n === 'top' ? 'win' : g.n === 'ledge' ? 'catch' : 'moment', now); return true;
    }
    if (M.phase === 'catch' && !M.upAt) {
      const t = now - M.beatAt; if (t < REACH_MS) return false;
      if (d.op === 'grab') { if (M.hands.includes(me.id)) return false; M.hands.push(me.id); me.c++; return true; }
      if (d.op === 'pull') { if (!M.hands.includes(me.id) || now - (this.last.get(me.id) ?? 0) < PULL_GAP_MS) return false; this.last.set(me.id, now); M.pull = Math.min(1, M.pull + PULL / this.tough(M.hands.length)); if (M.pull >= 1) { M.upAt = now; return true; } return 'soon'; }
    }
    return false;
  }
  /** The scene that is on ends early. */
  skip(M, now) { if (M.phase === 'intro') { M.runAt = now; this.go(M, 'hike', now); } else if (M.phase === 'moment' || M.phase === 'catch') this.next(M, now); else if (M.phase === 'win') M.at = Math.min(M.at, now - TOP_MS); for (const p of M.team) delete p.skip; }
  next(M, now) { M.step++; M.beatAt = now; this.go(M, 'hike', now); }
  /** true: tell everyone now. 'soon': before long. 'over': the hike is done. */
  tick(M, now) {
    if (M.phase === 'intro' && now >= M.runAt) { this.go(M, 'hike', now); if (M.signed.length) M.step = 1; return true; }
    if (M.phase === 'moment' && now - M.beatAt >= MOMENT_MS[GOALS[M.step].n]) { this.next(M, now); return true; }
    if (M.phase === 'catch') {
      if (M.upAt) { if (now - M.upAt >= MOMENT_MS.ledge) { this.next(M, now); return true; } return false; }
      const dt = Math.max(0, Math.min(500, now - (this.was ?? now))) / 1000; this.was = now; if (now - M.beatAt >= SAFE_MS) { M.pull = 1; M.upAt = now; return true; } if (M.pull > 0) { M.pull = Math.max(0, M.pull - TIRE * dt); return 'soon'; }
    }
    if (M.phase === 'win' && now - M.at > TOP_MS + STAY_MS) return 'over'; return false;
  }
}
