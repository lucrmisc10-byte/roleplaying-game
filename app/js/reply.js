// Turning a model's reply into a checked object. Model text is assumed to be malformed until proven otherwise.

export function parseReply(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'the answer was empty' };
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from < 0 || to < from) return { ok: false, error: 'the answer was not a JSON object', prose: true };
  try {
    return { ok: true, value: JSON.parse(text.slice(from, to + 1)) };
  } catch {
    return { ok: false, error: 'the answer was not valid JSON, or was cut off' };
  }
}

export const looksRefused = (text) => typeof text === 'string'
  && /\b(?:I (?:can(?:['’]t|not)|won['’]t|am unable|will not)|I['’]m (?:sorry|unable|not able)|unable to (?:help|assist|continue)|against my)/i.test(text);

const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

/** Check a value against one of our schemas. Unknown fields are dropped; a missing nullable field becomes null. */
export function conform(value, schema) {
  const errors = [];
  const walk = (v, s, path) => {
    const types = [].concat(s.type);
    if (v === undefined && types.includes('null')) return null;
    const kind = kindOf(v);
    if (!types.includes(kind)) { errors.push(`${path} should be ${types.join(' or ')}`); return null; }
    if (/\.cause$/.test(path) && s.enum && !s.enum.includes(v)) return 'none'; // a note for the gamemaster only, and not worth a second call
    if (s.enum && !s.enum.includes(v)) { errors.push(`${path} should be one of ${s.enum.join(', ')}`); return null; }
    if (kind === 'array') return v.map((x, i) => walk(x, s.items, `${path}[${i}]`));
    if (kind === 'object') {
      const out = {};
      const some = Object.keys(v).length > 0;
      for (const k of Object.keys(s.properties)) {
        const missing = some && s.properties[k].type === 'array' ? [] : undefined; // models like to leave out empty lists
        out[k] = walk(Object.hasOwn(v, k) ? v[k] : missing, s.properties[k], path === 'answer' ? k : `${path}.${k}`);
      }
      return out;
    }
    return v;
  };
  const out = walk(value, schema, 'answer');
  return { errors, value: errors.length ? null : out };
}
