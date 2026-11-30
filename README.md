# EMBER & RIME: Duel on the Frozen Pond

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/pjcy0688-star/ember-rime-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/pjcy0688-star/ember-rime-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game for make.fun's best-two-player-fighting-game bounty. Four fighters duel on a frozen pond: Ember, a fast flame spirit; Rime, a slow frost spirit; Terra, a bulky stone brawler; and Gale, a swift wind duelist. Pick your fighter on the character-select screen, then fight best of three, 60-second rounds, with jabs, sweeps, uppercuts, specials, blocks, throws, meter, combos, guard-breaks, counters and KO slow-mo.

## Fighters

| | Ember | Rime | Terra | Gale |
|---|---|---|---|---|
| Style | Fast flame rushdown | Long-reach frost zoner | Bulky stone brawler | Swift wind duelist |
| HP | 100 | 100 | 120 | 90 |
| Walk speed | 5.3 | 4.6 | 3.8 | 6.0 |
| Special (25 meter) | Fireball | Frost Shard | Boulder Roll | Cyclone |

## Depth mechanics

- **Combos** — consecutive unblocked hits show `COMBO / N HITS` in the HUD.
- **Guard-break** — block 3 hits in a row without fighting back and your guard shatters: 30 frames of stun. Three shield pips under your health bar warn you as the chain builds.
- **Counter** — strike back within 10 frames after your blockstun ends and the blow deals +50% damage (`COUNTER!`).
- **Throw** — jab + sweep together, point-blank, unblockable, beats block.

## Controls (one keyboard, two players)

Character select: P1 moves with A / D and locks with F (or Enter, or a click); P2 moves with ← / → and locks with , (comma). Esc goes back to the title.

| | P1 | P2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block (hold) | S | ↓ |
| Jab | F | , |
| Sweep | G | . |
| Uppercut | H | / |
| Special (25 meter) | T | ’ |
| Throw — jab + sweep together, point-blank, unblockable, beats block | F + G | , + . |

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.
