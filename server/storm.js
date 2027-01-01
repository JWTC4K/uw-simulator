// The great storm. Very rarely it rolls in over campus, and half a minute to a minute later lightning picks out a few people and sends them to Mars (rules there in mars.js).
// One of these runs for each open campus, and one in the browser for someone playing alone.
/** Once a minute the storm gets a chance of one in ODDS, which is about one storm in twelve hours of play. */
export const CHECK_MS = 60000, ODDS = 720;
/** Lightning strikes this long after the rain starts, and the storm hangs around a while after it. */
export const FIRST_MS = 30000, LAST_MS = 60000, AFTER_MS = 30000;
/** Share of the people on campus who are struck. It is always at least one. */
export const SHARE = .08;
/** Someone who cannot be struck right now (indoors, in a match) gets this long before the lightning also tries somebody else, and nobody waits for a strike longer than MAX_MS. */
export const RETRY_MS = 7000, MAX_MS = 600000;
export const struckOf = n => n ? Math.max(1, Math.round(n * SHARE)) : 0;

export class Skies {
  constructor(rnd = Math.random) { this.rnd = rnd; this.s = null; this.next = 0; this.tried = null; this.took = false; this.tryAt = 0; }
  begin(now) { if (this.s) return false; this.s = { at: now, hit: now + Math.round(FIRST_MS + this.rnd() * (LAST_MS - FIRST_MS)), end: 0, who: [] }; this.s.end = this.s.hit + AFTER_MS; this.tried = new Set(); this.took = false; return true; }
  /** Somebody really was struck. */
  hit(id) { if (!this.s || !this.s.who.includes(id)) return false; this.took = true; return true; }
  /** n more people, none of them asked before unless everyone has been. */
  pick(ids, n, now) { let L = ids.filter(i => !this.tried.has(i)); if (!L.length) L = [...ids]; for (; n > 0 && L.length; n--) { const [i] = L.splice(Math.floor(this.rnd() * L.length), 1); this.tried.add(i); if (!this.s.who.includes(i)) this.s.who.push(i); } this.tryAt = now; }
  /** ids: everyone the lightning could find. Returns true when the campus should hear about it. */
  tick(now, ids) {
    const s = this.s;
    if (!s) { if (!this.next) this.next = now + CHECK_MS; if (now < this.next) return false; this.next = now + CHECK_MS; return ids.length > 0 && this.rnd() < 1 / ODDS && this.begin(now); }
    if (now < s.hit) return false;
    if (!s.who.length) { if (ids.length) { this.pick(ids, struckOf(ids.length), now); return true; } }
    else if (!this.took && now - this.tryAt > RETRY_MS && ids.length > 1) { const n = s.who.length; this.pick(ids, 1, now); if (s.who.length !== n) return true; }
    if (!this.took && now - s.at < MAX_MS) { s.end = Math.max(s.end, now + AFTER_MS); return false; }
    if (now >= s.end) { this.s = null; this.next = now + CHECK_MS; return true; } return false;
  }
}
