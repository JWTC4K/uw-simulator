// Q in the UW Royale hunt, on the real Carry.update and the Royale's hunt step, with the rest of the game stood in for.
import { G } from '../src/core/ctx';
import { Carry } from '../src/game/carry';
import { UWRoyale } from '../src/game/royale';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
interface Case { ph?: string; mode?: string; near?: boolean }
/** Presses Q once in the given state, runs the carry step and then the Royale's hunt step, in the frame's order, and says what happened: what was picked up or used, or that nobody took the key. */
function press(c: Case) {
  const did: string[] = [], g = G as unknown as Record<string, unknown>, keep = ['input', 'player', 'royale', 'ui', 'rag', 'pizza'].map(k => [k, g[k]] as const), hit = new Set(['sab']);
  const R = Object.assign(Object.create(UWRoyale.prototype), { ph: c.ph ?? 'off', senseT: 0, useSab() { did.push('used a prank'); }, sense() { } });
  Object.assign(G, { input: { pressed: (a: string) => hit.has(a), consume: (a: string) => hit.delete(a), held: () => false }, player: { mode: c.mode ?? 'foot' }, royale: R, ui: { blocking: false }, rag: { has: () => false }, pizza: { perch: null } });
  const C = Object.assign(Object.create(Carry.prototype), { dummies: [], charge: -1, aim: { hide() { } }, fly() { }, knock() { }, target: () => c.near ? { label: 'a bin', go: () => did.push('picked up a bin') } : null });
  try { C.update(.016); if (R.ph === 'hunt') R.hunt(.016); } finally { for (const [k, x] of keep) g[k] = x; }
  if (hit.has('sab')) did.push('left Q for later');
  return did.join(', ') || 'nothing';
}
const want = (c: Case, w: string, why: string) => { const got = press(c); ok(got === w, `${why}: Q did "${got}", not "${w}"`); };

/** A prank crate says "Press Q to use it", and Q did nothing: picking things up took the key first, with nothing there to pick up. */
export const qUsesAPrankInTheRoyaleHunt = () => {
  want({ ph: 'hunt' }, 'used a prank', 'in the Royale hunt');
};
/** Everywhere else Q does what it did before, including being used up with nothing to pick up (racing on foot with an item, say). */
export const qStillPicksThingsUp = () => {
  want({ ph: 'hunt', near: true }, 'picked up a bin', 'in the Royale hunt next to a bin');
  want({ near: true }, 'picked up a bin', 'on campus next to a bin');
  want({}, 'nothing', 'on campus with nothing to pick up');
  want({ ph: 'lobby' }, 'nothing', 'waiting for a Royale match');
};
