/** The phone in someone's hand: the reach into the pocket, holding it up to read, and putting it back. Laid over whatever clip is playing. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, clamp } from '../core/ctx';
import type { Person } from '../npc/chars';
import { grip, lean, turnWorld } from '../npc/pose';
import { armPose, endPose, reachTo } from '../vehicles/ride';

const V = THREE.Vector3, W = .076, H = .158, D = .0088, ss = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
let kit: { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; screen: THREE.BufferGeometry; mb: THREE.Material; mg: THREE.Material; ms: THREE.Material; paint: (a: string, bg: string) => void } | undefined;
function parts() {
  if (kit) return kit; const c = document.createElement('canvas'); c.width = 96; c.height = 200; const x = c.getContext('2d')!, tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; let was = '';
  const paint = (a: string, bg: string) => {
    if (was === a + bg) return; was = a + bg; x.fillStyle = bg; x.fillRect(0, 0, 96, 200);
    if (a) { x.fillStyle = a; x.fillRect(0, 0, 96, 34); x.fillStyle = '#fff'; x.fillRect(10, 18, 46, 7); for (let i = 0; i < 5; i++) { x.fillStyle = a; x.beginPath(); x.arc(17, 54 + i * 29, 8, 0, 7); x.fill(); x.globalAlpha = .55; x.fillRect(31, 48 + i * 29, 52 - i * 5 % 17, 5); x.globalAlpha = .25; x.fillRect(31, 57 + i * 29, 38, 4); x.globalAlpha = 1; } }
    else { const g = x.createLinearGradient(0, 0, 60, 200); g.addColorStop(0, '#2b1450'); g.addColorStop(.6, '#6b3fb0'); g.addColorStop(1, '#e8c547'); x.fillStyle = g; x.fillRect(0, 0, 96, 200); x.fillStyle = '#fff'; x.fillRect(27, 26, 42, 13); ['#e4576e', '#3aa76d', '#e8c547', '#3f7fd6', '#f08a35', '#8a5cd6', '#222', '#fff', '#2fb3b3', '#d8487a', '#6b7684', '#f2d31b'].forEach((k, i) => { x.fillStyle = k; x.beginPath(); x.roundRect(9 + i % 4 * 21, 100 + (i / 4 | 0) * 28, 16, 16, 5); x.fill(); }); }
    tx.needsUpdate = true;
  }; paint('', '#2b1450');
  const col = (g: THREE.BufferGeometry, h: string) => { const q = g.index ? g.toNonIndexed() : g, k = new THREE.Color(h), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
  const at = (g: THREE.BufferGeometry, a: number, b: number, d: number) => g.translate(a, b, d), body = [col(new RoundedBoxGeometry(W, H, D, 5, .0042), '#39285f'), col(at(new RoundedBoxGeometry(W + .0006, H - .02, D * .42, 3, .0018), 0, 0, 0), '#b9bcc6')];
  // side keys, the raised camera plate, its lenses and the purple badge on the back
  body.push(col(at(new RoundedBoxGeometry(.0016, .021, .0034, 2, .0007), W / 2 + .0004, .022, 0), '#c9ccd4'), col(at(new RoundedBoxGeometry(.0016, .013, .0034, 2, .0007), -W / 2 - .0004, .04, 0), '#c9ccd4'), col(at(new RoundedBoxGeometry(.0016, .013, .0034, 2, .0007), -W / 2 - .0004, .022, 0), '#c9ccd4'), col(at(new RoundedBoxGeometry(.036, .038, .0036, 4, .0017), .016, .054, -D / 2 - .001), '#4a3678'));
  for (const [a, b] of [[.0075, .062], [.0075, .046], [.0245, .054]]) body.push(col(at(new THREE.CylinderGeometry(.0068, .0072, .0026, 20).rotateX(Math.PI / 2), a, b, -D / 2 - .0036), '#c9ccd4'));
  const badge = new THREE.TorusGeometry(.009, .0016, 8, 24); badge.scale(1, 1, .3); body.push(col(at(badge, 0, -.012, -D / 2 - .0001), '#e8c547'));
  const lens = [[.0075, .062], [.0075, .046], [.0245, .054]].map(([a, b]) => at(new THREE.SphereGeometry(.0052, 14, 10).scale(1, 1, .35), a, b, -D / 2 - .0046)), face = new RoundedBoxGeometry(W - .0024, H - .0024, .0012, 3, .0006).translate(0, 0, D / 2); lens.push(face);
  const s = new THREE.Shape(), a = W / 2 - .0032, b = H / 2 - .0032, r = .0075; s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b); const sg = new THREE.ShapeGeometry(s, 6), P = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / (2 * a) + .5, P.getY(i) / (2 * b) + .5); sg.translate(0, 0, D / 2 + .0009);
  return kit = { body: mergeGeometries(body)!, glass: mergeGeometries(lens.map(g => g.index ? g.toNonIndexed() : g))!, screen: sg, mb: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .55 }), mg: new THREE.MeshStandardMaterial({ color: '#0b0a10', roughness: .08, metalness: .2 }), ms: new THREE.MeshBasicMaterial({ map: tx }), paint };
}
/** What the player's own phone shows, as its accent and paper colours. Everyone's phone shares the picture. */
export const handScreen = (ac = '', bg = '#2b1450') => parts().paint(ac, bg);

const F = new V(), L = new V(), N = new V(), X = new V(), P0 = new V(), P1 = new V(), T = new V(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new V(0, 1, 0);
/** A right hand's turn from where its fingers point (f) and where its palm faces (n). */
const frame = (f: THREE.Vector3, n: THREE.Vector3, o: THREE.Quaternion) => { const y = f.clone().normalize(), z = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return o.setFromRotationMatrix(M.makeBasis(new V().crossVectors(y, z), y, z)); };
export class Handset {
  /** 0 in the pocket, 1 held up. */ k = 0; private g?: THREE.Group; private tap = 0; private t = 0;
  private make() { const p = parts(), g = this.g = new THREE.Group(); for (const [a, b] of [[p.body, p.mb], [p.glass, p.mg], [p.screen, p.ms]] as const) { const m = new THREE.Mesh(a, b); m.castShadow = a === p.body; g.add(m); } G.scene.add(g); return g; }
  /** The thumb taps the glass. */
  poke() { this.tap = 1; }
  get busy() { return this.k > 0; }
  /** Runs after the clip. Returns true while the arm belongs to the phone. */
  update(p: Person, want: boolean, dt: number, shown = true) {
    const was = this.k; this.k = clamp(this.k + (want ? dt / .72 : -dt / .58), 0, 1); if (!this.k) { if (was) { endPose(p); if (this.g) this.g.visible = false; } return false; }
    const k = this.k, h = p.look.h ?? 1, r = p.root, y = r.rotation.y, up = ss(.42, .95, k), in0 = ss(0, .36, k); this.t += dt; this.tap = Math.max(0, this.tap - dt * 5); F.set(Math.sin(y), 0, Math.cos(y)); L.set(F.z, 0, -F.x);
    armPose(p, B => {
      lean(p, 'spine_03', .05 * up); lean(p, 'neck_01', .16 * up + .05 * in0 * (1 - up), 0); lean(p, 'Head', .24 * up + .12 * in0 * (1 - up), -.05 * up);
      const hand = B.hand_r, sh = B.upperarm_r.getWorldPosition(new V()); hand.getWorldPosition(T); hand.getWorldQuaternion(q2);
      // the front pocket, then a low arc past the hip and up in front of the chest
      B.thigh_r.getWorldPosition(P0); P0.addScaledVector(F, .075 * h).addScaledVector(L, -.085 * h); P0.y += (.075 - .055 * ss(.2, .36, k) * (1 - ss(.36, .52, k))) * h;
      const sway = Math.sin(this.t * 1.3) * .004; P1.copy(sh).addScaledVector(F, .31 * h).addScaledVector(L, .115 * h); P1.y = sh.y - .115 * h + sway; const arc = Math.sin(up * Math.PI); T.lerp(P0, in0).lerp(P1, up).addScaledVector(F, arc * .07).addScaledVector(L, -arc * .05);
      X.set(0, -1, 0).addScaledVector(L, -.42 - .2 * arc - .75 * up).addScaledVector(F, -.25 - .5 * (1 - up) + .75 * up); reachTo(p, 'r', T.clone(), X);
      // turn the palm: against the thigh in the pocket, towards the eyes when held up
      const f0 = new V(0, -1, 0).addScaledVector(F, .22), n0 = L.clone().addScaledVector(F, -.25), f1 = UP.clone().multiplyScalar(.62).addScaledVector(L, .62).addScaledVector(F, .42), n1 = F.clone().multiplyScalar(-.8).addScaledVector(UP, .55).addScaledVector(L, .12);
      const w = B.middle_01_r.getWorldPosition(new V()).sub(hand.getWorldPosition(P0)), i = B.index_01_r.getWorldPosition(new V()).sub(B.middle_01_r.getWorldPosition(new V())); N.crossVectors(i, w); /* the palm side of a right hand */ frame(w, N, q); frame(f0, n0, q1); q1.slerp(frame(f1, n1, new THREE.Quaternion()), up); const d = q1.clone().multiply(q.invert()); if (in0 < 1) d.slerp(new THREE.Quaternion(), 1 - in0); turnWorld(hand, d);
      grip(p, 'r', .25 + .5 * ss(.2, .45, k)); const th = B.thumb_01_r, t2 = B.thumb_02_r; if (th && t2) { const on = ss(.3, .5, k), ax = new V(0, 1, 0).applyQuaternion(q1), a2 = new V(0, 0, 1).applyQuaternion(q1); turnWorld(th, q.setFromAxisAngle(ax, -.35 * on)); turnWorld(t2, q.setFromAxisAngle(a2, (.3 + this.tap * .35 + (up > .98 ? Math.max(0, Math.sin(this.t * 2.1)) * .14 : 0)) * on)); }
      const g = this.g ?? this.make(); g.visible = shown && r.visible && k > .3; hand.getWorldPosition(g.position); const a = new V(0, 1, 0).applyQuaternion(q1), b = new V(0, 0, 1).applyQuaternion(q1), c = new V(1, 0, 0).applyQuaternion(q1); g.position.addScaledVector(a, .088 * h).addScaledVector(b, .026 * h).addScaledVector(c, .004);
      // the phone lies across the fingers, its long side about 40 degrees off them
      g.quaternion.copy(q1).multiply(q.setFromAxisAngle(new V(0, 0, 1), -.72)); g.scale.setScalar(1); 
    }); return true;
  }
  /** Puts everything back at once, for when something else takes the body over. */
  stop(p?: Person) { if (!this.k) return; this.k = 0; if (p) endPose(p); if (this.g) this.g.visible = false; }
  dispose() { this.g?.removeFromParent(); this.g = undefined; this.k = 0; }
}
