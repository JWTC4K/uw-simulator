// Can a person reach every shop door in University Village, and do the walls stop them? In a ?debug page after boot() from uvillage.js: (await import('/tools/dev/uvwalk.js')).go(), then read window.UW.
export async function go() {
  const U = window.UW = { fronts: 0, tiles: 0, step: [], noDoor: [], openWall: [], done: 0 };
  const [{ village }, { Kit }, { Geo }] = await Promise.all([import('/src/world/uv/blocks.ts'), import('/src/world/uv/kit.ts'), import('/src/world/geo.ts')]), T = G.world.T, F = [];
  for (let cx = 2; cx < 6; cx++) for (let cz = -6; cz < -2; cz++) { const k = new Kit(T, new Geo(cx * 128, cz * 128), null, false, cx, cz); k.log = []; village(k); F.push(...k.log); }
  U.fronts = F.length; G.r.setAnimationLoop(null); const S = .5 /* less than the capsule is wide, so no thin wall fits between two samples */, cap = new G.R.Capsule(.55, .28), key = (i, j) => i + ',' + j, seen = new Map(), st = [[473, -540]], P = [];
  for (let x = 392; x <= 702; x += 62) for (let z = -400; z >= -700; z -= 60) P.push([x, z]);
  // which cells are free, tile by tile, because only the ground near the player has solid walls
  for (const [px, pz] of P) {
    G.player.teleport(px, T.at(px, pz) + 1, pz, 0); await D.pump(300); for (let i = 0; i < 150; i++) { const s = G.world.stats(); if (G.world.ready(px, pz) && !(s.pending + s.queue)) break; await D.pump(100); } G.phys.step();
    for (let x = px - 32; x <= px + 32; x += S) for (let z = pz - 31; z <= pz + 31; z += S) { const i = Math.round(x / S), j = Math.round(z / S), k = key(i, j); if (seen.has(k)) continue; const X = i * S, Z = j * S, y = T.at(X, Z); let hit = false; G.phys.intersectionsWithShape({ x: X, y: y + 1.25, z: Z }, { x: 0, y: 0, z: 0, w: 1 }, cap, c => { const g = c.collisionGroups() >>> 16; if (g & (2 | 32) && !c.isSensor()) { hit = true; return false; } return true; }); seen.set(k, hit ? 0 : 1); }
    U.tiles++; await new Promise(r => setTimeout(r));
  }
  const par = new Map(), s = [Math.round(st[0][0] / S), Math.round(st[0][1] / S)], reach = new Set([key(...s)]), q = [s]; while (q.length) { const [i, j] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (seen.get(k) && !reach.has(k)) { reach.add(k); par.set(k, key(i, j)); q.push([i + a, j + b]); } } }
  const at = (x, z) => reach.has(key(Math.round(x / S), Math.round(z / S))), nearby = (x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (at(x + a * S, z + b * S)) return true; return false; };
  for (const f of F) { const q = (u, o) => [f.x + f.ux * u + f.nx * o, f.z + f.uz * u + f.nz * o]; for (const [a, b] of f.d) { const e = f.y - T.at(...q((a + b) / 2, .9)); if (e > .3 || e < -.1) U.step.push(f.n + ' ' + q((a + b) / 2, 0).map(Math.round) + ' ' + e.toFixed(2)); } for (const [a, b] of f.d) if (!nearby(...q((a + b) / 2, 1.1))) U.noDoor.push(f.n + ' ' + q((a + b) / 2, 0).map(Math.round)); if (at(...q(f.w / 2, -1.5))) U.openWall.push(f.n + ' ' + q(f.w / 2, 0).map(Math.round)); }
  /** The way in to a point that ought to be shut, as x,z pairs. */ U.path = (x, z) => { const o = []; for (let k = key(Math.round(x / S), Math.round(z / S)); k; k = par.get(k)) o.push(k.split(',').map(v => v * S)); return o; };
  U.reach = reach.size; U.free = [...seen.values()].filter(Boolean).length; U.done = 1;
}
