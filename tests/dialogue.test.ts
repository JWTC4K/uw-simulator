// Talking windows (dialogue, choose, ask) on the real UI code, with a small stand-in for the page.
import { G } from '../src/core/ctx';
import { UI } from '../src/ui/ui';
import { Barber } from '../src/game/barber';
import { Game } from '../src/game/game';
import { CAST } from '../src/game/data';
import { Stage } from '../src/mission/kit';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
/** Just enough of an element for the windows: children, text, classes and clicks. */
class El {
  tag = ''; className = ''; kids: El[] = []; up: El | null = null; onclick: ((e?: unknown) => void) | null = null; onsubmit: ((e: { preventDefault(): void }) => void) | null = null; value = ''; style = {}; private t = '';
  classList = { add: (...c: string[]) => { this.className = [this.className, ...c].join(' ').trim(); }, remove() { }, toggle() { }, contains: (c: string) => this.className.split(' ').includes(c) };
  get textContent() { return this.t + this.kids.map(k => k.textContent).join(''); } set textContent(v: string) { this.t = v; this.kids = []; }
  get firstChild() { return this.kids[0] ?? null; }
  append(...k: (El | string)[]) { for (const e of k) { const n = e instanceof El ? e : Object.assign(new El(), { textContent: e }); n.up = this; this.kids.push(n); } }
  replaceChildren(...k: El[]) { this.kids = []; this.append(...k); } insertBefore(e: El) { this.append(e); }
  remove() { if (this.up) this.up.kids = this.up.kids.filter(k => k !== this); this.up = null; }
  all(): El[] { return this.kids.flatMap(k => [k, ...k.all()]); } focus() { } setAttribute() { } closest() { return null; }
}
/** A UI with nothing but its window stack, on a stand-in page. Whatever a test opens is closed and put back afterwards. */
async function stubbed(f: (ui: UI, root: El) => Promise<void>) {
  const g = G as unknown as Record<string, unknown>, keep = ['input', 'snd', 's', 'playing'].map(k => [k, g[k]] as const), had = ['document', 'window'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const);
  Object.defineProperty(globalThis, 'document', { value: { createElement: (t: string) => Object.assign(new El(), { tag: t }), querySelector: () => new El() }, configurable: true, writable: true }); Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
  Object.assign(G, { input: { enabled: true, down: new Set(), lock() { }, unlock() { }, end() { }, label: () => 'E' }, snd: { ui() { }, voice() { } }, s: { name: 'Ann', look: { shape: 'f0' } }, playing: true });
  const root = new El(), ui = Object.assign(Object.create(UI.prototype) as UI, { root, stack: [], fadeEl: new El(), hud: new El() });
  try { await f(ui, root); } finally { ui.closeAll(); for (const [k, v] of keep) g[k] = v; for (const [k, d] of had) if (d) Object.defineProperty(globalThis, k, d); else delete (globalThis as Record<string, unknown>)[k]; }
}
/** What a promise settled to within a moment, or 'waiting' when it is still open. */
const soon = <T>(p: Promise<T>) => Promise.race([p, new Promise<string>(r => setTimeout(() => r('waiting'), 30))]);
const press = (root: El, name: string) => { const b = root.all().find(e => e.tag === 'button' && e.textContent.endsWith(name)); ok(b, `no ${name} button`); b!.onclick!(); };

/** A race lining up or a kickoff closes every window. A conversation waiting on one must carry on, or whoever started it (talking to someone sets the scene flag that freezes the player) waits forever. */
export const windowsTheGameClosesStillAnswer = () => stubbed(async ui => {
  const talk = ui.dialogue(['them|Mog battle?'], 'Kyle', ['Mog battle', 'Walk away']), line = ui.dialogue(['them|Hi.'], 'Kyle'), pick = ui.choose('Barber chair', ['Cut hair here', 'Never mind']), text = ui.ask('Ask Siddarth anything', 'Fly me to Suzzallo');
  ui.closeAll(); ok(!ui.blocking, 'windows left open');
  const got = [await soon(talk), await soon(line), await soon(pick), await soon(text)]; ok(got.join() === '-1,-1,-1,', `answers after the game closed the windows: ${got.join()}`);
  const top = ui.choose('Challenge', ['Accept', 'Not now']); ui.dropTop(); ok(await soon(top) === -1, 'a window dropped from the top did not answer');
});
/** A mission film closes every window too: online, a teammate can start one while you talk to someone (the last cup for Gubby). The conversation then ends and clears the scene flag that freezes the player, so the film, which opens every frame, puts it back until it closes. */
export const aFilmKeepsThePlayerInTheScene = () => stubbed(async ui => {
  const g = G as unknown as Record<string, unknown>, keep = ['ui', 'game', 'mog', 'chess', 'player', 'cam', 't'].map(k => [k, g[k]] as const), game = Object.assign(Object.create(Game.prototype) as Game, { scene: false });
  Object.assign(G, { ui, game, mog: { rival: () => false }, chess: { has: () => false }, player: { face() { }, p: { x: 0, z: 0 } }, cam: { up: { set() { } } }, t: 0 }); Object.assign(G.s, { met: [] });
  try {
    const id = Object.keys(CAST)[0], n = { x: 1, z: 1, actor: id, act: 'walk', p: { cur: 'Idle_Loop', play() { } }, spot: null }, talk = game.talkTo(n as unknown as Parameters<Game['talkTo']>[0]);
    ok(game.scene && ui.top === 'dialogue', 'the conversation did not start');
    const st = new Stage(); st.open(0); ok(await soon(talk) !== 'waiting' && !ui.blocking, 'the film did not end the conversation');
    st.open(.02); ok(game.scene, 'the film plays but the player is out of the scene');
    st.close(); ok(!game.scene, 'the scene flag stayed after the film');
  } finally { for (const [k, v] of keep) g[k] = v; }
});
/** Choosing, backing out and typing answer as they did before. */
export const windowsStillAnswerThePlayer = () => stubbed(async (ui, root) => {
  let p: Promise<unknown> = ui.dialogue(['them|One.', 'them|Two?'], 'Gubby', ['I’ll get them', 'Not now']); ui.stack.at(-1)!.step!(); ui.stack.at(-1)!.step!(); ui.stack.at(-1)!.step!(); press(root, 'Not now'); ok(await soon(p) === 1, 'the option picked was not the answer'); ok(!ui.blocking, 'the window stayed');
  p = ui.dialogue(['them|Two?'], 'Gubby', ['I’ll get them', 'Not now']); ui.stack.at(-1)!.step!(); press(root, 'I’ll get them'); ok(await soon(p) === 0, 'the first option was not the answer');
  p = ui.dialogue(['them|Two?'], 'Gubby', ['I’ll get them', 'Not now']); ui.stack.at(-1)!.step!(); ui.escape(); ok(await soon(p) === 1, 'Esc on the last line did not pick the last option');
  p = ui.dialogue(['them|One.'], 'Gubby'); ui.stack.at(-1)!.step!(); ui.stack.at(-1)!.step!(); ok(await soon(p) === -1, 'a dialogue without options did not end with -1');
  p = ui.choose('Barber chair', ['Cut hair here', 'Sit down', 'Never mind']); press(root, 'Sit down'); ok(await soon(p) === 1, 'choose did not answer the option picked');
  p = ui.choose('Barber chair', ['Cut hair here', 'Never mind']); ui.escape(); ok(await soon(p) === -1, 'Esc in choose did not answer -1');
  p = ui.ask('Ask Siddarth anything', ''); const f = root.all().find(e => e.onsubmit)!, q = root.all().find(e => e.className === 'fld')!; q.value = ' Fly me to Suzzallo '; f.onsubmit!({ preventDefault() { } }); ok(await soon(p) === 'Fly me to Suzzallo', 'ask did not answer the text');
  p = ui.ask('Ask Siddarth anything', ''); ui.escape(); ok(await soon(p) === '', 'Esc in ask did not answer empty'); ok(!ui.blocking && !root.kids.length, 'windows left open');
});
/** The house barber's bill is a window too. If the player was taken out of the chair meanwhile (the chair cleared after a dropout, a race lining up), it is not paid: the cut may already be undone. Esc in the chair still pays, as before. */
export const barberBillOnlyChargesWhoIsStillSeated = async () => {
  const g = G as unknown as Record<string, unknown>, keep = ['ui', 'econ', 'snd', 'game', 's'].map(k => [k, g[k]] as const), spent: number[] = []; let answer: (i: number) => void = () => { };
  Object.assign(G, { ui: { choose: () => new Promise<number>(r => answer = r), toast() { } }, econ: { spend: (n: number) => { spent.push(n); return true; } }, snd: { ui() { } }, game: { save: async () => { } }, s: { money: 100 } });
  try {
    const bill = async (leave: boolean) => { const b = Object.assign(Object.create(Barber.prototype), { sit: { i: 0, order: { n: 'Buzz cut', pay: 20 } }, send() { } }), p = (b as { bill(): Promise<void> }).bill(); if (leave) b.sit = undefined; answer(-1); await p; };
    await bill(true); ok(!spent.length, `paid ${spent.join()} after leaving the chair`);
    await bill(false); ok(spent.join() === '20', `Esc in the chair paid ${spent.join() || 'nothing'}`);
  } finally { for (const [k, v] of keep) g[k] = v; }
};
