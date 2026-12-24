/** The slab: the professor loses his footing on wet rock, goes over the edge, and Kai goes after him. Whoever is on the team grabs hold too, and everybody hauls.
 * Everything here is a function of two clocks and how far he has been pulled, so each player sees the same fall and the same hands. Hands that hold are solved to the same point in the world, so a grip stays a grip however the two bodies move. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import type { Person } from '../../npc/chars';
import type { Dust, Stage } from '../kit';
import { ease, part } from '../kit';
import { REACH_MS } from '../../../server/pilchuck.js';
import { Sew, type Gear } from './gear';
import { blend, free, HIP, moved, over, pose, put, smooth, Track, type Quick, type Reach, type Shape } from './moves';
import type { Peak } from './peak';

const V = THREE.Vector3, LIP = 4.05, SL = .62, CO = 1 / Math.hypot(1, SL), SI = SL * CO, Y = new V(0, 1, 0);
/** Where they lie along the edge: Kai, the professor, and the first friend who helps. */
const KA = .5, PA = .9, FA = 1.3;
/** How far the fingers slant across the other's wrist. */ const CROSS = .28;
/** The moment of the catch, on the act's own clock. */ export const CATCH = 5.5;
export const PROF = 'Prof. Lindqvist', KAI = 'Kai', PRIYA = 'Priya';
/** Real seconds into seconds of the act: time runs slow while the hands close. */
export const act = (t: number) => t < 5.05 ? t : t < 6.35 ? 5.05 + (t - 5.05) * .36 : t - .832;
const n1 = (t: number, s: number) => Math.sin(t * 1.7 + s) * .5 + Math.sin(t * 3.1 + s * 2.3) * .3 + Math.sin(t * 7.3 + s * 1.1) * .2;

interface Cast { kai: Person; prof: Person; priya: Person; gear: Record<'kai' | 'prof' | 'priya', Gear | null> }
/** One helper from the team: their body and the second (of the scene) in which they took hold, or -1. */
export interface Helper { p: Person; at: number }
export class Rescue {
  private kai!: Track; private prof!: Track; private kaiUp!: Track; private profUp!: Track; private pl = 0; private stones: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; on: boolean }[] = []; private pole: THREE.Mesh | null = null; private was = -1; private jolt = 0; root = new THREE.Group(); ready = false;
  constructor(private pk: Peak, private dust: Dust) { }
  // ---------------- the slab's own axes: along the trail, down the slab, out of the slab
  private get K() { return this.pk.ledge; }
  /** A point over the ledge. a: along, o: out, y: above the tread. */ at(a: number, o: number, y = 0) { const K = this.K; return K.p.clone().addScaledVector(K.f, a).addScaledVector(K.o, o).add(new V(0, y, 0)); }
  private surf(a: number, o: number) { const K = this.K, e = -.06 - Math.max(0, o - 1) * SL; if (o >= 2.5) return e; const p = this.at(a, o); return THREE.MathUtils.lerp(this.pk.ground(p.x, p.z) - K.p.y, e, smooth((o - 1.9) / .6)); }
  /** A point h above the rock. */ private S(a: number, o: number, h = 0) { const p = this.at(a, o, this.surf(a, o)), k = smooth((o - 1.2) / .8); return p.addScaledVector(Y.clone().lerp(this.n, k).normalize(), h); }
  private d = new V(); private n = new V();
  build() {
    if (this.ready) return; this.ready = true; const K = this.K, d = this.d.copy(K.o).multiplyScalar(CO).addScaledVector(Y, -SI), n = this.n.copy(K.o).multiplyScalar(SI).addScaledVector(Y, CO), f = K.f.clone(), o = K.o.clone(), up = d.clone().negate(), into = n.clone().negate(), out = o.clone().negate(), S = (a: number, q: number, h = 0) => this.S(a, q, h), M = (...L: [THREE.Vector3, number][]) => L.reduce((s, [v, k]) => s.addScaledVector(v, k), new V());
    const g = (a: number, q: number) => this.at(a, q, this.surf(a, q)), stand = (a: number, q: number, h = HIP) => g(a, q).add(new V(0, h, 0));
    // lying on the rock, toes dug in
    const prone: Quick = { nk: [-.35, 0, 0], hd: [-.35, 0, 0], lf: [.19, .1, .02], rf: [-.17, .16, .02], lt: [.25, -.7, .66], rt: [-.25, -.7, .66], lu: [0, -.66, -.7], ru: [0, -.66, -.7], lk: [.6, 0, 1], rk: [-.6, 0, 1], lh: [.3, 1.86, .08], rh: [-.24, 1.9, .06], ln: [0, 0, 1], rn: [0, 0, 1], le: [1, .2, -.2], re: [-1, .2, -.2], cl: .3, cr: .3, lc: .3, rc: .3 };
    this.prof = new Track([
      { t: 2.75, p: stand(PA - .55, 1.35), u: Y, f, s: { lf: [.1, .09, .24], rf: [-.1, .12, -.26], lh: [.3, 1.05, .22], rh: [-.3, 1.05, .1], lc: .7, rc: .7 } },
      { t: 3.0, p: stand(PA - .32, 1.5, .84), u: M([Y, 1], [o, -.28]), f: M([f, 1], [o, .15]), s: { s2: [.2, 0, 0], lf: [.38, .16, .12], rf: [-.02, .14, .2], lh: [.62, 1.5, .1], rh: [-.6, 1.62, .2], nk: [-.1, 0, 0], lc: .1, rc: .1 } },
      { t: 3.28, p: S(PA - .2, 1.85, .34), u: M([Y, 1], [o, -1.05]), f: M([f, 1], [o, .3]), s: { s1: [.15, 0, .15], s2: [.15, 0, .2], lf: [.36, .3, .12], rf: [.22, .2, .34], lh: [.66, 1.55, .15], rh: [-.5, 1.2, .1], nk: [-.1, .3, .2], hd: [0, .3, .1], lc: .1, rc: .1 } },
      { t: 3.62, p: S(PA - .1, 2.35, .17), u: M([up, 1], [n, .12]), f: M([f, .8], [n, -.7]), s: { ...prone, lf: [.3, .24, .1], rf: [-.05, .14, .16], lh: [.4, 1.6, .22], rh: [-.35, 1.5, .24], nk: [-.2, .3, 0] } },
      { t: 4.05, p: S(PA, 2.95, .14), u: up, f: M([into, 1], [f, .1]), s: { ...prone, lh: [.34, 1.72, .1], rh: [-.3, 1.82, .08], rf: [-.2, .34, .05], lc: .45, rc: .4 } },
      { t: 4.55, p: S(PA, 3.62, .15), u: up, f: into, s: { ...prone, lh: [.26, 1.86, .08], rh: [-.3, 1.7, .1], lf: [.2, .1, .1], rf: [-.18, .12, .16], lc: .5, rc: .5 } },
      { t: 4.95, p: this.at(PA, LIP + .12, -2.02), u: M([up, .7], [Y, .5]), f: M([out, 1], [Y, -.35]), s: { ...prone, lk: [1, 0, .12], rk: [-1, 0, .12], s2: [.2, 0, 0], lf: [.16, .16, .18], rf: [-.14, .14, .22], lc: .55, rc: .55 } },
      { t: 5.28, p: this.at(PA, LIP + .4, -2.72), u: M([Y, 1], [o, -.12]), f: out, s: { nk: [-.4, 0, 0], hd: [-.35, 0, 0], lh: [.22, 1.92, .22], rh: [-.2, 1.92, .22], lf: [.14, .2, -.12], rf: [-.12, .3, .05], lk: [1, 0, .12], rk: [-1, 0, .12], lc: .5, rc: .35, cl: .4, cr: .4 } },
      { t: CATCH, p: this.at(PA - .04, LIP + .42, -3.12), u: Y, f: out, s: { nk: [-.5, 0, 0], hd: [-.4, 0, 0], lh: [.34, 1.84, .26], rh: [-.2, 1.93, .1], lf: [.18, .16, -.18], rf: [-.12, .34, -.1], lk: [1, 0, .12], rk: [-1, 0, .12], cl: .4, cr: .4, lc: .1, rc: .1 } },
    ]);
    const wait: Quick = { nk: [-.4, 0, 0], hd: [-.35, 0, 0], lf: [.24, .12, .02], rf: [-.24, .1, .02], lt: [.4, -.6, .66], rt: [-.4, -.6, .66], lu: [0, -.66, -.7], ru: [0, -.66, -.7], lk: [.7, 0, 1], rk: [-.7, 0, 1], lh: [.36, 1.5, .1], rh: [-.2, 1.93, .1], ln: [0, 0, 1], rn: [.4, 0, 1], le: [1, -.2, -.3], re: [-1, .3, -.3], cr: .4, lc: .3, rc: .1 };
    this.kai = new Track([
      { t: 3.1, p: stand(-1.55, .85), u: Y, f, s: { lf: [.1, .09, .2], rf: [-.1, .12, -.2], lh: [.3, 1.1, .2], rh: [-.3, 1.1, .1] } },
      { t: 3.55, p: stand(-1.2, .95, .84), u: M([Y, 1], [f, .25]), f: M([f, 1], [o, .4]), s: { s2: [.15, 0, 0], lf: [.12, .1, -.25], rf: [-.12, .2, .3], lh: [.3, 1.25, .35], rh: [-.35, 1.05, -.2], lc: .6, rc: .6 } },
      { t: 3.95, p: stand(-.45, 1.3, .74), u: M([Y, 1], [f, .35], [o, .4]), f: M([f, .8], [o, 1]), s: { s2: [.2, 0, 0], lf: [.12, .12, .35], rf: [-.12, .24, -.35], lh: [.34, 1.1, -.1], rh: [-.3, 1.4, .4], nk: [-.2, 0, 0] } },
      { t: 4.3, p: this.at(.15, 2.0, -.02), u: M([d, 1], [Y, .35], [f, .2]), f: M([into, 1], [d, .4]), s: { nk: [-.4, 0, 0], hd: [-.3, 0, 0], lf: [.16, .1, -.1], rf: [-.16, .2, -.28], lt: [0, -1, .1], rt: [0, -1, .1], lu: [0, .1, 1], ru: [0, .1, 1], lh: [.3, 1.8, .2], rh: [-.28, 1.86, .15], lc: .05, rc: .05, cl: .3, cr: .3 } },
      { t: 4.62, p: S(.38, 2.72, .15), u: d, f: into, s: { ...wait, s2: [-.12, 0, 0], lh: [.32, 1.82, .1], rh: [-.24, 1.9, .06] } },
      { t: 5.1, p: S(KA, 3.38, .13), u: d, f: into, s: { ...wait } },
      { t: CATCH, p: S(KA, 3.5, .13), u: M([d, 1], [n, -.06]), f: into, s: { ...wait } },
    ]);
    // sitting on the edge of the tread, legs down the slab
    const sitK: Quick = { s1: [.16, 0, 0], s2: [.18, 0, 0], s3: [.12, 0, 0], nk: [-.05, 0, 0], lf: [.17, .76, .6], rf: [-.17, .74, .64], lk: [.25, 1, .3], rk: [-.25, 1, .3], lt: [.15, -.45, 1], rt: [-.15, -.45, 1], lu: [0, 1, .45], ru: [0, 1, .45], lh: [.2, 1.17, .4], rh: [-.2, 1.17, .4], ln: [-.2, -1, 0], rn: [.2, -1, 0], ld: [-.2, -.3, 1], rd: [.2, -.3, 1], le: [1, -.2, -.2], re: [-1, -.2, -.2], lc: .4, rc: .4 };
    const sitP: Quick = { s1: [-.18, 0, 0], s2: [-.05, 0, 0], s3: [.05, 0, 0], nk: [.1, 0, 0], lf: [.15, .72, .72], rf: [-.17, .77, .56], lk: [.25, 1, .3], rk: [-.25, 1, .3], lt: [.15, -.45, 1], rt: [-.15, -.45, 1], lu: [0, 1, .45], ru: [0, 1, .45], lh: [.34, .86, -.3], rh: [-.34, .86, -.3], ln: [0, -1, 0], rn: [0, -1, 0], ld: [.5, 0, -1], rd: [-.5, 0, -1], le: [.6, .2, -1], re: [-.6, .2, -1], lc: .1, rc: .1 };
    const crawl: Quick = { nk: [-.4, 0, 0], hd: [-.3, 0, 0], lf: [.14, .52, -.42], rf: [-.14, .4, -.36], lk: [.2, 0, 1], rk: [-.2, 0, 1], lt: [0, -1, -.2], rt: [0, -1, -.2], lu: [0, .2, -1], ru: [0, .2, -1], lh: [.22, 1.5, .44], rh: [-.22, 1.62, .4], ln: [0, 0, 1], rn: [0, 0, 1], ld: [0, 1, .1], rd: [0, 1, .1], le: [1, 0, -.4], re: [-1, 0, -.4], lc: .1, rc: .1 };
    this.profUp = new Track([
      { t: 0, p: this.at(PA, LIP + .33, -2.66), u: M([Y, 1], [o, -.45]), f: M([out, 1], [Y, -.3]), s: { ...prone, lk: [1, 0, .12], rk: [-1, 0, .12], lh: [.22, 1.9, .1], rh: [-.2, 1.9, .1], lf: [.16, .34, .1], rf: [-.14, .2, .06] } },
      { t: .6, p: this.at(PA, LIP + .14, -2.08), u: M([up, 1], [Y, .25]), f: M([into, 1], [o, -.3]), s: { ...prone, lk: [1, 0, .12], rk: [-1, 0, .12], s2: [-.2, 0, 0], lf: [.24, .42, .02], rf: [-.14, .16, .2], lh: [.3, 1.5, .16], rh: [-.2, 1.88, .1] } },
      { t: 1.25, p: S(PA, 3.45, .24), u: M([up, 1], [n, .12]), f: into, s: { ...crawl, lk: [1, 0, .12], rk: [-1, 0, .12], lf: [.2, .5, -.05], rf: [-.16, .2, .06] } },
      { t: 1.95, p: S(PA + .02, 2.6, .34), u: M([up, 1], [n, .25]), f: into, s: crawl }, { t: 2.6, p: S(PA + .06, 1.75, .36), u: M([up, 1], [n, .4]), f: M([into, 1], [up, .3]), s: { ...crawl, lf: [.14, .4, -.36], rf: [-.14, .52, -.42], lh: [.22, 1.62, .4], rh: [-.22, 1.48, .44] } },
      { t: 3.25, p: g(PA + .12, 1.05).add(new V(0, .3, 0)), u: M([Y, 1], [out, .3]), f: M([f, 1], [Y, -.2]), s: { s2: [.2, 0, 0], lf: [.3, .7, .35], rf: [-.1, .7, .2], lk: [.4, .8, .6], rk: [-.4, .8, .6], lh: [.45, .75, .1], rh: [-.4, .75, .2], ln: [0, -1, 0], rn: [0, -1, 0] } },
      { t: 3.9, p: g(PA + .15, .92).add(new V(0, .13, 0)), u: M([Y, 1], [out, .22]), f: o, s: sitP }, { t: 8.3, p: g(PA + .15, .92).add(new V(0, .13, 0)), u: M([Y, 1], [out, .1]), f: M([o, 1], [f, -.25]), s: { ...sitP, s1: [0, 0, 0], hd: [0, -.3, 0] } },
      { t: 8.9, p: g(PA + .2, .95).add(new V(0, .5, 0)), u: M([Y, 1], [f, -.35]), f: M([o, .5], [f, -1]), s: { s1: [.2, 0, 0], s2: [.15, 0, 0], lf: [.17, .52, .3], rf: [-.14, .5, .02], lk: [.3, .3, 1], rk: [-.3, .3, 1], lh: [.36, .95, .2], rh: [-.12, 1.32, .5], cr: .1 } },
      { t: 9.5, p: g(PA + .2, .85).add(new V(0, .92, 0)), u: Y, f: f.clone().negate(), s: { lh: [.3, .95, .1], rh: [-.1, 1.12, .4], lf: [.12, .08, .06], rf: [-.12, .08, -.06] } }, { t: 12, p: g(PA + .2, .85).add(new V(0, .925, 0)), u: Y, f: f.clone().negate(), s: { lh: [.3, .95, .1], rh: [-.1, 1.12, .4], lf: [.12, .08, .06], rf: [-.12, .08, -.06] } },
    ]);
    const kneel: Quick = { s1: [.1, 0, 0], s2: [.1, 0, 0], nk: [-.05, 0, 0], lf: [.16, .62, -.38], rf: [-.16, .62, -.38], lk: [.3, -.6, 1], rk: [-.3, -.6, 1], lt: [0, -.9, -.4], rt: [0, -.9, -.4], lu: [0, .4, -.9], ru: [0, .4, -.9], lh: [.26, 1.15, .4], rh: [-.2, 1.2, .48], le: [1, 0, -.6], re: [-1, 0, -.6] };
    this.kaiUp = new Track([
      { t: 0, p: S(KA, 2.95, .2), u: M([d, 1], [n, .28]), f: M([into, 1], [d, .28]), s: { ...wait } }, { t: .7, p: S(KA - .02, 2.5, .3), u: M([d, 1], [n, .9]), f: M([into, .9], [d, 1]), s: { ...kneel, lf: [.18, .4, -.2], rf: [-.18, .4, -.2], rh: [-.2, 1.6, .42] } }, { t: 1.4, p: S(KA - .06, 1.95, .34), u: M([n, 1], [d, .1]), f: d, s: kneel },
      { t: 2.2, p: g(KA - .1, 1.25).add(new V(0, .32, 0)), u: M([Y, 1], [out, .1]), f: o, s: { ...kneel, lh: [.3, .95, .2], rh: [-.26, 1.1, .4] } }, { t: 3.0, p: g(KA - .14, .9).add(new V(0, .13, 0)), u: M([Y, 1], [out, .06]), f: o, s: sitK }, { t: 7.0, p: g(KA - .14, .9).add(new V(0, .13, 0)), u: Y, f: M([o, 1], [f, .2]), s: { ...sitK, hd: [0, .35, 0] } },
      { t: 7.5, p: g(KA - .16, .86).add(new V(0, .5, 0)), u: M([Y, 1], [o, .3]), f: M([o, 1], [f, .5]), s: { s1: [.3, 0, 0], s2: [.2, 0, 0], lf: [.16, .52, .1], rf: [-.16, .5, .02], lk: [.3, .3, 1], rk: [-.3, .3, 1], lh: [.2, .85, .3], rh: [-.2, .85, .3] } }, { t: 8.1, p: g(KA - .42, .82).add(new V(0, .92, 0)), u: Y, f, s: { lf: [.13, .08, .1], rf: [-.13, .08, -.12], lh: [.28, .95, .1], rh: [-.12, 1.02, .42], rn: [1, .1, 0], rc: .1 } },
      { t: 8.55, p: g(KA - .42, .82).add(new V(0, .86, 0)), u: M([Y, 1], [f, .3]), f, s: { s2: [.12, 0, 0], lf: [.13, .14, .2], rf: [-.13, .14, -.22], lh: [.28, 1.0, .15], rh: [-.12, 1.05, .5], rn: [1, .1, 0] } }, { t: 9.5, p: g(KA - .26, .82).add(new V(0, .92, 0)), u: M([Y, 1], [f, -.04]), f, s: { lf: [.13, .08, .1], rf: [-.13, .08, -.12], lh: [.28, 1.0, .1], rh: [-.12, 1.12, .4] } }, { t: 12, p: g(KA - .26, .82).add(new V(0, .92, 0)), u: Y, f, s: { lf: [.13, .08, .1], rf: [-.13, .08, -.12], lh: [.28, 1.0, .1], rh: [-.12, 1.12, .4] } },
    ]);
    // loose stones that go over the edge with him
    for (let i = 0; i < 9; i++) { const s = new Sew(), r = .035 + (i % 4) * .018; s.ink(['#8b8a86', '#a09e98', '#75746f'][i % 3], .95); const ring = (k: number, w: number) => Array.from({ length: 7 }, (_, j) => { const an = j / 7 * 6.283, q = r * w * (.8 + .35 * Math.abs(Math.sin(i * 3.1 + j * 2.2 + k * 5))); return new V(Math.cos(an) * q, k * r, Math.sin(an) * q); }); s.loft([ring(-.7, .45), ring(-.25, 1), ring(.3, .95), ring(.72, .4)], { cap0: true, cap1: true }); const m = s.mesh(); m.visible = false; m.castShadow = true; this.root.add(m); this.stones.push({ m, v: new V(), w: new V(i, 2, i * .7).normalize(), on: false }); }
  }
  // ---------------- before he slips they walk; hike.ts moves them up to here
  /** Where each of them is while they cross. */
  cross(t: number, w: 'kai' | 'prof' | 'priya') { const v = .95, a = w === 'prof' ? PA - .55 + (t - 2.75) * v : w === 'kai' ? -1.55 + (t - 3.1) * v : 1.9 + (t - 3.1) * v, o = w === 'prof' ? .5 + .85 * smooth((t - .2) / 2.4) : w === 'kai' ? .5 + .35 * smooth(t / 3) : .35, p = this.at(a, o); p.y = this.pk.ground(p.x, p.z); return p; }
  begin() { this.pl = 0; this.was = -1; this.jolt = 0; this.pole?.removeFromParent(); this.pole = null; for (const s of this.stones) { s.on = false; s.m.visible = false; } }
  end(c: Cast | null, H: Person[]) { for (const p of [...c ? [c.kai, c.prof, c.priya] : [], ...H]) free(p); for (const s of this.stones) s.m.visible = false; this.pole?.removeFromParent(); this.pole = null; }
  private shed(n: number, a: number, o: number, sp: number) { let k = 0; for (const s of this.stones) { if (s.on || k >= n) continue; k++; s.on = true; s.m.visible = true; s.m.position.copy(this.S(a + (Math.random() - .5) * .9, o + Math.random() * .3, .05)); s.v.copy(this.d).multiplyScalar(sp * (.7 + Math.random() * .6)).addScaledVector(Y, .4 + Math.random()); } }
  private grit(p: THREE.Vector3, n: number, sp: number) { this.dust.burst(p.x, p.y, p.z, n, sp, { s: .05, e: .4, T: 1.1, c: [.62, .6, .56], a: .32, g: 1.2, drag: 1.6 }, .3); }

  /** Moves everybody. t: seconds since the scene began. U: seconds since he was up, or below 0. pull: 0 to 1. */
  run(dt: number, t: number, U: number, pull: number, c: Cast, H: Helper[], st: Stage) {
    this.build(); const T = act(t), hung = T >= CATCH, K = this.K, f = K.f, o = K.o, p = this.pl += (((U >= 0 ? 1 : pull) - this.pl) * Math.min(1, dt * 9)); const S = (a: number, q: number, h = 0) => this.S(a, q, h), lip = -.06 - (LIP - 1) * SL;
    // what happens once
    const once = (s: number, F: () => void) => { if (this.was < s && T >= s && T - s < 1) F(); };
    once(2.92, () => { G.snd.slip('squeak'); this.shed(3, PA - .3, 1.7, 2.2); const q = c.gear.prof?.poles?.r; if (q) { this.pole = q.clone(); this.pole.visible = true; this.root.add(this.pole); this.pole.position.copy(this.at(PA + .1, 1.6, .8)); this.pole.quaternion.identity(); } }); once(3.42, () => { G.snd.fall(.9); st.shake = .7; this.grit(S(PA, 2.1, .05), 10, .8); }); once(3.7, () => { this.shed(4, PA, 2.9, 3); G.snd.rock('break', .35); }); once(4.55, () => { G.snd.hero('whoosh'); }); once(4.64, () => { G.snd.fall(.8); st.shake = .6; this.grit(S(KA, 3, .05), 12, .9); }); once(CATCH, () => { G.snd.gym('grip', 1); G.snd.fall(1); G.snd.hero('creak'); st.shake = 1.3; this.jolt = 1; this.grit(this.at(KA, LIP, lip + .05), 9, .5); this.shed(2, PA, 3.8, 1.5); }); this.was = T;
    this.jolt *= Math.exp(-dt * 2.4);
    for (const s of this.stones) if (s.on) { s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotateOnAxis(s.w, dt * 11); const q = s.m.position, ox = (q.x - K.p.x) * o.x + (q.z - K.p.z) * o.z, y = ox < LIP ? this.surf(PA, Math.max(.5, ox)) + K.p.y : this.pk.ground(q.x, q.z); if (q.y < y + .03) { q.y = y + .03; const v = s.v.dot(this.n); if (ox < LIP) s.v.addScaledVector(this.n, -v * 1.45); else s.v.multiplyScalar(.4).setY(Math.abs(s.v.y) * .3); if (s.v.length() < .3 && ox > LIP) s.on = false; } }
    if (this.pole) { const k = T - 2.92, q = this.pole, y = k < 1.05 ? this.surf(PA, 1.6 + k * k * 2.1) + .05 + .75 * Math.max(0, 1 - k * 2.6) : -2.2 - 4.9 * (k - 1.05) ** 2 - (k - 1.05) * 2.4; q.position.copy(this.at(PA + .1 + k * .25, 1.6 + Math.min(k, 1.05) ** 2 * 2.1 + Math.max(0, k - 1.05) * 3.2, y)); q.rotation.set(k * 3.4, k * 1.3, 1.1 + k * 2.6); if (k > 3) { q.removeFromParent(); this.pole = null; } }

    // Kai: on his feet, then flat on the rock with one arm over the edge
    const w0 = .08 * this.jolt, shake = hung && U < 0 ? .006 + .01 * p * (1 - p) * 4 : 0, tr = (s: number) => n1(t * 9, s) * shake;
    const kaiHold = (): Shape => { const a = -.13 * p; return { p: S(KA + tr(1), 3.54 + w0 - .44 * p, .13 + .02 * p), u: this.d.clone(), f: this.n.clone().negate(), s: pose({ s1: [a, 0, 0], s2: [a, 0, 0], s3: [a, 0, 0], nk: [-.42 + .1 * p + tr(2), .1, 0], hd: [-.34, .12, 0], lf: [.15, .12, .02], rf: [-.15, .1 + .06 * p, .02], lt: [.4, -.6, .66], rt: [-.4, -.6, .66], lu: [0, -.66, -.7], ru: [0, -.66, -.7], lk: [.7, 0, 1], rk: [-.7, 0, 1], lh: [.3, 1.6, .1], rh: [-.2, 1.93, .1], le: [1, -.2, -.3], re: [-1, .5, -.3], cr: .45 - .3 * p, lc: .3, rc: .62 }) }; };
    // the point where the two arms meet
    const gin = .2 - .42 * smooth((p - .5) / .5), gup = -.28 + .55 * p, grip = this.at(KA + .2, LIP + gin, lip + gup - w0 * 1.2 + tr(3)), grip2 = this.at(FA - .7, LIP + gin, lip + gup + tr(4));
    const sw = hung ? Math.sin((T - CATCH) * 3.1) * .3 * Math.exp(-(T - CATCH) * .55) * (1 - p) + (U < 0 ? Math.sin(t * 1.3) * .025 * (1 - p) : 0) : 0, h0 = H[0], hold2 = h0 && h0.at >= 0 ? over(t, h0.at + .55, h0.at + .75) : 0;
    const profHang = (): Shape => { const drop = 1.27 - .58 * p + w0 * 1.6, hp = this.at(PA - .1 * (1 - hold2) + sw * 1.0, LIP + .44 + Math.abs(sw) * .12, lip - drop), top = this.at(PA - .1 * (1 - hold2), LIP + .16 + gin, lip + gup), u = top.sub(hp).normalize(), kick = (1 - p) * (.6 + .4 * Math.sin(t * .9)), cy = t * 5.2; return { p: hp, u, f: o.clone().negate().addScaledVector(f, sw * -.8), s: pose({ s1: [.02, sw * .4, -.06], nk: [-.42 + .1 * Math.sin(t * 1.1), 0, 0], hd: [-.38, -.12, 0], lh: [.3, 1.8, .3], rh: [-.2, 1.93, .1], cl: .35 + .1 * hold2, cr: .45, lf: [.15, .2 + .16 * Math.sin(cy) * kick + .28 * p, -.04 + .2 * Math.cos(cy) * kick], rf: [-.13, .2 - .16 * Math.sin(cy) * kick + .2 * p, -.04 - .2 * Math.cos(cy) * kick], lk: [1, 0, .1], rk: [-1, 0, .1], lt: [.3, .25, 1], rt: [-.3, .25, 1], rc: .62, lc: .15 }) }; };
    const clasp = (at: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, me: 1 | -1, w = 1): Reach => { const D = to.clone().sub(from).normalize(), sd = new V().crossVectors(D, o).normalize(); const N = sd.clone().multiplyScalar(-me), F = D.clone().multiplyScalar(-me); return { at: at.clone().addScaledVector(D, me * .046).addScaledVector(sd, me * .027), d: F.addScaledVector(new V().crossVectors(N, F), me * CROSS).normalize(), n: N, g: { r: .03 }, c: .6, w }; };
    const shoulder = (s: Shape, side: 1 | -1) => s.p.clone().addScaledVector(s.u, .5).addScaledVector(new V().crossVectors(s.u, s.f), side * .19);
    let ks: Shape, ps: Shape; if (U >= 0) { ks = blend(kaiHold(), this.kaiUp.at(U), over(U, 0, .4)); ps = blend(profHang(), this.profUp.at(U), over(U, 0, .4)); } else if (hung) { ks = kaiHold(); ps = profHang(); const e = over(T, CATCH, CATCH + .16); if (e < 1) { ks = blend(this.kai.at(T), ks, e); ps = blend(this.prof.at(T), ps, e); } } else { ks = this.kai.at(T); ps = this.prof.at(T); }
    const rk: Record<string, Reach> = {}, rp: Record<string, Reach> = {}, close = over(T, CATCH - .16, CATCH - .02), let1 = U >= 0 ? 1 - over(U, 1.2, 1.55) : 1;
    if (close > 0 && let1 > 0) { const g = U >= 0 ? grip.clone().lerp(shoulder(ks, -1).lerp(shoulder(ps, -1), .5), over(U, .05, .55)) : grip, a = shoulder(ps, -1), b = shoulder(ks, -1); rk.rh = clasp(g, a, b, 1, close * let1); rp.rh = clasp(g, a, b, -1, close * let1); }
    // his other hand: claws at the edge until somebody has it
    if (hung && U < 0) { const q = this.at(PA + .3 + sw * .5, LIP + .03, lip - .02 - .09 * Math.abs(Math.sin(t * 2.7)) + .1 * p); rp.lh = { at: q, d: new V().addScaledVector(Y, 1).addScaledVector(o, -.5).normalize(), n: this.n.clone().multiplyScalar(-1).addScaledVector(o, -.6).normalize(), g: .42, w: (1 - hold2) * over(T, CATCH + .5, CATCH + 1.1) }; rk.lh = { at: S(KA - .34, LIP - .28, .035), d: this.d, n: this.n.clone().negate(), g: 'splay', w: over(T, CATCH - .3, CATCH) }; }
    // sliding: palms drag on the rock
    if (T > 3.75 && T < 5.1) { const w = over(T, 3.75, 4) * (1 - over(T, 4.95, 5.1)); for (const [k, m, ph] of [['lh', 1, 0], ['rh', -1, 2]] as const) { const q = ps.p.clone().addScaledVector(this.d, -.5 - .38 + .08 * Math.sin(T * 13 + ph)).addScaledVector(f, m * .27), oo = q.sub(K.p).dot(o); rp[k] = { at: S(PA + m * .27, Math.min(LIP - .05, oo), .03), d: this.d.clone().negate(), n: this.n.clone().negate(), g: 'splay', w }; } }
    if (T > 4.95 && T < CATCH) { const w = over(T, 4.95, 5.1) * (1 - over(T, 5.26, 5.36)); if (w > 0) for (const [k, m] of [['lh', 1], ['rh', -1]] as const) rp[k] = { at: S(PA + m * .2, LIP - .06 + .12 * over(T, 5.0, 5.3), .03), d: this.d.clone().negate(), n: this.n.clone().negate(), c: .55, w }; }
    // the handshake that puts him back on his feet
    if (U > 8.3) { const w = over(U, 8.3, 8.6), g = shoulder(ks, -1).lerp(shoulder(ps, -1), .5).addScaledVector(Y, -.26 - .06 * over(U, 8.9, 9.5)); g.y += U > 9.6 ? Math.sin((U - 9.6) * 9) * .035 * Math.exp(-(U - 9.6) * 1.2) : 0; const D = f; rk.rh = { at: g.clone().addScaledVector(D, -.1).addScaledVector(o, .024), d: D, n: o.clone().negate(), g: { r: .023 }, c: .5, w }; rp.rh = { at: g.clone().addScaledVector(D, .1).addScaledVector(o, -.024), d: D.clone().negate(), n: o, g: { r: .023 }, c: .5, w }; if (U > 9.9) rk.lh = { at: shoulder(ps, -1).addScaledVector(Y, -.05).addScaledVector(o, .138), on: true, d: D.clone().addScaledVector(Y, .25).normalize(), n: o.clone().negate(), g: 'pat', w: over(U, 9.9, 10.4) }; }
    // breath: they are spent
    if (U > 2.6) { const b = Math.sin(U * 5.2) * Math.exp(-(U - 2.6) * .14); for (const [s, k] of [[ks, 1], [ps, 1.5]] as const) { s.s.s3 = [(s.s.s3?.[0] ?? 0) + b * .045 * k, 0, 0]; s.s.hd = [(s.s.hd?.[0] ?? 0) - b * .03 * k, s.s.hd?.[1] ?? 0, 0]; } }
    if (T >= 3.1) put(c.kai, ks, rk, over(T, 3.1, 3.3)); if (T >= 2.75) put(c.prof, ps, rp, over(T, 2.75, 2.92));

    // Priya and the others: a chain of hands from the edge back to the trail
    const holdAnkle = (who: Person, leader: Person, a: number, k: number, ph: number, w: number) => { const F = (s: string) => leader.bones['calf_' + s].getWorldPosition(new V()).lerp(leader.bones['foot_' + s].getWorldPosition(new V()), .72), l = F('l'), r = F('r'), mid = l.clone().lerp(r, .5), oo = mid.sub(K.p).dot(o), back = .31 + .03 * Math.sin(t * 2.2 + ph) * p; const s: Shape = { p: S(a, Math.max(.95, oo - back), .16), u: Y.clone().addScaledVector(o, .85 - .35 * p + tr(ph)), f: o.clone(), s: pose({ s1: [.25 - .2 * p, 0, 0], s2: [.22 - .1 * p, 0, 0], nk: [-.1, 0, 0], hd: [-.1, 0, 0], lf: [.26, .66, .56], rf: [-.26, .66, .56], lk: [.5, 1, .2], rk: [-.5, 1, .2], lt: [.3, .1, 1], rt: [-.3, .1, 1], le: [1, -.1, -.4], re: [-1, -.1, -.4], lc: .6, rc: .6 }) }; const left = new V().crossVectors(Y, o), ankle = (at: THREE.Vector3, m: 1 | -1): Reach => ({ at, on: true, d: this.d.clone().multiplyScalar(.75).addScaledVector(this.n, -.6).normalize(), n: left.clone().multiplyScalar(-m).addScaledVector(this.n, -.35).normalize(), g: { r: .048 }, e: left.clone().multiplyScalar(m).addScaledVector(Y, -.5) }); return put(who, s, { lh: ankle(l, 1), rh: ankle(r, -1) }, w); };
    const pw = over(T, 5.7, 6.1) * (U >= 0 ? 1 - over(U, .3, .9) : 1); if (pw > 0) holdAnkle(c.priya, c.kai, KA, 0, 3, pw); else if (moved(c.priya)) free(c.priya, 'Idle_Loop');
    H.forEach((q, i) => {
      if (q.at < 0 || U > 1.9) { if (moved(q.p)) free(q.p); return; } const e = t - q.at, out1 = U >= 0 ? 1 - over(U, i ? .3 : 1.3, i ? .9 : 1.9) : 1;
      if (i === 0) { // beside Kai: goes down on the rock and takes the other arm
        const lie = kaiHold(); lie.p = S(FA, 3.42 + w0 * .5 - .36 * p - .5 * over(U, 0, 1.2), .13 + .02 * p + .14 * over(U, .3, 1.2)); lie.s = pose({ s1: [-.13 * p, 0, 0], s2: [-.13 * p, 0, 0], s3: [-.13 * p, 0, 0], nk: [-.42, -.1, 0], hd: [-.34, -.12, 0], lf: [.26, .1 + .1 * p, .02], rf: [-.26, .12, .02], lt: [.4, -.6, .66], rt: [-.4, -.6, .66], lu: [0, -.66, -.7], ru: [0, -.66, -.7], lk: [.7, 0, 1], rk: [-.7, 0, 1], lh: [.2, 1.93, .1], rh: [-.3, 1.6, .1], le: [1, .5, -.3], re: [-1, -.2, -.3], cl: .45 - .3 * p, lc: .62, rc: .3 });
        const go: Shape = { p: S(FA - .05, 1.5 + 1.95 * smooth(e / .5), .75 - .55 * smooth(e / .45)), u: Y.clone().lerp(this.d, smooth(e / .45)).normalize(), f: o.clone().lerp(this.n.clone().negate(), smooth(e / .45)).normalize(), s: lie.s }, sh = blend(go, lie, over(e, .4, .6)), g = U >= 0 ? grip2.clone().lerp(shoulder(sh, 1).lerp(shoulder(ps, 1), .5), over(U, .05, .55)) : grip2, A = shoulder(ps, 1), B = shoulder(sh, 1), hw = hold2 * let1; const r: Record<string, Reach> = { rh: { at: S(FA + .34, LIP - .28, .035), d: this.d, n: this.n.clone().negate(), g: 'splay', w: over(e, .5, .7) * (U >= 0 ? 0 : 1) } }; if (hw > 0) { r.lh = clasp(g, A, B, 1, hw); const h = clasp(g, A, B, -1, hw); put(q.p, sh, r, Math.min(over(e, 0, .15), out1)); this.regrip(c.prof, ps, { ...rp, lh: h }); return; } put(q.p, sh, r, Math.min(over(e, 0, .15), out1));
      } else if (i === 1 && h0 && h0.at >= 0) holdAnkle(q.p, h0.p, FA, 1, 5, Math.min(over(e, 0, .5), out1)); else { const w = Math.min(over(e, 0, .5), out1), who = i % 2 ? h0?.p ?? c.kai : c.priya, a = i % 2 ? FA : KA, row = i === 1 ? 1 : i >> 1, b = who.bones.spine_02.getWorldPosition(new V()), oo = Math.max(.1, 1.25 - row * .62); put(q.p, { p: S(a + (i % 2 ? .1 : -.1), oo, .62), u: Y.clone().addScaledVector(o, -.25 - .15 * p + tr(i)), f: o.clone(), s: pose({ s1: [.2, 0, 0], lf: [.2, .36, .34], rf: [-.18, .34, -.2], lk: [.4, .3, 1], rk: [-.4, .3, 1], lc: .7, rc: .7 }) }, { lh: { at: b.clone().addScaledVector(f, -.14).addScaledVector(o, -.24), d: o, n: Y.clone().negate(), c: .7, w: .9 }, rh: { at: b.clone().addScaledVector(f, .14).addScaledVector(o, -.24), d: o, n: Y.clone().negate(), c: .7, w: .9 } }, w); }
    });
  }
  /** The professor again, now that his second hand is held as well. */
  private regrip(p: Person, s: Shape, r: Record<string, Reach>) { put(p, { p: s.p.clone(), u: s.u.clone(), f: s.f.clone(), s: { ...s.s, lh: { ...s.s.lh }, rh: { ...s.s.rh } } }, r); }

  /** The camera for this moment: [where, at what, field of view]. */
  view(t: number, U: number): [THREE.Vector3, THREE.Vector3, number] {
    const T = act(t), A = (a: number, o: number, y: number) => this.at(a, o, y), k = (a: number, b: number) => ease(part(T, a, b));
    if (U >= 0) {
      if (U < 2.5) { const e = ease(part(U, 0, 2.5)); return [A(3.4 - e * .5, 5.5 - e * .9, -1.5 + e * 1.0), A(PA - .1, 3.9 - e * 1.7, -1.75 + e * .95), 44]; }
      if (U < 7) return [A(.7 + (U - 2.5) * .05, 3.75, .42), A(.72, .95, .42), 38]; if (U < 9.8) return [A(.6, 3.7, .72), A(.68, .9, .95), 40]; return [A(1.35, 3.1, 1.32), A(.66, .85, 1.22), 38];
    }
    if (T < 1.7) return [A(3.7 - T * .2, 2.6, .62), A(-.6 + T * .75, .8, 1.0), 42];
    if (T < 2.95) { const p = this.cross(T, 'prof'); return [p.clone().addScaledVector(this.K.f, 1.5).addScaledVector(this.K.o, 1.0).setY(p.y - .12), p.clone().addScaledVector(this.K.f, .15).setY(p.y + .22), 34]; }
    if (T < 4.12) { const e = k(2.95, 4.12); return [A(4.1 - e * .7, 5.6 + e * .4, -.15 - e * 1.15), A(PA - .25, 1.5 + e * 1.4, .5 - e * 1.65), 42]; }
    if (T < 5.0) { const e = k(4.12, 5); return [A(-2.1 + e * .5, 4.5 + e * .8, -.75 - e * 1.1), A(.5 + e * .2, 2.4 + e * 1.4, -.55 - e * 1.4), 50]; }
    if (T < 5.75) { const e = k(5, 5.75); return [A(2.45 - e * .5, 5.75 - e * .3, -2.35), A(PA - .15, 4.12, -2.22), 40 - 9 * e]; }
    const q = t - 6.9; if (q < 1.6) return [A(PA + .15, 3.35, .25), A(PA - .1, 4.55, -3.2), 58]; // over Kai's shoulder, down past the professor
    const s = Math.sin(t * .23) * .5; return [A(3.1 + s, 6.7, -2.05 + Math.sin(t * .31) * .25), A(PA - .1, 4.0, -2.3 + this.pl * .25), 46 - this.pl * 5];
  }
  /** When a hand can first take hold, in seconds. */ static reach = REACH_MS / 1000;
}
