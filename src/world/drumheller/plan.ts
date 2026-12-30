/** Measurements of Drumheller Fountain, in metres, read off the survey and photographs. Shared by the terrain, the chunk builder and the model. */
import type { ChunkData, WorldMeta } from '../types';
export const POND = { x: -161, z: 464.3 };
/** Height of the walk round the basin, and of the water. */
export const WALK = 37.24, WATER = WALK + .22;
/** Inner and outer face of the rim, the edge of the concrete apron, and the edge of the asphalt round it. */
export const IN = 30.25, OUT = 31.27, APRON = 34.9, PAVE = 37.5;
export const from = (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z);
/** How much to scale a point's offset from the pond so that a walker stays on the walk, outside the rim: 1 almost everywhere. */
export const dry = (x: number, z: number) => { const r = from(x, z); return r < OUT + .45 ? (OUT + .45) / Math.max(r, .1) : 1; };
/** The lidar measured the water, not the floor, and left bumps along the rim. Sets the basin and the walk round it to their real, level heights. Safe to run twice. */
export function dig(m: WorldMeta, d: Uint16Array) {
  const { x0, z0, w, h, cell, hmin, hs } = m, a = (y: number) => Math.round((y - hmin) / hs), R = PAVE + 1, lo = a(WALK - .55), hi = a(WALK);
  for (let j = Math.floor((POND.z - R - z0) / cell); j <= (POND.z + R - z0) / cell; j++) for (let i = Math.floor((POND.x - R - x0) / cell); i <= (POND.x + R - x0) / cell; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue; const r = from(x0 + (i + .5) * cell, z0 + (j + .5) * cell); if (r < R) d[j * w + i] = r < 28 ? lo : hi; }
}
/** True for the beds of the rose garden round the fountain. */
export const roseBed = (p: number[]) => { let n = 0, s = 0; for (let i = 0; i < p.length; i += 2) { const r = from(p[i], p[i + 1]); s = Math.max(s, r); if (r < 44) n++; } return n > 1 && s < 78; };
/** Changes to the map data round the fountain: a paved ring up to the hedges, clipped hedges, stone benches, and no wild shrubs among the roses. */
export function groom(d: ChunkData) {
  for (const r of d.r ?? []) if (r.c === 'foo' && r.p.length > 40 && r.p.every((_, i) => i % 2 || Math.abs(from(r.p[i], r.p[i + 1]) - 33.4) < 1.6)) { r.k = 'A'; r.w = 8.2; }
  for (const a of d.a ?? []) if (a.k === 'S' && roseBed(a.p)) a.sp = 'bed';
  for (const w of d.w ?? []) if (w.k === 'hedge' && from(w.p[0], w.p[1]) < 62) { w.k = 'box'; w.h = .82; }
  for (const p of d.p ?? []) if (p[0] === 'bench' && from(p[1], p[2]) < 38) { p[0] = 'stonebench'; const r = from(p[1], p[2]), k = 36.45 / r; p[1] = POND.x + (p[1] - POND.x) * k; p[2] = POND.z + (p[2] - POND.z) * k; }
}
