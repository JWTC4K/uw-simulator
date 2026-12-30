// The pages people and search engines read, with the site's own address filled in, plus robots.txt and sitemap.xml.
import fs from 'node:fs';
import path from 'node:path';

export const PAGES = ['about', 'guide', 'updates'];
/** Set SITE_URL to the one address search engines should list. Without it, the address Render gives the service is used, then whatever the visitor typed. */
export function siteOf(cfg, q) { if (cfg.siteUrl) return cfg.siteUrl; const h = q.get('host') ?? ''; return /^[A-Za-z0-9.-]+(:\d+)?$/.test(h) ? `${q.protocol}://${h}` : ''; }
export function servePages(app, dist, cfg) {
  const seen = new Map(), read = f => { const p = path.join(dist, f), t = fs.statSync(p).mtimeMs, c = seen.get(f); if (c?.t === t) return c; const n = { t, s: fs.readFileSync(p, 'utf8') }; seen.set(f, n); return n; };
  const send = (f, q, r) => { r.setHeader('Cache-Control', 'no-cache'); r.type('html').send(read(f).s.replaceAll('%SITE%', siteOf(cfg, q))); };
  for (const p of PAGES) { app.get(`/${p}.html`, (_q, r) => r.redirect(301, `/${p}`)); app.get(`/${p}`, (q, r, next) => { try { send(`${p}.html`, q, r); } catch { next(); } }); }
  app.get('/index.html', (_q, r) => r.redirect(301, '/'));
  app.get('/robots.txt', (q, r) => r.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /health\nDisallow: /socket.io/\n\nSitemap: ${siteOf(cfg, q)}/sitemap.xml\n`));
  app.get('/sitemap.xml', (q, r) => {
    const s = siteOf(cfg, q), row = (u, f, img = '') => { let t; try { t = new Date(read(f).t).toISOString().slice(0, 10); } catch { return ''; } return `<url><loc>${s}${u}</loc><lastmod>${t}</lastmod>${img}</url>`; }, pic = n => `<image:image><image:loc>${s}${n}</image:loc></image:image>`;
    r.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${row('/', 'index.html', pic('/icons/share.jpg'))}${row('/about', 'about.html', ['red-square', 'quad', 'fountain', 'the-ave'].map(n => pic(`/img/${n}.webp`)).join(''))}${row('/guide', 'guide.html')}${row('/updates', 'updates.html')}</urlset>\n`);
  });
  // The game, and links to a friend's campus such as /ABCD, or /ABCDEF for a private one. Those come and go, so they are kept out of search results.
  return (q, r) => { if (q.path !== '/') r.setHeader('X-Robots-Tag', 'noindex'); send('index.html', q, r); };
}
