// The phone's Back button. While something is open over the story, Back closes that instead of leaving the game.
// One spare history entry is kept for this. If nothing is open when it is used up, Back leaves as usual.
export function createBack() {
  const open = new Map(); // name -> what Back does; the newest is on top
  let spare = !!history.state?.rpg;
  const arm = () => {
    if (!open.size || spare) return;
    history.pushState({ rpg: true }, '');
    spare = true;
  };
  const pressed = () => {
    spare = !!history.state?.rpg;
    const top = [...open.values()].at(-1);
    if (top) { top(); arm(); } else if (!spare) history.back();
  };
  addEventListener('popstate', pressed);
  return {
    set(name, act) {
      open.delete(name);
      if (act) open.set(name, act);
      arm();
    },
    clear() { open.clear(); },
    close() { open.clear(); removeEventListener('popstate', pressed); },
  };
}
