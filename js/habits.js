// What the last pages have used up: phrases, ways of beginning a sentence, sentences turned round, and each person's own gestures.
// It reads only what was on the page, and goes to the gamemaster and the Writer so that they find something else.
import { splitSentences } from './pcrule.js';
import { COMMON_WORDS, labelOf, nameParts, namesPerson, stems } from './world.js';

const REACH = 8; // pages looked at for phrases
const LONG_REACH = 12; // and for people's habits, because a person isn't on every page
const GESTURES = /\b(?:wipes?|folds?|shrugs?|nods?|leans?|scratch\w*|rubs?|taps?|drums?|tilts?|glances?|sniffs?|coughs?|sighs?|grins?|squints?|adjusts?|tugs?|picks? at|clears? (?:his|her|their) throat|sucks? (?:his|her|their) teeth)\b[^.,;!?]{0,40}/gi;

// ---- Sentences turned round ----

const WAYS = 'down|off|over|out|in|up|away|back|round|around|on|through|past|along|under|across|behind|bang|crash|clack|thump|snap|slam|splash|click|thud';
const GOES = 'goes|go|went|comes|come|came|flies|fly|flew|falls|fall|fell|drops?|dropped|rolls?|rolled|swings?|swung';
const STAYS = 'stays?|stayed|waits?|waited|sits?|sat|lies?|lay|hangs?|hung|stands?|stood|remains?|remained|goes';
const TURNED = new RegExp(`^(?:and\\s+|then\\s+)?(?:(?:${WAYS})(?:\\s+(?:you|he|she|it|they))?\\s+(?:${GOES})\\s+\\p{L}|(?:${WAYS})\\s+(?:it|he|she|they)\\s+(?:${GOES})\\b|(?:${WAYS})\\s+the\\s+\\p{L}+(?:\\s+\\p{L}+)?\\s+(?:goes|go|went|comes|come|came)\\s+(?:the|a|an|his|her|their|your)\\b|there\\s+(?:it|he|she|they)\\s+(?:${STAYS})\\b)`, 'iu');

/** "Down goes the purse", "off come the glasses", "there it stays": the thing that moves comes last, for effect. */
export const turnedRound = (texts) => texts.flatMap(splitSentences).flatMap((s) => s.split(/[;:—–]\s*|,\s+(?=(?:and|then|but)\s)/))
  .map((s) => s.trim().replace(/^but\s+/i, '')).filter((s) => TURNED.test(s));

const prose = (blocks) => blocks.filter((b) => b.kind !== 'npc').map((b) => b.text);

/** What to say to a Writer whose page leans on turned-round sentences, or null. One in a while is fine. */
export function turnedProblem(blocks, log) {
  const now = turnedRound(prose(blocks));
  const before = log.slice(-3).reduce((n, t) => n + turnedRound(prose(t.blocks)).length, 0);
  if (now.length < 2 && !(now.length && before)) return null;
  return `these sentences are turned round for effect; say them the ordinary way, with whoever or whatever acts first: ${now.slice(0, 5).map((s) => `"${s.slice(0, 80)}"`).join(' ')}`;
}

// ---- What each person keeps doing ----

const ORDINARY = new Set(`look take walk stand open close talk come came went back goes going away down through room door hand head eye face time day night little long good well right left
  round nothing behind table light water keep give gave put turn wait stay leave help need lean pull push hold held lift work lay pick move reach step finger arm side voice word mouth
  shoulder foot feet knee chair bench floor wall window edge end corner front inside outside across against between under above below onto towards toward half full small large big old new
  first last next once twice again already without another other each every piece thing bring brought carry carrie find found hear heard watch start stop finish begin begun leaning standing
  sitting holding looking putting taking coming going round off around until while three four five minute moment hour dark white black grey brown red blue green one`.split(/\s+/));

/** A description of how someone talks, without its sample lines. A single word they avoid may stay. */
export const withoutSamples = (voice = '') => voice.replace(/(^|\s)['‘"“](.+?)['’"”](?=\s|$|[.,;])/gu, (all, before, said) => (/[.!?…]$/.test(said) || said.split(/\s+/).length > 2 ? '' : all)).trim();

const POLITE = /^(?:good (?:evening|morning|night|day)|thank you|yes|no|please|all right)$/;
/** What somebody says again and again: a whole short clause, or four words in a row, on two pages or more. */
function catchphrases(m) {
  const on = new Map(); // person -> phrase -> pages
  m.log.slice(-LONG_REACH).forEach((t, i) => {
    for (const b of t.blocks) {
      if (b.kind !== 'npc' || !b.who) continue;
      const mine = on.get(b.who) || on.set(b.who, new Map()).get(b.who);
      const put = (x) => mine.set(x, (mine.get(x) || new Set()).add(i));
      const flat = (s) => s.toLowerCase().replace(/’/g, "'").match(/[\p{L}\p{N}']+/gu) || [];
      for (const clause of b.text.split(/[.!?;:,\n—–…]+/)) { const x = flat(clause); if (x.length >= 2 && x.length <= 4 && !POLITE.test(x.join(' '))) put(x.join(' ')); }
      const all = flat(b.text);
      for (let k = 0; k + 4 <= all.length; k += 1) put(all.slice(k, k + 4).join(' '));
    }
  });
  const names = stems([m.setup.name, ...(m.world?.npcs || []).flatMap((n) => nameParts(n.name))]);
  return (m.world?.npcs || []).flatMap((n) => {
    const out = [];
    for (const [p, pages] of [...(on.get(n.id) || [])].filter(([p, s]) => s.size >= 2 && !stems([p]).every((x) => names.includes(x))).sort((a, b) => b[1].size - a[1].size)) {
      const taken = (o) => o.p.includes(p) || p.includes(o.p) || p.split(' ').slice(1).join(' ') === o.p.split(' ').slice(0, 3).join(' ') || o.p.split(' ').slice(1).join(' ') === p.split(' ').slice(0, 3).join(' ');
      if (out.length < 2 && !out.some(taken)) out.push({ p, n: pages.size });
    }
    return out.map((x) => ({ here: n.at === m.world.at, n: x.n, text: `${labelOf(n)} keeps saying "${x.p}" (${x.n} pages)` }));
  }).sort((a, b) => b.here - a.here || b.n - a.n).slice(0, 6).map((x) => x.text);
}

/** Things that turn up with the same person on page after page: "Mara: apron (4 pages)". What their description says of them counts from the second page. */
function ownHabits(m) {
  const people = (m.world?.npcs || []).map((n) => ({ label: labelOf(n), at: n.at, look: new Set(stems([n.look || ''])), is: (s) => namesPerson(s, n.name) || (!!n.called && s.toLowerCase().includes(n.called.toLowerCase())), where: (s) => firstAt(s, n) }));
  const scene = new Set(stems([m.setup.name, ...(m.world?.npcs || []).flatMap((n) => [...nameParts(n.name), n.called || '']), ...(m.world?.places || []).flatMap((p) => [p.name, ...p.objects])]));
  const on = new Map(); // person -> word -> pages
  m.log.slice(-LONG_REACH).forEach((t, i) => {
    let who = null;
    for (const s of prose(t.blocks).flatMap(splitSentences)) {
      const named = people.filter((p) => p.is(s)).sort((a, b) => a.where(s) - b.where(s))[0];
      if (named) who = named;
      else if (!/\b(?:he|she|his|her|they|their)\b/i.test(s)) who = null;
      if (!who) continue;
      const mine = on.get(who) || on.set(who, new Map()).get(who);
      for (const word of s.toLowerCase().match(/\p{L}{4,}/gu) || []) {
        const x = stems([word])[0];
        if (!COMMON_WORDS.has(x) && !ORDINARY.has(x) && !scene.has(x)) mine.set(x, { word, pages: (mine.get(x)?.pages || new Set()).add(i) });
      }
    }
  });
  const shared = (x) => [...on.values()].filter((words) => words.has(x)).length >= 3;
  return [...on].flatMap(([p, words]) => [...words].filter(([x, { pages }]) => pages.size >= (p.look.has(x) ? 2 : 3) && !shared(x))
    .sort((a, b) => b[1].pages.size - a[1].pages.size).slice(0, 2).map(([, { word, pages }]) => ({ here: p.at === m.world.at, n: pages.size, text: `${p.label}: ${word} (${pages.size} pages)` })))
    .sort((a, b) => b.here - a.here || b.n - a.n).slice(0, 6).map((x) => x.text);
}
function firstAt(s, n) {
  const at = [n.name, ...nameParts(n.name), n.called].filter(Boolean).map((x) => s.toLowerCase().indexOf(x.toLowerCase())).filter((x) => x >= 0);
  return at.length ? Math.min(...at) : Infinity;
}

// ---- Phrases and openings ----

const PLAIN_START = /^(?:the|an?|then|now|not|no|on|in|at|from|behind|under|over|you|your|it|its|he|she|they|his|her|their|this|that|these|those|and|but|there|one|when|if)\b/i;

/** Everything that came up again lately, for the gamemaster and the Writer to rest. */
export function rested(m, max = 20) {
  const pages = m.log.slice(-REACH).map((t) => prose(t.blocks).join('\n'));
  if (pages.length < 2) return [];
  const w = m.world;
  const scene = new Set(stems([m.setup.name, ...(w?.npcs || []).flatMap((n) => nameParts(n.name)), ...(w?.places || []).flatMap((p) => [p.name, ...p.objects])])); // a door has to be called a door
  const telling = (x) => x.length > 3 && !COMMON_WORDS.has(x) && !ORDINARY.has(x.replace(/s$/, ''));
  const on = new Map(); // phrase -> pages it was on
  const starts = new Map();
  const put = (map, phrase, i) => map.set(phrase, (map.get(phrase) || new Set()).add(i));
  pages.forEach((text, i) => {
    for (const s of text.toLowerCase().split(/[.!?;:,\n—–]+/)) {
      const words = s.match(/[\p{L}'’]+/gu) || [];
      for (let k = 0; k + 3 <= words.length; k += 1) {
        const three = words.slice(k, k + 3);
        const own = three.filter(telling);
        if (own.length >= 2 && !own.every((x) => scene.has(x.replace(/s$/, '')))) put(on, three.join(' '), i);
      }
    }
    for (const s of splitSentences(text)) {
      const two = s.match(/[\p{L}'’]+/gu)?.slice(0, 2).join(' ');
      if (two?.includes(' ') && !PLAIN_START.test(two) && !stems([two]).some((x) => scene.has(x))) put(starts, two.toLowerCase(), i);
    }
  });
  const often = (map, least) => [...map].filter(([, s]) => s.size >= least).sort((a, b) => b[1].size - a[1].size || b[0].length - a[0].length).map(([p]) => p);
  const lately = (pages.at(-1).match(GESTURES) || []).map((x) => x.trim().toLowerCase());
  const phrases = [];
  for (const p of [...new Set([...lately.slice(0, 5), ...often(on, 2)])]) if (!phrases.some((o) => o.includes(p) || p.includes(o))) phrases.push(p);
  const round = turnedRound(m.log.slice(-4).flatMap((t) => prose(t.blocks)));
  return [
    ...(round.length ? [`sentences turned round for effect, like "${round.at(-1).slice(0, 60)}": put whoever or whatever acts first`] : []),
    ...catchphrases(m),
    ...ownHabits(m),
    ...often(starts, 3).slice(0, 4).map((x) => `sentences that begin "${x}"`),
    ...phrases,
  ].slice(0, max);
}
