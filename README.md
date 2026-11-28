# turkey-run-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/thunderawk/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/thunderawk/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Gobble Getaway** — a turkey escape game. Giblet the turkey has one job: get from the farmyard, through the barn, across the kitchen, and out the back door to the woods before the farmer catches him for Thanksgiving dinner. The farmer chases, searches, and corners; his carving knives fly when he spots you; the kitchen ovens are hot enough to hurt. Hide behind the hay, eat corn for points, sprint when he is close — and mind your stamina.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. WASD or arrow keys to run, SHIFT to sprint, P to pause, M to mute. Enter or click to start; R or click to run again after being caught or escaping.

## How it is built

Plain static files under `game/` — no build step, no network, no libraries. Canvas 2D art drawn from shapes in an autumn palette, WebAudio sounds synthesized in code, and a farmer AI with four states (patrol, chase, search, corner). `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library. Screenshots are real frames of the game, taken with `?shot=title|play|near|end`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=mt633ffr&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
