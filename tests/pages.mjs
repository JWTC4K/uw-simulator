// The readable pages, robots.txt and the sitemap, served from a folder made for the test.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import express from 'express';
import { servePages } from '../server/pages.js'; import { homeHead, pages } from '../tools/site.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uwpages-')); fs.writeFileSync(path.join(dir, 'index.html'), `<html><head>${homeHead()}</head></html>`); for (const [n, s] of pages()) fs.writeFileSync(path.join(dir, n + '.html'), s);
const serve = cfg => new Promise(ok => { const a = express(), g = servePages(a, dir, cfg); a.get(/^\/([A-Za-z]{4}|[A-Za-z]{6})?$/, g); const s = a.listen(0, '127.0.0.1', () => ok([s, `http://127.0.0.1:${s.address().port}`])); });
try {
  const [s, url] = await serve({ siteUrl: 'https://example.com' }), get = async p => { const r = await fetch(url + p, { redirect: 'manual' }); return { r, t: await r.text() }; };
  for (const p of ['/', '/about', '/guide', '/updates']) {
    const { r, t } = await get(p); assert.equal(r.status, 200, p); assert.ok(!t.includes('%SITE%'), p); assert.equal(t.match(/<link rel="canonical" href="([^"]+)"/)[1], 'https://example.com' + p); assert.equal(r.headers.get('x-robots-tag'), null);
    const title = t.match(/<title>([^<]+)/)[1], desc = t.match(/name="description" content="([^"]+)/)[1]; assert.ok(title.length <= 66, `${p} title ${title.length}`); assert.ok(desc.length >= 60 && desc.length <= 170, `${p} description ${desc.length}`);
    for (const m of t.matchAll(/ld\+json">([^<]+)/g)) JSON.parse(m[1]); if (p !== '/') assert.equal(t.match(/<h1/g).length, 1, p);
    for (const m of t.matchAll(/href="#([^"]+)"/g)) assert.ok(t.includes(`id="${m[1]}"`), `${p} has no #${m[1]}`);
    for (const m of t.matchAll(/src="\/(img|news|icons)\/([^"]+)"/g)) assert.ok(fs.existsSync(m[1] === 'img' ? `docs/images/${m[2]}` : `public/${m[1]}/${m[2]}`), m[0]);
  }
  assert.equal((await get('/ABCD')).r.headers.get('x-robots-tag'), 'noindex'); assert.equal((await get('/about.html')).r.status, 301); assert.equal((await get('/index.html')).r.status, 301);
  assert.match((await get('/robots.txt')).t, /Sitemap: https:\/\/example\.com\/sitemap\.xml/); const m = (await get('/sitemap.xml')).t; assert.equal(m.match(/<loc>/g).length, 4); s.close();
  const [s2, u2] = await serve({}); assert.ok((await (await fetch(u2 + '/')).text()).includes(`href="${u2}/"`)); s2.close(); console.log('ok   search pages');
} catch (e) { console.error('FAIL search pages', e); process.exitCode = 1; } finally { fs.rmSync(dir, { recursive: true }); }
