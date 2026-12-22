/** Everything that grows or lies on Mount Pilchuck: the conifer forest, its understory, fallen logs and stumps, mossy rocks, the talus up top, and the stones, roots and water bars of Trail #700.
 * Every tree on the mountain is always there as a billboard the GPU turns to face the camera; the ones near the camera are full models instead, with shadows.
 * The small things are placed once, from the aerial photograph, the survey and the map, along the corridor the hike and its shots use, and drawn only near the camera.
 * A tree whose crown the camera is inside is not drawn, so no shot looks through needles. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Rng } from '../world/types';
import { loadModel, type Model } from '../core/assets';
import { SHADOW_ONLY } from '../core/lod';

const V = THREE.Vector3, B = 64, key = (i: number, j: number) => i + '_' + j;
/** What the forest needs to know about the mountain. */
export interface Land {
  d: { x0: number; z0: number; cell: number; w: number; h: number; trail: [number, number][]; road: [number, number][]; rock: { k: string; p: [number, number][] }[] };
  ground(x: number, z: number): number; green(x: number, z: number): { l: number; g: number }; rocky(x: number, z: number): boolean;
  /** Distance to the trail (up to 200 m) and to the road (up to 80 m). */ gap(x: number, z: number): { t: number; r: number };
  /** True more than about 200 m from the trail and 80 m from the road: a quick test before gap. */ far(x: number, z: number): boolean;
  inLot(x: number, z: number): boolean; look: { x: number; z: number; y: number; yaw: number; deck: number; stair: { x: number; z: number } };
}
function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
/** Smooth value noise, 0 to 1. */
export function noise(x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), e = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; }
const fbm = (x: number, z: number) => noise(x, z) * .55 + noise(x * 2.1 + 17, z * 2.1) * .3 + noise(x * 4.3, z * 4.3 + 31) * .15;

/** A rough rock: an icosphere pushed in and out by noise, with a flattened bottom. Vertex colour carries moss on the upward faces when mossy. */
function rockGeo(seed: number, detail: number, flat: number, mossy: boolean) {
  const g = new THREE.IcosahedronGeometry(.5, detail), p = g.attributes.position as THREE.BufferAttribute, R = new Rng(seed), o = [R.r(0, 50), R.r(0, 50), R.r(0, 50)], v = new V(), seen = new Map<string, number>(), stretch = 1 + (seed % 3) * .14;
  // granite breaks along joints: a few cleaving planes give big flat faces and sharp edges
  const cuts: [THREE.Vector3, number][] = Array.from({ length: 7 }, () => [new V(R.r(-1, 1), R.r(-.5, 1), R.r(-1, 1)).normalize(), R.r(.26, .38)]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; let s = seen.get(k); if (s === undefined) { s = .7 + fbm(v.x * 2.2 + o[0], v.z * 2.2 + v.y * 1.7 + o[1]) * .58 + noise(v.y * 6 + o[2], v.x * 6) * .07; seen.set(k, s); } v.multiplyScalar(s); if (!mossy) for (const [cn, cd] of cuts) { const e = v.dot(cn) - cd; if (e > 0) v.addScaledVector(cn, -e); } v.y *= flat; if (v.y < -.12) v.y = -.12 + (v.y + .12) * .25; p.setXYZ(i, v.x * stretch, v.y, v.z); }
  g.translate(0, .1, 0); g.computeVertexNormals(); const n = g.attributes.normal as THREE.BufferAttribute, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const up = Math.max(0, n.getY(i)), m = mossy ? THREE.MathUtils.smoothstep(up, .3, .75) * (.55 + noise(p.getX(i) * 6, p.getZ(i) * 6) * .45) : 0; c[i * 3] = 1 - m * .62; c[i * 3 + 1] = 1 - m * .3; c[i * 3 + 2] = 1 - m * .76; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/** Stone sampled from three sides in world space, so no rock shows a stretched seam, with its relief from the normal map and pale lichen in spots. */
function stoneMat(map: THREE.Texture, nrm: THREE.Texture, lichen: number) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .93, vertexColors: true, color: lichen > 0 ? '#aeaeab' : '#c4bfb6' });
  m.onBeforeCompile = s => {
    s.uniforms.uN = { value: nrm };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{mat4 mm=modelMatrix;\n#ifdef USE_INSTANCING\nmm=mm*instanceMatrix;\n#endif\nvWp=(mm*vec4(transformed,1.)).xyz;vWn=normalize(mat3(mm)*objectNormal);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform sampler2D uN;float lh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <map_fragment>', `vec3 tw=pow(abs(vWn),vec3(4.));tw/=tw.x+tw.y+tw.z;vec3 q=vWp*.45;vec3 st=texture2D(map,q.zy).rgb*tw.x+texture2D(map,q.xz).rgb*tw.y+texture2D(map,q.xy).rgb*tw.z;st=mix(vec3(dot(st,vec3(.33))),st,.4);
 float li=smoothstep(.62,.74,ln(vWp.xz*7.+vWp.y*5.))*smoothstep(.35,.6,ln(vWp.xz*.9+vWp.y*.7))*${lichen.toFixed(2)};vec3 sc=mix(st,st*vec3(1.02,1.06,.86)+vec3(.05,.06,.02),li*.4);diffuseColor.rgb*=sc*1.2;`)
      .replace('#include <normal_fragment_maps>', `{vec2 a=texture2D(uN,q.zy).xy*2.-1.,b=texture2D(uN,q.xz).xy*2.-1.,c=texture2D(uN,q.xy).xy*2.-1.;vec3 nw=normalize(normalize(vWn)+(vec3(0.,a.y,a.x)*tw.x+vec3(b.x,0.,b.y)*tw.y+vec3(c.x,c.y,0.)*tw.z)*.9);normal=normalize((viewMatrix*vec4(nw,0.)).xyz);}`);
  }; m.customProgramCacheKey = () => 'pk-stone' + lichen; return m;
}
/** A fallen log, a stump or a surface root, with moss on top and pale cut wood at the ends (vertex colour). */
function woodGeo(kind: 'log' | 'stump' | 'root') {
  let g: THREE.BufferGeometry;
  if (kind === 'log') { g = new THREE.CylinderGeometry(1, 1.08, 1, 12, 6, false); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = 1 + Math.sin(y * 9 + p.getX(i) * 3) * .04; p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); } g.rotateZ(Math.PI / 2); }
  else if (kind === 'stump') { g = new THREE.CylinderGeometry(.46, .66, 1, 12, 2, false); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) if (p.getY(i) > .49) p.setY(i, .5 + p.getX(i) * .16 + Math.sin(p.getZ(i) * 9) * .03); g.translate(0, .5, 0); }
  else { const c = new THREE.CatmullRomCurve3([new V(-1, -.07, 0), new V(-.55, .03, .07), new V(0, .07, -.03), new V(.55, .03, .06), new V(1, -.07, 0)]); g = new THREE.TubeGeometry(c, 16, .055, 6, false); }
  g.computeVertexNormals(); const n = g.attributes.normal as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const cut = kind === 'log' ? Math.abs(n.getX(i)) > .9 : kind === 'stump' ? n.getY(i) > .8 : false, moss = kind === 'root' ? 0 : THREE.MathUtils.smoothstep(n.getY(i), .15, .8) * (.55 + noise(p.getX(i) * 3, p.getZ(i) * 3) * .45);
    c.set(cut ? [1.6, 1.3, 1] : [1 - moss * .55, 1 - moss * .18, 1 - moss * .74], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
/** A clump of grass and sedge: three crossed cards. */
function grassGeo() {
  const P: number[] = [], Uv: number[] = [], N: number[] = [], I: number[] = []; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, cx = Math.cos(a) * .5, cz = Math.sin(a) * .5, o = P.length / 3; P.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); Uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) N.push(0, 1, 0); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
function grassTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, R = new Rng(5); x.lineCap = 'round';
  for (let i = 0; i < 80; i++) { const bx = R.r(8, 120), h = R.r(50, 124), lean = R.r(-20, 20); x.strokeStyle = `hsl(${R.r(62, 92)},${R.r(28, 48)}%,${R.r(28, 55)}%)`; x.lineWidth = R.r(1.4, 3); x.beginPath(); x.moveTo(bx, 128); x.quadraticCurveTo(bx + lean * .3, 128 - h * .6, bx + lean, 128 - h); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** One kind of thing on the floor. vars: the variants, each a set of meshes drawn together. Each item: x, y, z, scale, yaw, pitch, length, tint. */
type Layer = { vars: THREE.InstancedMesh[][]; max: number; R: number; data: Map<string, number[]> };
const ST = 8;

export class Forest {
  root = new THREE.Group();
  /** Every tree: x, y, z, height, crown radius, type (3 or 4 in the shared tree set). */ private T!: Float32Array; private tb = new Map<string, number[]>();
  private uNear = { value: 92 }; private near: { full: THREE.InstancedMesh[]; mid: THREE.InstancedMesh[]; sh: THREE.InstancedMesh[]; cr: number }[] = [];
  private L: Record<string, Layer> = {}; private last = new V(1e9, 0, 1e9); private lastT = new V(1e9, 0, 1e9); private lastF = new V(1e9, 0, 1e9); private bodies = new Map<string, RAPIER.Collider[]>();
  constructor(private land: Land) { }
  /** Lets a frame through now and then, so building the forest never freezes the game. */
  private t0 = 0; private async breathe() { if (performance.now() - this.t0 > 30) { await new Promise(r => setTimeout(r, 0)); this.t0 = performance.now(); } }

  async build() {
    const tl = new THREE.TextureLoader(), tex = async (n: string, srgb = true) => { const t = await tl.loadAsync(`assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const [stone, stoneN, bark, fern, ...shrubs] = await Promise.all([tex('stone'), tex('stone_n', false), tex('bark'), loadModel('fern_02'), loadModel('shrub_01'), loadModel('shrub_02'), loadModel('shrub_03'), loadModel('shrub_04')]);
    await this.trees(); this.billboards(); this.nearTrees(); await this.breathe();
    const im = (g: THREE.BufferGeometry, m: THREE.Material, max: number, cast: boolean) => { const q = new THREE.InstancedMesh(g, m, max); q.castShadow = cast; q.receiveShadow = true; q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); q.count = 0; q.frustumCulled = false; this.root.add(q); return q; };
    const model = (md: Model, max: number, cast: boolean) => { const k = 1 / Math.max(md.size.x, md.size.y, md.size.z); return md.parts.map(p => { const g = p.g.clone(); g.scale(k, k, k); g.translate(0, -md.min.y * k, 0); return im(g, p.m, max, cast); }); };
    const layer = (name: string, vars: THREE.InstancedMesh[][], max: number, R: number) => { this.L[name] = { vars, max, R, data: new Map() }; };
    layer('fern', [model(fern, 9000, false)], 9000, 58);
    layer('salal', [model(shrubs[0], 2400, true), model(shrubs[1], 2400, true)], 2400, 65);
    layer('berry', [model(shrubs[2], 2400, false), model(shrubs[3], 2400, false)], 2400, 80);
    const gm = new THREE.MeshStandardMaterial({ map: grassTex(), alphaTest: .45, side: THREE.DoubleSide, roughness: 1 }); layer('grass', [[im(grassGeo(), gm, 14000, false)]], 14000, 70);
    const wm = new THREE.MeshStandardMaterial({ map: bark, vertexColors: true, roughness: 1, color: '#a8998a' });
    layer('log', [[im(woodGeo('log'), wm, 1400, true)]], 1400, 220); layer('stump', [[im(woodGeo('stump'), wm, 900, true)]], 900, 170); layer('root', [[im(woodGeo('root'), wm, 2000, false)]], 2000, 70);
    const sm = stoneMat(stone, stoneN, 0), lm = stoneMat(stone, stoneN, 1);
    layer('moss', [0, 1, 2].map(v => [im(rockGeo(50 + v, 1, .7, true), sm, 2000, true)]), 2000, 130);
    layer('talus', [0, 1, 2, 3, 4].map(v => [im(rockGeo(31 + v, 2, [.75, .55, .9, .65, .8][v], false), lm, 9000, true)]), 9000, 380);
    layer('pebble', [0, 1].map(v => [im(rockGeo(70 + v, 1, .45, false), lm, 4000, false)]), 4000, 110);
    await this.place();
  }
  /** Shade on the forest floor from every crown, two metres a pixel, laid like the aerial photograph (u east, v north). */
  async shade() {
    const { d } = this.land, k = .5, W = Math.ceil((d.w - 1) * d.cell * k), H = Math.ceil((d.h - 1) * d.cell * k), A = new Float32Array(W * H).fill(1), T = this.T, top = d.z0 + (d.h - 1) * d.cell;
    for (let i = 0; i < T.length; i += 6) { if ((i & 0x3fff) === 0) await this.breathe(); const r = Math.max(1.5, T[i + 4] * 1.25) * k, r2 = 1 / (r * r), cx = (T[i] - d.x0) * k, cy = (top - T[i + 2]) * k, x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) { const dy = (y - cy) * (y - cy), row = y * W; for (let x = x0; x <= x1; x++) { const q = ((x - cx) * (x - cx) + dy) * r2; if (q < 1) A[row + x] *= .5 + .5 * q; } } }
    const out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = A[i] * 255;
    const t = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }

  // ---------------- trees
  private async trees() {
    const { d } = this.land, R = new Rng(700), SX = (d.w - 1) * d.cell, SZ = (d.h - 1) * d.cell, out: number[] = [], lx = this.land.look.x, lz = this.land.look.z;
    const add = (x: number, z: number, h: number, cr: number, ty: number) => { const k = key(Math.floor((x - d.x0) / B), Math.floor((z - d.z0) / B)); let l = this.tb.get(k); if (!l) this.tb.set(k, l = []); l.push(out.length / 6); out.push(x, this.land.ground(x, z) - .2, z, h, cr, ty); };
    const ok = (x: number, z: number, y: number, clear: number) => { if (y > 1600 || Math.hypot(x - lx, z - lz) < 16) return false; if (this.land.far(x, z)) return true; const g = this.land.gap(x, z); return g.t > clear && g.r > 6.5 && !this.land.inLot(x, z); };
    // the canopy: old Douglas fir and western hemlock low down, mountain hemlock thinning out towards the top
    const sp = 5.2; for (let z = d.z0 + 3; z < d.z0 + SZ - 3; z += sp) { await this.breathe(); for (let x = d.x0 + 3; x < d.x0 + SX - 3; x += sp) {
      const px = x + R.r(-2.4, 2.4), pz = z + R.r(-2.4, 2.4), c = this.land.green(px, pz), rock = this.land.rocky(px, pz), y = this.land.ground(px, pz);
      const forest = c.l < 74 ? 1 : c.l < 102 ? (102 - c.l) / 28 : 0, high = THREE.MathUtils.clamp((y - 1260) / 300, 0, 1), clump = fbm(px * .012, pz * .012), keep = rock ? .02 : forest * (1 - high * .6) * (.6 + clump * .7); if (R.n() > keep || !ok(px, pz, y, 2.3)) continue;
      const h = (y < 1100 ? R.r(26, 46) : y < 1300 ? R.r(18, 34) : R.r(6, 18)) * (1 - high * .3) * (.8 + clump * .35); add(px, pz, h, h * R.r(.12, .16), R.n() < (y < 1150 ? .55 : .25) ? 3 : 4);
    } }
    // young hemlock under the old trees, and subalpine fir in clumps on the open slopes up high
    for (let z = d.z0 + 5; z < d.z0 + SZ - 5; z += 8) { await this.breathe(); for (let x = d.x0 + 5; x < d.x0 + SX - 5; x += 8) {
      const px = x + R.r(-3.8, 3.8), pz = z + R.r(-3.8, 3.8), y = this.land.ground(px, pz); if (!ok(px, pz, y, 1.8)) continue; const c = this.land.green(px, pz), rock = this.land.rocky(px, pz);
      if (y < 1300 && c.l < 80) { if (R.n() < .5) add(px, pz, R.r(3, 13), R.r(.9, 2.2), 4); }
      else if (y > 1280 && !rock && fbm(px * .03, pz * .03) > .52 && R.n() < .7) { const n = 1 + R.i(4); for (let k = 0; k < n; k++) { const qx = px + R.r(-3, 3), qz = pz + R.r(-3, 3); if (ok(qx, qz, this.land.ground(qx, qz), 1.6)) add(qx, qz, R.r(1.8, 7) * Math.max(.3, 1 - (y - 1300) / 500), R.r(.7, 1.5), 4); } }
    } }
    this.T = new Float32Array(out);
  }
  private sx(i: number) { const T = this.T, h = T[i * 6 + 3], cr = this.near[T[i * 6 + 5] - 3].cr; return Math.min(h * 1.25, Math.max(T[i * 6 + 4], h * .13) / cr); }
  /** Every tree on the mountain as one billboard, uploaded once. The shader drops the ones near the camera, where the full models stand. */
  private billboards() {
    for (const t of [3, 4]) this.near[t - 3] = { full: [], mid: [], sh: [], cr: G.world.trees.part(t).cr };
    const base = G.world.trees.impostor, n = this.T.length / 6, g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); const cell = new Float32Array(n), u = this.uNear;
    const m = new THREE.MeshStandardMaterial({ map: base.map, alphaTest: .36, roughness: 1, envMapIntensity: .7, color: '#9aa698' }); // the colour tints the atlas: without it low sun turns the canopy lime
    m.onBeforeCompile = s => {
      s.uniforms.uNear = u;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;varying vec2 vQ;varying vec3 vC;').replace('#include <begin_vertex>', `vec3 wc=instanceMatrix[3].xyz;vC=wc;vec3 tc=normalize(vec3(cameraPosition.x-wc.x,0.,cameraPosition.z-wc.z));vec3 rt=vec3(tc.z,0.,-tc.x);float sx=instanceMatrix[0].x,sy=instanceMatrix[1].y;vec3 transformed=(rt*position.x*sx+vec3(0.,position.y*sy,0.));vQ=position.xy;`)
        .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(wc+transformed,1.);gl_Position=projectionMatrix*mvPosition;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(wc+transformed,1.);').replace('#include <defaultnormal_vertex>', 'vec3 wq=instanceMatrix[3].xyz;vec3 tq=normalize(vec3(cameraPosition.x-wq.x,.01,cameraPosition.z-wq.z));vec3 transformedNormal=normalize((viewMatrix*vec4(normalize(tq*.55+vec3(tq.z,0.,-tq.x)*position.x*1.2+vec3(0.,.3+position.y*.8,0.)),0.)).xyz);')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vec2(mod(aCell,3.),floor(aCell/3.))+vec2(position.x+.5,position.y))/vec2(3.,2.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;varying vec3 vC;uniform float uNear;')
        .replace('#include <map_fragment>', 'if(distance(vC.xz,cameraPosition.xz)<uNear)discard;vec4 tt=texture2D(map,vMapUv);tt.rgb/=max(tt.a,.3);vec3 tq=tt.rgb*(.55+.55*vQ.y);float tl=dot(tq,vec3(.3,.59,.11));diffuseColor=vec4(diffuse*mix(vec3(tl),tq,.6)*vec3(.82,.9,.85),tt.a);');
    }; m.customProgramCacheKey = () => 'pk-imp';
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1)); const q = new THREE.InstancedMesh(g, m, n), a = q.instanceMatrix.array as Float32Array, T = this.T;
    for (let i = 0; i < n; i++) { const o = i * 16; a.fill(0, o, o + 16); a[o] = this.sx(i); a[o + 5] = T[i * 6 + 3]; a[o + 10] = 1; a[o + 12] = T[i * 6]; a[o + 13] = T[i * 6 + 1]; a[o + 14] = T[i * 6 + 2]; a[o + 15] = 1; cell[i] = T[i * 6 + 5]; }
    q.frustumCulled = false; this.root.add(q);
  }
  /** Full trees near the camera: the whole model close up, half the needles further out, and a shadow from each. */
  private nearTrees() {
    for (const t of [3, 4]) { const p = G.world.trees.part(t), N = this.near[t - 3], mk = (g: THREE.BufferGeometry, m: THREE.Material, max: number, sh = false) => { const q = new THREE.InstancedMesh(g, m, max); q.count = 0; q.frustumCulled = false; q.castShadow = sh; q.receiveShadow = !sh; if (sh) q.layers.set(SHADOW_ONLY); this.root.add(q); return q; };
      N.full = [mk(p.wood, p.woodM, 500), mk(p.leaf, p.leafM, 500)]; N.mid = [mk(p.midWood, p.woodM, 2500), mk(p.midLeaf, p.leafM, 2500)]; N.sh = [mk(p.midWood, p.woodM, 2500, true), mk(p.midLeaf, p.leafM, 2500, true)]; }
  }
  /** Rebuilds the full trees round the camera. A crown the camera is in, a trunk right beside it, and a tree standing between the camera and what it looks at (f) are left out; their shadows stay. */
  private drawNear(c: THREE.Vector3, f: THREE.Vector3) {
    const { d } = this.land, T = this.T, R = this.uNear.value + 4, FULL = 40, bi = Math.floor((c.x - d.x0) / B), bj = Math.floor((c.z - d.z0) / B), n = Math.ceil(R / B), cnt = [[0, 0, 0], [0, 0, 0]], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V(), P = new V(), Y = new V(0, 1, 0), fx = f.x - c.x, fz = f.z - c.z, fl = fx * fx + fz * fz;
    for (let j = bj - n; j <= bj + n; j++) for (let i = bi - n; i <= bi + n; i++) { const L = this.tb.get(key(i, j)); if (!L) continue;
      for (const t of L) { const o = t * 6, dd = Math.hypot(T[o] - c.x, T[o + 2] - c.z); if (dd > R) continue; const ty = T[o + 5] - 3, N = this.near[ty], h = T[o + 3], sx = this.sx(t), k = cnt[ty]; Q.setFromAxisAngle(Y, (t * 1.7) % 6.283); M.compose(P.set(T[o], T[o + 1], T[o + 2]), Q, S.set(sx, h, sx));
        if (k[2] < 2500 && dd < 120) { for (const m of N.sh) m.setMatrixAt(k[2], M); k[2]++; }
        const crown = Math.max(1.6, sx * N.cr * 1.1), rel = c.y - T[o + 1]; if (rel < h + 1.5 && rel > -2 && dd < Math.max(1.3, crown * (rel > h * .2 ? 1 : .8))) continue;
        if (fl > 1) { const u = Math.max(0, Math.min(.96, ((T[o] - c.x) * fx + (T[o + 2] - c.z) * fz) / fl)), qx = c.x + fx * u, qz = c.z + fz * u, qy = c.y + (f.y - c.y) * u, y0 = T[o + 1]; if (u > 0 && Math.hypot(T[o] - qx, T[o + 2] - qz) < Math.max(1, crown * .85) && qy > y0 + .5 && qy < y0 + h) continue; }
        if (dd < FULL && k[0] < 500) { for (const m of N.full) m.setMatrixAt(k[0], M); k[0]++; } else if (k[1] < 2500) { for (const m of N.mid) m.setMatrixAt(k[1], M); k[1]++; } } }
    this.near.forEach((N, ty) => { const k = cnt[ty]; ([[N.full, k[0]], [N.mid, k[1]], [N.sh, k[2]]] as const).forEach(([L, c]) => { for (const m of L) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; } }); });
  }

  // ---------------- the forest floor, the rocks and the trail
  private put(name: string, x: number, z: number, s: number, yaw: number, pitch = 0, len = 1, tint = .5, sink = 0) { const { d } = this.land, k = key(Math.floor((x - d.x0) / B), Math.floor((z - d.z0) / B)), L = this.L[name].data; let a = L.get(k); if (!a) L.set(k, a = []); a.push(x, this.land.ground(x, z) - sink, z, s, yaw, pitch, len, tint); }
  private async place() {
    const { d } = this.land, R = new Rng(701), SX = (d.w - 1) * d.cell, SZ = (d.h - 1) * d.cell, lx = this.land.look.x, lz = this.land.look.z, gy = (x: number, z: number) => this.land.ground(x, z);
    const free = (x: number, z: number, t: number) => { if (Math.hypot(x - lx, z - lz) < 9) return false; if (this.land.far(x, z)) return true; const g = this.land.gap(x, z); return g.t > t && g.r > 3.5 && !this.land.inLot(x, z); };
    const slope = (x: number, z: number) => Math.hypot(gy(x + 1, z) - gy(x - 1, z), gy(x, z + 1) - gy(x, z - 1)) / 2;
    // the forest floor, on a fine grid in patches, along the corridor the hike and its shots use
    for (let z = d.z0 + 1; z < d.z0 + SZ - 1; z += 1.6) { await this.breathe(); for (let x = d.x0 + 1; x < d.x0 + SX - 1; x += 1.6) {
      const px = x + R.r(-.75, .75), pz = z + R.r(-.75, .75); if (this.land.far(px, pz)) continue; const g = this.land.gap(px, pz); if (g.t > 170 && g.r > 70) continue; const y = gy(px, pz); if (y > 1610 || !free(px, pz, .95)) continue;
      const c = this.land.green(px, pz), forest = c.l < 82, p = fbm(px * .05, pz * .05), r = R.n() / (g.t < 5 ? 1.7 : 1), t = R.n(), yaw = R.n() * 6.28;
      if (this.land.rocky(px, pz)) { if (r < .06) this.put('grass', px, pz, R.r(.25, .5), yaw, 0, 1, t); else if (r < .1) this.put('berry', px, pz, R.r(.25, .45), yaw, 0, 1, .8 + t * .2); continue; }
      if (y < 1250 && forest) {
        if (p > .38 && r < .5) this.put('fern', px, pz, R.r(.8, 1.6) * (y < 1000 ? 1.15 : 1), yaw, R.r(-.08, .08), 1, t);
        else if (r < .2) this.put('salal', px, pz, R.r(.5, 1.05), yaw, 0, 1, t);
        else if (r < .26) this.put('moss', px, pz, R.r(.3, 1.3), yaw, R.r(-.2, .2), 1, t, .12);
      } else if (y < 1480) {
        if (r < (forest ? .14 : .3) * (p > .4 ? 1 : .55)) this.put('berry', px, pz, R.r(.35, .8), yaw, 0, 1, t * (y > 1350 ? 1 : .5));
        else if (!forest && r < .6) this.put('grass', px, pz, R.r(.3, .65), yaw, 0, 1, t);
        else if (forest && r < .45) this.put('fern', px, pz, R.r(.6, 1.1), yaw, 0, 1, t);
      } else if (r < .34 * (p + .3)) this.put('grass', px, pz, R.r(.25, .5), yaw, 0, 1, t); else if (r < .45) this.put('berry', px, pz, R.r(.25, .5), yaw, 0, 1, .7 + t * .3);
    } }
    await this.breathe();
    // windfall across the slope, and stumps from the logging long ago on the lower mountain
    for (let i = 0; i < 14000; i++) { const px = d.x0 + R.n() * SX, pz = d.z0 + R.n() * SZ; if (this.land.far(px, pz)) continue; const y = gy(px, pz); if (y > 1420 || this.land.green(px, pz).l > 84 || this.land.rocky(px, pz)) continue;
      if (R.n() < .6) { const L = R.r(5, 18), yaw = R.n() * 6.28, ax = Math.cos(yaw) * L / 2, az = -Math.sin(yaw) * L / 2; if (!free(px + ax, pz + az, 2.5) || !free(px - ax, pz - az, 2.5) || !free(px, pz, 2.5)) continue; this.put('log', px, pz, R.r(.28, .62), yaw, Math.atan2(gy(px + ax, pz + az) - gy(px - ax, pz - az), L), L, R.n(), .05); }
      else if (y < 1250 && free(px, pz, 2)) this.put('stump', px, pz, R.r(.9, 1.7), R.n() * 6.28, 0, R.r(.5, 1.6), R.n(), .05); }
    await this.breathe();
    // talus: the mapped scree and bare rock, and boulders strewn over the open upper mountain
    for (const r of d.rock) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of r.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const st = r.k === 'scree' ? 1.5 : 2.5;
      for (let z = z0; z < z1; z += st) for (let x = x0; x < x1; x += st) { const px = x + R.r(-.7, .7), pz = z + R.r(-.7, .7); if (!this.land.rocky(px, pz) || Math.hypot(px - lx, pz - lz) < 7) continue; const s = r.k === 'scree' ? R.r(.4, 1.6) * (R.n() < .14 ? 2 : 1) : R.r(.9, 3.2); if (this.land.gap(px, pz).t < s * .55 + .45) continue; this.put('talus', px, pz, s, R.n() * 6.28, R.r(-.3, .3), 1, R.n(), s * .12); } }
    for (let i = 0; i < 70000; i++) { const px = d.x0 + R.n() * SX, pz = d.z0 + R.n() * SZ, y = gy(px, pz); if (y < 1150 || Math.hypot(px - lx, pz - lz) < 8) continue; const c = this.land.green(px, pz), bare = c.l > 85 ? 1 : .2, s = R.r(.35, 1.3) * (R.n() < .14 ? 2.4 : 1) * (slope(px, pz) > .7 ? 1.3 : 1); if (R.n() > bare * Math.min(1, (y - 1150) / 220) || this.land.gap(px, pz).t < s * .55 + .45) continue; this.put('talus', px, pz, s, R.n() * 6.28, R.r(-.3, .3), 1, R.n(), s * .12); }
    await this.breathe();
    // the lookout's footing disappears into a heap of blocks piled up its walls, except where the stairs come up: only the top courses of masonry show
    { const L = this.land.look, sa = Math.atan2(L.stair.x - lx, L.stair.z - lz), top = L.y - 2.2;
      for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283 + R.r(-.05, .05); const ex = Math.sin(a), ez = Math.cos(a), wall = L.deck / Math.max(Math.abs(Math.sin(a - L.yaw)), Math.abs(Math.cos(a - L.yaw))), gb = gy(lx + ex * wall, lz + ez * wall);
        for (let h = 0; gb + h < top; h += R.r(1.1, 1.6)) { const r = wall + .5 + (top - gb - h) * .42 + R.r(-.3, .4), px = lx + ex * r, pz = lz + ez * r, g = gy(px, pz), y = gb + h, sz = R.r(1.4, 2.5), sx = px - lx, sz2 = pz - lz; if (y < g - sz * .4 || (sx * Math.sin(sa) + sz2 * Math.cos(sa) > 0 && Math.abs(sx * Math.cos(sa) - sz2 * Math.sin(sa)) < .75 + sz * .45)) continue; this.put('talus', px, pz, sz, R.n() * 6.28, R.r(-.5, .5), R.r(1, 1.5), R.n(), g - y); } } }
    // the summit is a heap of big granite blocks around the lookout, thickest near the top
    for (let i = 0; i < 2600; i++) { const r = 10 + Math.pow(R.n(), 1.5) * 150, a = R.n() * 6.283, px = lx + Math.sin(a) * r, pz = lz + Math.cos(a) * r, s = R.r(1.2, 3) * (R.n() < .15 ? 1.35 : 1) * (1 - r / 400); if (gy(px, pz) < 1500 || this.land.gap(px, pz).t < s * .6 + .8) continue; this.put('talus', px, pz, s, R.n() * 6.28, R.r(-.45, .45), R.r(1, 1.45), R.n(), s * R.r(.25, .45)); }
    await this.breathe();
    // the trail itself: stones bedded in the tread, roots across it in the forest, log water bars on the steep pitches, rocks along the edge up high
    const T = d.trail; let s = 0, bar = 30; for (let i = 0; i < T.length - 1; i++) { const [ax, az] = T[i], [bx, bz] = T[i + 1], l = Math.hypot(bx - ax, bz - az), dir = Math.atan2(bx - ax, bz - az), ox = Math.cos(dir), oz = -Math.sin(dir);
      for (let u = 0; u < l; u += .8) { const x = ax + (bx - ax) * u / l, z = az + (bz - az) * u / l, y = gy(x, z), side = R.r(-.7, .7), forest = this.land.green(x, z).l < 82, up = y > 1300;
        if (R.n() < (up ? .55 : .2)) this.put('pebble', x + ox * side, z + oz * side, R.r(.14, up ? .55 : .32), R.n() * 6.28, R.r(-.15, .15), 1, R.n(), .06);
        if (forest && !up && R.n() < .07) this.put('root', x, z, R.r(.7, 1.3), dir + Math.PI / 2 + R.r(-.6, .6), 0, 1, R.n(), .03);
        const sl = Math.abs(gy(x + Math.sin(dir), z + Math.cos(dir)) - gy(x - Math.sin(dir), z - Math.cos(dir))) / 2; if (s + u > bar && sl > .14 && !up) { bar = s + u + R.r(14, 30); this.put('log', x, z, .14, dir + Math.PI / 2 + R.r(-.35, .35), 0, 2.4, R.n() * .4, .1); }
        if (up && R.n() < .05) { const e = (R.n() < .5 ? -1 : 1) * R.r(1.3, 2.4); this.put('talus', x + ox * e, z + oz * e, R.r(.6, 1.5), R.n() * 6.28, 0, 1, R.n(), .15); }
        if (!up && R.n() < .05) { const e = (R.n() < .5 ? -1 : 1) * R.r(1.1, 1.8); this.put(forest ? 'fern' : 'grass', x + ox * e, z + oz * e, R.r(.7, 1.2), R.n() * 6.28, 0, 1, R.n()); } }
      s += l; }
  }
  /** Fills every layer with what lies within its radius of the camera. */
  private fill(c: THREE.Vector3) {
    const { d } = this.land, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new V(), P = new V(), col = new THREE.Color(), bi = Math.floor((c.x - d.x0) / B), bj = Math.floor((c.z - d.z0) / B);
    for (const [name, L] of Object.entries(this.L)) {
      const n = Math.ceil(L.R / B), cnt = L.vars.map(() => 0), R2 = L.R * L.R, nv = L.vars.length;
      for (let j = bj - n; j <= bj + n; j++) for (let i = bi - n; i <= bi + n; i++) { const a = L.data.get(key(i, j)); if (!a) continue;
        for (let o = 0; o < a.length; o += ST) { const dx = a[o] - c.x, dz = a[o + 2] - c.z, d2 = dx * dx + dz * dz, s = a[o + 3]; if (d2 > R2) continue; if (name === 'talus' && ((s < 1 && d2 > 260 * 260) || (s < .6 && d2 > 120 * 120))) continue;
          const v = (o / ST) % nv; if (cnt[v] >= L.max) continue; E.set(a[o + 5], a[o + 4], 0); Q.setFromEuler(E);
          if (name === 'log') S.set(a[o + 6], s, s); else if (name === 'stump') S.set(s * .7, a[o + 6], s * .7); else if (name === 'talus') S.set(s * a[o + 6], s, s / Math.sqrt(a[o + 6])); else S.set(s, s, s); M.compose(P.set(a[o], a[o + 1] + (name === 'log' ? s * .8 : 0), a[o + 2]), Q, S);
          const t = a[o + 7]; if (name === 'grass') col.setRGB(.62 + t * .2, .62 + t * .16, .5 + t * .12); else if (name === 'fern' || name === 'salal') col.setRGB(.76 + t * .32, .84 + t * .24, .68 + t * .2); else if (name === 'berry') col.setRGB(.85 + t * .45, .8 - t * .2, .6 - t * .1); else col.setScalar(.78 + t * .36);
          for (const m of L.vars[v]) { m.setMatrixAt(cnt[v], M); m.setColorAt(cnt[v], col); } cnt[v]++; } }
      L.vars.forEach((ms, v) => { for (const m of ms) { m.count = cnt[v]; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; } }); }
  }
  /** Trunks, logs, stumps and big boulders near the player are solid. */
  private solid(p: THREE.Vector3) {
    const { d } = this.land, near = new Set<string>(), pi = Math.floor((p.x - d.x0) / B), pj = Math.floor((p.z - d.z0) / B), C = G.R.ColliderDesc, T = this.T, Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
    for (let j = pj - 1; j <= pj + 1; j++) for (let i = pi - 1; i <= pi + 1; i++) { const k = key(i, j); near.add(k); if (this.bodies.has(k)) continue; const L: RAPIER.Collider[] = [], add = (c: RAPIER.ColliderDesc, g: number) => L.push(G.phys.createCollider(c.setCollisionGroups(grp(g, 0xffff))));
      for (const t of this.tb.get(k) ?? []) { const o = t * 6, h = Math.min(3, T[o + 3] * .4); add(C.cylinder(h / 2, Math.min(.55, .12 + T[o + 3] * .012)).setTranslation(T[o], T[o + 1] + h / 2, T[o + 2]), CG.PROP); }
      const lg = this.L.log.data.get(k) ?? []; for (let o = 0; o < lg.length; o += ST) { const s = lg[o + 3]; if (s < .25) continue; E.set(lg[o + 5], lg[o + 4], 0); Q.setFromEuler(E); add(C.cuboid(lg[o + 6] / 2, s * .85, s * .85).setTranslation(lg[o], lg[o + 1] + s * .8, lg[o + 2]).setRotation({ x: Q.x, y: Q.y, z: Q.z, w: Q.w }), CG.BUILD); }
      const sp = this.L.stump.data.get(k) ?? []; for (let o = 0; o < sp.length; o += ST) add(C.cylinder(sp[o + 6] / 2, sp[o + 3] * .4).setTranslation(sp[o], sp[o + 1] + sp[o + 6] / 2, sp[o + 2]), CG.BUILD);
      const tr = this.L.talus.data.get(k) ?? []; for (let o = 0; o < tr.length; o += ST) { const s = tr[o + 3]; if (s < 1.05) continue; add(C.ball(s * .4).setTranslation(tr[o], tr[o + 1] + s * .12, tr[o + 2]), CG.BUILD); }
      this.bodies.set(k, L); }
    for (const [k, L] of this.bodies) if (!near.has(k)) { for (const c of L) G.phys.removeCollider(c, false); this.bodies.delete(k); }
  }
  /** Every frame while the mountain is shown: c is the camera, f what it looks at, p the player. */
  update(c: THREE.Vector3, f: THREE.Vector3, p: THREE.Vector3) { if (c.distanceToSquared(this.lastT) > .25 || f.distanceToSquared(this.lastF) > .25) { this.lastT.copy(c); this.lastF.copy(f); this.drawNear(c, f); } this.solid(p); if (c.distanceTo(this.last) > 6) { this.last.copy(c); this.fill(c); } }
  /** After a cut or a teleport. */ jump() { this.last.set(1e9, 0, 1e9); this.lastT.set(1e9, 0, 1e9); this.lastF.set(1e9, 0, 1e9); }
  clear() { for (const L of this.bodies.values()) for (const c of L) G.phys.removeCollider(c, false); this.bodies.clear(); }
}
