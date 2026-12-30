// The word filter for everything players write. Names may hold no bad words at all. Chat and captions allow swearing, but links,
// contact details and sexual requests turn into ####, and hate speech, threats and telling someone to hurt themselves hide the whole message.
import { DataSet, RegExpMatcher, englishDataset, englishRecommendedTransformers, parseRawPattern, assignIncrementingIds } from 'obscenity';

const HATE = new Set(['nigger', 'faggot', 'fag', 'retard', 'kike', 'chink', 'tranny', 'spic', 'rape', 'dyke', 'paki', 'negro', 'abo', 'coon', 'wetback', 'gook', 'incest', 'pedophile', 'beaner']);
const own = l => ({ blacklistedTerms: assignIncrementingIds(l.split(',').map(s => parseRawPattern(s.trim()))) }), T = englishRecommendedTransformers;
const hateBase = new DataSet().addAll(englishDataset).removePhrasesIf(p => !HATE.has(p.metadata?.originalWord)).build();
// a bar marks the edge of a word, so that ordinary words containing these letters stay readable
const HATE_MORE = own('|niga|,|nigas|,|nigga|,|nigas,|nig|,|nigs|,|niglet,|kyke,|kaffir,|kafir|,|raghead,|towelhead,|sandnig,|zipperhead,|jigaboo,|porchmonkey,|golliwog,|gypo|,|gyppo,|pikey|,|shemale,|troon|,|trany|,|trannie,|fagot,|dike|,|tard|,|tards|,|libtard,|mongoloid,|hitler,|nazi|,|nazis|,|neonazi,|kkk|,|kukluxklan,|rapist|,|rapists|,|raping|,|raped|,|rapes|,|pedo|,|pedos|,|paedo,|molest,|groomer|,|jihadi|,|kys|,|kms|,|killurself,|killyourself,|lynch|,|lynching');
const BAD_MORE = own('bullshit,|horseshit,|dipshit,|shitty,|fuk|,|fuq|,|fck|,|fcking,|phuck,|fking|,|fkn|,|wtf|,|stfu|,|gtfo|,|lmfao|,|mf|,|mfer,|sht|,|bs|,|biatch,|btch,|bish|,|azz|,|asses|,|arse|,|arsehole,|dumas|,|jackass,|badass|,|dik|,|dicks|,|cocks|,|kock|,|cumshot,|jizz,|horny|,|milf|,|dilf|,|nudes|,|nude|,|onlyfans,|pornhub,|xxx|,|hentai,|blowjob,|handjob,|bj|,|rimjob,|thot|,|slutty,|hoe|,|hoes|,|skank|,|prostitute,|twat,|wank|,|wanker,|bollock,|prick|,|douche,|clit|,|vag|,|boobs|,|boobies|,|titties|,|nipple,|cocaine|,|meth|,|heroin|,|puta|,|puto|,|putas|,|pendejo,|cabron|,|maricon,|joto|,|chinga,|verga|,|culero,|mierda,|putain|,|salope|,|merde|,|connard,|scheisse,|hurensohn,|fotze,|cyka|,|blyat|');
// the matcher folds letters written twice into one and digits into letters before it looks, so the lists hold plain spellings
const M = d => new RegExpMatcher({ ...d, ...T }), hate = [M(hateBase), M(HATE_MORE)], bad = [M(englishDataset.build()), M(BAD_MORE)];
/** Said over several words, or in other alphabets. */
const PHRASE = /\b(?:k+i+l+|h+a+n+g+|n+e+c+k+|s+h+o+o+t+|c+u+t+)\s*(?:y+o+u+r+|u+r+|y+o+|y+a+)\s*(?:s+e+l+f+|s+e+l+v+e+s+)|\b(?:go|u should|you should|please|pls|just) die\b|\bend (?:your|ur) life\b|\bwhite (?:power|pride|supremacy)\b|\bheil\b|\bsieg\b|\bgas (?:the|all)\b|\b(?:death to|kill all|i hate|hate all)\s+(?:the\s+|all\s+)?(?:jews?|blacks?|whites?|asians?|muslims?|gays?|trans|mexicans?|immigrants?|indians?|arabs?|christians?|women|foreigners?)\b|\b(?:14\s*88|1488)\b|\bgo back to (?:your|ur) (?:own )?country\b|\b(?:i'?ll|i will|im gonna|i'?m going to|gonna)\s+(?:kill|rape|stab|shoot)\s+(?:you|u|ur|your)\b/i;
const OTHER = /хуй|хуе|пизд|бляд|блят|ебан|ебать|сука|пидор|пидар|нигер|傻[逼屄比]|操你|肏|他妈的|支那|尼哥|くたばれ|死ね|씨발|시발|병신|개새끼|卐|卍|꧅/iu;
const LINK = /(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.|\s*(?:\(dot\)|\[dot\])\s*|\s+dot\s+)(?:com|net|org|gg|io|co|tv|me|xyz|ru|link|app|dev|edu|info|biz|site|online|shop)\b\S*|\S+@\S+\.\S+|\bdiscord\s*[.:]?\s*gg\b\S*|(?:\+?\d[\s().-]*){9,}\d/gi, LINKS = new RegExp(LINK.source, 'i');
// asking for or advertising sexual content is not swearing
const LEWD = /\b(?:nudes?|only\s?fans|porn\w*|hentai|xxx|sexting|dick ?pics?)\b/gi, LEWDS = new RegExp(LEWD.source, 'i');
// words the lists above would catch by mistake; Dick's Drive-In is a Seattle burger place
const FINE = /\b(?:dick'?s(?= (?:drive|burger|fries|on))|moby dick|dickinson|dickens|dickson|cocktails?|peacocks?|hancocks?|cockpits?|cockatoos?|cockroach(?:es)?|shuttlecocks?|woodcocks?|scunthorpe|raccoons?|cocoons?|tycoons?|nigerian?s?|niger|snicker\w*|snigger\w*|spices?|spicy|spiced|grapes?|drapes?|scrapes?|therapists?|cumulative|cumin|cucumbers?|documents?|circumstances?|accumul\w*|essex|sussex|middlesex|analy\w*|canals?|assess\w*|assign\w*|associat\w*|assum\w*|assist\w*|assembl\w*|asset\w*|assert\w*|assort\w*|assur\w*|class\w*|pass\w*|glass\w*|grass\w*|mass\w*|bass\w*|brass\w*|embarrass\w*|ambassador\w*|compass\w*|harass\w*|lass\w*|potassium|titles?|titans?|titanic|institut\w*|constitut\w*|attitudes?|altitudes?|latitudes?|practit\w*|shitake|shiitake|hello|shell\w*|arsenal|arsenic|parse[drs]?|coarse|hoarse|sextant|sextet|unisex|pakistan\w*|about|above|aboard|abort\w*|abolish\w*|aboriginal\w*|pricks? up|prickly|torrent|butter\w*|button\w*|butte|meth(?:od|ane|yl)\w*|heroine?s?(?= (?:of|in|and))|van dyke|retardants?|chinks? in|dikes?(?= (?:broke|wall|road)))\b/gi;
const plain = s => s.normalize('NFKD').replace(/[\p{M}\u200b-\u200f\u2060\ufeff\u00ad]/gu, '');

const any = (m, s) => m.some(q => q.hasMatch(s));
/** Words pulled apart: "f u c k", "f.u.c.k", "fu-ck". Answers with the stretches of text that spell something once the gaps are gone. */
function* spelled(s) {
  for (const m of s.matchAll(/(?<![\p{L}\p{N}])[\p{L}\p{N}@$!](?:[^\p{L}\p{N}]{1,3}[\p{L}\p{N}@$!]){2,}(?![\p{L}\p{N}])/gu)) yield [m.index, m[0].length, m[0].replace(/[^\p{L}\p{N}@$!]/gu, '')];
  for (const m of s.matchAll(/\S+/g)) { const w = m[0].replace(/(?<=\p{L})[^\p{L}\p{N}\s'@$!]+(?=\p{L})/gu, ''); if (w !== m[0]) yield [m.index, m[0].length, w]; }
}
/** Two or three short pieces that make one hateful word together: "ni gger". */
const joined = s => { const w = s.split(/\s+/); for (let i = 0; i < w.length; i++) for (const n of [2, 3]) { const p = w.slice(i, i + n); if (p.length === n && p.every(q => q.length < 6) && any([ROOT], '|' + p.join(''))) return true; } return false; };
const ROOT = new RegExpMatcher({ ...own('nigger,nigga,niger|,faggot,fagot,kike|,chink|,tranny,trany,retard'), ...T });

/** What a piece of text is: 2 hateful or dangerous, 1 contains words to hide, 0 fine. */
export function rate(raw) {
  const s = plain(raw), c = s.replace(FINE, w => 'x'.repeat(w.length)); if (PHRASE.test(s) || OTHER.test(raw) || any(hate, c) || joined(c)) return 2; let k = any(bad, c) ? 1 : 0;
  for (const [, , w] of spelled(c)) { if (any(hate, w) || PHRASE.test(w)) return 2; if (any(bad, w)) k = 1; } return k || LINKS.test(s) ? 1 : 0;
}
/** The text as others may read it. Swearing is allowed here, names are held to rate() === 0. */
export function censor(raw) {
  if (!raw) return ''; if (rate(raw) === 2) return '#'.repeat(Math.min(24, Math.max(4, raw.length))); const s = plain(raw); if (!LINKS.test(s) && !LEWDS.test(s)) return raw;
  const hide = m => m.replace(/\S/g, '#'); return s.replace(LINK, hide).replace(LEWD, hide);
}
/** Remembers someone's last few short messages, so that a word cannot be sent one letter at a time. */
export class Trail {
  constructor() { this.l = []; }
  /** The message as others may read it. */
  add(t, now) {
    const out = censor(t); if (out !== t || t.length > 5) { this.l = []; return out; } this.l = this.l.filter(q => now - q.at < 30000).slice(-11); this.l.push({ t, at: now });
    for (let i = 0; i < this.l.length - 1; i++) { const w = this.l.slice(i).map(q => q.t.replace(/\s/g, '')).join(''); if (rate(w) === 2 && w.length < 24 && this.l.slice(i).every(q => q.t.length < 4)) { this.l = []; return '####'; } } return out;
  }
}
