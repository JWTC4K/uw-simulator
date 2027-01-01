/** What campus security chases with: things on wheels that steer like things on wheels, and the air support of five stars (a helicopter, two jets, officers under canopies and tickets falling from the sky). */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { loadBaked } from '../core/assets';
import { CG, grp } from '../world/world';
import { Kit, kitMat } from '../world/kit';
import { U } from '../world/materials';
import { floorAt } from '../pals/walker';
import { push, sweep, type Box } from '../vehicles/hit';
import { grip, makeChute } from './royale';
import type { Person } from '../npc/chars';

const V3 = THREE.Vector3, WALLS = () => grp(CG.CHAR, CG.BUILD);
const free = (x: number, y: number, z: number, a: number, max: number) => { const h = G.phys.castRay(new G.R.Ray({ x, y, z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }), max, true, undefined, WALLS()); return h ? h.timeOfImpact : max; };
/** Whether the camera is looking towards a point that is close enough to notice. */
export function inView(x: number, z: number, far = 130) { const c = G.cam.position, f = G.cam.getWorldDirection(new V3()), dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); return d < far && (d < 6 || (dx * f.x + dz * f.z) / (d * (Math.hypot(f.x, f.z) || 1)) > .45); }

/** Anything with a wheelbase: turns by steering, slows for corners, looks for a gap between buildings and backs out when it is stuck. Drives over grass, paths and stairs. */
export class Wheels {
  p = new V3(); yaw = 0; v = 0; steer = 0; pitch = 0; lean = 0; roll = 0; /** Seconds without getting anywhere. */ lost = 0;
  private way: [number, number][] = []; private plan = 0; private back = 0; private side = 1; private mark = new V3(); private markT = 0; private held = 0;
  constructor(private o: { len: number; w: number; base: number; lock: number; max: number; acc: number; brake: number; two?: boolean }) { }
  put(x: number, z: number, yaw: number) { this.p.set(x, G.world.T.at(x, z), z); this.yaw = yaw; this.v = this.steer = this.lost = this.back = this.pitch = this.lean = 0; this.way = []; this.plan = Math.random() * .5; this.mark.copy(this.p); this.markT = 2; }
  get box(): Box { return { x: this.p.x, y: this.p.y, z: this.p.z, yaw: this.yaw, l: this.o.len / 2, w: this.o.w / 2 }; }
  /** Drives towards a point and stops `stop` metres short of it. */
  go(dt: number, to: THREE.Vector3, max: number, stop: number) {
    const o = this.o, p = this.p, d = Math.hypot(to.x - p.x, to.z - p.z), eye = p.y + .75;
    if ((this.plan -= dt) < 0) { this.plan = .9 + Math.random() * .5; const a = Math.atan2(to.x - p.x, to.z - p.z); if (free(p.x, eye, p.z, a, d) >= d - 1) this.way = []; else if (!this.way.length || this.lost > 1.5) this.way = G.game.ped.find(p.x, p.z, to.x, to.z)?.p.slice() ?? []; }
    while (this.way.length && Math.hypot(this.way[0][0] - p.x, this.way[0][1] - p.z) < (o.two ? 2.2 : 4.5)) this.way.shift();
    const g = this.way[0] ?? [to.x, to.z], reach = o.len / 2 + 2.5 + Math.abs(this.v) * .75, aim = Math.atan2(g[0] - p.x, g[1] - p.z); let want = aim;
    // look for the open heading that is nearest to the one it wants, starting on the side it already chose
    const near = Math.min(reach, Math.max(o.len / 2 + 1, Math.hypot(g[0] - p.x, g[1] - p.z))); let gap = free(p.x, eye, p.z, this.yaw, reach); if (free(p.x, eye, p.z, aim, near) < near) { let best = -1; for (const k of [.3, -.3, .6, -.6, .95, -.95, 1.35, -1.35]) { const a = aim + k * this.side, c = free(p.x, eye, p.z, a, reach); if (c > best + .5) { best = c; want = a; if (c >= reach) { if (k < 0) this.side = -this.side; break; } } } }
    const off = angDiff(this.yaw, want), corner = clamp(1.25 - Math.abs(off) * .8, .28, 1); let sp = max * corner; const left = this.way.length ? 1e3 : d - stop; sp = Math.min(sp, Math.sqrt(Math.max(0, left) * 2 * o.brake * .55)); gap -= o.len / 2; sp = Math.min(sp, Math.sqrt(Math.max(0, gap - .5) * 2 * o.brake * .6) + .6);
    if (this.back > 0) { this.back -= dt; sp = -3.6; } else if (left > 1 && (gap < .7 || Math.abs(off) > 2.1 && d < 14 && !o.two) && Math.abs(this.v) < 1.2) { if ((this.held += dt) > .35) { this.back = 1 + Math.random() * .5; this.held = 0; } } else this.held = 0;
    this.v += clamp(sp - this.v, -o.brake * dt, o.acc * dt); const lim = lerp(o.lock, o.lock * .3, clamp(Math.abs(this.v) / 20, 0, 1)); this.steer += clamp(clamp(off * 1.7, -lim, lim) * (this.v < -.1 ? -1 : 1) - this.steer, -3.4 * dt, 3.4 * dt);
    const turn = this.v / o.base * Math.tan(this.steer); this.yaw += turn * dt; let mx = Math.sin(this.yaw) * this.v * dt, mz = Math.cos(this.yaw) * this.v * dt; const s = Math.hypot(mx, mz);
    if (s > 1e-4) {
      if (!o.two) { const near = G.veh.solids(p.x, p.z, 9, G.sec), k = sweep(this.box, mx, mz, near); mx *= k; mz *= k; if (k < 1) this.v *= .6; for (const q of near) { const u = push(this.box, q); if (u) { mx += u.x * .3; mz += u.z * .3; } } }
      const x = p.x + mx, z = p.z + mz, y = floorAt(x, p.y, z, 1, 6); if (y !== null && y < p.y + .75 && y > G.world.meta.lake + .08) { p.x = x; p.z = z; p.y += (y - p.y) * damp(y > p.y ? 16 : 9, dt); } else { this.v *= -.25; this.back = 1.1; }
    }
    // keeps the flanks out of walls
    for (const k of [-1, 1]) { const a = this.yaw + k * Math.PI / 2, r = o.w / 2 + .25, c = free(p.x, eye, p.z, a, r); if (c < r) { p.x -= Math.sin(a) * (r - c); p.z -= Math.cos(a) * (r - c); } }
    const l = o.base * .5, f = floorAt(p.x + Math.sin(this.yaw) * l, p.y, p.z + Math.cos(this.yaw) * l, 1, 2) ?? p.y, b = floorAt(p.x - Math.sin(this.yaw) * l, p.y, p.z - Math.cos(this.yaw) * l, 1, 2) ?? p.y; this.pitch += (clamp(Math.atan2(b - f, l * 2), -.5, .5) - this.pitch) * damp(9, dt); this.lean += (clamp(turn * this.v * (o.two ? .05 : -.008), -.42, .42) - this.lean) * damp(7, dt); this.roll += this.v * dt;
    if ((this.markT -= dt) < 0) { this.markT = 1.5; this.lost = left > 3 && this.mark.distanceTo(p) < 1.6 ? this.lost + 1.5 : 0; this.mark.copy(p); } return d;
  }
}
/** A security hybrid's lights: two lenses that take turns, and the wash they throw at night. */
export class Beacon {
  private a: THREE.Mesh; private b: THREE.Mesh; private static g?: THREE.BufferGeometry;
  constructor(to: THREE.Object3D, [x, y, z]: readonly [number, number, number]) {
    const g = Beacon.g ??= new THREE.SphereGeometry(1, 12, 8), mk = (c: string, s: number) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .6, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x * s, y, z); m.scale.set(.26, .11, .19); to.add(m); return m; }; this.a = mk('#ff9a2a', 1); this.b = mk('#3f7bff', -1);
  }
  update(t: number, on: boolean) { const k = Math.floor(t * 7) % 4; this.a.visible = on && k < 2 && Math.floor(t * 28) % 2 === 0; this.b.visible = on && k >= 2 && Math.floor(t * 28) % 2 === 0; const s = 1 + U.uNight.value * .35; for (const m of [this.a, this.b]) m.scale.set(.23 * s, .1 * s, .17 * s); }
  free() { for (const m of [this.a, this.b]) { m.removeFromParent(); (m.material as THREE.Material).dispose(); } }
}
/** An officer on the way down. Returns true from fall() once they stand on the ground. */
export class Drop {
  private chute = makeChute(); private y0 = 0; private t = 0; private v = 0; to = new V3();
  begin(from: THREE.Vector3, to: THREE.Vector3) { this.t = 0; this.v = 3; this.y0 = from.y; this.to.copy(to); this.chute.visible = false; this.chute.scale.setScalar(.2); }
  fall(dt: number, p: Person, q: THREE.Vector3) {
    this.t += dt; const ground = floorAt(q.x, q.y, q.z, .5, 400) ?? G.world.T.at(q.x, q.z), up = q.y - ground, open = this.t > 1.1 || up < 14; this.v = lerp(this.v, open ? 6.2 : 24, damp(open ? 3.5 : 1.1, dt)); q.y -= this.v * dt; const dx = this.to.x - q.x, dz = this.to.z - q.z, d = Math.hypot(dx, dz), s = Math.min(d, 7.5 * dt); if (d > .1) { q.x += dx / d * s; q.z += dz / d * s; } void this.y0;
    const yaw = Math.atan2(G.player.p.x - q.x, G.player.p.z - q.z), sway = Math.sin(G.t * 1.7 + this.y0) * .08; if (open && !this.chute.visible) { this.chute.visible = true; G.snd.roy('chute'); } p.root.position.copy(q); p.root.rotation.set(open ? .1 : 1.2, yaw, sway, 'YXZ'); p.play(open ? 'Emote_Glide' : 'Emote_Skydive', .25); p.update(dt); if (open) { grip(this.chute, p); this.chute.rotation.set(0, yaw, sway); this.chute.scale.setScalar(Math.min(1, this.chute.scale.x + dt * 2.5)); }
    if (q.y > ground + .05) return false; q.y = ground; p.root.rotation.set(0, yaw, 0); this.end(); G.snd.foot('land', .8); return true;
  }
  end() { this.chute.visible = false; }
}
/** The helicopter circles with a searchlight; two jets come over again and again and drop parking tickets. */
/** The searchlight's pool: its radius, and how finely it follows the ground. */
const POOL = 5.2, RINGS = 7, SPOKES = 36;
export class Air {
  p = new V3(); on = false; private yaw = 0; private bank = 0; private a = 0; private hawk?: THREE.Group; private blades?: THREE.Mesh; private tail?: THREE.Mesh; private beam?: THREE.Mesh; private spot?: THREE.Mesh; private jets: THREE.Mesh[] = []; private lamp = new V3(); private pass = -1; private next = 6; private dir = 0; private from = new V3(); private papers?: THREE.InstancedMesh; private bits: { p: THREE.Vector3; v: THREE.Vector3; r: number; live: boolean }[] = []; private job?: Promise<void>; private dropped = false;
  private load() {
    return this.job ??= (async () => {
      const [h, j] = await Promise.all([loadBaked('hawk'), loadBaked('jet')]), solid = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); q.castShadow = true; q.frustumCulled = false; return q; };
      this.hawk = new THREE.Group(); this.hawk.rotation.order = 'YXZ'; this.hawk.add(solid(h.g, h.m)); const k = new Kit(), bl = { c: '#24262a', g: .6 }; k.cyl(.28, .34, .5, { c: '#4b2e83', g: .4, m: .5 }, 14); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; k.box(7.6, .07, .48, { p: [Math.cos(a) * 4.1, .1, -Math.sin(a) * 4.1], r: [0, a, 0], ...bl }); k.box(.6, .075, .49, { p: [Math.cos(a) * 7.6, .1, -Math.sin(a) * 7.6], r: [0, a, 0], c: '#e8c547', g: .6 }); }
      const t = new Kit(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; t.box(.06, 1.5, .2, { p: [0, Math.cos(a) * .8, Math.sin(a) * .8], r: [a, 0, 0], ...bl }); } this.blades = solid(k.geo(), kitMat()); this.blades.position.set(0, 4.55, 3.9); this.tail = solid(t.geo(), kitMat()); this.hawk.add(this.blades, this.tail); this.tail.position.set(.45, 4.1, -8.6);
      // the searchlight: a faint shaft that thins out toward the ground and near the camera, and the ground itself made brighter where it lands
      const cone = new THREE.CylinderGeometry(.22, POOL * .8, 1, 32, 1, true); cone.translate(0, -.5, 0); this.beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k;varying float h;varying vec3 n,v;void main(){float d=length(v),e=abs(dot(normalize(n),v/d));gl_FragColor=vec4(vec3(1.,.96,.86)*k*pow(e,3.)*smoothstep(.12,1.,h)*smoothstep(7.,22.,d),1.);}' }));
      const g = new THREE.BufferGeometry(), at: number[] = [], ix: number[] = []; for (let r = 0; r <= RINGS; r++) for (let i = 0; i < SPOKES; i++) at.push(Math.cos(i / SPOKES * Math.PI * 2) * r / RINGS, 0, Math.sin(i / SPOKES * Math.PI * 2) * r / RINGS); for (let r = 0; r < RINGS; r++) for (let i = 0; i < SPOKES; i++) { const a = r * SPOKES + i, b = r * SPOKES + (i + 1) % SPOKES; ix.push(a, b, a + SPOKES, b, b + SPOKES, a + SPOKES); } g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix);
      this.spot = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec3 q;varying vec2 u;void main(){u=q.xz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 u;void main(){float r=min(1.,length(u)),a=1.-r*r;gl_FragColor=vec4(vec3(1.,.96,.86)*k*a*a*(1.-.35*r),1.);}' })); this.beam.frustumCulled = this.spot.frustumCulled = false;
      for (let i = 0; i < 2; i++) { const q = solid(j.g, j.m); q.rotation.order = 'YXZ'; q.visible = false; G.scene.add(q); this.jets.push(q); }
      const c = document.createElement('canvas'); c.width = 128; c.height = 176; const x = c.getContext('2d')!; x.fillStyle = '#fffdf2'; x.fillRect(0, 0, 128, 176); x.fillStyle = '#4b2e83'; x.fillRect(0, 0, 128, 34); x.fillStyle = '#e8c547'; x.font = "800 24px 'Bricolage Grotesque Variable',system-ui"; x.textAlign = 'center'; x.fillText('TICKET', 64, 26); x.fillStyle = '#333'; for (let i = 0; i < 6; i++) x.fillRect(14, 52 + i * 14, i % 2 ? 70 : 98, 5); x.fillStyle = '#b3202a'; x.font = "800 30px 'Bricolage Grotesque Variable',system-ui"; x.fillText('$20', 64, 164); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace;
      this.papers = new THREE.InstancedMesh(new THREE.PlaneGeometry(.34, .47), new THREE.MeshStandardMaterial({ map: m, side: THREE.DoubleSide, roughness: .9 }), 46); this.papers.count = 0; this.papers.frustumCulled = false; G.scene.add(this.papers); G.scene.add(this.hawk, this.beam, this.spot); for (const q of [this.hawk, this.beam, this.spot]) q.visible = false;
    })().catch(e => { console.error(e); });
  }
  /** Sees the player from above unless there is a roof in the way. */
  sees() { if (!this.on || !this.hawk) return false; const P = G.player.p, d = new V3(P.x - this.p.x, P.y + 1.4 - this.p.y, P.z - this.p.z), l = d.length(); return l < 75 && !G.phys.castRay(new G.R.Ray(this.p, d.divideScalar(l)), l - 1, true, undefined, WALLS()); }
  /** hit is called for every ticket that lands on the player. */
  update(dt: number, want: boolean, hit: () => void) {
    if (want) void this.load(); if (!this.hawk) return; const P = G.player.p, r = this.hawk;
    if (want && !this.on) { this.on = true; this.a = Math.random() * 6.28; this.p.set(P.x + Math.cos(this.a) * 230, P.y + 90, P.z + Math.sin(this.a) * 230); this.next = 5; this.yaw = Math.atan2(P.x - this.p.x, P.z - this.p.z); r.visible = true; }
    if (this.on) {
      this.a += dt * .3; const R = want ? 27 : 420, tx = P.x + Math.cos(this.a) * R, tz = P.z + Math.sin(this.a) * R, ty = Math.max(P.y, G.world.T.at(this.p.x, this.p.z)) + (want ? 36 : 120), dx = tx - this.p.x, dz = tz - this.p.z, d = Math.hypot(dx, dz), sp = Math.min(38, d * .9), k = d ? sp / d * dt : 0; const ox = this.p.x, oz = this.p.z; this.p.x += dx * k; this.p.z += dz * k; this.p.y += (ty - this.p.y) * damp(.7, dt);
      // nose first, the way it is really going: along the circle once it is overhead
        const vx = this.p.x - ox, vz = this.p.z - oz, face = Math.hypot(vx, vz) > .4 * dt ? Math.atan2(vx, vz) : this.yaw, t = angDiff(this.yaw, face); this.yaw += t * damp(1.6, dt); this.bank += (clamp(t * .5, -.35, .35) - this.bank) * damp(2, dt); r.position.set(this.p.x, this.p.y - 1.5, this.p.z); r.rotation.set(clamp(sp * .008, 0, .28), this.yaw, -this.bank); this.blades!.rotation.y = G.t * 27; this.tail!.rotation.x = G.t * 41;
      const n = U.uNight.value, y = floorAt(P.x, P.y, P.z) ?? P.y, lit = n > .15 && want && d < 90; this.beam!.visible = this.spot!.visible = lit;
      if (lit) {
        const T = G.world.T, sx = P.x + Math.sin(G.t * .9) * 1.4, sz = P.z + Math.cos(G.t * .7) * 1.4, from = this.lamp.set(0, 1.1, 6.2).applyEuler(r.rotation).add(r.position), to = new V3(sx, y, sz); this.beam!.position.copy(from); this.beam!.scale.set(1, from.distanceTo(to), 1); this.beam!.quaternion.setFromUnitVectors(new V3(0, -1, 0), to.sub(from).normalize());
        // the pool lies over the ground, longer on the side away from the helicopter
        const l = Math.hypot(sx - from.x, sz - from.z) || 1, ux = (sx - from.x) / l, uz = (sz - from.z) / l, long = 1 + Math.min(.7, l / Math.max(8, from.y - y) * .45), up = y - T.at(P.x, P.z), roof = up > .6, A = this.spot!.geometry.attributes.position as THREE.BufferAttribute, Q = this.spot!.geometry.attributes.q; for (let i = 0; i < A.count; i++) { const a = Q.getX(i) * POOL * long, b = Q.getZ(i) * POOL, x = sx + ux * a - uz * b, z = sz + uz * a + ux * b; A.setXYZ(i, x, (roof ? y : T.at(x, z) + Math.max(0, up)) + .06, z); } A.needsUpdate = true;
        (this.beam!.material as THREE.ShaderMaterial).uniforms.k.value = .13 * n; (this.spot!.material as THREE.ShaderMaterial).uniforms.k.value = 5 * n;
      }
      if (!want && Math.hypot(this.p.x - P.x, this.p.z - P.z) > 300) { this.on = false; r.visible = this.beam!.visible = this.spot!.visible = false; }
    }
    // the jets: a straight run over the player's head every quarter of a minute
    if (want && this.pass < 0 && (this.next -= dt) < 0) { this.pass = 0; this.next = 13 + Math.random() * 5; this.dir = Math.random() * 6.28; this.from.set(P.x, Math.max(P.y, 40) + 48, P.z); this.dropped = false; }
    if (this.pass >= 0) { this.pass += dt; const s = -620 + this.pass * 155, fx = Math.sin(this.dir), fz = Math.cos(this.dir); this.jets.forEach((q, i) => { const b = s - i * 16, o = i ? 13 : -4; q.visible = this.pass < 8.4; q.position.set(this.from.x + fx * b + fz * o, this.from.y + (b / 95) ** 2 * .9 + i * 3, this.from.z + fz * b - fx * o); q.rotation.set(-b / 95 * .02, this.dir, Math.sin(this.pass * 1.4 + i) * .18); }); if (s > -330 && s - 155 * dt <= -330) G.snd.chase('jet', 1); if (!this.dropped && s > -6) { this.dropped = true; this.drop(fx, fz); G.player.shake = Math.max(G.player.shake, .22); } if (this.pass > 8.4) this.pass = -1; }
    if (this.papers!.count) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new V3(1, 1, 1); let live = 0; this.bits.forEach((b, i) => { if (b.live) { b.v.y = Math.max(-2.7, b.v.y - 5 * dt); b.v.x *= 1 - damp(.8, dt); b.v.z *= 1 - damp(.8, dt); b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(G.t * 2.6 + b.r) * dt * 1.3; b.p.z += Math.cos(G.t * 2.1 + b.r * 2) * dt * 1.3; const near = Math.hypot(b.p.x - P.x, b.p.z - P.z) < .95 && b.p.y < P.y + 1.9 && b.p.y > P.y; if (near) { b.live = false; b.p.y = -500; hit(); } else if (b.p.y < G.world.T.at(b.p.x, b.p.z) + .04) { b.live = false; b.p.y = G.world.T.at(b.p.x, b.p.z) + .04; } else live++; } const f = b.live ? 1 : 0; m.compose(b.p, q.setFromEuler(e.set(-Math.PI / 2 + Math.sin(G.t * 3.1 + b.r) * .9 * f, b.r + G.t * 1.7 * f, Math.cos(G.t * 2.3 + b.r) * .7 * f)), one); this.papers!.setMatrixAt(i, m); }); this.papers!.instanceMatrix.needsUpdate = true; if (!live && !want) this.papers!.count = 0; }
  }
  private drop(fx: number, fz: number) { this.bits = Array.from({ length: 46 }, () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 13; return { p: new V3(this.from.x + Math.cos(a) * r - fx * 9, this.from.y - 6 - Math.random() * 12, this.from.z + Math.sin(a) * r - fz * 9), v: new V3(fx * 11, -8, fz * 11), r: Math.random() * 6.28, live: true }; }); this.papers!.count = this.bits.length; }
}
