// Side missions that a whole campus can play together: Gubby's 20 cups of water, Mount Rainier erupting, and the Peaks and Professors hike up Mount Pilchuck.
// One player starts a mission, everyone else may join at any time, and this class keeps the score. Playing alone uses this class too.
export const KINDS = ['gubby', 'rainier', 'pilchuck'], MAX_TEAM = 30;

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

// ---------------- Pilchuck
/** The Peaks and Professors table by Red Square, and how long the scenes last: campus and the drive, each moment on the trail, and the summit. */
export const BOOTH = { x: -268.5, z: 238.5 }, HIKE_IN_MS = 46000, BEAT_MS = 10000, TOP_MS = 36000;
/** How long the team may stay up top after the summit scene before the van takes everyone home. */
export const STAY_MS = 90000;
/** Points on Trail #700 in the game frame, from public/data/pilchuck.json (tools/fetch_pilchuck.py): the trailhead, the three moments on the way up, and the fire lookout. */
export const TRAILHEAD = { x: 36153.9, z: -46272.0 }, BEATS = [{ x: 35999.2, z: -45575.6 }, { x: 36893.3, z: -45351.3 }, { x: 37142.9, z: -44908.9 }], LOOKOUT = { x: 37438.5, z: -44921.7 };

const fine = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 20000;
export class Missions {
  constructor() { this.m = { gubby: null, rainier: null, pilchuck: null }; this.plan = null; this.dirty = false; this.sentAt = 0; }
  has(id) { return KINDS.find(k => this.m[k]?.team.some(p => p.id === id)) ?? null; }
  /** One message from a player. Returns true when something changed, false when it was refused. */
  op(id, name, d, pos, now) {
    const k = d.k, M = this.m[k]; if (!KINDS.includes(k)) return false; const me = M?.team.find(p => p.id === id), near = (x, z, r) => !!pos && Math.hypot(pos[0] - x, pos[2] - z) <= r;
    if (d.op === 'start') {
      if (this.has(id) || M && M.phase !== 'win' && M.phase !== 'lose') return false; const at = k === 'gubby' ? GUBBY : k === 'pilchuck' ? BOOTH : SCOPE; if (!d.again && !near(at.x, at.z, 14)) return false;
      const b = { k, by: name, seed: (Math.random() * 2 ** 31) | 0, team: [{ id, name, c: 0 }], at: now, no: (M?.no ?? 0) + 1 };
      if (k === 'gubby') this.m[k] = { ...b, phase: 'run', cups: 0, wells: WELLS.map(() => [TRAY, 0]) };
      else if (k === 'pilchuck') this.m[k] = { ...b, phase: 'intro', runAt: now + HIKE_IN_MS, beat: -1, beatAt: 0 };
      else { this.m[k] = { ...b, phase: 'intro', runAt: now + INTRO_MS, hp: TARGETS.map(() => LIVES), gone: {}, left: {} }; this.plan = rocks(b.seed); this.beam = new Map(); }
      return true;
    }
    if (!M) return false;
    if (d.op === 'join') { if (me || this.has(id) || M.phase === 'win' || M.phase === 'lose' || M.team.length >= MAX_TEAM) return false; M.team.push({ id, name, c: 0 }); return true; }
    if (!me) return false; if (d.op === 'leave') return this.drop(id, now);
    if (k === 'gubby' && M.phase === 'run') {
      if (d.op === 'fill') { const w = WELLS[d.i], s = M.wells[d.i]; if (!w || !near(w.x, w.z, REACH) || me.c >= TRAY) return false; if (!s[0] && now >= s[1]) s[0] = TRAY; if (!s[0]) return false; me.c++; if (--s[0] === 0) s[1] = now + DRY_MS; return true; }
      if (d.op === 'spill') { const n = Math.max(1, Math.min(TRAY, d.n | 0)); if (!me.c) return false; me.c = Math.max(0, me.c - n); return true; }
      if (d.op === 'give') { if (!me.c || !near(GUBBY.x, GUBBY.z, REACH + 1)) return false; M.cups = Math.min(CUPS, M.cups + me.c); me.c = 0; if (M.cups >= CUPS) { M.phase = 'win'; M.at = now; } return true; }
    }
    if (k === 'pilchuck') {
      if (d.op === 'skip' && M.phase === 'intro') { me.skip = true; if (!M.team.every(p => p.skip)) return true; M.runAt = now; M.phase = 'hike'; return true; }
      // a moment on the trail plays once, in order, for whoever gets there first; the summit needs the last one to be over
      if (d.op === 'reach' && M.phase === 'hike') { const i = d.i, q = BEATS[i]; if (i !== M.beat + 1 || !q || !near(q.x, q.z, 40) || now - M.beatAt < BEAT_MS) return false; M.beat = i; M.beatAt = now; return true; }
      if (d.op === 'top' && M.phase === 'hike') { if (M.beat < BEATS.length - 1 || now - M.beatAt < BEAT_MS || !near(LOOKOUT.x, LOOKOUT.z, 30)) return false; M.phase = 'win'; M.at = now; return true; }
    }
    if (k === 'rainier') {
      if (d.op === 'skip' && M.phase === 'intro') { me.skip = true; if (!M.team.every(p => p.skip)) return true; M.runAt = now; M.phase = 'run'; return true; }
      if (d.op === 'zap' && M.phase === 'run') {
        const r = this.plan[d.r], ms = Number(d.ms), u = r && (now - M.runAt - r.at) / r.fly; if (!r || !(ms > 0) || M.gone[r.id] || u < 0 || u >= 1 || !pos) return false;
        const p = rockAt(r, u); if (Math.hypot(p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]) > RANGE + 180) return false;
        // nobody can report more beam time than has really passed
        const was = this.beam.get(id) ?? now - 250, use = Math.min(ms, now - was + 60, 600); this.beam.set(id, now); if (use <= 0) return false;
        const left = (M.left[r.id] ?? 1) - use / ((r.boss ? NEED_BOSS : NEED) * tough(M.team.length)); if (left <= 0) { delete M.left[r.id]; M.gone[r.id] = 1; me.c++; return true; } M.left[r.id] = Math.round(left * 1000) / 1000; this.dirty = true; return false;
      }
    }
    return false;
  }
  /** Lets time pass. Returns true when everyone should hear about it. */
  tick(now) {
    let ch = false; const R = this.m.rainier, B = this.m.gubby, H = this.m.pilchuck;
    if (B && B.phase === 'win' && now - B.at > OUTRO_MS + 4000) { this.m.gubby = null; ch = true; }
    if (H && H.phase === 'intro' && now >= H.runAt) { H.phase = 'hike'; ch = true; }
    if (H && H.phase === 'win' && now - H.at > TOP_MS + STAY_MS) { this.m.pilchuck = null; ch = true; }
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
  drop(id, now) { let ch = false; for (const k of KINDS) { const M = this.m[k], i = M ? M.team.findIndex(p => p.id === id) : -1; if (i < 0) continue; M.team.splice(i, 1); ch = true; if (!M.team.length && M.phase !== 'win') this.m[k] = null; else if (M.phase === 'intro' && M.team.every(p => p.skip)) { M.phase = k === 'pilchuck' ? 'hike' : 'run'; M.runAt = now; } } return ch; }
  state() { return this.m; }
}
export const cleanMission = d => ({ k: d.k, op: d.op, i: fine(d.i) ? d.i | 0 : -1, n: fine(d.n) ? d.n : 1, r: fine(d.r) ? d.r | 0 : -1, ms: fine(d.ms) ? d.ms : 0, again: d.again === true });
/** Where a beam points, for the others to see: [x, y, z], or null when it stops. */
export const cleanBeam = d => d === null ? null : Array.isArray(d) && d.length === 3 && d.every(fine) ? d : undefined;
