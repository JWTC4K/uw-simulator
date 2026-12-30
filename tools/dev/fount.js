// Pictures of Drumheller Fountain, for checking it against photographs. In a ?debug page: await (await import('/tools/dev/fount.js')).show(['north', 'rim'], { hour: 14 }) lays them over the page.
import { at } from './survey.js';
const X = -161, Z = 464.3;
/** Name: bearing from the fountain in degrees (0 north, clockwise), distance, height over the ground, then the same for the target, and field of view. */
export const VIEWS = {
  north: [-22, 62, 2, 158, 40, 6, 62], south: [158, 50, 2, -22, 40, 6, 65], east: [70, 44, 1.8, 250, 30, 5, 65], west: [250, 44, 1.8, 70, 30, 5, 65], high: [150, 75, 42, 0, 0, 0, 60], top: [158, 10, 110, 0, 0, 0, 62],
  rim: [200, 33.5, 1.6, 186, 29, .1, 60], close: [200, 32.6, 1.1, 197, 30.8, .1, 60], ramp: [184, 36, 1.6, 180, 30, .3, 55], mal: [226, 32, 1.5, 232, 24, -.1, 40], jets: [120, 24, 3, 300, 6, 5, 60], bed: [212, 35.5, 1.7, 203, 44, .4, 65], bed2: [330, 35, 1.7, 318, 44, .5, 65], red: [-24.5, 190, 5, 158, 40, 14, 40], duck: [262, 34, 1.7, 270, 30, .2, 60], bag: [250, 20, 16, 250, 60, 10, 75], ece: [95, 20, 16, 110, 60, 12, 75], ece2: [118, -12, 5, 118, 80, 12, 62], chem: [205, 20, 16, 205, 75, 12, 75], mg: [330, 15, 16, 330, 75, 8, 75], jo: [295, 15, 16, 295, 75, 8, 75], gug: [52, 45, 6, 60, 110, 8, 55], atg: [270, -10, 30, 268, 110, 20, 55], sieg: [25, 30, 20, 25, 130, 8, 55], jo2: [330, 85, 4, 300, 118, 12, 75], mg2: [350, 38, 3, 352, 80, 7, 65], chem2: [170, 45, 3, 195, 75, 12, 70],
  vista: [-24, 40, 2, 155, 400, 40, 50],
};
const at3 = (b, d, h) => { const a = b * Math.PI / 180, x = X + Math.sin(a) * d, z = Z - Math.cos(a) * d; return [x, G.world.T.at(x, z) + h, z]; };
export async function show(names, o = {}) {
  document.getElementById('__f')?.remove(); const v = document.createElement('div'), c = names.length > 1 ? 2 : 1; v.id = '__f'; v.style.cssText = `position:fixed;inset:0;display:grid;grid-template-columns:repeat(${c},1fr);gap:2px;background:#000;z-index:99999`; const n = [];
  for (const k of names) { const V = VIEWS[k], i = new Image(); i.src = URL.createObjectURL(await at(at3(...V.slice(0, 3)), at3(...V.slice(3, 6)), V[6], o)); i.style.cssText = 'width:100%'; await i.decode(); v.append(i); n.push([k, D.post.calls, D.post.tris].join(' ')); }
  document.body.append(v); return n;
}
