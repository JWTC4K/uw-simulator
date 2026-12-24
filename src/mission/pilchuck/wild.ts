/** What everything on Mount Pilchuck shares: the painted textures, the mountain air (blue distance, mist in the trees, the sea of cloud in the valleys) and a builder for sawn and weathered timber. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { U } from '../../world/materials';
import { Rng } from '../../world/types';

const cache = new Map<string, Promise<THREE.Texture>>();
/** A tiling texture painted by tools/make_pnw.py, or one of the game's own with a path. Data maps stay linear. */
export function tex(n: string, srgb = !n.endsWith('_n'), repeat = true) { let t = cache.get(n); if (!t) cache.set(n, t = new THREE.TextureLoader().loadAsync(n.includes('/') ? n : `assets/pnw/${n}.webp`).then(t => { if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })); return t; }

/** Mist: how thick it lies in the trees, and up to which height. Sun: colour and direction, for the glow of the air towards it. */
export const AIR = { uMist: { value: new THREE.Vector4(0, 1100, 0, 0) }, uSunC: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uCloudC: { value: new THREE.Color(.8, .84, .9) }, uGust: { value: .5 } };
export function updateAir(mist: number, top: number) {
  const s = G.world.sky, u = AIR; u.uMist.value.set(mist, top, U.uTime.value, 0); u.uSunC.value.copy(s.sun.color).multiplyScalar(s.sun.visible ? s.sun.intensity : 0); u.uSunD.value.copy(s.dir);
  const f = (s.scene.fog as THREE.FogExp2).color; u.uCloudC.value.copy(f).multiplyScalar(.75).add(new THREE.Color().copy(u.uSunC.value).multiplyScalar(.13 * Math.max(.15, s.dir.y + .25)));
}
/** The hash and noise most of the ground shaders use. */
export const NOISE = 'float hh(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}';
const FOG = `{vec3 fv=vW-cameraPosition;float fd=length(fv);fv/=fd;float mu=max(dot(fv,uSunD),0.);vec3 glow=uSunC*vec3(1.,.86,.66)*(.03+.07*pow(mu,5.)+.08*pow(mu,28.));
 float a=1.-exp(-fd*.00016);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.70,.84,1.06)+glow*.5,a);
 float top=uMist.y,lay=clamp((top-min(vW.y,cameraPosition.y))/90.,0.,1.),m=1.-exp(-max(fd-5.,0.)*.0075*uMist.x*lay);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*.56+glow*2.3,m*.86);}`;
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
/** Gives a material the mountain air and the world position (vW). Extra edits run after. key must differ when the edits differ. */
export function wild<T extends THREE.Material>(m: T, key: string, edit?: (s: Shader) => void): T {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AIR, { uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform float uTime,uGust;').replace('#include <project_vertex>', '#include <project_vertex>\n{mat4 wm=modelMatrix;\n#ifdef USE_INSTANCING\nwm=wm*instanceMatrix;\n#endif\nvW=(wm*vec4(transformed,1.)).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform vec4 uMist;uniform vec3 uSunC,uSunD,uCloudC;uniform float uTime;${NOISE}`).replace('#include <fog_fragment>', `#ifdef USE_FOG\n${FOG}\n#endif`);
    edit?.(s);
  }; m.customProgramCacheKey = () => 'wild-' + key; return m;
}
/** Light through leaves: they glow when the sun is behind them. Goes into the emissive step. */
export const THROUGH = (k: number) => `#include <emissivemap_fragment>\n#if NUM_DIR_LIGHTS>0\n{float bk=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.2,1.15,.45)*directionalLights[0].color*bk*${k.toFixed(3)};}\n#endif`;

/** Plain arrays that grow into a geometry. */
export class Mesh3 {
  P: number[] = []; N: number[] = []; U: number[] = []; C: number[] = []; S: number[] = []; I: number[] = [];
  get n() { return this.P.length / 3; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r = 1, g = r, b = r, s = 0) { this.P.push(x, y, z); this.N.push(nx, ny, nz); this.U.push(u, v); this.C.push(r, g, b); this.S.push(s); return this.P.length / 3 - 1; }
  q(a: number, b: number, c: number, d: number) { this.I.push(a, b, c, a, c, d); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(this.S, 1)); g.setIndex(this.I); g.computeBoundingSphere(); return g; }
}

const V = THREE.Vector3, C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), n3 = new THREE.Matrix3();
type At = { p?: [number, number, number]; r?: [number, number, number]; c?: string };
/** Boards, posts and logs with the grain running along them, all in one draw. Lengths run along z before turning, except where a name says otherwise. */
export class Timber {
  m = new Mesh3(); private R: Rng; private base = new THREE.Matrix4();
  constructor(seed = 1) { this.R = new Rng(seed); }
  /** Everything added after this stands in this frame. */ frame(p: [number, number, number], r: [number, number, number] = [0, 0, 0]) { this.base.compose(new V(...p), Q.setFromEuler(E.set(r[0], r[1], r[2], 'YXZ')).clone(), new V(1, 1, 1)); return this; }
  private xf(o: At) { M.compose(new V(...(o.p ?? [0, 0, 0])), Q.setFromEuler(E.set(...(o.r ?? [0, 0, 0]), 'YXZ')), new V(1, 1, 1)).premultiply(this.base); n3.setFromMatrix4(M); C.set(o.c ?? '#8f8676'); }
  /** A board w wide (x), h thick (y) and l long (z), its long edges eased, a shade of its own. */
  board(w: number, h: number, l: number, o: At = {}, ease = Math.min(w, h) * .12) {
    this.xf(o); const R = this.R, col = R.i(5) * .2, u0 = col + .014, uw = .172, v0 = R.n(), t = R.r(.86, 1.12), hx = w / 2, hy = h / 2, e = ease, ring: [number, number][] = [[-hx + e, -hy], [hx - e, -hy], [hx, -hy + e], [hx, hy - e], [hx - e, hy], [-hx + e, hy], [-hx, hy - e], [-hx, -hy + e]], cr = C.r * t, cg = C.g * t, cb = C.b * t;
    const a = new V(), n = new V(), put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k = 1) => { a.set(x, y, z).applyMatrix4(M); n.set(nx, ny, nz).applyMatrix3(n3).normalize(); return this.m.v(a.x, a.y, a.z, n.x, n.y, n.z, u, v, cr * k, cg * k, cb * k); };
    for (let i = 0; i < 8; i++) { const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % 8], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L, wide = Math.min(1, L / .28), ua = u0 + uw * (1 - wide) * R.n(), ub = ua + uw * wide, k = i % 2 ? 1.12 : 1; this.m.q(put(x0, y0, -l / 2, nx, ny, 0, ua, v0, k), put(x1, y1, -l / 2, nx, ny, 0, ub, v0, k), put(x1, y1, l / 2, nx, ny, 0, ub, v0 + l / 1.5, k), put(x0, y0, l / 2, nx, ny, 0, ua, v0 + l / 1.5, k)); }
    for (const s of [-1, 1]) { const c = put(0, 0, s * l / 2, 0, 0, s, u0 + uw / 2, v0, .8), id = ring.map(([x, y]) => put(x, y, s * l / 2, 0, 0, s, u0 + uw * (.5 + x / w * .8), v0 + y * .3, .7)); for (let i = 0; i < 8; i++) s > 0 ? this.m.I.push(c, id[i], id[(i + 1) % 8]) : this.m.I.push(c, id[(i + 1) % 8], id[i]); }
    return this;
  }
  /** A post standing up: w by d, h tall, foot at p. */
  post(w: number, d: number, h: number, o: At = {}) { const p = o.p ?? [0, 0, 0], r = o.r ?? [0, 0, 0]; return this.board(w, d, h, { ...o, p: [p[0], p[1] + h / 2, p[2]], r: [r[0] - Math.PI / 2, r[1], r[2]] }); }
  /** A round log along z, a little crooked, thicker at one end, with cut ends. */
  log(r0: number, r1: number, l: number, o: At = {}, sides = 10) {
    this.xf(o); const R = this.R, t = R.r(.85, 1.1), col = R.i(5) * .2 + .014, v0 = R.n(), seg = Math.max(2, Math.min(8, Math.round(l / .8))), ph = R.n() * 6.28, a = new V(), n = new V(); let prev: number[] = [];
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k: number) => { a.set(x, y, z).applyMatrix4(M); n.set(nx, ny, nz).applyMatrix3(n3).normalize(); return this.m.v(a.x, a.y, a.z, n.x, n.y, n.z, u, v, C.r * t * k, C.g * t * k, C.b * t * k); };
    for (let j = 0; j <= seg; j++) { const k = j / seg, z = (k - .5) * l, rr = r0 + (r1 - r0) * k, bx = Math.sin(k * 3 + ph) * r0 * .16, by = Math.cos(k * 4 + ph) * r0 * .1, row: number[] = []; for (let i = 0; i <= sides; i++) { const q = i / sides * 6.283, w = 1 + .06 * Math.sin(q * 3 + ph) + .04 * Math.sin(q * 5 + k * 4); row.push(put(bx + Math.cos(q) * rr * w, by + Math.sin(q) * rr * w, z, Math.cos(q), Math.sin(q), 0, col + .172 * Math.abs(((i / sides) * 4) % 2 - 1), v0 + z / 1.5, .8 + .25 * Math.sin(q))); } if (j) for (let i = 0; i < sides; i++) this.m.q(prev[i], prev[i + 1], row[i + 1], row[i]); prev = row;
      if (j === 0 || j === seg) { const s = j ? 1 : -1, c = put(bx, by, z, 0, 0, s, col + .08, v0, 1.5), id = row.map((_, i) => { const q = i / sides * 6.283; return put(bx + Math.cos(q) * rr, by + Math.sin(q) * rr, z, 0, 0, s, col + .08 + Math.cos(q) * .05, v0 + Math.sin(q) * .05, 1.25); }); for (let i = 0; i < sides; i++) s > 0 ? this.m.I.push(c, id[i], id[i + 1]) : this.m.I.push(c, id[i + 1], id[i]); } }
    return this;
  }
  async mesh() { const [map, normalMap] = await Promise.all([tex('assets/tex/planks.webp', true), tex('assets/tex/planks_n.webp', false)]), m = wild(new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(.8, .8), vertexColors: true, roughness: .92, color: '#ffffff' }), 'timber', s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '{vec3 t=texture2D(map,vMapUv).rgb;diffuseColor.rgb*=clamp(t*7.2,.25,1.9);}'); }), e = new THREE.Mesh(this.m.geo(), m); e.castShadow = e.receiveShadow = true; return e; }
}

/** A picture drawn on a canvas, as a material for signs and boards. */
export function painted(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, o: THREE.MeshStandardMaterialParameters = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return wild(new THREE.MeshStandardMaterial({ map: t, roughness: .85, ...o }), 'paint'); }
