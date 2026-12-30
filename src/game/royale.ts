/** UW Royale: the Husky Bus, skydiving and gliding in, the rune stones, the vault with the UW Token, mischief boxes, practice rivals and the winner's moment.
 * The rules live in server/royale.js. The server runs them for online matches; practice runs its own copy with thirty bots. */
import * as THREE from 'three';
import { G, angDiff, clamp, damp, lerp } from '../core/ctx';
import { btn, h } from '../ui/dom';
import { Person, randomLook } from '../npc/chars';
import { CENTER, inside } from '../world/bounds';
import { CG, grp } from '../world/world';
import { loadBaked, loadModel } from '../core/assets';
import { BOXES, COLORS, MAX_MS, Royale, SITES, busAt, lightsPress, rng, slideMoves, type Plan, type RoyaleState, type Sab } from '../../server/royale.js';
import type { Prompt } from './game';

const PURPLE = '#4b2e83', GOLD = '#e8c547', ME = 'me', BOTS = 30, SENSE_CD = 20, LOBBY_PRACTICE = 10000;
/** What the title screen asked for: a practice match or an online one. Read once the campus has loaded. */
export const ROY = { want: '' as '' | 'practice' | 'online' };
const NAMES = ['Kevin from Calc', 'Quad Goblin', 'Purple Reign', 'Fountain Diver', 'Sir Naps-a-Lot', 'Library Ghost', 'Lab Coat Larry', 'Rainy Ricardo', 'Bus Stop Bea', 'Teriyaki Tom', 'Midterm Mo', 'Office Hours Olga', 'The Intern', 'Big Backpack Ben', 'Geese Whisperer', 'Hoodie Hana', 'Late Lucy', 'Seminar Sam', 'Cold Brew Cass', 'Dawg Pound Dee', 'Group Project Gil', 'Syllabus Sid', 'Fern Gully Fay', 'Scooter Scott', 'Snack Run Sal', 'Wifi Wanda', 'Elevator Eli', 'Pop Quiz Pat', 'Reading Room Rex', 'Overcast Oscar'];
const SAB_NAME: Record<Sab, string> = { peel: 'Banana Peel', glitter: 'Glitter Bomb', email: 'Reply-All Storm', goose: 'Goose' };
const SAB_TIP: Record<Sab, string> = { peel: 'dropped behind you', glitter: 'thrown at the nearest rival', email: 'sent to the nearest rival', goose: 'sent after the nearest rival' };
const MAILS = [['Dept. Listserv', 'RE: RE: RE: Who microwaved fish on the 3rd floor'], ['Residence Life', 'RE: Lost: one (1) emotional support cactus'], ['ASUW Announcements', 'Reply-all: please remove me from this list'], ['Prof. Emeritus', 'FW: FW: FW: funny cat (do not open)'], ['Parking Office', 'RE: RE: The geese are in the garage again'], ['Study Group 7', 'RE: who has the slides??? anyone??'], ['Facilities', 'RE: The fountain is not a hot tub'], ['Your Advisor', 'RE: Quick question (47 attachments)']];
type Ph = 'off' | 'lobby' | 'bus' | 'sky' | 'glide' | 'hunt' | 'watch' | 'show' | 'done';
type BotPh = 'bus' | 'sky' | 'glide' | 'think' | 'walk' | 'solve' | 'open' | 'out';
interface Bot { id: string; n: string; p: Person; chute: THREE.Group; x: number; y: number; z: number; yaw: number; ph: BotPh; jk: number; lx: number; lz: number; route: [number, number][]; ri: number; step: number; t: number; skill: number; stun: number; sk: Sab | ''; sabT: number; acc: number }
interface Thing { g: THREE.Group; x: number; z: number; t: number; to?: string; from?: string; until: number }
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const mat = (c: string, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, emissive: e ? c : '#000', emissiveIntensity: e });

/** A canvas texture with stripes, a word, or both. */
function paint(w: number, hgt: number, f: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = hgt; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const FONT = '"Bricolage Grotesque Variable",sans-serif';
const rope = (a: THREE.Vector3, b: THREE.Vector3, m: THREE.Material) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, a.distanceTo(b), 5), m); q.position.copy(a).add(b).multiplyScalar(.5); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return q; };

/** The Husky Bus: the campus bus in purple, slung under a purple and gold balloon. */
export function makeBus() {
  const g = new THREE.Group();
  Promise.all([loadBaked('bus'), loadModel('balloon')]).then(([bus, bal]) => {
    // white paint turns purple under the tint; dark glass and tires stay dark
    const src = bus.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined; let grey = bus.map;
    if (src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const q = c.getContext('2d')!; q.filter = 'grayscale(1) brightness(1.15)'; q.drawImage(src, 0, 0); grey = new THREE.CanvasTexture(c); grey.flipY = bus.map!.flipY; grey.colorSpace = THREE.SRGBColorSpace; grey.wrapS = bus.map!.wrapS; grey.wrapT = bus.map!.wrapT; }
    const body = new THREE.Mesh(bus.g, new THREE.MeshStandardMaterial({ map: grey, color: '#5a3a9e', roughness: .5, metalness: .1 })); body.castShadow = true; body.frustumCulled = false; g.add(body);
    const W = bus.size.x, H = bus.size.y, D = bus.size.z, sign = paint(512, 96, q => { q.fillStyle = GOLD; q.font = `800 72px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('HUSKY BUS', 256, 52); }), sm = new THREE.MeshBasicMaterial({ map: sign, transparent: true });
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(D * .45, D * .45 * 96 / 512), sm); p.position.set(s * (W / 2 + .03), H * .34, 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
    // the balloon model without its basket: the bus hangs where the basket was
    const k = 22 / (bal.size.y * .66), env = new THREE.Group(), mouth: THREE.Vector3[] = []; let low = Infinity; const skin = bal.parts.filter(p => /material_0|Material\.008/.test(p.m.name));
    for (const p of skin) { p.g.computeBoundingBox(); low = Math.min(low, p.g.boundingBox!.min.y); }
    skin.forEach((p, i) => env.add(new THREE.Mesh(p.g, mat(i ? GOLD : PURPLE))));
    env.scale.setScalar(k); env.position.y = H + 4 - low * k; g.add(env);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { let best: THREE.Vector3 | null = null, bd = -Infinity; for (const p of skin) { const a = p.g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < low + bal.size.y * .06) { const d = a.getX(i) * sx + a.getZ(i) * sz; if (d > bd) { bd = d; best = new THREE.Vector3().fromBufferAttribute(a, i); } } } mouth.push(best!.multiplyScalar(k).add(env.position)); g.add(rope(new THREE.Vector3(sx * W * .4, H * .96, sz * D * .36), mouth[mouth.length - 1], mat('#222222'))); }
  }).catch(e => console.error(e));
  return g;
}
/** A purple and gold ram-air canopy. Its two risers end exactly in the jumper's hands: the group sits between them. */
let canopy: Promise<THREE.Group> | null = null;
function canopyModel() {
  return canopy ??= loadModel('chute').then(m => {
    const out = new THREE.Group(), S = .66, HALF = .34, top = m.size.y, A = new THREE.Color(PURPLE), B = new THREE.Color(GOLD), W = new THREE.Color('#e8e4da');
    for (const part of m.parts) {
      const geo = part.g.index ? part.g.toNonIndexed() : part.g.clone(), p = geo.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, c = y < top * .62 ? W : Math.floor((x - m.min.x) / m.size.x * 9) % 2 ? B : A; for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (i + j) * 3); }
      // pull the bottom of each line in to the hands; straight lines stay straight
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = clamp(1 - p.getY(i) / (top * .63), 0, 1); if (t > 0) p.setX(i, x + (Math.sign(x || 1) * HALF / S - Math.sign(x || 1) * 1.12) * t); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
      const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .65, side: THREE.DoubleSide })); q.castShadow = true; q.frustumCulled = false; out.add(q);
    }
    out.scale.setScalar(S); return out;
  });
}
export function makeChute() { const g = new THREE.Group(); canopyModel().then(c => g.add(c.clone())).catch(e => console.error(e)); g.visible = false; G.scene.add(g); return g; }
const hl = new THREE.Vector3(), hr = new THREE.Vector3();
/** Puts a canopy's risers in a person's hands. */
export function grip(c: THREE.Object3D, p: Person) { p.root.updateWorldMatrix(true, true); p.bones.hand_l.getWorldPosition(hl); p.bones.hand_r.getWorldPosition(hr); hl.add(hr).multiplyScalar(.5); c.position.copy(c.parent && c.parent !== G.scene ? c.parent.worldToLocal(hl) : hl); }
/** A rune stone: a gray standing stone with a glowing ring that lights in the stone's color. */
function makeStone(word: string) {
  const g = new THREE.Group(), s = new THREE.Mesh(new THREE.CylinderGeometry(.45, .6, 1.9, 7), mat('#6f6a73')); s.position.y = .95; s.scale.z = .55; s.castShadow = true; g.add(s);
  const face = paint(128, 256, q => { q.fillStyle = '#6f6a73'; q.fillRect(0, 0, 128, 256); q.fillStyle = '#d9d2ff'; q.font = `700 30px ${FONT}`; q.textAlign = 'center'; for (let i = 0; i < 5; i++) q.fillText('ᚢᚹᚺᚾᛊᛏᛞ'.charAt((word.charCodeAt(i % word.length) + i) % 7), 64, 46 + i * 44); });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(.7, 1.5), new THREE.MeshStandardMaterial({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: .1, transparent: true })); f.position.set(0, 1, .34); g.add(f);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.9, .05, 6, 28), new THREE.MeshBasicMaterial({ color: '#8d84a8', transparent: true, opacity: .5 })); ring.rotation.x = Math.PI / 2; ring.position.y = .06; ring.name = 'ring'; g.add(ring); f.name = 'face'; return g;
}
/** The vault: a squat purple safe with three colored dials. */
function makeVault() {
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.2), mat(PURPLE)); b.position.y = .7; b.castShadow = true; g.add(b);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.7, .12, 1.3), mat(GOLD, .2)); trim.position.y = 1.42; g.add(trim);
  COLORS.forEach((c, i) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .1, 16), mat(c.c, .4)); d.rotation.x = Math.PI / 2; d.position.set(-.45 + i * .45, .8, .62); g.add(d); });
  const tok = makeToken(); tok.scale.setScalar(.55); tok.position.y = 2.1; tok.name = 'tok'; g.add(tok); return g;
}
/** The UW Token: a fat gold coin with a W on both faces. */
function makeToken() {
  const face = paint(256, 256, q => { const gr = q.createRadialGradient(128, 110, 20, 128, 128, 128); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(1, '#d4a017'); q.fillStyle = gr; q.fillRect(0, 0, 256, 256); q.strokeStyle = '#9a6b00'; q.lineWidth = 12; q.beginPath(); q.arc(128, 128, 112, 0, 7); q.stroke(); q.fillStyle = PURPLE; q.font = `800 150px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('W', 128, 140); });
  const gold = new THREE.MeshStandardMaterial({ color: '#e8b923', metalness: .85, roughness: .25, emissive: '#7a5600', emissiveIntensity: .5 }), fm = new THREE.MeshStandardMaterial({ map: face, metalness: .6, roughness: .3, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: .25 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .14, 40), [gold, fm, fm]); c.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(c); return g;
}
/** A purple crate with a gold question mark that holds one prank. */
function makeBox() {
  const t = paint(128, 128, q => { q.fillStyle = '#6a3fb5'; q.fillRect(0, 0, 128, 128); q.strokeStyle = GOLD; q.lineWidth = 10; q.strokeRect(5, 5, 118, 118); q.fillStyle = GOLD; q.font = `800 90px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('?', 64, 70); });
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.8, .8, .8), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })); m.position.y = 1; m.castShadow = true; g.add(m); return g;
}
function makePeel() {
  const g = new THREE.Group(), y = mat('#f2d43b'), b = new THREE.SphereGeometry(.16, 8, 6); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(b, y); m.scale.set(.6, .25, 2); const a = i * Math.PI / 2 + .4; m.position.set(Math.sin(a) * .2, .05, Math.cos(a) * .2); m.rotation.y = a; g.add(m); } const s = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), mat('#f6e27a')); s.position.y = .1; g.add(s); return g;
}
function makeGoose() {
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), mat('#5a4d40')); body.scale.set(1, .8, 1.5); body.position.y = .45; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .55, 8), mat('#1d1d1d')); neck.position.set(0, .78, .36); neck.rotation.x = .35; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), mat('#1d1d1d')); head.position.set(0, 1.05, .46); g.add(head); const chin = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat('#f2f2f2')); chin.position.set(0, 1.0, .5); chin.scale.set(1.2, .6, .6); g.add(chin);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.04, .16, 6), mat('#222')); beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.04, .6); g.add(beak);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.05, .22, .5), mat('#4a3f35')); w.position.set(s * .3, .55, 0); w.name = 'wing'; g.add(w); } g.traverse(o => { (o as THREE.Mesh).castShadow = true; }); return g;
}

export class UWRoyale {
  /** In a match: practice, or a UW Royale campus online. */
  on = false; practice = false; ph: Ph = 'off'; s: RoyaleState = { phase: 'wait', seed: 0, at: 0, until: 0, winner: null, taken: [], players: [] };
  /** Seconds the player cannot move: a banana, a jammed vault. */ stun = 0;
  private solo: Royale | null = null; private clock = 0; private plan: Plan | null = null; private bus = makeBus(); private chute = makeChute(); private stones: THREE.Group[] = []; private vault = makeVault(); private boxes: THREE.Group[] = []; private boxAt: [number, number][] = []; private bots: Bot[] = []; private botsReady: Promise<void> | null = null;
  private hud = h('div', 'roy sh'); private big = h('div', 'roybig'); private fx = h('div', 'royfx'); private bars = h('div', 'roybars'); private v = new THREE.Vector3(); private wasIn = false; private stepAt = 0; private senseT = 0; private hudT = 0; private seenWin = -1; private showT = 0; private showAt = new THREE.Vector3(); private winName = ''; private tok = makeToken(); private beam: THREE.Mesh; private sparks: THREE.Points; private spark = { p: new Float32Array(900 * 3), v: new Float32Array(900 * 3), life: new Float32Array(900), n: 0, t: 0 }; private things: Thing[] = []; private peels: Thing[] = []; private gooses: Thing[] = []; private botSabT = 40; private glitter = 0; private torn: HTMLCanvasElement | null = null; private windT = 0; private honkT = 0; private showA = 0; private flyover = makeBus();
  constructor() {
    const ui = document.querySelector('#ui')!; this.hud.style.display = this.big.style.display = 'none'; this.bars.style.display = 'none'; ui.append(this.hud, this.big, this.fx, this.bars);
    this.bus.visible = this.vault.visible = this.flyover.visible = false; this.tok.visible = false; G.scene.add(this.bus, this.vault, this.tok, this.flyover);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.45, .7, 400, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.beam.visible = false; G.scene.add(this.beam);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.spark.p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(900 * 3), 3)); this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ size: .9, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.sparks.frustumCulled = false; this.sparks.visible = false; G.scene.add(this.sparks);
    if (G.net.on && G.net.mode === 'royale') this.begin('online');
  }
  private get id() { return this.practice ? ME : G.net.pid; }
  private now() { return this.practice ? this.clock : G.net.now(); }
  get me() { return this.s.players.find(p => p.id === this.id); }
  /** Up in the bus or the sky, where the edge of campus does not apply. */
  get air() { return this.ph === 'bus' || this.ph === 'sky' || this.ph === 'glide'; }
  /** Holds the player still: cutscene, slipped on a peel, jammed vault. */
  get hold() { return this.on && (this.ph === 'show' || this.stun > 0); }
  /** Says no to things that would spoil a match, such as flying with Siddarth. True means it said no. */
  no(what: string) { if (G.titan?.on) { G.ui.toast(`${what} is off during the Tumbling`, 'warn'); return true; } if (!this.on || this.ph === 'lobby' || this.ph === 'done' || this.ph === 'off') return false; G.ui.toast(`${what} is off during UW Royale`, 'warn'); return true; }
  /** Name for an id: you, another player, or a bot. */
  name(id: string) { return id === this.id ? (G.s.name || 'You') : this.bots.find(b => b.id === id)?.n ?? G.net.members.get(id)?.name ?? 'Someone'; }

  // ---------------- starting and stopping
  begin(kind: 'practice' | 'online') {
    this.end(true); this.on = true; this.practice = kind === 'practice'; this.ph = 'lobby'; this.seenWin = -1; G.veh.cur && G.veh.leave(true);
    if (this.practice) { this.clock = 0; this.solo = new Royale({ min: 1, lobbyMs: 1e9 }); this.solo.tick(0, [ME]); this.sync(this.solo.state()); G.ui.banner('UW Royale practice', ''); this.botsReady = this.makeBots().then(() => { if (!this.solo) return; this.solo.until = this.clock + LOBBY_PRACTICE; this.solo.tick(this.clock, [ME, ...this.bots.map(b => b.id)]); this.sync(this.solo.state()); }); }
    else { this.sync(G.net.roy); G.ui.banner('UW Royale', G.net.roy?.phase === 'run' ? 'Next match' : ''); }
    this.hud.style.display = '';
  }
  /** Back to the normal campus. quick skips the trip home. */
  end(quick = false) {
    const was = this.on; this.on = false; this.ph = 'off'; this.solo = null; this.stun = 0; this.hud.style.display = this.big.style.display = this.bars.style.display = 'none'; this.fx.replaceChildren(); this.glitter = 0;
    for (const b of this.bots) { b.p.dispose(); b.chute.removeFromParent(); } this.bots = []; this.botsReady = null; for (const t of [...this.things, ...this.peels, ...this.gooses]) t.g.removeFromParent(); this.things = []; this.peels = []; this.gooses = [];
    this.stones.forEach(s => s.removeFromParent()); this.stones = []; this.boxes.forEach(b => b.removeFromParent()); this.boxes = []; this.plan = null; this.bus.visible = this.vault.visible = this.tok.visible = this.beam.visible = this.sparks.visible = this.flyover.visible = this.chute.visible = false; this.torn = null;
    const P = G.player; if (P) { if (P.mode === 'busy') { P.mode = 'foot'; P.col.setEnabled(true); } P.want = 4.2; P.pace = 1; P.person.root.visible = true; } G.ui?.closeAll();
    if (was && !quick && P) void G.game.travel(-300, 222);
  }
  /** Leaves from the pause menu. Online, that also leaves the royale campus. */
  quit() { const online = !this.practice && G.net.on; this.end(); if (online) { G.net.leave(); G.ui.toast('Left UW Royale'); } }

  // ---------------- the match as the server (or practice) sees it
  sync(s: RoyaleState | null) {
    if (!s) { if (this.on && !this.practice) this.end(); return; } const was = this.s, seed = this.plan?.seed; this.s = s; if (!this.on) return;
    if (seed !== s.seed) this.setPlan(s.seed); const me = this.me;
    if (me && was.players.find(p => p.id === me.id)?.inv.length !== me.inv.length && me.inv.length > (was.players.find(p => p.id === me.id)?.inv.length ?? 0)) { const k = me.inv.at(-1)!; G.snd.roy('pop'); G.ui.toast(`Press ${G.input.label('sab')} to use it: ${SAB_TIP[k]}.`, 'note', SAB_NAME[k]); }
    if (s.phase === 'over' && s.winner && this.seenWin !== s.seed) { this.seenWin = s.seed; this.victory(s.winner.id, s.winner.ms); }
    else if (s.phase === 'over' && !s.winner && was.phase === 'run') { this.seenWin = s.seed; G.ui.banner('Time!', 'No winner'); this.land(true); this.ph = 'done'; setTimeout(() => this.results(), 2500); }
    if (was.phase === 'over' && (s.phase === 'wait' || s.phase === 'lobby') && !this.practice) { this.ph = 'lobby'; G.ui.banner('Next match', ''); }
  }
  private setPlan(seed: number) {
    if (this.solo?.plan.seed === seed) this.plan = this.solo.plan; else { const r = new Royale(); r.reset(seed); this.plan = r.plan; }
    this.stones.forEach(s => s.removeFromParent()); this.stones = []; this.torn = null;
    // every site has a stone, so the clue matters; only the right one, in order, wakes up
    for (const s of SITES) { const g = makeStone(s.word); g.position.set(s.x, G.world.T.at(s.x, s.z), s.z); g.rotation.y = Math.atan2(CENTER[0] - s.x, CENTER[1] - s.z); g.userData = { id: s.id, n: s.n }; this.stones.push(g); G.scene.add(g); }
    const v = this.plan.vault; this.vault.position.set(v.x, G.world.T.at(v.x, v.z), v.z); this.vault.rotation.y = Math.atan2(CENTER[0] - v.x, CENTER[1] - v.z); this.vault.visible = true; this.placeBoxes();
    this.stepAt = this.now(); this.senseT = 0;
  }
  /** Mischief boxes on footpaths, the same places for everyone in the match. */
  private placeBoxes() {
    this.boxes.forEach(b => b.removeFromParent()); this.boxes = []; this.boxAt = []; const r = rng(this.plan!.boxSeed), A = this.boxAt;
    for (let i = 0; i < 900 && A.length < BOXES; i++) { const x = -470 + r() * 730, z = -340 + r() * 1120; if (inside(x, z) < 25) continue; const [sx, sz] = G.game.ped.snap(x, z); if (inside(sx, sz) < 20 || A.some(([a, b]) => Math.hypot(a - sx, b - sz) < 55)) continue; A.push([sx, sz]); }
    for (const [x, z] of A) { const b = makeBox(); b.position.set(x, G.world.T.at(x, z), z); G.scene.add(b); this.boxes.push(b); }
  }

  // ---------------- every frame
  update(dt: number) {
    if (!this.on || !G.playing) return; const paused = G.ui.paused && !G.net.on;
    if (this.practice && this.solo && !paused) { this.clock += dt * 1000; const S = this.solo; if (S.phase !== 'over' || !S.winner) { const ch = S.tick(this.clock, [ME, ...this.bots.map(b => b.id)]); if (ch || S.phase === 'run') this.sync(S.state()); } }
    if (G.ui.blocking && this.ph !== 'show') this.hud.style.display = 'none';
    if (paused) return; const s = this.s, now = this.now(), me = this.me, P = G.player, I = G.input;
    this.stun = Math.max(0, this.stun - dt);
    // where the match is for this player
    if (s.phase === 'run' && this.plan) {
      const b = busAt(this.plan, now - s.at); this.bus.visible = b.k < 1; if (this.bus.visible) { this.bus.position.set(b.x, b.y, b.z); this.bus.rotation.y = b.yaw; const fan = this.bus.getObjectByName('fan'); if (fan) fan.rotation.z += dt * 30; this.bus.position.y += Math.sin(G.t * 1.3) * .4; }
      if (!me?.in) { if (this.ph !== 'watch' && this.ph !== 'show') { this.ph = 'watch'; G.ui.toast('Match in progress', 'note', 'UW Royale'); } }
      else if (this.ph === 'lobby' || this.ph === 'watch' || this.ph === 'done') this.board();
      if (this.ph === 'bus') { const ins = inside(b.x, b.z); if (ins > 30) this.wasIn = true; P.carry(b.x, b.y - 3, b.z); P.person.root.visible = false; const open = this.wasIn && ins > 25; this.say(open ? `Press ${I.label('jump')} to jump` : ''); if (open && I.consume('jump') && !G.ui.blocking) this.jump(); else if (b.k > .97 || (this.wasIn && ins < 20)) { G.ui.toast('Dropped', 'note'); this.jump(); } }
    } else { this.bus.visible = false; if (s.phase !== 'over' && this.ph !== 'lobby' && this.ph !== 'done') { this.land(true); this.ph = 'lobby'; } }
    if (this.ph === 'sky' || this.ph === 'glide') this.fall(dt);
    if (this.ph === 'hunt') this.hunt(dt);
    if (this.practice && s.phase === 'run') this.botsUpdate(dt, now); else if (this.practice) this.botsIdle(dt);
    this.mischief(dt); this.effects(dt); this.decor(dt); if (this.ph === 'show') this.showUpdate(dt);
    if (this.ph !== 'bus' && this.ph !== 'show') this.say('');
    if ((this.hudT -= dt) < 0) { this.hudT = .2; this.paintHud(now); }
  }
  /** Into the bus for the start of a match. */
  private board() {
    const P = G.player; G.ui.closeAll(); if (G.veh.cur) G.veh.leave(true); if (P.mode === 'sit') P.stand(); this.ph = 'bus'; this.wasIn = false; P.mode = 'busy'; P.v.set(0, 0, 0); this.stepAt = this.now(); this.senseT = 0; this.torn = null; this.fx.replaceChildren(); this.glitter = 0;
    G.ui.banner('UW ROYALE', ''); G.snd.roy('wind');
  }
  private jump() {
    const P = G.player; this.ph = 'sky'; P.mode = 'busy';
    // someone who loaded late may find the bus already past campus: drop them over it anyway
    { let { x, z } = P.p; for (let i = 0; i < 60 && inside(x, z) < 30; i++) { x = lerp(x, CENTER[0], .08); z = lerp(z, CENTER[1], .08); } if (x !== P.p.x || z !== P.p.z) P.carry(x, P.p.y, z); } P.person.root.visible = true; P.v.set(0, -6, 0); P.yaw = this.bus.rotation.y; P.want = 9; P.person.play('Emote_Skydive', .2); G.snd.roy('wind');
  }
  /** Skydiving and gliding down. The glider opens by itself 50 m up. */
  private fall(dt: number) {
    const P = G.player, I = G.input, a = P.frozen ? { x: 0, y: 0 } : I.axis(), sn = Math.sin(P.cy), cs = Math.cos(P.cy), wx = -sn * a.y + cs * a.x, wz = -cs * a.y - sn * a.x, m = Math.min(1, Math.hypot(a.x, a.y)), fwd = Math.max(0, a.y), sky = this.ph === 'sky';
    const gy = G.world.T.at(P.p.x, P.p.z), hit = G.phys.castRay(new G.R.Ray({ x: P.p.x, y: P.p.y + .5, z: P.p.z }, { x: 0, y: -1, z: 0 }), 80, true, undefined, grp(CG.CHAR, CG.BUILD)), up = Math.min(P.p.y - gy, hit ? Math.max(0, hit.timeOfImpact - .5) : Infinity), // height over ground or roof
      ready = G.world.ready(P.p.x, P.p.z);
    let hx = m > .1 ? wx / (Math.hypot(wx, wz) || 1) : Math.sin(P.yaw), hz = m > .1 ? wz / (Math.hypot(wx, wz) || 1) : Math.cos(P.yaw), sp = sky ? (m > .1 ? 9 + 11 * fwd : 0) : 10 + 4 * fwd - 4 * Math.max(0, -a.y), vy = sky ? -(24 + 14 * fwd) : -(5 - 1.5 * Math.max(0, -a.y));
    // a wind pushes people back over campus, and keeps them off the lake
    const ins = inside(P.p.x, P.p.z), wet = gy < G.world.meta.lake + .4 && up < 70; if (ins < 15 || wet) { const dx = CENTER[0] - P.p.x, dz = CENTER[1] - P.p.z, l = Math.hypot(dx, dz) || 1; hx = dx / l; hz = dz / l; sp = Math.max(sp, 12); if ((this.windT -= dt) < 0) { this.windT = 6; G.ui.toast(wet ? 'Water' : 'Edge of campus'); } }
    if (!ready && up < 35) vy = 0; // the ground below is still loading
    P.v.x = lerp(P.v.x, hx * sp, damp(sky ? 2.5 : 3, dt)); P.v.z = lerp(P.v.z, hz * sp, damp(sky ? 2.5 : 3, dt)); P.v.y = lerp(P.v.y, vy, damp(sky ? 1.5 : 4, dt)); const hs = Math.hypot(P.v.x, P.v.z); if (hs > .5) P.yaw += angDiff(P.yaw, Math.atan2(P.v.x, P.v.z)) * damp(sky ? 4 : 2.5, dt);
    P.move(this.v.set(P.v.x * dt, P.v.y * dt, P.v.z * dt)); const R = P.person.root, y = P.p.y;
    if (sky) { if ((up < 50 || (I.consume('jump') && up < 140)) && !P.frozen) { this.ph = 'glide'; this.chute.visible = true; this.chute.scale.setScalar(.2); G.snd.roy('chute'); P.person.play('Emote_Glide', .25); } else if (I.consume('jump')) G.ui.toast('Glider opens under 460 ft'); }
    if (P.ground) { if (sky) { P.shake = .5; } this.land(false); return; }
    // the pose: face down while skydiving, hanging under the canopy while gliding
    const q = sky ? 1.1 + .35 * fwd : .12; R.rotation.set(q, P.yaw, sky ? -a.x * .3 : -a.x * .15, 'YXZ'); R.position.set(P.p.x - Math.sin(q) * Math.sin(P.yaw), y + 1 - Math.cos(q), P.p.z - Math.sin(q) * Math.cos(P.yaw)); if (sky) P.person.play('Emote_Skydive', .2);
    if (!sky) { const c = this.chute; grip(c, P.person); c.rotation.set(0, P.yaw, -a.x * .15); c.scale.setScalar(Math.min(1, c.scale.x + dt * 3)); }
  }
  /** Feet on the ground. */
  private land(quiet: boolean) {
    const P = G.player, was = this.ph; if (was !== 'sky' && was !== 'glide' && was !== 'bus') return; this.chute.visible = false; P.mode = 'foot'; P.col.setEnabled(true); P.person.root.visible = true; P.person.root.rotation.set(0, P.yaw, 0); P.want = 4.2; P.v.set(0, -2, 0);
    if (was === 'bus') { const [x, z] = G.game.stand(CENTER[0], CENTER[1]); P.teleport(x, G.world.T.at(x, z) + .3, z); }
    if (!quiet) { P.person.once('Jump_Land', undefined, 1.5); G.snd.foot('land', 1.2); this.ph = 'hunt'; const c = this.plan?.clues[this.me?.step ?? 0]; G.ui.banner('You landed', c ? '' : ''); }
  }

  // ---------------- the hunt
  private target() { const p = this.plan!, n = this.me?.step ?? 0; return n < 3 ? p.stones[n] : p.vault; }
  private hunt(dt: number) {
    const I = G.input; this.senseT = Math.max(0, this.senseT - dt); if (I.consume('sense') && !G.ui.blocking) this.sense(); if (I.consume('sab') && !G.ui.blocking) this.useSab();
  }
  /** Husky Sense: how warm the next stone (or the vault) is. */
  private sense() {
    if (this.senseT > 0) { G.ui.toast(`Sense: ${Math.ceil(this.senseT)} s`); return; } this.senseT = SENSE_CD; const t = this.target(), p = G.player.p, d = Math.hypot(t.x - p.x, t.z - p.z); G.snd.roy('ping');
    const w = d < 25 ? ['Burning hot', 'Right here'] : d < 60 ? ['Hot', 'Very close now.'] : d < 130 ? ['Warm', 'Close'] : d < 260 ? ['Cool', 'Far'] : ['Freezing', 'Very far']; G.ui.banner(`Husky Sense: ${w[0]}`, w[1]); this.ring(p.x, p.z, d < 60 ? '#ff6a3d' : d < 130 ? '#e8c547' : '#e8c547');
  }
  /** The search circle that shows up when a step takes too long, so the token can always be found. */
  get circle(): { x: number; z: number; r: number } | null {
    if (!this.on || this.ph !== 'hunt' || !this.plan) return null; const t = (this.now() - this.stepAt) / 1000, n = this.me?.step ?? 0; if (t < 210) return null; const tg = this.target(), r = t < 390 ? 80 : 35, q = rng(this.plan.seed + n * 7 + (r < 50 ? 3 : 0)), a = q() * 6.283, o = q() * r * .55; return { x: tg.x + Math.cos(a) * o, z: tg.z + Math.sin(a) * o, r };
  }
  prompts(L: Prompt[]) {
    if (!this.on || this.ph !== 'hunt' || !this.plan) return; const p = G.player.p;
    for (const s of this.stones) if (Math.hypot(s.position.x - p.x, s.position.z - p.z) < 2.6) L.push({ label: 'Touch the rune stone', go: () => this.touch(s.userData.id as string), d: -2 });
    const v = this.plan.vault; if (Math.hypot(v.x - p.x, v.z - p.z) < 3) L.push({ label: 'Try the vault', go: () => this.dials(), d: -2 });
  }
  private touch(id: string) {
    const P = this.plan!, n = this.me?.step ?? 0, i = P.stones.findIndex(s => s.id === id);
    if (i >= 0 && i < n) { G.ui.toast(`${P.stones[i].color.n}: ${P.stones[i].digit}`); return; }
    if (i !== n) { G.snd.roy('buzz'); G.ui.toast(n >= 3 ? 'All stones done. Find the vault.' : 'Wrong stone'); return; }
    const st = P.stones[n]; this.puzzle(st.puzzle, () => { this.solved(n); });
  }
  private solved(n: number) {
    const P = this.plan!, st = P.stones[n]; G.snd.ui('mission'); this.ring(st.x, st.z, st.color.c); if (this.practice) this.solo?.step(ME, n + 1); else G.net.royal({ op: 'step', n: n + 1 });
    if (this.practice && this.solo) this.sync(this.solo.state()); this.stepAt = this.now(); this.senseT = 0;
    const { b } = G.ui.paper('roy', 'The stone wakes up', true), d = h('div', 'royrev'), chip = h('b', 'chip', String(st.digit)); chip.style.background = st.color.c; d.append(h('p', '', `The runes glow ${st.color.n}. Write this down: the ${st.color.n} number is`), chip, h('p', 'q', P.clues[n + 1].text)); if (n + 1 === 3) d.append(this.tornMap(true)); d.append(btn('Got it', () => G.ui.close())); b.append(d);
  }
  /** Three dials for the three numbers, in color order. A wrong try jams the vault for a while. */
  private dials() {
    const n = this.me?.step ?? 0; if (n < 3) { G.snd.roy('buzz'); G.ui.toast(`${n} of 3 stones`); return; } if (this.stun > 0) { G.ui.toast('The vault is still jammed.'); return; }
    const { b } = G.ui.paper('roy', 'The vault', true), d = h('div', 'roydial'), v = [1, 1, 1], row = h('div', 'dials'); COLORS.forEach((c, i) => { const w = h('div', 'dial'), num = h('b', '', '1'), up = btn('▲', () => { v[i] = v[i] % 9 + 1; num.textContent = String(v[i]); G.snd.ui('click'); }, 'btn alt'), dn = btn('▼', () => { v[i] = (v[i] + 7) % 9 + 1; num.textContent = String(v[i]); G.snd.ui('click'); }, 'btn alt'); num.style.background = c.c; up.ariaLabel = `${c.n} up`; dn.ariaLabel = `${c.n} down`; w.append(up, num, dn); row.append(w); });
    d.append(h('p', '', 'White, gold, purple.'), row, btn('Open the vault', () => { G.ui.close(); this.open(v); })); b.append(d);
  }
  private open(code: number[]) {
    const P = this.plan!, p = G.player.p; if (code.join() !== P.code.join()) { G.snd.roy('buzz'); this.stun = 6; G.player.emote('Hit_Chest', 1.2); this.glitterOn(4); G.ui.toast('Wrong code. Vault jammed for a few seconds.', 'warn'); return; }
    if (this.practice) { if (this.solo?.claim(ME, code, p.x, p.z, this.clock)) this.sync(this.solo.state()); } else void G.net.royal({ op: 'claim', code }).then(r => { if (!r.ok) G.ui.toast('Stand closer to the vault', 'warn'); });
  }
  /** The torn piece of map that shows where the vault is. It may be turned. */
  private tornMap(fresh = false) {
    if (this.torn && !fresh) return this.torn; const P = this.plan!, c = h('canvas', 'torn'); if (!fresh) this.torn = c; const m = G.world.meta, img = new Image(); c.width = c.height = 180; c.ariaLabel = 'A torn piece of the campus map with an X on it';
    img.onload = () => { const g = c.getContext('2d')!, k = .8, S = 200 * k, sx = (P.vault.x - m.x0) * k - S / 2, sz = (P.vault.z - m.z0) * k - S / 2, r = rng(P.seed + 99); g.save(); g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, q = 70 + r() * 18; g.lineTo(90 + Math.cos(a) * q, 90 + Math.sin(a) * q); } g.closePath(); g.clip(); g.translate(90, 90); g.rotate(P.turn * Math.PI / 2); g.drawImage(img, sx, sz, S, S, -90, -90, 180, 180); g.strokeStyle = '#d0021b'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, -10); g.lineTo(10, 10); g.moveTo(10, -10); g.lineTo(-10, 10); g.stroke(); g.restore(); };
    img.src = 'data/map.jpg'; return c;
  }

  // ---------------- the three puzzles
  private puzzle(kind: string, ok: () => void) {
    const P = this.plan!, ui = G.ui, el = ui.modal('roy', undefined, { esc: () => ui.close() }); el.classList.add('clear'); const d = h('div', 'dlg roypz'), msg = h('p', 'pm'), done = () => { G.snd.ui('found'); msg.textContent = 'Solved.'; setTimeout(() => { if (d.isConnected) { ui.close(); ok(); } }, 600); };
    if (kind === 'simon') {
      const C = ['#f4f2ee', '#e8c547', '#4b2e83', '#b9a5e3'], F = [330, 392, 494, 587], pads = C.map((c, i) => { const b = btn('', () => press(i), 'pad'); b.style.background = c; b.ariaLabel = ['blue', 'gold', 'purple', 'green'][i]; return b; }), grid = h('div', 'simon'); grid.append(...pads); let round = 3, at = 0, busy = true;
      const flash = (i: number) => { pads[i].classList.add('lit'); G.snd.roy('note', F[i]); setTimeout(() => pads[i].classList.remove('lit'), 320); }, show = () => { busy = true; at = 0; msg.textContent = `Watch. ${round} notes.`; P.simon.slice(0, round).forEach((q, k) => setTimeout(() => { if (d.isConnected) flash(q); }, 700 + k * 520)); setTimeout(() => { busy = false; msg.textContent = 'Your turn.'; }, 700 + round * 520); };
      const press = (i: number) => { if (busy) return; flash(i); if (i !== P.simon[at]) { G.snd.roy('buzz'); msg.textContent = 'Wrong note'; round = 3; setTimeout(show, 900); return; } if (++at === round) { if (round === P.simon.length) { busy = true; done(); return; } round++; setTimeout(show, 600); } };
      d.append(h('h2', '', 'The humming stone'), h('p', '', 'Repeat the tune'), grid, msg); setTimeout(show, 300);
    } else if (kind === 'lights') {
      let b = [...P.lights], moves = 0; const grid = h('div', 'lights'), cells = b.map((_, i) => btn('', () => { lightsPress(b, i); moves++; G.snd.ui('click'); draw(); if (b.every(x => !x)) done(); }, 'cell')), draw = () => { cells.forEach((c, i) => c.classList.toggle('on', !!b[i])); msg.textContent = `${b.filter(x => x).length} runes still lit · ${moves} presses`; }; grid.append(...cells);
      d.append(h('h2', '', 'The burning runes'), h('p', '', 'Turn every light off'), grid, msg, btn('Start over', () => { b = [...P.lights]; moves = 0; draw(); }, 'btn alt')); draw();
    } else {
      let b = [...P.slide]; const grid = h('div', 'slide'), LAB = ['', 'U', 'W', '★', 'R', 'O', 'Y', 'A', 'L'], draw = () => { grid.replaceChildren(...b.map((v, i) => { const c = btn(LAB[v], () => move(i), v ? 'tile' : 'tile gap'); c.disabled = !v; return c; })); }, move = (i: number) => { if (!slideMoves(b).includes(i)) return; const g = b.indexOf(0); b[g] = b[i]; b[i] = 0; G.snd.ui('click'); draw(); if (b.every((v, k) => v === (k + 1) % 9)) done(); };
      d.append(h('h2', '', 'The scrambled stone'), h('p', '', 'U W ★ / R O Y / A L'), grid, msg, btn('Start over', () => { b = [...P.slide]; draw(); }, 'btn alt')); draw();
    }
    d.append(btn('Step away', () => ui.close(), 'btn alt')); el.append(d);
  }

  // ---------------- mischief
  private mischief(dt: number) {
    if (!this.plan) return; const s = this.s, p = G.player.p, me = this.me; const taken = new Set(s.taken);
    this.boxes.forEach((b, i) => { b.visible = s.phase === 'run' && !taken.has(i); if (!b.visible) return; b.children[0].rotation.y += dt * 1.6; b.children[0].position.y = 1 + Math.sin(G.t * 2.2 + i) * .15; if (this.ph === 'hunt' && me && me.inv.length < 2 && Math.abs(b.position.x - p.x) < 1.8 && Math.hypot(b.position.x - p.x, b.position.z - p.z) < 1.6 && !b.userData.asked) this.grab(i, b); });
    // peels: anyone who steps on one goes down
    for (const t of this.peels) { if (G.t > t.until) { t.g.removeFromParent(); continue; } const fresh = G.t - t.t < 1.5; if (this.ph === 'hunt' && !(fresh && t.from === this.id) && Math.hypot(t.x - p.x, t.z - p.z) < 1) { t.until = 0; t.g.removeFromParent(); this.slip(); } for (const b of this.bots) if (b.ph === 'walk' && Math.hypot(t.x - b.x, t.z - b.z) < 1 && !(fresh && t.from === b.id)) { t.until = 0; t.g.removeFromParent(); this.botHit(b, 'peel'); } }
    this.peels = this.peels.filter(t => G.t <= t.until);
  }
  private grab(i: number, b: THREE.Group) {
    b.userData.asked = true; setTimeout(() => b.userData.asked = false, 1500);
    if (this.practice && this.solo) { if (this.solo.box(ME, i, this.clock)) this.sync(this.solo.state()); } else void G.net.royal({ op: 'box', i });
  }
  /** The nearest rival within 45 m: a player online, a bot in practice. */
  private rival(): { id: string; x: number; z: number } | null {
    const p = G.player.p; let best: { id: string; x: number; z: number } | null = null, bd = 45;
    if (this.practice) { for (const b of this.bots) if (b.ph !== 'bus' && b.ph !== 'sky' && b.ph !== 'out') { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; best = { id: b.id, x: b.x, z: b.z }; } } }
    else for (const [id, o] of G.others.map) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd && this.s.players.some(q => q.id === id && q.in)) { bd = d; best = { id, x: o.x, z: o.z }; } }
    return best;
  }
  private useSab() {
    const me = this.me, k = me?.inv[0]; if (!k) { G.ui.toast('No pranks'); return; } const p = G.player.p, r = k === 'peel' ? null : this.rival(); if (k !== 'peel' && !r) { G.ui.toast('No rival within 150 ft'); return; }
    const x = k === 'peel' ? p.x - Math.sin(G.player.yaw) * 1.4 : r!.x, z = k === 'peel' ? p.z - Math.cos(G.player.yaw) * 1.4 : r!.z;
    if (this.practice && this.solo) { if (this.solo.use(ME, k)) { this.sync(this.solo.state()); this.onSab({ from: ME, k, to: r?.id ?? null, x, z }); } } else void G.net.royal({ op: 'sab', k, to: r?.id, x, z });
  }
  /** A prank happened: from the server online, or straight from practice. */
  onSab(d: { from: string; k: Sab; to: string | null; x: number; z: number }) {
    if (!this.on) return; const mine = d.from === this.id, toMe = d.to === this.id, who = this.name(d.to ?? ''), by = this.name(d.from);
    if (d.k === 'peel') { const g = makePeel(); g.position.set(d.x, G.world.T.at(d.x, d.z) + .02, d.z); g.rotation.y = Math.random() * 6; G.scene.add(g); this.peels.push({ g, x: d.x, z: d.z, t: G.t, from: d.from, until: G.t + 90 }); if (mine) G.ui.toast('Banana peel placed'); return; }
    if (mine) G.ui.toast(`${SAB_NAME[d.k]} sent to ${who}.`, 'note');
    if (d.k === 'goose') this.goose(d.to ?? '', d.x, d.z);
    if (toMe) { G.ui.toast(`${by} hit you with a ${SAB_NAME[d.k]}.`, 'warn'); if (d.k === 'glitter') this.glitterOn(7); else if (d.k === 'email') this.emails(); }
    const b = this.bots.find(q => q.id === d.to); if (b) this.botHit(b, d.k);
  }
  private slip() { const P = G.player; this.stun = 1.8; P.v.set(0, 0, 0); P.emote('Hit_Knockback', 1.8); P.shake = .4; G.snd.foot('land', 1.4); G.ui.toast('Banana peel', 'warn'); }
  private glitterOn(sec: number) {
    this.glitter = sec; const g = this.fx.querySelector('.glit') ?? this.fx.appendChild(h('div', 'glit')); g.replaceChildren(); for (let i = 0; i < 160; i++) { const s = h('i'); s.style.left = Math.random() * 100 + '%'; s.style.top = Math.random() * 100 + '%'; s.style.background = ['#e8c547', '#ff7ad9', '#7af0ff', '#b07cf0', '#ffffff'][i % 5]; s.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's'; const z = 6 + Math.random() * 22; s.style.width = s.style.height = z + 'px'; g.append(s); }
  }
  private emails() {
    G.input.unlock(); const L = [...MAILS].sort(() => Math.random() - .5).slice(0, 5); L.forEach(([f, t], i) => setTimeout(() => { if (!this.on) return; const m = h('div', 'mail'); m.style.left = 8 + Math.random() * 55 + '%'; m.style.top = 10 + Math.random() * 55 + '%'; m.append(h('small', '', f), h('b', '', t), h('p', '', ''), btn('Unsubscribe', () => { m.remove(); G.snd.ui('close'); }, 'btn')); this.fx.append(m); G.snd.ui('msg'); }, i * 450));
  }
  /** A goose chases someone for nine seconds and slows them down while it is close. */
  private goose(to: string, x: number, z: number) { const g = makeGoose(); const a = Math.random() * 6.283; g.position.set(x + Math.cos(a) * 7, G.world.T.at(x, z), z + Math.sin(a) * 7); G.scene.add(g); this.gooses.push({ g, x, z, t: G.t, to, until: G.t + 9 }); G.snd.roy('honk'); }
  private effects(dt: number) {
    const P = G.player; let slow = 1;
    for (const t of this.gooses) {
      const g = t.g, tg = t.to === this.id ? P.p : this.bots.find(b => b.id === t.to) ?? G.others.map.get(t.to ?? ''), gone = G.t > t.until; if (!tg) { t.until = 0; continue; }
      const dx = tg.x - g.position.x, dz = tg.z - g.position.z, d = Math.hypot(dx, dz); if (gone) { g.position.y += dt * 6; g.position.x -= dx / (d || 1) * dt * 8; g.position.z -= dz / (d || 1) * dt * 8; } else if (d > 1.1) { const sp = Math.min(d * 2, 7.2) * dt; g.position.x += dx / d * sp; g.position.z += dz / d * sp; g.position.y = G.world.T.at(g.position.x, g.position.z); }
      g.rotation.y = Math.atan2(dx, dz) * (gone ? -1 : 1); g.children.filter(c => c.name === 'wing').forEach((w, i) => w.rotation.z = Math.sin(G.t * 24) * (i ? .8 : -.8)); if (!gone && d < 2.6) { if (t.to === this.id) slow = .4; if (Math.random() < dt * 1.6 && Math.hypot(g.position.x - P.p.x, g.position.z - P.p.z) < 60) G.snd.roy('honk'); }
      if (gone && G.t > t.until + 4) { g.removeFromParent(); t.until = -1; }
    }
    this.gooses = this.gooses.filter(t => t.until !== -1 && (t.until > 0 || t.g.parent)); P.pace = slow; if (slow < 1 && G.t > this.honkT) { this.honkT = G.t + 8; G.ui.toast('Goose', 'warn'); }
    if (this.glitter > 0) { this.glitter -= dt; if (this.glitter <= 0) this.fx.querySelector('.glit')?.remove(); }
  }
  /** A colored ring that grows out of the ground, for a ping or a woken stone. */
  private ring(x: number, z: number, c: string) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .12, 6, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.set(x, G.world.T.at(x, z) + .3, z); G.scene.add(m); this.things.push({ g: m as unknown as THREE.Group, x, z, t: G.t, until: G.t + 1.6 }); }
  /** Spinning boxes, glowing stones, rings, the token on the vault. */
  private decor(dt: number) {
    for (const t of this.things) { const k = (G.t - t.t) / (t.until - t.t); t.g.scale.setScalar(1 + k * 40); ((t.g as unknown as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 1 - k; if (k >= 1) t.g.removeFromParent(); } this.things = this.things.filter(t => G.t < t.until);
    const n = this.me?.step ?? 0, P = this.plan; if (!P) return; for (const s of this.stones) { const i = P.stones.findIndex(q => q.id === s.userData.id), on = i >= 0 && i < n, ring = s.getObjectByName('ring') as THREE.Mesh, face = s.getObjectByName('face') as THREE.Mesh; (ring.material as THREE.MeshBasicMaterial).color.set(on ? P.stones[i].color.c : '#8d84a8'); (face.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? .9 + Math.sin(G.t * 3) * .2 : .1; ring.rotation.z += dt * (on ? 1.5 : .2); }
    const tok = this.vault.getObjectByName('tok'); if (tok) { tok.rotation.y += dt * 2; tok.position.y = 2.1 + Math.sin(G.t * 2) * .12; tok.visible = this.ph !== 'show'; }
  }
  /** The big words in the middle of the screen. */
  private say(t: string) { if (G.ui.blocking) t = ''; // never over a menu
    if (this.big.textContent !== t) { this.big.textContent = t; this.big.style.display = t ? '' : 'none'; } }

  // ---------------- practice rivals
  private async makeBots() {
    const L: Bot[] = []; for (let i = 0; i < BOTS; i++) { const p = await Person.make(randomLook(9000 + i * 131 + Math.floor(Math.random() * 1e5))); p.root.visible = false; G.scene.add(p.root); L.push({ id: 'bot' + i, n: NAMES[i % NAMES.length], p, chute: makeChute(), x: 0, y: 0, z: 0, yaw: 0, ph: 'bus', jk: 0, lx: 0, lz: 0, route: [], ri: 0, step: 0, t: 0, skill: 1, stun: 0, sk: '', sabT: 0, acc: 0 }); if (!this.on) { L.forEach(b => { b.p.dispose(); b.chute.removeFromParent(); }); return; } }
    this.bots = L; this.resetBots();
  }
  private resetBots() { this.bots.forEach((b, i) => { b.ph = 'bus'; b.step = 0; b.stun = 0; b.jk = .28 + Math.random() * .5; b.skill = 1 + (i / BOTS) * 2.2 + Math.random() * .4; b.sabT = 30 + Math.random() * 90; b.p.root.visible = false; b.chute.visible = false; }); }
  private botsIdle(_dt: number) { for (const b of this.bots) if (this.s.phase !== 'over') { b.p.root.visible = false; b.chute.visible = false; } }
  private botsUpdate(dt: number, now: number) {
    const P = this.plan!, bus = busAt(P, now - this.s.at), cam = G.cam.position, me = G.player.p;
    if (this.ph === 'hunt') this.botSabT -= dt;
    for (const b of this.bots) {
      const T = (x: number, z: number) => G.world.T.at(x, z); let clip = 'Idle_Loop', sp = 0;
      if (b.ph === 'bus') { b.x = bus.x; b.z = bus.z; b.y = bus.y - 3; if (bus.k >= b.jk && inside(bus.x, bus.z) > 25 || bus.k > .97) { b.ph = 'sky'; const pool = [...P.stones.slice(0, 1), P.vault, ...this.boxAt.map(([x, z]) => ({ x, z }))], tg = Math.random() < .45 ? P.stones[0] : pool[Math.floor(Math.random() * pool.length)], [lx, lz] = G.game.stand(tg.x + (Math.random() - .5) * 80, tg.z + (Math.random() - .5) * 80); b.lx = lx; b.lz = lz; } }
      else if (b.ph === 'sky' || b.ph === 'glide') { const dx = b.lx - b.x, dz = b.lz - b.z, d = Math.hypot(dx, dz), hs = b.ph === 'sky' ? 16 : 10, gy = T(b.x, b.z); if (d > .5) { b.x += dx / d * Math.min(d, hs * dt); b.z += dz / d * Math.min(d, hs * dt); b.yaw = Math.atan2(dx, dz); } b.y -= (b.ph === 'sky' ? 26 : 5.5) * dt; const roof = G.phys.castRay(new G.R.Ray({ x: b.x, y: b.y + 12, z: b.z }, { x: 0, y: -1, z: 0 }), 12, true, undefined, grp(CG.CHAR, CG.BUILD)); if (roof && d > 2) b.y = Math.max(b.y, b.y + 12 - roof.timeOfImpact); /* nobody sinks through a roof on the way */ if (b.ph === 'sky' && b.y - gy < 55) b.ph = 'glide'; if (b.y <= gy) { b.y = gy; b.ph = 'think'; b.t = 20 + 30 * b.skill + Math.random() * 25; b.chute.visible = false; } clip = b.ph === 'sky' ? 'Emote_Skydive' : 'Emote_Glide'; }
      else if (b.stun > 0) { b.stun -= dt; clip = b.sk === 'peel' ? 'Hit_Knockback' : b.sk === 'email' ? 'Idle_TalkingPhone_Loop' : b.sk === 'glitter' ? 'Idle_No_Loop' : 'Sprint_Loop'; if (b.sk === 'goose') { b.yaw += dt * 3; sp = 5; } }
      else if (b.ph === 'think') { clip = 'Idle_TalkingPhone_Loop'; if ((b.t -= dt) < 0) { const tg = b.step < 3 ? P.stones[b.step] : P.vault, dx = CENTER[0] - tg.x, dz = CENTER[1] - tg.z, l = Math.hypot(dx, dz) || 1, ex = tg.x + dx / l * 1.7, ez = tg.z + dz / l * 1.7, r = G.game.ped.find(b.x, b.z, ex, ez); b.route = [...(r?.p ?? []), [ex, ez]]; b.ri = 0; b.ph = 'walk'; } }
      else if (b.ph === 'walk') { const [tx, tz] = b.route[b.ri], dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz); if (d < .6) { if (++b.ri >= b.route.length) { b.ph = b.step < 3 ? 'solve' : 'open'; b.t = b.step < 3 ? 12 + 14 * b.skill + Math.random() * 10 : 4; } } else { b.yaw += angDiff(b.yaw, Math.atan2(dx, dz)) * damp(8, dt); sp = 4.3; clip = 'Jog_Fwd_Loop'; } }
      else if (b.ph === 'solve') { clip = 'Idle_Talking_Loop'; if ((b.t -= dt) < 0) { b.step++; this.solo?.step(b.id, b.step); b.ph = 'think'; b.t = 15 + 32 * b.skill + Math.random() * 30; } }
      else if (b.ph === 'open') { clip = 'Idle_Talking_Loop'; if ((b.t -= dt) < 0 && this.solo) { b.ph = 'out'; if (this.solo.claim(b.id, P.code, P.vault.x, P.vault.z, this.clock)) this.sync(this.solo.state()); } }
      if (sp) { b.x += Math.sin(b.yaw) * sp * dt; b.z += Math.cos(b.yaw) * sp * dt; } if (b.ph !== 'bus' && b.ph !== 'sky' && b.ph !== 'glide') b.y = T(b.x, b.z);
      // pranks: now and then a bot near the player plays one on them
      if (this.ph === 'hunt' && b.ph !== 'bus' && b.ph !== 'sky' && b.ph !== 'glide' && (b.sabT -= dt) < 0 && this.botSabT < 0 && Math.hypot(b.x - me.x, b.z - me.z) < 35) { b.sabT = 70 + Math.random() * 80; this.botSabT = 35 + Math.random() * 25; const k = (['glitter', 'email', 'goose', 'goose'] as Sab[])[Math.floor(Math.random() * 4)]; this.onSab({ from: b.id, k, to: ME, x: me.x, z: me.z }); }
      this.drawBot(b, clip, dt, cam);
    }
  }
  private botHit(b: Bot, k: Sab) { b.stun = k === 'peel' ? 3 : k === 'goose' ? 9 : k === 'email' ? 10 : 7; b.sk = k; if (k === 'peel') b.p.once('Hit_Knockback', undefined, 1.2); }
  private drawBot(b: Bot, clip: string, dt: number, cam: THREE.Vector3) {
    const d = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z), R = b.p.root, show = b.ph !== 'bus' && d < 230; R.visible = show; b.chute.visible = show && b.ph === 'glide'; if (!show) return;
    const sky = b.ph === 'sky', q = sky ? 1.2 : 0; R.rotation.set(q, b.yaw, 0, 'YXZ'); R.position.set(b.x - Math.sin(q) * Math.sin(b.yaw), b.y + 1 - Math.cos(q), b.z - Math.sin(q) * Math.cos(b.yaw)); if (b.ph === 'glide') b.chute.rotation.y = b.yaw;
    b.acc += dt; const every = d < 40 ? 1 : d < 100 ? 2 : 4; if (Math.round(G.t * 60) % every) return; b.p.setLod(d < 14 ? 0 : d < 45 ? 1 : 2); b.p.play(clip, .2); b.p.update(b.acc); b.acc = 0; if (b.ph === 'glide') grip(b.chute, b.p);
  }
  /** Dots for the minimap: bots and rivals close by. */
  mini(dot: (x: number, z: number, c: string, r?: number) => void) { if (!this.on) return; const p = G.player.p; for (const b of this.bots) if (b.ph !== 'bus' && Math.hypot(b.x - p.x, b.z - p.z) < 90) dot(b.x, b.z, '#ff6a6a', 6); const c = this.circle; if (c) dot(c.x, c.z, 'rgba(255,201,74,.25)', 0); }

  // ---------------- the winner's moment
  private victory(id: string, ms: number) {
    const P = G.player, mine = id === this.id, b = this.bots.find(q => q.id === id), o = G.others.map.get(id); this.land(true); G.ui.closeAll(); this.ph = 'show'; this.showT = 0; this.winName = this.name(id);
    if (mine) this.showAt.copy(P.p); else if (b) this.showAt.set(b.x, b.y, b.z); else if (o) this.showAt.set(o.x, o.y, o.z); else this.showAt.set(this.plan!.vault.x, G.world.T.at(this.plan!.vault.x, this.plan!.vault.z), this.plan!.vault.z);
    this.showAt.y = Math.max(this.showAt.y, G.world.T.at(this.showAt.x, this.showAt.z));
    { const v = this.plan!.vault, d = Math.hypot(this.showAt.x - v.x, this.showAt.z - v.z); this.showA = d > .3 ? Math.atan2(this.showAt.x - v.x, this.showAt.z - v.z) : 2.2; }
    if (mine) { P.emote('Dance_Loop', 0); } if (b) { b.ph = 'out'; b.p.play('Dance_Loop', .3); }
    this.bars.style.display = ''; this.hud.style.display = 'none'; G.ui.show(false); this.tok.visible = this.beam.visible = this.sparks.visible = true; this.flyover.visible = true; G.snd.roy('fanfare');
    const w = h('div', 'roywin'); w.append(h('b', '', '#1'), h('strong', '', 'UW ROYALE'), h('span', '', `${this.winName} found the UW Token in ${fmt(ms)}`)); this.fx.replaceChildren(w); this.glitter = 0;
    setTimeout(() => { if (this.ph === 'show') this.endShow(); }, 12500);
  }
  private showUpdate(dt: number) {
    const t = this.showT += dt, w = this.showAt, b = this.bots.find(q => q.id === this.s.winner?.id); if (b) { b.p.update(dt); b.p.root.visible = true; }
    this.tok.position.set(w.x, w.y + 2.2 + Math.min(1, t / 1.5) * .4 + Math.sin(t * 2) * .08, w.z); this.tok.rotation.y += dt * 3; this.tok.scale.setScalar(Math.min(1, t * 1.5) * .9);
    this.beam.position.set(w.x, w.y + 200, w.z); (this.beam.material as THREE.MeshBasicMaterial).opacity = .16 + Math.sin(t * 4) * .05;
    this.flyover.position.set(w.x - 160 + t * 26, w.y + 48, w.z + 30); this.flyover.rotation.y = Math.PI / 2;
    const S = this.spark; if ((S.t -= dt) < 0) { S.t = .4; this.burst(w.x + (Math.random() - .5) * 50, w.y + 28 + Math.random() * 20, w.z + (Math.random() - .5) * 50); }
    const pa = this.sparks.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < 900; i++) { if (S.life[i] <= 0) { S.p[i * 3 + 1] = -1e4; continue; } S.life[i] -= dt; S.v[i * 3 + 1] -= 9 * dt; for (let k = 0; k < 3; k++) { S.v[i * 3 + k] *= 1 - dt * .9; S.p[i * 3 + k] += S.v[i * 3 + k] * dt; } } pa.needsUpdate = true;
  }
  private burst(x: number, y: number, z: number) {
    const S = this.spark, col = this.sparks.geometry.attributes.color as THREE.BufferAttribute, c = new THREE.Color([GOLD, PURPLE, '#e8e4da', GOLD, '#8b6fc4'][Math.floor(Math.random() * 5)]); for (let j = 0; j < 90; j++) { const i = S.n = (S.n + 1) % 900, a = Math.random() * 6.283, e = Math.acos(Math.random() * 2 - 1), sp = 10 + Math.random() * 6; S.p.set([x, y, z], i * 3); S.v.set([Math.sin(e) * Math.cos(a) * sp, Math.cos(e) * sp, Math.sin(e) * Math.sin(a) * sp], i * 3); S.life[i] = 1.4 + Math.random() * .8; col.setXYZ(i, c.r, c.g, c.b); } col.needsUpdate = true;
    if (Math.hypot(x - G.cam.position.x, z - G.cam.position.z) < 200) G.snd.roy('firework');
  }
  /** The camera swoops down around the winner during the moment. True when it is driving the camera. */
  camera(dt: number) {
    if (!this.on) return false; const c = G.cam;
    if (this.ph === 'bus') { const P = G.player, l = G.input.look(); P.cy -= l.x; P.cp = clamp(P.cp + l.y, -.2, 1.2); const b = this.bus.position, r = 46; c.position.set(b.x + Math.sin(P.cy) * Math.cos(P.cp) * r, b.y + 2 + Math.sin(P.cp) * r, b.z + Math.cos(P.cy) * Math.cos(P.cp) * r); c.lookAt(b.x, b.y + 4, b.z); void dt; return true; }
    if (this.ph !== 'show') return false; const t = this.showT, w = this.showAt, k = Math.min(1, t / 9), e = 1 - Math.pow(1 - k, 3), a = this.showA + Math.sin(t * .35) * .9, r = lerp(30, 6.5, e), y = lerp(22, 1.8, e);
    c.position.set(w.x + Math.sin(a) * r, w.y + y, w.z + Math.cos(a) * r);
    // stay out of walls and above the ground
    { const d = this.v.set(c.position.x - w.x, c.position.y - w.y - 1.6, c.position.z - w.z), l = d.length(); d.divideScalar(l); const hit = G.phys.castRay(new G.R.Ray({ x: w.x, y: w.y + 1.6, z: w.z }, d), l, true, undefined, grp(CG.CHAR, CG.TERRAIN | CG.BUILD | CG.PROP)); if (hit) { const q = Math.max(2.5, hit.timeOfImpact - .5); c.position.set(w.x + d.x * q, w.y + 1.6 + d.y * q, w.z + d.z * q); } c.position.y = Math.max(c.position.y, G.world.T.at(c.position.x, c.position.z) + .6); }
    c.lookAt(w.x, w.y + 1.6 + (1 - e) * 2, w.z); return true;
  }
  private endShow() { this.bars.style.display = 'none'; G.ui.show(true); this.tok.visible = this.beam.visible = this.sparks.visible = this.flyover.visible = false; this.fx.replaceChildren(); this.ph = 'done'; this.hud.style.display = ''; G.player.emote('Idle_Loop', .1); this.results(); }
  private results() {
    if (!this.on) return; const s = this.s, L = [...s.players].filter(p => p.in).sort((a, b) => (b.id === s.winner?.id ? 1 : 0) - (a.id === s.winner?.id ? 1 : 0) || b.step - a.step), { b } = G.ui.paper('roy', s.winner ? `${this.name(s.winner.id)} wins UW Royale` : 'Time ran out'), ol = h('ol', 'royres');
    L.slice(0, 12).forEach((p, i) => { const li = h('li', p.id === this.id ? 'me' : ''); li.append(h('span', '', `${i + 1}. ${this.name(p.id)}`), h('em', '', p.id === s.winner?.id ? 'UW Token' : `${p.step} of 3 stones`)); ol.append(li); });
    const rank = (p: { id: string; step: number }) => p.id === s.winner?.id ? 4 : p.step, me = L.find(p => p.id === this.id), mine = me ? L.filter(p => rank(p) > rank(me)).length + 1 : 0, tie = me ? L.filter(p => rank(p) === rank(me)).length > 1 : false; b.append(h('p', '', mine ? `You placed ${mine} of ${L.length}${tie ? ', tied' : ''}.` : ''), ol);
    const g = h('div', 'pm'); if (this.practice) g.append(btn('Play again', () => { G.ui.close(); this.begin('practice'); }, 'btn'), btn('Back to campus', () => { G.ui.close(); this.end(); }, 'btn alt')); else g.append(btn('Stay for the next match', () => G.ui.close(), 'btn'), btn('Leave UW Royale', () => { G.ui.close(); this.quit(); }, 'btn alt')); b.append(g);
  }

  // ---------------- the panel on the left
  private paintHud(now: number) {
    const s = this.s, me = this.me, P = this.plan, el = this.hud; if (G.ui.blocking || this.ph === 'show') { el.style.display = 'none'; return; } el.style.display = '';
    let head = '', sub = ''; const left = Math.max(0, s.until - now);
    if (!this.botsReady && this.practice) head = 'Getting ready'; else if (s.phase === 'wait') { head = 'UW Royale'; sub = `${s.players.length} of ${2} players`; } else if (s.phase === 'lobby') { head = this.practice && s.until > 1e8 ? 'Loading' : `Bus in ${Math.ceil(left / 1000)}`; sub = `${s.players.length} ${s.players.length === 1 ? 'player' : 'players'}`; }
    else if (s.phase === 'run') { head = fmt(Math.max(0, MAX_MS - (now - s.at))); sub = this.ph === 'watch' ? 'Watching' : ''; } else { head = s.winner ? `${this.name(s.winner.id)} won` : 'Time!'; sub = ''; }
    const kids: HTMLElement[] = [h('b', '', head), h('small', '', sub)];
    if (P && me?.in && s.phase === 'run' && this.ph !== 'watch') {
      const n = me.step, cl = P.clues[n], c = h('div', 'clue'); c.append(h('em', '', n < 3 ? `Clue ${n + 1} of 4 · ${['A riddle', 'A secret code', 'A compass reading'][n]}` : 'Clue 4 of 4 · A torn map'), h('p', '', cl.text)); if (n === 3) c.append(this.tornMap()); kids.push(c);
      const dg = h('div', 'digits'); P.stones.forEach((st, i) => { const q = h('i', '', i < n ? String(st.digit) : '?'); q.style.background = st.color.c; q.title = st.color.n; dg.append(q); }); kids.push(dg);
      if (me.inv.length) kids.push(h('p', 'keys', `${G.input.label('sab')}: ${me.inv.map(k => SAB_NAME[k]).join(' · ')}`)); kids.push(h('p', 'keys', `${G.input.label('sense')}: Sense${this.senseT > 0 ? ` (${Math.ceil(this.senseT)} s)` : ''}`));
      
      const top = [...s.players].filter(p => p.in && p.id !== this.id).sort((a, b) => b.step - a.step).slice(0, 3); if (top.length) { const ol = h('ol'); for (const p of top) { const li = h('li'); li.append(h('span', '', this.name(p.id)), h('em', '', '●'.repeat(p.step) + '○'.repeat(3 - p.step))); ol.append(li); } kids.push(ol); }
    }
    el.replaceChildren(...kids);
  }
  /** Map overlay: the search circle and the vault once the torn map is in hand. */
  drawMap(g: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, k: number) { const c = this.circle; if (!c) return; g.beginPath(); g.arc(X(c.x), Z(c.z), c.r * k, 0, 7); g.fillStyle = 'rgba(255,201,74,.18)'; g.fill(); g.strokeStyle = '#e8c547'; g.lineWidth = 3; g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]); }
  /** How a player in the air looks to everyone else. */
  wire(): 'bus' | 'fly' | 'glide' | '' { return this.ph === 'bus' ? 'bus' : this.ph === 'sky' ? 'fly' : this.ph === 'glide' ? 'glide' : ''; }
  /** A glider over another player who is gliding. */
  remote(root: THREE.Object3D, on: boolean, p?: Person) { let c = root.userData.chute as THREE.Group | undefined; if (!on && !c) return; if (!c) { c = makeChute(); c.removeFromParent(); root.add(c); root.userData.chute = c; } c.visible = on; if (on && p) grip(c, p); }
}
