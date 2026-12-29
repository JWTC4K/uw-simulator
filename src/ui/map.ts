/** The minimap and the full map: campus, the whole city around it, and the land out to Rainier. */
import { photoUrl } from '../world/materials';
import { G, clamp } from '../core/ctx';
import { CAST } from '../game/data';
import { ZONE, inside } from '../world/bounds';

import type { UI } from './ui';
import { btn, h, miles } from './dom';

const pic = (n: string) => { const i = new Image(); i.src = 'data/' + n; return i; }, PX = .8;
let asked = false, img!: HTMLImageElement, city!: HTMLImageElement, land!: { i: HTMLImageElement; s: number }[];
/** Starts the map pictures downloading (about 3 MB). Called when play starts rather than at page load, so they stay out of the way of the title screen's own downloads. */
export function loadMap() { if (asked) return; asked = true; img = pic('map.jpg'); city = pic('map_city.jpg'); land = ([['d', 260000], ['b', 25600]] as const).map(([n, s]) => ({ i: pic(photoUrl(n).replace(/^data\//, '')), s })); }
const BOX = [-1700, -1500, 1500, 1700];
/** Sheets from coarse to fine. X and Z turn world meters into pixels, k is pixels per meter. */
function sheets(g: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, k: number) { loadMap(); const m = G.world.meta, o = m.outer, ok = (i: HTMLImageElement) => i.complete && i.naturalWidth > 0; if (k < 1.2) { for (const l of land) if (ok(l.i)) g.drawImage(l.i, X(-l.s / 2), Z(-l.s / 2), l.s * k, l.s * k); } if (ok(city)) g.drawImage(city, X(o.x0), Z(o.z0), o.w * o.cell * k, o.h * o.cell * k); if (k > .05 && ok(img)) g.drawImage(img, X(m.x0), Z(m.z0), img.width / PX * k, img.height / PX * k); }
const FAR_NAMES: [string, number, number][] = [['Mount Rainier', 42368, 89023], ['Downtown Seattle', -2300, 5400], ['Space Needle', -3246, 4193], ['Gas Works Park', -2310, 1075], ['Green Lake', -2700, -2700], ['Capitol Hill', -1200, 3600]];
type Pt = { x: number; z: number; n: string };
export interface Pick { title: string; verb: string; ok: (p: Pt | null) => void }
const NAMED = ['The Quad', 'Red Square', 'Drumheller Fountain', 'Rainier Vista', 'Parrington Lawn', 'Denny Yard'];
const arrow = (g: CanvasRenderingContext2D) => { g.fillStyle = '#fff'; g.strokeStyle = '#1b1133'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.stroke(); g.fill(); };

export function minimap(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!, W = c.width, H = c.height, P = G.player.p, cy = G.player.cy, sp = G.veh.cur ? Math.abs(G.veh.cur.speed) : 0, k = 1.9 - Math.min(.9, sp * .05); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2b1d4d'; g.fillRect(0, 0, W, H); g.translate(W / 2, H * .58); g.rotate(cy); // camera forward up
  sheets(g, x => (x - P.x) * k, z => (z - P.z) * k, k);
  if (G.race.s.phase !== 'idle' || G.trials.run) { const C = G.trials.run?.c.c ?? G.race.c; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#e8c547'; g.beginPath(); C.pts.forEach(([x, z], i) => i ? g.lineTo((x - P.x) * k, (z - P.z) * k) : g.moveTo((x - P.x) * k, (z - P.z) * k)); if (C.loop) g.closePath(); g.stroke(); }
  const r = G.game.route; if (r) { g.lineJoin = 'round'; for (const [w, o] of [[11, '#1b1133'], [6, '#e8c547']] as const) { g.lineWidth = w; g.strokeStyle = o; g.beginPath(); for (const [x, z] of r.p) g.lineTo((x - P.x) * k, (z - P.z) * k); g.stroke(); } }
  const sn = Math.sin(cy), cs = Math.cos(cy), dot = (x: number, z: number, o: string, q = 8) => { const a = (x - P.x) * k, b = (z - P.z) * k, X = clamp(a * cs - b * sn, -W / 2 + 16, W / 2 - 16), Y = clamp(a * sn + b * cs, -H * .58 + 16, H * .42 - 16); g.fillStyle = o; g.strokeStyle = '#1b1133'; g.lineWidth = 3; g.beginPath(); g.arc(X * cs + Y * sn, -X * sn + Y * cs, q, 0, 7); g.fill(); g.stroke(); };
  for (const a of G.crowd.actors) if (Math.hypot(a.x - P.x, a.z - P.z) < 110) dot(a.x, a.z, '#b79ae8', 6); for (const o of G.others.map.values()) if (o.s && Math.hypot(o.x - P.x, o.z - P.z) < 260) dot(o.x, o.z, o.talk > 0 ? '#fff' : '#e8c547', 9); const t = G.game.target; if (t) dot(t.x, t.z, '#e8c547', 11); for (const [x, z] of [...G.titan?.marks() ?? [], ...G.pals?.marks() ?? [], ...G.pizza?.marks() ?? [], ...G.barber?.marks() ?? []]) if (Math.hypot(x - P.x, z - P.z) < 110) dot(x, z, '#b79ae8', 7); for (const [x, z, n] of G.mission?.marks() ?? []) if (Math.hypot(x - P.x, z - P.z) < 260) dot(x, z, n === 'Water' ? '#7fc7e8' : '#e8c547', 8); G.royale?.mini(dot);
  g.rotate(-G.player.yaw + Math.PI); arrow(g);
}

export function openMap(ui: UI, pick?: Pick) {
  loadMap(); let sel: Pt | null = null, sure = false, live = 0; const el = ui.modal('map', () => { removeEventListener('resize', draw); clearInterval(live); pick?.ok(sure ? sel : null); }); el.className = 'map';
  const c = h('canvas'), sd = h('div', 'mside'), q = h('input', 'fld'), res = h('div', 'res'), inf = h('small'), fly = btn('', () => { sure = true; ui.close(); }), x = btn(pick ? 'Never mind' : 'Close map', () => ui.close(), 'btn alt'); q.placeholder = 'Find a building'; q.ariaLabel = q.placeholder; fly.style.display = 'none'; sd.append(h('h2', '', pick?.title ?? 'Map'), q, inf, res, fly, x); el.append(c, sd, h('div', 'credit', 'Map data © OpenStreetMap contributors (ODbL), City of Seattle, USGS'));
  const m = G.world.meta, s = G.s, g = c.getContext('2d')!, reg = G.world.reg.filter(r => r.named && inside(r.x, r.z, ZONE) > -10).sort((a, b) => b.area - a.area), least = () => Math.min((innerWidth - 340) / (BOX[2] - BOX[0]), innerHeight / (BOX[3] - BOX[1])) * .94; let cx = G.player.p.x, cz = G.player.p.z, k = 1.1;
  const keep = () => { const r = 170 / k; cx = clamp(cx, BOX[0] - r, BOX[2]); cz = clamp(cz, BOX[1], BOX[3]);  };
  const draw = () => {
    if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } const W = c.width, H = c.height; keep(); const X = (x: number) => W / 2 + (x - cx) * k, Z = (z: number) => H / 2 + (z - cz) * k; g.fillStyle = '#2b1d4d'; g.fillRect(0, 0, W, H); sheets(g, X, Z, k);
    if (G.race.s.phase !== 'idle' || G.trials.run) { const C = G.trials.run?.c.c ?? G.race.c; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#e8c547'; g.beginPath(); C.pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); g.stroke(); }
    G.royale?.drawMap(g, X, Z, k); const r = G.game.route; if (r) { g.lineJoin = 'round'; for (const [w, o] of [[8, '#1b1133'], [4, '#e8c547']] as const) { g.lineWidth = w; g.strokeStyle = o; g.beginPath(); for (const [x, z] of r.p) g.lineTo(X(x), Z(z)); g.stroke(); } }
    const boxes: number[][] = [], lab = (t: string, x: number, y: number, f: string, col = '#fff') => { g.font = f; const w = g.measureText(t).width / 2 + 3, b = [x - w, y - 11, x + w, y + 5]; if (b[2] < 0 || b[0] > W || b[3] < 0 || b[1] > H || boxes.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])) return; boxes.push(b); g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#1b1133'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }, dot = (x: number, z: number, o: string, q = 8) => { g.fillStyle = o; g.strokeStyle = '#1b1133'; g.lineWidth = 3; g.beginPath(); g.arc(X(x), Z(z), q, 0, 7); g.fill(); g.stroke(); }, F = '"Figtree Variable"';
    const t = G.game.target; if (t) { dot(t.x, t.z, '#e8c547', 10); lab(t.n, X(t.x), Z(t.z) - 16, '700 15px ' + F, '#e8c547'); } for (const o of G.others.map.values()) if (o.s) { dot(o.x, o.z, '#e8c547', 8); lab(o.name, X(o.x), Z(o.z) - 14, '750 14px ' + F, '#bfe9ff'); } for (const a of G.crowd.actors) if (CAST[a.id] && s.met.includes(a.id)) { dot(a.x, a.z, '#b79ae8', 6); lab(a.name.split(' ')[0], X(a.x), Z(a.z) - 12, '700 13px ' + F, '#e0d4ff'); }
    for (const [x, z] of G.titan?.marks() ?? []) { dot(x, z, '#b79ae8', 7); lab('Zoke Jogger', X(x), Z(z) - 13, '700 13px ' + F, '#e0d4ff'); }
    for (const [x, z, n] of G.mission?.marks() ?? []) { const w = n === 'Water'; dot(x, z, w ? '#7fc7e8' : '#e8c547', 7); lab(n, X(x), Z(z) - 13, '700 13px ' + F, w ? '#bfe9ff' : '#ffe9b0'); }
    for (const [x, z, n] of G.foot?.mapMarks() ?? []) { dot(x, z, '#e8c547', 7); lab(n, X(x), Z(z) + 20, '700 13px ' + F, '#ffe9b0'); }
    for (const [x, z, n] of G.barber?.marks() ?? []) { dot(x, z, '#e8c547', 7); lab(n, X(x), Z(z) + 20, '700 13px ' + F, '#ffe9b0'); }
    if (sel) { dot(sel.x, sel.z, '#e8c547', 11); lab(sel.n === 'your pin' ? 'Here' : sel.n, X(sel.x), Z(sel.z) - 18, '700 16px ' + F, '#e8c547'); } for (const p of m.places) if (NAMED.includes(p.n) && k > .35) lab(p.n, X(p.x), Z(p.z), '750 17px "Bricolage Grotesque Variable"', '#ffe9b0'); for (const [n, x, z] of FAR_NAMES) lab(n, X(x), Z(z), '750 17px "Bricolage Grotesque Variable"', '#ffe9b0'); if (k < .35) lab('UW', X(-100), Z(250), '750 17px "Bricolage Grotesque Variable"', '#ffe9b0'); const mn = 2600 / (k * k); for (const e of reg) if (e.area > mn) lab(e.name, X(e.x), Z(e.z), '600 13px ' + F);
    g.save(); g.translate(X(G.player.p.x), Z(G.player.p.z)); g.rotate(Math.PI - G.player.yaw); arrow(g); g.restore();
  };
  const tell = () => { if (pick) { inf.textContent = ''; return; } const r = G.game.route; inf.textContent = s.waypoint ? `Route to ${s.waypoint.n}${r ? `, ${miles(r.l)}, about ${Math.max(1, Math.round(r.l / 200))} min at a jog` : ''}.` : ''; };
  const go = (x: number, z: number, n: string) => {
    const wet = G.world.T.at(x, z) < m.lake + .2, bad = G.world.outside(x, z) ? 'Nothing there' : pick && wet ? 'Water' : ''; if (bad) { inf.textContent = bad; G.snd.ui('fail'); if (pick) { sel = null; fly.style.display = 'none'; } draw(); return; } if (n !== 'your pin') { cx = x; cz = z; } G.snd.ui('click');
    if (pick) { sel = { x, z, n }; inf.textContent = `${n === 'your pin' ? 'Your pin' : n}, ${miles(Math.hypot(x - G.player.p.x, z - G.player.p.z))}`; fly.style.display = ''; fly.textContent = n === 'your pin' ? `${pick.verb} there` : `${pick.verb} to ${n}`; draw(); fly.focus({ preventScroll: true }); } else { G.game.mark(x, z, n); tell(); draw(); list(); }
  };
  const row = (n: string, s: string, f: () => void) => { const b = h('button', '', n); if (s) b.append(h('small', '', s)); b.onclick = f; return b; }, list = () => {
    const t = q.value.trim().toLowerCase(), w = s.waypoint; if (!t) { res.replaceChildren(...w ? [pick ? row(w.n === 'your pin' ? 'Your pin' : w.n, 'where your route goes', () => go(w.x, w.z, w.n)) : row('Clear pin', '', () => { s.waypoint = null; G.game.reroute(); tell(); draw(); list(); })] : []); return; }
    const L: (Pt & { s: string })[] = []; for (const e of reg) if (e.name.toLowerCase().includes(t) || e.aliases.some(a => a.toLowerCase().includes(t)) || e.ref?.toLowerCase() === t) { const l = G.game.loc('b:' + e.name); L.push({ ...l, s: `${e.floors} floor${e.floors === 1 ? '' : 's'}${e.built ? ', built ' + e.built : ''}` }); } const n = Math.max(2, Math.floor((innerHeight - 330) / 56)), few = L.slice(0, Math.min(n, 8)).map(l => row(l.n, l.s, () => go(l.x, l.z, l.n))); if (L.length > few.length) few.push(Object.assign(h('button', '', `${L.length - few.length} more`), { disabled: true })); res.replaceChildren(...few.length ? few : [h('p', '', 'No results')]);
  }; q.oninput = list;
  let dr: number[] | null = null, mv = 0; const two = new Map<number, [number, number]>(); let gap = 0; const span = () => { const [a, b] = [...two.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  c.addEventListener('pointerdown', e => { two.set(e.pointerId, [e.clientX, e.clientY]); if (two.size === 2) { gap = span(); mv = 99; } }); for (const t of ['pointerup', 'pointercancel'] as const) c.addEventListener(t, e => { two.delete(e.pointerId); gap = 0; });
  /** Two fingers zoom around the point between them. */
  const pinch = (e: PointerEvent) => { if (!two.has(e.pointerId)) return false; two.set(e.pointerId, [e.clientX, e.clientY]); if (two.size !== 2) return false; const s = span(), [p, q] = [...two.values()], a = ((p[0] + q[0]) / 2 - innerWidth / 2) / k, b = ((p[1] + q[1]) / 2 - innerHeight / 2) / k, n = clamp(k * s / (gap || s), least(), 7); cx += a - a * k / n; cz += b - b * k / n; k = n; gap = s; dr = null; draw(); return true; };
  c.onpointerdown = e => { dr = [e.clientX, e.clientY, cx, cz]; mv = 0; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (pinch(e) || !dr) return; mv = Math.max(mv, Math.hypot(e.clientX - dr[0], e.clientY - dr[1])); cx = dr[2] - (e.clientX - dr[0]) / k; cz = dr[3] - (e.clientY - dr[1]) / k; draw(); };
  c.onpointerup = e => { if (dr && mv < 5) { const x = cx + (e.clientX - innerWidth / 2) / k, z = cz + (e.clientY - innerHeight / 2) / k, b = reg.find(r => Math.hypot(r.x - x, r.z - z) < Math.sqrt(r.area) * .5); go(x, z, b?.name ?? 'your pin'); } dr = null; };
  c.onwheel = e => { e.preventDefault(); const a = (e.clientX - innerWidth / 2) / k, b = (e.clientY - innerHeight / 2) / k, n = clamp(k * Math.exp(-e.deltaY * .0013), least(), 7); cx += a - a * k / n; cz += b - b * k / n; k = n; draw(); }; addEventListener('resize', draw); live = window.setInterval(() => { if (G.others.map.size) draw(); }, 250); for (const i of [img, city, ...land.map(l => l.i)]) if (!i.complete) i.addEventListener('load', draw, { once: true }); tell(); list(); draw(); void document.fonts.ready.then(draw); G.snd.ui('open');
}
