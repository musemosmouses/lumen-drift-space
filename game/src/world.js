// LUMEN DRIFT — world.js
// One job: the simulation. Ship physics, the twelve systems, scanning,
// the Haven Ring economy, asteroids, solar flares, the mission clock,
// and the win / lose conditions. No drawing and no sound in here.

import {
  WORLD_W, WORLD_H, STAR, STATION, SHIP, SCAN, CLOCK, FLARE,
  SYSTEMS, UPGRADES, PRICES, REFUEL, DISTRESS, ASTEROID_COUNT,
} from './config.js';
import { mulberry32, range, rangeInt } from './random.js';
import { createLog, logAdd } from './log.js';

export function surveyedCount(game) {
  let n = 0;
  for (const s of game.systems) if (s.surveyed) n++;
  return n;
}

export function beaconFound(game) {
  const b = game.systems[game.systems.length - 1];
  return b.surveyed;
}

export function scanRange(game) {
  return SCAN.baseRange * (1 + 0.45 * game.upgrades.scanner);
}

export function fuelMax(game) {
  return SHIP.fuelMax * (1 + 0.4 * game.upgrades.tank);
}

export function hullMax(game) {
  return SHIP.hullMax + 30 * game.upgrades.hull;
}

export function thrustPower(game) {
  return SHIP.accel * (1 + 0.25 * game.upgrades.engine);
}

export function scoreNow(game) {
  const s = surveyedCount(game);
  const res = game.res.he3 + game.res.ferrite + game.res.relic * 3;
  const timeBonus = Math.max(0, 600 - Math.floor(game.clockSeconds));
  return s * 100 + res * 4 + game.credits + timeBonus;
}

// Build a fresh run. The seed fixes the asteroid field and the starfield.
export function createGame(seed) {
  const rng = mulberry32(seed);
  const systems = SYSTEMS.map((def, i) => ({
    id: i, name: def.name, kind: def.kind,
    x: def.fx * WORLD_W, y: def.fy * WORLD_H, r: def.r,
    he3: def.he3, ferrite: def.ferrite, relic: def.relic, note: def.note,
    surveyed: false,
  }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    let x = range(rng, 120, WORLD_W - 120);
    let y = range(rng, 120, WORLD_H - 120);
    // Keep the launch lane and the station clear of rocks.
    if (Math.hypot(x - STATION.x, y - STATION.y) < 260) { x += 420; y += 160; }
    asteroids.push({
      x, y, r: range(rng, 10, 26),
      vx: range(rng, -14, 14), vy: range(rng, -10, 10),
      rot: rng() * 6.283, spin: range(rng, -0.4, 0.4), seed: rng(),
    });
  }
  const stars = [];
  for (let i = 0; i < 260; i++) {
    stars.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 0.5 + rng() * 1.8, tw: rng() * 6.283 });
  }
  const game = {
    seed, rng,
    screen: 'title', // title | play | dock | victory | gameover
    time: 0, clockSeconds: 0, flareT: 30, flareWarned: false, flareActive: false,
    ship: {
      x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: -0.4,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false, braking: false,
    },
    systems, asteroids, stars,
    res: { he3: 0, ferrite: 0, relic: 0 },
    credits: 25, upgrades: { tank: 0, scanner: 0, engine: 0, hull: 0, scoop: 0 },
    scanTarget: null, scanProgress: 0, scanDoneFlash: 0,
    docked: false, distressUsed: false, strandedT: 0, hitCooldown: 0,
    endReason: '', endStats: null,
    log: createLog(),
  };
  game.log.solNow = 0;
  logAdd(game.log, 'info', 'SS Lumen launched from Haven Ring. Survey the Cinder Belt.');
  logAdd(game.log, 'info', '12 systems to chart. The Ancient Beacon waits at the far edge.');
  return game;
}

// Nearest system to the ship, with distance.
export function nearestSystem(game) {
  let best = null;
  let bestD = Infinity;
  for (const s of game.systems) {
    const d = Math.hypot(s.x - game.ship.x, s.y - game.ship.y) - s.r;
    if (d < bestD) { bestD = d; best = s; }
  }
  return { system: best, dist: bestD };
}

export function nearStation(game) {
  return Math.hypot(game.ship.x - STATION.x, game.ship.y - STATION.y) < STATION.r + 110;
}

// Finish a scan: bank the yield, write the log, maybe end the run.
export function completeScan(game, system) {
  system.surveyed = true;
  const scoop = game.upgrades.scoop;
  const he3 = system.he3 + (scoop > 0 ? 2 * scoop : 0);
  game.res.he3 += he3;
  game.res.ferrite += system.ferrite;
  game.res.relic += system.relic;
  game.scanProgress = 0;
  game.scanDoneFlash = 1.6;
  game.log.solNow = Math.floor(game.clockSeconds / CLOCK.secondsPerSol) + 1;
  const parts = [];
  if (he3) parts.push(`${he3} He3`);
  if (system.ferrite) parts.push(`${system.ferrite} Ferrite`);
  if (system.relic) parts.push(`${system.relic} Relic`);
  logAdd(game.log, 'scan', `${system.name} surveyed — ${parts.join(', ') || 'no yield'}. ${system.note}`);
  if (system.kind === 'beacon') {
    logAdd(game.log, 'scan', 'THE ANCIENT BEACON answers. Its pulse carries a star chart home.');
  }
  if (surveyedCount(game) >= game.systems.length) endRun(game, true, 'All 12 systems surveyed. The Beacon is found.');
}

export function endRun(game, won, reason) {
  game.screen = won ? 'victory' : 'gameover';
  game.endReason = reason;
  game.endStats = {
    surveyed: surveyedCount(game),
    total: game.systems.length,
    sols: Math.floor(game.clockSeconds / CLOCK.secondsPerSol) + 1,
    seconds: Math.floor(game.clockSeconds),
    he3: game.res.he3, ferrite: game.res.ferrite, relic: game.res.relic,
    credits: game.credits, score: scoreNow(game),
  };
}

// Sell everything at Haven Ring prices. Returns credits earned.
export function sellAll(game) {
  const earned = game.res.he3 * PRICES.he3 + game.res.ferrite * PRICES.ferrite + game.res.relic * PRICES.relic;
  if (earned <= 0) return 0;
  game.log.solNow = Math.floor(game.clockSeconds / CLOCK.secondsPerSol) + 1;
  logAdd(game.log, 'coin', `Sold cargo at Haven Ring: +${earned} cr (He3 ${game.res.he3}, Ferrite ${game.res.ferrite}, Relic ${game.res.relic}).`);
  game.res.he3 = 0; game.res.ferrite = 0; game.res.relic = 0;
  game.credits += earned;
  return earned;
}

// Buy one upgrade by its key ('1'..'5'). Returns a message for the log.
export function buyUpgrade(game, key) {
  const def = UPGRADES.find((u) => u.key === key);
  if (!def) return null;
  const owned = game.upgrades[def.id];
  if (owned >= def.max) return `${def.name} already maxed (${def.max}/3).`;
  const cost = def.cost * (owned + 1);
  if (game.credits < cost) return `Need ${cost} cr for ${def.name} — you hold ${game.credits} cr.`;
  game.credits -= cost;
  game.upgrades[def.id] = owned + 1;
  if (def.id === 'hull') game.ship.hull = Math.min(hullMax(game), game.ship.hull + 10);
  if (def.id === 'tank') game.ship.fuel = Math.min(fuelMax(game), game.ship.fuel + 20);
  game.log.solNow = Math.floor(game.clockSeconds / CLOCK.secondsPerSol) + 1;
  logAdd(game.log, 'coin', `Bought ${def.name} (lvl ${owned + 1}/3) for ${cost} cr. ${def.desc}.`);
  return `Bought ${def.name}.`;
}

// Refuel at the dock: credits or raw He3, whichever the pilot picks.
export function refuel(game, withHe3) {
  const need = fuelMax(game) - game.ship.fuel;
  if (need < 1) return 'Tanks already full.';
  const chunk = Math.min(25, need);
  if (withHe3) {
    if (game.res.he3 < REFUEL.he3Per25) return `Need ${REFUEL.he3Per25} He3 to refine fuel.`;
    game.res.he3 -= REFUEL.he3Per25;
    game.ship.fuel = Math.min(fuelMax(game), game.ship.fuel + chunk);
    logAdd(game.log, 'coin', `Refined ${chunk} fuel from ${REFUEL.he3Per25} He3.`);
    return `+${chunk} fuel from He3.`;
  }
  if (game.credits < REFUEL.creditsPer25) return `Need ${REFUEL.creditsPer25} cr for fuel.`;
  game.credits -= REFUEL.creditsPer25;
  game.ship.fuel = Math.min(fuelMax(game), game.ship.fuel + chunk);
  logAdd(game.log, 'coin', `Bought ${chunk} fuel for ${REFUEL.creditsPer25} cr.`);
  return `+${chunk} fuel.`;
}

// The one rescue: burn He3 for emergency fuel when stranded.
export function distressCall(game) {
  if (game.distressUsed) return 'Distress beacon already used this run.';
  if (game.res.he3 < DISTRESS.he3Cost) return `Distress needs ${DISTRESS.he3Cost} He3 — you hold ${game.res.he3}.`;
  game.res.he3 -= DISTRESS.he3Cost;
  game.ship.fuel = DISTRESS.fuelGiven;
  game.distressUsed = true;
  game.strandedT = 0;
  logAdd(game.log, 'warn', `DISTRESS CALL answered: burned ${DISTRESS.he3Cost} He3 for ${DISTRESS.fuelGiven} emergency fuel. Once per run.`);
  return 'Rescue fuel received.';
}

// One simulation step. keys: {up,down,left,right,brake,scan,mouseX,mouseY,mouseDown}
// in world coordinates for the mouse. dt is seconds, clamped by the caller.
export function updateGame(game, keys, dt) {
  if (game.screen !== 'play' && game.screen !== 'dock') return;
  game.time += dt;
  game.clockSeconds += dt;
  game.log.solNow = Math.floor(game.clockSeconds / CLOCK.secondsPerSol) + 1;
  const ship = game.ship;

  // Solar flare cycle: warn, then burn anything close to the star.
  // The warning fires once per cycle and resets only after the burn
  // passes, so the log is not spammed every frame of the warning.
  game.flareT += dt;
  const cycle = game.flareT % FLARE.cycleSeconds;
  const wasActive = game.flareActive;
  game.flareActive = cycle >= FLARE.warnSeconds && cycle < FLARE.warnSeconds + FLARE.burnSeconds;
  if (!game.flareWarned && cycle >= 0 && cycle < FLARE.warnSeconds && game.flareT > 1) {
    game.flareWarned = true;
    logAdd(game.log, 'warn', 'SOLAR FLARE WARNING — the star is about to spit fire. Keep your distance.');
  }
  if (cycle >= FLARE.warnSeconds + FLARE.burnSeconds) game.flareWarned = false;
  if (game.flareActive && !wasActive) logAdd(game.log, 'warn', 'SOLAR FLARE — hull taking heat near the star!');
  if (game.flareActive && !game.docked) {
    const dStar = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
    if (dStar < FLARE.reach) ship.hull -= FLARE.hurtPerSecond * dt;
  }

  // Thrust: keyboard (WASD / arrows) or hold the mouse toward a point.
  let tx = 0;
  let ty = 0;
  if (keys.up) ty -= 1;
  if (keys.down) ty += 1;
  if (keys.left) tx -= 1;
  if (keys.right) tx += 1;
  if (keys.mouseDown && keys.mouseX !== null) {
    const dx = keys.mouseX - ship.x;
    const dy = keys.mouseY - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) { tx = dx / d; ty = dy / d; }
  }
  const mag = Math.hypot(tx, ty);
  ship.thrusting = false;
  if (mag > 0.01 && ship.fuel > 0 && !game.docked) {
    const power = thrustPower(game);
    ship.vx += (tx / mag) * power * dt;
    ship.vy += (ty / mag) * power * dt;
    ship.angle = Math.atan2(ty, tx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }
  ship.braking = false;
  if (keys.brake && !game.docked) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 4) {
      ship.vx -= (ship.vx / sp) * Math.min(sp, SHIP.brake * dt);
      ship.vy -= (ship.vy / sp) * Math.min(sp, SHIP.brake * dt);
      ship.braking = true;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * 0.4 * dt);
    }
  }

  // Drift: gentle drag, then integrate. Star gravity tugs nearby ships.
  const dragK = Math.exp(-SHIP.drag * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;
  const dStar = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  if (dStar < 760 && dStar > STAR.r + 30) {
    const pull = 62 * (1 - dStar / 760) * dt;
    ship.vx += ((STAR.x - ship.x) / dStar) * pull;
    ship.vy += ((STAR.y - ship.y) / dStar) * pull;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(WORLD_W - 30, ship.x));
  ship.y = Math.max(30, Math.min(WORLD_H - 30, ship.y));
  if (ship.x <= 30 || ship.x >= WORLD_W - 30) ship.vx *= -0.4;
  if (ship.y <= 30 || ship.y >= WORLD_H - 30) ship.vy *= -0.4;

  // Star scoop trickle: parked near the star with a scoop refines fuel.
  if (game.upgrades.scoop > 0 && dStar < 420 && ship.fuel < fuelMax(game)) {
    ship.fuel = Math.min(fuelMax(game), ship.fuel + 0.9 * game.upgrades.scoop * dt);
  }

  // Star contact burns the hull.
  if (dStar < STAR.r + 16) {
    ship.hull -= 14 * dt;
    ship.vx += ((ship.x - STAR.x) / Math.max(1, dStar)) * 260 * dt;
    ship.vy += ((ship.y - STAR.y) / Math.max(1, dStar)) * 260 * dt;
  }

  // Asteroids drift, wrap, and hurt on impact (with a short immunity).
  // Damage is deliberately modest: the belt should punish careless
  // flying, not end a good run on one bad bounce.
  game.hitCooldown = Math.max(0, game.hitCooldown - dt);
  for (const a of game.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 0) a.x += WORLD_W;
    if (a.x > WORLD_W) a.x -= WORLD_W;
    if (a.y < 0) a.y += WORLD_H;
    if (a.y > WORLD_H) a.y -= WORLD_H;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + SHIP.radius - 2 && game.hitCooldown <= 0 && !game.docked) {
      ship.hull -= 5;
      game.hitCooldown = 1.2;
      ship.vx += ((ship.x - a.x) / Math.max(1, d)) * 120;
      ship.vy += ((ship.y - a.y) / Math.max(1, d)) * 120;
      logAdd(game.log, 'warn', `Asteroid strike! Hull ${Math.max(0, Math.round(ship.hull))}.`);
    }
  }

  // Docked at Haven Ring, the crew patches the hull: +4/s up to max.
  if (game.docked && ship.hull < hullMax(game)) {
    ship.hull = Math.min(hullMax(game), ship.hull + 4 * dt);
  }

  // Scanning: hold E near an unsurveyed system inside scanner range.
  const near = nearestSystem(game);
  game.scanTarget = near.dist < scanRange(game) && !near.system.surveyed ? near.system : null;
  if (keys.scan && game.scanTarget && !game.docked) {
    game.scanProgress += (dt / SCAN.baseSeconds) * SCAN.barMax;
    if (game.scanProgress >= SCAN.barMax) completeScan(game, game.scanTarget);
  } else if (!keys.scan) {
    game.scanProgress = Math.max(0, game.scanProgress - 40 * dt);
  }
  game.scanDoneFlash = Math.max(0, game.scanDoneFlash - dt);

  // Stranded: no fuel, drifting. The distress call is the only way out.
  if (ship.fuel <= 0 && !game.docked) {
    game.strandedT += dt;
    if (game.strandedT > 12) {
      endRun(game, false, 'Fuel exhausted and no rescue came. The Lumen drifts dark.');
    }
  } else {
    game.strandedT = 0;
  }

  // Hull zero ends the run.
  if (ship.hull <= 0) {
    ship.hull = 0;
    endRun(game, false, 'Hull breach — the SS Lumen broke apart in the belt.');
  }
}

// Range helper kept for the scorer: distance to the nearest unsurveyed place.
export function distanceToNearestUnsurveyed(game) {
  let best = Infinity;
  for (const s of game.systems) {
    if (s.surveyed) continue;
    best = Math.min(best, Math.hypot(s.x - game.ship.x, s.y - game.ship.y));
  }
  return best;
}
