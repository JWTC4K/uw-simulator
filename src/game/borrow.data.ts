/** What drivers say when a student asks for their car, and how likely they are to hand it over. No game state in here. */
export interface Reason { id: string; /** What the player says. */ t: string; /** How good it is on its own. */ k: number; /** Finds it in the player's own words. */ w: RegExp }
export const REASONS: Reason[] = [
  { id: 'exam', t: 'My final starts in nine minutes and it is on the other side of campus.', k: .2, w: /\b(exam|final|midterm|test|class|lecture|quiz|late)\b/i },
  { id: 'sick', t: 'My roommate ate dining hall sushi. I need to get them to the clinic.', k: .24, w: /\b(hospital|clinic|sick|emergency|hurt|doctor|er|ill|ambulance|baby|labor)\b/i },
  { id: 'pet', t: 'My cat is at the vet and she only calms down when she sees me.', k: .22, w: /\b(cat|dog|pet|vet|puppy|kitten|goose|hamster|animal)\b/i },
  { id: 'date', t: 'I have a date, and I told them I have a car.', k: .1, w: /\b(date|girlfriend|boyfriend|crush|love|anniversary|wedding|marry)\b/i },
  { id: 'mom', t: 'It is my mother’s birthday, and she thinks I forgot. I forgot.', k: .2, w: /\b(mom|mother|dad|father|grandma|grandmother|grandpa|family|birthday|parents?)\b/i },
  { id: 'gas', t: 'I will bring it back washed, with a full tank.', k: .26, w: /\b(gas|tank|wash|washed|clean|return|bring it back|promise|careful|fuel)\b/i },
  { id: 'job', t: 'I have a job interview, and the bus went past me. The driver waved.', k: .2, w: /\b(job|interview|work|shift|boss|internship|career)\b/i },
  { id: 'huskies', t: 'The Huskies are down by three and I have the lucky foam finger.', k: .1, w: /\b(husky|huskies|dawgs?|game|football|stadium|team|coug)\b/i },
  { id: 'science', t: 'It is for research. I cannot say which kind.', k: .06, w: /\b(research|science|experiment|thesis|study|professor|lab|data)\b/i },
  { id: 'honest', t: 'No reason. I would just really like to drive it.', k: .02, w: /\b(honest|honestly|no reason|just want|fun|cool|joyride)\b/i },
];
export interface Driver { id: string; n: string; /** Rolling down the window: hints at what works. */ hi: string; likes: string[]; hates: string[]; yes: string; no: string }
export const DRIVERS: Driver[] = [
  { id: 'nurse', n: 'Marisol', hi: 'Make it quick, I just got off a double shift at the medical center. What is wrong? Is somebody hurt?', likes: ['sick', 'pet'], hates: ['honest', 'science'], yes: 'Go. Keep them hydrated. Keys are in it.', no: 'I have heard better excuses from people with actual concussions.' },
  { id: 'prof', n: 'Dr. Abernathy', hi: 'If this is about your grade, it is in the syllabus. If it is not, why are you leaning on my car?', likes: ['exam', 'science'], hates: ['date', 'huskies'], yes: 'Very well. Consider this your extension.', no: 'I would give that argument a 2.1.' },
  { id: 'dad', n: 'Gary', hi: 'Hey there, champ! I am visiting my kid. She does not know yet. You need directions?', likes: ['mom', 'gas'], hates: ['honest', 'date'], yes: 'Call your mother. And check the tire pressure! And have fun, champ.', no: 'Sorry, champ. I just had it detailed.' },
  { id: 'fan', n: 'Big Steve', hi: 'GO DAWGS! What do you need? I have got a trunk full of seven layer dip.', likes: ['huskies', 'gas'], hates: ['science'], yes: 'FOR THE TEAM! Do not let the dip get warm!', no: 'That is what a Coug would say.' },
  { id: 'romantic', n: 'Priya', hi: 'Sorry, I was listening to a breakup podcast. Do you believe in soulmates?', likes: ['date', 'pet'], hates: ['science', 'job'], yes: 'Take it. Tell them how you feel. Somebody should.', no: 'My podcast warned me about people like you.' },
  { id: 'boss', n: 'Denise', hi: 'I have four minutes between meetings, and you are using them. Pitch me.', likes: ['job', 'gas'], hates: ['mom', 'huskies'], yes: 'Clear ask, clear value. Approved. Have it back by end of day.', no: 'I am not seeing the return on this. Pass.' },
  { id: 'old', n: 'Walt', hi: 'Class of 1961. This all used to be parking. What can I do for you, kid?', likes: ['honest', 'mom'], hates: ['science', 'exam'], yes: 'Ha! Somebody finally tells an old man the truth. She pulls to the left.', no: 'In my day we made up better stories than that.' },
  { id: 'stoner', n: 'Juniper', hi: 'Whoa. Were you always there? I think this light has been green for a while.', likes: ['science', 'honest', 'pet'], hates: ['job'], yes: 'Cars are, like, a loan from the universe anyway.', no: 'That energy is really square, friend.' },
];
/** A second question, when the first answer nearly worked. */
export const DOUBT = ['I want to believe you. Convince me.', 'Hm. And I get it back in one piece?', 'Say I say yes. What is in it for me?'];
export const PLEDGE: { t: string; k: number; pay?: number }[] = [{ t: 'Here is $40 for the trouble.', k: .3, pay: 40 }, { t: 'You can hold my student ID.', k: .16 }, { t: 'I have never crashed a car. This week.', k: .05 }];
/** What a driver makes of something typed in: the reason it amounts to, and how well it was put. */
export function read(text: string): { id: string; k: number } {
  const t = text.trim(); if (t.length < 4) return { id: '', k: -.2 }; const r = REASONS.filter(r => r.w.test(t)).sort((a, b) => b.k - a.k)[0]; let k = r ? r.k : 0;
  if (t.length > 25) k += .06; if (t.length > 60) k += .04; if (/\b(please|sorry|thank|thanks|would you|could i|may i)\b/i.test(t)) k += .07; if (/\bbecause|since|so that|otherwise\b/i.test(t)) k += .04; if (/\b(steal|stolen|crash|idiot|stupid|shut up|give me|hate|kill|gun|or else|fuck\w*|shit\w*|bitch\w*|dumb\w*)\b/i.test(t)) k -= .4; if (t.length > 6 && t === t.toUpperCase() && /[A-Z]/.test(t)) k -= .08; return { id: r?.id ?? '', k };
}
/** How likely a driver is to say yes, 0 to 1. Every level makes strangers trust the player more. worn: how often this reason was used lately. dear: how attached they are to what they drive. */
export function chance(d: Driver, r: { id: string; k: number }, level: number, worn = 0, dear = 0) { return Math.min(.97, Math.max(.02, .1 + r.k + (d.likes.includes(r.id) ? .3 : d.hates.includes(r.id) ? -.22 : 0) + (level - 1) * .035 - worn * .14 - dear)); }
