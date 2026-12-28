// Pictures and walks inside Odegaard Library, for checking it against photographs. Load in a ?debug page.
// await ode.enter() gets from the title screen into the game alone, also on a computer that has never played.
const z = ms => new Promise(r => setTimeout(r, ms));
export async function enter() {
  const on = t => [...document.querySelectorAll('button')].find(b => t.test(b.textContent.trim()) && b.offsetParent);
  for (let i = 0; i < 160 && !(window.G?.playing && G.input?.enabled); i++) { const n = [...document.querySelectorAll('input')].find(e => /name/i.test(e.placeholder) && e.offsetParent); if (n && !n.value) { n.value = 'Tester'; n.dispatchEvent(new Event('input', { bubbles: true })); } if (i % 6 === 2) (on(/^Done$/) ?? on(/^Play alone$/) ?? on(/^(Skip|Got it|Start|Continue)/))?.click(); await z(250); }
  if (G.rag?.slip) G.rag.slip.next = 1e9; if (G.thieves) G.thieves.next = 1e9; G.s.hour = 13; return !!G.playing;
}
/** Outside views: [name, eye, look, fov]. Runs in the background; poll window.OD. */
export function outside(list, o = {}) { window.OD = 0; (async () => { const S = await import('/tools/dev/survey.js'); for (const [n, e, l, f] of list) { await S.send(n + '.jpg', await S.at(e, l, f, { hour: 14, ...o })); window.OD++; } window.OD = -1; })().catch(e => window.OD = String(e.stack)); return 1; }
export const OUT = [['x_east', [-300, 52, 210], [-345, 58, 178], 62], ['x_front', [-310, 51.2, 182], [-331, 57, 176], 75], ['x_ne', [-290, 58, 125], [-340, 58, 165], 55], ['x_south', [-352, 51, 250], [-360, 55, 200], 62], ['x_sw', [-425, 50, 235], [-375, 55, 190], 60], ['x_nw', [-430, 52, 110], [-380, 56, 160], 60], ['x_top', [-300, 105, 240], [-358, 55, 172], 50]];
export async function until(f, ms = 28000) { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await z(200); } return 'still going'; }
export const CLOSE = [['y_photo', [-298, 50.6, 154], [-336, 56.5, 176], 72], ['y_porch', [-322, 50.9, 174], [-336, 51.6, 174], 70], ['y_infill', [-312, 50.9, 143], [-324, 55, 158], 70], ['y_west', [-408, 46.4, 196], [-388, 54, 180], 75]];
/** Views inside, in the building's own frame (see src/world/odegaard/plan.ts). */
export const VIEWS = {
  enter: [[45.5, 1.7, 41], [26, 4.5, 36], 78], hall: [[41, 1.7, 47], [24, 6, 33], 80], stair: [[43, 1.7, 45], [24, 4.5, 41], 70], atrium: [[22, 7.6, 29], [38, 7, 44], 80], atrium3: [[41, 12.2, 29.5], [22, 7, 46], 80], up: [[30, 1.6, 34], [32, 16, 38], 85], c136: [[30, 1.7, 15.5], [30, 1.4, 3], 80], c136b: [[37, 1.7, 13], [24, 1.6, 6], 80], pens: [[17, 1.7, 41], [9, 2.2, 34], 75], coffee: [[43, 1.7, 34], [51, 1.2, 34], 80], south: [[31, 1.7, 53], [31, 1.2, 64], 80], c141: [[46.6, 1.7, 20], [62, 1.4, 16], 80],
  second: [[43.5, 7.6, 52], [23, 7.4, 30], 80], clc: [[30.5, 7.6, 22], [30, 7, 5], 80], desk2: [[20, 7.6, 40], [15, 7.2, 34], 75], third: [[42.5, 12.2, 52], [26, 11.8, 48], 80], stacks: [[37.5, 12.2, 53.5], [28, 11.6, 60], 75], quiet: [[30, 12.2, 26], [36, 11.8, 14], 80], west3: [[17.5, 12.2, 30], [4, 11.8, 36], 80], porch: [[58, 1.7, 40.6], [45, 1.8, 40.6], 60, { out: true, doors: 1 }] };
export const views = async (names, o = {}, tag = '') => { const L = window.LB ??= await import('/tools/dev/lib.js'); L.use('ode'); return L.shots((names ?? Object.keys(VIEWS)).map(n => { const [a, b, f, p] = VIEWS[n]; return [tag + n, a, b, f, { ...p, ...o }]; })); };
/** Enters the game and waits for the rooms. Poll window.OK. */
export function boot() { window.OK = 0; (async () => { await enter(); G.player.teleport(-318, G.world.T.at(-318, 178) + .3, 178); for (let i = 0; i < 120 && !(G.ode.state > 1 && G.ode.throng); i++) { if (i % 4 === 0) await window.D?.step?.(.1); await z(250); } window.OK = 'state ' + G.ode.state; })().catch(e => window.OK = String(e.stack)); return 1; }
export function run(names, o, tag) { window.OV = 0; views(names, o, tag).then(r => window.OV = JSON.stringify(r), e => window.OV = String(e.stack)); return 1; }
/** Walks through the building, in its own frame. await in the background with walks(); poll window.WK. */
export const PATHS = {
  main: { from: [58, .1, 39.2], pts: [[54.5, 39.2], [50, 39.2], [45, 39.6], [40.5, 42.4], [36.2, 42.4], [30, 42.4], [22, 42.4], [18.8, 42.4], [18.6, 46], [27, 47.6], [29.4, 46.1], [32, 46.1], [36, 46.1], [40.6, 46.1], [41.4, 36], [40.6, 46.1], [36, 46.1], [28, 46.1]] },
  first: { from: [44, .1, 40], pts: [[41, 38], [41, 24], [41, 21], [44, 20.6], [46.7, 21.6], [50, 21.6]] },
  c136: { from: [40, .1, 20], pts: [[38.6, 16.4], [38.6, 13], [38.6, 10]] },
  out: { from: [44, .1, 42], pts: [[47.2, 42], [53, 42], [58, 42]] } };
export function walks(names, o = {}) { window.WK = 0; (async () => { const L = window.LB ??= await import('/tools/dev/lib.js'), r = {}; L.use('ode'); for (const n of names ?? Object.keys(PATHS)) r[n] = await L.walk(PATHS[n].pts, { from: PATHS[n].from, max: 8, ...o }); window.WK = JSON.stringify(r, null, 1); })().catch(e => window.WK = String(e.stack)); return 1; }
/** Milliseconds per frame, average and 95th percentile, from the busiest places. Poll window.SP. */
export function speed(n = 40) { window.SP = 0; (async () => { const PF = await import('/tools/dev/perf.js'), S = G.ode, P = G.player, o = {}; G.r.setAnimationLoop(null); G.s.hour = 14; for (const [k, at, d] of [['enter', [44.5, .1, 40.5], [-1, -.2]], ['second', [43, 6, 50], [-1, -.9]], ['third', [42, 10.6, 33], [-1, .6]], ['c136', [37, .1, 13], [-1, -.6]], ['outside', [66, .2, 41], [-1, 0]]]) { const w = S.world(...at), t = S.world(at[0] + d[0], 0, at[2] + d[1]); P.teleport(w.x, w.y, w.z); S.inside = at[0] < 53; P.cy = Math.atan2(-(t.x - w.x), -(t.z - w.z)); await D.step(1); o[k] = [await PF.ms(n), S.throng.shown, D.post.tris, D.post.calls]; } window.SP = JSON.stringify(o); })().catch(e => window.SP = String(e.stack)); return 1; }
