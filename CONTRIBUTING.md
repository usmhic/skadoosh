# Contributing

Thanks for helping. This repository holds the skaddosh creator platform and the skadoosh play
games; improvements to either are welcome. By taking part you agree to the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

You need Node.js 24.18 and pnpm 11.6 (`mise install` reads both from `mise.toml`), Docker, and
for some areas Foundry (contracts) or the Android/iOS toolchains (native phone builds).

```bash
git clone https://github.com/usmhic/skadoosh.git && cd skadoosh
pnpm install
cp .env.example .env          # set DATABASE_URL and AUTH_SECRET
docker compose up -d db       # a local Postgres, or bring your own
pnpm db:prepare
pnpm dev
```

[docs/development.md](docs/development.md) has the details: commands, tests, ports, phones and
contracts. To try everything without setting anything up, run `docker compose up --build`. New
here? The [tutorial](docs/tutorial/README.md) walks through the system in five short quests.

## Branches and commits

- `main` is the released branch and is always green. `dev` is where changes come together
  before a release, and is brought level with `main` after each one.
- Work on a branch from `dev` named `feat/…`, `fix/…`, `docs/…`, `chore/…`, `ci/…`,
  `refactor/…` or `test/…`.
- Write commits as [Conventional Commits](https://www.conventionalcommits.org/), imperative and
  scoped where it helps: `feat(play): add Stitch`, `fix(mobile): send the session cookie`,
  `docs: explain uploads`. Keep the subject under about 72 characters.
- Keep each pull request to one logical change.

## Before you open a pull request

Run what CI runs:

```bash
pnpm format:check   # or pnpm format to fix
pnpm lint
pnpm typecheck
pnpm test           # the play server's tests need TEST_DATABASE_URL (see docs/development.md)
pnpm build
```

Then:

- Add or update tests for behaviour you change. Tests never call third-party services.
- Update docs, [`.env.example`](.env.example) and [docs/configuration.md](docs/configuration.md)
  when you add, rename or remove a setting.
- Keep database changes together: schema, generated migration (`pnpm db:generate`), seed and docs.
- Add a line under `Unreleased` in [CHANGELOG.md](CHANGELOG.md) for anything users notice.
- Don't break public routes, API procedures, environment variable names or data without a
  migration path and a CHANGELOG entry under "Breaking".

Open the pull request against `dev` and fill in the template. CI must pass before it merges.
Maintainers merge with a merge commit and delete the branch, then release `dev` to `main` with a
pull request of its own.

## Using AI coding tools

AI assistants are welcome here, and the repository is set up for them: [AGENTS.md](AGENTS.md) is
the guide they read (Claude Code through [CLAUDE.md](CLAUDE.md), GitHub Copilot through
[.github/copilot-instructions.md](.github/copilot-instructions.md); Codex, Cursor and others read
`AGENTS.md` directly). The same rules apply to their work as to yours:

- You are the author. Read and understand every line before you open the pull request.
- Run the checks above yourself; don't rely on the tool saying they pass.
- Say in the pull request when a large part was generated, so reviewers know where to look harder.
- Never paste secrets, `.env` files or other people's private data into a prompt.
- When an agent gets something about this repository wrong, fix `AGENTS.md` in the same pull
  request, so the next one doesn't.

## Project rules worth knowing

The guardrails in [AGENTS.md](AGENTS.md) apply to everyone. The main ones:

- Keep tRPC types end to end; don't copy API contracts into a client.
- Move Kudos only through `packages/api/src/lib/kudos-ledger.ts`, inside a transaction.
- Chain writes go through the `chain_operation` queue; regenerate the ABI after contract changes.
- Never store identity documents, and never put personal data on-chain.
- Never expose server secrets through `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*`.
- Keep the `skadoosh` (repository, games) / `skaddosh` (creator platform, packages) spelling.

## Adding a package or a game

1. Create `packages/<name>/` with `"name": "@skaddosh/<name>"` and `typecheck` and `test` scripts.
2. Depend on it with `"@skaddosh/<name>": "workspace:*"` and run `pnpm install`.
3. Add its `package.json` to both Dockerfiles (`node scripts/check-docker-manifests.mjs` tells you
   if you forget).
4. For a game, add it to `packages/play-core/src/catalogue.ts` and
   `apps/play/src/games/registry.ts`; see [apps/play/README.md](apps/play/README.md).

## Dependencies

Dependabot's scheduled version PRs are paused; security updates still arrive. When you upgrade,
check framework and Expo SDK compatibility, run `pnpm install`, and review the lockfile diff.

## Releases

See [docs/deployment.md](docs/deployment.md#releases): update the CHANGELOG in a pull request,
merge it, then tag `vX.Y.Z` on `main`. Phone store releases run by hand from their workflows
([docs/mobile-delivery.md](docs/mobile-delivery.md)).

## Questions

Open an [issue](https://github.com/usmhic/skadoosh/issues). For security problems, follow
[SECURITY.md](SECURITY.md) instead.
