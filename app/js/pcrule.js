// The PC rule, checked in code: no model text may speak, think, feel, choose or act for the player's character.
// There are two tiers. The blunt one holds only near-certain breaks and always applies. The strict one is the fallback for the
// Checker, the model call that does the real reading. Both tiers assume English; the Checker does not.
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
const VERB_BASES = `decide nod realise realize know think feel want need hope fear believe wonder notice remember forget
  understand recognise recognize guess suspect sense trust doubt like love hate regret intend plan choose try agree refuse
  accept admit say tell ask answer reply speak whisper shout mutter murmur call apologise apologize thank beg promise lie
  explain insist laugh smile frown shrug sigh cry grin wince flinch hesitate pause step walk run go come move turn stand sit
  kneel crouch lean reach grab take pick put place push pull open close shut lift raise lower drop throw swing swallow
  hold grip catch follow leave enter cross climb jump back look glance stare watch study gaze listen search check find
  get give hand show pocket draw keep let make start begin continue stop wait stay eat drink sleep wake swim fight hide
  bend shake tap tug drag set do mean seek write steal strike hit kick punch shove head approach return hurry relax tense
  brace prepare manage ignore consider imagine expect enjoy care worry panic calm gather brush touch meet`;
const VERBS = alt(VERB_BASES);
// What a throw of the dice may do to the PC, with "you" as the subject.
const RESULT_BASES = `miss slip fall stumble land hit lose drop catch strike knock graze scrape bang crash trip tumble skid slide get reach break
  cut burn scald split bruise twist wrench crack bite choke cough gasp bleed hurt tear sprawl topple swing end jar`;
const RESULT = `(?:${alt(RESULT_BASES)}|fallen|fell|broke|got|(?:go|goes|went|come|comes|came) (?:down|over|under|up|away|off|flying|sprawling|through|out|backwards?|back)|(?:hold|holds|held) on|(?:take|takes|took) [^.]*(?:elbow|blow|fist|hit|punch|fall|knock|boot|weight|force|tumble|kick))`;
const ROLLED = new Set(words(`${RESULT_BASES} go come hold take`));
const CHOICES = alt(words(VERB_BASES).filter((v) => !ROLLED.has(v)).join(' '));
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
const JOINED_ON_ROLL = rx(`(?:,|${B}and|${B}then|${B}but|${B}or)\\s+(?:(?:\\p{L}+ly|then)\\s+)*(?:${CHOICES})${E}`);
const SENSES = rx(`^(?:(?:can|could|can['’]t|cannot|couldn['’]t|don['’]t|didn['’]t|barely|only|still|also|just|now)\\s+)*${SENSE}${E}(?!\\s+(?:why|that|how|through|yourself|what (?:she|he|they) means?)${E})`);
const RESULTS = rx(`^(?:(?:\\p{L}+ly|just|still)\\s+)*${RESULT}${E}`);
const NUMB = rx(`^(?:can['’]t|cannot|can barely|can hardly)\\s+feel your\\s+${PARTS}${E}`);
// After a roll, "your fist meets bone" is the blow landing, not a choice.
const PART_LANDS = rx(`${B}your\\s+(?:\\p{L}+\\s+)?${PARTS}\\s+(?:${alt(words(RESULT_BASES).filter((v) => !['reach', 'catch', 'get'].includes(v)).join(' '))}|meets?|met|goes|went|comes|came)${E}`);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Name parts that are never the PC's name on their own, and names that are also ordinary words.
const NOT_NAMES = new Set(words('the of a an and von van der den de la du le el al bin ibn sir lady lord dr mr mrs ms miss captain saint st old young'));
const ORDINARY = new Set(words(`will may mark rose grace hope faith joy art bill jack rob sue pat drew dawn june april august summer autumn winter
  ivy lily daisy violet iris amber ruby pearl olive heather hazel holly robin jay martin wade grant chase hunter mason cooper carter baker
  smith miller cook king long short white black brown green gray grey stone wood woods hill river rivers brook lane field west north east
  south day knight page reed frank ernest max buck cliff dale glen heath penny nick trip ace angel star sky storm ash red blue raven wolf
  fox crow shadow ghost stranger bishop porter fisher shepherd marshal major cash rich miles price bond bell ball best good wise swift bird
  finch marsh ford bridge church castle garden light night moon sun rain snow frost wind sand dust silver gold steel iron ember blaze`));

/** Turn the PC's name, or "the PC", into "you", so one set of rules covers both. Case is ignored unless the name is also a word. */
function asYou(text, pcName, others) {
  const taken = new Set(others.flatMap((n) => words(n.toLowerCase())));
  const full = (pcName || '').trim().replace(/\s+/g, ' ');
  const parts = full.includes(' ') ? words(full).filter((p) => p.length > 1 && !NOT_NAMES.has(p.toLowerCase()) && !taken.has(p.toLowerCase())) : [];
  let out = text;
  for (const n of [...new Set([full, ...parts])].filter(Boolean).sort((a, b) => b.length - a.length)) {
    const low = n.toLowerCase();
    const word = ORDINARY.has(low);
    const pattern = word ? `(?:${escape(low[0].toUpperCase() + low.slice(1))}|${escape(low.toUpperCase())})` : escape(n);
    const flags = word ? 'gu' : 'giu';
    out = out.replace(rx(`${B}${pattern}['’]s?${E}`, flags), 'your');
    const whole = out;
    out = whole.replace(rx(`${B}${pattern}${E}`, flags), (m, at) => {
      if (!word || whole.slice(0, at).trim()) return 'you';
      // "Will nods." is a person; "Will the rain stop?" is not.
      const next = /^\s+(\p{L}+)/u.exec(whole.slice(at + m.length))?.[1] || '';
      return /(?:s|ed)$/.test(next) && VERB_NEXT.test(next) ? 'you' : m;
    });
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
    if ((SENSES.test(next) || NUMB.test(next)) && !JOINED.test(next)) continue;
    if (openRoll && RESULTS.test(next) && !JOINED_ON_ROLL.test(next)) continue;
    return true;
  }
  return false;
}

export function splitSentences(text) {
  const safe = String(text).replace(/\b(Mr|Mrs|Ms|Dr|St)\./g, '$1\u0001');
  return (safe.match(/[^.!?…。！？\n]+(?:[.!?…。！？]+["”’')\]»]*|\n|$)|[.!?…。！？]+/g) || [])
    .map((s) => s.replace(/\u0001/g, '.').trim()).filter(Boolean);
}

/**
 * The strict tier, for when the Checker is unavailable. It flags plenty of innocent sentences.
 * Returns why a sentence breaks the PC rule, or null. kind: 'narrator', 'body' or 'event'.
 */
export function sentenceProblem(sentence, { kind = 'narrator', pcName = '', npcNames = [], openRoll = false } = {}) {
  const s = asYou(sentence, pcName, npcNames);
  if (QUOTE.test(s)) return 'quotation marks';
  if (JUDGE.test(s)) return 'judges for the player';
  if (SOMETHING.test(s) || NO_THOUGHT.test(s)) return "gives the PC's thoughts";
  if (INNER.test(s) || HEART.test(s)) return "gives the PC's thoughts";
  if (HAS_EMOTION.test(s) && (kind === 'body' || HAS_PC.test(s))) return "gives the PC's emotions";
  if ((PART_ACTS.test(s) && !(openRoll && PART_LANDS.test(s))) || GROUP.test(s) || ASKED.test(s) || youActs(s, openRoll)) return 'acts for the PC';
  return null;
}

// ---- The blunt tier: near-certain breaks only ----

// Always a choice, a thought or speech, even in the result of a roll.
const HARD_BASES = `decide realise realize know think want need hope fear believe wonder remember forget recognise recognize guess suspect intend agree
  refuse regret say tell ask answer reply whisper shout mutter murmur apologise apologize thank beg promise explain insist admit confess
  nod shrug smile frown sigh laugh grin hesitate consider imagine forgive surrender`;
const HARD = alt(HARD_BASES);
const BACK_OFF = `(?:backs?|backed) (?:down|off|away|out)|(?:turns?|turned) (?:away|back)|(?:walks?|walked) (?:away|off)|(?:runs?|ran) (?:away|off)|(?:steps?|stepped) (?:back|away|aside|in|inside|forward)|(?:gives?|gave) (?:up|in)|lets? (?!go${E})`;
// A choice too, unless a roll has just decided how the attempt ends.
const MOVES = alt('grab take reach step walk sit kneel follow turn pick pull push cross climb enter lean hurry hand look glance stare watch study search open close');
const ADVERBS = "(?:(?:\\p{L}+ly|just|then|also|still|never|always|don['’]t|do not|didn['’]t|can['’]t|cannot|can only|could|must|will|would)\\s+)*";
const BLUNT = [true, false].map((rolled) => {
  const verbs = `(?:${HARD}|${BACK_OFF}${rolled ? '' : `|${MOVES}`})`;
  return { next: rx(`^${ADVERBS}${verbs}${E}`), joined: rx(`(?:,|${B}and|${B}then|${B}but)\\s+${ADVERBS}${verbs}${E}`) };
});
const HARD_NEXT = rx(`^${ADVERBS}(?:${HARD})${E}`);
// The body showing a feeling: tears, a laugh, a smile, a blush. Fine if the player typed it, or if something outside causes it.
const CAUSE = rx(`(?:${B}(?:with|from|in|against|at|under|after)\\s+(?:(?!your${E})\\p{L}+\\s+){0,3}?|^(?:the|a)\\s+(?:\\p{L}+\\s+)?)(?:cold|wind|frost|ice|snow|rain|sleet|smoke|steam|dust|sand|salt|onions?|pepper|heat|fire|stove|oven|sun|sunlight|glare|light|ale|beer|wine|brandy|drink|blow|punch|slap|pain|coughing|fever|tiredness|effort|climb|running|spray|soap|grit|ash|fumes|smell|stench)${E}`);
const FACE = '(?:mouth|lips?|face|throat|chest|cheeks?|neck|beard|chin|nose)';
const SHOWS = [
  { typed: /\b(?:weep|wept|cry|cries|cried|crying|sob\w*|tears?|bawl\w*)\b/i, is: [
    rx(`${B}your eyes\\s+(?:\\p{L}+ly\\s+)?(?:fills?|filled|wells?|welled|brims?|brimmed|spills?|spilled|overflows?|run over|mist)${E}`),
    rx(`(?<!${B}(?:his|her|their)\\s+)(?<!['’]s\\s+)${B}(?:a\\s+)?tears?\\s+(?:\\p{L}+ly\\s+)?(?:runs?|rolls?|slides?|falls?|slips?|tracks?|streams?|spills?|comes?|starts?|wells?|stands?|drips?)${E}[^.;]*${B}your\\s+(?:eyes|${FACE})${E}`),
    rx(`${B}you\\s+(?:\\p{L}+ly\\s+)?(?:weep|wept|sob|sobbed|cry|cried)${E}(?!\\s+out)`),
    rx(`${B}(?:your throat\\s+(?:tightens?|closes|thickens?)|a lump\\s+(?:rises?|forms?|comes?|sits?|grows?)[^.;]*${B}your throat)${E}`),
  ] },
  { typed: /\b(?:laugh\w*|chuckl\w*|giggl\w*|smil\w*|grin\w*|smirk\w*|sob\w*|cry\w*|weep\w*)\b/i, is: [
    rx(`${B}(?:a|the)\\s+(?:\\p{L}+\\s+)?(?:laugh|chuckle|giggle|sob|whimper|smile|grin)\\s+[^.;]*?(?:${B}(?:escapes?|from|out of)\\s+you${E}|${B}your\\s+${FACE}${E})`),
    rx(`${B}your\\s+(?:mouth|lips?|chin)\\s+(?:\\p{L}+ly\\s+)?(?:curves?|quirks?|curls?|twitch\\p{L}*|trembles?|quivers?|wobbles?|turns? up)${E}`),
  ] },
  { typed: /\b(?:blush\w*|flush\w*|redden\w*)\b/i, is: [rx(`${B}(?:your\\s+(?:cheeks?|face|ears?|neck)\\s+(?:\\p{L}+ly\\s+)?(?:flush(?:es)?|reddens?|blush(?:es)?|colou?rs?|(?:goes|go|turns?|grows?)\\s+(?:red|pink|hot|crimson))|a (?:blush|flush)\\s+[^.;]*${B}your\\s+${FACE})${E}`)] },
  { typed: /\b(?:shak\w*|trembl\w*|shiver\w*|shudder\w*)\b/i, is: [rx(`${B}your?${E}[^.;]*${B}(?:shak|trembl|shiver|shudder)\\p{L}*\\s+(?:with|from|in)\\s+(?:\\p{L}+\\s+)?${EMOTION}${E}`)] },
];
const showsFeeling = (s, typed) => !CAUSE.test(s) && SHOWS.some((x) => !x.typed.test(typed) && x.is.some((r) => r.test(s)));
const COORDINATE = new Set(['and', 'then', 'but', 'so']);
const MOOD = '(?:afraid|scared|frightened|terrified|angry|furious|sad|happy|glad|relieved|ashamed|guilty|nervous|anxious|worried|jealous|lonely|proud|embarrassed|humiliated|excited|curious|confused|disgusted|grateful|determined|upset)';
const YOU_MOOD = rx(`${B}you(?:['’]re|\\s+(?:are|were|feel|feels|felt|is|was|become|becomes|grow|grows))\\s+(?:(?:\\p{L}+ly|so|too|very|more|a little|a bit)\\s+)*${MOOD}${E}`);
const PASSION = 'relief|fear|panic|dread|anger|rage|guilt|shame|joy|sadness|sorrow|grief|hope|despair|anxiety|unease|terror|horror|disgust|jealousy|pride|regret|remorse|loneliness|embarrassment|excitement|curiosity|suspicion|doubt';
const SEIZED = rx(`(?:^|[,;]\\s*|${B}and\\s+)(?:\\p{L}+\\s+){0,4}?(?:${PASSION})\\s+(?:\\p{L}+ly\\s+)?(?:${alt('wash grip fill flood take rise settle creep run hit surge twist knot sweep steal prick pull tug claw clutch seize come')}|crept|swept)${E}`);
const HAND_ACTS = rx(`${B}your\\s+(?:\\p{L}+\\s+)?(?:hands?|fingers?|fists?)\\s+(?:(?:\\p{L}+ly|already|then)\\s+)*(?:${alt('find reach grab curl wrap take pick snatch seize')}|(?:closes?|closed) (?:around|on|over))${E}`);
const OWN_MIND = rx(`${B}(?:your\\s+(?:own\\s+)?(?:mind|thoughts|conscience|instincts?)|(?:occurs|occurred|dawns|dawned) (?:to|on) you)${E}`);
const FEELS_WRONG = rx(`${B}something${E}.*?${B}(?:feels?|felt|seems?|seemed)\\s+(?:\\p{L}+\\s+)?(?:wrong|off|amiss|odd|strange|not right|out of place)${E}`);
const LIAR = rx(`${B}(?:[Ss]he|[Hh]e|[Tt]hey|\\p{Lu}\\p{L}+)(?:['’](?:s|re)|\\s+(?:is|are|was|were))\\s+(?:clearly |obviously |plainly )?(?:lying(?!\\s+(?:on|in|by|down|across|under|beside|there|where|face|flat|awake|at|near|along|still|open|against|between)${E})|hiding something|telling the truth)${E}`, 'u');
const WHAT_NOW = rx(`${B}what (?:do|will|would) you (?:do|say)${E}`);
const WRITTEN = rx(`${B}(?:signs?|reads?|written|writing|letters?|labels?|notes?|chalk\\p{L}*|painted|carved|poster|board)${E}`);

/**
 * The blunt tier. Labels and reasons beside the dice use it with openRoll set.
 * `history` is the player's own text about the PC. The first page may retell it, so a past step is let through there,
 * and so is a past verb the player used; the Checker compares the rest.
 */
/** "You are Josie Tarrant, known to the trade as Jack" says who somebody is, not what they do. */
const KNOWN_AS = /,\s+(?:(?:also|better|once|still)\s+)?(?:known|called|named|born)\s+(?=(?:to|as|in|on|by|for|at)\b)/giu;
export function bluntProblem(sentence, { kind = 'narrator', pcName = '', npcNames = [], openRoll = false, history = null, deed = null, shown = '' } = {}) {
  const s = asYou(sentence, pcName, npcNames).replace(KNOWN_AS, ' ');
  if (/^["“«„]/.test(s) && !WRITTEN.test(s)) return 'pc_words';
  if (LIAR.test(s) || FEELS_WRONG.test(s)) return 'judges';
  if (YOU_MOOD.test(s) || (SEIZED.test(s) && (kind === 'body' || HAS_PC.test(s))) || showsFeeling(s, `${deed || ''} ${history || ''}`)) return 'pc_feeling';
  if (OWN_MIND.test(s) || (NO_THOUGHT.test(s) && HAS_PC.test(s))) return 'pc_thought';
  if (WHAT_NOW.test(s) || (!openRoll && (deed === null || STILL.test(deed)) && HAND_ACTS.test(s))) return 'pc_action';
  const { next, joined } = BLUNT[openRoll ? 0 : 1];
  for (const m of s.matchAll(YOU)) {
    if (m[2]) continue;
    const prev = /([\p{L}'’]+)([^\p{L}'’]*)$/u.exec(s.slice(0, m.index));
    const word = prev ? prev[1].toLowerCase() : '';
    const clause = !prev || /[,;:—–-]/.test(prev[2]) || COORDINATE.has(word);
    const rest = s.slice(m.index + m[0].length).trimStart().replace(/^,[^,]*,\s*/, '');
    if (history !== null && isHistory(rest, history)) continue;
    if (deed !== null && !STILL.test(deed)) {
      if ((clause || STARTS.has(word)) && beyond(rest, deed, openRoll, shown)) return 'pc_action';
      continue;
    }
    if (clause ? next.test(rest) || (/^\p{L}/u.test(rest) && !PREP.has(/^\p{L}+/u.exec(rest)[0].toLowerCase()) && joined.test(rest)) : STARTS.has(word) && HARD_NEXT.test(rest)) return 'pc_action';
  }
  return null;
}

// Playing out what was typed: moving, reaching and pushing are part of nearly any action, and the Checker judges how far they go.
// These are things of their own, so they need to have been typed.
const OF_ITS_OWN = words(`${HARD_BASES} give hand pay offer accept sign kiss hug kill stab shoot strike hit punch kick steal pocket drink eat swallow
  kneel bow salute wave follow leave return buy sell throw sleep sit wake choose try search greet wink wait hide flee`);
// Someone who only waits or looks has no movement to play out, so the usual rule holds.
const STILL = /^\s*(?:i\s+)?(?:just\s+|only\s+|keep\s+)?(?:wait|listen|stay|rest|do nothing|say nothing|nothing|think|sleep)(?:ing|s)?\b/i;
const BASE_OF = new Map(OF_ITS_OWN.flatMap((b) => forms(b).map((f) => [f, b])));
const ROLLED_WORDS = new Set(words(RESULT_BASES).flatMap(forms));
const VERBS_AFTER = rx(`(?:^|,|${B}and|${B}then|${B}but)\\s*${ADVERBS}(\\p{L}+)`, 'giu');
// Someone who typed that they get up or out may have to kick a blanket off their legs to do it. Kicking anybody is still a thing of its own.
const GETS_FREE = /\b(?:get|stand|climb|crawl|wriggle|struggle|roll|break|come)\b[^.,;"“]*\b(?:up|out|off|free|loose)\b/i;
const OFF_ME = rx(`^[^.,;]*?${B}(?:off|from|clear of|free of)\\s+your\\s+(?:\\p{L}+\\s+)?(?:${PARTS}|shins?|ankles?|thighs?|calves|face|chest|back)${E}`);
function beyond(rest, deed, openRoll, shown = '') {
  const typed = new Set((`${deed} ${shown}`.toLowerCase().match(/\p{L}+/gu) || []).map((w) => BASE_OF.get(w) || w));
  const clause = rest.split(/[;:—–]/)[0];
  const other = /\b(?:who|he|she|they|it|the|a|an|his|her|their|\p{Lu}\p{L}+)\s+(?:\p{L}+\s+)?$/u; // someone else has become the subject
  return [...clause.matchAll(VERBS_AFTER)].some((m) => {
    const verb = m[1].toLowerCase();
    const base = BASE_OF.get(verb);
    if (!base || typed.has(base) || (openRoll && ROLLED_WORDS.has(verb))) return false;
    // "You give it one tug", where the events have the tug.
    const noun = base === 'give' && /^\s+(?:it|them)\s+(?:an?|one|another)\s+(?:\p{L}+\s+)?(\p{L}+)/iu.exec(clause.slice(m.index + m[0].length))?.[1];
    if (noun && new RegExp(`\\b${noun}\\b`, 'iu').test(shown)) return false;
    if (['kick', 'throw'].includes(base) && GETS_FREE.test(deed) && OFF_ME.test(clause.slice(m.index + m[0].length))) return false;
    return m.index === 0 || !other.test(clause.slice(0, m.index + m[0].length - m[1].length));
  });
}

const PAST = new Set(words(`${VERB_BASES} promise carry work drive travel`).flatMap((b) => [...forms(b).filter((f) => /ed$/.test(f)), ...(IRREGULAR[b] || '').split(' ')]).filter(Boolean));
const MOVED = new Set(words('grab take reach step walk sit kneel follow turn pick pull push cross climb enter lean hurry hand look glance stare watch study search open close').flatMap(forms));
function isHistory(rest, history) {
  const verb = rx(`^${ADVERBS}(\\p{L}+)`).exec(rest)?.[1].toLowerCase();
  return !!verb && PAST.has(verb) && (MOVED.has(verb) || rx(`${B}${escape(verb)}${E}`).test(history));
}

// ---- Speech that is only summarised ----

const TELLS = `(?:${words('says asks tells replies answers explains mentions announces remarks insists admits claims warns promises suggests').join('|')})`;
const NOT_A_PERSON = `${B}(?:clock|sign|notice|letter|paper|label|map|note|bill|page|book|board|plaque|card|poster|list|ledger|line|hand|writing|ink|inscription|song|singing|echo|verse|chalk|it|nobody|no one|none)\\s+${ADVERBS}$`;
const SAYS = new RegExp(`${B}${TELLS}${E}`, 'giu');
const SAYS_NOTHING = /^\s*(?:nothing|(?:something|a thing|things|a word|a few words) (?:about|to|in|into|over|under|behind|at|that nobody)|from|again|back|in|with (?:an?|the|his|her|their|its)|no more|no word|not a word|(?:the|a) (?:door|knock|bell|time)|grace)\b/i;
const OTHER_TELLING = rx(`${B}(?:calls (?:him|her|them)sel(?:f|ves)|introduces (?:him|her|them)sel(?:f|ves)|gives (?:his|her|their|a) name|names (?:his|her|their|a) price|(?:is|are) (?:asking|telling|saying|explaining)|(?:said|told|asked) (?:you|him|her|them|that|if|whether))${E}`);
/** Someone in the story speaks, but their words aren't given. */
export function reportedSpeech(text) {
  if (OTHER_TELLING.test(text)) return true;
  return [...text.matchAll(SAYS)].some((m) => !new RegExp(NOT_A_PERSON, 'iu').test(text.slice(0, m.index)) && !SAYS_NOTHING.test(text.slice(m.index + m[0].length)));
}

// ---- The Keeper's notes ----

const MINDS = alt(`decide realise realize know think want hope fear believe wonder notice guess suspect sense trust doubt love hate regret intend
  imagine consider feel enjoy worry understand recognise recognize remember forget`);
const MIND_NEXT = rx(`^${ADVERBS}(?:${MINDS})${E}`);
const MIND_JOINED = rx(`(?:,|${B}and|${B}then|${B}but)\\s+${ADVERBS}(?:${MINDS})${E}`);
const THEIR_QUESTION = /\b(?:asks?|asked|asking)\b[^.;!?]*\b(?:what|whether|if|how|who|where|why|which|when)\s*$/i;
/**
 * For notes about what has happened. The PC did what was typed, so doing and saying are fine here.
 * Thoughts, feelings and verdicts are not.
 */
export function recapProblem(sentence, { pcName = '', npcNames = [] } = {}) {
  const s = asYou(sentence, pcName, npcNames);
  if (LIAR.test(s) || FEELS_WRONG.test(s)) return 'judges for the player';
  if (YOU_MOOD.test(s) || (SEIZED.test(s) && HAS_PC.test(s))) return "gives the PC's feelings";
  if (OWN_MIND.test(s) || (NO_THOUGHT.test(s) && HAS_PC.test(s))) return "gives the PC's thoughts";
  for (const m of s.matchAll(YOU)) {
    const word = /([\p{L}'’]+)[^\p{L}'’]*$/u.exec(s.slice(0, m.index))?.[1].toLowerCase() || '';
    if (PREP.has(word)) continue;
    if (THEIR_QUESTION.test(s.slice(0, m.index))) continue; // "She asks what you want for it" is her question, not the PC's wish
    const rest = s.slice(m.index + m[0].length).trimStart();
    if (MIND_NEXT.test(rest) || MIND_JOINED.test(rest.split(/[;:.]/)[0]) && !/\b(?:who|he|she|they|it)\b/i.test(rest)) return "gives the PC's thoughts";
  }
  return null;
}

// ---- Using a tier ----

/** The sentences in a text that break the rule. */
export const badSentences = (text, ctx, test = sentenceProblem) => splitSentences(text).filter((s) => test(s, ctx));

/** The text with every flagged sentence taken out. */
export function withoutBad(text, ctx, test = sentenceProblem) {
  if (!badSentences(text, ctx, test).length) return text.trim();
  return splitSentences(text).filter((s) => !test(s, ctx)).join(' ').trim();
}

// ---- Spoken lines ----

const TAG_VERBS = 'says|said|asks|asked|mutters|muttered|murmurs|murmured|whispers|whispered|adds|added|replies|replied|calls|called|snaps|snapped|sighs|sighed';

/**
 * A spoken line may hold only words said aloud. Returns the leading spoken part, and whether anything else was in it:
 * quotation marks that close and reopen, stage directions, or narration.
 */
export function spokenOnly(line, { speaker = '', names = [] } = {}) {
  const any = (list) => list.filter(Boolean).flatMap((n) => [n, words(n)[0]]).map(escape).join('|') || '(?!)';
  let t = line.trim().replace(rx(`^(?:${any([speaker])}):\\s*`), '');
  if (/^["“”«„]/.test(t)) t = t.slice(1).replace(/["“”»]$/, '');
  else if (/["”»]$/.test(t) && (t.match(/["“”«»„]/g) || []).length % 2) t = t.slice(0, -1);
  if (/^['‘]/.test(t) && /[.,!?…]['’](?=\s|$)/.test(t)) t = t.slice(1).replace(/([.,!?…])['’]$/, '$1');
  t = t.trim().replace(/([\p{L},]\s)\*(\p{L}+)\*/gu, (m, before, w) => (/(?:s|ing|ly)$/.test(w) ? m : before + w)); // emphasis, not a direction
  let broken = false;
  for (let m; (m = /^(?:\*[^*]*\*|\([^)]*\)|\[[^\]]*\]|_[^_]*_)\s*/.exec(t));) { broken = true; t = t.slice(m[0].length); }

  t = t.replace(/\s*\([^)]*\)/g, () => { broken = true; return ''; }); // an aside goes, the rest of the line stays

  const cuts = [/[*([\n]|(?:^|\s)_(?=\p{L})/u.exec(t)?.index];
  let open = 0;
  for (const m of t.matchAll(/["“”«»„]/g)) {
    const opening = /(?:^|[\s([—–-])$/.test(t.slice(0, m.index)) && /^\S/.test(t.slice(m.index + 1));
    if (opening) open += 1;
    else if (open) open -= 1;
    else { cuts.push(m.index); break; }
  }
  const single = /[.,!?…](['’])(?=\s|$)/.exec(t);
  if (single && !/(?:^|\s)['‘]\p{L}/u.test(t.slice(0, single.index))) cuts.push(single.index + 1);
  const at = (re) => { const m = re.exec(t); if (m) cuts.push(m.index + m[1].length); };
  at(rx(`(^|[.!?…]\\s+)(?:${any([speaker])})(?:\\s+\\p{Lu}\\p{L}+)?\\s+(?:${VERBS})(?<=s|ed)${E}`));
  at(rx(`([,!?…]\\s+)(?:she|he|they|${any([speaker])})\\s+(?:${TAG_VERBS}),\\s*\\p{L}+ing${E}`));
  at(rx(`(^|\\s)(?:${any(names)}):\\s`));

  const cut = Math.min(...cuts.filter((x) => x !== undefined), t.length);
  if (cut === t.length) return { text: t, broken };
  return { text: t.slice(0, cut).trim().replace(/[\s,;:–—-]+$/, '.').replace(/^\.$/, ''), broken: true };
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
