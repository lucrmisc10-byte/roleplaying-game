// Setup, one step per screen, and the key and model screens that Menu also uses.
import { ask } from '../calls.js';
import { DEMO_SETUP } from '../demo.js';
import { LENGTHS } from '../state.js';
import { behindOf, CHARACTERS, WORLDS } from '../templates.js';
import { button, field, h, uid } from './dom.js';
import { storiesList } from './menu.js';
import { ERRORS, priceText } from './words.js';

const BLANK = { name: '', body: '', skills: '', habits: '', past: '', world: '', style: '', keepOut: '', start: '', startTitle: '' };
const FIELDS = Object.keys(BLANK);
const textOf = (from, fields = FIELDS) => Object.fromEntries(fields.map((k) => [k, from[k] ?? '']));
/** The two things that can be ready-made, each on its own. */
const PARTS = {
  world: { fields: ['world', 'style', 'keepOut'], list: WORLDS },
  person: { fields: ['name', 'body', 'skills', 'habits', 'past'], list: CHARACTERS },
};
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

/** How much is written on a page. `pick` gets the chosen length. */
export function lengthChoice(current, pick) {
  const box = h('div', { class: 'sizes three', role: 'group', 'aria-label': 'How much is written' });
  const draw = (now) => box.replaceChildren(...Object.entries(LENGTHS).map(([id, l]) => button(l.label, () => { pick(id); draw(id); }, 'outlined', { 'aria-pressed': String(id === now) })));
  draw(LENGTHS[current] ? current : 'medium');
  return h('div', { class: 'field' }, h('p', { class: 'label' }, 'How much is written'), h('p', { class: 'hint' }, 'Short is a few paragraphs. Rich is a full page, and costs a little more.'), box);
}

export function createSetup(app, { message } = {}) {
  const saved = app.store.setup() || {};
  const draft = { ...BLANK, ...(app.demo && DEMO_SETUP), ...saved };
  // The past comes before the start, because the starts on offer are written from it.
  const steps = app.demo ? ['character', 'past', 'start', 'style'] : ['key', 'model', 'world', 'person', 'character', 'past', 'start', 'style'];
  let step = app.demo ? 'character' : !app.hasKey ? 'key' : !draft.model ? 'model' : 'world';
  // Drafts from when a start was a world and a character in one.
  if (draft.pick) { draft.picks = { world: draft.pick, person: draft.pick }; draft.kept = { world: draft.kept, person: draft.kept }; delete draft.pick; }
  for (const [part, { fields, list }] of Object.entries(PARTS)) { // made from a ready-made one that is gone: back to the player's own text, if there is any
    if (!draft.picks?.[part] || draft.picks[part] === 'own' || list.some((t) => t.id === draft.picks[part])) continue;
    draft.picks[part] = 'own';
    if (draft.kept?.[part]?.own) Object.assign(draft, textOf(draft.kept[part].own, fields));
  }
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
  const go = (s) => { asking?.abort(); step = s; keep(); draw(); };
  const next = () => go(steps[steps.indexOf(step) + 1]);

  // What is being written for each part: 'own' or a ready-made id. The text of the others waits in `kept`, so switching loses nothing.
  const picked = (part) => draft.picks?.[part] || 'own';
  const readyMade = (part) => PARTS[part].list.find((t) => t.id === picked(part));
  const original = (part, id) => textOf(PARTS[part].list.find((t) => t.id === id)?.text || BLANK, PARTS[part].fields);
  const textFor = (part, id) => textOf((id === picked(part) ? draft : draft.kept?.[part]?.[id]) || original(part, id), PARTS[part].fields);
  const changed = (part, id) => PARTS[part].fields.some((k) => textFor(part, id)[k] !== original(part, id)[k]);
  const pick = (part, id) => {
    const text = textFor(part, id);
    const now = textOf(draft, PARTS[part].fields);
    draft.kept = { ...draft.kept, [part]: { ...draft.kept?.[part], [picked(part)]: now } };
    draft.picks = { ...draft.picks, [part]: id };
    // A suggestion that belongs to another world doesn't come along. The player's own words do.
    if (part === 'world' && WORLDS.some((w) => w.id !== id && w.starts.some((s) => s.text === draft.start))) draft.start = draft.startTitle = '';
    Object.assign(draft, text);
    next();
  };
  const putBack = (part, id) => {
    if (id === picked(part)) Object.assign(draft, original(part, id));
    if (draft.kept?.[part]) delete draft.kept[part][id];
    go(part);
  };
  /** The choices for one part: the player's own first, then the ready-made ones. */
  const choices = (part, blank) => {
    const card = (id, title, about) => h('li', {},
      button([h('span', { class: 'start-title' }, title), h('span', { class: 'hint' }, about), part === 'world' && id !== 'own' && h('span', { class: 'hint extra' }, 'Has hidden plots and people')].filter(Boolean), () => pick(part, id), 'model', { 'aria-pressed': String(draft.picks?.[part] === id) }),
      id !== 'own' && changed(part, id) && h('p', { class: 'changed' }, 'You have changed this one. ', button('Put the original back', () => putBack(part, id))));
    const written = changed(part, 'own');
    const mine = part === 'person' && textFor(part, 'own').name.trim();
    return h('ul', { class: 'models' },
      card('own', written ? 'Carry on with your own' : 'Write your own', written ? mine || 'What you wrote is still here.' : blank),
      ...[...PARTS[part].list].sort((a, b) => (b.world === picked('world')) - (a.world === picked('world'))).map((t) => card(t.id, t.title, t.about))); // people from the chosen world come first
  };
  /** A ready-made character in another world still has a past from their own. */
  const elsewhere = () => {
    const who = readyMade('person');
    if (!who || who.world === picked('world') || draft.past !== who.text.past) return null;
    return h('p', { class: 'status' }, `The past written for ${who.title} is set in the world of ${WORLDS.find((w) => w.id === who.world).title}. You can change it on the next step.`);
  };

  const start = () => {
    asking?.abort();
    if (!draft.name.trim()) { go('character'); return; }
    const setup = { ...textOf(draft), length: draft.length || 'medium' };
    setup.name = setup.name.trim();
    if (!setup.startTitle) delete setup.startTitle;
    try { app.begin(setup, draft.model, { helper: draft.helper || null, behind: app.demo ? null : behindOf(picked('world')) }); } catch {
      warning.textContent = "This phone couldn't save the story, so it hasn't begun. Free some space, then try again.";
    }
  };
  const long = () => {
    const chars = FIELDS.reduce((n, k) => n + draft[k].length, 0);
    const room = app.demo ? Infinity : ((draft.model?.context || 32000) - 26000) * 3.5;
    return chars > room ? h('p', { class: 'status' }, 'This may be too long for this model. Shorten it, or pick another.') : null;
  };

  // Three starts made from this player's own text. One small call, asked for once per text, and never waited for.
  let asking = null;
  const offersKey = () => JSON.stringify(FIELDS.filter((k) => !['start', 'startTitle'].includes(k)).map((k) => draft[k]));
  function askForStarts(show) {
    const key = offersKey();
    if (draft.offers?.key === key) { show(draft.offers.list); return; }
    if (app.demo || !draft.model || !draft.name.trim() || !['past', 'world', 'body', 'skills'].some((k) => draft[k].trim())) return;
    asking?.abort();
    asking = new AbortController();
    const { signal } = asking;
    show(null);
    ask(app.client, 'starts', { setup: textOf(draft), model: draft.model, world: null, log: [], attempts: [], turn: null }, { signal })
      .then((list) => { if (!signal.aborted) { draft.offers = { key, list }; keep(); show(list); } })
      .catch(() => { if (!signal.aborted) show([]); }); // the other ways to start are on the screen already
  }

  function startScreen() {
    const own = bind(area(3), 'start');
    const cards = [];
    const mark = () => cards.forEach(([el, text]) => el.setAttribute('aria-pressed', String(draft.start.trim() === text)));
    own.addEventListener('input', () => { draft.startTitle = ''; keep(); mark(); }); // the player's own start has no title
    const card = ({ title, text }) => {
      const el = button([h('span', { class: 'start-title' }, title), text && h('span', { class: 'hint' }, text)],
        () => { draft.start = text; draft.startTitle = text && title; own.value = text; keep(); mark(); }, 'model');
      cards.push([el, text]);
      return h('li', {}, el);
    };
    const mine = h('div', { class: 'offers' });
    const world = readyMade('world');
    const body = app.demo
      ? [field('Where it starts', own, 'The demo always begins here.')]
      : [
        field('Where does it start?', own, 'Where the character is, when, and what is going on. What you write here is how it begins.'),
        h('ul', { class: 'models' }, card({ title: 'Let the gamemaster choose', text: '' })),
        mine,
        world && h('h2', {}, `Starts in ${world.title}`),
        world && h('ul', { class: 'models' }, world.starts.map(card)),
      ];
    askForStarts((list) => {
      if (list === null) mine.replaceChildren(h('p', { class: 'hint', role: 'status' }, 'Looking for starts that fit your character. You can go on without them.'));
      else mine.replaceChildren(...(list.length ? [h('h2', {}, `Starts for ${draft.name.trim()}`), h('ul', { class: 'models' }, list.map(card))] : []));
      mark();
    });
    mark();
    return ['Where does it start?', ...body,
      h('div', { class: 'pinned two' }, button('Style and length', next, 'outlined'), button('Begin', start, 'filled'))];
  }

  const screens = {
    start: startScreen,
    key: () => ['Your key', keyForm(app, () => go(draft.model ? 'world' : 'model')),
      h('p', { class: 'aside' }, h('a', { href: '?demo' }, 'Try it without a key'), ' in a short scripted demo.')],
    model: () => ['Choose a model', modelForm(app, draft.model, (m) => { draft.model = m; next(); })],
    world: () => ['Choose a world', choices('world', 'Your own place, time and rules.'),
      h('p', { class: 'hint' }, 'You pick your character next, and can change everything before you begin. The ready-made worlds are fan-made. The people who own them have nothing to do with this game.')],
    person: () => ['Choose a character', choices('person', 'Someone of your own.'),
      h('p', { class: 'hint' }, 'Any character can go into any world.')],
    character: () => {
      const name = bind(h('input', { type: 'text', autocomplete: 'off', maxlength: null }), 'name');
      const problem = h('p', { class: 'status', role: 'status' });
      const need = (then) => () => {
        if (draft.name.trim()) then();
        else { problem.textContent = 'Your character needs a name.'; name.focus(); }
      };
      return ['Your character',
        elsewhere(),
        field('Name', name),
        field('Body', bind(area(3), 'body'), 'Age, size, strength, injuries. This changes your chances.'),
        field('Skills', bind(area(3), 'skills'), 'What they are good at, and what they are not.'),
        field('Habits', bind(area(2), 'habits'), 'Anything other people might notice.'),
        problem,
        h('div', { class: 'pinned' }, button('Next', need(next), 'filled wide'))];
    },
    past: () => ['Their past, and the world',
      h('p', { class: 'hint' }, 'You can leave both empty. What you write here shapes the ways to begin on the next step, and people will come back to it later.'),
      field('Their past', bind(area(6), 'past'), 'Where they come from, who they left behind and why they are here. Leave out what you want to decide later.'),
      field('The world', bind(area(6), 'world'), 'Places, times, rules, names. The more you write, the more the story builds from it.'),
      h('div', { class: 'pinned' }, button('Next', next, 'filled wide'))],
    style: () => ['Style',
      field('Style and tone', bind(area(4), 'style'), 'For example: plain and dry, or slow and gothic.'),
      field('Things to avoid', bind(area(3), 'keepOut'), 'Anything you do not want in the story.'),
      lengthChoice(draft.length, (l) => { draft.length = l; keep(); }),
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
