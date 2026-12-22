# Repository guide for coding agents

## Product

skadoosh is a gaming platform for players and communities, and open source (MIT). It has two
products in one repository: skadoosh play, small games with a world leaderboard, and skaddosh, a
multilingual gallery and creator-portfolio platform. The GitHub repository is named `skadoosh`; internal packages
intentionally use the `@skaddosh/*` scope.

## Map

- `apps/web`: Next.js App Router application and deployable API host.
- `apps/mobile`: Expo client.
- `apps/play`: skadoosh play, the games gallery (Vite + React) with a Tauri 2 desktop shell.
  `apps/play-server` serves it with the leaderboard API, guest/Google/Apple sign-in (Better Auth)
  and its own Postgres schema; `apps/play-mobile` is its Expo app. Each game's engine is its own
  package (`packages/frames`, `packages/nova`, `packages/bloom`, ...); `packages/play-core` holds the
  game list, progress, ranks and achievements, `packages/design` the shared tokens. The games never
  import the creator platform's packages. See `apps/play/README.md`.
- `examples/`: runnable clients for both products; CI runs them against the Docker images.
- `packages/api`: tRPC routers and shared API types.
- `packages/auth`: Better Auth integration.
- `packages/db`: Drizzle schema, migration, and seed data.
- `packages/contracts`: Foundry contracts (`KudosToken`, `CreativeRegistry`), tests, deploy script,
  and the generated ABI. Run its tools with `pnpm --filter @skaddosh/contracts contracts:<build|test|abi>`.
- `packages/i18n` and `packages/ui`: shared language and UI primitives.
- `docs/`: the long-form docs; `docs/tutorial/` is a guided tour for newcomers, and a good first
  read for an agent too.
- `deploy/osascloud/skaddosh.json` and `scripts/osascloud.mjs`: the Osas Cloud layout for hosted
  environments, and the `pnpm osascloud` CLI that applies it and deploys (`docs/osascloud.md`).

Read `docs/architecture.md` before changing boundaries or data flow, `docs/scaling.md` before
adding infrastructure or anything that keeps state in a server's memory, `docs/product.md` /
`docs/kudos.md` before changing product surfaces or anything that moves Kudos, and `docs/chain.md` /
`docs/identity.md` before touching contracts, chain operations, or verification, and `docs/travel.md` before
changing travel collections or OpenRouteService calls.

## Commands

Use the pinned Node and pnpm versions from `mise.toml` (Node 24.18, pnpm 11.6).

- Install: `pnpm install --frozen-lockfile`
- Develop: `pnpm dev` (creator platform), `pnpm play:dev` and `pnpm play:serve` (games)
- Check: `pnpm format:check`, `pnpm lint` (ESLint), `pnpm typecheck` (tsc)
- Test: `pnpm test`, or one package: `pnpm --filter @skaddosh/<name> test`. Tests use `node:test`
  run through `tsx`; the play server's tests need `TEST_DATABASE_URL`.
- Build: `pnpm build`
- Database: `pnpm db:prepare` (development), `pnpm db:generate` after changing a schema
- Whole stack: `docker compose up --build`; scaled out: add `-f compose.scale.yml`
- Repository checks CI also runs: `node scripts/check-docker-manifests.mjs`, `node scripts/check-env.mjs`

Copy `.env.example` to `.env` before commands that require services. Most packages (every game
engine, `play-core`, `design`, `sound`, the pure parts of `api`) test without a database.

## Workflow

- `main` is the only long-lived branch. Branch from it (`feat/…`, `fix/…`, `docs/…`, `chore/…`,
  `ci/…`, `refactor/…`, `test/…`) and open the pull request into `main`.
- Conventional Commits, imperative, subject under about 72 characters: `fix(api): …`.
- One logical change per pull request; fill in `.github/PULL_REQUEST_TEMPLATE.md`.
- Done means: format, lint, typecheck, tests and build pass; docs, `.env.example`,
  `docs/configuration.md` and `CHANGELOG.md` (`Unreleased`) updated where behaviour changed; no
  breaking change to routes, procedures, environment variable names or data without a migration
  path.

## Where to make common changes

| Change                           | Start in                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| A page on the web                | `apps/web/src/app/<route>/`                                                                |
| An API procedure                 | `packages/api/src/routers/<area>.ts` (registered in `packages/api/src/index.ts`)           |
| A table or column                | `packages/db/src/schema.ts`, then `pnpm db:generate`, the seed and the docs                |
| A phone screen (creator app)     | `apps/mobile/src/screens/`, navigation in `apps/mobile/src/navigation/`                    |
| A setting                        | `.env.example`, `docs/configuration.md`, and the code that reads it                        |
| A translation                    | `packages/i18n/src/index.ts`                                                               |
| A game's rules                   | `packages/<game>/src/` (pure TypeScript, tested); drawing in `apps/play/src/games/<game>/` |
| The games' server or leaderboard | `apps/play-server/src/` (`api.ts`, `schema.ts`)                                            |
| Docker images or CI              | `Dockerfile`, `apps/play/Dockerfile`, `.github/workflows/`; see `docs/deployment.md`       |
| Hosting and scaling              | `docs/scaling.md`, `compose.scale.yml`, `deploy/osascloud/skaddosh.json`                   |

## Code style

- TypeScript `strict`, ESLint flat config, Prettier (width 100, single quotes, trailing commas).
- Match the code around you; keep functions small and pure where the domain allows (game engines,
  `kudos-economy.ts`, `trip-planning.ts` have no I/O so they test without a database).
- Comments say why, not what. User-facing copy is plain and friendly.
- Don't add a dependency when a few lines will do; when you do, pin it and explain it in the PR.

## Guardrails

- Keep web and play servers stateless: shared state goes in Postgres, S3 storage or Valkey
  (`REDIS_URL`), never only in one process's memory or disk.
- Run commands from the repository root unless a package README says otherwise.
- Preserve end-to-end tRPC types; do not duplicate API contracts in a client.
- Keep database changes in the schema, migration, seed, and docs together.
- Never expose server secrets through `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*`.
- Keep the `skadoosh` repository / `skaddosh` product spelling distinction.
- Update `.env.example`, `docs/configuration.md`, documentation, and tests with public behavior.
- Add every new workspace `package.json` to both Dockerfiles (`scripts/check-docker-manifests.mjs`).
- Move Kudos only through `packages/api/src/lib/kudos-ledger.ts` inside a transaction, so every
  balance change has a ledger row. Keep `kudos-economy.ts`, its tests, and `docs/kudos.md` in sync.
- Chain writes go through the `chain_operation` queue (`lib/chain-ops.ts`), never directly. After
  changing contracts, regenerate the ABI (`contracts:abi`) and keep `docs/chain.md` current.
- Never store identity documents or selfies, and never put PII on-chain (hashes and HMAC refs only).
- Giving or backing must never grant ownership. Rights come only from licences and contributor agreements.
- Call OpenRouteService only from the server (`packages/api/src/lib/ors.ts`). Never expose `ORS_API_KEY`
  to a client, and keep the hosted-API limits in `trip-planning.ts` and `docs/travel.md` in sync.
- Hosted environments are managed through Osas Cloud. Change their layout in
  `deploy/osascloud/skaddosh.json` and keep `docs/osascloud.md` and `scripts/osascloud.test.mjs`
  in sync. Never promote images between environments, because `APP_URL` is baked in at build time.
- Play Kudos (`packages/play-core`) are local to the device and never touch the account wallet. Any bridge
  to real Kudos goes through `kudos-ledger.ts`. Frames rooms must pass `validateRoom`; bump
  `GENERATOR_VERSION` in `packages/frames/src/rooms.ts` whenever generation changes.
- skaddosh is a gallery, not a travel planner: travel collections are photos and stories on a map, with
  no itineraries, schedules, or route optimisation.
