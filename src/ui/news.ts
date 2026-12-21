/** What the home screen says is new. Pictures are in public/news. */
import { btn, h } from './dom';

const NEWS: [string, string, string][] = [
  ['husk', 'Bring Back Husk', 'New co-op mission. Find the red WSU paint on campus. Ships take Husk to Pullman.'],
  ['drop', 'The drop', 'Dive through a storm with jets, helicopters and flying buses, and blast the ships on the way down.'],
  ['suits', 'Husky suits', 'Jet boots and repulsors. Find Husk, carry him home, and catch him if a friend is hit.'],
  ['jobs', 'Campus jobs', 'Real shop fronts on the Ave. Get paid, level up, unlock better shifts.'],
  ['kitchens', 'Co-op kitchens', 'Burgers and pizza with up to four cooks in one kitchen.'],
  ['shifts', 'Odd shifts', 'Mascot, dentist to a giant, goose talks, space pizza and more.'],
  ['barber', 'Husky Cuts', 'Cut and color hair, strand by strand, for tips.'],
  ['football', 'Football', 'Full games at the stadium. Friends can take positions.'],
  ['race', 'Street races', 'Four courses with drifting, items and jumps.'],
  ['pizza', 'Pizza runs', 'Throw pizzas from the car, or from its roof.'],
  ['buses', 'Buses', 'They stop at the stops. Ride them across town.'],
  ['rides', 'Silly rides', 'Couch, hot dog and swan.'],
  ['carry', 'Pick up and throw', 'People, bins, pizza. Nobody gets hurt.'],
  ['pets', 'Pets', 'Adopt one, teach it tricks, bring it along.'],
  ['security', 'Campus security', 'Cause trouble and they come looking.'],
  ['statue', 'Your statue', 'Earn enough and the Quad remembers you.'],
];

export function news(): HTMLElement {
  const a = h('aside', 'news'), list = h('ul'); a.setAttribute('aria-label', 'What is new'); list.tabIndex = 0;
  for (const [id, name, text] of NEWS) { const li = h('li'), i = h('img'); i.src = `${import.meta.env.BASE_URL}news/${id}.webp`; i.alt = ''; i.width = 480; i.height = 270; i.loading = 'lazy'; li.append(i, h('b', '', name), h('span', '', text)); list.append(li); }
  list.append(h('li', 'fix', 'Also: car steering fixed, cars no longer drive through each other, gamepads work in job shifts, smoother crowds.'));
  const head = h('div'), fold = btn('Hide', () => { const off = a.classList.toggle('off'); fold.textContent = off ? 'Show' : 'Hide'; fold.setAttribute('aria-expanded', String(!off)); }, ''); fold.setAttribute('aria-expanded', 'true');
  head.append(h('h2', '', 'What’s new'), fold); a.append(head, list); return a;
}
