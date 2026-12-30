// The story as data, and every change a turn may make to it. No model calls, no storage, no page.
import { bandFor, bandProblems, goodNumbers, leanFor, readTier, rollTextProblem } from './dice.js';
import { badSentences, bluntProblem, leakTest, spokenOnly, splitSentences, withoutBad } from './pcrule.js';

const RECENT = { referee: 4, gm: 12, writer: 4 };
const MEMORIES = 12;
const ATTEMPTS = 10;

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

const typed = (input) => (input.kind === 'say' ? { player_says: input.text } : { player_does: input.text });
const shown = (log, n) => log.slice(-n).map((t) => ({
  ...(t.input && typed(t.input)),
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
    ...m.log.slice(-RECENT.referee).flatMap((t) => t.blocks.map((b) => b.text))].join('\n');
}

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
    const { setup, world: w, turn } = m;
    const now = minutes(w.time);
    const r = turn.roll;
    return {
      time: w.time, place: w.place,
      character: { ...sheet(setup), backstory: setup.past }, lore: setup.world, style_and_tone: setup.style, keep_out: setup.keepOut,
      pc: w.pc, facts: w.facts, characters: w.npcs, thread: w.thread,
      steps_done: w.stepsDone,
      steps_due: w.thread.steps.filter((s) => !w.stepsDone.includes(s.id) && minutes(s.at) <= now),
      marks: w.marks, turns_without_change: w.quiet, scene: w.scene,
      recent_turns: shown(m.log, RECENT.gm),
      input: typed(turn.input),
      ...(r && { rolled: bandResult(r) }),
      ...(turn.cost && { cost_of_trying_again: turn.cost }),
      ...(turn.reading && { READING: turn.reading }),
      ...(turn.lean && { lean: turn.lean }),
    };
  },
  writer: (m) => {
    const { setup, world: w, turn } = m;
    const acting = new Set(turn.events.map((e) => e.actor));
    const names = Object.fromEntries(w.npcs.map((n) => [n.id, n.name]));
    return {
      style_and_tone: setup.style, keep_out: setup.keepOut,
      place: { name: w.place.name, look: w.place.look },
      looks: w.npcs.filter((n) => n.present || acting.has(n.id)).map((n) => ({ name: n.name, look: n.look })),
      recent_turns: shown(m.log, RECENT.writer),
      ...(turn.input && { input: typed(turn.input) }),
      ...(turn.roll && { result: bandResult(turn.roll).result }),
      events: turn.events.map((e) => ({ id: e.id, actor: names[e.actor] || e.actor, type: e.type, text: e.text })),
    };
  },
  /** No secrets, no thoughts, and nothing about how a secret roll went. */
  checker: ({ setup, turn, world }, { sentences }) => ({
    pc_name: setup.name,
    pc_look: world.pc.look,
    characters: world.npcs.map((n) => n.name),
    ...(turn.input && { input: typed(turn.input) }),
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
  ...world.facts.map((f) => f.truth),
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
    story.returned = { text: turn.input.text, code: r.verdict };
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

export function applyGm(story, g) {
  const w = story.world;
  const harm = story.turn.roll ? bandFor(story.turn.roll.bands, story.turn.roll.n).harm : 'none';
  w.time = g.time;
  const trace = story.turn.traceGiven;
  if (trace) { const n = w.npcs.find((x) => x.id === trace.id); n.tracesGiven = [...(n.tracesGiven || []), trace.tier]; }
  for (const n of g.npcs) {
    const npc = w.npcs.find((x) => x.id === n.id);
    Object.assign(npc, { hidden: n.hidden, cause: n.cause, present: n.present, plan: n.plan, next: n.next, thinks_of_pc: n.thinks_of_pc });
    npc.remember = [...npc.remember, ...n.remember.filter((x) => x.trim())].slice(-MEMORIES);
  }
  const steps = new Set(w.thread.steps.map((s) => s.id));
  w.stepsDone = [...new Set([...w.stepsDone, ...g.steps_done.filter((s) => steps.has(s))])];
  w.marks = [...w.marks.filter((m) => !g.used_marks.includes(m)), ...g.new_marks.filter((m) => m.trim())];
  w.pc = { ...w.pc, condition: tells(g.pc.condition) ? w.pc.condition : g.pc.condition, items: g.pc.items };
  w.scene = g.scene;
  w.quiet = g.something_changed ? 0 : w.quiet + 1;
  // The dice decide death, not the model: the rolled band is final either way.
  story.turn = { ...story.turn, stage: 'writer', events: g.events, dies: harm === 'death' };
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

export function takeBack(story) {
  story.returned = { text: story.turn.input.text, code: null };
  story.turn = null;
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
    if (t.input) out.push(t.input.kind === 'say' ? `${story.setup.name}: ${inMarks(t.input.text)}` : `> ${t.input.text}`, '');
    if (t.roll) out.push(`[${t.roll.n}: ${t.roll.label}]`, '');
    t.blocks.forEach((b) => out.push(b.kind === 'npc' ? `${b.name}: “${b.text}”` : b.text, ''));
  });
  flush(Infinity);
  if (story.dead) out.push(`${story.setup.name} died here.`, '');
  return out.join('\n');
}
