import { WIRE, SECRET } from '../src/vehicles/models';
// @ts-ignore plain JavaScript
import { SECRET as NUMBER } from '../server/move.js';
import { push, sweep, type Box } from '../src/vehicles/hit';
const car = (x: number, z: number, yaw = 0): Box => ({ x, y: 0, z, yaw, l: 2, w: .9 }), ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };
export function carsThatTouchArePushedApart() { const a = car(0, 0), b = car(.5, 3), p = push(a, b)!; ok(!!p, 'overlap missed'); ok(!push({ ...a, x: a.x + p.x * 1.001, z: a.z + p.z * 1.001 }, b), 'still overlapping after the push'); }
export function crossedCarsTouch() { ok(!!push(car(0, 0), car(0, 2.5, Math.PI / 2)), 'crossed overlap missed'); ok(!push(car(0, 0), car(0, 3.1, Math.PI / 2)), 'false hit'); }
export function bridgesDoNotCollide() { ok(!push(car(0, 0), { ...car(0, 0), y: 5 }), 'hit a car on the bridge above'); }
export function fastCarsDoNotTunnel() { const k = sweep(car(0, 0), 0, 30, [car(0, 12, Math.PI / 2)]); ok(k * 30 < 9.2 && k * 30 > 8.5, `stopped at ${k * 30}`); }
export function overlappingCarCanLeave() { ok(sweep(car(0, 0), 0, -3, [car(0, 3)]) === 1, 'stuck'); }
export function serverKnowsTheSecretCar() { ok(WIRE.indexOf(SECRET) === NUMBER, `the secret car is number ${WIRE.indexOf(SECRET)}, the server expects ${NUMBER}`); }

/** Drives a car through every junction of the real map and measures how it moves. */
import { readFileSync } from 'node:fs';
import { bends, deadEnds, stand, type Leg, type NavEdge } from '../src/vehicles/lane';
import { angDiff } from '../src/core/ctx';
export function trafficTurnsLikeCars() {
  const n = JSON.parse(readFileSync('public/data/nav.json', 'utf8')).car as { n: number[]; e: NavEdge[] }, E = n.e, adj: number[][] = Array.from({ length: n.n.length / 2 }, () => []); E.forEach((e, i) => { adj[e.a].push(i); if (e.b !== e.a) adj[e.b].push(i); });
  const dead = deadEnds(E, adj, () => true); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = (e: number, d: 1 | -1): Leg | null => { const at = d > 0 ? E[e].b : E[e].a, o = adj[at].filter(i => i !== e && (!E[i].o || E[i].a === at) && !dead.has(i * 2 + (E[i].a === at ? 1 : 0))); if (!o.length) return E[e].o ? null : [e, -d as 1 | -1]; const i = o[(rnd() * o.length) | 0]; return [i, E[i].a === at ? 1 : -1]; };
  let frames = 0, tight = 0, jumps = 0, worst = 0, slide = 0; const dt = 1 / 30;
  for (let run = 0; run < 260; run++) {
    const e = (rnd() * E.length) | 0; if (E[e].w < 6.5 || E[e].l < 20) continue; const d = (E[e].o || rnd() < .5 ? 1 : -1) as 1 | -1; if (dead.has(e * 2 + (d > 0 ? 1 : 0))) continue; const next = pick(e, d), c = { e, d, s: 10, prev: null as Leg | null, next, then: next && pick(...next) }, at = { x: 0, z: 0, yaw: 0, k: 1 }; stand(E, c, 0, 1.4, -1.35, at); let v = 5, was = { ...at };
    for (let t = 0; t < 900; t++) {
      v = Math.max(0, v + Math.max(-9 * dt, Math.min(2.4 * dt, Math.min(11.5, bends(E, c)) - v))); c.s += v * dt / at.k; if (c.s >= E[c.e].l) { if (!c.next) break; c.s -= E[c.e].l; c.prev = [c.e, c.d]; [c.e, c.d] = c.next; c.next = c.then ?? pick(c.e, c.d); c.then = c.next && pick(...c.next); }
      stand(E, c, 0, 1.4, -1.35, at); const go = Math.hypot(at.x - was.x, at.z - was.z), turn = Math.abs(angDiff(was.yaw, at.yaw)); frames++; if (go > v * dt * 1.8 + .06) jumps++; if (turn / Math.max(go, .02) > .55 && turn > .02) tight++; worst = Math.max(worst, turn / dt); const side = Math.abs((at.x - was.x) * Math.cos(at.yaw) - (at.z - was.z) * Math.sin(at.yaw)); if (side > go * .5 + .02) slide++; was = { ...at };
    }
  }
  // a few streets of the map have kinks no car could follow
  ok(frames > 20000, `only ${frames} frames driven`); const say = `${frames} frames, ${jumps} jumps, ${tight} turns on the spot, ${slide} sideways, at most ${(worst * 57.3).toFixed(0)} degrees a second`; ok(jumps < frames * .001 && tight < frames * .002 && slide < frames * .002, say); return say;
}
import { chance, DRIVERS, read, REASONS } from '../src/game/borrow.data';
export function driversTrustHigherLevels() {
  for (const d of DRIVERS) { for (const r of REASONS) for (let l = 2; l <= 20; l++) ok(chance(d, r, l) >= chance(d, r, l - 1), 'a level made it harder'); for (const id of [...d.likes, ...d.hates]) ok(REASONS.some(r => r.id === id), `${d.n}: no reason ${id}`); }
  const avg = (l: number) => { let s = 0; for (const d of DRIVERS) for (const r of REASONS) s += chance(d, r, l); return s / DRIVERS.length / REASONS.length; }; ok(avg(1) < .4 && avg(20) > .8, `level 1 ${avg(1).toFixed(2)}, level 20 ${avg(20).toFixed(2)}`);
  ok(read('Please, my cat is at the vet and I will bring it back').k > read('give me the car').k + .5, 'being rude pays'); ok(read('my final is in ten minutes').id === 'exam', 'own words not understood'); return `${avg(1).toFixed(2)} at level 1, ${avg(20).toFixed(2)} at level 20`;
}
