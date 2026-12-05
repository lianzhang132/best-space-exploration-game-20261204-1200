// Vesper Reach — the survey skiff. Thrust, drift and the fuel that pays for
// both: the ship accelerates where you point it, keeps its velocity, and
// only drag and your own counter-thrust slow it down.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const SHIP_RADIUS = 14;
export const THRUST_ACCEL = 340;   // px / s^2
export const MAX_SPEED = 330;      // px / s
export const DRAG = 0.22;          // gentle velocity decay per second
export const FUEL_BURN = 2.6;      // fuel per second of thrust
export const FUEL_MAX = 100;
export const HULL_MAX = 100;

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,   // nose points up at launch
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    thrusting: false,
    flame: 0,              // exhaust flicker, 0..1
    shake: 0,              // impact shake timer
    invulnerable: 0,       // seconds of post-hit grace
  };
}

/** Step the ship one frame. `input` is {up, down, left, right} booleans. */
export function stepShip(ship, input, dt) {
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;

  const thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;

  if (thrusting) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
    ship.vx += ax * THRUST_ACCEL * dt;
    ship.vy += ay * THRUST_ACCEL * dt;
    ship.angle = Math.atan2(ay, ax);
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
    ship.flame = 0.6 + Math.random() * 0.4;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 6);
  }

  // Drag: space is not quite empty in the Reach.
  const dragFactor = Math.max(0, 1 - DRAG * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  // Cap speed so a long burn stays controllable.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall: bounce gently, lose a little speed.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 40) { ship.x = WORLD_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 40) { ship.y = WORLD_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (ship.shake > 0) ship.shake -= dt;
}

/** Current speed in px/s, for the HUD and the drift feel. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Apply an impact: hull damage, a bounce away from the hit, and shake. */
export function hitShip(ship, fromX, fromY, damage) {
  if (ship.invulnerable > 0) return false;
  ship.hull = Math.max(0, ship.hull - damage);
  const dx = ship.x - fromX;
  const dy = ship.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  ship.vx += (dx / len) * 190;
  ship.vy += (dy / len) * 190;
  ship.shake = 0.45;
  ship.invulnerable = 1.0;
  return true;
}

/**
 * Planets are solid: push the ship out to the surface and kill the inward
 * velocity, so it rests against a world instead of flying through it — and
 * stays in harvest range while it does.
 */
export function collidePlanets(ship, planets) {
  for (const planet of planets) {
    const dx = ship.x - planet.x;
    const dy = ship.y - planet.y;
    const d = Math.hypot(dx, dy);
    const min = planet.radius + SHIP_RADIUS;
    if (d < min && d > 0.001) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = planet.x + nx * min;
      ship.y = planet.y + ny * min;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        // Fully inelastic: kill the inward component so the skiff rests on
        // the surface instead of bouncing back out of harvest range.
        ship.vx -= vn * nx;
        ship.vy -= vn * ny;
      }
    }
  }
}
