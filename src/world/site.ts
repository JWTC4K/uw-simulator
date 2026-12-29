/** Pullman, Washington: the WSU campus from OpenStreetMap on surveyed ground, with the wheat hills around it under real aerial photographs.
 * It stands far away in the same world as UW and is only there while a mission needs it. The chunks come through the normal city streamer. */
import { still } from '../core/shed';
import * as THREE from 'three';
import { readGrid } from '../../server/grid.js';
import { Col } from './geo';
import { Kit, KM } from './kit';
import type { Landmark } from './landmarks';
import type { SiteGrids, Grid, Terrain, BData } from './types';

/** The middle of the WSU campus in world coordinates. */
export const SITE = { x: 30080, z: -30080 };
/** Buildings with a hand-made model here instead of the shape from the map: Martin Stadium. */
export const SITE_SKIP = [201258];
export interface SiteInfo { x: number; z: number; fine: Grid; hills: Grid; box: [number, number, number, number]; chunks: [number, number][]; names: { n: string; x: number; z: number; h: number }[] }
/** True for ground that belongs to Pullman. */
export const atSite = (x: number, z: number) => Math.abs(x - SITE.x) < 12000 && Math.abs(z - SITE.z) < 12000;

let got: Promise<{ info: SiteInfo; grids: SiteGrids; near: THREE.Texture; far: THREE.Texture }> | undefined;
/** Downloads everything but the chunks. Asking again gives the same copy. */
export function loadSite(r: THREE.WebGLRenderer) {
  return got ??= (async () => {
    const F = async (f: string) => { const q = await fetch('data/' + f); if (!q.ok) throw new Error(`Missing game data: ${f}`); return q; }, L = new THREE.TextureLoader(), ext = import.meta.env.DEV ? 'jpg' : 'webp';
    const [info, f, g, near, far] = await Promise.all([F('wsu.json').then(q => q.json() as Promise<SiteInfo>), F('wsu.bin').then(q => q.arrayBuffer()), F('wsu_hills.bin').then(q => q.arrayBuffer()), L.loadAsync(`data/wsu_near.${ext}`), L.loadAsync(`data/wsu_far.${ext}`)]);
    for (const t of [near, far]) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; r.initTexture(t); } return { info, grids: { fine: info.fine, f: readGrid(f), hills: info.hills, g: readGrid(g) }, near, far };
  })().catch(e => { got = undefined; throw e; });
}

/** The hills, and the campus itself as a photograph for the moments before its streets are built. Drawn in the far scene, behind everything local. */
export function hillMesh(info: SiteInfo, T: Terrain) {
  const H = info.hills, n = H.w, p = new Float32Array(n * H.h * 3), ix: number[] = [], [x0, z0, x1, z1] = info.box;
  for (let j = 0; j < H.h; j++) for (let i = 0; i < n; i++) { const x = H.x0 + (i + .5) * H.cell, z = H.z0 + (j + .5) * H.cell; p.set([x - SITE.x, T.at(x, z) - (x > x0 - 70 && x < x1 + 70 && z > z0 - 70 && z < z1 + 70 ? 3 : 0), z - SITE.z], (j * n + i) * 3); }
  for (let j = 0; j + 1 < H.h; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const S2 = (v: number) => (v - 0).toFixed(1);
export function hillMat(info: SiteInfo, near: THREE.Texture, far: THREE.Texture, u: Record<string, THREE.IUniform>) {
  const [x0, z0, x1, z1] = info.box, H = info.hills;
  return new THREE.ShaderMaterial({ uniforms: { ...u, sN: { value: near }, sF: { value: far } }, vertexShader: 'varying vec3 w,nr,l;void main(){l=position;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;nr=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 w,nr,l;uniform sampler2D sN,sF;uniform vec3 haze,sunC,ambC,sun;uniform float fogD,flash;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 a=(l.xz-vec2(${S2(x0 - SITE.x)},${S2(z0 - SITE.z)}))/vec2(${S2(x1 - x0)},${S2(z1 - z0)}),b=(l.xz-vec2(${S2(H.x0 - SITE.x)},${S2(H.z0 - SITE.z)}))/${S2(H.w * H.cell)};vec2 e=abs(a-.5);float k=1.-smoothstep(.488,.499,max(e.x,e.y));
 vec3 c=mix(texture2D(sF,b).rgb,texture2D(sN,a).rgb,k);float d=length(w-cameraPosition),L=dot(c,vec3(.3,.5,.2));c=mix(vec3(L),c,.9)*vec3(.6,.6,.56);c*=.82+.36*mix(.5,n(l.xz*.06)*.6+n(l.xz*.31)*.4,1.-smoothstep(400.,2600.,d));
 vec3 N=normalize(nr);c*=sunC*max(dot(N,sun),0.)*.32+ambC*(.55+.45*N.y)+flash*vec3(.5,.55,.8);float f=1.-exp(-pow(d*fogD*.62,2.));gl_FragColor=vec4(mix(c,haze,clamp(f,0.,.97)),1.);}` });
}
/** The aerial photographs the streamed ground fades into from far off. */
export const SITE_PHOTO = (info: SiteInfo) => { const [x0, z0, x1, z1] = info.box; return `uniform sampler2D pN;vec3 photo(vec2 p){vec3 c=texture2D(pN,(p-vec2(${S2(x0)},${S2(z0)}))/vec2(${S2(x1 - x0)},${S2(z1 - z0)})).rgb;float l=dot(c,vec3(.3,.5,.2));return min(mix(vec3(l),c,1.12)*vec3(1.3,1.22,.98),vec3(.86));}`; };

// ---------------- what the map cannot describe
const CRIMSON = '#8f1d2c', GREY = '#5e6a71', BRICK = '#8a4a39', STONE = '#b9b2a2';
function sign(text: string, w: number, h: number, o: { bg?: string; fg?: string; glow?: number; font?: number } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d')!; x.fillStyle = o.bg ?? CRIMSON; x.fillRect(0, 0, c.width, c.height); x.fillStyle = o.fg ?? '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${c.height * (o.font ?? .72)}px 'Bricolage Grotesque Variable',system-ui`; x.fillText(text, 512, c.height * .54, 960);
  const t = still(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.glow ?? .25 }));
}
function face() { // a clock face that can be read from across campus
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#f6eed8'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.strokeStyle = '#2a2522'; x.lineWidth = 8; x.stroke(); x.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; x.lineWidth = i % 3 ? 6 : 13; x.beginPath(); x.moveTo(128 + Math.sin(a) * 94, 128 - Math.cos(a) * 94); x.lineTo(128 + Math.sin(a) * 112, 128 - Math.cos(a) * 112); x.stroke(); } const hand = (a: number, l: number, w: number) => { x.lineWidth = w; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); x.stroke(); }; hand(5.35, 56, 14); hand(.95, 88, 9);
  const t = still(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffdf9e', emissiveMap: t, emissiveIntensity: .85, transparent: true, alphaTest: .5 });
}
/** Bryan Hall's clock tower: a square brick shaft, an open belfry with arches, four lit clocks and a steep cap. Its base comes out of the hall's east front. */
function tower(T: Terrain): Landmark {
  const x = SITE.x - 131, z = SITE.z - 51, g = new THREE.Group(), k = new Kit(), y0 = T.at(x, z) - 1.2, W = 7.4, H = 34, col = new Col(); g.position.set(x, y0, z); const b = { c: BRICK, g: .9 }, s = { c: STONE, g: .85 };
  k.box(W + .7, 3.2, W + .7, { p: [0, 1.6, 0], ...s }); k.box(W, H - 9, W, { p: [0, (H - 9) / 2, 0], ...b }); for (const a of [-1, 1]) for (const c of [-1, 1]) k.box(1.3, H, 1.3, { p: [a * (W / 2 - .3), H / 2, c * (W / 2 - .3)], ...b });
  for (const y of [3.2, 12.5, 22, 25]) k.box(W + .9, .45, W + .9, { p: [0, y, 0], ...s });
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, R = (px: number, py: number, pz: number): [number, number, number] => [Math.cos(a) * px + Math.sin(a) * pz, py, -Math.sin(a) * px + Math.cos(a) * pz];
    for (const t of [-1.35, 1.35]) { for (const y of [6, 9.4, 15.2, 18.8]) { k.box(1, 2.1, .12, { p: R(t, y, W / 2 + .03), r: [0, a, 0], c: '#20262c', g: .15, m: .3 }); k.box(1.3, .22, .3, { p: R(t, y - 1.15, W / 2 + .05), r: [0, a, 0], ...s }); } }
    // the belfry: three arched openings a side
    for (let i = -1; i <= 1; i++) { k.box(1.25, 3.7, .14, { p: R(i * 1.72, 29, W / 2 - .5), r: [0, a, 0], c: '#15181c', g: .9 }); k.cyl(.63, .63, .16, { p: R(i * 1.72, 30.85, W / 2 - .48), r: [Math.PI / 2, 0, a], c: '#15181c', g: .9 }, 18); }
    for (const i of [-.86, .86, -2.55, 2.55]) k.cyl(.16, .2, 4.4, { p: R(i, 29.1, W / 2 - .1), ...s }, 10); const m = new THREE.Mesh(new THREE.CircleGeometry(1.75, 40), clock ??= face()); m.position.set(...R(0, 23.5 - .0, W / 2 + .5)); m.rotation.y = a; g.add(m); k.tor(1.82, .14, { p: R(0, 23.5, W / 2 + .46), r: [0, a, 0], ...s }); k.box(4.2, 4, .5, { p: R(0, 23.5, W / 2 + .18), r: [0, a, 0], ...b }); }
  k.box(W, 9, W - 1.4, { p: [0, H - 4.5, 0], c: '#3b2a25', g: .95 }); k.box(W + 1.3, .7, W + 1.3, { p: [0, H, 0], ...s }); k.box(W + .7, .5, W + .7, { p: [0, H + .6, 0], ...s }); k.cyl(.05, (W + 1) * .72, 8.4, { p: [0, H + 4.9, 0], r: [0, Math.PI / 4, 0], c: '#4d5a52', g: .6, m: .3 }, 4); k.cyl(.05, .09, 3.4, { p: [0, H + 10.4, 0], c: '#c9a23c', g: .3, m: .8 }, 8); k.sph(.3, { p: [0, H + 9.4, 0], c: '#c9a23c', g: .3, m: .8 });
  const o = new THREE.Mesh(k.geo(), KM); o.castShadow = o.receiveShadow = true; g.add(o); col.box(x, y0, z, W + .4, H + 1, W + .4, 1, 0); return { name: 'wsu-bryan', x, z, r: 6, obj: g, col, far: 2600 };
}
let clock: THREE.MeshStandardMaterial | undefined;
/** Martin Stadium: the mapped outline filled with raked crimson seating around the mapped field, a press box, light towers, goal posts and a scoreboard. */
function stadium(T: Terrain, b: { p: number[]; h: number[] }): Landmark {
  const cx = SITE.x + 211, cz = SITE.z - 103, y0 = T.at(cx, cz), g = new THREE.Group(), k = new Kit(), col = new Col(), N = 128, R = 24; g.position.set(cx, y0, cz);
  const hit = (P: number[], a: number) => { const dx = Math.cos(a), dz = Math.sin(a); let m = 0; for (let i = 0, n = P.length / 2; i < n; i++) { const ax = P[i * 2] - cx, az = P[i * 2 + 1] - cz, bx = P[(i + 1) % n * 2] - cx, bz = P[(i + 1) % n * 2 + 1] - cz, ex = bx - ax, ez = bz - az, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue; const t = (ax * ez - az * ex) / D, u = (ax * dz - az * dx) / D; if (t > 0 && u >= 0 && u <= 1) m = Math.max(m, t); } return m; };
  // even steps along the edge of the field rather than even angles, so seats keep one width
  const ins: [number, number][] = []; { const n = b.h.length / 2, L: number[] = [0]; for (let i = 0; i < n; i++) L.push(L[i] + Math.hypot(b.h[(i + 1) % n * 2] - b.h[i * 2], b.h[(i + 1) % n * 2 + 1] - b.h[i * 2 + 1])); for (let j = 0; j < N; j++) { const s = j / N * L[n]; let i = 0; while (L[i + 1] < s) i++; const u = (s - L[i]) / (L[i + 1] - L[i] || 1), e = (i + 1) % n; ins.push([b.h[i * 2] + (b.h[e * 2] - b.h[i * 2]) * u - cx, b.h[i * 2 + 1] + (b.h[e * 2 + 1] - b.h[i * 2 + 1]) * u - cz]); } }
  const row = ins.map(([x, z]) => { const a = Math.atan2(z, x), d = Math.hypot(x, z), o = Math.max(d + 7, Math.min(d + 34, hit(b.p, a))); return { x: Math.cos(a), z: Math.sin(a), d, o, h: 1.5 + Math.min(1, (o - d) / 30) * 11.5 }; });
  const pos: number[] = [], nor: number[] = [], cl: number[] = [], K: number[] = [], C = new THREE.Color(), tri = (q: number[][], n: number[], c: string, r = .8) => { C.set(c); for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); nor.push(...n); cl.push(C.r, C.g, C.b); K.push(r, 0, 0); } };
  for (let i = 0; i < N; i++) { const A = row[i], B = row[(i + 1) % N], at = (q: typeof A, f: number, y: number) => [q.x * (q.d + (q.o - q.d) * f), y, q.z * (q.d + (q.o - q.d) * f)], inn = [-(A.x + B.x) / 2, 0, -(A.z + B.z) / 2], aisle = i % 8 === 0;
    tri([at(A, 0, -1), at(B, 0, -1), at(B, 0, 1.5), at(A, 0, 1.5)], inn, i % 16 < 8 ? CRIMSON : '#cfcac0'); col.quad(...[at(A, 0, -1), at(B, 0, -1), at(B, 0, 1.5), at(A, 0, 1.5)] as [V3, V3, V3, V3]); col.quad(...[at(A, 0, 1.5), at(B, 0, 1.5), at(B, 1, B.h), at(A, 1, A.h)] as [V3, V3, V3, V3]);
    for (let r = 0; r < R; r++) { const f0 = r / R, f1 = (r + 1) / R, ya = 1.5 + (A.h - 1.5) * f1, yb = 1.5 + (B.h - 1.5) * f1, pa = 1.5 + (A.h - 1.5) * f0, pb = 1.5 + (B.h - 1.5) * f0, c = aisle ? '#a9a59c' : r === 11 || r === 12 ? '#8e8b84' : (i / 8 | 0) % 4 === 2 ? GREY : CRIMSON; tri([at(A, f0, pa), at(B, f0, pb), at(B, f0, yb), at(A, f0, ya)], inn, aisle ? '#8d897f' : '#5d1620'); tri([at(A, f0, ya), at(B, f0, yb), at(B, f1, yb), at(A, f1, ya)], [0, 1, 0], c, .6); }
    tri([at(B, 1, -7), at(A, 1, -7), at(A, 1, A.h + 1.2), at(B, 1, B.h + 1.2)], [-inn[0], 0, -inn[2]], i % 4 === 0 ? '#8f8a80' : '#a7a29a', .9); tri([at(A, 1, A.h), at(B, 1, B.h), at(B, 1, B.h + 1.2), at(A, 1, A.h + 1.2)], inn, '#a7a29a', .9); col.quad(...[at(B, 1, -7), at(A, 1, -7), at(A, 1, A.h + 1.2), at(B, 1, B.h + 1.2)] as [V3, V3, V3, V3]);
  }
  { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); q.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); const m = new THREE.Mesh(q, BOWL); m.castShadow = m.receiveShadow = true; g.add(m); }
  // press box over the south stand
  k.box(58, 5.4, 7, { p: [4, 16.4, 74], c: '#d4d0c6', g: .8 }); k.box(56, 2.3, .2, { p: [4, 16.8, 70.4], c: '#1c262e', g: .1, m: .4 }); k.box(60, .5, 9, { p: [4, 19.3, 73.4], c: '#7d7f7d', g: .6 }); for (let i = -4; i <= 4; i++) k.box(.5, 15, .5, { p: [4 + i * 7, 7, 76], c: '#9a968c', g: .9 });
  { const m = sign('MARTIN STADIUM', 34, 2.6); m.position.set(4, 20.9, 70.2); m.rotation.y = Math.PI; g.add(m); k.box(34.4, 3, .3, { p: [4, 20.9, 70.45], c: '#2b2d30', g: .5, m: .5 }); }
  for (const [x, z] of [[-52, -62], [56, -62], [-52, 70], [60, 70]]) { k.cyl(.35, .6, 38, { p: [x, 19, z], c: '#9aa0a4', g: .4, m: .7 }, 10); const a = Math.atan2(-x, -z); k.box(8, 4.4, .5, { p: [x, 37, z], r: [.35, a, 0], c: '#4c5054', g: .5, m: .5 }); for (let i = 0; i < 12; i++) { const u = (i % 4 - 1.5) * 1.9, v = ((i / 4 | 0) - 1) * 1.35, n = new THREE.Vector3(u, v, .34).applyEuler(new THREE.Euler(.35, a, 0, 'YXZ')); k.cyl(.6, .6, .14, { p: [x + n.x, 37 + n.y, z + n.z], r: [Math.PI / 2 + .35, a, 0], c: '#fff6df', g: .3, e: -6 }, 12); } col.box(cx + x - cx, -2, z, 1, 38, 1, 1, 0); }
  for (const s of [-1, 1]) { const x = s * 55.5, c = { c: '#f2c230', g: .35, m: .2 }; k.cyl(.12, .12, 3.1, { p: [x + s * 1.2, 1.5, 0], ...c }); k.cyl(.1, .1, 1.3, { p: [x + s * .6, 3.05, 0], r: [0, 0, Math.PI / 2], ...c }); k.cyl(.09, .09, 5.7, { p: [x, 3.05, 0], r: [Math.PI / 2, 0, 0], ...c }); for (const e of [-1, 1]) k.cyl(.07, .07, 9, { p: [x, 7.5, e * 2.82], ...c }); }
  { const x = 74; for (const z of [-9, 9]) k.box(1, 17, 1, { p: [x + 2, 8, z], c: '#53585c', g: .5, m: .5 }); k.box(1.4, 11, 24, { p: [x + 2, 18, 0], c: '#23262a', g: .6, m: .4 }); const m = sign('WSU', 21, 7.4, { glow: 1.1, font: .9 }); m.position.set(x + 1.2, 18.8, 0); m.rotation.y = -Math.PI / 2; g.add(m); const n = sign('COUGS  7     DAWGS  0', 21, 1.9, { bg: '#111', fg: '#ffb23e', glow: 1.3 }); n.position.set(x + 1.2, 13.9, 0); n.rotation.y = -Math.PI / 2; g.add(n); }
  const o = new THREE.Mesh(k.geo(), KM); o.castShadow = o.receiveShadow = true; g.add(o); const v = col.v as number[]; for (let i = 0; i < v.length; i += 3) { v[i] += cx; v[i + 1] += y0; v[i + 2] += cz; } return { name: 'wsu-martin', x: cx, z: cz, r: 100, obj: g, col, far: 3000 };
}
type V3 = [number, number, number];
const BOWL = KM.clone(); BOWL.onBeforeCompile = KM.onBeforeCompile; BOWL.customProgramCacheKey = KM.customProgramCacheKey; BOWL.side = THREE.DoubleSide;
/** Beasley Coliseum's dark folded roof, which sits inside its concrete rim. */
function coliseum(T: Terrain): Landmark {
  const x = SITE.x + 388, z = SITE.z - 483, g = new THREE.Group(), k = new Kit(), y = 99 + 18.3; void T; g.position.set(x, y, z); k.cyl(30, 50, 7, { p: [0, 3.2, 0], r: [0, .38, 0], c: '#5d5750', g: .8 }, 8); k.cyl(29, 30.5, 1, { p: [0, 7, 0], r: [0, .38, 0], c: '#8d8578', g: .8 }, 8); for (let i = 0; i < 8; i++) { const a = .38 + Math.PI / 8 + i * Math.PI / 4; k.box(.9, 1, 21, { p: [Math.sin(a) * 40, 4.2, Math.cos(a) * 40], r: [.33, a, 0], c: '#8d8578', g: .8 }); }
  const o = new THREE.Mesh(k.geo(), KM); o.castShadow = o.receiveShadow = true; g.add(o); const col = new Col(); col.box(x, y - .5, z, 60, 7, 60, 1, 0); return { name: 'wsu-beasley', x, z, r: 60, obj: g, col, far: 2600 };
}
export async function siteLandmarks(T: Terrain): Promise<Landmark[]> {
  const c = await fetch('data/c/237_-236.json').then(r => r.json() as Promise<{ b: BData[] }>), b = c.b.find(q => q.i === SITE_SKIP[0]), L = [tower(T), coliseum(T)]; if (b?.h?.[0]) L.push(stadium(T, { p: b.p, h: b.h[0] })); return L;
}
