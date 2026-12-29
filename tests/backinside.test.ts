// Coming back from a football match or a mog battle, on the real Foot.enter and Foot.leave and Mog's battle, with the rest of the game stubbed.
import { G } from '../src/core/ctx';
import { Foot } from '../src/game/foot';
import { Mog } from '../src/mog/mog';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
type Hall = { inside: boolean };
const HALLS = ['suz', 'ode', 'mcc', 'station'] as const;
type From = typeof HALLS[number] | '';
/** The game stubbed around a player standing at (12, 57.4, 34) in the building `from` names, or outdoors on ground 9.7 high. `away` lets every building go, as Indoor.update does once the player is out of its box. Runs `f`, then gives back which buildings count the player as inside and where they were put. */
async function around(from: From, f: (away: () => void) => Promise<void>) {
  const g = G as unknown as Record<string, unknown>, w = globalThis as unknown as Record<string, unknown>, keys = ['player', 'ui', 'race', 'carry', 'veh', 'input', 'cam', 'world', 'snd', 'crowd', 'suz', 'ode', 'mcc', 'loop', 'royale', 'titan', 'mog', 'chess', 'undead', 'ss', 'duel', 'kitchen', 'mission', 'rag'], keep = keys.map(k => [k, g[k]] as const), ev = [w.addEventListener, w.removeEventListener];
  const H = Object.fromEntries(HALLS.map(k => [k, { inside: k === from }])) as Record<typeof HALLS[number], Hall>, at: number[][] = [], off = { on: false };
  const player = { mode: 'foot', p: { x: 12, y: 57.4, z: 34 }, yaw: 1, cy: 0, cp: 0, first: false, v: { set() { } }, col: { setEnabled() { } }, person: { root: { visible: true }, play() { } }, stand() { }, teleport(x: number, y: number, z: number) { at.push([x, y, z]); Object.assign(this.p, { x, y, z }); } };
  Object.assign(G, { player, ui: { closeAll() { }, toast() { }, refilm() { }, show() { }, fade: async () => { } }, race: { mine: false }, carry: { busy: false }, veh: { cur: null }, input: { unlock() { }, lock() { } }, cam: { up: { set() { } }, fov: 50, updateProjectionMatrix() { } }, world: { T: { at: () => 9.7 } }, snd: { mog() { } }, crowd: { scatter() { } }, suz: H.suz, ode: H.ode, mcc: H.mcc, loop: { get room() { return H.station.inside ? H.station : null; } }, royale: off, titan: off, mog: off, chess: off, undead: off, ss: { flying: false, busy: false }, duel: undefined, kitchen: undefined, mission: undefined, rag: { down: false } });
  w.addEventListener = w.removeEventListener = () => { };
  try { await f(() => { for (const k of HALLS) H[k].inside = false; }); return { inside: HALLS.filter(k => H[k].inside).join(' '), at }; }
  finally { for (const [k, v] of keep) g[k] = v; [w.addEventListener, w.removeEventListener] = ev; }
}
/** Kickoff takes the player to the stadium, then they leave the match. */
const match = (from: From) => around(from, async away => {
  const f = Object.assign(Object.create(Foot.prototype) as Foot, { on: false, opening: false, B: [], shot: 0, g: {}, hud: { show() { }, final() { } }, cam: {}, down: new Set(), tap: new Set(), result: null, build: async () => { } }) as unknown as { enter(): Promise<void>; leave(): Promise<void>; on: boolean };
  await f.enter(); ok(f.on, 'not taken in'); away(); await f.leave(); ok(!f.on, 'still in the match');
});
/** A mog battle takes the player to Red Square; here it ends as soon as they are there. */
const battle = (from: From) => around(from, async away => {
  const m = Object.assign(new Mog(), { st: { open() { } }, boom: {} }) as unknown as { battle(r: unknown, n: unknown): Promise<boolean> };
  (G.ui as unknown as { wait(): Promise<void> }).wait = async () => { away(); throw new Error('over'); };
  const e = await m.battle({ fav: [], anim: 'Idle_Loop' }, { x: 0, y: 0, z: 0, yaw: 0, p: { play() { } } }).then(() => null, (e: Error) => e); ok(e?.message === 'over', `the battle ended with ${e}`);
});
const near = (a: number[] | undefined, b: number[]) => a && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

/** Taken to a match from inside a building, the player was put back where they stood but the building no longer counted them as inside, so its floors did not hold them: on the third floor of Suzzallo they fell through to the grass under it and stood in an empty shell, and from a Loop platform they were sent up to the last place they stood outside. */
export async function aMatchLeftFromABuildingBringsThePlayerBackInsideIt() {
  for (const k of HALLS) { const r = await match(k); ok(r.inside === k, `back from the match, inside "${r.inside}" instead of "${k}"`); ok(near(r.at[1], [12, 57.5, 34]), `not put back where they were: ${r.at[1]}`); }
}
/** Taken from outdoors, the player comes back outdoors as before. */
export async function aMatchLeftFromOutdoorsIsAsBefore() {
  const r = await match(''); ok(r.inside === '', `inside "${r.inside}" after a match taken from outdoors`); ok(near(r.at[1], [12, 57.5, 34]), `not put back where they were: ${r.at[1]}`);
}
/** An online mog battle can be started inside a building. Afterwards the player was put on the ground under the spot, and not inside the building, so from the third floor of Suzzallo they ended up on the grass under it. */
export async function aBattleFromABuildingEndsBackOnItsFloor() {
  for (const k of HALLS) { const r = await battle(k); ok(r.inside === k, `back from the battle, inside "${r.inside}" instead of "${k}"`); ok(near(r.at[1], [12, 57.45, 34]), `not put back on the floor they left: ${r.at[1]}`); }
}
/** From outdoors a battle still ends on the ground under the spot, as before. */
export async function aBattleFromOutdoorsIsAsBefore() {
  const r = await battle(''); ok(r.inside === '', `inside "${r.inside}" after a battle from outdoors`); ok(near(r.at[1], [12, 9.75, 34]), `not put back on the ground: ${r.at[1]}`);
}
