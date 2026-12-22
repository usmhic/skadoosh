# Scaling and hosting

How skaddosh and skadoosh play should run as they grow: where each piece is hosted, what changes
at each stage, what it costs to start, and which popular tools were left out on purpose.
[architecture.md](architecture.md) explains how the code is organised; this page is about running
it.

## The short version

- Both products are **one stateless container each, plus Postgres**. That's the right shape: it
  scales from one small server to many replicas without a rewrite.
- **Scale out, not apart.** Add web replicas behind a load balancer before splitting anything into
  separate services. Everything a replica needs to share already lives outside it: Postgres for
  data and sessions, S3 storage for uploads, and (from the second replica) Valkey for rate limits.
- **Postgres does the queue work.** On-chain operations already use a durable queue table with
  guarded status changes. A message broker would add a second source of truth for no gain at this
  size; see [Left out on purpose](#left-out-on-purpose).
- **Start small:** one server of about €6 a month, object storage on a free tier, and external
  services on their free plans. [Costs](#costs-to-start-small) has the numbers.
- Try the scaled-out shape on your laptop: `docker compose -f docker-compose.yml -f compose.scale.yml up --build`
  runs two web replicas behind a load balancer ([Try it locally](#try-it-locally)).

## The system today

```mermaid
flowchart LR
  subgraph clients[Clients]
    browser[Browser]
    phone[Creator app<br/>apps/mobile]
    playphone[Games app<br/>apps/play-mobile]
  end

  subgraph creator[skaddosh]
    web[apps/web<br/>Next.js + tRPC + Better Auth]
    cron[chain-cron<br/>every 5 min]
    pg[(Postgres<br/>skaddosh)]
    s3[(S3 storage<br/>uploads)]
    cache[(Valkey<br/>optional)]
  end

  subgraph play[skadoosh play]
    playsrv[apps/play-server<br/>games + leaderboard + sign-in]
    pgplay[(Postgres<br/>skadoosh_play)]
  end

  subgraph external[External services]
    base[Base chain]
    resend[Resend email]
    paddle[Paddle billing]
    veriff[Veriff identity]
    ors[OpenRouteService]
    openrouter[OpenRouter AI]
  end

  browser --> web
  phone -->|tRPC over HTTPS| web
  browser --> playsrv
  playphone -->|WebView + token| playsrv
  web --> pg
  web --> s3
  web -.->|rate limits| cache
  cron -->|POST /api/chain/reconcile| web
  web --> base & resend & paddle & ors & openrouter
  veriff -->|webhook| web
  paddle -->|webhook| web
  playsrv --> pgplay
  browser -->|images| s3
```

The two products never call each other and use separate databases, so each can be scaled, moved or
switched off on its own.

## Where each piece runs

Hosted environments run on Osas Cloud today ([osascloud.md](osascloud.md)), which runs our images
on a server you own or on its managed compute. The plan below keeps that and adds only what each
stage needs.

| Piece                    | Runs on                                                 | Why there                                                                                              | Grows into                                                 |
| ------------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `apps/web`               | Osas Cloud service, image `ghcr.io/usmhic/skadoosh-web` | One container serves pages and the API; health check `/api/health`                                     | 2 to N replicas behind the platform's proxy                |
| Postgres (skaddosh)      | Osas Cloud database (PostgreSQL 16)                     | Data, sessions, the Kudos ledger and the chain queue in one transactional store                        | A bigger server, then PgBouncer and a read replica         |
| Uploads                  | S3-compatible storage; Cloudflare R2 recommended        | Shared by every replica; R2 charges nothing for downloads, which is most of an image gallery's traffic | The same bucket behind a custom domain and CDN cache       |
| Rate limits              | Valkey (`REDIS_URL`), only from the second web replica  | Keeps per-account limits exact across replicas                                                         | Also holds sessions and short-lived caches                 |
| Chain reconcile          | Osas Cloud `chain-cron` service                         | Resumes stuck chain operations every five minutes                                                      | A worker process (see [Background work](#background-work)) |
| `apps/play-server`       | Its own service, image `ghcr.io/usmhic/skadoosh-play`   | Stateless: leaderboard, sign-in and limits live in its own database; health check `/healthz`           | Replicas, with the static files cached by a CDN            |
| Postgres (play)          | A second database on the same Postgres server at first  | Its own schema and migrations; no shared tables with skaddosh                                          | Its own server once its traffic differs from skaddosh's    |
| DNS, TLS, CDN            | Cloudflare (free plan) in front of both                 | Caches `/_next/static`, the games' assets and uploads close to users                                   | Same                                                       |
| Images                   | GitHub Container Registry                               | Built only after CI passes ([deployment.md](deployment.md#image-names-and-tags))                       | Same                                                       |
| Phone apps               | App Store and Google Play, built with Fastlane and EAS  | They only call the public HTTPS APIs                                                                   | Same                                                       |
| Contracts                | Base, through an RPC provider (`CHAIN_RPC_URL`)         | Optional mirror of Kudos; off-chain ledger stays the source of truth ([chain.md](chain.md))            | A paid RPC plan if the free one rate-limits                |
| Email, billing, identity | Resend, Paddle, Veriff                                  | Managed services with webhooks into `apps/web`                                                         | Same                                                       |

skadoosh play isn't in `deploy/osascloud/skaddosh.json` yet. Adding it there as a second service
with its own database gives it the same deploy and health-check flow as the web app.

## Growth stages

Each stage starts when something specific happens, not on a schedule. Stay on a stage until its
trigger appears.

```mermaid
flowchart LR
  s0[Stage 0<br/>one server] -->|CPU or memory stays above ~70%,<br/>or you want zero-downtime deploys| s1[Stage 1<br/>two or more web replicas]
  s1 -->|Postgres is the bottleneck,<br/>or connections run out| s2[Stage 2<br/>database tier]
  s2 -->|slow requests come from<br/>email, AI or chain calls| s3[Stage 3<br/>background workers]
```

**Stage 0: one server (now).** One web container, the play container and Postgres on one server
or Osas Cloud's managed compute. Uploads go to R2 or another S3 service from day one, so the next
stage needs no data move. Back Postgres up nightly to the same object storage.

**Stage 1: web replicas.** Run two or more web replicas behind the platform's load balancer. Set
`REDIS_URL` to a small Valkey so rate limits hold across replicas. Nothing else changes: migrations
already run under an advisory lock, the seed is idempotent, sessions are in Postgres and uploads
are in S3. `compose.scale.yml` is this stage on a laptop.

**Stage 2: database tier.** Each web replica opens up to 10 Postgres connections (the `postgres`
driver's default), so ten replicas reach Postgres's default limit of 100. Put PgBouncer in
transaction mode in front of Postgres; the app already disables prepared statements
(`prepare: false`), which that mode needs. Move to a larger or managed Postgres with point-in-time
recovery, and add a read replica for the read-heavy pages (explore, portfolios, the play
leaderboard). Before any of that, check the slow queries: missing indexes are the cheapest fix.

**Stage 3: background workers.** Today emails, AI translation and chain submissions happen during
the request or the five-minute reconcile. When they start to slow pages down, move them into
Postgres-backed jobs (pg-boss or graphile-worker) run by a separate worker process built from the
same image. That keeps one source of truth and needs no new infrastructure.

## Making a replica disposable

A web replica can be killed or added at any time when all of these hold. They all do once
`MINIO_*` and, with more than one replica, `REDIS_URL` are set.

| State          | Where it lives                                             | Watch out for                                                                                         |
| -------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Data, sessions | Postgres (Better Auth stores sessions in the database)     | Nothing                                                                                               |
| Uploads        | S3 storage                                                 | Without `MINIO_*`, uploads fall back to the container's disk, which other replicas can't see          |
| Rate limits    | Valkey with `REDIS_URL`, otherwise each replica's memory   | Better Auth's own sign-in limiter still counts per replica; give it the same Valkey in a later change |
| Schema         | Migrations at start-up, under `pg_try_advisory_lock`       | Keep migrations backwards compatible, so old replicas keep working while new ones start               |
| Chain queue    | `chain_operation` rows, claimed by a status-guarded update | Nothing: two replicas can't submit the same operation                                                 |
| Build settings | `APP_URL` is baked into the browser bundle                 | Build one image per environment ([osascloud.md](osascloud.md))                                        |

## Background work

| Work                      | How it runs today                                                     | Next step when it grows                              |
| ------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------- |
| On-chain mints and burns  | `chain_operation` queue, processed inline and retried by `chain-cron` | A worker loop instead of the cron                    |
| Emails                    | Sent through Resend during the request                                | A job, so a slow mail provider never slows a sign-up |
| AI translation            | OpenRouter call during the request, rate-limited per account          | A job that saves the translation when it's ready     |
| Webhooks (Paddle, Veriff) | Handled in the request; providers retry on failure                    | Same                                                 |

## Caching and search

- **CDN first.** Static assets (`/_next/static`, the games' hashed files) and uploads are the bulk
  of the bytes. Cloudflare caching them does more than any application cache.
- **Valkey** holds rate limits today. Next candidates, in order: Better Auth's secondary storage
  (fewer session reads from Postgres) and a short-lived cache of the explore feed, which is ranked
  in TypeScript on each request ([architecture.md](architecture.md#key-design-decisions)).
- **Search** stays in Postgres: full-text search plus `pg_trgm` for typo-tolerant names. Add
  Meilisearch or Typesense only when search needs faceting or ranking that Postgres can't do well.

## Observability

Today: the health checks (`/api/health`, `/healthz`) and container logs. The next useful steps:

1. **Errors:** Sentry, or the self-hosted GlitchTip, for both apps.
2. **Traces and metrics:** Next.js supports OpenTelemetry through `instrumentation.ts`; send traces
   to Grafana Cloud's free tier or a self-hosted `grafana/otel-lgtm`. The slowest tRPC procedures
   and queries then show up without guessing.
3. **Uptime:** an external check on both health URLs.

None of these are wired in yet, because each needs an account or a vendor choice.

## Costs to start small

Prices checked on 22 December 2026, excluding VAT. Check them again before you buy.

| Stage | What you run                                                                                                | Roughly per month                                                |
| ----- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 0     | One Hetzner CX23 (2 vCPU, 4 GB, €5.99) running web, play and Postgres; R2 within its free tier              | about €6                                                         |
| 1     | One CX33 (4 vCPU, 8 GB, €8.99) for 2 web replicas and Valkey, plus a CX23 for Postgres                      | about €15                                                        |
| 2     | A CX43 (8 vCPU, 16 GB, €16.49) for the apps, plus a managed Postgres with backups and R2 past its free tier | €17 plus the database, whose price varies most between providers |

R2's free tier covers 10 GB of storage, 1 million writes and 10 million reads a month. Past that,
storage costs $0.015 per GB-month ($0.0185 from 1 January 2027 for new pay-as-you-go accounts), and
downloads stay free. Hetzner marked its CX plans as temporarily unavailable when these prices were
read; its CPX plans are the nearest alternative. Osas Cloud's managed compute is billed by that
platform. The external services (Resend, Paddle, Veriff, OpenRouteService, OpenRouter, the Base RPC)
have free or pay-per-use plans, so they cost little until there's traffic.

Sources: [Hetzner cost-optimized plans](https://www.hetzner.com/cloud/cost-optimized),
[Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/).

## Try it locally

`compose.scale.yml` layers Stage 1 onto the normal stack: a Valkey cache, two web replicas and a
Caddy load balancer on port 3000.

```bash
docker compose -f docker-compose.yml -f compose.scale.yml up --build
docker compose -f docker-compose.yml -f compose.scale.yml ps     # web-1 and web-2, both healthy
docker stop skadoosh-web-1                                       # the site keeps answering
WEB_REPLICAS=3 docker compose -f docker-compose.yml -f compose.scale.yml up -d
```

The [tutorial](tutorial/README.md) uses it in its last chapter.

## Left out on purpose

| Technology                | Why not now                                                                                                                                                         | When it would make sense                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| RabbitMQ, Kafka, NATS     | The only queued work (chain operations) must commit with the Kudos ledger in one transaction. A broker would need an outbox table anyway, and adds a server to run. | Many independent consumers of the same events, or event volumes Postgres strains on |
| Kubernetes                | Two containers and a database don't need an orchestrator; Osas Cloud already does deploys, health checks and secrets                                                | Dozens of services, or a team that already runs a cluster                           |
| A separate API service    | The tRPC packages run in-process in Next.js; splitting them adds a network hop and a second deploy for the same code                                                | A public API with its own scaling or release cycle                                  |
| Microservices per domain  | Kudos, licences and chain operations share transactions; splitting them would trade database guarantees for distributed ones                                        | A domain that no longer shares data with the rest                                   |
| Elasticsearch, OpenSearch | Postgres full-text search covers creators and works at this size                                                                                                    | Faceted search over millions of documents                                           |
| Serverless functions      | Next.js runs well as one Node server; migrations, the chain queue and long requests fit a container better                                                          | Spiky traffic with long idle periods                                                |
| Multi-region              | One region plus a CDN serves a global audience well while writes are modest                                                                                         | Latency-sensitive writes from several continents                                    |
