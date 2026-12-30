/** What you see while playing: a paper score sheet, a line of talk and the controls. It changes only when the game tells it to. */
import { G } from '../core/ctx';
import { h } from '../ui/ui';
import type { Player } from './cast';
interface Acts { back: () => void; view: () => void; resign: () => void; leave: () => void; again: () => void }
export class Sheet {
  private el = h('section', 'cs'); private who = h('h2'); private sub = h('p', 'csS'); private st = h('p', 'csT'); private ol = h('ol'); private nt = h('p', 'csN'); private bar = h('div', 'csB'); private cap = h('p', 'csC'); private key = h('p', 'csK'); private capT = 0; private b: Record<string, HTMLButtonElement> = {};
  constructor(a: Acts) {
    const p = h('div', 'csP'); this.el.setAttribute('aria-label', 'Chess game'); this.st.setAttribute('role', 'status'); this.ol.setAttribute('aria-label', 'Moves so far');
    for (const [k, t, f, c] of [['again', 'Play again', a.again, 'btn'], ['back', 'Take back', a.back, 'btn alt'], ['view', 'Change view', a.view, 'btn alt'], ['resign', 'Resign', a.resign, 'btn alt'], ['leave', 'Stand up', a.leave, 'btn alt']] as const) { const b = this.b[k] = h('button', c, t); b.onclick = () => { f(); if (k === 'view' || k === 'back') b.blur(); }; this.bar.append(b); }
    p.append(this.who, this.sub, this.st, this.ol, this.nt, this.bar); this.cap.setAttribute('aria-live', 'polite'); this.el.append(p, this.cap, this.key); G.ui.root.insertBefore(this.el, G.ui.root.querySelector('.fade'));
  }
  open(on: boolean) { this.el.classList.toggle('on', on); this.capT = 0; this.cap.classList.remove('on'); if (on) { const I = G.input; this.key.textContent = I.pad.on ? `D-pad to point, A to pick, ${I.label('cam')} to change the view` : I.touch ? 'Tap a piece, then a square.' : `Click a piece, then a square. Arrow keys and Enter work too. ${I.label('cam')} changes the view.`; } }
  reset(p: Player, mine: number, white: boolean, line?: string) { this.who.textContent = p.n; this.sub.textContent = line ?? `${p.level}, rated ${p.rating}. You play ${white ? 'White' : 'Black'}, rated ${mine}.`; this.note(''); this.st.classList.remove('end'); this.b.again.hidden = true; this.b.back.hidden = this.b.resign.hidden = false; }
  status(t: string, check: boolean) { this.st.textContent = t; this.st.classList.toggle('chk', check); }
  note(t: string) { this.nt.textContent = t; this.nt.hidden = !t; }
  can(back: boolean) { this.b.back.disabled = !back; }
  moves(L: string[]) { const n: HTMLElement[] = []; for (let i = 0; i < L.length; i += 2) { const li = h('li'); li.append(h('i', '', `${i / 2 + 1}`), h('span', i === L.length - 1 ? 'now' : '', L[i]), h('span', i + 1 === L.length - 1 ? 'now' : '', L[i + 1] ?? '')); n.push(li); } const fit = Math.max(3, Math.floor((this.ol.clientHeight || 310) / 32)); this.ol.replaceChildren(...n.slice(-fit)); }
  over(t: string, r: string) { this.status(t, false); this.st.classList.add('end'); this.note(r); this.b.back.hidden = this.b.resign.hidden = true; this.b.again.hidden = false; this.b.again.focus({ preventScroll: true }); }
  first() { this.b.again.click(); }
  /** The other player stood up for good, so there is no one to play again with. */
  gone() { this.b.again.hidden = true; }
  say(n: string, t: string, sec: number) { this.cap.replaceChildren(h('b', '', n), t); this.cap.classList.add('on'); this.capT = sec; }
  tick(dt: number) { if (this.capT > 0 && (this.capT -= dt) <= 0) this.cap.classList.remove('on'); }
}
