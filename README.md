[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125) [![rank](https://make.fun/badge/best-curling-game-20261228-2125/x45906/best-curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125) [![reward](https://make.fun/badge/best-curling-game-20261228-2125/x45906/best-curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

# Aurora Sheet — Curling Duel

A complete, original curling game that plays offline in a desktop browser from static files.
Built for the make.fun bounty "Make the best curling game" (`best-curling-game-20261228-2125`).

## Play
Open `game/index.html` in desktop Chrome (no server, no network, no build step) and click **Play match**.

- **Throw:** drag back from the hack, release. Dotted line previews the shot.
- **Curl:** `Q` / `E` or mouse wheel before throwing.
- **Sweep:** hold `SPACE` or mouse while your stone slides — it carries farther and straighter (brush trail on the ice).
- **Match:** 4 ends, 8 stones each per end, you (red) vs AI (yellow). Hammer throws last and passes to the non-scoring team. Closest stone to the button scores.
- `P` pause · `M` mute · `R` restart · `N` next end · `H` help

Demo scenes for screenshots: `game/index.html?demo=1` … `?demo=4`.

## Layout
- `game/index.html` — the whole game (Canvas, inline CSS/JS, WebAudio sounds, zero dependencies)
- `screenshots/` — real renders of the game
- `main.ts` — Node 22 entry; validates the game (no external URLs) and writes `dossier.json` (+ `out/dossier.json`)
- `dossier.json` — generated entry dossier
- `vendor/makefun-game.ts` — copied unchanged from the bounty kit (see submission checklist)
- `LICENSE` — MIT

Run: `node main.ts`
