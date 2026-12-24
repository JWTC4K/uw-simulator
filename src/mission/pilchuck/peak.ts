/** Mount Pilchuck, about an hour's drive from campus: the ground, the tread of Trail #700 cut into it, the creek, the summit crag, and what makes it all solid.
 * It sits at its real place in the game's frame (tools/fetch_pilchuck.py), so the far relief around it shows Rainier, Baker, Glacier Peak and the Sound where they really are.
 * The survey has a point every four metres. Along the trail, the road, the creek and the crag the ground is drawn and stood on at half a metre, with the tread, the banks and the rock shaped into it.
 * Nothing is built until the hike needs it, and nothing near it is drawn or solid unless a player is up there. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../../core/ctx';
import { CG, grp } from '../../world/world';
import { Forest, fbm, noise } from './forest';
import { Ring } from './ring';
import { Air } from './air';
import { Camp } from './camp';
import { Lookout } from './lookout';
import { tex, wild } from './wild';

export interface Data { x0: number; z0: number; cell: number; w: number; h: number; lo: number; hs: number; trail: [number, number][]; park: [number, number][]; look: [number, number][]; road: [number, number][]; peak: [number, number]; rock: { k: string; p: [number, number][] }[] }
const V = THREE.Vector3, TILE = 64, PHYS = 8, SUB = 8, EDGE = 6, CRAG = 25;
const key = (i: number, j: number) => i + '_' + j, sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Moments of the hike, in metres along the trail. */
export const STOPS = { sign: 14, creek: 330, park: 560, trees: 1000, poles: 1680, jay: 2430, ledge: 2885, view: 3730 } as const;
function onLine(L: [number, number][], x: number, z: number, from = 0, to = L.length - 1, S?: number[]) { let best = 1e9, at = 0; for (let i = Math.max(0, from); i < Math.min(L.length - 1, to); i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; at = (S ? S[i] : i) + t * Math.sqrt(l2); } } return { d: best, s: at }; }
function inPoly(P: [number, number][], x: number, z: number) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }
const sums = (L: [number, number][]) => { const S = [0]; for (let i = 1; i < L.length; i++) S.push(S[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return S; };
/** Cuts the corners of a surveyed line, so that it bends the way feet do. */
export function soften(L: [number, number][], n: number) { for (let k = 0; k < n; k++) { const o: [number, number][] = [L[0]]; for (let i = 0; i < L.length - 1; i++) { const [a, b] = [L[i], L[i + 1]]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(L.at(-1)!); L = o; } return L; }

export class Peak {
  d!: Data; private H!: Float32Array; root = new THREE.Group(); on = false; /** Everything is made and placed. */ built = false; private ready?: Promise<void>;
  /** A point every metre along the trail, and the height of the tread there. */ private path: THREE.Vector3[] = []; len = 0; private ts: number[] = []; private rs: number[] = []; private rp: number[] = [];
  /** The fire lookout: floor height, centre, which way the cab faces, the side the ladder comes up (a turn in the cab's own frame), and the ladder's foot. */ look = { x: 0, z: 0, y: 0, yaw: 0, side: 0, stair: new V(), deck: 3.25, drop: 4.3 };
  /** Where the club's van waits in the lot, and which way it points. */ lot = new V(); lotYaw = 0;
  /** The creek that crosses the trail. */ creek: [number, number][] = []; creekAt = new V(); private cp: number[] = [];
  /** The place where the slab drops away below the trail: its middle on the tread, the way along the trail and the way down. */ ledge = { p: new V(), f: new V(), o: new V(), yaw: 0 };
  /** Round places where nothing grows or lies: moments are played there. */ clearings: { x: number; z: number; r: number }[] = [];
  private tiles: { mesh: THREE.Mesh; geo: (THREE.BufferGeometry | null)[]; ti: number; tj: number; cx: number; cz: number; lod: number }[] = []; private phys = new Map<string, RAPIER.Collider>(); private fixed: RAPIER.Collider[] = []; fixedD: RAPIER.ColliderDesc[] = [];
  private mask!: Uint8ClampedArray; private mw = 512; forest!: Forest; air!: Air; camp!: Camp; cabin!: Lookout; ring = new Ring();
  /** For each survey cell: the nearest trail and road point (-1 when far), whether it is mapped rock, and whether it is drawn fine. */ private nt!: Int16Array; private nr!: Int16Array; private rk!: Uint8Array; private fine!: Uint8Array;

  /** Loads and builds everything once. */
  load() { return this.ready ??= this.build(); }
  /** 0 to 1 while it loads. */ progress = 0;
  private async build() {
    const rest = () => new Promise(r => setTimeout(r, 0));
    const [d, bin, img] = await Promise.all([fetch('data/pilchuck.json').then(r => r.json() as Promise<Data>), fetch('data/pilchuck.bin').then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('data/pilchuck.jpg')]); this.d = d;
    const u = new Uint16Array(bin); this.H = Float32Array.from(u, v => d.lo + v * d.hs); img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 8;
    { const c = document.createElement('canvas'); c.width = c.height = this.mw; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img.image as CanvasImageSource, 0, 0, this.mw, this.mw); this.mask = x.getImageData(0, 0, this.mw, this.mw).data; }
    // the lookout: where the survey maps it, with its floor a little over the highest rock
    { const L = d.look; let cx = 0, cz = 0; for (let i = 0; i < 4; i++) { cx += L[i][0] / 4; cz += L[i][1] / 4; } let hi = -1e9; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) hi = Math.max(hi, this.base(cx + i, cz + j)); this.look.x = cx; this.look.z = cz; this.look.y = hi + .55; this.look.yaw = Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1]); }
    // the trail, rounded, ends at the foot of the ladder
    { const L = this.look, R = 7.4; let T = d.trail; let e = T.length - 1; while (e > 0 && Math.hypot(T[e][0] - L.x, T[e][1] - L.z) < R + 5) e--; const a = Math.atan2(T[e][0] - L.x, T[e][1] - L.z) - L.yaw; L.side = Math.round(a / (Math.PI / 2)) * Math.PI / 2; const sy = L.yaw + L.side, foot: [number, number] = [L.x + Math.sin(sy) * R, L.z + Math.cos(sy) * R], pre: [number, number] = [L.x + Math.sin(sy) * (R + 5), L.z + Math.cos(sy) * (R + 5)]; T = [...T.slice(0, e + 1), pre, foot]; d.trail = soften(T, 2); L.stair.set(foot[0], L.y - L.drop, foot[1]); }
    d.road = soften(d.road, 1); this.ts = sums(d.trail); this.rs = sums(d.road); this.len = this.ts.at(-1)!;
    this.fields(); this.profile(); this.places(); this.progress = .08; await rest(); this.flags();
    this.root.visible = false; G.scene.add(this.root); this.progress = .12;
    this.forest = new Forest(this); await this.forest.build(); this.root.add(this.forest.root); this.progress = .55; await rest();
    await this.terrain(img, await this.forest.shade()); this.progress = .7; await rest();
    this.camp = new Camp(this); await this.camp.build(); this.root.add(this.camp.root); await rest(); this.cabin = new Lookout(this); await this.cabin.build(); this.root.add(this.cabin.root); this.progress = .85;
    const m = d.cell * 6; await this.ring.build(this.look, new THREE.Vector4(d.x0 + m, d.z0 + m, d.x0 + (d.w - 1) * d.cell - m, d.z0 + (d.h - 1) * d.cell - m), this.forest.firs.map);
    this.air = new Air(this); await this.air.build(this.ring.relief); this.progress = 1; this.built = true;
  }

  // ---------------- the shape of the ground
  /** The survey alone, triangle for triangle. */
  private base(x: number, z: number) {
    const d = this.d, u = Math.min(Math.max((x - d.x0) / d.cell, 0), d.w - 1.0001), v = Math.min(Math.max((z - d.z0) / d.cell, 0), d.h - 1.0001), c = u | 0, r = v | 0, fx = u - c, fz = v - r, H = this.H, w = d.w, a = H[r * w + c], b = H[r * w + c + 1], q = H[(r + 1) * w + c], e = H[(r + 1) * w + c + 1];
    return fx >= fz ? a + fx * (b - a) + fz * (e - b) : a + fz * (q - a) + fx * (e - q);
  }
  /** Height of the ground as it is drawn and stood on. */
  /** Where a foot lands: the ground, or the planks of the footbridge and the boardwalk over it. */
  foot(x: number, z: number) {
    const y = this.ground(x, z), n = this.along(x, z); if (n.d > 1.2 || n.s < 236 || n.s > STOPS.creek + 3) return y; if (n.s < 292) return n.d < .6 ? y + .125 : y;
    const p = this.point(STOPS.creek), a = this.heading(STOPS.creek), L = 5.6, q = (x - p.x) * Math.sin(a) + (z - p.z) * Math.cos(a), o = (x - p.x) * Math.cos(a) - (z - p.z) * Math.sin(a); if (Math.abs(q) > L / 2 + .1 || Math.abs(o) > .78) return y;
    return this.point(STOPS.creek - L / 2).y + (this.point(STOPS.creek + L / 2).y - this.point(STOPS.creek - L / 2).y) * (q / L + .5) + .03;
  }
  ground(x: number, z: number) { const d = this.d, c = ((x - d.x0) / d.cell) | 0, r = ((z - d.z0) / d.cell) | 0; return this.fine && c >= 0 && r >= 0 && c < d.w && r < d.h && this.fine[r * d.w + c] ? this.shaped(x, z).y : this.base(x, z); }
  private S = { y: 0, tread: 0, gravel: 0, rock: 0, wet: 0 };
  /** The ground near the trail, the road, the creek and the crag, with what it is made of. Every change fades out before the edge of the fine cells, so the fine and the coarse ground meet without a step. */
  private shaped(x: number, z: number) {
    const S = this.S, T = this.near(this.d.trail, this.nt, this.ts, x, z), Rd = this.near(this.d.road, this.nr, this.rs, x, z), lot = this.inLot(x, z), b = this.base(x, z); let y = b; S.tread = S.gravel = S.wet = 0; S.rock = this.rocky(x, z) ? 1 : 0;
    const e = Math.min(T.d, Rd.d - .5), rim = 1 - sm(EDGE - 1.8, EDGE - .4, e);
    // humps, hollows and sunken stones beside the tread
    y += rim * sm(.7, 1.5, e) * ((fbm(x * .55, z * .55) - .5) * .52 + (noise(x * 1.9, z * 1.9) - .5) * .16) * (lot ? .1 : 1);
    // the summit crag: a stack of joints and ledges that falls away steeply under the cab
    const L = this.look, lr = Math.hypot(x - L.x, z - L.z); if (lr < CRAG) { const q = Math.max(0, lr - 4.7), jx = Math.floor((x + z * .35) / 2.3 + noise(x * .3, z * .3)), jz = Math.floor((z - x * .3) / 2.7 + noise(z * .3, x * .3) * 1.4), step = (Math.sin(jx * 12.9 + jz * 78.2) * 43758.5 % 1 + 1) % 1, top = L.y - 1.05 - q * 1.02 - q * q * .062 - (q > 0 ? (step - .2) * Math.min(1.5, q * .7) : 0), w = 1 - sm(CRAG - 6, CRAG - .8, lr), h = Math.max(y, top); y = mix(y, h, w); S.rock = Math.max(S.rock, w * sm(.0, .5, h - b)); if (lr < 5) y = L.y - 1.05; }
    // the ledge: polished slab, then nothing
    { const K = this.ledge, dx = x - K.p.x, dz = z - K.p.z; if (dx * dx + dz * dz < 380) { const a = dx * K.f.x + dz * K.f.z, o = dx * K.o.x + dz * K.o.z, side = 1 - sm(5.5, 9.5, Math.abs(a + Math.sin(o) * .5)), w = side * sm(.75, 1.35, o) * (1 - sm(12, 17.5, o)), lip = 4.05 + Math.sin(a * 1.3) * .22; if (w > 0) { const slab = K.p.y - .06 - Math.max(0, Math.min(o, lip) - 1) * .62 + (noise(x * 1.2, z * 1.2) - .5) * .05, cut = o > lip ? Math.min(8.2, (o - lip) * 9) + (noise(x * .6, z * .6) - .5) * 1.1 : 0; y = mix(y, slab - cut, w); S.rock = Math.max(S.rock, w); } } }
    // the creek in its bed
    let c = 1e9; if (this.creek.length && (x - this.creekAt.x) ** 2 + (z - this.creekAt.z) ** 2 < 60 * 60) { const q = onLine(this.creek, x, z); c = q.d; if (c < 3.4) { const i = Math.min(this.creek.length - 2, Math.max(0, this.creekIndex(x, z))), bed = this.cp[i] - .42 + (noise(x * 2.4, z * 2.4) - .5) * .16, w = 1 - sm(.7, 3.1, c); y = mix(y, bed, w); S.wet = 1 - sm(.9, 2, c); S.rock = Math.max(S.rock, (1 - sm(.8, 1.7, c)) * .8); } }
    // the tread, dished by boots; the creek bridge carries it over the water
    { const w = (1 - sm(.75, 2.9, T.d)) * (c < 3 ? sm(1.5, 2.8, c) : 1); if (w > 0) { const i = Math.min(this.path.length - 1, Math.round(T.s)), k = T.s - i, p = this.path[i], q = this.path[Math.max(0, Math.min(this.path.length - 1, i + (k > 0 ? 1 : -1)))], h = p.y + (q.y - p.y) * Math.abs(k), dish = -.11 * (1 - Math.min(1, (T.d / .95) ** 2)); y = mix(y, h + dish + (noise(x * 3.3, z * 3.3) - .5) * .055, w); S.tread = 1 - sm(.55, 1.35, T.d); if (T.s > this.len - 26) S.rock = Math.max(S.rock, .7); } }
    { const w = 1 - sm(3, 5.4, Rd.d); if (w > 0 && T.d > 2) { const i = Math.min(this.rp.length - 1, Math.round(Rd.s / 2)); y = mix(y, this.rp[i] - .05 * Math.cos(Math.min(Rd.d, 3) * 2.6), w); } S.gravel = lot ? 1 : 1 - sm(2.5, 3.3, Rd.d); }
    S.y = y; return S;
  }
  private creekIndex(x: number, z: number) { let b = 1e9, k = 0; for (let i = 0; i < this.creek.length; i++) { const q = (this.creek[i][0] - x) ** 2 + (this.creek[i][1] - z) ** 2; if (q < b) { b = q; k = i; } } return k; }
  private near(L: [number, number][], g: Int16Array, S: number[], x: number, z: number) { const d = this.d, c = Math.round((x - d.x0) / d.cell), r = Math.round((z - d.z0) / d.cell), i = c >= 0 && r >= 0 && c < d.w && r < d.h ? g[r * d.w + c] : -1; return i < 0 ? { d: 1e9, s: 0 } : onLine(L, x, z, i - 4, i + 5, S); }
  /** The height of the tread every metre: the survey smoothed along the way, so it climbs evenly and lies level from side to side. */
  private profile() {
    const d = this.d, T = d.trail, S = this.ts, n = Math.ceil(this.len), raw: number[] = [], pts: [number, number][] = []; let k = 0; for (let s = 0; s <= n; s++) { const q = Math.min(s, this.len); while (k < S.length - 2 && S[k + 1] < q) k++; const u = (q - S[k]) / Math.max(1e-6, S[k + 1] - S[k]), x = mix(T[k][0], T[k + 1][0], u), z = mix(T[k][1], T[k + 1][1], u); pts.push([x, z]); raw.push(this.base(x, z)); }
    let a = raw; for (let r = 0; r < 3; r++) a = a.map((_, i) => { let s = 0, c = 0; for (let j = -4; j <= 4; j++) { s += a[Math.min(a.length - 1, Math.max(0, i + j))]; c++; } return s / c; });
    const foot = this.look.stair.y; for (let i = Math.max(0, a.length - 34); i < a.length; i++) a[i] = mix(a[i], foot - (a.length - 1 - i) * .16, sm(a.length - 34, a.length - 4, i));
    this.path = pts.map(([x, z], i) => new V(x, a[i], z));
    const R = d.road, Q = this.rs; let rr: number[] = []; k = 0; for (let s = 0; s <= Q.at(-1)!; s += 2) { while (k < Q.length - 2 && Q[k + 1] < s) k++; const u = (s - Q[k]) / Math.max(1e-6, Q[k + 1] - Q[k]); rr.push(this.base(mix(R[k][0], R[k + 1][0], u), mix(R[k][1], R[k + 1][1], u))); } for (let r = 0; r < 3; r++) rr = rr.map((_, i) => { let s = 0; for (let j = -4; j <= 4; j++) s += rr[Math.min(rr.length - 1, Math.max(0, i + j))]; return s / 9; }); this.rp = rr;
  }
  private places() {
    const d = this.d; { let cx = 0, cz = 0; for (const [x, z] of d.park) { cx += x; cz += z; } cx /= d.park.length; cz /= d.park.length; const t = d.trail[0], k = .45; this.lot.set(cx + (t[0] - cx) * k, 0, cz + (t[1] - cz) * k); this.lot.y = this.base(this.lot.x, this.lot.z); this.lotYaw = Math.atan2(t[0] - cx, t[1] - cz) + Math.PI / 2; }
    // the creek runs down the fall line through its crossing
    { const c = this.point(STOPS.creek), run = (sg: number) => { const o: [number, number][] = []; let x = c.x, z = c.z, hx = 0, hz = 0; for (let i = 0; i < 42; i++) { const gx = (this.base(x + 6, z) - this.base(x - 6, z)) / 12, gz = (this.base(x, z + 6) - this.base(x, z - 6)) / 12, l = Math.hypot(gx, gz) || 1; hx = hx * .7 + sg * gx / l * .3; hz = hz * .7 + sg * gz / l * .3; const m = Math.hypot(hx, hz) || 1, w = Math.sin(i * .8) * .35; x += (hx / m + hz / m * w) * 1.1; z += (hz / m - hx / m * w) * 1.1; o.push([x, z]); } return o; }; this.creek = [...run(1).reverse(), [c.x, c.z], ...run(-1)]; this.creekAt.copy(c); const h = this.creek.map(([x, z]) => this.base(x, z)), mid = 42; this.cp = h.map((_, i) => { let s = 0; for (let j = -3; j <= 3; j++) s += h[Math.min(h.length - 1, Math.max(0, i + j))]; return s / 7; }); this.cp[mid] = Math.min(this.cp[mid], c.y - .35); for (let i = mid - 1; i >= 0; i--) this.cp[i] = Math.max(this.cp[i], this.cp[i + 1] + .03); for (let i = mid + 1; i < this.cp.length; i++) this.cp[i] = Math.min(this.cp[i], this.cp[i - 1] - .03); }
    { const p = this.point(STOPS.ledge), y = this.heading(STOPS.ledge), K = this.ledge; K.p.copy(p); K.yaw = y; K.f.set(Math.sin(y), 0, Math.cos(y)); K.o.set(Math.cos(y), 0, -Math.sin(y)); if (this.base(p.x + K.o.x * 12, p.z + K.o.z * 12) > this.base(p.x - K.o.x * 12, p.z - K.o.z * 12)) K.o.negate(); }
    const at = (s: number, r: number) => { const p = this.point(s); this.clearings.push({ x: p.x, z: p.z, r }); }; at(STOPS.jay, 4.2); at(STOPS.view, 3.6); at(STOPS.trees, 2.6); at(STOPS.creek, 2.2); at(STOPS.sign, 5); { const K = this.ledge; for (const [a, o, r] of [[0, 1.5, 3.4], [-3, 1.8, 2.6], [3, 1.8, 2.6], [0, 5.5, 4], [-4, 5.5, 3], [4, 5.5, 3]]) this.clearings.push({ x: K.p.x + K.f.x * a + K.o.x * o, z: K.p.z + K.f.z * a + K.o.z * o, r }); }
  }
  /** Which survey cells are drawn and stood on at half a metre. */
  private flags() {
    const d = this.d, w = d.w, h = d.h, f = new Uint8Array(w * h), mark = (x: number, z: number, r: number) => { const c0 = Math.max(0, Math.floor((x - r - d.x0) / d.cell)), c1 = Math.min(w - 2, Math.floor((x + r - d.x0) / d.cell)), r0 = Math.max(0, Math.floor((z - r - d.z0) / d.cell)), r1 = Math.min(h - 2, Math.floor((z + r - d.z0) / d.cell)); for (let j = r0; j <= r1; j++) for (let c = c0; c <= c1; c++) f[j * w + c] = 1; };
    for (const p of this.path) mark(p.x, p.z, EDGE + .3); for (const [x, z] of this.creek) mark(x, z, 3.6); mark(this.look.x, this.look.z, CRAG); { const K = this.ledge; mark(K.p.x + K.o.x * 8, K.p.z + K.o.z * 8, 13); }
    { const R = d.road, Q = this.rs; for (let i = 0; i < R.length - 1; i++) { const n = Math.ceil((Q[i + 1] - Q[i]) / 2) + 1; if (this.outside(R[i][0], R[i][1], 30)) continue; for (let k = 0; k < n; k++) mark(mix(R[i][0], R[i + 1][0], k / n), mix(R[i][1], R[i + 1][1], k / n), EDGE + .8); } let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of d.park) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } for (let z = z0; z < z1; z += 3) for (let x = x0; x < x1; x += 3) if (this.inLot(x, z)) mark(x, z, 2.5); }
    this.fine = f;
  }
  private outside(x: number, z: number, m: number) { const d = this.d; return x < d.x0 + m || z < d.z0 + m || x > d.x0 + (d.w - 1) * d.cell - m || z > d.z0 + (d.h - 1) * d.cell - m; }
  /** For Terrain.zone: an answer only inside the survey box, and only while someone is up here. */
  at = (x: number, z: number) => this.on && !this.outside(x, z, 0) ? this.ground(x, z) : undefined;
  /** How far along the trail a point is (s), and how far off it (d). */
  along(x: number, z: number) { const n = this.near(this.d.trail, this.nt, this.ts, x, z); return n.d < 1e8 ? n : onLine(this.d.trail, x, z, 0, 1e9, this.ts); }
  /** A point on the tread, s metres from the trailhead. */
  point(s: number, out = new V()) { const P = this.path, q = Math.max(0, Math.min(P.length - 1.001, s)), i = q | 0; return out.lerpVectors(P[i], P[i + 1], q - i); }
  heading(s: number) { const a = this.point(s - 1.5), b = this.point(s + 1.5); return Math.atan2(b.x - a.x, b.z - a.z); }
  /** How steeply the trail climbs at s: metres up for each metre along. */ grade(s: number) { return (this.point(s + 2).y - this.point(s - 2).y) / 4; }
  /** Forest, rock or meadow from the aerial photograph: how bright a spot is, and how green. */
  green(x: number, z: number) { const d = this.d, i = Math.min(this.mw - 1, Math.max(0, ((x - d.x0) / ((d.w - 1) * d.cell) * this.mw) | 0)), j = Math.min(this.mw - 1, Math.max(0, ((z - d.z0) / ((d.h - 1) * d.cell) * this.mw) | 0)), o = (j * this.mw + i) * 4, r = this.mask[o], g = this.mask[o + 1], b = this.mask[o + 2], l = (r + g + b) / 3; return { l, g: g - (r + b) / 2 }; }
  rocky(x: number, z: number) { const d = this.d, c = Math.round((x - d.x0) / d.cell), r = Math.round((z - d.z0) / d.cell); return c >= 0 && r >= 0 && c < d.w && r < d.h && this.rk[r * d.w + c] === 1; }
  inLot(x: number, z: number) { return Math.abs(x - this.lot.x) < 90 && Math.abs(z - this.lot.z) < 90 && inPoly(this.d.park, x, z); }
  /** Distance to the trail (up to 200 m) and to the road (up to 80 m). */
  gap(x: number, z: number) { return { t: Math.min(200, this.near(this.d.trail, this.nt, this.ts, x, z).d), r: Math.min(80, this.near(this.d.road, this.nr, this.rs, x, z).d) }; }
  far(x: number, z: number) { const d = this.d, c = Math.round((x - d.x0) / d.cell), r = Math.round((z - d.z0) / d.cell); if (c < 0 || r < 0 || c >= d.w || r >= d.h) return true; const o = r * d.w + c; return this.nt[o] < 0 && this.nr[o] < 0; }
  /** Builds the cell lookups behind near and rocky. */
  private fields() {
    const d = this.d, w = d.w, h = d.h, mk = (L: [number, number][], rad: number) => { const a = new Int16Array(w * h).fill(-1), best = new Float32Array(w * h).fill(1e12), R = Math.ceil(rad / d.cell); let px = 1e9, pz = 1e9;
      for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (d.cell * 2)));
        for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, wide = Math.hypot(x - px, z - pz) > 9; if (wide) { px = x; pz = z; } const Q = wide ? R : 5, ci = Math.round((x - d.x0) / d.cell), cj = Math.round((z - d.z0) / d.cell);
          for (let j = Math.max(0, cj - Q); j <= Math.min(h - 1, cj + Q); j++) for (let c = Math.max(0, ci - Q); c <= Math.min(w - 1, ci + Q); c++) { const dx = d.x0 + c * d.cell - x, dz = d.z0 + j * d.cell - z, q = dx * dx + dz * dz, o = j * w + c; if (q < best[o] && q < rad * rad) { best[o] = q; a[o] = i; } } } }
      return a; };
    this.nt = mk(d.trail, 204); this.nr = mk(d.road, 84); this.rk = new Uint8Array(w * h);
    for (const r of d.rock) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of r.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let j = Math.max(0, Math.floor((z0 - d.z0) / d.cell)); j <= Math.min(h - 1, Math.ceil((z1 - d.z0) / d.cell)); j++) for (let c = Math.max(0, Math.floor((x0 - d.x0) / d.cell)); c <= Math.min(w - 1, Math.ceil((x1 - d.x0) / d.cell)); c++) if (inPoly(r.p, d.x0 + c * d.cell, d.z0 + j * d.cell)) this.rk[j * w + c] = 1; }
  }

  // ---------------- how the ground looks
  private mat!: THREE.Material;
  private async terrain(img: THREE.Texture, shade: THREE.Texture) {
    const [duff, duffN, moss, mossN, trail, trailN, gran, granN, heath, heathN] = await Promise.all(['duff', 'duff_n', 'moss', 'moss_n', 'trail', 'trail_n', 'granite', 'granite_n', 'heath', 'heath_n'].map(n => tex(n))), d = this.d;
    this.mat = wild(new THREE.MeshStandardMaterial({ map: img, roughness: .96 }), 'pk-ground', s => {
      const U: Record<string, THREE.Texture> = { uA: duff, uAn: duffN, uM: moss, uMn: mossN, uT: trail, uTn: trailN, uG: gran, uGn: granN, uH: heath, uHn: heathN, uShade: shade }; for (const k in U) s.uniforms[k] = { value: U[k] };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT;varying vec4 vT;varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN=normal;vT=aT;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vT;varying vec3 vN;uniform sampler2D uA,uAn,uM,uMn,uT,uTn,uG,uGn,uH,uHn,uShade;\n#define TX(m,q,k) textureGrad(m,(q)*k,gx*k,gy*k)')
        .replace('#include <map_fragment>', `vec4 ae=texture2D(map,vMapUv);vec3 a=pow(ae.rgb,vec3(.92))*1.12;float lum=dot(a,vec3(.3,.55,.15)),gr=a.g-(a.r+a.b)*.5,cd=distance(vW,cameraPosition),shd=texture2D(uShade,vMapUv).r;
 vec3 N=normalize(vN);float slope=1.-N.y;vec2 p=vW.xz,gx=dFdx(p),gy=dFdy(p);vec3 gwx=dFdx(vW),gwy=dFdy(vW);
 float n1=nn(p*.13),n2=nn(p*.83+7.),n3=nn(p*3.1),n0=nn(p*.027+3.),far=smoothstep(45.,210.,cd),hi=smoothstep(1285.,1420.,vW.y+(n1-.5)*110.),under=smoothstep(.98,.55,shd);
 float tread=smoothstep(.30,.62,vT.x+(n3-.5)*.42+(n2-.5)*.18),grav=smoothstep(.35,.65,vT.y+(n3-.5)*.3);
 float rock=clamp(max(smoothstep(.35,.65,vT.z+(n2-.5)*.6),max(smoothstep(.27,.44,slope+(n2-.5)*.16)*mix(.55,1.,hi),smoothstep(.30,.46,lum-gr*1.6)*hi*smoothstep(.35,.6,n2*.6+n1*.4+.12))),0.,1.)*(1.-tread*.75)*(1.-grav);
 vec3 col=vec3(0.),nt=vec3(0.,1.,0.);float ro=.96,w=1.;
 if(far<.995){
 if(rock>.004){vec3 tw=pow(abs(N),vec3(5.));tw/=tw.x+tw.y+tw.z;float k=1.15;vec4 na=textureGrad(uGn,vW.zy*k,gwx.zy*k,gwy.zy*k),nb=TX(uGn,p,k),nc=textureGrad(uGn,vW.xy*k,gwx.xy*k,gwy.xy*k);vec3 st=textureGrad(uG,vW.zy*k,gwx.zy*k,gwy.zy*k).rgb*tw.x+TX(uG,p,k).rgb*tw.y+textureGrad(uG,vW.xy*k,gwx.xy*k,gwy.xy*k).rgb*tw.z;
  st=mix(vec3(dot(st,vec3(.33))),st,.8);st=mix(vec3(.40,.40,.385),st,.52+.3*smoothstep(9.,1.5,cd));vec2 jq=vec2(p.x*.83+p.y*.55+vW.y*.35,p.y*.83-p.x*.55+vW.y*.2);jq+=(vec2(n1,n2)-.5)*vec2(1.3,.9);vec2 ji=abs(fract(jq*vec2(.31,.19))-.5);float cr=max(smoothstep(.016,.002,.5-ji.x)*step(.42,nn(jq*.5+9.)),smoothstep(.011,.002,.5-ji.y)*step(.5,nn(jq*.45+31.)))*.62*smoothstep(60.,12.,cd);st*=(.60+.38*n1+.15*n2)*(1.-cr)*vec3(.98,.98,.95);st*=1.-.35*smoothstep(.5,.8,nn(vec2(p.x*1.6+p.y*1.4,vW.y*.3)))*smoothstep(.2,.6,slope);
  col=st;vec2 ta=na.xy*2.-1.,tb=nb.xy*2.-1.,tc=nc.xy*2.-1.;nt=normalize(N+(vec3(0.,ta.y,ta.x)*tw.x+vec3(tb.x,0.,-tb.y)*tw.y+vec3(tc.x,tc.y,0.)*tw.z)*.9);ro=.9;}
 if(rock<.996){vec4 dn=vec4(.5,.5,.5,1.),mn=dn,hn=dn;vec3 df=vec3(0.),mo=df,he=df;if(hi<.99){dn=TX(uAn,p,.78);mn=TX(uMn,p,.85);df=TX(uA,p,.78).rgb*mix(.86,1.18,n3);mo=TX(uM,p,.85).rgb*mix(vec3(.82,.80,.70),vec3(1.12,1.02,.86),n2);}if(hi>.01){hn=TX(uHn,p,.42);he=TX(uH,p,.42).rgb;}
  float ms=smoothstep(.42,.58,n1*.55+n2*.45+(mn.b-dn.b)*.22+under*.05-.02)*(1.-hi)*(1.-tread)*(1.-grav);
  float red=smoothstep(.48,.72,n0*.5+n1*.5);he*=mix(vec3(.95,1.,.9),vec3(1.75,.86,.62),red*.75)*mix(.75,1.15,n2);
  float bare=smoothstep(.60,.70,n2*.6+n3*.4)*hi;vec3 fl=mix(mix(df,mo,ms),mix(he,TX(uT,p,.36).rgb*vec3(.82,.80,.78),bare*.8),hi);vec2 tn=mix(mix(dn.xy,mn.xy,ms),hn.xy,hi)*2.-1.;
  if(tread+grav>.004){vec4 tnn=TX(uTn,p,.5);vec3 tr=TX(uT,p,.5).rgb;float t=max(tread,grav);t=smoothstep(.25,.75,t+(tnn.b-dn.b)*.35);
   vec3 path=mix(tr*vec3(.72,.62,.52),tr*vec3(1.04,.98,.92),hi);path=mix(path,df*.82,(1.-hi)*smoothstep(.45,.75,n2)*.55);path=mix(path,tr*vec3(.92,.93,.95),grav);
   float wetk=(1.-hi*.75)*smoothstep(.57,.68,n1*.5+nn(p*.6+20.)*.5-(tnn.b-.5)*.25)*smoothstep(.6,.95,max(vT.x,grav*.9));path*=1.-.5*wetk;ro=mix(ro,mix(.94,.24,wetk),t);tn=mix(tn,(tnn.xy*2.-1.)*(1.-wetk*.93),t);fl=mix(fl,path,t);}
  float wt=vT.w;fl=mix(fl,fl*.45,wt);ro=mix(ro,.35,wt);
  vec3 nf=normalize(N+vec3(tn.x,0.,-tn.y)*.95);col=mix(fl,col,rock);nt=normalize(mix(nf,nt,rock));}
 }else nt=N;
 float fl2=dot(a,vec3(.3,.59,.11));vec3 fa=mix(a*1.05,vec3(fl2)*vec3(.84,.86,.86)*.60,smoothstep(.3,.55,fl2)*.7);fa=mix(fa,fa*vec3(1.35,.95,.7),hi*smoothstep(.5,.75,n0*.5+n1*.5)*(1.-rock)*.7);
 if(rock*far>.01){/* a crag seen from afar: joints, ledges and stained faces instead of one smooth sheet */ vec2 q=vec2(p.x*.8+p.y*.6,vW.y);float f1=nn(vec2(q.x*.23+q.y*.05,q.y*.06)),f2=nn(vec2(q.x*.06+f1*1.2,q.y*.33)),f3=nn(q*.8+4.),ck=smoothstep(.07,0.,abs(f1-.5))*.42+smoothstep(.06,0.,abs(f2-.5))*.36,am=rock*far*(1.-smoothstep(900.,2600.,cd));fa*=mix(1.,(.62+.42*f3)*(1.-ck)*mix(1.,.72,smoothstep(.5,.8,f1)),am);nt=normalize(nt+vec3((f1-.5)*1.1,(f2-.5)*.5,(f3-.5)*.9)*am*smoothstep(.12,.4,slope));}
 col=mix(col,fa,far*far);nt=normalize(mix(nt,N,far*.8));col*=mix(1.,mix(.80,1.,smoothstep(.15,.9,shd)),1.-hi*.6);
 diffuseColor.rgb*=col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=ro;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(nt,0.)).xyz);');
    });
    const nx = Math.ceil((d.w - 1) / TILE), nz = Math.ceil((d.h - 1) / TILE);
    for (let tj = 0; tj < nz; tj++) { await new Promise(r => setTimeout(r, 0)); for (let ti = 0; ti < nx; ti++) { const geo = [null, this.grid(ti, tj, 2), this.grid(ti, tj, 4)], mesh = new THREE.Mesh(geo[2]!, this.mat); mesh.receiveShadow = true; this.root.add(mesh); this.tiles.push({ mesh, geo, ti, tj, cx: d.x0 + (ti + .5) * TILE * d.cell, cz: d.z0 + (tj + .5) * TILE * d.cell, lod: 2 }); } }
  }
  /** One tile of ground at every st-th survey point, with a skirt that hides the step to a coarser neighbour. The closest version (st 1) has the fine cells in it. */
  private grid(ti: number, tj: number, st: number) {
    const d = this.d, H = this.H, c0 = ti * TILE, r0 = tj * TILE, nc = Math.min(TILE, d.w - 1 - c0), nr = Math.min(TILE, d.h - 1 - r0), SX = (d.w - 1) * d.cell, SZ = (d.h - 1) * d.cell, cols = Math.ceil(nc / st) + 1, rows = Math.ceil(nr / st) + 1, P: number[] = [], U: number[] = [], T: number[] = [], I: number[] = [], C = (k: number) => Math.min(c0 + k * st, c0 + nc), R = (k: number) => Math.min(r0 + k * st, r0 + nr), fine = (c: number, r: number) => st === 1 && this.fine[r * d.w + c] === 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const c = C(i), r = R(j), x = d.x0 + c * d.cell, z = d.z0 + r * d.cell; P.push(x, H[r * d.w + c], z); U.push((x - d.x0) / SX, 1 - (z - d.z0) / SZ); T.push(0, 0, this.rk[r * d.w + c], 0); }
    const all: number[] = []; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + 1, q = a + cols, e = q + 1; all.push(a, q, e, a, e, b); if (!fine(c0 + i, r0 + j)) I.push(a, q, e, a, e, b); }
    // normals from the surface alone; the skirt takes the normal of the vertex it hangs from, so it shades like the ground above it instead of a sunlit wall
    const s0 = new THREE.BufferGeometry(); s0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s0.setIndex(all); s0.computeVertexNormals(); const N = Array.from(s0.getAttribute('normal').array as Float32Array); s0.dispose();
    const edge = (L: number[]) => { const o = P.length / 3; for (const v of L) { P.push(P[v * 3], P[v * 3 + 1] - 6 * st, P[v * 3 + 2]); U.push(U[v * 2], U[v * 2 + 1]); N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); T.push(0, 0, T[v * 4 + 2], 0); } for (let k = 0; k < L.length - 1; k++) { // no skirt where the ground beside it is shaped: a cut trail would show it as a wall
      if (st === 1) { const mx = (P[L[k] * 3] + P[L[k + 1] * 3]) / 2 - d.x0, mz = (P[L[k] * 3 + 2] + P[L[k + 1] * 3 + 2]) / 2 - d.z0; let near = false; for (const [ax, az] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { const c = Math.floor((mx + ax) / d.cell), r = Math.floor((mz + az) / d.cell); if (c >= 0 && r >= 0 && c < d.w && r < d.h && this.fine[r * d.w + c]) near = true; } if (near) continue; }
      I.push(L[k], L[k + 1], o + k + 1, L[k], o + k + 1, o + k); } };
    const top = [...Array(cols).keys()], bot = top.map(i => (rows - 1) * cols + i), left = [...Array(rows).keys()].map(j => j * cols), right = left.map(v => v + cols - 1); edge(top.slice().reverse()); edge(bot); edge(left); edge(right.slice().reverse());
    if (st === 1) { const W = SUB + 3, q = d.cell / SUB, Y = new Float32Array(W * W), K = new Float32Array(W * W * 4);
      for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) { const c = c0 + i, r = r0 + j; if (!fine(c, r)) continue; const x0 = d.x0 + c * d.cell, z0 = d.z0 + r * d.cell, o = P.length / 3;
        for (let v = 0; v < W; v++) for (let u = 0; u < W; u++) { const s = this.shaped(x0 + (u - 1) * q, z0 + (v - 1) * q), k = v * W + u; Y[k] = s.y; K[k * 4] = s.tread; K[k * 4 + 1] = s.gravel; K[k * 4 + 2] = s.rock; K[k * 4 + 3] = s.wet; }
        for (let v = 0; v <= SUB; v++) for (let u = 0; u <= SUB; u++) { const k = (v + 1) * W + u + 1, x = x0 + u * q, z = z0 + v * q, hx = (Y[k - 1] - Y[k + 1]) / (2 * q), hz = (Y[k - W] - Y[k + W]) / (2 * q), l = 1 / Math.hypot(hx, 1, hz); P.push(x, Y[k], z); N.push(hx * l, l, hz * l); U.push((x - d.x0) / SX, 1 - (z - d.z0) / SZ); T.push(K[k * 4], K[k * 4 + 1], K[k * 4 + 2], K[k * 4 + 3]); }
        for (let v = 0; v < SUB; v++) for (let u = 0; u < SUB; u++) { const a = o + v * (SUB + 1) + u, b = a + 1, e = a + SUB + 1, f = e + 1; I.push(a, e, f, a, f, b); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
  /** Solid ground: one trimesh per small tile around whoever is up here, fine where the drawn ground is. */
  private solid(px: number, pz: number, all = false) {
    const d = this.d, L = PHYS * d.cell, ci = Math.floor((px - d.x0) / L), cj = Math.floor((pz - d.z0) / L), want = new Set<string>(); let made = 0;
    for (const [oi, oj] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const i = ci + oi, j = cj + oj; if (i < 0 || j < 0 || i * PHYS >= d.w - 1 || j * PHYS >= d.h - 1) continue; const k = key(i, j); want.add(k); if (this.phys.has(k) || (made && !all)) continue; made++;
      const c0 = i * PHYS, r0 = j * PHYS, nc = Math.min(PHYS, d.w - 1 - c0), nr = Math.min(PHYS, d.h - 1 - r0), v: number[] = [], ix: number[] = [];
      for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const n = this.fine[(r0 + r) * d.w + c0 + c] ? SUB : 1, o = v.length / 3, x0 = d.x0 + (c0 + c) * d.cell, z0 = d.z0 + (r0 + r) * d.cell; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = x0 + a * d.cell / n, z = z0 + b * d.cell / n; v.push(x, n > 1 ? this.shaped(x, z).y : this.H[(r0 + r + b) * d.w + c0 + c + a], z); } for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const p = o + b * (n + 1) + a, q = p + n + 1; ix.push(p, q, q + 1, p, q + 1, p + 1); } }
      this.phys.set(k, G.phys.createCollider(G.R.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(ix)).setCollisionGroups(grp(CG.TERRAIN, 0xffff)).setFriction(.9))); }
    for (const [k, c] of this.phys) if (!want.has(k)) { G.phys.removeCollider(c, false); this.phys.delete(k); }
  }
  /** The van's way in: the last stretch of the road, then into its spot in the lot, as a smooth curve measured in metres. */
  private way?: { c: THREE.CatmullRomCurve3; len: number };
  /** Where the van is on the drive up, k from 0 (on the road) to 1 (parked): position on the ground, heading, and the pitch and roll of the body over its wheels. */
  road(k: number, out = new V()) {
    if (!this.way) { const L = this.d.road; let i = L.length - 1, run = 0; while (i > 0 && run < 190 && !this.outside(L[i - 1][0], L[i - 1][1], 40)) { run += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); i--; } const P = L.slice(i).map(([x, z]) => new V(x, 0, z)), end = P.at(-1)!, f = new V(Math.sin(this.lotYaw), 0, Math.cos(this.lotYaw)), pre = this.lot.clone().addScaledVector(f, -9); pre.y = 0;
      const pts: THREE.Vector3[] = []; for (const p of P) if (!pts.length || p.distanceTo(pts.at(-1)!) > 3) pts.push(p); if (pre.distanceTo(end) > 4) pts.push(pre); pts.push(this.lot.clone().setY(0)); const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); this.way = { c, len: c.getLength() }; }
    const { c } = this.way, u = THREE.MathUtils.clamp(k, 0, 1), p = c.getPointAt(u, out), a = c.getPointAt(Math.max(0, u - .004)), b = c.getPointAt(Math.min(1, u + .004)), yaw = Math.atan2(b.x - a.x, b.z - a.z), fx = Math.sin(yaw), fz = Math.cos(yaw), g = (f: number, s: number) => this.ground(p.x + fx * f + fz * s, p.z + fz * f - fx * s);
    const fl = g(1.7, -.9), fr = g(1.7, .9), bl = g(-1.7, -.9), br = g(-1.7, .9); p.y = (fl + fr + bl + br) / 4; return { p, yaw, pitch: -Math.atan2((fl + fr) / 2 - (bl + br) / 2, 3.4), roll: Math.atan2((fr + br) / 2 - (fl + bl) / 2, 1.8), len: this.way.len };
  }

  // ---------------- in and out
  /** Shows the mountain and makes it solid. */
  enter() {
    if (this.on || !this.built) return; this.on = true; this.root.visible = true; G.world.T.zone = this.at; G.world.peak = true; this.ring.show(true); this.air.show(true); G.world.sky.water.visible = false;
    this.fixed = this.fixedD.map(c => G.phys.createCollider(c.setCollisionGroups(grp(CG.BUILD, 0xffff)).setFriction(.9))); this.jump();
  }
  /** Back to campus: nothing of the mountain is drawn or solid. */
  leave() {
    if (!this.on) return; this.on = false; this.root.visible = false; G.world.T.zone = null; G.world.peak = false; this.forest.clear(); this.ring.show(false); this.air.show(false); G.world.sky.water.visible = true;
    for (const c of this.phys.values()) G.phys.removeCollider(c, false); this.phys.clear(); for (const c of this.fixed) G.phys.removeCollider(c, false); this.fixed = [];
  }
  private now = true;
  /** c: where the camera is, p: where the player is. */
  update(dt: number, c: THREE.Vector3, p: THREE.Vector3) {
    if (!this.on) return; const all = this.now; this.now = false; this.solid(p.x, p.z, all); if (this.fT < G.t - .1) this.F.set(p.x, p.y + 1.4, p.z); this.forest.update(c, this.F, p); this.air.update(dt, c); this.camp.update(dt, c); this.cabin.update(dt, c); let made = 0;
    for (const t of this.tiles) { const q = Math.hypot(t.cx - c.x, t.cz - c.z); let l = q < 350 ? 0 : q < 1100 ? 1 : 2; if (l === 0 && !t.geo[0]) { if (made && !all) l = 1; else { made++; t.geo[0] = this.grid(t.ti, t.tj, 1); } } if (l !== t.lod) { t.lod = l; t.mesh.geometry = t.geo[l]!; } }
  }
  /** What the camera looks at this frame, so no tree stands in the way. Without one, the player. */ private F = new V(); private fT = -1;
  focus(t: THREE.Vector3) { this.F.copy(t); this.fT = G.t; }
  /** Moves the shown area at once, after a cut or a teleport. */
  jump() { this.now = true; this.forest.jump(); }
}
