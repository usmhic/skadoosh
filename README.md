<div align="center">

# skaddosh

**A gallery for original, human-made work, and the people who help it happen.**
Plus **skadoosh play**, a gallery of small games with a world leaderboard.

[![CI](https://github.com/usmhic/skadoosh/actions/workflows/ci.yml/badge.svg)](https://github.com/usmhic/skadoosh/actions/workflows/ci.yml)
[![Contracts](https://github.com/usmhic/skadoosh/actions/workflows/contracts-ci.yml/badge.svg)](https://github.com/usmhic/skadoosh/actions/workflows/contracts-ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

[Live demo](https://skadoosh.osas.cloud) · [Creator studio](https://skadoosh.osas.cloud/studio)

<sub>Next.js 16 · React 19 · tRPC · Drizzle · PostgreSQL · Expo · Vite · Turborepo · TypeScript end to end</sub>

</div>

![The skaddosh home page](docs/images/web-home.png)

Verified creators show art, design, software, music, writing and more. Supporters appreciate
work with **Hot Kudos**, back projects early with **Cold Kudos**, buy clear **licences**, or
**contribute** under agreements that share credit and income. Kudos never quietly turn into
ownership: every right is spelled out, hashed, and optionally recorded on Base. **Travel
collections** pin photos and stories to the places the work was made.

The same repository holds **skadoosh play**, small action, puzzle and brain games for the web,
desktop and phones, with guest play, Google or Apple sign-in and a leaderboard.

> The repository is `usmhic/skadoosh`; the creator platform and its packages are spelled
> `skaddosh` (`@skaddosh/*`). Both spellings are intentional: see
> [docs/package-naming.md](docs/package-naming.md).

## Screenshots

| Explore                                                    | A project                                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| ![The Explore gallery](docs/images/web-explore.png)        | ![A project page](docs/images/web-project.png)                   |
| **A creator's portfolio**                                  | **Travel collections**                                           |
| ![A creator's portfolio](docs/images/web-portfolio.png)    | ![Travel collections](docs/images/web-travel.png)                |
| **skadoosh play**                                          | **Parrot School, a game that teaches how language models write** |
| ![The skadoosh play gallery](docs/images/play-gallery.png) | ![The Parrot School map](docs/images/play-parrot.png)            |

<p align="center">
  <img src="docs/images/web-explore-phone.png" alt="Explore on a phone" width="260" />
  <img src="docs/images/play-gallery-phone.png" alt="skadoosh play on a phone" width="260" />
</p>

The screenshots show fictional demo data. The
[Screenshots workflow](.github/workflows/screenshots.yml) refreshes them.

## Features

| Area                    | What it does                                                                                                                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Explore**             | A gallery by medium, with modes: For you, Following, Rising, Seeking backers, Open to collaborators, New voices                                                                                                                          |
| **Projects**            | Stages, milestones, a process log, open roles, backers, contributors, licences and an AI-use disclosure                                                                                                                                  |
| **Kudos**               | Hot Kudos to give, Cold Kudos to back projects, milestone releases, capped returns, a full wallet history                                                                                                                                |
| **Licensing**           | Personal, Commercial and Exclusive licences with plain terms and verifiable certificates                                                                                                                                                 |
| **Contributors**        | Two-sided agreements with credit, optional income splits and co-ownership, hashed and attested                                                                                                                                           |
| **Verification**        | Veriff identity checks for creators; only the result and country are kept, never documents                                                                                                                                               |
| **On-chain (optional)** | Kudos as a closed-loop ERC-20 on Base, and a hash-only `CreativeRegistry` for works, credits and licences                                                                                                                                |
| **Travel collections**  | Places with photos and a story on a map, with the journey drawn between them (OpenRouteService)                                                                                                                                          |
| **Reader and studio**   | Reading in four languages with AI translation (OpenRouter), drafts, publishing controls, portfolios, analytics                                                                                                                           |
| **Mobile**              | Expo app for iOS and Android: Explore, Travel, projects, Kudos, verification, reading and the studio                                                                                                                                     |
| **skadoosh play**       | Over twenty games, some of which quietly teach a field (decision trees, thinking in odds, how language models write), guest play, Google and Apple sign-in, achievements and a world leaderboard; web, desktop (Tauri) and phones (Expo) |

## Quick start with Docker

```bash
git clone https://github.com/usmhic/skadoosh.git && cd skadoosh
docker compose up --build
```

No configuration is needed: every value has a local-only default, and the creator platform
starts with fictional demo content.

| Service       | Address                                        |
| ------------- | ---------------------------------------------- |
| skaddosh      | <http://localhost:3000>                        |
| skadoosh play | <http://localhost:8080>                        |
| S3 storage    | <http://localhost:9000> (file browser on 9001) |
| PostgreSQL    | `localhost:5432`                               |

`docker compose down -v` stops the stack and deletes its data. The defaults are for local use
only; [docs/deployment.md](docs/deployment.md) covers running it for real.

Optional services start with a profile: `--profile cache` (Valkey for rate limits shared across
web servers) and `--profile backup` (a daily dump of both databases). To see how it scales out, add
`-f compose.scale.yml`: two web servers behind a load balancer, sharing that cache
([docs/deployment.md](docs/deployment.md#optional-services), [docs/scaling.md](docs/scaling.md#try-it-locally)).

## Local development

Prerequisites: **Node.js 24.18** and **pnpm 11.6** (`mise install` reads both from `mise.toml`;
`.nvmrc` works too), and **PostgreSQL 15+**, which you can take from the compose stack with
`docker compose up -d db`.

```bash
pnpm install
cp .env.example .env     # set DATABASE_URL and AUTH_SECRET (see the comments in the file)
pnpm db:prepare          # create the database, sync the schema, seed demo data
pnpm dev                 # web on :3000 and the Expo bundler
```

| Command                                         | What it does                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------------- |
| `pnpm dev:web` / `pnpm dev:mobile`              | One app only                                                                      |
| `pnpm play:dev` / `pnpm play:serve`             | The games (Vite on :5180) and their server (:8080)                                |
| `pnpm lint` / `pnpm lint:fix`                   | ESLint                                                                            |
| `pnpm format` / `pnpm format:check`             | Prettier                                                                          |
| `pnpm typecheck`                                | TypeScript in every package                                                       |
| `pnpm test`                                     | Unit and integration tests (the play server's need Postgres: `TEST_DATABASE_URL`) |
| `pnpm build`                                    | Production builds                                                                 |
| `pnpm db:generate` / `db:migrate` / `db:studio` | Drizzle migrations and studio                                                     |

[docs/development.md](docs/development.md) covers ports, phones, the mobile apps, contracts and
brand assets.

## Project structure

```
apps/
  web/            Next.js app: the creator platform's pages and its API (tRPC, auth, uploads)
  mobile/         Expo app for the creator platform, calling the web app's tRPC API
  play/           skadoosh play: Vite web app and Tauri desktop shell
  play-server/    The games' server: static files, leaderboard API, sign-in, migrations
  play-mobile/    The games' Expo app
packages/
  api/            tRPC routers and domain logic (Kudos ledger, licences, chain queue)
  auth/           Better Auth setup shared by web and mobile
  db/             Drizzle schema, migrations and the demo seed
  ui/, i18n/      Shared web components and translations
  contracts/      Foundry contracts: KudosToken and CreativeRegistry
  design/         Design tokens shared by the games on web and phone
  play-core/      The game list, progress, ranks and achievements
  <game>/         One engine per game (frames, nova, bloom, fizz, ...), tested without a browser
examples/         Runnable examples: a typed tRPC client and a play API script
docs/             Architecture, configuration, deployment and product docs
scripts/          Workspace tooling: env loader, checks, Docker smoke tests, Osas Cloud CLI
```

Each app has a README, and [packages/README.md](packages/README.md) lists every package.
The creator platform has no separate backend: `packages/api`, `auth` and `db` run inside the
Next.js app. [docs/architecture.md](docs/architecture.md) explains the boundaries.

## Configuration

Copy [`.env.example`](.env.example) to `.env`. Every variable is commented there and listed in
[docs/configuration.md](docs/configuration.md). Only `DATABASE_URL` and `AUTH_SECRET` are
required for development; email, AI translation, maps, billing, identity checks, sign-in
providers and on-chain Kudos each stay off while their keys are empty. The games have their own
template, [`apps/play/.env.example`](apps/play/.env.example).

## Examples

- [`examples/trpc-client`](examples/trpc-client): read the gallery from a script with the typed
  tRPC client.
- [`examples/play-api`](examples/play-api): play a guest round and read the leaderboard over
  plain HTTP.

CI runs both against freshly built Docker images.

## Documentation

| Doc                                                           | What's in it                                                    |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| [Tutorial](docs/tutorial/README.md)                           | New here? Five short quests through the whole system            |
| [Architecture](docs/architecture.md)                          | How the apps and packages fit together, and why                 |
| [Configuration](docs/configuration.md)                        | Every environment variable                                      |
| [Development](docs/development.md)                            | Local setup, ports, scripts, testing, mobile and contracts      |
| [Deployment](docs/deployment.md)                              | Docker images, compose, CI/CD workflows and releases            |
| [Scaling and hosting](docs/scaling.md)                        | Where each piece runs, growth stages, costs, what's left out    |
| [Mobile delivery](docs/mobile-delivery.md)                    | Signing, tester builds and store releases                       |
| [Osas Cloud](docs/osascloud.md)                               | The hosted environments and the `pnpm osascloud` CLI            |
| [Product](docs/product.md) · [Kudos](docs/kudos.md)           | Product direction, and the Kudos rules and formulas             |
| [Kudos on Base](docs/chain.md) · [Identity](docs/identity.md) | Contracts and the chain queue; verification and data minimising |
| [Travel collections](docs/travel.md)                          | Maps, OpenRouteService, caching and limits                      |
| [Research](docs/research.md)                                  | Network, licensing, ownership and identity research             |
| [skadoosh play](apps/play/README.md)                          | The games, their server, and desktop and phone builds           |
| [Engineering standards](docs/standards.md)                    | Shared conventions across usmhic projects                       |
| [AGENTS.md](AGENTS.md)                                        | A map, commands and guardrails for coding agents (and humans)   |

## Contributing

Issues and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and follow
the [Code of Conduct](CODE_OF_CONDUCT.md). Report security issues privately as
[SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE) © [usmhic](https://github.com/usmhic)
