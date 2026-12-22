# Quest 1: Boot the world

**Goal:** run the creator platform and the games, and know which folder each piece comes from.

## Start everything

```bash
docker compose up --build
```

The first build takes a few minutes. Compose starts four services. Run `docker compose ps` in
another terminal to see them become healthy:

| Service | What it is                                         | Code                                         |
| ------- | -------------------------------------------------- | -------------------------------------------- |
| `db`    | Postgres 16, with two databases: skaddosh and play | schemas in `packages/db`, `apps/play-server` |
| `s3`    | SeaweedFS, an S3-compatible store for uploads      | used by `apps/web/src/lib/storage.ts`        |
| `web`   | The creator platform: pages and API                | `apps/web` + `packages/api`, `auth`, `db`    |
| `play`  | The games, their leaderboard and sign-in           | `apps/play` + `apps/play-server`             |

On its first start `web` applies the database migrations and loads fictional demo data.

## Look around

- <http://localhost:3000>: skaddosh. Open **Explore** and a few works and projects.
- <http://localhost:8080>: skadoosh play. Pick a game, play a round, then open the leaderboard.
- <http://localhost:3000/api/health> answers `{"ok":true}` once the server can reach Postgres.
  Deploys wait for exactly this before sending traffic to a new container.

## Peek at the API

The pages talk to the server through tRPC, and you can call it too:

```bash
curl -s localhost:3000/api/trpc/discover.mediums
```

You get JSON wrapped as `{"result":{"data":{"json": ...}}}`: the counts behind Explore's filter.
That procedure lives in `packages/api/src/routers/discover.ts`; search it for `mediums:`.

## Checkpoint

- `docker compose ps` shows every service as `healthy`.
- You can name the folder that serves <http://localhost:8080> (answer below).

<details>
<summary>Answer</summary>

`apps/play-server` serves the games' built files from `apps/play`, plus `/api` for the
leaderboard and `/api/auth` for sign-in. Both are inside one image, built from
`apps/play/Dockerfile`.

</details>

## Side quest

Open `docker-compose.yml` and find where `web` learns the address of the database and of the S3
store. Why does the browser load images from `localhost:9000` while the server uploads to
`s3:8333`? (Hint: `MINIO_PUBLIC_URL` in [configuration.md](../configuration.md#storage).)

Leave the stack running for Quest 2. Next: [Follow a Kudo](02-follow-a-kudo.md).
