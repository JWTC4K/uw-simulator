/** Trees at real mapped positions and lidar heights: full models near the player, baked impostors beyond. */
import * as THREE from 'three';
import { Rng } from './types';
import { U } from './materials';
import { SHADOW_ONLY, cluster, hidden, thin } from '../core/lod';
import { loadModel, type Model } from '../core/assets';

const V = THREE.Vector3;
interface TreeGeo { wood: THREE.BufferGeometry; leaf: THREE.BufferGeometry; cr: number }
function leafTex(kind: number): THREE.CanvasTexture {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, R = new Rng(kind * 91 + 5);
  x.fillStyle = ['rgba(62,92,34,0)', 'rgba(34,58,36,0)', 'rgba(236,190,204,0)'][kind]; x.fillRect(0, 0, n, n);
  if (kind === 1) { // needle spray
    for (let b = 0; b < 11; b++) { const t = b / 10, sx = n / 2, sy = n * .04 + t * n * .85, side = b % 2 ? 1 : -1, len = n * (.46 - .3 * t) * (b === 10 ? .6 : 1), ex = sx + side * len, ey = sy + len * .55; x.strokeStyle = '#4a3b28'; x.lineWidth = 2; x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, ey); x.stroke(); for (let i = 0; i < 46; i++) { const u = i / 46, px = sx + (ex - sx) * u, py = sy + (ey - sy) * u; x.strokeStyle = `hsl(${112 + R.r(-12, 18)},${20 + R.r(0, 12)}%,${17 + R.r(0, 14)}%)`; x.lineWidth = 2.4; const a = R.r(.5, 1.2), l = R.r(9, 17); for (const s of [1, -1]) { x.beginPath(); x.moveTo(px, py); x.lineTo(px + side * Math.cos(a) * l, py + s * Math.sin(a) * l); x.stroke(); } } }
    x.strokeStyle = '#3d3020'; x.lineWidth = 4; x.beginPath(); x.moveTo(n / 2, 0); x.lineTo(n / 2, n * .92); x.stroke();
  } else for (let i = 0; i < (kind === 2 ? 210 : 130); i++) {
    const a = R.r(0, 6.28), d = Math.sqrt(R.n()) * n * .44, px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, l = kind === 2 ? R.r(6, 10) : R.r(13, 23); x.save(); x.translate(px, py); x.rotate(R.r(0, 6.28));
    if (kind === 2) { x.fillStyle = `hsl(${340 + R.r(-6, 10)},${62 + R.r(-20, 22)}%,${84 + R.r(-9, 11)}%)`; for (let k = 0; k < 5; k++) { x.rotate(1.2566); x.beginPath(); x.ellipse(0, l * .55, l * .34, l * .55, 0, 0, 7); x.fill(); } x.fillStyle = '#b8577c'; x.beginPath(); x.arc(0, 0, 1.5, 0, 7); x.fill(); }
    else { const L = 23 + R.r(-6, 16); x.fillStyle = `hsl(${86 + R.r(-12, 20)},${31 + R.r(-8, 12)}%,${L}%)`; x.beginPath(); x.moveTo(0, -l * .6); x.quadraticCurveTo(l * .44, -l * .1, 0, l * .6); x.quadraticCurveTo(-l * .44, -l * .1, 0, -l * .6); x.fill(); x.strokeStyle = `hsla(80,40%,${L + 16}%,.55)`; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -l * .5); x.lineTo(0, l * .6); x.stroke(); }
    x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function build(kind: number, seed: number): TreeGeo {
  const R = new Rng(seed), wp: number[] = [], wn: number[] = [], wu: number[] = [], wi: number[] = [], lp: number[] = [], ln: number[] = [], lu: number[] = [], li: number[] = [];
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, n: number) => { const d = b.clone().sub(a), L = d.length(), u = new V(d.y, -d.x, .01).cross(d).normalize(), v = d.clone().normalize().cross(u), k = wp.length / 3; for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const t = i / n * 6.2832, c = Math.cos(t), s = Math.sin(t), r = j ? r2 : r1, o = j ? b : a; wp.push(o.x + (u.x * c + v.x * s) * r, o.y + (u.y * c + v.y * s) * r, o.z + (u.z * c + v.z * s) * r); wn.push(u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s); wu.push(i / n * Math.max(1, Math.round(r1 * 60)), j * L * 8); } for (let i = 0; i < n; i++) wi.push(k + i, k + i + 1, k + i + n + 1, k + i + 1, k + i + n + 2, k + i + n + 1); };
  const ctr = new V(0, kind === 1 ? .5 : .64, 0), card = (p: THREE.Vector3, s: number, dir?: THREE.Vector3) => {
    const out = p.clone().sub(ctr).multiply(new V(1, .8, 1)).normalize(), e = dir ? dir.clone().normalize() : new V(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)).normalize(), nrm = dir ? new V(0, 1, 0) : out.clone().lerp(new V(R.r(-1, 1), R.r(-.3, 1), R.r(-1, 1)), .6).normalize(), u = dir ? new V().crossVectors(e, nrm).normalize() : new V().crossVectors(nrm, e).normalize(), v = dir ? e : new V().crossVectors(nrm, u), k = lp.length / 3;
    for (const [a, b] of dir ? [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]] : [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { lp.push(p.x + (u.x * a + v.x * b) * s, p.y + (u.y * a + v.y * b) * s, p.z + (u.z * a + v.z * b) * s); const q = out.clone().lerp(new V(0, 1, 0), .35).normalize(); ln.push(q.x, q.y, q.z); lu.push(a + .5, dir ? 1 - b : b + .5); } li.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  let cr = .3;
  if (kind === 1) { tube(new V(0, -.02, 0), new V(0, .98, 0), .016, .002, 7); cr = .17; for (let i = 0; i < 30; i++) { const t = i / 29, y = .1 + t * .86, r = cr * (1 - t) ** .85 + .018, n = Math.max(4, Math.round(9 * (1 - t) + 3)); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + i * 1.7 + R.r(-.2, .2), l = r * R.r(.85, 1.15); card(new V(0, y, 0), l, new V(Math.cos(a), -.28 - R.r(0, .16), Math.sin(a))); } } card(new V(0, .9, 0), .1, new V(.1, 1, 0)); }
  else {
    const tips: THREE.Vector3[] = [], th = kind === 2 ? .2 : R.r(.22, .32), grow = (a: THREE.Vector3, d: THREE.Vector3, l: number, r: number, dep: number) => { const b = a.clone().addScaledVector(d, l); tube(a, b, r, r * .68, dep > 2 ? 8 : dep > 1 ? 5 : 3); if (dep <= 1) tips.push(b); if (!dep) return; const n = dep > 2 ? 4 : 3; for (let i = 0; i < n; i++) { const q = (i + R.r(-.25, .25)) / n * 6.28, sp = kind === 2 ? R.r(.75, 1.15) : R.r(.45, .85), u = new V(Math.cos(q), 0, Math.sin(q)), e = d.clone().multiplyScalar(Math.cos(sp)).addScaledVector(u, Math.sin(sp)); e.y += .08; grow(b, e.normalize(), l * R.r(.66, .84), r * .6, dep - 1); } };
    grow(new V(0, -.02, 0), new V(R.r(-.06, .06), 1, R.r(-.06, .06)).normalize(), th, kind === 2 ? .03 : .022, 3);
    for (const t of tips) { const m = kind === 2 ? 7 : 6; for (let i = 0; i < m; i++) card(t.clone().add(new V(R.r(-1, 1), R.r(-.6, .9), R.r(-1, 1)).multiplyScalar(.085)), R.r(.13, .2)); }
    let my = 0; for (let i = 0; i < lp.length; i += 3) { cr = Math.max(cr, Math.hypot(lp[i], lp[i + 2]) * .92); my = Math.max(my, lp[i + 1]); } for (const q of [lp, wp]) for (let i = 1; i < q.length; i += 3) q[i] /= my;
  }
  const mk = (p: number[], n: number[], u: number[], i: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i); return g; };
  return { wood: mk(wp, wn, wu, wi), leaf: mk(lp, ln, lu, li), cr };
}

/** A few huge leaf cards become many small ones, so a leaf is hand sized and not a metre long. */
function splitCards(g: THREE.BufferGeometry, n: number, k: number): THREE.BufferGeometry {
  const R = new Rng(77), P = g.attributes.position, ix = g.index!, p: number[] = [], u: number[] = [], id: number[] = [], at = (i: number) => new V().fromBufferAttribute(P, i);
  for (let t = 0; t + 5 < ix.count; t += 6) { const q = [...new Set(Array.from({ length: 6 }, (_, j) => ix.getX(t + j)))]; if (q.length < 4) continue; const [a, b, c, d] = q.map(at), far = [b, c, d].sort((m, n) => n.distanceTo(a) - m.distanceTo(a)), [o, e, f] = far, U = e.clone().sub(a), W = f.clone().sub(a), N = new V().crossVectors(U, W).normalize(), L = (U.length() + W.length()) / 2; void o;
    for (let i = 0; i < n; i++) { const c0 = a.clone().addScaledVector(U, R.r(.12, .88)).addScaledVector(W, R.r(.12, .88)).addScaledVector(N, R.r(-.2, .2) * L), w = R.r(0, 6.28), m = N.clone().add(new V(R.r(-1, 1), R.r(-1, 1), R.r(-1, 1)).multiplyScalar(.75)).normalize(), x = new V().crossVectors(m, Math.abs(m.y) < .9 ? new V(0, 1, 0) : new V(1, 0, 0)).normalize(), y = new V().crossVectors(m, x), s = L * k * R.r(.8, 1.2) / 2, X = x.clone().multiplyScalar(Math.cos(w)).addScaledVector(y, Math.sin(w)), Y = new V().crossVectors(m, X), v0 = p.length / 3; for (const [A, B] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const z = c0.clone().addScaledVector(X, A * s).addScaledVector(Y, B * s); p.push(z.x, z.y, z.z); u.push(A / 2 + .5, B / 2 + .5); } id.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); } }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); r.setIndex(id); return r;
}
/** Wood and foliage of a sourced model, scaled to unit height with the trunk on the origin. */
function fromModel(m: Model): TreeGeo & { wt: THREE.Texture | null; lt: THREE.Texture | null } {
  const P = m.parts.map(q => ({ g: q.g.clone(), m: q.m })), leafy = (q: (typeof P)[0]) => q.m.transparent || q.m.alphaTest > 0, wood = P.find(q => !leafy(q))!, leaf = P.find(leafy)!; if ((leaf.g.index?.count ?? 9e9) < 1200) leaf.g = splitCards(leaf.g, 10, .4); const H = m.size.y, p = wood.g.attributes.position; let x = 0, z = 0, n = 0, cr = .1; for (let i = 0; i < p.count; i++) if (p.getY(i) < H * .08) { x += p.getX(i); z += p.getZ(i); n++; } x /= n || 1; z /= n || 1;
  for (const q of P) { q.g.translate(-x, 0, -z); q.g.scale(1 / H, 1 / H, 1 / H); } const l = leaf.g.attributes.position, N = leaf.g.attributes.normal, v = new V(); const R: number[] = []; for (let i = 0; i < l.count; i++) { R.push(Math.hypot(l.getX(i), l.getZ(i))); v.set(l.getX(i), (l.getY(i) - .5) * .8, l.getZ(i)).normalize().lerp(new V(0, 1, 0), .3).normalize(); N.setXYZ(i, v.x, v.y, v.z); } R.sort((a, b) => a - b); cr = R[(R.length * .94) | 0];
  return { wood: wood.g, leaf: leaf.g, cr, wt: wood.m.map, lt: leaf.m.map };
}

export class Trees {
  static async models() { return Promise.all(['x/maple2', 'x/pine2'].map(loadModel)); }
  private types: { k: number; g: TreeGeo; /** Full model. */ mesh: THREE.InstancedMesh[]; /** Half the leaves, for the middle distance. */ mid: THREE.InstancedMesh[]; /** The same, in the shadow map only. */ sh: THREE.InstancedMesh[] }[] = []; private imp!: THREE.InstancedMesh; items = new Map<string, Float32Array>(); static MAXN = 70; static MAXI = 9000; near = 60; /** Full models up to here. */ full = 20;
  constructor(scene: THREE.Scene, r: THREE.WebGLRenderer, bark: THREE.Texture[], md: Model[]) {
    const sway = (m: THREE.Material, amt: number) => { m.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;float w=position.y*position.y*${amt.toFixed(4)};transformed.x+=sin(uTime*1.1+ph+position.z*9.)*w;transformed.z+=cos(uTime*.9+ph+position.x*9.)*w;}`); if (amt > .01) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <emissivemap_fragment>', '#if NUM_DIR_LIGHTS>0\n{float bk=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),4.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.15,1.1,.5)*directionalLights[0].color*bk*.16;}\n#endif'); }; };
    const seeds: [number, number][] = [[0, -1], [0, 29], [0, -1], [1, -2], [1, -2], [2, 21]], leaf = [0, 1, 2].map(leafTex);
    for (const [k, s] of seeds) {
      const f = s < 0 ? fromModel(md[-s - 1]) : null, g: TreeGeo = f ?? build(k, s), wm = new THREE.MeshStandardMaterial({ map: f?.wt ?? bark[k === 1 ? 1 : 0], roughness: .95, color: k === 2 ? '#8a7068' : k === 1 ? new THREE.Color(1.35, 1.18, 1.02) : '#b5aa9c' }), lm = new THREE.MeshStandardMaterial({ map: f?.lt ?? leaf[k], color: k === 1 && this.types.length === 3 ? '#8d9a88' : this.types.length === 2 ? '#a89a5e' : k === 0 && f ? '#86936a' : this.types.length === 4 ? '#a9b59f' : '#ffffff', alphaTest: .42, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .7 }); sway(wm, .006); sway(lm, .016);
      const set = (w: THREE.BufferGeometry, l: THREE.BufferGeometry, shadow = false) => ([[w, wm], [l, lm]] as const).map(([a, b]) => { const i = new THREE.InstancedMesh(a, b, Trees.MAXN); i.castShadow = shadow; i.receiveShadow = !shadow; if (shadow) i.layers.set(SHADOW_ONLY); i.frustumCulled = false; i.count = 0; scene.add(i); return i; }), w2 = cluster(g.wood, .011), l2 = k === 1 ? thin(g.leaf, 2, 1.18) : thin(g.leaf, 2, 1.35); this.types.push({ k, g, mesh: set(g.wood, g.leaf), mid: set(w2, l2), sh: set(w2, l2, true) });
    }
    this.bake(scene, r);
  }
  private bake(scene: THREE.Scene, r: THREE.WebGLRenderer) {
    const n = 512, rt = new THREE.WebGLRenderTarget(n * 3, n * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.NoColorSpace }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.5, .5, 1, 0, -5, 5); r.setRenderTarget(rt); const pa = r.getClearAlpha(), pc = r.getClearColor(new THREE.Color()).clone(); r.setClearColor(0x4a6030, 0); r.clear(); const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; const ac = r.autoClear; r.autoClear = false;
    this.types.forEach((t, i) => { sc.clear(); for (const [g, m] of [[t.g.wood, t.mesh[0].material], [t.g.leaf, t.mesh[1].material]] as const) { const q = m as THREE.MeshStandardMaterial, b = new THREE.MeshBasicMaterial({ map: q.map, color: q.color, alphaTest: q.alphaTest * .7, side: THREE.DoubleSide }); sc.add(new THREE.Mesh(g, b)); } rt.viewport.set((i % 3) * n, (i / 3 | 0) * n, n, n); r.setRenderTarget(rt); r.clearDepth(); r.render(sc, cam); });
    r.setRenderTarget(null); r.setClearColor(pc, pa); r.toneMapping = tm; r.autoClear = ac;
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(Trees.MAXI), 1));
    const m = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: .36, roughness: 1, envMapIntensity: .75 });
    m.onBeforeCompile = s => {
      s.uniforms.uNear = { value: 0 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;varying vec2 vQ;').replace('#include <begin_vertex>', `vec3 wc=instanceMatrix[3].xyz;vec3 tc=normalize(vec3(cameraPosition.x-wc.x,0.,cameraPosition.z-wc.z));vec3 rt=vec3(tc.z,0.,-tc.x);float sx=instanceMatrix[0].x,sy=instanceMatrix[1].y;vec3 transformed=(rt*position.x*sx+vec3(0.,position.y*sy,0.));vQ=position.xy;`)
        .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(wc+transformed,1.);gl_Position=projectionMatrix*mvPosition;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(wc+transformed,1.);').replace('#include <defaultnormal_vertex>', 'vec3 wq=instanceMatrix[3].xyz;vec3 tq=normalize(vec3(cameraPosition.x-wq.x,.01,cameraPosition.z-wq.z));vec3 transformedNormal=normalize((viewMatrix*vec4(normalize(tq*.55+vec3(tq.z,0.,-tq.x)*position.x*1.2+vec3(0.,.3+position.y*.8,0.)),0.)).xyz);')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vec2(mod(aCell,3.),floor(aCell/3.))+vec2(position.x+.5,position.y))/vec2(3.,2.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <map_fragment>', 'vec4 tt=texture2D(map,vMapUv);tt.rgb/=max(tt.a,.3);diffuseColor=vec4(tt.rgb*(.62+.5*vQ.y),tt.a);');
    };
    this.imp = new THREE.InstancedMesh(g, m, Trees.MAXI); this.imp.frustumCulled = false; this.imp.count = 0; scene.add(this.imp);
  }
  /** One tree type's meshes and materials, for a forest that draws itself (the Mount Pilchuck zone). ty 3 and 4 are the conifers. */
  part(ty: number) { const t = this.types[ty]; return { wood: t.g.wood, leaf: t.g.leaf, midWood: t.mid[0].geometry, midLeaf: t.mid[1].geometry, woodM: t.mesh[0].material as THREE.MeshStandardMaterial, leafM: t.mesh[1].material as THREE.MeshStandardMaterial, cr: t.g.cr }; }
  /** The baked side views of every tree type (3 by 2 cells), and the material that draws them as billboards. */
  get impostor() { return this.imp.material as THREE.MeshStandardMaterial; }
  private kind(it: Float32Array, i: number) { const k = it[i + 4], ty = k === 0 ? it[i + 6] % 3 : k === 1 ? 3 + it[i + 6] % 2 : 5, h = it[i + 3]; return { ty, sx: Math.min(h * (k === 1 ? 1.25 : 1.7), Math.max(it[i + 5], h * (k === 2 ? .42 : k === 0 ? .2 : .13)) / this.types[ty].g.cr) }; }
  /** The nearest standing tree within r of a point. */
  find(x: number, y: number, z: number, r: number) { let b: { key: string; it: Float32Array; i: number; x: number; y: number; z: number; h: number } | null = null, bd = r + .25; for (const [key, it] of this.items) for (let i = 0; i < it.length; i += 7) { const dx = it[i] - x, dz = it[i + 2] - z; if (Math.abs(dx) > bd || Math.abs(dz) > bd || !it[i + 3] || Math.abs(it[i + 1] - y) > 4) continue; const d = Math.hypot(dx, dz); if (d < bd) { bd = d; b = { key, it, i, x: it[i], y: it[i + 1], z: it[i + 2], h: it[i + 3] }; } } return b; }
  /** A loose copy of one tree. */
  copy(t: { it: Float32Array; i: number; h: number }) { const { ty, sx } = this.kind(t.it, t.i), o = new THREE.Group(), T = this.types[ty], L = ([[T.g.wood, T.mesh[0]], [T.g.leaf, T.mesh[1]]] as const).map(([g, m]) => { const q = new THREE.InstancedMesh(g, m.material, 1); q.setMatrixAt(0, new THREE.Matrix4().makeScale(sx, t.h, sx)); q.frustumCulled = false; q.castShadow = true; o.add(q); return q; }); return { o, free: () => L.forEach(q => q.dispose()) }; }
  /** items: x, y, z, height, kind, crown radius, variant */
  update(cx: number, cz: number, fx: number, fz: number, far: number) {
    const sets = [this.types.map(t => t.mesh), this.types.map(t => t.mid), this.types.map(t => t.sh)], a = sets.map(q => q.map(m => m[0].instanceMatrix.array as Float32Array)), cnt = sets.map(q => q.map(() => 0)), L2 = this.full * this.full, put = (l: number, ty: number, it: Float32Array, i: number, sx: number, h: number) => { if (cnt[l][ty] >= Trees.MAXN) return false; const o = cnt[l][ty]++ * 16, q = it[i + 6] * 1.7, c = Math.cos(q) * sx, s = Math.sin(q) * sx, m = a[l][ty]; m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = h; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0; m[o + 12] = it[i]; m[o + 13] = it[i + 1]; m[o + 14] = it[i + 2]; m[o + 15] = 1; return true; }, im = this.imp.instanceMatrix.array as Float32Array, cell = this.imp.geometry.attributes.aCell as THREE.InstancedBufferAttribute; let n = 0; const N2 = this.near * this.near, F2 = far * far;
    for (const it of this.items.values()) for (let i = 0; i < it.length; i += 7) {
      const dx = it[i] - cx, dz = it[i + 2] - cz, d2 = dx * dx + dz * dz; if (d2 > F2) continue; const out = hidden(dx, dz, Math.sqrt(d2), fx, fz, 11); if (out && d2 > N2) continue; const k = it[i + 4], ty = k === 0 ? it[i + 6] % 3 : k === 1 ? 3 + it[i + 6] % 2 : 5, h = it[i + 3], T = this.types[ty], sx = Math.min(h * (k === 1 ? 1.25 : 1.7), Math.max(it[i + 5], h * (k === 2 ? .42 : k === 0 ? .2 : .13)) / T.g.cr);
      if (d2 < N2) { put(2, ty, it, i, sx, h); if (out) continue; } if (d2 < L2 && put(0, ty, it, i, sx, h)) continue; if (d2 < N2 && put(1, ty, it, i, sx, h)) continue;
      if (n < Trees.MAXI) { const o = n * 16; im.fill(0, o, o + 16); im[o] = sx; im[o + 5] = h; im[o + 10] = 1; im[o + 12] = it[i]; im[o + 13] = it[i + 1]; im[o + 14] = it[i + 2]; im[o + 15] = 1; cell.array[n++] = ty; }
    }
    sets.forEach((q, l) => q.forEach((t, i) => t.forEach((m, j) => { const c = cnt[l][i]; if (j) (m.instanceMatrix.array as Float32Array).set(a[l][i].subarray(0, c * 16)); m.count = c; m.visible = c > 0; if (c) m.instanceMatrix.needsUpdate = true; })));
    this.imp.count = n; this.imp.instanceMatrix.clearUpdateRanges(); this.imp.instanceMatrix.addUpdateRange(0, n * 16); this.imp.instanceMatrix.needsUpdate = true; cell.clearUpdateRanges(); cell.addUpdateRange(0, n); cell.needsUpdate = true;
  }
}
