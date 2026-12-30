/** The joke vehicles: a motorized couch, a hot dog car and a swan boat on wheels. Built in code to the same shape as the baked car models (one mesh, one picture, rolling and steering wheels), so they drive, park and show up for other players like any car.
 * The driver sits outside: SEAT is where the seat's top is, in metres from the middle of the ground under the vehicle. */
import { still } from '../core/shed';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bakedMat, type Baked } from '../core/assets';
import { blob } from '../npc/blob';

export const JOKES = ['couch', 'hotdog', 'swan'] as const;
export const SEAT: Record<string, [number, number, number]> = { couch: [-.58, .66, .02], hotdog: [0, 1.36, -.18], swan: [0, .74, -.42], uwfm: [0, -.02, -.29] };
type V = [number, number, number];
const CELL = 256, COLS = 4, NAMES = ['velvet', 'wood', 'tyre', 'steel', 'bun', 'sausage', 'mustard', 'feather', 'orange', 'black', 'gold', 'red', 'glass', 'leather', 'shade', 'plate'] as const;
type Stuff = typeof NAMES[number];
/** roughness, metalness */
const FEEL: Record<Stuff, [number, number]> = { velvet: [.9, 0], wood: [.55, 0], tyre: [.9, 0], steel: [.28, .9], bun: [.75, 0], sausage: [.38, 0], mustard: [.35, 0], feather: [.85, 0], orange: [.5, 0], black: [.4, 0], gold: [.8, 0], red: [.3, .1], glass: [.08, .2], leather: [.5, 0], shade: [.7, 0], plate: [.5, 0] };
let atlas: THREE.CanvasTexture | undefined;
function picture() {
  if (atlas) return atlas; const c = document.createElement('canvas'); c.width = c.height = CELL * COLS; const x = c.getContext('2d')!; let q = 11; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
  NAMES.forEach((n, i) => {
    x.save(); x.translate(i % COLS * CELL, Math.floor(i / COLS) * CELL); x.beginPath(); x.rect(0, 0, CELL, CELL); x.clip(); const S = CELL, fill = (a: string) => { x.fillStyle = a; x.fillRect(0, 0, S, S); }, specks = (k: number, cs: string[], w: number, h: number, o = .5) => { x.globalAlpha = o; for (let j = 0; j < k; j++) { x.fillStyle = cs[j % cs.length]; x.save(); x.translate(r() * S, r() * S); x.rotate(h > w ? (r() - .5) * .5 : r() * 3); x.fillRect(0, 0, w * (.5 + r()), h * (.5 + r())); x.restore(); } x.globalAlpha = 1; };
    if (n === 'velvet') { fill('#54348f'); for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) { const X = (a + (b % 2) / 2) * 44 + 10, Y = b * 44 + 18; x.fillStyle = '#64429f'; x.beginPath(); x.ellipse(X, Y, 8, 15, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(X, Y, 15, 5, 0, 0, 7); x.fill(); x.fillStyle = '#d8b54a'; x.beginPath(); x.arc(X, Y, 3, 0, 7); x.fill(); } specks(900, ['#3f2572', '#7a58b5'], 2, 6, .25); }
    else if (n === 'wood') { fill('#6f4526'); for (let j = 0; j < 46; j++) { x.strokeStyle = j % 2 ? '#5a351b' : '#85583a'; x.globalAlpha = .5; x.lineWidth = 1 + r() * 2; x.beginPath(); const y = r() * S; x.moveTo(0, y); x.bezierCurveTo(S / 3, y + r() * 12 - 6, S * .66, y + r() * 12 - 6, S, y); x.stroke(); } x.globalAlpha = 1; }
    else if (n === 'tyre') { fill('#1c1c1e'); for (let j = 0; j < 32; j++) { x.fillStyle = '#2b2b2e'; x.fillRect(j * 8, 0, 4, S); } }
    else if (n === 'steel') { const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#e3e6ea'); g.addColorStop(.5, '#b4bac1'); g.addColorStop(1, '#d4d8dd'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
    else if (n === 'bun') { const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#c9863c'); g.addColorStop(.45, '#dda25a'); g.addColorStop(.75, '#f0cf97'); g.addColorStop(1, '#f6e3bd'); x.fillStyle = g; x.fillRect(0, 0, S, S); specks(700, ['#b06f2c', '#f3d8a4'], 4, 3, .22); x.fillStyle = '#f7ecd0'; for (let j = 0; j < 60; j++) { x.save(); x.translate(r() * S, r() * S * .45); x.rotate(r() * 3); x.beginPath(); x.ellipse(0, 0, 4.5, 2.4, 0, 0, 7); x.fill(); x.restore(); } }
    else if (n === 'sausage') { fill('#b0432a'); specks(600, ['#8f2f1c', '#cf6a45'], 6, 3, .22); x.strokeStyle = '#6d2012'; x.lineWidth = 5; x.globalAlpha = .75; for (let j = 0; j < 7; j++) { x.beginPath(); x.moveTo(60, 20 + j * 36); x.lineTo(196, 34 + j * 36); x.stroke(); } x.globalAlpha = 1; }
    else if (n === 'feather') { fill('#f6f4ee'); for (let b = 0; b < 13; b++) for (let a = 0; a < 11; a++) { const X = (a + (b % 2) / 2) * 25, Y = b * 21; x.fillStyle = b % 2 ? '#efece4' : '#faf9f5'; x.strokeStyle = '#d8d3c7'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(X, Y, 15, 19, 0, 0, Math.PI); x.fill(); x.stroke(); } }
    else if (n === 'plate') { fill('#f2f4f7'); x.fillStyle = '#4b2e83'; x.fillRect(0, 64, S, 8); x.fillRect(0, 184, S, 8); x.font = "800 84px 'Bricolage Grotesque Variable',system-ui"; x.textAlign = 'center'; x.fillText('HONK', S / 2, 158, 240); }
    else { fill(({ mustard: '#f0bd1c', orange: '#ee8a22', black: '#18161a', gold: '#e3b93a', red: '#c22a22', glass: '#20303d', leather: '#8d3a22', shade: '#f4e2b4' } as Record<string, string>)[n] ?? '#888'); if (n === 'gold' || n === 'leather') specks(700, ['#00000030', '#ffffff30'], 2, 5, .5); }
    x.restore();
  });
  atlas = still(new THREE.CanvasTexture(c)); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4; return atlas;
}
/** Gathers parts into one mesh. axle: 0 still, 1 front wheel, 2 rear wheel. */
class Kit {
  l: THREE.BufferGeometry[] = [];
  add(g0: THREE.BufferGeometry, s: Stuff, p: V = [0, 0, 0], r: V = [0, 0, 0], k: V = [1, 1, 1], axle = 0) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); g.computeBoundingBox(); const B = g.boundingBox!, z = B.getSize(new THREE.Vector3()), P = g.attributes.position, N = g.attributes.normal, n = P.count, uv = new Float32Array(n * 2), aB = new Float32Array(n * 4), i = NAMES.indexOf(s), [ro, me] = FEEL[s], u0 = i % COLS, v0 = COLS - 1 - Math.floor(i / COLS), lim = (t: number) => .02 + Math.min(1, Math.max(0, t)) * .96;
    for (let t = 0; t < n; t += 3) { let ax = 0, ay = 0, az = 0; for (let j = 0; j < 3; j++) { ax += N.getX(t + j); ay += N.getY(t + j); az += N.getZ(t + j); } ax = Math.abs(ax); ay = Math.abs(ay); az = Math.abs(az); for (let j = t; j < t + 3; j++) { const X = (P.getX(j) - B.min.x) / (z.x || 1), Y = (P.getY(j) - B.min.y) / (z.y || 1), Z = (P.getZ(j) - B.min.z) / (z.z || 1), U = ax > ay && ax > az ? Z : X, top = ay > ax && ay >= az, W = !top ? Y : s === 'bun' ? .58 + X * .4 : Z; uv[j * 2] = (u0 + lim(U)) / COLS; uv[j * 2 + 1] = (v0 + lim(W)) / COLS; } }
    for (let j = 0; j < n; j++) aB.set([s === 'shade' ? 0 : 1, ro, me, axle === 1 ? .35 : axle === 2 ? .7 : 0], j * 4); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aB', new THREE.BufferAttribute(aB, 4)); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...k))); this.l.push(g); return this;
  }
  box(w: number, h: number, d: number, s: Stuff, p: V, r?: V, round = .04) { return this.add(new RoundedBoxGeometry(w, h, d, 4, Math.min(round, w / 2.1, h / 2.1, d / 2.1)), s, p, r); }
  cyl(a: number, b: number, h: number, s: Stuff, p: V, r?: V, n = 20) { return this.add(new THREE.CylinderGeometry(b, a, h, n), s, p, r); }
  tube(pts: V[], r: number, s: Stuff, n = 40) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), n, r, 10), s); }
  wheels(x: number, zf: number, zr: number, r: number, w: number, hub: Stuff = 'steel') {
    for (const [z, a] of [[zf, 1], [zr, 2]] as const) for (const s of [-1, 1]) {
      const e: V = [0, 0, Math.PI / 2], t = new THREE.TorusGeometry(r - w * .5, w * .5, 12, 28).rotateY(Math.PI / 2); this.add(t, 'tyre', [s * x, r, z], undefined, [1, 1, 1], a); this.add(new THREE.CylinderGeometry(r - w * .7, r - w * .7, w * .55, 24), hub, [s * x, r, z], e, undefined, a);
      for (let i = 0; i < 5; i++) { const q = i / 5 * Math.PI * 2; this.add(new THREE.CylinderGeometry(w * .16, w * .16, w * .72, 8), 'black', [s * x, r + Math.cos(q) * r * .42, z + Math.sin(q) * r * .42], e, undefined, a); } this.add(new THREE.SphereGeometry(w * .3, 12, 8), hub, [s * (x + w * .2), r, z], undefined, [.6, 1, 1], a);
    } return this;
  }
  /** Steering wheel on a column, facing the driver. */
  wheel(x: number, y: number, z: number, r = .15) { return this.add(new THREE.TorusGeometry(r, .016, 10, 28), 'black', [x, y, z], [.95, 0, 0]).cyl(.024, .018, .42, 'steel', [x, y - .17, z + .12], [-.62, 0, 0]).add(new THREE.CylinderGeometry(.035, .035, .03, 14), 'gold', [x, y + .008, z - .006], [-.62, 0, 0]).box(r * 1.9, .018, .03, 'steel', [x, y, z], [-.62, 0, 0], .006); }
  bake(name: string, zf: number, zr: number, r: number): Baked { const g = mergeGeometries(this.l)!; g.computeBoundingBox(); g.computeBoundingSphere(); const size = g.boundingBox!.getSize(new THREE.Vector3()), map = picture(), ax = [zf, zr, r, 0, 0]; return { name, g, lod: g, map, ax, size, m: bakedMat(map, ax, size.z / 2, false), roll: bakedMat(map, ax, size.z / 2, true, size.x) }; }
}
function couch() {
  const k = new Kit(); k.box(2.05, .2, .92, 'velvet', [0, .4, 0], undefined, .05).box(1.9, .07, .86, 'wood', [0, .28, 0], undefined, .02); for (const x of [-.6, 0, .6]) { k.box(.6, .17, .72, 'velvet', [x, .575, .08], undefined, .065); k.box(.59, .46, .2, 'velvet', [x, .86, -.25], [-.16, 0, 0], .085); } k.box(2.02, .62, .18, 'velvet', [0, .76, -.4], [-.1, 0, 0], .08).cyl(.07, .07, 1.98, 'velvet', [0, 1.07, -.45], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) { k.box(.2, .44, .9, 'velvet', [s * .99, .57, .02], undefined, .06).cyl(.125, .125, .92, 'velvet', [s * 1.0, .79, .02], [Math.PI / 2, 0, 0]).cyl(.1, .1, .02, 'gold', [s * 1.0, .79, .488], [Math.PI / 2, 0, 0]).cyl(.03, .03, .03, 'wood', [s * 1.0, .79, .495], [Math.PI / 2, 0, 0]); } k.box(.4, .37, .13, 'gold', [.62, .83, -.06], [-.35, .25, .12], .06).box(.38, .35, .12, 'red', [.3, .81, -.07], [-.3, -.15, -.2], .055);
  // a floor lamp for a headlight, a side table for a dashboard and an engine on the back
  k.cyl(.015, .015, .85, 'gold', [1.0, 1.28, .32]).add(new THREE.CylinderGeometry(.09, .19, .24, 24, 1, true), 'shade', [1.0, 1.72, .32]).add(new THREE.SphereGeometry(.05, 12, 10), 'shade', [1.0, 1.64, .32]).cyl(.185, .085, .23, 'shade', [1.0, 1.721, .32]); k.box(.5, .04, .24, 'wood', [-.58, .62, .62], [.1, 0, 0], .012).cyl(.02, .02, .34, 'wood', [-.78, .45, .6]).cyl(.02, .02, .34, 'wood', [-.38, .45, .6]).wheel(-.58, .93, .47);
  k.box(.62, .3, .3, 'steel', [0, .5, -.68], undefined, .03).box(.5, .09, .24, 'red', [0, .69, -.68], undefined, .03); for (let i = 0; i < 6; i++) k.box(.64, .016, .32, 'black', [0, .38 + i * .045, -.68], undefined, .004); for (const s of [-1, 1]) k.tube([[s * .2, .55, -.8], [s * .3, .5, -.95], [s * .42, .62, -.98], [s * .46, 1.0, -1.0], [s * .48, 1.18, -1.08]], .035, 'steel', 24); k.box(.3, .15, .012, 'plate', [0, .31, -.87], [0, Math.PI, 0], .004); for (const z of [-.42, .42]) k.cyl(.03, .03, 1.8, 'steel', [0, .22, z], [0, 0, Math.PI / 2]);
  return k.wheels(.9, .42, -.42, .22, .16).bake('couch', .42, -.42, .22);
}
function hotdog() {
  const k = new Kit(), cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 12, 28).rotateX(Math.PI / 2); k.box(1.3, .16, 3.3, 'black', [0, .42, 0], undefined, .06); for (const s of [-1, 1]) k.add(cap(.5, 2.5), 'bun', [s * .4, .85, 0], [0, 0, s * -.28], [.86, 1.06, 1]); k.add(cap(.4, 3.35), 'bun', [0, .72, 0], undefined, [1.2, .7, .82]);
  const saus: V[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; saus.push([0, 1.12 + t * t * .16, t * 1.95]); } k.tube(saus, .33, 'sausage', 48); for (const s of [-1, 1]) { k.add(new THREE.SphereGeometry(.33, 24, 16), 'sausage', [0, 1.28, s * 1.95], undefined, [1, 1, .9]); k.add(new THREE.ConeGeometry(.06, .1, 12), 'sausage', [0, 1.31, s * 2.27], [s * Math.PI / 2, 0, 0]); }
  const mus = (z0: number, z1: number) => { const p: V[] = []; for (let i = 0; i <= 22; i++) { const t = i / 22, z = z0 + (z1 - z0) * t, x = Math.sin(t * Math.PI * (z1 - z0) * 2.6) * .19, q = z / 1.95; p.push([x, 1.12 + q * q * .16 + Math.sqrt(.33 * .33 - x * x) + .012, z]); } k.tube(p, .045, 'mustard', 110); }; mus(.62, 1.95); mus(-1.95, -.62);
  // the cockpit: a padded cut in the sausage with a windscreen and a seat back
  k.box(.62, .16, .9, 'leather', [0, 1.3, -.12], undefined, .06).box(.56, .5, .12, 'leather', [0, 1.6, -.56], [-.18, 0, 0], .055); k.add(new THREE.CylinderGeometry(.42, .46, .22, 24, 1, false, -.95, 1.9), 'glass', [0, 1.5, .44], [-.28, 0, 0], [1, 1, .55]).wheel(0, 1.63, .3, .13);
  for (const s of [-1, 1]) {
    k.cyl(.13, .15, .16, 'steel', [s * .52, .78, 1.62], [Math.PI / 2, 0, 0]).add(new THREE.SphereGeometry(.12, 18, 12), 'shade', [s * .52, .78, 1.69], undefined, [1, 1, .4]).add(new THREE.SphereGeometry(.07, 14, 10), 'red', [s * .55, .8, -1.66], undefined, [1, 1, .5]); k.box(.2, .1, 1.0, 'mustard', [s * .83, .74, 1.12], undefined, .05).box(.2, .1, 1.0, 'mustard', [s * .83, .74, -1.12], undefined, .05);
    k.add(new THREE.CapsuleGeometry(.055, 1.15, 6, 14).rotateZ(Math.PI / 2), 'steel', [0, .5, s * 1.85]);
  } k.box(.34, .17, .012, 'plate', [0, .64, -1.79], [0, Math.PI, 0], .004).box(.34, .17, .012, 'plate', [0, .64, 1.79], undefined, .004);
  return k.wheels(.83, 1.12, -1.12, .36, .2).bake('hotdog', 1.12, -1.12, .36);
}
function swan() {
  const k = new Kit(), bn = [{ n: 'b', p: [0, 0, 0] as const }], P = (a: V, b: V, r: number, r2 = r, f: V = [1, 1, 1], m = .1) => ({ a, b, r, r2, bone: 'b', c: '#fff', f, k: m }), S = (l: ReturnType<typeof P>[], cell: number) => blob(l, bn, cell).g;
  const hull = [P([0, .62, -.75], [0, .62, .85], .5, .48, [1.18, .72, 1], .2), P([0, .72, -1.1], [0, 1.02, -1.6], .34, .07, [1.15, .7, 1], .2), P([0, .72, .95], [0, .95, 1.2], .4, .3, [1, .95, 1], .2)], neck: V[] = [[0, .95, 1.18], [0, 1.42, 1.5], [0, 1.86, 1.36], [0, 2.22, 1.24], [0, 2.5, 1.42], [0, 2.47, 1.66]], R = [.27, .18, .145, .14, .155, .13]; for (let i = 0; i < 5; i++) hull.push(P(neck[i], neck[i + 1], R[i], R[i + 1], [1, 1, 1], .07));
  k.add(S(hull, .055), 'feather'); for (const s of [1, -1]) { for (let i = 0; i < 4; i++) k.add(S([P([s * .56, .86 + i * .1, .62 - i * .16], [s * (.7 - i * .02), .98 + i * .15, -.75 - i * .13], .19 - i * .02, .1, [.42, 1.15, 1], .04)], .035), 'feather'); k.add(new THREE.SphereGeometry(.028, 14, 10), 'black', [s * .118, 2.53, 1.56]); }
  k.add(S([P([0, 2.44, 1.75], [0, 2.36, 2.08], .085, .05, [1.05, .72, 1], .03)], .02), 'orange').add(S([P([0, 2.5, 1.72], [0, 2.55, 1.78], .06, .05, [1, 1, 1], .03), P([.06, 2.5, 1.62], [.11, 2.525, 1.57], .03, .02, [1, 1, 1], .03), P([-.06, 2.5, 1.62], [-.11, 2.525, 1.57], .03, .02, [1, 1, 1], .03)], .018), 'black');
  // the passenger well: bench, a little captain's wheel, gold trim, and a tail flag
  k.box(.96, .1, .48, 'leather', [0, .69, -.46], undefined, .04).box(.96, .46, .12, 'leather', [0, .95, -.74], [-.2, 0, 0], .055).add(new THREE.TorusGeometry(.5, .035, 10, 40), 'gold', [0, .965, .02], [Math.PI / 2, 0, 0], [1.16, 1.68, 1]).wheel(0, 1.03, .06, .16); k.cyl(.012, .012, .8, 'steel', [0, 1.4, -1.45]).box(.015, .22, .36, 'velvet', [0, 1.68, -1.64], undefined, .005); k.box(.3, .15, .012, 'plate', [0, .5, -1.36], [-.35, Math.PI, 0], .004); for (const z of [.72, -.72]) k.cyl(.035, .035, 1.2, 'steel', [0, .3, z], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) for (const z of [.72, -.72]) k.add(new THREE.SphereGeometry(.37, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'gold', [s * .68, .33, z], undefined, [.42, .95, 1]);
  return k.wheels(.68, .72, -.72, .3, .17, 'gold').bake('swan', .72, -.72, .3);
}
const MAKE = { couch, hotdog, swan };
export const makeJoke = (n: typeof JOKES[number]): Baked => MAKE[n]();
