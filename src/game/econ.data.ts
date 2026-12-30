/** Every price, pay, XP amount and unlock in the game, in one place. Money is in dollars, XP in points.
 * Pairs are [first time, every time after]: the first time anything is done pays much more than repeats. */

/** Money a new character starts with. */
export const START_MONEY = 60;

/** Total XP needed to reach each level: LEVELS[0] is level 1. */
export const LEVELS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, 4000, 5000, 6200, 7600, 9200, 11000, 13000, 15500, 18500, 22000];

/** XP for each kind of thing done. Crime never gives XP. */
export const XP = {
  place: [25, 0], duck: [15, 0], trick: [10, 1],
  race: [60, 15], raceWin: [150, 40],
  chessWin: [120, 30], chessDraw: [40, 10], chessLoss: [20, 5],
  mogWin: [100, 25], mogLoss: [20, 5],
  gubby: [300, 60], husk: [250, 0], bob: [300, 0], jerimiah: [400, 0], rainier: [400, 80], pilchuck: [500, 100], costco: [350, 70], wsu: [600, 150], ode: [350, 80], mars: [700, 200],
  job: [80, 25], help: [40, 10],
} as const satisfies Record<string, readonly [number, number]>;
export type XpKind = keyof typeof XP;

/** Money paid for each kind of thing done. */
export const PAY = {
  raceWin: [80, 25], race: [20, 5],
  chessWin: [30, 8],
  mogWin: [50, 15],
  gubby: [250, 60], husk: [150, 0], bob: [200, 0], jerimiah: [300, 0], rainier: [400, 90], pilchuck: [400, 90], costco: [200, 50], wsu: [600, 150], ode: [250, 60], mars: [700, 200],
  help: [25, 10],
} as const satisfies Record<string, readonly [number, number]>;
export type PayKind = keyof typeof PAY;

/** Campus security: fine for getting caught at 0 to 5 stars, and the share of the wallet that goes on top (never takes more than you have). */
export const FINE = [0, 40, 120, 300, 750, 1500], FINE_CUT = [0, 0, .02, .05, .1, .15];
/** One parking ticket that lands on you at five stars. */
export const TICKET = 20;
/** Your nemesis officer's rank after each time they catch you. */
export const NEMESIS_RANKS = ['Officer', 'Senior Officer', 'Sergeant', 'Lieutenant', 'Captain', 'Deputy Chief', 'Chief', 'Supreme Chief of Campus Justice'];

/** Jobs, unlocked in order: each needs its level and one shift of the job before it. pay: dollars per point of score; tip: extra for a score of good or more; at: where the shift starts (on The Ave). */
export interface Job { id: string; n: string; place: string; lvl: number; pay: number; base: number; good: number; tip: number; at: [number, number]; /** Its front on the Ave: x and z of the middle of the wall, width in metres, and 1 when the wall faces east, -1 west. */ shop: [number, number, number, 1 | -1] }
export const JOBS: Job[] = [
  { id: 'burger', n: 'Burger cook', place: "Rick's Drive-Thru", lvl: 1, base: 30, pay: 4, good: 24, tip: 40, at: [-564.2, -144.4], shop: [-562.5, -141, 9.2, -1] },
  { id: 'pizza', n: 'Pizza cook', place: 'Pagliacheese Pizza', lvl: 2, base: 40, pay: 6, good: 18, tip: 55, at: [-564.7, -82.5], shop: [-563, -78.9, 9.6, -1] },
  { id: 'qa', n: 'Video game playtester', place: 'Bungle Games QA Lab', lvl: 3, base: 18, pay: 3, good: 11, tip: 30, at: [-580.5, 40.8], shop: [-582.2, 44.1, 9.1, 1] },
  { id: 'line', n: 'Professional line stander', place: 'Queue Pros Inc.', lvl: 4, base: 22, pay: 2, good: 16, tip: 35, at: [-561.3, -403.5], shop: [-559.6, -400, 9.4, -1] },
  { id: 'goose', n: 'Goose negotiator', place: 'Honk & Partners Mediation', lvl: 5, base: 26, pay: 4, good: 10, tip: 45, at: [-559.9, -483.7], shop: [-558.2, -480.3, 9.1, -1] },
  { id: 'mascot', n: 'Mascot stunt double', place: 'Dubs Stunt Department', lvl: 6, base: 30, pay: 1.5, good: 35, tip: 55, at: [-560.8, -446.9], shop: [-559.1, -443.5, 9.2, -1] },
  { id: 'parking', n: 'Parking enforcement', place: 'Campus Parking Fines Division', lvl: 7, base: 34, pay: 5, good: 11, tip: 60, at: [-575.2, -588.2], shop: [-576.9, -583.9, 11.1, 1] },
  { id: 'dentist', n: 'Dentist for a Colossal Giant', place: 'Titan Smiles Dental', lvl: 8, base: 40, pay: 4, good: 18, tip: 75, at: [-576.9, -694.2], shop: [-578.6, -690.8, 9.3, 1] },
  { id: 'space', n: 'Pizza delivery to space', place: 'Pagliacheese Orbital', lvl: 9, base: 50, pay: 4, good: 18, tip: 100, at: [-561.1, -726.0], shop: [-559.4, -723.5, 7.5, -1] },
];
/** Kitchen shifts of three minutes. pay: dollars per point; share: how much less a point is worth to each for every extra cook (the crew makes more points, and everyone is paid); tip: for reaching the goal in server/kitchen.js; xp: on top of a normal job shift. */
/** Football at Husky Stadium. td and int are paid for each one you made yourself, win or lose. */
export const FOOT_PAY = { win: 400, lose: 60, td: 40, int: 50, xp: 150, xpLoss: 50 };
export const KITCHEN_PAY = { burger: { base: 30, pay: 4, share: .5, tip: 40, xp: 40 }, pizza: { base: 40, pay: 6, share: .5, tip: 55, xp: 50 } };
/** The Quad barbershop. xp: for a finished haircut on a student. tip: added above this score. house: what the house barber takes on top of the price, as a share. tonic: growing it all back. */
export const BARBER = { xp: 30, tip: .5, good: .86, house: .6, tonic: 15 };
/** Pizza runs: dollars for each delivery, for delivering everything, for each second left over, and how much more with a friend on the roof. xp: for each delivery. */
export const PIZZA_PAY = { each: 9, all: 15, second: .25, two: 1.5, xp: 10 };
/** Seconds in one shift. */
export const SHIFT = 45;

/** Respraying a car you own. */
export const RESPRAY = 60;

/** Things to buy. lvl is the level that allows it; money pays for it. */
export interface Item { id: string; n: string; kind: 'scooter' | 'car' | 'tune' | 'pet' | 'outfit' | 'silly'; price: number; lvl: number; note?: string; /** For cars: the model (CARS in vehicles/models.ts) and paint index. */ car?: [string, number]; /** Not for sale and not mentioned anywhere: see mission/secret.ts. */ secret?: boolean }
export const SHOP: Item[] = [
  { id: 'horn-duck', n: 'Rubber duck horn', kind: 'scooter', price: 25, lvl: 1, note: 'Your Lemon scooter quacks' },
  { id: 'paint-purple', n: 'Purple scooter paint', kind: 'scooter', price: 40, lvl: 1, note: 'Any Lemon you ride turns purple' },
  { id: 'foam-finger', n: 'Giant foam finger', kind: 'silly', price: 15, lvl: 1, note: 'Worn on your right hand' },
  { id: 'speed-1', n: 'Lemon tune-up: speed I', kind: 'scooter', price: 120, lvl: 2, note: '+8% top speed' },
  { id: 'trail-sparks', n: 'Spark trail', kind: 'scooter', price: 90, lvl: 2, note: 'Sparks off the back wheel' },
  { id: 'hoodie-gold', n: 'Gold hoodie', kind: 'outfit', price: 60, lvl: 2, note: 'Hood down, front pocket' },
  { id: 'boost-1', n: 'Lemon boost I', kind: 'scooter', price: 200, lvl: 3, note: 'Drift boosts hit harder' },
  { id: 'pet-crow', n: 'Pet crow', kind: 'pet', price: 150, lvl: 3, note: 'Follows you and steals fries' },
  { id: 'drift-1', n: 'Lemon drift grip I', kind: 'scooter', price: 180, lvl: 4, note: 'Hold tighter drifts' },
  { id: 'hat-duck', n: 'Duck hat', kind: 'silly', price: 45, lvl: 4, note: 'A duck. On your head.' },
  { id: 'car-hatch', n: 'Hondo Civet hatchback (used)', kind: 'car', price: 2400, lvl: 5, car: ['hatch', 5] },
  { id: 'speed-2', n: 'Lemon tune-up: speed II', kind: 'scooter', price: 450, lvl: 6, note: '+16% top speed' },
  { id: 'pet-corgi', n: 'Corgi', kind: 'pet', price: 600, lvl: 6, note: 'Follows you and learns tricks' },
  { id: 'trail-rainbow', n: 'Rainbow trail', kind: 'scooter', price: 300, lvl: 7, note: 'Six stripes behind your scooter' },
  { id: 'car-wagon', n: 'Subaroo Outbeck', kind: 'car', price: 6500, lvl: 8, car: ['wagon', 6] },
  { id: 'suit-husky', n: 'Husky mascot suit', kind: 'outfit', price: 800, lvl: 9, note: 'You are the mascot now' },
  { id: 'car-sport', n: 'Teslo Modal 3', kind: 'car', price: 18000, lvl: 12, car: ['sedan2', 1] },
  { id: 'car-horn', n: 'Fanfare car horn', kind: 'tune', price: 90, lvl: 5, note: 'For every car you own' },
  { id: 'car-tires', n: 'Sticky tires', kind: 'tune', price: 500, lvl: 6, note: 'Your cars turn harder' },
  { id: 'car-engine', n: 'Bigger motor', kind: 'tune', price: 900, lvl: 7, note: 'Your cars: +20% top speed' },
  { id: 'car-hydro', n: 'Hydraulics', kind: 'tune', price: 1200, lvl: 9, note: 'The backflip key makes your cars hop' },
  { id: 'car-couch', n: 'Motorized couch', kind: 'car', price: 5000, lvl: 10, car: ['couch', 0], note: 'Seats three. Steers like one.' },
  { id: 'car-hotdog', n: 'Hot dog car', kind: 'car', price: 12000, lvl: 13, car: ['hotdog', 0], note: 'Mustard included' },
  { id: 'car-uwfm', n: 'UWFM 5', kind: 'car', price: 0, lvl: 0, car: ['uwfm', 0], note: 'Hold sprint for more. Hold the handbrake in a corner, let go for a boost. Walls are roads', secret: true },
  { id: 'car-swan', n: 'Swan boat with wheels', kind: 'car', price: 15000, lvl: 15, car: ['swan', 0], note: 'Never touched water' },
];

/** Other things a level allows, besides shop items. Jobs and missions add theirs here as they arrive. */
export const UNLOCKS: { lvl: number; n: string }[] = [];
/** The level each errand and time trial needs. Anything not listed is open from the start. */
export const MISSIONS: Record<string, { lvl: number; n: string }> = {
  husk: { lvl: 1, n: "Husk's ball" }, bob: { lvl: 2, n: 'Help Bob recruit' }, jer: { lvl: 3, n: 'Jerimiah, locked out' },
  ave: { lvl: 1, n: 'Time trial: The Ave Sprint' }, stevens: { lvl: 2, n: 'Time trial: Stevens Way' }, uvillage: { lvl: 4, n: 'Time trial: U Village Dash' }, stadium: { lvl: 6, n: 'Time trial: Husky Stadium Run' },
};
for (const k in MISSIONS) if (MISSIONS[k].lvl > 1) UNLOCKS.push(MISSIONS[k]);
for (const j of JOBS) UNLOCKS.push({ lvl: j.lvl, n: `Job: ${j.n} at ${j.place}` });

/** What becomes allowed at level n. */
export const unlocksAt = (n: number) => [...SHOP.filter(i => i.lvl === n && !i.secret).map(i => i.n), ...UNLOCKS.filter(u => u.lvl === n).map(u => u.n)];
/** The level reached with xp points. */
export const levelOf = (xp: number) => { let l = 1; while (l < LEVELS.length && xp >= LEVELS[l]) l++; return l; };
