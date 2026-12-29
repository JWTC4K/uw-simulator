/** Football at Husky Stadium. Up to eleven friends play for the Huskies, both ways, against a visiting college; computer players fill every empty place on both sides.
 * The rules are in server/football.js. On a shared campus the server plays the match and sends everyone the same positions twenty times a second; alone, the browser runs the same code.
 * Shared: the team, the votes, every player, the ball, the score, the clock. Local: the crowd, the cameras, the paper in the air. Your own player answers at once and is eased towards what the server says. */
import * as THREE from 'three';
import { G, room } from '../core/ctx';
import { Person } from '../npc/chars';
import { limb } from '../npc/pose';
import { Football, drive, paceOf, OPPS, PLAYS, FO, NUM, INTRO, type FootEvent, type FootMsg, type FootState, type Job, type Mover } from '../../server/football.js';
import { Stands, Board, Confetti, arch, toWorld, yawOf, YD, TOP } from './football/stands';
import { UW, REF, awayKit, suitUp, footClips, makeBall, faceFor } from './football/kit';
import { Marks } from './football/field';
import { Hud, RX, PLACE, BACK, clockText, downText } from './football/hud';
import { Stage, Dust, Pins, ease, part } from '../mission/kit';
import { FOOT_PAY } from './econ.data';
import { h } from '../ui/dom';
import { mt } from './shift/stage';

const V = THREE.Vector3, ME = 'me', cl = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), hyp = Math.hypot, pick = <T,>(L: readonly T[]) => L[Math.floor(Math.random() * L.length)], turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const OURS = ['Pancake', 'Brickman', 'Latte', 'Drizzle', 'Tugboat', 'Salmon', 'Ferry', 'Rainey', 'Zoomer', 'Mossberg', 'Puddles'], THEIRS = ['Gravy', 'Biscuit', 'Mudd', 'Boggs', 'Catfish', 'Cobbler', 'Grits', 'Fudge', 'Hushpup', 'Waffle', 'Swampton'];
const CHIP = 'Chip Fumbles', BARB = 'Barb Wire', STRIDE = 22 * 4;
const TALK: Partial<Record<FootEvent['k'], string[]>> = {
  int: ['Picked off! Wrong jersey, right hands.', 'That ball has a new owner.'], sack: ['He went down like a wet tent.', 'The quarterback has met the grass.'], broken: ['He bounced off! Like a bumper car!', 'Somebody forgot to hold on.'], first: ['Move the chains!', 'Fresh set of downs.'], miss: ['Nobody home on that one.', 'The ball went to find itself.'], punt: ['They give it away. Politely.', 'High, long and slightly embarrassing.'], tackle: ['Wrapped up like leftovers.', 'That will leave a grass stain.', 'Down he goes.'],
};
interface Snap { t: number; b: [number, number, number]; h: number; ph: number; clock: number; m: Float32Array }
interface Body { p?: Person; key: string; kit?: ReturnType<typeof suitUp>; x: number; y: number; yaw: number; ox: number; oy: number; sp: number; fall: number; way: 1 | -1; st: number; stT: number; spin: number; clip: string; seen: boolean }
/** Where a man stands in a scene, instead of where the match has him. */
interface Mark { x: number; y: number; yaw: number; clip: string; rate?: number; sp?: number }
interface Cut { k: 'score'; at: number; t0: number; m: number; us: boolean; n: number }

export class Foot {
  g: FootState | null = null; on = false; solo = new Football(); private opening = false; private hud!: Hud; private stands!: Stands; private board!: Board; private paper!: Confetti; private arch!: THREE.Group; private marks!: Marks; private ball!: THREE.Mesh; private smoke!: Dust; private glow!: Dust; private film!: Stage; private pins!: Pins; private desk = new THREE.Group();
  private snaps: Snap[] = []; private gAt = 0; private B: Body[] = []; private ref?: Person; private building = false; private shot = -1; private back: { x: number; y: number; z: number; yaw: number; room: ReturnType<typeof room> } | null = null; private near = false;
  private cut: Cut | null = null; private hype = { us: .3, them: .2 }; private wave = -9; private waveT = 12; private cam = { p: new V(), t: new V(), fov: 58, hard: true, dir: 1 }; private shake = 0;
  private pm: Mover & { gas: number } | null = null; private hist: { t: number; x: number; y: number }[] = []; private sent = { x: 9, y: 9, s: false, t: 0 }; private down = new Set<string>(); private tap = new Set<string>(); private hid = -1; private handT = 1; private handFrom = new V(); private ballAt = new V(); private look = { r: 0, k: -1 }; private result: Parameters<Hud['final']>[0] | null = null; private said = 0; private pad: boolean[] = []; private soloT = 0; private askT = 0; private v = new V(); private w = new V(); private meterT = 0;
  /** Where the sun's shadows should be sharp while a match is on. */
  focus: THREE.Vector3 | null = null;

  get id() { return G.net.on ? G.net.pid : ME; }
  get crew() { return !!this.g?.crew.includes(this.id); }
  get member() { return this.crew || !!this.g?.bench.includes(this.id); }
  /** The player's number on the team sheet, -1 when on the bench or not playing. */
  get me() { return this.g && this.g.ph !== 'lobby' ? this.g.who.indexOf(this.id) : -1; }
  private get now() { return G.net.on ? G.net.now() : Date.now(); }
  /** Seconds into this part of the match. */
  private get pt() { const g = this.g; return !g ? 0 : !G.net.on && this.solo.g ? this.solo.g.t : g.t + (performance.now() - this.gAt) / 1000; }
  /** The network hides the player's campus body while they are on the field. */
  get hidden() { return this.on; }
  name(id: string) { return id === this.id ? 'You' : G.net.members.get(id)?.name ?? 'A player'; }
  private man(k: number) { const w = k < 11 ? this.g?.who[k] : ''; return w ? this.name(w) : k < 11 ? OURS[k] : THEIRS[k - 11]; }
  private text(s: string) { return s.replace(/@([^@]+)@/g, (_, id: string) => this.name(id)).replace(/^you,/i, 'You,'); }

  // ---- setting up
  init() {
    this.marks = new Marks(); this.hud = new Hud(this); for (let k = 0; k < 22; k++) this.B.push({ key: '', x: 0, y: 0, yaw: 0, ox: 0, oy: 0, sp: 0, fall: 0, way: 1, st: 0, stT: 0, spin: 0, clip: '', seen: false });
    // the sign-up desk on the sideline
    const d = this.desk, top = new THREE.Mesh(new THREE.BoxGeometry(2.4, .06, .8), mt('#f1ede2', .7)); top.position.y = .78; d.add(top); const c = document.createElement('canvas'); c.width = 768; c.height = 240; const x = c.getContext('2d')!; x.fillStyle = '#4b2e83'; x.fillRect(0, 0, 768, 240); x.fillStyle = '#e8c547'; x.fillRect(0, 0, 768, 14); x.fillRect(0, 226, 768, 14); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 92px "Bricolage Grotesque Variable",sans-serif'; x.fillText('PLAY FOOTBALL', 384, 92, 700); x.fillStyle = '#fff'; x.font = '700 46px "Bricolage Grotesque Variable",sans-serif'; x.fillText('Sign up here. Helmets provided.', 384, 170, 700);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const cloth = new THREE.Mesh(new THREE.BoxGeometry(2.42, .74, .82), [mt('#4b2e83', .8), mt('#4b2e83', .8), mt('#4b2e83', .8), mt('#4b2e83', .8), new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), mt('#4b2e83', .8)]); cloth.position.y = .4; d.add(cloth);
    for (const [px, k] of [[-.7, 1], [.75, 0]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 14), mt(k ? '#c9a43c' : '#f1efe9', .25, .2)); b.position.set(px, .95, .1); d.add(b); } const b = makeBall(); b.position.set(.05, .9, .12); b.rotation.y = .6; d.add(b); for (const q of d.children) q.castShadow = true;
    toWorld(44, 33.4, d.position); d.rotation.y = yawOf(-Math.PI / 2); G.scene.add(d);
  }
  /** The big things are made the first time there is a match to see. */
  private kit() { if (this.stands) return; this.stands = new Stands(); this.board = new Board(); this.paper = new Confetti(); this.arch = arch(); toWorld(-57, 0, this.arch.position); this.arch.rotation.y = yawOf(0); this.arch.visible = false; G.scene.add(this.arch); this.ball = makeBall(); this.ball.visible = false; G.scene.add(this.ball); this.smoke = new Dust(260, false); this.glow = new Dust(420, true); this.film = new Stage(); this.pins = new Pins(); }
  /** Makes whoever is missing from the field, one at a time so the game keeps running. */
  private async build() {
    if (this.building || !this.g) return; this.building = true; try {
      await footClips(); this.kit(); for (;;) {
        const g: FootState | null = this.g; if (!g || !this.near && !this.on && !this.member) break; const o = OPPS[g.opp]; if (this.shot !== g.opp) { this.shot = g.opp; await this.stands.shoot(o); continue; }
        if (!this.ref) { const p = await Person.make({ ...faceFor(3), skin: 1 }); suitUp(p, REF, 0, ''); p.setLod(0); p.root.visible = false; this.ref = p; G.scene.add(p.root); continue; }
        const key = (k: number) => k < 11 ? 'u' + (g.who[k] || '') : 'o' + g.opp, k = [...RX, 6, 0, 17, 11, 1, 2, 3, 4, 12, 13, 14, 15, 16, 18, 19, 20, 21].find(k => this.B[k].key !== key(k)); if (k === undefined) break;
        const b = this.B[k], want = key(k), id = k < 11 ? g.who[k] : '', L = id ? id === this.id ? G.s.look : G.net.members.get(id)?.look : null, f = faceFor(k * 3 + (k > 10 ? 1 : 0)), p = await Person.make(L ? { ...f, shape: L.shape, skin: L.skin, h: cl(L.h ?? 1, .94, 1.06) } : { ...f, h: k % 11 < 5 ? 1.05 : .97 + k * 7 % 5 * .015 });
        b.kit?.off(); b.p?.root.removeFromParent(); b.p?.dispose(); b.p = p; b.key = want; b.clip = ''; b.kit = suitUp(p, k < 11 ? UW : awayKit(o.a, o.b), NUM[k % 11], this.man(k) === 'You' ? G.s.name : this.man(k)); p.setLod(1); b.kit.tidy(); p.root.visible = false; G.scene.add(p.root); await new Promise(ok => setTimeout(ok, 0));
      }
      const all = [...this.B.map(b => b.p?.root), this.ball, this.arch].filter(Boolean) as THREE.Object3D[], was = all.map(o => o.visible); all.forEach(o => { o.visible = true; }); try { const c = G.r.compileAsync(G.scene, G.cam); all.forEach((o, i) => { o.visible = was[i]; }); await c; } catch { /* compiled on first use instead */ }
    } catch (e) { console.error('football', e); } finally { this.building = false; }
  }
  private free() { for (const b of this.B) { b.kit?.off(); b.p?.root.removeFromParent(); b.p?.dispose(); b.p = undefined; b.key = b.clip = ''; b.seen = false; } if (this.ref) this.ref.root.visible = false; this.stands?.hide(); if (this.board) this.board.m.visible = false; if (this.arch) this.arch.visible = false; if (this.ball) this.ball.visible = false; this.marks.g.visible = false; this.snaps.length = 0; this.cut = null; this.pins?.begin(); this.pins?.end(); G.snd.ball('stadium', 0); }
  get ready() { return this.B.every(b => b.p) && this.shot >= 0; }

  // ---- signing up
  op(d: { op: string; p?: string; who?: string; q?: number; to?: number }) {
    if (G.net.on) { G.net.emit('foot', d); return; } const f = this.solo, t = Date.now(); if (d.op === 'open') f.open(ME, t, true); else if (d.op === 'join') f.join(ME); else if (d.op === 'quit') f.quit(ME); else if (d.op === 'wish') f.wish(ME, d.p!); else if (d.op === 'vote') f.vote(ME, d.p!, d.who!); else if (d.op === 'go') f.go(ME); else if (d.op === 'pick') f.pick(ME, d.p!); else if (d.op === 'act') f.act(ME, d.q); else if (d.op === 'throw') f.throwTo(ME, d.to!); this.pull();
  }
  private pull() { const f = this.solo; if (f.dirty) { f.dirty = false; this.sync(structuredClone(f.take())); } }
  private cannot() { const P = G.player; return G.royale.on || G.titan.on || G.mog.on || G.chess.on || G.undead.on || G.ss.flying || G.ss.busy || G.duel?.hidden || G.kitchen?.on || !!G.mission?.mine || G.rag.down || P.mode === 'busy' && !this.on; }
  /** The one way in: opens the sign-up, or joins the one that is open, or takes a place in the match that is running. */
  join() { if (this.on) return; if (this.cannot()) { G.ui.toast('Finish what you are doing first', 'warn'); return; } const g = this.g; this.askT = 4; if (!g) this.op({ op: 'open' }); else if (!this.member) this.op({ op: 'join' }); if (this.g?.ph === 'lobby' && this.member) this.hud.lobby(); }
  wish(p: Job) { this.op({ op: 'wish', p }); G.snd.ui('click'); } vote(p: Job, who: string) { this.op({ op: 'vote', p, who }); G.snd.ui('click'); } call(p: string) { this.op({ op: 'pick', p }); G.snd.ui('click'); }
  invite() { G.net.chat('Football at Husky Stadium! Join from Gigs on your phone.'); G.ui.toast('Invitation sent', 'note'); }
  prompts(L: { label: string; go: () => void; d: number; key?: string }[]) {
    const p = G.player.p, d = this.desk.position, l = hyp(p.x - d.x, p.z - d.z); if (l > 3.4 || this.on) return; const g = this.g; L.push({ label: !g ? 'Play football' : g.ph === 'lobby' ? this.member ? 'Open the team sheet' : 'Join the team' : g.ph === 'end' ? 'Match is over' : 'Join the match', d: l * .5, go: () => this.join() });
  }
  mapMarks(): [number, number, string][] { return [[this.desk.position.x, this.desk.position.z, 'Football']]; }
  /** One line for the phone. */
  status() { const g = this.g; if (!g) return 'Eleven places, computer players fill the rest. Win pays best'; const o = OPPS[g.opp]; return g.ph === 'lobby' ? `Signing up now against ${o.n}: ${g.crew.length} on the team` : `Huskies ${g.score[0]}, ${o.nick} ${g.score[1]}. ${g.half === 1 ? 'First half' : g.half === 2 ? 'Second half' : 'Overtime'}`; }

  // ---- what the server says
  sync(m: FootMsg | null) {
    const was = this.g, g = this.g = m?.g ?? null; this.gAt = performance.now(); if (G.net.on && this.solo.g) this.solo = new Football(); if (!this.hud) return;
    if (!g) { if (was) { this.hud.closeLobby(); if (this.on) void this.leave(); else if (was.ph !== 'lobby') this.free(); } if (!m && this.solo.g && !G.net.on) this.solo = new Football(); return; }
    for (const e of m?.ev ?? []) this.event(e); if (!was && G.net.on && !g.crew.includes(this.id) && g.ph === 'lobby') G.ui.toast(`${G.net.members.get(g.cap)?.name ?? 'Someone'} is putting a football team together. Open Gigs on your phone to join.`, 'note');
    if (g.ph === 'lobby') { if (this.member) { void this.build(); if (this.askT > 0) { this.askT = 0; this.hud.lobby(); } this.hud.redraw(); } } else if (was?.ph === 'lobby') this.hud.closeLobby();
    if (g.ph !== 'lobby') { if (this.member && !this.on) void this.enter(); if (this.on || this.near) void this.build(); }
    if (was && was.ph !== g.ph) { if (g.ph === 'huddle') { this.cut = null; if (g.poss !== was.poss || was.ph === 'intro') this.cam.hard = true; else if (was.ph === 'dead' && was.log) this.cam.hard = this.hardNext; this.hardNext = false; } if (g.ph === 'set') { G.snd.ball('band', this.on || this.near ? .35 : 0); } if (g.ph === 'live') this.meterT = 0; }
  }
  private hardNext = false;
  snap(buf: ArrayBuffer | Uint8Array) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), d = new DataView(u.buffer, u.byteOffset, u.byteLength), m = new Float32Array(STRIDE); let o = 18; for (let k = 0; k < 22; k++, o += 6) { m[k * 4] = d.getInt16(o, true) / 100; m[k * 4 + 1] = d.getInt16(o + 2, true) / 100; m[k * 4 + 2] = u[o + 4] / 255 * Math.PI * 2; m[k * 4 + 3] = u[o + 5]; }
    const s: Snap = { t: d.getFloat64(0, true), b: [d.getInt16(8, true) / 100, d.getInt16(10, true) / 100, d.getInt16(12, true) / 100], h: u[14] === 255 ? -1 : u[14], ph: u[15], clock: d.getUint16(16, true) / 10, m }; const L = this.snaps, z = L[L.length - 1]; if (z && s.t <= z.t) return; L.push(s); while (L.length > 2 && s.t - L[0].t > 7500) L.shift();
    // own player: compare where the server had them with where they were on this screen when that input left
    const k = this.me, pm = this.pm; if (pm && k >= 0) { const at = s.t - (G.net.on ? G.net.ping + 34 : 0); let q = this.hist[0]; for (const e of this.hist) if (e.t <= at) q = e; else break; if (q) { const ex = m[k * 4] - q.x, ey = m[k * 4 + 1] - q.y, big = hyp(ex, ey) > 3, f = big ? 1 : .16; pm.x += ex * f; pm.y += ey * f; for (const e of this.hist) { e.x += ex * f; e.y += ey * f; } } }
  }
  private last() { return this.snaps[this.snaps.length - 1]; }
  /** Where everyone was at a moment, between two messages. */
  private sample(t: number) {
    const L = this.snaps; let i = L.length - 1; while (i > 0 && L[i - 1].t > t) i--; const b = L[i], a = L[Math.max(0, i - 1)], k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1; return { a, b, k: cl(k, 0, i === L.length - 1 ? 1 + 110 / Math.max(20, b.t - a.t) : 1) };
  }
  private event(e: FootEvent) {
    const here = this.on || this.near, g = this.g!, us = g.poss === 0, S = G.snd, boo = OPPS[g.opp]; if (e.k === 'end') this.settle(e); if (!here || !this.hud) return; const me = this.me, cheer = (v: number) => { if (us) this.hype.us = Math.max(this.hype.us, v); else this.hype.them = Math.max(this.hype.them, v); }, mine = (k?: number) => k !== undefined && k === me && this.on;
    if (e.k === 'snap') { S.ball('hit', .25); this.hype.us = Math.max(this.hype.us, .5); } else if (e.k === 'throw') { S.hero('whoosh'); this.hype.us = Math.max(this.hype.us, .62); } else if (e.k === 'kick') S.ball('kick'); else if (e.k === 'catch') { S.ball('catch'); cheer(.85); S.ball(us ? 'cheer' : 'ooh', .5); if (mine(e.m)) this.hud.shout('Caught it', 'go', .9); } else if (e.k === 'hand') S.ball('catch', .5);
    else if (e.k === 'hit') { S.ball('hit', mine(e.m) || mine(e.c) ? 1 : .6); this.shake = Math.max(this.shake, mine(e.m) || mine(e.c) ? .8 : .3); this.puff(e.m); } else if (e.k === 'broken') { S.ball('hit', .5); S.ball('ooh', .5); cheer(.8); if (mine(e.c)) this.hud.shout('Broke the tackle', 'go', .9); this.quip('broken', .5); }
    else if (e.k === 'score') {
      const ours = e.t === 0, z = this.last(), n = e.n ?? 0; if (ours) { this.hype.us = 1; S.ball('cheer', 1); S.ball('cheer', .8); S.ball('band', .9); } else { this.hype.us = .08; this.hype.them = 1; S.ball('ooh', 1); } S.ball('whistle', .5); this.hud.shout(n >= 6 ? 'Touchdown' : n === 3 ? 'Field goal' : 'Safety', ours ? 'us' : 'them', 2.6); if (z) { this.cut = { k: 'score', at: performance.now(), t0: z.t, m: z.h, us: ours, n }; this.hardNext = true; } if (n >= 6 && ours) this.party(); this.hud.say(CHIP, `${this.text(e.text ?? '')}! ${ours ? pick(['Somebody hug a stranger!', 'The whole lake heard that!', 'Dubs is doing backflips!']) : pick(['Oh, no. Oh, that is just rude.', `The ${boo.nick} are dancing. Nobody likes it.`])}`, 5.5); this.said = performance.now();
    } else if (e.k === 'half') { S.ball('whistle'); S.ball('band', 1); this.hud.shout(g.half === 3 ? 'Overtime' : 'Half time', '', 2); this.hardNext = true; } else if (e.k === 'int') { S.ball('catch'); S.ball('ooh'); if ((e.m ?? 0) < 11) this.hype.us = 1; this.hud.shout('Intercepted', (e.m ?? 0) < 11 ? 'us' : 'them', 1.6); this.quip('int', 1); this.shake = .4; }
    else if (['first', 'tackle', 'sack', 'miss', 'punt', 'turn'].includes(e.k)) { S.ball('whistle', .5); if (e.k === 'sack') { this.hud.shout('Sack', us ? 'them' : 'us', 1.5); if (!us) { this.hype.us = .95; S.ball('cheer', .8); } } else if (e.k === 'first') { this.hud.shout('First down', us ? 'us' : 'them', 1.3); if (us) { this.hype.us = .85; S.ball('cheer', .5); } } if (e.text && performance.now() - this.said > 5200) { const q = TALK[e.k]; this.hud.say(CHIP, this.text(e.text) + '.', 3); if (q && Math.random() < .55) { const t = pick(q); setTimeout(() => { if (this.on && this.g?.ph !== 'live') this.hud.say(BARB, t, 3.2); }, 2100); } this.said = performance.now(); } else if (e.text) this.said -= 2500; }
  }
  private quip(k: FootEvent['k'], p: number) { const L = TALK[k]; if (L && Math.random() < p && performance.now() - this.said > 3000) { this.said = performance.now(); this.hud.say(BARB, pick(L), 3.2); } }
  private puff(m?: number) { const b = this.B[m ?? -1]; if (!b || !this.smoke) return; toWorld(b.x, b.y, this.v); this.smoke.burst(this.v.x, this.v.y + .3, this.v.z, 10, 1.6, { s: .12, e: .5, T: .6, c: [.24, .4, .2], a: .55, g: 3, drag: 2 }, 1); }
  private party() { for (let i = 0; i < 7; i++) setTimeout(() => { if (!this.on && !this.near || !this.paper) return; toWorld(48 + Math.random() * 14, (Math.random() - .5) * 50, this.v); this.paper.pop(this.v, 60, 13, 6); this.rocket(); }, i * 330); }
  private rocket() { const a = Math.random() * 6.283, r = 60 + Math.random() * 30; toWorld(Math.cos(a) * r + 20, Math.sin(a) * 40, this.v); const c = pick([[1, .78, .25], [.62, .4, 1], [1, 1, 1]] as [number, number, number][]); this.glow.burst(this.v.x, this.v.y + 48 + Math.random() * 18, this.v.z, 46, 16, { s: 1.5, e: .4, T: 1.5, c, a: .95, g: 5, drag: 1.3 }); G.snd.roy('firework'); }
  /** Money and the sheet with the final score. Paid to everyone who was still on the team at the end. */
  private settle(e: FootEvent) {
    const g = this.g!; if (!e.crew?.includes(this.id)) return; const s = g.stats[this.id] ?? { td: 0, yds: 0, tk: 0, int: 0 }, pay = (e.won ? FOOT_PAY.win : FOOT_PAY.lose) + s.td * FOOT_PAY.td + s.int * FOOT_PAY.int, xp = e.won ? FOOT_PAY.xp : FOOT_PAY.xpLoss, st = G.s.stats; G.econ.money(pay, e.won ? `Beat ${OPPS[g.opp].n}` : 'Football match'); G.econ.xp(xp); st.footGames = (st.footGames ?? 0) + 1; if (e.won) st.footWins = (st.footWins ?? 0) + 1;
    const b = this.best(); this.result = { won: !!e.won, tie: !!e.tie, score: [...g.score], opp: g.opp, pay, xp, lines: [['Your touchdowns', String(s.td)], ['Your yards', String(Math.round(s.yds))], ['Your tackles', String(s.tk)], ['Your interceptions', String(s.int)], ['Record', `${st.footWins ?? 0} of ${st.footGames} won`]], best: b ? `Player of the match: ${b}` : 'Player of the match: the offensive line, who never get thanked' };
  }
  private best() { const g = this.g!, L = Object.entries(g.stats).map(([id, s]) => [id, s.td * 6 + s.int * 5 + s.tk * 1.5 + s.yds * .08] as const).sort((a, b) => b[1] - a[1]); return L.length && L[0][1] > 2 ? this.name(L[0][0]) : ''; }

  // ---- going on and coming off
  private async enter() {
    if (this.on || this.opening) return; if (this.cannot()) { G.ui.toast('Kickoff without you: you were busy.', 'warn'); this.op({ op: 'quit' }); return; } this.opening = true; const P = G.player; G.ui.closeAll(); if (G.race.mine) G.race.toggle(); if (G.carry.busy) G.carry.drop(false); if (P.mode === 'sit') P.stand(); if (G.veh.cur) G.veh.leave(true); this.back = { x: P.p.x, y: P.p.y, z: P.p.z, yaw: P.yaw, room: room() }; await G.ui.fade(true);
    const d = toWorld(40, 31, new V()); P.first = false; P.teleport(d.x, d.y, d.z, yawOf(-Math.PI / 2)); P.mode = 'busy'; P.v.set(0, 0, 0); P.col.setEnabled(false); this.on = true; this.near = true; this.result = null; this.cam.hard = true; this.cam.dir = 1; this.down.clear(); this.tap.clear(); addEventListener('keydown', this.kd, true); addEventListener('keyup', this.ku, true); addEventListener('blur', this.blur); G.input.unlock(); G.ui.refilm(); this.hud.show(true); void this.build(); const t0 = performance.now(); while (!this.ready && performance.now() - t0 < 14000 && this.g) await new Promise(ok => setTimeout(ok, 60)); this.opening = false; await G.ui.fade(false);
  }
  private async leave() {
    if (!this.on) return; this.opening = true; await G.ui.fade(true); this.on = false; this.film?.close(); removeEventListener('keydown', this.kd, true); removeEventListener('keyup', this.ku, true); removeEventListener('blur', this.blur); const P = G.player, b = this.back; this.hud.show(false); if (!this.g) this.free(); this.focus = null; P.mode = 'foot'; P.col.setEnabled(true); P.person.root.visible = true; if (b) { P.teleport(b.x, b.y + .1, b.z, b.yaw); /* back in the building they were taken from, which let them go when they left for the stadium: its floors hold them again, not the campus under it */ if (b.room) b.room.inside = true; } this.back = null; this.pm = null; G.cam.up.set(0, 1, 0); G.ui.refilm(); this.opening = false; await G.ui.fade(false); if (this.result) { this.hud.final(this.result); this.result = null; } else G.input.lock();
  }
  private async walkOff() { if (this.g?.ph === 'end') return; const i = await G.ui.choose('Leave the match? You will not be paid.', ['Keep playing', 'Leave the team']); if (i === 1 && this.on) { this.result = null; this.op({ op: 'quit' }); if (this.on && this.g) void this.leave(); } else this.down.clear(); }

  // ---- keys
  private blur = () => { this.down.clear(); };
  private typing() { const a = document.activeElement; return G.ui.blocking || a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement; }
  private kd = (e: KeyboardEvent) => { if (!this.on || this.typing() || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (/^(Key[WASDEFR]|Arrow\w+|Space|Shift\w+|Digit[1-9])$/.test(c)) { e.preventDefault(); e.stopImmediatePropagation(); this.down.add(c); if (!e.repeat) this.tap.add(c); } };
  private ku = (e: KeyboardEvent) => { this.down.delete(e.code); };
  private stick() { const d = this.down, a = G.input.axis(), x = (d.has('KeyD') || d.has('ArrowRight') ? 1 : 0) - (d.has('KeyA') || d.has('ArrowLeft') ? 1 : 0) + a.x, y = (d.has('KeyW') || d.has('ArrowUp') ? 1 : 0) - (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0) + a.y, l = Math.max(1, hyp(x, y)); return { x: x / l, y: y / l, s: d.has('ShiftLeft') || d.has('ShiftRight') || this.pad[5] || this.pad[7] }; }
  /** Receivers, left to right, and how open each is in yards. */
  private open(k: number) { const z = this.last(); if (!z) return 9; let d = 99; for (let i = 11; i < 22; i++) if (z.m[i * 4 + 3] !== 3) d = Math.min(d, hyp(z.m[i * 4] - z.m[k * 4], z.m[i * 4 + 1] - z.m[k * 4 + 1])); return d; }
  throwTo(i: number) { this.op({ op: 'throw', to: RX[i] }); }
  /** The one action button. */
  action() { const g = this.g; if (!g) return; if (g.ph === 'live' && g.play === 'fg' && this.caller) { const v = this.needle(); this.op({ op: 'act', q: cl(1 - Math.abs(v - .5) / .42, 0, 1) }); return; } this.op({ op: 'act' }); }
  private get caller() { return this.g?.caller === this.id; }
  private needle() { const t = this.meterT * 1.15 % 2; return t < 1 ? t : 2 - t; }
  private pads() { const p = [...navigator.getGamepads?.() ?? []].find(Boolean), was = this.pad; this.pad = p ? p.buttons.map(b => b.pressed) : []; const hit = (i: number) => this.pad[i] && !was[i]; if (!p || this.typing()) return; if (hit(0)) this.tap.add('Space'); [14, 12, 15, 13, 3].forEach((b, i) => { if (hit(b)) this.tap.add('Digit' + (i + 1)); }); if (hit(8)) this.tap.add('KeyF'); }
  private control(dt: number) {
    this.pads(); const g = this.g!, k = this.me, z = this.last(), T = this.tap, K: [string, string, (() => void) | null][] = [], act = () => this.action(), live = g.ph === 'live' && z?.ph === 4; if (T.has('KeyF')) void this.walkOff();
    const huddle = g.ph === 'huddle' && g.poss === 0; this.hud.plays(huddle && this.caller, g.down, 1 - this.pt / 12); if (huddle && this.caller) { const ids = Object.keys(PLAYS); for (let i = 0; i < ids.length; i++) if (T.has('Digit' + (i + 1))) this.call(ids[i]); } else if (huddle) K.push(['', `${this.name(g.caller)} is calling the play`, null]); else if (g.ph === 'huddle') K.push(['', 'Get ready to defend', null]);
    this.hud.kick(null); const held = z?.h ?? -1, holder = held === k && k >= 0;
    if (k < 0) K.push(['', 'You are on the bench. The next free place is yours.', null]); else if (g.ph === 'set') { if (g.poss === 0 && this.caller) { if (this.pt > 1) { K.push(['Space', 'Snap the ball', act]); if (T.has('Space')) act(); } } else if (g.poss === 0) K.push(['', g.play && PLAYS[g.play].r?.[k] ? 'Run the yellow route' : g.play && PLAYS[g.play].run && k === 7 ? 'You get the ball' : k < 5 ? 'Get in front of the rush' : 'Get ready', null]); else K.push(['', 'Stop the ball carrier', null]); }
    else if (live) {
      if (g.play === 'fg' && g.poss === 0) { if (this.caller) { if (held >= 0) { this.meterT += dt; this.hud.kick(this.needle()); K.push(['Space', 'Kick in the gold', act]); if (T.has('Space')) act(); } } else K.push(['', 'Hold the line', null]); }
      else { if (holder && k === 6 && g.poss === 0 && !PLAYS[g.play]?.run && this.pm && this.pm.x <= g.los) { K.push(['1–5', 'Throw', null]); for (let i = 0; i < 5; i++) if (T.has('Digit' + (i + 1))) this.throwTo(i); if (T.has('KeyE')) { let b = 0; for (let i = 1; i < 5; i++) if (this.open(RX[i]) > this.open(RX[b])) b = i; this.throwTo(b); } K.push(['E', 'Throw to the open man', null]); }
        const air = held < 0, t = holder ? 'Spin' : air ? 'Reach for the ball' : g.poss === 0 && held === 6 && RX.includes(k) ? 'Call for the ball' : held >= 0 && held < 11 === (k < 11) ? '' : 'Dive'; if (t) K.push(['Space', t, act]); if (T.has('Space')) act(); K.push(['Shift', 'Sprint', null]); }
    }
    this.hud.keys(K); T.clear();
    // run on this screen at once, tell the server, and let snap() pull the two together
    const s = this.typing() ? { x: 0, y: 0, s: false } : this.stick(), dir = this.cam.dir, wx = s.y * dir, wy = s.x * dir, run = s.s && hyp(wx, wy) > .3, st = z && k >= 0 ? z.m[k * 4 + 3] : 0, t = performance.now(), L = this.sent;
    if (k >= 0 && (hyp(wx - L.x, wy - L.y) > .08 && t - L.t > 34 || run !== L.s || t - L.t > 180)) { this.sent = { x: wx, y: wy, s: run, t }; if (G.net.on) G.net.emit('footin', { x: +wx.toFixed(2), y: +wy.toFixed(2), s: run }); else this.solo.input(ME, wx, wy, run, Date.now()); }
    const can = live && k >= 0 && st !== 3 && !(PLAYS[g.play]?.kick && k === 6); if (!can) { if (this.pm) { this.pm = null; this.hist.length = 0; } } else {
      const pm = this.pm ??= { x: z!.m[k * 4], y: z!.m[k * 4 + 1], vx: 0, vy: 0, yaw: z!.m[k * 4 + 2], gas: 1 }; pm.gas = cl(pm.gas + (run ? -dt / 7 : dt / 5), 0, 1); const v = paceOf(k, g.poss === 0, run, pm.gas <= .02) * (st === 2 ? .16 : 1), y0 = pm.yaw; if (st === 6) { const l = hyp(pm.vx, pm.vy) || 1; drive(pm, pm.vx / l * 11, pm.vy / l * 11, dt); } else drive(pm, wx * v, wy * v, dt); if (st === 2 || st === 4) pm.yaw = y0; pm.x = cl(pm.x, -64, 64); pm.y = cl(pm.y, -30, 30); this.hist.push({ t: this.now, x: pm.x, y: pm.y }); while (this.hist.length > 90) this.hist.shift();
    }
  }

  // ---- every frame
  update(dt: number) {
    if (!this.hud) return; const P = G.player.p, c = toWorld(0, 0, this.v), far = hyp(P.x - c.x, P.z - c.z); this.desk.visible = far < 260; this.askT = Math.max(0, this.askT - dt);
    if (!G.net.on && this.solo.g) { const f = this.solo, t = Date.now(); if (G.ui.paused || this.opening) f.was = t; else { if (f.tick(t)) { f.dirty = true; this.pull(); } if (this.solo.g && this.solo.g.ph !== 'lobby' && t - this.soloT >= 33) { this.soloT = t; this.snap(this.solo.snap22(t)); } } }
    G.world.sky.flood += ((far < 400 && !!this.g && this.g.ph !== 'lobby' ? 1 : 0) - G.world.sky.flood) * Math.min(1, dt * 1.6);
    const g = this.g; if (!g) return; if (g.ph === 'lobby') { this.hud.clock((g.end - this.now) / 1000); return; }
    const nr = far < 240; if (nr !== this.near) { this.near = nr; if (nr) void this.build(); else if (!this.on) this.free(); } if (!this.on && !nr || !this.snaps.length || !this.stands) return;
    const pt = this.pt, z = this.last(); if (this.on && !this.opening) this.control(dt); const mk = this.scene(pt, dt), re = this.replayAt(), t = re ?? this.now - (G.net.on ? 115 : 40), s = this.sample(t); this.people(dt, s, mk, re !== null); this.fly(dt, s, mk, re !== null); this.lines(g, z, !!mk || re !== null); this.crowd(dt, g, z); this.smoke.update(dt); this.glow.update(dt); this.paper.update(dt); this.hud.tick(dt); if (this.on) { this.hud.score(g, z.clock); this.hud.replay(re !== null); const k = this.me, film = !!mk || re !== null || g.ph === 'end'; this.hud.film(film); this.hud.mine(k < 0 ? 'Bench' : `No. ${NUM[k]}`, k < 0 ? '' : g.poss === 0 ? PLACE[k] : BACK[k], this.pm?.gas ?? 1, !film && k >= 0); }
  }
  /** Instant replay of a touchdown: the last seconds again, slower, from the grass. */
  private replayAt() { const c = this.cut; if (!this.on || c?.k !== 'score' || c.n < 6) return null; const t = (performance.now() - c.at) / 1000; if (t < 2.9 || t > 6.4) return null; return c.t0 - 2150 + (t - 2.9) * 1000 * .68; }
  private people(dt: number, s: ReturnType<Foot['sample']>, mk: ((k: number) => Mark | null) | null, re: boolean) {
    const cam = G.cam.position, g = this.g!, A = s.a.m, N = s.b.m, me = this.on && !re && !mk ? this.me : -1, dtm = Math.max(.02, (s.b.t - s.a.t) / 1000);
    this.B.forEach((b, k) => {
      const p = b.p; if (!p) return; const o = k * 4, m = mk?.(k), ax = A[o], ay = A[o + 1], jump = hyp(N[o] - ax, N[o + 1] - ay) > 2.6, q = jump ? 1 : s.k; let x = ax + (N[o] - ax) * q, y = ay + (N[o + 1] - ay) * q, yaw = A[o + 2] + turn(N[o + 2] - A[o + 2]) * Math.min(1, q), sp = jump ? 0 : hyp(N[o] - ax, N[o + 1] - ay) / dtm * YD, st = s.k < .5 ? A[o + 3] : N[o + 3]; if (k === me && this.pm) { const pm = this.pm; x = pm.x; y = pm.y; yaw = pm.yaw; sp = hyp(pm.vx, pm.vy) * YD; st = this.last().m[o + 3]; }
      if (m) { x = m.x; y = m.y; yaw = m.yaw; sp = m.sp ?? 0; st = 0; b.ox = b.oy = 0; b.fall = 0; } else { const pred = k === me && !!this.pm; if (k === me && pred !== (this.look.k === 1)) { this.look.k = pred ? 1 : 0; b.ox = b.x - x; b.oy = b.y - y; if (hyp(b.ox, b.oy) > 4) b.ox = b.oy = 0; } const f = Math.exp(-8 * dt); b.ox *= f; b.oy *= f; x += b.ox; y += b.oy; }
      const tele = !b.seen || hyp(x - b.x, y - b.y) > 4; b.seen = true; b.sp += ((m ? sp : sp) - b.sp) * (tele ? 1 : 1 - Math.exp(-11 * dt)); b.x = x; b.y = y; b.yaw = tele ? yaw : b.yaw + turn(yaw - b.yaw) * (1 - Math.exp(-13 * dt)); if (st !== b.st) { if (st === 3) b.way = k === (this.last().h) && b.sp < 2.4 ? -1 : 1; b.st = st; b.stT = 0; } b.stT += dt;
      const fall = st === 3 ? 1 : st === 6 ? .82 : 0; b.fall = tele ? fall : b.fall < fall ? Math.min(fall, b.fall + dt * (2 + b.fall * 6)) : Math.max(fall, b.fall - dt * 1.9); b.spin = st === 7 ? Math.min(1, b.stT / .5) : 0;
      const pose = this.clip(b, k, m, g.ph); if (pose[0] !== b.clip) { p.play(pose[0], tele || m && b.stT < .05 ? 0 : st === 3 || st === 6 || st === 9 || st === 4 ? .08 : .16, pose[1]); b.clip = pose[0]; } else p.play(pose[0], .15, pose[1]);
      const R = p.root; toWorld(x, y, R.position); const w = yawOf(b.yaw) + b.spin * Math.PI * 2, e = ease(b.fall); R.rotation.set(b.way * e * 1.48, w, 0, 'YXZ'); R.position.y += e * .16; const back = b.way * e * .75; R.position.x -= Math.sin(w) * back; R.position.z -= Math.cos(w) * back; R.visible = true; p.stands(b.fall < .1); const d = hyp(R.position.x - cam.x, R.position.z - cam.z), lod = d < 13 ? 0 : 1; if (lod !== p.lod) { p.setLod(lod); b.kit!.tidy(); } b.kit!.mesh.castShadow = d < 70; if (d < 46 || (this.said, (k + Math.floor(G.t * 30)) % 2 === 0)) p.update(d < 46 ? dt : dt * 2);
    });
    const r = this.ref; if (r) { const z = this.last(), tx = g.los - (g.poss ? -1 : 1) * 9, ty = 8, rr = r.root, d = this.refAt; if (g.ph !== 'live') { d[0] += (tx - d[0]) * (1 - Math.exp(-1.6 * dt)); d[1] += (ty - d[1]) * (1 - Math.exp(-1.6 * dt)); } else d[0] += (cl(z.b[0] - (g.poss ? -1 : 1) * 9, -58, 58) - d[0]) * (1 - Math.exp(-.9 * dt)); const v = hyp(d[0] - d[2], d[1] - d[3]) / Math.max(dt, .001); d[2] = d[0]; d[3] = d[1]; toWorld(d[0], d[1], rr.position); rr.rotation.y = yawOf(Math.atan2(z.b[1] - d[1], z.b[0] - d[0])); rr.visible = !mk && !re; const score = this.cut?.k === 'score'; r.play(score ? 'Fb_Arms' : v > 2.6 ? 'Jog_Fwd_Loop' : v > .5 ? 'Walk_Loop' : 'Idle_Loop', .2, v > .5 && !score ? Math.max(.7, v / (v > 2.6 ? 3.3 : 1.4)) : score ? .3 : 1); r.update(dt); }
  }
  private refAt = [-34, 8, -34, 8];
  private clip(b: Body, k: number, m: Mark | null | undefined, ph: string): [string, number] {
    if (m) return [m.clip, m.rate ?? 1]; const v = b.sp, st = b.st; if (st === 3) return [b.way > 0 ? 'Fb_Dive' : 'Fb_Down', 1]; if (st === 2) return ['Fb_Block', 1.3]; if (st === 4) return ['Fb_Throw', 1]; if (st === 5) return ['Fb_Catch', 1.4]; if (st === 6) return ['Fb_Dive', 1]; if (st === 8) return [k % 3 ? 'Fb_Arms' : 'Dance_Loop', 1]; if (st === 9) return ['Fb_Kick', 1]; if (b.fall > .05) return ['Fb_Ready', 1];
    if (v > 4.6) return ['Sprint_Loop', v / 6.4]; if (v > 2) return ['Jog_Fwd_Loop', v / 3.3]; if (v > .35) return ['Walk_Loop', Math.max(.7, v / 1.35)]; if (st === 1) return ['Fb_Stance', 1]; if (ph === 'set' || ph === 'live') return [this.last().h === k && k % 11 === 6 ? 'Fb_Hold' : ph === 'set' && k % 11 === 6 ? 'Fb_Under' : 'Fb_Ready', 1]; return ['Idle_Loop', 1];
  }
  private fly(dt: number, s: ReturnType<Foot['sample']>, mk: unknown, re: boolean) {
    const b = this.ball, A = s.a, N = s.b, z = re ? (s.k < .5 ? A : N) : this.last(), hold = z.h, c = this.B[hold]; if (mk || !this.B[0].p) { b.visible = false; return; } b.visible = true; const at = this.w; if (hold !== this.hid) { this.handFrom.copy(this.ballAt); this.handT = this.hid < 0 && hold < 0 ? 1 : 0; this.hid = hold; } this.handT = Math.min(1, this.handT + dt / .18);
    if (hold >= 0 && c?.p) {
      const p = c.p, B = p.bones, R = p.root, qb = c.clip === 'Fb_Hold'; R.updateMatrixWorld(true); if (!qb && c.st !== 3 && c.st !== 8) { limb(B.upperarm_r, B.lowerarm_r, B.hand_r, R.localToWorld(new V(-.17, 1.14, .24)), R.localToWorld(new V(-.9, .7, -.9)).sub(R.position)); } at.setFromMatrixPosition(B.hand_r.matrixWorld); const w = yawOf(c.yaw); at.x += Math.sin(w) * .06 + Math.cos(w) * .05; at.z += Math.cos(w) * .06 - Math.sin(w) * .05; at.y += .03; b.rotation.set(c.st === 8 ? -1.2 : -.5, w + .3, 0, 'YXZ');
    } else { const k = s.k, x = A.b[0] + (N.b[0] - A.b[0]) * k, y = A.b[1] + (N.b[1] - A.b[1]) * k, h = A.b[2] + (N.b[2] - A.b[2]) * k; toWorld(x, y, at); at.y += Math.max(.1, h) * YD; const vx = N.b[0] - A.b[0], vy = N.b[1] - A.b[1], vh = N.b[2] - A.b[2], l = hyp(vx, vy); if (l > .02) { const kick = this.g!.play === 'fg' || this.g!.play === 'punt'; b.rotation.set(kick ? G.t * 14 : -Math.atan2(vh, l), yawOf(Math.atan2(vy, vx)), kick ? 0 : G.t * 22, 'YXZ'); if (!kick && Math.random() < .7) this.glow.add({ x: at.x, y: at.y, z: at.z, s: .22, e: .05, T: .35, c: [.9, .75, .35], a: .35 }); } else b.rotation.set(0, yawOf(0), 0); }
    if (this.handT < 1) { const e = ease(this.handT); at.lerpVectors(this.handFrom, at, e); at.y += Math.sin(e * Math.PI) * .12; } b.position.copy(at); this.ballAt.copy(at);
  }
  /** Lines and rings on the grass, and the labels over heads. */
  private lines(g: FootState, z: Snap, film: boolean) {
    const M = this.marks, P = this.pins, k = this.me, play = this.on && !film && g.ph !== 'end' && g.ph !== 'intro'; M.g.visible = !film && g.ph !== 'intro' && g.ph !== 'end'; M.lines(g.los, g.first, M.g.visible); P.begin(); M.begin();
    const pl = PLAYS[g.play], show = play && g.poss === 0 && pl && (g.ph === 'set' || g.ph === 'live' && this.pt < 1.6), L: { pts: number[][]; c: string }[] = []; if (show) { const w = (q: number[]) => [g.los + q[0], q[1]]; for (const [i, r] of Object.entries(pl.r ?? {})) L.push({ pts: [FO[+i], ...r.map(q => [FO[+i][0] + q[0], FO[+i][1] + q[1]])].map(w), c: +i === k ? '#ffd21f' : '#ffffff' }); if (pl.run) L.push({ pts: [FO[7], ...pl.run].map(w), c: k === 7 ? '#ffd21f' : '#ffffff' }); } M.path(show ? g.play + g.los + k : '', L);
    if (play) {
      const me = this.B[k]; if (me?.p) M.ring(me.x, me.y, '#ffd21f', 1.15); if (z.h >= 0 && z.h !== k && g.ph === 'live') M.ring(this.B[z.h].x, this.B[z.h].y, z.h < 11 ? '#ffffff' : '#ff6a5a', 1);
      const aim = g.ph !== 'huddle' && g.ph !== 'dead' && g.poss === 0 && k === 6 && pl?.r && (g.ph === 'set' || z.h === 6); if (aim) RX.forEach((i, n) => { const b = this.B[i], d = g.ph === 'set' ? 9 : this.open(i); if (b.p) { P.put('r' + i, toWorld(b.x, b.y, this.v).setY(TOP + 2.35), String(n + 1), `rx ${d > 4.2 ? 'open' : d > 2.2 ? 'half' : 'shut'}`); if (g.ph === 'live') M.ring(b.x, b.y, d > 4.2 ? '#5ee07d' : d > 2.2 ? '#ffd21f' : '#ff6a5a', 1); } });
      g.who.forEach((id, i) => { if (id && i !== k && this.B[i].p && !(aim && RX.includes(i))) P.put('n' + i, toWorld(this.B[i].x, this.B[i].y, this.v).setY(TOP + 2.25), this.name(id), 'fbn', false); });
      if (g.ph === 'live' && z.h < 0 && !pl?.kick && this.snaps.length > 2) { const a = this.snaps[this.snaps.length - 2], dt = Math.max(.02, (z.t - a.t) / 1000), vx = (z.b[0] - a.b[0]) / dt, vy = (z.b[1] - a.b[1]) / dt, vz = (z.b[2] - a.b[2]) / dt - 10.7 * dt / 2, T = (vz + Math.sqrt(Math.max(0, vz * vz + 2 * 10.7 * Math.max(0, z.b[2] - 1.5)))) / 10.7; M.land(hyp(vx, vy) > 1 ? [z.b[0] + vx * T, z.b[1] + vy * T] : null, cl(T / 2, 0, 1)); } else M.land(null, 0);
    } else M.land(null, 0);
    M.end(); P.end();
  }
  private crowd(dt: number, g: FootState, z: Snap) {
    const H = this.hype, base = g.ph === 'live' ? .46 : g.ph === 'intro' ? .7 : g.ph === 'end' ? g.won ? 1 : .08 : .28, d = 1 - Math.exp(-dt * .45); H.us += (base - H.us) * d; H.them += ((g.ph === 'end' && !g.won ? 1 : .22) - H.them) * d; if (this.wave > -8) { this.wave += dt * 1.15; if (this.wave > 3.3) { this.wave = -9; this.waveT = 25 + Math.random() * 30; } } else if (g.ph === 'huddle' && (this.waveT -= dt) < 0) this.wave = -3.3;
    this.stands.update(1, H.us, H.them, this.wave); const D = hyp(G.cam.position.x - this.desk.position.x, G.cam.position.z - this.desk.position.z); G.snd.ball('stadium', (.3 + Math.max(H.us, H.them * .6) * .7) * cl(1.5 - D / 190, 0, 1)); this.board.m.visible = true; const o = OPPS[g.opp], c = this.cut, big = c?.k === 'score' && performance.now() - c.at < 5000 && c.us ? c.n >= 6 ? 'TOUCHDOWN' : c.n === 3 ? 'FIELD GOAL' : 'SAFETY' : g.ph === 'end' ? g.won ? 'HUSKIES WIN' : 'FINAL' : ''; this.board.show({ a: g.score[0], b: g.score[1], opp: o.nick.toUpperCase(), col: o.a, clock: clockText(z.clock), half: g.half === 1 ? '1ST HALF' : g.half === 2 ? '2ND HALF' : 'OVERTIME', down: g.ph === 'intro' ? 'WELCOME TO HUSKY STADIUM' : g.ph === 'end' ? 'THANK YOU FOR COMING' : downText(g).toUpperCase(), big });
  }

  // ---- scenes
  /** Cameras and places for the opening and the end. Null while the match itself is on screen. */
  private scene(t: number, dt: number): ((k: number) => Mark | null) | null {
    const g = this.g!, S = this.film, H = this.hud; if (!this.on) { this.arch.visible = g.ph === 'intro'; return null; }
    if (g.ph !== 'intro' && g.ph !== 'end') { this.arch.visible = false; if (S.live) { S.close(); this.cam.hard = true; H.card(''); G.ui.refilm(); } return null; }
    const o = OPPS[g.opp], at = (x: number, y: number, up: number) => toWorld(x, y, new V()).setY(TOP + up); if (!S.live) { S.open(t); this.cam.hard = true; }
    if (g.ph === 'end') return this.finale(t, S, at);
    const row = (i: number) => (i - 5) * 1.75, stars = [this.me, ...g.who.map((w, i) => w && i !== this.me ? i : -1), 6, 8, 7].filter((i, n, L) => i >= 0 && L.indexOf(i) === n).slice(0, 3), A = 4.6, R = 9.7, T = 12.5; this.arch.visible = t < R;
    S.at(.2, t, () => { G.snd.ball('cheer', .9); this.hype.us = 1; }); S.at(A - .3, t, () => G.snd.ball('band', 1)); S.at(T, t, () => G.snd.ball('cheer', .7)); S.at(R, t, () => { this.hype.us = .1; G.snd.ball('ooh', .9); }); S.at(INTRO - .9, t, () => G.snd.ball('whistle', .8));
    S.lines(t, [[.4, 4.4, CHIP, `Good afternoon from Husky Stadium! The Huskies against ${o.n}!`], [4.8, 9.5, BARB, 'Here they come, Chip! I can smell the ankle tape from here!'], [9.9, 12.4, CHIP, `And those are the ${o.nick}. They look like they have never lost a staring contest.`], [12.7, 16.6, BARB, 'Say hello to your Huskies. Half of them have a midterm tomorrow.']]);
    if (t < A) { const e = ease(t / A), a = .3 + e * .95, r = 165 - e * 110; S.shot(at(Math.cos(a) * r, Math.sin(a) * r * .8, 66 - e * 47), at(-6 + e * 4, 0, 3 + e * 3), 50 - e * 2); H.card(t > .7 ? 'vs' : '', () => { const v = h('div', 'fbVs big'), b = h('b', '', o.nick); b.style.background = o.a; v.append(h('b', '', 'Huskies'), h('i', '', 'vs'), b); return [v, h('p', '', 'Husky Stadium. Full house.')]; }); if (Math.random() < dt * 2.2) this.rocket(); }
    else if (t < R) { const q = t - A; H.card(''); S.shot(at(-43 + q * 3.1, 2.6 - q * .3, 1.15 + q * .16), at(-56 + q * 5, 0, 1.5), 50); for (const s of [-1, 1]) if (Math.random() < dt * 26) { const p = at(-52, s * 4.2, .2); this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * 1.4, vy: 1.5 + Math.random() * 2, vz: (Math.random() - .5) * 1.4, s: .7, e: 3.2, T: 2.2, c: [.86, .84, .92], a: .36, drag: .7 }); } for (const s of [-1, 1]) if (Math.random() < dt * 80) { const p = at(-51, s * 4.9, .2); this.glow.add({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - .5) * 1.8, vy: 6 + Math.random() * 4.5, vz: (Math.random() - .5) * 1.8, s: .12, e: .04, T: .9, c: [1, .82, .4], a: 1, g: 9 }); } S.at(A + 1.2, t, () => { this.paper.pop(at(-50, -4, 2), 90, 9, 4); this.paper.pop(at(-50, 4, 2), 90, 9, 4); }); }
    else if (t < T) { const e = (t - R) / (T - R); H.card('them', () => [h('h3', '', o.nick), h('p', '', o.n)], 'low'); S.shot(at(1.1, -5.5 + e * 9, 1.5), at(5, -3.2 + e * 9.6, 1.45), 38); }
    else { const n = Math.min(stars.length - 1, Math.floor((t - T) / ((INTRO - T) / stars.length))), i = stars[n], e = (t - T) / ((INTRO - T) / stars.length) - n, y = row(i); H.card('s' + i, () => [h('h3', '', this.man(i) === 'You' ? G.s.name : this.man(i)), h('p', '', `No. ${NUM[i]}, ${PLACE[i].toLowerCase()}`)], 'low us'); S.shot(at(-1.5 - e * .35, y + .95 - e * .5, 1.25 + e * .12), at(-4, y - .05, 1.5), 33); }
    return k => { const i = k % 11; if (k > 10) return t >= R ? { x: 4.6, y: row(i), yaw: Math.PI, clip: i % 4 === 1 ? 'Fb_Ready' : 'Idle_FoldArms_Loop', rate: .8 + i * .03 } : { x: 6 + i % 3 * 1.4, y: -24 - (i / 3 | 0) * 1.4, yaw: Math.PI / 2, clip: 'Idle_Loop' }; if (t < R) { const d = Math.floor(i / 2) * .42 + .25, u = Math.max(0, t - A - d), x = -63 + u * 7.2; return { x, y: (i % 2 ? 1 : -1) * (1.1 + Math.min(2.1, u * .5)) + Math.sin(i * 5) * .3, yaw: 0, clip: t < A + d ? 'Idle_Loop' : i % 3 === 1 ? 'Jog_Fwd_Loop' : 'Sprint_Loop', rate: i % 3 === 1 ? 1.85 : 1.03, sp: 6.6 }; } const star = stars.includes(i); return { x: -4, y: row(i), yaw: 0, clip: star && t > T + stars.indexOf(i) * (INTRO - T) / stars.length + .55 ? 'Fb_Arms' : i % 2 ? 'Idle_FoldArms_Loop' : 'Fb_Ready', rate: .9 + i * .02 }; };
  }
  private finale(t: number, S: Stage, at: (x: number, y: number, up: number) => THREE.Vector3) {
    const g = this.g!, o = OPPS[g.opp], tie = g.score[0] === g.score[1], best = this.best(); S.at(0, t, () => { G.snd.ball('whistle'); G.snd.ball(g.won ? 'cheer' : 'ooh', 1); G.snd.ball('band', g.won ? 1 : 0); if (g.won) this.party(); }); for (const s of [2, 3.6, 5.2, 7]) S.at(s, t, () => { if (g.won) { this.rocket(); this.paper.pop(at(-2 + Math.random() * 6, (Math.random() - .5) * 12, 1), 70, 12, 5); } }); S.at(4, t, () => G.snd.ball(g.won ? 'cheer' : 'ooh', .8));
    S.lines(t, g.won ? [[.5, 4.6, CHIP, `It is over! The Huskies beat ${o.n}, ${g.score[0]} to ${g.score[1]}!`], [5, 9.4, BARB, best ? `${best === 'You' ? G.s.name : best} was everywhere today. Somebody get that kid a burger.` : 'What a team. I am not crying, it is the hot dog onions.']] : [[.5, 4.6, CHIP, tie ? 'A tie! After all that!' : `That is the game. ${o.nick} ${g.score[1]}, Huskies ${g.score[0]}.`], [5, 9.4, BARB, 'Heads up, Huskies. There is always pizza.']]);
    this.hud.card('final', () => { const v = h('div', 'fbVs big'), a = h('b', '', String(g.score[0])), b = h('b', '', String(g.score[1])); b.style.background = o.a; v.append(a, h('i', '', 'final'), b); return [v, h('p', '', g.won ? 'Huskies win' : tie ? 'Nobody wins' : `${o.nick} win`)]; }, 'top'); const win = g.won || tie, cx = win ? 0 : 16, a = -2.2 + t * .17; if (t < 8.2) S.shot(at(cx + Math.cos(a) * 9.5, Math.sin(a) * 8.5, 1.9 + t * .12), at(cx, 0, 1.35), 46); else { const e = ease((t - 8.2) / 3.8); S.shot(at(cx + Math.cos(a) * (9.5 + e * 42), Math.sin(a) * (8.5 + e * 36), 2.9 + e * 30), at(cx, 0, 1.4 + e * 4), 46 + e * 8); }
    return (k: number): Mark => { const i = k % 11, us = k < 11, happy = us ? g.won : !g.won && !tie, r = 1.1 + i % 3 * .85, b = i * 2.4; return { x: (us ? 0 : 16) + Math.cos(b) * r * 1.25, y: Math.sin(b) * r * 1.3, yaw: happy ? b + Math.PI * (i % 2) : us ? b : Math.PI + (i - 5) * .14, clip: happy ? i % 3 === 0 ? 'Dance_Loop' : 'Fb_Arms' : i % 3 ? 'Idle_No_Loop' : 'Idle_FoldArms_Loop', rate: happy ? 1 + i * .03 : .8 }; };
  }

  // ---- the camera
  /** Returns true while football has the camera. */
  camera(dt: number) {
    if (!this.on || !this.snaps.length || !this.g || this.opening && !this.film) return this.on; const C = this.cam, c = G.cam, g = this.g, f = (u: number) => 1 - Math.exp(-u * dt); let p: THREE.Vector3, t: THREE.Vector3, fov = 58, kp = 6, hard = C.hard; const at = (x: number, y: number, up: number, o: THREE.Vector3) => { toWorld(x, y, o); o.y = TOP + up; return o; };
    if (this.film?.live) { this.film.camera(dt); c.position.y = Math.max(c.position.y, TOP + .4); this.place(c); C.hard = true; return true; }
    const cut = this.cut, ct = cut ? (performance.now() - cut.at) / 1000 : 0, z = this.last(), re = this.replayAt(), me = this.B[this.me], s = this.sample(this.now - 60), bx = s.a.b[0] + (s.b.b[0] - s.a.b[0]) * s.k, by = s.a.b[1] + (s.b.b[1] - s.a.b[1]) * s.k, dir = C.dir; p = this.v; t = this.w;
    if (re !== null && cut) { const q = this.sample(re), o = cut.m * 4, [x, y] = cut.m < 0 ? q.b.b : [q.a.m[o] + (q.b.m[o] - q.a.m[o]) * q.k, q.a.m[o + 1] + (q.b.m[o + 1] - q.a.m[o + 1]) * q.k], d = cut.us ? 1 : -1, e = part(ct, 2.9, 6.4); at(x + d * (9.5 - e * 2.5), y + (y > 0 ? -5.5 : 5.5), 4.6 - e * 2.6, p); at(x, y, 1.15, t); fov = 34; if (ct - 2.9 < dt * 1.5) hard = true; kp = 5; }
    else if (cut?.k === 'score' && cut.n >= 6 && ct < 2.9 && this.B[cut.m]) { const b = this.B[cut.m], a = .6 + ct * .62; at(b.x + Math.cos(a) * 5.2 * dir, b.y + Math.sin(a) * 5, 1.5 + ct * .25, p); at(b.x, b.y, 1.35, t); fov = 50; kp = 3.4; if (ct < dt * 1.6) hard = true; }
    else if (g.play === 'fg' && (g.ph === 'live' || cut?.k === 'score') && z.h < 0) { const d = g.poss ? -1 : 1; at(g.los - d * 15, 0, 4.4, p); at(52 * d, 0, 5.5, t); fov = 50; kp = 3; }
    else if (me?.p) {
      // behind whichever of you and the ball is further back, so both stay in view
      const mx = me.x, my = me.y, gap = (mx - bx) * dir, behind = cl(gap, 0, 17), far = Math.min(1, hyp(mx - bx, my - by) / 24), back = g.ph === 'huddle' ? 11.5 : 8; at(mx - dir * (back + behind), my * .86 + by * .14, 3.7 + behind * .22 + (g.ph === 'huddle' ? 1.5 : 0), p); at(mx * .78 + bx * .22 + dir * 8, my * .72 + by * .28, 1.1, t); fov = 54 + (this.sent.s && this.pm ? 4 : 0) + far * 4; kp = g.ph === 'live' ? 7.5 : 3.6;
    } else { at(bx, -31, 10.5, p); at(bx + dir * 2, by * .7, 1, t); fov = 46; kp = 2.6; }
    if (hard) { C.p.copy(p); C.t.copy(t); C.fov = fov; C.hard = false; } else { C.p.lerp(p, f(kp)); C.t.lerp(t, f(kp * 1.25)); C.fov += (fov - C.fov) * f(5); }
    c.position.copy(C.p); c.up.set(0, 1, 0); c.lookAt(C.t); if (Math.abs(c.fov - C.fov) > .01) { c.fov = C.fov; c.updateProjectionMatrix(); } this.shake = Math.max(0, this.shake - dt * 1.9); this.film?.rattle(this.shake * this.shake * 1.6); c.updateMatrixWorld(); this.place(t); return true;
  }
  private place(o: THREE.Camera | THREE.Vector3) { const f = this.focus ??= new V(); if (o instanceof THREE.Vector3) f.copy(o); else { o.getWorldDirection(this.w); f.copy(o.position).addScaledVector(this.w, 14); } f.y = TOP; }
  /** Last in the frame: the player's campus body stays off the field. */
  late() { if (!this.on) return; const P = G.player; P.person.root.visible = false; P.person.stands(false); if (P.mode !== 'busy') P.mode = 'busy'; P.speed = 0; }
}
