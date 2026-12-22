# Deployment

The repository ships two container images and four phone or desktop apps. Everything is built by
GitHub Actions from `main`; nothing needs a local build to release.

| Artifact                | Source                                            | Published as                                                                                                 |
| ----------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| skaddosh web and API    | [`Dockerfile`](../Dockerfile)                     | `ghcr.io/usmhic/skadoosh:main`, `:sha-<short>` (Osas Cloud deploys add `:staging`, `:production`, `:vX.Y.Z`) |
| skadoosh play           | [`apps/play/Dockerfile`](../apps/play/Dockerfile) | `ghcr.io/usmhic/skadoosh:play`, `:play-sha-<short>`                                                          |
| skaddosh phone app      | `apps/mobile`                                     | Firebase App Distribution, Google Play, App Store                                                            |
| skadoosh play phone app | `apps/play-mobile`                                | Google Play testing track                                                                                    |
| skadoosh play desktop   | `apps/play/src-tauri`                             | Unsigned installers as workflow artifacts (template)                                                         |

## The web image

Multi-stage (`node:24-alpine`), non-root, with a `HEALTHCHECK` on `/api/health` (200 once the
server can reach Postgres, 503 otherwise). `APP_URL` is a **build argument** because it is baked
into the client bundle, so build one image per public address and never promote an image between
environments with different addresses. Runtime settings come from the environment
([configuration.md](configuration.md)); no secret is baked in.

```bash
docker build --build-arg APP_URL=https://skaddosh.example.com -t skaddosh-web .
docker run -d -p 3000:3000 \
  -e DATABASE_URL=postgresql://user:password@db:5432/skaddosh \
  -e AUTH_SECRET="$(openssl rand -base64 32)" \
  -e APP_URL=https://skaddosh.example.com \
  -e MINIO_ENDPOINT=https://s3.example.com -e MINIO_BUCKET=skaddosh \
  -e MINIO_ACCESS_KEY=... -e MINIO_SECRET_KEY=... \
  skaddosh-web
```

On start the entrypoint applies pending migrations under an advisory lock (safe with several
replicas), then starts Next.js. Set `SKIP_MIGRATIONS=true` if your platform runs migrations as a
separate step, and `RUN_SEED=true` only for a demo instance. The bucket must allow public reads of
uploaded files (or sit behind a CDN set as `MINIO_PUBLIC_URL`).

## The play image

The games and their server in one image: a single bundled Node file serving the static build,
`/healthz`, the API and sign-in on port 8080. It creates its database if it's missing and applies
its migrations on start. It runs read-only (`--read-only --tmpfs /tmp` works).

```bash
docker run -d -p 8080:8080 --read-only --tmpfs /tmp \
  -e DATABASE_URL=postgres://user:password@db:5432/skadoosh \
  -e AUTH_SECRET="$(openssl rand -base64 32)" \
  -e PUBLIC_URL=https://games.example.com \
  ghcr.io/usmhic/skadoosh:play
```

[`apps/play/compose.yaml`](../apps/play/compose.yaml) runs it with its own Postgres on a single
server; see [apps/play/README.md](../apps/play/README.md).

## Docker Compose

[`docker-compose.yml`](../docker-compose.yml) at the root is the local integration stack: Postgres,
SeaweedFS (S3-compatible storage), the web app and the games, each with a health check. It
defaults every value to a local-only placeholder so `docker compose up --build` runs on a clean
clone. Those defaults are not secret, so don't expose this stack to the internet as is: for a
single-server deployment, copy it, set real values in `.env` (`POSTGRES_PASSWORD`, `AUTH_SECRET`,
`MINIO_SECRET_KEY`, `APP_URL`) and put a TLS proxy in front.

## Hosted environments (Osas Cloud)

Staging and production for the creator platform run on Osas Cloud. The layout lives in
[`deploy/osascloud/skaddosh.json`](../deploy/osascloud/skaddosh.json) and is applied with
`pnpm osascloud`; [osascloud.md](osascloud.md) covers onboarding, releases and rollbacks. The
workflow stays off until the `OSASCLOUD_URL` variable is set.

## Workflows

| Workflow                     | Runs on                                                          | What it does                                                                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                     | every pull request, pushes to `main`                             | Format, lint, typecheck, tests (Postgres service), builds, both Expo bundles, both images with smoke tests and examples, the compose stack. Needs no secrets. |
| `contracts-ci.yml`           | changes under `packages/contracts`                               | `forge fmt`, build, fuzz tests, ABI drift check, Slither.                                                                                                     |
| `docker.yml`                 | pushes to `main`, manual                                         | Publishes the web image (`main`, `sha-<short>`, optional extra tag) to GHCR.                                                                                  |
| `play-deploy.yml`            | pushes to `main` touching the games, manual                      | Smoke-tests and publishes the multi-arch play image (`play`, `play-<sha>`, `play-sha-<short>`).                                                               |
| `osascloud.yml`              | green `CI` on `main`, tags `v*.*.*`, manual                      | Builds the staging or production web image with that environment's `APP_URL` and deploys it on Osas Cloud.                                                    |
| `release.yml`                | tags `v*.*.*`                                                    | Creates a GitHub release with generated notes (the tag must be on `main`).                                                                                    |
| `contracts-deploy.yml`       | pushes to `main` touching contract sources, manual               | Idempotent CREATE2 deploy to Base Sepolia, or Base by hand, behind environment approval. Skips until secrets exist.                                           |
| `mobile-android-dev.yml`     | pushes to `main` touching `apps/mobile`, manual                  | Signed APK to Firebase App Distribution testers. Skips with a notice until the `development` secrets exist.                                                   |
| `mobile-ios-dev.yml`         | manual                                                           | Signed Ad Hoc IPA to Firebase App Distribution.                                                                                                               |
| `mobile-android-release.yml` | manual on `main` (`production` environment)                      | Signed AAB to Google Play.                                                                                                                                    |
| `mobile-ios-release.yml`     | manual on `main` (`production` environment)                      | Signed IPA to App Store Connect.                                                                                                                              |
| `play-android.yml`           | pull requests and `main` pushes touching the phone games, manual | Type-check and test the games' phone app, build an App Bundle, upload to a Google Play testing track once signing exists.                                     |
| `play-desktop.yml`           | manual                                                           | Template: unsigned macOS and Windows installers (Tauri).                                                                                                      |
| `play-mobile.yml`            | manual                                                           | Template: Tauri mobile builds (debug APK; iOS when `PLAY_IOS_ENABLED`).                                                                                       |
| `screenshots.yml`            | manual, or a branch push whose message has `[screenshots]`       | Refreshes `docs/images` from freshly built images with demo data.                                                                                             |

Every workflow requests the smallest token permissions it needs and cancels superseded runs.
Store and deploy jobs never cancel half-way.

### Variables and secrets

None are needed for CI on pull requests. Deploys turn on as their settings appear:

| For               | Repository or environment settings                                                                                                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web image         | variable `APP_URL` (the public address baked into `docker.yml`'s image)                                                                                                                                                                                       |
| Osas Cloud        | variables `OSASCLOUD_URL`, `OSASCLOUD_WORKSPACE`, `OSASCLOUD_STAGING_APP_URL`, optional `OSASCLOUD_PROJECT`; secret `OSASCLOUD_TOKEN`                                                                                                                         |
| Contracts         | per environment (`base-sepolia`, `base`): secrets `DEPLOYER_PRIVATE_KEY`, `CHAIN_RPC_URL`, optional `ETHERSCAN_API_KEY`; variables `KUDOS_ADMIN_ADDRESS`, `CHAIN_OPERATOR_ADDRESS`, optional `KUDOS_VAULT_ADDRESS`, `KUDOS_SUPPLY_CAP` ([chain.md](chain.md)) |
| Creator phone app | `ANDROID_INTERNAL_*`, `ANDROID_RELEASE_*`, `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `IOS_ADHOC_*`, `IOS_DISTRIBUTION_*`, `APPSTORE_CONNECT_API_*`, `KEYCHAIN_PASSWORD`, `FIREBASE_*` ([mobile-delivery.md](mobile-delivery.md))                                    |
| Games phone app   | secrets `PLAY_ANDROID_KEYSTORE_*`, `PLAY_ANDROID_KEY_*`, `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`; variables `PLAY_PUBLIC_URL`, optional `PLAY_ANDROID_PACKAGE_NAME`, `PLAY_GOOGLE_PLAY_TRACK`                                                                      |

## Releases

The project follows [Semantic Versioning](https://semver.org) and keeps
[CHANGELOG.md](../CHANGELOG.md). To release:

1. Open a pull request that moves the `Unreleased` entries under a new version heading.
2. Merge it into `main` once CI is green.
3. Tag the merge commit: `git tag v0.1.0 && git push origin v0.1.0`.

The tag creates the GitHub release and, when Osas Cloud is configured, builds and deploys the
production image. The phone apps are released by hand from their workflows.
