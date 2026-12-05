// PALE REACH — configuration: one place for every number the game runs on.
// The mission: survey the Shattered Belt, gather 120 resource units before the
// sol timer runs out, and bring the log home. Fuel is the real budget: every
// burn costs it, and only the depots give it back.
export const STEP = 1 / 60;
export const WORLD = { width: 3200, height: 2400 };
export const VIEW = { width: 1280, height: 800 };

export const SHIP = {
  radius: 14,
  accel: 300, // px per second squared while thrusting
  drag: 0.55, // velocity damping per second
  maxSpeed: 340,
  turnRate: 5.2,
  fuelMax: 100,
  fuelBurn: 7, // per second of thrust
  hullMax: 100,
  scanCooldown: 2.5,
  scanRadius: 720,
  surveyRange: 70, // extra reach beyond a site's edge
  surveySeconds: 1.2,
};

export const MISSION = {
  timeSeconds: 360, // one sol: six minutes on the clock
  quota: 120, // resource units that complete the survey
  scorePerUnit: 10,
  discoveryBonus: 25,
  timeBonusPerSecond: 2,
};

export const BEST_KEY = 'pale-reach-best';

export const RESOURCES = {
  helium: { name: 'Helium-3', color: '#7fe7d2', unit: 'He-3' },
  titanium: { name: 'Titanium', color: '#e08a4c', unit: 'Ti' },
  xenocrystal: { name: 'Xenocrystal', color: '#b78cff', unit: 'Xe' },
  ice: { name: 'Water Ice', color: '#8fd0ff', unit: 'H2O' },
  platinum: { name: 'Platinum', color: '#ffd76a', unit: 'Pt' },
  aetherium: { name: 'Aetherium', color: '#ff6fb5', unit: 'Ae' },
};

// Sites are placed by world.js from the seed; these are the fixed roster.
// x/y are fractions of the world size so the map reads the same at any seed.
export const SITE_ROSTER = [
  { name: 'Vireo', kind: 'planet', resource: 'helium', yield: 22, radius: 46, color: '#3fbfa8', x: 0.2, y: 0.24 },
  { name: 'Solm', kind: 'planet', resource: 'titanium', yield: 18, radius: 52, color: '#d97b3f', x: 0.42, y: 0.18 },
  { name: 'Tessell', kind: 'planet', resource: 'xenocrystal', yield: 26, radius: 40, color: '#9a6bff', x: 0.68, y: 0.22 },
  { name: 'Bracken', kind: 'planet', resource: 'ice', yield: 16, radius: 44, color: '#7fb8e8', x: 0.82, y: 0.42 },
  { name: 'Halcyon', kind: 'planet', resource: 'platinum', yield: 24, radius: 48, color: '#e8c25a', x: 0.58, y: 0.55 },
  { name: 'Nocturne', kind: 'planet', resource: 'aetherium', yield: 30, radius: 42, color: '#e85aa0', x: 0.86, y: 0.74 },
  { name: 'Pell', kind: 'planet', resource: 'titanium', yield: 14, radius: 38, color: '#8aa86b', x: 0.3, y: 0.62 },
  { name: 'Ostara', kind: 'planet', resource: 'helium', yield: 20, radius: 44, color: '#69c86b', x: 0.16, y: 0.82 },
  { name: 'Port Meridian', kind: 'depot', resource: null, yield: 0, radius: 54, color: '#ffd76a', x: 0.12, y: 0.5 },
  { name: 'Waystation Hale', kind: 'depot', resource: null, yield: 0, radius: 54, color: '#ffd76a', x: 0.66, y: 0.82 },
  { name: 'Derelict Calypso', kind: 'anomaly', resource: 'fuel', yield: 40, radius: 30, color: '#c9d4e0', x: 0.5, y: 0.38 },
  { name: 'The Monolith', kind: 'anomaly', resource: 'reveal', yield: 0, radius: 26, color: '#e8e8f0', x: 0.74, y: 0.6 },
  { name: 'Comet Ilya', kind: 'anomaly', resource: 'mixed', yield: 15, radius: 24, color: '#a8e8ff', x: 0.36, y: 0.86 },
];

export const ASTEROID_CLUSTERS = [
  { x: 0.55, y: 0.32, count: 8 },
  { x: 0.78, y: 0.58, count: 9 },
  { x: 0.24, y: 0.44, count: 7 },
  { x: 0.45, y: 0.72, count: 8 },
  { x: 0.9, y: 0.3, count: 7 },
];
