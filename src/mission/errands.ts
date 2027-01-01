/** Errands for Husk, Bob and Jerimiah. Each starts at a fixed, marked spot (a floating marker, also listed in the Underpaid app). Local to each player.
 * Husk's ball: a tower of junk on Rainier Vista with the ball on top. Crates to hop, a wall to run along, two ledges only a backflip reaches. Falling sends you to the last checkpoint.
 * The Mongooses: Bob's recruiting table on Red Square. Pitch students the line that suits them; five recruits and the club holds its first meeting there.
 * Jerimiah Motors: Jerimiah, a golden retriever, is locked out of his car lot. Get past the guard, unlock the booth, drive the gold car to him. Then the lot sells cars. */
import * as THREE from 'three';
import { G, damp, lerp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Person } from '../npc/chars';
import { DogBody } from '../pals/dog';
import { BobBody } from '../pals/bob';
import { LOOK as BOBLOOK } from '../pals/bob';
import { SHOP } from '../game/econ.data';
import { usd } from '../game/econ';
import type { Prompt } from '../game/game';
import { recruitTable } from '../world/stand';
import type { Npc } from '../npc/crowd';

const V3 = THREE.Vector3, WIND = new THREE.Vector3(.4, 0, .2), mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
/** Where each errand starts. */
export const SPOTS = { husk: [-121, 512, "Husk's ball"], bob: [-250, 228, "Bob's recruiting table"], jer: [-557, -190, 'Jerimiah, locked out'] } as const;

// ---------------- Husk's ball
/** x, z (from the start, running south), top height, width, depth, and 1 for the wall to run along. */
const COURSE: [number, number, number, number, number, number?][] = [
  [0, 0, .8, 2, 2], [0, 3.5, 1.6, 2, 2], [0, 7, 2.4, 2, 2], [0, 10, 3.2, 2, 2],
  [1.6, 14.5, 6.6, .4, 7.4, 1], [.5, 19.2, 3.2, 3.6, 4.6], [0, 22.6, 4.55, 2, 2],
  [0, 25.5, 4.55, .6, 2.6], [0, 29, 4.55, .6, 2.6], [0, 32.5, 4.55, 2, 2], [0, 34.3, 5.9, 1.6, 1.6],
];
const CHECK = [0, 3, 5, 9], BASE = [-121, 520] as const;
class Course {
  g = new THREE.Group(); private cols: ReturnType<typeof G.phys.createCollider>[] = []; ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 20, 14), new THREE.MeshStandardMaterial({ color: '#c8e23a', roughness: .9, emissive: '#3a4a00' })); cp = 0; tops: THREE.Vector3[] = [];
  build() {
    const T = G.world.T; for (const [i, [x, z, h, w, d, wall]] of COURSE.entries()) {
      const X = BASE[0] + x, Z = BASE[1] + z, y0 = T.at(X, Z), top = (T.at(BASE[0], BASE[1])) + h, bot = wall ? top - 3.2 : Math.min(y0, top) - .5, hh = (top - bot) / 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, top - bot, d), mat(wall ? '#5a6b85' : CHECK.includes(i) ? '#e8c547' : i % 2 ? '#a8743a' : '#8c5e2c')); m.position.set(X, bot + hh, Z); m.castShadow = m.receiveShadow = true; this.g.add(m);
      if (wall) { const p = new THREE.Mesh(new THREE.BoxGeometry(w + .05, .3, d), mat('#e8c547')); p.position.set(X, top - 1.2, Z); this.g.add(p); }
      this.cols.push(G.phys.createCollider(G.R.ColliderDesc.cuboid(w / 2, hh, d / 2).setTranslation(X, bot + hh, Z).setCollisionGroups(grp(CG.BUILD, 0xffff)))); this.tops.push(new V3(X, top, Z));
    }
    const t = this.tops.at(-1)!; this.ball.position.set(t.x, t.y + .12, t.z); this.ball.castShadow = true; this.g.add(this.ball); G.scene.add(this.g); this.cp = 0;
  }
  clear() { this.g.removeFromParent(); this.g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.g = new THREE.Group(); for (const c of this.cols) G.phys.removeCollider(c, false); this.cols = []; this.tops = []; }
}

// ---------------- Bob's recruits
const KINDS = [['bookish', 'We keep a spreadsheet of every squirrel on campus. You could own a column.'], ['sporty', 'Mongoose tag. Full contact. Every Friday. Capes optional.'], ['arty', 'We need someone to design the cape. Capes, plural.'], ['sleepy', 'Meetings are mostly naps. Mongooses respect naps.']] as const;
const kindOf = (n: string) => { let h = 7; for (const c of n) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 4; };

export class Errands {
  private marks: THREE.Object3D[] = []; /** Husk and Bob as they wait at their errand spots. */ private stand: { husk?: DogBody; bob?: BobBody; table?: THREE.Object3D } = {}; private course = new Course(); private husk = false; private bob = { on: false, got: [] as string[], asked: new Set<string>(), meet: [] as { p: Person; x: number; z: number; tx: number; tz: number }[], end: 0 };
  // Jerimiah
  private jer = { stage: 0, dog: null as DogBody | null, gf: null as Person | null, guard: null as Person | null, gi: 0, gx: 0, gz: 0, gy: 0, gate: null as THREE.Mesh | null, gateCol: null as ReturnType<typeof G.phys.createCollider> | null, car: false, drive: null as null | { g: THREE.Group; free: () => void; t: number; x: number; z: number; v: number; yaw: number }, kicked: 0 };
  async init() {
    for (const [k, s] of Object.entries(SPOTS)) { const m = marker(k === 'husk' ? '#c8e23a' : k === 'bob' ? '#2f7bea' : '#e6b45e'); m.position.set(s[0], G.world.T.at(s[0], s[1]) + 2.6, s[1]); m.userData.k = k; G.scene.add(m); this.marks.push(m); }
    this.jer.stage = G.s.firsts.includes('jerimiah:') ? 3 : 0; this.lot(); void this.stands().catch(e => console.warn('errand stands', e));
    const [d, gf, gd] = await Promise.all([DogBody.make(), Person.make({ shape: 'f1', outfit: 2, hair: 1, skin: 4, tint: '#c8466a', pant: '#2a2f3a' }), Person.make({ shape: 'm1', outfit: 0, hair: 2, skin: 1, tint: '#1d2a44', pant: '#1a1d24' })]);
    d.root.rotation.order = 'YXZ'; d.root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial && m.color.getHex() === 0xffffff) m.color.set('#f0b860'); }); d.go('sitting'); G.scene.add(d.root, gf.root, gd.root); this.jer.dog = d; this.jer.gf = gf; this.jer.guard = gd; gd.root.visible = false; this.place();
  }
  /** Husk and Bob at their marked spots. Hidden while the strolling pair is close by, so there are never two of either in view. */
  private async stands() {
    const [d, b] = await Promise.all([DogBody.make(), BobBody.make(G.scene)]), T = G.world.T, [hx, hz] = SPOTS.husk, [bx, bz] = SPOTS.bob, yaw = Math.atan2(-287 - bx, 238 - bz);
    d.root.position.set(hx, T.at(hx, hz), hz); d.root.rotation.y = Math.PI; d.go('sitting'); G.scene.add(d.root);
    b.person.root.position.set(bx, T.at(bx, bz), bz); b.person.root.rotation.y = yaw; b.person.play('Idle_Talking_Loop', 0);
    const g = recruitTable('THE MONGOOSES', 'Join us. There are capes.');
    const tx = bx + Math.sin(yaw) * .8, tz = bz + Math.cos(yaw) * .8; g.position.set(tx, T.at(tx, tz), tz); g.rotation.y = yaw; G.scene.add(g); this.stand = { husk: d, bob: b, table: g };
  }
  private standStep(dt: number) {
    const { husk: d, bob: b, table } = this.stand, p = G.player.p; if (!d || !b) return; const pals = G.pals as unknown as { dog?: DogBody; bob?: BobBody };
    const show = (s: readonly [number, number, ...unknown[]], o?: THREE.Object3D) => Math.hypot(p.x - s[0], p.z - s[1]) < 90 && !(o?.visible && Math.hypot(o.position.x - s[0], o.position.z - s[1]) < 30);
    d.root.visible = show(SPOTS.husk, pals.dog?.root); if (d.root.visible) { d.wag = .7; d.update(dt); }
    const bv = show(SPOTS.bob, pals.bob?.person.root); b.visible = bv; table!.visible = bv; if (bv) { b.person.update(dt); b.update(dt, WIND, G.cam.position.distanceTo(b.person.root.position)); }
  }
  /** Jerimiah and his girlfriend where they wait, or gone once they have driven off. */
  private place() { const J = this.jer, [x, z] = SPOTS.jer, y = G.world.T.at(x, z), on = J.stage < 3; J.dog!.root.visible = J.gf!.root.visible = on; J.dog!.root.position.set(x, y, z); J.dog!.root.rotation.y = -Math.PI / 2; J.gf!.root.position.set(x - .4, y, z + 1.2); J.gf!.root.rotation.y = -Math.PI / 2; J.gf!.play('Idle_TalkingPhone_Loop', .2); this.marks.find(m => m.userData.k === 'jer')!.visible = on; }

  prompts(L: Prompt[]) {
    const p = G.player.p, near = (s: readonly [number, number, ...unknown[]], r = 3) => Math.hypot(p.x - s[0], p.z - s[1]) < r, J = this.jer;
    if (near(SPOTS.husk)) L.push({ label: this.husk ? 'Give up on the ball' : G.s.firsts.includes('husk:') ? "Husk's ball again" : "Husk's ball", go: () => this.huskGo(), d: 1 });
    if (near(SPOTS.bob) && G.econ.closed('bob')) L.push({ label: `Bob wants somebody more famous. ${G.econ.closed('bob')}`, go: () => G.ui.toast('Jobs, races and errands give XP.', 'note'), d: 1 }); else if (near(SPOTS.bob)) L.push({ label: this.bob.on ? `Recruits: ${this.bob.got.length} of 5` : 'Help Bob recruit for The Mongooses', go: () => this.bobGo(), d: 1 });
    if (this.bob.on) { const n = G.crowd.near(2.3); if (n && !n.actor && !n.role && !this.bob.asked.has(n.name)) L.push({ label: `Pitch The Mongooses to ${n.name.split(' ')[0]}`, go: () => void this.pitch(n), d: .5 }); }
    if (J.stage === 0 && near(SPOTS.jer) && G.econ.closed('jer')) L.push({ label: `Jerimiah does not know you yet. ${G.econ.closed('jer')}`, go: () => G.ui.toast('Jobs, races and errands give XP.', 'note'), d: 1 }); else if (J.stage === 0 && near(SPOTS.jer)) L.push({ label: 'Talk to Jerimiah', go: () => void this.jerGo(), d: 1 });
    if (J.stage === 1 && near(BOOTH, 2.6)) L.push({ label: 'Unlock the lot', go: () => this.unlock(), d: .5 });
    if (J.stage === 3 && near(BOOTH, 3)) L.push({ label: 'Jerimiah Motors: buy a car', go: () => void this.dealer(), d: .5 });
  }

  // ---------------- Husk
  private huskGo() {
    if (this.husk) { this.husk = false; this.course.clear(); G.ui.toast('The ball can wait.', 'note'); return; }
    this.husk = true; this.course.build(); G.ui.banner("Husk's ball", 'It is on top of that tower of junk. Wall run along the blue wall. The tall steps are easier with a backflip (hold X as you jump).');
  }
  private huskStep() {
    const C = this.course, P = G.player, p = P.p; if (!C.tops.length) return;
    for (const i of CHECK) if (i > C.cp && Math.hypot(p.x - C.tops[i].x, p.z - C.tops[i].z) < 2.4 && Math.abs(p.y - C.tops[i].y) < .5 && P.ground) { C.cp = i; G.snd.ui('found'); G.ui.toast('Checkpoint', 'note'); }
    const t = C.tops[C.cp]; if (P.ground && p.y < t.y - 1.4 && Math.hypot(p.x - BASE[0], p.z - BASE[1] - 16) < 26 && C.cp > 0) { P.teleport(t.x, t.y + .9, t.z, 0); G.ui.toast('Back to the checkpoint', 'note'); }
    C.ball.rotation.y += .03; if (p.distanceTo(C.ball.position) < 1.3) { this.husk = false; C.clear(); const r = G.econ.reward('husk', ''); G.ui.banner('Got the ball!', r.first ? 'Husk will lose his mind. Throw it for him next time you see him.' : 'Got it again.'); void G.game.save(); }
  }

  // ---------------- Bob
  private bobGo() {
    const B = this.bob; if (B.on) { G.ui.toast(`${5 - B.got.length} more to go. Talk to students anywhere and press E.`, 'note'); return; }
    B.on = true; B.got = []; B.asked.clear(); G.ui.banner('The Mongooses need you', 'Bob: "Five recruits and we hold our first meeting. Read the room. Pick the line that fits them."');
  }
  private async pitch(n: Npc) {
    const B = this.bob, k = kindOf(n.name), first = n.name.split(' ')[0], opts = [...KINDS].sort(() => Math.random() - .5), i = await G.ui.choose(`${first} looks ${KINDS[k][0]}. Your pitch:`, opts.map(o => `"${o[1]}"`)); if (i < 0) return;
    B.asked.add(n.name); if (opts[i][0] !== KINDS[k][0]) { G.ui.bark(n.p.root, pickOne(['Hard pass.', 'I have a class. Forever.', 'Is this a pyramid scheme?'])); return; }
    B.got.push(n.name); n.p.tint(BOBLOOK.tint!, '#e2a41f'); G.ui.bark(n.p.root, pickOne(['I am a Mongoose now.', 'Where do I get the cape?', 'Mongooses forever!'])); G.snd.ui('found'); G.ui.toast(`${first} joined The Mongooses (${B.got.length} of 5)`, 'note');
    if (B.got.length >= 5) void this.meeting();
  }
  /** Recruits in Mongoose gear walk in from around Red Square and cheer. */
  private async meeting() {
    const B = this.bob, [x, z] = SPOTS.bob; B.on = false; G.ui.banner('First meeting of The Mongooses', 'Bob: "Look at us. LOOK AT US. Red Square, everyone."');
    B.end = G.t + 45; const shapes = ['m0', 'f0', 'm1', 'f1'], ps = await Promise.all(Array.from({ length: 10 }, (_, i) => Person.make({ shape: shapes[i % 4], outfit: i % 6, hair: i % 5, skin: (i * 3) % 6, tint: BOBLOOK.tint, pant: '#e2a41f' })));
    ps.forEach((p, i) => { const a = i / 10 * Math.PI * 2, r = 30 + Math.random() * 10; G.scene.add(p.root); B.meet.push({ p, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, tx: x + Math.cos(a) * 4.5, tz: z + Math.sin(a) * 4.5 }); }); const rw = G.econ.reward('bob', ''); void G.game.save(); setTimeout(() => G.ui.toast(rw.first ? `The Mongooses have ${B.meet.length + 5} members.` : 'Another great meeting.', 'note'), 9000);
  }
  private bobStep(dt: number) {
    const B = this.bob; if (!B.meet.length) return; if (G.t > B.end) { for (const m of B.meet) m.p.root.removeFromParent(); B.meet = []; return; }
    for (const m of B.meet) { const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz); if (d > .3) { const s = Math.min(d, 2.6 * dt); m.x += dx / d * s; m.z += dz / d * s; m.p.root.rotation.y = Math.atan2(dx, dz); m.p.play('Jog_Fwd_Loop', .2); } else { m.p.root.rotation.y = Math.atan2(SPOTS.bob[0] - m.x, SPOTS.bob[1] - m.z); m.p.play(m.x > SPOTS.bob[0] ? 'Dance_Wave' : 'Wave', .3); } m.p.root.position.set(m.x, G.world.T.at(m.x, m.z), m.z); m.p.update(dt); }
  }

  // ---------------- Jerimiah
  private async jerGo() {
    const J = this.jer; G.ui.bark(J.dog!.root, 'Oh thank goodness. A human with thumbs.');
    await G.ui.choose('Jerimiah', ['"Hi?"']); await G.ui.choose('Jerimiah', ['"I own Jerimiah Motors, two blocks west on Brooklyn. I am locked out. There is a guard. He does not know me. Long story."']);
    await G.ui.choose('Jerimiah', ['"Sneak in, unlock the booth, and bring me the gold car. Please do not ask about the guard."', 'Okay']);
    J.stage = 1; G.game.mark(LOT[0], LOT[1], 'Jerimiah Motors'); G.ui.toast('There is a loose board in the back fence.', 'note');
  }
  /** The fenced lot: fence with a gate on Brooklyn and a loose board at the back, the booth, the sign. Built once. */
  private lot() {
    const [cx, cz] = LOT, T = G.world.T, g = new THREE.Group(), y = (x: number, z: number) => T.at(x, z), add = (x: number, z: number, w: number, h: number, d: number, c: string, solid = true) => { const yy = y(x, z), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, yy + h / 2, z); m.castShadow = true; g.add(m); if (solid) G.phys.createCollider(G.R.ColliderDesc.cuboid(w / 2, h / 2 + .5, d / 2).setTranslation(x, yy + h / 2 - .5, z).setCollisionGroups(grp(CG.BUILD, 0xffff))); return m; };
    const W = 15, D = 22, H = 2.2, F = '#3d4149';
    // west side (Brooklyn) with the gate in the middle; east side with a loose board near the south corner
    add(cx - W, cz - 13, .12, H, 18, F); add(cx - W, cz + 13, .12, H, 18, F); add(cx + W, cz - 3, .12, H, 38, F); add(cx + W, cz + 20.6, .12, H, 2.8, F); add(cx, cz - D, 30, H, .12, F); add(cx, cz + D, 30, H, .12, F);
    this.jer.gate = add(cx - W, cz, .2, H, 8, '#e6b45e', false); this.jer.gateCol = this.jer.stage < 2 ? G.phys.createCollider(G.R.ColliderDesc.cuboid(.1, H / 2 + .5, 4).setTranslation(cx - W, y(cx - W, cz) + H / 2 - .5, cz).setCollisionGroups(grp(CG.BUILD, 0xffff))) : null; if (this.jer.stage >= 2) this.jer.gate.position.z += 7.5;
    add(BOOTH[0] + 1.6, BOOTH[1], 3, 2.8, 3, '#f3efe6'); add(BOOTH[0] + 1.6, BOOTH[1], 3.4, .2, 3.4, '#e6b45e', false).position.y += 2.8;
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#1b2a4a'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#e6b45e'; x.font = 'bold 60px system-ui'; x.textAlign = 'center'; x.fillText('JERIMIAH MOTORS', 256, 78, 490); x.font = '22px system-ui'; x.fillStyle = '#fff'; x.fillText('Good cars. Good boy.', 256, 112);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide })); s.position.set(cx - W - .2, y(cx - W, cz) + 4, cz); s.rotation.y = -Math.PI / 2; g.add(s, add(cx - W, cz - 3.6, .15, 4.6, .15, '#333', false), add(cx - W, cz + 3.6, .15, 4.6, .15, '#333', false)); G.scene.add(g);
  }
  private unlock() {
    const J = this.jer; J.stage = 2; G.snd.ui('found'); if (J.gateCol) G.phys.removeCollider(J.gateCol, false); J.gateCol = null; J.gate!.position.z += 7.5; J.guard!.root.visible = false;
    G.ui.toast('Unlocked. The gold car is the one with the bow on it. Keys are in it, obviously.', 'note'); G.game.mark(SPOTS.jer[0], SPOTS.jer[1], 'Jerimiah');
  }
  private jerStep(dt: number) {
    const J = this.jer, P = G.player, p = P.p, [cx, cz] = LOT, far = Math.hypot(p.x - cx, p.z - cz); if (!J.dog) return;
    if (J.dog.root.visible && Math.hypot(p.x - SPOTS.jer[0], p.z - SPOTS.jer[1]) < 90) J.dog.update(dt);
    if (J.gf!.root.visible) J.gf!.update(dt);
    // the gold car waits in the lot while the job is on
    if (J.stage >= 1 && J.stage < 3 && !J.car && far < 90 && !G.veh.cur) { J.car = true; G.veh.park('sedan2', 11, cx + 6, G.world.T.at(cx + 6, cz + 8), cz + 8, Math.PI / 2, 'jerimiah'); }
    // the guard walks a loop in the lot until it is unlocked
    const g = J.guard!; g.root.visible = J.stage === 1 && far < 80; if (g.root.visible) {
      const R = [[cx - 10, cz - 16], [cx + 10, cz - 16], [cx + 10, cz + 16], [cx - 10, cz + 16]], [tx, tz] = R[J.gi], dx = tx - J.gx, dz = tz - J.gz, d = Math.hypot(dx, dz);
      if (!J.gx) { J.gx = R[0][0]; J.gz = R[0][1]; } if (d < .5) J.gi = (J.gi + 1) % 4; else { J.gx += dx / d * 1.3 * dt; J.gz += dz / d * 1.3 * dt; } const yaw = Math.atan2(dx, dz); J.gy = G.world.T.at(J.gx, J.gz); g.root.position.set(J.gx, J.gy, J.gz); g.root.rotation.y = yaw; g.play('Walk_Loop', .2); g.update(dt);
      const inside = Math.abs(p.x - cx) < 15 && Math.abs(p.z - cz) < 22, vx = p.x - J.gx, vz = p.z - J.gz, vd = Math.hypot(vx, vz), ang = Math.acos((vx * Math.sin(yaw) + vz * Math.cos(yaw)) / (vd || 1));
      if (inside && G.t > J.kicked && vd < 13 && (ang < .9 || vd < 2.2) && !G.phys.castRay(new G.R.Ray({ x: J.gx, y: J.gy + 1.6, z: J.gz }, { x: vx / vd, y: (p.y + 1.2 - J.gy - 1.6) / vd, z: vz / vd }), vd - .4, true, undefined, grp(CG.CHAR, CG.BUILD))) {
        J.kicked = G.t + 3; G.ui.bark(g.root, 'HEY. Out. Dogs cannot own car lots.'); P.teleport(cx - 19, G.world.T.at(cx - 19, cz) + .5, cz, -Math.PI / 2); G.ui.toast('The guard threw you out. Stay out of his sight.', 'warn');
      }
    }
    // deliver: the gold car stopped by Jerimiah
    if (J.stage === 2 && G.veh.cur && G.veh.owned === 'jerimiah' && Math.hypot(p.x - SPOTS.jer[0], p.z - SPOTS.jer[1]) < 9 && Math.abs(G.veh.cur.speed) < 3) {
      G.veh.leave(true); G.veh.unpark('jerimiah'); const s = G.veh.spare('sedan2', '#b89526'), c = G.veh.cur ?? null; void c; const a = { ...s, t: 0, x: p.x, z: p.z, v: 0, yaw: Math.PI }; const at = G.player.p; a.x = at.x + 2.5; a.z = at.z; a.g.position.set(a.x, G.world.T.at(a.x, a.z), a.z); a.g.rotation.y = a.yaw; G.scene.add(a.g); J.drive = a; J.stage = 3;
      G.ui.bark(J.dog.root, 'Perfect. Do not tell anyone about this.'); const r = G.econ.reward('jerimiah', ''); void r; void G.game.save();
    }
    const dv = J.drive; if (dv) {
      dv.t += dt; const [sx, sz] = SPOTS.jer; if (dv.t < 2.2) { for (const [o, k] of [[J.dog.root, 0], [J.gf!.root, 1]] as const) { o.position.x = lerp(o.position.x, dv.x, damp(1.2, dt)); o.position.z = lerp(o.position.z, dv.z + (k ? -.6 : .6), damp(1.2, dt)); } J.gf!.play('Walk_Loop', .2); J.dog.speed = 1.2; }
      else if (J.dog.root.visible) { J.dog.root.visible = J.gf!.root.visible = false; J.dog.speed = 0; G.snd.ui('click'); }
      else { dv.v = Math.min(14, dv.v + 4 * dt); dv.z -= dv.v * dt; dv.g.position.set(dv.x, G.world.T.at(dv.x, dv.z), dv.z); if (dv.t > 9) { dv.free(); dv.g.removeFromParent(); J.drive = null; this.place(); G.ui.banner('Jerimiah Motors is open', 'They drove off without explaining anything. The lot is yours to shop at. The note on the booth says "Back never. Leave money."'); } }
      void sx; void sz;
    }
  }
  /** The dealer: Jerimiah's cars. A bought car is parked in the lot, and the Garage app can call it to you. */
  private async dealer() {
    const L = SHOP.filter(i => i.kind === 'car' && !i.secret), lv = G.econ.level, i = await G.ui.choose(`Jerimiah Motors · you have ${usd(G.s.money)}`, [...L.map(c => `${c.n} · ${usd(c.price)}${G.s.owned.includes(c.id) ? ' · yours' : lv < c.lvl ? ` · level ${c.lvl}` : ''}`), 'Just looking']);
    const c = L[i]; if (!c) return; if (G.s.owned.includes(c.id)) { G.ui.toast('You already own that one. Your Garage app can bring it to you.', 'note'); return; } if (lv < c.lvl) { G.ui.toast(`That one needs level ${c.lvl}.`, 'warn'); return; }
    if (!G.econ.spend(c.price, `Jerimiah Motors: ${c.n}`)) return; G.s.owned.push(c.id); const [cx, cz] = LOT; G.veh.park(c.car![0], G.s.carPaint[c.id] ?? c.car![1], cx - 6, G.world.T.at(cx - 6, cz - 8), cz - 8, Math.PI / 2, c.id); G.ui.banner('Sold!', `${c.n}. It is parked in the lot. Keys are in it.`); void G.game.save();
  }
  /** Brings an owned car next to the player. */
  callCar(id: string) {
    const c = SHOP.find(i => i.id === id); if (!c?.car || G.veh.cur) return false; const P = G.player, a = P.yaw + Math.PI / 2, x = P.p.x + Math.sin(a) * 3.2, z = P.p.z + Math.cos(a) * 3.2; G.veh.unpark(id);
    G.veh.park(c.car[0], G.s.carPaint[id] ?? c.car[1], x, P.floor(x, P.p.y + 2, z, 6), z, P.yaw, id); G.ui.toast(`Your ${c.n} is here.`, 'note'); return true;
  }
  update(dt: number) {
    this.standStep(dt);
    for (const m of this.marks) { m.rotation.y += dt * 1.5; m.position.y += Math.sin(G.t * 2 + m.id) * .004; }
    if (this.husk) this.huskStep(); this.bobStep(dt); this.jerStep(dt);
  }
}
const LOT = [-630, -142] as const, BOOTH = [-627, -128] as const;
const pickOne = (a: string[]) => a[Math.floor(Math.random() * a.length)];
/** A floating diamond over an errand's spot. */
function marker(c: string) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.45), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .6, roughness: .3 })); m.scale.y = 1.5; return m; }
