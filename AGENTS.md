# Repository guide for coding agents

## Product

skaddosh is a multilingual publishing and creator-portfolio product; skadoosh play is a set of
small games in the same repository. The GitHub repository is named `skadoosh`; internal packages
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
- `deploy/osascloud/skaddosh.json` and `scripts/osascloud.mjs`: the Osas Cloud layout for hosted
  environments, and the `pnpm osascloud` CLI that applies it and deploys (`docs/osascloud.md`).

Read `docs/architecture.md` before changing boundaries or data flow, `docs/product.md` /
`docs/kudos.md` before changing product surfaces or anything that moves Kudos, and `docs/chain.md` /
`docs/identity.md` before touching contracts, chain operations, or verification, and `docs/travel.md` before
changing travel collections or OpenRouteService calls.

## Commands

Use the pinned Node and pnpm versions from `mise.toml`.

- Install: `pnpm install --frozen-lockfile`
- Develop: `pnpm dev` (creator platform), `pnpm play:dev` and `pnpm play:serve` (games)
- Check: `pnpm format:check`, `pnpm lint` (ESLint), `pnpm typecheck` (tsc)
- Test: `pnpm test` (the play server's tests need `TEST_DATABASE_URL`)
- Build: `pnpm build`
- Database: `pnpm db:prepare`
- Whole stack: `docker compose up --build`

Copy `.env.example` to `.env` before commands that require services. Work on a branch from
`main` and open a pull request into `main`; CI (`ci.yml`) must pass.

## Guardrails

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
