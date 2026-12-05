// The screenshot scenes behind ?shot=title|cover|scan|survey|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (aim at the next waypoint, brake as it gets close, hold
// still to survey), so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { MISSION_SECONDS, STEP } from './config.js';
import { EVENT_OVER, missionCredits } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Thrust that chases a waypoint and brakes as it gets close. */
function steerTo(ship, target) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  const wantSpeed = Math.min(420, d * 0.9);
  const wvx = (dx / d) * wantSpeed;
  const wvy = (dy / d) * wantSpeed;
  let tx = (wvx - ship.vx) / 200;
  let ty = (wvy - ship.vy) / 200;
  const m = Math.hypot(tx, ty);
  if (m > 1) { tx /= m; ty /= m; }
  return { tx, ty };
}

function bodyById(world, id) {
  return world.state.bodies.find((b) => b.id === id);
}

/**
 * Fly the autopilot through `plan` (a list of body ids to survey, in order),
 * for at most `limitSeconds`. Returns the events seen. The autopilot surveys a
 * body when it is close and slow, then moves on.
 */
function runPlan(world, plan, limitSeconds) {
  let events = 0;
  let leg = 0;
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    if (state.over) break;
    let input = { tx: 0, ty: 0, scan: false, survey: false };
    if (leg < plan.length) {
      const body = bodyById(world, plan[leg]);
      const d = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (body.surveyed) {
        leg += 1;
      } else if (d < 80 && speed < 70) {
        input.survey = true;
      } else {
        const steer = steerTo(state.ship, body);
        input.tx = steer.tx;
        input.ty = steer.ty;
      }
    }
    events |= world.step(STEP, input);
    if (events & EVENT_OVER) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'cover') {
    // Ember first, then Aurelia, with one scan fired mid-flight at 20 s.
    world.reset();
    let scanFired = false;
    let leg = 0;
    for (let i = 0; i < 26 / STEP; i += 1) {
      if (state.over) break;
      let input = { tx: 0, ty: 0, scan: false, survey: false };
      const plan = ['ember', 'aurelia'];
      if (leg < plan.length) {
        const body = bodyById(world, plan[leg]);
        const d = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
        const speed = Math.hypot(state.ship.vx, state.ship.vy);
        if (body.surveyed) leg += 1;
        else if (d < 80 && speed < 70) input.survey = true;
        else { const s = steerTo(state.ship, body); input.tx = s.tx; input.ty = s.ty; }
      }
      if (!scanFired && state.time >= 25.0 && !state.scan) { input.scan = true; scanFired = true; }
      world.step(STEP, input);
    }
    return { screen: SCREEN_PLAY, best: missionCredits(state) };
  }
  if (name === 'scan') {
    // Drift around the north of the star, then fire one scan: the pulse finds the Veil.
    let scanned = false;
    let leg = 0;
    const legs = [{ x: 2300, y: 600 }, { x: 2500, y: 950 }];
    for (let i = 0; i < 9 / STEP; i += 1) {
      if (state.over) break;
      const input = { tx: 0, ty: 0, scan: false, survey: false };
      if (!scanned) {
        const target = legs[leg];
        const d = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
        if (d > 120) {
          const s = steerTo(state.ship, target);
          input.tx = s.tx;
          input.ty = s.ty;
        } else if (leg < legs.length - 1) {
          leg += 1;
        } else {
          input.scan = true;
          scanned = true;
        }
      }
      world.step(STEP, input);
      if (scanned && state.scan && state.scan.r >= 830) break; // pulse out, Veil found, ring still visible
    }
    return { screen: SCREEN_PLAY, best: missionCredits(state) };
  }
  if (name === 'survey') {
    runPlan(world, ['tidewater', 'frostbite'], 40);
    return { screen: SCREEN_PLAY, best: missionCredits(state) };
  }
  if (name === 'end') {
    runPlan(world, ['ember', 'tidewater', 'aurelia'], 150);
    // Fast-forward the clock to the last second and let the mission end for real.
    state.time = MISSION_SECONDS - 0.5;
    for (let i = 0; i < 2 / STEP; i += 1) {
      if (state.over) break;
      world.step(STEP, { tx: 0, ty: 0, scan: false, survey: false });
    }
    return { screen: SCREEN_OVER, best: missionCredits(state) };
  }
  // The title hangs over quiet space south of the star, not over a station.
  state.ship.x = 1600;
  state.ship.y = 1450;
  state.ship.vx = 0;
  state.ship.vy = 0;
  for (let i = 0; i < 5 / STEP; i += 1) {
    world.step(STEP, { tx: 0, ty: 0, scan: false, survey: false });
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
