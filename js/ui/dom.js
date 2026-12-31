// Builds page elements. Text always goes in as text, never as HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'inert') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
export const button = (label, onclick, cls = 'plain', props = {}) => h('button', { type: 'button', class: cls, onclick, ...props }, label);
export const hidden = (text) => h('span', { class: 'sr' }, text);

let count = 0;
export const uid = () => `f${count += 1}`;

/** A labelled field with an optional hint. */
export function field(label, input, hint) {
  const id = uid();
  input.id = id;
  if (hint) input.setAttribute('aria-describedby', `${id}-hint`);
  return h('div', { class: 'field' }, h('label', { for: id }, label), hint && h('p', { class: 'hint', id: `${id}-hint` }, hint), input);
}

/** Keep Tab inside a dialog. */
export function trapFocus(box, onEscape) {
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onEscape?.(); return; }
    if (e.key !== 'Tab') return;
    const all = [...box.querySelectorAll('button, summary, a[href], input, textarea, [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!all.length) return;
    const first = all[0];
    const last = all.at(-1);
    if (e.shiftKey && (document.activeElement === first || !all.includes(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}
