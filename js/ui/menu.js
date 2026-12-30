// The menu and everything it opens, in panels over the story.
import { asText } from '../state.js';
import { button, h, trapFocus } from './dom.js';
import { keyForm, modelForm } from './setup.js';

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

export function openMenu(app, engine, { host, behind, back, start = 'menu' }) {
  const { story } = engine;
  const box = h('div', { class: 'panel', role: 'dialog', 'aria-modal': 'true' });
  const close = () => { app.back.set('menu', null); box.remove(); behind.forEach((x) => { x.inert = false; }); back(); };
  const show = (title, body, to) => {
    const heading = h('h1', { tabindex: '-1' }, title);
    box.setAttribute('aria-label', title);
    app.back.set('menu', to || close);
    box.replaceChildren(h('header', { class: 'bar' }, button(to ? 'Back' : 'Close', to || close, 'quiet'), h('span'), h('span')),
      h('main', { class: 'scroll' }, heading, ...[body].flat()));
    heading.focus();
  };
  const row = (label, act) => h('li', {}, button(label, act, 'row'));

  function menu() {
    show('Menu', [h('ul', { class: 'menu' },
      row('Thoughts', thoughts),
      row('Stories', () => show('Stories', storiesList(app, story.id), menu)),
      row('New story', () => app.setup()),
      !app.demo && row('Change key', () => key(menu)),
      !app.demo && row('Change model', () => model(menu)),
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

  behind.forEach((x) => { x.inert = true; });
  host.append(box);
  trapFocus(box, close);
  ({ menu, key, model })[start]();
  return close;
}
