#!/usr/bin/env bash
# Smoke-tests a built image with a throwaway Postgres beside it. Used by CI; needs Docker.
#   apps/play-server/scripts/smoke.sh skadoosh-play:ci
set -euo pipefail
image="$1"
net="skadoosh-smoke-$$"
base="http://localhost:8080"
cleanup() {
  docker rm -f smoke-play smoke-db >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create "$net" >/dev/null
docker run -d --name smoke-db --network "$net" \
  -e POSTGRES_PASSWORD=smoke -e POSTGRES_DB=skadoosh postgres:16-alpine >/dev/null
for i in $(seq 1 30); do
  docker exec smoke-db pg_isready -U postgres -d skadoosh >/dev/null 2>&1 && break
  sleep 1
done

docker run -d --name smoke-play --network "$net" -p 8080:8080 --read-only --tmpfs /tmp \
  -e DATABASE_URL=postgres://postgres:smoke@smoke-db:5432/skadoosh \
  -e AUTH_SECRET=smoke-test-secret-that-is-long-enough-1234 \
  -e PUBLIC_URL="$base" \
  "$image" >/dev/null
for i in $(seq 1 30); do
  curl -fsS "$base/healthz" >/dev/null 2>&1 && break
  sleep 1
done
curl -fsS "$base/healthz"
curl -fsS "$base/" | grep -q "<title>skadoosh"
curl -fsSI "$base/" | grep -qi "content-security-policy"
curl -fsS "$base/api/config" | grep -q '"providers"'

# A guest: signed in anonymously (a cookie), named, with a run on the board.
jar="$(mktemp)"
post() { curl -fsS -b "$jar" -c "$jar" -H "Origin: $base" -H "Content-Type: application/json" "$@"; }
post -X POST -d '{}' "$base/api/auth/sign-in/anonymous" >/dev/null
post -X PUT -d '{"name":"Smoke","country":"GB"}' "$base/api/me" | grep -q '"name":"Smoke"'
post -X POST -d '{"game":"flock","score":42,"level":1,"points":5}' "$base/api/runs" >/dev/null
curl -fsS "$base/api/leaderboard?game=flock" | grep -q '"name":"Smoke"'
# Optional extra checks against the running container (CI runs the examples here).
if [ -n "${SMOKE_THEN:-}" ]; then bash -c "$SMOKE_THEN"; fi
echo "Smoke test passed"
