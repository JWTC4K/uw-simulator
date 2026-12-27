/** Buildings on University Way NE ("the Ave") and around it whose fronts are modelled piece by piece in ave.ts, with the facade type the survey should use for storey heights. The shops themselves are in ud/fronts.ts. */
export type Dir = 'E' | 'W' | 'N' | 'S';
export interface Spec { s?: string; f?: number; x?: string }
/** Lettering colours. The order is the order of FG in materials.ts. */
export const WH = 1, BK = 2, YE = 3, RE = 4, GO = 5, TE = 6, PI = 7, PU = 8, GR = 9, BL = 10, OR = 11;

export const AVE: Record<number, Spec> = {
  3864: { s: 'panel' }, 2722: { s: 'store' }, 2721: { s: 'store' }, 2718: { s: 'brick' }, 4180: { s: 'brick' }, 2715: { s: 'brick' },
  2727: { s: 'brickmod' }, 2729: { s: 'panel' }, 46: { s: 'store' }, 47: { s: 'store' }, 137: { s: 'store' }, 136: { s: 'brick' },
  138: { s: 'store' }, 133: { s: 'panel' }, 134: { s: 'ribbon' }, 130: { s: 'panel' }, 131: { s: 'stone', f: 2, x: 'bank' }, 122: { s: 'brick' },
  124: { s: 'store' }, 128: { s: 'brick' }, 126: { s: 'panel' }, 125: { s: 'fins', x: 'books' }, 121: { s: 'store' }, 116: { s: 'brick' },
  2202: { s: 'concrete', f: 1, x: 'post' }, 3873: { s: 'brick' }, 2201: { s: 'store' }, 3928: { s: 'store' }, 3916: { s: 'store', x: 'hmart' }, 2207: { s: 'store' },
  2205: { s: 'brickold', f: 3 }, 3885: { s: 'store' }, 3879: { s: 'store' }, 2197: { s: 'blank', x: 'chapel' }, 3884: { s: 'store', x: 'solstice' }, 3883: { s: 'store' },
  2198: { s: 'brick' }, 108: { s: 'store' }, 2079: { s: 'store', f: 3, x: 'inn' }, 159: { s: 'store' }, 4302: { s: 'store' }, 4303: { s: 'brick' },
  4304: { s: 'panel' }, 4305: { s: 'panel' }, 4306: { s: 'store' }, 2720: { s: 'panel' }, 37: { s: 'store' }, 146: { s: 'brick' },
  151: { s: 'brick' }, 143: { s: 'store' }, 144: { s: 'store' }, 139: { s: 'store', x: 'tudor' }, 145: { s: 'store' }, 149: { s: 'store' },
  141: { s: 'store' }, 148: { s: 'panel' }, 142: { s: 'brick' }, 140: { s: 'stone', f: 2 }, 120: { s: 'store' }, 114: { s: 'store' },
  123: { s: 'brick' }, 112: { s: 'store' }, 113: { s: 'store', x: 'varsity' }, 111: { s: 'store' }, 115: { s: 'store' }, 119: { s: 'brickmod' },
  117: { s: 'store' }, 110: { s: 'store' }, 2203: { s: 'store' }, 2206: { s: 'store' }, 2208: { s: 'store' }, 3875: { s: 'store' },
  3874: { s: 'panel' }, 3877: { s: 'store' }, 3876: { s: 'store' }, 2204: { s: 'store' }, 2187: { s: 'store' }, 3882: { s: 'brick' },
  3878: { s: 'brick' }, 3880: { s: 'store' }, 107: { s: 'store' }, 106: { s: 'store' }, 105: { s: 'store' }, 3871: { s: 'brickmod', x: 'jones' },
  118: { s: 'brick', f: 3, x: 'neptune' }, 2241: { s: 'ribbonc', x: 'graduate' }, 2106: { s: 'precast' }, 2200: { s: 'brick' },
};

/** Every sign text once, in a fixed order both threads agree on, each with its typeface. */
export const AVE_TEXT: { n: string; f: number }[] = [];
const IDX = new Map<string, number>();
export const text = (n: string, f = -1) => { const k = n + '|' + f; let i = IDX.get(k); if (i === undefined) { i = AVE_TEXT.length; IDX.set(k, i); AVE_TEXT.push({ n, f }); } return i; };
/** Lettering on the landmark fronts. */
export const T = {
  varsity: text('VARSITY', 0), now1: text('NOW SHOWING', 3), now2: text('$5 STUDENT TUESDAYS', 3), now3: text('MIDNIGHT MOVIE SAT', 3), hmart: text('H MART', 5), asian: text('ASIAN SUPERMARKET', 3), ubook: text('University Book Store', 1),
  post: text('UNITED STATES POST OFFICE  SEATTLE WASHINGTON', 3), post2: text('UNIVERSITY STATION 98105', 3), chapel: text('Chapel on the Ave', 1), bank: text('UNIVERSITY STATE BANK', 1), jones: text('JONES PLAYHOUSE', 3), neptune: text('NEPTUNE', 5), live: text('LIVE TONIGHT  DOORS 7PM', 4),
  loop: text('THE LOOP', 5), udist: text('U District', 5), uwst: text('Univ of Washington', 3), loopud: text('THE LOOP - U DISTRICT', 3), loopuw: text('THE LOOP - UNIVERSITY OF WASHINGTON', 3), grad: text('GRADUATE', 3),
};
