/** Boot, main loop and quality control. */
import { Gear } from './game/gear';
import { trails } from './vehicles/trail';
import { Trials } from './game/trials';
import { Neighbors } from './game/neighbors';
import { Thieves } from './game/thieves';
import { Pets } from './game/pets';
import { Extras } from './game/extras';
import { Transit } from './vehicles/transit';
import { Errands } from './mission/errands';
import { Secret } from './mission/secret';
import { Jobs } from './game/jobs';
import { Carry } from './game/carry';
import { Clips, Shared } from './game/clips';
import { Security } from './game/security';
import { Econ } from './game/econ';
import { hideSmall, showSmall } from './core/small';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { G, clamp } from './core/ctx';
import { Input } from './core/input';
import { loadSettings } from './core/state';
import { World } from './world/world';
import { Suz } from './world/suzzallo/suz';
import { Ode } from './world/odegaard/ode';
import { MccartyHall } from './world/mccarty/mccarty';
import { U } from './world/materials';
import { initChars } from './npc/chars';
import { Player } from './player/player';
import { Vehicles } from './vehicles/vehicles';
import { Crowd } from './npc/crowd';
import { Game, campus } from './game/game';
import { Sound } from './audio/sound';
import { Post } from './core/post';
import { edge, spread } from './game/edge';
import { SS } from './hero/ss';
import { Mog } from './mog/mog';
import { Chess } from './chess/chess';
import { Pals } from './pals/pals';
import { Geese } from './npc/geese';
import { UI } from './ui/ui';
import { Net } from './net/net';
import { Others, readState } from './net/others';
import { Voice } from './net/voice';
import { Races } from './game/race';
import { Kart } from './game/kart';
import { PizzaRun } from './game/pizza';
import { Barber } from './game/barber';
import { Foot } from './game/foot';
import { Kitchen } from './game/kitchen/kitchen';
import { ROY, UWRoyale } from './game/royale';
import { Tumbling } from './titan/tumbling';
import { Undead } from './undead/undead';
import { Rags } from './ragdoll/ragdoll';
import { Duels } from './net/duel';
import { SideMissions } from './mission/missions';
import { skids } from './vehicles/skid';
import { applySettings, title } from './ui/menu'
import { Loading } from './ui/loading'
import { capTextures } from './core/texcap';
import { retryLoads } from './core/retry';
import { TOUCH, fill, running, startDevice } from './core/device';
startDevice();
import { Loop } from './world/loop/loop';
import { loadMap } from './ui/map';
document.getElementById('slow')?.remove(); // the code arrived; index.html shows this when it never does

const cv = document.querySelector<HTMLCanvasElement>('#c')!, root = document.querySelector<HTMLElement>('#ui')!;
const V = new THREE.Vector3(); const post = new Post(); let ratio = 1, slow = 0, quick = 0; const perf = { cpu: 0, frame: 16, calls: 0, tris: 0 };

function resize() { const r = G.r, w = innerWidth, h = innerHeight; r.setPixelRatio(clamp(Math.min(devicePixelRatio, TOUCH ? 1 : 1.5) * G.set.scale * (post.on ? 1 : ratio), .4, 2)); post.scale = ratio; r.setSize(w, h, false); G.cam.aspect = w / h; G.cam.updateProjectionMatrix(); }
function quality() {
  const s = G.set, w = G.world, hi = s.quality === 'high', lo = s.quality === 'low'; w.view = s.view; w.nearD = lo ? 80 : hi ? 130 : 100; w.sky.shadowR = lo ? 55 : hi ? 110 : 85; G.r.shadowMap.enabled = s.shadows; w.sky.sun.castShadow = s.shadows;
  const m = lo ? 1024 : hi ? 3072 : 2048, q = w.sky.sun.shadow; if (q.mapSize.x !== m) { q.mapSize.set(m, m); q.map?.dispose(); q.map = null; } if (!s.auto) ratio = 1; post.quality(s.quality); if (w.trees) { w.trees.near = lo ? 35 : hi ? 70 : 50; w.trees.full = lo ? 10 : hi ? 32 : 18; } if (w.grass) w.grass.dens = lo ? .35 : hi ? 1 : .75; G.cam.far = Math.max(2600, s.view * 2.4); resize();
}
/** Trades resolution for frame rate, aiming at 60. A drop that does not help (the processor is the limit) is taken back; a rise that fails waits longer before the next try. */
const AD = { was: 0, from: 0, wait: 240, rose: -1e9, n: 0 };
function adapt(ms: number) {
  perf.frame = perf.frame * .94 + ms * .06; if (!G.set.auto || document.hidden || ms > 250 || !G.playing && !G.ui?.home) return; AD.n++; const f = perf.frame;
  if (AD.was && AD.n === AD.from + 90) { if (f > AD.was * .97 && ratio < 1) { ratio = Math.min(1, ratio + .1); resize(); slow = -900; } AD.was = 0; return; }
  if (f > 18.6) { slow++; quick = 0; } else if (f < 17.4) { quick++; if (slow > 0) slow = 0; } else quick = 0;
  if (slow > 45 && ratio > .65) { if (AD.n - AD.rose < 400) AD.wait = Math.min(7200, AD.wait * 3); AD.was = f; AD.from = AD.n; ratio = Math.max(.65, ratio - .1); slow = 0; resize(); } else if (quick > AD.wait && ratio < 1) { AD.rose = AD.n; ratio = Math.min(1, ratio + .1); quick = 0; resize(); }
}

let last = performance.now(), titleT = 0, tick = 0;
function frame(now: number) {
  const ms = now - last, dt = clamp(ms / 1000, .001, .1); last = now; const c0 = performance.now(); const w = G.world; G.t += dt; U.uTime.value = G.t;
  if (!G.playing) {
    if (G.ui?.home) { G.ui.home.update(dt); G.ui.update(dt); } else { titleT += dt; const a = titleT * .035 + 2.2, x = -161 + Math.sin(a) * 44, z = 464 + Math.cos(a) * 44; /* 44 m keeps the whole circle clear of buildings and trees */
    G.cam.position.set(x, w.T.at(-161, 464) + 19, z); G.cam.lookAt(-161, w.T.at(-161, 464) + 11, 464); G.cam.updateMatrixWorld(); w.update(G.cam.position, G.cam, G.t, 2); w.sky.update(19.1, dt, V.set(-161, 60, 464), G.cam.position); G.ui?.update(dt); }
  } else {
    const I = G.input, ui = G.ui, P = G.player; I.poll(); I.sync(dt); ui.update(dt); const hold = ui.paused && !G.net.on; P.frozen = ui.blocking || G.game.scene || G.royale.hold || !!G.barber?.sit; if (ui.photoMode) I.enabled = false; else if (!ui.blocking) I.enabled = !G.game.scene;
    if (!hold) { const n = clamp(Math.ceil(dt / (1 / 50)), 1, 4); G.phys.timestep = dt / n; for (let i = 0; i < n; i++) { G.veh.pre(dt / n, n - i); G.phys.step(); } const sd = dt * G.mog.rate * G.chess.rage.rate; G.transit.update(dt); G.suz.update(dt); G.ode.update(dt); G.mcc.update(dt); G.loop.update(dt); P.update(sd); G.undead.update(sd); G.veh.update(dt); G.crowd.update(sd); G.carry.update(sd); G.duel.update(sd); G.game.update(dt); G.ss.update(dt); G.mog.update(dt); G.sec.update(dt); G.errands.update(dt); G.secret.update(dt); G.trials.update(dt); G.hood.update(dt); G.thieves.update(dt); G.pets.update(dt); G.extras.update(dt); G.chess.update(dt); G.pals.update(sd); edge(dt); G.geese.update(dt); G.rag.update(dt); }
    G.race.update(dt); G.kart.update(dt); G.pizza.update(dt); G.barber.update(dt); G.foot.update(dt); G.jobs.update(dt); G.kitchen.update(dt); G.royale.update(dt); G.titan.update(dt); G.mission.update(dt); skids.update(G.t); trails.update();
    G.barber.late(dt); G.net.update(dt, readState); G.others.update(dt); G.foot.late(); G.mission.late(dt); G.pizza.late(dt); G.carry.late(); P.person.stands(P.mode === 'foot' && P.ground && P.wr.k < .02 && !P.flip.on && !G.veh.cur && !G.ss.flying);
    if (G.rag.slip.camera(dt)) { /* the wet-brick fall */ } else if (G.royale.camera(dt)) { /* the bus or the winner's moment */ } else if (G.titan.camera(dt)) { /* the Tumbling */ } else if (G.secret.camera(dt)) { /* the garage on Jefferson Road */ } else if (G.mission.camera(dt)) { /* a side mission */ } else if (G.undead.camera(dt)) { /* the dance */ } else if (G.barber.camera(dt)) { /* a haircut */ } else if (G.foot.camera(dt)) { /* a football match */ } else if (G.mog.on) G.mog.camera(dt); else if (G.chess.on) G.chess.camera(dt); else G.ss.camera(dt); w.update(P.p, G.cam, G.t, 1); w.sky.sunny = G.royale.on || G.titan.air || G.mission.mars.there; w.sky.red = Math.max(G.titan.red, G.mission.red); w.sky.update(G.royale.on ? 13 : G.titan.air ? 14 : G.mog.on ? G.mog.hour : G.mission.hour ?? G.s.hour, dt, G.foot.focus ?? P.p, G.cam.position); G.mission.mars.air(); if (w.far.clear > .01) (G.scene.fog as THREE.FogExp2).density *= 1 - w.far.clear * .9; G.mog.light(); G.barber.light(); G.others.labels(dt); G.voice.update(dt); G.snd.update(dt); I.end();
  }
  const sm = G.r.shadowMap; sm.autoUpdate = false; if (++tick % (G.set.quality !== 'high' || perf.frame > 20 ? 2 : 1) === 0) sm.needsUpdate = true; // sun shadows every other frame, unless set to high with time to spare
  const rg = G.chess?.rage, sp = rg?.view ?? G.jobs?.view; post.night = sp ? 0 : w.sky.night; post.ao = !sp; { const S = w.sky, m = S.sun; post.sun.dir.copy(S.dir); { const cv = S.cur.cloud; post.clouds.cover = cv; post.clouds.dark = sp ? 0 : (1 - S.night) * .42 * (1 - THREE.MathUtils.smoothstep(cv, .7, .95)); post.clouds.t = U.uTime.value; post.clouds.field = S.clouds.noise; } post.sun.color.copy(m.color); post.sun.k = sp || G.mog?.on ? 0 : Math.max(0, 1 - S.cur.cloud * 1.05) * THREE.MathUtils.smoothstep(S.dir.y, -.03, .08) * (1 - S.red); } post.fx = G.mog?.on ? G.mog.fx : rg?.on ? rg.fx : null; if (sp) post.render(G.r, sp.scene, sp.cam, G.t); else if (!G.ui?.covered) { if (G.playing) { G.suz.late(); G.ode.late(); G.mcc.late(); G.loop.late(); } hideSmall(G.cam); if (G.suz) (G.ode.shut ? G.ode : G.mcc.shut ? G.mcc : G.loop.closed ?? G.suz).draw(post, w.far); else post.render(G.r, G.scene, G.cam, G.t, w.far); showSmall(); } G.ui?.afterRender(dt); G.mog?.after(); perf.cpu = perf.cpu * .95 + (performance.now() - c0) * .05; perf.calls = post.calls; perf.tris = post.tris;
}

async function boot() {
  const load = new Loading(root, 'Loading UW Simulator');
  // Character and model textures: full size only on high quality. Takes effect on the next load.
  retryLoads(); { const q = loadSettings().quality; capTextures(TOUCH && q !== 'high' ? 256 : q === 'high' ? 0 : 512); } running();
  try {
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: loadSettings().quality === 'low', /* otherwise the scene target is multisampled */ powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .95;
    { const gl = r.getContext(), e = gl.getExtension('WEBGL_provoking_vertex') as { provokingVertexWEBGL(m: number): void; FIRST_VERTEX_CONVENTION_WEBGL: number } | null; e?.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL); } // Windows browsers run WebGL on Direct3D, which takes flat values from the first corner. The default asks for the last one, and then every wall goes through an extra geometry shader: 15 ms a frame on integrated graphics.
    if (TOUCH) r.capabilities.maxTextureSize = Math.min(r.capabilities.maxTextureSize, 1024); // larger pictures are scaled down on their way to the graphics card
    G.r = r; G.scene = new THREE.Scene(); G.cam = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, .08, 3200); G.set = loadSettings(); G.t = 0; G.playing = false; G.R = RAPIER; await RAPIER.init(); G.phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); G.snd = new Sound(); G.input = new Input(cv, G.set.keys);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); r.setAnimationLoop(null); if (G.playing) void G.game.save();
      // phones take the graphics away from a page that was in the background: loading again brings it back, once a minute at most
      if (TOUCH) try { const k = 'uwsim.lost', t = +(sessionStorage.getItem(k) ?? 0); if (Date.now() - t > 60000) { sessionStorage.setItem(k, String(Date.now())); setTimeout(() => location.reload(), 400); return; } } catch { /* storage blocked */ }
      const l = new Loading(root); l.fail('The graphics driver reset. Reload the page to carry on .'); });
    const w = G.world = new World(G.scene, r, G.phys, RAPIER); await w.init(() => { }); await initChars(); quality(); resize(); addEventListener('resize', resize); addEventListener('uw-settings', quality);
    w.onChunk = (c, near) => { G.veh?.addChunk(c.key, c.data, near); G.crowd?.addSeats(c.key, c.data); }; w.onDrop = k => { G.veh?.dropChunk(k); G.crowd?.dropSeats(k); };
    G.shared = new Shared(); G.clips = new Clips(); G.net = new Net(); G.voice = new Voice(); const ui = G.ui = new UI(); G.input.gate = () => G.playing && !G.ui.blocking && !G.ui.hidden && !G.chess?.on && (TOUCH || document.hasFocus()); addEventListener('click', fill, { once: true }); last = performance.now(); r.setAnimationLoop(t => { adapt(t - last); frame(t); }); await ui.wait(() => w.stats().chunks > 12, 9000); load.done();
    await title(ui); G.snd.start(); applySettings(); await start();
  } catch (e) { console.error(e); load.fail(e instanceof Error && /webgl/i.test(e.message) ? 'This browser could not start WebGL 2. Try a current Chrome, Edge or Firefox with hardware acceleration on.' : `Could not start: ${e instanceof Error ? e.message : e}`); }
}
async function start() {
  loadMap(); const l = new Loading(root, G.net.on ? 'Joining Campus' : 'Loading Your Campus'), w = G.world, s = G.s; try {
    G.crowd = new Crowd(); G.veh = new Vehicles(); await G.veh.init(); G.player = new Player(); await G.player.init(); G.suz = new Suz(); G.ode = new Ode(); G.mcc = new MccartyHall(); G.loop = new Loop(); G.game = new Game(); G.econ = new Econ(); G.sec = new Security(); G.carry = new Carry(); G.jobs = new Jobs(); G.errands = new Errands(); G.secret = new Secret(); G.transit = new Transit(); G.trials = new Trials(); G.hood = new Neighbors(); G.thieves = new Thieves(); G.pets = new Pets(); G.gear = new Gear(); trails.init(); G.extras = new Extras(); G.ss = new SS(); G.mog = new Mog(); G.chess = new Chess(); G.pals = new Pals(); await G.chess.init(); await G.game.init(); G.others = new Others(); G.geese = new Geese(); await G.geese.init(); skids.init(); G.kart = new Kart(); G.kart.init(); G.pizza = new PizzaRun(); G.pizza.init(); G.kitchen = new Kitchen(); G.barber = new Barber(); G.barber.init(); G.foot = new Foot(); G.foot.init(); G.race = new Races(); G.royale = new UWRoyale(); G.titan = new Tumbling(); await G.titan.init(); G.mission = new SideMissions(); await G.mission.init(); G.undead = new Undead(); await G.undead.init(); G.rag = new Rags(); G.duel = new Duels(); G.net.caughtUp(); await G.crowd.init(() => { }); if (G.net.on) { const c = campus(G.net.now()); s.day = c.day; s.hour = c.hour; } G.game.weather();
    for (const c of w.chunks.values()) { G.veh.addChunk(c.key, c.data, c.near); G.crowd.addSeats(c.key, c.data); } const y = Math.max(w.T.at(s.x, s.z), w.meta.lake) + .3; G.player.teleport(s.x, y, s.z, s.yaw); G.player.cy = s.yaw + Math.PI; w.sky.set(s.weather as 'clear'); w.sky.update(s.hour, 5, G.player.p, G.cam.position);
    G.others.sync(); await G.ui.wait(() => { w.update(G.player.p, G.cam, G.t, 4); return w.ready(s.x, s.z); }, 45000);
    { const [x, z] = spread(s.x, s.z); G.player.teleport(x, x === s.x ? y : Math.max(y, w.T.at(x, z) + .3), z, s.yaw); } G.phys.step(); G.game.begin(); document.getElementById('intro')?.remove(); await G.veh.initTraffic();
    // Shaders for everything already in the scene are built now, in parallel where the browser allows, instead of in the first frames of play.
    await Promise.all([G.pals.init(), G.ss.init(), G.sec.init(), G.errands.init(), G.secret.init()]); G.jobs.init(); G.transit.init(); G.trials.init(); G.thieves.init(); G.extras.init(); void G.pets.init().catch(e => console.warn('pets', e)); void G.hood.init().catch(e => console.warn('neighbors', e)); G.playing = true;
    // A few real frames behind the loading screen: shaders, shadow shaders and texture uploads happen here, not in the first second of play.
    // (renderer.compileAsync over the whole scene was tried and made it worse: it builds variants for things never drawn, and a later frame waits for all of them.)
    // The students who are not out yet stand 40 m under the player for those frames too, so their shaders are ready when they walk up.
    const wait = G.crowd.list.filter(n => !n.p.root.visible), was = wait.map(n => n.p.root.position.clone()); for (const n of wait) { n.p.root.position.set(G.player.p.x, G.player.p.y - 40, G.player.p.z); n.p.root.visible = true; }
    for (let i = 0; i < 3; i++) { last = performance.now() - 1000 / 30; frame(performance.now()); await new Promise(ok => setTimeout(ok, 0)); } if (G.ss.hero && !G.ss.on) G.ss.hero.visible = false;
    wait.forEach((n, i) => { if (!n.on) { n.p.root.visible = false; n.p.root.position.copy(was[i]); } }); G.net.flush(readState()); G.ui.show(true); G.ui.netChanged(); if (G.net.on) G.ui.banner(`Campus ${G.net.code}`, G.ui.soc.here()); G.input.enabled = true; l.done(); if (ROY.want === 'practice') G.royale.begin('practice'); else if (!s.onboard) { s.onboard = 1; onboard(); } ROY.want = '';
  } catch (e) { console.error(e); l.fail(`Could not load the campus: ${e instanceof Error ? e.message : e}`); }
}
function onboard() { const L = (a: 'use') => G.input.label(a), T = TOUCH ? ['The stick walks. Push it past its edge to run. Drag anywhere on the right to look around.', 'Tap what it says in the middle of the screen to talk, sit, buy and open doors.', 'The ride button gets on anything with wheels, or on your skateboard.', 'The buttons at the top open the pause menu, your phone, the map and the chat. The dots hold everything else: emotes, photos, races, missions.', 'Siddarth is behind the dots too. He flies. He lands. He does whatever you ask.'] : [`Click the world to look around. ${L('fwd' as 'use')} ${L('left' as 'use')} ${L('back' as 'use')} ${L('right' as 'use')} to walk, ${L('sprint' as 'use')} to run. ${L('jump' as 'use')} + ${L('flip' as 'use')} does a backflip, on wheels too.`, `Sprint and jump alongside a wall to run on it. ${L('jump' as 'use')} again kicks off it.`, `${L('use')} talks to students and sits down. ${L('ride' as 'use')} gets on anything with wheels.`, `${L('race' as 'use')} joins a scooter race. Hold ${L('sprint' as 'use')} and steer to drift.`, `${L('phone' as 'use')} opens your phone. ${L('map' as 'use')} opens the map.`, `${L('mic' as 'use')} turns on voice chat. Walk up to people to hear them. ${L('chat' as 'use')} writes to everyone.`, `${L('emote' as 'use')} waves, dances and worse. ${L('people' as 'use')} shows who is here and invites friends.`, `${L('hero' as 'use')} calls Siddarth. He flies. He lands. He does whatever you ask.`, `${L('pals' as 'use')} asks Husk and Bob for something when they are near. They are somewhere on campus.`]; void T; [].forEach((t: string, i) => setTimeout(() => G.ui.toast(t, 'note', 'How to'), 1500 + i * 7000)); }

// A tab in the background draws no frames. This keeps its player in the world for everyone else.
setInterval(() => { if (G.playing && performance.now() - last > 1500) G.net.flush(readState()); }, 1000);
addEventListener('beforeunload', () => { if (G.playing) void G.game.save(); }); document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden && G.playing) { G.net.flush(readState()); void G.game.save(); } });
if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
  const tick = () => new Promise(q => { const c = new MessageChannel(); c.port1.onmessage = () => q(0); c.port2.postMessage(0); });
  Object.assign(window, { G, D: { post, THREE, perf, U, frame, async pump(ms = 1000) { const e = performance.now() + ms; let n = 0; while (performance.now() < e) { frame(performance.now()); n++; await tick(); } return { n, ...perf, ...G.world.stats() }; }, /** Deterministic stepping at a fixed rate, for tests. */ async step(sec: number, hz = 30) { const n = Math.round(sec * hz); for (let i = 0; i < n; i++) { last = performance.now() - 1000 / hz; frame(performance.now()); if (i % 4 === 0) await tick(); } return n; } } });
}
void boot();
