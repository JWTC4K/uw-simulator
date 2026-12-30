/** Football on the screen: the sign-up board, the score strip, the play cards, the key hints, the announcers and the final score. */
import { G } from '../../core/ctx';
import { h, btn } from '../../ui/dom';
import { JOBS, NUM, OPPS, PLAYS, FO, type Job } from '../../../server/football.js';
import { usd } from '../econ';
import type { Foot } from '../foot';

export const JN: Record<Job, [string, string]> = { QB: ['Quarterback', 'Calls the plays and throws the ball'], RB: ['Running back', 'Takes the handoff and runs'], WR: ['Wide receiver', 'Gets open and catches passes'], TE: ['Tight end', 'Short catches in the middle'], LINE: ['Line', 'Keeps everyone off the quarterback'] };
/** What the man in each place is called, attacking and defending. */
export const PLACE = ['Center', 'Left guard', 'Right guard', 'Left tackle', 'Right tackle', 'Tight end', 'Quarterback', 'Running back', 'Wide receiver', 'Wide receiver', 'Slot receiver'];
export const BACK = ['Defensive tackle', 'Defensive tackle', 'Nose tackle', 'Defensive end', 'Defensive end', 'Linebacker', 'Safety', 'Linebacker', 'Cornerback', 'Cornerback', 'Nickelback'];
export const RX = [8, 10, 5, 7, 9];
const DOTS: Record<Job, number[]> = { QB: [6], RB: [7], WR: [8, 10, 9], TE: [5], LINE: [3, 1, 0, 2, 4] };
/** Where each place sits on the team sheet, in hundredths of its width: the line is drawn wider than it stands so the numbers do not overlap. */
const ACROSS = [50, 40.5, 59.5, 31, 69, 78.5, 50, 63, 7, 93, 19];
const order = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th');

/** A small drawing of a play: the defence is up. */
export function sketch(id: string) {
  const c = document.createElement('canvas'), p = PLAYS[id]; c.width = 300; c.height = 190; const x = c.getContext('2d')!, X = (y: number) => 150 + y * 5.6, Y = (d: number) => 140 - d * (id === 'verts' ? 3 : 5); x.lineCap = x.lineJoin = 'round';
  x.fillStyle = '#2f6b3c'; x.fillRect(0, 0, 300, 190); x.strokeStyle = '#ffffff30'; x.lineWidth = 2; for (let d = -5; d < 45; d += 5) { x.beginPath(); x.moveTo(0, Y(d)); x.lineTo(300, Y(d)); x.stroke(); } x.strokeStyle = '#6ea3ff'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, Y(0)); x.lineTo(300, Y(0)); x.stroke();
  const path = (q: number[][], col: string) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 5; x.beginPath(); q.forEach((a, i) => i ? x.lineTo(X(a[1]), Y(a[0])) : x.moveTo(X(a[1]), Y(a[0]))); x.stroke(); const a = q[q.length - 2], b = q[q.length - 1], t = Math.atan2(Y(b[0]) - Y(a[0]), X(b[1]) - X(a[1])); x.save(); x.translate(X(b[1]), Y(b[0])); x.rotate(t); x.beginPath(); x.moveTo(11, 0); x.lineTo(-5, -9); x.lineTo(-5, 9); x.fill(); x.restore(); };
  for (const [k, r] of Object.entries(p.r ?? {})) path([FO[+k], ...r.map(q => [FO[+k][0] + q[0], FO[+k][1] + q[1]])], '#ffe27a'); if (p.run) path([FO[7], ...p.run], '#ffb03a'); if (p.kick) { x.setLineDash([9, 9]); path([[-5, 0], [id === 'fg' ? 24 : 20, 0]], '#ffffff'); x.setLineDash([]); if (id === 'fg') { x.strokeStyle = '#ffd21f'; x.lineWidth = 6; x.beginPath(); x.moveTo(118, 8); x.lineTo(118, 34); x.lineTo(182, 34); x.lineTo(182, 8); x.stroke(); } }
  for (const [i, q] of FO.entries()) { x.fillStyle = i === 6 ? '#e8c547' : '#f4f2ee'; x.beginPath(); x.arc(X(q[1]), Y(q[0]) + 4, i < 5 ? 6 : 8, 0, 7); x.fill(); } return c;
}

export class Hud {
  root = h('div', 'fb'); private bug = h('div', 'fbBug'); private us = h('b'); private them = h('b'); private clk = h('b'); private half = h('small'); private down = h('div', 'fbDown'); private opp = h('span'); private oppBox = h('div', 'fbT opp'); private cast = h('div', 'fbCast'); private hints = h('div', 'fbHints'); private me = h('div', 'fbMe'); private gas = h('i'); private meT = h('b'); private meS = h('span'); private cards = h('div', 'fbCards'); private meter = h('div', 'fbMeter'); private needle = h('i'); private big = h('div', 'fbBig'); private title = h('div', 'fbTitle'); private tag = h('div', 'fbTag', 'Replay'); private castT = 0; private bigT = 0; private hintK = ''; private cardK = ''; private titleK = '';
  private board?: { el: HTMLElement; key: string; tm: HTMLElement };
  constructor(private f: Foot) {
    const T = h('div', 'fbT'); T.append(h('span', '', 'Huskies'), this.us); this.oppBox.append(this.them, this.opp); const m = h('div', 'fbC'); m.append(this.clk, this.half); this.bug.append(T, m, this.oppBox); const g = h('div', 'fbGas'); g.append(this.gas); this.me.append(this.meT, this.meS, g); this.meter.append(h('u'), this.needle);
    this.root.append(this.bug, this.down, this.cast, this.me, this.hints, this.cards, this.meter, this.big, this.title, this.tag); this.root.hidden = true; document.querySelector('#ui')!.append(this.root); this.cards.hidden = this.meter.hidden = this.big.hidden = this.title.hidden = this.tag.hidden = this.cast.hidden = true;
  }
  show(on: boolean) { if (this.root.hidden === !on) return; this.root.hidden = !on; if (!on) { this.hintK = this.cardK = this.titleK = ''; this.cards.hidden = this.meter.hidden = this.big.hidden = this.title.hidden = this.tag.hidden = this.cast.hidden = true; } }
  /** Which parts belong on screen: all of them in play, none during a scene. */
  film(on: boolean) { this.root.classList.toggle('film', on); }
  score(g: { score: number[]; half: number; poss: number; down: number; los: number; first: number; ph: string; opp: number }, clock: number) {
    const o = OPPS[g.opp], s = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; }; s(this.us, String(g.score[0])); s(this.them, String(g.score[1])); s(this.opp, o.nick); this.oppBox.style.background = o.a; s(this.clk, clockText(clock)); s(this.half, g.half === 1 ? '1st half' : g.half === 2 ? '2nd half' : 'Overtime'); this.bug.classList.toggle('their', g.poss === 1);
    s(this.down, g.ph === 'intro' || g.ph === 'end' ? '' : downText(g)); this.down.hidden = !this.down.textContent;
  }
  mine(num: string, place: string, gas: number, on: boolean) { this.me.hidden = !on; if (!on) return; if (this.meT.textContent !== num) this.meT.textContent = num; if (this.meS.textContent !== place) this.meS.textContent = place; this.gas.style.transform = `scaleX(${gas.toFixed(3)})`; this.gas.className = gas < .12 ? 'low' : ''; }
  /** Keys that do something right now. They are buttons too. */
  keys(L: [string, string, (() => void) | null][]) {
    const k = L.map(q => q[0] + q[1]).join('|'); if (k === this.hintK) return; this.hintK = k; this.hints.replaceChildren(...L.map(([c, t, f]) => { const b = h('button'); b.type = 'button'; b.tabIndex = -1; if (c) b.append(h('kbd', '', c)); b.append(h('span', '', t)); if (f) b.onpointerdown = e => { e.preventDefault(); f(); }; else b.className = 'off'; return b; }));
  }
  plays(on: boolean, down: number, left: number) {
    const k = on ? 'on' + down : ''; if (k !== this.cardK) { this.cardK = k; this.cards.hidden = !on; if (on) { const t = h('div', 'fbTime'); t.append(h('i')); this.cards.replaceChildren(h('h3', '', down === 4 ? 'Fourth down. Kick it, or go for it?' : 'Call the play'), t, ...Object.keys(PLAYS).map((id, i) => { const b = btn('', () => this.f.call(id), 'fbPlay'); b.append(sketch(id), h('b', '', PLAYS[id].n), h('span', '', PLAYS[id].d), h('kbd', '', String(i + 1))); return b; })); } }
    if (on) (this.cards.querySelector('.fbTime i') as HTMLElement).style.transform = `scaleX(${Math.max(0, left).toFixed(3)})`;
  }
  kick(v: number | null) { this.meter.hidden = v === null; if (v !== null) this.needle.style.left = `${(v * 100).toFixed(1)}%`; }
  shout(t: string, cls = '', s = 1.7) { this.big.className = 'fbBig ' + cls; this.big.textContent = t; this.big.hidden = false; this.bigT = s; this.big.style.animation = 'none'; void this.big.offsetWidth; this.big.style.animation = ''; }
  say(who: string, t: string, s = 4.5) { const b = h('b', '', who); this.cast.replaceChildren(b, h('span', '', t)); this.cast.hidden = false; this.castT = s; G.snd.voice(who === 'Barb Wire' ? 1.12 : .8, Math.min(34, t.length)); }
  /** A title card or a player card. Empty takes it away. */
  card(key: string, make?: () => Node[], cls = '') { if (key === this.titleK) return; this.titleK = key; this.title.hidden = !key; if (key) { this.title.className = 'fbTitle ' + cls; this.title.replaceChildren(...make!()); } }
  replay(on: boolean) { this.tag.hidden = !on; }
  tick(dt: number) { if (this.bigT > 0 && (this.bigT -= dt) <= 0) this.big.hidden = true; if (this.castT > 0 && (this.castT -= dt) <= 0) this.cast.hidden = true; }

  // ---- before the match
  lobby() {
    if (this.board?.el.isConnected) return; const el = G.ui.modal('foot', () => { this.board = undefined; if (this.f.g?.ph === 'lobby' && this.f.member) G.ui.toast('You are still on the team. The sign-up is on the sideline and in Underpaid.', 'note'); }), tm = h('b', 'fbTm'); this.board = { el, key: '', tm }; this.redraw();
  }
  closeLobby() { if (this.board?.el.isConnected) { const b = this.board; this.board = undefined; void b; G.ui.closeAll(); } this.board = undefined; }
  redraw() {
    const B = this.board, f = this.f, g = f.g; if (!B || !g) return; if (!B.el.isConnected) { this.board = undefined; return; } const key = JSON.stringify([g.crew, g.bench, g.wish, g.votes, g.cap, g.opp, f.id]); if (key === B.key) return; B.key = key;
    const o = OPPS[g.opp], me = f.id, box = h('div', 'fbLob'), hd = h('header'), vs = h('div', 'fbVs'), a = h('b', '', 'Huskies'), b = h('b', '', o.nick); b.style.background = o.a; vs.append(a, h('i', '', 'vs'), b); hd.append(h('div', '', ''), vs, B.tm); hd.firstElementChild!.append(h('h2', '', 'Game day'), h('p', '', `${o.n} is in town. Pick a position.`));
    // the formation, seen from above: who wants which place
    const fld = h('div', 'fbFld'); for (const [j, L] of Object.entries(DOTS) as [Job, number[]][]) { const R = runners(g, j); L.forEach((i, n) => { const d = btn('', () => f.wish(j), 'fbDot' + (R[n] ? R[n] === me ? ' me' : ' got' : '')); d.style.left = `${ACROSS[i]}%`; d.style.top = `${34 - FO[i][0] * 8.4 + (i < 5 ? 0 : 3)}%`; d.title = d.ariaLabel = `${JN[j][0]}${R[n] ? ': ' + f.name(R[n]) : ''}`; d.append(h('b', '', String(NUM[i])), h('span', '', R[n] ? f.name(R[n]) : i < 5 && i !== 0 ? '' : j === 'LINE' ? 'Line' : j)); fld.append(d); }); }
    const li = h('div', 'fbJobs'); for (const j of Object.keys(JN) as Job[]) {
      const R = runners(g, j), n = JOBS[j].length, s = h('section'), mine = g.wish[me] === j, full = R.length >= n; const t = h('div', 'fbJ'); t.append(h('b', '', JN[j][0]), h('span', '', JN[j][1])); s.append(t);
      if (mine) s.append(h('em', '', full && R.indexOf(me) >= n ? 'Losing the vote' : 'Yours')); else s.append(btn(full ? 'Run for it' : 'Take it', () => f.wish(j), 'pb' + (full ? ' l' : ''))); const contest = R.length > n || R.length > 0 && g.crew.length > 1;
      if (R.length) { const u = h('ul'); R.forEach((c, k) => { const l = h('li', k < n ? 'in' : ''), v = votes(g, j, c), my = g.votes[me]?.[j] === c; l.append(h('span', '', f.name(c)), h('small', '', v ? `${v} vote${v === 1 ? '' : 's'}` : '')); if (contest) l.append(btn(my ? 'Voted' : 'Vote', () => f.vote(j, c), my ? 'on' : '')); u.append(l); }); s.append(u); } li.append(s);
    }
    const who = h('p', 'fbWho', `On the team (${g.crew.length} of 11): ${g.crew.map(c => f.name(c) + (c === g.cap ? ', captain' : '')).join(' · ')}${g.bench.length ? `. On the bench: ${g.bench.map(c => f.name(c)).join(', ')}` : ''}. Computer players fill the other places. You play both ways.`), ft = h('footer');
    if (g.cap === me) ft.append(btn('Kick off now', () => f.op({ op: 'go' }), 'pb')); else ft.append(h('p', '', `${f.name(g.cap)} can start early`)); if (G.net.on) ft.append(btn('Tell the campus', () => f.invite(), 'pb l')); ft.append(btn('Leave the team', () => { f.op({ op: 'quit' }); G.ui.close(); }, 'pb l'));
    const m = h('div', 'fbTwo'); m.append(fld, li); box.append(hd, m, who, ft); B.el.replaceChildren(box);
  }
  clock(sec: number) { const B = this.board; if (B) { const t = `Kickoff in ${clockText(sec)}`; if (B.tm.textContent !== t) B.tm.textContent = t; } }

  // ---- after it
  final(r: { won: boolean; tie: boolean; score: number[]; opp: number; pay: number; xp: number; lines: [string, string][]; best: string }) {
    const el = G.ui.modal('footend'), o = OPPS[r.opp], box = h('div', 'fbLob fin'), s = h('div', 'fbFin'), a = h('div'), b = h('div'); b.style.background = o.a; a.append(h('span', '', 'Huskies'), h('b', '', String(r.score[0]))); b.append(h('span', '', o.nick), h('b', '', String(r.score[1]))); s.append(a, b); const t = h('dl'); for (const [k, v] of r.lines) t.append(h('dt', '', k), h('dd', '', v));
    box.append(h('h2', '', r.won ? 'Huskies win' : r.tie ? 'A tie. Nobody is happy.' : `${o.nick} win`), s, h('p', '', r.best), t, h('p', 'fbPay', `Paid ${usd(r.pay)} and ${r.xp} XP`)); const ft = h('footer'); ft.append(btn('Back to campus', () => G.ui.close(), 'pb'), btn('Play again', () => { G.ui.close(); this.f.join(); }, 'pb l')); box.append(ft); el.append(box); (ft.firstElementChild as HTMLElement).focus();
  }
}
const runners = (g: NonNullable<Foot['g']>, j: Job) => g.crew.filter(c => g.wish[c] === j).sort((a, b) => votes(g, j, b) - votes(g, j, a) || g.crew.indexOf(a) - g.crew.indexOf(b));
const votes = (g: NonNullable<Foot['g']>, j: Job, c: string) => Object.values(g.votes).filter(v => v[j] === c).length;
export const clockText = (s: number) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export function downText(g: { poss: number; down: number; los: number; first: number; opp: number }) { const d = g.poss ? -1 : 1, need = Math.max(1, Math.round((g.first - g.los) * d)), own = g.los * d < 0, at = Math.round(50 - Math.abs(g.los)), spot = at >= 50 ? 'the 50' : `${own === (g.poss === 0) ? 'UW' : OPPS[g.opp].s} ${at}`; return `${order(g.down)} and ${Math.abs(g.first) >= 50 ? 'goal' : need} at ${spot}`; }
