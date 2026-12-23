// Bring Back Husk: ships marked WSU take students and Husk to Pullman, and everyone who joined goes to get him.
// This file holds the rules: the phases and their clock, where Husk is and who has him, and which ships are still flying.
// Ship paths come from the seed and the clock, so they are never sent. Vectors are [x, y, z] in metres. Times inside a phase are in seconds.
export const C = { x: 30080, z: -30080 };
/** Walls on campus where the paint can show up. yaw points away from the wall. */
export const WALLS = [{ x: -120.53, z: 134.47, yaw: -2.3568 }, { x: -419.87, z: 502.26, yaw: -0.0028 }, { x: 6.65, z: 43.09, yaw: 2.3832 }, { x: -296.91, z: 385.11, yaw: 0.4476 }];
/** Where the Cougs may keep Husk. y: the height he floats at. */
export const PLACES = [
  { n: 'Bryan Hall', x: C.x - 106, y: 128, z: C.z - 51 }, { n: 'Beasley Coliseum', x: C.x + 388, y: 134, z: C.z - 483 }, { n: 'Terrell Library', x: C.x - 16, y: 116, z: C.z - 59 }, { n: 'the Stephenson towers', x: C.x - 206, y: 119, z: C.z + 535 },
  { n: 'the observatory', x: C.x + 736, y: 150, z: C.z + 255 }, { n: 'the Student Recreation Center', x: C.x + 661, y: 133, z: C.z - 726 }, { n: 'The Coug', x: C.x - 339, y: 110, z: C.z - 302 }, { n: 'Webster Hall', x: C.x - 11, y: 160, z: C.z + 252 }];
/** The middle of Martin Stadium, where everyone lands, and the buses waiting high above it. */
export const FIELD = [C.x + 211, 90.2, C.z - 103], RALLY = [C.x + 211, 560, C.z - 103], TOP = 1620;
/** How long each phase lasts, in milliseconds. */
export const LEN = { abduct: 37000, brief: 33000, drop: 51000, land: 6200, find: 300000, carry: 240000, win: 17000, lose: 17000 };
/** Seconds of the fall before the first ship, while the camera goes round the team. */
export const CALM = 13;
/** Whoever is hit and drops Husk cannot grab him again for this long. A friend can. */
export const FUMBLE = 3000;
export const HP = 5, DOWN = 5000, LOOSE = 9000, STEAL = 45000, SHOT = 620, CHASE = 90;
/** Beam time one player needs, in milliseconds, by kind of ship. */
export const NEED_SHIP = { drop: 900, patrol: 1100, warden: 6500, chase: 800, thief: 1500 };
const DROPS = 13, PATROLS = 9, WARDEN = 40, THIEF = 900;
export const kindOf = id => id >= THIEF ? 'thief' : id >= CHASE ? 'chase' : id === WARDEN ? 'warden' : id >= 20 ? 'patrol' : 'drop';

const hash = (seed, n) => { let s = Math.imul((seed ^ (n * 374761393)) | 0, 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; };
/** Height of the falling team. Slow at the top, so there is time to look around. */
export const fallY = t => { const k = Math.min(1, Math.max(0, t / (LEN.drop / 1000))); return TOP + (150 - TOP) * (k * .62 + k * k * .38); };
export const placeOf = seed => Math.floor(hash(seed, 5) * PLACES.length) % PLACES.length;
/** Second of the carry at which a pursuer arrives. */
export const chaseIn = n => 2 + n * 4.5;
const CHASERS = 32;

/** Every ship that can be in the air t seconds into a phase. husk: needed for the one carrying him. */
export function shipsIn(phase, t, husk) {
  const L = []; if (phase === 'drop') { for (let i = 0; i < DROPS; i++) if (t >= CALM + i * 2.5) L.push(i); } else if (phase === 'find' || phase === 'carry') { for (let i = 0; i < PATROLS; i++) L.push(20 + i); if (phase === 'find') L.push(WARDEN); else for (let i = 0; i < CHASERS; i++) if (t >= chaseIn(i)) L.push(CHASE + i); }
  if (husk?.m === 'ship') L.push(husk.s); return L;
}
/** Where a ship is. Pursuers have no path of their own, they stay around whoever has Husk: null. */
export function shipAt(seed, id, phase, t, husk, now, out = [0, 0, 0]) {
  const k = kindOf(id), r = n => hash(seed, id * 17 + n);
  if (k === 'drop') { const u = Math.max(0, t - CALM - id * 2.5), q = Math.exp(-u * .42), a = r(1) * 6.283 + u * (.22 + r(2) * .2) * (r(3) < .5 ? -1 : 1), d = 46 + r(4) * 44 + 620 * q; out[0] = FIELD[0] + Math.cos(a) * d; out[2] = FIELD[2] + Math.sin(a) * d; out[1] = fallY(t + .9) + (r(5) - .62) * 40 - 420 * q + Math.sin(u * 1.1 + id) * 6; if (out[1] < 138) out[1] = 138 - (138 - out[1]) * .04; return out; }
  if (k === 'patrol') { const i = id - 20, p = i < 2 ? PLACES[placeOf(seed)] : PLACES[(i + Math.floor(r(1) * 3)) % PLACES.length], g = i < 2 ? 1 : 0, R = g ? 52 + i * 18 : 120 + r(2) * 130, a = r(3) * 6.283 + t * (g ? 14 : 24) / R * (i % 2 ? 1 : -1); out[0] = p.x + Math.cos(a) * R; out[1] = p.y + (g ? 12 : 46 + r(4) * 34) + Math.sin(t * .7 + i) * 5; out[2] = p.z + Math.sin(a) * R * .8; return out; }
  if (k === 'warden') { const p = PLACES[placeOf(seed)]; out[0] = p.x + Math.sin(t * .5) * 1.5; out[1] = p.y + 27 + Math.sin(t * .8); out[2] = p.z + Math.cos(t * .4) * 1.5; return out; }
  if (k === 'thief' && husk?.m === 'ship') { const u = Math.max(0, (now - husk.at) / 1000), a = r(1) * 6.283, d = 7 * u + .42 * u * u, e = Math.min(1, u / 6); out[0] = husk.p[0] + Math.cos(a) * d; out[2] = husk.p[2] + Math.sin(a) * d; out[1] = husk.p[1] + 16 + 70 * e * e * (3 - 2 * e) + 2.2 * u; return out; }
  return null;
}

/** Adds the mission to a campus. tough: the share every extra player adds. */
export class Wsu {
  static fresh(b, now) { return { ...b, phase: 'abduct', runAt: now, hp: 0, gone: {}, left: {}, place: placeOf(b.seed), husk: { m: 'held' }, n: 0 }; }
  constructor(tough) { this.tough = tough; this.beam = new Map(); }
  go(M, phase, now) { M.phase = phase; M.runAt = now; if (phase === 'win' || phase === 'lose') M.at = now; if (phase === 'drop' || phase === 'find') { M.gone = {}; M.left = {}; } for (const p of M.team) delete p.skip; }
  join(me) { me.hp = HP; me.down = 0; }
  op(M, me, d, pos, now) {
    if (pos) me.at = pos; const near = (p, r, flat) => !!pos && Math.hypot(pos[0] - p[0], flat ? 0 : pos[1] - p[1], pos[2] - p[2]) <= r, play = M.phase === 'find' || M.phase === 'carry', H = M.husk;
    if (d.op === 'zap' && (play || M.phase === 'drop')) {
      const t = (now - M.runAt) / 1000, ms = Number(d.ms), id = d.r; if (!(ms > 0) || M.gone[id] || !pos || me.down > now || !shipsIn(M.phase, t + .3, H).includes(id)) return false; const p = shipAt(M.seed, id, M.phase, t, H, now); if (p && !near(p, SHOT + 200)) return false;
      const paid = Math.max(this.beam.get(me.id) ?? now - 250, now - 600), use = Math.min(ms, now - paid); if (use <= 0) return false; this.beam.set(me.id, paid + use); // beam time is paid for with time that really passed
      const k = kindOf(id), left = (M.left[id] ?? 1) - use / (NEED_SHIP[k] * this.tough(M.team.length)); if (left > 0) { M.left[id] = Math.round(left * 1000) / 1000; return 'soon'; }
      delete M.left[id]; M.gone[id] = 1; me.c++; if (k === 'thief') M.husk = { m: 'loose', p, at: now }; return true;
    }
    if (d.op === 'hurt' && (play || M.phase === 'drop')) { if (me.down > now || now - (me.hurtAt ?? 0) < 900) return false; me.hurtAt = now; if (--me.hp <= 0) { me.hp = HP; me.down = now + DOWN; } if (H.m === 'with' && H.id === me.id) M.husk = { m: 'loose', p: pos ?? me.at ?? FIELD, at: now, by: me.id }; return true; }
    if (d.op === 'take' && play && !(me.down > now)) {
      if (H.m === 'held') { const p = PLACES[M.place]; if (!M.gone[WARDEN] || !near([p.x, p.y, p.z], 22)) return false; } else if (H.m === 'loose') { if (!near(H.p, 22, true) || now - H.at < (H.by === me.id ? FUMBLE : 350)) return false; } else return false;
      M.husk = { m: 'with', id: me.id }; if (M.phase === 'find') this.go2(M, now); return true;
    }
    if (d.op === 'up' && M.phase === 'carry' && near(RALLY, 60)) { if (H.m === 'with' && H.id === me.id) { M.husk = { m: 'home', at: now }; me.up = true; me.hero = true; } else if (H.m === 'home' && !me.up) me.up = true; else return false; this.home(M, now); return true; }
    return false;
  }
  /** Husk is free: the way home starts. Ships already shot down stay down. */
  go2(M, now) { M.phase = 'carry'; M.runAt = now; }
  home(M, now) { if (M.husk.m === 'home' && (M.team.every(p => p.up) || now - M.husk.at > 15000)) { this.go(M, 'win', now); return true; } return false; }
  /** Returns true when something changed, 'over' when the mission has ended. */
  tick(M, now) {
    const t = now - M.runAt, P = M.phase, next = { abduct: 'brief', brief: 'drop', drop: 'land', land: 'find' }[P]; if (next) { if (t < LEN[P]) return false; this.go(M, next, now); return true; }
    if (P === 'win' || P === 'lose') return t > LEN[P] ? 'over' : false; const H = M.husk; if (H.m === 'home') return this.home(M, now);
    if (t > LEN[P]) { M.why = 'time'; this.go(M, 'lose', now); return true; }
    if (H.m === 'loose' && now - H.at > LOOSE) { M.husk = { m: 'ship', s: THIEF + M.n++, p: H.p, at: now }; return true; }
    if (H.m === 'ship' && now - H.at > STEAL) { M.why = 'ship'; this.go(M, 'lose', now); return true; } return false;
  }
  left(M, me, now) { if (M.husk.m === 'with' && M.husk.id === me.id) M.husk = { m: 'loose', p: me.at ?? FIELD, at: now }; this.beam.delete(me.id); }
}
