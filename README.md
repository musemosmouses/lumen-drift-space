# LUMEN DRIFT — Survey of the Cinder Belt

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/musemosmouses/lumen-drift-space/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/musemosmouses/lumen-drift-space/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete, original 2D space exploration game for the make.fun
**best-space-exploration-game-20261204-1200** bounty. Fly the survey ship
**SS Lumen** across the Cinder Belt, scan **12 systems**, trade at
**Haven Ring**, and find the **Ancient Beacon** to win.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and press **Enter** to launch.

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust (with real inertia and drift) |
| Mouse, hold | Thrust toward the cursor |
| Space / Shift | Brake |
| E | Scan a nearby planet (hold) / dock at Haven Ring |
| 1–5 | Buy an upgrade while docked |
| F | Buy fuel (10 cr / 25 fuel) · G refine fuel from 5 He3 |
| Q | Sell all cargo at Haven Ring |
| R | Distress call when stranded (costs 10 He3, once per run) |
| M | Mute · Enter: launch / play again |

## Features (by the numbers)

- **12 systems** to survey, each with its own kind, colour, flavour and yield
- **3 resources**: Helium-3, Ferrite, Relic — always counted in the HUD
- **5 upgrades** at Haven Ring (fuel tank, scanner, engine, hull, star scoop), 3 levels each
- **Fuel as a decision**: every burn costs; running dry strands you unless you call for rescue
- **Mission clock** in sols — finishing fast raises the final score
- **Hazards**: 26 drifting asteroids, a solar flare every 78 s, star gravity and star contact heat
- **Discovery log**: every survey, trade and warning is written to the ship's log
- **Minimap** of the whole belt, live survey counter, fuel + hull gauges, scan bar
- **Win**: survey 12/12 and find the Ancient Beacon. **Lose**: hull 0, or fuel 0 with no rescue
- **Sound**: fully synthesized WebAudio SFX (thrust hum, scan ping, discovery chime, alarm) — no audio files
- **Deterministic**: seeded RNG (mulberry32, seed 1), no clock in the simulation, no network at runtime
- **Screenshots**: 4 staged, deterministic renders via `?shot=start|play|scan|end&seed=1`

## Structure (one job per file)

- `game/src/config.js` — constants, the 12 systems, upgrade and price tables
- `game/src/random.js` — seeded RNG (`mulberry32`) and starfield helpers
- `game/src/world.js` — simulation: physics, scanning, economy, hazards, win/lose
- `game/src/log.js` — discovery log and objective tracker
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas drawing: space, planets, ship, HUD, minimap, screens
- `game/src/audio.js` — WebAudio synth SFX
- `game/src/shots.js` — deterministic staged screenshots (`?shot=`)
- `game/src/main.js` — boot and fixed-step game loop
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny static server for local play

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
