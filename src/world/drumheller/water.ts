/** The moving water of Drumheller Fountain: the pond with its reflections and foam, the centre column, twelve arcs, twelve low fans, and spray. */
import * as THREE from 'three';
import { U } from '../materials';
import { IN, POND, WATER } from './plan';
const G = 9.81, N = 12;
/** Height of the centre column, radius of the pipe ring, and where the arcs and the fans come down. */
export const H = 19, RING = 6.6;
const ARC = { r: RING, up: 10.4, out: 1.85 }, FAN = { r: RING - .5, up: 6.1, out: 5.2 }, land = (a: { r: number; up: number; out: number }) => a.r + a.out * 2 * a.up / G;
const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';
/** Spray is lit by the sun, by the sky, and at night by the lamps under the water. h is metres over the water. */
const LIT = 'uniform vec3 sunC,skyC;uniform float night;vec3 lit(float h,float k){return skyC*(.75+.25*k)+sunC*(.35+.65*k)+vec3(1.,.92,.78)*night*1.5*exp(-h*.105);}';
/** A slow breeze that leans every jet the same way. */
const WIND = 'vec2 wind(){return vec2(.05+.045*sin(t*.31)+.02*sin(t*1.3),.02*sin(t*.23+1.)+.015*sin(t*.9));}';
export interface Light { sunC: { value: THREE.Color }; skyC: { value: THREE.Color }; sun: { value: THREE.Vector3 }; night: { value: number }; t: { value: number }; bow: { value: number } }

function pond(L: Light, cube: THREE.Texture) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...L, env: { value: cube }, has: { value: 0 }, rain: { value: 0 } },
    vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 w;uniform float t,has,rain;uniform vec3 sun;uniform samplerCube env;${NOISE}${LIT}
const vec2 O=vec2(${POND.x.toFixed(2)},${POND.z.toFixed(2)});
/* waves: a light chop, and rings that run outward from where the jets come down */
float wav(vec2 p,float r,float fd){float a=n1(p*.8+vec2(t*.35,t*.2))*.5+n1(p*2.1-vec2(t*.5,-t*.3))*.26*fd+n1(p*5.3+t*.8)*.1*fd*fd;float k=smoothstep(29.,9.,r);return a*.12+k*(sin(r*3.1-t*5.2+n1(p*.7)*4.)*.017+sin(r*6.3-t*8.1+n1(p*1.3+9.)*5.)*.007*fd);}
float drops(vec2 p){vec2 c=floor(p*2.6),f=fract(p*2.6)-.5;float a=h1(c),k=fract(t*1.3+a*7.),d=length(f+(vec2(h1(c+3.),h1(c+5.))-.5)*.4);return smoothstep(.05,.0,abs(d-k*.42))*(1.-k)*step(.45,a);}
void main(){vec2 p=w.xz-O;float r=length(p),D=distance(cameraPosition,w),fd=1./(1.+D*.03);vec2 e=vec2(.07,0.);float a0=wav(p,r,fd);
 vec3 No=normalize(vec3((a0-wav(p+e,length(p+e),fd))/e.x,1.,(a0-wav(p+e.yx,length(p+e.yx),fd))/e.x)*vec3(.55,1.,.55));if(rain>.02)No=normalize(No+vec3(1.,0.,1.)*drops(p)*rain*.35);
 vec3 V=normalize(cameraPosition-w);float f=.025+.975*pow(1.-max(dot(No,V),0.),5.);f=mix(f,1.,.05);vec3 R=reflect(-V,No);R.y=abs(R.y)+.004;R=normalize(R);
 /* the picture of the surroundings was taken from the middle, so rays are bent to meet a wall 78 m out */
 vec3 q=vec3(p.x,.0,p.y);float A=dot(R.xz,R.xz)+1e-5,B=dot(q.xz,R.xz),C=dot(q.xz,q.xz)-6084.;float s=(-B+sqrt(max(B*B-A*C,0.)))/A;vec3 X=q+R*min(s,400.)-vec3(0.,1.2,0.);vec3 sky=skyC*(1.1+.5*R.y);vec3 rf=mix(sky,textureCube(env,vec3(-X.x,X.yz)).rgb,has);
 /* the column stands in its own reflection */
 {float k=max(0.,-B/A);vec2 c=q.xz+R.xz*k;float y=R.y*k,hw=1.15-.035*y,al=smoothstep(hw,hw*.25,length(c))*smoothstep(${H.toFixed(1)},${(H - 5).toFixed(1)},y)*step(.01,k);al*=.45+.55*n1(vec2(length(c)*5.,y*.8+t*7.));rf=mix(rf,lit(y,.6),al*.8);}
 /* clear green water over a pale floor */
 float day=1.-night;vec3 deep=mix(vec3(.004,.007,.008),vec3(.012,.062,.052),day)*(.55+dot(skyC,vec3(.45)));deep+=sunC*vec3(.004,.021,.017)*(.6+n1(p*1.6+t*.4));
 float rg=abs(r-${(RING).toFixed(1)});deep+=vec3(.95,.93,.72)*night*(.5*exp(-rg*rg*.35)+.75*exp(-r*r*.12)+.05*exp(-r*.09));
 vec3 c=mix(deep,rf,f);c+=sunC*pow(max(dot(R,sun),0.),420.)*7.*day;
 /* foam: boiling under the column, twelve patches under the arcs, twelve softer ones under the fans */
 float g=n1(p*3.1+vec2(t*1.7,-t*1.1))*.6+n1(p*8.3-t*2.6)*.4,fo=smoothstep(3.1,.5,r)*1.25;float an=atan(p.y,p.x)/6.2831853*${N}.;
 {float k=floor(an+.5)/${N}.*6.2831853;vec2 c0=vec2(cos(k),sin(k)),d=p-c0*${land(ARC).toFixed(2)};float u=dot(d,c0),v=dot(d,vec2(-c0.y,c0.x));fo=max(fo,smoothstep(1.25,.1,length(vec2(u*.62,v)))*1.1);}
 {float k=(floor(an)+.5)/${N}.*6.2831853;vec2 c0=vec2(cos(k),sin(k)),d=p-c0*${land(FAN).toFixed(2)};float u=dot(d,c0),v=dot(d,vec2(-c0.y,c0.x));fo=max(fo,smoothstep(1.9,.2,length(vec2(u*.55,v)))*.8);}
 fo=smoothstep(.34,.95,fo*(.35+g*1.05));float ed=smoothstep(${(IN - .35).toFixed(2)},${IN.toFixed(2)},r)*.25*n1(p*4.+t*.5);c=mix(c,lit(.3,.5)*.82,clamp(fo*.88+ed,0.,.92));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const o = new THREE.Mesh(new THREE.CircleGeometry(IN + .06, 96).rotateX(-Math.PI / 2), m); o.position.set(POND.x, WATER, POND.z); return o;
}

/** One strip that follows each jet from the nozzle to the water and always turns its flat side to the viewer. */
function arcs(L: Light) {
  const S = 26, g = new THREE.InstancedBufferGeometry(), p: number[] = [], ix: number[] = []; for (let i = 0; i <= S; i++) { p.push(i / S, -1, 0, i / S, 1, 0); if (i < S) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const o: number[] = [], v: number[] = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const J = k ? FAN : ARC, a = (i + (k ? .5 : 0)) / N * 6.2831853, c = Math.cos(a), s = Math.sin(a); o.push(c * J.r, .12, s * J.r, k); v.push(c * J.out, J.up * (1 + (i % 3 - 1) * .018), s * J.out, i * 1.7 + k * 5); }
  g.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(o), 4)); g.setAttribute('v', new THREE.InstancedBufferAttribute(new Float32Array(v), 4)); g.instanceCount = N * 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 24);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...L },
    vertexShader: `attribute vec4 o,v;uniform float t;varying vec4 q;varying float hy;varying float K;${WIND}
void main(){float u=1.+.035*sin(t*1.9+v.w)+.02*sin(t*5.3+v.w*3.);vec3 V=v.xyz*u;float T=2.*V.y/${G}*1.012,k=position.x*T;vec3 c=o.xyz+V*k;c.y-=${(G / 2).toFixed(3)}*k*k;vec2 W=wind()*k*k;c.xz+=W;vec3 d=V;d.y-=${G}*k;d.xz+=wind()*2.*k;
 vec4 e=modelViewMatrix*vec4(c,1.);vec3 D=normalize(mat3(modelViewMatrix)*d),Y=normalize(cross(D,normalize(-e.xyz)));float w=mix(.07+.30*pow(position.x,.8),.10+.85*position.x,o.w);e.xyz+=Y*position.y*w;q=vec4(position.x,position.y,length(V)*k,v.w);hy=c.y;K=o.w;gl_Position=projectionMatrix*e;}`,
    fragmentShader: `varying vec4 q;varying float hy;varying float K;uniform float t;${NOISE}${LIT}
void main(){float x=abs(q.y),s=q.x;vec2 p=vec2(q.y*mix(3.,7.,s)+q.w*9.,q.z*1.15-t*9.5);float a=n1(p)*.55+n1(p*vec2(2.3,2.1)+7.)*.45,g=n1(vec2(q.y*13.+q.w*5.,q.z*4.6-t*36.));float core=smoothstep(1.,.15,x);
 float solid=smoothstep(.55,.0,s);float al=core*mix(smoothstep(.36+.16*x,.78,a*.7+g*.42),1.,solid*.75);al*=mix(1.,.40+.18*(1.-s),K)*smoothstep(1.,.94,s)*smoothstep(0.,.01,s);if(al<.012)discard;
 gl_FragColor=vec4(lit(hy,.45+.55*a)*(.82+.3*g),al*.92);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  return new THREE.Mesh(g, m);
}

/** The centre column: water driven up through the middle, breaking at the top and falling back round itself. */
function column(L: Light) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 20).translate(0, .5, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), 30);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...L },
    vertexShader: `uniform float t;varying vec2 q;${WIND}void main(){vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 f=normalize(cameraPosition.xz-c.xz);vec3 r=vec3(f.y,0.,-f.x);float y=position.y*${(H + 1.6).toFixed(1)};q=vec2(position.x*7.,y);vec3 w=c+r*q.x+vec3(0.,y,0.);w.xz+=wind()*y*y*.055;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec2 q;uniform float t;${NOISE}${LIT}
void main(){float y=q.y,top=${H.toFixed(1)}+.7*sin(t*1.1)+.45*sin(t*2.7+1.),k=clamp(y/top,0.,1.),x=q.x+.10*sin(y*.7-t*5.)*k;
 /* the falling skirt: narrow at the top, frayed at the edges */
 float ed=n1(vec2(x*1.3+3.,y*.55+t*5.2))*.8+n1(vec2(x*3.1,y*1.3+t*8.))*.45-.6,wide=mix(1.28,.78,k)*sqrt(max(1.-pow(k,9.),0.))+ed*(.30+.28*k),ax=abs(x);
 float fall=smoothstep(wide,wide*.25,ax)*(.32+.68*smoothstep(.28,.72,n1(vec2(x*5.5,y*.62+t*6.4))*.6+n1(vec2(x*12.,y*1.7+t*11.))*.45));
 float cw=.13+.34*k,core=smoothstep(cw*1.6,cw*.3,ax)*(.72+.28*n1(vec2(x*7.,y*.9-t*15.)))*smoothstep(1.,.86,k);
 float crown=smoothstep(.80,.97,k)*smoothstep(wide*1.05,wide*.3,ax)*smoothstep(.25,.6,n1(vec2(x*3.6,y*1.6-t*3.)));
 float mist=exp(-ax*ax*.42)*exp(-y*.42)*.42+exp(-ax*ax*.9)*.10*(1.-k);float al=max(max(fall*.80,core),crown*.8);al=1.-(1.-al)*(1.-mist);al*=smoothstep(top+.5,top-1.1,y)*smoothstep(3.4,2.6,ax);if(al<.01)discard;
 float sh=.42+.58*smoothstep(-wide,wide,x*.6)+.25*core;gl_FragColor=vec4(lit(y,sh)*(.86+.18*n1(vec2(x*9.,y*2.2+t*9.))),min(al,.97));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

/** Loose drops thrown off the column and the arcs. */
function drops(L: Light) {
  const n = 3400, p = new Float32Array(n * 3), v = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = i < 1700, a = Math.random() * 6.2832, j = i % N / N * 6.2831853; if (c) { const s = .25 + Math.random() ** 2 * 1.15; v.set([Math.cos(a) * s, Math.sqrt(2 * G * H) * (.86 + Math.random() * .16), Math.sin(a) * s, Math.random()], i * 4); } else { p.set([Math.cos(j) * ARC.r, .1, Math.sin(j) * ARC.r], i * 3); const e = .82 + Math.random() * .4, z = (Math.random() - .5) * .75; v.set([Math.cos(j) * ARC.out * e - Math.sin(j) * z, ARC.up * (.86 + Math.random() * .17), Math.sin(j) * ARC.out * e + Math.cos(j) * z, Math.random()], i * 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('v', new THREE.BufferAttribute(v, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 9, 0), 24);
  return new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...L, px: { value: 700 } },
    vertexShader: `attribute vec4 v;uniform float t,px;varying float a,hy;${WIND}void main(){float T=2.*v.y/${G},s=t/T+v.w,k=fract(s)*T;vec3 p=position+vec3(v.x*k,v.y*k-${(G / 2).toFixed(3)}*k*k,v.z*k);p.xz+=wind()*k*k;hy=p.y;vec4 q=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;float z=px*(.022+.03*fract(v.w*31.))/-q.z;gl_PointSize=clamp(z,1.5,14.);a=.75*min(1.,z/1.5)*smoothstep(.12,.45,k/T)*step(0.,p.y);}`,
    fragmentShader: `varying float a,hy;${LIT}void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(lit(hy,.9)*1.15,a*smoothstep(.5,.2,d));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }));
}

/** Drifting spray, with a rainbow in it whenever the sun stands behind the viewer. */
function haze(L: Light) {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...L },
    vertexShader: 'varying vec2 q;varying vec3 w;void main(){vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 f=normalize(cameraPosition.xz-c.xz);q=vec2(position.x*32.,position.y*13.);w=c+vec3(f.y,0.,-f.x)*q.x+vec3(0.,q.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec2 q;varying vec3 w;uniform float t,bow;uniform vec3 sun;${NOISE}${LIT}
void main(){float d=n1(q*.32+vec2(-t*.35,t*.12))*.6+n1(q*.8+vec2(-t*.6,t*.2))*.4,m=smoothstep(16.,3.,abs(q.x))*smoothstep(13.,1.,q.y)*smoothstep(0.,.5,q.y);float al=m*smoothstep(.35,.9,d)*.17;
 float an=degrees(acos(clamp(dot(normalize(w-cameraPosition),-sun),-1.,1.))),k=(an-39.8)/3.2;vec3 rb=clamp(vec3(1.4-abs(k-.86)*4.2,1.25-abs(k-.52)*4.2,1.3-abs(k-.16)*4.4),0.,1.)*step(0.,k)*step(k,1.1);float b=bow*m*(.35+.65*d);
 vec3 c=lit(q.y,.6);gl_FragColor=vec4(mix(c,rb*sunC*1.3+c*.35,clamp(b*max(rb.r,max(rb.g,rb.b))*1.6,0.,1.)),al+b*max(rb.r,max(rb.g,rb.b))*.30);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

export class Water {
  group = new THREE.Group(); private L: Light = { sunC: { value: new THREE.Color() }, skyC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, night: U.uNight, t: U.uTime, bow: { value: 0 } };
  private rt = new THREE.WebGLCubeRenderTarget(320, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); private cube = new THREE.CubeCamera(.5, 320, this.rt); private pond = pond(this.L, this.rt.texture); private jets = new THREE.Group(); private face = -1; private wait = 0; private key = ''; private seen = 0;
  constructor() { this.jets.position.set(POND.x, WATER, POND.z); const a = arcs(this.L), c = column(this.L), d = drops(this.L), h = haze(this.L); c.renderOrder = 21; a.renderOrder = 22; d.renderOrder = 23; h.renderOrder = 24; this.jets.add(c, a, d, h); this.group.add(this.pond, this.jets); }
  /** Lights the water like everything round it. d is the distance of the viewer. */
  update(sky: { sun: THREE.DirectionalLight; dir: THREE.Vector3; night: number; cur: { cloud: number; rain: number } }, scene: THREE.Scene, d: number) {
    const L = this.L, s = sky.sun, day = 1 - sky.night, f = (scene.fog as THREE.FogExp2).color; L.sun.value.copy(sky.dir); L.sunC.value.copy(s.color).multiplyScalar(s.visible ? s.intensity * .13 : 0); L.skyC.value.copy(f).multiplyScalar(.55 + .25 * day); L.bow.value = Math.max(0, 1 - sky.cur.cloud * 1.3) * day * (sky.dir.y > .05 && sky.dir.y < .72 ? 1 : 0); (this.pond.material as THREE.ShaderMaterial).uniforms.rain.value = sky.cur.rain; this.jets.visible = d < 620;
  }
  /** Takes the picture that the pond reflects, one side at a time, when somebody is near and the light has changed. */
  mirror(r: THREE.WebGLRenderer, scene: THREE.Scene, back: THREE.Scene, d: number, hour: number, cloud: number, ready: boolean, hide: THREE.Object3D[]) {
    if (d > 130 || !ready) return; const k = Math.round(hour * 2) + '_' + Math.round(cloud * 4); if (this.face < 0) { if (k === this.key && this.seen > 0) return; this.key = k; this.face = 0; this.wait = 0; } if (this.wait-- > 0) return; this.wait = this.seen ? 24 : 5;
    const c = this.cube, cams = c.children as THREE.PerspectiveCamera[]; if (c.coordinateSystem !== r.coordinateSystem) { c.coordinateSystem = r.coordinateSystem; c.updateCoordinateSystem(); } c.position.set(POND.x, WATER + 1.2, POND.z); c.updateMatrixWorld(true);
    const was = r.getRenderTarget(), ac = r.autoClear, sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, vis = [this.group, ...hide].map(o => [o, o.visible] as const), i = this.face; for (const [o] of vis) o.visible = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; this.rt.texture.generateMipmaps = i === 5;
    const hk = scene.children.filter(o => o.renderOrder === 1e9 || o.renderOrder === -1e9); for (const o of hk) o.visible = false;
    try { r.autoClear = false; r.setRenderTarget(this.rt, i); r.clear(); r.render(back, cams[i]); r.clearDepth(); r.render(scene, cams[i]); } finally { for (const o of hk) o.visible = true; for (const [o, v] of vis) o.visible = v; r.setRenderTarget(was); r.autoClear = ac; r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need; }
    if (++this.face > 5) { this.face = -1; this.seen++; (this.pond.material as THREE.ShaderMaterial).uniforms.has.value = 1; }
  }
}
