/** How bodies move on the mountain: poles that touch the ground, feet that meet the slope, and scenes in which somebody falls and somebody else really has hold of them.
 * A scene body is described by where the hips are in the world, which way the spine and the chest point, and where hands and feet go, by the clock. Hands can be handed a point in the world instead, so two people can hold on to each other whatever else they do. */
import * as THREE from 'three';
import type { Person } from '../../npc/chars';
import { limb, turnWorld } from '../../npc/pose';
import { NAMES, solve, type Spec, type V3 } from '../../hero/poses';
import { armPose } from '../../vehicles/ride';
import { POLE, type Gear } from './gear';
import { arm, fingers, held, leg, seat, type Hold } from './grip';

const V = THREE.Vector3, Q = THREE.Quaternion;
export const HIP = .93;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (k: number) => { const t = cl(k); return t * t * (3 - 2 * t); };
/** How far t is between a and b, eased. */ export const over = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

// ---------------- poses in short form
type P2 = [number, number, number];
export interface Quick { hip?: P2; pr?: V3; s1?: V3; s2?: V3; s3?: V3; nk?: V3; hd?: V3; cl?: number; cr?: number; /** Ankles, wrists. */ lf?: P2; rf?: P2; lh?: P2; rh?: P2; /** Knee and elbow directions. */ lk?: P2; rk?: P2; le?: P2; re?: P2; /** Toes, and the top of the foot. */ lt?: P2; rt?: P2; lu?: P2; ru?: P2; /** Fingers and palms. */ ld?: P2; rd?: P2; ln?: P2; rn?: P2; /** Fists. */ lc?: number; rc?: number }
const Z: V3 = [0, 0, 0];
/** Fills in a standing person around what is said. */
export function pose(q: Quick): Spec {
  const hip = q.hip ?? [0, HIP, 0], hand = (p: P2, m: 1 | -1, d?: P2): P2 => d ?? (() => { const x = p[0] - m * .2, y = p[1] - (hip[1] + .5), z = p[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; })(), lh = q.lh ?? [.27, .9, .07], rh = q.rh ?? [-.27, .9, .07];
  return { pel: hip, pr: q.pr ?? Z, s1: q.s1 ?? Z, s2: q.s2 ?? Z, s3: q.s3 ?? Z, nk: q.nk ?? Z, hd: q.hd ?? Z, cl: q.cl ?? 0, cr: q.cr ?? 0,
    lf: { p: q.lf ?? [.11, .075, 0], k: q.lk ?? [.2, 0, 1], f: q.lt ?? [.2, 0, 1], u: q.lu ?? [0, 1, 0], b: 0 }, rf: { p: q.rf ?? [-.11, .075, 0], k: q.rk ?? [-.2, 0, 1], f: q.rt ?? [-.2, 0, 1], u: q.ru ?? [0, 1, 0], b: 0 },
    lh: { p: lh, e: q.le ?? [.5, -.4, -1], d: hand(lh, 1, q.ld), n: q.ln ?? [-1, -.1, .1], c: q.lc ?? .25 }, rh: { p: rh, e: q.re ?? [-.5, -.4, -1], d: hand(rh, -1, q.rd), n: q.rn ?? [1, -.1, .1], c: q.rc ?? .25 } };
}
const flat = (s: Spec): number[] => { const f = (q: Spec['lf']) => [...q.p, ...q.k, ...(q.f ?? [0, 0, 1]), ...(q.u ?? [0, 1, 0]), q.b ?? 0], h = (q: Spec['lh']) => [...q.p, ...q.e, ...q.d, ...q.n, q.c ?? .25]; return [...s.pel, ...(s.pr ?? Z), ...(s.s1 ?? Z), ...(s.s2 ?? Z), ...(s.s3 ?? Z), ...(s.nk ?? Z), ...(s.hd ?? Z), s.cl ?? 0, s.cr ?? 0, ...f(s.lf), ...f(s.rf), ...h(s.lh), ...h(s.rh)]; };
function build(a: ArrayLike<number>): Spec { let i = 0; const v = (): V3 => [a[i++], a[i++], a[i++]], f = () => ({ p: v(), k: v(), f: v(), u: v(), b: a[i++] }), h = () => ({ p: v(), e: v(), d: v(), n: v(), c: cl(a[i++]) }); return { pel: v(), pr: v(), s1: v(), s2: v(), s3: v(), nk: v(), hd: v(), cl: a[i++], cr: a[i++], lf: f(), rf: f(), lh: h(), rh: h() }; }

/** Where a scene body is at one moment. p: hips in the world, u: along the spine, f: out of the chest. */
export interface Shape { p: THREE.Vector3; u: THREE.Vector3; f: THREE.Vector3; s: Spec }
export interface Key { t: number; p: THREE.Vector3; u: THREE.Vector3; f: THREE.Vector3; s: Quick | Spec }
/** A body's way through a scene, drawn as one curve through its keys, so weight carries over from one to the next. */
export class Track {
  private t: number[]; private a: Float64Array[]; private m: Float64Array[] = [];
  constructor(K: Key[]) {
    this.t = K.map(k => k.t); this.a = K.map(k => Float64Array.from([...k.p.toArray(), ...k.u.clone().normalize().toArray(), ...k.f.clone().normalize().toArray(), ...flat('pel' in k.s ? k.s as Spec : pose(k.s))]));
    const n = K.length, w = this.a[0].length; for (let i = 0; i < n; i++) { const o = new Float64Array(w), l = Math.max(0, i - 1), r = Math.min(n - 1, i + 1); for (let j = 0; j < w; j++) { const d0 = i ? (this.a[i][j] - this.a[l][j]) / (this.t[i] - this.t[l]) : 0, d1 = i < n - 1 ? (this.a[r][j] - this.a[i][j]) / (this.t[r] - this.t[i]) : 0; o[j] = !i || i === n - 1 || d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); } this.m.push(o); }
  }
  get start() { return this.t[0]; } get end() { return this.t.at(-1)!; }
  at(t: number): Shape {
    const T = this.t, n = T.length; let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[Math.min(n - 1, i + 1)] - T[i] || 1, k = cl((t - T[i]) / h), k2 = k * k, k3 = k2 * k, A = this.a[i], B = this.a[Math.min(n - 1, i + 1)], M = this.m[i], N = this.m[Math.min(n - 1, i + 1)], o = new Float64Array(A.length), c0 = 2 * k3 - 3 * k2 + 1, c1 = (k3 - 2 * k2 + k) * h, c2 = 3 * k2 - 2 * k3, c3 = (k3 - k2) * h; for (let j = 0; j < o.length; j++) o[j] = c0 * A[j] + c1 * M[j] + c2 * B[j] + c3 * N[j];
    return { p: new V(o[0], o[1], o[2]), u: new V(o[3], o[4], o[5]).normalize(), f: new V(o[6], o[7], o[8]), s: build(o.subarray(9)) };
  }
}
/** Mixes two moments. */
export function blend(a: Shape, b: Shape, k: number): Shape { if (k <= 0) return a; if (k >= 1) return b; const x = flat(a.s), y = flat(b.s); return { p: a.p.clone().lerp(b.p, k), u: a.u.clone().lerp(b.u, k).normalize(), f: a.f.clone().lerp(b.f, k), s: build(x.map((v, i) => v + (y[i] - v) * k)) }; }

/** Something in the world for a hand or a foot. d: fingers (toes), n: palm (top of the foot), e: elbow (knee). w: how much of it to follow. */
export interface Reach { at: THREE.Vector3; w?: number; d?: THREE.Vector3; n?: THREE.Vector3; e?: THREE.Vector3; c?: number; /** What the fingers close round, or the shape they take, instead of c. */ g?: Hold; /** `at` is where the palm, or the middle of what it holds, goes, not the wrist. */ on?: boolean }
const M4 = new THREE.Matrix4(), ax = new V(), qr = new Q(), acted = new WeakSet<Person>();
/** Puts a body into a moment of a scene. w below 1 leaves some of what the clip underneath does. */
export function put(p: Person, o: Shape, r: { lh?: Reach; rh?: Reach; lf?: Reach; rf?: Reach } = {}, w = 1) {
  const h = p.inner.scale.x, u = o.u, f = o.f.addScaledVector(u, -o.f.dot(u)).normalize(); ax.crossVectors(u, f); qr.setFromRotationMatrix(M4.makeBasis(ax, u, f)); const R = p.root, at = o.p.clone().addScaledVector(u, -HIP * h);
  if (w >= 1) { R.position.copy(at); R.quaternion.copy(qr); } else { R.position.lerp(at, w); R.quaternion.slerp(qr, w); } R.updateWorldMatrix(true, false);
  const inv = R.getWorldQuaternion(new Q()).invert(), dir = (v: THREE.Vector3): V3 => v.clone().applyQuaternion(inv).toArray() as V3, mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  for (const k of ['lh', 'rh'] as const) { const q = r[k]; if (!q) continue; const g = q.w ?? 1, H = o.s[k], at = q.on && q.d && q.n ? seat(q.at, q.d, q.n, q.g ?? q.c ?? .25, h) : q.at.clone(); H.p = mix(H.p, R.worldToLocal(at).divideScalar(h).toArray() as V3, g); if (q.d) H.d = mix(H.d, dir(q.d), g); if (q.n) H.n = mix(H.n, dir(q.n), g); if (q.e) H.e = mix(H.e, dir(q.e), g); if (q.c !== undefined) H.c = (H.c ?? .25) + (q.c - (H.c ?? .25)) * g; }
  for (const k of ['lf', 'rf'] as const) { const q = r[k]; if (!q) continue; const g = q.w ?? 1, H = o.s[k]; H.p = mix(H.p, R.worldToLocal(q.at.clone()).divideScalar(h).toArray() as V3, g); if (q.d) H.f = mix(H.f!, dir(q.d), g); if (q.n) H.u = mix(H.u!, dir(q.n), g); if (q.e) H.k = mix(H.k, dir(q.e), g); }
  // the trunk comes from the shared solver; legs and arms are set here as hinges, in the world, so that a held hand stays on its point
  const P = solve(p.bones, o.s), B = p.bones, was = w < 1 ? NAMES.map(n => B[n]?.quaternion.clone()) : null, y0 = B.pelvis.position.clone(); for (const n of NAMES) if (P.q[n] && B[n]) B[n].quaternion.copy(P.q[n]); w >= 1 ? B.pelvis.position.copy(P.pel) : B.pelvis.position.lerpVectors(y0, P.pel, w); R.updateWorldMatrix(false, true); const rq = R.getWorldQuaternion(new Q()), W = (v: V3) => new V(...v).applyQuaternion(rq), L = (v: V3) => R.localToWorld(new V(...v).multiplyScalar(h));
  for (const [k, s] of [['lf', 'l'], ['rf', 'r']] as const) { const H = o.s[k]; leg(B, s, L(H.p), W(H.k), W(H.f ?? [0, 0, 1]), W(H.u ?? [0, 1, 0]), h); }
  for (const [k, s] of [['lh', 'l'], ['rh', 'r']] as const) { const H = o.s[k], q = r[k], g = q?.w ?? 1, on = !!q?.on && g > .999; arm(B, s, { at: on ? q!.at : L(H.p), on, d: W(H.d), n: W(H.n), e: W(H.e), g: q?.g ?? H.c ?? .25, g0: q?.g !== undefined && g < 1 ? H.c ?? .25 : undefined, gw: g }, h); }
  if (was) NAMES.forEach((n, i) => { if (was[i]) B[n].quaternion.copy(was[i]!.slerp(B[n].quaternion, w)); }); acted.add(p); p.stands(false); R.updateWorldMatrix(false, true);
}
/** Hands a body back to its clips after a scene. */
export function free(p: Person, clip = 'Idle_Loop') { if (!acted.has(p)) return; acted.delete(p); p.mixer.stopAllAction(); p.cur = ''; p.play(clip, 0); p.mixer.update(0); p.root.rotation.set(0, p.root.rotation.y, 0); }
export const moved = (p: Person) => acted.has(p);

// ---------------- walking with poles over real ground
const a = new V(), b = new V(), q1 = new Q(), q2 = new Q();
/** Moves a hand to a point in the world with fingers along d and the palm facing n. c: what the fingers do. w: how much. on: the point is where the palm, or the thing it holds, goes. Call it inside Hiker.more. */
export function reach(p: Person, s: 'l' | 'r', at: THREE.Vector3, dw: THREE.Vector3, nw: THREE.Vector3, c: Hold = .2, w = 1, elbow?: THREE.Vector3, on = false) { if (w <= 0) return; const y = p.root.rotation.y, m = s === 'l' ? 1 : -1; arm(p.bones, s, { at, on, d: dw, n: nw, e: elbow ?? new V(Math.cos(y) * m * .5 - Math.sin(y) * .4, -1, -Math.sin(y) * m * .5 - Math.cos(y) * .4), g: c }, p.inner.scale.x, w); }
/** Turns the head and neck towards a point. */
export function gaze(p: Person, at: THREE.Vector3, w = 1) { if (w <= 0) return; const h = p.bones.Head.getWorldPosition(new V()), y = p.root.rotation.y, dx = at.x - h.x, dz = at.z - h.z; let t = Math.atan2(dx, dz) - y; t = cl(Math.atan2(Math.sin(t), Math.cos(t)), -1.15, 1.15) * w; const e = cl(Math.atan2(at.y - h.y - .08, Math.hypot(dx, dz)), -.7, .9) * w, r = new V(Math.cos(y + t), 0, -Math.sin(y + t)); for (const [n, k] of [['neck_01', .45], ['Head', .55]] as const) turnWorld(p.bones[n], new Q().setFromAxisAngle(r, -e * k).multiply(new Q().setFromAxisAngle(new V(0, 1, 0), t * k))); }
/** A body on a ladder. rungs: from the foot up. c: which rung the feet are at. yaw: the way the climber faces. slip: one foot loses its rung, 0 to 1. */
export function climb(p: Person, rungs: THREE.Vector3[], c: number, yaw: number, slip = 0, free1: Reach | null = null) {
  const F = new V(Math.sin(yaw), 0, Math.cos(yaw)), X = new V(F.z, 0, -F.x), n = rungs.length, step = rungs[1].clone().sub(rungs[0]), at = (i: number) => i < 0 ? rungs[0].clone().addScaledVector(step, i) : i > n - 1 ? rungs[n - 1].clone().addScaledVector(step, i - n + 1) : rungs[Math.floor(i)].clone().lerp(rungs[Math.min(n - 1, Math.floor(i) + 1)], i % 1), q = Math.floor(c / 2), f = c / 2 - q, A = 2 * q + 2 * smooth(f * 2), B = 2 * q - 1 + 2 * smooth(f * 2 - 1), off = (k: number) => Math.sin(cl(k) * Math.PI) * .09, up = step.clone().normalize(), out = F.clone().addScaledVector(up, -F.dot(up)).normalize().negate();
  const foot = (i: number, m: number, k: number) => at(i).addScaledVector(X, m * .13).addScaledVector(up, .1).addScaledVector(F, -.12).addScaledVector(out, off(k)), hold = (i: number, m: number, k: number) => at(i).addScaledVector(X, m * .22).addScaledVector(out, off(k) * .8), over1 = F.clone().multiplyScalar(.35).add(up).normalize(), rung = { r: .02 }, loose = (k: number): Hold => k > 0 && k < 1 ? .35 : rung, sway = Math.sin(c * Math.PI) * .035;
  const s = pose({ s1: [.12, 0, 0], s2: [.1, 0, sway * 2], s3: [.05, 0, 0], nk: [-.3, 0, 0], hd: [-.25, 0, 0], cl: .1, cr: .1, lk: [.45, 0, 1], rk: [-.45, 0, 1] }), l = foot(B, 1, f * 2 - 1), r = foot(A, -1, f * 2); if (slip) r.addScaledVector(up, -.34 * slip).addScaledVector(out, .16 * slip).addScaledVector(X, .1 * slip);
  put(p, { p: at((A + B) / 2 + 2.75 - slip * .45).addScaledVector(out, .4 + .05 * slip).addScaledVector(X, sway), u: up.clone().lerp(new V(0, 1, 0), .25).normalize(), f: F.clone(), s }, { lf: { at: l, d: F.clone().addScaledVector(up, .1), n: up, e: F.clone().addScaledVector(X, .5) }, rf: { at: r, d: F.clone().addScaledVector(up, .1 - .8 * slip), n: up, e: F.clone().addScaledVector(X, -.5) }, lh: { at: hold(Math.min(n - 1, A + 5), 1, A + 5 > n - 1 ? 0 : f * 2), on: true, d: over1, n: F, g: A + 5 > n - 1 ? rung : loose(f * 2) }, rh: free1 ?? { at: hold(Math.min(n - 1, B + 5), -1, B + 5 > n - 1 ? 0 : f * 2 - 1), on: true, d: over1, n: F, g: B + 5 > n - 1 ? rung : loose(f * 2 - 1) } });
}

/** One hiker: keeps their feet on the slope and their poles in their hands. Runs after the clip has moved the body. */
export class Hiker {
  /** both: a pole in each hand. one: both in the right hand, so the left can talk. none: they hang on the pack. */ hold: 'both' | 'one' | 'none' = 'both'; private k = { l: 0, r: 0 }; private sink = 0; private go = 0; private lift = { l: 0, r: 0 };
  /** What the arms and head do on top of it all, this frame only. */ more: (() => void)[] = [];
  constructor(public p: Person, public gear: Gear | null, private ground: (x: number, z: number) => number) { }
  update(dt: number, o: { feet?: boolean; near?: boolean } = {}) {
    const { p } = this, R = p.root, P = this.gear?.poles, h = p.inner.scale.x; if (!R.visible || moved(p)) { this.more.length = 0; if (P) P.l.visible = P.r.visible = false; return; } const near = o.near ?? p.lod === 0; if (P) P.l.visible = P.r.visible = this.hold !== 'none'; if (!near && !P) { this.more.length = 0; return; }
    armPose(p, B => {
      const y0 = R.position.y, yaw = R.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), L = { l: 0, r: 0 }, z = (s: 'l' | 'r') => { B['foot_' + s].getWorldPosition(a); return (a.x - R.position.x) * fx + (a.z - R.position.z) * fz; }, zl = z('l'), zr = z('r'), walk = /^(Walk|Jog|Sprint)/.test(p.cur);
      this.go += ((walk ? 1 : 0) - this.go) * Math.min(1, dt * 7);
      // feet: each goes as far up or down as the ground under it, and the hips sink so the lower one reaches
      if (o.feet !== false && near) {
        const want: Record<string, THREE.Vector3> = {}; for (const s of ['l', 'r'] as const) { const t = B['foot_' + s].getWorldPosition(new V()); L[s] = cl(this.ground(t.x, t.z) - y0, -.34, .34); want[s] = t; } const low = Math.min(0, L.l, L.r); this.sink += (low - this.sink) * Math.min(1, dt * 14); B.pelvis.position.y += this.sink / h * .9; B.pelvis.updateWorldMatrix(false, true); const grade = (this.ground(R.position.x + fx * .5, R.position.z + fz * .5) - this.ground(R.position.x - fx * .5, R.position.z - fz * .5));
        for (const s of ['l', 'r'] as const) { want[s].y += L[s]; B['calf_' + s].getWorldPosition(b); limb(B['thigh_' + s], B['calf_' + s], B['foot_' + s], want[s], new V(fx, .15, fz)); turnWorld(B['foot_' + s], q1.setFromAxisAngle(a.set(fz, 0, -fx), -Math.atan(cl(grade, -.7, .7)) * .8)); }
        if (walk) { const g = cl(grade, -.4, .7) * .34 + .05; turnWorld(B.spine_01, q1.setFromAxisAngle(a.set(fz, 0, -fx), g)); turnWorld(B.neck_01, q1.setFromAxisAngle(a.set(fz, 0, -fx), -g * .7)); }
      }
      if (this.hold !== 'both' && near) for (const s of (this.hold === 'none' ? ['l', 'r'] : ['l']) as ('l' | 'r')[]) fingers(B, s, .22, h);
      if (!P || this.hold === 'none') { for (const f of this.more.splice(0)) f(); return; }
      const hip = B.pelvis.getWorldPosition(new V()), run = /^(Jog|Sprint)/.test(p.cur);
      for (const s of ['l', 'r'] as const) {
        const m = s === 'l' ? 1 : -1, pole = P[s]; if (s === 'l' && this.hold === 'one') { continue; }
        const k = cl((s === 'l' ? zr - zl : zl - zr) / (.5 * h), -1.1, 1.1), up = cl((k - this.k[s]) / Math.max(dt, .004) * .16); this.k[s] = k; this.lift[s] += (up - this.lift[s]) * Math.min(1, dt * 16); const g = this.go;
        // the hand swings with the far foot; the tip stays behind it and only leaves the ground on the way forward
        const hz = (.30 + (run ? .1 : .15) * k) * g + .3 * (1 - g), tz = hz - (.24 + .16 * k) * g - .02 * (1 - g), hx = m * (.27 + .03 * (1 - g)), tx = m * (.31 + .05 * (1 - g)), W = (x: number, zz: number) => new V(R.position.x + fz * x + fx * zz, 0, R.position.z - fx * x + fz * zz), H = W(hx * h, hz), T = W(tx, tz); T.y = this.ground(T.x, T.z) + (run ? .12 + .1 * this.lift[s] : .1 * this.lift[s] * g); const run2 = Math.hypot(H.x - T.x, H.z - T.z); H.y = cl(T.y + Math.sqrt(Math.max(.2, (POLE - .012) ** 2 - run2 * run2)), hip.y + .02, hip.y + .36 * h);
        const ax0 = new V().copy(H).sub(T).normalize(), F = new V(fx, 0, fz), side = new V(fz, 0, -fx).multiplyScalar(-m), two = this.hold === 'one' && s === 'r', gr: Hold = { r: two ? .023 : .0155 }; // palm faces in, the grip runs up through the closed hand
        arm(B, s, { at: H, on: true, d: F.clone().addScaledVector(ax0, -F.dot(ax0)).normalize(), n: side.addScaledVector(F, -.12), e: new V(fz, 0, -fx).multiplyScalar(m * .3).add(new V(-fx * .8, -1, -fz * .8)), g: gr }, h);
        const G = held(B, s, gr, h), dir = G.at.clone().sub(T).normalize(); if (two) { this.set(pole, G.at.clone().addScaledVector(G.d, .0135), dir); this.set(P.l, G.at.clone().addScaledVector(G.d, -.0135), dir.clone().addScaledVector(F, .02).normalize()); } else this.set(pole, G.at, dir);
      }
      for (const f of this.more.splice(0)) f();
    });
  }
  private set(o: THREE.Object3D, at: THREE.Vector3, up: THREE.Vector3) { const R = this.p.root; q2.setFromUnitVectors(a.set(0, 1, 0), up); o.quaternion.copy(R.getWorldQuaternion(q1).invert().multiply(q2)); o.position.copy(R.worldToLocal(b.copy(at))); }
}
