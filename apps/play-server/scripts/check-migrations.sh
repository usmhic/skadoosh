#!/usr/bin/env bash
# Fails when src/schema.ts and the migration files in drizzle/ disagree, so a schema change can't
# ship without its migration. Run from apps/play-server (CI does).
set -euo pipefail
npx drizzle-kit check
npx drizzle-kit generate >/dev/null
if [ -n "$(git status --porcelain -- drizzle)" ]; then
  git status --short -- drizzle
  echo "src/schema.ts changed without a migration: run pnpm db:generate and commit drizzle/." >&2
  exit 1
fi
echo "Migrations match the schema"
