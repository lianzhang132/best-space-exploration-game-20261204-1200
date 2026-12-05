// Vesper Reach — sector generation. Lays out one deterministic sector from a
// seed: seven worlds, three derelicts, one wormhole and three asteroid
// fields, spread so no two bodies crowd each other, plus the background stars.

import { makeRng } from './random.js';
import { WORLDS, DERELICTS } from './data.js';

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3200;

const MIN_BODY_GAP = 520;   // centres of planets / derelicts / wormhole stay apart
const EDGE_MARGIN = 320;    // keep bodies away from the sector edge
const ASTEROID_FIELD_COUNT = 3;

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Pick a point inside the sector that stays clear of every placed body. */
function clearSpot(rng, placed, clearance) {
  for (let tries = 0; tries < 400; tries++) {
    const x = rng.range(EDGE_MARGIN, WORLD_WIDTH - EDGE_MARGIN);
    const y = rng.range(EDGE_MARGIN, WORLD_HEIGHT - EDGE_MARGIN);
    let ok = true;
    for (const p of placed) {
      if (dist(x, y, p.x, p.y) < clearance + (p.radius || 0)) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  // Fallback: accept the last candidate rather than fail the sector.
  return { x: rng.range(EDGE_MARGIN, WORLD_WIDTH - EDGE_MARGIN), y: rng.range(EDGE_MARGIN, WORLD_HEIGHT - EDGE_MARGIN) };
}

/**
 * Build a sector from a seed. Returns { seed, stars, planets, derelicts,
 * wormhole, fields } — everything the game needs to draw and play.
 */
export function buildSector(seed) {
  const rng = makeRng(seed);

  // Background stars: three depth layers, denser and dimmer further back.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [90, 140, 220][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng.range(0, WORLD_WIDTH),
        y: rng.range(0, WORLD_HEIGHT),
        r: rng.range(0.6, 1.1 + layer * 0.5),
        tw: rng.range(0, Math.PI * 2),
        layer,
      });
    }
  }

  const placed = [];
  const planets = WORLDS.map((def) => {
    const spot = clearSpot(rng, placed, MIN_BODY_GAP);
    const planet = {
      ...def,
      x: spot.x, y: spot.y,
      scanned: false,
      scanProgress: 0,      // 0..1 while the pilot holds the scan
      harvested: 0,         // total yield taken so far
      yieldCap: def.yieldType === 'artifact' ? 2 : 40,
      angle: rng.range(0, Math.PI * 2), // slow rotation for surface detail
      moons: def.radius >= 58 ? [{ a: rng.range(0, 6.28), d: def.radius + 26, r: 6 }] : [],
    };
    placed.push(planet);
    return planet;
  });

  const derelicts = DERELICTS.map((def) => {
    const spot = clearSpot(rng, placed, MIN_BODY_GAP - 120);
    const wreck = { ...def, x: spot.x, y: spot.y, salvaged: false, angle: rng.range(0, Math.PI * 2) };
    placed.push(wreck);
    return wreck;
  });

  const wormSpot = clearSpot(rng, placed, MIN_BODY_GAP - 120);
  const wormhole = { x: wormSpot.x, y: wormSpot.y, radius: 46, cooldown: 0, spin: 0 };

  // Asteroid fields: clusters of drifting rocks between the worlds.
  const fields = [];
  for (let f = 0; f < ASTEROID_FIELD_COUNT; f++) {
    const cx = rng.range(500, WORLD_WIDTH - 500);
    const cy = rng.range(500, WORLD_HEIGHT - 500);
    const rocks = [];
    const n = rng.int(9, 13);
    for (let i = 0; i < n; i++) {
      rocks.push({
        x: cx + rng.range(-260, 260),
        y: cy + rng.range(-260, 260),
        r: rng.range(10, 26),
        vx: rng.range(-6, 6),
        vy: rng.range(-6, 6),
        rot: rng.range(0, Math.PI * 2),
        vr: rng.range(-0.4, 0.4),
        verts: Array.from({ length: 8 }, (_, k) => {
          const a = (k / 8) * Math.PI * 2;
          return { a, d: rng.range(0.75, 1.15) };
        }),
      });
    }
    fields.push({ cx, cy, rocks });
  }

  return { seed, stars, planets, derelicts, wormhole, fields };
}

/** The ship starts near the sector's south-west corner, clear of bodies. */
export function startPosition(sector) {
  let best = { x: 320, y: WORLD_HEIGHT - 320 };
  let bestGap = -1;
  for (let i = 0; i < 40; i++) {
    const x = 260 + (i % 8) * 90;
    const y = WORLD_HEIGHT - 260 - Math.floor(i / 8) * 90;
    let gap = Infinity;
    for (const p of [...sector.planets, ...sector.derelicts]) {
      gap = Math.min(gap, dist(x, y, p.x, p.y));
    }
    if (gap > bestGap) { bestGap = gap; best = { x, y }; }
  }
  return best;
}
