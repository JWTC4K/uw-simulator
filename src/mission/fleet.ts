/** The Husky air force: fighter jets, helicopters with turning rotors, and Dawg Metro buses that fly on four thrusters. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import { Kit, KM, kitMat } from '../world/kit';
import { loadBaked } from '../core/assets';
import { busMaker, type BusView } from '../vehicles/busmodel';
import type { Flames } from './saucer';

const V = THREE.Vector3, BACK = new V(0, 0, -1), DOWN = new V(0, -1, 0), MAX = 14;
/** Where the thrusters sit on a bus. */
const PODS: [number, number, number][] = [[-1.62, .95, 4.1], [1.62, .95, 4.1], [-1.62, .95, -4.1], [1.62, .95, -4.1]];
export interface Pose { p: THREE.Vector3; yaw: number; pitch?: number; roll?: number }
export class Fleet {
  ready = false; buses: BusView[] = []; private jets!: THREE.InstancedMesh; private hawks!: THREE.InstancedMesh; private rotor!: THREE.InstancedMesh; private tail!: THREE.InstancedMesh; private nj = 0; private nh = 0; private nb = 0; private m = new THREE.Matrix4(); private r = new THREE.Matrix4(); private s = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private one = new V(1, 1, 1); private job?: Promise<void>;
  constructor(private fl: Flames) { }
  load() { return this.job ??= this.make(); }
  private async make() {
    const [j, h] = await Promise.all([loadBaked('jet'), loadBaked('hawk')]), inst = (g: THREE.BufferGeometry, m: THREE.Material) => { const i = new THREE.InstancedMesh(g, m, MAX); i.frustumCulled = false; i.count = 0; i.visible = false; i.castShadow = true; G.scene.add(i); return i; }; this.jets = inst(j.g, j.m); this.hawks = inst(h.g, h.m);
    // rotors: four drooping blades with gold tips
    const k = new Kit(), bl = { c: '#24262a', g: .6 }; k.cyl(.28, .34, .5, { c: '#4b2e83', g: .4, m: .5 }, 14); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.box(7.6, .07, .48, { p: [Math.cos(a) * 4.1, .1, -Math.sin(a) * 4.1], r: [0, a, 0], ...bl }); k.box(.6, .075, .49, { p: [Math.cos(a) * 7.6, .1, -Math.sin(a) * 7.6], r: [0, a, 0], c: '#e8c547', g: .6 }); } this.rotor = inst(k.geo(), kitMat(true));
    const t = new Kit(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; t.box(.06, 1.5, .2, { p: [0, Math.cos(a) * .8, Math.sin(a) * .8], r: [a, 0, 0], ...bl }); } this.tail = inst(t.geo(), kitMat(true));
    const mk = busMaker(), pod = new Kit(), pu = { c: '#4b2e83', g: .35, m: .5 }, go = { c: '#e8c547', g: .3, m: .7 };
    for (const [x, y, z] of PODS) { pod.lathe([[.2, -.75], [.36, -.7], [.5, -.2], [.52, .35], [.4, .62], [.3, .62], [.22, .3]], { p: [x, y, z], ...pu }, 22); pod.tor(.51, .045, { p: [x, y + .3, z], r: [Math.PI / 2, 0, 0], ...go }); pod.cyl(.24, .34, .18, { p: [x, y - .76, z], c: '#2a2c30', g: .4, m: .8 }, 18); pod.cyl(.2, .2, .04, { p: [x, y - .84, z], c: '#9fd8ff', e: -4 }, 16); pod.box(.5, .16, .5, { p: [x * .8, y, z], c: '#33363b', g: .5, m: .6 }); }
    // swept wings low on the sides and a gold fin on the roof
    for (const s of [-1, 1]) { pod.box(1.9, .1, 1.5, { p: [s * 2.1, 1.5, -1.4], r: [0, s * .28, s * .07], ...pu }); pod.box(.12, .5, 1.5, { p: [s * 3.02, 1.68, -1.66], r: [0, s * .1, 0], ...go }); } pod.box(.1, 1.3, 1.3, { p: [0, 3.85, -4.6], r: [-.5, 0, 0], ...go }); const pg = pod.geo();
    for (let i = 0; i < 6; i++) { const b = mk(); b.sign(i ? 'BRING BACK HUSK' : 'PULLMAN EXPRESS'); const p = new THREE.Mesh(pg, KM); p.castShadow = true; b.g.add(p); b.g.visible = false; b.g.rotation.order = 'YXZ'; b.inside.visible = false; G.scene.add(b.g); this.buses.push(b); } this.ready = true;
  }
  begin() { this.nj = this.nh = this.nb = 0; for (const b of this.buses) b.g.visible = false; }
  private at(o: Pose) { return this.m.compose(o.p, this.q.setFromEuler(this.e.set(o.pitch ?? 0, o.yaw, o.roll ?? 0)), this.one); }
  /** burn: length of the afterburner flame. */
  jet(o: Pose, burn = 1) { if (!this.ready || this.nj >= MAX) return; this.jets.setMatrixAt(this.nj++, this.at(o)); if (burn > 0) for (const s of [-.55, .55]) this.fl.put(new V(s, 1.25, -8.1).applyMatrix4(this.m), BACK.clone().applyQuaternion(this.q), 4.6 * burn * (.85 + Math.random() * .3), .95, 1.2, .75, 3.2); }
  hawk(o: Pose) { if (!this.ready || this.nh >= MAX) return; const i = this.nh++; this.hawks.setMatrixAt(i, this.at(o)); this.rotor.setMatrixAt(i, this.r.copy(this.m).multiply(this.s.makeTranslation(0, 4.55, 3.9)).multiply(this.s.makeRotationY(G.t * 27 + i))); this.tail.setMatrixAt(i, this.r.copy(this.m).multiply(this.s.makeTranslation(.62, 4.4, -8.6)).multiply(this.s.makeRotationX(G.t * 40 + i))); }
  bus(o: Pose, burn = 1, inside = false): BusView | null { const b = this.buses[this.nb]; if (!this.ready || !b) return null; this.nb++; b.g.visible = true; b.inside.visible = inside; b.g.position.copy(o.p); b.g.rotation.set(o.pitch ?? 0, o.yaw, o.roll ?? 0); b.g.updateMatrixWorld(); if (burn > 0) { const d = DOWN.clone().applyQuaternion(b.g.quaternion); for (const p of PODS) this.fl.put(new V(p[0], p[1] - .78, p[2]).applyMatrix4(b.g.matrixWorld), d, 2.5 * burn * (.8 + Math.random() * .4), .62, .7, 1.2, 3.4); } return b; }
  end() { if (!this.ready) return; for (const [i, n] of [[this.jets, this.nj], [this.hawks, this.nh], [this.rotor, this.nh], [this.tail, this.nh]] as const) { i.count = n; i.visible = n > 0; if (n) i.instanceMatrix.needsUpdate = true; } }
}
