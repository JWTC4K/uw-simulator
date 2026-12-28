/** Train service on the Loop. Five trains go round for ever: north through both stations, out of sight to the turnback past U District, south through both again, and round past Montlake. Where each one is comes from the clock alone (the server's when online), so everyone sees the same train at the same place and nothing has to be stored. */
import { NORTH, SOUTH, type Track } from './line';

/** One car, coupler to coupler, and what makes it up. Cars couple nose to nose, four to a train. */
export const CAR = 29.07, CARS = 4, TRAIN = CAR * CARS, HALF = TRAIN / 2;
export const TRAINS = 5, /** Seconds a train stands at a platform. */ DWELL = 34, /** Seconds after stopping before the doors part, how long they take, and how long before leaving they start to shut. */ WAIT = 1.2, SLIDE = 2.2, SHUT = 6.2, /** The chime sounds this long before the doors move. */ CHIME = 2.6;
const ACC = 1.15, BRAKE = 1.1, TOP = 24.6;
/** Speed limit along a track in metres a second: 55 mph in the open tunnel, 35 mph under the university's laboratories, slower over the crossover and beside platforms. */
export function limit(t: Track, s: number) { const [a, b] = t.halt; if (Math.abs(s - a) < 70 || Math.abs(s - b) < 70) return 15.6; if (s < a && s > a - 260) return 17.5; if (s > a + 160 && s < a + 900) return 17.9; return TOP; }

export interface Phase { s: number; v: number; /** Index in HALTS while it stands there, or -1. */ halt: number; /** Seconds since it stopped, or 0. */ since: number; /** Seconds until it leaves. */ left: number }
/** One way through the map: a table of the moment at which the middle of the train passes each metre. */
export class Run {
  private T: Float64Array; private V: Float64Array; readonly s0: number; readonly s1: number; total = 0; /** When it stops at each of HALTS, by index. */ stops: number[] = [0, 0]; private seg: { t0: number; a: number; b: number; halt: number }[] = [];
  constructor(readonly track: Track, /** 1 for northbound. */ readonly dir: 1 | -1) {
    const n = track.n; this.s0 = dir > 0 ? 0 : n; this.s1 = n - this.s0; const V = this.V = new Float64Array(n + 1), H = track.halt.map(Math.round); for (let i = 0; i <= n; i++) V[i] = limit(track, i); for (const h of H) V[h] = 0;
    const order = dir > 0 ? (i: number) => i : (i: number) => n - i; for (let k = 1; k <= n; k++) { const i = order(k), p = order(k - 1); V[i] = Math.min(V[i], Math.sqrt(V[p] ** 2 + 2 * ACC)); } for (let k = n - 1; k >= 0; k--) { const i = order(k), p = order(k + 1); V[i] = Math.min(V[i], Math.sqrt(V[p] ** 2 + 2 * BRAKE)); }
    const T = this.T = new Float64Array(n + 1); let t = 0, from = order(0), at = 0; for (let k = 1; k <= n; k++) { const i = order(k), p = order(k - 1); t += 2 / (V[i] + V[p]); T[i] = t; const h = H.indexOf(i); if (h >= 0) { this.seg.push({ t0: at, a: from, b: i, halt: h }); this.stops[h] = t; t += DWELL; at = t; from = i; /* the entry keeps the moment of leaving for the way on */ this.leave[h] = t; } } this.seg.push({ t0: at, a: from, b: order(n), halt: -1 }); this.total = t;
  }
  private leave = [0, 0];
  /** Where the middle of the train is t seconds after it came in at the edge. */
  at(t: number, o: Phase): Phase {
    o.halt = -1; o.since = o.left = 0; const n = this.track.n, d = this.dir; if (t <= 0) { const v = this.V[this.s0]; o.s = this.s0 + d * v * t; o.v = v; return o; } if (t >= this.total) { const v = this.V[this.s1]; o.s = this.s1 + d * v * (t - this.total); o.v = v; return o; }
    let g = this.seg[0]; for (const q of this.seg) if (t >= q.t0) g = q; const end = g.halt >= 0 ? this.stops[g.halt] : this.total; if (t >= end) { o.halt = g.halt; o.s = this.track.halt[g.halt]; o.v = 0; o.since = t - end; o.left = this.leave[g.halt] - t; return o; }
    let lo = 0, hi = Math.abs(g.b - g.a); const T = (k: number) => k === 0 ? g.t0 : this.T[g.a + d * k]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T(m) <= t) lo = m; else hi = m; } const v0 = this.V[g.a + d * lo], v1 = this.V[g.a + d * hi], a = (v1 * v1 - v0 * v0) / 2, u = t - T(lo); o.s = g.a + d * Math.min(hi, lo + v0 * u + a * u * u / 2); o.v = v0 + a * u;
    // the stopping mark lies between two whole metres: slide over the last ones
    const near = (h: number, w: number) => { const e = this.track.halt[h] - Math.round(this.track.halt[h]), q = Math.abs(o.s - Math.round(this.track.halt[h])); if (q < w) o.s += e * (1 - q / w); }; near(0, 40); near(1, 40); void n; return o;
  }
}
export const UP = new Run(NORTH, 1), DOWN = new Run(SOUTH, -1);
/** Seconds between two trains the same way, and how long one spends out of sight at each end. */
export const HEADWAY = Math.ceil((UP.total + DOWN.total + 2 * 95) / TRAINS), CYCLE = HEADWAY * TRAINS, AWAY = (CYCLE - UP.total - DOWN.total) / 2;

/** One train at one moment. */
export interface Train extends Phase { id: number; run: Run; dir: 1 | -1; /** Somewhere on the map. */ live: boolean; /** Doors, 0 shut to 1 open. */ open: number; chime: boolean; /** Index in HALTS of the next station, or -1 when it is on its way out. */ next: number }
export const blank = (id: number): Train => ({ id, run: UP, dir: 1, live: false, open: 0, chime: false, next: 0, s: 0, v: 0, halt: -1, since: 0, left: 0 });
const smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
/** How far the doors stand open at this moment of a stop. */
export const doors = (since: number, left: number) => Math.min(smooth((since - WAIT) / SLIDE), smooth((left - SHUT + SLIDE + 1.4) / SLIDE));
export function trainAt(id: number, clock: number, o: Train = blank(id)): Train {
  let t = ((clock + id * HEADWAY) % CYCLE + CYCLE) % CYCLE; const lead = HALF / 17 + 4; /* it comes in from well past the edge of the map */ o.id = id; o.open = 0; o.chime = false;
  if (t < UP.total + lead) { o.run = UP; o.dir = 1; UP.at(t - lead / 2, o); o.live = true; } else { t -= UP.total + AWAY; o.run = DOWN; o.dir = -1; DOWN.at(t - lead / 2, o); o.live = t >= 0 && t < DOWN.total + lead; }
  if (o.halt >= 0) { o.open = doors(o.since, o.left); o.chime = o.left < SHUT - 1.4 + CHIME && o.left > SHUT - 1.4 - SLIDE; }
  const H = o.run.track.halt; o.next = o.halt >= 0 ? o.halt : o.dir > 0 ? o.s < H[0] ? 0 : o.s < H[1] ? 1 : -1 : o.s > H[1] ? 1 : o.s > H[0] ? 0 : -1; return o;
}
/** Seconds until trains next stop at a station: [seconds, train], soonest first. 0 while one stands there. */
export function due(halt: number, dir: 1 | -1, clock: number): [number, number][] {
  const r = dir > 0 ? UP : DOWN, lead = (HALF / 17 + 4) / 2, at = (dir > 0 ? 0 : UP.total + AWAY) + r.stops[halt] + lead; const L: [number, number][] = []; for (let i = 0; i < TRAINS; i++) { const t = ((clock + i * HEADWAY) % CYCLE + CYCLE) % CYCLE; let d = at - t; if (d < -(DWELL - 4)) d += CYCLE; L.push([Math.max(0, d), i]); } return L.sort((a, b) => a[0] - b[0]);
}
