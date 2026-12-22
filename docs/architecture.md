# Architecture

This document explains _why_ the repository is organized the way it is. It holds two products
that share tooling but not code paths:

- **skaddosh**, the creator platform: `apps/web`, `apps/mobile` and `packages/api`, `auth`, `db`,
  `ui`, `i18n` and `contracts`.
- **skadoosh play**, the games: `apps/play`, `apps/play-server`, `apps/play-mobile`,
  `packages/play-core`, `packages/design`, `packages/sound` and one package per game.

For _how_ to work inside a specific app or package, see its own README
([packages/README.md](../packages/README.md) lists them). For how it runs and grows in production,
see [scaling.md](scaling.md); for a guided tour, the [tutorial](tutorial/README.md).

## Overview

```
┌─────────────────────────────────────────────┐
│  apps/web  (Next.js 16 — the only deployable service)
│                                               │
│  ┌──────────┐  ┌───────────┐  ┌───────────┐ │
│  │ packages │  │ packages  │  │ packages  │ │
│  │  /api    │  │  /auth    │  │   /db     │ │
│  │ (tRPC)   │  │(BetterAuth│  │ (Drizzle) │ │
│  └────┬─────┘  └─────┬─────┘  └─────┬─────┘ │
│       └──────────────┴──────────────┘        │
│                       │                       │
└───────────────────────┼───────────────────────┘
                         │
                    ┌────┴────┐
                    │ Postgres │
                    └─────────┘

apps/mobile (Expo) ──── tRPC over HTTP ────▶ apps/web's API routes

packages/api ── viem (operator key, queued) ──▶ Base: KudosToken + CreativeRegistry
Veriff ── signed decision webhook ──▶ /api/identity/veriff
scheduler ── POST /api/chain/reconcile (Bearer CRON_SECRET)
packages/api ── HTTPS (server-side key) ──▶ OpenRouteService: journey lines and place search
browser ── map tiles ──▶ OpenStreetMap (or NEXT_PUBLIC_MAP_TILE_URL)
```

The chain, the identity provider, and OpenRouteService are optional. If they aren't configured, `chainConfig()` and
`identityProvider()` report them as disabled, and the product works off-chain without verification gates.

Unlike expenn and freesolo (which run a standalone backend service), skaddosh's "backend" is a
set of shared, typed packages (`packages/api`, `packages/auth`, `packages/db`) imported directly
into `apps/web` and exposed through Next.js API routes. The creator platform has exactly one
deployable service: the Docker image built from the root `Dockerfile` packages only `apps/web`.
`apps/mobile` is a separate Expo client that calls that same Next.js app's tRPC endpoints over
HTTP; it has its own release path (Fastlane workflows, see [mobile-delivery.md](mobile-delivery.md)).

## skadoosh play

```
apps/play (Vite + React, static)  ──┐
apps/play/src-tauri (desktop shell) │  same build
apps/play-mobile (Expo) ── WebView ─┘        │
                                             ▼
                     apps/play-server (one bundled Node file, port 8080)
                       static files · /healthz · /api (leaderboard, runs, progress)
                       /api/auth (Better Auth: anonymous guests, Google, Apple)
                                             │
                                         Postgres (its own database, Drizzle migrations)
```

- Each game's rules live in its own package (`packages/frames`, `packages/nova`, ...) as pure
  TypeScript with tests, so they run without a browser. `apps/play` draws them; `apps/play-mobile`
  draws the phone-only games natively and opens the rest in a WebView.
- `packages/play-core` is the one list of games (with where each is available), progress, ranks
  and achievements. `packages/design` holds the colours, type and spacing for web and phone.
- The server is deliberately small: it serves the built app, applies its migrations under a lock on
  start, creates its database if it's missing, and keeps the leaderboard honest with server-side
  limits (score ceilings, a cap on rank points per run, a minimum gap between runs).
- The games never import the creator platform's packages and use their own database, so either
  product can ship or be removed without the other. The image is `apps/play/Dockerfile`.

## Directory purposes

| Directory                                                             | Responsibility                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/`                                                   | Next.js App Router pages and API routes (including the tRPC handler)                                                                                                                                                                                          |
| `apps/web/src/lib/`                                                   | Client-side helpers — tRPC provider, auth client, storage, i18n context                                                                                                                                                                                       |
| `apps/mobile/src/screens/`                                            | Expo app screens                                                                                                                                                                                                                                              |
| `apps/mobile/src/lib/`                                                | tRPC client, auth, i18n for the mobile app                                                                                                                                                                                                                    |
| `packages/api/src/routers/`                                           | tRPC router definitions, one file per domain area (works, projects, kudos, discover, creators, users, etc.) — the actual "backend" logic                                                                                                                      |
| `packages/api/src/lib/kudos-economy.ts`                               | Pure Kudos rules (stage weights, releases, returns, caps, allowance). No I/O, unit-tested, also exported to clients as `@skaddosh/api/kudos`                                                                                                                  |
| `packages/api/src/lib/kudos-ledger.ts`                                | Transactional helpers that move Kudos and write `kudos_ledger` rows. Every balance change goes through here                                                                                                                                                   |
| `packages/api/src/lib/chain.ts`, `chain-ops.ts`                       | Chain configuration, viem clients, and the `chain_operation` queue (exports, imports, attestations). See [docs/chain.md](chain.md)                                                                                                                            |
| `packages/api/src/lib/ors.ts`, `trip-planning.ts`, `routers/trips.ts` | Travel collections: the server-only OpenRouteService client (place search and journey lines), pure helpers (also exported to clients as `@skaddosh/api/trips`), and the trips router with a per-collection journey cache. See [docs/travel.md](travel.md)     |
| `packages/api/src/lib/identity.ts`                                    | Identity provider (Veriff, plus a dev-only mock), webhook verification, and the `assertVerified` gate. See [docs/identity.md](identity.md)                                                                                                                    |
| `packages/api/src/lib/licensing.ts`, `packages/db/src/legal.ts`       | Versioned licence and contributor-agreement templates, rendering, and hashing                                                                                                                                                                                 |
| `packages/contracts/`                                                 | Foundry project: `KudosToken`, `CreativeRegistry`, tests, the idempotent CREATE2 deploy script, and the generated ABI (`@skaddosh/contracts/abi`). Not part of the Docker image's build, and its scripts are prefixed `contracts:` so Turbo doesn't run Forge |
| `packages/auth/src/`                                                  | Better Auth server/client configuration, shared by web and mobile                                                                                                                                                                                             |
| `packages/db/src/schema.ts`                                           | Drizzle schema — the source of truth for the database shape                                                                                                                                                                                                   |
| `packages/db/drizzle/`                                                | Generated SQL migrations                                                                                                                                                                                                                                      |
| `packages/db/src/migrate.ts`, `seed.ts`                               | Scripts run locally by `pnpm db:*`; the image runs them bundled (`pnpm --filter @skaddosh/db bundle` → `dist/`) from `docker-entrypoint.sh`                                                                                                                   |
| `packages/i18n/`                                                      | Shared i18next configuration and translation loading                                                                                                                                                                                                          |
| `packages/ui/`                                                        | Shared component library (shadcn-style), consumed by `apps/web`                                                                                                                                                                                               |
| `packages/typescript-config/`                                         | Shared `tsconfig.json` bases (`base.json`, `nextjs.json`, `react-library.json`)                                                                                                                                                                               |
| `scripts/with-root-env.mjs`                                           | Loads the root `.env` before running Turbo tasks, so every workspace package sees the same environment without duplicating `.env` files                                                                                                                       |
| `examples/`                                                           | Small runnable clients for both products, run by CI against the Docker images                                                                                                                                                                                 |

## Data flow

1. A client (the Next.js app itself via React Server Components, or the Expo app over HTTP) calls
   a tRPC procedure defined in `packages/api/src/routers/`.
2. The procedure uses Better Auth (`packages/auth`) to resolve the current session and Drizzle
   (`packages/db`) to read/write Postgres.
3. On container start, `docker-entrypoint.sh` runs the bundled `packages/db/dist/migrate.js` (unless
   `SKIP_MIGRATIONS=true` or `RUN_MIGRATIONS=false`) before handing off to the Next.js server, so
   the schema is always current before the app accepts traffic.

## Database startup

`packages/db/src/migrate.ts`'s `runMigrations()` — run by `docker-entrypoint.sh` at container
start (unless `SKIP_MIGRATIONS=true`/`RUN_MIGRATIONS=false`), and by `pnpm db:deploy` — does the
full sequence before the app serves traffic:

1. `ensureDatabaseExists` (`packages/db/src/ensure-db.ts`) connects to Postgres's `postgres`
   maintenance database, checks `pg_database` for the target database, and creates it if missing.
   This same function also backs the dev-only `db:push` script, so both paths share one
   implementation instead of two copies that could drift.
2. An advisory lock (`pg_try_advisory_lock`) is acquired so concurrent boots (e.g. multiple
   container replicas) don't race to migrate at once.
3. Drizzle's real `migrate()` applies the generated migrations in `packages/db/drizzle/`
   (`0000_initial.sql`, the baseline, then `0001_kudos_economy.sql`, which adds projects' stages,
   backings, milestones, the process log, follows, and the Kudos ledger, and backfills an
   opening-balance ledger row for every existing user) and records each in
   `drizzle.__drizzle_migrations` so it is never re-run once applied. The SQL, snapshots, and
   journal are generated together from `packages/db/src/schema.ts` with `pnpm db:generate`; each
   journal tag must match its SQL filename.

The initial migration targets a clean database. A database already managed by the current baseline
keeps its existing Drizzle journal and is not migrated again. For any older or manually created
database, take a verified backup and explicitly baseline it only after confirming that its schema
matches `packages/db/src/schema.ts`; do not run the initial migration over populated untracked
tables.

Local dev intentionally uses a different, faster path: `db:push` (via `pnpm dev`'s
`db:prepare`) uses `drizzle-kit push` to sync the schema directly without generating migration
files — convenient for iterating on `packages/db/src/schema.ts`, but not migration-tracked. Only
`db:migrate`/`db:deploy` (the container/production path) is the source of truth for what "pending
migrations" means.

## Key design decisions

- **One deployable service per product**: keeping the creator platform's backend as in-process
  packages rather than a separate API server means one image, one health surface (`/api/health`),
  and one deploy to reason about. The trade-off is that `apps/mobile` depends on `apps/web` being reachable — there's no
  independent backend to point mobile at.
- **Shared typed packages over a network boundary**: `packages/api`'s tRPC routers are consumed
  directly (in-process) by `apps/web` and over HTTP by `apps/mobile`, so both clients share exact
  input/output types with zero codegen.
- **CI/CD**: `ci.yml` checks everything on every pull request and push to `main` (format, lint,
  types, tests, builds, both Expo bundles, both Docker images with smoke tests, the compose stack).
  Osas Cloud runs the hosted environments ([osascloud.md](osascloud.md), layout in
  `deploy/osascloud/skaddosh.json`). `osascloud.yml` builds a per-environment image, because
  `APP_URL` is baked in, and records it in Osas Cloud, which deploys it behind the `/api/health`
  check: staging on every green `main` push, production on `v*.*.*` tags. The phone apps ship
  through Fastlane workflows. Contracts have their own `contracts-ci.yml` (format, build, fuzz tests,
  ABI drift, Slither) and an environment-protected `contracts-deploy.yml` whose CREATE2 deploy
  script only deploys what's missing. See [deployment.md](deployment.md).
- **The off-chain ledger stays authoritative**: on-chain Kudos exist only as mirrors of
  `export_onchain` and `import_onchain` ledger rows, and every chain write goes through the idempotent
  `chain_operation` queue. A lost transaction is reconciled or refunded, and is never minted twice.
- **No identity documents, no PII on-chain**: verification stores a status and a country. The registry
  stores hashes and HMAC account references, never names, emails, or content.
- **Kudos are a ledger, not just a number**: `user.kudos_balance` is the Hot balance and
  `project_backing` holds Cold positions, but every movement also writes an append-only
  `kudos_ledger` row inside the same transaction. Debits are conditional updates
  (`balance >= amount`), and project-level operations lock the project row (`SELECT … FOR UPDATE`)
  so concurrent backings, releases, and returns serialize. The economy rules are pure functions so
  they can be tested without a database. Product rules live in [`docs/kudos.md`](./kudos.md).
- **Discovery ranks in-process**: `discover.feed` loads recent candidates and ranks them in
  TypeScript (distinct-supporter momentum, damped by creator size). That's simple and fast enough
  at current scale. Move ranking into SQL or a materialized view once candidate sets grow.
- **Environment loading via `scripts/with-root-env.mjs`**: rather than each package managing its
  own `.env`, a single root `.env` (see `.env.example`) is loaded once and passed through to every
  Turbo task, keeping local setup to one file.
