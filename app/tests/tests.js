import { group, test, ok, eq, fails, until, fakeStorage, fakeNet, reply, http, knownMisses, spoken, run } from './harness.js';
import { DEMO_MODEL, DEMO_SETUP, demoAnswer } from '../js/demo.js';
import { bandProblems, goodNumbers, leanFor, readTier, rollD20, rollTextProblem } from '../js/dice.js';
import { createEngine, MAX_INPUT } from '../js/engine.js';
import { createClient, pickModel, reasoningFor } from '../js/openrouter.js';
import { bluntProblem, leakTest, sentenceProblem, splitSentences, spokenOnly, withoutBad } from '../js/pcrule.js';
import { conform, parseReply } from '../js/reply.js';
import { PROMPTS, SCHEMAS } from '../js/prompts.js';
import { applyWorld, assemble, asText, cheatText, checkCheat, checkGm, checkReferee, checkWorld, minutes, newStory, playerWords } from '../js/state.js';
import { createStore } from '../js/storage.js';
import { CHARACTERS, WORLDS } from '../js/templates.js';
import { createApp } from '../js/ui/app.js';
import { countText, priceText, waiting } from '../js/ui/words.js';

const KEY = 'sk-or-FAKE-never-real-123';
const copy = (x) => structuredClone(x);
const noSleep = () => Promise.resolve();

// ---- Fixtures ----

const world = (change = () => {}) => { const w = copy(demoAnswer('world')); change(w); return w; };
const ruling = (over = {}) => ({ verdict: 'no_roll', kind: 'act', attempt: 'x', target: null, danger: null, repeat: false, changed: null, cost: null, why: [], bands: [], ...over });
const BANDS = [
  { from: 1, to: 6, label: 'You miss and hurt your wrist', tier: 'fail', harm: 'hurt' },
  { from: 7, to: 15, label: 'It glances off his arm', tier: 'partial', harm: 'none' },
  { from: 16, to: 20, label: 'It lands on his jaw', tier: 'success', harm: 'none' },
];
const punch = () => ruling({ verdict: 'roll', why: ['He is much bigger'], bands: copy(BANDS) });
const gmAnswer = (over = {}) => ({
  npcs: [], events: [{ id: 'a', actor: 'world', type: 'sense', text: 'The lamp smokes.' }, { id: 'b', actor: 'mara', type: 'speech', text: 'Mind that.' }],
  time: 'Day 1, 21:05', steps_done: [], new_marks: [], used_marks: [], pc: { condition: 'Wet.', items: ['bag'], dead: false }, scene: '', something_changed: true, ...over,
});
const page = (...texts) => ({ blocks: [...texts.map((t) => ({ kind: 'narrator', ref: null, text: t })), { kind: 'npc', ref: 'b', text: '' }] });

/** An engine on fake everything. `open: true` plays the opening first. */
async function game({ script = {}, storage = fakeStorage(), roll = () => 10, story, open = true, holdMs = 0 } = {}) {
  const net = fakeNet(script);
  const store = createStore(storage);
  const client = createClient({ getKey: () => KEY, fetch: net.fetch, sleep: noSleep });
  const first = story || store.saveStory(newStory({ id: 's', setup: { ...DEMO_SETUP }, model: { ...DEMO_MODEL, id: 'fake/model' }, now: 1 }));
  const e = createEngine({ story: first, store, client, roll, holdMs });
  if (open && !story) { await e.run(); ok(!e.error, `opening failed: ${e.error?.kind}`); }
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
  const type = (t) => { const a = root.querySelector('.dock textarea'); a.value = t; a.dispatchEvent(new Event('input')); };
  const settled = () => until(() => app.play && !app.play.engine.busy && !app.play.engine.held, 'the turn to settle');
  const send = async (label, t) => { type(t); tap(label); await new Promise((r) => { setTimeout(r, 5); }); await settled(); };
  if (start) { tap('Start now'); await settled(); }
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
    eq(e.story.log.at(-1).blocks, [{ kind: 'npc', name: 'Mara Fenn', text: line }]);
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
    'a long label': (b) => { b[0].label = 'It goes on '.repeat(9); }, 'quotation marks': (b) => { b[0].label = 'He says "no"'; }, "the PC's thoughts": (b) => { b[0].label = 'You realise it is useless'; },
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
      eq(n(a), role === 'writer' ? 2 : 1, 'calls');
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
    eq(e.story.world.npcs.length, 2);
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
  const MODEL = { id: 'a/b', name: 'A', context: 64000, priceIn: 0, priceOut: 0 };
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
  test('each world has its own character, and nothing is empty or too long', () => {
    eq(WORLDS.map((t) => t.id), ['skyrim', 'lotr', 'potter']);
    eq(CHARACTERS.map((t) => t.id), WORLDS.map((t) => t.id));
    for (const [i, w] of WORLDS.entries()) {
      const both = { ...w.text, ...CHARACTERS[i].text };
      eq(Object.keys(both).sort(), Object.keys(DEMO_SETUP).sort(), w.id);
      eq(Object.keys(w.text).length + Object.keys(CHARACTERS[i].text).length, 8, 'a field is in both');
      ok(Object.values(both).every((v) => v.trim()), `${w.id} has an empty field`);
      ok(Object.values(both).join('').length < 6000, `${w.id} is too long`);
    }
  });
  test("a world doesn't mention the ready-made character", () => {
    for (const w of WORLDS) for (const p of CHARACTERS) for (const n of p.title.split(' ')) ok(!Object.values(w.text).join(' ').includes(n), `${w.id}: ${n}`);
  });
  test("they say nothing of what the PC thinks, feels or wants, and don't promise a liar", () => {
    for (const { id, text } of CHARACTERS) ok(!/\b(?:feels?|wants to|hopes?|fears?|loves?|hates?|believes?|thinks?|worr(?:y|ies|ied)|misses)\b/i.test(Object.values(text).join(' ')), id);
    for (const { id, text } of all) ok(!/\b(?:lying|liar|lies to)\b/i.test(Object.values(text).join(' ')), id);
  });
  test('the PC rule knows their names', () => {
    for (const { text: { name } } of CHARACTERS) {
      for (const n of [name, name.split(' ')[0]]) ok(bluntProblem(`${n} nods and agrees.`, { pcName: name, npcNames: ['Mara Fenn'] }), n);
      eq(bluntProblem('Mara Fenn nods.', { pcName: name, npcNames: ['Mara Fenn'] }), null);
    }
  });
  test('any character goes into any world, and the story begins with exactly that', async () => {
    for (const w of WORLDS) {
      for (const p of CHARACTERS) {
        const g = open();
        g.tap(w.title);
        g.tap(p.title);
        eq(g.name(), p.text.name);
        eq(g.root.textContent.includes('is set in the world of'), w.id !== p.id, `${p.id} in ${w.id}`);
        g.tap('Start now');
        eq(g.app.play.engine.story.setup, { ...g.app.play.engine.story.setup, ...w.text, ...p.text });
        await until(() => !g.app.play.engine.busy);
        const sent = JSON.stringify(g.net.log.map((x) => x.body));
        ok(sent.includes(p.text.name), 'the character was not sent');
        ok(!sent.includes('kept'), 'another draft was sent');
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
    g.tap('Start now');
    eq(g.app.play.engine.story.setup, { name: 'Zoe Quill', body: '', skills: '', habits: '', past: '', ...WORLDS[0].text });
    await until(() => !g.app.play.engine.busy);
    g.done();
    g = open();
    g.tap('Write your own');
    g.tap('Corby Marlbank');
    g.tap('Start now');
    eq(g.app.play.engine.story.setup, { ...CHARACTERS[1].text, world: '', style: '', keepOut: '' });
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
    g.tap('Ragna');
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
    g.tap('Ragna');
    eq(g.name(), 'Hilde');
    g.tap('Back');
    g.tap('Put the original back');
    ok(!g.find('Put the original back'));
    g.tap('Ragna');
    eq(g.name(), 'Ragna Cold-Oar');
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
      'two honest people': (w) => { w.npcs[0].honest = true; w.npcs[0].lie = null; }, 'one person': (w) => { w.npcs.pop(); }, 'two facts': (w) => { w.facts.length = 2; }, 'a bad step time': (w) => { w.thread.steps[0].at = 'soon'; },
      'the PC as a character': (w) => { w.npcs[0].name = 'Ilse Roke'; }, 'a look that gives a secret': (w) => { w.place.look += ` ${w.facts[1].truth}`; },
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
    eq(priceText(list[0]), 'About 2.1 cents a turn');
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
        g.net.script.gm = [gmAnswer()];
        if (stage === 'gm') g.net.script.gm.unshift(hang); else g.net.script[stage] = [hang];
        if (stage !== 'referee') g.net.script.referee = [punch()];
        g.play('do', 'punch him');
        if (stage !== 'referee') { await until(() => g.e.waitingForRoll); g.e.tapRoll(); }
      }
      await until(() => g.net.log.at(-1)?.role === stage && g.e.story.turn.stage === stage);
      const saved = g.store.loadStory('s').turn;
      eq(saved.stage, stage);
      const r = await g.reload();
      await r.e.run();
      eq(r.net.log[0].role, stage, 'first call after the reload');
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
    eq(g.root.querySelector('.dock textarea').value, 'punch him');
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
    eq(again.root.querySelector('.dock textarea').value, 'punch him');
    again.done();
  });
  test('described speech, bare results and missing items are handed back and no time passes', async () => {
    const g = await appGame({ start: true });
    const time = g.app.play.engine.story.world.time;
    for (const [button, words, notice] of [['Say it', 'I ask her about the roof', 'Write the exact words Ilse Roke says. No time has passed.'], ['Do it', 'he dies', 'Write what Ilse Roke tries, not how it ends.'], ['Do it', 'draw my sword', "Ilse Roke doesn't have that."]]) {
      await g.send(button, words);
      eq(g.root.querySelector('.notice').textContent, notice);
      eq(g.root.querySelector('.dock textarea').value, words);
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
    const n = g.net.log.length;
    g.storage.full = true;
    await g.send('Do it', 'wait here');
    ok(g.root.querySelector('.notice').textContent.includes('nothing was sent'));
    eq(g.root.querySelector('.dock textarea').value, 'wait here');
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
  test('waiting text depends only on time', () => eq([0, 11999, 12000, 40000].map(waiting), ['The story continues…', 'The story continues…', 'Still writing. This can take half a minute.', 'Slower than usual.']));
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
    tap('Start now');
    await until(() => app.play && !app.play.engine.busy);
    const box = root.querySelector('.dock textarea');
    box.value = 'wait';
    box.dispatchEvent(new Event('input'));
    tap('Do it');
    await until(() => app.play.engine.error);
    look();
    ok(shown.every((x) => !x.includes(KEY)), 'on the page');
    ok(net.log.length > 5 && net.log.every((x) => !x.body.includes(KEY) && !x.url.includes(KEY) && x.headers.Authorization === `Bearer ${KEY}`), 'in a request');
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
  });
  test("the GM's secrets never reach the writer, the referee, the Checker, the page, the export or the console", async () => {
    const S = 'ZQSECRET';
    spoken.length = 0;
    const planted = world((w) => {
      w.facts.forEach((f) => { f.truth += ` ${S}`; f.signs.push(S); });
      w.npcs.forEach((n) => { for (const k of ['wants', 'should', 'pressure', 'wrong_about_pc', 'truth', 'voice', 'plan', 'trace_low', 'trace_middle', 'trace_high']) n[k] += ` ${S}`; n.knows.push(S); n.next.action = S; if (n.lie) n.lie += S; });
      w.thread.question = S; w.thread.steps.forEach((s) => { s.event = S; });
    });
    const secretGm = (d) => { const a = demoAnswer('gm', { ...d, READING: undefined }); a.npcs.forEach((n) => { n.hidden = S; n.plan = S; n.thinks_of_pc = S; n.next.action = S; n.remember = [S]; }); a.scene = S; a.new_marks = [S]; return a; };
    const g = await appGame({ script: { world: [planted], gm: Array.from({ length: 6 }, () => secretGm) } });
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
    eq(g.e.story.log.at(-1).blocks, [{ kind: 'npc', name: 'Mara Fenn', text: secret }]);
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
    eq([g.net.count('writer'), g.net.count('checker')], [2, 2], 'opening and turn');
  });
  test('a flagged sentence gets one rewrite that quotes it with the reason, then a second check', async () => {
    const g = await turn(['The lamp smokes. Your nod is enough for her.'], always(wise), ['The lamp smokes a little.']);
    const w = g.net.log.filter((x) => x.role === 'writer').at(-1);
    ok(w.user.includes('acts or chooses for the PC: Your nod is enough for her.'), w.user.slice(-200));
    eq([g.net.count('writer'), g.net.count('checker')], [3, 3]);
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
    eq(Object.keys(all[0].data), ['pc_name', 'pc_look', 'characters', 'sentences'], 'opening');
    const { data } = all.at(-1);
    eq([data.pc_name, data.input, data.result], ['Ilse Roke', { player_does: 'punch him' }, 'It glances off his arm']);
    eq(Object.keys(data).sort(), ['characters', 'input', 'pc_look', 'pc_name', 'result', 'sentences'].sort());
    eq(data.sentences, [{ n: 1, kind: 'narrator', text: 'The lamp smokes.' }, { n: 2, kind: 'speech', text: 'Mind that.' }]);
  });
  test('the opening is checked too', async () => {
    const g = await game({ open: false, script: { writer: always(page('Rain falls. You and Mara cross the yard together.')), checker: always(wise) } });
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
    eq(g.net.count('writer'), 2, 'rewrites');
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
    eq(g.e.story.log.at(-1).blocks, [{ kind: 'npc', name: 'Mara Fenn', text: 'Come on, then.' }]);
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
      r.why = [label, 'He is much bigger'];
      eq(checkReferee(r, false, story()).value.why, ['He is much bigger']);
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
    const n = g.net.log.length;
    createStore(g.storage, 'rpg.demo.').deleteStory(g.app.play.engine.story.id);
    await g.send('Say it', 'Good evening.');
    eq(g.net.log.length, n);
    ok(g.root.querySelector('.error').textContent.includes('deleted in another tab'));
    eq(g.root.querySelector('.dock textarea').value, 'Good evening.');
    g.done();
  });
  for (const [name, answers] of [['refuses', ["I'm sorry, I can't help with that.", "I can't continue this."]], ['runs out of room', [reply('{"a', 'length'), reply('{"a', 'length')]]]) {
    test(`when the referee ${name}, "Take it back" returns the words and the story goes on`, async () => {
      const g = await appGame({ script: { referee: answers } });
      await g.send('Do it', 'something it dislikes');
      g.tap('Take it back');
      eq(g.root.querySelector('.dock textarea').value, 'something it dislikes');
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
    g.tap('Start now');
    await g.settled();
    g.tap('Back to setup');
    ok(g.find('Start now'));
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
    eq(g.root.querySelector('.dock textarea').value.length, 2001);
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
    ok(h.offsetHeight <= parseFloat(getComputedStyle(h).lineHeight) * 2 + 2, `title is ${h.offsetHeight}px high`);
    eq(h.textContent, long, 'the full title is still there for a screen reader');
    ok(g.root.querySelector('.sheet-top').textContent.includes('?'), 'no number box beside the title');
    g.done();
  });
});

group('Titles, Back and quotation marks', () => {
  const fresh = () => newStory({ id: 'x', setup: DEMO_SETUP, model: DEMO_MODEL, now: 1 });
  test('a title that gives a secret away becomes the name of the place', () => {
    const w = world((x) => { x.facts[1].truth += ' The smugglers come at ten.'; });
    eq(checkWorld({ ...w, title: 'The Smugglers' }, false, fresh()).value.title, w.place.name);
    eq(checkWorld({ ...w, title: w.facts[1].truth }, false, fresh()).value.title, w.place.name);
    eq(checkWorld(w, false, fresh()).value.title, w.title);
  });
  test('a secret in the place or the PC sends the world back', () => {
    for (const put of [(w, s) => { w.place.name = s; }, (w, s) => { w.place.objects.push(s); }, (w, s) => { w.pc.look = s; }, (w, s) => { w.pc.items.push(s); }, (w, s) => { w.pc.condition = s; }]) {
      ok(checkWorld(world((w) => put(w, w.facts[1].truth)), false, fresh()).errors.length);
    }
    ok(PROMPTS.world.includes('title, place and pc are public'));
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
  verdict: 'done', keep_hidden: false, time: 'Day 1, 21:06', new_place: [], pc: { look: 'Soaked.', condition: 'Wet.', items: ['bag'] },
  facts_set: [], facts_removed: [], people_set: [], people_gone: [], npcs: [], new_thread: [], steps_done: [],
  events: [{ id: 'c1', actor: 'world', type: 'sense', text: 'A cart stops in the lane.' }], new_marks: [], used_marks: [], scene: '', ...over,
});
const person = (over = {}) => ({
  id: 'jon', name: 'Jon Vale', look: 'A tall man in a grey coat.', honest: true, wants: 'His cart back.', should: 'Go home.', pressure: 'Shouts.', knows: [], wrong_about_pc: 'Takes her for the cook.',
  truth: 'He sold the cart himself.', lie: null, voice: 'Loud.', quirks: [], trace_low: 'There is mud on one knee.', trace_middle: 'He counts the coats.', trace_high: 'His purse is full.', plan: 'Search.', next: { at: 'Day 1, 21:30', action: 'Search the yard.' }, ties: 'A stranger.', ...over,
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
    eq(g.net.log.slice(before).map((x) => x.role), ['cheat', 'writer', 'checker']);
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
    eq(last.older_directions, [secret], 'kept after it is out of recent_turns');
  });
  test('it is given everything the gamemaster sees, and thoughts stay private', async () => {
    const g = await game({ script: { cheat: [cheatAnswer()] } });
    g.e.think('I trust the kettle more than Mara');
    await g.play('do', 'wait');
    await g.play('cheat', 'Have a cart stop outside');
    const of = (role) => g.net.log.findLast((x) => x.role === role);
    const gmKeys = Object.keys(of('gm').data).filter((k) => !['input', 'READING', 'lean', 'rolled', 'cost_of_trying_again'].includes(k));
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
      cheatAnswer({ people_gone: ['oskar'], npcs: [{ id: 'jon', hidden: '', cause: 'none', present: false, plan: '', next: { at: 'Day 1, 22:00', action: '' }, thinks_of_pc: '', remember: [] }] }),
    ] } });
    await g.play('cheat', 'A man called Jon walks in, and Mara is my aunt and honest');
    ok(!g.e.error, g.e.error?.kind);
    eq(g.e.story.log.at(-1).blocks.at(-1), { kind: 'npc', name: 'Jon Vale', text: 'Whose cart is that?' });
    const now = () => g.e.story.world.npcs;
    eq([now().find((n) => n.id === 'mara').honest, now().find((n) => n.id === 'mara').lie, now().find((n) => n.id === 'mara').ties], [true, null, 'The aunt of the PC.']);
    ok(Array.isArray(now().find((n) => n.id === 'mara').remember), 'her memory was lost');
    await g.play('cheat', 'Oskar is gone for good');
    eq(now().map((n) => n.id).includes('oskar'), false);
    eq(now().find((n) => n.id === 'jon').present, false);
  });
  test('the place, the time and the thread can change', async () => {
    const thread = { question: 'Who took the cart?', steps: [{ id: 't1', at: 'Day 2, 09:00', event: 'The cart is found.', stops_if: '' }], ends_when: 'It is found.' };
    const g = await game({ script: { cheat: [cheatAnswer({ time: 'Day 2, 07:00', new_place: [{ name: 'The yard', look: 'Mud and a pump.', objects: ['pump'] }], new_thread: [thread] })] } });
    await g.play('cheat', 'It is morning and we are in the yard');
    const w = g.e.story.world;
    eq([w.time, w.place.name, w.thread.question, w.stepsDone], ['Day 2, 07:00', 'The yard', 'Who took the cart?', []]);
  });
  test('an answer that breaks the story is sent back once, then refused, and changes nothing', async () => {
    const wrong = [
      { time: 'later' }, { people_gone: ['nobody'] }, { people_set: [person({ name: DEMO_SETUP.name })] }, { people_set: [person({ id: 'world' })] }, { people_set: [person(), person({ name: 'Other' })] },
      { people_set: [person({ honest: false })] }, { people_set: [person({ lie: 'It was stolen.' })] }, { facts_set: [{ id: 'z', truth: 'A thing.', known_by: [], signs: [], in_the_open: false }] },
      { new_thread: [{ question: 'x', steps: [], ends_when: 'x' }] }, { new_place: [{ name: '', look: 'x', objects: [] }] },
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
    g.tap('Cheat mode');
    await g.send('Make it happen', 'Make me apologise to Mara');
    const s = g.app.play.engine.story;
    eq([s.turn, s.log.length], [null, 1]);
    eq(g.root.querySelector('.dock textarea').value, 'Make me apologise to Mara');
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
    g.tap('Cheat mode');
    ok(dock.textContent.includes('Tell the gamemaster what should happen'));
    ok(getComputedStyle(dock).backgroundColor !== plain, 'the dock looks the same');
    eq(g.root.querySelector('.cheat-switch').getAttribute('aria-pressed'), 'true');
    eq([g.find('Do it'), g.find('Say it'), g.find('Think it')], [undefined, undefined, undefined]);
    g.tap('Leave cheat mode');
    eq(g.root.querySelector('textarea').value, 'Have the bailiff arrive tonight');
    ok(g.find('Do it'));
    g.tap('Cheat mode');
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
    g.tap('Cheat mode');
    await new Promise((r) => { addEventListener('popstate', () => setTimeout(r, 20), { once: true }); history.back(); });
    ok(g.app.play && g.find('Do it'));
    g.done();
  });
  test('Undo brings the direction back into cheat mode', async () => {
    const g = await appGame({ holdMs: 60000 });
    const calls = g.net.log.length;
    g.tap('Cheat mode');
    g.type('Mara is secretly my aunt');
    g.tap('Make it happen');
    g.tap('Undo');
    eq(g.root.querySelector('textarea').value, 'Mara is secretly my aunt');
    ok(g.find('Make it happen'));
    eq(g.net.log.length, calls);
    g.done();
  });
  test('an unsent direction is still a direction after a reload', async () => {
    const g = await appGame();
    g.tap('Cheat mode');
    g.type('Mara is secretly my aunt');
    g.app.close();
    g.root.remove();
    const again = await appGame({ storage: g.storage, start: false });
    const b = [...again.root.querySelectorAll('button')].find((x) => /^Continue/.test(x.textContent));
    b?.click();
    await until(() => again.app.play);
    eq(again.root.querySelector('.dock textarea').value, 'Mara is secretly my aunt');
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
      g.tap('Cheat mode');
      await g.send('Make it happen', 'Skip to the morning');
      g.tap('Take it back');
      eq(g.root.querySelector('.dock textarea').value, 'Skip to the morning');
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
    g.tap('Cheat mode');
    await g.send('Make it happen', 'Have the bailiff arrive tonight');
    const node = g.root.querySelector('.story .cheat');
    eq(node.textContent, 'Cheat mode Have the bailiff arrive tonight');
    ok(asText(g.app.play.engine.story).includes('[Cheat mode: Have the bailiff arrive tonight]'));
    g.done();
  });
  test('the switch and the cheat dock fit a 360-wide phone', async () => {
    const g = await appGame();
    g.root.style.width = '360px';
    g.tap('Cheat mode');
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
  const cheat = async (g, text) => { const n = g.net.log.length; await g.play('cheat', text); ok(!g.e.error, `${text}: ${g.e.error?.kind}`); eq(g.net.log.length - n, 3, `calls for ${text}`); return g.e.story.log.at(-1).blocks.map((b) => b.text).join(' '); };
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
    g.tap('Cheat mode');
    await g.send('Make it happen', 'A dragon eats the ferry');
    ok(g.root.querySelector('.error').textContent.includes("The scripted demo can't do that one"));
    g.tap('Take it back');
    eq(g.root.querySelector('.dock textarea').value, 'A dragon eats the ferry');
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
    ['do', 'look around'], ['do', 'look around again'], ['do', 'look at the ceiling'], ['do', 'look at the floor'], ['do', 'read the bills'], ['do', 'look at the back-room door'], ['do', 'go to the window'], ['do', 'go out into the yard'], ['do', 'go out to the yard'], ['do', 'stand by the stove'], ['do', 'sit on the bench'], ['do', 'eat the soup'],
    ['do', 'help with the carrots'], ['do', 'put two coins in the tin'], ['do', 'pick up the bread knife'], ['do', 'wait and listen'], ['do', 'nod to Oskar'], ['do', 'count my buttons'], ['do', 'hum'], ['do', 'hum more'],
    ['do', 'watch Mara closely'], ['do', 'study Oskar'], ['do', 'watch Mara to see if she is lying'], ['do', 'study Oskar again'], ['do', 'watch Mara'], ['do', 'watch her face'],
  ];
  test('a long evening runs without a single rewrite, retry or error', async () => {
    let n = 0;
    const g = await game({ roll: () => { n += 7; return (n % 20) + 1; } });
    for (const [kind, text] of LINES) {
      const calls = g.net.log.length;
      await g.play(kind, text);
      ok(!g.e.error && !g.e.story.turn, `"${text}" stopped: ${g.e.error?.kind} at ${g.e.story.turn?.stage}`);
      eq(g.net.log.length - calls, 4, `calls for "${text}"`);
    }
    eq(g.e.story.world.stepsDone, ['s1', 's2', 's3']);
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
          eq(g.net.log.length - calls, 4, 'calls');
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
    eq(world().npcs.map((n) => n.honest), [false, true]);
    const src = await (await fetch('../js/demo.js')).text();
    const lines = [...src.matchAll(/\b(W|B|MA|OA)\((?:'((?:[^'\\]|\\.)*)'|"([^"]*)")\)/g)];
    ok(lines.length > 80, `only ${lines.length} lines found`);
    const bad = lines.map((m) => [m[1], (m[2] ?? m[3]).replace(/\\'/g, "'")]).filter(([k, t]) => splitSentences(t).some((s) => sentenceProblem(s, { ...PC, kind: k === 'B' ? 'body' : 'narrator' })));
    eq(bad, []);
  });
  test('it says it is a scripted demo', async () => {
    const g = await appGame({ start: false });
    ok(g.root.textContent.includes('Scripted demo'));
    g.tap('Start now');
    await g.settled();
    ok(g.root.textContent.includes('Scripted demo'));
    g.done();
  });
  test('prompts are all there', () => eq(Object.keys(PROMPTS), Object.keys(SCHEMAS)));
});

await run();
