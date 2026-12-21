/** Chess rules and a small alpha-beta player. No DOM and no three.js, so it runs in a worker and in tests.
 *  Squares are 0x88: file + rank * 16. Pieces are 1 to 6 (pawn, knight, bishop, rook, queen, king), negative for black. */
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const KN = [31, 33, 14, 18, -31, -33, -14, -18], DI = [15, 17, -15, -17], OR = [1, -1, 16, -16], ALL = [...DI, ...OR];
export const sq = (f: number, r: number) => f + r * 16, name = (s: number) => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
/** A move packs from, to, promotion piece and kind (0 quiet, 1 capture, 2 double step, 3 en passant, 4 castling). */
export const from = (m: number) => m & 127, to = (m: number) => m >> 7 & 127, promo = (m: number) => m >> 14 & 7, kind = (m: number) => m >> 17 & 7;
const mv = (a: number, b: number, k = 0, p = 0) => a | b << 7 | p << 14 | k << 17;
export type End = '' | 'mate' | 'stalemate' | 'repetition' | 'fifty' | 'material';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', L = ' PNBRQK';
let seed = 0x9e3779b9; const r32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z = Int32Array.from({ length: 13 * 128 * 2 }, r32), ZS = [r32(), r32()], ZC = Int32Array.from({ length: 32 }, r32), ZE = Int32Array.from({ length: 256 }, r32);
/** Castling rights that survive a move touching a square. */
const KEEP = new Uint8Array(128).fill(15); KEEP[0] = 13; KEEP[7] = 14; KEEP[4] = 12; KEEP[112] = 7; KEEP[119] = 11; KEEP[116] = 3;

export class Chess {
  b = new Int8Array(128); /** 1 white, -1 black. */ turn = 1; castle = 15; ep = -1; half = 0; kings = [0, 0]; h0 = 0; h1 = 0; moves: number[] = [];
  private st: number[] = []; private seen: number[] = [];
  constructor(fen = START) { this.load(fen); }
  load(fen: string) {
    const [p, t, c, e, h] = fen.split(' '); this.b.fill(0); let r = 7, f = 0; for (const x of p) if (x === '/') { r--; f = 0; } else if (x > '0' && x < '9') f += +x; else { const k = L.indexOf(x.toUpperCase()), s = sq(f++, r); this.b[s] = x < 'a' ? k : -k; if (k === K) this.kings[x < 'a' ? 0 : 1] = s; }
    this.turn = t === 'b' ? -1 : 1; this.castle = [...(c ?? '')].reduce((a, x) => a | ({ K: 1, Q: 2, k: 4, q: 8 } as Record<string, number>)[x], 0) || 0; this.ep = e && e !== '-' ? sq(e.charCodeAt(0) - 97, +e[1] - 1) : -1; this.half = +(h ?? 0) || 0; this.moves = []; this.st = []; this.h0 = this.h1 = 0;
    for (let s = 0; s < 128; s++) if (!(s & 136) && this.b[s]) this.x(this.b[s], s); if (this.turn < 0) { this.h0 ^= ZS[0]; this.h1 ^= ZS[1]; } this.state(); this.seen = [this.h0, this.h1];
  }
  private x(p: number, s: number) { const i = ((p + 6) * 128 + s) * 2; this.h0 ^= Z[i]; this.h1 ^= Z[i + 1]; }
  private state() { this.h0 ^= ZC[this.castle * 2]; this.h1 ^= ZC[this.castle * 2 + 1]; if (this.ep >= 0) { this.h0 ^= ZE[this.ep * 2]; this.h1 ^= ZE[this.ep * 2 + 1]; } }
  /** Is square s attacked by side c? */
  hit(s: number, c: number) {
    const b = this.b; let q = s - 15 * c; if (!(q & 136) && b[q] === P * c) return true; q = s - 17 * c; if (!(q & 136) && b[q] === P * c) return true;
    for (const d of KN) if (!((q = s + d) & 136) && b[q] === N * c) return true; for (const d of ALL) if (!((q = s + d) & 136) && b[q] === K * c) return true;
    for (let i = 0; i < 8; i++) { const d = ALL[i]; q = s + d; while (!(q & 136)) { const p = b[q] * c; if (p) { if (p === Q || p === (i < 4 ? B : R)) return true; break; } if (b[q]) break; q += d; } } return false;
  }
  get check() { return this.hit(this.kings[this.turn > 0 ? 0 : 1], -this.turn); }
  /** Moves that may still leave the king in check. */
  pseudo(caps = false): number[] {
    const b = this.b, c = this.turn, o: number[] = [];
    for (let s = 0; s < 128; s++) {
      if (s & 136) { s += 7; continue; } const p = b[s] * c; if (p <= 0) continue;
      if (p === P) {
        const f = s + 16 * c, last = c > 0 ? 7 : 0, put = (t: number, k: number) => { if (t >> 4 === last) { o.push(mv(s, t, k, Q)); if (!caps) for (const q of [N, R, B]) o.push(mv(s, t, k, q)); } else o.push(mv(s, t, k)); };
        if (!b[f] && (!caps || f >> 4 === last)) { put(f, 0); const g = f + 16 * c; if (!caps && s >> 4 === (c > 0 ? 1 : 6) && !b[g]) o.push(mv(s, g, 2)); } for (const d of [f - 1, f + 1]) if (!(d & 136)) { if (b[d] * c < 0) put(d, 1); else if (d === this.ep) o.push(mv(s, d, 3)); }
      } else {
        const D = p === N ? KN : p === B ? DI : p === R ? OR : ALL, one = p === N || p === K; for (const d of D) { let t = s + d; while (!(t & 136)) { const x = b[t] * c; if (x > 0) break; if (x < 0) { o.push(mv(s, t, 1)); break; } if (!caps) o.push(mv(s, t)); if (one) break; t += d; } }
        if (p === K && !caps) { const w = c > 0 ? 0 : 2; if (this.castle >> w & 1 && !b[s + 1] && !b[s + 2] && !this.hit(s, -c) && !this.hit(s + 1, -c)) o.push(mv(s, s + 2, 4)); if (this.castle >> w & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.hit(s, -c) && !this.hit(s - 1, -c)) o.push(mv(s, s - 2, 4)); }
      }
    } return o;
  }
  /** Plays a move. Returns false, with nothing changed, when it would leave the king in check. */
  play(m: number): boolean {
    const b = this.b, a = from(m), t = to(m), k = kind(m), c = this.turn, p = b[a], cs = k === 3 ? t - 16 * c : t, cap = b[cs]; this.st.push(m, cap, this.castle, this.ep, this.half, this.h0, this.h1); this.state();
    this.x(p, a); b[a] = 0; if (cap) { this.x(cap, cs); b[cs] = 0; } const q = promo(m) ? promo(m) * c : p; b[t] = q; this.x(q, t); if (k === 4) { const r0 = t > a ? a + 3 : a - 4, r1 = t > a ? a + 1 : a - 1; b[r1] = b[r0]; b[r0] = 0; this.x(b[r1], r0); this.x(b[r1], r1); }
    if (p === K * c) this.kings[c > 0 ? 0 : 1] = t; this.castle &= KEEP[a] & KEEP[t]; this.ep = k === 2 && (!((t + 1) & 136) && b[t + 1] === -c || !((t - 1) & 136) && b[t - 1] === -c) ? a + 16 * c : -1; this.half = cap || p === P * c ? 0 : this.half + 1; this.turn = -c; this.state(); this.h0 ^= ZS[0]; this.h1 ^= ZS[1]; this.moves.push(m); this.seen.push(this.h0, this.h1);
    if (this.hit(this.kings[c > 0 ? 0 : 1], -c)) { this.undo(); return false; } return true;
  }
  undo() {
    const S = this.st, h1 = S.pop()!, h0 = S.pop()!, half = S.pop()!, ep = S.pop()!, castle = S.pop()!, cap = S.pop()!, m = S.pop()!, b = this.b, a = from(m), t = to(m), k = kind(m), c = -this.turn; this.seen.length -= 2; this.moves.pop(); this.turn = c; this.h0 = h0; this.h1 = h1; this.half = half; this.ep = ep; this.castle = castle;
    b[a] = promo(m) ? P * c : b[t]; b[t] = 0; if (k === 3) b[t - 16 * c] = cap; else b[t] = cap; if (k === 4) { const r0 = t > a ? a + 3 : a - 4, r1 = t > a ? a + 1 : a - 1; b[r0] = b[r1]; b[r1] = 0; } if (b[a] === K * c) this.kings[c > 0 ? 0 : 1] = a;
  }
  /** Plays and takes back a null move for the search. */
  pass() { this.st.push(0, 0, this.castle, this.ep, this.half, this.h0, this.h1); this.state(); this.ep = -1; this.state(); this.turn = -this.turn; this.h0 ^= ZS[0]; this.h1 ^= ZS[1]; this.half++; this.seen.push(this.h0, this.h1); }
  unpass() { const S = this.st; this.h1 = S.pop()!; this.h0 = S.pop()!; this.half = S.pop()!; this.ep = S.pop()!; this.castle = S.pop()!; S.length -= 2; this.seen.length -= 2; this.turn = -this.turn; }
  legal(): number[] { return this.pseudo().filter(m => { if (!this.play(m)) return false; this.undo(); return true; }); }
  /** Piece taken by the last move, or 0. */
  get took() { return this.st.length ? this.st[this.st.length - 6] : 0; }
  /** How often the current position has been on the board. */
  reps() { const S = this.seen, n = S.length; let k = 1; for (let i = n - 6; i >= 0 && i >= n - 2 - this.half * 2; i -= 4) if (S[i] === this.h0 && S[i + 1] === this.h1) k++; return k; }
  /** Neither side can ever give mate: bare kings, one minor piece, or bishops that all stand on one color. */
  dead() { let n = 0, bi = 0, col = 0; for (let s = 0; s < 128; s++) if (!(s & 136)) { const p = Math.abs(this.b[s]); if (!p || p === K) continue; if (p === N) n++; else if (p === B) { bi++; col |= (s >> 4) + s & 1 ? 1 : 2; } else return false; } return n + bi < 2 || n === 0 && col !== 3; }
  end(): End { if (!this.legal().length) return this.check ? 'mate' : 'stalemate'; return this.dead() ? 'material' : this.half >= 100 ? 'fifty' : this.reps() >= 3 ? 'repetition' : ''; }
  /** Standard notation for a legal move in the current position. */
  san(m: number): string {
    const a = from(m), t = to(m), p = Math.abs(this.b[a]), k = kind(m); let s = ''; if (k === 4) s = t > a ? 'O-O' : 'O-O-O'; else if (p === P) s = (k === 1 || k === 3 ? 'abcdefgh'[a & 7] + 'x' : '') + name(t) + (promo(m) ? '=' + L[promo(m)] : '');
    else { const o = this.legal().filter(q => to(q) === t && from(q) !== a && Math.abs(this.b[from(q)]) === p), d = !o.length ? '' : !o.some(q => (from(q) & 7) === (a & 7)) ? name(a)[0] : !o.some(q => from(q) >> 4 === a >> 4) ? name(a)[1] : name(a); s = L[p] + d + (k === 1 ? 'x' : '') + name(t); }
    this.play(m); const c = this.check; if (c) s += this.legal().length ? '+' : '#'; this.undo(); return s;
  }
}

// ---- the player
const VAL = [0, 100, 320, 330, 500, 950, 0], MATE = 30000, INF = 32000;
/** Placement bonus by piece, file and rank from the owner's side, middle game and end game. */
const PST = [0, 1].map(eg => Array.from({ length: 7 }, (_, p) => Int16Array.from({ length: 128 }, (_, s) => {
  if (s & 136) return 0; const f = s & 7, r = s >> 4, cf = 3.5 - Math.abs(f - 3.5), cr = 3.5 - Math.abs(r - 3.5), c = cf + cr;
  return p === P ? eg ? [0, 4, 8, 18, 34, 60, 95, 0][r] : [0, 0, 4, 10, 16, 26, 45, 0][r] + (f > 2 && f < 5 ? [0, -14, 8, 18, 22, 14, 0, 0][r] : 0) + (r === 1 && (f > 4 || f < 3) ? 6 : 0) : p === N ? c * 8 - 32 - (r === 0 ? 8 : 0) : p === B ? c * 4 - 12 - (r === 0 ? 10 : 0) + (f === 1 && r === 1 || f === 6 && r === 1 ? 10 : 0) : p === R ? (r === 6 ? 18 : 0) + (r === 0 && f > 2 && f < 6 ? 6 : 0) : p === Q ? c * (eg ? 5 : 1.5) - 6 : p === K ? eg ? c * 9 - 28 : -r * 16 - (r === 0 && (f < 3 || f > 5) ? -26 : 0) - cf * 5 : 0;
})));
export interface Level { /** Deepest search in plies. */ depth: number; ms: number; /** Most positions to search, for tests that must play the same on every computer. The game leaves it out. */ nodes?: number; /** Random error on every move, in hundredths of a pawn. */ noise: number; /** Chance to overlook the reply altogether. */ slip: number }
const TN = 1 << 17;
export class Brain {
  private k0 = new Int32Array(TN); private k1 = new Int32Array(TN); private mvs = new Int32Array(TN); private sc = new Int16Array(TN); private inf = new Uint8Array(TN); private hist = new Int32Array(128 * 128); private kill = new Int32Array(128); private stop = 0; private max = 0; private out = false; nodes = 0; private g!: Chess;
  /** Score for the side to move. */
  eval(g = this.g): number {
    const b = g.b; let mg = 0, eg = 0, ph = 0, wb = 0, bb = 0; const pf = [new Int8Array(8), new Int8Array(8)];
    for (let s = 0; s < 128; s++) { if (s & 136) { s += 7; continue; } const p = b[s]; if (!p) continue; const a = p < 0 ? -p : p, c = p > 0 ? 1 : -1, q = p > 0 ? s : s ^ 112; mg += c * (VAL[a] + PST[0][a][q]); eg += c * (VAL[a] + (a === P ? 12 : 0) + PST[1][a][q]); if (a === P) pf[p > 0 ? 0 : 1][s & 7]++; else if (a !== K) ph += a === Q ? 4 : a === R ? 2 : 1; if (a === B) { if (p > 0) wb++; else bb++; let m = 0; for (const d of DI) { let t = s + d; while (!(t & 136) && !b[t]) { m++; t += d; } } mg += c * m * 3; eg += c * m * 3; } else if (a === R) { let m = 0; for (const d of OR) { let t = s + d; while (!(t & 136) && !b[t]) { m++; t += d; } } mg += c * m * 2; eg += c * m * 3; } }
    for (let i = 0; i < 2; i++) { const c = i ? -1 : 1, f = pf[i]; for (let k = 0; k < 8; k++) if (f[k]) { const x = (f[k] - 1) * 12 + (!(f[k - 1] || f[k + 1]) ? 12 : 0); mg -= c * x; eg -= c * x; } const ks = g.kings[i]; if ((ks >> 4) === (i ? 7 : 0)) for (const d of [15, 16, 17]) { const t = ks + d * c; if (!(t & 136) && b[t] === c) mg += c * 9; } }
    const d = (wb > 1 ? 28 : 0) - (bb > 1 ? 28 : 0); ph = Math.min(24, ph); return Math.round(((mg + d) * ph + (eg + d) * (24 - ph)) / 24) * g.turn + 8;
  }
  private order(L: number[], tt: number, ply: number) { const b = this.g.b, v = L.map(m => m === tt ? 1e9 : kind(m) === 1 ? 1e6 + VAL[Math.abs(b[to(m)])] * 10 - VAL[Math.abs(b[from(m)])] : promo(m) ? 9e5 : kind(m) === 3 ? 1e6 : m === this.kill[ply] ? 8e5 : this.hist[(m & 16383)]), ix = L.map((_, i) => i).sort((x, y) => v[y] - v[x]); return ix.map(i => L[i]); }
  private quiet(a: number, z: number, ply: number): number {
    if ((++this.nodes & 1023) === 0 && (performance.now() > this.stop || this.nodes >= this.max)) this.out = true; if (this.out) return 0; const g = this.g, e = this.eval(); if (e >= z) return e; if (e > a) a = e; if (ply > 40) return e;
    for (const m of this.order(g.pseudo(true), 0, 127)) { if (!promo(m) && e + VAL[Math.abs(g.b[to(m)])] + 180 < a) continue; if (!g.play(m)) continue; const s = -this.quiet(-z, -a, ply + 1); g.undo(); if (this.out) return 0; if (s >= z) return s; if (s > a) a = s; } return a;
  }
  private search(d: number, a: number, z: number, ply: number, nul = true): number {
    const g = this.g; if (ply && (g.half >= 100 || g.reps() > 1 || g.dead())) return 0; const ch = g.check; if (ch) d++; if (d <= 0) return this.quiet(a, z, ply); if ((++this.nodes & 1023) === 0 && (performance.now() > this.stop || this.nodes >= this.max)) this.out = true; if (this.out) return 0; if (ply > 90) return this.eval();
    const i = g.h0 & TN - 1, has = this.k0[i] === g.h0 && this.k1[i] === g.h1, tt = has ? this.mvs[i] : 0; if (has && ply && (this.inf[i] >> 2) >= d) { let s = this.sc[i]; if (s > MATE - 200) s -= ply; else if (s < 200 - MATE) s += ply; const f = this.inf[i] & 3; if (!f || f === 1 && s >= z || f === 2 && s <= a) return s; }
    if (nul && !ch && d > 2 && ply && Math.abs(z) < MATE - 200) { let big = false; for (let s = 0; s < 128 && !big; s++) if (!(s & 136) && g.b[s] * g.turn > 1 && g.b[s] * g.turn < 6) big = true; if (big && this.eval() >= z) { g.pass(); const s = -this.search(d - 3, -z, 1 - z, ply + 1, false); g.unpass(); if (this.out) return 0; if (s >= z) return s; } }
    let best = -INF, bm = 0, n = 0; const a0 = a;
    for (const m of this.order(g.pseudo(), tt, ply)) {
      if (!g.play(m)) continue; n++; const q = kind(m) !== 1 && kind(m) !== 3 && !promo(m); let s: number; if (n === 1) s = -this.search(d - 1, -z, -a, ply + 1); else { const r = q && n > 4 && d > 2 && !ch ? 1 + +(n > 12) : 0; s = -this.search(d - 1 - r, -a - 1, -a, ply + 1); if (s > a && (r || s < z)) s = -this.search(d - 1, -z, -a, ply + 1); } g.undo(); if (this.out) return 0;
      if (s > best) { best = s; bm = m; if (s > a) a = s; if (s >= z) { if (q) { this.kill[ply] = m; this.hist[m & 16383] += d * d; } break; } }
    }
    if (!n) return ch ? ply - MATE : 0; this.k0[i] = g.h0; this.k1[i] = g.h1; this.mvs[i] = bm; this.sc[i] = best > MATE - 200 ? best + ply : best < 200 - MATE ? best - ply : best; this.inf[i] = Math.min(60, d) << 2 | (best >= z ? 1 : best <= a0 ? 2 : 0); return best;
  }
  /** Picks a move. Weak levels score each move with an error, so they lose pieces the way people do. */
  think(g: Chess, lv: Level, rnd: () => number = Math.random): { m: number; s: number; d: number } {
    this.g = g; this.nodes = 0; this.out = false; this.hist.fill(0); this.kill.fill(0); this.stop = performance.now() + lv.ms; this.max = lv.nodes ?? Infinity; let L = g.legal(); if (!L.length) return { m: 0, s: 0, d: 0 }; let best = L[0], bs = 0, dd = 0; const noisy = lv.noise > 0;
    for (let d = 1; d <= lv.depth; d++) {
      let a = -INF; const R: [number, number][] = []; for (const m of L) { g.play(m); let s = noisy || !R.length ? -this.search(d - 1, -INF, INF, 1) : -this.search(d - 1, -a - 1, -a, 1); if (!noisy && R.length && s > a && !this.out) s = -this.search(d - 1, -INF, -a, 1); g.undo(); if (this.out) break; R.push([m, s]); if (s > a) a = s; }
      if (this.out && R.length < L.length) { if (!noisy && R.length && R[0][0] === best) { for (const [m, s] of R) if (s > bs) { bs = s; best = m; } } break; } // a half-finished round counts only once the old best move is in it
      R.sort((x, y) => y[1] - x[1]); L = R.map(r => r[0]); if (!noisy) { best = R[0][0]; bs = R[0][1]; } else { let t = -1e9; for (const [m, s] of R) { const e = s > MATE - 200 ? s : s + (rnd() + rnd() + rnd() - 1.5) * lv.noise * 1.4 + (kind(m) === 1 ? lv.noise * .15 : 0); if (e > t) { t = e; best = m; bs = s; } } } dd = d; if (Math.abs(bs) > MATE - 200 || L.length === 1) break;
    }
    if (lv.slip && rnd() < lv.slip && bs < MATE - 200) { let t = -1e9; for (const m of L) { const s = (kind(m) === 1 ? VAL[Math.abs(g.b[to(m)])] * .6 : 0) + rnd() * 120; if (s > t) { t = s; best = m; } } } return { m: best, s: bs, d: dd };
  }
}
