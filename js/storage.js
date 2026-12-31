// Everything kept on this phone. The demo and the real game use separate names, so they never mix.
import { GameError } from './errors.js';
import { upgrade } from './state.js';

export function createStore(storage, prefix = 'rpg.') {
  const at = (name) => prefix + name;
  const read = (name) => { try { return storage.getItem(at(name)); } catch { return null; } };
  const json = (name) => { try { return JSON.parse(read(name)); } catch { return null; } };
  const tryWrite = (name, value) => {
    try {
      if (value === null || value === '') storage.removeItem(at(name));
      else storage.setItem(at(name), value);
      return true;
    } catch { return false; }
  };

  return {
    /** Save a whole story, or throw. The browser replaces the old copy in one step or not at all. */
    saveStory(story) {
      let raw;
      try { raw = storage.getItem(at(`story.${story.id}`)); } catch { throw new GameError('storage'); }
      if (raw === null && story.rev > 0) throw new GameError('gone'); // deleted elsewhere: never write it back
      const old = json(`story.${story.id}`);
      if (old && old.rev > story.rev) throw new GameError('stale'); // another tab has played on
      const next = { ...story, rev: story.rev + 1, updated: Date.now() };
      let text;
      try {
        text = JSON.stringify(next);
        storage.setItem(at(`story.${story.id}`), text);
      } catch { throw new GameError('storage'); }
      if (read(`story.${story.id}`) !== text) throw new GameError('storage');
      return next;
    },
    loadStory(id) {
      try { return upgrade(json(`story.${id}`)); } catch { return null; } // null leaves the save as it is, listed as unreadable
    },
    stories() {
      const out = [];
      try {
        for (let i = 0; i < storage.length; i += 1) {
          const k = storage.key(i);
          if (!k.startsWith(at('story.'))) continue;
          const id = k.slice(at('story.').length);
          const s = this.loadStory(id);
          out.push(s ? { id, title: s.title, name: s.setup.name, updated: s.updated, dead: s.dead, turns: s.log.length } : { id, broken: true, updated: 0 });
        }
      } catch { /* storage is blocked: there is nothing to list */ }
      return out.sort((a, b) => b.updated - a.updated);
    },
    deleteStory(id) {
      tryWrite(`story.${id}`, null);
      tryWrite(`draft.${id}`, null);
      if (this.current() === id) this.setCurrent(null);
    },
    current: () => read('current'),
    setCurrent: (id) => tryWrite('current', id),
    draft: (id) => read(`draft.${id}`) || '',
    saveDraft: (id, text) => read(`story.${id}`) !== null && tryWrite(`draft.${id}`, text),
    setup: () => json('setup'),
    saveSetup: (s) => tryWrite('setup', s && JSON.stringify(s)),
    size: () => Number(read('size')) || 18,
    saveSize: (n) => tryWrite('size', String(n)),
    look: () => (read('look') === 'day' ? 'day' : 'night'),
    saveLook: (l) => tryWrite('look', l),
    // Only used when the player ticks "Remember on this phone".
    key: () => read('key') || '',
    saveKey: (k) => tryWrite('key', k),
  };
}
