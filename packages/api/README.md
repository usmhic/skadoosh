# @skaddosh/api

The creator platform's backend: tRPC routers and the domain logic behind them. It runs inside the
Next.js app (`apps/web/src/app/api/trpc`), and `apps/mobile` calls the same API over HTTP.

## Exports

| Import                 | What it gives you                                                          |
| ---------------------- | -------------------------------------------------------------------------- |
| `@skaddosh/api`        | `appRouter`, and the `AppRouter`, `RouterInputs` and `RouterOutputs` types |
| `@skaddosh/api/client` | The tRPC client factories and the `AppRouter` type, for typed clients      |
| `@skaddosh/api/kudos`  | The pure Kudos rules (`src/lib/kudos-economy.ts`), safe to use in clients  |
| `@skaddosh/api/trips`  | Pure travel helpers (`src/lib/trip-planning.ts`), safe to use in clients   |

## Layout

- `src/routers/`: one router per area (works, creators, users, portfolios, projects, gallery,
  access, saved, kudos, discover, identity, chain, licenses, contributors, trips), combined in
  `src/index.ts`.
- `src/trpc.ts`: the context (session, database) and the public, signed-in (`protected`) and
  creator procedures.
- `src/lib/`: the logic the routers share. Every Kudos balance change goes through
  `kudos-ledger.ts`. The chain queue is in `chain.ts` and `chain-ops.ts`, identity checks in
  `identity.ts`, licence templates in `licensing.ts`, and the OpenRouteService client in `ors.ts`.

## Tests

```bash
pnpm --filter @skaddosh/api test
```

The tests cover the pure rules (Kudos economy, identity, travel) with `node:test` and need no
database. [examples/trpc-client](../../examples/trpc-client) shows a typed client against a
running server. [docs/kudos.md](../../docs/kudos.md) explains the economy.
