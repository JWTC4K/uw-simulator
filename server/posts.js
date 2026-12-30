// Photos and clips people post for everyone on their campus. Kept in memory only, newest first, and gone when the campus closes.
import crypto from 'node:crypto';
import { cleanChat, isObj } from './validate.js';

/** Most posts kept per campus, largest file for each kind, largest piece of a file in one message, and the most all campuses together may hold. */
export const KEEP = 12, MAX = { photo: 90 * 1024, clip: 1400 * 1024 }, PIECE = 24 * 1024, TOTAL = 160 * 1024 * 1024, COVER = 14 * 1024;
const PENDING_MS = 60000;
/** Only what the game's own camera and recorder make gets in: a picture or video of exactly their size, with nothing else in the file. */
export const SHOT = { photo: [480, 360], cover: [320, 180], clip: [640, 360] };
/** Width and height of a plain JPEG as a canvas writes it, or null for anything else, such as a file with camera details, comments or data after the end. */
export function jpegSize(b) {
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) return null; let size = null;
  for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) return null; const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m === 0xda) return size; if (m === 0xc0 || m === 0xc2) size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; else if (![0xe0, 0xe2, 0xdb, 0xc4, 0xdd].includes(m)) return null; if (n < 2) return null; i += 2 + n; } return null;
}
/** Width and height of a WebM video as a browser's recorder writes it, or null. */
export function webmSize(b) {
  if (b.length < 200 || b.readUInt32BE(0) !== 0x1a45dfa3) return null; const h = b.subarray(0, 4096), t = h.toString('latin1'); if (!t.includes('webm') || !/V_VP[89]/.test(t)) return null;
  const at = id => { for (let i = t.indexOf('V_VP'); i < h.length - 9 && i >= 0; i++) if (h[i] === id && h[i + 1] > 0x80 && h[i + 1] <= 0x88) { const n = h[i + 1] - 0x80; let v = 0; for (let k = 0; k < n; k++) v = v * 256 + h[i + 2 + k]; if (v >= 16 && v <= 8192) return v; } return 0; }, w = at(0xb0), y = at(0xba); return w && y ? [w, y] : null;
}
const is = (q, w) => !!q && q[0] === w[0] && q[1] === w[1];
/** Reports from this many different people take a post down for good and stop its author from posting here again. */
export const REPORTS = 2;
let held = 0;
export const holding = () => held;

export class Posts {
  constructor() { this.list = []; this.up = new Map(); this.barred = new Set(); }
  /** Starts an upload. Answers with its id, or null when what was asked for is not allowed. */
  begin(pid, d, now) {
    if (this.barred.has(pid) || !isObj(d) || !(d.kind === 'photo' || d.kind === 'clip') || !Number.isInteger(d.size) || d.size < 100 || d.size > MAX[d.kind]) return null;
    const cover = Buffer.isBuffer(d.cover) ? d.cover : null; if (d.kind === 'clip' ? !cover || cover.length > COVER || !is(jpegSize(cover), SHOT.cover) : cover) return null;
    this.stop(pid); if (held + d.size > TOTAL) return null; held += d.size; const id = crypto.randomBytes(9).toString('base64url');
    this.up.set(pid, { id, kind: d.kind, size: d.size, text: cleanChat(d.text) || '', cover, sec: d.kind === 'clip' ? Math.min(20, Math.max(1, Math.round(+d.sec) || 1)) : 0, got: 0, parts: [], at: now }); return id;
  }
  /** Takes the next piece. Returns the finished post, true while more is expected, or null when the upload was refused. */
  piece(pid, name, d, now) {
    const u = this.up.get(pid); if (!u || !isObj(d) || d.id !== u.id || !Buffer.isBuffer(d.b) || !d.b.length || d.b.length > PIECE || u.got + d.b.length > u.size) { this.stop(pid); return null; }
    u.parts.push(Buffer.from(d.b)); u.got += d.b.length; u.at = now; if (u.got < u.size) return true;
    const b = Buffer.concat(u.parts); if (!(u.kind === 'photo' ? is(jpegSize(b), SHOT.photo) : is(webmSize(b), SHOT.clip))) { this.stop(pid); return null; }
    this.up.delete(pid); const p = { id: u.id, pid, who: name, kind: u.kind, text: u.text, sec: u.sec, at: now, cover: u.cover, b, likes: new Set(), flags: new Set() };
    this.list.unshift(p); while (this.list.length > KEEP) held -= this.list.pop().b.length; return p;
  }
  /** Forgets an unfinished upload. */
  stop(pid) { const u = this.up.get(pid); if (u) { held -= u.size; this.up.delete(pid); } }
  tick(now) { for (const [pid, u] of this.up) if (now - u.at > PENDING_MS) this.stop(pid); }
  file(id) { return this.list.find(p => p.id === id)?.b ?? null; }
  like(id, pid) { const p = this.list.find(q => q.id === id); if (!p) return null; if (!p.likes.delete(pid)) p.likes.add(pid); return { id, n: p.likes.size, pid, on: p.likes.has(pid) }; }
  /** Only the one who posted it can take it down. */
  drop(id, pid) { const i = this.list.findIndex(p => p.id === id && p.pid === pid); if (i < 0) return false; held -= this.list.splice(i, 1)[0].b.length; return true; }
  /** Someone says a post does not belong here. True when that takes it down. */
  report(id, pid) { const p = this.list.find(q => q.id === id); if (!p || p.pid === pid) return false; p.flags.add(pid); if (p.flags.size < REPORTS) return false; this.barred.add(p.pid); this.stop(p.pid); return this.drop(id, p.pid); }
  view(p, pid) { return { id: p.id, pid: p.pid, who: p.who, kind: p.kind, text: p.text, sec: p.sec, at: p.at, cover: p.cover, likes: p.likes.size, liked: !!pid && p.likes.has(pid) }; }
  state(pid) { return this.list.map(p => this.view(p, pid)); }
  close() { for (const p of this.list) held -= p.b.length; this.list = []; for (const k of [...this.up.keys()]) this.stop(k); }
}
