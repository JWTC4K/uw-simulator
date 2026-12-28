/** What the two libraries and the gym share: loading rooms built and painted in a worker, light volumes that follow the hour, doors, collision of their own, and leaving the campus out of the picture while the player is indoors. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp, damp } from '../core/ctx';
import { CG, grp } from './world';
import type { Prompt } from '../game/game';
import type { Post } from '../core/post';
import type { Leaf } from './suzzallo/parts';
import { TEX, type Raw, type V3 } from './suzzallo/mesh';
import { SIZE } from './suzzallo/paint';
import { material, shared } from './suzzallo/shade';

export interface Zone { g: THREE.Group; u: Record<string, THREE.IUniform>; mat: THREE.ShaderMaterial; pane: THREE.ShaderMaterial; raw: Uint8Array; d: number[]; kd: number; kl: number; was: number; props: Prop[] }
export interface Prop { n: string; near: THREE.InstancedMesh; far?: THREE.InstancedMesh; m: Float32Array; d: number; /** Not drawn at all from this far away; 0 for always. */ gone: number; at: THREE.Vector3; to: THREE.Vector3 }
export interface Made { zones: { mesh: Raw; glass: Raw; clear?: Raw }[]; props: Record<string, { near: Raw; far?: Raw; d: number; gone?: number; at: { zone: number; m: Float32Array }[] }>; leaves: { leaf: Leaf; key: string }[]; leaf: Record<string, Raw>; labels: string[]; hit: { v: Float32Array; i: Uint32Array } }
/** Where a building stands, and how its rooms are cut into light volumes. */
export interface Site { n: string; key: 'suzzallo' | 'odegaard' | 'ima' | 'mccarty' | 'loopud' | 'loopuw' | 'loopline'; origin: readonly [number, number]; turn: number; zones: { n: string; a: V3; b: V3; s: number }[]; zoneAt(x: number, y: number, z: number): number; cells(z: { a: V3; b: V3; s: number }): V3; /** Landmark whose shut doors are taken away once the rooms are ready. */ front: string; /** Middle of the building in its own frame, and the distance from it at which the rooms load. */ mid: [number, number]; near: number }
export const V = new THREE.Vector3(), W = new THREE.Vector3(); const M4 = new THREE.Matrix4(), FR = new THREE.Frustum(), BALL = new THREE.Sphere();
const worker = () => new Worker(new URL('./suzzallo/suz.worker.ts', import.meta.url), { type: 'module' });
type Page = { d: Uint8Array; w: number; h?: number };
const sheet = (d: Uint8Array, w: number, h: number, f: THREE.PixelFormat, srgb: boolean) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, w, h, f); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
let skins: Promise<Record<'tC' | 'tN' | 'tG' | 'tA', THREE.Texture>> | undefined;
/** Painted surfaces, made once for both buildings. */
const paints = () => skins ??= new Promise<Record<'tC' | 'tN' | 'tG' | 'tA', THREE.Texture>>((ok, no) => {
  const n = TEX.length, C = new Uint8Array(SIZE * SIZE * 4 * n), N = new Uint8Array(SIZE * SIZE * 4 * n), w = worker(); let got = 0, page: { g: Page; a: Page } | undefined;
  const arr = (d: Uint8Array, srgb: boolean) => { const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, SIZE, SIZE, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  w.onerror = e => { w.terminate(); skins = undefined; no(new Error(e.message)); }; w.onmessage = e => { const q = e.data; if (q.k === 'tex') { C.set(q.c, q.i * SIZE * SIZE * 4); N.set(q.n, q.i * SIZE * SIZE * 4); got++; } else page = q; if (page && got === n) { w.terminate(); ok({ tC: arr(C, true), tN: arr(N, false), tG: sheet(page.g.d, page.g.w, page.g.h!, THREE.RGBAFormat, true), tA: sheet(page.a.d, page.a.w, page.a.w, THREE.RGBAFormat, true) }); } }; w.postMessage({ k: 'tex', layers: TEX.map((_, i) => i) }); w.postMessage({ k: 'page' });
});
/** Lamp light and daylight in the volumes come out of the bake in the same unit; these set how bright each is on screen. */
export const LAMPK = 1, GAIN = 3.4;

export abstract class Indoor<B extends Made = Made> {
  group = new THREE.Group(); ready = false; /** The player is in the building and collides with its rooms instead of the campus. */ inside = false; /** The camera is in too, and the campus is not drawn. */ shut = false; gy = 0;
  protected state = 0; protected S = shared(); zones: Zone[] = []; protected doors: { m: THREE.InstancedMesh; l: Leaf; a: number }[] = []; protected open: number[] = []; private col?: RAPIER.Collider; private hitV?: Float32Array; private hitI?: Uint32Array; private back = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera() }; private off: THREE.Object3D[] = []; protected eye = new THREE.Vector3(); me = new THREE.Vector3(); private hushed = false; protected dim = new THREE.Color(); private radius = 0; protected cos: number; protected sin: number; protected dir = new THREE.Vector3();
  constructor(readonly site: Site) { this.cos = Math.cos(site.turn); this.sin = Math.sin(site.turn); this.group.position.set(site.origin[0], 0, site.origin[1]); this.group.rotation.y = site.turn; this.group.visible = false; G.scene.add(this.group); }
  toLocal(x: number, z: number): [number, number] { const a = x - this.site.origin[0], b = z - this.site.origin[1]; return [a * this.cos - b * this.sin, a * this.sin + b * this.cos]; }
  toWorld(x: number, z: number): [number, number] { return [this.site.origin[0] + x * this.cos + z * this.sin, this.site.origin[1] - x * this.sin + z * this.cos]; }
  local(v: THREE.Vector3, o = V) { const [x, z] = this.toLocal(v.x, v.z); return o.set(x, v.y - this.gy, z); }
  world(x: number, y: number, z: number, o = new THREE.Vector3()) { const [a, b] = this.toWorld(x, z); return o.set(a, y + this.gy, b); }

  // ---------------- what each building decides
  /** Height of the ground floor in the world. */ protected abstract ground(): number;
  /** Everything the class wants from the finished build. */ protected abstract made(b: B): void;
  /** In the building's box at all. */ protected abstract box(m: THREE.Vector3): boolean;
  /** Has just come in by a door. */ protected abstract enters(m: THREE.Vector3): boolean;
  /** Where to put someone who fell out of the world. */ protected abstract home: V3;
  /** The room the eye is in. */ protected eyeIn(e: THREE.Vector3) { return this.site.zoneAt(e.x, e.y, e.z); }
  /** Rooms can be seen from this eye outside. */ protected abstract peek(e: THREE.Vector3): boolean;
  /** Nothing of the campus can be seen from this eye inside. */ protected abstract sealed(e: THREE.Vector3): boolean;
  /** Rooms that can be seen from room `at`. */ protected abstract seen(at: number, e: THREE.Vector3, on: Set<number>): void;
  /** How much more the eye opens at night in this room. */ protected abstract adapt(at: number, e: THREE.Vector3): number;
  protected sunny(_i: number, _L: THREE.Vector3) { return true; }
  protected entered() { /* first steps in */ }
  /** Others in the building, in its own frame, for whom doors open. */ protected folk(): { x: number; y: number; z: number }[] { return []; }
  protected people(_dt: number) { /* every frame */ }
  /** Loose things of this building that stay in the picture with the campus hidden. */ protected keep(_k: Set<THREE.Object3D>) { /* none */ }
  protected shadows(_n: string) { return false; }
  abstract prompts(L: Prompt[]): void;

  /** Whether a door may open at all just now. */ protected allows(_l: Leaf) { return true; }

  // ---------------- loading
  protected async load() {
    this.state = 1; this.gy = this.ground(); this.group.position.y = this.gy; this.group.updateMatrixWorld(true); const w = worker(), key = this.site.key;
    try {
      const light = fetch(`${import.meta.env.BASE_URL}assets/${key}/light.bin`).then(r => { if (!r.ok) throw new Error('light.bin ' + r.status); return r.arrayBuffer(); }), P = paints(); P.catch(() => { /* reported below */ }); light.catch(() => { /* reported below */ });
      const [built, signs] = await new Promise<[B, Page]>((ok, no) => { let b: B; w.onerror = e => no(new Error(e.message)); w.onmessage = e => { const q = e.data; if (q.k === 'mesh') { b = q.b; w.postMessage({ k: 'signs', labels: b.labels }); } else ok([b, q.s]); }; w.postMessage({ k: 'mesh', of: key }); });
      const p = await P, S = this.S; S.tC.value = p.tC; S.tN.value = p.tN; S.tG.value = p.tG; S.tA.value = p.tA; S.tS.value = sheet(signs.d, signs.w, signs.w, THREE.RedFormat, false);
      await this.raise(built, await light); this.state = 2; this.ready = true;
    } catch (e) { console.warn(this.site.n + ' stays closed:', e); this.state = 3; } finally { w.terminate(); }
  }
  protected geo(r: Raw) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2)); g.setAttribute('mat', new THREE.BufferAttribute(r.mat, 4)); g.setAttribute('col', new THREE.BufferAttribute(r.col, 4, true)); g.setIndex(new THREE.BufferAttribute(r.idx, 1)); g.computeBoundingSphere(); return g; }
  private async raise(b: B, buf: ArrayBuffer) {
    const { zones: ZONES, cells } = this.site, n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as { d: number[]; day: number; lamp: number }[]; let at = 4 + n;
    const v3 = (d: number[]) => { const t = new THREE.Data3DTexture(new Uint8Array(d[0] * d[1] * d[2] * 4), d[0], d[1], d[2]); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; return t; };
    ZONES.forEach((z, i) => { const h = head[i], d = cells(z); if (d.join() !== h.d.join()) throw new Error('light.bin does not match the plan; run tools/bake_library.mjs ' + this.site.key); const m = d[0] * d[1] * d[2], raw = new Uint8Array(buf, at, m * 12); at += m * 12; const u = { v0: { value: v3(d) }, v1: { value: v3(d) }, zA: { value: new THREE.Vector3(...z.a) }, zB: { value: new THREE.Vector3(...z.b) }, zD: { value: new THREE.Vector3(...d) }, zK: { value: 1 }, sunK: { value: 1 } }, g = new THREE.Group(), mat = material(this.S, u), pane = material(this.S, u, 'PANE'); g.visible = false; this.group.add(g); this.zones.push({ g, u, mat, pane, raw, d, kd: h.day, kl: h.lamp, was: -1, props: [] }); });
    const rest = () => new Promise(q => setTimeout(q, 0)), fix = (o: THREE.Object3D) => { o.matrixAutoUpdate = false; o.updateMatrix(); return o; };
    for (const [i, z] of b.zones.entries()) { const q = this.zones[i], m = new THREE.Mesh(this.geo(z.mesh), q.mat); m.castShadow = m.receiveShadow = true; q.g.add(fix(m)); if (z.glass.idx.length) { const p = new THREE.Mesh(this.geo(z.glass), q.pane); p.renderOrder = 1; q.g.add(fix(p)); } if (z.clear?.idx.length) { const p = new THREE.Mesh(this.geo(z.clear), material(this.S, q.u, 'CLEAR')); p.renderOrder = 5; q.g.add(fix(p)); } await rest(); }
    for (const k in b.props) { const p = b.props[k], near = this.geo(p.near), far = p.far && this.geo(p.far); for (const a of p.at) { const q = this.zones[a.zone], c = a.m.length / 16, im = (g: THREE.BufferGeometry, cap: number) => { const o = new THREE.InstancedMesh(g, q.mat, cap); o.frustumCulled = false; o.castShadow = this.shadows(k); o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.g.add(fix(o)); return o; }, r: Prop = { n: k, near: im(near, c), far: far && im(far, c), m: a.m, d: p.d, gone: p.gone ?? 0, at: new THREE.Vector3(1e9, 0, 0), to: new THREE.Vector3() }; if (!r.far && !r.gone) { (r.near.instanceMatrix.array as Float32Array).set(a.m); r.near.count = c; r.near.instanceMatrix.needsUpdate = true; } q.props.push(r); } }
    const leaf: Record<string, THREE.BufferGeometry> = {}; for (const { leaf: l, key } of b.leaves) { const m = new THREE.InstancedMesh(leaf[key] ??= this.geo(b.leaf[key]), this.zones[l.zone].mat, 1); m.frustumCulled = false; fix(m); m.castShadow = m.receiveShadow = true; this.group.add(m); const o = { m, l, a: NaN }; this.doors.push(o); this.turn(o, 0); this.open[l.group] = 0; }
    const v = b.hit.v; for (let i = 0; i < v.length; i += 3) { const [x, z] = this.toWorld(v[i], v[i + 2]); v[i] = x; v[i + 1] += this.gy; v[i + 2] = z; } this.hitV = v; this.hitI = b.hit.i;
    this.made(b); this.S.eye.value = this.eye; for (const z of this.zones) this.mix(z, 1, 1); G.world.landmarks.find(l => l.name === this.site.front)?.obj.children.filter(o => o.name === 'shut').forEach(o => { o.visible = false; });
  }
  /** Sets a door leaf, 0 shut to 1 open. It is placed as an instance, so that its light is looked up where it stands. */
  protected turn(o: { m: THREE.InstancedMesh; l: Leaf; a: number }, a: number) { if (o.a === a) return; o.a = a; const { l, m } = o; m.setMatrixAt(0, M4.makeRotationY(l.ry + l.swing * a).setPosition(l.x, l.y, l.z)); m.instanceMatrix.needsUpdate = true; }
  /** Blends daylight and lamp light into the two textures of a zone. */
  private mix(z: Zone, day: number, lamp: number) {
    const a = (z.u.v0.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, b = (z.u.v1.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, n = a.length, r = z.raw, kd = z.kd * day, kl = z.kl * lamp, K = kd + kl, qd = kd / K / 65025, ql = kl / K / 65025; z.u.zK.value = K;
    for (let i = 0, o = 0; i < n; i += 4, o += 12) { const d0 = r[o] * r[o] * qd, d1 = r[o + 1] * r[o + 1] * qd, d2 = r[o + 2] * r[o + 2] * qd, l0 = r[o + 3] * r[o + 3] * ql, l1 = r[o + 4] * r[o + 4] * ql, l2 = r[o + 5] * r[o + 5] * ql, D = d0 * .3 + d1 * .6 + d2 * .1, L = l0 * .3 + l1 * .6 + l2 * .1, w = D / (D + L + 1e-9), e = 1 - w; a[i] = Math.sqrt(d0 + l0) * 255; a[i + 1] = Math.sqrt(d1 + l1) * 255; a[i + 2] = Math.sqrt(d2 + l2) * 255; b[i] = r[o + 6] * w + r[o + 9] * e; b[i + 1] = r[o + 7] * w + r[o + 10] * e; b[i + 2] = r[o + 8] * w + r[o + 11] * e; }
    (z.u.v0.value as THREE.Texture).needsUpdate = true; (z.u.v1.value as THREE.Texture).needsUpdate = true; this.mixed(this.zones.indexOf(z));
  }
  /** Light at a point, for people. */
  at(x: number, y: number, z: number, out: THREE.Color) { const q = this.zones[this.site.zoneAt(x, y, z)], a = q.u.zA.value as THREE.Vector3, b = q.u.zB.value as THREE.Vector3, d = q.d, i = [(x - a.x) / (b.x - a.x), (y - a.y) / (b.y - a.y), (z - a.z) / (b.z - a.z)].map((t, k) => Math.round(clamp(t, 0, 1) * (d[k] - 1))), o = ((i[2] * d[1] + i[1]) * d[0] + i[0]) * 4, t = (q.u.v0.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, k = q.u.zK.value / 65025; return out.setRGB(t[o] ** 2 * k, t[o + 1] ** 2 * k, t[o + 2] ** 2 * k); }

  /** Light and its direction at a point of a room, for one person. */
  protected glow(i: number, x: number, y: number, z: number, o: Float32Array) { const q = this.zones[i], a = q.u.zA.value as THREE.Vector3, b = q.u.zB.value as THREE.Vector3, d = q.d, c = (t: number, k: number) => Math.round(clamp(t, 0, 1) * (d[k] - 1)), n = ((c((z - a.z) / (b.z - a.z), 2) * d[1] + c((y - a.y) / (b.y - a.y), 1)) * d[0] + c((x - a.x) / (b.x - a.x), 0)) * 4, A = (q.u.v0.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, D = (q.u.v1.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, k = q.u.zK.value / 65025; for (let j = 0; j < 3; j++) { o[j] = A[n + j] ** 2 * k; o[j + 3] = D[n + j] / 127.5 - 1; } }

  /** Called when the light in a room has changed. */
  protected mixed(_i: number) { /* nobody to light */ }

  // ---------------- every frame
  /** Before the player moves: loading, collision, and whether they are in. */
  update(dt: number) {
    const P = G.player, p = P.p, [mx, mz] = this.toWorld(...this.site.mid), far = Math.hypot(p.x - mx, p.z - mz), R = this.site.near; if (this.state === 0 && far < R) void this.load(); if (!this.ready) return;
    if (far < R - 60 && !this.col) this.col = G.phys.createCollider(G.R.ColliderDesc.trimesh(this.hitV!, this.hitI!).setCollisionGroups(grp(CG.ROOM, CG.CHAR | CG.RAG)).setFriction(.8)); else if (far > R - 20 && this.col) { G.phys.removeCollider(this.col, false); this.col = undefined; }
    this.local(p, this.me); const m = this.me, box = this.box(m), low = Math.min(...this.site.zones.map(z => z.a[1])) - 2.6;
    if (!this.inside) { if (box && this.col && P.mode === 'foot' && this.enters(m)) this.inside = true; } else if (!box) this.inside = false; else if (m.y < low) { const w = this.world(...this.home, W); P.teleport(w.x, w.y, w.z); }
    if (this.inside !== this.hushed) { this.hushed = this.inside; G.snd.hush(this.inside); if (this.inside) this.entered(); }
    // doors open for whoever comes near
    const near = (x: number, y: number, z: number, r: number) => { this.local(p, V); if (Math.abs(V.y - y) < 2.4 && Math.hypot(V.x - x, V.z - z) < r) return true; for (const o of G.others.list()) { const [a, b] = this.toLocal(o.x, o.z); if (Math.hypot(a - x, b - z) < r) return true; } for (const o of this.folk()) if (Math.abs(o.y - y) < 2.4 && Math.hypot(o.x - x, o.z - z) < r * .75) return true; return false; }, seen = new Set<number>(), k = damp(4.5, dt);
    if (far < 90) for (const o of this.doors) { const l = o.l; if (!seen.has(l.group)) { seen.add(l.group); const c = Math.cos(l.ry), s = -Math.sin(l.ry), go = this.allows(l) && near(l.x + c * l.w, l.y, l.z + s * l.w, this.open[l.group] > .1 ? 3.1 : 2.5); this.open[l.group] += ((go ? 1 : 0) - this.open[l.group]) * k; if (this.open[l.group] < .002) this.open[l.group] = 0; } this.turn(o, this.open[l.group]); }
    this.people(dt);
  }
  /** After the cameras: what is drawn, how bright it is, and the light on people. */
  late() {
    if (!this.ready) return; const c = G.cam, e = this.local(c.position, this.eye), was = this.shut, seeIn = this.inside || this.peek(e); this.group.visible = seeIn; this.shut = this.inside && this.sealed(e); if (was && !this.shut) G.world.sky.shadowR = this.radius; if (!was && this.shut) this.radius = G.world.sky.shadowR;
    if (!seeIn) return; const w = G.world, S = w.sky, night = S.night, cl = S.cur.cloud, day = (1 - night) * (1 - cl * .45), lamp = LAMPK, L = this.S.sunL.value as THREE.Vector3; { const t = V.copy(S.sun.position).sub(S.sun.target.position).normalize(); L.set(t.x * this.cos - t.z * this.sin, t.y, t.x * this.sin + t.z * this.cos); }
    const at = this.inside ? this.eyeIn(e) : 0, sk = this.S.skyC.value as THREE.Color, st = Math.min(1, S.sun.intensity / 6.2) * (1 - night); sk.setRGB(1.5, 1.62, 1.72).multiplyScalar(day).add(this.dim.setRGB(.012, .016, .03)); { /* eyes get used to lamplight, more so in the tall rooms, which are lit from far up */ const to = GAIN * (1 + this.adapt(at, e) * (1 - day)); this.S.gain.value += (to - this.S.gain.value) * (this.S.gain.value < GAIN ? 1 : .05); } this.S.glow.value = 2.6;
    this.frame(); const on = new Set<number>([at]); this.seen(at, e, on); { const f = c.getWorldDirection(W); this.dir.set(f.x * this.cos - f.z * this.sin, f.y, f.x * this.sin + f.z * this.cos); }
    for (const { m, l } of this.doors) m.visible = on.has(l.zone) || this.also(l, on);
    this.zones.forEach((z, i) => { z.g.visible = on.has(i); if (z.g.visible) this.light(i, day, lamp, st, L); }); for (const z of this.zones) if (z.g.visible) for (const q of z.props) if ((q.far || q.gone) && (q.at.distanceToSquared(e) > 1 || q.to.dot(this.dir) < .97)) { q.at.copy(e); q.to.copy(this.dir); this.sort(q, e); }
    const b = this.S.blob.value as THREE.Vector4[]; for (const q of b) q.w = 0; if (this.inside && !G.player.first) { this.local(G.player.vis, V); b[0].set(V.x, V.y, V.z, G.player.ground ? 1 : 0); } { let i = 1; for (const o of G.others.list()) { if (i > 3) break; const [x, z] = this.toLocal(o.x, o.z), y = (o as unknown as { y?: number }).y; if (y !== undefined) b[i++].set(x, y - this.gy, z, 1); } }
    if (this.inside) { // people and things carried in are lit by the room they stand in
      const l = this.at(this.me.x, this.me.y + 1.2, this.me.z, this.dim), k = Math.max(l.r, l.g, l.b, 1e-4), h = S.hemi; /* skin textures are painted for a blue sky, so the light on people leans cool */ h.color.setRGB((.7 + .3 * l.r / k) * .93, .7 + .3 * l.g / k, (.7 + .3 * l.b / k) * 1.12); h.groundColor.copy(h.color).multiplyScalar(.55); h.intensity = k * this.S.gain.value * Math.PI * .95; G.scene.environmentIntensity = Math.min(.22, k * .25); if (this.shut) { S.shadowR = Math.min(this.radius, 48); }
    }
    this.after(day, lamp, st, L, on, at);
  }
  /** What this camera sees, in the building's own frame, for framed(). */
  protected frame() { const c = G.cam; c.updateMatrixWorld(); FR.setFromProjectionMatrix(M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(this.group.matrixWorld)); }
  /** Doors of a room that is not drawn, but whose leaves close off one that is. */
  protected also(_l: Leaf, _on: Set<number>) { return false; }
  protected after(_day: number, _lamp: number, _st: number, _L: THREE.Vector3, _on: Set<number>, _at: number) { /* nothing more */ }
  /** Light of one room for this hour. */
  protected light(i: number, day: number, lamp: number, st: number, L: THREE.Vector3) { const z = this.zones[i], d = day * 1.55 * (1 + st * .5); if (Math.abs(d - z.was) > .03) { z.was = d; this.mix(z, d, lamp); } z.u.sunK.value = st > .02 && this.sunny(i, L) ? 1 : 0; }
  /** Whether a piece of zone furniture at this point is worth drawing from this eye. */
  protected shows(_x: number, _y: number, _z: number, _e: THREE.Vector3) { return true; }
  protected framed(x: number, y: number, z: number, r: number) { BALL.center.set(x, y, z); BALL.radius = r; return FR.intersectsSphere(BALL); }
  private sort(q: Prop, e: THREE.Vector3) { const m = q.m, a = q.near.instanceMatrix.array as Float32Array, b = q.far?.instanceMatrix.array as Float32Array | undefined, Q = G.set.quality === 'low' ? .6 : G.set.quality === 'high' ? 1.5 : 1, r = b ? (q.d * Q) ** 2 : 1e9, R = q.gone ? (q.gone * Q) ** 2 : 1e9; let i = 0, j = 0; for (let k = 0; k < m.length; k += 16) { const x = m[k + 12], y = m[k + 13], z = m[k + 14], d = (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2; if (d > R || d > 16 && !this.framed(x, y + .6, z, 3 + Math.sqrt(d) * .3) || !this.shows(x, y, z, e)) continue; if (d < r) a.set(m.subarray(k, k + 16), 16 * i++); else b!.set(m.subarray(k, k + 16), 16 * j++); } q.near.count = i; q.near.visible = i > 0; q.near.instanceMatrix.needsUpdate = true; if (q.far) { q.far.count = j; q.far.visible = j > 0; q.far.instanceMatrix.needsUpdate = true; } }
  /** Draws the frame. With the doors shut behind the camera the whole campus is left out. */
  draw(post: Post, far: { scene: THREE.Scene; cam: THREE.PerspectiveCamera }) {
    if (!this.shut) { post.render(G.r, G.scene, G.cam, G.t, far); return; } const keep = new Set<THREE.Object3D>([this.group, G.player.person.root]), S = G.world.sky; this.keep(keep);
    for (const o of G.scene.children) { if (!o.visible || keep.has(o) || (o as THREE.Light).isLight || o.renderOrder === -1e9 || o.renderOrder === 1e9) continue; if (o !== S.dome && o.position.lengthSq() > 1) { const q = this.local(o.position, W); if (this.box(q) && !(o as THREE.Points).isPoints && !(o as THREE.LineSegments).isLineSegments && o !== S.water && !G.world.landmarks.some(l => l.obj === o)) continue; } o.visible = false; this.off.push(o); }
    const f = G.scene.fog as THREE.FogExp2, d = f.density, k = post.sun.k, dk = post.clouds.dark; f.density = 0; post.sun.k = 0; post.clouds.dark = 0; /* only what is drawn gets its place worked out: walking through the hidden campus took 5 ms */ for (const o of G.scene.children) if (o.visible) o.updateMatrixWorld(); G.scene.matrixWorldAutoUpdate = false; post.render(G.r, G.scene, G.cam, G.t, this.back); G.scene.matrixWorldAutoUpdate = true; f.density = d; post.sun.k = k; post.clouds.dark = dk; for (const o of this.off) o.visible = true; this.off.length = 0;
  }
}
