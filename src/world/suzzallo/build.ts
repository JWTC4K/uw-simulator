/** Puts the whole library together. Zones follow ZONES in plan.ts: west first floor, stair hall, Reading Room, then the five floors of the wing. */
import { Work } from './parts';
import { reading } from './reading';
import { hall } from './hall';
import { west } from './west';
import { wing } from './wing';
import { PROPS, leaf } from './props';
import { ZONES } from './plan';
import type { Raw } from './mesh';

export interface Built { zones: { mesh: Raw; glass: Raw }[]; props: Record<string, { near: Raw; far?: Raw; d: number; gone?: number; at: { zone: number; m: Float32Array }[] }>; leaves: { leaf: import('./parts').Leaf; key: string }[]; leaf: Record<string, Raw>; chairs: import('./parts').Chair[]; labels: string[]; hit: { v: Float32Array; i: Uint32Array } }
export function build(): Built {
  const w = new Work(ZONES.length); w.z = 0; west(w); w.z = 1; hall(w); w.z = 2; reading(w); for (let f = 0; f < 5; f++) { w.z = 3 + f; wing(w, f); }
  const props: Built['props'] = {}, key = (l: import('./parts').Leaf) => `${l.look} ${l.w.toFixed(3)} ${l.h.toFixed(2)}`, L: Record<string, Raw> = {}; for (const n in w.copies) { const p = PROPS[n]; if (!p) throw new Error('no such piece: ' + n); props[n] = { near: p.near().out(), far: p.far?.().out(), d: p.d ?? 0, at: w.copies[n].map(c => ({ zone: c.zone, m: new Float32Array(c.m) })) }; } for (const l of w.leaves) L[key(l)] ??= leaf(l.look, l.w, l.h).out();
  return { zones: w.mesh.map((m, i) => ({ mesh: m.out(), glass: w.glass[i].out() })), props, leaves: w.leaves.map(leaf => ({ leaf, key: key(leaf) })), leaf: L, chairs: w.chairs, labels: w.labels, hit: { v: new Float32Array(w.hit.v), i: new Uint32Array(w.hit.i) } };
}
