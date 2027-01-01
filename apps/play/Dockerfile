# syntax=docker/dockerfile:1.7
#
# skadoosh: the game gallery, its leaderboard and sign-in, served by apps/play-server (one bundled
# file) on top of Postgres. Settings come from the environment: see apps/play/.env.example.
# Build from the repository root:  docker build -f apps/play/Dockerfile -t skadoosh-play:local .

# The build stage runs on the builder's own platform: its output is static files and one
# JavaScript file, so a multi-arch image needs no emulation.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV CI=1
RUN corepack enable

# Every workspace manifest is copied so the frozen lockfile matches; only the play app and the
# packages it uses are installed.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/play-server/package.json           apps/play-server/package.json
COPY apps/play/package.json                  apps/play/package.json
COPY packages/conveyor/package.json          packages/conveyor/package.json
COPY packages/design/package.json            packages/design/package.json
COPY packages/fields/package.json            packages/fields/package.json
COPY packages/flock/package.json             packages/flock/package.json
COPY packages/parrot/package.json            packages/parrot/package.json
COPY packages/lostfound/package.json         packages/lostfound/package.json
COPY packages/valley/package.json            packages/valley/package.json
COPY packages/hunch/package.json             packages/hunch/package.json
COPY packages/switchback/package.json        packages/switchback/package.json
COPY packages/starjar/package.json           packages/starjar/package.json
COPY packages/puff/package.json              packages/puff/package.json
COPY packages/kudos/package.json             packages/kudos/package.json
COPY packages/play-core/package.json         packages/play-core/package.json
COPY packages/sound/package.json             packages/sound/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json
COPY examples/play-api/package.json          examples/play-api/package.json
RUN --mount=type=cache,id=skadoosh-play-pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter "@skaddosh/play..." --filter "@skaddosh/play-server..."

COPY packages/typescript-config packages/typescript-config
COPY packages/sound packages/sound
COPY packages/conveyor packages/conveyor
COPY packages/play-core packages/play-core
COPY packages/design packages/design
COPY packages/flock packages/flock
COPY packages/parrot packages/parrot
COPY packages/lostfound packages/lostfound
COPY packages/valley packages/valley
COPY packages/hunch packages/hunch
COPY packages/switchback packages/switchback
COPY packages/starjar packages/starjar
COPY packages/puff packages/puff
COPY packages/kudos packages/kudos
COPY packages/fields packages/fields
COPY apps/play apps/play
COPY apps/play-server apps/play-server
# Tests run in CI (ci.yml) before any image is published, so the image only builds.
RUN pnpm --filter @skaddosh/play build \
    && pnpm --filter @skaddosh/play-server build

FROM node:24-alpine AS runner

LABEL org.opencontainers.image.title="skadoosh-play" \
      org.opencontainers.image.source="https://github.com/usmhic/skadoosh" \
      org.opencontainers.image.description="skadoosh: small games with a leaderboard, guest play and Google or Apple sign-in" \
      org.opencontainers.image.authors="usmhic" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later"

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
