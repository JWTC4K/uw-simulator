// Serves the built game and runs multiplayer. Start with: npm start
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import fs from 'node:fs';
import { Server } from 'socket.io';
import { config } from './config.js';
import { Lobby } from './lobby.js';
import { registerSockets } from './sockets.js';
import { Bucket } from './validate.js';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist'), started = Date.now();
export function createServer(over = {}) {
  const cfg = { ...config, ...over }, app = express(); app.disable('x-powered-by'); app.set('trust proxy', cfg.trustProxy);
  // Security headers on every answer. The game needs WebAssembly (physics), inline style attributes, and data: and blob: pictures and sounds (clips, voice).
  const csp = ["default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "media-src 'self' data: blob:", "font-src 'self' data:", `connect-src 'self' data: blob: ${cfg.corsOrigins.join(' ')}`.trim(), "worker-src 'self' blob:", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
  app.use((q, r, next) => { r.setHeader('Content-Security-Policy', csp); r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('X-Frame-Options', 'DENY'); r.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); r.setHeader('Permissions-Policy', 'microphone=(self), camera=(), geolocation=(), payment=(), usb=()'); r.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); r.setHeader('Cross-Origin-Resource-Policy', 'same-origin'); if (q.secure) r.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains'); next(); });
  // Requests per address. A first visit loads a few thousand small map files, so the limit is high; it only stops floods.
  const hits = new Map(), sweep = setInterval(() => { for (const [k, b] of hits) if (b.idle) hits.delete(k); }, 5 * 60000); sweep.unref();
  app.use((q, r, next) => { let b = hits.get(q.ip); if (!b) hits.set(q.ip, b = new Bucket(cfg.httpRate, cfg.httpBurst)); if (b.take()) return next(); r.setHeader('Retry-After', '5'); r.status(429).json({ error: 'Too many requests' }); });
  const server = http.createServer(app), io = new Server(server, { maxHttpBufferSize: 32 * 1024, pingInterval: 10000, pingTimeout: 8000, cors: cfg.corsOrigins.length ? { origin: cfg.corsOrigins } : undefined }), lobby = new Lobby(io, cfg); registerSockets(io, lobby, cfg);
  app.get('/health', (_q, r) => { r.setHeader('Cache-Control', 'no-store'); r.json({ status: 'ok', uptime: Math.round((Date.now() - started) / 1000), ...lobby.stats(), load: lobby.loadStats() }); });
  // Vite puts a hash in the names of scripts and styles, so those can be kept forever. Models and map data keep their names.
  // The build leaves a .br and a .gz next to large files. Sending those costs a small host nothing; Brotli is smaller, gzip is the fallback.
  const TYPE = { js: 'text/javascript', css: 'text/css', json: 'application/json', bin: 'application/octet-stream', wasm: 'application/wasm', html: 'text/html', glb: 'model/gltf-binary' }, packed = { gz: new Set(), br: new Set() }; const walk = d => { for (const f of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) if (f.isDirectory()) walk(path.join(d, f.name)); else { const e = f.name.match(/\.(gz|br)$/)?.[1]; if (e) packed[e].add('/' + path.relative(dist, path.join(d, f.name)).split(path.sep).join('/').slice(0, -e.length - 1)); } }; walk(dist);
  app.use((q, r, next) => {
    const url = q.path; if (url === '/' || /^\/([A-Za-z]{4}|[A-Za-z]{6})$/.test(url)) return next();
    const br = packed.br.has(url), gzip = packed.gz.has(url); if (!br && !gzip) return next();
    r.vary('Accept-Encoding');
    const enc = br && q.acceptsEncodings('br') ? 'br' : gzip && q.acceptsEncodings('gzip') ? 'gzip' : null;
    if (enc) {
      r.setHeader('Content-Type', TYPE[url.split('.').pop()] + (/\.(js|css|html)$/.test(url) ? '; charset=utf-8' : ''));
      r.setHeader('Content-Encoding', enc);
      q.url = q.url.replace(url, url + (enc === 'br' ? '.br' : '.gz'));
    }
    next();
  });
  app.use(express.static(dist, { index: false, setHeaders: (r, p) => r.setHeader('Cache-Control', /[\\/]assets[\\/][^\\/]+-[\w-]{8}\.(js|css|wasm|woff2)(\.gz|\.br)?$/.test(p) ? 'public, max-age=31536000, immutable' : 'no-cache' /* kept, but checked for a newer version each time */) }));
  // The game, and links to a friend's campus such as /ABCD, or /ABCDEF for a private one.
  app.get(/^\/([A-Za-z]{4}|[A-Za-z]{6})?$/, (_q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.sendFile(path.join(dist, 'index.html')); });
  app.use((_q, r) => r.status(404).json({ error: 'Not found' })); app.use((e, _q, r, _n) => { console.error(e); r.status(500).json({ error: 'Server error' }); });
  return { app, server, io, lobby, cfg };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, io, lobby, cfg } = createServer(); server.listen(cfg.port, cfg.host, () => console.log(`UW Simulator on http://localhost:${cfg.port} · ${cfg.hardCap} players per campus, ${cfg.maxServers} campuses`));
  let off = false; const stop = () => { if (off) return; off = true; io.emit('bye', { why: 'restart' }); lobby.close(); setTimeout(() => { io.close(); server.close(() => process.exit(0)); }, 300); setTimeout(() => process.exit(0), 4000).unref(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop); process.on('unhandledRejection', e => console.error('unhandled rejection', e));
}
