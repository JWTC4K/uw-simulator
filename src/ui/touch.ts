/** Controls on the glass: a stick under the left thumb, looking around with the right one, and buttons that fit what the player is doing.
 * Buttons press the same keys a keyboard would, so everything in the game that listens for a key works with them. */
import { G, clamp } from '../core/ctx';
import { TOUCH } from '../core/device';
import type { Action } from '../core/input';
import { h } from './dom';

/** A button: what it does, its word, its place (0 the big one in the corner, then around it) and how it acts. */
type Do = Action | 'fire' | 'gear' | 'zin' | 'zout' | 'more'; type B = [Do, string, number?];
const s = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON: Partial<Record<Do, string>> = {
  jump: s('<path d="M12 20V5M5.500 11.500 12 5l6.500 6.500"/>'), walk: s('<path d="M12 4v15M5.500 12.500 12 19l6.500-6.500"/>'), sprint: s('<path d="m5 5 7 7-7 7M13 5l7 7-7 7"/>'), flip: s('<path d="M4 12a8 8 0 1 0 3-6.200M4 4v5h5"/>'), ride: s('<circle cx="6" cy="18.500" r="2.200"/><circle cx="18" cy="18.500" r="2.200"/><path d="M8.200 18.500h7.600L13.500 4H10"/>'), use: s('<path d="M8 12V6a1.600 1.600 0 0 1 3.200 0v4.500-6a1.600 1.600 0 0 1 3.200 0v6-4a1.600 1.600 0 0 1 3.200 0v7.500c0 4-2.300 6.500-5.800 6.500-3 0-4.300-1.500-5.700-4L4.600 13a1.500 1.500 0 0 1 2.500-1.500z"/>'),
  phone: s('<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M11 18.500h2"/>'), map: s('<path d="m3 6 6-2.500 6 2.500 6-2.500V18l-6 2.500L9 18l-6 2.500zM9 3.500V18M15 6v14.500"/>'), chat: s('<path d="M4 5h16v11H11l-5 4v-4H4z"/>'), cancel: s('<path d="M8 5v14M16 5v14"/>'), more: s('<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>'),
  horn: s('<path d="M18 16V11a6 6 0 0 0-12 0v5l-1.500 2h15zM10 21h4"/>'), sab: s('<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>'), sense: s('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.700"/>'), fire: s('<circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>'), left: s('<path d="M20 12H5M11.500 5.500 5 12l6.500 6.500"/>'), right: s('<path d="M4 12h15M12.500 5.500 19 12l-6.500 6.500"/>'),
  photo: s('<path d="M3 7.500h4l2-3h6l2 3h4V19H3z"/><circle cx="12" cy="13" r="3.600"/>'), clip: s('<rect x="2.500" y="6" width="13" height="12" rx="2"/><path d="m15.500 11 6-3.500v9l-6-3.500"/>'), zin: s('<path d="M12 5v14M5 12h14"/>'), zout: s('<path d="M5 12h14"/>'), cam: s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), light: s('<path d="M8 3h8v4l-2 3v11h-4V10L8 7zM8 7h8"/>'), emote: s('<circle cx="12" cy="12" r="9"/><path d="M8 14.500c2 2.500 6 2.500 8 0M9 9.500v.1M15 9.500v.1"/>'), people: s('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 2.500-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 5a3.500 3.500 0 0 1 0 6.500M18 14c2.300.8 3.500 3 3.500 6"/>'), race: s('<path d="M5 21V4h14l-3 4.500 3 4.500H5"/>'), mission: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".6"/>'), hero: s('<path d="M4 4h16l-3 16-5-3-5 3z"/>'), pals: s('<circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.500" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11.500c-3 0-5 3-5 5.200 0 3 3 2 5 2s5 1 5-2c0-2.200-2-5.200-5-5.200z"/>'), mic: s('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'), gear: s('<path d="M4 20 15 9M13 4l7 7M17 3l4 4-3 3-4-4z"/>'),
};
/** What lies behind the three dots. */
const TRAY: B[] = [['emote', 'Emotes'], ['people', 'People'], ['race', 'Race'], ['mission', 'Mission'], ['photo', 'Photo'], ['clip', 'Clip'], ['cam', 'Camera'], ['light', 'Flashlight'], ['horn', 'Wave'], ['hero', 'Siddarth'], ['pals', 'Husk, Bob'], ['mic', 'Voice']];
const TOP: B[] = [['cancel', 'Pause'], ['phone', 'Phone'], ['map', 'Map'], ['chat', 'Chat'], ['more', 'More']];
/** How far the thumb moves the stick, in pixels, and how far a drag turns the view against a mouse. */
const REACH = 62, LOOK = 2.1;

export class Touch {
  el = h('div', 'tc'); private pad = h('div', 'tcPad'); private nub = h('i'); private box = h('div', 'tcB'); private top = h('div', 'tcT'); private tray = h('div', 'tcM'); private sig = ''; private st = { id: -1, x: 0, y: 0 }; private look = { id: -1, x: 0, y: 0 }; private held = new Map<number, () => void>(); private run = false; private turn = h('div', 'tcTurn');
  constructor(root: HTMLElement) {
    this.el.hidden = true; this.pad.append(this.nub); this.tray.hidden = true; this.el.append(this.pad, this.box, this.top, this.tray); root.prepend(this.el); this.turn.innerHTML = `${ICON.phone}<b>Turn your phone sideways</b><span>If it stays like this, switch off the rotation lock.</span>`; root.append(this.turn);
    this.top.append(...TOP.map(b => this.make(b))); this.tray.append(...TRAY.map(b => this.make(b)));
    this.el.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, e => this.up(e.pointerId)); addEventListener('blur', () => this.drop()); this.el.addEventListener('contextmenu', e => e.preventDefault());
  }
  /** Presses or lets go of the key behind an action. */
  private key(a: Action, on: boolean) { const code = G.input.keys[a], key = code === 'Space' ? ' ' : code.replace(/^Key|^Digit/, '').toLowerCase(); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key, bubbles: true, cancelable: true })); }
  /** Starts an action and answers with what ends it. */
  private act(d: Do): () => void {
    const I = G.input; if (d === 'more') { this.tray.hidden = !this.tray.hidden; return () => { }; } if (d === 'fire') { I.click = I.lmb = true; return () => { I.lmb = false; }; } if (d === 'zin' || d === 'zout') { I.wheel += d === 'zin' ? -1 : 1; return () => { }; }
    if (d === 'gear') { I.down.add('KeyZ'); return () => I.down.delete('KeyZ'); } this.key(d, true); return () => this.key(d, false);
  }
  /** Makes an element work like a held key. */
  hold(e: HTMLElement, d: Do, p: number) { const end = this.act(d); e.classList.add('on'); this.held.set(p, () => { end(); e.classList.remove('on'); }); if (d !== 'more' && e.parentElement === this.tray && d !== 'mic') this.tray.hidden = true; }
  private make([d, t, at]: B) { const b = h('button', at === undefined ? '' : 'p' + at); b.type = 'button'; b.tabIndex = -1; b.ariaLabel = t; b.innerHTML = ICON[d] ?? ''; b.append(h('span', '', t)); b.dataset.d = d; b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); this.hold(b, d, e.pointerId); }; return b; }
  private down(e: PointerEvent) {
    e.preventDefault(); this.tray.hidden = true; if (e.clientX < innerWidth * .42 && this.st.id < 0 && !G.ui.photoMode) { const x = clamp(e.clientX, 90, innerWidth), y = clamp(e.clientY, 90, innerHeight - 80); this.st = { id: e.pointerId, x, y }; this.pad.style.cssText = `left:${x}px;top:${y}px;bottom:auto`; this.pad.classList.add('on'); this.move(e); }
    else if (this.look.id < 0) { this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; G.input.rmb = true; }
  }
  private move(e: PointerEvent) {
    const I = G.input; if (e.pointerId === this.look.id) { I.mx += (e.clientX - this.look.x) * LOOK; I.my += (e.clientY - this.look.y) * LOOK; this.look.x = e.clientX; this.look.y = e.clientY; return; } if (e.pointerId !== this.st.id) return;
    let x = (e.clientX - this.st.x) / REACH, y = (e.clientY - this.st.y) / REACH; const l = Math.hypot(x, y), far = l > 1.25; if (l > 1) { x /= l; y /= l; } this.nub.style.transform = `translate(${x * REACH}px,${y * REACH}px)`; const dz = l < .16 ? 0 : 1; I.stick.x = x * dz; I.stick.y = y * dz; this.fast(far && this.afoot);
  }
  /** On foot, pushing the stick past its edge runs. On wheels that key boosts or drifts, so it has a button. */
  private get afoot() { return G.player?.mode === 'foot' || !!G.foot?.on || !!G.mission?.away; }
  private fast(on: boolean) { if (on === this.run) return; this.run = on; this.pad.classList.toggle('run', on); this.key('sprint', on); }
  private up(id: number) { this.held.get(id)?.(); this.held.delete(id); if (id === this.look.id) { this.look.id = -1; G.input.rmb = false; } if (id === this.st.id) { this.st.id = -1; this.rest(); } }
  private rest() { G.input.stick.x = G.input.stick.y = 0; this.fast(false); this.pad.classList.remove('on'); this.pad.style.cssText = ''; this.nub.style.transform = ''; }
  /** Lets go of everything, for when a window opens or the player leaves the page. */
  drop() { for (const f of this.held.values()) f(); this.held.clear(); this.look.id = -1; G.input.rmb = false; if (this.st.id >= 0) { this.st.id = -1; this.rest(); } this.tray.hidden = true; }
  /** The buttons for right now. */
  private want(): B[] {
    const P = G.player, v = G.veh.cur, M = G.mission; if (G.ui.photoMode) return [['fire', 'Shoot', 0], ['zin', 'Closer', 2], ['zout', 'Wider', 1], ['clip', 'Clip', 4], ['photo', 'Put away', 5]];
    if (G.mog.on) return [['right', 'Right', 0], ['jump', 'Now', 1], ['left', 'Left', 4], ['cancel', 'Leave', 5]];
    if (G.game.scene) return [['jump', 'Skip', 0]]; if (M.rainier.busy || M.wsu.busy) return [['fire', 'Fire', 0], ['jump', 'Up', 2], ['walk', 'Down', 1], ['sprint', 'Faster', 3], ['use', 'Grab', 4]];
    if (G.titan.gear?.worn) return [['jump', 'Gas', 0], ['use', 'Right hook', 1], ['sab', 'Left hook', 4], ['fire', 'Slash', 2], ['sense', 'Blades', 3], ['gear', 'Gear off', 5]];
    if (G.foot.on) return [['jump', 'Go', 0], ['sprint', 'Sprint', 1]]; if (G.royale.on) return [['jump', 'Jump', 0], ['use', 'Use', 1], ['sab', 'Item', 2], ['sense', 'Sense', 3]];
    if (G.ss.flying) return [['sprint', 'Faster', 0]]; const item: B[] = G.race.mine?.item || G.trials.run ? [['sab', 'Item', 4]] : [];
    if (v) { if (v.kind === 'car') return [['jump', 'Brake', 0], ['sprint', 'Boost', 1], ['flip', 'Flip', 2], ['ride', 'Get out', 5], ['horn', 'Horn', 3], ...item]; if (v.kind === 'board') return [['jump', 'Ollie', 0], ['sprint', 'Push', 1], ['use', 'Trick 1', 2], ['sab', 'Trick 2', 3], ['sense', 'Trick 3', 4], ['ride', 'Get off', 5]]; return [['jump', 'Hop', 0], ['sprint', v.kind === 'scooter' ? 'Drift' : 'Faster', 1], ['flip', 'Flip', 2], ['horn', 'Bell', 3], ['ride', 'Get off', 5], ...item]; }
    if (P.mode === 'sit') return [['jump', 'Stand up', 0]]; if (P.mode === 'busy') return [['jump', 'Jump', 0], ['use', 'Use', 1]]; return [['jump', 'Jump', 0], ['flip', 'Flip', 1], ['ride', 'Ride', 2]];
  }
  update() {
    const U = G.ui, on = G.playing && !U.hidden && (!U.blocking || U.photoMode) && !G.chess.on && !G.barber.sit; if (this.el.hidden === on) { this.el.hidden = !on; if (!on) this.drop(); } if (!on) return;
    const L = this.want(), k = L.map(b => b.join()).join('|'), quiet = U.photoMode || G.mog.on || G.game.scene; this.top.hidden = quiet; this.pad.hidden = quiet; if (k === this.sig) return; this.sig = k; for (const [p, f] of [...this.held]) { f(); this.held.delete(p); } this.box.replaceChildren(...L.map(b => this.make(b)));
  }
}
/** A stick that works W, A, S and D, for the games that open over the campus. */
export function wasd() {
  const pad = h('div', 'tcPad own'), nub = h('i'), K = [['KeyD', 'd'], ['KeyA', 'a'], ['KeyS', 's'], ['KeyW', 'w']]; pad.append(nub); let id = -1, was = [false, false, false, false];
  const put = (now: boolean[]) => { now.forEach((on, i) => { if (on !== was[i]) dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: K[i][0], key: K[i][1], bubbles: true, cancelable: true })); }); was = now; };
  const at = (e: PointerEvent) => { if (e.pointerId !== id) return; e.stopPropagation(); const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / REACH, y = (e.clientY - r.top - r.height / 2) / REACH; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; nub.style.transform = `translate(${x * REACH}px,${y * REACH}px)`; put([x > .38, x < -.38, y > .38, y < -.38]); };
  pad.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); if (id >= 0) return; id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* the finger is already gone */ } pad.classList.add('on'); at(e); }; pad.onpointermove = at;
  pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = e => { if (e.pointerId !== id) return; e.stopPropagation(); id = -1; pad.classList.remove('on'); nub.style.transform = ''; put([false, false, false, false]); }; return pad;
}
/** The action prompts in the bottom middle work as buttons. */
export function tappable(prm: HTMLElement, t: Touch) { prm.addEventListener('pointerdown', e => { const d = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!d) return; e.preventDefault(); e.stopPropagation(); t.hold(d, d.dataset.a as Action, e.pointerId); }); }
export const touch = (root: HTMLElement) => TOUCH ? new Touch(root) : null;
