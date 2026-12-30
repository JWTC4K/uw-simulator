/** The Costco Club flying warehouse's own models, all built here: the rock it flies on, its turbofans, and the hot dogs, carts and roof units. */
import { still } from '../core/shed';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, kitMat } from '../world/kit';

const V2 = THREE.Vector2, TAU = Math.PI * 2;
export type Part = { g: THREE.BufferGeometry; m: THREE.Material };

// ---------------- noise
const hh = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), L = (a: number, b: number, t: number) => a + (b - a) * t;
  return L(L(L(hh(i, j, k), hh(i + 1, j, k), u), L(hh(i, j + 1, k), hh(i + 1, j + 1, k), u), v), L(L(hh(i, j, k + 1), hh(i + 1, j, k + 1), u), L(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), u), v), w);
}
const fbm = (x: number, y: number, z: number, o = 4) => { let a = 0, s = .5, f = 1; for (let i = 0; i < o; i++) { a += (vnoise(x * f, y * f, z * f) - .5) * s; s *= .5; f *= 2.03; } return a; };

/** Shrinks the canvas font until the text fits maxW pixels, then draws it: no sign in the mission is ever cut off. */
export function fitText(x: CanvasRenderingContext2D, t: string, px: number, py: number, maxW: number, stroke = false) { let n = +(x.font.match(/(\d+)px/)?.[1] ?? 16); while (x.measureText(t).width > maxW && n > 6) { n -= 2; x.font = x.font.replace(/\d+px/, n + 'px'); } if (stroke) x.strokeText(t, px, py); x.fillText(t, px, py); }
const canvas = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = still(new THREE.CanvasTexture(c)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const lathe = (pr: [number, number][], n: number) => new THREE.LatheGeometry(pr.map(q => new V2(...q)), n);
/** Kit-style attributes (colour and aK) for a geometry built outside a Kit, so it can be drawn with the kit or triplanar materials. */
function paintGeo(g: THREE.BufferGeometry, col: (x: number, y: number, z: number, ny: number) => [number, number, number], rough = .95) {
  const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3), k = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { c.set(col(P.getX(i), P.getY(i), P.getZ(i), N.getY(i)), i * 3); k.set([rough, 0, 0], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 3)); return g;
}

// ---------------- the island
/** How far below the lawn the rock reaches at a share r (0 middle, 1 rim) of the way out, before the noise. A rounded belly that runs out into a long hanging point. */
export const belly = (r: number, deep: number) => { const q = Math.min(1, Math.max(0, r)); return 3 + (deep - 3) * Math.pow(1 - Math.pow(q, 1.8), 1.6); };
/**
 * The rock: a lathe from the rim down to the point, its surface pushed out and in by layered noise and by ledges of strata, coloured in bands of sandstone and dark rock;
 * a soil layer and a lawn with a ragged edge on top; roots hanging off the rim; loose chunks floating under it. rx, rz: half-widths of the lawn.
 */
export function island(rx: number, rz: number, deep: number) {
  const rings = 46, seg = 120, pr: [number, number][] = []; pr.push([0, -1.2]);
  for (let i = 0; i <= rings; i++) { const r = 1.04 - i / rings * 1.04; pr.push([Math.max(.002, r), -belly(r, deep) - (i === 0 ? 0 : 0)]); }
  pr.reverse(); // point first, so the faces look outward
  const g = lathe(pr, seg).toNonIndexed(), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), d = -y / deep;
    // strata: ledges every few metres that wander, and big lumps and gullies
    const led = Math.pow(Math.abs(Math.sin((y + fbm(Math.cos(a) * 2, y * .02, Math.sin(a) * 2) * 9) * .55)), 7) * .06, lump = fbm(Math.cos(a) * 2.3, y * .05, Math.sin(a) * 2.3, 5) * .55, gully = Math.pow(Math.abs(Math.sin(a * 7 + fbm(x, y * .03, z) * 4)), 10) * -.09;
    const k = r < .02 ? 1 : 1 + (lump + led + gully) * Math.min(1, .25 + d * 2.2), sx = r * k * rx, sz = r * k * rz;
    P.setXYZ(i, r > 1e-4 ? Math.cos(a) * sx : 0, y + fbm(x * 3, y * .1, z * 3) * 3 * Math.min(1, d * 3), r > 1e-4 ? Math.sin(a) * sz : 0);
  }
  g.computeVertexNormals();
  paintGeo(g, (x, y, z) => { const b = fbm(x * .02, y * .09, z * .02, 3), band = Math.sin(y * .55 + b * 6) * .5 + .5, dark = Math.min(1, -y / deep * 1.2); const sand = [.86, .72, .55], rust = [.66, .45, .33], slate = [.42, .38, .36]; const m = (p: number[], q: number[], t: number) => p.map((v, j) => v + (q[j] - v) * t); const c = m(m(sand, rust, band), slate, dark * .7 + b); return c.map(v => v * (.85 + hh(Math.round(x), Math.round(y), Math.round(z)) * .15)) as [number, number, number]; });
  // soil under the lawn, with a crumbly edge, and the lawn itself, whose edge is ragged
  const ring = (rad: number, y0: number, y1: number, rough: number) => { const out: [number, number][] = [[0, y1], [rad, y1], [rad * 1.01, (y0 + y1) / 2], [rad * .985, y0], [0, y0]]; const q = lathe(out.reverse() as [number, number][], seg).toNonIndexed(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), w = 1 + fbm(Math.cos(a) * 3, p.getY(i) * .2, Math.sin(a) * 3) * rough * (r > rad * .9 ? 1 : 0); p.setXYZ(i, x * rx * w, p.getY(i), z * rz * w); } q.computeVertexNormals(); return q; };
  const soil = paintGeo(ring(1.035, -3.2, -.35, .22), (x, y, z) => { const b = fbm(x * .05, y * .4, z * .05); return [.36 + b * .2, .26 + b * .14, .19 + b * .1]; });
  const lawn = paintGeo(ring(1.03, -.4, 0, .3), (x, y, z, ny) => { const b = fbm(x * .03, 0, z * .03); return ny > .5 ? [.5 + b * .3, .68 + b * .25, .36 + b * .15] : [.33, .42, .22]; }, .98);
  // roots hanging off the rim and out of the rock face
  const rk = new Kit(); const roots: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 70; i++) { const a = hh(i, 1, 2) * TAU, rr = .93 + hh(i, 3, 1) * .1, x0 = Math.cos(a) * rx * rr, z0 = Math.sin(a) * rz * rr, y0 = -2.5 - hh(i, 5, 5) * 8, len = 5 + hh(i, 7, 3) * 14, pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push(new THREE.Vector3(x0 * (1 + t * .03) + Math.sin(t * 5 + i) * 1.2, y0 - len * t, z0 * (1 + t * .03) + Math.cos(t * 4 + i) * 1.2)); }
    roots.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .28 * (1 - .4 * hh(i, 2, 2)), 5, false)); }
  for (const q of roots) { const t = q.toNonIndexed(); rk.parts.push(paintGeo(t, () => [.3, .21, .14], .9)); }
  // loose chunks floating under the rock
  const chunks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) { const a = hh(i, 9, 1) * TAU, r = .35 + hh(i, 4, 8) * .6, s = 3 + hh(i, 6, 2) * 7, q = new THREE.IcosahedronGeometry(s, 3), p = q.attributes.position;
    for (let j = 0; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j), k = 1 + fbm(x / s * 1.7 + i, y / s * 1.7, z / s * 1.7, 4) * .9; p.setXYZ(j, x * k, y * k * (y > 0 ? .55 : 1.25), z * k); }
    q.translate(Math.cos(a) * rx * r, -belly(r, deep) - 8 - hh(i, 1, 9) * 16, Math.sin(a) * rz * r); q.computeVertexNormals(); chunks.push(paintGeo(q.toNonIndexed(), (x, y, z) => { const b = fbm(x * .1, y * .2, z * .1); return [.62 + b * .3, .47 + b * .2, .36 + b * .15]; })); }
  void chunks; return { rock: g, soil, lawn, roots: rk.geo() };
}

// ---------------- turbofans
const NAC: [number, number][] = [[1.28, -6.55], [1.46, -4.6], [1.53, -2.2], [1.55, -.7], [1.5, -.15], [1.56, .08], [1.68, .17], [1.8, .1], [1.88, -.25], [1.94, -1.2], [1.96, -2.8], [1.92, -4.4], [1.8, -5.8], [1.6, -6.5], [1.42, -6.75], [1.28, -6.55]];
/** The cowl: white, with panel seams, rows of fasteners, the club's band and lettering, wear streaks and soot at the exhaust. u runs round, v runs along NAC (inside first, then the lip, then outside). */
function cowlTex() {
  return canvas(2048, 1024, x => {
    x.fillStyle = '#e9ebee'; x.fillRect(0, 0, 2048, 1024);
    const V = (i: number) => i / (NAC.length - 1) * 1024; // NAC point i to canvas y
    x.fillStyle = '#3a3f45'; x.fillRect(0, 0, 2048, V(4)); // inside of the intake: dark acoustic lining
    for (let j = 0; j < 40; j++) { x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, j * V(4) / 40, 2048, 2); }
    x.fillStyle = '#c9ccd0'; x.fillRect(0, V(4), 2048, V(7) - V(4)); // polished lip
    // outside panels: seams, fasteners
    x.strokeStyle = 'rgba(40,45,50,.55)'; x.lineWidth = 3; for (const i of [8, 9.6, 11, 12.4]) { x.beginPath(); x.moveTo(0, V(i)); x.lineTo(2048, V(i)); x.stroke(); }
    for (let k = 0; k < 8; k++) { const u = k / 8 * 2048; x.beginPath(); x.moveTo(u, V(7.6)); x.lineTo(u, V(13.4)); x.stroke(); x.fillStyle = 'rgba(60,64,70,.7)'; for (let j = 0; j < 40; j++) { x.beginPath(); x.arc(u + 9, V(7.8) + j * (V(13.2) - V(7.8)) / 40, 2.4, 0, 7); x.fill(); } }
    // the club's band: red with a blue pinstripe, lettering twice round
    x.fillStyle = '#c8102e'; x.fillRect(0, V(9.7), 2048, V(10.9) - V(9.7)); x.fillStyle = '#1f5fbf'; x.fillRect(0, V(10.9), 2048, 12);
    x.fillStyle = '#ffffff'; x.font = '900 70px system-ui'; x.textBaseline = 'middle'; x.textAlign = 'center'; for (const u of [512, 1536]) fitText(x, 'COSTCO CLUB · UW', u, (V(9.7) + V(10.9)) / 2, 900);
    x.fillStyle = '#c8102e'; x.font = '800 34px system-ui'; for (const u of [180, 1200]) fitText(x, 'NO STEP', u, V(8.5), 300); x.fillStyle = '#222'; for (const u of [880, 1880]) fitText(x, `CC-${u % 7}0${u % 9}`, u, V(12), 300);
    // wear: streaks running aft, and soot round the exhaust
    for (let i = 0; i < 700; i++) { const u = Math.random() * 2048, v = V(7) + Math.random() * (V(15) - V(7)), l = 20 + Math.random() * 120; x.strokeStyle = `rgba(${Math.random() < .6 ? '30,26,24' : '255,255,255'},${Math.random() * .07})`; x.lineWidth = 1 + Math.random() * 5; x.beginPath(); x.moveTo(u, v); x.lineTo(u + (Math.random() - .5) * 6, v + l); x.stroke(); }
    const s = x.createLinearGradient(0, V(12.6), 0, 1024); s.addColorStop(0, 'rgba(20,18,16,0)'); s.addColorStop(1, 'rgba(20,18,16,.85)'); x.fillStyle = s; x.fillRect(0, V(12.6), 2048, 1024 - V(12.6));
    const s2 = x.createLinearGradient(0, 0, 0, V(1.2)); s2.addColorStop(0, 'rgba(15,12,10,.9)'); s2.addColorStop(1, 'rgba(15,12,10,0)'); x.fillStyle = s2; x.fillRect(0, 0, 2048, V(1.2));
  });
}
/**
 * Twelve turbofans, nose up, exhaust down, each hung from the rock by a pylon and three struts. at: [x, y of the intake lip, z] in the island's frame.
 * Returns one mesh per material: the cowl, the metal (fan, spinner, stators, core, plug, pylon, struts), and the hot glow inside the nozzles. Each engine is 9.9 m tall to the tip of the plug.
 */
export function turbofans(at: [number, number, number][], toRock: (x: number, z: number) => number, S = 1) {
  const cowl: THREE.BufferGeometry[] = [], metal = new Kit(), hot = new Kit(), dark = { c: '#2d3136', g: .45, m: .8 }, steel = { c: '#9aa1a8', g: .3, m: .9 }, ti = { c: '#b8a48a', g: .35, m: .9 };
  // one engine's metal parts, built once and copied
  const one = new Kit();
  one.lathe([[0, .05], [.18, -.05], [.36, -.32], [.5, -.72], [.52, -.95]], { c: '#dfe2e6', g: .25, m: .7 }, 32); // spinner
  for (let i = 0; i < 22; i++) { // fan blades: twisted, wide at the tip, swept
    const sh = new THREE.Shape([new V2(.5, -.11), new V2(1.48, -.2), new V2(1.5, .2), new V2(.5, .07)]); const b = new THREE.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: false }); b.rotateX(Math.PI / 2); b.rotateZ(0); const pos = b.attributes.position;
    for (let j = 0; j < pos.count; j++) { const r = pos.getX(j), tw = .35 + (r - .5) * .5, y = pos.getY(j), z = pos.getZ(j); pos.setY(j, y * Math.cos(tw) - z * Math.sin(tw)); pos.setZ(j, y * Math.sin(tw) + z * Math.cos(tw)); }
    b.rotateY(i / 22 * TAU); b.translate(0, -.85, 0); one.add(b, { c: '#3d4247', g: .3, m: .9 }); }
  one.lathe([[.55, -1.05], [.55, -1.35]], dark, 32); // fan hub ring
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; one.box(.95, .5, .03, { p: [Math.cos(a) * 1.02, -1.75, Math.sin(a) * 1.02], r: [0, -a, .25], ...dark }); } // stators
  one.lathe([[.6, -1.4], [.92, -2.2], [1.02, -4.5], [1.0, -6.4], [.92, -7.1], [.72, -7.6]], { c: '#c7cbd0', g: .3, m: .85 }, 40); // core cowl
  one.lathe([[.7, -7.55], [.74, -7.7], [.68, -7.75]], ti, 40); // core nozzle lip
  one.lathe([[.5, -7.4], [.46, -8.2], [.3, -9.2], [.08, -9.85], [0, -9.9]], ti, 32); // exhaust plug
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; one.box(.06, 4.6, .5, { p: [Math.cos(a) * 1.25, -4, Math.sin(a) * 1.25], r: [0, -a, 0], ...dark }); } // bypass struts
  one.tor(1.78, .06, { p: [0, -1.4, 0], r: [Math.PI / 2, 0, 0], ...steel }); one.tor(1.9, .05, { p: [0, -4.1, 0], r: [Math.PI / 2, 0, 0], ...steel }); // cowl latches
  const oneG = one.geo(), glow = new Kit(); glow.lathe([[.66, -7.6], [.55, -7.4], [.4, -7.45]], { c: '#ff9a4a', g: .5, e: -6 }, 32); glow.lathe([[1.3, -6.5], [1.2, -6.3], [1.02, -6.35]], { c: '#ff6a2a', g: .5, e: -2.5 }, 40); const glowG = glow.geo();
  const cg = lathe(NAC, 64);
  for (const [x, y, z] of at) {
    const roof = toRock(x, z), m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(S, S, S)), out = Math.atan2(z, x);
    cowl.push(cg.clone().applyMatrix4(m)); metal.parts.push(oneG.clone().applyMatrix4(m)); hot.parts.push(glowG.clone().applyMatrix4(m));
    // the mount, in the engine's own frame: a ring round the intake, a pylon on the outboard side up into the rock, and three struts with red rams
    const mk = new Kit(), up = (dx: number, dz: number) => (toRock(x + dx * S, z + dz * S) - y) / S + 3 / S, top = up(Math.cos(out) * 1.9, Math.sin(out) * 1.9); void roof; mk.tor(1.95, .14, { p: [0, -.6, 0], r: [Math.PI / 2, 0, 0], ...steel });
    const ps = new THREE.Shape([new V2(-.9, 0), new V2(.9, 0), new V2(.5, top + 2.2), new V2(-1.6, top + 2.2), new V2(-1.4, (top + 2.2) * .5)]); const pg = new THREE.ExtrudeGeometry(ps, { depth: .7, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 }); pg.translate(0, 0, -.35); pg.rotateY(-out); pg.translate(Math.cos(out) * 1.9, -2.2, Math.sin(out) * 1.9); mk.add(pg, { c: '#d9dce0', g: .35, m: .6 });
    for (let k = 0; k < 3; k++) { const a = out + (k + .5) / 3 * TAU, p0 = new THREE.Vector3(Math.cos(a) * 1.95, -.6, Math.sin(a) * 1.95), p1 = new THREE.Vector3(Math.cos(a) * 3.2, up(Math.cos(a) * 3.2, Math.sin(a) * 3.2), Math.sin(a) * 3.2); mk.add(new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 1, .16, 8), steel); mk.add(new THREE.TubeGeometry(new THREE.LineCurve3(p0.clone().lerp(p1, .1), p0.clone().lerp(p1, .55)), 1, .24, 8), { c: '#c8102e', g: .4, m: .5 }); }
    metal.parts.push(mk.geo().applyMatrix4(m));
  }
  const cm = new THREE.MeshStandardMaterial({ map: cowlTex(), roughness: .32, metalness: .35, side: THREE.DoubleSide });
  return [{ g: mergeGeometries(cowl)!, m: cm }, { g: metal.geo(), m: kitMat() }, { g: hot.geo(), m: kitMat() }] as Part[];
}

// ---------------- hot dogs, carts, roof units: small things, drawn many times
const checks = () => canvas(256, 256, x => { x.fillStyle = '#fbf8f2'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#d0242b'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 32, j * 32, 32, 32); x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 8; i++) x.fillRect(i * 32 + 10, 0, 6, 256); });
/** A Costco hot dog in its paper boat: split bun with a toasted top, a sausage with grill marks, a zigzag of mustard. About 0.55 m long along x, sitting on y = 0. */
export function hotdog(): Part[] {
  const bun = new Kit(), dog = new Kit(), mus = new Kit(), L = .5;
  // the bun: two rounded halves, a cross-section extruded along the length with rounded ends
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(s * .07, 0, s * .085, .05, s * .075, .09); sh.bezierCurveTo(s * .06, .12, s * .03, .11, s * .02, .08); sh.lineTo(0, .035); const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: true, bevelThickness: .04, bevelSize: .02, bevelSegments: 5, curveSegments: 10 }); g.translate(0, .03, -L / 2); g.rotateY(Math.PI / 2); bun.add(g, { c: '#d79a52', g: .85 }); }
  const sg = new THREE.CapsuleGeometry(.032, L + .02, 6, 14); sg.rotateZ(Math.PI / 2); const sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) - Math.pow(sp.getX(i) / .3, 2) * .012); sg.translate(0, .1, 0); dog.add(sg, { c: '#9b3a24', g: .4 });
  for (let i = 0; i < 5; i++) dog.box(.012, .005, .05, { p: [-.2 + i * .1, .133, 0], r: [0, .5, 0], c: '#4a1c10', g: .8 });
  const zz: THREE.Vector3[] = []; for (let i = 0; i <= 14; i++) zz.push(new THREE.Vector3(-.24 + i * .034, .136 + (i % 2) * .004, (i % 2 ? .022 : -.022))); mus.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zz), 60, .008, 6), { c: '#f3c21a', g: .35 });
  // the paper boat
  const boat = new THREE.Shape([new V2(-.3, -.08), new V2(.3, -.08), new V2(.3, .08), new V2(-.3, .08)]); const bg = new THREE.ExtrudeGeometry(boat, { depth: .05, bevelEnabled: true, bevelThickness: .01, bevelSize: .02, bevelSegments: 2 }); bg.rotateX(-Math.PI / 2); const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getY(i) > .02) { bp.setX(i, bp.getX(i) * 1.06); bp.setZ(i, bp.getZ(i) * 1.3); } bg.computeVertexNormals(); const uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, bp.getX(i) * 4, bp.getZ(i) * 4 + bp.getY(i) * 4);
  const km = kitMat(true);
  return [{ g: bun.geo(), m: km }, { g: dog.geo(), m: km }, { g: mus.geo(), m: km }, { g: bg, m: new THREE.MeshStandardMaterial({ map: checks(), roughness: .9, side: THREE.DoubleSide }) }];
}
/** A warehouse shopping cart: wire basket (a painted wire grid), tube frame, red handle, child seat flap and four castors. About 1 m long along z, on y = 0. */
export function cart(): Part[] {
  const wire = canvas(256, 256, x => { x.clearRect(0, 0, 256, 256); x.strokeStyle = '#d6dadd'; x.lineWidth = 5; for (let i = 0; i <= 256; i += 21) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }, true);
  const bm = new THREE.MeshStandardMaterial({ map: wire, alphaTest: .5, side: THREE.DoubleSide, roughness: .3, metalness: .9 }), basket: THREE.BufferGeometry[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], su: number, sv: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, su, 0, su, sv, 0, 0, su, sv, 0, sv], 2)); g.computeVertexNormals(); basket.push(g); };
  const w0 = .26, w1 = .3, y0 = .42, y1 = .95, zf = .5, zb = -.38, zf0 = .42;
  quad([-w0, y0, zb], [w0, y0, zb], [w0, y0, zf0], [-w0, y0, zf0], 3, 5); for (const s of [-1, 1]) quad([s * w0, y0, zb], [s * w0, y0, zf0], [s * w1, y1, zf], [s * w1, y1, zb - .04], 5, 3);
  quad([-w0, y0, zf0], [w0, y0, zf0], [w1, y1, zf], [-w1, y1, zf], 3, 3); quad([-w0, y0, zb], [w0, y0, zb], [w1, y1, zb - .04], [-w1, y1, zb - .04], 3, 3);
  const k = new Kit(), st = { c: '#c4c9cd', g: .25, m: .9 }, tube = (a: number[], b: number[], r = .014, o = st as { c: string; g: number; m?: number }) => k.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, r, 6), o);
  for (const s of [-1, 1]) { tube([s * w1, y1, zf], [s * w1, y1, zb - .04]); tube([s * .22, .1, .45], [s * .22, .1, -.45], .016); tube([s * .22, .1, -.45], [s * w1, y1, -.45], .016); tube([s * .22, .1, .45], [s * w0, y0, zf0], .016); }
  tube([-w1, y1, zf], [w1, y1, zf]); k.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(-.3, 1.02, -.5), new THREE.Vector3(.3, 1.02, -.5)), 1, .025, 10), { c: '#c8102e', g: .5 });
  for (const s of [-1, 1]) for (const e of [-1, 1]) { k.cyl(.012, .012, .06, { p: [s * .22, .07, e * .43], ...st }, 6); k.lathe([[0, -.035], [.05, -.03], [.055, 0], [.05, .03], [0, .035]], { p: [s * .22, .055, e * .43], r: [0, 0, Math.PI / 2], c: '#2a2c2f', g: .6 }, 14); }
  k.rbox(.5, .015, .18, .006, { p: [0, .9, -.3], r: [-.4, 0, 0], c: '#c8102e', g: .5 });
  return [{ g: mergeGeometries(basket)!, m: bm }, { g: k.geo(), m: kitMat(true) }];
}
/** A rooftop air handler: a panelled cabinet with louvres, two fan grilles on top with their blades, service doors and a gas pipe. About 6 m long along x, on y = 0. */
export function hvac(): Part[] {
  const side = canvas(1024, 256, x => { x.fillStyle = '#bfc2bd'; x.fillRect(0, 0, 1024, 256); x.strokeStyle = 'rgba(40,44,40,.6)'; x.lineWidth = 4; for (const u of [0, 256, 512, 768, 1024]) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u, 256); x.stroke(); }
    for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(30,32,30,.55)'; x.fillRect(560, 40 + i * 15, 190, 7); } x.fillStyle = '#e8c21e'; x.fillRect(80, 60, 60, 52); x.fillStyle = '#222'; x.font = '900 46px system-ui'; x.fillText('⚡', 88, 105); x.fillStyle = 'rgba(70,50,30,.3)'; for (let i = 0; i < 90; i++) x.fillRect(Math.random() * 1024, 200 + Math.random() * 56, 2, 10 + Math.random() * 40); });
  const grill = canvas(256, 256, x => { x.clearRect(0, 0, 256, 256); x.strokeStyle = '#2a2d2f'; x.lineWidth = 4; for (let r = 20; r < 128; r += 13) { x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); x.stroke(); } });
  const body = new THREE.BoxGeometry(6, 2.2, 3.2, 1, 1, 1); body.translate(0, 1.25, 0);
  const k = new Kit(), dk = { c: '#6f7470', g: .5, m: .6 };
  k.box(6.2, .15, 3.4, { p: [0, .08, 0], ...dk }); for (const x of [-1.4, 1.4]) { k.cyl(1.15, 1.15, .25, { p: [x, 2.45, 0], c: '#a9aca8', g: .4, m: .6 }, 32); k.cyl(.18, .18, .2, { p: [x, 2.42, 0], ...dk }, 12); for (let i = 0; i < 5; i++) { const sh = new THREE.Shape([new V2(.15, -.12), new V2(1.05, -.25), new V2(1.05, .25), new V2(.15, .12)]); const b = new THREE.ShapeGeometry(sh); b.rotateX(-Math.PI / 2 + .3); b.rotateY(i / 5 * TAU); b.translate(x, 2.4, 0); k.add(b, { c: '#3a3d3f', g: .4, m: .7 }); } }
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(3, .4, 1), new THREE.Vector3(3.6, .4, 1), new THREE.Vector3(3.7, .15, 1.4), new THREE.Vector3(3.7, .15, 4)]), 16, .06, 8), { c: '#e8c21e', g: .5 });
  const gr: THREE.BufferGeometry[] = []; for (const x of [-1.4, 1.4]) gr.push(new THREE.CircleGeometry(1.12, 40).rotateX(-Math.PI / 2).translate(x, 2.59, 0));
  return [{ g: body, m: new THREE.MeshStandardMaterial({ map: side, roughness: .6, metalness: .4 }) }, { g: k.geo(), m: kitMat(true) }, { g: mergeGeometries(gr)!, m: new THREE.MeshStandardMaterial({ map: grill, alphaTest: .5, roughness: .4, metalness: .7, side: THREE.DoubleSide }) }];
}
