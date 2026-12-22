/** Peaks and Professors: a student and a professor have beef by Red Square, the club takes them both up Mount Pilchuck, and at the fire lookout they make up.
 * Peaks and Professors is a real UW student club that takes students hiking with professors; its crest is the club's own (see NOTICE.md). The two who argue are invented.
 * Anyone on campus can join while the van is still loading or while the team is on the trail. The rules live in server/mission.js. */
import * as THREE from 'three';
import { G, lerp } from '../core/ctx';
import { Person, randomLook, type Look } from '../npc/chars';
import { Kit, KM } from '../world/kit';
import { BEATS, BEAT_MS, BOOTH, HIKE_IN_MS, LOOKOUT, TOP_MS, type PilchuckState } from '../../server/mission.js';
import type { Prompt } from '../game/game';
import { bang, div, ease, part, type Pins, type Stage } from './kit';
import { Peak } from './peak';
import type { SideMissions } from './missions';

const V = THREE.Vector3, IN = HIKE_IN_MS / 1000, BEAT = BEAT_MS / 1000, TOP = TOP_MS / 1000, DRIVE = 20.4, ARRIVE = 30.2;
/** The table faces Red Square. */
const FACE = Math.atan2(-285.8 - BOOTH.x, 218.6 - BOOTH.z), F = new V(Math.sin(FACE), 0, Math.cos(FACE)), SIDE = new V(F.z, 0, -F.x);
const KAI = 'Kai', PROF = 'Prof. Lindqvist', PRIYA = 'Priya';
const ft = (m: number) => `${Math.round(m * 3.281).toLocaleString()} ft`, mi = (m: number) => `${(m / 1609.34).toFixed(1)} mi`;
/** Far landmarks seen from the lookout: name, where, and how high the survey says. */
const VIEWS: [string, number, number, number][] = [['Mount Rainier', 42359, 88956, 4392], ['Mount Baker', 34956, -124802, 3286], ['Glacier Peak', 88246, -52005, 3213], ['Puget Sound', 4196, -36389, 0], ['Olympic Mountains', -105366, -15941, 2432]];

type Who = 'kai' | 'prof' | 'priya';
export class Pilchuck {
  peak = new Peak(); private npc: Record<Who, Person | null> = { kai: null, prof: null, priya: null }; private booth = new THREE.Group(); private at = new V(); private mark = bang();
  private hud = div('ttn'); private stat = div('ttnstat'); private tip = div('ttntip'); private paid = 0; private asked = false; private first = false; private safe = new V();
  /** How far along the trail the club has walked. */ private walk = 0; private mine = 0; private seen = -1; private beatOn = -1; private hold = new V(); private holdYaw = 0; private sendT = 0; private homeT = 0; private going = false; private reachT = 0;
  constructor(private M: SideMissions, private st: Stage, private pins: Pins) {
    this.hud.append(div('ttnobj', 'Hike to the Mount Pilchuck lookout'), this.stat); const ui = document.querySelector('#ui')!; ui.append(this.hud, this.tip); this.hud.hidden = this.tip.hidden = true;
    // on the mountain no shot may sit inside a slope
    const shot = st.shot.bind(st); st.shot = (p: THREE.Vector3, t: THREE.Vector3, fov: number) => { if (this.peak.on) { p.y = Math.max(p.y, this.peak.ground(p.x, p.z) + 1.1); this.peak.focus(t); } return shot(p, t, fov); };
    st.pitch.set(PRIYA, 1.3); st.pitch.set(KAI, .95); st.pitch.set(PROF, .72);
  }
  async init() {
    const y = G.world.T.at(BOOTH.x, BOOTH.z); this.at.set(BOOTH.x, y, BOOTH.z);
    const look = (s: number, o: Partial<Look>, formal = false): Look => ({ ...randomLook(s, formal), ...o });
    const [kai, prof, priya] = await Promise.all([Person.make(look(41, { shape: 'm0', tint: '#4b2e83', pant: '#2d3440', hairTint: '#2a1d14', h: 1 })), Person.make(look(93, { shape: 'm1', tint: '#7d6a4f', pant: '#4a4238', hairTint: '#b9b9bd', h: 1.02 }, true)), Person.make(look(17, { shape: 'f0', tint: '#e8c547', pant: '#3b3f46', h: .95 }))]);
    this.npc = { kai, prof, priya }; for (const p of [kai, prof, priya]) { p.root.rotation.order = 'YXZ'; p.root.visible = false; G.scene.add(p.root); }
    // the club's table: a folding table, the banner with their crest, a sign-up sheet and two packs
    const k = new Kit(), steel = { c: '#7d8288', g: .4, m: .7 }; k.box(1.8, .04, .75, { p: [0, .74, 0], c: '#e9e6df', g: .6 }); for (const s of [-1, 1]) for (const e of [-1, 1]) k.cyl(.02, .02, .74, { p: [s * .82, .37, e * .3], ...steel }, 8); k.box(1.82, .5, .02, { p: [0, .48, .37], c: '#4b2e83', g: .8 });
    for (const s of [-1, 1]) { k.cyl(.025, .025, 3.15, { p: [s * 1.12, 1.575, -1.45], ...steel }, 8); k.cyl(.16, .2, .05, { p: [s * 1.12, .025, -1.45], ...steel }, 10); } k.box(.3, .02, .4, { p: [.4, .77, .05], c: '#f4f1ea', g: .9 }); k.rbox(.32, .5, .22, .06, { p: [-.55, .99, -.05], c: '#c9802b', g: .9 }); k.rbox(.28, .45, .2, .06, { p: [1.2, .23, -.1], c: '#2f5b46', g: .9 });
    const m = new THREE.Mesh(k.geo(), KM); m.castShadow = m.receiveShadow = true; this.booth.add(m);
    const tex = new THREE.TextureLoader().load('assets/tex/pnp_logo.webp'); tex.colorSpace = THREE.SRGBColorSpace; const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#4b2e83'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#e8c547'; x.fillRect(0, 470, 1024, 42); x.fillStyle = '#fff'; x.font = '800 70px system-ui'; x.textAlign = 'left'; x.fillText('Hike with', 470, 180); x.fillText('a professor', 470, 260); x.font = '600 40px system-ui'; x.fillStyle = '#e8c547'; x.fillText('Next trip: Mount Pilchuck', 470, 360); x.font = '30px system-ui'; x.fillStyle = '#ddd'; x.fillText('No car? No problem.', 470, 420);
    const bt = new THREE.CanvasTexture(c); bt.colorSpace = THREE.SRGBColorSpace; const ban = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), new THREE.MeshStandardMaterial({ map: bt, roughness: .8 })); ban.position.set(0, 2.55, -1.47); this.booth.add(ban); const back = new THREE.Mesh(ban.geometry, new THREE.MeshStandardMaterial({ color: '#3a2468', roughness: .85 })); back.position.set(0, 2.55, -1.475); back.rotation.y = Math.PI; this.booth.add(back);
    const crest = new THREE.Mesh(new THREE.PlaneGeometry(.92, .92), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .1, roughness: .7 })); crest.position.set(-.57, 2.55, -1.455); this.booth.add(crest);
    const crest2 = crest.clone(); crest2.position.set(0, .5, .385); crest2.scale.setScalar(.42); this.booth.add(crest2);
    this.booth.position.copy(this.at); this.booth.rotation.y = FACE; G.scene.add(this.booth); const q = Math.sin(FACE / 2), w = Math.cos(FACE / 2); G.phys.createCollider(G.R.ColliderDesc.cuboid(.92, .4, .4).setTranslation(this.at.x, y + .4, this.at.z).setRotation({ x: 0, y: q, z: 0, w }));
  }
  get s(): PilchuckState | null { return this.M.s.pilchuck; }
  get inIt() { return this.M.mine === 'pilchuck'; }
  /** Up on the mountain or in one of its scenes: no autosave, no edge of campus, no fast travel. */
  get away() { return this.peak.on; }
  get busy() { return this.st.live; }
  private get slot() { return Math.max(0, this.s?.team.findIndex(t => t.id === this.M.id) ?? 0); }
  /** Where the club and the team stand around the table. */
  private spot(w: Who | number) { const o = this.at.clone(); if (w === 'priya') o.addScaledVector(F, -.85); else if (w === 'kai') o.addScaledVector(F, 1.9).addScaledVector(SIDE, 1.25); else if (w === 'prof') o.addScaledVector(F, 1.9).addScaledVector(SIDE, -1.25); else { const i = w as number; o.addScaledVector(F, 3.7 + Math.floor(i / 5) * 1.2).addScaledVector(SIDE, ((i % 5) - 2) * 1.1); } o.y = G.world.T.at(o.x, o.z); return o; }
  /** Around the trailhead kiosk, looking up the trail. */
  private head(w: Who | number) { const P = this.peak, s = typeof w === 'number' ? 2 + Math.floor(w / 4) * -1.6 : w === 'priya' ? 6 : w === 'prof' ? 4.6 : 4.4, side = typeof w === 'number' ? ((w % 4) - 1.5) * 1.3 : w === 'prof' ? .9 : w === 'kai' ? -.9 : 0, p = P.point(s), a = P.heading(s); p.x += Math.cos(a) * side; p.z -= Math.sin(a) * side; p.y = P.ground(p.x, p.z); return { p, yaw: a }; }

  prompts(L: Prompt[]) {
    const P = G.player; if (P.mode !== 'foot') return; const s = this.s;
    if (!this.away) { if (Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z) > 3.4 || this.M.mine || s?.phase === 'win') return; L.push({ label: s ? 'Join the Pilchuck hike' : 'Talk to Peaks and Professors', go: () => void this.talk(), d: -.8 }); return; }
    if (!this.inIt || !s) return; if (s.phase === 'hike' && Math.hypot(P.p.x - this.peak.lot.x, P.p.z - this.peak.lot.z) < 5) L.push({ label: 'Ride the van back to campus', go: () => this.M.leave(), d: -.5 });
    else if (s.phase === 'win' && this.M.now - s.at > TOP_MS) L.push({ label: 'Head back to campus', go: () => this.M.leave(), d: 9 });
  }
  private async talk() {
    if (this.M.mine) return; if (this.s) { this.M.join('pilchuck'); return; } const P = G.player; P.face(this.at.x, this.at.z); G.game.scene = true;
    const c = await G.ui.dialogue(G.s.stats.pilchuck ? ['them|Back for more? Same trail, same two. Somehow they found new things to argue about.'] : ['them|Hi! I’m Priya, trip lead with Peaks and Professors. We take students hiking with professors.', 'them|Right now I have a student and a professor who will not stop arguing. I’m taking them both up Mount Pilchuck to the old fire lookout.', 'them|It’s an hour’s drive and 2,300 feet of climbing. Want to come? Bring friends.'], PRIYA, ['Let’s go', 'Not now']); G.game.scene = false;
    if (c === 0) await this.M.start('pilchuck');
  }

  // ---------------- the player's body
  private take() { const P = G.player; if (P.mode !== 'busy') { if (G.veh.cur) G.veh.leave(true); if (P.mode === 'sit') P.stand(); this.first = P.first; this.safe.copy(P.p); } P.first = false; P.mode = 'busy'; P.speed = 0; P.col.setEnabled(false); }
  private put(to: THREE.Vector3, yaw: number) { const P = G.player; this.peak.update(to, to); P.mode = 'foot'; P.col.setEnabled(true); P.first = this.first; P.person.root.visible = true; P.person.root.rotation.set(0, yaw, 0); P.teleport(to.x, to.y + .05, to.z, yaw); P.cy = yaw + Math.PI; P.cp = .12; }
  private stand(p: Person | null, at: THREE.Vector3, yaw: number, clip: string, dt: number) { if (!p) return; p.root.visible = true; p.root.position.copy(at); p.root.rotation.set(0, yaw, 0); p.play(clip, .3); p.setLod(at.distanceTo(G.cam.position) < 25 ? 0 : 1); p.update(dt); }
  private hide() { for (const p of Object.values(this.npc)) if (p) p.root.visible = false; this.peak.van.visible = false; }
  private async home() { if (this.going) return; this.going = true; try { await G.ui.fade(true); this.st.close(); this.hide(); this.peak.leave(); const o = this.spot(2 + (this.slot % 3)); this.put(o, FACE + Math.PI); G.player.unsink(); await G.ui.fade(false); G.input.lock(); } finally { this.going = false; } }

  begin() { void this.peak.load(); this.seen = this.s?.beat ?? -1; this.beatOn = -1; this.asked = false; G.snd.ui('mission'); if (this.s?.phase === 'hike') this.late(); }
  /** Someone who joins once the team is on the trail catches the next van up. */
  private late() { if (this.going) return; this.going = true; void (async () => { try { await this.peak.load(); if (!this.inIt || this.peak.on) return; await G.ui.fade(true); this.take(); this.peak.enter(); this.peak.jump(); const h = this.head(this.slot); this.walk = Math.max(this.walk, 8); this.put(h.p, h.yaw); await G.ui.fade(false); G.input.lock(); G.ui.banner('Mount Pilchuck', 'The van dropped you at the trailhead'); } finally { this.going = false; } })(); }
  end() { this.hud.hidden = this.tip.hidden = true; this.st.close(); if (this.peak.on || G.player.mode === 'busy') void this.home(); else this.hide(); }

  update(dt: number) {
    const s = this.s, P = G.player, now = this.M.now, near = !this.away && Math.hypot(P.p.x - this.at.x, P.p.z - this.at.z) < 220 && !G.royale.on && !G.titan.on; this.booth.visible = near;
    this.mark.visible = near && !s && !this.M.mine; if (this.mark.visible) this.mark.position.set(this.at.x - F.x * .85, this.at.y + 2.25 + Math.sin(G.t * 3) * .08, this.at.z - F.z * .85);
    this.peak.update(G.cam.position, P.p);
    { const w = G.world, up = this.away ? 1 : 0; w.sky.thin += ((this.away ? .25 : 1) - w.sky.thin) * Math.min(1, dt * 2); if (up) w.far.clear = Math.max(w.far.clear, .25); else if (w.sky.thin > .99) w.sky.thin = 1; }
    if (!this.inIt || !s) { if (!this.away) this.idle(dt, near, s); this.hud.hidden = this.tip.hidden = true; return; }
    if (s.phase === 'intro') { const t = IN - (s.runAt - now) / 1000; this.intro(Math.max(0, t), dt); if (G.input.down.has(G.input.keys.jump) || G.input.pad.on && G.input.raw('jump')) { const me = s.team.find(m => m.id === this.M.id); if (me && !me.skip && t > 1.5 && !this.asked) { this.asked = true; void this.M.op({ k: 'pilchuck', op: 'skip' }); } } else this.asked = false; }
    else if (s.phase === 'hike') this.hike(dt, s, now); else if (s.phase === 'win') this.summit(Math.max(0, (now - s.at) / 1000), dt);
  }
  /** The table on an ordinary day: Priya behind it, and the two of them arguing in front. */
  private idle(dt: number, near: boolean, s: PilchuckState | null) {
    const N = this.npc; if (!near || s && s.phase !== 'intro') { this.hide(); return; } const t = G.t % 12;
    this.stand(N.priya, this.spot('priya'), FACE, 'Idle_Loop', dt); this.stand(N.kai, this.spot('kai'), FACE - Math.PI / 2 - .5, t < 6 ? 'Idle_Talking_Loop' : 'Idle_No_Loop', dt); this.stand(N.prof, this.spot('prof'), FACE + Math.PI / 2 + .5, t < 6 ? 'Idle_FoldArms_Loop' : 'Idle_Talking_Loop', dt);
    if ((this.homeT -= dt) < 0 && Math.hypot(G.player.p.x - this.at.x, G.player.p.z - this.at.z) < 12 && !G.game.scene && !G.ui.blocking && N.kai && N.prof) { this.homeT = 14; const L: [Person, string][] = [[N.kai, 'Rocks are not a personality.'], [N.prof, 'Rocks are older than your opinions.'], [N.kai, 'That’s not even an argument!'], [N.prof, 'Neither was your essay.']]; const [p, l] = L[Math.floor(G.t / 14) % L.length]; G.ui.bark(p.root, l); G.snd.voice(p === N.prof ? .72 : .95, l.length); }
  }

  // ---------------- campus, the drive and the trailhead
  private intro(t: number, dt: number) {
    const st = this.st, P = G.player, N = this.npc, i = this.slot; if (!st.live) { this.take(); this.hud.hidden = true; } st.open(t); this.tip.hidden = t < 1.5; this.tip.textContent = this.s!.team.find(m => m.id === this.M.id)?.skip ? 'Waiting for the others' : `${G.input.label('jump')} to skip`;
    if (t < DRIVE - .6) { // Red Square
      const me = this.spot(i); P.carry(me.x, me.y, me.z); P.yaw = FACE + Math.PI; P.person.root.visible = true; P.person.root.position.copy(me); P.person.root.rotation.set(0, FACE + Math.PI, 0); P.person.play('Idle_Loop', .3);
      const k = this.spot('kai'), q = this.spot('prof'), r = this.spot('priya'), talkK = (t > .8 && t < 4.4) || (t > 7.6 && t < 10.8), talkP = (t > 4.4 && t < 7.6) || (t > 10.8 && t < 13.6);
      this.stand(N.kai, k, FACE - Math.PI / 2 - .4, talkK ? 'Idle_Talking_Loop' : t > 13.6 ? 'Idle_Loop' : 'Idle_No_Loop', dt); this.stand(N.prof, q, FACE + Math.PI / 2 + .4, talkP ? 'Idle_Talking_Loop' : 'Idle_FoldArms_Loop', dt); this.stand(N.priya, r.clone().addScaledVector(F, t > 13.6 ? lerp(0, 1.3, ease(part(t, 13.6, 14.8))) : 0).addScaledVector(SIDE, t > 13.6 ? .7 * ease(part(t, 13.6, 14.8)) : 0), FACE + (t > 16.8 ? .4 : 0), t > 13.6 && t < 14.8 ? 'Walk_Loop' : t > 14.8 && t < 16.6 ? 'Idle_Talking_Loop' : t > 16.8 && t < 18 ? 'Emote_Wave' : 'Idle_Loop', dt);
      const mid = k.clone().lerp(q, .5).setY(k.y + 1.45), a = this.at;
      if (t < 1.4) st.shot(a.clone().addScaledVector(F, 11 - t).addScaledVector(SIDE, 4).setY(a.y + 2.6), a.clone().setY(a.y + 1.4), 48);
      else if (t < 7.6) st.shot(t < 4.4 ? q.clone().addScaledVector(SIDE, -1.1).addScaledVector(F, .5).setY(q.y + 1.65) : k.clone().addScaledVector(SIDE, 1.1).addScaledVector(F, .5).setY(k.y + 1.65), (t < 4.4 ? k : q).clone().setY(k.y + 1.5), 36);
      else if (t < 13.6) st.shot(mid.clone().addScaledVector(F, 3.4 + (t - 7.6) * .06).setY(mid.y + .1), mid, 40);
      else if (t < 16.8) st.shot(r.clone().addScaledVector(F, 4.2).addScaledVector(SIDE, -1.6).setY(r.y + 1.7), r.clone().addScaledVector(F, 1).setY(r.y + 1.4), 42);
      else st.shot(r.clone().addScaledVector(F, 2.2).addScaledVector(SIDE, 3.4).setY(r.y + 1.8), r.clone().lerp(me, .5).setY(me.y + 1.4), 50);
      st.lines(t, [[.9, 4.3, KAI, 'Your lecture is the most boring hour of my week.'], [4.5, 7.5, PROF, 'Your essay said granite is a kind of cheese.'], [7.7, 10.7, KAI, 'It was a joke. You failed my joke.'], [10.9, 13.5, PROF, 'I graded the joke. It also got a C.'], [13.8, 16.6, PRIYA, 'Okay. Peaks and Professors fixes this. Mount Pilchuck, Saturday.'], [16.8, 19.4, PRIYA, 'Both of you. And you’re coming too.']]);
      st.at(19.2, t, () => void G.ui.fade(true));
    } else if (!this.peak.built) { st.shot(G.cam.position.clone(), G.cam.position.clone().add(new V(0, 0, -1)), 50); }
    else { // the drive up and the trailhead
      if (!this.peak.on) { this.peak.enter(); this.peak.jump(); void G.ui.fade(false); this.hide(); G.ui.banner('Mount Pilchuck', 'An hour north-east of campus'); }
      const van = this.peak.van, h = this.head(i); P.carry(h.p.x, h.p.y, h.p.z); P.yaw = h.yaw;
      if (t < ARRIVE) { P.person.root.visible = false; van.visible = true; const u = part(t, DRIVE, ARRIVE - .7), r = this.peak.road(1 - (1 - u) * (1 - u)), bump = Math.sin(t * 9.3) * .012 + Math.sin(t * 5.1) * .018;
        // the body leans back as the van climbs and noses down as it brakes into the lot
        van.rotation.order = 'YXZ'; van.position.copy(r.p).setY(r.p.y + bump * (1 - u)); van.rotation.set(r.pitch - (u > .8 ? (u - .8) * .12 : 0), r.yaw, r.roll + Math.sin(t * 2.3) * .006 * (1 - u));
        const vp = van.position, fw = new V(Math.sin(r.yaw), 0, Math.cos(r.yaw)), q = 1 - (1 - u) * (1 - u), at = (s: number) => this.peak.road(Math.max(0, Math.min(1, q + s / r.len))).p.clone();
        if (t < 24.6) st.shot(vp.clone().addScaledVector(fw, -34 + (t - DRIVE) * 2).add(new V(-fw.z * 14, 118 - (t - DRIVE) * 6, fw.x * 14)), vp.clone().addScaledVector(fw, 6).setY(vp.y + 1), 34);
        else if (t < 28) { const c = at(11 - (t - 24.6) * .6); st.shot(c.setY(c.y + 1.9), vp.clone().setY(vp.y + 1.3), 44); }
        else { const c = at(-16); st.shot(c.setY(c.y + 5).addScaledVector(new V(fw.z, 0, -fw.x), 2), vp.clone().setY(vp.y + 1), 42); }
        st.lines(t, [[22.2, 25, PRIYA, 'Nobody argues in my van. House rule.'], [25.4, 27.6, KAI, '...Is he asleep?'], [27.8, 29.8, PROF, 'I am resting my eyes.']]);
      } else {
        van.visible = true; { const r = this.peak.road(1); van.rotation.order = 'YXZ'; van.position.copy(r.p); van.rotation.set(r.pitch, r.yaw, r.roll); } P.person.root.visible = true; P.person.root.position.copy(h.p); P.person.root.rotation.set(0, h.yaw, 0); P.person.play('Idle_Loop', .3);
        const a = this.head('priya'), b = this.head('prof'), c = this.head('kai'); this.stand(N.priya, a.p, a.yaw + Math.PI, t < 34 ? 'Idle_Talking_Loop' : 'Idle_Loop', dt); this.stand(N.prof, b.p, b.yaw + Math.PI * .8, t > 34.2 && t < 36.8 ? 'Idle_Talking_Loop' : 'Idle_FoldArms_Loop', dt); this.stand(N.kai, c.p, c.yaw + Math.PI * 1.2, t > 37 && t < 39.6 ? 'Idle_Talking_Loop' : 'Idle_Loop', dt);
        if (t < 34) st.shot(a.p.clone().add(new V(Math.sin(a.yaw + Math.PI) * 4.5, 1.7, Math.cos(a.yaw + Math.PI) * 4.5)), a.p.clone().setY(a.p.y + 1.5), 44); else if (t < 39.8) st.shot((t < 37 ? c.p : b.p).clone().add(new V(Math.sin(a.yaw + Math.PI) * 2.2, 1.7, Math.cos(a.yaw + Math.PI) * 2.2)), (t < 37 ? b.p : c.p).clone().setY(b.p.y + 1.55), 38);
        else { const k = ease(part(t, 39.8, IN)), L = this.peak.look, top = new V(L.x, L.y + 2, L.z), from = a.p.clone().add(new V(0, 58, 0)).addScaledVector(new V(Math.sin(a.yaw), 0, Math.cos(a.yaw)), -34); st.shot(from.clone().lerp(top.clone().add(new V(0, 260, 0)).lerp(from, .55), k * .5), top.clone().lerp(a.p.clone().setY(a.p.y + 1.5), 1 - k), lerp(46, 30, k)); }
        st.lines(t, [[30.8, 33.8, PRIYA, 'Trail 700. 2.7 miles, 2,300 feet up. The lookout is at the top.'], [34.2, 36.8, PROF, 'Try to keep up, Kai.'], [37, 39.6, KAI, 'I was literally about to say that.']]); st.at(40, t, () => G.ui.banner('Peaks and Professors', 'Hike to the fire lookout'));
      }
    }
    st.tick(t);
  }

  // ---------------- on the trail
  private others(s: PilchuckState) { let lead = this.mine; for (const m of s.team) { if (m.id === this.M.id) continue; const o = G.others.map.get(m.id); if (!o) continue; const q = this.peak.along(o.x, o.z); if (q.d < 60) lead = Math.max(lead, q.s); } return lead; }
  private hike(dt: number, s: PilchuckState, now: number) {
    const P = G.player, pk = this.peak, N = this.npc; if (!pk.on) { this.late(); return; }
    // the opening is over: hands back, at the trailhead
    if (this.st.live && this.beatOn < 0) { this.st.close(); this.tip.hidden = true; const h = this.head(this.slot); this.put(h.p, h.yaw); this.walk = Math.max(this.walk, 7); }
    const q = pk.along(P.p.x, P.p.z); if (q.d < 45) this.mine = Math.max(this.mine, q.s);
    // stay on the map: someone who wanders off the survey is walked back to the trail
    const d = pk.d; if (P.mode === 'foot' && (P.p.x < d.x0 + 40 || P.p.z < d.z0 + 40 || P.p.x > d.x0 + (d.w - 1) * d.cell - 40 || P.p.z > d.z0 + (d.h - 1) * d.cell - 40 || P.p.y < pk.ground(P.p.x, P.p.z) - 3)) { const b = pk.point(this.mine); G.ui.toast('Back to the trail', 'warn'); this.put(b, pk.heading(this.mine)); }
    // a moment on the trail: everyone on the team watches it
    const bt = s.beat >= 0 ? (now - s.beatAt) / 1000 : 99; if (s.beat !== this.seen) { this.seen = s.beat; if (bt < BEAT - .5) { this.beatOn = s.beat; this.take(); this.hold.copy(P.p); this.holdYaw = P.yaw; } }
    if (this.beatOn >= 0) { if (bt < BEAT) { this.moment(this.beatOn, bt, dt); return; } this.st.close(); this.put(this.hold, this.holdYaw); this.beatOn = -1; }
    const next = s.beat + 1, B = BEATS[next]; if (B && Math.hypot(P.p.x - B.x, P.p.z - B.z) < 32 && bt > BEAT && (this.reachT -= dt) < 0) { this.reachT = .8; void this.M.op({ k: 'pilchuck', op: 'reach', i: next }); }
    if (!B && Math.hypot(P.p.x - LOOKOUT.x, P.p.z - LOOKOUT.z) < 9 && bt > BEAT && (this.reachT -= dt) < 0) { this.reachT = .8; void this.M.op({ k: 'pilchuck', op: 'top' }); }
    // the club walks just ahead of whoever leads, waits at the next moment, and never runs off with the summit
    if ((this.sendT -= dt) < 0) { this.sendT = .3; this.lead = this.others(s); } const stop = B ? pk.along(B.x, B.z).s : pk.len - 6, want = Math.min(stop, this.lead + 9), gap = want - this.walk; if (gap > 140) this.walk = want - 30; const sp = gap > 14 ? 3.4 : gap > 1 ? 1.45 : 0; this.walk = Math.min(want, this.walk + sp * dt);
    ([['priya', 0], ['prof', -2.4], ['kai', -4.6]] as [Who, number][]).forEach(([w, o]) => { const a = Math.max(0, this.walk + o), p = pk.point(a), y = pk.heading(a), side = w === 'kai' ? .35 : w === 'prof' ? -.3 : 0; p.x += Math.cos(y) * side; p.z -= Math.sin(y) * side; p.y = pk.ground(p.x, p.z); this.stand(N[w], p, sp ? y : y + (w === 'priya' ? Math.PI : 0) * 0, sp > 2 ? 'Jog_Fwd_Loop' : sp ? 'Walk_Loop' : w === 'prof' ? 'Idle_FoldArms_Loop' : 'Idle_Loop', dt); });
    if ((this.homeT -= dt) < 0 && sp && N.kai && N.prof) { this.homeT = 22 + Math.random() * 14; const L: [Person, string][] = [[N.prof, 'Western hemlock. Shade tolerant, unlike some people.'], [N.kai, 'Are we there yet?'], [N.priya!, 'Water break at the switchbacks!'], [N.kai, 'My legs have filed a complaint.'], [N.prof, 'Andesite. Volcanic. You are standing on a volcano’s leftovers.'], [N.priya!, 'Watch your footing on the rocks.']], [p, l] = L[Math.floor(Math.random() * L.length)]; if (p.root.position.distanceTo(P.p) < 30) { G.ui.bark(p.root, l); G.snd.voice(p === N.priya ? 1.3 : p === N.prof ? .72 : .95, l.length); } }
    // what the screen says
    const left = Math.max(0, pk.len - this.mine), up = pk.look.y - P.p.y; this.hud.hidden = G.ui.paused; this.stat.textContent = `${mi(left)} to the lookout  ·  ${ft(Math.max(0, up))} to climb  ·  ${ft(P.p.y)}`; this.tip.hidden = this.walk > 60; this.tip.textContent = 'Follow the trail. The club waits for you at the good parts.';
    const v = new V(), L = pk.look; this.pins.put('pk-top', v.set(L.x, L.y + 4.4, L.z), `Lookout ${mi(Math.hypot(P.p.x - L.x, P.p.z - L.z))}`, 'gold'); if (N.priya?.root.visible && N.priya.root.position.distanceTo(P.p) > 12) this.pins.put('pk-club', v.copy(N.priya.root.position).setY(N.priya.root.position.y + 2.2), 'Peaks and Professors', 'blue', false);
  }
  private lead = 0;
  /** The three moments on the way up. t: seconds since it began. */
  private moment(i: number, t: number, dt: number) {
    const st = this.st, pk = this.peak, N = this.npc, b = BEATS[i], s0 = pk.along(b.x, b.z).s; st.open(t); this.hud.hidden = true; this.tip.hidden = true; this.walk = s0; const p = (o: number, side: number) => { const q = pk.point(s0 + o), y = pk.heading(s0 + o); q.x += Math.cos(y) * side; q.z -= Math.sin(y) * side; q.y = pk.ground(q.x, q.z); return q; }, yaw = pk.heading(s0), fw = new V(Math.sin(yaw), 0, Math.cos(yaw)), rt = new V(fw.z, 0, -fw.x);
    G.player.carry(this.hold.x, this.hold.y, this.hold.z); const a = p(1.6, 0), k = p(-.6, -.7), q = p(-.4, .8);
    if (i === 0) { // the old trees
      this.stand(N.priya, a, yaw + Math.PI, t > 6.6 ? 'Idle_Talking_Loop' : 'Idle_Loop', dt); this.stand(N.kai, k, yaw + Math.PI / 2 + (t > 5 ? -.9 : 0), t < 2.6 ? 'Idle_Talking_Loop' : t < 5 ? 'Idle_Loop' : 'Idle_Loop', dt); this.stand(N.prof, q, yaw - Math.PI / 2 + (t > 2.6 && t < 5.6 ? .9 : 0), t > 2.8 && t < 5.4 ? 'Idle_Talking_Loop' : 'Idle_FoldArms_Loop', dt);
      if (t < 2.6) st.shot(k.clone().addScaledVector(fw, -3.2).addScaledVector(rt, -1.6).setY(k.y + 1.7), k.clone().lerp(q, .5).setY(k.y + 1.4), 42); else if (t < 5.4) { const c = p(-6, 0), u = p(10, 0); st.shot(c.setY(c.y + .5 + (t - 2.6) * .25), u.setY(u.y + 22), 58); } else if (t < 8) st.shot(q.clone().addScaledVector(fw, 2.6).addScaledVector(rt, 1).setY(q.y + 1.6), k.clone().setY(k.y + 1.5), 38); else st.shot(a.clone().addScaledVector(fw, 3).setY(a.y + 1.8), a.clone().setY(a.y + 1.5), 40);
      st.lines(t, [[.3, 2.5, KAI, 'How much further? My legs are lodging a complaint.'], [2.8, 5.3, PROF, 'These hemlocks were here before the university was.'], [5.5, 7.6, KAI, '...Okay. That is kind of cool.'], [8, 9.8, PRIYA, 'Was that a compliment? Keep walking.']]);
    } else if (i === 1) { // the boulder field: the professor slips and the student catches him
      const fall = t > 2.2 && t < 4.4, up = part(t, 4.4, 5.6); this.stand(N.prof, q.clone().addScaledVector(fw, .2).setY(q.y - (fall ? .25 : 0)), yaw + Math.PI * .1, t < 2.2 ? 'Walk_Loop' : fall ? 'Hit_Knockback' : t < 7 ? 'Idle_Loop' : 'Idle_Talking_Loop', dt); this.stand(N.kai, k.clone().lerp(q, ease(part(t, 2.4, 3.4)) * .55), yaw + (t > 2.4 ? Math.PI / 2 * ease(part(t, 2.4, 3)) : 0), t < 2.4 ? 'Walk_Loop' : t < 3.4 ? 'Jog_Fwd_Loop' : t > 7.6 ? 'Idle_Talking_Loop' : 'Idle_Loop', dt); this.stand(N.priya, a.clone().addScaledVector(fw, 1.2), yaw + Math.PI, t > 3 ? 'Idle_Loop' : 'Walk_Loop', dt);
      st.at(2.4, t, () => { G.snd.rock('break', .6); st.shake = .5; }); void up; if (t < 2.4) st.shot(q.clone().addScaledVector(fw, 5).addScaledVector(rt, 2.5).setY(q.y + 1.2), q.clone().setY(q.y + 1), 46); else if (t < 5.6) st.shot(q.clone().addScaledVector(rt, 2.6).setY(q.y + .9), q.clone().lerp(k, .4).setY(q.y + .9), 40); else st.shot(k.clone().addScaledVector(fw, 2.4).addScaledVector(rt, -1.4).setY(k.y + 1.6), q.clone().lerp(k, .5).setY(k.y + 1.5), 36);
      st.lines(t, [[.2, 2.2, PRIYA, 'Talus field. Three points of contact, everyone.'], [3, 4.6, KAI, 'Whoa! Got you. I got you.'], [5.6, 7.6, PROF, '...Thank you, Kai.'], [7.8, 9.8, KAI, 'Don’t make it weird. Watch the loose ones.']]);
    } else { // the view opens up
      this.stand(N.kai, k, yaw + Math.PI * .6, 'Idle_Loop', dt); this.stand(N.prof, q, yaw + Math.PI * .6, t > 4.4 && t < 7 ? 'Idle_Talking_Loop' : 'Idle_Loop', dt); this.stand(N.priya, a, yaw + Math.PI, 'Idle_Loop', dt);
      const r = VIEWS[0], to = new V(r[1], 0, r[2]).sub(k).setY(0).normalize(), far = k.clone().addScaledVector(to, 900); far.y = k.y + 40; if (t < 4.2) st.shot(k.clone().addScaledVector(to, -3).addScaledVector(rt, 1.2).setY(k.y + 1.7), far, lerp(50, 34, ease(part(t, 0, 4)))); else st.shot(k.clone().addScaledVector(to, 2.8).setY(k.y + 1.6), k.clone().lerp(q, .5).setY(k.y + 1.5), 40);
      st.lines(t, [[.6, 3.8, KAI, 'Wait. Is that Rainier? Just... floating there?'], [4.4, 7, PROF, 'Wait till the top. It gets better.'], [7.4, 9.6, PRIYA, 'Last push. The lookout is right up there.']]);
    }
    st.tick(t);
  }

  // ---------------- the summit
  private summit(t: number, dt: number) {
    const st = this.st, pk = this.peak, P = G.player, N = this.npc, L = pk.look, i = this.slot; if (!pk.on) { this.late(); return; }
    if (t > TOP) { if (st.live) { st.close(); this.reward(); const a = 2.2 + i * .7, o = new V(L.x + Math.sin(L.yaw + a) * 2.75, L.y + .05, L.z + Math.cos(L.yaw + a) * 2.75); this.put(o, L.yaw + a); this.hud.hidden = true; } this.pins.put('pk-home', pk.lot.clone().setY(pk.lot.y + 3), 'Van back to campus', 'blue'); return; }
    if (!st.live) { this.take(); this.hud.hidden = this.tip.hidden = true; } st.open(t);
    // everyone on the deck: the team around the cab, the two of them on the south rail facing Rainier
    const deck = (a: number, r = 2.75) => new V(L.x + Math.sin(a) * r, L.y + .02, L.z + Math.cos(a) * r), me = deck(L.yaw + 1.2 + i * .62); P.carry(me.x, me.y, me.z); P.person.root.visible = true; P.person.root.position.copy(me); P.person.root.rotation.set(0, Math.atan2(VIEWS[0][1] - me.x, VIEWS[0][2] - me.z), 0); P.person.play('Idle_Loop', .3);
    const S = new V(0, 0, 1), ks = new V(L.x - .6, L.y + .02, L.z + 2.72), ps = new V(L.x + .6, L.y + .02, L.z + 2.72), fr = t > 30.4, face = (fr ? 1 : 0) * Math.PI / 2;
    this.stand(N.kai, ks.clone().addScaledVector(new V(1, 0, 0), fr ? .12 : 0), t > 20 ? Math.PI / 2 * ease(part(t, 20, 21)) - face * 0 : 0, t > 22.8 && t < 25.4 || t > 28.4 && t < 30.4 ? 'Idle_Talking_Loop' : t > 31 && t < 33 ? 'Emote_Hype' : 'Idle_Loop', dt);
    this.stand(N.prof, ps.clone().addScaledVector(new V(-1, 0, 0), fr ? .12 : 0), t > 19.6 ? -Math.PI / 2 * ease(part(t, 19.6, 20.6)) : 0, t > 19.8 && t < 22.6 || t > 25.6 && t < 28.2 || t > 30.4 && t < 32.6 ? 'Idle_Talking_Loop' : 'Idle_FoldArms_Loop', dt);
    const pr = deck(L.yaw + Math.PI / 2 + .4); this.stand(N.priya, pr, Math.atan2(L.x - pr.x, L.z - pr.z) + Math.PI * .7, t > 32.8 ? 'Emote_Wave' : 'Idle_Loop', dt);
    const view = (n: number, from: THREE.Vector3, fov: number) => { const v = VIEWS[n], d = Math.hypot(v[1] - from.x, v[2] - from.z), y = Math.max(v[3], G.world.T.far.at(v[1], v[2])) - d * d / (2 * 7320000), dir = new V(v[1] - from.x, y - from.y, v[2] - from.z).normalize(); st.shot(from, from.clone().addScaledVector(dir, 600), fov); };
    const eye = new V(L.x, L.y + 1.7, L.z + 2.9);
    if (t < 4.5) { const a = L.yaw + 2.4 + t * .08, c = new V(L.x + Math.sin(a) * 16, L.y - 2 + t * .7, L.z + Math.cos(a) * 16); st.shot(c, new V(L.x, L.y + 1.6, L.z), 46); }
    else if (t < 8.4) { const k = part(t, 4.5, 8.4), a = L.yaw + 2.7 + k * 1.6, c = new V(L.x + Math.sin(a) * 22, L.y + 9 + k * 8, L.z + Math.cos(a) * 22); st.shot(c, new V(L.x, L.y + 1, L.z), 50); }
    else if (t < 12.6) view(0, eye, lerp(30, 18, ease(part(t, 8.4, 12.6)))); else if (t < 16.2) view(1, new V(L.x, L.y + 1.7, L.z - 2.9), 26); else if (t < 19.6) view(t < 17.9 ? 3 : 4, new V(L.x - 2.9, L.y + 1.7, L.z), t < 17.9 ? 40 : 30);
    else if (t < 28.4) st.shot(new V(L.x + (t < 24 ? 1.2 : -1.4), L.y + 1.65, L.z + 6.2), new V(L.x + (t < 24 ? .4 : -.4), L.y + 1.5, L.z + 2.7), 36);
    else if (t < 32.8) st.shot(new V(L.x, L.y + 1.9, L.z + .9).addScaledVector(S, 0), new V(L.x, L.y + 1.3, L.z + 12), 52); else { const k = part(t, 32.8, TOP), a = L.yaw - .6 + k * .9; st.shot(new V(L.x + Math.sin(a) * (14 + k * 30), L.y + 4 + k * 22, L.z + Math.cos(a) * (14 + k * 30)), new V(L.x, L.y + 2, L.z), 44); }
    if (t > 8.4 && t < 19.6) { const n = t < 12.6 ? 0 : t < 16.2 ? 1 : t < 17.9 ? 3 : 4, v = VIEWS[n], d = Math.hypot(v[1] - L.x, v[2] - L.z), y = Math.max(v[3], G.world.T.far.at(v[1], v[2])) - d * d / (2 * 7320000); this.pins.put('pk-view', new V(v[1], y + (n === 3 ? 0 : 200), v[2]), `${v[0]}${v[3] ? `  ·  ${ft(v[3])}` : ''}  ·  ${mi(d)} away`, 'gold', false); }
    st.lines(t, [[1, 4.2, PRIYA, 'Mount Pilchuck lookout. 5,324 feet. Built in 1938.'], [8.8, 12.2, PRIYA, 'That is Rainier, eighty-three miles south.'], [12.8, 16, KAI, 'And Baker up north. You can see everything.'], [16.4, 19.4, PROF, 'The Sound, and the Olympics behind it. Not boring, is it?'], [19.8, 22.6, PROF, 'Thirty years teaching rocks. I never brought a student up one.'], [22.8, 25.4, KAI, 'Sorry I called your class boring.'], [25.6, 28.2, PROF, 'Sorry I graded your joke. Honestly, it was a B-minus.'], [28.4, 30.4, KAI, '...Friends?'], [30.4, 32.6, PROF, 'Friends. Office hours are Tuesday.'], [32.8, 35.6, PRIYA, 'And that is Peaks and Professors.']]);
    st.at(31, t, () => { G.snd.roy('fanfare'); }); st.tick(t);
  }
  private reward() { const s = this.s; if (!s || this.paid === s.seed) return; this.paid = s.seed; const c = G.s.stats; c.pilchuck = (c.pilchuck ?? 0) + 1; const won = G.econ.reward('pilchuck', '', 'Peaks and Professors'); G.ui.banner('Summit: Mount Pilchuck', `Kai and Prof. Lindqvist are friends now. +$${won.money} and ${won.xp} XP`); void G.game.save(); }

  camera(dt: number) { return this.st.camera(dt); }
  marks(): [number, number, string][] { return G.royale.on || G.titan.on || this.away ? [] : [[this.at.x, this.at.z, 'Peaks and Professors']]; }
}
