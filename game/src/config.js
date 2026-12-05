// Starlight Surveyor: every number that shapes the Kestrel Reach star system.
// One fixed system, hand-placed so the map reads at a glance: a hot star in the
// middle, rich worlds far out, and a signal nobody can see until they scan.
export const BEST_KEY = 'starlight-surveyor-best';
export const WORLD = { width: 3200, height: 2000 };
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const MISSION_SECONDS = 360;
export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 540,
  drag: 0.35,
  fuelBurn: 0.8,
  fuelMax: 100,
  hullMax: 100,
};
export const SCAN = { cost: 4, range: 950, cooldown: 3, speed: 780 };
export const SURVEY_SECONDS = 3;
export const STAR = { x: 1600, y: 1000, radius: 92, flareRadius: 300 };
export const HOME = { x: 1600, y: 480, radius: 40 };

// kind: planet | station | belt | anomaly | home
// yield: what one survey brings home. value: credits per unit at the mission report.
export const BODIES = [
  {
    id: 'ember', name: 'EMBER PRIME', kind: 'planet', x: 650, y: 470, radius: 64,
    color: '#e8632c', dark: '#7e2a10', light: '#ffb347',
    yield: { he3: 46, ore: 12, ice: 0, data: 8 },
    blurb: 'A lava world breathing helium-3. The crust glows where it cracked.',
  },
  {
    id: 'tidewater', name: 'TIDEWATER', kind: 'planet', x: 2450, y: 420, radius: 78,
    color: '#2c7de8', dark: '#123f7e', light: '#9fd8ff',
    yield: { he3: 6, ore: 10, ice: 52, data: 14 },
    blurb: 'One ocean, no land. Ice floes hide old survey beacons.',
  },
  {
    id: 'aurelia', name: 'AURELIA', kind: 'planet', x: 2560, y: 1490, radius: 108,
    color: '#d9a441', dark: '#7e5a1c', light: '#ffe9a8', ring: true,
    yield: { he3: 60, ore: 30, ice: 8, data: 10 },
    blurb: 'A ringed giant. Its shepherd moons are made of ore.',
  },
  {
    id: 'frostbite', name: 'FROSTBITE', kind: 'planet', x: 840, y: 1630, radius: 46,
    color: '#bfe6f2', dark: '#5d8ba0', light: '#ffffff',
    yield: { he3: 4, ore: 6, ice: 44, data: 6 },
    blurb: 'An ice moon. Melt it and the tanks fill themselves.',
  },
  {
    id: 'lantern', name: 'HOLLOW LANTERN', kind: 'station', x: 1620, y: 280, radius: 34,
    color: '#c9d4e0', dark: '#5a6b7d', light: '#ffffff',
    yield: { he3: 0, ore: 8, ice: 0, data: 46 },
    blurb: 'A dead station, lights still on. Its logs are worth more than its hull.',
  },
  {
    id: 'shatter', name: 'THE SHATTER', kind: 'belt', x: 560, y: 1060, radius: 190,
    color: '#9a8f7a', dark: '#5d5445', light: '#d8cbb2',
    yield: { he3: 8, ore: 58, ice: 12, data: 4 },
    blurb: 'A broken planet, still falling. Rich ore, faster rocks.',
  },
  {
    id: 'veil', name: 'THE VEIL SIGNAL', kind: 'anomaly', x: 2990, y: 980, radius: 30,
    color: '#c86bff', dark: '#5a2a86', light: '#efd6ff', hidden: true,
    yield: { he3: 20, ore: 10, ice: 10, data: 90 },
    blurb: 'A signal with no sender. It answers back when you scan it.',
  },
];
export const RESOURCE_VALUE = { he3: 3, ore: 2, ice: 2, data: 5 };
export const SURVEY_BONUS = 50;
export const VEIL_BONUS = 150;
export const ALL_SURVEYED_BONUS = 200;
export const PALETTE = {
  bg: '#04060e',
  panel: '#0a1220',
  panelEdge: '#1d2c46',
  text: '#d7e6ff',
  dim: '#7e93b5',
  amber: '#ffc857',
  cyan: '#6ee7ff',
  green: '#7dffa8',
  red: '#ff6b6b',
  violet: '#c86bff',
};
