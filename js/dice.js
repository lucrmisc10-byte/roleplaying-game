// Dice. All rolls are made here, by the app, never by a model.
import { bluntProblem } from './pcrule.js';

const LIMIT = Math.floor(2 ** 32 / 20) * 20;

export function rollD20(fill = (a) => crypto.getRandomValues(a)) {
  const a = new Uint32Array(1);
  do fill(a); while (a[0] >= LIMIT); // drop the uneven tail so every face is equally likely
  return (a[0] % 20) + 1;
}

export const readTier = (n) => (n <= 7 ? 'low' : n <= 14 ? 'middle' : 'high');
export const leanFor = (n) => (n <= 7 ? 'no' : n <= 13 ? 'partly' : 'yes');

const TIERS = ['fail', 'partial', 'success'];
const HARMS = ['none', 'hurt', 'serious', 'death'];
const PC_MIND = /\byou(?:['’](?:ll|d|re|ve))?\s+(?:(?:will|would|can|could|\w+ly)\s+)?(?:say|tell|ask|shout|think|know|reali[sz]e|feel|want|decide|believe|fear|hope)\b/i;
const GIVES_WAY = /\byou\s+(?:hand|give|offer|pass)\s+(?:over|up|in|back|him|her|them)\b|\byou\s+lose\s+(?:your|the)\s+(?:nerve|will|courage)\b|\band\s+(?:let|leave|follow|obey|agree|allow|help)\b/i;
const HINTS = /\b(?:secretly|secret|unaware|unknown to you|unknowingly|hidden|unbeknownst|suspicious(?:ly)?|somehow)\b/i;
const QUOTES = /["“”«»„]|(?:^|\s)['‘]\p{L}[^'’]*[.,!?]?['’](?=\s|[.,!?]|$)/u;

const plain = (s) => String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

/** Text beside the dice (labels, reasons, costs) says how things end. It must not speak or choose for the PC, or hint at secrets. */
export function rollTextProblem(text, who = {}) {
  if (QUOTES.test(text)) return 'has quotation marks';
  if (PC_MIND.test(text)) return "gives the PC's words or thoughts";
  if (bluntProblem(text, { ...who, openRoll: true })) return "makes a choice for the PC, or gives the PC's feelings; say only how the attempt ends";
  if (GIVES_WAY.test(text)) return 'makes a choice for the PC; say only how the attempt ends';
  if (HINTS.test(text)) return 'hints at something hidden';
  return null;
}

/** How many of the 20 numbers go at least partly the PC's way. */
export const goodNumbers = (bands) => bands.reduce((n, b) => n + (b.tier === 'fail' ? 0 : chance(b)), 0);

/**
 * Problems with a referee's list of results; an empty list means it can be used.
 * `scene` is the text the player can see, `cost` is what a repeat costs, `most` is how many good numbers an unchanged repeat may have.
 */
export function bandProblems(bands, { danger = null, scene = '', repeat = false, changed = null, cost = null, most = null, who = {} } = {}) {
  if (!Array.isArray(bands)) return ['bands must be a list'];
  const out = [];
  if (bands.length < 3 || bands.length > 5) out.push('there must be 3 to 5 bands');
  let expected = 1;
  let tier = 0;
  let harm = HARMS.length - 1;
  const tiers = new Set();
  bands.forEach((b, i) => {
    const at = `band ${i + 1}`;
    if (!b || typeof b !== 'object') { out.push(`${at} is not an object`); return; }
    if (!Number.isInteger(b.from) || !Number.isInteger(b.to)) out.push(`${at} needs whole numbers`);
    else {
      if (b.from > b.to) out.push(`${at} runs backwards`);
      if (b.from < 1 || b.to > 20) out.push(`${at} goes outside 1 to 20`);
      if (b.from !== expected) out.push(`${at} should start at ${expected}`);
      expected = b.to + 1;
    }
    const t = TIERS.indexOf(b.tier);
    const h = HARMS.indexOf(b.harm);
    if (t < 0) out.push(`${at} has an unknown tier`);
    else { if (t < tier) out.push(`${at} has a worse tier than a lower number`); tier = t; tiers.add(t); }
    if (h < 0) out.push(`${at} has an unknown harm`);
    else { if (h > harm) out.push(`${at} has more harm than a lower number`); harm = h; }
    const label = typeof b.label === 'string' ? b.label.trim() : '';
    if (!label) out.push(`${at} has no label`);
    if (label.length > 100) out.push(`${at} label is over 60 characters`); // asked for 60; a little more still fits the screen
    const bad = rollTextProblem(label, who);
    if (bad) out.push(`${at} label ${bad}`);
    const saysDie = /\b(?:die|dies|dead|killed|kills you)\b/i.test(label);
    if (h === 3) {
      if (!/\bdies?\b/i.test(label)) out.push(`${at} is death, so its label must use the word die`);
      const d = plain(danger || '');
      if (d.length < 8 || !plain(scene).includes(d)) out.push('danger must be exact text from the visible scene when a band is death');
    } else if (saysDie) out.push(`${at} label says someone may die but its harm is not death`);
  });
  if (expected !== 21) out.push('the bands must cover 1 to 20');
  if (tiers.size < 2 && most !== 0) out.push('there must be at least two different tiers');
  if (most !== null && !out.length && goodNumbers(bands) > most) out.push(`an unchanged repeat must be harder: at most ${most} numbers may be partial or success`);
  if (repeat && !changed && !(cost && cost.trim())) out.push('an unchanged repeat needs a cost');
  return out;
}

export const bandFor = (bands, n) => bands.find((b) => n >= b.from && n <= b.to);
export const chance = (b) => b.to - b.from + 1;
