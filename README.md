# AEROCARGO: Island Run

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/iAm-182/aerocargo-island-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/iAm-182/aerocargo-island-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A 3D bush-plane flight game across the Merpati archipelago. Fly the Merpati
through glowing rings, hop between island airstrips, and haul cargo — on one
tank of fuel. Bank to turn, mind your speed, and bring her home in one piece.

Built for the make.fun **best flight game** bounty
(`best-flight-game-20261126-0057`) — see the
[bounty page](https://make.fun/bounty/best-flight-game-20261126-0057).
Static files only: no build step, no
network requests — open `game/index.html` in a desktop browser and fly.

## Missions

| Mission | Goal |
| --- | --- |
| **Ring Run** (press `1`) | Fly all 10 orange rings around the islands, beat the clock |
| **Island Hop** (press `2`) | Land on Kelapa Strip, then Bayang Ridge, then home |
| **Cargo Dash** (press `3`) | Collect 5 floating crates, then land on any strip |

Fuel burns with throttle; green fuel rings top the tank back up. Run out and
you are gliding. Land gently on a strip (slow, level, gear down) or the
sortie ends in the scrub — or the sea.

## Controls

- **Arrows / WASD** — pitch and bank (bank to turn)
- **Shift / Ctrl** — throttle up / down (also `+` / `-`)
- **G** — landing gear up / down
- **P / Esc** — pause
- **Mouse drag** — steer too
- **1 / 2 / 3** — pick a mission on the title screen

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly from any static server.

## Layout

- `game/index.html` — page, HUD and panels
- `game/src/config.js` — tuning, missions, palette
- `game/src/terrain.js` — the archipelago height field
- `game/src/aircraft.js` — the plane mesh and flight model
- `game/src/world.js` — screens, missions, scoring, crashes
- `game/src/render.js` — Three.js scene, sky, sea, camera
- `game/src/hud.js` — instruments and readouts
- `game/src/audio.js` — synthesized engine, wind and chimes
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot scenes (`?shot=...`)
- `game/src/random.js` — seeded RNG and value noise
- `game/src/main.js` — boot and the game loop
- `game/vendor/three.module.min.js` + `three.core.min.js` — Three.js r182,
  vendored minified build
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game in a browser

## Screenshots

`?shot=start|rings|landing|complete` (with `&seed=1`) stages a scene from
the real sim for a screenshot.

## License

MIT — see `LICENSE`.
