/** Ground and architecture materials. One uber-shader each keeps the whole city at about two draw calls per chunk. */
import * as THREE from 'three';
import { G } from '../core/ctx';
import { LAYERS, STYLES, SID, PLAIN, GLASS, SIGN } from './spec';

/** Shared uniforms. */
/** Real aerial photographs of the ground, from 3 m a pixel over the city to 130 m a pixel at the horizon. Everything past the streets around you is coloured from these. */
export const PHOTOS = { pA: { value: null as THREE.Texture | null }, pB: { value: null as THREE.Texture | null }, pC: { value: null as THREE.Texture | null }, pD: { value: null as THREE.Texture | null }, pR: { value: null as THREE.Texture | null } };
const blank = new THREE.DataTexture(new Uint8Array([70, 80, 58, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true; for (const k of Object.values(PHOTOS)) k.value = blank;
/** The build turns the JPEG photographs into WebP, with a half size copy of the campus one for medium and low quality. */
export function photoUrl(n: string, full = G.set?.quality === 'high', base = '') { return import.meta.env.DEV ? `${base}data/photo_${n}.jpg` : `${base}data/photo_${n}${n === 'a' && !full ? '2' : ''}.webp`; }
export async function loadPhotos(r: THREE.WebGLRenderer) { const L = new THREE.TextureLoader(), one = async (k: keyof typeof PHOTOS, n: string) => { const t = await L.loadAsync(photoUrl(n)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); r.initTexture(t); PHOTOS[k].value = t; }; await one('pA', 'a'); void (async () => { for (const [k, n] of [['pB', 'b'], ['pC', 'c'], ['pD', 'd'], ['pR', 'r']] as const) await one(k, n); })(); }
export const PHOTO = `uniform sampler2D pA,pB,pC,pD,pR;float pe(vec2 v){return 1.-smoothstep(.47,.497,max(abs(v.x),abs(v.y)));}
vec3 photo(vec2 p){vec2 gx=dFdx(p),gy=dFdy(p),a=(p-vec2(-256.,1280.))/11264.,r=(p-vec2(42367.9,89023.))/30000.;float ea=pe(a),er=pe(r);vec3 c;
 if(ea>.999)c=textureGrad(pA,a+.5,gx/11264.,gy/11264.).rgb;else if(er>.999)c=textureGrad(pR,r+.5,gx/30000.,gy/30000.).rgb;else{float eb=pe(p/25600.),ec=pe(p/80000.);c=eb>.999?vec3(0.):textureGrad(pD,p/260000.+.5,gx/260000.,gy/260000.).rgb;if(ec>0.)c=mix(c,textureGrad(pC,p/80000.+.5,gx/80000.,gy/80000.).rgb,ec);if(eb>0.)c=mix(c,textureGrad(pB,p/25600.+.5,gx/25600.,gy/25600.).rgb,eb);if(ea>0.)c=mix(c,textureGrad(pA,a+.5,gx/11264.,gy/11264.).rgb,ea);if(er>0.)c=mix(c,textureGrad(pR,r+.5,gx/30000.,gy/30000.).rgb,er);}
 float l=dot(c,vec3(.3,.5,.2));c=mix(vec3(l),c,1.12)*vec3(1.42,1.30,.98);return min(c,vec3(.86));}`;
export const U = { uNight: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uSnow: { value: 0 } };
const GROUND = ['asphalt', 'g_concrete', 'redsq', 'soil', 'grass', 'gravel'];
const TILE: Record<string, number> = { brick: 1.9, brickold: 2, stone: 2.6, concrete: 3.2, stucco: 3, siding: 2.4, metal: 2.2, panel: 3.2, shingle: 2.6, gravelroof: 4, carpet: .7, plaster: 3, planks: 2 };

async function arr(names: readonly string[], sz: number, suffix: string, srgb: boolean, aniso: number) {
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

/** One row per facade style, five texels: bay, width, sill, height / mullions, inset, arch / layer, storefront / frame colour / trim colour. A texture, because hundreds of styles would not fit in uniforms. */
function styleTable(ss: typeof STYLES[string][]) {
  const d = new Float32Array(ss.length * 5 * 4), c = new THREE.Color();
  ss.forEach((s, i) => { const o = i * 20; d.set([s.bay, s.w, s.sill, s.h, s.mx, s.my, s.inset, s.arch, s.layer, s.store, 0, 0], o); c.set(s.frame); d.set([c.r, c.g, c.b, 1], o + 12); c.set(s.trim); d.set([c.r, c.g, c.b, 1], o + 16); });
  const t = new THREE.DataTexture(d, 5, ss.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}`;

export class Materials {
  arch!: THREE.MeshStandardMaterial; depth!: THREE.MeshDepthMaterial;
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
    this.arch = this.mkArch(uni);
  }
  private makeSigns(txt: { n: string; f: number }[]) {
    if (txt.length > this.signCols * this.signRows) console.warn('More signs than the sheet holds', txt.length);
    const c = document.createElement('canvas'); c.width = c.height = 4096; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 4096, 4096); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const cw = 4096 / this.signCols, ch = 4096 / this.signRows, F = ['900 42px "Arial Black",Impact', 'italic 700 46px Georgia', '700 44px "Trebuchet MS"', '600 44px "Segoe UI"', '700 42px "Courier New"', '800 46px Verdana'];
    txt.forEach(({ n: t, f }, i) => { let h = 0; for (const q of t) h = (h * 31 + q.charCodeAt(0)) >>> 0; x.font = F[f >= 0 ? f : h % F.length]; const s = Math.min(1, (cw - 30) / x.measureText(t).width); x.save(); x.translate((i % this.signCols + .5) * cw, ((i / this.signCols | 0) + .5) * ch); x.scale(s, Math.min(1, s * 1.25)); x.fillText(f >= 0 || h % 3 ? t : t.toUpperCase(), 0, 3, (cw - 30) / s); x.restore(); });
    this.signs = new THREE.CanvasTexture(c); this.signs.format = THREE.RedFormat; this.signs.anisotropy = 8; this.signs.onUpdate = () => { c.width = c.height = 1; };
  }

  private mkArch(uni: Record<string, THREE.IUniform>) {
    const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aA;attribute vec2 aF;attribute vec4 aC;varying vec2 vU;flat varying vec4 vA;flat varying vec2 vF;varying vec3 vC;varying vec3 vWP;varying vec3 vWN;`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>
vU=uv;vA=aA;vF=aF;vC=pow(aC.rgb,vec3(2.2));vC=mix(vec3(dot(vC,vec3(.3,.59,.11))),vC,.9);vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;
uniform sampler2DArray uArr,uNArr;uniform sampler2D uSign;uniform vec3 uAvg[${LAYERS.length}];uniform float uTile[${LAYERS.length}];uniform highp sampler2D uSty;vec4 sty(int i,int k){return texelFetch(uSty,ivec2(k,i),0);}uniform float uNight,uWet,uTime;
varying vec2 vU;flat varying vec4 vA;flat varying vec2 vF;varying vec3 vC;varying vec3 vWP;varying vec3 vWN;
float gRough;vec3 gEmis,gN;
const vec3 FG[12]=vec3[12](vec3(.95),vec3(.95),vec3(.02),vec3(.95,.68,.08),vec3(.72,.03,.03),vec3(.78,.52,.16),vec3(.05,.52,.47),vec3(.9,.16,.42),vec3(.2,.06,.42),vec3(.03,.34,.12),vec3(.04,.14,.55),vec3(.92,.3,.04)); // lettering, in the order of avedata.ts
${NOISE}
float wsdf(vec2 p,float hw,float lo,float hi,float arch){
 if(arch>1.5){float c=hi-hw;vec2 q=vec2(p.x,max(p.y-c,0.));return max(length(q)-hw,lo-p.y);}
 float top=arch>.5?hi-abs(p.x)/hw*.28:hi;return max(max(abs(p.x)-hw,lo-p.y),p.y-top);}
vec3 room(vec2 p,vec3 d,float bw,float fh,float id){ // interior mapping
 vec3 o=vec3(p.x+bw*.5,p.y,0.),b=vec3(bw,fh,4.6);vec3 t=(step(0.,d)*b-o)/(d+vec3(1e-5));float k=min(t.x,min(t.y,t.z));vec3 q=o+d*k;
 float h=h21(vec2(id,3.7));vec3 w=mix(vec3(.72,.68,.6),mix(vec3(.5,.56,.6),vec3(.62,.45,.36),h),.55);
 vec3 c=k==t.z?w*(.75+.25*step(.45,fract(q.x*.7+h))*step(q.y,1.9)):k==t.x?w*.8:(d.y>0.?vec3(.85)*(1.+2.*step(.35,fract(q.x*.5))*step(abs(fract(q.z*.45)-.5),.12)):vec3(.3,.25,.2));
 if(k==t.z&&q.y<1.1+h*.5&&h21(vec2(floor(q.x*1.1),id))>.45)c*=.35;return c*(1.-.1*q.z);}
`).replace('#include <map_fragment>', `
{
 vec3 N=normalize(vWN);vec3 dpx=dFdx(vWP),dpy=dFdy(vWP);vec2 dux=dFdx(vU),duy=dFdy(vU);float det=dux.x*duy.y-duy.x*dux.y;det=abs(det)<1e-12?1e-12:det;
 vec3 Tg=normalize((dpx*duy.y-dpy*dux.y)/det+vec3(1e-9)),Bg=normalize((dpy*dux.x-dpx*duy.x)/det+vec3(1e-9));
 int sid=int(vA.z+.5);vec3 base=vC;gEmis=vec3(0.);gRough=.9;gN=N;int lay=sid>=${PLAIN}?sid-${PLAIN}:(sid<${SID.length}?int(sty(sid,2).x+.5):7);float texAmt=1.,bump=1.;vec3 vd=normalize(vWP-cameraPosition);
 bool glass=false;float ao=1.;
 if(sid<${SID.length}){
  vec4 a=sty(sid,0),b=sty(sid,1);float st=sty(sid,2).y,L=vA.x,fh=vA.y,nb=(L<a.y+.9||a.x>20.)?0.:max(1.,floor(L/a.x+.5));float fi=floor(vU.y/fh);
  vec3 trim=sty(sid,4).rgb;
  if(vU.y<0.||(b.w>.5&&vU.y<.5)){base=mix(base,trim,.75)*.8;lay=3;}
  if(nb>0.&&vU.y>0.&&fi<vF.x){
   float bw=L/nb,bi=floor(vU.x/bw),w=a.y,sill=a.z,h=min(a.w,fh-a.z-.35);w=min(w,bw-.3);if(a.x<2.)h=fh-.4;
   if(st>.5&&st<1.5&&fi<.5){w=bw-.55;sill=.5;h=fh-1.5;b.x=2.;b.y=1.;b.z=.12;}
   vec2 p=vec2((fract(vU.x/bw)-.5)*bw,vU.y-fi*fh);bool oak=sid==${SID.indexOf('oak')},slat=sid==${SID.indexOf('slats')};if((oak||slat)&&bw>2.8)p.x+=(mod(fi,2.)-.5)*.8;float px=max(fwidth(vU.x),fwidth(vU.y));
   float d=wsdf(p,w*.5,sill,sill+h,b.w),aa=max(px,.004);float inw=1.-smoothstep(-aa,aa*.2,d);float farK=smoothstep(.25,.9,px/w);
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
   if(b.w>.5||sid==1||sid==7){float bnd=b.w>.5?.2:.09;float t=(1.-smoothstep(bnd-aa,bnd,d))*(1.-inw);if(sid!=1&&sid!=7){base=mix(base,trim,t);texAmt=mix(1.,.25,t);}else{float s2=step(p.y,sill)*step(sill-.12,p.y)*step(abs(p.x),w*.5+.1);base=mix(base,trim,s2);texAmt=mix(1.,.3,s2);}}
   if(inw>.01){
    vec3 vt=vec3(dot(vd,Tg),dot(vd,Bg),-dot(vd,N));float k=b.z/max(vt.z,.08);vec2 q=p+vt.xy*k;float dq=wsdf(q,w*.5,sill,sill+h,b.w);
    float id=h21(vec2(bi+vA.w*91.,fi+vA.w*37.));vec3 wc;float wr=.85;vec3 we=vec3(0.);
    if(dq>0.&&farK<.9&&st<1.5){wc=mix(base,trim,step(.5,b.w))*(.55+.2*step(q.y,sill));wr=.9;}
    else if(st>1.5){wc=vec3(.045)*(1.+vt.z);vec3 r=room(q,vt,bw,fh,id);we=r*(.03+.10*uNight);wr=.9;}
    else{
     vec2 m=vec2((q.x/w+.5)*b.x,(q.y-sill)/h*b.y);vec2 e=abs(fract(m+.5)-.5)*vec2(w/b.x,h/b.y);float fr=min(min(e.x,e.y),-dq);float th=.035;float fm=(1.-smoothstep(th,th+aa,fr))*(1.-farK);
     float lit=step(1.-mix(.04,.5,uNight),h21(vec2(id*13.,vA.w*7.)));float blind=step(.62,h21(vec2(id,8.)))*step(sill+h*(1.-h21(vec2(id,5.))*.8),q.y);
     vec3 r=room(q,vt,bw,fh,id*97.);vec3 tone=mix(vec3(1.,.76,.46),vec3(.86,.93,1.),step(.6,h21(vec2(vA.w,id))));r=mix(r,vec3(.62,.6,.55)*(.8+.2*step(.5,fract(q.y*14.))),blind);
     we=r*mix(vec3(.05)*(1.-uNight*.93),tone*(.25+.75*uNight)*1.15,lit)*(1.-fm);wc=mix(vec3(.014,.019,.022),sty(sid,3).rgb,fm);wr=mix(.07,.6,fm);glass=fm<.5;
     /* glass mirrors the sky, more so at a slant (Fresnel); panes tilt a little each so a wall of them does not read as one sheet */
     {vec3 rv=reflect(vd,normalize(N+vec3(h21(vec2(id,3.))-.5,0.,h21(vec2(id,4.))-.5)*.035));float ct=clamp(-dot(vd,N),0.,1.),fz=.05+.6*pow(1.-ct,4.);
      vec3 sk=rv.y>0.?mix(vec3(.62,.66,.70),vec3(.30,.45,.70),smoothstep(0.,.5,rv.y)):vec3(.16,.15,.13);we+=sk*fz*(1.-uNight*.95)*(1.-fm)*.7;}}
    base=mix(base,wc,inw);gEmis+=we*inw;gRough=mix(gRough,wr,inw);texAmt*=1.-inw;bump*=1.-inw;
   }else{ao*=mix(1.,.82+.18*smoothstep(0.,.35,d),b.z*2.);}
  }
  ao*=.72+.28*smoothstep(-.3,1.6,vU.y);base*=.93+.14*vn(vWP.xz*.21+vWP.y*.3);base*=1.-.22*smoothstep(.55,.9,vn(vec2(vU.x*1.6,vU.y*.11)))*step(1.5,float(sid));
 }else if(sid==${GLASS}){
  float w=vA.x,h=vA.y,x=vU.x,y=vU.y,leaf=w>1.5?w*.5:w;float lx=w>1.5?abs(x-w*.5):x;vec2 e=vec2(min(lx,leaf-lx),min(y,h-y));float fr=min(e.x,e.y);texAmt=0.;gRough=.45;
  float g=vA.w>1.5?step(.05,fr):vA.w>.5?step(.13,fr)*step(.28,y)*(1.-step(h-.55,y)*step(y,h-.47)):step(.18,e.x)*step(1.25,y)*step(y,h-.25);
  if(g>.5){vec3 vt=vec3(dot(vd,Tg),dot(vd,Bg),-dot(vd,N));vec3 r=room(vec2(x-w*.5,y),vt,max(w,3.2),3.2,vA.x*7.+floor(vWP.x));base=vec3(.015);gRough=.06;gEmis=r*mix(vA.w>2.5?vec3(.34,.29,.22):vec3(.10,.09,.08),vec3(1.,.8,.55)*.9,uNight);}
  else if(vA.w<1.5){float hd=step(abs(y-1.02),.16)*step(abs(lx-(w>1.5?.09:leaf-.1)),.018);base=mix(base*(.9+.1*step(.02,abs(fr-.1))),vec3(.6),hd);gRough=mix(.45,.25,hd);}
 }else if(sid==${SIGN}){vec2 cell=vec2(mod(vA.w,${this.signCols}.),floor(vA.w/${this.signCols}.));vec2 uvS=(cell+vec2(vU.x/vA.x,1.-vU.y/vA.y))/vec2(${this.signCols}.,${this.signRows}.);float t=textureGrad(uSign,vec2(uvS.x,1.-uvS.y),dFdx(vU)/vA.xy/vec2(${this.signCols}.,-${this.signRows}.),dFdy(vU)/vA.xy/vec2(${this.signCols}.,-${this.signRows}.)).r;
  base=mix(base,FG[clamp(int(vF.x+.5),0,11)],t);gEmis=base*(.06+uNight*.9);gRough=.4;texAmt=0.;}
 vec2 tuv=vU/uTile[lay];vec4 tx=texture(uArr,vec3(tuv,float(lay))),nt=texture(uNArr,vec3(tuv,float(lay)));
 vec3 tc=tx.rgb/max(uAvg[lay],vec3(.02));if(lay==2||lay==3){tc=vec3(mix(1.,dot(tc,vec3(.333)),.42));${'if(lay==2)base*=vec3(.70,.60,.47);'}}else if(lay==0||lay==1)tc=mix(vec3(1.),tc,.8);base*=mix(vec3(1.),clamp(mix(vec3(dot(tc,vec3(.333))),tc,${'.6'}),0.,2.2),texAmt);
 if(!glass&&texAmt>.2&&bump>.1){vec3 nn=nt.xyz*2.-1.;nn.z=max(nn.z,.2);gN=normalize(Tg*nn.x*bump+Bg*nn.y*bump+N*nn.z);}
 if(lay==2&&N.y<.5&&texAmt>.2){float jw=max(fwidth(vU.y),.006)*1.2;float rw=floor(vU.y/.52);vec2 j=vec2(fract(vU.x/1.15+mod(rw,2.)*.5)*1.15,fract(vU.y/.52)*.52);float jo=1.-smoothstep(.0,jw+.012,min(min(j.x,1.15-j.x),min(j.y,.52-j.y)));base*=1.-.22*jo*(1.-smoothstep(.02,.09,jw));base*=.95+.1*h21(vec2(rw,floor(vU.x/1.15+mod(rw,2.)*.5)));}
 ${'if(N.y>.6){float pud=uWet*smoothstep(.45,.7,fbm(vWP.xz*.35));base*=1.-.35*uWet;gRough=mix(gRough,.08,pud);}else gRough=mix(gRough,gRough*.6,uWet);'}
 
 diffuseColor.rgb=base*ao;
}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEmis;');
    };
    m.customProgramCacheKey = () => 'arch'; return m;
  }

  /** site: the photograph to fade into far off, for ground that is not near Seattle. */
  ground(t1: THREE.Texture, t2: THREE.Texture, t3: THREE.Texture, n: number, near: boolean, wild = false, site?: { glsl: string; map: THREE.Texture }) {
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
        .replace('#include <map_fragment>', `{
 vec2 uv=(vL*(uSz-2.)+1.)/uSz;vec4 a=texture2D(t1,uv),b=texture2D(t2,(vL*(uSz*.5-2.)+1.)/(uSz*.5)),p=texture2D(t3,uv);
 gx=vec4(dFdx(vWP.xz),0.,0.);gy=vec4(dFdy(vWP.xz),0.,0.);
 float g=max(0.,1.-a.r-a.g-a.b-a.a-b.r-b.g);float sum=a.r+a.g+a.b+a.a+b.r+b.g+g+1e-4;vec3 c=vec3(0.),n=vec3(0.,0.,1.);float r=0.;float mac=fbm(vWP.xz*.045),mic=vn(vWP.xz*.9);
 {vec3 ca=vec3(0.);lay(a.r/sum,0.,3.6,vec3(.62)*(.85+.3*mac),.88,ca,n,r);c+=vec3(dot(ca,vec3(.36,.4,.24)))*vec3(.98,1.,1.04);}lay(a.g/sum,1.,3.2,vec3(1.5,1.5,1.52)*(.82+.28*mac),.86,c,n,r);if(a.b>.004){vec3 cb=vec3(0.);lay(a.b/sum,2.,1.25,vec3(1.),.84,cb,n,r);float lb=dot(cb,vec3(.4,.4,.2));float fw=max(length(gx.xy),length(gy.xy))/1.25;vec3 cm=textureLod(uG,vec3(.5,.5,2.),12.).rgb*a.b/sum;lb=mix(lb,dot(cm,vec3(.4,.4,.2)),smoothstep(.012,.07,fw));cb=mix(cb,cm,smoothstep(.012,.07,fw));/* softened contrast hides the tile repeat */c+=mix(lb*vec3(1.0,.54,.41),cb*vec3(.55,.42,.38),.25)*(.82+.4*mac)*(.9+.2*mic);}lay(a.a/sum,3.,2.8,vec3(.62,.5,.4),.97,c,n,r);
 lay(b.g/sum,5.,2.6,vec3(.95),.95,c,n,r);if(b.r>.01){vec3 c2=vec3(0.);lay(b.r/sum,4.,1.3,vec3(.5,1.05,.5)*(.9+.2*step(.5,fract(vL.x*14.))),.97,c2,n,r);c+=c2;}
 if(g>.004){vec3 c2=vec3(0.);lay(g/sum,4.,3.1,mix(vec3(.42,.60,.23),vec3(.70,.74,.33),mac*.9)*(.72+.36*mic),.98,c2,n,r);c+=c2;}
 float crack=smoothstep(.02,.0,abs(vn(vWP.xz*.6+mac*3.)-.5))*a.r;c*=1.-.07*crack;
 ${near ? `float jx=min(abs(fract(vWP.x/1.5)-.5),abs(fract(vWP.z/1.5)-.5));` : ''}
 float wear=.55+.45*smoothstep(.2,.6,vn(vWP.xz*2.7));float px=length(fwidth(vWP.xz)),dc=(1.-p.g)*.6,hw=max(fwidth(dc)*.5,.008),pd=abs(dc-.19),yl=p.g<.05?0.:mix(clamp((min(pd+hw,.05)-max(pd-hw,-.05))/(2.*hw),0.,1.),p.g*.3,smoothstep(.2,.45,hw)),wl=mix(smoothstep(.3,.62,p.r),p.r,smoothstep(.1,.4,px));if(yl>.01){vec2 o=vec2(.0018,0.);float m=min(min(textureGrad(t3,uv+o.xy,dFdx(uv),dFdy(uv)).g,textureGrad(t3,uv-o.xy,dFdx(uv),dFdy(uv)).g),min(textureGrad(t3,uv+o.yx,dFdx(uv),dFdy(uv)).g,textureGrad(t3,uv-o.yx,dFdx(uv),dFdy(uv)).g));yl*=smoothstep(.02,.1,m);}/* square ends where the line was cut */c=mix(c,vec3(.78,.78,.75),wl*wear*.9);c=mix(c,vec3(.8,.55,.08),yl*wear*.92);c=mix(c,vec3(.10,.065,.2)*(.8+.4*mic),p.b*.85);
 ${wild ? 'vec3 ph=photo(vWP.xz);float dt=dot(c,vec3(.3,.5,.2))/.11,snow=smoothstep(.30,.52,dot(ph,vec3(.333)))*smoothstep(900.,1500.,vWP.y),pv=clamp((a.r+a.g+max(wl,yl))/sum,0.,1.);c=mix(mix(ph*clamp(dt,.55,1.7),ph*(.94+.12*mic),snow),c,pv);r=mix(r,.7,snow*(1.-pv));' : 'float pk=smoothstep(150.,620.,distance(vWP,cameraPosition));if(pk>.004)c=mix(c,photo(vWP.xz),pk);'}
 float ao=b.b;c*=mix(.5,1.,ao);float pud=uWet*smoothstep(.52,.68,fbm(vWP.xz*.28))*(a.r+a.g*.6+a.b*.7);c*=1.-.42*uWet*(a.r+a.g+a.b+.3*g);r=mix(mix(r,r*.55,uWet*(a.r+a.g+a.b)),.05,pud);
 n.xy*=1.-pud;n=normalize(n);vec3 N=normalize(vWN);gN=normalize(vec3(1.,0.,0.)*n.x-vec3(0.,0.,1.)*n.y+N*n.z);gRough=r;diffuseColor.rgb=c;gEm=c*vec3(1.,.74,.45)*p.a*p.a*uNight*2.6;}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);');
    };
    m.customProgramCacheKey = () => 'ground' + near + wild + !!site; return m;
  }
}
