// Vesper Reach — the game itself: state machine, input, the main loop, the
// HUD and the win/lose conditions. One shift, six minutes, one tank of fuel.

import { buildSector, startPosition } from './world.js';
import { makeShip, stepShip, collidePlanets, FUEL_MAX, HULL_MAX } from './ship.js';
import { stepInteractions, stepAsteroids, scanTarget } from './scan.js';
import { render, renderMinimap, spawnBurst, spawnExhaust } from './render.js';
import { addLog, clearLog } from './log.js';
import { playSound, setMuted, isMuted } from './audio.js';
import { seedFromString } from './random.js';
import { SECTOR_NAME, SHIP_NAME, DATA_GOAL, SHIFT_SECONDS, ENDINGS, rankFor } from './data.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const mapCanvas = document.getElementById('minimap');
const mapCtx = mapCanvas.getContext('2d');

const params = new URLSearchParams(location.search);
const SEED_TEXT = params.get('seed') || '20261204';
const seed = seedFromString(SEED_TEXT);
const SHIFT = Math.max(30, Number(params.get('shift')) || SHIFT_SECONDS);

// ---- Game state ----
const game = {
  state: 'start', // 'start' | 'playing' | 'paused' | 'end'
  sector: buildSector(seed),
  ship: null,
  data: 0,
  artifacts: 0,
  artifactProgress: 0,
  charted: 0,
  timeLeft: SHIFT,
  scanTarget: null,
  harvestTarget: null,
  jumpFlash: 0,
  ending: null,
  alarmedFuel: false,
  alarmedTime: false,
  lastTickMark: 0,
};
game.ship = makeShip(...Object.values(startPosition(game.sector)));

// ---- DOM ----
const $ = (id) => document.getElementById(id);
const hud = $('hud');
const logPanel = $('logPanel');
const logList = $('logList');
const bannerEl = $('banner');
const startScreen = $('startScreen');
const endScreen = $('endScreen');

let bannerTimer = null;

/** Show a discovery banner for a few seconds. */
function showBanner(title, sub) {
  bannerEl.innerHTML = '';
  const t = document.createElement('div');
  t.className = 'b-title';
  t.textContent = title;
  const s = document.createElement('div');
  s.className = 'b-sub';
  s.textContent = sub;
  bannerEl.append(t, s);
  bannerEl.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => bannerEl.classList.add('hidden'), 4200);
}

// Callbacks the interaction step uses to report back to the player.
game.onDiscover = (title, sub) => {
  showBanner(title, sub);
  addLog(logList, `${title} — ${sub}`);
  spawnBurst(game.ship.x, game.ship.y, '#ffd27a', 30);
  // A freshly charted world can be harvested — say so once, while the
  // player is still beside it, or the yield goes unnoticed.
  const planet = game.sector.planets.find((p) => title.startsWith(p.name));
  if (planet) {
    addLog(logList, `Fly closer to ${planet.name} to harvest its ${planet.yieldLabel}.`, false);
  }
};
game.onLog = (text) => addLog(logList, text, false);
game.onSound = (name) => playSound(name);

// ---- Input ----
const keys = {};
const input = { up: false, down: false, left: false, right: false, scan: false };

function refreshInput() {
  input.up = keys['ArrowUp'] || keys['KeyW'] || false;
  input.down = keys['ArrowDown'] || keys['KeyS'] || false;
  input.left = keys['ArrowLeft'] || keys['KeyA'] || false;
  input.right = keys['ArrowRight'] || keys['KeyD'] || false;
  input.scan = keys['KeyE'] || keys['Space'] || false;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  refreshInput();
  if (e.code === 'KeyP' && (game.state === 'playing' || game.state === 'paused')) togglePause();
  if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  refreshInput();
});
window.addEventListener('blur', () => {
  for (const k of Object.keys(keys)) keys[k] = false;
  refreshInput();
});

function toggleMute() {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? 'SOUND OFF' : 'SOUND ON';
}

function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    $('pauseBtn').textContent = 'RESUME';
    showBanner('PAUSED', 'Press P or RESUME to keep flying.');
  } else if (game.state === 'paused') {
    game.state = 'playing';
    $('pauseBtn').textContent = 'PAUSE';
    bannerEl.classList.add('hidden');
  }
}

$('muteBtn').addEventListener('click', (e) => { toggleMute(); e.currentTarget.blur(); });
$('pauseBtn').addEventListener('click', (e) => { togglePause(); e.currentTarget.blur(); });

// ---- Start / end ----
function startGame() {
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  logPanel.classList.remove('hidden');
  mapCanvas.classList.remove('hidden');
  game.state = 'playing';
  clearLog(logList);
  addLog(logList, `${SHIP_NAME} launched into the ${SECTOR_NAME}. Chart ${DATA_GOAL} survey data before the shift ends.`);
  addLog(logList, `Fuel ${FUEL_MAX}, hull ${HULL_MAX}. Seven worlds out there — the amber arrows point at the uncharted ones.`);
  playSound('discover');
}

function endGame(ending) {
  game.state = 'end';
  game.ending = ending;
  const info = ENDINGS[ending];
  const rank = rankFor(Math.floor(game.data));
  $('endKicker').textContent = info.kicker;
  $('endTitle').textContent = info.title;
  $('endStory').textContent = rank.line;
  $('endData').textContent = String(Math.floor(game.data));
  $('endCharted').textContent = `${game.charted} / 7`;
  $('endArt').textContent = String(game.artifacts);
  $('endFuel').textContent = String(Math.round(game.ship.fuel));
  $('endTime').textContent = formatTime(Math.max(0, game.timeLeft));
  $('endRank').textContent = rank.title;
  endScreen.classList.remove('hidden');
  if (ending === 'charted') playSound('win');
  else playSound('alarm');
}

$('startBtn').addEventListener('click', (e) => { startGame(); e.currentTarget.blur(); });
$('againBtn').addEventListener('click', (e) => { e.currentTarget.blur(); location.reload(); });

// ---- HUD ----
function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function updateHud() {
  const { ship } = game;
  $('fuelFill').style.width = `${(ship.fuel / FUEL_MAX) * 100}%`;
  $('fuelNum').textContent = String(Math.round(ship.fuel));
  $('hullFill').style.width = `${(ship.hull / HULL_MAX) * 100}%`;
  $('hullNum').textContent = String(Math.round(ship.hull));
  $('timeFill').style.width = `${(game.timeLeft / SHIFT) * 100}%`;
  $('timeNum').textContent = formatTime(game.timeLeft);
  $('dataNum').textContent = String(Math.floor(game.data));
  $('artNum').textContent = String(game.artifacts);
  $('chartNum').textContent = String(game.charted);
}

// ---- Frame scaling: fit the 1280x800 frame into the window. ----
function fitFrame() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800, 1);
  document.getElementById('frame').style.setProperty('--fit', scale.toFixed(3));
}
window.addEventListener('resize', fitFrame);
fitFrame();

// ---- Main loop ----
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  if (game.state === 'playing') {
    stepShip(game.ship, input, dt);
    collidePlanets(game.ship, game.sector.planets);
    stepInteractions(game, input, dt);
    stepAsteroids(game, dt);

    // Exhaust sparks while thrusting.
    if (game.ship.thrusting && game.ship.fuel > 0 && Math.random() < 0.8) {
      spawnExhaust(game.ship);
    }

    // Scan tick sounds as the ring fills.
    const target = game.scanTarget;
    if (target && target.scanProgress > 0) {
      const mark = Math.floor(target.scanProgress * 4);
      if (mark > game.lastTickMark) {
        game.lastTickMark = mark;
        playSound('tick');
      }
    } else {
      game.lastTickMark = 0;
    }

    // Low-fuel and low-time warnings, once each.
    if (game.ship.fuel <= 20 && !game.alarmedFuel) {
      game.alarmedFuel = true;
      addLog(logList, 'WARNING — fuel low. Harvest a gas world or find a derelict.');
      playSound('alarm');
    }
    if (game.timeLeft <= 30 && !game.alarmedTime) {
      game.alarmedTime = true;
      addLog(logList, 'WARNING — thirty seconds left on the shift.');
      playSound('alarm');
    }

    if (game.jumpFlash > 0) game.jumpFlash -= dt;
    game.timeLeft -= dt;

    // End conditions, checked in the order the fiction cares about.
    if (Math.floor(game.data) >= DATA_GOAL) endGame('charted');
    else if (game.ship.fuel <= 0) endGame('fuel');
    else if (game.ship.hull <= 0) endGame('hull');
    else if (game.timeLeft <= 0) endGame('time');

    updateHud();
    renderMinimap(mapCtx, game);
  }

  // The start screen still shows the sector behind it, drifting slowly.
  if (game.state === 'start') {
    game.ship.x += Math.sin(time * 0.05) * 0.08;
  }

  render(ctx, game, time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// ---- Debug handle for playtesting and screenshots (not part of play). ----
window.VESPER = {
  game,
  seed: SEED_TEXT,
  start: startGame,
  setTimeLeft(seconds) { game.timeLeft = seconds; },
  setData(n) { game.data = n; },
  teleportTo(name) {
    const planet = game.sector.planets.find((p) => p.name === name);
    if (!planet) return false;
    game.ship.x = planet.x + planet.radius + 90;
    game.ship.y = planet.y;
    game.ship.vx = 0;
    game.ship.vy = 0;
    return true;
  },
  nearestUncharted() {
    let best = null;
    let bestD = Infinity;
    for (const p of game.sector.planets) {
      if (p.scanned) continue;
      const d = Math.hypot(p.x - game.ship.x, p.y - game.ship.y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best ? { name: best.name, x: best.x, y: best.y, radius: best.radius } : null;
  },
};
