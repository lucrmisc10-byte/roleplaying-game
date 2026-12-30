// Asking a model for one of the six answers: build the request, check the reply, ask once more if it is bad.
import { GameError } from './errors.js';
import { PROMPTS, SCHEMAS } from './prompts.js';
import { conform, looksRefused, parseReply } from './reply.js';
import { checkChecker, checkCheat, checkGm, checkReferee, checkWorld, checkWriter, forModels, requestData } from './state.js';

const MAX_TOKENS = { world: 4000, referee: 800, gm: 2000, cheat: 4000, writer: 1200, checker: 600 };
const CHECKS = { world: checkWorld, referee: checkReferee, gm: checkGm, cheat: checkCheat, writer: checkWriter, checker: checkChecker };

/**
 * `extra` goes into DATA beside the usual contents; `fix` lists what was wrong with an earlier answer;
 * `sentences` is what the Checker reads.
 */
export async function ask(client, role, story, { signal, extra = {}, fix = [], sentences } = {}) {
  const data = JSON.stringify({ ...requestData[role](forModels(story), { sentences }), ...extra });
  let problems = fix;
  let refused = false;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const text = await client.chat({
      model: story.model, role, schema: SCHEMAS[role], maxTokens: MAX_TOKENS[role], signal,
      system: PROMPTS[role],
      user: `DATA\n${data}${problems.length ? `\n\nYour last answer could not be used. Answer again in full, without these problems:\n- ${problems.join('\n- ')}` : ''}`,
    });
    const parsed = parseReply(text);
    refused = !!parsed.prose && looksRefused(text);
    if (!parsed.ok) { problems = [parsed.error]; continue; }
    const shaped = conform(parsed.value, SCHEMAS[role]);
    if (shaped.errors.length) { problems = shaped.errors.slice(0, 8); continue; }
    const checked = CHECKS[role](shaped.value, attempt === 1, story, { sentences });
    if (!checked.errors.length) return checked.value;
    problems = checked.errors.slice(0, 8);
  }
  throw new GameError(refused ? 'refused' : 'unusable');
}
