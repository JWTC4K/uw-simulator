/** The connection to the game server: getting a seat, keeping it through dropouts, and sending where the player is. */
import type { TossMsg } from '../../server/toss.js';
import { io, type Socket } from 'socket.io-client';
import { G } from '../core/ctx';
import type { Look } from '../npc/chars';
import { pack, unpack, SIZE, type State } from './proto';
import { packPose, puppet } from './puppet';
import type { StormState } from '../../server/storm.js';
import type { FootMsg, FootState } from '../../server/football.js';
import type { BarberMsg, Seat as Chair } from '../../server/barber.js';
import type { PizzaMsg, Run } from '../../server/pizza.js';
import type { KitchenRow, KitchenView } from '../../server/kitchen.js';
import type { RaceState } from '../../server/race.js';
import type { PalState } from '../../server/pals.js';
import type { PostRow } from '../../server/posts.js';
import type { MissionOp, MissionState } from '../../server/mission.js';
import type { RoyaleState, Sab } from '../../server/royale.js';
import { rejoin } from '../../server/rejoin.js';

export interface Info { pid: string; slot: number; name: string; look: Look; on: boolean }
interface Seat { ok: true; code: string; open: boolean; pid: string; token: string; name: string; max: number; tick: number; now: number; voice?: boolean; ice: RTCIceServer[]; members: Info[]; snap: ArrayBuffer; race: RaceState; pizza?: Run[]; barber?: Chair[]; kits?: KitchenRow[]; foot?: FootState | null; pals?: PalState; mis?: MissionState; storm?: StormState | null; posts?: PostRow[]; mode?: 'hang' | 'royale'; roy?: RoyaleState | null }
type No = { ok: false; err: string; pos?: number };
export interface Row { code: string; n: number; max: number }
export interface Want { code?: string; make?: 'open' | 'private'; mode?: 'royale' }
/** Where the server lives. Empty means the same place the page came from. */
const HOST = (import.meta.env.VITE_SERVER_URL as string | undefined) ?? '', KEY = 'uwsim.seat';
const WHY: Record<string, string> = { none: 'Code not found', full: 'Campus full', max: 'All campuses full', slow: 'Too many tries', off: 'Server unreachable', server: 'Server error', busy: 'Too many connections from this network.', packed: 'The game is full right now. Try again soon.' };
export const why = (e: string) => WHY[e] ?? WHY.server;

export class Net {
  sock?: Socket; /** Seated on a shared campus. */ on = false; /** Seated, but the line is down. */ lost = false; pid = ''; code = ''; open = true; max = 24; name = ''; ping = 0; voice = false; ice: RTCIceServer[] = []; members = new Map<string, Info>(); /** The barbershop chairs, as last heard. */ barber: Chair[] = []; /** 'royale' on a UW Royale campus. */ mode: 'hang' | 'royale' = 'hang'; /** The UW Royale match there, as last heard. */ roy: RoyaleState | null = null; /** Place in line, 0 when not waiting. */ queue = 0; giveUp = () => { };
  /** Bob and Husk as last heard, for when they load after the seat was taken. */ pals: PalState | null = null; /** Side missions as last heard, for the same reason. */ mis: MissionState | null = null; /** The great storm over this campus, if one is on. */ storm: StormState | null = null;
  /** Races, pizza runs, the football match and the kitchens as last heard. The seat is taken while the game is still loading, so whatever arrives before those exist is kept here and handed over by caughtUp(). */ private held: { race?: RaceState; runs?: Run[]; foot?: FootState | null; kits?: KitchenRow[] } = {};
  private skew = 0; private skewSet = false; private every = 1 / 12; private sendT = 0; private pingT = 0; private still = 0; private last = ''; private poseT = 0; private token = ''; private waiting?: (s: Seat) => void; /** In a line that a reconnect put us in: losing the line asks for a place again on the next connect. */ private again = false; private onQueue?: (pos: number) => void;
  /** The server's clock in ms. */
  now() { return Date.now() + this.skew; }
  /** A link such as /ABCD, or ?join=ABCD, asks for a certain campus. */
  static invite() { const m = location.pathname.match(/\/([A-Za-z]{6}|[A-Za-z]{4})$/) ?? location.search.match(/[?&]join=([A-Za-z]{6}|[A-Za-z]{4})\b/); return m ? m[1].toUpperCase() : ''; }
  link() { return `${HOST || location.origin}/${this.code}`; }
  private dial(): Promise<boolean> {
    if (this.sock?.connected) return Promise.resolve(true); if (!this.sock) { this.sock = io(HOST || undefined, { transports: ['websocket', 'polling'], reconnectionDelay: 600, reconnectionDelayMax: 4000, timeout: 8000 }); this.wire(this.sock); } else this.sock.connect();
    const s = this.sock; return new Promise(ok => { let n = 0; const end = (r: boolean) => { s.off('connect', yes); s.off('connect_error', no); clearTimeout(t); if (!r && !this.on && !this.again) s.disconnect(); ok(r); }, yes = () => end(true), no = () => { if (++n > 1) end(false); }, t = setTimeout(() => end(false), 9000); s.on('connect', yes); s.on('connect_error', no); });
  }
  private ask<T>(ev: string, d?: unknown): Promise<T | No> { return new Promise(ok => { if (!this.sock?.connected) return ok({ ok: false, err: 'off' }); this.sock.timeout(6000).emit(ev, d, (e: unknown, r: T) => ok(e ? { ok: false, err: 'off' } : r)); }); }
  async servers(): Promise<{ list: Row[]; players: number } | null> { if (!await this.dial()) return null; const r = await this.ask<{ ok: true; list: Row[]; players: number }>('servers'); return r.ok ? r : null; }
  /** Asks for a seat. Resolves to null once seated, or to the reason why not. While in line, wait(position) is called and the promise stays open until a seat comes up. */
  async join(name: string, look: Look, want: Want = {}, wait?: (pos: number) => void): Promise<string | null> {
    if (!await this.dial()) return 'off'; const r = await this.ask<Seat>('join', { name, look, ...want, token: this.saved(want) }); if (r.ok) { this.seat(r); return null; } if (r.err !== 'queue') return r.err; if (this.on) this.drop();
    this.onQueue = wait; return new Promise(ok => this.wait(r.pos, ok));
  }
  /** Stands in line at position pos; done(null) on getting a seat, done('left') on giving up. */
  private wait(pos = 1, done?: (r: string | null) => void) { this.queue = pos; this.onQueue?.(pos); this.waiting = s => { this.waiting = undefined; this.queue = 0; this.seat(s); done?.(null); }; this.giveUp = () => { this.waiting = undefined; this.queue = 0; this.again = false; this.sock?.emit('leave'); G.ui?.netChanged(); done?.('left'); }; G.ui?.netChanged(); }
  /** Leaves for good and carries on alone. */
  leave() { this.sock?.emit('leave'); this.drop(); this.forget(); this.sock?.disconnect(); }
  /** Hangs up when no seat is held, so someone playing alone does not keep a line open. */
  rest() { if (!this.on && !this.queue && !this.again) this.sock?.disconnect(); }
  private saved(w: Want) { if (w.make) return undefined; try { const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { t: string; c: string } | null; return s && (!w.code || w.code === s.c) ? s.t : undefined; } catch { return undefined; } }
  private forget() { this.token = ''; try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ } }
  private seat(s: Seat) {
    this.waiting = undefined; this.queue = 0; this.again = false; const moved = this.code !== s.code || this.pid !== s.pid; if (moved) { G.others?.clear(); G.voice?.reset(); } Object.assign(this, { on: true, lost: false, pid: s.pid, code: s.code, open: s.open, max: s.max, name: s.name, voice: !!s.voice, ice: s.voice ? s.ice : [], token: s.token, every: 1 / s.tick, last: '' }); this.sync(s.now, 0); try { sessionStorage.setItem(KEY, JSON.stringify({ t: s.token, c: s.code })); } catch { /* storage blocked: a reload gets a new seat */ }
    this.members = new Map(s.members.map(m => [m.pid, m])); G.others?.sync(); this.snap(s.snap); this.held = { race: s.race, runs: s.pizza, foot: s.foot, kits: s.kits }; this.caughtUp(); this.barber = s.barber ?? []; G.barber?.sync({ ch: this.barber }); this.pals = s.pals ?? null; G.pals?.sync(this.pals); G.shared.reset(s.posts); this.mis = s.mis ?? null; this.storm = s.storm ?? null; G.mission?.sync(this.mis); this.mode = s.mode ?? 'hang'; this.roy = s.roy ?? null; if (G.royale) { if (this.mode === 'royale' && !G.royale.on && G.playing) G.royale.begin('online'); else G.royale.sync(this.roy); } G.ui?.netChanged(); if (G.playing) G.game.weather();
  }
  /** Gives the game the state it may have missed while loading. */
  caughtUp() { const h = this.held; if (!this.on) return; if (h.race) G.race?.sync(h.race); G.pizza?.sync({ runs: h.runs ?? [] }); G.foot?.sync({ g: h.foot ?? null }); G.kitchen?.reset(h.kits ?? []); }
  private drop() { G.duel?.lost(); this.on = this.lost = false; this.code = this.pid = ''; this.members.clear(); G.shared.reset(); G.others?.clear(); G.voice?.reset(); G.race?.sync(null); G.pizza?.sync(null); G.barber?.sync(null); G.foot?.sync(null); G.kitchen?.reset([]); G.pals?.sync(null); this.mis = null; this.storm = null; G.mission?.sync(null); this.mode = 'hang'; this.roy = null; G.royale?.sync(null); G.ui?.netChanged(); }
  private sync(now: number, rtt: number) { const k = now + rtt / 2 - Date.now(); this.skew = this.skewSet ? this.skew + (k - this.skew) * .3 : k; this.skewSet = true; }
  private wire(s: Socket) {
    s.on('disconnect', () => { if (this.again) { this.waiting = undefined; G.ui?.toast('Connection lost. Getting back in line…', 'warn'); } else if (this.waiting) this.giveUp(); if (!this.on) return; this.lost = true; G.duel?.lost(); G.ui?.toast('Connection lost. Getting your seat back…', 'warn'); G.ui?.netChanged(); });
    s.on('connect', async () => {
      // lost: a seat to claim back. again: a place in line to ask for again, with no seat or code left to claim.
      if (!this.lost && !this.again) return; const r = await rejoin(code => this.ask<Seat>('join', { name: G.s.name, look: G.s.look, token: this.token || undefined, code }), this.again ? '' : this.code); if (!this.lost && !this.again) return;
      if (r.ok) { const same = this.lost && r.code === this.code; this.seat(r); G.ui?.toast(same ? 'You are back.' : 'You are back, on another campus.'); return; }
      // The line dropped again before the answer: keep the claim and try on the next connect.
      if (r.err === 'off' && !s.connected) return;
      // The old seat is gone for good, so stop showing "Reconnecting" and carry on alone; in line, the next free seat brings the player back.
      this.forget(); this.drop(); this.again = false; if (r.err === 'queue') { this.onQueue = undefined; this.wait(r.pos); this.again = true; G.ui?.toast(`The game is full. You are ${this.queue === 1 ? 'next' : `number ${this.queue}`} in line for a seat.`, 'warn'); } else { G.ui?.toast(`Could not get your seat back: ${why(r.err)}. Playing alone.`, 'warn'); this.rest(); }
    });
    s.on('seat', (d: Seat) => this.waiting?.(d)); s.on('fix', (p: { x: number; y: number; z: number }) => { if (G.veh?.cur) G.veh.leave(true); G.player?.teleport(p.x, p.y, p.z); }); s.on('queue', (d: { pos: number }) => { this.queue = d.pos; this.onQueue?.(d.pos); G.ui?.netChanged(); });
    s.on('bye', (d: { why: string }) => { if (d.why === 'restart') { G.ui?.toast('Server restarting', 'warn'); return; } this.forget(); this.drop(); G.ui?.toast(d.why === 'idle' ? 'Removed for inactivity' : d.why === 'cheat' ? 'Removed: movement the game does not allow' : 'Joined from another window', 'warn'); s.disconnect(); });
    s.on('in', (m: Info) => { const was = this.members.get(m.pid); this.members.set(m.pid, m); G.others?.sync(); if (!was) G.ui?.say(null, `${m.name} is here.`); G.ui?.netChanged(); });
    s.on('off', (d: { pid: string }) => { const m = this.members.get(d.pid); if (m) { m.on = false; G.others?.sync(); G.voice?.gone(d.pid); G.ui?.netChanged(); } });
    s.on('out', (d: { pid: string }) => { const m = this.members.get(d.pid); this.members.delete(d.pid); G.others?.sync(); G.voice?.gone(d.pid); if (m) G.ui?.say(null, `${m.name} left.`); G.ui?.netChanged(); });
    s.on('look', (d: { pid: string; look: Look; name?: string }) => { const m = this.members.get(d.pid); if (m) { m.look = d.look; m.name = d.name ?? m.name; G.others?.relook(m); } });
    s.on('chat', (d: { pid: string; t: string }) => { const m = this.members.get(d.pid); if (!m || G.others?.blocked.has(d.pid)) return; G.ui?.say(m, d.t); G.others?.bubble(d.pid, d.t); });
    s.on('post', (d: PostRow) => G.shared.add(d)); s.on('postl', (d: { id: string; n: number; pid: string; on: boolean }) => G.shared.like(d)); s.on('postx', (d: { id: string }) => G.shared.drop(d.id));
    s.on('toss', (d: TossMsg) => G.carry?.recv(d)); s.on('foot', (d: FootMsg) => { this.held.foot = d.g; G.foot?.sync(d); }); s.on('fs', (d: ArrayBuffer) => G.foot?.snap(d)); s.on('kit', (d: KitchenView) => G.kitchen?.sync(d)); s.on('kits', (d: KitchenRow[]) => { this.held.kits = d; if (G.kitchen) G.kitchen.rows = d; }); s.on('kitp', (d: { p: string; m: number[] }) => G.kitchen?.moved(d)); s.on('barber', (d: BarberMsg) => { this.barber = d.ch; G.barber?.sync(d); }); s.on('snip', (d: { i: number; d: ArrayBuffer }) => G.barber?.snips(d)); s.on('pizza', (d: PizzaMsg) => { this.held.runs = d.runs; G.pizza?.sync(d); }); s.on('race', (d: RaceState) => { this.held.race = d; G.race?.sync(d); }); s.on('pals', (d: PalState) => { this.pals = d; G.pals?.sync(d); }); s.on('mis', (d: MissionState) => { this.mis = d; G.mission?.sync(d); }); s.on('misb', (d: { from: string; b: [number, number, number] | null }) => G.mission?.beamOf(d.from, d.b)); s.on('palp', (d: number[]) => G.pals?.recv(d)); s.on('pala', (d: { from: string; a: string }) => G.pals?.acted(d.a, d.from)); s.on('duel', (d: { op: string; id: string }) => G.duel?.recv(d));
    s.on('storm', (d: StormState | null) => { this.storm = d; });
    s.on('roy', (d: RoyaleState) => { this.roy = d; G.royale?.sync(d); }); s.on('sab', (d: { from: string; k: Sab; to: string | null; x: number; z: number }) => G.royale?.onSab(d));
    s.on('pz', (d: { from: string; b: ArrayBuffer }) => G.others?.map.get(d.from)?.puppet.feed(d.b)); s.on('s', (b: ArrayBuffer) => this.snap(b)); s.on('rtc', (d: { from: string; d: Record<string, unknown> }) => void G.voice?.signal(d.from, d.d)); s.on('vr', (d: { from: string; b: ArrayBuffer }) => G.voice?.relay(d.from, d.b));
  }
  private snap(b: ArrayBuffer) {
    if (!this.on || !b || !G.others) return; const v = new DataView(b), t = v.getFloat64(0, true), by = new Map([...this.members.values()].map(m => [m.slot, m.pid]));
    for (let o = 8; o + SIZE < v.byteLength; o += SIZE + 1) { const p = by.get(v.getUint8(o)); if (p && p !== this.pid) G.others.feed(p, unpack(v, o + 1, t)); }
  }
  /** A UW Royale move the server checks: a solved stone, a box, a prank, the vault. */
  async royal(d: Record<string, unknown>): Promise<{ ok: boolean; k?: string }> { const r = await this.ask<{ ok: boolean; k?: string }>('roy', d); return r.ok ? r : { ok: false }; }
  /** A challenge to another player, or the answer to one. */
  async duel(d: Record<string, unknown>): Promise<{ ok: boolean; id?: string; err?: string }> { return this.ask<{ ok: boolean; id?: string; err?: string }>('duel', d); }
  /** A request about posts: see server/posts.js. */
  async post<T>(ev: 'post' | 'postp' | 'postf' | 'postl' | 'postx' | 'postr', d: unknown) { return this.ask<T & { ok: boolean }>(ev, d); }
  /** Tells the campus that the lightning really got this player. */
  bolt() { void this.ask('bolt'); }
  async mission(d: MissionOp): Promise<boolean> { const r = await this.ask<{ ok: boolean }>('mis', d); return !!r.ok; }
  async pal(d: Record<string, unknown>): Promise<boolean> { const r = await this.ask<{ ok: boolean }>('pal', d); return !!r.ok; }
  chat(t: string) { t = t.trim(); if (t && this.on) this.sock?.emit('chat', { t }); }
  look(l: Look) { if (this.on) this.sock?.emit('look', { look: l }); }
  /** Tells the server about a teleport before it happens, so the jump is not taken for cheating. */
  tp(x: number, y: number, z: number) { if (this.on && !this.lost) this.sock?.emit('tp', { x, y, z }); }
  emit(ev: string, d: unknown) { if (this.on && !this.lost) this.sock?.emit(ev, d); }
  /** Sends the player's state a dozen times a second, or once a second while nothing changes. */
  update(dt: number, read: () => State) {
    if (!this.on || this.lost) return; this.pingT -= dt; if (this.pingT < 0) { this.pingT = 5; const t = performance.now(); void this.ask<{ ok: true; now: number }>('ping2').then(r => { if (r.ok) { this.ping = performance.now() - t; this.sync(r.now, this.ping); } }); }
    if ((this.poseT -= dt) <= 0 && this.members.size > 1 && puppet()) { this.poseT = 1 / 15; this.sock!.volatile.emit('pz', packPose(G.player.person, this.now())); }
    this.sendT -= dt; this.still += dt; if (this.sendT > 0) return; this.sendT = Math.max(0, this.sendT + this.every); const b = pack(read()), k = new Uint8Array(b, 0, 26).join(); if (k === this.last && this.still < 1) return; this.last = k; this.still = 0; this.sock!.volatile.emit('m', b);
  }
  /** One last update when the tab goes to the background, so others see "away" instead of a frozen walk. */
  flush(s: State) { if (this.on && !this.lost) this.sock!.emit('m', pack(s)); }
}
