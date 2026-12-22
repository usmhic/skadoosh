# syntax=docker/dockerfile:1.7
# The skaddosh web app and API. Build from the repository root:
#   docker build --build-arg APP_URL=http://localhost:3000 -t skadoosh-web:local .

FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat
RUN corepack enable

FROM base AS deps
ENV CI=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/mobile/package.json                apps/mobile/package.json
COPY apps/play-mobile/package.json           apps/play-mobile/package.json
COPY apps/play-server/package.json           apps/play-server/package.json
COPY apps/play/package.json                  apps/play/package.json
COPY apps/web/package.json                   apps/web/package.json
COPY packages/api/package.json               packages/api/package.json
COPY packages/auth/package.json              packages/auth/package.json
COPY packages/bloom/package.json             packages/bloom/package.json
COPY packages/bluff/package.json             packages/bluff/package.json
COPY packages/brain/package.json             packages/brain/package.json
COPY packages/constellation/package.json     packages/constellation/package.json
COPY packages/contracts/package.json         packages/contracts/package.json
COPY packages/conveyor/package.json          packages/conveyor/package.json
COPY packages/db/package.json                packages/db/package.json
COPY packages/design/package.json            packages/design/package.json
COPY packages/fields/package.json            packages/fields/package.json
COPY packages/fizz/package.json              packages/fizz/package.json
COPY packages/flock/package.json             packages/flock/package.json
COPY packages/parrot/package.json            packages/parrot/package.json
COPY packages/lostfound/package.json         packages/lostfound/package.json
COPY packages/valley/package.json            packages/valley/package.json
COPY packages/hunch/package.json             packages/hunch/package.json
COPY packages/frames/package.json            packages/frames/package.json
COPY packages/i18n/package.json              packages/i18n/package.json
COPY packages/lastdrop/package.json          packages/lastdrop/package.json
COPY packages/moonbase/package.json          packages/moonbase/package.json
COPY packages/nova/package.json              packages/nova/package.json
COPY packages/orbit/package.json             packages/orbit/package.json
COPY packages/play-core/package.json         packages/play-core/package.json
COPY packages/pulsar/package.json            packages/pulsar/package.json
COPY packages/rally/package.json             packages/rally/package.json
COPY packages/sound/package.json             packages/sound/package.json
COPY packages/stitch/package.json            packages/stitch/package.json
COPY packages/sushi/package.json             packages/sushi/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json
COPY packages/ui/package.json                packages/ui/package.json
COPY packages/wormhole/package.json          packages/wormhole/package.json
COPY examples/play-api/package.json          examples/play-api/package.json
COPY examples/trpc-client/package.json       examples/trpc-client/package.json
RUN --mount=type=cache,id=skaddosh-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter "@skaddosh/web..."

FROM deps AS builder
ENV CI=1 \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

# APP_URL is baked into the client bundle (next.config exposes it as
# NEXT_PUBLIC_APP_URL). Server-only secrets are deliberately absent from the
# build and supplied at runtime, including APP_URL for server-side code.
# hadolint ignore=DL3044
ARG APP_URL=https://skaddosh

# hadolint ignore=DL3044
ENV APP_URL=$APP_URL \
    DATABASE_URL=postgresql://build@localhost/stub

COPY . .
RUN --mount=type=cache,id=skaddosh-next,target=/app/apps/web/.next/cache \
    pnpm --filter @skaddosh/web build \
    && pnpm --filter @skaddosh/db bundle

FROM node:24-alpine AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="skadoosh-web" \
      org.opencontainers.image.source="https://github.com/usmhic/skadoosh" \
      org.opencontainers.image.description="skaddosh web app (Next.js)" \
      org.opencontainers.image.authors="usmhic" \
      org.opencontainers.image.licenses="MIT"

RUN apk add --no-cache libc6-compat \
    && addgroup -g 1001 -S nodejs \
    && adduser  -u 1001 -S nextjs -G nodejs \
    && install  -d -o 1001 -g 1001 /app/apps/web/public/uploads

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    UPLOADS_DIR=/app/apps/web/public/uploads \
    DRIZZLE_MIGRATIONS_DIR=/app/packages/db/drizzle \
    RUN_MIGRATIONS=true \
    RUN_SEED=false \
    SKIP_MIGRATIONS=false

COPY --from=builder --link --chown=1001:1001 /app/apps/web/.next/standalone/ ./
COPY --from=builder --link --chown=1001:1001 /app/apps/web/.next/static      ./apps/web/.next/static
COPY --from=builder --link --chown=1001:1001 /app/apps/web/public            ./apps/web/public
COPY --from=builder --link --chown=1001:1001 /app/packages/db/drizzle        ./packages/db/drizzle
# migrate.js and seed.js: the database scripts bundled into two self-contained files, so the image
# needs no node_modules beyond what Next.js traced into the standalone output.
COPY --from=builder --link --chown=1001:1001 /app/packages/db/dist           ./packages/db/dist
COPY --link --chown=1001:1001 --chmod=755 docker-entrypoint.sh               ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000
# 200 once the server can reach Postgres (apps/web/src/app/api/health/route.ts).
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "apps/web/server.js"]
