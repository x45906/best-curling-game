# Aurora Sheet — Curling Duel

[![Competition badge](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Rank badge](https://make.fun/badge/best-curling-game-20261228-2125/x45906/best-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Reward badge](https://make.fun/badge/best-curling-game-20261228-2125/x45906/best-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Aurora Sheet — Curling Duel is a top-down curling game played under an aurora-lit night sky. Red and Yellow trade stone-throwing turns across four ends, curling and sweeping their stones toward the button while trying to leave the closest stones in the house.

## How to play

- **Drag** from the hack to aim and set throw power, then release to throw.
- **Q / E** cycle curl left, straight, or right.
- **Hold Space** (or the mouse button) to sweep your sliding Red stone.
- **P** pauses, **M** mutes audio, **R** restarts the match, **N** advances to the next end, and **H** toggles help.
- Use the **Play / Pause**, **Restart**, **Help**, and **Next End** buttons as an alternative to the keys.

## Match rules

- Each match has **4 ends** and **8 stones per team** per end.
- Teams alternate throws; the team with the **hammer** throws last in an end.
- Only stones within the house scoring area count. The team with the **closest stone to the button** scores one point for each of its stones that is closer than the opponent's best stone.
- If the end is **blank**, no points are awarded and the hammer does not change. Otherwise, the hammer passes to the non-scoring team for the next end.
- After the fourth end, the higher total score wins.

## Project layout

- `game/index.html` — page shell, HUD, controls, overlays, and the 1280×720 canvas.
- `game/src/main.js` — game loop, input handling, turns, AI scheduling, scoring flow, and demo scenes.
- `game/src/state.js` — shared constants, match state creation, end resets, and stone scoring helpers.
- `game/src/physics.js` — friction, curl, sweeping, collisions, and trajectory prediction.
- `game/src/ai.js` — Yellow AI shot selection for takeouts, guards, and draws.
- `game/src/audio.js` — synthesized Web Audio effects for throws, collisions, sweeping, and scoring.
- `game/src/render.js` — canvas rendering for the ice sheet, house rings, stones, aim overlays, HUD, and banners.
- `main.ts` — Node 22 entrypoint that copies game assets and builds `dossier.json`.
- `screenshots/` — captured screenshots of the game for the dossier.
- `vendor/makefun-game.ts` — vendored dossier-building library used by `main.ts`.

## Local run

Open `game/index.html` in Chrome to play locally. Demo scenes can be viewed by adding `?demo=1`, `?demo=2`, `?demo=3`, or `?demo=4` to the page URL.

To build the submission dossier with Node 22, run:

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The command copies `game/` and `screenshots/` into the output directory and writes `out/dossier.json`.
