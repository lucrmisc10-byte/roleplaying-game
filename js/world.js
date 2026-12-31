// The world as data: places, people, facts and plots, how to look things up in it, and what may be added to it.
import { badSentences, bluntProblem } from './pcrule.js';

// ---- Time ----

export function minutes(text) {
  const m = /day\s*(\d+)\D+(\d{1,2}):(\d{2})/i.exec(text || '');
  if (!m || +m[2] > 23 || +m[3] > 59) return null;
  return (+m[1] * 24 + +m[2]) * 60 + +m[3];
}

// ---- Dates ----

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH = MONTHS.map((x) => x[0].toUpperCase() + x.slice(1)).join('|');
const DATE = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})\\b(?:,? (\\d{3,4})\\b)?|\\b(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{3,4})\\b)?`, 'g');
const NO_YEAR = 2001; // any year without a 29 February
const datesIn = (text) => [...String(text || '').matchAll(DATE)].map((m) => ({ text: m[0], day: +(m[1] || m[5]), month: MONTHS.indexOf((m[2] || m[4]).toLowerCase()), year: +(m[3] || m[6]) || null })).filter((d) => d.day >= 1 && d.day <= 31);
const dayCount = (d, year) => { const t = new Date(0); t.setUTCFullYear(d.year || year, d.month, d.day); return Math.round(t.getTime() / 86400000); };
/**
 * Which date today is, and which day of the story each date in `texts` is, so that no model has to count.
 * Null dates stay out: without a date for Day 1 there is no calendar. Months are counted as in our own.
 */
export function calendarFor({ setup, world: w }, texts) {
  const first = datesIn(w?.day_1)[0] || datesIn(setup.start)[0];
  if (!first) return {};
  const year = first.year || NO_YEAR;
  const start = dayCount(first, year);
  const days = {};
  for (const d of texts.flatMap((t) => datesIn(typeof t === 'string' ? t : JSON.stringify(t ?? '')))) {
    let n = dayCount(d, year) - start;
    if (!d.year && n < -183) n = dayCount({ ...d, year: year + 1 }) - start; // told in December, "9 January" is still to come
    if (!d.year && n > 183) n = dayCount({ ...d, year: year - 1 }) - start;
    if (Math.abs(n) <= 400) days[d.text] = n >= 0 ? `Day ${n + 1}` : `${-n} days before Day 1`;
  }
  const today = Math.floor((minutes(w?.time) ?? 1440) / 1440);
  const t = new Date((start + today - 1) * 86400000);
  return { calendar: { today: `Day ${today} is ${t.getUTCDate()} ${MONTH.split('|')[t.getUTCMonth()]}`, ...(Object.keys(days).length && { dates: Object.fromEntries(Object.entries(days).slice(0, 60)) }) } };
}

// ---- Words ----

export const COMMON_WORDS = new Set(`the and was were his her hers she him you not are has had but for all any can did get let now one our out own see too two who why yet its make made
  have that this with from they them their then than when what will would should could just only really secretly secret actually know knows known knew been being does doing done
  into over under story turn turns become becomes became there here where which while more most some someone something nobody anyone everyone never always ever also even still very
  much many want wants like tell told say says said think thinks person people character thing things mine myself yourself himself herself because about after before again`.split(/\s+/));
export const stems = (list) => list.join(' ').toLowerCase().replace(/['’]s\b/g, '').match(/\p{L}{3,}/gu)?.map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)) || [];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TITLES = new Set('mr mrs ms miss dr sir old young the of lady lord captain sergeant father mother brother sister aunt uncle doctor professor master king queen'.split(' '));
/** The parts of a name that people use alone: Mara and Fenn, but not Mrs or Old. */
export const nameParts = (name) => (name.match(/[\p{L}'’-]{3,}/gu) || []).filter((p) => /^\p{Lu}/u.test(p) && !TITLES.has(p.toLowerCase()));
const hasWord = (text, x, flags) => !!x && new RegExp(`(?<![\\p{L}\\p{N}])${escape(x)}(?![\\p{L}\\p{N}])`, `u${flags}`).test(text);
/** Whether a text uses a name, whole or in part. Players type names in small letters, so their text is read loosely. */
export const namesPerson = (text, name, { loose = false } = {}) => hasWord(text, name, 'i') || nameParts(name).some((p) => hasWord(text, p, loose ? 'i' : ''));
export const namesPlace = (text, name) => hasWord(text, name.replace(/^the\s+/i, ''), 'i');

// ---- Looking things up ----

export const AWAY = 'away'; // somewhere beyond the places this story knows
const find = (list, which) => {
  const t = String(which || '').trim().toLowerCase();
  return list.find((x) => x.id.toLowerCase() === t) || list.find((x) => x.name.toLowerCase() === t);
};
export const personOf = (w, who) => find(w.npcs, who);
export const placeOf = (w, which) => find(w.places, which);
export const here = (w) => placeOf(w, w.at);
export const present = (w) => w.npcs.filter((n) => n.at === w.at);
/** Whether a page has shown this person where the PC is now, since the PC came here. */
export const shownHere = ({ log, world: w }, n) => {
  const blocks = log.slice(Math.min(w.since || 0, log.length - 1)).flatMap((t) => t.blocks);
  const text = blocks.map((b) => b.text).join('\n');
  const telling = [...new Set(stems([n.called || '']))].filter((x) => !COMMON_WORDS.has(x));
  const said = new Set(stems([text]));
  return blocks.some((b) => b.who === n.id) || namesPerson(text, n.name) || (telling.length > 0 && telling.filter((x) => said.has(x)).length >= Math.min(2, telling.length));
};
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** What the player sees them called: their name once it has been heard, and before that a steady description. */
export const labelOf = (n) => (n.pc_knows_name === false && n.called ? capital(n.called) : n.known_as || n.name);

// ---- Names, and what the PC knows of them ----

const PAPER = '(?:letter|page|sheet|paper|note|sign|signboard|label|list|ledger|book|card|notice|envelope|line|entry|front|back|cover|plaque|stone|map|poster|writing|ink|hand|heading|signature|inscription)s?';
const ON_IT = "(?:(?:on|in|at|of|under|over|above|beneath|below)\\s+(?:[\\p{L}'’-]+\\s+){1,5}?)?";
const FROM_HERE = new RegExp(`:(?=\\s|$)|\\b${PAPER}\\s+${ON_IT}(?:reads?|says?|names?|lists?|gives?|bears?|goes on|adds?)\\b|\\bnames?\\s+${ON_IT}(?:is|are)\\b`, 'iu');
const MARKED = /\b(?:signed|addressed|written|painted|carved|stamped|printed|inked|scratched|headed|engraved|stitched|marked|lettered|chalked)\b[^.!?…]*/giu;
/**
 * A text with everything set aside that is read or quoted in it: a letter, a list, a sign, words between quotation marks.
 * What a document says is never changed and never counts as the story's own voice. Too much set aside is better than too little.
 */
export function setAside(text) {
  const kept = [];
  const keep = (x) => `\u0001${kept.push(x) - 1}\u0001`;
  let out = text.replace(/["“”«»„][^"“”«»„]*["“”«»„]?/g, keep);
  const m = FROM_HERE.exec(out);
  const at = m ? m.index + m[0].length : out.length;
  if (at < out.length) out = out.slice(0, at) + keep(out.slice(at));
  out = out.replace(MARKED, keep).replace(/(?<![\p{L}\p{N}])\p{Lu}\.\s?\p{Lu}[\p{L}'’-]+/gu, keep); // "F. Selwyn" is how a list writes it
  const back = (s) => { let t = s; while (/\u0001\d+\u0001/.test(t)) t = t.replace(/\u0001(\d+)\u0001/g, (_, i) => kept[i]); return t; };
  return { open: out, written: kept.join('\n').replace(/\u0001\d+\u0001/g, ' '), back };
}
const partsOf = (n) => { const p = nameParts(n.name); return p.length ? p : [n.name]; };
const knownParts = (n) => (n.pc_knows_name === false ? [] : n.known_as ? partsOf(n).filter((p) => hasWord(n.known_as, p, '')) : partsOf(n));
/** Somebody is spoken to or pointed out by this name, so it is clear who it belongs to. */
const pointsOut = (text, p) => {
  const name = `(?:\\p{L}+\\.?\\s+){0,2}${escape(p)}`;
  return new RegExp(`(?:,\\s+|^)${name}(?=,)|,\\s+${name}(?=[.!?…]|$)|\\b(?:this is|that is|that['’]s|name is|name['’]s|meet|I['’]m|I am|here is|here['’]s|here comes)\\s+${name}(?![\\p{L}])`, 'iu').test(text);
};
/**
 * A name is known once somebody has said it aloud, or the player has written it, and only as much of it as was said.
 * heard: [{ who, text }]. read: what the pages have shown in writing. A name that stands there doesn't say whom it belongs to,
 * so it counts only when its owner says it or somebody uses it to them.
 */
export function meetNames(w, { heard = [], written = '', read = '' }) {
  for (const n of w.npcs) {
    if (n.pc_knows_name !== false && !n.known_as) continue;
    const all = partsOf(n);
    const had = knownParts(n);
    const said = (p) => {
      const onPaper = hasWord(read, p, '');
      return heard.some((h) => hasWord(h.text, p, '') && (!onPaper || h.who === n.id || pointsOut(h.text, p))) || (!onPaper && hasWord(written, p, 'i'));
    };
    const now = all.filter((p) => had.includes(p) || said(p));
    // A family name that two people share says nothing about either.
    if (!now.length || (now.length < all.length && now.every((p) => w.npcs.some((x) => x !== n && partsOf(x).includes(p))))) continue;
    n.pc_knows_name = true;
    if (now.length === all.length) delete n.known_as; else n.known_as = now.join(' ');
  }
}
/**
 * Narration with nobody named before their name is known, or by more of it than was said.
 * Only for the people in `there`, if it is given, and never inside something read or quoted. Names in `leave` stay too.
 */
export function withoutNames(w, text, { there = null, leave = '' } = {}) {
  const { open, back } = setAside(text);
  let out = open;
  for (const n of w.npcs) {
    const label = n.pc_knows_name === false ? n.called : n.known_as;
    if (!label || (there && !there.has(n.id))) continue;
    const had = knownParts(n);
    const others = new Set(w.npcs.filter((x) => x !== n).flatMap(knownParts));
    const parts = partsOf(n).filter((p) => !had.includes(p) && !others.has(p) && !hasWord(leave, p, ''));
    if (!parts.length) continue;
    for (const x of [...(hasWord(leave, n.name, '') ? [] : [n.name]), ...parts]) {
      out = out.replace(new RegExp(`(^|[.!?…]\\s+|)(?<![\\p{L}\\p{N}])${escape(x)}(?![\\p{L}\\p{N}])`, 'gu'), (_, start, at) => (!start && at > 0 ? label : start + capital(label)));
    }
  }
  return back(out);
}
export const idOf = (w, who) => personOf(w, who)?.id || String(who || '').trim().toLowerCase();
/** The id of a place, "away", or null if there is no such place. */
export const spot = (w, which) => (String(which || '').trim().toLowerCase() === AWAY ? AWAY : placeOf(w, which)?.id || null);
export const openThreads = (w) => w.threads.filter((t) => !t.closed);
/** Every step of an open plot whose time has come. */
export const stepsDue = (w) => openThreads(w).flatMap((t) => t.steps
  .filter((s) => !t.done.includes(s.id) && minutes(s.at) <= minutes(w.time)).map((s) => ({ plot: t.id, ...s })));

export const secretsOf = (world, extra = []) => [
  ...world.facts.filter((f) => !f.in_the_open).map((f) => f.truth),
  ...world.npcs.flatMap((n) => [n.hidden, n.lie, n.truth, n.keeps]),
  ...extra,
].filter(Boolean);
/** What points at a secret without being one: signs, and what is about to happen. A title or a label may not lean on these either. */
export const hintsOf = (w) => [...w.facts.filter((f) => !f.in_the_open).flatMap((f) => f.signs || []), w.trouble || '', ...(w.threads || []).flatMap((t) => [t.question, ...t.steps.map((s) => s.event)])].filter(Boolean);

// ---- What is wrong with something new ----

const RESERVED = ['world', 'body', 'pc', AWAY];
const badId = (id) => !id.trim() || RESERVED.includes(id.trim().toLowerCase());

export function personProblem(p, pcName) {
  if (badId(p.id)) return 'each character needs an id of their own';
  if (!p.name.trim() || p.name.trim().toLowerCase() === pcName.trim().toLowerCase()) return "each character needs a name that isn't the PC's";
  if (!p.called.trim() || namesPerson(p.called, p.name)) return `${p.id}: called must say who they are without their name, like "the woman at the oven"`;
  if (!p.look.trim() || !p.truth.trim()) return `${p.id} needs a look and a truth`;
  if (p.honest ? p.lie : !p.lie) return `${p.id}: an honest character has lie null, and a lying one has a lie`;
  return null;
}
export function placeProblem(p) {
  if (badId(p.id)) return 'each place needs an id of its own';
  if (!p.name.trim() || !p.look.trim()) return `place ${p.id} needs a name and a look`;
  return null;
}
export function factProblem(f) {
  if (!f.id.trim() || !f.truth.trim()) return 'each fact needs an id and a truth';
  if (!f.in_the_open && f.signs.length < 2) return 'each hidden fact needs at least two signs';
  return null;
}
export function threadProblem(t) {
  if (!t.id.trim() || !t.question.trim()) return 'each plot needs an id and a question';
  if (!t.steps.length || t.steps.length > 4) return `plot ${t.id} needs 1 to 4 steps`;
  if (t.steps.some((s) => !s.id.trim() || minutes(s.at) === null)) return `each step of plot ${t.id} needs an id and a time like "Day 1, 21:00"`;
  return null;
}
/** The same thing in nearly the same words. Different numbers make it a different thing. */
export function alike(a, b) {
  const numbers = (s) => (s.match(/\d+/g) || []).join(' ');
  if (numbers(a) !== numbers(b)) return false;
  const [x, y] = [new Set(stems([a])), new Set(stems([b]))];
  if (!x.size || !y.size) return a.trim() === b.trim();
  const both = [...x].filter((w) => y.has(w)).length;
  return both / (x.size + y.size - both) >= 0.75;
}
/** Two things with the same id or name would be mistaken for each other. */
export const twice = (list) => ['id', 'name'].some((k) => k in (list[0] || {}) && new Set(list.map((x) => x[k].trim().toLowerCase())).size !== list.length);

/** Text the player can read in the journal: no secret, and nothing that thinks or acts for the PC. */
export function publicProblem(texts, leaks, ctx) {
  if (texts.some(leaks)) return 'repeats a secret, and the player can read it';
  if (texts.some((t) => badSentences(t, { ...ctx, kind: 'event' }, bluntProblem).length)) return "speaks, thinks, feels or acts for the player's character";
  return null;
}
export const placeTexts = (p) => [p.name, p.look, ...p.objects];

// ---- Changing it ----

export const newPerson = (p) => ({ ...p, id: p.id.trim(), name: p.name.trim(), hidden: '', cause: 'none', thinks_of_pc: p.wrong_about_pc, remember: [] });

/** A new plot, or fresh steps for one that is running. What has already happened stays as it was. */
export function setThread(w, t, main = false) {
  const id = t.id.trim();
  const old = w.threads.find((x) => x.id.toLowerCase() === id.toLowerCase());
  const past = old ? old.steps.filter((s) => old.done.includes(s.id)) : [];
  const taken = new Set(w.threads.flatMap((x) => (x === old ? past : x.steps)).map((s) => s.id));
  const steps = t.steps.map((s) => {
    let sid = s.id.trim();
    if (taken.has(sid)) sid = `${id}.${sid}`; // models like to start every plot at s1
    while (taken.has(sid)) sid += 'x';
    taken.add(sid);
    return { ...s, id: sid };
  });
  const next = { ...t, id: old?.id || id, main: old?.main ?? main, steps: [...past, ...steps], done: old?.done || [], closed: null };
  if (old) w.threads[w.threads.indexOf(old)] = next;
  else w.threads.push(next);
}

/** Put a place in, or change a known one. */
export function setPlace(w, p) {
  const old = placeOf(w, p.id);
  const next = { ...p, id: old?.id || p.id.trim(), name: p.name.trim(), near: [...(old?.near || []), ...p.near], pc_knows: !!(old?.pc_knows || p.pc_knows) };
  if (old) w.places[w.places.indexOf(old)] = next;
  else w.places.push(next);
}
/** Nearness goes both ways, and only between places that exist. */
export function joinPlaces(w) {
  for (const p of w.places) p.near = [...new Set(p.near.map((x) => placeOf(w, x)?.id))].filter((x) => x && x !== p.id);
  for (const p of w.places) for (const x of p.near) { const other = placeOf(w, x); if (!other.near.includes(p.id)) other.near.push(p.id); }
}

// ---- Stories from the first version ----

function oldWorld(w) {
  if (!w || w.places) return w;
  const { place, thread, stepsDone, npcs, ...rest } = w;
  return {
    ...rest,
    at: 'start',
    places: [{ id: 'start', near: [], pc_knows: true, ...place }],
    npcs: npcs.map(({ present: isHere, ...n }) => ({ ties: '', ...n, at: isHere ? 'start' : AWAY })),
    threads: [{ id: 'main', touches: '', ...thread, main: true, done: stepsDone || [], closed: null }],
  };
}
/** One place and one plot become the shapes used now. Nothing that happened is changed. */
export function upgradeWorlds(story) {
  const next = { ...story, world: oldWorld(story.world) };
  if (next.turn?.before) next.turn = { ...next.turn, before: { ...next.turn.before, world: oldWorld(next.turn.before.world) } };
  return next;
}
