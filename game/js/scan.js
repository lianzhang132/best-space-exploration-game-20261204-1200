// Vesper Reach — the survey work: scanning worlds, harvesting their yield,
// salvaging derelicts and riding the wormhole. Every interaction changes the
// next decision: a scan pays data, a harvest pays the tank, a wreck pays once.

import { dist } from './world.js';
import { WORMHOLE_LINES } from './data.js';
import { FUEL_MAX, HULL_MAX, hitShip } from './ship.js';

export const SCAN_TIME = 2.2;      // seconds of held scan to chart a world
export const SCAN_RANGE_PAD = 130; // scan works within radius + this
export const HARVEST_RANGE_PAD = 46;
export const SALVAGE_RANGE = 100;

/** The nearest unscanned planet within scan range, or null. */
export function scanTarget(game) {
  let best = null;
  let bestD = Infinity;
  for (const planet of game.sector.planets) {
    if (planet.scanned) continue;
    const d = dist(game.ship.x, game.ship.y, planet.x, planet.y) - planet.radius;
    if (d < SCAN_RANGE_PAD && d < bestD) { best = planet; bestD = d; }
  }
  return best;
}

/** The nearest charted planet within harvest range that still has yield. */
export function harvestTarget(game) {
  let best = null;
  let bestD = Infinity;
  for (const planet of game.sector.planets) {
    if (!planet.scanned || planet.harvested >= planet.yieldCap) continue;
    const d = dist(game.ship.x, game.ship.y, planet.x, planet.y) - planet.radius;
    if (d < HARVEST_RANGE_PAD && d < bestD) { best = planet; bestD = d; }
  }
  return best;
}

/**
 * Step every interaction for one frame. `game` carries sector, ship, score
 * fields and the callbacks (onDiscover, onLog, onSound) main.js wires up.
 */
export function stepInteractions(game, input, dt) {
  const { ship } = game;

  // --- Scanning: hold E beside an uncharted world. ---
  const target = scanTarget(game);
  game.scanTarget = target;
  if (target && input.scan) {
    target.scanProgress += dt / SCAN_TIME;
    if (target.scanProgress >= 1) {
      target.scanProgress = 1;
      target.scanned = true;
      game.data += target.data;
      game.charted += 1;
      game.onDiscover(`${target.name} charted`, `+${target.data} survey data — ${target.kind}. ${target.blurb}`);
      game.onSound('discover');
    }
  } else if (target) {
    target.scanProgress = Math.max(0, target.scanProgress - dt * 0.5);
  }

  // --- Harvesting: linger beside a charted world and take its yield. ---
  const harvest = harvestTarget(game);
  game.harvestTarget = harvest;
  if (harvest) {
    const gain = harvest.yieldRate * dt;
    const room = harvest.yieldCap - harvest.harvested;
    const take = Math.min(gain, room);
    harvest.harvested += take;
    if (harvest.yieldType === 'fuel') {
      ship.fuel = Math.min(FUEL_MAX, ship.fuel + take);
    } else if (harvest.yieldType === 'data') {
      game.data += take;
    } else {
      game.artifactProgress += take;
      while (game.artifactProgress >= 1) {
        game.artifactProgress -= 1;
        game.artifacts += 1;
        game.data += 2; // a relic is worth 2 survey data on top of itself
      }
    }
    if (harvest.harvested >= harvest.yieldCap && !harvest.tappedOut) {
      harvest.tappedOut = true;
      game.onLog(`${harvest.name} tapped out — its ${harvest.yieldLabel} are spent.`);
    }
  }

  // --- Salvage: fly up to a derelict and take what it offers, once. ---
  for (const wreck of game.sector.derelicts) {
    if (wreck.salvaged) continue;
    if (dist(ship.x, ship.y, wreck.x, wreck.y) < SALVAGE_RANGE) {
      wreck.salvaged = true;
      if (wreck.gift === 'fuel') ship.fuel = Math.min(FUEL_MAX, ship.fuel + wreck.amount);
      if (wreck.gift === 'hull') ship.hull = Math.min(HULL_MAX, ship.hull + wreck.amount);
      if (wreck.gift === 'data') game.data += wreck.amount;
      game.onDiscover(`Salvaged: ${wreck.name}`, wreck.tale);
      game.onSound('salvage');
    }
  }

  // --- Wormhole: fly in and come out beside a world you have not charted. ---
  const hole = game.sector.wormhole;
  if (hole.cooldown > 0) hole.cooldown -= dt;
  if (hole.cooldown <= 0 && dist(ship.x, ship.y, hole.x, hole.y) < hole.radius) {
    const uncharted = game.sector.planets.filter((p) => !p.scanned);
    const pool = uncharted.length > 0 ? uncharted : game.sector.planets;
    const dest = pool[Math.floor(Math.random() * pool.length)];
    const a = Math.random() * Math.PI * 2;
    ship.x = dest.x + Math.cos(a) * (dest.radius + 170);
    ship.y = dest.y + Math.sin(a) * (dest.radius + 170);
    ship.vx = 0;
    ship.vy = 0;
    hole.cooldown = 20;
    game.jumpFlash = 0.9;
    game.onDiscover('Wormhole transit', `${WORMHOLE_LINES[Math.floor(Math.random() * WORMHOLE_LINES.length)]} — ${dest.name} ahead.`);
    game.onSound('jump');
  }
}

/** Asteroid collisions: bounce off rocks, lose hull, log the hit. */
export function stepAsteroids(game, dt) {
  const { ship } = game;
  for (const field of game.sector.fields) {
    for (const rock of field.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.vr * dt;
      // Rocks drift and wrap inside their field's neighbourhood.
      if (rock.x < field.cx - 320) rock.x = field.cx + 320;
      if (rock.x > field.cx + 320) rock.x = field.cx - 320;
      if (rock.y < field.cy - 320) rock.y = field.cy + 320;
      if (rock.y > field.cy + 320) rock.y = field.cy - 320;
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.r + 12) {
        if (hitShip(ship, rock.x, rock.y, 9)) {
          game.onLog(`Hull strike in the asteroid field — hull ${Math.round(ship.hull)}.`);
          game.onSound('hit');
        }
      }
    }
  }
}
