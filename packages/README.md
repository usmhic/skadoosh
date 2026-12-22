# Packages

Shared code for both products. Every package is private to this workspace and is imported by name
(`@skaddosh/<name>`). Packages export TypeScript source directly, so there is no build step except
where noted.

## Creator platform

| Package                                   | What it holds                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------ |
| [`api`](api/README.md)                    | tRPC routers and the domain logic: works, portfolios, Kudos, licences, travel  |
| [`auth`](auth/src/server.ts)              | Better Auth server and client setup, and the mailer, shared by web and mobile  |
| [`db`](db/README.md)                      | Drizzle schema, migrations, the demo seed and the migrate and seed scripts     |
| [`ui`](ui/components.json)                | Shared web components (shadcn-style) and styles, used by `apps/web`            |
| [`i18n`](i18n/src/index.ts)               | Languages (English, Arabic, French, Spanish) and translations                  |
| [`contracts`](../docs/chain.md)           | Foundry project: `KudosToken`, `CreativeRegistry`, tests and the generated ABI |
| [`typescript-config`](typescript-config/) | Shared `tsconfig` bases: `base.json`, `nextjs.json`, `react-library.json`      |

## skadoosh play

| Package                       | What it holds                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [`play-core`](play-core/src/) | The game list, local progress, Hot Kudos, ranks, streaks and achievements                                  |
| [`design`](design/src/)       | Colours, type, spacing, radius and motion tokens; `pnpm --filter @skaddosh/design css` writes `tokens.css` |
| [`sound`](sound/src/)         | Every effect and tune, synthesized with Web Audio from a few lines of data                                 |
| [`fields`](fields/src/)       | What each game secretly teaches: chapters, Field Reports with sources, and when recall questions come back |

### Game engines

Each game's rules are pure TypeScript with no DOM, tested without a browser. `apps/play` draws
them on the web and desktop; `apps/play-mobile` draws the phone-only ones natively.

| Package         | Game                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------- |
| `bloom`         | Bloom: a match-3 garden where every match waters the soil under it                       |
| `bluff`         | Bluff Club: liar's dice against three bots                                               |
| `brain`         | The brain games: sorting post, seating guests, pantry, cookie cutters, scales, word glue |
| `constellation` | Constellation: connect every star in one stroke, against the clock                       |
| `conveyor`      | Conveyor Panic: route crates through switches into the right chutes                      |
| `fizz`          | Fizz: tap groups of touching bottles to pour them                                        |
| `flock`         | Night Flock: fence the flock by day, judged on a new flock at night                      |
| `parrot`        | Parrot School: teach Pip to talk by choosing what to read it                             |
| `lostfound`     | Lost & Found: everything shelved by meaning, found by where it stands                    |
| `valley`        | Foggy Valley: a hiker in fog feels the slope and steps downhill to the village           |
| `hunch`         | Hunch: put a number on which jar the beads came from                                     |
| `frames`        | Frames: hidden rules, a room generator, hand-made rooms and the daily room               |
| `lastdrop`      | Last Drop: hold to pour, let go on the line                                              |
| `moonbase`      | Moon Base: drop modules from a swinging crane, then launch                               |
| `nova`          | Nova Rush: grow a star by swallowing smaller orbs, then go supernova                     |
| `orbit`         | Orbit Hop: a comet leaps from orbit to orbit up an endless sky                           |
| `pulsar`        | Pulsar: shockwaves that shatter incoming meteors                                         |
| `rally`         | Crab Rally: two crabs volley a beach ball, with spin, rocks, wind and gulls              |
| `stitch`        | Stitch: thread beads of one colour, close a loop to clear it (phone app)                 |
| `sushi`         | Sushi Slide: slide rows and columns of a looping belt (phone app)                        |
| `wormhole`      | Wormhole: fling a comet past planets into a wormhole                                     |

## Adding a package

1. Create `packages/<name>/package.json` named `@skaddosh/<name>`, with `typecheck` (and `test`
   if it has tests) scripts and `@skaddosh/typescript-config` as a dev dependency.
2. Add its `package.json` to the manifest `COPY` lines of the `Dockerfile` that builds an app
   using it. CI runs `node scripts/check-docker-manifests.mjs` to catch a missing one.
3. Add a line to the tables above.
