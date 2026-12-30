/** What the home screen says is new. Pictures are in public/news. */
import { btn, h } from './dom';

const NEWS: [string, string, string][] = [
  ['storm', 'The big storm', 'It almost never happens. When the sky goes black over campus, lightning picks somebody. You will not stay on campus.'],
  ['crashes', 'Real car crashes', 'Cars bounce, dent and roll over. Hit a bike and its rider goes flying. Get hit yourself and so do you.'],
  ['loop', 'The Loop', 'Light rail under campus. Go down from the street, board and ride.'],
  ['menus', 'New look', 'A live home screen with your own character, new loading screens and menus.'],
  ['udistrict', 'The U District', 'Rebuilt street by street from Pacific to Ravenna. The shop names are real for now. Joke names are coming later.'],
  ['uvillage', 'University Village', 'All 136 shops, the garages and the frog fountain. These names are real for now too, until the joke ones are done.'],
  ['mccarty', 'McCarty Hall', 'Seven floors open. Mind the dogs, the football and the party.'],
  ['odegaard', 'A Seat in Odegaard', 'Three busy floors, about 2,000 students, and a mission to find one chair.'],
  ['suzzallo', 'Suzzallo Library', 'Walk in, climb the Grand Staircase and sit down in the Reading Room.'],
  ['pilchuck', 'Peaks and Professors', 'Hike Mount Pilchuck with a professor, up to the old lookout.'],
  ['costco', 'Costco Club', 'A flying warehouse drops hot dogs on the Quad. Catch them before the geese do.'],
  ['secretcar', 'The garage', 'There is something behind a door on Jefferson Road. It needs four wheels.'],
  ['exteriors', 'Real buildings', 'Campus exteriors rebuilt from photos, with new light, sky and clouds.'],
  ['husk', 'Bring Back Husk', 'Co-op mission. Find the red WSU paint on campus. Ships take Husk to Pullman.'],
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
  ['security', 'Campus security', 'Now five stars. Cause trouble and they come on foot, on wheels and from the air.'],
  ['statue', 'Your statue', 'Earn enough and the Quad remembers you.'],
];

/** One piece of news at a time, with arrows to the others. */
export function news(): HTMLElement {
  const a = h('aside', 'news'), list = h('ul'); a.setAttribute('aria-label', 'What is new'); list.tabIndex = 0;
  for (const [id, name, text] of NEWS) { const li = h('li'), i = h('img'); i.src = `${import.meta.env.BASE_URL}news/${id}.webp`; i.alt = ''; i.width = 480; i.height = 270; i.loading = 'lazy'; li.append(i, h('b', '', name), h('span', '', text)); list.append(li); }
  list.append(h('li', 'fix', 'Also: play on phones and tablets, Drumheller Fountain rebuilt, a new in-game phone, posting your own photos and clips, Lemon scooters and bikes, borrowing cars from drivers, smarter traffic, car steering fixed, cars no longer drive through each other, gamepads work in job shifts, smoother crowds.'));
  const head = h('div'), n = list.children.length, count = h('span', 'cnt'), at = () => Math.round(list.scrollLeft / Math.max(1, list.clientWidth)), say = () => count.textContent = `${at() + 1} of ${n}`, go = (d: number) => list.scrollTo({ left: (at() + d + n) % n * list.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), b = btn('‹', () => go(-1), ''), f = btn('›', () => go(1), ''); b.ariaLabel = 'Previous news'; f.ariaLabel = 'Next news'; list.onscroll = say; count.textContent = `1 of ${n}`;
  head.append(h('h2', '', 'What’s new'), count, b, f); a.append(head, list); return a;
}
