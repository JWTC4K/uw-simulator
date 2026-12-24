// Looks at Mount Pilchuck in the page opened with ?debug. up() takes the player there; shot(name, s, {side, back, h, yaw, pitch, fov, hour}) stands on the trail and saves a picture to the receiver on port 5221.
const V = () => new D.THREE.Vector3(), pk = () => G.mission.pilchuck.peak;
export async function up(hour = 16) { window.PK = 'loading'; const p = pk(), t0 = performance.now(); G.r.setAnimationLoop(null); await p.load(); window.PK = 'built ' + Math.round(performance.now() - t0) + ' ms'; G.set.auto = false; p.enter(); G.s.hour = hour; G.world.sky.set('partly'); go(3); return window.PK; }
export function go(s, side = 0) { const p = pk(), q = p.point(s), a = p.heading(s); q.x += Math.cos(a) * side; q.z -= Math.sin(a) * side; q.y = p.ground(q.x, q.z); G.player.teleport(q.x, q.y + .05, q.z, a); G.player.cy = a + Math.PI; p.jump(); return { q, a }; }
export async function shot(name, s, o = {}) {
  const p = pk(), { q, a } = go(s, o.at ?? 0); if (o.hour) { G.s.hour = o.hour; G.mission.pilchuck.hour = o.hour; } G.player.person.root.visible = !!o.me; D.step(o.sec ?? .7, 20);
  const c = V(), t = V(), y = a + (o.yaw ?? 0), sd = o.side ?? 0, b = o.back ?? 0; c.set(q.x + Math.cos(a) * sd - Math.sin(a) * b, 0, q.z - Math.sin(a) * sd - Math.cos(a) * b); c.y = p.ground(c.x, c.z) + (o.h ?? 1.65); const e = o.pitch ?? 0; t.set(c.x + Math.sin(y) * Math.cos(e), c.y + Math.sin(e), c.z + Math.cos(y) * Math.cos(e)); if (o.cam) c.set(...o.cam); if (o.look) t.set(...o.look);
  window.PLAY = !!o.play; window.SHOWME = !!o.play || !!o.me; if (o.play) { G.player.cy = a + Math.PI + (o.yaw ?? 0); G.player.cp = o.pitch ?? .15; }
  return snap(name, c, t, o.fov ?? 60);
}
export async function snap(name, c, t, fov = 60, w = 960, h = 540) {
  const M = G.mission, cam = M.camera; if (!window.PLAY) M.camera = () => { G.cam.position.copy(c); G.cam.up.set(0, 1, 0); G.cam.lookAt(t); G.cam.fov = fov; G.cam.updateProjectionMatrix(); G.cam.updateMatrixWorld(); return true; };
  try { for (let i = 0; i < 6; i++) D.step(.05, 20); if (!window.SHOWME) G.player.person.root.traverse(o => o.layers.set(5)); else G.player.person.root.traverse(o => o.layers.set(0)); D.frame(performance.now()); const r = G.r, k = document.createElement('canvas'); k.width = w; k.height = h; const W = r.domElement.width, H = r.domElement.height, z = Math.max(w / W, h / H); k.getContext('2d').drawImage(r.domElement, (w - W * z) / 2, (h - H * z) / 2, W * z, H * z); const b = await new Promise(f => k.toBlob(f, 'image/jpeg', .9)); await fetch('http://127.0.0.1:5221/' + name + '.jpg', { method: 'POST', body: b }); } finally { M.camera = cam; }
  return name;
}
