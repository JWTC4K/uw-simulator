/** The home screen's picture: campus itself, live, at sunset. The player's own character waits by a car on the walk of Drumheller Fountain. The camera comes down to them once and then stays there. */
import * as THREE from 'three';
import { G, clamp } from '../core/ctx';
import { loadBaked } from '../core/assets';
import { Person } from '../npc/chars';
import { POND, WALK } from '../world/drumheller/plan';
import { rideMesh } from '../vehicles/models';

type V3 = [number, number, number];
/** Metres right of the character, above the walk and towards the camera; from: where the camera is, to: where it looks. narrow: the same for a tall phone screen, where the figure stands in the middle above the menu. */
interface Shot { from: V3; to: V3; fov: number; narrow?: { from: V3; to: V3 } }
const SHOTS = {
  far: { from: [-46, 34, 30], to: [0, 4, -34], fov: 50 },
  play: { from: [-1.5, 1.2, 4.7], to: [-1.05, 1.32, 0], fov: 40, narrow: { from: [.2, 1.25, 5.6], to: [.2, .5, 0] } },
} satisfies Record<string, Shot>;
type ShotName = keyof typeof SHOTS;
/** From the fountain to Mount Rainier. */
const DIR = new THREE.Vector3(.44, 0, .9).normalize(), RIGHT = new THREE.Vector3(-DIR.z, 0, DIR.x), STAND = new THREE.Vector3(POND.x, WALK, POND.z).addScaledVector(DIR, -36.9);
const place = (v: V3, out: THREE.Vector3) => out.copy(STAND).addScaledVector(RIGHT, v[0]).addScaledVector(DIR, -v[2]).setY(WALK + v[1]);

export class Home {
  private person?: Person; private car?: THREE.Group; private over = false; private p0 = new THREE.Vector3(); private t0 = new THREE.Vector3(); private f0 = 50; private k = 1; private took = 1; private at: ShotName = 'far'; private pos = new THREE.Vector3(); private look = new THREE.Vector3(); private fov = 50; private act = 5; private was = G.cam.fov; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor() { place(SHOTS.far.from, this.pos); place(SHOTS.far.to, this.look); this.fov = SHOTS.far.fov; void this.cast().catch(e => console.warn('home', e)); this.shot('play', 3.6); }
  private async cast() {
    const p = await Person.make({ ...G.s.look }); if (this.over) { p.dispose(); return; } this.person = p; p.root.position.copy(STAND); p.root.rotation.y = Math.atan2(-DIR.x, -DIR.z) - .22; p.play('Idle_Loop', 0); G.scene.add(p.root);
    const b = await loadBaked('car7'); if (this.over) return; const m = rideMesh(b, '#4b2e83'); m.castShadow = m.receiveShadow = true; const c = this.car = new THREE.Group(); c.add(m); c.position.copy(STAND).addScaledVector(DIR, 1.9).addScaledVector(RIGHT, 1.35); c.rotation.y = Math.atan2(RIGHT.x, RIGHT.z) + .34 + Math.PI; G.scene.add(c);
  }
  /** The player changed their looks. */
  dress() { void this.person?.dress({ ...G.s.look }); this.act = .6; }
  /** Moves the camera to a shot over so many seconds. */
  private shot(n: ShotName, sec: number) { if (n === this.at) return; this.at = n; this.p0.copy(this.pos); this.t0.copy(this.look); this.f0 = this.fov; this.k = 0; this.took = this.calm ? .001 : sec; }
  update(dt: number) {
    const w = G.world, cam = G.cam, S: Shot = SHOTS[this.at], q = innerWidth < innerHeight && S.narrow || S; this.k = Math.min(1, this.k + dt / this.took); const e = this.k < .5 ? 4 * this.k ** 3 : 1 - (2 - 2 * this.k) ** 3 / 2, a = new THREE.Vector3(), b = new THREE.Vector3(); place(q.from, a); place(q === S ? [S.to[0] * clamp(innerWidth / innerHeight / 1.78, .5, 1), S.to[1], S.to[2]] : q.to, b); // a squarer window has less room beside the menu
    // long moves rise a little on the way, like a crane
    const lift = Math.sin(Math.PI * e) * Math.min(3, this.p0.distanceTo(a) * .05); this.pos.lerpVectors(this.p0, a, e); this.pos.y += lift; this.look.lerpVectors(this.t0, b, e); this.fov = this.f0 + (S.fov - this.f0) * e;
    const far = this.pos.distanceTo(this.look), s = this.calm ? 0 : clamp(far * .03, .05, .9), t = G.t;
    cam.position.copy(this.pos).addScaledVector(RIGHT, Math.sin(t * .31) * .3 * s); cam.position.y += Math.sin(t * .43 + 1) * .15 * s; cam.position.y = Math.max(cam.position.y, w.T.at(cam.position.x, cam.position.z) + .3); if (cam.fov !== this.fov) { cam.fov = this.fov; cam.updateProjectionMatrix(); } cam.lookAt(this.look); cam.updateMatrixWorld();
    const p = this.person; if (p) { if ((this.act -= dt) < 0) { this.act = 11 + Math.random() * 9; p.once(['Emote_Wave', 'Emote_Hype', 'Yes'][Math.random() * 3 | 0]); } p.update(dt); }
    w.update(cam.position, cam, G.t, 2); w.sky.update(19.1, dt, STAND, cam.position);
  }
  stop() { this.over = true; this.person?.dispose(); if (this.car) { this.car.removeFromParent(); this.car.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); } }); } G.cam.fov = this.was; G.cam.updateProjectionMatrix(); }
}
