# emberwick-labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/PDThors/emberwick-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/PDThors/emberwick-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)


A lantern maze game built for the make.fun "Make the best maze game" bounty.

Carry the lantern through five guarded hedge gardens. Each garden is a seeded
maze with a locked coloured gate (its key waits in a far branch), star lanterns
in dead ends, moon portals that fold the garden, gloom-thorn traps and patrolling
sentinels that cost a heart and five seconds. The minimap inks in only where you
have walked, the run is timed and step-counted against par, and finishing a
garden scores time, stars, hearts and exploration.

## Play

Serve `game/` with any static server, or:

```sh
node serve.ts
# open http://localhost:8080
```

Move with WASD / arrow keys or click a cell to pathfind. Shift dashes, P pauses,
M mutes, R restarts the garden. Sound is synthesized with WebAudio; the game
loads no network resources and plays fully offline.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
