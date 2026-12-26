// The study-spot mission: Tamsin stands outside Odegaard with a cardboard sign and pays whoever finds her a seat.
// Look into five leads, empty the third floor with a rumor about free pizza, then get her into a chair before everyone is back.
/** Where the library stands in the world (its north-west corner and first floor), and the height of each floor over that. */
export const LIB = { x: -389.9, y: 49.25, z: 137.2 }, STOREY = [0, 5.9, 10.5];
/** Where she waits, in the library's own frame. */
export const HER = [64, 36], TALK = 14;
/** The leads: floor, x and z in the library's frame. Every one of them is a dead end. */
export const LEADS = [[0, 35.8, 24.4], [0, 27.4, 54.3], [1, 31.1, 13.85], [1, 2.2, 37], [2, 9.84, 41.94]];
/** The window seat on the third floor. */
export const SEAT = [37.02, 62.83];
/** Her way to it, from the porch, as [x, height, z]. */
export const WAY = [[64, 0, 36], [58, 0, 39.2], [50, 0, 39.2], [45, 0, 39.6], [40.5, 0, 42.4], [36.7, 0, 42.4], [35.1, .84, 42.4], [32.7, .84, 42.4], [27.8, 3.37, 42.4], [25.4, 3.37, 42.4], [20.4, 5.9, 42.4], [18.8, 5.9, 42.4], [18.6, 5.9, 46], [27, 5.9, 47.6], [29.4, 5.9, 46.1], [30, 5.9, 46.1], [34.1, 8.29, 46.1], [35.5, 8.29, 46.1], [39.3, 10.5, 46.1], [40.8, 10.5, 46], [41.6, 10.5, 48], [41.6, 10.5, 50], [40.6, 10.5, 52.6], [39, 10.5, 54.6], [38.9, 10.5, 58], [38.8, 10.5, 60], [38, 10.5, 61.9]];
const sums = P => P.reduce((o, p, i) => { o.push(i ? o[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]) : 0); return o; }, []);
const AT = sums(WAY); export const WAY_LEN = AT[AT.length - 1];
/** The point s metres along her way, and which way she is headed: [x, height, z, dx, dz]. */
export function wayAt(s) { let i = 1; while (i < AT.length - 1 && AT[i] < s) i++; const a = WAY[i - 1], b = WAY[i], t = Math.max(0, Math.min(1, (s - AT[i - 1]) / (AT[i] - AT[i - 1]))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, b[0] - a[0], b[2] - a[2]]; }
/** How far along her way she stops because something is more interesting. */
export const STOPS = [21, 48, 66, 84];
export const SCOUT_MS = 300000, RUMOR_MS = 150000, SPOT_MS = 110000, WIN_MS = 19000, LOSE_MS = 60000;
/** The rumor: what one whisper adds, what is forgotten every second, and how soon one player can whisper again. */
export const WHISPER = 10, FORGET = 2.4, HUSH_MS = 700;
/** When Bryce reaches the seat if nothing is on it, and how much talking gets him out of it again. */
export const RIVAL_MS = 38000, SHOO = 4;
const WALK = 3.7, LEAD_MS = 1300, STOP_MS = 9000, NUDGES = 2;
const world = (x, z) => [LIB.x + x, LIB.z + z];

export class Seat {
  constructor(tough) { this.tough = tough; }
  static fresh(b, now) { return { ...b, phase: 'scout', runAt: now, endAt: now + SCOUT_MS, seen: {}, buzz: 0, told: 0, s: 0, stop: -1, poke: 0, held: '', rival: 0, why: '' }; }
  join() { this.quiet ??= new Map(); }
  /** Begins a stage. */
  go(M, phase, now) {
    M.phase = phase; M.runAt = now; M.at = phase === 'win' || phase === 'lose' ? now : M.at; M.endAt = now + { scout: SCOUT_MS, rumor: RUMOR_MS, run: SPOT_MS, win: WIN_MS, lose: LOSE_MS }[phase]; for (const p of M.team) delete p.skip;
    if (phase === 'rumor') { M.buzz = 0; M.told = 0; this.heard = new Set(); this.quiet = new Map(); this.was = now; } if (phase === 'run') { M.s = 0; M.stop = -1; M.poke = 0; M.held = ''; M.rival = 0; this.next = 0; this.lead = 0; this.was = now; }
  }
  /** One message from a player on the team. true: tell everyone now. 'soon': tell everyone before long. */
  op(M, me, d, pos, now) {
    const by = (x, h, z, r) => { if (!pos) return false; const [a, b] = world(x, z); return Math.hypot(pos[0] - a, pos[2] - b) <= r && Math.abs(pos[1] - LIB.y - h) < 3.2; };
    if (d.op === 'retry') { if (M.phase !== 'lose') return false; this.go(M, M.why === 'back' ? 'rumor' : 'scout', now); if (M.phase === 'scout') M.seen = {}; M.why = ''; return true; }
    if (M.phase === 'scout' && d.op === 'look') { const l = LEADS[d.i]; if (!l || M.seen[d.i] || !by(l[1], STOREY[l[0]], l[2], 5)) return false; M.seen[d.i] = me.id; me.c++; if (LEADS.every((_, i) => M.seen[i])) this.go(M, 'rumor', now); return true; }
    if (M.phase === 'rumor' && d.op === 'whisper') {
      if (d.i < 0 || d.i > 5000 || this.heard.has(d.i) || now - (this.quiet.get(me.id) ?? 0) < HUSH_MS || !by(33, STOREY[2], 32, 48)) return false;
      this.heard.add(d.i); this.quiet.set(me.id, now); me.c++; M.told++; M.buzz = Math.min(100, M.buzz + WHISPER / this.tough(M.team.length)); if (M.buzz >= 99.9) this.go(M, 'run', now); return true;
    }
    if (M.phase === 'run') {
      const h = wayAt(M.s);
      if (d.op === 'lead') { if (!by(h[0], h[1], h[2], 9)) return false; this.lead = now; return 'soon'; }
      if (d.op === 'nudge') { if (M.stop < 0 || !by(h[0], h[1], h[2], 6)) return false; me.c++; if (++M.poke >= NUDGES) this.off(M); return true; }
      if (d.op === 'hold') { if (M.held || M.rival || !by(SEAT[0], STOREY[2], SEAT[1], 4)) return false; M.held = me.id; return true; }
      if (d.op === 'shoo') { if (!M.rival || !by(SEAT[0], STOREY[2], SEAT[1], 4.5) || now - (this.quiet.get(me.id) ?? 0) < HUSH_MS) return false; this.quiet.set(me.id, now); me.c++; if (--M.rival <= 0) { M.rival = 0; M.held = me.id; } return true; }
    }
    return false;
  }
  /** She lets go of whatever caught her eye. */
  off(M) { M.stop = -1; M.poke = 0; this.lead = Math.max(this.lead, this.was); }
  /** Lets time pass. Returns 'over', true, 'soon' or false. */
  tick(M, now) {
    const dt = Math.min(1, Math.max(0, (now - (this.was ?? now)) / 1000)); this.was = now;
    if (M.phase === 'scout') { if (now < M.endAt) return false; M.why = 'battery'; this.go(M, 'lose', now); return true; }
    if (M.phase === 'rumor') { if (now >= M.endAt) { M.why = 'battery'; this.go(M, 'lose', now); return true; } const b = M.buzz; M.buzz = Math.max(0, b - FORGET * dt); return b > 0 ? 'soon' : false; }
    if (M.phase === 'run') {
      if (now >= M.endAt) { M.why = 'back'; this.go(M, 'lose', now); return true; } let ch = false;
      if (!M.held && !M.rival && now - M.runAt >= RIVAL_MS) { M.rival = SHOO; ch = true; }
      if (M.stop >= 0) { if (now >= this.till) { this.off(M); ch = true; } return ch; }
      if (now - this.lead > LEAD_MS || !this.lead) return ch;
      const end = M.rival ? WAY_LEN - 2.5 : WAY_LEN, was = M.s; M.s = Math.min(end, M.s + WALK * dt);
      if (this.next < STOPS.length && M.s >= STOPS[this.next]) { M.s = STOPS[this.next]; M.stop = this.next++; M.poke = 0; this.till = now + STOP_MS; return true; }
      if (M.s >= WAY_LEN - .05) { this.go(M, 'win', now); return true; } return ch || (M.s !== was ? 'soon' : false);
    }
    return now >= M.endAt ? 'over' : false;
  }
}
