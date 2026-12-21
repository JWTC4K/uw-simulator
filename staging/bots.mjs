// Staging load test for the reconnect fix (#15): many bot players on a remote server drop out and come back,
// with old-style and new-style reconnect steps. Run from the repo root:  node staging/bots.mjs https://<codespace>-3000.app.github.dev
// Options (env): BOTS (seated bots, default MAX - RESERVE, so the game is full), DROP (how many drop in each wave, default half), MAX (the server's MAX_PLAYERS, default 200),
// GRACE (the server's RECONNECT_GRACE_MS, default 5000), RESERVE (seats left for browser tabs, default 3), FLAKY (seconds of random drops, default 120).
import { io } from 'socket.io-client';
import fs from 'node:fs';
import { rejoin } from '../server/rejoin.js';
import { ground } from '../server/ground.js';

const URL_ = process.argv[2]; if (!URL_) { console.error('Usage: node staging/bots.mjs <server url>'); process.exit(2); }
const env = (k, d) => +(process.env[k] ?? d), MAX = env('MAX', 200), RESERVE = env('RESERVE', 3), BOTS = Math.min(env('BOTS', MAX - RESERVE), MAX - RESERVE), DROP = env('DROP', Math.floor(BOTS / 2)), GRACE = env('GRACE', 5000), FLAKY = env('FLAKY', 120);
const wait = ms => new Promise(r => setTimeout(r, ms)), look = { shape: 'm0', outfit: 1, hair: 0, skin: 1 }, G = ground(), STATE = 28;
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
// The reconnect step before this fix, copied from src/net/net.ts at 6006531.
const OLD = async (ask, code) => { let r = await ask(code); if (!r.ok && (r.err === 'none' || r.err === 'full')) r = await ask(undefined); return r; };
let nextIp = 0, phase = 'start'; const events = { fix: 0, bye: {}, joins: 0, connectErrors: 0 };

/** One player, following what the game's Net class does on disconnect and on connect. ver 'old' or 'new' picks the reconnect step. */
class Bot {
  constructor(name, ver = 'new') {
    this.name = name; this.ver = ver; this.state = 'new'; this.token = ''; this.code = ''; this.path = []; const n = ++nextIp; this.ip = `10.${n >> 16 & 255}.${n >> 8 & 255}.${n & 255}`;
    this.x = -280 + Math.random() * 60 - 30; this.z = 220 + Math.random() * 60 - 30; this.yaw = Math.random() * 6.28; this.b = Buffer.alloc(STATE);
  }
  open() {
    // The game's own socket settings (src/net/net.ts), plus an address of its own like a real player's.
    this.s = io(URL_, { transports: ['websocket', 'polling'], reconnectionDelay: 600, reconnectionDelayMax: 4000, timeout: 8000, extraHeaders: { 'x-forwarded-for': this.ip } });
    this.s.on('connect_error', () => events.connectErrors++);
    this.s.on('disconnect', () => { if (this.state === 'line') this.state = 'solo'; /* the game gives up its place in line when the line drops */ else if (this.state === 'seated') this.state = 'lost'; });
    this.s.on('connect', () => void this.back());
    this.s.on('seat', d => { if (this.state === 'line' || this.state === 'line (not shown)') this.seated(d); });
    this.s.on('fix', p => { events.fix++; this.x = p.x; this.z = p.z; });
    this.s.on('bye', d => { events.bye[d.why] = (events.bye[d.why] ?? 0) + 1; this.state = 'removed'; });
    return new Promise(ok => { const t = setTimeout(() => ok(false), 20000); this.s.once('connect', () => { clearTimeout(t); ok(true); }); });
  }
  ask(d) { events.joins++; return new Promise(ok => { if (!this.s.connected) return ok({ ok: false, err: 'off' }); this.s.timeout(10000).emit('join', d, (e, r) => ok(e ? { ok: false, err: 'off' } : r)); }); }
  seated(r) { this.state = 'seated'; this.token = r.token; this.code = r.code; this.pid = r.pid; }
  async join() { if (!await this.open()) { this.state = 'no connection'; return; } const r = await this.ask({ name: this.name, look }); if (r.ok) this.seated(r); else if (r.err === 'queue') this.state = 'line'; else this.state = 'refused ' + r.err; }
  /** The game's 'connect' handler. */
  async back() {
    if (this.state !== 'lost') return; this.path = [];
    const step = this.ver === 'new' ? rejoin : OLD, r = await step(async code => { const x = await this.ask({ name: this.name, look, token: this.token || undefined, code }); this.path.push(x.ok ? 'seat' : x.err); return x; }, this.code);
    if (this.state !== 'lost') return;
    if (r.ok) return this.seated(r);
    if (this.ver === 'old') { if (r.err === 'queue') this.state = 'line (not shown)'; else this.state = 'stuck'; return; }
    if (r.err === 'off' && !this.s.connected) return; // tries again on the next connect
    if (r.err === 'queue') { this.state = 'line'; return; }
    this.state = 'solo'; this.s.disconnect();
  }
  /** Cuts the line the way a network drop does, and keeps it down until restore(). */
  cut() { this.s.io.reconnection(false); this.s.io.engine?.close(); }
  restore() { if (this.gone) return; this.s.io.reconnection(true); if (!this.s.connected) this.s.connect(); }
  /** A drop that lasts ms. */
  drop(ms) { this.cut(); setTimeout(() => this.restore(), ms); }
  leave() { this.gone = true; this.s?.emit('leave'); this.s?.disconnect(); }
  /** Walks about at a stroll, sending positions the way the game does. */
  walk(dt) {
    if (this.state !== 'seated' || !this.s.connected) return; this.yaw += (Math.random() - .5) * .6; const v = 3;
    this.x = Math.max(-330, Math.min(-230, this.x + Math.sin(this.yaw) * v * dt)); this.z = Math.max(170, Math.min(270, this.z + Math.cos(this.yaw) * v * dt));
    const y = G.at(this.x, this.z) ?? 51, b = this.b; b.fill(0); b.writeFloatLE(this.x, 0); b.writeFloatLE(y, 4); b.writeFloatLE(this.z, 8); b.writeInt16LE(Math.round(Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)) * 10000), 12); b[15] = 60; b[17] = 1; this.s.volatile.emit('m', b);
  }
}

// Server lag, measured from here: the round trip of the lobby list, once a second, on a socket that holds no seat.
const lag = [], health = []; let mon, lastStats = null;
async function monitor() { mon = io(URL_, { transports: ['websocket'], extraHeaders: { 'x-forwarded-for': '10.250.0.1' } }); await new Promise(r => mon.once('connect', r)); setInterval(() => { const t = performance.now(); mon.timeout(10000).emit('servers', (e, r) => { if (e) return lag.push({ phase, ms: 10000, lost: true }); lag.push({ phase, ms: performance.now() - t }); lastStats = r; }); fetch(URL_ + '/health').then(r => r.json()).then(h => health.push({ phase, ...h.load })).catch(() => { }); }, 1000); }
const stats = () => new Promise(ok => mon.timeout(10000).emit('servers', (e, r) => ok(e ? null : r)));
const loadOf = p => { const a = health.filter(h => h.phase === p); return a.length ? { serverTickAvgMs: +Math.max(...a.map(h => h.tickAvgMs)).toFixed(2), serverTickMaxMs: +Math.max(...a.map(h => h.tickMaxMs)).toFixed(1), serverCpuPctMax: Math.max(...a.map(h => h.cpuPct)) } : null; };
const lagOf = p => { const a = lag.filter(l => l.phase === p).map(l => l.ms); return { samples: a.length, p50: Math.round(pct(a, 50)), p95: Math.round(pct(a, 95)), max: Math.round(Math.max(...a)) }; };
const tally = list => list.reduce((t, b) => { const k = `${b.ver}: ${b.state}`; t[k] = (t[k] ?? 0) + 1; return t; }, {});
const paths = list => list.reduce((t, b) => { const k = `${b.ver}: ${b.path.join(' -> ') || '(none)'}`; t[k] = (t[k] ?? 0) + 1; return t; }, {});
const settle = async (list, ms = 45000) => { const t = Date.now(); while (Date.now() - t < ms && list.some(b => b.state === 'lost')) await wait(500); };
const inChunks = async (list, fn, n = 25) => { for (let i = 0; i < list.length; i += n) await Promise.all(list.slice(i, i + n).map(fn)); };
const report = { url: URL_, startedAt: new Date().toISOString(), settings: { BOTS, DROP, MAX, GRACE, RESERVE, FLAKY }, phases: [] };
const log = (name, extra) => { const r = { name, roundTripMs: lagOf(name), server: loadOf(name), ...extra }; report.phases.push(r); console.log(`\n== ${name}`); console.log(JSON.stringify(r, null, 1)); };

await monitor(); phase = 'idle server'; await wait(10000); log('idle server', { stats: await stats() });

// Check that each bot counts as its own player. If the server only sees the Codespace proxy's address, everyone shares
// one address and the per-address limits (20 quick connections) refuse the rest.
phase = 'address check'; { const t = []; for (let i = 0; i < 30; i++) { const b = new Bot('Check' + i); t.push(b.open().then(ok => (b.s.disconnect(), ok))); } const ok = (await Promise.all(t)).filter(Boolean).length; log('address check', { connected: ok, of: 30 });
  if (ok < 30) { console.error(`\nOnly ${ok} of 30 quick connections got in: the server is not reading the bots' addresses. Restart it with a different TRUST_PROXY (see README) and run again.`); process.exit(1); } }

phase = 'fill'; const bots = []; for (let i = 0; i < BOTS; i++) bots.push(new Bot('Bot' + i)); await inChunks(bots, b => b.join());
let walking = setInterval(() => { for (const b of all()) b.walk(.1); }, 100); const extra = []; const all = () => bots.concat(extra);
await wait(30000); log('fill', { bots: tally(bots), stats: await stats() });

phase = 'short blip'; { const out = bots.slice(0, DROP); for (const b of out) b.path = []; events.joins = 0; out.forEach(b => b.drop(1000)); await wait(1500); await settle(out); log('short blip', { joins: events.joins, bots: tally(out), paths: paths(out), stats: await stats() }); }

/** A long outage: DROP bots lose their line until their seats expire, newcomers take half of those seats, then the dropped bots come back at once. */
async function outage(name, verOf, drain) {
  phase = name; const out = bots.slice(0, DROP); out.forEach((b, i) => { b.ver = verOf(i); b.path = []; }); out.forEach(b => b.cut()); await wait(GRACE + 2000);
  const fresh = []; for (let i = 0; i < Math.floor(DROP / 2); i++) fresh.push(new Bot(`New${name.length}-${i}`)); await inChunks(fresh, b => b.join()); extra.push(...fresh);
  events.joins = 0; out.forEach(b => b.restore()); await wait(3000); await settle(out); await wait(2000);
  const res = { joins: events.joins, bots: tally(out), paths: paths(out), newcomers: tally(fresh), stats: await stats() };
  if (drain) { const line = out.filter(b => b.state === 'line'); const t = Date.now(); fresh.forEach(b => b.leave()); while (Date.now() - t < 20000 && line.some(b => b.state === 'line')) await wait(250); res.drain = { inLine: line.length, seatedAfterNewcomersLeft: line.filter(b => b.state === 'seated').length, ms: Date.now() - t }; }
  log(name, res);
  // Put the dropped bots back on fresh seats for the next phase.
  fresh.forEach(b => b.leave()); extra.length = 0; for (const b of out) if (b.state !== 'seated') b.leave(); await wait(1500);
  for (let i = 0; i < out.length; i++) if (out[i].state !== 'seated') { const b = new Bot(out[i].name); bots[bots.indexOf(out[i])] = b; await b.join(); }
}
await outage('outage, old clients', () => 'old', false);
await outage('outage, new clients', () => 'new', true);
await outage('outage, half old and half new', i => i % 2 ? 'old' : 'new', false);

// Random drops for a while, the way a bad evening of Wi-Fi looks: most come back fast, some after their seat expired.
phase = 'flaky network'; { bots.forEach(b => { b.ver = 'new'; }); const t = Date.now(); let drops = 0; while (Date.now() - t < FLAKY * 1000) { for (const b of bots) if (b.state === 'seated' && Math.random() < .01) { drops++; b.drop(Math.random() < .3 ? GRACE + 2000 + Math.random() * 4000 : Math.random() * 2000); } await wait(1000); }
  await wait(GRACE + 8000); await settle(bots, 60000); const st = await stats(), seated = bots.filter(b => b.state === 'seated').length;
  log('flaky network', { drops, bots: tally(bots), stats: st, check: `server counts ${st?.players} players: ${seated} bots seated + up to ${RESERVE} browser tabs` }); }

clearInterval(walking); log('summary', { fixes: events.fix, removedByServer: events.bye, connectErrors: events.connectErrors });
const file = `staging/results-${report.startedAt.replace(/[:.]/g, '-')}.json`; fs.writeFileSync(file, JSON.stringify(report, null, 1)); console.log('\nSaved', file);
for (const b of all()) b.leave(); mon.disconnect(); process.exit(0);
