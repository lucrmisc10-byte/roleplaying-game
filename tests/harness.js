// A very small test runner, plus fakes for the model, the network and the phone's storage.
import { demoAnswer } from '../js/demo.js';

const groups = [];
export const group = (name, fn) => { groups.push({ name, tests: [] }); fn(); };
export const test = (name, fn) => groups.at(-1).tests.push({ name, fn });
export const knownMisses = [];

export function ok(v, message = 'expected something true') { if (!v) throw new Error(message); }
export function eq(a, b, message = '') {
  const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
  if (x !== y) throw new Error(`${message} got ${x?.slice(0, 400)}, expected ${y?.slice(0, 400)}`);
}
export async function fails(fn, kind) {
  try { await fn(); } catch (e) { eq(e.kind, kind, 'error kind'); return e; }
  throw new Error(`expected it to fail with ${kind}`);
}
export async function until(fn, what = 'condition', ms = 4000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = fn(); if (v) return v; await new Promise((r) => { setTimeout(r, 5); }); }
  throw new Error(`timed out waiting for ${what}`);
}

export function fakeStorage(from = {}) {
  const m = new Map(Object.entries(from));
  return {
    full: false,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (this.full) throw new DOMException('full', 'QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

export const reply = (content, finish = 'stop') => new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content } }] }));
export const http = (status, body = {}, headers = {}) => new Response(JSON.stringify(body), { status, headers });

/**
 * A fake OpenRouter. `script[role]` is a list of answers, used in order; when it runs out, the demo answers.
 * An answer is an object (sent as JSON), a string (sent as it is), a Response, or a function of the request data.
 */
export function fakeNet(script = {}) {
  const log = [];
  const fetch = async (url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : null;
    const role = body?.response_format?.json_schema?.name || body?.response_format?.type || url;
    const user = body?.messages.at(-1).content || '';
    const data = body && JSON.parse(/^DATA\n(.*)$/m.exec(user)[1]);
    log.push({ url, role, headers: { ...options.headers }, body: options.body || '', user, data, raw: body });
    let a = script[role]?.length ? script[role].shift() : undefined;
    if (typeof a === 'function') a = await a(data, options);
    if (a instanceof Error) throw a;
    if (a instanceof Response) return a;
    if (a === undefined) a = demoAnswer(role, data);
    return reply(typeof a === 'string' || a === null ? a : JSON.stringify(a));
  };
  return { fetch, log, script, count: (role) => log.filter((x) => x.role === role).length };
}

export const spoken = []; // everything sent to the console during the tests
for (const k of ['log', 'info', 'warn', 'error', 'debug']) {
  const old = console[k].bind(console);
  console[k] = (...a) => { spoken.push(a.map(String).join(' ')); old(...a); };
}

export async function run() {
  const only = new URLSearchParams(location.search).get('only');
  const out = { passed: 0, failed: 0, failures: [], knownMisses };
  const box = document.getElementById('results');
  for (const g of groups) {
    const list = document.createElement('ul');
    const head = document.createElement('h2');
    head.textContent = g.name;
    box.append(head, list);
    for (const t of g.tests) {
      if (only && !`${g.name} ${t.name}`.includes(only)) continue;
      const li = document.createElement('li');
      try { await t.fn(); out.passed += 1; li.textContent = `Pass: ${t.name}`; } catch (e) {
        out.failed += 1;
        out.failures.push(`${g.name} / ${t.name}: ${e.message}`);
        li.className = 'fail';
        li.textContent = `FAIL: ${t.name}\n${e.message}`;
      }
      list.append(li);
    }
  }
  const h = document.getElementById('summary');
  h.textContent = `${out.failed ? 'FAILED' : 'All passed'}: ${out.passed} passed, ${out.failed} failed, ${knownMisses.length} known misses`;
  h.className = out.failed ? 'bad' : 'good';
  if (knownMisses.length) {
    const p = document.createElement('p');
    p.textContent = `Known misses (sentences the patterns alone would miss, so the Checker has to catch them): ${knownMisses.join(' | ')}`;
    document.getElementById('note').after(p);
  }
  window.__testResults = out;
}
