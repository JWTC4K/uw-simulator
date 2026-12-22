/** Builds the library's meshes and paints its textures away from the main thread. */
import { build } from './build';
import { paintLayer, paintGlass, paintSigns, paintArt } from './paint';

self.onmessage = (e: MessageEvent<{ k: 'mesh' } | { k: 'tex'; layers: number[] } | { k: 'page'; labels: string[] }>) => {
  const q = e.data, T: Transferable[] = [], post = (m: unknown) => (self as unknown as Worker).postMessage(m, T), raw = (r: object) => { for (const a of Object.values(r)) if (ArrayBuffer.isView(a)) T.push(a.buffer as ArrayBuffer); };
  if (q.k === 'mesh') { const b = build(); for (const z of b.zones) { raw(z.mesh); raw(z.glass); } for (const p of Object.values(b.props)) { raw(p.near); if (p.far) raw(p.far); for (const a of p.at) T.push(a.m.buffer as ArrayBuffer); } for (const l of Object.values(b.leaf)) raw(l); raw(b.hit); post({ k: 'mesh', b }); }
  else if (q.k === 'tex') for (const i of q.layers) { const { c, n } = paintLayer(i); (self as unknown as Worker).postMessage({ k: 'tex', i, c, n }, [c.buffer as ArrayBuffer, n.buffer as ArrayBuffer]); }
  else { const g = paintGlass(), s = paintSigns(q.labels), a = paintArt(); T.push(g.d.buffer as ArrayBuffer, s.d.buffer as ArrayBuffer, a.d.buffer as ArrayBuffer); post({ k: 'page', g, s, a }); }
};
