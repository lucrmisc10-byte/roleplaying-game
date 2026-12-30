// The PC rule, checked in code: no model text may speak, think, feel, choose or act for the player's character.
// It would rather flag an innocent sentence than let a bad one through. It assumes English.
// Known misses are listed in tests/tests.js.

const DOUBLED = new Set('nod step grab stop shrug hug drop tap beg pat plan run get sit put let tug drag grip strip swim win begin spot chat shut hop admit commit regret'.split(' '));
const IRREGULAR = {
  think: 'thought', know: 'knew known', feel: 'felt', say: 'said', tell: 'told', take: 'took taken', go: 'went gone',
  get: 'got', make: 'made', give: 'gave given', find: 'found', stand: 'stood', sit: 'sat', run: 'ran', leave: 'left',
  keep: 'kept', hold: 'held', throw: 'threw thrown', swing: 'swung', begin: 'began begun', speak: 'spoke spoken',
  understand: 'understood', forget: 'forgot forgotten', choose: 'chose chosen', eat: 'ate eaten', drink: 'drank drunk',
  swim: 'swam', draw: 'drew drawn', shake: 'shook shaken', rise: 'rose risen', catch: 'caught', seek: 'sought',
  meet: 'met', lead: 'led', slide: 'slid', mean: 'meant', bring: 'brought', sleep: 'slept', fight: 'fought',
  hide: 'hid', bend: 'bent', do: 'did does done', win: 'won', write: 'wrote', steal: 'stole', strike: 'struck',
};
function forms(base) {
  const out = [base];
  const last = base.at(-1);
  if (/[^aeiou]y$/.test(base)) out.push(base.slice(0, -1) + 'ies', base.slice(0, -1) + 'ied', base + 'ing');
  else if (/(?:s|x|ch|sh|o)$/.test(base)) out.push(base + 'es', base + 'ed', base + 'ing');
  else if (last === 'e') out.push(base + 's', base + 'd', base.slice(0, -1) + 'ing');
  else if (DOUBLED.has(base)) out.push(base + 's', base + last + 'ed', base + last + 'ing');
  else out.push(base + 's', base + 'ed', base + 'ing');
  if (IRREGULAR[base]) out.push(...IRREGULAR[base].split(' '));
  return out;
}
const words = (s) => s.trim().split(/\s+/);
const alt = (bases) => [...new Set(words(bases).flatMap(forms))].sort((a, b) => b.length - a.length).join('|');

// Things a person chooses, says, thinks or feels.
const VERBS = alt(`decide nod realise realize know think feel want need hope fear believe wonder notice remember forget
  understand recognise recognize guess suspect sense trust doubt like love hate regret intend plan choose try agree refuse
  accept admit say tell ask answer reply speak whisper shout mutter murmur call apologise apologize thank beg promise lie
  explain insist laugh smile frown shrug sigh cry grin wince flinch hesitate pause step walk run go come move turn stand sit
  kneel crouch lean reach grab take pick put place push pull open close shut lift raise lower drop throw swing swallow
  hold grip catch follow leave enter cross climb jump back look glance stare watch study gaze listen search check find
  get give hand show pocket draw keep let make start begin continue stop wait stay eat drink sleep wake swim fight hide
  bend shake tap tug drag set do mean seek write steal strike hit kick punch shove head approach return hurry relax tense
  brace prepare manage ignore consider imagine expect enjoy care worry panic calm gather brush touch meet`);
const RESULT = '(?:miss(?:es|ed)?|slip(?:s|ped)?|fall(?:s|en)?|fell|stumble[sd]?|land(?:s|ed)?)';
const SENSE = '(?:see|sees|saw|hear|hears|heard|smell|smells|smelled|smelt)';
const CHOSEN = alt(`reach find grab close curl wrap take push pull go move lift drift travel follow settle turn open form shape
  seek search slide clench press raise drop hover know want remember carry lead touch brush meet pick point trace
  flick dart wander fly shoot linger say ask answer whisper come speak betray grip seize snatch draw`);

const EMOTION = `(?:relief|relieved|fear(?:s|ful)?|afraid|scared|frighten\\w*|terror|terrif\\w+|horror|horrified|panic\\w*|dread\\w*|ang(?:er|ry)|rage|fury|furious|
guilt|guilty|shame|ashamed|joy\\w*|sad|sadness|sorrow\\w*|grief|hope(?:s|ful|less|lessness)?|despair\\w*|anxi(?:ety|ous)|uneas(?:e|y)|worr(?:y|ied|ies)|
disgust\\w*|jealous\\w*|envy|envious|pride|proud|regret\\w*|remorse|love|hatred|hate|lonel\\w+|embarrass\\w*|frustrat\\w+|excite\\w*|curio(?:us|sity)|
suspicio\\w+|doubt\\w*|confus\\w+|nervous\\w*|courage|resolve|determin(?:ed|ation)|nostalgi\\w+|longing|pity|sympathy|gratitude|grateful|
calm(?:ness)?|happy|happiness|glad|miserable|misery|humiliat\\w+|triumph\\w*|satisf\\w+|irritat\\w+|annoy\\w+|resentment|affection|urge|instinct\\w*)`.replace(/\n/g, '');

const PREP = new Set(words(`at to of for with from behind beside near past toward towards over on around round between by against
  about above below beneath under through across into onto in inside outside off without upon opposite facing`));
const AMBIGUOUS = new Set(words('after before until till since like than'));
const STARTS = new Set(words(`and but or so then as while when whenever where if because that what which who how why though although
  once now still here there whether nor yet unless maybe perhaps again instead soon`));
const AFTER_OK = new Set([...PREP, ...AMBIGUOUS, 'and', 'or', 'but', 'who', 'as', 'alone', 'while', 'when', 'where']);

const B = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';
const rx = (s, f = 'iu') => new RegExp(s, f);

const QUOTE = /["“”«»„]|(?:^|[\s(])['‘]\p{L}[^'’]*[.,!?…-]['’]/u;
const JUDGE = rx(`${B}(?:clearly|obviously|lying|liar|dishonest\\w*|hiding something|telling the truth)${E}`);
const SOMETHING = rx(`${B}something(?:['’]s|${E}.*?${B}(?:feels?|felt|seems?|seemed|sounds?|sounded|is|was|isn['’]t))\\s+(?:\\p{L}+\\s+)?(?:wrong|off|amiss|odd|strange|not right|out of place)${E}`);
const NO_THOUGHT = rx(`${B}(?:without (?:quite )?thinking|before you know|despite yourself|in spite of yourself|can['’]t help but)${E}`);
const PARTS = '(?:hands?|fingers?|fingertips|fists?|thumbs?|palms?|foot|feet|eyes?|gaze|arms?|legs?|mouth|lips|tongue|head|shoulders?|knees?|elbows?|body|boots?|voice)';
const PART_ACTS = rx(`${B}your\\s+(?:\\p{L}+\\s+)?${PARTS}\\s+(?:(?:\\p{L}+ly|already|still|then|just)\\s+)*(?:${CHOSEN})${E}`);
const INNER = rx(`${B}your\\s+(?:own\\s+)?(?:mind|thoughts?|memory|memories|instincts?|gut|conscience|attention|curiosity|suspicions?|resolve|mood|feelings?|spirits?)${E}`);
const HEART = rx(`${B}your heart (?:sinks?|sank|leaps?|leapt|aches?|breaks?|soars?|swells?|lifts?|goes out|warms?|hardens?)${E}`);
const ASKED = rx(`${B}(?:do|did|will|would|can|could|should|are|have|had|were) you${E}`);
const GROUP = rx(`${B}(?:two|three|four|both|all|pair) of you\\s+(?!are${E}|were${E}|is${E}|in${E}|at${E}|on${E}|by${E}|with${E}|from${E}|to${E}|and${E}|alone${E}|near${E}|under${E})\\p{L}`);
const HAS_PC = rx(`${B}you(?:r|rs|rself)?${E}`);
const HAS_EMOTION = rx(`${B}${EMOTION}${E}`);
const YOU = rx(`${B}(you)${E}(['’](?:re|ve|ll|d))?`, 'giu');
const VERB_NEXT = rx(`^(?:(?:\\p{L}+ly|just|then|both|all|also|still|never|always|don['’]t|do not|didn['’]t|can['’]t|cannot|can|could|must|will|would)\\s+)*(?:${VERBS})${E}`);
const JOINED = rx(`(?:,|${B}and|${B}then|${B}but|${B}or)\\s+(?:(?:\\p{L}+ly|then)\\s+)*(?:${VERBS})${E}`);
const SENSES = rx(`^(?:(?:can|could|can['’]t|cannot|couldn['’]t|don['’]t|didn['’]t|barely|only|still|also|just|now)\\s+)*${SENSE}${E}(?!\\s+(?:why|that|how|through|yourself|what (?:she|he|they) means?)${E})`);
const RESULTS = rx(`^(?:(?:\\p{L}+ly|just|still)\\s+)*${RESULT}${E}`);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Turn the PC's name, or "the PC", into "you", so one set of rules covers both. */
function asYou(text, pcName, others) {
  const taken = new Set(others.flatMap((n) => words(n)));
  const full = (pcName || '').trim();
  const names = full ? [full, ...words(full).filter((p) => p.length > 1 && !taken.has(p) && /^\p{Lu}/u.test(p))] : [];
  let out = text;
  for (const n of [...new Set(names)].sort((a, b) => b.length - a.length)) {
    out = out.replace(rx(`${B}${escape(n)}['’]s?${E}`, 'gu'), 'your').replace(rx(`${B}${escape(n)}${E}`, 'gu'), 'you');
  }
  return out.replace(rx(`${B}the (?:PC|player character|player)['’]s${E}`, 'giu'), 'your')
    .replace(rx(`${B}the (?:PC|player character|player)${E}`, 'giu'), 'you');
}

function youActs(s, openRoll) {
  for (const m of s.matchAll(YOU)) {
    const before = s.slice(0, m.index);
    const after = s.slice(m.index + m[0].length);
    if (m[2]) return true; // you're, you've, you'll, you'd
    const prev = /([\p{L}'’]+)([^\p{L}'’]*)$/u.exec(before);
    const prevWord = prev ? prev[1].toLowerCase() : '';
    const breakBefore = !prev || /[,;:—–-]/.test(prev[2]);
    const next = after.trimStart();
    if (!prev && /^,/.test(after)) return true; // "You, soaked, step inside."
    if (!/^\s+[\p{L}]/u.test(after)) continue; // nothing follows, so "you" is an object
    const nextWord = /^[\p{L}'’]+/u.exec(next)[0].toLowerCase();
    const start = breakBefore || STARTS.has(prevWord) || /ly$/.test(prevWord);
    const chosen = VERB_NEXT.test(next);
    let subject;
    if (start) subject = !AFTER_OK.has(nextWord) || chosen;
    else if (AMBIGUOUS.has(prevWord)) subject = chosen;
    else subject = chosen && !PREP.has(prevWord);
    if (!subject) continue;
    if ((SENSES.test(next) || (openRoll && RESULTS.test(next))) && !JOINED.test(next)) continue;
    return true;
  }
  return false;
}

export function splitSentences(text) {
  const safe = String(text).replace(/\b(Mr|Mrs|Ms|Dr|St)\./g, '$1\u0001');
  return (safe.match(/[^.!?…\n]+(?:[.!?…]+["”’')\]]*|\n|$)|[.!?…]+/g) || [])
    .map((s) => s.replace(/\u0001/g, '.').trim()).filter(Boolean);
}

/** Why a sentence breaks the PC rule, or null. kind: 'narrator', 'body' or 'event'. */
export function sentenceProblem(sentence, { kind = 'narrator', pcName = '', npcNames = [], openRoll = false } = {}) {
  const s = asYou(sentence, pcName, npcNames);
  if (QUOTE.test(s)) return 'quotation marks';
  if (JUDGE.test(s)) return 'judges for the player';
  if (SOMETHING.test(s) || NO_THOUGHT.test(s)) return "gives the PC's thoughts";
  if (INNER.test(s) || HEART.test(s)) return "gives the PC's thoughts";
  if (HAS_EMOTION.test(s) && (kind === 'body' || HAS_PC.test(s))) return "gives the PC's emotions";
  if (PART_ACTS.test(s) || GROUP.test(s) || ASKED.test(s) || youActs(s, openRoll)) return 'acts for the PC';
  return null;
}

/** The sentences in a text that break the rule. */
export const badSentences = (text, ctx) => splitSentences(text).filter((s) => sentenceProblem(s, ctx));

/** The text with every flagged sentence taken out. */
export function withoutBad(text, ctx) {
  if (!badSentences(text, ctx).length) return text.trim();
  return splitSentences(text).filter((s) => !sentenceProblem(s, ctx)).join(' ').trim();
}

// ---- Secrets ----

const tokens = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').match(/[\p{L}\p{N}]+/gu) || [];
function runs(text, n = 5) {
  const t = tokens(text);
  const out = [];
  for (let i = 0; i + n <= t.length; i += 1) out.push(t.slice(i, i + n).join(' '));
  return out;
}
/** A test for text that repeats 5 or more words in a row from any secret. */
export function leakTest(secrets) {
  const known = new Set(secrets.flatMap((s) => runs(s)));
  return (text) => runs(text).some((r) => known.has(r));
}
