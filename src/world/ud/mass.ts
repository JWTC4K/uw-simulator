/** Shape corrections for the University District: towers raised from their mapped parts, storeys the survey got wrong, buildings that are gone and a block of buildings it never had. */
import { areaOf, pts, type BData, type ChunkData, type Terrain } from '../types';
import DATA from './mass.json';

interface Tower { e: number; u: [number, number, number, string, number[]][] }
interface Extra { i: number; p: number[]; s: string; f: number; e: number; c: string; rc: string; r: number[][] | null }
const UP = DATA.u as unknown as Record<number, Tower>, ADD = DATA.add as unknown as Extra[];
/** Storeys and height of the eaves, for flat roofs. Permits of the county and the map agree on these. */
const STOREYS: Record<number, [number, number]> = { 4358: [8, 25], 4357: [7, 22], 4313: [7, 22], 2202: [1, 6.8], 124: [4, 13], 2125: [6, 19], 4550: [4, 12.5], 2241: [2, 8], 54471: [3, 9.4], 54479: [4, 12], 3844: [4, 13.3], 337: [6, 19], 2180: [4, 12.6] };
/** Taken down by December 2026 and not yet replaced. */
const GONE = new Set([4444, 4562, 4567, 4493, 4496, 4565, 4408, 4553, 4424, 4472, 4545, 4385, 4470, 4556, 4486, 4442, 4386, 4456]);
const CH = 128;
export function massing(d: ChunkData, cx: number, cz: number, T: Terrain) {
  if (cx > -3 || cx < -10 || cz > 4 || cz < -13) return; d.b = (d.b ?? []).filter(b => !GONE.has(b.i));
  for (const b of d.b) {
    const h = (DATA.k as unknown as Record<number, { e: number; tp: number; f?: number; r: BData['r'] }>)[b.i]; if (h) { b.e = h.e; b.tp = h.tp; b.r = h.r; b.f = h.f ?? 3; }
    const s = STOREYS[b.i]; if (s) { b.f = s[0]; b.e = b.tp = s[1]; b.r = { t: 'f', u: [] }; if (b.s === 'house') b.s = 'panel'; }
    const t = UP[b.i]; if (t) { b.e = t.e; b.f = Math.max(1, Math.round(t.e / 4.2)); b.tp = Math.max(...t.u.map(u => u[1])); b.r = { t: 'f', u: t.u.map(([y0, y1, n, look, p]) => ({ p, y0, y1, look, n })) }; }
  }
  for (const a of ADD) {
    const q = pts(a.p), x = q.reduce((v, p) => v + p[0], 0) / q.length, z = q.reduce((v, p) => v + p[1], 0) / q.length; if (Math.floor(x / CH) !== cx || Math.floor(z / CH) !== cz) continue;
    const y = q.map(p => T.at(p[0], p[1])), g = Math.min(...y), s = areaOf(a.p) > 0 ? 1 : -1; let best: [number, number, number, number, number] | null = null, m = -1e9; // the door goes in the middle of the wall nearest a street: north to south streets are closer than the cross streets here
    q.forEach((p, i) => { const r = q[(i + 1) % q.length], l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, nx = (r[1] - p[1]) / l * s, nz = -(r[0] - p[0]) / l * s, k = l * (Math.abs(nx) > .7 ? 1.6 : 1); if (k > m) { m = k; best = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2, nx, nz, 1]; } });
    d.b.push({ i: a.i, p: a.p, g, gm: Math.max(...y), e: a.e, tp: a.r ? a.r[0][5] : a.e, r: a.r ? { t: 'g', r: a.r } : { t: 'f', u: [] }, s: a.s, c: a.c, rc: a.rc, f: a.f, en: best ? [best] : [] } as BData);
  }
}
