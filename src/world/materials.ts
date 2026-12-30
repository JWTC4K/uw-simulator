/** Ground and architecture materials. One uber-shader each keeps the whole city at about two draw calls per chunk. */
import { TOUCH } from '../core/device';
import { sharp } from '../core/shed';
import * as THREE from 'three';
import { G } from '../core/ctx';
import { LAYERS, STYLES, SID, PLAIN, GLASS, LIT, SIGN } from './spec';
import { FOOTGLSL } from './mccarty/plan';
import { classicArch, TILE_CLASSIC } from './archClassic';

/** Shared uniforms. */
/** Real aerial photographs of the ground, from 1.5 m a pixel on campus and 3 m over the city to 130 m a pixel at the horizon. Everything past the streets around you is coloured from these. */
export const PHOTOS = { pQ: { value: null as THREE.Texture | null }, pA: { value: null as THREE.Texture | null }, pB: { value: null as THREE.Texture | null }, pC: { value: null as THREE.Texture | null }, pD: { value: null as THREE.Texture | null }, pR: { value: null as THREE.Texture | null } };
const blank = new THREE.DataTexture(new Uint8Array([70, 80, 58, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true; for (const k of Object.values(PHOTOS)) k.value = blank;
/** The build turns the JPEG photographs into WebP, with a half size copy of the campus one for medium and low quality. */
export function photoUrl(n: string, full = G.set?.quality === 'high', base = '') { return import.meta.env.DEV ? `${base}data/photo_${n}.jpg` : `${base}data/photo_${n}${n === 'a' && !full ? '2' : ''}.webp`; }
export async function loadPhotos(r: THREE.WebGLRenderer) { const L = new THREE.TextureLoader(), one = async (k: keyof typeof PHOTOS, n: string) => { const t = await L.loadAsync(photoUrl(n)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); if (n === 'a' || n === 'q') sharp(r, t); else r.initTexture(t); PHOTOS[k].value = t; }; await one('pA', 'a'); void (async () => { for (const [k, n] of [['pQ', 'q'], ['pB', 'b'], ['pC', 'c'], ['pD', 'd'], ['pR', 'r']] as const) await one(k, n).catch(() => console.warn('ground photo missing:', n)); })(); }
export const PHOTO = `uniform sampler2D pQ,pA,pB,pC,pD,pR;float pe(vec2 v){return 1.-smoothstep(.47,.497,max(abs(v.x),abs(v.y)));}
vec3 photo(vec2 p){vec2 gx=dFdx(p),gy=dFdy(p),a=(p-vec2(-256.,1280.))/11264.,r=(p-vec2(42367.9,89023.))/30000.;float ea=pe(a),er=pe(r);vec3 c;
 if(ea>.999){c=textureGrad(pA,a+.5,gx/11264.,gy/11264.).rgb;vec2 q=(p-vec2(-200.,250.))/3072.;float eq=pe(q);if(eq>0.)c=mix(c,textureGrad(pQ,q+.5,gx/3072.,gy/3072.).rgb,eq);}else if(er>.999)c=textureGrad(pR,r+.5,gx/30000.,gy/30000.).rgb;else{float eb=pe(p/25600.),ec=pe(p/80000.);c=eb>.999?vec3(0.):textureGrad(pD,p/260000.+.5,gx/260000.,gy/260000.).rgb;if(ec>0.)c=mix(c,textureGrad(pC,p/80000.+.5,gx/80000.,gy/80000.).rgb,ec);if(eb>0.)c=mix(c,textureGrad(pB,p/25600.+.5,gx/25600.,gy/25600.).rgb,eb);if(ea>0.)c=mix(c,textureGrad(pA,a+.5,gx/11264.,gy/11264.).rgb,ea);if(er>0.)c=mix(c,textureGrad(pR,r+.5,gx/30000.,gy/30000.).rgb,er);}
 float l=dot(c,vec3(.3,.5,.2));c=mix(vec3(l),c,1.12)*vec3(1.42,1.30,.98);return min(c,vec3(.86));}`;
export const U = { uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uSnow: { value: 0 } };
const GROUND = ['asphalt', 'g_concrete', 'redsq', 'soil', 'grass', 'gravel'];
const TILE: Record<string, number> = { brick: .98, brickold: 2.6, stone: 3.4, concrete: 3.2, stucco: 3, siding: 2.4, metal: 2.2, panel: 3.2, shingle: 2.6, gravelroof: 4, carpet: .7, plaster: 3, planks: 2 };

async function arr(names: readonly string[], sz: number, suffix: string, srgb: boolean, aniso: number) {
  if (TOUCH) sz /= 2;
  const d = new Uint8Array(sz * sz * 4 * names.length), avg: THREE.Vector3[] = [];
  await Promise.all(names.map(async (n, i) => {
    const b = await createImageBitmap(await (await fetch(`assets/tex/${n}${suffix}.webp`)).blob(), { resizeWidth: sz, resizeHeight: sz, resizeQuality: 'high' });
    const c = new OffscreenCanvas(sz, sz).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); b.close();
    const q = c.getImageData(0, 0, sz, sz).data; d.set(q, i * sz * sz * 4); const a = [0, 0, 0]; let k = 0;
    for (let j = 0; j < q.length; j += 64) { for (let e = 0; e < 3; e++) a[e] += (q[j + e] / 255) ** 2.2; k++; } avg[i] = new THREE.Vector3(a[0] / k, a[1] / k, a[2] / k);
  }));
  const t = new THREE.DataArrayTexture(d, sz, sz, names.length); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.onUpdate = () => { (t.image as { data: unknown }).data = null; };
  return { t, avg };
}

/** One row per facade style, six texels: bay, width, sill, height / mullions, inset, arch / layer, storefront, window layout, cladding pattern / frame colour / trim colour / second colour and pattern size. A texture, because hundreds of styles would not fit in uniforms. */
function styleTable(ss: typeof STYLES[string][]) {
  const d = new Float32Array(ss.length * 6 * 4), c = new THREE.Color();
  ss.forEach((s, i) => { const o = i * 24; d.set([s.bay, s.w, s.sill, s.h, s.mx, s.my, s.inset, s.arch, s.layer, s.store, s.kind ?? 0, s.pat ?? 0], o); c.set(s.frame); d.set([c.r, c.g, c.b, 1], o + 12); c.set(s.trim); d.set([c.r, c.g, c.b, 1], o + 16); c.set(s.acc ?? s.trim); d.set([c.r, c.g, c.b, s.pp ?? 1], o + 20); });
  const t = new THREE.DataTexture(d, 6, ss.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}`;

export class Materials {
  arch!: THREE.MeshStandardMaterial; /** The same walls for chunks out of reach: no rooms behind the glass, no grain in the light, one texture fetch. */ archFar!: THREE.MeshStandardMaterial; /** For the Sigma Alpha Epsilon house only. */ classic!: THREE.MeshStandardMaterial; depth!: THREE.MeshDepthMaterial;
  private g!: { d: THREE.DataArrayTexture; n: THREE.DataArrayTexture }; private blank!: THREE.DataTexture;
  signs!: THREE.CanvasTexture; signCols = 10; signRows = 59;

  async load(aniso: number, signText: { n: string; f: number }[]) {
    const [gd, gn, wd, wn] = await Promise.all([arr(GROUND, 1024, '', true, aniso), arr(GROUND, 512, '_n', false, 4), arr(LAYERS, 512, '', true, aniso), arr(LAYERS, 256, '_n', false, 4)]);
    this.g = { d: gd.t, n: gn.t }; this.blank = new THREE.DataTexture(new Uint8Array([0, 255, 0, 0]), 1, 1); this.blank.needsUpdate = true;
    this.makeSigns(signText);
    const ss = SID.map(k => STYLES[k]), uni = {
      uArr: { value: wd.t }, uNArr: { value: wn.t }, uAvg: { value: wd.avg }, uTile: { value: LAYERS.map(l => TILE[l]) }, uSign: { value: this.signs },
      uSty: { value: styleTable(ss) }, ...U,
    };
    this.arch = this.mkArch(uni); this.archFar = this.mkArch(uni, true); this.classic = classicArch({ ...uni, uTile: { value: LAYERS.map(l => TILE_CLASSIC[l]) } }, this.signCols, this.signRows);
  }
  private makeSigns(txt: { n: string; f: number }[]) {
    if (txt.length > this.signCols * this.signRows) console.warn('More signs than the sheet holds', txt.length);
    const c = document.createElement('canvas'); c.width = c.height = TOUCH ? 2048 : 4096; const x = c.getContext('2d')!; if (TOUCH) x.scale(.5, .5); x.fillStyle = '#000'; x.fillRect(0, 0, 4096, 4096); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const cw = 4096 / this.signCols, ch = 4096 / this.signRows, F = ['900 42px "Arial Black",Impact', 'italic 700 46px Georgia', '700 44px "Trebuchet MS"', '600 44px "Segoe UI"', '700 42px "Courier New"', '800 46px Verdana'];
    txt.forEach(({ n: t, f }, i) => { let h = 0; for (const q of t) h = (h * 31 + q.charCodeAt(0)) >>> 0; x.font = F[f >= 0 ? f : h % F.length]; const s = Math.min(1, (cw - 30) / x.measureText(t).width); x.save(); x.translate((i % this.signCols + .5) * cw, ((i / this.signCols | 0) + .5) * ch); x.scale(s, Math.min(1, s * 1.25)); x.fillText(f >= 0 || h % 3 ? t : t.toUpperCase(), 0, 3, (cw - 30) / s); x.restore(); });
    this.signs = new THREE.CanvasTexture(c); this.signs.format = THREE.RedFormat; this.signs.anisotropy = 8; this.signs.onUpdate = () => { c.width = c.height = 1; };
  }

  private mkArch(uni: Record<string, THREE.IUniform>, far = false) {
    const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aA;attribute vec2 aF;attribute vec4 aC;varying vec2 vU;flat varying vec4 vA;flat varying vec2 vF;varying vec3 vC;varying vec3 vWP;varying vec3 vWN;`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>
vU=uv;vA=aA;vF=aF;vC=pow(aC.rgb,vec3(2.2));vC=mix(vec3(dot(vC,vec3(.3,.59,.11))),vC,.8);if(aA.z<989.&&vC.b<vC.r&&vC.r>.05){float rd=(1.-smoothstep(.2,.46,vC.g/vC.r))*.42;vC=mix(vC,vC.r*vec3(.93,.43,.31),rd);}vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray uArr,uNArr;uniform sampler2D uSign;uniform vec3 uAvg[${LAYERS.length}];uniform float uTile[${LAYERS.length}];uniform highp sampler2D uSty;vec4 sty(int i,int k){return texelFetch(uSty,ivec2(k,i),0);}uniform float uNight,uWet,uTime;
varying vec2 vU;flat varying vec4 vA;flat varying vec2 vF;varying vec3 vC;varying vec3 vWP;varying vec3 vWN;
float gRough;vec3 gEmis,gN;
const vec3 FG[12]=vec3[12](vec3(.95),vec3(.95),vec3(.02),vec3(.95,.68,.08),vec3(.72,.03,.03),vec3(.78,.52,.16),vec3(.05,.52,.47),vec3(.9,.16,.42),vec3(.2,.06,.42),vec3(.03,.34,.12),vec3(.04,.14,.55),vec3(.92,.3,.04)); // lettering, in the order of avedata.ts
${NOISE}
float wsdf(vec2 p,float hw,float lo,float hi,float arch){
 if(arch>3.5){float r=.24*hw,R=(hw*hw+r*r)/(2.*r),c=hi-R;return max(max(abs(p.x)-hw,lo-p.y),p.y>hi-r?length(vec2(p.x,p.y-c))-R:p.y-hi);}
 if(arch>2.5){float c=hi-1.732*hw;return max(max(abs(p.x)-hw,lo-p.y),p.y>c?length(vec2(abs(p.x)+hw,p.y-c))-2.*hw:-1e3);}
 if(arch>1.5){float c=hi-hw;vec2 q=vec2(p.x,max(p.y-c,0.));return max(length(q)-hw,lo-p.y);}
 float top=arch>.5?hi-abs(p.x)/hw*.28:hi;return max(max(abs(p.x)-hw,lo-p.y),p.y-top);}
/* Stone tracery in the head of a pointed window: a small arch over each light and a ring of cusps above them. Returns the distance to the nearest bar. */
float tracery(vec2 q,float w,float sill,float h,float n){float lw=w/n,x=(fract(q.x/lw+.5*mod(n,2.)+.0001)-.5)*lw,sp=sill+h-.866*w,f=1e3;
 float a=q.y>sp?abs(length(vec2(abs(x)+lw*.5,q.y-sp))-lw):(lw*.5-abs(x));if(q.y<sp+.866*lw)f=a;
 vec2 c=vec2(q.x,q.y-sp-.5*w);float r=w*.17;f=min(f,abs(length(c)-r));float t=atan(c.y,c.x);t=mod(t+.785,1.571)-.785;f=min(f,length(c)<r?abs(length(vec2(cos(t),sin(t))*length(c)-vec2(r*.55,0.))-r*.42):1e3);
 if(n>2.5)for(int i=-1;i<2;i+=2){vec2 e=vec2(q.x-float(i)*w*.25,q.y-sp-.27*w);f=min(f,abs(length(e)-w*.1));}return f;}
vec3 cladding(vec3 b,int pat,float pp,vec3 acc,vec3 trim,vec2 u,float fh,float fi,float sd,float px,inout int lay,inout float ta){
 if(pat==1){float s=fract(u.x/pp),f=1.-smoothstep(.12,.4,px/pp);return b*mix(.92,.62+.46*smoothstep(0.,.16,s)*(1.-smoothstep(.62,.8,s))+.12*step(.8,s),f)*(lay==12?.82+.36*h21(vec2(floor(u.x/pp),3.)):1.);}
 if(pat==2){vec2 g=vec2(u.x/pp,u.y/(fh*.5)),e=abs(fract(g+.5)-.5)*vec2(pp,fh*.5);float j=1.-smoothstep(.008,.014+px,min(e.x,e.y));ta*=.45;return b*(1.-.5*j*(1.-smoothstep(.02,.12,px)))*(.95+.1*h21(floor(g)+sd));}
 if(pat==3){float s=fract(u.y/pp),f=1.-smoothstep(.12,.45,px/pp);return b*mix(1.,(.72+.28*smoothstep(0.,.12,s))*(.8+.4*h21(vec2(floor(u.y/pp),floor(u.x/3.7+h21(vec2(floor(u.y/pp),1.))*3.)))),f);}
 if(pat==4){float k=h21(vec2(floor(u.x/pp),fi+sd*31.)),e=fract(u.x/pp)*pp;vec3 c=k<.42?b:k<.74?acc:trim;if(k>=.42&&k<.74){lay=12;ta=.8;}return c*(.92+.16*fract(k*17.))*(1.-.45*(1.-smoothstep(.0,.02+px,e))*(1.-smoothstep(.03,.15,px)));}
 if(pat==5){float y=mod(u.y,pp),t=smoothstep(0.,px+.004,y)*(1.-smoothstep(.24,.24+px+.004,y));ta=mix(ta,.3,t);return mix(b,acc,t);}
 if(pat==6){float k=h21(vec2(floor(u.x/3.4+sd*7.),floor(fi*.5+sd*5.)));vec3 c=k<.3?acc:k<.45?acc*.55:b;vec2 e=abs(fract(vec2(u.x/1.7,u.y/fh)+.5)-.5)*vec2(1.7,fh);return c*(1.-.45*(1.-smoothstep(.008,.016+px,min(e.x,e.y)))*(1.-smoothstep(.03,.15,px)));}
 float rw=floor(u.y/pp),e=min(fract(u.y/pp)*pp,1e3);vec2 j=vec2(fract(u.x/(pp*2.)+mod(rw,2.)*.5)*pp*2.,e);float m=min(min(j.x,pp*2.-j.x),min(j.y,pp-j.y)),k=1.-smoothstep(.012,.045+px,m);ta*=.8;return b*(1.-.42*k*(1.-smoothstep(.03,.14,px)))*(.93+.14*h21(vec2(rw,floor(u.x/(pp*2.)+mod(rw,2.)*.5))));}
vec3 room(vec2 p,vec3 d,float bw,float fh,float id){ // interior mapping
 vec3 o=vec3(p.x+bw*.5,p.y,0.),b=vec3(bw,fh,4.6);vec3 t=(step(0.,d)*b-o)/(d+vec3(1e-5));float k=min(t.x,min(t.y,t.z));vec3 q=o+d*k;
 float h=h21(vec2(id,3.7));vec3 w=mix(vec3(.72,.68,.6),mix(vec3(.5,.56,.6),vec3(.62,.45,.36),h),.55);
 vec3 c=k==t.z?w*(.75+.25*step(.45,fract(q.x*.7+h))*step(q.y,1.9)):k==t.x?w*.8:(d.y>0.?vec3(.85)*(1.+2.*step(.35,fract(q.x*.5))*step(abs(fract(q.z*.45)-.5),.12)):vec3(.3,.25,.2));
 if(k==t.z&&q.y<1.1+h*.5&&h21(vec2(floor(q.x*1.1),id))>.45)c*=.35;return c*(1.-.1*q.z);}

/* Shop behind glass: a box as wide and high as the shop with things in the window and further in. o = place on the glass in metres from the left end of the floor. */
float bx2(vec2 p,vec2 c,vec2 h,float px){vec2 d=abs(p-c)-h;return 1.-smoothstep(-px,px,max(d.x,d.y));}
vec3 tint3(float h){return h<.2?vec3(.82,.78,.7):h<.36?vec3(.16,.18,.22):h<.5?vec3(.55,.4,.28):h<.62?vec3(.3,.38,.3):h<.74?vec3(.5,.56,.64):h<.86?vec3(.62,.24,.2):vec3(.72,.58,.36);}
vec4 ware(vec2 p,float k,float sd,float px){float cw=k<.5?1.35:k<1.5?1.1:k<2.5?2.1:k<3.5?2.7:k<4.5?2.4:1.6,ci=floor(p.x/cw);vec2 q=vec2((fract(p.x/cw)-.5)*cw,p.y);float h=h21(vec2(ci,sd)),h2=h21(vec2(ci+7.,sd));vec3 c=tint3(h),c2=tint3(h2);float a=0.;vec3 o=c;
 if(k<.5){if(h2<.3){a=bx2(q,vec2(0.,.38),vec2(.36,.38),px);o=mix(vec3(.75,.72,.66),c,step(.76,q.y));float b=bx2(q,vec2(0.,.86),vec2(.2,.1),px);o=mix(o,c,b);a=max(a,b);}
  else{float s=(h-.5)*.12,bw=q.y>1.2?.19-.22*(q.y-1.2):.13+.05*smoothstep(1.1,.62,q.y);a=bx2(q,vec2(s*.3,1.08),vec2(bw,.44),px);o=c;float lg=max(bx2(q,vec2(-.07,.4),vec2(.055,.36),px),bx2(q,vec2(.07,.4),vec2(.055,.36),px));o=mix(c2,o,a);a=max(a,lg);float ar=max(bx2(q-vec2((1.2-q.y)*.12,0.),vec2(.23,1.16),vec2(.04,.3),px),bx2(q+vec2((1.2-q.y)*.12,0.),vec2(-.23,1.16),vec2(.04,.3),px));o=mix(o,c*.88,ar*(1.-a));a=max(a,ar);float hd=1.-smoothstep(.095-px,.095+px,length((q-vec2(0.,1.68))*vec2(1.2,.95)));hd=max(hd,bx2(q,vec2(0.,1.56),vec2(.045,.06),px));o=mix(o,vec3(.78,.74,.68),hd);a=max(a,hd);float pl=bx2(q,vec2(0.,.0),vec2(.4,.06),px);o=mix(o,vec3(.7,.68,.63),pl);a=max(a,pl);}}
 else if(k<1.5){float t=.55+.5*h;a=bx2(q,vec2(0.,t*.5),vec2(.44,t*.5),px);o=vec3(.52,.38,.25)*(q.y>t-.05?1.3:.8);float n=floor((q.x+.44)/.176),hh=.1+.24*h21(vec2(n,ci+sd));float b=step(abs(q.x),.44)*step(t,q.y)*step(q.y,t+hh)*step(.12,fract((q.x+.44)/.176));o=mix(o,tint3(h21(vec2(n+3.,ci*3.+sd)))*1.15,b);a=max(a,b);}
 else if(k<2.5){float tp=bx2(q,vec2(0.,.74),vec2(.5,.025),px),lg=bx2(q,vec2(0.,.37),vec2(.03,.37),px);a=max(tp,lg);o=mix(vec3(.12),vec3(.6,.42,.26),tp);for(int i=-1;i<2;i+=2){float e=float(i),s=max(bx2(q,vec2(e*.72,.46),vec2(.2,.03),px),bx2(q,vec2(e*.9,.66),vec2(.025,.22),px));s=max(s,max(bx2(q,vec2(e*.56,.22),vec2(.015,.22),px),bx2(q,vec2(e*.9,.22),vec2(.015,.22),px)));o=mix(o,h<.5?vec3(.1,.1,.11):vec3(.42,.27,.16),s*(1.-a));a=max(a,s);}float gl=max(bx2(q,vec2(.2,.84),vec2(.025,.07),px),bx2(q,vec2(-.16,.82),vec2(.04,.05),px));o=mix(o,vec3(.9),gl);a=max(a,gl);float wr=bx2(q,vec2(0.,2.75),vec2(.008,.6),px),lp=1.-smoothstep(.15-px,.15+px,length((q-vec2(0.,2.1))*vec2(1.,1.3)));o=mix(o,vec3(.08),wr*(1.-a));a=max(a,wr);o=mix(o,vec3(3.2,2.4,1.4),lp);a=max(a,lp);}
 else if(k<3.5){float s=bx2(q,vec2(0.,.3),vec2(.95,.14),px),b=bx2(q,vec2(0.,.56),vec2(.95,.24),px);a=max(s,b);o=mix(c*.9,c*1.1,s)*(.85+.15*step(.02,abs(q.x)));float pw=max(bx2(q,vec2(-.62,.58),vec2(.17,.14),px),bx2(q,vec2(.6,.56),vec2(.15,.13),px));o=mix(o,c2,pw);for(int i=-1;i<2;i+=2)a=max(a,bx2(q,vec2(float(i)*.85,.08),vec2(.025,.09),px));float po=bx2(q,vec2(1.14,.75),vec2(.012,.75),px),sh=step(abs(q.x-1.14),.24-.25*(q.y-1.4))*step(1.4,q.y)*step(q.y,1.72);o=mix(o,vec3(.1),po);a=max(a,po);o=mix(o,vec3(2.4,1.9,1.2),sh);a=max(a,sh);}
 else if(k<4.5){float pt=bx2(q,vec2(.5,.22),vec2(.18,.22),px),lf=1.-smoothstep(.0,.06,length((q-vec2(.5,.95))*vec2(1.,.62))-.34-.1*vn(q*14.));a=max(pt,lf);o=mix(vec3(.14,.26,.1)*(.6+.8*vn(q*22.)),vec3(.8),pt);float ch=max(bx2(q,vec2(-.5,.44),vec2(.3,.05),px),bx2(q,vec2(-.5,.68),vec2(.3,.2),px));o=mix(o,vec3(.35,.45,.5),ch);a=max(a,ch);}
 else{float t=.98;a=bx2(q,vec2(0.,t*.5),vec2(.8,t*.5),px);o=vec3(.6,.55,.48)*(q.y>t-.06?1.25:.7+.1*step(.5,fract(q.x*5.)));float gs=step(abs(q.x),.5)*step(t,q.y)*step(q.y,t+.32);vec3 pr=tint3(h21(vec2(floor(q.x*9.),ci)))*step(q.y,t+.12+.08*h21(vec2(floor(q.x*9.),3.)));o=mix(o,pr+vec3(.06),gs);a=max(a,gs*.9);}
 return vec4(o,a);}
vec3 shopIn(vec2 u,vec3 d,float w,float h,float k,float sd,vec3 wall){float D=k>7.5?16.:k>6.5?3.2:7.5;vec3 o=vec3(u,0.),b=vec3(w,h,D),t=(step(0.,d)*b-o)/(d+vec3(1e-5));float m=min(t.x,min(t.y,t.z));vec3 q=o+d*m;float dz=max(d.z,.12),px=.006+length(fwidth(u))*.7;
 vec3 c;if(m==t.y){if(d.y>0.){vec2 g=abs(fract(q.xz*vec2(.62,.62)+.5)-.5);c=vec3(.82)*(1.-.05*q.z);if(k>7.5)c=vec3(1.7)*(1.-.35*step(.46,max(g.x,g.y)));else c+=vec3(4.,3.5,2.7)*(1.-smoothstep(.05,.075,length(g)));}
   else{c=k<4.5&&k>3.5?vec3(.55,.55,.53):mix(vec3(.42,.3,.2),vec3(.5,.48,.44),step(.5,h21(vec2(sd,9.))));c*=.86+.14*step(.03,fract(q.x*(k>7.5?.8:5.)));}}
 else if(m==t.x)c=wall*(.82-.03*q.z);else c=wall*.92;
 float sg=m==t.z?q.x:q.z;vec3 pal=mix(tint3(h21(vec2(sd,2.))),wall,.35);
 if(m!=t.y&&k<.5){float bay=floor(sg/2.2),u2=fract(sg/2.2)*2.2,on=step(.15,u2)*step(u2,2.05),up=step(.45,h21(vec2(bay,sd)));/* clothes on rails, one high or two low, with folded piles between */float n=floor(sg/.075),y0=up>.5?1.98:q.y>1.15?2.1:1.05,ln=(up>.5?1.05:.72)*(.8+.3*h21(vec2(floor(bay*3.+n*.2),sd)));
  if(h21(vec2(bay+3.,sd))<.72){float cl=on*step(y0-ln,q.y)*step(q.y,y0);vec3 g=mix(tint3(h21(vec2(floor(n/6.)+bay,sd+3.))),pal,.4);c=mix(c,g*(.72+.5*h21(vec2(n,1.))),cl);c=mix(c,vec3(.12),on*step(abs(q.y-y0-.03),.018));}
  else{float r=q.y/.42,f=fract(r),pl=fract(sg/.37),sh=on*step(.2,q.y)*step(q.y,2.2);c=mix(c,wall*.7,sh*.5);c=mix(c,mix(tint3(h21(vec2(floor(sg/.37),floor(r)+sd))),pal,.45)*(.85+.25*step(.3,fract(f*9.))),sh*step(f,.55)*step(.12,pl));c=mix(c,vec3(.5,.36,.24),sh*step(.93,f));}}
 else if(m!=t.y&&k<1.5){float r=q.y/.46,f=fract(r),n=floor(sg/.21),sh=step(.3,q.y)*step(q.y,2.3)*step(.18,fract(sg/2.6));float it=sh*step(f,.3+.5*h21(vec2(floor(sg/.84),floor(r)+sd)))*step(.14,fract(sg/.21));c=mix(c,wall*.6,sh*.6);c=mix(c,mix(tint3(h21(vec2(floor(sg/.84)+5.,floor(r)*3.+sd))),pal,.55)*(.9+.2*h21(vec2(n,r))),it);c=mix(c,vec3(.4,.27,.17),step(.93,f)*sh);}
 else if(m==t.z&&k>1.5&&k<2.5)c=mix(c,vec3(.3,.2,.13)*(.7+.6*step(.5,fract(q.y*3.))),step(q.y,1.2));
 else if(m==t.z&&k>2.5&&k<4.5){vec2 g=vec2(fract(q.x/2.4)*2.4,q.y);c=mix(c,tint3(h21(vec2(floor(q.x/2.4),sd))),step(.5,g.x)*step(g.x,1.8)*step(1.1,g.y)*step(g.y,2.));}
 else if(m==t.z&&k>5.5&&k<6.5){vec2 g=vec2(fract(q.x/1.3),q.y);float bd=step(.06,g.x)*step(2.,g.y)*step(g.y,2.75);c=mix(c,vec3(.1)+vec3(.9)*step(.62,h21(floor(vec2(q.x*16.,q.y*11.)))),bd);}
 c*=1.-.045*q.z;
 if(k>4.5&&k<5.5){vec3 r=o+d*(2.2/dz);vec2 p=r.xy-vec2(floor(r.x/5.6)*5.6+2.8,0.);float cl=h21(vec2(floor(r.x/5.6),sd));vec3 pc=cl<.35?vec3(.86):cl<.6?vec3(.1,.12,.16):cl<.8?vec3(.42,.44,.46):vec3(.2,.32,.26);
  float hood=.98-.05*abs(p.x),bd=step(abs(p.x),2.35-.12*step(p.y,.45))*step(.22,p.y)*step(p.y,hood-.12*smoothstep(1.7,2.35,abs(p.x))),cb=step(.8,p.y)*step(p.y,1.56-.24*pow(abs(p.x+.1)/1.5,3.))*step(abs(p.x+.1),1.62-.75*(p.y-.9));if(r.y>0.&&r.y<h){if(cb>.5){c=mix(pc*.8,vec3(.05,.06,.07),step(abs(p.x+.1),1.42-.75*(p.y-.9))*step(.95,p.y)*step(p.y,1.47)*step(.03,abs(p.x+.05)));}if(bd>.5)c=pc*(.65+.5*smoothstep(.3,.95,p.y))*(1.-.35*step(abs(p.y-.62),.006));for(int i=-1;i<2;i+=2){float wl=length(p-vec2(float(i)*1.45,.35));if(wl<.36)c=wl<.24?vec3(.5)*(.5+.5*step(.4,fract(atan(p.y-.35,p.x-float(i)*1.45)*.8))):vec3(.03);}}}
 else if(k>7.5){for(int i=3;i>=0;i--){float z=1.6+float(i)*3.4;vec3 r=o+d*(z/dz);if(r.x<.6||r.x>w-.6||r.y<0.||r.y>h)continue;vec2 p=vec2(fract((r.x-.6)/4.2)*4.2-2.1,r.y);float tp=bx2(p,vec2(0.,.86),vec2(1.5,.045),px),lg=max(bx2(p,vec2(-1.35,.42),vec2(.06,.42),px),bx2(p,vec2(1.35,.42),vec2(.06,.42),px)),dv=step(abs(p.x),1.3)*step(.93,p.y)*step(p.y,1.16)*step(.45,fract(p.x*2.2));c=mix(c,vec3(.68,.5,.32),max(tp,lg));c=mix(c,vec3(.5,.7,1.1)*(.6+.8*h21(vec2(floor(p.x*2.2),float(i)))),dv);}}
 else if(k<6.5){for(int i=1;i>=0;i--){float z=i==0?.7:3.1;vec3 r=o+d*(z/dz);if(r.x<.15||r.x>w-.15||r.y<0.||r.y>h||z/dz>m)continue;vec4 f=ware(r.xy+vec2(float(i)*.83,0.),k,sd+float(i)*13.,px);c=mix(c,f.rgb*(i==0?1.05:.8),f.a);}}
 return c;}
`).replace('#include <map_fragment>', `
{
 vec3 N=normalize(vWN);vec3 dpx=dFdx(vWP),dpy=dFdy(vWP);vec2 dux=dFdx(vU),duy=dFdy(vU);float det=dux.x*duy.y-duy.x*dux.y;det=abs(det)<1e-12?1e-12:det;
 vec3 Tg=normalize((dpx*duy.y-dpy*dux.y)/det+vec3(1e-9)),Bg=normalize((dpy*dux.x-dpx*duy.x)/det+vec3(1e-9));
 int sid=int(vA.z+.5);vec3 base=vC;gEmis=vec3(0.);gRough=.9;gN=N;int lay=sid>=${PLAIN}?sid-${PLAIN}:(sid<${SID.length}?int(sty(sid,2).x+.5):7);float texAmt=1.,bump=1.;vec3 vd=normalize(vWP-cameraPosition);
 bool glass=false;float ao=1.;
 if(sid<${SID.length}){
  vec4 a=sty(sid,0),b=sty(sid,1);vec4 T2=sty(sid,2),A5=sty(sid,5);float st=T2.y;int kind=int(T2.z+.5),pat=int(T2.w+.5);float pp=A5.a;vec3 acc=A5.rgb;bool hiB=vF.y>.5;float L=vA.x,fh=vA.y,nb=(L<a.y+.9||a.x>20.)?0.:max(1.,floor(L/a.x+.5));float fi=floor(vU.y/fh);
  vec3 trim=sty(sid,4).rgb;
  if(!hiB&&(vU.y<0.||(b.w>.5&&vU.y<.5))){base=mix(base,trim,.75)*.8;lay=3;}else if(pat>0&&nb<.5)base=cladding(base,pat,pp,acc,trim,vU,fh,fi,vA.w,max(fwidth(vU.x),fwidth(vU.y)),lay,texAmt);
  if(nb>0.&&vU.y>0.&&fi<vF.x){
   float bw=L/nb,bi=floor(vU.x/bw),w=a.y,sill=a.z,h=min(a.w,fh-a.z-.35);w=min(w,bw-.3);if(kind==5){h=fh-sill;w=bw-.09;}else if(a.x<2.)h=fh-.4;
   if(st>.5&&st<1.5&&fi<.5){w=bw-.55;sill=.5;h=fh-1.5;b.x=2.;b.y=1.;b.z=.12;}
   vec2 p=vec2((fract(vU.x/bw)-.5)*bw,vU.y-fi*fh);bool oak=sid==${SID.indexOf('oak')},slat=sid==${SID.indexOf('slats')};if((oak||slat)&&bw>2.8)p.x+=(mod(fi,2.)-.5)*.8;float px=max(fwidth(vU.x),fwidth(vU.y));
   if(kind==3){float r1=h21(vec2(bi*3.1+vA.w*17.,fi*5.3)),r2=h21(vec2(bi,fi+9.));w*=.78+.4*r2;p.x-=(r1-.5)*pp*(bw-w);}
   float d=wsdf(p,w*.5,sill,sill+h,b.w),aa=max(px,.004);float inw=1.-smoothstep(-aa,aa*.2,d);float farK=smoothstep(.25,.9,px/w);
   if(inw<.99){
    if(pat>0)base=cladding(base,pat,pp,acc,trim,vU,fh,fi,vA.w,px,lay,texAmt);
    bool col=abs(p.x)<w*.5;
    if(kind==3){float sd=h21(vec2(bi+vA.w*7.,fi))>.5?1.:-1.,e=abs(p.x-sd*(w*.5+w*.21))-w*.21;if(e<0.&&p.y>sill&&p.y<sill+h&&h21(vec2(bi*7.,fi+vA.w*3.))>.35){base=acc;lay=7;texAmt=.3;}}
    if((kind==4||kind==7)&&col){base=(kind==7?trim:acc)*(kind==7?1.:.92);lay=kind==7?3:7;texAmt=.3;ao*=.72+.28*smoothstep(0.,.18,w*.5-abs(p.x));if(kind==7){vec2 e=vec2(abs(fract((p.x/w+.5)*b.x)-.5)*w/b.x,abs(mod(p.y-sill-h+fh*.5,fh)-fh*.5-(fh-h)*.5));base*=1.-.3*(1.-smoothstep(.0,.02+px,abs(max(e.x-w/b.x*.36,e.y-(fh-h)*.3))));}}
    if(kind==5){base=acc*(.9+.2*h21(vec2(bi,fi)));lay=7;texAmt=.12;gRough=.32;if(abs(p.x)>w*.5)base=sty(sid,3).rgb;}
    if(kind==1||kind==2||kind==6||kind==7){float bnd=kind==2?.24:kind==6?.12:.17,t=1.-smoothstep(bnd-aa,bnd,d);/* long and short stones at the jambs */if(kind==1&&p.y>sill&&p.y<sill+h*.9)t=1.-smoothstep(bnd-aa,bnd,d-(step(.5,fract(p.y/.62))-.35)*.14);t=max(t,step(abs(p.x),w*.5+bnd+.06)*step(sill-.2,p.y)*step(p.y,sill));t*=1.-inw;base=mix(base,trim*(.94+.1*h21(vec2(floor(p.y/.31),bi))),t);texAmt=mix(texAmt,.3,t);if(t>.5)lay=kind==6?11:2;if(t>.5&&kind!=6)base*=1.4;}
   }
   if(sid==${SID.indexOf('patch')}&&inw<.5){float hc=h21(vec2(floor(vU.x/bw*3.),fi+vA.w*53.));base=mix(base*(.9+.2*fract(hc*7.)),trim*(.75+.5*fract(hc*11.)),step(.55,hc));}
   if(oak&&inw<.5){ // brick panels: a joint at every floor, an open mortar strip beside each window
    float jn=1.-smoothstep(.03,.03+aa,abs(p.y-.06)),sp=(1.-smoothstep(.15,.15+aa,abs(p.x-w*.5-.24)))*step(sill,p.y)*step(p.y,sill+h+.5);base*=1.-.55*max(jn,sp*.55);base*=.9+.2*h21(vec2(bi,fi*7.));}
   if(slat&&inw<.5){ // cedar slats with black perforated panels over the windows; dark brick at the ground
    if(fi<.5){base=vec3(.105,.09,.078);lay=0;}
    else{float sx=vU.x/.13,sf=1.-smoothstep(.03,.12,px),hs=h21(vec2(floor(sx),fi)),wood=.72+.56*hs;vec3 cw=base*mix(1.,wood,sf);cw=mix(cw,vec3(.2,.035,.03),sf*step(.978,hs));cw*=mix(.82,mix(.16,1.,step(fract(sx),.74)),sf);
     float blk=step(abs(p.x),w*.5+.06)*step(sill+h*.5,p.y)+step(abs(p.x),w*.5+.06)*step(p.y,sill);float ho=step(.42,length(fract(p*7.)-.5))*.02+.012;base=mix(cw,vec3(mix(.028,ho,1.-smoothstep(.02,.07,px))),min(blk,1.));base=mix(base,vec3(.03),1.-smoothstep(.07,.07+aa,min(p.y,fh-p.y)));lay=12;texAmt=.35;bump=.4;}}
   if(sid==${SID.indexOf('pier')}&&inw<.5){float bx=step(abs(p.x),w*.5+.22);base=mix(base,trim,bx);if(bx>.5)lay=3;}
   if(sid==${SID.indexOf('roman')}){float lt=(step(abs(p.x),w*.5+.28)*step(sill+h,p.y)*step(p.y,sill+h+.34)+step(abs(p.x),w*.5+.16)*step(sill-.2,p.y)*step(p.y,sill))*(1.-inw);base=mix(base,trim*.9,min(lt,1.));texAmt=mix(texAmt,.3,min(lt,1.));}
   if(sid==${SID.indexOf('tudor')}){float t=(1.-smoothstep(.13-aa,.13,d))*(1.-inw);base=mix(base,trim,t);texAmt=mix(texAmt,.25,t);}
   if(kind==0&&(b.w>.5||sid==1||sid==7)){float bnd=b.w>.5?.2:.09;float t=(1.-smoothstep(bnd-aa,bnd,d))*(1.-inw);if(sid!=1&&sid!=7){base=mix(base,trim,t);texAmt=mix(1.,.25,t);}else{float s2=step(p.y,sill)*step(sill-.12,p.y)*step(abs(p.x),w*.5+.1);base=mix(base,trim,s2);texAmt=mix(1.,.3,s2);}}
   if(inw>.01){
    vec3 vt=vec3(dot(vd,Tg),dot(vd,Bg),-dot(vd,N));float k=b.z/max(vt.z,.08);vec2 q=p+vt.xy*k;float dq=wsdf(q,w*.5,sill,sill+h,b.w);
    float id=h21(vec2(bi+vA.w*91.,fi+vA.w*37.));vec3 wc;float wr=.85;vec3 we=vec3(0.);
    if(dq>0.&&farK<.9&&st<1.5){wc=mix(base,trim,step(.5,b.w))*(.55+.2*step(q.y,sill));wr=.9;}
    else if(st>1.5){wc=vec3(.045)*(1.+vt.z);vec3 r=${far ? 'vec3(.4)' : 'room(q,vt,bw,fh,id)'};we=r*(.03+.10*uNight);wr=.9;}
    else{
     vec2 m=vec2((q.x/w+.5)*b.x,(q.y-sill)/h*b.y);vec2 e=abs(fract(m+.5)-.5)*vec2(w/b.x,h/b.y);float fr=min(min(e.x,e.y),-dq);float th=.035;float fm=(1.-smoothstep(th,th+aa,fr))*(1.-farK);if(kind==2){float tr=tracery(q,w,sill,h,b.x);fm=max((1.-smoothstep(.055,.055+aa,min(tr,-dq*.8)))*(1.-farK),fm*step(q.y,sill+h-.87*w));}
     float amen=step(1.1,st)*step(st,1.5),lit=step(1.-mix(mix(.04,.5,uNight),.86,amen),h21(vec2(id*13.,vA.w*7.)));float blind=(1.-amen)*step(.62,h21(vec2(id,8.)))*step(sill+h*(1.-h21(vec2(id,5.))*.8),q.y);
     ${far ? 'vec3 r=vec3(.42,.38,.33);' : 'vec3 r=room(q,vt,bw,fh,id*97.);'}vec3 tone=mix(vec3(1.,.76,.46),vec3(.86,.93,1.),step(.6,h21(vec2(vA.w,id))));r=mix(r,vec3(.62,.6,.55)*(.8+.2*step(.5,fract(q.y*14.))),blind);
     we=r*mix(vec3(.05)*(1.-uNight*.93),tone*(.25+.75*uNight)*1.15,lit)*(1.-fm);vec3 fc=kind==2?trim*.9:sty(sid,3).rgb;wc=mix(vec3(.014,.019,.022),fc,fm);wr=mix(.07,.6,fm);glass=fm<.5;
     if(kind==8){float sl=fract(q.y/.2);wc=fc*mix(.6,.25+.85*smoothstep(0.,.8,sl),1.-smoothstep(.05,.16,px));wr=.6;we=vec3(0.);fm=1.;glass=false;}
     /* glass mirrors sky, clouds and the line of trees and roofs across the way, more so at a slant; panes tilt a little each so a wall of them does not read as one sheet */
     ${far ? 'if(fm<.99){vec3 rv=reflect(vd,N);float ct=clamp(-dot(vd,N),0.,1.),fz=(kind==5?.34:.15)+.7*pow(1.-ct,3.);vec3 sk=mix(vec3(.74,.80,.86),vec3(.26,.43,.72),smoothstep(0.,.65,rv.y))*(.8+.3*id);sk=mix(vec3(.09,.10,.07),sk,smoothstep(.12,.2,rv.y));we+=sk*fz*(1.-uNight*.96)*(1.-fm)*.8;}}' : `if(fm<.99){vec3 rv=reflect(vd,normalize(N+vec3(h21(vec2(id,3.))-.5,(h21(vec2(id,6.))-.5)*.5,h21(vec2(id,4.))-.5)*.05));float ct=clamp(-dot(vd,N),0.,1.),fz=(kind==5?.34:.15)+.7*pow(1.-ct,3.);
      vec2 az=normalize(rv.xz+1e-4);float ln=.10+.13*vn(az*5.+vWP.xz*.03)+.05*vn(az*23.);vec3 sk=mix(vec3(.74,.80,.86),vec3(.26,.43,.72),smoothstep(0.,.65,rv.y));sk=mix(sk,vec3(.95),.75*smoothstep(.5,.78,vn(rv.xz/(abs(rv.y)+.25)*1.3+3.)*.62+vn(rv.xz/(abs(rv.y)+.25)*3.7+9.)*.38));
      vec3 gr=mix(vec3(.05,.075,.04),vec3(.13,.12,.10),vn(az*9.));sk=mix(gr,sk,smoothstep(ln-.02,ln+.03,rv.y));we+=sk*fz*(1.-uNight*.96)*(1.-fm)*.8;}}`}
    base=mix(base,wc,inw);gEmis+=we*inw;gRough=mix(gRough,wr,inw);texAmt*=1.-inw;bump*=1.-inw;
   }else{ao*=mix(1.,.82+.18*smoothstep(0.,.35,d),b.z*2.);}
  }
  ao*=hiB?1.:.72+.28*smoothstep(-.3,1.6,vU.y);base*=.93+.14*vn(vWP.xz*.21+vWP.y*.3);if(!glass)base*=1.-.13*smoothstep(.5,.95,vn(vec2(vU.x*1.6,vU.y*.09)))*step(1.5,float(sid));
 }else if(sid==${LIT}){base=vC;gEmis=vC*(.05+uNight*.9)*vA.w;texAmt=0.;gRough=.5;
 }else if(sid==${GLASS}&&vA.w>3.5){ // a shop window
  texAmt=0.;gRough=.06;glass=true;float ct=clamp(-dot(vd,N),0.,1.),fz=.07+.7*pow(1.-ct,4.);
  ${far ? 'vec3 r=vC*.42;vec3 rv=reflect(vd,N);vec3 sk=mix(vec3(.09,.10,.07),mix(vec3(.74,.80,.86),vec3(.26,.43,.72),smoothstep(0.,.65,rv.y)),smoothstep(.1,.22,rv.y));' : `vec3 vt=vec3(vd.x*N.z-vd.z*N.x,vd.y,-dot(vd,N)),r=shopIn(vU,vt,vA.x,vA.y,vF.x,vF.y,vC);
  vec3 rv=reflect(vd,N);vec2 az=normalize(rv.xz+1e-4);float ln=.12+.13*vn(az*5.+vWP.xz*.03)+.05*vn(az*23.);vec3 sk=mix(vec3(.74,.80,.86),vec3(.26,.43,.72),smoothstep(0.,.65,rv.y));sk=mix(sk,vec3(.95),.75*smoothstep(.5,.78,vn(rv.xz/(abs(rv.y)+.25)*1.3+3.)*.62+vn(rv.xz/(abs(rv.y)+.25)*3.7+9.)*.38));vec3 gr=mix(vec3(.07,.085,.055),vec3(.2,.18,.15),vn(az*9.));sk=mix(gr,sk,smoothstep(ln-.02,ln+.03,rv.y));`}
  base=vec3(.012);gEmis=r*mix(vec3(.46),vec3(1.,.86,.66)*.85,uNight)*(1.-fz*.6)+sk*fz*(1.-uNight*.96)*.8;
 }else if(sid==${GLASS}){
  float w=vA.x,h=vA.y,x=vU.x,y=vU.y,leaf=w>1.5?w*.5:w;float lx=w>1.5?abs(x-w*.5):x;vec2 e=vec2(min(lx,leaf-lx),min(y,h-y));float fr=min(e.x,e.y);texAmt=0.;gRough=.45;
  float g=vA.w>1.5?step(.05,fr):vA.w>.5?step(.13,fr)*step(.28,y)*(1.-step(h-.55,y)*step(y,h-.47)):step(.18,e.x)*step(1.25,y)*step(y,h-.25);
  if(g>.5){vec3 vt=vec3(dot(vd,Tg),dot(vd,Bg),-dot(vd,N));vec3 r=room(vec2(x-w*.5,y),vt,max(w,3.2),3.2,vA.x*7.+floor(vWP.x));base=vec3(.015);gRough=.06;gEmis=r*mix(vA.w>2.5?vec3(.34,.29,.22):vec3(.10,.09,.08),vec3(1.,.8,.55)*.9,uNight);}
  else if(vA.w<1.5){float hd=step(abs(y-1.02),.16)*step(abs(lx-(w>1.5?.09:leaf-.1)),.018);base=mix(base*(.9+.1*step(.02,abs(fr-.1))),vec3(.6),hd);gRough=mix(.45,.25,hd);}
 }else if(sid==${SIGN}){vec2 cell=vec2(mod(vA.w,${this.signCols}.),floor(vA.w/${this.signCols}.));vec2 uvS=(cell+vec2(vU.x/vA.x,1.-vU.y/vA.y))/vec2(${this.signCols}.,${this.signRows}.);float t=textureGrad(uSign,vec2(uvS.x,1.-uvS.y),dFdx(vU)/vA.xy/vec2(${this.signCols}.,-${this.signRows}.),dFdy(vU)/vA.xy/vec2(${this.signCols}.,-${this.signRows}.)).r;
  base=mix(base,FG[clamp(int(vF.x+.5),0,11)],t);gEmis=base*(.06+uNight*.9);gRough=.4;texAmt=0.;}
 vec2 tuv=vU/uTile[lay];${far ? 'vec4 tx=textureLod(uArr,vec3(tuv,float(lay)),max(0.,log2(max(length(dux),length(duy))*512./uTile[lay])));' : 'vec4 tx=texture(uArr,vec3(tuv,float(lay)));'}
 vec3 tc=tx.rgb/max(uAvg[lay],vec3(.02));if(lay==2||lay==3){tc=vec3(mix(1.,dot(tc,vec3(.333)),lay==2?.24:.34));${'if(lay==2){base*=vec3(.74,.68,.585);bump*=.45;}'}}else if(lay==5){float lp=vU.y/.165,lf=1.-smoothstep(.05,.13,fwidth(vU.y)),s=fract(lp);tc=vec3(mix(1.,(.70+.34*smoothstep(0.,.16,s))*(.96+.08*h21(vec2(floor(lp),floor(vU.x/3.6+h21(vec2(floor(lp),2.))*4.)))),lf*step(N.y,.5)));bump=0.;}else if(lay==6)tc=vec3(tx.r/max(uAvg[6].r,.02));else if(lay==0||lay==1){tc=mix(vec3(1.),tc,.5);bump*=.7;{float cy=floor(vU.y/.07),fk=smoothstep(.02,.08,fwidth(vU.y)),q1=h21(vec2(floor(vU.x/.204+mod(cy,2.)*.5),cy)),q2=vn(vWP.xz*.55+vec2(vWP.y*.8,vWP.y*.3));base*=mix(.86+.26*q1,.99,fk)*(.93+.14*q2);base=mix(base,base.brg*.25+base*.75,.25*step(.86,q1)*(1.-fk));}}base*=mix(vec3(1.),clamp(mix(vec3(dot(tc,vec3(.333))),tc,${'.6'}),0.,2.2),texAmt);
 ${far ? '' : `if(!glass&&texAmt>.2&&bump>.1&&dot(dpx,dpx)+dot(dpy,dpy)<.004){vec3 nn=textureGrad(uNArr,vec3(tuv,float(lay)),dux/uTile[lay],duy/uTile[lay]).xyz*2.-1.;nn.z=max(nn.z,.2);gN=normalize(Tg*nn.x*bump+Bg*nn.y*bump+N*nn.z);}`}
 if(lay==2&&N.y<.5&&texAmt>.2){float jw=max(fwidth(vU.y),.006)*1.2;float rw=floor(vU.y/.52);vec2 j=vec2(fract(vU.x/1.15+mod(rw,2.)*.5)*1.15,fract(vU.y/.52)*.52);float jo=1.-smoothstep(.0,jw+.012,min(min(j.x,1.15-j.x),min(j.y,.52-j.y)));base*=1.-.22*jo*(1.-smoothstep(.02,.09,jw));base*=.95+.1*h21(vec2(rw,floor(vU.x/1.15+mod(rw,2.)*.5)));}
 ${'if(N.y>.6){float pud=uWet*smoothstep(.45,.7,vn(vWP.xz*.35)*.7+vn(vWP.xz*1.1)*.3);base*=1.-.35*uWet;gRough=mix(gRough,.08,pud);}else gRough=mix(gRough,gRough*.6,uWet);'}
 
 diffuseColor.rgb=base*ao;
}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEmis;');
    };
    m.customProgramCacheKey = () => far ? 'archFar' : 'arch'; return m;
  }

  /** site: the photograph to fade into far off, for ground that is not near Seattle. */
  ground(t1: THREE.Texture, t2: THREE.Texture, t3: THREE.Texture, n: number, near: boolean, wild = false, site?: { glsl: string; map: THREE.Texture }, /** Shader lines that leave parts of the ground out. */ hole = '') {
    const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { t1: { value: t1 }, t2: { value: t2 }, t3: { value: t3 }, uG: { value: this.g.d }, uGN: { value: this.g.n }, uSz: { value: n }, ...U, ...(site ? { pN: { value: site.map } } : PHOTOS) });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vL;varying vec3 vWP;varying vec3 vWN;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvL=position.xz/128.;vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;uniform sampler2D t1,t2,t3;uniform sampler2DArray uG,uGN;uniform float uSz,uWet,uTime,uNight;varying vec2 vL;varying vec3 vWP;varying vec3 vWN;float gRough;vec3 gN,gEm;
${NOISE}
${site?.glsl ?? PHOTO}
vec4 gx,gy;
void lay(float w,float l,float sc,vec3 tint,float rg,inout vec3 c,inout vec3 n,inout float r){if(w<.004)return;vec2 u=vWP.xz/sc;c+=w*textureGrad(uG,vec3(u,l),gx.xy/sc,gy.xy/sc).rgb*tint;${near ? 'vec3 q=textureGrad(uGN,vec3(u,l),gx.xy/sc,gy.xy/sc).xyz;n.xy+=w*(q.xy*2.-1.);r+=w*rg;' : 'r+=w*rg;'}}`)
        .replace('#include <map_fragment>', `${hole}${site || wild ? '' : FOOTGLSL}{
 vec2 uv=(vL*(uSz-2.)+1.)/uSz;vec4 a=texture2D(t1,uv),b=texture2D(t2,(vL*(uSz*.5-2.)+1.)/(uSz*.5)),p=texture2D(t3,uv);
 gx=vec4(dFdx(vWP.xz),0.,0.);gy=vec4(dFdy(vWP.xz),0.,0.);
 float g=max(0.,1.-a.r-a.g-a.b-a.a-b.r-b.g);${near ? 'if(g>.004&&g<.996){float ge=smoothstep(.34,.66,g+(vn(vWP.xz*17.)-.5)*.42),gk=(1.-ge)/max(1.-g,1e-3);a*=gk;b.rg*=gk;g=ge;}/* turf ends in a ragged but sharp edge */' : ''}float sum=a.r+a.g+a.b+a.a+b.r+b.g+g+1e-4;vec3 c=vec3(0.),n=vec3(0.,0.,1.);float r=0.;float mac=fbm(vWP.xz*.045),mic=vn(vWP.xz*.9);
 {vec3 ca=vec3(0.);lay(a.r/sum,0.,3.6,vec3(.92)*(.80+.36*mac),.9,ca,n,r);/* old and newer surfacing, with the darker squares left by utility cuts */vec2 pq=vWP.xz*vec2(.052,.071)+vn(vWP.xz*.02)*2.;float cut=step(.86,h21(floor(pq)))*step(.12,fract(pq.x))*step(.2,fract(pq.y));c+=vec3(dot(ca,vec3(.36,.4,.24)))*mix(vec3(1.05,1.02,.98),vec3(.94,.98,1.03),mac)*(1.-.26*cut)*(.9+.2*mic);}lay(a.g/sum,1.,3.2,vec3(1.5,1.5,1.52)*(.82+.28*mac),.86,c,n,r);if(a.b>.004){vec3 cb=vec3(0.);lay(a.b/sum,2.,1.25,vec3(1.),.84,cb,n,r);float lb=dot(cb,vec3(.4,.4,.2));float fw=max(length(gx.xy),length(gy.xy))/1.25;vec3 cm=textureLod(uG,vec3(.5,.5,2.),12.).rgb*a.b/sum;lb=mix(lb,dot(cm,vec3(.4,.4,.2)),smoothstep(.012,.07,fw));cb=mix(cb,cm,smoothstep(.012,.07,fw));/* softened contrast hides the tile repeat */c+=mix(lb*vec3(.86,.42,.32),cb*vec3(.55,.42,.38),.25)*(.82+.4*mac)*(.9+.2*mic);}lay(a.a/sum,3.,2.8,vec3(.62,.5,.4),.97,c,n,r);
 lay(b.g/sum,5.,2.6,vec3(.95),.95,c,n,r);if(b.r>.01){vec3 c2=vec3(0.);lay(b.r/sum,4.,1.3,vec3(.5,1.05,.5)*(.9+.2*step(.5,fract(vL.x*14.))),.97,c2,n,r);c+=c2;}
 if(g>.004){vec3 c2=vec3(0.);lay(g/sum,4.,3.1,vec3(1.),.98,c2,n,r);float gl=dot(c2,vec3(.35,.5,.15))/.235,dry=smoothstep(.48,.8,vn(vWP.xz*.13+7.)*.6+mac*.5);c+=mix(mix(vec3(.052,.098,.020),vec3(.092,.142,.030),mac),vec3(.155,.158,.060),dry*.5)*mix(1.,gl,.8)*(.80+.34*mic);}
 float crack=smoothstep(.02,.0,abs(vn(vWP.xz*.6+mac*3.)-.5))*a.r;c*=1.-.07*crack;
 ${near ? `float jx=min(abs(fract(vWP.x/1.5)-.5),abs(fract(vWP.z/1.5)-.5));` : ''}
 float wear=.55+.45*smoothstep(.2,.6,vn(vWP.xz*2.7));float px=length(fwidth(vWP.xz)),dc=(1.-p.g)*.6,hw=max(fwidth(dc)*.5,.008),pd=abs(dc-.19),yl=p.g<.05?0.:mix(clamp((min(pd+hw,.05)-max(pd-hw,-.05))/(2.*hw),0.,1.),p.g*.3,smoothstep(.2,.45,hw)),wl=mix(smoothstep(.3,.62,p.r),p.r,smoothstep(.1,.4,px));if(yl>.01){vec2 o=vec2(.0018,0.);float m=min(min(textureGrad(t3,uv+o.xy,dFdx(uv),dFdy(uv)).g,textureGrad(t3,uv-o.xy,dFdx(uv),dFdy(uv)).g),min(textureGrad(t3,uv+o.yx,dFdx(uv),dFdy(uv)).g,textureGrad(t3,uv-o.yx,dFdx(uv),dFdy(uv)).g));yl*=smoothstep(.02,.1,m);}/* square ends where the line was cut */c=mix(c,vec3(.78,.78,.75),wl*wear*.9);c=mix(c,vec3(.8,.55,.08),yl*wear*.92);c=mix(c,vec3(.10,.065,.2)*(.8+.4*mic),p.b*.85);
 ${wild ? 'vec3 ph=photo(vWP.xz);float dt=dot(c,vec3(.3,.5,.2))/.11,snow=smoothstep(.30,.52,dot(ph,vec3(.333)))*smoothstep(900.,1500.,vWP.y),pv=clamp((a.r+a.g+max(wl,yl))/sum,0.,1.);c=mix(mix(ph*clamp(dt,.55,1.7),ph*(.94+.12*mic),snow),c,pv);r=mix(r,.7,snow*(1.-pv));' : 'float pk=smoothstep(150.,620.,distance(vWP,cameraPosition));if(pk>.004)c=mix(c,photo(vWP.xz),pk);'}
 float ao=b.b;c*=mix(.5,1.,ao);float pud=uWet*smoothstep(.52,.68,fbm(vWP.xz*.28))*(a.r+a.g*.6+a.b*.7);c*=1.-.42*uWet*(a.r+a.g+a.b+.3*g);r=mix(mix(r,r*.55,uWet*(a.r+a.g+a.b)),.05,pud);
 n.xy*=1.-pud;n=normalize(n);vec3 N=normalize(vWN);gN=normalize(vec3(1.,0.,0.)*n.x-vec3(0.,0.,1.)*n.y+N*n.z);gRough=r;diffuseColor.rgb=c;gEm=c*vec3(1.,.74,.45)*p.a*p.a*uNight*2.6;}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);');
    };
    m.customProgramCacheKey = () => 'ground' + near + wild + !!site + hole; return m;
  }
}
