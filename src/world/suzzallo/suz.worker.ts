/** Builds the libraries' meshes and paints their textures away from the main thread. */
import { build as suzzallo } from './build';
import { build as odegaard, type OdeBuilt } from '../odegaard/build';
import { build as mccarty } from '../mccarty/build';
import { build as loopud } from '../loopud/build';
import { build as loopuw } from '../loopuw/build';
import { build as loopline } from '../loopline/build';
import { paintLayer, paintGlass, paintSigns, paintArt } from './paint';

self.onmessage = (e: MessageEvent<{ k: 'mesh'; of: 'suzzallo' | 'odegaard' | 'mccarty' | 'loopud' | 'loopuw' | 'loopline' } | { k: 'tex'; layers: number[] } | { k: 'page' } | { k: 'signs'; labels: string[] }>) => {
  const q = e.data, T: Transferable[] = [], post = (m: unknown) => (self as unknown as Worker).postMessage(m, T), raw = (r: object) => { for (const a of Object.values(r)) if (ArrayBuffer.isView(a)) T.push(a.buffer as ArrayBuffer); };
  if (q.k === 'mesh') { const b = q.of === 'odegaard' ? odegaard() : q.of === 'mccarty' ? mccarty() : q.of === 'loopud' ? loopud('game') : q.of === 'loopuw' ? loopuw('game') : q.of === 'loopline' ? loopline('game') : suzzallo(); if ('kit' in b) for (const r of Object.values(b.kit)) raw(r); for (const z of b.zones) { raw(z.mesh); raw(z.glass); const c = (z as Partial<OdeBuilt['zones'][number]>).clear; if (c) raw(c); } for (const p of Object.values(b.props)) { raw(p.near); if (p.far) raw(p.far); for (const a of p.at) T.push(a.m.buffer as ArrayBuffer); } for (const l of Object.values(b.leaf)) raw(l); raw(b.hit); post({ k: 'mesh', b }); }
  else if (q.k === 'tex') for (const i of q.layers) { const { c, n } = paintLayer(i); (self as unknown as Worker).postMessage({ k: 'tex', i, c, n }, [c.buffer as ArrayBuffer, n.buffer as ArrayBuffer]); }
  else if (q.k === 'signs') { const s = paintSigns(q.labels); T.push(s.d.buffer as ArrayBuffer); post({ k: 'signs', s }); }
  else { const g = paintGlass(), a = paintArt(); T.push(g.d.buffer as ArrayBuffer, a.d.buffer as ArrayBuffer); post({ k: 'page', g, a }); }
};
