// The movement referee. Every position a browser reports is checked against how fast that kind of movement can go,
// whether it is a teleport the browser announced first, and whether the player is standing on air.
// A rejected update is not passed on; the browser gets 'fix' with the last good position and moves back there.

/** Modes, in the order of MODES in src/net/proto.ts. h: top horizontal speed in m/s, up: top climbing speed, air: may stay up without limit. */
export const CAPS = [
  { n: 'foot', h: 20, up: 30 }, { n: 'board', h: 24, up: 30 }, { n: 'scooter', h: 26, up: 30 }, { n: 'bike', h: 26, up: 30 },
  /* also standing or sitting on a train of the Loop, 25 m/s */ { n: 'sit', h: 30, up: 30 }, { n: 'fly', h: 450, up: 450, air: true }, { n: 'glide', h: 90, up: 450, air: true }, { n: 'bus', h: 160, up: 450, air: true },
  { n: 'car', h: 40, up: 30 }, { n: 'transit', h: 40, up: 30 },
];
/** ODM gear (bit 1 of byte 25) swings far faster than running. */
export const GEAR = { h: 90, up: 90, air: true };
export const RULES = {
  /** Seconds of movement that can arrive at once after a lag spike. */ burst: 2,
  /** Metres always allowed on top, for rounding and small corrections. */ slack: 6,
  /** An announced teleport is good for this long and lands within this many metres of where it said. */ tpMs: 20000, tpNear: 40,
  /** Higher than any roof above the ground: nobody can stand or hover up here outside flying modes. */ roof: 120,
  /** Off the ground this long without coming down is flying. */ hoverMs: 30000,
  /** Bad updates in a minute before the player is sent away. */ strikes: 25,
};

/** The secret car: its number in WIRE (src/vehicles/models.ts, byte 14) and its limits. It climbs walls at full speed. */
export const SECRET = 35;
export const FAST = { h: 90, up: 85 };

const capOf = b => (b[25] & 2) ? GEAR : b[16] === 8 && b[14] === SECRET ? FAST : CAPS[b[16]] ?? CAPS[0];

export class Referee {
  /** ground: something with at(x, z) returning a height or null. */
  constructor(ground) { this.g = ground; this.last = null; this.at = 0; this.budget = 0; this.up = 0; this.tp = null; this.airAt = 0; this.airY = 0; this.bad = []; }
  /** The browser says it is about to move the player somewhere far: fast travel, a seat, a mission start. */
  teleport(x, y, z, now) { if (![x, y, z].every(Number.isFinite)) return false; this.tp = { x, y, z, until: now + RULES.tpMs }; return true; }
  /** True when the update can be used. b is a cleaned 28 byte state. */
  check(b, now) {
    const x = b.readFloatLE(0), y = b.readFloatLE(4), z = b.readFloatLE(8), c = capOf(b), ground = !!(b[17] & 1);
    if (!this.last) return this.grounded(x, y, z, c, ground, now) ? this.take(b, x, y, z, now, c) : this.strike(now);
    const L = this.last, px = L.readFloatLE(0), py = L.readFloatLE(4), pz = L.readFloatLE(8), was = capOf(L);
    const h = Math.max(c.h, was.h), u = Math.max(c.up, was.up), dt = Math.max(0, now - this.at) / 1000;
    // After a long quiet spell (lag, a dropped line, a background tab) the whole gap counts, so the average speed is what is held to the limit.
    const span = Math.max(RULES.burst, dt); this.budget = Math.min(h * span + RULES.slack, this.budget + h * dt); this.up = Math.min(u * span + RULES.slack, this.up + u * dt);
    const d = Math.hypot(x - px, z - pz), rise = Math.max(0, y - py);
    let ok = d <= this.budget && rise <= this.up;
    if (!ok && this.tp && now < this.tp.until && Math.hypot(x - this.tp.x, z - this.tp.z) < RULES.tpNear) { this.airAt = 0; if (!this.grounded(x, y, z, c, ground, now)) return this.strike(now); this.tp = null; this.budget = this.up = 0; return this.take(b, x, y, z, now, c, true); }
    if (ok) ok = this.grounded(x, y, z, c, ground, now);
    if (!ok) return this.strike(now);
    this.budget -= d; this.up -= rise; return this.take(b, x, y, z, now, c, true);
  }
  /** Standing or hovering where nothing could hold the player up. */
  grounded(x, y, z, c, ground, now) {
    if (c.air) { this.airAt = 0; return true; }
    const top = this.g?.at(x, z); if (top != null && y > top + RULES.roof) return false;
    if (ground) { this.airAt = 0; return true; }
    if (!this.airAt) { this.airAt = now; this.airY = y; return true; }
    if (y < this.airY - 5) { this.airAt = now; this.airY = y; return true; }
    return now - this.airAt < RULES.hoverMs;
  }
  take(b, x, y, z, now, c, kept) { if (!kept) { this.budget = c.h * RULES.burst + RULES.slack; this.up = c.up * RULES.burst + RULES.slack; } this.last = b; this.at = now; return true; }
  strike(now) { this.bad.push(now); while (this.bad.length && now - this.bad[0] > 60000) this.bad.shift(); return false; }
  /** Too many bad updates in the last minute. */
  get out() { return this.bad.length >= RULES.strikes; }
  /** Where to send the player back to. */
  get home() { const L = this.last; return L ? { x: L.readFloatLE(0), y: L.readFloatLE(4), z: L.readFloatLE(8) } : null; }
}
