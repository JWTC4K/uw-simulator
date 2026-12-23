/** The wall shader as it was when the Sigma Alpha Epsilon house was modelled. That house was coloured by eye against it, so it keeps it,
 *  whatever happens to the shader the rest of the city uses (materials.ts). */
import * as THREE from 'three';
import { LAYERS, SID, PLAIN, GLASS, SIGN } from './spec';

export const TILE_CLASSIC: Record<string, number> = { brick: 1.9, brickold: 2, stone: 2.6, concrete: 3.2, stucco: 3, siding: 2.4, metal: 2.2, panel: 3.2, shingle: 2.6, gravelroof: 4, carpet: .7, plaster: 3, planks: 2 };
const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}`;

export function classicArch(uni: Record<string, THREE.IUniform>, cols: number, rows: number) {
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
 }else if(sid==${SIGN}){vec2 cell=vec2(mod(vA.w,${cols}.),floor(vA.w/${cols}.));vec2 uvS=(cell+vec2(vU.x/vA.x,1.-vU.y/vA.y))/vec2(${cols}.,${rows}.);float t=textureGrad(uSign,vec2(uvS.x,1.-uvS.y),dFdx(vU)/vA.xy/vec2(${cols}.,-${rows}.),dFdy(vU)/vA.xy/vec2(${cols}.,-${rows}.)).r;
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
  m.customProgramCacheKey = () => 'archClassic'; return m;
}
