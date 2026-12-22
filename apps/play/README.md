# skadoosh play

A gallery of small games sorted into Action, Puzzle and Brain. Anyone can play at once as a
guest: on the first visit they pick a name and a country, and their Kudos, stars and bests stay on
their device. Signing in with Google or Apple keeps the same name and runs and saves progress on
the server, so it follows them to another device and to the phone app. Finished runs go to a
world leaderboard in Postgres, served with the games by `apps/play-server` in one image.

```
apps/play
  src/pages               Gallery, rank page and world leaderboard
  src/games/<game>        One folder per game: its page, runner or levels, and cover
  src/games/shared        What games share: canvas loop and effects (arcade-runner.ts), the frame
                          with top bar, full screen, start and end cards, and the brain-game shell
  src/games/registry.ts   The game list: add a game here
  src/lib/guest.ts        The player: guest, sign-in, progress sync and the leaderboard API
  src/lib/app-shell.ts    How the page talks to the phone app around it
  src-tauri               Tauri 2 shell: macOS, Windows (template)
  Dockerfile              node:24-alpine image, port 8080, settings from the environment
  compose.yaml            The image with its own Postgres
  .env.example            Every setting, explained
apps/play-server          The server: static files, /healthz, /api, sign-in (Better Auth),
                          Postgres schema and migrations (Drizzle)
apps/play-mobile          The Android and iOS app (Expo): native sign-in around the web games
packages/<game>           Each game's engine, tested without a browser
packages/play-core        Shared progress: Kudos, star types, ranks, storage
```

## Run it

From the repository root, with a Postgres to point at:

```bash
pnpm install
cp apps/play/.env.example apps/play-server/.env   # set DATABASE_URL
pnpm play:serve        # the server on http://localhost:8080
pnpm play:dev          # the games on http://localhost:5180, /api sent to the server
pnpm play:test         # engines, progress, app and server (needs TEST_DATABASE_URL or a
                       # Postgres on localhost:5433)
pnpm play:build        # static build in apps/play/dist
```

Without the server the games still play, and the leaderboard says it can't be reached.

### Players and the leaderboard

- **Guests:** a name (2 to 20 letters or digits) and a country, guessed from the browser's
  language and changeable. No sign-up: the server makes an anonymous user and keeps it in a
  cookie. "New guest" on the rank page removes the guest and their runs.
- **Google and Apple:** each button shows only when its keys are set. Signing in from a guest
  moves the guest's runs, name and rank to the account. Progress is saved on the server for
  signed-in players; when a device and the server disagree, the copy with more rank points wins.
  The leaderboard only ever shows the chosen name, never the name or email from Google or Apple.
  "Delete account" removes the account, its runs and its saved progress.
- **Boards:** all games by rank points, or one game by best score; the whole world or one
  country; today, this week or all time.
- **Limits:** scores, levels and rank points have ceilings, rank points can only grow by a set
  step per run, a player can post one run every 2 seconds, and one address can make 30 guests an
  hour.
- **Data:** Postgres. On every start the server creates the database if it's missing (the
  `DATABASE_URL` role needs permission to create databases for that), then applies any new
  migration files from `apps/play-server/drizzle` in order. Applied files are recorded in
  `drizzle.__drizzle_migrations`, each runs in a transaction, and a lock makes servers that start
  together take turns. After changing `src/schema.ts`, run
  `pnpm --filter @skaddosh/play-server db:generate` and commit the new file; CI fails if the
  schema and the migrations disagree.

### Settings

Everything is read from the environment; `apps/play/.env.example` lists and explains each one.
Only `DATABASE_URL` is needed to start; production also needs `AUTH_SECRET` and `PUBLIC_URL`.

| Variable                                   | What it is                                                 |
| ------------------------------------------ | ---------------------------------------------------------- |
| `DATABASE_URL`                             | Postgres connection string                                 |
| `AUTH_SECRET`                              | 32+ random characters that sign sessions                   |
| `PUBLIC_URL`                               | The address players open, like `https://games.example.com` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in (optional)                                  |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`   | Apple sign-in (optional)                                   |
| `APPLE_APP_BUNDLE_IDENTIFIER`              | The iOS app's bundle id, for sign-in from the iPhone app   |
| `APP_SCHEME`, `TRUSTED_ORIGINS`, `PORT`    | Optional; see the example file                             |

### Docker

To try it, `docker compose up --build` in the repository root runs the games on
<http://localhost:8080> next to the creator platform, with no setup. To run the games alone on a
server, with their own Postgres:

```bash
cp apps/play/.env.example apps/play/.env               # fill in AUTH_SECRET and PUBLIC_URL
docker compose -f apps/play/compose.yaml up -d --build  # http://localhost:8080, with Postgres
```

The server sends a strict Content Security Policy and answers `/healthz` (which checks the
database). CI (`.github/workflows/ci.yml`) runs the server tests against Postgres, builds
the image, smoke-tests it beside a throwaway Postgres and runs `examples/play-api` against it on
every change. After CI passes on `main`, `.github/workflows/docker.yml` publishes
`ghcr.io/usmhic/skadoosh-play` as `edge` and `sha-<7>`, and a `vX.Y.Z` tag adds `X.Y.Z`, `X.Y` and
`latest` (see [docs/deployment.md](../../docs/deployment.md#image-names-and-tags)). The old
`ghcr.io/usmhic/skadoosh:play` tag still follows `edge` for existing servers. No secrets are baked
in. To deploy against a Postgres you already run:

```sh
docker pull ghcr.io/usmhic/skadoosh-play:edge   # or a release, e.g. :0.1.0
docker run -d --name skadoosh -p 8080:8080 --env-file .env \
  --read-only --tmpfs /tmp --restart unless-stopped ghcr.io/usmhic/skadoosh-play:edge
```

To update, pull again, then `docker rm -f skadoosh` and run the same line; the database keeps
everything. Routes use the URL hash (`#/frames/foyer-1`), so links work without rewrites.

### Desktop and mobile

Android and iOS are `apps/play-mobile`, an Expo app with native Google and Apple sign-in around
these web games; `.github/workflows/play-android.yml` sends it to Google Play's internal testing
track. See its README.

For desktops the same web build runs inside Tauri 2 shells (templates). The Rust side is a plain
window with no extra permissions. Icons are generated from `public/brand/icon-512.png`, so they
always match the brand.

| Target                | Local command (in `apps/play`)           | CI                                   |
| --------------------- | ---------------------------------------- | ------------------------------------ |
| macOS, Windows, Linux | `pnpm desktop:dev`, `pnpm desktop:build` | `play-desktop.yml`, manual, unsigned |

Prerequisites are the usual Tauri ones: Rust, plus Xcode (macOS) or WebKitGTK (Linux). Before a
release, add signing: Apple certificates and notarization for macOS and a code-signing
certificate for Windows. The phone app's id is `com.osascloud.skadoosh.play`, next to the main
app's `com.osascloud.skadoosh`.

## Play feel

What the games aim for, from puzzle-design writing and how well-loved short games work:

- **Almost no words.** The gallery is cards, the lobby is pictures. Rules are taught by watching
  them happen: each exhibit replays its change as a sweep of colour when the room opens, and
  again when tapped.
- **Every action answers back at once.** Paint pops in, the palette lifts the chosen colour,
  phones get a light tap of vibration, a wrong check shakes the frame and marks which rows are
  right (a Wordle-style clue, never the answer).
- **Cheap failure, fair hints.** Checks are free, they only cost stars. A hint paints one true
  cell for a few Kudos.
- **A real payoff.** A solve ripples the canvas, throws Supernova stars, names the hidden rule
  and puts "Next room" under your thumb (Enter works too) for the one-more-room loop.
- **Fits any screen.** The home page is just the game cards, two or more to a row. Every game fills the screen without
  scrolling, on phones upright or on their side, tablets and desktops. Frames is laid out at a
  fixed size, one layout for tall screens and one for wide ones, and scaled as a whole to fit
  (`src/components/fit-stage.tsx`); Nova Rush draws to the whole canvas. On a phone held sideways
  the site header steps aside in a game to leave room.
- **Full screen.** The expand button in a game hides everything but the game and stays on from
  room to room; Esc or the button leaves it. On a phone, pressing Play goes full screen by itself.
  Where the browser has the Fullscreen API it is used; iPhone Safari has none for web pages, so
  there the game covers the whole window, keeps clear of the notch and home bar, and a one-time
  tip says how to lose the browser bars too: Share, then Add to Home Screen. The site is set up to
  open from the Home Screen as a full-screen app (`apple-mobile-web-app-capable`, manifest
  `display: fullscreen`).
- **Pacing.** Wings teach one kind of rule at a time, then mix them; the daily room is gentle
  early in the week and hardest on Sunday, and everyone gets the same one to share.

## How Nova Rush works

You are a small star. Slide a finger anywhere (the star follows the drag, so your thumb never hides
it), move the mouse, or use the arrow keys or WASD.

- **Eat smaller, dodge bigger.** Orbs smaller than you are food; red-ringed orbs are bigger and end
  the run. The hitbox is forgiving, so a graze that looks like a miss is a miss.
- **Combos and near misses.** Eating quickly builds a combo up to x8. Passing close to a bigger orb
  is a near miss worth 40 points and a flash of "close!".
- **Supernova.** Grow to the size on the bar and you go supernova: the screen clears in a
  shockwave, you are reborn small in a new galaxy with new colours, and everything moves a little
  faster. Each galaxy cleared earns Supernova stars by how fast you cleared it (3 under 40 s).
- **Power-ups.** A white orb with a symbol holds one of three: a **magnet** pulls food in, a
  **bubble** lets one bigger orb shatter into snacks instead of ending the run, and **slow** halves
  the speed of everything else. Each lasts a few seconds and they combine.
- **Specials.** A **golden** star flees when you get close and pays 150 points and a burst of
  growth. From galaxy 2 **comets** cross the screen after a warning arrow at the edge. From galaxy
  3 a spiky **hunter** steers after you for a while. A full x8 combo sets off **fever**: double
  points for a few seconds.
- **Runs are short.** Most runs last one to three minutes, and "Again" (or Space or Enter)
  restarts at once. Score pays Kudos too: 1 per 600 points, up to 10 a run.

**Feel**, from game-feel writing (hit-stop, screen shake, collection juice) and touch-control
research: a few frames of hit-stop on a supernova and on death, shake that grows with the impact,
eaten orbs burst into sparks that fly into the star, slow motion on death, light phone vibration on
combos, near misses and supernovas, and a starfield with parallax. Shake and slow motion are off
when the system asks for reduced motion. The engine (`packages/nova`) runs at a fixed 120 steps a
second with a seeded random source, so it is tested without a browser; the canvas runner draws with
cached glow sprites at up to 2x pixel density and pauses when the tab is hidden.

## How Pulsar works

You are a pulsar at the centre of the screen. Meteors fall in from every side.

- **Tap to pulse.** A tap sends a ring-shaped shockwave out from the core; any meteor the ring
  touches shatters. Holding charges a bigger wave that reaches about twice as far and breaks a
  boulder in one hit; the dashed ring shows how far it will go.
- **Energy.** The three arcs around the core are energy: a pulse costs one, a full charge costs
  two, and they refill over time and at the end of each wave. Golden meteors spiral in and refill
  energy when broken.
- **Line them up.** Each meteor a wave breaks raises that wave's chain, so one wave through a crowd
  scores far more than many small ones. Waves that break something build a streak multiplier; a
  wave that breaks nothing resets it. Breaking a meteor right next to the core is a clutch save.
- **Meteor kinds.** Rocks break in one hit, boulders take two and split in half, and streaks fly
  fast after a dashed warning line.
- **Waves.** Clear a wave to move on; each one is bigger and a little faster. Three meteors
  reaching the core ends the run. A wave cleared without a hit is a perfect wave for 300 points
  and three Supernova stars.

## How Orbit Hop works

Your comet circles a planet. Tap (or Space) and it leaves the orbit along the line it is moving,
flying straight; the short dashed line off the comet shows where. Fly into another planet's dotted
ring and it catches you in a new orbit.

- **Don't wait too long.** After a couple of seconds an orbit starts to decay: the line turns red
  and shrinks until the comet hits the planet. Missing every planet sends the comet off into space.
- **Aim well.** A hop straight at a planet's middle is a bullseye for 25 more points. Reaching past
  a planet to the one beyond is a skip, worth both planets and a bonus. Stardust on the way pays
  5 each.
- **Keep moving.** Leaving an orbit within a second and a half of being caught keeps a chain going,
  and each link adds a quarter to the points of the next hop.
- **Further up** the comet speeds up, planets shrink, some swing side to side, and rocks drift
  across the gaps.
- **Sectors.** Every 10 planets is a sector, worth Supernova stars by how fast you climbed it
  (3 within 24 seconds).

## How Constellation works

A small field of stars sits on a grid. Draw one line through every star, moving up, down, left or
right, never through a star twice. Press a star to start, swipe to grow the line, swipe back to
undo a step, or press any star on the line to cut it back there.

- **Always solvable.** Each puzzle is made by walking a random path over the grid first; cells the
  walk never reached stay empty. The walk prefers cells with fewer free neighbours, which gives
  winding shapes.
- **Against the clock.** A run starts with 45 seconds. Each solve adds 3 seconds plus a little per
  star (up to 99) and brings a bigger field: 3 by 3, then 3 by 4, 4 by 4 and so on up to 6 by 7.
  The clock stops while a finished constellation shines and gets its name.
- **Points.** 10 per star, up to double for a solve within 8 seconds, and half as much again for a
  clean solve with no undo or restart. Each constellation earns Supernova stars by how quickly it
  was drawn, with more time allowed for bigger ones.

## How Wormhole works

Pull back anywhere on the screen and let go: the comet flies the other way, faster the further you
pulled. Every planet's gravity bends its path, and the wormhole pulls a little too. A dotted line
shows the first part of the flight; it gets shorter on later levels.

- **Five comets a run.** Sinking the comet opens the next level. A miss (into a planet or off into
  space) costs a comet and you try the same level again. A hole in one gives a comet back.
- **Checked levels.** Before a level is played, the engine fires a spread of test shots and keeps
  it only if some go in, not too many, and (from level 2) not the one aimed straight at the
  wormhole. Stardust sits on one of the winning paths.
- **Further in,** levels get more planets, up to four, and from level 6 some planets circle.
- **Points.** 100 a level, a fifth more for each level further in, double for a hole in one;
  stardust pays 25. Stars per level: 3 for one shot, 2 for two, 1 after that.

## How Frames works

Each room hangs three exhibits: a 5×5 picture before and after one hidden rule. The player paints
the fourth picture's "after". The engine (`packages/frames`) is pure TypeScript with no DOM, so
the web app, the Tauri shells and any future native client play the same rooms.

- **Rules** (`rules.ts`): 14 families such as gravity, mirror, rotate, fold, swap, recolor,
  wrap-around shift, grow, erase, lonely cells fade, fill row or column, invert, and chains of two.
  Rules are plain JSON, so rooms can be saved and shared.
- **Fair rooms** (`generator.ts`): `validateRoom` rejects a room when an exhibit doesn't change,
  when two pictures repeat, or when any other rule (or chain of two, for duet rooms) explains all
  three exhibits but paints the fourth frame differently. Every hand-made, generated and daily
  room passes this check, and the tests prove it.
- **Rooms** (`rooms.ts`): the hand-hung Foyer (6 rooms), four generated wings of 8 rooms from
  Gentle to Duet, and a daily room seeded by the date. Monday is gentle and Sunday is a duet.
  Seeds include `GENERATOR_VERSION`; bump it when generation changes so saved progress never
  points at a different picture.
- **Level maker**: `buildRoom({ id, rule, inputs })` turns a creator's four pictures and a rule
  into a room, and `validateRoom` explains anything unfair. This is the base for creator rooms.

## Kudos and Supernova stars

`packages/play-core` keeps one progress record per device (`localStorage` key `skaddosh.play.v1`)
shared by every game in the gallery.

|                    | Value                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Starter grant      | 25 Hot Kudos, the same as the account signup grant                                               |
| Stars per room     | 3 for a first-check solve with no hints, 2 within three checks and at most one hint, 1 otherwise |
| Kudos per new star | 2, paid once per star, so replays pay only for improvement                                       |
| Daily room         | 5 Kudos, plus a streak bonus of 1 per day of streak (up to 7)                                    |
| Hint               | Costs 2 Kudos and paints one wrong cell correctly                                                |
| Supernova          | When every room in a wing holds three stars, the wing goes supernova for 25 Kudos, once          |
| Nova Rush run      | 1 Kudos per 600 points, up to 10 a run, plus 2 per new Supernova star from galaxies cleared      |
| Pulsar run         | 1 Kudos per 600 points, up to 10 a run, plus 2 per new Supernova star from waves cleared         |
| Orbit Hop run      | 1 Kudos per 600 points, up to 10 a run, plus 2 per new Supernova star from sectors climbed       |
| Constellation run  | 1 Kudos per 600 points, up to 10 a run, plus 2 per new Supernova star from constellations drawn  |
| Wormhole run       | 1 Kudos per 600 points, up to 10 a run, plus 2 per new Supernova star from levels cleared        |
| Action supernova   | Three-star stages 1 to 5 (then 6 to 10, and so on) of an action game for 25 Kudos, once each     |

**Play Kudos are local.** They look and behave like Hot Kudos (docs/kudos.md), and every change
writes a ledger row, but they never touch the account wallet. Connecting them to real Kudos must
go through `packages/api/src/lib/kudos-ledger.ts` inside a transaction, as `AGENTS.md` requires.

**Supernova stars** are new with the play app. Nothing in the main app used the name before, so
the design here is a proposal: the four-point star from the skadoosh mark, filled with the brand
gradient, earned per room and turned into a supernova when a wing is full.

## Ranks

`packages/play-core/src/rank.ts` works the player's rank out of the same progress record, so it
can never drift from it. Every cleared stage is a star whose type comes from its best stars:

| Star type  | Earned by                         | Rank points |
| ---------- | --------------------------------- | ----------- |
| Red dwarf  | Clearing a stage with one star    | 5           |
| Yellow sun | Clearing a stage with two stars   | 15          |
| Blue giant | Clearing a stage with three stars | 30          |
| Supernova  | Three-starring a group of stages  | 100         |

Each game's best score adds its square root, so every game's scale counts about the same. The
ladder runs Stardust, Comet, Moon, Planet, Sun, Nova, Neutron star, Quasar, Black hole. From Moon
up a rank asks for stars of a type as well as points (Moon one blue giant, Nova one supernova,
Black hole twelve), so grinding one easy stage can't carry a player up.

The header shows the rank; tapping it opens `#/rank` with the progress bar, the stars by type,
the bests and the ladder. A run or a solve that moves the player up shows "New rank" on its
result. There are no accounts yet: `LeaderboardSource` is the interface a server-backed board
will implement, `rankEntry` builds the row a player would submit, and `localLeaderboard` is the
device-only version.

## The gallery

Games show the most recently opened first (`openedAt` in the progress record); games never
opened keep their order after them. The category chips filter the grid, and every visit starts
on All.

## Adding a game

1. Put its rules in a new package (`packages/<game>`), pure TypeScript with tests.
2. Add a `GameInfo` entry in `src/games.ts` with `status: "live"`.
3. Add its routes in `src/app.tsx` and its pages under `src/games/<game>`.
4. Record solves with `usePlay().solve({ gameId, roomId, checks, hints, group })` so Kudos,
   stars, streaks and supernovas work the same as in Frames. A score game records each run with
   `usePlay().finishRun({ gameId, score, galaxy, clears })`, as Nova Rush does.
