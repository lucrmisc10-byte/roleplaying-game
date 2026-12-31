// Asking a model for one of the in-game answers: build the request, check the reply, ask once more if it is bad.
import { GameError } from './errors.js';
import { checkKeeper } from './memory.js';
import { reasoningFor } from './openrouter.js';
import { checkDirector, checkSnapshot } from './plan.js';
import { PROMPTS, SCHEMAS } from './prompts.js';
import { conform, looksRefused, parseReply } from './reply.js';
import { checkChecker, checkCheat, checkGm, checkOpening, checkReferee, checkStarts, checkTown, checkWorld, checkWriter, forModels, requestData } from './state.js';

const MAX_TOKENS = { starts: 700, world: 7000, town: 9000, referee: 900, gm: 5000, cheat: 7000, opening: 3000, writer: 2400, checker: 900, keeper: 1400, fold: 1200, director: 3000, snapshot: 1800 };
/** The small jobs, which a cheaper model may do. The world, the gamemaster, the Writer and the Director's plan stay with the main one. */
const SMALL = new Set(['starts', 'referee', 'checker', 'keeper', 'fold', 'snapshot']);
export const modelFor = (story, role) => (SMALL.has(role) && story.helper) || story.model;
const CHECKS = {
  starts: checkStarts, world: checkWorld, town: checkTown, referee: checkReferee, gm: checkGm, cheat: checkCheat, opening: checkOpening, writer: checkWriter, checker: checkChecker,
  director: checkDirector, snapshot: checkSnapshot,
  keeper: (a, last, story, { job }) => checkKeeper(a, last, story, job), fold: (a, last, story, { job }) => checkKeeper(a, last, story, job),
};

// ---- How much fits ----

/** A rough count that errs on the high side for English. Other scripts take more, so letters outside Latin count for more. */
export const tokens = (text) => Math.ceil(text.length / 3.6 + (text.match(/[^\u0000-\u024f\u2000-\u206f]/g) || []).length * 0.8);
const roomFor = (model, role) => (model?.context ? model.context - MAX_TOKENS[role] * reasoningFor(model).times - 500 : Infinity);
const sizeOf = (role, data, model) => tokens(PROMPTS[role]) + tokens(data) + (model?.structured ? 0 : tokens(JSON.stringify(SCHEMAS[role])));
/** How much of the model's room the gamemaster's reading takes: 1 is all of it. */
export function fill(story) {
  const role = story.turn?.input?.kind === 'cheat' ? 'cheat' : 'gm';
  const asked = { ...story, turn: { input: story.turn?.input || { kind: 'do', text: '' } } }; // without the roll, which may have no number yet
  return sizeOf(role, JSON.stringify(requestData[role](forModels(asked), { short: true })), story.model) / roomFor(story.model, role);
}

/**
 * `extra` goes into DATA beside the usual contents; `fix` lists what was wrong with an earlier answer;
 * `sentences` is what the Checker reads, and `job` is what the Keeper is to do.
 */
export async function ask(client, role, story, { signal, extra = {}, fix = [], sentences, job } = {}) {
  const model = modelFor(story, role);
  const build = (short) => JSON.stringify({ ...requestData[role](forModels(story), { sentences, job, short }), ...extra });
  let data = build(false);
  if (role === 'gm' || role === 'cheat') {
    const fits = () => sizeOf(role, data, story.model) <= roomFor(story.model, role);
    if (!fits()) data = build(true); // the old turns brought back are extra; the chapters still cover them
    if (!fits()) throw new GameError('full');
  }
  let problems = fix;
  let refused = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const text = await client.chat({
      model, role, schema: SCHEMAS[role], maxTokens: MAX_TOKENS[role], signal,
      system: PROMPTS[role],
      user: `DATA\n${data}${problems.length ? `\n\nYour last answer could not be used. Answer again in full, without these problems:\n- ${problems.join('\n- ')}` : ''}`,
    });
    const parsed = parseReply(text);
    refused = !!parsed.prose && looksRefused(text);
    if (!parsed.ok) { problems = [parsed.error]; continue; }
    const shaped = conform(parsed.value, SCHEMAS[role]);
    if (shaped.errors.length) { problems = shaped.errors.slice(0, 8); continue; }
    const checked = CHECKS[role](shaped.value, attempt === 1, story, { sentences, job });
    if (!checked.errors.length) return checked.value;
    problems = checked.errors.slice(0, 8);
  }
  throw new GameError(refused ? 'refused' : 'unusable');
}
