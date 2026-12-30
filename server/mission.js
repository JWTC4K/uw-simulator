// Side missions that a whole campus can play together: Gubby's 20 cups of water, Mount Rainier erupting,
// the Costco Club hot dog drop, getting Husk back from WSU (rules in wsu.js), a study spot in Odegaard (rules in ode.js), the Peaks and Professors hike (rules in pilchuck.js) and the way home from Mars (rules in mars.js).
// One player starts a mission, everyone else may join at any time, and this class keeps the score. Playing alone uses this class too.
import { WALLS, Wsu } from './wsu.js';
import { HER, LIB, Seat, TALK } from './ode.js';
import { BOOTH, Hike } from './pilchuck.js';
import { CAMP, MARS, Mars } from './mars.js';
export const KINDS = ['gubby', 'rainier', 'costco', 'wsu', 'ode', 'pilchuck', 'mars'], MAX_TEAM = 30;

// ---------------- Gubby
export const GUBBY = { x: -124.8, z: 359.6 }, CUPS = 20, TRAY = 4, DRY_MS = 25000, REACH = 6;
/** Where cups can be filled. The first one is Drumheller Fountain itself, the others are drinking fountains beside the paths. */
export const WELLS = [{ x: -158, z: 432 }, { x: -92.8, z: 334.4 }, { x: -45.9, z: 347.3 }, { x: -200.9, z: 330.1 }, { x: -71.5, z: 384.2 }];

// ---------------- Rainier
export const SCOPE = { x: -128, z: 499.4 }, INTRO_MS = 25000, OUTRO_MS = 16000, RANGE = 520, LIVES = 5;
export const TARGETS = [{ n: 'Suzzallo', x: -181, y: 74, z: 240 }, { n: 'The Quad', x: -124, y: 52, z: 74 }, { n: 'Husky Stadium', x: 208, y: 24, z: 841 }];
/** Beam time one player needs to break a rock, in milliseconds. */
export const NEED = 1000, NEED_BOSS = 11000;
/** Every rock of one eruption: when it comes into view, how long it flies, where from and where to. The same seed gives the same rocks. */
export function rocks(seed) {
  let s = seed >>> 0 || 1; const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917); s >>>= 0; return s / 4294967296; }, L = [];
  const add = (at, fly, k, r, boss = false) => { const t = TARGETS[k], a = .445 + (rnd() - .5) * .9, d = boss ? 1700 : 1350; L.push({ id: L.length, at, fly, k, r, boss, from: [t.x + Math.sin(a) * d, 700 + rnd() * 250, t.z + Math.cos(a) * d], to: [t.x + (rnd() - .5) * 26, t.y, t.z + (rnd() - .5) * 26] }); };
  // First the two close landmarks, one rock at a time. Then the stadium joins in. Then rocks come in pairs. The last one is enormous.
  for (let i = 0; i < 5; i++) add(3000 + i * 5200, 15000, i % 2, 5 + rnd() * 2);
  for (let i = 0; i < 7; i++) add(36000 + i * 5000, 15000, [2, 0, 2, 1, 0, 2, 1][i], 5.5 + rnd() * 2.5);
  for (let i = 0; i < 5; i++) { const k = [0, 2, 1, 2, 0][i]; add(78000 + i * 6500, 14000, k, 6 + rnd() * 2); add(79200 + i * 6500, 14000, (k + 1) % 2, 5 + rnd() * 2); }
  add(124000, 34000, 0, 34, true); return L;
}
/** Where a rock is, a share u (0 to 1) of the way along. */
export function rockAt(r, u, out = [0, 0, 0]) { for (let i = 0; i < 3; i++) out[i] = r.from[i] + (r.to[i] - r.from[i]) * u; out[1] += (r.boss ? 260 : 170) * 4 * u * (1 - u) * .5; return out; }
/** More players break rocks faster, so each rock takes a little more. */
export const tough = n => 1 + .35 * Math.min(8, Math.max(0, n - 1));

// ---------------- Costco
/** The Costco Club at UW table on the Quad, where the warehouse hovers, and how the hot dogs fall. */
export const STALL = { x: -112, z: 98 }, HOVER = { x: -128, z: 84, y: 78 }, CC_INTRO_MS = 27000, CC_OUTRO_MS = 14000, FALL_MS = 2600, GRAB = 3.2, DOG_PAY = 15;
/** Thieves: who goes for a hot dog nobody has picked up, and how long it takes them to get there after it lands. */
export const THIEVES = ['goose', 'dog', 'npc'];
/** Every hot dog of one drop: when it leaves the roof (ms after the run starts), who throws it, where it lands, and which thief comes for it and when (0: nobody). The same seed gives the same hot dogs. */
export function hotdogs(seed) {
  let s = (seed ^ 0x5bd1e995) >>> 0 || 1; const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917); s >>>= 0; return s / 4294967296; }, L = [];
  // a few at a time at first, then a downpour, then one enormous last one
  for (let i = 0; i < 44; i++) { const at = i < 8 ? 1500 + i * 2600 : i < 30 ? 22000 + (i - 8) * 1500 : 55000 + (i - 30) * 900, a = rnd() * Math.PI * 2, d = 4 + Math.sqrt(rnd()) * 30, th = rnd() < (i < 8 ? .35 : .7) ? 1 + Math.floor(rnd() * 3) : 0;
    L.push({ id: i, at, by: Math.floor(rnd() * 6), x: HOVER.x + Math.cos(a) * d, z: HOVER.z + Math.sin(a) * d, th, steal: th ? 3500 + rnd() * 5000 : 0, big: false }); }
  L.push({ id: 44, at: 72000, by: 0, x: HOVER.x, z: HOVER.z, th: 0, steal: 0, big: true }); return L;
}
/** When the run is over: the last hot dog has had time to land and be fought over. */
export const RUN_MS = 72000 + 2600 + 14000;

const fine = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 60000;
/** Scenes can be skipped once more than half of the team asked for it. */
export const votes = n => Math.floor(n / 2) + 1;
export const SCENE = { gubby: ['win'], rainier: ['intro', 'win'], costco: ['intro'], wsu: ['abduct', 'brief', 'win'], ode: ['win'], pilchuck: ['intro', 'moment', 'win'], mars: ['fly', 'win'] };
export class Missions {
  constructor() { this.m = { gubby: null, rainier: null, costco: null, wsu: null, ode: null, pilchuck: null, mars: null, wall: Math.floor(Math.random() * WALLS.length) }; this.wsu = new Wsu(tough); this.ode = new Seat(tough); this.hike = new Hike(tough); this.mars = new Mars(tough); this.plan = null; this.dogs = null; this.dirty = false; this.sentAt = 0; }
  has(id) { return KINDS.find(k => this.m[k]?.team.some(p => p.id === id)) ?? null; }
  /** One message from a player. Returns true when something changed, false when it was refused. */
  op(id, name, d, pos, now) {
    const k = d.k, M = this.m[k]; if (!KINDS.includes(k)) return false; const me = M?.team.find(p => p.id === id), near = (x, z, r) => !!pos && Math.hypot(pos[0] - x, pos[2] - z) <= r;
    if (d.op === 'start') {
      if (this.has(id) || M && M.phase !== 'win' && M.phase !== 'lose') return false; const at = k === 'gubby' ? GUBBY : k === 'costco' ? STALL : k === 'wsu' ? WALLS[this.m.wall] : k === 'pilchuck' ? BOOTH : k === 'mars' ? { x: MARS.x + CAMP.x, z: MARS.z + CAMP.z } : k === 'ode' ? { x: LIB.x + HER[0], z: LIB.z + HER[1] } : SCOPE; if ((!d.again || k === 'mars') && !near(at.x, at.z, k === 'mars' ? 260 : TALK)) return false;
      const b = { k, by: name, seed: (Math.random() * 2 ** 31) | 0, team: [{ id, name, c: 0 }], at: now, no: (M?.no ?? 0) + 1 };
      if (k === 'gubby') this.m[k] = { ...b, phase: 'run', cups: 0, wells: WELLS.map(() => [TRAY, 0]) };
      else if (k === 'costco') { this.m[k] = { ...b, phase: 'intro', runAt: now + CC_INTRO_MS, got: {}, lost: 0 }; this.dogs = hotdogs(b.seed); }
      else if (k === 'wsu') { this.m.wsu = Wsu.fresh(b, now); this.wsu.join(this.m.wsu.team[0]); }
      else if (k === 'ode') { this.m.ode = Seat.fresh(b, now); this.ode.join(); }
      else if (k === 'pilchuck') this.m.pilchuck = Hike.fresh(b, now);
      else if (k === 'mars') this.m.mars = Mars.fresh(b, now);
      else { this.m[k] = { ...b, phase: 'intro', runAt: now + INTRO_MS, hp: TARGETS.map(() => LIVES), gone: {}, left: {} }; this.plan = rocks(b.seed); this.beam = new Map(); }
      return true;
    }
    if (!M) return false;
    if (d.op === 'join') { if (me || this.has(id) || M.phase === 'win' || M.phase === 'lose' || M.team.length >= MAX_TEAM) return false; M.team.push({ id, name, c: 0 }); if (k === 'wsu') this.wsu.join(M.team.at(-1)); return true; }
    if (!me) return false; if (d.op === 'leave') return this.drop(id, now);
    if (d.op === 'skip') { if (me.skip || !SCENE[k].includes(M.phase)) return false; me.skip = true; this.skip(k, now); return true; }
    if (k === 'wsu') { const r = this.wsu.op(M, me, d, pos, now); if (r === 'soon') { this.dirty = true; return false; } return r; }
    if (k === 'ode') { const r = this.ode.op(M, me, d, pos, now); if (r === 'soon') { this.dirty = true; return false; } return r; }
    if (k === 'pilchuck') { const r = this.hike.op(M, me, d, pos, now); if (r === 'soon') { this.dirty = true; return false; } return r; }
    if (k === 'mars') { const r = this.mars.op(M, me, d, pos, now); if (r === 'soon') { this.dirty = true; return false; } return r; }
    if (k === 'gubby' && M.phase === 'run') {
      if (d.op === 'fill') { const w = WELLS[d.i], s = M.wells[d.i]; if (!w || !near(w.x, w.z, REACH) || me.c >= TRAY) return false; if (!s[0] && now >= s[1]) s[0] = TRAY; if (!s[0]) return false; me.c++; if (--s[0] === 0) s[1] = now + DRY_MS; return true; }
      if (d.op === 'spill') { const n = Math.max(1, Math.min(TRAY, d.n | 0)); if (!me.c) return false; me.c = Math.max(0, me.c - n); return true; }
      if (d.op === 'give') { if (!me.c || !near(GUBBY.x, GUBBY.z, REACH + 1)) return false; M.cups = Math.min(CUPS, M.cups + me.c); me.c = 0; if (M.cups >= CUPS) { M.phase = 'win'; M.at = now; } return true; }
    }
    if (k === 'costco') {
      // a hot dog on the ground (or about to land) goes to whoever stands on it first, unless a thief already took it
      if (d.op === 'grab' && M.phase === 'run') { const h = this.dogs?.[d.i], t = now - M.runAt; if (!h || M.got[h.id] || !pos || t < h.at + FALL_MS - 400 || !near(h.x, h.z, GRAB * (h.big ? 2 : 1))) return false; M.got[h.id] = id; me.c += h.big ? 10 : 1; return true; }
    }
    if (k === 'rainier') {
      if (d.op === 'zap' && M.phase === 'run') {
        const r = this.plan[d.r], ms = Number(d.ms), u = r && (now - M.runAt - r.at) / r.fly; if (!r || !(ms > 0) || M.gone[r.id] || u < 0 || u >= 1 || !pos) return false;
        const p = rockAt(r, u); if (Math.hypot(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]) > RANGE + 180) return false;
        // nobody can report more beam time than has really passed
        const paid = Math.max(this.beam.get(id) ?? now - 250, now - 600), use = Math.min(ms, now - paid); if (use <= 0) return false; this.beam.set(id, paid + use);
        const left = (M.left[r.id] ?? 1) - use / ((r.boss ? NEED_BOSS : NEED) * tough(M.team.length)); if (left <= 0) { delete M.left[r.id]; M.gone[r.id] = 1; me.c++; return true; } M.left[r.id] = Math.round(left * 1000) / 1000; this.dirty = true; return false;
      }
    }
    return false;
  }
  /** Ends the scene of a mission when enough of the team voted for it. */
  skip(k, now) {
    const M = this.m[k]; if (!M || !SCENE[k].includes(M.phase) || M.team.filter(p => p.skip).length < votes(M.team.length)) return; for (const p of M.team) delete p.skip;
    if (k === 'pilchuck') this.hike.skip(M, now); else if (k === 'mars') this.mars.skip(M, now); else if (M.phase === 'win') this.over(k); else if (k === 'wsu') this.wsu.go(M, M.phase === 'abduct' ? 'brief' : 'drop', now); else { M.runAt = now; M.phase = 'run'; }
  }
  over(k) { this.m[k] = null; if (k === 'wsu') this.m.wall = (this.m.wall + 1 + Math.floor(Math.random() * (WALLS.length - 1))) % WALLS.length; }
  /** Lets time pass. Returns true when everyone should hear about it. */
  tick(now) {
    let ch = false; const R = this.m.rainier, B = this.m.gubby, C = this.m.costco, W = this.m.wsu, O = this.m.ode, H = this.m.pilchuck, A = this.m.mars; if (A) { const r = this.mars.tick(A, now); if (r === 'over') this.over('mars'); if (r === 'soon') this.dirty = true; else if (r) ch = true; } if (H) { const r = this.hike.tick(H, now); if (r === 'over') this.over('pilchuck'); if (r === 'soon') this.dirty = true; else if (r) ch = true; } if (O) { const r = this.ode.tick(O, now); if (r === 'over') this.over('ode'); if (r === 'soon') this.dirty = true; else if (r) ch = true; } if (W) { const r = this.wsu.tick(W, now); if (r === 'over') this.over('wsu'); if (r) ch = true; }
    if (C) { if (C.phase === 'intro' && now >= C.runAt) { C.phase = 'run'; ch = true; } if (C.phase === 'run') { const t = now - C.runAt; for (const h of this.dogs) if (!C.got[h.id] && h.th && t >= h.at + FALL_MS + h.steal) { C.got[h.id] = '#' + THIEVES[h.th - 1]; C.lost++; ch = true; } if (t >= RUN_MS) { for (const h of this.dogs) if (!C.got[h.id]) { C.got[h.id] = '#giant'; C.lost++; } C.phase = 'win'; C.at = now; ch = true; } } else if (C.phase === 'win' && now - C.at > CC_OUTRO_MS + 4000) { this.m.costco = null; ch = true; } }
    if (B && B.phase === 'win' && now - B.at > OUTRO_MS + 4000) { this.m.gubby = null; ch = true; }
    if (R) {
      if (R.phase === 'intro' && now >= R.runAt) { R.phase = 'run'; ch = true; }
      if (R.phase === 'run') {
        const t = now - R.runAt; for (const r of this.plan) if (!R.gone[r.id] && t >= r.at + r.fly) { R.gone[r.id] = 2; delete R.left[r.id]; ch = true; if (r.boss) R.hp = R.hp.map(() => 0); else R.hp[r.k] = Math.max(0, R.hp[r.k] - 1); if (!R.hp[r.k]) { R.phase = 'lose'; R.at = now; R.hit = r.k; break; } }
        if (R.phase === 'run' && this.plan.every(r => R.gone[r.id])) { R.phase = 'win'; R.at = now; ch = true; }
      } else if (R.phase !== 'intro' && now - R.at > OUTRO_MS) { this.m.rainier = null; ch = true; }
    }
    if (this.dirty && now - this.sentAt > 250) ch = true; if (ch) { this.dirty = false; this.sentAt = now; } return ch;
  }
  /** Someone leaves a mission. The last one out ends it. */
  drop(id, now) { let ch = false; for (const k of KINDS) { const M = this.m[k], i = M ? M.team.findIndex(p => p.id === id) : -1; if (i < 0) continue; const [me] = M.team.splice(i, 1); ch = true; if (k === 'wsu') this.wsu.left(M, me, now); if (k === 'mars') this.mars.lose(M, id); if (!M.team.length && (M.phase !== 'win' || k === 'wsu' || k === 'ode' || k === 'pilchuck' || k === 'mars')) this.over(k); else if (M.team.length) this.skip(k, now); } return ch; }
  state() { return this.m; }
}
export const cleanMission = d => ({ k: d.k, op: d.op, i: fine(d.i) ? d.i | 0 : -1, n: fine(d.n) ? d.n : 1, r: fine(d.r) ? d.r | 0 : -1, ms: fine(d.ms) ? d.ms : 0, again: d.again === true });
/** Where a beam points, for the others to see: [x, y, z], or null when it stops. */
export const cleanBeam = d => d === null ? null : Array.isArray(d) && d.length === 3 && d.every(fine) ? d : undefined;
