// The gamemaster's notes: what the story hides. The player opens them on purpose, uncovers one thing at a time, and may change it.
// Nothing here is ever sent anywhere because it was looked at. Only a change counts, and only as something true about the world.
import { eventsToCome, sceneHolds } from '../plan.js';
import { labelOf, openThreads, personOf, placeOf } from '../world.js';
import { button, field, h } from './dom.js';
import { createPanel } from './menu.js';

export function openNotes(app, engine, options) {
  const { show, close } = createPanel(app, options);

  /** One secret: covered until tapped, then readable and open to change. `change` says which note it is, or is missing for one that can't be edited. */
  function secret(label, text, change) {
    if (!text?.trim()) return null;
    const box = h('div', { class: 'secret' });
    const covered = () => box.replaceChildren(button([h('span', { class: 'label' }, label), h('span', { class: 'hint' }, 'Tap to uncover')], open, 'cover', { 'aria-expanded': 'false' }));
    function open() {
      const edit = change && button('Change', editing, 'plain', { 'aria-label': `Change: ${label}` });
      box.replaceChildren(h('p', { class: 'label' }, label), h('p', {}, text), h('div', { class: 'two' }, button('Cover', () => { covered(); box.querySelector('button').focus(); }, 'plain', { 'aria-label': `Cover: ${label}` }), edit));
      box.querySelector('button').focus();
    }
    function editing() {
      const area = h('textarea', { rows: 4, value: text });
      const status = h('p', { class: 'status', role: 'status' });
      box.replaceChildren(field(label, area, 'What you write here is true from the next turn. Nobody in the story is told.'), status, h('div', { class: 'two' },
        button('Leave it', open, 'outlined'),
        button('Save', () => {
          if (!area.value.trim()) { status.textContent = 'Write something first.'; return; }
          if (!engine.note({ ...change, text: area.value })) { status.textContent = "It can't be changed while a page is being written, or this phone couldn't save it."; return; }
          text = area.value.trim();
          open();
        }, 'filled')));
      area.focus();
    }
    covered();
    return box;
  }
  /** A part that opens and closes, with how much is in it. */
  const fold = (title, items, { open = false, inner = false } = {}) => {
    const all = items.flat().filter(Boolean);
    return all.length ? h('details', { class: inner ? 'group inner' : 'group', open }, h('summary', {}, h('span', {}, title), h('span', { class: 'hint' }, `${all.length}`)), all) : null;
  };

  function warning() {
    show("Gamemaster's notes", [
      h('p', {}, 'These are spoilers: what people hide, what is really true, and where the story is heading.'),
      h('p', {}, 'Everything stays covered until you tap it. Looking changes nothing: nobody in the story learns that you know. You may also change what you find, because it is your story.'),
      h('div', { class: 'pinned two' }, button('Not now', close, 'outlined'), button('Open the notes', notes, 'filled')),
    ]);
  }
  function notes() {
    const { world: w, plan, behind, known } = engine.story;
    if (!w) { show("Gamemaster's notes", h('p', {}, 'There is nothing here yet.')); return; }
    const met = (n) => known.people[n.id];
    const people = [...w.npcs].sort((a, b) => (b.at === w.at) - (a.at === w.at) || (met(b)?.last ?? -1) - (met(a)?.last ?? -1)); // whoever is here comes first, strangers last
    const strangers = people.filter((n) => !met(n));
    const nameOf = (n) => (met(n) ? labelOf(n) : `Someone you haven't met, ${strangers.indexOf(n) + 1}`);
    const where = (n) => placeOf(w, n.at)?.name || 'Somewhere else';
    const person = (n) => fold(nameOf(n), [
      !met(n) && secret('Who they are', `${n.name}. ${n.look}`),
      [['What they hide just now', 'hidden'], ['What they mean to do', 'plan'], ['What they lie about', 'lie'], ['What really happened, as far as they know', 'truth'], ['What they want', 'wants'], ['What they keep to themselves', 'keeps'], ['Who they are to the others', 'ties']]
        .map(([label, key]) => secret(label, n[key], { kind: 'person', id: n.id, key })),
      secret('Where they are now', where(n)), secret('What they remember of you and the rest', n.remember.join('\n'))], { inner: true });
    const places = [...w.places].sort((a, b) => (b.id === w.at) - (a.id === w.at) || !!known.places[b.id] - !!known.places[a.id]);
    const unseen = places.filter((p) => !known.places[p.id]);
    const inPlace = (p) => w.npcs.filter((n) => n.at === p.id).map((n) => n.name).join(', ') || 'Nobody the story knows.';
    const knower = (f) => { const all = (f.known_by || []).map((x) => personOf(w, x)).filter(Boolean); return all.length === 1 && met(all[0]) ? `Something only ${labelOf(all[0])} knows` : all.length > 1 && all.every(met) ? `Something ${all.map(labelOf).join(' and ')} know` : null; };
    const facts = w.facts.filter((f) => !f.in_the_open);
    const unnamed = facts.filter((f) => !knower(f));
    const twins = (label, list, f) => { const same = list.filter((x) => knower(x) === label); return same.length > 1 ? `${label}, ${same.indexOf(f) + 1}` : label; };
    show("Gamemaster's notes", h('div', { class: 'journal' },
      h('p', { class: 'hint' }, 'Open a part, then tap a card to uncover it. The parts that matter most right now come first.'),
      plan ? fold('What is planned', [
        sceneHolds({ plan, world: w }) && secret('What this scene is for', [plan.scene.lands, ...plan.scene.presses.map((p) => `${p.who} wants ${p.wants}`), plan.scene.complicates, plan.scene.closes].filter(Boolean).join('\n')),
        eventsToCome(plan).map((e, i) => secret(i ? `After that, ${i}` : 'What comes next', e.what, { kind: 'event', id: e.id })),
        secret('Going on elsewhere now', plan.elsewhere.join('\n')),
        secret(`The question of chapter ${plan.chapter.n}`, `${plan.chapter.title}. ${plan.chapter.question}`),
        secret('What the story is about', plan.premise, { kind: 'plan', key: 'premise' }), secret('Where it is heading', plan.heading, { kind: 'plan', key: 'heading' }),
        secret('People and events not used yet', plan.fresh.join('\n\n'))], { open: true })
        : h('p', { class: 'entry' }, 'The plan is still being made.'),
      fold('What happens if nobody stops it', openThreads(w).map((t, i) => fold(t.main ? 'The main thread' : `Side thread ${i}`, [secret('What it is about', t.question),
        t.steps.filter((s) => !t.done.includes(s.id)).map((s) => secret(s.at, s.event, { kind: 'step', id: t.id, key: s.id }))], { inner: true }))),
      fold('People', people.map(person)),
      fold('Places', places.map((p) => (known.places[p.id] ? secret(`Who is at ${p.name} now`, inPlace(p)) : secret(`A place you haven't heard of, ${unseen.indexOf(p) + 1}`, `${p.name}. ${p.look}\nThere now: ${inPlace(p)}`)))),
      fold('The past, and what is really true', facts.map((f) => secret(knower(f) ? twins(knower(f), facts, f) : `A hidden truth, ${unnamed.indexOf(f) + 1}`, f.truth, { kind: 'fact', id: f.id }))),
      // What came with a ready-made world. The story picks from it, so not all of it will ever turn up.
      behind && fold('Behind this world', [secret('What is going on', behind.note, { kind: 'behind', key: 'note' }),
        fold('Its plots', (behind.plots || []).map((p, i) => secret(`Plot ${i + 1}`, p, { kind: 'behind', key: 'plot', id: i })), { inner: true }),
        fold('Its people', (behind.people || []).flatMap((p, i) => [secret(`Person ${i + 1}: who they are`, `${p.name}. ${p.look}\n${p.wants}`), secret(`Person ${i + 1}: what they hide`, p.hidden, { kind: 'behind', key: 'hidden', id: i })]), { inner: true })])));
  }
  warning();
  return close;
}
