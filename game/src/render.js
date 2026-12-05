// The renderer: one canvas, painted from the world state. It draws the belt,
// the ship, the HUD (fuel, hull, time, cargo, log, minimap) and the screens.
// Nothing here loads over the network; every pixel is drawn from code.
import { MISSION, RESOURCES, SHIP, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_FONT = '13px "SF Mono", "Cascadia Mono", Consolas, monospace';
const HUD_FONT_BOLD = 'bold 13px "SF Mono", "Cascadia Mono", Consolas, monospace';
const TITLE_FONT = 'bold 72px Georgia, "Times New Roman", serif';
const PANEL = 'rgba(6, 16, 32, 0.82)';
const PANEL_EDGE = '#2a4a6b';
const TEXT = '#cfe8ff';
const DIM = '#7fa3c4';

function hashNoise(seed, i) {
  const v = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function bar(ctx, x, y, w, h, fraction, fill, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  if (label) {
    ctx.fillStyle = TEXT;
    ctx.font = HUD_FONT_BOLD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w + 8, y + h / 2 + 0.5);
  }
}

export function cameraFor(state, screen) {
  if (screen === SCREEN_TITLE) {
    // Slow pan across the belt behind the title.
    const t = state.elapsed * 0.02;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, WORLD.width * 0.5 + Math.sin(t) * 500 - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, WORLD.height * 0.45 + Math.cos(t * 0.7) * 260 - VIEW.height / 2)),
    };
  }
  const ship = state.ship;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2)),
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawStarfield(state, camera) {
    ctx.fillStyle = '#04081a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const nebula of state.nebulae) {
      const sx = nebula.x - camera.x;
      const sy = nebula.y - camera.y;
      if (sx < -nebula.radius || sx > VIEW.width + nebula.radius || sy < -nebula.radius || sy > VIEW.height + nebula.radius) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
      g.addColorStop(0, nebula.color + '55');
      g.addColorStop(1, nebula.color + '00');
      ctx.fillStyle = g;
      ctx.fillRect(sx - nebula.radius, sy - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of state.stars) {
      const sx = star.x - camera.x * star.depth;
      const sy = star.y - camera.y * star.depth;
      const wrapX = ((sx % VIEW.width) + VIEW.width) % VIEW.width;
      const wrapY = ((sy % VIEW.height) + VIEW.height) % VIEW.height;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 1.7 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#dfeaff';
      ctx.fillRect(wrapX, wrapY, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSite(state, site, camera) {
    const sx = site.x - camera.x;
    const sy = site.y - camera.y;
    if (sx < -120 || sx > VIEW.width + 120 || sy < -120 || sy > VIEW.height + 120) return;
    site.angle += 0; // spin is visual only; the angle is advanced by the world step
    if (!site.charted) {
      // Uncharted: a grey ghost and a question mark, nothing more.
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(160,180,205,0.5)';
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(160,180,205,0.75)';
      ctx.font = 'bold 22px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', sx, sy);
      return;
    }
    const g = ctx.createRadialGradient(sx - site.radius * 0.35, sy - site.radius * 0.35, site.radius * 0.1, sx, sy, site.radius);
    g.addColorStop(0, site.color);
    g.addColorStop(1, '#0a0f22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface speckles, fixed per site so the planet reads the same every frame.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 6; i += 1) {
      const a = hashNoise(site.x, i) * Math.PI * 2;
      const r = hashNoise(site.y, i) * site.radius * 0.6;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 3 + hashNoise(i, site.x) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.kind === 'planet' && (site.name === 'Tessell' || site.name === 'Halcyon')) {
      ctx.strokeStyle = site.color + 'aa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx, sy, site.radius * 1.5, site.radius * 0.42, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    if (site.kind === 'depot') {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.font = HUD_FONT_BOLD;
      ctx.textAlign = 'center';
      ctx.fillText('DOCK', sx, sy - site.radius - 22);
      ctx.lineWidth = 1;
    }
    if (site.kind === 'anomaly') {
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Label: name, and what it holds once charted (kept inside the viewport).
    const labelX = Math.max(70, Math.min(VIEW.width - 70, sx));
    ctx.font = HUD_FONT_BOLD;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = site.surveyed ? '#8dff9a' : TEXT;
    ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, labelX, sy + site.radius + 16);
    if (site.kind === 'planet' && !site.surveyed) {
      ctx.fillStyle = DIM;
      ctx.font = HUD_FONT;
      ctx.fillText(RESOURCES[site.resource].name, labelX, sy + site.radius + 33);
    }
  }

  function drawShip(state, camera) {
    const ship = state.ship;
    if (state.elapsed < ship.invulnerableUntil && Math.floor(state.elapsed * 10) % 2 === 0) return; // hit blink
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flicker = 14 + Math.sin(state.elapsed * 40) * 5;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flicker);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8f4ff';
    ctx.strokeStyle = '#5ec8e8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5ec8e8';
    ctx.beginPath();
    ctx.arc(0, -2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Survey channel ring.
    if (state.surveyChannel) {
      const channel = state.surveyChannel;
      const progress = channel.t / 1.2;
      ctx.strokeStyle = '#8dff9a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = '#8dff9a';
      ctx.font = HUD_FONT_BOLD;
      ctx.textAlign = 'center';
      ctx.fillText('SURVEYING', sx, sy - 34);
    }
  }

  function drawHud(state) {
    const ship = state.ship;
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, VIEW.width, 46);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.beginPath();
    ctx.moveTo(0, 46.5);
    ctx.lineTo(VIEW.width, 46.5);
    ctx.stroke();
    ctx.fillStyle = TEXT;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('PALE REACH', 14, 24);
    ctx.font = HUD_FONT_BOLD;
    ctx.fillText('FUEL', 150, 24);
    bar(ctx, 192, 15, 96, 14, ship.fuel / 100, ship.fuel < 20 ? '#ff5a5a' : '#54d17a');
    ctx.fillText(String(Math.ceil(ship.fuel)), 294, 24);
    ctx.fillText('HULL', 340, 24);
    bar(ctx, 382, 15, 96, 14, ship.hull / 100, ship.hull < 30 ? '#ff5a5a' : '#e8c25a');
    ctx.fillText(String(Math.ceil(ship.hull)), 484, 24);
    const mins = String(Math.floor(state.timeLeft / 60)).padStart(2, '0');
    const secs = String(Math.floor(state.timeLeft % 60)).padStart(2, '0');
    ctx.fillStyle = state.timeLeft < 60 ? '#ff8a8a' : TEXT;
    ctx.fillText(`SOL ${mins}:${secs}`, 540, 24);
    ctx.fillStyle = TEXT;
    ctx.fillText('CARGO', 640, 24);
    bar(ctx, 692, 15, 88, 14, state.cargo / 120, '#5ec8e8');
    ctx.fillText(`${state.cargo}/120`, 786, 24);
    ctx.fillText(`SCORE ${state.score}`, 850, 24);
    ctx.fillStyle = DIM;
    ctx.font = HUD_FONT;
    ctx.fillText('E survey · Space scan · P pause', 985, 24);
    if (ship.fuel < 20) {
      ctx.fillStyle = '#ff5a5a';
      ctx.font = HUD_FONT_BOLD;
      ctx.textAlign = 'center';
      ctx.fillText('LOW FUEL — FIND A DEPOT', VIEW.width / 2, 66);
    }
  }

  function drawLogPanel(state) {
    const x = VIEW.width - 292;
    const y = 58;
    const w = 280;
    const h = 240;
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.fillStyle = TEXT;
    ctx.font = HUD_FONT_BOLD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SURVEY LOG', x + 12, y + 10);
    ctx.font = '12px "SF Mono", Consolas, monospace';
    const entries = state.log.slice(-8);
    entries.forEach((entry, i) => {
      const t = `T+${String(Math.floor(entry.t / 60)).padStart(2, '0')}:${String(Math.floor(entry.t % 60)).padStart(2, '0')}`;
      ctx.fillStyle = i === entries.length - 1 ? '#bfe9ff' : DIM;
      ctx.fillText(`${t}  ${entry.text}`, x + 12, y + 34 + i * 20, w - 24);
    });
    // Cargo breakdown.
    const cy = y + h + 12;
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, cy, w, 132);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.strokeRect(x + 0.5, cy + 0.5, w, 132);
    ctx.fillStyle = TEXT;
    ctx.font = HUD_FONT_BOLD;
    ctx.fillText('CARGO', x + 12, cy + 10);
    ctx.font = '12px "SF Mono", Consolas, monospace';
    let row = 0;
    for (const [key, resource] of Object.entries(RESOURCES)) {
      const amount = state.resources[key];
      if (amount === 0) continue;
      ctx.fillStyle = resource.color;
      ctx.fillRect(x + 12, cy + 32 + row * 18, 8, 8);
      ctx.fillStyle = TEXT;
      ctx.fillText(`${resource.name}  ${amount}`, x + 26, cy + 30 + row * 18);
      row += 1;
    }
    if (row === 0) {
      ctx.fillStyle = DIM;
      ctx.fillText('Empty — survey a planet.', x + 12, cy + 32);
    }
  }

  function drawMinimap(state) {
    const w = 200;
    const h = 150;
    const x = VIEW.width - w - 12;
    const y = VIEW.height - h - 12;
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PANEL_EDGE;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    for (const site of state.sites) {
      ctx.fillStyle = site.charted ? site.color : '#5a6b80';
      if (site.kind === 'depot') {
        ctx.fillRect(x + site.x * sx - 3, y + site.y * sy - 3, 6, 6);
      } else {
        ctx.beginPath();
        ctx.arc(x + site.x * sx, y + site.y * sy, site.surveyed ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + state.ship.x * sx, y + state.ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = DIM;
    ctx.font = '11px "SF Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('BELT MAP', x + 6, y + 12);
  }

  function drawNavLine(state, camera, nav) {
    if (!nav) return;
    const sx = nav.x - camera.x;
    const sy = nav.y - camera.y;
    const ship = state.ship;
    const shipX = ship.x - camera.x;
    const shipY = ship.y - camera.y;
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(94, 200, 232, 0.8)';
    ctx.beginPath();
    ctx.moveTo(shipX, shipY);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.round(Math.hypot(nav.x - ship.x, nav.y - ship.y));
    ctx.fillStyle = '#5ec8e8';
    ctx.font = HUD_FONT_BOLD;
    ctx.textAlign = 'center';
    ctx.fillText(`${dist} km`, (shipX + sx) / 2, (shipY + sy) / 2 - 10);
    ctx.strokeStyle = '#5ec8e8';
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(3, 7, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf6ff';
    ctx.font = TITLE_FONT;
    ctx.fillText('PALE REACH', VIEW.width / 2, 220);
    ctx.fillStyle = '#5ec8e8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('— Survey the Shattered Belt —', VIEW.width / 2, 262);
    ctx.fillStyle = TEXT;
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Eight worlds. One sol of fuel and time. Chart them, survey them, bring the log home.', VIEW.width / 2, 312);
    ctx.font = HUD_FONT;
    ctx.fillStyle = DIM;
    ctx.fillText('WASD / arrows — thrust    ·    SPACE — scan    ·    E — survey / dock    ·    Click a world — plot course', VIEW.width / 2, 360);
    ctx.fillText('Fuel burns on every thrust. Depots refuel you. Survey 120 units before the sol timer ends.', VIEW.width / 2, 386);
    if (best > 0) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = HUD_FONT_BOLD;
      ctx.fillText(`BEST SCORE ${best}`, VIEW.width / 2, 430);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('PRESS SPACE OR CLICK TO START', VIEW.width / 2, 500);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 7, 18, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#eaf6ff';
    ctx.font = TITLE_FONT;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, 380);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = TEXT;
    ctx.fillText('Press P to resume.', VIEW.width / 2, 430);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(3, 7, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const outcome = state.overReason === 'quota'
      ? 'SURVEY COMPLETE'
      : state.overReason === 'hull' ? 'HULL LOST' : 'SOL TIMER EXPIRED';
    ctx.textAlign = 'center';
    ctx.fillStyle = state.overReason === 'quota' ? '#8dff9a' : '#ff8a8a';
    ctx.font = TITLE_FONT;
    ctx.fillText(outcome, VIEW.width / 2, 200);
    ctx.fillStyle = TEXT;
    ctx.font = '18px Georgia, serif';
    const lines = [
      `Worlds surveyed: ${state.surveyedCount} of 8`,
      `Resources gathered: ${state.cargo} units`,
      `Discoveries logged: ${state.discoveries}`,
      `Time used: ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`,
      `Score: ${state.score}`,
      `Best: ${Math.max(best, state.score)}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 270 + i * 34));
    ctx.fillStyle = DIM;
    ctx.font = HUD_FONT;
    ctx.fillText('The log is filed. Press SPACE to fly again.', VIEW.width / 2, 540);
  }

  return {
    draw(state, screen, best, nav) {
      const camera = cameraFor(state, screen);
      drawStarfield(state, camera);
      for (const site of state.sites) drawSite(state, site, camera);
      // Asteroids.
      for (const rock of state.asteroids) {
        const sx = rock.x - camera.x;
        const sy = rock.y - camera.y;
        if (sx < -30 || sx > VIEW.width + 30 || sy < -30 || sy > VIEW.height + 30) continue;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rock.angle);
        ctx.fillStyle = '#8a7a66';
        ctx.strokeStyle = '#5e5145';
        ctx.beginPath();
        ctx.moveTo(-rock.radius, -rock.radius * 0.4);
        ctx.lineTo(-rock.radius * 0.3, -rock.radius);
        ctx.lineTo(rock.radius, -rock.radius * 0.5);
        ctx.lineTo(rock.radius * 0.8, rock.radius * 0.6);
        ctx.lineTo(-rock.radius * 0.4, rock.radius);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Scan pulses.
      for (const pulse of state.pulses) {
        const sx = pulse.x - camera.x;
        const sy = pulse.y - camera.y;
        ctx.strokeStyle = `rgba(94, 200, 232, ${Math.max(0, pulse.life)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, pulse.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      // Particles.
      for (const p of state.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - camera.x - p.size / 2, p.y - camera.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      drawShip(state, camera);
      drawNavLine(state, camera, nav);
      if (screen !== SCREEN_TITLE) {
        drawHud(state);
        drawLogPanel(state);
        drawMinimap(state);
      }
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}
