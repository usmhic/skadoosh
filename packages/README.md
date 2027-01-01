# Packages

Shared code, private to this workspace and imported as `@skaddosh/<name>`. Packages export
TypeScript source directly, so there is no build step.

| Package             | What it holds                                                                                              |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `flock`             | Night Flock: fence the flock by day, judged on a new flock at night                                        |
| `parrot`            | Parrot School: teach Pip to talk by choosing what to read it                                               |
| `lostfound`         | Lost & Found: everything shelved by meaning, found by where it stands                                      |
| `valley`            | Foggy Valley: a hiker in fog feels the slope and steps downhill to the village                             |
| `hunch`             | Hunch: put a number on which jar the beads came from                                                       |
| `conveyor`          | Conveyor Panic: ask each crate the right questions to reach its bay                                        |
| `fields`            | What each game teaches: chapters, Field Reports with sources, and when recall questions come back          |
| `play-core`         | The game list, local progress, Kudos, ranks and achievements                                               |
| `kudos`             | Kudos as a token in the player's wallet: the contract (Foundry) and the wallet calls the games make        |
| `design`            | Colours, type, spacing, radius and motion tokens; `pnpm --filter @skaddosh/design css` writes `tokens.css` |
| `sound`             | Every effect and tune, synthesized with Web Audio from a few lines of data                                 |
| `typescript-config` | Shared `tsconfig` bases                                                                                    |

Each game's rules are pure TypeScript with no DOM, tested without a browser. To add one, see
[apps/play/README.md](../apps/play/README.md#adding-a-game).
