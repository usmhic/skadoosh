# @skaddosh/db

The creator platform's database: the Drizzle schema, its SQL migrations and the demo seed.

## Layout

| Path                           | What it holds                                            |
| ------------------------------ | -------------------------------------------------------- |
| `src/schema.ts`                | The schema, the source of truth for the database shape   |
| `drizzle/`                     | Generated SQL migrations, applied in order               |
| `src/index.ts`                 | The `db` client (`postgres` driver)                      |
| `src/migrate.ts`               | Applies the migrations                                   |
| `src/seed.ts`, `src/seed-*.ts` | The demo data (creators, projects, trips, ownership)     |
| `src/ensure-db.ts`             | Creates the database if it's missing (used by `db:sync`) |
| `src/legal.ts`                 | Versioned licence and contributor-agreement texts        |

## Commands

From the repository root (each reads the root `.env`):

```bash
pnpm db:sync        # push the schema in development (not migration-tracked)
pnpm db:generate    # write a migration after changing src/schema.ts
pnpm db:migrate     # apply migrations
pnpm db:seed        # load the demo data
pnpm db:studio      # open Drizzle Studio
```

The Docker image doesn't ship this package's dependencies. The web image's build runs
`pnpm --filter @skaddosh/db bundle`, which bundles `migrate.ts` and `seed.ts` with their
dependencies into `dist/`, and `docker-entrypoint.sh` runs those files on start
(`RUN_MIGRATIONS`, `RUN_SEED`).
