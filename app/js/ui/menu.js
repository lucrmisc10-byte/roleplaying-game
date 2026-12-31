// The menu and everything it opens, in panels over the story.
import { asText } from '../state.js';
import { button, h, trapFocus } from './dom.js';
import { keyForm, lengthChoice, modelForm } from './setup.js';

const when = (t) => (t ? new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export function download(story) {
  const url = URL.createObjectURL(new Blob([asText(story)], { type: 'text/plain;charset=utf-8' }));
  const name = (story.title || 'story').replace(/[^\p{L}\p{N} -]+/gu, '').trim().slice(0, 60) || 'story';
  const a = h('a', { href: url, download: `${name}.txt` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Every saved story, to open or delete. Deleting asks first. */
export function storiesList(app, currentId) {
  const list = h('ul', { class: 'stories' });
  let asking = null;
  const draw = () => {
    const all = app.store.stories();
    list.replaceChildren(...(all.length ? all.map(item) : [h('li', {}, 'No stories yet.')]));
  };
  const item = (s) => {
    const title = s.broken ? 'A story that cannot be read' : `${s.name}: ${s.title || 'not begun yet'}`;
    if (asking === s.id) {
      const no = button('Keep it', () => { asking = null; draw(); }, 'outlined');
      queueMicrotask(() => no.focus());
      return h('li', { class: 'asking' }, h('p', {}, `Delete “${title}” for good? This can't be undone.`), h('div', { class: 'two' }, no,
        button('Delete', () => {
          asking = null;
          if (s.id === currentId) { app.abandon(s.id); return; }
          app.store.deleteStory(s.id);
          draw();
        }, 'danger')));
    }
    return h('li', {}, h('div', {}, h('p', { class: 'story-title' }, title),
      h('p', { class: 'hint' }, [s.id === currentId ? 'Open now' : when(s.updated), s.dead ? 'finished' : null].filter(Boolean).join(', '))),
    h('div', { class: 'two' }, !s.broken && s.id !== currentId && button('Open', () => app.openId(s.id), 'outlined', { 'aria-label': `Open ${title}` }),
      button('Delete', () => { asking = s.id; draw(); }, 'plain', { 'aria-label': `Delete ${title}` })));
  };
  draw();
  return list;
}

/** A panel over the story. `show` fills it; `to` is where its back button leads, or nothing to close it. */
export function createPanel(app, { host, behind, back }) {
  const box = h('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true' });
  const close = () => { app.back.set('menu', null); box.remove(); behind.forEach((x) => { x.inert = false; }); back(); };
  const show = (title, body, to, { focus = true } = {}) => {
    const heading = h('h1', { tabindex: '-1' }, title);
    box.setAttribute('aria-label', title);
    app.back.set('menu', to || close);
    box.replaceChildren(h('header', { class: 'bar' }, button(to ? 'Back' : 'Close', to || close, 'quiet'), h('span'), h('span')),
      h('main', { class: 'scroll' }, heading, ...[body].flat()));
    if (focus) heading.focus();
  };
  behind.forEach((x) => { x.inert = true; });
  host.append(box);
  trapFocus(box, () => close());
  return { box, show, close };
}

export function openMenu(app, engine, { host, behind, back, start = 'menu' }) {
  const { story } = engine;
  const { show, close } = createPanel(app, { host, behind, back });
  const row = (label, act) => h('li', {}, button(label, act, 'row'));

  function menu() {
    show('Menu', [h('ul', { class: 'menu' },
      row('Thoughts', thoughts),
      engine.story.world && row("Gamemaster's notes", () => { close(); app.openNotes('menu'); }),
      row('How much is written', length),
      row('Look', look),
      row('Stories', () => show('Stories', storiesList(app, story.id), menu)),
      row('New story', () => app.setup()),
      !app.demo && row('Change key', () => key(menu)),
      !app.demo && row('Change model', () => model(menu)),
      !app.demo && row('Helper model', () => helper(menu)),
      row('Text size', size),
      row('Download story as text', () => download(engine.story)),
      app.demo && h('li', {}, h('a', { class: 'row', href: './' }, 'Leave the demo'))),
    h('p', { class: 'hint' }, 'Stories save by themselves on this phone. Clearing browser data deletes them.')]);
  }
  function thoughts() {
    const list = engine.story.thoughts;
    show('Thoughts', list.length
      ? [h('p', { class: 'hint' }, 'Nobody in the story knows these.'), h('ol', { class: 'thoughts' }, list.map((t) => h('li', {}, t.text)))]
      : h('p', {}, `${story.setup.name} hasn't thought anything yet. Use Think it, and it will be kept here.`), menu);
  }
  function length() {
    const status = h('p', { class: 'status', role: 'status' });
    show('How much is written', [lengthChoice(engine.story.edits?.length || engine.story.setup.length, (l) => {
      status.textContent = engine.edit({ length: l }) ? 'It counts from the next page.' : "This phone couldn't save that.";
    }), status, app.demo && h('p', { class: 'hint' }, "The demo's pages were written in advance, so they stay as they are.")].filter(Boolean), menu);
  }
  function look() {
    const now = app.look();
    show('Look', h('div', { class: 'sizes', role: 'group', 'aria-label': 'Look' }, [['night', 'Night'], ['day', 'Day']]
      .map(([id, label]) => button(label, () => { app.look(id); look(); }, 'outlined', { 'aria-pressed': String(id === now) }))), menu);
  }
  function size() {
    const now = app.size();
    show('Text size', [h('div', { class: 'sizes', role: 'group', 'aria-label': 'Text size' }, [[16, 'Small'], [18, 'Normal'], [21, 'Large'], [25, 'Largest']]
      .map(([n, label]) => button(label, () => { app.size(n); size(); }, 'outlined', { 'aria-pressed': String(n === now) }))),
    h('p', { class: 'sample' }, 'Rain runs down the kitchen window.')], menu);
  }
  const resume = () => { close(); if (engine.story.turn && !engine.busy) engine.run(); };
  const key = (to) => show('Change key', keyForm(app, resume), to || close);
  const model = (to) => show('Change model', [h('p', { class: 'hint' }, `Now: ${engine.story.model?.name || 'none'}`), modelForm(app, engine.story.model, (m) => {
    engine.setModel(m);
    app.store.saveSetup({ ...(app.store.setup() || {}), model: m });
    resume();
  })], to || close);

  const helper = (to) => show('Helper model', [
    h('p', {}, 'A second model can do the small jobs: judging what you try, checking pages, keeping the journal. A cheap one saves money, and the main model still plays the people and tells the story.'),
    h('p', { class: 'hint' }, `Now: ${engine.story.helper?.name || 'the same model for everything'}`),
    engine.story.helper && button('Use the main model for everything', () => { setHelper(null); helper(to); }, 'outlined wide'),
    modelForm(app, engine.story.helper, (m) => { setHelper(m); resume(); }),
  ].filter(Boolean), to || close);
  function setHelper(m) {
    engine.setModel(m, { helper: true });
    app.store.saveSetup({ ...(app.store.setup() || {}), helper: m });
  }

  ({ menu, key, model })[start]();
  return close;
}
