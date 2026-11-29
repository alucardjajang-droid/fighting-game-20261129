# Ember Clash — a two-player rooftop duel

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/alucardjajang-droid/fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/alucardjajang-droid/fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game that runs in a desktop browser from
static files — no network requests, no media files, no libraries. Two rival
fighters, **Kira the Ember Brawler** and **Orin the Gale Monk**, duel on a
night rooftop under the moon. Best of three rounds, 60-second rounds, health
bars, a special meter and a K.O. finish.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). Press Enter or click to start; R or click for a rematch.

| | Player 1 — Kira | Player 2 — Orin |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Punch | F | , |
| Kick | G | . |
| Special | H | / |

Land hits to charge your meter. At 50 or more, your special is ready:
Kira throws an **Ember Bolt** fireball, Orin dashes in with a **Gale Rush**.
Blocking stops most damage (1 chip). Jump attacks, knockback, hitstop and
hit sparks are all in.

## Layout

- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `game/` — the game itself: `index.html` plus ES modules under `src/`
  (`config`, `fighter`, `combat`, `render`, `input`, `audio`, `demo`,
  `random`, `main`). Every fighter and the whole stage are drawn in code.
- `screenshots/` — three real renders of the game: title, mid-fight and K.O.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `LICENSE` — MIT.

## Screenshots

![Title](screenshots/1-title.jpg)
![Mid-fight](screenshots/2-fight.jpg)
![K.O.](screenshots/3-ko.jpg)
