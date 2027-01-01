// X with something in your arms, on the real Player.update and Carry.update, with the rest of the game stood in for.
import * as THREE from 'three';
import { G } from '../src/core/ctx';
import { Player } from '../src/player/player';
import { Carry } from '../src/game/carry';
import { Flip } from '../src/vehicles/ride';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
interface Case { carrying?: boolean; air?: boolean; jump?: boolean }
/** Presses X once in the given state (with Space on the same frame if jump), runs the player's step and then carrying's, in the frame's order, and says what happened: a backflip asked for, the thing put down, or that nobody took the key. */
function press(c: Case) {
  const did: string[] = [], g = G as unknown as Record<string, unknown>, keep = ['input', 'player', 'carry', 'world', 's', 'snd', 'game', 'chess', 'rag', 'pizza', 'ui'].map(k => [k, g[k]] as const), hit = new Set(c.jump ? ['flip', 'jump'] : ['flip']);
  const flip = Object.assign(new Flip(), { ask(pressed: boolean, dt: number) { if (pressed) did.push('asked for a backflip'); return Flip.prototype.ask.call(this, pressed, dt); }, start: () => false });
  const pr = { root: new THREE.Object3D(), cur: 'Idle_Loop', rate: 1, play() { }, once: () => 0, release() { }, update() { } };
  // In the air: walked off a ledge, falling, too low for a backflip to start.
  const P = Object.assign(Object.create(Player.prototype), { mode: 'foot', frozen: false, rag: undefined, person: pr, cy: 0, cp: 0, yaw: 0, pace: 1, noclip: false, first: false, ground: !c.air, speed: 0, coyote: 0, buf: 0, jumped: false, fall: 0, step: 0, shake: 0, cd: 5, flip,
    v: new THREE.Vector3(0, c.air ? -1 : 0, 0), p: new THREE.Vector3(0, 10, 0), vis: new THREE.Vector3(0, 10, 0), wr: { lock: 0, on: false, k: 0, side: 0, again: 0, t: 0 }, heft: 1, gait: 0, air: 0, landed: 0, idle: 0, last: new THREE.Vector3(), light: { visible: false }, handset: { update() { } }, body: { setTranslation() { }, setNextKinematicTranslation() { } },
    wallrun: () => false, floor: () => 10, rise: (v: number) => v, clear: () => 0, move: (d: THREE.Vector3) => d, surface: () => 'hard' });
  const C = Object.assign(Object.create(Carry.prototype), { thing: c.carrying ? { k: 'bin' } : undefined, held: undefined, charge: -1, dummies: [], aim: { hide() { } }, fly() { }, knock() { }, target: () => null,
    drop(toss: boolean) { did.push(toss ? 'threw the bin' : 'put the bin down'); } });
  Object.assign(G, { input: { consume: (a: string) => hit.delete(a), pressed: (a: string) => hit.has(a), held: () => false, axis: () => ({ x: 0, y: 0 }) }, player: P, carry: C, world: { T: { at: () => 0 }, meta: { lake: -100 }, ready: () => true }, s: { stats: {} },
    snd: { foot() { } }, game: { flip() { } }, chess: undefined, rag: { has: () => false }, pizza: { perch: null }, ui: { top: '' } });
  try { P.update(.016); C.update(.016); } finally { for (const [k, x] of keep) g[k] = x; }
  if (hit.has('flip')) did.push('left X for later');
  return did.join(', ') || 'nothing';
}
const want = (c: Case, w: string, why: string) => { const got = press(c); ok(got === w, `${why}: X did "${got}", not "${w}"`); };

/** Carrying something says "X to put down", and X did nothing: the player's step took the key first, as a backflip asked for on the ground. */
export const xPutsDownWhatYouCarry = () => {
  want({ carrying: true }, 'put the bin down', 'carrying a bin');
};
/** Everywhere else X does what it did before: in the air it is a backflip, with something in your arms or not, and so is X pressed with Space. */
export const xStillAsksForABackflip = () => {
  want({ carrying: true, air: true }, 'asked for a backflip', 'carrying a bin in the air');
  want({ carrying: true, jump: true }, 'asked for a backflip', 'carrying a bin, with Space on the same frame');
  want({}, 'asked for a backflip', 'on the ground with nothing in your arms');
  want({ air: true }, 'asked for a backflip', 'in the air with nothing in your arms');
};
