// Starlight Surveyor: everything the player sees. One canvas, one camera that
// follows the ship, and the whole interface drawn from the world: the starfield,
// the planets, the ship's trail, the fuel and hull bars, the resource figures
// and the discovery log. All words use the bitmap font, so the picture is the
// same on every machine. Nothing here touches the network or the DOM beyond
// the canvas it was handed.
import { HOME, PALETTE, STAR, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { drawText, drawTextCentred, textWidth } from './font.js';
import { missionCredits } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** The camera's top-left corner in world space for this frame. */
export function cameraFor(state) {
  return {
    x: clamp(state.ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(state.ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `T-${m}:${r < 10 ? '0' : ''}${r}`;
}

function rankTitle(credits) {
  if (credits >= 2000) return 'LEGEND OF THE REACH';
  if (credits >= 1200) return 'MASTER SURVEYOR';
  if (credits >= 500) return 'STAR CHARTIST';
  return 'ROOKIE DRIFTER';
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  // Each world's fixed decoration, decided once from its own numbers.
  const craters = new Map();
  function cratersFor(body) {
    if (!craters.has(body.id)) {
      const rnd = createRandom(body.x * 7 + body.y * 13 + 5);
      const list = [];
      for (let i = 0; i < 6; i += 1) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * body.radius * 0.55;
        list.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 3 + rnd() * (body.radius * 0.16) });
      }
      craters.set(body.id, list);
    }
    return craters.get(body.id);
  }

  function drawStars(state, cam) {
    for (const s of state.stars) {
      const px = s.x - cam.x / s.layer;
      const py = s.y - cam.y / s.layer;
      if (px < -4 || px > VIEW.width + 4 || py < -4 || py > VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.5 + s.tw);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(px, py, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulae(state, cam) {
    for (const n of state.nebulae) {
      const px = n.x - cam.x;
      const py = n.y - cam.y;
      if (px < -n.r || px > VIEW.width + n.r || py < -n.r || py > VIEW.height + n.r) continue;
      ctx.fillStyle = n.color;
      ctx.globalAlpha = 0.05;
      ctx.beginPath();
      ctx.arc(px, py, n.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.035;
      ctx.beginPath();
      ctx.arc(px, py, n.r * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.02;
      ctx.beginPath();
      ctx.arc(px, py, n.r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(cam) {
    const px = STAR.x - cam.x;
    const py = STAR.y - cam.y;
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px, py, STAR.flareRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = '#e8632c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, STAR.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd27d';
    ctx.beginPath();
    ctx.arc(px, py, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(px - 18, py - 18, STAR.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    if (px > 90 && px < VIEW.width - 90 && py > -20 && py < VIEW.height - 20) {
      drawTextCentred(ctx, 'SOLACE', px, py + STAR.radius + 12, 1, PALETTE.amber);
      drawTextCentred(ctx, 'FLARE ZONE', px, py + STAR.radius + 24, 1, PALETTE.red);
    }
  }

  function drawBody(state, body, cam) {
    if (body.hidden && !state.veilRevealed) return;
    const px = body.x - cam.x;
    const py = body.y - cam.y;
    if (px < -body.radius - 90 || px > VIEW.width + body.radius + 90
      || py < -body.radius - 90 || py > VIEW.height + body.radius + 90) return;
    if (body.kind === 'station' || body.id === 'lantern') {
      ctx.fillStyle = body.dark;
      ctx.fillRect(px - 26, py - 8, 52, 16);
      ctx.fillStyle = body.color;
      ctx.fillRect(px - 18, py - 16, 36, 8);
      ctx.fillRect(px - 6, py + 8, 12, 14);
      ctx.fillStyle = body.light;
      ctx.fillRect(px - 22, py - 4, 6, 6);
      ctx.fillRect(px + 16, py - 4, 6, 6);
      ctx.strokeStyle = body.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 24, py - 8);
      ctx.lineTo(px + 34, py - 20);
      ctx.stroke();
    } else if (body.kind === 'belt') {
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = body.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, body.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (body.kind === 'anomaly') {
      const pulse = 1 + 0.15 * Math.sin(state.time * 3);
      ctx.strokeStyle = body.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, body.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = body.color;
      ctx.beginPath();
      ctx.moveTo(px, py - 16);
      ctx.lineTo(px + 12, py);
      ctx.lineTo(px, py + 16);
      ctx.lineTo(px - 12, py);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = body.color;
      ctx.beginPath();
      ctx.arc(px, py, body.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = body.dark;
      for (const c of cratersFor(body)) {
        ctx.beginPath();
        ctx.arc(px + c.x, py + c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = body.light;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(px - body.radius * 0.3, py - body.radius * 0.35, body.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (body.ring) {
        ctx.strokeStyle = '#e8d5a0';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(px, py, body.radius * 1.7, body.radius * 0.42, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#8a6d2f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py, body.radius * 1.45, body.radius * 0.34, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const labelY = py + body.radius + 14;
    drawTextCentred(ctx, body.name, px, labelY, 1, PALETTE.text);
    if (body.surveyed) {
      drawTextCentred(ctx, 'CHARTED', px, labelY + 11, 1, PALETTE.green);
    } else if (body.pinged) {
      drawTextCentred(ctx, `HE3 ${body.yield.he3} - ORE ${body.yield.ore} - ICE ${body.yield.ice} - DATA ${body.yield.data}`, px, labelY + 11, 1, PALETTE.amber);
    } else {
      drawTextCentred(ctx, 'UNSURVEYED', px, labelY + 11, 1, PALETTE.dim);
    }
  }

  function drawAsteroids(state, cam) {
    ctx.fillStyle = '#8d8271';
    for (const a of state.asteroids) {
      const px = a.x - cam.x;
      const py = a.y - cam.y;
      if (px < -20 || px > VIEW.width + 20 || py < -20 || py > VIEW.height + 20) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a.rot);
      ctx.beginPath();
      ctx.moveTo(-a.r, -a.r * 0.4);
      ctx.lineTo(-a.r * 0.3, -a.r);
      ctx.lineTo(a.r, -a.r * 0.5);
      ctx.lineTo(a.r * 0.7, a.r * 0.7);
      ctx.lineTo(-a.r * 0.5, a.r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawTrail(state, cam) {
    const t = state.trail;
    if (t.length < 2) return;
    for (let i = 1; i < t.length; i += 1) {
      const a = (i / t.length) * 0.55;
      ctx.globalAlpha = a;
      ctx.strokeStyle = state.fuel < 20 ? PALETTE.red : PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t[i - 1].x - cam.x, t[i - 1].y - cam.y);
      ctx.lineTo(t[i].x - cam.x, t[i].y - cam.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(state, cam) {
    const s = state.ship;
    const px = s.x - cam.x;
    const py = s.y - cam.y;
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(px, py, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(s.angle);
    if (s.thrusting) {
      const flick = 14 + 6 * Math.sin(state.time * 31);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0a1220';
    ctx.beginPath();
    ctx.arc(6, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (state.survey) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 26, -Math.PI / 2, -Math.PI / 2 + state.survey.progress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawScan(state, cam) {
    if (!state.scan) return;
    const px = state.scan.x - cam.x;
    const py = state.scan.y - cam.y;
    const frac = state.scan.r / state.scan.max;
    ctx.globalAlpha = Math.max(0, 0.8 - frac * 0.7);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, state.scan.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, state.scan.r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawNavTarget(state, cam) {
    if (!state.navTarget) return;
    const px = state.navTarget.x - cam.x;
    const py = state.navTarget.y - cam.y;
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 18, py);
    ctx.lineTo(px + 18, py);
    ctx.moveTo(px, py - 18);
    ctx.lineTo(px, py + 18);
    ctx.stroke();
  }

  function bar(x, y, w, frac, color) {
    ctx.fillStyle = '#16233c';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.round(w * clamp(frac, 0, 1)), 10);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 10);
  }

  function drawHud(state, dock) {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 64, VIEW.width, 1);
    drawText(ctx, 'FUEL', 16, 14, 1, PALETTE.text);
    bar(66, 12, 150, state.fuel / 100, state.fuel < 20 ? PALETTE.red : PALETTE.cyan);
    drawText(ctx, String(Math.round(state.fuel)), 224, 14, 1, state.fuel < 20 ? PALETTE.red : PALETTE.text);
    drawText(ctx, 'HULL', 16, 34, 1, PALETTE.text);
    bar(66, 32, 150, state.hull / 100, state.hull < 30 ? PALETTE.red : PALETTE.green);
    drawText(ctx, String(Math.round(state.hull)), 224, 34, 1, state.hull < 30 ? PALETTE.red : PALETTE.text);
    drawTextCentred(ctx, clockText(state.clock), VIEW.width / 2, 10, 3, state.clock < 60 ? PALETTE.red : PALETTE.text);
    const credits = missionCredits(state);
    drawText(ctx, `CREDITS ${credits}`, VIEW.width - 16 - textWidth(`CREDITS ${credits}`, 2), 12, 2, PALETTE.amber);
    drawText(ctx, `DISCOVERIES ${state.discoveries}/7`, VIEW.width - 16 - textWidth(`DISCOVERIES ${state.discoveries}/7`, 1), 36, 1, PALETTE.text);
    const r = state.resources;
    drawText(ctx, `HE3 ${r.he3}   ORE ${r.ore}   ICE ${r.ice}   DATA ${r.data}`, 16, 52, 1, PALETTE.dim);
    const scanLabel = state.scanCooldown > 0 ? `SCAN ${Math.ceil(state.scanCooldown)}S` : 'SCAN READY';
    drawText(ctx, scanLabel, VIEW.width - 16 - textWidth(scanLabel, 1), 52, 1, state.scanCooldown > 0 ? PALETTE.dim : PALETTE.cyan);
    if (dock && dock.body && !dock.body.surveyed && dock.d < 80) {
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      const msg = speed < 70 ? `HOLD E - SURVEY ${dock.body.name}` : 'SLOW DOWN TO SURVEY';
      const w = textWidth(msg, 2);
      ctx.fillStyle = 'rgba(4, 8, 18, 0.8)';
      ctx.fillRect((VIEW.width - w) / 2 - 14, 76, w + 28, 30);
      drawTextCentred(ctx, msg, VIEW.width / 2, 84, 2, speed < 70 ? PALETTE.green : PALETTE.amber);
      if (state.survey) {
        bar((VIEW.width - 220) / 2, 108, 220, state.survey.progress, PALETTE.green);
      }
    }
    if (state.fuel <= 0) {
      drawTextCentred(ctx, 'OUT OF FUEL - DRIFT TO ANCHORAGE OR FROSTBITE', VIEW.width / 2, 122, 1, PALETTE.red);
    }
  }

  function drawLog(state) {
    const panelW = 520;
    const panelH = 148;
    const x = 16;
    const y = VIEW.height - panelH - 16;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, panelW, panelH);
    drawText(ctx, 'DISCOVERY LOG', x + 12, y + 10, 1, PALETTE.amber);
    const entries = state.log.slice(-5);
    entries.forEach((e, i) => {
      const mm = Math.floor(e.t / 60);
      const ss = Math.floor(e.t % 60);
      const stamp = `${mm}:${ss < 10 ? '0' : ''}${ss}`;
      const line = `${stamp} ${e.text}`.slice(0, 78);
      drawText(ctx, line, x + 12, y + 30 + i * 20, 1, i === entries.length - 1 ? PALETTE.text : PALETTE.dim);
    });
  }

  function drawHints() {
    drawText(ctx, 'WASD THRUST - SPACE SCAN - E SURVEY - CLICK SETS COURSE - P PAUSE', VIEW.width - 16 - textWidth('WASD THRUST - SPACE SCAN - E SURVEY - CLICK SETS COURSE - P PAUSE', 1), VIEW.height - 28, 1, PALETTE.dim);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(2, 4, 10, 0.9)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTextCentred(ctx, 'STARLIGHT', VIEW.width / 2, 150, 8, PALETTE.cyan);
    drawTextCentred(ctx, 'SURVEYOR', VIEW.width / 2, 230, 8, PALETTE.amber);
    drawTextCentred(ctx, 'CHART THE KESTREL REACH IN 6:00', VIEW.width / 2, 330, 2, PALETTE.text);
    const lines = [
      'FLY THE SKIFF KESTREL. THRUST WITH WASD OR ARROWS.',
      'SPACE SENDS A SCAN PULSE. E SURVEYS A WORLD UP CLOSE.',
      'FUEL AND TIME MAKE EVERY ROUTE A DECISION.',
      'SURVEY ALL SEVEN SITES. SOMETHING OUT THERE IS CALLING.',
    ];
    lines.forEach((line, i) => drawTextCentred(ctx, line, VIEW.width / 2, 390 + i * 28, 1, PALETTE.dim));
    const blink = Math.sin(state.time * 4) > -0.2;
    if (blink) drawTextCentred(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 540, 2, PALETTE.green);
    if (best > 0) drawTextCentred(ctx, `BEST MISSION ${best} CREDITS`, VIEW.width / 2, 590, 1, PALETTE.amber);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(2, 4, 10, 0.7)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTextCentred(ctx, 'PAUSED', VIEW.width / 2, 360, 6, PALETTE.text);
    drawTextCentred(ctx, 'P TO RESUME', VIEW.width / 2, 450, 2, PALETTE.dim);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(2, 4, 10, 0.93)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const title = state.lost ? 'SHIP LOST' : 'MISSION COMPLETE';
    drawTextCentred(ctx, title, VIEW.width / 2, 150, 6, state.lost ? PALETTE.red : PALETTE.green);
    const credits = missionCredits(state);
    drawTextCentred(ctx, rankTitle(credits), VIEW.width / 2, 230, 3, PALETTE.amber);
    const r = state.resources;
    const lines = [
      `TIME FLOWN ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`,
      `DISCOVERIES ${state.discoveries} OF 7`,
      `CARGO  HE3 ${r.he3}   ORE ${r.ore}   ICE ${r.ice}   DATA ${r.data}`,
      `TOTAL CREDITS ${credits}`,
    ];
    lines.forEach((line, i) => drawTextCentred(ctx, line, VIEW.width / 2, 310 + i * 34, 2, PALETTE.text));
    drawTextCentred(ctx, 'PRESS R TO FLY AGAIN', VIEW.width / 2, 500, 2, PALETTE.green);
  }

  function drawHome(state, cam) {
    const px = HOME.x - cam.x;
    const py = HOME.y - cam.y;
    ctx.fillStyle = '#3a4a63';
    ctx.fillRect(px - 30, py - 10, 60, 20);
    ctx.fillStyle = '#7e93b5';
    ctx.fillRect(px - 20, py - 20, 40, 10);
    ctx.fillStyle = PALETTE.green;
    ctx.fillRect(px - 4, py - 28, 8, 8);
    drawTextCentred(ctx, 'ANCHORAGE', px, py + 26, 1, PALETTE.text);
    drawTextCentred(ctx, 'REFUEL + REPAIR', px, py + 38, 1, PALETTE.green);
  }

  function draw(state, screen, best, dock) {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cam = cameraFor(state);
    drawNebulae(state, cam);
    drawStars(state, cam);
    drawStar(cam);
    drawHome(state, cam);
    for (const b of state.bodies) drawBody(state, b, cam);
    drawAsteroids(state, cam);
    drawTrail(state, cam);
    drawNavTarget(state, cam);
    drawScan(state, cam);
    drawShip(state, cam);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state, dock);
      drawLog(state);
      drawHints();
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state);
  }

  return { draw, cameraFor };
}
