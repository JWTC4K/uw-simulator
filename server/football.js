// Football at Husky Stadium: eleven against eleven. The whole match is decided here; the server runs it for a campus, the game runs its own when you are alone.
// Yards. x runs along the field from -60 to 60 with the goal lines at 50 either way, y across it from -26.67 to 26.67. Team 0 is UW and attacks +x, team 1 attacks -x.
export const STEP = 1 / 30, HALF = 170, WIDE = 26.67, MAX = 11, LOBBY_MS = 30000, ALONE_MS = 60000, INTRO = 17, OUTRO = 12;
export const SNAP_BYTES = 150, PH = ['lobby', 'intro', 'huddle', 'set', 'live', 'dead', 'end'];
/** Positions on offense, and who each of them is on defense. A player keeps the same number all game. */
export const OFF = ['C', 'LG', 'RG', 'LT', 'RT', 'TE', 'QB', 'RB', 'WR', 'WR', 'WR'], DEF = ['NT', 'DT', 'DT', 'DE', 'DE', 'LB', 'FS', 'LB', 'CB', 'CB', 'NB'], NUM = [52, 64, 66, 71, 77, 88, 12, 28, 1, 7, 11];
/** What a player can ask for, and the places that go with it. */
export const JOBS = { QB: [6], RB: [7], WR: [8, 9, 10], TE: [5], LINE: [3, 4, 1, 2, 0] };
export const OPPS = [{ n: 'University of Mississloppi', s: 'SLOP', nick: 'Mud Cats', a: '#8c1d2f', b: '#1d3a6b', k: .95 }, { n: 'Oreganope State', s: 'NOPE', nick: 'Quitters', a: '#1f6b3a', b: '#f0d43a', k: 1 }, { n: 'Ohio Steak University', s: 'OSU', nick: 'Medium Rares', a: '#b3202a', b: '#c9ccd2', k: 1.06 }, { n: 'Alabamamama', s: 'MAMA', nick: 'Crimson Chide', a: '#8e1230', b: '#f4f1ea', k: 1.1 }];
const EASY = .06;
const JOB_R = [5, 7, 8, 9, 10];
export const FO = [[-.7, 0], [-.9, -1.8], [-.9, 1.8], [-1.1, -3.6], [-1.1, 3.6], [-1.1, 5.4], [-5, 0], [-6, 2.4], [-.9, -20], [-.9, 20], [-1.6, -11.5]], FD = [[1, 0], [1, -2.2], [1, 2.6], [1.1, -4.8], [1.1, 6.6], [5, 5], [15, 0], [5, -1.5], [6, -20], [6, 20], [6, -11.5]];
/** The playbook. r: routes per position, in yards from where they stand. run: where the running back goes. */
export const PLAYS = {
  slants: { n: 'Slants', d: 'Quick passes', r: { 8: [[4, 0], [16, 10]], 9: [[4, 0], [16, -10]], 10: [[7, 0], [9, -7]], 5: [[6, 0], [7, 7]], 7: [[1, 4], [4, 10]] } },
  verts: { n: 'Go long', d: 'Deep passes', r: { 8: [[44, 3]], 9: [[44, -3]], 10: [[16, 0], [34, 8]], 5: [[13, 0], [15, 6]] } },
  curls: { n: 'Curls', d: 'Ten yards, turn around', r: { 8: [[13, 0], [10, 2]], 9: [[13, 0], [10, -2]], 10: [[8, 0], [6, 2]], 5: [[7, 0], [6, -1]], 7: [[0, 5], [2, 11]] } },
  cross: { n: 'Crossers', d: 'Receivers swap sides', r: { 8: [[9, 0], [12, 26]], 9: [[16, 0], [26, -18]], 10: [[4, 0], [6, 24]], 5: [[12, 0], [22, 6]] } },
  inside: { n: 'Up the middle', d: 'Short run', run: [[2, -1], [14, 0]] }, sweep: { n: 'Sweep right', d: 'Outside run', run: [[-3, 10], [5, 14], [20, 15]] }, toss: { n: 'Sweep left', d: 'Outside run', run: [[-3, -9], [5, -14], [20, -15]] },
  punt: { n: 'Punt', d: 'Give it up, far away', kick: 1 }, fg: { n: 'Field goal', d: 'Three points', kick: 1 },
};
const SPEED = [6, 6, 6, 6.1, 6.1, 7.2, 7, 8, 8.3, 8.3, 8.2], DSPD = [6.1, 6.1, 6.1, 6.8, 6.8, 7.3, 7.8, 7.4, 8, 8, 7.9];
const cl = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot;
/** Moves a man towards the velocity he wants. The browser uses this too, so your own player answers at once. */
export function drive(m, wx, wy, dt) { const ax = wx - m.vx, ay = wy - m.vy, a = hyp(ax, ay), lim = (hyp(wx, wy) < .1 ? 30 : 21) * dt, k = a > lim ? lim / a : 1; m.vx += ax * k; m.vy += ay * k; m.x += m.vx * dt; m.y += m.vy * dt; if (hyp(m.vx, m.vy) > .6) m.yaw = Math.atan2(m.vy, m.vx); }
/** Top speed of a player-controlled man. */
export const paceOf = (i, off, sprint, tired) => (off ? SPEED : DSPD)[i] * (sprint && !tired ? 1.06 : .78);

export class Football {
  constructor(rnd = Math.random) { this.rnd = rnd; this.g = null; this.ev = []; this.dirty = false; this.was = 0; }
  get on() { return !!this.g; }
  has(id) { return !!this.g && (this.g.crew.includes(id) || this.g.bench.includes(id)); }
  man(id) { return this.g?.men.findIndex(m => m.who === id) ?? -1; }
  say(k, d = {}) { this.ev.push({ k, ...d }); this.dirty = true; }
  /** How good the visitors are. They go a little easier on a short team, because computer team-mates help less than friends do. */
  get k() { const g = this.g; return OPPS[g.opp].k * (1 - EASY * (MAX - g.crew.length) / (MAX - 1)); }
  // ---- the locker room
  open(id, now, alone) {
    if (this.g) return false; const men = []; for (let t = 0; t < 2; t++) for (let i = 0; i < 11; i++) men.push({ t, i, who: '', x: 0, y: 0, vx: 0, vy: 0, yaw: t ? Math.PI : 0, st: 0, stT: 0, cool: 0, eng: -1, engT: 0, free: 0, gas: 1, in: [0, 0, 0], inAt: 0, reach: 0, ri: 0, spinC: 0 });
    this.g = { ph: 'lobby', t: 0, at: now, end: now + (alone ? ALONE_MS : LOBBY_MS), cap: id, crew: [id], bench: [], wish: {}, votes: {}, men, opp: Math.floor(this.rnd() * OPPS.length), score: [0, 0], half: 1, clock: HALF, poss: 0, los: -25, first: -15, down: 1, play: '', ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, h: -1, air: 0, to: -1, T: 0, k: '' }, log: '', stats: {}, ot: false, kickT: 0, meter: 0, stop: true }; this.was = now; this.dirty = true; return true;
  }
  join(id) { const g = this.g; if (!g || this.has(id) || g.ph === 'end') return false; if (g.crew.length >= MAX) g.bench.push(id); else { g.crew.push(id); if (g.ph !== 'lobby') this.place(id); } this.dirty = true; return true; }
  /** A late player takes over the most wanted place nobody plays yet. */
  place(id) { const g = this.g, i = [...(JOBS[g.wish[id]] ?? []), 8, 9, 7, 5, 10, 6, 3, 4, 1, 2, 0].find(i => !g.men[i].who); if (i !== undefined) { g.men[i].who = id; g.men[i].in = [0, 0, 0]; } }
  quit(id) { const g = this.g; if (!g || !this.has(id)) return false; g.bench = g.bench.filter(q => q !== id); if (g.crew.includes(id)) { g.crew = g.crew.filter(q => q !== id); const m = g.men.find(q => q.who === id); if (m) m.who = ''; delete g.wish[id]; delete g.votes[id]; const n = g.bench.shift(); if (n) { g.crew.push(n); if (g.ph !== 'lobby') this.place(n); } } if (g.cap === id) g.cap = g.crew[0]; if (!g.crew.length) this.g = null; this.dirty = true; return true; }
  wish(id, p) { const g = this.g; if (g?.ph !== 'lobby' || !g.crew.includes(id) || typeof p !== 'string' || !Object.hasOwn(JOBS, p)) return false; g.wish[id] = p; this.dirty = true; return true; }
  /** One vote per person and position. */
  vote(id, p, who) { const g = this.g; if (g?.ph !== 'lobby' || !g.crew.includes(id) || typeof p !== 'string' || !Object.hasOwn(JOBS, p) || typeof who !== 'string' || g.wish[who] !== p) return false; (g.votes[id] ??= {})[p] = who; this.dirty = true; return true; }
  count(p, who) { return Object.values(this.g.votes).filter(v => v[p] === who).length; }
  /** Most votes gets the place; on a tie, whoever came first. Everyone left over gets the next best. */
  assign() { const g = this.g, left = []; for (const p of Object.keys(JOBS)) { const L = g.crew.filter(c => g.wish[c] === p).sort((a, b) => this.count(p, b) - this.count(p, a) || g.crew.indexOf(a) - g.crew.indexOf(b)); for (const [k, c] of L.entries()) if (k < JOBS[p].length) g.men[JOBS[p][k]].who = c; else left.push(c); } const free = [6, 8, 7, 9, 5, 10, 3, 4, 1, 2, 0].filter(i => !g.men[i].who); for (const c of [...g.crew.filter(c => !g.wish[c]), ...left]) g.men[free.shift()].who = c; }
  go(id) { const g = this.g; if (g?.ph !== 'lobby' || g.cap !== id) return false; this.kickoff(); return true; }
  kickoff() { this.assign(); this.phase('intro'); this.spot(0, -25); for (const m of this.g.men) { m.x = m.t ? 8 : -8; m.y = (m.i - 5) * 2.1; m.yaw = m.t ? Math.PI : 0; } }
  phase(p) { this.g.ph = p; this.g.t = 0; this.dirty = true; }
  // ---- what players send
  input(id, x, y, sprint, now) { const m = this.g?.men[this.man(id)]; if (!m || !Number.isFinite(x) || !Number.isFinite(y)) return; const l = Math.max(1, hyp(x, y)); m.in = [x / l, y / l, sprint ? 1 : 0]; m.inAt = now; }
  /** Calls a play: the quarterback's job. */
  pick(id, p) { const g = this.g; if (!g || g.ph !== 'huddle' || g.poss !== 0 || typeof p !== 'string' || !Object.hasOwn(PLAYS, p) || this.caller() !== id) return false; this.call(p); return true; }
  /** The person who calls plays: the quarterback, or else the captain. */
  caller() { const g = this.g; return g.men[6].who || g.cap; }
  /** The one action button. What it does depends on the moment. */
  act(id, q) {
    const g = this.g, k = this.man(id), m = g?.men[k]; if (!m || m.st === 3) return false; if (g.ph === 'set') { if (g.poss === 0 && this.caller() === id && g.t > 1) { this.snap(); return true; } return false; } if (g.ph !== 'live') return false;
    if (g.play === 'fg' && g.poss === 0 && !g.kickT && this.caller() === id) { this.boot(Number.isFinite(q) ? cl(q, 0, 1) : .5); return true; }
    if (g.ball.h === k) { if (m.spinC > 0) return false; m.spinC = 2.4; this.st(m, 7, .55); return true; } if (g.ball.air) { m.reach = .55; this.st(m, 5, .5); return true; }
    if (m.t === g.poss && g.ball.h === g.poss * 11 + 6 && JOB_R.includes(m.i)) { m.call = 2; return true; } // waving for the ball
    if (m.t !== g.poss && m.cool <= 0 && m.eng < 0) { m.cool = 1.5; this.st(m, 6, .45); const v = hyp(m.vx, m.vy) || 1, c = g.men[g.ball.h]; let dx = m.vx / v, dy = m.vy / v; if (c && hyp(c.x - m.x, c.y - m.y) < 5) { const d = hyp(c.x - m.x, c.y - m.y) || 1; dx = (c.x - m.x) / d; dy = (c.y - m.y) / d; } m.vx = dx * 11; m.vy = dy * 11; return true; } return false;
  }
  throwTo(id, to) { const g = this.g, k = this.man(id); if (g?.ph !== 'live' || g.ball.h !== k || k !== 6 || ![5, 7, 8, 9, 10].includes(to) || (g.men[6].x - g.los) * 1 > 0 || PLAYS[g.play].run) return false; this.pass(to); return true; }
  // ---- the game
  st(m, s, t) { m.st = s; m.stT = t; }
  dir(t = this.g.poss) { return t ? -1 : 1; }
  spot(t, x) { const g = this.g; g.poss = t; g.los = cl(x, -49.2, 49.2); g.down = 1; g.first = g.los + this.dir() * 10; if (Math.abs(g.first) > 50) g.first = 50 * this.dir(); }
  huddle() { const g = this.g; g.play = ''; g.kickT = 0; g.ball.air = 0; g.ball.h = -1; g.ball.x = g.los; g.ball.y = 0; g.ball.z = .1; for (const m of g.men) { m.eng = -1; m.engT = m.free = m.reach = 0; m.ri = 0; if (m.st !== 3) m.st = 0; } this.phase('huddle'); }
  call(p) { this.g.play = p; this.g.stop = false; this.phase('set'); }
  /** What the computer calls. */
  choose() { const g = this.g, to = 50 - g.los * this.dir(), need = (g.first - g.los) * this.dir(), r = this.rnd(); if (g.down === 4) { if (to < 36 && !(need < 1.5 && to < 8)) return 'fg'; if (need > 2.5 || to > 60) return 'punt'; } if (need < 3) return r < .6 ? 'inside' : r < .8 ? 'sweep' : 'slants'; if (need > 11) return r < .4 ? 'verts' : r < .75 ? 'cross' : 'curls'; return ['slants', 'curls', 'cross', 'inside', 'sweep', 'toss', 'verts'][Math.floor(r * 7)]; }
  home(m) { const g = this.g, d = this.dir(), f = (m.t === g.poss ? FO : FD)[m.i]; return [cl(g.los + d * f[0], -59, 59), d * f[1]]; }
  snap() { const g = this.g; this.phase('live'); g.ball.h = 6 + g.poss * 11; g.meter = 0; for (const m of g.men) { if (m.st < 3) m.st = 0; [m.sx, m.sy] = this.home(m); m.x0 = m.x; } this.say('snap'); }
  pass(to) {
    const g = this.g, q = g.men[g.ball.h], r = g.men[g.poss * 11 + to], b = g.ball, d0 = hyp(r.x - q.x, r.y - q.y); let T = .4 + d0 / 25; for (let i = 0; i < 2; i++) T = .4 + hyp(r.x + r.vx * T - q.x, r.y + r.vy * T - q.y) / 25;
    const near = Math.min(9, ...g.men.filter(m => m.t !== g.poss && m.eng < 0).map(m => hyp(m.x - q.x, m.y - q.y))), er = (.25 + d0 * .028) * (near < 2.5 ? 2 : 1), tx = r.x + r.vx * T * .96 + (this.rnd() - .5) * 2 * er, ty = r.y + r.vy * T * .96 + (this.rnd() - .5) * 2 * er;
    Object.assign(b, { h: -1, x: q.x, y: q.y, z: 2.1, air: T, T, to: g.men.indexOf(r), vx: (tx - q.x) / T, vy: (ty - q.y) / T, vz: 10.7 * T / 2 - .5 / T, k: 'pass', tx, ty }); q.yaw = Math.atan2(ty - q.y, tx - q.x); this.st(q, 4, .5); this.say('throw', { m: g.poss * 11 + 6 });
  }
  /** A field goal. q: how well it was struck, 0 to 1. */
  boot(q) { const g = this.g, to = 50 - g.los * this.dir() + 17, good = this.rnd() < cl(1.5 - to / 60, .1, 1) * (.25 + .78 * q); g.kickT = 1.9; g.kick = good; const b = g.ball, k = g.men[g.poss * 11 + 6], d = this.dir(); this.st(k, 9, .6); Object.assign(b, { h: -1, air: 1.9, T: 1.9, to: -1, k: 'fg', vx: (60 * d - k.x) / 1.9, vy: good ? (this.rnd() - .5) * 1.4 : (this.rnd() < .5 ? -1 : 1) * (3 + this.rnd() * 3), vz: 13.2, x: k.x, y: k.y, z: .3 }); this.say('kick'); }
  punt() { const g = this.g, b = g.ball, k = g.men[g.poss * 11 + 6], d = this.dir(); g.kickT = 2.6; this.st(k, 9, .6); Object.assign(b, { h: -1, x: k.x, y: k.y, z: 1, air: 2.6, T: 2.6, to: -1, k: 'punt', vx: d * (38 + this.rnd() * 14) / 2.6, vy: (this.rnd() - .5) * 5, vz: 13.8 }); this.say('kick'); }
  point(m, k, n = 1) { if (!m?.who) return; const s = this.g.stats[m.who] ??= { td: 0, yds: 0, tk: 0, int: 0 }; s[k] += n; }
  score(t, n, text) { const g = this.g; g.score[t] += n; g.stop = true; this.over('score', text, { t, n }); g.next = [1 - t, (1 - t ? 1 : -1) * 25]; }
  /** The play is dead. */
  over(why, text, d = {}) { const g = this.g; g.log = text; g.why = why; g.next = null; this.phase('dead'); this.say(why, { text, ...d }); }
  nm(m) { return m.who ? '@' + m.who + '@' : `${m.t ? OPPS[this.g.opp].s : 'UW'} number ${NUM[m.i]}`; }
  /** Where the ball was stopped decides what comes next. */
  stopAt(x, m, by, sack) {
    const g = this.g, d = this.dir(m.t), y = Math.round((x - g.los) * d); if (m.t !== g.poss) { this.over('turn', `${this.nm(m)} brings the interception back`); g.next = [m.t, cl(x, -48, 48)]; return; }
    if (x * d <= -50) { g.score[1 - m.t] += 2; g.stop = true; this.over('score', `Safety! ${by ? this.nm(by) : 'Out of the back'}`, { t: 1 - m.t, n: 2 }); g.next = [1 - m.t, -this.dir(1 - m.t) * 15]; return; }
    this.point(m, 'yds', y); if (by) this.point(by, 'tk'); const text = sack ? `Sack by ${this.nm(by)}` : `${this.nm(m)}, ${y >= 0 ? `${y} yard${y === 1 ? '' : 's'}` : `loss of ${-y}`}`; g.los = cl(x, -49.2, 49.2); if ((x - g.first) * d >= 0) { this.over('first', `${text}. First down`); g.down = 1; g.first = g.los + d * 10; if (Math.abs(g.first) > 50) g.first = 50 * d; } else { const was = g.down++; this.over(sack ? 'sack' : 'tackle', was === 4 ? `${text}. Turnover on downs` : text); if (was === 4) g.next = [1 - g.poss, x]; }
  }
  incomplete(text) { const g = this.g; g.stop = true; const was = g.down++; this.over('miss', was === 4 ? `${text}. Turnover on downs` : text); if (was === 4) g.next = [1 - g.poss, g.los]; }
  arrive() {
    const g = this.g, b = g.ball; b.air = 0; if (b.k === 'fg') { if (g.kick) this.score(g.poss, 3, 'The kick is good'); else { const t = 1 - g.poss; this.over('miss', 'No good, wide'); g.stop = true; g.next = [t, g.los]; } return; } if (b.k === 'punt') { const t = 1 - g.poss, x = Math.abs(b.x) >= 50 ? Math.sign(b.x) * 30 : b.x; this.over('punt', `Punt, ${Math.round(Math.abs(x - g.los))} yards`); g.next = [t, x]; return; }
    const D = m => hyp(m.x - b.x, m.y - b.y), up = g.men.filter(m => m.st !== 3 && m.eng < 0), R = up.filter(m => m.t === g.poss && m.i >= 5 && m.i !== 6 && D(m) < 2).sort((p, q) => D(p) - D(q))[0], C = up.filter(m => m.t !== g.poss && D(m) < 1.8).sort((p, q) => D(p) - D(q)), c = C[0], oob = Math.abs(b.y) > WIDE || Math.abs(b.x) > 60;
    if (oob) return this.incomplete('Out of bounds'); if (R) { const p = (R.who ? .72 : .87) - D(R) * .07 - Math.min(2, C.length) * .2 + (R.reach > 0 ? .27 : 0) - (c?.reach > 0 ? .25 : 0); if (this.rnd() < p) { b.h = g.men.indexOf(R); this.st(R, 5, .3); this.say('catch', { m: b.h }); return; } }
    if (c && this.rnd() < (c.reach > 0 ? .5 : .11)) { b.h = g.men.indexOf(c); this.point(c, 'int'); this.st(c, 5, .3); this.say('int', { m: b.h, text: `Intercepted by ${this.nm(c)}` }); return; } this.incomplete(c ? 'Broken up' : 'Incomplete');
  }
  /** Where the computer wants a man to go: velocity, yards per second. */
  think(m, k) {
    const g = this.g, b = g.ball, d = this.dir(), off = m.t === g.poss, q0 = g.poss === 0 && g.men[6].who, /* a person at quarterback gets a little more time */ top = (off ? SPEED : DSPD)[m.i] * (m.t ? this.k : 1) * .94, P = PLAYS[g.play], car = g.men[b.h], to = (x, y, s = 1) => { const dx = x - m.x, dy = y - m.y, l = hyp(dx, dy); return l < .25 ? [0, 0] : [dx / l * top * s * Math.min(1, l / 1.2), dy / l * top * s * Math.min(1, l / 1.2)]; };
    if (car && b.h === k) { // carrying the ball
      const own = this.dir(m.t); if (m.i === 6 && off && !P.run && !P.kick) return this.qb(m, to);
      if (P.run && off && m.ri < P.run.length) { const r = P.run[m.ri], x = g.los + d * r[0], y = d * r[1]; if (hyp(x - m.x, y - m.y) < 1.6 || (x - m.x) * d < -.5) m.ri++; else if ((m.x - g.los) * d < 3) return to(x, y, 1); }
      let vx = own * 1, vy = 0; for (const q of g.men) if (q.t !== m.t && q.st !== 3 && q.eng < 0) { const dx = m.x - q.x, dy = m.y - q.y, l = hyp(dx, dy); if (l < 8 && -dx * own > -1.5) { vy += Math.sign(dy || .1) * (8 - l) * .14; vx += dx / l * (8 - l) * .03; } } if (m.y > WIDE - 4) vy -= .9; if (m.y < 4 - WIDE) vy += .9; if (m.spinC <= 0 && g.men.some(q => q.t !== m.t && q.eng < 0 && q.st < 3 && hyp(q.x - m.x, q.y - m.y) < 1.8) && this.rnd() < .03) { m.spinC = 3; this.st(m, 7, .5); } const l = hyp(vx, vy) || 1; return [vx / l * top, vy / l * top];
    }
    if (b.air && b.k === 'pass' && (k === b.to || !off && m.i > 4 && hyp(b.tx - m.x, b.ty - m.y) < 10)) return to(b.tx, b.ty, 1.05);
    if (car && (car.t !== g.poss || car.i !== 6 || (car.x - g.los) * d > 0 || P.run && g.t > .7)) { if (car.t !== m.t) { const l = hyp(car.x - m.x, car.y - m.y), T = Math.min(1.1, l / 9); return to(car.x + car.vx * T, car.y + car.vy * T, 1.03); } const q = this.foe(m, 9); return q ? to(q.x, q.y) : to(car.x + this.dir(m.t) * 5, car.y * .9, .9); }
    if (off) { if (P.kick || m.i < 5 || P.run && m.i !== 7) { const q = this.foe(m, P.run ? 6 : 4.5); return q ? to(q.x - d * .3, q.y) : to(m.sx + (P.run ? d * 2 : -d * 1.5), m.sy, .7); } if (m.i === 6) return to(m.sx - d * 2, m.sy, .6); const R = P.r?.[m.i]; if (!R) return m.i === 7 && P.run ? to(g.men[m.t * 11 + 6].x - d, g.men[m.t * 11 + 6].y, .9) : (q => q ? to(q.x, q.y) : to(m.sx, m.sy))(this.foe(m, 6)); if (m.ri >= R.length) return m.ri && R.length > 1 && g.play === 'curls' ? [0, 0] : [d * top * .8, 0]; const r = R[m.ri], x = m.sx + d * r[0], y = cl(m.sy + d * r[1], 2 - WIDE, WIDE - 2); if (hyp(x - m.x, y - m.y) < 1.3) m.ri++; return to(x, y); }
    if (m.i < 5 || P.kick) return to(g.men[g.poss * 11 + 6].x, g.men[g.poss * 11 + 6].y, q0 && g.t < 2.4 ? .7 : 1); if (m.i === 6) { const deep = Math.max(...[5, 8, 9, 10].map(i => (g.men[g.poss * 11 + i].x - g.los) * d)); return to(g.los + d * Math.max(14, deep + 5), g.men[g.poss * 11 + 8].y * .25 + g.men[g.poss * 11 + 9].y * .25, .95); }
    const c = g.men[g.poss * 11 + m.i]; return to(c.x + d * (g.t < 1 ? 4 : 1.4) - c.vx * .22, c.y - c.vy * .22);
  }
  /** Nearest opponent in front who is nobody's yet. */
  foe(m, far) { let b = null, bd = far; for (const q of this.g.men) if (q.t !== m.t && q.st !== 3 && q.eng < 0 && q.free <= 0) { const l = hyp(q.x - m.x, q.y - m.y); if (l < bd) { bd = l; b = q; } } return b; }
  qb(m, to) {
    const g = this.g, d = this.dir(), P = PLAYS[g.play], foes = g.men.filter(q => q.t !== m.t), gap = Math.min(...foes.filter(q => q.eng < 0).map(q => hyp(q.x - m.x, q.y - m.y))), hot = gap < 3.4;
    if (g.t > 1.5 || hot && g.t > .9) { let best = -9, to = 8; for (const i of Object.keys(P.r)) { const r = g.men[m.t * 11 + +i], open = Math.min(...foes.map(q => hyp(q.x - r.x - r.vx * .5, q.y - r.y - r.vy * .5))), v = Math.min(6, open) + Math.min(14, (r.x - g.los) * d) * .12 + (r.call > 0 ? 2.5 : 0) + this.rnd(); if (v > best) { best = v; to = +i; } } if (best > 5.6 - g.t * .7 || hot || g.t > 4) { this.pass(to); return [0, 0]; } }
    return to(m.sx - d * 2.5, m.sy, .7);
  }
  step(dt, now) {
    const g = this.g, b = g.ball; g.t += dt; if (g.ph === 'lobby') { if (now >= g.end) this.kickoff(); return; } if (g.ph === 'intro') { if (g.t > INTRO) this.huddle(); return; } if (g.ph === 'end') { if (g.t > OUTRO) { this.g = null; this.dirty = true; } return; }
    if (!g.stop && g.clock > 0) g.clock = Math.max(0, g.clock - dt);
    for (const m of g.men) { if (m.stT > 0 && (m.stT -= dt) <= 0) m.st = 0; m.cool -= dt; m.free -= dt; m.reach -= dt; m.spinC -= dt; m.call = Math.max(0, (m.call ?? 0) - dt); if (m.who && now - m.inAt > 1500) m.in = [0, 0, 0]; }
    if (g.ph === 'dead') { const hero = g.why === 'score' && b.h >= 0 ? g.men[b.h] : null;
      for (const [k, m] of g.men.entries()) { if (m.st === 3) continue; if (!hero || k === b.h || g.t < .25) { drive(m, m.vx * .9, m.vy * .9, dt); continue; }
        // the scorer's friends run in and make a ring; the others walk away
        const ours = m.t === hero.t, a = Math.PI * (.5 + m.i / 5.5), R = ours ? 1.9 + m.i % 3 * .7 : 14, tx = hero.x + (ours ? Math.cos(a) * R : -this.dir(hero.t) * R), ty = hero.y + (ours ? Math.sin(a) * R : (m.i - 5) * 1.6), dx = tx - m.x, dy = ty - m.y, l = hyp(dx, dy), v = l < .3 ? 0 : Math.min(ours ? 6.5 : 2.2, l * 3); drive(m, dx / (l || 1) * v, dy / (l || 1) * v, dt); if (ours && l < .5) m.yaw = Math.atan2(hero.y - m.y, hero.x - m.x); }
      if (hero) for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const p = g.men[i], r = g.men[j], dx = r.x - p.x, dy = r.y - p.y, l = hyp(dx, dy) || .01; if (l > 1 || p.st === 3 || r.st === 3) continue; const s = (1 - l) / l * (i === b.h || j === b.h ? 1 : .5) * .3; if (i !== b.h) { p.x -= dx * s; p.y -= dy * s; } if (j !== b.h) { r.x += dx * s; r.y += dy * s; } }
      for (const m of g.men) { m.x = cl(m.x, -64, 64); m.y = cl(m.y, -30, 30); } if (b.h >= 0) { const c = g.men[b.h]; b.x = c.x; b.y = c.y; b.z = c.st === 3 ? .3 : 1.1; } if (g.t > (g.why === 'score' ? 6.5 : g.why === 'turn' ? 4 : 2.8)) this.after(); return; }
    if (g.ph === 'huddle') { for (const m of g.men) { const [hx, hy] = this.home(m), d = this.dir(m.t), x = g.los - d * (m.t === g.poss ? 8 : 5) + (hx - g.los) * .2, y = hy * .28, l = hyp(x - m.x, y - m.y); m.st === 3 ? 0 : drive(m, l > .3 ? (x - m.x) / l * Math.min(6, l * 2.5) : 0, l > .3 ? (y - m.y) / l * Math.min(6, l * 2.5) : 0, dt); } if (g.t > (g.poss || !this.caller() ? 2.6 : 12)) this.call(this.choose()); return; }
    if (g.ph === 'set') { let ok = true; for (const m of g.men) { const [x, y] = this.home(m), l = hyp(x - m.x, y - m.y); if (l > .35) { ok = false; const v = Math.min(g.t > 3.5 ? 14 : 7.5, l * 4); drive(m, (x - m.x) / l * v, (y - m.y) / l * v, dt); } else { m.vx = m.vy = 0; m.yaw = m.t ? Math.PI : 0; m.st = m.i < 5 ? 1 : 0; } } const human = g.poss === 0 && g.men[6].who && g.play !== 'punt'; if (ok && g.t > (human ? 9 : 3) || g.t > 11) this.snap(); return; }
    this.live(dt, now);
  }
  live(dt) {
    const g = this.g, b = g.ball, P = PLAYS[g.play], q = g.men[g.poss * 11 + 6], d = this.dir(); g.meter += dt;
    if (g.play === 'punt' && !g.kickT && g.t > 1.1) this.punt(); if (g.play === 'fg' && !g.kickT && g.t > (g.poss === 0 && this.caller() ? 5 : 1.2)) this.boot(g.poss === 0 && this.caller() ? .2 : .6 + this.rnd() * .4); if (P.run && b.h === g.men.indexOf(q) && g.t > .55) { b.h = g.poss * 11 + 7; this.say('hand', { m: b.h }); }
    g.men.forEach((m, k) => {
      if (m.st === 3) { m.vx = m.vy = 0; return; } let [wx, wy] = [0, 0]; if (m.st === 6) { [wx, wy] = [m.vx, m.vy]; } else if (m.who) { const [x, y, s] = m.in, run = s && hyp(x, y) > .3; m.gas = cl(m.gas + (run ? -dt / 7 : dt / 5), 0, 1); const v = paceOf(m.i, m.t === g.poss, run, m.gas <= .02); wx = x * v; wy = y * v; } else [wx, wy] = this.think(m, k);
      if (P.kick) { if (k === g.men.indexOf(q)) wx = wy = 0; } if (m.eng >= 0) { const e = g.men[m.eng]; m.engT -= dt; if (m.engT <= 0 || e.st === 3 || b.h === k || b.h === m.eng) { const r = m.t === g.poss ? e : m; r.free = 1.6; e.eng = m.eng = -1; m.engT = e.engT = 0; } else { wx *= .16; wy *= .16; m.st = 2; m.stT = .12; m.yaw = Math.atan2(e.y - m.y, e.x - m.x); } } if (m.cool > .6 && m.st === 0 && m.t !== g.poss && m.cool < 1) { wx *= .35; wy *= .35; }
      const y0 = m.yaw; drive(m, wx, wy, dt); if (m.eng >= 0 || m.st === 4) m.yaw = y0; m.x = cl(m.x, -64, 64); m.y = cl(m.y, -30, 30);
    });
    // bodies: blockers lock on, the others push past each other
    for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const p = g.men[i], r = g.men[j], dx = r.x - p.x, dy = r.y - p.y; if (dx > 1.2 || dx < -1.2 || dy > 1.2 || dy < -1.2 || p.st === 3 || r.st === 3) continue; const l = hyp(dx, dy) || .01; if (l < .8) { const s = (.8 - l) / l * .5; p.x -= dx * s; p.y -= dy * s; r.x += dx * s; r.y += dy * s; } if (p.t !== r.t && l < 1.15 && p.eng < 0 && r.eng < 0 && b.h !== i && b.h !== j) { const o = p.t === (b.h >= 0 ? g.men[b.h].t : g.poss) ? p : r, e = o === p ? r : p; if (e.free <= 0 && (o.i < 5 || P.run || P.kick || b.h >= 0 && g.men[b.h].i !== 6)) { p.eng = j; r.eng = i; const T = (o.i < 5 ? g.poss === 0 && g.men[6].who ? 2.9 : 2.1 : .9) + this.rnd() * (o.i < 5 ? 2.6 : 1.2); p.engT = r.engT = T / (e.t ? this.k : 1); } } }
    if (b.air) { b.air -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 10.7 * dt; if (b.air <= 0) this.arrive(); return; }
    const c = g.men[b.h]; if (!c) return; b.x = c.x; b.y = c.y; b.z = 1.2; const own = this.dir(c.t);
    if (c.x * own >= 50) { this.point(c, 'td'); this.st(c, 8, 6); this.score(c.t, this.rnd() < .95 ? 7 : 6, `Touchdown ${this.nm(c)}`); return; } if (Math.abs(c.y) > WIDE || Math.abs(c.x) > 60) { this.stopAt(c.x, c, null); return; }
    for (const m of g.men) { if (m.t === c.t || m.eng >= 0 || m.st === 3 || (m.tk ?? 0) > g.t) continue; const l = hyp(m.x - c.x, m.y - c.y), dive = m.st === 6; if (l > (dive ? 1.7 : 1.05)) continue; m.tk = g.t + .9; const p = (m.who ? .85 : .74) * (c.st === 7 ? .14 : 1) * (c.t ? 1 : .96); if (this.rnd() < p) { this.st(c, 3, 2.4); this.st(m, 3, 1.8); this.say('hit', { m: g.men.indexOf(m), c: b.h }); this.stopAt(c.x, c, m, c.i === 6 && !g.kickT && (c.x - g.los) * d < 0 && c.t === g.poss); return; } this.st(m, 3, 1); c.vx *= .6; c.vy *= .6; this.say('broken', { m: b.h }); }
  }
  /** After the whistle: next down, the other team, half time or the end. */
  after() {
    const g = this.g; for (const m of g.men) { m.st = 0; m.stT = 0; m.tk = 0; } if (g.next) this.spot(g.next[0], g.next[1]); if (g.ot && g.score[0] !== g.score[1]) return this.finish();
    if (g.clock <= 0) { g.stop = true; if (g.half === 1) { g.half = 2; g.clock = HALF; this.spot(1, 25); this.say('half', { text: 'Second half' }); } else if (g.score[0] === g.score[1] && !g.ot) { g.ot = true; g.half = 3; g.clock = 90; this.spot(0, -25); this.say('half', { text: 'Overtime. Next score wins' }); } else return this.finish(); } this.huddle();
  }
  finish() { const g = this.g; this.phase('end'); g.won = g.score[0] > g.score[1]; for (const m of g.men) { m.st = m.t === (g.won ? 0 : 1) ? 8 : 0; m.stT = 99; m.vx = m.vy = 0; m.x = m.t ? 14 + m.i % 4 * 1.6 : -2 + m.i % 4 * 1.5; m.y = (m.i / 4 | 0) * 1.7 - 2; m.yaw = Math.PI / 2; } this.say('end', { won: g.won, tie: g.score[0] === g.score[1], crew: [...g.crew] }); }
  /** Runs the match up to now. True when something worth telling everyone about happened. */
  tick(now) { if (!this.g) { const d = this.dirty; this.dirty = false; return d; } let n = 0; if (now - this.was > 1000) this.was = now - 1000; while (this.g && now - this.was >= STEP * 1000 && n++ < 40) { this.was += STEP * 1000; this.step(STEP, now); } const d = this.dirty; this.dirty = false; return d; }
  state() { const g = this.g; if (!g) return null; return { ph: g.ph, end: g.end, cap: g.cap, crew: g.crew, bench: g.bench, wish: g.wish, votes: g.votes, who: g.men.slice(0, 11).map(m => m.who), opp: g.opp, score: g.score, half: g.half, poss: g.poss, los: g.los, first: g.first, down: g.down, play: g.play, caller: g.ph === 'lobby' ? '' : this.caller(), log: g.log, stats: g.stats, won: !!g.won, clock: g.clock, stop: g.stop, t: g.t }; }
  take() { return { g: this.state(), ev: this.ev.splice(0) }; }
  /** Positions of the ball and everyone on the field, small enough to send twenty times a second. */
  snap22(now) {
    const g = this.g, u = new Uint8Array(SNAP_BYTES), v = new DataView(u.buffer), b = g.ball; v.setFloat64(0, now, true); v.setInt16(8, Math.round(cl(b.x, -90, 90) * 100), true); v.setInt16(10, Math.round(b.y * 100), true); v.setInt16(12, Math.round(b.z * 100), true); u[14] = b.h < 0 ? 255 : b.h; u[15] = PH.indexOf(g.ph); v.setUint16(16, Math.round(g.clock * 10), true); let o = 18;
    for (const m of g.men) { v.setInt16(o, Math.round(m.x * 100), true); v.setInt16(o + 2, Math.round(m.y * 100), true); u[o + 4] = Math.round(((m.yaw / 6.283185307 % 1) + 1) % 1 * 255); u[o + 5] = m.st; o += 6; } return u;
  }
}
