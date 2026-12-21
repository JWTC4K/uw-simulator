import * as THREE from 'three';
import { G } from '../src/core/ctx';
import { Rainier } from '../src/mission/rainier';
import { SCOPE, TARGETS, type MissionState, type RainierState } from '../server/mission.js';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
type Fake = { s: MissionState; mine: 'rainier' | null; did: string[]; fail: boolean; leave(): Promise<boolean>; start(k: string, again?: boolean): Promise<void>; join(k: string): void };
/** Just enough of the DOM for the screen after a loss, so the tests press the real buttons. Setting the text drops the children, as it does in a browser. */
class El { className = ''; hidden = true; kids: El[] = []; onclick: (() => void) | null = null; private t = ''; get textContent() { return this.t; } set textContent(v: string) { this.t = v; this.kids = []; } append(...k: El[]) { this.kids.push(...k); } focus() {} }
const press = (over: El, name: string) => { const b = over.kids.flatMap(r => r.kids).find(b => b.textContent === name); ok(b?.onclick, `no ${name} button`); b!.onclick!(); };

/** One of two players, Ben, after the Quad fell, with the choice on the screen. The server answers a leave a little later, as it does online; fail: it never lets him go.
 * opening: Ben's game skipped from the opening scene straight to the loss (a tab in the background, say), so the scene was still open and he was not counted out yet. */
function lost(opening = false) {
  const R: RainierState = { k: 'rainier', by: 'Ann', seed: 7, at: 0, no: 1, team: [{ id: 'ann', name: 'Ann', c: 0 }, { id: 'ben', name: 'Ben', c: 0 }], phase: 'lose', runAt: 0, hp: [5, 0, 5], gone: {}, left: {}, hit: 1 };
  const M: Fake = { s: { gubby: null, rainier: R, wsu: null, wall: 0 }, did: [], fail: false, get mine() { return M.s.rainier?.team.some(p => p.id === 'ben') ? 'rainier' : null; },
    leave() { const R = M.s.rainier; if (!M.mine || !R) return Promise.resolve(false); return new Promise(done => setTimeout(() => { if (M.fail) return done(false); M.s = { ...M.s, rainier: { ...R, team: R.team.filter(p => p.id !== 'ben') } }; done(true); }, 30)); },
    // like SideMissions.start: nobody starts a mission while still in one
    async start(k, again) { M.did.push(M.mine ? 'refused' : `start ${k}${again ? ' again' : ''}`); }, join(k) { M.did.push(`join ${k}`); } };
  const st = { live: true, said: opening ? 'Too many rocks for one man.' : '', aim: new THREE.Vector3(), open() { st.live = true; }, close() { st.live = false; st.said = ''; }, shot(_p: THREE.Vector3, t: THREE.Vector3) { st.aim.copy(t); }, at() {}, tick() {} };
  const r = Object.create(Rainier.prototype), over = new El();
  Object.assign(r, { M, st, dead: !opening, chose: 0, flying: false, first: false, firing: false, eyes: [], lastS: R, safe: new THREE.Vector3(), at: new THREE.Vector3(SCOPE.x, 30, SCOPE.z), over, mask: Object.assign(new El(), { hidden: !opening }), hud: new El(), tip: new El(), cross: new El() });
  const P = { mode: 'busy', first: false, on: false, p: { x: 0, y: 0, z: 0 }, cy: 0, cp: 0, col: { setEnabled(v: boolean) { P.on = v; } }, person: { root: { visible: false, rotation: { set() {} } } }, carry() {}, teleport(x: number, y: number, z: number) { Object.assign(P.p, { x, y, z }); } };
  const said: string[] = [], screen = { dark: false };
  Object.assign(G, { player: P, ss: { fx: null, hero: { visible: opening }, on: false }, world: { T: { at: () => 30 } }, ui: { fade: async (on: boolean) => { screen.dark = on; }, toast: (t: string) => said.push(t) }, input: { lock() {}, unlock() {} }, veh: { cur: null }, titan: { gear: { show() {} } } });
  r.lost(5, 0); ok(!over.hidden && over.textContent === `${TARGETS[1].n} fell`, `no choice after the loss: ${over.textContent}`);
  return { r, M, P, st, over, said, screen };
}
/** Puts back what lost() changed on G and globalThis, so the other test files see them as they were. */
async function stubbed(f: () => Promise<void>) {
  const g = G as unknown as Record<string, unknown>, keep = ['player', 'ss', 'world', 'ui', 'input', 'veh', 'titan'].map(k => [k, g[k]] as const), doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { value: { createElement: () => new El() }, configurable: true, writable: true });
  try { await f(); } finally { for (const [k, v] of keep) g[k] = v; if (doc) Object.defineProperty(globalThis, 'document', doc); else delete (globalThis as Record<string, unknown>).document; }
}
/** While the server lets the player go, the frames keep playing the loss: the choice must not come back. */
async function whileLeaving(r: { lost(t: number, dt: number): void }, over: El) { await wait(5); r.lost(5.1, .016); ok(over.hidden, 'the choice came back while the player was leaving'); }

/** The mission runs out while the player is still choosing: the choice and the scene stay, and Return to campus gives the body back. */
export const rainierLostStaysUntilChosen = () => stubbed(async () => {
  const { r, M, P, st, over } = lost(); M.s = { ...M.s, rainier: null }; r.end();
  ok(!over.hidden, 'the choice went away and left the player stuck in the sky'); ok(r.busy && st.live, 'the scene ended before the player chose');
  // out of the mission, update() keeps playing the loss: still the landmark that fell, though the state is gone
  r.lost(6, .016); ok(st.aim.distanceTo(new THREE.Vector3(TARGETS[1].x, TARGETS[1].y, TARGETS[1].z)) < .01, 'the camera turned to another landmark'); ok(over.textContent === `${TARGETS[1].n} fell`, 'the choice was rebuilt');
  press(over, 'Return to campus'); await wait(10); ok(P.mode === 'foot' && P.on && !r.busy, `still held: ${P.mode}${r.busy ? ', in a scene' : ''}`); ok(Math.hypot(P.p.x - SCOPE.x, P.p.z - SCOPE.z) < 6, 'not back at the viewfinder');
});
/** Try again starts the next eruption once the server has let the player go, not before. */
export const rainierTryAgainWaitsForTheLeave = () => stubbed(async () => {
  const { r, M, P, over } = lost(); press(over, 'Try again'); await whileLeaving(r, over); await wait(60);
  ok(M.did.join() === 'start rainier again', M.did.join() || 'nothing happened'); ok(P.mode === 'foot', 'still held');
});
/** Return to campus waits for the leave too, and the player ends up on foot, out of the mission. */
export const rainierReturnWaitsForTheLeave = () => stubbed(async () => {
  const { r, M, P, over } = lost(); press(over, 'Return to campus'); await whileLeaving(r, over); await wait(60);
  ok(!M.mine && P.mode === 'foot' && P.on && !r.busy, `still held: ${P.mode}${r.busy ? ', in a scene' : ''}`); ok(!M.did.length, `went in anyway: ${M.did.join()}`);
});
/** A teammate already started the next eruption: Try again joins it, and Return to campus does not. */
export const rainierChoiceAfterTeammateRestarts = () => stubbed(async () => {
  const next = (M: Fake) => { M.s = { ...M.s, rainier: { ...M.s.rainier!, seed: 8, no: 2, phase: 'intro', team: [{ id: 'ann', name: 'Ann', c: 0 }] } }; };
  const a = lost(); next(a.M); a.r.end(); ok(!a.over.hidden, 'the choice went away'); press(a.over, 'Try again'); await wait(10); ok(a.M.did.join() === 'join rainier', a.M.did.join() || 'nothing happened');
  const b = lost(); next(b.M); b.r.end(); press(b.over, 'Return to campus'); await wait(10); ok(!b.M.did.length, `went in anyway: ${b.M.did.join()}`); ok(b.P.mode === 'foot', 'still held');
});
/** The server does not let the player go: they hear why and get the choice again, still in the scene. */
export const rainierLeaveThatFailsAsksAgain = () => stubbed(async () => {
  const { r, M, P, st, over, said, screen } = lost(); M.fail = true; press(over, 'Try again'); await wait(60);
  ok(said.length === 1, 'no message'); ok(!screen.dark, 'the screen stayed black'); ok(r.dead && st.live && P.mode === 'busy', 'the scene was left anyway'); ok(!M.did.length, `went on anyway: ${M.did.join()}`);
  r.lost(5.2, .016); ok(!over.hidden, 'no choice to try again');
});
/** The game skipped from the opening straight to the loss: the opening is cleared away, the player still gets the choice, and it works. */
export const rainierChoiceAfterTheOpening = () => stubbed(async () => {
  const { r, M, P, st, over } = lost(true); ok(r.dead && P.mode === 'busy' && !P.on, 'not held for the choice');
  // nothing the opening had up is left over: its caption, the viewfinder, Siddarth
  ok(st.live && !st.said && r.mask.hidden && !G.ss.hero?.visible, `the opening is still on the screen: ${JSON.stringify({ caption: st.said, viewfinder: !r.mask.hidden, siddarth: G.ss.hero?.visible })}`);
  press(over, 'Return to campus'); await whileLeaving(r, over); await wait(60); ok(!M.mine && P.mode === 'foot' && P.on && !r.busy, `still held: ${P.mode}`);
});
