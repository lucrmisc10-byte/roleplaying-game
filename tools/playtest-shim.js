// Playtesting only, and only served by tools/playtest.ps1. It stands in for OpenRouter: every question the game
// asks a model is left in a folder, and whoever plays the model writes the answer there. No key, no network, no cost.
(() => {
const real = window.fetch.bind(window);
const MODEL = { id: 'playtest/agent', name: 'Playtest agent', context_length: 128000, supported_parameters: ['structured_outputs'], pricing: { prompt: '0', completion: '0' } };
const reply = (data) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

window.fetch = async (url, options = {}) => {
  const at = String(url);
  if (!at.startsWith('https://openrouter.ai/')) return real(url, options);
  if (at.endsWith('/key')) return reply({ data: { limit_remaining: 1 } });
  if (at.endsWith('/models')) return reply({ data: [MODEL] });
  const id = await (await real('/playtest/ask', { method: 'POST', body: options.body })).text();
  for (;;) {
    if (options.signal?.aborted) throw new DOMException('Stopped', 'AbortError');
    const res = await real(`/playtest/answer?id=${id}`);
    if (res.status === 200) return reply({ choices: [{ finish_reason: 'stop', message: { content: await res.text() } }] });
    await pause(400);
  }
};
if (!localStorage.getItem('rpg.key')) localStorage.setItem('rpg.key', 'playtest-not-a-key');
})();
