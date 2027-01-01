/** The loading screen: an inked figure in front of a tilted picture of campus, side by side on black, with the camera sweeping from one to the next. */
import { G } from '../core/ctx';
import type { Action } from '../core/input';
import { DEFAULT_KEYS } from '../core/input';
import { h } from './dom';

/** Figure, place, where the figure stands (0 left, 1 right), its height in hundredths of the screen, and the tilt of the picture in degrees at the start and the end. */
type Slide = { who: string; at: string; x: number; high: number; a: V3; b: V3; low?: number };
type V3 = [number, number, number];
const SLIDES: Slide[] = [
  { who: 'girl', at: 'quad', x: .5, high: 90, a: [-13, 11, -1.2], b: [-10, 5, .3] },
  { who: 'gleeb', at: 'mars', x: .52, high: 90, a: [-10, -12, .8], b: [-8, -6, -.3] },
  { who: 'dean', at: 'suz', x: .57, high: 91, a: [-9, -12, 1], b: [-7, -6, -.2] },
  { who: 'giant', at: 'air', x: .52, high: 86, a: [-14, 8, .8], b: [-10, 3, -.4] },
  { who: 'wreck', at: 'way', x: .5, high: 74, a: [-9, 12, -1], b: [-7, 6, .4], low: 9 },
  { who: 'rider', at: 'ave', x: .46, high: 88, a: [-8, 13, -1], b: [-7, 7, .4], low: 3 },
  { who: 'hero', at: 'ftn', x: .5, high: 92, a: [-13, -9, -.8], b: [-9, -4, .5] },
  { who: 'flung', at: 'storm', x: .5, high: 84, a: [-13, 10, 1.4], b: [-9, 4, -.4], low: 10 },
  { who: 'mascot', at: 'loop', x: .62, high: 88, a: [-9, 12, 1], b: [-7, 6, 0] },
  { who: 'dog', at: 'red', x: .5, high: 80, a: [-12, -11, .9], b: [-9, -5, -.3] },
  { who: 'hawk', at: 'sta', x: .5, high: 46, a: [-14, 9, -.8], b: [-10, 3, .4], low: 34 },
];
const key = (a: Action) => { try { return G.input?.label(a) ?? DEFAULT_KEYS[a].replace(/^Key|Left$/g, ''); } catch { return DEFAULT_KEYS[a].replace(/^Key|Left$/g, ''); } };
const TIPS: (() => string)[] = [
  () => `On a scooter, hold ${key('sprint')} and steer to drift. Let go for a burst of speed.`,
  () => 'Hit a car from the side and it rolls over. So does yours, if they get you first.',
  () => 'Car on its roof? Press any direction to roll it back onto its wheels.',
  () => 'There are ramps on the sports fields. Go flat out or you land on the parked cars.',
  () => 'Ride into a bus on a scooter and you find out how far you can fly.',
  () => 'Everybody gets back up. Everybody.',
  () => 'If the sky goes black over campus, get under a roof. Or stay out and see what happens.',
  () => 'On Mars you weigh about a third as much. Jump.',
  () => 'Lemon bikes are electric. They go exactly as fast as the scooters.',
  () => `Press ${key('hero')} to call Siddarth. He will fly you anywhere on the map.`,
  () => `Sprint and jump next to a wall to run along it. ${key('jump')} again kicks off.`,
  () => 'Sprint into a wall and you fall over. The wall is fine.',
  () => 'Red Square is slippery in the rain. Ask anyone who goes here.',
  () => 'A goose took your money? Chase it until it gets tired and you get it back.',
  () => 'Five stars gets you a helicopter, and jets that drop parking tickets.',
  () => 'Change clothes where no officer can see you and they lose you.',
  () => 'Drivers stop if you stand in front of them. Give one a good enough reason and the car is yours for a while.',
  () => 'Tap a yellow reader before you board The Loop. A ticket is $3. Getting caught without one is $5.',
  () => `Press ${key('race')} anywhere on campus to join the next Lemon Loop scooter race.`,
  () => 'If a campus officer sees you throw, ram or steal, you get a star.',
  () => 'Your bike or scooter got flattened? Another one is never far. Check the Lemon app.',
  () => 'Somebody keeps spraying WSU on a plywood fence. Look at it to start a mission.',
  () => 'Friends can join your campus with its code: four letters if it is open, six if it is private.',
];
const HOLD = 9000, SWEEP = 1150, OUT = 'cubic-bezier(.16,.84,.2,1)', url = (n: string) => `assets/loading/${n}.webp`;
/** Kept between screens, so the second one goes on where the first stopped. */
let turn = 0, tip = Math.floor(Math.random() * TIPS.length); const ready = new Map<string, Promise<HTMLImageElement>>();
const get = (n: string) => { let p = ready.get(n); if (!p) { p = new Promise((ok, no) => { const i = new Image(); i.alt = ''; i.draggable = false; i.src = url(n); i.decode().then(() => ok(i), no); }); p.catch(() => ready.delete(n)); ready.set(n, p); } return p; };
/** The name of the game as a picture. */
export const mark = () => { const i = h('img', 'logo'); i.src = url('logo'); i.alt = 'UW Simulator'; i.draggable = false; return i; };
const both = (i: number) => { const s = SLIDES[i % SLIDES.length]; return Promise.all([get(s.who), get('b_' + s.at)]); };

/** The moving pictures themselves, behind the loading screen and the home screen. */
export class Slides {
  private timer = 0; private over = false; private on?: { el: HTMLElement; fig: HTMLElement; box: HTMLElement };
  /** at: how far right of its usual place the figure stands, in hundredths of the width. changed: called with every new slide. */
  constructor(private el: HTMLElement, private at = 0, private changed?: () => void) { el.classList.add('slides'); void this.next(); }
  stop() { this.over = true; clearTimeout(this.timer); }
  /** The pictures move by themselves in the browser's compositor, so they stay smooth while the game is busy building. Only the change of slide waits for a free moment. */
  private async next() {
    const n = turn; try { await both(n); } catch { if (!this.over) { turn = n + 1; this.timer = window.setTimeout(() => void this.next(), 1500); } return; }
    if (this.over || turn !== n) return; turn = n + 1; const s = SLIDES[n % SLIDES.length], [fi, bi] = await both(n), el = h('div', 'slide'), box = h('div', 'pic'), pic = h('div'), fig = h('div', 'fig'), man = fi.cloneNode() as HTMLImageElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, first = !this.on;
    pic.append(bi.cloneNode()); box.append(pic); man.style.height = `calc(${s.high}*var(--f))`; if (s.low) man.style.bottom = `calc(${s.low}*var(--f))`; fig.style.left = `${s.x * 100 + this.at}%`; fig.append(man); el.append(box, fig); this.el.prepend(el);
    const old = this.on; this.on = { el, fig, box }; const tilt = (v: V3, z: number) => `translate(-50%,-50%) perspective(150vmax) rotateX(${v[0]}deg) rotateY(${v[1]}deg) rotateZ(${v[2]}deg) scale(${z})`, side = s.a[1] > 0 ? 1 : -1;
    if (calm) { pic.style.transform = tilt(s.b, 1); el.animate({ opacity: [0, 1] }, 900); if (old) { old.el.animate({ opacity: [1, 0] }, { duration: 900, fill: 'forwards' }); setTimeout(() => old.el.remove(), 950); } }
    else {
      pic.animate({ transform: [tilt(s.a, 1), tilt(s.b, 1.035)] }, { duration: HOLD * 2, easing: 'cubic-bezier(.12,.6,.4,1)', fill: 'both' });
      man.animate({ transform: [`translateX(calc(-50% - ${side * 4}*var(--f))) scale(1)`, `translateX(calc(-50% + ${side * 2.5}*var(--f))) scale(1.03)`] }, { duration: HOLD * 2, easing: 'cubic-bezier(.12,.6,.4,1)', fill: 'both' });
      if (first) el.animate({ opacity: [0, 1] }, { duration: 700, easing: 'ease-out' });
      else { const o = { duration: SWEEP, easing: OUT, fill: 'both' as const }; box.animate({ transform: ['translateX(104vw)', 'none'] }, o); fig.animate({ transform: ['translateX(138vw)', 'none'] }, o); }
      if (old) { const o = { duration: SWEEP, easing: OUT, fill: 'both' as const }; old.box.animate({ transform: ['none', 'translateX(-104vw)'] }, o); old.fig.animate({ transform: ['none', 'translateX(-138vw)'] }, o); setTimeout(() => old.el.remove(), SWEEP + 60); }
    }
    this.changed?.(); void both(n + 1).catch(() => { }); this.timer = window.setTimeout(() => void this.next(), HOLD);
  }
}

export class Loading {
  el = h('div', 'load'); private say = h('p', 'what'); private hint = h('p', 'hint'); private pics: Slides;
  /** what: the line next to the spinner. */
  constructor(root: HTMLElement, what = 'Loading') {
    const logo = mark(), foot = h('div', 'foot'); this.say.textContent = what; this.say.setAttribute('role', 'status'); foot.append(this.say, h('i', 'spin'));
    this.el.setAttribute('aria-busy', 'true'); this.el.append(this.hint, logo, foot); root.append(this.el); this.pics = new Slides(this.el, 0, () => this.advise());
  }
  private advise() { this.hint.textContent = TIPS[tip++ % TIPS.length](); this.hint.animate({ opacity: [0, 0, 1] }, { duration: 2200 }); }
  done() { this.pics.stop(); this.el.style.opacity = '0'; setTimeout(() => this.el.remove(), 620); }
  /** Stops and says what went wrong. */
  fail(m: string) { this.pics.stop(); this.el.classList.add('bad'); this.el.setAttribute('aria-busy', 'false'); this.say.textContent = m; }
}
