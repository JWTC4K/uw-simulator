/** Gets the two aircraft of the WSU mission ready for bake_models.mjs: straightens them, takes the rotors off (the game draws spinning ones) and repaints them purple and gold.
 *  usage: node tools/prep_fleet.mjs <cache dir>   Reads glb/fa18.glb and glb/uh60.glb, writes glb/jet.glb and glb/hawk.glb. */
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import sharp from 'sharp';
const D = process.argv[2], io = new NodeIO().registerExtensions(ALL_EXTENSIONS), P = [75, 46, 131], G = [232, 197, 71];
/** Lettering and badges to paint over, as fractions of the sheet times 600: [left, top, right, bottom]. */
const OVER = { fuse: [[180, 150, 212, 320], [248, 258, 284, 426], [154, 182, 174, 262], [224, 322, 244, 398], [430, 138, 474, 280], [493, 22, 532, 150], [551, 0, 584, 97], [344, 412, 374, 482], [380, 480, 397, 572], [478, 362, 492, 406]], wing: [[40, 8, 124, 282], [450, 8, 534, 288]], hawk: [[184, 348, 212, 492], [446, 348, 472, 492]] };
/** Fills the rectangles with one colour, leaving the empty black parts of the sheet alone, and then lays an SVG over it. */
async function cover(t, rects, col, svg = '') {
  const { data, info } = await sharp(t.getImage()).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, k = W / 600;
  for (const [a, b, c, d] of rects) for (let y = b * k | 0; y < d * k; y++) for (let x = a * k | 0; x < c * k; x++) { const i = (y * W + x) * 3; if (data[i] + data[i + 1] + data[i + 2] > 40) for (let j = 0; j < 3; j++) data[i + j] = col[j]; }
  let o = sharp(data, { raw: info }); if (svg) o = sharp(await o.png().toBuffer()).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 600 600">${svg}</svg>`) }]);
  t.setImage(await o.png().toBuffer()).setMimeType('image/png');
}
const word = (x, y, r) => `<text transform="translate(${x} ${y}) rotate(${r})" font-family="Impact" font-size="72" fill="#e8c547" text-anchor="middle" dominant-baseline="central" letter-spacing="2">HUSKIES</text>`;
/** Blue becomes husky purple and yellow becomes gold, with the light and dark of the original. all: everything that is not nearly black or white becomes purple. */
async function paint(t, all) {
  const { data, info } = await sharp(t.getImage()).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }), c = info.channels; if (c < 3) return;
  for (let i = 0; i < data.length; i += c) { const r = data[i], g = data[i + 1], b = data[i + 2], l = (r * .3 + g * .59 + b * .11) / 255, s = Math.max(r, g, b) - Math.min(r, g, b); let k = null, f = 1;
    if (all) { k = P; f = .35 + l * 1.75; } else if (s > 24 && b > r && b >= g) { k = P; f = .55 + l * 1.9; } else if (s > 50 && r > b && g > b) { k = G; f = .35 + l * .85; }
    if (k) for (let j = 0; j < 3; j++) data[i + j] = Math.min(255, k[j] * f); }
  t.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType('image/png');
}
{ const d = await io.read(`${D}/glb/fa18.glb`); for (const m of d.getRoot().listMaterials()) if (m.getBaseColorTexture()) await paint(m.getBaseColorTexture(), false); else { const f = m.getBaseColorFactor(); console.log('jet flat', m.getName(), f.map(x => +x.toFixed(2)).join()); } 
  const tex = n => d.getRoot().listMaterials().find(m => m.getName() === n).getBaseColorTexture(); await cover(tex('Material.008'), OVER.fuse, [69, 42, 122]); await cover(tex('Material.002'), OVER.wing, [61, 37, 104], word(82, 145, 90) + word(492, 148, -90)); await io.write(`${D}/glb/jet.glb`, d); }
{ const d = await io.read(`${D}/glb/uh60.glb`), r = d.getRoot(), done = new Set();
  for (const n of r.listNodes()) { const m = n.getMesh(); if (!m) continue; const N = n.getName(); if (/^Cylinder(08|57|58|59|18|19|20|21|22|23|24|25|13|52)-/.test(N) || /^VIFS/.test(N)) n.setMesh(null); }
  for (const m of r.listMaterials()) { const t = m.getBaseColorTexture(), f = m.getBaseColorFactor(); console.log('hawk', m.getName(), t ? t.getSize().join('x') : '-', f.map(x => +x.toFixed(2)).join(), m.getAlphaMode()); if (t && !done.has(t) && /^(fuzelag|kabina01|Ellipse04|Line16)-FACES$/.test(m.getName())) { done.add(t); await paint(t, true); if (m.getName() === 'fuzelag-FACES') await cover(t, OVER.hawk, [74, 44, 130], '<rect x="0" y="506" width="600" height="30" fill="#e8c547"/><rect x="0" y="541" width="600" height="6" fill="#e8c547"/>'); } }
  await io.write(`${D}/glb/hawk.glb`, d); }
