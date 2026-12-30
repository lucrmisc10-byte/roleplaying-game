// Setup, one step per screen, and the key and model screens that Menu also uses.
import { DEMO_SETUP } from '../demo.js';
import { button, field, h, uid } from './dom.js';
import { storiesList } from './menu.js';
import { ERRORS, priceText } from './words.js';

const BLANK = { name: '', body: '', skills: '', habits: '', past: '', world: '', style: '', keepOut: '' };
const area = (rows, value) => h('textarea', { rows, value });

/** Ask for a key and check it. `done` is called once OpenRouter has accepted it. */
export function keyForm(app, done) {
  const input = h('input', { type: 'password', name: 'password', autocomplete: 'current-password', autocapitalize: 'off', spellcheck: 'false' });
  const remember = h('input', { type: 'checkbox', id: uid(), checked: app.remembersKey });
  const status = h('p', { class: 'status', role: 'status' });
  const check = h('button', { type: 'submit', class: 'filled wide' }, 'Check key');
  let busy = false;
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const value = input.value.trim();
      if (busy) return;
      if (!value) { status.textContent = 'Paste your key first.'; input.focus(); return; }
      busy = true;
      check.disabled = true;
      status.textContent = 'Checking…';
      try {
        const { left } = await app.tryKey(value);
        const kept = app.setKey(value, remember.checked);
        status.textContent = `The key works.${left === null ? '' : ` It has $${left.toFixed(2)} left to spend.`}${kept ? '' : " This phone couldn't keep it, so you will need it again next time."}`;
        done();
      } catch (err) {
        status.textContent = err.kind === 'badkey' ? "OpenRouter didn't accept this key." : err.kind === 'offline' ? ERRORS.offline[0] : "The key couldn't be checked just now. Try again in a moment.";
      } finally { busy = false; check.disabled = false; }
    },
  },
  // Lets a password manager file the key under a name.
  h('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'OpenRouter key', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', readonly: true }),
  field('OpenRouter key', input, 'It starts with sk-or. The key goes only to OpenRouter, and your credit pays for each turn. A spending limit on the key is a good idea.'),
  h('div', { class: 'check' }, remember, h('label', { for: remember.id }, 'Remember on this phone', h('span', { class: 'hint' }, 'Anyone using this phone could then spend the credit. Leave it off and a password manager can keep the key instead.'))),
  status, check);
  return form;
}

/** Choose a model. `done` gets the chosen one. */
export function modelForm(app, current, done) {
  const search = h('input', { type: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const status = h('p', { class: 'status', role: 'status' });
  const list = h('ul', { class: 'models' });
  const use = button('Use this model', () => chosen && done(chosen), 'filled wide', { disabled: true });
  let all = [];
  let chosen = current || null;
  const draw = () => {
    const terms = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = all.filter((m) => terms.every((t) => `${m.name} ${m.id}`.toLowerCase().includes(t)));
    list.replaceChildren(...found.slice(0, 40).map((m) => h('li', {}, button(
      [h('span', { class: 'model-name' }, m.name), h('span', { class: 'hint' }, priceText(m))],
      () => { chosen = m; draw(); }, 'model', { 'aria-pressed': String(chosen?.id === m.id) },
    ))));
    use.disabled = !all.some((m) => m.id === chosen?.id);
    status.textContent = !all.length ? '' : !found.length ? 'No model matches that.' : found.length > 40 ? `Showing 40 of ${found.length}. Type to narrow the list.` : `${found.length} models`;
  };
  const load = async () => {
    status.textContent = 'Getting the list…';
    try {
      all = await app.client.models();
      draw();
      if (!all.length) status.textContent = 'OpenRouter listed no models that can run this game.';
    } catch (e) {
      status.textContent = (ERRORS[e.kind] || ERRORS.unusable)[0].replace(' Nothing has happened in the story.', '').replace(' Your story is safe.', '');
      list.replaceChildren(h('li', {}, button('Try again', load, 'outlined wide')));
    }
  };
  search.addEventListener('input', draw);
  load();
  return h('div', { class: 'model-form' },
    field('Search', search, 'Dearer models usually play people better. Only models that can run this game are listed.'), status, list, h('div', { class: 'pinned' }, use));
}

export function createSetup(app, { message } = {}) {
  const saved = app.store.setup() || {};
  const draft = { ...BLANK, ...(app.demo && DEMO_SETUP), ...saved };
  const steps = app.demo ? ['character', 'past', 'style'] : ['key', 'model', 'character', 'past', 'style'];
  let step = app.demo || (app.hasKey && draft.model) ? 'character' : app.hasKey ? 'model' : 'key';
  let warned = false;
  const warning = h('p', { class: 'status', role: 'status' });

  const keep = () => {
    if (!app.store.saveSetup(draft) && !warned) {
      warned = true;
      warning.textContent = "This phone isn't saving what you type. Private browsing or full storage can cause that.";
    }
  };
  const bind = (el, name) => {
    el.value = draft[name];
    el.addEventListener('input', () => { draft[name] = el.value; keep(); });
    return el;
  };
  const go = (s) => { step = s; keep(); draw(); };
  const next = () => go(steps[steps.indexOf(step) + 1]);

  const start = () => {
    if (!draft.name.trim()) { go('character'); return; }
    const { model, ...text } = draft;
    const setup = Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'name' ? text[k].trim() : text[k]]));
    try { app.begin(setup, model); } catch {
      warning.textContent = "This phone couldn't save the story, so it hasn't begun. Free some space, then try again.";
    }
  };
  const long = () => {
    const chars = Object.keys(BLANK).reduce((n, k) => n + draft[k].length, 0);
    const room = app.demo ? Infinity : ((draft.model?.context || 32000) - 14000) * 3.5;
    return chars > room ? h('p', { class: 'status' }, 'This may be too long for this model. Shorten it, or pick another.') : null;
  };

  const screens = {
    key: () => ['Your key', keyForm(app, () => go(draft.model ? 'character' : 'model')),
      h('p', { class: 'aside' }, h('a', { href: '?demo' }, 'Try it without a key'), ' in a short scripted demo.')],
    model: () => ['Choose a model', modelForm(app, draft.model, (m) => { draft.model = m; next(); })],
    character: () => {
      const name = bind(h('input', { type: 'text', autocomplete: 'off', maxlength: null }), 'name');
      const problem = h('p', { class: 'status', role: 'status' });
      const need = (then) => () => {
        if (draft.name.trim()) then();
        else { problem.textContent = 'Your character needs a name.'; name.focus(); }
      };
      return ['Your character',
        field('Name', name),
        field('Body', bind(area(3), 'body'), 'Age, size, strength, injuries. This changes your chances.'),
        field('Skills', bind(area(3), 'skills'), 'What they are good at, and what they are not.'),
        field('Habits', bind(area(2), 'habits'), 'Anything other people might notice.'),
        problem,
        h('div', { class: 'pinned two' }, button('Start now', need(start), 'outlined'), button('Next', need(next), 'filled'))];
    },
    past: () => ['Past and world',
      field('Their past', bind(area(6), 'past'), 'Where they come from and why they are here. Leave out what you want to decide later.'),
      field('The world', bind(area(6), 'world'), 'Places, times, rules, names. The more you write, the more the story builds from it.'),
      h('div', { class: 'pinned' }, button('Next', next, 'filled wide'))],
    style: () => ['Style',
      field('Style and tone', bind(area(4), 'style'), 'For example: plain and dry, or slow and gothic.'),
      field('Things to avoid', bind(area(3), 'keepOut'), 'Anything you do not want in the story.'),
      long(),
      h('div', { class: 'pinned' }, button('Begin', start, 'filled wide'))],
  };

  function draw() {
    const at = steps.indexOf(step);
    const [title, ...body] = screens[step]();
    const heading = h('h1', { tabindex: '-1' }, title);
    const hasStories = app.store.stories().length > 0;
    app.show(h('div', { class: 'screen setup' },
      h('header', { class: 'bar' },
        at > 0 ? button('Back', () => go(steps[at - 1]), 'quiet') : h('span'),
        h('span', { class: 'hint' }, `Step ${at + 1} of ${steps.length}`),
        hasStories ? button('Stories', () => showStories(), 'quiet') : h('span')),
      app.demo && h('p', { class: 'demo-note' }, 'Scripted demo. The replies were written in advance and no AI is used. It was written for Ilse, so leave her as she is. ', h('a', { href: './' }, 'Leave the demo')),
      h('main', { class: 'scroll' }, message && h('p', { class: 'status' }, message), heading, ...body.filter(Boolean), warning)));
    message = null;
    app.back.set('setup', at > 0 ? () => go(steps[at - 1]) : null);
    heading.focus();
  }
  function showStories() {
    app.back.set('setup', draw);
    app.show(h('div', { class: 'screen setup' },
      h('header', { class: 'bar' }, button('Back', draw, 'quiet'), h('span'), h('span')),
      h('main', { class: 'scroll' }, h('h1', {}, 'Stories'), storiesList(app))));
  }
  draw();
}
