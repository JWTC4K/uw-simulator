/** Undead: dances in Red Square in front of his phone. Join him and the recording ends up on InstaClout. */
import * as THREE from 'three';
import { G, clamp } from '../core/ctx';
import { CG, grp } from '../world/world';
import { Person, type Look } from '../npc/chars';
import type { Prompt } from '../game/game';
import { dressUndead, tripod } from './puffer';
import { BEAT, DANCES, LOOP, makeDances } from './dances';

const NAME = 'Jimmy', USER = 'undead865';
const LOOK: Look = { shape: 'm1', outfit: 8, hair: 0, skin: 0, hairTint: '#100e10', pant: '#1d1e22', h: 1.02 };
/** He faces the phone with Suzzallo behind him. */
const AT = { x: -273, z: 231 }, YAW = -Math.PI / 2, REACH = 3.5, GAP = 1.3;
/** A clip is a sheet of square frames, one full dance loop, so it repeats without a jump. */
const COLS = 8, ROWS = 4, SIZE = 240, FRAMES = COLS * ROWS;

export class Undead {
  /** Dances in a fresh order for each round. */ private order = [...DANCES]; person: Person | null = null; on = false; private stage!: THREE.Group; private y = 0; private t = 0; private n = 0; private beat = -1; private look = document.createElement('canvas'); private tex = new THREE.CanvasTexture(this.look); private sheet: HTMLCanvasElement | null = null; private got = -1; private done: (() => void) | null = null; private tmp = new THREE.Vector3(); private solid?: { setEnabled(on: boolean): void }[];

  async init() {
    for (const q of G.s.posts) if (q.clip && q.who === 'Undead') q.who = USER; // saved before he had a username
    const p = await Person.make({ ...LOOK }); this.y = G.world.T.at(AT.x, AT.z); makeDances(p.bones); dressUndead(p); p.root.position.set(AT.x, this.y, AT.z); p.root.rotation.y = YAW; G.scene.add(p.root); this.person = p; p.play(DANCES[0], 0);
    this.look.width = 72; this.look.height = 152; this.tex.colorSpace = THREE.SRGBColorSpace; this.screen(null); this.stage = tripod(this.tex); const x = AT.x + Math.sin(YAW) * REACH, z = AT.z + Math.cos(YAW) * REACH, y = G.world.T.at(x, z); this.stage.position.set(x, y, z); this.stage.rotation.y = YAW + Math.PI; G.scene.add(this.stage);
    const C = G.R.ColliderDesc; this.solid = [C.cylinder(.65, .3).setTranslation(x, y + .65, z), C.cylinder(.85, .36).setTranslation(AT.x, this.y + .85, AT.z)].map(d => G.phys.createCollider(d.setCollisionGroups(grp(CG.PROP, 0xffff)))); p.root.visible = this.stage.visible = false;
  }
  /** The phone shows what it films: the last captured frame, or a stand-in while nobody looks closely. */
  private screen(src: HTMLCanvasElement | null) {
    const c = this.look.getContext('2d')!, w = 72, h = 152; if (src) { const k = Math.min(src.width / w, src.height / h), a = w * k, b = h * k; c.drawImage(src, (src.width - a) / 2, (src.height - b) / 2, a, b, 0, 0, w, h); } else { c.fillStyle = '#9aa4ad'; c.fillRect(0, 0, w, h); c.fillStyle = '#8d5a4a'; c.fillRect(0, 96, w, h); c.fillStyle = '#f0620f'; c.beginPath(); c.ellipse(36, 62, 8, 10, 0, 0, 7); c.ellipse(36, 88, 14, 18, 0, 0, 7); c.fill(); c.fillStyle = '#1d1e22'; c.fillRect(27, 102, 7, 26); c.fillRect(38, 102, 7, 26); }
    c.fillStyle = '#111'; c.fillRect(0, 132, w, 20); c.fillStyle = '#d11'; c.beginPath(); c.arc(36, 142, 6, 0, 7); c.fill(); this.tex.needsUpdate = true;
  }
  private get away() { return G.royale.on || G.titan.on || G.mog.on || G.chess.on || !!G.mission?.air || !!G.mission?.away; }

  prompts(L: Prompt[]) {
    const p = G.player.p; if (this.on || this.away || !this.person?.root.visible || G.player.mode !== 'foot') return; const d = Math.hypot(AT.x - p.x, AT.z - p.z);
    if (d < 3 && Math.abs(p.y - this.y) < 1.5) L.push({ label: `Dance with ${NAME}`, go: () => void this.join(), d: -.4 });
  }

  /** Three loops side by side. The last one is seen through the phone and recorded. */
  async join() {
    const u = this.person, P = G.player; if (this.on || !u) return; this.on = true; G.game.scene = true; await G.ui.fade(true);
    const x = AT.x + Math.cos(YAW) * GAP, z = AT.z - Math.sin(YAW) * GAP; P.teleport(x, G.world.T.at(x, z) + .05, z, YAW); P.v.set(0, 0, 0); this.start(0); G.crowd.arena = { x: AT.x + Math.sin(YAW) * 1.7, z: AT.z - Math.sin(YAW) * GAP / 2, r: 2.2 }; /* nobody walks through the shot */ void G.ui.fade(false);
    await new Promise<void>(ok => this.done = ok); const clip = this.sheet!.toDataURL('image/jpeg', .72), s = G.s; this.sheet = null;
    s.posts = s.posts.filter(p => p.who !== USER); s.posts.unshift({ who: USER, text: `with ${s.name}`, clip, likes: 900 + Math.random() * 900 | 0, t: s.day * 24 + s.hour }); s.posts.length = Math.min(12, s.posts.length); s.stats.undead = (s.stats.undead ?? 0) + 1;
    this.on = false; this.stage.visible = true; G.crowd.arena = null; G.game.scene = false; P.emote('Idle_Loop', .1); P.cy = YAW; u.play(DANCES[0], .25); this.t = this.n = 0; this.screen(null); G.ui.toast(`${USER} tagged you on InstaClout`); void G.game.save();
  }
  /** Both bodies begin a loop in the same frame and then advance by the same time, which keeps them in step. */
  private start(n: number) { if (n === 0) this.order = DANCES.map(d => [Math.random(), d] as const).sort((a, b) => a[0] - b[0]).map(e => e[1]); this.n = n; this.t = 0; this.beat = -1; const c = this.order[n % DANCES.length]; this.person!.play(c, n ? .2 : 0); if (this.on) G.player.emote(c, 0); if (this.on && n === 2) { this.sheet = document.createElement('canvas'); this.sheet.width = COLS * SIZE; this.sheet.height = ROWS * SIZE; this.got = -1; } }

  /** Runs with the player, on the same time step. */
  update(dt: number) {
    const u = this.person; if (!u) return; const p = G.player.p, d = Math.hypot(AT.x - p.x, AT.z - p.z), show = d < 170 && !this.away; if (show !== u.root.visible) { u.root.visible = this.stage.visible = show; this.solid?.forEach(c => c.setEnabled(show)); } if (!show) return;
    u.setLod(d < 30 ? 0 : 1); u.update(dt); this.t += dt;
    if (d < 26 && !G.snd.playing) { const b = Math.floor(this.t / BEAT * 4); if (b !== this.beat) { this.beat = b; G.snd.groove(this.n * 32 + b, this.on ? 1 : clamp(1 - d / 26, 0, 1) ** 1.5); } }
    if (this.t < LOOP * (this.on ? 1 : 2)) return;
    if (this.on && this.n === 2) { if (this.got >= FRAMES - 1 && this.done) { const f = this.done; this.done = null; f(); } return; } this.start(this.on ? this.n + 1 : (this.n + 1) % DANCES.length);
  }

  /** Wide, then close, then the phone's own view. */
  camera(_dt: number) {
    if (!this.on || !this.person) return false; const c = G.cam, k = clamp(this.t / LOOP, 0, 1), fx = Math.sin(YAW), fz = Math.cos(YAW), sx = Math.cos(YAW), sz = -Math.sin(YAW), at = (f: number, s: number, y: number, o: THREE.Vector3) => o.set(AT.x + fx * f + sx * (s + GAP / 2), this.y + y, AT.z + fz * f + sz * (s + GAP / 2)); let fov = 48;
    if (this.n === 0) { at(6.6 - k * .6, 2.2 - k * .9, 1.6, c.position); at(1.2, -.1, .95, this.tmp); } else if (this.n === 1) { at(3.1, -1.7 + k * 1.6, 1.15, c.position); at(0, 0, 1.12, this.tmp); } else { at(REACH + .1, 0, 1.3, c.position); at(0, 0, .98, this.tmp); fov = 44; }
    c.up.set(0, 1, 0); c.lookAt(this.tmp); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); this.stage.visible = this.n !== 2;
    if (this.n === 2 && this.sheet) { const i = Math.min(FRAMES - 1, Math.floor(k * FRAMES)); if (i > this.got) G.ui.grab(s => { const g = this.sheet?.getContext('2d'); if (!g) return; const q = Math.min(s.width, s.height); for (let j = this.got + 1; j <= i; j++) g.drawImage(s, (s.width - q) / 2, (s.height - q) / 2, q, q, j % COLS * SIZE, Math.floor(j / COLS) * SIZE, SIZE, SIZE); this.got = i; }); }
    return true;
  }
}
