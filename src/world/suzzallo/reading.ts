/** The Reading Room: eleven bays of stone shafts, traceried windows and fan ribs under a painted timber ceiling, with an apse at each end. */
import { RR, RZ, F3, SH } from './plan';
import { Board, pointed, rect, foil, add, lancets, surround, wainscot, prism, bulge, pair, WINDOW, STONE, DARKST, DOAK, BRONZE, GOLD, type P2, type V3, type Work } from './parts';
import { unit, type Mesh } from './mesh';

const { P, N, half, wall, glass, sill, spring, rise, hw, imp, beam, beamY, top } = RR, E = P / 2, TAU = .95, NT = 9;
/** Rib from a springer to a target: upright at the foot, leaning over at the top. */
const rib = (s: V3, t: V3, n = NT): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const a = TAU * i / n, h = (1 - Math.cos(a)) / (1 - Math.cos(TAU)), v = Math.sin(a) / Math.sin(TAU); return [s[0] + (t[0] - s[0]) * h, s[1] + (t[1] - s[1]) * v, s[2] + (t[2] - s[2]) * h]; });
/** Underside of the timber ceiling between the two stone beams. */
const ceil = (x: number) => { const a = Math.abs(x); return top - .2 * a - (top - beamY - beam * .2) / (beam * beam) * a * a; };
const RIB: P2[] = [[0, -.075], [.07, -.07], [.1, -.035], [.17, -.03], [.19, 0], [.17, .03], [.1, .035], [.07, .07], [0, .075]];
const ribbed = (g: Mesh, path: V3[], prof: P2[], down: V3) => { const t = unit(add(path[path.length - 1], path[0], -1)), n = unit([t[2], 0, -t[0]]), m = Math.min(path.length - 2, path.length >> 1) || (path.length > 2 ? 1 : 0), d = unit(add(path[m + 1], path[Math.max(0, m - 1)], -1)), b: V3 = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], s = b[0] * down[0] + b[1] * down[1] + b[2] * down[2] > 0 ? 1 : -1; g.sweep(path, prof, n, s); };

/** Clustered shaft that stands between two bays, on the west side, centred on z = 0; f is where it meets the wall. */
function shaft(g: Mesh, f = -wall, lo = 0) {
  const h = -half, o: P2[] = [[f, -.66], [f + .26, -.66], ...bulge([f + .28, -.62], [f + .28 + .02, -.4], 5), [h - .2, -.38], [h - .2, -.22], ...bulge([h - .16, -.2], [h - .16, .2], 8), [h - .2, .22], [h - .2, .38], ...bulge([f + .3, .4], [f + .28, .62], 5), [f + .26, .66], [f, .66]];
  g.ink('ashlar', STONE, .85); prism(g, o, [[0, lo], [0, imp]]); g.ink('stone', DARKST, .8); if (!lo) prism(g, o, [[.1, 0], [.1, .3], [.05, .38], [.07, .46], [.03, .52], [0, .56]]); g.ink('stone', STONE, .8); prism(g, o, [[0, sill - .22], [.05, sill - .18], [.07, sill - .1], [.04, sill - .04], [0, sill]]); prism(g, o, [[0, imp - .5], [.03, imp - .46], [0, imp - .42], [.01, imp - .3], [.09, imp - .1], [.09, imp], [0, imp + .03]]);
}
/** One side of one bay seen from the middle of the room, as if on the west. low says what stands below the window. */
function side(w: Work, k: number, east: boolean, low: 'case' | 'door' | 'niche') {
  const { g } = w, B = new Board([-wall, 0, 0], [0, 0, -1]), S = (e: number, q: number): V3 => [-half + (half - wall) * q, imp, e * (E - .22 * q)], ridge = 13.1;
  const lun = [...rib([-wall, imp, E - .22], [-wall, ridge, 0]), ...rib([-wall, imp, -(E - .22)], [-wall, ridge, 0]).reverse().slice(1)].map((p): P2 => [-p[2], p[1]]), hole = pointed(0, hw, sill, spring, rise, 9);
  const door = pointed(0, 1.02, 0, 2.4, 1.0, 7), nic = pointed(0, .62, 0, 2.05, .62, 6), H: P2[][] = [hole]; if (low !== 'case') H.push(low === 'door' ? door : nic);
  g.ink('ashlar', STONE, .86); g.face(B, [[-E, 0], [-E, imp], ...lun, [E, imp], [E, 0]], H); lancets(w, B, sill, spring, hw, rise, wall - glass, k * 2 + (east ? 9 : 0), true, STONE, east ? .3 : 1); g.ink('stone', STONE, .82); g.sweep(hole.map(q => B.at(...q)), WINDOW, B.n);
  g.sweep([B.at(-hw - .3, sill, 0), B.at(hw + .3, sill, 0)], [[0, -.34], [.05, -.3], [.12, -.2], [.16, -.1], [.16, -.03], [-.12, .1]], [0, 1, 0], -1);
  for (const e of [-1, 1]) { // slender shafts beside the window
    g.ink('stone', STONE, .8); g.lathe(B.at(e * (hw + .42), sill, .07), [[.13, 0], [.13, .18], [.09, .26], [.085, .3], [.085, spring - sill - .4], [.12, spring - sill - .34], [.085, spring - sill - .28], [.13, spring - sill - .06], [.13, spring - sill]], 8);
  }
  if (low === 'door') { surround(g, B, door); g.ink('frieze', STONE, .85); for (const e of [-1, 1]) g.quad(B.at(e * .3, 3.36, .012), B.at(e * 1.36, 3.36, .012), B.at(e * 1.36, 2.72, .012), B.at(e * .92, 2.95, .012), B.n, [0, 0, 1, 0, 1, .8, .4, .5]); }
  if (low === 'niche') { surround(g, B, nic, STONE, .7); g.ink('stone', DARKST, .85); g.reveal(B, nic, -.3, 0); g.ink('stud', '#6b7683', .5); g.face(B, nic, [], -.3, false, (a, b) => [a / 1.24 + .5, b / 2.7]); }
  // fans of ribs that carry the ceiling
  for (const e of [-1, 1]) {
    const T: V3[] = [[-beam, beamY, e * E], [-beam, beamY, e * E * .5], [-beam, beamY, 0], [-(beam + wall) / 2 - .25, (beamY + ridge) / 2 + .55, 0], [-wall, ridge, 0]], R = T.map((t, i) => rib(S(e, i / 4), t)), rows: V3[][] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < (i === 3 ? 5 : 4); j++) { const f = j / 4; rows.push(rib(S(e, (i + f) / 4), [0, 1, 2].map(q => T[i][q] + (T[i + 1][q] - T[i][q]) * f) as V3)); }
    g.ink('web', '#ffffff', .9); g.sheet(rows, [1, -1, -e * .4], (i, j) => [i / 4, j / NT * 2.2]); g.ink('stone', STONE, .82); for (let i = 1; i < 4; i++) ribbed(g, R[i], RIB, [1, -.6, 0]);
  }
  g.ink('stone', STONE, .82); ribbed(g, [[-beam, beamY + .02, 0], [-(beam + wall) / 2 - .25, (beamY + ridge) / 2 + .56, 0], [-wall, ridge, 0]], RIB, [0, -1, 0]); g.ink('metal', GOLD, .35, .8); g.lathe([-(beam + wall) / 2 - .25, (beamY + ridge) / 2 + .26, 0], [[0, 0], [.1, .02], [.16, .08], [.13, .16], [.05, .2]], 8, 0, Math.PI * 2, true);
  // pierced stone beam
  const Q = new Board([-beam - .16, beamY - .2, 0], [0, 0, -1], unit([.5, .87, 0])), tri: P2[][] = []; for (let i = 0; i < 14; i++) { const a = -E + .3 + (i + .5) * (P - .6) / 14, f = i % 2 ? 1 : -1; tri.push([[a - f * .16, f > 0 ? .2 : .56], [a, f > 0 ? .54 : .22], [a + f * .16, f > 0 ? .2 : .56]]); } g.ink('stone', STONE, .82); g.plate(Q, rect(-E, 0, E, .76), tri, -.12, .06, .02, false); g.ink('stone', '#4a3b28', .95); g.face(Q, rect(-E, .1, E, .66), [], -.11); g.ink('stone', STONE, .82); for (const b of [0, .76]) g.sweep([Q.at(-E, b, .06), Q.at(E, b, .06)], [[-.07, 0], [-.05, .06], [.05, .06], [.07, 0]], Q.n);
  for (let i = 0; i < 22; i++) { const q = Q.at(-E + (i + .5) * P / 22, -.03, .05); g.slab(q[0], q[1] - .09, q[2], .07, .09, .12, .015); }
}
/** Timber ceiling of one bay with painted panels and gilded bosses. */
function timber(w: Work) {
  const { g } = w, nx = 10, nz = 4, X = (i: number) => -beam + .12 + i * (beam * 2 - .24) / nx, Z = (j: number) => -E + .32 + j * (P - .64) / nz, up = .2, at = (i: number, j: number, h = up): V3 => [X(i), ceil(X(i)) + h, Z(j)];
  g.ink('coffer', '#ffffff', .8); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const m = (w.rnd() * 16) | 0, u = (m & 3) / 4, v = (m >> 2) / 4, a = .012; g.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [0, -1, 0], [u + a, v + a, u + .25 - a, v + a, u + .25 - a, v + .25 - a, u + a, v + .25 - a]); }
  g.ink('oak', DOAK, .55); const J: P2[] = [[0, -.1], [.09, -.1], [.11, -.06], [.2, -.05], [.23, 0], [.2, .05], [.11, .06], [.09, .1], [0, .1]]; for (let j = 0; j <= nz; j++) ribbed(g, Array.from({ length: nx + 1 }, (_, i) => at(i, j)), J, [0, -1, 0]); for (let i = 0; i <= nx; i++) ribbed(g, [at(i, 0, up + .02), at(i, nz, up + .02)], J, [0, -1, 0]);
  g.ink('metal', GOLD, .35, .75); for (let i = 1; i < nx; i++) for (const j of [0, 2, 4]) { if ((i + j / 2) % 2) continue; const c = at(i, j, -.06); g.lathe(c, [[0, -.06], [.05, -.055], [.09, -.02], [.07, .03], [.03, .06]], 7); for (let q = 0; q < 8; q++) { const a = q / 8 * 6.2832, r = q % 2 ? .22 : .17, s: V3 = [c[0] + Math.cos(a) * r, c[1] + .02, c[2] + Math.sin(a) * r], b = .28; g.tri([c[0] + Math.cos(a - b) * .1, c[1] + .03, c[2] + Math.sin(a - b) * .1], s, [c[0] + Math.cos(a) * .11, c[1] - .05, c[2] + Math.sin(a) * .11], [0, -1, 0]); g.tri([c[0] + Math.cos(a + b) * .1, c[1] + .03, c[2] + Math.sin(a + b) * .1], s, [c[0] + Math.cos(a) * .11, c[1] - .05, c[2] + Math.sin(a) * .11], [0, -1, 0]); } }
}
/** Stone arch across the room between two bays. */
const span = (): V3[] => { const l = rib([-half + .02, imp, 0], [-beam, beamY, 0], 10), c: V3[] = []; for (let i = 1; i < 16; i++) { const x = -beam + i * beam / 8; c.push([x, ceil(x), 0]); } return [...l, ...c, ...l.slice().reverse().map((p): V3 => [-p[0], p[1], 0])]; };
const ARCH: P2[] = [[-.24, -.32], [.06, -.32], [.12, -.28], [.12, -.2], [.24, -.17], [.3, -.1], [.38, -.08], [.42, 0], [.38, .08], [.3, .1], [.24, .17], [.12, .2], [.12, .28], [.06, .32], [-.24, .32]];

/** End wall with its great arch, and the apse behind it. Built at the north end; the south end is the same turned round. */
function apse(w: Work, n: number) {
  const { g } = w, B = new Board([0, 0, 0], [1, 0, 0]), sp = span().map((p): P2 => [p[0], p[1] + .2]), hoop = [...rib([-RR.apse[3][0], imp, 0], [0, 15.4, 0], 12), ...rib([RR.apse[3][0], imp, 0], [0, 15.4, 0], 12).reverse().slice(1)].map((p): P2 => [p[0], p[1]]), arch: P2[] = [[-4.75, 0], ...hoop, [4.75, 0]];
  g.ink('ashlar', STONE, .86); const o: P2[] = [[-wall, 0], [-wall, imp], ...sp, [wall, imp], [wall, 0]]; const small = [-6.4, 6.4].map(a => pointed(a, .42, 0, 1.95, .5, 5)); g.face(B, o, [arch, ...small]); g.ink('stone', STONE, .82); g.sweep(arch.map(q => B.at(...q)), [[.5, 0], [.5, .1], [.4, .16], [.32, .08], [.22, .08], [.16, .15], [.06, .13], [0, 0], [-.05, -.1], [-.05, -.3]], B.n);
  for (const [i, s] of small.entries()) { surround(g, B, s, STONE, .5); g.ink('oak', DOAK, .5); g.face(B, s, [], -.12, false, (a, b) => [b, a]); g.ink('metal', '#a88a4c', .3, .9); g.lathe(B.at((i ? 6.4 : -6.4) + .3, 1, -.1), [[0, -.03], [.03, -.02], [.03, .02], [0, .03]], 8); }
  const A = RR.apse, h0 = imp + .02, pts = A.map(([x, z]): P2 => [x, -z - .3]); for (let i = 0; i < 3; i++) {
    const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), F = new Board([(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L]), one = i !== 1, W = one ? .82 : 1.5, y0 = 4.1, ys = one ? 8.7 : 8.2, r = one ? 1.7 : 2.5, hole = pointed(0, W, y0, ys, r, 8); const ap = 12.6, lu = [...rib([-L / 2, imp, 0], [0, ap, 0]), ...rib([L / 2, imp, 0], [0, ap, 0]).reverse().slice(1)].map((p): P2 => [p[0], p[1]]);
    g.ink('ashlar', STONE, .86); g.face(F, [[-L / 2, 0], ...lu, [L / 2, 0]], [hole]); lancets(w, F, y0, ys, W, r, -.36, n * 3 + i, !one); g.ink('stone', STONE, .82); g.sweep(hole.map(q => F.at(...q)), WINDOW, F.n); g.sweep([F.at(-L / 2, 3.75), F.at(L / 2, 3.75)], [[0, -.12], [.08, -.06], [.1, .02], [0, .1]], [0, 1, 0], -1); wainscot(g, F, -L / 2 + .1, L / 2 - .1, 1.35);
    // blue vault over this side of the apse, folded up to the lunette
    const T: V3 = [0, 15.3, -.3], c = (q: number): V3 => { const j = q * (lu.length - 1), k = Math.min(lu.length - 2, j | 0), f = j - k, t = [lu[k][0] + (lu[k + 1][0] - lu[k][0]) * f, lu[k][1] + (lu[k + 1][1] - lu[k][1]) * f]; return F.at(t[0], t[1]); }, rows = Array.from({ length: 13 }, (_, i2) => Array.from({ length: 7 }, (_, j): V3 => { const s = c(i2 / 12), t = j / 6; return [s[0] + (T[0] - s[0]) * t, s[1] + (T[1] - s[1]) * Math.sin(t * Math.PI / 2) ** .9, s[2] + (T[2] - s[2]) * t]; })); g.ink('plaster', '#2c3f5c', .9); g.sheet(rows, p => [-p[0], -1, .5]); g.ink('stone', STONE, .82); for (const j of i === 2 ? [0, 6, 12] : [0, 6]) ribbed(g, rows[j], RIB, [0, -1, .3]);
    if (i) { g.ink('stone', STONE, .8); g.lathe([a[0], 0, a[1]], [[.24, 0], [.24, .4], [.17, .5], [.15, .56], [.15, imp - .35], [.2, imp - .28], [.16, imp - .22], [.24, imp - .04], [.24, imp + .05]], 10); }
  }
  void h0; g.ink('stone', DARKST, .85); g.reveal(B, arch, -.32, -.29, false);
  // globe on its cord
  g.ink('globe', '#ffffff', .45); g.lathe([0, 4.4, -2.6], Array.from({ length: 13 }, (_, i): P2 => { const a = -Math.PI / 2 + i / 12 * Math.PI; return [Math.cos(a) * .55 + 1e-5, Math.sin(a) * .55]; }), 24); g.ink('metal', BRONZE, .4, .8); g.lathe([0, 4.4, -2.6], [[.58, -.04], [.62, -.04], [.62, .04], [.58, .04]], 24); g.rod([0, 4.95, -2.6], [0, 14.6, -2.6], .012, 4); g.lathe([0, 4.95, -2.6], [[.06, 0], [.08, .05], [.03, .12], [0, .16]], 8);
}

export function reading(w: Work) {
  const { g, hit } = w, y = F3, cx = RR.cx; const at = (k: number) => (k - (N - 1) / 2) * P;
  for (let k = 0; k < N; k++) {
    w.move(cx, y, at(k), 0, () => { side(w, k, false, 'case'); timber(w); }); w.move(cx, y, at(k), Math.PI, () => side(w, k, true, k === 4 || k === 6 ? 'door' : k === 5 ? 'niche' : 'case')); w.copy('case' + k % 3, cx - wall, y, at(k), 0); if (Math.abs(k - 5) > 1) w.copy('case' + (k + 1) % 3, cx + wall, y, at(k), Math.PI);
    for (const e of [-1, 1]) w.copy('lantern', cx + e * 4.35, y + 8.3, at(k));
  }
  for (let k = 0; k <= N; k++) w.move(cx, y, (k - N / 2) * P, 0, () => { shaft(g); g.move(0, 0, 0, Math.PI, () => shaft(g)); g.ink('stone', STONE, .82); g.sweep(span(), ARCH, [0, 0, 1], -1); });
  w.move(cx, y, -RZ + .02, 0, () => apse(w, 0)); w.move(cx, y, RZ - .02, Math.PI, () => apse(w, 1));
  { g.ink('carpet', '#7f868b', .95); const f = new Board([cx, y, 0], [1, 0, 0], [0, 0, -1]); g.face(f, rect(-wall - .4, -RZ - .3, wall + .4, RZ + .3)); for (const e of [-1, 1]) g.face(f, RR.apse.map(([x, z]): P2 => [x, e * (RZ + z + .32)])); }
  // the passage through the wall at each door, and the leaves in it
  for (const [i, z] of [-RR.doorZ, RR.doorZ].entries()) { const D = pointed(0, 1.02, 0, 2.4, 1.0, 7), B = new Board([cx + wall, y, z], [0, 0, 1]); g.ink('stone', DARKST, .85); g.reveal(B, D, -(SH.x0 - cx - wall), 0); g.ink('stone', DARKST, .8); g.quad([cx + wall, y + .004, z - 1.02], [SH.x0, y + .004, z - 1.02], [SH.x0, y + .004, z + 1.02], [cx + wall, y + .004, z + 1.02], [0, 1, 0]); pair(w, B, 0, 0 , 2, 2.38, 'studded', 10 + i, -1.45, -.34); g.ink('oak', DOAK, .5); { const q = B.at(0, 2.38, -.34); g.slab(q[0], q[1], q[2], .1, .1, 2.04, .01); g.face(B, [[-1.02, 2.4], [1.02, 2.4], ...D.filter(p => p[1] > 2.41).sort((a, b) => b[0] - a[0])], [], -.31); } }
  // tables in two files with an aisle between, chairs drawn up to them
  for (let i = 0; i < 20; i++) { const z = (i - 9.5) * 2.86; for (const e of [-1, 1]) { const x = cx + e * 4.05; if (Math.abs(z) < 0) continue; w.copy('table', x, y, z); hit.box(x, y, z, 5.3, .78, 1.15); for (let c = 0; c < 5; c++) for (const s of [-1, 1]) { if (w.rnd() < .06) continue; const px = x + (c - 2) * 1.02, pz = z + s * (.74 + w.rnd() * .16), r = (s > 0 ? Math.PI : 0) + (w.rnd() - .5) * .24; w.copy(c === 0 || c === 4 ? 'armchair' : 'chair', px, y, pz, r); w.chairs.push({ zone: w.z, p: [px, y, pz], r }); } } }
  // collision: floor, the line of the bookcases, ends
  hit.floor(cx - 9, -RZ - 6, cx + 9.05, RZ + 6, y); const X = cx - 7.6, Y = cx + 7.6, dz = RR.doorZ; hit.wall([X, -RZ, X, RZ], y - .5, y + 20); hit.wall([Y, -RZ, Y, -dz - 1.02, SH.x0 + .1, -dz - 1.02], y - .5, y + 20); hit.wall([SH.x0 + .1, -dz + 1.02, Y, -dz + 1.02, Y, dz - 1.02, SH.x0 + .1, dz - 1.02], y - .5, y + 20); hit.wall([SH.x0 + .1, dz + 1.02, Y, dz + 1.02, Y, RZ], y - .5, y + 20);
  for (const e of [-1, 1]) hit.wall([X, e * RZ, ...RR.apse.flatMap(([x, z]) => [cx + x * .97, e * (RZ + .3 + z * .97)]), Y, e * RZ], y - .5, y + 20);
  void unit; void foil;
}
