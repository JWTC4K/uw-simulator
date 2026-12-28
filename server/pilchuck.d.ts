import type { Mate, MissionOp } from './mission.js';
/** step: the place on the trail the team walks to next, an index into GOALS. signed: who wrote in the register, [id, name]. hands: who has hold of the professor. pull: how far up he is, 0 to 1. upAt: when he was safe, 0 before that. */
export interface PilchuckState { k: 'pilchuck'; by: string; seed: number; team: Mate[]; at: number; no: number; phase: 'intro' | 'hike' | 'moment' | 'catch' | 'win'; runAt: number; step: number; beatAt: number; signed: [string, string][]; hands: string[]; pull: number; upAt: number }
export const BOOTH: { x: number; z: number }; export const GOALS: { n: 'sign' | 'trees' | 'jay' | 'ledge' | 'view' | 'top'; x: number; z: number }[];
export const HIKE_IN_MS: number; export const TOP_MS: number; export const STAY_MS: number; export const MOMENT_MS: { trees: number; jay: number; ledge: number; view: number };
export const REACH_MS: number; export const PULL: number; export const TIRE: number; export const SAFE_MS: number; export const PULL_GAP_MS: number;
export class Hike { constructor(tough: (n: number) => number); static fresh(b: object, now: number): PilchuckState; op(M: PilchuckState, me: Mate, d: MissionOp, pos: number[] | null, now: number): boolean | 'soon'; tick(M: PilchuckState, now: number): boolean | 'soon' | 'over'; skip(M: PilchuckState, now: number): void }
