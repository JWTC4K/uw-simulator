/** What the player has put on or fitted from the shop: clothes, scooter parts, trails. Owning a thing is not wearing it: worn (in the save) lists what is in use, one per slot.
 * Clothes, scooter paint, trails and the pet travel with the player's look (Look.wear), so everyone on the campus sees them. Tuning and horns change only your own ride. */
import { G } from '../core/ctx';
import { RESPRAY, SHOP } from './econ.data';
import { PAINT } from '../vehicles/models';

/** Bits of Look.wear. Bits 7 to 9 hold the pet as a number (PET_N). The server allows 0 to 1023. */
export const WEAR = { husky: 1, duck: 2, finger: 4, hoodie: 8, paint: 16, sparks: 32, rainbow: 64 };
export const PET_N = ['', 'dog', 'cat', 'goose', 'crow', 'corgi'] as const;
export type PetId = Exclude<typeof PET_N[number], ''>;
export const petOf = (wear = 0) => PET_N[wear >> 7 & 7] ?? '';
/** Clothes only: what campus security goes by. */
export const CLOTHES = WEAR.husky | WEAR.duck | WEAR.finger | WEAR.hoodie;
export const LEMON_PAINT = '#f5d90a', PURPLE_PAINT = '#5a2fb0';
/** One item per slot. Items that are not listed (speed, boost, drift grip) always work once bought. */
const SLOT: Record<string, { slot: string; bit?: number }> = {
  'horn-duck': { slot: 'horn' }, 'paint-purple': { slot: 'paint', bit: WEAR.paint }, 'trail-sparks': { slot: 'trail', bit: WEAR.sparks }, 'trail-rainbow': { slot: 'trail', bit: WEAR.rainbow },
  'hoodie-gold': { slot: 'body', bit: WEAR.hoodie }, 'suit-husky': { slot: 'body', bit: WEAR.husky }, 'hat-duck': { slot: 'head', bit: WEAR.duck }, 'foam-finger': { slot: 'hand', bit: WEAR.finger }, 'car-horn': { slot: 'carhorn' },
};
const OUTFIT = ['body', 'head', 'hand'];
export class Gear {
  owns(id: string) { return G.s.owned.includes(id); }
  /** Can be put on and taken off. */
  slotted(id: string) { return id in SLOT; }
  on(id: string) { return this.owns(id) && (!SLOT[id] || G.s.worn.includes(id)); }
  /** Puts an item on (taking off what was in its slot) or takes it off. */
  toggle(id: string, want = !this.on(id)) {
    const d = SLOT[id]; if (!d || !this.owns(id)) return; G.s.worn = G.s.worn.filter(w => SLOT[w] && SLOT[w].slot !== d.slot); if (want) G.s.worn.push(id);
    this.apply(OUTFIT.includes(d.slot)); if (d.slot === 'paint' && (G.veh.cur?.type === 'scooter' || G.veh.cur?.type === 'ebike')) G.veh.repaint(); void G.game.save();
  }
  /** Sprays an owned car a colour (index into PAINT). It shows at once if you are in it, otherwise when you call it. */
  spray(id: string, n: number) { const it = SHOP.find(i => i.id === id); if (!it?.car || !this.owns(id) || (G.s.carPaint[id] ?? it.car[1]) === n || !G.econ.spend(RESPRAY, `New paint: ${it.n}`)) return false; G.s.carPaint[id] = n; if (G.veh.owned === id) G.veh.repaint(PAINT[n]); else if (G.veh.unpark(id) && !G.veh.cur) G.errands.callCar(id); G.ui.toast('Fresh paint. Do not lean on it.', 'note'); void G.game.save(); return true; }
  /** A bought item is put to use at once. */
  bought(id: string) { if (SLOT[id]) this.toggle(id, true); }
  private bits() { let b = 0; for (const w of G.s.worn) if (this.owns(w)) b |= SLOT[w]?.bit ?? 0; const p = G.s.pet ? PET_N.indexOf(G.s.pet.id) : 0; return b | Math.max(0, p) << 7; }
  /** Writes what is worn into the player's look, and shows it here and to everyone else. dress: clothes changed. */
  apply(dress = true) { const w = this.bits(), L = { ...G.s.look }; if (w) L.wear = w; else delete L.wear; if ((G.s.look.wear ?? 0) === w && !dress) return; G.s.look = L; if (dress) void G.player.person.dress({ ...L }); else G.player.person.look = { ...L }; G.net.look(L); }
  get paint() { return this.on('paint-purple') ? PURPLE_PAINT : LEMON_PAINT; }
  /** Races against other people use stock scooters, so nobody can buy a win. */
  private get stock() { return !!G.race.mine && G.net.on; }
  /** Scooter tuning. top: share of the normal top speed. boost: drift boost strength and how fast it may go. grip: how tight a drift can be held. */
  get tune() { if (this.stock) return { top: 1, boost: 1, cap: 17, grip: 1 }; const top = this.owns('speed-2') ? 1.16 : this.owns('speed-1') ? 1.08 : 1, b = this.owns('boost-1'); return { top, boost: b ? 1.6 : 1, cap: 17 * top + (b ? 2 : 0), grip: this.owns('drift-1') ? 1.3 : 1 }; }
  /** Tuning of a car: only cars the player owns. */
  car() { const own = !!G.veh.owned && SHOP.some(i => i.id === G.veh.owned); return { top: own && this.owns('car-engine') ? 1.2 : 1, grip: own && this.owns('car-tires') ? 1.35 : 1, hydro: own && this.owns('car-hydro'), horn: own && this.on('car-horn') }; }
}
