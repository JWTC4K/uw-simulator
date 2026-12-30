import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { packGrid, readGrid } from './server/grid.js';
// @ts-expect-error plain JavaScript, also run by node
import { files, homeHead, pages } from './tools/site.mjs';
const OUT = process.env.OUT_DIR ?? 'dist';
/** Packs the height grids (server/grid.js), then leaves a .br and a .gz next to every large text, map or model file, so the game server never has to compress while people play. */
const gz: Plugin = { name: 'gz', apply: 'build', async closeBundle() {
  // Aerial photographs: WebP is a third smaller than the JPEG sources. photo_a2 is a half size copy for medium and low quality.
  const sharp = (await import('sharp')).default; for (const f of fs.readdirSync(OUT + '/data').filter(f => /^(photo|wsu)_\w+\.jpg$/.test(f))) { const p = path.join(OUT + '/data', f), o = p.replace(/\.jpg$/, ''); await sharp(p).webp({ quality: 75, effort: 6 }).toFile(o + '.webp'); if (f === 'photo_a.jpg') await sharp(p).resize(2048, 2048).webp({ quality: 78, effort: 6 }).toFile(o + '2.webp'); fs.rmSync(p); }
  const m = JSON.parse(fs.readFileSync(OUT + '/data/world.json', 'utf8')); for (const [f, w] of [['terrain.bin', m.w], ['outer.bin', m.outer.w]] as const) { const p = path.join(OUT + '/data', f); fs.writeFileSync(p, packGrid(readGrid(fs.readFileSync(p)), w)); }
  const walk = (d: string) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(js|css|json|bin|wasm|html|glb)$/.test(f.name) && fs.statSync(p).size > 1400) { const a = fs.readFileSync(p), b = zlib.gzipSync(a, { level: 9 }); if (b.length < a.length * .92) { fs.writeFileSync(p + '.gz', b); fs.writeFileSync(p + '.br', zlib.brotliCompressSync(a, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: a.length } })); } } } }; walk(OUT); } };
/** Search tags for the game page, and the pages that can be read without playing (tools/site.mjs). */
const site: Plugin = {
  name: 'site', transformIndexHtml: { order: 'pre', handler: (html, c) => { const t = html.replace('<!--head-->', homeHead()); return c.server ? t.replaceAll('%SITE%', '') : t; } },
  generateBundle() { for (const [n, s] of pages()) this.emitFile({ type: 'asset', fileName: n + '.html', source: s }); for (const [n, f] of files()) this.emitFile({ type: 'asset', fileName: n, source: fs.readFileSync(f) }); },
  configureServer(s) { s.middlewares.use((q, r, next) => { const u = (q.url ?? '').split('?')[0].slice(1), p = pages().find((x: string[]) => x[0] === u), f = files().find((x: string[]) => x[0] === u); if (p) { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(p[1].replaceAll('%SITE%', '')); } else if (f) { r.setHeader('Content-Type', u.endsWith('woff2') ? 'font/woff2' : u.endsWith('jpg') ? 'image/jpeg' : 'image/webp'); r.end(fs.readFileSync(f[1])); } else next(); }); },
};
// npm run server starts multiplayer on port 3000. The dev server passes its traffic on.
export default defineConfig({ base: './', plugins: [site, gz], build: { outDir: OUT, target: 'es2022', chunkSizeWarningLimit: 4000 }, worker: { format: 'es' }, server: { port: 5199, strictPort: true, hmr: process.env.NO_HMR ? false : undefined, proxy: { '/socket.io': { target: `http://127.0.0.1:${process.env.GAME_PORT ?? 3000}`, ws: true } } } });
