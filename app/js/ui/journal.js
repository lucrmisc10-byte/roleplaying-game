// The journal: everything the player's character has met, seen and been told, and the lore the player wrote.
// It reads only `known`, `notes`, `now`, `chapters`, the finished turns and the setup. None of them ever hold a secret.
import { isTyped, linesOf, nearKnown, notesOn, summedUpTo } from '../memory.js';
import { playerWords } from '../state.js';
import { button, field, h } from './dom.js';
import { createPanel } from './menu.js';

const TABS = [['you', 'You'], ['people', 'People'], ['places', 'Places'], ['story', 'Story'], ['world', 'World']];
const quoted = (text) => `“${text}”`;
const typedWords = (text) => { const w = playerWords(text); return w.marks ? quoted(w.text) : w.text; };

export function openJournal(app, engine, options) {
  const { show, close } = createPanel(app, options);
  const facts = (rows) => h('dl', { class: 'facts' }, rows.filter(([, v]) => v?.length).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
  const list = (items) => items.length > 0 && h('ul', { class: 'notes' }, items.map((x) => h('li', {}, x)));

  const tabs = {
    you() {
      const { setup, known, now: standing } = engine.story;
      const now = known.you;
      const things = [...(standing?.things || [])].reverse();
      return [h('h2', {}, setup.name), facts([
        ['Looks', now?.look], ['Now', now?.condition], ['Carries', now?.items.join(', ')], ['Where', [now?.place, now?.time].filter(Boolean).join(', ')],
        ['Body', setup.body], ['Skills', setup.skills], ['Habits', setup.habits], ['Past', setup.past],
      ]), engine.story.notes.vows?.length > 0 && h('section', { class: 'entry' }, h('h2', {}, 'Your word'), list(engine.story.notes.vows.map((v) => v.text))),
      things.length > 0 && h('section', { class: 'entry' }, h('h2', {}, 'Things that matter'),
        h('ul', { class: 'notes' }, things.map((t) => h('li', {}, h('b', {}, t.name), `: ${[t.state, t.where].filter(Boolean).join('; ') || 'seen'}`))))].filter(Boolean);
    },
    people() {
      const { known } = engine.story;
      const all = Object.entries(known.people).sort(([, a], [, b]) => b.last - a.last);
      if (!all.length) return [h('p', {}, 'Nobody yet.')];
      return all.map(([id, k]) => {
        const lines = linesOf(engine.story, id);
        return h('section', { class: 'entry' }, h('h2', {}, k.name), h('p', {}, k.look),
          k.place && h('p', { class: 'hint' }, `Last seen: ${k.place}${k.time ? `, ${k.time}` : ''}`),
          list(notesOn(engine.story, id)),
          lines.length > 0 && [h('p', { class: 'hint' }, 'Said lately'), list(lines.map(quoted))]);
      });
    },
    places() {
      const { known, notes, world, now } = engine.story;
      const all = Object.entries(known.places).sort(([, a], [, b]) => b.seen - a.seen);
      const at = known.you?.at;
      return all.map(([id, k]) => {
        const near = world ? nearKnown(engine.story, id) : [];
        return h('section', { class: 'entry' }, h('h2', {}, k.name),
          h('p', { class: 'hint' }, id === at ? 'You are here' : k.seen ? `Last visit: ${k.time || 'earlier'}` : "Heard of. You haven't been there."),
          k.look && h('p', {}, k.look), now?.places?.[id] && h('p', {}, h('b', {}, 'Since then: '), now.places[id]), list(notes.places[id] || []),
          near.length > 0 && h('p', { class: 'hint' }, `Near: ${near.join('; ')}`));
      });
    },
    story() {
      const { chapters, log } = engine.story;
      const recent = log.slice(summedUpTo(engine.story));
      const line = (t) => {
        const did = t.input && isTyped(t.input) ? `You ${t.input.kind === 'say' ? 'said' : 'typed'}: ${typedWords(t.input.text)}` : null;
        // One line on what came of it. Until that is there, the end of the page says more than its beginning.
        const end = t.gist ? null : t.blocks.findLast((b) => b.kind !== 'body') || t.blocks[0];
        return h('li', {}, did && h('p', {}, h('b', {}, did)), t.roll && h('p', {}, t.roll.label), t.gist ? h('p', {}, t.gist) : end && h('p', {}, end.kind === 'npc' ? `${end.name}: ${quoted(end.text)}` : end.text));
      };
      return [
        ...chapters.map((c) => h('section', { class: 'entry' }, h('h2', {}, c.when || `Turns ${c.from + 1} to ${c.to}`), h('p', {}, c.summary), list(c.matters))),
        recent.length > 0 && h('section', { class: 'entry' }, h('h2', {}, chapters.length ? 'Since then' : 'So far'), h('ol', { class: 'recent' }, recent.map(line))),
      ].filter(Boolean);
    },
    world() {
      const { setup, edits } = engine.story;
      const now = { ...setup, ...edits };
      const area = (rows, value) => h('textarea', { rows, value });
      const world = area(10, now.world);
      const style = area(4, now.style);
      const keepOut = area(3, now.keepOut);
      const status = h('p', { class: 'status', role: 'status' });
      [world, style, keepOut].forEach((x) => x.addEventListener('input', () => { status.textContent = ''; }));
      return [
        h('p', { class: 'hint' }, app.demo ? 'In the demo, changes here are kept but the scripted replies ignore them.' : 'You can change this while you play. It counts from the next turn.'),
        field('The world', world), field('Style and tone', style), field('Things to avoid', keepOut), status,
        h('div', { class: 'pinned' }, button('Save changes', () => {
          status.textContent = engine.edit({ world: world.value, style: style.value, keepOut: keepOut.value })
            ? 'Saved. It counts from the next turn.' : "This phone couldn't save that. Free some space, then try again.";
        }, 'filled wide')),
      ];
    },
  };

  function open(id, focus) {
    const nav = h('nav', { class: 'tabs', 'aria-label': 'Journal' }, TABS.map(([key, label]) => button(label, () => open(key, false), 'tab', { 'aria-pressed': String(key === id) })));
    show('Journal', [nav, h('div', { class: 'journal' }, tabs[id]()),
      h('p', { class: 'aside' }, 'The journal holds what your character has seen and been told. ', button("Open the gamemaster's notes", () => { close(); app.openNotes('journal'); }), ' for the rest. They are full of spoilers.')], null, { focus });
    if (!focus) nav.querySelector('[aria-pressed="true"]').focus();
  }
  open('you', true);
  return close;
}
