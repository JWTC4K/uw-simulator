// Rebinding a key in Settings, on the real settings window, the real windows and the real keyboard handler, with a small stand-in for the page.
import { G } from '../src/core/ctx';
import { DEFAULT_KEYS, Input } from '../src/core/input';
import { DEFAULT_SETTINGS } from '../src/core/state';
import { UI } from '../src/ui/ui';
import { settings } from '../src/ui/menu';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Just enough of an element for the settings window: children, text, classes, styles and clicks. */
class El {
  tag = ''; className = ''; kids: El[] = []; up: El | null = null; onclick: ((e: { preventDefault(): void }) => void) | null = null; style = { setProperty() { } }; private t = '';
  classList = { add: (...c: string[]) => { this.className = [this.className, ...c].join(' ').trim(); }, toggle() { }, contains: (c: string) => this.className.split(' ').includes(c) };
  get textContent() { return this.t + this.kids.map(k => k.textContent).join(''); } set textContent(v: string) { this.t = v; this.kids = []; }
  get lastChild(): El | null { return this.kids.at(-1) ?? null; }
  append(...k: (El | string)[]) { for (const e of k) { const n = e instanceof El ? e : Object.assign(new El(), { textContent: e }); n.up = this; this.kids.push(n); } }
  replaceChildren(...k: El[]) { this.kids = []; this.append(...k); } insertBefore(e: El) { this.append(e); } after(e: El) { this.up?.append(e); }
  remove() { if (this.up) this.up.kids = this.up.kids.filter(k => k !== this); this.up = null; }
  all(): El[] { return this.kids.flatMap(k => [k, ...k.all()]); } focus() { } setAttribute() { } addEventListener() { } requestPointerLock() { }
}
type Key = (e: { code: string; repeat: boolean; target: { tagName: string }; preventDefault(): void }) => void;
/** Settings open on top of the game, on a real UI and a real Input whose key handler the test calls itself. Everything is put back afterwards. */
async function stubbed(f: (o: { ui: UI; root: El; key: (code: string) => void; click: (t: string) => void }) => Promise<void> | void) {
  const g = G as unknown as Record<string, unknown>, keep = ['ui', 'input', 'snd', 'set', 's', 'playing'].map(k => [k, g[k]] as const), stand = ['document', 'window', 'addEventListener', 'dispatchEvent', 'localStorage', 'KeyboardEvent'], had = stand.map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const), on: Record<string, Key[]> = {};
  const put = (k: string, value: unknown) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('document', { createElement: (t: string) => Object.assign(new El(), { tag: t }), documentElement: new El(), addEventListener() { } }); put('window', globalThis); put('dispatchEvent', () => true); put('localStorage', { setItem() { } }); put('KeyboardEvent', class { });
  put('addEventListener', (t: string, f: Key) => (on[t] ??= []).push(f));
  const root = new El(), ui = Object.create(UI.prototype) as UI; Object.assign(ui, { root, stack: [], fadeEl: new El(), hud: new El() });
  Object.assign(G, { ui, input: new Input(new El() as unknown as HTMLElement, {}), snd: { ui() { }, volumes() { } }, set: { ...DEFAULT_SETTINGS, keys: {} }, s: { name: 'Ann', day: 0, hour: 12, money: 60 }, playing: true });
  const key = (code: string) => { for (const h of on.keydown ?? []) h({ code, repeat: false, target: { tagName: 'CANVAS' }, preventDefault() { } }); }, click = (t: string) => { const b = root.all().filter(e => e.tag === 'button' && e.textContent === t); ok(b.length, `no "${t}" button`); b.at(-1)!.onclick!({ preventDefault() { } }); };
  try { settings(ui, 'Controls'); await f({ ui, root, key, click }); } finally { ui.closeAll(); for (const [k, v] of keep) g[k] = v; for (const [k, d] of had) if (d) Object.defineProperty(globalThis, k, d); else delete (globalThis as Record<string, unknown>)[k]; }
}
/** The keys nobody rebound. */
const same = (m: string) => { for (const [a, c] of Object.entries(DEFAULT_KEYS)) ok(G.input.keys[a as keyof typeof DEFAULT_KEYS] === c, `${m}: ${a} is now ${G.input.keys[a as keyof typeof DEFAULT_KEYS]}`); ok(!Object.keys(G.set.keys).length, `${m}: saved ${JSON.stringify(G.set.keys)}`); };

export async function aKeyPressedAfterSettingsClosedIsNotABinding() {
  // Asked for a new Jump key, then closed the window with the mouse: W walks forward, as before.
  await stubbed(({ ui, key, click }) => { click('Space'); ok(G.input.capture, 'the Jump button did not wait for a key'); click('Back Esc'); ok(!ui.blocking, 'Back did not close Settings'); key('KeyW'); same('after Back'); ok(G.input.held('fwd'), 'W did not walk forward'); });
  // The same when a tab at the top opens another window.
  await stubbed(({ ui, key, click }) => { let map = 0; ui.map = () => { map++; }; click('Space'); click('Map'); ok(map === 1 && !ui.blocking, 'the Map tab did not leave Settings'); key('KeyW'); same('after the Map tab'); ok(G.input.held('fwd'), 'W did not walk forward'); });
  // The same when the game closes the window (a race countdown, a football match).
  await stubbed(({ ui, key, click }) => { click('Space'); ui.closeAll(); key('KeyW'); same('after the game closed Settings'); ok(G.input.held('fwd'), 'W did not walk forward'); });
  return 'W walked forward every time';
}
export async function anotherPageStopsWaitingForAKey() {
  // Asked for a new Jump key, then went to the Sound page, or reset the controls: the key pressed next changes nothing.
  await stubbed(({ root, key, click }) => { click('Space'); click('Sound'); key('KeyW'); same('on the Sound page'); ok(G.input.down.has('KeyW'), 'W never reached the game'); ok(!root.all().some(e => e.textContent === 'Jump / ollie'), 'the window went back to the Controls page'); });
  await stubbed(({ key, click }) => { click('Space'); click('Reset controls'); key('KeyW'); same('after Reset controls'); ok(G.input.down.has('KeyW'), 'W never reached the game'); });
  return 'nothing rebound';
}
export async function rebindingStillWorks() {
  // Still waiting: the key pressed is the new one, swapped with the action that had it, and Esc gives up (in the game the window's own Esc then closes Settings; that handler is not part of this test).
  await stubbed(({ ui, key, click }) => {
    click('Space'); key('KeyK'); ok(G.input.keys.jump === 'KeyK' && G.set.keys.jump === 'KeyK', `Jump is ${G.input.keys.jump}`);
    click('K'); key('KeyW'); ok(G.input.keys.jump === 'KeyW' && G.input.keys.fwd === 'KeyK' && G.set.keys.fwd === 'KeyK', `Jump ${G.input.keys.jump}, forward ${G.input.keys.fwd}`);
    click('W'); key('Escape'); ok(G.input.keys.jump === 'KeyW' && !G.input.capture, 'Esc did not give up'); ok(ui.top === 'settings', 'Settings closed');
  });
  return 'K, then W swapped with forward, then Esc';
}
