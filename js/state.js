// The story as data, and every change a turn may make to it. No model calls, no storage, no page.
import { bandFor, bandProblems, goodNumbers, leanFor, readTier, rollTextProblem } from './dice.js';
import { rested, turnedProblem, withoutSamples } from './habits.js';
import { onlyThePcKnows, reasonShown } from './knowledge.js';
import { isCheat, isTyped, keeperData, memoryOf, newMemory, noteKnown, notesOn, noteVows, peopleThatMatter, sharedWith, placesThatMatter, recall, shown, shownTurn, typed } from './memory.js';
import { directorData, markPlan, newPlan, planFor, snapshotData, thingsNow } from './plan.js';
import { badSentences, bluntProblem, leakTest, recapProblem, reportedSpeech, spokenOnly, splitSentences, withoutBad } from './pcrule.js';
import { addressAsked, needsWords, slipIn, withoutSlips, withTitle } from './speech.js';
import {
  alike, AWAY, calendarFor, COMMON_WORDS, factProblem, here, hintsOf, idOf, joinPlaces, labelOf, meetNames, minutes, namesPerson, newPerson, openThreads, personOf, personProblem, placeOf, placeProblem,
  placeTexts, present, publicProblem, secretsOf, setPlace, setThread, shownHere, spot, stems, stepsDue, threadProblem, twice, setAside, upgradeWorlds, withoutNames,
} from './world.js';

export { minutes } from './world.js';

const RECENT = { referee: 4, writer: 3 }; // the gamemaster's memory is in memory.js
const EVENTS = 14; // on one page
const SHARED = 8; // the newest small notes about each person here. Promises, debts and the like are always given, all of them
const BEFORE = 12; // earlier things the PC said and did, for the Checker
const DAY = 24 * 60;
/** How much is written, in words with the spoken lines counted: an ordinary page, and a first page or a new place. */
export const LENGTHS = {
  short: { label: 'Short', page: [80, 150], talk: [60, 130], arrival: [200, 300] },
  medium: { label: 'Medium', page: [150, 300], talk: [120, 260], arrival: [300, 450] },
  rich: { label: 'Rich', page: [300, 480], talk: [200, 400], arrival: [450, 650] },
};
/** How long this page should be. */
export function wordsFor({ setup, turn }) {
  const l = LENGTHS[setup.length] || LENGTHS.medium;
  const [from, to] = !turn?.input || turn.arrived === 'for the first time' ? l.arrival : turn.input.kind === 'say' ? l.talk : l.page;
  const said = (turn?.events || []).filter((e) => e.type === 'speech').reduce((n, e) => n + (e.text.match(/\S+/g) || []).length, 0);
  return [Math.max(from, said + 50), Math.max(to, said + 150)]; // the lines have to be there, and still leave room for the rest
}
const inWords = ([from, to]) => `${from} to ${to}`;
const ATTEMPTS = 10;
const MOST = { people: 60, facts: 60, places: 60, plots: 6 }; // open plots; closed ones don't count

/** `behind` is what a ready-made world keeps hidden. `helper` is a second model for the small jobs, or null for the same one. */
export function newStory({ id, setup, model, helper = null, behind = null, now }) {
  return {
    v: 2, id, rev: 0, created: now, updated: now, title: '', setup: { start: '', length: 'medium', ...setup }, model, helper, behind,
    world: null,
    log: [], // finished turns, exactly as shown. Never cut.
    thoughts: [], // kept apart from the log, so nothing that builds a request ever reads them
    ...newMemory(),
    ...newPlan(),
    attempts: [],
    turn: { id: 0, stage: 'world', input: null },
    redo: null, // how things stood before the newest page, so that it can be written again
    returned: null, // words handed back to the player
    dead: false,
  };
}

/** A story as it was saved, in the shape used now, or null if it isn't one. */
export function upgrade(s) {
  if (!s || ![1, 2].includes(s.v) || !Array.isArray(s.log) || !Array.isArray(s.thoughts)) return null;
  const add = { ...newPlan(), helper: null, behind: null, redo: null };
  if (s.v === 2) return { ...add, ...s, setup: { length: 'medium', ...s.setup } };
  const story = { ...newMemory(), ...add, ...upgradeWorlds(s), v: 2, setup: { start: '', length: 'medium', ...s.setup } };
  if (story.world) story.log.forEach((t) => noteKnown(story, t)); // the page they have seen says who was met
  return story;
}

/** Everything the request builders may read. Thoughts and handed-back drafts are not in it. */
export function forModels(story) {
  const { setup, world, log, attempts, turn, chapters, folds, notes, known, plan, now, behind } = story;
  return { setup, world, log, attempts, turn, chapters, folds, notes, known, plan, now, behind };
}

// ---- What each call is given ----

/** The earlier open attempt that this one repeats. */
function lastAttempt(story, r) {
  const same = story.attempts.filter((a) => a.good !== undefined && idOf(story.world, a.target) === idOf(story.world, r.target));
  return same.findLast((a) => a.attempt === r.attempt) || same.at(-1) || null;
}
const sheet = (s) => ({ name: s.name, body: s.body, skills: s.skills, habits: s.habits });
const publicPlace = ({ name, look, objects }) => ({ name, look, objects });

/** Text the player can see right now. Only this can show a danger that may kill. */
export function visibleScene(m) {
  const w = m.world;
  return [here(w).look, ...here(w).objects, ...present(w).map((n) => n.look),
    ...m.log.slice(w.since || 0).slice(-RECENT.referee).flatMap((t) => t.blocks.map((b) => b.text))].join('\n');
}

/** How someone talks. Once they have spoken, without the sample lines, or every call would bring those lines back. */
const voiceOf = (n, m) => (m.log.some((t) => t.blocks.some((b) => b.who === n.id)) ? withoutSamples(n.voice) : n.voice);
/** The form of address the PC has asked for, with what is typed now counted in. */
function addressNow({ setup, world: w, turn }) {
  const asked = addressAsked(turn?.input, setup.name);
  const old = w.pc.asked_to_be_called || null;
  if (!asked || old?.words.includes(asked.words)) return old;
  const heard = present(w).map((n) => n.id);
  // "Never dear" adds to what was asked before. "Call me Gin" takes its place, but what was refused stays refused.
  const not = [...new Set([...(old?.not || []), ...(asked.not || [])])];
  if (old && asked.only_not) return { words: `${old.words} ${asked.words}`, title: old.title, not, heard_by: [...new Set([...old.heard_by, ...heard])] };
  return { words: asked.words, title: asked.title, ...(not.length && { not }), heard_by: heard };
}

/** What the page can say about someone who isn't here, in one entry small enough to give for a whole town. */
const inShort = (n, m) => ({
  id: n.id, name: n.name, at: n.at, wants: n.wants, voice: voiceOf(n, m), lie: n.lie, plan: n.plan, next: n.next,
  ...(n.ties && { ties: n.ties }), ...(n.remember.length && { remembers_last: n.remember.at(-1) }),
});

/** The start with its title in front, because the title may hold a fact of its own: a lot number, a street, an hour. */
const startOf = ({ start, startTitle }) => (start && startTitle ? `${startTitle.replace(/[.!?]*$/, '')}. ${start}` : start);

/** Everything the gamemaster knows, for a turn or for a cheat. `all` gives every person and place in full. */
const gmSees = (m, { all = false } = {}) => {
  const { setup, world: w, notes, now } = m;
  const rest = rested(m);
  const things = thingsNow(m);
  const history = (n) => ({
    ...(n.at === w.at && notesOn(m, n.id).length && { shared_history: sharedWith(m, n.id, SHARED) }),
    ...(n.at === w.at && m.log.length && !shownHere(m, n) && { not_shown_here_yet: true }),
    ...(n.at !== w.at && now?.left?.[n.id] && { last_seen_going: now.left[n.id] }),
  });
  const people = peopleThatMatter(m);
  const places = placesThatMatter(m);
  const open = openThreads(w);
  const closed = w.threads.filter((t) => t.closed);
  const others = w.npcs.filter((n) => !all && !people.has(n.id));
  const far = w.places.filter((p) => !all && !places.has(p.id));
  return {
    // What never changes comes first and what only grows comes next, word for word as in the last call, so that a provider can reuse it.
    style_and_tone: setup.style, keep_out: setup.keepOut, lore: setup.world,
    character: { ...sheet(setup), backstory: setup.past, ...(setup.past && { who_knows_the_backstory: 'Nobody in the story, unless their own entry, shared_history or a page says how they know it.' }), ...(setup.start && { how_it_started: startOf(setup) }) },
    ...memoryOf(m),
    // From here on it is about now.
    time: w.time, ...(sinceStart(m) && { today: sinceStart(m) }), ...calendarFor(m, [setup.world, setup.start, w.facts, open, w.npcs.filter((n) => people.has(n.id)), m.plan]), place: w.at,
    pc: { ...w.pc, ...(notes.vows?.length && { has_promised: notes.vows.map((v) => v.text) }), ...(addressNow(m) && { asked_to_be_called: addressNow(m) }) }, facts: w.facts,
    places: w.places.filter((p) => all || places.has(p.id)).map(({ id, name, look, objects, near }) => ({ id, name, look, objects, ...(now?.places?.[id] && { now: now.places[id] }), near })),
    ...(things.length && { things_now: things }),
    ...(far.length && { places_elsewhere: far.map(({ id, name, near }) => ({ id, name, near })) }),
    characters: w.npcs.filter((n) => all || people.has(n.id)).map((n) => ({ ...(all ? n : withoutTraces(n)), voice: voiceOf(n, m), ...history(n) })),
    ...(others.length && { characters_elsewhere: others.map((n) => inShort(n, m)) }),
    plots: open.map(({ closed: _, done, steps, ...t }) => ({ ...t, happened: steps.filter((s) => done.includes(s.id)).map((s) => s.event), steps: steps.filter((s) => !done.includes(s.id)) })),
    ...(closed.length && { plots_closed: closed.map((t) => `${t.id}: ${t.question} ${t.closed}`) }),
    ...(w.unfinished && w.trouble && { trouble: w.trouble }), // the plots are still being made
    steps_due: stepsDue(w),
    marks: w.marks, turns_without_change: w.quiet, scene: w.scene,
    ...planFor(m),
    ...(now?.turn === m.log.length && { as_the_page_ended: { ...(now.time && { at: now.time }), standing: now.standing, in_progress: now.in_progress, weather: now.weather, at_hand: now.at_hand } }),
    ...(notes.lore && Object.keys(notes.lore).length && { established: Object.fromEntries(Object.entries(notes.lore).slice(-20).map(([k, v]) => [k, v.slice(-3)])) }),
    ...(rest.length && { rest }),
  };
};
/** The app gives out the traces itself, in READING, so an ordinary turn can do without them. */
const withoutTraces = ({ trace_low: _, trace_middle: __, trace_high: ___, tracesGiven: ____, ...n }) => n;
const SAME_SKY = 90; // minutes after which the light and the weather of the last page say nothing any more
/** Old turns that fit this one. An extra: chapters cover the same turns, so this may be left out when room is short. */
const remembered = (m, { short = false } = {}) => { const old = short ? [] : recall(m); return old.length ? { remembered_turns: old } : {}; };

/** "Day 3. The story began on Day 1, 19:00, 1 day and 14 hours ago." So that nobody has to work out how long ago a thing was. */
function sinceStart({ log, world: w }) {
  const [from, to] = [minutes(log[0]?.time), minutes(w.time)];
  if (from === null || to === null || to <= from) return null;
  const [days, hours] = [Math.floor((to - from) / DAY), Math.floor(((to - from) % DAY) / 60)];
  const n = (x, what) => (x ? `${x} ${what}${x > 1 ? 's' : ''}` : '');
  const ago = [n(days, 'day'), n(hours, 'hour')].filter(Boolean).join(' and ') || 'less than an hour';
  return `Day ${Math.floor(to / DAY)}. The story began on ${log[0].time}, ${ago} ago.`;
}

const again = ({ rewrite }) => (rewrite ? { rewrite: { note: rewrite.note, last_version: rewrite.page } } : {});

export const requestData = {
  starts: ({ setup }) => ({ character: sheet(setup), past: setup.past, world: setup.world, style_and_tone: setup.style, keep_out: setup.keepOut }),
  world: ({ setup, behind }) => ({
    character: sheet(setup), backstory: setup.past, lore: setup.world, start: startOf(setup), style_and_tone: setup.style, keep_out: setup.keepOut,
    ...(behind && { material: behind }),
  }),
  town: ({ setup, behind, world: w, log }) => ({
    character: sheet(setup), backstory: setup.past, lore: setup.world, start: startOf(setup), style_and_tone: setup.style, keep_out: setup.keepOut,
    ...(behind && { material: behind }),
    ...calendarFor({ setup, world: w }, [setup.world, setup.start, behind]),
    made: {
      time: w.time, trouble: w.trouble, pc_is_at: w.at,
      places: w.places.map(({ id, name, look, near }) => ({ id, name, look, near })),
      characters: w.npcs.map(({ id, name, at, look, nature, ties, wants, keeps, truth, lie, plan, next }) => ({ id, name, at, look, nature, ties, wants, keeps, truth, lie, plan, next })),
      facts: w.facts.map(({ id, truth, signs }) => ({ id, truth, signs })),
    },
    pages: log.slice(-4).map((t) => shownTurn(t, { cheats: true, when: true })),
  }),
  referee: (m) => {
    const known = m.known.places;
    return {
      character: sheet(m.setup),
      looks_like: m.world.pc.look, condition: m.world.pc.condition, carrying: m.world.pc.items,
      place: publicPlace(here(m.world)),
      nearby: here(m.world).near.map((x) => known[x]?.name).filter(Boolean),
      present: present(m.world).map((n) => ({ id: n.id, name: labelOf(n), look: n.look })),
      recent_turns: shown(m.log, RECENT.referee),
      earlier_attempts: m.attempts.map((a) => ({ ...typed(a.input), kind: a.kind, target: a.target, attempt: a.attempt, ...(a.result && { result: a.result, good_numbers: a.good }) })),
      input: typed(m.turn.input),
    };
  },
  gm: (m, options) => {
    const { turn } = m;
    return {
      ...gmSees(m), ...remembered(m, options),
      input: typed(turn.input),
      ...(turn.roll && { rolled: bandResult(turn.roll) }),
      ...(turn.cost && { cost_of_trying_again: turn.cost }),
      ...(turn.reading && { READING: turn.reading }),
      ...(turn.lean && { lean: turn.lean }),
      ...again(turn),
    };
  },
  cheat: (m, options) => ({ ...gmSees(m, { all: true }), ...remembered(m, options), ...typed(m.turn.input), ...again(m.turn) }),
  director: directorData,
  snapshot: snapshotData,
  opening: (m) => {
    const { setup, world: w, turn } = m;
    return {
      style_and_tone: setup.style, keep_out: setup.keepOut, lore: setup.world,
      player_wrote: { ...sheet(setup), past: setup.past, start: startOf(setup) },
      time: w.time, place: publicPlace(here(w)), pc_look: w.pc.look,
      looks: present(w).map((n) => ({ name: labelOf(n), look: n.look })),
      introduction: turn.events.filter((e) => e.intro).map((e) => ({ id: e.id, about: e.intro, text: e.text })),
      events: eventsOut(w, turn.events.filter((e) => !e.intro)),
      words: inWords(wordsFor(m)),
      ...(turn.rewrite && { rewrite_note: turn.rewrite.note }),
    };
  },
  writer: (m) => {
    const { setup, world: w, turn, now } = m;
    const acting = new Set(turn.events.map((e) => e.actor));
    const rest = rested(m);
    const things = thingsNow(m, { page: true });
    const fresh = turn.arrived === 'for the first time';
    const sinceNow = now?.time && minutes(w.time) !== null ? minutes(w.time) - minutes(now.time) : null;
    const place = here(w);
    return {
      style_and_tone: setup.style, keep_out: setup.keepOut, words: inWords(wordsFor(m)),
      time: w.time, ...(now?.weather && (sinceNow === null || sinceNow <= SAME_SKY) ? { weather_before: now.weather } : sinceNow > SAME_SKY ? { hours_since_the_last_page: Math.round(sinceNow / 60) } : {}),
      // The first look is painted once. After that it is only a reminder, and what has changed since comes before it.
      place: { name: place.name, ...(fresh ? { look: place.look } : { described_already: place.look }), ...(now?.places?.[w.at] && { now: now.places[w.at] }), ...(turn.arrived && { arriving: turn.arrived }) },
      ...(things.length && { things_now: things }),
      looks: w.npcs.filter((n) => n.at === w.at || acting.has(n.id)).map((n) => ({ name: labelOf(n), look: n.look })),
      pc_now: { looks: w.pc.look, body: setup.body, condition: w.pc.condition, carrying: w.pc.items, ...(turn.was && { condition_before: turn.was }) },
      recent_turns: shown(m.log, RECENT.writer),
      ...(turn.input && !isCheat(turn.input) && { input: typed(turn.input) }), // a cheat's text may hold secrets; its events don't
      ...(turn.roll && { result: bandResult(turn.roll).result }),
      events: eventsOut(w, turn.events),
      ...(rest.length && { rest }),
      ...(turn.rewrite && { rewrite_note: turn.rewrite.note }),
    };
  },
  /** No secrets, no thoughts, and nothing about how a secret roll went. */
  checker: ({ setup, turn, world, log }, { sentences }) => ({
    pc_name: setup.name,
    pc_look: world.pc.look,
    characters: world.npcs.map(labelOf),
    ...(turn.input ? isCheat(turn.input) ? typed(turn.input) : { input: typed(turn.input) }
      : { player_wrote: { ...sheet(setup), past: setup.past, world: setup.world, start: startOf(setup) } }), // the first page may retell this and no more
    ...(turn.roll && { result: bandResult(turn.roll).result }),
    ...(turn.arrived && { now_at: here(world).name }),
    ...(log.some((t) => isTyped(t.input)) && { said_and_done_before: log.map((t) => t.input).filter(isTyped).slice(-BEFORE).map(typed) }), // so that an answer to an old question isn't taken for one to none
    sentences: sentences.map(({ n, kind, text, who }) => ({ n, kind, ...(who && { who }), text })),
  }),
  keeper: (m, { job }) => keeperData.keeper(m, job),
  fold: (m, { job }) => keeperData.fold(m, job),
};

const actorName = (w, id) => { const n = personOf(w, id); return n ? labelOf(n) : id; };
const eventsOut = (w, events) => events.map((e) => ({ id: e.id, actor: actorName(w, e.actor), type: e.type, text: e.text }));
/**
 * Settle which names are known after these events, and keep the others off the page. Only narration about people who are there is touched:
 * what a letter or a sign says is the gamemaster's to decide, and stays as written.
 */
function named(story, w, events, { written = '', were = [] } = {}) {
  const told = events.filter((e) => e.type !== 'speech');
  // Before a name is known, a page can only have shown it in writing.
  const read = [...story.log.flatMap((t) => t.blocks.filter((b) => b.kind !== 'npc').map((b) => b.text)), ...told.map((e) => setAside(e.text).written)].join('\n');
  meetNames(w, { heard: events.filter((e) => e.type === 'speech').map((e) => ({ who: e.actor, text: e.text })), written, read });
  const there = new Set([...were, ...present(w).map((n) => n.id), ...events.map((e) => e.actor)]);
  return events.map((e) => (e.type === 'speech' ? e : { ...e, text: withoutNames(w, e.text, { there }) }));
}
const bandResult = (roll) => {
  const b = bandFor(roll.bands, roll.n);
  return { result: b.label, tier: b.tier, harm: b.harm };
};

// ---- Checks ----

const isOpening = (story) => !!story.turn && story.turn.id === 0 && !story.turn.input;
const historyOf = (story) => (isOpening(story) ? { history: [story.setup.past, story.setup.start, story.setup.skills].join(' ') }
  : story.turn?.input?.kind === 'do' ? { deed: story.turn.input.text } : {}); // what was typed may be played out
export const ruleContext = (story, kind = 'narrator') => ({
  kind, pcName: story.setup.name, npcNames: (story.world?.npcs || []).map((n) => n.name), openRoll: !!story.turn?.roll, ...historyOf(story),
});

/** A title is short, so one telling word is enough: a word from a secret, or from a sign of one, that nothing public contains. */
function titleLeaks(w, setup, secrets) {
  const telling = (list) => new Set(stems(list.filter((x) => typeof x === 'string')).filter((x) => !COMMON_WORDS.has(x)));
  const open = telling([...Object.values(setup), ...w.places.flatMap(placeTexts), w.pc.look, ...w.npcs.flatMap((n) => [n.name, n.look]), ...Object.values(w.introduction), ...w.opening.map((e) => e.text)]);
  const hidden = telling(secrets);
  return leakTest(secrets)(w.title) || [...telling([w.title])].some((x) => hidden.has(x) && !open.has(x));
}
/** What a stranger is called stands over every line they say, so it may not name what they keep quiet about. */
function calledProblem(p, open) {
  if (HANDHELD.test(p.called)) return `${p.id}: called names something they could put down; use what stays with them, such as age, build, hair, clothes or work`;
  const hidden = new Set(stems([p.keeps, p.lie || '']));
  const seen = new Set(stems([p.look, p.ties || '', ...open])); // a trade everyone knows is no secret, though a secret may mention it
  const x = stems([p.called]).find((w) => hidden.has(w) && !seen.has(w) && !COMMON_WORDS.has(w));
  return x ? `${p.id}: called gives away something they hide ("${x}"); say only what a stranger sees` : null;
}
const HANDHELD = /\bwith\s+(?:(?:the|a|an|his|her|their)\s+)(?:\p{L}+\s+)?(?:jug|cup|mug|tankard|bottle|glass|bowl|plate|basket|bag|sack|bucket|lantern|lamp|candle|torch|book|letter|knife|rope|box|broom|tray|pot|pipe|stick)\b/iu;
/** The first thing said to a PC who hasn't spoken yet can't be an answer. "Yes" to someone else who has just talked is fine. */
const ANSWER_FIRST = /^(?:well,?\s+|ah,?\s+|oh,?\s+)?(?:yes|yeah|yea|aye|no|nope|nay|sure|of course|right you are)\s*(?:[,.!;:—–]|$)/i;
const ANSWER_LATER = /[.!]\s+(?:yes|yeah|aye)\s*[,.]/i; // "Lisse, big one. Yes, I had a Lisse." Not after a question, which may be the speaker's own.
const answersNobody = (events) => events.find((e, i) => e.type === 'speech' && (ANSWER_FIRST.test(e.text) || ANSWER_LATER.test(e.text))
  && !events.slice(0, i).some((x) => x.type === 'speech' && x.actor !== e.actor));
/** Whether the last thing on the page is somebody asking the PC something. */
/** Leave out a question to the PC that a page would end on. What came before it is ending enough. */
function withoutLastQuestion(events) {
  if (!endsOnQuestion(events)) return events;
  const i = events.findLastIndex((x) => !['world', 'body'].includes(x.actor));
  const kept = splitSentences(events[i].text);
  while (kept.length && /\?["”’']?\s*$/.test(kept.at(-1))) kept.pop();
  const out = kept.length ? events.map((e, k) => (k === i ? { ...e, text: kept.join(' ') } : e)) : events.filter((_, k) => k !== i);
  return out.length ? out : events;
}
const endsOnQuestion = (events) => { const e = events.filter((x) => !['world', 'body'].includes(x.actor)).at(-1); return e?.type === 'speech' && /\?["”’']?\s*$/.test(e.text) && /\byou(?:r|rs|['’]\w+)?\b/i.test(e.text); };

/**
 * Events the player may see. The first time, any problem sends the reply back.
 * On the last try the offending parts are dropped, so one bad sentence can't stop the story.
 */
function cleanEvents(events, { npcs, secrets, ctx, last, max, absent = new Set(), nextDoor = new Set() }) {
  const errors = [];
  const leaks = leakTest(secrets);
  const ids = new Map(npcs.flatMap((n) => [[n.name.toLowerCase(), n.id], [n.id.toLowerCase(), n.id]]));
  const used = new Set();
  const out = [];
  events.forEach((e, i) => {
    const by = e.actor.trim() || (e.type === 'speech' ? '' : 'world'); // a left-out actor of something seen or heard is the world
    const actor = /^(?:world|body)$/i.test(by) ? by.toLowerCase() : ids.get(by.toLowerCase());
    const at = `event ${i + 1}`;
    if (!actor) { errors.push(`${at} has an unknown actor; use world, body or one of: ${npcs.map((n) => n.id).join(', ').slice(0, 300)}. Someone new who acts or speaks must also be added as a character in this answer`); return; }
    if (absent.has(actor) && !nextDoor.has(actor)) { errors.push(`${at}: ${actor} is somewhere else. Give ${actor} an entry in npcs with at set to this place, or leave them out`); return; }
    let text = e.text.trim();
    if (e.type === 'speech' && !['world', 'body'].includes(actor)) {
      const line = spokenOnly(text, { speaker: npcs.find((n) => n.id === actor).name, names: [ctx.pcName, ...ctx.npcNames] });
      if (line.broken) errors.push(`${at} is speech, so it may hold only the words said aloud: no quotation marks, stage directions or narration`);
      text = line.text;
    }
    if (!text) { errors.push(`${at} has no text`); return; }
    if (e.type === 'speech' && (actor === 'world' || actor === 'body')) { errors.push(`${at}: only a character can speak`); return; }
    if (e.type !== 'speech') {
      if (leaks(text)) { errors.push(`${at} repeats a secret`); return; }
      const bad = badSentences(text, { ...ctx, kind: 'event' }, bluntProblem);
      if (bad.length) {
        errors.push(`${at} speaks, thinks, feels or acts for the player's character: ${bad.join(' ')}`);
        if (last) text = withoutBad(text, { ...ctx, kind: 'event' }, bluntProblem);
        if (!text) return;
      }
      if (!e.id.startsWith('intro.') && reportedSpeech(setAside(text).open)) { // words on paper may say what they like
        errors.push(`${at} sums up what someone says: "${text.slice(0, 120)}". Whoever speaks must be a character in the story, and their exact words go in a speech event of their own`);
        if (last) { const { open, back } = setAside(text); text = back(splitSentences(open).filter((s) => !reportedSpeech(s)).join(' ')); }
        if (!text) return;
      }
    }
    let id = e.id.trim() || `e${i + 1}`;
    while (used.has(id)) id += 'x';
    used.add(id);
    out.push({ id, actor, type: e.type, text, ...(e.type === 'speech' && e.knows_from?.trim() && { knows_from: e.knows_from.trim() }) });
  });
  if (!events.length) errors.push('there must be at least one event');
  if (events.length > max) errors.push(`there must be at most ${max} events`);
  return { events: out.slice(0, max), errors: last && out.length ? [] : errors };
}

/** Whoever a planned step needs has to exist. The people it names wrongly are left out; `strangers` lists them. */
const strangers = (t, w) => [...new Set(t.steps.flatMap((s) => (s.who || []).filter((x) => x.trim() && !personOf(w, x))))];
const known = (t, w) => ({ ...t, stray: strangers(t, w), steps: t.steps.map((s) => ({ ...s, who: (s.who || []).map((x) => personOf(w, x)?.id).filter(Boolean) })) });
const strayProblem = (t) => (t.stray.length ? `a step of plot ${t.id} needs ${t.stray.join(', ').slice(0, 80)}, who has no entry; add them, or use someone who has one` : null);
const plain = ({ stray, ...t }) => t;

const INTRO = ['where_and_when', 'going_on', 'why_here', 'in_front'];

/** The second time, a count that is a little off no longer matters: a story that begins is worth more. */
const counter = (errors, last) => (list, least, most, label) => {
  if (list.length < least - (last ? 1 : 0) || list.length > most + (last ? 3 : 0)) errors.push(`there must be ${least === most ? least : `${least} to ${most}`} ${label}`);
};

/** What the first page needs: where the PC is, who is there, what is true and what is said. The rest of the world comes with checkTown. */
export function checkWorld(answer, last, story) {
  const errors = [];
  const w = { ...answer, introduction: { ...answer.introduction } };
  const count = counter(errors, last);
  const { name: pcName } = story.setup;
  const say = (problem) => problem && errors.push(problem);

  count(w.places, 2, 4, 'places');
  count(w.npcs, 2, 3, 'characters');
  w.places.forEach((p) => say(placeProblem(p)));
  w.npcs.forEach((n) => say(personProblem(n, pcName)));
  if (twice(w.places) || twice(w.npcs)) errors.push('two places or two characters share an id or a name');
  const start = placeOf(w, w.start_at);
  if (!start) errors.push('start_at must be the id of one of the places');
  for (const n of w.npcs) if (!spot(w, n.at)) errors.push(`${n.id}: at must be the id of a place, or away`);
  for (const p of w.places) if (!p.near.some((x) => placeOf(w, x) && placeOf(w, x) !== p) && !w.places.some((o) => o !== p && o.near.some((x) => placeOf(w, x) === p))) errors.push(`place ${p.id} must be near at least one other place`);
  const pair = start ? w.npcs.filter((n) => spot(w, n.at) === start.id) : [];
  if (pair.length < 2) errors.push('2 or 3 characters must be at the start place');
  else if (!pair.some((n) => n.honest) || pair.every((n) => n.honest)) errors.push('of the characters at the start place, at least one must be honest and at least one lying');
  if (w.facts.length < 3 || w.facts.length > 6) errors.push('there must be 3 to 6 facts');
  w.facts.forEach((f) => say(factProblem(f)));
  if (minutes(w.time) === null) errors.push('time must look like "Day 1, 21:00"');
  if (!w.trouble.trim()) errors.push('trouble must say what the story turns on');
  for (const k of ['where_and_when', 'going_on', 'in_front']) if (!w.introduction[k].trim()) errors.push(`introduction needs ${k}`);
  const wrote = story.setup.past.trim() || story.setup.start.trim();
  if (wrote && !last && !w.introduction.why_here.trim()) errors.push('introduction needs why_here: what the player wrote about the PC\'s past and how they come to be here, as plain fact');
  if (!wrote) w.introduction.why_here = ''; // whatever stands there was made up

  const secrets = secretsOf(w);
  const leaks = leakTest(secrets);
  const ctx = { pcName, npcNames: w.npcs.map((n) => n.name), openRoll: false, ...historyOf(story) };
  const open = publicProblem([...w.places.flatMap(placeTexts), ...w.npcs.map((n) => n.look)], leaks, ctx);
  if (open || [w.pc.look, w.pc.condition, ...w.pc.items].some(leaks)) errors.push(`a place, a look or the pc ${open || 'repeats a secret, and the player sees those'}`);
  const intro = cleanEvents(INTRO.filter((k) => w.introduction[k].trim()).map((k) => ({ id: `intro.${k}`, actor: 'world', type: 'sense', text: w.introduction[k] })), { npcs: w.npcs, secrets, last, max: 4, ctx });
  errors.push(...intro.errors.map((e) => `introduction: ${e}`));
  const absent = new Set(start ? w.npcs.filter((n) => spot(w, n.at) !== start.id).map((n) => n.id) : []);
  const cleaned = cleanEvents(w.opening, { npcs: w.npcs, secrets, last, max: 10, ctx, absent });
  errors.push(...cleaned.errors);
  if (!last) {
    const seen = [...w.places.flatMap(placeTexts), ...Object.values(w.introduction)];
    w.npcs.forEach((n) => say(calledProblem(n, seen)));
    const answer = answersNobody(cleaned.events);
    if (answer) errors.push(`the opening has "${answer.text.slice(0, 80)}", which answers something, and the PC hasn't said anything yet. Whoever speaks first begins from their own business`);
  }
  const title = titleLeaks(w, story.setup, [...secrets, ...hintsOf(w), ...w.npcs.map((n) => n.wants)]) ? start?.name || '' : w.title;
  const pc = { ...w.pc, condition: tells(w.pc.condition) ? '' : w.pc.condition };
  const taken = new Set(cleaned.events.map((e) => e.id));
  const first = intro.events.filter((e) => !taken.has(e.id)).map((e) => ({ ...e, intro: e.id.replace('intro.', '') }));
  return { errors, value: { ...w, pc, title, opening: [...first, ...cleaned.events] } };
}

/** The rest of the world, made while the player reads the first page: people elsewhere, more places, and the plots with their clocks. */
/** "The big woman with the yard broom" is still somebody without the broom. Nobody has met them yet, so code can leave it out. */
const emptyHanded = (n, all) => {
  const called = n.called.replace(HANDHELD, '').replace(/\s{2,}/g, ' ').trim();
  const plainly = /^(?:the|an?)\s+(?:man|woman|boy|girl|person|child|stranger)$/i.test(called) || !/\s/.test(called);
  return called === n.called || plainly || all.some((x) => x !== n && x.called?.toLowerCase() === called.toLowerCase()) ? n : { ...n, called };
};

export function checkTown(given, last, story) {
  const answer = { ...given, npcs: given.npcs.map((n) => emptyHanded(n, [...story.world.npcs, ...given.npcs])) };
  const errors = [];
  const w = story.world;
  const count = counter(errors, last);
  const say = (problem) => problem && errors.push(problem);
  // The second time only the faulty thing is left out. What is there already stays as it is.
  const keep = (list, problem) => list.filter((x) => { const why = problem(x); say(why); return !why; });
  const isNew = (list) => (x, i, all) => !list.some((o) => ['id', 'name'].some((k) => k in x && o[k].trim().toLowerCase() === x[k].trim().toLowerCase())) && !twice([...all.slice(0, i), x]);
  count(answer.places, 1, 4, 'new places');
  count(answer.npcs, 2, 6, 'new characters');
  const leaks = leakTest(secretsOf({ facts: [...w.facts, ...answer.facts], npcs: [...w.npcs, ...answer.npcs] }));
  const ctx = { pcName: story.setup.name, npcNames: [...w.npcs, ...answer.npcs].map((n) => n.name), openRoll: false };
  const places = keep(answer.places.filter(isNew(w.places)), (p) => placeProblem(p) || (publicProblem(placeTexts(p), leaks, ctx) && `place ${p.id} ${publicProblem(placeTexts(p), leaks, ctx)}`));
  const next = structuredClone(w);
  places.forEach((p) => setPlace(next, p));
  joinPlaces(next);
  const npcs = keep(answer.npcs.filter(isNew(w.npcs)), (n) => personProblem(n, story.setup.name) || (publicProblem([n.look], leaks, ctx) && `the look of ${n.id} ${publicProblem([n.look], leaks, ctx)}`)
    || (last ? null : !spot(next, n.at) ? `${n.id}: at must be the id of a place, or away` : spot(next, n.at) === w.at ? `${n.id} can't be where the PC is; nobody has seen them there` : calledProblem(n, next.places.flatMap(placeTexts))))
    .map((n) => { const at = spot(next, n.at) || AWAY; return { ...n, at: at === w.at ? AWAY : at }; });
  const facts = keep(answer.facts.filter(isNew(w.facts)), (f) => factProblem(f));
  if (facts.length > 4) errors.push('there must be at most 4 new facts');
  const all = { npcs: [...w.npcs, ...(last ? npcs : answer.npcs)] }; // someone sent back for another fault does have an entry, so only that fault is named
  const plots = [answer.main_plot, ...answer.side_plots].map((t) => known(t, all));
  count(answer.side_plots, 2, 2, 'side plots');
  if (new Set(plots.map((t) => t.id.trim().toLowerCase())).size !== plots.length) errors.push('each plot needs an id of its own');
  if (plots[0].steps.length < 3) errors.push('the main plot needs 3 or 4 steps');
  if (!last) plots.forEach((t, i) => { say(strayProblem(t)); if (i && !t.touches.trim()) errors.push('touches must say where each side plot meets another'); });
  if (threadProblem(plots[0])) return { errors: [threadProblem(plots[0])] };
  const good = plots.slice(1).filter((t, i, list) => { say(threadProblem(t)); return !threadProblem(t) && ![plots[0], ...list.slice(0, i)].some((o) => o.id.trim().toLowerCase() === t.id.trim().toLowerCase()); });
  return { errors: last ? [] : errors, value: { places, npcs, facts: facts.slice(0, 4), main_plot: plain(plots[0]), side_plots: good.map(plain) } };
}

/** The PC's condition is for injuries and the like. The referee sees it, so it must not say what the PC has been told. */
const tells = (s) => /\b(?:unaware|unknowing\w*|secret\w*|truth|liars?|lied|is lying|are lying|(?:doesn['’]t|does not|don['’]t) (?:know|reali[sz]e|suspect))\b/i.test(s);

export function checkReferee(r, last, story) {
  const { input } = story.turn || {};
  if (input?.kind === 'do' && ['roll', 'no_roll'].includes(r.verdict) && needsWords(input.text)) return { errors: [], value: { ...r, verdict: 'needs_words' } };
  if (r.verdict !== 'roll') return { errors: [], value: r };
  if ((r.kind === 'read' || r.kind === 'persuade') && !present(story.world).length) return { errors: [], value: { ...r, verdict: 'no_roll', target: null, bands: [] } }; // nobody is here to read or persuade
  if (r.kind === 'read' || r.kind === 'persuade') {
    const t = (r.target || '').trim().toLowerCase();
    const who = present(story.world).find((n) => n.id.toLowerCase() === t || n.name.toLowerCase() === t);
    if (!who) return { errors: [`target must be one of: ${present(story.world).map((n) => n.id).join(', ') || 'nobody is here, so this is no_roll'}`] };
    return { errors: [], value: { ...r, target: who.id, bands: [] } };
  }
  const who = { pcName: story.setup.name, npcNames: story.world.npcs.map((n) => n.name) };
  const earlier = r.repeat && !r.changed ? lastAttempt(story, r) : null;
  const vague = (x) => /\b(?:he|she|him|his|hers?)\b/i.test(x) && !present(story.world).some((n) => namesPerson(x, n.name) || (n.called && x.toLowerCase().includes(n.called.toLowerCase())));
  const errors = bandProblems(r.bands, {
    danger: r.danger, scene: visibleScene(story), repeat: r.repeat, changed: r.changed, cost: r.cost, who,
    most: earlier ? Math.max(0, earlier.good - 2) : null,
  });
  if (r.cost && rollTextProblem(r.cost, who)) errors.push(`cost ${rollTextProblem(r.cost, who)}`);
  const named = r.why.map((x) => x.trim()).filter((x) => x && x.length <= 140 && !rollTextProblem(x, who));
  const why = named.filter((x) => !vague(x)).slice(0, 3); // "he" could be the PC or anyone in the room, so such a reason is left out; the numbers hold without it
  return { errors, value: { ...r, why, risky_words: exactPart(r.risky_words, story.turn?.input?.text), bands: r.bands.map((b) => ({ ...b, label: String(b.label).trim() })) } };
}
/** The part of what was typed that the dice are about, letter for letter as the player wrote it, or empty. */
export function exactPart(part, whole = '') {
  const words = (part || '').trim().replace(/^["“”'‘’.…\s]+|["“”'‘’.…\s]+$/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const quotes = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['‘’]/g, "['‘’]").replace(/["“”]/g, '["“”]');
  return new RegExp(words.map(quotes).join('\\s+'), 'iu').exec(whole)?.[0] || '';
}

/**
 * What an ordinary turn adds to the world: at most two of each kind.
 * At first a fault sends the answer back. The second time only the faulty thing is left out, so a bad side plot can't stop the story.
 */
function additions(g, last, story) {
  const w = story.world;
  const errors = [];
  const ctx = { ...ruleContext(story), openRoll: false, deed: null };
  const now = minutes(w.time);
  const keep = (label, list, problem) => {
    if (list.length > 2) errors.push(`${label}: at most two in one turn`);
    const out = [];
    for (const x of list.slice(0, 2)) {
      const why = problem(x, out);
      if (why) errors.push(`${label}: ${why}`); else out.push(x);
    }
    return out;
  };
  const secrets = secretsOf(w, [...g.facts_new.map((f) => f.truth), ...g.people_new.flatMap((p) => [p.truth, p.lie]), ...g.people_new.map((p) => p.keeps), ...g.npcs.flatMap((n) => [n.hidden, n.wants_now, n.cost])].filter(Boolean));
  const leaks = leakTest(secrets);
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

  const places = keep('places_set', g.places_set, (p, out) => {
    const old = placeOf(w, p.id);
    if (!old && w.places.length + out.length >= MOST.places) return 'there are enough places; use a known one';
    if (old && !same(old.name, p.name)) return `${p.id} is ${old.name}; a new place needs a new id`;
    if (!old && w.places.some((x) => same(x.name, p.name))) return `there is already a place called ${p.name}; use its id`;
    if (twice([...out, p])) return 'two places share an id or a name';
    return placeProblem(p) || publicProblem(placeTexts(p), leaks, ctx);
  });
  const next = structuredClone(w);
  places.forEach((p) => setPlace(next, p));
  joinPlaces(next);
  const people = keep('people_new', g.people_new, (p, out) => {
    if (personOf(w, p.id) || personOf(w, p.name)) return `${p.name} is already in the story; use npcs for what has changed`;
    if (w.npcs.length + out.length >= MOST.people) return 'there are enough people; use someone the story already has';
    if (twice([...out, p])) return 'two characters share an id or a name';
    if (!spot(next, p.at)) return `${p.id}: at must be the id of a place, or away`;
    if (!last && HANDHELD.test(p.called)) return calledProblem(p, []);
    return personProblem(p, story.setup.name) || publicProblem([p.name, p.look], leaks, ctx);
  });
  const facts = keep('facts_new', g.facts_new, (f, out) => {
    if ([...w.facts, ...out].some((x) => same(x.id, f.id))) return `fact ${f.id} already exists, and facts never change; use a new id for something new`;
    if (w.facts.length + out.length >= MOST.facts) return 'there are enough facts';
    return factProblem({ ...f, in_the_open: false });
  });
  const all = { npcs: [...w.npcs, ...people] };
  const plots = keep('plots_set', g.plots_set.map((t) => known(t, all)), (t, out) => {
    const old = w.threads.find((x) => same(x.id, t.id));
    if (old?.closed) return `plot ${t.id} is closed; a new one needs a new id`;
    if (!old && openThreads(w).length + out.filter((x) => !w.threads.some((y) => same(x.id, y.id))).length >= MOST.plots) return 'there are enough open plots; close one first';
    if (out.some((x) => same(x.id, t.id))) return 'two plots share an id';
    return threadProblem(t) || (t.steps.some((s) => minutes(s.at) < now) ? `a step of plot ${t.id} is in the past` : last ? null : strayProblem(t));
  }).map(plain);
  const closed = keep('plots_closed', g.plots_closed, (c) => {
    const t = openThreads(w).find((x) => same(x.id, c.id));
    return !t ? `there is no open plot ${c.id.slice(0, 40)}` : !c.how.trim() ? `say how plot ${c.id} ended` : null;
  });
  return { errors: last ? [] : errors, next, secrets, leaks, value: { places_set: places, people_new: people, facts_new: facts, plots_set: plots, plots_closed: closed } };
}

export function checkGm(g, last, story) {
  const errors = [];
  const w = story.world;
  const added = additions(g, last, story);
  errors.push(...added.errors);
  const everyone = [...w.npcs, ...added.value.people_new.map(newPerson)];
  const npcs = [];
  for (const n of g.npcs) {
    const npc = personOf({ npcs: everyone }, n.id);
    const at = n.at === null ? npc && (npc.at === undefined ? AWAY : spot(added.next, npc.at)) : spot(added.next, n.at);
    if (!npc) { if (!last || !g.people_new.some((p) => p.id === n.id)) errors.push(`there is no character called ${n.id.slice(0, 40)}`); continue; }
    if (!at) { errors.push(`${npc.id}: at must be the id of a place, or away`); continue; }
    let { look } = n;
    const why = look && publicProblem([look], added.leaks, { ...ruleContext(story), openRoll: false, deed: null });
    if (why) { if (!last) errors.push(`the look of ${npc.id} ${why}`); look = null; }
    npcs.push({ ...n, id: npc.id, at, look });
  }
  const place = placeOf(added.next, g.place)?.id;
  if (!place) errors.push(`place must be the id of the place the PC is at now; it was ${w.at}`);
  const now = minutes(g.time);
  if (now === null) errors.push('time must look like "Day 1, 21:00"');
  else if (now < minutes(w.time)) errors.push(`time went back; it is already ${w.time}`);
  else if (!last && place && place !== w.at && now === minutes(w.time)) errors.push('getting to another place takes time');
  else if (!last && story.turn.input.kind === 'pass' && !passed(minutes(w.time), now, story.turn.input.until)) errors.push(`the player let time pass, so time must be ${PASSES[story.turn.input.until]}; it was ${w.time}`);

  // Whoever acts has to be where the PC was or is, unless this answer brings them there.
  const there = new Map(npcs.map((n) => [n.id, n.at]));
  const stays = new Set([w.at, place]);
  const absent = new Set(everyone.filter((n) => !stays.has(there.get(n.id)) && !stays.has(spot(added.next, n.at))).map((n) => n.id));
  const { secrets, leaks } = added;
  // Whoever is right beside this place may be heard and seen from it: a voice from the next room, a man in the alley below the roof.
  // They need an entry in npcs, so that nobody turns up there by mistake; at may be null if they were there already.
  const nextDoor = new Set(everyone.filter((n) => there.has(n.id) && [w.at, place].some((p) => p && placeOf(added.next, p)?.near.includes(there.get(n.id) ?? spot(added.next, n.at)))).map((n) => n.id));
  const cleaned = cleanEvents(g.events, { nextDoor, npcs: everyone, secrets, ctx: { ...ruleContext(story), npcNames: everyone.map((n) => n.name) }, last, max: EVENTS, absent });
  errors.push(...cleaned.errors);
  const events = !story.model?.brief && ['wait', 'event'].includes(story.turn.input?.kind) ? withoutLastQuestion(cleaned.events) : cleaned.events;
  if (!story.model?.brief) { // the demo's answers were written in advance
    // Nobody is suddenly in the room, or gone from it, without the page showing it.
    const shows = (n) => events.some((e) => e.actor === n.id || namesPerson(e.text, n.name) || (n.called && e.text.toLowerCase().includes(n.called.toLowerCase())));
    for (const n of npcs) {
      const npc = personOf(w, n.id);
      if (!npc || n.at === npc.at || !(n.at === place || (npc.at === w.at && place === w.at)) || shows(npc)) continue;
      if (last) n.at = npc.at;
      else errors.push(n.at === place ? `${npc.id} is where the PC is now, but no event shows them there or coming along; show it, or leave them where they were` : `${npc.id} has left, but no event shows it; show them going, or let them stay`);
    }
    if (!last) {
      for (const e of events.filter((x) => x.type === 'speech')) {
        const npc = personOf({ npcs: everyone }, e.actor);
        const told = !e.knows_from && onlyThePcKnows(story, npc, e.text);
        if (told) errors.push(`${npc.id} says "${e.text.slice(0, 100)}", but only the PC's own past holds that (${told}). Leave it out, or put in knows_from how they know it and let the page show it`);
        const slip = calledWrong(e, story, npcs);
        if (slip) errors.push(`${npc.id} calls the PC "${slip}", and the PC has asked not to be called ${addressNow(story).not.join(', ')}. That goes for words like it too. Use another form, or none; only somebody who refuses on purpose may, and then it goes into remember`);
        if (e.knows_from && !reasonShown(e.knows_from, events)) errors.push(`${npc.id} knows something from off stage (${e.knows_from.slice(0, 100)}), but nobody reading can tell; let them say how they know it, or show it in an event`);
      }
      if (['wait', 'event'].includes(story.turn.input?.kind)) {
        if (!g.something_changed) errors.push('the player asked the story to go on, so something has to be different at the end: someone finishes, leaves, comes in, decides or finds out something');

      }
    }
  }
  let pc = g.pc;
  if ([pc.condition, ...pc.items].some(leaks)) {
    if (last) pc = { ...w.pc };
    else errors.push('pc repeats a secret');
  }
  return { errors, value: { ...g, ...added.value, npcs, place, pc, events: addressed(events, npcs, story) } };
}
/** Whoever heard how the PC wants to be called uses that title, unless they are noted as refusing to. */
function addressed(events, npcs, story) {
  const asked = addressNow(story);
  if (!asked?.title && !asked?.not) return events;
  const { name } = story.setup;
  return events.map((e) => (e.type === 'speech' && asked.heard_by.includes(e.actor) && !refuses(e.actor, npcs, story) ? { ...e, text: withTitle(withoutSlips(e.text, asked.not, name), asked.title, name) } : e));
}
const refuses = (id, npcs, { world: w }) => [...npcs, ...w.npcs].some((n) => n.id === id && REFUSES.test([n.thinks_of_pc, n.hidden, ...(n.remember || [])].filter(Boolean).join(' ')));
/** What someone calls the PC although they heard that they shouldn't, or null. */
function calledWrong(e, story, npcs) {
  const asked = addressNow(story);
  return asked?.not && asked.heard_by.includes(e.actor) && !refuses(e.actor, npcs, story) ? slipIn(e.text, asked.not, story.setup.name) : null;
}
const REFUSES = /\b(?:refus\w+|won['’]t (?:call|say)|on purpose|mock\w*|to spite)\b/i;

const PASSES = { evening: 'the evening of this day, or of the next if it is evening already', morning: 'the next morning', days: 'two to four days later' };
/** Whether a stretch of time ends where the player asked. */
function passed(from, to, until) {
  const hour = (to % DAY) / 60;
  if (until === 'evening') return to - from <= DAY && hour >= 17 && to > from;
  if (until === 'morning') return to - from <= DAY + 6 * 60 && hour >= 5 && hour <= 11 && to > from;
  return to - from >= 1.5 * DAY && to - from <= 5 * DAY;
}

const wordsIn = (blocks) => blocks.reduce((n, b) => n + (b.text.match(/\S+/g) || []).length, 0);

/** The first page has to say where this is before anyone speaks. */
export function checkOpening(a, last, story) {
  const { errors, value } = checkWriter(a, last, story);
  if (errors.length || last || !story.turn.events.some((e) => e.intro)) return { errors, value };
  const first = value.blocks.findIndex((b) => b.kind === 'npc');
  const before = value.blocks.slice(0, first < 0 ? undefined : first).filter((b) => b.kind === 'narrator');
  const n = wordsIn(before);
  if (n < 100) errors.push(`the introduction has ${n} words before anyone speaks; it needs 150 to 260, in short paragraphs`);
  if (n > 340) errors.push(`there are ${n} words before anyone speaks; the introduction needs 150 to 260`);
  const past = new Set(stems([story.setup.past, story.setup.start]).filter((x) => !COMMON_WORDS.has(x)));
  const told = new Set(stems(before.map((b) => b.text)).filter((x) => past.has(x)));
  if (past.size >= 5 && told.size < 2) errors.push('say what brought the PC here, from player_wrote, before anyone speaks');
  if (before.length < 3) errors.push('split the introduction into three to five short blocks');
  return { errors, value };
}

export function checkWriter(a, last, story, { quick = !!story.model?.brief } = {}) { // the demo's pages were written in advance
  const speech = new Set(story.turn.events.filter((e) => e.type === 'speech').map((e) => e.id));
  const blocks = a.blocks.filter((b) => (b.kind === 'npc' ? speech.has(b.ref) : b.text.trim()));
  if (!blocks.length && !speech.size) return { errors: ['there were no blocks to show'], value: { blocks } };
  // A page far shorter than asked for is sent back once. After that it is good enough.
  const said = story.turn.events.filter((e) => e.type === 'speech');
  const n = wordsIn(blocks.filter((b) => b.kind !== 'npc')) + wordsIn(said);
  const want = wordsFor(story);
  const errors = [];
  if (!last && !quick) {
    if (n < want[0] * 0.6) errors.push(`the page has ${n} words with the spoken lines; it needs ${inWords(want)}. Show more of what is there, without adding events`);
    const turned = turnedProblem(blocks, story.log);
    if (turned) errors.push(turned);
  }
  return { errors, value: { blocks } };
}

/** Three places to begin, offered before the story exists. A bad one is left out rather than shown. */
export function checkStarts(a, last, story) {
  const history = Object.values(story.setup).join(' ');
  const errors = [];
  const good = a.starts.map(({ title, text }) => ({ title: title.trim(), text: text.trim() })).filter(({ title, text }, i) => {
    const bad = badSentences(`${title}. ${text}`, { pcName: story.setup.name, npcNames: [], history }, (s, ctx) => bluntProblem(s, ctx) || recapProblem(s, ctx));
    const why = !title || !text ? 'needs a title and a text' : title.length > 60 ? 'has a title over 60 letters' : text.length > 320 ? 'is too long'
      : bad.length ? `says what the PC does, thinks or feels: ${bad.join(' ')}` : null;
    if (why) errors.push(`start ${i + 1} ${why}`);
    return !why;
  }).slice(0, 3);
  if (a.starts.length !== 3) errors.push('there must be three starts');
  return { errors: last && good.length ? [] : errors, value: good };
}

// ---- Changes ----

export function applyWorld(story, w) {
  const at = placeOf(w, w.start_at).id;
  story.title = w.title.trim() || placeOf(w, at).name;
  const world = {
    time: w.time, at, places: [], pc: w.pc, facts: w.facts, threads: [],
    npcs: w.npcs.map((n) => ({ ...newPerson(n), at: spot(w, n.at) })),
    marks: [], quiet: 0, scene: '', trouble: w.trouble.trim(), unfinished: true, ...(w.day_1_is?.trim() && { day_1: w.day_1_is.trim() }),
  };
  w.places.forEach((p) => setPlace(world, p));
  joinPlaces(world);
  settleNew(story, world.npcs);
  story.world = world;
  story.turn = { ...story.turn, stage: 'writer', events: named(story, world, w.opening) };
  setMark(story);
}
/** People the world begins with. Whoever the player wrote about is known to the PC by name. */
function settleNew(story, npcs) {
  const written = Object.values(story.setup).join('\n');
  npcs.forEach((n) => { n.hidden = n.keeps; if (namesPerson(written, n.name)) n.pc_knows_name = true; });
}

/** Put the rest of the world in, also where the newest page would be written again from. Whatever play has made in the meantime stays. */
export function applyTown(story, t) {
  for (const w of new Set([story.world, story.redo?.world, story.turn?.before?.world, story.turn?.old?.world])) {
    if (!w?.unfinished) continue;
    t.places.forEach((p) => { if (!placeOf(w, p.id) && !placeOf(w, p.name)) setPlace(w, p); });
    joinPlaces(w);
    const npcs = t.npcs.filter((n) => !personOf(w, n.id) && !personOf(w, n.name)).map((n) => ({ ...newPerson(n), at: n.at === w.at ? AWAY : spot(w, n.at) || AWAY }));
    settleNew(story, npcs);
    w.npcs.push(...npcs);
    w.facts.push(...t.facts.filter((f) => !w.facts.some((x) => x.id === f.id)));
    setThread(w, t.main_plot, true);
    t.side_plots.forEach((p) => setThread(w, p));
    delete w.unfinished;
  }
  for (const p of story.world.places) if (p.pc_knows && story.known.you) story.known.places[p.id] ||= { name: p.name, seen: false };
}

const STOOD = ['world', 'attempts', 'known', 'plan', 'now'];
/** Keep how things stand, so the page that comes next can be taken back or written again. */
function setMark(story) {
  const { before: _, rewrite: __, ...turn } = story.turn;
  const { lasting, vows } = story.notes;
  story.turn.before = structuredClone({ ...Object.fromEntries(STOOD.map((k) => [k, story[k]])), word: { lasting, vows }, turn });
}
const goBack = (story, before) => {
  for (const k of STOOD) if (k in before) story[k] = structuredClone(before[k]);
  if (before.word) story.notes = { ...story.notes, ...structuredClone(before.word) }; // what was promised on a page that is told anew
};

/** Write the newest page again: the same words from the player, the same die, and everything as it was before. */
export function startRewrite(story, note) {
  const old = { entry: story.log.pop(), redo: story.redo, ...Object.fromEntries(STOOD.map((k) => [k, story[k]])) };
  goBack(story, story.redo);
  story.turn = { ...structuredClone(story.redo.turn), rewrite: { note, page: old.entry.blocks.map((b) => (b.name ? `${b.name}: ${b.text}` : b.text)) }, old };
  if (story.turn.stage === 'writer') story.turn.before = structuredClone(story.redo);
  story.returned = null;
}

/** The referee's ruling. `roll` is only called when a new die is needed. */
export function applyReferee(story, r, roll) {
  const { turn } = story;
  if (r.verdict.startsWith('needs_') || r.verdict === 'not_there') {
    story.returned = { ...turn.input, code: r.verdict };
    story.turn = null;
    takeEdits(story);
    return;
  }
  turn.stage = 'gm';
  if (r.verdict === 'no_roll') return;
  turn.attempt = { input: turn.input, kind: r.kind, target: r.target, attempt: r.attempt };
  if (r.kind === 'act' || r.kind === 'event') {
    turn.stage = 'roll';
    turn.cost = r.repeat && !r.changed ? r.cost : null;
    turn.roll = { bands: r.bands, why: r.why, ...(r.risky_words && { risk: r.risky_words }), shown: false }; // no number yet: the die is thrown when the player taps Roll
    return;
  }
  // Secret from here on: the number stays in the save and never reaches the page.
  const same = r.repeat && !r.changed
    ? [...story.attempts].reverse().find((a) => a.kind === r.kind && a.target === r.target && a.n) : null;
  const n = same ? same.n : roll();
  turn.attempt.n = n;
  if (r.kind === 'persuade') { turn.lean = { character: r.target, lean: leanFor(n) }; return; }
  const tier = readTier(n);
  const npc = story.world.npcs.find((x) => x.id === r.target);
  const used = npc.tracesGiven || [];
  let detail = same ? same.detail : null;
  if (!same && !used.includes(tier)) { turn.traceGiven = { id: npc.id, tier }; detail = npc[`trace_${tier}`]; }
  turn.attempt.detail = detail;
  turn.reading = {
    character: r.target, tier, detail,
    ...(!detail && { note: 'Use another true detail of this tier about them, one that has not been shown yet.' }),
    ...(same && { note: 'They have looked already. The same detail is all there is to see.' }),
  };
}

/** The player tapped Roll. This is the only place an open roll gets its number. */
export function throwDie(story, roll) {
  const { turn } = story;
  turn.roll.n ??= roll(); // a story saved by the first version may already hold its number
  turn.roll.shown = true;
  turn.stage = 'gm';
}

const undated = (s) => s.replace(/^Day \d+, \d{1,2}:\d{2}: /, '');
/** What every gamemaster answer changes: the time, where everyone is, what goes on in them, the plots, the marks, the PC's body and bag. */
function moveWorld(w, g) {
  w.time = g.time;
  for (const n of g.npcs) {
    const npc = personOf(w, n.id);
    if (!npc) continue;
    if (n.at !== null) npc.at = spot(w, n.at);
    for (const k of ['hidden', 'mood', 'wants_now', 'look', 'wants', 'plan', 'thinks_of_pc']) if (n[k]?.trim()) npc[k] = n[k].trim(); // what is left out stays
    if (n.hidden?.trim()) npc.cause = n.cause;
    if (n.next.action.trim() && minutes(n.next.at) !== null) npc.next = n.next;
    else if (npc.next?.action && minutes(npc.next.at) <= minutes(w.time)) npc.next = { at: '', action: '' }; // its time has come and gone
    for (const x of n.remember.map((r) => undated(r.trim()))) if (x && !npc.remember.some((o) => alike(undated(o), x))) npc.remember.push(`${w.time}: ${x}`); // never cut
  }
  for (const c of g.plots_closed) { const t = w.threads.find((x) => x.id.toLowerCase() === c.id.trim().toLowerCase()); if (t) t.closed = c.how.trim(); }
  const finished = new Set(g.steps_done);
  const dropped = new Set((g.steps_dropped || []).filter((s) => !finished.has(s)));
  for (const t of w.threads) t.steps = t.steps.filter((s) => !dropped.has(s.id) || t.done.includes(s.id));
  for (const t of w.threads) t.done = [...new Set([...t.done, ...t.steps.map((s) => s.id).filter((s) => finished.has(s))])];
  w.marks = [...w.marks.filter((m) => !g.used_marks.includes(m)), ...g.new_marks.filter((m) => m.trim())];
  w.pc = { ...w.pc, condition: tells(g.pc.condition) ? w.pc.condition : g.pc.condition, items: g.pc.items };
  w.scene = g.scene;
}
/** The PC is somewhere else now. Says whether they have been there before, or null if they haven't moved. */
function movePc(story, w, place) {
  const from = w.at;
  if (place === from) return null;
  w.at = place;
  w.since = story.log.length; // what was seen elsewhere is out of sight
  const [a, b] = [placeOf(w, from), here(w)];
  if (a && !b.near.length) { b.near.push(a.id); a.near.push(b.id); }
  return story.known.places[place]?.seen ? 'again' : 'for the first time';
}

export function applyGm(story, g) {
  setMark(story);
  const w = story.world;
  const were = present(w).map((n) => n.id);
  const asked = addressNow(story);
  if (asked) w.pc = { ...w.pc, asked_to_be_called: asked };
  const harm = story.turn.roll ? bandFor(story.turn.roll.bands, story.turn.roll.n).harm : 'none';
  const trace = story.turn.traceGiven;
  if (trace) { const n = w.npcs.find((x) => x.id === trace.id); n.tracesGiven = [...(n.tracesGiven || []), trace.tier]; }
  g.places_set.forEach((p) => setPlace(w, p));
  joinPlaces(w);
  // The rest of the world may have come in while this answer was being written, so what is there by now isn't added twice.
  w.npcs.push(...g.people_new.filter((p) => !personOf(w, p.id) && !personOf(w, p.name)).map((p) => ({ ...newPerson(p), at: spot(w, p.at) })));
  w.facts.push(...g.facts_new.filter((f) => !w.facts.some((x) => x.id === f.id)));
  for (const e of g.events) { // how someone came to know a thing is kept with them
    const n = e.knows_from && personOf(w, e.actor);
    if (n && !(n.knows ||= []).some((x) => alike(x, e.knows_from))) n.knows.push(e.knows_from);
  }
  const open = new Set(g.facts_shown.map((x) => x.trim().toLowerCase()));
  const shownNow = w.facts.filter((f) => open.has(f.id.toLowerCase()) && !f.in_the_open);
  w.facts = w.facts.map((f) => (open.has(f.id.toLowerCase()) ? { ...f, in_the_open: true } : f));
  const was = w.pc.condition;
  // Steps that are done first, so that fresh steps for the same plot can't undo them.
  moveWorld(w, g);
  g.plots_set.forEach((t) => { if (!g.plots_closed.some((c) => c.id === t.id)) setThread(w, t); });
  const arrived = movePc(story, w, g.place);
  markPlan(story, { done: g.plan_done, dropped: g.plan_dropped, news: [
    ...(g.turning_point?.trim() ? [g.turning_point.trim()] : []),
    ...shownNow.map((f) => `A secret is out: ${f.truth}`),
    ...g.plots_closed.map((c) => `Settled: ${c.how}`),
    ...(arrived === 'for the first time' ? [`The PC has come to ${here(w).name} for the first time`] : []),
  ] });
  w.quiet = g.something_changed ? 0 : w.quiet + 1;
  const events = named(story, w, g.events, { written: story.turn.input.text, were });
  // The dice decide death, not the model: the rolled band is final either way.
  story.turn = { ...story.turn, stage: 'writer', events, dies: harm === 'death', ...(arrived && { arrived }), ...(was !== w.pc.condition && { was }) };
}

// ---- Cheat mode: the player tells the gamemaster what should happen ----

/**
 * For something the player wants kept hidden: a test for any telling word of theirs that isn't on the page already.
 * "Have a stranger arrive, who is secretly my aunt" hides only the part with "secretly", unless all of it is to stay hidden.
 */
function tellsOf(story, all) {
  const parts = story.turn.input.text.split(/[.,;:!?\n]|\s(?:and|but|who|while)\s/i);
  const secret = parts.filter((p) => /\bsecretly\b/i.test(p));
  const hide = secret.length ? secret : all ? parts : [];
  const w = story.world;
  const open = new Set(stems([story.setup.name, ...placeTexts(here(w)), w.pc.look, w.pc.condition, ...w.pc.items,
    ...Object.values(story.known.people).flatMap((k) => [k.name, k.look]), ...present(w).flatMap((n) => [n.name, n.look]), ...story.log.flatMap((t) => t.blocks.map((b) => b.text))]));
  if (secret.length) stems(parts.filter((p) => !secret.includes(p))).forEach((x) => open.add(x));
  const telling = new Set(stems(hide).filter((x) => !COMMON_WORDS.has(x) && !open.has(x)));
  return (text) => stems([text]).some((x) => telling.has(x));
}

/** The world with the changes made. Works on a copy; both the check and the change use it, so they cannot disagree. */
function withCheat(world, c) {
  const w = structuredClone(world);
  c.places_set.forEach((p) => setPlace(w, p));
  joinPlaces(w);
  const gone = new Set(c.people_gone.map((x) => idOf(w, x)));
  w.npcs = w.npcs.filter((n) => !gone.has(n.id));
  for (const p of c.people_set) {
    const old = personOf(w, p.id);
    const at = spot(w, p.at) || AWAY;
    if (!old) { w.npcs.push({ ...newPerson(p), at }); continue; }
    const seen = ['low', 'middle', 'high'].filter((t) => old.tracesGiven?.includes(t) && old[`trace_${t}`] === p[`trace_${t}`]);
    Object.assign(old, p, { id: old.id, name: p.name.trim(), at, tracesGiven: seen });
  }
  const removed = new Set(c.facts_removed);
  w.facts = w.facts.filter((f) => !removed.has(f.id));
  for (const f of c.facts_set) {
    const i = w.facts.findIndex((x) => x.id === f.id);
    if (i < 0) w.facts.push(f); else w.facts[i] = f;
  }
  w.pc = { ...w.pc, look: c.pc.look.trim() || w.pc.look };
  moveWorld(w, c);
  c.plots_set.forEach((t) => { if (!c.plots_closed.some((x) => x.id === t.id)) setThread(w, t); });
  return w;
}

export function checkCheat(c, last, story) {
  if (c.verdict === 'only_the_pc') return { errors: [], value: { verdict: c.verdict } };
  const errors = [];
  const before = story.world;
  const say = (problem) => problem && errors.push(problem);
  const ids = c.people_set.map((p) => idOf(before, p.id));
  c.people_set.forEach((p) => say(personProblem(p, story.setup.name)));
  if (new Set(ids).size !== ids.length) errors.push('each character in people_set needs their own id');
  for (const g of c.people_gone) if (!personOf(before, g)) errors.push(`there is no character called ${g.slice(0, 40)}`);
  if (c.people_gone.some((g) => ids.includes(idOf(before, g)))) errors.push('a character cannot be both in people_set and in people_gone');
  c.facts_set.forEach((f) => say(factProblem(f)));
  if (minutes(c.time) === null) errors.push('time must look like "Day 1, 21:00"');
  c.places_set.forEach((p) => say(placeProblem(p)));
  c.plots_set.forEach((t) => say(threadProblem(t)));
  for (const x of c.plots_closed) if (!before.threads.some((t) => t.id.toLowerCase() === x.id.trim().toLowerCase())) errors.push(`there is no plot ${x.id.slice(0, 40)}`);
  if (errors.length) return { errors };

  const w = withCheat(before, c);
  const place = placeOf(w, c.place)?.id;
  if (!place) errors.push(`place must be the id of the place the PC is at now; it was ${before.at}`);
  if (twice(w.npcs)) errors.push('two characters share a name');
  if (twice(w.places)) errors.push('two places share a name');
  if (w.npcs.length > MOST.people || w.places.length > MOST.places || w.facts.length > MOST.facts) errors.push('the story has enough people, places and facts; use what is there');
  for (const p of c.people_set) if (!spot(w, p.at)) errors.push(`${p.id}: at must be the id of a place, or away`);
  for (const n of c.npcs) {
    if (!personOf(w, n.id)) errors.push(`npcs names ${n.id.slice(0, 40)}, who is not in the story`);
    else if (!spot(w, n.at)) errors.push(`${n.id}: at must be the id of a place, or away`);
  }
  if (errors.length) return { errors };

  const secrets = secretsOf(w);
  const leaks = leakTest(secrets);
  const tellsIt = tellsOf(story, c.keep_hidden);
  const public_ = [...c.places_set.flatMap(placeTexts), w.pc.look, w.pc.condition, ...w.pc.items, ...c.people_set.flatMap((p) => [p.name, p.look]), ...c.npcs.map((n) => n.look || '')];
  if (public_.some(leaks)) errors.push('a place, the pc or a look repeats a secret, and the player sees those');
  if (public_.some(tellsIt)) errors.push('the direction is to stay hidden, but a place, the pc or a look gives it away');

  const ctx = { pcName: story.setup.name, npcNames: [...new Set([...before.npcs, ...w.npcs].map((n) => n.name))], openRoll: false };
  const absent = new Set(w.npcs.filter((n) => n.at !== place && personOf(before, n.id)?.at !== before.at).map((n) => n.id));
  const cleaned = cleanEvents(c.events, { npcs: w.npcs, secrets, last, max: EVENTS, ctx, absent });
  const events = cleaned.events.filter((e) => !tellsIt(e.text));
  if (!last) {
    errors.push(...cleaned.errors);
    if (events.length < cleaned.events.length) errors.push('the direction is to stay hidden, but an event or a spoken line touches it; show something ordinary instead');
  }
  return { errors, value: { ...c, place, events: events.length ? events : [{ id: 'quiet', actor: 'world', type: 'sense', text: 'A little time passes.' }] } };
}

/** Make it so. What was there before is kept until the turn is finished, in case the player takes it back. */
export function applyCheat(story, c) {
  if (c.verdict === 'only_the_pc') {
    story.returned = { ...story.turn.input, code: c.verdict };
    story.turn = null;
    takeEdits(story);
    return;
  }
  const { world, attempts } = story;
  setMark(story);
  markPlan(story, { news: ['The player has changed the story in cheat mode'] }); // so the plan follows
  story.world = withCheat(world, c);
  story.world.quiet = 0;
  const arrived = movePc(story, story.world, c.place);
  if (c.places_set.some((p) => placeOf(story.world, p.id)?.id === story.world.at)) story.world.since = story.log.length; // the place itself has changed
  const changed = new Set([...c.people_set.map((p) => p.id), ...c.people_gone].map((x) => idOf(world, x)));
  story.attempts = attempts.filter((a) => !changed.has(idOf(world, a.target))); // they are not who they were, so old results don't bind
  story.turn = { ...story.turn, stage: 'writer', events: named(story, story.world, c.events), ...(arrived && { arrived }) };
}

/** The Checker may only point at sentences that exist. */
export function checkChecker(a, last, story, { sentences }) {
  const kinds = new Map(sentences.map((s) => [s.n, s.kind]));
  if (a.bad.some((b) => !kinds.has(b.n))) return { errors: [`n must be a number from 1 to ${sentences.length}`] };
  // People in the story may judge, and may be wrong about what happened. Only the PC in their mouths is a fault.
  return { errors: [], value: a.bad.filter((b) => kinds.get(b.n) !== 'speech' || b.why.startsWith('pc_')) };
}

/** Put the writer's blocks together with the characters' real lines. Every spoken line is shown exactly once. */
export function assemble(blocks, events, npcs) {
  const who = (id) => ({ name: labelOf(npcs.find((n) => n.id === id)), who: id });
  const speech = events.filter((e) => e.type === 'speech');
  const out = [];
  const placed = new Set();
  for (const b of blocks) {
    if (b.kind !== 'npc') { out.push({ kind: b.kind, text: b.text.trim() }); continue; }
    const e = speech.find((x) => x.id === b.ref);
    if (!e || placed.has(e.id)) continue;
    placed.add(e.id);
    out.push({ kind: 'npc', ref: e.id, ...who(e.actor), text: e.text });
  }
  speech.forEach((e, i) => {
    if (placed.has(e.id)) return;
    const earlier = speech.slice(0, i).map((x) => x.id);
    const after = out.findLastIndex((b) => earlier.includes(b.ref));
    out.splice(after < 0 ? out.length : after + 1, 0, { kind: 'npc', ref: e.id, ...who(e.actor), text: e.text });
    placed.add(e.id);
  });
  return out;
}

/** Every sentence about to be shown, numbered for the Checker. */
export const numbered = (blocks) => blocks
  .flatMap((b, block) => splitSentences(b.text).map((text) => ({ block, kind: b.kind === 'npc' ? 'speech' : b.kind, ...(b.name && { who: b.name }), text })))
  .map((s, i) => ({ n: i + 1, ...s }));

/** What one of the two code tiers flags. Spoken lines were checked when they arrived, and characters may say "you" freely. */
export const flaggedBy = (test, sentences, story) => sentences
  .filter((s) => s.kind !== 'speech')
  // What the events say the PC does has been checked already, so the page may say it too.
  .map((s) => ({ n: s.n, why: test(s.text, { ...ruleContext(story, s.kind), shown: (story.turn?.events || []).filter((e) => e.type !== 'speech').map((e) => e.text).join(' ') }) }))
  .filter((s) => s.why);

/** Take out the flagged sentences. If nothing is left, fall back to the events, through the strict tier. */
export function scrub(blocks, bad, story) {
  const sentences = numbered(blocks);
  const out = new Set(bad.map((b) => b.n));
  const clean = blocks.map((b, i) => {
    const mine = sentences.filter((s) => s.block === i);
    return mine.some((s) => out.has(s.n)) ? { ...b, text: mine.filter((s) => !out.has(s.n)).map((s) => s.text).join(' ') } : b;
  }).filter((b) => b.text);
  if (clean.length || story.turn.roll) return clean;
  const rest = story.turn.events.filter((e) => e.type !== 'speech')
    .map((e) => ({ kind: e.actor === 'body' ? 'body' : 'narrator', text: withoutBad(e.text, ruleContext(story, e.actor === 'body' ? 'body' : 'narrator')) })).filter((b) => b.text);
  return rest.length ? rest : [{ kind: 'narrator', text: 'A little time passes.' }];
}

/** Nothing has been decided yet: no list of results and no GM answer. Says nothing about whether a secret roll was made. */
export const undecided = (story) => !!story.turn?.input && !story.turn.roll && ['referee', 'gm'].includes(story.turn.stage);

/** Give the words back. A cheat that was made so but never shown is undone too. */
export function takeBack(story) {
  const { old, before } = story.turn;
  if (old) { // a rewrite that didn't work: the page is as it was
    const { entry, redo, ...stood } = old;
    Object.assign(story, stood, { redo, turn: null, returned: null });
    story.log.push(entry);
    takeEdits(story);
    return;
  }
  if (before) goBack(story, before);
  story.returned = { ...story.turn.input, code: null };
  story.turn = null;
  takeEdits(story);
}

export const CHEAT_TAG = '[cheat mode] ';
/** The direction, if the text begins with the typed tag; otherwise null. */
export function cheatText(text) {
  const m = /^\s*(?:\[\s*cheat(?:[\s_-]*mode)?\s*\]\s*:?|cheat[\s_-]*mode\s*:)\s*/i.exec(text);
  return m && text.slice(m[0].length).trim();
}

/** The player's words for showing. If they typed their own quotation marks, no more are added. */
export function playerWords(text) {
  const inner = text.trim().replace(/^["“”]([^"“”]*)["“”]$/, '$1');
  return /["“”«»„]/.test(inner) ? { text: text.trim(), marks: false } : { text: inner, marks: true };
}
const inMarks = (text) => { const w = playerWords(text); return w.marks ? `“${w.text}”` : w.text; };

export function finishTurn(story, blocks) {
  const { turn, world, plan } = story;
  const last = story.log.findLast((t) => t.chapter)?.chapter.n || 1;
  const chapter = turn.old?.entry.chapter || (plan?.chapter.n > last ? { n: plan.chapter.n, title: plan.chapter.shown } : null);
  const label = turn.roll ? bandResult(turn.roll).result : null;
  const done = {
    id: turn.id, input: turn.input, time: world.time, place: here(world).name,
    roll: turn.roll ? { n: turn.roll.n, label } : null,
    ...(chapter && { chapter }),
    blocks: blocks.map(({ kind, name, who, text }) => ({ kind, ...(name && { name, who }), text })),
  };
  story.log.push(done);
  noteKnown(story, done, new Set(turn.events.map((e) => e.actor)));
  noteVows(story, done);
  if (turn.attempt) story.attempts = [...story.attempts, { ...turn.attempt, result: label, ...(turn.roll && { good: goodNumbers(turn.roll.bands) }) }].slice(-ATTEMPTS);
  story.dead = !!turn.dies;
  story.redo = turn.before || null;
  story.turn = null;
  takeEdits(story);
}

/** The player's own lore, style, things to avoid and page length, changed while playing. A turn under way finishes with the old ones. */
export function editSetup(story, texts) {
  const allowed = ['world', 'style', 'keepOut', 'length'].filter((k) => typeof texts[k] === 'string');
  story.edits = { ...story.edits, ...Object.fromEntries(allowed.map((k) => [k, texts[k]])) };
  if (!story.turn) takeEdits(story);
}
function takeEdits(story) {
  if (story.edits) story.setup = { ...story.setup, ...story.edits };
  delete story.edits;
}

/** The story as the player saw it. No secrets, and no key. */
export function asText(story) {
  const out = [story.title || 'New story', ''];
  const thoughts = [...story.thoughts];
  const flush = (upTo) => { while (thoughts.length && thoughts[0].after <= upTo) out.push(`(${story.setup.name} thinks: ${thoughts.shift().text})`, ''); };
  story.log.forEach((t, i) => {
    flush(i);
    if (t.chapter) out.push(`Chapter ${t.chapter.n}${t.chapter.title ? `: ${t.chapter.title}` : ''}`, '');
    if (isCheat(t.input)) out.push(`[Cheat mode: ${t.input.text}]`, '');
    else if (t.input && !isTyped(t.input)) out.push(`[${t.input.text}]`, '');
    else if (t.input) out.push(t.input.kind === 'say' ? `${story.setup.name}: ${inMarks(t.input.text)}` : `> ${t.input.text}`, '');
    if (t.roll) out.push(`[${t.roll.n}: ${t.roll.label}]`, '');
    t.blocks.forEach((b) => out.push(b.kind === 'npc' ? `${b.name}: “${b.text}”` : b.text, ''));
  });
  flush(Infinity);
  if (story.dead) out.push(`${story.setup.name} died here.`, '');
  return out.join('\n');
}

// ---- The gamemaster's notes, which the player may read and change ----

const PERSON_NOTES = ['wants', 'hidden', 'keeps', 'truth', 'lie', 'plan', 'ties'];
const PLAN_NOTES = ['premise', 'heading'];
/** One hidden text, in the player's own words. It becomes true from the next turn. Nobody in the story learns of it. */
export function editNote(story, { kind, id, key, text }) {
  const { world: w, plan, behind } = story;
  const t = text.trim();
  if (!t || story.turn) return false;
  if (kind === 'person' && PERSON_NOTES.includes(key)) {
    const n = personOf(w, id);
    if (!n || (key === 'lie' && n.honest)) return false;
    n[key] = t;
  } else if (kind === 'fact') {
    const f = w.facts.find((x) => x.id === id);
    if (!f) return false;
    f.truth = t;
  } else if (kind === 'step') {
    const s = w.threads.find((x) => x.id === id)?.steps.find((x) => x.id === key);
    if (!s) return false;
    s.event = t;
  } else if (kind === 'plan' && plan && PLAN_NOTES.includes(key)) plan[key] = t;
  else if (kind === 'event' && plan?.events.some((e) => e.id === id && !e.done)) plan.events.find((e) => e.id === id).what = t;
  else if (kind === 'behind' && key === 'note' && behind?.note) behind.note = t;
  else if (kind === 'behind' && key === 'plot' && behind?.plots?.[id]) behind.plots[id] = t;
  else if (kind === 'behind' && key === 'hidden' && behind?.people?.[id]) behind.people[id].hidden = t;
  else return false;
  story.redo = null; // the newest page belongs to how things were
  return true;
}
