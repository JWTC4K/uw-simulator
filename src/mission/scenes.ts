/** The scenes of Bring Back Husk. Each one is a function of the shared clock, so everybody on the campus sees the same moment. */
import * as THREE from 'three';
import { G, clamp, lerp } from '../core/ctx';
import type { Person } from '../npc/chars';
import { lean } from '../npc/pose';
import { CORE } from '../npc/suit';
import { armPose, endPose } from '../vehicles/ride';
import { C, CALM, FIELD, LEN, RALLY, TOP } from '../../server/wsu.js';
import { ease, part } from './kit';
import { airPose, faceTo, kneel, sole } from './suitpose';
import type { Wsu } from './wsu';

const V = THREE.Vector3, UP = new V(0, 1, 0);
export const ABDUCT = LEN.abduct / 1000, BRIEF = LEN.brief / 1000, DROP = LEN.drop / 1000, LAND = LEN.land / 1000;
/** The buses leave campus at this second of the briefing, and are over Pullman from then on. */
export const GONE = 9;
/** How hard it rains in the storm. */
export const POUR = .85;
/** The way the formation flies. */
const DIR = new V(.94, 0, .34).normalize(), SIDE = new V(DIR.z, 0, -DIR.x), SPEED = 62;
export const YAW = Math.atan2(DIR.x, DIR.z);
/** Where everyone sits in the formation: to the side, up, ahead. */
const BUSES = [[0, 0, 0], [-17, -2, -13], [17, -2, -13], [-34, 1, -27], [34, 1, -27]], HAWKS = [[-27, 5, 8], [28, 6, 5], [-47, 8, -16], [47, 8, -16]], JETS = [[-13, 10, 24], [13, 10, 24], [-62, 13, 4], [62, 13, 4], [0, 17, -46]];
const form = (t: number) => new V(FIELD[0], TOP + 10, FIELD[2]).addScaledVector(DIR, (t - BRIEF) * SPEED);
const off = (o: V3ish, a: number[]) => o.clone().addScaledVector(SIDE, a[0]).addScaledVector(UP, a[1]).addScaledVector(DIR, a[2]);
type V3ish = THREE.Vector3;
/** Places around the middle for the i-th person to stand, fall or land. */
export const ring = (i: number, r: number) => { const a = i * 2.399 + .6; return i ? new V(Math.cos(a) * (r + i * .35), 0, Math.sin(a) * (r + i * .35)) : new V(); };
const stand = (p: Person, at: THREE.Vector3, yaw: number, clip = 'Idle_Loop', rate = 1) => { p.root.rotation.set(0, yaw, 0); p.root.position.copy(at); p.play(clip, .2, rate); };
/** The point of a path that is walked between two seconds. */
const walk = (a: THREE.Vector3, b: THREE.Vector3, t: number, t0: number, t1: number) => a.clone().lerp(b, part(t, t0, t1));

/** At the painted wall: Husk, the ships, the beam, and one student with two words to say. */
export function abduct(w: Wsu, t: number, dt: number) {
  const st = w.st, A = w.wall, F = w.out, S = new V(F.z, 0, -F.x), yaw = Math.atan2(F.x, F.z), T = G.world.T, rel = (f: number, s: number, u: number) => A.clone().addScaledVector(F, f).addScaledVector(S, s).setY(A.y + u), gnd = (f: number, s: number) => { const v = rel(f, s, 0); v.y = Math.max(T.at(v.x, v.z), A.y - 3); return v; };
  G.world.sky.storm = .84 * ease(part(t, 9, 14)); w.rush = .5 * part(t, 10, 13);
  const spot = (i: number) => gnd(2.5 + Math.floor(i / 4) * 1.15, i ? Math.ceil((i % 4 || 4) / 2) * 1.1 * (i % 2 ? 1 : -1) : 0), hx = 1.15, up = ease(part(t, 21, 27)) * 15 + (t > 31.2 ? 260 * part(t, 31.2, 33.2) ** 2 : 0), dog = rel(4.2, hx, 0); dog.y = gnd(4.2, hx).y;
  // the team
  w.team(i => p => {
    const at = spot(i), out = t > 10 + i * .12; let y = yaw + Math.PI; if (out) y = yaw + Math.PI * (1 - ease(part(t, 10 + i * .12, 10.7 + i * .12))); const reach = t > 21.2 && t < 27; stand(p, at, y, t > 31.2 && t < 32 ? 'Hit_Chest' : 'Idle_Loop'); if (t < 10.4) { endPose(p); return; }
    return () => armPose(p, B => { lean(p, 'neck_01', t < 33 ? -.24 : -.1); lean(p, 'Head', t < 33 ? -.3 : -.12); if (reach) { const k = ease(part(t, 21.2, 22)) * (1 - ease(part(t, 26, 27))), d = dog.clone().setY(dog.y + 1.2 + up); for (const s of ['l', 'r']) { const a = B['upperarm_' + s], q = a.getWorldPosition(new V()); w.reach(p, s as 'l', q.clone().lerp(d, 1).sub(q).normalize().multiplyScalar(.5).add(q), k); } } });
  });
  // Husk trots up behind them and cannot make sense of it
  const H = w.dog; if (H) {
    const come = part(t, 3.1, 6.1), a = gnd(15, 4.5), p = a.clone().lerp(dog, ease(come) * .25 + come * .75); H.root.visible = t > 2.8; H.root.position.copy(p).setY(p.y + up + (up > .1 ? Math.sin(t * 2) * .08 : 0)); const face = come < 1 ? Math.atan2(dog.x - a.x, dog.z - a.z) : yaw + Math.PI + (t > 10.3 ? Math.PI * .9 * ease(part(t, 10.3, 11)) : 0);
    H.root.rotation.order = 'YXZ'; H.root.rotation.set(up > .1 ? Math.sin(t * 1.3) * .35 : 0, face + up * .16, up > .1 ? Math.sin(t * .9) * .3 : 0); H.speed = come > 0 && come < 1 ? 3.6 : up > .1 ? 2.4 : 0; H.wag = t < 6 ? .7 : .1; H.jaw = t < 6 || up > .1 ? .5 : 0; H.lookAt = t > 6 && t < 10 ? rel(0, 0, 1.7) : t >= 10.6 && t < 21 ? rel(26, 4, 30) : null; H.update(dt);
    if (t > 6.5 && t < 9.4) { const k = ease(part(t, 6.6, 7)) * (1 - ease(part(t, 7.8, 8.1))) - ease(part(t, 7.9, 8.3)) * (1 - ease(part(t, 9.1, 9.4))); w.tilt(k * .42); }
  }
  // the ships come down through the clouds
  w.ships.begin(); const N = 10; for (let j = 0; j < N; j++) {
    const t0 = 11 + j * .48, k = 1 - (1 - part(t, t0, t0 + 2.6)) ** 3; if (k <= 0) continue; const sp = j === 0 ? rel(4.2, hx, 18) : rel(17 + (j * 37 % 47), ((j * 53 % 83) - 41), j < 6 ? 15 + (j * 29 % 8) : 23 + (j * 29 % 17)); let y = sp.y + 320 * (1 - k) + Math.sin(t * 1.3 + j) * .5, x = sp.x, z = sp.z, q = t * .12 + j, tilt = .06 * Math.sin(t + j), empty = false, open = 0, s = 1;
    if (j === 1) { const g = ease(part(t, 25.2, 27.2)) * (1 - part(t, 31, 31.4)), c = w.cock; x = lerp(x, c.x, g); y = lerp(y, c.y, g); z = lerp(z, c.z, g); if (g > .4) { empty = t > 26.2; open = ease(part(t, 26.6, 27.6)) * (1 - ease(part(t, 30.4, 31))); q = yaw + Math.PI; tilt = 0; } }
    if (t > 31.2) { const u = part(t, 31.2 + j * .05, 33.4 + j * .05); y += 420 * u * u; x += F.x * 900 * u ** 3; z += F.z * 900 * u ** 3; tilt = -.5 * u; s = 1; }
    const P = new V(x, y, z); w.ships.put({ p: P, yaw: q, tilt, s, spin: j === 1 && t > 25.5 ? 0 : t * .25 * (j % 2 ? 1 : -1), empty, open }); st.at(t0 + .9, t, () => { if (j % 3 === 0) G.snd.hero('whoosh'); });
    const e = j === 0 ? part(t, 20.4, 20.9) * (1 - part(t, 31, 31.3)) : j === 1 ? part(t, 15.4, 15.8) * (1 - part(t, 24.4, 24.9)) : part(t, 15.2 + j * .2, 15.7 + j * .2) * (1 - part(t, 30.5, 31)); if (e > 0) { const g = T.at(P.x, P.z); w.ships.beam(P.clone().setY(P.y - 1.4), P.y - 1.4 - g, j ? 4.4 : 2.6, e); w.fire.add({ x: P.x, y: g + .5, z: P.z, s: j ? 9 : 6, e: j ? 9 : 6, T: .05, c: [1.5, .3, .25], a: .3 * e }); if (j === 0) w.light(new V(P.x, g + 6, P.z), '#ff6a55', 60 * e); if (Math.random() < dt * 14) w.fire.add({ x: P.x + (Math.random() - .5) * 6, y: g + Math.random() * 3, z: P.z + (Math.random() - .5) * 6, vy: 4 + Math.random() * 5, s: .12, e: .02, T: 1.4, c: [3, .8, .6] }); }
    // a student under every other ship
    if (j >= 1 && j <= 5) { const g = gnd(0, 0); g.set(sp.x, T.at(sp.x, sp.z), sp.z); const lift = part(t, 16.3 + j * .25, 21 + j * .4), from = g.clone().addScaledVector(F, -9).addScaledVector(S, j % 2 ? 6 : -6); from.y = T.at(from.x, from.z); w.extra(j - 1, p => { const run = part(t, 13.6, 15.9 + j * .2), at = from.clone().lerp(g, run); if (lift >= 1 || t < 12) { p.root.visible = false; return; } at.y = T.at(at.x, at.z) + lift * (P.y - 2 - g.y); stand(p, at, lift > 0 ? t * .9 + j : faceTo(from, g), lift > 0 ? 'Swim_Idle_Loop' : run > 0 ? 'Sprint_Loop' : 'Idle_Loop', lift > 0 ? 2.2 : 1); if (lift > 0) { p.root.rotation.order = 'YXZ'; p.root.rotation.x = Math.sin(t * 1.7 + j) * .5; } }); }
  } w.ships.end();
  // the one who says it
  w.extra(6, p => { if (t < 26.2 || t > 31.1) { p.root.visible = false; return; } const c = w.cock; w.light(c.clone().addScaledVector(F, -3.2).addScaledVector(S, 1.1).setY(c.y + 3.6), '#ffd9c8', 26 * part(t, 26.6, 27.6)); const d = ease(part(t, 26.3, 27.6)) * (1 - ease(part(t, 30.2, 30.8))), at = c.clone().addScaledVector(F, -.55 - .15 * d); at.y += .62 + .55 * d; stand(p, at, yaw + Math.PI); return () => armPose(p, B => { lean(p, 'spine_01', .1 * d); const r = B.upperarm_r.getWorldPosition(new V()), wave = part(t, 29.2, 29.6) * (1 - part(t, 30.1, 30.4)); if (wave > 0) w.reach(p, 'r', r.clone().addScaledVector(F, -.2).addScaledVector(S, .28).setY(r.y + .36), wave); }); });
  st.at(3.3, t, () => G.snd.dog('pant')); st.at(6.8, t, () => G.snd.dog('whine', .8)); st.at(8, t, () => G.snd.dog('sniff')); st.at(9.2, t, () => { G.snd.rock('erupt', .5); st.shake = .5; }); st.at(10.8, t, () => G.snd.dog('bark')); st.at(11.4, t, () => G.snd.dog('bark')); st.at(11.8, t, () => { G.snd.hero('fall'); st.shake = .9; w.storm.strike(rel(120, 40, 260), rel(110, 30, 20), 1); }); st.at(15.3, t, () => G.snd.suit('beam')); st.at(17.5, t, () => G.snd.ball('ooh', .8)); st.at(20.5, t, () => G.snd.suit('beam')); st.at(21.6, t, () => G.snd.dog('howl')); st.at(24.2, t, () => G.snd.dog('whine')); st.at(26.7, t, () => G.snd.hero('creak')); st.at(31.2, t, () => { G.snd.hero('launch'); st.shake = 1.2; }); st.at(31.7, t, () => G.snd.hero('whoosh'));
  // the camera
  const me = spot(0); if (t < 3.1) { const k = ease(t / 3.1); st.shot(rel(5.4 - k * 1.3, -1.6 + k * .3, 1.75), rel(0, .1, 1.75), 46); }
  else if (t < 6.4) st.shot(rel(.75, -1.5, 1.45), rel(6, .8, lerp(1.3, 1, part(t, 3, 6))), 50); else if (t < 9.3) st.shot(rel(1.9, .2, .62), dog.clone().setY(dog.y + .62), 33); else if (t < 11.2) st.shot(rel(4.9, -2, .5), me.clone().setY(me.y + 1.55), 40);
  else if (t < 15.4) { const k = ease(part(t, 11.2, 15.4)); st.shot(rel(.9, -1.9, 1.05), rel(26, 3, lerp(34, 22, k)), lerp(58, 66, k)); } else if (t < 20.4) { const k = part(t, 15.4, 20.4); st.shot(rel(13.5 - k * 2, -2.5 + k * 2, 1.1), rel(24, 4.6, lerp(3.4, 8.6, ease(k))), 60); }
  else if (t < 24) st.shot(rel(7.4, -2.3, .7), dog.clone().setY(dog.y + .8 + up * .86), 48); else if (t < 26.2) st.shot(rel(5.6, 2, 2.6 + up), me.clone().setY(me.y + 1.4).lerp(dog.clone().setY(dog.y + up), .3), 54);
  else if (t < 31.2) { const c = w.cock, k = ease(part(t, 27.6, 30)); st.shot(c.clone().addScaledVector(F, -4.6 + k * 1.1).addScaledVector(S, -1.2 + k * .5).setY(c.y + 2.75), c.clone().addScaledVector(F, -.5).setY(c.y + lerp(2.5, 2.72, k)), lerp(42, 30, k)); } else if (t < 33.7) st.shot(rel(1, -2.2, 1), rel(22 + 60 * part(t, 31.2, 33.4), 2, 16 + 46 * part(t, 31.2, 33.4)), 62); else { const k = part(t, 33.7, ABDUCT); st.shot(rel(6.8 + k * .8, -.6, .9), rel(0, .1, 1.75), 40); }
  st.lines(t, [[6.9, 8.6, 'Husk', 'Arf?'], [28.2, 30.6, 'WSU student', 'Go Cougs.']]); w.title(t > 34.1 && t < 36.8 ? 'Bring Back Husk' : ''); w.veil(Math.max(1 - part(t, 0, .5), part(t, 36.6, ABDUCT)));
}

/** The buses pick everyone up, fly them over the storm, and one of them explains the plan while the suits go on. */
export function brief(w: Wsu, t: number, dt: number) {
  const st = w.st; w.ships.begin(); w.ships.end(); if (w.dog) w.dog.root.visible = false; if (t < GONE) return pickup(w, t); w.fly(); G.world.sky.storm = 1; w.rush = t < 16 || t > 30 ? .8 : .25; const o = form(t), sway = Math.sin(t * .9) * .035; G.world.sky.pour = t > 15.6 && t < 30.2 ? 0 : POUR; formation(w, o, t, sway, t > 15.6 && t < 30.2);
  const B = w.fleet.buses[0]; if (!B) { st.tick(t); return; } const g = B.g, at = (x: number, y: number, z: number) => g.localToWorld(new V(x, y, z)), fl = .36, inside = t > 15.6 && t < 30.2, suited = t > 24.6; if (inside) w.light(at(.1, 2.85, t < 24.6 ? 2.4 : 2.9), '#fff0d8', t < 24.6 ? 5 : 8); B.doors(ease(part(t, 29.8, 31)));
  CORE.emissiveIntensity = suited ? 5 * ease(part(t, 25.2, 26)) * (t < 26.2 ? .6 + .4 * Math.abs(Math.sin(t * 22)) : 1) : 5;
  // the team stands in the aisle, then goes to the doors
  const door = (i: number) => new V(-.62 + (i > 1 ? .5 : 0), fl, (i % 2 ? 4.65 : 0) - (i > 1 ? Math.floor(i / 2) * .6 * (i % 2 ? 1 : 1) : 0)), aisle = (i: number) => new V(i % 2 ? .14 : -.14, fl, 1.55 - i * .74), jump = (i: number) => 32.1 + i * .16;
  w.team(i => p => {
    p.suit(suited); if (!inside && t < 30) { p.root.visible = false; return; } const k = ease(part(t, 28.4, 30)), q = aisle(i).lerp(door(i), k), j = part(t, jump(i), jump(i) + 1.6), v = at(q.x - j * 2.6, q.y, q.z); v.y -= 8 * j * j; stand(p, v, YAW + lerp(0, -Math.PI / 2, ease(part(t, 28.8, 29.8))), k > 0 && k < 1 ? 'Walk_Loop' : 'Idle_Loop');
    if (j > 0) { p.root.rotation.order = 'YXZ'; p.root.rotation.x = j * 1.1; return () => airPose(p, { go: 0, fall: j, t }); } if (t > 24.6 && t < 26.7 && i === w.slot) return () => armPose(p, () => w.reach(p, 'r', at(q.x - .3, fl + 1.42, q.z + .52), ease(part(t, 24.6, 25.3)))); endPose(p); return;
  });
  // the one with the plan, and the rest of the crew in their seats
  w.extra(0, p => { if (!inside || t > 28.4) { p.root.visible = false; return; } p.suit(suited); stand(p, at(.36, fl, 3.5), YAW + Math.PI - .25, 'Idle_Talking_Loop'); return () => armPose(p, B => { const s = B.upperarm_r.getWorldPosition(new V()), k = ease(part(t, 16.8, 17.4)) * (1 - ease(part(t, 23.8, 24.4))); w.reach(p, 'r', s.lerp(at(-.12, fl + 1.35 + Math.sin(t * 1.4) * .1, 3.15), .72), k); }); });
  for (let j = 1; j < 6; j++) w.extra(j, p => { if (!inside) { p.root.visible = false; return; } p.suit(suited); const s = [[.57, 2.1], [-.57, 1.3], [1, 1.3], [-1, -1.35], [.57, -.3]][j - 1]; stand(p, at(s[0], fl, s[1]), YAW, 'Sitting_Idle_Loop'); });
  w.extra(6, p => { p.root.visible = false; }); w.holo(inside && t < 22 ? g : null, ease(part(t, 16, 16.8)), t);
  st.at(GONE + .1, t, () => { G.snd.hero('whoosh'); G.snd.roy('wind'); }); st.at(12.6, t, () => { w.storm.strike(o.clone().addScaledVector(DIR, 420).addScaledVector(SIDE, -160).setY(1500), o.clone().addScaledVector(DIR, 380).addScaledVector(SIDE, -90).setY(1010)); }); st.at(13.8, t, () => G.snd.hero('whoosh')); st.at(25, t, () => G.snd.suit('charge')); st.at(26.8, t, () => { G.snd.hero('creak'); st.shake = .25; }); st.at(27.6, t, () => G.snd.suit('charge')); st.at(30, t, () => { G.snd.hero('creak'); G.snd.roy('wind'); st.shake = .4; }); st.at(32.1, t, () => G.snd.hero('fall'));
  if (t < 12.9) { const k = ease(part(t, GONE, 12.9)); st.shot(off(o, [lerp(-40, -15, k), lerp(16, 5, k), lerp(52, 33, k)]), off(o, [lerp(-4, 0, k), 1, lerp(0, -6, k)]), lerp(54, 46, k)); } else if (t < 15.6) { const k = part(t, 12.9, 15.6); st.shot(off(o, [23 - k * 5, 9.5, -42 + k * 10]), off(o, [0, 1, 26]), 52); }
  else if (t < 19.4) { const k = ease(part(t, 15.6, 19.4)); st.shot(at(-.1, 2.15, -1.3 + k * .9), at(.05, 1.72, 3.2), 56); } else if (t < 22) st.shot(at(.02, 1.95, 1.95 + (t - 19.4) * .06), at(.02, 1.86, 3.4), 50); else if (t < 24.6) st.shot(at(-.28, 2.02, 4.1), at(0, 1.6, .9), 50);
  else if (t < 26.7) { const q = aisle(w.slot); st.shot(at(q.x - .3, fl + 1.95, q.z + 1.75), at(q.x - .1, fl + 1.55, q.z), 44); } else if (t < 28.4) { const q = aisle(w.slot), k = ease(part(t, 26.7, 28.2)); st.shot(at(q.x + .3, fl + lerp(1.2, 2.02, k), q.z + 1.6), at(q.x, fl + lerp(1.2, 1.92, k), q.z), 36); } else if (t < 30.2) st.shot(at(.85, 2.1, -1.9), at(-.8, 1.35, 1.8), 62);
  else { const k = ease(part(t, 30.2, 32.2)); st.shot(at(-8.4 + k * 1.6, 2.6 - k * .4, 5.6 - k * 1.4), at(-1.1, 1.5 - 5 * part(t, 32.1, BRIEF) ** 1.5, 1.2), 46); }
  st.lines(t, [[16.6, 19.2, 'Captain', 'Husk is somewhere on their campus. We find him.'], [19.5, 21.9, 'Captain', 'Get hit and you drop him. So somebody catch him.'], [22.2, 24.4, 'Captain', 'Then straight back up to the buses. All of us.'], [30.4, 32, 'Captain', 'Dawgs. Drop.']]); w.place(t > 10.6 && t < 15.2 ? part(t, 10.6, 11.6) * (1 - part(t, 14.6, 15.2)) : 0); w.veil(Math.max(0, 1 - part(t, GONE, GONE + .7)));
}
function pickup(w: Wsu, t: number) {
  const st = w.st, A = w.wall, F = w.out, S = new V(F.z, 0, -F.x), phi = Math.atan2(F.x, F.z), T = G.world.T, rel = (f: number, s: number, u: number) => A.clone().addScaledVector(F, f).addScaledVector(S, s).setY(A.y + u); G.world.sky.storm = .84; w.rush = .5; const yaw = phi - Math.PI / 2, up = 70 * part(t, 7.9, 9.2) ** 2;
  w.fleet.begin(); const B = [[13, 0, .2], [21, 17, 1], [23, -17, 1.5]].map(([f, s, t0], j) => { const p = rel(f, s, 0), k = 1 - (1 - part(t, t0, t0 + 3.2)) ** 2.4; p.y = T.at(p.x, p.z) + .55 + 75 * (1 - k) + (t > 7.9 ? up : 0) + Math.sin(t * 2 + j) * .06; return w.fleet.bus({ p, yaw, roll: 0, pitch: -.12 * (1 - k) }, .5 + .7 * (1 - k) + (t > 7.8 ? .6 : 0), true); });
  for (const s of [-1, 1]) { const p = rel(26, s * 30 + Math.sin(t) * 2, 24 + 6 * (1 - part(t, 0, 3))); w.fleet.hawk({ p, yaw: phi + Math.PI + s * .5, pitch: .06, roll: Math.sin(t * .8) * .06 }); const j = part(t, 2.3 + s * .12, 4.9 + s * .12); if (j > 0 && j < 1) w.fleet.jet({ p: rel(40 - s * 8, 420 - 900 * j, 44 + s * 5), yaw: Math.atan2(-S.x, -S.z), roll: .25 }, 1.4); } w.fleet.end();
  for (const b of B) b?.doors(ease(part(t, 3.5, 4.3)) * (1 - ease(part(t, 7.6, 8)))); const b = B[0], door = b ? b.g.localToWorld(new V(-1.2, .36, 0)) : rel(12, 0, 0), path = (i: number, from: THREE.Vector3, p: Person, t0: number) => { const k = part(t, t0, t0 + 2.1); if (k >= 1) { p.root.visible = false; return; } const v = walk(from, door, t, t0, t0 + 2.1); v.y = k > .9 ? lerp(T.at(v.x, v.z), door.y, (k - .9) * 10) : T.at(v.x, v.z); stand(p, v, k > 0 ? faceTo(from, door) : phi + (i % 3 - 1) * .2, k > 0 ? 'Sprint_Loop' : 'Idle_Loop'); };
  w.team(i => p => { p.suit(false); endPose(p); path(i, rel(2.5 + Math.floor(i / 4) * 1.15, i ? Math.ceil((i % 4 || 4) / 2) * 1.1 * (i % 2 ? 1 : -1) : 0, 0), p, 5.3 + i * .18); });
  w.extra(0, p => { if (!b) return; w.light(b.g.localToWorld(new V(-2.6, 2.5, -.8)), '#fff1dc', 9 * part(t, 3.6, 4.2)); stand(p, b.g.localToWorld(new V(lerp(-.92, .35, ease(part(t, 6, 6.5))), .36, lerp(0, 1.2, ease(part(t, 6, 6.5))))), yaw - Math.PI / 2, 'Idle_Talking_Loop'); return () => armPose(p, B => { const s = B.upperarm_l.getWorldPosition(new V()); w.reach(p, 'l', s.clone().addScaledVector(F, -.2).addScaledVector(S, -.3).setY(s.y + .2 + Math.sin(t * 9) * .07), ease(part(t, 4.4, 4.8)) * (1 - part(t, 6.6, 7))); }); }); for (let j = 1; j < 6; j++) w.extra(j, p => path(j, rel(6 + j, (j % 2 ? 1 : -1) * (8 + j), 0), p, 4.9 + j * .22)); w.extra(6, p => { p.root.visible = false; });
  if (t < 3.6) for (let i = 0; i < 3; i++) { const p = B[0]?.g.position; if (p && Math.random() < .5 && p.y - T.at(p.x, p.z) < 14) { const a = Math.random() * 6.28; w.smoke.add({ x: p.x + Math.cos(a) * 3, y: T.at(p.x, p.z) + .3, z: p.z + Math.sin(a) * 3, vx: Math.cos(a) * 7, vy: .8, vz: Math.sin(a) * 7, s: 1.2, e: 5, T: 1.3, c: [.5, .48, .45], a: .28, drag: 1.6 }); } }
  st.at(.2, t, () => G.snd.hero('fall')); st.at(2.6, t, () => { G.snd.hero('whoosh'); G.snd.rock('meteor', .6); st.shake = .6; }); st.at(3.3, t, () => { G.snd.foot('land', 1.2); st.shake = .5; }); st.at(3.6, t, () => G.snd.hero('creak')); st.at(4.2, t, () => G.snd.horn()); st.at(7.9, t, () => { G.snd.hero('launch'); st.shake = .7; });
  if (t < 3.7) st.shot(rel(1.2, -5.5, 1.35), (B[0]?.g.position.clone() ?? rel(13, 0, 4)).add(new V(0, 2 + 3 * (1 - part(t, 0, 3)), 0)), 60); else if (t < 6.1) st.shot(b ? b.g.localToWorld(new V(-4.4, 1.5, 1.9 - .2 * (t - 3.7))) : rel(6, 1, 2), b ? b.g.localToWorld(new V(-.9, 1.75, .1)) : rel(12, 4, 2), 40); else if (t < 7.9) st.shot(rel(5, 8.5, 1.4), rel(10, 0, 1.6), 54); else st.shot(rel(2, -7, 1.1), (b?.g.position.clone() ?? rel(13, 0, 4)).add(new V(0, 2, 0)), 58);
  st.lines(t, [[4.3, 6.4, 'Captain', 'They took Husk. Get on.']]); w.veil(Math.max(1 - part(t, 0, .4), part(t, 8.4, GONE))); st.tick(t);
}
function formation(w: Wsu, o: THREE.Vector3, t: number, sway: number, inside: boolean) {
  const b = (i: number, k: number) => Math.sin(t * (.7 + i * .13) + i * 2.1) * k; w.fleet.begin(); BUSES.forEach((a, i) => { const p = off(o, a); p.y += b(i, i ? .7 : .12); w.fleet.bus({ p, yaw: YAW, pitch: -.02 + (i ? b(i + 3, .02) : sway * .3), roll: i ? b(i, .05) : sway }, 1, i === 0 && (inside || t > 29)); }); HAWKS.forEach((a, i) => { const p = off(o, a); p.y += b(i + 5, 1.1); w.fleet.hawk({ p, yaw: YAW, pitch: .14, roll: b(i + 2, .07) }); }); JETS.forEach((a, i) => { const p = off(o, a); p.y += b(i + 9, .9); w.fleet.jet({ p, yaw: YAW, pitch: -.04, roll: b(i, .09) }, 1.2); }); w.fleet.end();
}

/** What flies down next to the team. y: how high the team is. */
export function escort(w: Wsu, y: number, t: number, go: number, close = 0) {
  const c = new V(FIELD[0], 0, FIELD[2]), n = 1 - close * .42, p = (a: number[], lo: number) => off(c, [a[0] * n, 0, a[2] * n]).setY(Math.max(y + a[1], lo)), b = (i: number, k: number) => Math.sin(t * (.8 + i * .17) + i * 1.7) * k, far = part(y, 900, 420); w.fleet.begin();
  for (let i = 0; i < 3; i++) { const v = p([BUSES[i][0] * 1.3, 15 + i * 3, BUSES[i][2] - 8], RALLY[1] + i * 6); v.y += b(i, .8); w.fleet.bus({ p: v, yaw: YAW, pitch: .2 * (1 - far) * go, roll: b(i, .06) }, 1.1, false); }
  for (let i = 0; i < 4; i++) { const v = p([HAWKS[i][0], 4 - i * 3, HAWKS[i][2]], 380 + i * 22); v.y += b(i + 4, 2); if (far > 0) orbit(v, c, t, i, 130 + i * 24, far); w.fleet.hawk({ p: v, yaw: far > .5 ? w.yawOf('h' + i, v) : YAW, pitch: .3 * go * (1 - far) + .08, roll: b(i, .1) }); }
  for (let i = 0; i < 5; i++) { const v = p([JETS[i][0] * 1.5, -4 + i * 5, JETS[i][2] * 1.4], 470 + i * 25); v.y += b(i + 8, 3); if (far > 0) orbit(v, c, t * 2.2, i + 4, 420 + i * 60, far); w.fleet.jet({ p: v, yaw: far > .5 ? w.yawOf('j' + i, v) : YAW, pitch: .55 * go * (1 - far), roll: far > .5 ? -.5 : b(i, .14) }, 1.3); } w.fleet.end();
}
const orbit = (v: THREE.Vector3, c: THREE.Vector3, t: number, i: number, r: number, k: number) => { const a = i * 1.7 + t * .17; v.x = lerp(v.x, c.x + Math.cos(a) * r, k); v.z = lerp(v.z, c.z + Math.sin(a) * r, k); };

/** The first seconds of the fall, before the ships arrive. Returns false once the player has the controls. */
export function fallCam(w: Wsu, t: number) {
  const st = w.st, me = G.player.p, y = me.y, rel = (s: number, u: number, f: number) => me.clone().addScaledVector(SIDE, s).addScaledVector(DIR, f).setY(y + u); if (t > CALM) { st.close(); return false; } st.open(t);
  st.at(.1, t, () => { G.snd.hero('fall'); G.snd.roy('wind'); }); st.at(4.1, t, () => w.storm.strike(rel(-420, 190, -120), rel(-380, -330, -60), 1.2)); st.at(7.6, t, () => w.storm.strike(rel(-160, 220, -520), rel(-90, -330, -470), 1.4)); for (const a of [3.5, 6.5, 11]) st.at(a, t, () => { G.snd.hero('whoosh'); st.shake = .4; });
  if (t < 3.5) { const k = t / 3.5; st.shot(rel(1.5, -4.6 - k * .8, 3.4 + k), rel(-.4, 2.4 + k * 1.6, -.6), 60); } // from below: the bus they jumped from, shrinking
  else if (t < 6.5) { const k = part(t, 3.5, 6.5); st.shot(rel(7.4 - k * 1.2, 1.1, 3.4 - k * 2.4), rel(-1.6, 1.5, -.6), 46); } // along the line of suits
  else if (t < 9.4) { const k = ease(part(t, 6.5, 9.4)); st.shot(rel(lerp(13, -5, k), lerp(3, 7, k), lerp(34, 29, k)), rel(0, 6, -8), 58); } // the whole formation, from the front
  else if (t < 11) { const k = part(t, 9.4, 11); w.light(rel(-1.3, 1.9, 2.4), '#dfe8ff', 13); st.shot(rel(.9 - k * .35, .6, 3.7 - k * .5), rel(.1, 1.15, 0), 42); } // the hero's face
  else { const k = ease(part(t, 11, CALM)); st.shot(rel(-2.2, lerp(3.2, 6, k), lerp(-5.6, -3, k)), rel(lerp(0, -.6, k), lerp(.6, -1.4, k), lerp(.8, .5, k)), lerp(56, G.set.fov, k)); }
  st.lines(t, [[10.6, 12.8, 'Captain', 'Ships coming up. Light them up.']]); st.tick(t); return true;
}

/** Everyone hits the fifty yard line. */
export function land(w: Wsu, t: number, dt: number) {
  const st = w.st, c = new V(...FIELD), gy = G.world.T.at(c.x, c.z); st.open(t); w.ships.begin(); w.ships.end(); G.world.sky.storm = 1; w.rush = .7 * (1 - part(t, 1, 1.6)) + .2; c.y = gy; const hit = (i: number) => 1.25 + (i ? .12 + (i * .37 % .5) : 0), put = (p: Person, i: number) => { p.suit(true); const h = hit(i), v = c.clone().add(ring(i, 3.4)), k = part(t, h - 1.25, h); v.y = G.world.T.at(v.x, v.z) + 130 * (1 - k); p.root.rotation.order = 'YXZ'; stand(p, v, YAW + (i ? (i % 2 ? .5 : -.5) : 0)); if (k < 1) return () => { airPose(p, { go: .1, fall: 1 - part(k, .7, 1), t }); for (const s of ['l', 'r'] as const) { const d = new V(), a = sole(p, s, new V(), d); w.fl.put(a, UP, 9, .55, 1.2, 2.1, 5.5); w.fire.add({ x: a.x, y: a.y, z: a.z, s: 2.2, e: .6, T: .16, c: [1.2, 1.9, 4.6], a: .7 }); } }; const u = t - h; return () => kneel(p, u < .08 ? u / .08 : 1 - ease(part(u, 2.7, 3.8))); };
  w.team(i => p => put(p, i)); const n = w.s?.team.length ?? 1; for (let j = 0; j < 4; j++) w.extra(j, p => put(p, n + j)); for (let j = 4; j < 7; j++) w.extra(j, p => { p.root.visible = false; }); escort(w, 150 * (1 - part(t, 0, 3)) + FIELD[1], w.clock, 0); if (w.dog) w.dog.root.visible = false;
  for (let i = 0; i < n + 4; i++) st.at(hit(i), t, () => { const v = c.clone().add(ring(i, 3.4)); w.impact(v, i ? .55 : 1); if (!i) { G.snd.hero('boom'); G.snd.rock('break', .8); st.shake = 2; } else if (i < 4) G.snd.foot('land', 1.2); }); st.at(2.5, t, () => w.storm.strike(c.clone().addScaledVector(DIR, -520).setY(700), c.clone().addScaledVector(DIR, -430).setY(130), 1.2)); void dt;
  const rel = (s: number, u: number, f: number) => c.clone().addScaledVector(SIDE, s).addScaledVector(DIR, f).setY(gy + u); w.light(rel(-1.6, 2.1, 2.6), '#cfe0ff', 22 * part(t, 1.2, 1.5) + 60 * (1 - part(t, 1.25, 1.6)) * (t > 1.25 ? 1 : 0)); if (t < 1.22) st.shot(rel(1.2, .35, 5.2), rel(0, Math.max(1, 128 * (1 - t / 1.25)), 0), 56); else { const k = ease(part(t, 1.2, 4)), e = ease(part(t, 3.7, 5.2)); st.shot(rel(1.3 - .7 * k, .3 + .1 * k + e * 1.1, 3.9 - 1 * k + e * 2.2), rel(0, .62 + .22 * k + e * .62, 0), lerp(46, 38, k)); } w.veil(0); st.tick(t);
}

/** Husk is on the bus. The storm is behind them, and somebody paints over the wall. */
export function won(w: Wsu, t: number, dt: number) {
  const st = w.st; w.ships.begin(); w.ships.end(); st.open(t); const H = w.dog; if (t < 11) {
    w.fly(); const o = form(t + 40), k = ease(part(t, 4.8, 7.6)); G.world.sky.storm = 1 - k; G.world.sky.pour = t < 4.8 ? 0 : POUR * (1 - k); w.storm.gold = k; w.hour = 19; w.rush = .4; formation(w, o, t, Math.sin(t) * .03, t < 4.8); const B = w.fleet.buses[0]; if (!B) { st.tick(t); return; } const at = (x: number, y: number, z: number) => B.g.localToWorld(new V(x, y, z)), fl = .36, inside = t < 4.8; B.doors(0);
    if (H) { H.root.visible = inside; H.root.position.copy(at(0, fl, 2.3)); H.root.rotation.set(0, YAW + .45, 0); H.speed = 0; H.wag = 1; H.jaw = .7; H.lookAt = G.cam.position.clone(); w.light(at(.3, 2.2, 3.5), '#ffe9cc', t < 4.8 ? 8 : 0); H.go(t > 1 && t < 3.4 ? 'shake' : 'standing'); H.update(dt); }
    w.team(i => p => { p.suit(true); if (!inside) { p.root.visible = false; return; } endPose(p); stand(p, at(i % 2 ? .2 : -.2, fl, .9 - i * .72), YAW, t > 1.4 + i * .15 ? 'Emote_Hype' : 'Idle_Loop'); }); for (let j = 0; j < 5; j++) w.extra(j, p => { if (!inside) { p.root.visible = false; return; } p.suit(true); const s = [[.57, 2.1], [-.57, 1.3], [1, 1.3], [-1, -1.35], [.57, -.3]][j]; stand(p, at(s[0], fl, s[1]), YAW, 'Sitting_Talking_Loop'); }); for (let j = 5; j < 7; j++) w.extra(j, p => { p.root.visible = false; });
    st.at(.6, t, () => G.snd.dog('bark')); st.at(1.5, t, () => G.snd.ball('cheer')); st.at(3.3, t, () => G.snd.dog('howl')); st.at(5, t, () => G.snd.hero('whoosh'));
    if (inside) st.shot(at(lerp(-.5, -.25, t / 4.8), 1.3, 4.1), at(.02, 1.18, 1.4), 54); else { const e = ease(part(t, 4.8, 11)); st.shot(off(o, [lerp(24, 36, e), lerp(2, 9, e), lerp(30, 58, e)]), off(o, [0, lerp(1, 5, e), -8]), 48); } st.lines(t, [[2, 4.4, 'Captain', 'We got him. Take us home.']]); w.veil(part(t, 10.2, 11)); st.tick(t); return;
  }
  w.home(); G.world.sky.storm = 0; w.rush = 0; w.fleet.begin(); w.fleet.end(); const A = w.wall, F = w.out, S = new V(F.z, 0, -F.x), phi = Math.atan2(F.x, F.z), rel = (f: number, s: number, u: number) => A.clone().addScaledVector(F, f).addScaledVector(S, s).setY(A.y + u), g = (f: number, s: number) => { const v = rel(f, s, 0); v.y = G.world.T.at(v.x, v.z); return v; }; w.paint(ease(part(t, 11.6, 13.2)));
  w.team(i => p => { p.suit(false); endPose(p); stand(p, g(2.8 + Math.floor(i / 4) * 1.1, (i % 4 - 1.2) * 1.15), phi + (t > 13.6 ? 0 : Math.PI), t > 14 ? 'Emote_Hype' : 'Idle_Loop'); }); for (let j = 0; j < 7; j++) w.extra(j, p => { p.suit(false); p.root.visible = false; });
  if (H) { const p = g(3.7, 2); H.root.visible = true; H.root.position.copy(p); H.root.rotation.set(0, phi - .4, 0); H.speed = 0; H.wag = 1; H.jaw = .6; H.lookAt = rel(8, 0, 1.4); H.go('sitting'); H.update(dt); } st.at(11.6, t, () => G.snd.barber('spray')); st.at(12.4, t, () => G.snd.barber('spray')); st.at(14.4, t, () => G.snd.dog('bark')); st.at(15, t, () => G.snd.ball('cheer'));
  const k = part(t, 11, 17); st.shot(rel(7.6 - k * .8, .9 - k * .6, 1.5), rel(1, .6, 1.35), 46); w.veil(1 - part(t, 11.4, 12.2)); st.tick(t);
}

/** The Cougs keep him. t: seconds since it was lost. */
export function lost(w: Wsu, t: number, dt: number) {
  const st = w.st, c = new V(FIELD[0], G.world.T.at(FIELD[0], FIELD[2]), FIELD[2]), H = w.dog; st.open(t); G.world.sky.storm = 1; w.rush = .5; w.fleet.begin(); w.fleet.end(); w.ships.begin(); const top = c.clone().setY(c.y + 21); w.ships.put({ p: top, yaw: t * .1, spin: t * .2, tilt: .03 * Math.sin(t) }); w.ships.beam(top.clone().setY(top.y - 1.4), 19.6, 3.4, .75 + .1 * Math.sin(t * 5)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + t * .16; w.ships.put({ p: new V(c.x + Math.cos(a) * 46, c.y + 27 + Math.sin(t + i) * 2, c.z + Math.sin(a) * 60), yaw: -a, roll: .25, spin: t * .4 }); } w.ships.end();
  if (H) { H.root.visible = true; H.root.position.copy(c); H.root.rotation.set(0, YAW, 0); H.speed = 0; H.wag = 0; H.jaw = 0; H.go(t < 2 ? 'standing' : 'sitting'); H.lookAt = t > 3 ? G.cam.position.clone() : null; H.update(dt); w.scarf(H, true); }
  w.team(() => p => { p.suit(true); p.root.visible = false; }); for (let j = 0; j < 7; j++) w.extra(j, p => { p.suit(false); const a = j / 7 * 5 + .9, v = new V(c.x + Math.cos(a) * 4.4, c.y, c.z + Math.sin(a) * 4.4); if (v.clone().sub(c).normalize().dot(DIR) > .35 || v.clone().sub(c).normalize().dot(DIR) < -.8) { p.root.visible = false; return; } stand(p, v, Math.atan2(c.x - v.x, c.z - v.z), j % 2 ? 'Emote_Hype' : 'Idle_Loop'); });
  st.at(.1, t, () => { G.snd.rock('erupt', .6); st.shake = .7; }); st.at(1.4, t, () => G.snd.slip('violin')); st.at(2.6, t, () => G.snd.dog('whine', 1)); st.at(3.1, t, () => w.storm.strike(c.clone().addScaledVector(DIR, -480).setY(700), c.clone().addScaledVector(DIR, -420).setY(130)));
  const k = ease(clamp(t / 9, 0, 1)); st.shot(c.clone().addScaledVector(DIR, lerp(12, 4.6, k)).addScaledVector(SIDE, lerp(-3, -1.2, k)).setY(c.y + lerp(1.1, .75, k)), c.clone().addScaledVector(SIDE, lerp(0, -1.2, k)).setY(c.y + lerp(4, .95, k)), lerp(58, 42, k)); w.veil(1 - part(t, 0, .6)); st.tick(t);
}
void C;
