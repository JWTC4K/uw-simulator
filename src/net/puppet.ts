/** The whole body, joint by joint. Sent only while something other than an ordinary animation moves the player: a ragdoll, a slip, a cutscene, a battle.
 *  POSE bytes: time, root position, inner position, pelvis position, then a rotation for the root, the inner body and each bone. server/validate.js checks the same layout. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import type { Person } from '../npc/chars';

const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['l', 'r'].flatMap(s => ['clavicle_', 'upperarm_', 'lowerarm_', 'hand_', 'thigh_', 'calf_', 'foot_'].map(b => b + s))];
export const POSE = 44 + (BONES.length + 2) * 6;
const Q = THREE.Quaternion, qa = new Q(), qb = new Q(), id = new Q(), va = new THREE.Vector3(), vb = new THREE.Vector3(), still = new THREE.Object3D();
const nodes = (p: Person): THREE.Object3D[] => [p.root, p.inner, ...BONES.map(b => p.bones[b] ?? still)];

/** True while the player's body is doing something the movement updates cannot describe. */
export function puppet() {
  const P = G.player, r = P.person.root; if (G.royale.on || G.duel?.hidden || G.foot?.on || G.mission?.flying && !G.mission.flung || (!r.visible && !P.first) || Math.abs(r.position.x) > 2400 || Math.abs(r.position.z) > 2400) return false;
  return G.rag.down || G.game.scene || G.mog.on || G.undead.on || (P.mode === 'busy' && !G.chess.on && !G.pizza?.perch);
}
export function packPose(p: Person, t: number): ArrayBuffer {
  const b = new ArrayBuffer(POSE), v = new DataView(b), N = nodes(p); v.setFloat64(0, t, true); [p.root, p.inner, N[2]].forEach((n, i) => { v.setFloat32(8 + i * 12, n.position.x, true); v.setFloat32(12 + i * 12, n.position.y, true); v.setFloat32(16 + i * 12, n.position.z, true); });
  N.forEach((n, i) => { const q = n.quaternion, k = (q.w < 0 ? -32767 : 32767) / (q.length() || 1); v.setInt16(44 + i * 6, q.x * k, true); v.setInt16(46 + i * 6, q.y * k, true); v.setInt16(48 + i * 6, q.z * k, true); }); return b;
}
const rot = (v: DataView, i: number, q: THREE.Quaternion) => { const x = v.getInt16(44 + i * 6, true) / 32767, y = v.getInt16(46 + i * 6, true) / 32767, z = v.getInt16(48 + i * 6, true) / 32767; return q.set(x, y, z, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z))); };
const pos = (v: DataView, i: number, o: THREE.Vector3) => o.set(v.getFloat32(8 + i * 12, true), v.getFloat32(12 + i * 12, true), v.getFloat32(16 + i * 12, true));

/** Plays back one other player's poses, and hands the body back to its animations afterwards. */
export class Puppet {
  private buf: { t: number; v: DataView }[] = []; private was?: { p: Person; q: THREE.Quaternion[]; at: THREE.Vector3 };
  feed(b: ArrayBuffer) { if (b.byteLength !== POSE) return; const v = new DataView(b), t = v.getFloat64(0, true), l = this.buf.at(-1); if (l && t <= l.t) return; this.buf.push({ t, v }); if (this.buf.length > 30) this.buf.shift(); }
  /** Is there a pose to show at time t? While it is still going on, the last pose is held through gaps in the connection. */
  has(t: number, going: boolean) { const B = this.buf; while (B.length > 1 && B[1].t <= t) B.shift(); if (B.length && B[0].t < t - (going ? 3000 : 150)) B.shift(); return !!B.length && B[0].t <= t; }
  show(p: Person, t: number) {
    const [a, b] = this.buf, N = nodes(p), k = b && b.t - a.t < 1000 ? (t - a.t) / (b.t - a.t) : 0; if (this.was?.p !== p) this.was = { p, q: N.map(n => n.quaternion.clone()), at: N[2].position.clone() };
    [p.root, p.inner, N[2]].forEach((n, i) => { pos(a.v, i, va); if (k) va.lerp(pos(b.v, i, vb), va.distanceTo(vb) > 8 ? 0 : k); n.position.copy(va); }); N.forEach((n, i) => { rot(a.v, i, qa); if (k) qa.slerp(rot(b.v, i, qb), k); n.quaternion.copy(qa); });
  }
  stop() { const w = this.was; if (!w) return; this.was = undefined; const N = nodes(w.p); N.forEach((n, i) => n.quaternion.copy(i < 2 ? id : w.q[i])); w.p.inner.position.set(0, 0, 0); N[2].position.copy(w.at); }
  get on() { return !!this.was; }
}
