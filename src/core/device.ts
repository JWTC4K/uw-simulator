/** What kind of machine this is. Phones and tablets get on-screen controls and a lighter campus: a browser closes a tab that uses about a gigabyte there. */
/** Workers and the tests have no screen. */
const seen = typeof window !== 'undefined' && typeof screen !== 'undefined' && typeof matchMedia !== 'undefined', q = new URLSearchParams(seen ? location.search : '');
/** The main way to point is a finger. `?touch` turns it on anywhere, `?touch=0` off. */
export const TOUCH = !seen ? false : q.has('touch') ? q.get('touch') !== '0' : navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches;
const long = seen ? Math.max(screen.width, screen.height) : 1, short = seen ? Math.min(screen.width, screen.height) || 1 : 1;
/** A touch screen too small for the menus at their normal size. */
export const PHONE = TOUCH && short < 640;
/** How tall the page is laid out on a phone, in CSS pixels. The browser shrinks it to fit. */
const TALL = 600;

const LEVEL = 'uwsim.lite', RUN = 'uwsim.running', store = (s: Storage, k: string, v?: string | null) => { try { if (v === null) s.removeItem(k); else if (v !== undefined) s.setItem(k, v); else return s.getItem(k); } catch { /* storage blocked */ } return null; };
/** 0: normal for a phone. Each time the browser had to close the game, one more, up to 2: a smaller campus with fewer people. */
export let lite = 0;
/** The last visit in this tab ended without a goodbye, so the browser most likely ran out of memory. */
export let crashed = false;
export function startDevice() {
  if (!TOUCH) return; const at = +(store(sessionStorage, RUN) ?? 0); crashed = at > 0; lite = Math.min(2, Math.max(0, +(store(localStorage, LEVEL) ?? 0) + (crashed ? 1 : 0))); if (crashed) store(localStorage, LEVEL, String(lite)); store(sessionStorage, RUN, null);
  const bye = () => store(sessionStorage, RUN, null), hi = () => { if (on) store(sessionStorage, RUN, String(Date.now())); };
  // a phone may also throw the page out while another app is open: that is not a crash
  addEventListener('pagehide', bye); document.addEventListener('visibilitychange', () => document.hidden ? bye() : hi());
  document.documentElement.classList.add('touch'); if (PHONE) { document.documentElement.classList.add('phone'); fit(); matchMedia('(orientation:portrait)').addEventListener('change', fit); }
  for (const t of ['gesturestart', 'dblclick'] as const) document.addEventListener(t, e => e.preventDefault());
}
/** Lays the page out TALL pixels high and has the browser shrink it by exactly as much. */
function fit() { const w = Math.round(TALL * Math.min(2.3, long / short)), k = ((matchMedia('(orientation:portrait)').matches ? short : long) / w).toFixed(4); document.querySelector('meta[name=viewport]')?.setAttribute('content', `width=${w},initial-scale=${k},minimum-scale=${k},maximum-scale=${k},user-scalable=no,viewport-fit=cover`); }
let on = false;
/** Loading begins or play goes on: from here a sudden end counts as a crash. */
export function running() { if (!TOUCH) return; on = true; if (!document.hidden) store(sessionStorage, RUN, String(Date.now())); }
/** Fills the screen and turns it sideways where the browser allows. Has to be called from a tap. */
export function fill() { if (!TOUCH || document.fullscreenElement) return; const go = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); void go?.then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => { /* not allowed here: the page stays as it is */ }); }
