// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (fly at the nearest unsurveyed world, scan when the pulse
// is ready, survey in range, refuel when the tanks run low), so the frame is
// what a short game really looks like and the same seed always gives the same
// frame. The end scene's pilot never refuels and never scans, so it runs dry
// the way a hurried player does.
import { SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/** Controls that fly the ship at `target`, braking as it closes in. */
function steerControls(state, target, survey) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  let thrust = { x: 0, y: 0 };
  if (dist > 30) {
    // Brake when closing fast on the target.
    const closing = (ship.vx * dx + ship.vy * dy) / Math.max(1, dist);
    if (dist < 220 && closing > 70) {
      thrust = { x: -ship.vx / Math.max(1, speed), y: -ship.vy / Math.max(1, speed) };
    } else {
      thrust = { x: dx / dist, y: dy / dist };
    }
  }
  return {
    thrust,
    scan: state.scanCooldown <= 0,
    survey,
  };
}

function autopilot(state, skilled) {
  const ship = state.ship;
  // Low fuel: head for the nearest depot (a skilled pilot does; the end
  // scene's pilot never does, and pays for it).
  if (skilled && ship.fuel < 28) {
    let nearest = null;
    let nearestDist = Infinity;
    for (const site of state.sites) {
      if (site.kind !== 'depot') continue;
      const d = Math.hypot(site.x - ship.x, site.y - ship.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = site;
      }
    }
    if (nearest) {
      const inRange = Math.hypot(nearest.x - ship.x, nearest.y - ship.y) - nearest.radius <= SHIP.surveyRange;
      return steerControls(state, nearest, inRange);
    }
  }
  // Otherwise fly at the nearest unsurveyed planet.
  let target = null;
  let targetDist = Infinity;
  for (const site of state.sites) {
    if (site.kind !== 'planet' || site.surveyed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < targetDist) {
      targetDist = d;
      target = site;
    }
  }
  if (!target) return { thrust: { x: 0, y: 0 }, scan: false, survey: false };
  const inRange = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius <= SHIP.surveyRange;
  const controls = steerControls(state, target, inRange);
  // Scan whenever the pulse is ready and something nearby is uncharted.
  controls.scan = skilled && state.scanCooldown <= 0 && state.sites.some((s) => !s.charted);
  return controls;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { thrust: { x: 0, y: 0 }, scan: false, survey: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skilled = name !== 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    const controls = autopilot(world.state, skilled);
    if (world.step(STEP, controls) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
