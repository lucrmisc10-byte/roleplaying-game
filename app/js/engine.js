// Runs one story: a turn at a time, saving after every step. It knows nothing about the page.
import { ask } from './calls.js';
import { rollD20 } from './dice.js';
import { GameError } from './errors.js';
import {
  applyGm, applyReferee, applyWorld, assemble, finishTurn, flagged, revealRoll, scrub,
} from './state.js';

export const HOLD_MS = 2000;

export function createEngine({ story: first, store, client, roll = rollD20, holdMs = HOLD_MS, onChange = () => {} }) {
  let story = first;
  let unsaved = null; // a finished step that storage refused; it is saved before anything else happens
  let held = null;
  let timer = null;
  let error = null;
  let running = null;
  let abort = null;
  let since = 0;
  let closed = false;

  const changed = () => { if (!closed) onChange(); };

  /** Change a copy and save it. The live story only moves once the save has worked. */
  function commit(change, { keep = true } = {}) {
    if (closed) throw new GameError('stopped');
    const next = structuredClone(unsaved || story);
    change(next);
    unsaved = next;
    try { save(); } catch (e) {
      if (!keep) unsaved = null;
      throw e;
    }
  }
  function save() {
    story = store.saveStory(unsaved);
    unsaved = null;
  }

  const steps = {
    async world(signal) {
      const w = await ask(client, 'world', story, { signal });
      commit((s) => applyWorld(s, w));
    },
    async referee(signal) {
      const r = await ask(client, 'referee', story, { signal });
      commit((s) => applyReferee(s, r, roll));
    },
    async gm(signal) {
      const g = await ask(client, 'gm', story, { signal });
      commit((s) => applyGm(s, g));
    },
    async writer(signal) {
      const put = (a) => assemble(a.blocks, story.turn.events, story.world.npcs);
      let blocks = put(await ask(client, 'writer', story, { signal }));
      const bad = flagged(blocks, story);
      if (bad.length) {
        try {
          const again = await ask(client, 'writer', story, {
            signal,
            extra: { your_last_blocks: blocks.map(({ kind, ref, text }) => ({ kind, ref: ref || null, text: kind === 'npc' ? '' : text })) },
            fix: bad.slice(0, 8).map((s) => `This sentence speaks, thinks, feels, judges or acts for the PC: ${s}`),
          });
          blocks = put(again);
        } catch (e) {
          if (!(e instanceof GameError) || e.kind === 'stopped') throw e;
          // The rewrite is a courtesy. Without it, the flagged sentences are simply taken out.
        }
      }
      commit((s) => finishTurn(s, scrub(blocks, s)));
    },
  };

  async function work() {
    try {
      if (unsaved) save();
      while (story.turn && story.turn.stage !== 'roll' && !closed) {
        abort = new AbortController();
        await steps[story.turn.stage](abort.signal);
        changed();
      }
    } catch (e) {
      error = { kind: e instanceof GameError ? e.kind : 'unusable' };
      if (!(e instanceof GameError)) {
        error.bug = true;
        console.error(`Game fault: ${e?.name || 'unknown'}`); // the message could hold story secrets
      }
    }
  }

  const engine = {
    get story() { return story; },
    get held() { return held; },
    get error() { return error; },
    get busy() { return !!running; },
    get since() { return since; },
    /** True when the player may send something. */
    get open() { return !held && !running && !unsaved && !story.turn && !story.dead; },
    get waitingForRoll() { return !unsaved && story.turn?.stage === 'roll'; },

    /** Carry on from whatever stage was saved. Safe to call at any time. */
    run() {
      if (running || closed) return running || Promise.resolve();
      error = null;
      since = Date.now();
      running = work().finally(() => { running = null; changed(); });
      changed();
      return running;
    },
    submit(kind, text) {
      const t = text.trim();
      if (!engine.open || !t || !['say', 'do'].includes(kind)) return false;
      error = null;
      held = { kind, text: t };
      timer = setTimeout(engine.commitHeld, holdMs);
      changed();
      return true;
    },
    undo() {
      if (!held) return null;
      clearTimeout(timer);
      const { text } = held;
      held = null;
      changed();
      return text;
    },
    commitHeld() {
      if (!held || closed) return Promise.resolve();
      clearTimeout(timer);
      const input = held;
      held = null;
      try {
        commit((s) => { s.returned = null; s.turn = { id: s.log.length, stage: 'referee', input }; }, { keep: false });
      } catch (e) {
        error = { kind: e.kind || 'storage', giveBack: input.text };
        changed();
        return Promise.resolve();
      }
      return engine.run();
    },
    think(text) {
      const t = text.trim();
      if (!engine.open || !t) return false;
      try {
        commit((s) => { s.returned = null; s.thoughts.push({ after: s.log.length, text: t }); }, { keep: false });
        error = null;
      } catch (e) {
        error = { kind: e.kind || 'storage' };
      }
      changed();
      return !error;
    },
    /** The player taps Roll. Returns the number, which was saved before the list was ever shown. */
    tapRoll() {
      if (!engine.waitingForRoll || running) return null;
      try { commit(revealRoll); } catch (e) {
        error = { kind: e.kind || 'storage' };
        changed();
        return null;
      }
      const { n } = story.turn.roll;
      engine.run();
      return n;
    },
    /** The page has put handed-back words into the text box. */
    takeReturned() {
      const r = story.returned;
      if (!r || r.taken) return null;
      try { commit((s) => { s.returned.taken = true; }, { keep: false }); } catch { story.returned.taken = true; }
      return r.text;
    },
    clearError() { error = null; changed(); },
    setModel(model) {
      try { commit((s) => { s.model = model; }, { keep: !!unsaved }); } catch (e) { error = { kind: e.kind || 'storage' }; }
    },
    stop() { abort?.abort(); },
    close() { closed = true; clearTimeout(timer); abort?.abort(); },
  };
  return engine;
}
