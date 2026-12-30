/** Letting go of things the graphics card already has its own copy of. Only on phones and tablets, where memory is what ends the game. */
import * as THREE from 'three';
import { TOUCH } from './device';

/** Drops the numbers of every shape under o once they are uploaded. For things that stand still and that nothing measures or copies later. */
export function shed(o: THREE.Object3D) {
  if (!TOUCH) return; const gone = function (this: { array: unknown }) { this.array = null; };
  o.traverse(q => {
    const g = (q as THREE.Mesh).geometry; if (!g?.attributes) return; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
    for (const a of [g.index, ...Object.values(g.attributes)]) if (a && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && !(a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute && (a as THREE.BufferAttribute).usage === THREE.StaticDrawUsage) (a as THREE.BufferAttribute).onUpload(gone as () => void);
  });
}
/** A picture that is painted once: its canvas is given back after it is uploaded. Phones allow a page only so much canvas. */
export function still<T extends THREE.Texture>(t: T): T { if (TOUCH) t.onUpdate = () => { const c = t.image as HTMLCanvasElement; c.width = c.height = 1; }; return t; }
/** Uploads one picture sharper than phones otherwise get. */
export function sharp(r: THREE.WebGLRenderer, t: THREE.Texture, max = 2048) { const c = r.capabilities, was = c.maxTextureSize; if (TOUCH) c.maxTextureSize = max; r.initTexture(t); c.maxTextureSize = was; }
