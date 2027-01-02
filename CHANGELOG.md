# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Breaking

- skadoosh is now only its six learning games: Night Flock, Parrot School, Lost & Found, Foggy
  Valley, Hunch and Conveyor Panic. The older games are gone from the gallery and their links show
  "This page isn't in the gallery". Players keep their Kudos, stars, rank and leaderboard runs.
- Removed the creator platform (web app, phone app, API, database package and contracts), its
  `skadoosh-web` image, the Osas Cloud layout and CLI, and the games' phone app. The code stays in
  the Git history, up to commit `ec61a72`.
- `docker compose up` no longer starts the web app or file storage; the `cache` profile and
  `compose.scale.yml` are gone. The games keep their database, `skadoosh_play`.
- The play server no longer reads `APP_SCHEME` and `APPLE_APP_BUNDLE_IDENTIFIER`, which only the
  phone app needed. Leaving them set does no harm.

### Added

- Three quick games, first in the gallery on a new Quick shelf: Switchback (tap to switch lanes),
  Star Jar (slide to catch stars) and Puff (hold to blow up a balloon). Nothing to learn or set up,
  under a minute a run, and they pay Kudos, stars and badges like the others. Their rules are in
  `packages/switchback`, `packages/starjar` and `packages/puff`.
- The quick games look and feel richer: Switchback runs on a neon road to a striped sun with a
  new colour scheme each level, Star Jar has an aurora and a moon and its jar fills with the stars
  you catch, and Puff is set at a fair at sunset with a pump, shaded balloons and confetti. New
  sounds for hops, gems, catches, pops and crashes, and a camera kick on big moments.
- Kudos in players' own wallets: a `KudosPoints` token contract (`packages/kudos`, Foundry, tested
  in CI) and a wallet card on the rank page that connects a browser wallet and adds the Kudos
  earned in play. Players claim their own Kudos, up to a daily limit, and can't send or sell them,
  so the site needs no server. Off until a build sets `VITE_KUDOS_TOKEN`.
- A website, <https://usmhic.github.io/skadoosh/>: a landing page and all six games, playable with no
  account and no server. `pnpm site` builds it for any static host.

### Changed

- skadoosh is now licensed under the AGPL-3.0-or-later instead of MIT, with a paid commercial licence for
  those who need to keep their changes private. Copies already obtained under MIT stay under MIT. See
  [LICENSING.md](LICENSING.md). Contributors accept a short [agreement](CLA.md).
- The "Full house" achievement now asks for six games. "Regular", which needed the old daily room,
  can no longer be earned; players who have it keep its Kudos.
- `pnpm dev` and `pnpm serve` start the games and their server (they were `play:dev` and
  `play:serve`).

The entries below were written before this cleanup and describe parts that are gone.

### Added

- A single `CI` workflow for every pull request and push to `main`: Prettier, ESLint, type checks,
  tests against Postgres, builds, both Expo bundles, both Docker images with smoke tests, and the
  compose stack. ESLint (`eslint.config.mjs`) and Prettier (`.prettierrc.json`) are new, with
  `pnpm lint`, `pnpm format:check` and `pnpm typecheck`.
- `examples/trpc-client` and `examples/play-api`, run by CI against the Docker images.
- `docker.yml` publishes both images to GHCR after CI passes on `main` (`main`, `sha-<short>`) and
  on release tags (`X.Y.Z`, `X.Y`, `latest`); `screenshots.yml` refreshes the README screenshots.
- A README for each app and for the main packages, and `packages/README.md` listing every package.
- `docs/scaling.md`: where each piece should be hosted, growth stages with their triggers, costs
  to start small, and which supporting services were added, put off or left out (RabbitMQ,
  Kubernetes and others), with why.
- `compose.scale.yml`: two web replicas behind a Caddy load balancer, sharing a Valkey cache.
- `REDIS_URL` (optional): Valkey or Redis that every web replica shares, so per-account rate
  limits hold across replicas. Without it, or if it can't be reached, each replica keeps its own
  limits as before. Add the empty `REDIS_URL=` line to an existing `.env` so
  `scripts/check-env.mjs` keeps passing.
- `docs/tutorial/`: five short quests that teach the system hands-on.
- Compose profiles `cache` (Valkey) and `backup` (a daily `pg_dump` of both databases, one
  custom-format file per weekday); `docs/deployment.md` explains how to restore one.
- A `Docs links` CI job: lychee checks every link and `#anchor` between the Markdown files.
- `.github/copilot-instructions.md`, pointing GitHub Copilot to `AGENTS.md`.
- More README screenshots: Parrot School and Frames, a creator's portfolio, and the games on a
  phone. The README now opens with the tagline "Gaming platform for players and communities",
  says plainly that the project is open source, and splits the features into players and
  communities.
- `CLAUDE.md`, and an `AGENTS.md` with the workflow, where to make common changes and the code
  style; `CONTRIBUTING.md` explains how to use AI coding tools here.
- `MINIO_PUBLIC_URL`: where browsers load uploads from when it differs from `MINIO_ENDPOINT`.
- `docs/configuration.md`, `docs/deployment.md` and a rewritten `docs/development.md`.
- `@skaddosh/api` exports `RouterInputs` and `RouterOutputs`.
- **Night Flock**, a new puzzle game on the web and in the phone app, and the first game that
  secretly teaches a field: statistics and statistical machine learning. Plant fence posts so the
  white sheep stand on one side and the dark ones on the other, then close the gate: a new flock
  comes in at night and the fence is judged on them. Four chapters of five meadows bring straight
  fences, sheep that wander, curved meadows and fog. Each chapter ends in a Field Report that names
  what the player was doing (training a classifier, overfitting, bias and variance, sample size),
  replays their night as data points, and asks one question that comes back days later.
- **Parrot School**, a new puzzle game that secretly teaches how language models write. Pip the
  parrot says, word by word, what it has most often heard next; choose which cards to read it, and
  how often, so it says the line asked for. Four chapters of five lessons: next-word prediction,
  a two-word context window, temperature (one lesson sets it per task: calm for a sum, bold for a
  song) and word pieces that build words Pip never heard whole. Field Reports cite Google's LLM
  course, Claude's context-window docs and Hugging Face on decoding and tokenizers.
- **Lost & Found**, a new puzzle game that secretly teaches how AI finds meaning. In a lost property
  office alike things sit close together on a floor map: shelve new arrivals by what they are like,
  walk the map by steps that mean something (king, minus man, plus woman), send out a search lamp
  for exactly what a visitor asked, and hand a clerk the notes it needs to answer a question.
  Chapters cover embeddings, vector arithmetic, nearest-neighbour search with precision and recall,
  and retrieval-augmented generation, with sourced Field Reports.
- **Foggy Valley**, a new puzzle game that secretly teaches how models learn. A hiker lost in fog
  can only feel the slope; pick the stride (the learning rate), a run-up (momentum) and, in the last
  chapter, how many data points to feel each step (batch size) to reach the village before night.
  Chapters cover gradient descent, local minima and momentum, a long narrow valley in two
  directions, and fitting a line to data with stochastic gradient descent.
- **Hunch**, a new puzzle game that secretly teaches thinking in odds. A jar is picked in secret
  and a few beads drawn; slide your guess for how likely it was a particular jar, then see the
  answer as counts out of 100 or 1,000. Chapters cover Bayes' rule, base rates, piling up evidence,
  and real alarms: a screening test, a spam word and an AI-text detector, using the published
  figures from Gigerenzer and Edwards (BMJ, 2003) and OpenAI's withdrawn classifier.
- `apps/play/src/games/shared/lesson-kit.tsx`: the map with field notes and the result sheet that
  the lesson-by-lesson learning games share.
- `packages/fields`: what each game teaches, chapter by chapter, with every report line's sources,
  and when a recall question comes back (after 1, 3, 7 and 21 days).
- **Bloom**, a new puzzle game on the web and in the phone app: swap flowers to line up three, and
  every flower you clear waters the soil under it. Green the whole bed within the moves across 40
  levels on a winding garden map, with powers from lines of four and five, roots and weeds to beat,
  three stars a level and haptics on the phone.
- **Fizz**, a new puzzle game on the web and in the phone app: tap two or more touching bottles of
  one flavour to pour them. Pour six at once for a cork that blasts its row and column, nine for a
  fountain that pours its whole flavour, and set two off side by side for a bigger blast. Melt ice,
  break crates and fill each flavour's order within the moves across 40 levels.
- **Crab Rally**, a new action game on the web: two crabs volley a beach ball over the sand. Where
  the ball meets your shell sets its angle, and moving as you hit curves it. Work up a ladder of
  beaches with rock pools, wind and gulls against a sharper crab each time, or play a friend on one
  keyboard or one tablet.
- **Sushi Slide**, a new puzzle game for phones only: plates ride a looping belt, so drag a whole
  row or column and the plate pushed off one end comes back on the other. Line up three of a kind
  to serve them; four leaves wasabi that serves the plates around it, five a gold plate that serves
  its whole kind. Wipe soy spills and free plates pinned by chopsticks, which lock their row and
  column, across 40 levels, with a tick under the finger for every cell the line moves.
- **Stitch**, a new puzzle game for phones only: drag a thread through touching beads of one
  colour and let go to sew them off. Bring the thread back round to a bead already on it to close
  a loop and every bead of that colour comes off; six or more leave a needle that takes its whole
  row. Mend tears and loosen sewn-on buttons across 40 levels, with a tick for every bead threaded.
- **Native phone app screens**: a welcome with guest name and country, a home of games made for the
  phone, a level map, and a rank page with the leaderboard and sign-in. Web games open inside the
  app and share the same progress.
- `packages/design`: one set of colours, type and spacing for the web and the phone app, with the
  web's CSS generated from it. `packages/play-core` now holds the one list of games, with where
  each is available. The level map, end sheet and other level parts are shared by both puzzles.

- **Achievements** in skadoosh play: badges for milestones across the gallery and for each game,
  worth 10 Kudos each, on a shelf on the rank page and shown at the end of the round that earns them.
- **Conveyor Panic**, a new action game: swing the points so each crate drops into the chute of its
  colour, with more chutes, more speed and self-swinging points every shift.
- **Last Drop**, a new action game: hold to pour and let go so the drink settles on the line, allowing
  for the stream still falling and the foam on fizzy drinks, across glasses of different shapes.
- **Bluff Club**, a new brain game: liar's dice against three regulars with their own habits. Bid
  on the dice under every cup, ones wild, or call the last bid a lie; tables grow sharper.
- **Sign in with Google or Apple** in skadoosh play, with guest play kept as the default. A guest
  who signs in keeps their name, runs and rank; signed-in progress is saved on the server and
  follows the player to other devices. Each button shows only when its keys are set.
- **skadoosh phone app** (`apps/play-mobile`, Expo): the games on Android and iOS with guest play
  and native Google and Apple sign-in, and a workflow that builds a signed App Bundle and uploads
  it to Google Play's internal testing track.
- `apps/play-server`: the games' server in TypeScript, with Better Auth for guests and sign-in,
  Postgres through Drizzle. On start it creates the database if it's missing and applies new
  migrations in order under a lock, and CI checks that the schema and migrations match. `apps/play/.env.example`
  explains every setting, and `compose.yaml` now brings its own Postgres.

- **World leaderboard** in skadoosh play: the first visit asks for a guest name and a country (guessed
  from the browser's language, no lookup). Finished runs go to a small Node server with SQLite in the
  same image, and a new leaderboard page filters by game, country and today, this week or all time.
  The rank page can change the name or start over as a new guest. The image now keeps its data in
  `/data`, so run it with a volume (`-v skadoosh-data:/data`).
- Small platform icons on each game card: web is live, iOS, Android, macOS and Windows come later.

- **Ranks** in skadoosh play: cleared stages become red dwarfs, yellow suns and blue giants by their
  stars, three-starred groups go supernova, and rank points from star types and best scores climb a
  ladder from Stardust to Black hole. The higher ranks also ask for stars of a type. Shown in the
  header and on a small rank page; stored on the device, with a `LeaderboardSource` interface ready
  for a shared board later.
- Action games now go supernova too: three-star five stages in a row for a 25 Kudos bonus.
- **Wormhole** in skadoosh play: an original aiming puzzle. Pull back and let go to fling a comet
  past planets whose gravity bends its path into a wormhole. Five comets a run, a hole in one
  gives one back, and every level is checked to be winnable before it is played. Engine in
  `packages/wormhole` with tests.

- **Constellation** in skadoosh play: an original quick puzzle. Draw one line through every star
  on a small grid, against the clock; each solve adds time and brings a bigger field. Puzzles are
  generated from a random path, so every one has a solution. Engine in `packages/constellation`
  with tests.

- **Orbit Hop** in skadoosh play: an original one-tap action game. Tap to fling a comet off its
  orbit and into the pull of the next planet before the orbit decays; bullseyes, skips, stardust
  and quick-hop chains score more, and every 10 planets is a sector worth Supernova stars. Engine
  in `packages/orbit` with tests. A shared canvas loop (`src/games/shared/arcade-runner.ts`)
  carries the effects every action game uses.
- The gallery shows the games as a grid of cards that scrolls when there are more than fit.

- **Pulsar** in skadoosh play: an original one-tap action game. You are a pulsar at the heart of a
  galaxy; tap to send shockwaves that shatter incoming meteors, hold to reach further, and line
  them up for big chains. Waves of rocks, boulders, streaks and golden meteors; Kudos and
  Supernova stars per wave cleared. Engine in `packages/pulsar` with tests.
- Gallery categories: All, Action and Puzzle.
- Nova Rush power-ups (magnet, bubble, slow), golden stars, comets, hunters and fever.
- Full screen on iPhone: the game covers the whole window with safe-area insets, a tip explains
  Add to Home Screen, and the site opens from the Home Screen as a full-screen app.

- **Nova Rush** in skadoosh play, now first in the gallery: a one-thumb action game. Steer a star by
  dragging anywhere, with the mouse or with the keys, swallow smaller orbs, dodge bigger ones, and
  grow until you go supernova and are reborn in a faster galaxy. Near misses, combos and supernovas
  earn points, Kudos and Supernova stars. Engine in `packages/nova` with tests; `play-core` gains
  `recordRun` for score-based Kudos and best scores.
- **skadoosh play** ([apps/play/README.md](apps/play/README.md)): a gallery of small puzzle games
  with no sign-in, starting with **Frames**. Each room hangs three before-and-after pictures with a
  hidden rule, and the player paints the fourth. The Frames engine (`packages/frames`) has 14 rule
  families, a fairness check that rejects rooms another rule could explain, a seeded generator, a
  hand-hung Foyer, four generated wings and a daily room. `packages/play-core` adds play Kudos
  (local to the device, with a ledger), Supernova stars, wing supernovas and daily streaks. Ships as
  a static Docker image (`apps/play/Dockerfile`, `pnpm play:docker`) with CI in `play-ci.yml`, and
  Tauri 2 templates for macOS, Windows, Android and iOS (`play-desktop.yml`, `play-mobile.yml`).
  Business plan in docs/frames-business-plan.md.
- **Travel collections** (docs/travel.md): gallery collections of places in the
  order they happened, each with up to 12 photos, captions, and a story. They're shown on a Leaflet
  map with photo pins, the journey drawn between places, and a photo lightbox. Place search and
  journey lines come from OpenRouteService through a server-side client with a journey cache and
  rate limits. Without a key, collections still work with straight lines. They appear at `/travel`,
  in an Explore strip, on a Travel tab on profiles, under "Places behind this work" on projects, in
  Studio, and in the app's Travel tab. Migrations `0003_trips`, `0004_travel_collections`, and
  `0005_drop_itinerary_fields`.
- A complete redesign:

  - A new identity built from the brand mark: paper with violet ink, the violet → coral → amber
    gradient, Bricolage Grotesque for display, pill buttons, and soft depth.
  - A landing page for visitors, with the gallery at `/explore`.
  - A new header with ⌘K command-palette search, a Create menu, and an account menu that holds
    language and theme.
  - A floating mobile tab bar, a site footer, and redesigned auth pages with a brand panel.
  - Consistent widths and headings across Explore, Read, Studio, and project pages.

- Gallery and ownership release (docs/research.md): appreciation, backing,
  licensing, and contribution are now four distinct, clearly explained ways to support work, and
  Kudos never grant ownership.
- Licences: Personal, Commercial, and Exclusive tiers priced in Kudos, versioned plain-language
  terms, a 10% platform fee, and public certificates at `/licenses/:code` that check their own hash.
- Contributor agreements: invite or offer to contribute, with two-sided consent, credit, optional
  income splits (up to 90% in total), and co-ownership flags. Agreement text is snapshotted and hashed.
- Identity verification with Veriff (hosted flow, HMAC-verified webhook at `/api/identity/veriff`)
  and a development-only mock. Only the status and issuing country are stored. Publishing,
  selling licences, commercial purchases, and revenue splits require it when it's configured.
- `packages/contracts`: a closed-loop `KudosToken` ERC-20 and a hash-only `CreativeRegistry` for
  Base, with Foundry tests and fuzzing, Slither, an idempotent CREATE2 deploy script,
  `contracts-ci.yml`, and an environment-protected `contracts-deploy.yml`.
- An optional on-chain bridge: link a wallet, send Kudos to it or bring them back with a permit,
  and attestations for works, contributions, and licences. Everything goes through an idempotent
  `chain_operation` queue with a `POST /api/chain/reconcile` cron route, and is limited to
  `CHAIN_ALLOWED_COUNTRIES`.
- New visual identity (paper and ink, Instrument Serif, Newsreader, Geist, and a new mark), a
  masonry Explore gallery with medium chips and generated covers, redesigned project pages with a
  support card, gallery profiles with "Contributes to", `/how-it-works`, `/welcome` onboarding, and
  Studio licensing, collaborator panels, and a "Needs you" inbox.
- Mobile: Explore gallery, project pages (give Kudos, buy licences, contributors), Kudos, and
  Verify screens, plus the new palette.
- Migration `0002_creative_ownership` (verification, wallets, licences, contributors, chain
  operations, mediums) with seed data, docs/chain.md, and
  docs/identity.md.
- Logged web CI checks, pinned CI Node versions, corrected dev/release documentation, and a dated repository review/cleanup record. Scheduled dependency version PRs are paused.

### Changed

- **Conveyor Panic** now secretly teaches decision trees. Crates are big or small, heavy or light,
  red or blue, fragile or sturdy, and each bay's plate shows the traits it takes. Every point asks
  one question (tap it to change which), crates go right for yes and left for no, and the belt runs
  once the points are set. Four chapters of three shifts: one question, branches where each side
  asks its own question, deeper trees with bays that come early, and traits that make no
  difference. Each chapter ends in a Field Report (splits, depth, feature importance, noise) drawn
  from the tree that sorted the shift, with sources and a question that comes back days later. "Show
  the maths" writes the questions and rules out in words. Its notes use the new key
  `conveyor-trees`.
- Field notes are one shared component, used by Night Flock and Conveyor Panic.
- **Branches:** `main` is the only long-lived branch; work branches merge into it through pull
  requests. Every workflow that followed `dev` (Osas Cloud staging, releases, contracts, mobile builds, Dependabot) now
  follows `main`, and release tags must be on `main`.
- **Image names:** the images are `ghcr.io/usmhic/skadoosh-web` and
  `ghcr.io/usmhic/skadoosh-play` (was `ghcr.io/usmhic/skadoosh:play`, which still gets each `main`
  build for now). The web image is about 320 MB instead of 2.5 GB: it installs only what the web
  app needs, and runs bundled migrate and seed scripts instead of shipping the workspace's
  `node_modules`. The play image no longer runs the tests while building, since CI runs them first.
- `apps/play/.env.example` and `apps/play-mobile/.env.example` follow the root template's layout,
  with grouped sections and working local defaults.
- `pnpm lint` now runs ESLint; the TypeScript check is `pnpm typecheck` (each package's `lint`
  script is now `typecheck`).
- `docker compose up --build` works on a clean clone with no `.env`, starts the games too, and
  uses SeaweedFS for S3 storage because the `minio/minio` image is no longer published on Docker
  Hub. The `MINIO_*` variables keep their names and work with any S3-compatible service.
- The repository is formatted with Prettier (single quotes, width 100); `.git-blame-ignore-revs`
  hides that commit from blame.
- Long-form docs live in `docs/` with lowercase names (`ARCHITECTURE.md` is now
  `docs/architecture.md`, and so on).
- **The leaderboard moved from SQLite to Postgres.** The image reads `DATABASE_URL`, `AUTH_SECRET`
  and `PUBLIC_URL` from the environment and no longer uses a `/data` volume. Runs from the SQLite
  leaderboard aren't carried over; guests keep their name and country on their device.

- The gallery shows the most recently opened games first, and every visit starts on All.

- The games gallery now spells its brand **skadoosh** everywhere players see it (page title, wordmark,
  PWA manifest, desktop and mobile app names, Docker image tag in the docs). Package names and
  browser storage keys keep `skaddosh`, so saved progress stays.
- Trips became travel collections: skaddosh is a gallery, not an itinerary planner. Days, stay
  times, place types, best-order optimisation, and GPX export were removed, and `/trips` redirects
  to `/travel`.
- Circles became **mediums**. `/circles` URLs redirect to the matching Explore filter.
- Licence income and contributor shares go through `distributeProjectIncome` and `payCreatorSide`.

- Creator-platform direction and Kudos economy: product spec (`docs/product.md`) and Kudos spec
  (`docs/kudos.md`).
- Hot/Cold Kudos: giving to pieces and projects (Kudos now reach the creator), backing projects
  in Idea or Making with stage weights, milestone-based releases, capped returns to backers,
  48-hour change of heart, cancel-and-thaw, and a weekly allowance.
- Append-only `kudos_ledger` with a wallet page (`/kudos`) showing balances, backings, and history.
  Purchases, unlocks, comments, and signups are recorded too.
- Public project pages (`/projects/:id`) with stage track, milestones, process log, open roles
  ("raise your hand" to the creator's inbox), backers wall with backer numbers, and a
  "Made by humans" AI-use disclosure.
- Discover modes (For you, Following, Rising, Seeking backers, Open collabs, New voices), craft
  Circles (`/circles`), follows, and reputation signals on profiles, plus a "Believes in" tab.
- Studio: pitch, backing terms, milestone planning and delivery, stage changes, process updates,
  open roles, and originality confirmation (required to publish a project). AI-use disclosure for
  pieces.
- Migration `0001_kudos_economy`, demo projects in the seed, unit tests for the economy rules
  (`pnpm test`, also run in CI), and a mobile tab bar for the web app.

- Shared engineering standards, coding-agent guidance, Dependabot configuration,
  and a private security-reporting path.
- Initial public documentation pass: `LICENSE`, `CODE_OF_CONDUCT.md`, issue/PR
  templates, `docs/architecture.md`, `docs/standards.md`, restored root `.env.example`, and a
  root `docker-compose.yml` for local development.
- Redesigned the web experience around Kudos: new home, header wallet chip (Hot · Cold),
  navigation (Discover, Circles, Kudos, Studio), shared cards, and Hot/Cold design tokens.
- "Cold Kudos" now means Kudos committed to projects. Kudos a piece has received are labelled
  "Kudos received".
- Usernames that collide with top-level routes are reserved.

- Replaced the private Metro exclusion-list import with the supported block-list configuration and set `NODE_ENV=production` for EAS release builds.
- Aligned the mobile workspace with Expo SDK 55, added the required `react-dom` peer dependency, and removed the conflicting static Expo config so native builds use one validated configuration.
- Standardized the Android application ID to `com.osascloud.skadoosh` for Google Play releases.
- Pinned Android EAS builds to Node 22.13.1 for compatibility with the workspace's pnpm 11.6.0 toolchain and removed unused OTA channel settings from store profiles.
- Added a documented package-naming contract for the `@skaddosh/*` workspace scope and product/repository spelling exception.
- Recreated the database history as one generated `0000_initial.sql` baseline,
  with matching Drizzle journal and snapshot metadata for clean deployments.
- Aligned package, web, container, Compose, and workflow metadata with the
  usmhic open-source ecosystem.

### Fixed

- The creator phone app sent `[object Promise]` as its session cookie, so signed-in requests from
  the phone (tRPC and Kudos checkout) were anonymous. It now awaits the cookie.
- The web Dockerfile was missing eleven workspace manifests; both Dockerfiles now list them all and
  CI checks it. The web image has a `HEALTHCHECK` on `/api/health`.
- Android tester builds skip with a notice instead of failing while their secrets are missing.
- Replaced POSIX-only install and database lifecycle scripts with
  cross-platform Node helpers; a fresh install now waits for `.env` before
  preparing the database.
- Restored `.env.example` (previously deleted, but still referenced by README
  and CONTRIBUTING).
- Corrected CONTRIBUTING.md's description of `pnpm lint` — it runs `tsc --noEmit`
  type checking, not ESLint (no ESLint dependency exists in this repo).
- Renamed `.github/workflows/ci.yml` → `web-ci.yml` and `mobile.yml` →
  `mobile-ci.yml` for naming consistency with the other project workflows.

### Removed

- The unused home-page screenshot (`docs/images/web-home.png`); the README opens on the games.
- `web-ci.yml` and `play-ci.yml` (replaced by `ci.yml`), `play-deploy.yml` (merged into
  `docker.yml`) and `docs/REVIEW_LOG.md`.

### Security

- Updated Turborepo to 2.9.14, which fixes known vulnerabilities in the build tool.

## [0.1.0] - 2026-07-18

### Added

- Turborepo monorepo: Next.js 16 web app, Expo mobile app, and shared
  `api`/`auth`/`db`/`i18n`/`ui` packages.

[Unreleased]: https://github.com/usmhic/skadoosh/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/usmhic/skadoosh/releases/tag/v0.1.0
