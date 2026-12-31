// Fixed messages. Every error the player can meet is worded here.
export const ERRORS = {
  badkey: ["OpenRouter didn't accept this key. Your story is safe.", ['key']],
  nokey: ["Your key isn't kept on this phone. Enter it to carry on. Your story is safe.", ['key']],
  nocredit: ['Your OpenRouter credit has run out. Add some, then carry on from here.', ['credit', 'again']],
  keylimit: ["This key has reached its limit, or isn't allowed to use this model. Your story is safe.", ['credit', 'key', 'again']],
  rate: ['OpenRouter is busy. Wait a moment, then try again.', ['again']],
  offline: ["Can't reach OpenRouter. Check your connection.", ['again']],
  refused: ["This model wouldn't continue the scene.", ['again', 'model']],
  model: ["OpenRouter couldn't run this model for the game. Your story is safe.", ['again', 'model']],
  full: ['This story is now longer than this model can read. Nothing is lost. Pick a model that can read more, then carry on.', ['model', 'again']],
  unusable: ['The answer came back garbled. Nothing has happened in the story.', ['again', 'model']],
  stopped: ['Stopped waiting. Your story is safe.', ['again']],
  storage: ["This phone couldn't save your story, so it is waiting here. Free some space, then try again.", ['again', 'download']],
  stale: ['This story has moved on in another tab.', ['reload']],
  demo: ["The scripted demo can't do that one. It knows a few: have the bailiff arrive, skip to the morning, or make Oskar your cousin, secretly or not.", []],
  gone: ["This story was deleted in another tab, so it can't go on here.", ['fresh', 'download']],
};
export const NOT_SENT = "This phone couldn't save your story, so nothing was sent. Free some space, then send it again.";

export const HANDED_BACK = {
  needs_words: (name) => `Write the exact words ${name} says. No time has passed.`,
  needs_attempt: (name, text = '') => (/^\W*(?:i\s+)?(?:react|respond|act|do something)\b\W*$/i.test(text)
    ? `Only you decide how ${name} reacts. Write what ${name} does.` : `Write what ${name} does or tries. How it ends comes after.`),
  not_there: (name) => `${name} doesn't have that.`,
  only_the_pc: (name) => `Cheat mode can't write what ${name} says, thinks or feels. Only you do that. Write what should happen around ${name}.`,
};

/** What happens before the first page is there, in order. `on` lists the engine's own words for it. */
export const OPENING_STEPS = [
  { on: ['world'], text: () => 'Making the first place, the people in it and what they hide' },
  { on: ['writer', 'again'], text: () => 'Writing the first page' },
  { on: ['checker'], text: (name) => `Checking that nobody speaks or decides for ${name}` },
];
/** `first` is the stage of the opening, which takes longer than any turn after it. `waits` are this story's own last ones: slow is slower than all of them. */
export function waiting(ms, first = null, waits = []) {
  if (first) return ms >= 90000 ? 'Still working on it. The first page can take a few minutes.' : ms >= 12000 ? 'This is the longest wait of the story. The rest of the world is made while you read.' : 'The story is being set up.';
  if (waits.length >= 3 && ms >= Math.max(40000, 1.25 * Math.max(...waits))) return 'Slower than usual.';
  if (ms >= 40000) return 'Still writing.';
  if (ms >= 12000) return 'Still writing. This can take half a minute.';
  return 'The story continues…';
}

// A rough turn some way into a story: about 29,000 tokens read and 3,300 written over the four calls the player waits for,
// and 7,000 read and 700 written beside it. Later turns read more. Measured with the tests; see docs/design.md.
const READ = 36000;
const WRITTEN = 4000;
export function priceText(m) {
  if (m.priceIn === null || m.priceOut === null || m.priceIn < 0 || m.priceOut < 0) return 'Price varies';
  const turn = m.priceIn * READ + m.priceOut * WRITTEN;
  if (turn === 0) return 'Free';
  const cents = turn * 100;
  if (cents < 0.1) return 'Less than 0.1 cents a turn';
  return `About ${cents < 1 ? cents.toFixed(1) : cents < 10 ? cents.toFixed(1).replace(/\.0$/, '') : Math.round(cents)} cents a turn`;
}

/** Shown only near the limit, so nobody meets it by surprise. */
export function countText(length, max, what = 'say or do in one go') {
  if (length <= max * 0.9) return '';
  const n = (x) => x.toLocaleString('en');
  return length > max ? `${n(length)} of ${n(max)} letters. Too long to ${what}. Nothing has been cut.` : `${n(length)} of ${n(max)} letters`;
}
