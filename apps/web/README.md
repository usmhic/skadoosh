# @skaddosh/web

The creator platform's web app: every page, and the API that the web and phone apps call. It is a
Next.js app (App Router, standalone output); there is no separate backend.

## Layout

| Path                              | What it holds                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| `src/app/`                        | Pages (explore, portfolio, projects, studio, kudos, travel, settings, ...)           |
| `src/app/api/trpc/`               | The tRPC handler for `@skaddosh/api`, used by the web pages and `apps/mobile`        |
| `src/app/api/auth/`               | Better Auth (`@skaddosh/auth`): email and password, Google, Apple                    |
| `src/app/api/uploads/`            | Image uploads to S3-compatible storage (`src/lib/storage.ts`)                        |
| `src/app/api/health/`             | `GET /api/health`, used by the Docker `HEALTHCHECK` and the smoke test               |
| `src/app/api/billing/`, `paddle/` | Kudos purchases and the Paddle webhook                                               |
| `src/app/api/identity/`           | The Veriff webhook (see [docs/identity.md](../../docs/identity.md))                  |
| `src/app/api/chain/`              | The chain reconcile endpoint (see [docs/chain.md](../../docs/chain.md))              |
| `src/lib/`                        | Client helpers: the tRPC provider, auth client, storage, language context            |
| `src/proxy.ts`                    | Next.js proxy (middleware): serves `<username>.<host>` subdomains as portfolio pages |

## Run it

From the repository root, with `.env` copied from `.env.example`:

```bash
pnpm dev:web          # http://localhost:3000, prepares the database first
pnpm --filter @skaddosh/web build
```

Settings are in [docs/configuration.md](../../docs/configuration.md). The production image is the
root `Dockerfile`, published as `ghcr.io/usmhic/skadoosh-web` (see
[docs/deployment.md](../../docs/deployment.md)).
