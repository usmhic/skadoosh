# Scaling and hosting

How skaddosh and skadoosh play should run as they grow: where each piece is hosted, what changes
at each stage, what it costs to start, and which supporting services were added, put off or left
out, and why.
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
  size; see [Supporting services considered](#supporting-services-considered).
- **Start small:** one small server, object storage on a free tier, and external services on their
  free plans. [Rough monthly cost](#rough-monthly-cost) gives the ranges.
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
on a server you own or on its managed compute. The table names the kind of host each piece needs,
with a few providers that fit, so the plan holds wherever you deploy.

| Piece                   | Kind of host                                    | Example providers                              | Why                                                                                             |
| ----------------------- | ----------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `apps/web`              | Container platform or a VM running Docker       | Osas Cloud, Hetzner, Scaleway                  | One container serves pages and the API; health check `/api/health`; add replicas to grow        |
| `apps/play-server`      | The same, as a second service                   | Osas Cloud, Hetzner, Scaleway                  | Stateless: leaderboard, sign-in and limits live in its own database; health check `/healthz`    |
| Postgres                | Managed Postgres with backups, or one VM        | Osas Cloud, Scaleway, Neon                     | Data, sessions, the Kudos ledger and the chain queue in one transactional store                 |
| Uploads                 | S3-compatible object storage                    | Cloudflare R2, Scaleway Object Storage, AWS S3 | Shared by every replica; R2 charges nothing for downloads, which is most of a gallery's traffic |
| Cache (from 2 replicas) | Managed Redis or Valkey, or the `cache` profile | Upstash, Scaleway, a Valkey container          | Keeps per-account rate limits exact across replicas (`REDIS_URL`)                               |
| DNS, TLS, CDN           | CDN in front of both apps                       | Cloudflare, Bunny                              | Caches `/_next/static`, the games' assets and uploads close to readers                          |
| Email                   | Transactional email API                         | Resend (built in)                              | Sign-up, password and Kudos emails                                                              |
| Images                  | Container registry                              | GitHub Container Registry                      | Built only after CI passes ([deployment.md](deployment.md#image-names-and-tags))                |
| Phone apps              | App stores                                      | App Store, Google Play (Fastlane, EAS)         | They only call the public HTTPS APIs                                                            |
| Contracts               | An RPC provider for Base                        | Alchemy, Infura, QuickNode                     | Optional mirror of Kudos; the off-chain ledger stays the source of truth ([chain.md](chain.md)) |

**Region and data.** Pick an EU region close to your readers (for a Moroccan audience: Paris,
Frankfurt or Amsterdam) and keep the database, storage and app in the same one. Personal data of
people in Morocco falls under law 09-08 (overseen by the CNDP), and of people in the EU under the
GDPR; check what each requires for your case with someone qualified. The app already keeps
identity documents out and personal data off-chain ([identity.md](identity.md)).

skadoosh play isn't in `deploy/osascloud/skaddosh.json` yet. Adding it there as a second service
with its own database gives it the same deploy and health-check flow as the web app.

## Growth stages

Each stage starts when something specific happens, not on a schedule. Stay on a stage until its
trigger appears.

### Stage 1: one server

The cheapest way to go live. Both apps and Postgres run on one server with compose (or on Osas
Cloud's managed compute). Uploads go to object storage from day one, so the next stage needs no
data move, and the `backup` profile dumps both databases every day.

```mermaid
flowchart LR
  user[Readers] --> proxy[TLS proxy]
  proxy --> web[web] & play[play-server]
  web --> pg[(Postgres)]
  play --> pg
  web --> s3[(Object storage)]
  backup[backup profile] --> pg
```

**Move on when** CPU or memory stays above about 70%, or you want deploys without downtime.

### Stage 2: managed and scaled out

Two or more web replicas behind a load balancer, a managed Postgres with backups, object storage
behind a CDN, and transactional email. Set `REDIS_URL` to a small Valkey so rate limits hold across
replicas. Nothing else changes: migrations already run under an advisory lock, the seed is
idempotent, sessions are in Postgres and uploads are in S3. `compose.scale.yml` is this stage on a
laptop.

```mermaid
flowchart LR
  user[Readers] --> cdn[CDN]
  cdn --> lb[Load balancer]
  lb --> w1[web 1] & w2[web 2]
  cdn --> play[play-server]
  w1 & w2 --> pg[(Managed Postgres)]
  w1 & w2 --> cache[(Valkey)]
  play --> pg
  cdn --> s3[(Object storage)]
```

**Move on when** Postgres becomes the bottleneck, connections run out, or slow requests come from
email, AI or chain calls.

### Stage 3: when traffic demands it

- **Connections.** Each web replica opens up to 10 Postgres connections (the `postgres` driver's
  default), so ten replicas reach Postgres's default limit of 100. Put PgBouncer in transaction
  mode in front; the app already disables prepared statements (`prepare: false`), which that mode
  needs.
- **Reads.** Add a read replica for the read-heavy pages (explore, portfolios, the play
  leaderboard). Check slow queries and indexes first: they're the cheapest fix.
- **Background work.** Move emails, AI translation and chain submissions into Postgres-backed jobs
  (pg-boss or graphile-worker) run by a worker process built from the same image.
- **Visibility.** Add error tracking and traces ([Observability](#observability)).

```mermaid
flowchart LR
  lb[Load balancer] --> w[web replicas]
  w --> bouncer[PgBouncer] --> pg[(Postgres primary)]
  w -.->|reads| replica[(Read replica)]
  worker[worker] --> bouncer
  w --> cache[(Valkey)]
  w & worker --> otel[Traces and errors]
```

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

None of these are wired in yet, because each needs an account or a vendor choice. Error tracking
will use one setting, `SENTRY_DSN`, the same name as in the other usmhic projects.

## Rough monthly cost

Estimates only, as ranges; check each provider's current prices before you choose.

| Stage | What you run                                                                      | Roughly per month                |
| ----- | --------------------------------------------------------------------------------- | -------------------------------- |
| 1     | One small VM (2 vCPU, 4 GB) for both apps and Postgres; storage on a free tier    | about €5 to €15                  |
| 2     | A bigger VM or two for the replicas and Valkey, managed Postgres, storage and CDN | about €30 to €100                |
| 3     | Several app servers, a larger managed Postgres with a replica, a worker, tracing  | €150 and up, mostly the database |

Object storage and CDN usually stay cheap for a gallery because reading files costs little or
nothing at providers like Cloudflare R2. The external services (Resend, Paddle, Veriff,
OpenRouteService, OpenRouter, the Base RPC) have free or pay-per-use plans, so they cost little
until there's traffic.

## Try it locally

`compose.scale.yml` layers Stage 2 onto the normal stack: a Valkey cache, two web replicas and a
Caddy load balancer on port 3000. For the cache alone, `docker compose --profile cache up`.

```bash
docker compose -f docker-compose.yml -f compose.scale.yml up --build
docker compose -f docker-compose.yml -f compose.scale.yml ps     # web-1 and web-2, both healthy
docker stop skadoosh-web-1                                       # the site keeps answering
WEB_REPLICAS=3 docker compose -f docker-compose.yml -f compose.scale.yml up -d
```

The [tutorial](tutorial/README.md) uses it in its last chapter.

## Supporting services considered

Each service is added to the code only when it removes a real limit. Added services are opt-in:
an environment variable or a compose profile, with today's behaviour as the default.

| Service                             | Decision   | Why, or what would change it                                                                                                               |
| ----------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Valkey or Redis (cache)             | Added      | Per-account rate limits must hold across web replicas. `REDIS_URL` and the `cache` profile; without them each replica keeps its own limits |
| Database backups                    | Added      | The `backup` profile dumps both databases daily ([deployment.md](deployment.md#backups)); managed Postgres brings its own                  |
| Load balancer                       | Added      | Caddy in `compose.scale.yml` shows two replicas sharing the work; in production the platform's balancer does this                          |
| Object storage                      | Added      | Already required for more than one replica (`MINIO_*`); SeaweedFS locally                                                                  |
| CDN                                 | Later      | At go-live: put Cloudflare or similar in front of both apps                                                                                |
| Postgres job queue                  | Later      | When emails, AI or chain calls slow requests: pg-boss or graphile-worker, in the same database                                             |
| PgBouncer, read replica             | Later      | When connections run out or reads load the primary (Stage 3)                                                                               |
| Error tracking (`SENTRY_DSN`)       | Later      | Sentry or the self-hosted GlitchTip, once an account is chosen                                                                             |
| Traces and metrics (OpenTelemetry)  | Later      | Next.js supports it through `instrumentation.ts`; send to Grafana Cloud or a self-hosted `grafana/otel-lgtm`                               |
| Search (Meilisearch, Typesense)     | Later      | When search needs faceting or ranking that Postgres full-text and `pg_trgm` can't do well                                                  |
| Local mail catcher (`mail` profile) | Later      | The app sends through Resend's API and prints emails to the log without a key; Mailpit needs an SMTP option first                          |
| RabbitMQ, Kafka, NATS               | Not needed | Chain operations must commit with the Kudos ledger in one transaction; a broker can't join it and adds a server to run                     |
| Kubernetes                          | Not needed | Two containers and a database don't need an orchestrator; Osas Cloud already does deploys, health checks and secrets                       |
| A separate API service              | Not needed | The tRPC packages run in-process in Next.js; splitting them adds a network hop and a second deploy for the same code                       |
| Microservices per domain            | Not needed | Kudos, licences and chain operations share transactions                                                                                    |
| Elasticsearch, OpenSearch           | Not needed | Postgres full-text search covers creators and works at this size                                                                           |
| Serverless functions                | Not needed | Migrations, the chain queue and long requests fit a container better                                                                       |
| Multi-region                        | Not needed | One region plus a CDN serves a global audience well while writes are modest                                                                |
