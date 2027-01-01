/** at: when the rain began. hit: when the lightning comes. who: the people it is after. */
export interface StormState { at: number; hit: number; end: number; who: string[] }
export const CHECK_MS: number; export const ODDS: number; export const FIRST_MS: number; export const LAST_MS: number; export const AFTER_MS: number; export const SHARE: number; export const RETRY_MS: number; export const MAX_MS: number;
export function struckOf(n: number): number;
export class Skies { constructor(rnd?: () => number); s: StormState | null; begin(now: number): boolean; hit(id: string): boolean; tick(now: number, ids: string[]): boolean }
