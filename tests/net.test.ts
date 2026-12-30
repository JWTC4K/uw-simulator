// The real Net client against the real server, with the game around it left out: what a player sees after a dropout.
import { G } from '../src/core/ctx';
import { Net } from '../src/net/net';
import { createServer } from '../server/index.js';
import { io, type Socket } from 'socket.io-client';

type S = ReturnType<typeof createServer>;
const look = { shape: 'm0', outfit: 1, hair: 0, skin: 1 }, nap = (ms: number) => new Promise(r => setTimeout(r, ms));
async function setup(over: object) {
  const S = createServer({ softCap: 3, hardCap: 4, maxServers: 2, graceMs: 100, emptyMs: 100, ...over }); await new Promise<void>(r => S.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(S.server.address() as { port: number }).port}`, toasts: string[] = [], mem = new Map<string, string>();
  // Net dials its page's own address when no server is set, and keeps the seat in sessionStorage.
  Object.assign(globalThis, { location: new URL(url), sessionStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) } });
  Object.assign(G, { s: { name: 'Ann', look }, ui: { toast: (m: string) => toasts.push(m), netChanged() { }, say() { } }, duel: { lost() { } }, shared: { reset() { } } });
  const others: Socket[] = [], raw = async (d?: object) => { const s = io(url, { transports: ['websocket'], reconnection: false, forceNew: true }); others.push(s); await new Promise(r => s.once('connect', r)); return d ? new Promise<{ ok: boolean; err?: string }>(ok => s.emit('join', { name: 'Raw', look, ...d }, ok)) : null; };
  const n = new Net(); if (await n.join('Ann', look as never)) throw new Error('Ann got no seat');
  const end = async () => { n.leave(); delete (globalThis as { location?: unknown }).location; delete (globalThis as { sessionStorage?: unknown }).sessionStorage; others.forEach(s => s.disconnect()); S.lobby.close(); S.io.close(); await new Promise(r => S.server.close(r)); };
  return { S, n, toasts, raw, others, end };
}
/** Holds Ann's line down until the server has let her seat go, runs during(), then lets the line back. */
async function outage(S: S, n: Net, during?: () => Promise<unknown>) {
  const sock = n.sock!; sock.io.reconnection(false); sock.io.engine.close(); await nap(50);
  for (let i = 0; i < 40 && [...S.lobby.all.values()].some(c => [...c.members.values()].some(m => m.name === 'Ann')); i++) await nap(100);
  await during?.(); sock.io.reconnection(true); sock.connect(); await until(() => !n.lost);
}
async function until(f: () => boolean, ms = 3000) { for (const t = Date.now(); !f(); await nap(50)) if (Date.now() - t > ms) throw new Error('timed out'); }

/** Issue #15: the old seat expired and the game filled up meanwhile, so the player is put in line, then seated when a seat frees up. */
export async function reconnectAfterSeatExpiredGoesInLine() {
  const t = await setup({ maxPlayers: 2 }); try {
    await t.raw({}); await outage(t.S, t.n, () => t.raw({}));
    if (t.n.lost || t.n.queue !== 1 || !/next in line/.test(t.toasts.at(-1) ?? '')) throw new Error(`lost=${t.n.lost} queue=${t.n.queue} ${t.toasts.at(-1)}`);
    t.others[0].emit('leave'); await until(() => t.n.on); return t.n.code;
  } finally { await t.end(); }
}
/** Another dropout while in that line asks for a place again (at the back: the server drops a disconnected socket from the line) instead of leaving the player out of the line for good. */
export async function secondDropoutGetsBackInLine() {
  const t = await setup({ maxPlayers: 2 }); try {
    await t.raw({}); await outage(t.S, t.n, () => t.raw({}));
    t.n.sock!.io.engine.close(); t.n.rest(); if (!t.n.queue) throw new Error('place not shown while the line is down'); await nap(100); await until(() => t.n.sock!.connected && t.S.lobby.queue.length === 1);
    t.others[0].emit('leave'); await until(() => t.n.on); return t.toasts.filter(m => /line/.test(m)).length + ' line toasts';
  } finally { await t.end(); }
}
/** The campus closed and this address has used up its code guesses (slow): the player still gets a new seat. */
export async function reconnectAfterCampusClosedGetsNewSeat() {
  const t = await setup({}); try {
    await outage(t.S, t.n, async () => { await until(() => !t.S.lobby.all.size); for (let i = 0; i < 9; i++) await t.raw({ code: 'QQQQ' }); const r = await t.raw({ code: 'QQQQ' }); if (r?.err !== 'slow') throw new Error('guesses not used up: ' + r?.err); });
    if (!t.n.on) throw new Error('not seated: ' + t.toasts.join(' | ')); if (t.toasts.at(-1) !== 'You are back, on another campus.') throw new Error(t.toasts.at(-1)); return t.n.code;
  } finally { await t.end(); }
}
