// The world: the belt, the ship, and the rules. One fixed step (1/60 s) moves
// everything; the renderer only paints what is here. All randomness comes from
// the seeded source, so the same seed builds the same belt every time.
import { ASTEROID_CLUSTERS, MISSION, RESOURCES, SHIP, SITE_ROSTER, WORLD } from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_SURVEY = 2;
export const EVENT_DISCOVER = 4;
export const EVENT_HIT = 8;
export const EVENT_OVER = 16;
export const EVENT_REFUEL = 32;

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createWorld(random, seed) {
  let state = null;

  function buildSites() {
    return SITE_ROSTER.map((site) => ({
      ...site,
      x: site.x * WORLD.width + range(random, -40, 40),
      y: site.y * WORLD.height + range(random, -40, 40),
      charted: site.kind === 'depot', // depots are on every chart from the start
      surveyed: false,
      spin: range(random, 0.02, 0.08) * (random() < 0.5 ? -1 : 1),
      angle: range(random, 0, Math.PI * 2),
    }));
  }

  function buildAsteroids() {
    const rocks = [];
    for (const cluster of ASTEROID_CLUSTERS) {
      for (let i = 0; i < cluster.count; i += 1) {
        rocks.push({
          x: cluster.x * WORLD.width + range(random, -160, 160),
          y: cluster.y * WORLD.height + range(random, -120, 120),
          radius: range(random, 9, 18),
          vx: range(random, -6, 6),
          vy: range(random, -6, 6),
          angle: range(random, 0, Math.PI * 2),
          spin: range(random, -0.3, 0.3),
        });
      }
    }
    return rocks;
  }

  function buildStars() {
    const stars = [];
    for (let i = 0; i < 420; i += 1) {
      stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        size: range(random, 0.6, 2.2),
        twinkle: range(random, 0, Math.PI * 2),
        depth: range(random, 0.25, 0.6),
      });
    }
    return stars;
  }

  function buildNebulae() {
    const colours = ['#1b2f5e', '#3d1b4e', '#123f3a', '#4e2b1b'];
    const blobs = [];
    for (let i = 0; i < 9; i += 1) {
      blobs.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        radius: range(random, 260, 520),
        color: colours[i % colours.length],
      });
    }
    return blobs;
  }

  function reset() {
    state = {
      seed,
      timeLeft: MISSION.timeSeconds,
      elapsed: 0,
      ship: {
        x: 0.12 * WORLD.width,
        y: 0.5 * WORLD.height,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        fuel: SHIP.fuelMax,
        hull: SHIP.hullMax,
        invulnerableUntil: 0,
        thrusting: false,
      },
      sites: buildSites(),
      asteroids: buildAsteroids(),
      stars: buildStars(),
      nebulae: buildNebulae(),
      resources: { helium: 0, titanium: 0, xenocrystal: 0, ice: 0, platinum: 0, aetherium: 0 },
      cargo: 0,
      discoveries: 0,
      surveyedCount: 0,
      score: 0,
      scanCooldown: 0,
      pulses: [],
      particles: [],
      log: [],
      surveyChannel: null,
      over: false,
      overReason: null,
    };
    addLog('Pale Reach survey begins. Chart the belt, mind your fuel.');
    addLog('Depots refuel you. Press E near a site to survey it.');
  }

  function addLog(text) {
    state.log.push({ t: state.elapsed, text });
    if (state.log.length > 48) state.log.shift();
  }

  function siteAtDistance(site) {
    const dx = state.ship.x - site.x;
    const dy = state.ship.y - site.y;
    return Math.hypot(dx, dy) - site.radius;
  }

  function nearestUnsurveyedPlanet() {
    let best = null;
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (site.kind !== 'planet' || site.surveyed) continue;
      const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    }
    return best;
  }

  function nearestDepot() {
    let best = null;
    let bestDist = Infinity;
    for (const site of state.sites) {
      if (site.kind !== 'depot') continue;
      const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    }
    return best;
  }

  function fireScan() {
    state.scanCooldown = SHIP.scanCooldown;
    state.pulses.push({ x: state.ship.x, y: state.ship.y, radius: 0, max: SHIP.scanRadius, life: 1 });
    let found = 0;
    for (const site of state.sites) {
      if (site.charted) continue;
      const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
      if (d <= SHIP.scanRadius + site.radius) {
        site.charted = true;
        found += 1;
        const what = site.kind === 'planet'
          ? `${RESOURCES[site.resource].name} deposits`
          : site.kind === 'depot' ? 'a refuelling depot' : 'something strange';
        addLog(`Charted ${site.name} — ${what}.`);
      }
    }
    if (found === 0) addLog('Scan clear — nothing new in range.');
    return EVENT_SCAN;
  }

  function finishSurvey(site) {
    state.surveyChannel = null;
    if (site.kind === 'planet') {
      state.resources[site.resource] += site.yield;
      state.cargo += site.yield;
      state.discoveries += 1;
      state.surveyedCount += 1;
      site.surveyed = true;
      addLog(`Surveyed ${site.name}: +${site.yield} ${RESOURCES[site.resource].name}.`);
      return EVENT_SURVEY | EVENT_DISCOVER;
    }
    if (site.kind === 'depot') {
      state.ship.fuel = SHIP.fuelMax;
      addLog(`Docked at ${site.name} — tanks full.`);
      return EVENT_SURVEY | EVENT_REFUEL;
    }
    if (site.resource === 'fuel') {
      state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + site.yield);
      site.surveyed = true;
      state.discoveries += 1;
      addLog(`Salvaged fuel cells from ${site.name} (+${site.yield} fuel).`);
      return EVENT_SURVEY | EVENT_DISCOVER;
    }
    if (site.resource === 'reveal') {
      for (const other of state.sites) other.charted = true;
      site.surveyed = true;
      state.discoveries += 1;
      addLog('The Monolith hums — the whole belt is charted.');
      return EVENT_SURVEY | EVENT_DISCOVER;
    }
    // Mixed comet: a little of everything.
    const keys = ['helium', 'titanium', 'ice'];
    for (const key of keys) state.resources[key] += 5;
    state.cargo += 15;
    site.surveyed = true;
    state.discoveries += 1;
    addLog(`Comet Ilya yields a mixed catch: +15 units.`);
    return EVENT_SURVEY | EVENT_DISCOVER;
  }

  function spawnThrustParticles() {
    const ship = state.ship;
    const backX = ship.x - Math.cos(ship.angle) * 16;
    const backY = ship.y - Math.sin(ship.angle) * 16;
    for (let i = 0; i < 2; i += 1) {
      state.particles.push({
        x: backX + range(random, -3, 3),
        y: backY + range(random, -3, 3),
        vx: -Math.cos(ship.angle) * 120 + range(random, -20, 20),
        vy: -Math.sin(ship.angle) * 120 + range(random, -20, 20),
        life: 0.4,
        maxLife: 0.4,
        color: '#ffb347',
        size: range(random, 2, 4),
      });
    }
  }

  function step(dt, controls, attract = false) {
    if (state.over) return 0;
    if (attract) {
      // Title screen drift: asteroids tumble, pulses fade, nothing else moves.
      for (const rock of state.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.angle += rock.spin * dt;
        if (rock.x < 0 || rock.x > WORLD.width) rock.vx *= -1;
        if (rock.y < 0 || rock.y > WORLD.height) rock.vy *= -1;
      }
      for (const pulse of state.pulses) {
        pulse.radius += (SHIP.scanRadius / 0.9) * dt;
        pulse.life -= dt / 0.9;
      }
      state.pulses = state.pulses.filter((p) => p.life > 0);
      state.elapsed += dt;
      return 0;
    }
    const ship = state.ship;
    let events = 0;
    state.elapsed += dt;
    state.timeLeft -= dt;
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);

    // Thrust: accelerate along the input direction, burn fuel, light the flame.
    const thrust = controls.thrust;
    ship.thrusting = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
    if (ship.thrusting) {
      const targetAngle = Math.atan2(thrust.y, thrust.x);
      let diff = targetAngle - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      ship.vx += thrust.x * SHIP.accel * dt;
      ship.vy += thrust.y * SHIP.accel * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
      spawnThrustParticles();
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }

    // Asteroids drift and spin; a hit costs hull and knocks the ship away.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 0 || rock.x > WORLD.width) rock.vx *= -1;
      if (rock.y < 0 || rock.y > WORLD.height) rock.vy *= -1;
      const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
      if (d < ship.radius + rock.radius && state.elapsed > ship.invulnerableUntil) {
        ship.hull = Math.max(0, ship.hull - 12);
        ship.invulnerableUntil = state.elapsed + 1;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 180;
        ship.vy += Math.sin(push) * 180;
        for (let i = 0; i < 10; i += 1) {
          state.particles.push({
            x: rock.x, y: rock.y,
            vx: range(random, -90, 90), vy: range(random, -90, 90),
            life: 0.6, maxLife: 0.6, color: '#c9a27a', size: range(random, 2, 4),
          });
        }
        addLog('Hull hit — asteroid strike (-12).');
        events |= EVENT_HIT;
      }
    }

    // Scan pulse.
    if (controls.scan && state.scanCooldown <= 0) events |= fireScan();
    for (const pulse of state.pulses) {
      pulse.radius += (SHIP.scanRadius / 0.9) * dt;
      pulse.life -= dt / 0.9;
    }
    state.pulses = state.pulses.filter((p) => p.life > 0);

    // Survey channel: E starts it near a site; it finishes on its own unless
    // the ship drifts out of range.
    if (controls.survey && !state.surveyChannel) {
      for (const site of state.sites) {
        if (site.surveyed) continue; // planets and anomalies survey once; depots never mark surveyed
        if (siteAtDistance(site) <= SHIP.surveyRange) {
          state.surveyChannel = { site, t: 0 };
          break;
        }
      }
    }
    if (state.surveyChannel) {
      const channel = state.surveyChannel;
      if (siteAtDistance(channel.site) > SHIP.surveyRange + 30) {
        state.surveyChannel = null;
      } else {
        channel.t += dt;
        if (channel.t >= SHIP.surveySeconds) events |= finishSurvey(channel.site);
      }
    }

    // Particles fade.
    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);

    // Score and the end of the mission.
    state.score = state.cargo * MISSION.scorePerUnit + state.discoveries * MISSION.discoveryBonus;
    if (state.cargo >= MISSION.quota) {
      state.score += Math.ceil(state.timeLeft) * MISSION.timeBonusPerSecond;
      state.over = true;
      state.overReason = 'quota';
      addLog(`Quota met — ${state.cargo} units. Survey complete.`);
      events |= EVENT_OVER;
    } else if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.overReason = 'time';
      addLog('Sol timer expired — mission over.');
      events |= EVENT_OVER;
    } else if (ship.hull <= 0) {
      state.over = true;
      state.overReason = 'hull';
      addLog('Hull lost — the Astraea is adrift.');
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();

  return {
    get state() {
      return state;
    },
    step,
    reset,
    addLog,
    formatClock,
    nearestUnsurveyedPlanet,
    nearestDepot,
    siteAtDistance,
  };
}
