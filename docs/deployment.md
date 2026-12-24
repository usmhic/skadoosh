# Deployment

To offer only the games, with no accounts and no leaderboard, any static host will do: see
[the website](../apps/play/README.md#the-website). The rest of this page is about the full server.

One image, `ghcr.io/usmhic/skadoosh-play` (linux/amd64 and linux/arm64), holds the games and their
server. It needs a Postgres.

| Tag                      | Published when                      | Use it for                                 |
| ------------------------ | ----------------------------------- | ------------------------------------------ |
| `main`                   | every push to `main` that passed CI | the newest code                            |
| `X.Y.Z`, `X.Y`, `latest` | a `vX.Y.Z` tag is pushed on `main`  | production; pin `X.Y.Z`                    |
| `sha-<7>`                | both of the above                   | pinning or rolling back to an exact commit |

The old `ghcr.io/usmhic/skadoosh:play` tag still follows `main` for existing servers.

## Run it on a server

With your own Postgres:

```bash
docker run -d --name skadoosh -p 8080:8080 --restart unless-stopped \
  --read-only --tmpfs /tmp \
  -e DATABASE_URL=postgres://user:password@db:5432/skadoosh \
  -e AUTH_SECRET="$(openssl rand -base64 32)" \
  -e PUBLIC_URL=https://games.example.com \
  ghcr.io/usmhic/skadoosh-play:main
```

Keep `AUTH_SECRET` the same across restarts, or everyone is signed out. The server listens on port
8080, answers `/healthz` once it can reach Postgres, and creates and migrates its database on
start. Put a TLS proxy in front. Every setting is in
[apps/play/README.md](../apps/play/README.md#settings).

Or with a bundled Postgres:

```bash
cp apps/play/.env.example apps/play/.env        # set AUTH_SECRET, PUBLIC_URL, POSTGRES_PASSWORD
docker compose -f apps/play/compose.yaml up -d
```

To update, pull the image and start it again; the database keeps everything.

## Backups

The root `docker-compose.yml` has a `backup` profile that dumps the database daily, one file per
weekday. Copy the files off the machine, and test a restore now and then:

```bash
docker compose --profile backup up -d
docker compose cp backup:/backups/skadoosh_play-Mon.dump .
docker compose exec -T db createdb -U skaddosh restore_test
docker compose exec -T db pg_restore -U skaddosh --dbname=restore_test --no-owner < skadoosh_play-Mon.dump
```

## Workflows

| Workflow           | Runs on                                               | What it does                                               |
| ------------------ | ----------------------------------------------------- | ---------------------------------------------------------- |
| `ci.yml`           | pull requests, pushes to `main`                       | All checks, the image with a smoke test, the compose stack |
| `docker.yml`       | green `CI` on `main`, `v*.*.*` tags, manual on `main` | Publishes the image                                        |
| `release.yml`      | `v*.*.*` tags                                         | Creates the GitHub release                                 |
| `play-desktop.yml` | manual                                                | Unsigned macOS and Windows installers                      |
| `screenshots.yml`  | manual, or `[screenshots]` in a branch commit         | Refreshes `docs/images`                                    |

None of them needs a secret.

## Releases

Move the `Unreleased` entries in [CHANGELOG.md](../CHANGELOG.md) under a new version, merge to
`main`, then tag that commit `vX.Y.Z` and push the tag.
