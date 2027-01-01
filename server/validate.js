// Everything a browser sends is checked here before the server uses it.
import { censor, rate } from './filter.js';

export const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ', PRIVATE_LEN = 6, NAME_MAX = 16, CHAT_MAX = 140, STATE = 28;
const plain = (v, n) => typeof v === 'string' ? v.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n) : '';

export const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// A name with a bad word in it is replaced. In chat the word is hidden (server/filter.js).
export const cleanName = v => { const s = plain(v, NAME_MAX); return s && !rate(s) ? s : `Dawg ${100 + Math.floor(Math.random() * 900)}`; };
export const cleanChat = v => { const s = plain(v, CHAT_MAX); return s && censor(s); };
/** Open campuses have four letter codes. Private ones have six, so they cannot be found by guessing. */
export const cleanCode = v => { const s = typeof v === 'string' ? v.trim().toUpperCase() : ''; return (s.length === 4 || s.length === PRIVATE_LEN) && [...s].every(c => CODE.includes(c)) ? s : null; };
export const cleanToken = v => typeof v === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(v) ? v : null;
const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
/** A character: shape, clothes, hair and colors. Anything odd falls back to a default. */
export function cleanLook(v) {
  const o = isObj(v) ? v : {}, r = { shape: ['f0', 'f1', 'm0', 'm1'].includes(o.shape) ? o.shape : 'f0', outfit: Math.floor(num(o.outfit, 0, 40, 0)), hair: Math.floor(num(o.hair, -1, 40, 0)), skin: Math.floor(num(o.skin, 0, 12, 0)), h: num(o.h, .88, 1.1, 1) };
  for (const k of ['tint', 'pant', 'hairTint']) { const c = hex(o[k]); if (c) r[k] = c; } const w = Math.floor(num(o.wear, 0, 1023, 0)); if (w) r.wear = w; if (typeof o.cut === 'string' && o.cut.length === 640 && /^[A-Za-z0-9+/]+$/.test(o.cut)) r.cut = o.cut; /* a haircut: src/npc/cut.ts */ /* clothes over clothes, trails and the pet: bits from src/game/gear.ts */ return r;
}
/** One movement update: 28 bytes, with a position that has to be somewhere on the map. */
export function cleanState(b) {
  if (!Buffer.isBuffer(b) || b.length !== STATE) return null; const x = b.readFloatLE(0), y = b.readFloatLE(4), z = b.readFloatLE(8);
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z) && Math.abs(x) < 120000 && Math.abs(z) < 120000 && y > -80 && y < 9000 ? b : null;
}
/** A whole body pose: 176 bytes. Time, three positions, then rotations, where any value is a valid one. */
export function cleanPose(b, now) {
  if (!Buffer.isBuffer(b) || b.length !== 176 || !(Math.abs(b.readDoubleLE(0) - now) < 10000)) return null; const f = i => b.readFloatLE(8 + i * 4);
  if (!(Math.abs(f(0)) < 120000 && Math.abs(f(2)) < 120000 && f(1) > -80 && f(1) < 9000)) return null; for (let i = 3; i < 9; i++) if (!(Math.abs(f(i)) < 60)) return null; return b;
}
/** Token bucket: allows short bursts, then a steady rate. */
export class Bucket {
  constructor(rate, burst) { this.rate = rate; this.burst = burst; this.left = burst; this.last = Date.now(); }
  fill() { const t = Date.now(); this.left = Math.min(this.burst, this.left + (t - this.last) / 1000 * this.rate); this.last = t; return this.left; }
  take(n = 1) { if (this.fill() < n) return false; this.left -= n; return true; }
  /** Room for n more, without using it. */
  can(n = 1) { return this.fill() >= n; }
  /** Back to a full bucket: nothing to remember about this sender. */
  get idle() { return this.fill() >= this.burst; }
}
