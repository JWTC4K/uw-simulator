/** One station of the Loop in play: moving stairs, lifts, boards, fares, and the edge of the platform. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp, damp } from '../../core/ctx';
import { CG, grp } from '../world';
import { Indoor, W } from '../indoor';
import type { Prompt } from '../../game/game';
import { Mesh, type V3 } from '../suzzallo/mesh';
import type { Leaf } from '../suzzallo/parts';
import { material } from '../suzzallo/shade';
import * as UDP from '../loopud/plan';
import * as UWP from '../loopuw/plan';
import { HALTS, RAIL } from './line';
import { PAVED } from '../grass';
import { paved } from './heads';
import { due } from './ops';
import { STEEL, YELLOW, rise, type Esc, type LoopBuilt, type Screen } from './kit';

PAVED.push(paved);
export const clock = () => (G.net?.on ? G.net.now() : Date.now()) / 1000;
const PITCH = .405, RUN = .55, M = new THREE.Matrix4(), FARE = 3;
const inb = (b: number[], x: number, z: number, e = 0) => x > b[0] - e && x < b[2] + e && z > b[1] - e && z < b[3] + e;
interface Door { z: number; ax: 'x' | 'z'; at: number; c: number; w: number; y: number; n: 1 | -1 }
const SITE = [
  { P: UWP, near: 210, mid: [-3, 6] as [number, number], home: [0, .1, 12] as V3, deep: 21.5, lob: [UWP.BAR, UWP.TOWER, UWP.WING], floor: UWP.ST, roof: UWP.ROOF, edge: UWP.EDGE, plat: [UWP.P0, UWP.P1], front: 'The Loop at Husky Stadium', gate: [-5, 27, 14, 13] },
  { P: UDP, near: 210, mid: [2, -4] as [number, number], home: [0, .1, 14] as V3, deep: 13.4, lob: [UDP.SLOB, UDP.NLOB], floor: UDP.SL, roof: UDP.NORTHTOP, edge: 5.15, plat: [-58.6, 58.1], front: 'The Loop at U District', gate: [5, 19, 20, 9] }];
interface Cab { y: number; to: number; from: number; t: number; T: number; wait: number; open: number; m: THREE.InstancedMesh; ride: boolean }

export class Station extends Indoor<LoopBuilt> {
  readonly cfg; readonly halt; built!: LoopBuilt; private steps: { e: Esc; m: THREE.InstancedMesh; n: number }[] = []; private cabs: Cab[] = []; private boards: { k: Screen['k']; c: HTMLCanvasElement; t: THREE.CanvasTexture }[] = []; private tick = 0; private blocks: RAPIER.Collider[] = []; paid = false; private plain?: THREE.Object3D[]; private lift = -1;
  constructor(readonly n: number) { const h = HALTS[n], c = SITE[n]; super({ n: h.name + ' Station', key: h.key, origin: h.origin, turn: h.turn, zones: c.P.ZONES, zoneAt: c.P.zoneAt, cells: c.P.cells, front: c.front, mid: c.mid, near: c.near }); this.cfg = c; this.halt = h; }
  get doorsOut(): Door[] { return this.cfg.P.DOORS as Door[]; } get platform() { return this.inside && this.me.y < 3 && this.me.y > -1; }
  protected home: V3 = [0, .1, 12];
  protected ground() { this.home = this.cfg.home; for (const d of this.doorsOut) { const o = -d.n * .3, x = d.ax === 'x' ? d.c : d.at + o, z = d.ax === 'x' ? d.at + o : d.c, w = this.toWorld(x, z); this.blocks.push(G.phys.createCollider(G.R.ColliderDesc.cuboid(d.ax === 'x' ? d.w / 2 + .2 : .1, 1.6, d.ax === 'x' ? .1 : d.w / 2 + .2).setTranslation(w[0], this.halt.y + d.y + 1.5, w[1]).setRotation({ x: 0, y: Math.sin(this.halt.turn / 2), z: 0, w: Math.cos(this.halt.turn / 2) }).setCollisionGroups(grp(CG.BUILD, CG.CHAR)))); } return this.halt.y; }
  protected made(b: LoopBuilt) {
    for (const c of this.blocks) G.phys.removeCollider(c, false); this.blocks = []; this.built = b; // steps, one mesh per flight, lit by the room the flight stands in
    const geo = new Map<number, THREE.BufferGeometry>(); for (const e of b.esc) { const n = Math.ceil(e.L / PITCH) + 1; let g = geo.get(e.w); if (!g) { const q = new Mesh(), w = e.w / 2; q.ink('step', '#b9bdc0', .42, .85); q.quad([-w, 0, -PITCH / 2], [w, 0, -PITCH / 2], [w, 0, PITCH / 2], [-w, 0, PITCH / 2], [0, 1, 0]); q.quad([-w, -.24, -PITCH / 2], [w, -.24, -PITCH / 2], [w, 0, -PITCH / 2], [-w, 0, -PITCH / 2], [0, 0, -1]); q.ink('plaster', YELLOW, .6); q.quad([-w, .002, -PITCH / 2], [w, .002, -PITCH / 2], [w, .002, -PITCH / 2 + .03], [-w, .002, -PITCH / 2 + .03], [0, 1, 0]); for (const s of [-1, 1]) q.quad([s * w, .002, -PITCH / 2], [s * (w - .035), .002, -PITCH / 2], [s * (w - .035), .002, PITCH / 2], [s * w, .002, PITCH / 2], [0, 1, 0]); g = this.geo(q.out()); geo.set(e.w, g); } const m = new THREE.InstancedMesh(g, this.zones[e.zone].mat, n); m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.zones[e.zone].g.add(m); this.steps.push({ e, m, n }); }
    for (const l of b.lifts) { const g = new Mesh(), w = l.w - .3, d = l.d - .24; g.ink('rubber', '#5c6064', .7); g.slab(0, -.14, 0, w, .14, d, .01); g.ink('metal', STEEL, .3, .85); g.slab(0, 2.45, 0, w, .12, d, .01); for (const s of [-1, 1]) { g.quad([s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], [s * w / 2, 1.0, d / 2], [s * w / 2, 1.0, -d / 2], [-s, 0, 0]); g.quad([s * (w / 2 + .01), 0, -d / 2], [s * (w / 2 + .01), 0, d / 2], [s * (w / 2 + .01), 1.0, d / 2], [s * (w / 2 + .01), 1.0, -d / 2], [s, 0, 0]); g.rod([s * (w / 2 - .06), .95, -d / 2 + .1], [s * (w / 2 - .06), .95, d / 2 - .1], .02, 8); for (const z of [-1, 1]) g.slab(s * (w / 2 - .03), 0, z * (d / 2 - .03), .06, 2.45, .06, .005); } g.ink('plaster', '#fff6e8', .4, 0, 3); g.quad([-w * .35, 2.445, -d * .35], [w * .35, 2.445, -d * .35], [w * .35, 2.445, d * .35], [-w * .35, 2.445, d * .35], [0, -1, 0]); g.ink('metal', '#2b2f33', .4, .6); g.slab(w / 2 - .05, 1.05, .4, .03, .4, .2, .004); const m = new THREE.InstancedMesh(this.geo(g.out()), this.zones[l.zone].mat, 1); m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); const y = l.stops[l.stops.length - 1].y; this.cabs.push({ y, to: y, from: y, t: 1, T: 1, wait: 6, open: 1, m, ride: false }); }
    const kinds = new Map<string, Screen[]>(); for (const s of b.screens) { const k = s.k + '|' + (s.w / s.h > 1.95 ? 1 : 0); (kinds.get(k) ?? kinds.set(k, []).get(k)!).push(s); } for (const [k, L] of kinds) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.5, 1.5, 1.5), fog: false }), L.length); L.forEach((s, i) => m.setMatrixAt(i, M.makeRotationY(s.ry).multiply(new THREE.Matrix4().makeScale(s.w, s.h, 1)).setPosition(s.x, s.y, s.z))); m.frustumCulled = false; this.group.add(m); this.boards.push({ k: k.split('|')[0] as Screen['k'], c, t }); }
    void document.fonts?.ready; this.draws(); void material;
  }
  /** Leaves slide into the wall beside them. */
  protected turn(o: { m: THREE.InstancedMesh; l: Leaf; a: number }, a: number) { if (o.a === a) return; o.a = a; const { l, m } = o, k = -a * l.w * .95; m.setMatrixAt(0, M.makeRotationY(l.ry).setPosition(l.x + Math.cos(l.ry) * k, l.y, l.z - Math.sin(l.ry) * k)); m.instanceMatrix.needsUpdate = true; }
  /** Shaft doors open only where the cab stands. */
  protected allows(l: Leaf) { if (!this.built) return false; for (const [i, q] of this.built.lifts.entries()) if (Math.abs(l.x + Math.cos(l.ry) * l.w - q.x) < 1 && Math.abs(Math.abs(l.z - q.z) - q.d / 2) < .2) { const c = this.cabs[i]; return !!c && c.t >= 1 && Math.abs(c.y - l.y) < .1 && c.wait > 0; } return true; }
  protected box(m: THREE.Vector3) { const { x, y, z } = m, B = this.halt.box; if (y > -3 && y < this.cfg.deep && Math.abs(x) < 15.2 && z > B[0] - .4 && z < B[1] + .4) return true; if (y >= this.cfg.deep && y < this.cfg.roof + .6) return this.cfg.lob.some(b => inb(b, x, z, .06)) || this.n === 0 && y < 25 && Math.abs(x) < 15.2 && z > -28 && z < 44 || this.n === 1 && (y < 20.4 && Math.abs(x) < 13 || /* the shafts of the moving stairs, under the tower */ x > UDP.SLOB[0] && x < UDP.SLOB[2] && z > UDP.NLOB[3] && z < UDP.SLOB[1]) || this.steps.some(({ e }) => { const a = (z - e.z) * e.s; return a > -.6 && a < e.L + .6 && Math.abs(x - e.x) < e.w / 2 + .7 && y > e.y - .6 && y < e.y + e.H + 2.4; }); return false; }
  protected enters(m: THREE.Vector3) { return this.doorsOut.some(d => { const o = d.ax === 'x' ? (d.at - m.z) * d.n : (d.at - m.x) * d.n, c = d.ax === 'x' ? m.x : m.z; return o > .06 && o < 1.8 && Math.abs(c - d.c) < d.w / 2 + .3 && Math.abs(m.y - d.y) < 1.4; }); }
  private lobby(e: THREE.Vector3) { return Math.min(...this.cfg.lob.map(b => Math.hypot(Math.max(b[0] - e.x, 0, e.x - b[2]), Math.max(b[1] - e.z, 0, e.z - b[3])))); }
  /** Height of the pavement outside the doors, which slopes; indoors and on the bridge the given height stands. */
  footing(x: number, y: number, z: number, wx: number, wz: number) { const d = this.lobby(W.set(x, 0, z)); if (d < .05) return y; const g = G.world.T.at(wx, wz) - this.halt.y; return Math.abs(g - y) > 1.7 ? y : y + (g + .02 - y) * Math.min(1, d / 1.8); }
  protected peek(e: THREE.Vector3) { if (G.loop?.on) return e.y < 24 && Math.abs(e.x) < 260 && e.z > this.halt.box[0] - 240 && e.z < this.halt.box[1] + 240 && Math.abs(e.x) < 16 + Math.max(0, this.halt.box[0] - e.z, e.z - this.halt.box[1]) * .35; return !G.loop?.room && e.y > this.cfg.floor - 4 && this.lobby(e) < 60; }
  protected sealed(e: THREE.Vector3) { return this.site.zoneAt(e.x, e.y, e.z) === 0 && e.y < this.cfg.deep; }
  protected adapt(at: number) { return at ? .1 : 0; }
  protected eyeIn(e: THREE.Vector3) { return this.site.zoneAt(e.x, e.y, e.z); }
  protected seen(at: number, e: THREE.Vector3, on: Set<number>) {
    if (G.loop?.on && !this.inside) { on.clear(); on.add(0); return; } if (!this.inside) { on.clear(); if (this.n === 0) on.add(1); else for (const [i, b] of this.cfg.lob.entries()) if (Math.hypot(Math.max(b[0] - e.x, 0, e.x - b[2]), Math.max(b[1] - e.z, 0, e.z - b[3])) < 60) on.add(i + 1); if (this.lobby(e) < 9) on.add(0); return; }
    if (this.n === 0) { if (at === 1) { if (e.z > 8 || e.y > 34 && e.z > 0 || this.me.y < 29) on.add(0); } else if (e.y > 16) on.add(1); } else if (at) on.add(0); else for (const [i, q] of [[1, [6, 20, 21]], [2, [5.6, 18, -34]]] as [number, V3][]) if (e.y > 8 && this.framed(q[0], q[1], q[2], 7) || e.y > 2 && Math.hypot(e.z - q[2], e.y - q[1]) < 16) on.add(i);
  }
  protected keep(k: Set<THREE.Object3D>) { G.loop.keeps(k); }
  protected folk() { return G.loop.pax.near(this.n); }
  protected light(i: number, day: number, lamp: number, st: number, L: THREE.Vector3) { super.light(i, day, lamp * (i ? this.n ? 1.4 : 2.6 : 1.5), st, L); }
  /** No sun reaches the platforms. */
  protected sunny(i: number) { return i > 0; }
  get gain() { return this.S.gain; } lit(x: number, y: number, z: number, o: Float32Array) { if (y > this.cfg.floor && !this.cfg.lob.some(b => inb(b, x, z, -.8))) { /* on the pavement: the light just inside the nearest doors */ let d = 1e9, X = x, Z = z; for (const b of this.cfg.lob) { const u = clamp(x, b[0] + 1.2, b[2] - 1.2), v = clamp(z, b[1] + 1.2, b[3] - 1.2), q = Math.hypot(u - x, v - z); if (q < d) { d = q; X = u; Z = v; } } x = X; z = Z; y = Math.max(y, this.cfg.floor + 1); } this.glow(this.site.zoneAt(x, y, z), x, y, z, o); }
  protected after() { const o = this.plain ??= G.world.landmarks.find(l => l.name === this.site.front)?.obj.children.filter(q => q.name === 'shut') ?? []; for (const q of o) q.visible = false; }
  late() { super.late(); if (this.ready && !this.group.visible && this.plain) for (const q of this.plain) q.visible = true; if (!this.ready || !this.group.visible) return; const e = this.eye, t = clock(); for (const s of this.steps) { const d = Math.hypot(e.x - s.e.x, e.z - clamp(e.z, Math.min(s.e.z, s.e.z + s.e.s * s.e.L), Math.max(s.e.z, s.e.z + s.e.s * s.e.L)), e.y - clamp(e.y, s.e.y, s.e.y + s.e.H)), on = d < 70 && this.zones[s.e.zone].g.visible; s.m.visible = on; if (on) this.climb(s, t); } }
  private climb(s: { e: Esc; m: THREE.InstancedMesh; n: number }, t: number) { const { e, m, n } = s, A = m.instanceMatrix.array as Float32Array, ph = ((e.up ? t : -t) * RUN % PITCH + PITCH) % PITCH; for (let i = 0; i < n; i++) { const a = (i - .5) * PITCH + ph, o = i * 16, q = clamp(a, 0, e.L); A.fill(0, o, o + 16); A[o] = e.s; A[o + 5] = 1; A[o + 10] = e.s; A[o + 12] = e.x; A[o + 13] = e.y + rise(q, e.H) - (a < .15 || a > e.L - .15 ? .03 : 0); A[o + 14] = e.z + e.s * a; A[o + 15] = 1; } m.instanceMatrix.needsUpdate = true; }

  update(dt: number) {
    super.update(dt); if (!this.ready) return; const P = G.player, m = this.me, t = clock(), far = Math.abs(P.p.x - this.halt.origin[0]) + Math.abs(P.p.z - this.halt.origin[1]) > 260; if (far) return;
    // carried by the moving stairs
    if (this.inside && P.mode === 'foot') for (const { e } of this.steps) { const a = (m.z - e.z) * e.s; if (a < -.1 || a > e.L + .1 || Math.abs(m.x - e.x) > e.w / 2 + .1) continue; const y = e.y + rise(clamp(a, 0, e.L), e.H); if (Math.abs(m.y - y) > .6) continue; const da = (e.up ? 1 : -1) * RUN * dt, dy = rise(clamp(a + da, 0, e.L), e.H) - rise(clamp(a, 0, e.L), e.H), [wx, wz] = this.toWorld(m.x, m.z + e.s * da); P.move(W.set(wx - P.p.x, dy + (dy > 0 ? .004 : -.004), wz - P.p.z)); break; }
    if ((this.tick -= dt) < 0) { this.tick = 1; if (this.group.visible) this.draws(); }
    for (const [i, c] of this.cabs.entries()) { const l = this.built.lifts[i]; if (c.t < 1) { c.t = Math.min(1, c.t + dt / c.T); const k = c.t * c.t * (3 - 2 * c.t); c.y = c.from + (c.to - c.from) * k; if (c.t >= 1) { c.wait = 9; G.snd.loop('lift', this.inside ? 1 : 0); } } else if ((c.wait -= dt) < -8 && this.lift !== i && Math.random() < dt * .08) this.send(i, l.stops[Math.random() * l.stops.length | 0].y); M.makeTranslation(l.x, c.y, l.z); c.m.setMatrixAt(0, M); c.m.instanceMatrix.needsUpdate = true; const z = this.site.zoneAt(l.x, c.y + 1, l.z); c.m.material = this.zones[z].mat; c.m.visible = this.zones[z].g.visible;
      if (this.lift === i) { const [x, z] = this.toWorld(l.x, l.z); P.carry(x, c.y + this.gy, z); P.person.root.position.set(x, c.y + this.gy, z); P.person.play('Idle_Loop', .2); if (c.t >= 1 && c.wait < 8.2) { const s = l.stops.find(q => Math.abs(q.y - c.y) < .1)!, [a, b] = this.toWorld(l.x, l.z + s.side * (l.d / 2 + .75)); this.lift = -1; P.mode = 'foot'; P.col.setEnabled(true); P.teleport(a, s.y + this.gy, b, s.side > 0 ? this.halt.turn : Math.PI + this.halt.turn); this.local(P.p, this.me); G.ui.toast(s.name, 'note'); } } }
    void t; void damp;
  }
  private send(i: number, y: number) { const c = this.cabs[i]; if (c.t < 1 || Math.abs(c.y - y) < .1) { c.wait = Math.max(c.wait, 5); return; } c.from = c.y; c.to = y; c.t = 0; c.T = 1.6 + Math.abs(y - c.y) / 2.6; c.wait = 0; }
  prompts(L: Prompt[]) {
    const m = this.me, P = G.player; if (P.mode === 'sit') { L.push({ label: 'Stand up', go: () => P.stand(), d: .1 }); return; } if (this.lift >= 0 || P.mode !== 'foot' || !this.ready) return; const at = (q: { x: number; y: number; z: number }, x = 0, z = 0) => Math.abs(q.y - m.y) < 1.4 ? Math.hypot(q.x + x - m.x, q.z + z - m.z) : 99, B = this.built;
    if (m.y < -.45) { L.push({ label: 'Climb back to the platform', go: () => this.rescue(), d: .1 }); return; }
    for (const q of B.tvms) { const d = at(q, Math.sin(q.r) * .7, Math.cos(q.r) * .7); if (d < 1.1) { const s = G.s as { loop?: number }; L.push(s.loop ? { label: `Loop card: ${s.loop} ${s.loop === 1 ? 'ride' : 'rides'}. Add a ride for $${FARE}`, go: () => this.buy(1), d } : { label: `Buy a Loop ticket, $${FARE}`, go: () => this.buy(1), d }); break; } }
    for (const q of B.readers) { const d = at(q); if (d < 1.2) { L.push(this.paid ? { label: 'Tapped. Have a good trip', go: () => G.snd.loop('tap'), d: d + .4 } : { label: 'Tap your Loop card', go: () => this.tap(), d }); break; } }
    for (const q of B.benches) { const dx = m.x - q.x, dz = m.z - q.z, c = Math.cos(q.r), s = Math.sin(q.r), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(q.y - m.y) < 1 && Math.abs(lx) < 1.4 && Math.abs(lz) < 1.25) { const f = lz > 0 ? 1 : -1, sx = (Math.round(clamp(lx, -.9, .9) / .6 - .5) + .5) * .6, x = q.x + sx * c + f * .36 * s, z = q.z - sx * s + f * .36 * c, [a, b] = this.toWorld(x, z); L.push({ label: 'Sit down', go: () => P.sit(a, q.y + this.gy, b, q.r + this.halt.turn + (f > 0 ? 0 : Math.PI)), d: .7 }); break; } }
    for (const [i, l] of B.lifts.entries()) for (const s of l.stops) { if (Math.abs(m.y - s.y) > 1 || Math.abs(m.x - l.x) > 1.1 || Math.abs(m.z - l.z - s.side * (l.d / 2 + .6)) > .9) continue; const c = this.cabs[i], here = c.t >= 1 && Math.abs(c.y - s.y) < .1; if (!here) { L.push({ label: c.t < 1 && Math.abs(c.to - s.y) < .1 ? 'The elevator is coming' : 'Call the elevator', go: () => this.send(i, s.y), d: .4 }); continue; } c.wait = Math.max(c.wait, 1); const k = l.stops.indexOf(s), up = l.stops[(k + 1) % l.stops.length], dn = l.stops[(k + l.stops.length - 1) % l.stops.length]; for (const [j, q] of (up === dn ? [up] : [up, dn]).entries()) L.push({ label: `Elevator to: ${q.name}`, go: () => { this.lift = i; P.mode = 'busy'; P.col.setEnabled(false); P.yaw = (s.side > 0 ? 0 : Math.PI) + this.halt.turn; P.person.root.rotation.set(0, P.yaw, 0); this.send(i, q.y); }, d: .3 + j * .05 }); }
  }
  /** Back up from the track, or out of the way of a train. */
  rescue(why = '') { const P = G.player, m = this.me, s = m.x > 0 ? 1 : -1, [x, z] = this.toWorld(s * (this.cfg.edge - 1.3), clamp(m.z, this.cfg.plat[0] + 2, this.cfg.plat[1] - 2)); P.teleport(x, this.gy, z); if (why) { G.ui.toast(why, 'warn'); G.snd.fall(1); } }
  private buy(n: number) { if (!G.econ.spend(n * FARE, 'Loop ticket')) return; const s = G.s as { loop?: number }; s.loop = (s.loop ?? 0) + n; G.snd.ui('click'); G.ui.toast('Ticket on your Loop card. Tap a yellow reader before you board.', 'note'); }
  private tap() { const s = G.s as { loop?: number }; if (!s.loop) { G.ui.toast('No ride on your Loop card. Buy one at a ticket machine.', 'warn'); return; } s.loop--; this.paid = true; G.loop.paid(); G.snd.loop('tap'); G.ui.toast(`Tapped. ${s.loop} left on the card.`, 'note'); }
  /** Boards over the platforms and in the lobbies. */
  private draws() {
    const t = clock(), D = (d: 1 | -1) => due(this.n, d, t).slice(0, 3).map(([s]) => s), f = (s: number) => s <= 0 ? 'NOW' : s < 60 ? '< 1 min' : `${Math.round(s / 60)} min`, N = this.n ? 'Northbound' : 'U District', S = this.n ? 'Univ of Washington' : 'Southbound', hour = G.s.hour, hh = `${(Math.floor(hour) + 11) % 12 + 1}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`;
    for (const { k, c, t: tx } of this.boards) { const x = c.getContext('2d')!; x.fillStyle = '#05070b'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#1fa08c'; x.fillRect(0, 0, 512, 46); x.fillStyle = '#fff'; x.font = '700 27px Barlow, Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText(k === 'both' ? 'THE LOOP DEPARTURES' : 'THE LOOP ARRIVALS', 14, 25); x.textAlign = 'right'; x.fillText(hh, 498, 25); x.textAlign = 'left'; const rows: [string, string][] = k === 'both' || k === 'info' ? [...D(1).slice(0, 2).map((s): [string, string] => [N, f(s)]), ...D(-1).slice(0, 2).map((s): [string, string] => [S, f(s)])] : D(k === 'north' ? 1 : -1).map(s => [k === 'north' ? N : S, f(s)]); const h = 206 / rows.length; rows.forEach(([a, b], i) => { const y = 48 + h * (i + .5); x.fillStyle = i % 2 ? '#0c1119' : '#05070b'; x.fillRect(0, y - h / 2, 512, h); x.fillStyle = '#ffb52e'; x.font = `600 ${rows.length > 3 ? 31 : 37}px Barlow, Arial, sans-serif`; x.fillText(a, 16, y, 340); x.textAlign = 'right'; x.fillText(b, 496, y); x.textAlign = 'left'; }); tx.needsUpdate = true; }
  }
  /** Set down here from a train. */
  enter() { if (!this.ready) return; this.inside = true; this.local(G.player.p, this.me); }
  /** Out of the lift where the player is, for a fast travel that takes them away mid-ride: the lift stops carrying them once they are far off, and they would be left held for good. */
  unlift() { if (this.lift < 0) return; const P = G.player; this.lift = -1; P.mode = 'foot'; P.col.setEnabled(true); }
  get rail() { return RAIL; }
}
