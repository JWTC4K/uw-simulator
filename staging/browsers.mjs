// A few real game tabs against the staging server, each dropping its line now and then, some for longer than the seat hold.
// Run from the repo root at the same time as bots.mjs:  node staging/browsers.mjs https://<codespace>-3000.app.github.dev
// Options (env): TABS (default 3), MINUTES (default 10), GRACE (the server's RECONNECT_GRACE_MS, default 5000), HEADED=1 to watch the tabs.
import { chromium } from 'playwright';
import fs from 'node:fs';
const URL_ = process.argv[2]; if (!URL_) { console.error('Usage: node staging/browsers.mjs <server url>'); process.exit(2); }
const TABS = +(process.env.TABS ?? 3), MINUTES = +(process.env.MINUTES ?? 10), GRACE = +(process.env.GRACE ?? 5000), wait = ms => new Promise(r => setTimeout(r, ms));
const out = `staging/browsers-${new Date().toISOString().replace(/[:.]/g, '-')}`; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ headless: !process.env.HEADED });

async function tab(n) {
  const name = 'Tab' + n, p = await b.newPage({ viewport: { width: 960, height: 540 } }), log = [];
  p.on('pageerror', e => log.push('page error: ' + e.message));
  await p.goto(`${URL_}/?mute&debug`);
  // The title screen: Play, then Done on the character screen. Play again if the server was not reachable yet.
  const t = Date.now(); while (Date.now() - t < 240000) { const s = await p.evaluate(nm => { if (window.G?.playing) return 'playing'; const B = [...document.querySelectorAll('button')]; const inp = document.querySelector('input.fld'); if (inp && !inp.value) { inp.value = nm; inp.dispatchEvent(new Event('input', { bubbles: true })); } const d = B.find(b => b.textContent === 'Done'); if (d) { d.click(); return 'character'; } const pl = B.find(b => b.textContent === 'Play'); if (pl && !document.body.innerText.includes('Joining')) { if (window.G?.s) G.s.name = nm; pl.click(); return 'play'; } return 'loading'; }, name).catch(() => 'loading'); if (s === 'playing') break; await wait(2000); }
  // Watch what the reconnect code does: every join answer, every toast, and the connection events.
  await p.evaluate(() => { window.L = []; const n = G.net, a = n.ask.bind(n); n.ask = async (ev, d) => { const r = await a(ev, d); if (ev === 'join') L.push(`${new Date().toISOString().slice(11, 19)} join ${d.code ? 'with code ' + d.code : 'without code'} -> ${r.ok ? 'seat ' + r.code : r.err + (r.pos ? ' ' + r.pos : '')}`); return r; }; const t = G.ui.toast.bind(G.ui); G.ui.toast = (x, ...k) => { L.push(`${new Date().toISOString().slice(11, 19)} toast: ${x}`); return t(x, ...k); }; G.ui.closeAll(); });
  const state = () => p.evaluate(() => ({ on: G.net.on, lost: G.net.lost, queue: G.net.queue, code: G.net.code, panel: G.ui.soc.id?.textContent ?? '' }));
  log.push(`joined: ${JSON.stringify(await state())}`);
  const end = Date.now() + MINUTES * 60000; let k = 0;
  while (Date.now() < end) {
    await wait(30000 + Math.random() * 60000); const long = Math.random() < .5, ms = long ? GRACE + 2000 + Math.random() * 5000 : 500 + Math.random() * 2000;
    log.push(`drop ${k}: line down for ${(ms / 1000).toFixed(1)} s (${long ? 'longer' : 'shorter'} than the seat hold)`);
    await p.evaluate(() => { const s = G.net.sock; s.io.reconnection(false); s.io.engine.close(); }); await wait(ms); await p.evaluate(() => { const s = G.net.sock; s.io.reconnection(true); s.connect(); });
    let st; const t1 = Date.now(); do { await wait(1000); st = await state(); } while (st.lost && Date.now() - t1 < 45000);
    log.push(...await p.evaluate(() => L.splice(0))); log.push(`after drop ${k}: ${JSON.stringify(st)}${st.lost ? '  <-- STILL RECONNECTING AFTER 45 s' : ''}`);
    await p.screenshot({ path: `${out}/${name}-drop${k}.png` }); k++;
    if (!st.on && !st.queue) { log.push('solo now: joining again'); log.push('join -> ' + await p.evaluate(() => G.ui.soc.join({})).catch(e => e.message)); }
  }
  fs.writeFileSync(`${out}/${name}.log`, log.join('\n') + '\n'); return { name, stuck: log.filter(l => l.includes('STILL RECONNECTING')).length, drops: k };
}
const res = await Promise.all(Array.from({ length: TABS }, (_, i) => wait(i * 15000).then(() => tab(i))));
console.log(res); console.log('Logs and screenshots in', out); await b.close();
