/** Mount Pilchuck, about an hour's drive from campus: the ground, the forest, the talus, Trail #700, the trailhead and the fire lookout.
 * It sits at its real place in the game's frame (tools/fetch_pilchuck.py), so the far relief around it shows Rainier, Baker, Glacier Peak and the Sound where they really are.
 * Nothing is built until the hike needs it, and nothing near it is drawn or solid unless a player is up there. */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { G } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Kit, KM } from '../world/kit';
import { CARS } from '../vehicles/models';
import { Forest } from './forest';
import { Ring } from './ring';

interface Data { x0: number; z0: number; cell: number; w: number; h: number; lo: number; hs: number; trail: [number, number][]; park: [number, number][]; look: [number, number][]; road: [number, number][]; peak: [number, number]; rock: { k: string; p: [number, number][] }[] }
const V = THREE.Vector3, TILE = 64, PHYS = 32;
const key = (i: number, j: number) => i + '_' + j;
/** Distance from a point to a polyline, and how far along it the nearest point is. */
function onLine(L: [number, number][], x: number, z: number, from = 0, to = L.length - 1) { let best = 1e9, at = 0, s = 0; for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, l = Math.sqrt(l2); if (i >= from && i < to) { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; at = s + t * l; } } s += l; } return { d: best, s: at }; }
/** Distance from a point to a segment. */
function seg(a: [number, number], b: [number, number], x: number, z: number) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
function inPoly(P: [number, number][], x: number, z: number) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }

export class Peak {
  d!: Data; private H!: Float32Array; root = new THREE.Group(); on = false; /** Everything is made and placed. */ built = false; private ready?: Promise<void>;
  /** Trail #700 resampled every metre or so, with the distance walked at each point. */ path: THREE.Vector3[] = []; dist: number[] = []; len = 0;
  /** The fire lookout: floor height, centre, which way it faces, and where the stairs come up. */ look = { x: 0, z: 0, y: 0, yaw: 0, stair: new V(), base: 0, deck: 3.3 };
  /** Where the club's van waits in the lot, and which way it points. */ van = new THREE.Group(); lot = new V(); lotYaw = 0;
  private tiles: { mesh: THREE.Mesh; geo: THREE.BufferGeometry[]; cx: number; cz: number; lod: number }[] = []; private phys = new Map<string, RAPIER.Collider>(); private fixedD: RAPIER.ColliderDesc[] = []; private fixed: RAPIER.Collider[] = [];
  private mask!: Uint8ClampedArray; private mw = 512; private forest!: Forest;
  /** For each survey cell: the nearest trail and road point (-1 when far), and whether it is mapped rock. */ private nt!: Int16Array; private nr!: Int16Array; private rk!: Uint8Array;

  /** Loads and builds everything once. */
  load() { return this.ready ??= this.build(); }
  private async build() {
    const [d, bin, img] = await Promise.all([fetch('data/pilchuck.json').then(r => r.json() as Promise<Data>), fetch('data/pilchuck.bin').then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('data/pilchuck.jpg')]); this.d = d;
    const u = new Uint16Array(bin); this.H = Float32Array.from(u, v => d.lo + v * d.hs); img.colorSpace = THREE.SRGBColorSpace; img.anisotropy = 8;
    { const c = document.createElement('canvas'); c.width = c.height = this.mw; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img.image as CanvasImageSource, 0, 0, this.mw, this.mw); this.mask = x.getImageData(0, 0, this.mw, this.mw).data; }
    let s = 0; for (let i = 0; i < d.trail.length - 1; i++) { const [ax, az] = d.trail[i], [bx, bz] = d.trail[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 1.5)); for (let k = 0; k < n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; this.path.push(new V(x, this.ground(x, z), z)); this.dist.push(s + l * k / n); } s += l; } const e = d.trail.at(-1)!; this.path.push(new V(e[0], this.ground(e[0], e[1]), e[1])); this.dist.push(s); this.len = s;
    this.root.visible = false; G.scene.add(this.root); this.fields(); this.parking(); this.lookout(); this.kiosk();
    this.forest = new Forest(this); await this.forest.build(); this.root.add(this.forest.root); await this.terrain(img, await this.forest.shade()); await this.trailbed(); this.drive(); { const d = this.d, m = d.cell * 6; await this.ring.build(this.look, new THREE.Vector4(d.x0 + m, d.z0 + m, d.x0 + (d.w - 1) * d.cell - m, d.z0 + (d.h - 1) * d.cell - m)); } this.built = true;
  }
  /** Height of the ground, triangle for triangle as it is drawn and as the solid tiles have it. */
  ground(x: number, z: number) {
    const d = this.d, u = Math.min(Math.max((x - d.x0) / d.cell, 0), d.w - 1.0001), v = Math.min(Math.max((z - d.z0) / d.cell, 0), d.h - 1.0001), c = u | 0, r = v | 0, fx = u - c, fz = v - r, H = this.H, w = d.w, a = H[r * w + c], b = H[r * w + c + 1], q = H[(r + 1) * w + c], e = H[(r + 1) * w + c + 1];
    return fx >= fz ? a + fx * (b - a) + fz * (e - b) : a + fz * (q - a) + fx * (e - q);
  }
  /** For Terrain.zone: an answer only inside the survey box, and only while someone is up here. */
  at = (x: number, z: number) => { const d = this.d; if (!this.on || x < d.x0 || z < d.z0 || x > d.x0 + (d.w - 1) * d.cell || z > d.z0 + (d.h - 1) * d.cell) return undefined; return this.ground(x, z); };
  inside(x: number, z: number) { const d = this.d; return !!d && x > d.x0 - 2000 && z > d.z0 - 2000 && x < d.x0 + d.w * d.cell + 2000 && z < d.z0 + d.h * d.cell + 2000; }
  /** How far along the trail a point is (s), and how far off it (d). */
  along(x: number, z: number) { return onLine(this.d.trail, x, z); }
  /** A point on the trail, s metres from the trailhead, with the way it goes. */
  point(s: number, out = new V()) { const D = this.dist, P = this.path; s = Math.max(0, Math.min(this.len, s)); let lo = 0, hi = D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= s) lo = m; else hi = m; } const k = (s - D[lo]) / Math.max(1e-6, D[hi] - D[lo]); out.lerpVectors(P[lo], P[hi], k); out.y = this.ground(out.x, out.z); return out; }
  heading(s: number) { const a = this.point(s - 1.5), b = this.point(s + 1.5); return Math.atan2(b.x - a.x, b.z - a.z); }
  /** Forest, rock or meadow from the aerial photograph: 0 to 1 for how dark and green a spot is. */
  green(x: number, z: number) { const d = this.d, i = Math.min(this.mw - 1, Math.max(0, ((x - d.x0) / ((d.w - 1) * d.cell) * this.mw) | 0)), j = Math.min(this.mw - 1, Math.max(0, ((z - d.z0) / ((d.h - 1) * d.cell) * this.mw) | 0)), o = (j * this.mw + i) * 4, r = this.mask[o], g = this.mask[o + 1], b = this.mask[o + 2], l = (r + g + b) / 3; return { l, g: g - (r + b) / 2 }; }
  rocky(x: number, z: number) { const d = this.d, c = Math.round((x - d.x0) / d.cell), r = Math.round((z - d.z0) / d.cell); return c >= 0 && r >= 0 && c < d.w && r < d.h && this.rk[r * d.w + c] === 1; }
  inLot(x: number, z: number) { return inPoly(this.d.park, x, z); }
  /** Distance to the trail (up to 200 m) and to the road (up to 80 m). */
  gap(x: number, z: number) { const d = this.d, c = Math.round((x - d.x0) / d.cell), r = Math.round((z - d.z0) / d.cell), o = c >= 0 && r >= 0 && c < d.w && r < d.h ? r * d.w + c : -1, f = (L: [number, number][], g: Int16Array, cap: number) => { const i = o < 0 ? -1 : g[o]; if (i < 0) return cap; let b = cap; for (let k = Math.max(0, i - 2); k < Math.min(L.length - 1, i + 2); k++) b = Math.min(b, seg(L[k], L[k + 1], x, z)); return b; }; return { t: f(d.trail, this.nt, 200), r: f(d.road, this.nr, 80) }; }
  far(x: number, z: number) { const d = this.d, c = Math.round((x - d.x0) / d.cell), r = Math.round((z - d.z0) / d.cell); if (c < 0 || r < 0 || c >= d.w || r >= d.h) return true; const o = r * d.w + c; return this.nt[o] < 0 && this.nr[o] < 0; }
  /** Builds the cell lookups behind gap and rocky. */
  private fields() {
    const d = this.d, w = d.w, h = d.h, mk = (L: [number, number][], rad: number) => { const a = new Int16Array(w * h).fill(-1), best = new Float32Array(w * h).fill(1e12), R = Math.ceil(rad / d.cell);
      for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (d.cell * 2)));
        for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, ci = Math.round((x - d.x0) / d.cell), cj = Math.round((z - d.z0) / d.cell);
          for (let j = Math.max(0, cj - R); j <= Math.min(h - 1, cj + R); j++) for (let c = Math.max(0, ci - R); c <= Math.min(w - 1, ci + R); c++) { const dx = d.x0 + c * d.cell - x, dz = d.z0 + j * d.cell - z, q = dx * dx + dz * dz, o = j * w + c; if (q < best[o] && q < rad * rad) { best[o] = q; a[o] = i; } } } }
      return a; };
    this.nt = mk(d.trail, 204); this.nr = mk(d.road, 84); this.rk = new Uint8Array(w * h);
    for (const r of d.rock) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of r.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let j = Math.max(0, Math.floor((z0 - d.z0) / d.cell)); j <= Math.min(h - 1, Math.ceil((z1 - d.z0) / d.cell)); j++) for (let c = Math.max(0, Math.floor((x0 - d.x0) / d.cell)); c <= Math.min(w - 1, Math.ceil((x1 - d.x0) / d.cell)); c++) if (inPoly(r.p, d.x0 + c * d.cell, d.z0 + j * d.cell)) this.rk[j * w + c] = 1; }
  }

  // ---------------- the ground
  private async terrain(img: THREE.Texture, shade: THREE.Texture) {
    const tl = new THREE.TextureLoader(), tex = async (n: string, srgb = true) => { const t = await tl.loadAsync(`assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, [soil, stone, dirt, soilN, stoneN] = await Promise.all([tex('soil'), tex('stone'), tex('dirt'), tex('soil_n', false), tex('stone_n', false)]), d = this.d, SX = (d.w - 1) * d.cell, SZ = (d.h - 1) * d.cell;
    const m = new THREE.MeshStandardMaterial({ map: img, roughness: .96 }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uSoil: { value: soil }, uStone: { value: stone }, uDirt: { value: dirt }, uSoilN: { value: soilN }, uStoneN: { value: stoneN }, uShade: { value: shade } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN;uniform sampler2D uSoil,uStone,uDirt,uSoilN,uStoneN,uShade;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <map_fragment>', `vec4 ae=texture2D(map,vMapUv);vec3 a=pow(ae.rgb,vec3(.92))*1.12;float lum=dot(a,vec3(.3,.55,.15)),gr=a.g-(a.r+a.b)*.5;a=mix(a,a*vec3(.56,.6,.66),smoothstep(.28,.7,lum));vec3 N=normalize(vN);float slope=1.-N.y;
 float under=clamp((1.-texture2D(uShade,vMapUv).r)*1.25,0.,1.),cd=distance(vW,cameraPosition),fr=smoothstep(60.,620.,cd);
 vec2 q=vW.xz*.22;vec3 so=texture2D(uSoil,q).rgb,st=texture2D(uStone,q*.6).rgb*.6+texture2D(uStone,q*.17).rgb*.4,dr=texture2D(uDirt,q*1.3).rgb;float rock=clamp(smoothstep(.22,.42,lum-gr*1.6)+smoothstep(.35,.6,slope),0.,1.);
 float mp=nn(vW.xz*.15)*.6+nn(vW.xz*.9)*.4,un=smoothstep(.05,.45,under);
 vec3 duff=mix(so*vec3(.8,.6,.44),dr*vec3(.74,.58,.42),nn(vW.xz*.08)),moss=mix(so,dr,.3)*vec3(.5,.74,.3)*1.15,meadow=mix(dr*vec3(.66,.58,.42),so*vec3(.44,.6,.28),smoothstep(-.02,.07,gr)*.8+.2)*(.85+.3*nn(vW.xz*.4));
 vec3 fl=mix(meadow,duff,un);fl=mix(fl,moss,smoothstep(.52,.72,mp)*(.35+un*.65)*(1.-rock));fl*=.9+nn(vW.xz*2.3)*.2;
 vec3 sg=mix(vec3(dot(st,vec3(.33))),st,.35)*vec3(.84,.86,.9)*(.42+lum*.22);
 float jt=nn(vW.xz*.35+vW.y*.2),crack=smoothstep(.035,0.,abs(jt-.5))*.55+smoothstep(.02,0.,abs(nn(vW.zx*1.1)-.5))*.3;sg*=1.-crack*rock;sg*=.82+.3*nn(vW.xz*.05+3.);
 float hi=smoothstep(1250.,1400.,vW.y),hth=hi*smoothstep(.3,.56,nn(vW.xz*.11)+nn(vW.xz*.55)*.35)*(1.-smoothstep(.32,.58,slope));
 rock=max(rock,smoothstep(1555.,1600.,vW.y)*smoothstep(.45,.7,nn(vW.xz*.09+5.)+nn(vW.xz*.6)*.3));
 vec3 heath=mix(vec3(.11,.15,.06),vec3(.2,.17,.08),nn(vW.xz*.7))*(.8+.4*nn(vW.xz*3.1));heath=mix(heath,vec3(.3,.12,.07),smoothstep(.7,.9,nn(vW.xz*.4+7.))*.5);
 float rk=rock*(1.-hth);vec3 nr=mix(mix(fl*(1.-.25*hi),heath,hth),sg,rk)*mix(1.,.72,un),fa=mix(a*(1.-.18*hi),mix(a*.6+sg*.5,heath*1.2,hth*.6),max(rock,hth)*.7);float fl2=dot(fa,vec3(.3,.59,.11));fa=mix(fa,vec3(fl2)*vec3(.8,.83,.86)*.78,smoothstep(.3,.55,fl2)*.75)*mix(1.,.86,hi);fa=mix(fa,fa*vec3(.86,1.,.8),smoothstep(.0,.05,gr)*.5);fa=mix(fa,mix(heath*1.5,fa*.75,rock),.5*hi);nr=mix(nr,mix(heath*1.3,nr*.85,rk),.35*hi);vec3 c=mix(nr,fa,fr);c*=mix(1.,.62,fr);c=mix(c,c*vec3(.86,.95,.9),fr);

 diffuseColor.rgb*=c;`)
        .replace('#include <normal_fragment_maps>', '{vec2 t1=texture2D(uSoilN,q).xy*2.-1.,t2=texture2D(uStoneN,q*.6).xy*2.-1.,t=mix(t1,t2,rock)*(1.-fr*.6)*.85;normal=normalize((viewMatrix*vec4(normalize(N+vec3(t.x,0.,t.y)),0.)).xyz);}');
    }; m.customProgramCacheKey = () => 'pilchuck3';
    const nx = Math.ceil((d.w - 1) / TILE), nz = Math.ceil((d.h - 1) / TILE);
    for (let tj = 0; tj < nz; tj++) { await new Promise(r => setTimeout(r, 0)); for (let ti = 0; ti < nx; ti++) { const geo = [1, 2, 4].map(st => this.grid(ti * TILE, tj * TILE, Math.min(TILE, d.w - 1 - ti * TILE), Math.min(TILE, d.h - 1 - tj * TILE), st, SX, SZ)), mesh = new THREE.Mesh(geo[2], m); mesh.receiveShadow = true; this.root.add(mesh); this.tiles.push({ mesh, geo, cx: d.x0 + (ti + .5) * TILE * d.cell, cz: d.z0 + (tj + .5) * TILE * d.cell, lod: 2 }); } }
  }
  /** One tile of ground at every st-th survey point, with a skirt that hides the step to a coarser neighbour. */
  private grid(c0: number, r0: number, nc: number, nr: number, st: number, SX: number, SZ: number) {
    const d = this.d, H = this.H, cols = Math.ceil(nc / st) + 1, rows = Math.ceil(nr / st) + 1, P: number[] = [], U: number[] = [], I: number[] = [], C = (k: number) => Math.min(c0 + k * st, c0 + nc), R = (k: number) => Math.min(r0 + k * st, r0 + nr);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const c = C(i), r = R(j), x = d.x0 + c * d.cell, z = d.z0 + r * d.cell; P.push(x, H[r * d.w + c], z); U.push((x - d.x0) / SX, 1 - (z - d.z0) / SZ); }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + 1, q = a + cols, e = q + 1; I.push(a, q, e, a, e, b); }
    // normals from the surface alone; the skirt takes the normal of the vertex it hangs from, so it shades like the ground above it instead of a sunlit wall
    const s0 = new THREE.BufferGeometry(); s0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s0.setIndex(I); s0.computeVertexNormals(); const N = Array.from(s0.getAttribute('normal').array as Float32Array); s0.dispose();
    const edge = (L: number[]) => { const o = P.length / 3; for (const v of L) { P.push(P[v * 3], P[v * 3 + 1] - 6 * st, P[v * 3 + 2]); U.push(U[v * 2], U[v * 2 + 1]); N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); } for (let k = 0; k < L.length - 1; k++) I.push(L[k], L[k + 1], o + k + 1, L[k], o + k + 1, o + k); };
    const top = [...Array(cols).keys()], bot = top.map(i => (rows - 1) * cols + i), left = [...Array(rows).keys()].map(j => j * cols), right = left.map(v => v + cols - 1); edge(top.slice().reverse()); edge(bot); edge(left); edge(right.slice().reverse());
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
  /** Solid ground: one trimesh per small tile around whoever is up here. */
  private solid(px: number, pz: number) {
    const d = this.d, want = new Set<string>(), ci = Math.floor((px - d.x0) / (PHYS * d.cell)), cj = Math.floor((pz - d.z0) / (PHYS * d.cell));
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (i < 0 || j < 0 || i * PHYS >= d.w - 1 || j * PHYS >= d.h - 1) continue; const k = key(i, j); want.add(k); if (this.phys.has(k)) continue;
      const c0 = i * PHYS, r0 = j * PHYS, nc = Math.min(PHYS, d.w - 1 - c0), nr = Math.min(PHYS, d.h - 1 - r0), v = new Float32Array((nc + 1) * (nr + 1) * 3), ix = new Uint32Array(nc * nr * 6); let o = 0;
      for (let r = 0; r <= nr; r++) for (let c = 0; c <= nc; c++) { v[o++] = d.x0 + (c0 + c) * d.cell; v[o++] = this.H[(r0 + r) * d.w + c0 + c]; v[o++] = d.z0 + (r0 + r) * d.cell; } o = 0;
      for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const a = r * (nc + 1) + c, b = a + 1, q = a + nc + 1, e = q + 1; ix.set([a, q, e, a, e, b], o); o += 6; }
      this.phys.set(k, G.phys.createCollider(G.R.ColliderDesc.trimesh(v, ix).setCollisionGroups(grp(CG.TERRAIN, 0xffff)).setFriction(.9))); }
    for (const [k, c] of this.phys) if (!want.has(k)) { G.phys.removeCollider(c, false); this.phys.delete(k); }
  }

  // ---------------- trail, road, lot
  /** A strip laid on the ground along a line: soft at the edges, a little worn in the middle. */
  private ribbon(L: [number, number][], w: number, m: THREE.Material, lift: number) {
    const P: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color(1, 1, 1), edge = new THREE.Color(.82, .78, .7); let n = 0;
    const pts: [number, number][] = []; for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.2)); for (let t = 0; t < k; t++) pts.push([ax + (bx - ax) * t / k, az + (bz - az) * t / k]); } pts.push(L.at(-1)!);
    for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l, ww = w * (.85 + .3 * Math.abs(Math.sin(i * .37)));
      for (const k of [-1, -.4, .4, 1]) { const x = pts[i][0] + sx * ww * k * .5, z = pts[i][1] + sz * ww * k * .5; P.push(x, this.ground(x, z) + lift, z); const q = Math.abs(k) > .9 ? edge : c; C.push(q.r, q.g, q.b, Math.abs(k) > .9 ? 0 : 1); }
      if (i) { const o = n - 4; for (let k = 0; k < 3; k++) I.push(o + k, n + k + 1, n + k, o + k, o + k + 1, n + k + 1); } n += 4; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals();
    const e = new THREE.Mesh(g, m); e.receiveShadow = true; e.renderOrder = 1; this.root.add(e);
  }
  /** The tread of Trail #700 and the gravel of Forest Road 42: packed dirt and stones in world space, ragged at the edges, gravel showing through up high. */
  private lotMesh?: THREE.Mesh;
  private async trailbed() {
    const tl = new THREE.TextureLoader(), tex = async (n: string, srgb = true) => { const t = await tl.loadAsync(`assets/tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const [dirt, gravel, dn, gn] = await Promise.all([tex('dirt'), tex('gravel'), tex('dirt_n', false), tex('gravel_n', false)]);
    const bed = (a: THREE.Texture, b: THREE.Texture, an: THREE.Texture, bn: THREE.Texture, tint: string, sc: number, hi: number) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, color: tint, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      m.onBeforeCompile = s => { Object.assign(s.uniforms, { uA: { value: a }, uB: { value: b }, uAn: { value: an }, uBn: { value: bn } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D uA,uB,uAn,uBn;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}')
          .replace('#include <color_fragment>', `#include <color_fragment>
 vec2 q=vW.xz*${sc.toFixed(2)};float up=smoothstep(${hi.toFixed(1)},${(hi + 140).toFixed(1)},vW.y+nn(vW.xz*.1)*40.),gv=clamp(up+smoothstep(.62,.8,nn(vW.xz*.4))*.5,0.,1.);vec3 t=mix(texture2D(uA,q).rgb,texture2D(uB,q*.8).rgb,gv);diffuseColor.rgb*=t*(.85+nn(vW.xz*1.7)*.3)*mix(vec3(1.),vec3(.8,.84,.92),up);
 diffuseColor.a=smoothstep(.15,.75,vColor.a+(nn(vW.xz*1.4)-.5)*.7+(nn(vW.xz*5.)-.5)*.25);`)
          .replace('#include <normal_fragment_maps>', '{vec2 t=mix(texture2D(uAn,q).xy,texture2D(uBn,q*.8).xy,gv)*2.-1.;normal=normalize((viewMatrix*vec4(normalize(vec3(t.x*.9,1.,t.y*.9)),0.)).xyz);}'); };
      m.customProgramCacheKey = () => 'pk-bed' + sc; return m; };
    this.ribbon(this.d.trail, 2.2, bed(dirt, gravel, dn, gn, '#c9b090', .55, 1330), .05); const d = this.d, inBox = ([x, z]: [number, number]) => x > d.x0 + 8 && z > d.z0 + 8 && x < d.x0 + (d.w - 1) * d.cell - 8 && z < d.z0 + (d.h - 1) * d.cell - 8, R = d.road.slice(d.road.findIndex(inBox));
    const gr = bed(gravel, gravel, gn, gn, '#a29a8c', .35, 0); if (this.lotMesh) this.lotMesh.material = gr;
    this.ribbon(R, 5.6, gr, .07);
  }
  private parking() {
    const d = this.d, P = d.park, sh = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, z))), g = new THREE.ShapeGeometry(sh), p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i); p.setXYZ(i, x, this.ground(x, z) + .06, z); } g.computeVertexNormals(); if ((g.attributes.normal as THREE.BufferAttribute).getY(0) < 0) { const ix = g.index!.array as Uint16Array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 4).fill(1), 4)); const e = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#8a857a', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); e.receiveShadow = true; this.root.add(e); this.lotMesh = e;
    // the van waits on the side of the lot nearest the trail
    let cx = 0, cz = 0; for (const [x, z] of P) { cx += x; cz += z; } cx /= P.length; cz /= P.length; const t = d.trail[0], k = .45; this.lot.set(cx + (t[0] - cx) * k, 0, cz + (t[1] - cz) * k); this.lot.y = this.ground(this.lot.x, this.lot.z); this.lotYaw = Math.atan2(t[0] - cx, t[1] - cz) + Math.PI / 2;
  }
  /** The club's van: the work van from campus with the Peaks and Professors crest on both sides. */
  private drive() {
    const c = CARS.van; if (!c) return; const b = c.b, m = new THREE.Mesh(b.g, b.m); m.castShadow = true; m.position.y = -b.size.y * 0 + .02; this.van.add(m);
    const t = new THREE.TextureLoader().load('assets/tex/pnp_logo.webp'); t.colorSpace = THREE.SRGBColorSpace; const lm = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .1, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), lm); q.position.set(s * (b.size.x / 2 + .012), b.size.y * .55, -b.size.z * .08); q.rotation.y = s * Math.PI / 2; this.van.add(q); }
    this.van.visible = false; this.root.add(this.van);
  }
  /** The van's way in: the last stretch of the road, then into its spot in the lot, as a smooth curve measured in metres. */
  private way?: { c: THREE.CatmullRomCurve3; len: number };
  /** Where the van is on the drive up, k from 0 (on the road) to 1 (parked): position on the ground, heading, and the pitch and roll of the body over its wheels. */
  road(k: number, out = new V()) {
    if (!this.way) { const L = this.d.road, d = this.d; let i = L.length - 1, run = 0; while (i > 0 && run < 190 && L[i - 1][0] > d.x0 + 40 && L[i - 1][1] > d.z0 + 40 && L[i - 1][0] < d.x0 + (d.w - 1) * d.cell - 40 && L[i - 1][1] < d.z0 + (d.h - 1) * d.cell - 40) { run += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); i--; } const P = L.slice(i).map(([x, z]) => new V(x, 0, z)), end = P.at(-1)!, f = new V(Math.sin(this.lotYaw), 0, Math.cos(this.lotYaw)), pre = this.lot.clone().addScaledVector(f, -9); pre.y = 0;
      const pts = P.filter((p, i) => i === 0 || p.distanceTo(P[i - 1]) > 3); if (pre.distanceTo(end) > 4) pts.push(pre); pts.push(this.lot.clone().setY(0)); const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); this.way = { c, len: c.getLength() }; }
    const { c } = this.way, u = THREE.MathUtils.clamp(k, 0, 1), p = c.getPointAt(u, out), a = c.getPointAt(Math.max(0, u - .004)), b = c.getPointAt(Math.min(1, u + .004)), yaw = Math.atan2(b.x - a.x, b.z - a.z), fx = Math.sin(yaw), fz = Math.cos(yaw), g = (f: number, s: number) => this.ground(p.x + fx * f + fz * s, p.z + fz * f - fx * s);
    const fl = g(1.7, -.9), fr = g(1.7, .9), bl = g(-1.7, -.9), br = g(-1.7, .9); p.y = (fl + fr + bl + br) / 4; return { p, yaw, pitch: -Math.atan2((fl + fr) / 2 - (bl + br) / 2, 3.4), roll: Math.atan2((fr + br) / 2 - (fl + bl) / 2, 1.8), len: this.way.len };
  }

  // ---------------- built things
  private kiosk() {
    const t = this.d.trail, x = t[0][0], z = t[0][1], a = Math.atan2(t[2][0] - x, t[2][1] - z), y = this.ground(x, z), k = new Kit(), wood = '#6b4a2e', s = { c: wood, g: .9 };
    for (const e of [-1, 1]) k.box(.16, 2.7, .16, { p: [e * 1.1, 1.35, 0], ...s }); k.box(2.7, .08, .9, { p: [0, 2.72, 0], r: [.18, 0, 0], c: '#3f3a33', g: .9 }); k.box(2.1, 1.3, .1, { p: [0, 1.55, 0], c: '#7a5a3a', g: .9 }); k.box(1.9, 1.1, .02, { p: [0, 1.55, .06], c: '#d9cfb4', g: .9 });
    const g = new THREE.Group(), m = new THREE.Mesh(k.geo(), KM); m.castShadow = m.receiveShadow = true; g.add(m);
    const c = document.createElement('canvas'); c.width = 512; c.height = 300; const q = c.getContext('2d')!; q.fillStyle = '#5b3f26'; q.fillRect(0, 0, 512, 300); q.fillStyle = '#f2e7c9'; q.textAlign = 'center'; q.font = '700 46px system-ui'; q.fillText('MOUNT PILCHUCK', 256, 74); q.font = '600 34px system-ui'; q.fillText('TRAIL No. 700', 256, 124); q.font = '28px system-ui'; q.fillText('Lookout 2.7 mi  ·  2300 ft gain', 256, 184); q.font = '24px system-ui'; q.fillText('Mt. Baker-Snoqualmie National Forest', 256, 240);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.08), new THREE.MeshStandardMaterial({ map: tx, roughness: .85 })); sign.position.set(0, 1.55, .075); g.add(sign);
    g.position.set(x + Math.cos(a) * 2.6, y, z - Math.sin(a) * 2.6); g.rotation.y = a + Math.PI; this.root.add(g);
    for (const e of [-1, 1]) this.fixedD.push(G.R.ColliderDesc.cylinder(1.35, .1).setTranslation(g.position.x + Math.cos(g.rotation.y) * e * 1.1, y + 1.35, g.position.z - Math.sin(g.rotation.y) * e * 1.1));
  }
  /** The 1938 L-4 cab on the summit rocks, with its catwalk, shutters propped open and the firefinder inside. */
  private lookout() {
    const L = this.d.look, n = L.length - 1; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += L[i][0]; cz += L[i][1]; } cx /= n; cz /= n; const yaw = Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1]);
    let lo = 1e9, hi = -1e9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const y = this.ground(cx + i, cz + j); lo = Math.min(lo, y); hi = Math.max(hi, y); } const F = hi + .5, base = F - lo + 1.2;
    // the stairs come up on the side the trail arrives from
    const t = this.d.trail, from = t[Math.max(0, t.length - 4)], fx = from[0] - cx, fz = from[1] - cz, rel = Math.atan2(fx, fz) - yaw, side = Math.round(rel / (Math.PI / 2)) * Math.PI / 2, sy = yaw + side;
    this.look = { x: cx, z: cz, y: F, yaw, stair: new V(cx + Math.sin(sy) * 5.6, 0, cz + Math.cos(sy) * 5.6), base, deck: 3.3 }; this.look.stair.y = this.ground(this.look.stair.x, this.look.stair.z);
    const k = new Kit(), W = '#f1efe8', T = '#d8d2c3', wood = '#8a6f52', C = 2.15, deck = 3.3, wall = 2.3;
    k.box(deck * 2, .14, deck * 2, { p: [0, -.07, 0], c: wood, g: .9 }); for (let i = -7; i < 8; i++) k.box(.02, .005, deck * 2, { p: [i * .44, .003, 0], c: '#5d4a37', g: 1 });
    // the cab: siding below the window band, posts between the panes, a pyramid roof with a deep overhang
    for (let s = 0; s < 4; s++) { const r = s * Math.PI / 2, ox = Math.sin(r), oz = Math.cos(r), rot: [number, number, number] = [0, r, 0], P = (a: number, y: number, b: number): [number, number, number] => [ox * a + oz * b, y, oz * a - ox * b];
      k.box(C * 2, 1.0, .12, { p: P(C, .5, 0), r: rot, c: W, g: .8 }); k.box(C * 2 + .1, .12, .16, { p: P(C, 1.04, 0), r: rot, c: T, g: .7 }); k.box(C * 2 + .1, .2, .16, { p: P(C, wall - .1, 0), r: rot, c: T, g: .7 });
      for (let i = 0; i <= 4; i++) k.box(.09, wall - 1.1, .14, { p: P(C, 1.1 + (wall - 1.1) / 2 - .05, -C + i * C / 2), r: rot, c: W, g: .7 });
      // shutters propped out over the windows
      k.add(new THREE.BoxGeometry(C * 2, .05, 1.1).translate(0, 0, .55).rotateX(-.32).rotateY(r), { p: P(C, wall + .02, 0), c: '#cfc8b8', g: .85 });
      for (let i = -1; i <= 1; i += 2) { k.box(.07, 1.05, .07, { p: P(deck - .04, .52, i * (deck - .04)), r: rot, c: wood, g: .9 }); } k.box(deck * 2, .07, .06, { p: P(deck - .03, 1.05, 0), r: rot, c: wood, g: .9 }); k.box(deck * 2, .05, .04, { p: P(deck - .03, .55, 0), r: rot, c: wood, g: .9 }); }
    k.add(new THREE.ConeGeometry(C * 1.62, 1.35, 4, 1).rotateY(Math.PI / 4), { p: [0, wall + .67, 0], c: '#38423f', g: .8 }); k.cyl(.07, .07, .5, { p: [0, wall + 1.55, 0], c: '#6f7376', g: .4, m: .7 }); k.sph(.09, { p: [0, wall + 1.8, 0], c: '#c9a227', g: .3, m: .8 });
    k.box(C * 2 - .2, .05, C * 2 - .2, { p: [0, wall - .02, 0], c: '#d7cfbf', g: .9 }); k.cyl(.12, .16, .95, { p: [0, .48, 0], c: '#4b3a2a', g: .8 }); k.cyl(.48, .48, .06, { p: [0, .98, 0], c: '#6b5a44', g: .7 }); k.cyl(.42, .42, .01, { p: [0, 1.015, 0], c: '#e4dcc4', g: .9 }); k.tor(.44, .02, { p: [0, 1.03, 0], r: [Math.PI / 2, 0, 0], c: '#a98b4b', g: .3, m: .8 });
    k.box(1.9, .5, .85, { p: [-1.1, .25, 1.4], c: '#5b4a3a', g: .9 }); k.box(.6, .75, .6, { p: [1.5, .38, -1.5], c: '#6b6458', g: .6, m: .4 });
    // open timber stairs up the rock pile: treads between two stringers, posts down to the rock every few steps
    let steps = 0; { const sr = side, dx = Math.sin(sr), dz = Math.cos(sr), lx = Math.cos(sr), lz = -Math.sin(sr), gl = (a: number, o: number) => { const x = dx * a + lx * o, z = dz * a + lz * o; return this.ground(cx + x * Math.cos(yaw) + z * Math.sin(yaw), cz - x * Math.sin(yaw) + z * Math.cos(yaw)) - F; };
      let n = 0; for (; n < 80; n++) { const a = deck + .35 + n * .32, y = -n * .33 - .12; if (y < Math.max(gl(a, -.7), gl(a, .7)) - .1) break; steps = n + 1; k.box(1.3, .07, .38, { p: [dx * a, y + .06, dz * a], r: [0, sr, 0], c: '#9a7b58', g: .9 }); }
      const a0 = deck + .1, a1 = deck + .35 + n * .32, y1 = -n * .33 - .12, len = Math.hypot(a1 - a0, y1), am = (a0 + a1) / 2, pitch = Math.atan2(-y1, a1 - a0);
      for (const o of [-.7, .7]) { k.add(new THREE.BoxGeometry(.08, .3, len).rotateX(pitch).rotateY(sr), { p: [dx * am + lx * o, y1 / 2 - .05, dz * am + lz * o], c: wood, g: .9 });
        for (let i = 2; i < n; i += 4) { const a = deck + .35 + i * .32, y = -i * .33 - .2, g0 = gl(a, o); if (y - g0 > .2) k.box(.1, y - g0 + .3, .1, { p: [dx * a + lx * o, (y + g0) / 2 - .15, dz * a + lz * o], r: [0, sr, 0], c: wood, g: .9 }); }
        k.add(new THREE.CylinderGeometry(.035, .035, len, 6).rotateX(Math.PI / 2 + pitch).rotateY(sr), { p: [dx * am + lx * o, y1 / 2 + .9, dz * am + lz * o], c: wood, g: .9 }); } }
    const g = new THREE.Group(), m = new THREE.Mesh(k.geo(), KM); m.castShadow = m.receiveShadow = true; g.add(m);
    const glass = new THREE.MeshStandardMaterial({ color: '#b9d4de', roughness: .05, metalness: .2, transparent: true, opacity: .22, depthWrite: false }); for (let s = 0; s < 4; s++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(C * 2, wall - 1.15), glass); p.position.set(Math.sin(s * Math.PI / 2) * (C + .01), 1.1 + (wall - 1.15) / 2, Math.cos(s * Math.PI / 2) * (C + .01)); p.rotation.y = s * Math.PI / 2; g.add(p); const b = p.clone(); b.rotation.y += Math.PI; g.add(b); }
    g.position.set(cx, F, cz); g.rotation.y = yaw; this.root.add(g); g.updateMatrixWorld(true);
    { // the dry-stone footing, cut stone laid in courses
      // battered walls (wider at the foot), the granite blocks of the summit piled against them (Forest), and a poured cap under the deck
      const w = deck * 2 + .2, R = w / Math.SQRT2, tx = new THREE.TextureLoader().load('assets/tex/stone.webp'); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(4 * w / 1.6, base / 1.6); tx.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R * (1 + .16 * Math.min(1, base / 4)), base, 4, 1).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ map: tx, color: '#8d8880', roughness: .95 })); m.position.y = -base / 2 - .25; m.castShadow = m.receiveShadow = true; g.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + .35, .26, w + .35), new THREE.MeshStandardMaterial({ color: '#9a978f', roughness: .9 })); cap.position.y = -.27; cap.castShadow = cap.receiveShadow = true; g.add(cap); }
    // solid: the rock base, the deck rails, the cab walls with the door on the stairs side, a ramp under the steps
    const q = new THREE.Quaternion(), Rq = (r: THREE.Euler) => { q.setFromEuler(r); return { x: q.x, y: q.y, z: q.z, w: q.w }; }, at = (a: number, y: number, b: number) => g.localToWorld(new V(a, y, b)), box = (hx: number, hy: number, hz: number, p: THREE.Vector3, r: THREE.Euler) => this.fixedD.push(G.R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(p.x, p.y, p.z).setRotation(Rq(r)));
    box(deck + .1, base / 2, deck + .1, at(0, -base / 2, 0), new THREE.Euler(0, yaw, 0));
    for (let s = 0; s < 4; s++) { const r = s * Math.PI / 2, door = Math.abs(((r - side) % 6.283 + 6.283) % 6.283) < .1, E = new THREE.Euler(0, yaw + r, 0), o = (a: number, y: number, b: number) => at(Math.sin(r) * a + Math.cos(r) * b, y, Math.cos(r) * a - Math.sin(r) * b);
      if (door) { box(.75, .55, .03, o(deck, .55, -deck + .75), E); box(.75, .55, .03, o(deck, .55, deck - .75), E); box(.7, wall / 2, .07, o(C, wall / 2, -C + .7), E); box(.7, wall / 2, .07, o(C, wall / 2, C - .7), E); }
      else { box(deck, .55, .03, o(deck, .55, 0), E); box(C, wall / 2, .07, o(C, wall / 2, 0), E); } }
    const run = steps * .32 + .35, rise = steps * .33 + .12, rl = Math.hypot(rise, run), ac = deck + run / 2; box(.65, .08, rl / 2, at(Math.sin(side) * ac, -rise / 2 - .06, Math.cos(side) * ac), new THREE.Euler(Math.atan2(rise, run), yaw + side, 0, 'YXZ'));
  }

  // ---------------- in and out
  /** Shows the mountain and makes it solid. */
  /** The real country around the box, in the far scene. */ ring = new Ring();
  enter() {
    if (this.on || !this.built) return; this.on = true; this.root.visible = true; G.world.T.zone = this.at; G.world.away = true; this.ring.show(true); G.world.sky.water.visible = false;
    this.fixed = this.fixedD.map(c => G.phys.createCollider(c.setCollisionGroups(grp(CG.BUILD, 0xffff)).setFriction(.9))); this.forest.jump();
  }
  /** Back to campus: nothing of the mountain is drawn or solid. */
  leave() {
    if (!this.on) return; this.on = false; this.root.visible = false; G.world.T.zone = null; G.world.away = false; this.forest.clear(); this.ring.show(false); G.world.sky.water.visible = true;
    for (const c of this.phys.values()) G.phys.removeCollider(c, false); this.phys.clear();     for (const c of this.fixed) G.phys.removeCollider(c, false); this.fixed = [];
  }
  /** c: where the camera is, p: where the player is. */
  update(c: THREE.Vector3, p: THREE.Vector3) {
    if (!this.on) return; this.solid(p.x, p.z); if (this.fT < G.t - .1) this.F.set(p.x, p.y + 1.4, p.z); this.forest.update(c, this.F, p);
    for (const t of this.tiles) { const q = Math.hypot(t.cx - c.x, t.cz - c.z), l = q < 420 ? 0 : q < 1100 ? 1 : 2; if (l !== t.lod) { t.lod = l; t.mesh.geometry = t.geo[l]; } }
  }
  /** What the camera looks at this frame, so no tree stands in the way. Without one, the player. */ private F = new V(); private fT = -1;
  focus(t: THREE.Vector3) { this.F.copy(t); this.fT = G.t; }
  /** Moves the shown area at once, after a cut or a teleport. */
  jump() { this.forest.jump(); }
}
