/** Life in the air: cherry petals and leaves that drift off the trees near the player, and flocks of birds circling over campus.
 * Every particle and bird moves in its vertex shader from the shared clock, so the CPU only picks which trees shed. */
import * as THREE from 'three';
import { U } from './materials';
import type { Trees } from './trees';

/** How many trees around the player shed at once. Must match the uniform array size in the shader. */
const SRC = 40;

/** Petals or leaves falling from the nearest trees of some kinds. */
class Fall {
  mesh: THREE.InstancedMesh; private src: THREE.Vector4[]; private n = { value: 0 }; private pick: { d: number; x: number; y: number; z: number; h: number; r: number }[] = [];
  constructor(scene: THREE.Scene, count: number, size: number, cols: string[], private kinds: number[], private reach: number, wind: { value: THREE.Vector2 }, fall: number, flutter: number) {
    const g = new THREE.PlaneGeometry(size, size * .72); const seed = new Float32Array(count * 4), col = new Float32Array(count * 3), c = new THREE.Color();
    for (let i = 0; i < count; i++) { seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); c.set(cols[i % cols.length]).offsetHSL((Math.random() - .5) * .03, 0, (Math.random() - .5) * .08); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    this.src = Array.from({ length: SRC }, () => new THREE.Vector4());
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, alphaTest: .5, transparent: false });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: U.uTime, uSrc: { value: this.src }, uN: this.n, uWind: wind });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform float uTime,uN;uniform vec4 uSrc[${SRC}];uniform vec2 uWind;attribute vec4 aSeed;attribute vec3 aCol;varying vec3 vCol;varying vec2 vQ;
mat3 rot(vec3 a,float t){a=normalize(a);float s=sin(t),c=cos(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}`)
        .replace('#include <begin_vertex>', `
vCol=aCol;vQ=position.xy;int k=int(aSeed.x*uN);vec4 S=uSrc[min(k,${SRC - 1})];
float top=S.y+S.w*.82,drop=S.w*.82+1.2,per=drop/${fall.toFixed(2)}*(.8+.5*aSeed.w),ph=fract(uTime/per+aSeed.y),t=ph*per;
float a=aSeed.z*6.2832,rr=sqrt(fract(aSeed.w*17.3))*max(S.w*.42,1.5); /* spread over about the crown, near .4 of the height */
vec2 gust=uWind*(1.+.6*sin(uTime*.31+aSeed.x*9.)+.4*sin(uTime*1.7+aSeed.y*20.));
vec3 c=vec3(S.x+cos(a)*rr,top-t*${fall.toFixed(2)},S.z+sin(a)*rr)+vec3(gust.x*t,0.,gust.y*t)+${flutter.toFixed(2)}*vec3(sin(t*2.3+a*3.),.35*sin(t*4.1+a),cos(t*1.9+a*2.));
c.y=max(c.y,S.y+.02);float live=step(.5,uN-float(k))*smoothstep(0.,.04,ph)*(1.-smoothstep(.93,1.,ph));
vec3 transformed=rot(vec3(aSeed.y-.5,aSeed.z,aSeed.w-.5),t*(2.+3.*aSeed.x)+a)*position*live+c;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);'); // tiny and tumbling: lit as if facing up
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;varying vec2 vQ;')
        .replace('#include <map_fragment>', `vec2 e=vQ/vec2(${(size * .5).toFixed(3)},${(size * .36).toFixed(3)});float k=1.-e.x*e.x;if(abs(e.y)>k*.9||(e.x>.72&&abs(e.y)<(e.x-.72)*.9))discard;diffuseColor.rgb=vCol*(.8+.2*k);`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vCol*.3; /* thin petals and leaves let light through */');
    };
    this.mesh = new THREE.InstancedMesh(g, m, count); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  /** Pick the trees that shed: the nearest ones of the right kinds within reach. */
  choose(trees: Trees, x: number, z: number) {
    const R2 = this.reach * this.reach; this.pick.length = 0;
    for (const it of trees.items.values()) for (let i = 0; i < it.length; i += 7) { if (it[i + 3] <= 0 || !this.kinds.includes(it[i + 4])) continue; const dx = it[i] - x, dz = it[i + 2] - z, d = dx * dx + dz * dz; if (d < R2) this.pick.push({ d, x: it[i], y: it[i + 1], z: it[i + 2], h: it[i + 3], r: it[i + 5] }); }
    this.pick.sort((a, b) => a.d - b.d); const n = Math.min(SRC, this.pick.length); for (let i = 0; i < n; i++) { const p = this.pick[i]; this.src[i].set(p.x, p.y, p.z, p.h); } this.n.value = n; this.mesh.visible = n > 0;
  }
}

/** Flocks of birds circling over campus: dark crows low and slow, pale gulls higher and wider. */
class Birds {
  mesh: THREE.InstancedMesh; vis = { value: 1 };
  constructor(scene: THREE.Scene, centres: [number, number, number][], per: number) {
    // A bird: a small body and two wings, each wing in two parts so it bends as it flaps.
    const p = [0, 0, -.22, .05, 0, .2, -.05, 0, .2, 0, 0, -.05, .32, .02, .02, 0, 0, .12, .32, .02, .02, .72, .0, .08, 0, 0, .12].map(v => v * 1.6), w = [0, 0, 0, 0, 1, 0, 1, 2, 1];
    const pos: number[] = [], wing: number[] = []; for (const s of [1, -1]) for (let i = 0; i < 9; i++) { pos.push(p[i * 3] * (i > 2 ? s : 1), p[i * 3 + 1], p[i * 3 + 2]); wing.push(w[i] * (i > 2 ? s : 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1)); g.computeVertexNormals();
    const n = centres.length * per, f = new Float32Array(n * 4), cen = new Float32Array(n * 3);
    centres.forEach(([x, y, z], k) => { const gull = k % 3 === 2; for (let j = 0; j < per; j++) { const i = k * per + j; f.set([k + (gull ? .5 : 0), Math.random(), Math.random(), Math.random()], i * 4); cen.set([x, y, z], i * 3); } });
    g.setAttribute('aF', new THREE.InstancedBufferAttribute(f, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(cen, 3));
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uTime: U.uTime, uVis: this.vis });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uVis;attribute vec4 aF;attribute vec3 aC;attribute float aWing;varying float vGull;')
        .replace('#include <begin_vertex>', `
float gull=step(.25,fract(aF.x)),fk=floor(aF.x);vGull=gull;float R=mix(70.,150.,gull)+fract(fk*.37)*60.,sp=mix(.07,.035,gull)*(fract(fk*.71)>.5?1.:-1.),H=mix(38.,72.,gull)+fract(fk*.53)*25.;
float th=uTime*sp+fk*1.7;vec2 o=vec2(cos(th*1.3),sin(th))*R*vec2(1.,.7);
vec3 m=vec3(aF.y-.5,(aF.z-.5)*.5,aF.w-.5)*vec3(16.,6.,16.)+vec3(sin(uTime*.5+aF.y*20.),sin(uTime*.7+aF.z*20.)*.5,cos(uTime*.4+aF.w*20.))*3.;
vec3 c=vec3(aC.x+o.x,aC.y+H,aC.z+o.y)+m;vec2 dv=normalize(vec2(-sin(th*1.3)*1.3,cos(th)*.7)*sign(sp));
float fl=sin(uTime*mix(11.,6.,gull)+aF.y*40.)*mix(1.,.5,gull)*step(.3,fract(uTime*.13+aF.z));
vec3 q=position*mix(1.,1.7,gull);q.y+=abs(aWing)*fl*.35*(abs(aWing)>1.5?1.6:1.);
float an=atan(dv.x,dv.y);mat2 Rm=mat2(cos(an),-sin(an),sin(an),cos(an));q.xz=Rm*q.xz;
vec3 transformed=c+q*uVis;`)
        .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(transformed,1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGull;').replace('#include <map_fragment>', 'diffuseColor.rgb=mix(vec3(.025,.025,.03),vec3(.78,.79,.8),vGull);');
    };
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const I = new THREE.Matrix4(); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, I); scene.add(this.mesh);
  }
}

export class Ambience {
  private wind = { value: new THREE.Vector2(.6, .25) }; private petals: Fall; private leaves: Fall; private birds: Birds; private last = -9;
  constructor(scene: THREE.Scene, private trees: Trees, ground: (x: number, z: number) => number) {
    this.petals = new Fall(scene, 9000, .085, ['#f7b8cb', '#f2a5bd', '#fbd3df', '#ec9db6'], [2], 75, this.wind, .55, .55);
    this.leaves = new Fall(scene, 700, .11, ['#6f8a35', '#8a9a3c', '#a5873a', '#5f7a2e', '#b0702e'], [0], 60, this.wind, 1.1, .9);
    // Flock centres spread over campus and the Ave, in world metres.
    const C: [number, number][] = [[-300, -150], [150, 200], [-550, 400], [400, -350], [-100, 650], [600, 450], [-800, -300], [200, 900], [-350, 950]];
    this.birds = new Birds(scene, C.map(([x, z]) => [x, ground(x, z), z]), 9);
  }
  /** Call each frame with the camera position, sky night amount (0 to 1) and how windy and wet it is. */
  update(cam: THREE.Vector3, t: number, night: number, rain: number, cloud: number) {
    const g = 1 + cloud * 1.6 + rain * 2; this.wind.value.set(.55 * g, .22 * g);
    if (t - this.last > 1) { this.last = t; this.petals.choose(this.trees, cam.x, cam.z); this.leaves.choose(this.trees, cam.x, cam.z); }
    const day = 1 - THREE.MathUtils.smoothstep(night, .35, .7); this.birds.vis.value = day * (1 - THREE.MathUtils.smoothstep(rain, .2, .6)); this.birds.mesh.visible = this.birds.vis.value > .01;
  }
}
