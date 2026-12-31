// What the people in the story can't know, as far as code can tell. The player's text about the PC's past is read by the gamemaster,
// so its names and words slip into the mouths of people who were never told. This finds the plain cases; the prompts carry the rest.
import { isCheat } from './memory.js';
import { splitSentences } from './pcrule.js';
import { COMMON_WORDS, nameParts, namesPerson, placeTexts, stems } from './world.js';

/** Names in the middle of a sentence, and numbers written as figures. */
const properNames = (text) => new Set([...text.matchAll(/(?<=[\p{L}\p{N},;:'’)]\s+)\p{Lu}[\p{L}'’-]{2,}|\b\d{2,}\b/gu)].flatMap(([x]) => (/^\d/.test(x) ? [x] : stems([x]))));

/** Everything this speaker could have it from: the page, the place, what the story says they know. */
function openTo(story, n) {
  const { setup, world: w, log, turn, notes, now } = story;
  const typed = [...log.map((t) => t.input), turn?.input].filter((x) => x?.text && !isCheat(x)).map((x) => x.text);
  const heard = log.flatMap((t) => t.blocks.filter((b) => b.kind === 'npc').map((b) => b.text));
  const own = [n.ties, n.truth, n.lie, n.keeps, n.hidden, n.wants, n.wrong_about_pc, n.thinks_of_pc, n.plan, ...(n.knows || []), ...(n.remember || []), ...(notes?.people[n.id] || []), ...(now?.people?.[n.id] || [])];
  const shown = [setup.world, setup.start, w.pc.look, ...w.pc.items, ...w.places.flatMap(placeTexts), ...w.npcs.flatMap((x) => [x.name, x.look]), ...w.facts.filter((f) => f.in_the_open).map((f) => f.truth)];
  return [...typed, ...heard, ...own, ...shown].filter(Boolean).join('\n');
}

/** Words that anybody says to anybody, so one of them alone proves nothing. */
const EVERYDAY = new Set(stems([`anything nothing everything second seconds minute minutes moment moments morning evening tonight yesterday tomorrow another before around people
  either enough almost already always during without within between behind little better matter answer question friend friends window street kitchen supper dinner bottle letter money
  though through together myself yourself should rather nearly really looking coming talking walking asking waiting working wanted looked called turned worked listen follow remember
  hundred thousand twenty thirty twelve eleven fifteen months winter summer spring autumn mother father brother sister daughter children woman house houses`]));

/** What a line says that only the PC's own past holds, or null. Someone who is in that past may know it. */
export function onlyThePcKnows(story, n, line) {
  const { setup } = story;
  if (namesPerson(`${setup.past}\n${setup.start}`, n.name)) return null;
  const open = openTo(story, n);
  const known = new Set(stems([open]));
  const said = new Set([...stems([line]), ...(line.match(/\b\d{2,}\b/g) || [])]);
  const names = [...properNames(setup.past), ...nameParts(setup.name).flatMap((x) => stems([x]))].filter((x) => !COMMON_WORDS.has(x) && !(known.has(x) || open.includes(x)));
  const name = names.find((x) => said.has(x));
  if (name) return name;
  const words = [...new Set(stems([setup.past]))].filter((x) => x.length > 5 && !COMMON_WORDS.has(x) && !known.has(x) && said.has(x));
  if (words.length > 1) return words.join(', ');
  // One word is enough where the line is about the PC: "who sends you parcels", when nobody has seen a parcel.
  const aboutPc = splitSentences(line).filter((s) => /\byou(?:r|rs)?\b/i.test(s));
  const own = new Set(stems([setup.past, setup.habits || '']).filter((x) => x.length > 5 && !COMMON_WORDS.has(x) && !EVERYDAY.has(x) && !known.has(x)));
  return stems(aboutPc).find((x) => own.has(x)) || null;
}

/** Whether the page gives any of the reason why somebody knows a thing. */
export const reasonShown = (reason, events) => {
  const shown = new Set(stems(events.map((e) => e.text)));
  const words = stems([reason]).filter((x) => x.length > 3 && !COMMON_WORDS.has(x));
  return !words.length || words.some((x) => shown.has(x));
};
