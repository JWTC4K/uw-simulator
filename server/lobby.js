// Decides which campus each player lands on, opens new ones when they fill up, and runs the waiting line.
import { Campus } from './campus.js';
import { CODE, PRIVATE_LEN } from './validate.js';
import { rate } from './filter.js';

export class Lobby {
  constructor(io, cfg) { this.io = io; this.cfg = cfg; this.load = { n: 0, sum: 0, max: 0, at: performance.now(), cpu: process.cpuUsage() }; this.all = new Map(); this.queue = []; this.peak = 0; this.timers = [setInterval(() => { const t = Date.now(); for (const c of this.all.values()) c.tickFoot(t); }, 50), setInterval(() => this.tick(), 1000 / cfg.tickRate), setInterval(() => this.sweep(), 1000)]; }
  get players() { let n = 0; for (const c of this.all.values()) n += c.size; return n; }
  /** At the player limit. Held seats of dropped players count too. */
  get full() { return this.players >= this.cfg.maxPlayers; }
  stats() { return { players: this.players, peak: this.peak, servers: this.all.size, maxServers: this.cfg.maxServers, maxPlayers: this.cfg.maxPlayers, perServer: this.cfg.hardCap, waiting: this.queue.length }; }
  list() { return [...this.all.values()].filter(c => c.open).sort((a, b) => b.size - a.size).map(c => ({ code: c.code, n: c.size, max: c.cap, mode: c.mode })); }
  create(open = true, mode = 'hang') { if (this.all.size >= this.cfg.maxServers && !this.reclaim()) return null; let code; do code = Array.from({ length: open ? 4 : PRIVATE_LEN }, () => CODE[Math.floor(Math.random() * CODE.length)]).join(''); while (this.all.has(code) || rate(code)); const c = new Campus(this.io, code, this.cfg, open, mode); this.all.set(code, c); return c; }
  /** Closes an empty campus early to make room for a new one. */
  reclaim() { for (const c of this.all.values()) if (!c.size) { c.posts.close(); this.all.delete(c.code); return true; } return false; }
  /** The busiest open campus that still has automatic seats. Filling one before opening the next keeps people together. */
  best(limit) { let r = null; for (const c of this.all.values()) if (c.open && c.mode === 'hang' && c.size < limit && (!r || c.size > r.size)) r = c; return r; }
  /** A UW Royale match that has not started yet and has room, the fullest first; otherwise a new one. */
  royale() { let r = null; for (const c of this.all.values()) if (c.open && c.mode === 'royale' && c.size < c.cap && (c.roy.phase === 'wait' || c.roy.phase === 'lobby') && (!r || c.size > r.size)) r = c; return r ?? this.create(true, 'royale'); }
  /** A seat for someone who does not care where: an open campus, then a new one, then the spare seats. */
  auto() { return this.full ? null : this.best(this.cfg.softCap) ?? this.create() ?? this.best(this.cfg.hardCap); }
  find(token) { for (const c of this.all.values()) for (const m of c.members.values()) if (m.token === token) return { campus: c, member: m }; return null; }

  enqueue(socket, name, look) { this.dequeue(socket); this.queue.push({ socket, name, look }); return this.queue.length; }
  dequeue(socket) { const i = this.queue.findIndex(q => q.socket === socket); if (i >= 0) { this.queue.splice(i, 1); this.tellQueue(); } }
  tellQueue() { this.queue.forEach((q, i) => q.socket.emit('queue', { pos: i + 1, of: this.queue.length })); }
  /** Seats the front of the line whenever a place opens. */
  drain() { let n = 0; while (this.queue.length) { const c = this.auto(); if (!c) break; const q = this.queue.shift(); if (!q.socket.connected) continue; const m = c.add(q.socket, q.name, q.look); q.socket.emit('seat', this.welcome(c, m)); n++; } if (n) this.tellQueue(); }
  welcome(c, m) { this.peak = Math.max(this.peak, this.players); return { ok: true, code: c.code, open: c.open, pid: m.pid, token: m.token, name: m.name, max: c.cap, mode: c.mode, tick: this.cfg.tickRate, now: Date.now(), voice: !!this.cfg.voiceEnabled, ice: this.cfg.voiceEnabled ? this.cfg.iceServers : [], members: [...c.members.values()].map(q => q.info()), snap: c.snapshot(Date.now()), race: c.race.state(), pizza: c.pizza.state(), barber: c.barber.state(), kits: c.kit.list(), foot: c.foot.state(), pals: c.pals.state(), mis: c.mis.state(), storm: c.sky.s, posts: c.posts.state(m.pid), roy: c.roy?.state() ?? null }; }
  leave(socket) { const { campus, member } = socket.data; if (campus && member) campus.remove(member); this.drain(); }

  tick() { const a = performance.now(), t = Date.now(); for (const c of this.all.values()) c.tick(t); const ms = performance.now() - a, L = this.load; L.n++; L.sum += ms; L.max = Math.max(L.max, ms); }
  /** Server load since the last call: snapshot time per tick and processor use. For /health. */
  loadStats() { const L = this.load, now = performance.now(), cpu = process.cpuUsage(L.cpu), r = { tickAvgMs: L.n ? +(L.sum / L.n).toFixed(3) : 0, tickMaxMs: +L.max.toFixed(2), cpuPct: +((cpu.user + cpu.system) / 1000 / Math.max(1, now - L.at) * 100).toFixed(1) }; this.load = { n: 0, sum: 0, max: 0, at: now, cpu: process.cpuUsage() }; return r; }
  sweep() {
    const t = Date.now(); for (const c of this.all.values()) {
      for (const m of c.members.values()) if (!m.socket && t - m.leftAt > this.cfg.graceMs) c.remove(m); else if (m.socket && this.queue.length && t - m.activeAt > this.cfg.idleMs) { const s = m.socket; c.remove(m); s.emit('bye', { why: 'idle' }); }
      if (!c.size && t - c.emptyAt > this.cfg.emptyMs) { c.posts.close(); this.all.delete(c.code); }
    } this.drain();
  }
  close() { this.timers.forEach(clearInterval); this.all.clear(); this.queue.length = 0; }
}
