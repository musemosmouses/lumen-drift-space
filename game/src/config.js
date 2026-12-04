// LUMEN DRIFT — config.js
// One job: every tunable number of the game in one place.
// The Cinder Belt is a small, dense star map: 12 places worth reaching,
// one star, one station, and a beacon at the far edge that ends the run.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 3600;
export const WORLD_H = 2400;
export const STAR = { x: 1800, y: 1200, r: 96 };
export const STATION = { x: 620, y: 1180, r: 46, name: 'Haven Ring' };

export const SHIP = {
  startX: 700, startY: 1180, radius: 14,
  accel: 300, brake: 420, maxSpeed: 430,
  drag: 0.10, turnRate: 4.6,
  fuelMax: 100, fuelBurn: 1.15, hullMax: 100,
};

export const SCAN = { baseRange: 270, baseSeconds: 2.6, barMax: 100 };
export const CLOCK = { secondsPerSol: 60 };
export const FLARE = { cycleSeconds: 78, warnSeconds: 6, burnSeconds: 7, hurtPerSecond: 2.2, reach: 1500 };

// The twelve places of the belt. kind drives the colour and the flavour
// text; yield is what a full survey banks (He3 / Ferrite / Relic).
// Positions are fractions of the world so the map stays readable.
export const SYSTEMS = [
  { name: 'Ember', kind: 'lava', fx: 0.42, fy: 0.38, r: 54, he3: 6, ferrite: 14, relic: 0, note: 'Rivers of cooling basalt under a thin orange sky.' },
  { name: 'Vessa', kind: 'ocean', fx: 0.58, fy: 0.30, r: 62, he3: 10, ferrite: 4, relic: 0, note: 'A blue marble ocean. Storm cells the size of continents.' },
  { name: 'Keth', kind: 'desert', fx: 0.30, fy: 0.62, r: 48, he3: 4, ferrite: 16, relic: 0, note: 'Dune seas hide ferrite veins a metre under the sand.' },
  { name: 'Halcyon', kind: 'gas', fx: 0.68, fy: 0.55, r: 84, he3: 18, ferrite: 2, relic: 0, note: 'A banded giant. Scoop helium-3 from its high cloud deck.' },
  { name: 'Morvain', kind: 'ice', fx: 0.22, fy: 0.30, r: 46, he3: 8, ferrite: 8, relic: 1, note: 'Cryovolcanoes vent frozen gas. Something glints in the ice.' },
  { name: 'Thess', kind: 'jungle', fx: 0.76, fy: 0.28, r: 58, he3: 6, ferrite: 6, relic: 1, note: 'Canopy world. Spore clouds read as life on the scanner.' },
  { name: 'Orru', kind: 'barren', fx: 0.50, fy: 0.72, r: 44, he3: 2, ferrite: 18, relic: 0, note: 'Cratered rock, rich in ferrite, poor in everything else.' },
  { name: 'Cindrel', kind: 'crystal', fx: 0.84, fy: 0.62, r: 52, he3: 8, ferrite: 10, relic: 2, note: 'Crystal spires sing on the radio band when the wind rises.' },
  { name: 'Forge', kind: 'forge', fx: 0.36, fy: 0.82, r: 50, he3: 12, ferrite: 12, relic: 0, note: 'A foundry moon. Slag fields still warm from old industry.' },
  { name: 'Tempest', kind: 'storm', fx: 0.64, fy: 0.84, r: 66, he3: 14, ferrite: 4, relic: 1, note: 'Perpetual lightning. The scanner loves it; the hull does not.' },
  { name: 'Aurel', kind: 'relic', fx: 0.90, fy: 0.42, r: 48, he3: 4, ferrite: 6, relic: 3, note: 'Ruined arches older than the belt. Relic caches inside.' },
  { name: 'Ancient Beacon', kind: 'beacon', fx: 0.93, fy: 0.86, r: 40, he3: 0, ferrite: 0, relic: 5, note: 'It has pulsed once a century since before Haven Ring. Find it.' },
];

export const KIND_COLORS = {
  lava: ['#ff7a2f', '#b33a12', '#ffd23e'],
  ocean: ['#2f9dff', '#0d4d8f', '#9fe8ff'],
  desert: ['#e8b45a', '#a8762e', '#ffe9b0'],
  gas: ['#d9a05b', '#8f5a2e', '#f2d8a0'],
  ice: ['#cfefff', '#7fb8d9', '#ffffff'],
  jungle: ['#4fbf5a', '#1f6b2e', '#b8ff9e'],
  barren: ['#9a9a9a', '#555555', '#d8d8d8'],
  crystal: ['#b78cff', '#5a2ea6', '#e8d8ff'],
  forge: ['#ff5a3c', '#7a1f0d', '#ffb08a'],
  storm: ['#8fa8ff', '#2e3d8f', '#e8ecff'],
  relic: ['#e8d27a', '#8a6d1f', '#fff6c8'],
  beacon: ['#7dffd4', '#0d8f6a', '#d8fff2'],
};

// Five upgrades sold at Haven Ring. cost is credits; effect is a multiplier
// or a flat bonus applied in world.js. Each may be bought three times.
export const UPGRADES = [
  { id: 'tank', key: '1', name: 'Fuel Tank +40%', desc: '+40 max fuel, refills free at dock', cost: 40, max: 3 },
  { id: 'scanner', key: '2', name: 'Scanner +45% range', desc: 'scan from further away', cost: 45, max: 3 },
  { id: 'engine', key: '3', name: 'Engine +25% thrust', desc: 'faster burns, same fuel', cost: 50, max: 3 },
  { id: 'hull', key: '4', name: 'Hull Plating +30', desc: '+30 max hull, repairs 10 on buy', cost: 55, max: 3 },
  { id: 'scoop', key: '5', name: 'Star Scoop', desc: '+2 He3 per survey, slow fuel trickle near star', cost: 60, max: 3 },
];

export const PRICES = { he3: 4, ferrite: 6, relic: 25 };
export const REFUEL = { creditsPer25: 10, he3Per25: 5 };
export const DISTRESS = { he3Cost: 10, fuelGiven: 45 };
export const ASTEROID_COUNT = 26;
export const SEED_DEFAULT = 1;

// Final-score weights (world.js scoreNow): a surveyed system is worth
// the most, relics count triple among cargo, and finishing fast pays.
export const SCORE_WEIGHTS = { perSystem: 100, perResource: 4, relicBonus: 3, timeParSeconds: 600 };
