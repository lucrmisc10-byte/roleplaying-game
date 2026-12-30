import { createApp } from './ui/app.js';

let storage;
try { storage = window.localStorage; } catch { storage = null; }

createApp({
  root: document.getElementById('app'),
  storage,
  demo: new URLSearchParams(location.search).has('demo'),
}).start();

// Keep the text box above the phone's keyboard. Without a keyboard, the stylesheet decides the height.
const vv = window.visualViewport;
if (vv) {
  const page = document.documentElement.style;
  const fit = () => {
    if (vv.scale > 1.01) return; // the player has pinched to zoom; leave the page alone
    const covered = window.innerHeight - vv.height > 1 || vv.offsetTop > 0;
    for (const [name, value] of [['--view-height', vv.height], ['--view-top', vv.offsetTop]]) {
      if (covered) page.setProperty(name, `${value}px`);
      else page.removeProperty(name);
    }
  };
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
  window.addEventListener('resize', fit);
}
