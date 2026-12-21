// Co-op kitchens: one to four cooks carry, chop, cook, assemble and serve. The server runs every kitchen on a campus; the game runs its own when you are alone.
// A kitchen is a grid of one metre tiles. Cooks walk by themselves and report where they are; everything they touch is decided here.
/** Tiles: . floor, - counter, B board, G grill, O oven, P serving window, W wrappers or boxes, X bin, E fire extinguisher. Small letters are crates. North, with the window, is the first row. */
export const PLACES = {
  burger: {
    map: ['-EWPPP-GGG-', 'u.........X', 'u..B-W-B..-', 'm..B---B..-', 'm.........c', '-.........c', '--ll-oo-tt-'], crates: { u: 'bun', m: 'patty', c: 'cheese', l: 'lettuce', t: 'tomato', o: 'onion' },
    menu: [['The Rick', ['bun', 'patty', 'cheese']], ['Garden Dawg', ['bun', 'patty', 'lettuce', 'tomato']], ['Breath Weapon', ['bun', 'patty', 'cheese', 'onion']], ['Dean’s List', ['bun', 'patty', 'cheese', 'lettuce', 'tomato']], ['No Cow', ['bun', 'cheese', 'lettuce', 'tomato']]],
  },
  pizza: {
    map: ['-EW-PPP-OOO-', 'd..........X', 'd....B.....-', 's..........-', 's....B.....p', '-....B.....p', '--zz---hh-W-'], crates: { d: 'dough', s: 'sauce', z: 'mozzarella', p: 'pepperoni', h: 'mushroom' },
    menu: [['Plain Jane', ['dough', 'sauce', 'mozzarella']], ['Pepperoni Please', ['dough', 'sauce', 'mozzarella', 'pepperoni']], ['Fun Guy', ['dough', 'sauce', 'mozzarella', 'mushroom']], ['Everything Husky', ['dough', 'sauce', 'mozzarella', 'pepperoni', 'mushroom']]],
  },
};
export const MAX_CREW = 4, ROUND_MS = 180000, COUNT_MS = 3200, REACH = 2, SPEED = 4.1;
/** Seconds of work on a board. What is not listed is ready as it comes, except the patty, which goes on the grill. */
export const CUT = { lettuce: 1.6, tomato: 1.6, onion: 1.8, dough: 2, mushroom: 1.6 };
/** Milliseconds: done, burnt after that, and on fire after that. */
export const HEAT = { G: [7000, 9000, 6000], O: [9000, 11000, 6000] };
const OUT = 1.1, SPREAD = 8000, OPEN = 5, idle = () => ({ it: null, at: 0, p: 0, by: [], fire: 0 });
export const tiles = place => PLACES[place].map.join('').split('');
export const width = place => PLACES[place].map[0].length;
export const ready = it => !!it && it.s === 1 && !it.in && it.k !== 'ext';
const fresh = k => ({ k, s: CUT[k] || k === 'patty' ? 0 : 1 }), has = (a, b) => a.length === b.length && a.every(x => b.includes(x));
/** How far along a board or an extinguishing is at a moment, 0 to 1. */
export const along = (c, now) => { const d = c.fire ? OUT : CUT[c.it?.k] ?? 1; return Math.min(1, c.p + (c.by.length ? (now - c.at) / 1000 / d * (1 + .7 * (c.by.length - 1)) : 0)); };
/** The score worth a tip, by crew size. */
export const goal = (place, n) => place === 'pizza' ? 18 + 10 * (n - 1) : 24 + 16 * (n - 1);

export class Kitchens {
  constructor(rnd = Math.random) { this.rnd = rnd; this.rooms = []; this.n = 0; this.listed = false; }
  of(id) { return this.rooms.find(r => r.crew.includes(id)); }
  /** Into the kitchen of a place that still has room, also in the middle of a shift, or into a new one. */
  join(id, place) {
    if (this.of(id) || typeof place !== 'string' || !Object.hasOwn(PLACES, place)) return false; let r = this.rooms.find(q => q.place === place && q.ph !== 'over' && q.crew.length < MAX_CREW);
    if (!r) this.rooms.push(r = { n: ++this.n, place, crew: [], ph: 'open', startAt: 0, endAt: 0, score: 0, served: 0, lost: 0, cells: [], hands: {}, orders: [], next: 0, oid: 0, ev: [], dirty: true, pos: {}, spread: 0, best: 1 });
    r.crew.push(id); r.hands[id] = null; r.best = Math.max(r.best, r.crew.length); r.pos[id] = this.spot(r, r.crew.length - 1); r.dirty = this.listed = true; return true;
  }
  /** Where the nth cook starts: spread over the row in front of the window. */
  spot(r, i) { const w = width(r.place); return [w / 2 - 1.5 + i, 1.5]; }
  leave(id) { const r = this.of(id); if (!r) return false; this.still(r, id); r.crew = r.crew.filter(q => q !== id); delete r.hands[id]; delete r.pos[id]; r.dirty = this.listed = true; if (!r.crew.length) this.rooms = this.rooms.filter(q => q !== r); return true; }
  go(id, now) {
    const r = this.of(id); if (!r || (r.ph !== 'open' && r.ph !== 'over')) return false; const E = tiles(r.place).indexOf('E');
    Object.assign(r, { ph: 'count', startAt: now + COUNT_MS, endAt: now + COUNT_MS + ROUND_MS, score: 0, served: 0, lost: 0, cells: tiles(r.place).map(idle), orders: [], next: 0, spread: 0, best: r.crew.length, dirty: true }); r.cells[E].it = { k: 'ext', s: 1 }; r.crew.forEach((c, i) => { r.hands[c] = null; r.pos[c] = this.spot(r, i); }); this.listed = true; return true;
  }
  move(id, x, z) { const r = this.of(id); if (!r || !Number.isFinite(x) || !Number.isFinite(z)) return false; r.pos[id] = [x, z]; return r; }
  near(r, id, i) { const w = width(r.place), p = r.pos[id]; return Number.isInteger(i) && i >= 0 && i < r.cells.length && Math.hypot(i % w + .5 - p[0], Math.floor(i / w) + .5 - p[1]) <= REACH; }
  say(r, e) { r.ev.push(e); if (r.ev.length > 24) r.ev.shift(); r.dirty = true; }
  /** Puts something down, takes it, or adds one thing to another. */
  use(id, i, now) {
    const r = this.of(id); if (!r || r.ph !== 'play' || !this.near(r, id, i)) return false; this.still(r, id, now); const t = tiles(r.place)[i], c = r.cells[i], h = r.hands[id], P = PLACES[r.place], no = why => { this.say(r, { k: 'no', by: id, i, why }); return false; }, did = (k, x = {}) => { this.say(r, { k, by: id, i, ...x }); return true; };
    if (t === '.') return false; if (c.fire) return no(h?.k === 'ext' ? 'Hold the work key to put it out' : 'Fire! Get the extinguisher');
    const crate = P.crates[t];
    if (!h) {
      if (crate) { r.hands[id] = fresh(crate); return did('take'); } if (t === 'W') { if (r.place === 'pizza') return no('Bring a baked pizza to box it'); r.hands[id] = { k: 'tray', s: 1, in: [] }; return did('take'); }
      if (!c.it) return false; r.hands[id] = c.it; Object.assign(c, idle()); return did('take');
    }
    if (t === 'X') { if (h.k === 'ext') return no('That is safety equipment'); r.hands[id] = h.k === 'tray' && h.in.length ? { k: 'tray', s: 1, in: [] } : null; return did('bin'); }
    if (t === 'P') return this.serve(r, id, i, h, now, no);
    if (h.k === 'ext') { if (c.it || crate || !'-BE'.includes(t)) return no('No room here'); c.it = h; r.hands[id] = null; return did('put'); }
    if (t === 'E' && c.it) return no('That is the extinguisher’s spot');
    if (crate) { if (h.in && this.add(h, fresh(crate))) return did('add'); if (h.k === crate && h.s === fresh(crate).s) { r.hands[id] = null; return did('put'); } return no('Put that on a counter'); }
    if (t === 'W') { if (h.k === 'pizza' && h.s === 1 && !h.box) { h.box = true; return did('box'); } if (h.k === 'tray' && !h.in.length) { r.hands[id] = null; return did('put'); } return no(h.k === 'pizza' ? h.s ? h.box ? 'It is boxed. Serve it!' : 'It is burnt. Bin it' : 'Bake it first' : 'Put that on a counter'); }
    if (c.it) {
      if (c.by.length) return no('Someone is working here'); if (h.in && this.add(h, c.it)) { Object.assign(c, idle()); return did('add'); } if (!HEAT[t] && this.add(c.it, h)) { r.hands[id] = null; return did('add'); }
      return no(h.in || c.it.in ? c.it.s === 2 || h.s === 2 ? 'Burnt. Bin it' : !c.it.s && !c.it.in || !h.s && !h.in ? 'That is still raw' : 'Those do not go together' : 'Something is already here');
    }
    if (t === 'G' && !(h.k === 'patty' && !h.s)) return no('Only raw patties go on the grill'); if (t === 'O' && !(h.k === 'pizza' && !h.s)) return no('Only unbaked pizzas go in the oven'); if (t === 'O' && h.in.length < 2) return no('Put something on it first');
    c.it = h; c.p = 0; c.at = now; r.hands[id] = null; return did('put');
  }
  /** Adds a finished ingredient to a wrapper or a pizza. */
  add(to, it) { if (!to.in || to.box || to.s === 2 || (to.k === 'pizza' && to.s) || !ready(it) || to.in.includes(it.k) || to.in.length > 5) return false; to.in.push(it.k); return true; }
  serve(r, id, i, h, now, no) {
    if (h.k !== 'tray' && !(h.k === 'pizza' && h.box)) return no(h.k === 'pizza' ? h.s === 1 ? 'Box it first' : h.s ? 'Burnt. Bin it' : 'It is raw!' : 'Customers want a whole meal'); if (!h.in.length) return no('That is just paper');
    const o = r.orders.filter(q => has(PLACES[r.place].menu[q.m][1], h.in)).sort((a, b) => a.end - b.end)[0]; if (!o) return no('Nobody ordered that');
    const left = (o.end - now) / (o.end - o.at), tip = left > .6 ? 3 : left > .35 ? 1 : 0, pts = h.in.length + (h.box ? 2 : 1) + tip; r.score += pts; r.served++; r.orders = r.orders.filter(q => q !== o); r.hands[id] = null; this.say(r, { k: 'serve', by: id, i, pts, tip, m: o.m }); return true;
  }
  /** Starts work on a board or a fire. It goes on until still(). */
  work(id, i, now) {
    const r = this.of(id); if (!r || r.ph !== 'play') return false; if (i < 0) return this.still(r, id, now); if (!this.near(r, id, i)) return false; const c = r.cells[i], h = r.hands[id];
    if (c.by.includes(id)) return false; if (c.fire ? h?.k !== 'ext' : h || tiles(r.place)[i] !== 'B' || !c.it || c.it.s || !CUT[c.it.k]) return false;
    this.still(r, id, now); c.p = along(c, now); c.at = now; c.by.push(id); r.dirty = true; return true;
  }
  still(r, id, now = Date.now()) { let ch = false; for (const c of r.cells) if (c.by.includes(id)) { c.p = along(c, now); c.at = now; c.by = c.by.filter(q => q !== id); r.dirty = ch = true; } return ch; }
  tick(now) { for (const r of this.rooms) this.run(r, now); return this.rooms.some(r => r.dirty) || this.listed; }
  run(r, now) {
    if (r.ph === 'count' && now >= r.startAt) { r.ph = 'play'; r.next = now; r.dirty = true; } if (r.ph !== 'play') return; const n = r.crew.length, T = tiles(r.place), w = width(r.place), P = PLACES[r.place];
    if (now >= r.endAt) { r.ph = 'over'; r.orders = []; for (const c of r.cells) c.by = []; r.dirty = this.listed = true; return; }
    if (now >= r.next && r.orders.length < OPEN) { const early = r.oid % 100 < 2 || now - r.startAt < 25000, m = Math.floor(this.rnd() * (early ? 2 : P.menu.length)); r.orders.push({ id: ++r.oid, m, at: now, end: now + (n > 1 ? 62000 : 78000) + (r.place === 'pizza' ? 14000 : 0) + P.menu[m][1].length * 2500 }); r.next = now + (r.orders.length < 2 ? 5000 : 17000 / (1 + .6 * (n - 1))); r.dirty = true; }
    for (const o of r.orders) if (now >= o.end) { r.orders = r.orders.filter(q => q !== o); r.lost++; r.score = Math.max(0, r.score - 2); this.say(r, { k: 'gone', m: o.m }); }
    r.cells.forEach((c, i) => {
      if (c.by.length && along(c, now) >= 1) { c.by = []; c.p = 0; if (c.fire) { c.fire = 0; this.say(r, { k: 'out', i }); } else { c.it = c.it.k === 'dough' ? { k: 'pizza', s: 0, in: ['dough'] } : { k: c.it.k, s: 1 }; this.say(r, { k: 'cut', i }); } }
      const h = HEAT[T[i]]; if (!h || !c.it || c.fire) return; const e = now - c.at; if (!c.it.s && e >= h[0]) { c.it.s = 1; this.say(r, { k: 'done', i }); } else if (c.it.s === 1 && e >= h[0] + h[1]) { c.it.s = 2; this.say(r, { k: 'burnt', i }); } else if (c.it.s === 2 && e >= h[0] + h[1] + h[2]) { c.fire = now; c.p = 0; c.by = []; r.spread = now + SPREAD; this.say(r, { k: 'fire', i }); }
    });
    if (r.spread && now >= r.spread) { r.spread = now + SPREAD; const on = r.cells.map((c, i) => c.fire ? i : -1).filter(i => i >= 0); if (!on.length) r.spread = 0; else { const near = on.flatMap(i => [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w]).filter(i => r.cells[i] && !r.cells[i].fire && '-BGO'.includes(T[i])); if (near.length && on.length < 6) { const i = near[Math.floor(this.rnd() * near.length)], c = r.cells[i]; c.fire = now; c.p = 0; c.by = []; if (c.it && c.it.k !== 'ext') c.it.s = 2; this.say(r, { k: 'fire', i }); } } }
  }
  /** What the cooks of a kitchen need to know. */
  view(r) { const { n, place, crew, ph, startAt, endAt, score, served, lost, cells, hands, orders, best } = r; return { n, place, crew, ph, startAt, endAt, score, served, lost, cells, hands, orders, best, ev: r.ev.splice(0) }; }
  /** What everyone else may see: who is working where. */
  list() { return this.rooms.map(r => ({ n: r.n, place: r.place, crew: r.crew, ph: r.ph })); }
}
