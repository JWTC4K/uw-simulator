/** Shapes for the floor of the forest and the open slopes: ferns, huckleberry, salal, mountain ash, bunchberry, beargrass, heather, split granite, windfall, stumps and roots. */
import * as THREE from 'three';
import { Rng } from '../../world/types';
import { Mesh3, THROUGH, tex, wild } from './wild';
const V = THREE.Vector3;
/** Where each picture sits on the plants sheet: left, top, width, height in pixels of 2048 by 1536. */
const CELL = { sword: [0, 0, 256, 1024], lady: [256, 0, 256, 1024], huckle: [512, 0, 512, 512], salal: [512, 512, 512, 512], fall: [1024, 0, 512, 512], ash: [1024, 512, 512, 512], bract: [1536, 0, 512, 512], berry: [1536, 512, 512, 512], grass: [0, 1024, 512, 512], bear: [512, 1024, 512, 512], heather: [1024, 1024, 512, 512], dry: [1536, 1024, 512, 512] } as const;
export type Plant = keyof typeof CELL;
const uv = (c: Plant, u: number, v: number): [number, number] => { const [x, y, w, h] = CELL[c]; return [(x + 3 + u * (w - 6)) / 2048, 1 - (y + 3 + v * (h - 6)) / 1536]; };

/** A crown of arching fronds, one metre across. */
export function fern(c: 'sword' | 'lady', seed: number, near: boolean) {
  const R = new Rng(seed), m = new Mesh3(), n = near ? 9 : 5, rows = near ? 4 : 2, up = c === 'lady' ? 1.15 : .85;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R.r(-.25, .25), L = R.r(.5, .66) * (near ? 1 : 1.12), w = L * (c === 'lady' ? .36 : .27) * (near ? 1 : 1.7), ca = Math.cos(a), sa = Math.sin(a), rise = R.r(.75, 1.1) * up; let p: number[] = [];
    for (let j = 0; j <= rows; j++) { const t = j / rows, d = L * (t * .95), y = L * (rise * t * 1.5 - t * t * (rise * .5 + .85)), sl = rise * 1.5 - 2 * t * (rise * .5 + .85), l = Math.hypot(1, sl), nx = -ca * sl / l, ny = 1 / l, nz = -sa * sl / l, s = .42 + .58 * t, row: number[] = []; for (let k = 0; k < 3; k++) { const e = k - 1, [u, v] = uv(c, k / 2, t); row.push(m.v(ca * d - sa * e * w / 2, y + Math.abs(e) * w * .13, sa * d + ca * e * w / 2, nx - sa * e * -.35, ny + .25, nz + ca * e * -.35, u, v, s, s, s, t * t)); } if (j) for (let k = 0; k < 2; k++) m.q(p[k], p[k + 1], row[k + 1], row[k]); p = row; } }
  return m.geo();
}
/** A bush of leaning sprays, a metre high and a little wider. */
export function bush(c: Plant, seed: number, near: boolean, spread = .9) {
  const R = new Rng(seed), m = new Mesh3(), n = near ? 7 : 3;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R.r(-.3, .3), tilt = i === 0 ? .04 : R.r(.18, .5), h = R.r(.82, 1.05), w = spread * R.r(.9, 1.15), ca = Math.cos(a), sa = Math.sin(a), off = (i ? R.r(.02, .16) : 0), rows = near ? 2 : 1; let p: number[] = [];
    for (let j = 0; j <= rows; j++) { const t = j / rows, d = off + Math.sin(tilt) * h * t * (.7 + .5 * t), y = Math.cos(tilt) * h * t - .03, row: number[] = []; for (const e of [-1, 1]) { const [u, v] = uv(c, e * .5 + .5, 1 - t), s = .5 + .5 * t; row.push(m.v(ca * d - sa * e * w / 2, y, sa * d + ca * e * w / 2, ca * .45 - sa * e * .4, .75, sa * .45 + ca * e * .4, u, v, s, s, s, t * t * .7)); } if (j) m.q(p[0], p[1], row[1], row[0]); p = row; } }
  return m.geo();
}
/** Low leaves lying over the ground in a patch about a metre across. */
export function mat(c: 'bract' | 'berry', seed: number, near: boolean) {
  const R = new Rng(seed), m = new Mesh3(), n = near ? 4 : 1; for (let i = 0; i < n; i++) { const a = R.n() * 6.283, ox = i ? R.r(-.32, .32) : 0, oz = i ? R.r(-.32, .32) : 0, s = R.r(.36, .5) * (near ? 1 : 1.35), y = .05 + i * .03, tx = R.r(-.16, .16), tz = R.r(-.16, .16), id: number[] = []; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = (Math.cos(a) * e - Math.sin(a) * f) * s, z = (Math.sin(a) * e + Math.cos(a) * f) * s, [u, v] = uv(c, e * .5 + .5, f * .5 + .5); id.push(m.v(x + ox, y + x * tx + z * tz, z + oz, -tx, 1, -tz, u, v, 1, 1, 1, .1)); } m.q(id[0], id[3], id[2], id[1]); } return m.geo();
}
export async function plantMat() {
  return wild(new THREE.MeshStandardMaterial({ map: await tex('plants', true, false), alphaTest: .4, side: THREE.DoubleSide, roughness: .8, vertexColors: true, color: '#ccd2c0' }), 'plants', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 o=instanceMatrix[3].xyz;float ph=o.x*.9+o.z*.7;transformed.x+=sin(uTime*1.6+ph+position.z*3.)*aS*.05*(.4+uGust);transformed.z+=cos(uTime*1.3+ph*1.3)*aS*.045*(.4+uGust);}');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90=.25;').replace('#include <emissivemap_fragment>', THROUGH(.12)); });
}

/** A block of granite about a metre across, split along flat joints, with its edges worn. Its normals come from the joints themselves, so even the far one looks cut and not carved from soap. */
export function block(seed: number, detail: number, flat = .75, wear = 22) {
  const R = new Rng(seed), J: [THREE.Vector3, number][] = [], ax = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.r(-.25, .25), R.n() * 6, R.r(-.25, .25))); const dims = [R.r(.42, .56), R.r(.36, .5) * flat, R.r(.34, .5)];
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const n = new V(i === 0 ? s : 0, i === 1 ? s : 0, i === 2 ? s : 0); n.x += R.r(-.22, .22); n.y += R.r(-.18, .18); n.z += R.r(-.22, .22); J.push([n.normalize().applyQuaternion(ax), dims[i] * R.r(.88, 1.08)]); }
  for (let i = 0; i < 4; i++) J.push([new V(R.r(-1, 1), R.r(-.4, 1), R.r(-1, 1)).normalize(), R.r(.42, .56) * (i ? 1 : .92)]);
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, v = new V(), n = new V(), col = new Float32Array(p.count * 3), o = R.r(0, 50), lump = (q: THREE.Vector3) => Math.sin(q.x * 9 + o) * Math.sin(q.y * 8 + o * 2) * Math.sin(q.z * 10 + o) * .012 + Math.sin(q.x * 21 + q.y * 17 + o) * .005;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let s = 0; n.set(0, 0, 0); for (const [k, d] of J) { const q = k.dot(v) / d; if (q > 0) { const w = q ** wear; s += w; n.addScaledVector(k, w / q / d); } } const r = s ** (-1 / wear); n.normalize(); v.multiplyScalar(r); v.multiplyScalar(1 + lump(v)); p.setXYZ(i, v.x, v.y, v.z); N.setXYZ(i, n.x, n.y, n.z); const l = .78 + .22 * Math.min(1, Math.max(0, v.y / flat + .75)); col.set([l, l, l], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
}
/** Granite sampled from three sides in world space. moss: how much of the upper faces it takes. */
export async function graniteMat(moss: number) {
  const [map, nrm, mt] = await Promise.all([tex('granite'), tex('granite_n'), tex('moss')]);
  return wild(new THREE.MeshStandardMaterial({ map, roughness: .9, vertexColors: true, color: moss ? '#8e8d86' : '#c9c8c2' }), 'granite' + moss, s => { s.uniforms.uN = { value: nrm }; s.uniforms.uMoss = { value: mt };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{mat3 mm=mat3(modelMatrix);\n#ifdef USE_INSTANCING\nmm=mm*mat3(instanceMatrix);\n#endif\nvG=normalize(mm*objectNormal);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;uniform sampler2D uN,uMoss;')
      .replace('#include <map_fragment>', `vec3 gN=normalize(vG),tw=pow(abs(gN),vec3(6.));tw/=tw.x+tw.y+tw.z;vec3 q=vW*1.3;vec4 na=texture2D(uN,q.zy),nb=texture2D(uN,q.xz),nc=texture2D(uN,q.xy);vec3 st=texture2D(map,q.zy).rgb*tw.x+texture2D(map,q.xz).rgb*tw.y+texture2D(map,q.xy).rgb*tw.z;float hb=na.b*tw.x+nb.b*tw.y+nc.b*tw.z;float ds=distance(vW,cameraPosition);vec3 lo=texture2D(map,q.xz*.08+q.y*.05).rgb;st=mix(vec3(.41,.41,.39),st,.42+.3*smoothstep(7.,1.2,ds));st*=mix(.80,1.22,smoothstep(.2,.65,dot(lo,vec3(.33))))*mix(.72,1.08,hb);
 float mac=nn(vW.xz*.7+vW.y*.5);st*=.72+.42*mac;float drip=smoothstep(.45,.8,nn(vec2(vW.x*2.3+vW.z*2.1,vW.y*.35)))*(1.-abs(gN.y));st*=1.-drip*.42;st*=mix(.55,1.,smoothstep(-.7,.15,gN.y));
 float mk=smoothstep(.42,.62,gN.y*.6+mac*.35+(hb-.5)*.4)*${moss.toFixed(2)};vec3 mo=texture2D(uMoss,vW.xz*.55).rgb;st=mix(st,mo*vec3(1.1,1.,.9),mk);diffuseColor.rgb*=st;`)
      .replace('#include <normal_fragment_maps>', '{vec2 a=na.xy*2.-1.,b=nb.xy*2.-1.,c=nc.xy*2.-1.;vec3 nw=normalize(gN+(vec3(0.,a.y,a.x)*tw.x+vec3(b.x,0.,-b.y)*tw.y+vec3(c.x,c.y,0.)*tw.z)*.95);normal=normalize((viewMatrix*vec4(nw,0.)).xyz);}'); });
}
/** Windfall, broken stumps and the roots that cross a trail, one metre long or tall, for the bark material (aS: moss). */
export function windfall(kind: 'log' | 'stump' | 'root', seed: number) {
  const R = new Rng(seed), m = new Mesh3(), ph = R.n() * 6;
  if (kind === 'log') { const sides = 12, seg = 7; let p: number[] = []; for (let j = 0; j <= seg; j++) { const t = j / seg, x = t - .5, r = 1 - t * .22, row: number[] = []; for (let i = 0; i <= sides; i++) { const q = i / sides * 6.283, w = r * (1 + .07 * Math.sin(q * 3 + ph + t * 2) + .04 * Math.sin(q * 7)), up = Math.sin(q); row.push(m.v(x, up * w, Math.cos(q) * w, 0, up, Math.cos(q), i / sides * 3, t * 5, .8 + .2 * up, .8 + .2 * up, .8 + .2 * up, .15 + .85 * Math.max(0, up))); } if (j) for (let i = 0; i < sides; i++) m.q(p[i], p[i + 1], row[i + 1], row[i]); p = row;
      if (j === 0 || j === seg) { const s = j ? 1 : -1, c = m.v(x + s * .003, 0, 0, s, 0, 0, .5, 0, 1.7, 1.35, .95), id: number[] = []; for (let i = 0; i <= sides; i++) { const q = i / sides * 6.283; id.push(m.v(x + s * (R.n() * .012), Math.sin(q) * r, Math.cos(q) * r, s, 0, 0, .5 + Math.cos(q) * .2, Math.sin(q) * .2, 1.2, .95, .7)); } for (let i = 0; i < sides; i++) s > 0 ? m.I.push(c, id[i + 1], id[i]) : m.I.push(c, id[i], id[i + 1]); } } }
  else if (kind === 'stump') { const sides = 16; let p: number[] = []; const Y = [-.15, 0, .12, .3, .6, .84]; Y.forEach((y, j) => { const row: number[] = []; for (let i = 0; i <= sides; i++) { const q = i / sides * 6.283, lobe = Math.max(0, Math.sin(q * 4 + ph)), r = .42 + Math.exp(-Math.max(0, y) * 5) * (.12 + .3 * lobe), top = j === Y.length - 1 ? .06 * Math.sin(q * 5 + ph) + .1 * Math.sin(q * 2) + .05 * Math.sin(q * 11) : 0; row.push(m.v(Math.cos(q) * r, y + top, Math.sin(q) * r, Math.cos(q), .1, Math.sin(q), i / sides * 3, y * 1.4, .85, .85, .85, Math.min(1, 1.1 - y * .8 + .3 * Math.sin(q + ph)))); } if (j) for (let i = 0; i < sides; i++) m.q(p[i], row[i], row[i + 1], p[i + 1]); p = row; }); const c = m.v(0, .7, 0, 0, 1, 0, .5, .5, .55, .38, .24, .5), rim = p.map(i => m.v(m.P[i * 3] * .97, m.P[i * 3 + 1], m.P[i * 3 + 2] * .97, 0, 1, 0, m.P[i * 3], m.P[i * 3 + 2], 1.1, .8, .52, .8)); for (let i = 0; i < sides; i++) m.I.push(c, rim[i + 1], rim[i]); }
  else for (let b = 0; b < 3; b++) { const c = new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map((t, i) => new V((t - .5) * 2, i === 0 || i === 4 ? -.1 : .02 + R.r(0, .045), R.r(-.12, .12) + (b - 1) * (.12 + t * .28)))), n = 14, r = .055 - b * .012; let p: number[] = []; for (let j = 0; j <= n; j++) { const q = c.getPointAt(j / n), row: number[] = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * 6.283, y = Math.sin(a), z = Math.cos(a); row.push(m.v(q.x, q.y + y * r * .8, q.z + z * r, 0, y, z, i / 6, j * .18, 1.1 + .35 * y, 1 + .3 * y, .9 + .25 * y, Math.max(0, y - .6) * .6)); } if (j) for (let i = 0; i < 6; i++) m.q(p[i], p[i + 1], row[i + 1], row[i]); p = row; } }
  return m.geo();
}
