// The mog battle's result card, on the real UI code and the real card, with a small stand-in for the page.
import { G } from '../src/core/ctx';
import { UI } from '../src/ui/ui';
import { Mog } from '../src/mog/mog';
import { RIVALS } from '../src/mog/cast';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Just enough of an element for the windows: children, text, classes and clicks. */
class El {
  tag = ''; className = ''; kids: El[] = []; up: El | null = null; onclick: ((e?: unknown) => void) | null = null; disabled = false; style = {}; private t = '';
  classList = { add: (...c: string[]) => { this.className = [this.className, ...c].join(' ').trim(); }, toggle() { }, contains: (c: string) => this.className.split(' ').includes(c) };
  get textContent() { return this.t + this.kids.map(k => k.textContent).join(''); } set textContent(v: string) { this.t = v; this.kids = []; }
  get firstChild() { return this.kids[0] ?? null; }
  append(...k: (El | string)[]) { for (const e of k) { const n = e instanceof El ? e : Object.assign(new El(), { textContent: e }); n.up = this; this.kids.push(n); } }
  replaceChildren(...k: El[]) { this.kids = []; this.append(...k); } insertBefore(e: El) { this.append(e); }
  remove() { if (this.up) this.up.kids = this.up.kids.filter(k => k !== this); this.up = null; }
  all(): El[] { return this.kids.flatMap(k => [k, ...k.all()]); } focus() { } setAttribute() { }
}
/** A match with another player that only remembers what was asked of it. */
const match = () => ({ ended: 0, asked: 0, closed: false, end() { this.ended++; }, again() { this.asked++; } });
/** A real UI with nothing but its window stack, on a stand-in page, and a Mog whose battle has just ended (alone, or against the match given). Everything is put back afterwards. */
async function stubbed(f: (ui: UI, root: El, m: Mog) => Promise<void>, mt?: ReturnType<typeof match>) {
  const g = G as unknown as Record<string, unknown>, keep = ['ui', 'input', 'snd', 's', 'econ', 'game', 'playing'].map(k => [k, g[k]] as const), had = ['document', 'window'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const);
  Object.defineProperty(globalThis, 'document', { value: { createElement: (t: string) => Object.assign(new El(), { tag: t }) }, configurable: true, writable: true }); Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
  const root = new El(), ui = Object.assign(Object.create(UI.prototype) as UI, { root, stack: [], fadeEl: new El(), hud: new El() });
  Object.assign(G, { ui, input: { enabled: true, down: new Set(), lock() { }, unlock() { }, end() { }, label: () => 'E' }, snd: { ui() { } }, s: { name: 'Ann', stats: {} }, econ: { reward: () => ({ money: 10, xp: 5 }) }, game: { save: async () => { } }, playing: true });
  const m = Object.assign(Object.create(Mog.prototype) as Mog, { r: mt ? { ...RIVALS[0], n: 'Ben' } : RIVALS[0], st: { aura() { }, caption() { } }, mt, gone: false, oppLeft: false, rem: () => { }, close() { } });
  try { await f(ui, root, m); } finally { ui.closeAll(); for (const [k, v] of keep) g[k] = v; for (const [k, d] of had) if (d) Object.defineProperty(globalThis, k, d); else delete (globalThis as Record<string, unknown>)[k]; }
}
type Card = { result(won: boolean, clean: boolean, R: unknown[]): Promise<boolean>; rem: (v: boolean) => void };
const card = (m: Mog, won = false) => (m as unknown as Card).result(won, false, []);
/** What a promise settled to within a moment, or 'waiting' when it is still open. */
const soon = <T>(p: Promise<T>) => Promise.race([p, new Promise<string>(r => setTimeout(() => r('waiting'), 30))]);
const press = (root: El, name: string) => { const b = root.all().find(e => e.tag === 'button' && e.textContent === name); ok(b, `no ${name} button`); b!.onclick!(); };

/** A race lining up closes every window. The battle waits on its card before it puts the player back, so a card closed without an answer kept them frozen on the mark for good. It now answers Leave. */
export const aResultCardTheGameClosesStillAnswers = async () => {
  await stubbed(async (ui, _r, m) => { const p = card(m); ok(ui.top === 'mog', 'no card'); ui.closeAll(); ok(!ui.blocking, 'windows left open'); ok(await soon(p) === false, 'the card closed by the game did not answer Leave'); });
  await stubbed(async (ui, _r, m) => { const under = ui.choose('Under the card', ['A', 'B']), p = card(m, true); ui.dropTop(); ok(await soon(p) === false, 'the card dropped from the top did not answer Leave'); ok(ui.top === 'choose', 'the window under the card was closed too'); ok(await soon(under) === 'waiting', 'the window under the card answered'); });
  const M = match(); await stubbed(async (ui, _r, m) => { const p = card(m); ui.closeAll(); ok(await soon(p) === false, 'the online card closed by the game did not answer Leave'); ok(M.ended === 1, 'the other player was not told the battle is over'); (m as unknown as Card).rem(true); ok(M.ended === 1, 'a late rematch call did something'); }, M);
  const N = match(); await stubbed(async (ui, _r, m) => { const under = ui.choose('Under the card', ['A', 'B']), p = card(m); ui.dropTop(); ok(await soon(p) === false, 'the online card dropped from the top did not answer Leave'); ok(ui.top === 'choose' && await soon(under) === 'waiting', 'the window under the online card was closed too'); }, N);
};
/** The buttons and Esc answer as they did before, and take the card away. */
export const theResultCardStillAnswersThePlayer = async () => {
  for (const [name, want] of [['Rematch', true], ['Leave', false]] as const) await stubbed(async (ui, root, m) => { const p = card(m); press(root, name); ok(await soon(p) === want, `${name} did not answer ${want}`); ok(!ui.blocking, `${name} left the card open`); });
  await stubbed(async (ui, root, m) => { const p = card(m, true); press(root, 'Mog again'); ok(await soon(p) === true, 'Mog again did not answer true'); ok(!ui.blocking, 'the card stayed open'); });
  await stubbed(async (ui, _r, m) => { const p = card(m); ui.escape(); ok(await soon(p) === false, 'Esc did not answer Leave'); ok(!ui.blocking, 'Esc left the card open'); });
  const M = match(); await stubbed(async (ui, root, m) => { const p = card(m); press(root, 'Leave'); ok(await soon(p) === false && M.ended === 1 && !ui.blocking, 'Leave online'); }, M);
  const N = match(); await stubbed(async (ui, root, m) => { const p = card(m); press(root, 'Rematch'); ok(N.asked === 1 && await soon(p) === 'waiting', 'Rematch online did not wait for the other player'); (m as unknown as Card).rem(true); ok(await soon(p) === true && N.ended === 0 && !ui.blocking, 'the agreed rematch online'); }, N);
};
