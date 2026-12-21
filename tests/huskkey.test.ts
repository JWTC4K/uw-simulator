// E while Bring Back Husk has you in the air, on the real Game.update, with the rest of the game stood in for.
import { G } from '../src/core/ctx';
import { Game } from '../src/game/game';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
interface Case { air?: boolean; window?: boolean; kyle?: boolean }
/** Presses E once in the given state, runs the game's step (prompts and E come first in the frame), and says what happened: the prompt that ran, or that the key was left for the mission, which reads it later in the frame (src/mission/wsu.ts: "grab Husk"). */
function press(c: Case) {
  const did: string[] = [], g = G as unknown as Record<string, unknown>, keep = ['s', 'player', 'input', 'ui', 'mission', 'snd'].map(k => [k, g[k]] as const), hit = new Set(['use']);
  Object.assign(G, { s: { playtime: 0, waypoint: null, found: [] }, player: { p: { x: 1e6, y: 0, z: 1e6 }, mode: 'foot' }, input: { consume: (a: string) => hit.delete(a), pressed: (a: string) => hit.has(a) }, ui: { blocking: !!c.window }, mission: { air: !!c.air }, snd: { ui() { } } });
  const game = Object.assign(Object.create(Game.prototype), { prompts: [], scene: false, routeT: 10, saveT: 60, marker: { visible: false }, clock() { },
    collectPrompts(this: Game) { this.prompts.length = 0; if (c.kyle && !c.air && !c.window) this.prompts.push({ label: 'Talk to Kyle', go: () => did.push('talked to Kyle'), d: 1 }); } });
  try { game.update(.016); } finally { for (const [k, x] of keep) g[k] = x; }
  if (hit.has('use')) did.push('left E for later');
  return did.join(', ') || 'nothing';
}
const want = (c: Case, w: string, why: string) => { const got = press(c); ok(got === w, `${why}: E did "${got}", not "${w}"`); };

/** "E: grab Husk" shows from 20 m, and E did nothing: the game's step used the key up first, with no prompts up there to run. Only flying within 7 m took him. */
export const eIsLeftForGrabbingHusk = () => {
  want({ air: true }, 'left E for later', 'flying on Bring Back Husk');
};
/** Everywhere else E does what it did before, including being used up with nothing to press it on, or with a window open. */
export const eStillRunsPrompts = () => {
  want({ kyle: true }, 'talked to Kyle', 'on campus next to Kyle');
  want({}, 'nothing', 'on campus with nothing to press E on');
  want({ kyle: true, window: true }, 'nothing', 'on campus with a window open');
  want({ air: true, window: true }, 'nothing', 'flying on Bring Back Husk with a window open');
};
