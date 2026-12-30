// Makes the icons and the share picture in public/icons from brand/ and docs/images. Run after changing either: node tools/brand.mjs
import fs from 'node:fs'; import sharp from 'sharp';
const OUT = 'public/icons', svg = fs.readFileSync(`${OUT}/favicon.svg`), pfp = 'brand/uw-sim-pfp.png', png = n => sharp(svg, { density: 72 * n / 64 * 2 }).resize(n, n).png().toBuffer();
// favicon.ico holds three PNG pictures
const sizes = [16, 32, 48], L = await Promise.all(sizes.map(png)), head = Buffer.alloc(6 + 16 * L.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(L.length, 4); let at = head.length;
L.forEach((b, i) => { const o = 6 + i * 16; head[o] = head[o + 1] = sizes[i]; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(at, o + 12); at += b.length; }); fs.writeFileSync('public/favicon.ico', Buffer.concat([head, ...L]));
fs.writeFileSync(`${OUT}/icon-96.png`, await png(96));
for (const n of [180, 192, 512]) await sharp(pfp).resize(n, n).png({ palette: true, quality: 92 }).toFile(`${OUT}/icon-${n}.png`);
await sharp({ create: { width: 512, height: 512, channels: 3, background: '#24154c' } }).composite([{ input: await sharp(pfp).resize(420, 420).toBuffer(), left: 46, top: 46 }]).png({ palette: true, quality: 92 }).toFile(`${OUT}/maskable-512.png`);
// 1200 x 630, the size every site and chat app shows whole
const W = 1200, H = 630, text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x2="1"><stop stop-color="#1b0f3a" stop-opacity=".96"/><stop offset=".48" stop-color="#1b0f3a" stop-opacity=".72"/><stop offset=".8" stop-color="#1b0f3a" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/><g font-family="Arial Black, Arial, sans-serif" fill="#fff"><text x="64" y="352" font-size="84" font-weight="900" letter-spacing="-3">UW Simulator</text><text x="68" y="412" font-size="33" font-weight="700" font-family="Arial, sans-serif" fill="#ffd361">The whole campus, multiplayer, in your browser</text><text x="68" y="560" font-size="26" font-family="Arial, sans-serif" fill="#d9ccf5">Free. No download. No account.</text></g></svg>`);
const logo = await sharp(pfp).resize(176, 176).composite([{ input: Buffer.from('<svg width="176" height="176"><rect width="176" height="176" rx="36"/></svg>'), blend: 'dest-in' }]).png().toBuffer();
await sharp('docs/images/quad.webp').resize(W, H, { fit: 'cover' }).composite([{ input: text }, { input: logo, left: 64, top: 72 }]).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/share.jpg`);
console.log(fs.readdirSync(OUT).map(f => `${f} ${fs.statSync(`${OUT}/${f}`).size}`).join('\n'));
