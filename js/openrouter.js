// The only module that talks to OpenRouter, and the only one that touches the key.
// Raw error bodies are read for their code and then dropped: they are never shown, logged or thrown.
import { GameError } from './errors.js';

const BASE = 'https://openrouter.ai/api/v1';
const WAITS = [2000, 6000];
const RETRY = new Set([408, 429, 502, 503]);
const EFFORTS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

const realSleep = (ms, signal) => new Promise((resolve, reject) => {
  const stop = () => { clearTimeout(t); reject(new GameError('stopped')); };
  const t = setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(); }, ms);
  if (signal?.aborted) stop();
  else signal?.addEventListener('abort', stop, { once: true });
});

function kindFor(status, error) {
  if (status === 401) return 'badkey';
  if (status === 402) return 'nocredit';
  if (status === 403) return error?.metadata?.reasons ? 'refused' : 'keylimit';
  if (status === 429) return 'rate';
  if (status === 400 || status === 404) return 'model';
  return 'unusable';
}

export function pickModel(m) {
  const p = m.supported_parameters || [];
  const price = (v) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const r = m.reasoning && typeof m.reasoning === 'object' ? m.reasoning : null;
  return {
    id: m.id,
    name: m.name || m.id,
    context: m.context_length || 0,
    structured: p.includes('structured_outputs'),
    reasoning: r && { mandatory: !!r.mandatory, efforts: Array.isArray(r.supported_efforts) ? r.supported_efforts : null },
    priceIn: price(m.pricing?.prompt),
    priceOut: price(m.pricing?.completion),
  };
}

function usable(m) {
  const p = Array.isArray(m?.supported_parameters) ? m.supported_parameters : [];
  const out = m?.architecture?.output_modalities;
  return typeof m?.id === 'string' && (!Array.isArray(out) || out.includes('text')) && m.context_length >= 32000
    && (p.includes('structured_outputs') || p.includes('response_format'));
}

/** Reasoning spends max_tokens, so it is off where that is allowed and given room where it isn't. */
export function reasoningFor(model) {
  const r = model.reasoning;
  if (!r) return { times: 1 };
  if (!r.mandatory) return { times: 1, reasoning: { effort: 'none' } };
  const lowest = r.efforts ? EFFORTS.find((e) => r.efforts.includes(e)) : 'low';
  return { times: 3, ...(lowest && { reasoning: { effort: lowest } }) };
}

export function createClient({ getKey, fetch = (...a) => globalThis.fetch(...a), sleep = realSleep }) {
  async function call(path, { body, signal } = {}) {
    const key = getKey();
    if (!key) throw new GameError('nokey');
    if (!/^[\x21-\x7e]+$/.test(key)) throw new GameError('badkey');
    for (let attempt = 0; ; attempt += 1) {
      let res;
      let json = null;
      try {
        res = await fetch(BASE + path, {
          method: body ? 'POST' : 'GET',
          headers: { Authorization: `Bearer ${key}`, ...(body && { 'Content-Type': 'application/json' }) },
          ...(body && { body: JSON.stringify(body) }),
          signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
        });
        const text = await res.text();
        try { json = JSON.parse(text); } catch { json = null; }
      } catch (e) {
        if (e instanceof GameError) throw e; // the scripted demo, saying what it can't do
        throw new GameError(signal?.aborted ? 'stopped' : 'offline');
      }
      const error = json?.error || json?.choices?.[0]?.error || null;
      const status = error ? Number(error.code) || (res.ok ? 500 : res.status) : res.status;
      if (res.ok && !error) return json;
      const asked = Number(res.headers?.get?.('Retry-After')) * 1000;
      const wait = asked > 0 ? asked : WAITS[attempt];
      if (!RETRY.has(status) || attempt >= WAITS.length || wait > 30000) throw new GameError(kindFor(status, error));
      await sleep(wait, signal);
    }
  }

  return {
    async checkKey() {
      const d = (await call('/key'))?.data;
      if (!d) throw new GameError('unusable');
      return { left: typeof d.limit_remaining === 'number' ? d.limit_remaining : null };
    },
    async models() {
      const d = (await call('/models'))?.data;
      if (!Array.isArray(d)) throw new GameError('unusable');
      return d.filter(usable).map(pickModel);
    },
    /** One question, one answer. Returns the reply's text, which may be anything, including ''. */
    async chat({ model, role, system, user, schema, maxTokens, signal }) {
      const { times, reasoning } = reasoningFor(model);
      let tokens = maxTokens * times;
      for (let long = 0; ; long += 1) {
        const json = await call('/chat/completions', {
          signal,
          body: {
            model: model.id,
            stream: false,
            max_tokens: tokens,
            messages: [
              { role: 'system', content: model.structured ? system : `${system}\n\nAnswer with JSON that fits this JSON Schema:\n${JSON.stringify(schema)}` },
              { role: 'user', content: user },
            ],
            response_format: model.structured
              ? { type: 'json_schema', json_schema: { name: role, strict: true, schema } }
              : { type: 'json_object' },
            provider: { require_parameters: true },
            ...(reasoning && { reasoning }),
          },
        });
        const choice = json?.choices?.[0];
        if (choice?.finish_reason === 'content_filter' || choice?.message?.refusal) throw new GameError('refused');
        if (choice?.finish_reason === 'length') {
          if (long) throw new GameError('unusable');
          tokens *= 2;
          continue;
        }
        const c = choice?.message?.content;
        if (Array.isArray(c)) return c.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('');
        return typeof c === 'string' ? c : '';
      }
    },
  };
}
