# Repository guide for coding agents

## Product

skaddosh is a multilingual publishing and creator-portfolio product. The GitHub
repository is named `skadoosh`; internal packages intentionally use the
`@skaddosh/*` scope.

## Map

- `apps/web`: Next.js App Router application and deployable API host.
- `apps/mobile`: Expo client.
- `apps/play`: skadoosh play, a static games gallery (Vite + React) with Nova Rush, Pulsar and Orbit Hop (action) and Frames, Constellation and Wormhole (puzzle), with its own
  Dockerfile and Tauri 2 shells for desktop and mobile. No auth and no API: progress stays on the device.
  `packages/nova` is the Nova Rush engine, `packages/pulsar` is the Pulsar engine, `packages/orbit` is the Orbit Hop engine, `packages/constellation` is the Constellation engine, `packages/wormhole` is the Wormhole engine, `packages/frames` is the Frames puzzle engine and `packages/play-core` holds play Kudos, Supernova
  stars and streaks. See `apps/play/README.md`.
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
- Develop: `pnpm dev`
- Check: `pnpm lint`
- Test: `pnpm test`
- Build: `pnpm build`
- Database: `pnpm db:prepare`

Copy `.env.example` to `.env` before commands that require services.

## Guardrails

- Run commands from the repository root unless a package README says otherwise.
- Preserve end-to-end tRPC types; do not duplicate API contracts in a client.
- Keep database changes in the schema, migration, seed, and docs together.
- Never expose server secrets through `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*`.
- Keep the `skadoosh` repository / `skaddosh` product spelling distinction.
- Update `.env.example`, documentation, and tests with public behavior.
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
