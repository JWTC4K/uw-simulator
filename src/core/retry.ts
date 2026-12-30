/** Tries a download again when the connection drops for a moment, as it does when a phone moves from wifi to mobile data. */
import * as THREE from 'three';

const WAIT = [400, 1200, 3000, 6000], later = (i: number) => new Promise(ok => setTimeout(ok, WAIT[i]));
/** Game files only: reading them twice does no harm. */
const FILE = /(^|\/)(data|assets|img)\//;
/** Call once, before anything loads and before capTextures. */
export function retryLoads() {
  const get = window.fetch.bind(window);
  window.fetch = async (what, how) => {
    const url = typeof what === 'string' ? what : what instanceof URL ? what.href : what.url, again = FILE.test(url) && (how?.method ?? (what instanceof Request ? what.method : 'GET')) === 'GET';
    for (let i = 0; ; i++) try { const r = await get(what instanceof Request ? what.clone() : what, how); if (!again || r.status < 500 || i >= WAIT.length) return r; await later(i); } catch (e) { if (!again || i >= WAIT.length || how?.signal?.aborted) throw e; await later(i); }
  };
  const img = THREE.ImageLoader.prototype.load;
  THREE.ImageLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    let i = 0; const go = (): HTMLImageElement => img.call(this, url, onLoad, onProgress, e => { if (i >= WAIT.length || /^(data|blob):/.test(url)) onError?.(e); else void later(i++).then(go); }) as HTMLImageElement; return go();
  };
}
