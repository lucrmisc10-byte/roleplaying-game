// What the player's own text says about talking: whether it only describes speech, and how the PC wants to be addressed.
// English only. The Referee judges the rest, and other languages.
import { splitSentences } from './pcrule.js';
import { nameParts } from './world.js';

const QUOTED = /["“”«»„]|(?:^|[\s(:])['‘]\p{L}[^'’]*[.,!?…-]?['’](?=\s|$|[.,;])/u;
// A verb counts only where the PC does it: at the start, after a comma or "and", after "I". Not "listen to her sing".
const PC_DOES = "(?:^|[,.;:!?]\\s*|\\b(?:and|then|while|I|I['’]ll|try to|trying to|start|begin|start to|begin to|by)\\s+)(?:\\p{L}+ly\\s+)?";
const TALE = '(?:story|stories|tale|tales|joke|jokes|jest|song|songs|ballad|riddle|riddles|anecdote|rhyme|verse|poem|limerick|compliment|kind word|few words)';
const WITH_TALE = `(?:with|by|through)\\s+(?:(?!of\\b|acting\\b|miming\\b)\\p{L}+['’]?s?\\s+){0,3}?${TALE}\\b`;
const TALKS = [
  new RegExp(`${PC_DOES}(?:re)?tell(?:ing)?\\s+(?!(?:if|whether|what|which|how|when|where|who|why|from|by|apart|myself|nobody|no one|nothing|none|the (?:time|difference))\\b)\\p{L}`, 'iu'),
  new RegExp(`${PC_DOES}(?:sing(?:ing)?|recit(?:e|ing)|recount(?:ing)?|narrat(?:e|ing)|jok(?:e|ing)|(?:crack|make|tell|share|sing|swap)(?:ing)?\\s+(?:\\p{L}+\\s+){0,2}?(?:joke|jokes|story|stories|tale|tales|song|songs))\\b`, 'iu'),
  new RegExp(`\\b(?:mak(?:e|ing)|get(?:ting)?|keep(?:ing)?|set(?:ting)?|amus(?:e|ing)|entertain(?:ing)?|distract(?:ing)?|cheer(?:ing)?|calm(?:ing)?|sooth(?:e|ing)|charm(?:ing)?|comfort(?:ing)?|regal(?:e|ing)|lull(?:ing)?|win(?:ning)?)\\b[^.;:]*?\\b(?:${WITH_TALE}|by\\s+(?:telling|singing|joking|talking|saying|reciting|teasing|chatting)\\b)`, 'iu'),
  new RegExp(`${PC_DOES}(?:(?:give|giving)\\s+(?:\\p{L}+\\s+){0,3}?(?:my|your) (?:solemn )?word(?!\\p{L})|swear(?:ing)?\\s+(?:an|the|my) oath)`, 'iu'),
];
/** Whether an action needs the PC to talk or sing while the words themselves aren't there. "Make him laugh by falling off the bench" doesn't. */
export const needsWords = (text) => !QUOTED.test(text) && TALKS.some((x) => x.test(text));

// ---- How the PC wants to be addressed ----

const TITLE = "master|mistress|mister|missus|miss|madam|lady|lord|sir|lad|lass|captain|doctor";
const ONE = new RegExp(`(?<!\\b(?:not|never)\\s+(?:an?\\s+|your\\s+)?)\\b(${TITLE})\\b`, 'i');
const CALL_ME = /\b(?:call|address) me\s+(?!(?:when|if|an?|back|over|in|out|up|down|to|later|tomorrow|what|whatever|anything|that|names|on|at)\b)(.+)/i;

/** Words of the same kind: who doesn't want to be "dear" doesn't want to be "my clever girl" either. */
const SWEET = 'dear|dearie|darling|love|lovey|luv|sweetheart|sweetie|sweet|honey|hon|pet|petal|poppet|duck|duckie|treasure|precious|child|girl|girlie|lass|lassie|lad|laddie|boy|sonny|son|little one|sunshine|babe|baby';
const FORMS = `(${SWEET}|${TITLE})`;
const NEVER = new RegExp(`(?:^|[,.;:–—-]\\s*|\\b(?:and|or|nor)\\s+)(?:never|not|no more)\\s+(?:an?\\s+|your\\s+)?${FORMS}(?=\\s*(?:[,.;:!?]|$|and\\b|or\\b|nor\\b))`, 'gi');
const DONT = new RegExp(`\\b(?:don['’]?t|do not|never|stop|quit|not)\\b[^.;!?]*?\\bcall(?:ing)? me\\s+(?:an?\\s+|your\\s+)?${FORMS}(?:\\s*(?:,|or|nor|and)+\\s*(?:an?\\s+|your\\s+)?${FORMS})?(?![\\p{L}])`, 'giu');
const refusedForms = (s) => [...new Set([...s.matchAll(NEVER), ...s.matchAll(DONT)].flatMap((m) => m.slice(1)).filter(Boolean).map((x) => x.toLowerCase()))];
const isSweet = (x) => new RegExp(`^(?:${SWEET})$`, 'i').test(x);

const slipsFor = (not, pcName) => {
  const names = nameParts(pcName).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const titles = not.filter((x) => !isSweet(x)).join('|');
  const forms = [...(not.some(isSweet) ? [SWEET] : []), ...(titles ? [titles] : [])].join('|');
  return [
    // Spoken to, so set off by commas: "Jack, my clever girl, whatever he offers". Not "my girl was taken".
    new RegExp(`(^|[,.!?…;:]\\s*)((?:(?:my|you|clever|good|poor|dear|sweet|little|old|wicked|silly)\\s+(?:\\p{L}+\\s+)?){0,2}(?:${forms}))(?=\\s*(?:[,.!?…;]|$))`, 'iu'),
    ...(titles && names ? [new RegExp(`()\\b((?:${titles}))(?=\\s+(?:${names})(?!\\p{L}))`, 'iu')] : []),
  ];
};
/** The first form of address in a line that the PC has asked not to hear, or null. */
export const slipIn = (line, not, pcName) => { for (const r of slipsFor(not, pcName)) { const m = r.exec(line); if (m) return m[2]; } return null; };
/** The line without them. */
export function withoutSlips(line, not, pcName) {
  if (!not?.length) return line;
  let out = line;
  for (const r of slipsFor(not, pcName)) out = out.replace(new RegExp(r.source, 'giu'), (_, before) => (before.startsWith(',') ? '' : before));
  if (out === line) return line;
  out = out.replace(/^[\s,.;]+/, '').replace(/([.!?…]\s*)[,.;]\s*/g, '$1').replace(/\s{2,}/g, ' ').trim();
  out = out.replace(/(^|[.!?…]\s+)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
  return /\p{L}/u.test(out) ? out : line;
}

/** What the player typed about how to address the PC, as { words, title }, or null. `not` lists forms the PC doesn't want to hear. */
export function addressAsked(input, pcName) {
  if (!['say', 'do'].includes(input?.kind)) return null;
  const spoken = input.kind === 'say' ? [input.text] : [...input.text.matchAll(/["“”«„]([^"“”«»„]+)["“”»]/g)].map((m) => m[1]);
  const all = spoken.flatMap(splitSentences);
  const refusing = all.filter((s) => refusedForms(s).length);
  const not = [...new Set(refusing.flatMap(refusedForms))];
  const asked = formAsked(all, nameParts(pcName).map((x) => x.toLowerCase()));
  if (!not.length) return asked;
  return asked ? { ...asked, not } : { words: refusing.join(' '), title: null, not, only_not: true };
}
function formAsked(sentences, own) {
  for (const s of sentences) {
    const called = CALL_ME.exec(s);
    if (called && !/\bdon['’]t\s+(?:you\s+)?(?:call|address) me/i.test(s)) return { words: s, title: ONE.exec(called[1])?.[1].toLowerCase() || null };
    const title = ONE.exec(s)?.[1].toLowerCase();
    if (!title) continue;
    const mine = own.some((x) => s.toLowerCase().includes(x)) && /\b(?:if you please|it['’]s|I['’]m|I am|that['’]s|to you|not)\b/i.test(s);
    const instead = new RegExp(`\\b(?:not|never)\\s+(?:an?\\s+|your\\s+)?(?:${TITLE})\\b`, 'i').test(s);
    if (mine || instead) return { words: s, title };
  }
  return null;
}
/** A line with the title the PC asked for in front of their name, in place of another one. */
export function withTitle(line, title, pcName) {
  const names = nameParts(pcName).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  if (!title || !names) return line;
  return line.replace(new RegExp(`\\b(${TITLE})(\\s+(?:${names}))(?![\\p{L}])`, 'giu'), (all, had, name) => (had.toLowerCase() === title ? all : (had[0] === had[0].toUpperCase() ? title[0].toUpperCase() + title.slice(1) : title) + name));
}
