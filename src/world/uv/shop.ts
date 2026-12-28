/** Storefronts of University Village. One Shop describes one real front; the builder cuts the openings, sets glass and doors behind them and hangs canopies, signs and lamps on it. */
import { rgb, type V3 } from '../geo';
import { type Face, type Hole, type Kit, type M, type Room, type Sign } from './kit';

/** Canopy: g steel and glass, s solid slab, a cloth awning over each window group, A one awning over all, t open trellis, p trellis on posts. */
export type Canopy = ['g', number, number, string?, number?, number?, number?] | ['s', number, number, number, M, number?, number?] | ['a' | 'A', number, number, number, string, string?, number?, number?] | ['t' | 'p', number, number, string, number?, number?];
export interface Shop {
  n: string; /** Width in metres; a run is stretched a little to fill its wall. */ w: number; /** Height of the front over the pavement. */ h: number;
  m: M; /** A second material from this height up. */ m2?: [M, number];
  /** Openings from left to right, letter and width: w window, W window to the floor, d glazed doors, D timber doors with glass, r recessed glazed entry, g glazed sectional door, b plain wall, i pier in the trim material, a arched door. */
  lay: string; sill?: number; head?: number; /** Plinth: material, height. */ base?: [M, number]; trim?: M;
  fr?: string; mu?: number; tr?: number; tm?: number; bar?: number; door?: string;
  /** Fascia boards: material, from, to, how far out, optional left and right end as a share of the width. */ band?: [M, number, number, number, number?, number?][];
  can?: Canopy[]; cor?: [M, number, number]; s?: Sign[]; blade?: [number, number, number, number, string, string, string, string, number?][];
  /** Lamps: kind, height, places as a share of the width. */ lamp?: ['g' | 'l' | 's', number, number[]][];
  /** Upper windows: from, to, how many, width of each, bars across, juliet railing. */ up?: [number, number, number, number, number?, number?][];
  /** What is behind the glass (0 clothes, 1 shelves, 2 tables, 3 furniture, 4 clinic or office, 5 cars, 6 counter, 7 papered over) and the colour of its walls. */ k?: number; in?: string;
  /** Anything only this front has. */ x?: (k: Kit, f: Face, s0: number, s1: number, y: number) => void;
}
const O = .35, R = .27;
let seed = 0;
/** Each chunk starts its own count, so a shop looks the same every time it is built. */
export const reseed = () => { seed = 0; };
export function shop(k: Kit, f: Face, s0: number, s1: number, S: Shop, roof: number) {
  if (k.log) { const q = [...S.lay.matchAll(/([a-zA-Z])([\d.]+)/g)], sum = q.reduce((a, e) => a + +e[2], 0), d: [number, number][] = []; let s = 0; for (const e of q) { const a = s; s += +e[2] * (s1 - s0) / sum; if ('dDra'.includes(e[1])) d.push([a, s]); } const c = k.p(f, s0, O, 0); k.log.push({ n: S.n, x: c[0], y: f.y, z: c[2], ux: f.ux, uz: f.uz, nx: f.nx, nz: f.nz, w: s1 - s0, d }); return; }
  const y = f.y, W = s1 - s0, top = y + S.h, near = k.near, id = ++seed % 97, trim = S.trim ?? S.m, items = [...S.lay.matchAll(/([a-zA-Z])([\d.]+)/g)].map(q => [q[1], +q[2]] as [string, number]), fix = items.reduce((a, q) => a + q[1], 0), sc = W / fix, sill = S.sill ?? .45, head = S.head ?? 3.3, fr = S.fr ?? '#23272a', dc = S.door ?? fr;
  const room: Room = { s: s0, w: W, h: Math.max(head + .5, 3.4), y, k: S.k ?? 0, i: id, c: rgb(S.in ?? '#d9d3c6') }, holes: Hole[] = [], open: [string, Hole][] = []; let s = s0;
  for (const [t, w] of items) { const a = s, b = s += w * sc; if (t === 'b' || t === 'i') continue; const h: Hole = [a, b, t === 'w' ? y + sill : y + (t === 'W' ? .12 : 0), y + head]; holes.push(h); open.push([t, h]); }
  const ups: Hole[] = []; for (const [a, b, n, w] of S.up ?? []) for (let i = 0; i < n; i++) { const c = s0 + W * (i + .5) / n; ups.push([c - w / 2, c + w / 2, y + a, y + b]); }
  const cutY = S.m2 ? y + S.m2[1] : top; k.mat(S.m[0], S.m[1]); k.wall(f, s0, s1, f.foot, Math.min(cutY, top), O, [...holes, ...ups].filter(h => h[2] < cutY - .01), R); if (S.m2) { k.mat(S.m2[0][0], S.m2[0][1]); k.wall(f, s0, s1, cutY, top, O, ups.filter(h => h[2] >= cutY - .01), R); }
  const em = S.m2 ? S.m2[0] : S.m; k.mat(em[0], em[1], .93); k.bx(f, s0, s1, f.foot, top, 0, O, 2); if (top > roof) k.g.quad(k.p(f, s1, 0, roof - .3), k.p(f, s0, 0, roof - .3), k.p(f, s0, 0, top), k.p(f, s1, 0, top), [-f.nx, 0, -f.nz], [0, 0, W, 0, W, top - roof, 0, top - roof]); k.mat('metal', '#8d9092'); k.bx(f, s0, s1, top, top + .05, -.02, O + .04, 7);
  if (top < roof) { k.mat(em[0], em[1], .96); k.pan(f, s0, s1, top, roof, 0); }
  // glass and doors
  for (const [t, h] of open) {
    if (t === 'w' || t === 'W') k.window(f, h, O - R, room, fr, S.mu ?? 1.8, S.tr ? y + S.tr : 0, S.tm ?? 0, S.bar ?? .06);
    else if (t === 'g') { k.window(f, h, O - R, room, fr, .95, 0, 0, .07); if (near) { k.mat('metal', fr); for (let q = 1; q < 5; q++) { const v = h[2] + (h[3] - h[2]) * q / 5; k.bx(f, h[0], h[1], v - .03, v + .03, O - R, O - R + .05, 13); } } }
    else if (t === 'r') { // a deep entry: side glass, soffit and doors at the back
      const d = 1.25, i = O - R - d, g = k.g; k.mat(trim[0], trim[1], .9); for (const [q, e] of [[h[0], 1], [h[1], -1]]) g.quad(k.p(f, q, i, h[2] - .3), k.p(f, q, O - R, h[2] - .3), k.p(f, q, O - R, h[3]), k.p(f, q, i, h[3]), [f.ux * e, 0, f.uz * e], [0, 0, d, 0, d, h[3] - h[2], 0, h[3] - h[2]]); g.quad(k.p(f, h[0], i, h[3]), k.p(f, h[1], i, h[3]), k.p(f, h[1], O - R, h[3]), k.p(f, h[0], O - R, h[3]), [0, -1, 0], [0, 0, h[1] - h[0], 0, h[1] - h[0], d, 0, d]);
      k.mat('concrete', '#9b978e'); g.quad(k.p(f, h[0], i, h[2] + .01), k.p(f, h[1], i, h[2] + .01), k.p(f, h[1], O, h[2] + .01), k.p(f, h[0], O, h[2] + .01), [0, 1, 0], [0, 0, h[1] - h[0], 0, h[1] - h[0], d, 0, d]); k.lit('#fff0cf', 2.4); if (near) { const c = k.p(f, (h[0] + h[1]) / 2, i + .7, h[3] - .012); g.box(c[0], c[1], c[2], .16, .013, .16, f.ux, f.uz, true); } k.door(f, h, i, room, dc, 0, S.bar ?? .06); k.col?.quad(k.p(f, h[0], i, f.foot), k.p(f, h[1], i, f.foot), k.p(f, h[1], i, h[3]), k.p(f, h[0], i, h[3])); for (const q of [h[0], h[1]]) k.col?.quad(k.p(f, q, i, f.foot), k.p(f, q, O, f.foot), k.p(f, q, O, h[3]), k.p(f, q, i, h[3]));
    } else k.door(f, h, O - R, room, dc, t === 'D' ? 2 : 0, S.bar ?? .06);
    if (t !== 'r') k.col?.quad(k.p(f, h[0], O - R + .06, f.foot), k.p(f, h[1], O - R + .06, f.foot), k.p(f, h[1], O - R + .06, top), k.p(f, h[0], O - R + .06, top));
    if (near && t === 'w' && sill > .2) { k.mat(trim[0], trim[1], 1.04); k.bx(f, h[0] - .04, h[1] + .04, h[2] - .07, h[2], O, O + .07); }
  }
  for (const h of ups) { const j = h; k.window(f, j, O - R, { ...room, y: y + 4.4, h: 3.2, k: room.k === 2 ? 2 : 4 }, fr, 1.1, h[2] + (h[3] - h[2]) * .72, 0, .055); if (near) { k.mat(trim[0], trim[1], 1.03); k.bx(f, h[0] - .1, h[1] + .1, h[2] - .1, h[2], O, O + .09); } }
  S.up?.forEach(([a, , n, w, , jul]) => { if (jul && near) for (let i = 0; i < n; i++) { const c = s0 + W * (i + .5) / n; k.rail(k.p(f, c - w / 2 - .1, O + .3, y + a), k.p(f, c + w / 2 + .1, O + .3, y + a), 0, '#1d2022', 1); } });
  // solid parts of the wall: piers and plinth
  { let q = s0, from = s0; const solid: [number, number][] = []; for (const [t, w] of items) { const a = q, b = q += w * sc; if (t === 'i') { k.mat(trim[0], trim[1]); const hi = S.band?.[0] ? y + S.band[0][1] : y + head + .35; k.bx(f, a, b, f.foot, hi, O, O + .11, 7); if (near) { k.bx(f, a - .05, b + .05, f.foot, y + .28, O, O + .17, 7); k.bx(f, a - .05, b + .05, hi - .2, hi, O, O + .17); } } if (t !== 'b' && t !== 'i' && !(t === 'w' && sill > .2)) { if (a > from + .02) solid.push([from, a]); from = b; } } if (s1 > from + .02) solid.push([from, s1]);
    if (S.base) { k.mat(S.base[0][0], S.base[0][1]); for (const [a, b] of solid) k.bx(f, a, b, f.foot, y + Math.min(S.base[1], sill > .2 ? Math.max(sill - .07, .1) : 9), O, O + .045, 7); }
    if (k.col) { let c = s0; for (const h of holes) { if (h[0] > c) k.col.quad(k.p(f, c, O, f.foot), k.p(f, h[0], O, f.foot), k.p(f, h[0], O, top), k.p(f, c, O, top)); k.col.quad(k.p(f, h[0], O, h[3]), k.p(f, h[1], O, h[3]), k.p(f, h[1], O, top), k.p(f, h[0], O, top)); c = h[1]; } if (s1 > c) k.col.quad(k.p(f, c, O, f.foot), k.p(f, s1, O, f.foot), k.p(f, s1, O, top), k.p(f, c, O, top)); } }
  for (const [m, a, b, d, l = 0, r = 1] of S.band ?? []) { k.mat(m[0], m[1]); k.bx(f, s0 + W * l, s0 + W * r, y + a, y + b, O, O + d); if (near && b - a > .4) { k.mat(m[0], m[1], 1.2); k.bx(f, s0 + W * l, s0 + W * r, y + b - .05, y + b + .02, O, O + d + .04); } }
  if (S.cor) k.cornice(f, s0, s1, top - S.cor[1], S.cor[1] + .06, S.cor[2], S.cor[0], O, O + .02);
  let out = 0; for (const b of S.band ?? []) out = Math.max(out, b[3]);
  for (const c of S.can ?? []) {
    if (c[0] === 'g') k.glassCanopy(f, s0 + W * (c[4] ?? .02), s0 + W * (c[5] ?? .98), y + c[1], c[2], c[3] ?? '#26292b', O, c[6] ?? .22);
    else if (c[0] === 's') k.slab(f, s0 + W * (c[5] ?? 0), s0 + W * (c[6] ?? 1), y + c[1], c[2], c[3], c[4], O);
    else if (c[0] === 'A') k.awning(f, s0 + W * (c[6] ?? .02), s0 + W * (c[7] ?? .98), y + c[1], y + c[2], c[3], c[4], c[5], O + .01);
    else if (c[0] === 'a') { let g: Hole | null = null; const put = () => { if (g) k.awning(f, g[0] - .12, g[1] + .12, y + (c[1] as number), y + (c[2] as number), c[3] as number, c[4] as string, c[5] as string | undefined, O + .01); }; for (const [, h] of open) { if (g && h[0] - g[1] < .16) g = [g[0], h[1], 0, 0]; else { put(); g = h; } } put(); }
    else k.trellis(f, s0 + W * ((c[4] as number) ?? 0), s0 + W * ((c[5] as number) ?? 1), y + (c[1] as number), c[2] as number, c[3] as string, O, .5, c[0] === 'p');
  }
  for (const q of S.s ?? []) { let at = O + .02; for (const b of S.band ?? []) if (q.y >= b[1] - .05 && q.y < b[2] && q.at >= (b[4] ?? 0) && q.at <= (b[5] ?? 1)) at = O + b[3] + .015; k.sign(f, q, at, s0, s1); }
  for (const b of S.blade ?? []) k.blade({ ...f, x: f.x + f.nx * (O - .1), z: f.z + f.nz * (O - .1) }, s0 + W * b[0], y + b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8]);
  if (near) for (const [t, h, at] of S.lamp ?? []) for (const q of at) { const p = s0 + W * q; if (t === 'g') k.gooseneck(f, p, y + h, undefined, O + out); else if (t === 'l') k.lantern(f, p, y + h, 1.15, undefined, O); else k.sconce(f, p, y + h, undefined, O); }
  S.x?.(k, f, s0, s1, y); void ({} as V3);
}

export interface Edge { /** The shops from left to right as seen from outside, or none for a plain wall. */ f?: Shop[]; /** Floor of this side when it is not the pavement. */ y?: number; /** On a sloping street: every shop has its own floor at its own pavement, and is made taller by what it lies below this height, so the parapets stay level; 0 takes the highest pavement along the side. */ step?: number; /** Leave the wall out. */ no?: 1 }
/** A building: outline from its south-west corner towards the east, so every wall faces out, one entry per side, and a flat roof with its plant. */
export interface Block { id: number; p: number[]; roof: number; /** Plain walls. */ m: M; e: Record<number, Edge>; /** Roof plant and hatches: x, z, w, d, h. */ hv?: number[][]; rc?: string; par?: number }
export function block(k: Kit, B: Block) {
  const n = B.p.length / 2, P = (i: number) => [B.p[(i % n + n) % n * 2], B.p[(i % n + n) % n * 2 + 1]] as const, dir = (i: number) => { const [a, b] = P(i), [c, d] = P(i + 1), l = Math.hypot(c - a, d - b); return [(c - a) / l, (d - b) / l, l] as const; };
  const ext = (i: number) => { const a = dir(i - 1), b = dir(i), cr = a[0] * b[1] - a[1] * b[0], t = Math.atan2(-cr, a[0] * b[0] + a[1] * b[1]); return Math.abs(t) > 2.6 ? 0 : O * Math.tan(t / 2); }; // how far a wall runs past its corner so that both outer faces meet
  let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P(i)[0] / n; cz += P(i)[1] / n; } const par = B.par ?? .55, top = B.roof + par;
  for (let i = 0; i < n; i++) {
    const E = B.e[i] ?? {}; if (E.no) continue; const [ax, az] = P(i), [bx, bz] = P(i + 1), [ux, uz, l] = dir(i), e0 = ext(i), e1 = ext(i + 1); if (l < .1) continue; const f = k.face(ax - ux * e0, az - uz * e0, bx + ux * e1, bz + uz * e1, E.y);
    const S = E.f ?? [{ n: '', w: f.L, h: top - f.y, m: B.m, lay: 'b1', base: [['concrete', '#8b8880'], .5] as [M, number] }], sum = S.reduce((a, q) => a + q.w, 0); let s = 0;
    for (const q of S) { const w = q.w / sum * f.L, m = k.p(f, s + w / 2, 0, 0); if (k.own(m[0], m[2])) { const a = k.p(f, s, 0, 0), b = k.p(f, s + w, 0, 0), g = E.step !== undefined ? k.face(a[0], a[2], b[0], b[2]) : f; shop(k, { ...f, y: g.y, foot: g.foot }, s, s + w, q.h > 90 ? { ...q, h: top - g.y } : E.step !== undefined ? { ...q, h: q.h + (E.step || f.y) - g.y } : q, top); } s += w; }
  }
  if (k.own(cx, cz)) roof(k, B.p, B.roof, B.rc, B.hv);
}
/** Pale membrane roof with its plant. */
export function roof(k: Kit, p: number[], y: number, c = '#d8d6cf', hv: number[][] = []) {
  k.mat('concrete', c); k.g.flat(p, undefined, y); k.col?.flat(p, undefined, y); for (const [x, z, w, d, h] of hv) { k.mat('metal', '#b9bcbc'); k.g.box(x, y, z, w, h, d); k.col?.box(x, y, z, w, h, d); if (k.near) { k.mat('metal', '#6d7274'); k.g.box(x, y + h, z, w * .7, .18, d * .7); k.mat('metal', '#8f9495'); k.g.box(x + w * .5 + .4, y, z, .8, h * .55, d * .5); } }
}
