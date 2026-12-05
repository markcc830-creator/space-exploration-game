// Keyboard and mouse input: thrust keys, scan, survey, pause, confirm, and
// clicking a site to plot it as the navigation target.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_SURVEY = 8;

const THRUST_KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let navTarget = null; // {x, y} in world coordinates, set by clicking the map
  let clicked = null; // last click, consumed once by the game loop

  function onKeyDown(event) {
    if (THRUST_KEYS[event.code]) {
      held.add(THRUST_KEYS[event.code]);
      event.preventDefault();
    } else if (event.code === 'Space') {
      // Scan during play, and the key that starts (or restarts) the game.
      actions |= ACTION_SCAN | ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyE') {
      actions |= ACTION_SURVEY;
    } else if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    }
  }

  function onKeyUp(event) {
    if (THRUST_KEYS[event.code]) held.delete(THRUST_KEYS[event.code]);
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    clicked = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    /** Current thrust direction as {x, y} in -1..1, from the held keys. */
    direction() {
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** Whether any thrust key is held right now. */
    thrusting() {
      return held.size > 0;
    },
    /** One-shot actions since the last call (confirm, pause, scan, survey). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click in canvas pixels, once; null when there was none. */
    takeClick() {
      const c = clicked;
      clicked = null;
      return c;
    },
    setNavTarget(point) {
      navTarget = point;
    },
    navTarget() {
      return navTarget;
    },
    clearNavTarget() {
      navTarget = null;
    },
  };
}
