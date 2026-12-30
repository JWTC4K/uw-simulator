/** The player's profile lives in IndexedDB, settings in localStorage. */
import { PHONE, TOUCH, crashed, lite } from './device';
import type { Look } from '../npc/chars';
import type { Action } from './input';
import { START_MONEY } from '../game/econ.data';
export interface Post { who: string; text: string; img?: string; likes: number; t: number; mine?: boolean; /** A short video: 8 by 4 square frames on one sheet. */ clip?: string; /** Name of a clip in the player's reel (game/clips.ts), or of the shared post it went out as. */ reel?: string; net?: string }
export interface Pet { id: 'dog' | 'cat' | 'goose' | 'crow' | 'corgi'; name: string; tricks: number }
export interface SaveState {
  v: number; slot: string; name: string; look: Look; day: number; hour: number; weather: string; x: number; y: number; z: number; yaw: number;
  posts: Post[]; followers: number; photos: { img: string; t: number; tags: string[] }[]; met: string[]; found: string[]; stats: Record<string, number>; howl: { track: number; on: boolean }; waypoint: null | { x: number; z: number; n: string }; /** A chess game left standing on the Quad. */ chess?: { id: string; white: boolean; moves: number[] }; /** Dollars, XP points, things done at least once (kind:id, for first-time pay) and the last 40 wallet lines. See game/econ.ts. */ money: number; xp: number; firsts: string[]; /** Shop item ids bought (econ.data.ts SHOP). */ owned: string[]; /** Time trial bests by course and vehicle: time, ghost (x, z, yaw every 0.1 s), top five times. */ /** Things carried for the U District neighbors. */ bag: string[]; /** The pet from Pets ’R’ Ours, and how many tricks it knows. */ pet?: Pet | null; /** Every pet owned; pet is the one that is out. */ kennel: Pet[]; /** Shop items in use, one per slot (game/gear.ts). */ worn: string[]; /** Paint chosen for owned cars, by shop id. */ carPaint: Record<string, number>; trials: Record<string, { t: number; g: number[]; top?: number[] }>; wallet: { d: number; why: string; t: number }[]; onboard: number; playtime: number; savedAt: number;
}
export interface Settings { quality: 'low' | 'medium' | 'high'; view: number; scale: number; auto: boolean; shadows: boolean; fov: number; sens: number; invert: boolean; master: number; music: number; sfx: number; amb: number; keys: Partial<Record<Action, string>>; crowd: number; traffic: number; timeScale: number; subtitles: boolean; shake: boolean; textScale: number; units: 'mph' | 'kmh'; /** Skateboard stance: regular rides left foot forward. */ stance: 'regular' | 'goofy'; /** open: always sending, push: only while the key is held. */ mic: 'open' | 'push'; voice: number; tags: boolean; chat: boolean }
export const DEFAULT_SETTINGS: Settings = { quality: 'medium', view: 900, scale: 1, auto: true, shadows: true, fov: 62, sens: 1, invert: false, master: .8, music: .5, sfx: .8, amb: .7, keys: {}, crowd: 1, traffic: 1, timeScale: 1, subtitles: true, shake: true, textScale: 1, units: 'mph', stance: 'regular', mic: 'push', voice: 1, tags: true, chat: true };
/** A campus a phone can hold. The second and third are for phones that ran out of memory before. */
const LITE: Partial<Settings>[] = [{ view: 380, crowd: .6, traffic: .6 }, { view: 300, crowd: .4, traffic: .4, scale: .9 }, { view: 240, crowd: .2, traffic: .25, scale: .8 }];
const start = (): Settings => ({ ...DEFAULT_SETTINGS, ...(TOUCH ? { quality: 'low' as const, shadows: false, ...LITE[lite], ...(PHONE ? { textScale: 1.2 } : {}) } : {}) });
/** Touch play keeps its own settings, so one visit with a finger never leaves a computer on phone graphics. */
const KEPT = TOUCH ? 'uwsim.settings.touch' : 'uwsim.settings';
export function loadSettings(): Settings { try { const s = { ...start(), ...JSON.parse(localStorage.getItem(KEPT) ?? '{}') }; delete s.keys.inv; if (crashed) Object.assign(s, { quality: 'low', shadows: false, ...LITE[lite] }); return s; } catch { return start(); } }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEPT, JSON.stringify(s)); } catch { /* storage blocked: settings last for this visit */ } }
export const VERSION = 4;
export function newState(name: string, look: Look): SaveState {
  return { v: VERSION, slot: 'me', name, look, day: 0, hour: 9.5, weather: 'clear', x: -300, y: 50, z: 222, yaw: Math.PI / 2, posts: [], followers: 12, photos: [], met: [], found: [], stats: {}, howl: { track: 0, on: false }, waypoint: null, money: START_MONEY, xp: 0, firsts: [], owned: [], worn: [], kennel: [], carPaint: {}, bag: [], trials: {}, wallet: [], onboard: 0, playtime: 0, savedAt: 0 };
}
/** Brings older or damaged saves up to the current shape, dropping fields that are gone. Returns null when the data is not a save at all. */
export function migrate(o: unknown): SaveState | null {
  const s = o as Partial<SaveState>; if (!s || typeof s !== 'object' || typeof s.name !== 'string' || !s.look || typeof s.look.shape !== 'string') return null;
  const b = newState(s.name.slice(0, 16), s.look) as unknown as Record<string, unknown>, q = s as Record<string, unknown>; for (const k of [...Object.keys(b), 'chess', 'pet']) if (q[k] !== undefined && q[k] !== null && (b[k] === undefined || b[k] === null || typeof q[k] === typeof b[k])) b[k] = q[k];
  const r = b as unknown as SaveState; for (const k of ['day', 'hour', 'x', 'y', 'z', 'yaw', 'followers', 'playtime', 'money', 'xp'] as const) if (!Number.isFinite(r[k])) r[k] = newState(r.name, r.look)[k]; r.name = s.name.slice(0, 16); r.hour = ((r.hour % 24) + 24) % 24; r.slot = 'me'; r.v = VERSION; return r;
}
const DB = 'uwsim', ST = 'saves';
function db(): Promise<IDBDatabase> { return new Promise((ok, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }
async function tx<T>(m: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction(ST, m), q = f(t.objectStore(ST)); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { d.close(); } }
export async function writeSave(s: SaveState) { s.savedAt = Date.now(); await tx('readwrite', o => o.put(JSON.parse(JSON.stringify(s)), s.slot)); }
/** The player's profile. Someone coming from the older story version keeps their newest character. */
export async function readSave(): Promise<SaveState | null> { try { const k = await tx('readonly', o => o.getAllKeys()), L: SaveState[] = []; for (const q of k) { const s = migrate(await tx('readonly', o => o.get(q))); if (s) { if (q === 'me') return s; L.push(s); } } return L.sort((a, b) => b.savedAt - a.savedAt)[0] ?? null; } catch { return null; } }
