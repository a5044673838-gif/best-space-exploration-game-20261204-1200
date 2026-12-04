# best-space-exploration-game-20261204-1200

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/a5044673838-gif/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/a5044673838-gif/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Starfall Salvage** — a space exploration game for make.fun's best-space-exploration-game bounty ($175).

A solar storm is 12 sols out. You are the only salvage pilot left in the Kestrel Verge, and Haven Dock needs 140 salvage before it hits. Fly the skiff between planets, derelicts, asteroid fields and anomalies. Scan what you find, harvest what pays, and mind the fuel gauge — the dock refuels you, but every stop costs half a sol. Data cores chart the uncharted signals. Anomalies pay best and bite hardest.

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries — plain static files (`game/index.html` and its ES modules).

## Controls

- **WASD / arrow keys** — thrust (the ship drifts: thrust is acceleration, not steering)
- **Click** a body to fly to it, or click empty space to set a waypoint
- **Space** — scan the nearest body in range (reveals ore / data / relic)
- **H** (hold) — harvest a scanned body in range
- **F** — refuel at Haven Dock (fuel full, costs 0.5 sol)
- **P** — pause · **R** — restart

## The game

- **A map worth exploring:** 13 seeded bodies across a 3600×2400 star map — planets, derelicts, asteroid fields, anomalies — plus Haven Dock. Three bodies start as uncharted signals; collecting data cores charts them.
- **Fuel and time are the decisions:** every burn costs fuel, every sol brings the storm closer, and refuelling costs time. A far rich wreck beats three near poor ones only if the tank agrees.
- **Discoveries change the next move:** scanning reveals contents, harvesting a data core reveals a new body, and anomalies drain fuel when scanned — the best pay comes with a bite.
- **A log of what was found:** every scan, salvage, refuel and charted signal is written to the discovery log with its sol.

## Layout

- `game/index.html` — the page, canvas and HUD
- `game/src/world.js` — the world, its rules and the simulation
- `game/src/render.js` — canvas drawing and the HUD
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sounds (WebAudio, no files)
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=start|play|end`)
- `game/src/config.js`, `game/src/random.js` — tuning and the seeded random source
- `main.ts` — hands the game in (copies `game/` and `screenshots/`, writes `dossier.json`)
- `screenshots/` — real renders of the game (see `shots.json` for the scenes)

## License

MIT — see [LICENSE](LICENSE).
