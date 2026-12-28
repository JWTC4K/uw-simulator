/** The points the server uses for the study-spot mission stand on the floors, stairs and chairs that the client builds. */
import assert from 'node:assert';
import { build, inside } from '../src/world/odegaard/build';
import { STAIR, UPPER, treads } from '../src/world/odegaard/atrium';
import { FLOORS, ORIGIN } from '../src/world/odegaard/plan';
import { LEADS, LIB, SEAT, STOREY, WAY, wayAt } from '../server/ode.js';

const near = (B: ReturnType<typeof build>, x: number, y: number, z: number) => Math.min(...B.places.filter(p => p.k !== 'floor' && p.k !== 'stand' && Math.abs(p.p[1] - y) < .5).map(p => Math.hypot(p.p[0] - x, p.p[2] - z)));
export function seats() { const B = build(); assert.deepEqual([LIB.x, LIB.z], [...ORIGIN]); assert.deepEqual(STOREY, FLOORS); for (const [f, x, z] of LEADS) assert.ok(near(B, x, FLOORS[f], z) < .3, `a chair at ${f} ${x} ${z}`); assert.ok(near(B, SEAT[0], FLOORS[2], SEAT[1]) < .1, 'the window seat'); return `${B.places.length} places`; }
export function way() { for (let s = 0; s < 400; s += .5) { const [x, y, z] = wayAt(s); if (x > 53 || z < STAIR.z0) continue; if (z < STAIR.z1 && x > 21 && x < STAIR.x && y < 5.9) { const T = treads(), t = T.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a); assert.ok(Math.abs(t.y - y) < .45, `stair at ${x.toFixed(1)}: ${y.toFixed(2)} and ${t.y.toFixed(2)}`); } else if (y > 5.95 && y < 10.45) assert.ok(z > UPPER.z0 && z < UPPER.z1, 'on the upper stair'); else if (y > 10) assert.ok(inside(x, z, 0), `${x} ${z}`); } return `${WAY.length} points`; }
