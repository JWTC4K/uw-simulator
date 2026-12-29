/** The row of tabs across the top of the pause menu and its neighbours, and who is playing. */
import { G } from '../core/ctx';
import { h } from './dom';
import type { UI } from './ui';

export type Tab = 'Map' | 'Game' | 'Online' | 'Character' | 'Settings';
/** Adds the tabs under a window's header. Only while playing: from the home screen there is nothing to switch to. */
export function strip(ui: UI, hd: HTMLElement, cur: Tab) {
  if (!G.playing) return; const n = h('nav', 'strip'), to: Record<Tab, () => void> = { Map: () => ui.map(), Game: () => ui.pause(), Online: () => ui.soc.people(), Character: () => ui.wardrobe(), Settings: () => ui.settings() };
  for (const k of Object.keys(to) as Tab[]) { const b = h('button', k === cur ? 'on' : '', k); if (k === cur) b.setAttribute('aria-current', 'page'); b.onclick = () => { if (k === cur) return; ui.closeAll(); to[k](); }; n.append(b); } hd.after(n);
}
