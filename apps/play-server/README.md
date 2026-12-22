# @skaddosh/play-server

The skadoosh play server. One bundled Node file that serves the built games (`apps/play`), sign-in
(guests, Google and Apple through Better Auth) and the world leaderboard, on its own Postgres
database.

## Layout

| File            | What it does                                                                 |
| --------------- | ---------------------------------------------------------------------------- |
| `src/main.ts`   | Starts the server: reads the settings, migrates, listens on `PORT` (8080)    |
| `src/app.ts`    | Routes: static files, `/healthz`, `/api/auth`, `/api`                        |
| `src/api.ts`    | The leaderboard, runs and progress endpoints, with server-side score limits  |
| `src/auth.ts`   | Better Auth: anonymous guests, Google, Apple, and the phone app's token flow |
| `src/db.ts`     | Creates the database if it's missing and applies migrations under a lock     |
| `src/schema.ts` | The Drizzle schema (migrations in `drizzle/`)                                |
| `src/env.ts`    | Reads and checks the settings listed in `apps/play/.env.example`             |
| `src/static.ts` | Serves `apps/play/dist` with caching headers                                 |

## Run it

From the repository root:

```bash
cp apps/play/.env.example apps/play-server/.env   # set DATABASE_URL and AUTH_SECRET
pnpm play:serve                                   # http://localhost:8080
```

Tests run against a real Postgres (`TEST_DATABASE_URL`, see
[docs/development.md](../../docs/development.md#tests)). After changing `src/schema.ts`, run
`pnpm --filter @skaddosh/play-server db:generate`; CI checks that migrations match the schema.

The server ships inside the play image (`apps/play/Dockerfile`,
`ghcr.io/usmhic/skadoosh-play`); see [apps/play/README.md](../play/README.md).
