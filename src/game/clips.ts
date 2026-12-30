/** Short videos of the game: recording, the player's own reel (kept in this browser), and the posts everyone on a campus shares (server/posts.js). */
import type { PostRow } from '../../server/posts.js';
import { G } from '../core/ctx';

/** Longest clip in seconds, its size and how many are kept. */
export const LONG = 10, KEEP = 6; const W = 640, H = 360, FPS = 24, PIECE = 24 * 1024;
export interface Clip { id: string; blob: Blob; cover: string; sec: number; t: number; tags: string[] }
const DB = 'uwsim-clips', tx = async <T>(m: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('clips', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  try { return await new Promise((ok, no) => { const t = d.transaction('clips', m), q = f(t.objectStore('clips')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
};
/** A picture squeezed until it is small enough to send. */
const jpeg = (c: HTMLCanvasElement, w: number, h: number, max: number) => new Promise<Blob>(ok => { const s = document.createElement('canvas'); s.width = w; s.height = h; s.getContext('2d')!.drawImage(c, 0, 0, w, h); const go = (q: number) => s.toBlob(b => b && (b.size <= max || q < .25) ? ok(b) : go(q - .12), 'image/jpeg', q); go(.72); });
/** The same JPEG without the tags some browsers add (Exif and the like). The server only takes bare pictures. */
export const bare = (b: Uint8Array) => { const keep = [b.slice(0, 2)]; let i = 2; while (i + 4 < b.length && b[i] === 0xff && b[i + 1] !== 0xda) { const n = 2 + (b[i + 2] << 8 | b[i + 3]); if (![0xe1, 0xed, 0xfe].includes(b[i + 1])) keep.push(b.slice(i, i + n)); i += n; } keep.push(b.slice(i)); const o = new Uint8Array(keep.reduce((t, k) => t + k.length, 0)); let p = 0; for (const k of keep) { o.set(k, p); p += k.length; } return o; };
const url = (b: Blob) => new Promise<string>(ok => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b); });

export class Clips {
  list: Clip[] = []; /** Seconds recorded so far, or -1. */ t = -1; private rec?: MediaRecorder; private cv?: HTMLCanvasElement; private next = 0; private tags = new Set<string>(); private cover?: HTMLCanvasElement; private el?: HTMLElement; private audio?: MediaStreamAudioDestinationNode; private urls = new Map<string, string>();
  constructor() { void tx('readonly', s => s.getAll() as IDBRequest<Clip[]>).then(l => { this.list = l.sort((a, b) => b.t - a.t); }).catch(() => { /* storage blocked: clips last until the page closes */ }); }
  get on() { return this.t >= 0; }
  private static type() { return ['video/webm;codecs=vp8,opus', 'video/webm'].find(t => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)); }
  toggle() { if (this.on) this.stop(); else this.start(); }
  private start() {
    const type = Clips.type(); if (!type) { G.ui.toast('This browser cannot record video. Try Chrome, Edge or Firefox.', 'warn'); return; }
    const c = this.cv ??= Object.assign(document.createElement('canvas'), { width: W, height: H }), v = c.captureStream(FPS), a = G.snd.ctx; this.tags.clear(); this.cover = undefined; this.next = 0;
    // game sounds only: other people's voices never end up in a clip
    if (a) { if (!this.audio) { this.audio = a.createMediaStreamDestination(); G.snd.tap(this.audio); } v.addTrack(this.audio.stream.getAudioTracks()[0].clone()); }
    const r = this.rec = new MediaRecorder(v, { mimeType: type, videoBitsPerSecond: 850_000, audioBitsPerSecond: 64_000 }), parts: Blob[] = []; r.ondataavailable = e => parts.push(e.data); r.onstop = () => { v.getTracks().forEach(t => t.stop()); void this.keep(new Blob(parts, { type: 'video/webm' })); }; r.start(1000); this.t = 0;
    const e = this.el = document.createElement('div'); e.className = 'rec'; e.append(document.createElement('i'), document.createElement('b'), document.createElement('span')); G.ui.root.append(e); G.snd.ui('click');
  }
  private sec = 0;
  stop() { if (!this.on) return; this.sec = Math.max(1, Math.round(this.t)); this.t = -1; this.el?.remove(); this.rec?.stop(); G.snd.ui('shutter'); }
  /** Runs right after the world is drawn, while its pixels can still be read. */
  frame(dt: number) {
    if (!this.on) return; this.t += dt; const e = this.el!, s = Math.ceil(LONG - this.t); e.children[1].textContent = `0:${String(Math.max(0, s)).padStart(2, '0')}`; (e.children[2] as HTMLElement).style.transform = `scaleX(${Math.min(1, this.t / LONG)})`; if (this.t < this.next) return; this.next += 1 / FPS; if (this.next < this.t - .2) this.next = this.t;
    const g = G.r.domElement, k = Math.min(g.width / W, g.height / H), w = W * k, h = H * k; this.cv!.getContext('2d')!.drawImage(g, (g.width - w) / 2, (g.height - h) / 2, w, h, 0, 0, W, H);
    if (!this.cover && this.t > .6) { const c = this.cover = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d')!.drawImage(this.cv!, 0, 0); for (const n of G.game.inFrame()) this.tags.add(n); } if (this.t >= LONG) this.stop();
  }
  private async keep(blob: Blob) {
    const c: Clip = { id: crypto.randomUUID(), blob, cover: await url(await jpeg(this.cover ?? this.cv!, 320, 180, 13 * 1024)), sec: this.sec, t: G.s.day * 24 + G.s.hour, tags: [...this.tags].slice(0, 6) }; this.list.unshift(c); for (const o of this.list.splice(KEEP)) void this.wipe(o.id);
    try { await tx('readwrite', s => s.put(c)); } catch { /* kept until the page closes */ } G.ui.toast(`${c.sec} s clip saved. Post it from InstaClout.`, 'note', 'Clip'); G.ui.redial('insta');
  }
  private wipe(id: string) { const u = this.urls.get(id); if (u) { URL.revokeObjectURL(u); this.urls.delete(id); } return tx('readwrite', s => s.delete(id)).catch(() => { }); }
  remove(id: string) { this.list = this.list.filter(c => c.id !== id); void this.wipe(id); }
  /** An address a video element can play. */
  src(id: string, b: Blob) { let u = this.urls.get(id); if (!u) this.urls.set(id, u = URL.createObjectURL(b)); return u; }
}

export interface Row extends Omit<PostRow, 'cover'> { cover: string; /** Address of the whole file once fetched. */ src?: string }
/** What everyone on this campus has posted, newest first. */
export class Shared {
  rows: Row[] = []; /** Posts nobody has looked at yet. */ fresh = 0; /** How far the current upload is, 0 to 1, or -1. */ up = -1; private urls: string[] = [];
  private gone = new Set<string>();
  private row(p: PostRow): Row { return { ...p, cover: p.cover ? this.url(p.cover, 'image/jpeg') : '' }; }
  private url(b: ArrayBuffer, type: string) { const u = URL.createObjectURL(new Blob([b], { type })); this.urls.push(u); return u; }
  /** A new campus, or none. */
  reset(l: PostRow[] = []) { for (const u of this.urls) URL.revokeObjectURL(u); this.urls = []; this.rows = l.map(p => this.row(p)); this.fresh = this.rows.length; this.up = -1; G.ui?.redial('insta'); }
  get seen() { return this.rows.filter(p => !this.gone.has(p.id) && !G.others?.blocked.has(p.pid)); }
  /** Reports a post and hides it here at once. Two reports take it down for everyone. */
  report(p: Row) { this.gone.add(p.id); void G.net.post('postr', { id: p.id }); G.ui.toast('Reported. You will not see it again.', 'note', 'InstaClout'); G.ui.redial('insta'); }
  add(p: PostRow) { if (this.rows.some(q => q.id === p.id)) return; this.rows.unshift(this.row(p)); this.rows.length = Math.min(12, this.rows.length); if (p.pid !== G.net.pid && !G.others?.blocked.has(p.pid)) { this.fresh++; G.ui?.toast(`${p.who} posted a ${p.kind}`, 'note', 'InstaClout'); } G.ui?.redial('insta'); }
  like(d: { id: string; n: number; pid: string; on: boolean }) { const p = this.rows.find(q => q.id === d.id); if (!p) return; p.likes = d.n; if (d.pid === G.net.pid) p.liked = d.on; else if (d.on && p.pid === G.net.pid) { G.s.followers += 2; G.ui?.toast(`${G.net.members.get(d.pid)?.name ?? 'Someone'} likes your ${p.kind}`, 'note', 'InstaClout'); } G.ui?.redial('insta'); }
  drop(id: string) { this.rows = this.rows.filter(p => p.id !== id); G.ui?.redial('insta'); }
  private loads = new Map<string, Promise<string>>();
  /** Fetches the picture or video once. Empty when it is gone. */
  load(p: Row): Promise<string> { if (p.src) return Promise.resolve(p.src); let q = this.loads.get(p.id); if (!q) { q = G.net.post<{ b: ArrayBuffer }>('postf', { id: p.id }).then(r => { this.loads.delete(p.id); return r.ok ? p.src = this.url(r.b, p.kind === 'clip' ? 'video/webm' : 'image/jpeg') : ''; }); this.loads.set(p.id, q); } return q; }
  /** Sends a photo or clip to everyone here. Answers with what went wrong, or nothing. */
  async send(kind: 'photo' | 'clip', file: Blob, text: string, cover = '', sec = 0): Promise<string> {
    if (this.up >= 0) return 'One upload at a time'; this.up = 0; const part = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
    try {
      const raw = await part(file), b = kind === 'photo' ? bare(raw) : raw, c = cover ? bare(await part(await (await fetch(cover)).blob())) : undefined, r = await G.net.post<{ id: string; err?: string }>('post', { kind, size: b.length, text, sec, ...(c ? { cover: c } : {}) }); if (!r.ok) return r.err === 'slow' ? 'Slow down. Try again in a moment' : 'The post was refused';
      for (let i = 0; i < b.length; i += PIECE) { const q = await G.net.post('postp', { id: r.id, b: b.slice(i, i + PIECE) }); if (!q.ok) return 'The upload broke off'; this.up = Math.min(1, (i + PIECE) / b.length); G.ui.redial('upload'); } return '';
    } catch { return 'The upload broke off'; } finally { this.up = -1; }
  }
}
