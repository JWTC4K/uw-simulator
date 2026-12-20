import fs from 'fs';
import * as THREE from 'three';
import { buildSae, SAE_CENTER, SAE_DJ, SAE_DJ_LIGHTS, SAE_ID } from '../src/world/sae';
import { REPLACED } from '../src/world/landmarks';
import { ZONE, inside } from '../src/world/bounds';
import { EDM_FAR, EDM_GAIN, EDM_NEAR, edmMix } from '../src/audio/edm';
import { Relief, Terrain, inPoly, type RegEntry, type WorldMeta } from '../src/world/types';

const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };

function loadTerrain(): Terrain {
  const meta = JSON.parse(fs.readFileSync('public/data/world.json', 'utf8')) as WorldMeta;
  const tb = fs.readFileSync('public/data/terrain.bin');
  const ob = fs.readFileSync('public/data/outer.bin');
  const info = JSON.parse(fs.readFileSync('public/data/far.json', 'utf8'));
  const rb = fs.readFileSync('public/data/far.bin');
  const h = new Uint16Array(tb.buffer, tb.byteOffset, tb.byteLength / 2);
  const o = new Uint16Array(ob.buffer, ob.byteOffset, ob.byteLength / 2);
  const r16 = new Int16Array(rb.buffer, rb.byteOffset, rb.byteLength / 2);
  const rel = new Relief(info, Int32Array.from(r16, v => (v < -1000 ? v + 65536 : v)));
  return new Terrain(meta, h, o, rel);
}

export function saeReplacesChunkBuildingAndIsRegistered() {
  ok(REPLACED.includes(SAE_ID), 'SAE_ID missing from REPLACED');
  const reg = JSON.parse(fs.readFileSync('public/data/registry.json', 'utf8')) as RegEntry[];
  const ids = reg.map(r => r.i);
  ok(ids.every((id, i) => i === 0 || ids[i - 1] < id), 'registry.json must remain strictly sorted by i');
  const entry = reg.find(r => r.i === SAE_ID);
  ok(!!entry && entry.named && entry.name === 'Sigma Alpha Epsilon', 'missing named SAE registry entry');
  ok(entry!.aliases.includes('SAE') && entry!.ref === 'SAE', 'missing SAE alias/ref');
  ok(inside(entry!.x, entry!.z, ZONE) > 0, 'SAE center outside playable ZONE');
  const chunk = JSON.parse(fs.readFileSync('public/data/c/-3_-4.json', 'utf8'));
  const b = chunk.b.find((q: { i: number }) => q.i === SAE_ID);
  ok(!!b && b.s === 'house', 'chunk building 2359 must keep s=house so masks() preserves the front lawn');
  const main = entry!.entrances.find(e => e.main === 1);
  ok(!!main && !inPoly(main.x, main.z, b.p), 'main entrance should sit outside the footprint on the west approach');
  ok(main!.x < -281.5, 'main entrance should face west toward 17th Ave NE');
  // Parking lots: no duplicate surface areas, north driveway marked sv='par' so no curb splits the lot
  const areaKeys = chunk.a.map((a: unknown) => JSON.stringify(a));
  ok(new Set(areaKeys).size === areaKeys.length, 'duplicate surface area polygons in -3_-4.json');
  const pLots = chunk.a.filter((a: { k: string; p: number[] }) => a.k === 'P' && a.p[0] > -290);
  ok(pLots.length >= 3, 'expected north side and east back asphalt parking polygons in -3_-4.json');
  const drive = chunk.r.find((r: { c: string; p: number[] }) => r.c === 'ser' && r.p.length === 4 && Math.abs(r.p[1] + 426.63) < 0.5 && r.p[2] < -270);
  ok(drive?.sv === 'par', 'north parking-lot driveway must set sv="par" to suppress interior curbs');
  const saeCars = chunk.v.filter(([x, z]: number[]) => x > -285 && x < -257 && z > -435 && z < -384);
  ok(saeCars.length >= 10, `expected parked-car stall entries in SAE lots, got ${saeCars.length}`);
  const chunkS = JSON.parse(fs.readFileSync('public/data/c/-3_-3.json', 'utf8'));
  const sKeys = chunkS.a.map((a: unknown) => JSON.stringify(a));
  ok(new Set(sKeys).size === sKeys.length, 'duplicate surface area polygons in -3_-3.json');
  const oldBrickWalk = chunk.a.some((a: { k: string; p: number[] }) => a.k === 'B' && a.p[0] > -292 && a.p[0] < -280);
  ok(!oldBrickWalk, 'front walkway mask should be concrete (C), not brick (B)');
  const cWalks = chunk.a.filter((a: { k: string; p: number[] }) => a.k === 'C' && a.p[0] > -292 && a.p[0] < -274);
  ok(cWalks.length >= 4, `expected courtyard, side walk, curved walk, and lower-step C masks, got ${cWalks.length}`);

  // East alley marked worn concrete (m=1) across all 4 adjacent chunks; no duplicate areas in -2_-4 / -2_-3
  const chunkE = JSON.parse(fs.readFileSync('public/data/c/-2_-4.json', 'utf8'));
  const chunkSE = JSON.parse(fs.readFileSync('public/data/c/-2_-3.json', 'utf8'));
  for (const [name, ck] of [['-2_-4', chunkE], ['-2_-3', chunkSE]] as const) {
    const ks = (ck.a ?? []).map((a: unknown) => JSON.stringify(a));
    ok(new Set(ks).size === ks.length, `duplicate surface area polygons in ${name}.json`);
  }
  for (const [name, ck] of [['-3_-4', chunk], ['-3_-3', chunkS], ['-2_-4', chunkE], ['-2_-3', chunkSE]] as const) {
    const alleys = (ck.r ?? []).filter((r: { c: string; sv?: string; p: number[] }) => r.c === 'ser' && r.sv === 'all' && Math.abs(r.p[0] + 255.1) < 1.0);
    ok(alleys.length > 0 && alleys.every((r: { m?: number }) => r.m === 1), `east alley in ${name}.json must set m=1`);
  }

  // Immediate neighbor metadata fixes
  const kd = chunk.b.find((q: { i: number }) => q.i === 2361);
  const fiji = chunk.b.find((q: { i: number }) => q.i === 2262);
  const sigChi = chunkE.b.find((q: { i: number }) => q.i === 2290);
  const lav = chunkE.b.find((q: { i: number }) => q.i === 4167);
  ok(kd?.s === 'house' && kd.f === 3 && kd.r?.t === 'g', 'expected Kappa Delta #2361 3-story gabled house');
  ok(fiji?.s === 'tudor' && fiji.r?.t === 'g', 'expected FIJI #2262 gabled tudor');
  ok(sigChi?.s === 'precast' && sigChi.r?.t === 'g', 'expected Sigma Chi #2290 gabled off-white precast');
  ok(lav?.s === 'panel', 'expected Lavender #4167 modern panel');

  // Key trees (SW & front-lawn Douglas firs are conifers; 4 Horse Chestnuts in 17th Ave NE east strip) & props
  const treesOf = (t: number[]) => Array.from({ length: t.length / 5 }, (_, i) => t.slice(i * 5, i * 5 + 5));
  const t34 = treesOf(chunk.t), t33 = treesOf(chunkS.t);
  ok(t33.some(([x, z, , k]) => Math.hypot(x + 286.2, z + 376.2) < 1 && k === 1), 'SW corner Douglas fir must be conifer (kind=1)');
  ok(t34.some(([x, z, , k]) => Math.hypot(x + 286.5, z + 398.5) < 1 && k === 1), 'front-lawn Douglas fir must be conifer (kind=1)');
  const stripTrees = t34.filter(([x, z, , k]) => x > -295.6 && x < -293.3 && z > -430 && z < -384 && k === 0);
  ok(stripTrees.length >= 4, `expected 4 Horse Chestnuts in 17th Ave NE east strip, got ${stripTrees.length}`);
  ok(chunkS.p.some((p: [string, number, number]) => p[0] === 'hydrant' && Math.hypot(p[1] + 294.5, p[2] + 375.5) < 1), 'missing SW hydrant');
  ok(chunkS.p.some((p: [string, number, number]) => p[0] === 'streetlamp' && Math.hypot(p[1] + 257.8, p[2] + 371.5) < 1), 'missing SE alley-mouth streetlamp');
}

export function saeGeometryAndCollidersAreValidAndInBounds() {
  const T = loadTerrain();
  const { g, col, extra } = buildSae(T);
  const out = g.out();
  ok(out.pos.length > 0 && out.idx.length > 0, 'empty architecture mesh');
  const nv = out.pos.length / 3;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < out.pos.length; i += 3) {
    const x = out.pos[i] + g.ox, y = out.pos[i + 1], z = out.pos[i + 2] + g.oz;
    ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), 'non-finite arch vertex');
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  for (let i = 0; i < out.nor.length; i++) ok(Number.isFinite(out.nor[i]), 'non-finite normal');
  for (let i = 0; i < out.idx.length; i++) ok(out.idx[i] < nv, 'arch index out of range');
  // Must stay east of 17th Ave NE sidewalk (-292.4), north of NE 45th St sidewalk (-372.5), south of #2361 (-437.1), west of alley (-257.2)
  ok(minX > -291.6 && maxX < -257.3, `arch x bounds out of lot: [${minX.toFixed(2)}, ${maxX.toFixed(2)}]`);
  ok(minZ > -436.5 && maxZ < -373.5, `arch z bounds out of lot: [${minZ.toFixed(2)}, ${maxZ.toFixed(2)}]`);
  ok(minY < 70.0 && maxY > 86.5 && maxY < 90.5, `arch y bounds unexpected: [${minY.toFixed(2)}, ${maxY.toFixed(2)}]`);
  for (const [cx, cz] of [[minX, minZ], [minX, maxZ], [maxX, minZ], [maxX, maxZ]]) {
    ok(Math.hypot(cx - SAE_CENTER.x, cz - SAE_CENTER.z) <= SAE_CENTER.r, `arch corner (${cx.toFixed(1)}, ${cz.toFixed(1)}) exceeds culling radius`);
  }

  const cv = col.v.length / 3;
  ok(cv > 0 && col.i.length > 0 && col.i.length % 3 === 0, 'invalid collider trimesh');
  for (let i = 0; i < col.v.length; i++) ok(Number.isFinite(col.v[i]), 'non-finite collider vertex');
  for (let i = 0; i < col.i.length; i++) ok(col.i[i] < cv, 'collider index out of range');

  const names = new Set<string>();
  const tmp = new THREE.Vector3();
  let maxExtraR = 0;
  for (const o of extra) {
    o.updateMatrixWorld(true);
    o.traverse(c => {
      if (c.name) names.add(c.name);
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        const p = m.geometry.attributes.position;
        ok(!!p && p.count > 0, `empty extra mesh ${c.name}`);
        for (let i = 0; i < p.count; i++) {
          tmp.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
          ok(Number.isFinite(tmp.x) && Number.isFinite(tmp.y) && Number.isFinite(tmp.z), `non-finite vertex in ${c.name}`);
          maxExtraR = Math.max(maxExtraR, Math.hypot(tmp.x - SAE_CENTER.x, tmp.z - SAE_CENTER.z));
        }
      }
    });
  }
  ok(maxExtraR <= SAE_CENTER.r, `extra mesh exceeds culling radius: ${maxExtraR.toFixed(2)} > ${SAE_CENTER.r}`);
  ok(names.has('sae_lion_north') && names.has('sae_lion_south'), 'missing twin seated gold lions');
  ok(names.has('sae_parking_stripes'), 'missing parking stall stripes mesh');
  ok(SAE_DJ.y > T.at(SAE_DJ.x, SAE_DJ.z) + 5 && SAE_DJ.y < 79, `unexpected DJ deck height ${SAE_DJ.y}`);
  ok(SAE_DJ.z > -379.5 && SAE_DJ.z < -376.0 && Math.cos(SAE_DJ.yaw) > 0.99, 'DJ must stand on the south deck facing NE 45th St');
  ok(SAE_DJ_LIGHTS.length === 2 && SAE_DJ_LIGHTS.every(p => p.every(Number.isFinite)), 'invalid DJ light positions');
  return `${out.idx.length / 3} arch tris, ${col.i.length / 3} col tris`;
}

export function saeEdmProximityCurve() {
  const meta = JSON.parse(fs.readFileSync('public/data/world.json', 'utf8')) as WorldMeta;
  const wSign = meta.places.find(p => p.n === 'W');
  ok(!!wSign, 'missing W sign in world.json places');
  const dW = Math.hypot(wSign!.x - SAE_DJ.x, wSign!.z - SAE_DJ.z);
  const close = edmMix(0), near = edmMix(EDM_NEAR), mid = edmMix(35), atW = edmMix(dW), edge = edmMix(85), far = edmMix(EDM_FAR), beyond = edmMix(EDM_FAR + 40);
  ok(close.gain === 1 && near.gain === 1, 'expected full gain inside EDM_NEAR');
  ok(near.cutoff === 16000, 'expected full cutoff inside EDM_NEAR');
  ok(EDM_GAIN > 1.5 && EDM_FAR > dW + 25 && EDM_FAR < 170, `unexpected EDM_GAIN=${EDM_GAIN} or EDM_FAR=${EDM_FAR} vs W at ${dW.toFixed(1)} m`);
  ok(atW.gain >= 0.3 && atW.cutoff >= 1800, `EDM should be clearly audible at the W sign (${dW.toFixed(1)} m): gain=${atW.gain.toFixed(3)}, cutoff=${atW.cutoff.toFixed(0)}`);
  ok(near.gain > mid.gain && mid.gain > atW.gain && atW.gain > edge.gain && edge.gain > 0, 'gain must decrease smoothly with distance');
  ok(near.cutoff > mid.cutoff && mid.cutoff > atW.cutoff && atW.cutoff > edge.cutoff && edge.cutoff > 320, 'cutoff must drop smoothly with distance');
  ok(far.gain === 0 && beyond.gain === 0 && edmMix(NaN).gain === 0, 'expected silence at or beyond EDM_FAR');
}
