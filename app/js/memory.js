// What the story remembers. Three rules hold here:
// 1. Every finished turn reaches the gamemaster word for word or inside a chapter. None is ever in neither.
// 2. Chapters and notes are made only from what the player saw, so the journal may show all of them.
// 3. The full log is never cut. Chapters are what the gamemaster reads instead of it.
import { recapProblem, splitSentences } from './pcrule.js';
import { COMMON_WORDS, here, labelOf, meetNames, minutes, namesPerson, namesPlace, nameParts, placeOf, present, setAside, stems, stepsDue, withoutNames } from './world.js';

export const WORD_FOR_WORD = 12; // at least this many of the newest turns are never summed up
const CHAPTER = 6; // a chapter is made once this many turns are older than that
const BIG_CHAPTER = 10; // when there is a lot to catch up on
const NOTES_GIVEN = 8;

export const newMemory = () => ({
  chapters: [], // { from, to, when, summary, matters }: turns from..to-1. The player reads these.
  folds: [], // the oldest chapters put together for a model with little room. Only the gamemaster reads these.
  // What the Keeper added about each, by id. `lasting` is what must never be dropped about someone, and `vows` what the PC has given their word on.
  notes: { people: {}, places: {}, lore: {}, lasting: {}, vows: [] },
  known: { people: {}, places: {} }, // who and what the PC has met, as they were when last seen
});

// ---- Turns as the player saw them ----

const FIELD = { say: 'player_says', do: 'player_does', cheat: 'cheat_direction' };
/** The buttons that move the story without the PC doing anything. `label` is what the page shows. */
export const MOVES_ON = {
  wait: { label: () => 'The story goes on', says: () => 'The PC does nothing new. The people here and the world go on with what they are doing.' },
  event: { label: () => 'Something happens', says: () => 'The PC does nothing new. Something happens now that changes the situation. It comes out of what is already in the story: something that is due, or someone who acts on what they want.' },
  pass: {
    label: (until) => ({ evening: 'Time passes until evening', morning: 'Time passes until morning', days: 'A few days pass' }[until]),
    says: (until) => `The PC lets time pass: ${{ evening: 'until this evening', morning: 'until the next morning', days: 'two to four days' }[until]}. Tell that stretch in one page: what went on around them, who came and went, what has changed. The PC stays where they are and does nothing new. If somebody has offered or asked them something and they haven't answered, it is still unanswered: write only what the others do about that. The page ends at that time.`,
  },
};
export const isTyped = (input) => ['say', 'do'].includes(input?.kind);
export const typed = (input) => (MOVES_ON[input.kind] ? { pc_does_nothing: MOVES_ON[input.kind].says(input.until) } : { [FIELD[input.kind]]: input.text });
export const isCheat = (input) => input?.kind === 'cheat';
/** A cheat direction may hold secrets, so only a caller that asks for it gets it. */
export const shownTurn = (t, { cheats = false, when = false } = {}) => ({
  ...(when && t.time && { when: t.time, place: t.place }),
  ...(t.input && (cheats || !isCheat(t.input)) && (MOVES_ON[t.input.kind] ? { player_chose: t.input.text } : typed(t.input))),
  ...(t.roll && { result: t.roll.label }),
  shown: t.blocks.map((b) => ({ voice: b.kind === 'npc' ? b.name : b.kind, text: b.text })),
});
export const shown = (log, n, options) => log.slice(-n).map((t) => shownTurn(t, options));

/** What is noted about someone and still holds: the Keeper's notes without those that have been overtaken, then what is newer. */
export const notesOn = ({ notes, now }, id) => [...[...(notes.people[id] || []), ...(notes.lasting?.[id] || [])].filter((x) => !now?.gone?.includes(x)), ...(now?.people?.[id] || [])];

// ---- What is never forgotten ----

const LASTING = /\b(?:promis\w+|owes?|owed|owing|debts?|unpaid|swore|sworn|swears?|oaths?|vow\w*|pledg\w+|agreed|bet|wager\w*|lent|lends|borrow\w+|gifts?|gave (?:you|him|her|them)|given (?:you|him|her|them)|lied|lies about|claim\w*|wound\w*|injur\w+|broke (?:his|her|their|your)|scars?|limps?|betroth\w*|engaged|married|killed|died|threat\w*|bargain\w*|deal|will pay|paid|by (?:day \d+|tomorrow))\b/i;
/** A promise, a debt, a gift, a wound. The snapshot says so itself; this catches what it filed under small things. English only. */
export const lasts = (text) => LASTING.test(text);
/** Everything lasting about someone, and the newest of the rest. The small things that drop out are still in the chapters. */
export function sharedWith(m, id, most) {
  const all = notesOn(m, id);
  const kept = new Set(m.notes.lasting?.[id] || []);
  const small = all.filter((x) => !kept.has(x) && !lasts(x)).slice(-most);
  return all.filter((x) => kept.has(x) || lasts(x) || small.includes(x));
}
const MY_WORD = /\b(?:I|we)\s+(?:(?:do|hereby|solemnly)\s+)?(?:promise|swear|vow|pledge)\b|\b(?:you have|give you|given you|gave you|you['’]ve) my word\b|\bmy word on\b|\bon my (?:life|honou?r|beard|oath|word|mother|father|name)\b|\b(?:bet|wager|stake) (?:you )?my\b|\bI (?:still )?owe\b|\bI(?:['’]ll| will| shall) (?:pay|repay)\b/iu;
/** Words by which somebody binds themselves are kept as they were said, by code, so that no summary can lose them. */
export function noteVows(story, turn) {
  const notes = story.notes = { ...story.notes, lasting: { ...story.notes.lasting }, vows: [...(story.notes.vows || [])] };
  const { input } = turn;
  if (isTyped(input) && MY_WORD.test(input.text)) {
    const words = input.text.length <= 300 ? input.text : splitSentences(input.text).filter((s) => MY_WORD.test(s)).join(' ');
    const there = present(story.world).filter((n) => turn.blocks.some((b) => b.who === n.id)).map(labelOf).join(', ');
    notes.vows.push({ turn: turn.id, text: `${turn.time}, ${turn.place}${there ? `, to or in front of ${there}` : ''}. ${input.kind === 'say' ? 'You said' : 'You did or said'}: ${words}` });
  }
  for (const b of turn.blocks) {
    if (b.kind !== 'npc' || !b.who || !MY_WORD.test(b.text)) continue;
    const text = `${turn.time}, said: "${splitSentences(b.text).filter((s) => MY_WORD.test(s)).join(' ')}"`;
    if (!notes.lasting[b.who]?.includes(text)) notes.lasting[b.who] = [...(notes.lasting[b.who] || []), text];
  }
}
/** Whether a text quotes words that aren't in what it was made from. */
export function quotesUnsaid(text, from) {
  const source = ` ${flat(strings(from).join('\n'))} `;
  return [...text.matchAll(/["“”«„]([^"“”«»„]+)["“”»]/g)].some(([, q]) => !source.includes(` ${flat(q)} `));
}

// ---- Chapters ----

/** The chapters as the gamemaster reads them: folded ones first, then the rest. They follow each other without a gap. */
export function chapterView({ chapters, folds }) {
  const end = folds.at(-1)?.to || 0;
  return [...folds, ...chapters.filter((c) => c.from >= end)];
}
/** The first turn that is still given word for word. */
export const summedUpTo = (m) => m.chapters.at(-1)?.to || 0;

/** One line for a page that has no chapter yet: its line in the journal, or what was done and how the page ended. */
export const lineOf = (t) => t.gist || [t.input?.text, t.roll?.label, t.blocks.findLast((b) => b.kind !== 'body')?.text].filter(Boolean).join('. ').slice(0, 300);

/** The gamemaster's memory of everything before this turn. */
export function memoryOf(m) {
  const from = summedUpTo(m);
  const older = m.log.slice(0, from).filter((t) => isCheat(t.input)).map((t) => t.input.text); // chapters leave these out, so they go along by themselves
  const view = chapterView(m);
  return {
    ...(view.length && { chapters: view.map((c) => ({ turns: `${c.from + 1}-${c.to}`, ...(c.when && { when: c.when }), summary: c.summary, matters: c.matters })) }),
    ...(older.length && { older_directions: older }),
    recent_turns: m.log.slice(from).map((t) => shownTurn(t, { cheats: true, when: true })),
  };
}

/**
 * What the Keeper should do next, or null. `full` means the gamemaster's reading is close to what the model can take.
 * `urgent` is for when the next turn wouldn't fit otherwise.
 */
export function keeperJob(story, { full = false, urgent = false } = {}) {
  const from = summedUpTo(story);
  const aged = story.log.length - from - WORD_FOR_WORD;
  if (aged >= (urgent ? 1 : CHAPTER)) return { role: 'keeper', from, to: from + Math.min(aged, BIG_CHAPTER) };
  const view = chapterView(story);
  if (view.length >= (urgent ? 2 : 4) && (full || urgent)) return { role: 'fold', count: Math.max(2, Math.floor(view.length / 2)) };
  return null;
}

/**
 * People as these old turns called them. Someone who gave their name on a later page goes by their description here,
 * so that a chapter can't use a name before the player heard it.
 */
function peopleThen(m, { from, to }) {
  // A name in a letter or a list doesn't say whom it belongs to, so it isn't counted here.
  const told = (s) => setAside(s).open;
  const pages = m.log.slice(from, to).flatMap((t) => [t.input?.text && !isCheat(t.input) ? t.input.text : '', ...t.blocks.map((b) => (b.kind === 'npc' ? `${b.name || ''}\n${b.text}` : told(b.text)))]);
  const heard = [{ who: null, text: [...pages, ...m.chapters.flatMap((c) => [c.summary, ...[c.matters || []].flat()]).map(told)].join('\n') }];
  const npcs = Object.entries(m.known.people).map(([id, k]) => ({ id, name: k.name, called: k.called, pc_knows_name: !k.called }));
  meetNames({ npcs }, { heard });
  return npcs;
}
/** Every word on the pages so far. A name that stands there is never taken out of what is said about them. */
const pagesTo = (m, to) => m.log.slice(0, to).flatMap((t) => t.blocks.map((b) => b.text)).join('\n');
export const keeperData = {
  keeper(m, { from, to }) {
    const pages = m.log.slice(from, to);
    const turns = pages.map((t) => shownTurn(t, { when: true }));
    const text = JSON.stringify(turns);
    const spoke = new Set(pages.flatMap((t) => t.blocks.map((b) => b.who)));
    const then = peopleThen(m, { from, to });
    const leave = pagesTo(m, to);
    const plain = (x) => withoutNames({ npcs: then }, x, { leave });
    const isIn = (p) => spoke.has(p.id) || namesPerson(text, p.name) || (p.called && text.toLowerCase().includes(p.called.toLowerCase()));
    const places = Object.entries(m.known.places);
    const placeIn = ([, k]) => namesPlace(text, k.name);
    const [others, elsewhere] = [then.filter((p) => !isIn(p)).map(labelOf), places.filter((p) => !placeIn(p)).map(([, k]) => k.name)];
    return {
      pc_name: m.setup.name,
      ...(m.chapters.length && { last_chapter: m.chapters.at(-1).summary }),
      people: then.filter(isIn).map((p) => ({ name: labelOf(p), known: sharedWith(m, p.id, NOTES_GIVEN).map(plain) })),
      places: places.filter(placeIn).map(([id, k]) => ({ name: k.name, known: (m.notes.places[id] || []).slice(-NOTES_GIVEN).map(plain) })),
      ...(others.length && { other_people: others }), ...(elsewhere.length && { other_places: elsewhere }),
      ...(m.now?.things?.length && { things_today: m.now.things.map((t) => plain(`${t.name}: ${[t.state, t.where].filter(Boolean).join(', ')}`)) }), // the turns are old by now
      turns,
    };
  },
  fold: (m, { count }) => ({
    pc_name: m.setup.name,
    chapters: chapterView(m).slice(0, count).map((c) => ({ when: c.when || '', summary: c.summary, matters: c.matters })),
  }),
};

const strings = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
const flat = (s) => (String(s).toLowerCase().replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) || []).join(' ');

/**
 * The player reads what the Keeper writes, so it is held to the PC rule: no thoughts or feelings of the PC, no verdicts,
 * and nothing between quotation marks that nobody said. At first a fault sends the answer back; the second time the sentence goes.
 */
export function checkKeeper(a, last, story, job) {
  const errors = [];
  const given = keeperData[job.role](story, job);
  const then = job.role === 'keeper' ? peopleThen(story, job) : [];
  const leave = job.role === 'keeper' ? pagesTo(story, job.to) : '';
  const source = ` ${flat(strings(given).join('\n'))} `;
  const ctx = { pcName: story.setup.name, npcNames: Object.values(story.known.people).map((p) => p.name) };
  // What someone said is not the Keeper's own claim, so real quotations are set aside before the rest is judged.
  const wrong = (text) => (text.includes('\u0002') ? 'quotes words that are not in the turns' : recapProblem(text.replace(/\u0003\d+\u0003/g, 'that'), ctx));
  const clean = (raw) => {
    const said = [];
    const text = raw.replace(/["“”«„]([^"“”«»„]+)["“”»]/g, (all, q) => (source.includes(` ${flat(q)} `) ? `\u0003${said.push(all) - 1}\u0003` : '\u0002'));
    const back = (s) => s.replace(/\u0003(\d+)\u0003/g, (_, i) => said[i]).replace(/\u0002/g, '…');
    const parts = splitSentences(text);
    const bad = parts.filter(wrong);
    if (bad.length) errors.push(`${wrong(bad[0])}: ${back(bad[0]).slice(0, 160)}`);
    return withoutNames({ npcs: then }, back(parts.filter((s) => !bad.includes(s)).join(' ')).trim(), { leave });
  };
  const list = (texts, most) => {
    if (texts.length > most) errors.push(`a list has more than ${most} entries`);
    if (texts.some((t) => t.length > 240)) errors.push('an entry in a list is over 240 letters');
    return texts.map(clean).filter(Boolean);
  };
  const value = { summary: clean(a.summary), matters: list(a.matters, 16) };
  if (job.role === 'keeper') {
    for (const kind of ['people', 'places']) {
      value[kind] = a[kind].flatMap((x) => {
        const name = x.name.trim().toLowerCase();
        const id = Object.entries(story.known[kind]).find(([, k]) => [k.name, k.called].some((n) => n?.toLowerCase() === name))?.[0];
        return id ? [{ id, known: list(x.known, 6) }] : []; // someone the PC hasn't met has no page
      });
    }
  }
  if (!value.summary) return { errors: ['summary must say what happened'] };
  if (value.summary.length > 1800) return { errors: ['summary is too long; keep to the length asked for'] };
  const before = job.role === 'fold' ? JSON.stringify(given.chapters).length : Infinity;
  if (JSON.stringify(value).length > before * 0.85) return { errors: ['this is hardly shorter than the chapters; tell it more briefly'] };
  return { errors: last ? [] : errors, value };
}

/** Put the Keeper's answer in. False if the story has moved so that it no longer fits. */
export function applyKeeper(story, job, a) {
  if (job.role === 'fold') {
    const parts = chapterView(story).slice(0, job.count);
    if (parts.length < job.count) return false;
    story.folds = [{ from: parts[0].from, to: parts.at(-1).to, when: span(parts.map((p) => p.when)), summary: a.summary, matters: a.matters }];
    return true;
  }
  if (summedUpTo(story) !== job.from || story.log.length < job.to) return false;
  const turns = story.log.slice(job.from, job.to);
  story.chapters.push({ from: job.from, to: job.to, when: span(turns.map((t) => t.time)), summary: a.summary, matters: a.matters });
  for (const kind of ['people', 'places']) {
    for (const { id, known } of a[kind]) {
      const old = story.notes[kind][id] || [];
      const have = new Set([...old, ...(kind === 'people' ? story.now?.people?.[id] || [] : [])].map(flat));
      story.notes[kind][id] = [...old, ...known.filter((k) => !have.has(flat(k)) && have.add(flat(k)))];
    }
  }
  return true;
}
function span(times) {
  const all = times.filter(Boolean);
  if (!all.length) return '';
  const [first, end] = [all[0].split(' to ')[0], all.at(-1).split(' to ').at(-1)];
  return first === end ? first : `${first} to ${end}`;
}

// ---- Bringing back old turns ----

const PLAIN = new Set(`look take walk sit stand open close ask talk come came went back goes going away down through room door hand head eye face time day night little long
  good well right left around again nothing around toward behind table light water keep give gave put turn wait stay leave help need yes please thank sorry`.split(/\s+/));

/**
 * The few old turns that fit best with what was typed and who and what is here, word for word.
 * Rare words count for more than common ones, and names count for most.
 */
export function recall(m, max = 3) {
  const old = m.log.slice(0, summedUpTo(m));
  const { world: w, turn } = m;
  if (!old.length || !turn?.input) return [];
  const bags = old.map((t) => new Set(stems([t.input && !isCheat(t.input) ? t.input.text : '', t.place || '', ...t.blocks.flatMap((b) => [b.name || '', b.text])])));
  const names = new Set(stems([...w.npcs.flatMap((n) => nameParts(n.name)), ...w.places.map((p) => p.name), ...w.pc.items, ...here(w).objects]).filter((x) => !COMMON_WORDS.has(x)));
  const weigh = (list, weight, onlyNames) => new Map([...new Set(stems(list))]
    .filter((x) => !COMMON_WORDS.has(x) && !PLAIN.has(x) && (!onlyNames || names.has(x)))
    .map((x) => {
      const n = bags.filter((b) => b.has(x)).length;
      return [x, n ? weight * (names.has(x) ? 2 : 1) * Math.log((old.length + 1) / n) : 0];
    }));
  const asked = weigh([turn.input.text], 1);
  const scene = weigh([...present(w).flatMap((n) => nameParts(n.name)), here(w).name], 0.35, true);
  const score = (map, bag) => [...map].reduce((s, [x, v]) => s + (bag.has(x) ? v : 0), 0);
  return bags.map((b, i) => [i, score(asked, b), score(scene, b)])
    .filter(([, a, s]) => a > 0.7 || s > 0.7)
    .sort((x, y) => (y[1] + y[2]) - (x[1] + x[2]) || y[0] - x[0])
    .slice(0, max).sort((x, y) => x[0] - y[0])
    .map(([i]) => ({ turn: i + 1, ...shownTurn(old[i], { cheats: true, when: true }) }));
}

// ---- Who and what matters this turn ----

/** People to give in full: those here, those named or aimed at, and those whose time has come. */
export function peopleThatMatter(m) {
  const { world: w, turn, log } = m;
  const now = minutes(w.time);
  const overdue = w.npcs.filter((n) => n.at !== w.at && n.next?.action && minutes(n.next.at) !== null && minutes(n.next.at) <= now)
    .sort((a, b) => minutes(b.next.at) - minutes(a.next.at)).slice(0, 4).map((n) => n.id); // a few at a time, or a whole town would stay here in full
  const lately = (log.at(-1)?.blocks || []).map((b) => b.text).join('\n');
  const steps = stepsDue(w);
  const due = steps.map((s) => s.event).join('\n');
  const called = new Set(steps.flatMap((s) => s.who || []));
  const aim = [turn?.reading?.character, turn?.lean?.character, turn?.attempt?.target];
  return new Set(w.npcs.filter((n) => n.at === w.at || aim.includes(n.id)
    || namesPerson(turn?.input?.text || '', n.name, { loose: true }) || namesPerson(lately, n.name) || namesPerson(due, n.name) || called.has(n.id)
    || overdue.includes(n.id)).map((n) => n.id));
}
/** Places to give in full: this one, those beside it, and those named. */
export function placesThatMatter(m) {
  const { world: w, turn } = m;
  return new Set(w.places.filter((p) => p.id === w.at || here(w).near.includes(p.id) || namesPlace(turn?.input?.text || '', p.name)).map((p) => p.id));
}

// ---- The journal ----

/** After a turn: note who was met and which places were seen or named, as they looked then. Reads only what is on the page. */
export function noteKnown(story, turn, acted = new Set()) {
  const { world: w, known } = story;
  const before = known.you;
  known.you = { look: w.pc.look, condition: w.pc.condition, items: w.pc.items, at: w.at, place: here(w).name, time: w.time };
  const text = turn.blocks.map((b) => b.text).join('\n');
  const at = { time: turn.time || '', place: turn.place || '' };
  for (const n of w.npcs) {
    const old = known.people[n.id];
    if (old) old.name = labelOf(n); // their name may have come up while they were elsewhere
    const spoke = turn.blocks.some((b) => b.who === n.id || (!b.who && b.name === n.name));
    if (!spoke && !(n.at === w.at && (acted.has(n.id) || namesPerson(text, n.name)))) continue;
    known.people[n.id] = { name: labelOf(n), ...(n.called && { called: n.called }), look: n.look, first: old?.first ?? turn.id, last: turn.id, ...at,
      ...(n.at !== w.at && { place: leftAt(n) || at.place }) };
  }
  /** Someone who spoke before the PC went on stayed behind, so they were seen there and not where the page ends. */
  function leftAt(n) { return n.at === before?.at ? before.place : known.places[n.at]?.seen ? known.places[n.at].name : ''; }
  const now = here(w);
  for (const p of w.places) {
    const old = known.places[p.id];
    if (p.id === now.id) known.places[p.id] = { name: p.name, look: p.look, seen: true, ...at };
    else if (!old && (p.pc_knows || namesPlace(text, p.name))) known.places[p.id] = { name: p.name, seen: false };
  }
}

/** What a person has said on the page lately, newest last, from the turns no chapter covers yet. */
export function linesOf(story, id, max = 3) {
  const { name } = story.known.people[id];
  return story.log.slice(summedUpTo(story)).flatMap((t) => t.blocks.filter((b) => b.kind === 'npc' && (b.who ? b.who === id : b.name === name)).map((b) => b.text)).slice(-max);
}
export const nearKnown = (story, id) => (placeOf(story.world, id)?.near || []).map((x) => story.known.places[x]?.name).filter(Boolean);
