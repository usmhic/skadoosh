# Running skaddosh on Osas Cloud

Osas Cloud runs skaddosh's hosted environments: it holds their configuration and secrets, queues
deployments, and its runners pull our images and start them. GitHub Actions only builds images and
tells Osas Cloud about them. Osas Cloud is a separate, closed-source project. These are the parts of
it we use.

```
Osas Cloud project "skaddosh"                     deploy/osascloud/skaddosh.json
├── production   (protected: project admins only)
│   ├── web          ghcr.io/usmhic/skadoosh-web:vX.Y.Z port 3000, health /api/health
│   ├── chain-cron   curl loop → web:3000/api/chain/reconcile every 5 min
│   └── postgres     PostgreSQL 16 → POSTGRES_URL → DATABASE_URL
└── staging
    ├── web          ghcr.io/usmhic/skadoosh-web:staging-sha-<commit>
    └── postgres
```

`deploy/osascloud/skaddosh.json` is the source of truth for that layout. `pnpm osascloud apply`
makes the platform match it. It adds and updates things but never deletes them, so remove anything
you no longer need in the dashboard.

## How a change reaches users

| Event                               | What happens                                                                                                                                              |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push to `main`                      | `CI` checks and builds. `Deploy - Osas Cloud` then builds a staging image with the staging `APP_URL`, records it in the staging registry, and deploys it. |
| Tag `vX.Y.Z` on `main`              | `Release` creates the GitHub release. `Deploy - Osas Cloud` builds the production image, records it in the production registry, and deploys it.           |
| Manual run of `Deploy - Osas Cloud` | Deploys any image to either environment.                                                                                                                  |
| Issue labelled for deploy           | Optional. See [Issue tracker](#issue-tracker).                                                                                                            |

Deployments replace the running container only after `/api/health` returns 200. That route answers
once the server can reach Postgres. Migrations run in `docker-entrypoint.sh` before the server
starts. If a deployment never becomes healthy, the previous container keeps serving.

**Why images are not promoted from staging to production:** `APP_URL` is baked into the client
bundle at build time (`next.config.ts`). Promoting a staging image would ship the staging URL to
production, so each environment gets its own build. Workflows only redeploy.

## Onboarding (once)

1. **Runner.** In Osas Cloud, go to **Workspace settings → Runners** and either add a runner to a
   server you own (`docker run … ghcr.io/usmhic/osas.cloud-runner`) or choose **Managed server**.
   Managed compute allows 5 services and 2 databases by default. This layout uses 3 services and
   2 databases.
2. **API token.** Go to **Workspace settings → API tokens**. A project admin must create it,
   because production is protected and a token acts with its creator's role.
3. **Registry access.** If the `ghcr.io/usmhic/skadoosh-web` package is private, add `ghcr.io` with a
   `read:packages` token under **Project settings → Registry credentials**. This page appears after
   step 4 creates the project.
4. **Apply the layout.** From the repository root:

   ```bash
   export OSASCLOUD_URL=https://<your platform> OSASCLOUD_WORKSPACE=<workspace> OSASCLOUD_TOKEN=apk_…
   pnpm osascloud plan     # what would change
   pnpm osascloud apply
   ```

5. **Secrets.** Import the production file and check the key list before you send it. The import
   leaves out `DATABASE_URL`, which Osas Cloud manages, and the local-only keys listed in the
   manifest.

   ```bash
   pnpm osascloud secrets import production .env.prod --dry-run
   pnpm osascloud secrets import production .env.prod
   ```

   Do the same for staging with its own file. Staging uses its own `MINIO_BUCKET`
   (`skaddosh-staging`) and Paddle sandbox, which are set as shared variables. A secret with the
   same key overrides them.

6. **Production data.** Production gets a new, empty managed Postgres. Before its first deploy,
   restore the current database into it. Tunnel to the database through the runner host (see the
   Osas Cloud docs, _Databases → Connecting_) and run `pg_dump` against the old `DATABASE_URL`,
   then `pg_restore` into the new one. If you deploy first, migrations create an empty schema and
   the restore conflicts with it.
7. **Staging URL.** Deploy staging once with `pnpm osascloud deploy staging` (this uses the
   manifest's placeholder image) and copy the URL the deployment reports. Then:

   ```bash
   OSASCLOUD_STAGING_APP_URL=https://… pnpm osascloud apply   # sets staging APP_URL
   ```

8. **GitHub.** Add these under repository _Settings → Secrets and variables → Actions_:

   | Name                        | Kind     | Value                                                              |
   | --------------------------- | -------- | ------------------------------------------------------------------ |
   | `OSASCLOUD_URL`             | variable | Platform address. The deploy workflow stays off until this is set. |
   | `OSASCLOUD_WORKSPACE`       | variable | Workspace slug                                                     |
   | `OSASCLOUD_PROJECT`         | variable | Optional. Defaults to `skaddosh`.                                  |
   | `OSASCLOUD_STAGING_APP_URL` | variable | Staging URL from step 7. Staging deploys stay off until it is set. |
   | `OSASCLOUD_TOKEN`           | secret   | Token from step 2                                                  |

9. **People.** Invite the team on the workspace **Teams** page. Give them access with a team role: **developer** can deploy staging, **viewer** can only look. Production stays limited to
   project admins.

## Day to day

| Task                                                      | Dashboard / mobile app                                  | CLI (`pnpm osascloud …`)                                        |
| --------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| See what is running                                       | Project page                                            | `status [env]`                                                  |
| Ship to production                                        | Tag `vX.Y.Z` on `main`                                  | `release production --image ghcr.io/usmhic/skadoosh-web:vX.Y.Z` |
| Redeploy after changing secrets                           | Workflows → _Redeploy staging_ / _Redeploy production_  | `run redeploy-staging`                                          |
| Roll back                                                 | Service → Deployments → Roll back                       | `rollback <env> web <deployment id>`                            |
| Read logs                                                 | Service → Logs                                          | `logs <env> [service]`                                          |
| Change a secret                                           | Environment → Secrets                                   | `secrets import <env> <file>`                                   |
| Change layout (services, databases, variables, workflows) | Change `deploy/osascloud/skaddosh.json` and run `apply` | `plan`, then `apply`                                            |
| Audit who did what                                        | Workspace → Activity                                    | —                                                               |

Changing a variable or secret takes effect only after the next deploy. Every secret reveal is
written to the activity log.

The Osas Cloud `/admin` page is the platform operator's inbox for new project requests. It is not
where you manage this project. Use the workspace pages instead.

## Issue tracker

In **Workspace settings → Integrations**, connect **GitHub Issues**. Then, in **Project settings →
Issue tracker**, choose `usmhic/skadoosh`:

- **Comment on deploys.** A finished deployment comments on the issues its commit message or branch
  mentions (`#42`, `closes #7`), at most five per deployment.
- **Move the issue when a deploy goes live.** This is optional and only happens on success.
- **Deploy when an issue moves.** This is optional. Point it at a label such as `deploy:staging`
  and the staging environment. Osas Cloud refuses board-triggered deploys to protected environments
  by design, and it allows at most 5 board-triggered deploys per 10 minutes.

## Scheduled work

Osas Cloud has no scheduler, so `chain-cron` is a small service on the production network. Every
five minutes it calls `POST http://web:3000/api/chain/reconcile` with `CRON_SECRET`, as
`docs/chain.md` requires. It does nothing unless `CHAIN_ENABLED=true` and `CRON_SECRET` are set.

## What stays outside Osas Cloud

- **Backups.** Osas Cloud does not back up databases. Run `pg_dump` from cron on the runner host
  (`docker exec apk-db-<database id> pg_dump …`). The database page shows the container name.
- **Domains and TLS.** Managed compute publishes services under its own HTTPS domain. To serve
  `skadoosh.osas.cloud` and creator subdomains (`<user>.skadoosh.osas.cloud`, `apps/web/src/proxy.ts`),
  put a reverse proxy with a wildcard certificate in front of the production `web` service.
- **Object storage.** Uploads go to the external S3-compatible storage named by `MINIO_ENDPOINT`. The Osas Cloud
  marketplace MinIO template is not used: the runner wraps a service's start command in `sh -c`,
  which the MinIO image's entrypoint does not accept.
- **Mobile builds and contracts.** These stay in their GitHub Actions workflows (`mobile-*.yml`,
  `contracts-*.yml`).
