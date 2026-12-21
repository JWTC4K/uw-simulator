// Loads the TypeScript modules through Vite and runs every *.test.ts in this folder.
import { createServer } from 'vite'; import fs from 'fs'; import { spawnSync } from 'child_process';
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } }); let bad = 0, n = 0;
const only = process.argv[2];
for (const f of fs.readdirSync('tests').filter(f => f.endsWith('.test.ts') && (!only || f.includes(only)))) { const m = await s.ssrLoadModule('/tests/' + f); for (const [k, t] of Object.entries(m)) if (typeof t === 'function') { n++; const t0 = Date.now(); try { const r = await t(); console.log('ok   ', f, k, `${Date.now() - t0}ms`, r ?? ''); } catch (e) { bad++; console.log('FAIL ', f, k, e.message?.slice(0, 6000)); } } }
await s.close(); if (!only) for (const t of ['tests/kitchen.mjs', 'tests/football.mjs', 'tests/wsu.mjs', 'tests/race.mjs', 'tests/royale.mjs', 'tests/missions.mjs', 'tests/toss.mjs', 'tests/pals.mjs', 'tests/move.mjs', 'tests/server.mjs']) { n++; if (spawnSync(process.execPath, [t], { stdio: 'inherit' }).status) bad++; } console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
