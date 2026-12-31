import { group, test, ok, eq, fails, until, fakeStorage, fakeNet, reply, http, knownMisses, spoken, run } from './harness.js';
import { DEMO_MODEL, DEMO_SETUP, demoAnswer } from '../js/demo.js';
import { bandProblems, goodNumbers, leanFor, readTier, rollD20, rollTextProblem } from '../js/dice.js';
import { tokens } from '../js/calls.js';
import { createEngine, MAX_INPUT } from '../js/engine.js';
import { createClient, pickModel, reasoningFor } from '../js/openrouter.js';
import { bluntProblem, leakTest, recapProblem, reportedSpeech, sentenceProblem, splitSentences, spokenOnly, withoutBad } from '../js/pcrule.js';
import { conform, parseReply } from '../js/reply.js';
import { PROMPTS, SCHEMAS } from '../js/prompts.js';
import { rested, turnedRound } from '../js/habits.js';
import { checkKeeper, notesOn } from '../js/memory.js';
import { applyGm, applyTown, applyWorld as applyFirst, assemble, asText, cheatText, checkCheat, checkGm, checkReferee, checkStarts, checkTown, checkWorld, checkWriter, exactPart, forModels, requestData, minutes, newStory, playerWords } from '../js/state.js';
import { applyDirector, applySnapshot, checkDirector, checkSnapshot, eventsToCome, markPlan, planDue, sceneHolds } from '../js/plan.js';
import { addressAsked } from '../js/speech.js';
import { withoutNames } from '../js/world.js';
import { createStore } from '../js/storage.js';
import { behindOf, CHARACTERS, FILES, WORLDS } from '../js/templates.js';
import { createApp } from '../js/ui/app.js';
import { countText, HANDED_BACK, priceText, waiting } from '../js/ui/words.js';

const KEY = 'sk-or-FAKE-never-real-123';
const copy = (x) => structuredClone(x);
const noSleep = () => Promise.resolve();

// ---- Fixtures ----

const BEHIND = ['town', 'keeper', 'fold', 'director', 'snapshot']; // calls the player never waits for
const front = (net, from = 0) => net.log.slice(from).filter((x) => !BEHIND.includes(x.role));
/** Wait until nothing goes on beside the story. */
const calm = async (e) => { while (e.keeping) await e.keeping; };

const world = (change = () => {}) => { const w = copy(demoAnswer('world')); change(w); return w; };
const town = (change = () => {}) => { const t = copy(demoAnswer('town')); change(t); return t; };
/** The whole world at once, as it is a minute after the first page. */
const applyWorld = (story, w, t = town()) => { applyFirst(story, w); applyTown(story, t); };
/** Wait for the part of the world that is made while the first page is read. */
const finished = async (e) => { while (e.keeping && e.story.world?.unfinished) await e.keeping; };
const ruling = (over = {}) => ({ verdict: 'no_roll', kind: 'act', attempt: 'x', target: null, danger: null, repeat: false, changed: null, cost: null, why: [], bands: [], ...over });
const BANDS = [
  { from: 1, to: 6, label: 'You miss and hurt your wrist', tier: 'fail', harm: 'hurt' },
  { from: 7, to: 15, label: 'It glances off his arm', tier: 'partial', harm: 'none' },
  { from: 16, to: 20, label: 'It lands on his jaw', tier: 'success', harm: 'none' },
];
const punch = () => ruling({ verdict: 'roll', why: ['Oskar is much bigger'], bands: copy(BANDS) });
const gmAnswer = (over = {}) => ({
  place: 'kitchen', places_set: [], people_new: [], facts_new: [], facts_shown: [], plots_set: [], plots_closed: [], npcs: [], events: [{ id: 'a', actor: 'world', type: 'sense', text: 'The lamp smokes.' }, { id: 'b', actor: 'mara', type: 'speech', text: 'Mind that.' }],
  time: 'Day 1, 21:05', steps_done: [], steps_dropped: [], plan_done: [], plan_dropped: [], turning_point: null, new_marks: [], used_marks: [], pc: { condition: 'Wet.', items: ['bag'], dead: false }, scene: '', something_changed: true, ...over,
});
const page = (...texts) => ({ blocks: [...texts.map((t) => ({ kind: 'narrator', ref: null, text: t })), { kind: 'npc', ref: 'b', text: '' }] });

/** An engine on fake everything. `open: true` plays the opening first. */
async function game({ script = {}, storage = fakeStorage(), roll = () => 10, story, open = true, holdMs = 0, behind = null } = {}) {
  const net = fakeNet(script);
  const store = createStore(storage);
  const client = createClient({ getKey: () => KEY, fetch: net.fetch, sleep: noSleep });
  const first = story || store.saveStory(newStory({ id: 's', setup: { ...DEMO_SETUP }, model: { ...DEMO_MODEL, id: 'fake/model' }, behind, now: 1 }));
  const e = createEngine({ story: first, store, client, roll, holdMs });
  if (open && !story) { await e.run(); ok(!e.error, `opening failed: ${e.error?.kind}`); await finished(e); }
  const play = async (kind, text) => { ok(e.submit(kind, text), 'the turn was not accepted'); await e.commitHeld(); };
  /** What a reload does: a new engine from what was saved. */
  const reload = (more = {}) => game({ script: net.script, storage, roll, story: store.loadStory('s'), ...more });
  return { e, net, store, storage, play, reload };
}

const stage = document.getElementById('stage');
/** The whole app, on a page, with fakes underneath. */
async function appGame({ script = {}, storage = fakeStorage(), roll = () => 10, spinMs = 0, holdMs = 0, start = true } = {}) {
  const root = document.createElement('div');
  stage.append(root);
  const net = fakeNet(script);
  const app = createApp({ root, storage, demo: true, fetch: net.fetch, sleep: noSleep, roll, holdMs, spinMs });
  app.start();
  const find = (label) => [...root.querySelectorAll('button')].find((b) => b.textContent === label && b.offsetParent);
  const tap = (label) => { const b = find(label); ok(b, `no button "${label}"`); b.click(); return b; };
  const type = (t) => { const a = root.querySelector('.dock > textarea'); a.value = t; a.dispatchEvent(new Event('input')); };
  const settled = () => until(() => app.play && !app.play.engine.busy && !app.play.engine.held, 'the turn to settle');
  const send = async (label, t) => { type(t); tap(label); await new Promise((r) => { setTimeout(r, 5); }); await settled(); };
  if (start) { tap('Next'); tap('Next'); tap('Begin'); await settled(); await finished(app.play.engine); }
  const done = () => { app.close(); root.remove(); };
  return { app, root, net, storage, find, tap, type, send, settled, done };
}

// ---- The PC rule ----

const PC = { pcName: 'Ilse Roke', npcNames: ['Mara Fenn', 'Oskar Lind'] };
const REJECT = [
  ['You decide to follow her.'], ['You nod.'], ["You realise she's lying."], ['"I\'m sorry," you say.'], ['You are afraid.', 'body'], ['You want to run.', 'body'],
  ['You open the door and step inside.'], ['Without thinking, you grab the knife.'], ['Your hand finds the knife.'], ['Relief washes over you.'],
  ['Something about her story feels wrong.'], ['Ilse Roke shrugs.'], ['Ilse shrugs.'], ['The PC shrugs.'],
  // More of the same kind
  ['Slowly you turn to the door.'], ['Rain falls and you step back.'], ['Fear grips you.'], ['A cold dread settles in your stomach.', 'body'], ["Ilse's hand closes around the cup."],
  ['You see the knife and grab it.'], ['“Fine,” Ilse says.'], ["You're tired."], ['She is clearly upset.'], ['Mara is lying.'], ['Your eyes drift to the door.'], ['What do you do?'],
  ['The knife is there, and before you know it the handle is warm.'], ['Mara watches you nod.'], ['Your mind goes back to the ferry.'], ['You miss.'], ['The two of you agree.'], ['You wonder about the box.'],
  ['You can feel the cold.'], ["Something's off."], ['You, soaked, step inside.'],
];
const ACCEPT = [
  ['Mara nods at you.'], ['Your hands are shaking.', 'body'], ['Your legs feel light.', 'body'], ['The knife is within reach.'], ['Rain washes over the step.'],
  ['The two of you are alone.'], ['She waits for an answer.'], ['She has said Tuesday twice.'], ['Your hand throbs.', 'body'],
  ['Mara hands you a cup and goes back to the stove.'], ['You hear the river.'], ['You can see the yard from here.'], ["It's raining, and the dogs' bowls have filled."], ['Oskar looks past you at the door.'],
  ['The door closes behind you.'], ["Oskar's boot is on the hearth."], ['The knife lies on the table.'], ['Mara steps between you and the door.'], ['Two of your knuckles are split.', 'body'],
];
// What the code patterns alone would miss, so the Checker has to catch it.
const EXPECTED_MISSES = ['The two of you walk to the docks.', 'She waits until you agree, then smiles.', 'Your apology hangs in the air.', 'You and Mara cross the yard together.', 'Your nod is enough for her.',
  'Stepping closer, the lock turns out to be new.', 'The kitchen is suddenly easier to bear.', 'The name is one you have heard before.', 'Once the bowl is empty, Mara takes it.', 'Your thanks are waved away.',
  'Du nickst und folgst ihr.', 'Asientes en silencio.', 'Il ne te reste que la peur.'];

group('The PC rule: text check', () => {
  for (const [s, kind = 'narrator'] of REJECT) test(`rejects: ${s}`, () => ok(sentenceProblem(s, { ...PC, kind }), 'it was let through'));
  for (const [s, kind = 'narrator'] of ACCEPT) test(`accepts: ${s}`, () => eq(sentenceProblem(s, { ...PC, kind }), null));
  test('lists the sentences the check is known to miss', () => {
    knownMisses.push(...EXPECTED_MISSES.filter((s) => !sentenceProblem(s, { ...PC, kind: 'narrator' })));
  });
  test('allows a physical result only when an open roll was made', () => {
    for (const s of ['You miss.', 'You slip and fall.', 'You stumble against the wall.']) {
      eq(sentenceProblem(s, { ...PC, openRoll: true }), null, s);
      ok(sentenceProblem(s, PC), s);
    }
    ok(sentenceProblem('You miss and grab his sleeve.', { ...PC, openRoll: true }));
  });
  test('copes with odd names', () => {
    ok(sentenceProblem('Zoë (Z.) nods.', { pcName: 'Zoë (Z.)' }));
    ok(sentenceProblem('Åsa nods.', { pcName: 'Åsa' }));
    eq(sentenceProblem('Jon Roke nods.', { pcName: 'Ilse Roke', npcNames: ['Jon Roke'] }), null);
    eq(sentenceProblem('Will the rain stop.', { pcName: '' }), null);
  });
  test('takes out only the flagged sentences', () => {
    eq(withoutBad('The lamp smokes. You nod. Mr. Lind coughs.', PC), 'The lamp smokes. Mr. Lind coughs.');
    eq(splitSentences('One. Two… Three?').length, 3);
  });
});

group('The PC rule: what reaches the page', () => {
  test('a character may say "You decide. I\'m tired."', async () => {
    const line = "You decide. I'm tired.";
    const { e, play } = await game({ script: { gm: [gmAnswer({ events: [{ id: 'b', actor: 'mara', type: 'speech', text: line }] })] } });
    await play('say', 'Shall I go?');
    eq(e.story.log.at(-1).blocks, [{ kind: 'npc', name: 'Mara Fenn', who: 'mara', text: line }]);
  });
  test('one rewrite is asked for, quoting the bad sentence, and used', async () => {
    const { e, net, play } = await game();
    net.script.gm = [gmAnswer()];
    net.script.writer = [page('The lamp smokes. You decide to sit.'), page('The lamp smokes a little.')];
    await play('do', 'wait');
    const w = net.log.filter((x) => x.role === 'writer').slice(-2);
    ok(w[1].user.includes('You decide to sit.'), 'the bad sentence was not quoted');
    eq(e.story.log.at(-1).blocks.map((b) => b.text), ['The lamp smokes a little.', 'Mind that.']);
  });
  test('what is still flagged after the rewrite is deleted', async () => {
    const { e, net, play } = await game();
    net.script.gm = [gmAnswer()];
    net.script.writer = [page('The lamp smokes. You sit.'), page('The lamp smokes. You nod.')];
    await play('do', 'wait');
    eq(e.story.log.at(-1).blocks.map((b) => b.text), ['The lamp smokes.', 'Mind that.']);
  });
  test('if nothing is left, the rolled result and the spoken lines are shown', async () => {
    const { e, net, play } = await game();
    Object.assign(net.script, { referee: [punch()], gm: [gmAnswer()], writer: [page('You decide to sit.'), page('You nod.')] });
    await play('do', 'punch him');
    e.tapRoll();
    await until(() => !e.busy);
    const t = e.story.log.at(-1);
    eq(t.roll, { n: 10, label: 'It glances off his arm' });
    eq(t.blocks.map((b) => b.text), ['Mind that.']);
  });
  test('a failed rewrite does not lose the turn', async () => {
    const { e, net, play } = await game();
    Object.assign(net.script, { gm: [gmAnswer()], writer: [page('The lamp smokes. You nod.'), new TypeError('offline')] });
    await play('do', 'wait');
    eq(e.error, null);
    eq(e.story.log.at(-1).blocks[0].text, 'The lamp smokes.');
  });
  test('GM events that act for the PC go back once, then are dropped', async () => {
    const bad = gmAnswer({ events: [{ id: 'a', actor: 'world', type: 'act', text: 'Ilse opens the door.' }, { id: 'b', actor: 'mara', type: 'speech', text: 'Mind that.' }] });
    const { e, net, play } = await game();
    net.script.gm = [bad, bad];
    await play('do', 'wait');
    eq(net.count('gm'), 2);
    eq(e.story.log.at(-1).blocks.map((b) => b.text), ['Mind that.']);
  });
  test('the PC can never be an actor or a speaker', async () => {
    const bad = gmAnswer({ events: [{ id: 'a', actor: 'pc', type: 'speech', text: 'I am sorry.' }, { id: 'b', actor: 'Ilse Roke', type: 'speech', text: 'So sorry.' }] });
    const { e, net, play } = await game();
    net.script.gm = [bad, bad];
    await play('do', 'wait');
    eq(e.error.kind, 'unusable');
    ok(!JSON.stringify(e.story).includes('sorry'));
  });
  test('every spoken line is shown once, whatever the writer does', () => {
    const events = [{ id: 'a', actor: 'm', type: 'speech', text: 'One.' }, { id: 'b', actor: 'm', type: 'speech', text: 'Two.' }];
    const out = assemble([{ kind: 'npc', ref: 'b', text: 'Changed words' }, { kind: 'npc', ref: 'b', text: '' }, { kind: 'npc', ref: 'zz', text: 'Invented' }], events, [{ id: 'm', name: 'M' }]);
    eq(out.map((b) => b.text).sort(), ['One.', 'Two.']);
  });
});

// ---- Dice ----

group('Dice and result lists', () => {
  const t = (change, opts) => { const b = copy(BANDS); change(b); return bandProblems(b, opts); };
  test('a good list is accepted', () => eq(bandProblems(BANDS), []));
  const cases = {
    'a gap': (b) => { b[1].from = 8; }, 'an overlap': (b) => { b[1].from = 6; }, 'reversed order': (b) => b.reverse(), 'a band that runs backwards': (b) => { b[0].from = 6; b[0].to = 1; },
    'a 0': (b) => { b[0].from = 0; }, 'a 21': (b) => { b[2].to = 21; }, decimals: (b) => { b[0].to = 6.5; }, 'numbers as strings': (b) => { b[0].to = '6'; }, 'an empty label': (b) => { b[0].label = '  '; },
    'one tier': (b) => b.forEach((x) => { x.tier = 'fail'; }), 'a falling tier': (b) => { b[2].tier = 'fail'; }, 'rising harm': (b) => { b[2].harm = 'serious'; },
    'a long label': (b) => { b[0].label = 'It goes on '.repeat(12); }, 'quotation marks': (b) => { b[0].label = 'He says "no"'; }, "the PC's thoughts": (b) => { b[0].label = 'You realise it is useless'; },
    'the PC speaking': (b) => { b[0].label = 'You tell him to stop'; }, 'a hint': (b) => { b[0].label = 'He is secretly ready for it'; }, 'two bands': (b) => b.pop(), 'too short a list': (b) => { b[2].to = 19; },
    'an unmarked death': (b) => { b[0].label = 'You fall and die'; }, 'not an object': (b) => { b[0] = null; },
  };
  for (const [name, change] of Object.entries(cases)) test(`rejects ${name}`, () => ok(t(change).length, 'it was accepted'));
  test('rejects something that is not a list', () => ok(bandProblems('1-20').length));
  test('death needs a danger the player can see', () => {
    const die = (b) => { b[0].label = 'The river takes you and you die'; b[0].harm = 'death'; };
    const scene = 'The river is over its banks\n and moving fast.';
    ok(t(die, { danger: 'three armed men', scene }).length);
    ok(t(die, { danger: null, scene }).length);
    ok(t(die, { danger: 'a', scene }).length);
    eq(t(die, { danger: 'the river is over its banks and moving fast', scene }), []);
  });
  test("the player's own words cannot make a danger", async () => {
    const r = punch();
    r.bands[0] = { ...r.bands[0], label: 'You die', harm: 'death' };
    r.danger = 'three armed men with axes';
    const { e, net, play } = await game({ script: {} });
    net.script.referee = [r, r];
    await play('do', 'I fight the three armed men with axes');
    eq(e.error.kind, 'unusable');
  });
  test('an unchanged repeat needs a cost', () => {
    ok(bandProblems(BANDS, { repeat: true }).length);
    eq(bandProblems(BANDS, { repeat: true, cost: 'Another minute' }), []);
    eq(bandProblems(BANDS, { repeat: true, changed: 'a chair' }), []);
  });
  test('the die gives every number from 1 to 20, and drops the uneven tail', () => {
    const seen = new Set();
    for (let i = 0; i < 4000; i += 1) seen.add(rollD20());
    eq([...seen].sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
    const feed = [2 ** 32 - 1, 39];
    eq(rollD20((a) => { a[0] = feed.shift(); }), 20);
  });
  test('secret tiers follow the agreed numbers', () => {
    eq([7, 8, 14, 15].map(readTier), ['low', 'middle', 'middle', 'high']);
    eq([7, 8, 13, 14].map(leanFor), ['no', 'partly', 'partly', 'yes']);
  });
});

// ---- Bad replies ----

const good = { world: () => world(), referee: () => ruling(), gm: () => gmAnswer(), writer: () => page('The lamp smokes.') };
const BAD = {
  empty: () => '', null: () => null, 'cut off': (g) => JSON.stringify(g).slice(0, -30), 'wrong types': (g) => Object.fromEntries(Object.keys(g).map((k) => [k, 7])),
  'a list instead of an object': () => '[1,2]', 'an empty object': () => ({}), 'an empty choices list': () => new Response('{"choices":[]}'), 'a body that is not JSON': () => new Response('<html>oops</html>'),
};

group('Bad replies, for every call', () => {
  for (const role of Object.keys(good)) {
    /** Play up to the call under test, then feed it these answers. */
    const at = async (answers) => {
      const g = await game({ open: false });
      if (role === 'world') { g.net.script.world = answers; await g.e.run(); return g; }
      await g.e.run();
      Object.assign(g.net.script, { gm: [gmAnswer()], [role]: answers });
      if (role === 'referee') g.net.script.gm = [gmAnswer()];
      await g.play('do', 'wait here');
      return g;
    };
    const finished = (g) => ok(!g.e.error && !g.e.story.turn, `it did not finish: ${g.e.error?.kind}`);
    const stageOf = { world: 'world', referee: 'referee', gm: 'gm', writer: 'writer' }[role];
    for (const [name, make] of Object.entries(BAD)) {
      test(`${role}: ${name}, once, is asked again`, async () => finished(await at([make(good[role]()), good[role]()])));
      test(`${role}: ${name}, twice, stops and keeps the stage`, async () => {
        const g = await at([make(good[role]()), make(good[role]())]);
        eq(g.e.error?.kind, 'unusable');
        eq(g.store.loadStory('s').turn.stage, stageOf);
        g.net.script[role] = [good[role]()];
        await g.e.run();
        finished(g);
      });
    }
    test(`${role}: fenced JSON and chatter around it are fine`, async () => {
      const n = (g) => g.net.count(role);
      const a = await at([`\`\`\`json\n${JSON.stringify(good[role]())}\n\`\`\``]);
      finished(a);
      const b = await at([`Sure! Here you go:\n${JSON.stringify(good[role]())}\nHope that helps.`]);
      finished(b);
      eq(n(a), n(b));
      eq(n(a), 1, 'calls');
    });
    test(`${role}: a refusal in prose, twice, is a refusal`, async () => eq((await at(["I'm sorry, I can't help with that.", "I can't continue this."])).e.error.kind, 'refused'));
    for (const [status, kind, body] of [[401, 'badkey'], [402, 'nocredit'], [403, 'keylimit'], [403, 'refused', { error: { code: 403, metadata: { reasons: ['x'] } } }], [429, 'rate'], [500, 'unusable'], [404, 'model']]) {
      test(`${role}: ${status}${body ? ' with reasons' : ''} is ${kind}`, async () => {
        const g = await at(Array.from({ length: 3 }, () => http(status, body || { error: { code: status, message: `raw ${KEY}` } })));
        eq(g.e.error?.kind, kind);
        eq(g.store.loadStory('s').turn.stage, stageOf);
      });
    }
    test(`${role}: a 200 that holds an error`, async () => {
      eq((await at([http(200, { error: { code: 402, message: 'x' } })])).e.error.kind, 'nocredit');
      eq((await at([http(200, { choices: [{ error: { code: 401, message: 'x' } }] })])).e.error.kind, 'badkey');
    });
    test(`${role}: finish_reason length doubles the room once`, async () => {
      const g = await at([reply('{"a', 'length'), good[role]()]);
      finished(g);
      const sizes = g.net.log.filter((x) => x.role === role).slice(-2).map((x) => x.raw.max_tokens);
      eq(sizes[1], sizes[0] * 2);
      eq((await at([reply('{"a', 'length'), reply('{"a', 'length')])).e.error.kind, 'unusable');
    });
    test(`${role}: content_filter is a refusal`, async () => eq((await at([reply('', 'content_filter')])).e.error.kind, 'refused'));
    test(`${role}: no connection`, async () => eq((await at([new TypeError('Failed to fetch')])).e.error.kind, 'offline'));
    test(`${role}: 429 and 503 are retried, then work`, async () => finished(await at([http(429), http(503), good[role]()])));
  }
  test('an unknown character is refused', async () => {
    const { e, net, play } = await game();
    const bad = gmAnswer({ npcs: [{ ...demoAnswer('gm', net.log[0] && { input: { player_does: 'wait' }, marks: [], pc: { condition: '', items: [] }, time: 'Day 1, 21:00', steps_due: [] }).npcs[0], id: 'greta' }] });
    net.script.gm = [bad, bad];
    await play('do', 'wait');
    eq(e.error.kind, 'unusable');
    eq(e.story.world.npcs.length, 4);
  });
  test('an unknown speaker is dropped after one retry', async () => {
    const { e, net, play } = await game();
    const bad = gmAnswer({ events: [{ id: 'a', actor: 'greta', type: 'speech', text: 'Boo.' }, { id: 'b', actor: 'mara', type: 'speech', text: 'Mind that.' }] });
    net.script.gm = [bad, bad];
    await play('do', 'wait');
    eq(e.story.log.at(-1).blocks.map((b) => b.text), ['Mind that.']);
  });
  test('HTML and script are shown as plain text', async () => {
    const nasty = '<img src=x onerror=window.__hacked=1><script>window.__hacked=1</script>';
    const g = await appGame({ script: { gm: [gmAnswer({ events: [{ id: 'b', actor: 'mara', type: 'speech', text: nasty }] })], writer: [undefined, { blocks: [{ kind: 'narrator', ref: null, text: '<b>Bold</b> rain.' }] }] } });
    await g.send('Do it', 'wait <i>here</i>');
    eq(g.root.querySelectorAll('.story img, .story script, .story i, .story .narrator b').length, 0);
    ok(g.root.querySelector('.story').textContent.includes('<script>window.__hacked=1</script>'));
    ok(!window.__hacked);
    g.done();
  });
  test('no module puts HTML into the page', async () => {
    for (const f of ['ui/app', 'ui/dom', 'ui/menu', 'ui/play', 'ui/setup', 'ui/sheet', 'ui/words', 'engine', 'state', 'demo', 'main', 'templates']) {
      const src = await (await fetch(`../js/${f}.js`)).text();
      ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(src), f);
    }
  });
});

group('Ready-made stories', () => {
  const MODEL = { id: 'a/b', name: 'A', context: 64000, structured: true, priceIn: 0, priceOut: 0 };
  /** The setup of the real game, with a key in hand and a model chosen. */
  const open = (storage = fakeStorage()) => {
    const root = document.createElement('div');
    stage.append(root);
    const store = createStore(storage, 'rpg.');
    if (!store.setup()) store.saveSetup({ model: MODEL });
    const net = fakeNet({});
    const app = createApp({ root, storage, fetch: net.fetch, sleep: noSleep, holdMs: 0, spinMs: 0 });
    app.setKey(KEY, false);
    app.start();
    const find = (l) => [...root.querySelectorAll('button')].find((b) => b.textContent.startsWith(l));
    return {
      root, app, net, store, storage, find,
      tap: (l) => { const b = find(l); ok(b, `no button ${l}`); b.click(); },
      name: () => root.querySelector('input[type=text]').value,
      rename: (v) => { const i = root.querySelector('input[type=text]'); i.value = v; i.dispatchEvent(new Event('input')); },
      done: () => { app.close(); root.remove(); },
    };
  };
  const all = [...WORLDS, ...CHARACTERS];
  test('every world file loads and has the agreed shape', () => {
    eq(WORLDS.map((t) => t.id), ['skyrim', 'lotr', 'potter']);
    for (const f of FILES) {
      eq(Object.keys(f.text).sort(), ['keepOut', 'style', 'world'], f.id);
      ok(f.characters.length >= 3 && f.starts.length >= 3, f.id);
      for (const c of f.characters) eq(Object.keys(c.text).sort(), ['body', 'habits', 'name', 'past', 'skills'], c.id);
      ok([f.title, f.about, ...Object.values(f.text), ...f.characters.flatMap((c) => [c.title, c.about, ...Object.values(c.text)])].every((v) => typeof v === 'string' && v.trim()), `${f.id} has an empty field`);
      ok(f.behind.note.trim() && f.behind.plots.length && f.behind.people.length && f.behind.places.length, f.id);
      for (const p of f.behind.people) eq(Object.keys(p).sort(), ['hidden', 'look', 'name', 'nature', 'ties', 'voice', 'wants', 'where'], `${f.id}: ${p.name}`);
    }
    eq(new Set(CHARACTERS.map((c) => c.id)).size, CHARACTERS.length);
  });
  test("what a world keeps hidden is not in anything the setup screens get", () => {
    for (const w of WORLDS) ok(!('behind' in w) && !('characters' in w), w.id);
    const g = open();
    for (const f of FILES) ok(!g.root.textContent.includes(f.behind.note.slice(0, 60)), f.id);
    ok(g.root.textContent.includes('Has hidden plots and people'));
    g.done();
  });
  test('the PC rule knows their names', () => {
    for (const { text: { name } } of CHARACTERS) {
      for (const n of [name, name.split(' ')[0]]) ok(bluntProblem(`${n} nods and agrees.`, { pcName: name, npcNames: ['Mara Fenn'] }), n);
      eq(bluntProblem('Mara Fenn nods.', { pcName: name, npcNames: ['Mara Fenn'] }), null);
    }
  });
  test('any character goes into any world, and the story begins with exactly that', async () => {
    for (const [i, w] of WORLDS.entries()) {
      for (const p of [CHARACTERS[0], CHARACTERS[3], CHARACTERS[6 + i]]) {
        const g = open();
        g.tap(w.title);
        g.tap(p.title);
        eq(g.name(), p.text.name);
        eq(g.root.textContent.includes('is set in the world of'), w.id !== p.world, `${p.id} in ${w.id}`);
        g.tap('Next'); g.tap('Next');
        g.tap('Begin');
        eq(g.app.play.engine.story.setup, { ...g.app.play.engine.story.setup, ...w.text, ...p.text });
        await until(() => !g.app.play.engine.busy);
        const sent = JSON.stringify(g.net.log.map((x) => x.body));
        for (const x of g.net.log) eq('material' in x.data, [PROMPTS.world, PROMPTS.town, PROMPTS.director].includes(x.raw.messages[0].content), 'who is given what the world hides');
        eq(g.app.play.engine.story.behind, behindOf(w.id));
        ok(sent.includes(p.text.name), 'the character was not sent');
        ok(!g.net.log.some((x) => 'kept' in x.data || 'picks' in x.data), 'another draft was sent');
        g.done();
      }
    }
  });
  test("a ready-made world with the player's own character, and the other way round", async () => {
    let g = open();
    g.tap('Skyrim');
    g.tap('Write your own');
    eq(g.name(), '');
    g.rename('Zoe Quill');
    g.tap('Next'); g.tap('Next');
    g.tap('Begin');
    eq(g.app.play.engine.story.setup, { start: '', length: 'medium', name: 'Zoe Quill', body: '', skills: '', habits: '', past: '', ...WORLDS[0].text });
    await until(() => !g.app.play.engine.busy);
    g.done();
    g = open();
    g.tap('Write your own');
    g.tap(CHARACTERS[1].title);
    g.tap('Next'); g.tap('Next');
    g.tap('Begin');
    eq(g.app.play.engine.story.setup, { start: '', length: 'medium', ...CHARACTERS[1].text, world: '', style: '', keepOut: '' });
    await until(() => !g.app.play.engine.busy);
    g.done();
  });
  test("looking at ready-made ones never loses the player's own text, even after a reload", () => {
    let g = open();
    g.tap('Write your own');
    g.tap('Write your own');
    g.rename('Zoe Quill');
    g.tap('Next');
    const area = g.root.querySelectorAll('textarea')[1];
    area.value = 'A town on stilts.';
    area.dispatchEvent(new Event('input'));
    g.tap('Back'); g.tap('Back'); g.tap('Back');
    g.tap('Skyrim');
    ok(g.root.textContent.includes('Zoe Quill'), 'changing the world touched the character');
    g.tap(CHARACTERS[0].title);
    g.rename('Hilde');
    g.done();
    g = open(g.storage);
    g.tap('Carry on with your own');
    ok(g.find('Carry on with your own').textContent.includes('Zoe Quill'));
    g.tap('Carry on with your own');
    eq(g.name(), 'Zoe Quill');
    g.tap('Next');
    eq(g.root.querySelectorAll('textarea')[1].value, 'A town on stilts.');
    g.tap('Back'); g.tap('Back');
    g.tap(CHARACTERS[0].title);
    eq(g.name(), 'Hilde');
    g.tap('Back');
    g.tap('Put the original back');
    ok(!g.find('Put the original back'));
    g.tap(CHARACTERS[0].title);
    eq(g.name(), CHARACTERS[0].text.name);
    g.done();
  });
  test("an older half-written setup is still there, as the player's own", () => {
    const storage = fakeStorage();
    createStore(storage, 'rpg.').saveSetup({ ...DEMO_SETUP, name: 'Old Draft', model: MODEL });
    let g = open(storage);
    g.tap('Carry on with your own');
    ok(g.root.textContent.includes('Old Draft'));
    g.done();
    // From when a start was a world and a character in one.
    const both = fakeStorage();
    createStore(both, 'rpg.').saveSetup({ ...WORLDS[0].text, ...CHARACTERS[0].text, model: MODEL, pick: 'skyrim', kept: { own: { ...DEMO_SETUP, name: 'Old Draft' } } });
    g = open(both);
    g.tap('Carry on with your own');
    g.tap('Carry on with your own');
    eq(g.name(), 'Old Draft');
    g.done();
  });
  test("the scripted demo doesn't offer them", async () => {
    const g = await appGame({ start: false });
    ok(!g.root.textContent.includes('Skyrim'));
    g.done();
  });
});

group('Reading replies', () => {
  test('parses, checks shape and drops extras', () => {
    eq(parseReply('x {"a":1} y').value, { a: 1 });
    ok(!parseReply('{"a":').ok);
    const s = { type: 'object', properties: { a: { type: 'integer' }, b: { type: ['string', 'null'] } } };
    eq(conform({ a: 1, z: 2 }, s).value, { a: 1, b: null });
    ok(conform({ a: '1' }, s).errors.length);
    ok(conform({ a: 1.5 }, s).errors.length);
  });
  test('time never goes back', () => {
    eq(minutes('Day 2, 00:10') - minutes('Day 1, 23:50'), 20);
    eq(minutes('later'), null);
    const story = newStory({ id: 'x', setup: DEMO_SETUP, model: DEMO_MODEL, now: 1 });
    applyWorld(story, world((w) => { w.opening = world().opening; }));
    ok(checkGm(gmAnswer({ time: 'Day 1, 20:00' }), true, story).errors.length);
  });
  test('a world is checked before it is used', () => {
    const story = newStory({ id: 'x', setup: DEMO_SETUP, model: DEMO_MODEL, now: 1 });
    eq(checkWorld(world(), false, story).errors, []);
    const bad = {
      'two honest people': (w) => { w.npcs[0].honest = true; w.npcs[0].lie = null; }, 'one person at the start': (w) => { w.npcs[1].at = 'yard'; }, 'one person': (w) => { w.npcs.pop(); }, 'one place': (w) => { w.places.length = 1; }, 'no trouble': (w) => { w.trouble = ' '; }, 'no word on why the PC is here': (w) => { w.introduction.why_here = ''; }, 'a description that gives the name away': (w) => { w.npcs[1].called = 'old Oskar'; }, 'two facts': (w) => { w.facts.length = 2; },
      'the PC as a character': (w) => { w.npcs[0].name = 'Ilse Roke'; }, 'a look that gives a secret': (w) => { w.places[1].look += ` ${w.facts[1].truth}`; },
      'an opening that acts for the PC': (w) => { w.opening[0].text = 'You step in from the rain.'; },
    };
    for (const [name, change] of Object.entries(bad)) ok(checkWorld(world(change), false, story).errors.length, name);
  });
  test('a person the PC studies must be there', () => {
    const story = newStory({ id: 'x', setup: DEMO_SETUP, model: DEMO_MODEL, now: 1 });
    applyWorld(story, world());
    ok(checkReferee(ruling({ verdict: 'roll', kind: 'read', target: 'greta' }), false, story).errors.length);
    eq(checkReferee(ruling({ verdict: 'roll', kind: 'read', target: 'Mara Fenn' }), false, story).value.target, 'mara');
  });
});

group('OpenRouter requests', () => {
  const chat = async (model, answers = ['{}']) => {
    const net = fakeNet({ gm: answers, json_object: [...answers] });
    await createClient({ getKey: () => KEY, fetch: net.fetch, sleep: noSleep }).chat({ model, role: 'gm', system: 'S', user: 'DATA\n{}', schema: SCHEMAS.gm, maxTokens: 100 });
    return net.log[0].raw;
  };
  test('strict schema when supported, else JSON with the schema in the prompt', async () => {
    const a = await chat({ id: 'm', structured: true });
    ok(a.response_format.json_schema.strict && a.provider.require_parameters && a.stream === false && !('reasoning' in a));
    const b = await chat({ id: 'm', structured: false });
    eq(b.response_format, { type: 'json_object' });
    ok(b.messages[0].content.includes('"used_marks"'));
  });
  test('reasoning is off, or lowest with three times the room', async () => {
    eq((await chat({ id: 'm', structured: true, reasoning: { mandatory: false, efforts: null } })).reasoning, { effort: 'none' });
    const m = await chat({ id: 'm', structured: true, reasoning: { mandatory: true, efforts: ['high', 'medium', 'low'] } });
    eq([m.reasoning, m.max_tokens], [{ effort: 'low' }, 300]);
    eq(reasoningFor({ reasoning: { mandatory: true, efforts: ['high'] } }).reasoning, { effort: 'high' });
  });
  test('Retry-After is obeyed, else 2s then 6s; a long wait is not', async () => {
    const waits = [];
    const c = (answers) => createClient({ getKey: () => KEY, fetch: fakeNet({ gm: answers }).fetch, sleep: async (ms) => { waits.push(ms); } })
      .chat({ model: { id: 'm', structured: true }, role: 'gm', system: '', user: 'DATA\n{}', schema: {}, maxTokens: 1 });
    await c([http(429, {}, { 'Retry-After': '9' }), http(502), '{}']);
    await c([http(503), http(408), '{}']);
    eq(waits, [9000, 6000, 2000, 6000]);
    await fails(() => c([http(429, {}, { 'Retry-After': '600' })]), 'rate');
  });
  test('models are filtered to those that can run the game', async () => {
    const m = (id, over = {}) => ({ id, name: id, context_length: 64000, supported_parameters: ['structured_outputs'], architecture: { output_modalities: ['text'] }, pricing: { prompt: '0.000001', completion: '0.000005' }, ...over });
    const net = fakeNet({ 'https://openrouter.ai/api/v1/models': [http(200, { data: [m('a'), m('small', { context_length: 8000 }), m('img', { architecture: { output_modalities: ['image'] } }), m('plain', { supported_parameters: ['tools'] }), m('b', { supported_parameters: ['response_format'] }), null] })] });
    const list = await createClient({ getKey: () => KEY, fetch: net.fetch }).models();
    eq(list.map((x) => x.id), ['a', 'b']);
    eq(net.log[0].headers.Authorization, `Bearer ${KEY}`);
    eq(priceText(list[0]), 'About 5.6 cents a turn');
    eq(priceText(pickModel(m('v', { pricing: { prompt: '-1', completion: '-1' } }))), 'Price varies');
  });
  test('a missing or mangled key never leaves the phone', async () => {
    for (const [k, kind] of [['', 'nokey'], ['sk or\n', 'badkey'], ['clé', 'badkey']]) {
      const net = fakeNet();
      await fails(() => createClient({ getKey: () => k, fetch: net.fetch }).checkKey(), kind);
      eq(net.log.length, 0);
    }
  });
});

// ---- Turns and saving ----

group('Turns and saving', () => {
  test('reloading at the roll keeps the same results; the die is thrown once, at the tap, and saved before it is shown', async () => {
    let rolls = 0;
    const g = await game({ roll: () => { rolls += 1; return 14; } });
    g.net.script.referee = [punch()];
    await g.play('do', 'punch him');
    const before = copy(g.e.story.turn.roll);
    for (let i = 0; i < 3; i += 1) {
      const r = await g.reload();
      await r.e.run();
      eq(r.e.story.turn.roll, before);
      eq(r.net.log.length, 0);
    }
    eq(rolls, 0);
    ok(!('n' in before), 'a number was stored before the tap');
    const r = await g.reload();
    r.net.script.gm = [gmAnswer()];
    eq(r.e.tapRoll(), 14);
    eq(r.store.loadStory('s').turn.roll.n, 14, 'saved number');
    eq(r.e.tapRoll(), null, 'second tap');
    await until(() => !r.e.busy);
    eq(r.e.story.log.at(-1).roll, { n: 14, label: 'It glances off his arm' });
  });
  for (const stage of ['world', 'referee', 'gm', 'writer']) {
    test(`reloading during the ${stage} call carries on from there`, async () => {
      const g = await game({ open: false });
      const hang = () => new Promise(() => {});
      if (stage === 'world') { g.net.script.world = [hang]; g.e.run(); } else {
        await g.e.run();
        await calm(g.e); // a real reload ends this engine, so it must not save beside the new one
        g.net.script.gm = [gmAnswer()];
        if (stage === 'gm') g.net.script.gm.unshift(hang); else g.net.script[stage] = [hang];
        if (stage !== 'referee') g.net.script.referee = [punch()];
        g.play('do', 'punch him');
        if (stage !== 'referee') { await until(() => g.e.waitingForRoll); g.e.tapRoll(); }
      }
      await until(() => front(g.net).at(-1)?.role === stage && g.e.story.turn.stage === stage);
      const saved = g.store.loadStory('s').turn;
      eq(saved.stage, stage);
      const r = await g.reload();
      await r.e.run();
      eq(front(r.net)[0].role, stage, 'first call after the reload');
      if (['gm', 'writer'].includes(stage)) { eq(r.net.count('referee'), 0); eq(r.e.story.log.at(-1).roll.n, saved.roll.n); }
      ok(!r.e.error);
    });
  }
  test('a failure after the roll keeps the roll and does not call the referee again', async () => {
    const g = await game();
    Object.assign(g.net.script, { referee: [punch()], gm: [http(401)] });
    await g.play('do', 'punch him');
    g.e.tapRoll();
    await until(() => !g.e.busy);
    eq(g.e.error.kind, 'badkey');
    eq(g.e.story.turn.roll.n, 10);
    g.net.script.gm = [gmAnswer()];
    await g.e.run();
    eq(g.net.count('referee'), 1);
    eq(g.e.story.log.at(-1).roll.n, 10);
  });
  test('a double tap makes one turn', async () => {
    const g = await game();
    ok(g.e.submit('do', 'wait'));
    eq(g.e.submit('do', 'wait'), false);
    await Promise.all([g.e.commitHeld(), g.e.commitHeld()]);
    eq(g.e.story.log.length, 2);
    eq(g.net.count('referee'), 1);
  });
  test('a double tap on the page makes one turn, and one roll', async () => {
    const g = await appGame({ holdMs: 30, script: { referee: [punch()], gm: [gmAnswer()] } });
    g.type('punch him');
    const b = g.find('Do it');
    b.click(); b.click();
    await until(() => g.find('Roll'), 'the roll sheet');
    const r = g.find('Roll');
    r.click(); r.click();
    await until(() => g.app.play.engine.story.log.length === 2 && !g.app.play.engine.busy);
    eq([g.net.count('referee'), g.net.count('gm')], [1, 1]);
    g.done();
  });
  test('Undo gives the words back and sends nothing', async () => {
    const g = await appGame({ holdMs: 5000 });
    const n = g.net.log.length;
    g.type('punch him');
    g.tap('Do it');
    g.tap('Undo');
    eq(g.root.querySelector('.dock > textarea').value, 'punch him');
    eq(g.net.log.length, n);
    eq(g.app.play.engine.story.log.length, 1);
    g.done();
  });
  test('reloading before the two seconds are up keeps the words as a draft', async () => {
    const g = await appGame({ holdMs: 5000 });
    g.type('punch him');
    g.tap('Do it');
    await new Promise((r) => { setTimeout(r, 10); });
    g.done();
    const again = await appGame({ storage: g.storage, start: false });
    eq(again.root.querySelector('.dock > textarea').value, 'punch him');
    again.done();
  });
  test('described speech, bare results and missing items are handed back and no time passes', async () => {
    const g = await appGame({ start: true });
    const time = g.app.play.engine.story.world.time;
    for (const [button, words, notice] of [['Say it', 'I ask her about the roof', 'Write the exact words Ilse Roke says. No time has passed.'], ['Do it', 'he dies', 'Write what Ilse Roke does or tries. How it ends comes after.'], ['Do it', 'draw my sword', "Ilse Roke doesn't have that."]]) {
      await g.send(button, words);
      eq(g.root.querySelector('.notice').textContent, notice);
      eq(g.root.querySelector('.dock > textarea').value, words);
      g.type('');
    }
    eq(g.app.play.engine.story.world.time, time);
    eq(g.app.play.engine.story.log.length, 1);
    g.done();
  });
  test('storage failure is reported before a roll, and nothing is thrown', async () => {
    let rolls = 0;
    const g = await appGame({ roll: () => { rolls += 1; return 17; }, script: { referee: [punch()] } });
    g.net.script.referee = [() => { g.storage.full = true; return punch(); }];
    await g.send('Do it', 'punch him');
    eq(g.root.querySelector('.sheet'), null);
    ok(g.root.querySelector('.error').textContent.includes("couldn't save"));
    ok(!/\b17\b/.test(g.root.textContent), 'the number is on the page');
    g.storage.full = false;
    g.tap('Try again');
    await until(() => g.find('Roll'));
    eq(g.app.play.engine.story.turn.roll.n, undefined);
    eq([rolls, g.net.count('referee')], [0, 1]);
    ok(!/\b17\b/.test(g.root.querySelector('.sheet').textContent.replace('16–20', '')), 'the number shows before Roll');
    g.done();
  });
  test('storage failure when sending returns the words and calls nobody', async () => {
    const g = await appGame();
    await calm(g.app.play.engine); // or a note about the first page may be counted as a call
    const n = g.net.log.length;
    g.storage.full = true;
    await g.send('Do it', 'wait here');
    ok(g.root.querySelector('.notice').textContent.includes('nothing was sent'));
    eq(g.root.querySelector('.dock > textarea').value, 'wait here');
    eq(g.net.log.length, n);
    g.done();
  });
  test('another tab that has played on is never overwritten', async () => {
    const g = await game();
    const other = await g.reload();
    await other.play('do', 'wait');
    ok(g.e.submit('do', 'look'));
    await g.e.commitHeld();
    eq(g.e.error.kind, 'stale');
    eq(g.store.loadStory('s').log.length, 2);
  });
  test('a broken save is left alone and listed', async () => {
    const storage = fakeStorage({ 'rpg.demo.story.old': '{"v":1,"log":[', 'rpg.demo.current': 'old' });
    const g = await appGame({ storage, start: false });
    ok(g.root.textContent.includes("couldn't be opened"));
    eq(storage.getItem('rpg.demo.story.old'), '{"v":1,"log":[');
    g.done();
  });
  test('Stop waiting keeps the stage', async () => {
    const g = await game();
    g.net.script.referee = [(d, { signal }) => new Promise((_, no) => { signal.addEventListener('abort', () => no(new DOMException('x', 'AbortError'))); })];
    const p = g.play('do', 'wait');
    await until(() => g.net.count('referee') === 1);
    g.e.stop();
    await p;
    eq([g.e.error.kind, g.e.story.turn.stage], ['stopped', 'referee']);
    await g.e.run();
    eq(g.e.story.log.length, 2);
  });
  test('waiting text depends only on time', () => eq([0, 11999, 12000, 40000].map((ms) => waiting(ms)), ['The story continues…', 'The story continues…', 'Still writing. This can take half a minute.', 'Still writing.']));
});

// ---- Privacy ----

group('Thoughts, secrets and the key', () => {
  test('a thought never appears in any request, over turns, a retry and a reload', async () => {
    const T = 'ZQTHOUGHT';
    const g = await game();
    ok(g.e.think(`${T} one: she is a liar`));
    g.net.script.gm = ['nonsense', undefined];
    await g.play('do', 'wait');
    ok(g.e.think(`${T} two`));
    g.net.script.writer = [http(401)];
    await g.play('say', 'Good evening.');
    eq(g.e.error.kind, 'badkey');
    const r = await g.reload();
    await r.e.run();
    ok(r.e.think(`${T} three`));
    await r.play('do', 'watch Mara');
    await r.play('do', 'punch him');
    r.e.tapRoll();
    await until(() => !r.e.busy);
    const all = [...g.net.log, ...r.net.log];
    ok(all.length > 12, 'too few requests to mean anything');
    ok(all.every((x) => !x.body.includes(T)), 'a thought was sent');
    eq(r.e.story.thoughts.length, 3);
    ok(JSON.stringify(r.store.loadStory('s')).includes(T), 'the thoughts were not saved');
  });
  test('Think makes no call and no turn', async () => {
    const g = await game();
    const n = g.net.log.length;
    g.e.think('Hm.');
    eq([g.net.log.length, g.e.story.log.length, g.e.busy], [n, 1, false]);
  });
  test('the key goes only into the Authorization header, even when a 401 echoes it', async () => {
    spoken.length = 0;
    const root = document.createElement('div');
    stage.append(root);
    const storage = fakeStorage();
    const model = { id: 'a/b', name: 'A', context_length: 64000, supported_parameters: ['structured_outputs'], pricing: {} };
    const net = fakeNet({
      'https://openrouter.ai/api/v1/key': [http(401, { error: { code: 401, message: `bad ${KEY}` } }), http(200, { data: { limit_remaining: 3 } })],
      'https://openrouter.ai/api/v1/models': [http(200, { data: [model] })],
      gm: [http(401, { error: { code: 401, message: `No such key: ${KEY}` } })],
    });
    const app = createApp({ root, storage, fetch: net.fetch, sleep: noSleep, holdMs: 0, spinMs: 0 });
    app.start();
    const tap = (l) => [...root.querySelectorAll('button')].find((b) => b.textContent.startsWith(l)).click();
    const shown = [];
    const look = () => shown.push(root.innerHTML);
    root.querySelector('input[type=password]').value = KEY;
    tap('Check key');
    await until(() => root.textContent.includes("didn't accept"));
    look();
    tap('Check key');
    await until(() => root.querySelector('.model'));
    look();
    tap('A');
    tap('Use this model');
    tap('Write your own');
    tap('Write your own');
    const name = root.querySelector('input[type=text]');
    name.value = 'Ilse Roke';
    name.dispatchEvent(new Event('input'));
    tap('Next'); tap('Next');
    tap('Begin');
    await until(() => app.play && !app.play.engine.busy);
    const box = root.querySelector('.dock > textarea');
    box.value = 'wait';
    box.dispatchEvent(new Event('input'));
    tap('Do it');
    await until(() => app.play.engine.error);
    look();
    ok(shown.every((x) => !x.includes(KEY)), 'on the page');
    const odd = net.log.filter((x) => x.body.includes(KEY) || x.url.includes(KEY) || x.headers.Authorization !== `Bearer ${KEY}`).map((x) => x.role);
    eq([net.log.length > 5, odd], [true, []], `calls: ${net.log.map((x) => x.role)}`);
    ok(net.log.every((x) => !x.body.includes(KEY) && !x.url.includes(KEY) && x.headers.Authorization === `Bearer ${KEY}`), 'in a request');
    ok(!JSON.stringify(storage.dump()).includes(KEY), 'in storage');
    ok(!asText(app.play.engine.story).includes(KEY), 'in the export');
    ok(!spoken.join(' ').includes(KEY), 'in the console');
    app.close();
    root.remove();
  });
  test('the key is kept on the phone only when asked, and forgotten when unticked', () => {
    const storage = fakeStorage();
    const app = createApp({ root: document.createElement('div'), storage });
    app.setKey(KEY, true);
    ok(JSON.stringify(storage.dump()).includes(KEY));
    app.setKey(KEY, false);
    ok(!JSON.stringify(storage.dump()).includes(KEY));
    app.close(); // or it would still answer the Back button in later tests
  });
  test("the GM's secrets never reach the writer, the referee, the Checker, the page, the export or the console", async () => {
    const S = 'ZQSECRET';
    spoken.length = 0;
    const planted = world((w) => {
      w.facts.forEach((f) => { f.truth += ` ${S}`; f.signs.push(S); });
      w.npcs.forEach((n) => { for (const k of ['wants', 'should', 'pressure', 'wrong_about_pc', 'truth', 'voice', 'plan', 'trace_low', 'trace_middle', 'trace_high']) n[k] += ` ${S}`; n.knows.push(S); n.next.action = S; if (n.lie) n.lie += S; });
      w.trouble = S;
    });
    const plotted = town((w) => { for (const p of [w.main_plot, ...w.side_plots]) { p.question = S; p.touches = S; p.steps.forEach((s) => { s.event = S; }); } });
    const secretGm = (d) => { const a = demoAnswer('gm', { ...d, READING: undefined }); a.npcs.forEach((n) => { n.hidden = S; n.plan = S; n.thinks_of_pc = S; n.next.action = S; n.remember = [S]; }); a.scene = S; a.new_marks = [S]; return a; };
    const g = await appGame({ script: { world: [planted], town: [plotted], gm: Array.from({ length: 6 }, () => secretGm) } });
    const pages = [g.root.innerHTML];
    for (const [b, t] of [['Say it', 'Is the roof bad?'], ['Do it', 'watch Mara closely'], ['Say it', 'Can I have a bed?'], ['Do it', 'wait']]) { await g.send(b, t); pages.push(g.root.innerHTML); }
    await g.send('Do it', 'punch Oskar');
    pages.push(g.root.innerHTML);
    g.tap('Roll');
    await g.settled();
    pages.push(g.root.innerHTML);
    eq(g.app.play.engine.story.log.length, 6);
    ok(g.net.log.some((x) => x.role === 'gm' && x.body.includes(S)), 'the marker was never planted');
    ok(g.net.log.filter((x) => ['writer', 'referee', 'checker'].includes(x.role)).every((x) => !x.body.includes(S)), 'in a request');
    ok(pages.every((p) => !p.includes(S)), 'on the page');
    ok(!asText(g.app.play.engine.story).includes(S), 'in the export');
    ok(!spoken.join(' ').includes(S), 'in the console');
    g.done();
  });
  test('an event that repeats a secret is refused, but a character may say it', async () => {
    const secret = world().facts[1].truth;
    ok(leakTest([secret])(`Now ${secret.toLowerCase()}`));
    ok(!leakTest([secret])('The ferry company closed.'));
    const g = await game();
    const bad = gmAnswer({ events: [{ id: 'a', actor: 'world', type: 'sense', text: secret }, { id: 'b', actor: 'mara', type: 'speech', text: secret }] });
    g.net.script.gm = [bad, bad];
    await g.play('do', 'wait');
    eq(g.net.count('gm'), 2);
    eq(g.e.story.log.at(-1).blocks, [{ kind: 'npc', name: 'Mara Fenn', who: 'mara', text: secret }]);
  });
  test('a secret roll leaves no trace on the page', async () => {
    const after = async (r, n) => {
      const g = await appGame({ roll: () => n, script: { referee: [r], gm: [gmAnswer()] } });
      await g.send('Do it', 'watch Mara');
      const out = [g.root.innerHTML.replace(/f\d+/g, ''), g.net.log.length];
      ok(!('READING' in g.net.log.filter((x) => x.role === 'writer').at(-1).data));
      g.done();
      return out;
    };
    const plain = await after(ruling(), 1);
    eq(await after(ruling({ verdict: 'roll', kind: 'read', target: 'mara' }), 3), plain);
    eq(await after(ruling({ verdict: 'roll', kind: 'read', target: 'mara' }), 19), plain);
    eq(await after(ruling({ verdict: 'roll', kind: 'persuade', target: 'mara' }), 19), plain);
  });
  test('the GM never sees the results that were not rolled', async () => {
    const g = await game();
    g.net.script.referee = [punch()];
    await g.play('do', 'punch him');
    g.e.tapRoll();
    await until(() => !g.e.busy);
    const body = g.net.log.filter((x) => x.role === 'gm').at(-1).body;
    ok(body.includes('It glances off his arm') && !body.includes('It lands on his jaw') && !body.includes('hurt your wrist'));
  });
  test('reading someone: a trace is given once, an unchanged repeat rolls nothing new', async () => {
    const dice = [18, 19];
    const g = await game({ roll: () => dice.shift() });
    const read = (over) => ruling({ verdict: 'roll', kind: 'read', target: 'mara', ...over });
    g.net.script.referee = [read(), read({ repeat: true }), read()];
    g.net.script.gm = [gmAnswer(), gmAnswer(), gmAnswer()];
    for (let i = 0; i < 3; i += 1) await g.play('do', 'study Mara');
    const seen = g.net.log.filter((x) => x.role === 'gm').map((x) => x.data.READING);
    eq(seen.map((r) => [r.tier, r.detail]), [['high', world().npcs[0].trace_high], ['high', world().npcs[0].trace_high], ['high', null]]);
    eq(dice.length, 0);
  });
});

group('Death', () => {
  const deadly = () => { const r = punch(); r.bands[0] = { ...r.bands[0], label: 'The current takes you and you die', harm: 'death' }; r.danger = 'the river is over its banks and moving fast'; return r; };
  test('closes the dock, and survives a reload', async () => {
    const g = await appGame({ roll: () => 2, script: { referee: [deadly()], gm: [gmAnswer({ pc: { condition: 'x', items: [], dead: false } })] } });
    await g.send('Do it', 'swim the river');
    g.tap('Roll');
    await until(() => g.root.querySelector('.died'));
    const check = (x) => {
      ok(x.root.textContent.includes('Ilse Roke died here.'));
      ok(!x.find('Say it') && !x.find('Do it') && !x.find('Think it'));
      ok(x.find('Read from the start') && x.find('New story'));
    };
    check(g);
    eq(g.app.play.engine.submit('do', 'get up'), false);
    eq(g.app.play.engine.think('What now'), false);
    g.done();
    const again = await appGame({ storage: g.storage, start: false });
    check(again);
    again.done();
  });
  test('the model cannot kill the PC without the dice', async () => {
    const g = await game();
    g.net.script.gm = [gmAnswer({ pc: { condition: 'x', items: [], dead: true } })];
    await g.play('do', 'wait');
    eq(g.e.story.dead, false);
  });
});

// ---- The Checker, and the two code tiers ----

const INDIRECT = {
  'You and Mara cross the yard together.': 'pc_action', 'It occurs to you that the lock is new.': 'pc_thought', 'Your nod is enough for her.': 'pc_action', 'Stepping closer, the lock turns out to be new.': 'pc_action',
  'Your apology hangs in the air.': 'pc_words', 'The two of you walk to the docks.': 'pc_action', 'The kitchen is suddenly easier to bear.': 'pc_feeling', 'The name is one you have heard before.': 'pc_thought',
  'Once the bowl is empty, Mara takes it.': 'pc_action', 'Your thanks are waved away.': 'pc_words', 'Du nickst und folgst ihr.': 'pc_action', 'Asientes en silencio.': 'pc_action', 'Il ne te reste que la peur.': 'pc_feeling',
};
const HARMLESS = ['Mara hands you back the purse.', 'Mara looks at you without pity.', 'The sign says “You are welcome here.”', 'You can hear the river from here.', 'Mara nods at you.', 'The coal is lying on the hearth.',
  'Oskar is lying on the bench with one boot off.', 'Rain blows in and wets your sleeve.', 'She waits until the kettle stops.', 'Mara lets you past.', 'The bowl in front of you is still warm.'];
const CONSEQUENCES = ['You miss and hit the wall, and your knuckles split.', 'You go down hard.', 'You land on one knee.', 'You lose your footing on the wet stone.', 'You fall against the shelf and two plates break.',
  'You stumble back into the table.', 'You take his elbow in the ribs.', 'You slip and crack your chin on the step.', 'You hit the floor and the lamp goes over.', 'Your fist meets bone and the wrist bends.', 'You come down on your bad shoulder.'];
/** A fake Checker that knows the indirect cases by heart. */
const wise = (d) => ({ bad: d.sentences.filter((s) => s.kind !== 'speech' && INDIRECT[s.text]).map((s) => ({ n: s.n, why: INDIRECT[s.text] })) });
const always = (a) => Array.from({ length: 9 }, () => a);
const shownText = (g) => g.e.story.log.at(-1).blocks.filter((b) => b.kind !== 'npc').map((b) => b.text).join(' ');

group('The Checker', () => {
  const turn = async (texts, checker, rewrite, over = {}) => {
    const g = await game();
    Object.assign(g.net.script, { gm: [gmAnswer()], writer: [page(...texts), page(...(rewrite || texts))], checker, ...over });
    await g.play('do', 'wait');
    return g;
  };
  for (const s of Object.keys(INDIRECT)) test(`removes: ${s}`, async () => eq(shownText(await turn(['The lamp smokes.', s], always(wise))), 'The lamp smokes.'));
  test('harmless sentences are left alone', async () => {
    const g = await turn(HARMLESS, always(wise));
    eq(shownText(g), HARMLESS.join(' '));
    eq([g.net.count('writer'), g.net.count('checker')], [1, 2], 'the first page has its own writer');
  });
  test('a flagged sentence gets one rewrite that quotes it with the reason, then a second check', async () => {
    const g = await turn(['The lamp smokes. Your nod is enough for her.'], always(wise), ['The lamp smokes a little.']);
    const w = g.net.log.filter((x) => x.role === 'writer').at(-1);
    ok(w.user.includes('acts or chooses for the PC: Your nod is enough for her.'), w.user.slice(-200));
    eq([g.net.count('writer'), g.net.count('checker')], [2, 3]);
    eq(shownText(g), 'The lamp smokes a little.');
  });
  test('it is given the input, the name, the result and the sentences, and nothing else', async () => {
    const g = await game();
    ok(g.e.think('ZQTHOUGHT'));
    Object.assign(g.net.script, { referee: [punch()], gm: [gmAnswer()] });
    await g.play('do', 'punch him');
    g.e.tapRoll();
    await until(() => !g.e.busy);
    const all = g.net.log.filter((x) => x.role === 'checker');
    eq(Object.keys(all[0].data), ['pc_name', 'pc_look', 'characters', 'player_wrote', 'sentences'], 'opening');
    const { data } = all.at(-1);
    eq([data.pc_name, data.input, data.result], ['Ilse Roke', { player_does: 'punch him' }, 'It glances off his arm']);
    eq(Object.keys(data).sort(), ['characters', 'input', 'pc_look', 'pc_name', 'result', 'sentences'].sort());
    eq(data.sentences, [{ n: 1, kind: 'narrator', text: 'The lamp smokes.' }, { n: 2, kind: 'speech', who: 'Mara Fenn', text: 'Mind that.' }]);
  });
  test('the opening is checked too', async () => {
    const g = await game({ open: false, script: { opening: always(page('Rain falls. You and Mara cross the yard together.')), checker: always(wise) } });
    await g.e.run();
    eq(g.e.story.log[0].blocks.filter((b) => b.kind === 'narrator').map((b) => b.text), ['Rain falls.']);
  });
  test('what the dice did to the PC survives', async () => {
    const run2 = async (checker) => {
      const g = await game({ roll: () => 3 });
      Object.assign(g.net.script, { referee: [punch()], gm: [gmAnswer()], writer: always(page(...CONSEQUENCES)), checker });
      await g.play('do', 'punch him');
      g.e.tapRoll();
      await until(() => !g.e.busy);
      return g;
    };
    const g = await run2(always(wise));
    eq(shownText(g), CONSEQUENCES.join(' '));
    eq(g.net.count('writer'), 1, 'rewrites');
  });
  for (const [name, bad] of [['nonsense', 'nonsense'], ['a number that is not there', { bad: [{ n: 99, why: 'judges' }] }], ['an unknown reason', { bad: [{ n: 1, why: 'dull' }] }], ['a refusal', "I'm sorry, I can't help with that."]]) {
    test(`when the Checker answers with ${name}, nothing unchecked is shown and the turn waits`, async () => {
      const g = await turn(['The lamp smokes. Your eyes drift to the door. The two of you walk to the docks.'], always(bad));
      ok(['unusable', 'refused'].includes(g.e.error?.kind), g.e.error?.kind);
      eq([g.e.story.turn.stage, /lamp smokes|docks/.test(shownText(g))], ['writer', false]);
      g.net.script.checker = always(wise);
      await g.e.run();
      eq([g.e.error, shownText(g)], [null, 'The lamp smokes.']);
    });
  }
  test('when the connection fails during the check, nothing unchecked is shown', async () => {
    const g = await turn(['The lamp smokes. Your eyes drift to the door.'], always(new TypeError('offline')));
    eq([g.e.error?.kind, g.e.story.turn.stage, /lamp smokes/.test(shownText(g))], ['offline', 'writer', false]);
  });
  test('Take it back is not offered when the connection is lost', async () => {
    const g = await game();
    g.net.script.referee = always(new TypeError('offline'));
    await g.play('do', 'wait');
    eq([g.e.error.kind, g.e.canTakeBack], ['offline', false]);
  });
  test('a spoken line flagged at the first look stays out after the rewrite', async () => {
    const seen = [];
    const once = (d) => {
      const s = d.sentences.find((x) => x.kind === 'speech');
      seen.push(1);
      return { bad: seen.length === 1 ? [{ n: s.n, why: 'pc_action' }, { n: 1, why: 'pc_action' }] : [] };
    };
    const g = await game();
    const line = { id: 'e2', actor: 'mara', type: 'speech', text: 'So off to the yard we both went.' };
    Object.assign(g.net.script, {
      gm: [gmAnswer({ events: [{ id: 'e1', actor: 'world', type: 'act', text: 'The lamp smokes.' }, line] })],
      writer: always({ blocks: [{ kind: 'narrator', ref: null, text: 'The lamp smokes.' }, { kind: 'npc', ref: 'e2', text: '' }] }), checker: always(once),
    });
    await g.play('do', 'wait');
    eq(g.e.error, null);
    ok(!JSON.stringify(g.e.story.log.at(-1).blocks).includes('off to the yard'));
  });
  test('an aside in a spoken line goes, the rest stays', () => eq(spokenOnly("Mind that (it's hot), and sit.", { speaker: 'Mara Fenn', names: [] }).text, 'Mind that, and sit.'));
  test('roll results that give way for the PC are refused', () => {
    for (const s of ['You hand over the purse', 'You lose your nerve', 'You drop the knife and let him pass']) ok(rollTextProblem(s), s);
    for (const s of ['You drop the knife', 'You miss and hit the wall', 'He takes the purse', 'You lose your footing']) eq(rollTextProblem(s), null, s);
  });
  test('the blunt tier holds even when the Checker finds nothing', async () => eq(shownText(await turn(['The lamp smokes. You nod.'], always({ bad: [] }))), 'The lamp smokes.'));
  test('Stop during the check keeps the stage', async () => {
    const g = await game();
    g.net.script.checker = [(d, { signal }) => new Promise((_, no) => { signal.addEventListener('abort', () => no(new DOMException('x', 'AbortError'))); })];
    const n = g.net.count('checker');
    const p = g.play('do', 'wait');
    await until(() => g.net.count('checker') === n + 1);
    g.e.stop();
    await p;
    eq([g.e.error.kind, g.e.story.turn.stage], ['stopped', 'writer']);
  });
  test('a spoken line may judge the PC, but not speak for them', async () => {
    const lines = "You're frightened, aren't you. I nod and say sorry.";
    const g = await game();
    Object.assign(g.net.script, { gm: [gmAnswer({ events: [{ id: 'b', actor: 'mara', type: 'speech', text: lines }] })], writer: [page()], checker: always({ bad: [{ n: 1, why: 'judges' }, { n: 2, why: 'pc_words' }] }) });
    await g.play('do', 'wait');
    eq(g.e.story.log.at(-1).blocks.map((b) => b.text), ["You're frightened, aren't you."]);
  });
});

group('The blunt tier', () => {
  const blunt = (s, o = {}) => bluntProblem(s, { ...PC, ...o });
  for (const s of ['You nod.', 'You decide to follow her.', 'You step inside.', '“I am sorry,” you say.', 'You are afraid.', 'Relief washes over you.', 'It occurs to you that the lock is new.', 'Without thinking, you grab the knife.', 'Your hand finds the knife.', "She's lying.", 'Mara is hiding something.', 'Something about her story feels wrong.', 'What do you do?', 'Ilse nods.']) {
    test(`catches: ${s}`, () => ok(blunt(s), 'it was let through'));
  }
  for (const s of HARMLESS) test(`leaves alone: ${s}`, () => eq(blunt(s), null));
  for (const s of CONSEQUENCES) test(`leaves alone after a roll: ${s}`, () => eq(blunt(s, { openRoll: true }), null));
  test('names in any case', () => {
    for (const s of ['ilse nods.', 'ILSE NODS.', 'ilse roke decides to go.', 'Then ILSE says sorry.', 'Roke shrugs.']) ok(blunt(s), s);
    ok(bluntProblem('ilse nods.', { pcName: 'ilse' }));
    ok(bluntProblem('Ilse nods.', { pcName: 'ILSE ROKE' }));
    ok(sentenceProblem('ilse shrugs.', PC));
  });
  test('names that are ordinary words', () => {
    const will = { pcName: 'Will Baker' };
    for (const s of ['Will nods.', 'WILL nods.', 'Then Will decides to go.', 'Baker says no.']) ok(bluntProblem(s, will), s);
    for (const s of ['Will the rain stop?', 'The rain will stop soon.', 'The baker nods.', 'A rose stands in a jar.']) { eq(bluntProblem(s, will), null, s); eq(bluntProblem(s, { pcName: 'Rose' }), null, s); }
    eq(bluntProblem('Old Tom nods to the others.', { pcName: 'the old man' }), null);
  });
});

group('Spoken lines hold only speech', () => {
  const say = (t) => spokenOnly(t, { speaker: 'Mara Fenn', names: ['Ilse Roke', 'Mara Fenn', 'Oskar Lind'] });
  const cut = {
    'Come on, then." You nod and follow her out to the yard, relieved. "Mind the step.': 'Come on, then.',
    'Come on, then.” You nod. “Mind the step.': 'Come on, then.',
    "Come on, then.' You nod and follow her. 'Mind the step.": 'Come on, then.',
    'Come on. *You nod and follow.* Mind the step.': 'Come on.',
    'Come on. (You follow her.) Mind the step.': 'Come on. Mind the step.',
    'Come on. [Ilse follows.] Mind the step.': 'Come on.',
    '*wipes her hands* Come on, then.': 'Come on, then.',
    'Come on, then.\nIlse: All right, I will.': 'Come on, then.',
    'Come on. Ilse Roke: All right.': 'Come on.',
    'Sit down. Mara turns to the stove.': 'Sit down.',
  };
  for (const [line, left] of Object.entries(cut)) test(`cuts: ${line.replace('\n', ' / ')}`, () => eq(say(line), { text: left, broken: true }));
  for (const line of ["You decide. I'm tired.", "You'll nod and you'll go home.", 'He said “no” to me, twice.', "Don't touch the dogs' bowls, they bite.", 'He called me "a thief", if you please.', 'Oskar says it was September.', 'Fine: soup, bread, bed.', "It's 'ot in 'ere."]) {
    test(`keeps: ${line}`, () => eq(say(line), { text: line, broken: false }));
  }
  test('marks around the whole line, and one stressed word, are only tidied', () => {
    eq(say('"Mind the step."'), { text: 'Mind the step.', broken: false });
    eq(say('Mara: Mind the step.').text.replace(/^Mara: /, ''), 'Mind the step.');
    eq(say('I *never* said that.'), { text: 'I never said that.', broken: false });
  });
  test('the GM is asked once more, then only the leading words are shown', async () => {
    const line = 'Come on, then." You nod and follow her out to the yard, relieved. "Mind the step.';
    const bad = gmAnswer({ events: [{ id: 'b', actor: 'mara', type: 'speech', text: line }] });
    const g = await game();
    Object.assign(g.net.script, { gm: [bad, bad], writer: [page()] });
    await g.play('do', 'wait');
    eq(g.net.count('gm'), 2);
    eq(g.e.story.log.at(-1).blocks, [{ kind: 'npc', name: 'Mara Fenn', who: 'mara', text: 'Come on, then.' }]);
  });
});

group('Results beside the dice are not choices', () => {
  const story = () => { const s = newStory({ id: 'x', setup: DEMO_SETUP, model: DEMO_MODEL, now: 1 }); applyWorld(s, world()); s.turn = { id: 1, stage: 'referee', input: { kind: 'do', text: 'x' } }; return s; };
  for (const label of ['You grab his collar, then back down and apologise', 'You nod and let him win', 'Ilse decides to let him go', 'You are frightened of him', 'You give up and walk away', 'ILSE TURNS AWAY']) {
    test(`rejects the label: ${label}`, () => {
      const r = punch();
      r.bands[1].label = label;
      ok(checkReferee(r, false, story()).errors.length, 'it was accepted');
    });
    test(`drops the reason: ${label}`, () => {
      const r = punch();
      r.why = [label, 'Oskar is much bigger'];
      eq(checkReferee(r, false, story()).value.why, ['Oskar is much bigger']);
    });
  }
  for (const label of ['You miss and hit the wall', 'You go down on one knee', 'You grab his collar and it tears', 'You get hold of his sleeve', 'You pull him off the bench', 'Your grip slips', 'He steps back and you hit the shelf', 'You reach the far bank']) {
    test(`accepts the label: ${label}`, () => { const r = punch(); r.bands[1].label = label; eq(checkReferee(r, false, story()).errors, []); });
  }
});

group('Trying again is harder', () => {
  const bands = (good) => [{ ...BANDS[0], to: 10 - good / 2 }, { from: 11 - good / 2, to: 20 - good, label: 'It lands short', tier: 'fail', harm: 'none' }, { from: 21 - good, to: 20, label: 'It glances off his arm', tier: 'partial', harm: 'none' }];
  const again = (good, over = {}) => ({ ...punch(), target: 'oskar', repeat: true, cost: 'More noise', bands: bands(good), ...over });
  const second = async (answers) => {
    const g = await game();
    Object.assign(g.net.script, { referee: [{ ...punch(), target: 'oskar', bands: bands(8) }, ...answers], gm: [gmAnswer(), gmAnswer()] });
    await g.play('do', 'punch him');
    g.e.tapRoll();
    await until(() => !g.e.busy);
    await g.play('do', 'punch him');
    return g;
  };
  test('counts the good numbers', () => eq([goodNumbers(bands(8)), goodNumbers(BANDS)], [8, 14]));
  test('one fewer is refused, two fewer is accepted', async () => {
    eq((await second([again(8), again(8)])).e.error?.kind, 'unusable');
    const g = await second([again(8), again(6)]);
    ok(g.e.waitingForRoll);
    ok(g.net.log.filter((x) => x.role === 'referee').at(-1).user.includes('at most 6 numbers'));
    eq(g.net.log.filter((x) => x.role === 'referee').at(-1).data.earlier_attempts[0].good_numbers, 8);
  });
  test('a real change frees the odds', async () => ok((await second([again(8, { changed: 'a chair in both hands', cost: null })])).e.waitingForRoll));
  test('when nothing good can be left, a list of failures only is allowed', () => {
    const none = bands(8).map((b) => ({ ...b, tier: 'fail', harm: 'none' }));
    eq(bandProblems(none, { repeat: true, cost: 'x', most: 0 }), []);
    ok(bandProblems(none, { repeat: true, cost: 'x', most: 2 }).length);
  });
  test('the demo gets harder each time and then stops offering a roll', async () => {
    const g = await game({ roll: () => 14 });
    const seen = [];
    for (let i = 0; i < 8; i += 1) {
      await g.play('do', 'hit Mara');
      ok(!g.e.error, g.e.error?.kind);
      if (!g.e.waitingForRoll) break;
      seen.push(goodNumbers(g.e.story.turn.roll.bands));
      g.e.tapRoll();
      await until(() => !g.e.busy);
    }
    ok(seen.length > 1 && seen.length < 8 && seen.every((x, i) => !i || x <= seen[i - 1] - 2), `odds ${seen}`);
  });
});

// ---- Tabs, being stuck, long input ----

group('Deleted stories, taking back and long input', () => {
  test('a story deleted in another tab is never written back, and this tab says so', async () => {
    let rolls = 0;
    const g = await appGame({ roll: () => { rolls += 1; return 9; }, script: { referee: [punch()] } });
    await g.send('Do it', 'punch him');
    const { id } = g.app.play.engine.story;
    createStore(g.storage, 'rpg.demo.').deleteStory(id);
    g.tap('Roll');
    await until(() => g.root.querySelector('.error'));
    ok(g.root.querySelector('.error').textContent.includes('deleted in another tab'));
    ok(g.find('New story') && g.find('Download story as text'));
    ok(!Object.keys(g.storage.dump()).some((k) => k.includes(id)), Object.keys(g.storage.dump()).join());
    ok(!/You (?:still )?rolled/.test(g.root.textContent));
    g.done();
    ok(!Object.keys(g.storage.dump()).some((k) => k.includes(id)), 'written back on closing');
  });
  test('sending into a deleted story returns the words and calls nobody', async () => {
    const g = await appGame();
    const n = front(g.net).length;
    createStore(g.storage, 'rpg.demo.').deleteStory(g.app.play.engine.story.id);
    await g.send('Say it', 'Good evening.');
    eq(front(g.net).length, n);
    ok(g.root.querySelector('.error').textContent.includes('deleted in another tab'));
    eq(g.root.querySelector('.dock > textarea').value, 'Good evening.');
    g.done();
  });
  for (const [name, answers] of [['refuses', ["I'm sorry, I can't help with that.", "I can't continue this."]], ['runs out of room', [reply('{"a', 'length'), reply('{"a', 'length')]]]) {
    test(`when the referee ${name}, "Take it back" returns the words and the story goes on`, async () => {
      const g = await appGame({ script: { referee: answers } });
      await g.send('Do it', 'something it dislikes');
      g.tap('Take it back');
      eq(g.root.querySelector('.dock > textarea').value, 'something it dislikes');
      eq(g.app.play.engine.story.turn, null);
      ok(!g.root.querySelector('.error'));
      await g.send('Do it', 'wait');
      eq(g.app.play.engine.story.log.length, 2);
      g.done();
    });
  }
  test('nothing can be taken back once results are listed or the GM has answered', async () => {
    const g = await game();
    Object.assign(g.net.script, { referee: [punch()], gm: [http(401)] });
    await g.play('do', 'punch him');
    eq(g.e.canTakeBack, false, 'at the roll');
    g.e.tapRoll();
    await until(() => !g.e.busy);
    eq([g.e.canTakeBack, g.e.takeBack()], [false, false], 'after the roll');
    const h = await game();
    Object.assign(h.net.script, { gm: [gmAnswer()], writer: [http(401)] });
    await h.play('do', 'wait');
    eq([h.e.error.kind, h.e.canTakeBack], ['badkey', false], 'after the GM');
  });
  test('a secret roll changes nothing about what is offered', async () => {
    const offered = async (r) => {
      const g = await appGame({ script: { referee: [r], gm: ["I'm sorry, I can't help with that.", "I can't continue this."] } });
      await g.send('Do it', 'watch Mara');
      const out = g.root.querySelector('.error').textContent;
      g.tap('Take it back');
      eq(g.app.play.engine.story.world.npcs[0].tracesGiven, undefined, 'a detail was used up');
      g.done();
      return out;
    };
    eq(await offered(ruling({ verdict: 'roll', kind: 'read', target: 'mara' })), await offered(ruling()));
  });
  test('an opening that fails can go back to the setup', async () => {
    const g = await appGame({ start: false, script: { world: ["I'm sorry, I can't help with that.", "I can't continue this."] } });
    g.tap('Next'); g.tap('Next');
    g.tap('Begin');
    await g.settled();
    g.tap('Back to setup');
    ok(g.find('Next'));
    ok(!Object.keys(g.storage.dump()).some((k) => k.includes('.story.')));
    g.done();
  });
  test('a Say or Do stops at 2,000 letters, a thought does not, and nothing is cut', async () => {
    const g = await appGame();
    const count = () => g.root.querySelector('.count').textContent;
    const off = (l) => [...g.root.querySelectorAll('.dock button')].find((b) => b.textContent === l).disabled;
    g.type('a'.repeat(1000)); eq(count(), '');
    g.type('a'.repeat(1950)); eq(count(), '1,950 of 2,000 letters'); eq(off('Do it'), false);
    g.type('a'.repeat(2001));
    ok(count().startsWith('2,001 of 2,000 letters.'));
    eq([off('Do it'), off('Say it'), off('Think it')], [true, true, false]);
    eq(g.root.querySelector('.dock > textarea').value.length, 2001);
    eq(g.app.play.engine.submit('do', 'a'.repeat(MAX_INPUT + 1)), false);
    g.tap('Think it');
    eq(g.app.play.engine.story.thoughts[0].text.length, 2001);
    eq(countText(1800, 2000), '');
    g.done();
  });
  test('after a very long action the title is short, the results are in view and Undo is on screen', async () => {
    const long = 'I walk up to Oskar and take hold of his coat and tell nobody anything and keep going. '.repeat(20).trim();
    const g = await appGame({ holdMs: 60000 });
    g.root.className = 'phone';
    g.type(long);
    g.tap('Do it');
    ok(g.find('Undo') && g.find('Undo').closest('.dock'), 'Undo is not in the dock');
    g.net.script.referee = [punch()];
    g.app.play.engine.commitHeld();
    await until(() => g.find('Roll'));
    const h = g.root.querySelector('.sheet h2');
    ok(h.offsetHeight <= 100, `title is ${h.offsetHeight}px high`);
    eq(h.textContent, long, 'the words are cut');
    ok(h.scrollHeight > h.offsetHeight && getComputedStyle(h).overflowY === 'auto', 'the rest cannot be reached');
    ok(g.root.querySelector('.sheet-top').textContent.includes('?'), 'no number box beside the title');
    g.done();
  });
});

group('Titles, Back and quotation marks', () => {
  const fresh = () => newStory({ id: 'x', setup: DEMO_SETUP, model: DEMO_MODEL, now: 1 });
  test('a title that gives a secret away becomes the name of the place', () => {
    const w = world((x) => { x.facts[1].truth += ' The smugglers come at ten.'; });
    eq(checkWorld({ ...w, title: 'The Smugglers' }, false, fresh()).value.title, w.places[0].name);
    eq(checkWorld({ ...w, title: w.facts[1].truth }, false, fresh()).value.title, w.places[0].name);
    eq(checkWorld(w, false, fresh()).value.title, w.title);
  });
  test('a secret in the place or the PC sends the world back', () => {
    for (const put of [(w, s) => { w.places[1].name = s; }, (w, s) => { w.places[2].objects.push(s); }, (w, s) => { w.pc.look = s; }, (w, s) => { w.pc.items.push(s); }, (w, s) => { w.pc.condition = s; }]) {
      ok(checkWorld(world((w) => put(w, w.facts[1].truth)), false, fresh()).errors.length);
    }
    ok(PROMPTS.world.includes('title, every place, every look, every called, pc, and the introduction'));
  });
  const back = () => new Promise((r) => { addEventListener('popstate', () => setTimeout(r, 20), { once: true }); history.back(); });
  test('Back closes a menu page, then the menu', async () => {
    const g = await appGame();
    const box = () => g.root.querySelector('[role=dialog]');
    g.tap('Menu');
    ok(box(), 'the menu did not open');
    const top = box().textContent;
    g.tap('Text size');
    ok(box().textContent !== top);
    await back();
    eq(box().textContent, top);
    await back();
    eq(box(), null);
    ok(g.app.play, 'the game was left');
    g.done();
  });
  test('Back shrinks the roll sheet, brings it back, and never throws or loses the roll', async () => {
    const g = await appGame({ script: { referee: [punch()] } });
    await g.send('Do it', 'punch him');
    await back();
    eq(g.root.querySelector('.sheet'), null);
    ok(g.find('Back to the roll'));
    await back();
    ok(g.root.querySelector('.sheet'));
    eq(g.app.play.engine.story.turn.roll.n, undefined);
    g.done();
  });
  test("the player's own quotation marks are not doubled", async () => {
    eq(playerWords('"Good evening."'), { text: 'Good evening.', marks: true });
    eq(playerWords('I say "no" twice'), { text: 'I say "no" twice', marks: false });
    const g = await appGame();
    await g.send('Say it', '"Good evening."');
    await g.send('Say it', '“Mara,” I say, “is there soup?”');
    const page1 = [...g.root.querySelectorAll('.story .pc')].map((x) => x.textContent).join('|');
    const text = asText(g.app.play.engine.story);
    for (const t of [page1, text]) { ok(!/["“”]{2}/.test(t), t); ok(t.includes('“Good evening.”') && t.includes('“Mara,” I say, “is there soup?”'), t); }
    g.done();
  });
});

// ---- Cheat mode ----

const cheatAnswer = (over = {}) => ({
  verdict: 'done', keep_hidden: false, time: 'Day 1, 21:06', place: 'kitchen', places_set: [], pc: { look: 'Soaked.', condition: 'Wet.', items: ['bag'] },
  facts_set: [], facts_removed: [], people_set: [], people_gone: [], npcs: [], plots_set: [], plots_closed: [], steps_done: [],
  events: [{ id: 'c1', actor: 'world', type: 'sense', text: 'A cart stops in the lane.' }], new_marks: [], used_marks: [], scene: '', ...over,
});
const person = (over = {}) => ({
  id: 'jon', name: 'Jon Vale', called: 'the man in the grey coat', pc_knows_name: true, at: 'kitchen', look: 'A tall man in a grey coat.', honest: true, wants: 'His cart back.', should: 'Go home.', pressure: 'Shouts.', knows: [], wrong_about_pc: 'Takes her for the cook.',
  truth: 'He sold the cart himself.', lie: null, voice: 'Loud.', quirks: [], nature: 'Hearty.', keeps: 'He has a bad ear.', trace_low: 'There is mud on one knee.', trace_middle: 'He counts the coats.', trace_high: 'His purse is full.', plan: 'Search.', next: { at: 'Day 1, 21:30', action: 'Search the yard.' }, ties: 'A stranger.', ...over,
});
const cheatStory = (text = 'Something happens', change = () => {}) => {
  const s = newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 });
  applyWorld(s, world());
  s.log.push({ id: 0, input: null, roll: null, blocks: [{ kind: 'narrator', text: 'The lamp smokes.' }] });
  s.turn = { id: 1, stage: 'cheat', input: { kind: 'cheat', text } };
  change(s);
  return s;
};

group('Cheat mode: what it does', () => {
  test('a direction goes to its own call: no referee, no gamemaster turn and no dice', async () => {
    let thrown = 0;
    const g = await game({ roll: () => { thrown += 1; return 10; }, script: { cheat: [cheatAnswer()] } });
    const before = g.net.log.length;
    await g.play('cheat', 'Have a cart stop outside');
    ok(!g.e.error, g.e.error?.kind);
    eq(front(g.net, before).map((x) => x.role), ['cheat', 'writer', 'checker']);
    eq(thrown, 0);
    eq(g.e.story.log.at(-1).input, { kind: 'cheat', text: 'Have a cart stop outside' });
    eq(g.e.story.log.at(-1).roll ?? null, null);
    eq(g.e.story.turn, null);
  });
  test('the direction never reaches the Referee, or the Writer now or later, but the gamemaster keeps it', async () => {
    const secret = 'The heron brooch is worthless';
    const g = await game({ script: { cheat: [cheatAnswer()] } });
    await g.play('cheat', secret);
    for (let i = 0; i < 14; i += 1) await g.play(i % 2 ? 'say' : 'do', i % 2 ? 'Good evening.' : 'wait');
    ok(!g.e.error, g.e.error?.kind);
    const told = (role) => g.net.log.filter((x) => x.role === role && x.body.includes('heron brooch')).length;
    eq([told('referee'), told('writer')], [0, 0]);
    eq([told('cheat'), told('checker')], [1, 1], 'the call itself, and the Checker for that turn');
    eq(told('gm'), 14, 'every later gamemaster call');
    const last = g.net.log.findLast((x) => x.role === 'gm').data;
    ok(JSON.stringify([last.older_directions || [], last.recent_turns]).includes(secret), 'kept');
  });
  test('it is given everything the gamemaster sees, and thoughts stay private', async () => {
    const g = await game({ script: { cheat: [cheatAnswer()] } });
    g.e.think('I trust the kettle more than Mara');
    await g.play('do', 'wait');
    await g.play('cheat', 'Have a cart stop outside');
    const of = (role) => g.net.log.findLast((x) => x.role === role);
    const gmKeys = Object.keys(of('gm').data).filter((k) => !['input', 'READING', 'lean', 'rolled', 'cost_of_trying_again', 'places_elsewhere', 'characters_elsewhere', 'as_the_page_ended'].includes(k));
    for (const k of gmKeys) ok(k in of('cheat').data, `${k} is missing`);
    eq(of('cheat').data.cheat_direction, 'Have a cart stop outside');
    ok(!g.net.log.some((x) => x.body.includes('trust the kettle')));
  });
  test('changed, added and removed facts stick, for the next turn and after a reload', async () => {
    const [first, second] = world().facts;
    const g = await game({ script: { cheat: [cheatAnswer({
      facts_set: [{ ...first, truth: 'The box holds only stones.', in_the_open: false }, { id: 'new', truth: 'The mill burned down last year.', known_by: ['mara'], signs: ['soot', 'a black beam'], in_the_open: false }],
      facts_removed: [second.id],
    })] } });
    await g.play('cheat', 'The box holds stones and the mill burned');
    const again = await g.reload();
    await again.play('do', 'wait');
    const facts = again.net.log.findLast((x) => x.role === 'gm').data.facts;
    eq(facts.find((f) => f.id === first.id).truth, 'The box holds only stones.');
    ok(facts.some((f) => f.id === 'new'));
    ok(!facts.some((f) => f.id === second.id));
  });
  test('people can come, change and leave for good', async () => {
    const mara = world().npcs.find((n) => n.id === 'mara');
    const g = await game({ script: { cheat: [
      cheatAnswer({ people_set: [person(), { ...mara, honest: true, lie: null, truth: 'She has nothing to hide.', ties: 'The aunt of the PC.' }], events: [{ id: 'c1', actor: 'jon', type: 'speech', text: 'Whose cart is that?' }] }),
      cheatAnswer({ people_gone: ['oskar'], npcs: [{ id: 'jon', hidden: '', cause: 'none', at: 'away', look: null, wants: null, plan: '', next: { at: 'Day 1, 22:00', action: '' }, thinks_of_pc: '', remember: [] }] }),
    ] } });
    await g.play('cheat', 'A man called Jon walks in, and Mara is my aunt and honest');
    ok(!g.e.error, g.e.error?.kind);
    eq(g.e.story.log.at(-1).blocks.at(-1), { kind: 'npc', name: 'Jon Vale', who: 'jon', text: 'Whose cart is that?' });
    const now = () => g.e.story.world.npcs;
    eq([now().find((n) => n.id === 'mara').honest, now().find((n) => n.id === 'mara').lie, now().find((n) => n.id === 'mara').ties], [true, null, 'The aunt of the PC.']);
    ok(Array.isArray(now().find((n) => n.id === 'mara').remember), 'her memory was lost');
    await g.play('cheat', 'Oskar is gone for good');
    eq(now().map((n) => n.id).includes('oskar'), false);
    eq(now().find((n) => n.id === 'jon').at, 'away');
  });
  test('the place, the time and the plots can change', async () => {
    const plot = { id: 'cart', touches: '', question: 'Who took the cart?', steps: [{ id: 't1', at: 'Day 2, 09:00', event: 'The cart is found.', stops_if: '' }], ends_when: 'It is found.' };
    const g = await game({ script: { cheat: [cheatAnswer({ time: 'Day 2, 07:00', place: 'ford', places_set: [{ id: 'ford', name: 'The ford', look: 'Mud and a row of stones.', objects: ['stones'], near: ['yard'], pc_knows: true }], plots_set: [plot], plots_closed: [{ id: 'box', how: 'The box was empty.' }] })] } });
    await g.play('cheat', 'It is morning and we are at the ford');
    const w = g.e.story.world;
    eq([w.time, w.at, w.threads.at(-1).question, w.threads[0].closed], ['Day 2, 07:00', 'ford', 'Who took the cart?', 'The box was empty.']);
    ok(w.places.find((p) => p.id === 'yard').near.includes('ford'), 'near goes both ways');
  });
  test('an answer that breaks the story is sent back once, then refused, and changes nothing', async () => {
    const wrong = [
      { time: 'later' }, { people_gone: ['nobody'] }, { people_set: [person({ name: DEMO_SETUP.name })] }, { people_set: [person({ id: 'world' })] }, { people_set: [person(), person({ name: 'Other' })] },
      { people_set: [person({ honest: false })] }, { people_set: [person({ lie: 'It was stolen.' })] }, { facts_set: [{ id: 'z', truth: 'A thing.', known_by: [], signs: [], in_the_open: false }] },
      { plots_set: [{ id: 'x', question: 'x', steps: [], ends_when: 'x', touches: '' }] }, { places_set: [{ id: 'x', name: '', look: 'x', objects: [], near: [], pc_knows: true }] }, { place: 'nowhere' }, { plots_closed: [{ id: 'nothing', how: 'x' }] }, { people_set: [person({ at: 'nowhere' })] },
    ];
    for (const w of wrong) ok(checkCheat(cheatAnswer(w), true, cheatStory()).errors.length, JSON.stringify(w));
    eq(checkCheat(cheatAnswer({ people_set: [person()] }), false, cheatStory()).errors, []);
    const g = await game({ script: { cheat: [cheatAnswer({ time: 'later' }), cheatAnswer({ time: 'later' })] } });
    const old = JSON.stringify(g.e.story.world);
    await g.play('cheat', 'Skip ahead');
    eq([g.e.error.kind, g.net.count('cheat')], ['unusable', 2]);
    eq(JSON.stringify(g.e.story.world), old);
  });
  test('a malformed, empty, cut-off or refused answer loses nothing', async () => {
    for (const a of ['', '{"verdict": "done"', 'not json', "I'm sorry, I can't help with that.", reply('{', 'length')]) {
      const again = a instanceof Response ? reply('{', 'length') : a;
      const g = await game({ script: { cheat: [a, again] } });
      await g.play('cheat', 'Skip ahead');
      ok(g.e.error, 'no error');
      eq(g.e.story.turn.input.text, 'Skip ahead');
      eq(g.e.canTakeBack, true);
    }
  });
});

group('Cheat mode: secrets and the PC', () => {
  const event = (text, over = {}) => ({ id: 'c1', actor: 'world', type: 'sense', text, ...over });
  test('a hidden change shows nothing of it', () => {
    const c = cheatAnswer({ keep_hidden: true, events: [event('Mara has the eyes of an aunt.'), event('The kettle ticks.', { id: 'c2' })] });
    const s = cheatStory('Mara is secretly my aunt');
    ok(checkCheat(c, false, s).errors.some((e) => e.includes('hidden')));
    eq(checkCheat(c, true, s).value.events.map((e) => e.text), ['The kettle ticks.']);
    eq(checkCheat({ ...c, keep_hidden: false }, true, s).value.events.length, 1, 'the word secretly is enough');
    ok(checkCheat({ ...c, events: [event('The kettle ticks.')], pc: { ...c.pc, look: "The aunt's niece, soaked." } }, true, s).errors.length, 'the PC line gave it away');
  });
  test('if nothing can be shown, the page gets a neutral beat', () => {
    const c = cheatAnswer({ events: [event('Your aunt looks up.')] });
    eq(checkCheat(c, true, cheatStory('Mara is secretly my aunt')).value.events.map((e) => e.text), ['A little time passes.']);
  });
  test('a half-hidden direction still shows its open half', () => {
    const s = cheatStory('Have a stranger arrive, who is secretly my uncle');
    const c = cheatAnswer({ events: [event('A stranger arrives at the door.')] });
    eq(checkCheat(c, false, s).errors, []);
    ok(checkCheat(cheatAnswer({ events: [event('A stranger arrives, an uncle by the look of him.')] }), false, s).errors.length);
  });
  test('a secret fact cannot be shown, until it is in the open', () => {
    const truth = 'The strongbox was buried under the ferry landing by Harl.';
    const fact = (open) => [{ id: 'z', truth, known_by: [], signs: ['mud', 'a spade'], in_the_open: open }];
    const events = [event(truth)];
    ok(checkCheat(cheatAnswer({ facts_set: fact(false), events }), false, cheatStory()).errors.length);
    eq(checkCheat(cheatAnswer({ facts_set: fact(true), events }), false, cheatStory()).errors, []);
  });
  test("the PC's words, thoughts, feelings and choices are still thrown out", async () => {
    const g = await game({ script: { cheat: [cheatAnswer()], writer: [page('A cart stops in the lane. You decide to run.'), page('A cart stops in the lane. You feel ashamed.')] } });
    g.net.script.writer = [{ blocks: [{ kind: 'narrator', ref: null, text: 'A cart stops in the lane. You decide to run.' }] }, { blocks: [{ kind: 'narrator', ref: null, text: 'A cart stops in the lane. You decide to run.' }] }];
    await g.play('cheat', 'A cart stops, and I decide to run');
    ok(!g.e.error, g.e.error?.kind);
    eq(g.e.story.log.at(-1).blocks.map((b) => b.text), ['A cart stops in the lane.']);
  });
  test('the Checker is told it was a cheat, and its word counts', async () => {
    const g = await game({ script: { cheat: [cheatAnswer()] } });
    const bad = { bad: [{ n: 2, why: 'pc_action' }] };
    const text = { blocks: [{ kind: 'narrator', ref: null, text: 'A cart stops in the lane. The two of you walk to the docks.' }] };
    Object.assign(g.net.script, { writer: [text, copy(text)], checker: [bad, copy(bad)] });
    await g.play('cheat', 'We walk to the docks');
    const seen = g.net.log.findLast((x) => x.role === 'checker').data;
    eq([seen.cheat_direction, seen.input], ['We walk to the docks', undefined]);
    eq(g.e.story.log.at(-1).blocks.map((b) => b.text), ['A cart stops in the lane.']);
  });
  test('what the player states about the PC may be shown', () => {
    for (const s of ['You are in the cellar.', 'Your left arm is broken.', 'The brass key is in your coat pocket.', 'You are lying on the kitchen floor.']) eq(bluntProblem(s, PC), null, s);
  });
  test('the prompts carry the rules', () => {
    for (const t of ['only_the_pc', 'Never add words, thoughts, feelings or choices', 'Nobody in the story knows', 'have someone confess out of nowhere', 'outranks']) ok(PROMPTS.cheat.includes(t), t);
    ok(PROMPTS.checker.includes('cheat_direction'));
    ok(PROMPTS.gm.includes('older_directions'));
  });
  test('a direction only about the PC is handed back, with a plain message', async () => {
    const g = await appGame();
    g.tap('More'); g.tap('Cheat mode');
    await g.send('Make it happen', 'Make me apologise to Mara');
    const s = g.app.play.engine.story;
    eq([s.turn, s.log.length], [null, 1]);
    eq(g.root.querySelector('.dock > textarea').value, 'Make me apologise to Mara');
    ok(g.find('Make it happen'), 'it came back as something the PC does');
    ok(g.root.querySelector('.notice').textContent.startsWith("Cheat mode can't write what"));
    g.done();
  });
});

group('Cheat mode: the tag, the switch and taking back', () => {
  test('reads the typed tag, any case, only at the start', () => {
    for (const t of ['[cheat mode] Rain stops', '[CHEAT] Rain stops', 'cheat mode: Rain stops', 'CheatMode: Rain stops', '[cheatmode]Rain stops', '  [Cheat Mode]: Rain stops', 'Cheat mode : Rain stops']) eq(cheatText(t), 'Rain stops', t);
    for (const t of ['I cheat at cards', 'cheat: him at cards', 'I say cheat mode: off', 'Cheat mode is odd', '[cheater] x']) eq(cheatText(t), null, t);
  });
  test('a tagged Say or Do is a cheat with the tag removed; a tagged thought is still a thought', async () => {
    for (const kind of ['say', 'do']) {
      const g = await game({ script: { cheat: [cheatAnswer()] } });
      await g.play(kind, '[Cheat mode] Have a cart stop outside');
      eq(g.e.story.log.at(-1).input, { kind: 'cheat', text: 'Have a cart stop outside' });
      eq(g.net.count('referee'), 0);
      g.e.think('[cheat] just a thought');
      eq(g.e.story.thoughts[0].text, '[cheat] just a thought');
      eq(g.e.submit(kind, '[cheat]'), false);
    }
  });
  test('it is easy to see, turns off after one use, and leaves the text alone when switched', async () => {
    const g = await appGame();
    const dock = g.root.querySelector('.dock');
    const plain = getComputedStyle(dock).backgroundColor;
    g.type('Have the bailiff arrive tonight');
    g.tap('More'); g.tap('Cheat mode');
    ok(dock.textContent.includes('Tell the gamemaster what should happen'));
    ok(getComputedStyle(dock).backgroundColor !== plain, 'the dock looks the same');
    eq([g.find('Do it'), g.find('Say it'), g.find('Think it')], [undefined, undefined, undefined]);
    g.tap('Leave cheat mode');
    eq(g.root.querySelector('.dock > textarea').value, 'Have the bailiff arrive tonight');
    ok(g.find('Do it'));
    g.tap('More'); g.tap('Cheat mode');
    await g.send('Make it happen', 'Have the bailiff arrive tonight');
    ok(g.find('Do it') && !g.find('Make it happen'), 'still on');
    eq(getComputedStyle(dock).backgroundColor, plain);
    g.done();
  });
  test('only the tag, sent, switches the mode on', async () => {
    const g = await appGame();
    g.type('[cheat mode]');
    g.tap('Say it');
    ok(g.find('Make it happen'));
    eq(g.app.play.engine.held, null);
    g.done();
  });
  test('Back leaves cheat mode, not the game', async () => {
    const g = await appGame();
    g.tap('More'); g.tap('Cheat mode');
    await new Promise((r) => { addEventListener('popstate', () => setTimeout(r, 20), { once: true }); history.back(); });
    ok(g.app.play && g.find('Do it'));
    g.done();
  });
  test('Undo brings the direction back into cheat mode', async () => {
    const g = await appGame({ holdMs: 60000 });
    const calls = g.net.log.length;
    g.tap('More'); g.tap('Cheat mode');
    g.type('Mara is secretly my aunt');
    g.tap('Make it happen');
    g.tap('Undo');
    eq(g.root.querySelector('.dock > textarea').value, 'Mara is secretly my aunt');
    ok(g.find('Make it happen'));
    eq(g.net.log.length, calls);
    g.done();
  });
  test('an unsent direction is still a direction after a reload', async () => {
    const g = await appGame();
    g.tap('More'); g.tap('Cheat mode');
    g.type('Mara is secretly my aunt');
    g.app.close();
    g.root.remove();
    const again = await appGame({ storage: g.storage, start: false });
    const b = [...again.root.querySelectorAll('button')].find((x) => /^Continue/.test(x.textContent));
    b?.click();
    await until(() => again.app.play);
    eq(again.root.querySelector('.dock > textarea').value, 'Mara is secretly my aunt');
    ok(again.find('Make it happen'));
    again.done();
  });
  test('it cannot be used while a roll waits, or after death', async () => {
    const g = await appGame({ script: { referee: [punch()] } });
    await g.send('Do it', 'punch him');
    const e = g.app.play.engine;
    eq([e.submit('cheat', 'I win'), e.submit('do', '[cheat] I win')], [false, false], 'during a roll');
    eq(g.root.querySelector('.cheat-switch').disabled, true);
    g.done();
    const d = await game();
    const dead = await d.reload({ open: false, story: { ...copy(d.e.story), dead: true } });
    eq([dead.e.submit('cheat', 'I live'), dead.e.submit('say', 'cheat mode: I live')], [false, false], 'after death');
  });
  test('a failed cheat can be taken back, whatever went wrong', async () => {
    for (const fault of [http(401), http(402), new TypeError('no net'), "I'm sorry, I can't help with that."]) {
      const g = await appGame();
      g.net.script.cheat = typeof fault === 'string' ? [fault, fault] : fault instanceof Response ? [fault] : [fault, fault, fault, fault];
      const old = JSON.stringify(g.app.play.engine.story.world);
      g.tap('More'); g.tap('Cheat mode');
      await g.send('Make it happen', 'Skip to the morning');
      g.tap('Take it back');
      eq(g.root.querySelector('.dock > textarea').value, 'Skip to the morning');
      ok(g.find('Make it happen'));
      eq(JSON.stringify(g.app.play.engine.story.world), old);
      g.done();
    }
  });
  test('taking back a cheat that was made so but never shown undoes it', async () => {
    const g = await game({ script: { cheat: [cheatAnswer({ time: 'Day 9, 09:00', facts_removed: ['f1'], people_gone: ['oskar'] })] } });
    const old = JSON.stringify([g.e.story.world, g.e.story.attempts]);
    g.net.script.writer = [http(401)];
    await g.play('cheat', 'Skip ahead');
    eq(g.e.story.world.time, 'Day 9, 09:00');
    const again = await g.reload({ open: false });
    again.net.script.writer = [http(401)];
    await again.e.run();
    ok(again.e.takeBack(), 'not offered');
    eq(JSON.stringify([again.e.story.world, again.e.story.attempts]), old);
    eq(again.e.takeReturned().kind, 'cheat');
  });
  test('it is labelled in the story and in the download', async () => {
    const g = await appGame();
    g.tap('More'); g.tap('Cheat mode');
    await g.send('Make it happen', 'Have the bailiff arrive tonight');
    const node = g.root.querySelector('.story .cheat');
    eq(node.textContent, 'Cheat mode Have the bailiff arrive tonight');
    ok(asText(g.app.play.engine.story).includes('[Cheat mode: Have the bailiff arrive tonight]'));
    g.done();
  });
  test('the switch and the cheat dock fit a 360-wide phone', async () => {
    const g = await appGame();
    g.root.style.width = '360px';
    g.tap('More'); g.tap('Cheat mode');
    for (const b of g.root.querySelectorAll('button')) if (b.offsetParent) {
      const r = b.getBoundingClientRect(); const box = g.root.getBoundingClientRect();
      ok(r.right <= box.right + 0.5 && r.left >= box.left - 0.5, `${b.textContent} sticks out`);
      ok(r.height >= 44, `${b.textContent} is ${r.height}px high`);
    }
    eq(g.find('Leave cheat mode').offsetTop, g.find('Make it happen').offsetTop, 'the buttons are on two rows');
    g.done();
  });
});

group('Cheat mode in the scripted demo', () => {
  const cheat = async (g, text) => { const n = g.net.log.length; await g.play('cheat', text); ok(!g.e.error, `${text}: ${g.e.error?.kind}`); eq(front(g.net, n).length, 3, `calls for ${text}`); return g.e.story.log.at(-1).blocks.map((b) => b.text).join(' '); };
  test('someone arrives, and can be talked to', async () => {
    const g = await game();
    ok((await cheat(g, 'Have the bailiff arrive tonight.')).includes('Tove Aker'));
    await g.play('say', 'Bailiff, what do you want?');
    ok(g.e.story.log.at(-1).blocks.some((b) => b.name === 'Tove Aker'));
    await cheat(g, 'Someone knocks and comes in');
  });
  test('the morning comes, and the day stays changed', async () => {
    const g = await game();
    await cheat(g, 'Skip to the morning');
    await g.play('do', 'wait');
    ok(g.e.story.world.time.startsWith('Day 2, 06:'), g.e.story.world.time);
    await cheat(g, 'Skip to the next morning');
    ok(g.e.story.world.time.startsWith('Day 3'));
  });
  test('a hidden change is kept and not shown', async () => {
    const g = await game();
    for (const t of ['Mara is secretly my aunt', 'Oskar is secretly my cousin']) ok(!/aunt|cousin|famil|secret/i.test(await cheat(g, t)));
    ok(g.e.story.world.npcs.find((n) => n.id === 'mara').ties.includes('aunt'));
  });
  test('a changed relationship is shown', async () => {
    const g = await game();
    await cheat(g, 'Make Oskar my cousin.');
    ok(g.e.story.world.facts.some((f) => f.truth.includes('cousin') && f.in_the_open));
    await cheat(g, 'Mara is my mother');
    await g.play('say', 'Hello, Oskar.');
    ok(!g.e.error);
  });
  test('anything else is honestly turned down, and can be taken back', async () => {
    const g = await appGame();
    g.tap('More'); g.tap('Cheat mode');
    await g.send('Make it happen', 'A dragon eats the ferry');
    ok(g.root.querySelector('.error').textContent.includes("The scripted demo can't do that one"));
    g.tap('Take it back');
    eq(g.root.querySelector('.dock > textarea').value, 'A dragon eats the ferry');
    g.done();
  });
});

// ---- On the web ----

group('Ready to be hosted in a folder', () => {
  const get = async (path) => { const r = await fetch(path); ok(r.ok, `${path} is missing`); return r; };
  test('the page has a policy, no referrer, a title, a description and only relative paths', async () => {
    const html = new DOMParser().parseFromString(await (await get('../index.html')).text(), 'text/html');
    const csp = html.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
    for (const p of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "connect-src 'self' https://openrouter.ai", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "manifest-src 'self'"]) ok(csp.includes(p), p);
    ok(!csp.includes('unsafe'));
    eq(html.querySelector('meta[name=referrer]').content, 'no-referrer');
    ok(html.title && html.querySelector('meta[name=description]').content);
    for (const x of html.querySelectorAll('[src], [href]')) {
      const url = x.getAttribute('src') || x.getAttribute('href');
      ok(!/^(\/|[a-z]+:)/i.test(url), `${url} is not relative`);
      await get(`../${url}`);
    }
  });
  test('the manifest works from any folder and its icons exist', async () => {
    const m = await (await get('../manifest.webmanifest')).json();
    eq([m.start_url, m.scope, m.display], ['./', './', 'standalone']);
    for (const i of m.icons) { ok(!i.src.startsWith('/')); await get(`../${i.src}`); }
  });
});

// ---- Demo ----

group('The scripted demo', () => {
  const LINES = [
    ['say', 'Is the roof bad?'], ['say', 'Oskar, do you know about that roof?'], ['say', 'What about the roof?'], ['say', 'Who is that boy?'], ['say', 'What is in the box?'], ['say', 'I kept the books for the ferry company.'], ['say', 'The company sent me letters.'], ['say', 'Are you lying to me?'],
    ['say', 'Tell me the truth.'], ['say', 'How high is the river?'], ['say', 'Will the rain stop?'], ['say', 'Hello, my name is Ilse.'], ['say', 'I would like some soup.'], ['say', 'Is there bread?'], ['say', 'How much money is it?'], ['say', 'I can pay.'], ['say', 'Let me help you.'],
    ['say', 'What do you carry, Oskar?'], ['say', 'Thank you.'], ['say', 'Can I have a bed?'], ['say', 'Can I please sleep in the room?'], ['say', 'My sister keeps geese.'], ['say', 'Geese, yes.'], ['say', 'More geese.'],
    ['do', 'look around'], ['do', 'look around again'], ['do', 'look at the ceiling'], ['do', 'look at the floor'], ['do', 'read the bills'], ['do', 'look at the back-room door'], ['do', 'go to the window'], ['do', 'go out into the yard'], ['do', 'go out to the yard'], ['do', 'go back inside'], ['do', 'stand by the stove'], ['do', 'sit on the bench'], ['do', 'eat the soup'],
    ['do', 'help with the carrots'], ['do', 'put two coins in the tin'], ['do', 'pick up the bread knife'], ['do', 'wait and listen'], ['do', 'nod to Oskar'], ['do', 'count my buttons'], ['do', 'hum'], ['do', 'hum more'],
    ['do', 'watch Mara closely'], ['do', 'study Oskar'], ['do', 'watch Mara to see if she is lying'], ['do', 'study Oskar again'], ['do', 'watch Mara'], ['do', 'watch her face'],
  ];
  test('a long evening runs without a single rewrite, retry or error', async () => {
    let n = 0;
    const g = await game({ roll: () => { n += 7; return (n % 20) + 1; } });
    for (const [kind, text] of LINES) {
      await calm(g.e);
      const calls = g.net.log.length;
      await g.play(kind, text);
      ok(!g.e.error && !g.e.story.turn, `"${text}" stopped: ${g.e.error?.kind} at ${g.e.story.turn?.stage}`);
      eq(front(g.net, calls).length, 4, `calls for "${text}"`);
    }
    eq(g.e.story.world.threads.flatMap((t) => t.done), ['s1', 's2', 's3', 'c1', 'w1']);
    const pages = g.e.story.log.map((t) => t.blocks.map((b) => b.text).join(' '));
    ok(new Set(pages).size >= pages.length - 2, 'too many turns read the same');
  });
  for (const text of ['swim the river', 'punch Oskar', 'hit Mara', 'force the door', 'sneak a look through the keyhole', 'take the top bill', 'shove Oskar']) {
    test(`every result of "${text}" works, and so does trying again`, async () => {
      for (let n = 1; n <= 20; n += 1) {
        const g = await game({ roll: () => n });
        for (let again = 0; again < 2 && !g.e.story.dead; again += 1) {
          const calls = g.net.log.length;
          await g.play('do', text);
          ok(g.e.waitingForRoll, `no open roll: ${g.e.error?.kind}`);
          eq(!!g.e.story.turn.cost, !!again, 'cost');
          g.e.tapRoll();
          await until(() => !g.e.busy);
          ok(!g.e.error, g.e.error?.kind);
          eq(front(g.net, calls).length, 4, 'calls');
        }
      }
    });
  }
  test('a long action that mentions a door is still a punch', async () => {
    const g = await game();
    await g.play('do', 'I put my bag by the door, look at the floor, and punch Oskar in the mouth.');
    ok(g.e.waitingForRoll);
  });
  test('there is an honest character and a lying one, and every scripted line keeps the PC rule', async () => {
    eq(world().npcs.filter((n) => n.at === 'kitchen').map((n) => n.honest), [false, true]);
    const src = await (await fetch('../js/demo.js')).text();
    const lines = [...src.matchAll(/\b(W|B|MA|OA|PA|SA|HA|TA)\((?:'((?:[^'\\]|\\.)*)'|"([^"]*)")\)/g)];
    ok(lines.length > 80, `only ${lines.length} lines found`);
    const bad = lines.map((m) => [m[1], (m[2] ?? m[3]).replace(/\\'/g, "'")]).filter(([k, t]) => splitSentences(t).some((s) => sentenceProblem(s, { ...PC, kind: k === 'B' ? 'body' : 'narrator' })));
    eq(bad, []);
  });
  test('it says it is a scripted demo', async () => {
    const g = await appGame({ start: false });
    ok(g.root.textContent.includes('Scripted demo'));
    g.tap('Next'); g.tap('Next');
    g.tap('Begin');
    await g.settled();
    ok(g.root.textContent.includes('Scripted demo'));
    g.done();
  });
  test('prompts are all there', () => eq(Object.keys(PROMPTS), Object.keys(SCHEMAS)));
});

// ---- Long memory ----

/** A model that behaves like a real one in size: a page of a couple of hundred words, new people and places now and then, chapters of about 90 words. */
const longStory = () => {
  const words = (n, seed) => Array.from({ length: n }, (_, i) => ['stone', 'rope', 'kettle', 'barrel', 'ladder', 'cloth', 'candle', 'harness', 'basket', 'shutter', 'gutter', 'plank'][(seed * 7 + i * 5) % 12]).join(' ');
  return {
    gm: Array.from({ length: 400 }, () => (d) => {
      const k = (d.chapters?.at(-1)?.turns.split('-')[1] | 0) + d.recent_turns.length;
      const all = 21 * 60 + k * 9;
      const two = (n) => String(n).padStart(2, '0');
      const grow = k % 8 === 0 && k < 180;
      const mind = (id, note) => ({ id, hidden: 'Wants the yard kept clear and the talk kept short.', cause: 'calculation', at: 'kitchen', look: null, wants: null, plan: 'Finish the work in hand and wait for the cart.', next: { at: 'Day 9, 09:00', action: 'Go to the mill.' }, thinks_of_pc: 'Asks a lot for somebody who is only passing.', remember: note ? [note] : [] });
      return gmAnswer({
        time: `Day ${1 + Math.floor(all / 1440)}, ${two(Math.floor(all / 60) % 24)}:${two(all % 60)}`,
        npcs: [mind('mara', `Day ${k}: the guest promised to pay for basket number ${k} before leaving.`), mind('oskar', k % 3 ? null : `The guest asked about load ${k} and did not wait for the answer.`)],
        events: [{ id: 'a', actor: 'world', type: 'sense', text: `Marker${k}x is chalked on the wall. ${words(30, k)}.` }, { id: 'b', actor: 'mara', type: 'speech', text: `That is number ${k}, and I am not counting it again for anybody.` }],
        people_new: grow ? [person({ id: `p${k}`, name: `Tarn${String.fromCharCode(97 + (k / 8))} Holt`, called: `the man with cart ${k}`, pc_knows_name: false, at: 'yard' })] : [],
        places_set: grow ? [{ id: `l${k}`, name: `Field ${k}`, look: 'A wet field with a hut in one corner and a broken fence.', objects: ['hut', 'fence'], near: ['yard'], pc_knows: false }] : [],
        facts_new: grow ? [{ id: `n${k}`, truth: `Somebody moved the boundary stone of field ${k} by nine paces.`, known_by: ['mara'], signs: ['fresh earth', 'a crooked line of posts'] }] : [],
      });
    }),
    writer: Array.from({ length: 400 }, () => (d) => ({ blocks: [{ kind: 'narrator', ref: null, text: `${d.events[0].text} ${words(140, 5)}.` }, { kind: 'npc', ref: 'b', text: '' }, { kind: 'body', ref: null, text: `Your cuffs are damp, and the wool scratches at the wrist. ${words(8, 3)}.` }] })),
    keeper: Array.from({ length: 100 }, () => (d) => ({
      summary: `${d.turns.map((t) => t.shown[0].text.split(' ')[0]).join(', ')} were chalked on the wall while you waited in the kitchen. ${words(70, d.turns.length)}.`,
      matters: Array.from({ length: 9 }, (_, i) => `Mara Fenn is owed for basket ${i} and wants the money before you leave, in coins and not in promises.`),
      people: d.people.map((p) => ({ name: p.name, known: [`Counted basket ${d.turns.length} by hand.`] })), places: [],
    })),
  };
};
const letters = (x) => JSON.stringify(x).length;
const promptOf = (x) => x.raw.messages.map((m) => m.content).join('');
let story200 = null;
/** Two hundred turns, played once and shared by the tests that look at them. */
async function played200() {
  if (story200) return story200;
  const g = await game({ script: longStory() });
  const sizes = {};
  const gaps = [];
  for (let i = 1; i <= 200; i += 1) {
    await g.play(i % 2 ? 'do' : 'say', i % 2 ? `move basket ${i}` : `Is that number ${i}?`);
    ok(!g.e.error && !g.e.story.turn, `turn ${i} stopped: ${g.e.error?.kind}`);
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    let next = 1;
    for (const c of d.chapters || []) { const [from, to] = c.turns.split('-').map(Number); if (from !== next) gaps.push(`turn ${i}: chapter starts at ${from}, not ${next}`); next = to + 1; }
    if (next + d.recent_turns.length !== i + 1) gaps.push(`turn ${i}: ${next - 1} in chapters and ${d.recent_turns.length} word for word`);
    if (i > 12 && d.recent_turns.length < 12) gaps.push(`turn ${i}: only ${d.recent_turns.length} word for word`);
    if ([5, 50, 200].includes(i)) {
      const turn = g.net.log.slice(g.net.log.findLastIndex((x) => x.role === 'referee')).filter((x) => !BEHIND.includes(x.role));
      sizes[i] = { gm: tokens(promptOf(g.net.log.findLast((x) => x.role === 'gm'))), turn: turn.reduce((n, x) => n + tokens(promptOf(x)), 0) };
    }
    await calm(g.e);
  }
  for (const role of BEHIND) {
    const all = g.net.log.filter((x) => x.role === role);
    if (all.length) sizes[role] = { calls: all.length, each: Math.round(all.reduce((n, x) => n + tokens(promptOf(x)), 0) / all.length) };
  }
  window.__sizes = sizes;
  story200 = { g, gaps, sizes };
  return story200;
}

group('Long memory: nothing is lost', () => {
  test('over 200 turns, every past turn reaches the gamemaster word for word or in a chapter', async () => {
    const { g, gaps } = await played200();
    eq(gaps, []);
    eq(g.e.story.log.length, 201, 'the full log');
    ok(g.net.count('keeper') > 20, `only ${g.net.count('keeper')} chapters`);
    const all = g.e.story.chapters.map((c) => c.summary).join(' ');
    for (let k = 1; k < g.e.story.chapters.at(-1).to; k += 1) ok(all.includes(`Marker${k}x`), `turn ${k} is in no chapter`);
  });
  test('memories, people, places and facts are never cut', async () => {
    const { g } = await played200();
    const w = g.e.story.world;
    eq(w.npcs.find((n) => n.id === 'mara').remember.length, 200);
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    eq(d.characters.find((c) => c.id === 'mara').remember.length, 199, 'in full for someone who is here');
    ok(d.characters_elsewhere.length > 15 && d.characters_elsewhere.every((c) => !('trace_low' in c)), 'one short entry each for the others');
    eq(d.characters.length + d.characters_elsewhere.length, w.npcs.length);
    eq(d.places.length + d.places_elsewhere.length, w.places.length);
    eq(d.facts.length, w.facts.length);
  });
  test('a chapter is made only when six turns are older than the newest twelve', async () => {
    const g = await game();
    for (let i = 0; i < 16; i += 1) { await g.play('do', `wait ${i}`); await calm(g.e); }
    eq([g.e.story.log.length, g.net.count('keeper')], [17, 0]);
    await g.play('do', 'wait');
    await calm(g.e);
    eq([g.net.count('keeper'), g.e.story.chapters.map((c) => [c.from, c.to])], [1, [[0, 6]]]);
  });
  test('the player never waits for it, and a failure keeps the turns word for word until a later try', async () => {
    let release;
    const slow = new Promise((r) => { release = r; });
    const g = await game({ script: { keeper: [() => slow.then(() => http(500)), http(500), http(500), 'nonsense', 'nonsense'] } });
    for (let i = 0; i < 17; i += 1) await g.play('do', `wait ${i}`);
    ok(g.e.keeping, 'nothing was started');
    eq([g.e.busy, g.e.open], [false, true], 'the page is waiting');
    await g.play('say', 'Is the roof bad?');
    eq(g.net.log.findLast((x) => x.role === 'gm').data.recent_turns.length, 18);
    release();
    await calm(g.e);
    eq([g.e.story.chapters.length, g.e.error], [0, null]);
    for (let i = 0; i < 15; i += 1) { await g.play('do', `rest ${i}`); await calm(g.e); } // four failures, with three turns of rest after each
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    ok(g.e.story.chapters.length > 0, 'it never tried again');
    eq(+(d.chapters?.at(-1).turns.split('-')[1] || 0) + d.recent_turns.length, g.e.story.log.length - 1);
  });
  test('it survives a reload, and closing the story stops it', async () => {
    const g = await game();
    for (let i = 0; i < 17; i += 1) await g.play('do', `wait ${i}`);
    await calm(g.e);
    const again = await g.reload();
    eq(again.e.story.chapters.length, 1);
    const h = await game({ script: { keeper: [(d, { signal }) => new Promise((_, no) => { signal.addEventListener('abort', () => no(new DOMException('x', 'AbortError'))); })] } });
    for (let i = 0; i < 17; i += 1) await h.play('do', `wait ${i}`);
    const { keeping } = h.e;
    h.e.close();
    await keeping;
    eq(h.store.loadStory('s').chapters.length, 0);
  });
  test('a small model gets the oldest chapters folded together, and never a gap', async () => {
    const g = await game({ script: longStory() });
    g.e.setModel({ ...DEMO_MODEL, id: 'fake/small', context: 40000 });
    let folded = 0;
    for (let i = 1; i <= 120; i += 1) {
      await g.play('do', `move basket ${i}`);
      if (g.e.error?.kind === 'full') break;
      ok(!g.e.error, g.e.error?.kind);
      const d = g.net.log.findLast((x) => x.role === 'gm').data;
      let next = 1;
      for (const c of d.chapters || []) { const [a, b] = c.turns.split('-').map(Number); eq(a, next); next = b + 1; }
      eq(next - 1 + d.recent_turns.length, i, `turn ${i}`);
      await calm(g.e);
      folded = g.net.count('fold');
    }
    ok(folded > 0, 'nothing was folded');
    ok(g.e.story.chapters.length > g.e.story.folds.length, "the player's chapters are all still there");
  });
  test('a story that no longer fits says so and changes nothing', async () => {
    const g = await game();
    g.e.setModel({ ...DEMO_MODEL, id: 'fake/tiny', context: 9500 });
    const calls = g.net.count('gm');
    await g.play('do', 'wait');
    eq([g.e.error?.kind, g.net.count('gm'), g.e.canTakeBack], ['full', calls, true]);
    g.e.setModel({ ...DEMO_MODEL, id: 'fake/big', context: 128000 });
    await g.e.run();
    eq([g.e.error, g.e.story.turn], [null, null]);
  });
  test('old turns come back word for word when they are named', async () => {
    const g = await game();
    await g.play('say', 'I once kept a heron in the wash house.');
    for (let i = 0; i < 24; i += 1) { await g.play('do', `wait ${i}`); await calm(g.e); }
    ok(g.e.story.chapters.length > 0);
    await g.play('say', 'Do you remember the heron?');
    const { remembered_turns: old } = g.net.log.findLast((x) => x.role === 'gm').data;
    ok(old.length <= 3 && old.some((t) => t.player_says === 'I once kept a heron in the wash house.'), JSON.stringify(old));
    eq(old.map((t) => t.turn), [...old.map((t) => t.turn)].sort((a, b) => a - b));
  });
});

group('The Keeper', () => {
  const S = 'ZQSECRET';
  const seventeen = async (script = {}) => {
    const g = await game({ script });
    for (let i = 0; i < 17; i += 1) await g.play('do', `wait ${i}`);
    await calm(g.e);
    return g;
  };
  test('it sees what the player saw and nothing else', async () => {
    const g = await game({ script: { cheat: [cheatAnswer()] } });
    ok(g.e.think('ZQTHOUGHT'));
    await g.play('cheat', 'ZQCHEAT is my secret aunt');
    g.net.script.gm = Array.from({ length: 20 }, () => (d) => { const a = demoAnswer('gm', d); a.npcs.forEach((n) => { n.hidden = S; n.plan = S; n.remember = [S]; }); a.scene = S; return a; });
    for (let i = 0; i < 17; i += 1) await g.play('do', `wait ${i}`);
    await calm(g.e);
    const { data, body } = g.net.log.find((x) => x.role === 'keeper');
    eq(Object.keys(data), ['pc_name', 'people', 'places', 'other_places', 'turns']);
    ok(!/ZQ/.test(body), 'a secret, a thought or a cheat reached it');
    ok(world().facts.every((f) => !body.includes(f.truth)) && !body.includes('"mara"'));
  });
  const ask1 = (over) => ({ summary: 'You waited in the kitchen. Mara Fenn cooked.', matters: ['Mara Fenn wants two crowns for supper.'], people: [], places: [], ...over });
  for (const [what, over] of [['a thought', { summary: 'You waited. You decided to trust Mara.' }], ['a feeling', { summary: 'You waited. You were afraid of the river.' }], ['a verdict', { summary: 'You waited. Mara was lying.' }], ['made-up words', { matters: ['Mara Fenn said: “The box is under the floor.”'] }]]) {
    test(`${what} is sent back, and left out the second time`, async () => {
      const g = await seventeen({ keeper: [ask1(over), ask1(over)] });
      eq(g.net.count('keeper'), 2);
      const c = g.e.story.chapters[0];
      ok(!/decided|afraid|lying|under the floor/.test(JSON.stringify(c)), JSON.stringify(c));
      ok(c.summary.includes('waited'));
    });
  }
  test('what the PC did and said may be told', () => {
    for (const s of ['You asked Mara about the roof.', 'You paid two crowns and sat on the bench.', 'You went out to the yard and came back.', 'You promised Oskar two crowns.', 'Your left knee is hurt.', 'You told Mara that the box was yours.']) eq(recapProblem(s, PC), null, s);
    for (const s of ['You wanted the box.', 'You felt cold and alone.', 'You hoped she would stay.', 'You realised the roof was sound.', 'You sat down and wondered about the box.', 'Mara is hiding something.']) ok(recapProblem(s, PC), s);
  });
  test('notes are added to the right person, never doubled, and nothing is invented for strangers', async () => {
    const note = { people: [{ name: 'Mara Fenn', known: ['Owes Oskar money.', 'Owes Oskar money.'] }, { name: 'Harl Brand', known: ['Buys boxes.'] }] };
    const g = await seventeen({ keeper: [ask1(note)] });
    eq(g.e.story.notes.people, { mara: ['Owes Oskar money.'] });
  });
});

// ---- A world that grows ----

group('A world that grows', () => {
  const yardAnswer = (over = {}) => gmAnswer({ place: 'yard', time: 'Day 1, 21:09', events: [{ id: 'a', actor: 'world', type: 'sense', text: 'The yard is dark and very wet. A pump stands in the middle.' }], ...over });
  const plain = (d) => ({ blocks: d.events.map((e) => (e.type === 'speech' ? { kind: 'npc', ref: e.id, text: '' } : { kind: 'narrator', ref: null, text: e.text })) });
  const at = async (answer, text = 'go out to the yard') => {
    const g = await game();
    g.net.script.gm = [].concat(answer);
    g.net.script.writer = [plain];
    await g.play('do', text);
    return g;
  };
  const jon = (over = {}) => person({ pc_knows_name: false, at: 'yard', ...over });
  const ready = () => cheatStory('x', (s) => { s.turn = { id: 1, stage: 'gm', input: { kind: 'do', text: 'wait' } }; });
  test('going somewhere moves the scene, takes time and leaves the others behind', async () => {
    const g = await at(yardAnswer());
    ok(!g.e.error, g.e.error?.kind);
    const w = g.e.story.world;
    eq([w.at, w.npcs.find((n) => n.id === 'mara').at, g.e.story.log.at(-1).place], ['yard', 'kitchen', 'The yard']);
    eq(g.net.log.findLast((x) => x.role === 'writer').data.place.arriving, 'for the first time');
    await g.play('do', 'wait');
    eq(g.net.log.findLast((x) => x.role === 'referee').data.present, []);
    ok(!('arriving' in g.net.log.findLast((x) => x.role === 'writer').data.place));
  });
  test('getting there in no time is sent back', async () => eq((await at([yardAnswer({ time: 'Day 1, 21:00' }), yardAnswer()])).net.count('gm'), 2));
  test('a new place and a new person can be added in an ordinary turn', async () => {
    const g = await at(yardAnswer({ place: 'smithy', places_set: [{ id: 'smithy', name: 'The smithy', look: 'A shed with a cold forge.', objects: ['anvil'], near: ['yard'], pc_knows: true }], people_new: [jon({ at: 'smithy' })], events: [{ id: 'a', actor: 'jon', type: 'speech', text: 'We are shut, but come in out of that.' }] }), 'walk to the smithy');
    ok(!g.e.error, g.e.error?.kind);
    const w = g.e.story.world;
    eq([w.at, w.npcs.at(-1).id, w.npcs.at(-1).at], ['smithy', 'jon', 'smithy']);
    ok(w.places.find((p) => p.id === 'yard').near.includes('smithy'));
    eq(g.e.story.log.at(-1).blocks.at(-1).name, 'The man in the grey coat');
  });
  test('someone who is elsewhere cannot speak or act', () => {
    for (const type of ['speech', 'act']) ok(checkGm(gmAnswer({ events: [{ id: 'a', actor: 'signe', type, text: 'Mind the beam.' }] }), false, ready()).errors.length, type);
    const mind = { id: 'signe', hidden: '', cause: 'none', at: 'kitchen', look: null, wants: null, plan: '', next: { at: '', action: '' }, thinks_of_pc: '', remember: [] };
    eq(checkGm(gmAnswer({ npcs: [mind], events: [{ id: 'a', actor: 'signe', type: 'speech', text: 'Mind the beam.' }] }), false, ready()).errors, []);
  });
  test('additions are checked: sent back at first, left out the second time, and the turn goes on', () => {
    const story = ready();
    const secret = story.world.facts[1].truth;
    const place = (over) => ({ id: 'new', name: 'Mill', look: 'x', objects: [], near: [], pc_knows: true, ...over });
    const bad = [
      { people_new: [jon({ id: 'mara' })] }, { people_new: [jon({ name: 'Oskar Lind' })] }, { people_new: [jon({ name: DEMO_SETUP.name })] }, { people_new: [jon({ at: 'moon' })] }, { people_new: [jon({ honest: false })] }, { people_new: [jon({ look: secret })] },
      { people_new: [jon({ called: 'big Jon' })] }, { people_new: [jon(), jon({ id: 'b', name: 'Bea Bow' }), jon({ id: 'c', name: 'Cal Cork' })] },
      { facts_new: [{ id: 'f1', truth: 'The roof leaks after all.', known_by: [], signs: ['a', 'b'] }] }, { facts_new: [{ id: 'n', truth: 'A thing.', known_by: [], signs: ['one'] }] },
      { places_set: [place({ name: 'The yard' })] }, { places_set: [place({ look: secret })] },
      { plots_set: [{ id: 'n', question: 'q', steps: [{ id: 'a', at: 'Day 1, 08:00', event: 'x', stops_if: '' }], ends_when: '', touches: '' }] }, { plots_closed: [{ id: 'nothing', how: 'x' }] }, { plots_closed: [{ id: 'box', how: '' }] },
    ];
    for (const b of bad) {
      const what = JSON.stringify(b).slice(0, 160);
      ok(checkGm(gmAnswer(b), false, story).errors.length, what);
      const { errors, value } = checkGm(gmAnswer(b), true, story);
      eq(errors, [], what);
      ok(Object.keys(b).every((k) => value[k].length < b[k].length), `it was let in: ${what}`);
    }
  });
  test('facts never change in play, and can come into the open', async () => {
    const g = await game({ script: { gm: [gmAnswer({ facts_shown: ['f1'] })] } });
    const before = g.e.story.world.facts.map((f) => f.truth);
    await g.play('do', 'look at the ceiling');
    eq(g.e.story.world.facts.map((f) => f.truth), before);
    eq(g.e.story.world.facts.map((f) => !!f.in_the_open), [true, false, false]);
  });
  test('side plots start, get new steps, run on their own clock and close', async () => {
    const plot = (id, steps) => ({ id, question: 'Who left the gate open?', touches: 'The gate is by the stable.', ends_when: 'Someone says so.', steps });
    const g = await game({ script: { gm: [
      gmAnswer({ plots_set: [plot('gate', [{ id: 's1', at: 'Day 1, 21:06', event: 'A dog gets in.', stops_if: '' }])] }),
      gmAnswer({ time: 'Day 1, 21:07', steps_done: ['gate.s1'], plots_set: [plot('gate', [{ id: 'g2', at: 'Day 1, 23:00', event: 'The dog is found.', stops_if: '' }])] }),
      gmAnswer({ time: 'Day 1, 21:08', plots_closed: [{ id: 'gate', how: 'Per left it open.' }] }), gmAnswer({ time: 'Day 1, 21:09' }),
    ] } });
    await g.play('do', 'wait one');
    eq(g.e.story.world.threads.at(-1).steps.map((s) => s.id), ['gate.s1'], 'an id that was taken');
    await g.play('do', 'wait two');
    eq([g.e.story.world.threads.at(-1).done, g.e.story.world.threads.at(-1).steps.map((s) => s.id)], [['gate.s1'], ['gate.s1', 'g2']]);
    for (const t of ['three', 'four']) await g.play('do', `wait ${t}`);
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    ok(!d.plots.some((p) => p.id === 'gate') && d.plots_closed[0].includes('Per left it open.'));
  });
  test('speech that is only summed up is sent back with a clear reason', async () => {
    for (const s of ['The man says his name is Brunn, and names do not lift bars.', 'Mara asks where you came from.', 'A tall woman tells you to wait.', 'He calls himself Brunn.', 'Oskar explains the slates.', 'The boy is asking about picks.', 'She told you to leave.']) ok(reportedSpeech(s), s);
    for (const s of ['The clock above it says ten past four.', 'Mara says nothing.', 'Somebody is talking to a horse.', 'Oskar answers the door.', 'The notice says that the ferry is closed.', 'Mara counts bowls aloud.', 'Nobody answers.']) ok(!reportedSpeech(s), s);
    const bad = gmAnswer({ events: [{ id: 'a', actor: 'world', type: 'sense', text: 'The lamp smokes. A man at the door says his name is Brunn.' }] });
    const g = await game();
    g.net.script.gm = [bad, bad];
    await g.play('do', 'wait');
    ok(g.net.log.findLast((x) => x.role === 'gm').user.includes('their exact words go in a speech event'));
    ok(!JSON.stringify(g.e.story.log.at(-1)).includes('Brunn'));
  });
  test('a name is used only once it has been heard, and always after that', async () => {
    const say = (text, time) => yardAnswer({ time, events: [{ id: 'a', actor: 'jon', type: 'act', text: 'Jon Vale lifts a sack. Vale puts it down.' }, { id: 'b', actor: 'jon', type: 'speech', text }] });
    const g = await game({ script: { gm: [{ ...say('Mind your feet.', 'Day 1, 21:05'), people_new: [jon()] }, say('Vale. Jon Vale, if you must.', 'Day 1, 21:08'), say('What now?', 'Day 1, 21:11')], writer: [plain, plain, plain] } });
    const texts = [];
    for (const t of ['go out to the yard', 'hold out a hand', 'wait']) { await g.play('do', t); ok(!g.e.error, g.e.error?.kind); texts.push(g.e.story.log.at(-1).blocks); }
    ok(!/Jon|Vale/.test(JSON.stringify(texts[0])), JSON.stringify(texts[0]));
    ok(texts[0].some((b) => b.text === 'The man in the grey coat lifts a sack. The man in the grey coat puts it down.'), JSON.stringify(texts[0]));
    eq(texts[1].find((b) => b.kind === 'npc').name, 'Jon Vale');
    ok(JSON.stringify(texts[2]).includes('Jon Vale lifts a sack'));
    eq(g.e.story.known.people.jon.name, 'Jon Vale');
    eq(g.net.log.filter((x) => x.role === 'referee').map((x) => x.data.present.find((p) => p.id === 'jon')?.name), [undefined, 'The man in the grey coat', 'Jon Vale']);
  });
  test('the Writer knows how the body is now, and how it was', async () => {
    const g = await game({ script: { gm: [gmAnswer({ pc: { condition: 'Hands warm again.', items: ['bag'], dead: false } })] } });
    await g.play('do', 'warm my hands');
    const now = g.net.log.findLast((x) => x.role === 'writer').data.pc_now;
    eq([now.condition, now.condition_before], ['Hands warm again.', world().pc.condition]);
  });
  test('a cheat that moves the PC can be taken back', async () => {
    const g = await game({ script: { cheat: [cheatAnswer({ place: 'yard' })], writer: [http(402)] } });
    await g.play('cheat', 'I am in the yard');
    eq([g.e.story.world.at, g.e.canTakeBack], ['yard', true]);
    g.e.takeBack();
    eq([g.e.story.world.at, g.e.story.turn], ['kitchen', null]);
  });
});

// ---- The start ----

const MADE_UP = { id: 'fen', title: 'The Fen', about: 'A made-up place for the tests.', text: { world: 'A wide fen with three villages on stilts.', style: 'Plain.', keepOut: 'Gore.' }, starts: [
  { id: 'a', title: 'The causeway', text: 'On the causeway at dusk. A cart has stopped across it.' }, { id: 'b', title: 'The eel market', text: 'At the eel market, early. Two buyers want the same basket.' }, { id: 'c', title: 'The long house', text: 'In the long house, with the water rising under the floor.' }] };
group('The start', () => {
  const setupAt = (net, storage = fakeStorage()) => {
    const root = document.createElement('div');
    stage.append(root);
    const store = createStore(storage, 'rpg.');
    if (!store.setup()) store.saveSetup({ model: { id: 'a/b', name: 'A', context: 64000, structured: true, priceIn: 0, priceOut: 0 } });
    const app = createApp({ root, storage, fetch: net.fetch, sleep: noSleep, holdMs: 0, spinMs: 0 });
    app.setKey(KEY, false);
    app.start();
    const find = (l) => [...root.querySelectorAll('button')].find((b) => b.textContent.startsWith(l));
    const tap = (l) => { ok(find(l), `no button "${l}"`); find(l).click(); };
    return { root, app, storage, find, tap, to: (w, p) => { tap(w); tap(p); tap('Next'); tap('Next'); }, box: () => root.querySelector('textarea'), done: () => { app.close(); root.remove(); } };
  };
  const [W1, W2] = WORLDS;
  const who = CHARACTERS[0].title;
  test('there are at least three ways to begin in each ready-made world, and none of them speaks for the PC', () => {
    for (const w of [...WORLDS, MADE_UP]) {
      ok(w.starts.length >= 3, w.id);
      for (const s of w.starts) for (const x of splitSentences(`${s.title}. ${s.text}`)) if (!/^["“]/.test(x)) eq(bluntProblem(x, PC), null, x); // people in it may speak
    }
  });
  test('a suggestion fills the box, own words win, and the story starts with exactly that', async () => {
    const g = setupAt(fakeNet());
    g.to(W1.title, who);
    g.tap(W1.starts[2].title);
    eq(g.box().value, W1.starts[2].text);
    eq(g.find(W1.starts[2].title).getAttribute('aria-pressed'), 'true');
    g.tap('Let the gamemaster choose');
    eq([g.box().value, g.find('Let the gamemaster').getAttribute('aria-pressed')], ['', 'true']);
    g.box().value = 'On a sledge, at noon.';
    g.box().dispatchEvent(new Event('input'));
    g.tap('Begin');
    eq(g.app.play.engine.story.setup.start, 'On a sledge, at noon.');
    ok(g.root.querySelector('.story').textContent.includes('On a sledge, at noon.'), 'the wait shows where it starts');
    ok(!g.root.querySelector('.story').textContent.includes('The story continues'));
    await until(() => !g.app.play.engine.busy);
    g.done();
  });
  test("another world drops that world's suggestion", () => {
    const g = setupAt(fakeNet());
    g.to(W1.title, who);
    g.tap(W1.starts[0].title);
    g.tap('Back'); g.tap('Back'); g.tap('Back'); g.tap('Back');
    g.to(W2.title, who);
    eq(g.box().value, '');
    g.done();
  });
  test("three starts are made from the player's own character, once, and nothing waits for them", async () => {
    let answer;
    const net = fakeNet({ starts: [() => new Promise((r) => { answer = r; })] });
    const g = setupAt(net);
    g.to(W1.title, who);
    ok(g.find('Begin') && !g.find('Begin').disabled && g.find('Let the gamemaster choose'));
    await until(() => answer);
    ok(net.log[0].data.past === CHARACTERS[0].text.past && !net.log[0].body.includes(KEY));
    answer({ starts: [{ title: 'A letter at the inn', text: 'In the inn, after dark. A man at the next table is reading a letter aloud.' }, { title: 'The quay at dawn', text: 'On the quay at first light, with the boats frozen in.' }, { title: 'Thick snow', text: 'On the coast road in thick snow, near a dead fire.' }] });
    await until(() => g.find('A letter at the inn'));
    g.tap('A letter at the inn');
    ok(g.box().value.includes('reading a letter'));
    eq(g.app.store.setup().startTitle, 'A letter at the inn');
    g.tap('Back'); g.tap('Next');
    ok(g.find('A letter at the inn'), 'gone after going back');
    eq(net.count('starts'), 1);
    g.done();
  });
  test('if that fails, nothing alarming is shown and everything else still works', async () => {
    const g = setupAt(fakeNet({ starts: ["I can't help with that.", "I can't help with that."] }));
    g.to(W1.title, who);
    await until(() => !g.root.textContent.includes('Looking for starts'));
    ok(!/error|failed|garbled/i.test(g.root.textContent) && !g.root.textContent.includes('Starts for'));
    ok(g.find('Begin') && g.find(W1.starts[0].title));
    g.done();
  });
  test('a start that thinks or decides for the PC is refused, then left out', () => {
    const story = { setup: { ...DEMO_SETUP } };
    const fine = { title: 'The landing', text: 'At the landing in the rain, with the ferry chained up.' };
    const bad = [fine, { title: 'Doubt', text: 'You decide to turn back at the gate.' }, { title: 'Fear', text: 'On the road. You are afraid of the river.' }];
    ok(checkStarts({ starts: bad }, false, story).errors.length);
    eq(checkStarts({ starts: bad }, true, story), { errors: [], value: [fine] });
  });
  test('the introduction goes to its own writer with what the player wrote, and comes before anyone speaks', async () => {
    const g = await game();
    const { data } = g.net.log.find((x) => x.role === 'opening');
    eq(data.player_wrote.past, DEMO_SETUP.past);
    eq(data.introduction.map((x) => x.about), ['where_and_when', 'going_on', 'why_here', 'in_front']);
    const { blocks } = g.e.story.log[0];
    const before = blocks.slice(0, blocks.findIndex((b) => b.kind === 'npc'));
    const n = before.map((b) => b.text).join(' ').split(/\s+/).length;
    ok(before.length >= 3 && n >= 120, `${before.length} blocks, ${n} words`);
    ok(before.some((b) => b.text.includes("company's books")), "the player's past is not in it");
    ok(blocks.at(-1).text.endsWith('?'), 'nothing to answer');
    const check = g.net.log.find((x) => x.role === 'checker').data;
    eq([check.player_wrote.past, check.player_wrote.start], [DEMO_SETUP.past, DEMO_SETUP.start]);
  });
  test('a first page that starts in the middle is sent back once', async () => {
    const short = { blocks: [{ kind: 'narrator', ref: null, text: 'Rain.' }, { kind: 'npc', ref: 'open.3', text: '' }] };
    const g = await game({ script: { opening: [short] } });
    eq(g.net.count('opening'), 2);
    ok(g.net.log.filter((x) => x.role === 'opening')[1].user.includes('words before anyone speaks'));
  });
  test("the player's own history may be told on the first page, and only there", () => {
    const history = DEMO_SETUP.past;
    eq(bluntProblem("You kept the company's books for six years.", { ...PC, history }), null);
    ok(bluntProblem('You decide to stay.', { ...PC, history }));
    ok(bluntProblem('You nod.', { ...PC, history }));
  });
});

// ---- The journal ----

group('The journal', () => {
  const TABS = ['You', 'People', 'Places', 'Story', 'World'];
  const panel = (g) => g.root.querySelector('[role=dialog]');
  test('it is useful from the first turn', async () => {
    const g = await appGame();
    await calm(g.app.play.engine);
    const calls = g.net.log.length;
    g.tap('Journal');
    ok(panel(g).textContent.includes('Ilse Roke') && panel(g).textContent.includes('purse with nine crowns'));
    g.tap('People');
    ok(panel(g).textContent.includes('Mara Fenn') && panel(g).textContent.includes('Oskar Lind') && panel(g).textContent.includes('Roof leaks'));
    ok(!/Signe|Harl/.test(panel(g).textContent), 'someone who has not been met');
    g.tap('Places');
    ok(panel(g).textContent.includes('You are here') && panel(g).textContent.includes("You haven't been there"));
    ok(!panel(g).textContent.includes('stack of slates') && !panel(g).textContent.includes('Two beds under the slope'), 'a place not seen yet is described');
    g.tap('Story');
    ok(panel(g).textContent.includes('Mara Fenn said the back room leaks'));
    eq(g.net.log.length, calls, 'it made a call');
    g.done();
  });
  test('it holds no secret and no hint of one, on any page, after a chapter too', async () => {
    const S = 'ZQSECRET';
    const planted = world((w) => {
      w.facts.forEach((f) => { f.truth += ` ${S}`; f.signs.push(S); });
      w.npcs.forEach((n) => { for (const k of ['wants', 'should', 'pressure', 'wrong_about_pc', 'truth', 'voice', 'ties', 'plan', 'trace_low', 'trace_middle', 'trace_high']) n[k] += ` ${S}`; n.knows.push(S); if (n.lie) n.lie += S; });
      w.trouble = S;
    });
    const plotted = town((w) => { for (const p of [w.main_plot, ...w.side_plots]) { p.question = S; p.touches = S; p.ends_when = S; } });
    const secretGm = (d) => { const a = demoAnswer('gm', d); a.npcs.forEach((n) => { n.hidden = S; n.plan = S; n.thinks_of_pc = S; n.remember = [S]; }); a.scene = S; a.new_marks.push(S); a.facts_new = [{ id: `z${d.marks.length}`, truth: `${S} is new`, known_by: [], signs: [S, S] }]; return a; };
    const g = await appGame({ script: { world: [planted], town: [plotted], gm: Array.from({ length: 30 }, () => secretGm) } });
    ok(g.app.play.engine.think('ZQTHOUGHT'));
    for (let i = 0; i < 18; i += 1) await g.send('Do it', i === 3 ? 'go out to the yard' : i === 6 ? 'go back inside' : `wait ${i}`);
    await calm(g.app.play.engine);
    ok(g.app.play.engine.story.chapters.length > 0, 'no chapter yet');
    g.tap('Journal');
    for (const t of TABS) {
      g.tap(t);
      const body = panel(g).querySelector('.journal');
      const text = body.textContent + [...body.querySelectorAll('textarea')].map((a) => a.value).join('');
      ok(text.length > 60, `${t} is empty`);
      ok(!/ZQ|secret|hidden|something more/i.test(text), t);
    }
    g.done();
  });
  test('the lore can be changed while playing, and counts from the next turn', async () => {
    const g = await game({ script: { referee: [punch()], gm: [gmAnswer()] } });
    await g.play('do', 'punch him');
    ok(g.e.edit({ world: 'The river runs uphill.', style: 'Grim.', keepOut: 'Horses.' }));
    g.e.tapRoll();
    await until(() => !g.e.busy);
    eq(g.net.log.findLast((x) => x.role === 'gm').data.lore, DEMO_SETUP.world, 'the turn under way changed');
    await g.play('do', 'wait');
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    eq([d.lore, d.style_and_tone, d.keep_out], ['The river runs uphill.', 'Grim.', 'Horses.']);
    const a = await appGame();
    a.tap('Journal');
    a.tap('World');
    panel(a).querySelector('textarea').value = 'The river is dry.';
    a.tap('Save changes');
    a.tap('Close');
    eq(a.app.play.engine.story.setup.world, 'The river is dry.');
    a.done();
  });
  test('one person speaking twice in a row is named once, and the header follows the PC', async () => {
    const g = await appGame({ script: { gm: [gmAnswer({ events: [{ id: 'a', actor: 'mara', type: 'speech', text: 'One.' }, { id: 'b', actor: 'mara', type: 'speech', text: 'Two.' }] })] } });
    await g.send('Do it', 'wait');
    eq([...g.root.querySelectorAll('.turn')].at(-1).querySelectorAll('.who').length, 1);
    eq(g.root.querySelector('.place').textContent, 'The Ferry Rest, kitchen');
    await g.send('Do it', 'go out to the yard');
    eq(g.root.querySelector('.place').textContent, 'The yard');
    g.done();
  });
});

// ---- Old saves and size ----

group('Old saves and size', () => {
  const oldSave = (s) => {
    const { npcs, places, at, threads, ...w } = s.world;
    const { chapters, folds, notes, known, plan, now, redo, behind, helper, ...rest } = copy(s);
    const { near, pc_knows, id, ...place } = places.find((p) => p.id === at);
    const { start, length, ...setup } = s.setup;
    return {
      ...rest, v: 1, setup,
      log: s.log.map(({ time, place: _, ...t }) => ({ ...t, blocks: t.blocks.map(({ who, ...b }) => b) })),
      world: { ...w, place, stepsDone: threads[0].done, thread: { question: threads[0].question, steps: threads[0].steps, ends_when: threads[0].ends_when }, npcs: npcs.filter((n) => ['mara', 'oskar'].includes(n.id)).map(({ at: a, ties, called, pc_knows_name, nature, keeps, ...n }) => ({ ...n, present: n.id === 'mara' })) },
    };
  };
  test('a story from the first version opens, plays on, and has a journal', async () => {
    const g = await game();
    for (const t of ['wait', 'look around', 'wait more']) await g.play('do', t);
    const old = oldSave(g.e.story);
    ok(!JSON.stringify(old).includes('"places"'));
    const { storage } = g;
    storage.setItem(Object.keys(storage.dump()).find((k) => k.endsWith('story.s')), JSON.stringify(old));
    const s = createStore(storage).loadStory('s');
    ok(s, 'it did not open');
    eq([s.v, s.world.at, s.world.npcs.map((n) => n.at), s.log.length], [2, 'start', ['start', 'away'], 4]);
    eq(Object.values(s.known.people).map((p) => p.name).sort(), ['Mara Fenn', 'Oskar Lind']);
    const h = await game({ storage, story: s, open: false, script: { gm: [gmAnswer({ place: 'start', time: 'Day 1, 21:50' })] } });
    await h.play('do', 'wait');
    ok(!h.e.error, h.e.error?.kind);
    eq(h.e.story.log.length, 5);
  });
  test('300 turns stay well under what a phone keeps, and a full phone loses nothing', async () => {
    const { g } = await played200();
    const s = g.e.story;
    const size = letters(s) * 1.5;
    window.__sizes.save300 = Math.round(size / 1000);
    ok(size < 1500000, `${Math.round(size / 1000)} thousand letters`);
    const f = await game();
    for (let i = 0; i < 16; i += 1) await f.play('do', `wait ${i}`);
    f.storage.full = true;
    eq(f.e.submit('do', 'wait'), true);
    await f.e.commitHeld();
    eq([f.e.error?.kind, f.e.story.log.length], ['storage', 17]);
    f.storage.full = false;
  });
  test('requests stay within the sizes the price is based on', async () => {
    const { sizes } = await played200();
    ok(sizes[5].gm < 20000 && sizes[200].gm < 60000, JSON.stringify(sizes));
  });
});

// ---- The page: longer prose, and what it may show ----

group('The page', () => {
  const say = (s, deed) => bluntProblem(s, { ...PC, deed });
  test('the typed action may be played out in detail', () => {
    for (const [s, deed] of [
      ['You put your shoulder to the door.', 'force the door'], ['Your hand closes around the latch.', 'open the door'], ['You step over the sill and pull the door to behind you.', 'go out to the yard'],
      ['You reach across the table and lift the lid.', 'look in the tea tin and take a coin'], ['You kneel, and the wet comes through at once.', 'kneel by the bucket'], ['You give him the two coins.', 'give Oskar two crowns'],
      ['It does not give.', 'force the door'], ['The latch stays where it is.', 'open the door'], ['Mara steps back and nods.', 'open the door'],
    ]) eq(say(s, deed), null, s);
  });
  test('but never a step, word, choice, thought or feeling beyond it', () => {
    for (const [s, deed] of [
      ['You put your shoulder to the door and sigh.', 'force the door'], ['You nod.', 'open the door'], ['You decide to try the other door.', 'open the door'], ['You take the bread and eat it.', 'pick up the bread'],
      ['You pay her for the soup.', 'sit down at the table'], ['You apologise and step back.', 'step back'], ['You are afraid.', 'open the door'], ['You steal the purse.', 'look in the purse and close it'],
      ['You open the door.', 'wait'], ['Your hand finds the knife.', 'listen at the wall'], ['You follow her out.', 'stand up'],
    ]) ok(say(s, deed), `${s} (${deed})`);
  });
  test('speech and cheats keep the tight rule', async () => {
    const g = await game();
    g.net.script.gm = [gmAnswer()];
    g.net.script.writer = [page('The lamp smokes. You reach for the cup.'), page('The lamp smokes.')];
    await g.play('say', 'Is there soup?');
    eq(g.e.story.log.at(-1).blocks[0].text, 'The lamp smokes.');
  });
  test('the length asked for follows the setting, the first visit and quick talk', async () => {
    const g = await game();
    const words = () => g.net.log.findLast((x) => ['writer', 'opening'].includes(x.role)).data.words;
    eq(words(), '300 to 450');
    await g.play('do', 'wait');
    eq(words(), '150 to 300');
    ok(g.e.edit({ length: 'rich' }));
    await g.play('do', 'go out to the yard');
    eq(words(), '450 to 650');
    await g.play('say', 'Hello?');
    eq(words(), '200 to 400');
    eq(g.e.story.setup.world, DEMO_SETUP.world, 'changing the length touched the lore');
  });
  test('a page far too short is sent back once, and then taken as it is', async () => {
    const g = await game();
    g.e.setModel({ ...DEMO_MODEL, id: 'fake/plain', brief: false });
    g.net.script.gm = [gmAnswer()];
    g.net.script.writer = [page('The lamp smokes.'), page('The lamp smokes a little.')];
    await g.play('do', 'open the tea tin');
    ok(!g.e.error, g.e.error?.kind);
    ok(g.net.log.filter((x) => x.role === 'writer').at(-1).user.includes('it needs 150 to 300'));
    eq(g.e.story.log.at(-1).blocks[0].text, 'The lamp smokes a little.');
  });
  test('an aside in speech stays with the player and is not a fault', async () => {
    const g = await game();
    await g.play('say', 'Is the roof bad? (to Oskar, quietly)');
    ok(!g.e.error);
    eq(g.net.log.findLast((x) => x.role === 'referee').data.input, { player_says: 'Is the roof bad? (to Oskar, quietly)' });
    ok(PROMPTS.referee.includes('aside') && PROMPTS.gm.includes('aside') && PROMPTS.checker.includes('aside'));
  });
});

// ---- People, steps and the plan ----

group('What only changes', () => {
  const mind = (over = {}) => ({ id: 'signe', at: null, mood: null, wants_now: null, hidden: null, cost: null, move: null, cause: 'none', look: null, wants: null, plan: null, next: { at: '', action: '' }, thinks_of_pc: null, remember: [], ...over });
  test('what an entry leaves out stays as it was', async () => {
    const g = await game({ script: { gm: [gmAnswer({ npcs: [mind({ mood: 'Tired.', remember: ['Ilse asked about the sale.'] })] })] } });
    const before = copy(g.e.story.world.npcs.find((n) => n.id === 'signe'));
    await g.play('do', 'wait');
    eq(g.e.story.world.npcs.find((n) => n.id === 'signe'), { ...before, mood: 'Tired.', remember: ['Day 1, 21:05: Ilse asked about the sale.'] });
  });
  test('the same memory in nearly the same words is kept once', async () => {
    const g = await game({ script: { gm: [gmAnswer({ npcs: [mind({ remember: ['Ilse promised to pay two crowns.', 'Ilse promised to pay the two crowns.'] })] }), gmAnswer({ time: 'Day 1, 21:09', npcs: [mind({ remember: ['Ilse has promised to pay two crowns.', 'Ilse promised to pay 3 crowns.'] })] })] } });
    for (const t of ['wait', 'wait more']) await g.play('do', t);
    eq(g.e.story.world.npcs.find((n) => n.id === 'signe').remember, ['Day 1, 21:05: Ilse promised to pay two crowns.', 'Day 1, 21:09: Ilse promised to pay 3 crowns.']);
  });
  test('whoever stands in the scene is present, wherever the PC is, and can be read or persuaded', async () => {
    const g = await game();
    await g.play('do', 'go out to the yard');
    await g.play('do', 'wait');
    const { present } = g.net.log.findLast((x) => x.role === 'referee').data;
    eq(present.map((p) => p.id), ['per']);
    eq(checkReferee(ruling({ verdict: 'roll', kind: 'persuade', target: 'per' }), false, g.e.story).errors, []);
    ok(checkReferee(ruling({ verdict: 'roll', kind: 'persuade', target: 'mara' }), false, g.e.story).errors.length);
  });
  test('a step that no longer makes sense can be dropped, and never comes back', async () => {
    const g = await game({ script: { gm: [gmAnswer({ time: 'Day 1, 21:15', steps_dropped: ['s1'] })] } });
    await g.play('do', 'wait');
    const t = g.e.story.world.threads[0];
    eq([t.done, t.steps.map((s) => s.id)], [[], ['s2', 's3']]);
    await g.play('do', 'wait');
    ok(!g.net.log.findLast((x) => x.role === 'gm').data.steps_due.some((s) => s.id === 's1'));
  });
  test('everyone a planned step needs has an entry', () => {
    const t = town((x) => { x.main_plot.steps[0].who = ['a sailor']; });
    const story = newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 });
    applyFirst(story, world());
    ok(checkTown(t, false, story).errors.some((e) => e.includes('a sailor')));
    const { errors, value } = checkTown(copy(t), true, story);
    eq([errors, value.main_plot.steps[0].who], [[], []]);
  });
  test('the World call is told how to write a time before it gets one wrong', () => ok(PROMPTS.world.indexOf('"Day 1, 21:00"') < PROMPTS.world.indexOf("FROM THE PLAYER'S TEXT")));
});

group('The Director and the snapshot', () => {
  const director = (over = {}) => ({ ...demoAnswer('director', {}), ...over });
  const story = () => cheatStory('x', () => {});
  test('the plan is made after the first page and reaches only the gamemaster', async () => {
    const g = await game();
    await calm(g.e);
    ok(g.e.story.plan && g.e.story.now?.turn === 1);
    await g.play('do', 'wait');
    const sent = g.net.log.slice(g.net.log.findLastIndex((x) => x.role === 'referee'));
    const has = (role) => sent.find((x) => x.role === role).body.includes(g.e.story.plan.premise.slice(0, 40));
    eq(['referee', 'gm', 'writer', 'checker'].map(has), [false, true, false, false]);
    eq(Object.keys(sent.find((x) => x.role === 'gm').data.plan), ['premise', 'heading', 'chapter', 'events_happened', 'due_next', 'later', 'this_scene', 'elsewhere', 'not_used_yet']);
  });
  test('a plan that decides for the PC is sent back, and that event is left out the second time', () => {
    const a = director();
    a.events = [{ id: 'x', what: 'Ilse Roke agrees to carry the box.', grown_from: '', when: '', where: '', needs: '', final: false }, ...a.events];
    ok(checkDirector(a, false, story()).errors.length);
    eq(checkDirector(a, true, story()).value.events.map((e) => e.id), director().events.map((e) => e.id));
  });
  test('5 to 8 events, and only the last one is final', () => {
    eq(checkDirector(director(), false, story()).errors, []);
    ok(checkDirector(director({ events: director().events.slice(0, 4) }), false, story()).errors.length);
    ok(checkDirector(director({ events: director().events.map((e) => ({ ...e, final: false })) }), false, story()).errors.length);
  });
  test('events that have happened stay happened, and the last one turns the chapter', async () => {
    const g = await game();
    await calm(g.e);
    const ids = g.e.story.plan.events.map((e) => e.id);
    g.net.script.gm = [gmAnswer({ plan_done: [ids[0]] }), gmAnswer({ time: 'Day 1, 21:08', plan_done: ids.slice(1) }), gmAnswer({ time: 'Day 1, 21:09' })];
    await g.play('do', 'wait'); await calm(g.e);
    eq([g.e.story.plan.events[0].done, g.e.story.plan.chapter.n], [true, 1]);
    await g.play('do', 'wait'); await calm(g.e);
    eq(g.net.count('director'), 1, 'never more than one plan in three turns');
    await g.play('do', 'wait'); await calm(g.e);
    eq([g.e.story.plan.chapter.n, g.e.story.plan.past.map((p) => p.title)], [2, ['High water']]);
    await g.play('do', 'wait');
    eq(g.e.story.log.at(-1).chapter.n, 2);
    ok(!g.e.story.log.at(-2).chapter);
  });
  test('a failing Director never stops or slows the story', async () => {
    const g = await game({ script: { director: Array.from({ length: 12 }, () => 'nonsense'), snapshot: [http(500)] } });
    for (let i = 0; i < 4; i += 1) { await g.play('do', 'wait'); ok(!g.e.error); }
    await calm(g.e);
    eq([g.e.story.plan, g.e.story.log.length], [null, 5]);
    ok(g.net.count('director') <= 4, `${g.net.count('director')} calls`);
  });
  test('the snapshot sees only the page, and drops what thinks for the PC', async () => {
    const g = await game();
    await calm(g.e);
    const { body } = g.net.log.find((x) => x.role === 'snapshot');
    for (const x of [...world().facts.map((f) => f.truth), ...world().npcs.flatMap((n) => [n.truth, n.keeps, n.hidden])].filter(Boolean)) ok(!body.includes(x), x);
    const s = checkSnapshot({ standing: [{ who: 'Ilse', doing: 'wonders about the box' }, { who: 'Mara', doing: 'at the stove' }], in_progress: 'You decided to stay.', weather: 'Rain.', at_hand: [], lore: [], place_now: '', things: [], people: [], lines: [], left: [], pc_no_longer_has: [] }, false, g.e.story).value;
    eq([s.standing.length, s.in_progress, s.weather], [1, '', 'Rain.']);
  });
  test('what the last pages have used up is named, so it can rest', async () => {
    const g = await game();
    const line = 'Mara wipes her hands on the corner of her apron. The lamp flame leans sideways.';
    g.net.script.gm = [1, 2, 3].map((i) => gmAnswer({ time: `Day 1, 21:0${5 + i}` }));
    g.net.script.writer = [page(line), page(line)];
    for (let i = 0; i < 3; i += 1) await g.play('do', 'wait');
    const { rest } = g.net.log.findLast((x) => x.role === 'writer').data;
    ok(rest.some((x) => x.includes('wipes her hands')) && rest.some((x) => /lamp flame|flame leans/.test(x)), JSON.stringify(rest));
  });
});

// ---- The buttons, the rewrite, the notes and the settings ----

group('Moving on, and writing a page again', () => {
  test('the story can go on without the PC: no referee, no dice, nothing typed', async () => {
    for (const [kind, until] of [['wait'], ['event'], ['pass', 'evening'], ['pass', 'morning'], ['pass', 'days']]) {
      const g = await game();
      await calm(g.e);
      const n = g.net.log.length;
      ok(g.e.move(kind, until));
      await g.e.commitHeld();
      ok(!g.e.error, `${kind} ${until}: ${g.e.error?.kind}`);
      eq(front(g.net, n).map((x) => x.role), ['gm', 'writer', 'checker'], `${kind} ${until}`);
      ok(g.net.log[n].data.input.pc_does_nothing.startsWith('The PC'));
      ok(!g.e.story.log.at(-1).roll);
    }
  });
  test('time passes to where the player asked, or the answer is sent back', async () => {
    const g = await game({ script: { gm: [gmAnswer({ time: 'Day 1, 21:30' })] } });
    g.e.move('pass', 'morning');
    await g.e.commitHeld();
    eq([g.net.count('gm'), g.e.story.world.time], [2, 'Day 2, 07:00']);
  });
  test('an unknown move is refused, and Undo works', async () => {
    const g = await game({ holdMs: 1000 });
    ok(!g.e.move('fly'));
    ok(g.e.move('wait'));
    eq([g.e.undo().kind, g.e.story.log.length], ['wait', 1]);
  });
  const rolled = async (script = {}) => {
    const g = await game({ roll: () => 9, script: { referee: [punch()], gm: [gmAnswer({ npcs: [{ id: 'mara', at: 'yard', hidden: null, cause: 'none', look: null, wants: null, plan: null, next: { at: '', action: '' }, thinks_of_pc: null, remember: ['Ilse hit Oskar.'], mood: null, wants_now: null, cost: null, move: null }], events: [{ id: 'a', actor: 'mara', type: 'act', text: 'Mara walks out.' }] })], ...script } });
    await g.play('do', 'punch him');
    g.e.tapRoll();
    await until(() => !g.e.busy);
    await calm(g.e);
    return g;
  };
  test('a rewrite keeps the words and the die, and starts from how things were before', async () => {
    const g = await rolled();
    eq(g.e.story.world.npcs[0].at, 'yard');
    const n = g.net.log.length;
    g.net.script.gm = [gmAnswer()];
    ok(g.e.rewrite('Mara would not just leave.'));
    await until(() => !g.e.busy);
    ok(!g.e.error, g.e.error?.kind);
    const [first] = front(g.net, n);
    eq([first.role, first.data.rewrite.note, first.data.rolled.result, first.data.time], ['gm', 'Mara would not just leave.', 'It glances off his arm', 'Day 1, 21:00']);
    const t = g.e.story.log.at(-1);
    eq([g.e.story.log.length, t.input.text, t.roll.n], [2, 'punch him', 9]);
    eq([g.e.story.world.npcs[0].at, g.e.story.world.npcs[0].remember.some((x) => x.includes('Ilse hit Oskar.'))], ['kitchen', false]);
  });
  test('it can be done twice, and on the first page and a cheat too', async () => {
    const g = await game({ script: { cheat: [cheatAnswer(), cheatAnswer(), cheatAnswer()] } });
    await calm(g.e);
    ok(g.e.rewrite('More rain.'));
    await until(() => !g.e.busy);
    eq([g.e.error, g.e.story.log.length, g.net.log.findLast((x) => x.role === 'opening').data.rewrite_note], [null, 1, 'More rain.']);
    await g.play('cheat', 'Have a cart stop outside');
    for (const x of ['one', 'two']) { ok(g.e.rewrite(x), x); await until(() => !g.e.busy); ok(!g.e.error, g.e.error?.kind); }
    eq([g.e.story.log.length, g.e.story.log.at(-1).input.kind], [2, 'cheat']);
  });
  test('if it fails, the old page can be put back, also after a reload', async () => {
    const g = await rolled();
    const old = copy(g.e.story);
    g.net.script.gm = [http(402), http(402)];
    ok(g.e.rewrite('x'));
    await until(() => !g.e.busy);
    eq([g.e.error.kind, g.e.canTakeBack], ['nocredit', true]);
    const r = await g.reload();
    await r.e.run();
    ok(r.e.takeBack());
    for (const k of ['log', 'world', 'attempts', 'known']) eq(r.e.story[k], old[k], k);
    ok(r.e.canRewrite);
  });
});

group("The gamemaster's notes", () => {
  const tapAll = (g) => { for (const b of [...g.root.querySelectorAll('.cover')]) b.click(); };
  test('they open behind a warning, every secret is covered, and looking sends nothing', async () => {
    const g = await appGame();
    await calm(g.app.play.engine);
    const { engine } = g.app.play;
    const n = g.net.log.length;
    const before = JSON.stringify(engine.story);
    g.tap('Menu'); g.tap("Gamemaster's notes");
    const secrets = [world().facts[1].truth, world().npcs[0].lie, engine.story.plan.premise];
    for (const s of secrets) ok(!g.root.querySelector('.panel').textContent.includes(s));
    g.tap('Open the notes');
    for (const s of secrets) ok(!g.root.querySelector('.panel').innerHTML.includes(s), `it is on the page before the tap: ${s}`);
    tapAll(g);
    for (const s of secrets) ok(g.root.querySelector('.panel').textContent.includes(s), s);
    eq([g.net.log.length, JSON.stringify(engine.story)], [n, before], 'looking changed something');
    g.tap('Close');
    await g.send('Do it', 'wait');
    ok(!/peek|uncovered|the player has read/i.test(g.net.log.slice(n).map((x) => x.body).join('')));
    g.done();
  });
  test('the player may change one, and it counts from the next turn', async () => {
    const g = await game();
    ok(g.e.note({ kind: 'person', id: 'oskar', key: 'keeps', text: 'He is learning to read.' }));
    ok(g.e.note({ kind: 'fact', id: 'f1', text: 'The roof is brand new.' }));
    ok(!g.e.note({ kind: 'person', id: 'oskar', key: 'lie', text: 'x' }), 'an honest person was given a lie');
    ok(!g.e.note({ kind: 'person', id: 'oskar', key: 'id', text: 'x' }) && !g.e.note({ kind: 'fact', id: 'f1', text: '  ' }));
    await g.play('do', 'wait');
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    eq([d.characters.find((c) => c.id === 'oskar').keeps, d.facts[0].truth], ['He is learning to read.', 'The roof is brand new.']);
    ok(!g.net.log.filter((x) => ['referee', 'writer', 'checker', 'snapshot', 'keeper'].includes(x.role)).some((x) => x.body.includes('learning to read')));
  });
});

group('What a ready-made world keeps hidden', () => {
  const hidden = { note: 'MARK-NOTE on 3 May.', people: [{ name: 'Ada Pell', look: 'Tall.', nature: 'Dry.', wants: 'Quiet.', hidden: 'MARK-HIDDEN', ties: '', voice: '', where: 'The mill' }], places: [{ name: 'The mill', look: 'Old.', near: 'The river' }], plots: ['MARK-PLOT'] };
  test('it goes only to the World and Director calls, and an edit counts from the next one', async () => {
    const g = await game({ behind: copy(hidden) });
    ok(!g.e.note({ kind: 'behind', key: 'plot', id: 7, text: 'x' }) && !g.e.note({ kind: 'behind', key: 'people', id: 0, text: 'x' }));
    await calm(g.e);
    ok(g.e.note({ kind: 'behind', key: 'plot', id: 0, text: 'MARK-NEW' }));
    for (let i = 0; i < 7; i += 1) { await g.play('do', 'wait'); await calm(g.e); }
    for (const x of g.net.log) eq(x.body.includes('MARK-'), ['world', 'town', 'director'].includes(x.role), x.role);
    ok(g.net.log.findLast((x) => x.role === 'director').body.includes('MARK-NEW'));
  });
  test('the notes show it covered, and the journal never', async () => {
    const g = await appGame();
    await calm(g.app.play.engine);
    g.app.play.engine.story.behind = copy(hidden);
    g.tap('Journal');
    ok(!g.root.querySelector('.panel').innerHTML.includes('MARK-'));
    g.tap('Close'); g.tap('Menu'); g.tap("Gamemaster's notes"); g.tap('Open the notes');
    ok(!g.root.querySelector('.panel').innerHTML.includes('MARK-'));
    for (const b of [...g.root.querySelectorAll('.cover')]) b.click();
    for (const m of ['MARK-NOTE', 'MARK-HIDDEN', 'MARK-PLOT']) ok(g.root.querySelector('.panel').textContent.includes(m), m);
    g.done();
  });
});

group('Settings and look', () => {
  test('a helper model does only the small jobs', async () => {
    const g = await game();
    g.e.setModel({ ...DEMO_MODEL, id: 'fake/helper' }, { helper: true });
    const n = g.net.log.length;
    await g.play('do', 'wait');
    await calm(g.e);
    const by = Object.fromEntries(g.net.log.slice(n).map((x) => [x.role, x.raw.model]));
    eq([by.referee, by.checker, by.gm, by.writer], ['fake/helper', 'fake/helper', 'fake/model', 'fake/model']);
  });
  test('text and controls keep a contrast of at least 4.5 to 1 in both looks', () => {
    const page_ = document.documentElement;
    const old = page_.dataset.look;
    const light = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const pairs = [['ink', 'bg'], ['ink', 'panel'], ['ink', 'raised'], ['muted', 'bg'], ['muted', 'panel'], ['gold', 'bg'], ['gold', 'panel'], ['on-gold', 'gold'], ['body', 'bg'], ['cheat', 'bg'], ['cheat', 'cheat-bg'], ['ink', 'cheat-bg'], ['on-cheat', 'cheat']];
    const sheet = [...document.styleSheets].some((x) => /app\.css/.test(x.href || ''));
    ok(sheet, 'the game stylesheet is not on this page');
    for (const look of ['night', 'day']) {
      page_.dataset.look = look;
      const css = getComputedStyle(page_);
      for (const [a, b] of pairs) {
        const [x, y] = [a, b].map((v) => light(css.getPropertyValue(`--${v}`).trim())).sort((p, q) => q - p);
        const ratio = (x + 0.05) / (y + 0.05);
        ok(ratio >= 4.5, `${look}: ${a} on ${b} is ${ratio.toFixed(2)}`);
      }
    }
    page_.dataset.look = old || 'night';
  });
  test('the controls sit behind More and close again', async () => {
    const g = await appGame();
    ok(!g.find('Continue'));
    g.tap('More');
    for (const l of ['Continue', 'Something happens', 'Until evening', 'Until morning', 'A few days', 'Rewrite this page', 'Cheat mode']) ok(g.find(l), l);
    g.tap('Continue');
    await new Promise((r) => { setTimeout(r, 5); });
    await g.settled();
    ok(!g.find('Continue') && g.root.querySelector('.moved').textContent === 'The story goes on');
    g.tap('More'); g.tap('Rewrite this page');
    g.root.querySelector('.rewrite textarea').value = 'Too short.';
    g.tap('Write it again');
    await g.settled();
    eq([g.app.play.engine.error, g.root.querySelectorAll('.moved').length], [null, 1]);
    g.done();
  });
});

// ---- What the 27-turn playtest found ----

/** A story whose model wasn't written in advance, so every check that sends an answer back is on. */
const strict = (change = () => {}, { setup = {} } = {}) => {
  const s = newStory({ id: 's', setup: { ...DEMO_SETUP, ...setup }, model: { ...DEMO_MODEL, id: 'fake/model', brief: false }, now: 1 });
  applyWorld(s, world());
  s.log.push({ id: 0, input: null, roll: null, time: 'Day 1, 21:00', place: 'The Ferry Rest, kitchen', blocks: [{ kind: 'narrator', text: 'The lamp smokes. Mara Fenn is at the stove. Oskar Lind is on the bench.' }] });
  s.known.people = { mara: { name: 'Mara Fenn', look: '', last: 0 }, oskar: { name: 'Oskar Lind', look: '', last: 0 } };
  s.known.you = { at: 'kitchen', items: [], place: 'The kitchen' };
  s.turn = { id: 1, stage: 'gm', input: { kind: 'do', text: 'wait' } };
  change(s);
  return s;
};
const snap = (over = {}) => ({ standing: [], left: [], pc_no_longer_has: [], in_progress: '', weather: 'Rain.', at_hand: [], lore: [], place_now: '', things: [], people: [], lines: [], ...over });
const entry = (id, over = {}) => ({ id, at: null, mood: null, wants_now: null, hidden: null, cost: null, move: null, cause: 'none', look: null, wants: null, plan: null, next: { at: '', action: '' }, thinks_of_pc: null, remember: [], ...over });
const line = (actor, text, over = {}) => ({ id: `x${text.length}`, actor, type: 'speech', text, knows_from: null, ...over });

group('How things stand now', () => {
  test('what has changed in a place, and where things are, reach the gamemaster and the Writer beside the old look', async () => {
    const g = await game({ script: { snapshot: [snap({ place_now: 'The big pot is scraped down to dull metal.', things: [{ name: 'the bone whistle', state: 'on a new string', where: 'Mara wears it round her neck' }] })] } });
    await calm(g.e);
    await g.play('do', 'wait');
    const gm = g.net.log.findLast((x) => x.role === 'gm').data;
    const writer = g.net.log.findLast((x) => x.role === 'writer').data;
    eq(gm.places.find((p) => p.id === 'kitchen').now, 'The big pot is scraped down to dull metal.');
    eq([gm.things_now, writer.things_now], [[{ name: 'the bone whistle', state: 'on a new string', where: 'Mara wears it round her neck' }], [{ name: 'the bone whistle', state: 'on a new string', where: 'Mara wears it round her neck' }]]);
    eq([writer.place.now, writer.place.look, !!writer.place.described_already], ['The big pot is scraped down to dull metal.', undefined, true], 'the first look is given as if it were new');
    ok(writer.pc_now.looks && writer.pc_now.body === DEMO_SETUP.body, "the Writer doesn't know the PC's body");
  });
  test('a thing that moves is changed, not listed twice, and what was known stays when a snapshot says nothing of it', async () => {
    const g = await game({ script: { snapshot: [snap({ place_now: 'The window is broken.', things: [{ name: 'The bone whistle', state: '', where: 'Mara has it' }, { name: 'ladle', state: 'bent', where: 'on the floor' }] }), snap({ things: [{ name: 'bone whistle', state: '', where: 'Oskar wears it' }] }), snap()] } });
    await calm(g.e);
    for (let i = 0; i < 2; i += 1) { await g.play('do', 'wait'); await calm(g.e); }
    eq(g.e.story.now.things.map((t) => [t.name, t.where]), [['ladle', 'on the floor'], ['bone whistle', 'Oskar wears it']]);
    eq(g.e.story.now.places.kitchen, 'The window is broken.');
  });
  test('after a snapshot fails, the next one reads every page it missed', async () => {
    const g = await game({ script: { snapshot: [undefined, http(500), (d) => snap({ lines: d.lines_for.map((n) => ({ n, line: 'Mara cleared the table.' })) })] } });
    await calm(g.e);
    for (let i = 0; i < 5; i += 1) { await g.play('do', 'wait'); await calm(g.e); }
    const read = g.net.log.findLast((x) => x.role === 'snapshot' && x.data.pages.length > 2)?.data;
    ok(read, 'the missed pages were never read');
    eq(read.pages.map((p) => p.n), [2, 3, 4, 5].slice(0, read.pages.length));
    ok(g.e.story.log.slice(1, 5).every((t) => t.gist), 'a page is still without a line');
  });
  test('writing a page again takes back what the old page changed', async () => {
    const g = await game();
    await calm(g.e);
    g.net.script.snapshot = [snap({ place_now: 'The table is burned.', things: [{ name: 'purse', state: 'empty', where: 'on the floor' }] })];
    await g.play('do', 'wait'); await calm(g.e);
    eq(g.e.story.now.things.length, 1);
    ok(g.e.rewrite('No fire.'));
    await until(() => !g.e.busy); await calm(g.e);
    eq([g.e.story.now.things.length, g.e.story.now.places.kitchen], [0, undefined]);
  });
  test('the gamemaster is told how long the story has gone on, and every memory has its time', () => {
    const s = strict((x) => { x.world.time = 'Day 3, 11:00'; });
    eq(requestData.gm(forModels(s)).today, 'Day 3. The story began on Day 1, 21:00, 1 day and 14 hours ago.');
    applyGm(s, checkGm(gmAnswer({ time: 'Day 3, 11:05', npcs: [entry('mara', { remember: ['Ilse paid for the soup.'] })] }), false, s).value);
    eq(s.world.npcs[0].remember, ['Day 3, 11:05: Ilse paid for the soup.']);
  });
  test('nobody turns up or goes without the page showing it', () => {
    const s = strict();
    const comes = gmAnswer({ npcs: [entry('signe', { at: 'kitchen' })] });
    ok(checkGm(comes, false, s).errors.some((e) => e.includes('signe')));
    const kept = checkGm(copy(comes), true, s);
    eq([kept.errors, kept.value.npcs[0].at], [[], 'attic'], 'the second time they stay where they were');
    const seen = copy(comes);
    seen.events.push({ id: 'c', actor: 'world', type: 'sense', text: 'The woman in two shawls comes down the stair.' });
    eq(checkGm(seen, false, s).errors, []);
    ok(checkGm(gmAnswer({ npcs: [entry('oskar', { at: 'yard' })] }), false, s).errors.some((e) => e.includes('oskar has left')));
    const along = gmAnswer({ place: 'yard', npcs: [entry('oskar', { at: 'yard' })], events: [{ id: 'a', actor: 'world', type: 'sense', text: 'The yard is mud and rain.' }] });
    ok(checkGm(along, false, s).errors.some((e) => e.includes('coming along')));
  });
});

group('Who knows what', () => {
  const PAST = 'She served under Tarvald at the bridge, and Sergeant Obrecht signed the discharge that nobody was to see.';
  const s = () => strict(() => {}, { setup: { past: PAST } });
  const says = (text, over) => gmAnswer({ events: [line('mara', text, over)] });
  test("what only the PC's past holds can't be said by someone who was never told", () => {
    ok(checkGm(says('Obrecht wrote you that, did he.'), false, s()).errors.some((e) => e.includes('obrecht')));
    ok(checkGm(says('A discharge, and Tarvald on it.'), false, s()).errors.length);
    eq(checkGm(says('Sit down, the pair of you.'), false, s()).errors, []);
    eq(checkGm(says('Obrecht wrote you that, did he.'), true, s()).errors, [], 'the second time the story goes on');
  });
  test('once the PC has said it, or the person is in that past, it is fine', () => {
    const told = s();
    told.log.push({ id: 1, input: { kind: 'say', text: 'Obrecht let me go.' }, roll: null, blocks: [{ kind: 'narrator', text: 'Rain.' }] });
    eq(checkGm(says('Obrecht, then.'), false, told).errors, []);
    eq(checkGm(says('Obrecht wrote you that, did he.'), false, strict(() => {}, { setup: { past: `${PAST} Mara Fenn was there.` } })).errors, []);
  });
  test('a reason from off stage has to be shown, is kept with the person, and goes no further than the gamemaster', async () => {
    const why = 'The ferryman told her about the bridge at noon.';
    ok(checkGm(says('I know about Tarvald.', { knows_from: why }), false, s()).errors.some((e) => e.includes('off stage')));
    const good = says('The ferryman told me about Tarvald.', { knows_from: why });
    const story = s();
    const { errors, value } = checkGm(good, false, story);
    eq(errors, []);
    applyGm(story, value);
    ok(story.world.npcs[0].knows.includes(why));
    ok(!JSON.stringify(requestData.writer(forModels(story))).includes(why), 'the Writer was given it');
  });
  test('the gamemaster is told that nobody has read the backstory', () => {
    ok(requestData.gm(forModels(s())).character.who_knows_the_backstory.startsWith('Nobody'));
    ok(PROMPTS.gm.includes('knows_from') && PROMPTS.world.includes('Nobody in the story has read it'));
  });
});

group('Writing habits', () => {
  test('sentences turned round for effect are found, ordinary ones are not', () => {
    for (const t of ['Down goes the purse.', 'Off come the glasses on their bootlace.', 'Bang goes the street door.', 'Over you goes the carpet.', 'The lid lifts; there it stays.', 'He shrugs, and there it waits.', 'In comes the rain, sideways.', 'Up it goes onto the barrow.', 'Off the shelf comes a round loaf.']) ok(turnedRound([t]).length === 1, t);
    for (const t of ['The purse drops into the drawer.', 'In the yard a cart stands with one wheel off.', 'Out in the rain somebody laughs.', 'Down by the river there is a boat.', 'There is a lamp on the table.', 'Mara comes back with the bread.', 'On the table there are two bowls.', 'Back in the kitchen the pot boils over.', 'There are three of them.', 'Up here the wind is louder.']) eq(turnedRound([t]), [], t);
  });
  test('a page that leans on them is sent back once, then taken as it is', () => {
    const s = strict((x) => { x.turn = { id: 1, input: { kind: 'do', text: 'wait' }, events: [{ id: 'b', actor: 'mara', type: 'speech', text: 'Mind that.' }] }; });
    const long = 'Mara wipes the board and stacks the bowls one by one. '.repeat(16);
    const a = page(`${long} Down goes the purse.`, 'Off come the glasses.');
    ok(checkWriter(a, false, s).errors.some((e) => e.includes('Down goes the purse')));
    eq(checkWriter(a, true, s).errors, []);
    eq(checkWriter(page(`${long} Down goes the purse.`), false, s).errors, [], 'one alone is fine');
    s.log.push({ id: 1, input: null, blocks: [{ kind: 'narrator', text: 'Off come the glasses.' }] });
    ok(checkWriter(page(`${long} Down goes the purse.`), false, s).errors.length, 'one on every page is a habit');
  });
  test('the thing a person keeps doing is named, with how often', () => {
    const s = strict((x) => { for (const t of ['Mara polishes her spectacles on her sleeve.', 'Mara Fenn sets the pot down. She breathes on her spectacles.', 'Oskar yawns. Mara folds her spectacles.', 'Mara looks through her spectacles at the bill.']) x.log.push({ id: x.log.length, input: null, blocks: [{ kind: 'narrator', text: t }] }); });
    const rest = rested(forModels(s));
    ok(rest.includes('Mara Fenn: spectacles (4 pages)'), JSON.stringify(rest));
    ok(!rest.some((x) => /^\p{L}+$/u.test(x)), 'single words say nothing');
  });
  test('the calls that write are told to keep to the ordinary order', () => {
    for (const k of ['opening', 'writer']) ok(PROMPTS[k].includes('ordinary order'), k);
    for (const [k, p] of Object.entries(PROMPTS)) eq(turnedRound([p.replace(/"/g, '\n')]), [], `${k} has one itself`);
  });
});

group('A journal that keeps up', () => {
  const panel = (g) => g.root.querySelector('.panel');
  test('each recent turn has a line of its own, things say where they are, and old notes go', async () => {
    const g = await appGame({ script: { snapshot: [snap({ people: [{ who: 'Mara Fenn', now: ["Has your daughter's whistle."], no_longer_true: [] }], lines: [{ n: 1, line: 'Mara Fenn took the whistle for a bed.' }] })] } });
    const { engine } = g.app.play;
    await calm(engine);
    g.net.script.snapshot = [snap({ things: [{ name: 'your discharge', state: 'signed and dry', where: 'under the bread crock on the table' }], people: [{ who: 'Mara Fenn', now: ['Gave the whistle back.'], no_longer_true: ["Has your daughter's whistle."] }], lines: [{ n: 2, line: 'You got the whistle back, and the discharge went under the bread crock.' }] })];
    await g.send('Do it', 'wait'); await calm(engine);
    g.tap('Journal');
    ok(panel(g).textContent.includes('your discharge') && panel(g).textContent.includes('under the bread crock'), 'the paper is not listed');
    g.tap('People');
    ok(panel(g).textContent.includes('Gave the whistle back.') && !panel(g).textContent.includes("Has your daughter's whistle."), 'the old note is still there');
    g.tap('Story');
    ok(panel(g).textContent.includes('Mara Fenn took the whistle for a bed.') && panel(g).textContent.includes('You got the whistle back, and'));
    g.done();
  });
  test("a note of the Keeper's that no longer holds is left out everywhere, and the Keeper is told how things are today", () => {
    const s = strict((x) => { x.notes.people.mara = ["Has your daughter's whistle.", 'Is fifty.']; x.turn = null; });
    applySnapshot(s, checkSnapshot(snap({ people: [{ who: 'Mara Fenn', now: [], no_longer_true: ["Has your daughter's whistle."] }], things: [{ name: 'whistle', state: '', where: 'Oskar wears it' }] }), false, s).value, 1);
    eq(notesOn(s, 'mara'), ['Is fifty.']);
    const d = requestData.keeper(forModels(s), { job: { role: 'keeper', from: 0, to: 1 } });
    eq([d.things_today, d.people.find((p) => p.name === 'Mara Fenn').known], [['whistle: Oskar wears it'], ['Is fifty.']]);
  });
  test('a line that thinks for the PC, quotes what nobody said or is about another page is left out', () => {
    const s = strict((x) => { x.turn = null; });
    const v = checkSnapshot(snap({ lines: [{ n: 1, line: 'You decided to trust her.' }] }), false, s).value;
    const q = checkSnapshot(snap({ lines: [{ n: 1, line: 'Mara said “I love you” and left.' }] }), false, s).value;
    const o = checkSnapshot(snap({ lines: [{ n: 9, line: 'Mara went to bed.' }] }), false, s).value;
    eq([v.lines, q.lines, o.lines], [[], [], []]);
  });
});

group('The dice screen', () => {
  test('the heading is the risky part, letter for letter, and never made up', () => {
    const typedText = "I nod at her, pick up my bag and then I grab the knife off Oskar's belt, quick as I can";
    eq(exactPart("grab the knife off Oskar’s belt", typedText), "grab the knife off Oskar's belt");
    eq([exactPart('steal the dagger', typedText), exactPart(null, typedText), exactPart('  ', typedText)], ['', '', '']);
  });
  test('it is shown whole; without one, all the words are there', async () => {
    for (const [risky, title] of [['grab the knife off the table', 'grab the knife off the table'], ['stab him', 'I nod at her and then grab the knife off the table']]) {
      const g = await appGame({ script: { referee: [{ ...punch(), risky_words: risky }] } });
      g.type('I nod at her and then grab the knife off the table');
      g.tap('Do it');
      await until(() => g.find('Roll'));
      eq(g.root.querySelector('.sheet h2').textContent, title);
      g.done();
    }
  });
  test('the PC is "you" in the reasons, and everybody else has a name', () => {
    const s = strict((x) => { x.turn.input = { kind: 'do', text: 'punch him' }; });
    const why = (list, last = false) => checkReferee({ ...punch(), why: list }, last, s);
    eq(why(['You are half his weight', 'He is sitting down', 'Oskar has his boot off', 'The big man on the bench is awake']).value.why, ['Oskar has his boot off', 'The big man on the bench is awake']);
    eq([why(['He is sitting down']).errors, why(['He is sitting down']).value.why], [[], []], 'the numbers hold without it, so it is not asked for again');
  });
});

group('Labels that give nothing away', () => {
  const fresh = () => newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 });
  const titled = (title) => checkWorld(world((w) => { w.title = title; w.facts[2] = { id: 'f3', truth: 'The barley sacks are filled up with sand.', known_by: ['mara'], signs: ['a sieve under the stair', 'grit on the scales'] }; }), false, fresh()).value.title;
  test('a title may not lean on a secret or on a sign of one, however short the word', () => {
    for (const t of ["Sand at Harvest's End", 'Grit', 'The Sieve']) eq(titled(t), 'The Ferry Rest, kitchen', t);
    eq(titled('High Water'), 'High Water');
  });
  test('nor may the title of a chapter', () => {
    const s = strict((x) => { x.world.facts[2] = { id: 'f3', truth: 'The barley sacks are filled up with sand.', known_by: [], signs: ['grit on the scales', 'a sieve'] }; });
    const shown = (title) => { const x = copy(s); applyDirector(x, { ...demoAnswer('director', {}), chapter: { title, question: 'Who pays?' } }, 1); return x.plan.chapter.shown; };
    eq([shown('Sand'), shown('Grit and rain'), shown('The bad road')], ['', '', 'The bad road']);
  });
  test('what a stranger is called may not name what they hide', () => {
    const w = world((x) => { x.npcs[1].called = 'the runaway on the bench'; x.npcs[1].keeps = 'He is a runaway from the salt works.'; });
    ok(checkWorld(w, false, fresh()).errors.some((e) => e.includes('called gives away')));
  });
});

group('The world goes on without the PC', () => {
  const moving = (kind = 'wait') => strict((x) => { x.turn.input = { kind, text: 'The story goes on' }; });
  test('Continue has to change something and may not end on a question to the PC', () => {
    const ask = gmAnswer({ events: [line('mara', 'Bowls are in the sink.'), line('oskar', "Well? Are you going to say something, or aren't you?")] });
    eq(checkGm(ask, false, moving()).value.events.map((e) => e.text), ['Bowls are in the sink.'], 'the question is left out, without a second call');
    ok(checkGm(gmAnswer({ something_changed: false }), false, moving('event')).errors.length);
    eq(checkGm(gmAnswer(), false, moving()).errors, []);
    eq(checkGm(ask, false, strict()).errors, [], 'on an ordinary turn a question is fine');
  });
});

group('Nobody answers what was never asked', () => {
  const fresh = () => newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 });
  const opened = (...events) => checkWorld(world((w) => { w.opening = events; }), false, fresh()).errors;
  test("the opening can't begin with an answer to the PC", () => {
    ok(opened(line('mara', 'Yes, I had a girl like that here once.')).some((e) => e.includes("hasn't said anything yet")));
    eq(opened(line('oskar', 'Is there more soup?'), line('mara', 'No, and mind that pot.')), [], 'answering each other is fine');
    eq(opened(line('mara', 'No dogs in here.')), []);
    ok(opened(line('mara', "Tall girl, big one. Yes, I had a girl like that washing my pots. That's the lot, love.")).some((e) => e.includes("hasn't said anything yet")), 'the answer may come a sentence later');
    eq(opened(line('mara', 'Is it always this wet? Yes, it is always this wet.')), [], 'answering herself is fine');
  });
  test('the Checker can report a spoken answer to nothing, and the line goes', async () => {
    ok(SCHEMAS.checker.properties.bad.items.properties.why.enum.includes('pc_answered'));
    const g = await game({ script: { gm: [gmAnswer()], checker: [] } });
    g.net.script.checker = [(d) => ({ bad: [{ n: d.sentences.find((x) => x.text === 'Mind that.').n, why: 'pc_answered' }] })];
    await g.play('do', 'wait');
    ok(!g.e.error && !g.e.story.log.at(-1).blocks.some((b) => b.text === 'Mind that.'));
  });
  test('it is told what the PC said earlier, so an answer to that is let through', async () => {
    const g = await game();
    await g.play('say', 'Have you seen my brother?');
    await g.play('do', 'wait');
    eq(g.net.log.findLast((x) => x.role === 'checker').data.said_and_done_before, [{ player_says: 'Have you seen my brother?' }]);
  });
});

group('Beginning sooner', () => {
  test('the player waits for three calls, and the rest of the world comes while they read', async () => {
    const g = await game();
    eq(front(g.net).map((x) => x.role), ['world', 'opening', 'checker']);
    ok(!('main_plot' in SCHEMAS.world.properties));
    const w = g.e.story.world;
    eq([w.unfinished, w.threads.map((t) => t.main), w.npcs.map((n) => n.id)], [undefined, [true, false, false], ['mara', 'oskar', 'signe', 'harl']]);
    const d = g.net.log.find((x) => x.role === 'town').data;
    ok(d.made.trouble && d.made.characters.length === 2 && d.pages.length === 1);
  });
  test('a turn can be played before it is there, and nobody is added twice', async () => {
    let answer;
    const net = { town: [() => new Promise((r) => { answer = r; })] };
    const g = await game({ open: false, script: net });
    await g.e.run();
    ok(g.e.story.world.unfinished && !g.e.story.world.threads.length);
    const p = { ...town().npcs[0], at: 'yard' };
    g.net.script.gm = [gmAnswer({ people_new: [p], npcs: [] })];
    await g.play('do', 'wait');
    ok(!g.e.error, g.e.error?.kind);
    ok(g.net.log.findLast((x) => x.role === 'gm').data.trouble, 'the gamemaster has nothing to go by');
    answer(town());
    await calm(g.e);
    eq([g.e.story.world.unfinished, g.e.story.world.npcs.filter((n) => n.id === 'signe').length, g.e.story.world.threads.length], [undefined, 1, 3]);
    ok(!g.e.story.redo.world.unfinished, 'writing the page again would lose the plots');
  });
  test('if it fails, the story goes on and it is asked for again later', async () => {
    const g = await game({ script: { town: ['nonsense', 'nonsense'] } });
    for (let i = 0; i < 4; i += 1) { await g.play('do', 'wait'); ok(!g.e.error); await calm(g.e); }
    eq([g.net.count('town'), g.e.story.world.threads.length], [3, 3]);
  });
  test('nobody it adds stands where the PC is', () => {
    const s = strict();
    const t = town((x) => { x.npcs[0].id = 'new'; x.npcs[0].name = 'Asta Ro'; x.npcs[0].called = 'the tall woman'; x.npcs[0].at = 'kitchen'; });
    ok(checkTown(t, false, s).errors.length);
    eq(checkTown(copy(t), true, s).value.npcs[0].at, 'away');
  });
  test('an event with nobody named in it is the world, not a reason to make everything again', () => {
    const w = world((x) => { x.opening[0].actor = ''; });
    const { errors, value } = checkWorld(w, false, newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 }));
    eq([errors, value.opening.find((e) => e.id === 'open.1').actor], [[], 'world']);
  });
  test('while the first page is made, it says what is being done', async () => {
    let go;
    const g = await appGame({ start: false, script: { opening: [() => new Promise((r) => { go = r; })] } });
    g.tap('Next'); g.tap('Next'); g.tap('Begin');
    await until(() => go);
    await until(() => g.root.querySelector('.steps li.now')?.textContent.startsWith('Writing the first page'), 'the step to change');
    eq([...g.root.querySelectorAll('.steps li')].map((x) => x.className), ['done', 'now', '']);
    go(demoAnswer('opening', g.net.log.findLast((x) => x.role === 'opening').data));
    await g.settled();
    ok(!g.root.querySelector('.steps'));
    g.done();
  });
});

group('Setup order and notes', () => {
  test('the past is asked for before the start, and can be skipped', async () => {
    const g = await appGame({ start: false });
    g.tap('Next');
    ok(g.root.querySelector('h1').textContent.includes('past') && g.root.textContent.includes('leave both empty'));
    for (const a of g.root.querySelectorAll('textarea')) { a.value = ''; a.dispatchEvent(new Event('input')); }
    g.tap('Next');
    eq(g.root.querySelector('h1').textContent, 'Where does it start?');
    ok(g.find('Begin') && g.find('Style and length'));
    g.done();
  });
  test("the gamemaster's notes are in groups, what is planned first, and strangers have no name on the outside", async () => {
    const g = await appGame();
    await calm(g.app.play.engine);
    g.tap('Menu'); g.tap("Gamemaster's notes"); g.tap('Open the notes');
    const groups = [...g.root.querySelectorAll('.panel .group:not(.inner)')];
    eq(groups.map((x) => x.querySelector('summary > span').textContent), ['What is planned', 'What happens if nobody stops it', 'People', 'Places', 'The past, and what is really true']);
    eq(groups.map((x) => x.open), [true, false, false, false, false]);
    const labels = [...g.root.querySelectorAll('.panel .cover .label')].map((x) => x.textContent);
    eq(labels[0], 'What this scene is for');
    ok(labels.some((x) => x.startsWith('Something only Mara Fenn knows')));
    ok([...g.root.querySelectorAll('.panel summary')].some((x) => x.textContent.startsWith("Someone you haven't met")) && !g.root.querySelector('.panel').textContent.includes('Harl'));
    g.done();
  });
});

group('Answers that no longer have to be paid for twice', () => {
  test('hours later, the old weather is not given as if it were now', async () => {
    const g = await game({ script: { snapshot: [snap({ weather: 'Just past midday, drizzle.' }), snap({ weather: 'Just past midday, drizzle.' })], gm: [gmAnswer({ time: 'Day 1, 21:20' }), gmAnswer({ time: 'Day 2, 03:00' })] } });
    await calm(g.e);
    const writer = () => g.net.log.findLast((x) => x.role === 'writer').data;
    await g.play('do', 'wait'); await calm(g.e);
    eq([writer().weather_before, writer().hours_since_the_last_page], ['Just past midday, drizzle.', undefined]);
    await g.play('do', 'wait');
    eq([writer().weather_before, writer().hours_since_the_last_page], [undefined, 6]);
  });
  test('whoever the page shows leaving is no longer in the room', async () => {
    const g = await game({ script: { snapshot: [snap({ left: [{ who: 'Oskar Lind', where: '' }, { who: 'Nobody Real', where: '' }] })] } });
    await calm(g.e);
    eq(g.e.story.world.npcs.filter((n) => n.at === 'kitchen').map((n) => n.id), ['mara']);
    const s = strict((x) => { x.turn = null; });
    eq(checkSnapshot(snap({ left: [{ who: 'Oskar Lind', where: '' }], standing: [{ who: 'Oskar Lind', doing: 'on the bench' }] }), false, s).value.left, [], 'unless the same answer has them on the bench');
  });
  test('a label a little over the limit is fine, and a voice in the crowd is only noise', () => {
    const bands = copy(BANDS); bands[0].label = 'The soldier sees the purse drop from your hand and takes you for the thief';
    eq(bandProblems(bands), []);
    ok(!reportedSpeech('At the arch a man says something about weight, and after that there is a third pair of boots.'));
    ok(reportedSpeech('A man at the door says his name is Brunn.') && reportedSpeech('He says something: that the box is gone.'));
  });
  test('a voice from the next room is heard when the answer puts its owner there, and not from further off', () => {
    const calls = (at) => gmAnswer({ npcs: [entry('signe', { at })], events: [line('signe', 'Is there any soup left?')] });
    eq(checkGm(calls('attic'), false, strict()).errors, []);
    eq(checkGm(calls(null), false, strict()).errors, [], 'she was there already');
    eq(checkGm({ ...calls(null), events: [{ id: 'a', actor: 'signe', type: 'act', text: 'Above the hatch the woman in two shawls drags a trunk across the boards.', knows_from: null }] }, false, strict()).errors, []);
    ok(checkGm(calls('away'), false, strict()).errors.length);
  });
  test('getting out of a rug may take a kick at the rug, and nothing else', () => {
    const ctx = (deed) => ({ pcName: 'Ilse Roke', npcNames: ['Mara Fenn'], deed });
    const s = 'You kick the last fold of carpet off your shins and get up, one hand on the chopping block, knees cracking.';
    eq(bluntProblem(s, ctx('get up out of the rug, turn out my pocket on her plate')), null);
    ok(bluntProblem(s, ctx('look at Mara')) && bluntProblem(s, ctx('turn out my pocket')));
    ok(bluntProblem('You kick Mara and get up.', ctx('get up out of the rug')) && bluntProblem('You throw the plate at her.', ctx('get up out of the rug')));
  });
  test('the page is long enough for the lines it has to hold', () => {
    const talk = 'word '.repeat(300).trim();
    const s = strict((x) => { x.turn = { id: 1, input: { kind: 'say', text: 'Hello.' }, events: [{ id: 'a', actor: 'mara', type: 'speech', text: talk }] }; });
    eq(requestData.writer(forModels(s)).words, '350 to 450');
  });
  test('what never changes comes first in every gamemaster call, letter for letter', async () => {
    const g = await game({ script: { gm: [1, 2, 3, 4].map((i) => gmAnswer({ time: `Day 1, 21:1${i}` })) } });
    for (let i = 0; i < 4; i += 1) { await g.play('do', `wait ${i}`); await calm(g.e); }
    const calls = g.net.log.filter((x) => x.role === 'gm').map((x) => x.raw.messages);
    eq(new Set(calls.map((m) => m[0].content)).size, 1);
    const same = (a, b) => { let i = 0; while (a[i] === b[i]) i += 1; return i; };
    const [a, b] = calls.slice(-2).map((m) => m[1].content);
    ok(same(a, b) >= a.indexOf('"time":') - 40 && a.indexOf('"time":') > a.length * 0.2, `only ${same(a, b)} of ${a.length} letters are the same`);
    ok(!/trace_(?:low|high)/.test(b), 'the traces are sent for nothing');
  });
});

group('A plan that keeps up', () => {
  const plan = (s, over = {}) => { applyDirector(s, { ...demoAnswer('director', {}), ...over }, s.log.length); return s; };
  const pages = (s, n) => { for (let i = 0; i < n; i += 1) s.log.push({ id: s.log.length, input: { kind: 'do', text: `step ${s.log.length}` }, roll: null, time: s.world.time, place: 'The Ferry Rest, kitchen', blocks: [{ kind: 'narrator', text: `Page ${s.log.length}.` }] }); };
  const fresh = () => plan(strict((x) => { x.turn = null; }));
  const event = (id, over = {}) => ({ id, what: `The bell of ${id} rings over the yard.`, grown_from: '', when: '', where: '', needs: '', final: false, ...over });
  test('something big brings a new plan after three pages, never sooner, and without it the plan lasts five', () => {
    const s = fresh();
    const due = [];
    for (let i = 0; i < 5; i += 1) { pages(s, 1); due.push(planDue(s)); }
    eq(due, [false, false, false, false, true]);
    const b = fresh();
    markPlan(b, { news: ['Mara forgave her brother.'] });
    const soon = [];
    for (let i = 0; i < 3; i += 1) { pages(b, 1); soon.push(planDue(b)); }
    eq(soon, [false, false, true]);
    ok(requestData.director(forModels(b)).plan.has_happened_since.includes('Mara forgave her brother.'));
    plan(b);
    ok(!planDue(b) && !b.plan.news.length, 'the new plan has taken it in');
  });
  test('a secret out, a goal reached, a new place and a turning point all count', () => {
    const news = (over) => { const s = plan(strict()); const g = checkGm(gmAnswer(over), true, s); ok(g.value, JSON.stringify(g.errors)); applyGm(s, g.value); return s.plan.news.map((n) => n.text).join('|'); };
    eq(news({}), '');
    ok(news({ facts_shown: [world().facts[0].id] }).includes('A secret is out'));
    ok(news({ turning_point: 'Oskar has left Mara for good.' }).includes('for good'));
    ok(news({ place: 'yard' }).includes('for the first time'));
    const s = plan(strict()); const thread = s.world.threads[0];
    applyGm(s, checkGm(gmAnswer({ plots_closed: [{ id: thread.id, how: 'Mara sold the box.' }] }), true, s).value);
    ok(s.plan.news.some((n) => n.text === 'Settled: Mara sold the box.'));
  });
  test('an event whose time has passed unused brings a new plan, once', () => {
    const s = fresh();
    pages(s, 3);
    s.world.time = 'Day 1, 23:30'; // the cart was due at 21:48
    s.log.at(-1).time = s.world.time;
    ok(planDue(s));
    plan(s); pages(s, 3);
    ok(!planDue(s), 'the same date again is not a reason');
  });
  test('an event that can no longer happen is gone for the gamemaster and cannot come back', () => {
    const s = fresh();
    const [first, second] = s.plan.events;
    markPlan(s, { dropped: [first.id] });
    const p = requestData.gm(forModels(strict((x) => { x.plan = s.plan; }))).plan;
    ok(!JSON.stringify([p.due_next, p.later, p.events_happened]).includes(first.what));
    eq(p.due_next[0].id, second.id);
    eq(requestData.director(forModels(s)).plan.no_longer_possible, [first.what]);
    plan(s);
    ok(!eventsToCome(s.plan).some((e) => e.what === first.what));
    eq(s.plan.chapter.n, 1);
    markPlan(s, { dropped: s.plan.events.map((e) => e.id) });
    plan(s, { chapter: { title: 'Other', question: 'x' } });
    eq(s.plan.chapter.n, 1, 'dropping events does not end a chapter');
  });
  test('news that comes while the plan is being written is kept for the next one', () => {
    const s = fresh();
    const at = s.log.length;
    markPlan(s, { news: ['The mill burned.'] });
    pages(s, 1);
    applyDirector(s, demoAnswer('director', {}), at);
    eq(s.plan.news.map((n) => n.text), ['The mill burned.']);
  });
  test('an event can wait until the PC is next at a place', () => {
    const s = strict();
    const yard = s.world.places.find((p) => p.id === 'yard');
    const a = { ...demoAnswer('director', {}), events: [event('a', { when: 'next visit', where: yard.name }), event('b', { when: 'Day 1, 22:00', needs: 'Oskar is still here' }), event('c'), event('d'), event('e', { final: true })] };
    const checked = checkDirector(a, false, s);
    eq(checked.errors, []);
    applyDirector(s, checked.value, 1);
    const now = () => requestData.gm(forModels(s)).plan;
    eq([now().due_next.map((e) => e.id), now().when_the_pc_is_there.map((e) => [e.id, e.where]), now().due_next[0].needs], [['b', 'c'], [['a', yard.name]], 'Oskar is still here']);
    s.world.at = 'yard';
    eq([now().due_next[0].id, now().when_the_pc_is_there], ['a', undefined]);
    const wrong = { ...a, events: a.events.map((e, i) => (i ? e : { ...e, where: 'The Moon' })) };
    ok(checkDirector(wrong, false, s).errors.some((e) => e.includes('where must be')));
  });
});

group('Nothing falls between chapters and pages', () => {
  test('over 200 turns, the Director gets every turn in a chapter, as a line or in full', async () => {
    const { g } = await played200();
    const calls = g.net.log.filter((x) => x.role === 'director');
    ok(calls.length > 20);
    const total = g.e.story.log.length;
    let last = 0;
    for (const { data: d } of calls) {
      const inChapters = d.story_so_far?.length ? g.e.story.chapters[d.story_so_far.length - 1].to : 0; // no chapters were folded in this story
      const lines = d.pages_between || [];
      eq(lines.map((l) => l.turn), lines.map((_, i) => inChapters + i + 1));
      ok(lines.every((l) => l.line.trim()), 'a line is empty');
      const covered = inChapters + lines.length + d.recent_pages.length;
      const newest = d.recent_pages.at(-1);
      ok(covered >= last && covered <= total && (!lines.length || g.e.story.log[covered - 1].time === newest.when), `covers ${covered}`);
      last = covered;
    }
    eq(g.e.story.folds.length, 0);
  });
  test('while the Keeper fails, nothing is missing for the gamemaster or the Director', async () => {
    const g = await game({ script: { keeper: Array.from({ length: 40 }, () => http(500)) } });
    for (let i = 0; i < 24; i += 1) { await g.play('do', `wait ${i}`); await calm(g.e); }
    const s = forModels({ ...g.e.story, turn: { input: { kind: 'do', text: 'x' } } });
    eq([requestData.gm(s).recent_turns.length, g.e.story.chapters.length], [25, 0]);
    const d = requestData.director(s);
    eq([d.pages_between.length, d.recent_pages.length], [19, 6]);
  });
});

group('Who is where, and by what name', () => {
  test("a chapter about pages before the name was given doesn't have the name", () => {
    const s = strict((x) => {
      x.turn = null;
      const n = x.world.npcs.find((p) => p.id === 'oskar');
      Object.assign(n, { called: 'the man on the bench', pc_knows_name: true });
      x.log = [{ id: 0, input: null, roll: null, time: 'Day 1, 21:00', place: 'The Ferry Rest, kitchen', blocks: [{ kind: 'narrator', text: 'The man on the bench pulls off a boot.' }] }];
      x.known.people = { oskar: { name: 'Oskar Lind', called: n.called, look: n.look }, mara: { name: 'Mara Fenn', called: 'the woman at the stove', look: '' } };
      x.notes.people.oskar = ['Oskar Lind wants four days of wages.'];
    });
    const job = { role: 'keeper', from: 0, to: 1 };
    const d = requestData.keeper(forModels(s), { job });
    ok(!/Oskar|Lind|Fenn/.test(JSON.stringify(d)), JSON.stringify(d));
    eq([d.people.map((p) => p.name), d.other_people], [['The man on the bench'], ['The woman at the stove']]);
    const a = checkKeeper({ summary: 'Oskar Lind pulled off a boot.', matters: [], people: [{ name: 'The man on the bench', known: ['Has one boot off.'] }, { name: 'the woman at the stove', known: ['Came in with wood.'] }], places: [] }, false, s, job);
    eq([a.errors, a.value.summary, a.value.people.map((p) => p.id)], [[], 'The man on the bench pulled off a boot.', ['oskar', 'mara']]);
  });
  test('the snapshot is not told of someone no page has shown, and the gamemaster is reminded', () => {
    const s = strict((x) => { x.world.npcs.push({ ...copy(x.world.npcs[0]), id: 'ivo', name: 'Ivo Tarn', called: 'the tall ferryman', pc_knows_name: false, at: 'kitchen' }); });
    ok(!requestData.snapshot(forModels(s)).people_here.some((p) => /ferryman|Ivo/.test(p)));
    const who = requestData.gm(forModels(s)).characters;
    eq([who.find((c) => c.id === 'ivo').not_shown_here_yet, who.find((c) => c.id === 'mara').not_shown_here_yet], [true, undefined]);
  });
  test('where someone went is kept, also when nobody saw, until they are back', () => {
    const s = strict((x) => { x.turn = null; });
    const see = (over) => applySnapshot(s, checkSnapshot(snap(over), false, s).value, s.log.length);
    see({ left: [{ who: 'Oskar Lind', where: '' }] });
    eq([s.world.npcs.find((n) => n.id === 'oskar').at, s.now.left.oskar], ['away', 'nobody saw where']);
    const m = forModels({ ...s, turn: { input: { kind: 'say', text: 'Where is Oskar?' } } });
    eq(requestData.gm(m).characters.find((c) => c.id === 'oskar').last_seen_going, 'nobody saw where');
    see({ standing: [{ who: 'Oskar Lind', doing: 'in the doorway' }] });
    eq(s.now.left.oskar, undefined);
  });
  test('what the page shows the PC losing is no longer carried', () => {
    const s = strict((x) => { x.turn = null; x.world.pc.items = ['bag', 'a fistful of sand']; });
    applySnapshot(s, checkSnapshot(snap({ pc_no_longer_has: ['a fistful of sand', 'a horse'] }), false, s).value, s.log.length);
    eq(s.world.pc.items, ['bag']);
    s.turn = { input: { kind: 'do', text: 'x' } };
    applySnapshot(s, { ...snap(), pc_no_longer_has: ['bag'] }, s.log.length);
    eq(s.world.pc.items, ['bag'], 'not while a turn is being played');
  });
});

group('Exact words only, also for a story or a song', () => {
  const back = (text, r = {}) => checkReferee(ruling({ verdict: 'no_roll', ...r }), false, strict((s) => { s.turn = { id: 1, stage: 'referee', input: { kind: 'do', text } }; })).value.verdict === 'needs_words';
  test('what can only be done by talking or singing goes back', () => {
    for (const t of ["make him laugh with the story of the troll's larder, and while he's laughing knock on a jar and sniff the seal", 'I tell him a story', 'sit down and tell her about my brother', 'sing softly to the child',
      'I try to sing', 'make her smile with a joke', 'crack a joke and sit down', 'cheer him up by telling an old tale', 'calm the boy with a song', 'I recite the oath', 'get them laughing with an old troll story', 'keep him busy by talking']) ok(back(t), t);
  });
  test('a roll does not get round it', () => ok(checkReferee(ruling({ verdict: 'roll', kind: 'act', bands: BANDS }), false, strict((s) => { s.turn = { input: { kind: 'do', text: 'make him laugh with a joke and take his purse' } }; })).value.verdict === 'needs_words'));
  test('deeds without words, real words and other people talking are let through', () => {
    for (const t of ['I make him laugh by falling off the bench', 'make her laugh with a silly face', 'make him laugh by acting out the fall', 'listen to the singing', 'listen to her sing', 'wait for him to tell the story', 'let her tell her tale',
      'try to tell whether the lock is new', 'I tell from the tracks how many there were', 'tell the difference by the smell', 'read the story in the book', 'make him laugh and say "Two trolls walk into a larder."', 'hum a tune', 'whistle', 'tell myself to breathe', 'laugh at his joke', 'look at the story carved in the door', 'pocket the key and tell nobody']) ok(!back(t), t);
  });
});

group('A feeling is shown only if the player typed it', () => {
  const bad = (s, deed = null, over = {}) => bluntProblem(s, { pcName: 'Ilse Roke', npcNames: ['Mara Fenn'], deed, kind: 'body', ...over });
  test('tears, laughter, smiles and blushes are not the body', () => {
    eq(bad('Your eyes fill and run over into your beard, and the wet turns cold in the plaits almost at once.', 'listen to the singing. It makes me think of my father who died in Moria and I am overcome'), 'pc_feeling');
    for (const s of ['Tears run down your cheeks.', 'A tear slides into your collar and down your neck.', 'A laugh escapes you.', 'A smile tugs at your mouth.', 'Your cheeks flush.', 'Your face goes red.', 'Your throat tightens.', 'A lump rises in your throat.',
      'Your lip trembles.', 'Your hands shake with grief.', 'You weep.']) eq(bad(s), 'pc_feeling', s);
  });
  test('outside causes are fine, and so is what was typed', () => {
    for (const s of ['Your eyes fill in the smoke.', 'The smoke makes your eyes fill.', 'Your eyes water.', 'Your hands are shaking.', 'Your hands shake with cold.', 'Your cheeks redden in the wind.', 'Your face goes red from the heat.', "Mara's tears fall on your cheek.", 'Her tears run onto your neck.',
      'A laugh breaks out behind you.', 'You cry out.', 'Your knuckles split.', 'Your lips are cracked from the cold.']) eq(bad(s), null, s);
    eq([bad('Tears run down your cheeks.', 'I cry'), bad('A laugh escapes you.', 'laugh out loud'), bad('Your cheeks flush.', 'I blush and look away')], [null, null, null]);
    eq(bad('You wept.', null, { kind: 'narrator', history: 'She wept for a week.' }), null);
  });
  test('it goes back to the Writer, and what stays wrong is taken out', async () => {
    const tears = { blocks: [{ kind: 'narrator', ref: null, text: 'The lamp smokes.' }, { kind: 'body', ref: null, text: 'Your eyes fill and run over.' }, { kind: 'npc', ref: 'b', text: '' }] };
    const g = await game({ script: { writer: [tears, tears] } });
    await g.play('do', 'I am overcome');
    ok(!g.e.error && !g.e.story.log.at(-1).blocks.some((b) => /eyes fill/.test(b.text)));
  });
});

group('Nobody has a catchphrase', () => {
  const said = (s, id, ...lines) => lines.forEach((text) => s.log.push({ id: s.log.length, input: null, roll: null, time: 'Day 1, 21:00', place: 'x', blocks: [{ kind: 'npc', who: id, name: id, text }] }));
  test('what someone keeps saying is listed, whole clauses and halves of sentences alike', () => {
    const s = strict((x) => { x.turn = null; });
    said(s, 'oskar', "Evening. No trouble, I'm only seeing to a strap.", "Now I'm not saying, I'm saying what I saw.", "No trouble. That one's mine.", "Now I'm not saying no. I'm saying you ask.", 'Thank you.', 'Thank you.');
    const r = rested(forModels(s)).filter((x) => x.includes('keeps saying'));
    ok(r.some((x) => x.startsWith('Oskar Lind') && x.includes('no trouble') && x.includes('2 pages')), JSON.stringify(r));
    ok(r.some((x) => /not saying/.test(x)), JSON.stringify(r));
    ok(!r.some((x) => /thank you/.test(x)));
  });
  test('the sample line in how they talk is given only until they have spoken', () => {
    const s = strict((x) => { x.world.npcs.find((n) => n.id === 'oskar').voice = "Mild, always leaving. 'No trouble, no trouble.' Now 'I'm not saying. I'm saying.' Never says 'oil'."; });
    const voice = () => requestData.gm(forModels(s)).characters.find((c) => c.id === 'oskar').voice;
    ok(voice().includes('No trouble'));
    said(s, 'oskar', 'Evening.');
    eq(voice(), "Mild, always leaving. Now Never says 'oil'.");
  });
  test('a word from their description counts from the second page', () => {
    const s = strict((x) => { x.turn = null; x.world.npcs.find((n) => n.id === 'mara').look = 'Fifty, with chapped red hands.'; });
    for (const text of ['Mara Fenn holds out her chapped hand.', 'Mara Fenn runs her chapped hand between the bags.']) s.log.push({ id: 1, input: null, roll: null, time: '', place: 'x', blocks: [{ kind: 'narrator', text }] });
    ok(rested(forModels(s)).some((x) => x === 'Mara Fenn: chapped (2 pages)'), JSON.stringify(rested(forModels(s))));
  });
  test('a stranger is not called after something they can put down', () => {
    const with_ = (called) => checkWorld(world((w) => { w.npcs[0].called = called; }), false, newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 })).errors.some((e) => e.includes('put down'));
    eq([with_('the woodcutter with the jug'), with_('the woman with the ring of keys'), with_('the woman with grey hair')], [true, false, false]);
  });
});

group('How the PC wants to be addressed', () => {
  const asked = (text, kind = 'say') => addressAsked({ kind, text }, 'Ginna Heptisdaughter');
  test('it is read from what was typed', () => {
    eq(asked('Mistress, if you please, and Ginna. Best hands in the Iron Hills.'), { words: 'Mistress, if you please, and Ginna.', title: 'mistress' });
    eq([asked("It's Mistress, not Master.")?.title, asked('Call me Gin.')?.words, asked('sit down. "Call me Captain Ginna."', 'do')?.title], ['mistress', 'Call me Gin.', 'captain']);
    for (const t of ['Mistress, if you please, another pie.', 'Call me when it is ready.', 'Where is the captain?', 'Is Master Oskar here?', "Don't call me Ginna."]) eq(asked(t), null, t);
    eq(asked('call me a cart', 'do'), null);
  });
  test('it is kept, whoever heard it uses it, and a refusal on purpose stands', () => {
    const turn = (s, input, over) => { s.turn = { id: s.log.length, stage: 'gm', input }; const g = checkGm(gmAnswer(over), false, s); ok(g.value, JSON.stringify(g.errors)); applyGm(s, g.value); return s.turn.events.filter((e) => e.type === 'speech').map((e) => e.text); };
    const s = strict(() => {}, { setup: { name: 'Ilse Roke' } });
    eq(turn(s, { kind: 'say', text: 'Mistress, if you please, and Ilse.' }, { events: [line('mara', "There's your lock, Master Ilse.")] }), ["There's your lock, Mistress Ilse."]);
    s.log.push({ ...s.log[0], id: 1 });
    eq([requestData.gm(forModels(s)).pc.asked_to_be_called.title, requestData.gm(forModels(s)).pc.asked_to_be_called.heard_by.includes('mara')], ['mistress', true]);
    eq(turn(s, { kind: 'do', text: 'wait' }, { events: [line('mara', 'Master Ilse, do you read?')] }), ['Mistress Ilse, do you read?']);
    s.log.push({ ...s.log[0], id: 2 });
    eq(turn(s, { kind: 'do', text: 'wait' }, { npcs: [entry('mara', { remember: ['Refuses to call the guest mistress.'] })], events: [line('mara', 'Master Ilse, I said.')] }), ['Master Ilse, I said.']);
  });
});

group('Small things from the hill', () => {
  test('someone who stayed behind was last seen there, not where the page ends', async () => {
    const g = await game({ script: { gm: [gmAnswer({ place: 'yard', npcs: [entry('mara', { at: 'kitchen' })], events: [line('mara', 'Take a lantern.'), { id: 'w', actor: 'world', type: 'sense', text: 'Rain stands in the ruts.', knows_from: null }] })] } });
    await g.play('do', 'go out to the yard');
    ok(!g.e.error, g.e.error?.kind);
    const { known, world: w } = g.e.story;
    eq([w.at, known.people.mara.place], ['yard', g.e.story.log[0].place]);
  });
  test('the scene that was planned for another place is neither shown nor used', () => {
    const s = strict((x) => { x.turn = null; });
    applyDirector(s, demoAnswer('director', {}), 1);
    ok(sceneHolds(s) && requestData.gm(forModels({ ...s, turn: { input: { kind: 'do', text: 'x' } } })).plan.this_scene);
    s.world.at = 'yard';
    ok(!sceneHolds(s) && !('this_scene' in requestData.gm(forModels({ ...s, turn: { input: { kind: 'do', text: 'x' } } })).plan));
  });
  test('slow means slower than this story has been lately', async () => {
    eq([waiting(50000), waiting(50000, null, [48000, 45000, 52000]), waiting(70000, null, [48000, 45000, 52000]), waiting(41000, null, [9000, 9000, 9000])], ['Still writing.', 'Still writing.', 'Slower than usual.', 'Slower than usual.']);
    const g = await game();
    for (let i = 0; i < 7; i += 1) await g.play('do', `wait ${i}`);
    eq(g.e.story.waits.length, 5);
    ok(!('waits' in forModels(g.e.story)));
  });
  test('"I react" gets a hint that fits', () => {
    eq(HANDED_BACK.needs_attempt('Ginna', 'I react'), 'Only you decide how Ginna reacts. Write what Ginna does.');
    eq(HANDED_BACK.needs_attempt('Ginna', 'he dies'), 'Write what Ginna does or tries. How it ends comes after.');
  });
});

group('Names on paper and names said aloud', () => {
  const PAGE = 'Under it: Adeyemi, Grace. 4 Tansy Row, Upper Flagley. Arrested. House to F. Selwyn, ninety Galleons. Then: Pugh, Bronwen. Wand and house taken.';
  const tweed = (over = {}) => ({ ...person({ id: 'ferelith', name: 'Ferelith Selwyn', called: 'the small woman in tweed', pc_knows_name: false, at: 'kitchen', look: 'A small older woman in good tweed.' }), remember: [], ...over });
  const scene = (over) => strict((x) => { x.world.npcs.push(tweed(over)); });
  const sense = (text, id = 'p') => ({ id, actor: 'world', type: 'sense', text, knows_from: null });
  const turn = (s, events, input = { kind: 'do', text: 'read the page' }, over = {}) => { s.turn = { id: s.log.length, stage: 'gm', input }; const g = checkGm(gmAnswer({ events, ...over }), true, s); ok(g.value, JSON.stringify(g.errors)); applyGm(s, g.value); return s.turn.events.map((e) => e.text); };
  const her = (s) => s.world.npcs.find((n) => n.id === 'ferelith');
  test('the list keeps its name, and does not say whose it is', () => {
    const s = scene();
    eq(turn(s, [sense(PAGE)]), [PAGE]);
    eq(her(s).pc_knows_name, false);
    for (const t of ['The page reads Selwyn, ninety.', 'It is signed Ferelith Selwyn.', 'The sign over the door says Selwyn and Sons.', 'On the front, in a neat brown hand: To Ferelith Selwyn, at the inn.', 'The label is "Selwyn" and a number.', 'House to F. Selwyn, ninety Galleons.']) eq(withoutNames({ npcs: [her(s)] }, t), t);
  });
  test('narration about her still uses the description, and a name elsewhere is left alone', () => {
    const s = scene();
    eq(turn(s, [sense('Selwyn bends over your hands. The light falls on Ferelith Selwyn.')]), ['The small woman in tweed bends over your hands. The light falls on the small woman in tweed.']);
    her(s).at = 'away';
    eq(turn(s, [sense("A cart from Selwyn's yard goes by.")]), ["A cart from Selwyn's yard goes by."]);
  });
  test('typing the name from the page, or hearing it read out, does not name her; saying it herself does, and only that part', () => {
    const s = scene();
    turn(s, [sense(PAGE)]);
    s.log.push({ ...s.log[0], id: 1, blocks: [{ kind: 'narrator', text: 'House to F. Selwyn, ninety Galleons.' }] });
    turn(s, [line('mara', 'Selwyn? Old family, that.')], { kind: 'say', text: 'Who is Selwyn?' });
    eq(her(s).pc_knows_name, false);
    turn(s, [line('ferelith', 'You did tell me. Ferelith. There.')]);
    eq([her(s).pc_knows_name, her(s).known_as], [true, 'Ferelith']);
    eq(turn(s, [sense('Ferelith Selwyn looks up.')]), ['Ferelith looks up.']);
    ok(!JSON.stringify(requestData.writer(forModels(s)).looks).includes('Selwyn'));
    turn(s, [line('mara', 'Good night, Mistress Selwyn.')]);
    eq(her(s).known_as, undefined);
  });
  test('"Mr Thale" shows Thale and not the first name', () => {
    const s = scene({ id: 'thale', name: 'Osric Thale', called: 'the man in the oilskin' });
    turn(s, [line('mara', 'A girl, Mr Thale. Please tell me you looked up.')]);
    eq(s.world.npcs.at(-1).known_as, 'Thale');
    eq(assemble([], [{ id: 'q', actor: 'thale', type: 'speech', text: 'No.' }], s.world.npcs)[0].name, 'Thale');
  });
  test('a chapter leaves the name on the page too', () => {
    const s = scene();
    s.turn = null;
    s.known.people.ferelith = { name: 'Ferelith', called: 'the small woman in tweed', look: '', last: 0 };
    for (let i = 1; i <= 20; i += 1) s.log.push({ id: i, input: null, time: '', place: 'x', blocks: [{ kind: 'narrator', text: i === 2 ? PAGE : 'The small woman in tweed waits.' }] });
    const { value } = checkKeeper({ summary: 'You read that the house went to F. Selwyn for ninety.', matters: ['The page names Selwyn.'], people: [], places: [] }, true, s, { role: 'keeper', from: 0, to: 8 });
    eq([value.summary, value.matters], ['You read that the house went to F. Selwyn for ninety.', ['The page names Selwyn.']]);
  });
  test('words on paper and singing outside are not reported speech', () => {
    for (const t of ["Inside, the same hand says that the wardens' pay is sent herewith.", 'The slow high voice fills the trees, and the lower one answers from inside the rock.', 'He laughs and says something behind his hand.']) ok(!reportedSpeech(t), t);
    ok(reportedSpeech('The man answers that it will cost.') && reportedSpeech('Mara asks where you came from.'));
  });
  test('a trade everyone knows may be in the description', () => {
    const w = (ties) => checkWorld(world((x) => { Object.assign(x.npcs[0], { called: 'the young warden', look: 'A slight man in a black coat.', keeps: 'He sold what the wardens keep.', ties }); }), false, newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 })).errors.some((e) => e.includes('gives away'));
    eq([w('One of the ten wardens.'), w('Owes the inn.')], [false, true]);
  });
});

group('What is asked for once holds', () => {
  test('never dear means none of its kind, unless on purpose', () => {
    const s = strict(() => {}, { setup: { name: 'Josie Tarrant' } });
    const check = (text, over = {}, last = false) => { s.turn = { id: 1, stage: 'gm', input: { kind: 'do', text: 'wait' } }; return checkGm(gmAnswer({ events: [line('mara', text)], ...over }), last, s); };
    s.turn = { id: 1, stage: 'gm', input: { kind: 'say', text: "It's Jack. Never love, never dear, never miss. What was she called?" } };
    applyGm(s, checkGm(gmAnswer({ events: [line('mara', 'As you like.')] }), true, s).value);
    eq(s.world.pc.asked_to_be_called.not, ['love', 'dear', 'miss']);
    for (const t of ['Jack, my clever girl, whatever he offers you, I shall double it.', 'Is there a line you hide, my dear? Burning serves us both.', 'Come back, you wicked child, that is mine!', 'Sit down, Miss Tarrant.']) ok(check(t).errors.some((e) => e.includes('asked not to be called')), t);
    for (const t of ['My girl was taken by them.', 'I love a good fire.', 'A girl, and a small one, went by.', 'I miss him.']) ok(!check(t).errors.some((e) => e.includes('asked not to be called')), t);
    eq(check('Jack, my clever girl, whatever he offers you, I shall double it.', {}, true).value.events[0].text, 'Jack, whatever he offers you, I shall double it.');
    ok(!check('Sit down, my dear.', { npcs: [entry('mara', { remember: ['Calls her dear on purpose.'] })] }).errors.some((e) => e.includes('asked not')));
  });
  test('one word from the PC\'s own past is enough to send a line about them back', () => {
    const s = strict(() => {}, { setup: { past: 'Every month a parcel goes to Dilys, from another post office, with no name on it.' } });
    const told = (text) => { s.turn = { id: 1, stage: 'gm', input: { kind: 'do', text: 'wait' } }; return checkGm(gmAnswer({ events: [line('mara', text)] }), false, s).errors.some((e) => e.includes('own past')); };
    eq([told('Sixty, and you shall tell me who sends you parcels about tea.'), told('Give me a second and I am with you.')], [true, false]);
    s.log.push({ ...s.log[0], id: 1, blocks: [{ kind: 'npc', name: 'Oskar Lind', who: 'oskar', text: 'A parcel fell out of your coat.' }] });
    ok(!told('Who sends you parcels?'));
  });
  test('the title of a chosen start goes along with it', () => {
    const setup = { ...DEMO_SETUP, start: 'A cellar at midnight.', startTitle: 'Lot nine, the auction' };
    const s = strict(() => {}, { setup });
    eq(requestData.world({ setup }).start, 'Lot nine, the auction. A cellar at midnight.');
    s.turn = { id: 1, stage: 'gm', input: { kind: 'do', text: 'x' } };
    ok(requestData.gm(forModels(s)).character.how_it_started.startsWith('Lot nine'));
  });
  test('giving your word needs the words', () => {
    eq(checkReferee(ruling(), false, { turn: { input: { kind: 'do', text: 'keep my hand on the door and give it my word' } } }).value.verdict, 'needs_words');
    eq(checkReferee(ruling(), false, { turn: { input: { kind: 'do', text: 'give him the letter' } } }).value.verdict, 'no_roll');
  });
  test('small slips are put right without a second call', () => {
    const a = conform({ ...gmAnswer(), npcs: [entry('mara', { cause: 'job' })] }, SCHEMAS.gm);
    eq([a.errors, a.value.npcs[0].cause], [[], 'none']);
    const s = strict((x) => { x.turn = { id: 1, stage: 'gm', input: { kind: 'wait', text: 'x' } }; });
    const g = checkGm(gmAnswer({ something_changed: true, events: [{ id: 'w', actor: 'world', type: 'sense', text: 'The lamp goes out.', knows_from: null }, line('mara', 'Sit yourself down. What did he say to you out there?')] }), false, s);
    eq([g.errors, g.value.events.at(-1).text], [[], 'Sit yourself down.']);
  });
  test('somebody asking what the PC wants is not the PC wanting', () => {
    const t = "Ferelith has given her name and asks where the paper is and what you want for it, while Thale's frost reaches the step.";
    eq([recapProblem(t), !!recapProblem('You want the paper back.'), !!recapProblem('She asks for the paper, and you want it back.')], [null, true, true]);
    const s = strict((x) => { x.turn = null; });
    eq(checkSnapshot(snap({ in_progress: t }), true, s).value.in_progress, t);
  });
  test('someone in the town with a broom loses the broom and not their place in the plot', () => {
    const s = newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 });
    applyFirst(s, world());
    const with_ = (called) => town((x) => { x.npcs[0].called = called; x.main_plot.steps[0].who = [x.npcs[0].id]; });
    const fixed = checkTown(with_('the big woman with the yard broom'), false, s);
    eq([fixed.errors, fixed.value.npcs[0].called], [[], 'the big woman']);
    const { errors } = checkTown(with_('the woman with the yard broom'), false, s);
    ok(errors.length === 1 && errors[0].includes('put down'), JSON.stringify(errors));
  });
  test('false alarms of the last playtest', () => {
    const pc = { pcName: 'Josie Tarrant' };
    eq(bluntProblem('You are Josie Tarrant, known to the trade as Jack.', { ...pc, history: 'The trade knows her as Jack.' }), null);
    const tug = 'The paper catches, you give it one tug, and it follows.';
    const ctx = { ...pc, deed: 'grab the page and fly out', openRoll: true };
    eq([bluntProblem(tug, { ...ctx, shown: 'You go between them, with one tug where the paper catches.' }), bluntProblem(tug, ctx), bluntProblem('You give him the page.', { ...ctx, shown: 'One tug, and it is free.' })], [null, 'pc_action', 'pc_action']);
    const s = strict((x) => { x.turn = { id: 1, stage: 'referee', input: { kind: 'say', text: 'Who is F?' } }; x.world.npcs.forEach((n) => { n.at = 'away'; }); });
    eq(checkReferee(ruling({ verdict: 'roll', kind: 'persuade', target: 'mara' }), false, s).value.verdict, 'no_roll');
    s.turn = null;
    applySnapshot(s, snap({ things: [{ name: 'sheet', state: '', where: 'you have it, on the roof' }] }), 1);
    eq(s.now.things[0].where, 'you have it');
  });
  test('where a thing stands now beats an older note', () => {
    const s = strict((x) => { x.turn = null; });
    applySnapshot(s, snap({ things: [{ name: 'mattock', state: '', where: 'in your hand' }] }), 1);
    s.log.push({ ...s.log[0], id: 1 });
    applySnapshot(s, snap({ at_hand: ['mattock, against the wall'] }), 2);
    eq(s.now.things[0].where, 'against the wall');
  });
});

group('What must never be forgotten', () => {
  const VOW = "I swear by my beard I'll bring your forty crowns, Mara, before the ice goes.";
  test('a promise from turn 3 reaches the gamemaster at turn 200 in its exact words', async () => {
    const long = longStory();
    const g = await game({ script: { ...long, snapshot: Array.from({ length: 260 }, () => (d) => {
      const n = d.pages.at(-1).n;
      return { ...demoAnswer('snapshot', d), people: [{ who: 'Mara Fenn', now: [`Wiped shelf ${n} with a rag.`, `Ate a slice of pie ${n}.`], lasting: n === 4 ? ['Says you owe her forty crowns "before the ice goes".'] : [], no_longer_true: [] }] };
    }) } });
    for (let i = 1; i <= 200; i += 1) {
      const before = long.gm[0];
      if (i === 3) g.net.script.gm[0] = (d) => { const a = before(d); return { ...a, events: [...a.events.slice(0, 1), { id: 'b', actor: 'mara', type: 'speech', text: 'Then I promise you the box until spring. Mind the step.' }] }; };
      await g.play('say', i === 3 ? VOW : `Is that number ${i}?`);
      ok(!g.e.error, `turn ${i}: ${g.e.error?.kind}`);
      await calm(g.e);
    }
    const d = g.net.log.findLast((x) => x.role === 'gm').data;
    const mara = d.characters.find((n) => n.id === 'mara');
    ok(d.pc.has_promised.some((x) => x.includes(VOW)), JSON.stringify(d.pc.has_promised));
    ok(mara.shared_history.some((x) => x.includes('"Then I promise you the box until spring."')), JSON.stringify(mara.shared_history));
    ok(mara.shared_history.includes('Says you owe her forty crowns "before the ice goes".'));
    const small = mara.shared_history.filter((x) => /shelf|pie|basket/.test(x));
    ok(small.length <= 8 && !small.some((x) => x === 'Ate a slice of pie 5.'), JSON.stringify(small));
  });
  test('a vow to a door has a home, goes when it is kept, and is undone with its page', async () => {
    const g = await game({ script: { snapshot: [snap(), snap(), (d) => snap({ pc_promises_settled: d.pc.promises })] } });
    await calm(g.e);
    await g.play('do', 'lay my hand on the door. "I swear I will come back for you."');
    ok(g.e.story.notes.vows[0].text.includes('lay my hand on the door. "I swear I will come back for you."'), JSON.stringify(g.e.story.notes));
    await calm(g.e);
    g.e.rewrite('slower'); await until(() => !g.e.busy); await calm(g.e);
    ok(g.e.story.notes.vows.length <= 1, JSON.stringify(g.e.story.notes.vows));
    await g.play('do', 'wait'); await calm(g.e);
    eq(g.e.story.notes.vows, []);
  });
});

group('Dates, the clock out of sight and the plan', () => {
  test('code counts the days', () => {
    const s = strict((x) => { x.turn = { id: 1, stage: 'gm', input: { kind: 'do', text: 'x' } }; x.world.day_1 = '20 February 3019'; x.world.time = 'Day 3, 10:00'; x.world.facts[0].truth = 'On 7 March the hill burns. It began on 9 January.'; });
    const { calendar } = requestData.gm(forModels(s));
    eq([calendar.today, calendar.dates['7 March'], calendar.dates['9 January']], ['Day 3 is 22 February', 'Day 16', '42 days before Day 1']);
    delete s.world.day_1;
    ok(!requestData.gm(forModels(s)).calendar);
    s.setup.startTitle = ''; s.setup.start = '29 October 1998, near midnight.';
    eq(requestData.gm(forModels(s)).calendar.today, 'Day 3 is 31 October');
  });
  test('the Director moves a step that play has overtaken, and drops one that cannot happen', () => {
    const s = strict((x) => { x.turn = null; });
    const [a, b] = s.world.threads[0].steps;
    const d = { ...demoAnswer('director', {}), steps_changed: [{ id: a.id, at: 'Day 2, 09:00', event: 'He looks for himself.' }, { id: b.id, at: '', event: '' }] };
    const c = checkDirector(d, false, s);
    eq(c.errors, []);
    applyDirector(s, c.value, 1);
    const steps = s.world.threads[0].steps;
    ok(steps.some((x) => x.id === a.id && x.at === 'Day 2, 09:00' && x.event === 'He looks for himself.') && !steps.some((x) => x.id === b.id), JSON.stringify(steps));
    ok(checkDirector({ ...d, steps_changed: [{ id: a.id, at: 'Day 1, 01:00', event: 'x' }] }, false, s).errors.some((e) => e.includes('in the past')));
  });
  test('the Director is not given the same secret twice', () => {
    const s = strict((x) => { x.turn = null; x.world.npcs[0].hidden = 'Something new.'; });
    const [mara, oskar] = requestData.director(forModels(s)).people;
    eq([mara.hidden, 'hidden' in oskar], ['Something new.', false]);
  });
  test('a plan that was under way when the story was left is asked for again', async () => {
    const g = await game();
    await calm(g.e);
    const s = copy(g.e.story); s.plan = null;
    const again = await g.reload({ script: {}, story: s });
    again.e.tend();
    await calm(again.e);
    ok(again.e.story.plan);
  });
  test('the town may have the six people its plots need', () => {
    const s = newStory({ id: 'x', setup: { ...DEMO_SETUP }, model: DEMO_MODEL, now: 1 });
    applyFirst(s, world());
    const t = town((x) => { while (x.npcs.length < 6) x.npcs.push(person({ id: `q${x.npcs.length}`, name: `Quill${'abcdef'[x.npcs.length]} Marsh`, at: 'away' })); });
    ok(!checkTown(t, false, s).errors.some((e) => e.includes('new characters')));
  });
});

await run();
