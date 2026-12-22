# Configuration

Everything is configured through environment variables. Each app reads its own:

| App                                             | Template                                                            | Read from                                               |
| ----------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| skaddosh web and API (`apps/web`, `packages/*`) | [`.env.example`](../.env.example)                                   | the root `.env` (loaded by `scripts/with-root-env.mjs`) |
| skaddosh mobile (`apps/mobile`)                 | the `EXPO_PUBLIC_*` lines of the root `.env.example`                | the root `.env` at bundle time                          |
| skadoosh play server (`apps/play-server`)       | [`apps/play/.env.example`](../apps/play/.env.example)               | `apps/play-server/.env`, or the container's environment |
| skadoosh play phone app (`apps/play-mobile`)    | [`apps/play-mobile/.env.example`](../apps/play-mobile/.env.example) | `apps/play-mobile/.env` at build time                   |

Rules that hold everywhere:

- Templates never hold secrets; real values live in `.env` / `.env.prod` (git-ignored), CI secrets
  or your platform's secret store.
- `NEXT_PUBLIC_*` and `EXPO_PUBLIC_*` values are built into code that runs on people's devices.
  Never put a secret in one.
- Optional integrations turn themselves off while their keys are empty.
- `docker compose up` needs none of this: [`docker-compose.yml`](../docker-compose.yml) supplies
  local-only defaults for anything left empty.

The root `.env.example`, `.env` and `.env.prod` keep the same keys on the same lines (a layout
shared with the Expenn and FreeSolo repositories). `node scripts/check-env.mjs` checks the layout,
that template secrets are empty, and that `APP_URL`, `DATABASE_URL`, `AUTH_SECRET`,
`MINIO_ENDPOINT`, `MINIO_ACCESS_KEY` and `MINIO_SECRET_KEY` are set in `.env` and `.env.prod`.

## skaddosh (root `.env`)

**Required** means the app does not work without it in that setting; everything else has a
default or is optional.

### App and ports

| Variable              | Default                 | Required   | Meaning                                                                                                                                                                          |
| --------------------- | ----------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`             | `http://localhost:3000` | production | Public address, no trailing slash. Baked into the client bundle at build time as `NEXT_PUBLIC_APP_URL` (Docker build arg `APP_URL`) and used for auth redirects and email links. |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | mobile     | Where the Expo app reaches the API. Use your LAN address on a phone, `http://10.0.2.2:3000` on an Android emulator.                                                              |
| `WEB_PORT`            | `3000`                  |            | Host port for the web app (dev and compose).                                                                                                                                     |
| `EXPO_PORT`           | `8081`                  |            | Expo bundler port.                                                                                                                                                               |
| `POSTGRES_PORT`       | `5432`                  |            | Host port of the compose Postgres.                                                                                                                                               |
| `MINIO_PORT`          | `9000`                  |            | Host port of the compose S3 API.                                                                                                                                                 |
| `MINIO_CONSOLE_PORT`  | `9001`                  |            | Host port of the compose storage file browser.                                                                                                                                   |
| `PLAY_PORT`           | `8080`                  |            | Host port of the games in compose.                                                                                                                                               |

### Database and auth

| Variable                                   | Default | Required          | Meaning                                                                                                                                                      |
| ------------------------------------------ | ------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POSTGRES_PASSWORD`                        | empty   |                   | Password of the compose Postgres. Compose uses a local-only one while it's empty.                                                                            |
| `DATABASE_URL`                             | empty   | yes (not compose) | `postgresql://user:password@host:port/database`. `pnpm db:prepare` creates the database if it's missing.                                                     |
| `AUTH_SECRET`                              | empty   | yes (not compose) | Signs sessions; 32+ random characters (`openssl rand -base64 32`). Production refuses to start without a real one. Keep it stable or everyone is signed out. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty   |                   | Google sign-in, on when both are set. Redirect URI: `${APP_URL}/api/auth/callback/google`.                                                                   |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`   | empty   |                   | Sign in with Apple, on when both are set. Redirect URI: `${APP_URL}/api/auth/callback/apple`.                                                                |

### Storage

| Variable             | Default                 | Meaning                                                                                                                                                                                                                                  |
| -------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MINIO_ENDPOINT`     | `http://localhost:9000` | S3 API the server uploads to. Any S3-compatible service works (AWS S3, Cloudflare R2, SeaweedFS, MinIO). Without an endpoint and both keys, uploads go to `apps/web/public/uploads`.                                                     |
| `MINIO_PUBLIC_URL`   | `MINIO_ENDPOINT`        | Address browsers load uploads from, when it differs from `MINIO_ENDPOINT` (a CDN, or compose, where the server says `http://s3:8333`). Files are served from `<MINIO_PUBLIC_URL>/<bucket>/<key>`, so the bucket must allow public reads. |
| `MINIO_BUCKET`       | `skaddosh`              | Bucket name.                                                                                                                                                                                                                             |
| `MINIO_ACCESS_KEY`   | `skaddosh`              | Access key.                                                                                                                                                                                                                              |
| `MINIO_SECRET_KEY`   | empty                   | Secret key.                                                                                                                                                                                                                              |
| `UPLOAD_MAX_SIZE_MB` | `12`                    | Largest image upload accepted.                                                                                                                                                                                                           |

### Cache (optional)

| Variable    | Default | Meaning                                                                                                                                                                                                                 |
| ----------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REDIS_URL` | empty   | Valkey or Redis (`redis://host:6379`) shared by every web replica, so rate limits hold across replicas. Empty: each replica keeps its own limits in memory. If the server can't be reached, the app falls back to that. |

### Optional integrations

| Variable                                                                   | Default                            | Meaning                                                                                              |
| -------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `RESEND_API_KEY`, `EMAIL_FROM`                                             | empty, `skaddosh <noreply@…>`      | Email through Resend. Without a key, verification and reset emails are printed to the server log.    |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`                                   | empty, `openai/gpt-4o-mini`        | AI translation and summaries through OpenRouter.                                                     |
| `ORS_API_KEY`                                                              | empty                              | OpenRouteService key for journey lines and place search. Server-only. See [travel.md](travel.md).    |
| `ORS_BASE_URL`                                                             | `https://api.openrouteservice.org` | For a self-hosted OpenRouteService.                                                                  |
| `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION`             | OpenStreetMap's public tiles       | Map tiles, read at build time. Use your own provider for real traffic.                               |
| `PADDLE_ENV`, `PADDLE_API_KEY`, `PADDLE_PRICE_ID`, `PADDLE_WEBHOOK_SECRET` | `sandbox`, empty                   | Paddle billing (Kudos purchases and the customer portal). `PADDLE_ENV` is `sandbox` or `production`. |
| `IDENTITY_PROVIDER`                                                        | empty (off)                        | `veriff`, or `mock` for development only. See [identity.md](identity.md).                            |
| `VERIFF_API_KEY`, `VERIFF_SHARED_SECRET`                                   | empty                              | Veriff credentials; the shared secret verifies decision webhooks.                                    |
| `VERIFF_BASE_URL`                                                          | `https://stationapi.veriff.com`    | For a different Veriff station.                                                                      |

### On-chain Kudos (optional)

Off unless `CHAIN_ENABLED=true` and the rest are set. See [chain.md](chain.md) before turning it on.

| Variable                     | Meaning                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `CHAIN_ENABLED`              | `true` to turn the chain queue on.                                               |
| `CHAIN_ID`                   | `8453` (Base), `84532` (Base Sepolia) or `31337` (Anvil).                        |
| `CHAIN_RPC_URL`              | JSON-RPC endpoint for that chain.                                                |
| `KUDOS_TOKEN_ADDRESS`        | Deployed `KudosToken`.                                                           |
| `CREATIVE_REGISTRY_ADDRESS`  | Deployed `CreativeRegistry`.                                                     |
| `CHAIN_OPERATOR_PRIVATE_KEY` | Relayer key that sends the queued transactions. A secret: fund it with gas only. |
| `CHAIN_REF_SALT`             | Keys the HMAC account references written on-chain. Secret and stable.            |
| `CHAIN_ALLOWED_COUNTRIES`    | Comma-separated ISO country codes where on-chain export is offered.              |
| `CRON_SECRET`                | Bearer token that guards `POST /api/chain/reconcile`.                            |

### Start-up switches

| Variable          | Default | Meaning                                                                                            |
| ----------------- | ------- | -------------------------------------------------------------------------------------------------- |
| `RUN_MIGRATIONS`  | `true`  | Apply pending migrations when the server starts (Docker entrypoint and `instrumentation.ts`).      |
| `SKIP_MIGRATIONS` | `false` | `true` skips migrations and the seed on start, for platforms that run them as a separate step.     |
| `RUN_SEED`        | `false` | Seed the fictional demo data in production builds (development always seeds). Compose sets `true`. |
| `SKIP_DB_PREPARE` | `false` | `true` stops `pnpm install` from running `pnpm db:prepare`.                                        |

The Docker image also sets `PORT=3000`, `HOSTNAME=0.0.0.0`, `UPLOADS_DIR` and
`DRIZZLE_MIGRATIONS_DIR`; you shouldn't need to change them.

## skadoosh play server (`apps/play/.env.example`)

| Variable                                   | Default                    | Required   | Meaning                                                                                                          |
| ------------------------------------------ | -------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                             | empty                      | yes        | Postgres. The server creates the database if it's missing and applies its migrations on start.                   |
| `AUTH_SECRET`                              | empty                      | production | Signs sessions; 32+ random characters.                                                                           |
| `PUBLIC_URL`                               | `http://localhost:${PORT}` | production | The address players open, no trailing slash. Sign-in redirects come back here.                                   |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty                      |            | Google sign-in. Redirect URI `${PUBLIC_URL}/api/auth/callback/google`.                                           |
| `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET`   | empty                      |            | Sign in with Apple. Return URL `${PUBLIC_URL}/api/auth/callback/apple`; the secret is a JWT that lasts 6 months. |
| `APPLE_APP_BUNDLE_IDENTIFIER`              | empty                      |            | The iOS app's bundle id, so native Apple sign-in from the phone app is accepted.                                 |
| `APP_SCHEME`                               | `skadoosh`                 |            | The phone app's link scheme; must match `EXPO_PUBLIC_APP_SCHEME`.                                                |
| `TRUSTED_ORIGINS`                          | empty                      |            | More origins allowed to sign in, comma separated.                                                                |
| `PORT`                                     | `8080`                     |            | Port inside the container.                                                                                       |
| `POSTGRES_PASSWORD`                        | `skadoosh`                 |            | Only for `apps/play/compose.yaml`'s bundled database.                                                            |
| `PLAY_PORT`                                | `8080`                     |            | Only for `apps/play/compose.yaml`: the host port.                                                                |
| `DIST_DIR`, `MIGRATIONS_DIR`               | set by the image           |            | Where the built app and migrations are.                                                                          |

## Phone app builds

| Variable                                        | App         | Meaning                                                                                         |
| ----------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_PLAY_URL`                          | play-mobile | The play server's `PUBLIC_URL`.                                                                 |
| `EXPO_PUBLIC_APP_SCHEME`                        | both        | Link scheme sign-in returns through (`skaddosh` for the creator app, `skadoosh` for the games). |
| `ANDROID_PACKAGE_NAME`, `IOS_BUNDLE_IDENTIFIER` | play-mobile | Store identity. Changing them after the first upload makes a new app in the store.              |
| `APP_VERSION`                                   | play-mobile | The version people see.                                                                         |
| `MOBILE_BUILD_NUMBER`                           | both        | Build number; CI uses the run number.                                                           |
| `EAS_PROJECT_ID`                                | both        | Optional Expo project id.                                                                       |

Signing keys and store credentials live only in GitHub environment secrets; see
[mobile-delivery.md](mobile-delivery.md).

## Tooling and CI

| Variable                                                                       | Used by          | Meaning                                                                                                                        |
| ------------------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `TEST_DATABASE_URL`                                                            | `pnpm test`      | A Postgres the play server's integration tests may create databases in. Default `postgres://postgres@localhost:5433/postgres`. |
| `OSASCLOUD_URL`, `OSASCLOUD_WORKSPACE`, `OSASCLOUD_PROJECT`, `OSASCLOUD_TOKEN` | `pnpm osascloud` | Osas Cloud CLI; see [osascloud.md](osascloud.md).                                                                              |
| `SKADDOSH_URL`, `PLAY_URL`                                                     | `examples/*`     | Where the examples connect.                                                                                                    |

GitHub Actions variables and secrets for deploys are listed in [deployment.md](deployment.md).
