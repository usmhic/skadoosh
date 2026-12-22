# Local development

Use the Node and pnpm versions in `mise.toml`.

## Environment

skaddosh, Expenn and FreeSolo share one environment layout:

- `.env.example` is the tracked template. Copy it to `.env` for local development and to
  `.env.prod` for production values; neither copy is committed.
- All three files keep the same keys on the same lines. Run `node scripts/check-env.mjs`
  after editing any of them; it also checks that the required values are set.
- Each value has one name, and the apps read those names directly, so the same file works
  natively, in Compose, and in a deployment. Template secrets stay empty.
- Optional services stay off while their keys are empty.

| Group       | Keys                                                                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App         | `APP_URL`, `API_URL` (Expenn and FreeSolo; skaddosh serves its API from `APP_URL`), `EXPO_PUBLIC_API_URL`                                                                                                     |
| Local ports | `WEB_PORT`, `API_PORT`, `EXPO_PORT`, `POSTGRES_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT` (empty in `.env.prod`)                                                                                               |
| Database    | `POSTGRES_PASSWORD`, `DATABASE_URL` as `postgresql://user:password@host:port/database`                                                                                                                        |
| Auth        | `AUTH_SECRET` (32+ random characters, e.g. `openssl rand -base64 32`; skaddosh refuses to start in production without one), optional Google and Apple sign-in (each turns on only when both its keys are set) |
| Storage     | `MINIO_ENDPOINT`, `MINIO_PUBLIC_URL` (Expenn and FreeSolo), `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `UPLOAD_MAX_SIZE_MB` (skaddosh, default 12)                                               |
| Email       | `RESEND_API_KEY`, `EMAIL_FROM`: Resend is the only email provider                                                                                                                                             |
| AI          | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: OpenRouter is the only AI provider (skaddosh and FreeSolo)                                                                                                          |
| Maps        | `ORS_API_KEY` (OpenRouteService, server-only)                                                                                                                                                                 |

Product-specific groups come last: Paddle, identity verification and on-chain Kudos in
skaddosh, RabbitMQ in Expenn, and Expo push notifications in FreeSolo.

The workspace uses distinct ports so all three products can run together:

| Product  | Web  | API  | Expo | PostgreSQL | S3   | S3 console |
| -------- | ---- | ---- | ---- | ---------- | ---- | ---------- |
| skaddosh | 3000 | 3000 | 8081 | 5432       | 9000 | 9001       |
| Expenn   | 3001 | 5000 | 8082 | 5433       | 9010 | 9011       |
| FreeSolo | 3002 | 8080 | 8083 | 5434       | 9020 | 9021       |

Database and storage usernames match the product (`skaddosh`, `expenn`, or
`freesolo`). Keep the password in `DATABASE_URL` equal to `POSTGRES_PASSWORD`, and
update public URLs when you change a port. For a physical phone, set
`EXPO_PUBLIC_API_URL` to your computer's LAN address; Android emulators can use
`10.0.2.2` in place of `localhost`. Do not put server secrets in `NEXT_PUBLIC_*` or
`EXPO_PUBLIC_*` values.

## Start

From this repository root, `docker compose up --build` runs the web/API, database,
and storage services. For native development, start PostgreSQL and S3 storage
first, then run:

```sh
pnpm install --frozen-lockfile
pnpm dev:web
pnpm dev:mobile
```

The API runs inside the Next.js app. Database preparation and demo seeding happen
through `pnpm db:prepare`. The Expo server uses `EXPO_PORT` (8081).

## Brand assets

`apps/web/public/brand/logo.png` is the source logo. Run
`node scripts/generate-brand.mjs` after installing dependencies to regenerate
the compact UI mark, transparent browser favicons (`favicon.ico` with 16/32/48 px
frames, `icon-16/32/48.png`, `app/icon.png`), transparent and maskable PWA icons, Apple
touch icon, web manifest, 1200×630 social card, mobile launcher, padded adaptive
foreground, and splash asset. Favicons, marks, logos, splash and adaptive foregrounds
are transparent; Apple touch icons, maskable icons, launcher icons and the social card
are opaque because their platforms crop them or fill transparency with black. The original
logo is preserved. Android foreground artwork stays inside its safe area, and
launcher icons are opaque 1024×1024 images.

## GitHub workflows

All development and pull requests target `dev`. Web/API CI publishes `dev` and
commit-SHA container tags on pushes to `dev`; it does not update a `latest` tag.
Android tester builds run on `dev`; iOS tester builds remain manual. Store builds
are manual workflows selected on `dev`, using the existing production environment.
Version-tag GitHub releases verify that the tagged commit belongs to `dev`.

Local checks and setup never require a commit or push.

## Check logs and maintenance

Web CI retains check output and a GitHub job summary; logs are uploaded as
`web-check-logs` for 14 days, including failures. Local logs under `ci-logs/`
are ignored. `scripts/ci-check.mjs` preserves the child exit status and redacts
known secret environment values; do not deliberately print credentials.
Scheduled dependency version PRs are paused; review dependency/security alerts
manually on `dev`. See [docs/REVIEW_LOG.md](docs/REVIEW_LOG.md) for scope and evidence.
