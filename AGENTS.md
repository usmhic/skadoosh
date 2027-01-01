# Repository guide for coding agents

## Product

skadoosh is six small games that teach how AI thinks, and three quick ones just for fun, with a world leaderboard. Open source (AGPL-3.0-or-later, with
a commercial option: `LICENSING.md`).
Internal packages use the `@skaddosh/*` scope; that spelling is intentional.

## Map

- `apps/play`: the games (Vite + React) with a Tauri 2 desktop shell. See `apps/play/README.md`.
- `apps/play-server`: serves them, with the leaderboard API, guest/Google/Apple sign-in (Better
  Auth) and the Postgres schema (Drizzle).
- `apps/play/site`: the website on GitHub Pages: a landing page (`apps/play/src/site-page.tsx`) and
  the same games built with `VITE_SERVER=off`, so without names, sign-in or leaderboard.
- `packages/<game>`: each game's rules (`flock`, `parrot`, `lostfound`, `valley`, `hunch`,
  `conveyor`, and the quick games `switchback`, `starjar`, `puff`), pure TypeScript with no DOM.
  The quick games share one page, `apps/play/src/games/shared/quick-page.tsx`.
- `packages/fields`: what each game teaches, with sources. `packages/play-core`: the game list,
  progress, ranks and achievements. `packages/design`: tokens. `packages/sound`: sounds as data.
- `examples/play-api`: a client that CI runs against the Docker image.

## Commands

Use the pinned Node and pnpm versions from `mise.toml`, from the repository root.

- Install: `pnpm install --frozen-lockfile`
- Develop: `pnpm dev` (games, :5180) and `pnpm serve` (server, :8080)
- Check: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- Website: `pnpm site --serve` (:4173)
- One package: `pnpm --filter @skaddosh/<name> test`. The server's tests need `TEST_DATABASE_URL`.
- After changing the schema: `pnpm --filter @skaddosh/play-server db:generate`
- Whole stack: `docker compose up --build`

## Where to make common changes

| Change               | Start in                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------- |
| A game's rules       | `packages/<game>/src/`; its pages in `apps/play/src/games/<game>/`                          |
| A new game           | The steps in `apps/play/README.md`                                                          |
| What a game teaches  | `packages/fields/src/<game>.ts`                                                             |
| Leaderboard, sign-in | `apps/play-server/src/` (`api.ts`, `auth.ts`, `schema.ts`)                                  |
| A setting            | `apps/play-server/src/env.ts`, `apps/play/.env.example`, the table in `apps/play/README.md` |
| Docker image or CI   | `apps/play/Dockerfile`, `.github/workflows/`, `docs/deployment.md`                          |

## Workflow

- `main` is the only long-lived branch. Branch from it and open the pull request into it.
- Conventional Commits, imperative, subject under about 72 characters: `fix(play): …`.
- Done means: format, lint, typecheck, tests and build pass, and docs and `CHANGELOG.md`
  (`Unreleased`) are updated where behaviour changed.

## Guardrails

- Never add a dependency whose licence conflicts with the AGPL or with selling a commercial licence. MIT, BSD,
  ISC, Apache-2.0, MPL-2.0 and LGPL are fine; GPL, AGPL and non-commercial ones are not.
- Keep the server stateless: shared state goes in Postgres.
- Don't rename a game's id, a progress key or an environment variable without a migration path:
  players' saved progress and runs depend on them.
- Never edit a migration that has been released; generate a new one.
- Every claim a game makes about AI needs a source in `packages/fields`.
- Add every new workspace `package.json` to the Dockerfile (`scripts/check-docker-manifests.mjs`).
- TypeScript `strict`, Prettier (width 100, single quotes, trailing commas). Comments say why.
- Don't add a dependency when a few lines will do. Never commit secrets.
