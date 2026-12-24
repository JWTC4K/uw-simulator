/** The conifers of Mount Pilchuck, built bough by bough: old growth on flared, mossy feet, tall silver fir and hemlock, young hemlock with nodding tips, narrow subalpine fir with skirts to the ground, and grey snags.
 * Each kind has a close model, a lighter one, and a picture for the distance that is drawn from the close one when the mountain loads. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { Rng } from '../../world/types';
import { Mesh3, THROUGH, tex, wild } from './wild';

export interface Kind { /** Height it is built at, and how far the crown reaches. */ h: number; cr: number; wood: THREE.BufferGeometry; leaf: THREE.BufferGeometry; wood1: THREE.BufferGeometry; leaf1: THREE.BufferGeometry; /** Trunk radius at breast height. */ r: number }
/** Numbers of each kind in the list, for placing. */
export const OLD = [0, 1], TALL = [2, 3], YOUNG = [4, 5], SPIRE = [6, 7, 8], SNAG = [9];
export const COLS = 5, ROWS = 2;

type Spec = { h: number; r: number; /** Where living boughs begin, 0 to 1. */ from: number; /** Bough length low in the crown, and the shape of the crown towards the top. */ L: number; pow: number; /** Metres between whorls low and high. */ gap: number; per: number; pitch: number; droop: number; cell: number; wide: number; flare: number; dead: number; bark: number; bend?: number };
const SPECS: Spec[] = [
  { h: 46, r: .72, from: .36, L: 6.4, pow: .62, gap: 1.15, per: 5, pitch: .12, droop: .36, cell: 0, wide: .74, flare: 1.15, dead: 16, bark: 0 }, { h: 42, r: .62, from: .3, L: 6, pow: .7, gap: 1.05, per: 5, pitch: .2, droop: .5, cell: 1, wide: .72, flare: 1, dead: 20, bark: 1 },
  { h: 28, r: .3, from: .24, L: 3.8, pow: .75, gap: .8, per: 5, pitch: .05, droop: .3, cell: 2, wide: .74, flare: .5, dead: 12, bark: 1 }, { h: 26, r: .27, from: .16, L: 4, pow: .8, gap: .8, per: 5, pitch: .16, droop: .5, cell: 1, wide: .76, flare: .5, dead: 10, bark: 1 },
  { h: 7, r: .07, from: .05, L: 1.7, pow: .85, gap: .34, per: 5, pitch: .22, droop: .5, cell: 1, wide: .8, flare: 0, dead: 0, bark: 1, bend: .35 }, { h: 5, r: .05, from: .04, L: 1.45, pow: .8, gap: .3, per: 5, pitch: .1, droop: .3, cell: 2, wide: .82, flare: 0, dead: 0, bark: 1 },
  { h: 9, r: .11, from: .02, L: 1.55, pow: .9, gap: .3, per: 6, pitch: -.16, droop: .24, cell: 2, wide: .86, flare: .1, dead: 0, bark: 1 }, { h: 8, r: .1, from: .02, L: 1.8, pow: .75, gap: .32, per: 6, pitch: -.1, droop: .3, cell: 2, wide: .84, flare: .1, dead: 0, bark: 1 }, { h: 7, r: .12, from: .03, L: 1.75, pow: .7, gap: .34, per: 6, pitch: .1, droop: .4, cell: 0, wide: .84, flare: .1, dead: 0, bark: 1 },
  { h: 9, r: .13, from: 2, L: 0, pow: 1, gap: 1, per: 0, pitch: 0, droop: 0, cell: 3, wide: .6, flare: .1, dead: 26, bark: 1 },
];
/** One bough: a strip of needles that leaves the trunk, folds a little along its stem and hangs at the end. */
function bough(m: Mesh3, y: number, a: number, r0: number, L: number, wd: number, pitch: number, droop: number, cell: number, rows: number, shade: number, tint: number, bx: number, bz: number) {
  const ca = Math.cos(a), sa = Math.sin(a), rowsN = rows + 1, ids: number[] = [], u0 = cell / 4 + .004, uw = .242, fold = rows > 2 ? .16 : .1;
  for (let j = 0; j < rowsN; j++) { const t = j / rows, d = r0 + t * L * Math.cos(pitch), yy = y + Math.sin(pitch) * L * t - droop * L * t * t, dy = Math.sin(pitch) - 2 * droop * t, up = 1 / Math.hypot(1, dy);
    for (let i = 0; i < 3; i++) { const s = i - 1, sx = -sa * s * wd * .5, sz = ca * s * wd * .5, lit = (.34 + .66 * Math.pow(t, .7)) * shade * (i === 1 ? .86 : 1); let nx = ca * .5 + -sa * s * .4 - ca * dy * .3, ny = .72 * up, nz = sa * .5 + ca * s * .4 - sa * dy * .3; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      ids.push(m.v(bx + ca * d + sx, yy - Math.abs(s) * wd * fold, bz + sa * d + sz, nx, ny, nz, u0 + uw * (i / 2), 1 - t * .985 - .008, lit * (1 + tint * .1), lit, lit * (1 - tint * .12), t * L)); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < 2; i++) { const o = j * 3 + i; m.q(ids[o], ids[o + 1], ids[o + 4], ids[o + 3]); }
}
function trunk(m: Mesh3, s: Spec, R: Rng, sides: number, rings: number) {
  const top = s.dead && s.from > 1 ? s.h * .96 : s.h * .97, ph = R.n() * 6.28, lob = 3 + R.i(3); let prev: number[] = [];
  const ys = [0]; if (s.flare && rings > 5) ys.push(.18, .45, .9, 1.6, 2.8); else ys.push(1.2); for (let i = 1; i <= rings; i++) ys.push(3 + (top - 3) * i / rings); const Y = [...new Set(ys.filter(y => y <= top))].sort((a, b) => a - b), rep = Math.max(1, Math.round(s.r * 6.283 / 1.1));
  Y.forEach((y, j) => { const k = y / top, rr = s.r * (1 - k) ** .82 + .012, fl = s.flare * Math.exp(-y * 1.7) * s.r, row: number[] = [], bx = bend(s, k) * s.h * .03; for (let i = 0; i <= sides; i++) { const q = i / sides * 6.283, lobe = Math.max(0, Math.sin(q * lob + ph)) ** 1.5, r = rr + fl * (.35 + 1.1 * lobe) + s.r * .05 * Math.sin(q * 7 + y), c = Math.cos(q), n = Math.sin(q), moss = Math.min(1, Math.exp(-y * (s.flare > .3 ? .42 : 1.6)) * (.75 + .5 * Math.sin(q * 2 + ph)) + (s.flare > .3 ? .22 * Math.max(0, Math.sin(q + ph)) * Math.max(0, 1 - y / 14) : 0)), l = .82 + .18 * Math.sin(q * 3 + y); row.push(m.v(bx + c * r, y - (y === 0 ? .7 : 0), n * r, c, fl * .5, n, i / sides * rep, y / 3.4, l, l, l, moss)); } if (j) for (let i = 0; i < sides; i++) m.q(prev[i], row[i], row[i + 1], prev[i + 1]); prev = row; });
}
const bend = (s: Spec, k: number) => (s.bend ?? .1) * k * k * k;
function make(s: Spec, seed: number): Kind {
  const build = (lod: 0 | 1) => { const R = new Rng(seed), w = new Mesh3(), l = new Mesh3(); trunk(w, s, R, lod ? 6 : s.r > .4 ? 18 : 9, lod ? 3 : 7); let y = s.h * s.from, a = R.n() * 6.28;
    while (y < s.h * .985) { const k = Math.max(0, (y / s.h - s.from) / (1 - s.from)), len = s.L * ((1 - k) ** s.pow) * (k < .12 && s.from > .1 ? .6 + k * 3.3 : 1) + .22, gap = s.gap * (.45 + .55 * (1 - k)) * (lod ? 1.75 : 1), n = Math.max(3, s.per - (k > .85 ? 1 : 0)), r = s.r * (1 - y / s.h) ** .82, bx = bend(s, y / s.h) * s.h * .03;
      for (let i = 0; i < n; i++) { a += 6.283 / n + R.r(-.3, .3); const L = len * R.r(.72, 1.14); if (s.h > 20 && R.n() < .08) continue; bough(l, y + R.r(-.35, .35) * gap, a, r * .4, L, L * s.wide * (lod ? 1.28 : 1) * (len < 1 ? 1.15 : 1), s.pitch + k * .5 + R.r(-.1, .1), s.droop * R.r(.7, 1.25) * (1 - k * .5), s.cell, lod ? 2 : 4, .62 + .38 * k, R.r(-1, 1), bx, 0); }
      a += .7; y += gap; }
    // the leader, upright and thin
    if (s.from < 1) for (let i = 0; i < 2; i++) bough(l, s.h * .955, i * 1.57 + .3, -.04, s.h * .05 + .3, (s.h * .03 + .24), 1.45 - (s.bend ?? 0) * 1.6, .1, s.cell, 2, 1, 0, bend(s, 1) * s.h * .03, 0);
    const nd = lod ? s.dead >> 1 : s.dead; for (let i = 0; i < nd; i++) { const yy = s.from > 1 ? R.r(.18, .95) * s.h : R.r(.1, 1.12) * s.h * s.from, L = s.from > 1 ? R.r(.5, 1.7) * (1.25 - yy / s.h) : R.r(.9, 2.9) * (s.h > 40 ? 1.2 : .8); bough(l, yy, R.n() * 6.28, s.r * .3, L, L * .6, R.r(-.25, .15), .16, 3, 2, 1, 0, 0, 0); }
    return { w: w.geo(), l: l.geo() }; };
  const a = build(0), b = build(1); return { h: s.h, cr: s.L || 1.4, r: s.r, wood: a.w, leaf: a.l, wood1: b.w, leaf1: b.l };
}

export interface Firs { kinds: Kind[]; woodM: THREE.Material[]; leafM: THREE.Material; map: THREE.Texture; bark(i: number): number }
/** Makes every kind, its materials and the sheet of far pictures (COLS by ROWS, foot at the bottom, each cell as wide as half its height). */
export async function firs(): Promise<Firs> {
  const [boughs, b0, b0n, b1, b1n, moss] = await Promise.all([tex('boughs', true, false), tex('bark'), tex('bark_n'), tex('bark2'), tex('bark2_n'), tex('moss')]), kinds = SPECS.map((s, i) => make(s, 60 + i * 7));
  const woodM = [[b0, b0n], [b1, b1n]].map(([map, n], i) => wild(new THREE.MeshStandardMaterial({ map, roughness: .95, vertexColors: true, color: i ? '#c9c4bb' : '#d8c8b8' }), 'fir-bark', s => { s.uniforms.uBn = { value: n }; s.uniforms.uMoss = { value: moss };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;varying float vS;varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;vT=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*vec3(-normal.z,0.,normal.x));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;varying vec3 vT;uniform sampler2D uBn,uMoss;').replace('#include <map_fragment>', `vec4 bn=texture2D(uBn,vMapUv);vec3 bk=texture2D(map,vMapUv).rgb;float mk=smoothstep(.36,.6,vS*.9+(nn(vec2(vMapUv.x*7.,vW.y*3.))-.5)*.5+(bn.b-.5)*.3)*smoothstep(1420.,1250.,vW.y);vec3 mo=texture2D(uMoss,vec2(vMapUv.x*1.3,vMapUv.y*1.5)).rgb*vec3(1.05,.95,.8);diffuseColor.rgb*=mix(bk*(.6+bn.b*.75),mo,mk);`)
      .replace('#include <normal_fragment_maps>', '{vec2 t=(bn.xy*2.-1.)*(1.-mk*.5);vec3 B=normalize(cross(normal,vT));normal=normalize(normal+vT*t.x*1.1+B*t.y*1.1);}'); }));
  const leafM = wild(new THREE.MeshStandardMaterial({ map: boughs, alphaTest: .42, side: THREE.DoubleSide, roughness: .86, vertexColors: true, color: '#dfe6d6' }), 'fir-leaf', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 o=instanceMatrix[3].xyz;vH=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453);float ph=o.x*.31+o.z*.23,g=uGust*(.55+.45*sin(uTime*.31+ph*.2));transformed.y+=sin(uTime*1.7+ph+position.x*.9+position.y*.6)*aS*.018*g;transformed.xz+=vec2(sin(uTime*.8+ph),cos(uTime*.67+ph))*position.y*position.y*.00016*g+sin(uTime*2.3+position.zx*1.3+ph)*aS*.010*g;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(1.12,1.04,.78),vec3(.78,.94,.98),vH)*(.86+.28*fract(vH*7.3));').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=.1;material.specularColor*=.4;').replace('#include <emissivemap_fragment>', THROUGH(.15)); });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: boughs, alphaTest: .42, side: THREE.DoubleSide }); (leafM as THREE.Material & { dm?: THREE.Material }).dm = depth;
  return { kinds, woodM, leafM, map: pictures(kinds, boughs, [b0, b1]), bark: i => SPECS[i].bark };
}
/** Draws each kind from the side, unlit, onto one sheet with clean mip levels. */
function pictures(kinds: Kind[], boughs: THREE.Texture, barks: THREE.Texture[]) {
  const CW = 256, CH = 512, rt = new THREE.WebGLRenderTarget(CW * COLS, CH * ROWS, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.25, .25, 1, 0, -40, 40), r = G.r;
  const leaf = new THREE.MeshBasicMaterial({ map: boughs, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true }), was = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), tm = r.toneMapping, sh = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0x2c3a22, 0); r.clear(); rt.scissorTest = true;
  kinds.forEach((k, i) => { const g = new THREE.Group(), a = new THREE.Mesh(k.wood, new THREE.MeshBasicMaterial({ map: barks[SPECS[i].bark], vertexColors: true, color: '#b3ab9e' })), b = new THREE.Mesh(k.leaf, leaf); g.add(a, b); g.scale.setScalar(1 / (k.h * 1.03)); sc.add(g); const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH; rt.viewport.set(x, y, CW, CH); rt.scissor.set(x + 1, y, CW - 2, CH - 1); r.setRenderTarget(rt); r.autoClear = false; r.render(sc, cam); sc.remove(g); });
  r.autoClear = true; rt.scissorTest = false; rt.viewport.set(0, 0, CW * COLS, CH * ROWS); r.setRenderTarget(was); r.setClearColor(col, al); r.toneMapping = tm; r.shadowMap.autoUpdate = sh; rt.texture.anisotropy = 4; return rt.texture;
}
