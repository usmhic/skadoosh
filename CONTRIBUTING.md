# Contributing

Thanks for helping. By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

The [README](README.md#develop) has the commands. You need Node.js 24.18, pnpm 11.6 and a Postgres
(Docker is the easy way).

## Branches and commits

- Work on a branch from `main`, the only long-lived branch, and open the pull request against it.
- Write commits as [Conventional Commits](https://www.conventionalcommits.org/), imperative:
  `feat(play): add a hint to Hunch`. Keep the subject under about 72 characters.
- Keep each pull request to one logical change.

## Before you open a pull request

Run what CI runs:

```bash
pnpm format:check   # or pnpm format to fix
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Add or update tests for behaviour you change, update the docs, and add a line under `Unreleased` in
[CHANGELOG.md](CHANGELOG.md) for anything players or operators notice.

### Tests

Most tests need nothing. The server's run against a real Postgres, where they create and drop
their own databases:

```bash
docker compose up -d db
TEST_DATABASE_URL=postgres://skaddosh:local-only-postgres-password@localhost:5432/postgres pnpm test
```

## Using AI coding tools

They're welcome, and [AGENTS.md](AGENTS.md) is the guide they read. You are the author: read every
line, run the checks yourself, and say in the pull request when a large part was generated.

## Adding a game

Follow the steps in [apps/play/README.md](apps/play/README.md#adding-a-game).

## License

Before your first pull request is merged, you accept the short [contributor agreement](CLA.md) by
ticking its box. You keep your copyright; the agreement lets the project be offered under the
[AGPL and a commercial licence](LICENSING.md).

## Questions

Open an [issue](https://github.com/usmhic/skadoosh/issues). For security problems, follow
[SECURITY.md](SECURITY.md) instead.
