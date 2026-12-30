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
  needs_attempt: (name) => `Write what ${name} tries, not how it ends.`,
  not_there: (name) => `${name} doesn't have that.`,
  only_the_pc: (name) => `Cheat mode can't write what ${name} says, thinks or feels. Only you do that. Write what should happen around ${name}.`,
};

export function waiting(ms) {
  if (ms >= 40000) return 'Slower than usual.';
  if (ms >= 12000) return 'Still writing. This can take half a minute.';
  return 'The story continues…';
}

// A rough turn: about 12,000 tokens read and 1,700 written, over four calls.
export function priceText(m) {
  if (m.priceIn === null || m.priceOut === null || m.priceIn < 0 || m.priceOut < 0) return 'Price varies';
  const turn = m.priceIn * 12000 + m.priceOut * 1700;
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
