/** Walk check of the University District. Floods the free ground on foot from the Ave and reports shop doors that cannot be reached, doors off the pavement and streets that are cut off. Results in window.UW. */
export async function go(box = [-945, -470, -960, 300], from = [-560, -300]) {
  const U = window.UW = { tiles: 0, doors: 0, shut: [], roads: 0, blocked: [], high: [], done: 0, err: null };
  try {
    const { FRONT, runs } = await import('/src/world/ud/shops.ts'), T = G.world.T, S = .5, cap = new G.R.Capsule(.55, .28), key = (i, j) => i * 1e5 + j, seen = new Map(), all = new Map(), roads = []; G.r.setAnimationLoop(null);
    for (let cx = Math.floor(box[0] / 128) - 1; cx <= box[1] / 128 + 1; cx++) for (let cz = Math.floor(box[2] / 128) - 1; cz <= box[3] / 128 + 1; cz++) { const d = await fetch(`/data/c/${cx}_${cz}.json`).then(r => r.json()).catch(() => ({})); for (const b of d.b ?? []) all.set(b.i, b); for (const r of d.r ?? []) if (r.w > 4) for (let i = 0; i + 1 < r.p.length; i += 2) roads.push([r.p[i], r.p[i + 1]]); }
    const inside = (x, z, m = 0) => x > box[0] + m && x < box[1] - m && z > box[2] + m && z < box[3] - m, P = []; for (let z = box[2] + 30; z < box[3] + 30; z += 60) for (let x = box[0] + 31; x < box[1] + 31; x += 62) P.push([x, z]);
    for (const [px, pz] of P) {
      G.player.teleport(px, T.at(px, pz) + 1, pz, 0); await D.pump(200); for (let i = 0; i < 80; i++) { const s = G.world.stats(); if (G.world.ready(px, pz) && !(s.pending + s.queue)) break; await D.pump(100); } G.phys.step();
      for (let x = px - 32; x <= px + 32; x += S) for (let z = pz - 31; z <= pz + 31; z += S) { const i = Math.round(x / S), j = Math.round(z / S), k = key(i, j); if (seen.has(k)) continue; const X = i * S, Z = j * S; let hit = false; G.phys.intersectionsWithShape({ x: X, y: T.at(X, Z) + 1.25, z: Z }, { x: 0, y: 0, z: 0, w: 1 }, cap, c => { if (c.collisionGroups() >>> 16 & 34 && !c.isSensor()) { hit = true; return false; } return true; }); seen.set(k, hit ? 0 : 1); }
      U.tiles++; await new Promise(r => setTimeout(r));
    }
    const s = [Math.round(from[0] / S), Math.round(from[1] / S)], reach = new Set([key(...s)]), q = [s]; for (let h = 0; h < q.length; h++) { const [i, j] = q[h]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (seen.get(k) && !reach.has(k)) { reach.add(k); q.push([i + a, j + b]); } } }
    const near = (x, z, r) => { const n = Math.ceil(r / S), i = Math.round(x / S), j = Math.round(z / S); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (reach.has(key(i + a, j + b))) return true; return false; };
    for (const [i, r] of FRONT) if (all.get(i)) for (const d of Object.keys(r)) for (const f of runs(all.get(i), d)) for (let t = 1; t < f.L; t += 2.5) { const x = f.x + f.ux * t - f.uz * 1.3, z = f.z + f.uz * t + f.ux * 1.3; if (!inside(x, z, 3)) continue; U.doors++; if (!near(x, z, 1)) U.shut.push(i + d + ' ' + Math.round(x) + ',' + Math.round(z)); }
    for (const [x, z] of roads) if (inside(x, z, 4)) { U.roads++; if (!near(x, z, 2)) U.blocked.push(Math.round(x) + ',' + Math.round(z)); }
    U.reach = reach.size; U.free = [...seen.values()].filter(Boolean).length; U.done = 1;
  } catch (e) { U.err = e.stack; }
}
