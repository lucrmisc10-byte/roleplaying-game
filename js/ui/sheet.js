// The open roll: what could happen, then the die.
import { bandFor, chance } from '../dice.js';
import { button, h, hidden, trapFocus, uid } from './dom.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** `onRoll` saves the reveal and returns the number, or null if it couldn't be saved. */
export function rollSheet({ title, roll, cost, onRoll, onShrink, onDone, spinMs = 700 }) {
  const id = uid();
  const number = h('span', { class: 'number', 'aria-hidden': 'true' }, 'd20');
  const said = h('p', { class: 'sr', role: 'status' });
  const rows = roll.bands.map((b) => {
    const row = h('li', { class: `band ${b.harm}` },
      h('span', { class: 'range' }, b.from === b.to ? `${b.from}` : `${b.from}–${b.to}`),
      h('span', { class: 'label' }, b.label),
      h('span', { class: 'odds' }, `${chance(b)} in 20`));
    row.style.setProperty('--n', chance(b));
    return row;
  });
  let leave = null;
  const go = button('Roll', async () => {
    if (leave) { leave(); return; }
    if (go.disabled) return;
    go.disabled = true;
    shrink.disabled = true;
    const n = onRoll();
    if (n === null) return;
    if (!calm() && spinMs) {
      for (const end = Date.now() + spinMs; Date.now() < end;) {
        number.textContent = String(1 + Math.floor(Math.random() * 20)); // for show; the real number is already saved
        await pause(60);
      }
    }
    number.textContent = String(n);
    number.classList.add('landed');
    const hit = bandFor(roll.bands, n);
    const row = rows[roll.bands.indexOf(hit)];
    row.classList.add('hit');
    row.append(hidden(' This is what happens.'));
    row.scrollIntoView({ block: 'nearest' });
    said.textContent = `${n}: ${hit.label}`;
    go.textContent = 'Go on';
    go.disabled = false;
    let left = false;
    leave = () => { if (!left) { left = true; onDone(); } };
    setTimeout(leave, spinMs ? 2200 : 0);
  }, 'filled wide');
  const shrink = button('Look at the story', () => onShrink(), 'quiet');
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
    h('div', { class: 'sheet-body' },
      h('div', { class: 'sheet-top' }, h('h2', { id, tabindex: '-1' }, title), number),
      roll.why.length > 0 && h('ul', { class: 'why' }, roll.why.map((w) => h('li', {}, w))),
      cost && h('p', { class: 'cost' }, `Trying again: ${cost}`),
      h('ol', { class: 'bands' }, rows)),
    h('div', { class: 'sheet-foot' }, shrink, go), said);
  trapFocus(box, () => { if (!shrink.disabled) onShrink(); });
  return box;
}
