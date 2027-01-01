# skadoosh play

The games. Anyone can play at once as a guest: on the first visit they pick a name and a country,
and their Kudos, stars and bests stay on their device. Signing in with Google or Apple keeps the
same name and runs and saves progress on the server, so it follows them to another device.
Finished runs go to a world leaderboard in Postgres, served with the games by `apps/play-server`
in one image.

```
apps/play
  src/pages               Gallery, rank page and world leaderboard
  src/games/<game>        One folder per game: its pages, art and cover
  src/games/shared        What games share: the frame, level maps, lessons, canvas loop
  src/games/registry.ts   The game list: add a game here
  src/lib/guest.ts        The player: guest, sign-in, progress sync and the leaderboard API
  src/site-page.tsx       The website's landing page, rendered to plain HTML
  site                    What builds the website: the landing page and the games with no server
  src-tauri               Tauri 2 shell for macOS and Windows (template)
  Dockerfile              node:24-alpine image, port 8080, settings from the environment
  compose.yaml            The image with its own Postgres
  .env.example            Every setting, explained
```

## Run it

From the repository root, with a Postgres to point at:

```bash
pnpm install
cp apps/play/.env.example apps/play-server/.env   # set DATABASE_URL
pnpm serve        # the server on http://localhost:8080
pnpm dev          # the games on http://localhost:5180, /api sent to the server
pnpm build        # static build in apps/play/dist
```

Without the server the games still play, and the leaderboard says it can't be reached.

## The website

<https://usmhic.github.io/skadoosh/> is a static build: a landing page, and the games under `play/`.

```bash
pnpm site --serve   # builds apps/play/dist-site and serves it on http://localhost:4173
```

It builds the games with `VITE_SERVER=off`: no request ever leaves the page, nobody is asked for a
name, and the leaderboard and sign-in are hidden. Progress stays in the browser.
`.github/workflows/pages.yml` publishes it when `main` changes. The folder also works on any other
static host; set `SITE_URL` when building so link previews carry the right address. After changing
the top of the landing page, redraw the preview picture as `site/share.mjs` explains.

## Players and the leaderboard

- **Guests:** a name (2 to 20 letters or digits) and a country, guessed from the browser's
  language and changeable. No sign-up: the server makes an anonymous user and keeps it in a
  cookie. "New guest" on the rank page removes the guest and their runs.
- **Google and Apple:** each button shows only when its keys are set. Signing in moves the guest's
  runs, name and rank to the account. When a device and the server disagree, the copy with more
  rank points wins. The leaderboard only ever shows the chosen name. "Delete account" removes the
  account, its runs and its saved progress.
- **Boards:** all games by rank points, or one game by best score; the whole world or one
  country; today, this week or all time.
- **Limits:** scores, levels and rank points have ceilings, rank points can only grow by a set
  step per run, a player can post one run every 2 seconds, and one address can make 30 guests an
  hour.
- **Data:** on every start the server creates the database if it's missing, then applies any new
  migration from `apps/play-server/drizzle` under a lock. After changing `src/schema.ts`, run
  `pnpm --filter @skaddosh/play-server db:generate` and commit the new file; CI fails if the
  schema and the migrations disagree.

## Settings

Everything is read from the environment; [`.env.example`](.env.example) explains each one. Only
`DATABASE_URL` is needed to start; production also needs `AUTH_SECRET` and `PUBLIC_URL`.

| Variable                                   | What it is                                                       |
| ------------------------------------------ | ---------------------------------------------------------------- |
| `DATABASE_URL`                             | Postgres connection string                                       |
| `AUTH_SECRET`                              | 32+ random characters that sign sessions                         |
| `PUBLIC_URL`                               | The address players open, like `https://games.example.com`       |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in (optional)                                        |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`   | Apple sign-in (optional)                                         |
| `TRUSTED_ORIGINS`                          | More origins allowed to sign in, comma separated (optional)      |
| `PORT`                                     | Port the server listens on (default 8080)                        |
| `POSTGRES_PASSWORD`, `PLAY_PORT`           | `compose.yaml` only: the bundled Postgres and the published port |

[docs/deployment.md](../../docs/deployment.md) covers the image and running it on a server.

## Desktop

The same web build runs inside Tauri 2 (a template). In `apps/play`, `pnpm desktop:dev` opens it
and `pnpm desktop:build` packages it; `play-desktop.yml` builds unsigned installers by hand. You
need Rust, plus Xcode (macOS) or WebKitGTK (Linux). Add signing before a release.

## Stars, Kudos and ranks

`packages/play-core` keeps one progress record per device (`localStorage` key `skaddosh.play.v1`).

- **Stars:** each level or shift earns up to three. Five in a row with three stars go supernova.
- **Kudos** are points, not money: 25 to start, 2 per new star, up to 10 for a run's score, and a
  bonus for achievements and supernovas. Every change writes a ledger row.
- **Kudos in a wallet:** builds set up with a Kudos token (`VITE_KUDOS_TOKEN`) let players keep
  their Kudos as a token in their own wallet, from their rank page. See
  [packages/kudos](../../packages/kudos/README.md).
- **Ranks** come from stars and each game's best score, from Stardust up to Black hole. Higher
  ranks also ask for better stars, so repeating one easy level can't carry a player up.

## Adding a game

1. Put its rules in `packages/<game>`, pure TypeScript with tests, and add its `package.json` to
   the `Dockerfile` (`node scripts/check-docker-manifests.mjs` tells you if you forget).
2. Add it to `packages/play-core/src/catalogue.ts`.
3. Add a folder under `src/games/<game>` that exports a `GameModule`, and list it in
   `src/games/registry.ts`.
4. Record each run with `usePlay().finishRun({ gameId, score, galaxy, clears })`, so Kudos, stars
   and the leaderboard work like the others.
5. If it teaches something, write its chapters and sources in `packages/fields`.
6. A quick arcade game (one input, a run under a minute) can skip the page and the start screen:
   give `QuickPage` in `src/games/shared/quick-page.tsx` a canvas runner, as Switchback does.
