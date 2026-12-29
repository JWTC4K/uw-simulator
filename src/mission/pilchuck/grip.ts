/** Arms, legs and hands that bend the way real ones do: elbows and knees are hinges, a turned palm turns the forearm with it, wrists stop where wrists stop, and fingers close round the thing they hold until their skin touches it.
 * All of the game's rigs rest with unrotated bones, so every joint is set outright from the rest pose and nothing a clip did to a finger is left over. The rig has bones for the index and the middle finger; the middle one carries the ring and little finger with it. */
import * as THREE from 'three';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = new THREE.Matrix4();
type Bones = Record<string, THREE.Object3D>; export type Side = 'l' | 'r';
/** What the fingers do. A number goes from flat (0) over loose (.25) to a fist (1). r: they close round something of that radius in metres, a pole or a wrist. */
export type Hold = number | 'flat' | 'splay' | 'pat' | 'shake' | 'palm' | 'point' | { r: number };
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Half the thickness of a finger, and from the bone plane of the hand to the skin of the palm. */ const SKIN = .0095, PALM = .021;

/** A hand at rest: M along it, P out of the palm, S towards the thumb. */
interface Rest { M: THREE.Vector3; P: THREE.Vector3; S: THREE.Vector3; q: THREE.Quaternion; f: Record<'index' | 'middle', { o: [number, number]; l: [number, number, number]; a: [number, number, number] }>; t: { o: THREE.Vector3; l: [number, number, number]; d: THREE.Vector3[] }; up: THREE.Vector3; lo: THREE.Vector3; hinge: THREE.Vector3; hu: THREE.Quaternion; hl: THREE.Quaternion }
const memo = new WeakMap<THREE.Object3D, Record<Side, Rest>>();
/** The turn that takes the frame (z, x) to an upright one. */
const frame = (z: THREE.Vector3, x: THREE.Vector3) => { const Z = z.clone().normalize(), X = x.clone().addScaledVector(Z, -x.dot(Z)).normalize(); return new Q().setFromRotationMatrix(M4.makeBasis(X, new V().crossVectors(Z, X), Z)); };
const face = (d: THREE.Vector3, n: THREE.Vector3) => { const Z = d.clone().normalize(), Y = n.clone().addScaledVector(Z, -n.dot(Z)).normalize(); return new Q().setFromRotationMatrix(M4.makeBasis(new V().crossVectors(Y, Z), Y, Z)); };
function rest(B: Bones): Record<Side, Rest> {
  let m = memo.get(B.hand_l); if (m) return m; const one = (s: Side): Rest => {
    const g = (n: string) => B[`${n}_${s}`].position, mid = g('middle_01'), ind = g('index_01'), M = mid.clone().normalize(), P = new V().crossVectors(mid, ind).normalize(); if (s === 'r') P.negate(); const S = ind.clone().addScaledVector(M, -ind.dot(M)); S.addScaledVector(P, -S.dot(P)).normalize();
    const fin = (n: 'index' | 'middle') => { const o = g(n + '_01'), a = g(n + '_02'), b = g(n + '_03'), an = (v: THREE.Vector3) => Math.atan2(v.dot(P), v.dot(M)), A = an(a), C = an(b); return { o: [o.dot(M), o.dot(P)] as [number, number], l: [a.length(), b.length(), .027] as [number, number, number], a: [A, C - A, .1] as [number, number, number] }; };
    const t1 = g('thumb_02').clone(), t2 = g('thumb_03').clone(), up = g('lowerarm').clone(), lo = g('hand').clone(), hinge = new V().crossVectors(up, lo).normalize(), h = (v: THREE.Vector3) => new V(v.dot(M), v.dot(P), v.dot(S));
    return { M, P, S, q: face(M, P), f: { index: fin('index'), middle: fin('middle') }, t: { o: h(g('thumb_01')), l: [t1.length(), t2.length(), .034], d: [t1, t2].map(v => v.normalize()) }, up: up.normalize(), lo: lo.normalize(), hinge, hu: frame(up, hinge), hl: frame(lo, hinge) }; };
  m = { l: one('l'), r: one('r') }; memo.set(B.hand_l, m); return m;
}
/** Where the axis of a round thing of radius r runs through the hand, or, for r 0, the middle of the palm's skin: along the hand and out of it. */
const seatOf = (g: Hold): [number, number] => typeof g === 'object' ? [.094 - Math.max(0, g.r - .016) * .35, PALM + g.r] : [.082, PALM];

// ---------------- fingers
type Three = [number, number, number]; interface Set { i: Three; m: Three; /** Fingers apart. */ sp: number; /** The three bones of the thumb: along the hand, out of the palm, towards the thumb's side. */ t: [Three, Three, Three] }
const S0: Set = { i: [.02, .06, .04], m: [.03, .08, .05], sp: .03, t: [[.5, .22, .84], [.72, .12, .68], [.82, .1, .56]] }, S1: Set = { i: [.36, .42, .22], m: [.46, .52, .28], sp: .02, t: [[.52, .5, .69], [.78, .38, .5], [.86, .4, .3]] }, S2: Set = { i: [1.32, 1.62, .95], m: [1.36, 1.66, 1.0], sp: 0, t: [[.62, .7, .35], [.72, .62, -.3], [.35, .5, -.8]] };
const NAMED: Record<string, Set> = { flat: S0, point: { i: [.02, .06, .04], m: [1.05, 1.45, .8], sp: 0, t: [[.6, .55, .58], [.8, .5, .1], [.75, .5, -.4]] }, splay: { i: [-.06, .1, .06], m: [-.04, .1, .06], sp: .17, t: [[.36, .14, .92], [.55, .02, .83], [.68, .02, .73]] }, pat: { i: [.16, .2, .12], m: [.2, .24, .14], sp: .03, t: [[.5, .3, .81], [.76, .2, .62], [.86, .2, .47]] }, shake: { i: [.42, .62, .34], m: [.56, .74, .42], sp: .02, t: [[.52, .42, .74], [.84, .42, .34], [.9, .42, .05]] }, palm: { i: [.1, .16, .1], m: [.16, .2, .14], sp: .07, t: [[.45, .26, .85], [.7, .2, .68], [.8, .22, .55]] } };
const mix = (a: Set, b: Set, k: number): Set => { const f = (x: Three, y: Three) => x.map((v, i) => v + (y[i] - v) * k) as Three; return { i: f(a.i, b.i), m: f(a.m, b.m), sp: a.sp + (b.sp - a.sp) * k, t: a.t.map((v, i) => f(v, b.t[i])) as Set['t'] }; };
/** Closes a chain of three bones round a circle, each until it lies against it. o: where it starts, c: the middle of the circle, dir: +1 closes from the hand outward and back, -1 the other way, as a thumb does. Gives the direction of each bone as an angle. */
function wrap(o: [number, number], l: number[], c: [number, number], rad: number, dir: 1 | -1, max: number[]): Three {
  let [x, y] = o, was = dir > 0 ? 0 : Math.PI * .5; const out: number[] = []; for (let k = 0; k < 3; k++) {
    const dx = c[0] - x, dy = c[1] - y, D = Math.max(1e-4, Math.hypot(dx, dy)), mid = Math.atan2(dy, dx), next = Math.sqrt(rad * rad + (l[Math.min(2, k + 1)] * .5) ** 2), co = (D * D + l[k] * l[k] - next * next) / (2 * D * l[k]);
    let off = Math.abs(co) <= 1 ? Math.acos(co) : 0; off = Math.max(off, Math.asin(cl(rad / D, 0, 1)) * (k === 2 ? 1 : .9)); let a = mid - dir * off; while (a < was - Math.PI) a += Math.PI * 2; while (a > was + Math.PI) a -= Math.PI * 2; if (dir > 0) a = cl(a, was, was + max[k]); out.push(a); was = a; x += Math.cos(a) * l[k]; y += Math.sin(a) * l[k];
  } return out as Three;
}
function setFor(Z: Rest, g: Hold): Set {
  if (typeof g === 'string') return NAMED[g]; if (typeof g === 'number') return g < .25 ? mix(S0, S1, g / .25) : mix(S1, S2, cl((g - .25) / .75));
  const c = seatOf(g), one = (n: 'index' | 'middle'): Three => { const a = wrap(Z.f[n].o, Z.f[n].l, c, g.r + SKIN, 1, [1.6, 1.9, 1.3]); return [a[0], a[1] - a[0], a[2] - a[1]]; };
  // the thumb comes round the other side and lies over the fingertips when the thing is thin
  const sl = [.42, -.08, g.r < .03 ? -.42 : -.12], f = sl.map(s => Math.sqrt(1 - s * s)), T = wrap([Z.t.o.x, Z.t.o.y], Z.t.l.map((v, i) => v * f[i]), c, g.r + SKIN + .003 + (g.r < .03 ? .004 : 0), -1, [9, 9, 9]);
  return { i: one('index'), m: one('middle'), sp: .02, t: T.map((a, i) => [Math.cos(a) * f[i], Math.sin(a) * f[i], sl[i]]) as Set['t'] };
}
const q0 = new Q(), q1 = new Q();
/** Sets the fingers. h is how big the person is, w how much of it to take. */
export function fingers(B: Bones, s: Side, g: Hold, h = 1, w = 1, g0?: Hold) {
  const Z = rest(B)[s]; let F = setFor(Z, typeof g === 'object' ? { r: g.r / h } : g); if (g0 !== undefined) F = mix(setFor(Z, typeof g0 === 'object' ? { r: g0.r / h } : g0), F, w); const k = g0 === undefined ? w : 1, bend = new V().crossVectors(Z.M, Z.P).normalize(), apart = new V().crossVectors(Z.M, Z.S).normalize();
  for (const [n, a, sp] of [['index', F.i, F.sp], ['middle', F.m, -F.sp * .35]] as const) { const r = Z.f[n].a; for (let j = 0; j < 3; j++) { const o = B[`${n}_0${j + 1}_${s}`]; q0.setFromAxisAngle(bend, a[j] - r[j]); if (!j) q0.premultiply(q1.setFromAxisAngle(apart, sp)); o.quaternion.slerp(q0, k); } }
  const D = F.t.map(v => new V().addScaledVector(Z.M, v[0]).addScaledVector(Z.P, v[1]).addScaledVector(Z.S, v[2]).normalize()), G = [new Q().setFromUnitVectors(Z.t.d[0], D[0]), new Q().setFromUnitVectors(Z.t.d[1], D[1]), new Q().setFromUnitVectors(Z.t.d[1], D[2])];
  B[`thumb_01_${s}`].quaternion.slerp(G[0], k); B[`thumb_02_${s}`].quaternion.slerp(G[0].clone().invert().multiply(G[1]), k); B[`thumb_03_${s}`].quaternion.slerp(G[1].clone().invert().multiply(G[2]), k); B[`hand_${s}`].updateWorldMatrix(false, true);
}

// ---------------- limbs
const world = (o: THREE.Object3D) => o.getWorldQuaternion(new Q()), put = (o: THREE.Object3D, q: THREE.Quaternion) => { o.quaternion.copy(world(o.parent!).invert().multiply(q)); o.updateWorldMatrix(false, true); };
/** The bend of a two-bone limb whose end goes to c: the middle joint, and the axis of its hinge. */
function bend(a: THREE.Vector3, c: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) { const d = c.clone().sub(a), L = cl(d.length(), Math.abs(l1 - l2) + .02, (l1 + l2) * .998); d.normalize(); const p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(d.y, -d.x, d.z).addScaledVector(d, -d.z * d.z); p.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), m = a.clone().addScaledVector(d, x).addScaledVector(p, y), e = a.clone().addScaledVector(d, L); return { m, e, d, p, n: new V().crossVectors(p, d) }; }
export interface Arm { /** The wrist, or with `on` the middle of the palm or of the thing it holds. */ at: THREE.Vector3; on?: boolean; /** Fingers and palm. */ d: THREE.Vector3; n: THREE.Vector3; /** Roughly where the elbow points. */ e: THREE.Vector3; g: Hold; /** The hand before, when g is only partly taken. */ g0?: Hold; gw?: number }
/** What the last arm had to give up of what was asked, for the checks: wrist bend and turn in radians, and how far the hand is from its place. */ export const strain = { flex: 0, side: 0, turn: 0, miss: 0 };
/** The wrist for a hand whose palm, or the thing it holds, is at a point. */
export function seat(at: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, g: Hold, h = 1) { const C = seatOf(typeof g === 'object' ? { r: g.r / h } : g), D = d.clone().normalize(), N = n.clone().addScaledVector(D, -n.dot(D)).normalize(); return at.clone().addScaledVector(D, -C[0] * h).addScaledVector(N, -C[1] * h); }
/** Puts a hand somewhere. The elbow swings a little round the line from the shoulder to the hand to wherever the wrist is most at ease. */
export function arm(B: Bones, s: Side, o: Arm, h = 1, w = 1) {
  if (w <= 0) return; const Z = rest(B)[s], U = B['upperarm_' + s], F = B['lowerarm_' + s], H = B['hand_' + s], keep = w < 1 ? [B['clavicle_' + s], U, F, H].map(b => b.quaternion.clone()) : null, C = seatOf(typeof o.g === 'object' ? { r: o.g.r / h } : o.g), want = face(o.d, o.n).multiply(Z.q.clone().invert()), l1 = F.position.length() * h, l2 = H.position.length() * h;
  const cv = B['clavicle_' + s], sg = s === 'l' ? 1 : -1; let hq = want.clone(), at = o.at.clone(); const wrist = () => o.on ? o.at.clone().sub(new V().addScaledVector(Z.M, C[0] * h).addScaledVector(Z.P, C[1] * h).applyQuaternion(hq)) : o.at.clone();
  at = wrist(); { // the shoulder rises and comes forward with a high or a far reach
    const a = U.getWorldPosition(new V()), bq = world(B.spine_03), v = at.clone().sub(a).applyQuaternion(bq.clone().invert()), far = v.length() / (l1 + l2), up = cl(v.y / v.length()) * cl(far * 1.6 - .6), fw = cl(v.z / v.length()) * cl(far * 2.5 - 1.6); cv.quaternion.slerp(q0.setFromEuler(new THREE.Euler(0, -sg * .22 * fw, sg * .42 * up)), 1); cv.updateWorldMatrix(false, true); }
  let R0!: { m: THREE.Vector3; e: THREE.Vector3; n: THREE.Vector3; d: THREE.Vector3; p: THREE.Vector3 }, lq = new Q(), uq = new Q(), tw = 0;
  for (let it = 0; it < 2; it++) {
    at = wrist(); const a = U.getWorldPosition(new V()), b0 = bend(a, at, l1, l2, o.e), side = new V().crossVectors(b0.d, b0.p), uw = world(U.parent!), score = (f: number, fin = false) => {
      const b = bend(a, at, l1, l2, b0.p.clone().multiplyScalar(Math.cos(f)).addScaledVector(side, Math.sin(f))), L = frame(b.e.clone().sub(b.m), b.n).multiply(Z.hl.clone().invert()), r = L.clone().invert().multiply(want); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
      let t = 2 * Math.atan2(r.x * Z.lo.x + r.y * Z.lo.y + r.z * Z.lo.z, r.w); t = Math.atan2(Math.sin(t), Math.cos(t)); const sw = r.clone().multiply(q0.setFromAxisAngle(Z.lo, -t)); if (sw.w < 0) sw.set(-sw.x, -sw.y, -sw.z, -sw.w); const an = 2 * Math.acos(cl(sw.w)), k = an < 1e-4 ? 2 : an / Math.sin(an / 2), bx = new V().crossVectors(Z.M, Z.P).normalize(), v = new V(sw.x * k, sw.y * k, sw.z * k), fl = v.dot(bx), dv = v.dot(Z.P), U1 = frame(b.m.clone().sub(a), b.n).multiply(Z.hu.clone().invert()), ru = uw.clone().invert().multiply(U1), ut = 2 * Math.atan2(ru.x * Z.up.x + ru.y * Z.up.y + ru.z * Z.up.z, ru.w), utw = Math.atan2(Math.sin(ut), Math.cos(ut));
      if (fin) { R0 = b; lq = L; uq = U1; tw = cl(t, -1.75, 1.75); const f2 = cl(fl, -1.05, 1.15), d2 = cl(dv, -.42, .42), nv = bx.clone().multiplyScalar(f2).addScaledVector(Z.P, d2), nl = nv.length(), sq = nl < 1e-5 ? new Q() : new Q().setFromAxisAngle(nv.divideScalar(nl), nl); hq = L.clone().multiply(sq).multiply(q0.setFromAxisAngle(Z.lo, tw)); strain.flex = fl; strain.side = dv; strain.turn = t; }
      const ov = Math.max(0, Math.abs(t) - 1.3), of = Math.max(0, Math.abs(fl) - .8), od = Math.max(0, Math.abs(dv) - .3); return ov * ov * 5 + t * t * .12 + of * of * 6 + od * od * 9 + fl * fl * .1 + dv * dv * .4 + f * f * .28 + Math.max(0, Math.abs(utw) - 1.2) ** 2 * 1.5; };
    let best = 0, bs = 1e9; for (let i = -7; i <= 7; i++) { const f = i * .17, c = score(f); if (c < bs) { bs = c; best = f; } } for (let st = .085; st > .01; st *= .5) for (const f of [best - st, best + st]) { const c = score(f); if (c < bs) { bs = c; best = f; } } score(best, true); if (!o.on) break;
  }
  put(U, uq); const tq = new Q().setFromAxisAngle(R0.e.clone().sub(R0.m).normalize(), tw * .5); put(F, tq.multiply(lq)); put(H, hq); strain.miss = H.getWorldPosition(new V()).distanceTo(at);
  if (keep) { [cv, U, F, H].forEach((b, i) => { b.quaternion.copy(keep[i].slerp(b.quaternion, w)); }); cv.updateWorldMatrix(false, true); }
  fingers(B, s, o.g, h, o.g0 === undefined ? w : (o.gw ?? 1), o.g0);
}
const X = new V(1, 0, 0);
/** Puts an ankle somewhere with the knee towards k, the toes along f and the top of the foot along u. The whole leg turns out with the knee, as a hip lets it. */
export function leg(B: Bones, s: Side, at: THREE.Vector3, k: THREE.Vector3, f: THREE.Vector3, u: THREE.Vector3, h = 1) {
  const T = B['thigh_' + s], C = B['calf_' + s], F = B['foot_' + s], a = T.getWorldPosition(new V()), b = bend(a, at, C.position.length() * h, F.position.length() * h, k); put(T, frame(b.m.clone().sub(a), b.n).multiply(frame(C.position, X).invert())); const cq = frame(b.e.clone().sub(b.m), b.n).multiply(frame(F.position, X).invert()), fq = face(f, u), r = cq.clone().invert().multiply(fq), ax = F.position.clone().normalize(); let t = 2 * Math.atan2(r.x * ax.x + r.y * ax.y + r.z * ax.z, r.w); t = cl(Math.atan2(Math.sin(t), Math.cos(t)), -.6, .6);
  put(C, cq.multiply(q0.setFromAxisAngle(ax, t * .5))); const have = world(F.parent!).invert().multiply(fq); if (have.w < 0) have.set(-have.x, -have.y, -have.z, -have.w); const an = 2 * Math.acos(cl(have.w)); if (an > .95) have.slerp(new Q(), 1 - .95 / an); F.quaternion.copy(have); F.updateWorldMatrix(false, true);
}
/** Where the middle of what a hand holds is, and the line of its grip from the little finger to the thumb, as the hand really is. */
export function held(B: Bones, s: Side, g: Hold, h = 1) { const Z = rest(B)[s], q = world(B['hand_' + s]), C = seatOf(typeof g === 'object' ? { r: g.r / h } : g); return { at: B['hand_' + s].getWorldPosition(new V()).add(new V().addScaledVector(Z.M, C[0] * h).addScaledVector(Z.P, C[1] * h).applyQuaternion(q)), up: Z.S.clone().applyQuaternion(q), n: Z.P.clone().applyQuaternion(q), d: Z.M.clone().applyQuaternion(q) }; }
