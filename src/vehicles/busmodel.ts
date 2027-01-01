/** The look of a Dawg Metro bus and its stops. A 12 m low-floor city bus: one curved shell for the body, a painted atlas for livery, trim and fabric, and a full interior.
 * The shell is bent from a flat plan, and windows are real openings (alpha cut in the atlas), so you see in and out. Front is +z, the kerb side with the doors is -x.
 * Everything that does not move is merged by material: one bus is about 14 draw calls. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dent } from './rig';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const LEN = 12, WID = 2.55, FLOOR = .36;
const HW = WID / 2, HL = LEN / 2, RC = .34, Y0 = .3, Y1 = 3.12, RR = .3, WHEEL = .48, AXLES = [3.3, -3.3];
/** Seats: local x, z, all facing forward. Pairs each side of the aisle, none over a wheel or in front of a door, and a bench across the back. */
export const SEATS: [number, number][] = [];
for (const z of [2.1, 1.3]) for (const x of [-1, -.57, .57, 1]) SEATS.push([x, z]);
for (const z of [.5, -.3]) for (const x of [.57, 1]) SEATS.push([x, z]);
for (const z of [-1.35, -2.15, -4.5]) for (const x of [-1, -.57, .57, 1]) SEATS.push([x, z]);
for (const x of [-.95, -.48, 0, .48, .95]) SEATS.push([x, -5.4]);
/** A sitting person's feet are this far in front of the seat's centre. */
export const LAP = .16;
/** Doorways on the kerb side: centre x, z. */
export const DOORS: [number, number][] = [[-1, 4.65], [-1, 0]];
const GAPS: [number, number][] = [[4.1, 5.2], [-.62, .62]];
const PURPLE = '#4b2e83', DEEP = '#33205c', GOLD = '#e8c547', INK = '#101116';

/* ---------- the painted atlas ---------- */
const AW = 2048, AH = 2560, PX = AW / LEN;
type R4 = [number, number, number, number];
const A: Record<'left' | 'right' | 'inL' | 'inR' | 'front' | 'rear' | 'inF' | 'inB' | 'door' | 'cloth' | 'floor' | 'white' | 'ad' | 'grille', R4> = {
  left: [0, 0, AW, 480], right: [0, 490, AW, 480], inL: [0, 980, AW, 480], inR: [0, 1470, AW, 480],
  front: [0, 1960, 494, 480], rear: [500, 1960, 494, 480], inF: [1000, 1960, 494, 480], inB: [1500, 1960, 494, 480],
  door: [0, 2450, 110, 106], cloth: [120, 2450, 100, 106], floor: [230, 2450, 200, 106], white: [440, 2450, 60, 106], ad: [510, 2450, 420, 106], grille: [940, 2450, 200, 106],
};
type Win = [number, number, number, number];
const ROW: Win[] = [-5.3, -3.95, -2.6].map(z => [z, z + 1.29, 1.26, 2.46]), WINS: Record<'left' | 'right', Win[]> = {
  left: [...ROW, [-1.25, .04, 1.26, 2.46], [.1, 1.39, 1.26, 2.46], [1.45, 2.74, 1.26, 2.46], [2.8, 4.09, 1.26, 2.46], [4.4, 5.5, 1.12, 2.46]],
  right: [...ROW, [-1.25, -.74, 1.26, 2.46], [.74, 2.3, 1.26, 2.46], [2.36, 3.95, 1.26, 2.46]],
};
function atlas() {
  const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d')!, F = "'Bricolage Grotesque Variable',system-ui,sans-serif";
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const H = 480, py = (o: R4, y: number) => o[1] + (Y1 - y) / (Y1 - Y0) * H, S = H / (Y1 - Y0);
  const cut = (x: number, y: number, w: number, h: number, r: number) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; rr(x, y, w, h, r); g.fill(); g.restore(); };
  const paw = (x: number, y: number, s: number) => { g.beginPath(); g.ellipse(x, y + s * .22, s * .36, s * .3, 0, 0, 7); g.fill(); for (const [a, b, r] of [[-.42, -.12, .15], [-.16, -.36, .16], [.16, -.36, .16], [.42, -.12, .15]]) { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s, r * s * 1.3, a * .7, 0, 7); g.fill(); } };
  /** The base coat: purple with a gold and a lilac wave that climb toward the back, a lighter roof edge and a dark skirt. back: canvas x of the rear end. */
  const coat = (o: R4, back: 0 | 1) => {
    g.save(); g.beginPath(); g.rect(o[0], o[1], o[2], H); g.clip(); const gr = g.createLinearGradient(0, o[1], 0, o[1] + H); gr.addColorStop(0, '#5a3a99'); gr.addColorStop(.6, PURPLE); gr.addColorStop(1, '#3c2470'); g.fillStyle = gr; g.fillRect(o[0], o[1], o[2], H);
    const X = (t: number) => o[0] + (back ? t : 1 - t) * o[2]; // t: 0 at the front, 1 at the back
    for (const [col, lift, thick] of [['#8f74c9', 0, .5], [GOLD, .16, .2], ['#ffffff', .42, .05]] as [string, number, number][]) { g.fillStyle = col; g.beginPath(); g.moveTo(X(.3), py(o, .42)); g.bezierCurveTo(X(.55), py(o, .46 + lift * .4), X(.68), py(o, .7 + lift), X(1), py(o, 1.95 + lift)); g.lineTo(X(1), py(o, 1.95 + lift + thick)); g.bezierCurveTo(X(.7), py(o, .78 + lift + thick * .7), X(.55), py(o, .48 + lift * .4), X(.3), py(o, .42)); g.fill(); }
    g.fillStyle = '#f3f1ea'; g.fillRect(o[0], o[1], o[2], (Y1 - 2.92) * S); g.fillStyle = INK; g.fillRect(o[0], py(o, .4), o[2], H); g.restore();
  };
  for (const side of ['left', 'right'] as const) {
    const o = A[side], L = side === 'left', zx = (z: number) => L ? (HL - z) * PX : (z + HL) * PX, box = (z0: number, z1: number, y0: number, y1: number): R4 => [Math.min(zx(z0), zx(z1)), py(o, y1), (z1 - z0) * PX, (y1 - y0) * S];
    coat(o, L ? 1 : 0);
    // one dark glass band, the windows sit in it
    { const [x, y, w, h] = box(-5.45, L ? 5.62 : 5.3, 1.18, 2.56); g.fillStyle = INK; rr(x, y, w, h, 22); g.fill(); }
    // panel joints, hatches and reflectors
    g.strokeStyle = '#0005'; g.lineWidth = 1.5; for (const z of [-4.6, -2, -.7, .7, 2, 4.2]) { const [x] = box(z, z, 0, 0); g.beginPath(); g.moveTo(x, py(o, 1.16)); g.lineTo(x, py(o, .42)); g.stroke(); } g.beginPath(); g.moveTo(0, py(o, .95)); g.lineTo(AW, py(o, .95)); g.stroke();
    g.fillStyle = '#ff9d1e'; for (const z of [-2.2, 2.3, 5.55]) { const [x, y] = box(z, z + .12, .56, .62); g.fillRect(x, y, 18, 8); } g.fillStyle = '#c3201a'; { const [x, y] = box(-5.8, -5.68, .56, .62); g.fillRect(x, y, 18, 8); }
    // name, number and a paw
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `800 47px ${F}`; const nx = L ? zx(2.6) : zx(.74); g.save(); g.shadowColor = '#0004'; g.shadowBlur = 5; paw(nx + 18, py(o, .8), 40); g.fillText('Dawg Metro', nx + 46, py(o, .79), 286); g.restore();
    g.font = `700 30px ${F}`; { const [x, y] = box(5.28, 5.28, 2.74, 2.74); g.fillText('4507', L ? x : x - 4, y); } g.fillStyle = GOLD; g.font = `700 27px ${F}`; { const [x, y] = box(L ? -3 : -5.2, 0, 2.74, 2.74); g.fillText(L ? 'Off the leash since 1861' : 'Good dogs ride free', L ? zx(-1.2) : x, y); }
    if (L) { // a frame with an ad, like real buses carry
      const [x, y, w, h] = box(-2.5, .6, .5, 1.1); void h; g.fillStyle = '#d7d9dd'; rr(x - 4, y - 2, w + 8, 106, 5); g.fill(); g.fillStyle = '#b8321f'; g.fillRect(x, y + 2, w, 98); g.fillStyle = '#ffd66b'; g.font = `800 50px ${F}`; g.fillText('Pagliacheese', x + 20, y + 40, w * .62); g.fillStyle = '#fff'; g.font = `600 23px ${F}`; g.fillText('Hot pizza. Cold regrets. On The Ave.', x + 22, y + 78, w * .64); pizza(x + w - 74, y + 51, 43);
    } else for (const [z0, z1] of GAPS) { const [x, y, w, h] = box(z0, z1, .36, 2.62); g.fillStyle = '#0c0d10'; rr(x - 8, y - 8, w + 16, h + 40, 12); g.fill(); g.clearRect(x, y, w, h + 40); g.fillStyle = GOLD; g.fillRect(x - 8, py(o, .36), w + 16, 5); }
    for (const [z0, z1, y0, y1] of WINS[side]) { const b = box(z0, z1, y0, y1); cut(...b, 13); }
    if (!L) for (const [z0, z1] of GAPS) { const [x, y, w] = box(z0, z1, .36, 2.62); g.clearRect(x, y, w, H); }
    // wheel arches: a dark lip, then the opening
    for (const z of AXLES) { const x = zx(z), y = py(o, WHEEL), r = .62; g.fillStyle = '#0b0c0f'; g.beginPath(); g.ellipse(x, y, (r + .04) * PX, (r + .04) * S, 0, Math.PI, 0); g.lineTo(x + (r + .04) * PX, o[1] + H); g.lineTo(x - (r + .04) * PX, o[1] + H); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(x, y, r * PX, r * S, 0, Math.PI, 0); g.lineTo(x + r * PX, o[1] + H); g.lineTo(x - r * PX, o[1] + H); g.fill(); g.restore(); }
    // inside of the same wall: pale panels, a darker kick panel, a light rail of cards over the windows
    const i = A[L ? 'inL' : 'inR'], iy = i[1] - o[1]; g.fillStyle = '#d9d8d3'; g.fillRect(0, i[1], AW, H); g.fillStyle = '#8d8f97'; g.fillRect(0, py(i, .92), AW, H - (Y1 - .92) * S); g.fillStyle = '#b9b9b8'; g.fillRect(0, py(i, .95), AW, 5); g.fillStyle = '#f2f1ec'; g.fillRect(0, i[1], AW, (Y1 - 2.56) * S);
    const cards: [string, string, string][] = [['#1f6f8b', '#fff', 'Mind the geese'], ['#f2c230', '#2b1b4d', 'Lost ball? Ask Husk'], ['#7c2d3b', '#fff', 'Jerimiah Motors: sit, stay, finance'], ['#2f7a56', '#fff', 'Titan Smiles: we go big'], ['#e8e2d2', '#3a2b6b', 'Join The Mongooses'], ['#3b3f4a', '#ffd66b', 'Bungle Games is hiring testers']];
    for (let k = 0; k < 8; k++) { const x = 40 + k * 250, q = cards[(k + (L ? 0 : 3)) % cards.length]; g.fillStyle = '#9b9c9f'; rr(x - 3, py(i, 2.87) - 3, 222, 46, 4); g.fill(); g.fillStyle = q[0]; g.fillRect(x, py(i, 2.87), 216, 40); g.save(); g.translate(x + 108, py(i, 2.87) + 21); g.scale(-1, 1); g.fillStyle = q[1]; g.textAlign = 'center'; g.font = `700 20px ${F}`; g.fillText(q[2], 0, 0, 204); g.restore(); }
    for (const [z0, z1, y0, y1] of WINS[side]) { const b = box(z0, z1, y0, y1); b[1] += iy; g.fillStyle = '#2a2c33'; rr(b[0] - 9, b[1] - 9, b[2] + 18, b[3] + 18, 18); g.fill(); cut(...b, 13); }
    if (!L) for (const [z0, z1] of GAPS) { const [x, y, w] = box(z0, z1, .36, 2.62); g.fillStyle = '#f0c419'; g.fillRect(x - 9, y + iy - 9, w + 18, H); g.clearRect(x, y + iy, w, i[1] + H - y - iy); }
  }
  function pizza(x: number, y: number, r: number) { g.fillStyle = '#c98a3d'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#f5c84b'; g.beginPath(); g.arc(x, y, r * .84, 0, 7); g.fill(); g.fillStyle = '#b3261e'; for (const [a, b] of [[-.4, -.3], [.3, -.45], [.45, .2], [-.1, .1], [-.45, .4], [.15, .55]]) { g.beginPath(); g.arc(x + a * r, y + b * r, r * .15, 0, 7); g.fill(); } }
  // nose and tail: 494 px covers both rounded corners and the flat between them
  const fw = 494, mid = fw / 2, fs = fw / (2 * (HW - RC) + Math.PI * RC);
  for (const [o, front] of [[A.front, true], [A.rear, false]] as [R4, boolean][]) {
    g.fillStyle = front ? PURPLE : '#8f74c9'; g.fillRect(o[0], o[1], fw, H); const X = (m: number) => o[0] + mid + m * fs;
    if (front) {
      const gr = g.createLinearGradient(0, py(o, 1.2), 0, py(o, .3)); gr.addColorStop(0, '#5a3a99'); gr.addColorStop(1, '#3c2470'); g.fillStyle = gr; g.fillRect(o[0], o[1], fw, H);
      g.fillStyle = INK; rr(o[0] + 14, py(o, 2.98), fw - 28, (2.98 - .98) * S, 34); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.moveTo(X(-1.1), py(o, .93)); g.quadraticCurveTo(X(0), py(o, .74), X(1.1), py(o, .93)); g.lineTo(X(1.1), py(o, .88)); g.quadraticCurveTo(X(0), py(o, .69), X(-1.1), py(o, .88)); g.fill();
      g.fillStyle = '#fff'; paw(X(0), py(o, .57), 30); cut(X(-1.17), py(o, 2.5), (1.17 - .012) * fs, (2.5 - 1.08) * S, 16); cut(X(.012), py(o, 2.5), (1.17 - .012) * fs, (2.5 - 1.08) * S, 16);
    } else {
      g.fillStyle = PURPLE; g.fillRect(o[0], py(o, 1.1), fw, H); g.fillStyle = GOLD; g.fillRect(o[0], py(o, 2.2), fw, .12 * S); g.fillStyle = '#fff'; g.fillRect(o[0], py(o, 2.42), fw, .05 * S); g.fillStyle = '#f3f1ea'; g.fillRect(o[0], o[1], fw, (Y1 - 2.92) * S);
      g.fillStyle = INK; rr(X(-.86), py(o, 2.62), 1.72 * fs, .92 * S, 16); g.fill(); g.fillStyle = '#1b1d22'; rr(X(-.82), py(o, 1.28), 1.64 * fs, .74 * S, 8); g.fill(); g.fillStyle = '#090a0c'; for (let k = 0; k < 11; k++) g.fillRect(X(-.76), py(o, 1.24) + k * 10.5, 1.52 * fs, 6);
      g.fillStyle = '#fff'; g.font = `800 25px ${F}`; g.textAlign = 'center'; g.fillText('How is my barking?', X(0), py(o, 1.48)); g.font = `700 22px ${F}`; g.fillText('4507', X(.88), py(o, 2.8));
    }
    g.fillStyle = INK; g.fillRect(o[0], py(o, .4), fw, H);
    const i = front ? A.inF : A.inB, iy = i[1] - o[1], ix = i[0] - o[0]; g.fillStyle = '#2d2f36'; g.fillRect(i[0], i[1], fw, H - 2); if (!front) { g.fillStyle = '#d9d8d3'; g.fillRect(i[0], i[1], fw, H - 2); } else { cut(X(-1.17) + ix, py(o, 2.5) + iy, 2.34 * fs, (2.5 - 1.08) * S, 16); }
  }
  { // one door leaf: rubber edge, slim frame, tall glass
    const [x, y, w, h] = A.door; g.fillStyle = '#15161a'; g.fillRect(x, y, w, h); g.strokeStyle = '#4c4f58'; g.lineWidth = 3; g.strokeRect(x + 5, y + 4, w - 10, h - 8); g.save(); g.globalCompositeOperation = 'destination-out'; rr(x + 14, y + 7, w - 28, h - 20, 6); g.fill(); g.restore(); }
  { const [x, y, w, h] = A.cloth; g.fillStyle = '#3b2a78'; g.fillRect(x, y, w, h); const C = ['#5b45a8', '#e8c547', '#8a78cf', '#2a1d58']; for (let k = 0; k < 90; k++) { const a = (k * 37) % w, b = (k * 61) % h; g.fillStyle = C[k % 4]; g.save(); g.translate(x + a, y + b); g.rotate(k); g.fillRect(-4, -1.5, 8, 3); g.restore(); } }
  { const [x, y, w, h] = A.floor; g.fillStyle = '#55575f'; g.fillRect(x, y, w, h); for (let k = 0; k < 900; k++) { g.fillStyle = k % 3 ? '#6b6d76' : '#3f4148'; g.fillRect(x + (k * 71) % w, y + (k * 43) % h, 2, 2); } }
  { const [x, y, w, h] = A.white; g.fillStyle = '#f3f1ea'; g.fillRect(x, y, w, h); }
  { const [x, y, w, h] = A.grille; g.fillStyle = '#c9c8c2'; g.fillRect(x, y, w, h); g.fillStyle = '#3a3c42'; for (let k = 6; k < h; k += 10) g.fillRect(x + 8, y + k, w - 16, 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- the shell ---------- */
type Part = 'left' | 'front' | 'right' | 'rear';
/** A point on the outline seen from above, and its outward normal. k runs 0 to 1 from back to front on the left, around the nose, down the right and around the tail. */
function plan(part: Part, k: number): [number, number, number, number] {
  if (part === 'left') return [HW, -HL + RC + k * (LEN - 2 * RC), 1, 0]; if (part === 'right') return [-HW, HL - RC - k * (LEN - 2 * RC), -1, 0];
  const arc = Math.PI / 2 * RC, flat = 2 * (HW - RC), s = k * (2 * arc + flat), m = part === 'front' ? 1 : -1; let x: number, z: number, nx: number, nz: number;
  if (s < arc) { const a = s / RC; nx = Math.cos(a); nz = Math.sin(a); x = HW - RC + RC * nx; z = HL - RC + RC * nz; } else if (s > arc + flat) { const a = (s - arc - flat) / RC; nx = -Math.sin(a); nz = Math.cos(a); x = -(HW - RC) + RC * nx; z = HL - RC + RC * nz; } else { x = HW - RC - (s - arc); z = HL; nx = 0; nz = 1; }
  return [x * m, z * m, nx * m, nz * m];
}
/** Outline point to body surface at height y: the roof edge curls in, the nose leans back above the waist. off moves it inward. */
function skin(p: [number, number, number, number], y: number, off: number, o = new THREE.Vector3()) {
  const a = y > Y1 - RR ? Math.asin(Math.min(1, (y - Y1 + RR) / RR)) : 0, inset = RR * (1 - Math.cos(a)) + off, rake = p[3] > 0 ? .17 * THREE.MathUtils.smoothstep(y, 1, 2.9) * p[3] : 0; return o.set(p[0] - p[2] * inset, y - off * Math.sin(a), p[1] - p[3] * inset - rake);
}
function sheet(part: Part, ys: number[], cols: number, off: number, r: R4 | null, inside = false, k0 = 0, k1 = 1) {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], v = new THREE.Vector3(), n = ys.length; for (let i = 0; i <= cols; i++) { const k = k0 + (k1 - k0) * i / cols, p = plan(part, k), u = part === 'left' ? (HL - p[1]) / LEN : part === 'right' ? (p[1] + HL) / LEN : 1 - k; for (const y of ys) { skin(p, y, off, v); pos.push(v.x, v.y, v.z); if (r) uv.push((r[0] + .5 + u * (r[2] - 1)) / AW, 1 - (r[1] + .5 + (Y1 - y) / (Y1 - Y0) * (r[3] - 2)) / AH); else uv.push(0, 0); } }
  for (let i = 0; i < cols; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n, c = b + 1, d = a + 1; if (inside) ix.push(a, b, c, a, c, d); else ix.push(a, c, b, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g.toNonIndexed();
}
const YS = [Y0, .6, 1, 1.4, 1.8, 2.2, 2.6, ...[0, 18, 36, 54, 72, 90].map(a => Y1 - RR + RR * Math.sin(a * Math.PI / 180))];

/** Collects geometry by material, then merges. Colours are per vertex, so all plain parts share one material. */
class Bag {
  private l = new Map<string, THREE.BufferGeometry[]>();
  put(mat: string, g: THREE.BufferGeometry, color?: string, uv?: R4) {
    const q = g.index ? g.toNonIndexed() : g; if (uv) { const u = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setXY(i, (uv[0] + 1 + THREE.MathUtils.clamp(u.getX(i), 0, 1) * (uv[2] - 2)) / AW, 1 - (uv[1] + 1 + (1 - THREE.MathUtils.clamp(u.getY(i), 0, 1)) * (uv[3] - 2)) / AH); }
    if (!mat.startsWith('atlas')) q.deleteAttribute('uv'); q.deleteAttribute('uv1'); if (mat.startsWith('solid') || mat === 'metal') { const c = new THREE.Color(color ?? '#ffffff'), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    const l = this.l.get(mat) ?? []; l.push(q); this.l.set(mat, l);
  }
  box(mat: string, w: number, h: number, d: number, x: number, y: number, z: number, color: string, r = .02, rx = 0, ry = 0) { const g = r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); this.put(mat, g, color); }
  tube(mat: string, pts: number[][], r: number, color: string, seg = 6) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p as [number, number, number])), false, 'centripetal'); this.put(mat, new THREE.TubeGeometry(c, Math.max(1, (pts.length - 1) * (pts.length > 2 ? 5 : 1)), r, seg), color); }
  build(M: Record<string, THREE.Material>, o = new THREE.Group()) { for (const [k, l] of this.l) { const m = new THREE.Mesh(mergeGeometries(l)!, M[k]); m.name = k; o.add(m); } return o; }
}

let mats: Record<'atlasIn' | 'solidIn' | 'clear' | 'atlas' | 'solid' | 'metal' | 'glass' | 'lamp' | 'tail' | 'led', THREE.MeshStandardMaterial> | undefined;
/** How brightly the cabin lights its own walls and seats. */
const uCab = { value: 0 };
const lit = (m: THREE.MeshStandardMaterial) => { m.onBeforeCompile = s => { s.uniforms.uCab = uCab; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCab;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.95,.86)*uCab;'); }; m.customProgramCacheKey = () => 'cabin'; return m; };
function materials() {
  if (mats) return mats; const map = atlas(); return mats = {
    atlasIn: lit(new THREE.MeshStandardMaterial({ map, roughness: .62, alphaTest: .5 })), solidIn: lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 })),
    atlas: new THREE.MeshStandardMaterial({ map, roughness: .34, metalness: .05, alphaTest: .5 }), solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .75 }),
    clear: new THREE.MeshStandardMaterial({ color: '#d6e8ee', transparent: true, opacity: .2, roughness: .05, metalness: .1, side: THREE.DoubleSide, depthWrite: false }),
    glass: new THREE.MeshStandardMaterial({ color: '#16202a', transparent: true, opacity: .36, roughness: .04, metalness: .3, side: THREE.DoubleSide, depthWrite: false }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fdfaf0', emissive: '#fff3d6', emissiveIntensity: .7, roughness: .2 }), tail: new THREE.MeshStandardMaterial({ color: '#a30f12', emissive: '#ff1a14', emissiveIntensity: .35, roughness: .3 }), led: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff8ea', emissiveIntensity: .55, roughness: .5 }),
  };
}
/** Lamps and cabin lights follow the dark: n is 0 by day, 1 at night. */
export function busLights(n: number) { const M = materials(); M.lamp.emissiveIntensity = .5 + n * 3; M.tail.emissiveIntensity = .35 + n * 1.6; M.led.emissiveIntensity = .45 + n * .9; uCab.value = .04 + n * .42; }

/** A dot-matrix sign with its own small canvas. */
export class Sign {
  mesh: THREE.Mesh; private c = document.createElement('canvas'); private t: THREE.CanvasTexture; private now = '';
  constructor(w: number, h: number, private px = 512) { this.c.width = px; this.c.height = Math.round(px * h / w); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#000', roughness: .4, emissive: '#fff', emissiveMap: this.t, emissiveIntensity: 1.15 })); }
  text(s: string) {
    if (s === this.now) return; this.now = s; const g = this.c.getContext('2d')!, w = this.c.width, h = this.c.height; g.fillStyle = '#060605'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffab2e'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${h * .74}px 'Figtree Variable',system-ui,sans-serif`; g.fillText(s, w / 2, h * .54, w * .95);
    g.fillStyle = '#060605'; const p = this.px / 170; for (let x = 0; x < w; x += p) g.fillRect(x, 0, p * .24, h); for (let y = 0; y < h; y += p) g.fillRect(0, y, w, p * .24); this.t.needsUpdate = true;
  }
}

function seat(b: Bag, x: number, z: number) {
  const s = new THREE.Shape(); s.moveTo(.23, .44); s.quadraticCurveTo(.25, .4, .2, .39); s.lineTo(-.14, .37); s.quadraticCurveTo(-.22, .37, -.24, .46); s.lineTo(-.33, 1.02); s.quadraticCurveTo(-.33, 1.08, -.28, 1.07); s.lineTo(-.19, .52); s.quadraticCurveTo(-.17, .46, -.1, .46); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1, curveSegments: 4 }); g.rotateY(-Math.PI / 2); g.translate(x + .2, FLOOR, z); b.put('solidIn', g, '#3c3f49');
  const pad = new RoundedBoxGeometry(.36, .05, .34, 2, .02); pad.rotateX(-.05); pad.translate(x, FLOOR + .47, z + .05); b.put('atlasIn', pad, undefined, A.cloth); const back = new RoundedBoxGeometry(.36, .5, .045, 2, .02); back.rotateX(-.16); back.translate(x, FLOOR + .78, z - .215); b.put('atlasIn', back, undefined, A.cloth);
}
/** One wheel on the +x side, centred on its hub: tyre with a rounded shoulder, dished steel rim, hub and ten nuts. */
function wheel(M: ReturnType<typeof materials>) {
  const b = new Bag(), lathe = (p: [number, number][], mat: string, c: string) => { const g = new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(r, x)), 28); g.rotateZ(-Math.PI / 2); b.put(mat, g, c); };
  lathe([[.29, -.15], [.44, -.15], [.475, -.11], [WHEEL, -.06], [WHEEL, .06], [.475, .11], [.44, .145], [.29, .14]], 'solid', '#17181a'); lathe([[.3, .12], [.285, .135], [.27, .1], [.24, .03], [.15, .015], [.13, .05], [.12, .1], [.05, .115], [.001, .115]], 'metal', '#c5c8cd');
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, g = new THREE.CylinderGeometry(.013, .013, .035, 6); g.rotateZ(Math.PI / 2); g.translate(.04, Math.cos(a) * .19, Math.sin(a) * .19); b.put('metal', g, '#8b8f96'); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, g = new THREE.CircleGeometry(.022, 10); g.rotateY(Math.PI / 2); g.translate(.052, Math.cos(a) * .235, Math.sin(a) * .235); b.put('solid', g, '#101113'); }
  return b.build(M);
}

export interface BusView { g: THREE.Group; /** Seats, rails, cab: only worth drawing from nearby. */ inside: THREE.Object3D; /** The four wheels, turned about x to roll; the front two sit in a pivot that steers. */ wheels: THREE.Object3D[]; steer: THREE.Object3D[]; /** 0 shut to 1 open. */ doors(k: number): void; next: Sign; /** Changes what the signs on the outside say. */ sign(t: string): void; /** Where the driver sits. */ cab: THREE.Vector3; /** Presses the metal in at p, along d, in the bus's own space. */ dent(p: THREE.Vector3, d: THREE.Vector3, deep: number, wide: number): void; /** Straight again. */ mend(): void }
/** Builds the parts once and returns a maker of buses that share them. */
export function busMaker(): () => BusView {
  const M = materials(), b = new Bag(), n = new Bag(), P = M;
  // body outside and inside, glass between them
  const side = 26; b.put('atlas', sheet('left', YS, side, 0, A.left)); b.put('atlas', sheet('right', YS, side, 0, A.right)); b.put('atlas', sheet('front', YS, 18, 0, A.front)); b.put('atlas', sheet('rear', YS, 18, 0, A.rear));
  const YI = YS.map(y => Math.min(y, 3.06)); n.put('atlasIn', sheet('left', YI, side, .05, A.inL, true)); n.put('atlasIn', sheet('right', YI, side, .05, A.inR, true)); n.put('atlasIn', sheet('front', YI, 18, .05, A.inF, true)); n.put('atlasIn', sheet('rear', YI, 18, .05, A.inB, true));
  const gy = [1.05, 1.5, 2, 2.55]; for (const s of ['left', 'right'] as const) for (const w of WINS[s]) { const k = (z: number) => s === 'left' ? (z + HL - RC) / (LEN - 2 * RC) : (HL - RC - z) / (LEN - 2 * RC); b.put('glass', sheet(s, gy, 1, .025, null, false, Math.max(0, Math.min(k(w[0]), k(w[1])) - .004), Math.min(1, Math.max(k(w[0]), k(w[1])) + .004))); } b.put('glass', sheet('front', gy, 18, .025, null, false, .03, .97));
  // roof skin, ceiling, floor, belly
  const lid = (y: number, off: number, up: boolean) => { const s = new THREE.Shape(), v = new THREE.Vector3(); let first = true; for (const q of ['left', 'front', 'right', 'rear'] as Part[]) for (let i = 0; i <= (q === 'left' || q === 'right' ? 1 : 14); i++) { skin(plan(q, i / (q === 'left' || q === 'right' ? 1 : 14)), y, off, v); if (first) s.moveTo(v.x, v.z); else s.lineTo(v.x, v.z); first = false; } const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); g.translate(0, y - (up ? 0 : .04), 0); if (up) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } } g.computeVertexNormals(); return g; };
  b.put('solid', lid(Y1, 0, true), '#f3f1ea'); n.put('solidIn', lid(Y1, .05, false), '#eceae3');
  const fl = new THREE.PlaneGeometry(WID - .08, LEN - .3, 1, 1); fl.rotateX(-Math.PI / 2); fl.translate(0, FLOOR, 0); { const tile = 8; for (let i = 0; i < tile; i++) { const g = new THREE.PlaneGeometry(WID - .08, (LEN - .3) / tile); g.rotateX(-Math.PI / 2); g.translate(0, FLOOR, -LEN / 2 + .15 + (i + .5) * (LEN - .3) / tile); n.put('atlasIn', g, undefined, A.floor); } }
  b.box('solid', WID - .1, .1, LEN - .4, 0, .27, 0, '#131417', 0); for (const [z0, z1] of GAPS) b.box('solid', .1, .012, z1 - z0, -1.2, FLOOR + .006, (z0 + z1) / 2, '#f0c419', 0);
  for (const z of AXLES) for (const s of [-1, 1]) { n.box('solidIn', .06, .8, 1.36, s * (HW - .5), FLOOR + .38, z, '#a5a6aa', .02); n.box('solidIn', .46, .05, 1.36, s * (HW - .29), FLOOR + .77, z, '#a5a6aa', .02); for (const e of [-1, 1]) n.box('solidIn', .42, .76, .04, s * (HW - .3), FLOOR + .36, z + e * .67, '#a5a6aa', .01);
    // the dark inside of the arch: a back plate and a ring of slats, open toward the street so the wheel shows
    b.box('solid', .02, .8, 1.28, s * (HW - .45), .7, z, '#0c0d10', 0); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI, g = new THREE.BoxGeometry(.4, .02, .22); g.rotateX(Math.PI / 2 - a); g.translate(s * (HW - .25), WHEEL + Math.sin(a) * .635, z + Math.cos(a) * .635); b.put('solid', g, '#0c0d10'); } }
  // roof: cooling unit, battery fairing, vents
  b.box('solid', 1.7, .2, 2.5, 0, Y1 + .08, -3.4, '#e9e7e0', .09); b.box('solid', 1.35, .03, 1.7, 0, Y1 + .185, -3.4, '#2c2e34', .01); for (let i = 0; i < 9; i++) b.box('solid', 1.3, .02, .05, 0, Y1 + .205, -4.1 + i * .175, '#777a82', 0); b.box('solid', 1.5, .15, 3, 0, Y1 + .06, .9, '#e9e7e0', .07); b.box('solid', .7, .06, .7, 0, Y1 + .03, 3.6, '#d8d6cf', .03);
  // nose: lamps, wipers, bumper, folded bike rack, mirrors
  b.box('solid', 2.2, .2, .16, 0, .44, HL - .02, '#1a1b1f', .05); for (const s of [-1, 1]) { b.box('solid', .46, .2, .06, s * .84, .74, HL - .02, '#0d0e11', .05); for (const [dx, r] of [[-.1, .075], [.09, .062]]) { const g = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, .45, 1); g.rotateX(Math.PI / 2); g.translate(s * (.84 + dx), .74, HL + .005); b.put('lamp', g); } b.box('lamp', .4, .016, .02, s * .84, .855, HL + .005, '#fff', .005); }
  for (const s of [-1, 1]) { b.tube('solid', [[s * .55, 1.02, HL + .02], [s * .5, 1.35, HL + .0], [s * .18, 1.95, HL - .06]], .011, '#0c0d0f', 5); b.tube('solid', [[s * 1.0, 2.62, HL - .12], [s * 1.28, 2.66, HL + .16], [s * 1.4, 2.5, HL + .2]], .022, '#15161a'); b.box('solid', .2, .42, .1, s * 1.41, 2.24, HL + .19, '#15161a', .04); b.box('metal', .16, .36, .01, s * 1.41, 2.24, HL + .136, '#dfe6ee', .004); }
  for (const y of [.62, .82]) b.tube('metal', [[-.62, y, HL + .16], [.62, y, HL + .16]], .016, '#b9bdc4'); for (const x of [-.62, -.2, .2, .62]) b.tube('metal', [[x, .46, HL + .06], [x, .62, HL + .16], [x, .98, HL + .18]], .014, '#b9bdc4');
  b.box('solid', .34, .12, .012, 0, .42, HL + .07, '#f4f4f0', .004);
  // tail: round lamps, bumper, plate
  b.box('solid', 2.2, .18, .14, 0, .44, -HL + .02, '#1a1b1f', .05); for (const s of [-1, 1]) for (const [y, m] of [[1.02, 'tail'], [.84, 'tail'], [.66, 'lamp']] as [number, string][]) { const ring = new THREE.TorusGeometry(.066, .012, 6, 18); ring.translate(s * .98, y, -HL - .004); b.put('solid', ring, '#0e0f12'); const g = new THREE.SphereGeometry(.062, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, .4, 1); g.rotateX(-Math.PI / 2); g.translate(s * .98, y, -HL - .002); b.put(m, g); } for (const x of [-.4, 0, .4]) b.box('tail', .14, .03, .02, x, 2.8, -HL - .005, '#f00', .008);
  // cabin: lights, seats, rails, straps, stop cord
  for (const s of [-1, 1]) for (let z = -4.6; z < 4; z += 1.5) n.box('led', .16, .02, 1.3, s * .62, 3.035, z, '#fff', .005); for (const [x, z] of SEATS) seat(n, x, z);
  for (const [z, l, r] of [[2.1, 1, 1], [1.3, 1, 1], [.5, 1, 0], [-.3, 1, 0], [-1.35, 1, 1], [-2.15, 1, 1], [-4.5, 1, 1]]) for (const s of [l ? 1 : 0, r ? -1 : 0]) if (s) { n.tube('metal', [[s * .4, FLOOR + .98, z - .27], [s * .38, FLOOR + 1.12, z - .27], [s * .34, FLOOR + 1.4, z - .24], [s * .34, 3, z - .24]], .017, '#f0c419'); for (const x of [.57, 1]) n.box('solidIn', .05, .37, .05, s * x, FLOOR + .19, z, '#55575f', .01); }
  for (const s of [-1, 1]) { n.tube('metal', [[s * .46, 2.35 + FLOOR, -5], [s * .46, 2.35 + FLOOR, 3.7]], .016, '#f0c419'); for (let z = -4.2; z < 3.6; z += .72) { n.box('solidIn', .03, .2, .008, s * .46, 2.22 + FLOOR, z, '#1c1d21', .003); const g = new THREE.TorusGeometry(.05, .011, 6, 14); g.translate(s * .46, 2.08 + FLOOR, z); n.put('solidIn', g, '#e8c547'); } n.tube('solidIn', [[s * 1.18, 2.53, -5.2], [s * 1.18, 2.51, -2], [s * 1.18, 2.53, s > 0 ? 4 : -.8]], .006, '#f4d23a', 4); }
  for (const z of [-.72, .72, 3.95]) { n.tube('metal', [[-.78, FLOOR, z], [-.78, 3.02, z]], .018, '#f0c419'); n.box('solidIn', .46, .72, .03, -1, FLOOR + .5, z, '#b9bac0', .012); n.box('glass', .46, .6, .015, -1, FLOOR + 1.2, z, '#fff', 0); n.box('solidIn', .07, .1, .05, -.78, FLOOR + 1.25, z + .03, '#c3201a', .015); }
  // cab: dash, wheel, seat, half door, fare reader
  n.box('solidIn', 2.28, .62, .4, 0, FLOOR + .52, 5.62, '#23252b', .08, -.12); n.box('solidIn', .62, .16, .2, .68, FLOOR + .92, 5.5, '#17181c', .05, -.5); n.box('led', .42, .1, .01, .68, FLOOR + .955, 5.405, '#fff', .004, -.5); { const g = new THREE.TorusGeometry(.225, .018, 8, 28); g.rotateX(Math.PI / 2 - .55); g.translate(.68, FLOOR + .95, 5.22); n.put('solidIn', g, '#0f1013'); const h = new THREE.CylinderGeometry(.05, .07, .05, 14); h.rotateX(-.55); h.translate(.68, FLOOR + .94, 5.22); n.put('solidIn', h, '#26282e'); for (const a of [0, 2.1, 4.2]) { const q = new THREE.BoxGeometry(.018, .012, .2); q.translate(0, 0, .11); q.rotateY(a); q.rotateX(-.55); q.translate(.68, FLOOR + .945, 5.22); n.put('solidIn', q, '#0f1013'); } n.tube('solidIn', [[.68, FLOOR + .94, 5.22], [.68, FLOOR + .5, 5.45]], .035, '#17181c'); }
  n.box('solidIn', .5, .12, .48, .68, FLOOR + .42, 4.72, '#202228', .05); n.box('solidIn', .48, .74, .12, .68, FLOOR + .8, 4.45, '#202228', .05, -.1); n.box('solidIn', .28, .2, .1, .68, FLOOR + 1.28, 4.4, '#202228', .04, -.1); n.box('solidIn', .3, .34, .3, .68, FLOOR + .2, 4.72, '#3a3c43', .03);
  n.box('solidIn', 1, 1.15, .05, .74, FLOOR + .58, 4.12, '#7d7f88', .015); n.box('glass', 1, .95, .02, .74, FLOOR + 1.64, 4.12, '#fff', 0); n.box('solidIn', .04, 1, .9, .24, FLOOR + .5, 4.6, '#7d7f88', .015); n.tube('metal', [[.24, FLOOR, 4.12], [.24, 3.02, 4.12]], .02, '#f0c419');
  n.box('solidIn', .2, .34, .18, .12, FLOOR + 1.02, 5.2, '#3b2a78', .035); n.box('led', .12, .08, .01, .12, FLOOR + 1.08, 5.107, '#fff', .004); n.box('solidIn', .12, .86, .12, .12, FLOOR + .43, 5.22, '#4a4c54', .03);
  const body = b.build(P as unknown as Record<string, THREE.Material>); for (const m of body.children as THREE.Mesh[]) { m.castShadow = m.name === 'atlas' || m.name === 'solid'; m.receiveShadow = m.name !== 'glass'; if (m.name === 'glass') m.renderOrder = 2; }
  const cabin = n.build(P as unknown as Record<string, THREE.Material>); cabin.name = 'cabin'; for (const m of cabin.children as THREE.Mesh[]) { m.receiveShadow = m.name !== 'glass'; if (m.name === 'glass') m.renderOrder = 2; }
  const tyre = wheel(M), leafs = GAPS.map(([z0, z1]) => { const w = (z1 - z0) / 2, q = new Bag(), g = new THREE.PlaneGeometry(w, 2.26); g.rotateY(-Math.PI / 2); const i = g.clone(); i.rotateY(Math.PI); i.translate(.03, 0, 0); q.put('atlas', g, undefined, A.door); q.put('atlas', i, undefined, A.door); const l = new THREE.PlaneGeometry(w * .76, 1.95); l.rotateY(-Math.PI / 2); l.translate(.015, .05, 0); q.put('glass', l); q.tube('metal', [[.06, -.5, 0], [.1, -.4, 0], [.1, .2, 0], [.06, .3, 0]], .014, '#f0c419'); return q.build(M as unknown as Record<string, THREE.Material>); });
  return () => {
    const g = body.clone(), inside = cabin.clone(); g.add(inside); g.rotation.order = 'YXZ'; const wheels: THREE.Object3D[] = [], steer: THREE.Object3D[] = []; for (const [i, z] of AXLES.entries()) for (const s of [1, -1]) { const pivot = new THREE.Group(), w = tyre.clone(); pivot.position.set(s * (HW - .2), WHEEL, z); pivot.rotation.y = s > 0 ? 0 : Math.PI; pivot.userData.flip = s; pivot.add(w); g.add(pivot); wheels.push(w); if (!i) steer.push(pivot); }
    const leaves: { o: THREE.Object3D; z: number; d: number }[] = []; GAPS.forEach(([z0, z1], i) => { const w = (z1 - z0) / 2; for (const k of [0, 1]) { const o = leafs[i].clone(); o.position.set(-HW + .012, FLOOR + 1.14, z0 + w / 2 + k * w); g.add(o); leaves.push({ o, z: o.position.z, d: (k ? 1 : -1) * w * .92 }); } });
    const dest = new Sign(1.5, .24, 768); dest.text('45  U District Loop'); dest.mesh.position.set(0, 2.74, HL - .155); dest.mesh.rotation.x = -.1; g.add(dest.mesh); const no = new Sign(.42, .24, 256); no.text('45'); no.mesh.position.set(-.4, 2.46, -HL - .012); no.mesh.rotation.y = Math.PI; g.add(no.mesh); const curb = new Sign(.9, .16, 512); curb.text('45 U District'); curb.mesh.position.set(-HW - .006, 2.74, 3.1); curb.mesh.rotation.y = -Math.PI / 2; g.add(curb.mesh);
    const next = new Sign(1.1, .13, 768); next.mesh.position.set(0, 2.86, 4.05); next.mesh.rotation.y = Math.PI; g.add(next.mesh);
    // plug doors: out a little first, then along the side
    const doors = (k: number) => { const out = Math.min(1, k * 4), along = THREE.MathUtils.smoothstep(k, .18, 1); for (const l of leaves) l.o.position.set(-HW + .012 - out * .07, FLOOR + 1.14, l.z + l.d * along); }; doors(0);
    // the panels are shared by every bus until one of them gets its own dents
    const plates = (g.children as THREE.Mesh[]).filter(m => ['atlas', 'solid', 'metal', 'glass'].includes(m.name)), flat = plates.map(m => m.geometry); const dents = (p: THREE.Vector3, d: THREE.Vector3, deep: number, wide: number) => plates.forEach((m, i) => { if (m.geometry === flat[i]) m.geometry = flat[i].clone(); dent(m.geometry, flat[i], p, d, deep, wide); }), mend = () => plates.forEach((m, i) => { if (m.geometry !== flat[i]) { m.geometry.dispose(); m.geometry = flat[i]; } });
    const sign = (t: string) => { dest.text(t); no.mesh.visible = /^\d/.test(t); if (no.mesh.visible) no.text(t.split(' ')[0]); curb.text(t); }; return { g, inside, wheels, steer, doors, next, sign, cab: new THREE.Vector3(.68, FLOOR, 4.7), dent: dents, mend };
  };
}

/** A stop on the kerb: glass shelter with a curved roof, bench, lit timetable with live arrivals, flag pole and bin. Faces the street (+x is the kerb edge). */
export function busStop(name: string): { g: THREE.Group; board(lines: [string, string][]): void } {
  const M = materials(), b = new Bag(), g = new THREE.Group(), frame = '#34373e', F = "'Bricolage Grotesque Variable',system-ui,sans-serif";
  for (const z of [-1.9, 0, 1.9]) { b.box('metal', .07, 2.3, .07, -.75, 1.15, z, frame, .015); b.tube('metal', [[-.75, 2.28, z], [-.3, 2.5, z], [.35, 2.56, z], [.75, 2.46, z]], .035, frame); } for (const z of [-1.9, 1.9]) b.box('metal', .06, 2.42, .06, .35, 1.21, z, frame, .015);
  { const n = 8, pos: number[] = [], ix: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, x = -.95 + t * 1.85, y = 2.36 + Math.sin(t * Math.PI * .62) * .25; pos.push(x, y, -2.15, x, y, 2.15); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 4), 2)); q.setIndex(ix); q.computeVertexNormals(); const top = q.toNonIndexed(); b.put('solid', top.clone(), PURPLE); const un = top.clone(); un.scale(1, 1, -1); un.translate(0, -.03, 0); un.computeVertexNormals(); b.put('solid', un, '#e9e6f2'); b.tube('metal', [[.9, 2.6 - .02, -2.15], [.9, 2.58, 2.15]], .03, GOLD); }
  for (const z of [-.95, .95]) { b.box('clear', .015, 1.75, 1.75, -.75, 1.25, z, '#fff', 0); for (const y of [.36, 2.14]) b.box('metal', .04, .04, 1.82, -.75, y, z, frame, .008); for (const y of [1.18, 1.28]) b.box('solid', .004, .035, 1.7, -.738, y, z, '#e9e6f2', 0); } b.box('clear', 1.05, 1.75, .015, -.2, 1.25, -1.9, '#fff', 0);
  for (let i = 0; i < 5; i++) b.box('solid', .07, .035, 2.5, -.58 + i * .085, .46, -.45, '#9a6b3c', .012); for (const z of [-1.5, -.45, .6]) { b.box('metal', .4, .04, .05, -.42, .42, z, frame, .01); b.box('metal', .05, .42, .05, -.42, .21, z, frame, .01); b.tube('metal', [[-.6, .48, z], [-.6, .68, z], [-.28, .7, z], [-.24, .48, z]], .014, '#b9bdc4'); }
  b.tube('metal', [[.95, 0, 2.5], [.95, 3.1, 2.5]], .035, '#b9bdc4', 10); b.box('solid', .1, .02, .1, .95, 3.1, 2.5, frame, .01); { const q = new THREE.CylinderGeometry(.24, .2, .78, 18); q.translate(-.5, .42, 2.45); b.put('solid', q, '#3b2a78'); const r = new THREE.TorusGeometry(.235, .025, 8, 20); r.rotateX(Math.PI / 2); r.translate(-.5, .82, 2.45); b.put('metal', r, '#c5c8cd'); const h = new THREE.CircleGeometry(.2, 18); h.rotateX(-Math.PI / 2); h.translate(-.5, .815, 2.45); b.put('solid', h, '#0a0b0d'); }
  b.box('solid', .12, 1.35, .95, -.69, 1.35, 1.3, '#1b1c22', .03); const body = b.build(M as unknown as Record<string, THREE.Material>, g); for (const m of body.children as THREE.Mesh[]) m.castShadow = m.name === 'solid';
  const face = (w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, lit: number) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d')!, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#fff', emissiveMap: t, emissiveIntensity: lit })); return { m, c, t }; };
  const flag = (x: CanvasRenderingContext2D, w: number, h: number) => { x.fillStyle = PURPLE; x.fillRect(0, 0, w, h); x.fillStyle = GOLD; x.beginPath(); x.roundRect(w * .1, h * .07, w * .8, h * .36, 18); x.fill(); x.fillStyle = DEEP; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${h * .3}px ${F}`; x.fillText('45', w / 2, h * .262); x.fillStyle = '#fff'; x.font = `700 ${h * .082}px ${F}`; x.fillText('Dawg Metro', w / 2, h * .52, w * .86); x.font = `600 ${h * .07}px ${F}`; const i = name.indexOf('&'); x.fillText(name.slice(0, i + 1).trim(), w / 2, h * .68, w * .9); x.fillText(name.slice(i + 1).trim(), w / 2, h * .78, w * .9); x.fillStyle = GOLD; x.fillRect(0, h * .92, w, h * .08); };
  for (const s of [1, -1]) { const f = face(.5, .78, 320, flag, .12); f.m.position.set(.68, 2.66, 2.5 + s * .012); if (s < 0) f.m.rotation.y = Math.PI; g.add(f.m); }
  const T = face(.82, 1.2, 420, () => { /* drawn by board() */ }, .45); T.m.position.set(-.626, 1.36, 1.3); T.m.rotation.y = Math.PI / 2; g.add(T.m); let shown = '';
  const board = (lines: [string, string][]) => {
    const key = lines.join('|'); if (key === shown) return; shown = key; const x = T.c.getContext('2d')!, w = T.c.width, h = T.c.height; x.fillStyle = '#faf8f2'; x.fillRect(0, 0, w, h); x.fillStyle = PURPLE; x.fillRect(0, 0, w, h * .15); x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `800 ${h * .06}px ${F}`; x.fillText('45  U District Loop', w * .06, h * .078, w * .88);
    x.fillStyle = '#26203a'; x.font = `700 ${h * .045}px ${F}`; x.fillText(name, w * .06, h * .2, w * .88); x.fillStyle = '#efeaf8'; x.beginPath(); x.roundRect(w * .05, h * .245, w * .9, h * .23, 14); x.fill();
    lines.slice(0, 2).forEach(([a, t], i) => { const y = h * (.305 + i * .11); x.textAlign = 'left'; x.fillStyle = '#26203a'; x.font = `600 ${h * .042}px ${F}`; x.fillText(a, w * .09, y, w * .5); x.textAlign = 'right'; x.font = `800 ${h * .055}px ${F}`; x.fillStyle = PURPLE; x.fillText(t, w * .91, y, w * .36); });
    x.textAlign = 'left'; x.fillStyle = '#26203a'; x.font = `700 ${h * .036}px ${F}`; x.fillText('The loop', w * .06, h * .52); const S = ['Brooklyn & 43rd', 'The Ave & 45th', '15th & 43rd', 'The Ave & 42nd']; x.strokeStyle = PURPLE; x.lineWidth = 8; x.beginPath(); x.moveTo(w * .12, h * .575); x.lineTo(w * .12, h * .575 + 3 * h * .085); x.stroke();
    S.forEach((s, i) => { const y = h * (.575 + i * .085), me = s === name; x.fillStyle = me ? GOLD : '#fff'; x.beginPath(); x.arc(w * .12, y, me ? 12 : 8, 0, 7); x.fill(); x.lineWidth = 4; x.stroke(); x.fillStyle = '#26203a'; x.font = `${me ? 800 : 500} ${h * .036}px ${F}`; x.fillText(me ? `${s}  (you are here)` : s, w * .2, y, w * .75); }); x.fillStyle = '#6b6580'; x.font = `500 ${h * .028}px ${F}`; x.fillText('Husky Card, coins, or a convincing bark.', w * .06, h * .95, w * .88); T.t.needsUpdate = true;
  }; board([['Next bus', 'soon'], ['Then', 'later']]); return { g, board };
}
