# Vesper Reach — a survey pilot's run

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/lianzhang132/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/lianzhang132/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original HTML5 space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). No build step, no network — every script, style and sound is a file under `game/` or generated in code.

## The game

The beacon network is dying. You are the last cartographer of the **Vesper Reach**, with one shift — six minutes — and one tank of fuel to chart a sector nobody has mapped.

- **Fly with drift.** WASD or arrow keys thrust the survey skiff *Kestrel-9*; it keeps its velocity, so fuel is the only brake and every route is a decision.
- **Scan to chart.** Hold **E** beside a world and the scan ring fills — a charted world pays survey data, and data is the score. Seven worlds: ice, desert, ocean, volcanic, ruin, gas giant, crystal, each with its own yield and story.
- **Harvest what you chart.** Linger beside a charted world to draw its yield: helium-3 and hydrogen for the tank, relics worth bonus data, ice cores for the log.
- **Salvage the derelicts.** Three wrecks drift in the Reach, each with one gift — fuel, hull plating, or a dead cartographer's charts.
- **Ride the wormhole.** It folds the sector and drops you beside an uncharted world — the fastest way across the map, when it is open.
- **Dodge the asteroid fields.** A hull at zero ends the run, and so does an empty tank or a dead clock.

Chart **100 survey data** before fuel or time runs out and the Reach is yours. The ship's log records every discovery, the minimap tracks the whole sector, and the pilot rank at the end — Drifter to Master Cartographer — is the score to beat.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Or open `game/index.html` directly from disk. The game takes no network requests: all art is canvas-drawn, all sound is synthesized with WebAudio.

Controls: **WASD / arrows** thrust · **E** scan · **P** pause · **M** sound. A sector is seeded (`?seed=20261204` by default), so the same seed always lays out the same Reach.

## How it is built

| File | Job |
|---|---|
| `game/index.html` | Page, HUD, ship's log, start/end overlays |
| `game/css/style.css` | Interface styling |
| `game/js/main.js` | State machine, input, main loop, HUD, win/lose |
| `game/js/world.js` | Sector generation from a seed |
| `game/js/ship.js` | Skiff physics: thrust, drift, fuel, hull |
| `game/js/scan.js` | Scanning, harvesting, salvage, wormhole |
| `game/js/render.js` | Canvas drawing, minimap, particles |
| `game/js/data.js` | World names, flavours, ranks — all invented here |
| `game/js/random.js` | Seeded RNG |
| `game/js/audio.js` | WebAudio synth blips |
| `game/js/log.js` | Ship's log panel |
| `main.ts` | Entry program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |

## Entry

`main.ts` (Node 22, standard library only) hands the game in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It copies `game/` and `screenshots/` to the output directory and writes `out/dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit's copy, unchanged).

## License

MIT — see [LICENSE](LICENSE).
