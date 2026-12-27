/** Streams the city in 128 m chunks around the player: near chunks carry colliders and detail, far chunks are light. */
import * as THREE from 'three';
import { readGrid } from '../../server/grid.js';
import type RAPIER from '@dimforge/rapier3d-compat';
import { AVE_TEXT } from './avedata';
import { FRONT } from './ud/shops';
import { Terrain, Relief, hash, type WorldMeta, type Poi, type RegEntry, type ChunkData, type BData } from './types';
import { Materials, loadPhotos } from './materials';
import { KM, Pool } from './kit';
import { propKits } from './props';
import { UV } from './uv/ids';
import { UV_SOLID } from './uv/props';
import { UD_SOLID } from './ud/props';
import { Trees } from './trees';
import { Ambience } from './ambience';
import { Grass } from './grass';
import { Far } from './far';
import { view, SHADOW_ONLY } from '../core/lod';
import { Sky } from './sky';
import { ZONE, inside } from './bounds';
import { buildLandmarks, REPLACED, type Landmark } from './landmarks';
import { holes } from './loop/heads';
import type { GenReq, GenRes } from './gen.worker';
import { SITE, SITE_PHOTO, SITE_SKIP, atSite, hillMat, hillMesh, loadSite, siteLandmarks } from './site';
import { loadModel } from '../core/assets';

/** Collision groups: high 16 bits membership, low 16 bits filter. */
export const CG = { TERRAIN: 1, BUILD: 2, CHAR: 8, CAR: 16, PROP: 32, /** Rooms inside a building, which only count for someone who is in them. */ ROOM: 64, /** Loose bodies. */ RAG: 128 };
/** A loose prop standing in the world: what it is, where, and the chunk it belongs to. */
export interface Prop { n: string; x: number; z: number; key: string }
const pid = (n: string, x: number, z: number) => `${n}:${x.toFixed(1)}:${z.toFixed(1)}`;
export const grp = (m: number, f: number) => ((m << 16) | f) >>> 0;
interface Chunk { key: string; cx: number; cz: number; near: boolean; group: THREE.Group; arch?: THREE.Mesh; ground: THREE.Mesh; tex: THREE.DataTexture[]; bodies: RAPIER.Collider[]; data: ChunkData; ranges: number[]; res: GenRes; hiddenB: number[] }
const CH = 128, key = (x: number, z: number) => x + '_' + z;
const SIGNC = ['#7a2230', '#1f5c4d', '#254a7c', '#8a4b1c', '#4b2e83', '#2c2f33', '#8c6a1a', '#5a2c52', '#1f6c7a', '#9c3a24'];

export class World {
  grass!: Grass; far = new Far();
  T!: Terrain; meta!: WorldMeta; mats = new Materials(); sky!: Sky; trees!: Trees; /** Falling petals and leaves, and birds. */ amb!: Ambience; chunks = new Map<string, Chunk>(); pois: Poi[] = []; reg: RegEntry[] = []; bmeta = new Map<number, BData>(); landmarks: Landmark[] = [];
  private ws: Worker[] = []; private pend = new Map<string, { near: boolean; w: number }>(); private load = [0, 0, 0]; private exists = new Set<string>(); private nid = 0; private done: GenRes[] = []; private pools: Record<string, Pool> = {}; private scatter: Pool[] = []; private signs = new Map<string, GenReq['signs']>(); private lmBody = new Map<string, RAPIER.Collider[]>();
  private jets?: { m: THREE.Points; y: number }; view = 900; nearD = 100; /** True while the player is on Mount Pilchuck, an hour from campus: no streets are asked for. */ peak = false; parked: Pool[] = []; parkedItems = new Map<string, [number, number, number][]>(); onChunk?: (c: Chunk, near: boolean) => void; onDrop?: (k: string) => void;
  constructor(public scene: THREE.Scene, public r: THREE.WebGLRenderer, public phys: RAPIER.World, public R: typeof RAPIER) { }

  /** The shrub whose branches reach within r of a point, if any: [x, z, size]. */
  /** Props that somebody has picked up, by kind and place. They stay away when their chunk is built again. */ private lifted = new Set<string>();
  /** The nearest prop of the given kinds that is still standing. */
  loose(x: number, y: number, z: number, r: number, kinds: Record<string, unknown>): Prop | null { let b: Prop | null = null, bd = r; for (const n in this.pools) if (n in kinds) { const pad = n === 'bench' || n === 'picnic' ? .7 : .2; for (const [key, a] of this.pools[n].items) for (let i = 0; i < a.length; i += 8) { const d = Math.hypot(a[i] - x, a[i + 2] - z) - pad; if (d < bd && a[i + 4] > 0 && Math.abs(a[i + 1] - y) < 1.5) { bd = d; b = { n, x: a[i], z: a[i + 2], key }; } } } return b; }
  /** Takes a prop out of the world, or puts it back. */
  hide(p: Prop, gone: boolean) { const id = pid(p.n, p.x, p.z); if (!p.key) return; if (gone) this.lifted.add(id); else this.lifted.delete(id); const a = this.pools[p.n]?.items.get(p.key); if (a) for (let i = 0; i < a.length; i += 8) if (Math.abs(a[i] - p.x) < .05 && Math.abs(a[i + 2] - p.z) < .05) a[i + 4] = gone ? 0 : 1; for (const b of this.chunks.get(p.key)?.bodies ?? []) { const t = b.translation(); if (Math.abs(t.x - p.x) < .05 && Math.abs(t.z - p.z) < .05) b.setEnabled(!gone); } }
  /** Every kind of prop, for loose(). */ get propKinds(): Record<string, unknown> { return this.pools; }
  /** Pulls up the nearest tree within r: a loose copy to throw about, and put() to plant it again. */
  uproot(x: number, y: number, z: number, r: number) {
    const t = this.trees.find(x, y, z, r); if (!t) return null; const body = (on: boolean) => { for (const b of this.chunks.get(t.key)?.bodies ?? []) { const q = b.translation(); if (Math.abs(q.x - t.x) < .05 && Math.abs(q.z - t.z) < .05) b.setEnabled(on); } }, l = this.trees.copy(t); t.it[t.i + 3] = 0; body(false);
    return { o: l.o, free: l.free, x: t.x, y: t.y, z: t.z, h: t.h, put: () => { t.it[t.i + 3] = t.h; body(true); } };
  }
  propMeshes(n: string) { return this.pools[n].meshes; }
  bush(x: number, z: number, r = .5): [number, number, number] | null { for (let t = 0; t < 4; t++) for (const a of this.scatter[t]?.items.values() ?? []) for (let i = 0; i < a.length; i += 8) { const d = Math.hypot(a[i] - x, a[i + 2] - z); if (d < r + a[i + 4] * .6) return [a[i], a[i + 2], a[i + 4]]; } return null; }
  async init(progress: (p: number, s: string) => void) {
    const J = (f: string) => fetch('data/' + f).then(r => { if (!r.ok) throw new Error(`Missing game data: ${f}`); return r.json(); });
    progress(.05, 'Reading the survey maps'); const B = (f: string) => fetch('data/' + f).then(r => r.arrayBuffer()), [meta, allPois, reg, tb, ob, info, rb] = await Promise.all([J('world.json'), J('pois.json'), J('registry.json'), B('terrain.bin'), B('outer.bin'), J('far.json'), B('far.bin')]), o16 = readGrid(ob), rel = new Relief(info, Int32Array.from(new Int16Array(rb), v => v < -1000 ? v + 65536 : v));
    const pois: Poi[] = allPois.filter((p: Poi) => !FRONT.has(p.b) && !UV.has(p.b)); this.meta = meta; this.pois = pois; this.reg = reg; const h = readGrid(tb); this.T = new Terrain(meta, h, o16, rel); for (const [x, z] of meta.chunks) this.exists.add(key(x, z));
    pois.forEach((p: Poi, i: number) => { const k = key(Math.floor((p.x - p.nx) / CH), Math.floor((p.z - p.nz) / CH)); (this.signs.get(k) ?? this.signs.set(k, []).get(k)!).push({ b: p.b, x: p.x, z: p.z, nx: p.nx, nz: p.nz, c: SIGNC[(hash(i, 2) * SIGNC.length) | 0], i }); });
    progress(.15, 'Mixing concrete and brick'); await this.mats.load(Math.min(8, this.r.capabilities.getMaxAnisotropy()), [...pois.map(p => ({ n: p.n, f: -1 })), ...AVE_TEXT]);
    progress(.45, 'Planting trees'); const tl = new THREE.TextureLoader(), bark = await Promise.all(['bark', 'bark2'].map(n => tl.loadAsync(`assets/tex/${n}.webp`))); for (const b of bark) { b.wrapS = b.wrapT = THREE.RepeatWrapping; b.colorSpace = THREE.SRGBColorSpace; b.anisotropy = 4; }
    this.sky = new Sky(this.scene, this.r, meta.lake, this.far.scene); await Promise.all([loadPhotos(this.r), this.far.init(meta, this.T, info, (x, z) => this.exists.has(key(Math.floor(x / CH), Math.floor(z / CH))))]); (this.sky.water.material as THREE.ShaderMaterial).uniforms.mask.value = this.far.mask; this.trees = new Trees(this.scene, this.r, bark, await Trees.models()); this.grass = new Grass(this.scene, this); this.amb = new Ambience(this.scene, this.trees, (x, z) => this.T.at(x, z));
    progress(.55, 'Bolting down street furniture'); for (const [n, p] of Object.entries(propKits())) this.pools[n] = new Pool(this.scene, [{ g: p.k.geo(), m: KM }], p.max, p.dist);
    const sc = await Promise.all(['shrub_01', 'shrub_02', 'shrub_03', 'shrub_04', 'fern_02'].map(n => loadModel(n))); this.scatter = sc.map((m, i) => new Pool(this.scene, m.parts, i === 4 ? 260 : 300, i === 4 ? 38 : 62, false));
    for (let i = 0; i < 3; i++) { const w = new Worker(new URL('./gen.worker.ts', import.meta.url), { type: 'module' }); w.postMessage({ init: true, meta, h, o: o16, ri: info, rd: rel.d, aveSign: pois.length, base: new URL('./', location.href).href }); w.onmessage = e => { this.load[i]--; if (e.data.error) { console.error('chunk', e.data.error); /* a dropped download is asked for again */ const k = key(e.data.cx, e.data.cz); setTimeout(() => this.pend.delete(k), 2000); return; } this.done.push(e.data); }; this.ws.push(w); }
    progress(.65, 'Raising the landmarks'); const arts: { n: string; x: number; z: number; r: number }[] = []; for (const n of ['0_1', '0_2', '-1_1', '-2_1', '-3_1']) void n;
    for (const p of meta.places as { n: string; x: number; z: number }[]) if (ART.test(p.n)) arts.push({ ...p, r: hash(p.x | 0, p.z | 0) * 6.28 });
    this.landmarks = buildLandmarks(this.T, this.mats.arch, arts, { x: -161, z: 464.3 }, this.mats.classic, pois.length); for (const l of this.landmarks) { l.obj.visible = false; this.scene.add(l.obj); if (l.obj.userData.fountain !== undefined) this.mkJets(l.x, l.obj.userData.fountain, l.z); }
  }
  private mkJets(x: number, y: number, z: number) {
    const n = 9000, p = new Float32Array(n * 3), v = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = i < 3600, a = Math.random() * 6.28, rg = (i % 24) / 24 * 6.283; p.set(c ? [0, 0, 0] : [Math.cos(rg) * 15, 0, Math.sin(rg) * 15], i * 3); const s = c ? Math.random() ** 1.6 * 1.5 : .4; v.set(c ? [Math.cos(a) * s, 15.5 + Math.random() * 2, Math.sin(a) * s, Math.random()] : [-Math.cos(rg) * 3 + (Math.random() - .5) * .5, 7 + Math.random(), -Math.sin(rg) * 3 + (Math.random() - .5) * .5, Math.random()], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('v', new THREE.BufferAttribute(v, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 25);
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, l: { value: 1 } }, vertexShader: 'attribute vec4 v;uniform float t;varying float a;varying float up;void main(){float T=2.*v.y/9.81,k=fract(t/T+v.w)*T;vec3 p=position+vec3(v.x*k,v.y*k-4.905*k*k,v.z*k);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp((95.+190.*k)/-q.z,2.,60.);a=(.3-.07*k)*clamp((95.+190.*k)/-q.z/5.,.45,1.);up=clamp(abs(v.y-9.81*k)*.16,1.,2.6);}', fragmentShader: 'varying float a;varying float up;uniform float l;void main(){float d=length((gl_PointCoord-.5)*vec2(up,1.));if(d>.5)discard;gl_FragColor=vec4(vec3(.82,.88,.92)*l,a*(1.-d*2.));}' })); m.position.set(x, y - .1, z); this.scene.add(m); this.jets = { m, y };
  }

  private request(cx: number, cz: number, near: boolean) {
    const k = key(cx, cz); let w = 0; for (let i = 1; i < this.ws.length; i++) if (this.load[i] < this.load[w]) w = i; if (this.load[w] >= 2) return false;
    this.load[w]++; this.pend.set(k, { near, w }); this.ws[w].postMessage({ id: ++this.nid, cx, cz, near, wild: !this.exists.has(k), skip: this.away ? [...REPLACED, ...SITE_SKIP] : REPLACED, signs: near ? this.signs.get(k) ?? [] : [] } satisfies GenReq); return true;
  }
  private install(q: GenRes) {
    const k = key(q.cx, q.cz); this.pend.delete(k); const old = this.chunks.get(k); if (old) this.drop(old, false);
    const g = new THREE.Group(), n = q.tn, tex = [[q.t1, n], [q.t2, n / 2], [q.t3, n]].map(([d, s]) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, s as number, s as number, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = q.near ? 8 : 2; t.needsUpdate = true; t.onUpdate = () => { (t.image as { data: unknown }).data = null; }; return t; });
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(q.terrain.pos, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(q.terrain.nor, 3)); tg.setIndex(new THREE.BufferAttribute(q.terrain.idx, 1)); tg.computeBoundingSphere();
    const ground = new THREE.Mesh(tg, this.mats.ground(tex[0], tex[1], tex[2], n, q.near, !this.exists.has(k), this.away && atSite(q.cx * CH, q.cz * CH) ? this.away : undefined, holes(q.cx, q.cz, CH))); ground.receiveShadow = q.near; /* the sun's shadow map ends before the far chunks begin */ g.add(ground); g.position.set(q.cx * CH, 0, q.cz * CH);
    let arch: THREE.Mesh | undefined; if (q.arch.idx.length) { const b = new THREE.BufferGeometry(), o = q.arch; b.setAttribute('position', new THREE.BufferAttribute(o.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(o.nor, 3)); b.setAttribute('uv', new THREE.BufferAttribute(o.uv, 2)); b.setAttribute('aA', new THREE.BufferAttribute(o.a, 4)); b.setAttribute('aF', new THREE.BufferAttribute(o.f, 2)); b.setAttribute('aC', new THREE.BufferAttribute(o.col, 4, true)); b.setIndex(new THREE.BufferAttribute(o.idx, 1)); b.computeBoundingSphere(); arch = new THREE.Mesh(b, q.near ? this.mats.arch : this.mats.archFar); arch.receiveShadow = q.near; g.add(arch); if (q.cast?.length) { const s = new THREE.BufferGeometry(); s.setAttribute('position', b.attributes.position); s.setIndex(new THREE.BufferAttribute(q.cast, 1)); s.boundingSphere = b.boundingSphere; const m = new THREE.Mesh(s, this.mats.arch); m.castShadow = true; m.layers.set(SHADOW_ONLY); g.add(m); arch.userData.cast = s; } }
    for (const a of q.data.a ?? []) if (a.k === 'H') { // ponds and fountain basins above lake level
      let mx = -1e9, mn = 1e9, sx = 0, sz = 0; for (let i = 0; i < a.p.length; i += 2) { const y = this.T.at(a.p[i], a.p[i + 1]); mx = Math.max(mx, y); mn = Math.min(mn, y); sx = Math.max(sx, Math.abs(a.p[i] - a.p[0])); sz = Math.max(sz, Math.abs(a.p[i + 1] - a.p[1])); } if (mn < this.meta.lake + 1 || sx > 90 || sz > 90) continue;
      const s = new THREE.Shape(); for (let i = 0; i < a.p.length; i += 2) s.lineTo(a.p[i] - q.cx * CH, -(a.p[i + 1] - q.cz * CH)); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), this.sky.water.material); m.rotation.x = -Math.PI / 2; m.position.y = (mx + mn) / 2 + (sx > 40 ? .22 : .12); g.add(m);
    }
    const c: Chunk = { key: k, cx: q.cx, cz: q.cz, near: q.near, group: g, arch, ground, tex, bodies: [], data: q.data, ranges: q.ranges, res: q, hiddenB: [] }; g.matrixAutoUpdate = false; g.updateMatrix(); g.traverse(o => { if (o !== g) { o.matrixAutoUpdate = false; o.updateMatrix(); } }); this.scene.add(g); this.chunks.set(k, c);
    for (const b of q.data.b ?? []) this.bmeta.set(b.i, b);
    const tr = q.data.t ?? [], it = new Float32Array(tr.length / 5 * 7); for (let i = 0, j = 0; i < tr.length; i += 5, j += 7) it.set([tr[i], this.T.at(tr[i], tr[i + 1]) - .05, tr[i + 1], tr[i + 2] > 38 ? 38 + (tr[i + 2] - 38) * .25 : tr[i + 2], tr[i + 3], tr[i + 4], (hash(tr[i] * 10 | 0, tr[i + 1] * 10 | 0) * 97) | 0], j); this.trees.items.set(k, it);
    const by: Record<string, number[]> = {}; for (const p of q.data.p ?? []) if (this.pools[p[0]]) { const s = this.lifted.has(pid(p[0], Math.fround(p[1]), Math.fround(p[2]))) ? 0 : p[0] === 'bench' || p[0] === 'signal' ? 1 : .97 + hash(p[1] | 0, p[2] | 0) * .06; (by[p[0]] ??= []).push(p[1], this.T.at(p[1], p[2]), p[2], p[3], s, 1, 1, 1); } for (const n in this.pools) if (by[n]) this.pools[n].items.set(k, new Float32Array(by[n])); else this.pools[n].items.delete(k);
    for (let t = 0; t < 5; t++) { const a: number[] = []; for (let i = 0; i < q.scatter.length; i += 5) if (q.scatter[i] === t) a.push(q.scatter[i + 1], this.T.at(q.scatter[i + 1], q.scatter[i + 2]) - .04, q.scatter[i + 2], q.scatter[i + 4], q.scatter[i + 3], 1, 1, 1); if (a.length) this.scatter[t].items.set(k, new Float32Array(a)); else this.scatter[t].items.delete(k); }
    if (q.near) { this.collide(c); } this.onChunk?.(c, q.near);
  }
  private collide(c: Chunk) {
    const R = this.R, q = c.res, add = (d: RAPIER.ColliderDesc, g: number) => { d.setCollisionGroups(grp(g, 0xffff)).setFriction(.9); c.bodies.push(this.phys.createCollider(d)); };
    const n = q.terrain.pos.length / 3, v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v[i * 3] = q.terrain.pos[i * 3] + c.cx * CH; v[i * 3 + 1] = q.terrain.pos[i * 3 + 1]; v[i * 3 + 2] = q.terrain.pos[i * 3 + 2] + c.cz * CH; } add(R.ColliderDesc.trimesh(v, q.terrain.idx), CG.TERRAIN);
    if (q.col && q.col.i.length) add(R.ColliderDesc.trimesh(q.col.v, q.col.i), CG.BUILD);
    const t = q.data.t ?? []; for (let i = 0; i < t.length; i += 5) { const y = this.T.at(t[i], t[i + 1]), h = Math.min(3, t[i + 2] * .4); add(R.ColliderDesc.cylinder(h / 2, Math.min(.45, .1 + t[i + 2] * .014)).setTranslation(t[i], y + h / 2, t[i + 1]), CG.PROP); }
    const S: Record<string, [number, number, number]> = { streetlamp: [.15, 4, .15], lamp: [.14, 1.9, .14], avelamp: [.16, 1.9, .16], redtable: [.5, .5, .5], aframe: [.3, .5, .25], aframe2: [.3, .5, .25], bench: [.9, .4, .28], bollard: [.12, .45, .12], bin: [.3, .55, .3], recycle: [.93, .6, .3], hydrant: [.16, .36, .16], postbox: [.28, .65, .28], vending: [.48, .93, .4], picnic: [.92, .38, .8], signal: [.14, 3, .14], rock: [.8, .4, .7], block: [.75, .25, .3], stop: [.05, 1.2, .05], bikerack: [1.4, .4, .3], bookcase: [.3, .8, .2], plaque: [.3, .5, .2], ...UV_SOLID, ...UD_SOLID };
    for (const p of q.data.p ?? []) { if (this.lifted.has(pid(p[0], Math.fround(p[1]), Math.fround(p[2])))) continue; const y = this.T.at(p[1], p[2]), s = S[p[0]], o = (x: number, yy: number, z: number, h: [number, number, number]) => { const a = p[3], X = p[1] + Math.cos(a) * x + Math.sin(a) * z, Z = p[2] - Math.sin(a) * x + Math.cos(a) * z; add(R.ColliderDesc.cuboid(...h).setTranslation(X, y + yy, Z).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }), CG.PROP); }; if (s) o(0, s[1], 0, s); else if (p[0].startsWith('uddeck')) { o(-1, .6, 0, [.06, .6, 2.9]); for (const e of [-2.86, 2.86]) o(0, .6, e, [1, .6, .05]); o(-.45, .45, 0, [.35, .45, 2.3]); } else if (p[0] === 'busstop' || p[0] === 'udshelter') { o(0, 1.3, -.72, [1.9, 1.2, .05]); o(-1.9, 1.3, -.1, [.05, 1.2, .6]); o(0, .25, -.45, [1.2, .25, .2]); } }
  }
  private drop(c: Chunk, full: boolean) {
    this.scene.remove(c.group); c.ground.geometry.dispose(); (c.ground.material as THREE.Material).dispose(); c.arch?.geometry.dispose(); (c.arch?.userData.cast as THREE.BufferGeometry | undefined)?.dispose(); c.tex.forEach(t => t.dispose()); for (const b of c.bodies) this.phys.removeCollider(b, false); this.chunks.delete(c.key);
    if (full) { this.trees.items.delete(c.key); for (const p of Object.values(this.pools)) p.items.delete(c.key); for (const p of this.scatter) p.items.delete(c.key); this.onDrop?.(c.key); }
  }
  private dist(cx: number, cz: number, x: number, z: number) { return Math.hypot(Math.max(cx * CH - x, 0, x - (cx + 1) * CH), Math.max(cz * CH - z, 0, z - (cz + 1) * CH)); }
  /** True where there is no ground at all, far past the mountains. */
  outside(x: number, z: number) { return inside(x, z, ZONE) < 0; }
  /** Where the real map has streets and buildings you can walk up to. */
  mapped(x: number, z: number) { const o = this.meta.outer; return x > o.x0 + 90 && z > o.z0 + 90 && x < o.x0 + o.w * o.cell - 90 && z < o.z0 + o.h * o.cell - 90; }
  /** Open country past the mapped city gets ground to stand on too, but not under water. */
  private wet = new Map<string, boolean>();
  private wild(cx: number, cz: number) { if (atSite(cx * CH, cz * CH)) return false; /* kept free for Pullman: forest built here before its map arrives would stay */ const k = key(cx, cz); let w = this.wet.get(k); if (w === undefined) { w = true; for (let i = 0; i < 9 && w; i++) { const y = this.T.at((cx + i % 3 / 2) * CH, (cz + (i / 3 | 0) / 2) * CH); if (this.mapped((cx + .5) * CH, (cz + .5) * CH) ? y > this.meta.lake : y > 1.3 && Math.abs(y - this.meta.lake) > 1.6) w = false; } if (this.wet.size > 4000) this.wet.clear(); this.wet.set(k, w); } return !w; }
  ready(x: number, z: number) { const cx = Math.floor(x / CH), cz = Math.floor(z / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (this.dist(cx + i, cz + j, x, z) < 45 && (this.exists.has(key(cx + i, cz + j)) || this.wild(cx + i, cz + j)) && !this.chunks.get(key(cx + i, cz + j))?.near) return false; return true; }
  /** Fraction of chunks within view that are loaded. */
  coverage(x: number, z: number, rad: number) { let a = 0, b = 0; for (const [cx, cz] of this.meta.chunks) if (this.dist(cx, cz, x, z) < rad) { a++; if (this.chunks.has(key(cx, cz))) b++; } return a ? b / a : 1; }
  private turn = false; private last = 0; private wants: { cx: number; cz: number; near: boolean; d: number }[] = [];
  update(p: THREE.Vector3, cam: THREE.PerspectiveCamera, t: number, budget = 1) {
    for (let i = 0; i < budget && this.done.length; i++) { const q = this.done.shift()!; if (this.peak || (!this.away && atSite(q.cx * CH, q.cz * CH))) this.pend.delete(key(q.cx, q.cz)); /* ordered before Pullman was put away */ else this.install(q); }
    const f = cam.getWorldDirection(new THREE.Vector3()); view.set(cam, f.y); f.y = 0; f.normalize(); const c = cam.getWorldPosition(new THREE.Vector3());
    if (t - this.last > .25 || budget > 1) {
      for (const h of this.chunks.values()) { const d = this.dist(h.cx, h.cz, c.x, c.z); if (h.arch) h.arch.renderOrder = -1000 + Math.round(d / 32); h.ground.renderOrder = 100 + Math.round(d / 32); } // near walls first and the ground after everything that stands on it, so hidden pixels are never shaded
      this.last = t; this.wants.length = 0;
      for (const h of [...this.chunks.values()]) if (this.dist(h.cx, h.cz, p.x, p.z) > (this.exists.has(h.key) ? this.view + 120 : this.peak ? -1 : 520)) this.drop(h, true); const N = this.peak ? -1 : Math.ceil(this.view / CH), px = Math.floor(p.x / CH), pz = Math.floor(p.z / CH);
      for (let cx = px - N; cx <= px + N; cx++) for (let cz = pz - N; cz <= pz + N; cz++) { const d = this.dist(cx, cz, p.x, p.z), k = key(cx, cz); if (d > this.view) continue; if (!this.exists.has(k) && (d > 400 || !this.wild(cx, cz))) continue; const h = this.chunks.get(k), pd = this.pend.get(k); const near = d < this.nearD || (!!h?.near && d < this.nearD + 45); if ((h && h.near === near) || pd) continue; const mx = (cx + .5) * CH - p.x, mz = (cz + .5) * CH - p.z; this.wants.push({ cx, cz, near, d: d - (near ? 400 : 0) + (mx * f.x + mz * f.z < -60 ? 200 : 0) + (h ? 150 : 0) }); }
      this.wants.sort((a, b) => a.d - b.d);
    }
    while (this.wants.length) { const w = this.wants[0]; if (!this.pend.has(key(w.cx, w.cz)) && !this.request(w.cx, w.cz, w.near)) break; this.wants.shift(); }
    this.amb.update(c, t, this.sky.night, this.sky.cur.rain, this.sky.cur.cloud);
    this.grass.update(p, !this.peak); this.far.update(this.sky, cam, this.view, t); ((this.sky.water.material as THREE.ShaderMaterial).uniforms.view).value = this.view; if (this.turn = !this.turn) this.trees.update(c.x, c.z, f.x, f.z, this.view); else { for (const n in this.pools) this.pools[n].update(c.x, c.z, f.x, f.z); for (const s of this.scatter) s.update(c.x, c.z, f.x, f.z); } // turn about: a frame late is inside the slack of the view test
    for (const l of this.landmarks) { const d = Math.hypot(l.x - p.x, l.z - p.z) - l.r; l.obj.visible = d < l.far; const on = d < 90, b = this.lmBody.get(l.name + l.x); if (on && !b) { const v = new Float32Array(l.col.v), q = new Uint32Array(l.col.i); if (q.length) this.lmBody.set(l.name + l.x, [this.phys.createCollider(this.R.ColliderDesc.trimesh(v, q).setCollisionGroups(grp(CG.BUILD, 0xffff)))]); } else if (!on && b && d > 130) { b.forEach(e => this.phys.removeCollider(e, false)); this.lmBody.delete(l.name + l.x); } }
    if (this.jets) { const u = (this.jets.m.material as THREE.ShaderMaterial).uniforms; u.t.value = t; u.l.value = 1 - this.sky.night * .8; this.jets.m.visible = Math.hypot(p.x - this.jets.m.position.x, p.z - this.jets.m.position.z) < 500; }
  }
  /** Set while Pullman is in the world: how its ground looks from far off. */ away: { glsl: string; map: THREE.Texture } | null = null; private going = 0; private ours: string[] = []; private built?: Landmark[];
  /** Puts Pullman into the world, or takes it out again. The streets appear as soon as somebody is near them. */
  async site(on: boolean) {
    const n = ++this.going, clean = () => { for (const c of [...this.chunks.values()]) if (atSite(c.cx * CH, c.cz * CH)) this.drop(c, true); };
    if (!on) { if (!this.away) return; this.away = null; this.T.site = undefined; for (const w of this.ws) w.postMessage({ site: null }); for (const k of this.ours) this.exists.delete(k); this.ours.length = 0; clean(); this.done = this.done.filter(q => !atSite(q.cx * CH, q.cz * CH)); this.wants.length = 0; this.far.site(null, this.sky.dome); for (const l of this.built ?? []) { this.scene.remove(l.obj); const i = this.landmarks.indexOf(l); if (i >= 0) this.landmarks.splice(i, 1); this.lmBody.get(l.name + l.x)?.forEach(e => this.phys.removeCollider(e, false)); this.lmBody.delete(l.name + l.x); } this.water(true); return; }
    if (this.away) return; const d = await loadSite(this.r); if (n !== this.going) return; clean(); this.T.site = d.grids; for (const w of this.ws) w.postMessage({ site: d.grids }); this.away = { glsl: SITE_PHOTO(d.info), map: d.near }; for (const [x, z] of d.info.chunks) { const k = key(x, z); if (!this.exists.has(k)) { this.exists.add(k); this.ours.push(k); } } this.wants.length = 0;
    const m = new THREE.Mesh(hillMesh(d.info, this.T), hillMat(d.info, d.near, d.far, this.far.siteU)); m.position.set(SITE.x, 0, SITE.z); m.frustumCulled = false; this.far.site(m, this.sky.dome); this.water(false);
    const L = this.built ??= await siteLandmarks(this.T); if (n !== this.going || this.landmarks.includes(L[0])) return; for (const l of L) { l.obj.visible = false; this.scene.add(l.obj); this.landmarks.push(l); }
  }
  private water(on: boolean) { this.sky.water.visible = on; }
  chunkOf(x: number, z: number) { return this.chunks.get(key(Math.floor(x / CH), Math.floor(z / CH))); }
  stats() { let n = 0; for (const c of this.chunks.values()) if (c.near) n++; return { chunks: this.chunks.size, near: n, pending: this.pend.size, queue: this.wants.length }; }
}
const ART = /Bust|Statue|George Washington|Obelisk|^W$|Sundial|Memorial|Medal|Volunteers|Totem|skʷatač|PLUMA|Stetho|Blocked Out|Metamorphosis|Breaking Away|Dancer|Seated|Stairway|Stronghold|Everything That|Stereotype|Townsend|Untitled|Sparky|Explorer|Sadako|Hammered|Sasquatch|Reflect|Sea Turtles|Husky Spirit|UW Husky|Don James|Jim Owens|Water Break|Coming Home|Glade Sculpture|Time Frame|Forensic/;
