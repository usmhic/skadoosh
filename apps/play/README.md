# skaddosh play

A gallery of small puzzle games, starting with **Frames**: every puzzle is a tiny painting with a
hidden rule. No account, no server. Progress, Kudos and stars stay on the player's device.

```
apps/play                 Vite + React 19 + Tailwind 4 static web app (this folder)
  src/pages               The games gallery
  src/games/frames        Frames: lobby, rooms, canvas
  src/games.ts            The game registry: add a game here
  src-tauri               Tauri 2 shell: macOS, Windows, Android, iOS (template)
  Dockerfile, nginx.conf  Static image on unprivileged nginx, port 8080
  compose.yaml            Run the image on its own
packages/frames           Frames engine: rules, fair-room checker, generator, rooms, daily room
packages/play-core        Shared progress: play Kudos, Supernova stars, streaks, storage
```

## Run it

From the repository root:

```bash
pnpm install
pnpm play:dev          # http://localhost:5180
pnpm play:test         # engine, progress and app tests
pnpm play:build        # static build in apps/play/dist
```

No `.env` is needed: the play app has no backend and reads no secrets.

### Docker

```bash
docker compose -f apps/play/compose.yaml up --build    # http://localhost:8080
# or
docker build -f apps/play/Dockerfile -t skaddosh-play .
docker run --rm -p 8080:8080 --read-only --tmpfs /tmp skaddosh-play
```

The image serves the static build with a strict Content Security Policy and a `/healthz`
endpoint. CI (`.github/workflows/play-ci.yml`) builds and smoke-tests it on every change.
Every push to `main` that touches the games runs `.github/workflows/play-deploy.yml`, which
publishes the image as `ghcr.io/usmhic/skadoosh` on the `play` tags: `play`, `play-<full SHA>`
and `play-sha-<short>` (it can also be run by hand from the Actions tab). The web app uses
the same image name with its own `sha-*`, `dev`, `ci`, `staging` and `production` tags, so
the two never overwrite each other. The image needs no env vars. To deploy:

```sh
docker pull ghcr.io/usmhic/skadoosh:play
docker run -d -p 8080:8080 --read-only --tmpfs /tmp ghcr.io/usmhic/skadoosh:play
```

Routes use the URL hash
(`#/frames/foyer-1`), so any static host works without rewrites.

### Desktop and mobile (templates)

The same web build runs inside Tauri 2 shells. The Rust side is a plain window with no extra
permissions. Icons are generated from `public/brand/icon-512.png`, so they always match the brand.

| Target                | Local command (in `apps/play`)                 | CI                                                            |
| --------------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| macOS, Windows, Linux | `pnpm desktop:dev`, `pnpm desktop:build`       | `play-desktop.yml`, manual, unsigned                          |
| Android               | `pnpm android:init`, then `pnpm android:build` | `play-mobile.yml`, manual, debug APK                          |
| iOS                   | `pnpm ios:init`, then `pnpm ios:build`         | `play-mobile.yml`, needs `PLAY_IOS_ENABLED` and Apple secrets |

Prerequisites are the usual Tauri ones: Rust, plus Xcode (macOS and iOS), the Android SDK and
NDK with Java 17 (Android), or WebKitGTK (Linux). Before a store release, add signing:
Apple certificates and notarization for macOS, a code-signing certificate for Windows, an upload
keystore for Android, and an Apple team for iOS. The bundle identifier is
`com.osascloud.skadoosh.play`, next to the main app's `com.osascloud.skadoosh`.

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
- **Full screen.** The button in a room hides everything but the puzzle and stays on from room
  to room; Esc or the button leaves it.
- **Pacing.** Wings teach one kind of rule at a time, then mix them; the daily room is gentle
  early in the week and hardest on Sunday, and everyone gets the same one to share.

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

**Play Kudos are local.** They look and behave like Hot Kudos (docs/KUDOS.md), and every change
writes a ledger row, but they never touch the account wallet. Connecting them to real Kudos must
go through `packages/api/src/lib/kudos-ledger.ts` inside a transaction, as `AGENTS.md` requires.

**Supernova stars** are new with the play app. Nothing in the main app used the name before, so
the design here is a proposal: the four-point star from the skaddosh mark, filled with the brand
gradient, earned per room and turned into a supernova when a wing is full.

## Adding a game

1. Put its rules in a new package (`packages/<game>`), pure TypeScript with tests.
2. Add a `GameInfo` entry in `src/games.ts` with `status: "live"`.
3. Add its routes in `src/app.tsx` and its pages under `src/games/<game>`.
4. Record solves with `usePlay().solve({ gameId, roomId, checks, hints, group })` so Kudos,
   stars, streaks and supernovas work the same as in Frames.
