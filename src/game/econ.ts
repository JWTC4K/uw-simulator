/** Money and levels. Local to each player and saved with the profile; numbers come from econ.data.ts. */
import { G } from '../core/ctx';
import { LEVELS, MISSIONS, PAY, XP, levelOf, unlocksAt, type PayKind, type XpKind } from './econ.data';

const NAMES: Record<string, string> = { raceWin: 'Won a race', race: 'Raced', chessWin: 'Won at chess', mogWin: 'Won a mog battle', gubby: "Gubby's 20 Cups", rainier: 'Rainier Erupts', pilchuck: 'Peaks and Professors', costco: 'Costco Club hot dog drop', wsu: 'Bring Back Husk', ode: 'A seat in Odegaard', mars: 'Ride home from Mars', help: 'Helped someone', husk: "Husk's ball", bob: 'The Mongooses', jerimiah: 'Jerimiah Motors' };
const usd = (n: number) => (n < 0 ? '-$' : '$') + (Math.abs(n) < 100 && Math.round(n * 100) % 100 ? Math.abs(n).toFixed(2) : Math.abs(Math.round(n)).toLocaleString('en-US'));
export { usd };

export class Econ {
  get cash() { return G.s.money; }
  get level() { return levelOf(G.s.xp); }
  /** XP into the current level and how much that level spans; at the top level both are the same. */
  /** '' when an errand or time trial is open, or what it still needs. */
  closed(id: string) { const m = MISSIONS[id]; return m && this.level < m.lvl ? `Needs level ${m.lvl}` : ''; }
  progress() { const l = this.level, a = LEVELS[l - 1], b = LEVELS[l] ?? a; return { lvl: l, into: G.s.xp - a, need: b - a, next: LEVELS[l] === undefined ? [] : unlocksAt(l + 1) }; }
  /** Adds (or takes, if negative) money, with a line in the wallet history. */
  money(d: number, why: string) {
    d = Math.round(d); if (!d) return; const s = G.s; s.money += d; s.wallet.unshift({ d, why, t: Date.now() }); s.wallet.length = Math.min(40, s.wallet.length);
    G.snd.ui(d > 0 ? 'cash' : 'spend'); G.ui.cashPop(d);
  }
  /** Pays for something if there is enough money. */
  spend(n: number, why: string) { if (G.s.money < n) { G.ui.toast(`You need ${usd(n)}. You have ${usd(G.s.money)}.`, 'warn'); return false; } this.money(-n, why); return true; }
  /** First time for this kind and id? Marks it done. */
  private first(k: string, id: string) { const key = k + ':' + id, s = G.s; if (s.firsts.includes(key)) return false; s.firsts.push(key); return true; }
  /** Pays the money and XP for something done. id tells repeats apart (a place name, an opponent); the first time pays the larger amount. Returns what was given. */
  reward(k: XpKind & PayKind | XpKind, id = '', why = '') {
    const one = this.first(k, id), x = XP[k][one ? 0 : 1], p = k in PAY ? PAY[k as PayKind][one ? 0 : 1] : 0;
    if (p) this.money(p, why || NAMES[k] || k); this.xp(x); return { xp: x, money: p, first: one };
  }
  /** Small change for exercise, which pays less every time within ten minutes, so nobody lives off bench presses. */
  earn(n: number) { const t = G.s.playtime; if (t - this.sweatT > 600) { this.sweatT = t; this.sweatN = 0; } const x = Math.round(n * Math.max(.15, 1 - this.sweatN * .06)); this.sweatN++; if (x > 0) this.xp(x); }
  private sweatT = -1e9; private sweatN = 0;
  /** Adds XP and announces a new level with what it allows. */
  xp(n: number) {
    if (n <= 0) return; const was = this.level; G.s.xp += n; const now = this.level; G.ui.xpPop(n);
    if (now > was) { const u = unlocksAt(now); G.snd.ui('found'); G.ui.banner(`Level ${now}`, u.length ? `Now allowed: ${u.join(', ')}` : 'Keep going'); }
  }
}
