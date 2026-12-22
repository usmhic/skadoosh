# Quest 5: Scale it out

**Goal:** run the creator platform the way it runs when traffic grows, then switch a server off
and watch nothing break.

Read the short version of [docs/scaling.md](../scaling.md) first. Its idea in one line: keep
each web server disposable, so growing means adding copies.

## 1. Start two web servers

Stop the stack from the earlier quests (`docker compose down`), then layer `compose.scale.yml` on
top:

```bash
docker compose -f docker-compose.yml -f compose.scale.yml up --build -d --wait
docker compose -f docker-compose.yml -f compose.scale.yml ps
```

You now have:

| Service            | Role                                                                      |
| ------------------ | ------------------------------------------------------------------------- |
| `web` × 2          | Two copies of the creator platform, `skadoosh-web-1` and `skadoosh-web-2` |
| `lb`               | Caddy, a load balancer on port 3000 that spreads requests over both       |
| `cache`            | Valkey, which both copies use for rate limits (`REDIS_URL`)               |
| `db`, `s3`, `play` | Same as before                                                            |

Open <http://localhost:3000>: it looks exactly the same, which is the point.

## 2. Ask the load balancer what it sees

```bash
docker compose -f docker-compose.yml -f compose.scale.yml exec lb \
  wget -qO- http://localhost:2019/reverse_proxy/upstreams
```

Two addresses, one per web server. Caddy finds them through Docker's DNS every few seconds
(`deploy/compose/Caddyfile`), so a new copy joins on its own.

## 3. Break something

```bash
docker stop skadoosh-web-1
for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w '%{http_code} ' localhost:3000/api/health; done
```

Six `200`s. Caddy's health check (`/api/health`) noticed the stopped server and sent everything to
the other one. Start it again with `docker start skadoosh-web-1`.

Why could you just stop a server? Because it held nothing of its own:

- **Data and sessions** are in Postgres, so you stay signed in whichever copy answers.
- **Uploads** are in S3 storage, so an image uploaded through one copy shows on the other.
- **Rate limits** are in Valkey. Without it, each copy would count separately and a busy account
  would get twice the limit. Look at `packages/api/src/lib/rate-limit.ts` to see both paths.
- **Migrations** run under a Postgres advisory lock, so two copies starting at once don't fight.

## 4. Add a third

```bash
WEB_REPLICAS=3 docker compose -f docker-compose.yml -f compose.scale.yml up -d --wait
```

Ask Caddy again (step 2): three addresses.

## Checkpoint

Answer from [scaling.md](../scaling.md) (answers below):

1. Which setting would you need before running two copies in production, and what goes wrong
   without it?
2. Why does skaddosh use a Postgres table for on-chain operations instead of RabbitMQ?

<details>
<summary>Answers</summary>

1. The `MINIO_*` storage settings. Without them, uploads are written to one container's disk,
   and the other copies can't see them.
2. Each operation has to be saved in the same transaction as the Kudos ledger rows it belongs to.
   A separate broker can't join that transaction, so it would need an extra table anyway, and it
   adds a server to run and watch.

</details>

## Side quest

Peek into Valkey while you use the app's travel search (it's rate-limited per account):

```bash
docker compose -f docker-compose.yml -f compose.scale.yml exec cache valkey-cli --scan --pattern 'skaddosh:rate:*'
```

Travel search needs an OpenRouteService key (see [travel.md](../travel.md)), so without one you
won't see keys appear. That's fine: the tests in `packages/api/src/lib/trips.test.ts` cover the
fallback.

## Tidy up and what's next

```bash
docker compose -f docker-compose.yml -f compose.scale.yml down -v
```

That's the tour. From here:

- Pick an issue, branch from `main` and follow [CONTRIBUTING.md](../../CONTRIBUTING.md).
- Read [architecture.md](../architecture.md) for the decisions behind the layout.
- Read how changes reach users in [deployment.md](../deployment.md): CI, images and releases.

Thanks for playing!
