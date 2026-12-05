// Keyboard and mouse, read fresh every frame. WASD or arrows thrust, Space scans,
// E (held) surveys, P pauses, Enter or a click starts. A mouse click on the map
// sets a nav target; the ship steers itself there until the player takes over.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let scanQueued = false;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }
  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ') scanQueued = true;
    if (k === 'enter' || k === ' ') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'r') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    actions |= ACTION_CONFIRM;
  });

  function direction() {
    let tx = 0;
    let ty = 0;
    if (keys.has('a') || keys.has('arrowleft')) tx -= 1;
    if (keys.has('d') || keys.has('arrowright')) tx += 1;
    if (keys.has('w') || keys.has('arrowup')) ty -= 1;
    if (keys.has('s') || keys.has('arrowdown')) ty += 1;
    return { tx, ty };
  }

  return {
    direction,
    surveying() { return keys.has('e'); },
    takeScan() {
      const s = scanQueued;
      scanQueued = false;
      return s;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
