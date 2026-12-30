/** Turns the lines of fronts.ts into real fronts, with the kit made for University Village: openings, glass with a room behind it, doors, fascia boards, solid letters, awnings, canopies and hanging signs. */
import { hash, inPoly, pts, type BData } from '../types';
import type { Kit, M, Mat, Sign } from '../uv/kit';
import { L, wide } from '../uv/kit';
import { shop, type Canopy, type Shop } from '../uv/shop';
import { FRONTS } from './fronts';

export type Dir = 'E' | 'W' | 'N' | 'S';
interface Unit { n: string; w: number; m: M; board?: string; fg: string; font: string; o: Record<string, string> }
const MAT: Record<string, Mat> = { b: 'brick', o: 'brickold', s: 'stucco', k: 'stone', c: 'concrete', w: 'siding', l: 'planks', m: 'metal', r: 'rib', p: 'panel', x: 'plaster', t: 'shingle' };
const NORM: Record<Dir, [number, number]> = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
export const FRONT = new Map<number, Partial<Record<Dir, Unit[]>>>();
{
  let list: Unit[] = []; for (const line of FRONTS.split('\n')) {
    if (!line || line[0] === '#') continue; if (line[0] === '>') { const [, id, side] = line.split(' ') as [string, string, Dir]; const r = FRONT.get(+id) ?? {}; FRONT.set(+id, r); r[side] = list = []; continue; }
    const [n, w, wall, board, fg, font, opt = ''] = line.split(';'), o: Record<string, string> = {}; for (const q of opt.split(',')) { if (!q) continue; const m = /^([a-z]+)=(.*)$/.exec(q) ?? /^(bl)=?(.*)$/.exec(q) ?? /^([a-z]+?)(#.*|\d)?$/.exec(q); if (m) o[m[1]] = m[2] ?? ''; }
    list.push({ n, w: +w, m: [MAT[wall[0]], wall.slice(1)], board: board === '-' ? undefined : board, fg, font, o });
  }
}
export const hasAny = (i: number) => FRONT.has(i);
/** Whether this side of a building has fronts of its own. */
export const hasFront = (i: number, nx: number, nz: number) => { const a = FRONT.get(i); return !!a && (Object.keys(a) as Dir[]).some(d => NORM[d][0] * nx + NORM[d][1] * nz > .8); };

/** L-shaped rows of shops whose fronts look onto their own car park as well as the street. */
const COURT = new Set([3115]);
/** A straight piece of wall from its left end, as seen from the street. */
interface Run { x: number; z: number; ux: number; uz: number; L: number; o: number }
export function runs(b: BData, d: Dir): Run[] {
  const [nx, nz] = NORM[d], q = pts(b.p), out: Run[] = []; let far = -1e9, area = 0; q.forEach((p, i) => { const r = q[(i + 1) % q.length]; area += p[0] * r[1] - r[0] * p[1]; }); const s = area > 0 ? 1 : -1;
  q.forEach(([ax, az], i) => { const [bx, bz] = q[(i + 1) % q.length], l = Math.hypot(bx - ax, bz - az); if (l < 1.6) return; const wx = (bz - az) / l * s, wz = -(bx - ax) / l * s; if (wx * nx + wz * nz < .86) return; const ux = wz, uz = -wx, fwd = (bx - ax) * ux + (bz - az) * uz > 0, o = (ax + bx) / 2 * nx + (az + bz) / 2 * nz; far = Math.max(far, o); out.push({ x: fwd ? ax : bx, z: fwd ? az : bz, ux, uz, L: l, o }); });
  return out.filter(f => COURT.has(b.i) || f.o > far - 4.5).sort((a, e) => a.x * nz - a.z * nx - e.x * nz + e.z * nx);
}
const r1 = (v: number) => Math.round(v * 100) / 100;
/** Openings for a front w metres wide: display windows either side of a door, more of them the wider it is. */
function openings(w: number, h: number, tall: boolean, pier: string) {
  const W = tall ? 'W' : 'w', door = w > 7 && h > .45 ? 'r1.6' : w > 8.5 ? 'd2' : 'd1.05', dw = +door.slice(1), rest = w - dw - .56, side = h < .4 ? 0 : h < .72 ? 1 : 2; if (rest < 1) return `b.2${door}b.2`;
  const bank = (t: number) => { if (t < .5) return `b${r1(t)}`; const n = Math.max(1, Math.round(t / 3)), g = .24, c = (t - g * (n - 1)) / n; return Array.from({ length: n }, () => `${W}${r1(c)}`).join(`${pier}${g}`); };
  if (side === 2 && rest > 3) return `${pier}.28${bank(rest / 2 - .1)}b.1${door}b.1${bank(rest / 2 - .1)}${pier}.28`; return side ? `${pier}.28${bank(rest - .12)}b.12${door}${pier}.28` : `${pier}.28${door}b.12${bank(rest - .12)}${pier}.28`;
}
const POSTER = ['#e2b228', '#c43428', '#f0ece2', '#3c825a', '#de6e28', '#3a6fa8', '#d9487f'];
/** One front between s0 and s1 of a wall; h is its height over its own pavement. */
function design(u: Unit, w: number, h: number, seed: number): Shop {
  const o = u.o, plain = 'job' in o || 'no' in o, head = Math.min(3, h - .95), H = (n: number) => hash(seed, n), can: Canopy[] = [], s: Sign[] = [], trim: M = o.tr ? ['plaster', o.tr] : [u.m[0], u.m[1]], t = o.t ?? (u.board || u.fg !== '-' ? u.n : '');
  if (plain) return { n: u.n, w, h, m: u.m, lay: 'no' in o && w > 4 && H(3) < .5 ? `b${r1(w / 2 - .5)}D1b${r1(w / 2 - .5)}` : 'b1', head: 2.3, fr: '#4b4e50', k: 7 };
  const cloth = 'aw' in o ? o.aw.split('/') : null, slab = 'sl' in o, glass = 'gl' in o, over = slab || glass ? .34 : 0, b0 = head + .1 + over, room = h - b0 - .1, sub = !!o.u && w > 3.4, want = o.sg ? +o.sg : w > 9 ? .5 : .42;
  if (cloth) can.push(w > 6 && H(5) < .5 ? ['a', head + .16, head - .42, 1.15, cloth[0], cloth[1]] : ['A', head + .16, head - .42, 1.15, cloth[0], cloth[1], .02, .98]);
  if (slab) can.push(['s', head + .1, 1.5, .2, ['metal', o.sl || '#2f3336'], 0, 1]); if (glass) can.push(['g', head + .1, 1.6]);
  const band: Shop['band'] = [], bh = Math.min(room, want * (sub ? 2.6 : 1.9)), y0 = b0 + Math.min(.22, Math.max(0, (room - bh) / 2));
  const lh = Math.max(.16, Math.min(want, bh / (sub ? 2.5 : 1.75))), W = t && u.fg !== '-' ? wide(t, u.font, 0) * lh : 0, full = !o.t && (H(7) < .55 || w < 5), bw = full ? w : Math.min(w, Math.max(W + 1, w * .5)), l = full ? 0 : (1 - bw / w) / 2;
  if (u.board) band.push([['metal', u.board], y0, y0 + bh, .12, l, 1 - l]);
  if (W) { const top = y0 + bh, mid = sub ? y0 + bh * .42 : y0 + (bh - lh) / 2; s.push(L(t, u.font, lh, mid, u.fg)); if (sub) s.push(L(o.u, 'w', Math.min(.17, lh * .42), y0 + bh * .14, u.fg, .5, 0, .08)); void top; }
  const blade: Shop['blade'] = []; if (o.bl) { const [bt, bg, fg] = o.bl.split('/'); const hh = bt.includes('|') ? .8 : .56; if (h - 2.55 > hh) blade.push([H(9) < .5 ? .05 : .95, 2.6, Math.max(.75, Math.min(1.5, .3 + wide(bt.split('|')[0], u.font) * .2)), hh, bg, bt, u.font, fg]); }
  const lamp: Shop['lamp'] = []; if (u.board && !slab && !glass && H(11) < .35 && h - y0 - bh > .18) lamp.push(['g', Math.min(h - .1, y0 + bh + .16), w > 6 ? [.25, .5, .75] : [.3, .7]]);
  const k = o.k !== undefined ? +o.k : 1, tall = k === 4 && H(13) < .5 || slab && H(13) < .6, neon = 'ne' in o, posters = 'p' in o || k === 1 && H(15) < .35;
  return {
    n: u.n, w, h, m: u.m, trim, lay: o.lay ?? openings(w, H(1), tall, o.tr || H(2) < .5 ? 'i' : 'b'), sill: k === 6 ? .8 : .4 + H(4) * .3, head, base: tall ? undefined : [['concrete', '#8b8880'], .34], fr: o.fr ?? ['#23272a', '#23272a', '#3a3f42', '#4a3a30', '#d9d6cc'][H(6) * 5 | 0], door: o.dr, mu: 1.3 + H(8) * .8, tr: head > 2.7 && H(10) < .6 ? head - .55 : 0, band, can, s, blade, lamp,
    cor: h > b0 + bh + .3 && H(12) < .55 ? [u.m, .16, .1] : undefined, k, in: o.in ?? ['#e6dccb', '#d9d3c6', '#c9a06a', '#e4d2b0', '#e8ebec', '#e9ecec', '#f0dcb0', '#6a665e'][k],
    x: neon || posters || k === 7 ? (q, f, s0, s1, y) => {
      if (!q.near) return; const n = Math.max(1, Math.round((s1 - s0) / 2.4)); for (let i = 0; i < n; i++) { const c = s0 + (s1 - s0) * (i + .3 + H(20 + i) * .4) / n;
        if (posters && k !== 7) { q.mat('plaster', POSTER[H(30 + i) * 7 | 0]); q.pan(f, c - .3, c + .3, y + .95, y + 1.8, .115); } // paper in the window
        if (neon && i < 2) { const col = ['#ff5a4a', '#57d8ff', '#ff6fc0', '#8dff8a'][H(40 + i) * 4 | 0]; q.lit(col, 3); const a = .3, z = y + 2.05; q.bx(f, c - a, c + a, z, z + .025, .1, .125, 1); q.bx(f, c - a, c + a, z + .3, z + .325, .1, .125, 1); q.bx(f, c - a, c - a + .025, z, z + .3, .1, .125, 1); q.bx(f, c + a - .025, c + a, z, z + .325, .1, .125, 1); q.text(f, i ? 'OPEN' : 'OPEN', 'm', .15, c, z + .085, .1, col, 0, .012, 3); } }
    } : undefined
  };
}
/** The sides of a shop that have no front of their own but face a street, car park or alley: high windows, a service door, a downpipe, a lamp and the meters. */
export function sides(k: Kit, b: BData, all: BData[]) {
  if (!FRONT.has(b.i) || b.f > 2 && b.e > 9) return; const wall = Object.values(FRONT.get(b.i)!)[0]![0].m, roofY = b.g + b.e, one = b.f <= 1 || b.e < 5.7;
  for (const d of ['N', 'S', 'E', 'W'] as Dir[]) if (!hasFront(b.i, ...NORM[d])) for (const f of runs(b, d)) {
    if (f.L < 6) continue; const open = [.15, .5, .85].every(t => { const x = f.x + f.ux * f.L * t - f.uz * 2.6, z = f.z + f.uz * f.L * t + f.ux * 2.6; return !all.some(o => o !== b && inPoly(x, z, o.p)); }); if (!open) continue;
    const c = k.face(f.x, f.z, f.x + f.ux * f.L, f.z + f.uz * f.L), h = Math.max(3.1, one ? roofY + (b.r.t === 'f' ? .82 : -.12) - c.y : 3.9), H = (n: number) => hash(b.i * 7 + d.charCodeAt(0), n), n = Math.max(1, Math.round(f.L / 5.4)), g = f.L / n, door = H(1) * n | 0; let lay = '';
    for (let i = 0; i < n; i++) lay += i === door ? `b${r1(g / 2 - .5)}D1b${r1(g / 2 - .5)}` : `b${r1((g - 2.2) / 2)}w2.2b${r1((g - 2.2) / 2)}`;
    shop(k, c, 0, f.L, { n: '', w: f.L, h, m: wall, lay, sill: 1.55, head: 2.65, fr: '#3a3f42', k: 7, base: [['concrete', '#8b8880'], .34] }, c.y + h); if (!k.near) continue;
    const px = (door + (door ? 0 : 1)) * g; k.mat('metal', '#6b6e70', .7); k.bx(c, px - .05, px + .05, c.y, c.y + h - .2, .1, .2); for (let y = 1; y < h - .4; y += 1.3) k.bx(c, px - .08, px + .08, c.y + y, c.y + y + .05, .1, .215);
    const m = (door + .5) * g + .95; if (m < f.L - .8) { k.mat('metal', '#8d9294', .7); k.bx(c, m, m + .34, c.y + 1.1, c.y + 1.7, .1, .27); k.bx(c, m + .42, m + .62, c.y + 1.25, c.y + 1.6, .1, .24); k.bx(c, m + .14, m + .19, c.y, c.y + 1.1, .1, .15); }
    k.mat('metal', '#23272a', .7); k.bx(c, (door + .5) * g - .14, (door + .5) * g + .14, c.y + 2.75, c.y + 2.95, .1, .28); k.lit('#ffe2b0', 1.4); k.bx(c, (door + .5) * g - .1, (door + .5) * g + .1, c.y + 2.72, c.y + 2.75, .12, .26);
  }
}
/** Whether a wall of a building, given by its middle, carries shop fronts, which bring their own doors. */
export function fronted(b: BData, x: number, z: number) { const a = FRONT.get(b.i); return !!a && (Object.keys(a) as Dir[]).some(d => runs(b, d).some(f => Math.hypot(f.x + f.ux * f.L / 2 - x, f.z + f.uz * f.L / 2 - z) < .5)); }
/** Every front of one building. */
export function fronts(k: Kit, b: BData) {
  const a = FRONT.get(b.i); if (!a) return; const roofY = b.g + b.e, one = b.f <= 1 || b.e < 5.7;
  for (const d of Object.keys(a) as Dir[]) {
    const F = runs(b, d), tot = F.reduce((s, f) => s + f.L, 0), list = d === 'E' || d === 'N' ? a[d]!.slice().reverse() : a[d]!, W = list.reduce((s, u) => s + u.w, 0); if (!tot) continue; let fi = 0, at = 0, hi = -99;
    for (const f of F) for (let i = 0; i <= 8; i++) hi = Math.max(hi, k.T.at(f.x + f.ux * f.L * i / 8 - f.uz * 1.1, f.z + f.uz * f.L * i / 8 + f.ux * 1.1)); const line = one ? roofY + (b.r.t === 'f' ? .82 : -.12) : Math.min(hi + 4.15, roofY - 1.6);
    list.forEach((u, j) => {
      let w = u.w / W * tot, named = false; while (w > .06 && fi < F.length) {
        const f = F[fi]; let t = Math.min(w, f.L - at); if (f.L - at - t < 1.2) t = f.L - at; const big = t >= 2.2 || t > w - .1;
        if (t > .9 && !('off' in u.o)) { const x = f.x + f.ux * at, z = f.z + f.uz * at, c = k.face(x, z, x + f.ux * t, z + f.uz * t), h = Math.max(3.1, line - c.y), v = named || !big ? { ...u, board: undefined, fg: '-', o: { ...u.o, bl: '', u: '', lay: t < 2.2 ? 'b1' : `b.3w${r1(t - .6)}b.3` } } : u; if ('job' in u.o) { k.mat(u.m[0], u.m[1], .8); k.bx(c, 0, t, c.foot, c.y + 4.05, 0, .1); } /* src/game/front builds that shop in full */ else shop(k, c, 0, t, design(v, t, h, b.i * 31 + j * 7), c.y + h); if (big) named = true; }
        at += t; w -= t; if (at >= f.L - .06) { at = 0; fi++; }
      }
    });
  }
}
