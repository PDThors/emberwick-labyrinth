# emberwick-labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/PDThors/emberwick-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/PDThors/emberwick-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)


A lantern maze game built for the make.fun "Make the best maze game" bounty — now
**Emberwick Labyrinth II: Nine Depths**.

Carry the lantern through **nine guarded gardens**, from Emberwick Gate to the
Keeper's Crown. Every depth is a seeded maze with a locked coloured gate (its key
waits in a far branch), star lanterns and **moon relics** in dead ends, moon portals
that fold the garden, gloom-thorn traps, patrolling sentinels — and, deeper down,
**hunting wisps** that pathfind toward your light and the crowned **Keeper** boss.
The minimap inks in only where you have walked (Z zooms it to follow you), a golden
compass arrow and objective tracker always name the next goal and its true step
distance, and finishing a garden grades you **S–C** on time vs par, stars, relics,
hearts and exploration, with your best score saved per mode and difficulty.

## Features

- **Nine depths**, each larger and themed, introducing a new mechanic per garden
- **Keeper boss** on the final depth: it hunts you; three lantern flares banish it (+2000)
- **Wisp hunters** that pathfind to the lantern; one flare banishes a wisp (+300)
- **Flare ability** (Space/F): stuns sentinels, reveals the map around you, refilled by lantern oil
- **Moon relics** (+400), **moonwells** that heal, **rune levers** that open secret hedge shortcuts
- **Combo streaks** for chaining pickups, achievement toasts, live S–C grade estimate
- **Three difficulties** — Story / Classic / Gloom — changing hearts, enemy speed,
  lantern fog radius and the score multiplier (×0.8 / ×1 / ×1.6)
- **Daily seed** (same garden for everyone today) and **endless mode** past the campaign
- Click-to-pathfind, dash, pause, synthesized WebAudio music and effects, touch swipe
  plus an on-screen pad, fully offline with no network resources

## Play

Serve `game/` with any static server, or:

```sh
node serve.ts
# open http://localhost:8080
```

Move with WASD / arrow keys, click a cell to pathfind, or swipe on touch screens.
Shift dashes, Space/F flares, Z zooms the map, H asks the compass for a hint,
P pauses, M mutes, R restarts the garden.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
