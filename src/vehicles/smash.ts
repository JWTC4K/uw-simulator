/** What happens to things the secret car drives through: cars, street furniture and trees fly off, tumble and lie about for a while. The originals come back once nobody is near. Local to each player, like the traffic. */
import * as THREE from 'three';
import { G, clamp } from '../core/ctx';
import { Dust } from '../mission/kit';
import type { Box } from './hit';

interface Bit { o: THREE.Object3D; v: THREE.Vector3; ax: THREE.Vector3; w: number; h: number; t: number; free: () => void; big: boolean }
const V = THREE.Vector3, KEEP = 26, LIFE = 8, Q = new THREE.Quaternion();
const R = (a: number, b: number) => a + Math.random() * (b - a);
export class Smash {
  private bits: Bit[] = []; private back: { x: number; z: number; t: number; put: () => void }[] = []; private glow?: Dust; private smoke?: Dust; /** Things hit since the count was last taken. */ n = 0;
  private fx() { this.glow ??= new Dust(700, true); this.smoke ??= new Dust(260, false); return this; }
  private fling(o: THREE.Object3D, x: number, y: number, z: number, yaw: number, h: number, f: THREE.Vector3, sp: number, dx: number, dz: number, big: boolean, free: () => void) {
    const g = new THREE.Group(); o.position.set(0, -h, 0); g.add(o); g.position.set(x, y + h, z); g.rotation.y = yaw; G.scene.add(g); const l = Math.hypot(dx, dz) || 1, side = R(3, 9) * (big ? 1 : 1.3), s = Math.min(sp, 62);
    this.bits.push({ o: g, v: new V(f.x * s * R(.6, .95) + dx / l * side, R(5, 9) + s * R(.08, .2), f.z * s * R(.6, .95) + dz / l * side), ax: new V(R(-1, 1), R(-.6, .6), R(-1, 1)).normalize(), w: R(3, 8) * (big ? .8 : 1.6), h, t: 0, free, big }); if (this.bits.length > KEEP) this.drop(0); this.n++;
  }
  private drop(i: number) { const b = this.bits[i]; b.o.removeFromParent(); b.free(); this.bits.splice(i, 1); }
  /** Knocks over street furniture within r of a point. */
  props(x: number, y: number, z: number, me: { x: number; z: number }, r: number, kinds: Record<string, unknown>, f: THREE.Vector3, sp: number) {
    let k = 0; const W = G.world; for (let i = 0; i < 3; i++) { const p = W.loose(x, y, z, r, kinds); if (!p) break; W.hide(p, true); const m = W.propMeshes(p.n)[0], o = new THREE.InstancedMesh(m.geometry, m.material, 1); o.setMatrixAt(0, new THREE.Matrix4()); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.castShadow = true; o.frustumCulled = false; this.fling(o, p.x, W.T.at(p.x, p.z), p.z, 0, .5, f, sp, p.x - me.x, p.z - me.z, false, () => o.dispose()); this.back.push({ x: p.x, z: p.z, t: 0, put: () => W.hide(p, false) }); this.burst(p.x, y + .6, p.z, f, sp, .4); k = Math.max(k, .35); } return k;
  }
  /** Everything the car's box touches goes flying. Returns how heavy the hits were, 0 when nothing was in the way. */
  hit(me: Box, f: THREE.Vector3, sp: number) {
    let k = 0; const W = G.world;
    for (const c of G.veh.crash.blast(me, f, sp)) { this.burst(c.x, c.y + .7, c.z, f, sp, 1); this.n++; k = 1; }
    for (const e of [-.6, .6]) { const x = me.x + f.x * me.l * e, z = me.z + f.z * me.l * e; k = Math.max(k, this.props(x, me.y, z, me, me.w + .5, W.propKinds, f, sp));
      const t = W.uproot(x, me.y, z, me.w); if (t) { this.fling(t.o, t.x, t.y, t.z, 0, Math.min(3, t.h * .3), f, sp * .6, t.x - me.x, t.z - me.z, true, t.free); this.back.push({ x: t.x, z: t.z, t: 0, put: t.put }); this.burst(t.x, me.y + 1, t.z, f, sp, .5); k = Math.max(k, .7); } }
    { const n = G.veh.loose.sweep(me, f.clone().multiplyScalar(sp)); if (n) { this.n += n; k = Math.max(k, .5); } }
    if (k) { G.snd.crash(clamp(.35 + k * .65, 0, 1)); if (k === 1 && sp > 30) G.snd.hero('boom'); } return k;
  }
  burst(x: number, y: number, z: number, f: THREE.Vector3, sp: number, k: number) {
    this.fx(); const s = 5 + sp * .25; this.glow!.burst(x, y, z, Math.round(34 * k), s, { s: .1, e: .03, T: .7, c: [1, .72, .25], g: 12, drag: .6 }, 4); this.glow!.burst(x, y, z, Math.round(10 * k), s * .4, { s: .9 * k, e: 2.2 * k, T: .22, c: [1, .6, .25], a: .6 }, 1); this.smoke!.burst(x - f.x, y, z - f.z, Math.round(9 * k), s * .3, { s: .5, e: 2.4, T: 1.1, c: [.3, .29, .3], a: .5, drag: 2 }, 1.5);
  }
  puff(x: number, y: number, z: number, n: number, dark: boolean) { this.fx(); this.smoke!.burst(x, y, z, n, .5, { s: .35, e: 1.7, T: 1.5, c: dark ? [.12, .12, .13] : [.55, .55, .57], a: dark ? .5 : .32, drag: 1.4, g: -1.6 }, .25); }
  /** The flame behind the car, in the school colours. */
  flame(x: number, y: number, z: number, f: THREE.Vector3, k: number) { this.fx(); for (let i = 0; i < 3; i++) this.glow!.add({ x: x + R(-.18, .18), y: y + R(-.06, .1), z: z + R(-.18, .18), vx: -f.x * R(3, 9) * k, vy: R(-.2, .8), vz: -f.z * R(3, 9) * k, s: R(.28, .5) * k, e: .05, T: R(.1, .26), c: i ? [.55, .25, 1] : [1, .75, .3], a: .9 }); }
  dust(x: number, y: number, z: number, n: number, v = 4) { this.fx(); this.smoke!.burst(x, y + .2, z, n, v, { s: .5, e: 2.2, T: .9, c: [.5, .48, .46], a: .4, drag: 2.5 }, .6); }
  update(dt: number) {
    const T = G.world.T, P = G.player.p;
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i], p = b.o.position; b.t += dt; b.v.y -= 17 * dt; p.addScaledVector(b.v, dt); b.o.quaternion.premultiply(Q.setFromAxisAngle(b.ax, b.w * dt)); const g = T.at(p.x, p.z) + b.h * .8;
      if (p.y < g) { p.y = g; if (b.v.y < -5) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (b.big && d < 60) G.snd.crash(.3 * (1 - d / 60)); this.burst(p.x, g, p.z, b.v, 4, b.big ? .3 : .1); } b.v.y = b.v.y < -2 ? -b.v.y * .38 : 0; b.v.x *= .72; b.v.z *= .72; b.w *= .62; if (b.v.lengthSq() < .6) { b.w = 0; b.v.set(0, 0, 0); } }
      if (b.t > LIFE - .5) b.o.scale.setScalar(Math.max(.01, (LIFE - b.t) / .5)); if (b.t > LIFE) this.drop(i); }
    for (let i = this.back.length - 1; i >= 0; i--) { const b = this.back[i]; b.t += dt; if (b.t > 30 && Math.hypot(b.x - P.x, b.z - P.z) > 45) { b.put(); this.back.splice(i, 1); } }
    this.glow?.update(dt); this.smoke?.update(dt);
  }
}
