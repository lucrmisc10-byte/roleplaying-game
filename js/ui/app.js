// Starts the game and moves between setup and play.
import { DEMO_MODEL, demoFetch } from '../demo.js';
import { createEngine, HOLD_MS } from '../engine.js';
import { createClient } from '../openrouter.js';
import { newStory } from '../state.js';
import { createStore } from '../storage.js';
import { createBack } from './back.js';
import { createPlay } from './play.js';
import { createSetup } from './setup.js';

const nowhere = { length: 0, key: () => null, getItem: () => null, removeItem() {}, setItem() { throw new Error('no storage'); } };

export function createApp({ root, storage, demo = false, fetch, sleep, roll, holdMs = HOLD_MS, demoDelay, spinMs }) {
  const store = createStore(storage || nowhere, demo ? 'rpg.demo.' : 'rpg.');
  let key = demo ? 'demo' : store.key();
  const client = createClient({ getKey: () => key, fetch: demo && !fetch ? demoFetch(demoDelay) : fetch, sleep });
  let play = null;

  const app = {
    root, store, demo, client, spinMs, back: createBack(),
    get hasKey() { return !!key; },
    get remembersKey() { return !!store.key(); },
    /** Hold the key in memory, and on the phone only if the player asked for that. */
    setKey(value, remember) {
      key = value;
      return store.saveKey(remember ? value : null);
    },
    /** Try a key without keeping it. */
    tryKey: (value) => createClient({ getKey: () => value, fetch, sleep }).checkKey(),
    show(node) { root.replaceChildren(node); },
    size(n) {
      if (n) store.saveSize(n);
      const s = n || store.size();
      root.style.setProperty('--story-size', `${s / 16}rem`);
      return s;
    },
    /** Night, or day for those who want it. */
    look(l) {
      if (l) store.saveLook(l);
      const now = l || store.look();
      const page = document.documentElement;
      page.dataset.look = now;
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(page).getPropertyValue('--bg').trim() || '#1C1713');
      return now;
    },
    /** Close whatever is on screen now. */
    leave() {
      play?.close();
      play = null;
      app.back.clear();
    },
    /** An opening that never came: drop the empty story and go back to the setup, which is still filled in. */
    abandon(id) {
      app.leave();
      store.deleteStory(id);
      app.setup();
    },
    setup(message) {
      app.leave();
      store.setCurrent(null);
      createSetup(app, { message });
    },
    begin(setup, model, { helper = null, behind = null } = {}) {
      const id = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
      const story = store.saveStory(newStory({ id, setup, model: demo ? DEMO_MODEL : model, helper: demo ? null : helper, behind, now: Date.now() }));
      navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear saves by itself
      app.open(story);
    },
    open(story) {
      app.leave();
      store.setCurrent(story.id);
      const engine = createEngine({ story, store, client, roll, holdMs, onChange: () => play?.render() });
      play = createPlay(app, engine);
      play.render();
      if (story.turn) engine.run(); else engine.tend(); // a plan or a note that was under way when the story was left is asked for again
    },
    openId(id) {
      const s = store.loadStory(id);
      if (s) app.open(s);
      return !!s;
    },
    start() {
      app.size();
      app.look();
      const id = store.current();
      if (id && app.openId(id)) return;
      app.setup(id ? "The last story couldn't be opened. It has been left as it is, under Stories." : null);
    },
    close() { app.leave(); app.back.close(); root.replaceChildren(); },
    get play() { return play; },
  };
  return app;
}
