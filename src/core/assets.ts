/** Cached loading of optimised GLB models, flattened to instancing-ready parts. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { U } from '../world/materials';
export interface Model { name: string; parts: { g: THREE.BufferGeometry; m: THREE.MeshStandardMaterial }[]; size: THREE.Vector3; min: THREE.Vector3 }
export const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<Model>>(); export const loaded = new Map<string, Model>();
/** Quantised attributes become floats so node transforms can be baked in. */
function flt(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) { const o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) o[i * a.itemSize + c] = a.getComponent(i, c); return new THREE.BufferAttribute(o, a.itemSize); }
export function loadModel(n: string): Promise<Model> {
  let p = cache.get(n); if (!p) {
    p = gltf.loadAsync(`assets/models/${n}.glb`).then(f => {
      const parts: Model['parts'] = [], bb = new THREE.Box3(); f.scene.updateMatrixWorld(true);
      f.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) if (m.geometry.attributes[k]) g.setAttribute(k, flt(m.geometry.attributes[k] as THREE.BufferAttribute)); g.setIndex(m.geometry.index); g.applyMatrix4(m.matrixWorld); g.computeBoundingBox(); g.computeBoundingSphere(); bb.union(g.boundingBox!); const mt = m.material as THREE.MeshStandardMaterial; if (mt.transparent || mt.alphaTest) { mt.transparent = false; mt.alphaTest = .4; mt.depthWrite = true; mt.side = THREE.DoubleSide; } parts.push({ g, m: mt }); });
      const c = bb.getCenter(new THREE.Vector3()); for (const q of parts) { q.g.translate(-c.x, -bb.min.y, -c.z); q.g.computeBoundingBox(); q.g.computeBoundingSphere(); }
      const r = { name: n, parts, size: bb.getSize(new THREE.Vector3()), min: bb.min }; loaded.set(n, r); return r;
    }); cache.set(n, p);
  } return p;
}

/** A model baked to one mesh and one atlas by tools/bake_models.mjs. aB = (paint mask, roughness, metalness, wheel axle). */
export interface Baked { /** Where hands and feet go, for models that say so themselves. */ fit?: import('../vehicles/ride').Fit; name: string; g: THREE.BufferGeometry; lod?: THREE.BufferGeometry; map: THREE.Texture; ax?: number[]; size: THREE.Vector3; m: THREE.MeshStandardMaterial; roll: THREE.MeshStandardMaterial }
const bk = new Map<string, Promise<Baked>>(); export const baked = new Map<string, Baked>();
/** Opaque material for baked models: instance colour only reaches painted areas, axle pieces roll by aRoll, lamps glow at night on moving vehicles. */
export function bakedMat(map: THREE.Texture, ax: number[] | undefined, half: number, roll: boolean, wide = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map }); m.onBeforeCompile = s => {
    s.uniforms.uNight = U.uNight; s.uniforms.uAx = { value: new THREE.Vector3(ax?.[0] ?? 0, ax?.[1] ?? 0, ax?.[2] ?? 0) }; s.uniforms.uCk = { value: new THREE.Vector2(ax?.[4] ?? 0, ax?.[3] ?? 0) }; s.uniforms.uHalf = { value: half }; s.uniforms.uWx = { value: Math.max(0, wide / 2 - .14) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aB;varying vec4 vB;varying vec3 vL;uniform vec3 uAx;uniform vec2 uCk;${roll ? 'attribute float aRoll;attribute float aSteer;uniform float uWx;' : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${roll ? 'if(aB.w>.2){float q=aB.w>.9?aRoll*.4:aRoll,c=cos(q),s=sin(q);objectNormal.yz=vec2(objectNormal.y*c-objectNormal.z*s,objectNormal.y*s+objectNormal.z*c);if(aB.w<.5){c=cos(aSteer);s=sin(aSteer);objectNormal.xz=vec2(objectNormal.x*c+objectNormal.z*s,objectNormal.z*c-objectNormal.x*s);}}' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvB=aB;vL=position;${roll ? 'if(aB.w>.2){vec2 o=aB.w>.9?uCk:vec2(uAx.z,aB.w<.5?uAx.x:uAx.y);float q=aB.w>.9?aRoll*.4:aRoll,c=cos(q),s=sin(q);vec2 p=transformed.yz-o;transformed.yz=o+vec2(p.x*c-p.y*s,p.x*s+p.y*c);if(aB.w<.5){vec2 k=vec2(position.x<0.?-uWx:uWx,uAx.x);c=cos(aSteer);s=sin(aSteer);p=transformed.xz-k;transformed.xz=k+vec2(p.x*c+p.y*s,p.y*c-p.x*s);}}' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vB;varying vec3 vL;uniform float uNight,uHalf;')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\ndiffuseColor.rgb*=mix(vec3(1.),vColor.rgb,vB.x);\n#endif').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vB.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vB.z;');
    if (roll) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'float lz=smoothstep(uHalf-.32,uHalf-.2,abs(vL.z))*step(.5,vL.y)*step(vL.y,.86)*step(.42,abs(vL.x))*(1.-vB.x);totalEmissiveRadiance+=lz*uNight*(vL.z>0.?vec3(5.,4.6,3.8):vec3(2.6,.06,.04));');
  }; m.customProgramCacheKey = () => 'bk' + roll; return m;
}
/** Some car models were exported with the front wheels turned, or with mud flaps and brake parts tagged as wheel; both wobble when the wheel rolls. This straightens each wheel and leaves the other parts still. */
function trueWheels(g: THREE.BufferGeometry, ax: number[]) {
  const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, B = g.attributes.aB as THREE.BufferAttribute, I = g.index!, n = P.count, up = new Int32Array(n).map((_, i) => i), find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const weld = new Map<string, number>(); for (let i = 0; i < n; i++) { if (B.getW(i) < .2) continue; const k = `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`, j = weld.get(k); if (j === undefined) weld.set(k, i); else up[find(i)] = find(j); }
  for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (B.getW(a) > .2 && B.getW(b) > .2 && B.getW(c) > .2) { up[find(a)] = find(b); up[find(b)] = find(c); } }
  const cz = (i: number) => B.getW(i) < .5 ? ax[0] : ax[1], bad = new Set<number>(); for (let i = 0; i < n; i++) if (B.getW(i) > .2 && Math.hypot(P.getY(i) - ax[2], P.getZ(i) - cz(i)) > ax[2] * 1.14) bad.add(find(i));
  for (let i = 0; i < n; i++) if (B.getW(i) > .2 && bad.has(find(i))) B.setW(i, 0);
  for (const front of [true, false]) for (const side of [-1, 1]) {
    const L: number[] = []; for (let i = 0; i < n; i++) if (B.getW(i) > .2 && B.getW(i) < .9 && B.getW(i) < .5 === front && P.getX(i) * side > 0 && Math.hypot(P.getY(i) - ax[2], P.getZ(i) - cz(i)) > ax[2] * .75) L.push(i); if (L.length < 12) continue;
    let mx = 0, mz = 0, xx = 0, zz = 0, xz = 0; for (const i of L) { mx += P.getX(i); mz += P.getZ(i); } mx /= L.length; mz /= L.length; for (const i of L) { const x = P.getX(i) - mx, z = P.getZ(i) - mz; xx += x * x; zz += z * z; xz += x * z; }
    const toe = .5 * Math.atan2(2 * xz, zz - xx); if (Math.abs(toe) < .015 || Math.abs(toe) > .8) continue; const c = Math.cos(-toe), s = Math.sin(-toe);
    for (let i = 0; i < n; i++) { if (B.getW(i) < .2 || B.getW(i) > .9 || B.getW(i) < .5 !== front || P.getX(i) * side <= 0) continue; const x = P.getX(i) - mx, z = P.getZ(i) - mz, u = N.getX(i), w = N.getZ(i); P.setX(i, mx + x * c + z * s); P.setZ(i, mz + z * c - x * s); N.setX(i, u * c + w * s); N.setZ(i, w * c - u * s); }
  }
}
/** Models that were made standing askew, by how far (radians). They are turned straight when they load, so that forward is +z. */
const ASKEW: Record<string, number> = { foodtruck: 30.5 * Math.PI / 180, hawk: -1.5 * Math.PI / 180 };
export function loadBaked(n: string): Promise<Baked> {
  let p = bk.get(n); if (!p) {
    p = gltf.loadAsync(`assets/models/x/${n}.glb`).then(f => {
      let hi!: THREE.BufferGeometry, lo: THREE.BufferGeometry | undefined, map!: THREE.Texture, ax: number[] | undefined; f.scene.updateMatrixWorld(true);
      f.scene.traverse(o => { const me = o as THREE.Mesh; if (!me.isMesh) return; ax ??= (me.material as THREE.Material).userData.ax; const s = me.geometry, g = new THREE.BufferGeometry(); g.setAttribute('position', flt(s.attributes.position as THREE.BufferAttribute)); g.setAttribute('normal', flt(s.attributes.normal as THREE.BufferAttribute)); g.setAttribute('uv', flt(s.attributes.uv as THREE.BufferAttribute)); g.setAttribute('aB', flt(s.attributes.color as THREE.BufferAttribute)); g.setIndex(s.index); g.applyMatrix4(me.matrixWorld); if (ASKEW[n]) { g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()); g.translate(-c.x, 0, -c.z).rotateY(-ASKEW[n]); g.computeBoundingBox(); g.boundingBox!.getCenter(c); if (n !== 'hawk') g.translate(-c.x, 0, -c.z); } g.computeBoundingBox(); g.computeBoundingSphere(); map = (me.material as THREE.MeshStandardMaterial).map!; if (me.name.startsWith('lod') || me.parent?.name === 'lod') lo = g; else hi = g; });
      map.anisotropy = 4; if (ax && hi.boundingBox!.max.x > .7) { trueWheels(hi, ax); if (lo?.index) trueWheels(lo, ax); } const size = hi.boundingBox!.getSize(new THREE.Vector3()), r: Baked = { name: n, g: hi, lod: lo, map, ax, size, m: bakedMat(map, ax, size.z / 2, false), roll: bakedMat(map, ax, size.z / 2, true, Math.min(size.x, 2.6)) }; baked.set(n, r); return r;
    }); bk.set(n, p);
  } return p;
}
