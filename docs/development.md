# Development

## Prerequisites

| Tool             | Version | Notes                                                                  |
| ---------------- | ------- | ---------------------------------------------------------------------- |
| Node.js          | 24.18.0 | Pinned in `mise.toml`, `.nvmrc` and `package.json` `engines`           |
| pnpm             | 11.6.0  | Pinned in `mise.toml` and `packageManager`                             |
| PostgreSQL       | 15+     | `docker compose up -d db` starts one on `localhost:5432`               |
| Docker           | 24+     | For the compose stack and the images                                   |
| Foundry          | latest  | Only for `packages/contracts`                                          |
| JDK 17, Ruby 3.3 |         | Only for native Android/iOS builds of the creator phone app (Fastlane) |

[mise](https://mise.jdx.dev) installs the pinned Node and pnpm: run `mise install` in the root.

## First run

```bash
pnpm install                 # skips database work until .env exists
cp .env.example .env
docker compose up -d db      # or use your own Postgres
```

Set two values in `.env`:

```bash
# the compose database, with POSTGRES_PASSWORD left empty:
DATABASE_URL=postgresql://skaddosh:local-only-postgres-password@localhost:5432/skaddosh
AUTH_SECRET=<output of: openssl rand -base64 32>
```

Then:

```bash
pnpm db:prepare              # creates the database if needed, syncs the schema, seeds demo data
pnpm dev                     # web on http://localhost:3000 and the Expo bundler
```

Without storage settings, uploads are written to `apps/web/public/uploads`. Start
`docker compose up -d s3` and keep `MINIO_ENDPOINT=http://localhost:9000` to use S3 instead
(set `MINIO_SECRET_KEY=local-only-s3-secret`, the compose default). Emails are printed to the
terminal until `RESEND_API_KEY` is set. Every variable is described in
[configuration.md](configuration.md).

## Commands

All from the repository root. CI runs the same ones.

| Command                             | What it does                                                               |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`                          | `db:prepare`, then every app's dev server through Turbo                    |
| `pnpm dev:web`, `pnpm dev:mobile`   | One app (each runs `db:prepare` first)                                     |
| `pnpm play:dev`                     | The games on <http://localhost:5180>, `/api` proxied to the play server    |
| `pnpm play:serve`                   | The play server on <http://localhost:8080> (`apps/play-server/.env`)       |
| `pnpm lint`, `pnpm lint:fix`        | ESLint (`eslint.config.mjs`)                                               |
| `pnpm format`, `pnpm format:check`  | Prettier (`.prettierrc.json`)                                              |
| `pnpm typecheck`                    | `tsc --noEmit` in every package                                            |
| `pnpm test`                         | Every package's tests                                                      |
| `pnpm build`                        | Production builds (web, play, play server)                                 |
| `pnpm db:sync`                      | Push the schema to the local database (development, not migration-tracked) |
| `pnpm db:generate`                  | Generate a migration after changing `packages/db/src/schema.ts`            |
| `pnpm db:migrate`, `pnpm db:deploy` | Apply migrations (`db:deploy` also seeds when `RUN_SEED=true`)             |
| `pnpm db:seed`, `pnpm db:studio`    | Seed the demo data; open Drizzle Studio                                    |

### Tests

- `packages/api`: the Kudos economy rules, licences, travel helpers and more (`node:test`).
- Each game package: its engine, without a browser.
- `apps/play` and `packages/play-core`: progress, ranks and achievements.
- `apps/play-server`: integration tests against a real Postgres. They create and drop their own
  databases in `TEST_DATABASE_URL`; with `docker compose up -d db`:

  ```bash
  TEST_DATABASE_URL=postgres://skaddosh:local-only-postgres-password@localhost:5432/postgres pnpm test
  ```

- CI also builds both Docker images, smoke-tests them, runs the [examples](../examples) against
  them and starts the compose stack.

Keep tests free of calls to third-party services.

### Code style

ESLint (typescript-eslint, React hooks, Next.js rules) and Prettier (print width 100, single
quotes, trailing commas) run in CI. `.editorconfig` covers everything else. The commit that
first formatted the repository is listed in `.git-blame-ignore-revs`; run
`git config blame.ignoreRevsFile .git-blame-ignore-revs` to skip it in `git blame`.

## Ports

skaddosh, Expenn and FreeSolo use distinct ports so all three run side by side:

| Product  | Web  | API  | Expo | PostgreSQL | S3   | S3 console |
| -------- | ---- | ---- | ---- | ---------- | ---- | ---------- |
| skaddosh | 3000 | 3000 | 8081 | 5432       | 9000 | 9001       |
| Expenn   | 3001 | 5000 | 8082 | 5433       | 9010 | 9011       |
| FreeSolo | 3002 | 8080 | 8083 | 5434       | 9020 | 9021       |

skadoosh play uses 8080 in compose (`PLAY_PORT`) and 5180 for its Vite dev server. Change a port
in `.env` and update the matching URLs.

## The shared environment layout

skaddosh, Expenn and FreeSolo share one `.env` layout:

- `.env.example` is the tracked template. Copy it to `.env` for development and to `.env.prod`
  for production values; neither copy is committed.
- All three files keep the same keys on the same lines. `node scripts/check-env.mjs` checks this
  and that the required values are set. The script is identical in the three repositories.
- Each value has one name and the apps read it directly, so the same file works natively, in
  compose and in a deployment.

## Phones

The creator app: `pnpm dev:mobile`, then scan the QR code with Expo Go. On a physical phone set
`EXPO_PUBLIC_API_URL` to your computer's LAN address (an Android emulator can use
`http://10.0.2.2:3000`). Native builds and store delivery are in
[mobile-delivery.md](mobile-delivery.md).

The games' app lives in `apps/play-mobile`; see its [README](../apps/play-mobile/README.md).
`apps/play/README.md` covers the desktop (Tauri) builds.

## Contracts

```bash
pnpm --filter @skaddosh/contracts contracts:build
pnpm --filter @skaddosh/contracts contracts:test
pnpm --filter @skaddosh/contracts contracts:abi   # regenerate the ABI after changing a contract
```

Needs Foundry and the `forge-std` submodule (`git submodule update --init`). See
[chain.md](chain.md).

## Brand assets

`apps/web/public/brand/logo.png` is the source logo. `node scripts/generate-brand.mjs`
regenerates every derived asset: the compact mark, favicons (`favicon.ico` with 16/32/48 px
frames, `icon-16/32/48.png`, `app/icon.png`), transparent and maskable PWA icons, the Apple touch
icon, the web manifest, the 1200×630 social card, and the phone launcher, adaptive foreground and
splash images. Apple touch, maskable and launcher icons and the social card are opaque because
their platforms crop them or fill transparency with black.

## CI logs

`scripts/ci-check.mjs` runs each CI check, keeps its exit status, redacts known secret values and
saves the output under `ci-logs/` (uploaded as the `check-logs` artifact for 14 days, and ignored
locally).
