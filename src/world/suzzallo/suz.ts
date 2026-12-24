/** Suzzallo Library, inside. Loads when you come near, opens its doors, takes over collision and light while you are in, and hides the campus so that only the rooms are drawn. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp, damp } from '../../core/ctx';
import { CG, grp } from '../world';
import { BARE } from '../grass';
import { Person, randomLook } from '../../npc/chars';
import { makeDeskClip } from '../../npc/desk';
import type { Prompt } from '../../game/game';
import type { Post } from '../../core/post';
import { ORIGIN, TURN, toLocal, toWorld, ZONES, FLOORS, F3, STOREY, zoneAt, cells } from './plan';
import type { Built } from './build';
import type { Chair, Leaf } from './parts';
import { TEX, type Raw } from './mesh';
import { SIZE } from './paint';
import { material, shared } from './shade';

interface Zone { g: THREE.Group; u: Record<string, THREE.IUniform>; mat: THREE.ShaderMaterial; pane: THREE.ShaderMaterial; day: Float32Array; lamp: Float32Array; raw: Uint8Array; d: number[]; kd: number; kl: number; was: number; props: Prop[] }
interface Prop { near: THREE.InstancedMesh; far?: THREE.InstancedMesh; m: Float32Array; d: number; at: THREE.Vector3 }
interface Sitter { c: Chair; seed: number; p?: Person }
const V = new THREE.Vector3(), W = new THREE.Vector3(), M4 = new THREE.Matrix4();
/** Doorways where the front doors stand, in metres along the front. */
const PORTAL = [-5.296, 0, 5.296], IN = -1.9, NAMES = ['Ground Floor', 'First Floor', 'Second Floor', 'Third Floor', 'Fourth Floor'];
/** Lamp light and daylight in the volumes come out of the bake in the same unit; these set how bright each is on screen. */
const LAMPK = 1, GAIN = 3.4;
{ const q = [[-3.4, -7.8], [-3.4, 7.8], [6, -7.8], [6, 7.8]].map(([x, z]) => toWorld(x, z)), X = q.map(c => c[0]), Z = q.map(c => c[1]); BARE.push([Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]); }

export class Suz {
  group = new THREE.Group(); ready = false; /** The player is in the building and collides with its rooms instead of the campus. */ inside = false; /** The camera is in too, and the campus is not drawn. */ shut = false; gy = 0;
  private state = 0; private S = shared(); private zones: Zone[] = []; private doors: { m: THREE.InstancedMesh; l: Leaf; a: number }[] = []; private open: number[] = []; private chairs: Chair[] = []; private col?: RAPIER.Collider; private hitV?: Float32Array; private hitI?: Uint32Array; private back = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera() }; private off: THREE.Object3D[] = []; private eye = new THREE.Vector3(); private me = new THREE.Vector3(); private sit: Sitter[] = []; private pool: { p: Person; s?: Sitter }[] = []; private staff: Person[] = []; private tick = 0; private hushed = false; private dim = new THREE.Color(); private look = 0; private radius = 0; private warned = false;
  get floorName() { const y = this.me.y; return this.me.x < 31 && y > -1 && y < F3 - 1 ? 'First Floor' : NAMES[clamp(Math.floor((y + .6 - FLOORS[0]) / STOREY), 0, 4)]; }
  constructor() { this.group.position.set(ORIGIN[0], 0, ORIGIN[1]); this.group.rotation.y = TURN; this.group.visible = false; G.scene.add(this.group); }
  local(v: THREE.Vector3, o = V) { const [x, z] = toLocal(v.x, v.z); return o.set(x, v.y - this.gy, z); }
  world(x: number, y: number, z: number, o = new THREE.Vector3()) { const [a, b] = toWorld(x, z); return o.set(a, y + this.gy, b); }

  // ---------------- loading
  private async load() {
    this.state = 1; const T = G.world.T, u = [ORIGIN[0], ORIGIN[1]]; void u; { const L = Math.hypot(-235.23 + 224.36, 269.44 - 204.08), ux = (-235.23 + 224.36) / L, uz = (269.44 - 204.08) / L; this.gy = T.at(-224.36 + ux * L / 2 - uz * 2, 204.08 + uz * L / 2 + ux * 2) + .06; } this.group.position.y = this.gy; this.group.updateMatrixWorld(true);
    const mk = () => new Worker(new URL('./suz.worker.ts', import.meta.url), { type: 'module' }), ws = [mk(), mk()], n = TEX.length, C = new Uint8Array(SIZE * SIZE * 4 * n), N = new Uint8Array(SIZE * SIZE * 4 * n); let got = 0; type Page = { g: { d: Uint8Array; w: number; h: number }; s: { d: Uint8Array; w: number }; a: { d: Uint8Array; w: number } };
    try {
      const light = fetch(`${import.meta.env.BASE_URL}assets/suzzallo/light.bin`).then(r => { if (!r.ok) throw new Error('light.bin ' + r.status); return r.arrayBuffer(); }); let built!: Built, page!: Page;
      await new Promise<void>((ok, no) => { const done = () => { if (built && page && got === n) ok(); }; for (const w of ws) { w.onerror = e => no(new Error(e.message)); w.onmessage = e => { const q = e.data; if (q.k === 'mesh') { built = q.b; w.postMessage({ k: 'page', labels: built.labels }); } else if (q.k === 'tex') { C.set(q.c, q.i * SIZE * SIZE * 4); N.set(q.n, q.i * SIZE * SIZE * 4); got++; } else page = q; done(); }; } ws[0].postMessage({ k: 'mesh' }); ws[1].postMessage({ k: 'tex', layers: TEX.map((_, i) => i) }); });
      const arr = (d: Uint8Array, srgb: boolean) => { const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, SIZE, SIZE, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }, tex = (d: Uint8Array, w: number, h: number, f: THREE.PixelFormat, srgb: boolean) => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, w, h, f); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
      const S = this.S; S.tC.value = arr(C, true); S.tN.value = arr(N, false); S.tG.value = tex(page.g.d, page.g.w, page.g.h, THREE.RGBAFormat, true); S.tS.value = tex(page.s.d, page.s.w, page.s.w, THREE.RedFormat, false); S.tA.value = tex(page.a.d, page.a.w, page.a.w, THREE.RGBAFormat, true);
      await this.raise(built, await light); this.state = 2; this.ready = true;
    } catch (e) { console.warn('Suzzallo Library stays closed:', e); this.state = 3; } finally { for (const w of ws) w.terminate(); }
  }
  private geo(r: Raw) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(r.uv, 2)); g.setAttribute('mat', new THREE.BufferAttribute(r.mat, 4)); g.setAttribute('col', new THREE.BufferAttribute(r.col, 4, true)); g.setIndex(new THREE.BufferAttribute(r.idx, 1)); g.computeBoundingSphere(); return g; }
  private async raise(b: Built, buf: ArrayBuffer) {
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as { d: number[]; day: number; lamp: number }[]; let at = 4 + n;
    const v3 = (d: number[]) => { const t = new THREE.Data3DTexture(new Uint8Array(d[0] * d[1] * d[2] * 4), d[0], d[1], d[2]); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; return t; };
    ZONES.forEach((z, i) => { const h = head[i], d = cells(z); if (d.join() !== h.d.join()) throw new Error('light.bin does not match the plan; run tools/bake_suzzallo.mjs'); const m = d[0] * d[1] * d[2], raw = new Uint8Array(buf, at, m * 12); at += m * 12; const u = { v0: { value: v3(d) }, v1: { value: v3(d) }, zA: { value: new THREE.Vector3(...z.a) }, zB: { value: new THREE.Vector3(...z.b) }, zD: { value: new THREE.Vector3(...d) }, zK: { value: 1 }, sunK: { value: 1 } }, g = new THREE.Group(), mat = material(this.S, u), pane = material(this.S, u, true); g.visible = false; this.group.add(g); this.zones.push({ g, u, mat, pane, raw, d, kd: h.day, kl: h.lamp, was: -1, props: [], day: new Float32Array(0), lamp: new Float32Array(0) }); });
    const rest = () => new Promise(q => setTimeout(q, 0)), fix = (o: THREE.Object3D) => { o.matrixAutoUpdate = false; o.updateMatrix(); return o; };
    for (const [i, z] of b.zones.entries()) { const q = this.zones[i], m = new THREE.Mesh(this.geo(z.mesh), q.mat); m.castShadow = m.receiveShadow = true; q.g.add(fix(m)); if (z.glass.idx.length) { const p = new THREE.Mesh(this.geo(z.glass), q.pane); p.renderOrder = 1; q.g.add(fix(p)); } await rest(); }
    for (const k in b.props) { const p = b.props[k], near = this.geo(p.near), far = p.far && this.geo(p.far); for (const a of p.at) { const q = this.zones[a.zone], c = a.m.length / 16, im = (g: THREE.BufferGeometry, cap: number) => { const o = new THREE.InstancedMesh(g, q.mat, cap); o.frustumCulled = false; o.castShadow = /table|case|lantern|desk|carrel|round/.test(k); o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.g.add(fix(o)); return o; }, r: Prop = { near: im(near, c), far: far && im(far, c), m: a.m, d: p.d, at: new THREE.Vector3(1e9, 0, 0) }; if (!r.far) { (r.near.instanceMatrix.array as Float32Array).set(a.m); r.near.count = c; r.near.instanceMatrix.needsUpdate = true; } q.props.push(r); } }
    const leaf: Record<string, THREE.BufferGeometry> = {}; for (const { leaf: l, key } of b.leaves) { const m = new THREE.InstancedMesh(leaf[key] ??= this.geo(b.leaf[key]), this.zones[l.zone].mat, 1); m.frustumCulled = false; fix(m); m.castShadow = m.receiveShadow = true; this.group.add(m); const o = { m, l, a: NaN }; this.doors.push(o); this.turn(o, 0); this.open[l.group] = 0; }
    this.chairs = b.chairs; const c = Math.cos(TURN), s = Math.sin(TURN), v = b.hit.v; for (let i = 0; i < v.length; i += 3) { const x = v[i], z = v[i + 2]; v[i] = ORIGIN[0] + x * c + z * s; v[i + 1] += this.gy; v[i + 2] = ORIGIN[1] - x * s + z * c; } this.hitV = v; this.hitI = b.hit.i;
    // who studies where: about one chair in nine, never two shoulder to shoulder
    let q = 5; const rnd = () => (q = Math.imul(q, 48271) % 2147483647, (q & 0xffff) / 0xffff); for (const e of this.chairs) if (rnd() < .13 && !this.sit.some(o => o.c.p[1] === e.p[1] && Math.hypot(o.c.p[0] - e.p[0], o.c.p[2] - e.p[2]) < 1.3)) this.sit.push({ c: e, seed: 5000 + this.sit.length * 37 });
    this.S.eye.value = this.eye; for (const z of this.zones) this.mix(z, 1, 1); G.world.landmarks.find(l => l.name === 'Suzzallo west front')?.obj.children.filter(o => o.name === 'shut').forEach(o => { o.visible = false; });
  }
  /** Sets a door leaf, 0 shut to 1 open. It is placed as an instance, so that its light is looked up where it stands. */
  private turn(o: { m: THREE.InstancedMesh; l: Leaf; a: number }, a: number) { if (o.a === a) return; o.a = a; const { l, m } = o; m.setMatrixAt(0, M4.makeRotationY(l.ry + l.swing * a).setPosition(l.x, l.y, l.z)); m.instanceMatrix.needsUpdate = true; }
  /** Blends daylight and lamp light into the two textures of a zone. */
  private mix(z: Zone, day: number, lamp: number) {
    const a = (z.u.v0.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, b = (z.u.v1.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, n = a.length, r = z.raw, kd = z.kd * day, kl = z.kl * lamp, K = kd + kl, qd = kd / K / 65025, ql = kl / K / 65025; z.u.zK.value = K;
    for (let i = 0, o = 0; i < n; i += 4, o += 12) { const d0 = r[o] * r[o] * qd, d1 = r[o + 1] * r[o + 1] * qd, d2 = r[o + 2] * r[o + 2] * qd, l0 = r[o + 3] * r[o + 3] * ql, l1 = r[o + 4] * r[o + 4] * ql, l2 = r[o + 5] * r[o + 5] * ql, D = d0 * .3 + d1 * .6 + d2 * .1, L = l0 * .3 + l1 * .6 + l2 * .1, w = D / (D + L + 1e-9), e = 1 - w; a[i] = Math.sqrt(d0 + l0) * 255; a[i + 1] = Math.sqrt(d1 + l1) * 255; a[i + 2] = Math.sqrt(d2 + l2) * 255; b[i] = r[o + 6] * w + r[o + 9] * e; b[i + 1] = r[o + 7] * w + r[o + 10] * e; b[i + 2] = r[o + 8] * w + r[o + 11] * e; }
    (z.u.v0.value as THREE.Texture).needsUpdate = true; (z.u.v1.value as THREE.Texture).needsUpdate = true;
  }
  /** Light at a point, for people. */
  private at(x: number, y: number, z: number, out: THREE.Color) { const q = this.zones[zoneAt(x, y, z)], a = q.u.zA.value as THREE.Vector3, b = q.u.zB.value as THREE.Vector3, d = q.d, i = [(x - a.x) / (b.x - a.x), (y - a.y) / (b.y - a.y), (z - a.z) / (b.z - a.z)].map((t, k) => Math.round(clamp(t, 0, 1) * (d[k] - 1))), o = ((i[2] * d[1] + i[1]) * d[0] + i[0]) * 4, t = (q.u.v0.value as THREE.Data3DTexture).image.data as unknown as Uint8Array, k = q.u.zK.value / 65025; return out.setRGB(t[o] ** 2 * k, t[o + 1] ** 2 * k, t[o + 2] ** 2 * k); }

  // ---------------- every frame
  /** Before the player moves: loading, collision, and whether they are in. */
  update(dt: number) {
    const P = G.player, p = P.p, far = Math.hypot(p.x - ORIGIN[0], p.z - ORIGIN[1]); if (this.state === 0 && far < 190) void this.load(); if (!this.ready) return;
    if (far < 130 && !this.col) this.col = G.phys.createCollider(G.R.ColliderDesc.trimesh(this.hitV!, this.hitI!).setCollisionGroups(grp(CG.ROOM, CG.CHAR)).setFriction(.8)); else if (far > 170 && this.col) { G.phys.removeCollider(this.col, false); this.col = undefined; }
    this.local(p, this.me); const m = this.me, box = m.x > IN && m.x < 99 && Math.abs(m.z) < 39 && m.y > FLOORS[0] - 4 && m.y < F3 + 20;
    if (!this.inside) { if (box && this.col && P.mode === 'foot' && m.x < 1 && m.y > -.7 && m.y < 1.2 && PORTAL.some(z => Math.abs(m.z - z) < 1.3)) this.inside = true; } else if (!box) this.inside = false; else if (m.y < FLOORS[0] - 2.5) { const w = this.world(10, .1, 1.4, W); P.teleport(w.x, w.y, w.z); }
    if (this.inside !== this.hushed) { this.hushed = this.inside; G.snd.hush(this.inside); if (this.inside && !this.warned) { this.warned = true; void this.people(); } }
    // doors open for whoever comes near
    const near = (x: number, y: number, z: number, r: number) => { this.local(p, V); if (Math.abs(V.y - y) < 2.4 && Math.hypot(V.x - x, V.z - z) < r) return true; for (const o of G.others.list()) { const [a, b] = toLocal(o.x, o.z); if (Math.hypot(a - x, b - z) < r) return true; } return false; }, seen = new Set<number>(), k = damp(4.5, dt);
    if (far < 90) for (const o of this.doors) { const l = o.l; if (!seen.has(l.group)) { seen.add(l.group); const c = Math.cos(l.ry), s = -Math.sin(l.ry), go = near(l.x + c * l.w, l.y, l.z + s * l.w, this.open[l.group] > .1 ? 3.1 : 2.5); this.open[l.group] += ((go ? 1 : 0) - this.open[l.group]) * k; if (this.open[l.group] < .002) this.open[l.group] = 0; } this.turn(o, this.open[l.group]); }
    this.study(dt);
  }
  /** After the cameras: what is drawn, how bright it is, and the light on people. */
  late() {
    if (!this.ready) return; const c = G.cam, e = this.local(c.position, this.eye), was = this.shut, seeIn = this.inside || Math.hypot(e.x + 2, e.z) < 75 && e.x < 3; this.group.visible = seeIn; const front = Math.max(this.open[0], this.open[1], this.open[2]); this.shut = this.inside && e.x > IN + .3 && (e.x > 7.6 || e.x > 5.4 && front < .02); if (was && !this.shut) G.world.sky.shadowR = this.radius; if (!was && this.shut) { this.radius = G.world.sky.shadowR; }
    if (!seeIn) return; const w = G.world, S = w.sky, night = S.night, cl = S.cur.cloud, day = (1 - night) * (1 - cl * .45), lamp = LAMPK; { const L = this.S.sunL.value as THREE.Vector3, t = V.copy(S.sun.position).sub(S.sun.target.position).normalize(), cs = Math.cos(TURN), sn = Math.sin(TURN); L.set(t.x * cs - t.z * sn, t.y, t.x * sn + t.z * cs); }
    const L = this.S.sunL.value as THREE.Vector3, sk = this.S.skyC.value as THREE.Color, st = Math.min(1, S.sun.intensity / 6.2) * (1 - night); sk.setRGB(1.5, 1.62, 1.72).multiplyScalar(day).add(this.dim.setRGB(.012, .016, .03)); { /* eyes get used to lamplight, more so in the tall rooms, which are lit from far up */ const zn = this.inside ? zoneAt(e.x, e.y, e.z) : 0, to = GAIN * (1 + (zn === 2 ? 1.5 : zn === 1 && e.y > 5 ? .8 : zn === 0 ? 1 : .1) * (1 - day)); this.S.gain.value += (to - this.S.gain.value) * (this.S.gain.value < GAIN ? 1 : .05); } this.S.glow.value = 2.6;
    // which rooms can be seen from here
    const at = this.inside ? zoneAt(e.x, e.y, e.z) : 0, on = new Set<number>([at]), rd = Math.max(this.open[10] ?? 0, this.open[11] ?? 0) > 0; if (this.inside) { if (at === 0) { on.add(1); on.add(4); } else if (at === 1) { if (e.y < F3 + 1) { on.add(0); on.add(4); on.add(5); } if (e.y > 2) on.add(6); if (rd) on.add(2); } else if (at === 2) { if (rd) { on.add(1); on.add(6); } } else { if (at === 4) { on.add(1); on.add(0); on.add(5); } if (at === 5) { on.add(1); on.add(4); } if (at === 6) { on.add(1); if (rd) on.add(2); } if (e.x > 60 && e.x < 69.5 && e.z > 2 && e.z < 13) { if (at > 3) on.add(at - 1); if (at < 7) on.add(at + 1); } } }
    for (const { m, l } of this.doors) m.visible = on.has(l.zone) || on.has(l.group > 9 ? 1 : 0); if (this.inside && at !== 2 && (at === 1 || at === 6) && e.y > F3) this.light(2, day, lamp, st, L);
    this.zones.forEach((z, i) => { z.g.visible = on.has(i); if (z.g.visible) this.light(i, day, lamp, st, L); }); this.zones.forEach((z, i) => { if (!z.g.visible) return; void i; for (const q of z.props) if (q.far && q.at.distanceToSquared(e) > 1) { q.at.copy(e); this.sort(q, e); } });
    const b = this.S.blob.value as THREE.Vector4[]; for (const q of b) q.w = 0; if (this.inside && !G.player.first) { this.local(G.player.vis, V); b[0].set(V.x, V.y, V.z, G.player.ground ? 1 : 0); } { let i = 1; for (const o of G.others.list()) { if (i > 3) break; const [x, z] = toLocal(o.x, o.z), y = (o as unknown as { y?: number }).y; if (y !== undefined) b[i++].set(x, y - this.gy, z, 1); } }
    if (this.inside && this.me.x > 1) { // people and things carried in are lit by the room they stand in
      const l = this.at(this.me.x, this.me.y + 1.2, this.me.z, this.dim), k = Math.max(l.r, l.g, l.b, 1e-4), h = S.hemi; /* skin textures are painted for a blue sky, so the light on people leans cool */ h.color.setRGB((.7 + .3 * l.r / k) * .93, .7 + .3 * l.g / k, (.7 + .3 * l.b / k) * 1.12); h.groundColor.copy(h.color).multiplyScalar(.55); h.intensity = k * this.S.gain.value * Math.PI * .95; G.scene.environmentIntensity = Math.min(.22, k * .25); if (this.shut) { S.shadowR = Math.min(this.radius, 48); }
    }
  }
  /** Light of one room for this hour. */
  private light(i: number, day: number, lamp: number, st: number, L: THREE.Vector3) { const z = this.zones[i], d = day * 1.55 * (1 + st * .5); if (Math.abs(d - z.was) > .03) { z.was = d; this.mix(z, d, lamp); } z.u.sunK.value = st > .02 && (i !== 2 || L.x < .05) && i < 3 ? 1 : 0; }
  private sort(q: Prop, e: THREE.Vector3) { const m = q.m, a = q.near.instanceMatrix.array as Float32Array, b = q.far!.instanceMatrix.array as Float32Array, r = (q.d * (G.set.quality === 'low' ? .6 : G.set.quality === 'high' ? 1.5 : 1)) ** 2; let i = 0, j = 0; for (let k = 0; k < m.length; k += 16) { const d = (m[k + 12] - e.x) ** 2 + (m[k + 13] - e.y) ** 2 + (m[k + 14] - e.z) ** 2; if (d < r) a.set(m.subarray(k, k + 16), 16 * i++); else b.set(m.subarray(k, k + 16), 16 * j++); } q.near.count = i; q.far!.count = j; q.near.visible = i > 0; q.far!.visible = j > 0; q.near.instanceMatrix.needsUpdate = q.far!.instanceMatrix.needsUpdate = true; }
  /** Draws the frame. With the doors shut behind the camera the whole campus is left out. */
  draw(post: Post, far: { scene: THREE.Scene; cam: THREE.PerspectiveCamera }) {
    if (!this.shut) { post.render(G.r, G.scene, G.cam, G.t, far); return; } const keep = new Set<THREE.Object3D>([this.group, G.player.person.root]), S = G.world.sky; for (const o of this.pool) keep.add(o.p.root); for (const o of this.staff) keep.add(o.root);
    for (const o of G.scene.children) { if (!o.visible || keep.has(o) || (o as THREE.Light).isLight || o.renderOrder === -1e9 || o.renderOrder === 1e9) continue; if (o !== S.dome && o.position.lengthSq() > 1) { const q = this.local(o.position, W); if (q.x > 1 && q.x < 98 && Math.abs(q.z) < 38 && q.y > FLOORS[0] - 1 && q.y < F3 + 19 && !(o as THREE.Points).isPoints && !(o as THREE.LineSegments).isLineSegments && o !== S.water && !G.world.landmarks.some(l => l.obj === o)) continue; } o.visible = false; this.off.push(o); }
    const f = G.scene.fog as THREE.FogExp2, d = f.density, k = post.sun.k, dk = post.clouds.dark; f.density = 0; post.sun.k = 0; post.clouds.dark = 0; post.render(G.r, G.scene, G.cam, G.t, this.back); f.density = d; post.sun.k = k; post.clouds.dark = dk; for (const o of this.off) o.visible = true; this.off.length = 0;
  }

  // ---------------- people
  private async people() {
    try { await makeDeskClip(); for (const [i, [x, y, z, r]] of ([[12.35, 0, -4.4, -Math.PI / 2], [54.5, FLOORS[1], -7.0, 0], [14.3, 0, 10.5, 0]] as const).entries()) { const p = await Person.make(randomLook(9100 + i * 13, true)); this.world(x, y, z, p.root.position); p.root.rotation.y = TURN + r; p.play('Idle_Loop', 0); G.scene.add(p.root); this.staff.push(p); } for (let i = 0; i < 12; i++) { const p = await Person.make(randomLook(5000 + i * 37)); p.root.visible = false; G.scene.add(p.root); p.play('Sitting_Desk_Loop', 0); this.pool.push({ p }); await new Promise(q => setTimeout(q, 60)); } } catch (e) { console.warn('library people', e); }
  }
  /** Keeps a dozen students in the seats nearest to the player. */
  private study(dt: number) {
    if (!this.pool.length && !this.staff.length) return; const m = this.me, d2 = (s: Sitter) => (s.c.p[0] - m.x) ** 2 + ((s.c.p[1] - m.y) * 4) ** 2 + (s.c.p[2] - m.z) ** 2; if (this.inside && (this.tick -= dt) < 0) { this.tick = .6; const want = this.sit.filter(s => !this.taken(s.c)).sort((a, b) => d2(a) - d2(b)).slice(0, this.pool.length), idle = this.pool.filter(q => !q.s || !want.includes(q.s)); for (const s of want) { if (this.pool.some(q => q.s === s)) continue; const q = idle.pop(); if (!q) break; if (q.s && d2(q.s) < 81) continue; q.s = s; this.world(s.c.p[0], s.c.p[1], s.c.p[2], q.p.root.position); q.p.root.rotation.y = TURN + s.c.r; q.p.root.visible = true; } }
    for (const q of [...this.pool.map(o => o.p), ...this.staff]) { const r = q.root, show = this.inside && Math.abs(r.position.y - G.player.p.y) < 9; if (!show) { r.visible = false; continue; } r.visible = !this.pool.some(o => o.p === q && !o.s); if (!r.visible) continue; const d = r.position.distanceTo(G.cam.position); q.setLod(d < 9 ? 0 : 1); q.update(d < 25 ? dt : 0); }
  }
  private taken(c: Chair) { return this.look > 0 && this.chairs[this.look - 1] === c; }

  // ---------------- things to do
  prompts(L: Prompt[]) {
    if (!this.inside) return; const m = this.me, P = G.player, by = (x: number, y: number, z: number) => Math.abs(m.y - y) < 1.2 ? Math.hypot(m.x - x, m.z - z) : 99; let best = .95, k = -1; this.chairs.forEach((c, i) => { if (Math.abs(c.p[1] - m.y) > .6) return; const d = Math.hypot(c.p[0] - m.x, c.p[2] - m.z); if (d < best && !this.pool.some(q => q.s?.c === c)) { best = d; k = i; } });
    if (k >= 0) { const c = this.chairs[k]; L.push({ label: 'Sit down', d: best + .6, go: () => { this.look = k + 1; const w = this.world(...c.p, W); P.sit(w.x, w.y, w.z, TURN + c.r, true); } }); }
    { const d = by(22.3, F3, 0); if (d < 2.6) L.push({ label: 'Look at the great book', d, go: () => void G.ui.dialogue(['sign|A photographic journey through Bhutan. Each page is about five feet by seven, and a copy weighs over a hundred pounds.', 'sign|It lies open in its oak case outside the Reading Room.'], 'The great book') }); }
    { const d = by(13.4, 0, 12.1); if (d < 2) L.push({ label: 'Order a coffee', d, go: () => void this.coffee() }); } { const d = by(10.6, 0, -4.5); if (d < 1.7) L.push({ label: 'Ask at the information desk', d, go: () => void this.ask() }); } { const d = by(54.5, FLOORS[1], -3.9); if (d < 2.6) L.push({ label: 'Ask at the reference desk', d, go: () => void this.ask() }); }
    for (const [i, y] of FLOORS.entries()) for (const x of [51.95, 54.45, 56.75]) { const d = by(x, y, 2.6); if (d < 1.4) { L.push({ label: 'Take the elevator', d, go: () => void this.ride(i, x) }); return; } }
  }
  private async ride(from: number, x: number) { const o = NAMES.map((n, i) => ({ n, i })).filter(q => q.i !== from).reverse(), k = await G.ui.dialogue(['sign|Which floor?'], 'Elevator', [...o.map(q => q.n), 'Stay here'], NAMES[from]); if (k < 0 || k >= o.length || !this.inside) return; const w = this.world(x, FLOORS[o[k].i] + .05, 2.1, W); G.snd.ui('click'); G.player.teleport(w.x, w.y, w.z, TURN + Math.PI); G.player.cy = TURN; G.ui.toast(o[k].n); }
  private async coffee() { const O = [['Drip coffee', 3], ['Latte', 5], ['Mocha', 6], ['Americano', 4]] as const, k = await G.ui.dialogue(['them|What can I get started for you?'], 'Barista', [...O.map(([n, c]) => `${n}, $${c}`), 'Nothing, thanks'], 'Suzzallo Espresso'); if (k < 0 || k >= O.length) return; if (G.econ.spend(O[k][1], O[k][0])) G.ui.toast(`${O[k][0]}, still too hot to drink.`); }
  private async ask() { const k = await G.ui.dialogue(['them|Hi. Looking for something?'], 'Librarian', ['The Reading Room', 'Books', 'Nothing, thanks'], 'UW Libraries'); if (k === 0) await G.ui.dialogue(['them|Third floor. Go through the lobby, up either side of the Grand Staircase, and the doors are on the west side of the landing.', 'them|People whisper in there. You will too.'], 'Librarian'); else if (k === 1) await G.ui.dialogue(['them|PB to PR is on two, DS to HA on three, A to DR on four. Government papers and maps are on the ground floor.', 'them|The elevators are at the back, past the reference desk.'], 'Librarian'); }
}
