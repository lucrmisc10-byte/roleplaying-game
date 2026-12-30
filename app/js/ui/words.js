// Fixed messages. Every error the player can meet is worded here.
export const ERRORS = {
  badkey: ["OpenRouter didn't accept this key. Your story is safe.", ['key']],
  nokey: ["Your key isn't kept on this phone. Enter it to carry on. Your story is safe.", ['key']],
  nocredit: ['Your OpenRouter credit has run out. Add some, then carry on from here.', ['credit', 'again']],
  keylimit: ["This key has reached its limit, or isn't allowed to use this model. Your story is safe.", ['credit', 'key', 'again']],
  rate: ['Too many requests just now. Wait a moment.', ['again']],
  offline: ["Can't reach OpenRouter. Check your connection.", ['again']],
  refused: ["This model wouldn't continue the scene.", ['again', 'model']],
  model: ["OpenRouter couldn't run this model for the game. Your story is safe.", ['again', 'model']],
  unusable: ["The reply couldn't be used. Nothing has happened in the story.", ['again']],
  stopped: ['Stopped waiting. Your story is safe.', ['again']],
  storage: ["This phone couldn't save your story, so it is waiting here. Free some space, then try again.", ['again', 'download']],
  stale: ['This story has moved on in another tab.', ['reload']],
};
export const NOT_SENT = "This phone couldn't save your story, so nothing was sent. Free some space, then send it again.";

export const HANDED_BACK = {
  needs_words: (name) => `Write the exact words ${name} says. No time has passed.`,
  needs_attempt: (name) => `Say what ${name} tries to do.`,
  not_there: (name) => `${name} doesn't have that.`,
};

export function waiting(ms) {
  if (ms >= 40000) return 'Slower than usual.';
  if (ms >= 12000) return 'Still writing. This can take half a minute.';
  return 'The story continues…';
}

// A rough turn: about 11,000 tokens read and 1,600 written, over three calls.
export function priceText(m) {
  if (m.priceIn === null || m.priceOut === null || m.priceIn < 0 || m.priceOut < 0) return 'Price varies';
  const turn = m.priceIn * 11000 + m.priceOut * 1600;
  if (turn === 0) return 'Free';
  const cents = turn * 100;
  if (cents < 0.1) return 'Less than 0.1 cents a turn, roughly';
  return `About ${cents < 1 ? cents.toFixed(1) : cents < 10 ? cents.toFixed(1).replace(/\.0$/, '') : Math.round(cents)} cents a turn, roughly`;
}
