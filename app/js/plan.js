// The Director's hidden plan, and the snapshot: how things stand after each page.
// The plan holds secrets and goes only to the gamemaster. The snapshot is made from the page alone, so it holds none, and the journal may show it.
import { chapterView, lasts, lineOf, notesOn, quotesUnsaid, sharedWith, shownTurn, summedUpTo } from './memory.js';
import { badSentences, bluntProblem, leakTest, recapProblem } from './pcrule.js';
import { alike, AWAY, calendarFor, COMMON_WORDS, here, hintsOf, labelOf, minutes, nameParts, openThreads, personOf, placeOf, present, secretsOf, shownHere, spot, stems } from './world.js';

const PAGES = 5; // the plan is looked at again after this many pages
const SOONER = 3; // and after this many when something big has happened, so never more often than once in three
const LATE = 60; // minutes after which a dated event that hasn't come counts as missed
const FULL_PAGES = 6; // the Director reads this many pages in full, and one line for each older one that is in no chapter yet
const LEAST = 5;
const MOST = 8;
const CATCH_UP = 6; // pages a snapshot reads when earlier ones failed
const KEPT = { things: 60, people: 8, gone: 200 }; // people: only the small things. What lasts is kept elsewhere, for good

export const newPlan = () => ({
  plan: null, // { premise, heading, chapter: { n, title, question }, events: [{ id, what, grown_from, when, where, needs, final, done, dropped }], scene, elsewhere, fresh, past, made, time, news: [{ turn, text }] }
  // How things stood after page `turn`. `things` and `places` last: what has changed, moved or been given beats what was first written about it.
  // `time` is when that was. `people` is what became true of someone since the Keeper's notes, and `gone` lists the notes that no longer hold.
  now: null, // { turn, time, standing, in_progress, weather, at_hand, things: [{ name, state, where, at, turn }], places: { id: text }, people: { id: [] }, gone: [], left: { id: text } }
  // `left` is where people went, as far as a page showed.
});

// ---- The plan ----

export const eventsToCome = (plan) => (plan?.events || []).filter((e) => !e.done && !e.dropped);
/** The chapter is over when its last event has happened. If events were dropped instead, the same chapter gets new ones. */
const turned = (plan) => plan.events.some((e) => e.final && e.done) || plan.events.every((e) => e.done);
/** An event whose time came and went after the plan was made. */
const missed = (plan, w) => eventsToCome(plan).some((e) => { const t = minutes(e.when); return t !== null && minutes(plan.time) !== null && t > minutes(plan.time) && t + LATE <= minutes(w.time); });

/** Whether the Director should look at the plan: there is none, it is old, or something big has happened since. */
export function planDue(story) {
  const { plan, log, world } = story;
  if (!plan) return true;
  const since = log.length - plan.made;
  if (since >= PAGES) return true;
  return since >= SOONER && (turned(plan) || !eventsToCome(plan).length || !!plan.stale || !!plan.news?.length || missed(plan, world));
}

export const sceneHolds = ({ plan, world }) => !!plan && (!plan.scene_at || plan.scene_at === world.at);

/** What the gamemaster is told: the way ahead, and the part that is due now. */
export function planFor({ plan, world: w }) {
  if (!plan) return {};
  // An event without a time but with a place waits until the PC is there, and then it comes first.
  const waits = (e) => !!e.where && minutes(e.when) === null;
  const isHere = (e) => placeOf(w, e.where)?.id === w.at;
  const open = eventsToCome(plan);
  const next = [...open.filter((e) => waits(e) && isHere(e)), ...open.filter((e) => !waits(e))];
  const there = open.filter((e) => waits(e) && !isHere(e));
  return {
    plan: {
      premise: plan.premise, heading: plan.heading, chapter: `${plan.chapter.title}: ${plan.chapter.question}`,
      events_happened: plan.events.filter((e) => e.done).map((e) => e.what),
      due_next: next.slice(0, 2).map((e) => ({ id: e.id, what: e.what, when: waits(e) ? 'now that the PC is here' : e.when, ...(e.needs && { needs: e.needs }) })),
      later: next.slice(2).map(({ id, what }) => ({ id, what })),
      ...(there.length && { when_the_pc_is_there: there.map(({ id, what, where }) => ({ id, what, where })) }),
      ...(sceneHolds({ plan, world: w }) && { this_scene: plan.scene }), elsewhere: plan.elsewhere, not_used_yet: plan.fresh,
    },
  };
}

export const directorData = (m) => {
  const { setup, world: w, plan, log } = m;
  const from = summedUpTo(m);
  const between = log.slice(from, Math.max(from, log.length - FULL_PAGES));
  return {
    character: { name: setup.name, body: setup.body, skills: setup.skills, habits: setup.habits, past: setup.past, ...(setup.start && { start: setup.start }) },
    lore: setup.world, style_and_tone: setup.style, keep_out: setup.keepOut,
    ...(m.behind && { material: m.behind }), // always, because its dated events go on through the whole story
    time: w.time, ...calendarFor(m, [setup.world, setup.start, m.behind]), place: here(w).name, places: w.places.map((p) => p.name),
    people: w.npcs.map((n) => ({
      name: n.name, at: n.at, nature: n.nature, wants: n.wants, ...(n.hidden !== n.keeps && { hidden: n.hidden }), keeps: n.keeps, truth: n.truth, lie: n.lie, ties: n.ties, plan: n.plan, thinks_of_pc: n.thinks_of_pc,
      ...(n.remember.length && { remembers: [...n.remember.slice(0, -5).filter(lasts).slice(-10), ...n.remember.slice(-5)] }),
      ...(m.notes.lasting?.[n.id]?.length && { between_them_and_the_pc: sharedWith(m, n.id, 0) }),
    })),
    ...(m.notes.vows?.length && { pc_has_promised: m.notes.vows.map((v) => v.text) }),
    facts: w.facts.map((f) => ({ truth: f.truth, ...(f.in_the_open && { in_the_open: true }) })),
    plots: openThreads(w).map((t) => ({ question: t.question, steps: t.steps.filter((s) => !t.done.includes(s.id)).map(({ id, at, event }) => ({ id, at, event })) })),
    ...(m.chapters.length && { story_so_far: chapterView(m).map((c) => ({ summary: c.summary, matters: c.matters })) }),
    // Pages too new for a chapter and too old to be given in full, so that nothing falls in between.
    ...(between.length && { pages_between: between.map((t, i) => ({ turn: from + i + 1, line: lineOf(t) })) }),
    recent_pages: log.slice(-FULL_PAGES).map((t) => shownTurn(t, { cheats: true, when: true })),
    ...(plan && { plan: {
      premise: plan.premise, heading: plan.heading, chapter: plan.chapter, events: plan.events.filter((e) => !e.dropped), scene: plan.scene, elsewhere: plan.elsewhere, fresh: plan.fresh, past: plan.past,
      chapter_has_turned: turned(plan),
      ...(plan.news?.length && { has_happened_since: plan.news.map((n) => n.text) }),
      ...(plan.events.some((e) => e.dropped) && { no_longer_possible: plan.events.filter((e) => e.dropped).map((e) => e.what) }),
    } }),
  };
};

/** The plan may say what others do and what arrives. A line that decides for the PC is sent back, then left out. */
export function checkDirector(a, last, story) {
  const errors = [];
  const ctx = { pcName: story.setup.name, npcNames: story.world.npcs.map((n) => n.name), kind: 'event' };
  const forPc = (text) => badSentences(text, ctx, bluntProblem).length > 0;
  const ids = new Set();
  const visit = (e) => /\bnext (?:there|visit|time)\b/i.test(e.when) || !e.when.trim();
  const given = a.events.map((e) => ({ ...e, where: placeOf(story.world, e.where)?.name || '' }));
  const lost = given.findIndex((e, i) => visit(e) && !e.where && a.events[i].where.trim());
  if (lost >= 0) errors.push(`event ${a.events[lost].id}: where must be a name from places`);
  const events = given.filter((e) => {
    const id = e.id.trim();
    const why = !id || !e.what.trim() ? 'needs an id and what happens' : ids.has(id) ? 'has an id that is used already' : forPc(e.what) ? 'decides what the PC says, thinks or does; plan the situation instead' : null;
    if (why) { errors.push(`event ${id || '?'} ${why}`); return false; }
    ids.add(id);
    return true;
  }).slice(0, MOST);
  if (a.events.length < LEAST || a.events.length > MOST) errors.push(`a chapter has ${LEAST} to ${MOST} events`);
  if (events.filter((e) => e.final).length !== 1 || !events.at(-1)?.final) errors.push('exactly one event is final, and it comes last');
  if (!a.premise.trim() || !a.chapter.title.trim()) errors.push('premise and the chapter title are needed');
  if (events.length < (last ? 3 : LEAST)) return { errors: errors.length ? errors : ['there are too few events'] };
  const scene = { ...a.scene, presses: a.scene.presses.filter((p) => !forPc(p.wants)) };
  const steps = new Map(openThreads(story.world).flatMap((t) => t.steps.filter((s) => !t.done.includes(s.id)).map((s) => [s.id, s])));
  const changed = (a.steps_changed || []).filter((s) => {
    const why = !steps.has(s.id) ? 'is no step of a plot' : s.at.trim() && minutes(s.at) === null ? 'needs a time like "Day 3, 20:00", or an empty one if it can\'t happen any more' : s.at.trim() && minutes(s.at) < minutes(story.world.time) ? 'would be in the past' : forPc(s.event) ? 'decides what the PC does' : null;
    if (why) errors.push(`steps_changed ${s.id || '?'} ${why}`);
    return !why;
  });
  const value = { ...a, steps_changed: changed, scene, events: events.map((e, i) => ({ ...e, final: i === events.length - 1 })), elsewhere: a.elsewhere.slice(0, 6), fresh: a.fresh.slice(0, 4) };
  return { errors: last ? [] : errors, value };
}

/** The title of a chapter is on the page, so it must not give anything away. */
function publicTitle(story, title) {
  const { world: w, plan } = story;
  const open = new Set(stems([...Object.values(story.setup), ...story.log.flatMap((t) => t.blocks.map((b) => b.text)), ...Object.values(story.known.places).map((p) => p.name)].filter((x) => typeof x === 'string')));
  const secrets = [...secretsOf(w), ...hintsOf(w), ...plan.events.map((e) => e.what), plan.premise, plan.heading, plan.chapter.question];
  const hidden = new Set(stems(secrets).filter((x) => !COMMON_WORDS.has(x) && !open.has(x)));
  return leakTest(secrets)(title) || stems([title]).some((x) => hidden.has(x)) ? '' : title;
}

/** `where` is the place the scene was planned for. Elsewhere it no longer holds. */
export function applyDirector(story, a, at, where = story.world.at) {
  const old = story.plan;
  const fresh = !old || turned(old);
  const past = old ? [...(old.past || []), ...(fresh ? [{ title: old.chapter.title, how: a.last_chapter.trim() }] : [])] : [];
  const done = fresh ? [] : old.events.filter((e) => e.done);
  const have = new Set(done.map((e) => e.id));
  const dropped = fresh ? [] : old.events.filter((e) => e.dropped);
  const isDropped = (e) => dropped.some((d) => alike(d.what, e.what));
  story.plan = {
    premise: a.premise, heading: a.heading,
    chapter: { n: old ? old.chapter.n + (fresh ? 1 : 0) : 1, title: fresh ? a.chapter.title.trim() : old.chapter.title, question: a.chapter.question },
    events: [...done, ...a.events.filter((e) => !have.has(e.id) && !isDropped(e)).map((e) => ({ ...e, done: false }))],
    scene: a.scene, scene_at: where, elsewhere: a.elsewhere, fresh: a.fresh, past, made: at, time: story.log[at - 1]?.time || '',
    news: (old?.news || []).filter((n) => n.turn > at), // what happened while the plan was being written counts for the next one
  };
  // The clock out of sight follows what was played. A step that has come due while this was being written stays as it is.
  const now = minutes(story.world.time);
  for (const c of a.steps_changed || []) {
    const t = openThreads(story.world).find((x) => x.steps.some((s) => s.id === c.id) && !x.done.includes(c.id));
    if (!t || (c.at.trim() && minutes(c.at) < now)) continue;
    t.steps = c.at.trim() ? t.steps.map((s) => (s.id === c.id ? { ...s, at: c.at.trim(), event: c.event.trim() || s.event } : s)).sort((x, y) => minutes(x.at) - minutes(y.at)) : t.steps.filter((s) => s.id !== c.id);
  }
  story.plan.chapter.shown = fresh ? publicTitle(story, story.plan.chapter.title) : old.chapter.shown;
}
/** Which planned events have happened or can't happen any more, and what else is big enough for a new plan. */
export function markPlan(story, { done = [], dropped = [], news = [] }) {
  if (!story.plan) return;
  const gone = (e) => !e.done && !done.includes(e.id) && dropped.includes(e.id);
  const turn = story.log.length + 1;
  const more = [...news, ...story.plan.events.filter((e) => gone(e) && !e.dropped).map((e) => `Can't happen any more: ${e.what}`)].map((text) => ({ turn, text }));
  story.plan = {
    ...story.plan, news: [...(story.plan.news || []), ...more].slice(-12),
    events: story.plan.events.map((e) => (done.includes(e.id) ? { ...e, done: true, dropped: false } : gone(e) ? { ...e, dropped: true } : e)),
  };
}

// ---- The snapshot ----

/** The pages no snapshot has covered yet, and always the last two. */
const pagesFor = ({ log, now }) => ({ from: Math.max(0, Math.min(log.length - 2, Math.max(now?.turn || 0, log.length - CATCH_UP))) });
/** Those still without a line of their own for the journal. */
const unlined = ({ log }, from) => log.flatMap((t, i) => (i >= from && !t.gist ? [i + 1] : []));

export const snapshotData = (m) => {
  const { world: w, now, log, notes } = m;
  const { from } = pagesFor(m);
  const pages = log.slice(from);
  const about = new Set([...present(w).map((n) => n.id), ...pages.flatMap((t) => t.blocks.map((b) => b.who)).filter(Boolean)]);
  return {
    pc_name: m.setup.name, time: w.time,
    place: { name: here(w).name, look: here(w).look, objects: here(w).objects, ...(now?.places?.[w.at] && { now: now.places[w.at] }) },
    // Only those a page has shown: the rest is the gamemaster's to know.
    people_here: present(w).filter((n) => shownHere(m, n)).map(labelOf), pc: { condition: w.pc.condition, carrying: w.pc.items, ...(notes.vows?.length && { promises: notes.vows.map((v) => v.text) }) },
    ...(now && { before: { standing: now.standing, in_progress: now.in_progress, weather: now.weather, at_hand: now.at_hand } }),
    things: (now?.things || []).map(({ name, state, where }) => ({ name, state, where })),
    notes_on_people: w.npcs.filter((n) => about.has(n.id)).map((n) => ({ who: labelOf(n), notes: sharedWith(m, n.id, 10) })),
    topics: Object.keys(notes.lore || {}),
    lines_for: unlined(m, from),
    pages: pages.map((t, i) => ({ n: from + i + 1, ...shownTurn(t, { when: true }) })),
  };
};
/** Small, and only a help: anything that thinks for the PC is left out, and nothing is ever sent back for it. */
export function checkSnapshot(a, last, story) {
  const ctx = { pcName: story.setup.name, npcNames: story.world.npcs.map((n) => n.name) };
  const isPc = (who) => /^you$/i.test(who.trim()) || nameParts(story.setup.name).some((p) => who.toLowerCase().includes(p.toLowerCase()));
  const given = snapshotData(story);
  const fine = (text, most = 240) => !!text.trim() && text.length <= most && !badSentences(text, ctx, recapProblem).length && !quotesUnsaid(text, given.pages);
  const lines = new Set(given.lines_for);
  return { errors: [], value: {
    left: a.left.filter((x) => { const n = !isPc(x.who) && personFor(story.world, x.who); return n && !a.standing.some((s) => personFor(story.world, s.who) === n) && (!x.where.trim() || fine(x.where, 120)); }),
    pc_no_longer_has: a.pc_no_longer_has.filter((x) => given.pc.carrying.includes(x)),
    standing: a.standing.filter((s) => s.who.trim() && fine(isPc(s.who) ? `You ${s.doing}` : s.doing)).slice(0, 10), // a note may leave out who it is about
    in_progress: fine(a.in_progress) ? a.in_progress : '', weather: fine(a.weather) ? a.weather : '',
    at_hand: a.at_hand.filter((x) => fine(x)).slice(0, 12), lore: a.lore.filter((l) => l.topic.trim() && l.topic.length <= 60 && fine(l.fact)).slice(0, 3),
    place_now: fine(a.place_now, 400) ? a.place_now.trim() : '',
    things: a.things.filter((t) => t.name.trim() && t.name.length <= 60 && t.state.length + t.where.length <= 200 && [t.state, t.where].every((x) => !x.trim() || fine(x))).slice(0, 12),
    people: a.people.filter((p) => !isPc(p.who) && personFor(story.world, p.who)).map((p) => ({ who: p.who, now: p.now.filter((x) => fine(x)).slice(0, 4), lasting: (p.lasting || []).filter((x) => fine(x, 320)).slice(0, 4), no_longer_true: p.no_longer_true })),
    pc_promises: (a.pc_promises || []).filter((x) => fine(x, 320)).slice(0, 3), pc_promises_settled: a.pc_promises_settled || [],
    lines: a.lines.filter((l) => lines.has(l.n) && fine(l.line, 320)),
  } };
}
const personFor = (w, who) => w.npcs.find((n) => labelOf(n).toLowerCase() === who.trim().toLowerCase()) || personOf(w, who);
const plainName = (s) => s.trim().toLowerCase().replace(/^(?:the|a|an|your|his|her|their)\s+/, '');

export function applySnapshot(story, { lore, lines, things, people, left, pc_no_longer_has: lost, place_now: placeNow, pc_promises: vows = [], pc_promises_settled: settled = [], ...now }, at) {
  if (story.now?.turn > at) return;
  const old = { things: [], places: {}, people: {}, gone: [], left: {}, ...story.now };
  const next = { turn: at, time: story.log[at - 1]?.time || '', ...now, things: [...old.things], places: { ...old.places }, people: { ...old.people }, gone: [...old.gone], left: { ...old.left } };
  for (const t of things) {
    const i = next.things.findIndex((x) => plainName(x.name) === plainName(t.name));
    // What the PC carries goes where they go, so it isn't also "on the roof".
    const thing = { name: t.name.trim(), state: t.state.trim(), where: t.where.trim().replace(/^(you (?:have|carry|hold) (?:it|them)|with you)\b.*$/i, '$1'), at: story.world.at, turn: at };
    if (i >= 0) next.things.splice(i, 1);
    next.things.push(thing); // the newest last
  }
  // "mattock, against the wall" in at_hand is newer than "in your hand" from three pages ago.
  for (const x of now.at_hand) {
    const [what, ...rest] = x.split(',');
    const t = next.things.find((y) => y.turn < at && plainName(y.name) === plainName(what));
    if (t && rest.join(',').trim()) next.things[next.things.indexOf(t)] = { ...t, where: rest.join(',').trim(), turn: at };
  }
  next.things = next.things.slice(-KEPT.things);
  if (placeNow) next.places[story.world.at] = placeNow;
  const lasting = { ...story.notes.lasting };
  for (const p of people) {
    const { id } = personFor(story.world, p.who);
    const over = (x) => p.no_longer_true.some((y) => alike(x, y));
    next.gone.push(...[...(story.notes.people[id] || []), ...(lasting[id] || [])].filter((x) => over(x) && !next.gone.includes(x)));
    lasting[id] = (lasting[id] || []).filter((x) => !over(x));
    const mine = (next.people[id] || []).filter((x) => !over(x));
    const have = [...notesOn({ ...story, now: next }, id).filter((x) => !over(x)), ...mine];
    const fresh = (list) => list.map((x) => x.trim()).filter((x, i, all) => x && !have.some((y) => alike(x, y)) && all.indexOf(x) === i);
    // What lasts goes where nothing is ever dropped, also from the older notes. Of the rest, only the newest stay.
    lasting[id].push(...mine.filter(lasts), ...fresh([...(p.lasting || []), ...p.now.filter(lasts)]));
    next.people[id] = [...mine.filter((x) => !lasts(x)), ...fresh(p.now.filter((x) => !lasts(x) && !p.lasting?.some((y) => alike(x, y))))].slice(-KEPT.people);
  }
  next.gone = next.gone.slice(-KEPT.gone);
  const quoted = (x) => [...x.matchAll(/["“]([^"“”]{8,})["”]/g)].map((q) => q[1].toLowerCase());
  const held = (story.notes.vows || []).filter((v) => !settled.includes(v.text));
  const said = (x) => held.some((v) => alike(v.text, x) || quoted(x).some((q) => v.text.toLowerCase().includes(q))); // code has it already, word for word
  story.notes = { ...story.notes, lasting, vows: [...held, ...vows.map((x) => x.trim()).filter((x) => x && !said(x)).map((text) => ({ turn: at, text }))] };
  const w = story.world;
  for (const s of now.standing) { const n = personFor(w, s.who); if (n) delete next.left[n.id]; }
  for (const x of left) { const n = personFor(w, x.who); if (n) next.left[n.id] = x.where.trim() || 'nobody saw where'; }
  story.now = next;
  // What the gamemaster forgot to write down is made good: who has gone, and what the PC no longer has. Not while a turn is being played.
  if (!story.turn && story.log.length === at) {
    for (const x of left) { const n = personFor(w, x.who); const to = spot(w, x.where); if (n?.at === w.at) n.at = to && to !== w.at ? to : AWAY; }
    if (lost.length) w.pc = { ...w.pc, items: w.pc.items.filter((x) => !lost.includes(x)) };
  }
  for (const { n, line } of lines) if (story.log[n - 1]) story.log[n - 1].gist = line.trim();
  const kept = { ...story.notes.lore };
  for (const { topic, fact } of lore) {
    const key = Object.keys(kept).find((k) => k.toLowerCase() === topic.trim().toLowerCase()) || topic.trim();
    if (!(kept[key] || []).some((f) => alike(f, fact))) kept[key] = [...(kept[key] || []), fact.trim()];
  }
  story.notes = { ...story.notes, lore: kept };
}

/** The things that count now, for those who write what happens next. `page` leaves out what is neither here nor carried. */
export function thingsNow({ now, world: w }, { page = false } = {}) {
  const near = (t) => t.at === w.at || /\b(?:you|your)\b/i.test(t.where) || present(w).some((n) => t.where.includes(labelOf(n)));
  return (now?.things || []).filter((t) => !page || near(t)).slice(page ? -20 : -40).map(({ name, state, where }) => ({ name, state, where }));
}
