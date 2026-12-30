/** Drumheller Fountain as built: the granite rim, the apron, the pipe rings, the duck ramp, ducks, clipped hedges and roses. */
import { still } from '../../core/shed';
import * as THREE from 'three';
import { Geo, Col, type V3 } from '../geo';
import { Kit, KM, Pool } from '../kit';
import { PLAIN, layer } from '../spec';
import { PAVED } from '../grass';
import { Rng, hash, inPoly, type ChunkData, type Terrain } from '../types';
import { RING } from './water';
import { APRON, IN, OUT, PAVE, POND, WALK, WATER, from, roseBed } from './plan';

const at = (a: number, r: number, y: number): V3 => [POND.x + Math.cos(a) * r, y, POND.z + Math.sin(a) * r], T2 = Math.PI * 2;
/** The rim in section, from the floor of the pond over the rounded coping to the ground: radius and height over the walk. */
const RIM: [number, number][] = [[IN + .08, -.8], [IN + .08, .2], [IN, .23], [IN, .36], [IN + .04, .43], [IN + .13, .485], [IN + .27, .5], [OUT - .27, .5], [OUT - .12, .48], [OUT - .03, .42], [OUT, .34], [OUT, .22], [OUT - .07, .19], [OUT - .07, .03], [OUT + .02, -.02], [OUT + .02, -.3]];
export function rim(g: Geo, col: Col) {
  const n = 144, k = 40, nr = RIM.map((_, i) => { const a = RIM[Math.max(0, i - 1)], b = RIM[Math.min(RIM.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const sweep = (a0: number, a1: number, off: number, m: number, from = 0, to = RIM.length - 1) => {
    let v = 0; for (let j = from; j < to; j++) { const p = RIM[j], q = RIM[j + 1], h = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let i = 0; i < m; i++) { const u0 = a0 + (a1 - a0) * i / m, u1 = a0 + (a1 - a0) * (i + 1) / m, s0 = u0 * 30.8, s1 = u1 * 30.8, b = g.pos.length / 3;
      for (const [u, e, s, w] of [[u0, j, s0, v], [u1, j, s1, v], [u1, j + 1, s1, v + h], [u0, j + 1, s0, v + h]] as const) { const N = nr[e]; g.v(at(u, RIM[e][0] + N[0] * off, WALK + RIM[e][1] + N[1] * off), [Math.cos(u) * N[0], N[1], Math.sin(u) * N[0]], s, w); } g.idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } v += h; } };
  // coping stones, no two quite the same colour, with a dark joint between each pair
  for (let i = 0; i < k; i++) { const t = .95 + hash(i, 41) * .1, w = hash(i, 17) * 7; g.set(PLAIN + layer('concrete'), [205 * t, 192 * t - w * .4, 172 * t - w]); sweep(i / k * T2, (i + 1) / k * T2, 0, Math.ceil(n / k), 2, 11); }
  g.set(PLAIN + layer('concrete'), [186, 172, 152]); sweep(0, T2, 0, n, 0, 2); sweep(0, T2, 0, n, 11);
  g.set(PLAIN + layer('concrete'), [84, 77, 68]); for (let i = 0; i < k; i++) { const a = i / k * T2; sweep(a - .00025, a + .00025, .003, 1, 2, 11); }
  // concrete apron with exposed pebbles, cut by joints, and a smooth kerb band where the asphalt starts
  const Y = WALK + .022, ring = (r0: number, r1: number, y: number, m = 96) => { for (let i = 0; i < m; i++) { const a = i / m * T2, b = (i + 1) / m * T2, p = (u: number, r: number) => at(u, r, y), uv = (q: V3): [number, number] => [q[0], q[2]], [A, B, C, D] = [p(a, r0), p(b, r0), p(b, r1), p(a, r1)]; g.quad(A, B, C, D, [0, 1, 0], [...uv(A), ...uv(B), ...uv(C), ...uv(D)]); } };
  g.set(PLAIN + layer('gravelroof'), [138, 130, 116]); ring(OUT - .1, APRON, Y); g.set(PLAIN + layer('concrete'), [152, 146, 135]); ring(APRON, APRON + .42, Y + .006);
  g.set(PLAIN + layer('concrete'), [96, 90, 80]); for (let i = 0; i < 36; i++) { const a = (i + .5) / 36 * T2, w = .009, s = [-Math.sin(a), Math.cos(a)], p = (r: number, e: number): V3 => { const q = at(a, r, Y + .009); return [q[0] + s[0] * e * w, q[1], q[2] + s[1] * e * w]; }; g.quad(p(OUT, -1), p(APRON, -1), p(APRON, 1), p(OUT, 1), [0, 1, 0], [0, 0, 1, 0, 1, .02, 0, .02]); }
  // what the player stands on and bumps into
  const S: [number, number][] = [[IN, -.7], [IN, .46], [IN + .12, .5], [OUT - .12, .5], [OUT, .46], [OUT, -.1]], m = 72; for (let i = 0; i < m; i++) { const a = i / m * T2, b = (i + 1) / m * T2; for (let j = 0; j + 1 < S.length; j++) col.quad(at(a, S[j][0], WALK + S[j][1]), at(b, S[j][0], WALK + S[j][1]), at(b, S[j + 1][0], WALK + S[j + 1][1]), at(a, S[j + 1][0], WALK + S[j + 1][1])); col.quad(at(a, OUT - .1, Y), at(b, OUT - .1, Y), at(b, APRON + .42, Y), at(a, APRON + .42, Y)); }
}

/** Two rings of black pipe on short legs, joined by spokes, with a nozzle for every jet. */
function pipes(k: Kit) {
  const B = { c: '#15181a', m: .55, g: .5 }; for (const [r, t] of [[RING, .075], [RING - 1.9, .055]] as const) k.add(new THREE.TorusGeometry(r, t, 7, 72).rotateX(Math.PI / 2), { p: [0, .05, 0], ...B });
  for (let i = 0; i < 12; i++) { const a = i / 12 * T2, c = Math.cos(a), s = Math.sin(a), b = (i + .5) / 12 * T2; k.cyl(.04, .04, RING - .6, { p: [c * (RING / 2 + .3), .03, s * (RING / 2 + .3)], r: [Math.PI / 2, 0, Math.PI / 2 - a + Math.PI / 2, ], ...B }, 6); k.cyl(.035, .06, .3, { p: [c * RING, .15, s * RING], r: [s * .18, 0, -c * .18], ...B }, 8); k.cyl(.04, .055, .26, { p: [Math.cos(b) * (RING - .5), .1, Math.sin(b) * (RING - .5)], r: [Math.sin(b) * .7, 0, -Math.cos(b) * .7], ...B }, 8); k.cyl(.05, .05, .3, { p: [Math.cos(b) * RING, -.1, Math.sin(b) * RING], ...B }, 6); }
  k.lathe([[.62, -.1], [.62, .03], [.5, .08], [.3, .1], [.22, .3], [.17, .32], [.15, .1]], B, 20); for (let i = 0; i < 8; i++) { const a = i / 8 * T2; k.cyl(.035, .035, .08, { p: [Math.cos(a) * .55, .07, Math.sin(a) * .55], c: '#5b6166', m: .7, g: .4 }, 6); }
}
/** Wooden ramp over the rim for ducklings, with rails of pipe round it and a notice. Stands with +x toward the water, at height 0 of the walk. */
function ramp(k: Kit) {
  const W = { c: '#b98a4e', g: .8 }, Y = { c: '#e6a221', g: .7 }, S = { c: '#9aa1a5', m: .8, g: .4 };
  k.box(1.5, .03, .4, { p: [-.93, .3, 0], r: [0, 0, .35], ...Y }); for (let i = 0; i < 11; i++) k.box(.03, .022, .38, { p: [-1.58 + i * .13, .075 + i * .0475, 0], r: [0, 0, .35], ...W }); for (const z of [-.2, .2]) { k.box(1.3, .05, .035, { p: [.38, .56, z], ...W }); k.box(1.55, .05, .035, { p: [1.72, .4, z], r: [0, 0, -.2], ...W }); k.box(.05, .5, .04, { p: [-.28, .27, z], ...W }); }
  k.box(1.3, .02, .38, { p: [.38, .535, 0], ...W }); k.box(1.55, .02, .38, { p: [1.72, .38, 0], r: [0, 0, -.2], ...W }); for (let i = 0; i < 9; i++) k.box(.03, .02, .36, { p: [1.05 + i * .165, .53 - i * .0325, 0], r: [0, 0, -.2], c: '#8f6737', g: .85 });
  for (const [x, z] of [[-2, -1], [-2, 1], [-.35, -1], [-.35, 1]]) { k.cyl(.024, .024, .62, { p: [x, .31, z], ...S }, 8); k.sph(.036, { p: [x, .62, z], ...S }, 8); k.cyl(.055, .06, .025, { p: [x, .012, z], ...S }, 10); } for (const z of [-1, 1]) k.cyl(.022, .022, 1.65, { p: [-1.175, .62, z], r: [0, 0, Math.PI / 2], ...S }, 8); k.cyl(.022, .022, 2, { p: [-2, .62, 0], r: [Math.PI / 2, 0, 0], ...S }, 8);
  for (const e of [-1, 1]) { k.rbox(.03, 1.05, .62, .012, { p: [-2.55 + e * .17, .53, .1], r: [0, 0, e * .3], c: '#f3f1ea', g: .6 }); k.box(.034, .84, .52, { p: [-2.55 + e * .175, .52, .1], r: [0, 0, e * .3], c: '#2f2360', g: .6 }); }
}
/** A notice for the ramp: the board in front of the A-frame. */
function notice() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 400; const x = c.getContext('2d')!; x.fillStyle = '#2f2360'; x.fillRect(0, 0, 256, 400); x.fillStyle = '#fff'; x.font = '800 40px Encode Sans, Arial, sans-serif'; ['GIVE THE', 'DUCKS', 'SOME ROOM'].forEach((t, i) => x.fillText(t, 16, 52 + i * 44, 226));
  const duck = (X: number, Y: number, s: number, f: string) => { x.save(); x.translate(X, Y); x.scale(s, s); x.fillStyle = f; x.beginPath(); x.ellipse(0, 0, 40, 20, -.08, 0, 7); x.fill(); x.beginPath(); x.ellipse(36, -28, 14, 12, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(24, -4); x.quadraticCurveTo(26, -20, 26, -30); x.lineTo(44, -22); x.quadraticCurveTo(44, -8, 36, 4); x.fill(); x.beginPath(); x.moveTo(-34, -4); x.lineTo(-54, -18); x.lineTo(-30, 8); x.fill(); x.fillStyle = '#e8a020'; x.beginPath(); x.moveTo(48, -32); x.lineTo(68, -26); x.lineTo(48, -22); x.fill(); x.restore(); };
  duck(96, 236, 1.35, '#e8d9a0'); for (let i = 0; i < 5; i++) duck(42 + i * 42, 300 + (i % 2) * 7, .38, '#f0c840'); x.fillStyle = '#e8d9a0'; x.font = '600 19px Encode Sans, Arial, sans-serif'; x.fillText('Nesting season at Frosh Pond', 14, 352, 228); x.fillText('Ramp is for ducklings only', 14, 378, 228);
  const t = still(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(.5, .8).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: .6 }));
}
/** A mallard sitting on the water, bill toward +z. kind: 0 drake, 1 hen, 2 duckling. */
function mallard(kind: number) {
  const k = new Kit(), dr = kind === 0, y = kind === 2, body = dr ? '#a9a59c' : y ? '#d8b44c' : '#8a6f50', back = dr ? '#6d665c' : y ? '#6b5530' : '#5d4730', head = dr ? '#14502f' : y ? '#e2c05a' : '#7c6345', s = y ? .42 : 1;
  const sweep = (rows: [number, number, number, number][], c: string, seg = 14) => { const p: number[] = [], ix: number[] = []; rows.forEach(([z, cy, w, h], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * T2; p.push(Math.sin(a) * w * s, (cy + Math.cos(a) * h) * s, z * s); if (j && i) { const b = j * (seg + 1) + i; ix.push(b, b - 1, b - seg - 2, b, b - seg - 2, b - seg - 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); k.add(g, { c, g: .75 }); };
  sweep([[-.3, .13, .006, .004], [-.25, .115, .04, .022], [-.17, .085, .085, .06], [-.04, .07, .112, .085], [.08, .075, .108, .09], [.16, .09, .08, .078], [.205, .11, .035, .04], [.215, .115, .003, .003]], body); // hull
  sweep([[.12, .1, .058, .06], [.165, .155, .042, .042], [.18, .2, .034, .034], [.187, .232, .035, .03]], dr ? '#5a2e1e' : body, 12); if (dr) k.add(new THREE.TorusGeometry(.0375 * s, .006 * s, 6, 16).rotateX(Math.PI / 2 + .1), { p: [0, .212 * s, .183 * s], c: '#f2f0e8', g: .7 });
  sweep([[.135, .255, .004, .004], [.15, .258, .03, .03], [.185, .262, .043, .042], [.222, .258, .038, .036], [.248, .25, .022, .022], [.256, .248, .004, .004]], head, 14); sweep([[.24, .247, .017, .013], [.27, .238, .017, .008], [.305, .233, .021, .005], [.32, .232, .004, .003]], dr ? '#c9b23c' : '#b5722c', 10);
  for (const e of [-1, 1]) { k.sph(.0065 * s, { p: [e * .036 * s, .27 * s, .213 * s], c: '#0b0b0b', g: .15 }, 6); if (!y) { for (let i = 0; i < 6; i++) k.rbox(.03, .012, .2 - i * .014, .005, { p: [e * (.072 + .006 * i), .128 - i * .013, -.075 + i * .012], r: [.09, e * -.1, e * -.75], c: i % 2 ? back : body, g: .85 }); k.box(.008, .022, .062, { p: [e * .112, .098, -.055], r: [.1, 0, e * -.3], c: '#2c3f98', g: .4 }); } }
  if (dr) for (const e of [-1, 1]) k.tor(.02, .006, { p: [e * .012, .165, -.265], r: [0, Math.PI / 2, 0], c: '#17181a' }, 4); return k.geo();
}
PAVED.push((x, z) => { const r = from(x, z); return r < PAVE + .6; });
type P3 = [number, number, number];
/** Flat two sided leaves with rounded tips, each lying the way n points. */
function leaves(k: Kit, L: { p: P3; n: P3; a: number; l: number; w: number; c: string }[]) {
  const by: Record<string, [number[], number[]]> = {}, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(); for (const q of L) { Z.set(...q.n).normalize(); X.set(Math.cos(q.a), Math.sin(q.a) * .3, Math.sin(q.a)).cross(Z).normalize(); Y.crossVectors(Z, X); const [P, N] = by[q.c] ??= [[], []], v = (u: number, w: number, h = 0): P3 => [q.p[0] + Y.x * u * q.l + X.x * w * q.w + Z.x * h, q.p[1] + Y.y * u * q.l + X.y * w * q.w + Z.y * h, q.p[2] + Y.z * u * q.l + X.z * w * q.w + Z.z * h], A = v(-.5, 0), B = v(.05, .5, -.004), C = v(.5, 0, -.008), D = v(.05, -.5, -.004); P.push(...A, ...B, ...C, ...A, ...C, ...D, ...A, ...C, ...B, ...A, ...D, ...C); for (let i = 0; i < 12; i++) N.push(Z.x, Z.y, Z.z); }
  for (const c in by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(by[c][0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(by[c][1], 3)); k.add(g, { c, g: .72 }); }
}
const BOX = ['#3d5a26', '#4a6b2d', '#567a35', '#33501f', '#628540'], ROSE = ['#2f4a24', '#3b5a2b', '#496b34', '#5a3a2a'];
/** One metre of clipped box hedge along x, .82 m high. */
function hedge(n: number) {
  const k = new Kit(), R = new Rng(77), g = new THREE.BoxGeometry(1.04, .8, .74, 5, 3, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = Math.abs(z) > .36 && y > .39 ? .9 : 1; p.setXYZ(i, x, y * (e < 1 ? .95 : 1) + (hash(Math.round(x * 50), Math.round(z * 50)) - .5) * .03, z * e + (hash(Math.round(y * 50), Math.round(x * 50)) - .5) * .03); } g.computeVertexNormals(); k.add(g, { p: [0, .4, 0], c: '#2b421d', g: .95 });
  leaves(k, Array.from({ length: n }, () => { const f = R.n(), x = R.r(-.5, .5), top = f < .44, s = f < .72 ? 1 : -1, y = top ? .8 : R.r(.04, .8), z = top ? R.r(-.37, .37) : s * .37, j = () => R.r(-.55, .55), N: P3 = top ? [j(), 1, j()] : [j(), .45 + j() * .6, s]; return { p: [x + R.r(-.02, .02), y + (top ? R.r(-.01, .035) : 0), z + (top ? 0 : s * R.r(-.01, .035))] as P3, n: N, a: R.r(0, 6.28), l: R.r(.055, .085) * (n < 200 ? 1.55 : 1), w: R.r(.036, .05) * (n < 200 ? 1.55 : 1), c: BOX[R.i(5)] }; })); return k.geo();
}
/** A garden rose, .9 m high: canes and leaves in one piece, blooms in white in another so that each bush can have its own colour. */
function rose(fine: boolean): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const k = new Kit(), b = new Kit(), R = new Rng(fine ? 9 : 9), tips: P3[] = []; for (let i = 0; i < 9; i++) { const a = i / 9 * T2 + R.r(-.3, .3), o = i ? R.r(.14, .4) : .03, h = R.r(.62, .95) - o * .35, t: P3 = [Math.cos(a) * o, h, Math.sin(a) * o]; tips.push(t); const l = Math.hypot(...t); if (fine || i % 2) k.cyl(.005, .011, l, { p: [t[0] / 2, t[1] / 2, t[2] / 2], r: [Math.atan2(t[2], t[1]), 0, -Math.atan2(t[0], Math.hypot(t[1], t[2]))], c: '#55402c', g: .9 }, 4); }
  leaves(k, Array.from({ length: fine ? 150 : 46 }, () => { const t = tips[R.i(9)], u = Math.sqrt(R.r(.08, 1)), s = .12, p: P3 = [t[0] * u + R.r(-s, s), t[1] * u + R.r(-s, s * .6), t[2] * u + R.r(-s, s)]; p[1] = Math.max(.1, p[1]); return { p, n: [p[0] * 1.6 + R.r(-.4, .4), .8, p[2] * 1.6 + R.r(-.4, .4)] as P3, a: R.r(0, 6.28), l: R.r(.07, .11) * (fine ? 1 : 1.75), w: R.r(.045, .065) * (fine ? 1 : 1.75), c: ROSE[R.r(0, 1) < .06 ? 3 : R.i(3)] }; }));
  // each bloom is cupped petals in rings, the inner ones closed and darker
  tips.forEach((t, i) => { const s = R.r(.05, .068), tx = R.r(-.5, .5), tz = R.r(-.5, .5), rings = fine ? [[5, 1, 1.05, '#ffffff'], [5, .8, .6, '#ececec'], [4, .52, .22, '#cfcfcf']] as const : [[5, 1.05, .9, '#ffffff']] as const;
    for (const [n, r, open, c] of rings) { const g: number[] = []; for (let j = 0; j < n; j++) { const a = j / n * T2 + r * 5, w = T2 / n * .72, q = (u: number, h: number, o: number): P3 => [Math.cos(a + u * w) * o * s * r, h * s, Math.sin(a + u * w) * o * s * r], A = q(-.35, 0, .12), B = q(.35, 0, .12), C = q(.8, .75, .55 + open * .3), D = q(-.8, .75, .55 + open * .3), E = q(.42, 1.05 - open * .22, .6 + open * .55), F = q(-.42, 1.05 - open * .22, .6 + open * .55); g.push(...A, ...C, ...B, ...A, ...D, ...C, ...D, ...E, ...C, ...D, ...F, ...E, ...A, ...B, ...C, ...A, ...C, ...D, ...D, ...C, ...E, ...D, ...E, ...F); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); o.computeVertexNormals(); { const N = o.attributes.normal; for (let j = 0; j < N.count; j++) N.setXYZ(j, N.getX(j) * .4, .8, N.getZ(j) * .4); } b.add(o, { p: [t[0], t[1] - .01, t[2]], r: [tx, i, tz], c, g: .8 }); }
    if (!fine) b.sph(s * .5, { p: [t[0], t[1] + s * .5, t[2]], c: '#d9d9d9', g: .8 }, 5); });
  return [k.geo(), b.geo()];
}
/** Rose varieties: each part of a bed is planted with one of them. */
const KINDS: P3[] = [[.62, .02, .035], [.86, .13, .28], [.95, .60, .60], [.94, .55, .10], [.93, .86, .72], [.9, .32, .16], [.72, .05, .22], [.96, .74, .22]];

export class Garden {
  pools: Pool[] = []; private far: Pool; private near: Pool; private hf: Pool; private hn: Pool; private ducks: { m: THREE.InstancedMesh; d: { r: number; a: number; v: number; s: number; lag: number }[] }[] = []; private mt = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  constructor(private T: Terrain, scene: THREE.Object3D) {
    const pool = (geo: { g: THREE.BufferGeometry; m: THREE.Material; t?: boolean }[], max: number, dist: number, tint: boolean, min: number, sh: boolean) => { const p = new Pool(scene, geo, max, dist, sh, tint, min); this.pools.push(p); return p; };
    const [fl, fb] = rose(false), [nl, nb] = rose(true); this.far = pool([{ g: fb, m: KM }, { g: fl, m: KM, t: false }], 1100, 105, true, 13, false); this.near = pool([{ g: nb, m: KM }, { g: nl, m: KM, t: false }], 150, 13, true, 0, true); this.hf = pool([{ g: hedge(80), m: KM }], 640, 190, false, 16, true); this.hn = pool([{ g: hedge(330), m: KM }], 90, 16, false, 0, true);
  }
  /** Plants the beds and hedges that one tile of the map holds. */
  plant(key: string, d: ChunkData, x0: number, z0: number, size: number) {
    const ro: number[] = [], he: number[] = [], own = (x: number, z: number) => x >= x0 && z >= z0 && x < x0 + size && z < z0 + size, T = this.T;
    for (const a of d.a ?? []) if (a.k === 'S' && roseBed(a.p)) { const p = a.p, edge = (x: number, z: number) => { let m = 99; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - p[j] - dx * t, z - p[j + 1] - dz * t)); } return m; };
      for (let r = 38.6, k = 0; r < 76; r += 1.42, k++) for (let i = 0, n = Math.floor(T2 * r / 1.3); i < n; i++) { const u = (i + (k % 2) * .5) / n * T2, h = hash(i * 3 + 7, k + 11), x = POND.x + Math.cos(u) * r + (h - .5) * .3, z = POND.z + Math.sin(u) * r + (hash(i, k * 5 + 3) - .5) * .3; if (h < .05 || !own(x, z) || !inPoly(x, z, p) || edge(x, z) < 1.05) continue; const c = KINDS[Math.floor(hash(Math.floor(u * 9 + .13), Math.floor(k / 3)) * KINDS.length)], t = .82 + h * .3; ro.push(x, T.at(x, z) - .02, z, h * 19, .85 + hash(k, i) * .38, c[0] * t, c[1] * t, c[2] * t); } }
    for (const w of d.w ?? []) if (w.k === 'box') for (let i = 0; i + 3 < w.p.length; i += 2) { const [ax, az, bx, bz] = w.p.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az); if (L < .15) continue; const n = Math.max(1, Math.round(L / .96)); for (let j = 0; j < n; j++) { const x = ax + (bx - ax) * (j + .5) / n, z = az + (bz - az) * (j + .5) / n; he.push(x, T.at(x, z) - .03, z, Math.atan2(-(bz - az), bx - ax) + (hash(j, i) > .5 ? Math.PI : 0), 1, 1, 1, 1); } }
    if (ro.length) { const f = new Float32Array(ro); this.far.items.set(key, f); this.near.items.set(key, f); } if (he.length) { const f = new Float32Array(he); this.hf.items.set(key, f); this.hn.items.set(key, f); }
  }
  clear(key: string) { for (const p of this.pools) p.items.delete(key); }
  /** Two broods and a few loners that paddle round the pond, clear of the falling water. */
  brood(o: THREE.Group) {
    const mk = (kind: number, d: Garden['ducks'][0]['d']) => { const m = new THREE.InstancedMesh(mallard(kind), KM, d.length); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; o.add(m); this.ducks.push({ m, d }); }, q = (r: number, a: number, v: number, lag = 0) => ({ r, a, v, s: r * 7 + a, lag });
    mk(0, [q(22, .4, .016), q(25.5, 2.1, -.013), q(19, 4.4, .015), q(26.4, 5.2, .01)]); mk(1, [q(23, .47, .016), q(21, 3.2, -.014), q(27.2, 1.1, .012), q(26.6, 5.15, .01)]); mk(2, [...Array.from({ length: 6 }, (_, i) => q(27.2 + (i % 2) * .12, 1.1, .012, .021 + i * .0085)), ...Array.from({ length: 4 }, (_, i) => q(21 - (i % 2) * .14, 3.2, -.014, .026 + i * .011))]);
  }
  update(x: number, z: number, fx: number, fz: number, t: number) {
    for (const p of this.pools) p.update(x, z, fx, fz); if (from(x, z) > 170) { for (const { m } of this.ducks) m.visible = false; return; }
    for (const { m, d } of this.ducks) { m.visible = true; d.forEach((k, i) => { const at = t - k.lag / Math.abs(k.v), a = k.a + k.v * at + Math.sin(at * .11 + k.a) * .06, r = k.r + Math.sin(at * .17 + k.a * 3) * 1.1, s = Math.sign(k.v); this.v.set(Math.cos(a) * r, WATER - .035 + Math.sin(t * 1.7 + k.s) * .008, Math.sin(a) * r); this.e.set(Math.sin(t * 1.3 + k.s) * .025, s > 0 ? -a : Math.PI - a, Math.sin(t * 1.1 + k.s * 2) * .03); m.setMatrixAt(i, this.mt.compose(this.v, this.q.setFromEuler(this.e), this.one)); }); m.instanceMatrix.needsUpdate = true; }
  }
}
/** Everything that never moves, apart from the stone. Ducks are added to it by the garden. */
export function fittings() {
  const o = new THREE.Group(), k = new Kit(); pipes(k); const m = new THREE.Mesh(k.geo(), KM); m.position.set(POND.x, WATER, POND.z); m.castShadow = m.receiveShadow = true; o.add(m);
  const w = new Kit(), a = 2.93; ramp(w); const r = new THREE.Group(), q = new THREE.Mesh(w.geo(), KM), n = notice(); q.castShadow = q.receiveShadow = true; n.position.set(-2.55 - .195, .52, .1); n.rotation.z = -.3; r.add(q, n); r.position.set(POND.x + Math.cos(a) * (OUT + .02), WALK + .02, POND.z + Math.sin(a) * (OUT + .02)); r.rotation.y = Math.PI - a; o.add(r); return o;
}
