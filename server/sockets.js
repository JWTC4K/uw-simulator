// What a browser may ask for, how often, and what happens then.
import { ACTS } from './pals.js';
import { cleanBeam, cleanMission } from './mission.js';
import { toss } from './toss.js';
import { Trail } from './filter.js';
import { Bucket, cleanChat, cleanCode, cleanLook, cleanName, cleanPose, cleanState, cleanToken, isObj } from './validate.js';

export function registerSockets(io, lobby, cfg) {
  // perIp: open connections. dials: how fast one address opens new ones. guesses: wrong campus codes, per address and for everyone together.
  const perIp = new Map(), dials = new Map(), guesses = new Map(), allGuesses = new Bucket(2, 40), per = (map, ip, mk) => { let b = map.get(ip); if (!b) map.set(ip, b = mk()); return b; };
  const sweep = setInterval(() => { for (const m of [dials, guesses]) for (const [k, b] of m) if (b.idle) m.delete(k); }, 5 * 60000); sweep.unref?.();
  io.use((s, next) => { const f = cfg.trustProxy && s.handshake.headers['x-forwarded-for'], ip = (typeof f === 'string' && f.split(',').at(-1 * (cfg.trustProxy === true ? 1 : cfg.trustProxy))?.trim()) || s.handshake.address, n = perIp.get(ip) ?? 0; if (n >= cfg.maxPerIp || !per(dials, ip, () => new Bucket(2, 20)).take()) return next(new Error('busy')); perIp.set(ip, n + 1); s.data.ip = ip; next(); });
  io.on('connection', s => {
    // Everything one connection sends, whatever it is called: a flood is dropped before any handler runs.
    const all = new Bucket(150, 400); s.use((_p, next) => { if (all.take()) next(); });
    const B = { tp: new Bucket(.25, 4), join: new Bucket(.5, 6), ask: new Bucket(2, 10), move: new Bucket(cfg.tickRate * 1.6, 40), pose: new Bucket(20, 40), chat: new Bucket(.7, 5), look: new Bucket(.3, 4), rtc: new Bucket(60, 240), vr: new Bucket(26, 60), race: new Bucket(2, 8), pizza: new Bucket(2, 8), barber: new Bucket(2, 8), snip: new Bucket(10, 20), foot: new Bucket(6, 20), kit: new Bucket(10, 30), kitp: new Bucket(24, 48), footin: new Bucket(32, 60), roy: new Bucket(5, 16), duel: new Bucket(8, 24), storm: new Bucket(.5, 4), pal: new Bucket(2, 8), palp: new Bucket(12, 24), mis: new Bucket(10, 24), misb: new Bucket(12, 24), toss: new Bucket(3, 10), post: new Bucket(.1, 4), piece: new Bucket(30, 70), look2: new Bucket(1, 14), like: new Bucket(2, 10) };
    /** Wraps a handler: rate limit, no exceptions out, and an answer when the browser asked for one. */
    const on = (ev, bucket, fn) => s.on(ev, (...a) => { const ack = typeof a.at(-1) === 'function' ? a.pop() : null; if (!B[bucket].take()) return ack?.({ ok: false, err: 'slow' }); try { const r = fn(a[0]); ack?.(r ?? { ok: true }); } catch (e) { console.error(ev, e); ack?.({ ok: false, err: 'server' }); } });
    const me = () => s.data.member, here = () => s.data.campus;

    on('servers', 'ask', () => ({ ok: true, list: lobby.list(), ...lobby.stats() }));
    on('ping2', 'ask', () => ({ ok: true, now: Date.now() }));
    on('join', 'join', d => {
      const o = isObj(d) ? d : {}, t = cleanToken(o.token), back = t && lobby.find(t); if (back && !o.make && (!o.code || cleanCode(o.code) === back.campus.code) && (o.code || (o.mode === 'royale') === (back.campus.mode === 'royale'))) { if (s.data.member && s.data.member !== back.member) lobby.leave(s); lobby.dequeue(s); const m = back.member; back.campus.seat(m, s); if (o.name) m.name = cleanName(o.name); if (o.look) m.look = cleanLook(o.look); back.campus.emit('look', { pid: m.pid, name: m.name, look: m.look }, s); return lobby.welcome(back.campus, back.member); }
      // A newcomer cannot get past the player limit by making a campus, using a code or starting a Royale.
      if (lobby.full && !me() && !back && (o.make || o.code || o.mode === 'royale')) return { ok: false, err: 'packed' };
      const name = cleanName(o.name), look = cleanLook(o.look); let c; if (o.make) { c = lobby.create(o.make === 'open'); if (!c) return { ok: false, err: 'max' }; } else if (o.code) { const g = per(guesses, s.data.ip, () => new Bucket(1 / 20, 8)); if (!g.can() || !allGuesses.can()) return { ok: false, err: 'slow' }; c = lobby.all.get(cleanCode(o.code)); if (!c) { g.take(); allGuesses.take(); return { ok: false, err: 'none' }; } if (c === here()) return lobby.welcome(c, me()); if (c.size >= c.cap) return { ok: false, err: 'full' }; } else if (o.mode === 'royale') { c = lobby.royale(); if (!c) return { ok: false, err: 'max' }; }
      if (me()) lobby.leave(s); lobby.dequeue(s); if (back) back.campus.remove(back.member); if (!c) { c = lobby.queue.length ? null : lobby.auto(); if (!c) return { ok: false, err: 'queue', pos: lobby.enqueue(s, name, look) }; } return lobby.welcome(c, c.add(s, name, look));
    });
    on('leave', 'join', () => { lobby.dequeue(s); lobby.leave(s); });
    // Movement goes past the referee first (server/move.js). A bad update is dropped and the browser is told where to go back to.
    on('m', 'move', b => {
      const m = me(), q = cleanState(b); if (!m || !q) return; const now = Date.now();
      if (cfg.moveCheck !== false) {
        const r = m.ref, held = r.tp;
        if (!r.check(q, now)) { if (r.out) { s.emit('bye', { why: 'cheat' }); lobby.leave(s); s.disconnect(true); return; } const h = r.home; if (h && now - m.fixAt > 400) { m.fixAt = now; s.emit('fix', h); } return; }
        // A teleport that was used takes the player out of a race.
        if (held && !r.tp && here().race.leave(m.pid)) here().sendRace();
      }
      if (!m.state || q.readFloatLE(0) !== m.state.readFloatLE(0) || q.readFloatLE(8) !== m.state.readFloatLE(8)) m.activeAt = Date.now(); m.state = q; m.fresh = true;
    });
    on('tp', 'tp', d => { const m = me(); if (m && isObj(d)) m.ref.teleport(Number(d.x), Number(d.y), Number(d.z), Date.now()); });
    // Ragdolls, slips and cutscenes: the full pose goes to people close enough to see it, and is dropped when their line is busy.
    on('pz', 'pose', b => { const m = me(), q = cleanPose(b, Date.now()); if (!m || !q) return; const x = q.readFloatLE(8), z = q.readFloatLE(16); for (const o of here().members.values()) if (o !== m && o.socket && o.state && Math.hypot(o.state.readFloatLE(0) - x, o.state.readFloatLE(8) - z) < 150) o.socket.volatile.emit('pz', { from: m.pid, b: q }); });
    // Posts: 'post' starts an upload, 'postp' carries it piece by piece, 'postf' fetches a file, 'postl' likes it, 'postx' takes it down, 'postr' reports it (server/posts.js).
    on('post', 'post', d => { const m = me(); if (!m) return { ok: false }; const id = here().posts.begin(m.pid, d, Date.now()); return id ? { ok: true, id } : { ok: false, err: 'post' }; });
    on('postp', 'piece', d => { const m = me(); if (!m) return { ok: false }; const c = here(), p = c.posts.piece(m.pid, m.name, d, Date.now()); if (!p) return { ok: false, err: 'post' }; if (p !== true) { m.activeAt = Date.now(); c.emit('post', c.posts.view(p)); } return { ok: true, done: p !== true }; });
    on('postf', 'look2', d => { const b = me() && typeof d?.id === 'string' && here().posts.file(d.id); return b ? { ok: true, b } : { ok: false, err: 'gone' }; });
    on('postl', 'like', d => { const m = me(), r = m && typeof d?.id === 'string' && here().posts.like(d.id, m.pid); if (!r) return { ok: false }; here().emit('postl', r); });
    on('postr', 'like', d => { const m = me(); if (!m || typeof d?.id !== 'string') return { ok: false }; if (here().posts.report(d.id, m.pid)) here().emit('postx', { id: d.id }); return { ok: true }; });
    on('postx', 'like', d => { const m = me(); if (!m || typeof d?.id !== 'string' || !here().posts.drop(d.id, m.pid)) return { ok: false }; here().emit('postx', { id: d.id }); });
    on('chat', 'chat', d => { const m = me(), c0 = cleanChat(d?.t), t = m && c0 && (m.trail ??= new Trail()).add(c0, Date.now()); if (!m || !t) return; m.activeAt = Date.now(); here().emit('chat', { pid: m.pid, t }); });
    on('barber', 'barber', d => { const m = me(); if (!m) return; const c = here(), z = c.barber, now = Date.now(), i = d?.i; if (d?.op === 'sit' ? z.sit(m.pid, i, d.cut, now) : d?.op === 'barb' ? z.barb(m.pid, i, now) : d?.op === 'house' ? z.house(m.pid) : d?.op === 'done' ? z.done(m.pid, now) : d?.op === 'leave' && z.leave(m.pid, now)) c.sendBarber(); });
    on('foot', 'foot', d => { const m = me(); if (!m || here().mode === 'royale') return; const c = here(), f = c.foot, id = m.pid, o = d?.op; if (o === 'open' ? f.open(id, Date.now(), c.size < 2) : o === 'join' ? f.join(id) : o === 'quit' ? f.quit(id) : o === 'wish' ? f.wish(id, d.p) : o === 'vote' ? f.vote(id, d.p, d.who) : o === 'go' ? f.go(id) : o === 'pick' ? f.pick(id, d.p) : o === 'act' ? f.act(id, d.q) : o === 'throw' && f.throwTo(id, d.to)) c.sendFoot(); });
    on('footin', 'footin', d => { const m = me(); if (m && d) here().foot.input(m.pid, d.x, d.y, !!d.s, Date.now()); });
    on('snip', 'snip', d => { const m = me(); if (!m) return; const c = here(), i = c.barber.snip(m.pid, d); if (i >= 0) s.to(c.code).emit('snip', { i, d }); });
    on('kit', 'kit', d => { const m = me(); if (!m || here().mode === 'royale') return; const c = here(), k = c.kit, id = m.pid, o = d?.op, now = Date.now(); if (Number.isFinite(d?.x) && Number.isFinite(d?.z)) k.move(id, d.x, d.z); if (o === 'join' ? k.join(id, d.place) : o === 'leave' ? k.leave(id) : o === 'go' ? k.go(id, now) : o === 'use' ? (k.use(id, d.i, now), true) : o === 'work' && k.work(id, d.i, now)) c.sendKit(); });
    on('kitp', 'kitp', d => { const m = me(); if (m && Array.isArray(d) && d.length === 3 && d.every(Number.isFinite)) here().kitMove(m, d); });
    on('pizza', 'pizza', d => { const m = me(); if (!m || !m.state) return; const c = here(), z = c.pizza, now = Date.now(); if (d?.op === 'start' ? z.start(m.pid, now) : d?.op === 'join' ? z.join(m.pid, d.n) : d?.op === 'land' ? z.land(m.pid, d.x, d.z, m.state.readFloatLE(0), m.state.readFloatLE(8), now) : d?.op === 'quit' && z.quit(m.pid)) c.sendPizza(); });
    on('race', 'race', d => { const m = me(); if (!m) return; const c = here(); if (d?.op === 'join' ? c.race.join(m.pid, Date.now(), typeof d.on === 'string' ? d.on : undefined, m.name) : d?.op === 'use' ? c.race.use(m.pid, Date.now()) : d?.op === 'quit' && c.race.leave(m.pid)) c.sendRace(); });
    // UW Royale. The server keeps the score: solved stones, what each player holds, and the vault code.
    on('roy', 'roy', d => {
      const m = me(), c = here(), R = c?.roy; if (!m || !R || !isObj(d)) return { ok: false }; const now = Date.now();
      if (d.op === 'step') { if (R.step(m.pid, d.n)) c.sendRoy(); return { ok: true }; }
      if (d.op === 'claim') { const st = m.state; if (st && R.claim(m.pid, d.code, st.readFloatLE(0), st.readFloatLE(8), now)) { c.sendRoy(); return { ok: true }; } return { ok: false }; }
      if (d.op === 'box') { const k = R.box(m.pid, d.i, now); if (k) c.sendRoy(); return { ok: !!k, k }; }
      if (d.op === 'sab') { if (!R.use(m.pid, d.k)) return { ok: false }; const x = Number(d.x), z = Number(d.z); c.emit('sab', { from: m.pid, k: d.k, to: typeof d.to === 'string' && c.members.has(d.to) ? d.to : null, x: Number.isFinite(x) ? x : 0, z: Number.isFinite(z) ? z : 0, id: Math.floor(Math.random() * 1e9) }); c.sendRoy(); return { ok: true }; }
      return { ok: false };
    });
    // Challenges: chess and mog battles between two players. The server passes the messages on and keeps track of who is playing.
    on('duel', 'duel', d => { const m = me(), c = here(); if (!m || !c || !isObj(d)) return { ok: false }; return c.duels.handle(m, d); });
    // Bob and Husk: who they are with, small things anyone beside them can ask for, and where they are.
    on('pal', 'pal', d => {
      const m = me(), c = here(); if (!m || !c || !isObj(d)) return { ok: false }; const now = Date.now(), st = m.state;
      if (d.op === 'take') { if (!st || !c.pals.take(m.pid, st.readFloatLE(0), st.readFloatLE(8), now)) return { ok: false }; c.sendPals(); return { ok: true }; }
      if (d.op === 'drop') { if (c.pals.drop(m.pid, now)) c.sendPals(); return { ok: true }; }
      if (d.op === 'act' && ACTS.includes(d.a) && c.pals.lead !== null) { c.emit('pala', { from: m.pid, a: d.a }); return { ok: true }; }
      return { ok: false };
    });
    // Side missions. Positions come from the movement updates, so a browser cannot claim to stand somewhere else.
    on('bolt', 'storm', () => { const m = me(), c = here(); return { ok: !!m && !!c && c.sky.hit(m.pid) }; });
    on('mis', 'mis', d => { const m = me(), c = here(); if (!m || !c || c.roy || !isObj(d)) return { ok: false }; const st = m.state, q = cleanMission(d); m.activeAt = Date.now(); const ok = c.mis.op(m.pid, m.name, q, st ? [st.readFloatLE(0), st.readFloatLE(4), st.readFloatLE(8)] : null, Date.now()); if (ok) c.sendMis(); return { ok }; });
    // Things picked up, carried and thrown (server/toss.js).
    on('toss', 'toss', d => { const m = me(), c = here(); if (!m || !c || c.roy) return; const r = toss(m, d, Date.now(), c.members.values()); if (r?.op === 'taken') s.emit('toss', { from: m.pid, ...r }); else if (r) s.to(c.code).emit('toss', { from: m.pid, ...r }); });
    on('misb', 'misb', d => { const m = me(), c = here(), b = cleanBeam(d); if (m && c && b !== undefined && ['rainier', 'wsu'].includes(c.mis.has(m.pid))) s.to(c.code).volatile.emit('misb', { from: m.pid, b }); });
    on('palp', 'palp', d => { const m = me(), c = here(); if (m && c?.pals.put(m.pid, d)) s.to(c.code).volatile.emit('palp', d); });
    on('look', 'look', d => { const m = me(); if (!m) return; m.look = cleanLook(d?.look); here().emit('look', { pid: m.pid, look: m.look }, s); });
    // Voice: closed by default. When disabled, reject signaling server-side so clients cannot start peer connections from the console.
    on('rtc', 'rtc', d => { if (!cfg.voiceEnabled) return { ok: false, err: 'voice-off' }; const m = me(), q = m && typeof d?.to === 'string' && here().members.get(d.to); if (q?.socket && isObj(d.d)) q.socket.emit('rtc', { from: m.pid, d: d.d }); });
    // Fallback when no direct line is possible: short sound chunks, forwarded and never stored. Skipped when the listener's line is already backed up.
    on('vr', 'vr', d => { if (!cfg.voiceEnabled) return { ok: false, err: 'voice-off' }; const m = me(); if (!m || !Array.isArray(d?.to) || d.to.length > 8 || !Buffer.isBuffer(d.b) || d.b.length > 4096) return; for (const p of new Set(d.to)) { const q = here().members.get(p); if (q?.socket && q !== m && q.socket.conn.writeBuffer.length < 24) q.socket.emit('vr', { from: m.pid, b: d.b }); } });
    s.on('disconnect', () => { const n = (perIp.get(s.data.ip) ?? 1) - 1; if (n > 0) perIp.set(s.data.ip, n); else perIp.delete(s.data.ip); lobby.dequeue(s); if (me() && here()) here().drop(me()); });
  });
}
