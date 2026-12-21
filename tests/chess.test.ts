import { Brain, Chess, name, from, to, type Level } from '../src/chess/rules';
const eq = (a: unknown, b: unknown, m: string) => { if (a !== b) throw new Error(`${m}: got ${a}, want ${b}`); };
const perft = (g: Chess, d: number): number => { if (!d) return 1; let n = 0; for (const m of g.pseudo()) if (g.play(m)) { n += perft(g, d - 1); g.undo(); } return n; };
/** Published move counts for positions full of castling, en passant and promotion. */
export function perfts() {
  for (const [f, d, n] of [['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 4, 197281], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]] as const) { const g = new Chess(f), h = [g.h0, g.h1].join(); eq(perft(g, d), n, f); eq([g.h0, g.h1].join(), h, 'key after undo'); }
}
/** A search with a node cap, which fails at once if the cap stops working. The cap is checked every 1024 positions, so a search can run a little past it.
 *  Where the clock is not under test, ms is a minute: a working cap always stops the search long before that, and a broken one cannot hang the run. */
const capped = (b: Brain, g: Chess, lv: Level, rnd?: () => number) => { const r = b.think(g, lv, rnd); if (b.nodes > lv.nodes! + 2048) throw new Error(`searched ${b.nodes} positions with a cap of ${lv.nodes}`); return r; };
const go = (g: Chess, s: string) => { for (const q of s.split(' ')) { const m = g.legal().find(x => g.san(x) === q); if (!m) throw new Error(`no ${q} in ${g.legal().map(x => g.san(x)).join(' ')}`); g.play(m); } return g; };
export function endings() {
  eq(go(new Chess(), 'f3 e5 g4 Qh4#').end(), 'mate', 'fool'); eq(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').end(), 'stalemate', 'stalemate'); eq(new Chess('8/8/4k3/8/8/3BK3/8/8 w - - 0 1').end(), 'material', 'bishop'); eq(new Chess('8/8/4k3/8/8/3RK3/8/8 w - - 0 1').end(), '', 'rook');
  eq(go(new Chess(), 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1').end(), '', 'twice'); eq(go(new Chess(), 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8').end(), 'repetition', 'three times'); eq(new Chess('8/8/4k3/8/8/3RK3/8/8 w - - 100 90').end(), 'fifty', 'fifty');
  eq(go(new Chess(), 'e4 a6 e5 d5 exd6').took, -1, 'en passant takes a pawn'); go(new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), 'O-O O-O-O'); go(new Chess('4k3/8/8/8/R6R/8/8/4K3 w - - 0 1'), 'Rae4+');
}
const M = (b: Brain, f: string) => { const g = new Chess(f), r = capped(b, g, { depth: 12, ms: 6e4, nodes: 750000, noise: 0, slip: 0 }); return g.san(r.m); };
export function tactics() { const b = new Brain(); eq(M(b, '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), 'Ra8#', 'back rank'); eq(M(b, 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'), 'Qxf7#', 'scholar'); eq(M(b, '4k3/8/8/3q4/8/4N3/8/4K3 w - - 0 1'), 'Nxd5', 'free queen'); eq(M(b, 'kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1'), 'Ra6', 'quiet mate in two'); }
/** With a node cap and no time limit, a search gives the same move however fast the computer is, so the ladder below plays the same games everywhere. */
export function nodeCapIgnoresTheClock() {
  const f = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', run = () => { const b = new Brain(), r = capped(b, new Chess(f), { depth: 8, ms: Infinity, nodes: 20000, noise: 0, slip: 0 }); if (r.d >= 8) throw new Error('the cap did not stop the search'); return [r.m, r.s, r.d, b.nodes].join(); }, want = run(), now = performance.now;
  performance.now = () => now.call(performance) * 1000; try { eq(run(), want, 'a slow clock changed the move'); } finally { performance.now = now; }
}
/** Each opponent must beat the one before it, colors swapped, and always play legal moves. Each gets 40 positions per millisecond of its own time, about a twelfth
 *  of what it searches in the game, so the test stays short and is the same on every computer. */
export async function ladder() {
  const { PLAYERS } = await import('../src/chess/cast'), out: string[] = []; let s = 12345; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 1; i < PLAYERS.length; i++) {
    let w = 0; const n = 4; for (let k = 0; k < n; k++) { const g = new Chess(), B = [new Brain(), new Brain()], L = [PLAYERS[i].lv, PLAYERS[i - 1].lv].map(l => ({ ...l, ms: 6e4, nodes: l.ms * 40 })); let e = g.end(); while (!e && g.moves.length < 240) { const me = (g.turn > 0) === (k % 2 === 0) ? 0 : 1, r = g.moves.length < 4 ? (() => { const a = g.legal(); return a[(rnd() * a.length) | 0]; })() : capped(B[me], g, L[me], rnd).m; if (!g.legal().includes(r)) throw new Error('illegal ' + name(from(r)) + name(to(r))); g.play(r); e = g.end(); } const mat = new Brain().eval(g) * g.turn * (k % 2 ? -1 : 1); w += e === 'mate' ? ((g.turn < 0) === (k % 2 === 0) ? 1 : 0) : e ? .5 : mat > 300 ? 1 : mat < -300 ? 0 : .5; }
    out.push(`${PLAYERS[i].n} ${w}/${n}`); if (w <= n / 2) throw new Error(out.join(', '));
  } return out.join(', ');
}
