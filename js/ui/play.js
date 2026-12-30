// The play screen. It draws what the engine holds and passes taps back; it decides nothing.
import { bandFor } from '../dice.js';
import { button, h, hidden } from './dom.js';
import { download, openMenu } from './menu.js';
import { rollSheet } from './sheet.js';
import { ERRORS, HANDED_BACK, NOT_SENT, waiting } from './words.js';

const strip = (s) => s.replace(/^\s*["“”]([^"“”]*)["“”]\s*$/, '$1');

export function createPlay(app, engine) {
  const { store } = app;
  const { id, setup } = engine.story;
  const { name } = setup;

  // ---- Pieces of the story ----

  const quoted = (text) => [h('b', { class: 'q' }, '“'), text, h('b', { class: 'q' }, '”')];
  const blockNode = (b) => {
    if (b.kind === 'npc') return h('p', { class: 'npc' }, h('b', { class: 'who' }, b.name), ' ', h('span', {}, quoted(b.text)));
    if (b.kind === 'body') return h('p', { class: 'body' }, h('span', { class: 'tag' }, 'Body'), ' ', h('em', {}, b.text));
    return h('p', { class: 'narrator' }, b.text);
  };
  const inputNode = (i) => (i.kind === 'say'
    ? h('p', { class: 'pc say' }, hidden(`${name} says: `), quoted(strip(i.text)))
    : h('p', { class: 'pc do' }, hidden(`${name} does: `), i.text));
  const rollNode = (n, label) => h('p', { class: 'rolled' }, h('b', {}, `${n}:`), ` ${label}`);
  const thoughtNode = (t) => h('section', { class: 'think' }, h('p', { class: 'thought' }, t.text), h('p', { class: 'hint' }, 'Nobody in the story knows'));
  const turnNode = (t) => h('section', { class: 'turn' },
    t.input && inputNode(t.input), t.roll && rollNode(t.roll.n, t.roll.label), t.blocks.map(blockNode));

  // ---- The screen ----

  const place = h('p', { class: 'place' });
  const menuButton = button('Menu', () => menu(), 'quiet');
  const header = h('header', { class: 'bar' }, place, menuButton);
  const story = h('main', { class: 'story', tabindex: '-1', 'aria-label': 'Story' });
  const announce = h('div', { class: 'sr', role: 'status' });
  const notice = h('p', { class: 'notice', role: 'status' });
  const text = h('textarea', { rows: 2, 'aria-label': `What ${name} says, does or thinks`, placeholder: `What does ${name} say, do or think?`, value: store.draft(id), enterkeyhint: 'enter' });
  const think = button('Think it', () => send('think'), 'think-it');
  const act = button('Do it', () => send('do'), 'outlined');
  const say = button('Say it', () => send('say'), 'filled');
  const dock = h('div', { class: 'dock' }, notice, text, h('div', { class: 'buttons' }, think, h('span', { class: 'gap' }), act, say));
  const ending = h('div', { class: 'dock ended', hidden: true },
    button('Read from the start', () => { story.scrollTo({ top: 0 }); story.focus(); }, 'outlined'), button('New story', () => app.setup(), 'filled'));
  const bar = button('Roll waiting', () => { small = false; render(); }, 'filled wide');
  const barBox = h('div', { class: 'dock', hidden: true }, bar);
  const screen = h('div', { class: 'screen play' }, header,
    app.demo && h('p', { class: 'demo-note' }, 'Scripted demo. Replies are written in advance.'), story, dock, barBox, ending, announce);
  const behind = [header, story, dock, barBox, ending];
  app.show(screen);

  // ---- Drawing ----

  let drawn = 0; // finished pieces already on the page
  let turnsSeen = engine.story.log.length;
  let live = null;
  let sheet = null;
  let small = false;
  let revealing = false;
  let pinned = true; // false once the player scrolls away by hand
  let clock = null;
  let closed = false;

  const pieces = () => {
    const s = engine.story;
    const out = [];
    for (let i = 0; i <= s.log.length; i += 1) {
      s.thoughts.filter((t) => t.after === i).forEach((t) => out.push(() => thoughtNode(t)));
      if (s.log[i]) out.push(() => turnNode(s.log[i]));
    }
    return out;
  };
  const toTop = (node) => {
    if (!node) return;
    const top = story.scrollTop + node.getBoundingClientRect().top - story.getBoundingClientRect().top - 12;
    story.scrollTo({ top });
  };

  function errorNode(error) {
    const [message, actions] = ERRORS[error.kind] || ERRORS.unusable;
    const roll = engine.story.turn?.roll;
    const make = {
      again: () => button('Try again', () => engine.run(), 'filled'),
      key: () => button(error.kind === 'nokey' ? 'Enter key' : 'Change key', () => menu('key'), 'filled'),
      model: () => button('Change model', () => menu('model'), 'outlined'),
      credit: () => h('a', { class: 'outlined', href: 'https://openrouter.ai/settings/credits', target: '_blank', rel: 'noopener noreferrer' }, 'Open OpenRouter'),
      download: () => button('Download story as text', () => download(engine.story), 'outlined'),
      reload: () => button('Open the latest', () => app.openId(id), 'filled'),
    };
    return h('div', { class: 'error', role: 'alert' }, h('p', {}, message, roll?.shown ? ` Your ${roll.n} stands.` : ''),
      h('div', { class: 'two' }, actions.filter((a) => !app.demo || !['key', 'model', 'credit'].includes(a)).map((a) => make[a]())));
  }

  function waitingNode() {
    const line = h('p', { class: 'waiting' });
    const stop = button('Stop waiting', () => engine.stop(), 'outlined');
    const tick = () => {
      const ms = Date.now() - engine.since;
      line.textContent = waiting(ms);
      stop.hidden = ms < 40000;
    };
    tick();
    clock = setInterval(tick, 500);
    return h('div', { class: 'wait' }, line, stop);
  }

  function liveNode() {
    const { turn } = engine.story;
    const input = engine.held || turn?.input;
    const error = engine.error?.giveBack ? null : engine.error;
    if (!input && !turn && !error && !engine.busy) return null;
    const roll = turn?.roll?.shown ? turn.roll : null;
    return h('section', { class: 'turn live' },
      input && inputNode(input),
      engine.held && h('div', { class: 'undo' }, button('Undo', undo, 'outlined')),
      roll && rollNode(roll.n, bandFor(roll.bands, roll.n).label),
      engine.busy ? waitingNode() : error ? errorNode(error) : null);
  }

  function render() {
    if (closed || revealing) return;
    const s = engine.story;
    const keepAt = story.scrollTop;
    const first = drawn === 0;
    clearInterval(clock);
    place.textContent = s.world?.place.name || 'New story';
    const all = pieces();
    const added = all.slice(drawn).map((make) => make());
    live?.remove();
    live = liveNode();
    story.append(...added, ...(live ? [live] : []));
    if (s.dead && !story.querySelector('.died')) story.lastElementChild.append(h('p', { class: 'died' }, `${name} died here.`));
    drawn = all.length;
    if (first || pinned) toTop(story.lastElementChild);
    else story.scrollTop = keepAt;

    if (s.log.length > turnsSeen) {
      turnsSeen = s.log.length;
      const t = s.log.at(-1);
      announce.textContent = [...t.blocks.map((b) => (b.kind === 'npc' ? `${b.name}: ${b.text}` : b.text)), s.dead ? `${name} died here.` : ''].join(' ');
      if (t.id === 0 && !t.input) app.store.saveSetup({ model: s.model?.id === 'demo' ? undefined : s.model }); // the opening worked, so the setup drafts have done their job
    }

    const back = engine.takeReturned();
    if (back !== null) putBack(back);
    if (engine.error?.giveBack) { putBack(engine.error.giveBack); delete engine.error.giveBack; notice.textContent = NOT_SENT; engine.clearError(); return; }
    if (s.returned) notice.textContent = HANDED_BACK[s.returned.code](name);
    else if (engine.held || s.turn) notice.textContent = '';
    if (!engine.held && s.turn?.input) saveDraft(); // the sent words now live in the story, so the draft can let go of them

    drawRoll();
    drawDock();
  }

  function drawDock() {
    const s = engine.story;
    const rolling = !!sheet || (engine.waitingForRoll && small);
    dock.hidden = s.dead || (rolling && small);
    ending.hidden = !s.dead;
    barBox.hidden = !(engine.waitingForRoll && small);
    const off = !engine.open || !text.value.trim();
    for (const b of [think, act, say]) b.disabled = off;
  }

  function drawRoll() {
    if (engine.waitingForRoll && !small && !sheet) {
      const { turn } = engine.story;
      sheet = rollSheet({
        title: strip(turn.input.text), roll: turn.roll, cost: turn.cost, spinMs: app.spinMs,
        onRoll() {
          revealing = true;
          const n = engine.tapRoll();
          if (n === null) { revealing = false; closeSheet(); render(); }
          return n;
        },
        onShrink() { closeSheet(); small = true; render(); bar.focus(); },
        onDone() { if (closed) return; revealing = false; closeSheet(); render(); story.focus({ preventScroll: true }); },
      });
      behind.forEach((x) => { x.inert = true; });
      screen.append(sheet);
      sheet.querySelector('h2').focus();
    } else if (!engine.waitingForRoll) {
      small = false;
      if (sheet) closeSheet();
    }
  }
  function closeSheet() {
    sheet?.remove();
    sheet = null;
    behind.forEach((x) => { x.inert = false; });
  }

  // ---- The player ----

  function putBack(words) {
    text.value = [words, text.value].filter((x) => x.trim()).join('\n');
    grow();
    saveDraft();
  }
  let draftTimer = null;
  function saveDraft() {
    clearTimeout(draftTimer);
    if (!closed) store.saveDraft(id, [engine.held?.text, text.value].filter(Boolean).join('\n'));
  }
  function grow() {
    text.style.height = 'auto';
    text.style.height = `${text.scrollHeight + 4}px`;
  }
  function send(kind) {
    const words = text.value;
    if (kind === 'think') {
      pinned = false; // a thought is added below what is being read
      if (engine.think(words)) {
        text.value = '';
        story.lastElementChild.scrollIntoView({ block: 'nearest' });
        notice.textContent = '';
      } else if (engine.error) { notice.textContent = NOT_SENT; engine.clearError(); }
    } else if (engine.submit(kind, words)) {
      text.value = '';
      notice.textContent = '';
      pinned = true;
      text.blur();
      toTop(live);
    }
    grow();
    saveDraft();
    drawDock();
  }
  function undo() {
    const words = engine.undo();
    if (words !== null) { putBack(words); drawDock(); text.focus(); }
  }
  function menu(start) {
    openMenu(app, engine, { host: screen, behind, start, back: () => { render(); menuButton.focus(); } });
  }

  text.addEventListener('input', () => { grow(); drawDock(); clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 250); });
  for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) story.addEventListener(e, () => { pinned = false; }, { passive: true });
  const resized = new ResizeObserver(() => { if (pinned) toTop(story.lastElementChild); });
  resized.observe(story);
  addEventListener('pagehide', saveDraft);
  queueMicrotask(grow);

  return {
    render,
    engine,
    close() {
      saveDraft();
      closed = true;
      clearInterval(clock);
      resized.disconnect();
      removeEventListener('pagehide', saveDraft);
      engine.close();
    },
  };
}
