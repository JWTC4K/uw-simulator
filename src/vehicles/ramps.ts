/** Plank ramps on the sports fields and by the stadium lot, there all the time, with a row of old cars to clear behind some of them. The ramps on race courses are in game/kart.ts. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Kit, KM } from '../world/kit';
import { CARS } from './models';

/** Middle of the ramp and the way it is driven up. cars: how many stand in the row behind it. */
export const RAMPS: { x: number; z: number; yaw: number; cars: number }[] = [{ x: 524, z: -147, yaw: Math.PI / 6, cars: 3 }, { x: 515, z: -239, yaw: Math.PI, cars: 0 }, { x: 233, z: 952, yaw: Math.PI * 2 / 3, cars: 2 }, { x: 491, z: 122, yaw: Math.PI / 3, cars: 0 }];
export const L = 7, W = 4.6, H = 1.5, N = 14;
/** Height of the deck a share t of the way up: flat where the wheels meet it, steepest at the lip. */
export const deck = (t: number) => H * Math.max(0, t) ** 1.5;
const ROW = ['sedan', 'wagon', 'hatch', 'compact'];

function build() {
  const k = new Kit(), wood = ['#a87d4c', '#b98a55', '#9c7142', '#b08350', '#c09462'], at = (t: number) => ({ y: deck(t), z: (t - .5) * L, a: -Math.atan2(deck(Math.min(1, t + .02)) - deck(Math.max(0, t - .02)), L * (Math.min(1, t + .02) - Math.max(0, t - .02))) }), n = 26;
  // deck boards with gaps, each a little different in colour and length
  for (let i = 0; i < n; i++) { const p = at((i + .5) / n), j = (i * 7919) % 5, last = i === n - 1; k.rbox(W + ((i * 31) % 7) * .012 - .04, .045, L / n * .95 / Math.cos(p.a), .01, { p: [((i * 17) % 5 - 2) * .008, p.y - .022, p.z], r: [p.a, 0, 0], c: last ? '#e8c547' : wood[j], g: last ? .5 : .86 }); }
  // three painted chevrons lying on the boards
  for (const c of [.28, .5, .72]) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, p = at(c + (1 - u) * .1), q = at(c + (1 - u) * .1); k.box(.25, .008, .34, { p: [s * u * 1.35, p.y + .004, p.z], r: [q.a, s * .62, 0], c: '#4b2e83', g: .6 }); }
  // side stringers cut to the curve, with posts, braces and bolts
  for (const s of [-1, 0, 1]) { const x = s * (W / 2 - .09), top: [number, number][] = [], low: [number, number][] = []; for (let i = 0; i <= N; i++) { const t = i / N, y = deck(t) - .046; top.push([-(t - .5) * L, y]); low.unshift([-(t - .5) * L, Math.max(-.12, y - .24)]); } k.ext([...top, ...low], .07, { p: [x + .035, 0, 0], r: [0, Math.PI / 2, 0], c: '#7d5933', g: .9 }).add(new THREE.BoxGeometry(.001, .001, .001), { p: [x, 0, 0] }); }
  for (const t of [.45, .62, .8, .975]) { const p = at(t), h = p.y - .1; for (const s of [-1, 0, 1]) { const x = s * (W / 2 - .17); k.rbox(.1, h + .15, .1, .012, { p: [x, h / 2 - .075, p.z], c: '#8a6238', g: .9 }); k.rbox(.24, .05, .24, .012, { p: [x, .02, p.z], c: '#6f4e2c', g: .92 }); if (s) for (const y of [.28, .72]) k.cyl(.022, .022, .03, { p: [s * (W / 2 - .05), h * y, p.z], r: [0, 0, Math.PI / 2], c: '#9aa0a6', m: .9, g: .35 }, 8); } k.rbox(W - .3, .09, .04, .01, { p: [0, h * .5, p.z + .06], c: '#7d5933', g: .9 }); }
  // the X at the back, where it is tallest
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const w = W / 2 - .2, h = H - .25; k.rbox(Math.hypot(w, h), .1, .035, .01, { p: [q * w / 2, h / 2 + .06, L / 2 - .08 + s * .02], r: [0, 0, s * Math.atan2(h, w)], c: wood[s + 2], g: .88 }); }
  // car tyres against the back feet and sandbags on the front corners keep it from walking
  for (const s of [-1, 1]) { k.tor(.24, .095, { p: [s * (W / 2 + .13), .335, L / 2 - .5], r: [0, Math.PI / 2, 0], c: '#1b1b1d', g: .95 }).tor(.24, .095, { p: [s * (W / 2 + .33), .335, L / 2 - .47], r: [0, Math.PI / 2, .1], c: '#202022', g: .95 }); for (let i = 0; i < 2; i++) k.sph(.2, { p: [s * (W / 2 + .16), .07, -L / 2 + .5 + i * .46], s: [.75, .5, 1.25], r: [0, i * .4, 0], c: i ? '#b9a67c' : '#ad9a70', g: .97 }, 10); }
  return k.geo();
}
export class Ramps {
  private on = new Map<number, { col: import('@dimforge/rapier3d-compat').Collider; y: number }>(); private mesh = new THREE.InstancedMesh(build(), KM, RAMPS.length); private wait = 0; private rows = new Set<number>();
  constructor() { this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.visible = false; G.scene.add(this.mesh); }
  update(dt: number) {
    if ((this.wait -= dt) > 0) return; this.wait = .5; const P = G.player.p, T = G.world.T, M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion(), hide = !!G.mission?.away; let n = 0;
    RAMPS.forEach((r, i) => {
      const d = Math.hypot(r.x - P.x, r.z - P.z), have = this.on.get(i), fx = Math.sin(r.yaw), fz = Math.cos(r.yaw); q.setFromAxisAngle(up, r.yaw);
      if (!hide && d < 160 && G.world.ready(r.x, r.z)) {
        if (!have) {
          let y = Infinity; for (const s of [-1, 1]) for (const w of [-1, 0, 1]) y = Math.min(y, T.at(r.x + fx * s * L / 2 + fz * w * W / 2, r.z + fz * s * L / 2 - fx * w * W / 2)); const v: number[] = [], t: number[] = [];
          for (let j = 0; j <= N; j++) { const y1 = deck(j / N), z = (j / N - .5) * L; v.push(-W / 2, y1, z, W / 2, y1, z, -W / 2, -.5, z, W / 2, -.5, z); if (j) { const a = j * 4 - 4, b = j * 4; t.push(a, b, a + 1, a + 1, b, b + 1, a, a + 2, b, b, a + 2, b + 2, a + 1, b + 1, a + 3, b + 1, b + 3, a + 3); } } const e = N * 4; t.push(e, e + 2, e + 1, e + 1, e + 2, e + 3);
          this.on.set(i, { y, col: G.phys.createCollider(G.R.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(t)).setTranslation(r.x, y, r.z).setRotation(q).setFriction(.8).setCollisionGroups(grp(CG.TERRAIN, 0xffff))) });
          if (!this.rows.has(i)) { this.rows.add(i); let s = L / 2 + 1.6; for (let c = 0; c < r.cars; c++) { const type = ROW[c % ROW.length], w = CARS[type].w; s += w / 2; const x = r.x + fx * s, z = r.z + fz * s; G.veh.park(type, (i * 3 + c * 5) % 8, x, T.at(x, z), z, r.yaw + Math.PI / 2 + (c % 2 ? Math.PI : 0)); s += w / 2 + .35; } }
        }
      } else if (have && (hide || d > 190)) { G.phys.removeCollider(have.col, false); this.on.delete(i); }
      const h = this.on.get(i); if (!hide && d < 420) this.mesh.setMatrixAt(n++, M.compose(new THREE.Vector3(r.x, h?.y ?? T.at(r.x, r.z) - .1, r.z), q, one));
    });
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
