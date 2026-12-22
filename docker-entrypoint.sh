#!/bin/sh
set -eu

# Run migrations before starting the application.
# Skipped when SKIP_MIGRATIONS=true or RUN_MIGRATIONS=false.
if [ "${SKIP_MIGRATIONS:-false}" != "true" ] && [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[skaddosh] Running pre-start migrations..."
  node packages/db/dist/migrate.js
fi

# Seed demo data when RUN_SEED=true (opt-in; not enabled by default in production).
if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "[skaddosh] Running pre-start seed..."
  node packages/db/dist/seed.js
fi

exec "$@"
