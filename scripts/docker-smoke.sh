#!/usr/bin/env bash
# Smoke-tests a built image beside a throwaway Postgres. Used by CI (ci.yml); needs Docker and curl.
#   scripts/docker-smoke.sh web  skadoosh-web:ci
#   scripts/docker-smoke.sh play skadoosh-play:ci
set -euo pipefail
kind="${1:?web or play}"
image="${2:?image tag}"

if [ "$kind" = play ]; then
  exec "$(dirname "$0")/../apps/play-server/scripts/smoke.sh" "$image"
fi
[ "$kind" = web ] || { echo "Unknown image kind: $kind" >&2; exit 2; }

net="skaddosh-smoke-$$"
base="http://localhost:3000"
cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then docker logs smoke-web 2>&1 | tail -50 || true; fi
  docker rm -f smoke-web smoke-web-db >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create "$net" >/dev/null
docker run -d --name smoke-web-db --network "$net" \
  -e POSTGRES_USER=skaddosh -e POSTGRES_PASSWORD=ci-only-password -e POSTGRES_DB=skaddosh \
  postgres:16-alpine >/dev/null
for _ in $(seq 1 30); do
  docker exec smoke-web-db pg_isready -U skaddosh -d skaddosh >/dev/null 2>&1 && break
  sleep 1
done

# The entrypoint applies migrations, then seeds the demo data (RUN_SEED) so pages have content.
docker run -d --name smoke-web --network "$net" -p 3000:3000 \
  -e DATABASE_URL=postgresql://skaddosh:ci-only-password@smoke-web-db:5432/skaddosh \
  -e AUTH_SECRET=ci-only-auth-secret-that-is-long-enough \
  -e APP_URL="$base" \
  -e RUN_SEED=true \
  "$image" >/dev/null

for i in $(seq 1 60); do
  curl -fsS "$base/api/health" >/dev/null 2>&1 && break
  [ "$i" -eq 60 ] && { echo "The web app did not become healthy" >&2; exit 1; }
  sleep 2
done

curl -fsS "$base/api/health" | grep -q '"ok":true'
curl -fsS "$base/" -o /dev/null
curl -fsS "$base/robots.txt" -o /dev/null
# Optional extra checks against the running container (CI runs the examples here).
if [ -n "${SMOKE_THEN:-}" ]; then bash -c "$SMOKE_THEN"; fi
echo "Smoke test passed"
