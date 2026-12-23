/** Gubby's 20 cups of water: fill cups at the drinking fountains, walk them back without spilling, and see what twenty cups do to him. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { Person, type Look } from '../npc/chars';
import { grip, limb } from '../npc/pose';
import { armPose, endPose, holdTray } from '../vehicles/ride';
import { Kit, KM } from '../world/kit';
import { CUPS, GUBBY, REACH, TRAY, WELLS, type GubbyState } from '../../server/mission.js';
import type { Prompt } from '../game/game';
import { bang, div, ease, part, type Dust, type Pins, type Stage } from './kit';
import type { SideMissions } from './missions';

const V = THREE.Vector3, LOOK: Look = { shape: 'm1', outfit: 3, hair: 4, skin: 2, tint: '#6f6248', pant: '#3f3a33', hairTint: '#85858c' };
/** The middle of Drumheller Fountain, where he ends up. */
const POOL = new V(-161, 37.4, 464), FACE = Math.PI * .86, WET: [number, number, number] = [.75, .9, 1], ft = (m: number) => `${Math.round(m * 3.281)} ft`;
const cupGeo = () => new Kit().lathe([[.026, 0], [.037, .1], [.033, .1], [.024, .006], [0, .006]], { c: '#e9e4da', g: .5 }, 14).geo();

export class Gubby {
  person: Person | null = null; private at = new V(); private mark = bang(); private home = new THREE.Group(); private wells: { p: THREE.Vector3; g: THREE.Group }[] = []; private cups!: THREE.InstancedMesh; private water!: THREE.InstancedMesh; private tray = new Map<string, THREE.Group>(); private mouth: THREE.Mesh; private jet!: THREE.Mesh;
  /** How close the tray is to spilling, 0 to 1. */ slosh = 0; private yaw = 0; private air = false; private fillT = 0; private barkT = 4; private tip = 0; private posed = new Set<Person>(); /** Seconds until he is back on his crate. */ private back = 0; private gulps = 0; private paid = 0;
  private bar = div('ttngas'); private hud = div('ttn'); private stat = div('ttnstat');
  constructor(private M: SideMissions, private st: Stage, private wet: Dust, private pins: Pins) {
    this.bar.append(document.createElement('i')); this.hud.append(div('ttnobj', 'Gubby’s 20 cups'), this.stat, this.bar); this.hud.hidden = true; document.querySelector('#ui')!.append(this.hud); this.mouth = new THREE.Mesh(cupGeo(), KM); this.mouth.visible = false; G.scene.add(this.mouth);
  }
  async init() {
    const T = G.world.T, y = T.at(GUBBY.x, GUBBY.z); this.at.set(GUBBY.x, y, GUBBY.z); const p = await Person.make({ ...LOOK }); p.root.rotation.order = 'YXZ'; this.person = p; p.root.visible = false; G.scene.add(p.root);
    // his corner: a crate to sit on, flattened boxes, a cart with his things, and a low crate where the cups are lined up
    const k = new Kit(), wood = '#8a6a45'; k.box(1.9, .02, 1.15, { p: [.05, .015, .25], r: [0, .12, 0], c: '#a98358', g: .95 }); k.box(1.2, .02, .8, { p: [-.75, .022, -.2], r: [0, -.5, 0], c: '#9b774e', g: .95 });
    for (const x of [-.2, .2]) k.box(.05, .42, .38, { p: [x, .22, 0], c: wood, g: .9 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(.46, .07, .02, { p: [0, .06 + i * .085, s * .2], c: wood, g: .9 }); k.box(.48, .025, .44, { p: [0, .445, 0], c: '#94734c', g: .9 });
    k.box(.8, .3, .5, { p: [1.02, .15, .3], c: '#7d5f3c', g: .9 }); for (let i = 0; i < 4; i++) k.box(.82, .02, .115, { p: [1.02, .31, .11 + i * .125], c: i % 2 ? wood : '#94734c', g: .9 });
    const cx = -1.15, cz = -.35, steel = { c: '#9aa0a6', g: .35, m: .8 }; for (const s of [-1, 1]) for (const e of [-1, 1]) { k.cyl(.05, .05, .03, { p: [cx + s * .24, .05, cz + e * .36], r: [0, 0, Math.PI / 2], c: '#222', g: .8 }); k.cyl(.012, .012, .4, { p: [cx + s * .24, .26, cz + e * .36], ...steel }, 8); }
    k.box(.52, .02, .8, { p: [cx, .16, cz], ...steel }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { k.cyl(.007, .007, .84, { p: [cx + s * .27, .46 + i * .085, cz], r: [Math.PI / 2, 0, 0], ...steel }, 6); k.cyl(.007, .007, .54, { p: [cx, .46 + i * .085, cz + s * .42], r: [0, 0, Math.PI / 2], ...steel }, 6); } for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.cyl(.005, .005, .44, { p: [cx + s * .27, .67, cz - .4 + i * .1], ...steel }, 6); k.box(.52, .015, .82, { p: [cx, .45, cz], ...steel }); k.cyl(.017, .017, .52, { p: [cx, .96, cz + .5], r: [0, 0, Math.PI / 2], c: '#4b2e83', g: .5 }, 8); for (const s of [-1, 1]) k.cyl(.01, .01, .14, { p: [cx + s * .25, .93, cz + .46], r: [1, 0, 0], ...steel }, 6);
    k.sph(.2, { p: [cx - .06, .64, cz - .16], s: [1, .9, 1.1], c: '#2e3a46', g: .9 }); k.sph(.18, { p: [cx + .07, .66, cz + .14], s: [1, .85, 1.2], c: '#5b3a32', g: .95 }); k.rbox(.4, .16, .3, .07, { p: [cx, .86, cz], r: [.1, .4, .1], c: '#5c6b52', g: 1 });
    const m = new THREE.Mesh(k.geo(), KM); m.castShadow = m.receiveShadow = true; this.home.add(m); this.home.position.copy(this.at); this.settle(this.home); G.scene.add(this.home);
    const w = new THREE.CircleGeometry(.032, 14).rotateX(-Math.PI / 2); this.cups = new THREE.InstancedMesh(cupGeo(), KM, CUPS); this.water = new THREE.InstancedMesh(w, new THREE.MeshStandardMaterial({ color: '#7fb4c9', roughness: .08, metalness: .1 }), CUPS); for (const q of [this.cups, this.water]) { q.castShadow = q === this.cups; q.frustumCulled = false; q.count = 0; this.home.add(q); }
    const mt = new THREE.Matrix4(); for (let i = 0; i < CUPS; i++) { const x = .72 + (i % 5) * .15, z = .13 + Math.floor(i / 5) * .115; this.cups.setMatrixAt(i, mt.makeTranslation(x, .321, z)); this.water.setMatrixAt(i, mt.makeTranslation(x, .41, z)); }
    const C = G.R.ColliderDesc; for (const q of WELLS) { const g = this.well(); g.position.set(q.x, T.at(q.x, q.z), q.z); g.rotation.y = Math.atan2(GUBBY.x - q.x, GUBBY.z - q.z); G.scene.add(g); this.wells.push({ p: g.position, g }); G.phys.createCollider(C.cylinder(.5, .2).setTranslation(q.x, g.position.y + .5, q.z)); }
    const s = Math.sin(FACE), c = Math.cos(FACE), solid = (x: number, z: number, a: number, b: number, e: number) => G.phys.createCollider(C.cuboid(a, b, e).setTranslation(this.at.x + x * c + z * s, y + b, this.at.z - x * s + z * c).setRotation({ x: 0, y: Math.sin(FACE / 2), z: 0, w: Math.cos(FACE / 2) })); solid(1.02, .3, .41, .16, .25); solid(cx, cz, .27, .46, .42); solid(0, 0, .24, .5, .22);
    this.jet = new THREE.Mesh(new THREE.CylinderGeometry(.16, .42, 1, 14, 1, true).translate(0, -.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, l: { value: 1 }, uL: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,l,uL;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}void main(){float y=(1.-u.y)*l;float a=n(vec2(u.x*14.,y*1.2-t*26.))*.6+n(vec2(u.x*31.,y*3.-t*40.))*.4;gl_FragColor=vec4(mix(vec3(.55,.75,.85),vec3(1.),a)*uL,(.35+.6*a)*smoothstep(0.,.18,u.y)*.85);\n#include <colorspace_fragment>\n}' })); this.jet.visible = false; this.jet.frustumCulled = false; G.scene.add(this.jet);
  }
  /** Lets his things follow the slope they stand on. */
  private settle(g: THREE.Group) { const T = G.world.T, p = g.position, e = 1.1, n = new V(T.at(p.x - e, p.z) - T.at(p.x + e, p.z), e * 2, T.at(p.x, p.z - e) - T.at(p.x, p.z + e)).normalize(); g.quaternion.setFromUnitVectors(new V(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), FACE)); }
  /** A drinking fountain in UW purple, with its stream of water. */
  private well() {
    const k = new Kit(), g = new THREE.Group(), metal = { c: '#b9bec2', g: .25, m: .85 }; k.cyl(.2, .24, .08, { p: [0, .04, 0], c: '#8d8a84', g: .9 }, 20); k.cyl(.12, .16, .74, { p: [0, .43, 0], c: '#4b2e83', g: .45, m: .2 }, 18); k.lathe([[.1, .76], [.17, .8], [.24, .9], [.25, .95], [.225, .95], [.19, .875], [0, .85]], metal, 26); k.cyl(.014, .014, .16, { p: [0, .95, -.15], r: [.4, 0, 0], ...metal }, 8); k.cyl(.03, .03, .02, { p: [0, .7, .135], r: [Math.PI / 2, 0, 0], c: '#e8c547', g: .4, m: .4 }, 12); const m = new THREE.Mesh(k.geo(), KM); m.castShadow = m.receiveShadow = true; g.add(m);
    const pts = Array.from({ length: 9 }, (_, i) => { const u = i / 8; return new V(0, 1.02 + u * .34 - u * u * .47, -.12 + u * .2); }), arc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .011, 6), new THREE.MeshStandardMaterial({ color: '#bfe3f2', roughness: .05, transparent: true, opacity: .8 })); g.add(arc); g.userData.arc = arc; return g;
  }
  get s(): GubbyState | null { return this.M.s.gubby; }
  get me() { return this.M.mine === 'gubby' ? this.s!.team.find(p => p.id === this.M.id) : undefined; }
  /** Seconds until a fountain that was emptied runs again. */
  private tired(i: number) { const w = this.s?.wells[i]; return w && !w[0] ? Math.max(0, Math.ceil((w[1] - this.M.now) / 1000)) : 0; }

  prompts(L: Prompt[]) {
    const P = G.player, p = P.p; if (P.mode !== 'foot' || !this.person?.root.visible) return; const d = Math.hypot(p.x - this.at.x, p.z - this.at.z), me = this.me, s = this.s;
    if (d < REACH - 1.4 && s?.phase !== 'win') { if (me) { if (me.c) L.push({ label: `Give Gubby ${me.c === 1 ? 'the cup' : `${me.c} cups`}`, go: () => void this.give(), d: -1 }); } else if (!this.M.mine) L.push({ label: s ? 'Help Gubby' : 'Talk to Gubby', go: () => void this.talk(), d: -.6 }); }
    if (me && s?.phase === 'run') WELLS.forEach((w, i) => { if (Math.hypot(p.x - w.x, p.z - w.z) < 2.4 && me.c < TRAY && !this.tired(i) && this.fillT <= 0) L.push({ label: `Fill a cup (${me.c}/${TRAY})`, go: () => void this.fill(i), d: -1 }); });
  }
  private async talk() {
    if (this.M.mine) return; if (this.s) { this.M.join('gubby'); return; } const P = G.player; P.face(this.at.x, this.at.z); G.game.scene = true;
    const c = await G.ui.dialogue(G.s.stats.gubby ? ['them|I’m thirsty again. 20 more cups?'] : ['them|I’m Gubby. I need 20 cups of water.', 'them|There are drinking fountains all around here. Walk, don’t run. It spills.'], 'Gubby', ['I’ll get them', 'Not now']); G.game.scene = false;
    if (c === 0) await this.M.start('gubby');
  }
  private async fill(i: number) { this.fillT = .75; if (!await this.M.op({ k: 'gubby', op: 'fill', i })) return; G.snd.water('pour'); const w = this.wells[i].p; this.wet.burst(w.x, w.y + 1.1, w.z, 10, .7, { s: .04, e: .02, T: .5, c: WET, a: .8, g: 5 }, .6); G.player.face(w.x, w.z); }
  private async give() { if (!await this.M.op({ k: 'gubby', op: 'give' })) return; const left = CUPS - (this.s?.cups ?? CUPS); this.slosh = 0; G.snd.ui('found'); if (left > 0) G.ui.bark(this.person!.root, `${left} to go.`); }
  private spill(n: number) { const me = this.me; if (!me?.c) return; n = Math.min(n, me.c); void this.M.op({ k: 'gubby', op: 'spill', n }); G.snd.water('spill'); const p = G.player.p, y = G.player.yaw; this.wet.burst(p.x + Math.sin(y) * .45, p.y + 1.15, p.z + Math.cos(y) * .45, 12 * n, 1.7, { s: .06, e: .03, T: .7, c: WET, a: .85, g: 9 }, 1.2); }

  /** The player has just joined. */
  begin() { this.slosh = 0; this.tip = 12; G.snd.ui('mission'); }
  /** Out of the mission. Skipping the ending still pays. */
  end() { this.hud.hidden = true; this.slosh = 0; this.st.close(); if (this.ending) { this.back = 12; this.reward(this.ending); } this.ending = 0; }
  private ending = 0;
  private reward(seed: number) { if (this.paid === seed) return; this.paid = seed; const c = G.s.stats; c.gubby = (c.gubby ?? 0) + 1; const won = G.econ.reward('gubby', '', "Gubby's 20 Cups"); G.snd.roy('fanfare'); G.ui.banner('Gubby is full', `+$${won.money} and ${won.xp} XP`); void G.game.save(); }

  /** Running shakes the tray, walking settles it. Falls, flips, wall runs and wheels lose every cup. */
  private carry(dt: number) {
    const P = G.player, me = this.me!, turn = Math.abs(angDiff(this.yaw, P.yaw)) / Math.max(dt, .001), y = P.yaw; this.yaw = y; if (!me.c) { this.slosh = Math.max(0, this.slosh - dt); this.air = !P.ground; return; }
    if (G.rag.down || P.mode === 'vehicle' || P.flip.on || P.wr.k > .1 || G.ss.flying) { this.spill(TRAY); this.slosh = 0; return; }
    const sp = P.mode === 'foot' ? P.speed : 0; let d = sp > 5 ? .5 + (sp - 5) * .12 : sp > 2.2 ? (.42 - this.slosh) * .9 : -.55; if (sp > 1) d += Math.min(.5, Math.max(0, turn - 2.2) * .09); this.slosh = Math.max(0, this.slosh + d * dt); if (this.air && P.ground) this.slosh += .38; this.air = !P.ground;
    if (this.slosh > .6 && Math.random() < dt * 9) this.wet.add({ x: P.p.x + Math.sin(y) * .45, y: P.p.y + 1.2, z: P.p.z + Math.cos(y) * .45, vx: Math.random() - .5, vy: 1.4, vz: Math.random() - .5, s: .04, e: .02, T: .6, c: WET, g: 9 });
    if (this.slosh >= 1) { this.spill(1); this.slosh = .45; }
  }
  private trayOf(id: string) {
    let g = this.tray.get(id); if (g) return g; g = new THREE.Group(); const m = new THREE.Mesh(new Kit().rbox(.4, .018, .28, .008, { c: '#7a5b3a', g: .7 }).geo(), KM); m.castShadow = true; g.add(m);
    for (let i = 0; i < TRAY; i++) { const c = new THREE.Group(), a = new THREE.Mesh(this.cups.geometry, KM), b = new THREE.Mesh(this.water.geometry, this.water.material); a.castShadow = true; b.position.y = .088; c.add(a, b); c.position.set((i % 2 - .5) * .17, .01, (Math.floor(i / 2) - .5) * .13); g.add(c); } G.scene.add(g); this.tray.set(id, g); return g;
  }
  private drawTray(id: string, p: Person, c: number, sl: number) { const g = this.trayOf(id), r = p.root, y = r.rotation.y, k = p.look.h ?? 1; g.visible = true; this.posed.add(p); holdTray(p); g.position.set(r.position.x + Math.sin(y) * .4, r.position.y + 1.1 * k, r.position.z + Math.cos(y) * .4); g.rotation.set(Math.cos(G.t * 7.4) * sl * .12, y, Math.sin(G.t * 9) * sl * .16, 'YXZ'); for (let i = 0; i < TRAY; i++) g.children[i + 1].visible = i < c; }

  /** Trays in everybody's hands. Runs after the other players have moved, or their own animation would win. */
  trays() {
    const p = this.person; if (!p) return; const P = G.player, s = this.s, away = G.royale.on || G.titan.air;
    const keep = new Set<Person>(), shown = new Set<string>(); if (s?.phase === 'run' && !away) for (const t of s.team) if (t.c) { const mine = t.id === this.M.id, o = mine ? null : G.others.map.get(t.id), b = mine ? P.person : o?.person, q = o?.s; if (!b || (mine ? P.mode !== 'foot' || G.rag.down || P.wr.k > .02 || P.flip.on || P.first : !q || q.mode !== 'foot' || q.body || !!q.wall || !!q.flip || !b.root.visible)) continue; this.drawTray(t.id, b, t.c, mine ? this.slosh : .1); keep.add(b); shown.add(t.id); }
    for (const [id, g] of this.tray) if (!shown.has(id)) g.visible = false; for (const b of this.posed) if (!keep.has(b) && b !== p) { endPose(b); this.posed.delete(b); }
  }
  update(dt: number) {
    const p = this.person; if (!p) return; const P = G.player, s = this.s, d = Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z), away = G.royale.on || G.titan.air; this.fillT -= dt; this.back -= dt;
    const near = !away && d < 240; this.home.visible = near; this.wells.forEach((w, i) => { w.g.visible = !away && Math.hypot(P.p.x - w.p.x, P.p.z - w.p.z) < 260; (w.g.userData.arc as THREE.Mesh).visible = !this.tired(i); });
    const win = s?.phase === 'win' ? (this.M.now - s.at) / 1000 : -1; if (win > 17) this.back = 12; if (win < 0 || win > 17 || away) this.rest(dt, near, s); else this.show(win, dt);
    this.mark.visible = near && !s && !this.M.mine && this.back <= 0; if (this.mark.visible) this.mark.position.set(this.at.x, this.at.y + 2 + Math.sin(G.t * 3) * .08, this.at.z);
    const me = this.me; this.hud.hidden = !me || s!.phase !== 'run' || G.ui.paused; if (!me || s!.phase !== 'run') return; this.carry(dt); this.tip -= dt;
    const i = this.bar.firstChild as HTMLElement, hot = this.slosh > .7; this.bar.style.visibility = me.c ? '' : 'hidden'; i.style.width = `${Math.min(100, this.slosh * 100)}%`; i.style.background = hot ? '#ff5a4a' : '#7fc7e8'; this.stat.textContent = `${s!.cups} of ${CUPS} delivered  ·  ${me.c} on your tray${me.c && hot ? '  ·  Slow down' : this.tip > 0 ? '  ·  Running spills' : ''}`;
    const v = new V(); if (me.c) this.pins.put('gubby', v.copy(this.at).setY(this.at.y + 1.9), `Gubby ${ft(d)}`, 'gold'); if (me.c < TRAY) WELLS.forEach((w, j) => { const q = this.wells[j].p, wait = this.tired(j); this.pins.put('w' + j, v.copy(q).setY(q.y + 1.6), wait ? `Empty ${wait}s` : `Water ${ft(Math.hypot(P.p.x - w.x, P.p.z - w.z))}`, wait ? 'dim' : 'blue', !wait); });
  }
  /** Sitting on his crate, watching whoever comes near. */
  private rest(dt: number, near: boolean, s: GubbyState | null) {
    const p = this.person!, r = p.root, P = G.player.p; r.visible = near && this.back <= 0; this.jet.visible = this.mouth.visible = false; this.cups.count = this.water.count = s?.phase === 'run' ? s.cups : 0; if (!r.visible) return; const want = clamp(angDiff(FACE, Math.atan2(P.x - this.at.x, P.z - this.at.z)), -.6, .6), d = Math.hypot(P.x - this.at.x, P.z - this.at.z);
    if (this.posed.delete(p)) endPose(p); p.play('Sitting_Idle_Loop'); p.setLod(d < 16 ? 0 : 1); r.position.copy(this.at); r.rotation.set(0, r.rotation.y + angDiff(r.rotation.y, FACE + want) * damp(3, dt), 0); p.update(dt);
    if ((this.barkT -= dt) < 0 && !s && !this.M.mine && d < 14 && G.player.mode === 'foot' && !G.game.scene && !G.ui.blocking) { this.barkT = 30; G.ui.bark(r, 'Hey. Got any water?'); G.snd.voice(.85, 18); }
  }
  /** The ending. t: seconds since the last cup arrived. Everyone on campus sees him do it; the team also gets the camera. */
  private show(t: number, dt: number) {
    const p = this.person!, r = p.root, st = this.st, W = this.wet, a = this.at, f = new V(Math.sin(FACE), 0, Math.cos(FACE)), side = new V(f.z, 0, -f.x), inIt = this.M.mine === 'gubby', P = G.player; if (inIt) this.ending = this.s!.seed; if (inIt && t < 16) { if (!st.live && P.mode === 'vehicle') G.veh.leave(true); st.open(t); } r.visible = true; p.setLod(0);
    // twenty cups, each faster than the one before
    const n = CUPS * (Math.min(t, 5.2) / 5.2) ** 2.1, drunk = Math.min(CUPS, Math.floor(n)); if (t < .4) this.gulps = 0; if (drunk > this.gulps) { G.snd.water('gulp'); this.gulps = drunk; } this.cups.count = this.water.count = CUPS - drunk;
    const pt = part(t, 6.9, 11.2), fly = (k: number) => { const q = new V().lerpVectors(a, POOL, k * k * k * (k * (k * 6 - 15) + 10)); q.y = lerp(a.y, POOL.y, k); q.y += Math.sin(k * Math.PI) ** .8 * 46; return q; };
    if (t < 6.9) {
      const stand = t > 5.2, rum = part(t, 5.4, 6.9) ** 2; p.play(stand ? 'Idle_Loop' : 'Sitting_Idle_Loop', .25); r.position.copy(a); if (stand) r.position.addScaledVector(f, .42); r.rotation.set(0, FACE, 0); r.position.x += Math.sin(t * 71) * .025 * rum; r.position.z += Math.cos(t * 63) * .025 * rum; p.update(dt);
      this.drink(p, f, side, stand ? 0 : Math.sin(Math.min(1, n % 1 * 1.15) * Math.PI)); if (stand && Math.random() < rum) W.burst(r.position.x, a.y + .2, r.position.z, 2, 1.2, { s: .08, e: .1, T: .5, c: WET, a: .6, g: 4 });
    } else if (t < 11.2) {
      this.mouth.visible = false; const q = fly(ease(pt) * .5 + pt * .5), g = fly(Math.min(1, pt + .02)).sub(fly(pt)).normalize(); if (this.posed.delete(p)) endPose(p); p.play('Swim_Idle_Loop', .15, 2.2); r.position.copy(q); r.rotation.set(clamp(.7 - g.y * .9, -.5, 1.5), Math.atan2(POOL.x - a.x, POOL.z - a.z) + pt * 9, 0); p.update(dt);
      for (let i = 0; i < 5; i++) W.add({ x: q.x, y: q.y + .1, z: q.z, vx: (Math.random() - .5) * 2.4, vy: -9 - Math.random() * 8, vz: (Math.random() - .5) * 2.4, s: .22, e: .5, T: 1.2, c: WET, a: .7, g: 9 });
    } else { const k = t - 11.2; p.play('Swim_Idle_Loop', .4, .6); r.position.set(POOL.x, POOL.y + .17 + Math.sin(t * 1.9) * .04 - Math.max(0, .5 - k) * 1.4, POOL.z); r.rotation.set(-1.35, FACE + t * .12, 0); p.update(dt); if (k < .8) W.burst(POOL.x, POOL.y, POOL.z, 9, 7, { s: .25, e: .55, T: 1.5, c: [.82, .94, 1], a: .8, g: 10 }, 9 * (1 - k)); }
    // the water he flies on
    this.jet.visible = t >= 6.9 && t < 11; if (this.jet.visible) { const len = Math.min(30, r.position.y - G.world.T.at(r.position.x, r.position.z) + .3), u = (this.jet.material as THREE.ShaderMaterial).uniforms, w = 1 + len * .05; this.jet.position.copy(r.position); this.jet.scale.set(w, Math.max(.2, len), w); this.jet.rotation.set((POOL.z - a.z) * -.0022, 0, (POOL.x - a.x) * .0022); u.t.value = t; u.l.value = len; u.uL.value = 1 - G.world.sky.night * .75; }
    st.at(5.3, t, () => G.snd.water('rumble')); st.at(6.9, t, () => { G.snd.water('geyser'); if (inIt) st.shake = 1; }); st.at(11.2, t, () => { G.snd.water('plunge'); if (inIt) st.shake = .9; }); if (!inIt) { st.tick(t); return; }
    const head = a.clone().add(new V(0, 1.15, 0)), from = (k: number, u: number, s: number) => a.clone().addScaledVector(f, k).addScaledVector(side, s).setY(a.y + u), q = r.position;
    if (t < 3) st.shot(from(lerp(3.1, 2.4, part(t, 0, 3)), 1.25, 1.5), head.clone().addScaledVector(side, .35).setY(a.y + .85), 40); else if (t < 5.2) st.shot(from(1.35, 1.2, .55), head, 34); else if (t < 6.9) st.shot(from(3.6 - part(t, 5.2, 6.9) * .6, .55, -.9), from(.4, 1.1, 0), 46);
    else if (t < 7.75) { st.shot(from(8, .5, 4), q.clone().add(new V(0, 1, 0)), 50); st.shake = Math.max(st.shake, .25); } else if (t < 10.2) st.shot(q.clone().addScaledVector(new V(POOL.z - a.z, 0, a.x - POOL.x).normalize(), 15).add(new V(0, 5, 0)), q.clone(), 52);
    else if (t < 13) st.shot(new V(POOL.x + 4, POOL.y + 2.1, POOL.z - 33), new V(q.x, Math.max(POOL.y + 2.5, q.y), q.z), 44); else st.shot(new V(POOL.x + 2.4 - part(t, 13, 16) * .6, POOL.y + 1.7, POOL.z - 3.4), new V(POOL.x, POOL.y + .1, POOL.z), 42);
    st.lines(t, [[.3, 2.6, 'Gubby', 'Finally.'], [5.4, 6.8, 'Gubby', 'Uh oh.'], [13.2, 15.6, 'Gubby', 'Much better.']]); st.tick(t);
    if (t >= 16 && st.live) { st.close(); this.reward(this.s!.seed); }
  }
  /** Cup to mouth and back. k: 0 on the knee, 1 drinking. */
  private drink(p: Person, f: THREE.Vector3, side: THREE.Vector3, k: number) {
    this.mouth.visible = k > 0; if (!k) return; this.posed.add(p); armPose(p, B => {
      const h = B.Head.getWorldPosition(new V()), knee = this.at.clone().addScaledVector(f, .42).setY(this.at.y + .68), cup = new V().lerpVectors(knee, h.addScaledVector(f, .17).add(new V(0, .02, 0)), ease(k));
      limb(B.upperarm_r, B.lowerarm_r, B.hand_r, cup.clone().addScaledVector(side, -.1).add(new V(0, -.1, 0)), new V(0, -1, 0).addScaledVector(side, -.8)); grip(p, 'r', .9); this.mouth.position.copy(cup).y -= .04; this.mouth.rotation.set(-1.1 * ease(k), FACE, 0, 'YXZ');
    });
  }
  camera(dt: number) { return this.st.camera(dt); }
  marks(): [number, number, string][] { return !this.person || G.royale.on || G.titan.on ? [] : [[this.at.x, this.at.z, 'Gubby'], ...(this.me ? this.wells.map(w => [w.p.x, w.p.z, 'Water'] as [number, number, string]) : [])]; }
}
