/** Mars, as much of it as anyone needs: one crater with dunes, a stepped rock and a rim of mountains, the place where the locals live, the sky over it, and the space between there and campus.
 * Heights here are the only truth about the ground: the picture and the physics are both made from them. */
import * as THREE from 'three';
import { G } from '../../core/ctx';
import { CG, grp } from '../../world/world';
import { MARS, PAD, PARTS, RACK, TANK } from '../../../server/mars.js';
import { ease } from '../kit';

const V = THREE.Vector3, cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (i: number, j: number) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
const fb = (x: number, z: number, n = 4) => { let a = .5, s = 0; for (let i = 0; i < n; i++) { s += a * vn(x, z); x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; a *= .5; } return s; };
/** Nobody walks further than this from the middle: the crater wall is too steep. */
export const RIM = 228;
/** Small craters: x, z, radius. */
const PITS: [number, number, number][] = [[-30, 118, 13], [86, 18, 10], [-128, -28, 17], [58, -138, 15], [-150, 118, 14], [150, 44, 12], [-22, -62, 8], [150, -8, 7], [-88, 128, 9], [6, -176, 16]];
/** Ground height over the crater floor's own level, measured from the middle. */
function shape(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x); let y = (fb(x * .012 + 5, z * .012 + 3) - .5) * 9 + (fb(x * .05, z * .05, 3) - .5) * 1.3;
  // long dunes with a gentle side and a steep one, away from the camp
  const w = x * .034 + z * .062 + fb(x * .015, z * .015, 3) * 5, f = w - Math.floor(w), d = f < .72 ? f / .72 : (1 - f) / .28; y += d * d * (3 - 2 * d) * 1.9 * sm(48, 95, r) * (1 - sm(180, 215, r)) * (.35 + fb(x * .02 + 40, z * .02, 2));
  for (const [px, pz, R] of PITS) { const q = Math.hypot(x - px, z - pz) / R; if (q < 2) y += q < 1 ? -R * .16 * (1 - q * q) + R * .05 : R * .05 * (2 - q) ** 2; }
  // the camp and the pad are level
  const c = 1 - sm(24, 52, r), p = 1 - sm(10, 22, Math.hypot(x - PAD.x, z - PAD.z)); y = y * (1 - Math.max(c, p)) + .1 * Math.max(c, p);
  // a rock in steps, each one a jump high in this gravity, with the ways up on different sides
  { const m = PARTS[TANK], dx = x - m.x, dz = z - m.z, q = Math.hypot(dx, dz) + (fb(x * .13, z * .13, 3) - .5) * 5, t = Math.atan2(dz, dx); let up = 0; [23, 17.5, 12.5, 7.5].forEach((R, i) => { const ramp = Math.cos(t - i * 2.1) > .8 ? 2.6 : .5; up += 1.75 * (1 - sm(R - ramp, R, q)); }); y = y * (1 - sm(0, 1, up)) + up + y * sm(0, 1, up) * .35; }
  { const m = PARTS[RACK], q = Math.hypot(x - m.x, z - m.z); y += 1.5 * Math.exp(-q * q / 60); }
  // the crater wall, slumped into terraces, and the land behind it
  const wall = sm(196, 300, r + (fb(a * 3 + 9, 2, 3) - .5) * 34), H = 46 + fb(Math.cos(a) * 3 + 4, Math.sin(a) * 3 + 7, 4) * 74, T = wall * H, st = 9, k = T / st, fl = Math.floor(k); y += (fl + sm(.25, .95, k - fl)) * st * .7 + T * .3; y += sm(205, 300, r) * (fb(x * .03, z * .03, 4) - .5) * 26;
  if (r > 300) y += -sm(300, 620, r) * H * .55 + sm(700, 2200, r) * fb(x * .0016 + 2, z * .0016 + 5, 5) * 330;
  return y;
}
const NEAR = 260, CELL = 2, N = NEAR * 2 / CELL + 1;

/** Three-sided light and dust for everything made of the planet itself. */
function soil(rock = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN2;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${rock ? '#ifdef USE_INSTANCING\nvW=(instanceMatrix*vec4(position,1.)).xyz;vN2=mat3(instanceMatrix)*normal;\n#else\nvW=position;vN2=normal;\n#endif' : 'vW=position;vN2=normal;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW,vN2;float mh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}float mf(vec2 p){return mn(p)*.55+mn(p*2.3+7.)*.3+mn(p*5.1+3.)*.15;}
float mg(vec2 p,float n){float a=mf(p*1.1),r=p.x*1.7+p.y*3.4+mf(p*.35)*6.;return mix(a*.09,(.5+.5*sin(r*2.2))*.045+a*.05,n);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 mN=normalize(vN2);float mU=smoothstep(.72,.93,mN.y);vec2 mP=${rock ? 'abs(mN.y)>.6?vW.xz:(abs(mN.x)>abs(mN.z)?vW.zy:vW.xy)' : 'mix(abs(mN.x)>abs(mN.z)?vW.zy:vW.xy,vW.xz,step(.6,mN.y))'};float mD=length(vViewPosition),mL=1.-smoothstep(18.,90.,mD),mA=mf(mP*.09),mB=mf(mP*.9),mC=mix(.5,mf(mP*7.),mL);
diffuseColor.rgb*=.72+.36*mA+.22*mB+.22*mC;{float ly=vW.y*.9+mA*3.;float st=mix(.5,mn(vec2(ly*2.2,mA*3.)),1.-mU);diffuseColor.rgb*=.78+.44*st;}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.235,.105)*(.8+.35*mB),mU*${rock ? '.75*smoothstep(.45,.7,mB+mN.y*.2)' : '.35*smoothstep(.4,.75,mA)'});
{float peb=smoothstep(.80,.84,mn(vW.xz*3.1))*mU*mL;diffuseColor.rgb*=1.-.45*peb;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{float e=.06,k=mL*${rock ? '1.6' : '1.'};float a0=mg(mP,mU),ax=mg(mP+vec2(e,0.),mU),ay=mg(mP+vec2(0.,e),mU);vec3 dT=mU>.5?vec3(a0-ax,0.,a0-ay):(abs(mN.x)>abs(mN.z)?vec3(0.,a0-ay,a0-ax):vec3(a0-ax,a0-ay,0.));normal=normalize(normal+(viewMatrix*vec4(dT/e*k,0.)).xyz);}`);
  }; m.customProgramCacheKey = () => 'mars' + rock; return m;
}
/** A boulder: a lump cut by flat planes, the way frost and wind split basalt. */
function boulder(seed: number, fine: number) {
  let s = seed; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position, v = new V(), cut: [THREE.Vector3, number][] = Array.from({ length: 15 }, () => { const a = rnd() * 6.283, u = rnd() * 1.7 - .7, r = Math.sqrt(Math.max(0, 1 - u * u)); return [new V(Math.cos(a) * r, u, Math.sin(a) * r).normalize(), .5 + rnd() * .36]; }), sx = .8 + rnd() * .5, sy = .55 + rnd() * .45;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(.95 + (fb(v.x * 1.7 + 9 + seed, v.y * 1.7 + v.z * 1.3 + 5, 3) - .5) * .35); for (const [n, d] of cut) { const q = v.dot(n); if (q > d) v.addScaledVector(n, (d - q) * .93); } v.multiplyScalar(1 + (fb(v.x * 7 + 3, v.z * 7 + v.y * 5, 2) - .5) * .05); p.setXYZ(i, v.x * sx, v.y * sy, v.z); }
  g.computeVertexNormals(); const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = .85 + .3 * vn(p.getX(i) * 3 + 9, p.getZ(i) * 3 + 9); c.set([.27 * k, .135 * k, .085 * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const DOME = 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';

export class Planet {
  root = new THREE.Group(); on = false; private built = false; private H = new Float32Array(N * N); private cols: import('@dimforge/rapier3d-compat').Collider[] = []; private big: { x: number; y: number; z: number; s: number; r: number; g: THREE.BufferGeometry }[] = []; /** Lamps and windows of the camp. */ glow: THREE.MeshStandardMaterial[] = [];
  /** The sky of space and of Mars in one. k: how much of it hides the sky of Earth. air: 0 space, 1 standing on Mars. */
  dome: THREE.Mesh; u = { k: { value: 0 }, air: { value: 0 }, earth: { value: new V(0, -1, 0) }, eA: { value: .02 }, mars: { value: new V(0, 1, 0) }, mA: { value: .02 }, moon: { value: new V(.6, .5, .4).normalize() }, oA: { value: .03 }, sun: { value: G.world.sky.dir }, t: { value: 0 }, turn: { value: 0 } };
  constructor() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: this.u, vertexShader: DOME, fragmentShader: `varying vec3 d;uniform float k,air,eA,mA,oA,t,turn;uniform vec3 earth,mars,moon,sun;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
/* how far along v a ball of angular radius a around c is hit, and the normal there; x<0: missed */
bool ball(vec3 v,vec3 c,float a,out vec3 N){float R=sin(min(a,1.5)),b=dot(v,c),q=b*b-1.+R*R;N=vec3(0.);if(q<0.||b<0.)return false;N=normalize(v*(b-sqrt(q))-c);return true;}
vec3 stars(vec3 v){vec3 c=vec3(0.);for(int i=0;i<3;i++){float s=90.+float(i)*110.;vec3 p=v*s,g=floor(p);float r=h(g+float(i)*31.);if(r>.982){vec3 o=vec3(h(g+1.3),h(g+2.7),h(g+5.1))*.6+.2;float m=length(fract(p)-o);c+=smoothstep(.16,.0,m)*mix(vec3(.7,.8,1.),vec3(1.,.82,.6),h(g+9.))*(r-.982)*70.*(.8+.2*sin(t*2.+r*900.));}}
 float b=exp(-pow(dot(v,normalize(vec3(.35,.5,-.79)))*3.1,2.));float w=fb(v*3.+4.);c+=b*(vec3(.10,.09,.15)*pow(w,2.)*1.6+vec3(.16,.10,.07)*pow(fb(v*6.+9.),3.)*1.4)*(1.-.75*smoothstep(.5,.62,fb(v*5.+20.))*b);return c;}
void main(){vec3 v=normalize(d);vec3 c=stars(v);float s=max(dot(v,sun),0.);vec3 N;
 c+=vec3(1.,.95,.86)*(smoothstep(.99955,.9998,s)*24.+pow(s,1400.)*1.4+pow(s,60.)*.05*(1.-air));
 if(ball(v,moon,oA,N)){float l=max(dot(N,sun),0.);float m=fb(N*4.+2.);c=vec3(.34,.33,.31)*(.45+.8*m)*l+.004;}
 if(ball(v,mars,mA,N)){float l=smoothstep(-.05,1.,dot(N,sun))*1.25;vec3 q=vec3(N.x,N.z*.92+N.y*.39,N.y*.92-N.z*.39);float m=fb(q*2.6+7.),r=fb(q*9.+m*2.)*.6+fb(q*34.)*.4;vec3 cq=floor(q*7.),cf=fract(q*7.)-.5;float cr=length(cf-vec3(h(cq),h(cq+3.),h(cq+7.))*.4+.2)/(.12+.22*h(cq+11.));vec3 g=mix(vec3(.62,.27,.12),vec3(.24,.10,.06),smoothstep(.42,.62,m));g*=.62+.76*r;g*=1.-.22*smoothstep(1.,.8,cr)+.28*smoothstep(.25,.0,abs(cr-1.));g=mix(g,vec3(.86,.82,.80),smoothstep(.86,.90,abs(q.y+.1*r)));g*=1.-.55*smoothstep(.035,.0,abs(q.y*.6+q.x*.25+.06*sin(q.x*9.)))*smoothstep(-.2,.3,q.z);c=g*l+vec3(.85,.45,.25)*pow(1.-max(dot(N,-v),0.),3.)*l*.6;}
 else{float e=acos(clamp(dot(v,mars),-1.,1.))-mA;if(e>0.)c+=vec3(.8,.42,.22)*exp(-e/(.02+mA*.05))*.22*smoothstep(.02,.3,mA);}
 if(ball(v,earth,eA,N)){float l=max(dot(N,sun)*1.05+.06,0.);float ct=cos(turn),st=sin(turn);vec3 e0=vec3(N.x,N.z*.88+N.y*.47,N.y*.88-N.z*.47),q=vec3(e0.x*ct-e0.z*st,e0.y,e0.x*st+e0.z*ct);float a=fb(q*1.9+vec3(3.,1.,5.)),f=fb(q*7.+2.);float land=smoothstep(.50,.53,a+f*.10-.04);vec3 g=mix(vec3(.012,.05,.16),vec3(.03,.13,.24),smoothstep(.42,.52,a));g=mix(g,mix(vec3(.10,.17,.05),vec3(.36,.27,.14),smoothstep(.45,.62,f)),land);g=mix(g,vec3(.86,.9,.93),smoothstep(.80,.86,abs(q.y)+f*.08));
  float w=fb(q*3.3+vec3(turn*.4,0.,2.)+fb(q*5.)*1.1),cl=smoothstep(.52,.72,w);g=mix(g,vec3(.92),cl);vec3 R=reflect(-sun,N);c=g*l*1.15+vec3(1.,.9,.7)*pow(max(dot(R,-v),0.),50.)*(1.-land)*(1.-cl)*.6;c+=vec3(.20,.45,1.)*pow(1.-max(dot(N,-v),0.),2.6)*(l+.08)*1.3;}
 else{float e=acos(clamp(dot(v,earth),-1.,1.))-eA;if(e>0.){vec3 q=normalize(v-earth*dot(v,earth));c+=vec3(.22,.5,1.)*exp(-e/(.008+eA*.045))*.75*smoothstep(-.5,.4,dot(q,sun)+dot(earth,sun)*.5+.3);}}
 if(air>0.){float y=max(v.y,0.),nz=fb(vec3(v.xz/(y+.25)*1.4,t*.01));vec3 lo=vec3(.74,.47,.29),hi=vec3(.30,.155,.095),m=mix(lo,hi,pow(y,.55));m+=vec3(.12,.07,.04)*(nz-.45)*(1.-y);m=mix(m,vec3(.52,.62,.78),pow(s,9.)*.62);m+=vec3(1.,.97,.95)*(smoothstep(.9994,.9998,s)*18.+pow(s,500.)*1.1);if(v.y<0.)m=lo*.8;
  vec3 star=stars(v)*smoothstep(.35,.95,v.y)*.35;m+=star;vec3 N2;if(ball(v,normalize(vec3(-.5,.62,-.35)),.02,N2))m+=vec3(.42,.36,.3)*max(dot(N2,sun),.05)*(.6+.6*fb(N2*5.));if(ball(v,normalize(vec3(.1,.8,-.62)),.008,N2))m+=vec3(.45,.4,.34)*max(dot(N2,sun),.05);
  /* home, a blue point over the camp */ float hm=max(dot(v,normalize(vec3(-.55,.42,.62))),0.);m+=vec3(.45,.7,1.)*(smoothstep(.99997,.99999,hm)*5.+pow(hm,9000.)*.7);c=mix(c,m,air);}
 gl_FragColor=vec4(c,k);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); this.dome.frustumCulled = false; this.dome.renderOrder = 12; this.dome.visible = false; G.world.far.scene.add(this.dome); this.root.visible = false; this.root.position.set(MARS.x, MARS.y, MARS.z);
  }
  /** Height of the ground at a point of the game's frame, or nothing when that is not on Mars. */
  at = (x: number, z: number): number | undefined => { x -= MARS.x; z -= MARS.z; const r = Math.max(Math.abs(x), Math.abs(z)); if (r > 3000) return undefined; if (!this.built || r > NEAR - 3) return MARS.y + shape(x, z); const u = (x + NEAR) / CELL, v = (z + NEAR) / CELL, i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * N + i, H = this.H; /* the same two triangles as the picture and the physics */ return MARS.y + (a + b < 1 ? H[o] + (H[o + 1] - H[o]) * a + (H[o + N] - H[o]) * b : H[o + N + 1] + (H[o + N] - H[o + N + 1]) * (1 - a) + (H[o + 1] - H[o + N + 1]) * (1 - b)); };
  ground(x: number, z: number) { return this.at(MARS.x + x, MARS.z + z)!; }
  /** What stands on it, made by whoever lives there. */ more: () => void = () => undefined;
  /** Makes the place. It takes a moment, so it is done while the storm is still building up. */
  build() {
    if (this.built) return; const H = this.H; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = shape(i * CELL - NEAR, j * CELL - NEAR); this.built = true; const mat = soil(), col = new THREE.Color();
    const tint = (x: number, z: number, up: number) => { const r = Math.hypot(x, z), a = fb(x * .02 + 3, z * .02 + 8, 3), b = sm(.5, .62, fb(x * .011 + 20, z * .011 + 4, 3)); col.setRGB(.46 + a * .16, .20 + a * .09, .095 + a * .04); col.lerp(new THREE.Color(.17, .095, .07), b * .55); col.lerp(new THREE.Color(.24, .115, .07), 1 - sm(.62, .9, up)); if (r < 40) col.lerp(new THREE.Color(.40, .19, .10), (1 - sm(18, 40, r)) * .5); return col; };
    // near ground in tiles, so what is behind the camera is not drawn
    const Q = 52; for (let tj = 0; tj + 1 < N; tj += Q) for (let ti = 0; ti + 1 < N; ti += Q) {
      const w = Math.min(Q, N - 1 - ti), h = Math.min(Q, N - 1 - tj), p: number[] = [], n: number[] = [], c: number[] = [], ix: number[] = []; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const a = ti + i, b = tj + j, at = (q: number, s: number) => H[cl(s, 0, N - 1) * N + cl(q, 0, N - 1)], nx = at(a - 1, b) - at(a + 1, b), nz = at(a, b - 1) - at(a, b + 1), l = Math.hypot(nx, 2 * CELL, nz), x = a * CELL - NEAR, z = b * CELL - NEAR; p.push(x, H[b * N + a], z); n.push(nx / l, 2 * CELL / l, nz / l); const k = tint(x, z, 2 * CELL / l); c.push(k.r, k.g, k.b); }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * (w + 1) + i; ix.push(o, o + w + 1, o + 1, o + 1, o + w + 1, o + w + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.root.add(m);
    }
    { // the crater wall and the hills behind it, coarser with distance; it starts under the edge of the near tiles
      const R = [236, 246, 257, 268, 280, 293, 307, 324, 345, 372, 408, 455, 520, 610, 730, 890, 1100, 1370, 1700, 2100, 2550], A = 220, p: number[] = [], n: number[] = [], c: number[] = [], ix: number[] = [], e = 5; for (const r of R) for (let a = 0; a < A; a++) { const x = Math.cos(a / A * 6.28319) * r, z = Math.sin(a / A * 6.28319) * r, inn = Math.max(Math.abs(x), Math.abs(z)) < NEAR - 6, y = shape(x, z) - (inn ? 5 : 0), nx = shape(x - e, z) - shape(x + e, z), nz = shape(x, z - e) - shape(x, z + e), l = Math.hypot(nx, 2 * e, nz); p.push(x, y, z); n.push(nx / l, 2 * e / l, nz / l); const k = tint(x, z, 2 * e / l); c.push(k.r, k.g, k.b); }
      for (let i = 0; i + 1 < R.length; i++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, o = i * A, q = o + A; ix.push(o + a, o + b, q + a, q + a, o + b, q + b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); this.root.add(m);
    }
    this.rocks(); this.more(); G.scene.add(this.root);
  }
  private rocks() {
    let s = 77; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296, mat = soil(true), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), lists: [number, number, number, number][][] = Array.from({ length: 10 }, () => []);
    const free = (x: number, z: number, r: number) => Math.hypot(x, z) > 30 + r * 3 && Math.hypot(x - PAD.x, z - PAD.z) > 17 + r && Math.hypot(x - 6, z - 44) > 12 + r && PARTS.every((p, i) => { const d = Math.hypot((x - p.x) / (i === 0 ? 1.7 : 1), z - p.z); return i === 0 ? d < 14 || d > 34 + r : i === 4 ? d > 36 + r : d > (i === 2 ? 26 : 7) + r; });
    for (let i = 0; i < 620; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 235, x = Math.cos(a) * r, z = Math.sin(a) * r, k = i < 46 ? 1.3 + rnd() * rnd() * 3.4 : .1 + rnd() ** 3 * .95; if (!free(x, z, k)) continue; lists[i % 5 + (k > .8 ? 0 : 5)].push([x, z, k, rnd() * 6.283]); }
    lists.forEach((L, i) => { if (!L.length) return; const g = boulder(11 + i % 5 * 97, i < 5 ? 5 : 2), I = new THREE.InstancedMesh(g, mat, L.length); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; L.forEach(([x, z, k, r], j) => { const y = this.ground(x, z) - MARS.y + k * .16; M.compose(new V(x, y, z), q.setFromEuler(e.set((r % 1 - .5) * .5, r, (r * 7 % 1 - .5) * .5)), new V(k, k, k)); I.setMatrixAt(j, M); if (k > .8) this.big.push({ x, y, z, s: k, r, g }); }); this.root.add(I); });
  }
  /** Things placed by the camp that people should bump into: [x, z, radius, half height] in the crater's own frame. */
  posts: [number, number, number, number][] = [];
  /** Puts the player's world here: the ground is this one, campus is not drawn, and everything weighs a third. */
  enter() {
    if (this.on) return; this.build(); this.on = true; this.root.visible = true; const w = G.world, R = G.R; w.T.zone = this.at; w.peak = true; w.sky.water.visible = false; G.phys.gravity = { x: 0, y: -3.71, z: 0 }; G.player.heft = .38;
    const v = new Float32Array(N * N * 3), ix = new Uint32Array((N - 1) * (N - 1) * 6); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) v.set([MARS.x + i * CELL - NEAR, MARS.y + this.H[j * N + i], MARS.z + j * CELL - NEAR], (j * N + i) * 3); let o = 0; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; ix.set([a, a + N, a + 1, a + 1, a + N, a + N + 1], o); o += 6; }
    this.cols.push(G.phys.createCollider(R.ColliderDesc.trimesh(v, ix).setCollisionGroups(grp(CG.TERRAIN, 0xffff)).setFriction(.9)));
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V(); for (const b of this.big) { const P = b.g.attributes.position, a: number[] = []; M.compose(new V(b.x, b.y, b.z), q.setFromEuler(e.set((b.r % 1 - .5) * .5, b.r, (b.r * 7 % 1 - .5) * .5)), new V(b.s, b.s, b.s)); for (let i = 0; i < P.count; i += 7) { p.fromBufferAttribute(P, i).applyMatrix4(M); a.push(MARS.x + p.x, MARS.y + p.y, MARS.z + p.z); } const d = R.ColliderDesc.convexHull(new Float32Array(a)); if (d) this.cols.push(G.phys.createCollider(d.setCollisionGroups(grp(CG.BUILD, 0xffff)).setFriction(.8))); }
    for (const [x, z, r, h] of this.posts) this.cols.push(G.phys.createCollider(R.ColliderDesc.cylinder(h, r).setTranslation(MARS.x + x, this.ground(x, z) + h, MARS.z + z).setCollisionGroups(grp(CG.BUILD, 0xffff))));
  }
  leave() { if (!this.on) return; this.on = false; this.root.visible = false; const w = G.world; w.T.zone = null; w.peak = false; w.sky.water.visible = true; G.phys.gravity = { x: 0, y: -9.81, z: 0 }; G.player.heft = 1; for (const c of this.cols) G.phys.removeCollider(c, false); this.cols = []; }
  /** Shows space (or the Martian sky) by share k, and puts Earth's far scenery away once nothing of it can be seen. */
  show(k: number, air: number) { const u = this.u; u.k.value = k; u.air.value = air; u.t.value = G.t; this.dome.visible = k > .002; G.world.far.lone(k > .995 ? [this.dome] : null); }
  private sky0?: THREE.Color; private gr0?: THREE.Color;
  /** Light and haze, after the sky of Earth has had its say. */
  light(k: number, air: number) {
    const w = G.world.sky; if (k < .01) { if (this.sky0) { w.hemi.color.copy(this.sky0); w.hemi.groundColor.copy(this.gr0!); } return; } const f = G.scene.fog as THREE.FogExp2, s = w.sun, e = ease(k); s.color.lerp(new THREE.Color(1, .97 - air * .13, .93 - air * .25), e); s.intensity += (4.6 - air * .5 - s.intensity) * e; s.visible = true; w.hemi.intensity += (.62 + air * .03 - w.hemi.intensity) * e; this.sky0 ??= w.hemi.color.clone(); this.gr0 ??= w.hemi.groundColor.clone(); w.hemi.color.copy(this.sky0).lerp(new THREE.Color(.45 + .5 * air, .55 + .11 * air, .85 - .39 * air), e); w.hemi.groundColor.copy(this.gr0).lerp(new THREE.Color(.36 + .06 * air, .3 - .1 * air, .34 - .24 * air), e); G.scene.environmentIntensity *= 1 - e * (.72 - air * .2);
    f.color.lerp(new THREE.Color(.60 * air, .37 * air, .225 * air), e); f.density += (.0011 * air - f.density) * e;
  }
}
export { shape };
