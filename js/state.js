// The story as data, and every change a turn may make to it. No model calls, no storage, no page.
import { bandFor, bandProblems, goodNumbers, leanFor, readTier, rollTextProblem } from './dice.js';
import { badSentences, bluntProblem, leakTest, spokenOnly, splitSentences, withoutBad } from './pcrule.js';

const RECENT = { referee: 4, gm: 12, writer: 4 };
const MEMORIES = 12;
const ATTEMPTS = 10;
const OLDER_CHEATS = 20;

export function newStory({ id, setup, model, now }) {
  return {
    v: 1, id, rev: 0, created: now, updated: now, title: '', setup, model,
    world: null,
    log: [], // finished turns, exactly as shown
    thoughts: [], // kept apart from the log, so nothing that builds a request ever reads them
    attempts: [],
    turn: { id: 0, stage: 'world', input: null },
    returned: null, // words handed back to the player
    dead: false,
  };
}

/** Everything the request builders may read. Thoughts and handed-back drafts are not in it. */
export function forModels(story) {
  const { setup, world, log, attempts, turn } = story;
  return { setup, world, log, attempts, turn };
}

// ---- Time ----

export function minutes(text) {
  const m = /day\s*(\d+)\D+(\d{1,2}):(\d{2})/i.exec(text || '');
  if (!m || +m[2] > 23 || +m[3] > 59) return null;
  return (+m[1] * 24 + +m[2]) * 60 + +m[3];
}

// ---- What each call is given ----

const FIELD = { say: 'player_says', do: 'player_does', cheat: 'cheat_direction' };
const typed = (input) => ({ [FIELD[input.kind]]: input.text });
const isCheat = (input) => input?.kind === 'cheat';
/** Turns as the player saw them. A cheat direction may hold secrets, so only a caller that asks for it gets it. */
const shown = (log, n, { cheats = false } = {}) => log.slice(-n).map((t) => ({
  ...(t.input && (cheats || !isCheat(t.input)) && typed(t.input)),
  ...(t.roll && { result: t.roll.label }),
  shown: t.blocks.map((b) => ({ voice: b.kind === 'npc' ? b.name : b.kind, text: b.text })),
}));
const present = (w) => w.npcs.filter((n) => n.present);
const idOf = (w, who) => { const t = (who || '').trim().toLowerCase(); return w.npcs.find((n) => [n.id.toLowerCase(), n.name.toLowerCase()].includes(t))?.id || t; };
/** The earlier open attempt that this one repeats. */
function lastAttempt(story, r) {
  const same = story.attempts.filter((a) => a.good !== undefined && idOf(story.world, a.target) === idOf(story.world, r.target));
  return same.findLast((a) => a.attempt === r.attempt) || same.at(-1) || null;
}
const sheet = (s) => ({ name: s.name, body: s.body, skills: s.skills, habits: s.habits });

/** Text the player can see right now. Only this can show a danger that may kill. */
export function visibleScene(m) {
  const w = m.world;
  return [w.place.look, ...w.place.objects, ...present(w).map((n) => n.look),
    ...m.log.slice(w.since || 0).slice(-RECENT.referee).flatMap((t) => t.blocks.map((b) => b.text))].join('\n');
}

/** Everything the gamemaster knows, for a turn or for a cheat. */
const gmSees = ({ setup, world: w, log }) => {
  const now = minutes(w.time);
  const older = log.slice(0, -RECENT.gm).filter((t) => isCheat(t.input)).slice(-OLDER_CHEATS).map((t) => t.input.text);
  return {
    time: w.time, place: w.place,
    character: { ...sheet(setup), backstory: setup.past }, lore: setup.world, style_and_tone: setup.style, keep_out: setup.keepOut,
    pc: w.pc, facts: w.facts, characters: w.npcs, thread: w.thread,
    steps_done: w.stepsDone,
    steps_due: w.thread.steps.filter((s) => !w.stepsDone.includes(s.id) && minutes(s.at) <= now),
    marks: w.marks, turns_without_change: w.quiet, scene: w.scene,
    ...(older.length && { older_directions: older }),
    recent_turns: shown(log, RECENT.gm, { cheats: true }),
  };
};

export const requestData = {
  world: ({ setup }) => ({
    character: sheet(setup), backstory: setup.past, lore: setup.world, style_and_tone: setup.style, keep_out: setup.keepOut,
  }),
  referee: (m) => ({
    character: sheet(m.setup),
    looks_like: m.world.pc.look, condition: m.world.pc.condition, carrying: m.world.pc.items,
    place: m.world.place,
    present: present(m.world).map((n) => ({ id: n.id, name: n.name, look: n.look })),
    recent_turns: shown(m.log, RECENT.referee),
    earlier_attempts: m.attempts.map((a) => ({ ...typed(a.input), kind: a.kind, target: a.target, attempt: a.attempt, ...(a.result && { result: a.result, good_numbers: a.good }) })),
    input: typed(m.turn.input),
  }),
  gm: (m) => {
    const { turn } = m;
    return {
      ...gmSees(m),
      input: typed(turn.input),
      ...(turn.roll && { rolled: bandResult(turn.roll) }),
      ...(turn.cost && { cost_of_trying_again: turn.cost }),
      ...(turn.reading && { READING: turn.reading }),
      ...(turn.lean && { lean: turn.lean }),
    };
  },
  cheat: (m) => ({ ...gmSees(m), ...typed(m.turn.input) }),
  writer: (m) => {
    const { setup, world: w, turn } = m;
    const acting = new Set(turn.events.map((e) => e.actor));
    const names = Object.fromEntries(w.npcs.map((n) => [n.id, n.name]));
    return {
      style_and_tone: setup.style, keep_out: setup.keepOut,
      place: { name: w.place.name, look: w.place.look },
      looks: w.npcs.filter((n) => n.present || acting.has(n.id)).map((n) => ({ name: n.name, look: n.look })),
      recent_turns: shown(m.log, RECENT.writer),
      ...(turn.input && !isCheat(turn.input) && { input: typed(turn.input) }), // a cheat's text may hold secrets; its events don't
      ...(turn.roll && { result: bandResult(turn.roll).result }),
      events: turn.events.map((e) => ({ id: e.id, actor: names[e.actor] || e.actor, type: e.type, text: e.text })),
    };
  },
  /** No secrets, no thoughts, and nothing about how a secret roll went. */
  checker: ({ setup, turn, world }, { sentences }) => ({
    pc_name: setup.name,
    pc_look: world.pc.look,
    characters: world.npcs.map((n) => n.name),
    ...(turn.input && (isCheat(turn.input) ? typed(turn.input) : { input: typed(turn.input) })),
    ...(turn.roll && { result: bandResult(turn.roll).result }),
    sentences: sentences.map(({ n, kind, text }) => ({ n, kind, text })),
  }),
};

const bandResult = (roll) => {
  const b = bandFor(roll.bands, roll.n);
  return { result: b.label, tier: b.tier, harm: b.harm };
};

// ---- Checks ----

export const ruleContext = (story, kind = 'narrator') => ({
  kind, pcName: story.setup.name, npcNames: (story.world?.npcs || []).map((n) => n.name), openRoll: !!story.turn?.roll,
});

const secretsOf = (world, extra = []) => [
  ...world.facts.filter((f) => !f.in_the_open).map((f) => f.truth),
  ...world.npcs.flatMap((n) => [n.hidden, n.lie, n.truth]),
  ...extra,
].filter(Boolean);

/** A title is short, so one telling word is enough: a word from a secret that nothing public contains. */
function titleLeaks(w, setup, secrets) {
  const long = (list) => new Set(list.join(' ').toLowerCase().match(/\p{L}{5,}/gu) || []);
  const open = long([...Object.values(setup), w.place.name, w.place.look, ...w.place.objects, w.pc.look, ...w.npcs.flatMap((n) => [n.name, n.look]), ...w.opening.map((e) => e.text)]);
  const hidden = long(secrets);
  return leakTest(secrets)(w.title) || [...long([w.title])].some((x) => hidden.has(x) && !open.has(x));
}

/**
 * Events the player may see. The first time, any problem sends the reply back.
 * On the last try the offending parts are dropped, so one bad sentence can't stop the story.
 */
function cleanEvents(events, { npcs, secrets, ctx, last, max }) {
  const errors = [];
  const leaks = leakTest(secrets);
  const ids = new Map(npcs.flatMap((n) => [[n.id.toLowerCase(), n.id], [n.name.toLowerCase(), n.id]]));
  const used = new Set();
  const out = [];
  events.forEach((e, i) => {
    const actor = /^(?:world|body)$/i.test(e.actor.trim()) ? e.actor.trim().toLowerCase() : ids.get(e.actor.trim().toLowerCase());
    const at = `event ${i + 1}`;
    if (!actor) { errors.push(`${at} has an unknown actor; use world, body or one of: ${npcs.map((n) => n.id).join(', ')}`); return; }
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
    }
    let id = e.id.trim() || `e${i + 1}`;
    while (used.has(id)) id += 'x';
    used.add(id);
    out.push({ id, actor, type: e.type, text });
  });
  if (!events.length) errors.push('there must be at least one event');
  if (events.length > max) errors.push(`there must be at most ${max} events`);
  return { events: out.slice(0, max), errors: last && out.length ? [] : errors };
}

export function checkWorld(answer, last, story) {
  const errors = [];
  const w = answer;
  const honest = w.npcs.filter((n) => n.honest);
  if (w.npcs.length !== 2) errors.push('there must be exactly two characters');
  else if (honest.length !== 1) errors.push('one character must be honest and one lying');
  if (w.npcs.some((n) => n.honest ? n.lie : !n.lie)) errors.push('only the lying character has a lie');
  const ids = w.npcs.map((n) => n.id.trim().toLowerCase());
  if (new Set(ids).size !== ids.length || ids.some((i) => !i || ['world', 'body', 'pc'].includes(i))) errors.push('each character needs their own id');
  if (w.npcs.some((n) => !n.name.trim() || n.name.trim().toLowerCase() === story.setup.name.trim().toLowerCase())) errors.push("each character needs a name that isn't the PC's");
  if (w.facts.length < 3 || w.facts.length > 5) errors.push('there must be 3 to 5 facts');
  if (w.facts.some((f) => f.signs.length < 2)) errors.push('each fact needs at least two signs');
  if (minutes(w.time) === null) errors.push('time must look like "Day 1, 21:00"');
  if (w.thread.steps.length !== 3) errors.push('the thread needs 3 steps');
  if (w.thread.steps.some((s) => minutes(s.at) === null)) errors.push('each step needs a time like "Day 1, 21:00"');
  if (new Set(w.thread.steps.map((s) => s.id)).size !== w.thread.steps.length) errors.push('each step needs its own id');
  if (!w.place.name.trim() || !w.place.look.trim()) errors.push('the place needs a name and a look');
  const secrets = secretsOf(w);
  const leaks = leakTest(secrets);
  if ([w.place.name, w.place.look, ...w.place.objects, w.pc.look, w.pc.condition, ...w.pc.items, ...w.npcs.map((n) => n.look)].some(leaks)) errors.push('place, pc or a look repeats a secret, and the player sees those');
  const title = titleLeaks(w, story.setup, [...secrets, w.thread.question, ...w.npcs.map((n) => n.wants)]) ? w.place.name : w.title;
  const cleaned = cleanEvents(w.opening, {
    npcs: w.npcs, secrets, last, max: 5,
    ctx: { pcName: story.setup.name, npcNames: w.npcs.map((n) => n.name), openRoll: false },
  });
  errors.push(...cleaned.errors);
  const pc = { ...w.pc, condition: tells(w.pc.condition) ? '' : w.pc.condition };
  return { errors, value: { ...w, pc, title, opening: cleaned.events } };
}

/** The PC's condition is for injuries and the like. The referee sees it, so it must not say what the PC has been told. */
const tells = (s) => /\b(?:unaware|unknowing\w*|secret\w*|truth|liars?|lied|is lying|are lying|(?:doesn['’]t|does not|don['’]t) (?:know|reali[sz]e|suspect))\b/i.test(s);

export function checkReferee(r, last, story) {
  if (r.verdict !== 'roll') return { errors: [], value: r };
  if (r.kind === 'read' || r.kind === 'persuade') {
    const t = (r.target || '').trim().toLowerCase();
    const who = present(story.world).find((n) => n.id.toLowerCase() === t || n.name.toLowerCase() === t);
    if (!who) return { errors: [`target must be one of: ${present(story.world).map((n) => n.id).join(', ') || 'nobody is here, so this is no_roll'}`] };
    return { errors: [], value: { ...r, target: who.id, bands: [] } };
  }
  const who = { pcName: story.setup.name, npcNames: story.world.npcs.map((n) => n.name) };
  const earlier = r.repeat && !r.changed ? lastAttempt(story, r) : null;
  const errors = bandProblems(r.bands, {
    danger: r.danger, scene: visibleScene(story), repeat: r.repeat, changed: r.changed, cost: r.cost, who,
    most: earlier ? Math.max(0, earlier.good - 2) : null,
  });
  if (r.cost && rollTextProblem(r.cost, who)) errors.push(`cost ${rollTextProblem(r.cost, who)}`);
  const why = r.why.map((x) => x.trim()).filter((x) => x && x.length <= 140 && !rollTextProblem(x, who)).slice(0, 3);
  return { errors, value: { ...r, why, bands: r.bands.map((b) => ({ ...b, label: String(b.label).trim() })) } };
}

export function checkGm(g, last, story) {
  const errors = [];
  const w = story.world;
  const known = new Map(w.npcs.flatMap((n) => [[n.id.toLowerCase(), n.id], [n.name.toLowerCase(), n.id]]));
  const npcs = [];
  for (const n of g.npcs) {
    const id = known.get(n.id.trim().toLowerCase());
    if (!id) errors.push(`there is no character called ${n.id.slice(0, 40)}`);
    else npcs.push({ ...n, id });
  }
  const now = minutes(g.time);
  if (now === null) errors.push('time must look like "Day 1, 21:00"');
  else if (now < minutes(w.time)) errors.push(`time went back; it is already ${w.time}`);
  const secrets = secretsOf(w, npcs.map((n) => n.hidden));
  const cleaned = cleanEvents(g.events, { npcs: w.npcs, secrets, ctx: ruleContext(story), last, max: 5 });
  errors.push(...cleaned.errors);
  let pc = g.pc;
  if ([pc.condition, ...pc.items].some(leakTest(secrets))) {
    if (last) pc = { ...w.pc };
    else errors.push('pc repeats a secret');
  }
  return { errors, value: { ...g, npcs, pc, events: cleaned.events } };
}

export function checkWriter(a, last, story) {
  const speech = new Set(story.turn.events.filter((e) => e.type === 'speech').map((e) => e.id));
  const blocks = a.blocks.filter((b) => (b.kind === 'npc' ? speech.has(b.ref) : b.text.trim()));
  return { errors: blocks.length || speech.size ? [] : ['there were no blocks to show'], value: { blocks } };
}

// ---- Changes ----

export function applyWorld(story, w) {
  const seen = w.opening.map((e) => `${e.actor} ${e.text}`).join(' ').toLowerCase();
  const named = w.npcs.map((n) => seen.includes(n.id.toLowerCase()) || seen.includes(n.name.toLowerCase()));
  story.title = w.title.trim() || w.place.name;
  story.world = {
    time: w.time, place: w.place, pc: w.pc, facts: w.facts, thread: w.thread,
    npcs: w.npcs.map((n, i) => ({
      ...n, present: named.some(Boolean) ? named[i] : true, hidden: '', cause: 'none', thinks_of_pc: n.wrong_about_pc, remember: [],
    })),
    stepsDone: [], marks: [], quiet: 0, scene: '',
  };
  story.turn = { ...story.turn, stage: 'writer', events: w.opening };
}

/** The referee's ruling. `roll` is only called when a new die is needed. */
export function applyReferee(story, r, roll) {
  const { turn } = story;
  if (r.verdict.startsWith('needs_') || r.verdict === 'not_there') {
    story.returned = { ...turn.input, code: r.verdict };
    story.turn = null;
    return;
  }
  turn.stage = 'gm';
  if (r.verdict === 'no_roll') return;
  turn.attempt = { input: turn.input, kind: r.kind, target: r.target, attempt: r.attempt };
  if (r.kind === 'act' || r.kind === 'event') {
    turn.stage = 'roll';
    turn.cost = r.repeat && !r.changed ? r.cost : null;
    turn.roll = { bands: r.bands, why: r.why, shown: false }; // no number yet: the die is thrown when the player taps Roll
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

/** What every gamemaster answer changes: the time, everyone's mind, the marks, the PC's body and bag. */
function moveWorld(w, g) {
  w.time = g.time;
  for (const n of g.npcs) {
    const npc = w.npcs.find((x) => x.id === idOf(w, n.id));
    if (npc) Object.assign(npc, { hidden: n.hidden, cause: n.cause, present: n.present, plan: n.plan, next: n.next, thinks_of_pc: n.thinks_of_pc });
    if (npc) npc.remember = [...npc.remember, ...n.remember.filter((x) => x.trim())].slice(-MEMORIES);
  }
  const steps = new Set(w.thread.steps.map((s) => s.id));
  w.stepsDone = [...new Set([...w.stepsDone, ...g.steps_done.filter((s) => steps.has(s))])];
  w.marks = [...w.marks.filter((m) => !g.used_marks.includes(m)), ...g.new_marks.filter((m) => m.trim())];
  w.pc = { ...w.pc, condition: tells(g.pc.condition) ? w.pc.condition : g.pc.condition, items: g.pc.items };
  w.scene = g.scene;
}

export function applyGm(story, g) {
  const w = story.world;
  const harm = story.turn.roll ? bandFor(story.turn.roll.bands, story.turn.roll.n).harm : 'none';
  const trace = story.turn.traceGiven;
  if (trace) { const n = w.npcs.find((x) => x.id === trace.id); n.tracesGiven = [...(n.tracesGiven || []), trace.tier]; }
  moveWorld(w, g);
  w.quiet = g.something_changed ? 0 : w.quiet + 1;
  // The dice decide death, not the model: the rolled band is final either way.
  story.turn = { ...story.turn, stage: 'writer', events: g.events, dies: harm === 'death' };
}

// ---- Cheat mode: the player tells the gamemaster what should happen ----

const COMMON_WORDS = new Set(`the and was were his her hers she him you not are has had but for all any can did get let now one our out own see too two who why yet its make made
  have that this with from they them their then than when what will would should could just only really secretly secret actually know knows known knew been being does doing done
  into over under story turn turns become becomes became there here where which while more most some someone something nobody anyone everyone never always ever also even still very
  much many want wants like tell told say says said think thinks person people character thing things mine myself yourself himself herself because about after before again`.split(/\s+/));
const stems = (list) => list.join(' ').toLowerCase().replace(/['’]s\b/g, '').match(/\p{L}{3,}/gu)?.map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)) || [];

/**
 * For something the player wants kept hidden: a test for any telling word of theirs that isn't on the page already.
 * "Have a stranger arrive, who is secretly my aunt" hides only the part with "secretly", unless all of it is to stay hidden.
 */
function tellsOf(story, all) {
  const parts = story.turn.input.text.split(/[.,;:!?\n]|\s(?:and|but|who|while)\s/i);
  const secret = parts.filter((p) => /\bsecretly\b/i.test(p));
  const hide = secret.length ? secret : all ? parts : [];
  const w = story.world;
  const open = new Set(stems([story.setup.name, w.place.name, w.place.look, ...w.place.objects, w.pc.look, w.pc.condition, ...w.pc.items, ...w.npcs.flatMap((n) => [n.name, n.look]), ...story.log.flatMap((t) => t.blocks.map((b) => b.text))]));
  if (secret.length) stems(parts.filter((p) => !secret.includes(p))).forEach((x) => open.add(x));
  const telling = new Set(stems(hide).filter((x) => !COMMON_WORDS.has(x) && !open.has(x)));
  return (text) => stems([text]).some((x) => telling.has(x));
}

/** The world with the changes made. Works on a copy; both the check and the change use it, so they cannot disagree. */
function withCheat(world, c) {
  const w = structuredClone(world);
  const gone = new Set(c.people_gone.map((x) => idOf(w, x)));
  w.npcs = w.npcs.filter((n) => !gone.has(n.id));
  for (const p of c.people_set) {
    const id = p.id.trim();
    const old = w.npcs.find((n) => n.id === idOf(w, id));
    if (!old) { w.npcs.push({ ...p, id, name: p.name.trim(), present: true, hidden: '', cause: 'none', thinks_of_pc: p.wrong_about_pc, remember: [] }); continue; }
    const seen = ['low', 'middle', 'high'].filter((t) => old.tracesGiven?.includes(t) && old[`trace_${t}`] === p[`trace_${t}`]);
    Object.assign(old, p, { id: old.id, name: p.name.trim(), tracesGiven: seen });
  }
  const removed = new Set(c.facts_removed);
  w.facts = w.facts.filter((f) => !removed.has(f.id));
  for (const f of c.facts_set) {
    const i = w.facts.findIndex((x) => x.id === f.id);
    if (i < 0) w.facts.push(f); else w.facts[i] = f;
  }
  if (c.new_place.length) [w.place] = c.new_place;
  if (c.new_thread.length) { [w.thread] = c.new_thread; w.stepsDone = []; }
  w.pc = { ...w.pc, look: c.pc.look.trim() || w.pc.look };
  moveWorld(w, c);
  return w;
}

export function checkCheat(c, last, story) {
  if (c.verdict === 'only_the_pc') return { errors: [], value: { verdict: c.verdict } };
  const errors = [];
  const before = story.world;
  const pcName = story.setup.name.trim().toLowerCase();
  const ids = c.people_set.map((p) => p.id.trim().toLowerCase());
  if (ids.some((i) => !i || ['world', 'body', 'pc'].includes(i)) || new Set(ids).size !== ids.length) errors.push('each character in people_set needs their own id');
  if (c.people_set.some((p) => !p.look.trim() || !p.truth.trim())) errors.push('each character in people_set needs a look and a truth');
  if (c.people_set.some((p) => (p.honest ? p.lie : !p.lie))) errors.push('an honest character has lie null, and a lying one has a lie');
  for (const g of c.people_gone) if (!before.npcs.some((n) => n.id === idOf(before, g))) errors.push(`there is no character called ${g.slice(0, 40)}`);
  if (c.people_gone.some((g) => ids.includes(idOf(before, g).toLowerCase()))) errors.push('a character cannot be both in people_set and in people_gone');
  if (c.facts_set.some((f) => !f.id.trim() || !f.truth.trim())) errors.push('each fact needs an id and a truth');
  if (c.facts_set.some((f) => !f.in_the_open && f.signs.length < 2)) errors.push('each hidden fact needs at least two signs');
  if (minutes(c.time) === null) errors.push('time must look like "Day 1, 21:00"');
  if (c.new_place.length > 1 || c.new_place.some((p) => !p.name.trim() || !p.look.trim())) errors.push('new_place holds one place with a name and a look, or nothing');
  if (c.new_thread.length > 1) errors.push('new_thread holds one thread, or nothing');
  for (const t of c.new_thread) {
    if (!t.steps.length || t.steps.length > 4) errors.push('a new thread needs 1 to 4 steps');
    if (t.steps.some((s) => !s.id.trim() || minutes(s.at) === null) || new Set(t.steps.map((s) => s.id)).size !== t.steps.length) errors.push('each step needs its own id and a time like "Day 1, 21:00"');
  }
  if (errors.length) return { errors };

  const w = withCheat(before, c);
  const names = w.npcs.map((n) => n.name.toLowerCase());
  if (names.some((n) => !n || n === pcName) || new Set(names).size !== names.length) errors.push("each character needs their own name that isn't the PC's");
  if (w.npcs.length > 8) errors.push('there can be at most 8 characters');
  if (w.facts.length > 12) errors.push('there can be at most 12 facts');
  for (const n of c.npcs) if (!w.npcs.some((x) => x.id === idOf(w, n.id))) errors.push(`npcs names ${n.id.slice(0, 40)}, who is not in the story`);

  const secrets = secretsOf(w);
  const leaks = leakTest(secrets);
  const tellsIt = tellsOf(story, c.keep_hidden);
  const public_ = [...c.new_place.flatMap((p) => [p.name, p.look, ...p.objects]), w.pc.look, w.pc.condition, ...w.pc.items, ...c.people_set.flatMap((p) => [p.name, p.look])];
  if (public_.some(leaks)) errors.push('the place, the pc or a look repeats a secret, and the player sees those');
  if (public_.some(tellsIt)) errors.push('the direction is to stay hidden, but the place, the pc or a look gives it away');

  const ctx = { pcName: story.setup.name, npcNames: [...new Set([...before.npcs, ...w.npcs].map((n) => n.name))], openRoll: false };
  const cleaned = cleanEvents(c.events, { npcs: w.npcs, secrets, last, max: 5, ctx });
  const events = cleaned.events.filter((e) => !tellsIt(e.text));
  if (!last) {
    errors.push(...cleaned.errors);
    if (events.length < cleaned.events.length) errors.push('the direction is to stay hidden, but an event or a spoken line touches it; show something ordinary instead');
  }
  return { errors, value: { ...c, events: events.length ? events : [{ id: 'quiet', actor: 'world', type: 'sense', text: 'A little time passes.' }] } };
}

/** Make it so. What was there before is kept until the turn is finished, in case the player takes it back. */
export function applyCheat(story, c) {
  if (c.verdict === 'only_the_pc') {
    story.returned = { ...story.turn.input, code: c.verdict };
    story.turn = null;
    return;
  }
  const { world, attempts } = story;
  story.world = withCheat(world, c);
  story.world.quiet = 0;
  if (c.new_place.length) story.world.since = story.log.length; // what was seen elsewhere is out of sight
  const changed = new Set([...c.people_set.map((p) => p.id), ...c.people_gone].map((x) => idOf(world, x)));
  story.attempts = attempts.filter((a) => !changed.has(idOf(world, a.target))); // they are not who they were, so old results don't bind
  story.turn = { ...story.turn, stage: 'writer', events: c.events, before: { world, attempts } };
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
  const name = (id) => npcs.find((n) => n.id === id).name;
  const speech = events.filter((e) => e.type === 'speech');
  const out = [];
  const placed = new Set();
  for (const b of blocks) {
    if (b.kind !== 'npc') { out.push({ kind: b.kind, text: b.text.trim() }); continue; }
    const e = speech.find((x) => x.id === b.ref);
    if (!e || placed.has(e.id)) continue;
    placed.add(e.id);
    out.push({ kind: 'npc', ref: e.id, name: name(e.actor), text: e.text });
  }
  speech.forEach((e, i) => {
    if (placed.has(e.id)) return;
    const earlier = speech.slice(0, i).map((x) => x.id);
    const after = out.findLastIndex((b) => earlier.includes(b.ref));
    out.splice(after < 0 ? out.length : after + 1, 0, { kind: 'npc', ref: e.id, name: name(e.actor), text: e.text });
    placed.add(e.id);
  });
  return out;
}

/** Every sentence about to be shown, numbered for the Checker. */
export const numbered = (blocks) => blocks
  .flatMap((b, block) => splitSentences(b.text).map((text) => ({ block, kind: b.kind === 'npc' ? 'speech' : b.kind, text })))
  .map((s, i) => ({ n: i + 1, ...s }));

/** What one of the two code tiers flags. Spoken lines were checked when they arrived, and characters may say "you" freely. */
export const flaggedBy = (test, sentences, story) => sentences
  .filter((s) => s.kind !== 'speech')
  .map((s) => ({ n: s.n, why: test(s.text, ruleContext(story, s.kind)) }))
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
  if (story.turn.before) Object.assign(story, story.turn.before);
  story.returned = { ...story.turn.input, code: null };
  story.turn = null;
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
  const { turn } = story;
  const label = turn.roll ? bandResult(turn.roll).result : null;
  story.log.push({
    id: turn.id, input: turn.input,
    roll: turn.roll ? { n: turn.roll.n, label } : null,
    blocks: blocks.map(({ kind, name, text }) => ({ kind, ...(name && { name }), text })),
  });
  if (turn.attempt) story.attempts = [...story.attempts, { ...turn.attempt, result: label, ...(turn.roll && { good: goodNumbers(turn.roll.bands) }) }].slice(-ATTEMPTS);
  story.dead = !!turn.dies;
  story.turn = null;
}

/** The story as the player saw it. No secrets, and no key. */
export function asText(story) {
  const out = [story.title || 'New story', ''];
  const thoughts = [...story.thoughts];
  const flush = (upTo) => { while (thoughts.length && thoughts[0].after <= upTo) out.push(`(${story.setup.name} thinks: ${thoughts.shift().text})`, ''); };
  story.log.forEach((t, i) => {
    flush(i);
    if (isCheat(t.input)) out.push(`[Cheat mode: ${t.input.text}]`, '');
    else if (t.input) out.push(t.input.kind === 'say' ? `${story.setup.name}: ${inMarks(t.input.text)}` : `> ${t.input.text}`, '');
    if (t.roll) out.push(`[${t.roll.n}: ${t.roll.label}]`, '');
    t.blocks.forEach((b) => out.push(b.kind === 'npc' ? `${b.name}: “${b.text}”` : b.text, ''));
  });
  flush(Infinity);
  if (story.dead) out.push(`${story.setup.name} died here.`, '');
  return out.join('\n');
}
