// Vesper Reach — rendering. Everything on screen is drawn, not loaded:
// the starfield, the worlds with their surfaces, the skiff, the wormhole,
// the minimap. The camera follows the ship; the sector is bigger than the
// screen, so the map rewards going further.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { SCAN_RANGE_PAD, HARVEST_RANGE_PAD } from './scan.js';
import { SHIP_RADIUS } from './ship.js';

const VIEW_W = 1280;
const VIEW_H = 800;

/** Deterministic pseudo-random from two integers, for surface detail. */
function hash2(a, b) {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

const particles = [];

/** Spawn a burst of drifting sparks (discoveries, salvage, impacts). */
export function spawnBurst(x, y, color, n = 26) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 30 + Math.random() * 140;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.7 + Math.random() * 0.6, color, r: 1.5 + Math.random() * 2.5 });
  }
}

/** Exhaust sparks behind the skiff while it thrusts. */
export function spawnExhaust(ship) {
  const back = ship.angle + Math.PI;
  const ex = ship.x + Math.cos(back) * (SHIP_RADIUS + 4);
  const ey = ship.y + Math.sin(back) * (SHIP_RADIUS + 4);
  particles.push({
    x: ex, y: ey,
    vx: Math.cos(back) * 120 + (Math.random() - 0.5) * 40,
    vy: Math.sin(back) * 120 + (Math.random() - 0.5) * 40,
    life: 0.35, color: Math.random() < 0.5 ? '#ffb84d' : '#ff7a3c', r: 2 + Math.random() * 2,
  });
}

function stepParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
  }
}

/** Camera: centred on the ship, clamped to the sector, shaken on impacts. */
export function cameraFor(ship) {
  let cx = ship.x - VIEW_W / 2;
  let cy = ship.y - VIEW_H / 2;
  cx = Math.max(0, Math.min(WORLD_WIDTH - VIEW_W, cx));
  cy = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_H, cy));
  if (ship.shake > 0) {
    cx += (Math.random() - 0.5) * ship.shake * 22;
    cy += (Math.random() - 0.5) * ship.shake * 22;
  }
  return { x: cx, y: cy };
}

/** Draw the whole game view for one frame. */
export function render(ctx, game, time) {
  const { sector, ship } = game;
  const cam = cameraFor(ship);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);

  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(1, '#0a0f24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawStars(ctx, sector, cam, time);
  drawFields(ctx, sector, cam);
  drawWormhole(ctx, sector.wormhole, cam, time);
  for (const wreck of sector.derelicts) drawDerelict(ctx, wreck, cam, time);
  for (const planet of sector.planets) drawPlanet(ctx, planet, cam, time, game);
  drawOffscreenHints(ctx, game, cam);
  drawShip(ctx, ship, cam);
  drawParticles(ctx, cam);
  drawScanRing(ctx, game, cam);
  drawHarvestBeam(ctx, game, cam);

  if (game.jumpFlash > 0) {
    ctx.fillStyle = `rgba(190, 140, 255, ${(game.jumpFlash / 0.9) * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  stepParticles(1 / 60);
}

function drawStars(ctx, sector, cam, time) {
  for (const star of sector.stars) {
    const sx = star.x - cam.x * (0.25 + star.layer * 0.25);
    const sy = star.y - cam.y * (0.25 + star.layer * 0.25);
    // Wrap the parallax layer across the view.
    const wx = ((sx % VIEW_W) + VIEW_W) % VIEW_W;
    const wy = ((sy % VIEW_H) + VIEW_H) % VIEW_H;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.tw);
    ctx.globalAlpha = (0.35 + star.layer * 0.25) * twinkle;
    ctx.fillStyle = star.layer === 2 ? '#cfe0ff' : '#8fa8c8';
    ctx.beginPath();
    ctx.arc(wx, wy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFields(ctx, sector, cam) {
  for (const field of sector.fields) {
    for (const rock of field.rocks) {
      const sx = rock.x - cam.x;
      const sy = rock.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#6d5b49';
      ctx.strokeStyle = '#8a755c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      rock.verts.forEach((v, i) => {
        const px = Math.cos(v.a) * rock.r * v.d;
        const py = Math.sin(v.a) * rock.r * v.d;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawPlanet(ctx, planet, cam, time, game) {
  const sx = planet.x - cam.x;
  const sy = planet.y - cam.y;
  if (sx < -planet.radius - 90 || sx > VIEW_W + planet.radius + 90 ||
      sy < -planet.radius - 90 || sy > VIEW_H + planet.radius + 90) return;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, planet.radius * 0.7, sx, sy, planet.radius * 1.45);
  glow.addColorStop(0, planet.color + '22');
  glow.addColorStop(1, planet.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Body.
  const body = ctx.createRadialGradient(sx - planet.radius * 0.35, sy - planet.radius * 0.4, planet.radius * 0.1, sx, sy, planet.radius);
  body.addColorStop(0, planet.color);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail: craters / bands / crystal facets, placed by hash.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = planet.dark;
  ctx.globalAlpha = 0.5;
  for (let k = 0; k < 6; k++) {
    const a = hash2(planet.radius, k) * Math.PI * 2;
    const d = hash2(k, planet.radius) * planet.radius * 0.62;
    const cr = 4 + hash2(k * 3, planet.radius) * planet.radius * 0.22;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Slow rotation: a sweeping band.
  const bandY = Math.sin(time * 0.05 + planet.angle) * planet.radius * 0.5;
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx - planet.radius, sy + bandY - 4, planet.radius * 2, 8);
  ctx.restore();
  ctx.globalAlpha = 1;

  // Rings on the gas giant.
  if (planet.name === 'Pell') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(216, 224, 138, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Moon on the big worlds.
  for (const moon of planet.moons) {
    const ma = moon.a + time * 0.08;
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(ma) * moon.d, sy + Math.sin(ma) * moon.d, moon.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scan-range ring while this world is the active target.
  if (game.scanTarget === planet) {
    ctx.strokeStyle = 'rgba(255, 210, 122, 0.5)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.radius + SCAN_RANGE_PAD, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label: charted worlds by name, uncharted ones as a mystery.
  // Labels sit below the scan ring (radius + 18), so the arc never
  // crosses the text.
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  if (planet.scanned) {
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(planet.name.toUpperCase(), sx, sy + planet.radius + 26);
    ctx.fillStyle = '#8fa8c8';
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`${planet.kind} · charted`, sx, sy + planet.radius + 42);
  } else {
    ctx.fillStyle = 'rgba(200, 215, 235, 0.75)';
    ctx.fillText('??? — UNCHARTED', sx, sy + planet.radius + 26);
  }
}

function drawDerelict(ctx, wreck, cam, time) {
  const sx = wreck.x - cam.x;
  const sy = wreck.y - cam.y;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(wreck.angle);
  ctx.fillStyle = wreck.salvaged ? '#4a5568' : '#9aa7b8';
  ctx.fillRect(-16, -4, 32, 8);
  ctx.fillRect(-4, -12, 8, 24);
  ctx.fillStyle = '#5b6a7d';
  ctx.fillRect(10, -7, 10, 14);
  ctx.restore();
  if (!wreck.salvaged) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(255, 210, 122, ${0.5 + pulse * 0.5})`;
    ctx.beginPath();
    ctx.arc(sx, sy - 20, 3 + pulse * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c98a';
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DERELICT — salvage', sx, sy + 30);
  }
}

function drawWormhole(ctx, hole, cam, time) {
  const sx = hole.x - cam.x;
  const sy = hole.y - cam.y;
  if (sx < -120 || sx > VIEW_W + 120 || sy < -120 || sy > VIEW_H + 120) return;
  hole.spin += 0.016;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(178, 132, 255, ${0.75 - i * 0.2})`;
    ctx.lineWidth = 3 - i * 0.7;
    ctx.beginPath();
    const r = hole.radius - i * 12;
    for (let a = 0; a < Math.PI * 2; a += 0.25) {
      const rr = r + Math.sin(a * 3 + hole.spin * 4 + i) * 5;
      const px = sx + Math.cos(a + hole.spin * (1 + i * 0.2)) * rr;
      const py = sy + Math.sin(a + hole.spin * (1 + i * 0.2)) * rr;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.fillStyle = '#0d0618';
  ctx.beginPath();
  ctx.arc(sx, sy, hole.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a8ff';
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WORMHOLE', sx, sy + hole.radius + 18);
}

/** Edge arrows pointing at uncharted worlds that are off-screen. */
function drawOffscreenHints(ctx, game, cam) {
  for (const planet of game.sector.planets) {
    if (planet.scanned) continue;
    const sx = planet.x - cam.x;
    const sy = planet.y - cam.y;
    if (sx > 0 && sx < VIEW_W && sy > 0 && sy < VIEW_H) continue;
    const cx = Math.max(30, Math.min(VIEW_W - 30, sx));
    const cy = Math.max(30, Math.min(VIEW_H - 30, sy));
    const a = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(255, 210, 122, 0.85)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, ship, cam) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);

  // Exhaust flame while thrusting.
  if (ship.thrusting && ship.fuel > 0) {
    const fl = 16 + ship.flame * 14;
    const flameGrad = ctx.createLinearGradient(0, 10, 0, 10 + fl);
    flameGrad.addColorStop(0, '#ffd27a');
    flameGrad.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + fl);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a survey skiff — dart nose, swept wings, amber cockpit.
  ctx.fillStyle = ship.invulnerable > 0 && Math.floor(performance.now() / 120) % 2 === 0 ? '#8a94a6' : '#dfe8f2';
  ctx.strokeStyle = '#5b7ba6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(10, 8);
  ctx.lineTo(5, 13);
  ctx.lineTo(0, 9);
  ctx.lineTo(-5, 13);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath();
  ctx.arc(0, -6, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, cam) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The scan progress arc around the world being scanned. */
function drawScanRing(ctx, game, cam) {
  const target = game.scanTarget;
  if (!target || target.scanProgress <= 0) return;
  const sx = target.x - cam.x;
  const sy = target.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, target.radius + 18, -Math.PI / 2, -Math.PI / 2 + target.scanProgress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${target.name.toUpperCase()}… ${Math.floor(target.scanProgress * 100)}%`, sx, sy - target.radius - 26);
}

/** A golden tether while harvesting a charted world's yield. */
function drawHarvestBeam(ctx, game, cam) {
  const target = game.harvestTarget;
  if (!target) return;
  const sx = target.x - cam.x;
  const sy = target.y - cam.y;
  const hx = game.ship.x - cam.x;
  const hy = game.ship.y - cam.y;
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd27a';
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HARVESTING ${target.yieldLabel.toUpperCase()}`, (sx + hx) / 2, (sy + hy) / 2 - 10);
}

/** The minimap: the whole sector at a glance, with the ship and the worlds. */
export function renderMinimap(mapCtx, game) {
  const W = 220;
  const H = 164;
  mapCtx.clearRect(0, 0, W, H);
  mapCtx.fillStyle = 'rgba(6, 10, 22, 0.9)';
  mapCtx.fillRect(0, 0, W, H);
  const sx = W / WORLD_WIDTH;
  const sy = H / WORLD_HEIGHT;
  const { sector, ship } = game;

  for (const planet of sector.planets) {
    mapCtx.fillStyle = planet.scanned ? planet.color : 'rgba(160, 175, 200, 0.55)';
    mapCtx.beginPath();
    mapCtx.arc(planet.x * sx, planet.y * sy, planet.scanned ? 5 : 3.5, 0, Math.PI * 2);
    mapCtx.fill();
  }
  for (const wreck of sector.derelicts) {
    if (wreck.salvaged) continue;
    mapCtx.fillStyle = '#e8a33d';
    mapCtx.fillRect(wreck.x * sx - 2.5, wreck.y * sy - 2.5, 5, 5);
  }
  mapCtx.strokeStyle = '#b284ff';
  mapCtx.lineWidth = 1.5;
  mapCtx.beginPath();
  mapCtx.arc(sector.wormhole.x * sx, sector.wormhole.y * sy, 5, 0, Math.PI * 2);
  mapCtx.stroke();

  // Viewport rectangle.
  const cam = cameraFor(ship);
  mapCtx.strokeStyle = 'rgba(220, 235, 255, 0.5)';
  mapCtx.lineWidth = 1;
  mapCtx.strokeRect(cam.x * sx, cam.y * sy, VIEW_W * sx, VIEW_H * sy);

  // The ship.
  mapCtx.fillStyle = '#ffffff';
  mapCtx.save();
  mapCtx.translate(ship.x * sx, ship.y * sy);
  mapCtx.rotate(ship.angle + Math.PI / 2);
  mapCtx.beginPath();
  mapCtx.moveTo(0, -5);
  mapCtx.lineTo(3.5, 4);
  mapCtx.lineTo(-3.5, 4);
  mapCtx.closePath();
  mapCtx.fill();
  mapCtx.restore();
}
