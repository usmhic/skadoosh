# syntax=docker/dockerfile:1.7
#
# skadoosh: the game gallery, its leaderboard and sign-in, served by apps/play-server (one bundled
# file) on top of Postgres. Settings come from the environment: see apps/play/.env.example.
# Build from the repository root:  docker build -f apps/play/Dockerfile -t skadoosh-play .

# The build stage runs on the builder's own platform: its output is static files and one
# JavaScript file, so a multi-arch image needs no emulation.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV CI=1
RUN corepack enable

# Every workspace manifest is copied so the frozen lockfile matches; only the play app and the
# packages it uses are installed.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/web/package.json                     apps/web/package.json
COPY apps/mobile/package.json                  apps/mobile/package.json
COPY apps/play/package.json                    apps/play/package.json
COPY apps/play-server/package.json             apps/play-server/package.json
COPY apps/play-mobile/package.json             apps/play-mobile/package.json
COPY packages/api/package.json                 packages/api/package.json
COPY packages/auth/package.json                packages/auth/package.json
COPY packages/contracts/package.json           packages/contracts/package.json
COPY packages/db/package.json                  packages/db/package.json
COPY packages/frames/package.json              packages/frames/package.json
COPY packages/i18n/package.json                packages/i18n/package.json
COPY packages/nova/package.json                packages/nova/package.json
COPY packages/pulsar/package.json              packages/pulsar/package.json
COPY packages/orbit/package.json               packages/orbit/package.json
COPY packages/constellation/package.json       packages/constellation/package.json
COPY packages/wormhole/package.json            packages/wormhole/package.json
COPY packages/sound/package.json               packages/sound/package.json
COPY packages/brain/package.json               packages/brain/package.json
COPY packages/moonbase/package.json            packages/moonbase/package.json
COPY packages/conveyor/package.json            packages/conveyor/package.json
COPY packages/lastdrop/package.json            packages/lastdrop/package.json
COPY packages/bluff/package.json               packages/bluff/package.json
COPY packages/play-core/package.json           packages/play-core/package.json
COPY packages/design/package.json              packages/design/package.json
COPY packages/bloom/package.json               packages/bloom/package.json
COPY packages/fizz/package.json                packages/fizz/package.json
COPY packages/flock/package.json               packages/flock/package.json
COPY packages/fields/package.json              packages/fields/package.json
COPY packages/rally/package.json               packages/rally/package.json
COPY packages/typescript-config/package.json   packages/typescript-config/package.json
COPY packages/ui/package.json                  packages/ui/package.json
RUN --mount=type=cache,id=skadoosh-play-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter "@skaddosh/play..." --filter "@skaddosh/play-server..."

COPY packages/typescript-config packages/typescript-config
COPY packages/frames packages/frames
COPY packages/nova packages/nova
COPY packages/pulsar packages/pulsar
COPY packages/orbit packages/orbit
COPY packages/constellation packages/constellation
COPY packages/wormhole packages/wormhole
COPY packages/sound packages/sound
COPY packages/brain packages/brain
COPY packages/moonbase packages/moonbase
COPY packages/conveyor packages/conveyor
COPY packages/lastdrop packages/lastdrop
COPY packages/bluff packages/bluff
COPY packages/play-core packages/play-core
COPY packages/design packages/design
COPY packages/bloom packages/bloom
COPY packages/fizz packages/fizz
COPY packages/flock packages/flock
COPY packages/fields packages/fields
COPY packages/rally packages/rally
COPY apps/play apps/play
COPY apps/play-server apps/play-server
RUN pnpm --filter @skaddosh/frames test \
    && pnpm --filter @skaddosh/nova test \
    && pnpm --filter @skaddosh/pulsar test \
    && pnpm --filter @skaddosh/orbit test \
    && pnpm --filter @skaddosh/constellation test \
    && pnpm --filter @skaddosh/wormhole test \
    && pnpm --filter @skaddosh/sound test \
    && pnpm --filter @skaddosh/brain test \
    && pnpm --filter @skaddosh/moonbase test \
    && pnpm --filter @skaddosh/conveyor test \
    && pnpm --filter @skaddosh/lastdrop test \
    && pnpm --filter @skaddosh/bluff test \
    && pnpm --filter @skaddosh/design test \
    && pnpm --filter @skaddosh/bloom test \
    && pnpm --filter @skaddosh/fizz test \
    && pnpm --filter @skaddosh/flock test \
    && pnpm --filter @skaddosh/fields test \
    && pnpm --filter @skaddosh/rally test \
    && pnpm --filter @skaddosh/play test \
    && pnpm --filter @skaddosh/play build \
    && pnpm --filter @skaddosh/play-server build

FROM node:24-alpine AS runner

LABEL org.opencontainers.image.title="skadoosh-play" \
      org.opencontainers.image.source="https://github.com/usmhic/skadoosh" \
      org.opencontainers.image.description="skadoosh: small games with a leaderboard, guest play and Google or Apple sign-in" \
      org.opencontainers.image.authors="usmhic" \
      org.opencontainers.image.licenses="MIT"

WORKDIR /app
# The server is bundled into one file, so there are no packages to install: it, its database
# migrations (applied at start) and the built app.
COPY --from=build /app/apps/play-server/dist/server.mjs server/server.mjs
COPY --from=build /app/apps/play-server/drizzle drizzle
COPY --from=build /app/apps/play/dist dist
USER node
ENV NODE_ENV=production NODE_NO_WARNINGS=1 DIST_DIR=/app/dist MIGRATIONS_DIR=/app/drizzle

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server/server.mjs"]
