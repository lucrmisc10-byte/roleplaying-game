// The play screen. It draws what the engine holds and passes taps back; it decides nothing.
import { bandFor } from '../dice.js';
import { MAX_INPUT } from '../engine.js';
import { CHEAT_TAG, cheatText, playerWords } from '../state.js';
import { button, h, hidden } from './dom.js';
import { download, openMenu } from './menu.js';
import { rollSheet } from './sheet.js';
import { countText, ERRORS, HANDED_BACK, NOT_SENT, waiting } from './words.js';

export function createPlay(app, engine) {
  const { store } = app;
  const { id, setup } = engine.story;
  const { name } = setup;

  // ---- Pieces of the story ----

  const quoted = (text, marks = true) => (marks ? [h('b', { class: 'q' }, '“'), text, h('b', { class: 'q' }, '”')] : [text]);
  const said = (text) => { const w = playerWords(text); return quoted(w.text, w.marks); };
  const blockNode = (b) => {
    if (b.kind === 'npc') return h('p', { class: 'npc' }, h('b', { class: 'who' }, b.name), ' ', h('span', {}, quoted(b.text)));
    if (b.kind === 'body') return h('p', { class: 'body' }, h('span', { class: 'tag' }, 'Body'), ' ', h('em', {}, b.text));
    return h('p', { class: 'narrator' }, b.text);
  };
  const inputNode = (i) => {
    if (i.kind === 'cheat') return h('p', { class: 'pc cheat' }, h('span', { class: 'tag' }, 'Cheat mode'), ' ', i.text);
    return i.kind === 'say'
      ? h('p', { class: 'pc say' }, hidden(`${name} says: `), said(i.text))
      : h('p', { class: 'pc do' }, hidden(`${name} does: `), i.text);
  };
  const rollNode = (n, label) => h('p', { class: 'rolled' }, h('b', {}, `${n}:`), ` ${label}`);
  const thoughtNode = (t) => h('section', { class: 'think' }, h('p', { class: 'thought' }, t.text), h('p', { class: 'hint' }, 'Nobody in the story knows'));
  const turnNode = (t) => h('section', { class: 'turn' },
    t.input && inputNode(t.input), t.roll && rollNode(t.roll.n, t.roll.label), t.blocks.map(blockNode));

  // ---- The screen ----

  const place = h('p', { class: 'place' });
  const menuButton = button('Menu', () => menu(), 'quiet');
  const cheatButton = button('Cheat mode', () => { setCheat(!cheating); text.focus(); }, 'quiet cheat-switch', { 'aria-pressed': 'false' });
  const header = h('header', { class: 'bar' }, place, cheatButton, menuButton);
  const story = h('main', { class: 'story', tabindex: '-1', 'aria-label': 'Story' });
  const announce = h('div', { class: 'sr', role: 'status' });
  const notice = h('p', { class: 'notice', role: 'status' });
  const text = h('textarea', { rows: 2, enterkeyhint: 'enter' });
  const think = button('Think it', () => send('think'), 'think-it');
  const act = button('Do it', () => send('do'), 'outlined');
  const say = button('Say it', () => send('say'), 'filled');
  const undoBox = h('div', { class: 'undo', hidden: true }, button('Undo', () => undo(), 'outlined wide'));
  const count = h('p', { class: 'count', role: 'status' });
  const buttons = h('div', { class: 'buttons' }, think, h('span', { class: 'gap' }), act, say);
  const makeIt = button('Make it happen', () => send('cheat'), 'filled');
  const cheatLabel = h('p', { class: 'cheat-label', hidden: true }, 'Tell the gamemaster what should happen');
  const cheatButtons = h('div', { class: 'buttons cheat-buttons', hidden: true }, button('Leave cheat mode', () => { setCheat(false); text.focus(); }, 'outlined'), makeIt);
  const dock = h('div', { class: 'dock' }, undoBox, notice, cheatLabel, text, count, buttons, cheatButtons);
  const ending = h('div', { class: 'dock ended', hidden: true },
    button('Read from the start', () => { story.scrollTo({ top: 0 }); story.focus(); }, 'outlined'), button('New story', () => app.setup(), 'filled'));
  const bar = button('Back to the roll', () => openSheet(), 'filled wide');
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
  let inMenu = false;
  let cheating = false;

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
    let top = story.scrollTop + node.getBoundingClientRect().top - story.getBoundingClientRect().top - 12;
    const own = node.querySelector('.pc');
    const room = story.clientHeight;
    if (own && own.offsetHeight > room * 0.4) top += own.offsetHeight - room * 0.3; // a very long one: show its end, and what came of it
    story.scrollTo({ top });
  };

  function errorNode(error) {
    const [message, actions] = ERRORS[error.kind] || ERRORS.unusable;
    const roll = engine.story.turn?.roll;
    const lost = ['gone', 'stale'].includes(error.kind);
    const more = lost ? [] : engine.canTakeBack ? ['takeBack'] : engine.story.turn?.stage === 'world' ? ['setup'] : [];
    const make = {
      again: () => button('Try again', () => engine.run(), 'filled'),
      key: () => button(error.kind === 'nokey' ? 'Enter key' : 'Change key', () => menu('key'), 'filled'),
      model: () => button('Change model', () => menu('model'), 'outlined'),
      credit: () => h('a', { class: 'outlined', href: 'https://openrouter.ai/settings/credits', target: '_blank', rel: 'noopener noreferrer' }, 'Open OpenRouter'),
      download: () => button('Download story as text', () => download(engine.story), 'outlined'),
      setup: () => button('Back to setup', () => app.abandon(id), 'outlined'),
      takeBack: () => button('Take it back', () => engine.takeBack(), 'outlined'),
      fresh: () => button('New story', () => app.setup(), 'filled'),
      reload: () => button('Open the latest', () => app.openId(id), 'filled'),
    };
    return h('div', { class: 'error', role: 'alert' }, h('p', {}, message, roll?.shown ? ` You still rolled ${roll.n}.` : ''),
      h('div', { class: 'two' }, [...actions, ...more].filter((a) => !app.demo || !['key', 'model', 'credit'].includes(a)).map((a) => make[a]())));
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
    if (engine.error?.giveBack) {
      putBack(engine.error.giveBack);
      delete engine.error.giveBack;
      if (engine.error.kind === 'storage') { notice.textContent = NOT_SENT; engine.clearError(); } else render();
      return;
    }
    if (s.returned) notice.textContent = HANDED_BACK[s.returned.code]?.(name) || '';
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
    undoBox.hidden = !engine.held;
    const length = text.value.trim().length;
    count.textContent = countText(length, MAX_INPUT, cheating ? 'send in one go' : undefined);
    think.disabled = !engine.open || !length;
    act.disabled = think.disabled || length > MAX_INPUT;
    say.disabled = act.disabled;
    makeIt.disabled = act.disabled;
    cheatButton.hidden = !s.world || s.dead;
    cheatButton.disabled = engine.waitingForRoll;
  }

  /** The dock changes into a line to the gamemaster and back. Whatever is typed stays. */
  function setCheat(on) {
    cheating = on;
    dock.classList.toggle('cheating', on);
    cheatLabel.hidden = !on;
    cheatButtons.hidden = !on;
    buttons.hidden = on;
    cheatButton.setAttribute('aria-pressed', String(on));
    text.setAttribute('aria-label', on ? 'Cheat mode: what should happen' : `What ${name} says, does or thinks`);
    text.placeholder = on ? 'Skip to the morning. Have someone arrive.' : `What does ${name} say, do or think?`;
    app.back.set('cheat', on ? () => setCheat(false) : null);
    saveDraft();
    grow();
    drawDock();
  }

  function drawRoll() {
    if (inMenu) return; // it can wait until the menu closes
    if (engine.waitingForRoll && !small && !sheet) {
      const { turn } = engine.story;
      sheet = rollSheet({
        title: playerWords(turn.input.text).text, roll: turn.roll, cost: turn.cost, spinMs: app.spinMs,
        onRoll() {
          revealing = true;
          app.back.set('roll', () => {}); // the die is in the air; there is nothing to close
          const n = engine.tapRoll();
          if (n === null) { revealing = false; closeSheet(); render(); }
          return n;
        },
        onShrink: shrinkSheet,
        onDone() { if (closed) return; revealing = false; closeSheet(); render(); story.focus({ preventScroll: true }); },
      });
      behind.forEach((x) => { x.inert = true; });
      screen.append(sheet);
      sheet.querySelector('h2').focus();
      app.back.set('roll', shrinkSheet);
    } else if (!engine.waitingForRoll) {
      small = false;
      app.back.set('roll', null);
      if (sheet) closeSheet();
    }
  }
  function openSheet() { small = false; render(); }
  function shrinkSheet() {
    closeSheet();
    small = true;
    render();
    bar.focus();
    app.back.set('roll', openSheet);
  }
  function closeSheet() {
    sheet?.remove();
    sheet = null;
    behind.forEach((x) => { x.inert = false; });
  }

  // ---- The player ----

  function putBack(input) {
    text.value = [input.text, text.value].filter((x) => x.trim()).join('\n');
    if (input.kind === 'cheat' && !cheating) setCheat(true);
    grow();
    saveDraft();
  }
  let draftTimer = null;
  function saveDraft() {
    clearTimeout(draftTimer);
    if (closed) return;
    const words = [engine.held?.text, text.value].filter(Boolean).join('\n');
    // The tag keeps a cheat a cheat after a reload, so its secrets can't be sent as something the PC does.
    store.saveDraft(id, words && (cheating || engine.held?.kind === 'cheat') ? CHEAT_TAG + words : words);
  }
  function grow() {
    text.style.height = 'auto';
    text.style.height = `${text.scrollHeight + 4}px`;
  }
  function send(kind) {
    const words = text.value;
    if (['say', 'do'].includes(kind) && cheatText(words) === '') { // only the tag: they want the mode
      text.value = '';
      setCheat(true);
      return;
    }
    if (kind === 'think') {
      pinned = false; // a thought is added below what is being read
      if (engine.think(words)) {
        text.value = '';
        story.lastElementChild.scrollIntoView({ block: 'nearest' });
        notice.textContent = '';
      } else if (engine.error?.kind === 'storage') { notice.textContent = NOT_SENT; engine.clearError(); }
    } else if (engine.submit(kind, words)) {
      text.value = '';
      if (cheating) setCheat(false); // once, then back to normal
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
    const input = engine.undo();
    if (input) { putBack(input); drawDock(); text.focus(); }
  }
  function menu(start) {
    inMenu = true;
    openMenu(app, engine, { host: screen, behind, start, back: () => { inMenu = false; render(); menuButton.focus(); } });
  }

  text.addEventListener('input', () => { grow(); drawDock(); clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 250); });
  for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) story.addEventListener(e, () => { pinned = false; }, { passive: true });
  const resized = new ResizeObserver(() => { if (pinned) toTop(story.lastElementChild); });
  resized.observe(story);
  addEventListener('pagehide', saveDraft);
  const draft = store.draft(id);
  const direction = cheatText(draft);
  text.value = direction ?? draft;
  setCheat(direction !== null);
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
