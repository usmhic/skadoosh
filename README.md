<div align="center">

# ✍️ skaddosh

### Original work finds its first believers here.

**A gallery for original, human-made work, and the people who help it happen.**
Verified creators show art, design, software, music, writing, and more. Supporters
appreciate with **Hot Kudos**, back projects early with **Cold Kudos**, buy clear
**licences**, or **contribute** under agreements that share credit and income.
Kudos never quietly turn into ownership. Every right is spelled out, hashed, and
optionally on record on Base. **Travel collections** pin photos and stories to the
places the work was made, on a map.

<br />

[![Live demo](https://img.shields.io/badge/▶_Live_demo-skadoosh.osas.cloud-918781?style=for-the-badge&labelColor=1C1917)](https://skadoosh.osas.cloud)
[![Read](https://img.shields.io/badge/📚_Start_reading-Explore_works-918781?style=for-the-badge&labelColor=1C1917)](https://skadoosh.osas.cloud)
[![Studio](https://img.shields.io/badge/🖋_Creator_studio-Write_something-918781?style=for-the-badge&labelColor=1C1917)](https://skadoosh.osas.cloud/studio)

[![iOS](https://img.shields.io/badge/iOS-Coming_soon-1C1917?style=for-the-badge&logo=apple&logoColor=white)](#mobile-apps)
[![Android](https://img.shields.io/badge/Android-Coming_soon-1C1917?style=for-the-badge&logo=android&logoColor=white)](#mobile-apps)

<br />

[![Web CI](https://github.com/usmhic/skadoosh/actions/workflows/web-ci.yml/badge.svg)](https://github.com/usmhic/skadoosh/actions/workflows/web-ci.yml)
[![Android CI](https://github.com/usmhic/skadoosh/actions/workflows/mobile-android-dev.yml/badge.svg)](https://github.com/usmhic/skadoosh/actions/workflows/mobile-android-dev.yml)
[![iOS CI](https://github.com/usmhic/skadoosh/actions/workflows/mobile-ios-release.yml/badge.svg)](https://github.com/usmhic/skadoosh/actions/workflows/mobile-ios-release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

<sub>Next.js 16 · React 19 · tRPC · Drizzle · PostgreSQL · Expo · Turborepo · typed end to end</sub>

</div>

---

Local setup, shared workspace ports, environment conventions, and `dev` workflows:
[Local development](./docs/development.md).
Review scope, validation evidence, workflow changes, and bot cleanup:
[Review log](docs/REVIEW_LOG.md).

## 🎬 Try the demo

| Where            | Link                                                                 | What you'll see                                                         |
| ---------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 🖼 **Explore**   | **[skadoosh.osas.cloud](https://skadoosh.osas.cloud)**               | The gallery by medium, project pages, licences, contributors, and Kudos |
| 🖋 **Studio**    | **[skadoosh.osas.cloud/studio](https://skadoosh.osas.cloud/studio)** | The creator surface — works, drafts, publishing controls                |
| 🎨 **Portfolio** | [skadoosh.osas.cloud](https://skadoosh.osas.cloud)                   | Public creator pages, projects, contact, and analytics                  |

> 💡 **One app, no separate backend.** `packages/api`, `packages/auth`, and `packages/db` _are_
> the backend — they run in-process inside the Next.js app. Clone it, run one command, and the
> whole platform is on your machine with seeded demo content.

## 📛 A note on the name

This repository lives at `github.com/usmhic/skadoosh` — the product and internal package scope
(`@skaddosh/*`) are spelled **skaddosh**, while the GitHub repo name is **skadoosh**. Both are
intentional; just be aware which one a given URL needs. See
[docs/package-naming.md](./docs/package-naming.md).

## 🗺️ What's inside

|     | Surface                 | Highlights                                                                                                                                                                                                |
| --- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🖼  | **Explore**             | A masonry gallery filtered by medium, with modes (For you, Following, Rising, Seeking backers, Open to collaborators, New voices)                                                                         |
| 🧭  | **Projects**            | Project pages with stages, milestones, a process log, open roles, backers, contributors, licences, and an AI-use disclosure                                                                               |
| 📜  | **Licensing**           | Personal, Commercial, and Exclusive licences with plain terms and verifiable certificates                                                                                                                 |
| 🤝  | **Contributors**        | Two-sided agreements with credit, optional income splits, and co-ownership, all hashed and attested                                                                                                       |
| ✅  | **Verification**        | Veriff identity checks for creators. Only the result and country are kept, never documents                                                                                                                |
| ⛓  | **On-chain (optional)** | Kudos as a closed-loop ERC-20 on Base, and a hash-only `CreativeRegistry` for works, credits, and licences                                                                                                |
| 🗺️  | **Travel collections**  | Gallery collections of places, each with photos and a story, on a Leaflet map with the journey drawn between them (OpenRouteService), linked to projects                                                  |
| K   | **Kudos**               | Hot Kudos to give, Cold Kudos to back projects, milestone releases, capped returns, and a full wallet history                                                                                             |
| 🏅  | **Reputation**          | Signals you can check (backed by, delivered, supports, early believer) instead of follower counts                                                                                                         |
| 📚  | **Reader**              | Reading experience, translations, and confidential unlocks                                                                                                                                                |
| 🖋  | **Creator**             | Studio, pieces, projects, drafts, and publishing controls                                                                                                                                                 |
| 🎨  | **Portfolio**           | Public pages, projects, contact forms, analytics, premium features                                                                                                                                        |
| 📱  | **Mobile**              | Expo app with Explore, Travel, project pages (give Kudos, licence, see contributors), Kudos, Verify, read, and studio                                                                                     |
| 🔎  | **AI translation**      | OpenRouter-backed translation of published works into the four reading languages                                                                                                                          |
| 🌍  | **i18n**                | Shared i18next localization across web and mobile                                                                                                                                                         |
| 🎲  | **skaddosh play**       | A gallery of small puzzle games, starting with Frames: spot the hidden rule, paint the answer, earn play Kudos and Supernova stars. Static Docker image, no sign-in. See [apps/play](apps/play/README.md) |

## 🧱 Tech stack

| Layer        | Stack                                                                          |
| ------------ | ------------------------------------------------------------------------------ |
| Web          | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Radix UI, tRPC      |
| Mobile       | Expo, React Native, tRPC client                                                |
| API          | tRPC (`packages/api`), typed end-to-end with the web and mobile clients        |
| Auth         | Better Auth (`packages/auth`)                                                  |
| Database     | PostgreSQL via Drizzle ORM (`packages/db`)                                     |
| i18n         | i18next (`packages/i18n`)                                                      |
| Integrations | Paddle (billing), OpenRouter (AI translation), Resend (email), MinIO (uploads) |
| CI/CD        | GitHub Actions → GHCR (`ghcr.io/usmhic/skadoosh`)                              |

## 🚀 Quick start

Prefer [mise](https://mise.jdx.dev) to install the pinned Node/pnpm versions — run `mise install`
from the repo root (see `mise.toml`).

```bash
git clone https://github.com/usmhic/skadoosh.git && cd skadoosh

# 1) Install
pnpm install

# 2) Environment
cp .env.example .env       # PowerShell: Copy-Item .env.example .env
# Set DATABASE_URL and AUTH_SECRET for native development.
# For Compose, also set POSTGRES_PASSWORD, MINIO_ACCESS_KEY, and MINIO_SECRET_KEY.

# 3) Prepare the database and start development
pnpm db:prepare
pnpm dev
```

☕ Then open **http://localhost:3000** — the seed script gives you demo content to click through
immediately.

Prefer containers? `docker compose up --build` from the repo root starts Postgres, MinIO, and the
web app together.

## 🛠️ Development workflow

```bash
pnpm dev         # db:prepare + turbo dev
pnpm dev:web     # db:prepare + web app only
pnpm dev:mobile  # db:prepare + mobile app only
pnpm build       # turbo build
pnpm lint        # type-check (tsc --noEmit) across all packages, via turbo
pnpm test        # unit tests (Kudos economy rules), via turbo

pnpm db:prepare  # ensure DB exists, sync schema, seed
pnpm db:deploy   # migrate + seed for start/prod-like flow
pnpm db:migrate  # drizzle migration apply
pnpm db:seed     # seed baseline/demo data
pnpm db:studio   # open Drizzle Studio
```

## 🏛️ Architecture at a glance

```
skadoosh/
├── apps/
│   ├── web/     Next.js 16 app (reader, creator, portfolio, billing)
│   └── mobile/  Expo app (read, discover, studio workflows)
├── packages/
│   ├── api/     Shared tRPC router  ─┐
│   ├── auth/    Better Auth setup   ─┼─ the backend, running in-process
│   ├── db/      Drizzle schema      ─┘
│   ├── i18n/    Shared localization layer
│   └── ui/      Shared UI components and styles
└── scripts/     Workspace automation and env tooling
```

A Turborepo monorepo: one deployable Next.js app (`apps/web`) that pulls in shared, typed
packages, plus an Expo mobile app that talks to the web app's tRPC API. There's no separate
backend service. Full breakdown in [docs/architecture.md](./docs/architecture.md).

## 📁 Repository structure

| Path                                                          | Purpose                                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------------- |
| [`apps/web/`](./apps/web)                                     | Next.js app — the only deployable service; hosts the API routes too |
| [`apps/mobile/`](./apps/mobile)                               | Expo app, calls the web app's tRPC API                              |
| [`packages/api/`](./packages/api)                             | tRPC router definitions, shared by web and mobile                   |
| [`packages/auth/`](./packages/auth)                           | Better Auth configuration                                           |
| [`packages/db/`](./packages/db)                               | Drizzle schema, migrations, and seed scripts                        |
| [`packages/i18n/`](./packages/i18n)                           | Shared localization layer                                           |
| [`packages/ui/`](./packages/ui)                               | Shared UI components and styles                                     |
| [`packages/typescript-config/`](./packages/typescript-config) | Shared `tsconfig.json` bases                                        |
| [`scripts/`](./scripts)                                       | Workspace automation (env loader used by Turbo tasks)               |

## 🔧 Environment variables

Copy [`.env.example`](.env.example) to `.env` (and to `.env.prod` for production values) and fill
values locally; the tracked template keeps secrets empty. Native development requires `DATABASE_URL` and `AUTH_SECRET`. The
Compose stack also requires `POSTGRES_PASSWORD`, `MINIO_ACCESS_KEY`, and `MINIO_SECRET_KEY`.
Paddle, OpenRouter (AI), Resend (email), OAuth, travel collections (`ORS_API_KEY`, see [docs/travel.md](./docs/travel.md)), identity verification (`IDENTITY_PROVIDER`, `VERIFF_*`), and
on-chain Kudos (`CHAIN_*`, `KUDOS_TOKEN_ADDRESS`, `CREATIVE_REGISTRY_ADDRESS`, `CRON_SECRET`)
remain optional. Each feature switches itself off when its variables are missing. See
[docs/identity.md](./docs/identity.md), [docs/chain.md](./docs/chain.md), and
[docs/development.md](./docs/development.md#environment) for details.

⚠️ The install hook prepares the database only when `.env` already exists. On a fresh clone,
configure the environment first and run `pnpm db:prepare` explicitly. Set `SKIP_DB_PREPARE=true`
in the shell to skip the hook in automation.

## Mobile apps

<div align="center">

[![iOS](https://img.shields.io/badge/iOS-Coming_soon-1C1917?style=for-the-badge&logo=apple&logoColor=white)](#mobile-apps)
[![Android](https://img.shields.io/badge/Android-Coming_soon-1C1917?style=for-the-badge&logo=android&logoColor=white)](#mobile-apps)

</div>

📱 **The App Store and Play Store listings aren't live yet** — CI already produces signed Android
and iOS builds and ships them to testers, and public store submission is next. Until then, running
it takes about a minute:

```bash
pnpm dev:mobile
```

Scan the QR code with **Expo Go** and you're in. Point `EXPO_PUBLIC_API_URL` at your machine's LAN
address when testing on a physical device. See [apps/mobile/](./apps/mobile).

|                    | Identifier               |
| ------------------ | ------------------------ |
| 🍎 iOS bundle      | `app.skaddosh.mobile`    |
| 🤖 Android package | `com.osascloud.skadoosh` |

## 🤖 CI/CD

| Workflow                     | Trigger                                                     | What it does                                                                                                                                     |
| ---------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `web-ci.yml`                 | push to `dev`, PR to `dev`, manual dispatch                 | type-check (all packages) + lint → Docker build/push to GHCR (push only) → Docker smoke test (PR only)                                           |
| `mobile-android-dev.yml`     | push to `dev`, manual dispatch                              | type-check → signed APK → Firebase App Distribution                                                                                              |
| `mobile-ios-dev.yml`         | manual dispatch                                             | signed Ad Hoc IPA → Firebase App Distribution                                                                                                    |
| `mobile-android-release.yml` | manual dispatch from `dev` (production environment)         | signed AAB → Google Play Console                                                                                                                 |
| `mobile-ios-release.yml`     | manual dispatch from `dev` (production environment)         | signed IPA → App Store Connect                                                                                                                   |
| `release.yml`                | push of tag `v*.*.*`                                        | creates a GitHub Release with auto-generated notes                                                                                               |
| `osascloud.yml`              | green `CI - Web` on `dev`, tag `v*.*.*`, manual dispatch    | builds the staging or production image and deploys it on Osas Cloud ([docs/osascloud.md](./docs/osascloud.md)); off until `OSASCLOUD_URL` is set |
| `contracts-ci.yml`           | changes under `packages/contracts`                          | forge fmt check, build, fuzz tests, ABI drift check, Slither                                                                                     |
| `contracts-deploy.yml`       | manual dispatch, or push to `dev` touching contract sources | idempotent CREATE2 deploy to Base Sepolia or Base, behind environment approval; skips until secrets exist                                        |

The image is published to `ghcr.io/usmhic/skadoosh`, tagged `dev` and `sha-<short-sha>` (plus explicit release/manual tags). Workflow concurrency is enabled, so older in-progress runs on the same
ref are cancelled automatically.

Required GitHub secrets/vars:

- `APP_URL` as a repository variable (recommended for Docker/app metadata)
- **Osas Cloud deploys** — variables `OSASCLOUD_URL`, `OSASCLOUD_WORKSPACE`, `OSASCLOUD_STAGING_APP_URL` (and optional `OSASCLOUD_PROJECT`), secret `OSASCLOUD_TOKEN`; see [docs/osascloud.md](./docs/osascloud.md)
- **Android signing/delivery** — `ANDROID_INTERNAL_*` and `ANDROID_RELEASE_*` keystore secrets, plus `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`
- **iOS signing/delivery** — `IOS_ADHOC_*`, `IOS_DISTRIBUTION_*`, `IOS_APPSTORE_PROVISIONING_PROFILE_BASE64`, `KEYCHAIN_PASSWORD`, and the `APPSTORE_CONNECT_API_*` trio
- **Tester distribution** — `FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_ANDROID_APP_ID`, `FIREBASE_IOS_APP_ID`

The full mobile signing and delivery setup is documented in
[docs/mobile-delivery.md](./docs/mobile-delivery.md).

## 📚 Documentation

| Doc                                                         | What's in it                                                                                |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [Product direction](./docs/product.md)                      | Vision, the core loop, every surface, originality and AI, roadmap                           |
| [Kudos](./docs/kudos.md)                                    | Hot and Cold Kudos: rules, formulas, licences, contributor splits, guardrails               |
| [Research](./docs/research.md)                              | Market gaps, business model, network choice, ownership and licensing, identity providers    |
| [Kudos on Base](./docs/chain.md)                            | Contracts, roles, queue, jurisdictions, deployment runbook                                  |
| [Identity](./docs/identity.md)                              | Verification flow, data minimisation, retention, accessibility                              |
| [Travel collections](./docs/travel.md)                      | Places with photos on a map, OpenRouteService integration, caching, limits, configuration   |
| [Osas Cloud](./docs/osascloud.md)                           | Hosted environments, onboarding, releases, rollbacks, secrets, and the `pnpm osascloud` CLI |
| [Contributing](./CONTRIBUTING.md)                           | Local setup, branch conventions, coding standards, release process                          |
| [Architecture](./docs/architecture.md)                           | How the pieces fit together, directory purposes                                             |
| [Engineering standards](./docs/standards.md)                     | Shared conventions across every usmhic project                                              |
| [Package naming](./docs/package-naming.md)                       | Package scopes and the intentional `skadoosh` / `skaddosh` spelling                         |
| [Coding-agent guide](./AGENTS.md)                           | Repository map, commands, and guardrails                                                    |
| [Security policy](./SECURITY.md)                            | Private vulnerability reporting and deployment notes                                        |
| [Web app](./apps/web) · [Mobile app](./apps/mobile)         | Per-app guides                                                                              |
| [API package](./packages/api) · [DB package](./packages/db) | Router and schema internals                                                                 |

## 🤝 Contributing

Issues and pull requests are welcome — focused fixes, bold ideas, and thoughtful docs improvements
all count. Start with [CONTRIBUTING.md](./CONTRIBUTING.md) and follow the
[Code of Conduct](./CODE_OF_CONDUCT.md).

## 📄 License

[MIT](./LICENSE) © [usmhic](https://github.com/usmhic)

<div align="center"><sub>Written by humans, for humans. ✍️</sub></div>
