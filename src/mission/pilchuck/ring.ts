/** The country around Mount Pilchuck: 36 km of real relief (USGS 3DEP) under real aerial photographs (USGS), so the Cascades stand where they are from the trail and the lookout.
 * It lives in the far scene, drawn with the far camera range and the same haze and earth curve as the rest of the distant world, and cuts that coarser relief out underneath it. Data: tools/fetch_pilchuck_ring.py. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { CURVE, HAZE, NS } from '../../world/far';
import { Rng } from '../../world/types';
import { COLS, ROWS, SPIRE, TALL } from './firs';
interface RingData { x0: number; z0: number; cell: number; w: number; h: number; lo: number; hs: number }
/** Cells per tile side. */ const TILE = 50;
const breathe = () => new Promise<void>(r => setTimeout(r, 0));

export class Ring {
  root = new THREE.Group(); /** How many forest billboards stand on it. */ trees = 0; private d!: RingData; private H!: Float32Array; private on = false;
  /** Height above the local mean (about 300 m around), in -1..1: ridges and spurs high, gullies and valley floors low. */ private cav!: Float32Array;
  private static cavity(H: Float32Array, w: number, h: number) {
    const box = (src: Float32Array, r: number) => { const t = new Float32Array(src.length), o = new Float32Array(src.length);
      for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i <= r; i++) s += src[j * w + Math.min(w - 1, Math.max(0, i))]; for (let i = 0; i < w; i++) { t[j * w + i] = s / (2 * r + 1); s += src[j * w + Math.min(w - 1, i + r + 1)] - src[j * w + Math.max(0, i - r)]; } }
      for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[Math.min(h - 1, Math.max(0, j)) * w + i]; for (let j = 0; j < h; j++) { o[j * w + i] = s / (2 * r + 1); s += t[Math.min(h - 1, j + r + 1) * w + i] - t[Math.max(0, j - r) * w + i]; } } return o; };
    const a = box(box(H, 3), 3), c = new Float32Array(H.length); for (let i = 0; i < H.length; i++) c[i] = Math.max(-1, Math.min(1, (H[i] - a[i]) / 70)); return c;
  }
  /** at: where the summit is, for the detail falloff. bx: the survey box (x0, z0, x1, z1), inset, where the ring gives way near the camera. The ring runs under the detailed survey box too: up close the box is drawn over it, and past the near camera's range the ring is what shows. */
  async build(at: { x: number; z: number }, bx: THREE.Vector4, firs: THREE.Texture) {
    const [d, bin, tex] = await Promise.all([fetch('data/pilchuck_ring.json').then(r => r.json() as Promise<RingData>), fetch('data/pilchuck_ring.bin').then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync('data/pilchuck_ring.jpg')]);
    this.d = d; const raw = new Uint16Array(bin), H = this.H = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) H[i] = d.lo + raw[i] * d.hs; this.cav = Ring.cavity(H, d.w, d.h);
    tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const u = G.world.far.u, ext = (d.w - 1) * d.cell;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...u, map: { value: tex }, o: { value: new THREE.Vector3(d.x0, d.z0, ext) }, bx: { value: bx } },
      vertexShader: `varying vec3 w,nr;varying vec2 uv2;varying float cv;attribute float cav;uniform vec3 o;uniform vec4 bx;uniform float view;${CURVE}void main(){w=(modelMatrix*vec4(position,1.)).xyz;
/* inside the survey box and within the near camera's reach (view), the coarse 48 m surface would poke through the detailed one on steep ground: it sinks out of the way there */
float ib=step(bx.x,w.x)*step(w.x,bx.z)*step(bx.y,w.z)*step(w.z,bx.w);w.y-=ib*45.*(1.-smoothstep(view-60.,view+40.,distance(w.xz,cameraPosition.xz)));nr=normal;cv=cav;uv2=(w.xz-o.xy)/o.z;gl_Position=projectionMatrix*viewMatrix*vec4(crv(w),1.);}`,
      fragmentShader: `varying vec3 w,nr;varying vec2 uv2;varying float cv;uniform sampler2D map;uniform float t;${HAZE}${NS}
void main(){vec3 N=normalize(nr);float d=distance(w,cameraPosition),y=w.y;vec3 c=pow(texture2D(map,uv2).rgb,vec3(.9))*1.3;{float lm=dot(c,vec3(.3,.55,.15));c*=mix(1.,.52,smoothstep(.34,.75,lm));}/* bare rock in the photograph would pass for snow */
 float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.82)*vec3(1.02,1.,.94);c*=mix(.84+.32*n(w.xz*.05),1.,smoothstep(1500.,6000.,d));
 float snow=smoothstep(.55,.75,l)*smoothstep(1300.,1700.,y);c=mix(c,vec3(.93,.95,1.)*l*1.15,snow*.6);
 float lit=max(dot(N,sun),0.),ao=clamp(.62+.5*cv,.25,1.15);c*=(sunC*pow(lit,1.2)*.38+ambC*(.28+.38*N.y))*ao;
 c+=sunC*vec3(1.,.93,.8)*smoothstep(.3,.9,cv)*lit*.012;
 float ap=1.-exp(-d/60000.);c=mix(c,haze*vec3(.62,.74,.95),clamp(ap*.7,0.,.8));
 gl_FragColor=vec4(hazed(c,d,y),1.);}`,
    });
    const T = Math.ceil((d.w - 1) / TILE);
    for (let tj = 0; tj < T; tj++) {
      await breathe();
      for (let ti = 0; ti < T; ti++) {
        const c0 = ti * TILE, r0 = tj * TILE, c1 = Math.min(d.w - 1, c0 + TILE), r1 = Math.min(d.h - 1, r0 + TILE), mx = d.x0 + (c0 + c1) / 2 * d.cell, mz = d.z0 + (r0 + r1) / 2 * d.cell, q = Math.hypot(mx - at.x, mz - at.z);
        const s = q < 6500 ? 1 : q < 12500 ? 2 : 5, g = this.tile(c0, r0, c1, r1, s);
        const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = true; this.root.add(m);
      }
    }
    await Promise.all([this.forest(tex, at, bx, firs), this.volcanoes()]); this.root.visible = false; G.world.far.scene.add(this.root);
  }
  /** The relief itself, for the clouds that lie on it. */ get relief() { return { ...this.d, H: this.H }; }
  /** Height of the ring surface at x, z, between samples. */
  private at(x: number, z: number) { const d = this.d, u = Math.max(0, Math.min(d.w - 1.001, (x - d.x0) / d.cell)), v = Math.max(0, Math.min(d.h - 1.001, (z - d.z0) / d.cell)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, H = this.H, k = j * d.w + i; return (H[k] * (1 - fu) + H[k + 1] * fu) * (1 - fv) + (H[k + d.w] * (1 - fu) + H[k + d.w + 1] * fu) * fv; }
  /** The forest the photograph shows, as tree billboards standing on the relief, so the country past the near camera's reach has a canopy with a skyline instead of a painted floor.
   * Dense round the mountain and sparser (each billboard a bigger clump) further out. They grow in only past the near camera's range, where the near trees end. */
  private async forest(tex: THREE.Texture, at: { x: number; z: number }, bx: THREE.Vector4, firs: THREE.Texture) {
    const d = this.d, ext = (d.w - 1) * d.cell, img = tex.image as HTMLImageElement, W = img.width, Hh = img.height, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    const cx = cv.getContext('2d', { willReadFrequently: true })!; cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, W, Hh).data, R = new Rng(911), out: number[] = [], st = 16;
    for (let z = d.z0 + 60; z < d.z0 + ext - 60; z += st) { if ((z - d.z0) % (st * 40) < st) await breathe(); for (let x = d.x0 + 60; x < d.x0 + ext - 60; x += st) {
      const r = Math.hypot(x - at.x, z - at.z), sp = 14 * (1 + r / 2500), keep = Math.min(1, (st / sp) ** 2); if (R.n() > keep) continue;
      const qx = x + R.r(-st, st) * .5, qz = z + R.r(-st, st) * .5, k = (Math.floor((qz - d.z0) / ext * Hh) * W + Math.floor((qx - d.x0) / ext * W)) * 4, cr = px[k], cg = px[k + 1], cb = px[k + 2], l = cr * .3 + cg * .59 + cb * .11;
      if (l > 92 || cg < cr * .92 || cg < cb * .95) continue; const y = this.at(qx, qz); if (y > 1470 + R.n() * 120) continue;
      const h = R.r(24, 40) * (1 + r / 7000) * (y > 1150 ? .7 : 1); { const L = y > 1230 ? SPIRE : TALL; out.push(qx, y - 1, qz, h, h * R.r(.44, .56), L[R.i(L.length)]); }
    } }
    const n = out.length / 6, A = new Float32Array(n * 4), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { A.set([out[i * 6], out[i * 6 + 1], out[i * 6 + 2], out[i * 6 + 3]], i * 4); B[i * 2] = out[i * 6 + 4]; B[i * 2 + 1] = out[i * 6 + 5]; }
    const pl = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), g = new THREE.InstancedBufferGeometry(); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...G.world.far.u, map: { value: firs }, bx: { value: bx } },
      vertexShader: `attribute vec4 iP;attribute vec2 iS;varying vec2 vU;varying vec3 w;varying float sh;uniform float view;uniform vec4 bx;${CURVE}void main(){vec3 b=iP.xyz;float dd=distance(b.xz,cameraPosition.xz),ib=step(bx.x,b.x)*step(b.x,bx.z)*step(bx.y,b.z)*step(b.z,bx.w),k=mix(smoothstep(40.,110.,dd),smoothstep(view-140.,view+60.,dd),ib);vec3 tc=normalize(vec3(cameraPosition.x-b.x,0.,cameraPosition.z-b.z)),rt=vec3(tc.z,0.,-tc.x);vec3 p=b+(rt*position.x*iS.x+vec3(0.,position.y*iP.w,0.))*k;w=p;sh=position.y;vU=(vec2(mod(iS.y,${COLS}.),floor(iS.y/${COLS}.))+vec2(position.x+.5,position.y))/vec2(${COLS}.,${ROWS}.);gl_Position=projectionMatrix*viewMatrix*vec4(crv(p),1.);}`,
      fragmentShader: `uniform sampler2D map;varying vec2 vU;varying vec3 w;varying float sh;${HAZE}void main(){vec4 t=texture2D(map,vU);if(t.a<.4)discard;vec3 c=t.rgb/max(t.a,.3)*vec3(1.05,1.05,.9);vec3 vd=normalize(w-cameraPosition);float fr=.5+.5*dot(normalize(sun.xz+1e-4),-normalize(vd.xz));c*=ambC*(.22+.45*sh)+sunC*(.03+.17*sh)*(.25+.75*fr)*smoothstep(-.05,.12,sun.y)+sunC*vec3(1.2,1.1,.5)*pow(max(dot(vd,sun),0.),4.)*.10;gl_FragColor=vec4(hazed(c,distance(w,cameraPosition),w.y),1.);}`,
    });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; this.root.add(q); this.trees = n;
  }
  /** One tile at every s-th sample, with a skirt hanging from its edges so coarser neighbours leave no gaps. */
  private tile(c0: number, r0: number, c1: number, r1: number, s: number) {
    const d = this.d, H = this.H, cols: number[] = [], rows: number[] = []; for (let c = c0; c < c1; c += s) cols.push(c); cols.push(c1); for (let r = r0; r < r1; r += s) rows.push(r); rows.push(r1);
    const I = cols.length, K = rows.length, at = (c: number, r: number) => H[r * d.w + c], p: number[] = [], n: number[] = [], ix: number[] = [], v = new THREE.Vector3();
    const nor = (c: number, r: number) => { const a = Math.max(0, c - 1), b = Math.min(d.w - 1, c + 1), e = Math.max(0, r - 1), f = Math.min(d.h - 1, r + 1); return v.set(1.35 * (at(a, r) - at(b, r)) / ((b - a) * d.cell), 1, 1.35 * (at(c, e) - at(c, f)) / ((f - e) * d.cell)).normalize(); };
    const cv: number[] = [], put = (c: number, r: number, drop: number) => { p.push(d.x0 + c * d.cell, at(c, r) - drop, d.z0 + r * d.cell); const q = nor(c, r); n.push(q.x, q.y, q.z); cv.push(this.cav[r * d.w + c]); return p.length / 3 - 1; };
    for (let k = 0; k < K; k++) for (let i = 0; i < I; i++) put(cols[i], rows[k], 0);
    for (let k = 0; k < K - 1; k++) for (let i = 0; i < I - 1; i++) {
      const a = k * I + i, b = a + 1, c = a + I, e = c + 1; ix.push(a, c, b, b, c, e);
    }
    const skirt = (list: number[], rev: boolean) => { for (let j = 0; j < list.length - 1; j++) { const a = list[j], b = list[j + 1], A = put(Math.round((p[a * 3] - d.x0) / d.cell), Math.round((p[a * 3 + 2] - d.z0) / d.cell), 60), B = put(Math.round((p[b * 3] - d.x0) / d.cell), Math.round((p[b * 3 + 2] - d.z0) / d.cell), 60); if (rev) ix.push(a, b, A, b, B, A); else ix.push(a, A, b, b, A, B); } };
    const top = [...Array(I).keys()], bot = top.map(i => (K - 1) * I + i), left = [...Array(K).keys()].map(k => k * I), right = left.map(o => o + I - 1);
    skirt(top, false); skirt(bot, true); skirt(left, true); skirt(right, false);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('cav', new THREE.Float32BufferAttribute(cv, 1)); g.setIndex(ix); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  /** The volcanoes on the horizon, from their own survey (tools/fetch_pilchuck_peaks.py). They stand where they are, drawn larger the way a long lens or a memory has them: at true size Rainier is half a degree tall from here. */
  static readonly LENS: Record<string, number> = { 'Mount Rainier': 3.1, 'Mount Baker': 2, 'Glacier Peak': 1.55 };
  private async volcanoes() {
    interface P { n: string; x: number; z: number; cell: number; lo: number; hs: number } const [d, bin] = await Promise.all([fetch('data/pilchuck_peaks.json').then(r => r.json() as Promise<{ w: number; peaks: P[] }>), fetch('data/pilchuck_peaks.bin').then(r => r.arrayBuffer())]), w = d.w, mat = new THREE.ShaderMaterial({ uniforms: G.world.far.u,
      vertexShader: `varying vec3 w,nr,q;varying float cv;attribute float cav;attribute vec3 real;${CURVE}void main(){w=(modelMatrix*vec4(position,1.)).xyz;nr=normal;q=real;cv=cav;gl_Position=projectionMatrix*viewMatrix*vec4(crv(w),1.);}`,
      fragmentShader: `varying vec3 w,nr,q;varying float cv;${HAZE}${NS}
void main(){vec3 N=normalize(nr);float d=distance(w,cameraPosition),y=q.y,a=n(q.xz*.0021),b=n(q.xz*.0083),e=n(q.xz*.03+q.y*.01);
 /* ice above the snow line except where it is too steep to hold; the ribs between the glaciers are bare */
 float line=smoothstep(1750.,2350.,y+(a-.5)*500.+(b-.5)*260.-cv*320.),steep=smoothstep(.80,.60,N.y+(e-.5)*.20+(b-.5)*.12-.10*smoothstep(3300.,4000.,y)),rib=smoothstep(.25,.75,cv+(b-.5)*.5),snow=line*(1.-steep*.92)*(1.-rib*.55*smoothstep(.93,.74,N.y));
 vec3 rock=mix(vec3(.15,.125,.115),vec3(.29,.245,.22),b*.6+e*.4);rock=mix(rock,vec3(.35,.29,.25),smoothstep(.6,.9,n(vec2(q.y*.012,a*4.)))*.5);vec3 wood=mix(vec3(.028,.05,.034),vec3(.06,.085,.05),b),meadow=vec3(.20,.17,.09);
 vec3 g=mix(mix(wood,meadow,smoothstep(1500.,1800.,y+(a-.5)*300.)),rock,max(smoothstep(1800.,2200.,y),smoothstep(.75,.6,N.y)));
 vec3 ice=mix(vec3(.80,.86,.94),vec3(.94,.96,.98),smoothstep(-.4,.5,cv+(e-.5)*.5));ice*=1.-.16*smoothstep(.55,.8,e)*smoothstep(.95,.8,N.y);vec3 c=mix(g,ice,snow);
 float nl=dot(N,sun),lit=smoothstep(-.02,.55,nl)*max(nl+.12,0.),ao=clamp(.72+.42*cv,.35,1.1),low=1.-smoothstep(.04,.32,sun.y);
 c*=(sunC*lit*mix(.62,.95,low)*mix(vec3(1.),vec3(1.12,.80,.66),low)*smoothstep(-.10,.02,sun.y)+ambC*(.34+.30*N.y)*mix(vec3(.92,1.,1.12),vec3(.86,.86,1.1),low))*ao;
 /* air: the foot swims in blue haze, the ice stands clear of it */
 float foot=1.-smoothstep(900.,2700.,y);c=mix(c,haze*vec3(.80,.90,1.06),clamp(.16+.62*foot*foot+.10*foot,0.,.94));gl_FragColor=vec4(c,1.);}` });
    d.peaks.forEach((p, k) => { const raw = new Uint16Array(bin, k * w * w * 2, w * w), H = new Float32Array(w * w), S = Ring.LENS[p.n] ?? 1, h = (w - 1) / 2; for (let i = 0; i < H.length; i++) H[i] = p.lo + raw[i] * p.hs; const cav = Ring.cavity(H, w, w), pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), real = new Float32Array(w * w * 3), ix: number[] = [], v = new THREE.Vector3(); let hi = 0;
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const o = j * w + i, r = Math.hypot(i - h, j - h) / h, sink = Math.max(0, r - .8) * 9000, a = Math.max(0, i - 1), b = Math.min(w - 1, i + 1), e = Math.max(0, j - 1), f = Math.min(w - 1, j + 1); hi = Math.max(hi, H[o]); pos.set([(i - h) * p.cell * S, 600 + (H[o] - 600) * S - sink, (j - h) * p.cell * S], o * 3); real.set([(i - h) * p.cell + k * 9000, H[o], (j - h) * p.cell], o * 3); v.set((H[j * w + a] - H[j * w + b]) / ((b - a) * p.cell), 1, (H[e * w + i] - H[f * w + i]) / ((f - e) * p.cell)).normalize(); nor.set([v.x, v.y, v.z], o * 3); if (i < w - 1 && j < w - 1 && r < 1.02) ix.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('real', new THREE.BufferAttribute(real, 3)); g.setAttribute('cav', new THREE.BufferAttribute(cav, 1)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.position.set(p.x, 0, p.z); this.tops[p.n] = 600 + (hi - 600) * S; this.root.add(m); });
  }
  /** How high each volcano's summit is drawn, before the earth's curve. */ tops: Record<string, number> = {};
  show(on: boolean) {
    if (on === this.on || !this.d) return; this.on = on; this.root.visible = on; const c = G.world.far.u.cut.value, d = this.d;
    if (on) c.set(d.x0 + d.cell * 2, d.z0 + d.cell * 2, d.x0 + (d.w - 3) * d.cell, d.z0 + (d.h - 3) * d.cell); else c.set(0, 0, 0, 0);
  }
}
