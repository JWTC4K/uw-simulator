/**
 * Sigma Alpha Epsilon (Washington Alpha), 4506 17th Ave NE (building id 2359).
 * 1925 Tudor-Jacobethan brick house by Stuart & Wheatley, 1968 north addition
 * by Walker & McGough, NW courtyard, front approach and twin gold seated lions.
 * Placed on the OSM/Seattle GIS footprint and sized to 2021 USGS lidar heights.
 */
import { still } from '../core/shed';
import * as THREE from 'three';
import { Geo, Col, type V3 } from './geo';
import { PLAIN, GLASS, layer, type LAYERS } from './spec';
import { Kit, KM } from './kit';
import { Rng, type Terrain } from './types';

export const SAE_ID = 2359;
export const SAE_CENTER = { x: -274.5, z: -403.5, r: 46 };

// Local building frame anchored at the NW corner of the 1925 west wall (v0 -> v1 of #2359).
// t runs south (left-to-right when facing the front from 17th Ave NE); e runs east (into the lot).
const OX = -281.69, OZ = -403.79;
const DX = -281.01 - OX, DZ = -379.45 - OZ, WL = Math.hypot(DX, DZ); // 24.3495 m
const UX = DX / WL, UZ = DZ / WL;
const EX = UZ, EZ = -UX;
const YAW = Math.atan2(UX, UZ); // maps local (x=e, y, z=t) to world (x, y, z)

const P = (l: typeof LAYERS[number]) => PLAIN + layer(l);
const toW = (t: number, e: number): [number, number] => [OX + UX * t + EX * e, OZ + UZ * t + EZ * e];
const toV = (t: number, e: number, y: number): V3 => [OX + UX * t + EX * e, y, OZ + UZ * t + EZ * e];

// 2nd-floor south pavilion deck facing NE 45th St.
const Y_UPPER_DECK = 77.82;
const DJ_E = 7.65, DJ_T = 25.82;
const [djX, djZ] = toW(DJ_T, DJ_E);
/** World-space standing spot and facing yaw (south, toward NE 45th St) for the SAE DJ. */
export const SAE_DJ = { x: djX, y: Y_UPPER_DECK, z: djZ, yaw: YAW };
/** World-space positions for the two beat-synced LED PAR lenses on the DJ booth front corners. */
export const SAE_DJ_LIGHTS: V3[] = [
  toV(26.64, DJ_E - 0.80, Y_UPPER_DECK + 1.03),
  toV(26.64, DJ_E + 0.80, Y_UPPER_DECK + 1.03),
];
const toN = (dt: number, de: number, dy = 0): V3 => {
  const l = Math.hypot(dt, de, dy) || 1;
  return [(UX * dt + EX * de) / l, dy / l, (UZ * dt + EZ * de) / l];
};

// Palette (sRGB 0..255 for the shared architecture shader, calibrated for bright ACES daylight).
// Cast-stone trim uses 'concrete' because the 'stone' layer tints brown and adds 1.15 m ashlar joints.
const BRICK_25: V3 = [108, 79, 57];
const BRICK_25D: V3 = [88, 63, 45];
const BRICK_68: V3 = [116, 74, 52];
const STONE: V3 = [150, 138, 116];
const STONE_D: V3 = [118, 109, 92];
const HOOD_D: V3 = [66, 60, 52];
const FOUND: V3 = [86, 89, 91];
const CONC_68: V3 = [92, 89, 82];
const SLATE: V3 = [68, 72, 79];
const ROOF_68: V3 = [166, 164, 158];
const ROOF_FLAT: V3 = [108, 106, 102];
const FRAME: V3 = [34, 30, 27];
const CONC: V3 = [152, 150, 145];
const CONC_D: V3 = [120, 118, 112];
const PED: V3 = [28, 28, 30];
const CURB_PU: V3 = [66, 60, 84];
const WALL_GR: V3 = [64, 64, 56];
const TIMBER: V3 = [72, 58, 46];
const FASCIA_68: V3 = [156, 148, 132];
const DARK_68: V3 = [68, 65, 59];
const SOFFIT_68: V3 = [142, 134, 120];
const DECK: V3 = [126, 86, 50];
const ROCK: V3 = [96, 92, 84];
const WOOD_DOOR: V3 = [140, 92, 48];
const POT: V3 = [144, 80, 52];

// Key elevations (meters, NAVD88 matching terrain.bin & 2021 GIS/lidar).
const Y_SKIRT = 69.0;
const Y_S_PLINTH = 72.02;
const Y_BASE = 74.02;
const Y_F1 = 74.28;
const Y_EAVE_C = 82.10;
const Y_EAVE_W = 82.80;
const Y_RIDGE = 87.20;
const Y_PEAK = 87.48;
const Y_CHIM_S = 88.90;
const Y_COURT = 73.52;
const Y_SOFFIT = 76.25;
const Y_ROOF68 = 82.65;
const Y_PAR68 = 83.05;
const Y_NECK_ROOF = 82.35;
const Y_NECK_PAR = 82.70;
const Y_NPORCH = 77.75;

// Shared 1925 plan footprint coordinates in local (t, e).
const T_1925_N = 2.75, T_NG = 10.55, T_SG = 17.25, T_1925_S = 24.35;
const E_SG = 0.85, T_DOOR = 15.50, T_SE = 15.55;
const E_E25 = 13.30, E_SE = 14.50;
const E_PAV0 = 4.10, E_PAV1 = 11.20, T_PAV = 27.10;

// Site boundary centerlines in local (t, e): 17th Ave NE sidewalk (w=2.5), NE 45th St sidewalk (w=2.5), east alley (w=4.2).
const swE = (t: number) => -10.603 - 0.0341 * t;
const sw45T = (e: number) => 31.322 + 0.0159 * e;
const alleyE = (t: number) => 26.609 - 0.0266 * t;
// Temporary keep-alive for noUnusedLocals until Passes 2–4 consume these shared constants (remove in Pass 4).

type Pt = [number, number];
type WinStyle = 'stone' | 'quoin' | 'hood' | 'ornate' | 'plain' | 'modern' | 'basement' | 'voussoir' | 'rear';
interface Win {
  s: number; w: number; y0: number; y1: number;
  cols?: number; rows?: number; transom?: number;
  colFrac?: number[];
  fineGrid?: [number, number];
  blind?: boolean;
  style?: WinStyle; lit?: boolean; stoneMullion?: boolean;
  arch?: number;
}

const rectCCW = (s0: number, s1: number, y0: number, y1: number): Pt[] => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];
const rectCW = (s0: number, s1: number, y0: number, y1: number): Pt[] => [[s0, y0], [s0, y1], [s1, y1], [s1, y0]];

/** Four-centered / soft Tudor arch outline, CW from bottom-left over crown to bottom-right. */
function archCW(c: number, hw: number, y0: number, ys: number, rise: number, n = 10): Pt[] {
  const out: Pt[] = [[c - hw, y0]];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (1 - i / n);
    const x = Math.cos(a) * hw;
    // Slight vertical fullness near the haunches gives a Tudor-round arch silhouette.
    const y = ys + Math.pow(Math.max(0, Math.sin(a)), 0.78) * rise;
    out.push([c + x, y]);
  }
  out.push([c + hw, y0]);
  return out;
}

/** Upright wall plane: s runs left-to-right when viewed from outside, o runs outward. */
class Wall {
  readonly L: number;
  readonly st: number; readonly se: number;
  readonly nt: number; readonly ne: number;
  readonly wn: V3; readonly wux: number; readonly wuz: number;
  constructor(public g: Geo, public t0: number, public e0: number, t1: number, e1: number, public base = Y_F1) {
    const dt = t1 - t0, de = e1 - e0;
    this.L = Math.hypot(dt, de);
    this.st = dt / this.L; this.se = de / this.L;
    // With (e, y, t) right-handed, outward normal = right x up = (se, 0, st) x (0, 1, 0) = (-st, 0, se) in (e, y, t).
    this.nt = this.se; this.ne = -this.st;
    this.wn = toN(this.nt, this.ne);
    this.wux = UX * this.st + EX * this.se;
    this.wuz = UZ * this.st + EZ * this.se;
  }
  pt(s: number, o = 0): [number, number] { return toW(this.t0 + this.st * s + this.nt * o, this.e0 + this.se * s + this.ne * o); }
  p(s: number, y: number, o = 0): V3 { const q = this.pt(s, o); return [q[0], y, q[1]]; }
  face(out: Pt[], holes: Pt[][], o = 0) {
    const v2 = (r: Pt[]) => r.map(q => new THREE.Vector2(q[0], q[1]));
    const all = [...out, ...holes.flat()];
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v2(out), holes.map(v2))) {
      const A = all[i], B = all[j], C = all[k];
      this.g.tri(this.p(A[0], A[1], o), this.p(B[0], B[1], o), this.p(C[0], C[1], o), this.wn,
        [A[0], A[1] - this.base, B[0], B[1] - this.base, C[0], C[1] - this.base]);
    }
  }
  /** Extrudes a ribbon between depths o0 and o1 along r; side = 1 faces inward (reveal), -1 outward. */
  band(r: Pt[], o0: number, o1: number, side: number, close = false) {
    let cx = 0, cy = 0;
    for (const q of r) { cx += q[0] / r.length; cy += q[1] / r.length; }
    let u = 0;
    const lim = r.length + (close ? 1 : 0);
    for (let i = 0; i + 1 < lim; i++) {
      const A = r[i], B = r[(i + 1) % r.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (l < 1e-3) continue;
      let a = -(B[1] - A[1]) / l, b = (B[0] - A[0]) / l;
      if ((a * (cx - A[0]) + b * (cy - A[1])) * side < 0) { a = -a; b = -b; }
      const n: V3 = [a * this.wux, b, a * this.wuz];
      const d = Math.abs(o1 - o0);
      this.g.quad(this.p(A[0], A[1], o0), this.p(B[0], B[1], o0), this.p(B[0], B[1], o1), this.p(A[0], A[1], o1),
        n, [u, 0, u + l, 0, u + l, d, u, d]);
      u += l;
    }
  }
  bar(s: number, y0: number, w: number, h: number, o: number, d: number) {
    const q = this.pt(s, o);
    this.g.box(q[0], y0, q[1], w, h, d, this.wux, this.wuz, true);
  }
  /** Moulded band around an open CW arch outline (bottom-left -> crown -> bottom-right). */
  archTrim(r: Pt[], w: number, o0: number, o1: number) {
    const n = r.length;
    const big = r.map((q, i): Pt => {
      if (i === 0) return [q[0] - w, q[1]];
      if (i === n - 1) return [q[0] + w, q[1]];
      const a = r[i - 1], b = r[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [q[0] - (b[1] - a[1]) / l * w, q[1] + (b[0] - a[0]) / l * w];
    });
    this.face([...r, ...big.slice().reverse()], [], o1);
    this.band(big, o0, o1, -1);
    this.band(r, o0, o1, 1);
  }
  /** Draws a wall polygon with recessed glazed windows, frames, mullions and stone trim. */
  build(out: Pt[], mat: number, col: V3, wins: Win[], o = 0, depth = 0.2) {
    const g = this.g;
    const holes = wins.map(w => w.arch
      ? archCW(w.s, w.w / 2, w.y0, w.y1 - w.arch, w.arch, w.style === 'voussoir' ? 10 : 8)
      : rectCW(w.s - w.w / 2, w.s + w.w / 2, w.y0, w.y1));
    g.set(mat, col);
    this.face(out, holes, o);
    wins.forEach((w, idx) => {
      const h = w.y1 - w.y0, hw = w.w / 2, st = w.style ?? 'stone', hole = holes[idx];
      const rec = st === 'basement' ? 0.14 : depth;
      const ys = w.y1 - (w.arch ?? 0);
      const archY = (sx: number) => {
        if (!w.arch) return w.y1;
        const nx = Math.max(-1, Math.min(1, (sx - w.s) / hw));
        return ys + Math.pow(Math.sqrt(Math.max(0, 1 - nx * nx)), 0.78) * w.arch;
      };
      // Reveal lining
      if (st === 'stone' || st === 'quoin' || st === 'ornate') g.set(P('concrete'), STONE_D);
      else if (st === 'modern') g.set(P('concrete'), FASCIA_68);
      else g.set(mat, st === 'basement' ? [58, 60, 63] : BRICK_25D);
      this.band(hole, o - rec, o, 1, true);
      // Interior-mapped glass pane (+ optional partially drawn light-gray interior blind)
      const a = this.pt(w.s - hw, o - rec + 0.01), b = this.pt(w.s + hw, o - rec + 0.01);
      g.set(GLASS, FRAME, w.w, h, w.lit ? 3 : 2);
      g.wall(a[0], a[1], b[0], b[1], w.y0, w.y1, this.wn[0], this.wn[2], w.y0);
      if (w.blind) {
        const by1 = ys - 0.04, by0 = w.y0 + (by1 - w.y0) * 0.22;
        if (by1 > by0 + 0.08) {
          g.set(P('concrete'), [168, 166, 158]);
          this.face(rectCCW(w.s - hw + 0.03, w.s + hw - 0.03, by0, by1), [], o - rec + 0.022);
          g.set(P('concrete'), [122, 120, 114]);
          this.bar(w.s, by0, w.w - 0.06, 0.028, o - rec + 0.026, 0.016);
        }
      }
      // Dark outer sash, mullions, transom and thin muntins
      const fo = o - rec + 0.045;
      g.set(P('metal'), FRAME);
      const ft = st === 'voussoir' ? 0.042 : 0.05;
      this.bar(w.s, w.y0, w.w, ft, fo, 0.065);
      if (!w.arch) this.bar(w.s, w.y1 - ft, w.w, ft, fo, 0.065);
      this.bar(w.s - hw + ft / 2, w.y0, ft, ys - w.y0, fo, 0.065);
      this.bar(w.s + hw - ft / 2, w.y0, ft, ys - w.y0, fo, 0.065);
      const fracs = w.colFrac && w.colFrac.length > 0 ? w.colFrac : Array.from({ length: w.cols ?? 1 }, () => 1);
      const fSum = fracs.reduce((p, q) => p + q, 0) || 1;
      const edges: number[] = [w.s - hw];
      let acc = 0;
      for (const f of fracs) { acc += f / fSum; edges.push(w.s - hw + w.w * acc); }
      for (let c = 1; c < edges.length - 1; c++) {
        const sx = edges[c], mh = archY(sx) - w.y0;
        if (w.stoneMullion) {
          g.set(P('concrete'), STONE_D);
          this.bar(sx, w.y0, 0.072, mh, o - rec * 0.48, rec * 0.74);
          g.set(P('concrete'), FRAME);
          this.bar(sx - 0.048, w.y0, 0.028, mh, fo + 0.004, 0.055);
          this.bar(sx + 0.048, w.y0, 0.028, mh, fo + 0.004, 0.055);
          g.set(P('metal'), FRAME);
        } else {
          this.bar(sx, w.y0, st === 'voussoir' ? 0.05 : 0.068, mh, fo + 0.008, 0.072);
        }
      }
      if (w.transom) {
        if (w.stoneMullion) {
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.transom - 0.034, w.w, 0.068, o - rec * 0.50, rec * 0.72);
          g.set(P('metal'), FRAME);
        } else {
          this.bar(w.s, w.transom - 0.03, w.w, 0.06, fo + 0.008, 0.072);
        }
      }
      const rows = w.rows ?? 1;
      const topY = w.transom ?? ys;
      for (let r = 1; r < rows; r++) {
        this.bar(w.s, w.y0 + ((topY - w.y0) * r) / rows - 0.016, w.w, 0.032, fo + 0.005, 0.04);
      }
      // Optional fine leaded-glass muntin grid (~0.022 m dark bars)
      const fg = w.fineGrid ?? (st === 'voussoir' ? [3, 4] : undefined);
      if (fg) {
        const [gc, gr] = fg;
        g.set(P('metal'), FRAME);
        for (let c = 0; c < edges.length - 1; c++) {
          const x0 = edges[c], x1 = edges[c + 1];
          for (let i = 1; i < gc; i++) {
            const mx = x0 + ((x1 - x0) * i) / gc;
            this.bar(mx, w.y0, 0.022, Math.max(0.05, archY(mx) - w.y0 - 0.015), fo + 0.002, 0.026);
          }
        }
        for (let j = 1; j < gr; j++) {
          this.bar(w.s, w.y0 + ((topY - w.y0) * j) / gr - 0.011, w.w - ft, 0.022, fo + 0.002, 0.026);
        }
        if (w.transom && ys - w.transom > 0.42) {
          this.bar(w.s, (w.transom + ys) / 2 - 0.011, w.w - ft, 0.022, fo + 0.002, 0.026);
        }
        if (w.arch) {
          if (!w.transom || Math.abs(w.transom - ys) > 0.12) {
            this.bar(w.s, ys - 0.011, w.w - ft, 0.022, fo + 0.002, 0.026);
          }
          const ar = Math.max(1, Math.round(w.arch / 0.32));
          for (let j = 1; j < ar; j++) {
            const sr = Math.pow(j / ar, 1 / 0.78);
            const ahw = hw * Math.sqrt(Math.max(0, 1 - sr * sr)) - ft * 0.5;
            if (ahw > 0.08) this.bar(w.s, ys + (w.arch * j) / ar - 0.011, ahw * 2, 0.022, fo + 0.002, 0.026);
          }
        }
      }
      if (w.arch) {
        g.set(P('metal'), FRAME);
        const segs = st === 'voussoir' ? 10 : 8;
        const inner = archCW(w.s, Math.max(0.05, hw - ft), w.y0, ys, Math.max(0.02, w.arch - ft), segs).slice(1, -1);
        this.archTrim(inner, ft, fo - 0.02, fo + 0.03);
      }
      // Exterior trim
      if (st === 'stone' || st === 'quoin' || st === 'ornate') {
        const tw = 0.115;
        g.set(P('concrete'), STONE_D);
        this.bar(w.s, w.y0 - 0.105, w.w + tw * 2 + 0.08, 0.105, o + 0.025, 0.13);
        g.set(P('concrete'), STONE);
        if (w.arch) {
          this.archTrim(hole, tw, o - 0.01, o + 0.055);
        } else {
          this.bar(w.s, w.y1, w.w + tw * 2 + 0.04, 0.13, o + 0.025, 0.07);
          for (const sg of [-1, 1]) {
            this.bar(w.s + sg * (hw + tw / 2), w.y0, tw, h, o + 0.022, 0.06);
            if (st === 'quoin') {
              const nq = Math.max(2, Math.floor(h / 0.38));
              for (let q = 0; q < nq; q += 2) {
                const qy = w.y0 + (q + 0.16) * (h / nq), qh = Math.min(0.20, (h / nq) * 0.68);
                this.bar(w.s + sg * (hw + tw + 0.038), qy, 0.075, qh, o + 0.02, 0.055);
              }
            }
          }
        }
        if (st === 'ornate') {
          // Carved cast-stone pediment/crest & scrolls above the center 3rd-floor north-gable window.
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.y1 + 0.13, w.w + 0.38, 0.085, o + 0.045, 0.11);
          g.set(P('concrete'), STONE);
          this.bar(w.s, w.y1 + 0.215, w.w * 0.72, 0.32, o + 0.042, 0.10);
          this.bar(w.s, w.y1 + 0.535, w.w * 0.38, 0.22, o + 0.045, 0.10);
          g.set(P('concrete'), STONE_D);
          this.bar(w.s, w.y1 + 0.27, w.w * 0.36, 0.22, o + 0.075, 0.06);
          for (const sg of [-1, 1]) {
            g.set(P('concrete'), STONE);
            this.bar(w.s + sg * (hw + 0.11), w.y1 + 0.215, 0.12, 0.20, o + 0.04, 0.09);
            this.bar(w.s + sg * (hw + tw + 0.035), w.y1 - 0.12, 0.07, 0.16, o + 0.02, 0.055);
          }
        }
      } else if (st === 'voussoir') {
        g.set(P('concrete'), STONE_D);
        this.bar(w.s, w.y0 - 0.085, w.w + 0.14, 0.085, o + 0.025, 0.12);
        if (w.arch) {
          const rise = w.arch, vh = 0.21;
          const aPt = (u: number): Pt => {
            const ang = Math.PI * (1 - u);
            return [w.s + Math.cos(ang) * hw, ys + Math.pow(Math.max(0, Math.sin(ang)), 0.78) * rise];
          };
          const aN = (u: number): Pt => {
            const pA = aPt(Math.max(0, u - 0.015)), pB = aPt(Math.min(1, u + 0.015));
            const l = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]) || 1;
            return [-(pB[1] - pA[1]) / l, (pB[0] - pA[0]) / l];
          };
          const nv = Math.max(9, Math.round((Math.PI * hw) / 0.13) | 1);
          for (let i = 0; i < nv; i++) {
            const u0 = (i + 0.08) / nv, u1 = (i + 0.92) / nv;
            const p0 = aPt(u0), p1 = aPt(u1), n0 = aN(u0), n1 = aN(u1);
            const q0: Pt = [p0[0] + n0[0] * vh, p0[1] + n0[1] * vh];
            const q1: Pt = [p1[0] + n1[0] * vh, p1[1] + n1[1] * vh];
            g.set(P('brickold'), i % 2 === 0 ? BRICK_25D : [78, 55, 39]);
            this.face([p0, p1, q1, q0], [], o + 0.03);
            this.band([p0, q0, q1, p1], o - 0.005, o + 0.03, -1, true);
          }
        } else {
          g.set(P('brickold'), BRICK_25D);
          this.bar(w.s, w.y1, w.w + 0.14, 0.20, o + 0.016, 0.045);
        }
      } else if (st === 'rear') {
        g.set(P('concrete'), STONE_D);
        this.bar(w.s, w.y0 - 0.085, w.w + 0.12, 0.085, o + 0.022, 0.11);
        g.set(P('brickold'), BRICK_25D);
        this.bar(w.s, w.y1, w.w + 0.14, 0.19, o + 0.015, 0.04);
      } else if (st === 'hood') {
        g.set(P('concrete'), STONE_D);
        this.bar(w.s, w.y0 - 0.095, w.w + 0.16, 0.095, o + 0.025, 0.12);
        g.set(P('concrete'), HOOD_D);
        this.bar(w.s, w.y1 + 0.01, w.w + 0.24, 0.105, o + 0.04, 0.11);
        for (const sg of [-1, 1]) this.bar(w.s + sg * (hw + 0.08), w.y1 - 0.12, 0.085, 0.15, o + 0.038, 0.10);
      } else if (st === 'modern') {
        g.set(P('concrete'), FASCIA_68);
        this.bar(w.s, w.y0 - 0.10, w.w + 0.14, 0.10, o + 0.04, 0.14);
        this.bar(w.s, w.y1, w.w + 0.18, 0.18, o + 0.07, 0.20);
      } else if (st === 'plain') {
        g.set(P('concrete'), STONE_D);
        this.bar(w.s, w.y0 - 0.085, w.w + 0.12, 0.085, o + 0.022, 0.11);
      }
    });
  }
}

/** Creates a CanvasTexture when running in a browser; returns null during Node SSR tests. */
function makeTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  draw(x, w, h);
  const t = still(new THREE.CanvasTexture(c));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Draws a classic heraldic shield silhouette centered at (cx, cy). */
function shieldPath(x: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  x.beginPath();
  x.moveTo(cx - w / 2, cy - h * 0.48);
  x.lineTo(cx + w / 2, cy - h * 0.48);
  x.lineTo(cx + w / 2, cy + h * 0.02);
  x.quadraticCurveTo(cx + w * 0.44, cy + h * 0.34, cx, cy + h * 0.52);
  x.quadraticCurveTo(cx - w * 0.44, cy + h * 0.34, cx - w / 2, cy + h * 0.02);
  x.closePath();
}

/** Carved cast-stone SAE coat-of-arms relief texture for the panel above the front door. */
function stoneCrestTex(): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, w, h) => {
    x.fillStyle = '#7d725e';
    x.fillRect(0, 0, w, h);
    // Deep recessed weathered stone niche shadow calibrated to STONE = [150,138,116] (#968a74)
    x.strokeStyle = '#473e2f'; x.lineWidth = 12; x.strokeRect(8, 8, w - 16, h - 16);
    x.strokeStyle = '#9b8f78'; x.lineWidth = 4; x.strokeRect(18, 18, w - 36, h - 36);
    // Flowing carved acanthus mantling scrolls framing the shield
    for (const sg of [-1, 1]) {
      x.save();
      x.translate(w / 2, h / 2);
      x.scale(sg, 1);
      for (const [px, py, rx, ry, rot] of [
        [68, -42, 30, 18, -0.5], [82, -8, 28, 20, 0.3], [78, 30, 26, 18, -0.4],
        [58, 62, 24, 15, 0.5], [44, -68, 26, 16, -0.2],
      ]) {
        x.fillStyle = '#42392b';
        x.beginPath(); x.ellipse(px + 4, py + 6, rx, ry, rot, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#9f927a';
        x.beginPath(); x.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2); x.fill();
        x.strokeStyle = '#564b39'; x.lineWidth = 3.5; x.stroke();
      }
      x.restore();
    }
    // Helm & crest crown
    x.fillStyle = '#433a2c'; x.beginPath(); x.ellipse(131, 58, 30, 24, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#a4977f'; x.beginPath(); x.ellipse(128, 52, 28, 22, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#524837'; x.lineWidth = 3.5; x.stroke();
    // Main shield with strong carved drop shadow and quartered relief
    shieldPath(x, 133, 137, 118, 132); x.fillStyle = '#3b3326'; x.fill();
    shieldPath(x, 128, 130, 116, 130); x.fillStyle = '#a4977f'; x.fill();
    x.lineWidth = 6; x.strokeStyle = '#524837'; x.stroke();
    shieldPath(x, 128, 130, 92, 104); x.fillStyle = '#877b66'; x.fill();
    x.strokeStyle = '#4c4232'; x.lineWidth = 4; x.stroke();
    // Quartering cross and center escutcheon
    x.fillStyle = '#a99c84';
    x.fillRect(121, 78, 14, 102);
    x.fillRect(82, 122, 92, 13);
    x.fillStyle = '#564b39';
    for (const [qx, qy] of [[102, 102], [154, 102], [104, 152], [152, 152]]) {
      x.beginPath(); x.arc(qx, qy, 9, 0, Math.PI * 2); x.fill();
    }
    shieldPath(x, 128, 129, 34, 38); x.fillStyle = '#ada088'; x.fill();
    x.lineWidth = 3.5; x.strokeStyle = '#453c2d'; x.stroke();
    // Ribbon scroll at base
    x.fillStyle = '#9d9078'; x.strokeStyle = '#494030'; x.lineWidth = 3.5;
    x.beginPath(); x.roundRect(44, 202, 168, 24, 8); x.fill(); x.stroke();
    x.fillStyle = '#3a3224'; x.font = 'bold 16px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Σ  Α  Ε', 128, 215);
  });
}

/** Carved square cast-stone relief plaque on the 2-story canted bay window. */
function bayPlaqueTex(): THREE.CanvasTexture | null {
  return makeTex(128, 128, (x, w, h) => {
    x.fillStyle = '#968a74'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#544a38'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    x.strokeStyle = '#a89b83'; x.lineWidth = 3; x.strokeRect(18, 18, w - 36, h - 36);
    x.fillStyle = '#7a705c'; x.fillRect(22, 22, w - 44, h - 44);
    // Stylized Tudor quatrefoil / rosette medallion
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      x.fillStyle = '#a2957d';
      x.beginPath(); x.arc(64 + Math.cos(a) * 18, 64 + Math.sin(a) * 18, 14, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#524837'; x.lineWidth = 3; x.stroke();
    }
    x.fillStyle = '#aba088';
    x.beginPath(); x.arc(64, 64, 12, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#4c4232'; x.lineWidth = 3; x.stroke();
  });
}

/** Aug 2025 warm honey-oak vertical-plank arched west front door (peep window upper-right, iron pull left). */
function frontDoorTex(): THREE.CanvasTexture | null {
  return makeTex(256, 448, (x, w, h) => {
    const R = new Rng(2025);
    x.fillStyle = '#9A6536'; x.fillRect(0, 0, w, h);
    const shades = ['#915d30', '#a16b3a', '#966233', '#a56f3e', '#8e5b2e', '#9d6838', '#946032'];
    const np = 7, pw = w / np;
    for (let i = 0; i < np; i++) {
      const px = i * pw;
      x.fillStyle = shades[i]; x.fillRect(px, 0, pw, h);
      // Subtle vertical oak grain fibers
      for (let g = 0; g < 18; g++) {
        const gx = px + 3 + R.n() * (pw - 5);
        const gy = R.n() * h * 0.4, gl = h * (0.35 + R.n() * 0.65);
        x.fillStyle = g % 3 === 0 ? 'rgba(214,158,96,0.09)' : 'rgba(66,36,14,0.11)';
        x.fillRect(gx, gy, 1 + R.n() * 1.4, gl);
      }
      // Dark plank seam + faint warm bevel edge
      x.fillStyle = '#3c210d'; x.fillRect(px, 0, 3, h);
      x.fillStyle = 'rgba(255,222,175,0.08)'; x.fillRect(px + 3, 0, 2.5, h);
    }
    // Soft recessed-portal shading and subtle bottom weathering
    const gr = x.createRadialGradient(w / 2, h * 0.50, 36, w / 2, h * 0.50, h * 0.58);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(24,12,4,0.38)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    const bg = x.createLinearGradient(0, h - 42, 0, h);
    bg.addColorStop(0, 'rgba(20,10,4,0)');
    bg.addColorStop(1, 'rgba(20,10,4,0.32)');
    x.fillStyle = bg; x.fillRect(0, h - 42, w, 42);
    // Small dark rectangular upper-right peep window
    const wx = 162, wy = 148, ww = 34, wh = 48;
    x.fillStyle = 'rgba(20,10,4,0.35)'; x.fillRect(wx - 3, wy - 2, ww + 8, wh + 8);
    x.fillStyle = '#261a12'; x.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    x.fillStyle = '#121518'; x.fillRect(wx, wy, ww, wh);
    x.fillStyle = 'rgba(180,200,215,0.12)';
    x.beginPath(); x.moveTo(wx + 3, wy + 3); x.lineTo(wx + 19, wy + 3); x.lineTo(wx + 3, wy + 24); x.closePath(); x.fill();
    // Long vertical dark-iron pull & small lock cylinder on the left
    x.fillStyle = 'rgba(20,10,4,0.38)'; x.fillRect(45, 206, 11, 138);
    x.fillStyle = '#1f1d1b';
    x.fillRect(36, 204, 16, 16);
    x.fillRect(36, 326, 16, 16);
    x.fillRect(40, 204, 9, 138);
    x.fillStyle = '#3b3733'; x.fillRect(41, 210, 3, 126);
    x.fillStyle = '#1f1d1b'; x.beginPath(); x.arc(44, 184, 7, 0, Math.PI * 2); x.fill();
  });
}

/** Painted gold-and-purple SAE crest mural under the 1968 north wing courtyard overhang. */
function courtyardCrestTex(): THREE.CanvasTexture | null {
  return makeTex(256, 300, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    // Sweeping acanthus-leaf heraldic mantling in muted antique gold and deep purple
    const leaf = (pts: [number, number][], fill: string) => {
      x.beginPath();
      x.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i + 1 < pts.length; i += 2) x.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      x.closePath();
      x.fillStyle = fill; x.fill();
      x.strokeStyle = '#c8a038'; x.lineWidth = 1.6; x.stroke();
    };
    for (const sg of [-1, 1]) {
      x.save(); x.translate(w / 2, 148); x.scale(sg, 1);
      leaf([[18, -82], [68, -102], [86, -68], [62, -52], [44, -60], [28, -68], [18, -82]], '#b58d2c');
      leaf([[34, -60], [92, -64], [108, -24], [78, -14], [58, -32], [42, -42], [34, -60]], '#301954');
      leaf([[48, -28], [106, -24], [102, 18], [76, 20], [60, 0], [50, -14], [48, -28]], '#be9632');
      leaf([[50, 8], [102, 22], [88, 62], [64, 54], [56, 30], [50, 18], [50, 8]], '#301954');
      leaf([[42, 42], [84, 62], [62, 92], [38, 82], [36, 62], [38, 50], [42, 42]], '#b58d2c');
      x.restore();
    }
    // Gold helm, torse and small crest above shield
    x.fillStyle = '#bd9430';
    x.beginPath(); x.ellipse(128, 68, 22, 18, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#301954'; x.fillRect(108, 48, 40, 6);
    x.fillStyle = '#c8a038'; x.beginPath(); x.moveTo(116, 48); x.lineTo(122, 26); x.lineTo(136, 30); x.lineTo(140, 48); x.closePath(); x.fill();
    // Shield border & quarters
    shieldPath(x, 128, 154, 114, 134); x.fillStyle = '#281447'; x.fill();
    x.lineWidth = 4.5; x.strokeStyle = '#c59d36'; x.stroke();
    x.save();
    shieldPath(x, 128, 154, 90, 106); x.clip();
    x.fillStyle = '#bf9630'; x.fillRect(75, 95, 53, 59);
    x.fillStyle = '#d4cec0'; x.fillRect(128, 95, 53, 59);
    x.fillStyle = '#d4cec0'; x.fillRect(75, 154, 53, 62);
    x.fillStyle = '#bf9630'; x.fillRect(128, 154, 53, 62);
    x.fillStyle = '#301954'; x.beginPath(); x.moveTo(128, 95); x.lineTo(181, 148); x.lineTo(181, 128); x.lineTo(148, 95); x.closePath(); x.fill();
    x.fillStyle = '#8f2c23';
    for (const [cx, cy] of [[96, 118], [112, 118], [104, 134]]) { x.fillRect(cx - 5, cy - 2, 10, 4); x.fillRect(cx - 2, cy - 5, 4, 10); }
    x.fillStyle = '#b6b1a6'; x.fillRect(122, 95, 12, 120); x.fillRect(75, 148, 106, 12);
    x.restore();
    shieldPath(x, 128, 154, 28, 34); x.fillStyle = '#1b1426'; x.fill();
    x.lineWidth = 2.5; x.strokeStyle = '#cfa740'; x.stroke();
    // Curved ribbon scroll banner
    x.fillStyle = '#281447'; x.strokeStyle = '#c59d36'; x.lineWidth = 3;
    x.beginPath();
    x.moveTo(32, 232); x.quadraticCurveTo(128, 252, 224, 232);
    x.lineTo(214, 264); x.quadraticCurveTo(128, 282, 42, 264);
    x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#d4ad46'; x.font = 'bold 19px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Σ  Α  Ε', 128, 256);
  });
}

/** Alpha-tested broadleaf foliage card texture matching src/world/trees.ts, optionally with pink rhododendron trusses. */
function foliageTex(withPink: boolean): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, n) => {
    const R = new Rng(withPink ? 4506 : 1925);
    x.clearRect(0, 0, n, n);
    for (let i = 0; i < 165; i++) {
      const a = R.r(0, Math.PI * 2), d = Math.sqrt(R.n()) * n * 0.42;
      const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, l = R.r(15, 26);
      const L = (withPink ? 20 : 23) + R.r(-6, 15);
      x.save(); x.translate(px, py); x.rotate(R.r(0, Math.PI * 2));
      x.fillStyle = `hsl(${(withPink ? 104 : 92) + R.r(-12, 16)},${34 + R.r(-8, 12)}%,${L}%)`;
      x.beginPath();
      x.moveTo(0, -l * 0.6); x.quadraticCurveTo(l * 0.46, -l * 0.08, 0, l * 0.6);
      x.quadraticCurveTo(-l * 0.46, -l * 0.08, 0, -l * 0.6);
      x.fill();
      x.strokeStyle = `hsla(88,38%,${L + 14}%,0.45)`; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, -l * 0.5); x.lineTo(0, l * 0.55); x.stroke();
      x.restore();
    }
    if (withPink) {
      // Rhododendron flower trusses (clusters of 5-petal rose-pink & blush blossoms)
      for (let t = 0; t < 11; t++) {
        const a = R.r(0, Math.PI * 2), d = Math.sqrt(R.n()) * n * 0.33;
        const tx = n / 2 + Math.cos(a) * d, ty = n / 2 + Math.sin(a) * d;
        for (let f = 0; f < 6; f++) {
          const fa = f * 1.05 + R.r(-0.2, 0.2), fd = f === 0 ? 0 : R.r(7, 13);
          const fx = tx + Math.cos(fa) * fd, fy = ty + Math.sin(fa) * fd, pl = R.r(6, 9);
          x.save(); x.translate(fx, fy); x.rotate(R.r(0, Math.PI * 2));
          x.fillStyle = `hsl(${336 + R.r(-8, 10)},${68 + R.r(-12, 14)}%,${62 + R.r(-10, 18)}%)`;
          for (let p = 0; p < 5; p++) {
            x.rotate(1.2566);
            x.beginPath(); x.ellipse(0, pl * 0.55, pl * 0.38, pl * 0.55, 0, 0, Math.PI * 2); x.fill();
          }
          x.fillStyle = '#f8e6ec'; x.beginPath(); x.arc(0, 0, 2, 0, Math.PI * 2); x.fill();
          x.restore();
        }
      }
    }
  });
}

/** Small courtyard wall letters ("ΣΑΕ") painted in muted gold-cream beside the crest. */
function courtLettersTex(): THREE.CanvasTexture | null {
  return makeTex(256, 96, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.font = 'bold 72px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#d8c89e'; x.fillText('Σ Α Ε', w / 2, h / 2 + 2);
  });
}

/** Custom-painted 4x8 ft SAE dye (beer die) tabletop: purple/gold field, midline, crest & 4 corner cup rings. */
function dyeTableTex(): THREE.CanvasTexture | null {
  return makeTex(512, 1024, (x, w, h) => {
    // Rich royal-purple sealed plywood base with subtle diagonal racing stripes
    x.fillStyle = '#2b1650'; x.fillRect(0, 0, w, h);
    x.save();
    x.fillStyle = '#361d63';
    for (let i = -h; i < w + h; i += 140) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 58, 0); x.lineTo(i + 58 - h * 0.35, h); x.lineTo(i - h * 0.35, h); x.closePath(); x.fill();
    }
    x.restore();
    // Subtle dark wood-edge vignette
    const vg = x.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 580);
    vg.addColorStop(0, 'rgba(255,230,170,0.06)');
    vg.addColorStop(1, 'rgba(10,4,20,0.34)');
    x.fillStyle = vg; x.fillRect(0, 0, w, h);
    // Double gold and cream outer border
    x.strokeStyle = '#d6ae42'; x.lineWidth = 18; x.strokeRect(20, 20, w - 40, h - 40);
    x.strokeStyle = '#f0ece1'; x.lineWidth = 5; x.strokeRect(38, 38, w - 76, h - 76);
    // Center dividing line (classic dye-table midline)
    x.fillStyle = '#f0ece1'; x.fillRect(38, h / 2 - 5, w - 76, 10);
    x.fillStyle = '#d6ae42'; x.fillRect(38, h / 2 - 14, w - 76, 4); x.fillRect(38, h / 2 + 10, w - 76, 4);
    // Center medallion with bold Σ Α Ε and 4506
    x.beginPath(); x.arc(w / 2, h / 2, 126, 0, Math.PI * 2);
    x.fillStyle = '#200f3d'; x.fill();
    x.lineWidth = 10; x.strokeStyle = '#d6ae42'; x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, 108, 0, Math.PI * 2);
    x.lineWidth = 3; x.strokeStyle = '#f0ece1'; x.stroke();
    x.fillStyle = '#e5c158'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 64px Georgia, serif'; x.fillText('Σ Α Ε', w / 2, h / 2 - 8);
    x.fillStyle = '#f0ece1'; x.font = 'bold 22px sans-serif'; x.fillText('4506 · EST. 1906', w / 2, h / 2 + 48);
    // End-zone diamond accents & "DYE" wordmarks (oriented toward each team)
    for (const [cy, rot] of [[210, 0], [h - 210, Math.PI]] as const) {
      x.save(); x.translate(w / 2, cy); x.rotate(rot);
      x.strokeStyle = 'rgba(214,174,66,0.65)'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(0, -48); x.lineTo(96, 0); x.lineTo(0, 48); x.lineTo(-96, 0); x.closePath(); x.stroke();
      x.fillStyle = 'rgba(240,236,225,0.88)'; x.font = 'bold 20px Georgia, serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('WA ALPHA', 0, 1);
      x.restore();
    }
    // Four corner cup target rings (matches the 4 red party cups)
    for (const cx of [78, w - 78]) for (const cy of [82, h - 82]) {
      x.beginPath(); x.arc(cx, cy, 34, 0, Math.PI * 2);
      x.fillStyle = 'rgba(214,174,66,0.16)'; x.fill();
      x.lineWidth = 5; x.strokeStyle = '#d6ae42'; x.stroke();
      x.beginPath(); x.arc(cx, cy, 24, 0, Math.PI * 2);
      x.lineWidth = 2.5; x.strokeStyle = '#f0ece1'; x.stroke();
    }
  });
}

/** Front facade banner for the upper-deck DJ booth (dark matte cloth with gold/purple equalizer & ΣΑΕ). */
function djFacadeTex(): THREE.CanvasTexture | null {
  return makeTex(512, 256, (x, w, h) => {
    x.fillStyle = '#14121c'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#5a3899'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    // Subtle stylized equalizer bars along the bottom
    const bars = [3, 6, 9, 5, 11, 8, 13, 10, 7, 12, 14, 9, 6, 11, 8, 13, 7, 10, 5, 4];
    const bw = (w - 80) / bars.length;
    bars.forEach((v, i) => {
      const bh = v * 7.5, bx = 40 + i * bw + 3;
      const gr = x.createLinearGradient(0, h - 24 - bh, 0, h - 24);
      gr.addColorStop(0, i % 3 === 0 ? '#22d3ee' : '#e8c547');
      gr.addColorStop(1, '#5b2d9e');
      x.fillStyle = gr; x.fillRect(bx, h - 24 - bh, bw - 6, bh);
    });
    x.fillStyle = '#e8c547'; x.font = 'bold 66px Georgia, serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Σ Α Ε', w / 2, 82);
  });
}

/** Glowing dual-deck waveform screen for the DJ's laptop. */
function djScreenTex(): THREE.CanvasTexture | null {
  return makeTex(256, 160, (x, w, h) => {
    x.fillStyle = '#0e111a'; x.fillRect(0, 0, w, h);
    const R = new Rng(128);
    for (const [cy, col] of [[38, '#22d3ee'], [76, '#f59e0b']] as const) {
      x.fillStyle = col;
      for (let i = 10; i < w - 10; i += 4) {
        const amp = 4 + R.n() * 14;
        x.fillRect(i, cy - amp, 2.5, amp * 2);
      }
    }
    x.fillStyle = '#ffffff'; x.fillRect(w / 2 - 1, 14, 2, 82);
    for (const [cx, col] of [[68, '#22d3ee'], [188, '#a855f7']] as const) {
      x.strokeStyle = col; x.lineWidth = 5;
      x.beginPath(); x.arc(cx, 128, 20, 0, Math.PI * 2); x.stroke();
    }
  });
}

/** Warm honey-oak vertical-plank arched south pavilion door (NE 45th St, Sep 2025). */
function southDoorTex(): THREE.CanvasTexture | null {
  return makeTex(256, 448, (x, w, h) => {
    const R = new Rng(1925);
    x.fillStyle = '#9A6536';
    x.fillRect(0, 0, w, h);
    const shades = ['#925e31', '#a36d3c', '#986334', '#a77140', '#8f5c2f', '#9f6a39', '#956132'];
    const np = 7, pw = w / np;
    for (let i = 0; i < np; i++) {
      const px = i * pw;
      x.fillStyle = shades[i];
      x.fillRect(px, 0, pw, h);
      for (let g = 0; g < 18; g++) {
        const gx = px + 3 + R.n() * (pw - 5);
        const gy = R.n() * h * 0.4, gl = h * (0.35 + R.n() * 0.65);
        x.fillStyle = g % 3 === 0 ? 'rgba(218,164,102,0.10)' : 'rgba(62,33,12,0.12)';
        x.fillRect(gx, gy, 1 + R.n() * 1.4, gl);
      }
      x.fillStyle = '#3b200c';
      x.fillRect(px, 0, 2.8, h);
      x.fillStyle = 'rgba(255,224,178,0.08)';
      x.fillRect(px + 2.8, 0, 2.2, h);
    }
    // Subtle recessed-arch vignette & top/side weathering
    const gr = x.createRadialGradient(w / 2, h * 0.50, 38, w / 2, h * 0.50, h * 0.58);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(22,11,4,0.36)');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);

    // Subtle weathered metallic/carved Σ Α Ε letters across the upper-middle
    x.save();
    x.font = 'bold 54px Georgia, "Times New Roman", serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const letters: [string, number][] = [['\u03A3', w * 0.25], ['\u0391', w * 0.50], ['\u0395', w * 0.75]];
    const ly = h * 0.36;
    for (const [ch, lx] of letters) {
      x.fillStyle = 'rgba(18,10,4,0.65)';
      x.fillText(ch, lx + 2.2, ly + 2.6);
      x.fillStyle = 'rgba(236,204,144,0.48)';
      x.fillText(ch, lx - 1.4, ly - 1.4);
      x.strokeStyle = 'rgba(224,190,130,0.35)';
      x.lineWidth = 2.2;
      x.strokeText(ch, lx, ly);
      const lg = x.createLinearGradient(lx, ly - 24, lx, ly + 24);
      lg.addColorStop(0, '#4b3a28');
      lg.addColorStop(0.5, '#3b2d1f');
      lg.addColorStop(1, '#2a1f15');
      x.fillStyle = lg;
      x.fillText(ch, lx, ly);
    }
    x.restore();

    // Left-side dark lockset, lever handle & deadbolt cylinder
    x.fillStyle = 'rgba(18,9,3,0.42)';
    x.fillRect(24, 214, 18, 56);
    x.fillStyle = '#1d1c1a';
    x.fillRect(22, 212, 16, 54);
    x.beginPath(); x.arc(30, 194, 7.5, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#363430';
    x.beginPath(); x.arc(30, 194, 3.2, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#171615';
    x.fillRect(26, 234, 26, 8);
    x.fillStyle = '#403d39';
    x.fillRect(27, 235, 23, 2.5);

    // Black bottom kickplate (~10% height) + thin weathered metal threshold edge
    const kh = Math.round(h * 0.10), ky = h - kh;
    x.fillStyle = 'rgba(18,9,3,0.35)';
    x.fillRect(0, ky - 4, w, 4);
    x.fillStyle = '#161719';
    x.fillRect(0, ky, w, kh);
    x.fillStyle = '#2d2f33';
    x.fillRect(0, ky, w, 2);
    x.fillStyle = '#8e9092';
    x.fillRect(0, h - 5, w, 5);
  }, true);
}

/** Seamless diagonal diamond-patterned (diaper-work) brick frieze matching BRICK_25. */
function diaperBrickTex(): THREE.CanvasTexture | null {
  const tex = makeTex(512, 128, (x, w, h) => {
    const R = new Rng(4506);
    // Weathered warm-gray mortar bed
    x.fillStyle = '#736452';
    x.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows; // 16 px per course
    const cols = 16, cw = w / cols; // 32 px half-brick (header) unit -> 2 full diamonds per 512 px
    const base = ['#674832', '#6e4e36', '#60432e', '#735239', '#634530', '#704f37'];
    const dark = ['#4d3423', '#543927', '#472f1f', '#593d2a'];
    const m = 2;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      // Alternating Flemish-like header/stretcher courses so diagonal dark headers form crisp diamonds
      const d = Math.abs((r % 8) - 3.5) - 0.5; // 3,2,1,0,0,1,2,3
      const di = Math.round(d);
      const isDark = (u: number) => {
        const k = ((u % 8) + 8) % 8;
        return k === di || k === (7 - di);
      };
      let u = 0;
      while (u < cols) {
        if (isDark(u)) {
          x.fillStyle = dark[Math.floor(R.n() * dark.length)];
          x.fillRect(u * cw + m * 0.5, y + m * 0.5, cw - m, rh - m);
          u += 1;
        } else if (u + 1 < cols && !isDark((u + 1) % cols) && (u + r) % 2 === 0) {
          x.fillStyle = base[Math.floor(R.n() * base.length)];
          x.fillRect(u * cw + m * 0.5, y + m * 0.5, cw * 2 - m, rh - m);
          u += 2;
        } else {
          x.fillStyle = base[Math.floor(R.n() * base.length)];
          x.fillRect(u * cw + m * 0.5, y + m * 0.5, cw - m, rh - m);
          u += 1;
        }
      }
    }
    // Fine brick-surface grain & subtle top/bottom contact shading
    for (let i = 0; i < 420; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(28,15,6,0.09)' : 'rgba(182,146,112,0.05)';
      x.fillRect(R.n() * w, R.n() * h, 2 + R.n() * 5, 1 + R.n() * 2);
    }
    const tg = x.createLinearGradient(0, 0, 0, 14);
    tg.addColorStop(0, 'rgba(24,14,6,0.28)');
    tg.addColorStop(1, 'rgba(24,14,6,0)');
    x.fillStyle = tg; x.fillRect(0, 0, w, 14);
    const bg = x.createLinearGradient(0, h - 10, 0, h);
    bg.addColorStop(0, 'rgba(24,14,6,0)');
    bg.addColorStop(1, 'rgba(24,14,6,0.22)');
    x.fillStyle = bg; x.fillRect(0, h - 10, w, 10);
  }, true);
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  return tex;
}

/** Generic parking/property notice signs for the 1968 wing (no real company names). */
function parkSignTex(kind: 'private' | 'tow' | 'reserved'): THREE.CanvasTexture | null {
  if (kind === 'private') {
    return makeTex(256, 176, (x, w, h) => {
      x.fillStyle = '#eceae4';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#1f2226';
      x.lineWidth = 8;
      x.strokeRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#1d2024';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'bold 38px sans-serif';
      x.fillText('PRIVATE', w / 2, 62);
      x.fillText('PROPERTY', w / 2, 106);
      x.font = 'bold 20px sans-serif';
      x.fillText('NO TRESPASSING', w / 2, 142);
    });
  }
  if (kind === 'tow') {
    return makeTex(256, 184, (x, w, h) => {
      x.fillStyle = '#eceef0';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#2d4478';
      x.lineWidth = 6;
      x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#2d4478';
      x.fillRect(12, 12, w - 24, 48);
      x.fillStyle = '#f2f4f7';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = 'bold 25px sans-serif';
      x.fillText('TOW-AWAY ZONE', w / 2, 37);
      x.fillStyle = '#22335c';
      x.font = 'bold 17px sans-serif';
      x.fillText('PRIVATE PARKING ONLY', w / 2, 82);
      x.fillStyle = '#333842';
      x.font = 'bold 13px sans-serif';
      x.fillText('UNAUTHORIZED VEHICLES', w / 2, 108);
      x.fillText('WILL BE IMPOUNDED AT', w / 2, 127);
      x.fillText("OWNER'S EXPENSE", w / 2, 146);
      x.font = '12px sans-serif';
      x.fillText('ENFORCED 24 HOURS', w / 2, 165);
    });
  }
  return makeTex(176, 256, (x, w, h) => {
    x.fillStyle = '#eceae4';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#b4302c';
    x.lineWidth = 6;
    x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#b4302c';
    x.fillRect(12, 12, w - 24, 52);
    x.fillStyle = '#f4f2ee';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 25px sans-serif';
    x.fillText('RESERVED', w / 2, 39);
    x.fillStyle = '#23262a';
    x.font = 'bold 21px sans-serif';
    x.fillText('PARKING', w / 2, 100);
    x.font = 'bold 28px sans-serif';
    x.fillText('24 / 7', w / 2, 142);
    x.font = 'bold 15px sans-serif';
    x.fillText('PERMIT ONLY', w / 2, 184);
    x.fillStyle = '#4a4e54';
    x.font = '14px sans-serif';
    x.fillText('PRIVATE LOT', w / 2, 214);
  });
}

/** Clear acrylic basketball backboard with white outer border and shooter's square. */
function backboardTex(): THREE.CanvasTexture | null {
  return makeTex(256, 160, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = 'rgba(206, 218, 228, 0.30)';
    x.fillRect(0, 0, w, h);
    // Subtle diagonal glare band for acrylic readability in daylight
    const gr = x.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, 'rgba(255,255,255,0.14)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    gr.addColorStop(1, 'rgba(220,232,242,0.10)');
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
    // Crisp white perimeter border (approx 5 cm on a 1.35 x 0.85 m board)
    x.strokeStyle = 'rgba(242, 244, 246, 0.96)';
    x.lineWidth = 10;
    x.strokeRect(7, 7, w - 14, h - 14);
    // Shooter's square (~0.56 x 0.42 m, sitting above rim mount near bottom)
    x.lineWidth = 8;
    const sw = 104, sh = 78;
    x.strokeRect((w - sw) / 2, h - 26 - sh, sw, sh);
  });
}

/** Seamless horizontal-coursed gray-tan stacked ledgestone for the NE 45th St retaining wall. */
function ledgestoneTex(): THREE.CanvasTexture | null {
  const t = makeTex(512, 256, (x, w, h) => {
    const R = new Rng(45061);
    x.fillStyle = '#2c2a27';
    x.fillRect(0, 0, w, h);
    let y = 0;
    const rows = [18, 24, 15, 28, 19, 22, 16, 26, 20, 17, 25, 26];
    for (let ri = 0; ri < rows.length; ri++) {
      const rh = rows[ri], gap = 3;
      const sh = rh - gap;
      let cx = -R.r(10, 55);
      while (cx < w) {
        const sw = R.r(44, 128);
        const hue = R.r(26, 40), sat = R.r(3, 11), lit = R.r(29, 46);
        const drawStone = (sx: number) => {
          const gr = x.createLinearGradient(0, y + 1, 0, y + 1 + sh);
          gr.addColorStop(0, `hsl(${hue},${sat}%,${Math.min(54, lit + 5.5)}%)`);
          gr.addColorStop(0.55, `hsl(${hue},${sat}%,${lit}%)`);
          gr.addColorStop(1, `hsl(${hue},${sat}%,${Math.max(18, lit - 8)}%)`);
          x.fillStyle = gr;
          x.fillRect(sx + 1.5, y + 1.5, sw - 3, sh);
          // Subtle horizontal bedding striations and dark recessed bottom shadow
          x.fillStyle = `rgba(28,26,23,${R.r(0.10, 0.24)})`;
          x.fillRect(sx + 2, y + 1.5 + sh * R.r(0.25, 0.7), sw - 4, 1.5);
          x.fillStyle = 'rgba(18,17,15,0.50)';
          x.fillRect(sx + 1, y + sh + 0.5, sw - 2, 2);
        };
        drawStone(cx);
        if (cx < 0) drawStone(cx + w);
        else if (cx + sw > w) drawStone(cx - w);
        cx += sw;
      }
      y += rh;
    }
    // Subtle vertical damp/weathering streaks (wrapped seamlessly in X)
    for (let i = 0; i < 22; i++) {
      const sx = R.r(0, w), sw = R.r(10, 34), a = R.r(0.035, 0.085);
      x.fillStyle = i % 3 === 0 ? `rgba(34,38,30,${a})` : `rgba(22,23,21,${a})`;
      x.fillRect(sx, 0, sw, h);
      if (sx + sw > w) x.fillRect(sx - w, 0, sw, h);
    }
    // Fine mineral speckle & light moss/weathering
    for (let i = 0; i < 650; i++) {
      x.fillStyle = R.n() < 0.45 ? 'rgba(195,192,184,0.06)' : 'rgba(22,22,19,0.15)';
      x.fillRect(R.r(0, w), R.r(0, h), R.r(1, 3.5), R.r(1, 2));
    }
  });
  if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

/** Weathered "GARBAGE" front decal for the NE corner gray metal dumpster. */
function garbageTex(): THREE.CanvasTexture | null {
  return makeTex(256, 96, (x, w, h) => {
    x.fillStyle = '#232629';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#dedbd2';
    x.fillRect(6, 6, w - 12, h - 12);
    // Left dark badge with simple trash-bin emblem
    x.fillStyle = '#1f2326';
    x.fillRect(6, 6, 72, h - 12);
    x.strokeStyle = '#e6e3da'; x.lineWidth = 4;
    x.beginPath(); x.arc(42, h / 2, 22, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#e6e3da';
    x.fillRect(33, 38, 18, 22);
    x.fillRect(30, 33, 24, 4);
    // Bold GARBAGE label and faint regulatory sub-lines
    x.fillStyle = '#1c1f22';
    x.font = 'bold 28px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('GARBAGE', 164, 34);
    x.fillStyle = '#4e5256';
    x.font = 'bold 10px sans-serif';
    x.fillText('NO HAZARDOUS WASTE', 164, 58);
    x.fillText('KEEP LIDS CLOSED', 164, 72);
    // Subtle grime streak
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(55,48,38,0.16)');
    gr.addColorStop(0.5, 'rgba(55,48,38,0.03)');
    gr.addColorStop(1, 'rgba(40,34,26,0.22)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
  });
}

/** Seattle/MUTCD street sign faces (one-way, parking, bike route, and green street-name blades). */
function streetSignTex(kind: 'oneway' | 'nopark' | 'bike' | 'park_small' | 'ne45' | 'ave17'): THREE.CanvasTexture | null {
  const blade = kind === 'ne45' || kind === 'ave17';
  const W = blade ? 512 : 192, H = blade ? 128 : (kind === 'bike' ? 320 : 256);
  return makeTex(W, H, (x, w, h) => {
    const rr = (pad: number, rad: number) => {
      x.beginPath(); x.roundRect(pad, pad, w - pad * 2, h - pad * 2, rad);
    };
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (blade) {
      x.fillStyle = '#0e6b43'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#eef2ee'; x.lineWidth = 6; rr(7, 12); x.stroke();
      x.fillStyle = '#f2f5f2';
      if (kind === 'ne45') {
        x.font = 'bold 64px sans-serif'; x.fillText('NE 45th St', w * 0.48, h * 0.54);
        x.font = 'bold 20px sans-serif'; x.fillText('1700', w * 0.89, h * 0.28);
      } else {
        x.font = 'bold 58px sans-serif'; x.fillText('17th Ave NE', w * 0.48, h * 0.54);
        x.font = 'bold 20px sans-serif'; x.fillText('4500', w * 0.90, h * 0.28);
      }
    } else if (kind === 'oneway') {
      // Portrait MUTCD R6-2 matching SE alley corner pole (sv_03)
      x.fillStyle = '#ecebe6'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#181a1c'; x.lineWidth = 8; rr(9, 14); x.stroke();
      x.fillStyle = '#181a1c'; x.font = 'bold 58px sans-serif';
      x.fillText('ONE', w / 2, 64);
      x.fillText('WAY', w / 2, 126);
      x.beginPath();
      x.moveTo(30, 182); x.lineTo(118, 182); x.lineTo(118, 160);
      x.lineTo(164, 196); x.lineTo(118, 232); x.lineTo(118, 210); x.lineTo(30, 210);
      x.closePath(); x.fill();
    } else if (kind === 'nopark' || kind === 'park_small') {
      x.fillStyle = '#ecebe6'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#b62424'; x.lineWidth = 7; rr(8, 12); x.stroke();
      x.fillStyle = '#b62424';
      if (kind === 'nopark') {
        x.font = 'bold 46px sans-serif'; x.fillText('NO', w / 2, 58);
        x.font = 'bold 34px sans-serif'; x.fillText('PARKING', w / 2, 106);
        x.font = 'bold 26px sans-serif'; x.fillText('ANY', w / 2, 152);
        x.fillText('TIME', w / 2, 184);
        x.fillRect(46, 214, 100, 10);
        x.beginPath(); x.moveTo(32, 219); x.lineTo(54, 206); x.lineTo(54, 232); x.fill();
        x.beginPath(); x.moveTo(160, 219); x.lineTo(138, 206); x.lineTo(138, 232); x.fill();
      } else {
        x.fillRect(14, 14, w - 28, 62);
        x.fillStyle = '#f2f1ec'; x.font = 'bold 26px sans-serif';
        x.fillText('NO PARKING', w / 2, 46);
        x.fillStyle = '#156a3e'; x.font = 'bold 44px sans-serif';
        x.fillText('2 HR', w / 2, 126);
        x.font = 'bold 24px sans-serif'; x.fillText('PARKING', w / 2, 166);
        x.fillStyle = '#26292c'; x.font = 'bold 18px sans-serif';
        x.fillText('7AM - 6PM', w / 2, 202);
        x.fillText('EXCEPT RPZ', w / 2, 226);
      }
    } else {
      // Green Seattle bike-route / wayfinding sign (sv_23)
      x.fillStyle = '#0e7446'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#eef2ee'; x.lineWidth = 6; rr(8, 12); x.stroke();
      x.strokeStyle = '#f2f5f2'; x.lineWidth = 6;
      x.beginPath(); x.arc(62, 112, 24, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(130, 112, 24, 0, Math.PI * 2); x.stroke();
      x.beginPath();
      x.moveTo(62, 112); x.lineTo(92, 112); x.lineTo(116, 78); x.lineTo(80, 78); x.closePath();
      x.moveTo(92, 112); x.lineTo(76, 66); x.moveTo(130, 112); x.lineTo(112, 66); x.lineTo(124, 62);
      x.stroke();
      x.fillStyle = '#f2f5f2'; x.font = 'bold 30px sans-serif';
      x.fillText('BIKE', w / 2, 182);
      x.fillText('ROUTE', w / 2, 218);
      x.font = 'bold 18px sans-serif';
      x.fillText('U-DISTRICT', w / 2, 260);
      x.fillText('↑', w / 2, 288);
    }
  });
}

/** Airy Japanese maple leaf-card texture: olive-green foliage tipped with warm reddish-orange. */
function mapleFoliageTex(): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, n) => {
    const R = new Rng(19259);
    x.clearRect(0, 0, n, n);
    for (let i = 0; i < 145; i++) {
      const a = R.r(0, Math.PI * 2), u = Math.sqrt(R.n()), d = u * n * 0.43;
      const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, sz = R.r(10, 19);
      const isTip = u > 0.56 ? R.n() < 0.58 : R.n() < 0.16;
      const hue = isTip ? R.r(10, 34) : R.r(68, 96);
      const sat = isTip ? R.r(42, 62) : R.r(30, 48);
      const lit = (isTip ? 30 : 25) + R.r(-6, 14) + u * 6;
      x.save(); x.translate(px, py); x.rotate(R.r(0, Math.PI * 2));
      x.fillStyle = `hsl(${hue},${sat}%,${lit}%)`;
      for (let k = -2; k <= 2; k++) {
        const la = k * 0.52, ll = sz * (1 - Math.abs(k) * 0.18);
        x.save(); x.rotate(la);
        x.beginPath();
        x.moveTo(0, 2); x.quadraticCurveTo(ll * 0.24, -ll * 0.45, 0, -ll);
        x.quadraticCurveTo(-ll * 0.24, -ll * 0.45, 0, 2);
        x.fill();
        x.restore();
      }
      x.restore();
    }
  });
}

/** Dense feathery conifer/evergreen foliage card (dark green for arborvitae/ivy, blue-green for weeping conifer). */
function coniferFoliageTex(blue = false): THREE.CanvasTexture | null {
  return makeTex(256, 256, (x, n) => {
    const R = new Rng(blue ? 7741 : 7703);
    x.clearRect(0, 0, n, n);
    for (let i = 0; i < 380; i++) {
      const inner = i < 120;
      const a = R.r(0, Math.PI * 2), u = Math.pow(R.n(), inner ? 0.72 : 0.58);
      const d = u * n * (inner ? 0.30 : 0.39);
      const px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d;
      const l = inner ? R.r(24, 38) : R.r(19, 34) * (1 - 0.22 * u);
      const hue = (blue ? 156 : 92) + R.r(-12, 13);
      const sat = (blue ? 25 : 40) + R.r(-7, 10);
      const lit = inner
        ? (blue ? 15 : 10) + u * 5 + R.r(-3, 5)
        : (blue ? 19 : 13) + u * 8 + R.r(-4, 9);
      const fw = inner ? 0.24 : 0.21;
      x.save(); x.translate(px, py); x.rotate(a + Math.PI / 2 + R.r(-0.7, 0.7));
      x.fillStyle = `hsl(${hue},${sat}%,${lit}%)`;
      for (let s = -2; s <= 2; s++) {
        const sl = l * (0.96 - Math.abs(s) * 0.14);
        x.save(); x.rotate(s * 0.25);
        x.beginPath(); x.ellipse(0, -sl * 0.35, sl * fw, sl * 0.50, 0, 0, Math.PI * 2); x.fill();
        x.restore();
      }
      x.restore();
    }
  });
}

/** Seamless alpha-tested galvanized diamond-mesh texture for chain-link fencing. */
function chainLinkTex(): THREE.CanvasTexture | null {
  const t = makeTex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = 'rgba(115,120,124,0.85)';
    x.lineWidth = 5;
    const step = 32;
    for (let i = -h; i <= w + h; i += step) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke();
      x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke();
    }
  });
  if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

/**
 * Sculpts one seated antique-gold SAE lion in local coordinates:
 * base of plinth at y = 0, facing +z, ~1.48 m tall (matching the 4506 17th Ave NE pair).
 * The mane is a continuously displaced mesh with dark-bronze patina baked into the lock grooves.
 */
function buildLionGeo(tailSide: 1 | -1): THREE.BufferGeometry {
  const k = new Kit();
  const hi = { c: '#b89542', m: 0.72, g: 0.36 };
  const md = { c: '#9b7b32', m: 0.68, g: 0.42 };
  const dk = { c: '#634b1b', m: 0.60, g: 0.54 };
  const pl = { c: '#8f712d', m: 0.62, g: 0.48 };

  // Single weathered gold-painted rectangular plinth
  k.rbox(0.64, 0.10, 1.06, 0.018, { p: [0, 0.05, 0], ...pl });

  // Seated rump, pelvis and smoothly blended upright muscular torso
  k.sph(0.25, { p: [0, 0.27, -0.26], s: [0.96, 0.84, 1.00], ...md }, 14);
  k.sph(0.23, { p: [0, 0.44, -0.17], r: [0.52, 0, 0], s: [0.92, 1.25, 0.96], ...md }, 14);
  k.sph(0.24, { p: [0, 0.63, -0.06], r: [0.44, 0, 0], s: [0.92, 1.22, 0.94], ...md }, 14);
  k.sph(0.27, { p: [0, 0.83, 0.07], r: [0.24, 0, 0], s: [0.98, 1.12, 0.98], ...hi }, 14);
  k.sph(0.18, { p: [0, 0.40, 0.00], r: [0.58, 0, 0], s: [0.80, 1.15, 0.72], ...dk }, 10);

  // Folded hind haunches (tucked smoothly into the flank), shins and hind paws
  for (const sg of [-1, 1]) {
    k.sph(0.185, { p: [sg * 0.155, 0.30, -0.20], r: [-0.42, sg * 0.08, sg * 0.08], s: [0.64, 1.18, 1.18], ...md }, 12);
    k.sph(0.135, { p: [sg * 0.175, 0.25, -0.10], r: [0.2, 0, 0], s: [0.62, 0.92, 1.15], ...hi }, 10);
    k.cyl(0.082, 0.068, 0.32, { p: [sg * 0.175, 0.16, -0.04], r: [1.42, 0, 0], ...md }, 10);
    k.sph(0.078, { p: [sg * 0.175, 0.145, 0.10], s: [0.92, 0.56, 1.22], ...md }, 10);
    // Tapered muscular front legs angled slightly forward
    k.sph(0.135, { p: [sg * 0.16, 0.69, 0.16], r: [-0.15, 0, 0], s: [0.80, 1.22, 0.95], ...md }, 12);
    k.cyl(0.102, 0.082, 0.34, { p: [sg * 0.152, 0.51, 0.21], r: [-0.20, 0, 0], ...hi }, 12);
    k.cyl(0.082, 0.068, 0.28, { p: [sg * 0.150, 0.27, 0.26], r: [-0.12, 0, 0], ...md }, 12);
    k.sph(0.074, { p: [sg * 0.150, 0.20, 0.275], s: [0.92, 0.85, 1.05], ...md }, 10);
    // Broad sculpted front paw + 4 toes
    k.sph(0.094, { p: [sg * 0.150, 0.148, 0.345], s: [1.04, 0.58, 1.26], ...hi }, 10);
    for (let ti = 0; ti < 4; ti++) {
      const tx = sg * 0.150 + (ti - 1.5) * 0.042;
      const tz = 0.435 - Math.abs(ti - 1.5) * 0.014;
      k.sph(0.028, { p: [tx, 0.132, tz], s: [0.82, 0.78, 1.28], ...hi }, 8);
    }
  }

  // Curled tail resting along the plinth beside the haunch
  const tailPts: [number, number, number][] = [
    [0, 0.17, -0.45], [tailSide * 0.15, 0.135, -0.44], [tailSide * 0.25, 0.13, -0.32],
    [tailSide * 0.26, 0.13, -0.12], [tailSide * 0.24, 0.135, 0.07], [tailSide * 0.20, 0.145, 0.19],
  ];
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts.map(p => new THREE.Vector3(...p))), 16, 0.028, 7, false), md);
  k.sph(0.044, { p: [tailSide * 0.19, 0.15, 0.22], s: [0.85, 0.72, 1.45], ...hi }, 8);

  // Continuously sculpted flowing mane with wavy vertical locks & crevice patina
  {
    const mg = new THREE.SphereGeometry(1, 36, 26);
    const pos = mg.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const aks = new Float32Array(pos.count * 3);
    const cDk = new THREE.Color('#4f3a12'), cMd = new THREE.Color('#9a7a31'), cHi = new THREE.Color('#c6a34c'), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
      const v = (uy + 1) * 0.5; // 0 = bottom of chest/shoulder ruff, 1 = crown
      const phi = Math.atan2(ux, uz);
      // Flowing wavy locks sweeping slightly back and cascading in soft overlapping tiers
      const sway = Math.sin(v * 6.2 + Math.abs(phi) * 1.4) * 0.65;
      const w1 = Math.sin(phi * 12 + sway);
      const w2 = Math.sin(phi * 20 - v * 5.0 + 0.7);
      const tier = Math.sin(v * 18.0 + Math.cos(phi * 6) * 1.1);
      const ridge = THREE.MathUtils.clamp(0.5 + 0.28 * w1 + 0.14 * w2 + 0.12 * tier, 0, 1);
      const poleFade = Math.sin(Math.min(1, Math.max(0.02, v)) * Math.PI);
      // Silhouette: broad over shoulders/cheeks, domed crown, tapered bib down the front chest
      const front = Math.max(0, uz);
      const rx = 0.285 * (0.76 + 0.34 * Math.sin(v * Math.PI * 0.88)) * (1 - 0.18 * Math.pow(1 - v, 2));
      const rz = 0.295 * (0.78 + 0.30 * Math.sin(v * Math.PI * 0.85));
      let y = 1.03 + uy * 0.42 - front * (1 - v) * 0.14 + (1 - front) * (1 - v) * 0.08;
      // Carve a soft recess where the face emerges on the upper front
      const fx = ux / 0.58, fy = (y - 1.18) / 0.19;
      const faceMask = uz > 0.25 ? Math.max(0, 1 - (fx * fx + fy * fy)) : 0;
      const disp = (1 + (ridge - 0.48) * 0.20 * poleFade) * (1 - 0.30 * faceMask);
      const x = ux * rx * disp;
      const z = 0.11 + uz * rz * disp + (v - 0.5) * 0.05;
      if (v > 0.88) y += (ridge - 0.5) * 0.03 * (1 - v) * 5;
      pos.setXYZ(i, x, y, z);
      const shade = THREE.MathUtils.clamp(ridge * (0.78 + 0.28 * v) - faceMask * 0.25, 0, 1);
      if (shade < 0.5) tmp.copy(cDk).lerp(cMd, shade * 2);
      else tmp.copy(cMd).lerp(cHi, (shade - 0.5) * 2);
      cols.set([tmp.r, tmp.g, tmp.b], i * 3);
      aks.set([0.56 - 0.22 * shade, 0.60 + 0.15 * shade, 0], i * 3);
    }
    mg.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    mg.setAttribute('aK', new THREE.BufferAttribute(aks, 3));
    mg.computeVertexNormals();
    const ni = mg.toNonIndexed();
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', ni.attributes.position);
    r.setAttribute('normal', ni.attributes.normal);
    r.setAttribute('color', ni.attributes.color);
    r.setAttribute('aK', ni.attributes.aK);
    k.parts.push(r);
  }
  // Subtle sculpted crown crest framing the forehead
  for (const sg of [-1, 1]) {
    k.sph(0.088, { p: [sg * 0.095, 1.385, 0.17], r: [-0.35, sg * 0.2, -sg * 0.28], s: [0.88, 0.72, 1.35], ...hi }, 10);
  }

  // Noble, stern classical lion head facing +z
  k.sph(0.175, { p: [0, 1.20, 0.24], s: [0.92, 0.98, 1.06], ...md }, 14);
  k.rbox(0.20, 0.14, 0.16, 0.055, { p: [0, 1.23, 0.29], r: [0.12, 0, 0], ...hi });
  for (const sg of [-1, 1]) {
    // Tucked rounded ears nestled into the upper mane
    k.sph(0.052, { p: [sg * 0.165, 1.33, 0.20], r: [0, sg * 0.35, -sg * 0.2], s: [0.82, 0.90, 0.48], ...md }, 8);
    // Stern brow ridge (inner brow slightly lower than outer brow)
    k.rbox(0.105, 0.042, 0.09, 0.018, { p: [sg * 0.068, 1.248, 0.375], r: [0.18, -sg * 0.22, sg * 0.20], ...hi });
    // Deep-set eye socket and subtle almond eye
    k.sph(0.040, { p: [sg * 0.072, 1.212, 0.378], s: [1.05, 0.62, 0.58], ...dk }, 8);
    k.sph(0.022, { p: [sg * 0.070, 1.212, 0.394], s: [1.1, 0.75, 0.7], ...hi }, 8);
    // Sculpted angular cheekbone & squared whisker pad
    k.sph(0.068, { p: [sg * 0.102, 1.158, 0.335], r: [0.2, sg * 0.25, 0], s: [0.68, 0.85, 1.12], ...md }, 8);
    k.rbox(0.088, 0.082, 0.135, 0.032, { p: [sg * 0.046, 1.122, 0.425], r: [0.08, sg * 0.10, 0], ...hi });
  }
  // Straight proud nasal bridge, broad nose leather, mouth seam and firm squared chin
  k.rbox(0.092, 0.095, 0.21, 0.030, { p: [0, 1.188, 0.395], r: [0.30, 0, 0], ...hi });
  k.rbox(0.086, 0.048, 0.055, 0.018, { p: [0, 1.162, 0.482], r: [0.25, 0, 0], ...dk });
  k.rbox(0.115, 0.022, 0.095, 0.008, { p: [0, 1.084, 0.425], ...dk });
  k.rbox(0.108, 0.062, 0.145, 0.024, { p: [0, 1.055, 0.400], ...md });

  return k.geo();
}

/** Builds the complete SAE fraternity house, grounds, colliders and extra meshes. */
export function buildSae(T: Terrain): { g: Geo; col: Col; extra: THREE.Object3D[] } {
  const g = new Geo(OX, OZ);
  const col = new Col();
  const k = new Kit(); // local (x=e, y=worldY, z=t)
  const extra: THREE.Object3D[] = [];
  const localGroup = new THREE.Group();
  localGroup.position.set(OX, 0, OZ);
  localGroup.rotation.y = YAW;
  localGroup.matrixAutoUpdate = false;
  localGroup.updateMatrix();

  const tat = (t: number, e: number) => { const [x, z] = toW(t, e); return T.at(x, z); };
  const lbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number, bottom = false) => {
    const [x, z] = toW((t0 + t1) / 2, (e0 + e1) / 2);
    g.box(x, y0, z, t1 - t0, y1 - y0, e1 - e0, UX, UZ, bottom);
  };
  const cbox = (t0: number, t1: number, e0: number, e1: number, y0: number, y1: number) => {
    const [x, z] = toW((t0 + t1) / 2, (e0 + e1) / 2);
    col.box(x, y0, z, t1 - t0, y1 - y0, e1 - e0, UX, UZ);
  };
  const cwall = (t0: number, e0: number, t1: number, e1: number, y0: number, y1: number) => {
    const a = toW(t0, e0), b = toW(t1, e1);
    col.wall(a[0], a[1], b[0], b[1], y0, y1);
  };
  const roofQuad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], collide = true) => {
    const A = toV(...a), B = toV(...b), C = toV(...c), D = toV(...d);
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const nl = Math.hypot(nx, ny, nz) || 1;
    const u = Math.hypot(e1[0], e1[1], e1[2]), v = Math.hypot(e2[0], e2[1], e2[2]);
    g.quad(A, B, C, D, [nx / nl, ny / nl, nz / nl], [0, 0, u, 0, u, v, 0, v]);
    if (collide) col.quad(A, B, C, D);
  };
  const flatRect = (t0: number, t1: number, e0: number, e1: number, y: number, up = 1, collide = false) => {
    const A = toV(t0, e0, y), B = toV(t1, e0, y), C = toV(t1, e1, y), D = toV(t0, e1, y);
    const wt = t1 - t0, we = e1 - e0;
    g.quad(A, B, C, D, [0, up, 0], [0, 0, wt, 0, wt, we, 0, we]);
    if (collide) col.quad(A, B, C, D);
  };
  const decal = (tex: THREE.CanvasTexture | null, w: number, h: number, e: number, y: number, t: number, ry: number, opts: { bump?: number; rough?: number; alpha?: boolean } = {}) => {
    if (!tex) return;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: opts.rough ?? 0.85,
      metalness: 0.05,
      ...(opts.bump ? { bumpMap: tex, bumpScale: opts.bump } : {}),
      ...(opts.alpha ? { transparent: true, alphaTest: 0.12 } : {}),
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(e, y, t);
    m.rotation.y = ry;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    localGroup.add(m);
  };
  /** Adds a parapeted gable with flat kneeler shoulders, thin weathered STONE_D coping, upper stringcourse and slit vent. */
  const gableCoping = (w: Wall, s0: number, s1: number, shW: number, ySh: number, yPk: number, thick: number, withVent: boolean) => {
    const mid = (s0 + s1) / 2;
    const back = new Wall(g, w.t0 + w.st * w.L - w.nt * thick, w.e0 + w.se * w.L - w.ne * thick, w.t0 - w.nt * thick, w.e0 - w.ne * thick, w.base);
    // Inner/back face and outer vertical shoulder edges of the parapet above the roof slope
    const bs0 = w.L - s1, bs1 = w.L - s0, bmid = (bs0 + bs1) / 2;
    g.set(P('brickold'), BRICK_25);
    back.face([[bs0, ySh - 0.5], [bs1, ySh - 0.5], [bs1, ySh], [bs1 - shW, ySh], [bmid, yPk], [bs0 + shW, ySh], [bs0, ySh]], [], 0);
    for (const [se, sg] of [[s0, -1], [s1, 1]] as const) {
      g.quad(w.p(se, ySh - 0.5, 0), w.p(se, ySh, 0), w.p(se, ySh, -thick), w.p(se, ySh - 0.5, -thick),
        [w.wux * sg, 0, w.wuz * sg], [0, 0, 0, 0.5, thick, 0.5, thick, 0]);
    }
    // Thin (~0.11 m) weathered cast-stone coping along flat-topped kneeler shoulders & rakes
    g.set(P('concrete'), STONE_D);
    const ch = 0.11, oF = 0.06, oB = -thick - 0.04, cpD = oF - oB, oMid = (oF + oB) / 2;
    w.bar(s0 + shW / 2 - 0.015, ySh, shW + 0.07, ch, oMid, cpD);
    w.bar(s1 - shW / 2 + 0.015, ySh, shW + 0.07, ch, oMid, cpD);
    const bwn: V3 = [-w.wn[0], 0, -w.wn[2]];
    for (const [a, b] of [[[s0 + shW, ySh], [mid, yPk]], [[s1 - shW, ySh], [mid, yPk]]] as const) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const sg = b[0] > a[0] ? -1 : 1;
      const ns = ((b[1] - a[1]) / len) * sg, ny = Math.abs(b[0] - a[0]) / len;
      const aT: Pt = [a[0] + ns * ch, a[1] + ny * ch];
      const bT: Pt = [b[0], b[1] + ch / Math.max(0.25, ny)];
      const tn: V3 = [w.wux * ns, ny, w.wuz * ns];
      g.quad(w.p(aT[0], aT[1], oF), w.p(bT[0], bT[1], oF), w.p(bT[0], bT[1], oB), w.p(aT[0], aT[1], oB), tn, [0, 0, len, 0, len, cpD, 0, cpD]);
      g.quad(w.p(a[0], a[1], oF), w.p(b[0], b[1], oF), w.p(bT[0], bT[1], oF), w.p(aT[0], aT[1], oF), w.wn, [0, 0, len, 0, len, ch, 0, ch]);
      g.quad(w.p(a[0], a[1], oB), w.p(b[0], b[1], oB), w.p(bT[0], bT[1], oB), w.p(aT[0], aT[1], oB), bwn, [0, 0, len, 0, len, ch, 0, ch]);
      g.quad(w.p(a[0], a[1], oF), w.p(b[0], b[1], oF), w.p(b[0], b[1], oB), w.p(a[0], a[1], oB), [-tn[0], -tn[1], -tn[2]], [0, 0, len, 0, len, cpD, 0, cpD]);
    }
    if (withVent) {
      const yBand = ySh + (yPk - ySh) * 0.45;
      const frac = (yPk - yBand) / (yPk - ySh);
      const bw = (s1 - s0 - 2 * shW) * frac;
      g.set(P('concrete'), STONE);
      w.bar(mid, yBand, bw, 0.13, 0.03, 0.08);
      // Narrow vertical cast-stone-framed slit vent near apex with X/quatrefoil tracery grille
      const vy = yBand + 0.22, vh = Math.min(0.96, (yPk - yBand) * 0.50);
      w.bar(mid, vy, 0.40, vh, 0.03, 0.08);
      const sy0 = vy + 0.09, sy1 = vy + vh - 0.09, sym = (sy0 + sy1) / 2;
      g.set(P('metal'), FRAME);
      w.bar(mid, sy0, 0.18, sy1 - sy0, 0.055, 0.05);
      g.set(P('concrete'), STONE_D);
      w.bar(mid, sym - 0.015, 0.19, 0.03, 0.072, 0.04);
      for (const [ya, yb] of [[sy0 + 0.03, sym - 0.02], [sym + 0.02, sy1 - 0.03]] as const) {
        g.beam(w.p(mid - 0.075, ya, 0.072), w.p(mid + 0.075, yb, 0.072), 0.024);
        g.beam(w.p(mid + 0.075, ya, 0.072), w.p(mid - 0.075, yb, 0.072), 0.024);
      }
      w.bar(mid, sym - 0.03, 0.06, 0.06, 0.076, 0.04);
    }
  };
  /** Metal perimeter railing along a line in local (t, e) coords; optional double top rail + ring/diamond frieze. */
  const railing = (t0: number, e0: number, t1: number, e1: number, y0: number, h = 0.96, colC: V3 = FRAME, frieze = false) => {
    const L = Math.hypot(t1 - t0, e1 - e0), np = Math.max(2, Math.round(L / 1.4));
    const at = (f: number, y: number): V3 => toV(t0 + (t1 - t0) * f, e0 + (e1 - e0) * f, y);
    const yBalTop = frieze ? y0 + h - 0.14 : y0 + h;
    g.set(P('metal'), colC);
    g.beam(at(0, y0 + h), at(1, y0 + h), 0.048);
    if (frieze) g.beam(at(0, yBalTop), at(1, yBalTop), 0.032);
    g.beam(at(0, y0 + 0.12), at(1, y0 + 0.12), 0.034);
    for (let i = 0; i <= np; i++) {
      const f = i / np, [x, z] = toW(t0 + (t1 - t0) * f, e0 + (e1 - e0) * f);
      g.box(x, y0, z, 0.048, h, 0.048, UX, UZ);
    }
    const nb = Math.max(2, Math.round(L / 0.24));
    for (let i = 1; i < nb; i++) {
      const f = i / nb, [x, z] = toW(t0 + (t1 - t0) * f, e0 + (e1 - e0) * f);
      g.box(x, y0 + 0.12, z, 0.022, yBalTop - (y0 + 0.12), 0.022, UX, UZ);
    }
    if (frieze && L > 0.2) {
      const ym = yBalTop + 0.07, ry = 0.052, df = Math.min(0.42 / nb, 0.055 / L);
      for (let i = 0; i < nb; i++) {
        const fc = (i + 0.5) / nb;
        const pL = at(fc - df, ym), pT = at(fc, ym + ry), pR = at(fc + df, ym), pB = at(fc, ym - ry);
        g.beam(pL, pT, 0.016); g.beam(pT, pR, 0.016); g.beam(pR, pB, 0.016); g.beam(pB, pL, 0.016);
      }
    }
    cwall(t0, e0, t1, e1, y0, y0 + h);
  };
  /** Shouldered-gable brick wall-dormer breaking a pitched roof eave (axis='e': W/E-facing, axis='t': S/N-facing). */
  const wallDormer = (c: number, front: number, back: number, dir: -1 | 1, yEave: number, width = 2.04, axis: 'e' | 't' = 'e', winW = 0.98) => {
    const hw = width / 2, sh = 0.28, ySh = yEave + 1.02, yPk = yEave + 2.22;
    const w = axis === 'e'
      ? new Wall(g, dir < 0 ? c - hw : c + hw, front, dir < 0 ? c + hw : c - hw, front)
      : new Wall(g, front, dir > 0 ? c - hw : c + hw, front, dir > 0 ? c + hw : c - hw);
    const out: Pt[] = [[0, yEave - 0.9], [width, yEave - 0.9], [width, ySh], [width - sh, ySh], [hw, yPk], [sh, ySh], [0, ySh]];
    w.build(out, P('brickold'), BRICK_25, [
      { s: hw, w: winW, y0: yEave - 0.68, y1: yEave + 0.88, cols: 1, rows: 2, style: 'plain' },
    ], 0, 0.18);
    // Dark lintel with tiny cream corner stops & thin weathered STONE_D gable coping
    g.set(P('concrete'), HOOD_D);
    w.bar(hw, yEave + 0.88, winW + 0.14, 0.09, 0.03, 0.08);
    g.set(P('concrete'), STONE);
    for (const sg of [-1, 1]) w.bar(hw + sg * (winW / 2 + 0.09), yEave + 0.87, 0.08, 0.10, 0.032, 0.08);
    gableCoping(w, 0, width, sh, ySh, yPk, 0.26, false);
    // Front parapet returns, side cheeks and pitched slate dormer roof running back into the main roof
    const d0 = Math.min(front - dir * 0.24, back), d1 = Math.max(front - dir * 0.24, back);
    const p0 = Math.min(front - dir * 0.005, front - dir * 0.26), p1 = Math.max(front - dir * 0.005, front - dir * 0.26);
    const abox = (u0: number, u1: number, v0: number, v1: number, ya: number, yb: number) =>
      axis === 'e' ? lbox(u0, u1, v0, v1, ya, yb) : lbox(v0, v1, u0, u1, ya, yb);
    const pt = (u: number, v: number, y: number): [number, number, number] => axis === 'e' ? [u, v, y] : [v, u, y];
    g.set(P('brickold'), BRICK_25);
    abox(c - hw, c - hw + 0.24, p0, p1, yEave - 0.1, ySh - 0.5);
    abox(c + hw - 0.24, c + hw, p0, p1, yEave - 0.1, ySh - 0.5);
    abox(c - hw + 0.08, c - hw + 0.26, d0, d1, yEave - 0.1, ySh - 0.16);
    abox(c + hw - 0.26, c + hw - 0.08, d0, d1, yEave - 0.1, ySh - 0.16);
    g.set(P('shingle'), SLATE);
    const dR = front - dir * 0.22;
    roofQuad(pt(c - hw + sh * 0.6, dR, ySh - 0.10), pt(c - hw + sh * 0.6, back, ySh - 0.10), pt(c, back, yPk - 0.16), pt(c, dR, yPk - 0.16), false);
    roofQuad(pt(c + hw - sh * 0.6, dR, ySh - 0.10), pt(c + hw - sh * 0.6, back, ySh - 0.10), pt(c, back, yPk - 0.16), pt(c, dR, yPk - 0.16), false);
  };
  /** Dark smooth downspout with tapered rectangular leader head. */
  const downspout = (t: number, e: number, y0: number, y1: number) => {
    g.set(P('concrete'), FRAME);
    lbox(t - 0.048, t + 0.048, e - 0.048, e + 0.048, y0, y1 - 0.24);
    const yB = y1 - 0.28, yT = y1 - 0.06, rB = 0.065, rT = 0.135;
    const cB = [toV(t - rB, e - rB, yB), toV(t + rB, e - rB, yB), toV(t + rB, e + rB, yB), toV(t - rB, e + rB, yB)];
    const cT = [toV(t - rT, e - rT, yT), toV(t + rT, e - rT, yT), toV(t + rT, e + rT, yT), toV(t - rT, e + rT, yT)];
    const ns: V3[] = [toN(0, -1, -0.32), toN(1, 0, -0.32), toN(0, 1, -0.32), toN(-1, 0, -0.32)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      g.quad(cB[i], cB[j], cT[j], cT[i], ns[i], [0, 0, 0.25, 0, 0.25, 0.22, 0, 0.22]);
    }
    lbox(t - 0.145, t + 0.145, e - 0.145, e + 0.145, yT, y1, true);
  };

  // =========================================================================
  // 1. 1925 MAIN HOUSE: WEST (FRONT, 17th Ave NE) FACADE (t = 2.75..24.35)
  // =========================================================================

  // North front gable (t = 2.75..10.55, e = 0.00, nMid = 6.65), 3 bays
  {
    const W = T_NG - T_1925_N, ySh = 83.15, shW = 0.48; // 7.80 m
    const w = new Wall(g, T_1925_N, 0, T_NG, 0);
    w.build(rectCCW(0, W, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    const out: Pt[] = [[0, Y_BASE], [W, Y_BASE], [W, ySh], [W - shW, ySh], [W / 2, Y_PEAK], [shW, ySh], [0, ySh]];
    const cols = [1.58, 3.90, 6.22];
    const wins: Win[] = [];
    for (const s of cols) {
      wins.push({ s, w: 1.48, y0: 74.52, y1: 77.08, cols: 2, transom: 76.26, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] });
      wins.push({ s, w: 1.48, y0: 78.30, y1: 80.18, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] });
    }
    wins.push({ s: cols[0], w: 0.94, y0: 81.25, y1: 82.88, cols: 1, rows: 2, style: 'plain' });
    wins.push({ s: cols[1], w: 0.98, y0: 81.25, y1: 82.88, cols: 1, rows: 2, style: 'ornate' });
    wins.push({ s: cols[2], w: 0.94, y0: 81.25, y1: 82.88, cols: 1, rows: 2, style: 'plain' });
    w.build(out, P('brickold'), BRICK_25, wins);
    // Outer F3 plain dark lintels with small cream cast-stone corner stops
    for (const s of [cols[0], cols[2]]) {
      g.set(P('concrete'), HOOD_D);
      w.bar(s, 82.88, 1.06, 0.095, 0.028, 0.07);
      g.set(P('concrete'), STONE);
      for (const sg of [-1, 1]) w.bar(s + sg * 0.56, 82.85, 0.09, 0.12, 0.032, 0.075);
    }
    gableCoping(w, 0, W, shW, ySh, Y_PEAK, 0.36, true);
    // Close south parapet step above the lower central eave (Y_EAVE_C -> ySh - 0.5)
    const pRet = new Wall(g, T_NG, 0, T_NG, 0.36);
    pRet.build(rectCCW(0, 0.36, Y_EAVE_C, ySh - 0.5), P('brickold'), BRICK_25, []);
  }

  // South front gable (t = 17.25..24.35, e = 0.85 stepped east, swMid = 20.80), 2 bays
  {
    const W = T_1925_S - T_SG, ySh = 82.45, yPk = 86.50, shW = 0.48; // 7.10 m
    const w = new Wall(g, T_SG, E_SG, T_1925_S, E_SG);
    const sA = 2.12, sB = 4.98;
    // Exposed gray concrete basement wall with 2 low wide paired dark-framed windows
    w.build(rectCCW(0, W, Y_SKIRT, Y_BASE), P('concrete'), FOUND, [
      { s: sA, w: 1.72, y0: 73.04, y1: 73.80, cols: 2, rows: 1, style: 'basement' },
      { s: sB, w: 1.72, y0: 73.00, y1: 73.78, cols: 2, rows: 1, style: 'basement' },
    ]);
    const out: Pt[] = [[0, Y_BASE], [W, Y_BASE], [W, ySh], [W - shW, ySh], [W / 2, yPk], [shW, ySh], [0, ySh]];
    const wins: Win[] = [
      { s: sA, w: 1.82, y0: 74.48, y1: 77.10, cols: 2, transom: 76.26, style: 'quoin', stoneMullion: true, fineGrid: [2, 4], lit: true },
      { s: sB, w: 1.82, y0: 74.48, y1: 77.10, cols: 2, transom: 76.26, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] },
      { s: sA, w: 1.78, y0: 78.30, y1: 80.18, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] },
      { s: sB, w: 1.78, y0: 78.30, y1: 80.18, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] },
      // Twin F3 single double-hung sash windows beneath one continuous dark drip-mold
      { s: W / 2 - 0.84, w: 1.08, y0: 81.25, y1: 82.90, cols: 1, rows: 2, style: 'plain' },
      { s: W / 2 + 0.84, w: 1.08, y0: 81.25, y1: 82.90, cols: 1, rows: 2, style: 'plain' },
    ];
    w.build(out, P('brickold'), BRICK_25, wins);
    // Continuous dark drip-mold with small cream outer corner stops
    g.set(P('concrete'), HOOD_D);
    w.bar(W / 2, 82.92, 3.04, 0.11, 0.04, 0.11);
    for (const sg of [-1, 1]) {
      g.set(P('concrete'), HOOD_D);
      w.bar(W / 2 + sg * 1.48, 82.82, 0.08, 0.11, 0.038, 0.10);
      g.set(P('concrete'), STONE);
      w.bar(W / 2 + sg * 1.50, 82.74, 0.11, 0.12, 0.042, 0.11);
    }
    gableCoping(w, 0, W, shW, ySh, yPk, 0.36, true);
  }

  // Central section (t = 10.55..17.25, e = 0.00, flush with north gable, eave Y_EAVE_C = 82.10)
  const T_BAY = 12.42;
  {
    const W = T_SG - T_NG; // 6.70 m
    const w = new Wall(g, T_NG, 0, T_SG, 0);
    const sd = T_DOOR - T_NG; // 4.95 (t = 15.50)
    const outerArch = archCW(sd, 0.78, Y_F1, 76.02, 0.72, 12);
    w.build(rectCCW(0, W, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    const win2: Win = { s: sd, w: 1.66, y0: 78.30, y1: 80.18, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 4] };
    const w2Hole = rectCW(win2.s - win2.w / 2, win2.s + win2.w / 2, win2.y0, win2.y1);
    g.set(P('brickold'), BRICK_25);
    // Notch central wall down to Y_EAVE_C - 0.9 under the two wall dormers so dormer windows stay clear.
    const d1 = T_BAY - T_NG, d2 = sd, dw = 2.04, dhw = dw / 2;
    const out: Pt[] = [
      [0, Y_BASE], [W, Y_BASE], [W, Y_EAVE_C],
      [d2 + dhw, Y_EAVE_C], [d2 + dhw, Y_EAVE_C - 0.9], [d2 - dhw, Y_EAVE_C - 0.9], [d2 - dhw, Y_EAVE_C],
      [d1 + dhw, Y_EAVE_C], [d1 + dhw, Y_EAVE_C - 0.9], [d1 - dhw, Y_EAVE_C - 0.9], [d1 - dhw, Y_EAVE_C],
      [0, Y_EAVE_C],
    ];
    w.face(out, [outerArch, w2Hole], 0);
    w.build(rectCCW(win2.s - 0.86, win2.s + 0.86, win2.y0 - 0.03, win2.y1 + 0.03), P('concrete'), STONE, [win2], 0.002, 0.20);

    // Main arched Tudor portal centered at T_DOOR = 15.50: molded rectangular surround, toothed jambs & Gothic spandrels
    const pHW = 1.05, pTop = 77.06;
    g.set(P('concrete'), STONE);
    w.face(rectCCW(sd - pHW, sd + pHW, Y_F1 - 0.16, pTop), [outerArch], 0.10);
    w.band(rectCW(sd - pHW, sd + pHW, Y_F1 - 0.16, pTop), -0.02, 0.10, -1, true);
    for (const sg of [-1, 1]) {
      g.set(P('concrete'), STONE);
      for (let q = 0; q < 5; q += 2) {
        w.bar(sd + sg * (pHW + 0.045), Y_F1 + 0.22 + q * 0.50, 0.09, 0.26, 0.04, 0.10);
      }
      // Carved Gothic spandrel recess & trefoil/rosette boss
      const sp: Pt[] = sg < 0
        ? [[sd - 0.92, 76.34], [sd - 0.42, 76.92], [sd - 0.92, 76.92]]
        : [[sd + 0.92, 76.34], [sd + 0.92, 76.92], [sd + 0.42, 76.92]];
      g.set(P('concrete'), STONE_D);
      w.face(sp, [], 0.112);
      g.set(P('concrete'), STONE);
      w.bar(sd + sg * 0.78, 76.68, 0.13, 0.13, 0.12, 0.03);
    }
    // Molded square hood-mold lintel with short drop ends
    g.set(P('concrete'), STONE_D);
    w.bar(sd, pTop, pHW * 2 + 0.14, 0.11, 0.09, 0.19);
    for (const sg of [-1, 1]) w.bar(sd + sg * (pHW + 0.03), pTop - 0.20, 0.085, 0.22, 0.08, 0.17);
    // Three receding molded arch orders
    for (let r = 0; r < 3; r++) {
      const ar = archCW(sd, 0.78 - r * 0.08, Y_F1, 76.02 + r * 0.01, 0.72 - r * 0.07, 12);
      const oF = 0.10 - r * 0.17, oB = oF - 0.17;
      g.set(P('concrete'), r % 2 ? STONE_D : STONE);
      w.band(ar, oB, oF, 1);
      if (r < 2) w.archTrim(archCW(sd, 0.78 - (r + 1) * 0.08, Y_F1, 76.03 + r * 0.01, 0.72 - (r + 1) * 0.07, 12), 0.085, oB - 0.01, oB + 0.01);
    }
    // Large carved SAE coat-of-arms crest centered above the portal lintel
    g.set(P('concrete'), STONE);
    w.bar(sd, 76.92, 1.12, 1.04, 0.09, 0.20);
    g.set(P('concrete'), STONE_D);
    w.bar(sd, 77.96, 1.24, 0.10, 0.105, 0.23);
    for (const sg of [-1, 1]) w.bar(sd + sg * 0.56, 76.92, 0.095, 1.04, 0.11, 0.22);
    decal(stoneCrestTex(), 0.98, 0.94, -0.198, 77.44, T_DOOR, -Math.PI / 2, { bump: 0.08, rough: 0.88 });

    // Aug 2025 warm honey-oak vertical-plank arched front door + 3D dark-iron pull on the left
    g.set(P('planks'), WOOD_DOOR);
    w.face(rectCCW(sd - 0.66, sd + 0.66, Y_F1, 76.68), [], -0.43);
    decal(frontDoorTex(), 1.28, 2.38, 0.418, Y_F1 + 1.19, T_DOOR, -Math.PI / 2, { bump: 0.025, rough: 0.68 });
    k.rbox(0.03, 0.70, 0.03, 0.008, { p: [0.375, Y_F1 + 0.93, T_DOOR - 0.42], c: '#1f1d1b', m: 0.72, g: 0.42 });
    for (const py of [Y_F1 + 0.62, Y_F1 + 1.24]) {
      k.box(0.05, 0.03, 0.03, { p: [0.40, py, T_DOOR - 0.42], c: '#1f1d1b', m: 0.72, g: 0.42 });
    }

    // Small dark wall sconce right (south) of the portal
    const tSc = 16.70;
    k.box(0.16, 0.035, 0.035, { p: [-0.08, 76.38, tSc], c: '#221e1b', m: 0.7, g: 0.45 });
    k.cyl(0.075, 0.055, 0.21, { p: [-0.17, 76.25, tSc], c: '#ffe2a0', g: 0.25, e: 2.0 }, 6);
    k.cyl(0.01, 0.105, 0.09, { p: [-0.17, 76.40, tSc], c: '#221e1b', m: 0.7, g: 0.45 }, 6);
    k.cyl(0.058, 0.018, 0.05, { p: [-0.17, 76.12, tSc], c: '#221e1b', m: 0.7, g: 0.45 }, 6);

    // 1.5-story stepped brick buttress at t = 16.85..17.25 with 2 sloped cast-stone caps
    const slopeCap = (t0: number, t1: number, eOut: number, eIn: number, yLo: number, yHi: number) => {
      const yF = yLo + 0.05, wt = t1 - t0, de = eIn - eOut, dy = yHi - yF, sl = Math.hypot(de, dy);
      g.set(P('concrete'), STONE);
      lbox(t0, t1, eOut, eIn, yLo, yF, true);
      g.quad(toV(t0, eOut, yF), toV(t1, eOut, yF), toV(t1, eIn, yHi), toV(t0, eIn, yHi),
        toN(0, -dy, de), [0, 0, wt, 0, wt, sl, 0, sl]);
      g.tri(toV(t0, eOut, yF), toV(t0, eIn, yHi), toV(t0, eIn, yF), toN(-1, 0, 0), [0, 0, de, dy, de, 0]);
      g.tri(toV(t1, eOut, yF), toV(t1, eIn, yF), toV(t1, eIn, yHi), toN(1, 0, 0), [0, 0, de, 0, de, dy]);
    };
    g.set(P('concrete'), FOUND);
    lbox(16.85, T_SG, -0.50, 0, Y_SKIRT, Y_BASE);
    g.set(P('brickold'), BRICK_25);
    lbox(16.85, T_SG, -0.48, 0, Y_BASE, 76.82);
    lbox(16.85, T_SG, -0.26, 0, 76.82, 77.90);
    slopeCap(16.82, T_SG + 0.02, -0.52, -0.24, 76.82, 77.08);
    slopeCap(16.82, T_SG + 0.02, -0.30, 0.00, 77.90, 78.18);
    cbox(16.85, T_SG, -0.48, 0, Y_SKIRT, 78.18);

    // South-facing brick return wall at t = 17.25, e = 0.00..0.85 (to stepped-east south gable) + downspout
    const ret = new Wall(g, T_SG, 0, T_SG, E_SG);
    ret.build(rectCCW(0, E_SG, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    ret.build(rectCCW(0, E_SG, Y_BASE, Y_EAVE_C), P('brickold'), BRICK_25, []);
    downspout(T_SG + 0.08, 0.24, Y_BASE - 0.9, Y_EAVE_C - 0.04);

    // Central eave dark fascia/gutter overhang (interrupted by the 2 wall dormers) + short return wrap
    g.set(P('concrete'), FRAME);
    for (const [a, b] of [[T_NG, T_BAY - dhw], [T_BAY + dhw, T_DOOR - dhw], [T_DOOR + dhw, T_SG]] as const) {
      lbox(a, b, -0.38, 0.04, Y_EAVE_C - 0.16, Y_EAVE_C + 0.04, true);
    }
    lbox(T_SG - 0.02, T_SG + 0.26, -0.38, E_SG, Y_EAVE_C - 0.16, Y_EAVE_C + 0.04, true);

    // Two shouldered-gable west wall dormers (over canted bay & portal)
    wallDormer(T_BAY, 0, 2.95, -1, Y_EAVE_C, dw);
    wallDormer(T_DOOR, 0, 2.95, -1, Y_EAVE_C, dw);

    // Flanking dark-brown downspouts with tapered leader heads on either side of the canted bay
    downspout(10.67, -0.08, Y_BASE - 0.8, Y_EAVE_C - 0.04);
    downspout(14.18, -0.08, Y_F1, Y_EAVE_C - 0.04);
  }

  // Two-story projecting canted bay (t = 10.80..14.05, flat front 1.95 m, projects west to e = -0.80)
  {
    const pts: [number, number][] = [[10.80, 0], [11.45, -0.80], [13.40, -0.80], [14.05, 0]];
    const yTop = 81.22, tBayMid = 12.425;
    const plaque = bayPlaqueTex();
    for (let i = 0; i < 3; i++) {
      const [t0, e0] = pts[i], [t1, e1] = pts[i + 1];
      const fw = new Wall(g, t0, e0, t1, e1);
      const mid = i === 1, ww = mid ? 1.44 : 0.60, cols = mid ? 2 : 1;
      fw.build(rectCCW(0, fw.L, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
      fw.build(rectCCW(0, fw.L, Y_BASE, yTop), P('brickold'), BRICK_25, [
        { s: fw.L / 2, w: ww, y0: 74.52, y1: 77.08, cols, transom: 76.26, style: 'plain', stoneMullion: mid, fineGrid: [2, 4], lit: true },
        { s: fw.L / 2, w: ww, y0: 78.30, y1: 80.18, cols, style: 'plain', stoneMullion: mid, fineGrid: [2, 4] },
      ], 0, 0.16);
      // Molded horizontal cast-stone stringcourses & flat molded parapet coping
      for (const [by, bh, bo, bd, c] of [
        [74.40, 0.12, 0.035, 0.13, STONE_D],
        [77.08, 0.14, 0.04, 0.14, STONE],
        [78.18, 0.12, 0.04, 0.14, STONE_D],
        [80.18, 0.14, 0.045, 0.15, STONE],
        [yTop - 0.14, 0.12, 0.055, 0.19, STONE],
        [yTop - 0.02, 0.08, 0.065, 0.23, STONE_D],
      ] as const) {
        g.set(P('concrete'), c);
        fw.bar(fw.L / 2, by, fw.L + 0.08, bh, bo, bd);
      }
      // Quoined cast-stone corner piers on each facet edge
      g.set(P('concrete'), STONE);
      for (const sg of [0, 1]) {
        const es = sg === 0 ? 0.095 : fw.L - 0.095;
        fw.bar(es, Y_BASE, 0.19, yTop - Y_BASE - 0.14, 0.025, 0.075);
        const dir = sg === 0 ? 1 : -1;
        for (const qy of [77.34, 77.78, 80.42, 80.80]) {
          fw.bar(es + dir * 0.125, qy, 0.08, 0.20, 0.022, 0.065);
        }
      }
      if (mid) {
        // Two centered carved square cast-stone relief plaques (spandrel & parapet)
        g.set(P('concrete'), STONE);
        fw.bar(fw.L / 2, 77.40, 0.62, 0.60, 0.028, 0.07);
        fw.bar(fw.L / 2, 80.44, 0.56, 0.52, 0.028, 0.07);
        decal(plaque, 0.56, 0.54, -0.870, 77.70, tBayMid, -Math.PI / 2, { bump: 0.05, rough: 0.88 });
        decal(plaque, 0.50, 0.46, -0.870, 80.70, tBayMid, -Math.PI / 2, { bump: 0.05, rough: 0.88 });
      }
      cwall(t0, e0, t1, e1, Y_SKIRT, yTop);
    }
    // Flat roof cap of the canted bay
    g.set(P('gravelroof'), ROOF_FLAT);
    const ring = [...pts, [14.05, 0.10], [10.80, 0.10]].flatMap(([t, e]) => toW(t, e));
    g.flat(ring, undefined, yTop - 0.10);
    col.flat(ring, undefined, yTop - 0.10);
  }

  // =========================================================================
  // 2. 1925 MAIN HOUSE: SOUTH (NE 45th St), EAST (ALLEY), NECK, NORTH & ROOFS
  // =========================================================================
  // Main south facade (t = 24.35, e = 0.85..14.50), 3 wall dormers, chimney & 2-story south pavilion
  {
    const W = E_SE - E_SG; // 13.65 m
    const wS = new Wall(g, T_1925_S, E_SG, T_1925_S, E_SE);
    const sPav0 = E_PAV0 - E_SG; // 3.25
    const yPlW = 72.60; // stepped-up plinth behind raised SW lawn/ivy
    // Low gray concrete plinth (brick runs down to Y_S_PLINTH = 72.02 on pavilion & E bay)
    wS.build([
      [0, Y_SKIRT], [W, Y_SKIRT], [W, Y_S_PLINTH], [sPav0, Y_S_PLINTH], [sPav0, yPlW], [0, yPlW],
    ], P('concrete'), FOUND, []);

    // 3 shouldered-gable south wall dormers (e = 2.50, 7.65, 12.85) -> notch wall to Y_EAVE_C - 0.9
    const dEs = [2.50, 7.65, 12.85] as const;
    const dw = 1.92, dhw = dw / 2;
    const sW = dEs[0] - E_SG, sC = dEs[1] - E_SG, sE = dEs[2] - E_SG;
    const outS: Pt[] = [
      [0, yPlW], [sPav0, yPlW], [sPav0, Y_S_PLINTH], [W, Y_S_PLINTH], [W, Y_EAVE_C],
      [sE + dhw, Y_EAVE_C], [sE + dhw, Y_EAVE_C - 0.9], [sE - dhw, Y_EAVE_C - 0.9], [sE - dhw, Y_EAVE_C],
      [sC + dhw, Y_EAVE_C], [sC + dhw, Y_EAVE_C - 0.9], [sC - dhw, Y_EAVE_C - 0.9], [sC - dhw, Y_EAVE_C],
      [sW + dhw, Y_EAVE_C], [sW + dhw, Y_EAVE_C - 0.9], [sW - dhw, Y_EAVE_C - 0.9], [sW - dhw, Y_EAVE_C],
      [0, Y_EAVE_C],
    ];
    wS.build(outS, P('brickold'), BRICK_25, [
      // F1 flanking bays (paired casement with upper transom)
      { s: sW, w: 1.52, y0: 74.55, y1: 77.05, cols: 2, transom: 76.24, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      { s: sE, w: 1.52, y0: 74.55, y1: 77.05, cols: 2, transom: 76.24, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      // F2 (3 bays aligned under dormers; center is wide paired door/window onto pavilion deck)
      { s: sW, w: 1.52, y0: 78.30, y1: 80.18, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
      { s: sC, w: 1.95, y0: Y_UPPER_DECK, y1: 80.18, cols: 2, style: 'quoin', fineGrid: [2, 3] },
      { s: sE, w: 1.52, y0: 78.30, y1: 80.18, cols: 2, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
    ]);
    for (const de of dEs) wallDormer(de, T_1925_S, 22.0, 1, Y_EAVE_C, dw, 't', 0.96);

    // South eave fascia/gutter (interrupted by the 3 wall dormers & exterior chimney)
    g.set(P('concrete'), FRAME);
    for (const [a, b] of [
      [E_SG + 0.32, dEs[0] - dhw], [dEs[0] + dhw, 4.68], [5.92, dEs[1] - dhw],
      [dEs[1] + dhw, dEs[2] - dhw], [dEs[2] + dhw, E_SE - 0.30],
    ] as const) {
      lbox(T_1925_S - 0.04, T_1925_S + 0.30, a, b, Y_EAVE_C - 0.16, Y_EAVE_C + 0.04, true);
    }

    // Small gray satellite dish between W bay and chimney (e ≈ 4.15, y ≈ 81.1, t = 24.55)
    k.box(0.08, 0.12, 0.04, { p: [4.15, 80.98, T_1925_S + 0.02], c: '#484b50', m: 0.5, g: 0.55 });
    k.cyl(0.02, 0.02, 0.24, { p: [4.15, 81.03, T_1925_S + 0.12], r: [Math.PI / 2 - 0.35, 0, 0], c: '#484b50', m: 0.55, g: 0.5 }, 8);
    k.lathe([[0, -0.012], [0.16, 0.012], [0.29, 0.074], [0.29, 0.09], [0.16, 0.025], [0, 0]],
      { p: [4.15, 81.10, 24.55], r: [1.05, 0.28, 0], c: '#9fa3a6', m: 0.2, g: 0.52 }, 16);
    k.box(0.022, 0.022, 0.28, { p: [4.19, 81.02, 24.69], r: [-0.38, 0.25, 0], c: '#4b4e53', m: 0.5, g: 0.5 });
    k.box(0.06, 0.05, 0.07, { p: [4.23, 81.09, 24.81], c: '#35373b', g: 0.55 });

    // Downspouts with tapered leader heads (SW corner, just west of E dormer, SE corner)
    for (const de of [1.05, 11.45, 14.28]) {
      downspout(T_1925_S + 0.08, de, tat(T_1925_S + 0.10, de) - 0.2, Y_EAVE_C - 0.04);
    }

    // Tall exterior south chimney (west of center, between W & C dormers: e = 4.68..5.92 -> 4.82..5.78)
    g.set(P('brickold'), BRICK_25);
    lbox(T_1925_S - 0.08, 24.90, 4.68, 5.92, Y_UPPER_DECK - 0.05, Y_EAVE_C);
    lbox(T_1925_S - 0.20, 24.80, 4.82, 5.78, Y_EAVE_C, Y_CHIM_S - 0.50);
    // Sloped STONE_D-capped shoulders narrowing from (4.68..5.92, 24.90) to (4.82..5.78, 24.80)
    {
      const y0 = Y_EAVE_C, y1 = Y_EAVE_C + 0.34, tB = T_1925_S - 0.06;
      const b = [toV(tB, 4.66, y0), toV(24.92, 4.66, y0), toV(24.92, 5.94, y0), toV(tB, 5.94, y0)];
      const u = [toV(tB, 4.81, y1), toV(24.81, 4.81, y1), toV(24.81, 5.79, y1), toV(tB, 5.79, y1)];
      g.set(P('concrete'), STONE_D);
      g.quad(b[0], b[1], u[1], u[0], toN(0, -0.34, 0.15), [0, 0, 0.63, 0, 0.52, 0.37, 0, 0.37]);
      g.quad(b[1], b[2], u[2], u[1], toN(0.34, 0, 0.11), [0, 0, 1.28, 0, 0.98, 0.36, 0, 0.36]);
      g.quad(b[2], b[3], u[3], u[2], toN(0, 0.34, 0.15), [0, 0, 0.63, 0, 0.52, 0.37, 0, 0.37]);
      lbox(tB, 24.92, 4.66, 5.94, y0 - 0.05, y0, true);
    }
    // Corbeled brick & stone cap (top at Y_CHIM_S = 88.90) + 3 clay flue pots (88.90..89.15)
    g.set(P('brickold'), BRICK_25D);
    lbox(T_1925_S - 0.24, 24.84, 4.78, 5.82, Y_CHIM_S - 0.50, Y_CHIM_S - 0.36, true);
    g.set(P('brickold'), BRICK_25);
    lbox(T_1925_S - 0.29, 24.89, 4.73, 5.87, Y_CHIM_S - 0.36, Y_CHIM_S - 0.14, true);
    g.set(P('concrete'), STONE_D);
    lbox(T_1925_S - 0.32, 24.92, 4.70, 5.90, Y_CHIM_S - 0.14, Y_CHIM_S, true);
    g.set(P('brick'), POT);
    for (const pe of [5.00, 5.30, 5.60]) lbox(24.38, 24.58, pe - 0.09, pe + 0.09, Y_CHIM_S, Y_CHIM_S + 0.25);
    // Dark wrought-iron S-scroll tie-rod anchor on south face at y ≈ 84.35, tilted ~30° (BL -> TR)
    {
      const iron = { c: '#22201e', m: 0.72, g: 0.45 };
      const cy = 84.35, rS = 0.15, tilt = -Math.PI / 6, ct = Math.cos(tilt), st = Math.sin(tilt);
      const rp = (dx: number, dy: number): V3 => [5.30 + dx * ct - dy * st, cy + dx * st + dy * ct, 24.82];
      const a0 = Math.PI * 0.15, ex = rS * Math.cos(a0), ey = rS + rS * Math.sin(a0);
      k.tor(rS, 0.018, { p: rp(0, rS), r: [0, 0, a0 + tilt], ...iron }, Math.PI * 1.35);
      k.tor(rS, 0.018, { p: rp(0, -rS), r: [0, 0, -Math.PI * 0.85 + tilt], ...iron }, Math.PI * 1.35);
      k.cyl(0.038, 0.038, 0.036, { p: [5.30, cy, 24.825], r: [Math.PI / 2, 0, 0], ...iron }, 8);
      k.sph(0.028, { p: rp(ex, ey), ...iron }, 8);
      k.sph(0.028, { p: rp(-ex, -ey), ...iron }, 8);
    }
    cbox(T_1925_S - 0.05, 24.90, 4.68, 5.92, Y_UPPER_DECK, Y_EAVE_C);
    cbox(T_1925_S - 0.20, 24.80, 4.82, 5.78, Y_EAVE_C, Y_CHIM_S);

    // 2-story projecting south pavilion (e = 4.10..11.20, t = 24.35..27.10, center e = 7.65)
    const pW = E_PAV1 - E_PAV0, pD = T_PAV - T_1925_S, sMid = pW / 2; // 7.10, 2.75, 3.55
    const yPar = 78.00, yParC = 78.14, yCop = 78.08, yCopC = 78.22;
    const ySD = Math.max(tat(T_PAV, 7.65) + 0.36, 71.15);
    const yPl = Math.max(Y_S_PLINTH, ySD + 0.25);
    const dHW = 0.62, yDS = Math.min(ySD + 1.80, 73.02), dRise = 0.42;
    const spS = new Wall(g, T_PAV, E_PAV0, T_PAV, E_PAV1);

    // Low FOUND concrete plinth split cleanly around the recessed south doorway
    g.set(P('concrete'), FOUND);
    spS.face(rectCCW(0, sMid - dHW, Y_SKIRT, yPl), [], 0);
    spS.face(rectCCW(sMid + dHW, pW, Y_SKIRT, yPl), [], 0);
    spS.face(rectCCW(sMid - dHW, sMid + dHW, Y_SKIRT, ySD), [], 0);

    // Brick south face (door arch woven into bottom edge; center parapet steps up on e = 6.95..8.35)
    const doorArchPl = archCW(sMid, dHW, yPl, yDS, dRise, 10);
    const outPav: Pt[] = [
      [0, yPl], ...doorArchPl, [pW, yPl],
      [pW, yPar], [8.35 - E_PAV0, yPar], [8.35 - E_PAV0, yParC],
      [6.95 - E_PAV0, yParC], [6.95 - E_PAV0, yPar], [0, yPar],
    ];
    spS.build(outPav, P('brickold'), BRICK_25, [
      // Flanking narrow basement windows in cast-stone surrounds
      { s: 5.18 - E_PAV0, w: 0.78, y0: 72.18, y1: 73.46, cols: 1, rows: 1, style: 'stone' },
      { s: 10.12 - E_PAV0, w: 0.78, y0: 72.18, y1: 73.46, cols: 1, rows: 1, style: 'stone' },
      // F1 sunroom: 3 arched brick-voussoir leaded-glass windows (no cream stone surrounds)
      { s: 5.18 - E_PAV0, w: 1.28, y0: 74.85, y1: 76.95, arch: 0.34, cols: 1, fineGrid: [4, 5], style: 'voussoir', lit: true },
      { s: sMid, w: 2.40, y0: 74.85, y1: 76.95, arch: 0.38, cols: 1, fineGrid: [6, 5], style: 'voussoir', lit: true },
      { s: 10.12 - E_PAV0, w: 1.28, y0: 74.85, y1: 76.95, arch: 0.34, cols: 1, fineGrid: [4, 5], style: 'voussoir' },
    ]);
    // Small cast-stone upper corner ears on the 2 flanking basement windows
    g.set(P('concrete'), STONE);
    for (const ws of [5.18 - E_PAV0, 10.12 - E_PAV0]) {
      for (const sg of [-1, 1]) spS.bar(ws + sg * 0.54, 73.12, 0.09, 0.24, 0.028, 0.075);
    }

    // Centered recessed arched Tudor doorway (e = 7.65): STONE surround, toothed jambs, spandrels & hood
    const pHW = 0.90, pTop = 73.68, yDBot = ySD - 0.04;
    const surArch = archCW(sMid, dHW, yDBot, yDS, dRise, 10);
    g.set(P('concrete'), STONE);
    spS.face([[sMid - pHW, yDBot], ...surArch, [sMid + pHW, yDBot], [sMid + pHW, pTop], [sMid - pHW, pTop]], [], 0.09);
    spS.band([[sMid - pHW, yDBot], [sMid - pHW, pTop], [sMid + pHW, pTop], [sMid + pHW, yDBot]], -0.02, 0.09, -1);
    for (const sg of [-1, 1]) {
      g.set(P('concrete'), STONE);
      for (let q = 0; q < 3; q++) spS.bar(sMid + sg * (pHW + 0.04), ySD + 0.28 + q * 0.72, 0.08, 0.26, 0.035, 0.09);
      const sp: Pt[] = sg < 0
        ? [[sMid - 0.78, yDS + 0.16], [sMid - 0.30, pTop - 0.12], [sMid - 0.78, pTop - 0.12]]
        : [[sMid + 0.78, yDS + 0.16], [sMid + 0.78, pTop - 0.12], [sMid + 0.30, pTop - 0.12]];
      g.set(P('concrete'), STONE_D);
      spS.face(sp, [], 0.102);
      g.set(P('concrete'), STONE);
      spS.bar(sMid + sg * 0.65, pTop - 0.30, 0.11, 0.11, 0.11, 0.028);
    }
    g.set(P('concrete'), STONE_D);
    spS.bar(sMid, pTop, pHW * 2 + 0.14, 0.10, 0.08, 0.18);
    for (const sg of [-1, 1]) spS.bar(sMid + sg * (pHW + 0.025), pTop - 0.18, 0.08, 0.20, 0.075, 0.16);
    // Small protruding stone/keypad block on left jamb
    g.set(P('concrete'), STONE);
    spS.bar(sMid - pHW - 0.08, ySD + 1.56, 0.16, 0.20, 0.055, 0.13);
    k.box(0.08, 0.11, 0.02, { p: [7.65 - pHW - 0.08, ySD + 1.66, T_PAV + 0.125], c: '#3a3936', g: 0.55 });
    // Two receding molded arch orders (recessed ~0.22 m behind brick face)
    for (let r = 0; r < 2; r++) {
      const ar = archCW(sMid, dHW - r * 0.075, ySD, yDS + r * 0.01, dRise - r * 0.06, 10);
      const oF = 0.09 - r * 0.155, oB = oF - 0.155;
      g.set(P('concrete'), r === 0 ? STONE : STONE_D);
      spS.band(ar, oB, oF, 1);
      if (r === 0) spS.archTrim(archCW(sMid, dHW - 0.075, ySD, yDS + 0.01, dRise - 0.06, 10), 0.08, oB - 0.01, oB + 0.01);
    }
    // Recessed honey-oak arched door + 3D dark lockset handle + small centered bulkhead light above lintel
    const dTop = yDS + dRise - 0.04;
    g.set(P('planks'), WOOD_DOOR);
    spS.face(rectCCW(sMid - 0.56, sMid + 0.56, ySD, dTop + 0.04), [], -0.23);
    decal(southDoorTex(), 1.10, dTop - ySD, 7.65, (ySD + dTop) / 2, T_PAV - 0.218, 0, { bump: 0.025, rough: 0.68 });
    k.box(0.11, 0.03, 0.045, { p: [7.65 - 0.39, ySD + 1.00, T_PAV - 0.195], c: '#1b1a18', m: 0.7, g: 0.42 });
    k.rbox(0.24, 0.14, 0.09, 0.03, { p: [7.65, 73.89, T_PAV + 0.045], c: '#262422', m: 0.6, g: 0.5 });
    k.rbox(0.15, 0.075, 0.05, 0.02, { p: [7.65, 73.89, T_PAV + 0.08], c: '#ffe0a3', g: 0.3, e: 1.6 });

    // South-door 3 low concrete steps + sloping walkway (e = 6.55..8.75) to NE 45th St sidewalk
    {
      const e0 = 6.55, e1 = 8.75, tStEnd = 28.12, yW0 = tat(tStEnd, 7.65) + 0.02;
      g.set(P('concrete'), CONC);
      lbox(T_PAV - 0.24, 27.52, e0, e1, ySD - 0.85, ySD - 0.01);
      cbox(T_PAV - 0.24, 27.52, e0, e1, ySD - 0.85, ySD - 0.01);
      const yS1 = ySD - 0.01 - (ySD - 0.01 - yW0) / 3;
      const yS2 = ySD - 0.01 - (2 * (ySD - 0.01 - yW0)) / 3;
      for (const [ta, tb, ys] of [[27.52, 27.82, yS1], [27.82, tStEnd, yS2]] as const) {
        lbox(ta, tb, e0, e1, ys - 0.70, ys);
        cbox(ta, tb, e0, e1, ys - 0.70, ys);
      }
      const nSeg = 4, tEnd0 = sw45T(e0) - 1.25, tEnd1 = sw45T(e1) - 1.25;
      for (let i = 0; i < nSeg; i++) {
        const f0 = i / nSeg, f1 = (i + 1) / nSeg;
        const ta0 = tStEnd + (tEnd0 - tStEnd) * f0, tb0 = tStEnd + (tEnd0 - tStEnd) * f1;
        const ta1 = tStEnd + (tEnd1 - tStEnd) * f0, tb1 = tStEnd + (tEnd1 - tStEnd) * f1;
        const ya0 = tat(ta0, e0) + 0.025, yb0 = tat(tb0, e0) + 0.025;
        const ya1 = tat(ta1, e1) + 0.025, yb1 = tat(tb1, e1) + 0.025;
        g.set(P('concrete'), CONC);
        roofQuad([ta0, e0, ya0], [tb0, e0, yb0], [tb1, e1, yb1], [ta1, e1, ya1], true);
        g.set(P('concrete'), CONC_D);
        g.quad(toV(ta0, e0, ya0 - 0.22), toV(tb0, e0, yb0 - 0.22), toV(tb0, e0, yb0), toV(ta0, e0, ya0), toN(0, -1), [0, 0, 0.5, 0, 0.5, 0.22, 0, 0.22]);
        g.quad(toV(ta1, e1, ya1 - 0.22), toV(tb1, e1, yb1 - 0.22), toV(tb1, e1, yb1), toV(ta1, e1, ya1), toN(0, 1), [0, 0, 0.5, 0, 0.5, 0.22, 0, 0.22]);
      }
    }

    // Dark weathered molded belt course (y = 74.05..74.22) + diaper-work brick frieze (74.22..74.84)
    g.set(P('concrete'), STONE_D);
    lbox(T_PAV - 0.02, T_PAV + 0.08, E_PAV0 - 0.06, E_PAV1 + 0.06, 74.05, 74.11, true);
    lbox(T_1925_S, T_PAV + 0.06, E_PAV0 - 0.06, E_PAV0 + 0.02, 74.05, 74.11, true);
    lbox(T_1925_S, T_PAV + 0.06, E_PAV1 - 0.02, E_PAV1 + 0.06, 74.05, 74.11, true);
    g.set(P('concrete'), HOOD_D);
    lbox(T_PAV - 0.02, T_PAV + 0.11, E_PAV0 - 0.09, E_PAV1 + 0.09, 74.11, 74.22, true);
    lbox(T_1925_S, T_PAV + 0.09, E_PAV0 - 0.09, E_PAV0 + 0.02, 74.11, 74.22, true);
    lbox(T_1925_S, T_PAV + 0.09, E_PAV1 - 0.02, E_PAV1 + 0.09, 74.11, 74.22, true);
    const dTex = diaperBrickTex();
    if (dTex) {
      dTex.repeat.set(4, 1);
      decal(dTex, 6.80, 0.62, 7.65, 74.53, T_PAV + 0.015, 0, { bump: 0.022, rough: 0.92 });
    }
    // Small rectangular floodlight centered above middle F1 arch
    k.rbox(0.22, 0.13, 0.10, 0.018, { p: [7.65, 77.22, T_PAV + 0.05], c: '#484a4d', m: 0.45, g: 0.55 });
    k.box(0.15, 0.075, 0.02, { p: [7.65, 77.21, T_PAV + 0.10], r: [0.22, 0, 0], c: '#fff0cc', g: 0.25, e: 1.2 });

    // Pavilion W (e = 4.10) & E (e = 11.20) return walls, each with 1 arched 'voussoir' window
    for (const [t0, e, t1] of [[T_1925_S, E_PAV0, T_PAV], [T_PAV, E_PAV1, T_1925_S]] as const) {
      const rw = new Wall(g, t0, e, t1, e);
      rw.build(rectCCW(0, pD, Y_SKIRT, yPl), P('concrete'), FOUND, []);
      rw.build(rectCCW(0, pD, yPl, yPar), P('brickold'), BRICK_25, [
        { s: pD / 2, w: 1.36, y0: 74.85, y1: 76.95, arch: 0.34, cols: 1, fineGrid: [4, 5], style: 'voussoir' },
      ]);
    }
    // Intermittent STONE quoin blocks on pavilion SW & SE corners
    g.set(P('concrete'), STONE);
    const qYs = [72.05, 72.72, 73.38, 74.48, 75.20, 75.92, 76.64, 77.28];
    qYs.forEach((qy, idx) => {
      const lw = idx % 2 === 0 ? 0.28 : 0.18, lt = idx % 2 === 0 ? 0.18 : 0.28;
      lbox(T_PAV - lt, T_PAV + 0.025, E_PAV0 - 0.025, E_PAV0 + lw, qy, qy + 0.22, true);
      lbox(T_PAV - lt, T_PAV + 0.025, E_PAV1 - lw, E_PAV1 + 0.025, qy, qy + 0.22, true);
    });

    // Pavilion parapet thickness, STONE_D coping (78.08, center step 78.22), medallion & 8 bosses
    g.set(P('brickold'), BRICK_25);
    lbox(T_PAV - 0.24, T_PAV - 0.004, E_PAV0 + 0.004, E_PAV1 - 0.004, Y_UPPER_DECK, yPar);
    lbox(T_PAV - 0.24, T_PAV - 0.004, 6.95, 8.35, yPar, yParC);
    lbox(T_1925_S, T_PAV - 0.24, E_PAV0 + 0.004, E_PAV0 + 0.24, Y_UPPER_DECK, yPar);
    lbox(T_1925_S, T_PAV - 0.24, E_PAV1 - 0.24, E_PAV1 - 0.004, Y_UPPER_DECK, yPar);
    g.set(P('concrete'), STONE_D);
    lbox(T_PAV - 0.28, T_PAV + 0.06, E_PAV0 - 0.06, 6.95, yPar, yCop, true);
    lbox(T_PAV - 0.28, T_PAV + 0.06, 8.35, E_PAV1 + 0.06, yPar, yCop, true);
    lbox(T_PAV - 0.29, T_PAV + 0.07, 6.92, 8.38, yParC, yCopC, true);
    lbox(T_1925_S, T_PAV - 0.24, E_PAV0 - 0.06, E_PAV0 + 0.28, yPar, yCop, true);
    lbox(T_1925_S, T_PAV - 0.24, E_PAV1 - 0.28, E_PAV1 + 0.06, yPar, yCop, true);
    g.set(P('concrete'), STONE);
    spS.bar(sMid, 77.44, 0.56, 0.56, 0.025, 0.06);
    decal(bayPlaqueTex(), 0.52, 0.52, 7.65, 77.72, T_PAV + 0.058, 0, { bump: 0.05, rough: 0.88 });
    for (const be of [4.56, 5.19, 5.82, 6.45, 8.85, 9.48, 10.11, 10.74]) {
      spS.bar(be - E_PAV0, 77.61, 0.14, 0.14, 0.025, 0.055);
    }

    // Walkable wood-decked F2 surface (Y_UPPER_DECK = 77.82) & wrought-iron frieze railing (h = 0.98)
    g.set(P('planks'), DECK);
    flatRect(T_1925_S, T_PAV - 0.22, E_PAV0 + 0.22, E_PAV1 - 0.22, Y_UPPER_DECK, 1, true);
    cbox(T_1925_S, T_PAV, E_PAV0, E_PAV1, Y_SKIRT, Y_UPPER_DECK);
    railing(T_1925_S + 0.04, 4.22, 26.95, 4.22, yCop, 0.98, FRAME, true);
    railing(26.95, 4.22, 26.95, 11.08, yCop, 0.98, FRAME, true);
    railing(26.95, 11.08, T_1925_S + 0.04, 11.08, yCop, 0.98, FRAME, true);
    cwall(T_1925_S, 4.22, 26.95, 4.22, Y_UPPER_DECK, yCop);
    cwall(26.95, 4.22, 26.95, 11.08, Y_UPPER_DECK, yCop);
    cwall(26.95, 11.08, T_1925_S, 11.08, Y_UPPER_DECK, yCop);

    // Refit DJ booth, twin CDJs, mixer, laptop, subwoofer, 2 PAR housings & 2 tripod PA speakers (facing +t)
    const yd = Y_UPPER_DECK, tbT = 26.36, tbH = 0.94, tbY = yd + tbH;
    const blk = { c: '#181920', g: 0.52, m: 0.25 }, mtl = { c: '#262932', g: 0.38, m: 0.65 };
    k.rbox(1.82, tbH, 0.56, 0.02, { p: [DJ_E, yd + tbH / 2, tbT], ...blk });
    k.rbox(1.88, 0.045, 0.62, 0.01, { p: [DJ_E, tbY + 0.01, tbT], c: '#23242c', g: 0.42, m: 0.35 });
    const facTex = djFacadeTex();
    if (facTex) {
      const fm = new THREE.Mesh(
        new THREE.PlaneGeometry(1.68, 0.78),
        new THREE.MeshStandardMaterial({
          map: facTex, emissiveMap: facTex, emissive: new THREE.Color('#ffffff'),
          emissiveIntensity: 0.55, roughness: 0.55,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        }),
      );
      fm.position.set(DJ_E, yd + 0.50, tbT + 0.286);
      fm.matrixAutoUpdate = false;
      fm.updateMatrix();
      localGroup.add(fm);
    }
    cbox(tbT - 0.30, tbT + 0.30, DJ_E - 0.93, DJ_E + 0.93, yd, tbY + 0.06);
    // Twin-CDJ controller + 4-channel mixer (DJ stands on -z side at DJ_T = 25.82)
    const cy = tbY + 0.032, ct = 26.30;
    k.rbox(1.02, 0.065, 0.40, 0.012, { p: [DJ_E, cy + 0.032, ct], c: '#15161c', g: 0.36, m: 0.5 });
    for (const sg of [-1, 1] as const) {
      const jx = DJ_E + sg * 0.31;
      k.cyl(0.115, 0.12, 0.022, { p: [jx, cy + 0.072, ct - 0.02], c: '#2d313b', g: 0.3, m: 0.75 }, 18);
      k.tor(0.105, 0.008, { p: [jx, cy + 0.084, ct - 0.02], r: [Math.PI / 2, 0, 0], c: sg < 0 ? '#a855f7' : '#22d3ee', g: 0.2, e: -1.1 }, Math.PI * 2);
      k.cyl(0.042, 0.042, 0.026, { p: [jx, cy + 0.074, ct - 0.02], c: '#111318', g: 0.25 }, 12);
      for (let p = 0; p < 4; p++) {
        k.box(0.032, 0.01, 0.026, { p: [jx - 0.06 + p * 0.04, cy + 0.068, ct - 0.145], c: ['#22d3ee', '#e8c547', '#ec4899', '#a855f7'][p], e: -0.9 });
      }
      k.box(0.16, 0.012, 0.07, { p: [jx, cy + 0.072, ct + 0.13], r: [-0.35, 0, 0], c: '#38bdf8', e: -0.8 });
    }
    for (let f = -1.5; f <= 1.5; f += 1) {
      k.box(0.016, 0.018, 0.09, { p: [DJ_E + f * 0.055, cy + 0.07, ct - 0.04], c: '#9aa0ac', m: 0.7, g: 0.3 });
      k.box(0.014, 0.008, 0.10, { p: [DJ_E + f * 0.055, cy + 0.068, ct + 0.08], c: Math.abs(f) < 1 ? '#22c55e' : '#f59e0b', e: -0.95 });
    }
    // Angled open silver laptop on a raised black stand (screen faces DJ at -z)
    const lx = DJ_E - 0.68, lz = tbT - 0.03, lYaw = -0.24;
    k.box(0.24, 0.20, 0.03, { p: [lx + Math.sin(lYaw) * 0.05, cy + 0.10, lz + Math.cos(lYaw) * 0.05], r: [0, lYaw, 0], ...mtl });
    k.rbox(0.34, 0.018, 0.24, 0.005, { p: [lx, cy + 0.21, lz], r: [-0.18, lYaw, 0], c: '#c4c9d2', m: 0.75, g: 0.28 });
    k.box(0.28, 0.006, 0.12, { p: [lx + Math.sin(lYaw) * 0.03, cy + 0.222, lz + Math.cos(lYaw) * 0.03], r: [-0.18, lYaw, 0], c: '#1b1d24', g: 0.6 });
    const lidX = lx + Math.sin(lYaw) * 0.115, lidZ = lz + Math.cos(lYaw) * 0.115;
    k.rbox(0.34, 0.22, 0.014, 0.004, { p: [lidX, cy + 0.32, lidZ], r: [0.24, lYaw, 0], c: '#c4c9d2', m: 0.75, g: 0.28 });
    const scrTex = djScreenTex();
    if (scrTex) {
      const sg = new THREE.PlaneGeometry(0.31, 0.19);
      sg.rotateY(Math.PI);
      const sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: scrTex }));
      sm.position.set(lidX - Math.sin(lYaw) * 0.011, cy + 0.322, lidZ - Math.cos(lYaw) * 0.011);
      sm.rotation.set(0.24, lYaw, 0);
      sm.matrixAutoUpdate = false;
      sm.updateMatrix();
      localGroup.add(sm);
    }
    // Compact PAR light housings (front face at 26.58 + 0.055 = 26.635, aligned with SAE_DJ_LIGHTS at 26.64)
    for (const sg of [-1, 1] as const) {
      k.cyl(0.082, 0.082, 0.11, { p: [DJ_E + sg * 0.80, yd + 1.03, tbT + 0.22], r: [Math.PI / 2, 0, 0], ...mtl }, 16);
    }
    // Subwoofer beside booth + 2 tripod PA speakers at e = 5.15 & 10.15, t = 26.35 (clear of chimney)
    k.rbox(0.48, 0.56, 0.48, 0.02, { p: [DJ_E + 1.24, yd + 0.28, tbT], ...blk });
    k.cyl(0.17, 0.14, 0.03, { p: [DJ_E + 1.24, yd + 0.28, tbT + 0.235], r: [Math.PI / 2, 0, 0], c: '#2b2e36', g: 0.65 }, 14);
    for (const [sx, yawS] of [[5.15, 0.14], [10.15, -0.14]] as const) {
      const sz = 26.35;
      k.cyl(0.024, 0.028, 1.38, { p: [sx, yd + 0.69, sz], ...mtl }, 8);
      for (let li = 0; li < 3; li++) {
        const a = li * (Math.PI * 2 / 3) + 0.4;
        const fx = Math.cos(a) * 0.34, fz = Math.sin(a) * 0.34;
        const cv = new THREE.LineCurve3(new THREE.Vector3(sx, yd + 0.44, sz), new THREE.Vector3(sx + fx, yd + 0.02, sz + fz));
        k.add(new THREE.TubeGeometry(cv, 1, 0.016, 6, false), mtl);
      }
      const spY = yd + 1.64;
      k.rbox(0.42, 0.66, 0.34, 0.03, { p: [sx, spY, sz], r: [0.06, yawS, 0], ...blk });
      const nx = Math.sin(yawS) * 0.168, nz = Math.cos(yawS) * 0.168;
      k.cyl(0.15, 0.115, 0.03, { p: [sx + nx, spY - 0.10, sz + nz], r: [Math.PI / 2 + 0.06, 0, -yawS], c: '#2f323b', g: 0.6 }, 14);
      k.cyl(0.05, 0.05, 0.036, { p: [sx + nx, spY - 0.10, sz + nz], r: [Math.PI / 2 + 0.06, 0, -yawS], c: '#111216', g: 0.4 }, 10);
      k.box(0.25, 0.11, 0.025, { p: [sx + nx, spY + 0.16, sz + nz + 0.01], r: [0.06, yawS, 0], c: '#2a2d35', g: 0.5 });
      k.sph(0.016, { p: [sx + nx, spY - 0.26, sz + nz - 0.005], c: '#22c55e', e: -1.4 }, 6);
    }
  }

  // 1925 East (rear, alley-facing) facade (t = 2.75..24.35, utilitarian 'rear' windows)
  {
    // South cross-gable wing (t = 15.55..24.35, e = 14.50, seMid = 19.95, ySh = 82.45, yPk = 87.48)
    const wSELen = T_1925_S - T_SE, shW = 0.48, yShSE = 82.45; // 8.80 m
    const wES = new Wall(g, T_1925_S, E_SE, T_SE, E_SE); // s=0 is t=24.35 (S), s=8.80 is t=15.55 (N)
    wES.build(rectCCW(0, wSELen, Y_SKIRT, Y_BASE), P('concrete'), FOUND, [
      { s: 1.65, w: 1.15, y0: 72.25, y1: 73.55, cols: 2, rows: 1, style: 'basement' },
      { s: 3.55, w: 1.15, y0: 72.25, y1: 73.55, cols: 2, rows: 1, style: 'basement' },
      { s: 5.45, w: 1.15, y0: 72.25, y1: 73.55, cols: 2, rows: 1, style: 'basement' },
      { s: 7.25, w: 1.25, y0: 72.30, y1: 73.58, cols: 2, rows: 1, style: 'basement' },
    ]);
    wES.build([
      [0, Y_BASE], [wSELen, Y_BASE], [wSELen, yShSE], [wSELen - shW, yShSE],
      [wSELen / 2, Y_PEAK], [shW, yShSE], [0, yShSE],
    ], P('brickold'), BRICK_25, [
      // F1: 3 tall narrow closely spaced singles (S-center) + 1 shorter single (N)
      { s: 1.85, w: 0.72, y0: 74.60, y1: 76.95, cols: 1, rows: 2, style: 'rear' },
      { s: 3.05, w: 0.72, y0: 74.60, y1: 76.95, cols: 1, rows: 2, style: 'rear' },
      { s: 4.25, w: 0.72, y0: 74.60, y1: 76.95, cols: 1, rows: 2, style: 'rear' },
      { s: 6.65, w: 0.92, y0: 75.05, y1: 76.90, cols: 1, rows: 2, style: 'rear' },
      // F2: narrow | paired | narrow
      { s: 2.15, w: 0.86, y0: 78.30, y1: 80.05, cols: 1, rows: 2, style: 'rear' },
      { s: 4.40, w: 1.72, y0: 78.30, y1: 80.05, cols: 2, rows: 2, style: 'rear' },
      { s: 6.65, w: 0.86, y0: 78.30, y1: 80.05, cols: 1, rows: 2, style: 'rear' },
      // F3: narrow | paired | narrow
      { s: 2.15, w: 0.86, y0: 81.25, y1: 82.68, cols: 1, rows: 2, style: 'rear' },
      { s: 4.40, w: 1.72, y0: 81.25, y1: 82.72, cols: 2, rows: 2, style: 'rear' },
      { s: 6.65, w: 0.86, y0: 81.25, y1: 82.68, cols: 1, rows: 2, style: 'rear' },
    ]);
    gableCoping(wES, 0, wSELen, shW, yShSE, Y_PEAK, 0.34, true);

    // North-facing return wall (t = 15.55, e = 13.30..14.50) + projecting white-framed AC/window box + downspout
    const wER = new Wall(g, T_SE, E_SE, T_SE, E_E25);
    wER.build(rectCCW(0, E_SE - E_E25, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    wER.build(rectCCW(0, E_SE - E_E25, Y_BASE, Y_EAVE_C), P('brickold'), BRICK_25, []);
    k.box(0.54, 0.72, 0.42, { p: [13.74, 80.50, T_SE - 0.19], c: '#d0cec6', g: 0.55 });
    k.box(0.03, 0.58, 0.30, { p: [14.00, 80.50, T_SE - 0.19], c: '#525558', m: 0.35, g: 0.5 });
    k.box(0.42, 0.58, 0.03, { p: [13.74, 80.50, T_SE - 0.39], c: '#3d4044', m: 0.35, g: 0.5 });
    downspout(T_SE - 0.12, E_E25 + 0.10, tat(T_SE - 0.12, E_E25 + 0.2) - 0.2, Y_EAVE_C - 0.04);

    // Central stairwell bay (t = 11.15..15.55) + north stepped-parapet section (t = 2.75..11.15) at e = 13.30
    const L = T_SE - T_1925_N; // 12.80 m (s = 15.55 - t)
    const wEN = new Wall(g, T_SE, E_E25, T_1925_N, E_E25);
    const tRD = 14.50, sRD = T_SE - tRD, rdHW = 0.48;
    const yRD = tat(tRD, E_E25 + 0.30), yRDTop = Math.min(yRD + 2.02, Y_BASE - 0.20);
    g.set(P('concrete'), FOUND);
    wEN.face(rectCCW(0, sRD - rdHW, Y_SKIRT, Y_BASE), [], 0);
    wEN.face(rectCCW(sRD - rdHW, sRD + rdHW, Y_SKIRT, yRD), [], 0);
    wEN.face(rectCCW(sRD - rdHW, sRD + rdHW, yRDTop, Y_BASE), [], 0);
    wEN.band(rectCW(sRD - rdHW, sRD + rdHW, yRD, yRDTop), -0.22, 0, 1);
    g.set(P('metal'), FRAME);
    wEN.face(rectCCW(sRD - rdHW - 0.02, sRD + rdHW + 0.02, yRD, yRDTop + 0.02), [], -0.22);
    k.box(0.05, 0.12, 0.03, { p: [E_E25 - 0.19, yRD + 0.98, tRD - 0.34], c: '#8f9296', m: 0.7, g: 0.35 });
    g.set(P('concrete'), CONC);
    lbox(tRD - 0.65, tRD + 0.65, E_E25 - 0.22, E_E25 + 0.55, yRD - 0.50, yRD + 0.03);
    wEN.build(rectCCW(sRD + rdHW, L, Y_SKIRT, Y_BASE), P('concrete'), FOUND, [
      { s: T_SE - 13.20, w: 1.00, y0: 72.35, y1: 73.45, cols: 1, rows: 1, style: 'basement' },
      { s: T_SE - 9.45, w: 1.85, y0: 72.45, y1: 73.65, cols: 2, rows: 1, style: 'basement' },
      { s: T_SE - 4.65, w: 2.35, y0: 72.55, y1: 73.68, cols: 3, rows: 1, style: 'basement' },
    ]);
    // Beige utility cabinet (t ≈ 11.85) flanked by 2 yellow steel bollards + exhaust hood & electrical box
    const yCab = tat(11.85, E_E25 + 0.28);
    k.rbox(0.36, 0.86, 0.78, 0.02, { p: [E_E25 + 0.19, yCab + 0.43, 11.85], c: '#b8b09c', m: 0.25, g: 0.62 });
    for (const bt of [11.30, 12.40]) {
      const yb = tat(bt, E_E25 + 0.38);
      k.cyl(0.065, 0.065, 0.92, { p: [E_E25 + 0.38, yb + 0.46, bt], c: '#d8b22c', m: 0.35, g: 0.42 }, 10);
      k.sph(0.065, { p: [E_E25 + 0.38, yb + 0.92, bt], c: '#d8b22c', m: 0.35, g: 0.42 }, 10);
    }
    cbox(11.20, 12.50, E_E25, E_E25 + 0.48, yCab - 0.3, yCab + 0.98);
    // Curved galvanized-metal exhaust hood & beige electrical box above (north-section basement, t ≈ 7.05..7.55)
    k.box(0.06, 0.92, 0.86, { p: [E_E25 + 0.02, 73.08, 7.00], c: '#1f2022', g: 0.7 });
    k.cyl(0.28, 0.28, 0.66, { p: [E_E25 + 0.06, 73.18, 7.00], r: [Math.PI / 2, 0, 0], c: '#9fa4a8', m: 0.78, g: 0.36 }, 12);
    k.box(0.32, 0.32, 0.66, { p: [E_E25 + 0.16, 73.02, 7.00], c: '#969b9f', m: 0.76, g: 0.38 });
    k.box(0.24, 0.52, 0.48, { p: [E_E25 + 0.12, 74.16, 7.62], c: '#beb59e', m: 0.2, g: 0.6 });
    k.cyl(0.02, 0.02, 2.2, { p: [E_E25 + 0.04, 75.52, 7.62], c: '#4a4c4e', m: 0.6, g: 0.5 }, 6);

    // Upper brick wall: stairwell eave 82.10 (no dormers) + stepped parapet (83.40 -> 84.25 -> 83.55)
    const s1 = T_SE - 11.15, s2 = T_SE - 10.45, s3 = T_SE - 3.60;
    const outEN: Pt[] = [
      [0, Y_BASE], [L, Y_BASE], [L, 83.46], [s3, 83.46], [s3, 84.16],
      [s2, 84.16], [s2, 83.31], [s1, 83.31], [s1, Y_EAVE_C], [0, Y_EAVE_C],
    ];
    const sSW = T_SE - 13.35, sNS = T_SE - 9.45, sNM = T_SE - 7.15, sNN = T_SE - 4.65;
    wEN.build(outEN, P('brickold'), BRICK_25, [
      // Central stairwell: 3 stacked wide 3-part windows
      { s: sSW, w: 2.65, y0: 74.30, y1: 76.50, colFrac: [0.24, 0.52, 0.24], rows: 1, style: 'rear' },
      { s: sSW, w: 2.65, y0: 77.10, y1: 79.40, colFrac: [0.24, 0.52, 0.24], transom: 78.65, rows: 1, style: 'rear' },
      { s: sSW, w: 2.65, y0: 80.10, y1: 81.50, colFrac: [0.24, 0.52, 0.24], rows: 1, style: 'rear' },
      // North section F1 (S->N): single (blind) | smaller square-ish single | narrow
      { s: sNS, w: 1.22, y0: 74.95, y1: 76.70, cols: 1, rows: 1, blind: true, style: 'rear' },
      { s: sNM, w: 1.02, y0: 75.35, y1: 76.60, cols: 1, rows: 1, style: 'rear' },
      { s: sNN, w: 0.92, y0: 75.05, y1: 76.65, cols: 1, rows: 2, style: 'rear' },
      // North section F2 (S->N): single | narrow | paired
      { s: sNS, w: 1.24, y0: 78.25, y1: 79.95, cols: 1, rows: 2, style: 'rear' },
      { s: sNM, w: 0.96, y0: 78.25, y1: 79.95, cols: 1, rows: 2, style: 'rear' },
      { s: sNN, w: 1.86, y0: 78.25, y1: 79.95, cols: 2, rows: 2, style: 'rear' },
      // North section F3 (S->N): single | narrow | paired
      { s: sNS, w: 1.18, y0: 81.20, y1: 82.65, cols: 1, rows: 2, style: 'rear' },
      { s: sNM, w: 0.88, y0: 81.20, y1: 82.65, cols: 1, rows: 2, style: 'rear' },
      { s: sNN, w: 1.82, y0: 81.20, y1: 82.65, cols: 2, rows: 2, style: 'rear' },
    ]);
    // Solid backing & thin STONE_D coping for stepped north-section brick parapet (clear of F3 windows y1=82.65)
    for (const [ta, tb, ya, yb] of [
      [10.45, 11.15, Y_EAVE_C - 0.05, 83.31],
      [3.60, 10.45, 82.72, 84.16],
      [T_1925_N, 3.60, Y_NECK_ROOF, 83.46],
    ] as const) {
      g.set(P('brickold'), BRICK_25);
      lbox(ta, tb, E_E25 - 0.28, E_E25 - 0.004, ya, yb);
      g.set(P('concrete'), STONE_D);
      lbox(ta - 0.02, tb + 0.02, E_E25 - 0.32, E_E25 + 0.06, yb, yb + 0.09, true);
      cbox(ta, tb, E_E25 - 0.28, E_E25, ya, yb + 0.09);
    }
    // East stairwell & SE-return eave gutters
    g.set(P('concrete'), FRAME);
    lbox(11.15, T_SE, E_E25 - 0.04, E_E25 + 0.30, Y_EAVE_C - 0.16, Y_EAVE_C + 0.04, true);
    lbox(T_SE - 0.28, T_SE + 0.04, E_E25 + 0.26, E_SE - 0.30, Y_EAVE_C - 0.16, Y_EAVE_C + 0.04, true);
  }

  // Connecting 3-story brick neck (t = -2.35..2.75, e = 7.00..13.30), 1-story north porch & 1925 north wall
  {
    const tNk0 = -2.35, eNk0 = 7.00, yNkB = Y_NECK_PAR - 0.08; // 82.62 brick, 82.70 coping top
    const yBF = 73.75, yBC = 76.05, tB0 = 0.65, tB1 = 2.45, eBB = 11.60;

    // Flat ROOF_68 membrane & exposed E/W brick parapets with STONE_D coping
    g.set(P('gravelroof'), ROOF_68);
    flatRect(tNk0, T_1925_N, eNk0, E_E25, Y_NECK_ROOF, 1, true);
    g.set(P('brickold'), BRICK_25);
    lbox(0.40, T_1925_N, E_E25 - 0.24, E_E25 - 0.004, Y_NECK_ROOF, yNkB);
    lbox(tNk0, T_1925_N, eNk0 + 0.004, eNk0 + 0.24, Y_NECK_ROOF, yNkB);
    g.set(P('concrete'), STONE_D);
    lbox(0.40, T_1925_N, E_E25 - 0.28, E_E25 + 0.05, yNkB, Y_NECK_PAR, true);
    lbox(tNk0, T_1925_N, eNk0 - 0.05, eNk0 + 0.28, yNkB, Y_NECK_PAR, true);

    // Neck east face exposed on t = 0.40..2.75 (2.35 m wide, e = 13.30)
    const wNkE = new Wall(g, T_1925_N, E_E25, 0.40, E_E25); // s = 2.75 - t
    const sB0 = T_1925_N - tB1, sB1 = T_1925_N - tB0; // 0.30 .. 2.10
    wNkE.build(rectCCW(0, 2.35, Y_SKIRT, yBF), P('concrete'), FOUND, []);
    wNkE.build([
      [0, yBF], [sB0, yBF], [sB0, yBC], [sB1, yBC], [sB1, yBF], [2.35, yBF], [2.35, yNkB], [0, yNkB],
    ], P('brickold'), BRICK_25, [
      { s: T_1925_N - 1.45, w: 0.48, y0: 77.70, y1: 79.10, cols: 1, rows: 2, style: 'rear' },
      { s: T_1925_N - 1.45, w: 0.48, y0: 80.55, y1: 81.90, cols: 1, rows: 2, style: 'rear' },
    ]);
    g.set(P('metal'), FRAME);
    wNkE.bar((sB0 + sB1) / 2, yBC, tB1 - tB0 + 0.10, 0.08, 0.01, 0.08);
    // Round galvanized exhaust hood to the upper-left (south) of each tiny neck window
    for (const hy of [79.15, 81.95]) {
      k.cyl(0.21, 0.21, 0.16, { p: [E_E25 + 0.08, hy, 2.02], r: [0, 0, Math.PI / 2], c: '#9fa4a8', m: 0.78, g: 0.34 }, 14);
      k.cyl(0.15, 0.17, 0.04, { p: [E_E25 + 0.15, hy - 0.02, 2.02], r: [0, 0, Math.PI / 2], c: '#4c5054', m: 0.6, g: 0.45 }, 12);
    }
    // Open dark recessed rectangular entryway/breezeway (t = 0.65..2.45, e = 11.60..13.30)
    g.set(P('concrete'), CONC_D);
    flatRect(tB0, tB1, eBB, E_E25, yBF, 1, true);
    g.set(P('concrete'), DARK_68);
    flatRect(tB0, tB1, eBB, E_E25, yBC, -1, false);
    new Wall(g, tB1, E_E25, tB1, eBB).build(rectCCW(0, E_E25 - eBB, yBF, yBC), P('brickold'), BRICK_25D, []);
    new Wall(g, tB0, eBB, tB0, E_E25).build(rectCCW(0, E_E25 - eBB, yBF, yBC), P('brickold'), BRICK_25D, []);
    new Wall(g, tB1, eBB, tB0, eBB).build(rectCCW(0, tB1 - tB0, yBF, yBC), P('concrete'), PED, []);
    k.box(0.18, 0.06, 0.18, { p: [12.45, yBC - 0.03, 1.55], c: '#ffe4ad', g: 0.3, e: 1.1 });

    // 7-step concrete stair (e = 13.30..15.10, t = 0.65..2.45) with black metal pipe handrails & walkable Col
    const eSt1 = 15.10, nSt = 7, run = (eSt1 - E_E25) / nSt;
    const yStBot = tat(1.55, eSt1);
    g.set(P('concrete'), CONC);
    for (let i = 0; i < nSt; i++) {
      const ea = eSt1 - (i + 1) * run, eb = eSt1 - i * run;
      const yt = yStBot + ((i + 1) / nSt) * (yBF - yStBot);
      lbox(tB0, tB1, ea, eb, yStBot - 0.65, yt);
      cbox(tB0, tB1, ea, eb, yStBot - 0.65, yt);
    }
    g.set(P('metal'), FRAME);
    for (const rt of [tB0 + 0.04, tB1 - 0.04]) {
      const yA = yStBot + (yBF - yStBot) / nSt, yB = yBF;
      g.beam(toV(rt, eSt1 - 0.06, yA + 0.90), toV(rt, E_E25 + 0.02, yB + 0.90), 0.038);
      g.beam(toV(rt, eSt1 - 0.06, yA + 0.46), toV(rt, E_E25 + 0.02, yB + 0.46), 0.024);
      for (const f of [0, 0.5, 1]) {
        const pe = (eSt1 - 0.06) + (E_E25 + 0.02 - (eSt1 - 0.06)) * f;
        const py = yA + (yB - yA) * f;
        lbox(rt - 0.02, rt + 0.02, pe - 0.02, pe + 0.02, py - 0.05, py + 0.90);
      }
      cwall(rt, eSt1 - 0.04, rt, E_E25, yStBot, yBF + 0.92);
    }

    // Neck west face (e = 7.00): recessed dark-glass vertical connector slot (t = -2.35..-0.10) + upper closure
    const wNkW = new Wall(g, tNk0, eNk0, T_1925_N, eNk0); // s = t + 2.35
    const sSlot = -0.10 - tNk0; // 2.25
    wNkW.build(rectCCW(0, sSlot, Y_SKIRT, Y_COURT + 0.15), P('concrete'), FOUND, []);
    wNkW.build(rectCCW(0, sSlot, Y_COURT + 0.15, yNkB), P('brickold'), BRICK_25, [
      { s: sSlot / 2, w: 1.72, y0: 73.85, y1: 76.15, cols: 2, rows: 1, style: 'modern' },
      { s: sSlot / 2, w: 1.72, y0: 76.72, y1: 79.35, cols: 2, rows: 1, style: 'modern' },
      { s: sSlot / 2, w: 1.72, y0: 79.80, y1: 82.10, cols: 2, rows: 1, style: 'modern' },
    ], 0, 0.24);
    g.set(P('concrete'), FASCIA_68);
    wNkW.bar(sSlot / 2, Y_SOFFIT, 1.80, 0.43, 0.015, 0.06);
    wNkW.bar(sSlot / 2, 79.40, 1.80, 0.35, 0.015, 0.06);
    wNkW.build(rectCCW(sSlot, T_1925_N - tNk0, Y_NPORCH - 0.10, yNkB), P('brickold'), BRICK_25, []);

    // Neck colliders (leaving breezeway recess open & walkable)
    cbox(tNk0, T_1925_N, eNk0, eBB, Y_SKIRT, Y_NECK_ROOF);
    cbox(tNk0, tB0, eBB, E_E25, Y_SKIRT, Y_NECK_ROOF);
    cbox(tB1, T_1925_N, eBB, E_E25, Y_SKIRT, Y_NECK_ROOF);
    cbox(tB0, tB1, eBB, E_E25, Y_SKIRT, yBF);
    cbox(tB0, tB1, eBB, E_E25, yBC, Y_NECK_ROOF);

    // 1-story north porch (t = -0.10..2.75, e = 0.35..7.00, walkable deck Y_NPORCH = 77.75)
    const tNP = -0.10, eNP = 0.35, npW = eNk0 - eNP, npD = T_1925_N - tNP; // 6.65, 2.85
    const npN = new Wall(g, tNP, eNk0, tNP, eNP); // faces north (NW courtyard)
    npN.build(rectCCW(0, npW, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    npN.build(rectCCW(0, npW, Y_BASE, Y_NPORCH), P('brickold'), BRICK_25, [
      { s: 1.60, w: 1.18, y0: 74.25, y1: 76.78, cols: 1, rows: 3, transom: 76.12, style: 'plain', lit: true },
      { s: 3.32, w: 1.24, y0: 74.25, y1: 76.78, cols: 1, rows: 3, transom: 76.12, style: 'plain', lit: true },
      { s: 5.04, w: 1.18, y0: 74.25, y1: 76.78, cols: 1, rows: 3, transom: 76.12, style: 'plain' },
    ]);
    g.set(P('concrete'), STONE);
    npN.bar(3.32, 76.78, 4.92, 0.14, 0.04, 0.12);
    for (const ms of [1.45, 3.32, 5.20]) npN.bar(ms, 77.04, 0.24, 0.22, 0.03, 0.07);
    const npWWall = new Wall(g, tNP, eNP, T_1925_N, eNP); // faces west (17th Ave NE)
    npWWall.build(rectCCW(0, npD, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    npWWall.build(rectCCW(0, npD, Y_BASE, Y_NPORCH), P('brickold'), BRICK_25, [
      { s: npD / 2, w: 1.42, y0: 74.52, y1: 76.82, cols: 2, transom: 76.12, style: 'quoin', stoneMullion: true, fineGrid: [2, 3] },
    ]);
    // Sloped dark-slate pent trim below the black metal railing (W & N edges, mitered at NW corner)
    g.set(P('shingle'), SLATE);
    roofQuad([tNP - 0.28, eNP - 0.28, 77.38], [T_1925_N, eNP - 0.28, 77.38], [T_1925_N, eNP + 0.02, Y_NPORCH + 0.04], [tNP + 0.02, eNP + 0.02, Y_NPORCH + 0.04], false);
    roofQuad([tNP - 0.28, eNP - 0.28, 77.38], [tNP - 0.28, eNk0, 77.38], [tNP + 0.02, eNk0, Y_NPORCH + 0.04], [tNP + 0.02, eNP + 0.02, Y_NPORCH + 0.04], false);
    g.set(P('concrete'), FRAME);
    lbox(tNP - 0.28, T_1925_N, eNP - 0.28, eNP + 0.01, 77.31, 77.38, true);
    lbox(tNP - 0.28, tNP + 0.01, eNP - 0.28, eNk0, 77.31, 77.38, true);
    g.set(P('concrete'), STONE_D);
    lbox(tNP - 0.02, T_1925_N, eNP - 0.02, eNP + 0.16, Y_NPORCH, Y_NPORCH + 0.08, true);
    lbox(tNP - 0.02, tNP + 0.16, eNP + 0.14, eNk0, Y_NPORCH, Y_NPORCH + 0.08, true);
    g.set(P('gravelroof'), ROOF_FLAT);
    flatRect(tNP + 0.14, T_1925_N, eNP + 0.14, eNk0, Y_NPORCH, 1, true);
    cbox(tNP, T_1925_N, eNP, eNk0, Y_SKIRT, Y_NPORCH);
    railing(tNP + 0.06, eNP + 0.06, T_1925_N - 0.02, eNP + 0.06, Y_NPORCH + 0.08, 0.96, FRAME);
    railing(tNP + 0.06, eNP + 0.06, tNP + 0.06, eNk0 - 0.02, Y_NPORCH + 0.08, 0.96, FRAME);

    // 1925 north wall (t = 2.75): e = 0.00..7.00 above porch + 0.00..0.35 sliver + e = 7.00..13.30 above neck
    const wN = new Wall(g, T_1925_N, eNk0, T_1925_N, 0.00); // s = 7.00 - e
    wN.build(rectCCW(eNk0 - eNP, eNk0, Y_SKIRT, Y_BASE), P('concrete'), FOUND, []);
    wN.build(rectCCW(eNk0 - eNP, eNk0, Y_BASE, Y_NPORCH - 0.12), P('brickold'), BRICK_25, []);
    wN.build(rectCCW(0, eNk0, Y_NPORCH - 0.12, Y_EAVE_W), P('brickold'), BRICK_25, [
      { s: 3.50, w: 1.28, y0: Y_NPORCH, y1: 80.00, cols: 2, rows: 2, style: 'plain' },
      { s: 3.50, w: 1.05, y0: 81.20, y1: 82.42, cols: 1, rows: 2, style: 'plain' },
    ]);
    new Wall(g, T_1925_N, E_E25, T_1925_N, eNk0).build(
      rectCCW(0, E_E25 - eNk0, Y_NECK_ROOF - 0.05, Y_EAVE_W), P('brickold'), BRICK_25, [],
    );
    g.set(P('concrete'), FRAME);
    lbox(T_1925_N - 0.28, T_1925_N + 0.04, 0.34, eNk0, Y_EAVE_W - 0.16, Y_EAVE_W + 0.04, true);
  }

  // 1925 pitched slate roof (watertight: central N-S ridge, S cross-gable, NW wing w/ hipped E end)
  {
    type P3 = [number, number, number];
    const roofTri = (a: P3, b: P3, c: P3, collide = true) => {
      const A = toV(...a), B = toV(...b), C = toV(...c);
      const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
      const e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1];
      let ny = e1[2] * e2[0] - e1[0] * e2[2];
      let nz = e1[0] * e2[1] - e1[1] * e2[0];
      const flip = ny < 0;
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const nl = Math.hypot(nx, ny, nz) || 1;
      const u = Math.hypot(e1[0], e1[1], e1[2]), v = Math.hypot(e2[0], e2[1], e2[2]);
      g.tri(A, B, C, [nx / nl, ny / nl, nz / nl], [0, 0, u, 0, u * 0.5, v]);
      if (collide) { if (flip) col.tri(A, C, B); else col.tri(A, B, C); }
    };

    const nMid = 6.65, swMid = 20.80, seMid = 19.95;
    const eR = 5.40, eHip = 9.20;
    const eNW = 0.33, eSW = 1.20, eSE = 14.18, eNE = 13.15;
    const pS = (Y_RIDGE - Y_EAVE_C) / (T_1925_S - seMid); // 5.10 / 4.40 = 1.1591
    const pW = (Y_RIDGE - Y_EAVE_C) / eR;                 // 5.10 / 5.40 = 0.9444
    const pE = (Y_RIDGE - Y_EAVE_C) / (E_E25 - eR);       // 5.10 / 7.90 = 0.6456
    const pN = (Y_RIDGE - Y_EAVE_W) / (T_NG - nMid);      // 4.40 / 3.90 = 1.1282
    const yS = (t: number) => Y_EAVE_C + pS * (T_1925_S - t);
    const yW = (e: number) => Y_EAVE_C + pW * e;
    const yE = (e: number) => Y_EAVE_C + pE * (E_E25 - e);

    const ySWR = yS(swMid);                               // 86.215
    const eSWHip = (ySWR - Y_EAVE_C) / pW;                // 4.357 (matches spec 4.36)
    const eNWVal = (Y_EAVE_W - Y_EAVE_C) / pW;            // 0.741
    const yENE = yE(eNE);                                 // 82.197
    const tNEVal = T_NG + (Y_EAVE_W - yENE) / pN;         // 11.084 (tucked behind stepped parapet)
    const tSIn = 24.12, ySIn = yS(tSIn);                  // inset behind 0.18 m south dormer glass
    const eWIn = 0.22, yWIn = yW(eWIn);                   // inset behind 0.18 m west dormer glass

    g.set(P('shingle'), SLATE);
    // 1. South E-W slope (single continuous plane) + eave overhang strips between the 3 south dormers
    roofQuad([tSIn, eSW, ySIn], [tSIn, eSWHip, ySIn], [swMid, eSWHip, ySWR], [swMid, eSW, ySWR]);
    roofQuad([tSIn, eSWHip, ySIn], [tSIn, eR, ySIn], [seMid, eR, Y_RIDGE], [swMid, eSWHip, ySWR]);
    roofQuad([tSIn, eR, ySIn], [tSIn, eSE, ySIn], [seMid, eSE, Y_RIDGE], [seMid, eR, Y_RIDGE]);
    const sdhw = 0.96;
    for (const [a, b] of [
      [eSW, 2.50 - sdhw], [2.50 + sdhw, 4.75], [5.85, 7.65 - sdhw],
      [7.65 + sdhw, 12.85 - sdhw], [12.85 + sdhw, eSE],
    ] as const) {
      roofQuad([T_1925_S + 0.28, a, Y_EAVE_C - 0.02], [T_1925_S + 0.28, b, Y_EAVE_C - 0.02], [tSIn, b, ySIn], [tSIn, a, ySIn], false);
    }
    roofQuad([T_1925_S, 4.75, Y_EAVE_C], [T_1925_S, 5.85, Y_EAVE_C], [tSIn, 5.85, ySIn], [tSIn, 4.75, ySIn], false);

    // 2. SE-N slope (valley from (19.95, 5.40, 87.20) to inside corner (15.55, 13.30, 82.10)) + return eave
    roofQuad([T_SE, E_E25, Y_EAVE_C], [T_SE, eSE, Y_EAVE_C], [seMid, eSE, Y_RIDGE], [seMid, eR, Y_RIDGE]);
    roofQuad([T_SE - 0.26, E_E25 + 0.28, Y_EAVE_C - 0.02], [T_SE - 0.26, eSE, Y_EAVE_C - 0.02], [T_SE, eSE, Y_EAVE_C], [T_SE, E_E25, Y_EAVE_C], false);

    // 3. Central N-S west slope + SW-N slope + watertight hip/cricket at the 0.00..0.85 SW step (t = 17.25)
    const tQ = 16.56, tA1 = T_SG - (T_SG - tQ) * (eWIn / E_SG); // 17.071 (collinear with T->Q)
    const ySWIn = yW(eSW), tU = T_SG + (ySWIn - Y_EAVE_C) / pS; // 18.227
    const A0: P3 = [T_NG, eWIn, yWIn], A1: P3 = [tA1, eWIn, yWIn], B0: P3 = [T_NG, eNWVal, Y_EAVE_W];
    const Q: P3 = [tQ, E_SG, yW(E_SG)], Q2: P3 = [tQ, eSW, ySWIn], M: P3 = [T_SG, 1.65, yW(1.65)];
    const U: P3 = [tU, eSW, ySWIn], SW: P3 = [swMid, eSWHip, ySWR];
    const RN: P3 = [nMid, eR, Y_RIDGE], RS: P3 = [seMid, eR, Y_RIDGE];
    const T0: P3 = [T_SG, 0.00, Y_EAVE_C], R0: P3 = [T_SG, E_SG, Y_EAVE_C], S0: P3 = [T_SG, eSW, Y_EAVE_C];
    roofQuad(A0, A1, Q, B0);
    roofQuad(B0, Q, Q2, RN);
    roofQuad(Q2, M, RS, RN);
    roofTri(M, U, SW);
    roofTri(M, SW, RS);
    // SW-N slope & 0.00..0.85 return hip + cricket tucked cleanly behind SW gable parapet
    roofTri(U, SW, [swMid, eSW, ySWR]);
    roofTri(T0, R0, Q);
    roofTri(R0, S0, Q2);
    roofTri(R0, Q2, Q);
    roofTri(Q2, S0, M);
    roofTri(S0, U, M);
    // West central eave overhang strips between the 2 west wall dormers (gutter already built in Section 1)
    const wdhw = 1.02;
    for (const [a, b, bIn] of [[T_NG, T_BAY - wdhw, T_BAY - wdhw], [T_BAY + wdhw, T_DOOR - wdhw, T_DOOR - wdhw], [T_DOOR + wdhw, T_SG, tA1]] as const) {
      roofQuad([a, -0.36, Y_EAVE_C - 0.02], [b, -0.36, Y_EAVE_C - 0.02], [bIn, eWIn, yWIn], [a, eWIn, yWIn], false);
    }
    roofQuad([T_SG + 0.24, -0.36, Y_EAVE_C - 0.02], [T_SG + 0.24, E_SG, Y_EAVE_C - 0.02], R0, T0, false);
    roofTri([T_SG, -0.36, Y_EAVE_C - 0.02], [T_SG + 0.24, -0.36, Y_EAVE_C - 0.02], T0, false);
    roofTri([T_SG, -0.36, Y_EAVE_C - 0.02], T0, A1, false);

    // 4. Central N-S east slope + stairwell eave overhang strip
    roofQuad(RN, RS, [T_SE, E_E25, Y_EAVE_C], [tNEVal, eNE, yENE]);
    roofTri([tNEVal, eNE, yENE], [T_SE, E_E25, Y_EAVE_C], [11.15, E_E25, Y_EAVE_C]);
    roofQuad([11.15, E_E25 + 0.28, Y_EAVE_C - 0.02], [T_SE - 0.26, E_E25 + 0.28, Y_EAVE_C - 0.02], [T_SE, E_E25, Y_EAVE_C], [11.15, E_E25, Y_EAVE_C], false);

    // 5. North E-W wing (west gable at e = 0.00, hipped east end sloping from (6.65, 9.20) to e = 13.15)
    roofQuad([T_1925_N, eNW, Y_EAVE_W], [T_1925_N, eNE, Y_EAVE_W], [nMid, eHip, Y_RIDGE], [nMid, eNW, Y_RIDGE]);
    roofQuad([T_1925_N - 0.26, eNW, Y_EAVE_W - 0.02], [T_1925_N - 0.26, 7.00, Y_EAVE_W - 0.02], [T_1925_N, 7.00, Y_EAVE_W], [T_1925_N, eNW, Y_EAVE_W], false);
    roofQuad([T_NG, eNW, Y_EAVE_W], B0, RN, [nMid, eNW, Y_RIDGE]);
    roofQuad(RN, [nMid, eHip, Y_RIDGE], [T_NG, eNE, Y_EAVE_W], [tNEVal, eNE, yENE]);
    roofTri([T_1925_N, eNE, Y_EAVE_W], [T_NG, eNE, Y_EAVE_W], [nMid, eHip, Y_RIDGE]);

    // Tiny south-facing brick cheek closing NW wing eave step (t = 10.55, e = 0.33..0.741)
    g.set(P('brickold'), BRICK_25);
    g.tri(toV(T_NG, eNW, yW(eNW)), toV(T_NG, eNWVal, Y_EAVE_W), toV(T_NG, eNW, Y_EAVE_W), toN(1, 0, 0), [0, 0, 0.41, 0.39, 0, 0.39]);

    // Flat ROOF_FLAT ceiling/cricket caps tucked beneath slopes & behind stepped east parapet (zero leaks)
    g.set(P('gravelroof'), ROOF_FLAT);
    flatRect(T_1925_N, T_NG, eNW, E_E25 - 0.06, 82.75, 1, false);
    flatRect(T_NG, T_SG, eWIn + 0.02, E_E25 - 0.04, Y_EAVE_C - 0.04, 1, false);
    flatRect(T_SG, tSIn - 0.02, eSW, eSE, Y_EAVE_C - 0.04, 1, false);
    flatRect(T_SE, T_SG, E_E25 - 0.04, eSE, Y_EAVE_C - 0.04, 1, false);

    // Metal ridge & hip caps
    g.set(P('metal'), [68, 72, 78]);
    const yRC = Y_RIDGE + 0.03;
    g.beam(toV(nMid, eNW, yRC), toV(nMid, eHip, yRC), 0.14);
    g.beam(toV(nMid, eHip, yRC), toV(T_1925_N + 0.11, E_E25 - 0.26, 82.93), 0.13);
    g.beam(toV(nMid, eHip, yRC), toV(T_NG - 0.11, E_E25 - 0.26, 82.93), 0.13);
    g.beam(toV(nMid, eR, yRC), toV(seMid, eR, yRC), 0.14);
    g.beam(toV(seMid, eR, yRC), toV(seMid, eSE, yRC), 0.14);
    g.beam(toV(swMid, eSW, ySWR + 0.03), toV(swMid, eSWHip, ySWR + 0.03), 0.14);
    g.beam(toV(swMid, eSWHip, ySWR + 0.03), toV(seMid, eR, yRC), 0.13);

    // Small north brick chimney near (t = 6.2, e = 6.8), stone cap top 88.50 m + 2 clay flue pots
    g.set(P('brickold'), BRICK_25);
    lbox(5.70, 6.70, 6.38, 7.22, 85.20, 88.34);
    g.set(P('concrete'), STONE_D);
    lbox(5.63, 6.77, 6.31, 7.29, 88.34, 88.50, true);
    g.set(P('brick'), POT);
    for (const pt of [5.98, 6.42]) lbox(pt - 0.10, pt + 0.10, 6.70, 6.90, 88.50, 88.80);
    cbox(5.70, 6.70, 6.38, 7.22, 85.20, 88.50);
  }

  // 1925 main-block colliders (pavilion, neck, north porch, chimneys & stepped parapet added above)
  cbox(T_1925_N, T_NG, 0.00, E_E25, Y_SKIRT, Y_EAVE_W);
  cbox(T_NG, T_SG, 0.00, E_E25, Y_SKIRT, Y_EAVE_C);
  cbox(T_SG, T_1925_S, E_SG, E_SE, Y_SKIRT, Y_EAVE_C);
  cbox(T_SE, T_SG, E_E25, E_SE, Y_SKIRT, Y_EAVE_C);

  // =========================================================================
  // 3. 1968 WALKER & McGOUGH NORTH ADDITION (3-story flat-roofed brick wing)
  // =========================================================================
  {
    const T_NW = -14.90, T_NE = -11.75, T_SW = -2.35, T_SE68 = 0.40;
    const E_W = 5.55, E_REC = 6.75, E_NECK_W = 7.00, E_NECK_E = 13.30, E_MID = 14.00, E_E = 20.30;
    const Y_BELT = 76.68, Y_BRK_TOP = 82.70, Y_BAY_TOP = 83.25;
    const Y_G_NE = tat(-12.5, 14.8);

    // Reusable 2-story projecting canted cream-clad bay (F2-F3, y = 76.25..83.25).
    // dir = +1 projects east; dir = -1 projects west.
    const cantedBay68 = (tc: number, eWall: number, dir: 1 | -1, litF2 = false, litF3 = false) => {
      const hw = 1.20, hf = 0.825, dep = 0.55;
      const eOut = eWall + dir * dep;
      const p0: Pt = [tc + dir * hw, eWall];
      const p1: Pt = [tc + dir * hf, eOut];
      const p2: Pt = [tc - dir * hf, eOut];
      const p3: Pt = [tc - dir * hw, eWall];
      const sideL = Math.hypot(hw - hf, dep); // ~0.666 m
      const f2 = [76.85, 79.25] as const, f3 = [79.95, 82.35] as const;

      const buildSide = (a: Pt, b: Pt) => {
        const ws = new Wall(g, a[0], a[1], b[0], b[1], Y_SOFFIT);
        ws.build(rectCCW(0, sideL, Y_SOFFIT, Y_BAY_TOP), P('concrete'), FASCIA_68, [
          { s: sideL / 2, w: 0.42, y0: f2[0], y1: f2[1], cols: 1, rows: 1, style: 'basement', lit: litF2 },
          { s: sideL / 2, w: 0.42, y0: f3[0], y1: f3[1], cols: 1, rows: 1, style: 'basement', lit: litF3 },
        ]);
        g.set(P('concrete'), SOFFIT_68);
        ws.bar(sideL / 2, f2[0] - 0.035, 0.46, 0.035, 0.015, 0.05);
        ws.bar(sideL / 2, f3[0] - 0.035, 0.46, 0.035, 0.015, 0.05);
        g.set(P('metal'), FRAME);
        ws.bar(sideL / 2, Y_BAY_TOP - 0.035, sideL, 0.035, 0.01, 0.03);
      };
      buildSide(p0, p1);
      buildSide(p2, p3);

      const wf = new Wall(g, p1[0], p1[1], p2[0], p2[1], Y_SOFFIT); // L = 1.65 m
      wf.build(rectCCW(0, 1.65, Y_SOFFIT, Y_BAY_TOP), P('concrete'), FASCIA_68, [
        { s: 0.825, w: 1.26, y0: f2[0], y1: f2[1], cols: 2, rows: 1, transom: f2[0] + 0.82, style: 'basement', lit: litF2 },
        { s: 0.825, w: 1.26, y0: f3[0], y1: f3[1], cols: 2, rows: 1, transom: f3[0] + 0.82, style: 'basement', lit: litF3 },
      ]);
      // Crisp thin cream sills & dark roof-edge drip flashing (no bulky stone trim)
      g.set(P('concrete'), SOFFIT_68);
      wf.bar(0.825, f2[0] - 0.035, 1.32, 0.035, 0.015, 0.05);
      wf.bar(0.825, f3[0] - 0.035, 1.32, 0.035, 0.015, 0.05);
      g.set(P('metal'), FRAME);
      wf.bar(0.825, Y_BAY_TOP - 0.035, 1.65, 0.035, 0.01, 0.03);

      // Back closure above the main parapet (83.05..83.25) so the raised bay is watertight
      const wb = new Wall(g, p3[0], p3[1], p0[0], p0[1], Y_PAR68);
      wb.build(rectCCW(0, hw * 2, Y_PAR68 - 0.02, Y_BAY_TOP), P('concrete'), FASCIA_68, []);

      // Closed soffit bottom (76.25) and flat cap (83.25)
      const q = (y: number): [V3, V3, V3, V3] => [
        toV(p0[0], p0[1], y), toV(p1[0], p1[1], y), toV(p2[0], p2[1], y), toV(p3[0], p3[1], y),
      ];
      const uv: [number, number, number, number, number, number, number, number] = [0, 0, 0.375, dep, 2.025, dep, 2.4, 0];
      g.set(P('concrete'), SOFFIT_68);
      g.quad(...q(Y_SOFFIT - 0.002), [0, -1, 0], uv);
      g.set(P('concrete'), FASCIA_68);
      g.quad(...q(Y_BAY_TOP), [0, 1, 0], uv);
      cbox(tc - hf, tc + hf, Math.min(eWall, eOut), Math.max(eWall, eOut), Y_SOFFIT, Y_BAY_TOP);
    };

    // Small dark downward-facing exterior wall-pack light with subtle night glow.
    const wallLight = (e: number, y: number, t: number, de: number, dt: number) => {
      k.box(0.14, 0.13, 0.14, { p: [e + de * 0.07, y, t + dt * 0.07], c: '#262422', m: 0.4, g: 0.55 });
      k.box(0.10, 0.025, 0.10, { p: [e + de * 0.075, y - 0.07, t + dt * 0.075], c: '#ffe2a6', g: 0.25, e: 1.5 });
    };

    const privTex = parkSignTex('private');
    const towTex = parkSignTex('tow');
    const resTex = parkSignTex('reserved');

    // --- 3a. West face (e = 5.55, t = -14.90..-2.35) & recessed courtyard F1 (e = 6.75) ---
    const w68G = new Wall(g, T_NW, E_REC, T_SW, E_REC, Y_COURT); // L = 12.55, facing west
    w68G.build(rectCCW(0, 12.55, Y_SKIRT, Y_SOFFIT), P('concrete'), DARK_68, [
      { s: 4.10, w: 0.76, y0: 74.15, y1: 75.75, cols: 1, rows: 1, style: 'basement' },
      { s: 7.90, w: 0.76, y0: 74.15, y1: 75.75, cols: 1, rows: 1, style: 'basement' },
    ]);
    // Courtyard entry door near south end of overhang
    g.set(P('metal'), FRAME);
    w68G.bar(11.10, Y_COURT + 0.02, 1.16, 2.20, 0.015, 0.06);
    g.set(P('planks'), WOOD_DOOR);
    w68G.bar(11.10, Y_COURT + 0.02, 1.00, 2.12, 0.03, 0.06);
    k.rbox(0.05, 0.18, 0.03, 0.01, { p: [E_REC - 0.08, Y_COURT + 1.02, T_NW + 11.46], c: '#b8bec4', m: 0.8, g: 0.3 });
    // Painted SAE crest between the two narrow windows + gold ΣΑΕ letters to the north
    decal(courtyardCrestTex(), 1.50, 1.76, E_REC - 0.025, 74.92, T_NW + 6.00, -Math.PI / 2, { alpha: true, rough: 0.72 });
    decal(courtLettersTex(), 1.65, 0.62, E_REC - 0.025, 75.05, T_NW + 2.20, -Math.PI / 2, { alpha: true, rough: 0.72 });
    // 0.35 m thick north F1 end pier (north face is flush with w68NW at t = -14.90)
    new Wall(g, T_NW, E_W, T_NW + 0.35, E_W, Y_COURT).build(rectCCW(0, 0.35, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
    new Wall(g, T_NW + 0.35, E_W, T_NW + 0.35, E_REC, Y_COURT).build(rectCCW(0, 1.20, Y_SKIRT, Y_SOFFIT), P('concrete'), DARK_68, []);
    // Closed overhang soffit + recessed warm soffit lights & door sconce
    g.set(P('concrete'), SOFFIT_68);
    flatRect(T_NW + 0.35, T_SW, E_W, E_REC, Y_SOFFIT, -1);
    for (const st of [-11.8, -8.9, -5.6]) {
      k.cyl(0.095, 0.095, 0.02, { p: [6.15, Y_SOFFIT - 0.01, st], c: '#2e2b27', m: 0.3, g: 0.6 }, 10);
      k.sph(0.065, { p: [6.15, Y_SOFFIT - 0.025, st], c: '#ffe3a3', g: 0.3, e: 1.8 }, 8);
    }
    wallLight(E_REC, 75.55, T_NW + 10.25, -1, 0);

    // West F2-F3 brick wall (t = -14.90..-2.35, e = 5.55) + 2 canted bays
    const w68W = new Wall(g, T_NW, E_W, T_SW, E_W, Y_BELT); // L = 12.55, s = t + 14.90
    w68W.build(rectCCW(0, 12.55, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, [
      { s: 4.90, w: 0.78, y0: 76.95, y1: 79.20, cols: 1, rows: 1, transom: 77.70, style: 'basement' },
      { s: 7.65, w: 0.78, y0: 76.95, y1: 79.20, cols: 1, rows: 1, transom: 77.70, style: 'basement', lit: true },
      { s: 4.90, w: 0.78, y0: 80.05, y1: 82.30, cols: 1, rows: 1, transom: 80.80, style: 'basement' },
      { s: 7.65, w: 0.78, y0: 80.05, y1: 82.30, cols: 1, rows: 1, transom: 80.80, style: 'basement' },
    ]);
    cantedBay68(-12.80, E_W, -1, false, true);
    cantedBay68(-4.45, E_W, -1, true, false);

    // SW step wall (t = -2.35, e = 5.55..7.00, facing south; F1 recessed to e = 6.75)
    new Wall(g, T_SW, E_REC, T_SW, E_NECK_W, Y_COURT).build(rectCCW(0, 0.25, Y_SKIRT, Y_SOFFIT), P('concrete'), DARK_68, []);
    new Wall(g, T_SW, E_W, T_SW, E_NECK_W, Y_BELT).build(rectCCW(0, 1.45, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);

    // --- 3b. North faces (both completely blank) & NE notch return wall (e = 14.00) ---
    const w68NW = new Wall(g, T_NW, E_MID, T_NW, E_W, Y_SOFFIT); // L = 8.45, facing north
    w68NW.build(rectCCW(0, 8.45, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
    w68NW.build(rectCCW(0, 8.45, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);

    const w68NE = new Wall(g, T_NE, E_E, T_NE, E_MID, Y_SOFFIT); // L = 6.30, facing north
    w68NE.build(rectCCW(0, 6.30, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
    w68NE.build(rectCCW(0, 6.30, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);

    // East-facing NE notch return wall (e = 14.00, t = -11.75..-14.90, L = 3.15, s = -11.75 - t)
    const w68Ret = new Wall(g, T_NE, E_MID, T_NW, E_MID, Y_SOFFIT);
    {
      // Recessed dark charcoal steel/glass F1 door (avoids bright interior-mapped GLASS pane)
      const d1y0 = Y_G_NE + 0.02, d1y1 = Y_G_NE + 2.22, d1Hole = rectCW(1.42, 2.58, d1y0, d1y1);
      g.set(P('concrete'), CONC_68);
      w68Ret.face(rectCCW(0, 3.15, Y_SKIRT, Y_SOFFIT), [d1Hole], 0);
      g.set(P('concrete'), [58, 60, 63]);
      w68Ret.band(d1Hole, -0.14, 0, 1, true);
      g.set(P('metal'), FRAME);
      w68Ret.bar(2.00, d1y0, 1.16, 0.04, -0.09, 0.07);
      w68Ret.bar(2.00, d1y1 - 0.06, 1.16, 0.06, -0.09, 0.07);
      w68Ret.bar(1.45, d1y0, 0.06, d1y1 - d1y0, -0.09, 0.07);
      w68Ret.bar(2.55, d1y0, 0.06, d1y1 - d1y0, -0.09, 0.07);
      k.box(0.04, 2.14, 1.10, { p: [E_MID - 0.105, d1y0 + 1.10, T_NE - 2.00], c: '#2a2c2e', m: 0.30, g: 0.68 });
      k.box(0.012, 0.84, 0.68, { p: [E_MID - 0.083, d1y0 + 1.54, T_NE - 2.00], c: '#1f2123', m: 0.40, g: 0.60 });
      k.box(0.016, 0.76, 0.60, { p: [E_MID - 0.081, d1y0 + 1.54, T_NE - 2.00], c: '#161a1e', m: 0.15, g: 0.48 });
      k.rbox(0.036, 0.14, 0.026, 0.008, { p: [E_MID - 0.070, d1y0 + 0.98, T_NE - 1.62], c: '#8e9499', m: 0.75, g: 0.36 });
    }
    w68Ret.build(rectCCW(0, 3.15, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, [
      { s: 1.48, w: 1.72, y0: 76.72, y1: 79.05, colFrac: [0.58, 0.42], transom: 78.62, style: 'basement' },
      { s: 1.42, w: 2.24, y0: 79.82, y1: 82.25, colFrac: [0.56, 0.44], transom: 81.78, style: 'basement', lit: true },
    ]);
    // Dark solid lower door kickplates & landing sconces
    g.set(P('metal'), FRAME);
    w68Ret.bar(1.12, 76.72, 0.92, 0.85, -0.09, 0.03);
    w68Ret.bar(0.93, 79.82, 1.14, 0.30, -0.09, 0.03);
    wallLight(E_MID, 75.55, -13.05, 1, 0);
    wallLight(E_MID, 78.90, -14.25, 1, 0);
    wallLight(E_MID, 81.95, -14.48, 1, 0);

    // --- 3c. East face (e = 20.30, t = 0.40..-11.75, L = 12.15, s = 0.40 - t) ---
    const w68E = new Wall(g, T_SE68, E_E, T_NE, E_E, Y_SOFFIT);
    w68E.build(rectCCW(0, 12.15, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, [
      { s: 2.05, w: 0.68, y0: 74.15, y1: 75.55, cols: 1, rows: 1, style: 'basement' },
      { s: 4.75, w: 0.68, y0: 74.15, y1: 75.55, cols: 1, rows: 1, style: 'basement' },
      { s: 7.35, w: 0.68, y0: 74.15, y1: 75.55, cols: 1, rows: 1, style: 'basement' },
      { s: 10.05, w: 0.68, y0: 74.15, y1: 75.55, cols: 1, rows: 1, style: 'basement' },
    ]);
    w68E.build(rectCCW(0, 12.15, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, [
      { s: 4.75, w: 0.78, y0: 76.95, y1: 79.20, cols: 1, rows: 1, transom: 77.70, style: 'basement', lit: true },
      { s: 7.35, w: 0.78, y0: 76.95, y1: 79.20, cols: 1, rows: 1, transom: 77.70, style: 'basement' },
      { s: 4.75, w: 0.78, y0: 80.05, y1: 82.30, cols: 1, rows: 1, transom: 80.80, style: 'basement' },
      { s: 7.35, w: 0.78, y0: 80.05, y1: 82.30, cols: 1, rows: 1, transom: 80.80, style: 'basement', lit: true },
    ]);
    cantedBay68(-9.65, E_E, 1, true, false);
    cantedBay68(-1.65, E_E, 1, false, true);
    wallLight(E_E, 75.98, -8.30, 1, 0);
    wallLight(E_E, 75.98, -3.00, 1, 0);
    // Generic parking/property signs matching sv_12 layout
    decal(privTex, 0.34, 0.24, E_E + 0.02, 74.12, -0.35, Math.PI / 2, { rough: 0.55 });
    decal(towTex, 0.60, 0.43, E_E + 0.02, 75.15, -5.65, Math.PI / 2, { rough: 0.55 });
    for (const st of [-5.40, -8.35, -10.85]) {
      decal(resTex, 0.28, 0.40, E_E + 0.02, 73.95, st, Math.PI / 2, { rough: 0.55 });
    }

    // --- 3d. South face (t = 0.40, e = 13.30..20.30, L = 7.00, completely blank) ---
    const w68S = new Wall(g, T_SE68, E_NECK_E, T_SE68, E_E, Y_SOFFIT);
    w68S.build(rectCCW(0, 7.00, Y_SKIRT, Y_SOFFIT), P('concrete'), CONC_68, []);
    w68S.build(rectCCW(0, 7.00, Y_BELT, Y_BRK_TOP), P('brickold'), BRICK_68, []);
    wallLight(13.80, 75.80, T_SE68, 0, 1);
    decal(privTex, 0.34, 0.24, 19.30, 74.60, T_SE68 + 0.02, 0, { rough: 0.55 });
    const yCond0 = Math.min(tat(T_SE68 + 0.2, 16.0), 72.5);
    k.cyl(0.018, 0.018, Y_SOFFIT - yCond0, { p: [16.00, (Y_SOFFIT + yCond0) / 2, T_SE68 + 0.03], c: '#2e2d2b', m: 0.45, g: 0.55 }, 6);

    // --- 3e. Continuous F2 belt band (76.25..76.68), parapet fascia (82.70..83.05) & roof ---
    const belt = (t0: number, t1: number, e0: number, e1: number) => {
      g.set(P('concrete'), FASCIA_68);
      lbox(t0, t1, e0, e1, Y_SOFFIT, Y_BELT, true);
    };
    belt(T_NW - 0.04, T_SW + 0.04, E_W - 0.04, E_W + 0.02);       // west
    belt(T_SW - 0.02, T_SW + 0.04, E_W - 0.04, E_NECK_W);         // SW step
    belt(T_NW - 0.04, T_NW + 0.02, E_W - 0.04, E_MID + 0.04);     // north (west half)
    belt(T_NW - 0.04, T_NE + 0.02, E_MID - 0.02, E_MID + 0.04);   // NE notch return
    belt(T_NE - 0.04, T_NE + 0.02, E_MID, E_E + 0.04);            // north (east half)
    belt(T_NE - 0.04, T_SE68 + 0.04, E_E - 0.02, E_E + 0.04);     // east
    belt(T_SE68 - 0.02, T_SE68 + 0.04, E_NECK_E, E_E + 0.04);     // south
    // Subtle dark concrete shadow-drip strip directly beneath the east/south/north belt band
    g.set(P('concrete'), [72, 69, 63]);
    lbox(T_NE - 0.02, T_SE68 + 0.02, E_E, E_E + 0.025, Y_SOFFIT - 0.09, Y_SOFFIT, true);
    lbox(T_SE68, T_SE68 + 0.025, E_NECK_E, E_E + 0.02, Y_SOFFIT - 0.09, Y_SOFFIT, true);
    lbox(T_NW - 0.025, T_NW, E_W, E_MID + 0.02, Y_SOFFIT - 0.09, Y_SOFFIT, true);
    lbox(T_NE - 0.025, T_NE, E_MID, E_E + 0.02, Y_SOFFIT - 0.09, Y_SOFFIT, true);

    // Parapet fascia (0.04 m proud, 82.70..83.05) + inner curb down to Y_ROOF68 (82.65)
    g.set(P('concrete'), FASCIA_68);
    const par = (t0: number, t1: number, e0: number, e1: number, y0 = Y_BRK_TOP) => lbox(t0, t1, e0, e1, y0, Y_PAR68, true);
    par(T_NW - 0.04, T_SW + 0.04, E_W - 0.04, E_W + 0.24);        // west
    par(T_SW - 0.24, T_SW + 0.04, E_W - 0.04, E_NECK_W);          // SW step
    par(T_NW - 0.04, T_NW + 0.24, E_W - 0.04, E_MID + 0.04);      // north (west half)
    par(T_NW - 0.04, T_NE + 0.24, E_MID - 0.24, E_MID + 0.04);    // NE notch return
    par(T_NE - 0.04, T_NE + 0.24, E_MID - 0.24, E_E + 0.04);      // north (east half)
    par(T_NE - 0.04, T_SE68 + 0.04, E_E - 0.24, E_E + 0.04);      // east
    par(T_SE68 - 0.24, T_SE68 + 0.04, E_NECK_E, E_E + 0.04);      // south
    // Inner 0.05 m curb lip sealing 82.65..82.70 (inset 0.02 m from exterior brick to avoid z-fighting)
    lbox(T_NW + 0.02, T_SW - 0.02, E_W + 0.02, E_W + 0.24, Y_ROOF68, Y_BRK_TOP);
    lbox(T_NW + 0.02, T_NW + 0.24, E_W + 0.02, E_MID - 0.02, Y_ROOF68, Y_BRK_TOP);
    lbox(T_NW + 0.02, T_NE + 0.24, E_MID - 0.24, E_MID - 0.02, Y_ROOF68, Y_BRK_TOP);
    lbox(T_NE + 0.02, T_NE + 0.24, E_MID - 0.02, E_E - 0.02, Y_ROOF68, Y_BRK_TOP);
    lbox(T_NE + 0.02, T_SE68 - 0.02, E_E - 0.24, E_E - 0.02, Y_ROOF68, Y_BRK_TOP);
    lbox(T_SE68 - 0.24, T_SE68 - 0.02, E_NECK_E, E_E - 0.02, Y_ROOF68, Y_BRK_TOP);
    lbox(T_SW - 0.24, T_SW - 0.02, E_W + 0.02, E_NECK_W, Y_ROOF68, Y_BRK_TOP);
    // Step-down parapet edges meeting Pass 2's connecting neck (Y_NECK_ROOF = 82.35, Y_NECK_PAR = 82.70)
    par(T_SW - 0.24, T_SW, E_NECK_W, E_NECK_E + 0.24, Y_NECK_ROOF - 0.04);
    par(T_SW, T_SE68 - 0.02, E_NECK_E, E_NECK_E + 0.24, Y_NECK_ROOF - 0.04);

    // Walkable flat roof membrane + 4 small low vents/drains/pipes (no bulky HVAC boxes)
    g.set(P('gravelroof'), ROOF_68);
    flatRect(T_NW, T_SW, E_W, E_MID, Y_ROOF68, 1, true);
    flatRect(T_NE, T_SE68, E_MID, E_E, Y_ROOF68, 1, true);
    flatRect(T_SW, T_SE68, E_NECK_E, E_MID, Y_ROOF68, 1, true);
    for (const [vt, ve, vh] of [[-10.2, 9.8, 0.42], [-6.4, 16.8, 0.36]] as const) {
      k.cyl(0.14, 0.16, 0.04, { p: [ve, Y_ROOF68 + 0.02, vt], c: '#5c6064', m: 0.4, g: 0.6 }, 10);
      k.cyl(0.055, 0.055, vh, { p: [ve, Y_ROOF68 + vh / 2, vt], c: '#7a7f84', m: 0.6, g: 0.45 }, 8);
    }
    k.cyl(0.13, 0.13, 0.22, { p: [11.6, Y_ROOF68 + 0.11, -8.5], c: '#868b90', m: 0.55, g: 0.45 }, 10);
    k.cyl(0.24, 0.20, 0.07, { p: [11.6, Y_ROOF68 + 0.25, -8.5], c: '#94999e', m: 0.55, g: 0.45 }, 12);
    k.box(0.42, 0.20, 0.42, { p: [15.9, Y_ROOF68 + 0.10, -3.6], c: '#8b9094', m: 0.5, g: 0.5 });
    k.cyl(0.14, 0.14, 0.025, { p: [12.4, Y_ROOF68 + 0.012, -11.2], c: '#3d4043', m: 0.5, g: 0.6 }, 10);

    // 1968 wing colliders (leaving recessed F1 courtyard overhang walkable)
    cbox(T_NW, T_SW, E_REC, E_MID, Y_SKIRT, Y_ROOF68);
    cbox(T_NW, T_SW, E_W, E_REC, Y_SOFFIT, Y_ROOF68);
    cbox(T_NW, T_NW + 0.35, E_W, E_REC, Y_SKIRT, Y_SOFFIT);
    cbox(T_NE, T_SE68, E_MID, E_E, Y_SKIRT, Y_ROOF68);
    cbox(T_SW, T_SE68, E_NECK_E, E_MID, Y_SKIRT, Y_ROOF68);

    // --- 3f. NE corner 3-story cantilevered switchback exterior stair (no columns) ---
    {
      const SLAB = 0.18, RAIL_H = 0.96;
      const yG = Y_G_NE, yM1 = 74.90, yF2 = 76.68, yM2 = 78.25, yF3 = 79.80;
      const SOFFIT_C: V3 = [82, 80, 75];

      // Ground-level concrete entry pad under F1 door & Flight 1 foot
      g.set(P('concrete'), CONC_D);
      lbox(-14.55, T_NE, E_MID, 14.80, yG - 0.50, yG + 0.01);
      cbox(-14.55, T_NE, E_MID, 14.80, yG - 0.50, yG + 0.01);

      const landing = (e0: number, e1: number, y: number) => {
        g.set(P('concrete'), CONC_D);
        lbox(-14.45, T_NE, e0, e1, y - SLAB, y, true);
        cbox(-14.45, T_NE, e0, e1, y - SLAB, y);
      };
      landing(16.50, 17.70, yM1); // mid-landing 1 (cantilevered)
      landing(14.00, 15.15, yF2); // F2 landing
      landing(16.50, 17.70, yM2); // mid-landing 2 (cantilevered)
      landing(14.00, 15.15, yF3); // F3 landing

      const slopeRail = (t: number, e0: number, y0: number, e1: number, y1: number) => {
        const L = Math.hypot(e1 - e0, y1 - y0);
        g.set(P('metal'), FRAME);
        g.beam(toV(t, e0, y0 + RAIL_H), toV(t, e1, y1 + RAIL_H), 0.044);
        g.beam(toV(t, e0, y0 + RAIL_H * 0.52), toV(t, e1, y1 + RAIL_H * 0.52), 0.028);
        g.beam(toV(t, e0, y0 + 0.12), toV(t, e1, y1 + 0.12), 0.028);
        for (const f of [0, 0.5, 1]) {
          const [x, z] = toW(t, e0 + (e1 - e0) * f);
          g.box(x, y0 + (y1 - y0) * f, z, 0.044, RAIL_H, 0.044, UX, UZ);
        }
        const nb = Math.max(3, Math.round(L / 0.28));
        for (let i = 1; i < nb; i++) {
          const f = i / nb;
          const [x, z] = toW(t, e0 + (e1 - e0) * f);
          g.box(x, y0 + (y1 - y0) * f + 0.12, z, 0.02, RAIL_H - 0.12, 0.02, UX, UZ);
        }
        col.quad(toV(t, e0, y0), toV(t, e1, y1), toV(t, e1, y1 + RAIL_H), toV(t, e0, y0 + RAIL_H));
      };

      const stairFlight = (t0: number, t1: number, e0: number, y0: number, e1: number, y1: number, steps: number, railN: boolean, railS: boolean) => {
        const de = e1 - e0, dy = y1 - y0, sgn = de >= 0 ? 1 : -1, wt = t1 - t0;
        // Guarantee riser yR <= SLAB so the final riser lands cleanly on the upper slab edge.
        const ns = Math.max(steps, Math.ceil(dy / SLAB) - 1);
        const yR = dy / (ns + 1), tr = Math.abs(de) / ns;
        const nRiser = toN(0, -sgn), nN = toN(-1, 0), nS = toN(1, 0);
        // Watertight sawtooth weathered-concrete treads, risers & side triangles
        g.set(P('concrete'), CONC_D);
        for (let i = 0; i < ns; i++) {
          const ea = e0 + de * (i / ns), eb = e0 + de * ((i + 1) / ns);
          const yb = y0 + yR * i, yt = yb + yR;
          g.quad(toV(t0, ea, yt), toV(t1, ea, yt), toV(t1, eb, yt), toV(t0, eb, yt), [0, 1, 0], [0, 0, wt, 0, wt, tr, 0, tr]);
          g.quad(toV(t0, ea, yb), toV(t1, ea, yb), toV(t1, ea, yt), toV(t0, ea, yt), nRiser, [0, 0, wt, 0, wt, yR, 0, yR]);
          g.tri(toV(t0, ea, yb), toV(t0, ea, yt), toV(t0, eb, yt), nN, [0, 0, 0, yR, tr, yR]);
          g.tri(toV(t1, ea, yb), toV(t1, ea, yt), toV(t1, eb, yt), nS, [0, 0, 0, yR, tr, yR]);
        }
        // Slanted dark-concrete waist soffit & side stringers meeting both 0.18 m landing soffits flush
        g.set(P('concrete'), SOFFIT_C);
        const eExt = e1 + de / ns, runExt = Math.abs(eExt - e0), sl = Math.hypot(runExt, dy);
        const nBot = toN(0, dy * sgn, -runExt);
        g.quad(toV(t0, e0, y0 - SLAB), toV(t1, e0, y0 - SLAB), toV(t1, eExt, y1 - SLAB), toV(t0, eExt, y1 - SLAB),
          nBot, [0, 0, wt, 0, wt, sl, 0, sl]);
        const yW1 = y1 - yR;
        for (const [ts, nsV] of [[t0, nN], [t1, nS]] as const) {
          g.quad(toV(ts, e0, y0 - SLAB), toV(ts, e1, yW1 - SLAB), toV(ts, e1, yW1), toV(ts, e0, y0),
            nsV, [0, 0, sl, 0, sl, SLAB, 0, SLAB]);
          g.tri(toV(ts, e1, yW1 - SLAB), toV(ts, eExt, y1 - SLAB), toV(ts, e1, y1 - SLAB),
            nsV, [0, 0, tr, yR, 0, yR]);
        }
        // Walkable ramp collider (always wound with +y normal)
        const [eLo, yLo, eHi, yHi] = e0 < e1 ? [e0, y0, e1, y1] : [e1, y1, e0, y0];
        col.quad(toV(t0, eLo, yLo), toV(t1, eLo, yLo), toV(t1, eHi, yHi), toV(t0, eHi, yHi));
        if (railN) slopeRail(t0 + 0.03, e0, y0, e1, y1);
        if (railS) slopeRail(t1 - 0.03, e0, y0, e1, y1);
      };

      // Flight 1 (inner/south, climbs east) -> mid-landing 1
      stairFlight(-13.10, -11.80, 14.65, yG, 16.50, yM1, 9, true, false);
      // Flight 2 (outer/north, climbs west) -> F2 landing
      stairFlight(-14.45, -13.15, 16.50, yM1, 15.15, yF2, 9, true, true);
      // Flight 3 (inner/south, climbs east) -> mid-landing 2
      stairFlight(-13.10, -11.80, 15.15, yF2, 16.50, yM2, 8, true, false);
      // Flight 4 (outer/north, climbs west) -> F3 landing
      stairFlight(-14.45, -13.15, 16.50, yM2, 15.15, yF3, 8, true, true);

      // Landing railings with horizontal mid-rail (flight entries left open)
      const lRail = (t0: number, e0: number, t1: number, e1: number, y: number) => {
        railing(t0, e0, t1, e1, y, RAIL_H, FRAME);
        g.set(P('metal'), FRAME);
        g.beam(toV(t0, e0, y + RAIL_H * 0.52), toV(t1, e1, y + RAIL_H * 0.52), 0.028);
      };
      for (const ym of [yM1, yM2]) {
        lRail(-14.42, 16.50, -14.42, 17.67, ym);
        lRail(-14.42, 17.67, -11.78, 17.67, ym);
      }
      lRail(-14.42, 14.03, -14.42, 15.12, yF2);
      lRail(-14.42, 14.03, -14.42, 15.12, yF3);
      lRail(-13.12, 15.12, -11.78, 15.12, yF3); // close south half of F3 east edge
    }

    // --- 3g. Reusable basketball hoop helper + NW corner hoop ---
    const bbTex = backboardTex();
    const bbMat = bbTex ? new THREE.MeshStandardMaterial({
      map: bbTex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      roughness: 0.18, metalness: 0.06,
    }) : null;
    const addHoop = (poleT: number, poleE: number, yBase: number, yRim: number, dirT: number, dirE: number, armLen = 0.55) => {
      const bw = 1.35, bh = 0.85, yBC = yRim + 0.275; // rim sits 0.15 m above board bottom
      const ry = Math.atan2(dirE, dirT);
      const bT = poleT + dirT * armLen, bE = poleE + dirE * armLen;
      const sideT = -dirE, sideE = dirT; // perpendicular horizontal axis
      const yPoleTop = yBC - 0.30, poleH = yPoleTop - (yBase - 0.15);
      // Footing collar, black steel pole & curved gooseneck arm
      k.cyl(0.11, 0.13, 0.10, { p: [poleE, yBase + 0.04, poleT], c: '#7d7b76', g: 0.88 }, 10);
      k.cyl(0.052, 0.056, poleH, { p: [poleE, yBase - 0.15 + poleH / 2, poleT], c: '#202225', m: 0.55, g: 0.48 }, 10);
      const armCv = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(poleE, yPoleTop - 0.04, poleT),
        new THREE.Vector3(poleE + dirE * 0.08, yBC - 0.04, poleT + dirT * 0.08),
        new THREE.Vector3(bE - dirE * 0.03, yBC - 0.04, bT - dirT * 0.03),
      );
      k.add(new THREE.TubeGeometry(armCv, 8, 0.044, 8, false), { c: '#202225', m: 0.55, g: 0.48 });
      // Backboard mounting plate, diagonal rear struts & slim perimeter frame
      k.box(0.24, 0.24, 0.03, { p: [bE - dirE * 0.025, yBC - 0.06, bT - dirT * 0.025], r: [0, ry, 0], c: '#26292d', m: 0.5, g: 0.5 });
      g.set(P('metal'), FRAME);
      for (const sg of [-1, 1]) {
        g.beam(
          toV(poleT + dirT * 0.14, poleE + dirE * 0.14, yBC - 0.06),
          toV(bT - dirT * 0.02 + sideT * sg * 0.42, bE - dirE * 0.02 + sideE * sg * 0.42, yBC + 0.12),
          0.024,
        );
      }
      const ft = 0.032, fc = { c: '#2a2d31', m: 0.45, g: 0.45 };
      k.box(bw, ft, 0.036, { p: [bE, yBC + bh / 2 - ft / 2, bT], r: [0, ry, 0], ...fc });
      k.box(bw, ft, 0.036, { p: [bE, yBC - bh / 2 + ft / 2, bT], r: [0, ry, 0], ...fc });
      for (const sg of [-1, 1]) {
        const sx = sg * (bw / 2 - ft / 2);
        k.box(ft, bh, 0.036, { p: [bE + sideE * sx, yBC, bT + sideT * sx], r: [0, ry, 0], ...fc });
      }
      if (bbMat) {
        const bm = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.03, bh - 0.03), bbMat);
        bm.position.set(bE, yBC, bT);
        bm.rotation.y = ry;
        bm.matrixAutoUpdate = false;
        bm.updateMatrix();
        localGroup.add(bm);
      }
      // Orange rim bracket, torus rim & subtle crisscross white/gray net
      const rimOff = 0.35, rT = bT + dirT * rimOff, rE = bE + dirE * rimOff;
      k.box(0.11, 0.07, 0.14, { p: [bE + dirE * 0.07, yRim - 0.015, bT + dirT * 0.07], r: [0, ry, 0], c: '#d4511e', m: 0.35, g: 0.42 });
      k.tor(0.225, 0.013, { p: [rE, yRim, rT], r: [Math.PI / 2, 0, 0], c: '#d9531e', m: 0.35, g: 0.40 });
      k.tor(0.125, 0.005, { p: [rE, yRim - 0.40, rT], r: [Math.PI / 2, 0, 0], c: '#d2d4cf', g: 0.85 });
      g.set(P('concrete'), [204, 205, 200]);
      const nn = 8;
      for (let i = 0; i < nn; i++) {
        const a0 = (i / nn) * Math.PI * 2;
        const pTop = toV(rT + Math.cos(a0) * 0.215, rE + Math.sin(a0) * 0.215, yRim - 0.01);
        for (const tw of [-1, 1]) {
          const a1 = a0 + tw * (Math.PI * 2) / nn * 1.1;
          g.beam(pTop, toV(rT + Math.cos(a1) * 0.125, rE + Math.sin(a1) * 0.125, yRim - 0.40), 0.008);
        }
      }
      cbox(poleT - 0.09, poleT + 0.09, poleE - 0.09, poleE + 0.09, yBase, yRim);
    };

    // NW corner basketball hoop facing north into the north parking lot (sv_06)
    const yHoopNW = tat(-15.20, 6.05);
    addHoop(-15.20, 6.05, yHoopNW, yHoopNW + 3.05, -1, 0, 0.55);

    // =======================================================================
    // 4. NW COURTYARD (patio, wood deck, walls, dye table, lights, hoop)
    // =======================================================================
    {
      const E_CW = -0.60, E_CURB_IN = -0.42, T_CS = -0.10;
      // Concrete patio slab (skirted down to 72.4 so no floating edges)
      g.set(P('concrete'), CONC);
      lbox(T_NW, T_CS, E_CW, E_REC, 72.4, Y_COURT);
      cbox(T_NW, T_CS, E_CW, E_REC, 72.4, Y_COURT);
      // Fill 0.25 m strip meeting Pass 2's connecting neck wall at e = 7.00
      lbox(T_SW, T_CS, E_REC, E_NECK_W, 72.4, Y_COURT);
      cbox(T_SW, T_CS, E_REC, E_NECK_W, 72.4, Y_COURT);

      // Raised wood deck at south end (meeting Pass 2's 1-story north porch at t = -0.10)
      const yD = 74.06, eDeckW = -0.42;
      g.set(P('planks'), DECK);
      lbox(T_SW, T_CS, eDeckW, E_NECK_W, Y_COURT, yD);
      cbox(T_SW, T_CS, eDeckW, E_NECK_W, Y_COURT, yD);
      // Two intermediate steps (3 equal 0.18 m risers) down to Y_COURT on the open east side
      for (let i = 0; i < 2; i++) {
        const sy = Y_COURT + (i + 1) * (yD - Y_COURT) / 3;
        lbox(-3.01 + i * 0.33, -2.68 + i * 0.33, 3.60, 6.40, Y_COURT, sy);
      }
      col.quad(toV(-3.01, 3.60, Y_COURT), toV(T_SW, 3.60, yD), toV(T_SW, 6.40, yD), toV(-3.01, 6.40, Y_COURT));
      // Warm wood deck railing (north edge west of steps, west edge, and SW return to porch e = 0.35)
      const woodRail = (t0: number, e0: number, t1: number, e1: number, posts: number[]) => {
        g.set(P('planks'), [126, 84, 46]);
        g.beam(toV(t0, e0, yD + 0.90), toV(t1, e1, yD + 0.90), 0.075);
        g.beam(toV(t0, e0, yD + 0.48), toV(t1, e1, yD + 0.48), 0.048);
        for (const f of posts) {
          const pt = t0 + (t1 - t0) * f, pe = e0 + (e1 - e0) * f;
          lbox(pt - 0.05, pt + 0.05, pe - 0.05, pe + 0.05, yD, yD + 0.92);
        }
        cwall(t0, e0, t1, e1, yD, yD + 0.92);
      };
      woodRail(-2.28, -0.35, -2.28, 3.55, [0, 0.33, 0.67, 1]);
      woodRail(-2.28, -0.35, -0.16, -0.35, [0.5, 1]);
      woodRail(-0.16, -0.35, -0.16, 0.35, [1]);

      // Low inner brick curb/wall (~0.85 m tall) along e = -0.60, leaving 1.4 m gap at t = -3.8..-2.4
      // (Stays strictly east of e = -0.60 so Pass 4's e = -2.20..-0.60 side walkway stays clear.)
      for (const [ta, tb] of [[T_NW + 0.22, -3.80], [-2.40, T_CS]] as const) {
        g.set(P('brickold'), BRICK_25);
        lbox(ta, tb, E_CW, E_CURB_IN, 72.4, Y_COURT + 0.78);
        g.set(P('concrete'), STONE_D);
        lbox(ta - 0.02, tb + 0.02, E_CW, E_CURB_IN + 0.015, Y_COURT + 0.78, Y_COURT + 0.85);
        cbox(ta, tb, E_CW, E_CURB_IN, 72.4, Y_COURT + 0.85);
      }
      // Built-in timber bench along inside of low brick wall (clear of hoop & walkway gap)
      g.set(P('planks'), [122, 108, 92]);
      lbox(-11.20, -4.60, E_CURB_IN, E_CURB_IN + 0.50, Y_COURT + 0.40, Y_COURT + 0.48, true);
      for (let bt = -10.90; bt <= -4.80; bt += 1.50) {
        lbox(bt - 0.07, bt + 0.07, E_CURB_IN, E_CURB_IN + 0.44, Y_COURT, Y_COURT + 0.40);
      }
      cbox(-11.20, -4.60, E_CURB_IN, E_CURB_IN + 0.50, Y_COURT, Y_COURT + 0.48);

      // North courtyard wall at t = -14.90, e = -0.60..5.55 (~1.80 m tall, CONC_D panels + BRICK_25 pilasters)
      // Leaves a 1.4 m walkable opening at e = 0.20..1.60 into the north parking lot.
      const yNW = Y_COURT + 1.80;
      const nPanel = (ea: number, eb: number) => {
        g.set(P('concrete'), CONC_D);
        lbox(T_NW, T_NW + 0.20, ea, eb, 72.4, yNW - 0.06);
        g.set(P('concrete'), STONE_D);
        lbox(T_NW - 0.02, T_NW + 0.22, ea, eb, yNW - 0.06, yNW);
      };
      const nPier = (ea: number, eb: number) => {
        g.set(P('brickold'), BRICK_25);
        lbox(T_NW - 0.04, T_NW + 0.24, ea, eb, 72.4, yNW + 0.04);
        g.set(P('concrete'), STONE_D);
        lbox(T_NW - 0.06, T_NW + 0.26, ea - 0.02, eb + 0.02, yNW + 0.04, yNW + 0.10);
      };
      nPier(-0.60, -0.34); nPanel(-0.34, -0.04); nPier(-0.04, 0.20);
      nPier(1.60, 1.88); nPanel(1.88, 3.44); nPier(3.44, 3.72); nPanel(3.72, 5.27); nPier(5.27, 5.55);
      cbox(T_NW, T_NW + 0.22, -0.60, 0.20, 72.4, yNW + 0.04);
      cbox(T_NW, T_NW + 0.22, 1.60, 5.55, 72.4, yNW + 0.04);
      // Short concrete threshold apron connecting the north opening to parking-lot grade
      const yLotN = tat(T_NW - 0.55, 0.90);
      if (Y_COURT - yLotN > 0.06) {
        g.set(P('concrete'), CONC_D);
        const a = toV(T_NW - 0.55, 0.20, yLotN), b = toV(T_NW, 0.20, Y_COURT);
        const c = toV(T_NW, 1.60, Y_COURT), d = toV(T_NW - 0.55, 1.60, yLotN);
        g.quad(a, b, c, d, toN(-(Y_COURT - yLotN), 0, 0.55), [0, 0, 0.55, 0, 0.55, 1.4, 0, 1.4]);
        g.tri(a, b, toV(T_NW, 0.20, yLotN - 0.25), toN(0, -1), [0, 0, 0.55, 0.3, 0.55, 0]);
        g.tri(d, c, toV(T_NW, 1.60, yLotN - 0.25), toN(0, 1), [0, 0, 0.55, 0.3, 0.55, 0]);
        col.quad(a, b, c, d);
      }

      // Custom-painted 8x4 ft (2.44 x 1.22 m) SAE dye table with 4 corner cups & 2 dice
      const tc = -8.8, ec = 2.65, dw = 1.22, dl = 2.44, dh = 0.76, ty = Y_COURT + dh;
      const frameC = { c: '#23153d', g: 0.62 }, edgeC = { c: '#c8a038', g: 0.48 }, legC = { c: '#8f683e', g: 0.80 };
      k.rbox(dw, 0.04, dl, 0.008, { p: [ec, ty - 0.02, tc], ...edgeC });
      k.box(dw - 0.10, 0.09, dl - 0.10, { p: [ec, ty - 0.085, tc], ...frameC });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        k.box(0.085, dh - 0.04, 0.085, { p: [ec + sx * (dw / 2 - 0.11), Y_COURT + (dh - 0.04) / 2, tc + sz * (dl / 2 - 0.14)], ...legC });
      }
      for (const sz of [-1, 1]) k.box(dw - 0.22, 0.06, 0.05, { p: [ec, Y_COURT + 0.22, tc + sz * (dl / 2 - 0.14)], ...legC });
      k.box(0.05, 0.06, dl - 0.28, { p: [ec, Y_COURT + 0.22, tc], ...legC });
      const dtTex = dyeTableTex();
      if (dtTex) {
        const top = new THREE.Mesh(
          new THREE.PlaneGeometry(dw - 0.02, dl - 0.02),
          new THREE.MeshStandardMaterial({ map: dtTex, roughness: 0.34, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
        );
        top.name = 'sae_dye_table_top';
        top.rotation.set(-Math.PI / 2, 0, Math.PI);
        top.position.set(ec, ty + 0.003, tc);
        top.receiveShadow = true;
        top.matrixAutoUpdate = false;
        top.updateMatrix();
        localGroup.add(top);
      }
      // 4 classic red party cups with white rolled rims seated in the 4 painted corner rings
      const cupX = (dw - 0.02) * (0.5 - 78 / 512), cupZ = (dl - 0.02) * (0.5 - 82 / 1024);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = ec + sx * cupX, cz = tc + sz * cupZ;
        k.cyl(0.049, 0.032, 0.125, { p: [cx, ty + 0.063, cz], c: '#c92027', g: 0.32 }, 14);
        k.tor(0.049, 0.0055, { p: [cx, ty + 0.125, cz], r: [Math.PI / 2, 0, 0], c: '#f4f2ec', g: 0.35 });
        k.cyl(0.044, 0.044, 0.006, { p: [cx, ty + 0.121, cz], c: '#e8e4da', g: 0.45 }, 12);
        k.cyl(0.041, 0.041, 0.008, { p: [cx, ty + 0.123, cz], c: '#c78c28', g: 0.15 }, 12);
      }
      // 2 white dice with dark pips resting on the table
      for (const [dx, dz, ry, pips] of [
        [-0.14, -0.34, 0.42, [[-0.009, -0.009], [0, 0], [0.009, 0.009], [-0.009, 0.009], [0.009, -0.009]]],
        [0.11, -0.22, -0.78, [[-0.009, -0.009], [0.009, -0.009], [-0.009, 0.009], [0.009, 0.009]]],
      ] as [number, number, number, [number, number][]][]) {
        const ds = 0.038, px = ec + dx, pz = tc + dz, cs = Math.cos(ry), sn = Math.sin(ry);
        k.rbox(ds, ds, ds, 0.006, { p: [px, ty + ds / 2 + 0.002, pz], r: [0, ry, 0], c: '#f5f4ef', g: 0.28 });
        for (const [u, v] of pips) {
          k.cyl(0.0038, 0.0038, 0.003, { p: [px + u * cs + v * sn, ty + ds + 0.002, pz - u * sn + v * cs], c: '#151518', g: 0.5 }, 6);
        }
      }
      cbox(tc - dl / 2, tc + dl / 2, ec - dw / 2, ec + dw / 2, Y_COURT, ty);

      // Overhead string lights anchored on solid 1968 west brick spandrel & slim curb-mounted posts
      const yPostTop = 75.88, yPostBot = Y_COURT + 0.85, ePost = -0.51;
      for (const pt of [-10.60, -6.40, -4.05]) {
        k.cyl(0.028, 0.032, yPostTop - yPostBot, { p: [ePost, (yPostTop + yPostBot) / 2, pt], c: '#242527', m: 0.5, g: 0.5 }, 8);
      }
      for (const [a, b] of [
        [[E_W - 0.02, 79.45, -11.00], [ePost, yPostTop - 0.04, -10.60]],
        [[E_W - 0.02, 79.45, -8.60], [ePost, yPostTop - 0.04, -10.60]],
        [[E_W - 0.02, 79.45, -8.60], [ePost, yPostTop - 0.04, -6.40]],
        [[E_W - 0.02, 79.45, -6.25], [ePost, yPostTop - 0.04, -4.05]],
      ] as const) {
        const mid: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.52, (a[2] + b[2]) / 2];
        const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...mid), new THREE.Vector3(...b));
        k.add(new THREE.TubeGeometry(cv, 10, 0.012, 4, false), { c: '#222', g: 0.7 });
        for (let i = 1; i <= 7; i++) {
          const p = cv.getPoint(i / 8);
          k.sph(0.045, { p: [p.x, p.y - 0.05, p.z], c: '#ffe8ad', g: 0.2, e: 2.2 }, 6);
        }
      }

      // Second basketball hoop inside NW courtyard facing east (backboard centered at Y_COURT + 3.25)
      addHoop(-12.30, -0.35, Y_COURT, Y_COURT + 2.975, 0, 1, 0.55);
    }
  }

  // =========================================================================
  // 5. FRONT APPROACH, LIONS, CURVED WALK, TIMBER & SCREEN WALLS, SIDE WALK
  // =========================================================================
  {
    const sHalf = 1.12; // 2.24 m wide upper stair centered on T_DOOR (15.50), clear of canted bay & buttress
    const tL = T_DOOR - sHalf, tR = T_DOOR + sHalf;
    const eLand = -1.40, eFoot = -3.10;
    const yFoot = tat(T_DOOR, eFoot) + 0.04;

    // Entry landing (e = -1.40..0.05) at Y_F1, forming the 6th riser
    g.set(P('concrete'), CONC);
    lbox(tL - 0.12, tR + 0.12, eLand, 0.06, 72.0, Y_F1);
    cbox(tL - 0.12, tR + 0.12, eLand, 0.06, 72.0, Y_F1);
    // 5 intermediate gray concrete treads -> 6 total risers from yFoot up to Y_F1
    const nTreads = 5, run = (eLand - eFoot) / nTreads;
    for (let i = 0; i < nTreads; i++) {
      const sy = yFoot + (i + 1) * (Y_F1 - yFoot) / 6;
      const ea = eFoot + i * run, eb = ea + run + 0.02;
      g.set(P('concrete'), i % 2 ? CONC : [142, 140, 135]);
      lbox(tL, tR, ea, eb, 72.0, sy);
    }
    col.quad(toV(tL, eFoot, yFoot), toV(tR, eFoot, yFoot), toV(tR, eLand, Y_F1), toV(tL, eLand, Y_F1));

    // Stepped black/charcoal (PED) cheek walls & lower front pedestals with twin seated gold lions
    const PED_CAP: V3 = [42, 42, 46];
    const yMid = yFoot + 0.80, yPed = yFoot + 0.38;
    for (const sg of [-1, 1] as const) {
      const ct = sg < 0 ? tL - 0.18 : tR + 0.18;
      // Rear landing cheek wall (flush to 1925 west wall, just above Y_F1)
      g.set(P('concrete'), PED);
      lbox(ct - 0.18, ct + 0.18, -1.46, 0.04, 72.0, Y_F1 + 0.14);
      g.set(P('concrete'), PED_CAP);
      lbox(ct - 0.21, ct + 0.21, -1.49, 0.04, Y_F1 + 0.14, Y_F1 + 0.20, true);
      cbox(ct - 0.18, ct + 0.18, -1.46, 0.04, 72.0, Y_F1 + 0.20);
      // Stepped mid-stair block (~0.80 m above foot)
      g.set(P('concrete'), PED);
      lbox(ct - 0.20, ct + 0.20, -2.36, -1.44, 72.0, yMid);
      g.set(P('concrete'), PED_CAP);
      lbox(ct - 0.23, ct + 0.23, -2.39, -1.44, yMid, yMid + 0.06, true);
      cbox(ct - 0.20, ct + 0.20, -2.36, -1.44, 72.0, yMid + 0.06);
      // Lower front pedestal (~0.38 m above foot) carrying seated gold lion
      const pt = sg < 0 ? tL - 0.40 : tR + 0.40;
      g.set(P('concrete'), PED);
      lbox(pt - 0.39, pt + 0.39, -3.56, -2.34, 72.0, yPed - 0.04);
      g.set(P('concrete'), PED_CAP);
      lbox(pt - 0.42, pt + 0.42, -3.59, -2.31, yPed - 0.04, yPed + 0.02, true);
      cbox(pt - 0.39, pt + 0.39, -3.56, -2.34, 72.0, yPed + 0.02);
      // Seated antique-gold lion facing straight west (-x in localGroup, rotY = -PI/2)
      const lion = new THREE.Mesh(buildLionGeo(sg), KM);
      lion.name = sg < 0 ? 'sae_lion_north' : 'sae_lion_south';
      lion.position.set(-2.96, yPed + 0.02, pt);
      lion.rotation.y = -Math.PI / 2;
      lion.scale.setScalar(1.06);
      lion.castShadow = lion.receiveShadow = true;
      lion.matrixAutoUpdate = false;
      lion.updateMatrix();
      localGroup.add(lion);
      cbox(pt - 0.32, pt + 0.32, -3.50, -2.42, yPed + 0.02, yPed + 1.54);
    }

    // Black rectangular mailbox on a single light-wood 4x4 post just north of the north lion
    {
      const mt = 13.35, me = -2.75, ym = tat(mt, me);
      k.box(0.10, 1.18, 0.10, { p: [me, ym + 0.44, mt], c: '#b8976a', g: 0.86 });
      k.box(0.38, 0.04, 0.18, { p: [me - 0.04, ym + 1.04, mt], c: '#a8875b', g: 0.86 });
      k.rbox(0.48, 0.28, 0.24, 0.02, { p: [me - 0.04, ym + 1.20, mt], c: '#1c1e21', m: 0.45, g: 0.48 });
      k.box(0.02, 0.25, 0.22, { p: [me - 0.285, ym + 1.20, mt], c: '#282b2f', m: 0.5, g: 0.45 });
      k.box(0.12, 0.04, 0.015, { p: [me - 0.16, ym + 1.24, mt + 0.128], c: '#a82824', m: 0.3, g: 0.5 });
      cbox(mt - 0.14, mt + 0.14, me - 0.29, me + 0.21, ym - 0.15, ym + 1.36);
    }

    // Lower front steps centered at t = 21.0 (opposite south gable), 6 gray concrete risers
    const tLow = 21.0, lHalf = 1.08, eLowBot = swE(tLow) + 1.25, eLowTop = -7.90;
    const yLB = tat(tLow, eLowBot) + 0.02, yLT = Math.max(tat(tLow, eLowTop) + 0.12, yLB + 0.62);
    const nls = 6, lrun = (eLowTop - eLowBot) / nls;
    for (let i = 0; i < nls; i++) {
      const ea = eLowBot + i * lrun, eb = ea + lrun + 0.03;
      const sy = yLB + (i + 1) * (yLT - yLB) / nls;
      g.set(P('concrete'), i % 2 ? CONC : [140, 138, 133]);
      lbox(tLow - lHalf, tLow + lHalf, ea, eb, yLB - 0.45, sy);
    }
    col.quad(toV(tLow - lHalf, eLowBot, yLB), toV(tLow + lHalf, eLowBot, yLB), toV(tLow + lHalf, eLowTop, yLT), toV(tLow - lHalf, eLowTop, yLT));

    // Wide, flared, sloped purple-painted (CURB_PU) concrete cheek walls flanking the lower steps (sv_23)
    const qFace = (a: V3, b: V3, c: V3, d: V3, n: V3, u: number, v: number) =>
      g.quad(a, b, c, d, n, [0, 0, u, 0, u, v, 0, v]);
    g.set(P('concrete'), CURB_PU);
    for (const sg of [-1, 1] as const) {
      const ti = tLow + sg * lHalf;
      const toBot = tLow + sg * 2.18, toTop = tLow + sg * 1.62;
      const yB0 = yLB - 0.40, yBT = yLB + 0.16, yTT = yLT + 0.13;
      const yBO = yLB + 0.11, yTO = yLT + 0.09; // gentle outward crown matching sv_23
      const iB = toV(ti, eLowBot, yBT), iT = toV(ti, eLowTop, yTT);
      const oB = toV(toBot, eLowBot, yBO), oT = toV(toTop, eLowTop, yTO);
      const iBb = toV(ti, eLowBot, yB0), iTb = toV(ti, eLowTop, yB0);
      const oBb = toV(toBot, eLowBot, yB0), oTb = toV(toTop, eLowTop, yB0);
      const de = eLowTop - eLowBot, dy = yTT - yBT;
      qFace(iB, iT, oT, oB, toN(sg * 0.05, -dy, de), de, 0.9);
      qFace(iBb, iTb, iT, iB, toN(-sg, 0, 0), de, 0.8);
      qFace(oBb, oTb, oT, oB, toN(sg * de, -sg * (toTop - toBot), 0), de, 0.8);
      qFace(iBb, oBb, oB, iB, toN(0, -1, 0), 1.1, 0.6);
      qFace(iTb, oTb, oT, iT, toN(0, 1, 0), 0.6, 0.9);
      col.quad(iB, iT, oT, oB);
      col.quad(oBb, oTb, oT, oB);
      col.quad(iBb, oBb, oB, iB);
    }

    // Smooth curved light-gray concrete walkway (~2.1 m wide) from lower steps to upper steps
    // Cubic Bezier: leaves (21.0, -7.90) heading east, sweeps NE, arrives (15.50, -3.10) heading east
    const bez = (s: number): [number, number, number, number] => {
      const m = 1 - s, m2 = m * m, s2 = s * s;
      const t0 = tLow, e0 = eLowTop, t1 = tLow, e1 = -5.60, t2 = T_DOOR, e2 = -6.20, t3 = T_DOOR, e3 = eFoot;
      const t = m2 * m * t0 + 3 * m2 * s * t1 + 3 * m * s2 * t2 + s2 * s * t3;
      const e = m2 * m * e0 + 3 * m2 * s * e1 + 3 * m * s2 * e2 + s2 * s * e3;
      const dt = 3 * m2 * (t1 - t0) + 6 * m * s * (t2 - t1) + 3 * s2 * (t3 - t2);
      const de = 3 * m2 * (e1 - e0) + 6 * m * s * (e2 - e1) + 3 * s2 * (e3 - e2);
      const L = Math.hypot(dt, de) || 1;
      return [t, e, dt / L, de / L];
    };
    const wSegs = 12, wHw = 1.05;
    const wY = (s: number, t: number, e: number) => {
      if (s <= 0) return yLT;
      if (s >= 1) return yFoot;
      const dy = 0.09 + (s < 0.2 ? (0.2 - s) * 0.15 : 0) - (s > 0.8 ? (s - 0.8) * 0.25 : 0);
      return tat(t, e) + dy;
    };
    for (let i = 0; i < wSegs; i++) {
      const s0 = i / wSegs, s1 = (i + 1) / wSegs;
      const [t0, e0, dt0, de0] = bez(s0), [t1, e1, dt1, de1] = bez(s1);
      // Right-hand perpendicular in (t, e): (de, -dt) points south (+t) when heading east (+e)
      const n0t = de0, n0e = -dt0, n1t = de1, n1e = -dt1;
      const l0t = t0 - n0t * wHw, l0e = e0 - n0e * wHw, r0t = t0 + n0t * wHw, r0e = e0 + n0e * wHw;
      const l1t = t1 - n1t * wHw, l1e = e1 - n1e * wHw, r1t = t1 + n1t * wHw, r1e = e1 + n1e * wHw;
      const yl0 = wY(s0, l0t, l0e), yr0 = wY(s0, r0t, r0e), yl1 = wY(s1, l1t, l1e), yr1 = wY(s1, r1t, r1e);
      const L0 = toV(l0t, l0e, yl0), R0 = toV(r0t, r0e, yr0), R1 = toV(r1t, r1e, yr1), L1 = toV(l1t, l1e, yl1);
      const len = Math.hypot(t1 - t0, e1 - e0);
      g.set(P('concrete'), CONC);
      qFace(L0, R0, R1, L1, [0, 1, 0], wHw * 2, len);
      col.quad(L0, R0, R1, L1);
      // Buried side skirts so no grass/slope gap appears under the slab edges
      g.set(P('concrete'), CONC_D);
      qFace(toV(l0t, l0e, yl0 - 0.30), toV(l1t, l1e, yl1 - 0.30), L1, L0, toN(-n0t, -n0e, 0), len, 0.30);
      qFace(toV(r0t, r0e, yr0 - 0.30), toV(r1t, r1e, yr1 - 0.30), R1, R0, toN(n0t, n0e, 0), len, 0.30);
      // Low scalloped dark-purple (CURB_PU) edging blocks (2 per segment, stopping before lion pedestals)
      g.set(P('concrete'), CURB_PU);
      for (let sub = 0; sub < 2; sub++) {
        const sm = (i + (sub + 0.5) * 0.5) / wSegs;
        const [tm, em, dtm, dem] = bez(sm);
        const ux = UX * dtm + EX * dem, uz = UZ * dtm + EZ * dem;
        const bl = Math.max(0.24, len * 0.46);
        for (const sg of [-1, 1] as const) {
          const bt = tm + sg * dem * (wHw + 0.065), be = em - sg * dtm * (wHw + 0.065);
          if (be > -3.65) continue;
          const by = wY(sm, bt, be), [bx, bz] = toW(bt, be);
          g.box(bx, by - 0.14, bz, bl, 0.21, 0.11, ux, uz);
          g.box(bx, by + 0.07, bz, bl * 0.58, 0.055, 0.105, ux, uz); // scalloped crest
        }
      }
    }

    // Dark-brown stacked-timber (railroad-tie) retaining wall along 17th Ave NE & wrapping NE 45th St
    const R_tm = new Rng(45067);
    const tTie = (t0: number, e0: number, t1: number, e1: number, y0: number, y1: number, off: number, shade: number, groove: boolean, isTop: boolean) => {
      const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
      if (L < 0.08) return;
      const ut = dt / L, ue = de / L, dx = UX * ut + EX * ue, dz = UZ * ut + EZ * ue;
      const tc = (t0 + t1) / 2, ec = (e0 + e1) / 2;
      if (groove) {
        // Recessed dark horizontal shadow groove between stacked railroad-tie courses
        const [gx, gz] = toW(tc, ec);
        g.set(P('concrete'), [30, 24, 19]);
        g.box(gx, y0 - 0.019, gz, L - 0.01, 0.020, 0.18, dx, dz);
      }
      const [x, z] = toW(tc + ue * off, ec - ut * off);
      const col: V3 = [TIMBER[0] + shade, TIMBER[1] + shade * 0.8, TIMBER[2] + shade * 0.65];
      const topH = isTop ? 0.016 : 0;
      g.set(P('concrete'), col);
      g.box(x, y0, z, L - 0.022, y1 - y0 - topH, 0.24, dx, dz, groove);
      if (isTop) {
        g.set(P('concrete'), [col[0] - 14, col[1] - 11, col[2] - 9]);
        g.box(x, y1 - topH, z, L - 0.022, topH, 0.24, dx, dz);
      }
    };
    const ch = 0.16;
    const swCornerE = swE(29.76) + 1.40; // ~ -10.22
    const swCornerT = sw45T(swCornerE) - 1.40; // ~ 29.76
    const buildTimber17 = (ta: number, tb: number) => {
      const nb = Math.max(1, Math.round((tb - ta) / 2.2)), step = (tb - ta) / nb;
      for (let i = 0; i < nb; i++) {
        const a = ta + i * step, b = a + step, m = (a + b) / 2;
        const ea = swE(a) + 1.40, eb = swE(b) + 1.40, em = swE(m) + 1.40;
        const yb = Math.min(tat(a, ea - 0.15), tat(b, eb - 0.15));
        const courses = m > 12 ? 5 : m > 2 ? 4 : m > -14 ? 3 : 2;
        const topY = Math.max(yb + courses * ch, tat(m, em + 0.6) + 0.08);
        const nc = Math.max(2, Math.round((topY - yb) / ch));
        for (let c = 0; c < nc; c++) {
          // Step upper courses back cleanly beside the lower stairs (sv_23)
          let ca = a, cb = b;
          if (tb < tLow && i === nb - 1 && c >= 2) cb -= (c - 1) * 0.36;
          if (ta > tLow && i === 0 && c >= 3) ca += (c - 2) * 0.30;
          if (cb - ca < 0.25) continue;
          const y0 = c === 0 ? yb - 0.26 : yb + c * ch + 0.018;
          const y1 = yb + (c + 1) * ch;
          const off = (c % 2 === 0 ? -0.006 : 0.006) + R_tm.r(-0.009, 0.009);
          const shade = (c % 2 === 0 ? -6 : 6) + R_tm.r(-9, 9);
          tTie(ca, swE(ca) + 1.40, cb, swE(cb) + 1.40, y0, y1, off, shade, c > 0, c === nc - 1);
        }
        cbox(a, b, em - 0.14, em + 0.14, yb - 0.25, yb + nc * ch);
      }
    };
    buildTimber17(-31.50, 18.80);
    buildTimber17(23.20, swCornerT + 0.12);
    // Wrap east along NE 45th St from SW corner (e ~ -10.22) to e = 1.50 (3-4 courses, stepping with slope)
    {
      const eStart = swCornerE, eEnd = 1.50, nb = 6, step = (eEnd - eStart) / nb;
      for (let i = 0; i < nb; i++) {
        const a = eStart + i * step, b = a + step, m = (a + b) / 2;
        const ta = sw45T(a) - 1.40, tb = sw45T(b) - 1.40, tm = sw45T(m) - 1.40;
        const yb = Math.min(tat(ta + 0.15, a), tat(tb + 0.15, b));
        const nc = i < 4 ? 4 : 3;
        for (let c = 0; c < nc; c++) {
          const y0 = c === 0 ? yb - 0.26 : yb + c * ch + 0.018;
          const y1 = yb + (c + 1) * ch;
          const off = (c % 2 === 0 ? -0.006 : 0.006) + R_tm.r(-0.009, 0.009);
          const shade = (c % 2 === 0 ? -6 : 6) + R_tm.r(-9, 9);
          tTie(ta, a, tb, b, y0, y1, off, shade, c > 0, c === nc - 1);
        }
        cbox(tm - 0.14, tm + 0.14, a, b, yb - 0.25, yb + nc * ch);
      }
    }

    // Continuous ~1.75 m privacy screen wall at e = -2.35 (t = -31.50..13.20):
    // 12 solid dark olive-gray (WALL_GR) panels (~2.50 m) alternating with 11 dark-brown lattice panels (~1.34 m)
    {
      const E_SW = -2.35, tStart = -31.50, tEnd = 13.20;
      const nSolid = 12, nLat = 11, wSolid = 2.50, wLat = (tEnd - tStart - nSolid * wSolid) / nLat;
      const WALL_CAP: V3 = [50, 50, 44];
      const latCol = '#3b2a1e';
      const addLattice = (a: number, b: number, y0: number, y1: number) => {
        const w = b - a, h = y1 - y0, zm = (a + b) / 2, ym = (y0 + y1) / 2;
        // Frame: top/bottom rails and side stiles
        k.box(0.08, 0.06, w, { p: [E_SW, y1 - 0.03, zm], c: latCol, g: 0.85 });
        k.box(0.08, 0.06, w, { p: [E_SW, y0 + 0.03, zm], c: latCol, g: 0.85 });
        k.box(0.09, h, 0.06, { p: [E_SW, ym, a + 0.03], c: latCol, g: 0.85 });
        k.box(0.09, h, 0.06, { p: [E_SW, ym, b - 0.03], c: latCol, g: 0.85 });
        // Clipped 45-degree diagonal openwork slats in the (y, z=t) plane
        const step = 0.24, ia = a + 0.05, ib = b - 0.05, iy0 = y0 + 0.05, iy1 = y1 - 0.05;
        const iw = ib - ia, ih = iy1 - iy0;
        for (const sg of [-1, 1] as const) {
          for (let d = -ih + step * 0.5; d < iw; d += step) {
            // Line: z = ia + d + sg * (y - iy0) for sg=+1, or z = ia + d + (iy1 - y) for sg=-1
            const sMin = Math.max(0, -d), sMax = Math.min(ih, iw - d);
            if (sMax - sMin < 0.08) continue;
            const sm = (sMin + sMax) / 2, len = (sMax - sMin) * Math.SQRT2;
            const py = sg > 0 ? iy0 + sm : iy1 - sm;
            const pz = ia + d + sm;
            // Rotating +Y by rx around +X maps (0,1,0) -> (0, cos rx, sin rx)
            k.box(0.022, len, 0.030, { p: [E_SW + sg * 0.012, py, pz], r: [sg * Math.PI / 4, 0, 0], c: latCol, g: 0.86 });
          }
        }
      };
      let cur = tStart;
      for (let i = 0; i < nSolid + nLat; i++) {
        const isLat = i % 2 === 1;
        const a = cur, b = i === nSolid + nLat - 1 ? tEnd : cur + (isLat ? wLat : wSolid);
        cur = b;
        const yb = Math.min(tat(a, E_SW), tat(b, E_SW));
        const yt = Math.round((tat((a + b) / 2, E_SW) + 1.75) * 10) / 10; // gentle 0.10 m steps
        if (isLat) {
          const yCurb = yb + 0.24;
          g.set(P('concrete'), WALL_GR);
          lbox(a, b, E_SW - 0.09, E_SW + 0.09, yb - 0.35, yCurb);
          addLattice(a, b, yCurb, yt - 0.04);
        } else {
          g.set(P('concrete'), WALL_GR);
          lbox(a, b, E_SW - 0.09, E_SW + 0.09, yb - 0.35, yt - 0.06);
          g.set(P('concrete'), WALL_CAP);
          lbox(a - 0.01, b + 0.01, E_SW - 0.115, E_SW + 0.115, yt - 0.06, yt, true);
        }
        cbox(a, b, E_SW - 0.10, E_SW + 0.10, yb - 0.30, yt);
      }
    }

    // Concrete side walkway behind the screen wall (e = -2.20..-0.60, t = -15.20..14.20)
    {
      const e0 = -2.20, e1 = -0.60, t0 = -15.20, t1 = 14.20, n = 14, dt = (t1 - t0) / n;
      for (let i = 0; i < n; i++) {
        const a = t0 + i * dt, b = a + dt;
        const ya0 = tat(a, e0) + 0.055, ya1 = tat(a, e1) + 0.055;
        const yb0 = tat(b, e0) + 0.055, yb1 = tat(b, e1) + 0.055;
        const A = toV(a, e0, ya0), B = toV(b, e0, yb0), C = toV(b, e1, yb1), D = toV(a, e1, ya1);
        g.set(P('concrete'), CONC);
        qFace(A, B, C, D, [0, 1, 0], dt, e1 - e0);
        col.quad(A, B, C, D);
        g.set(P('concrete'), CONC_D);
        qFace(toV(a, e0, ya0 - 0.24), toV(b, e0, yb0 - 0.24), B, A, toN(0, -1, 0), dt, 0.24);
        qFace(toV(a, e1, ya1 - 0.24), toV(b, e1, yb1 - 0.24), C, D, toN(0, 1, 0), dt, 0.24);
      }
    }
  }

  // =========================================================================
  // 5b. DIAGONAL PARKING LOTS, DUMPSTERS, NW ENCLOSURE, KD EDGE, POLES & SIGNS
  // =========================================================================
  {
    const toL = (wx: number, wz: number): [number, number] => [
      (wx - OX) * UX + (wz - OZ) * UZ,
      (wx - OX) * EX + (wz - OZ) * EZ,
    ];

    // Terrain-hugging off-white painted stall stripes merged into one draw call (no wheel stops)
    const sp: number[] = [], sn: number[] = [], si: number[] = [];
    const stripe = (t0: number, e0: number, t1: number, e1: number, w = 0.12) => {
      const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de);
      if (L < 0.05) return;
      const segs = Math.max(1, Math.ceil(L / 0.85));
      const pe = (-dt / L) * (w / 2), pt = (de / L) * (w / 2);
      for (let i = 0; i < segs; i++) {
        const f0 = i / segs, f1 = (i + 1) / segs;
        const at = t0 + dt * f0, ae = e0 + de * f0, bt = t0 + dt * f1, be = e0 + de * f1;
        const base = sp.length / 3;
        for (const [tt, ee] of [[at - pt, ae - pe], [at + pt, ae + pe], [bt + pt, be + pe], [bt - pt, be - pe]] as const) {
          sp.push(ee, tat(tt, ee) + 0.04, tt);
          sn.push(0, 1, 0);
        }
        si.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    };

    // East lot (1925): 7 diagonal NW-SE stalls (27 deg S of E), clear of breezeway stair & SE planter
    const tanE25 = Math.tan(27 * Math.PI / 180);
    for (let i = 0; i <= 7; i++) {
      const tRef = 3.15 + i * 2.90; // at e = 14.5
      const e0 = tRef < 15.2 ? 14.0 : 15.0;
      const t0 = tRef + (e0 - 14.5) * tanE25;
      const e1 = (24.259 - 0.0266 * (tRef - 14.5 * tanE25)) / (1 + 0.0266 * tanE25);
      const t1 = tRef + (e1 - 14.5) * tanE25;
      stripe(t0, e0, t1, e1);
    }
    // East lot (1968): 3 shorter steeper diagonal NW-SE stalls (45 deg S of E, painted only)
    for (let i = 0; i <= 3; i++) {
      const t0 = -11.55 + i * 2.85, e0 = 20.55, e1 = 24.15;
      stripe(t0, e0, t0 + (e1 - e0), e1);
    }
    // North lot, north row: 6 angled NW-SE stalls (28 deg E of S), clear of NE dumpsters
    const tanNN = Math.tan(28 * Math.PI / 180);
    for (let i = 0; i <= 6; i++) {
      const e0 = -1.40 + i * 3.05;
      stripe(-30.40, e0, -25.80, e0 + 4.60 * tanNN);
    }
    // North lot, south row: 5 angled SW-NE stalls (30 deg E of N), clear of NW hoop & NE stair
    const tanNS = Math.tan(30 * Math.PI / 180);
    for (const e0 of [-0.40, 2.45, 5.30, 7.50, 10.50, 13.50, 18.00, 21.00]) {
      stripe(-15.30, e0, -19.90, e0 + 4.60 * tanNS);
    }

    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    sg.setIndex(si);
    sg.computeBoundingSphere();
    const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({
      color: '#d8d5ca', roughness: 0.9,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    sm.name = 'sae_parking_stripes';
    sm.receiveShadow = true;
    sm.matrixAutoUpdate = false;
    sm.updateMatrix();
    localGroup.add(sm);

    // 2 metal front-load dumpsters at NE corner (sv_13), clear of alley (e=25.3) & Pole 2 (-30.8, 25.03)
    const addDumpster = (t: number, e: number, ry: number, body: string, trim: string, withLabel: boolean) => {
      const y = tat(t, e), w = 1.90, d = 1.18, h = 1.14, cs = Math.cos(ry), snr = Math.sin(ry);
      const at = (lx: number, ly: number, lz: number): [number, number, number] =>
        [e + lx * cs + lz * snr, y + ly, t - lx * snr + lz * cs];
      // Caster wheels + main tapered-look steel tub + rim & ribs
      for (const sx of [-0.76, 0.76]) for (const sz of [-0.44, 0.44]) {
        k.cyl(0.06, 0.06, 0.05, { p: at(sx, 0.05, sz), r: [0, ry, Math.PI / 2], c: '#222528', m: 0.6, g: 0.5 }, 8);
      }
      k.box(w, h, d, { p: at(0, 0.09 + h / 2, 0), r: [0, ry, 0], c: body, m: 0.46, g: 0.58 });
      k.box(w + 0.06, 0.07, d + 0.06, { p: at(0, 0.09 + h, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.52 });
      k.box(w + 0.03, 0.06, d + 0.03, { p: at(0, 0.66, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.55 });
      for (const sx of [-0.47, 0.47]) {
        k.rbox(0.89, 0.07, d + 0.06, 0.02, { p: at(sx, 0.14 + h, 0), r: [0.06, ry, 0], c: '#1c1f22', g: 0.64 });
      }
      for (const sx of [-1, 1]) {
        k.box(0.09, 0.14, 0.56, { p: at(sx * (w / 2 + 0.045), 0.64, 0), r: [0, ry, 0], c: trim, m: 0.5, g: 0.55 });
      }
      if (withLabel) {
        const [le, ly, lt] = at(0, 0.88, d / 2 + 0.012);
        decal(garbageTex(), 0.78, 0.29, le, ly, lt, ry, { rough: 0.72 });
      }
      cbox(t - d * 0.56, t + d * 0.56, e - w * 0.54, e + w * 0.54, y - 0.2, y + h + 0.20);
    };
    addDumpster(-28.05, 22.85, -0.09, '#848a8d', '#5c6164', true);   // gray/silver GARBAGE
    addDumpster(-29.55, 23.25, -0.05, '#2e3f4b', '#202d36', false);  // dark blue-gray

    // Shared alpha-tested chain-link fence helper (used on NW enclosure & KD NE boundary)
    const clTex = chainLinkTex();
    const addMeshPanel = (t0: number, e0: number, y0: number, t1: number, e1: number, y1: number, h: number) => {
      if (!clTex) return;
      const L = Math.hypot(t1 - t0, e1 - e0);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute([
        e0, y0, t0, e1, y1, t1, e1, y1 + h, t1, e0, y0 + h, t0,
      ], 3));
      const nx = (t1 - t0) / L, nz = -(e1 - e0) / L;
      bg.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L * 2.6, 0, L * 2.6, h * 2.6, 0, h * 2.6], 2));
      bg.setIndex([0, 1, 2, 0, 2, 3]);
      const m = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
        map: clTex, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.55, roughness: 0.48,
      }));
      m.matrixAutoUpdate = false; m.updateMatrix();
      localGroup.add(m);
    };
    const GALV = { c: '#8f969a', m: 0.72, g: 0.40 };

    // NW corner dark-gray tarp / chain-link storage enclosure (t = -24.5..-20.2, e = -2.15..-0.55)
    {
      const ta = -24.50, tb = -20.20, ea = -2.15, eb = -0.55, h = 1.65;
      const ya = tat(ta, (ea + eb) / 2), yb = tat(tb, (ea + eb) / 2), ym = Math.min(ya, yb);
      const yt = Math.max(ya, yb) + h;
      k.box(eb - ea - 0.14, yt - ym + 0.08, tb - ta - 0.14, { p: [(ea + eb) / 2, (ym - 0.22 + yt - 0.14) / 2, (ta + tb) / 2], c: '#35393c', g: 0.90 });
      k.rbox(eb - ea - 0.08, 0.08, tb - ta - 0.08, 0.02, { p: [(ea + eb) / 2, yt - 0.10, (ta + tb) / 2], c: '#3d4144', g: 0.88 });
      for (const pt of [ta, (ta + tb) / 2, tb]) for (const pe of [ea, eb]) {
        const py = tat(pt, pe);
        k.cyl(0.03, 0.03, yt - py + 0.20, { p: [pe, (py - 0.20 + yt) / 2, pt], ...GALV }, 6);
      }
      for (const pe of [ea, eb]) k.box(0.04, 0.04, tb - ta, { p: [pe, yt - 0.02, (ta + tb) / 2], ...GALV });
      for (const pt of [ta, tb]) k.box(eb - ea, 0.04, 0.04, { p: [(ea + eb) / 2, yt - 0.02, pt], ...GALV });
      addMeshPanel(ta, eb, ym, tb, eb, ym, yt - ym - 0.02);
      addMeshPanel(ta, ea, ym, ta, eb, ym, yt - ym - 0.02);
      addMeshPanel(tb, ea, ym, tb, eb, ym, yt - ym - 0.02);
      cbox(ta, tb, ea, eb, ym - 0.25, yt);
    }

    // North boundary along Kappa Delta (t = -31.5): low CONC_D retaining wall + NE chain-link fence
    // (tall arborvitae hedge e = -2.0..18.5 is added into the shared conifer leaf-card mesh in Section 6)
    {
      const tKD = -31.50, e0 = -2.35, e1 = 25.00, n = 9, de = (e1 - e0) / n;
      g.set(P('concrete'), CONC_D);
      for (let i = 0; i < n; i++) {
        const a = e0 + i * de, b = a + de;
        const yb = Math.min(tat(tKD, a), tat(tKD, b)), yt = tat(tKD, (a + b) / 2) + 0.60;
        lbox(tKD - 0.12, tKD + 0.12, a, b, yb - 0.35, yt);
        cbox(tKD - 0.14, tKD + 0.14, a, b, yb - 0.30, yt);
      }
      // Chain-link fence (e = 18.5..25.0, ~1.8 m tall above the low retaining wall)
      const fPts = [18.50, 20.67, 22.83, 25.00], fh = 1.80;
      for (let i = 0; i < fPts.length; i++) {
        const fe = fPts[i], fy = tat(tKD, fe) + 0.56;
        k.cyl(0.032, 0.032, fh + 0.10, { p: [fe, fy + fh / 2 - 0.03, tKD], ...GALV }, 7);
        if (i < fPts.length - 1) {
          const ne = fPts[i + 1], ny = tat(tKD, ne) + 0.56;
          const len = Math.hypot(ne - fe, ny - fy), rz = Math.atan2(ny - fy, ne - fe);
          k.box(len, 0.035, 0.035, { p: [(fe + ne) / 2, (fy + ny) / 2 + fh, tKD], r: [0, 0, rz], ...GALV });
          addMeshPanel(tKD, fe, fy, tKD, ne, ny, fh);
        }
      }
      cwall(tKD, 18.50, tKD, 25.00, tat(tKD, 25.0) - 0.2, tat(tKD, 18.5) + 2.45);
    }

    // 2 wooden utility poles along the east alley + thin dark catenary overhead wires
    const p1t = 1.50, p1e = alleyE(p1t) - 2.40, p1y = tat(p1t, p1e), p1Top = p1y + 10.5;
    const p2t = -30.80, p2e = alleyE(p2t) - 2.40, p2y = tat(p2t, p2e), p2Top = p2y + 10.5;
    const WOOD_P = { c: '#5a4635', g: 0.90 };
    k.cyl(0.105, 0.175, 10.8, { p: [p1e, p1y + 5.1, p1t], ...WOOD_P }, 10);
    k.box(1.85, 0.11, 0.11, { p: [p1e, p1Top - 0.50, p1t], ...WOOD_P });
    for (const sx of [-0.72, 0, 0.72]) k.cyl(0.04, 0.055, 0.13, { p: [p1e + sx, p1Top - 0.39, p1t], c: '#4d5659', g: 0.35 }, 6);
    k.cyl(0.24, 0.24, 0.88, { p: [p1e - 0.36, p1Top - 2.05, p1t], c: '#747b80', m: 0.45, g: 0.55 }, 10);
    k.box(0.24, 0.08, 0.16, { p: [p1e - 0.18, p1Top - 1.85, p1t], ...GALV });
    cbox(p1t - 0.20, p1t + 0.20, p1e - 0.20, p1e + 0.20, p1y - 0.2, p1Top);

    k.cyl(0.105, 0.175, 10.8, { p: [p2e, p2y + 5.1, p2t], ...WOOD_P }, 10);
    k.box(1.30, 0.10, 0.10, { p: [p2e, p2Top - 0.45, p2t], ...WOOD_P });
    const _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _eu = new THREE.Euler();
    // Cobra-head streetlight arm pointing WSW into the north lot, with night-emissive lens (e: 6)
    {
      const a0 = new THREE.Vector3(p2e, p2Top - 1.55, p2t);
      const a1 = new THREE.Vector3(p2e - 1.55, p2Top - 1.13, p2t + 0.57);
      const ad = a1.clone().sub(a0), aL = ad.length();
      _q.setFromUnitVectors(_up, ad.normalize()); _eu.setFromQuaternion(_q);
      k.cyl(0.032, 0.042, aL, { p: [(a0.x + a1.x) / 2, (a0.y + a1.y) / 2, (a0.z + a1.z) / 2], r: [_eu.x, _eu.y, _eu.z], ...GALV }, 6);
    }
    k.rbox(0.62, 0.11, 0.26, 0.04, { p: [p2e - 1.68, p2Top - 1.12, p2t + 0.62], r: [0, 0.35, 0], c: '#5c6266', m: 0.5, g: 0.48 });
    k.box(0.44, 0.025, 0.19, { p: [p2e - 1.68, p2Top - 1.18, p2t + 0.62], r: [0, 0.35, 0], c: '#ffd9a3', e: 6 });
    cbox(p2t - 0.20, p2t + 0.20, p2e - 0.20, p2e + 0.20, p2y - 0.2, p2Top);
    const wire = (a: [number, number, number], b: [number, number, number], sag: number, segs = 4, rad = 0.012) => {
      for (let i = 0; i < segs; i++) {
        const f0 = i / segs, f1 = (i + 1) / segs;
        const pt = (f: number) => new THREE.Vector3(
          a[0] + (b[0] - a[0]) * f,
          a[1] + (b[1] - a[1]) * f - 4 * sag * f * (1 - f),
          a[2] + (b[2] - a[2]) * f,
        );
        const u = pt(f0), v = pt(f1), d = v.clone().sub(u), L = d.length();
        _q.setFromUnitVectors(_up, d.normalize()); _eu.setFromQuaternion(_q);
        k.cyl(rad, rad, L + 0.01, { p: [(u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2], r: [_eu.x, _eu.y, _eu.z], c: '#1e2022', g: 0.7 }, 5);
      }
    };
    // Pole 1 <-> Pole 2 (3 spans)
    wire([p1e - 0.70, p1Top - 0.36, p1t], [p2e - 0.55, p2Top - 0.40, p2t], 0.75, 4);
    wire([p1e + 0.70, p1Top - 0.36, p1t], [p2e + 0.55, p2Top - 0.40, p2t], 0.75, 4);
    wire([p1e - 0.14, p1Top - 2.65, p1t], [p2e - 0.14, p2Top - 2.55, p2t], 0.95, 4, 0.014);
    // Pole 1 -> SE corner streetlamp shaft top at world (-257.8, -371.5) (props.ts top = g + 8.50)
    const [seT, seE] = toL(-257.8, -371.5), seY = T.at(-257.8, -371.5);
    wire([p1e - 0.10, p1Top - 2.55, p1t], [seE, seY + 8.32, seT], 0.85, 4);
    wire([p1e + 0.10, p1Top - 2.85, p1t], [seE, seY + 7.98, seT], 0.95, 4);
    // Diagonal service drops from Pole 1 to 1925 east wall
    wire([p1e - 0.25, p1Top - 2.15, p1t], [13.30, 78.5, 7.5], 0.45, 3, 0.012);
    wire([p1e - 0.25, p1Top - 2.40, p1t], [13.30, 79.0, 14.0], 0.55, 3, 0.012);

    // Street signs mounted on existing streetlamps (r ~ 0.095 m at y=2.5..3.7, 0.086 m at y=5.2) & new bike post
    const addSign = (kind: Parameters<typeof streetSignTex>[0], w: number, h: number, e: number, y: number, t: number, ry: number, dbl = false) => {
      const tex = streetSignTex(kind), sx = Math.sin(ry), cz = Math.cos(ry);
      k.box(w, h, 0.014, { p: [e, y, t], r: [0, ry, 0], c: '#a4aaae', m: 0.65, g: 0.45 });
      decal(tex, w, h, e + sx * 0.010, y, t + cz * 0.010, ry, { rough: 0.42 });
      if (dbl) decal(tex, w, h, e - sx * 0.010, y, t - cz * 0.010, ry + Math.PI, { rough: 0.42 });
    };
    // SE streetlamp (-257.8, -371.5): ONE WAY -> and NO PARKING facing S/SE (sv_03)
    const seRy = 0.22, seOff = 0.115;
    addSign('oneway', 0.42, 0.56, seE + Math.sin(seRy) * seOff, seY + 2.92, seT + Math.cos(seRy) * seOff, seRy);
    addSign('nopark', 0.30, 0.42, seE + Math.sin(seRy) * seOff, seY + 2.35, seT + Math.cos(seRy) * seOff, seRy);
    // 17th Ave NE planting strip (-294.5, -379.5): galvanized post + green bike-route & small parking sign (sv_23)
    const [bpT, bpE] = toL(-294.5, -379.5), bpY = T.at(-294.5, -379.5);
    k.cyl(0.028, 0.028, 3.05, { p: [bpE, bpY + 1.32, bpT], ...GALV }, 8);
    addSign('bike', 0.36, 0.58, bpE - 0.01, bpY + 2.55, bpT + 0.042, -0.18);
    addSign('park_small', 0.30, 0.40, bpE - 0.015, bpY + 1.88, bpT + 0.040, -0.32);
    // NE-corner (SW of SAE) streetlamp (-289.03, -371.2): green street-name blades (sv_25)
    const [swT, swE0] = toL(-289.03, -371.2), swY = T.at(-289.03, -371.2);
    k.box(0.22, 0.04, 0.04, { p: [swE0 + 0.12, swY + 3.65, swT], ...GALV });
    addSign('ne45', 0.78, 0.20, swE0 + 0.49, swY + 3.65, swT, 0, true);
    k.box(0.04, 0.04, 0.22, { p: [swE0, swY + 3.40, swT + 0.12], ...GALV });
    addSign('ave17', 0.84, 0.20, swE0, swY + 3.40, swT + 0.52, Math.PI / 2, true);
    k.box(0.22, 0.05, 0.05, { p: [swE0 - 0.12, swY + 5.20, swT], ...GALV });
    addSign('ne45', 1.02, 0.26, swE0 - 0.60, swY + 5.20, swT, 0, true);
  }

  // =========================================================================
  // 6. SOUTH EDGE (NE 45TH ST) WALLS & LANDSCAPING + WEST LAWN & KD HEDGE
  // =========================================================================
  {
    type Cluster = [number, number, number, number, number, number, number]; // [e, y, t, rx, ry, rz, count]
    const mkBush = (
      tex: THREE.CanvasTexture | null,
      clusters: Cluster[],
      seed: number,
      opts: { tint?: THREE.ColorRepresentation; szMin?: number; szMax?: number; alpha?: number } = {},
    ) => {
      if (!tex || !clusters.length) return;
      const R = new Rng(seed), lp: number[] = [], ln: number[] = [], lu: number[] = [], li: number[] = [];
      const V = THREE.Vector3, up = new V(0, 1, 0);
      const s0 = opts.szMin ?? 0.56, s1 = opts.szMax ?? 0.92;
      for (const [e, y, t, rx, ry, rz, count] of clusters) {
        const ctr = new V(e, y, t);
        for (let i = 0; i < count; i++) {
          const th = R.r(0, Math.PI * 2), ph = Math.acos(R.r(-0.72, 1)), rad = 0.35 + 0.65 * Math.cbrt(R.n());
          const p = new V(e + Math.sin(ph) * Math.cos(th) * rx * rad, y + Math.cos(ph) * ry * rad, t + Math.sin(ph) * Math.sin(th) * rz * rad);
          const out = p.clone().sub(ctr).normalize();
          const nrm = out.clone().lerp(new V(R.r(-1, 1), R.r(-0.2, 1), R.r(-1, 1)), 0.52).normalize();
          const ref = new V(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)).normalize();
          const u = new V().crossVectors(nrm, ref).normalize();
          const v = new V().crossVectors(nrm, u);
          const sz = R.r(s0, s1) * Math.min(1.22, Math.max(0.55, (rx + rz) * 0.46));
          const q = out.clone().lerp(up, 0.42).normalize();
          const base = lp.length / 3;
          for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
            lp.push(p.x + (u.x * a + v.x * b) * sz, p.y + (u.y * a + v.y * b) * sz, p.z + (u.z * a + v.z * b) * sz);
            ln.push(q.x, q.y, q.z);
            lu.push(a + 0.5, b + 0.5);
          }
          li.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      bg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
      bg.setIndex(li);
      bg.computeBoundingSphere();
      const mat = new THREE.MeshStandardMaterial({
        map: tex, color: opts.tint ?? 0xffffff, alphaTest: opts.alpha ?? 0.36, side: THREE.DoubleSide, roughness: 0.88,
      });
      const m = new THREE.Mesh(bg, mat);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false; m.updateMatrix();
      localGroup.add(m);
    };

    const greenTex = foliageTex(false);
    const conTex = coniferFoliageTex(false);
    const bark = { c: '#4a3a2b', g: 0.92 };
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockCols = ['#66625a', '#757066', '#58544d', '#6e685c', '#5f5d56'];

    // 6a. Rough fieldstone rockery (e = 1.50..4.15, stepping up the south slope from the sidewalk)
    {
      const Rr = new Rng(4519);
      for (let i = 0; i < 18; i++) {
        const re = Rr.r(1.58, 4.05), rt = Rr.r(28.35, sw45T(re) - 1.38);
        const sx = Rr.r(0.22, 0.42), sy = Rr.r(0.16, 0.30), sz = Rr.r(0.20, 0.36);
        const ry = tat(rt, re);
        k.add(rockGeo.clone(), {
          p: [re, ry + sy * 0.32, rt],
          r: [Rr.r(-0.3, 0.3), Rr.r(0, Math.PI * 2), Rr.r(-0.3, 0.3)],
          s: [sx, sy, sz], c: Rr.pick(rockCols), g: 0.93,
        });
      }
    }

    // 6b. Sheared boxy bright-green evergreen hedge (e = 4.30..6.35, t = 28.10..29.95, ~1.45 m tall)
    // Leaves e = 6.55..8.75 completely open for the south-door walkway!
    {
      const ea = 4.30, eb = 6.35, ta = 28.10, tb = 29.95;
      const y0 = Math.min(tat(tb, ea), tat(tb, eb)) - 0.05, y1 = tat(29.5, 5.32) + 1.45;
      const hw = eb - ea, hd = tb - ta, hh = y1 - y0;
      k.rbox(hw - 0.30, hh + 0.08, hd - 0.30, 0.10, {
        p: [(ea + eb) / 2, (y0 - 0.22 + y1 - 0.14) / 2, (ta + tb) / 2], c: '#213615', g: 0.96,
      });
      if (greenTex) {
        const Rh = new Rng(4523), lp: number[] = [], ln: number[] = [], lu: number[] = [], li: number[] = [];
        const V = THREE.Vector3, up = new V(0, 1, 0);
        const addCard = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, sz: number) => {
          const fn = new V(nx, ny, nz);
          const nrm = fn.clone().lerp(new V(Rh.r(-1, 1), Rh.r(-0.5, 1), Rh.r(-1, 1)), 0.34).normalize();
          const ref = Math.abs(nrm.y) > 0.9 ? new V(1, 0, 0) : up;
          const u = new V().crossVectors(nrm, ref).normalize();
          const v = new V().crossVectors(nrm, u);
          const ang = Rh.r(0, Math.PI * 2), ca = Math.cos(ang), sa = Math.sin(ang);
          const u2 = u.clone().multiplyScalar(ca).addScaledVector(v, sa);
          const v2 = v.clone().multiplyScalar(ca).addScaledVector(u, -sa);
          const q = fn.clone().lerp(up, 0.35).normalize();
          const base = lp.length / 3;
          for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
            lp.push(px + (u2.x * a + v2.x * b) * sz, py + (u2.y * a + v2.y * b) * sz, pz + (u2.z * a + v2.z * b) * sz);
            ln.push(q.x, q.y, q.z); lu.push(a + 0.5, b + 0.5);
          }
          li.push(base, base + 1, base + 2, base, base + 2, base + 3);
        };
        const pad = 0.11;
        for (let i = 0; i < 62; i++) { // S & N faces
          addCard(Rh.r(ea + pad, eb - pad), Rh.r(y0 + 0.12, y1 - pad), tb - pad + Rh.r(-0.05, 0.06), 0, 0, 1, Rh.r(0.42, 0.60));
          addCard(Rh.r(ea + pad, eb - pad), Rh.r(y0 + 0.12, y1 - pad), ta + pad + Rh.r(-0.06, 0.05), 0, 0, -1, Rh.r(0.42, 0.60));
        }
        for (let i = 0; i < 54; i++) { // W & E faces
          addCard(ea + pad + Rh.r(-0.06, 0.05), Rh.r(y0 + 0.12, y1 - pad), Rh.r(ta + pad, tb - pad), -1, 0, 0, Rh.r(0.42, 0.60));
          addCard(eb - pad + Rh.r(-0.05, 0.06), Rh.r(y0 + 0.12, y1 - pad), Rh.r(ta + pad, tb - pad), 1, 0, 0, Rh.r(0.42, 0.60));
        }
        for (let i = 0; i < 68; i++) { // flat sheared top
          addCard(Rh.r(ea + pad, eb - pad), y1 - 0.09 + Rh.r(-0.05, 0.05), Rh.r(ta + pad, tb - pad), 0, 1, 0, Rh.r(0.42, 0.60));
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
        bg.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
        bg.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
        bg.setIndex(li); bg.computeBoundingSphere();
        const hm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
          map: greenTex, color: new THREE.Color(1.28, 1.48, 0.92), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.86,
        }));
        hm.castShadow = hm.receiveShadow = true;
        hm.matrixAutoUpdate = false; hm.updateMatrix();
        localGroup.add(hm);
      }
      cbox(ta, tb, ea, eb, y0 - 0.2, y1);
    }

    // 6c. Horizontal-coursed gray-tan ledgestone retaining wall (e = 8.75..15.20, stepping down 15.20..23.30)
    const lTex = ledgestoneTex();
    const lPos: number[] = [], lNrm: number[] = [], lUv: number[] = [], lIdx: number[] = [];
    const lQuad = (p0: V3, p1: V3, p2: V3, p3: V3, n: V3, u: number, v: number) => {
      const b = lPos.length / 3;
      lPos.push(...p0, ...p1, ...p2, ...p3);
      lNrm.push(...n, ...n, ...n, ...n);
      lUv.push(0, 0, u, 0, u, v, 0, v);
      lIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    const ledgeWall = (t0: number, e0: number, t1: number, e1: number, y0: number, y1: number, th = 0.28) => {
      const dt = t1 - t0, de = e1 - e0, L = Math.hypot(dt, de), h = y1 - y0;
      const ut = dt / L, ue = de / L, nt = ue * (th / 2), ne = -ut * (th / 2); // local (x=e, z=t)
      // Flat STONE_D coping cap (with 0.03 m overhang)
      const [wx, wz] = toW((t0 + t1) / 2, (e0 + e1) / 2);
      g.set(P('concrete'), STONE_D);
      g.box(wx, y1, wz, L + 0.04, 0.07, th + 0.06, UX * ut + EX * ue, UZ * ut + EZ * ue, true);
      if (!lTex) {
        g.set(P('stone'), ROCK);
        g.box(wx, y0, wz, L, h, th, UX * ut + EX * ue, UZ * ut + EZ * ue);
        return;
      }
      // 4 vertical faces in localGroup (x=e, y, z=t), CCW outward
      const A: V3 = [e0 + ne, y0, t0 + nt], B: V3 = [e1 + ne, y0, t1 + nt];
      const C: V3 = [e1 - ne, y0, t1 - nt], D: V3 = [e0 - ne, y0, t0 - nt];
      const up = (p: V3): V3 => [p[0], y1, p[2]];
      const nx = -ut, nz = ue, uL = L / 1.75, uT = th / 1.75, vH = h / 0.85;
      lQuad(A, B, up(B), up(A), [nx, 0, nz], uL, vH);
      lQuad(C, D, up(D), up(C), [-nx, 0, -nz], uL, vH);
      lQuad(B, C, up(C), up(B), [ue, 0, ut], uT, vH);
      lQuad(D, A, up(A), up(D), [-ue, 0, -ut], uT, vH);
    };
    const tW8 = sw45T(8.75) - 1.40, tW15 = sw45T(15.20) - 1.40;
    const yCap1 = Math.max(tat(sw45T(8.75), 8.75), tat(sw45T(12.0), 12.0)) + 0.82;
    ledgeWall(tW8, 8.75, tW15, 15.20, 69.90, yCap1 - 0.07, 0.30);
    ledgeWall(27.15, 8.90, tW8, 8.90, 69.95, yCap1 - 0.07, 0.28);   // W return (west face 8.76)
    ledgeWall(26.80, 15.06, tW15, 15.06, 69.85, yCap1 - 0.07, 0.28); // E return (east face 15.20)
    const yMulch1 = yCap1 - 0.14;
    k.box(6.08, 0.90, 2.95, { p: [11.98, yMulch1 - 0.45, 28.52], c: '#3b2c20', g: 0.96 });
    // Extend mulch north behind the east half of the planter (e = 11.20..15.0, t = 24.4..27.08) to cover grass sliver
    const yMulchE = Math.max(yMulch1 - 0.004, tat(24.5, 11.4) + 0.04, tat(24.5, 14.2) + 0.04);
    k.box(3.80, 1.10, 2.68, { p: [13.10, yMulchE - 0.55, 25.74], c: '#3b2c20', g: 0.96 });
    // Low, broad accent boulder in front of the ledgestone wall at e ~ 10.6 (gb_sv_O18J_orig.png)
    {
      const bt = sw45T(10.6) - 1.08, by = tat(bt, 10.6);
      k.add(rockGeo.clone(), { p: [10.6, by + 0.085, bt], r: [0.06, 0.35, -0.08], s: [0.38, 0.15, 0.26], c: '#6e685c', g: 0.93 });
    }
    cbox(26.85, tW15 + 0.15, 8.75, 15.20, 69.9, yCap1);

    // Lower stepped ledgestone planter (e = 15.20..23.30, ~0.45 m tall) holding 7 conical arborvitae
    const segsSE: [number, number][] = [[15.20, 19.25], [19.25, 23.30]];
    const seCapY = (em: number) => Math.max(tat(sw45T(em), em) + 0.46, tat(28.65, em) + 0.16);
    for (const [ea, eb] of segsSE) {
      const em = (ea + eb) / 2, ta = sw45T(ea) - 1.40, tb = sw45T(eb) - 1.40;
      const yCap = seCapY(em);
      ledgeWall(ta, ea, tb, eb, 69.40, yCap - 0.07, 0.26);
      ledgeWall(28.65, ea, 28.65, eb, 69.50, yCap - 0.10, 0.20); // low rear curb separating east lot
      k.box(eb - ea - 0.10, 0.65, 1.42, { p: [em, yCap - 0.44, 29.40], c: '#3b2c20', g: 0.96 });
      cbox(28.55, Math.max(ta, tb) + 0.14, ea, eb, 69.4, yCap);
    }
    {
      const yEnd = seCapY(21.275);
      ledgeWall(28.55, 23.17, sw45T(23.30) - 1.40, 23.17, 69.40, yEnd - 0.07, 0.26);
    }
    if (lTex && lPos.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
      lg.setAttribute('normal', new THREE.Float32BufferAttribute(lNrm, 3));
      lg.setAttribute('uv', new THREE.Float32BufferAttribute(lUv, 2));
      lg.setIndex(lIdx); lg.computeBoundingSphere();
      const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({
        map: lTex, bumpMap: lTex, bumpScale: 0.032, roughness: 0.92,
      }));
      lm.castShadow = lm.receiveShadow = true;
      lm.matrixAutoUpdate = false; lm.updateMatrix();
      localGroup.add(lm);
    }

    // 6d. Two multi-stem Japanese maples inside the main ledgestone planter (south door & ΣΑΕ stay clear)
    for (const [de, dt, rx, rz, h] of [
      [-0.08, 0.02, 0.08, 0.22, 1.55], [0.06, -0.06, -0.14, -0.18, 1.75],
      [0.12, 0.08, 0.16, -0.28, 1.45], [-0.02, 0.05, 0.18, 0.08, 1.65],
    ]) k.cyl(0.02, 0.042, h, { p: [10.15 + de, yMulch1 + h * 0.46, 28.45 + dt], r: [rx, 0, rz], ...bark }, 6);
    for (const [de, dt, rx, rz, h] of [
      [-0.14, 0.04, 0.10, 0.28, 2.25], [0.0, -0.06, -0.12, 0.04, 2.55],
      [0.16, 0.02, 0.08, -0.30, 2.30], [0.08, 0.12, 0.22, -0.14, 2.05], [-0.08, -0.10, -0.18, 0.18, 2.15],
    ]) k.cyl(0.026, 0.062, h, { p: [12.75 + de, yMulch1 + h * 0.46, 28.20 + dt], r: [rx, 0, rz], ...bark }, 6);
    mkBush(mapleFoliageTex(), [
      // Left smaller airy ~2.4 m maple (e ~ 10.15, t ~ 28.45)
      [10.10, yMulch1 + 1.68, 28.45, 0.92, 0.72, 0.82, 68],
      [9.58, yMulch1 + 1.38, 28.55, 0.56, 0.50, 0.56, 32],
      [10.68, yMulch1 + 1.82, 28.35, 0.66, 0.56, 0.62, 34],
      [10.18, yMulch1 + 1.18, 28.68, 0.62, 0.42, 0.52, 20],
      // Right fuller, lower-branching ~3.5 m maple (e ~ 12.75, t ~ 28.20)
      [12.75, yMulch1 + 2.38, 28.20, 1.68, 1.16, 1.32, 185],
      [11.60, yMulch1 + 1.82, 28.35, 1.02, 0.88, 0.96, 84],
      [13.90, yMulch1 + 1.92, 28.28, 1.12, 0.92, 1.00, 92],
      [12.60, yMulch1 + 1.38, 28.78, 1.22, 0.70, 0.82, 76],
      [11.75, yMulch1 + 1.08, 28.62, 0.88, 0.56, 0.76, 54],
      [13.75, yMulch1 + 1.12, 28.58, 0.96, 0.60, 0.80, 58],
      [12.90, yMulch1 + 1.65, 27.35, 1.28, 0.82, 0.82, 56],
    ], 19253, { szMin: 0.52, szMax: 0.86, alpha: 0.28 });

    // 6e. Conifers & clipped ivy: SW pavilion ivy mound, 7 SE arborvitae, KD north hedge (1 shared mesh)
    const conClusters: Cluster[] = [];
    const CORE_G = { c: '#172511', g: 0.96 };
    // Tall (~3.6 m) rounded-columnar clipped ivy/evergreen mound against pavilion SW corner (e=2.05..4.10)
    const yIvy = tat(26.05, 3.08);
    k.rbox(1.00, 2.75, 1.35, 0.36, { p: [3.10, yIvy + 1.26, 26.05], ...CORE_G });
    conClusters.push(
      [3.08, yIvy + 0.55, 26.05, 1.04, 0.66, 1.24, 108],
      [3.08, yIvy + 1.35, 26.05, 1.02, 0.80, 1.22, 104],
      [3.08, yIvy + 2.22, 26.05, 0.98, 0.80, 1.18, 96],
      [3.10, yIvy + 2.98, 26.05, 0.88, 0.66, 1.04, 72],
      [3.52, yIvy + 2.38, 26.48, 0.62, 0.82, 0.68, 52],
    );
    cbox(24.85, 27.25, 2.08, 4.08, yIvy - 0.25, yIvy + 3.50);
    // 7 conical dark-green arborvitae (e = 15.20..23.30, ~2.6-2.9 m tall)
    const arbH = [2.72, 2.86, 2.65, 2.90, 2.76, 2.82, 2.60];
    for (let i = 0; i < 7; i++) {
      const ae = 15.95 + i * 1.12, at = 29.38, h = arbH[i];
      const ay = seCapY(ae < 19.25 ? 17.225 : 21.275) - 0.12;
      k.cyl(0.04, 0.29, h * 0.66, { p: [ae, ay + h * 0.33, at], ...CORE_G }, 6);
      conClusters.push(
        [ae, ay + h * 0.14, at, 0.66, h * 0.16, 0.64, 58],
        [ae, ay + h * 0.36, at, 0.60, h * 0.20, 0.58, 54],
        [ae, ay + h * 0.60, at, 0.48, h * 0.21, 0.46, 46],
        [ae, ay + h * 0.82, at, 0.26, h * 0.19, 0.26, 32],
      );
    }
    // KD north boundary tall dense arborvitae hedge (t = -31.50, e = -2.0..18.5, ~3.1-3.4 m tall)
    for (let i = 0; i < 14; i++) {
      const he = -1.45 + i * 1.49, hy = tat(-31.50, he) + 0.52, h = 3.12 + ((i * 7) % 5) * 0.07;
      k.cyl(0.14, 0.30, h * 0.66, { p: [he, hy + h * 0.33, -31.52], ...CORE_G }, 6);
      conClusters.push(
        [he, hy + h * 0.16, -31.52, 0.94, h * 0.18, 0.64, 52],
        [he, hy + h * 0.40, -31.52, 0.92, h * 0.22, 0.62, 48],
        [he, hy + h * 0.66, -31.52, 0.84, h * 0.22, 0.56, 40],
        [he, hy + h * 0.87, -31.52, 0.62, h * 0.16, 0.44, 28],
      );
    }
    cbox(-31.95, -31.05, -2.00, 18.50, tat(-31.5, 18.5) + 0.3, tat(-31.5, 0.0) + 3.85);
    mkBush(conTex, conClusters, 7717, { szMin: 0.60, szMax: 0.98, alpha: 0.30 });

    // Smaller bluish-green weeping conifer (~4.5 m tall) near NW courtyard corner (t = -14.5, e = -3.6)
    {
      const wt = -14.50, we = -3.60, wy = tat(wt, we);
      k.cyl(0.035, 0.11, 4.1, { p: [we, wy + 1.95, wt], ...bark }, 7);
      mkBush(coniferFoliageTex(true), [
        [we, wy + 1.15, wt, 1.05, 0.72, 1.05, 48],
        [we, wy + 2.00, wt, 0.90, 0.68, 0.90, 44],
        [we, wy + 2.85, wt, 0.72, 0.64, 0.72, 38],
        [we, wy + 3.60, wt, 0.50, 0.56, 0.50, 28],
        [we + 0.08, wy + 4.22, wt, 0.28, 0.38, 0.28, 16],
      ], 7749, { szMin: 0.52, szMax: 0.86 });
    }

    // 6f. West lawn shrubs (clear of chunk conifers at t=27.4/-5.3, 5.15/-4.96, -7.87/-5.59) & low rockery shrub
    const yRh = tat(8.2, -3.2);
    for (const [de, dt, rx, rz] of [[-0.08, -0.22, -0.18, 0.14], [0.06, 0.20, 0.20, -0.10], [0, 0, 0.05, 0.08]]) {
      k.cyl(0.038, 0.072, 1.25, { p: [-3.2 + de, yRh + 0.56, 8.2 + dt], r: [rx, 0, rz], ...bark }, 6);
    }
    mkBush(foliageTex(true), [
      [-3.20, yRh + 1.32, 8.20, 0.88, 0.86, 1.38, 96],
      [-3.12, yRh + 0.96, 7.25, 0.68, 0.64, 0.78, 42],
      [-3.12, yRh + 1.02, 9.15, 0.68, 0.66, 0.78, 42],
    ], 311);

    const yTr = tat(20.4, -1.1);
    for (const [de, dt, rx, rz, h] of [
      [-0.07, -0.12, -0.20, 0.16, 1.75], [0.06, 0.14, 0.22, -0.12, 1.85], [-0.02, 0.02, 0.04, 0.08, 1.95],
    ]) k.cyl(0.038, 0.08, h, { p: [-1.1 + de, yTr + h * 0.45, 20.4 + dt], r: [rx, 0, rz], ...bark }, 6);
    const y = (t: number, e: number) => tat(t, e);
    mkBush(greenTex, [
      [2.20, y(29.2, 2.2) + 0.36, 29.20, 0.76, 0.38, 0.58, 42],     // low spreading shrub by rockery
      [-0.38, y(17.65, -0.38) + 1.28, 17.65, 1.00, 1.16, 1.02, 110], // lush ~2.4 m rounded shrub south of front door
      [-0.38, y(17.65, -0.38) + 0.68, 17.65, 0.96, 0.66, 0.98, 44],
      [-1.10, yTr + 1.92, 20.40, 1.12, 0.84, 1.48, 96],             // ~2.7 m shrub/small tree, south gable
      [-1.02, yTr + 1.38, 19.50, 0.76, 0.64, 0.82, 40],
      [-1.02, yTr + 1.44, 21.30, 0.76, 0.66, 0.82, 40],
      [-3.10, y(2.0, -3.1) + 0.72, 2.00, 0.68, 0.68, 1.05, 52],     // west face of screen wall
      [-3.10, y(-3.5, -3.1) + 0.68, -3.50, 0.64, 0.64, 0.95, 48],
      [-3.10, y(-18.5, -3.1) + 0.78, -18.50, 0.72, 0.74, 1.12, 54],
      [-3.10, y(-27.5, -3.1) + 0.66, -27.50, 0.62, 0.62, 0.92, 44],
    ], 709);
  }

  const kitMesh = new THREE.Mesh(k.geo(), KM);
  kitMesh.castShadow = kitMesh.receiveShadow = true;
  kitMesh.matrixAutoUpdate = false;
  kitMesh.updateMatrix();
  localGroup.add(kitMesh);
  extra.push(localGroup);

  return { g, col, extra };
}
