# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/markcc830-creator/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/markcc830-creator/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Pale Reach — Survey the Shattered Belt.** A 2D top-down space exploration game you play in the browser, offline, with no build step. You are the survey ship ISV Astraea, sent into a shattered asteroid belt with one sol of fuel and time. Eight worlds orbit the belt — Helium-3 gas giants, titanium mines, a xenocrystal reef, a platinum vault, an aetherium world — plus two refuelling depots and three anomalies (a derelict freighter, a humming monolith, a comet). Scan to chart what is out there, fly to a world, and survey it before the timer runs out. Fuel burns on every thrust, asteroids cost hull, and the mission ends when the sol timer expires, the hull is lost, or you bring home the 120-unit quota. Every belt is seeded, so `?seed=1` always builds the same map.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Play with WASD or arrow keys (thrust), SPACE (scan), E (survey / dock), click a world to plot a course, P to pause, M to mute. `node main.ts` (with `MAKEFUN_OUTPUT_DIR=out` outside the grader) copies `game/` and `screenshots/` to the output directory and writes `dossier.json`, the summary the judge reads.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
