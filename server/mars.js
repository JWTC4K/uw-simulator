// Ride Home: whoever the lightning threw onto Mars builds a spaceship with the people who live there, out of campus junk that earlier storms left lying around.
// Everything is measured from the middle of the crater, MARS, in the game's own frame.
export const MARS = { x: 12000, y: 60, z: -9000 };
/** Where people come down, where the locals wait, and the launch pad. */
export const LAND = { x: 6, z: 44 }, CAMP = { x: 0, z: 0 }, PAD = { x: 34, z: -16 };
/** The five things the ship is missing. */
export const PARTS = [
  /** The engine of an old rover that still drives laps. */ { n: 'engine', x: -92, z: 58 },
  /** A lecture hall seat, which the elder sits on. */ { n: 'seat', x: 74, z: 78 },
  /** A soda tank on top of the stepped rock. */ { n: 'tank', x: 118, z: -74 },
  /** A bike rack stuck in a dune. */ { n: 'rack', x: -62, z: -118 },
  /** A bus stop sign inside a dust devil. */ { n: 'sign', x: 18, z: 146 },
];
export const ENGINE = 0, SEAT = 1, TANK = 2, RACK = 3, SIGN = 4;
/** Pulls it takes to free the rack, and how often one person's pull counts. The locals pull too. */
export const TUGS = 26, TUG_GAP_MS = 90, TUG_HELP = 1.6;
/** Shares of the tank that one good pump adds, and what the locals add per second. */
export const PUMP = .022, PUMP_HELP = .012;
/** Everybody has this long to climb in once the first one has. The ones left standing are carried in. */
export const BOARD_MS = 15000;
export const FLY_MS = 33000, HOME_MS = 17000, GRAB = 4.2;
/** Where the ship comes down: Red Square. */
export const DOWN = { x: -285, z: 232 };
/** Where the rover is, now in ms. [x, z, heading] */
export function rover(now) { const a = now / 52000 * Math.PI * 2 % (Math.PI * 2), P = PARTS[0]; return [P.x + Math.cos(a) * 42, P.z + Math.sin(a) * 26, Math.atan2(-Math.sin(a) * 42, Math.cos(a) * 26)]; }
/** Where the middle of the dust devil is. */
export function devil(now) { const a = now / 41000 * Math.PI * 2 % (Math.PI * 2), P = PARTS[4]; return [P.x + Math.cos(a) * 24 + Math.cos(a * 3) * 5, P.z + Math.sin(a) * 20]; }
/** Where a part waits to be picked up. */
export function partAt(i, now) { if (i === ENGINE) return rover(now); if (i === SIGN) return devil(now); return [PARTS[i].x, PARTS[i].z, 0]; }

export class Mars {
  constructor(tough) { this.tough = tough; this.last = new Map(); }
  /** parts: 0 out there, 1 being carried, 2 on the ship. held: who carries each. */
  static fresh(b, now) { return { ...b, phase: 'build', parts: PARTS.map(() => 0), held: PARTS.map(() => ''), tug: 0, fuel: 0, in: [], boardAt: 0, flyAt: 0, startAt: now }; }
  go(M, phase, now) { M.phase = phase; for (const p of M.team) delete p.skip; if (phase === 'fly') { M.flyAt = now; M.in = M.team.map(p => p.id); } if (phase === 'win') M.at = now; }
  op(M, me, d, pos, now) {
    const near = (x, z, r) => !!pos && Math.hypot(pos[0] - MARS.x - x, pos[2] - MARS.z - z) <= r, i = d.i;
    if (M.phase === 'build') {
      if (d.op === 'take') {
        if (!PARTS[i] || M.parts[i] || M.held.includes(me.id) || i === RACK && M.tug < TUGS) return false;
        // moving things have moved on by the time the message is here
        const [x, z] = partAt(i, now); if (!near(x, z, i === ENGINE || i === SIGN ? GRAB + 6 : GRAB + 1.5)) return false; M.parts[i] = 1; M.held[i] = me.id; return true;
      }
      if (d.op === 'drop') { const k = M.held.indexOf(me.id); if (k < 0) return false; this.lose(M, me.id); return true; }
      if (d.op === 'fit') { const k = M.held.indexOf(me.id); if (k < 0 || !near(PAD.x, PAD.z, 9)) return false; M.parts[k] = 2; M.held[k] = ''; me.c++; if (M.parts.every(p => p === 2)) this.go(M, 'fuel', now); return true; }
      if (d.op === 'tug') { if (M.parts[RACK] || M.tug >= TUGS || !near(PARTS[RACK].x, PARTS[RACK].z, GRAB + 1.5) || !this.quick(me, now)) return false; M.tug = Math.min(TUGS, M.tug + 1 / this.tough(M.team.length)); return M.tug >= TUGS || 'soon'; }
    }
    if (M.phase === 'fuel' && d.op === 'pump') { if (!near(PAD.x, PAD.z, 9) || !this.quick(me, now)) return false; M.fuel = Math.min(1, M.fuel + PUMP / this.tough(M.team.length)); if (M.fuel >= 1) { this.go(M, 'board', now); return true; } return 'soon'; }
    if (M.phase === 'board' && d.op === 'board') { if (M.in.includes(me.id) || !near(PAD.x, PAD.z, 9)) return false; M.in.push(me.id); if (!M.boardAt) M.boardAt = now; if (M.in.length >= M.team.length) this.go(M, 'fly', now); return true; }
    return false;
  }
  quick(me, now) { if (now - (this.last.get(me.id) ?? 0) < TUG_GAP_MS) return false; this.last.set(me.id, now); return true; }
  /** Whatever this person carried is back where it came from. */
  lose(M, id) { const k = M.held.indexOf(id); if (k >= 0) { M.held[k] = ''; M.parts[k] = 0; } M.in = M.in.filter(q => q !== id); }
  skip(M, now) { if (M.phase === 'fly') this.go(M, 'win', now); else if (M.phase === 'win') M.at = Math.min(M.at, now - HOME_MS); for (const p of M.team) delete p.skip; }
  tick(M, now) {
    const dt = Math.max(0, Math.min(500, now - (this.was ?? now))) / 1000; this.was = now;
    // the locals pull and pump as well, once somebody has started
    if (M.phase === 'build' && M.tug > 0 && M.tug < TUGS) { M.tug = Math.min(TUGS, M.tug + TUG_HELP * dt); return M.tug >= TUGS || 'soon'; }
    if (M.phase === 'fuel' && M.fuel > 0) { M.fuel = Math.min(1, M.fuel + PUMP_HELP * dt); if (M.fuel >= 1) { this.go(M, 'board', now); return true; } return 'soon'; }
    if (M.phase === 'board' && M.boardAt && (now - M.boardAt > BOARD_MS || M.in.length >= M.team.length)) { this.go(M, 'fly', now); return true; }
    if (M.phase === 'fly' && now - M.flyAt >= FLY_MS) { this.go(M, 'win', now); return true; }
    if (M.phase === 'win' && now - M.at > HOME_MS + 8000) return 'over'; return false;
  }
}
