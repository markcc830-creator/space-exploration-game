// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the belt. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_REFUEL, EVENT_SCAN, EVENT_SURVEY } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_SURVEY, createInput } from './input.js';
import { cameraFor, createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { playAlarm, playRefuel, playScan, playSurvey, toggleMute, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // One-shot scan/survey presses are held here until a fixed step actually
  // runs: a fast frame can take the actions without stepping, and dropping
  // the press would make Space/E feel dead.
  let pendingWorldActions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    input.clearNavTarget();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey 120 units before the sol timer ends.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Mission over. Score ${world.state.score}. Best ${best}.`);
  }

  // Actions are taken once per frame: handleActions reads them for screen
  // changes right away, while scan/survey wait in pendingWorldActions until
  // a fixed step runs (taking them twice would eat the second read).
  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_SCAN) playScan();
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    unlockAudio();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Click plots a course: convert the canvas point to world coordinates.
    const camera = cameraFor(world.state, screen);
    const worldX = click.x + camera.x;
    const worldY = click.y + camera.y;
    // Snap to the nearest site when the click lands close to one.
    let target = { x: worldX, y: worldY };
    let nearestDist = 90;
    for (const site of world.state.sites) {
      const d = Math.hypot(site.x - worldX, site.y - worldY);
      if (d < nearestDist) {
        nearestDist = d;
        target = { x: site.x, y: site.y };
      }
    }
    input.setNavTarget(target);
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { thrust: { x: 0, y: 0 }, scan: false, survey: false }, true);
      return;
    }
    const controls = {
      thrust: input.direction(),
      scan: Boolean(actions & ACTION_SCAN),
      survey: Boolean(actions & ACTION_SURVEY),
    };
    const events = world.step(STEP, controls);
    if (events & EVENT_SCAN) playScan();
    if (events & EVENT_SURVEY) playSurvey();
    if (events & EVENT_REFUEL) playRefuel();
    if (events & EVENT_HIT) {
      playAlarm();
      announce(world.state.ship.hull <= 0 ? 'Hull lost.' : `Hit. Hull ${Math.ceil(world.state.ship.hull)}.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    handleClick();
    pendingWorldActions |= actions & (ACTION_SCAN | ACTION_SURVEY);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let stepped = false;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(stepped ? 0 : pendingWorldActions);
        stepped = true;
        accumulator -= STEP;
      }
      if (stepped) pendingWorldActions = 0;
    } else {
      accumulator = 0;
      pendingWorldActions = 0;
    }
    renderer.draw(world.state, screen, best, input.navTarget());
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Pale Reach. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
