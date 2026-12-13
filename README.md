# lanternfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/rohmanaskng69/lanternfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/rohmanaskng69/lanternfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Lanternfall Tactics** — five lantern wardens hold a drowned coast against
the tide-things. A complete turn-based tactics game in the browser: grid,
cover and flanks, transparent hit forecasts, overwatch, enemy intent
telegraphs, three campaign missions and a boss, the Mother of Low Water.
Lantern light is a weapon: targets standing in your light are +10 to hit,
targets lost in the fog are −15.

## Run it

```sh
# play: open game/index.html in a desktop browser (no server, no network)
# hand in / verify the dossier:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- Click a warden, then a tile: **blue** = move and still shoot, **yellow** =
  dash (both actions). The white line previews the path; a shield on the
  destination tile shows the cover waiting there (½ = half cover −20,
  ▣ = full cover −40).
- Hover a red-bracketed foe to preview the shot — aim, cover, high deck,
  lantern light, fog and range all itemised — then click to fire. A miss
  tells you why (the roll, and what ate the shot).
- Every warden has 2 actions and one signature ability: Shield Bash (push),
  Overwatch, Ember Jar (splash 2 + burn, mind friendly fire), Kindle Heal,
  Flank Strike. Flanking deletes cover and raises crit.
- Red `!` badges and dashed lines telegraph which warden each foe is
  hunting. The enemy AI focus-fires your wounded — protect them.
- Keys: `Tab` next warden, `1` ability, `2` overwatch, `Space` end turn,
  `Esc` cancel, `M` mute, `R` restart. Three missions, three difficulties,
  skirmish seeds, star ratings and a score at the end of every map.
- Verified locally: cover/flank/forecast cases, 240 AI-vs-AI self-play games
  with no deadlocks, and a byte-identical dossier across two hand-in runs.

## Structure

`game/src/` is split one job per file: `config.js` (classes, enemies,
missions), `engine.js` (grid, sight, cover, forecast, utility AI),
`render-board.js`, `render-hud.js`, `audio.js` (synthesized sound),
`shots.js` (deterministic screenshot staging), `main.js` (input and turns).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
