/** The bedrooms that stand open: a private bath next to the corridor wall, a passage beside it, the room behind, one tall window. Rooms are mirrored in pairs, so everything is placed in a frame that starts at the corner between the corridor and the bath. */
import { rect, Board, type V3 } from '../suzzallo/parts';
import { CEIL, HEAD, SILL, X, Z, at, wins, type Kind, type Rm } from './plan';
import { room, run, type Hall, type Style } from './kit';

const PI = Math.PI;
/** u leads from the corridor into the room, v from the side of the bath across. */
class Frame {
  constructor(public w: Hall, private o: [number, number], private u: [number, number], private v: [number, number], public U: number, public W: number) {}
  p(u: number, v: number): [number, number] { return [this.o[0] + this.u[0] * u + this.v[0] * v, this.o[1] + this.u[1] * u + this.v[1] * v]; }
  /** Turn that makes a thing face along (du, dv). */
  r(du: number, dv: number) { return Math.atan2(this.u[0] * du + this.v[0] * dv, this.u[1] * du + this.v[1] * dv); }
  put(n: string, u: number, v: number, du: number, dv: number, y = 0, hit?: [number, number, number]) { const [x, z] = this.p(u, v), r = this.r(du, dv); this.w.copy(n, x, this.w.y + y, z, r); if (hit) this.w.hit.box(x, this.w.y, z, hit[0], hit[1], hit[2], r); }
  wall(a: [number, number], b: [number, number], h: number, o: Parameters<typeof run>[4] = {}) { run(this.w, this.p(...a), this.p(...b), h, o); }
  quad(p: [number, number, number][], n: [number, number, number]) { const q = p.map(([u, v, y]): V3 => { const c = this.p(u, v); return [c[0], this.w.y + y, c[1]]; }), m: V3 = [this.u[0] * n[0] + this.v[0] * n[1], n[2], this.u[1] * n[0] + this.v[1] * n[1]], s = (i: number): [number, number] => Math.abs(n[2]) > .5 ? [p[i][0], p[i][1]] : [Math.abs(n[0]) > .5 ? p[i][1] : p[i][0], p[i][2]]; this.w.g.quad(q[0], q[1], q[2], q[3], m, [...s(0), ...s(1), ...s(2), ...s(3)]); }
}
const TILE = '#e4e8e8', CARPET = ['#39424f', '#3d4149', '#33404a'];
export function dorm(w: Hall, r: Rm, kind: Kind, seed: number) {
  const f = w.f, y = w.y, b = r.b, side = r.f.length > 1 && (r.n === '21' || r.n === '20'), k = (n: number) => (seed * 3 + n) % 8, W4 = wins(r, f), st: Style = { floor: ['carpet', CARPET[seed % 3], .95], wall: ['plaster', '#e9e8e3'], ceil: ['plaster', '#eceeec'], win: W4.map(q => [q.k, q.a, q.b, SILL, HEAD]), bay: .8, frame: '#e6e7e5', skirt: '#2c2d31' };
  let B = b, F: Frame; const w0 = b[2] - b[0], d0 = b[3] - b[1];
  if (r.n === '21' && side) { B = at(386, 45, 442, 128); const E = at(442, 96, 460, 128); w.way('x', B[2], E[1], E[3], 99); room(w, B, st); room(w, E, { ...st, skip: 'w', win: [] }); F = new Frame(w, [B[0], B[3]], [0, -1], [1, 0], B[3] - B[1], B[2] - B[0]); w.copy('small', X(451), CEIL[f], Z(113)); }
  else {
    room(w, B, st); const e = r.bath;
    if (side) F = new Frame(w, [b[2], b[3]], [0, -1], [-1, 0], d0, w0);
    else if (r.cor === 'e' || r.cor === 'w') F = new Frame(w, [r.cor === 'e' ? b[2] : b[0], e === 's' ? b[3] : b[1]], [r.cor === 'e' ? -1 : 1, 0], [0, e === 's' ? -1 : 1], w0, d0);
    else F = new Frame(w, [e === 'e' ? b[2] : b[0], r.cor === 'n' ? b[1] : b[3]], [0, r.cor === 'n' ? 1 : -1], [e === 'e' ? -1 : 1, 0], d0, w0);
  }
  const { U, W } = F, suite = kind === 'suite3' || kind === 'suite4', bu = 3.14, bv = 2.42, H = CEIL[f] - y; bath(F, bu, bv, suite, seed);
  // one wall in a darker colour behind the desks
  w.g.ink('plaster', seed % 2 ? '#8f979c' : '#a9adab', .85); F.quad([[bu + .07, .074, .1], [U - .07, .074, .1], [U - .07, .074, H], [bu + .07, .074, H]], [0, 1, 0]);
  const ward = (u: number, v: number, du: number, dv: number, open = false) => F.put(open ? 'wardo' : 'ward', u, v, du, dv, 0, [.93, 1.86, .6]), WA = (n: number, open = false) => ward(bu + .06 + .31, .54 + n * .95, 1, 0, open);
  const bed = (u: number, v: number, high: number, n: number) => { F.put((high ? 'loft' : 'bed') + k(n), u, v, 0, v < W / 2 ? 1 : -1); const [x, z] = F.p(u, v), R = F.r(0, v < W / 2 ? 1 : -1); if (high) { for (const e of [1, -1]) { const [a, c] = F.p(u + e * 1.03, v); w.hit.box(a, y, c, .08, 2, 1, R); } w.hit.box(x, y + 1.42, z, 2.06, .4, .98, R); } else w.hit.box(x, y, z, 2.1, 1.02, .99, R); };
  /** Desk with its chair, drawers and somebody's things. d is the way it faces. */
  const desk = (u: number, v: number, du: number, dv: number, n: number, low = false) => {
    F.put('desk', u, v, du, dv, 0, [1.07, .76, .61]); const m = (a: number, c: number): [number, number] => [u + du * c + dv * a, v + dv * c + du * a]; F.put('pedes', ...m(.29, .01), du, dv); const tuck = .36 + (n % 3) * .06, c = m(-.2, tuck); F.put('dchair', c[0], c[1], -du - dv * .12 * (n % 2 ? 1 : -1), -dv - du * .12 * (n % 2 ? 1 : -1), 0, [.42, .8, .42]);
    F.put('lampd', ...m(.42, -.12), du, dv, .763); if ((n + seed) % 3 === 1 && !low) F.put('mon', ...m(-.1, -.1), du, dv, .763); else F.put('lap' + (n + seed) % 4, ...m(-.14, .04), du, dv, .765); F.put('books' + (n + seed) % 4, ...m(.18, -.17), du, dv, .763); F.put('clut' + (n + seed) % 2, ...m(-.38, .0), du, dv, .763); F.put('bask', ...m(-.62, -.1), du, dv);
  };
  const poster = (u: number, v: number, n: number) => F.put(n === 9 ? 'photos' : 'poster' + n % 5, u, v < W / 2 ? .076 : W - .072, 0, v < W / 2 ? 1 : -1, 1.18);
  const e1 = U - .07 - .56, s1 = bu + 1.98, s2 = 5.17; // desk by the window; the beds along the two sides
  if (kind === 'double' || kind === 'plus' || kind === 'triple') {
    const lofted = kind !== 'double'; WA(0, seed % 2 === 0); WA(1); bed(s1, .57, lofted ? 1 : 0, 0); if (lofted) { desk(s1 - .2, .4, 0, 1, 2, true); F.put('fridge', s1 + .68, .38, 0, 1, 0, [.5, 1.1, .5]); } else { F.put('fridge', U - .36, W / 2 + .12, -1, 0, 0, [.5, 1.12, .5]); poster(s1, 0, seed); }
    desk(e1, .39, 0, 1, 0); desk(e1, W - .39, 0, -1, 1); if (kind === 'triple') { bunk(s2, W - .57); F.put('pedes', 3.72, W - .36, 0, -1, 0, [.42, .7, .56]); } else { bed(s2, W - .57, 0, 1); poster(s2 - .1, W, kind === 'plus' ? 9 : seed + 2); }
    F.put('rug' + seed % 2, 5.1, W / 2, 0, 1); F.put('shoes', 3.3, 2.3, 1, .2); if (lofted) F.put('hamper', U - .4, W / 2 + .1, -1, 0); else F.put('hamper', 3.6, W - .32, 0, -1);
  } else if (kind === 'single' || kind === 'studio') {
    WA(0); bed(s1, .57, 0, 0); poster(s1, 0, seed + 1); if (kind === 'studio') { F.put('kitS', 4.0, W - .07, 0, -1, 0, [1.88, 2, .64]); F.put('micro', 4.6, W - .32, 0, -1, .91); F.put('frig', 5.42, W - .44, 0, -1, 0, [.82, 1.78, .72]); } else { F.put('wingG', 4.9, W - .6, -.5, -1, 0, [.7, .9, .7]); F.put('side', 5.6, W - .42, 0, -1, 0, [.4, .46, .4]); F.put('plant', 5.6, W - .42, 0, -1, .47); F.put('photos', 4.6, W - .072, 0, -1, 1.2); F.put('fridge', bu + .36, 1.36, 1, 0, 0, [.5, 1.12, .5]); }
    desk(e1, .39, 0, 1, 0); if (kind === 'studio') { F.put('cafew', e1 - .1, W - .62, 0, -1, 0, [.8, .74, .8]); F.put('cchair', e1 - .1, W - 1.24, 0, 1, 0, [.4, .8, .4]); } F.put('rug1', 5.0, W / 2, 0, 1); F.put('tplant', U - .4, W / 2 + .3, -1, 0, 0, [.4, 1.2, .4]);
  } else {
    const n = kind === 'suite4' ? 4 : 3, far = side ? U - 3.2 : 4.98; WA(0, true); WA(1); bunk(side ? 5.4 : s1, .57); if (n === 4) bunk(far + (side ? .9 : 0), W - .57); else { bed(far + .6, W - .57, 0, 3); poster(far + .5, W, seed); } if (side) { ward(3.72, W - .38, 0, -1); if (n === 4) ward(4.67, W - .38, 0, -1); } else { ward(1.45, W - .38, 0, -1); ward(2.4, W - .38, 0, -1); }
    for (let i = 0; i < n; i++) desk(U - .39, W / 2 + (i - (n - 1) / 2) * 1.1, -1, 0, i); F.put('rug0', (bu + U) / 2 + .1, W / 2, 0, 1); F.put('fridge', side ? U - .4 : bu + .36, side ? .4 : 2.3, side ? -1 : 1, 0, 0, [.5, 1.12, .5]); F.put('photos', side ? 4.1 : bu + 1.8, side ? .075 : W - .072, 0, side ? 1 : -1, 1.4); F.put('hamper', bu + .3, side ? 2.7 : W - .3, 1, 0);
  }
  function bunk(u: number, v: number) { F.put('low' + k(4), u, v, 0, v < W / 2 ? 1 : -1); F.put('loft' + k(5), u, v, 0, v < W / 2 ? 1 : -1); const [x, z] = F.p(u, v); w.hit.box(x, y, z, 2.1, 1.98, .99, F.r(0, 1)); }
  for (const q of W4) { const ax = q.k === 'n' || q.k === 's', c = { n: B[1], s: B[3], w: B[0], e: B[2] }[q.k], m = (q.a + q.b) / 2, d = q.k === 'n' || q.k === 'w' ? .06 : -.06; if (side && q.k !== 'n' && kind === 'suite4') continue; w.copy('blind', ax ? m : c + d, y + HEAD + .02, ax ? c + d : m, ax ? q.k === 'n' ? 0 : PI : q.k === 'w' ? PI / 2 : -PI / 2, 1); if (Math.abs(q.b - q.a) > 1.5) w.copy('heater', ax ? m : c + d, y, ax ? c + d : m, ax ? q.k === 'n' ? 0 : PI : q.k === 'w' ? PI / 2 : -PI / 2); }
  F.put('disc', (bu + U) / 2, W / 2, 0, 1, H); F.put('small', 1.1, (bv + W) / 2, 0, 1, H); if (W > 4.5) { F.put('disc', (bu + U) / 2 - 1.2, W / 2 - 1.4, 0, 1, H); F.put('disc', (bu + U) / 2 + 1.2, W / 2 + 1.4, 0, 1, H); } F.put('hooks', 1.2, side ? bv + .08 : W - .075, 0, side ? 1 : -1); F.put('pack' + seed % 4, bu + .7, W / 2 + .35, 0, 1);
}
/** Bath of one room: tiled floor and shower, vanity, toilet. Suites keep shower and toilet apart, with the basin between their doors. */
function bath(F: Frame, bu: number, bv: number, suite: boolean, seed: number) {
  const { w } = F, g = w.g, y = w.y, H = 2.38, T = .062, out = '#e9e8e3', door = (u: number, wide: number) => { const c = F.p(u, bv), a = F.p(u + 1, bv), x = Math.abs(a[0] - c[0]) > .5, s = F.p(u, 0), inn = (x ? s[1] - c[1] : s[0] - c[0]) > 0 ? 1 : -1; w.door(x ? 'z' : 'x', x ? c[1] : c[0], x ? c[0] : c[1], wide, 'bath', inn, 1); };
  const D: [number, number][] = suite ? [[.62, .74], [2.55, .8]] : [[2.56, .84]];
  F.wall([0, bv], [bu, bv], CEIL[w.f] - y, { col: out, open: D.map(([u, d]) => [u - d / 2, u + d / 2, 2.16]) }); F.wall([bu, 0], [bu, bv + T], CEIL[w.f] - y, { col: out });
  for (const [u, d] of D) { door(u, d); w.g.ink('metal', '#8b9094', .4, .5); for (const e of [-1, 1]) { const [x, z] = F.p(u + e * d / 2, bv); g.slab(x, y, z, .05, 2.18, .15, .003, F.r(0, 1)); } }
  const tile = (a: [number, number], b: [number, number], n: [number, number, number], y0: number, y1: number, c = TILE) => { g.ink('mosaic', c, .3); F.quad([[...a, y0], [...b, y0], [...b, y1], [...a, y1]], n); };
  g.ink('mosaic', '#8e979b', .4); F.quad([[.07, .07, .006], [bu - T, .07, .006], [bu - T, bv - T, .006], [.07, bv - T, .006]], [0, 0, 1]); g.ink('plaster', '#f0f1ef', .8); F.quad([[.07, .07, H], [bu - T, .07, H], [bu - T, bv - T, H], [.07, bv - T, H]], [0, 0, -1]);
  // the shaft behind the shower
  F.wall([1.06, 0], [1.06, 1.2], H, { col: '#eef0ee' }); F.wall([0, 1.2], [1.06, 1.2], H, { col: '#eef0ee' }); if (suite) F.wall([1.72, 0], [1.72, bv], H, { col: '#eef0ee' });
  tile([.076, 1.262], [.076, bv - T - .001], [1, 0, 0], .06, H); tile([.076, 1.264], [1.06, 1.264], [0, 1, 0], .06, H); tile([.076, bv - T - .003], [suite ? .22 : 1.0, bv - T - .003], [0, -1, 0], .06, H); tile([1.13, .074], [bu - T, .074], [0, 1, 0], .0, 1.25); tile([bu - T - .003, .07], [bu - T - .003, bv - T], [-1, 0, 0], .0, 1.25);
  const sv = (1.262 + bv - T) / 2; if (!suite) {
    F.put('shower', .075, sv, 1, 0); const p = (u: number, v: number, h: number): V3 => { const [x, z] = F.p(u, v); return [x, y + h, z]; }; for (const [a, b] of [[1.28, sv - .02], [sv + .02, bv - .08]]) { w.cl.ink('metal', '#ffffff', .05); w.cl.quad(p(1.0, a, .09), p(1.0, b, .09), p(1.0, b, 1.98), p(1.0, a, 1.98)); } w.g.ink('metal', '#b9bdc0', .3, .8); for (const h of [.08, 1.98]) g.rod(p(1.0, 1.27, h), p(1.0, bv - .07, h), .012, 6); for (const v of [1.275, sv, bv - .075]) g.rod(p(1.0, v, .08), p(1.0, v, 1.98), .01, 6); g.rod(p(1.05, sv + .1, .9), p(1.05, sv + .1, 1.2), .01, 6); { const [x, z] = F.p(.54, sv); w.hit.box(x, y, z, .96, 2, 1.1, F.r(1, 0)); }
    F.put('vanity', 1.62, .075, 0, 1, 0, [.92, .9, .52]); F.put('mirrorb', 1.62, .075, 0, 1); F.put('wct', 2.6, .075, 0, 1, 0, [.42, .74, .62]); F.put('roll', 2.12, .078, 0, 1); F.put('towel' + seed % 3, bu - T - .004, 1.4, -1, 0); F.put('small', 2.2, 1.3, 0, 1, H);
  } else {
    F.put('shower', .075, sv, 1, 0); F.put('hooks', 1.66, 1.7, -1, 0); F.put('small', 1.35, 1.4, 0, 1, H); F.put('wct', 2.42, .075, 0, 1, 0, [.42, .74, .62]); F.put('roll', 1.785, .55, 1, 0); F.put('small', 2.42, 1.3, 0, 1, H); F.put('vanity', 1.58, bv + T + .003, 0, 1, 0, [.92, .9, .52]); F.put('mirrorb', 1.58, bv + T + .003, 0, 1); F.put('towel' + seed % 3, bu - T - .004, 1.3, -1, 0);
  }
  void rect; void Board;
}
