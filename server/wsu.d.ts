import type { Mate, MissionOp } from './mission.js';
export type V3 = [number, number, number];
export type WsuPhase = 'abduct' | 'brief' | 'drop' | 'land' | 'find' | 'carry' | 'win' | 'lose';
export type ShipKind = 'drop' | 'patrol' | 'warden' | 'chase' | 'thief';
/** held: in the beam. with: in somebody's arms. loose: falling or on the ground since at, from p. ship: the Cougs have him again. home: on the bus. */
export type HuskAt = { m: 'held' } | { m: 'with'; id: string } | { m: 'loose'; p: V3; at: number; by?: string } | { m: 'ship'; s: number; p: V3; at: number } | { m: 'home'; at: number };
export interface WsuMate extends Mate { /** Suit power. */ hp: number; /** The suit restarts until then. */ down: number; up?: boolean; hero?: boolean }
export interface WsuState { k: 'wsu'; by: string; seed: number; team: WsuMate[]; at: number; no: number; phase: WsuPhase; /** When this phase began. */ runAt: number; gone: Record<string, 1>; left: Record<string, number>; place: number; husk: HuskAt; why?: 'time' | 'ship' }
export const C: { x: number; z: number }; export const WALLS: { x: number; z: number; yaw: number }[]; export const PLACES: { n: string; x: number; y: number; z: number }[]; export const FIELD: V3; export const RALLY: V3; export const TOP: number;
export const LEN: Record<WsuPhase, number>; export const HP: number; export const CALM: number; export const DOWN: number; export const LOOSE: number; export const STEAL: number; export const SHOT: number; export const CHASE: number; export const NEED_SHIP: Record<ShipKind, number>;
export function kindOf(id: number): ShipKind; export function fallY(t: number): number; export function placeOf(seed: number): number; export function chaseIn(n: number): number;
export function shipsIn(phase: WsuPhase, t: number, husk?: HuskAt): number[]; export function shipAt(seed: number, id: number, phase: WsuPhase, t: number, husk: HuskAt | undefined, now: number, out?: number[]): V3 | null;
export class Wsu { constructor(tough: (n: number) => number); op(M: WsuState, me: WsuMate, d: MissionOp, pos: number[] | null, now: number): boolean | 'soon'; tick(M: WsuState, now: number): boolean | 'over' }
