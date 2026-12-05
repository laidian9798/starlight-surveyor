// Starlight Surveyor: the world itself. A fixed star system, a survey skiff with
// inertia and a fuel tank, seven places worth reaching, and a log that remembers
// everything the ship finds. Everything here is plain numbers: no DOM, no canvas,
// so the same world can be stepped in a browser or in a test.
import {
  ALL_SURVEYED_BONUS, BODIES, HOME, MISSION_SECONDS, RESOURCE_VALUE, SCAN,
  SHIP, STAR, SURVEY_BONUS, SURVEY_SECONDS, VEIL_BONUS, WORLD,
} from './config.js';
import { createRandom } from './random.js';

export const EVENT_SURVEYED = 1;
export const EVENT_SCAN = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_REFUEL = 16;
export const EVENT_VEIL = 32;

const ASTEROID_COUNT = 46;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Credits earned from cargo plus the bonuses the mission has banked. */
export function missionCredits(state) {
  const cargo = state.resources.he3 * RESOURCE_VALUE.he3
    + state.resources.ore * RESOURCE_VALUE.ore
    + state.resources.ice * RESOURCE_VALUE.ice
    + state.resources.data * RESOURCE_VALUE.data;
  return cargo + state.bonus;
}

export function createWorld(random) {
  const state = {
    seed: 0,
    time: 0,
    clock: MISSION_SECONDS,
    over: false,
    lost: false,
    ship: { x: HOME.x, y: HOME.y + 90, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    resources: { he3: 0, ore: 0, ice: 0, data: 0 },
    bonus: 0,
    discoveries: 0,
    bodies: [],
    asteroids: [],
    stars: [],
    nebulae: [],
    log: [],
    trail: [],
    trailTimer: 0,
    scan: null,
    scanCooldown: 0,
    survey: null,
    navTarget: null,
    hitCooldown: 0,
    refuelNote: false,
    veilRevealed: false,
  };

  function log(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 40) state.log.shift();
  }

  function buildStars() {
    const rnd = createRandom(11);
    state.stars = [];
    for (let i = 0; i < 420; i += 1) {
      state.stars.push({
        x: rnd() * WORLD.width,
        y: rnd() * WORLD.height,
        layer: 1 + Math.floor(rnd() * 3),
        size: rnd() < 0.85 ? 1 : 2,
        tw: rnd() * Math.PI * 2,
      });
    }
    state.nebulae = [];
    const nebRnd = createRandom(23);
    const cols = ['#1c2f5e', '#3a1c5e', '#0e3a44', '#4a2438'];
    for (let i = 0; i < 9; i += 1) {
      state.nebulae.push({
        x: nebRnd() * WORLD.width,
        y: nebRnd() * WORLD.height,
        r: 180 + nebRnd() * 260,
        color: cols[i % cols.length],
      });
    }
  }

  function buildAsteroids() {
    const rnd = createRandom(47);
    state.asteroids = [];
    const belt = BODIES.find((b) => b.id === 'shatter');
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * belt.radius;
      const speed = 6 + rnd() * 14;
      state.asteroids.push({
        x: belt.x + Math.cos(a) * r,
        y: belt.y + Math.sin(a) * r * 0.8,
        r: 5 + rnd() * 11,
        vx: Math.cos(a + Math.PI / 2) * speed,
        vy: Math.sin(a + Math.PI / 2) * speed,
        rot: rnd() * Math.PI * 2,
        vr: (rnd() - 0.5) * 0.6,
      });
    }
  }

  function reset() {
    state.time = 0;
    state.clock = MISSION_SECONDS;
    state.over = false;
    state.lost = false;
    state.ship = { x: HOME.x, y: HOME.y + 90, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false };
    state.fuel = SHIP.fuelMax;
    state.hull = SHIP.hullMax;
    state.resources = { he3: 0, ore: 0, ice: 0, data: 0 };
    state.bonus = 0;
    state.discoveries = 0;
    state.bodies = BODIES.map((b) => ({ ...b, surveyed: false, pinged: false }));
    state.log = [];
    state.trail = [];
    state.trailTimer = 0;
    state.scan = null;
    state.scanCooldown = 0;
    state.survey = null;
    state.navTarget = null;
    state.hitCooldown = 0;
    state.refuelNote = false;
    state.veilRevealed = false;
    buildStars();
    buildAsteroids();
    log('KESTREL AWAY. CHART THE REACH. 6:00 ON THE CLOCK.');
    log('WASD THRUST. SPACE SCANS. E SURVEYS. CLICK SETS A COURSE.');
  }

  function nearestDockable() {
    const s = state.ship;
    let best = null;
    let bestD = Infinity;
    for (const b of state.bodies) {
      if (b.hidden && !state.veilRevealed) continue;
      const d = dist(s.x, s.y, b.x, b.y) - b.radius;
      if (d < bestD) { bestD = d; best = b; }
    }
    const homeD = dist(s.x, s.y, HOME.x, HOME.y) - HOME.radius;
    if (homeD < bestD) return { body: null, d: homeD, home: true };
    return { body: best, d: bestD, home: false };
  }

  function finishSurvey(body) {
    body.surveyed = true;
    state.discoveries += 1;
    for (const k of Object.keys(body.yield)) state.resources[k] += body.yield[k];
    state.bonus += SURVEY_BONUS;
    log(`SURVEYED ${body.name}: +${body.yield.he3} HE3 +${body.yield.ore} ORE +${body.yield.ice} ICE +${body.yield.data} DATA`);
    log(body.blurb);
    if (body.id === 'veil') {
      state.bonus += VEIL_BONUS;
      log('THE VEIL ANSWERS: A MAP OF EVERYTHING. +150 BONUS.');
    }
    const visible = state.bodies.filter((b) => !b.hidden);
    if (visible.every((b) => b.surveyed)) {
      state.bonus += ALL_SURVEYED_BONUS;
      log('CHART COMPLETE. EVERY WORLD MAPPED. +200 BONUS.');
    }
  }

  function fireScan() {
    if (state.scanCooldown > 0 || state.fuel < SCAN.cost) return 0;
    state.fuel -= SCAN.cost;
    state.scanCooldown = SCAN.cooldown;
    state.scan = { x: state.ship.x, y: state.ship.y, r: 0, max: SCAN.range };
    return EVENT_SCAN;
  }

  function step(dt, input) {
    if (state.over) return 0;
    let events = 0;
    const s = state.ship;
    state.time += dt;
    state.clock = Math.max(0, MISSION_SECONDS - state.time);
    state.scanCooldown = Math.max(0, state.scanCooldown - dt);
    state.hitCooldown = Math.max(0, state.hitCooldown - dt);

    // Thrust: the player's keys, or the nav autopilot when the player is not steering.
    let tx = input.tx;
    let ty = input.ty;
    if (tx === 0 && ty === 0 && state.navTarget) {
      const dx = state.navTarget.x - s.x;
      const dy = state.navTarget.y - s.y;
      const d = Math.hypot(dx, dy);
      const speed = Math.hypot(s.vx, s.vy);
      if (d < 70 && speed < 60) {
        state.navTarget = null;
      } else {
        const want = Math.min(1, d / 240);
        tx = (dx / d) * want;
        ty = (dy / d) * want;
      }
    }
    const mag = Math.hypot(tx, ty);
    if (mag > 0 && state.fuel > 0) {
      const nx = tx / Math.max(1, mag);
      const ny = ty / Math.max(1, mag);
      s.vx += nx * SHIP.accel * dt;
      s.vy += ny * SHIP.accel * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
      s.thrusting = true;
      s.angle = Math.atan2(ny, nx);
    } else {
      s.thrusting = false;
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    s.vx *= drag;
    s.vy *= drag;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed > SHIP.maxSpeed) {
      s.vx = (s.vx / speed) * SHIP.maxSpeed;
      s.vy = (s.vy / speed) * SHIP.maxSpeed;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < 40) { s.x = 40; s.vx = Math.abs(s.vx) * 0.5; }
    if (s.x > WORLD.width - 40) { s.x = WORLD.width - 40; s.vx = -Math.abs(s.vx) * 0.5; }
    if (s.y < 40) { s.y = 40; s.vy = Math.abs(s.vy) * 0.5; }
    if (s.y > WORLD.height - 40) { s.y = WORLD.height - 40; s.vy = -Math.abs(s.vy) * 0.5; }

    // The ship's trail: a fading line of where it has been.
    state.trailTimer += dt;
    if (state.trailTimer > 0.08) {
      state.trailTimer = 0;
      state.trail.push({ x: s.x, y: s.y });
      if (state.trail.length > 520) state.trail.shift();
    }

    // The star's flare: close in, the tanks boil and the hull complains.
    const starD = dist(s.x, s.y, STAR.x, STAR.y);
    if (starD < STAR.flareRadius + STAR.radius) {
      state.fuel = Math.max(0, state.fuel - 8 * dt);
      state.hull = Math.max(0, state.hull - 2 * dt);
    }

    // Asteroids drift, and a fast ship through the belt comes home dented.
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vr * dt;
      if (dist(a.x, a.y, 560, 1060) > 260) {
        a.vx = -a.vx;
        a.vy = -a.vy;
      }
      if (state.hitCooldown <= 0 && dist(s.x, s.y, a.x, a.y) < a.r + SHIP.radius) {
        state.hull = Math.max(0, state.hull - 12);
        state.hitCooldown = 1;
        const d = Math.max(1, dist(s.x, s.y, a.x, a.y));
        s.vx = ((s.x - a.x) / d) * 260;
        s.vy = ((s.y - a.y) / d) * 260;
        log('HULL HIT IN THE SHATTER. -12.');
        events |= EVENT_HIT;
      }
    }

    // Scan pulse: it grows, pings what it touches, and dies at its range.
    // The Veil is found the moment the pulse front reaches it.
    if (state.scan) {
      state.scan.r += SCAN.speed * dt;
      for (const b of state.bodies) {
        if (b.hidden && !state.veilRevealed) {
          if (b.id === 'veil' && dist(state.scan.x, state.scan.y, b.x, b.y) < state.scan.r) {
            state.veilRevealed = true;
            log('UNKNOWN SIGNAL TRIANGULATED. THE VEIL IS ON THE CHART.');
            events |= EVENT_VEIL;
          }
          continue;
        }
        if (!b.pinged && dist(state.scan.x, state.scan.y, b.x, b.y) < state.scan.r) b.pinged = true;
      }
      if (state.scan.r >= state.scan.max) {
        state.scan = null;
      }
    }
    if (input.scan) events |= fireScan();
    const veil = state.bodies.find((b) => b.id === 'veil');
    if (!state.veilRevealed && veil && dist(s.x, s.y, veil.x, veil.y) < 320) {
      state.veilRevealed = true;
      log('UNKNOWN SIGNAL TRIANGULATED. THE VEIL IS ON THE CHART.');
      events |= EVENT_VEIL;
    }

    // Docking: slow and close at Anchorage or Frostbite refuels and mends.
    const dock = nearestDockable();
    const slow = Math.hypot(s.vx, s.vy) < 70;
    const atHome = dock.home && dock.d < 60;
    const atFrost = dock.body && dock.body.id === 'frostbite' && dock.d < 60;
    if ((atHome || atFrost) && slow) {
      if (state.fuel < SHIP.fuelMax || state.hull < SHIP.hullMax) {
        state.fuel = Math.min(SHIP.fuelMax, state.fuel + 25 * dt);
        state.hull = Math.min(SHIP.hullMax, state.hull + 5 * dt);
        if (!state.refuelNote && state.fuel >= SHIP.fuelMax) {
          state.refuelNote = true;
          log(atHome ? 'TANKS FULL AT ANCHORAGE.' : 'ICE MELTED. TANKS FULL.');
          events |= EVENT_REFUEL;
        }
      }
    } else {
      state.refuelNote = false;
    }

    // Survey: hold E, slow and close, and the world gives up its numbers.
    if (input.survey && dock.body && !dock.body.surveyed && dock.d < 80 && slow) {
      if (!state.survey || state.survey.body !== dock.body) state.survey = { body: dock.body, progress: 0 };
      state.survey.progress += dt / SURVEY_SECONDS;
      if (state.survey.progress >= 1) {
        finishSurvey(state.survey.body);
        state.survey = null;
        events |= EVENT_SURVEYED;
      }
    } else if (state.survey) {
      state.survey.progress = Math.max(0, state.survey.progress - dt * 2);
      if (state.survey.progress === 0) state.survey = null;
    }

    if (state.clock <= 0 || state.hull <= 0) {
      state.over = true;
      state.lost = state.hull <= 0;
      log(state.lost ? 'HULL LOST. THE REACH KEEPS ITS SECRETS.' : 'MISSION CLOCK DONE. COME HOME, SURVEYOR.');
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    log,
    nearestDockable,
    setNav(x, y) { state.navTarget = { x, y }; },
    clearNav() { state.navTarget = null; },
  };
}
