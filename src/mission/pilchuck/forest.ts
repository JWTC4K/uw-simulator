/** Everything that grows or lies loose on Mount Pilchuck, and where it stands: the canopy the aerial photograph shows, the plants of each height, windfall, talus and the stones of the trail.
 * Things near the camera are full models; every tree on the mountain also has a picture that takes over in the distance. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../../core/ctx';
import { SHADOW_ONLY } from '../../core/lod';
import { CG, grp } from '../../world/world';
import { Rng } from '../../world/types';
import { COLS, OLD, ROWS, SNAG, SPIRE, TALL, YOUNG, firs, type Firs } from './firs';
import { block, bush, fern, graniteMat, mat, plantMat, windfall } from './growth';
import { wild } from './wild';

/** What the forest needs to know about the ground. */
export interface Land { d: { x0: number; z0: number; cell: number; w: number; h: number; trail: [number, number][]; rock: { k: string; p: [number, number][] }[] }; len: number; look: { x: number; z: number; y: number; yaw: number; deck: number; stair: THREE.Vector3 }; ground(x: number, z: number): number; green(x: number, z: number): { l: number; g: number }; rocky(x: number, z: number): boolean; inLot(x: number, z: number): boolean; gap(x: number, z: number): { t: number; r: number }; far(x: number, z: number): boolean; point(s: number): THREE.Vector3; heading(s: number): number; clearings: { x: number; z: number; r: number }[] }
const V = THREE.Vector3, B = 64, key = (i: number, j: number) => i + '_' + j;
const hash = (x: number, z: number) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), e = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; }
export const fbm = (x: number, z: number) => noise(x, z) * .55 + noise(x * 2.1 + 17, z * 2.1) * .3 + noise(x * 4.3, z * 4.3 + 31) * .15;

/** One sort of thing on the ground. Each variant has a near and a far shape. Each item: x, y, z, scale, yaw, pitch, length, tint. */
interface All { m: Float32Array; c: Float32Array; n: number }
const mkAll = (n: number): All => ({ m: new Float32Array(n * 16), c: new Float32Array(n * 3), n: 0 });
type Layer = { vars: { near: THREE.InstancedMesh; far: THREE.InstancedMesh | null; /** What lies round the camera, in view or not. */ all?: [All, All] }[]; max: number; Rn: number; R: number; data: Map<string, number[]>; tint: (t: number, c: THREE.Color) => void };
const ST = 8, NEAR = 92, FULL = 26, TREE = 6;

/** Plants whose skirts would hang in the air on a steep bank: they sit deeper there. */ const SOFT = new Set(['fall', 'heather', 'grass', 'bear', 'bunch', 'huckle', 'salal', 'ash', 'sword', 'lady']);
export class Forest {
  root = new THREE.Group(); firs!: Firs;
  /** Every tree: x, y, z, height, kind, girth. */ T!: Float32Array; private tb = new Map<string, number[]>();
  private near: { full: THREE.InstancedMesh[]; mid: THREE.InstancedMesh[]; sh: THREE.InstancedMesh[]; n: [number, number, number] }[] = [];
  private L: Record<string, Layer> = {}; private last = new V(1e9, 0, 1e9); private lastT = new V(1e9, 0, 1e9); private lastF = new V(1e9, 0, 1e9); private bodies = new Map<string, RAPIER.Collider[]>(); private rocks = new Map<string, RAPIER.Collider>(); private rockAt = new V(1e9, 0, 1e9); private queue: string[] = []; private at = new V();
  private hulls: Float32Array[] = [];
  constructor(private land: Land) { }
  /** Lets a frame through now and then, so building the forest never freezes the game. */
  private t0 = 0; private async breathe() { if (performance.now() - this.t0 > 24) { await new Promise(r => setTimeout(r, 0)); this.t0 = performance.now(); } }

  async build() {
    this.firs = await firs(); await this.trees(); this.pictures(); this.models(); await this.breathe();
    const [pm, rm, mm] = await Promise.all([plantMat(), graniteMat(0), graniteMat(1)]), wm = this.firs.woodM[1];
    const im = (g: THREE.BufferGeometry, m: THREE.Material, max: number, cast: boolean) => { const q = new THREE.InstancedMesh(g, m, max); q.castShadow = cast; q.receiveShadow = true; q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); q.count = 0; q.frustumCulled = false; this.root.add(q); return q; };
    const layer = (name: string, m: THREE.Material, shapes: [THREE.BufferGeometry, THREE.BufferGeometry | null][], max: number, Rn: number, R: number, cast: boolean, tint: Layer['tint']) => { this.L[name] = { vars: shapes.map(([a, b]) => ({ near: im(a, m, max, cast), far: b ? im(b, m, max, cast && name === 'talus') : null })), max, Rn, R, data: new Map(), tint }; };
    const leaf: Layer['tint'] = (t, c) => c.setRGB(.72 + t * .42, .80 + t * .30, .62 + t * .26), turn: Layer['tint'] = (t, c) => { const u = (t * 7.13) % 1; c.setRGB(.78 + t * .34, .66 + u * u * .95, .62 + u * .2); }, grey: Layer['tint'] = (t, c) => c.setScalar(.76 + t * .4), two = <T>(f: (n: boolean) => T): [T, T] => [f(true), f(false)];
    layer('sword', pm, [two(n => fern('sword', 1, n)), two(n => fern('sword', 2, n))], 2600, 16, 46, false, leaf); layer('lady', pm, [two(n => fern('lady', 3, n)), two(n => fern('lady', 4, n))], 2200, 15, 44, false, leaf);
    layer('huckle', pm, [two(n => bush('huckle', 5, n)), two(n => bush('huckle', 6, n, 1.1))], 1800, 18, 60, false, leaf); layer('salal', pm, [two(n => bush('salal', 7, n))], 1800, 16, 50, false, leaf);
    layer('fall', pm, [two(n => bush('fall', 8, n)), two(n => bush('fall', 9, n, 1.1))], 2600, 20, 95, false, turn); layer('ash', pm, [two(n => bush('ash', 10, n, 1.1))], 900, 22, 100, false, turn);
    layer('bunch', pm, [two(n => mat('bract', 11, n)), two(n => mat('berry', 12, n))], 2200, 11, 28, false, leaf); layer('grass', pm, [two(n => bush('grass', 13, n, 1.05)), two(n => bush('dry', 14, n, 1.05))], 3600, 16, 60, false, leaf); layer('bear', pm, [two(n => bush('bear', 15, n, 1.05))], 1200, 18, 60, false, leaf); layer('heather', pm, [two(n => bush('heather', 16, n, 1.2)), two(n => bush('heather', 17, n, 1.4))], 3200, 15, 55, false, leaf);
    layer('log', wm, [[windfall('log', 1), null], [windfall('log', 2), null]], 500, 0, 150, true, grey); layer('stump', wm, [[windfall('stump', 3), null], [windfall('stump', 4), null]], 300, 0, 130, true, grey); layer('root', wm, [[windfall('root', 5), null], [windfall('root', 6), null], [windfall('root', 7), null]], 500, 0, 45, false, grey);
    layer('moss', mm, [21, 22, 23].map((s): [THREE.BufferGeometry, THREE.BufferGeometry] => [block(s, 5, .7, 9), block(s, 1, .7, 9)]), 700, 18, 90, true, grey);
    const TA = [31, 32, 33, 34, 35, 36]; layer('talus', rm, TA.map((s, i): [THREE.BufferGeometry, THREE.BufferGeometry] => [block(s, 5, [.8, .6, .95, .7, .85, .55][i]), block(s, 1, [.8, .6, .95, .7, .85, .55][i])]), 3000, 17, 260, false, grey);
    // their shadows come from plain copies that only the sun sees, close by
    this.L.shade = { vars: TA.map((s, i) => { const near = im(block(s, 1, [.8, .6, .95, .7, .85, .55][i]), rm, 700, true); near.receiveShadow = false; near.layers.set(SHADOW_ONLY); return { near, far: null }; }), max: 700, Rn: 70, R: 70, data: this.L.talus.data, tint: grey };
    this.hulls = TA.map((s, i) => { const g = block(s, 1, [.8, .6, .95, .7, .85, .55][i]), a = new Float32Array(g.attributes.position.array); g.dispose(); return a; });
    layer('pebble', rm, [71, 72].map((s): [THREE.BufferGeometry, THREE.BufferGeometry] => [block(s, 3, .6, 10), block(s, 1, .6, 10)]), 2600, 9, 48, false, grey);
    await this.place();
  }
  /** Shade on the forest floor from every crown, two metres a pixel, laid like the aerial photograph (u east, v north). */
  async shade() {
    const { d } = this.land, k = .5, W = Math.ceil((d.w - 1) * d.cell * k), H = Math.ceil((d.h - 1) * d.cell * k), A = new Float32Array(W * H).fill(1), T = this.T, top = d.z0 + (d.h - 1) * d.cell;
    for (let i = 0; i < T.length; i += TREE) { if ((i & 0x3fff) === 0) await this.breathe(); const K = this.firs.kinds[T[i + 4]], r = Math.max(1.5, T[i + 3] / K.h * K.cr * 1.05) * k, r2 = 1 / (r * r), cx = (T[i] - d.x0) * k, cy = (top - T[i + 2]) * k, x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) { const dy = (y - cy) * (y - cy), row = y * W; for (let x = x0; x <= x1; x++) { const q = ((x - cx) * (x - cx) + dy) * r2; if (q < 1) A[row + x] *= .55 + .45 * q; } } }
    const out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = A[i] * 255; this.roof = { a: out, W, H };
    const t = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }

  private roof: { a: Uint8Array; W: number; H: number } | null = null;
  /** The biggest trees beside the trail: where, how far along, on which side, and how stout. */ giants: { x: number; z: number; s: number; side: number; w: number }[] = [];
  /** A tree a scene is about: it stays even with the camera right under it. */ keep: { x: number; z: number } | null = null;
  /** How closed the canopy is round a place, 0 to 1. */
  cover(x: number, z: number) { const r = this.roof, { d } = this.land; if (!r) return 0; let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const u = Math.floor((x + i * 6 - d.x0) * .5), v = Math.floor((d.z0 + (d.h - 1) * d.cell - z - j * 6) * .5); if (u >= 0 && v >= 0 && u < r.W && v < r.H) { s += r.a[v * r.W + u] < 215 ? 1 : 0; n++; } } return n ? s / n : 0; }

  // ---------------- trees
  private async trees() {
    const { d } = this.land, R = new Rng(700), SX = (d.w - 1) * d.cell, SZ = (d.h - 1) * d.cell, out: number[] = [], lx = this.land.look.x, lz = this.land.look.z, ks = this.firs.kinds, pick = (L: number[]) => L[R.i(L.length)];
    const add = (x: number, z: number, h: number, kind: number, girth = 1) => { const k = key(Math.floor((x - d.x0) / B), Math.floor((z - d.z0) / B)); let l = this.tb.get(k); if (!l) this.tb.set(k, l = []); l.push(out.length / TREE); out.push(x, this.land.ground(x, z) - .15, z, h, kind, girth); };
    const ok = (x: number, z: number, y: number, clear: number) => { if (y > 1606 || Math.hypot(x - lx, z - lz) < 24) return false; if (this.land.far(x, z)) return true; const g = this.land.gap(x, z); if (g.t <= clear || g.r <= 6.5 || this.land.inLot(x, z)) return false; for (const c of this.land.clearings) if (Math.hypot(x - c.x, z - c.z) < c.r) return false; return true; };
    // the canopy: old growth well apart, tall fir and hemlock between, thinning out towards the top
    const sp = 5.6; for (let z = d.z0 + 3; z < d.z0 + SZ - 3; z += sp) { await this.breathe(); for (let x = d.x0 + 3; x < d.x0 + SX - 3; x += sp) {
      const px = x + R.r(-2.5, 2.5), pz = z + R.r(-2.5, 2.5), c = this.land.green(px, pz), rock = this.land.rocky(px, pz), y = this.land.ground(px, pz);
      const forest = c.l < 74 ? 1 : c.l < 102 ? (102 - c.l) / 28 : 0, high = THREE.MathUtils.clamp((y - 1270) / 260, 0, 1), clump = fbm(px * .012, pz * .012), keep = rock ? .02 : forest * (1 - high * .55) * (.5 + clump * .75); if (R.n() > keep) continue;
      if (y < 1240 && R.n() < .24 && ok(px, pz, y, 2.9)) { const kind = pick(OLD), h = R.r(36, 52) * (y > 1150 ? .8 : 1); add(px, pz, h, kind, R.r(.9, 1.35)); }
      else if (ok(px, pz, y, 2.2)) { const kind = high > .35 ? pick(SPIRE) : pick(TALL), h = high > .35 ? R.r(6, 13) * (1.15 - high * .45) : R.r(16, 33) * (1 - high * .4) * (y > 1150 ? .85 : 1); add(px, pz, h, kind); }
    } }
    // young hemlock under the old trees; subalpine fir in clumps, and grey snags, on the open slopes up high
    for (let z = d.z0 + 5; z < d.z0 + SZ - 5; z += 8) { await this.breathe(); for (let x = d.x0 + 5; x < d.x0 + SX - 5; x += 8) {
      const px = x + R.r(-3.8, 3.8), pz = z + R.r(-3.8, 3.8), y = this.land.ground(px, pz); if (!ok(px, pz, y, 1.9)) continue; const c = this.land.green(px, pz), rock = this.land.rocky(px, pz);
      if (y < 1290 && c.l < 82) { if (R.n() < .42) add(px, pz, R.r(1.6, 9), pick(YOUNG)); }
      else if (y > 1270 && !rock && fbm(px * .03, pz * .03) > .47 && R.n() < .72) { const n = 1 + R.i(5); for (let k = 0; k < n; k++) { const qx = px + R.r(-2.6, 2.6), qz = pz + R.r(-2.6, 2.6), qy = this.land.ground(qx, qz); if (ok(qx, qz, qy, 1.5)) R.n() < .05 ? add(qx, qz, R.r(3, 8), SNAG[0]) : add(qx, qz, R.r(1.6, 7.5) * Math.max(.34, 1 - (y - 1300) / 480), pick(SPIRE)); } }
    } }
    // the giants the trail winds between
    for (let s = 60; s < 1250; s += R.r(13, 26)) { const a = this.land.heading(s), p = this.land.point(s), e = (R.n() < .5 ? -1 : 1) * R.r(3.2, 5.5), x = p.x + Math.cos(a) * e, z = p.z - Math.sin(a) * e, y = this.land.ground(x, z); if (ok(x, z, y, 2.9) && this.land.green(x, z).l < 92 && !this.land.rocky(x, z)) { const w = R.r(1.2, 1.75); this.giants.push({ x, z, s, side: e, w }); add(x, z, R.r(42, 54), pick(OLD), w); } }
    void ks; this.T = new Float32Array(out);
  }
  /** Every tree on the mountain as one picture, uploaded once. The shader drops the ones near the camera, where the models stand. */
  private pictures() {
    const n = this.T.length / TREE, g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
    const m = wild(new THREE.MeshStandardMaterial({ map: this.firs.map, alphaTest: .4, roughness: 1, envMapIntensity: .8 }), 'fir-far', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;varying vec2 vQ;varying vec3 vC;varying float vH;').replace('#include <begin_vertex>', `vec3 wc=instanceMatrix[3].xyz;vC=wc;vH=fract(sin(dot(wc.xz,vec2(12.9898,78.233)))*43758.5453);vec3 tc=normalize(vec3(cameraPosition.x-wc.x,0.,cameraPosition.z-wc.z));vec3 rt=vec3(tc.z,0.,-tc.x);float sy=instanceMatrix[1].y;vec3 transformed=(rt*position.x*sy*instanceMatrix[0].x+vec3(0.,position.y*sy,0.));vQ=position.xy;`)
        .replace('#include <project_vertex>', `vec4 mvPosition=viewMatrix*vec4(wc+transformed,1.);gl_Position=distance(wc.xz,cameraPosition.xz)<${(NEAR - 9).toFixed(1)}?vec4(2.,2.,2.,0.):projectionMatrix*mvPosition;vW=wc+transformed;`)
        .replace(/\{mat4 wm=modelMatrix;[\s\S]*?vW=[^;]*;\}/, '')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(wc+transformed,1.);').replace('#include <defaultnormal_vertex>', 'vec3 wq=instanceMatrix[3].xyz;vec3 tq=normalize(vec3(cameraPosition.x-wq.x,.01,cameraPosition.z-wq.z));vec3 transformedNormal=normalize((viewMatrix*vec4(normalize(tq*.45+vec3(tq.z,0.,-tq.x)*position.x*1.5+vec3(0.,.45+position.y*.5,0.)),0.)).xyz);')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv=(vec2(mod(aCell,${COLS}.),floor(aCell/${COLS}.))+vec2((position.x+.5)*(aCell<0.?-1.:1.),position.y))/vec2(${COLS}.,${ROWS}.);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;varying vec3 vC;varying float vH;')
        .replace('#include <map_fragment>', `{float cd=distance(vC.xz,cameraPosition.xz);if(cd<${(NEAR + 2).toFixed(1)}&&cd+hh(gl_FragCoord.xy)*9.<${NEAR.toFixed(1)})discard;}vec4 tt=texture2D(map,vMapUv);tt.rgb/=max(tt.a,.25);diffuseColor=vec4(diffuse*tt.rgb*mix(vec3(1.12,1.04,.78),vec3(.78,.94,.98),vH)*(.86+.28*fract(vH*7.3))*(.62+.5*vQ.y)*.92,tt.a);`)
        .replace('#include <emissivemap_fragment>', '#if NUM_DIR_LIGHTS>0\n{float bk=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.2,1.15,.45)*directionalLights[0].color*bk*.12;}\n#endif'); });
    // in squares of a few hundred metres, so that only the ones in view are drawn, nearest first
    const T = this.T, { d } = this.land, S = 320, sq = new Map<string, number[]>(); for (let i = 0; i < n; i++) { const k = key(Math.floor((T[i * TREE] - d.x0) / S), Math.floor((T[i * TREE + 2] - d.z0) / S)); let l = sq.get(k); if (!l) sq.set(k, l = []); l.push(i); }
    for (const L of sq.values()) { const h = g.clone(), cell = new Float32Array(L.length), q = new THREE.InstancedMesh(h, m, L.length), a = q.instanceMatrix.array as Float32Array, b = new THREE.Box3(); { const r = new Rng(L.length + 7); for (let i = L.length - 1; i > 0; i--) { const j = r.i(i + 1), t = L[i]; L[i] = L[j]; L[j] = t; } } L.forEach((i, j) => { const o = j * 16, t = i * TREE; a[o] = .5 * (.92 + .16 * hash(T[t], T[t + 2])); a[o + 5] = T[t + 3] * 1.03; a[o + 10] = 1; a[o + 12] = T[t]; a[o + 13] = T[t + 1]; a[o + 14] = T[t + 2]; a[o + 15] = 1; cell[j] = T[t + 4]; b.expandByPoint(this.v.set(T[t], T[t + 1], T[t + 2])); b.expandByPoint(this.v.setY(T[t + 1] + T[t + 3])); }); h.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1)); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); q.boundingSphere.radius += 14; q.userData.n = L.length; this.root.add(q); this.far.push(q); }
  }
  far: THREE.InstancedMesh[] = []; private v = new V();
  /** The outline of a tree, one flat picture that turns to face the sun: a true shadow for two triangles. */
  private shape(kind: number) { const K = this.firs.kinds[kind], w = K.h * 1.03, g = new THREE.PlaneGeometry(w * .5, w).translate(0, w / 2, 0), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (kind % COLS + u.getX(i)) / COLS, (Math.floor(kind / COLS) + u.getY(i)) / ROWS); return g; }
  /** Models near the camera: every bough close up, a lighter tree further out, and a shadow from each. */
  private models() {
    const F = this.firs, dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: F.map, alphaTest: .4, side: THREE.DoubleSide }), mk = (g: THREE.BufferGeometry, m: THREE.Material, max: number, sh = false, leaf = false) => { const q = new THREE.InstancedMesh(g, m, max); q.count = 0; q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = !sh; if (sh) { q.layers.set(SHADOW_ONLY); if (leaf) q.customDepthMaterial = dm; } this.root.add(q); return q; };
    this.near = F.kinds.map((k, i) => { const w = F.woodM[F.bark(i)]; return { full: [mk(k.wood, w, 90), mk(k.leaf, F.leafM, 90)], mid: [mk(k.wood1, w, 420), mk(k.leaf1, F.leafM, 420)], sh: [mk(this.shape(i), F.leafM, 420, true, true)], n: [0, 0, 0] as [number, number, number] }; });
  }
  /** Puts models round the camera. A crown the camera is in, a trunk right beside it, and a tree standing between the camera and what it looks at (f) are left out; their shadows stay. */
  private drawNear(c: THREE.Vector3, f: THREE.Vector3) {
    const wx = this.dir.x, wz = this.dir.z, cs = this.cone;
    const { d } = this.land, T = this.T, R = NEAR + 2, bi = Math.floor((c.x - d.x0) / B), bj = Math.floor((c.z - d.z0) / B), n = Math.ceil(R / B), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V(), P = new V(), Y = new V(0, 1, 0), fx = f.x - c.x, fz = f.z - c.z, fl = fx * fx + fz * fz;
    for (const N of this.near) N.n = [0, 0, 0]; const sd = G.world.sky.dir, sunQ = new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(sd.x, sd.z)), W = new THREE.Matrix4();
    for (let j = bj - n; j <= bj + n; j++) for (let i = bi - n; i <= bi + n; i++) { const L = this.tb.get(key(i, j)); if (!L) continue;
      for (const t of L) { const o = t * TREE, dd = Math.hypot(T[o] - c.x, T[o + 2] - c.z); if (dd > R) continue; const kd = T[o + 4], N = this.near[kd], K = this.firs.kinds[kd], h = T[o + 3], sy = h / K.h, sx = sy * (.92 + .16 * hash(T[o], T[o + 2])) * (K.h > 40 ? T[o + 5] ** .5 : 1), k = N.n; Q.setFromAxisAngle(Y, (t * 1.7) % 6.283); M.compose(P.set(T[o], T[o + 1], T[o + 2]), Q, S.set(sx, sy, sx));
        if (k[2] < 420 && dd < 86 && (h < 14 || hash(T[o] * 3.1, T[o + 2] * 1.7) < .5 || dd < 7)) { /* half the tall trees throw no shadow, so patches of sun reach the floor */ W.compose(P, sunQ, S); for (const m of N.sh) m.setMatrixAt(k[2], W); k[2]++; }
        const kept = !!this.keep && Math.abs(T[o] - this.keep.x) + Math.abs(T[o + 2] - this.keep.z) < .1, from = K.h > 20 ? .24 * h : 0, crown = Math.max(.5, sx * K.cr * .9), tr = K.r * sx * 1.7 + .35, rel = c.y - T[o + 1], reach = rel > from ? crown * Math.max(.15, 1 - (rel - from) / Math.max(1, h - from)) : tr; if (rel < h + 1 && rel > -2 && dd < reach && !kept) continue;
        if (fl > 1 && !kept) { const u = Math.max(0, Math.min(.96, ((T[o] - c.x) * fx + (T[o + 2] - c.z) * fz) / fl)), qx = c.x + fx * u, qz = c.z + fz * u, qy = c.y + (f.y - c.y) * u - T[o + 1]; if (u > 0 && qy > -1 && qy < h && Math.hypot(T[o] - qx, T[o + 2] - qz) < (qy > from ? crown * .6 * Math.max(.2, 1 - (qy - from) / Math.max(1, h - from)) : tr)) continue; }
        { const w = K.cr * sx + 1.5; if (dd > w + 2 && (T[o] - c.x) * wx + (T[o + 2] - c.z) * wz < dd * cs - w) continue; }
        if (dd < FULL + (K.h > 40 ? 14 : 0) && k[0] < 90) { for (const m of N.full) m.setMatrixAt(k[0], M); k[0]++; } else if (k[1] < 420) { for (const m of N.mid) m.setMatrixAt(k[1], M); k[1]++; } } }
    for (const N of this.near) ([[N.full, N.n[0]], [N.mid, N.n[1]], [N.sh, N.n[2]]] as const).forEach(([L, c]) => { for (const m of L) { m.count = c; m.visible = c > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, c * 16); m.instanceMatrix.needsUpdate = true; } });
  }

  // ---------------- the forest floor, the rocks and the trail
  private put(name: string, x: number, z: number, s: number, yaw: number, pitch = 0, len = 1, tint = .5, sink = 0) { const { d } = this.land, k = key(Math.floor((x - d.x0) / B), Math.floor((z - d.z0) / B)), L = this.L[name].data; let a = L.get(k); if (!a) L.set(k, a = []); const y = this.land.ground(x, z); if (SOFT.has(name)) { const e = .4 * s, q = Math.max(this.land.ground(x + e, z), this.land.ground(x - e, z)) - Math.min(this.land.ground(x + e, z), this.land.ground(x - e, z)), w = Math.abs(this.land.ground(x, z + e) - this.land.ground(x, z - e)); sink += Math.min(.4 * s, Math.hypot(q, w) * .42); }
    a.push(x, y - sink, z, s, yaw, pitch, len, tint); }
  /** A block set by hand, for the crag and for scenes. */ rock(x: number, z: number, s: number, yaw: number, pitch = 0, len = 1, sink = 0) { this.put('talus', x, z, s, yaw, pitch, len, hash(x, z), sink); }
  private async place() {
    const { d } = this.land, R = new Rng(701), SX = (d.w - 1) * d.cell, SZ = (d.h - 1) * d.cell, lx = this.land.look.x, lz = this.land.look.z, gy = (x: number, z: number) => this.land.ground(x, z);
    const open = (x: number, z: number, m: number) => { for (const c of this.land.clearings) if (Math.hypot(x - c.x, z - c.z) < c.r + m) return false; return true; };
    const free = (x: number, z: number, t: number) => { if (Math.hypot(x - lx, z - lz) < 6) return false; if (this.land.far(x, z)) return true; const g = this.land.gap(x, z); return g.t > t && g.r > 3.6 && !this.land.inLot(x, z) && open(x, z, -.6); };
    const slope = (x: number, z: number) => Math.hypot(gy(x + 1, z) - gy(x - 1, z), gy(x, z + 1) - gy(x, z - 1)) / 2;
    // the floor, on a fine grid in patches, along the corridor the hike and its shots use
    for (let z = d.z0 + 1; z < d.z0 + SZ - 1; z += 1.25) { await this.breathe(); for (let x = d.x0 + 1; x < d.x0 + SX - 1; x += 1.25) {
      const px = x + R.r(-.6, .6), pz = z + R.r(-.6, .6); if (this.land.far(px, pz)) continue; const g = this.land.gap(px, pz); if (g.t > 100 && g.r > 45) continue; const y = gy(px, pz); if (y > 1618 || !free(px, pz, .82)) continue;
      const c = this.land.green(px, pz), forest = c.l < 84, p = fbm(px * .055, pz * .055), p2 = fbm(px * .09 + 40, pz * .09), edge = g.t < 6 ? 1.5 : g.t < 40 ? 1 : .5, r = R.n() / edge, t = R.n(), yaw = R.n() * 6.28;
      if (this.land.rocky(px, pz)) { if (r < .05) this.put('grass', px, pz, R.r(.25, .5), yaw, 0, 1, t); else if (r < .1) this.put('fall', px, pz, R.r(.3, .6), yaw, 0, 1, t); continue; }
      if (y < 1260 && forest) {
        if (p > .52 && r < .34) this.put('sword', px, pz, R.r(.9, 1.75), yaw, R.r(-.1, .1), 1, t); else if (p > .4 && r < .24) this.put('lady', px, pz, R.r(.9, 1.6), yaw, R.r(-.1, .1), 1, t);
        else if (p2 > .5 && r < .2) this.put('huckle', px, pz, R.r(.6, 1.5), yaw, 0, 1, t); else if (p2 < .4 && r < .16) this.put('salal', px, pz, R.r(.4, .9), yaw, 0, 1, t); else if (r < .5 && g.t < 26) this.put('bunch', px, pz, R.r(.55, 1), yaw, 0, 1, t); else if (r < .53) this.put('moss', px, pz, R.r(.3, 1.5), yaw, R.r(-.2, .2), 1, t, .1);
      } else if (y < 1470) {
        if (p > .5 && r < .24) this.put('fall', px, pz, R.r(.45, 1.15), yaw, 0, 1, t); else if (p > .42 && r < .1) this.put('huckle', px, pz, R.r(.4, .9), yaw, 0, 1, t); else if (p2 > .62 && r < .16) this.put('ash', px, pz, R.r(1, 2.2), yaw, 0, 1, t);
        else if (!forest && r < .3) this.put(p2 > .5 ? 'grass' : 'heather', px, pz, R.r(.3, .6), yaw, 0, 1, t); else if (r < .36) this.put('bear', px, pz, R.r(.5, .9), yaw, 0, 1, t); else if (forest && r < .46) this.put('lady', px, pz, R.r(.6, 1), yaw, 0, 1, t);
      } else if (r < .42 * (p + .35)) this.put('heather', px, pz, R.r(.28, .5), yaw, 0, 1, t); else if (p > .5 && r < .5) this.put('fall', px, pz, R.r(.3, .6), yaw, 0, 1, t); else if (r < .52) this.put('grass', px, pz, R.r(.25, .5), yaw, 0, 1, t);
    } }
    await this.breathe();
    // windfall across the slope, and stumps from the logging long ago on the lower mountain
    for (let i = 0; i < 15000; i++) { const px = d.x0 + R.n() * SX, pz = d.z0 + R.n() * SZ; if (this.land.far(px, pz)) continue; const y = gy(px, pz); if (y > 1420 || this.land.green(px, pz).l > 84 || this.land.rocky(px, pz)) continue;
      if (R.n() < .6) { const L = R.r(5, 19), yaw = R.n() * 6.28, ax = Math.cos(yaw) * L / 2, az = -Math.sin(yaw) * L / 2; if (!free(px + ax, pz + az, 2.6) || !free(px - ax, pz - az, 2.6) || !free(px, pz, 2.6)) continue; this.put('log', px, pz, R.r(.28, .7), yaw, Math.atan2(gy(px + ax, pz + az) - gy(px - ax, pz - az), L), L, R.n(), .08); }
      else if (y < 1250 && free(px, pz, 2.4)) this.put('stump', px, pz, R.r(1, 2.3), R.n() * 6.28, 0, R.r(.8, 2.4), R.n(), .05); }
    await this.breathe();
    // talus: the mapped scree and bare rock, and blocks strewn over the open upper mountain
    for (const r of d.rock) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of r.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const st = r.k === 'scree' ? 1.35 : 2.6;
      for (let z = z0; z < z1; z += st) { await this.breathe(); for (let x = x0; x < x1; x += st) { const px = x + R.r(-.7, .7), pz = z + R.r(-.7, .7); if (!this.land.rocky(px, pz) || Math.hypot(px - lx, pz - lz) < 9) continue; const s = r.k === 'scree' ? R.r(.5, 1.7) * (R.n() < .14 ? 1.9 : 1) : R.r(.9, 3.4); if (this.land.gap(px, pz).t < s * .5 + .62 || !open(px, pz, s * .4)) continue; this.put('talus', px, pz, s, R.n() * 6.28, R.r(-.35, .35), R.r(.85, 1.3), R.n(), s * .08); } } }
    for (let i = 0; i < 64000; i++) { if ((i & 4095) === 0) await this.breathe(); const px = d.x0 + R.n() * SX, pz = d.z0 + R.n() * SZ, y = gy(px, pz); if (y < 1170 || Math.hypot(px - lx, pz - lz) < 9) continue; const c = this.land.green(px, pz), bare = c.l > 85 ? 1 : .16, s = R.r(.35, 1.4) * (R.n() < .14 ? 2.5 : 1) * (slope(px, pz) > .7 ? 1.3 : 1); if (R.n() > bare * Math.min(1, (y - 1170) / 220) || this.land.gap(px, pz).t < s * .55 + .6 || !open(px, pz, s * .5)) continue; this.put('talus', px, pz, s, R.n() * 6.28, R.r(-.3, .3), R.r(.85, 1.3), R.n(), s * .1); }
    await this.breathe();
    // the summit: a heap of great split blocks, thickest near the top, leaning on the crag under the lookout
    { const L = this.land.look, sa = Math.atan2(L.stair.x - lx, L.stair.z - lz); for (let i = 0; i < 3000; i++) { const r = 5.4 + Math.pow(R.n(), 1.6) * 130, a = R.n() * 6.283, px = lx + Math.sin(a) * r, pz = lz + Math.cos(a) * r, s = (r < 24 ? R.r(1.5, 4.2) : R.r(1, 3.4)) * (1 - r / 420), g = gy(px, pz), da = Math.abs(Math.atan2(Math.sin(a - sa), Math.cos(a - sa))); if (g < 1490 || this.land.gap(px, pz).t < s * .55 + .75 || !open(px, pz, s * .4) || (r < 13 && da * r < s * .55 + 1.1)) continue; if (g + s * .34 > L.y - .35 && r < 13) continue; this.put('talus', px, pz, s, R.n() * 6.28, R.r(-.4, .4), R.r(1, 1.5), R.n(), s * R.r(.18, .36)); } }
    await this.breathe();
    // the trail itself: stones bedded in the tread, roots across it in the forest, blocks along the edge up high
    let bar = 30; for (let s = 6; s < this.land.len - 6; s += .8) { if ((s | 0) % 200 === 0) await this.breathe(); const q = this.land.point(s), dir = this.land.heading(s), x = q.x, z = q.z, y = q.y, ox = Math.cos(dir), oz = -Math.sin(dir), side = R.r(-.85, .85), forest = this.land.green(x, z).l < 84, up = y > 1290, rk = this.land.rocky(x, z);
      if (!open(x, z, .5)) continue; const n = up || rk ? 2 : 1; for (let k = 0; k < n; k++) if (R.n() < (up || rk ? .6 : .42)) { const e = k ? R.r(-1, 1) : side, u = R.r(-.4, .4); this.put('pebble', x + ox * e + oz * -u, z + oz * e + ox * u, R.r(.12, up || rk ? .5 : .34), R.n() * 6.28, R.r(-.15, .15), 1, R.n(), .035); }
      if (forest && !up && R.n() < .11) this.put('root', x, z, R.r(.8, 1.5), dir + Math.PI / 2 * 0 + R.r(-.5, .5), 0, 1, R.n(), .015);
      if (up && R.n() < .1) { const e = (R.n() < .5 ? -1 : 1) * R.r(1.3, 2.4), b = R.r(.5, 1.5); this.put('talus', x + ox * e * (1 + b * .3), z + oz * e * (1 + b * .3), b, R.n() * 6.28, R.r(-.2, .2), 1, R.n(), b * .12); } bar = s; }
    void bar;
  }
  /** Fills one layer with what lies within its radius of the camera. */
  private fill(name: string, c: THREE.Vector3) {
    const { d } = this.land, L = this.L[name], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new V(), P = new V(), col = new THREE.Color(), bi = Math.floor((c.x - d.x0) / B), bj = Math.floor((c.z - d.z0) / B), n = Math.ceil(L.R / B), nv = L.vars.length, cn = L.vars.map(() => 0), cf = L.vars.map(() => 0), O = L.vars.map(X => X.all ??= [mkAll(L.max), mkAll(X.far ? L.max : 0)]), R2 = L.R * L.R, N2 = L.Rn * L.Rn, talus = name === 'talus' || name === 'shade', inv = 1 / L.R;
    for (let j = bj - n; j <= bj + n; j++) for (let i = bi - n; i <= bi + n; i++) { const a = L.data.get(key(i, j)); if (!a) continue;
      for (let o = 0; o < a.length; o += ST) { const dx = a[o] - c.x, dz = a[o + 2] - c.z, d2 = dx * dx + dz * dz, s = a[o + 3]; if (d2 > R2) continue; if (talus && ((s < 1.5 && d2 > 190 * 190) || (s < 1 && d2 > 110 * 110) || (s < .7 && d2 > 55 * 55))) continue;
        const v = (o / ST) % nv, X = L.vars[v], isF = !!X.far && d2 > N2 * (talus ? Math.max(1, s * s * .6) : 1), cnt = isF ? cf : cn; if (cnt[v] >= L.max) continue; E.set(a[o + 5], a[o + 4], 0); Q.setFromEuler(E);
        // plants sink away at the rim instead of popping
        const q = talus || name === 'log' || name === 'stump' || name === 'moss' ? 1 : Math.min(1, (1 - Math.sqrt(d2) * inv) * 5 + .15);
        if (name === 'log') { Q.setFromEuler(E.set(0, a[o + 4], a[o + 5], 'YXZ')); S.set(a[o + 6], s, s); } else if (name === 'stump') S.set(s, a[o + 6], s); else if (talus) S.set(s * a[o + 6], s, s / Math.sqrt(a[o + 6])); else S.set(s, s * q, s); M.compose(P.set(a[o], a[o + 1] + (name === 'log' ? s * .78 : 0), a[o + 2]), Q, S); E.order = 'YXZ';
        L.tint(a[o + 7], col); const A = O[v][isF ? 1 : 0], k = cnt[v]++; M.toArray(A.m, k * 16); col.toArray(A.c, k * 3); void X; } }
    O.forEach((p, v) => { p[0].n = cn[v]; p[1].n = cf[v]; }); this.view(name, c);
  }
  /** Which way the camera looks, and how wide: only what it can see is drawn. What throws a shadow is also kept all round, close by. */ private dir = new V(0, 0, 1); private cone = -1; private lastD = new V(9, 0, 0);
  private view(name: string, c: THREE.Vector3) {
    const L = this.L[name], dx = this.dir.x, dz = this.dir.z, cs = this.cone, big = name === 'log' ? 11 : name === 'talus' || name === 'shade' ? 4 : 2.5;
    L.vars.forEach((X, v) => { if (X.all) for (const [m, A] of [[X.near, X.all[0]], [X.far, X.all[1]]] as const) if (m) { let k = 0; const O = m.instanceMatrix.array as Float32Array, K = m.instanceColor!.array as Float32Array, keep = m.castShadow ? 34 : 3; for (let i = 0; i < A.n; i++) { const o = i * 16, x = A.m[o + 12] - c.x, z = A.m[o + 14] - c.z, q = Math.sqrt(x * x + z * z); if (q > keep && x * dx + z * dz < q * cs - big) continue; for (let j = 0; j < 16; j++) O[k * 16 + j] = A.m[o + j]; K[k * 3] = A.c[i * 3]; K[k * 3 + 1] = A.c[i * 3 + 1]; K[k * 3 + 2] = A.c[i * 3 + 2]; k++; } m.count = k; m.visible = k > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor!.clearUpdateRanges(); m.instanceColor!.addUpdateRange(0, k * 3); m.instanceColor!.needsUpdate = true; } });
  }
  /** Trunks, logs and stumps near the player are solid, and so is every block big enough to climb on. */
  private solid(p: THREE.Vector3) {
    const { d } = this.land, near = new Set<string>(), pi = Math.floor((p.x - d.x0) / B), pj = Math.floor((p.z - d.z0) / B), C = G.R.ColliderDesc, T = this.T, Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), mk = (c: RAPIER.ColliderDesc, g: number) => G.phys.createCollider(c.setCollisionGroups(grp(g, 0xffff)).setFriction(.9));
    for (let j = pj - 1; j <= pj + 1; j++) for (let i = pi - 1; i <= pi + 1; i++) { const k = key(i, j); near.add(k); if (this.bodies.has(k)) continue; const L: RAPIER.Collider[] = [];
      for (const t of this.tb.get(k) ?? []) { const o = t * TREE, K = this.firs.kinds[T[o + 4]], h = Math.min(4, T[o + 3] * .5), r = Math.max(.07, K.r * T[o + 3] / K.h * (K.h > 40 ? T[o + 5] ** .5 * 1.12 : 1)); L.push(mk(C.cylinder(h / 2, r).setTranslation(T[o], T[o + 1] + h / 2, T[o + 2]), CG.PROP)); }
      const lg = this.L.log.data.get(k) ?? []; for (let o = 0; o < lg.length; o += ST) { const s = lg[o + 3]; Q.setFromEuler(E.set(0, lg[o + 4], lg[o + 5], 'YXZ')); L.push(mk(C.cuboid(lg[o + 6] / 2, s * .82, s * .82).setTranslation(lg[o], lg[o + 1] + s * .78, lg[o + 2]).setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }), CG.BUILD)); }
      const sp = this.L.stump.data.get(k) ?? []; for (let o = 0; o < sp.length; o += ST) L.push(mk(C.cylinder(sp[o + 6] * .42, sp[o + 3] * .46).setTranslation(sp[o], sp[o + 1] + sp[o + 6] * .42, sp[o + 2]), CG.BUILD));
      this.bodies.set(k, L); }
    for (const [k, L] of this.bodies) if (!near.has(k)) { for (const c of L) G.phys.removeCollider(c, false); this.bodies.delete(k); }
    // blocks: real hulls within a few steps, a few at a time
    if (p.distanceToSquared(this.rockAt) > 9 || this.more) { this.rockAt.copy(p); this.more = false; const keep = new Set<string>(); let made = 0;
      for (let j = pj - 1; j <= pj + 1; j++) for (let i = pi - 1; i <= pi + 1; i++) { const a = this.L.talus.data.get(key(i, j)); if (!a) continue; for (let o = 0; o < a.length; o += ST) { const s = a[o + 3]; if (s < .55) continue; const q = Math.hypot(a[o] - p.x, a[o + 2] - p.z) - s * .6; if (q > 15) continue; const id = i + '_' + j + '_' + o; keep.add(id); if (this.rocks.has(id)) continue; if (made > 14) { this.more = true; continue; } made++;
        const H = this.hulls[(o / ST) % this.hulls.length], w = new Float32Array(H.length), sx = s * a[o + 6], sz = s / Math.sqrt(a[o + 6]); for (let k = 0; k < H.length; k += 3) { w[k] = H[k] * sx; w[k + 1] = H[k + 1] * s; w[k + 2] = H[k + 2] * sz; } const c = C.convexHull(w); if (!c) continue; Q.setFromEuler(E.set(a[o + 5], a[o + 4], 0, 'YXZ')); this.rocks.set(id, mk(c.setTranslation(a[o], a[o + 1], a[o + 2]).setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }), CG.BUILD)); } }
      for (const [k, c] of this.rocks) if (!keep.has(k) && !this.more) { G.phys.removeCollider(c, false); this.rocks.delete(k); } }
  }
  private more = false;
  /** Every frame while the mountain is shown: c is the camera, f what it looks at, p the player. */
  update(c: THREE.Vector3, f: THREE.Vector3, p: THREE.Vector3) {
    // the view cone on the ground: half the picture's width and a margin that covers the turn between two updates; looking steeply up or down opens it to everything
    { const m = G.cam, e = m.matrixWorld.elements, l = Math.hypot(e[8], e[10]), half = Math.atan(Math.tan(m.fov * Math.PI / 360) * Math.hypot(m.aspect, 1)); this.dir.set(-e[8] / (l || 1), 0, -e[10] / (l || 1)); this.cone = l < .62 ? -1 : Math.cos(Math.min(3.1, half / l + .2)); }
    const turn = this.dir.dot(this.lastD) < .9925 || Math.abs(this.cone - this.lastC) > .06; if (turn) { this.lastD.copy(this.dir); this.lastC = this.cone; for (const k of Object.keys(this.L)) this.view(k, c); }
    // pictures: nearest squares first, so the trees behind them cost little; far off a few trees stand for many
    if (turn || c.distanceToSquared(this.lastP) > 400) { this.lastP.copy(c); for (const q of this.far) { const b = q.boundingSphere!, e = Math.max(0, Math.hypot(c.x - b.center.x, c.z - b.center.z) - b.radius); q.renderOrder = 10 + e * .01; q.count = Math.ceil(q.userData.n * Math.max(.3, 1 - Math.max(0, e - 350) / 1300)); (q.material as THREE.Material).side = THREE.FrontSide; } }
    if (turn || c.distanceToSquared(this.lastT) > .3 || f.distanceToSquared(this.lastF) > .3) { this.lastT.copy(c); this.lastF.copy(f); this.drawNear(c, f); } this.solid(p); const q = c.distanceTo(this.last);
    if (q > 30) { this.last.copy(c); this.queue = []; for (const k of Object.keys(this.L)) this.fill(k, c); } else if (q > 3.5 && !this.queue.length) { this.last.copy(c); this.at.copy(c); this.queue = Object.keys(this.L); } if (this.queue.length) this.fill(this.queue.shift()!, this.at);
  }
  private lastC = 9; private lastP = new V(1e9, 0, 1e9);
  /** After a cut or a teleport. */ jump() { this.last.set(1e9, 0, 1e9); this.lastT.set(1e9, 0, 1e9); this.lastF.set(1e9, 0, 1e9); this.rockAt.set(1e9, 0, 1e9); }
  clear() { for (const L of this.bodies.values()) for (const c of L) G.phys.removeCollider(c, false); this.bodies.clear(); for (const c of this.rocks.values()) G.phys.removeCollider(c, false); this.rocks.clear(); }
}
