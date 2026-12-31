// Runs one story: a turn at a time, saving after every step. It knows nothing about the page.
import { ask, fill } from './calls.js';
import { rollD20 } from './dice.js';
import { GameError } from './errors.js';
import { bluntProblem } from './pcrule.js';
import { applyKeeper, isTyped, keeperJob, MOVES_ON } from './memory.js';
import { applyDirector, applySnapshot, planDue } from './plan.js';
import {
  applyCheat, applyGm, applyReferee, applyTown, applyWorld, assemble, cheatText, editNote, editSetup, finishTurn, flaggedBy, numbered, scrub, startRewrite, takeBack, throwDie, undecided,
} from './state.js';

export const HOLD_MS = 2000;
export const MAX_INPUT = 2000; // letters in one Say, Do or cheat; thoughts may be longer
const NO_ANSWER = new Set(['refused', 'unusable', 'model', 'full']); // the model can't deal with this input, so waiting won't help
const LOST = new Set(['gone', 'stale']); // this copy of the story is over
const NEARLY_FULL = 0.7; // from here on, the oldest chapters are put together
const REST = 3; // turns to wait after a background job failed, so a model that can't do it doesn't cost money every turn
const WAITS = 5; // how many of the last waits are kept, to know what is slow for this story

const WHY = {
  pc_words: "This sentence puts words in the PC's mouth",
  pc_thought: "This sentence gives the PC's thoughts",
  pc_feeling: "This sentence gives the PC's feelings",
  pc_action: 'This sentence acts or chooses for the PC',
  pc_answered: "This sentence answers something the PC hasn't said",
  contradicts_result: 'This sentence contradicts result',
  judges: 'This sentence tells the player what to conclude',
  invented: 'This sentence says something about the PC that the player never wrote',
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
  let keeping = null;
  let keeperAbort = null;
  let doing = null; // the call the player is waiting for
  const restUntil = {};

  const changed = () => { if (!closed) onChange(); };

  /** Change a copy and save it. The live story only moves once the save has worked. */
  function commit(change, { keep = true } = {}) {
    if (closed) throw new GameError('stopped');
    const waiting = unsaved;
    const next = structuredClone(unsaved || story);
    change(next);
    unsaved = next;
    try { save(); } catch (e) {
      if (!keep) unsaved = waiting;
      throw e;
    }
  }
  function save() {
    story = store.saveStory(unsaved);
    unsaved = null;
  }

  // ---- The Keeper and the Director: beside the story, never in front of it ----

  async function keep(job, signal) {
    const at = story.log.length;
    const where = story.world.at;
    const a = await ask(client, job.role, story, { signal, job });
    if (signal.aborted) throw new GameError('stopped');
    commit((s) => {
      if (job.role === 'director') applyDirector(s, a, at, where);
      else if (job.role === 'snapshot') applySnapshot(s, a, at);
      else if (job.role === 'town') applyTown(s, a);
      else if (!applyKeeper(s, job, a)) throw new GameError('unusable');
    }, { keep: false });
  }
  /** What is due beside the story: the rest of the world, how the scene stands, what has grown old, then the plan. */
  function nextJob() {
    const rested = (role) => story.log.length >= (restUntil[role] || 0);
    if (story.world.unfinished && rested('town')) return { role: 'town' };
    if (story.now?.turn !== story.log.length && !story.turn && rested('snapshot')) return { role: 'snapshot' };
    const chapter = keeperJob(story, { full: fill(story) > NEARLY_FULL });
    if (chapter && rested(chapter.role)) return chapter;
    return planDue(story) && rested('director') ? { role: 'director' } : null;
  }
  /** After a page is shown. If a job fails, the story goes on with what it has: turns stay word for word, and the old plan holds. */
  function tend() {
    if (keeping || closed || unsaved || story.dead || !story.world || !story.log.length) return;
    const job = nextJob();
    if (!job) return;
    keeperAbort = new AbortController();
    const { signal } = keeperAbort;
    keeping = keep(job, signal)
      .catch(() => { if (!signal.aborted) restUntil[job.role] = story.log.length + REST; })
      .then(() => { keeping = null; if (!signal.aborted) tend(); });
  }
  /** Only when the next turn wouldn't fit the model at all: here the player does wait, because nothing may be left out. */
  async function makeRoom(signal) {
    while (fill(story) > 1) {
      if (keeping) { await keeping; continue; }
      const job = keeperJob(story, { urgent: true });
      if (!job) return; // ask() says that it is full
      await keep(job, signal);
    }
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
      await makeRoom(signal);
      const g = await ask(client, 'gm', story, { signal });
      commit((s) => applyGm(s, g));
    },
    async cheat(signal) {
      await makeRoom(signal);
      const c = await ask(client, 'cheat', story, { signal });
      commit((s) => applyCheat(s, c));
    },
    async writer(signal) {
      const put = (a) => assemble(a.blocks, story.turn.events, story.world.npcs);
      const role = story.turn.id === 0 && !story.turn.input ? 'opening' : 'writer';
      doing = 'writer';
      let blocks = put(await ask(client, role, story, { signal }));
      let bad = await judge(blocks, signal);
      const lines = numbered(blocks);
      const prose = bad.filter((b) => lines[b.n - 1].kind !== 'speech'); // the Writer can't change what a character says
      if (prose.length) {
        try {
          doing = 'again';
          const again = put(await ask(client, role, story, {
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
      const took = role === 'writer' ? [Date.now() - since] : [];
      commit((s) => { finishTurn(s, scrub(blocks, bad, s)); s.waits = [...(s.waits || []), ...took].slice(-WAITS); });
    },
  };

  /** What must not be shown. If the Checker can't answer, the turn waits: unchecked text never reaches the player. */
  async function judge(blocks, signal) {
    const sentences = numbered(blocks);
    if (!sentences.length) return [];
    const blunt = flaggedBy(bluntProblem, sentences, story);
    doing = 'checker';
    const checked = await ask(client, 'checker', story, { signal, sentences });
    return [...checked, ...blunt.filter((b) => !checked.some((c) => c.n === b.n))];
  }

  async function work() {
    try {
      if (unsaved) save();
      while (story.turn && story.turn.stage !== 'roll' && !closed) {
        abort = new AbortController();
        doing = story.turn.stage;
        await steps[story.turn.stage](abort.signal);
        changed();
      }
      if (!story.turn) tend();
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
    /** What is being done while the player waits: a stage, or 'checker' or 'again' while a page is looked over. */
    get doing() { return running ? doing : null; },
    /** What the Keeper is doing, to wait for in tests. The page never waits for it. */
    get keeping() { return keeping; },
    /** True when the player may send something. */
    get open() { return !held && !running && !unsaved && !story.turn && !story.dead; },
    get waitingForRoll() { return !unsaved && story.turn?.stage === 'roll'; },

    /** Go on with what is due beside the story: the plan, the notes. Safe to call at any time. */
    tend() { if (!running && !story.turn) tend(); },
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
    /** The PC does nothing: the story goes on, something happens, or time passes until `until`. */
    move(kind, until) {
      const label = MOVES_ON[kind]?.label(until);
      if (!engine.open || !label) return false;
      error = null;
      held = { kind, text: label, ...(until && { until }) };
      timer = setTimeout(engine.commitHeld, holdMs);
      changed();
      return true;
    },
    /** True when the newest page can be written again. */
    get canRewrite() { return engine.open && !!story.redo && story.log.length > 0; },
    /** Write the newest page again, with the player's note about what was wrong. The old page stays in the save until the new one is there. */
    rewrite(note) {
      const t = note.trim();
      if (!engine.canRewrite || t.length > MAX_INPUT) return false;
      keeperAbort?.abort(); // whatever is being noted down is about a page that is going
      try { commit((s) => startRewrite(s, t || 'Tell it better.'), { keep: false }); error = null; } catch (e) {
        error = { kind: e.kind || 'storage' };
        changed();
        return false;
      }
      engine.run();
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
        commit((s) => { s.returned = null; s.turn = { id: s.log.length, stage: input.kind === 'cheat' ? 'cheat' : isTyped(input) ? 'referee' : 'gm', input }; }, { keep: false });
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
      if (story.turn?.old) return !LOST.has(error.kind);
      return story.turn?.input?.kind === 'cheat' ? !LOST.has(error.kind) : NO_ANSWER.has(error.kind) && undecided(story);
    },
    takeBack() {
      if (!engine.canTakeBack) return false;
      try { commit(takeBack, { keep: false }); error = null; } catch (e) { error = { kind: e.kind || 'storage' }; }
      changed();
      return !error;
    },
    clearError() { error = null; changed(); },
    /** `helper` is the model for the small jobs; null means the same one. */
    setModel(model, { helper = false } = {}) {
      try { commit((s) => { s[helper ? 'helper' : 'model'] = model; }, { keep: !!unsaved }); } catch (e) { error = { kind: e.kind || 'storage' }; }
    },
    /** New lore, style and things to avoid. They count from the next turn. False if they couldn't be saved. */
    edit(texts) {
      try { commit((s) => editSetup(s, texts), { keep: false }); return true; } catch { return false; }
    },
    /** Change one of the gamemaster's notes. False if it couldn't be done or saved. */
    note(change) {
      if (!engine.open) return false;
      let ok = false;
      try { commit((s) => { ok = editNote(s, change); if (!ok) throw new GameError('unusable'); }, { keep: false }); } catch { return false; }
      return ok;
    },
    stop() { abort?.abort(); },
    close() { closed = true; clearTimeout(timer); abort?.abort(); keeperAbort?.abort(); },
  };
  return engine;
}
