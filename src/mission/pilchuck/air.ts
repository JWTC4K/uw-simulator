/** The air over Mount Pilchuck: mist that drifts between the trunks, slanting light, and small things floating in it. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { Rng } from '../../world/types';
import { U } from '../../world/materials';
import { Sea, type Relief } from './sea';
import { AIR, updateAir } from './wild';
import type { Peak } from './peak';

/** A tiling cloud of noise: height in red, a finer one in green. */
function puffs() {
  const N = 256, R = new Rng(77), f = (n: number, seed: number) => { const g = Array.from({ length: n * n }, () => R.n()); void seed; return (x: number, y: number) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), q = (p: number, r: number) => g[(r % n) * n + (p % n)]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; };
  const L = [4, 8, 16, 32, 64].map(f), M = [8, 16, 32, 64, 128].map(f), d = new Uint8Array(N * N * 4), oct = (O: typeof L, x: number, y: number) => { let s = 0, a = .5, t = 0; for (const o of O) { s += a * (1 - Math.abs(2 * o(x, y) - 1)) ** 1.3; t += a; a *= .52; } return s / t; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = oct(L, x, y) * 255; d[o + 1] = oct(M, x, y) * 255; d[o + 2] = R.n() * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export class Air {
  /** The clouds in the valleys below. */ sea: Sea | null = null; private sheets!: THREE.Mesh; private beams!: THREE.Mesh; private motes!: THREE.Points; root = new THREE.Group(); private at = new THREE.Vector2(1e9, 0); private u = { uPuff: { value: null as THREE.Texture | null }, uOn: { value: 0 }, uShaft: { value: 0 } };
  /** How misty the trees are, 0 to 1, and how strong the slanting light. Set by the hike. */ mist = .5; shafts = 1;
  constructor(private pk: Peak) { }
  /** land: the relief the clouds lie on. */
  async build(land: Relief) {
    this.sea = new Sea(land); G.world.far.scene.add(this.sea.mesh);
    this.u.uPuff.value = puffs();
    // ---- mist: wide soft sheets that hang between the trunks and drift
    const quad = (n: number, cross = 1) => { const q = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); if (cross > 1) { const c = b.clone().rotateY(Math.PI / 2), A = b.attributes, B = c.attributes, m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute([...A.position.array as Float32Array, ...B.position.array as Float32Array], 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute([...A.uv.array as Float32Array, ...B.uv.array as Float32Array], 2)); const ix = [...b.index!.array as Uint16Array]; m.setIndex([...ix, ...ix.map(i => i + 4)]); q.index = m.index; q.setAttribute('position', m.attributes.position); q.setAttribute('uv', m.attributes.uv); } else { q.index = b.index; q.setAttribute('position', b.attributes.position); q.setAttribute('uv', b.attributes.uv); } q.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); q.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); q.instanceCount = n; return q; };
    const common = { ...AIR, ...this.u, uTime: U.uTime, uFog: { value: new THREE.Color() } }, tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: common, vertexShader: 'attribute vec4 iA;attribute float iB;varying vec2 q;varying float k,s;varying vec3 vW;uniform float uTime;void main(){vec3 c=iA.xyz;c.x+=sin(uTime*.03+iB*6.)*9.;c.z+=cos(uTime*.024+iB*9.)*7.;vec4 m=viewMatrix*vec4(c,1.);float d=-m.z;k=smoothstep(4.,16.,d)*(1.-smoothstep(62.,92.,d));m.xy+=position.xy*iA.w*vec2(1.,.36);q=uv;s=iB;vW=c;gl_Position=projectionMatrix*m;}',
      fragmentShader: `varying vec2 q;varying float k,s;varying vec3 vW;uniform sampler2D uPuff;uniform float uTime,uOn;uniform vec3 uFog,uSunC,uSunD;void main(){vec2 e=q*2.-1.;float r=1.-smoothstep(.15,1.,length(e)),n=texture2D(uPuff,q*vec2(.55,.24)+vec2(s*3.7+uTime*.006,s*5.1)).r*.6+texture2D(uPuff,q*vec2(.9,.5)-vec2(uTime*.009,s*2.)).g*.4,a=r*smoothstep(.34,.78,n)*k*uOn;if(a<.004)discard;float mu=max(dot(normalize(vW-cameraPosition),uSunD),0.);gl_FragColor=vec4(uFog*.7+uSunC*(.05+.22*pow(mu,5.)),a*.34);${tail}` });
    this.sheets = new THREE.Mesh(quad(44), sm); this.sheets.frustumCulled = false; this.sheets.renderOrder = 6;
    // ---- light that slants through gaps in the canopy
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: common, vertexShader: 'attribute vec4 iA;attribute float iB;varying vec2 q;varying float k,s;uniform vec3 uSunD;void main(){vec3 f=normalize(uSunD),sd=normalize(cross(f,vec3(.01,1.,.02))),up=cross(sd,f);float L=26.+iB*16.;vec3 c=iA.xyz+f*(position.y+.5)*L,to=cameraPosition-iA.xyz;vec3 a=normalize(cross(f,to));c+=a*(position.x+position.z)*iA.w*(.7+.5*(position.y+.5));q=uv;s=iB;float d=distance(iA.xyz,cameraPosition);k=smoothstep(6.,14.,d)*(1.-smoothstep(48.,70.,d));gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}',
      fragmentShader: `varying vec2 q;varying float k,s;uniform sampler2D uPuff;uniform float uTime,uShaft;uniform vec3 uSunC,uSunD;void main(){float e=abs(q.x*2.-1.),st=texture2D(uPuff,vec2(q.x*.12+s,s*7.+uTime*.004)).g,a=pow(max(0.,1.-e*e),2.)*(.2+st*1.1)*smoothstep(0.,.3,q.y)*(1.-smoothstep(.55,1.,q.y))*(.6+.4*sin(uTime*.35+s*40.));gl_FragColor=vec4(uSunC*vec3(1.,.93,.76)*a*k*uShaft*.034,1.);${tail}` });
    this.beams = new THREE.Mesh(quad(34), bm); this.beams.frustumCulled = false; this.beams.renderOrder = 7;
    // ---- motes: dust and needles that fall round the camera, in a box that wraps
    const n = 420, mp = new Float32Array(n * 3), ms = new Float32Array(n), R = new Rng(5); for (let i = 0; i < n; i++) { mp.set([R.n(), R.n(), R.n()], i * 3); ms[i] = R.n(); } const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aS', new THREE.BufferAttribute(ms, 1));
    const mm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: common, vertexShader: 'attribute float aS;varying float k,s;varying vec3 vW;uniform float uTime,uGust;void main(){float leaf=step(.86,aS);vec3 b=vec3(26.,13.,26.),v=vec3(sin(aS*50.)*.35+uGust*.8,mix(-.06,-.75,leaf),cos(aS*70.)*.35);vec3 p=mod(position*b+v*uTime+vec3(sin(uTime*.9+aS*60.),0.,cos(uTime*.7+aS*40.))*mix(.25,.6,leaf)-cameraPosition,b)-b*.5+cameraPosition;vW=p;vec4 m=viewMatrix*vec4(p,1.);k=(1.-smoothstep(7.,13.,-m.z))*smoothstep(.4,1.4,-m.z);s=leaf;gl_Position=projectionMatrix*m;gl_PointSize=mix(5.,17.,leaf)*(.6+.6*fract(aS*9.))/max(-m.z*.35,.6);}',
      fragmentShader: `varying float k,s;varying vec3 vW;uniform float uTime;uniform vec3 uSunC,uSunD,uFog;void main(){vec2 q=gl_PointCoord*2.-1.;float a=uTime*2.+vW.x*3.;vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float d=mix(1.-length(q),1.-length(r*vec2(1.,3.6)),s);float mu=max(dot(normalize(vW-cameraPosition),uSunD),0.);float al=smoothstep(0.,mix(.9,.2,s),d)*k*mix(.10+.55*pow(mu,3.),.85,s);if(al<.01)discard;gl_FragColor=vec4(mix(uSunC*.45+uFog*.3,vec3(.20,.13,.05)*(uFog*1.2+uSunC*.35),s),al);${tail}` });
    this.motes = new THREE.Points(mg, mm); this.motes.frustumCulled = false; this.motes.renderOrder = 8; this.root.add(this.sheets, this.beams, this.motes); this.root.visible = false; G.scene.add(this.root); this.fog = common.uFog.value;
  }
  private fog!: THREE.Color;
  show(on: boolean) { this.root.visible = on; if (this.sea) this.sea.mesh.visible = on; this.at.set(1e9, 0); }
  private scatter(c: THREE.Vector3) {
    const put = (m: THREE.Mesh, cell: number, seed: number, f: (x: number, z: number, r: Rng) => [number, number, number, number]) => { const g = m.geometry as THREE.InstancedBufferGeometry, A = g.getAttribute('iA') as THREE.InstancedBufferAttribute, B = g.getAttribute('iB') as THREE.InstancedBufferAttribute, n = A.count, ci = Math.round(c.x / cell), cj = Math.round(c.z / cell), L: [number, number, number][] = []; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) L.push([Math.hypot(i, j), ci + i, cj + j]); L.sort((a, b) => a[0] - b[0]); let k = 0; for (const [, i, j] of L) { if (k >= n) break; const r = new Rng(((i * 7349 + j * 9151 + seed) & 0x7fffffff) || 1); r.n(); const x = (i + r.r(-.5, .5)) * cell, z = (j + r.r(-.5, .5)) * cell; A.array.set(f(x, z, r), k * 4); (B.array as Float32Array)[k] = r.n(); k++; } g.instanceCount = k; A.needsUpdate = B.needsUpdate = true; };
    put(this.sheets, 17, 11, (x, z, r) => { const y = this.pk.ground(x, z); return [x, y + r.r(1.5, 9), z, y > 1330 ? 0 : r.r(24, 48)]; });
    put(this.beams, 13, 23, (x, z, r) => { const y = this.pk.ground(x, z), c2 = this.pk.green(x, z).l; return [x, y - .5, z, y > 1300 || c2 > 95 ? 0 : r.r(1.1, 3.6)]; });
  }
  update(_dt: number, c: THREE.Vector3) {
    if (!this.root.visible) return; this.sea?.update(G.cam.position); const s = G.world.sky, y = c.y; updateAir(this.mist * (1 - THREE.MathUtils.smoothstep(y, 1180, 1420)), 1400); AIR.uGust.value = .45 + .5 * THREE.MathUtils.smoothstep(y, 1250, 1560) + .2 * Math.sin(U.uTime.value * .23); this.fog.copy((s.scene.fog as THREE.FogExp2).color); this.u.uOn.value = this.mist; this.u.uShaft.value = this.shafts * THREE.MathUtils.smoothstep(s.dir.y, .06, .2) * (1 - s.cur.cloud * .7);
    if (Math.hypot(c.x - this.at.x, c.z - this.at.y) > 8) { this.at.set(c.x, c.z); this.scatter(c); }
  }
}
