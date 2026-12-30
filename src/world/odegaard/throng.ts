/** Everyone who is studying in Odegaard. Bodies and clips come from the campus crowd; the light on each person comes from the room, and those who run for free pizza run by themselves. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { BLEND, FORMAL, SK, TOPS } from '../../npc/mass';
import { PANTS } from '../../npc/chars';
import type { Place } from './rooms';

/** People in a building with somewhere to be: at a desk, in an armchair, on a machine. */
export interface Soul { p: Place; v: number; clip: number; ph: number; sp: number; tint: number; h: number; /** Away from the seat. */ out: boolean; l: Float32Array; x: number; y: number; z: number; r: number; run?: { path: number[]; s: number; wait: number; v: number; back: boolean; len: number[] } }
interface Body { lod: THREE.InstancedMesh[]; n: number[] }
const CAP = [10, 64, 150], WALK: Record<string, string[]> = { desk: ['Sitting_Desk_Loop', 'Sitting_Desk_Loop', 'Sitting_Desk_Loop', 'Sitting_Desk_Loop', 'Sitting_Talking_Loop', 'Sitting_Idle_Loop'], lounge: ['Sitting_Idle_Loop', 'Sitting_Talking_Loop'], bench: ['Sitting_Talking_Loop', 'Sitting_Idle_Loop', 'Sitting_Idle_Loop'], floor: ['lawn2', 'lawn2', 'lawn2', 'lawn2', 'lawn2', 'lawn'], stand: ['Idle_Loop', 'Idle_TalkingPhone_Loop', 'Idle_FoldArms_Loop', 'Idle_Talking_Loop'] };
const VERT = /* glsl */`
varying vec3 vN, vL, vD, vTint; varying vec2 vU; attribute vec3 aL, aD;
#include <common>
${SK.replace('flat varying float vT;', '').replace('flat varying vec3 vPn;', '')}
void main() { ${BLEND} vec4 l = instanceMatrix * vec4((sM * vec4(position, 1.)).xyz, 1.); vN = mat3(instanceMatrix) * (mat3(sM) * normal); vU = uv; vL = aL; vD = aD; vTint = aT < .5 ? vec3(1.) : aT < 1.5 ? instanceColor : uPal[int(fract(instanceMatrix[1][1] * 7919.7) * 7.99)]; gl_Position = projectionMatrix * modelViewMatrix * l; }`;
const FRAG = /* glsl */`
#include <common>
varying vec3 vN, vL, vD, vTint; varying vec2 vU; uniform sampler2D map; uniform float gain;
void main() { vec4 t = texture2D(map, vU); if (t.a < .4) discard; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float r = min(length(vD), .95), a = (1. - r) / (1. + r), q = .5 + .5 * dot(vD, N) / max(r, 1e-3), p = 1. + 2. * r; vec3 irr = vL * gain * (a + (1. - a) * (p + 1.) * pow(max(q, 1e-4), p)) * mix(.62, 1., .5 + .5 * N.y); irr = mix(irr, vL * gain * 1.25, .4); gl_FragColor = vec4(t.rgb * vTint * irr, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Throng {
  all: Soul[] = []; shown = 0; private bodies: Body[] = []; private col = TOPS.map(c => new THREE.Color(c));
  constructor(places: Place[], group: THREE.Group, gain: THREE.IUniform) {
    const M = G.crowd.mass; let q = 11; const rnd = () => (q = Math.imul(q, 48271) & 0x7fffffff, (q >> 8 & 0xffff) / 0x10000);
    for (const v of M.vars) { const lod = [v.hi, v.lo, v.far].map((src, i) => { const g = new THREE.BufferGeometry(), a = src.geometry.attributes, n = CAP[i]; for (const k of ['position', 'normal', 'uv', 'aJ', 'aW', 'aT']) g.setAttribute(k, a[k]); g.setIndex(src.geometry.index); for (const k of ['aA', 'aL', 'aD']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { map: { value: (src.material as THREE.MeshStandardMaterial).map }, uBone: { value: M.tex[v.shape] }, uPal: { value: PANTS.map(c => new THREE.Color(c)) }, gain } }), m = new THREE.InstancedMesh(g, mat, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; group.add(m); return m; }); this.bodies.push({ lod, n: [0, 0, 0] }); }
    for (const p of places) { let v = rnd() * M.vars.length | 0; if (p.rig !== undefined) for (let i = 0; i < 9 && FORMAL(M.vars[v].look); i++) v = rnd() * M.vars.length | 0; const L = WALK[p.k], c = p.clip ?? L[rnd() * L.length | 0]; this.all.push({ p, v, clip: M.idx(c), ph: rnd(), sp: .8 + rnd() * .4, tint: rnd() * (TOPS.length - 1) | 0, h: (M.vars[v].look.shape[0] === 'm' ? 1 : .95) * (.95 + rnd() * .1), out: !!p.saved || (p.k === 'desk' || p.k === 'lounge') && rnd() < .012, l: new Float32Array(6), x: p.p[0], y: p.p[1], z: p.p[2], r: p.r }); }
  }
  /** One more person, who is moved by whoever asked for them. */
  join(p: [number, number, number], r: number, clip: string): Soul { const M = G.crowd.mass, v = Math.random() * M.vars.length | 0, s: Soul = { p: { zone: 0, p, r, k: 'stand' } as Place, v, clip: M.idx(clip), ph: Math.random(), sp: 1, tint: Math.random() * (TOPS.length - 1) | 0, h: .95 + Math.random() * .1, out: false, l: new Float32Array(6), x: p[0], y: p[1], z: p[2], r }; this.all.push(s); return s; }
  /** Is somebody in this seat? */
  full(i: number) { return !this.all[i].out; }
  /** Sends someone along a line of points [x, y, z, ...], and back to the seat along the same line when `back`. */
  send(i: number, path: number[], wait: number, v: number, back = false) { const s = this.all[i], len = [0]; for (let k = 3; k < path.length; k += 3) len.push(len[len.length - 1] + Math.hypot(path[k] - path[k - 3], path[k + 1] - path[k - 2], path[k + 2] - path[k - 1])); s.run = { path, s: back ? len[len.length - 1] : 0, wait, v, back, len }; if (back) { s.out = false; this.along(s); } }
  /** Puts everyone back at once. */
  settle(f: (s: Soul) => boolean = () => true) { for (const s of this.all) if (f(s)) { const was = s.run; s.run = undefined; if (was) s.out = false; [s.x, s.y, s.z] = s.p.p; s.r = s.p.r; } }
  private along(s: Soul) { const R = s.run!, L = R.len; let k = 1; while (k < L.length - 1 && L[k] < R.s) k++; const t = Math.max(0, Math.min(1, (R.s - L[k - 1]) / (L[k] - L[k - 1] || 1))), a = k * 3 - 3, P = R.path, dx = P[a + 3] - P[a], dz = P[a + 5] - P[a + 2]; s.x = P[a] + dx * t; s.y = P[a + 1] + (P[a + 4] - P[a + 1]) * t; s.z = P[a + 2] + dz * t; const to = Math.atan2(R.back ? -dx : dx, R.back ? -dz : dz); let d = (to - s.r) % 6.283185; if (d > Math.PI) d -= 6.283185; if (d < -Math.PI) d += 6.283185; s.r += d * .2; }
  /** Moves the runners. hop says how high to leap where furniture is in the way. */
  update(dt: number, hop: (x: number, z: number, y: number) => number) { for (const s of this.all) { const R = s.run; if (!R) continue; if ((R.wait -= dt) > 0) continue; R.s += R.v * dt * (R.back ? -1 : 1); if (R.back ? R.s <= 0 : R.s >= R.len[R.len.length - 1]) { s.run = undefined; s.out = !R.back; [s.x, s.y, s.z] = s.p.p; s.r = s.p.r; continue; } this.along(s); s.y += hop(s.x, s.z, s.y); } }
  /** Picks who is in the picture and how finely each is drawn. */
  draw(t: number, e: THREE.Vector3, on: (s: Soul) => boolean, framed: (x: number, y: number, z: number, r: number) => boolean) {
    const M = G.crowd.mass, jog = M.idx('Jog_Fwd_Loop'), Q = G.set.quality, D0 = (Q === 'high' ? 6 : Q === 'low' ? 3 : 4.5) ** 2, D1 = (Q === 'high' ? 15 : Q === 'low' ? 7 : 11) ** 2, far = (Q === 'low' ? 30 : 60) ** 2; for (const b of this.bodies) b.n.fill(0); this.shown = 0;
    for (const s of this.all) { if (s.out) continue; const d = (s.x - e.x) ** 2 + (s.y + .9 - e.y) ** 2 + (s.z - e.z) ** 2; if (d > far || !on(s) || d > 2 && !framed(s.x, s.y + .8, s.z, 1)) continue; const B = this.bodies[s.v]; let k = d < D0 && B.n[0] < CAP[0] ? 0 : d < D1 && B.n[1] < CAP[1] ? 1 : 2; if (k === 2 && B.n[2] >= CAP[2]) { if (B.n[1] < CAP[1]) k = 1; else continue; } const i = B.n[k]++, m = B.lod[k], g = m.geometry.attributes, run = s.run && s.run.wait <= 0, C = M.clips[run ? jog : s.clip], ph = (s.ph + t * s.sp * (run ? 1.5 : 1) / C.d) % 1 * C.f, r0 = ph | 0, A = g.aA.array as Float32Array, X = m.instanceMatrix.array as Float32Array, o = i * 16, cs = Math.cos(s.r) * s.h, sn = Math.sin(s.r) * s.h;
      A[i * 3] = C.o + r0 % C.f; A[i * 3 + 1] = C.o + (r0 + 1) % C.f; A[i * 3 + 2] = ph - r0; X[o] = cs; X[o + 1] = 0; X[o + 2] = -sn; X[o + 3] = 0; X[o + 4] = 0; X[o + 5] = s.h; X[o + 6] = 0; X[o + 7] = 0; X[o + 8] = sn; X[o + 9] = 0; X[o + 10] = cs; X[o + 11] = 0; X[o + 12] = s.x; X[o + 13] = s.y; X[o + 14] = s.z; X[o + 15] = 1; this.col[s.tint].toArray(m.instanceColor!.array, i * 3); const L = g.aL.array as Float32Array, U = g.aD.array as Float32Array; for (let j = 0; j < 3; j++) { L[i * 3 + j] = s.l[j]; U[i * 3 + j] = s.l[j + 3]; } this.shown++; }
    for (const b of this.bodies) b.lod.forEach((m, k) => { const n = b.n[k], g = m.geometry.attributes; m.count = n; m.visible = n > 0; if (!n) return; for (const a of [m.instanceMatrix, m.instanceColor!, g.aA, g.aL, g.aD] as THREE.InstancedBufferAttribute[]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } });
  }
}
