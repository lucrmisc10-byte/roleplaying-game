// Runs one story: a turn at a time, saving after every step. It knows nothing about the page.
import { ask } from './calls.js';
import { rollD20 } from './dice.js';
import { GameError } from './errors.js';
import { bluntProblem } from './pcrule.js';
import {
  applyCheat, applyGm, applyReferee, applyWorld, assemble, cheatText, finishTurn, flaggedBy, numbered, scrub, takeBack, throwDie, undecided,
} from './state.js';

export const HOLD_MS = 2000;
export const MAX_INPUT = 2000; // letters in one Say, Do or cheat; thoughts may be longer
const NO_ANSWER = new Set(['refused', 'unusable', 'model']); // the model can't deal with this input, so waiting won't help
const LOST = new Set(['gone', 'stale']); // this copy of the story is over

const WHY = {
  pc_words: "This sentence puts words in the PC's mouth",
  pc_thought: "This sentence gives the PC's thoughts",
  pc_feeling: "This sentence gives the PC's feelings",
  pc_action: 'This sentence acts or chooses for the PC',
  contradicts_result: 'This sentence contradicts result',
  judges: 'This sentence tells the player what to conclude',
};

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
    async cheat(signal) {
      const c = await ask(client, 'cheat', story, { signal });
      commit((s) => applyCheat(s, c));
    },
    async writer(signal) {
      const put = (a) => assemble(a.blocks, story.turn.events, story.world.npcs);
      let blocks = put(await ask(client, 'writer', story, { signal }));
      let bad = await judge(blocks, signal);
      const lines = numbered(blocks);
      const prose = bad.filter((b) => lines[b.n - 1].kind !== 'speech'); // the Writer can't change what a character says
      if (prose.length) {
        try {
          const again = put(await ask(client, 'writer', story, {
            signal,
            extra: { your_last_blocks: blocks.map(({ kind, ref, text }) => ({ kind, ref: ref || null, text: kind === 'npc' ? '' : text })) },
            fix: prose.slice(0, 8).map((b) => `${WHY[b.why] || WHY.pc_action}: ${lines[b.n - 1].text}`),
          }));
          const said = new Set(bad.map((b) => lines[b.n - 1]).filter((s) => s.kind === 'speech').map((s) => s.text));
          bad = await judge(again, signal);
          for (const s of numbered(again)) { // a spoken line flagged once stays out, even if the second look misses it
            if (s.kind === 'speech' && said.has(s.text) && !bad.some((b) => b.n === s.n)) bad.push({ n: s.n, why: 'pc_action' });
          }
          blocks = again;
        } catch (e) {
          if (!(e instanceof GameError) || e.kind === 'stopped') throw e;
          // The rewrite is a courtesy. Without it, the flagged sentences are simply taken out.
        }
      }
      commit((s) => finishTurn(s, scrub(blocks, bad, s)));
    },
  };

  /** What must not be shown. If the Checker can't answer, the turn waits: unchecked text never reaches the player. */
  async function judge(blocks, signal) {
    const sentences = numbered(blocks);
    if (!sentences.length) return [];
    const blunt = flaggedBy(bluntProblem, sentences, story);
    const checked = await ask(client, 'checker', story, { signal, sentences });
    return [...checked, ...blunt.filter((b) => !checked.some((c) => c.n === b.n))];
  }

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
    /** Say, do or cheat. A Say or Do that begins with the typed tag is a cheat too. */
    submit(kind, text) {
      const cheat = cheatText(text);
      const t = cheat ?? text.trim();
      if (!engine.open || !t || t.length > MAX_INPUT || !['say', 'do', 'cheat'].includes(kind)) return false;
      error = null;
      held = { kind: cheat === null ? kind : 'cheat', text: t };
      timer = setTimeout(engine.commitHeld, holdMs);
      changed();
      return true;
    },
    /** Returns what was typed, and what kind it was. */
    undo() {
      if (!held) return null;
      clearTimeout(timer);
      const input = held;
      held = null;
      changed();
      return input;
    },
    commitHeld() {
      if (!held || closed) return Promise.resolve();
      clearTimeout(timer);
      const input = held;
      held = null;
      try {
        commit((s) => { s.returned = null; s.turn = { id: s.log.length, stage: input.kind === 'cheat' ? 'cheat' : 'referee', input }; }, { keep: false });
      } catch (e) {
        error = { kind: e.kind || 'storage', giveBack: input };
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
    /** The player taps Roll. The number is thrown now, saved, and only then returned to be shown. */
    tapRoll() {
      if (!engine.waitingForRoll || running) return null;
      try { commit((s) => throwDie(s, roll)); } catch (e) {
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
      return r;
    },
    /**
     * True after a failure while nothing has been decided, whether or not a secret roll was made.
     * A cheat has no dice and nothing at stake, so any failure will do until its result is on the page.
     */
    get canTakeBack() {
      if (!error || running || unsaved) return false;
      return story.turn?.input?.kind === 'cheat' ? !LOST.has(error.kind) : NO_ANSWER.has(error.kind) && undecided(story);
    },
    takeBack() {
      if (!engine.canTakeBack) return false;
      try { commit(takeBack, { keep: false }); error = null; } catch (e) { error = { kind: e.kind || 'storage' }; }
      changed();
      return !error;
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
