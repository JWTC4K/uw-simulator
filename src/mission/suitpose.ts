/** How somebody in the flying suit holds themselves: cruising, hovering on the palms, aiming a palm, and the landing on one knee. Laid on top of whatever clip is playing; take it off with endPose. */
import * as THREE from 'three';
import { clamp } from '../core/ctx';
import type { Person } from '../npc/chars';
import { lean, limb } from '../npc/pose';
import { armPose } from '../vehicles/ride';

const V = THREE.Vector3, Q = THREE.Quaternion, a = new V(), b = new V(), q = new Q();
const SIDE = { l: 1, r: -1 } as const;
/** The middle of a palm in the world, and which way it faces: along the forearm. */
export function palm(p: Person, s: 'l' | 'r', at = new V(), dir = new V()) { p.bones['lowerarm_' + s].getWorldPosition(a); p.bones['hand_' + s].getWorldPosition(b); dir.copy(b).sub(a).normalize(); return at.copy(b).addScaledVector(dir, .18); }
/** The sole of a boot, and which way its jet points. */
export function sole(p: Person, s: 'l' | 'r', at = new V(), dir = new V()) { p.bones['calf_' + s].getWorldPosition(a); p.bones['foot_' + s].getWorldPosition(b); dir.copy(b).sub(a).normalize(); return at.copy(b).addScaledVector(dir, .1); }
export interface Air { /** 0 hover to 1 flat out. */ go: number; /** Where a palm points, if it is raised. */ l?: THREE.Vector3 | null; r?: THREE.Vector3 | null; /** 0 to 1: the kick of a shot. */ kick?: number; /** Holding Husk against the chest. */ hug?: boolean; /** Arms and legs spread, belly down. */ fall?: number; t: number }
/** In the air. The root has been placed and tipped for this frame. */
export function airPose(p: Person, o: Air) {
  armPose(p, B => {
    const R = p.root, at = (x: number, y: number, z: number) => R.localToWorld(new V(x, y, z)), to = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(R.getWorldQuaternion(q)), g = o.go, f = o.fall ?? 0, sway = Math.sin(o.t * 2.1) * .03;
    lean(p, 'spine_02', -.1 * g - .18 * f); lean(p, 'neck_01', -.34 * g - .3 * f); lean(p, 'Head', -.4 * g - .34 * f);
    for (const s of ['l', 'r'] as const) {
      const m = SIDE[s], aim = o[s];
      // legs: together and straight at speed, one knee up while hovering, spread in a free fall
      limb(B['thigh_' + s], B['calf_' + s], B['foot_' + s], at(m * (.1 + .02 * g + .24 * f), f ? .24 + .05 * Math.sin(o.t * 5 + m) : s === 'l' ? .13 - .07 * g + sway : .24 - .18 * g - sway, f ? -.42 : s === 'l' ? .02 - .08 * g : -.14), to(0, .1, 1));
      if (o.hug) { limb(B['upperarm_' + s], B['lowerarm_' + s], B['hand_' + s], at(m * .16, 1.02 + m * .06, .38), to(m * .7, -1, -.2)); continue; }
      if (aim) { B['upperarm_' + s].getWorldPosition(a); const d = b.copy(aim).sub(a).normalize(), k = .56 - .1 * (o.kick ?? 0); limb(B['upperarm_' + s], B['lowerarm_' + s], B['hand_' + s], a.clone().addScaledVector(d, k), to(m * .6, -1, 0)); continue; }
      const x = .34 + .1 * (1 - g) + .34 * f, y = .98 - .12 * (1 - g) + .62 * f, z = f ? .26 : .06 - .18 * g; limb(B['upperarm_' + s], B['lowerarm_' + s], B['hand_' + s], at(m * x, y + sway, z), to(m * .5, 0, f ? -.4 : -1));
    }
  });
}
/** On the ground after the fall: one knee and one fist down, the other arm thrown back. k: 1 down to 0 standing. Moves the root down, so place it first. */
export function kneel(p: Person, k: number) {
  const e = clamp(k, 0, 1), R = p.root, y0 = R.position.y; R.position.y -= .6 * e;
  armPose(p, B => {
    const at = (x: number, y: number, z: number) => { const v = R.localToWorld(new V(x, 0, z)); v.y = y0 + y; return v; }, to = (x: number, y: number, z: number) => new V(x, y, z).applyQuaternion(R.getWorldQuaternion(q)); if (e < .02) return;
    lean(p, 'spine_01', .55 * e); lean(p, 'spine_02', .3 * e, .12 * e); lean(p, 'neck_01', -.12 * e); lean(p, 'Head', e > .75 ? .12 : -.3 * e);
    const L = (n: string, to2: THREE.Vector3) => B[n].getWorldPosition(new V()).lerp(to2, e);
    limb(B.thigh_l, B.calf_l, B.foot_l, L('foot_l', at(.19, .1, .36)), to(.25, .4, 1)); limb(B.thigh_r, B.calf_r, B.foot_r, L('foot_r', at(-.18, .12, -.56)), to(-.3, -.5, 1));
    limb(B.upperarm_r, B.lowerarm_r, B.hand_r, L('hand_r', at(-.24, .07, .5)), to(-1, 0, -.2)); limb(B.upperarm_l, B.lowerarm_l, B.hand_l, L('hand_l', at(.66, 1.12, -.5)), to(.3, 1, -.6));
  });
}
/** The yaw that looks from one point to another. */
export const faceTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);
