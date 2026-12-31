// The play screen. It draws what the engine holds and passes taps back; it decides nothing.
import { bandFor } from '../dice.js';
import { MAX_INPUT } from '../engine.js';
import { CHEAT_TAG, cheatText, playerWords } from '../state.js';
import { here } from '../world.js';
import { button, field, h, hidden } from './dom.js';
import { isTyped } from '../memory.js';
import { openJournal } from './journal.js';
import { download, openMenu } from './menu.js';
import { openNotes } from './notes.js';
import { rollSheet } from './sheet.js';
import { countText, ERRORS, HANDED_BACK, NOT_SENT, OPENING_STEPS, waiting } from './words.js';

export function createPlay(app, engine) {
  const { store } = app;
  const { id, setup } = engine.story;
  const { name } = setup;

  // ---- Pieces of the story ----

  const quoted = (text, marks = true) => (marks ? [h('b', { class: 'q' }, '“'), text, h('b', { class: 'q' }, '”')] : [text]);
  const said = (text) => { const w = playerWords(text); return quoted(w.text, w.marks); };
  const blockNode = (b, i, all) => {
    const goesOn = i > 0 && all[i - 1].kind === 'npc' && all[i - 1].name === b.name; // one name for one person's lines in a row
    if (b.kind === 'npc') return h('p', { class: 'npc' }, !goesOn && h('b', { class: 'who' }, b.name), ' ', h('span', {}, quoted(b.text)));
    if (b.kind === 'body') return h('p', { class: 'body' }, h('span', { class: 'tag' }, 'Body'), ' ', h('em', {}, b.text));
    return h('p', { class: 'narrator' }, b.text);
  };
  const inputNode = (i) => {
    if (i.kind === 'cheat') return h('p', { class: 'pc cheat' }, h('span', { class: 'tag' }, 'Cheat mode'), ' ', i.text);
    if (!isTyped(i)) return h('p', { class: 'moved' }, i.text);
    return i.kind === 'say'
      ? h('p', { class: 'pc say' }, hidden(`${name} says: `), said(i.text))
      : h('p', { class: 'pc do' }, hidden(`${name} does: `), i.text);
  };
  const rollNode = (n, label) => h('p', { class: 'rolled' }, h('b', {}, `${n}:`), ` ${label}`);
  const thoughtNode = (t) => h('section', { class: 'think' }, h('p', { class: 'thought' }, t.text), h('p', { class: 'hint' }, 'Nobody in the story knows'));
  const chapterNode = (c) => h('h2', { class: 'chapter' }, h('span', { class: 'chapter-n' }, `Chapter ${c.n}`), c.title && [' ', h('span', {}, c.title)]);
  const turnNode = (t) => h('section', { class: 'turn' },
    t.id === 0 && !t.input ? chapterNode({ n: 1, title: engine.story.title }) : t.chapter && chapterNode(t.chapter),
    t.input && inputNode(t.input), t.roll && rollNode(t.roll.n, t.roll.label), t.blocks.map(blockNode));

  // ---- The screen ----

  const place = h('p', { class: 'place' });
  const menuButton = button('Menu', () => menu(), 'quiet');
  const journalButton = button('Journal', () => openPanel(openJournal, journalButton), 'quiet');

  const header = h('header', { class: 'bar' }, place, journalButton, menuButton);
  const moreButton = button('More', () => setTray(tray.hidden), 'more-switch', { 'aria-expanded': 'false', 'aria-controls': 'tray' });
  const story = h('main', { class: 'story', tabindex: '-1', 'aria-label': 'Story' });
  const announce = h('div', { class: 'sr', role: 'status' });
  const notice = h('p', { class: 'notice', role: 'status' });
  const text = h('textarea', { rows: 2, enterkeyhint: 'enter' });
  const think = button('Think it', () => send('think'), 'think-it');
  const act = button('Do it', () => send('do'), 'outlined');
  const say = button('Say it', () => send('say'), 'filled');
  const undoBox = h('div', { class: 'undo', hidden: true }, button('Undo', () => undo(), 'outlined wide'));

  // What moves the story without the PC doing anything, tucked away behind More.
  const move = (kind, until) => { setTray(false); if (engine.move(kind, until)) { notice.textContent = ''; pinned = true; toTop(live); drawDock(); } };
  const cheatButton = button('Cheat mode', () => { setTray(false); setCheat(true); text.focus(); }, 'cheat-switch');
  const rewriteButton = button('Rewrite this page', () => showRewrite(), 'outlined');
  const moves = [button('Continue', () => move('wait'), 'outlined'), button('Something happens', () => move('event'), 'outlined')];
  const times = [['evening', 'Until evening'], ['morning', 'Until morning'], ['days', 'A few days']].map(([until, label]) => button(label, () => move('pass', until), 'outlined'));
  const note = h('textarea', { rows: 2 });
  const rewriteBox = h('div', { class: 'rewrite', hidden: true },
    field('What was wrong with this page?', note, 'What was typed, the dice and what is true stay as they are. The page is told anew.'),
    h('div', { class: 'two' }, button('Keep the page', () => { hideRewrite(); moreButton.focus(); }, 'outlined'), button('Write it again', () => rewrite(), 'filled')));
  const trayMain = h('div', {}, h('div', { class: 'tray-row' }, moves), h('p', { class: 'hint' }, 'Let time pass'), h('div', { class: 'tray-row' }, times), h('div', { class: 'tray-row last' }, rewriteButton, cheatButton));
  const tray = h('div', { class: 'tray', id: 'tray', hidden: true }, trayMain, rewriteBox);
  const count = h('p', { class: 'count', role: 'status' });
  const buttons = h('div', { class: 'buttons' }, moreButton, h('span', { class: 'gap' }), think, act, say);
  const makeIt = button('Make it happen', () => send('cheat'), 'filled');
  const cheatLabel = h('p', { class: 'cheat-label', hidden: true }, 'Tell the gamemaster what should happen');
  const cheatButtons = h('div', { class: 'buttons cheat-buttons', hidden: true }, button('Leave cheat mode', () => { setCheat(false); text.focus(); }, 'outlined'), makeIt);
  const dock = h('div', { class: 'dock' }, undoBox, notice, tray, cheatLabel, text, count, buttons, cheatButtons);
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
  let showStep = () => {};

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

  /** While the first page is being made, show what is being done and what it is being made from. */
  function beginNode() {
    const w = setup.world.trim().split(/\n/)[0];
    const items = OPENING_STEPS.map(({ text }) => h('li', {}, h('span', {}, text(name)), h('span', { class: 'hint' })));
    showStep = () => {
      const at = OPENING_STEPS.findIndex((s) => s.on.includes(engine.doing || engine.story.turn?.stage));
      items.forEach((li, i) => {
        const state = i < at ? 'done' : i === at ? 'now' : '';
        if (li.className === state && li.lastChild.textContent) return;
        li.className = state;
        li.lastChild.textContent = i < at ? 'Done' : i > at ? 'Next' : engine.doing === 'again' ? 'Changing a few sentences' : 'Now';
      });
    };
    showStep();
    return h('div', { class: 'begin' },
      h('ol', { class: 'steps' }, items),
      h('p', { class: 'tag' }, 'Where it starts'), h('p', {}, setup.start?.trim() || 'The gamemaster is choosing a place for it.'),
      w && [h('p', { class: 'tag' }, 'The world'), h('p', {}, w)]);
  }

  function waitingNode() {
    const line = h('p', { class: 'waiting' });
    const stage = engine.story.turn?.id === 0 && !engine.story.turn.input ? engine.story.turn.stage : null;
    const stop = button('Stop waiting', () => engine.stop(), 'outlined');
    const tick = () => {
      const ms = Date.now() - engine.since;
      line.textContent = waiting(ms, stage, engine.story.waits);
      if (stage) showStep();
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
      turn?.id === 0 && !input && beginNode(),
      input && inputNode(input),
      roll && rollNode(roll.n, bandFor(roll.bands, roll.n).label),
      engine.busy ? waitingNode() : error ? errorNode(error) : null);
  }

  function render() {
    if (closed || revealing) return;
    const s = engine.story;
    const all = pieces();
    if (all.length < drawn) { // the newest page is being written again
      story.replaceChildren();
      live = null;
      drawn = 0;
      turnsSeen = s.log.length;
    }
    const keepAt = story.scrollTop;
    const first = drawn === 0;
    clearInterval(clock);
    // While a turn is being written, the PC is still where the page last left them.
    place.textContent = (s.turn && s.log.at(-1)?.place) || (s.world ? here(s.world).name : 'New story');
    journalButton.hidden = !s.log.length;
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
      if (t.id === 0 && !t.input) app.store.saveSetup({ model: s.model?.id === 'demo' ? undefined : s.model, ...(s.helper && { helper: s.helper }), length: s.setup.length }); // the opening worked, so the setup drafts have done their job
    }

    const back = engine.takeReturned();
    if (back !== null && (isTyped(back) || back.kind === 'cheat')) putBack(back);
    if (engine.error?.giveBack) {
      if (isTyped(engine.error.giveBack) || engine.error.giveBack.kind === 'cheat') putBack(engine.error.giveBack);
      delete engine.error.giveBack;
      if (engine.error.kind === 'storage') { notice.textContent = NOT_SENT; engine.clearError(); } else render();
      return;
    }
    if (s.returned && text.value.trim()) notice.textContent = HANDED_BACK[s.returned.code]?.(name, s.returned.text) || '';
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
    [...moves, ...times].forEach((b) => { b.disabled = !engine.open || !s.log.length; });
    rewriteButton.disabled = !engine.canRewrite;
    moreButton.disabled = !s.log.length || engine.waitingForRoll;
  }
  function setTray(on) {
    if (on) text.blur(); // on a phone the keyboard would leave no room for it
    tray.hidden = !on;
    hideRewrite();
    moreButton.setAttribute('aria-expanded', String(on));
    moreButton.textContent = on ? 'Less' : 'More';
    app.back.set('tray', on ? () => setTray(false) : null);
  }
  function showRewrite() { trayMain.hidden = true; rewriteBox.hidden = false; note.focus(); }
  function hideRewrite() { trayMain.hidden = false; rewriteBox.hidden = true; }
  function rewrite() {
    if (!engine.rewrite(note.value)) { notice.textContent = engine.error?.kind === 'storage' ? NOT_SENT : ''; engine.clearError(); return; }
    note.value = '';
    pinned = true;
    setTray(false);
    render();
  }

  /** The dock changes into a line to the gamemaster and back. Whatever is typed stays. */
  function setCheat(on) {
    cheating = on;
    if (on) setTray(false);
    dock.classList.toggle('cheating', on);
    cheatLabel.hidden = !on;
    cheatButtons.hidden = !on;
    buttons.hidden = on;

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
        title: turn.roll.risk || playerWords(turn.input.text).text, roll: turn.roll, cost: turn.cost, spinMs: app.spinMs,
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
  function openPanel(open, from, start) {
    inMenu = true;
    open(app, engine, { host: screen, behind, start, back: () => { inMenu = false; render(); from.focus(); } });
  }
  const menu = (start) => openPanel(openMenu, menuButton, start);
  /** The journal and the menu both lead to the gamemaster's notes, which open in a panel of their own. */
  app.openNotes = (from) => openPanel(openNotes, from === 'journal' ? journalButton : menuButton);

  text.addEventListener('input', () => { if (!text.value.trim()) notice.textContent = ''; grow(); drawDock(); clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 250); });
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
