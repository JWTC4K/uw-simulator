// One running copy of campus ("server" in the game's menus) and everyone on it.
import crypto from 'node:crypto';
import { STATE } from './validate.js';
import { Race } from './race.js';
import { Pizza } from './pizza.js';
import { Barbers } from './barber.js';
import { Football } from './football.js';
import { Kitchens } from './kitchen.js';
import { Royale } from './royale.js';
import { Duels } from './duel.js';
import { Pals } from './pals.js';
import { Missions } from './mission.js';
import { Skies } from './storm.js';
import { Posts } from './posts.js';
import { Referee } from './move.js';
import { ground } from './ground.js';

const id = n => crypto.randomBytes(n).toString('base64url');
export class Member {
  constructor(slot, socket, name, look) { this.pid = id(6); this.token = id(18); this.slot = slot; this.socket = socket; this.name = name; this.look = look; this.state = null; this.fresh = false; this.leftAt = 0; this.activeAt = Date.now(); this.ref = new Referee(ground()); this.fixAt = 0; }
  get on() { return !!this.socket; }
  info() { return { pid: this.pid, slot: this.slot, name: this.name, look: this.look, on: this.on }; }
}

export class Campus {
  /** mode is 'hang' for the open campus or 'royale' for UW Royale matches. */
  constructor(io, code, cfg, open, mode = 'hang') { this.io = io; this.code = code; this.cfg = cfg; this.open = open; this.mode = mode; this.cap = mode === 'royale' ? cfg.royaleCap : cfg.hardCap; this.members = new Map(); this.emptyAt = Date.now(); this.race = new Race(); this.pizza = new Pizza(); this.barber = new Barbers(); this.foot = new Football(); this.kit = new Kitchens(); this.duels = new Duels(this); this.pals = new Pals(crypto.randomInt(2 ** 31), Date.now()); this.mis = new Missions(); this.sky = new Skies(); this.posts = new Posts(); this.roy = mode === 'royale' ? new Royale({ min: cfg.royaleMin, lobbyMs: cfg.royaleLobbyMs }) : null; }
  sendRace() { this.io.to(this.code).emit('race', this.race.take()); }
  sendPizza() { this.emit('pizza', this.pizza.take()); }
  sendBarber() { this.emit('barber', this.barber.take()); }
  sendFoot() { this.emit('foot', this.foot.take()); }
  /** Each kitchen's state goes to its cooks; who works where goes to everyone. */
  sendKit() { const k = this.kit; for (const r of k.rooms) if (r.dirty) { r.dirty = false; const v = k.view(r); for (const id of r.crew) this.members.get(id)?.socket?.emit('kit', v); } if (k.listed) { k.listed = false; this.emit('kits', k.list()); } }
  /** A cook moved: the others in that kitchen hear it. */
  kitMove(m, d) { const r = this.kit.move(m.pid, d[0], d[1]); if (r) for (const id of r.crew) if (id !== m.pid) this.members.get(id)?.socket?.volatile.emit('kitp', { p: m.pid, m: d }); }
  /** Runs the football match and sends where everyone on the field is, to the players and to whoever is at the stadium. */
  tickFoot(now) {
    const f = this.foot; if (f.tick(now)) this.sendFoot(); if (!f.on || f.g.ph === 'lobby') return; let b = null;
    for (const m of this.members.values()) { if (!m.socket || !(f.has(m.pid) || m.state && Math.hypot(m.state.readFloatLE(0) - 307, m.state.readFloatLE(8) - 849) < 260)) continue; b ??= Buffer.from(f.snap22(now).buffer); m.socket.volatile.emit('fs', b); }
  }
  sendPals() { this.emit('pals', this.pals.state()); }
  sendMis() { this.emit('mis', this.mis.state()); }
  sendStorm() { this.emit('storm', this.sky.s); }
  /** Everyone the lightning could find: connected, out in the city and not asleep at the keyboard. */
  outside(now) { const L = [...this.members.values()].filter(m => m.socket && m.state && Math.abs(m.state.readFloatLE(0)) < 2400 && Math.abs(m.state.readFloatLE(8)) < 2400), up = L.filter(m => now - m.activeAt < 120000); return (up.length ? up : L).map(m => m.pid); }
  sendRoy() { if (this.roy) this.io.to(this.code).emit('roy', this.roy.state()); }
  get size() { return this.members.size; }
  emit(ev, data, but) { const r = but ? but.to(this.code) : this.io.to(this.code); r.emit(ev, data); }
  add(socket, name, look) {
    const used = new Set([...this.members.values()].map(m => m.slot)); let slot = 0; while (used.has(slot)) slot++;
    const taken = new Set([...this.members.values()].map(m => m.name)); let n = name; for (let i = 2; taken.has(n); i++) n = `${name.slice(0, 13)} ${i}`;
    const m = new Member(slot, null, n, look); this.members.set(m.pid, m); this.seat(m, socket); return m;
  }
  /** Connects a socket to a member, new or returning. */
  seat(m, socket) { const old = m.socket; if (old && old !== socket) { old.data.member = old.data.campus = null; old.leave(this.code); old.emit('bye', { why: 'elsewhere' }); old.disconnect(true); } m.socket = socket; m.leftAt = 0; m.activeAt = Date.now(); socket.data.member = m; socket.data.campus = this; socket.join(this.code); this.emit('in', m.info(), socket); }
  /** The line dropped. The seat stays theirs for a while. */
  drop(m) { this.posts.stop(m.pid); if (this.foot.quit(m.pid)) this.sendFoot(); if (this.kit.leave(m.pid)) this.sendKit(); if (this.barber.leave(m.pid, Date.now())) this.sendBarber(); if (this.mis.drop(m.pid, Date.now())) this.sendMis(); this.duels.leave(m.pid); if (this.pals.drop(m.pid, Date.now())) this.sendPals(); m.socket = null; m.state = null; m.leftAt = Date.now(); this.emit('off', { pid: m.pid }); }
  remove(m) { if (!this.members.delete(m.pid)) return; if (this.foot.quit(m.pid)) this.sendFoot(); if (this.kit.leave(m.pid)) this.sendKit(); if (this.mis.drop(m.pid, Date.now())) this.sendMis(); this.duels.leave(m.pid); if (this.pals.drop(m.pid, Date.now())) this.sendPals(); if (this.race.leave(m.pid)) this.sendRace(); if (this.pizza.quit(m.pid)) this.sendPizza(); if (this.barber.leave(m.pid, Date.now())) this.sendBarber(); if (m.socket) { m.socket.data.member = m.socket.data.campus = null; m.socket.leave(this.code); m.socket = null; } this.emit('out', { pid: m.pid }); if (!this.size) this.emptyAt = Date.now(); }
  /** Sends everyone the latest positions of those who moved, as one packet: time, then slot and state for each. */
  tick(now) {
    // the race is judged from the positions players report; only the course's own kind of vehicle counts (byte 16: 2 is a scooter, 8 a car)
    if (this.roy && this.roy.tick(now, [...this.members.keys()])) this.sendRoy();
    if (this.mode === 'hang' && this.sky.tick(now, this.outside(now))) this.sendStorm();
    this.posts.tick(now); if (this.mis.tick(now)) this.sendMis(); if (this.pizza.tick(now)) this.sendPizza(); if (this.barber.tick(now)) this.sendBarber(); if (this.kit.tick(now)) this.sendKit();
    let changed = this.race.tick(now); const veh = this.race.c.car ? 8 : 2; for (const m of this.members.values()) if (m.fresh && m.state && m.state[16] === veh && this.race.move(m.pid, m.state.readFloatLE(0), m.state.readFloatLE(8), now, m.state.readInt16LE(12) / 10000)) changed = true; if (changed) this.sendRace();
    const L = []; for (const m of this.members.values()) if (m.fresh && m.state && m.socket) { L.push(m); m.fresh = false; } if (!L.length || this.size < 2) return;
    const b = Buffer.allocUnsafe(8 + L.length * (STATE + 1)); b.writeDoubleLE(now, 0); let o = 8; for (const m of L) { b.writeUInt8(m.slot, o); m.state.copy(b, o + 1); o += STATE + 1; } this.io.to(this.code).volatile.emit('s', b);
  }
  /** The last known position of everyone, for someone who just arrived. */
  snapshot(now) { const L = [...this.members.values()].filter(m => m.state && m.socket), b = Buffer.alloc(8 + L.length * (STATE + 1)); b.writeDoubleLE(now, 0); L.forEach((m, i) => { b.writeUInt8(m.slot, 8 + i * (STATE + 1)); m.state.copy(b, 9 + i * (STATE + 1)); }); return b; }
}
